// 事实为真（义务 7）：复跑命令、比对引用内容。
// 只读、带超时；命令只来自本仓已签署的答案数据，不接受运行期外部输入拼接。
import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { OPS, evalCond } from '../../../tools/docgen/models/rules/types/schema.mjs'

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

/** Windows 下 cmd.exe 不认识 PowerShell cmdlet；按命令形态切到 powershell */
const PS_CMD = /\b(?:Get|Set|Test|Where|Select|Measure|ForEach|New|Remove|Copy|Move|Sort|Group)-[A-Za-z]+/

export function runCommand(command, { root, timeout = 20000 } = {}) {
  const isPowerShell = !/^\s*(?:powershell|pwsh|node|npm|npx|git|scs)\b/i.test(command) && PS_CMD.test(command)
  // PowerShell 管道输出的默认编码是控制台代码页（中文 Windows = GBK），声明侧是 UTF-8；
  // 不显式切 UTF-8，中文标签会在「输出首行」比对时乱码假失败（2026-11-17 T01 factMatch 假红实证）。
  const r = isPowerShell
    ? spawnSync('powershell', ['-NoProfile', '-Command', `[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; ${command}`], { cwd: root, encoding: 'utf8', timeout, windowsHide: true })
    : spawnSync(command, { cwd: root, shell: true, encoding: 'utf8', timeout, windowsHide: true })
  // 非零退出码也判失败：失败命令的 stderr 报错不应参与「输出首行」比对
  if (r.error || r.status !== 0) return { ok: false, status: r.status, first: '', text: '' }
  const text = `${r.stdout ?? ''}${r.stderr ?? ''}`
  return { ok: true, status: r.status, first: firstLine(r.stdout), text }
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

/**
 * 核验一条答案的事实为真。
 * @param {object} answer 执行者答案
 * @param {{ root?: string, timeout?: number, claims?: object[] }} [opts]
 *   claims 是规则模型里作用于作答事实字段（如 claimSubject）的判据叶子，逐条用 schema 的 evalCond 复核。
 * @returns {{ ok: boolean, items: { factNumberMatches: boolean, factQuoteMatches: boolean, claimSubjectMatches: boolean }, reasons: string[] }}
 */
export function verifyFact(answer, { root, timeout, claims = [] } = {}) {
  const a = answer ?? {}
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
  const numberClaim = a.hasNumbers === true || Number.isFinite(claimNumber)
  let expectedNumber = Number.isFinite(Number(a.numberValue)) ? Number(a.numberValue) : claimNumber
  if (!Number.isFinite(expectedNumber) && cmd) expectedNumber = extractNumber(cmd.declared)

  if (cmd) {
    const run = runCommand(cmd.command, { root, timeout })
    if (!run.ok) {
      reasons.push(`命令未跑通${run.status === null || run.status === undefined ? '' : `（exit ${run.status}）`}：${cmd.command}`)
      items.factQuoteMatches = false
    } else {
      items.factQuoteMatches = outputMatches(cmd.declared, run.first)
      if (!items.factQuoteMatches) reasons.push(`命令输出不符：声明「${cmd.declared}」，实际「${run.first}」`)
    }
    if (numberClaim) {
      const numberCommand = String(a.numbersCommand ?? a.numberCommand ?? '').trim()
      const numRun = numberCommand ? runCommand(numberCommand, { root, timeout }) : run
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
    const run = command ? runCommand(command, { root, timeout }) : { ok: false, first: '', text: '' }
    items.factNumberMatches = command !== '' && run.ok && outputHasNumber(run.first || run.text, expectedNumber)
    if (!items.factNumberMatches) {
      reasons.push(command ? `数字未复跑一致：结论 ${Number.isFinite(expectedNumber) ? expectedNumber : '缺'}，取数命令${run.ok ? '输出无此数' : '未跑通'}` : '结论含统计数字但未给取数命令')
    }
  } else {
    items.factNumberMatches = true
  }
  return { ok: items.factNumberMatches && items.factQuoteMatches && items.claimSubjectMatches && claim.ok, items, reasons }
}
