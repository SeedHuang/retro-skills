// 事实核验：命令复跑、引用内容、数字一致性
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { createRequire, syncBuiltinESMExports } from 'node:module'
import { REPO } from '../../common/lib/repo-root.mjs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { parseCommandAnchor, outputMatches, outputHasNumber, readAnchorText, runCommand, runCommandsBatch, factCommands, isReadOnlyCommand, verifyFact, extractClaimNumber, BATCH_MARK_PREFIX } from './fact-check.mjs'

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

// ── 批量会话（确认只读的 PowerShell 形态命令并进一个 powershell 进程，按标记切回逐条结果）──

/** 夹具目录：根下有 a.md、b.md，子目录 sub 下有 c.md */
function batchFixture() {
  const root = mkdtempSync(join(tmpdir(), 'fact-'))
  mkdirSync(join(root, 'sub'))
  for (const rel of ['a.md', 'b.md', 'sub/c.md']) writeFileSync(join(root, rel), '# x\n')
  return root
}
/** 只读命令：数根目录下的 .md 文件、按名字列出 */
const COUNT_MD = 'Get-ChildItem -Path . -Filter *.md | Measure-Object | Select-Object -ExpandProperty Count'
const LIST_MD = 'Get-ChildItem -Path . -Filter *.md -Name'
/** 只读命令，但输出是对象（表格）：会话内列宽会被别的命令带偏，不采信批量结果、回退单跑 */
const TABLE_MD = 'Get-ChildItem -Path . -Filter *.md | Select-Object Name, Length'
/** 只读命令：访问不存在的路径，在会话里和单跑时都判未通过 */
const MISSING = 'Get-ChildItem -Path 不存在的文件-xyz.md'
const CMDLET_ONLY = 'Get-Date | Out-Null'

/**
 * 会改动会话状态的 18 条写法：复评列出的写法 13 条（「function:script: 的函数定义」按两种写法都列了），加上一轮的 5 条。
 * 这 18 条只验判据（判为不进批量），不起进程；真正起进程的验证只取其中三种形态，见「改目录、设环境变量」那个用例。
 * 自己不带 cmdlet 的写法（${global:…} 赋值、$env: 赋值）补了一句 cmdlet：否则它不是 PowerShell 形态，本来就进不了会话。
 */
const STATE_CHANGING = [
  'Set-Variable -Name fx -Value 1 -Scope:Global',
  "Set-Variable -Name fy -Value 1 -Scope 'Global'",
  'Set-Variable -Name fz -Value 1 -S Global',
  'New-Variable -Name fw -Value 1 -Scope:Global',
  `\${global:fa} = 1; ${CMDLET_ONLY}`,
  `\${global:ErrorActionPreference} = 'Continue'; ${CMDLET_ONLY}`,
  "Set-Item -Path function:global:X -Value { 'x' }",
  "New-Item -Path function:script:X -Value { 'x' }",
  "function script:Get-Fc { 'fc' }",
  `\${function:script:Get-Fe} = { 'fe' }; ${CMDLET_ONLY}`,
  "filter global:Get-Bar { 'bar' }",
  'Set-Item -Path variable:global:X -Value 1',
  'New-Item -Path variable:global:ErrorActionPreference -Value Continue',
  'Set-Location -Path sub; (Get-Location).Path',
  `$env:FACTX = 'leak'; ${CMDLET_ONLY}`,
  "function global:Get-Foo { 'foo' }; 'x'",
  `Set-Alias -Name gcz -Value Get-ChildItem -Scope Global; ${CMDLET_ONLY}`,
  `$global:ErrorActionPreference = 'Continue'; ${CMDLET_ONLY}`,
]

const nodeRequire = createRequire(import.meta.url)

/**
 * 记录 run 里起的每一个进程，返回每次起进程的命令文本。起进程就是一次 spawnSync 调用：
 * runCommandsBatch 先起批量会话（一次调用，脚本里有全部进会话的命令），没进会话的命令之后各起一个进程。
 */
function recordSpawns(run) {
  const childProcess = nodeRequire('node:child_process')
  const realSpawnSync = childProcess.spawnSync
  const spawns = []
  childProcess.spawnSync = (...args) => {
    const result = realSpawnSync(...args)
    // PowerShell 形态：['powershell', ['-NoProfile', '-Command', 脚本], 选项]；
    // node 形态：[execPath, argv, 选项]（argv 已由 splitArgv 去掉引号）；其余形态：第一个参数就是命令文本
    const [file, argv, options] = args
    const text = !Array.isArray(argv) ? file : file === process.execPath ? `node ${argv.join(' ')}` : argv[2]
    // file / shell 是实参原文：判断「直连 execPath」还是「经 shell」只能看这两个，不能看上面拼出来的 text
    spawns.push({ text, file, shell: options?.shell === true })
    return result
  }
  // fact-check.mjs 用 ES 模块的具名导入拿 spawnSync：同步之后，它拿到的就是上面这个包装
  syncBuiltinESMExports()
  try {
    return { result: run(), spawns }
  } finally {
    childProcess.spawnSync = realSpawnSync
    syncBuiltinESMExports()
  }
}

/** 本仓已签署答案里会执行的全部命令（与事实门同一入口 factCommands） */
function signedCommands() {
  const dir = join(REPO, 'data', 'docgen', 'models', 'rules')
  const files = [join(dir, 'evals', 'common', 'answers.json'), ...readdirSync(join(dir, 'jsons')).map((rule) => join(dir, 'jsons', rule, 'eval', 'answers.json'))]
  const commands = new Set()
  for (const file of files) {
    if (!existsSync(file)) continue
    const { answers } = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
    for (const answer of answers ?? []) for (const command of factCommands(answer)) commands.add(command)
  }
  return [...commands]
}

test('runCommandsBatch：只读的 PowerShell 形态命令并进一个会话，结果与逐条 runCommand 相同', { skip: process.platform !== 'win32' }, () => {
  const root = batchFixture()
  try {
    const commands = [COUNT_MD, LIST_MD, TABLE_MD]
    const { result: runs, spawns } = recordSpawns(() => runCommandsBatch(commands, { root }))
    // 起了两个进程：会话（脚本里有全部三条），以及表格输出那一条的回退单跑
    assert.equal(spawns.length, 2)
    for (const command of commands) assert.ok(spawns[0].text.includes(command), `在会话脚本里：${command}`)
    assert.ok(spawns[1].text.includes(TABLE_MD))
    assert.equal(spawns[1].text.includes(COUNT_MD), false)
    for (const command of commands) {
      assert.equal(runs.get(command).ok, true)
      assert.deepEqual(runs.get(command), runCommand(command, { root }))
    }
    assert.equal(runs.get(COUNT_MD).first, '2')
    assert.equal(runs.get(LIST_MD).first, 'a.md')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('批量会话：会话里报错的只读命令判未通过，reasons 指向该条', { skip: process.platform !== 'win32' }, () => {
  const root = batchFixture()
  try {
    const commands = [LIST_MD, MISSING, COUNT_MD]
    const { result: runs, spawns } = recordSpawns(() => runCommandsBatch(commands, { root }))
    // 三条都在会话里执行，没有回退
    assert.equal(spawns.length, 1)
    for (const command of commands) assert.ok(spawns[0].text.includes(command))
    // 报错的那条判未通过，结果与单跑相同；它前后的命令不受影响
    assert.deepEqual(runs.get(MISSING), { ok: false, status: 1, first: '', text: '' })
    for (const command of commands) assert.deepEqual(runs.get(command), runCommand(command, { root }))

    const got = verifyFact({ anchor: `命令：${MISSING}；输出首行：x`, conclusion: '文件存在', hasNumbers: false, claimSubject: 'x', claimValue: 'x' }, { root, runs })
    assert.equal(got.ok, false)
    assert.equal(got.items.factQuoteMatches, false)
    assert.match(got.reasons.join('；'), new RegExp(`命令未跑通（exit 1）：${MISSING}`))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('批量会话：命令输出里含标记的固定前缀时切分不串行', { skip: process.platform !== 'win32' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'fact-'))
  try {
    // 只读命令的输出只能来自文件名，而 Windows 文件名里不能有冒号，所以用「前缀 + 序号 + 状态」的近似写法。
    // 完整标记还带每次会话随机生成的后缀，命令输出猜不到
    const names = [`${BATCH_MARK_PREFIX}_1-0-0.md`, `${BATCH_MARK_PREFIX}_0-1-7.md`, 'tail.md']
    for (const name of names) writeFileSync(join(root, name), 'x')
    const commands = names.map((name) => `Get-ChildItem -Path . -Filter ${name} -Name`)
    const { result: runs, spawns } = recordSpawns(() => runCommandsBatch(commands, { root }))
    assert.equal(spawns.length, 1, '三条都在会话里执行，没有回退')
    // 输出逐条归位：没有被同前缀的字面量截断，也没有串到相邻命令
    for (const [i, command] of commands.entries()) {
      assert.equal(runs.get(command).first, names[i])
      assert.deepEqual(runs.get(command), runCommand(command, { root }))
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('isReadOnlyCommand：只有集合里的只读 cmdlet 用管道连成的单条命令才算只读', () => {
  const readOnly = [
    'Get-ChildItem', 'get-childitem -Path . -Name', 'Get-ChildItem -Path C:\\tmp -Filter *.md -Recurse -File',
    COUNT_MD, LIST_MD, TABLE_MD,
    // 脚本块里只有当前对象 $_ 和常量；字符串字面量里的文字不参与判定
    "Get-ChildItem -Path . | Where-Object { $_.BaseName -like '*foo-rule*' } | Measure-Object | Select-Object -ExpandProperty Count",
    "Get-ChildItem -Path . | Where-Object { $_.PSIsContainer -eq $true -and $_.Name -notlike 'a*' } | Measure-Object",
    "Get-ChildItem -LiteralPath 'a b[c].md' -Name", "Get-ChildItem -Filter 'check-impact.mjs' -Name",
  ]
  for (const command of readOnly) assert.equal(isReadOnlyCommand(command), true, command)
  const notReadOnly = [
    // 复评要求一律不进批量的写法：赋值、function / filter、Set- 等开头的命令、-Scope、[类型]::、& 与 . 调用运算符、
    // $env:、variable: / function: / alias: 盘路径、重定向
    'Get-ChildItem | Where-Object { $fx = 1 }', 'Get-ChildItem; function Get-X { 1 }', 'Get-ChildItem | Where-Object { filter Get-X { 1 } }',
    'Set-Content -Path a.txt -Value 1', 'Add-Content -Path a.txt -Value 1', 'Remove-Item a.txt', 'Import-Module ./m.psm1',
    'Export-ModuleMember -Function x', 'Register-PSSessionConfiguration -Name x',
    'Get-ChildItem -Path x -Scope Global', 'Get-ChildItem -Scope:Global',
    '[Console]::Title = 1', 'Get-ChildItem | Where-Object { [System.Console]::Title = 1 }',
    'Get-ChildItem | & { Get-ChildItem }', '& ./a.ps1', '. ./a.ps1', 'Get-ChildItem | . ./a.ps1',
    '$env:FACTX = 1', 'Get-ChildItem Env:', 'Get-ChildItem -Path Variable:fx', 'Get-ChildItem -Path Function:Get-ChildItem', 'Get-ChildItem Alias:gcz',
    'Get-ChildItem > out.txt', 'Get-ChildItem >> out.txt', 'Get-ChildItem 2> err.txt', 'Get-ChildItem *>&1', 'Get-ChildItem | Out-File out.txt',
    // 没列进集合的 cmdlet、别名、缩写，以及多语句
    'Get-Content -Path a.txt', 'Test-Path a.txt', 'Select-String -Path a.txt -Pattern x', 'Sort-Object Name', 'ForEach-Object { $_.Name }',
    'Write-Output x', 'Get-Date', 'sl sub', 'cd sub', 'pushd sub', 'iex "Set-Location sub"', 'sal gcz Get-ChildItem', 'sv fx 1',
    'Get-ChildItem; Get-ChildItem', "Get-ChildItem\nGet-ChildItem", 'Get-ChildItemX', 'Microsoft.PowerShell.Management\\Get-ChildItem',
    // 脚本块里出现别的变量、括号、赋值、作用域、换行，或者块里是一条命令
    'Get-ChildItem | Where-Object { $fx -eq 1 }', 'Get-ChildItem | Where-Object { $_.Name -eq $fx }',
    'Get-ChildItem | Where-Object { $_.Name.GetType() }', 'Get-ChildItem | Where-Object { $_.Delete() }',
    'Get-ChildItem | Where-Object { $(Set-Location sub) }', 'Get-ChildItem | Where-Object { $global:fx }',
    'Get-ChildItem | Where-Object { $_.Name; Set-Location sub }', 'Get-ChildItem | Where-Object { $_.Name | Set-Location sub }',
    "Get-ChildItem | Where-Object { $_.Name\nSet-Location sub }", 'Get-ChildItem | Where-Object { Set-Location sub }',
    'Get-ChildItem | Where-Object { "$($_.Name)" }', 'Get-ChildItem | Where-Object { & { 1 } }', 'Get-ChildItem | Where-Object {}',
    // 字符串没闭合、字符串外出现 # 或反引号；参数里有括号、$、方括号，或者有「动词-名词」形态的词
    "Get-ChildItem -Path 'x", "Get-ChildItem -Path 'x''", 'Get-ChildItem # 注释', 'Get-ChildItem -Path x`y',
    'Get-ChildItem -Path (a)', 'Get-ChildItem -Path $home', 'Get-ChildItem -Path a[1].txt', 'Get-ChildItem -Path check-impact.mjs',
    '',
  ]
  for (const command of notReadOnly) assert.equal(isReadOnlyCommand(command), false, command)
})

test('会改动会话状态的 18 条写法都判为不进批量（只验判据，不起进程）', () => {
  assert.equal(STATE_CHANGING.length, 18)
  for (const command of STATE_CHANGING) assert.equal(isReadOnlyCommand(command), false, command)
})

test('批量会话：改目录、设环境变量、Set-Item function:global: 三种形态各自单独起进程，会话里的探针结果与逐条 runCommand 一致', { skip: process.platform !== 'win32' }, () => {
  const root = batchFixture()
  try {
    const leaking = [
      'Set-Location -Path sub; (Get-Location).Path',
      `$env:FACTX = 'leak'; ${CMDLET_ONLY}`,
      "Set-Item -Path function:global:X -Value { 'x' }",
    ]
    // 探针排在三条命令后面：改目录那条若留在会话里，探针会数到子目录里的文件
    const commands = [...leaking, COUNT_MD]
    const { result: runs, spawns } = recordSpawns(() => runCommandsBatch(commands, { root }))
    const [session, ...singles] = spawns
    assert.ok(session.text.includes(COUNT_MD), '探针在会话里')
    // 三条命令都不在会话里，各自单独起一个进程，那个进程只跑它自己
    assert.equal(singles.length, leaking.length)
    for (const command of leaking) {
      const own = singles.filter((spawn) => spawn.text.includes(command))
      assert.equal(own.length, 1, `各自单独起进程：${command}`)
      assert.equal(commands.filter((other) => own[0].text.includes(other)).length, 1, `这次起进程只跑它自己：${command}`)
      assert.equal(session.text.includes(command), false, `不在会话里：${command}`)
    }
    // 探针在会话里拿到的是干净状态下的结果：工作目录是根目录
    assert.deepEqual(runs.get(COUNT_MD), runCommand(COUNT_MD, { root }))
    assert.equal(runs.get(COUNT_MD).first, '2')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('真实答案里的命令按形态分流：PowerShell 形态只读并进同一个批量会话，node 形态单跑', { skip: process.platform !== 'win32' }, () => {
  // PowerShell 形态的口径与只读判定无关：不是显式解释器开头，又带 cmdlet
  const psForm = (command) => !/^\s*(?:powershell|pwsh|node|npm|npx|git|scs)\b/i.test(command) && /\b(?:Get|Set|Test|Where|Select|Measure|ForEach|New|Remove|Copy|Move|Sort|Group)-[A-Za-z]+/.test(command)
  const commands = signedCommands()
  assert.ok(commands.length > 0, '真实答案里应当有命令')
  // M4 之后真实命令全换成 node 形态：PowerShell 形态的条数归 0 是迁移结果，不能再拿「至少 2 条」当前件
  const batchable = commands.filter(psForm)
  const nodeForm = commands.filter((command) => /^\s*node\s+/.test(command))
  assert.deepEqual(
    commands.filter((command) => !psForm(command) && !/^\s*node\s+/.test(command)),
    [],
    '非 PowerShell 形态的真实命令只应是 node 形态',
  )

  // 一支：PowerShell 形态仍须确认只读、仍须并进同一个批量会话（迁移后这支为空，非空时按原判据验）
  for (const command of batchable) assert.equal(isReadOnlyCommand(command), true, `真实命令不在只读集合里：${command}`)
  if (batchable.length > 0) {
    const { result: runs, spawns } = recordSpawns(() => runCommandsBatch(batchable, { root: REPO }))
    // 只起了一个进程，会话脚本里有全部真实命令
    assert.equal(spawns.length, 1)
    for (const command of batchable) assert.ok(spawns[0].text.includes(command))
    // 批量结果与逐条单跑相同
    for (const command of batchable) assert.deepEqual(runs.get(command), runCommand(command, { root: REPO }))
  }

  // 另一支：node 形态按 PRD §6.3 的决策走单跑——不并进会话，一条命令一个进程（进程数 = 命令数）
  const { result: nodeRuns, spawns: nodeSpawns } = recordSpawns(() => runCommandsBatch(nodeForm, { root: REPO }))
  assert.equal(nodeSpawns.length, nodeForm.length, 'node 形态各自单跑')
  // 不带 shell：直连 process.execPath。只看实参 file / shell，不看 recordSpawns 自己拼的 text
  for (const spawn of nodeSpawns) {
    assert.equal(spawn.file, process.execPath, `node 形态应直连 execPath：${spawn.text}`)
    assert.equal(spawn.shell, false, `node 形态不应经 shell：${spawn.text}`)
  }
  assert.equal(nodeRuns.size, nodeForm.length)
})

test('verifyFact：不传 runs 时仍单独执行命令，行为与传 runs 查表一致', { skip: process.platform !== 'win32' }, () => {
  const root = batchFixture()
  try {
    const cmd = LIST_MD
    const answer = { anchor: `命令：${cmd}；输出首行：a.md`, conclusion: '首行是 a.md', hasNumbers: false, claimSubject: 'a.md', claimValue: 'a.md' }
    const direct = verifyFact(answer, { root })
    assert.equal(direct.ok, true, direct.reasons.join('；'))
    assert.deepEqual(factCommands(answer), [cmd])
    assert.deepEqual(verifyFact(answer, { root, runs: runCommandsBatch(factCommands(answer), { root }) }), direct)
    // runs 里没有这条命令：仍单独执行，查不到不等于通过
    assert.deepEqual(verifyFact(answer, { root, runs: new Map() }), direct)
    const bad = { ...answer, anchor: `命令：${MISSING}；输出首行：a.md` }
    assert.equal(verifyFact(bad, { root, runs: new Map() }).ok, false)

    // 取数命令只在结论带统计数字时才收；命令锚与取数是同一条时收到两条（去重在 runCommandsBatch 里做）
    const count = COUNT_MD
    assert.deepEqual(factCommands({ ...answer, hasNumbers: true, numbersCommand: count }), [cmd, count])
    assert.deepEqual(factCommands({ ...answer, hasNumbers: true, numbersCommand: cmd }), [cmd, cmd])
    assert.deepEqual(factCommands({ ...answer, hasNumbers: false, numbersCommand: count }), [cmd])
    assert.deepEqual(factCommands({ ...answer, hasNumbers: true }), [cmd])
    assert.deepEqual(factCommands({ anchor: 'r.md:1', hasNumbers: true, numbersCommand: count }), [count])
    assert.deepEqual(factCommands({ anchor: 'r.md:1', hasNumbers: false, numbersCommand: count }), [])
    assert.deepEqual(factCommands(undefined), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── 事实为真（义务 7）：对真实数据跑一遍事实门，堵住「跑了不判」──

test('事实为真：真实答案跑 factGate，两个数据集都通过', async (t) => {
  // 事实门的命令从仓根跑 node 形态、读 output/：生成物不在就先跳过，不制造环境相关的红
  const missing = ['output/agents', 'output/rules'].filter((rel) => !existsSync(join(REPO, rel)))
  if (missing.length > 0) {
    t.skip(`先跑 npm run agents:generate 与 npm run rules:generate（缺 ${missing.join('、')}）`)
    return
  }
  // 与 GATE 同一入口：同一份规则的数据集、同一个 factGate
  const { locateConfig, loadInputs, factGate } = await import('../eval/rule-report.mjs')
  const { cases, answers } = loadInputs(locateConfig(REPO, 'evidence-before-conclusion'))
  const got = factGate(REPO, cases, answers)
  // 逐条 reasons 一起打出来：红了能直接看出是哪条义务（引用 / 数字 / 命令）没成立
  const bad = got.bad.map((row) => `${row.id}: ${row.reasons.join(' / ')}`).sort()
  assert.deepEqual(bad, [], `事实门未过：${bad.join('；')}`)
  assert.equal(got.ok, true)
  // 没有需要核验的用例时 ok 恒真：钉住前件，别让「require 被删到只剩 1 条」继续绿。
  // 13 = common 5 条 + specific 8 条（附录 A 的 TC-024 / TC-025 同一口径）。取相等不取 >= 是故意的：
  // 少一条就说明有 require 被摘掉，必须回来同改本行；多一条也要回来确认新用例确实进了事实门
  assert.equal(got.total, 13, '真实数据里需要核验事实的用例共 13 条（common 5 + specific 8）')
})
