// 会话身份与活动轮：sessionId 校验、当前轮 id（spec §4.2 / §5）
import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

export const SESSION_ID_RE = /^[A-Za-z0-9._:-]{1,64}$/

/** sessionId 合法：1–64 个 [A-Za-z0-9._:-] */
export const validateSessionId = (id) => typeof id === 'string' && SESSION_ID_RE.test(id)

/** 活动轮 roundId：eval-run.json.reportDir 的 basename；缺指针 / 缺 reportDir / 不可解析一律抛错 */
export function currentRoundId(root, rule) {
  const ptr = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule, 'execution', 'eval-run.json')
  if (!existsSync(ptr)) throw new Error(`缺少活动轮指针：${ptr}`)
  let doc
  try {
    doc = JSON.parse(readFileSync(ptr, 'utf8').replace(/^\uFEFF/, ''))
  } catch {
    throw new Error(`活动轮指针不可解析：${ptr}`)
  }
  const dir = doc?.reportDir
  if (!dir) throw new Error(`活动轮指针缺 reportDir：${ptr}`)
  return basename(String(dir))
}
