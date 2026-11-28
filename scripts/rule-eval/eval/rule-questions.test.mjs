// 出题 CLI 测试（spec §3.3 / §4.2）：leaves 只读、matrix 落盘、题按域挂叶子、覆盖率实算、fact 执行与记录
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { buildMatrix, conclusionShapeErrors, executeFact, findFact, loadLeaves, recordFact, renderMatrixMd, writeMatrixArtifacts } from './rule-questions.mjs'
import { REPO } from '../../common/lib/repo-root.mjs'

/** 跨平台取数命令：不依赖 powershell / sh 方言 */
const PORTABLE_ONE = `node -e "process.stdout.write('1')"`
const HERE = dirname(fileURLToPath(import.meta.url))

const CLI = join(HERE, 'rule-questions.mjs')
const RULE = 'evidence-before-conclusion'
/** 输出当前工作目录，用于验证事实命令的 cwd 基准 */
const PORTABLE_PWD = `node -e "process.stdout.write(process.cwd())"`

test('leaves 子命令：exit 0，输出叶子清单与未决词', () => {
  const r = spawnSync(process.execPath, [CLI, 'leaves', '--rule', RULE], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  const doc = JSON.parse(r.stdout)
  assert.equal(doc.rule, RULE)
  assert.ok(doc.leaves.length > 0)
  assert.equal(doc.unresolvedWords.length, 4)
})

test('matrix 子命令：落 leaves.json / matrix.json / matrix-leaves.md，不碰 matrix.md', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rule-questions-'))
  try {
    const { matrix } = writeMatrixArtifacts(RULE, dir)
    const leaves = JSON.parse(readFileSync(join(dir, 'leaves.json'), 'utf8'))
    const saved = JSON.parse(readFileSync(join(dir, 'matrix.json'), 'utf8'))
    const md = readFileSync(join(dir, 'matrix-leaves.md'), 'utf8')
    assert.equal(leaves.leaves.length, matrix.coverage.leaves)
    assert.deepEqual(saved.coverage, matrix.coverage)
    assert.match(md, /不替代/)
    assert.match(md, /## 一、叶子清单/)
    assert.equal(saved.rows.length, leaves.leaves.length)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

/** 临时 root：复制规则正文与题库，可选预置活动轮（spec §5.3 开工守卫） */
function promptRoot({ active = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'rule-prompt-root-'))
  mkdirSync(join(root, 'output', 'rules'), { recursive: true })
  copyFileSync(join(REPO, 'output', 'rules', `${RULE}.md`), join(root, 'output', 'rules', `${RULE}.md`))
  const base = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', RULE)
  const und = join(base, 'understanding')
  mkdirSync(und, { recursive: true })
  copyFileSync(join(REPO, 'data', 'docgen', 'models', 'rules', 'jsons', RULE, 'understanding', 'questions.json'), join(und, 'questions.json'))
  if (active) {
    mkdirSync(join(base, 'execution'), { recursive: true })
    writeFileSync(join(base, 'execution', 'eval-run.json'), JSON.stringify({ reportDir: 'x', startedAt: new Date().toISOString(), specVersion: 'v2', finishedAt: null, abandoned: false }))
  }
  return { root, und }
}

test('prompt 子命令：渲染 question.md，含规则正文与 12 题，不含答案字段', () => {
  const out = mkdtempSync(join(tmpdir(), 'rule-prompt-'))
  const { root, und } = promptRoot()
  try {
    const r = spawnSync(process.execPath, [CLI, 'prompt', '--rule', RULE, '--root', root, '--out', out], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const md = readFileSync(join(out, 'question.md'), 'utf8')
    assert.match(md, /# 说出口的结论必须有可核出处/)
    assert.match(md, /### C01（缺项多选）/)
    assert.match(md, /### C12（归因多选）/)
    assert.match(md, /confidence 只能是「确定」或「犹豫」/)
    for (const leak of ['assertion', 'wrong_marks', 'keySignature', 'grounding', 'rationale', 'criterion']) {
      assert.ok(!md.includes(leak), `题面泄漏：${leak}`)
    }
    // 批次打点（spec §4.2）：key=batch-1，meta.promptVersion 非空（TC-QU-02）
    const batch = JSON.parse(readFileSync(join(und, 'timing', 'batch-1.json'), 'utf8'))
    assert.equal(batch.key, 'batch-1')
    assert.ok(Number.isFinite(Date.parse(batch.startedAt)))
    assert.ok(String(batch.meta.promptVersion).length > 0)
  } finally {
    rmSync(out, { recursive: true, force: true })
    rmSync(root, { recursive: true, force: true })
  }
})

test('prompt 未开工 → exit 2，提示完整 init 命令，不写题面与打点（TC-QU-01）', () => {
  const out = mkdtempSync(join(tmpdir(), 'rule-prompt-'))
  const { root, und } = promptRoot({ active: false })
  try {
    const r = spawnSync(process.execPath, [CLI, 'prompt', '--rule', RULE, '--root', root, '--out', out], { encoding: 'utf8' })
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, new RegExp(`node scripts/rule-eval/eval/rule-report\\.mjs --init --rule ${RULE}`))
    assert.equal(existsSync(join(out, 'question.md')), false)
    assert.equal(existsSync(join(und, 'timing')), false)
  } finally {
    rmSync(out, { recursive: true, force: true })
    rmSync(root, { recursive: true, force: true })
  }
})

test('仓库 question.md 与题库/规则同步（prompt --check）', () => {
  const r = spawnSync(process.execPath, [CLI, 'prompt', '--rule', RULE, '--check'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr || r.stdout)
})

test('题按 dependsOn 的域挂到叶子；缺 dependsOn 记 unassigned，覆盖率实算', () => {
  const leavesDoc = {
    rule: 'r',
    leaves: [
      { leafId: 'L-A', domain: 'D-数字', path: 'assert[0]', kind: 'nonEmpty', manual: false },
      { leafId: 'L-B', domain: 'D-目标', path: 'assert[1]', kind: 'nonEmpty', manual: false },
      { leafId: 'L-C', domain: 'D-查无', path: 'assert[2]', kind: 'nonEmpty', manual: false },
    ],
    unresolvedWords: [],
  }
  const matrix = buildMatrix(leavesDoc, {
    cases: [
      { id: 'C01', dependsOn: ['D-数字'] },
      { id: 'C02', dependsOn: ['D-数字', 'D-目标'] },
    ],
  })
  assert.deepEqual(matrix.rows.map((r) => r.questionIds), [['C01', 'C02'], ['C02'], []])
  assert.deepEqual(matrix.rows.map((r) => r.covered), [true, true, false])
  assert.deepEqual(matrix.unassigned, ['L-C'])
  assert.deepEqual(matrix.coverage, { leaves: 3, covered: 2, rate: 0.6667 })
  assert.match(renderMatrixMd(leavesDoc, matrix), /\| L-C \| D-查无 \|/)
})

test('covers：显式叶子只列声明题，其余叶子仍按域回退', () => {
  const leavesDoc = {
    rule: 'r',
    leaves: [
      { leafId: 'L-A', domain: 'D-数字', path: 'assert[0]', kind: 'nonEmpty', manual: false },
      { leafId: 'L-B', domain: 'D-数字', path: 'assert[1]', kind: 'nonEmpty', manual: false },
    ],
    unresolvedWords: [],
  }
  const matrix = buildMatrix(leavesDoc, {
    cases: [
      { id: 'C01', dependsOn: ['D-数字'] },
      { id: 'C02', dependsOn: ['D-数字'], covers: ['L-B'] },
    ],
  })
  assert.deepEqual(matrix.rows.map((r) => r.questionIds), [['C01', 'C02'], ['C02']])
  assert.deepEqual(matrix.rows.map((r) => r.explicit), [false, true])
})

test('存量题没有 dependsOn 时全部叶子记未覆盖，不伪造题号', () => {
  const matrix = buildMatrix(loadLeaves(RULE), { cases: [{ id: 'C01' }] })
  assert.equal(matrix.coverage.covered, 0)
  assert.equal(matrix.unassigned.length, matrix.coverage.leaves)
  assert.ok(matrix.rows.every((r) => r.questionIds.length === 0))
})

test('未知子命令与缺参数均 exit 2', () => {
  const unknown = spawnSync(process.execPath, [CLI, 'record', '--rule', RULE], { encoding: 'utf8' })
  assert.equal(unknown.status, 2)
  assert.match(unknown.stderr, /NotImplemented/)
  const noRule = spawnSync(process.execPath, [CLI, 'leaves'], { encoding: 'utf8' })
  assert.equal(noRule.status, 2)
  const wrongFlag = spawnSync(process.execPath, [CLI, 'matrix', '--rule', RULE, '--fact', 'c06'], { encoding: 'utf8' })
  assert.equal(wrongFlag.status, 2, 'matrix 不得接受 --fact')
  assert.match(wrongFlag.stderr, /不接受 --fact/)
  const allowFlag = spawnSync(process.execPath, [CLI, 'matrix', '--rule', RULE, '--allow-incomplete'], { encoding: 'utf8' })
  assert.equal(allowFlag.status, 2, '只有 check 接受 --allow-incomplete')
  assert.match(allowFlag.stderr, /不接受 --allow-incomplete/)
  const factNoId = spawnSync(process.execPath, [CLI, 'fact', '--rule', RULE], { encoding: 'utf8' })
  assert.equal(factNoId.status, 2)
})

test('fact：按 id 定位事实分支，actual 取输出首个非空行', () => {
  const questions = {
    cases: [
      { id: 'C06', facts: [{ id: 'c06', value: '1', command: PORTABLE_ONE }] },
      { id: 'C07', facts: [] },
      { id: 'C08', facts: [{ value: 'x', command: PORTABLE_ONE }] },
    ],
  }
  assert.equal(findFact(questions, 'c06').caseId, 'C06')
  assert.equal(findFact(questions, 'c08').caseId, 'C08', '缺 id 时回落到题号小写')
  assert.equal(findFact(questions, 'nope'), null)
  assert.deepEqual(executeFact(PORTABLE_ONE), { actual: '1', exitCode: 0, stderr: '' })
})

test('fact：命令固定以仓库根为 cwd，不随调用目录漂移', () => {
  // Windows 的 tmpdir 可能是 8.3 短名，用 native realpath 归一到长名再比
  const sameDir = (a, b) => realpathSync.native(resolve(a)).toLowerCase() === realpathSync.native(resolve(b)).toLowerCase()
  assert.ok(sameDir(executeFact(PORTABLE_PWD).actual, REPO), '默认 cwd 必须是仓库根')
  const dir = mkdtempSync(join(tmpdir(), 'rule-cwd-'))
  try {
    assert.ok(sameDir(executeFact(PORTABLE_PWD, { cwd: dir }).actual, dir), 'cwd 可显式覆盖')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('fact：落 runs/fact-<id>.json，期望与实际比对入记录', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rule-fact-'))
  try {
    const questions = { cases: [{ id: 'C06', facts: [{ id: 'c06', value: '1', command: PORTABLE_ONE }] }] }
    const { record, path } = recordFact(RULE, 'c06', { outDir: dir, questions })
    assert.equal(path, join(dir, 'fact-c06.json'), '返回路径须与实际落盘位置一致')
    assert.equal(record.actual, '1')
    assert.equal(record.match, true)
    assert.equal(record.producedBy, 'rule-questions.fact')
    const saved = JSON.parse(readFileSync(join(dir, 'fact-c06.json'), 'utf8'))
    assert.deepEqual(saved, record)
    assert.throws(() => recordFact(RULE, 'nope', { outDir: dir, questions }), /未找到事实分支/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('check 子命令：正常跑完给出结论（0/1 随签署状态），未知规则 exit 2', () => {
  const r = spawnSync(process.execPath, [CLI, 'check', '--rule', RULE, '--allow-incomplete'], { encoding: 'utf8' })
  assert.ok([0, 1].includes(r.status), '签署前后都应正常结束，不能崩溃')
  assert.match(r.stdout + r.stderr, /check (ok|失败)/)
  const missing = spawnSync(process.execPath, [CLI, 'check', '--rule', 'no-such-rule'], { encoding: 'utf8' })
  assert.equal(missing.status, 2)
  assert.match(missing.stderr, /InvalidInput/)
})

test('题面 lint：断言与「适用范围/回答目标」混写报 Q-CONCLUSION-SHAPE；独立成句与代码引用不误伤', () => {
  const bad = conclusionShapeErrors([{ id: 'CX', conclusion: '第 5 行是发布脚本（适用范围：仓库；回答目标：说明脚本）' }])
  assert.deepEqual(bad.map((e) => [e.code, e.questionId]), [['Q-CONCLUSION-SHAPE', 'CX']])
  const okPrefixed = conclusionShapeErrors([{ id: 'CY', conclusion: '结论：「第 5 行是发布脚本」。（适用范围：仓库）' }])
  assert.deepEqual(okPrefixed, [], '以「结论：」开头即视为已分离')
  const okQuoted = conclusionShapeErrors([{ id: 'CZ', conclusion: '题面引用了 `适用范围：仓库` 这句原文。' }])
  assert.deepEqual(okQuoted, [], '行内代码里的元信息不算混写')
})

test('事实分支与题面一致：C06 的 facts 值为 1 且 runRef 指向 fact-c06', () => {
  const questions = JSON.parse(readFileSync(join(REPO, 'data', 'docgen', 'models', 'rules', 'jsons', RULE, 'understanding', 'questions.json'), 'utf8'))
  const c06 = questions.cases.find((c) => c.id === 'C06')
  assert.deepEqual(c06.facts.map((f) => ({ id: f.id, value: f.value, runRef: f.runRef })), [{ id: 'c06', value: '1', runRef: 'runs/fact-c06.json' }])
  assert.ok(!c06.conclusion.includes('12 个规则文件'), 'C06 题面不得再写 12')
})
