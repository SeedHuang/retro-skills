// 计时打点：派发时写开始时间，回收时按开始时间算时长（spec §4.2 / §5.2）
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const timingDir = (base) => join(base, 'timing')

export const timingFile = (base, key) => join(timingDir(base), `${key}.json`)

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))

/** 读开始时间；文件不存在返回 null（解析错误抛给调用方转成 exit 2） */
export function readStart(base, key) {
  const file = timingFile(base, key)
  if (!existsSync(file)) return null
  return readJson(file)
}

/** 写开始时间；同键再派发覆盖主记录，previous 保留最近 5 条历史 */
export function stampStart(base, key, meta = {}, now = new Date()) {
  const file = timingFile(base, key)
  mkdirSync(dirname(file), { recursive: true })
  const old = readStart(base, key)
  const startedAt = now.toISOString()
  const previous = old ? [...(old.previous ?? []), old.startedAt].slice(-5) : []
  // R4：重复打点即告警（派发方不该静默覆盖上一轮计时）
  if (previous.length) console.error(`WARN duplicate-stamp ${key} previous=${previous.length}`)
  const rec = { key, startedAt, meta, ...(previous.length ? { previous } : {}) }
  writeFileSync(file, `${JSON.stringify(rec, null, 2)}\n`)
  return rec
}

/** 毫秒差；任一时间非法或差值 ≤ 0 抛错（spec §6：开始时间在未来 / 差值 ≤ 0 → exit 2） */
export function durationMsOf(startedAt, finishedAt = new Date()) {
  const from = Date.parse(startedAt)
  const to = finishedAt instanceof Date ? finishedAt.getTime() : Date.parse(finishedAt)
  if (!Number.isFinite(from) || !Number.isFinite(to)) throw new Error('时间戳非法')
  if (to <= from) throw new Error('时间戳差值不为正')
  return to - from
}

// Windows 下 ':' 是盘符分隔符、'.'/'..' 会抬升路径：':' 映射成 '~'（sessionId 正则不接受 '~'，不会与合法 id 撞名），
// 其余非法字符映射成 '_'，保证文件永远落在 timingDir 之下
const safe = (s) => {
  const t = String(s).replace(/:/g, '~').replace(/[^A-Za-z0-9._~-]/g, '_')
  return /^\.+$/.test(t) ? '_'.repeat(t.length) : t
}
export const timingFileFor = (base, { modelId, roundId, kind, sessionId }) =>
  join(timingDir(base), safe(modelId), safe(roundId), safe(kind), `${safe(sessionId)}.json`)

/** 先写同目录临时文件再 rename 原子替换，进程中断不留下半截 JSON */
const writeRec = (file, rec) => {
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, `${JSON.stringify(rec, null, 2)}\n`)
  renameSync(tmp, file)
}

export function stampInterval(base, meta, now = new Date()) {
  const file = timingFileFor(base, meta)
  mkdirSync(dirname(file), { recursive: true })
  const rec = existsSync(file) ? readJson(file) : { ...meta, intervals: [] }
  rec.intervals.push({ startedAt: now.toISOString() })
  writeRec(file, rec)
  return rec
}

export function closeInterval(base, meta, now = new Date()) {
  const file = timingFileFor(base, meta)
  if (!existsSync(file)) throw new Error('缺计时开始')
  const rec = readJson(file)
  const open = [...rec.intervals].reverse().find((x) => !x.endedAt)
  if (!open) throw new Error('无未闭合区间')
  open.endedAt = now.toISOString()
  writeRec(file, rec)
  return rec
}

export function readIntervals(base, { modelId, roundId, kind }) {
  const dir = join(timingDir(base), safe(modelId), safe(roundId), safe(kind))
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => {
    try {
      return readJson(join(dir, f))
    } catch (e) {
      // 坏 JSON 属于前置数据错误：统一按 exit 2 暴露，不落成 1
      throw Object.assign(new Error(`计时文件解析失败：${join(dir, f)}（${e.message}）`), { exitCode: 2 })
    }
  })
}

export function unionMs(intervals) {
  const ranges = intervals
    .filter((x) => x.startedAt && x.endedAt)
    .map((x) => [Date.parse(x.startedAt), Date.parse(x.endedAt)])
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a)
    .sort((x, y) => x[0] - y[0])
  let total = 0
  let cur = null
  for (const [a, b] of ranges) {
    if (!cur) cur = [a, b]
    else if (a <= cur[1]) cur[1] = Math.max(cur[1], b)
    else { total += cur[1] - cur[0]; cur = [a, b] }
  }
  return cur ? total + cur[1] - cur[0] : 0
}
