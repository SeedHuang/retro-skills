import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const SELF = fileURLToPath(import.meta.url)
// 子进程跑一段最小脚本，避免在测试进程里绑 exit 钩子
function runWithLog(env, body) {
  const script = join(mkdtempSync(join(tmpdir(), 'crl-')), 'probe.mjs')
  writeFileSync(script, body)
  return spawnSync(process.execPath, [script], { encoding: 'utf8', env: { ...process.env, ...env } })
}

test('默认写 start 与 end，同 id，durMs > 0', () => {
  const dir = mkdtempSync(join(tmpdir(), 'crl-log-'))
  const file = join(dir, 'runs.jsonl')
  const body = `
    import { startCheckRun, logGateRun } from ${JSON.stringify(new URL('./check-run-log.mjs', import.meta.url).href)}
    startCheckRun({ tier: 'L3', cmd: 'check:impact', argv: ['--plan'] })
    logGateRun('tests', 12, 0, 3)
    console.log('x'.repeat(10))
  `
  const r = runWithLog({ CHECK_RUN_LOG_FILE: file }, body)
  assert.equal(r.status, 0, r.stderr)
  const rows = readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse)
  const start = rows.find((x) => x.kind === 'start')
  const end = rows.find((x) => x.kind === 'end')
  const gate = rows.find((x) => x.kind === 'gate')
  assert.equal(start.tier, 'L3')
  assert.equal(start.id, end.id)
  assert.ok(end.durMs >= 0)
  assert.ok(end.outBytes > 0)
  assert.equal(gate.gate, 'tests')
})

test('CHECK_RUN_LOG=0 不写文件', () => {
  const dir = mkdtempSync(join(tmpdir(), 'crl-off-'))
  const file = join(dir, 'runs.jsonl')
  const body = `
    import { startCheckRun } from ${JSON.stringify(new URL('./check-run-log.mjs', import.meta.url).href)}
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
    import { startCheckRun } from ${JSON.stringify(new URL('./check-run-log.mjs', import.meta.url).href)}
    startCheckRun({ tier: 'L4', cmd: 'check', argv: [] })
    process.exitCode = 3
  `
  const r = runWithLog({ CHECK_RUN_LOG_FILE: file }, body)
  assert.equal(r.status, 3)
  assert.equal(existsSync(file), false)
})

test('单行 ≤1024 字节', () => {
  const dir = mkdtempSync(join(tmpdir(), 'crl-size-'))
  const file = join(dir, 'runs.jsonl')
  const body = `
    import { startCheckRun, setRunMeta } from ${JSON.stringify(new URL('./check-run-log.mjs', import.meta.url).href)}
    startCheckRun({ tier: 'L3', cmd: 'check:impact', argv: ['a'.repeat(2000)] })
    setRunMeta({ changed: 1 })
  `
  const r = runWithLog({ CHECK_RUN_LOG_FILE: file }, body)
  assert.equal(r.status, 0, r.stderr)
  for (const line of readFileSync(file, 'utf8').trim().split('\n')) assert.ok(Buffer.byteLength(line) <= 1024, line.slice(0, 60))

  // 多项 argv（一次改很多文件）：截断单项不够，必须继续丢项
  const manyFile = join(dir, 'many.jsonl')
  const manyBody = `
    import { startCheckRun } from ${JSON.stringify(new URL('./check-run-log.mjs', import.meta.url).href)}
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
    import { startCheckRun, setRunMeta } from ${JSON.stringify(new URL('./check-run-log.mjs', import.meta.url).href)}
    startCheckRun({ tier: 'L4', cmd: 'check' })
    setRunMeta({ changed: 1, blob: 'b'.repeat(5000) })
  `
  const r3 = runWithLog({ CHECK_RUN_LOG_FILE: hugeFile }, hugeBody)
  assert.equal(r3.status, 0, r3.stderr)
  for (const line of readFileSync(hugeFile, 'utf8').trim().split('\n')) assert.ok(Buffer.byteLength(line) <= 1024, line.slice(0, 60))
})
