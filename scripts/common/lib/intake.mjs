// 结构化输入共用内核：JSON 读入 / 单条与批量统一 / 白名单挑选 / 标量归一 / key: value 渲染。
// 只处理「形状」，不处理「对错」；各领域的语义校验仍留在各自脚本。
import { readFileSync } from 'node:fs'

export class IntakeError extends Error {
  constructor(message) {
    super(message)
    this.exitCode = 2
  }
}

export function readJsonDoc(file, label = '--json') {
  try {
    return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
  } catch (e) {
    throw new IntakeError(`${label} 读取失败：${e.message}`)
  }
}

/** {items:[...]} → 数组；否则把单条文档包成一项 */
export function normalizeEnvelope(doc, { batchKey = 'items' } = {}) {
  if (doc && Array.isArray(doc[batchKey])) {
    if (doc[batchKey].length === 0) throw new IntakeError(`${batchKey} 不能为空`)
    return doc[batchKey]
  }
  return [doc]
}

/** 按白名单拆出 known / unknown；非对象直接报错 */
export function pickKnown(obj, keys) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new IntakeError('要素必须是非空对象')
  const known = {}
  const unknown = []
  for (const [key, value] of Object.entries(obj)) {
    if (keys.includes(key)) known[key] = value
    else unknown.push(key)
  }
  return { known, unknown }
}

export function coerceScalar(value, key) {
  const text = value === null || value === undefined ? '' : String(value)
  if (/[\r\n]/.test(text)) throw new IntakeError(`要素 ${key} 不能含换行`)
  return text
}

/** 头行 + `key: value` 排序无关输出；末尾单换行 */
export function renderKeyValue(headerLines, known) {
  const lines = [...headerLines]
  for (const [key, value] of Object.entries(known)) lines.push(`${key}: ${coerceScalar(value, key)}`)
  return `${lines.join('\n')}\n`
}
