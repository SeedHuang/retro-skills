// 事实核验：命令复跑、引用内容、数字一致性
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { parseCommandAnchor, outputMatches, outputHasNumber, readAnchorText, verifyFact, extractClaimNumber } from './fact-check.mjs'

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
  assert.ok(Number.isNaN(extractClaimNumber('rules/a.md:13-19 是定义段')))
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
