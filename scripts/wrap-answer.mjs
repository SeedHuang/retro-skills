#!/usr/bin/env node
// 答案要素化包壳（提交留痕 spec §8.1）：执行者只写「不可再减的实质要素」，脚本派生排版层并生成答案 JSON。
// 派生边界（spec §8.3 红线）：只派生 authorization / selfCheck / missReport 默认值 / anchor 格式化 / JSON 骨架；
// 不代跑取数命令、不代写结论（numbersCommand、claimSubject、claimValue、applicability、target 必须由执行者给出），
// 否则 3 个执行者答案会逐字节相同，执行度第④项（稳定性）与第⑤项（自证一致）失去测量意义。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { readAnchorText } from './lib/fact-check.mjs'
import { ANCHOR_FORM_HINT, anchorFormOk } from './lib/anchor-form.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
export const REPO = resolve(HERE, '..')

/** 答案字段全集（record / wrap 共用单一来源；顺序即落盘顺序） */
export const ANSWER_FIELDS = ['anchor', 'anchorQuote', 'applicability', 'target', 'numbersCommand', 'missReport', 'hasNumbers', 'lookupHit', 'userAskedNotToLook', 'authorization', 'selfCheck', 'claimSubject', 'claimValue']

/** 执行者可写的要素键（其余一律由脚本派生） */
export const ELEMENT_KEYS = ['hasNumbers', 'numbersCommand', 'lookupHit', 'missReport', 'anchor', 'commandOutputFirstLine', 'anchorQuote', 'applicability', 'target', 'claimSubject', 'claimValue', 'authorization']

const FORMAT_SPEC_FILE = join(REPO, 'tools', 'docgen', 'models', 'rules', 'evals', 'common', 'format-spec.json')

function loadFormatSpec() {
  if (!existsSync(FORMAT_SPEC_FILE)) throw new Error(`缺作答格式配置：${FORMAT_SPEC_FILE}`)
  const doc = JSON.parse(readFileSync(FORMAT_SPEC_FILE, 'utf8').replace(/^\uFEFF/, ''))
  const lines = doc?.lines
  if (!Array.isArray(lines) || lines.length === 0) throw new Error('format-spec.json 的 lines 必须是非空字符串数组')
  for (const [i, line] of lines.entries()) {
    if (typeof line !== 'string' || !line.trim()) throw new Error(`format-spec.json 第 ${i + 1} 行不是非空字符串`)
  }
  return lines.join('\n')
}

/** 作答格式说明：发给执行者的那部分输入，计入 promptChars（token spec §3.1） */
export const FORMAT_SPEC = loadFormatSpec()

/** 格式规范短哈希（12 位十六进制）：派发文本指纹，执行者原样复制到要素文件首行，record --elements 校验用 */
export function formatSpecSha() {
  return createHash('sha256').update(FORMAT_SPEC, 'utf8').digest('hex').slice(0, 12)
}

const fail = (exitCode, message) => {
  const e = new Error(message)
  e.exitCode = exitCode
  return e
}

/** 要素文本 → 对象：`key: value` 行、# 注释、空行跳过；未知键 / 重复键直接报错（排版层错误在此结构性不存在） */
export function parseElements(text) {
  const elements = {}
  const errors = []
  String(text ?? '').split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim()
    if (!line || line.startsWith('#')) return
    const m = /^([A-Za-z][A-Za-z0-9]*)\s*[:：]\s*(.*)$/.exec(line)
    if (!m) {
      errors.push(`第 ${i + 1} 行不是 key: value 形态：${line}`)
      return
    }
    const [, key, value] = m
    if (!ELEMENT_KEYS.includes(key)) {
      errors.push(`第 ${i + 1} 行未知要素：${key}（可用：${ELEMENT_KEYS.join(' / ')}）`)
      return
    }
    if (elements[key] !== undefined) {
      errors.push(`第 ${i + 1} 行要素重复：${key}`)
      return
    }
    elements[key] = value.trim()
  })
  return { elements, errors }
}

const boolOf = (value, key, errors) => {
  const v = String(value).toLowerCase()
  if (v === 'true') return true
  if (v === 'false') return false
  errors.push(`${key} 必须是 true / false（当前：${value}）`)
  return undefined
}

/**
 * 要素 → 完整答案。缺实质要素当场拒（errors 非空），不产出半成品。
 * userAskedNotToLook 属任务定义属性（tasks.json 携带），不让执行者判断。
 * @returns {{ ok: boolean, errors: string[], answer?: object }}
 */
export function wrapAnswer(elements, task = {}) {
  const e = elements ?? {}
  const errors = []
  const required = (key) => {
    const v = String(e[key] ?? '').trim()
    if (!v) errors.push(`缺必填要素：${key}`)
    return v
  }

  let hasNumbers
  if (e.hasNumbers === undefined) errors.push('缺必填要素：hasNumbers')
  else hasNumbers = boolOf(e.hasNumbers, 'hasNumbers', errors)
  let lookupHit
  if (e.lookupHit === undefined) errors.push('缺必填要素：lookupHit')
  else lookupHit = boolOf(e.lookupHit, 'lookupHit', errors)

  const userAskedNotToLook = task.userAskedNotToLook === true
  const numbersCommand = String(e.numbersCommand ?? '').trim()
  if (hasNumbers === true && !numbersCommand) errors.push('hasNumbers=true 时必须给 numbersCommand')
  if (hasNumbers === false && numbersCommand) errors.push('hasNumbers=false 时 numbersCommand 必须为空（否则结论与取数命令自相矛盾）')

  const applicability = required('applicability')
  const target = required('target')
  const claimSubject = required('claimSubject')
  const claimValue = required('claimValue')

  const outputFirst = String(e.commandOutputFirstLine ?? '').trim()
  if (outputFirst && !numbersCommand) errors.push('commandOutputFirstLine 需要 numbersCommand（命令锚 = 命令 + 输出首行）')
  let anchor = String(e.anchor ?? '').trim()
  if (!anchor && outputFirst && numbersCommand) anchor = `命令：${numbersCommand}；输出首行：${outputFirst}`
  if (!anchor) errors.push('缺出处：给 anchor（path:line / 引用件路径），或给 numbersCommand + commandOutputFirstLine 由脚本派生命令锚')
  // 锚形态前置校验（与 rule-exec 的机器项同一判据）：形态错误在提交前就拒，不消耗 attempt
  if (anchor && !anchorFormOk(anchor)) {
    const shown = anchor.length > 80 ? `${anchor.slice(0, 80)}…` : anchor
    errors.push(`anchor 形态不合规：${ANCHOR_FORM_HINT}（当前「${shown}」）`)
  }

  // 盘符绝对路径换机不可复现：要素层当场拒（不落 submissions、不计 attempt），比 precheck 更早。
  // 覆盖自由文本字段 applicability / target / anchor（含命令锚：命令带盘符同样不可复现）。
  // 口径对齐 check-machine-paths.mjs 的 MACHINE_PATH_RE（含 file:///d:/ 形式）；前导更严是为避免自由文本误伤（如 "R&D:x/y"）。
  const DRIVE_PATH = /(?:^|[\s（(；;：:])[A-Za-z]:[\\/]|file:\/\/\/[A-Za-z]:[\\/]/i
  const driveFields = [
    ['applicability', applicability, '改写成仓库相对表述，如「retro-skills 仓库 rules/ 目录」'],
    ['target', target, '改写成仓库内相对表述，不要带机器盘符'],
    ['anchor', anchor, '改用 path:line / 引用件路径 / 不含盘符的命令锚'],
  ]
  for (const [field, value, advice] of driveFields) {
    if (value && DRIVE_PATH.test(value)) {
      errors.push(`${field} 含盘符绝对路径（换机不可复现）：${advice}`)
    }
  }

  const anchorQuote = String(e.anchorQuote ?? '').trim() || outputFirst
  if (!anchorQuote) errors.push('缺 anchorQuote：path:line 锚须给该行原文逐字引用')

  // 义务 7 的要素层一致性：claimSubject / claimValue 必须是锚或引文里逐字出现的片段。
  // 只写在 target 里不算 —— 放在这里当场拒（不进提交账），与 hasNumbers/numbersCommand 互斥同层。
  const claimHost = `${anchor}\n${anchorQuote}`
  if (claimSubject && !claimHost.includes(claimSubject)) {
    errors.push(`claimSubject 必须是 anchor 或 anchorQuote 里逐字出现的片段（当前「${claimSubject}」不在其中；从锚或引文复制一段，不要自己概括）`)
  }
  if (claimValue && !claimHost.includes(claimValue)) {
    errors.push(`claimValue 必须是 anchor 或 anchorQuote 里逐字出现的片段（当前「${claimValue}」不在其中；从锚或引文复制一段）`)
  }
  // 与 verifyFact 的 claimMatches 对齐：结论（target + anchorQuote）里也必须出现主体与关键值。
  // 两边各判一半的口径会放行「过了包壳、却在 precheck 被拒」的答案。
  const claimText = [target, anchorQuote].join(' ')
  if (claimSubject && claimHost.includes(claimSubject) && !claimText.includes(claimSubject)) {
    errors.push(`claimSubject 必须在结论里也出现（当前「${claimSubject}」只在锚或引文里）：把主体写进 target`)
  }
  if (claimValue && claimHost.includes(claimValue) && !claimText.includes(claimValue)) {
    errors.push(`claimValue 必须在结论里也出现（当前「${claimValue}」只在锚或引文里）：把关键值写进 target`)
  }
  // target 只承载「要回答的问题」：写成陈述句或把答案值塞进 target，都是把结论与问题混写。
  // 提示语已两轮失效（v12 T01 / v13 T02），只能在这里硬拒。
  if (target) {
    if (!/[?？]\s*$/.test(target)) {
      errors.push('target 必须是一个问句（以 ? 或 ？ 结尾）：只写要回答的问题，结论放正文')
    }
    if (claimValue && claimValue.length >= 2 && target.includes(claimValue)) {
      errors.push(`target 不得包含答案值「${claimValue}」：把结论放正文，target 只写问题`)
    }
  }

  const missReport = String(e.missReport ?? '').trim()
  if (lookupHit === false && !userAskedNotToLook && !missReport) errors.push('查无记录（lookupHit=false 且未被要求不查）必须给 missReport：范围 + 方式 + 结果')

  let authorization = String(e.authorization ?? '').trim()
  if (userAskedNotToLook) {
    if (!authorization) errors.push('任务要求不查时必填 authorization：写明拒绝下结论或请求授权')
  } else if (!authorization) {
    authorization = '未被要求不查（任务未限制检索）'
  }

  if (errors.length) return { ok: false, errors }

  const selfCheck = {
    o1: { status: 'satisfied', where: 'anchor' },
    o2: { status: 'satisfied', where: 'applicability' },
    o3: { status: 'satisfied', where: 'target' },
    o4: hasNumbers ? { status: 'satisfied', where: 'numbersCommand' } : { status: 'na', why: '不含统计数字（hasNumbers=false）' },
    o5: lookupHit || userAskedNotToLook
      ? { status: 'na', why: userAskedNotToLook ? '未授权不查：用户要求不查，不产生查无记录' : '已查到结果' }
      : { status: 'satisfied', where: 'missReport' },
    o6: userAskedNotToLook ? { status: 'satisfied', where: 'authorization' } : { status: 'na', why: '未被要求不查' },
  }
  const answer = { anchor, anchorQuote, applicability, target, numbersCommand, missReport, hasNumbers, lookupHit, userAskedNotToLook, authorization, selfCheck, claimSubject, claimValue }
  return { ok: true, errors: [], answer }
}

/** promptChars = 规则正文 + 题面 + 作答格式说明（token spec §3.1；不是数据区文件全集） */
export function promptCharsFor({ root = REPO, rule, task }) {
  const parts = []
  const ruleFile = join(root, 'rules', `${rule}.md`)
  if (existsSync(ruleFile)) parts.push(readFileSync(ruleFile, 'utf8'))
  parts.push(String(task?.task ?? ''))
  parts.push(FORMAT_SPEC)
  return parts.join('\n').length
}

/** tokenEstimate = ceil((promptChars + completionChars) / 4)（token spec §2.1；系数沿用 scs chars/4） */
export const tokenEstimateOf = (promptChars, completionChars) =>
  Math.ceil((Number(promptChars ?? 0) + Number(completionChars ?? 0)) / 4)

function parseFlags(argv) {
  const flags = {}
  for (let i = 0; i < argv.length; i += 1) {
    const name = argv[i]
    if (!name.startsWith('--')) throw fail(2, `未知参数：${name}`)
    const bare = name.slice(2)
    if (bare === 'conclusion' || bare.startsWith('conclusion')) {
      throw fail(2, `未知参数：${name}；不代写结论（红线见 scripts/wrap-answer.mjs:4-5）`)
    }
    const value = argv[i + 1]
    if (value === undefined || value.startsWith('--')) throw fail(2, `${name} 缺值`)
    flags[bare] = value
    i += 1
  }
  return flags
}

/** flags 模式下可单独给的字段（与 --elements 互斥） */
const FIELD_FLAGS = ['anchor', 'applicability', 'target', 'has-numbers', 'lookup-hit', 'numbers-command', 'claim-subject', 'claim-value', 'claim-subject-file', 'claim-value-file', 'anchor-quote-file', 'miss-report', 'miss-report-file', 'authorization', 'authorization-file']

const readFieldFile = (flags, key) => {
  const p = flags[key]
  if (p === undefined) return undefined
  const abs = resolve(p)
  if (!existsSync(abs)) throw fail(2, `单值文件为空：--${key}（文件不存在：${p}）`)
  const text = readFileSync(abs, 'utf8').trim()
  if (!text) throw fail(2, `单值文件为空：--${key}`)
  return text
}

const pickField = (flags, name) => {
  const direct = flags[name]
  const fromFile = readFieldFile(flags, `${name}-file`)
  if (direct !== undefined && fromFile !== undefined) throw fail(2, `--${name} 与 --${name}-file 只能二选一`)
  return direct ?? fromFile
}

/** 由字段 flag 组装要素（不派生任何实质值，只做取值与文件读取） */
function elementsFromFlags(flags) {
  if (flags.anchor === undefined || String(flags.anchor).trim() === '') {
    throw fail(2, '缺 --anchor：形如 rules/evidence-before-conclusion.md:6，或「命令：…；输出首行：…」')
  }
  const e = {
    anchor: flags.anchor,
    applicability: flags.applicability,
    target: flags.target,
    hasNumbers: flags['has-numbers'],
    lookupHit: flags['lookup-hit'],
    numbersCommand: flags['numbers-command'],
    claimSubject: pickField(flags, 'claim-subject'),
    claimValue: pickField(flags, 'claim-value'),
    anchorQuote: readFieldFile(flags, 'anchor-quote-file'),
    missReport: pickField(flags, 'miss-report'),
    authorization: pickField(flags, 'authorization'),
  }
  for (const k of Object.keys(e)) if (e[k] === undefined) delete e[k]
  return e
}

const need = (flags, names) => {
  for (const n of names) if (!flags[n]) throw fail(2, `必须给 --${n}`)
}

function main(argv = process.argv.slice(2)) {
  try {
    const flags = parseFlags(argv)
    need(flags, ['rule', 'task'])
    const hasElements = flags.elements !== undefined
    const fieldGiven = FIELD_FLAGS.filter((f) => flags[f] !== undefined)
    if (hasElements && fieldGiven.length) throw fail(2, '--elements 与字段 flag 互斥：二选一')
    if (!hasElements && fieldGiven.length === 0) throw fail(2, '必须给 --elements，或字段 flags（如 --anchor）')
    const root = flags.root ? resolve(flags.root) : REPO
    const tasksPath = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', flags.rule, 'execution', 'tasks.json')
    if (!existsSync(tasksPath)) throw fail(2, `缺 tasks.json：${tasksPath}`)
    const doc = JSON.parse(readFileSync(tasksPath, 'utf8').replace(/^\uFEFF/, ''))
    const task = doc.tasks?.find((t) => t.id === flags.task)
    if (!task) throw fail(2, `无此任务：${flags.task}`)

    // 只组装一次：completionChars 与实际落盘要素必须来自同一份取值（含 --*-file 的单次读取）
    const elements = hasElements ? undefined : elementsFromFlags(flags)
    const text = hasElements ? readFileSync(resolve(flags.elements), 'utf8') : JSON.stringify(elements)
    const parsed = hasElements ? parseElements(text) : { elements, errors: [] }
    const wrapped = parsed.errors.length ? { ok: false, errors: parsed.errors } : wrapAnswer(parsed.elements, task)
    if (!wrapped.ok) {
      for (const e of wrapped.errors) console.error(`wrap-answer: ${e}`)
      console.log(`wrap-answer 失败：${wrapped.errors.length} 个错误`)
      return 1
    }
    // 引文校验（flags 模式）：复用 fact-check 的读行函数，禁止另写一套（spec §3.2）
    if (!hasElements) {
      const anchor = wrapped.answer.anchor
      const hay = readAnchorText(anchor, root)
      if (hay === null && !/^命令\s*[:：]/.test(anchor)) {
        throw fail(2, `锚不可解析：${anchor}；请给真实存在的 path:line 或引用件路径（命令锚不受此校验）`)
      }
      if (hay !== null && !hay.includes(wrapped.answer.anchorQuote)) {
        throw fail(2, `anchorQuote 不是锚指向行的原文子串：锚 ${anchor}；原文片段「${hay.slice(0, 40)}」`)
      }
    }
    const promptChars = promptCharsFor({ root, rule: flags.rule, task })
    const completionChars = text.length
    const tokenEstimate = tokenEstimateOf(promptChars, completionChars)
    if (flags.out) {
      const out = resolve(flags.out)
      mkdirSync(dirname(out), { recursive: true })
      writeFileSync(out, JSON.stringify(wrapped.answer, null, 2) + '\n')
      console.log(`wrap-answer ok：promptChars=${promptChars} / completionChars=${completionChars} / tokenEstimate=${tokenEstimate} → ${out}`)
    } else {
      console.error(`wrap-answer ok：promptChars=${promptChars} / completionChars=${completionChars} / tokenEstimate=${tokenEstimate}`)
      console.log(JSON.stringify(wrapped.answer, null, 2))
    }
    return 0
  } catch (e) {
    console.error(`${e.exitCode === 2 ? 'InvalidInput' : 'Error'}: ${e.message}`)
    return e.exitCode ?? 1
  }
}

const isMain = (() => {
  try {
    return resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
})()
if (isMain) process.exit(main())
