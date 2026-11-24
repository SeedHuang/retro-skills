// 计时工具库：开始打点、读回、时长换算（spec §4.2 / §5.2）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  durationMsOf,
  readStart,
  stampStart,
  timingDir,
  timingFile,
  stampInterval,
  closeInterval,
  readIntervals,
  unionMs,
  timingFileFor,
} from './timing.mjs'

const tempBase = () => mkdtempSync(join(tmpdir(), 'timing-'))

test('timingDir / timingFile 落在 <base>/timing/<key>.json', () => {
  assert.equal(timingDir('C:/x'), join('C:/x', 'timing'))
  assert.equal(timingFile('C:/x', 'T01-E1'), join('C:/x', 'timing', 'T01-E1.json'))
})

test('stampStart 写入并可读回；键与 meta 保留', () => {
  const base = tempBase()
  try {
    const rec = stampStart(base, 'T01-E1', { task: 'T01' }, new Date('2026-11-23T12:00:00.000Z'))
    assert.equal(rec.key, 'T01-E1')
    assert.equal(rec.startedAt, '2026-11-23T12:00:00.000Z')
    assert.deepEqual(readStart(base, 'T01-E1').meta, { task: 'T01' })
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('同键再次派发覆盖主记录，previous 保留历史且最多 5 条', () => {
  const base = tempBase()
  try {
    for (let i = 0; i < 7; i += 1) stampStart(base, 'T01-E1', {}, new Date(`2026-11-23T12:00:0${i}.000Z`))
    const rec = readStart(base, 'T01-E1')
    assert.equal(rec.startedAt, '2026-11-23T12:00:06.000Z')
    assert.equal(rec.previous.length, 5)
    assert.equal(rec.previous.at(-1), '2026-11-23T12:00:05.000Z')
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('stampStart 重复打点（previous 非空）→ stderr 告警 WARN duplicate-stamp', (t) => {
  const base = tempBase()
  const seen = []
  t.mock.method(console, 'error', (...a) => seen.push(a.join(' ')))
  try {
    stampStart(base, 'T01-E1', {}, new Date('2026-11-23T12:00:00.000Z'))
    assert.equal(seen.length, 0, '首次打点不告警')
    stampStart(base, 'T01-E1', {}, new Date('2026-11-23T12:00:01.000Z'))
    assert.equal(seen.length, 1)
    assert.match(seen[0], /WARN duplicate-stamp T01-E1 previous=1/)
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('readStart：文件不存在返回 null；带 BOM 可解析', () => {
  const base = tempBase()
  try {
    assert.equal(readStart(base, 'none'), null)
    stampStart(base, 'T01-E1', {}, new Date('2026-11-23T12:00:00.000Z'))
    const file = timingFile(base, 'T01-E1')
    writeFileSync(file, `\uFEFF${JSON.stringify({ key: 'T01-E1', startedAt: '2026-11-23T12:00:00.000Z' })}`)
    assert.equal(readStart(base, 'T01-E1').startedAt, '2026-11-23T12:00:00.000Z')
    assert.equal(existsSync(file), true)
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
})

test('durationMsOf 返回正数；未来 / 非法时间抛错', () => {
  assert.equal(durationMsOf('2026-11-23T12:00:00.000Z', new Date('2026-11-23T12:00:05.000Z')), 5000)
  assert.throws(() => durationMsOf('2026-11-23T12:00:05.000Z', new Date('2026-11-23T12:00:00.000Z')), /差值/)
  assert.throws(() => durationMsOf('not-a-date', new Date('2026-11-23T12:00:00.000Z')), /时间戳/)
})

const meta = { modelId: 'm1', roundId: 'r1', kind: 'exec', sessionId: 'S1' }

test('同会话同 kind 追加两段区间，闭合后并集正确', () => {
  const base = mkdtempSync(join(tmpdir(), 'timing-'))
  try {
    stampInterval(base, meta, new Date('2026-01-01T00:00:00Z'))
    closeInterval(base, meta, new Date('2026-01-01T00:00:10Z'))
    stampInterval(base, meta, new Date('2026-01-01T00:00:20Z'))
    closeInterval(base, meta, new Date('2026-01-01T00:00:30Z'))
    const [rec] = readIntervals(base, { modelId: 'm1', roundId: 'r1', kind: 'exec' })
    assert.equal(rec.sessionId, 'S1')
    assert.equal(rec.intervals.length, 2)
    assert.equal(unionMs(rec.intervals), 20000)
  } finally { rmSync(base, { recursive: true, force: true }) }
})

test('路径含 model/round/kind/session', () => {
  assert.match(timingFileFor('C:/x/execution', meta).replace(/\\/g, '/'), /timing\/m1\/r1\/exec\/S1\.json$/)
})

test('未闭合区间不参与 unionMs 的闭合时长', () => {
  assert.equal(unionMs([{ startedAt: '2026-01-01T00:00:00Z' }]), 0)
})

test('unionMs 合并重叠与包含区间', () => {
  assert.equal(unionMs([
    { startedAt: '2026-01-01T00:00:00Z', endedAt: '2026-01-01T00:00:10Z' },
    { startedAt: '2026-01-01T00:00:05Z', endedAt: '2026-01-01T00:00:15Z' },
  ]), 15000)
  assert.equal(unionMs([
    { startedAt: '2026-01-01T00:00:00Z', endedAt: '2026-01-01T00:00:10Z' },
    { startedAt: '2026-01-01T00:00:02Z', endedAt: '2026-01-01T00:00:05Z' },
  ]), 10000)
})

test('区间写入原子替换不留临时文件；损坏文件抛错不静默跳过（exit 2）', () => {
  const base = mkdtempSync(join(tmpdir(), 'timing-'))
  try {
    stampInterval(base, meta, new Date('2026-01-01T00:00:00Z'))
    assert.deepEqual(readdirSync(join(base, 'timing', 'm1', 'r1', 'exec')), ['S1.json'])
    writeFileSync(timingFileFor(base, meta), '{"intervals": [')
    assert.throws(
      () => readIntervals(base, { modelId: 'm1', roundId: 'r1', kind: 'exec' }),
      (e) => e.exitCode === 2 && /计时文件解析失败/.test(e.message),
    )
  } finally { rmSync(base, { recursive: true, force: true }) }
})

test('safe 收口：sessionId 含 ":"、modelId 为 ".." 时文件仍在 timing/ 内且不含 ":"', () => {
  const base = tempBase()
  try {
    const file = timingFileFor(base, { modelId: '..', roundId: 'r1', kind: 'exec', sessionId: 'a:b' })
    const dir = timingDir(base)
    assert.ok(file.startsWith(dir), `应落在 ${dir} 之下：${file}`)
    const rest = file.slice(dir.length)
    assert.ok(!rest.includes(':'), `不得残留冒号：${file}`)
    assert.ok(!rest.split(/[\\/]/).includes('..'), `不得出现父目录段：${file}`)
    const written = stampInterval(base, { modelId: '..', roundId: 'r1', kind: 'exec', sessionId: 'a:b' }, new Date('2026-01-01T00:00:00Z'))
    assert.equal(written.sessionId, 'a:b')
    assert.ok(existsSync(file))
    // ':' 走 '~'，不得与本来就含 '_' 的 sessionId 撞同一个计时文件
    const underscore = timingFileFor(base, { modelId: '..', roundId: 'r1', kind: 'exec', sessionId: 'a_b' })
    assert.notEqual(file, underscore)
  } finally { rmSync(base, { recursive: true, force: true }) }
})
