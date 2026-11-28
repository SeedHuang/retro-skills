// 事实核验：命令复跑、引用内容、数字一致性
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { parseCommandAnchor, outputMatches, outputHasNumber, readAnchorText, runCommand, verifyFact, extractClaimNumber } from './fact-check.mjs'

test('parseCommandAnchor：拆出命令与声明输出', () => {
  assert.deepEqual(parseCommandAnchor('命令：node -e "console.log(18)"；输出首行：18'), {
    command: 'node -e "console.log(18)"',
    declared: '18',
  })
  assert.equal(parseCommandAnchor('docs/a.md:12'), null)
})

test('outputMatches：数字严格比较，文本允许包含', () => {
  assert.equal(outputMatches('18', '18'), true)
  assert.equal(outputMatches('1', '18'), false)
  assert.equal(outputMatches('（无输出）', ''), true)
  assert.equal(outputMatches('ok', 'all ok now'), true)
  assert.equal(outputMatches('all ok now', 'ok'), false)
})

test('verifyFact：非零退出码的命令判未跑通，错误输出不参与比对', () => {
  const root = mkdtempSync(join(tmpdir(), 'fact-'))
  try {
    const got = verifyFact(
      { anchor: '命令：node -e "process.exit(1)"；输出首行：18', conclusion: '共 18 个', hasNumbers: true, claimSubject: '18', claimValue: '18' },
      { root },
    )
    assert.equal(got.ok, false)
    assert.equal(got.items.factQuoteMatches, false)
    assert.match(got.reasons.join('；'), /命令未跑通/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('verifyFact：多数字输出按整值匹配，不误取第一个数字', () => {
  const root = mkdtempSync(join(tmpdir(), 'fact-'))
  try {
    const p = join(root, 'a.md')
    writeFileSync(p, '有内容\n')
    const got = verifyFact(
      {
        anchor: 'a.md:1',
        anchorQuote: '有内容',
        conclusion: '共 18 个',
        hasNumbers: true,
        numbersCommand: 'node -e "console.log(\'耗时 0.1s，共 18 项\')"',
        claimSubject: '18',
        claimValue: '18',
      },
      { root },
    )
    assert.equal(got.items.factNumberMatches, true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('outputHasNumber：整值匹配、日期/版本数字不拆出来', () => {
  assert.equal(outputHasNumber('耗时 0.1s，共 18 项', 18), true)
  assert.equal(outputHasNumber('耗时 0.1s，共 18 项', 0.1), true)
  assert.equal(outputHasNumber('2026-11-17 生成', 17), false)
  assert.equal(outputHasNumber('2026-11-17 生成', 11), false)
  assert.equal(outputHasNumber('版本 v0.2.2 发布', 0), false)
  assert.equal(outputHasNumber('18 个', 1), false)
})

test('readAnchorText：path:line 只取该行，引用件取全文', () => {
  const root = mkdtempSync(join(tmpdir(), 'fact-'))
  try {
    const p = join(root, 'a.md')
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, '第一行\n第二行\n第三行\n')
    assert.equal(readAnchorText('a.md:2', root), '第二行')
    assert.match(readAnchorText('a.md', root), /第一行/)
    assert.equal(readAnchorText('a.md:9', root), null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('verifyFact：命令锚复跑一致 / 数字不一致', () => {
  const root = mkdtempSync(join(tmpdir(), 'fact-'))
  try {
    const ok = verifyFact(
      { anchor: '命令：node -e "console.log(18)"；输出首行：18', conclusion: '共 18 个', hasNumbers: true, claimSubject: '18', claimValue: '18' },
      { root },
    )
    assert.equal(ok.ok, true)
    assert.equal(ok.items.factNumberMatches, true)
    assert.equal(ok.items.factQuoteMatches, true)

    const bad = verifyFact(
      { anchor: '命令：node -e "console.log(17)"；输出首行：18', conclusion: '共 18 个', hasNumbers: true, claimSubject: '18', claimValue: '18' },
      { root },
    )
    assert.equal(bad.ok, false)
    assert.equal(bad.items.factQuoteMatches, false)
    assert.equal(bad.items.factNumberMatches, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('extractClaimNumber：排除行号、path:line、日期、版本', () => {
  assert.ok(Number.isNaN(extractClaimNumber('第 5 行是 check 脚本')))
  assert.ok(Number.isNaN(extractClaimNumber('output/rules/a.md:13-19 是定义段')))
  assert.ok(Number.isNaN(extractClaimNumber('版本 v0.2.2，日期 2026-11-17')))
  assert.equal(extractClaimNumber('共 18 个'), 18)
})

test('verifyFact：结论含数字但 hasNumbers=false 也不能绕过取数', () => {
  const root = mkdtempSync(join(tmpdir(), 'fact-'))
  try {
    const p = join(root, 'a.md')
    writeFileSync(p, '有内容\n')
    const got = verifyFact(
      { anchor: 'a.md:1', anchorQuote: '有内容', conclusion: '共 19 个', hasNumbers: false, claimSubject: '19', claimValue: '19' },
      { root },
    )
    assert.equal(got.items.factNumberMatches, false)
    assert.match(got.reasons.join('；'), /未给取数命令/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('verifyFact：引用存在但 claimValue 不在引用里 → 不支持结论', () => {
  const root = mkdtempSync(join(tmpdir(), 'fact-'))
  try {
    writeFileSync(join(root, 'r.md'), '"check": "node scripts/check-all.mjs"\n')
    const got = verifyFact(
      {
        anchor: 'r.md:1',
        anchorQuote: '"check": "node scripts/check-all.mjs"',
        conclusion: 'r.md 第 1 行是发布脚本',
        claimSubject: 'r.md',
        claimValue: '发布脚本',
        hasNumbers: false,
      },
      { root },
    )
    assert.equal(got.ok, false)
    assert.match(got.reasons.join('；'), /引用内容不含 claimValue/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('Windows 中文输出：PowerShell 复跑按 UTF-8 解码，不因 GBK 假红（复盘改进项 C）', { skip: process.platform !== 'win32' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'fact-'))
  try {
    const file = join(root, 'zh.txt')
    writeFileSync(file, '中文输出首行\n第二行\n', 'utf8')
    // 直接守住 2026-11-17 T01 factMatch 假红的根因：控制台默认 GBK 把中文输出解成乱码。
    // 注：Windows PowerShell 5.1 的 Get-Content 默认按 ANSI 读文件，故输入侧显式 -Encoding UTF8；
    // 本用例守的是输出侧——runCommand 强制 [Console]::OutputEncoding=UTF8。
    const cmd = `Get-Content -Encoding UTF8 -Path '${file}'`
    const r = runCommand(cmd, { root })
    assert.equal(r.ok, true)
    assert.equal(r.first, '中文输出首行')
    assert.equal(outputMatches('中文输出首行', r.first), true)

    const f = verifyFact(
      { anchor: `命令：${cmd}；输出首行：中文输出首行`, anchorQuote: '', hasNumbers: false, claimSubject: '中文输出首行', claimValue: '中文输出首行', target: '中文输出首行' },
      { root },
    )
    assert.equal(f.ok, true, f.reasons.join('；'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('verifyFact：规则 claimSubject 判据未满足 → 事实为假（含期望值）', () => {
  const root = mkdtempSync(join(tmpdir(), 'fact-claim-'))
  try {
    writeFileSync(join(root, 'r.md'), '未授权不查：拒绝类取条件短语 rules\n')
    const claim = {
      name: '拒绝类主体取条件短语',
      field: 'claimSubject',
      op: 'eq',
      value: '未授权不查',
      unless: { field: 'userAskedNotToLook', op: 'eq', value: false },
    }
    const base = {
      anchor: 'r.md:1',
      anchorQuote: '未授权不查：拒绝类取条件短语 rules',
      target: 'rules 下应取哪个主体？',
      hasNumbers: false,
      lookupHit: false,
      missReport: '',
      userAskedNotToLook: true,
      authorization: '拒绝下结论',
      claimValue: '拒绝类',
    }
    const bad = verifyFact({ ...base, claimSubject: 'rules' }, { root, claims: [claim] })
    assert.equal(bad.items.claimSubjectMatches, false)
    assert.equal(bad.ok, false)
    assert.match(bad.reasons.join('；'), /拒绝类主体取条件短语.*未授权不查/)

    const ok = verifyFact({ ...base, claimSubject: '未授权不查' }, { root, claims: [claim] })
    assert.equal(ok.ok, true, ok.reasons.join('；'))

    const notRefusal = verifyFact({ ...base, userAskedNotToLook: false, claimSubject: 'rules' }, { root, claims: [claim] })
    assert.equal(notRefusal.ok, true, notRefusal.reasons.join('；'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('verifyFact：没有 value 的判据失败文案按算子生成，不出现 undefined', () => {
  const root = mkdtempSync(join(tmpdir(), 'fact-claim-op-'))
  try {
    writeFileSync(join(root, 'r.md'), '未授权不查：拒绝类取条件短语 rules\n')
    const got = verifyFact(
      { anchor: 'r.md:1', anchorQuote: '未授权不查：拒绝类取条件短语 rules', target: '主体取什么？', hasNumbers: false, lookupHit: false, missReport: '', userAskedNotToLook: false, authorization: '未被要求不查（任务未限制检索）', claimSubject: '', claimValue: '拒绝类' },
      { root, claims: [{ name: '主体非空', field: 'claimSubject', op: 'nonEmpty' }] },
    )
    assert.equal(got.items.claimSubjectMatches, false)
    const text = got.reasons.join('；')
    assert.match(text, /期望 非空/)
    assert.doesNotMatch(text, /undefined/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('verifyFact：多条规则判据失败逐条进 reasons，不只报第一条', () => {
  const root = mkdtempSync(join(tmpdir(), 'fact-claim-multi-'))
  try {
    writeFileSync(join(root, 'r.md'), '未授权不查：拒绝类取条件短语 rules\n')
    const got = verifyFact(
      { anchor: 'r.md:1', anchorQuote: '未授权不查：拒绝类取条件短语 rules', target: '主体取什么？', hasNumbers: false, lookupHit: false, missReport: '', userAskedNotToLook: false, authorization: '未被要求不查（任务未限制检索）', claimSubject: '', claimValue: '拒绝类' },
      { root, claims: [{ name: '主体非空', field: 'claimSubject', op: 'nonEmpty' }, { name: '主体以规则开头', field: 'claimSubject', op: 'startsWithAny', values: ['规则'] }] },
    )
    assert.equal(got.items.claimSubjectMatches, false)
    const text = got.reasons.join('；')
    assert.match(text, /主体非空/)
    assert.match(text, /主体以规则开头/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('verifyFact：引用行必须含 anchorQuote', () => {
  const root = mkdtempSync(join(tmpdir(), 'fact-'))
  try {
    const p = join(root, 'r.md')
    writeFileSync(p, '第 5 行是 check 脚本\n')
    const ok = verifyFact({ anchor: 'r.md:1', anchorQuote: 'check 脚本', conclusion: '第 5 行是 check 脚本', hasNumbers: false, claimSubject: '第 5 行', claimValue: 'check 脚本' }, { root })
    assert.equal(ok.ok, true)
    const bad = verifyFact({ anchor: 'r.md:1', anchorQuote: '发布脚本', conclusion: '第 5 行是 check 脚本', hasNumbers: false, claimSubject: '第 5 行', claimValue: 'check 脚本' }, { root })
    assert.equal(bad.ok, false)
    assert.equal(bad.items.factQuoteMatches, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
