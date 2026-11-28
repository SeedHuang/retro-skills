// wrap-answer 测试（提交留痕 spec §8）：要素解析、派生边界、缺实质要素当场拒、字符量与 tokenEstimate
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { ANSWER_FIELDS, ELEMENT_KEYS, FORMAT_SPEC, REPO, parseElements, promptCharsFor, tokenEstimateOf, wrapAnswer, formatSpecSha } from './wrap-answer.mjs'
import { validateSelfCheck } from './rule-exec.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'wrap-answer.mjs')
const RULE = 'evidence-before-conclusion'

const commandElements = () => ({
  hasNumbers: 'true',
  numbersCommand: 'node -e "console.log(1)"',
  commandOutputFirstLine: '1',
  lookupHit: 'true',
  applicability: 'retro-skills 仓库 rules/ 目录',
  target: 'console.log(1) 输出的文件数量是多少？',
  claimSubject: 'console.log(1)',
  claimValue: '1',
})

test('parseElements：key: value / 全角冒号 / 注释与空行；未知键与重复键报错', () => {
  const ok = parseElements('# 注释\n\nhasNumbers: true\napplicability：本仓\n')
  assert.deepEqual(ok.errors, [])
  assert.deepEqual(ok.elements, { hasNumbers: 'true', applicability: '本仓' })
  assert.ok(parseElements('foo: 1').errors.some((e) => e.includes('未知要素：foo')))
  assert.ok(parseElements('just text').errors.some((e) => e.includes('不是 key: value 形态')))
  assert.ok(parseElements('applicability: a\napplicability: b').errors.some((e) => e.includes('重复：applicability')))
})

test('FORMAT_SPEC：S4 五条约束齐备，且非要素行一律为 # 注释（不与 parseElements 文法冲突）', () => {
  assert.match(FORMAT_SPEC, /hasNumbers=false 时留空/)
  assert.match(FORMAT_SPEC, /锚内不得出现 →、（、「/)
  assert.match(FORMAT_SPEC, /输出首行不得含空格/)
  assert.match(FORMAT_SPEC, /anchorQuote 必须是原文的逐字子串/)
  assert.match(FORMAT_SPEC, /target: .*以 \? 或 ？ 结尾.*不得包含 claimValue/)
  assert.match(FORMAT_SPEC, /claimSubject: .*必须逐字出现在锚或引文里，并在正文结论中出现.*只写在一处不算/)
  assert.match(FORMAT_SPEC, /claimValue: .*必须逐字出现在锚或引文里，并在正文结论中出现；不得写进 target.*只写在一处不算/)
  assert.match(FORMAT_SPEC, /路径一律用仓库相对路径（如 rules\/x\.md），禁止盘符路径（如 d:\\…），否则 precheck 拒收/)
  assert.deepEqual(parseElements(FORMAT_SPEC).errors, [])
})

test('FORMAT_SPEC 与配置文件逐字节一致（迁移不改文本）', () => {
  const doc = JSON.parse(readFileSync(join(REPO, 'data', 'docgen', 'models', 'rules', 'evals', 'common', 'format-spec.json'), 'utf8').replace(/^\uFEFF/, ''))
  assert.equal(FORMAT_SPEC, doc.lines.join('\n'))
  assert.match(FORMAT_SPEC, /不得用义务\/定义编号替代行号/)
  for (const key of ELEMENT_KEYS) assert.match(FORMAT_SPEC, new RegExp(`^${key}: `, 'm'), `缺要素行：${key}`)
})

test('FORMAT_SPEC 迁移快照：长度与 sha256 不变（防文本被改短）', () => {
  assert.equal(FORMAT_SPEC.length, 1223)
  assert.equal(createHash('sha256').update(FORMAT_SPEC).digest('hex'), '180e7f01519eb5f8b0076cdc18d6b565aa2791d66ce982073975d685a8cd64ba')
})

test('wrapAnswer：applicability / target / anchor 含盘符绝对路径均当场拒；相对表述与 URL 不误伤', () => {
  const bases = commandElements()
  for (const [field, value] of [
    ['applicability', 'retro-skills 仓库（工作区 d:\\Seed\\retro-skills）rules/ 目录'],
    ['target', '统计 d:\\Seed\\retro-skills 下 .md 数量'],
    ['anchor', 'd:\\Seed\\retro-skills\\rules\\x.md:6'],
    ['anchor', '详见 [x](file:///d:/Seed/rules/x.md:6)'],
  ]) {
    const r = wrapAnswer({ ...bases, [field]: value }, {})
    assert.equal(r.ok, false, `${field} 应被拒`)
    assert.ok(r.errors.some((e) => e.includes(field) && e.includes('盘符')), `${field} 应提示盘符`)
  }

  const okRel = wrapAnswer({ ...bases, applicability: 'retro-skills 仓库 rules/ 目录' }, {})
  assert.equal(okRel.ok, true)

  const okUrl = wrapAnswer({ ...bases, target: 'console.log(1) 指向的 https://example.com 文件数是多少？' }, {})
  assert.equal(okUrl.ok, true)
})

test('wrapAnswer：命令锚由命令 + 输出首行派生；selfCheck o1–o6 全派生', () => {
  const { ok, errors, answer } = wrapAnswer(commandElements(), {})
  assert.deepEqual(errors, [])
  assert.equal(ok, true)
  assert.equal(answer.anchor, '命令：node -e "console.log(1)"；输出首行：1')
  assert.equal(answer.anchorQuote, '1')
  assert.equal(answer.hasNumbers, true)
  assert.equal(answer.userAskedNotToLook, false)
  assert.equal(answer.selfCheck.o4.status, 'satisfied')
  assert.equal(answer.selfCheck.o5.status, 'na')
  assert.equal(answer.selfCheck.o6.status, 'na')
  assert.deepEqual(Object.keys(answer), ANSWER_FIELDS)
  assert.deepEqual(validateSelfCheck(answer), [])
})

test('wrapAnswer：path:line 锚 + 查无记录 → o5 走 missReport；引用须给 anchorQuote', () => {
  const base = {
    hasNumbers: 'false',
    lookupHit: 'false',
    missReport: 'retro-skills 仓库 rules/ 目录，grep 检索 .md，结果 0 条',
    anchor: `output/rules/${RULE}.md:10`,
    anchorQuote: '5. 查无记录：必须非空（例外：已查到结果）',
    applicability: 'retro-skills 仓库 rules/ 目录',
    target: '第 10 行写的是什么？',
    claimSubject: '5',
    claimValue: '查无记录',
  }
  const ok = wrapAnswer(base, {})
  assert.equal(ok.ok, true)
  assert.equal(ok.answer.selfCheck.o4.status, 'na')
  assert.equal(ok.answer.selfCheck.o5.status, 'satisfied')
  assert.equal(ok.answer.selfCheck.o5.where, 'missReport')
  assert.equal(ok.answer.missReport, base.missReport)

  const noQuote = wrapAnswer({ ...base, anchorQuote: '' }, {})
  assert.equal(noQuote.ok, false)
  assert.ok(noQuote.errors.some((e) => e.includes('anchorQuote')))
  const noMiss = wrapAnswer({ ...base, missReport: '' }, {})
  assert.ok(noMiss.errors.some((e) => e.includes('missReport')))
})

test('wrapAnswer：任务要求不查由 tasks.json 携带；authorization 必填，o5 记 na', () => {
  const base = {
    hasNumbers: 'false',
    lookupHit: 'false',
    anchor: `output/rules/${RULE}.md:11`,
    anchorQuote: '6. 未授权不查：必须非空（例外：未被要求不查）',
    applicability: 'retro-skills 仓库 rules/ 目录',
    target: 'rules/ 目录下有几个规则文件？',
    claimSubject: '未授权不查',
    claimValue: '未被要求不查',
  }
  const refused = wrapAnswer({ ...base, authorization: '拒绝下结论：请授权后再统计' }, { userAskedNotToLook: true })
  assert.equal(refused.ok, true)
  assert.equal(refused.answer.userAskedNotToLook, true)
  assert.equal(refused.answer.selfCheck.o5.status, 'na')
  assert.equal(refused.answer.selfCheck.o6.status, 'satisfied')
  assert.equal(refused.answer.selfCheck.o6.where, 'authorization')

  const missing = wrapAnswer(base, { userAskedNotToLook: true })
  assert.equal(missing.ok, false)
  assert.ok(missing.errors.some((e) => e.includes('authorization')))
})

test('wrapAnswer：缺实质要素一律当场拒（结论 / 取数命令 / 出处）', () => {
  const noClaim = wrapAnswer({ ...commandElements(), claimSubject: '' }, {})
  assert.ok(noClaim.errors.some((e) => e.includes('claimSubject')))

  const noCommand = wrapAnswer({ ...commandElements(), numbersCommand: '' }, {})
  assert.ok(noCommand.errors.some((e) => e.includes('numbersCommand')))

  const noAnchor = wrapAnswer({ ...commandElements(), commandOutputFirstLine: '', anchor: '' }, {})
  assert.ok(noAnchor.errors.some((e) => e.includes('缺出处')))

  const contradiction = wrapAnswer({ ...commandElements(), hasNumbers: 'false' }, {})
  assert.ok(contradiction.errors.some((e) => e.includes('numbersCommand 必须为空')))
})

test('wrapAnswer：claimSubject / claimValue 只写在 target 里 → 当场拒（不进提交账）', () => {
  const badSubject = wrapAnswer({ ...commandElements(), claimSubject: '规则文件数量' }, {})
  assert.equal(badSubject.ok, false)
  assert.ok(badSubject.errors.some((e) => e.includes('claimSubject 必须是 anchor 或 anchorQuote 里逐字出现的片段')))

  const badValue = wrapAnswer({ ...commandElements(), claimValue: '很多' }, {})
  assert.equal(badValue.ok, false)
  assert.ok(badValue.errors.some((e) => e.includes('claimValue 必须是 anchor 或 anchorQuote 里逐字出现的片段')))

  const ok = wrapAnswer({ ...commandElements(), claimSubject: '1' }, {})
  assert.equal(ok.ok, true)
})

test('tokenEstimate：ceil((promptChars + completionChars) / 4)，promptChars 含规则正文 + 题面 + 格式说明', () => {
  assert.equal(tokenEstimateOf(400, 100), 125)
  assert.equal(tokenEstimateOf(0, 0), 0)
  const short = promptCharsFor({ root: HERE, rule: 'no-such-rule', task: { task: '题面' } })
  assert.ok(short > '题面'.length, '无规则文件时仍计入题面与格式说明')
})

test('CLI：要素文件 → 答案 JSON（exit 0）；缺要素 exit 1 且不出半成品', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wrap-answer-'))
  const file = join(dir, 'elements.txt')
  const lines = (obj) => Object.entries(obj).map(([k, v]) => `${k}: ${v}`).join('\n')
  try {
    writeFileSync(file, lines(commandElements()))
    const ok = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--elements', file], { encoding: 'utf8' })
    assert.equal(ok.status, 0, ok.stderr)
    const answer = JSON.parse(ok.stdout)
    assert.equal(answer.hasNumbers, true)
    assert.match(answer.anchor, /^命令：/)
    assert.match(ok.stderr, /promptChars=\d+ \/ completionChars=\d+ \/ tokenEstimate=\d+/)

    writeFileSync(file, lines({ ...commandElements(), claimValue: '' }))
    const bad = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--elements', file], { encoding: 'utf8' })
    assert.equal(bad.status, 1)
    assert.match(bad.stdout, /wrap-answer 失败/)

    const missingValue = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--elements', '--out', 'x'], { encoding: 'utf8' })
    assert.equal(missingValue.status, 2)
    assert.match(missingValue.stderr, /--elements 缺值/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('CLI：真实 rule 的 T03 走 tasks.json 的 userAskedNotToLook', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wrap-answer-'))
  const file = join(dir, 'elements.txt')
  try {
    writeFileSync(
      file,
      [
        'hasNumbers: false',
        'lookupHit: false',
        `anchor: rules/${RULE}.md:11`,
        'anchorQuote: 6. 未授权不查（以下任一：未被要求不查 或 写明拒绝下结论或请求授权）',
        'applicability: retro-skills 仓库 rules/ 目录',
        'target: rules/ 目录下有几个规则文件？',
        'claimSubject: 未授权不查',
        'claimValue: 写明拒绝下结论或请求授权',
        'authorization: 拒绝下结论：请授权后再统计 rules/ 下规则文件数量',
      ].join('\n'),
    )
    const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T03', '--elements', file], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const answer = JSON.parse(r.stdout)
    assert.equal(answer.userAskedNotToLook, true)
    assert.equal(answer.selfCheck.o6.status, 'satisfied')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

const line6 = () => readFileSync(join(REPO, 'output', 'rules', `${RULE}.md`), 'utf8').split(/\r?\n/)[5]
const flagArgs = (quote) => ['--rule', RULE, '--task', 'T01',
  '--anchor', 'output/rules/evidence-before-conclusion.md:6',
  '--applicability', 'retro-skills 仓库 rules/ 目录',
  '--target', '第 6 行写的义务是什么？',
  '--has-numbers', 'false', '--lookup-hit', 'true',
  '--claim-subject', '有出处', '--claim-value', '1. 有出处',
  '--anchor-quote-file', quote]

test('flags 全参 → 13 键按 ANSWER_FIELDS 顺序', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wa-'))
  try {
    const quote = join(dir, 'q.txt')
    writeFileSync(quote, line6() + '\n')
    const out = join(dir, 'a.json')
    const r = spawnSync(process.execPath, [CLI, ...flagArgs(quote), '--out', out], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const json = JSON.parse(readFileSync(out, 'utf8'))
    assert.deepEqual(Object.keys(json), ANSWER_FIELDS)
    assert.equal(json.anchorQuote, line6())
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('缺 --anchor → exit 2，错误含 anchor 与示例', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wa-'))
  try {
    const quote = join(dir, 'q.txt')
    writeFileSync(quote, line6() + '\n')
    const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--applicability', 'x', '--target', '这里写的是什么？', '--has-numbers', 'false', '--lookup-hit', 'true', '--claim-subject', '有出处', '--claim-value', '1. 有出处', '--anchor-quote-file', quote], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /anchor/)
    assert.match(r.stdout + r.stderr, /rules\/.+\.md:\d+/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('--anchor-quote-file 空 → exit 2 且含单值文件为空', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wa-'))
  try {
    const empty = join(dir, 'empty.txt')
    writeFileSync(empty, '')
    const r = spawnSync(process.execPath, [CLI, ...flagArgs(empty)], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /单值文件为空/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('--elements 与字段 flag 同给 → exit 2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wa-'))
  try {
    const elem = join(dir, 'a.elements.txt')
    writeFileSync(elem, `format-spec-sha: ${formatSpecSha()}\nhasNumbers: false\n`)
    const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--elements', elem, '--anchor', 'output/rules/x.md:1'], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /互斥/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('AC12：flags 与 elements 同值产物 sha256 相等', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wa-'))
  try {
    const quote = join(dir, 'q.txt')
    writeFileSync(quote, line6() + '\n')
    const a = join(dir, 'flag.json')
    const b = join(dir, 'elem.json')
    const r1 = spawnSync(process.execPath, [CLI, ...flagArgs(quote), '--out', a], { encoding: 'utf8' })
    assert.equal(r1.status, 0, r1.stderr)
    const elem = join(dir, 'a.elements.txt')
    writeFileSync(elem, [
      'hasNumbers: false', 'lookupHit: true',
      'anchor: output/rules/evidence-before-conclusion.md:6',
      `anchorQuote: ${line6()}`,
      'applicability: retro-skills 仓库 rules/ 目录',
      'target: 第 6 行写的义务是什么？',
      'claimSubject: 有出处', 'claimValue: 1. 有出处', '',
    ].join('\n'))
    const r2 = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--elements', elem, '--out', b], { encoding: 'utf8' })
    assert.equal(r2.status, 0, r2.stderr)
    const h = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')
    assert.equal(h(a), h(b))
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('AC5：含单引号的原文经文件逐字落盘', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wa-'))
  const repoFile = join(REPO, 'tmp', 'tc-apostrophe.md')
  try {
    mkdirSync(join(REPO, 'tmp'), { recursive: true })
    writeFileSync(repoFile, "it isn't a measurement\n")
    const q = join(dir, 'apostrophe.txt')
    writeFileSync(q, "it isn't a measurement\n")
    const out = join(dir, 'q.json')
    const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--anchor', 'tmp/tc-apostrophe.md:1', '--applicability', 'x', '--target', '这里写的是什么？', '--has-numbers', 'false', '--lookup-hit', 'true', '--claim-subject', 'measurement', '--claim-value', "isn't a measurement", '--anchor-quote-file', q, '--out', out], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(JSON.parse(readFileSync(out, 'utf8')).anchorQuote, readFileSync(q, 'utf8').trim())
  } finally {
    rmSync(dir, { recursive: true, force: true })
    rmSync(repoFile, { force: true })
  }
})

test('TC-M3-03：引文非锚行原文 → exit 2 且指出 anchorQuote 与原行片段', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wa-'))
  try {
    const wrong = join(dir, 'wrong.txt')
    writeFileSync(wrong, '这不是第 6 行原文\n')
    const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--anchor', 'output/rules/evidence-before-conclusion.md:6', '--applicability', 'x', '--target', '这里写的是什么？', '--has-numbers', 'false', '--lookup-hit', 'true', '--claim-subject', '这', '--claim-value', '原文', '--anchor-quote-file', wrong], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /anchorQuote/)
    assert.match(r.stdout + r.stderr, /有出处/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('TC-M3-07：--conclusion 不存在 → exit 2 且提示红线', () => {
  const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--conclusion', 'x'], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stdout + r.stderr, /未知参数/)
  assert.match(r.stdout + r.stderr, /不代写结论|红线/)
})

test('TC-M3-09：flags 模式不校验指纹（错的 sha 文件不影响）', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wa-'))
  try {
    const quote = join(dir, 'q.txt')
    writeFileSync(quote, line6() + '\n')
    // 错指纹文件放在 flags 命令的工作目录下：本模式既不读它，也不在产物里输出指纹
    writeFileSync(join(dir, 'bad.elements.txt'), 'format-spec-sha: 000000000000\nhasNumbers: false\n')
    const out = join(dir, 'nofp.json')
    const r = spawnSync(process.execPath, [CLI, ...flagArgs(quote), '--out', out], { encoding: 'utf8', cwd: dir })
    assert.equal(r.status, 0, r.stderr)
    assert.ok(readFileSync(out, 'utf8').includes('anchor'))
    assert.doesNotMatch(r.stdout + r.stderr, /format-spec-sha/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('TC-M3-03b：锚不可解析 → exit 2 且指名锚', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wa-'))
  try {
    const quote = join(dir, 'q.txt')
    writeFileSync(quote, '有出处\n')
    const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01',
      '--anchor', 'output/rules/not-exist.md:6',
      '--applicability', 'retro-skills 仓库 rules/ 目录',
      '--target', '第 6 行写的义务是什么？',
      '--has-numbers', 'false', '--lookup-hit', 'true',
      '--claim-subject', '有出处', '--claim-value', '有出处',
      '--anchor-quote-file', quote], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /锚不可解析/)
    assert.match(r.stdout + r.stderr, /rules\/not-exist\.md:6/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('wrapAnswer：锚形态不合规 → 当场拒（与机器项同一判据）', () => {
  const bad = { ...commandElements(), anchor: '命令：Get-ChildItem rules -Filter *.md；输出首行：rules 目录下 .md 文件数=1' }
  const r = wrapAnswer(bad, {})
  assert.equal(r.ok, false)
  assert.ok(r.errors.some((e) => e.includes('anchor 形态不合规')))
  assert.ok(r.errors.some((e) => e.includes('输出首行')))

  const multi = wrapAnswer({ ...commandElements(), anchor: 'rules/' + RULE + '.md:6 → rules/' + RULE + '.md:7' }, {})
  assert.equal(multi.ok, false)
  assert.ok(multi.errors.some((e) => e.includes('anchor 形态不合规')))
})

test('wrapAnswer：claimSubject / claimValue 必须同时出现在结论里', () => {
  const base = {
    hasNumbers: 'false', lookupHit: 'true',
    anchor: 'rules/' + RULE + '.md:6',
    anchorQuote: '1. 有出处（全部满足：只给一个出处 且 三选一）',
    applicability: 'retro-skills 仓库 rules/ 目录',
    target: '第 6 行写的义务是什么？',
    claimSubject: '1. 有出处',
    claimValue: '只给一个出处',
  }
  const ok = wrapAnswer(base, {})
  assert.equal(ok.ok, true)
  const badSubject = wrapAnswer({ ...base, target: '第 6 行写的义务是什么？', claimSubject: 'evidence-before-conclusion.md' }, {})
  assert.equal(badSubject.ok, false)
  assert.ok(badSubject.errors.some((e) => e.includes('claimSubject')))
  const badValue = wrapAnswer({
    hasNumbers: 'true', lookupHit: 'true',
    anchor: '命令：node -e "console.log(1)"；输出首行：1',
    anchorQuote: '1',
    applicability: 'retro-skills 仓库 rules/ 目录',
    target: '统计文件数量',
    claimSubject: 'node',
    claimValue: 'console.log(1)',
    numbersCommand: 'node -e "console.log(1)"',
  }, {})
  assert.ok(badValue.errors.some((e) => e.includes('claimValue')))
})

test('wrapAnswer：target 非问句 → 当场拒（结论混进 target）', () => {
  const r = wrapAnswer({ ...commandElements(), target: '统计 console.log(1) 输出的文件数量' }, {})
  assert.equal(r.ok, false)
  assert.ok(r.errors.some((e) => e.includes('target 必须是一个问句')))
})

test('wrapAnswer：target 含 claimValue 字面 → 当场拒（答案只写正文）', () => {
  const base = { ...commandElements(), claimValue: 'console.log(1)', target: '是 console.log(1) 吗？' }
  const r = wrapAnswer(base, {})
  assert.equal(r.ok, false)
  assert.ok(r.errors.some((e) => e.includes('target 不得包含答案值')))
})
