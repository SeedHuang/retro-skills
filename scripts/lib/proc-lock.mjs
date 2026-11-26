// 锁与进程底层单源：pid 存活、锁有效期、同步 sleep、锁文件读取与存活判定。
// 供 rule-eval-session（抢锁/放锁）与 rule-eval-state（只读探针）共用；路径、TTL、判据不得在调用方另写一份。
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

/** 锁有效期：超时即视为僵死锁（两个消费者共用同一阈值） */
export const TTL_MS = 120 * 60 * 1000

export const lockDir = (root) => join(root, 'tmp', 'rule-eval-locks')
export const lockPath = (root, rule) => join(lockDir(root), `${rule}.lock`)
export const sessionLockPath = (root, session) => join(lockDir(root), `${session}.session.lock`)

const isFile = (p) => existsSync(p) && statSync(p).isFile()
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))

function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' }
}

export function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

/** 读锁文件：不存在 / 坏 JSON / 非对象都给稳定三态，调用方不必各写 try/catch；探到一半被并发删除也不抛 */
export function readLockFile(p) {
  try {
    if (!isFile(p)) return { exists: false, raw: null, malformed: false }
    const j = readJson(p)
    if (!j || typeof j !== 'object' || Array.isArray(j)) return { exists: true, raw: null, malformed: true }
    return { exists: true, raw: j, malformed: false }
  } catch (e) {
    if (e.code === 'ENOENT') return { exists: false, raw: null, malformed: false }
    return { exists: true, raw: null, malformed: true }
  }
}

/** 锁是否活：pid 活着且 startedAt 未超 TTL */
export function lockIsLive(raw, ttlMs = TTL_MS) {
  if (!raw) return false
  const started = Date.parse(raw.startedAt)
  const expired = !Number.isFinite(started) || Date.now() - started > ttlMs
  return pidAlive(raw.pid) && !expired
}
