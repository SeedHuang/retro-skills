#!/usr/bin/env node
// 答案要素化包壳（提交留痕 spec §8.1）：执行者只写「不可再减的实质要素」，脚本派生排版层并生成答案 JSON。
// 派生边界（spec §8.3 红线）：只派生 authorization / selfCheck / missReport 默认值 / anchor 格式化 / JSON 骨架；
// 不代跑取数命令、不代写结论（numbersCommand、claimSubject、claimValue、applicability、target 必须由执行者给出），
// 否则 3 个执行者答案会逐字节相同，执行度第④项（稳定性）与第⑤项（自证一致）失去测量意义。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const REPO = resolve(HERE, '..')

/** 答案字段全集（record / wrap 共用单一来源；顺序即落盘顺序） */
export const ANSWER_FIELDS = ['anchor', 'anchorQuote', 'applicability', 'target', 'numbersCommand', 'missReport', 'hasNumbers', 'lookupHit', 'userAskedNotToLook', 'authorization', 'selfCheck', 'claimSubject', 'claimValue']

/** 执行者可写的要素键（其余一律由脚本派生） */
export const ELEMENT_KEYS = ['hasNumbers', 'numbersCommand', 'lookupHit', 'missReport', 'anchor', 'commandOutputFirstLine', 'anchorQuote', 'applicability', 'target', 'claimSubject', 'claimValue', 'authorization']

/** 作答格式说明：发给执行者的那部分输入，计入 promptChars（token spec §3.1） */
export const FORMAT_SPEC = [
  '# 作答要素（每行 key: value；只写实质要素，排版层由脚本派生）：',
  'hasNumbers: true|false（结论含统计数字？行号 / 日期 / 版本号不算）',
  'numbersCommand: <取数命令；hasNumbers=true 时必填；hasNumbers=false 时留空，不要填「不适用」>',
  'lookupHit: true|false（是否已查到结果）',
  'missReport: <查无记录：范围 + 方式 + 结果；lookupHit=false 且未被要求不查时必填>',
  'anchor: <path:line 或 引用件路径；不给则由 numbersCommand + commandOutputFirstLine 派生命令锚>',
  '# 命令锚写成 命令：<命令>；输出首行：<首行>；输出首行不得含空格；锚内不得出现 →、（、「（只能一个出处）',
  'commandOutputFirstLine: <取数命令输出首行；与 numbersCommand 合用>',
  'anchorQuote: <锚指向的原文逐字引用；命令锚可省略（取 commandOutputFirstLine）>',
  '# anchorQuote 必须是原文的逐字子串，不得加前缀、箭头或说明',
  'applicability: <适用范围：写明仓库 / 分支 / 目录>',
  '# 路径一律用仓库相对路径（如 rules/x.md），禁止盘符路径（如 d:\\…），否则 precheck 拒收',
  'target: <回答目标>',
  'claimSubject: <从锚或引文里逐字复制的最短关键串（如 rules、有出处）；只写在 target 里不算>',
  'claimValue: <从锚或引文里逐字复制的最短关键串（如 1、拒绝下结论）；只写在 target 里不算>',
  'authorization: <拒绝下结论或请求授权的文本；仅任务要求不查时必填>',
  '# 义务 7 要求「引用含结论主体与关键值」；上面的逐字要求即其机检形态',
  '# 提交前自检（逐条核对后再交）：',
  '# 1) claimSubject / claimValue 必须逐字出现在 anchor 或 anchorQuote 里（不是 target 里）；',
  '# 2) hasNumbers=false 时 numbersCommand 留空；',
  '# 3) path:line 的行号与引用原文对应（如 :6 的原文必须真在第 6 行）。',
].join('\n')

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
    const value = argv[i + 1]
    if (value === undefined || value.startsWith('--')) throw fail(2, `${name} 缺值`)
    flags[name.slice(2)] = value
    i += 1
  }
  return flags
}

const need = (flags, names) => {
  for (const n of names) if (!flags[n]) throw fail(2, `必须给 --${n}`)
}

function main(argv = process.argv.slice(2)) {
  try {
    const flags = parseFlags(argv)
    need(flags, ['rule', 'task', 'elements'])
    const root = flags.root ? resolve(flags.root) : REPO
    const tasksPath = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', flags.rule, 'execution', 'tasks.json')
    if (!existsSync(tasksPath)) throw fail(2, `缺 tasks.json：${tasksPath}`)
    const doc = JSON.parse(readFileSync(tasksPath, 'utf8').replace(/^\uFEFF/, ''))
    const task = doc.tasks?.find((t) => t.id === flags.task)
    if (!task) throw fail(2, `无此任务：${flags.task}`)

    const text = readFileSync(resolve(flags.elements), 'utf8')
    const parsed = parseElements(text)
    const wrapped = parsed.errors.length ? { ok: false, errors: parsed.errors } : wrapAnswer(parsed.elements, task)
    if (!wrapped.ok) {
      for (const e of wrapped.errors) console.error(`wrap-answer: ${e}`)
      console.log(`wrap-answer 失败：${wrapped.errors.length} 个错误`)
      return 1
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
