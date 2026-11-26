// 会话身份与活动轮：sessionId 校验、当前轮 id、会话区间读取（spec §4.2 / §5）
import { existsSync, readFileSync } from 'node:fs'
import { basename, isAbsolute, join } from 'node:path'
import { readIntervals } from './timing.mjs'

export const SESSION_ID_RE = /^[A-Za-z0-9._:-]{1,64}$/

/** sessionId 合法：1–64 个 [A-Za-z0-9._:-] */
export const validateSessionId = (id) => typeof id === 'string' && SESSION_ID_RE.test(id)

/** 缺失 / 非法的可读错误；合法返回 null（缺失与格式非法分开说，避免被默认值掩盖） */
export const sessionIdError = (id) => {
  if (id === undefined || id === null || id === '') return '缺 sessionId：--session-id <id>'
  if (!validateSessionId(id)) return `sessionId 非法：须匹配 ${SESSION_ID_RE.source}（收到 ${JSON.stringify(String(id))}）`
  return null
}

/** 活动轮指针文件：<rule>/execution/eval-run.json */
const roundPointer = (root, rule) => join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule, 'execution', 'eval-run.json')

/** 读指针；缺文件 / 不可解析 → 抛错 */
function readPointer(ptr) {
  if (!existsSync(ptr)) throw new Error(`缺少活动轮指针：${ptr}`)
  try {
    return JSON.parse(readFileSync(ptr, 'utf8').replace(/^\uFEFF/, ''))
  } catch {
    throw new Error(`活动轮指针不可解析：${ptr}`)
  }
}

/** 活动轮 roundId：eval-run.json.reportDir 的 basename；缺指针 / 缺 reportDir / 不可解析一律抛错 */
export function currentRoundId(root, rule) {
  const ptr = roundPointer(root, rule)
  const dir = readPointer(ptr)?.reportDir
  if (!dir) throw new Error(`活动轮指针缺 reportDir：${ptr}`)
  return basename(String(dir))
}

/** 无活动轮时 roundId 记 null，不阻断落盘；有指针则取 reportDir basename */
export function safeCurrentRoundId(root, rule) {
  try {
    return currentRoundId(root, rule)
  } catch {
    return null
  }
}

/** 从执行目录自带的 eval-run.json 取 roundId（调度账本用）；缺文件 / 坏 JSON / 缺 reportDir → null */
export function roundIdFromExecDir(execDir) {
  try {
    const dir = readPointer(join(execDir, 'eval-run.json'))?.reportDir
    return dir ? basename(String(dir)) : null
  } catch {
    return null
  }
}

/**
 * 严格轮：活动轮 run.json 明确写 `strictIndependence:true`。
 * 缺指针 / 缺 run.json / 旧轮（无该字段）一律 false——只有显式 strict 才禁止回退旧平铺打点。
 */
export function isStrictRound(root, rule) {
  let doc
  try {
    doc = readPointer(roundPointer(root, rule))
  } catch {
    return false
  }
  const dir = doc?.reportDir
  if (!dir) return false
  const runFile = join(isAbsolute(String(dir)) ? String(dir) : join(root, String(dir)), 'run.json')
  if (!existsSync(runFile)) return false
  try {
    return JSON.parse(readFileSync(runFile, 'utf8').replace(/^\uFEFF/, '')).strictIndependence === true
  } catch {
    return false
  }
}

/** 同 (modelId, roundId, kind, sessionId) 的区间记录；roundId / modelId / sessionId 缺失返回 null */
export function sessionInterval(base, { modelId, roundId, kind, sessionId }) {
  if (!modelId || !roundId || !sessionId) return null
  return readIntervals(base, { modelId, roundId, kind }).find((r) => r.sessionId === sessionId) ?? null
}

/** 同键区间的最早 startedAt；无区间返回 null */
export function sessionStartedAt(base, meta) {
  const rec = sessionInterval(base, meta)
  const starts = (rec?.intervals ?? []).map((x) => x.startedAt).filter(Boolean).sort()
  return starts[0] ?? null
}
