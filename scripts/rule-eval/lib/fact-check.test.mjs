// 事实核验：命令复跑、引用内容、数字一致性
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { parseCommandAnchor, outputMatches, outputHasNumber, readAnchorText, runCommand, runCommandsBatch, factCommands, mutatesSession, verifyFact, extractClaimNumber, BATCH_MARK_PREFIX } from './fact-check.mjs'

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

// ── 批量会话（PowerShell 形态的命令并进一个 powershell 进程，按标记切回逐条结果）──

/** 夹具：一份 UTF-8 中文文件；每条命令先把自己的进程标识写进 pid-<序号>.txt，再输出正文。
 *  进程标识 = 进程号 + 进程启动时刻：批量会话退出后，单跑的进程可能拿到同一个进程号，只比进程号会误判 */
function batchFixture() {
  const root = mkdtempSync(join(tmpdir(), 'fact-'))
  const zh = join(root, 'zh.txt')
  writeFileSync(zh, '中文输出首行\n第二行\n', 'utf8')
  // 进程标识文件用绝对路径：被测命令改了会话的工作目录时，文件仍然落在夹具根目录
  const withPid = (n, command) => `$PID.ToString() + '@' + (Get-Process -Id $PID).StartTime.Ticks | Set-Content -LiteralPath '${join(root, `pid-${n}.txt`)}'; ${command}`
  const pids = (n) => Array.from({ length: n }, (_, i) => readFileSync(join(root, `pid-${i}.txt`), 'utf8').trim())
  return { root, zh, withPid, pids }
}

test('runCommandsBatch：两条 PowerShell 形态命令并进一个会话，结果与逐条 runCommand 相同', { skip: process.platform !== 'win32' }, () => {
  const { root, zh, withPid, pids } = batchFixture()
  try {
    writeFileSync(join(root, 'a.md'), '# a\n')
    writeFileSync(join(root, 'b.md'), '# b\n')
    const commands = [
      withPid(0, `Get-Content -Encoding UTF8 -Path '${zh}'`),
      withPid(1, 'Get-ChildItem -Path . -Filter *.md | Measure-Object | Select-Object -ExpandProperty Count'),
      // 输出是对象（表格）而非标量：会话内列宽会被别的命令带偏，这一条不采信批量结果、回退单跑
      withPid(2, 'Get-ChildItem -Path . -Filter *.md | Select-Object Name, Length'),
    ]
    const runs = runCommandsBatch(commands, { root })
    // 先读进程号，下面的单跑会覆盖进程号文件
    const pid = pids(3)
    // 前两条同号 = 同一个 powershell 进程（逐条 runCommand 会各起一个进程）；第三条回退成单独进程
    assert.equal(pid[0], pid[1])
    assert.notEqual(pid[2], pid[0])
    for (const command of commands) {
      assert.equal(runs.get(command).ok, true)
      assert.deepEqual(runs.get(command), runCommand(command, { root }))
    }
    assert.equal(runs.get(commands[0]).first, '中文输出首行')
    assert.equal(runs.get(commands[1]).first, '2')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('批量会话：必然失败的 cmdlet 判未通过且 reasons 指向该条，原生程序的非零退出码不漏成通过', { skip: process.platform !== 'win32' }, () => {
  const { root, zh } = batchFixture()
  try {
    const bad = 'Get-Content -Path 不存在的文件-xyz.md'
    const first = `Get-Content -Encoding UTF8 -Path '${zh}'`
    const nativeFail = 'Get-Date | Out-Null; node -e "process.exit(3)"'
    const after = `Get-Content -Encoding UTF8 -Path '${zh}' | Select-Object -Last 1`
    const commands = [first, bad, nativeFail, after]
    const runs = runCommandsBatch(commands, { root })
    assert.equal(runs.get(first).ok, true)
    assert.deepEqual(runs.get(bad), runCommand(bad, { root }))
    // try 正常结束，但 $LASTEXITCODE = 3：不算通过
    assert.deepEqual(runs.get(nativeFail), { ok: false, status: 3, first: '', text: '' })
    // 上一条留下的 $LASTEXITCODE = 3 不得记到下一条 cmdlet 头上
    assert.deepEqual(runs.get(after), runCommand(after, { root }))

    const got = verifyFact({ anchor: `命令：${bad}；输出首行：x`, conclusion: '文件存在', hasNumbers: false, claimSubject: 'x', claimValue: 'x' }, { root, runs })
    assert.equal(got.ok, false)
    assert.equal(got.items.factQuoteMatches, false)
    assert.match(got.reasons.join('；'), new RegExp(`命令未跑通（exit 1）：${bad}`))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('批量会话：命令输出里含标记的固定前缀时切分不串行', { skip: process.platform !== 'win32' }, () => {
  const { root, withPid, pids } = batchFixture()
  try {
    const commands = [
      withPid(0, `Write-Output '${BATCH_MARK_PREFIX}_1:0:0'`),
      withPid(1, `Write-Output '${BATCH_MARK_PREFIX}_0:1:7'`),
      withPid(2, "Write-Output 'tail'"),
    ]
    const runs = runCommandsBatch(commands, { root })
    // 三条同号 = 都在会话里执行；标记若被输出里的同前缀字面量带偏，断号之后的命令会回退成各起一个进程
    assert.equal(new Set(pids(3)).size, 1)
    // 输出逐条归位：没有被同前缀字面量截断，也没有串到相邻命令
    assert.equal(runs.get(commands[0]).first, `${BATCH_MARK_PREFIX}_1:0:0`)
    assert.equal(runs.get(commands[1]).first, `${BATCH_MARK_PREFIX}_0:1:7`)
    assert.equal(runs.get(commands[2]).first, 'tail')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('mutatesSession：命中会改动会话状态的写法，普通查询命令不命中', () => {
  const hit = [
    'Set-Location -Path sub', 'set-location sub', 'cd sub', 'CD sub', 'sl sub', 'chdir sub', 'Push-Location sub', 'popd',
    "$env:FACTX = 'leak'", '$ENV:FACTX', "Set-Item Env:FACTX 'leak'", "Remove-Item Env:FACTX",
    '$global:ErrorActionPreference = 1', '$script:fx', 'New-Variable -Name fx -Scope Script', 'Set-Variable -Name fx -Scope Global',
    "$PSDefaultParameterValues['Get-ChildItem:Force'] = $true",
    'function global:Get-Foo { }', 'function script:Get-Foo { }',
    'Set-Alias -Name gcz -Value Get-ChildItem', 'sal a b', 'New-Alias -Name gcz -Value Get-ChildItem', 'nal a b',
    'New-PSDrive -Name ZZ -PSProvider FileSystem -Root C:\\',
    '[Console]::OutputEncoding = 1', '[System.Console]::Title = 1', "[Environment]::SetEnvironmentVariable('FACTX','leak')",
    'Import-Module ./m.psm1', 'ipmo ./m.psm1', 'Add-Type -AssemblyName x',
    // 只读不写的环境变量命令也会命中：多跑一次进程，不影响结果
    'Get-ChildItem Env:',
  ]
  for (const command of hit) assert.equal(mutatesSession(command), true, command)
  const miss = [
    'Get-ChildItem -Path agents -Filter *.md -File -Recurse | Measure-Object | Select-Object -ExpandProperty Count',
    'Get-ChildItem -Directory skills | Measure-Object | Select-Object -ExpandProperty Count',
    "Get-ChildItem -Path rules -Recurse -File | Where-Object { $_.BaseName -like '*foo-rule*' } | Measure-Object | Select-Object -ExpandProperty Count",
    'Get-ChildItem -Path rules -Filter *.md -File -Recurse -Name',
    "Get-Content -Encoding UTF8 -Path 'zh.txt'",
    'Set-Content -Path a.txt -Value 1; Get-Content -Path a.txt',
    'New-Variable -Name fx -Value 1; $fx',
  ]
  for (const command of miss) assert.equal(mutatesSession(command), false, command)
})

test('批量会话：改动会话状态的命令各自单跑，后面的命令不沿用它留下的状态', { skip: process.platform !== 'win32' }, () => {
  const { root, withPid, pids } = batchFixture()
  try {
    mkdirSync(join(root, 'sub'))
    const nul = 'Get-Date | Out-Null'
    // [改动会话状态的命令, 紧跟其后、依赖该状态的命令, 后者单跑时的结果应满足的断言]
    const pairs = [
      ['Set-Location -Path sub; (Get-Location).Path', '(Get-Location).Path', (r) => assert.notEqual(r.first, join(root, 'sub'))],
      [`$env:FACTX = 'leak'; ${nul}`, `if (Test-Path Env:FACTX) { 'env=leak' } else { 'absent' }; ${nul}`, (r) => assert.equal(r.first, 'absent')],
      ["function global:Get-Foo { 'foo' }; 'x'", 'Get-Foo | Select-Object -First 1', (r) => assert.equal(r.ok, false)],
      [`Set-Alias -Name gcz -Value Get-ChildItem -Scope Global; ${nul}`, 'gcz -Name | Select-Object -First 1', (r) => assert.equal(r.ok, false)],
      [`$global:ErrorActionPreference = 'Continue'; ${nul}`, 'Write-Output x; Get-Content -Path 不存在的文件-xyz.md', (r) => assert.equal(r.ok, false)],
    ]
    // 首尾各放一条普通命令：它们留在同一个批量会话里（有标准输出，不会被 stderr 规则回退成单跑）
    const plain = "Write-Output 'plain'"
    const commands = [withPid(0, plain)]
    const wrapped = []
    pairs.forEach(([mutate, probe, check], i) => {
      const mutateCommand = withPid(1 + i * 2, mutate)
      const probeCommand = withPid(2 + i * 2, probe)
      commands.push(mutateCommand, probeCommand)
      wrapped.push({ mutateCommand, probeCommand, check })
    })
    commands.push(withPid(1 + pairs.length * 2, plain))
    const runs = runCommandsBatch(commands, { root })
    // 先读进程标识，下面的单跑会覆盖这些文件
    const marks = pids(commands.length)
    const session = marks[0]
    assert.equal(marks[marks.length - 1], session)
    wrapped.forEach(({ mutateCommand, probeCommand, check }, i) => {
      const mutateMark = marks[1 + i * 2]
      assert.notEqual(mutateMark, session, '改动会话状态的命令不在批量会话里')
      wrapped.slice(0, i).forEach((_, j) => assert.notEqual(mutateMark, marks[1 + j * 2], '各改动会话状态的命令互不同进程'))
      const got = runs.get(probeCommand)
      check(got)
      assert.deepEqual(got, runCommand(probeCommand, { root }))
      assert.deepEqual(runs.get(mutateCommand), runCommand(mutateCommand, { root }))
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('verifyFact：不传 runs 时仍单独执行命令，行为与传 runs 查表一致', { skip: process.platform !== 'win32' }, () => {
  const { root, zh } = batchFixture()
  try {
    const cmd = `Get-Content -Encoding UTF8 -Path '${zh}'`
    const answer = { anchor: `命令：${cmd}；输出首行：中文输出首行`, conclusion: '首行是中文输出首行', hasNumbers: false, claimSubject: '中文输出首行', claimValue: '中文输出首行' }
    const direct = verifyFact(answer, { root })
    assert.equal(direct.ok, true, direct.reasons.join('；'))
    assert.deepEqual(factCommands(answer), [cmd])
    assert.deepEqual(verifyFact(answer, { root, runs: runCommandsBatch(factCommands(answer), { root }) }), direct)
    // runs 里没有这条命令：仍单独执行，查不到不等于通过
    assert.deepEqual(verifyFact(answer, { root, runs: new Map() }), direct)
    const bad = { ...answer, anchor: `命令：Get-Content -Path 不存在的文件-xyz.md；输出首行：中文输出首行` }
    assert.equal(verifyFact(bad, { root, runs: new Map() }).ok, false)

    // 取数命令只在结论带统计数字时才收；命令锚与取数是同一条时收到两条（去重在 runCommandsBatch 里做）
    const count = 'Get-ChildItem -Path . -Filter *.txt | Measure-Object | Select-Object -ExpandProperty Count'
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
