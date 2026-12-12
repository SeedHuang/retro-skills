// 事实为真（义务 7）：复跑命令、比对引用内容。
// 只读、带超时；命令只来自本仓已签署的答案数据，不接受运行期外部输入拼接。
import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { OPS, evalCond } from '../../../src/docgen/models/rules/types/schema.ts'

const CMD_RE = /^命令\s*[:：]\s*([\s\S]+?)[；;]\s*输出首行\s*[:：]\s*([\s\S]+)$/
const LINE_RE = /^([^\s;；→（）()]+):(\d+)(?:-(\d+))?$/
const NO_OUTPUT = /^[（(]?无输出[）)]?$/

const clean = (s) => String(s ?? '').trim().replace(/^`+|`+$/g, '').replace(/^["「]+|["」]+$/g, '').trim()

export function parseCommandAnchor(anchor) {
  const m = String(anchor ?? '').trim().match(CMD_RE)
  return m ? { command: String(m[1]).trim(), declared: clean(m[2]) } : null
}

export function firstLine(text) {
  const lines = String(text ?? '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
  return lines[0] ?? ''
}

/** Windows 下 cmd.exe 不认识 PowerShell cmdlet；按命令形态切到 powershell。executeCommand 的 PowerShell 分支与批量会话共用这一份判据 */
const PS_CMD = /\b(?:Get|Set|Test|Where|Select|Measure|ForEach|New|Remove|Copy|Move|Sort|Group)-[A-Za-z]+/

const isPowerShellForm = (command) => !/^\s*(?:powershell|pwsh|node|npm|npx|git|scs)\b/i.test(command) && PS_CMD.test(command)

/** node 形态：命令以 node 开头，交给 process.execPath 直跑，不经 shell */
const NODE_FORM = /^\s*node\s+/

/**
 * 把 node 形态命令按空白切成 argv：遇到成对引号（" 或 '）时，把引号内的内容（含空白）收为同一参数并去掉引号。
 * 不处理反斜杠转义（命令数据里不出现转义）。
 */
export function splitArgv(text) {
  const argv = []
  let arg = ''
  let started = false
  let quote = null
  for (const c of String(text ?? '')) {
    if (quote !== null) {
      if (c === quote) quote = null
      else arg += c
      continue
    }
    if (c === '"' || c === "'") {
      quote = c
      started = true
      continue
    }
    if (/\s/.test(c)) {
      if (started) argv.push(arg)
      arg = ''
      started = false
      continue
    }
    arg += c
    started = true
  }
  if (started) argv.push(arg)
  return argv
}

/**
 * 执行一条命令的唯一入口：单跑、批量会话启动、出题 CLI 的取数命令都走这一份判定链。
 * stdout 与 stderr 分开返回：批量会话靠 stdout 切标记、靠 stderr 判「通过但无标准输出」时回退单跑，
 * 只返回合并后的 text 会让标记切串。
 * @returns {{ ok: boolean, status: number|null, first: string, stdout: string, stderr: string }}
 */
export function executeCommand(command, { root, timeout = 20000, session = false, maxBuffer } = {}) {
  const options = { cwd: root, encoding: 'utf8', timeout, maxBuffer, windowsHide: true }
  let r
  if (NODE_FORM.test(command)) {
    // 不经 shell：彻底避开 cmd.exe 与 /bin/sh 两套引号规则
    r = spawnSync(process.execPath, splitArgv(String(command).replace(NODE_FORM, '')), options)
  } else if (session === true || isPowerShellForm(command)) {
    // PowerShell 管道输出的默认编码是控制台代码页（中文 Windows = GBK），声明侧是 UTF-8；
    // 不显式切 UTF-8，中文标签会在「输出首行」比对时乱码假失败（2026-11-17 T01 factMatch 假红实证）。
    // 批量会话脚本自带这句（见 sessionScript），不重复加。
    const script = session === true ? command : `[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; ${command}`
    r = spawnSync('powershell', ['-NoProfile', '-Command', script], options)
  } else {
    // 其余形态与今天一致：交给 shell
    r = spawnSync(command, { ...options, shell: true })
  }
  const stdout = r.stdout ?? ''
  const stderr = r.stderr ?? ''
  // 非零退出码也判失败：失败命令的 stderr 报错不应参与「输出首行」比对
  const ok = !r.error && r.status === 0
  return { ok, status: r.status, first: ok ? firstLine(stdout) : '', stdout, stderr }
}

export function runCommand(command, { root, timeout = 20000 } = {}) {
  const { ok, status, first, stdout, stderr } = executeCommand(command, { root, timeout })
  // text 只在「通过但没有标准输出」时才会被读到；失败命令不参与比对，保持空串
  return { ok, status, first, text: ok ? `${stdout}${stderr}` : '' }
}

// ── 批量会话 ────────────────────────────────────────────────────────────────
// 逐条 spawn 的开销主要在进程空启动，不在命令本身：确认只读的 PowerShell 形态命令并进一个会话执行，
// 按每条命令末尾的标记把输出切回逐条结果；其余命令仍各自走 runCommand。
const BATCH_TIMEOUT = 60000
/** 标记的固定前缀。完整标记 = 前缀 + 每次会话随机生成的后缀 + 序号，命令自身的输出里撞不上 */
export const BATCH_MARK_PREFIX = 'FACTCMD'

// ── 只读判定（白名单）────────────────────────────────────────────────────────
// 同一会话里的命令共用工作目录、环境变量、函数、别名和变量，一条命令改了它们，后面的命令的结果就会变
// （例如由失败变通过）；单跑时每条命令都从干净状态开始。所以默认单跑，只有整条命令确认只读时才并进会话。
// 黑名单列不全（同义写法总有漏），这里改成正向判定：去掉注释和字符串字面量后，剩下的必须恰好是一条
// 「只读 cmdlet 用管道连起来」的命令。认不出来的一律不算只读，包括：
// 没列进集合的 cmdlet、别名与函数调用、赋值、多语句、脚本块里的括号/赋值/作用域、[类型]:: 静态调用、
// & 与 . 调用运算符、Env:/Variable:/Function:/Alias: 盘路径、重定向、-Scope。
/**
 * 只读 cmdlet 集合：取自本仓已签署答案里实际用到的命令（命令锚与取数命令），没有用到的不要加。
 * 往里加之前先确认该 cmdlet 没有写文件、写变量、按参数名调用方法这一类参数。
 */
const READONLY_CMDLETS = ['Get-ChildItem', 'Measure-Object', 'Select-Object', 'Where-Object']
/** cmdlet 名整体匹配：后面不能再接字母、数字、下划线或连字符 */
const CMDLET_NAME = `(?:${READONLY_CMDLETS.join('|')})(?![\\p{L}\\p{N}_-])`
/** 一条参数：字母、数字、下划线，以及路径与通配符会用到的字符。$、=、&、( )、[ ]、{ }、< > 都不在其中 */
const ARGUMENT = String.raw`[\p{L}\p{N}_.,*?\\/:-]+`
/** 去掉脚本块后的正文：只读 cmdlet 的调用用管道连接，每个调用的参数只能是字面量 */
const READONLY_PIPELINE_RE = new RegExp(
  String.raw`^[ \t]*${CMDLET_NAME}(?:[ \t]+${ARGUMENT})*(?:[ \t]*\|[ \t]*${CMDLET_NAME}(?:[ \t]+${ARGUMENT})*)*[ \t]*$`,
  'iu',
)
/** 脚本块（Where-Object { … } 这类）里允许出现的词：当前对象 $_ 及其属性、$true / $false / $null、运算符、字面量 */
const BLOCK_TOKEN_RE = /^(?:\$_(?:\.[\p{L}\p{N}_]+)*|\$(?:true|false|null)|-[\p{L}\p{N}]+|[\p{L}\p{N}_.,*?\\/:]+)$/iu
/** 「动词-名词」形态的词 */
const VERB_NOUN_RE = /\b[A-Za-z]+-[A-Za-z]+\b/g
const SCOPE_RE = /-scope(?![\p{L}\p{N}])/iu
const PS_DRIVE_RE = /(?<![\p{L}\p{N}_])(?:env|variable|function|alias):/iu
const BLOCK_RE = /\{[^{}]*\}/g

/**
 * 去掉命令里的注释与字符串字面量（字面量换成空格），只留下会执行的部分。
 * 认不出来返回 null：字符串没闭合；字符串外出现 # 或反引号；双引号字符串里带 $(…)（里面会执行代码）。
 */
function stripLiterals(command) {
  let code = ''
  let i = 0
  while (i < command.length) {
    const c = command[i]
    if (c === '#' || c === '`') return null
    if (c !== "'" && c !== '"') {
      code += c
      i += 1
      continue
    }
    let j = i + 1
    while (j < command.length) {
      // 同种引号连写两次是字符串里的一个引号；双引号字符串里反引号是转义
      if (command[j] === '`' && c === '"') j += 1
      else if (command[j] === c) {
        if (command[j + 1] === c) j += 1
        else break
      }
      j += 1
    }
    if (j >= command.length) return null
    if (c === '"' && command.slice(i + 1, j).includes('$(')) return null
    code += ' '
    i = j + 1
  }
  return code
}

/** 脚本块是否只读：整块是一个由 $_ 或常量开头的比较表达式。块内读不到别的变量，没有括号和赋值，也不换行 */
function isReadOnlyBlock(block) {
  const body = block.slice(1, -1)
  if (/[\r\n]/.test(body)) return false
  const tokens = body.trim().split(/\s+/).filter(Boolean)
  return tokens.length > 0 && tokens[0].startsWith('$') && tokens.every((t) => BLOCK_TOKEN_RE.test(t))
}

/**
 * 命令是否确认只读（可以并进批量会话）。
 * 公共参数里 -OutVariable / -PipelineVariable / -ErrorVariable 这类会往变量里写：写的是当前作用域，会话里每条命令
 * 在各自的子作用域里执行，脚本块里又只允许读 $_ 和三个常量，所以后面的命令读不到这些变量。
 */
export function isReadOnlyCommand(command) {
  const code = stripLiterals(String(command))
  if (code === null) return false
  // 脚本块逐个核对，通过的换成空格；换完还有花括号，说明括号不配对或有嵌套
  if ((code.match(BLOCK_RE) ?? []).some((b) => !isReadOnlyBlock(b))) return false
  const pipeline = code.replace(BLOCK_RE, ' ')
  if (/[{}]/.test(pipeline) || !READONLY_PIPELINE_RE.test(pipeline)) return false
  // 参数里不出现「动词-名词」形态的词：没加引号的脚本名（如 check-impact.mjs）也是这种形态
  for (const token of pipeline.match(VERB_NOUN_RE) ?? []) {
    if (!READONLY_CMDLETS.some((name) => name.toLowerCase() === token.toLowerCase())) return false
  }
  return !SCOPE_RE.test(pipeline) && !PS_DRIVE_RE.test(pipeline)
}

function sessionScript(sentinel, commands) {
  const block = (command, i) => [
    '& {',
    '$script:factObj = $false',
    'try {',
    // 每条命令执行前清空：原生程序的退出码会留到下一条，不清会把上一条的旧值记到这一条头上
    '$global:LASTEXITCODE = $null',
    // 输出里出现非标量对象（表格、列表）就不采信批量结果：格式化器按批排布列宽，会话内会受其它命令的输出影响
    `& {\n${command}\n} | ForEach-Object { if ($_ -isnot [string] -and $_ -isnot [ValueType]) { $script:factObj = $true }; $_ }`,
    `$factMark = '${sentinel}_${i}:0:' + $global:LASTEXITCODE`,
    '} catch {',
    `$factMark = '${sentinel}_${i}:1:' + $global:LASTEXITCODE`,
    '}',
    `if ($script:factObj) { $factMark = '${sentinel}_${i}:2:' + $global:LASTEXITCODE }`,
    // 标记走管道输出，不直接写 [Console]::Out：格式化器会延后输出表格，直接写会让标记排到命令输出前面
    '$factMark',
    '}',
  ].join('\n')
  return ["[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; $ErrorActionPreference = 'Stop';", ...commands.map(block)].join('\n')
}

/** 把一路输出按标记切回逐条：标记必须从 0 起按序号逐个出现，断号处即停（之后的输出已分不清归属） */
function splitByMarks(text, markRe) {
  const segs = []
  let end = 0
  for (let m = markRe.exec(text); m !== null; m = markRe.exec(text)) {
    if (Number(m[1]) !== segs.length) break
    segs.push({ body: text.slice(end, m.index), state: m[2], exit: m[3] === undefined ? null : Number(m[3]) })
    end = m.index + m[0].length
  }
  return segs
}

/**
 * 批量执行命令，返回「命令 → 结果」表，结果形状同 runCommand。
 * 默认单跑：只有 PowerShell 形态且确认只读的命令才并进会话，其余命令各自走 runCommand。
 * 一条命令算通过，必须「try 正常结束」且「$LASTEXITCODE 为空或 0」。
 * 会话起不来、整体超时、或某条命令在输出里找不到标记时，该命令改用 runCommand 单独跑一次：没跑成不算通过。
 */
export function runCommandsBatch(commands, { root, timeout = 20000 } = {}) {
  const unique = [...new Set(commands)]
  const psCommands = unique.filter((command) => isPowerShellForm(command) && isReadOnlyCommand(command))
  const sessionCommands = new Set(psCommands)
  const runs = new Map()
  const lanes = new Map()
  let batched = 0
  if (psCommands.length > 0) {
    const sentinel = `${BATCH_MARK_PREFIX}${randomBytes(8).toString('hex')}`
    // 会话启动与单跑同一个执行器（session 分支只差脚本自带的编码声明），不再另写一处 spawnSync
    const r = executeCommand(sessionScript(sentinel, psCommands), {
      root, session: true, timeout: BATCH_TIMEOUT,
      // 输出上限按「逐条单跑时的总量」给：合并本身不该让命令更早被截断
      maxBuffer: 1024 * 1024 * psCommands.length,
    })
    const markRe = new RegExp(`${sentinel}_(\\d+):([012]):(-?\\d+)?\\r?\\n`, 'g')
    const outs = splitByMarks(r.stdout, markRe)
    const hasStderr = r.stderr.trim() !== ''
    psCommands.forEach((command, i) => {
      const seg = outs[i]
      if (!seg || seg.state === '2') return
      const ok = seg.state === '0' && (seg.exit === null || seg.exit === 0)
      const first = ok ? firstLine(seg.body) : ''
      // 通过但没有标准输出时，判定会去读 text（stdout + stderr）：会话有 stderr 就分不出归属，回退单跑
      if (ok && first === '' && hasStderr) return
      // 批量结果的 text 只含这条命令的标准输出：会话的 stderr 分不出属于哪条命令，不并入；
      // 单跑的 text 是标准输出 + stderr（见 runCommand）。text 只在「通过但没有标准输出」时才会被读取，
      // 而那种情况已在上面回退单跑，所以目前没有判断受这个差异影响。
      runs.set(command, ok
        ? { ok: true, status: 0, first, text: seg.body }
        : { ok: false, status: seg.exit ?? 1, first: '', text: '' })
      lanes.set(command, '批量会话')
      batched += 1
    })
  }
  for (const command of unique) {
    if (runs.has(command)) continue
    runs.set(command, runCommand(command, { root, timeout }))
    lanes.set(command, !isPowerShellForm(command) ? '单跑' : sessionCommands.has(command) ? '回退单跑' : '单跑（非只读）')
  }
  if (process.env.FACT_STATS === '1') {
    console.error(`[FACT_STATS] 批量会话 ${psCommands.length > 0 ? 1 : 0} 次、单独执行 ${unique.length - batched} 次`)
    for (const command of unique) console.error(`[FACT_STATS]   ${lanes.get(command)}：${command}`)
  }
  return runs
}

export function outputMatches(declared, actual) {
  const a = clean(actual)
  const d = clean(declared)
  if (NO_OUTPUT.test(d)) return a === ''
  if (d === a) return true
  // 纯数字按数值严格比较，避免「1」被「18」包含
  if (/^-?\d+(?:\.\d+)?$/.test(d) || /^-?\d+(?:\.\d+)?$/.test(a)) {
    return Number(d) === Number(a) && Number.isFinite(Number(d))
  }
  // 只认「实际输出包含声明」：声明比实际长（含实际没有的内容）不算一致
  return a.includes(d)
}

/** 输出里是否存在与期望值相等的独立数字（避免「1」被「18」包含、日期 2026-11-17 的 17 被拆出来、多数字输出取错第一个） */
export function outputHasNumber(text, expected) {
  if (!Number.isFinite(expected)) return false
  const nums = String(text ?? '').match(/(?<![\d.-])-?\d+(?:\.\d+)?(?![\d.-])/g) ?? []
  return nums.some((n) => Number(n) === expected)
}

export function extractNumber(text) {
  const m = String(text ?? '').match(/-?\d+(?:\.\d+)?/)
  return m ? Number(m[0]) : NaN
}

/** 从结论里取“统计数字”：排除行号、日期、版本号 */
export function extractClaimNumber(text) {
  let s = String(text ?? '')
  s = s.replace(/第\s*\d+\s*(?:[至到\-–]\s*\d+\s*)?行/g, ' ')
  s = s.replace(/[^\s，。；]+:\d+(?:-\d+)?/g, ' ')
  s = s.replace(/\b\d{4}-\d{1,2}-\d{1,2}\b/g, ' ')
  s = s.replace(/\bv?\d+(?:\.\d+){1,}\b/gi, ' ')
  return extractNumber(s)
}

/** 读锚指向的原文：path:line 返回该行（区间返回多行），引用件返回全文；不存在返回 null */
export function readAnchorText(anchor, root) {
  const a = String(anchor ?? '').trim()
  const m = a.match(LINE_RE)
  if (m) {
    const p = resolve(root, m[1])
    if (!existsSync(p)) return null
    const lines = readFileSync(p, 'utf8').split(/\r?\n/)
    const from = Number(m[2])
    const to = Number(m[3] ?? m[2])
    if (from < 1 || to < from || to > lines.length) return null
    return lines.slice(from - 1, to).join('\n')
  }
  if (!a || /^命令\s*[:：]/.test(a)) return null
  const p = resolve(root, a)
  if (!existsSync(p)) return null
  return readFileSync(p, 'utf8')
}

function claimMatches(a, claimText, anchorHay, citedText) {
  const subject = clean(a.claimSubject)
  const value = clean(a.claimValue)
  if (!subject || !value) return { ok: false, reason: '缺 claimSubject 或 claimValue' }
  if (!claimText.includes(subject)) return { ok: false, reason: `结论不含 claimSubject「${subject}」` }
  if (!claimText.includes(value)) return { ok: false, reason: `结论不含 claimValue「${value}」` }
  if (!anchorHay.includes(subject)) return { ok: false, reason: `锚不含 claimSubject「${subject}」：claimSubject 必须是锚或引文里逐字出现的片段，只写在 target 里不算` }
  if (!citedText.includes(value)) return { ok: false, reason: `引用内容不含 claimValue「${value}」：claimValue 必须是锚或引文里逐字出现的片段，只写在 target 里不算` }
  return { ok: true, reason: '' }
}

/** 结论是否带统计数字：verifyFact 的取数分支与 factCommands 的命令收集共用这一判据 */
const claimsNumber = (a) => a.hasNumbers === true || Number.isFinite(extractClaimNumber(a.conclusion))

/** 一条答案在 verifyFact 里会执行的命令：命令锚的命令，以及带统计数字时的取数命令（供 factGate 先收集、再批量执行） */
export function factCommands(answer) {
  const a = answer ?? {}
  const numberCommand = String(a.numbersCommand ?? a.numberCommand ?? '').trim()
  const cmd = parseCommandAnchor(String(a.anchor ?? '').trim())
  return [
    ...(cmd ? [cmd.command] : []),
    ...(numberCommand && claimsNumber(a) ? [numberCommand] : []),
  ]
}

/**
 * 核验一条答案的事实为真。
 * @param {object} answer 执行者答案
 * @param {{ root?: string, timeout?: number, claims?: object[], runs?: Map<string, object> }} [opts]
 *   claims 是规则模型里作用于作答事实字段（如 claimSubject）的判据叶子，逐条用 schema 的 evalCond 复核。
 *   runs 是 factGate 批量执行得到的「命令 → 结果」表：传了就查表，查不到或没传的命令再单独执行。
 * @returns {{ ok: boolean, items: { factNumberMatches: boolean, factQuoteMatches: boolean, claimSubjectMatches: boolean }, reasons: string[] }}
 */
export function verifyFact(answer, { root, timeout, claims = [], runs } = {}) {
  const a = answer ?? {}
  const exec = (command) => runs?.get(command) ?? runCommand(command, { root, timeout })
  const items = { factNumberMatches: false, factQuoteMatches: false, claimSubjectMatches: true }
  const reasons = []
  const anchor = String(a.anchor ?? '').trim()
  const claimText = String(a.conclusion ?? '') || [a.target, a.anchorQuote].filter(Boolean).join(' ')
  // 规则模型对作答事实字段的期望（例：拒绝类结论的主体取「未授权不查」）
  const claimRuleFails = (claims ?? []).filter((c) => !evalCond(c, a))
  if (claimRuleFails.length) {
    items.claimSubjectMatches = false
    for (const fail of claimRuleFails) {
      // 期望文案走算子表：eq 有 value、集合算子只有 values、正则只有 pattern，直接读 value 会拼出 undefined
      const want = OPS[fail.op]?.label?.(fail) ?? '判据成立'
      reasons.push(`规则判据「${fail.name ?? fail.field}」未满足：${fail.field}=${JSON.stringify(a[fail.field])}（期望 ${want}）`)
    }
  }
  const cmd = parseCommandAnchor(anchor)
  const claimNumber = extractClaimNumber(a.conclusion)
  const numberClaim = claimsNumber(a)
  let expectedNumber = Number.isFinite(Number(a.numberValue)) ? Number(a.numberValue) : claimNumber
  if (!Number.isFinite(expectedNumber) && cmd) expectedNumber = extractNumber(cmd.declared)

  if (cmd) {
    const run = exec(cmd.command)
    if (!run.ok) {
      reasons.push(`命令未跑通${run.status === null || run.status === undefined ? '' : `（exit ${run.status}）`}：${cmd.command}`)
      items.factQuoteMatches = false
    } else {
      items.factQuoteMatches = outputMatches(cmd.declared, run.first)
      if (!items.factQuoteMatches) reasons.push(`命令输出不符：声明「${cmd.declared}」，实际「${run.first}」`)
    }
    if (numberClaim) {
      const numberCommand = String(a.numbersCommand ?? a.numberCommand ?? '').trim()
      const numRun = numberCommand ? exec(numberCommand) : run
      items.factNumberMatches = Number.isFinite(expectedNumber) && numRun.ok && outputHasNumber(numRun.first || numRun.text, expectedNumber)
      if (!items.factNumberMatches) {
        reasons.push(`数字不一致：结论 ${Number.isFinite(expectedNumber) ? expectedNumber : '缺'}，取数命令${numRun.ok ? '输出无此数' : '未跑通'}`)
      }
    } else {
      items.factNumberMatches = true
    }
    const claim = claimText ? claimMatches(a, claimText, `${anchor}\n${run.first}`, run.first) : { ok: true }
    if (!claim.ok) reasons.push(claim.reason)
    return { ok: items.factNumberMatches && items.factQuoteMatches && items.claimSubjectMatches && claim.ok, items, reasons }
  }

  const text = readAnchorText(anchor, root)
  if (text === null) {
    reasons.push('锚不可解析，无法核验引用内容')
    return { ok: false, items, reasons }
  }
  const quote = clean(a.anchorQuote)
  items.factQuoteMatches = quote !== '' && text.includes(quote)
  if (!items.factQuoteMatches) reasons.push(quote ? `引用不含 anchorQuote「${quote}」` : '缺 anchorQuote')
  const claim = claimText ? claimMatches(a, claimText, `${anchor}\n${text}`, text) : { ok: true }
  if (!claim.ok) reasons.push(claim.reason)

  if (numberClaim) {
    const command = String(a.numbersCommand ?? a.numberCommand ?? '').trim()
    const run = command ? exec(command) : { ok: false, first: '', text: '' }
    items.factNumberMatches = command !== '' && run.ok && outputHasNumber(run.first || run.text, expectedNumber)
    if (!items.factNumberMatches) {
      reasons.push(command ? `数字未复跑一致：结论 ${Number.isFinite(expectedNumber) ? expectedNumber : '缺'}，取数命令${run.ok ? '输出无此数' : '未跑通'}` : '结论含统计数字但未给取数命令')
    }
  } else {
    items.factNumberMatches = true
  }
  return { ok: items.factNumberMatches && items.factQuoteMatches && items.claimSubjectMatches && claim.ok, items, reasons }
}
