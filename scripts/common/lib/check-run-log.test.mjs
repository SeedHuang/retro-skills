import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { gunzipSync, gzipSync } from 'node:zlib'
import { archive, currentLogFile, dayFileName, findRun, RUN_LOG_DIR_REL } from './check-run-log.mjs'

const SELF = fileURLToPath(import.meta.url)
const LOG_URL = JSON.stringify(new URL('./check-run-log.mjs', import.meta.url).href)

// 子进程跑一段最小脚本，避免在测试进程里绑 exit 钩子
function runWithLog(env, body) {
  const script = join(mkdtempSync(join(tmpdir(), 'crl-')), 'probe.mjs')
  writeFileSync(script, body)
  const full = { ...process.env, ...env }
  // 没显式指定的开关一律从环境里摘掉：宿主机上残留的 CHECK_RUN_LOG_FILE 会让日分片用例失去意义
  for (const key of ['CHECK_RUN_LOG', 'CHECK_RUN_LOG_FILE', 'CHECK_RUN_LOG_MAX_BYTES', 'CHECK_RUN_LOG_KEEP_DAYS']) {
    if (!(key in env)) delete full[key]
  }
  return spawnSync(process.execPath, [script], { encoding: 'utf8', env: full })
}

function tmpDir(prefix) {
  return mkdtempSync(join(tmpdir(), prefix))
}

// 读一个账本目录下所有分片（.jsonl）的行
function rowsOf(root) {
  const logDir = join(root, RUN_LOG_DIR_REL)
  const rows = []
  for (const name of readdirSync(logDir)) {
    if (!name.endsWith('.jsonl')) continue
    for (const line of readFileSync(join(logDir, name), 'utf8').split('\n')) {
      if (line.trim()) rows.push(JSON.parse(line))
    }
  }
  return rows
}

function linesOf(file) {
  return readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse)
}

test('默认写 start 与 end，同 id，durMs > 0', () => {
  const dir = tmpDir('crl-log-')
  const file = join(dir, 'runs.jsonl')
  const body = `
    import { startCheckRun, logGateRun } from ${LOG_URL}
    startCheckRun({ tier: 'L3', cmd: 'check:impact', argv: ['--plan'] })
    logGateRun('tests', 12, 0, 3)
    console.log('x'.repeat(10))
  `
  const r = runWithLog({ CHECK_RUN_LOG_FILE: file }, body)
  assert.equal(r.status, 0, r.stderr)
  const rows = linesOf(file)
  const start = rows.find((x) => x.kind === 'start')
  const end = rows.find((x) => x.kind === 'end')
  const gate = rows.find((x) => x.kind === 'gate')
  assert.equal(start.tier, 'L3')
  assert.equal(start.id, end.id)
  assert.ok(end.durMs >= 0)
  assert.ok(end.outBytes > 0)
  assert.equal(gate.gate, 'tests')
  // gate 行要带档位，否则报告无法把门耗时归到哪一档
  assert.equal(gate.tier, 'L3')
})

test('CHECK_RUN_LOG=0 不写文件', () => {
  const dir = tmpDir('crl-off-')
  const file = join(dir, 'runs.jsonl')
  const body = `
    import { startCheckRun } from ${LOG_URL}
    startCheckRun({ tier: 'L4', cmd: 'check', argv: [] })
    console.log('y')
  `
  const r = runWithLog({ CHECK_RUN_LOG: '0', CHECK_RUN_LOG_FILE: file }, body)
  assert.equal(r.status, 0)
  assert.equal(existsSync(file), false)
})

test('落点不可写时不改退出码', () => {
  // 落点用「把已存在的文件当目录」的路径：mkdirSync 会真抛 ENOTDIR，才真跑进写入失败分支
  const file = join(SELF, 'x', 'runs.jsonl')
  const body = `
    import { startCheckRun } from ${LOG_URL}
    startCheckRun({ tier: 'L4', cmd: 'check', argv: [] })
    process.exitCode = 3
  `
  const r = runWithLog({ CHECK_RUN_LOG_FILE: file }, body)
  assert.equal(r.status, 3)
  assert.equal(existsSync(file), false)
})

test('单行 ≤1024 字节', () => {
  const dir = tmpDir('crl-size-')
  const file = join(dir, 'runs.jsonl')
  const body = `
    import { startCheckRun, setRunMeta } from ${LOG_URL}
    startCheckRun({ tier: 'L3', cmd: 'check:impact', argv: ['a'.repeat(2000)] })
    setRunMeta({ changed: 1 })
  `
  const r = runWithLog({ CHECK_RUN_LOG_FILE: file }, body)
  assert.equal(r.status, 0, r.stderr)
  for (const line of readFileSync(file, 'utf8').trim().split('\n')) assert.ok(Buffer.byteLength(line) <= 1024, line.slice(0, 60))

  // 多项 argv（一次改很多文件）：截断单项不够，必须继续丢项
  const manyFile = join(dir, 'many.jsonl')
  const manyBody = `
    import { startCheckRun } from ${LOG_URL}
    startCheckRun({ tier: 'L3', cmd: 'check:impact', argv: ['--files', ...Array.from({ length: 20 }, (_, i) => 'scripts/common/lib/check-run-log-long-module-name-' + i + '.mjs')] })
  `
  const r2 = runWithLog({ CHECK_RUN_LOG_FILE: manyFile }, manyBody)
  assert.equal(r2.status, 0, r2.stderr)
  const manyLines = readFileSync(manyFile, 'utf8').trim().split('\n')
  assert.ok(manyLines.length >= 2)
  for (const line of manyLines) {
    assert.ok(Buffer.byteLength(line) <= 1024, line.slice(0, 60))
    const argv = JSON.parse(line).argv
    if (argv !== undefined) assert.ok(Array.isArray(argv) && argv.every((a) => typeof a === 'string'))
  }

  // 无 argv 的行（end / 无参数运行）：靠收缩 cmd、最后落最小合法行，同样不得超限
  const hugeFile = join(dir, 'huge.jsonl')
  const hugeBody = `
    import { startCheckRun, setRunMeta } from ${LOG_URL}
    startCheckRun({ tier: 'L4', cmd: 'check' })
    setRunMeta({ changed: 1, blob: 'b'.repeat(5000) })
  `
  const r3 = runWithLog({ CHECK_RUN_LOG_FILE: hugeFile }, hugeBody)
  assert.equal(r3.status, 0, r3.stderr)
  for (const line of readFileSync(hugeFile, 'utf8').trim().split('\n')) assert.ok(Buffer.byteLength(line) <= 1024, line.slice(0, 60))
})

test('dayFileName 取本地日期', () => {
  assert.equal(dayFileName(new Date('2026-12-10T00:00:00')), 'runs-2026-12-10.jsonl')
  assert.equal(dayFileName(new Date(2026, 0, 5, 23, 59)), 'runs-2026-01-05.jsonl')
})

test('超过单日上限就切 -01 分卷', () => {
  const dir = tmpDir('crl-roll-')
  const body = `
    import { startCheckRun, logGateRun } from ${LOG_URL}
    startCheckRun({ tier: 'L3', cmd: 'check:impact', root: ${JSON.stringify(dir)} })
    logGateRun('a', 1, 0, 0)
    logGateRun('b', 1, 0, 0)
    logGateRun('c', 1, 0, 0)
  `
  const r = runWithLog({ CHECK_RUN_LOG_MAX_BYTES: '1' }, body)
  assert.equal(r.status, 0, r.stderr)
  const names = readdirSync(join(dir, RUN_LOG_DIR_REL))
  assert.ok(names.some((n) => /^runs-\d{4}-\d{2}-\d{2}\.jsonl$/.test(n)), names.join(','))
  assert.ok(names.some((n) => /^runs-\d{4}-\d{2}-\d{2}-\d{2}\.jsonl$/.test(n)), names.join(','))
  // 5 行（start + 3 gate + end）在 1 字节上限下各占一卷：不丢行
  assert.ok(rowsOf(dir).length >= 5, names.join(','))
  assert.match(currentLogFile(new Date(), { root: dir }), /runs-\d{4}-\d{2}-\d{2}(-\d{2})?\.jsonl$/)
})

test('end 行落 latest.json，findRun 按 fps + mode 命中', () => {
  const dir = tmpDir('crl-latest-')
  const fps = 'f'.repeat(64)
  const body = `
    import { startCheckRun, setRunMeta } from ${LOG_URL}
    startCheckRun({ tier: 'L3', cmd: 'check:impact', mode: 'check:impact', fps: ${JSON.stringify(fps)}, fpsDate: '2026-12-10', root: ${JSON.stringify(dir)} })
    setRunMeta({ testsN: 12 })
  `
  const r = runWithLog({}, body)
  assert.equal(r.status, 0, r.stderr)

  const rec = findRun(fps, 'check:impact', { root: dir, fpsDate: '2026-12-10' })
  assert.ok(rec, 'latest.json 应命中')
  assert.equal(rec.kind, 'end')
  assert.equal(rec.fps, fps)
  assert.equal(rec.fpsDate, '2026-12-10')
  assert.equal(rec.mode, 'check:impact')
  assert.equal(rec.tier, 'L3')
  assert.equal(rec.testsN, 12)
  assert.equal(rec.exit, 0)
  assert.ok(rec.durMs >= 0)

  // fps 或 mode 不同都不命中
  assert.equal(findRun('0'.repeat(64), 'check:impact', { root: dir, fpsDate: '2026-12-10' }), null)
  assert.equal(findRun(fps, 'check', { root: dir, fpsDate: '2026-12-10' }), null)

  const end = rowsOf(dir).find((x) => x.kind === 'end')
  assert.equal(end.fps, fps)
  assert.equal(end.mode, 'check:impact')
  assert.ok('parent' in end, 'end 行要带 parent')
  assert.equal(end.testsN, 12)
})

test('没算出指纹（fps 为 null）的运行不写 latest.json', () => {
  const dir = tmpDir('crl-nofps-')
  const body = `
    import { startCheckRun } from ${LOG_URL}
    startCheckRun({ tier: 'L3', cmd: 'check:impact', root: ${JSON.stringify(dir)} })
  `
  assert.equal(runWithLog({}, body).status, 0)
  // 没有 fps 就无从判断能否复用：写进去只会把上一次可用的复用记录冲掉
  assert.equal(existsSync(join(dir, RUN_LOG_DIR_REL, 'latest.json')), false)
})

test('skip 行不作复用源，也不覆盖 latest.json', () => {
  const dir = tmpDir('crl-skip-')
  const realFps = 'a'.repeat(64)
  const skipFps = 'b'.repeat(64)
  const real = `
    import { startCheckRun, setRunMeta } from ${LOG_URL}
    startCheckRun({ tier: 'L3', cmd: 'check:impact', mode: 'check:impact', fps: ${JSON.stringify(realFps)}, fpsDate: '2026-12-10', root: ${JSON.stringify(dir)} })
    setRunMeta({ testsN: 7 })
  `
  assert.equal(runWithLog({}, real).status, 0)
  // 跳过的那一轮也走 startCheckRun + logSkip（真实接线形态），但不得改写 latest.json
  const skipped = `
    import { startCheckRun, logSkip } from ${LOG_URL}
    startCheckRun({ tier: 'L3', cmd: 'check:impact', mode: 'check:impact', fps: ${JSON.stringify(skipFps)}, fpsDate: '2026-12-10', root: ${JSON.stringify(dir)} })
    logSkip({ fps: ${JSON.stringify(skipFps)}, fpsDate: '2026-12-10', mode: 'check:impact', durMs: 5, reusedFrom: '2026-12-09T00:00:00.000Z', reusedTests: 3 })
  `
  assert.equal(runWithLog({}, skipped).status, 0)

  assert.equal(findRun(skipFps, 'check:impact', { root: dir, fpsDate: '2026-12-10' }), null)
  assert.equal(findRun(realFps, 'check:impact', { root: dir, fpsDate: '2026-12-10' })?.fps, realFps)

  const row = rowsOf(dir).find((x) => x.kind === 'skip')
  assert.ok(row, '应有 skip 行')
  assert.equal(row.fps, skipFps)
  assert.equal(row.fpsDate, '2026-12-10')
  assert.equal(row.mode, 'check:impact')
  assert.equal(row.reusedFrom, '2026-12-09T00:00:00.000Z')
  assert.equal(row.reusedTests, 3)
})

test('tier=sub（--skip-tests）的运行不写 latest.json', () => {
  const dir = tmpDir('crl-sub-')
  const fps = 'c'.repeat(64)
  // 真实形态：--skip-tests 的 check 就是 tier='sub' + 有 fps + testsN=null
  const body = `
    import { startCheckRun, setRunMeta } from ${LOG_URL}
    startCheckRun({ tier: 'sub', cmd: 'check', mode: 'check', fps: ${JSON.stringify(fps)}, fpsDate: '2026-12-10', root: ${JSON.stringify(dir)} })
    setRunMeta({ testsN: null })
  `
  assert.equal(runWithLog({}, body).status, 0)
  // 它 exit 0 且带 fps，但没跑测试段：进 latest.json 就会被当成「全绿源」，让下一轮跳过测试段
  assert.equal(existsSync(join(dir, RUN_LOG_DIR_REL, 'latest.json')), false)
  assert.equal(findRun(fps, 'check', { root: dir, fpsDate: '2026-12-10' }), null)
  // end 行照写：中断与耗时统计仍要看得到这一轮
  const end = rowsOf(dir).find((x) => x.kind === 'end')
  assert.equal(end.tier, 'sub')
  assert.equal(end.testsN, null)
})

test('findRun 兜底拒绝 testsN 非整数的 latest 记录', () => {
  const dir = tmpDir('crl-testsn-')
  const logDir = join(dir, RUN_LOG_DIR_REL)
  mkdirSync(logDir, { recursive: true })
  const fps = 'd'.repeat(64)
  const base = { v: 1, kind: 'end', tier: 'L4', fps, fpsDate: '2026-12-10', mode: 'check', exit: 0, durMs: 1, testsN: 12 }
  const write = (patch) => writeFileSync(join(logDir, 'latest.json'), JSON.stringify({ ...base, ...patch }))

  write({})
  assert.ok(findRun(fps, 'check', { root: dir, fpsDate: '2026-12-10' }), '整数 testsN 应命中')
  // 历史遗留 / 外部写入的脏记录：testsN 为 null、缺键、小数、字符串一律不认
  for (const bad of [null, undefined, 0.5, '12', '']) {
    write({ testsN: bad })
    assert.equal(findRun(fps, 'check', { root: dir, fpsDate: '2026-12-10' }), null, `testsN=${JSON.stringify(bad)} 应被拒`)
  }
})

test('findRun 校验 fpsDate：跨日记录不复用，缺省取今天', () => {
  const dir = tmpDir('crl-fpsdate-')
  const logDir = join(dir, RUN_LOG_DIR_REL)
  mkdirSync(logDir, { recursive: true })
  const p2 = (n) => String(n).padStart(2, '0')
  const ymdOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
  const today = ymdOf(new Date())
  const yesterday = ymdOf(new Date(Date.now() - 86400000))
  const fps = 'e'.repeat(64)
  const write = (fpsDate) => writeFileSync(join(logDir, 'latest.json'), JSON.stringify({
    v: 1, kind: 'end', tier: 'L4', fps, fpsDate, mode: 'check', exit: 0, durMs: 1, testsN: 5,
  }))

  write(yesterday)
  assert.equal(findRun(fps, 'check', { root: dir }), null, '缺省按今天比：昨天的记录不命中')
  assert.equal(findRun(fps, 'check', { root: dir, fpsDate: yesterday })?.fps, fps, '显式传入同一天才命中')
  write(today)
  assert.equal(findRun(fps, 'check', { root: dir })?.fps, fps, '记录就是今天时缺省命中')
})

test('archive 把超期分片按月打包并删除原分片', () => {
  const dir = tmpDir('crl-arch-')
  const logDir = join(dir, RUN_LOG_DIR_REL)
  mkdirSync(logDir, { recursive: true })
  const old = ['runs-2026-08-01.jsonl', 'runs-2026-08-02.jsonl', 'runs-2026-08-09.jsonl']
  const fresh = 'runs-2026-12-10.jsonl'
  for (const name of [...old, fresh]) writeFileSync(join(logDir, name), `{"kind":"start","file":"${name}"}\n`)

  const res = archive({ root: dir, keepDays: 90, now: new Date('2026-12-10T00:00:00') })
  assert.equal(res.archived.length, 3)
  assert.equal(res.skipped.length, 1)
  for (const name of old) assert.equal(existsSync(join(logDir, name)), false, `${name} 应被删除`)
  assert.equal(existsSync(join(logDir, fresh)), true)
  const gz = join(logDir, 'archive', 'runs-2026-08.jsonl.gz')
  assert.equal(existsSync(gz), true)
  assert.equal(gunzipSync(readFileSync(gz)).toString('utf8').trim().split('\n').length, 3)
})

test('archive 第二次跑会把同月新分片接在旧归档后面', () => {
  const dir = tmpDir('crl-arch2-')
  const logDir = join(dir, RUN_LOG_DIR_REL)
  mkdirSync(logDir, { recursive: true })
  const now = new Date('2026-12-10T00:00:00')
  writeFileSync(join(logDir, 'runs-2026-08-01.jsonl'), '{"a":1}\n')
  archive({ root: dir, keepDays: 90, now })
  writeFileSync(join(logDir, 'runs-2026-08-03.jsonl'), '{"a":2}\n')
  archive({ root: dir, keepDays: 90, now })
  const gz = join(logDir, 'archive', 'runs-2026-08.jsonl.gz')
  assert.equal(gunzipSync(readFileSync(gz)).toString('utf8'), '{"a":1}\n{"a":2}\n')
})

test('旧归档损坏时跳过该月，不覆盖也不删分片', () => {
  const dir = tmpDir('crl-arch-bad-')
  const logDir = join(dir, RUN_LOG_DIR_REL)
  const adir = join(logDir, 'archive')
  mkdirSync(adir, { recursive: true })
  const gz = join(adir, 'runs-2026-08.jsonl.gz')
  writeFileSync(gz, 'not-a-gzip')
  const shard = join(logDir, 'runs-2026-08-01.jsonl')
  writeFileSync(shard, '{"a":1}\n')

  const res = archive({ root: dir, keepDays: 90, now: new Date('2026-12-10T00:00:00') })
  // 拿空 prev 覆盖写会把旧历史彻底抹掉：损坏时整月跳过，分片也留在原地等人工处理
  assert.deepEqual(res.archived, [])
  assert.equal(readFileSync(gz, 'utf8'), 'not-a-gzip')
  assert.equal(existsSync(shard), true)
})

test('新归档写失败时旧归档与原分片都保留', () => {
  const dir = tmpDir('crl-arch-atomic-')
  const logDir = join(dir, RUN_LOG_DIR_REL)
  const adir = join(logDir, 'archive')
  mkdirSync(adir, { recursive: true })
  const gz = join(adir, 'runs-2026-08.jsonl.gz')
  writeFileSync(gz, gzipSync('{"a":1}\n'))
  const shard = join(logDir, 'runs-2026-08-02.jsonl')
  writeFileSync(shard, '{"a":2}\n')
  // 用同名位置先占一个目录，让写 .tmp 必然 EISDIR：模拟「新归档写一半失败」
  mkdirSync(`${gz}.tmp`)

  const res = archive({ root: dir, keepDays: 90, now: new Date('2026-12-10T00:00:00') })
  assert.deepEqual(res.archived, [])
  assert.equal(gunzipSync(readFileSync(gz)).toString('utf8'), '{"a":1}\n', '旧归档不得被截断或覆盖')
  assert.equal(existsSync(shard), true)
})

test('archive dryRun 只返回计划不落盘', () => {
  const dir = tmpDir('crl-dry-')
  const logDir = join(dir, RUN_LOG_DIR_REL)
  mkdirSync(logDir, { recursive: true })
  const old = ['runs-2026-08-01.jsonl', 'runs-2026-08-09.jsonl']
  for (const name of old) writeFileSync(join(logDir, name), '{"a":1}\n')

  const res = archive({ root: dir, keepDays: 90, now: new Date('2026-12-10T00:00:00'), dryRun: true })
  assert.equal(res.archived.length, 2)
  for (const name of old) assert.equal(existsSync(join(logDir, name)), true)
  assert.equal(existsSync(join(logDir, 'archive')), false)
})

test('CHECK_RUN_LOG_FILE 生效时只写该文件，不分片不写 latest.json', () => {
  const dir = tmpDir('crl-override-')
  const file = join(dir, 'runs.jsonl')
  const body = `
    import { startCheckRun, logGateRun } from ${LOG_URL}
    startCheckRun({ tier: 'L1', cmd: 'check:x', root: ${JSON.stringify(dir)} })
    logGateRun('files', 1, 0, 0)
  `
  const r = runWithLog({ CHECK_RUN_LOG_FILE: file, CHECK_RUN_LOG_MAX_BYTES: '1' }, body)
  assert.equal(r.status, 0, r.stderr)
  assert.ok(linesOf(file).length >= 3, 'start / gate / end 都应写进指定文件')
  assert.equal(existsSync(join(dir, RUN_LOG_DIR_REL)), false, '不应产生日分片目录')
  assert.equal(findRun('x', 'check:x', { root: dir }), null)
})
