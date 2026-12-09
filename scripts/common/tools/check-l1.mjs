// L1 域门统一壳：记一行 tier:"L1" 账本运行 → 跑真实检查器 → 原样透传输出 → 退出码等于目标。
// 用法：
//   node scripts/common/tools/check-l1.mjs --cmd <check:域> --targets <a.mjs,b.mjs>
//   node scripts/common/tools/check-l1.mjs --cmd <check:域> -- <bin> [args]
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { startCheckRun } from '../lib/check-run-log.mjs'
import { REPO } from '../lib/repo-root.mjs'

const argv = process.argv.slice(2)
const valueOf = (flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : null }
const cmd = valueOf('--cmd')
const sep = argv.indexOf('--')
const targets = String(valueOf('--targets') ?? '').split(',').filter(Boolean)
const bin = sep >= 0 ? argv[sep + 1] : null
const binArgs = sep >= 0 ? argv.slice(sep + 2) : []

if (!cmd) { console.error('check-l1: 缺 --cmd <check:域>'); process.exit(2) }
if (targets.length === 0 && !bin) { console.error('check-l1: 缺 --targets 或 -- <bin>'); process.exit(2) }
for (const t of targets) {
  if (!existsSync(resolve(REPO, t))) { console.error(`check-l1: 目标不存在：${t}`); process.exit(2) }
}

// Windows 上 PATH 里只有 scs.cmd / scs.ps1，spawnSync('scs') 直接起不来。
// 故 -- <bin> 形式在 win32 走 shell，并把 [bin, ...args] 拼成一条命令串（含空白或引号的参数加双引号）。
const quoteWin = (a) => (/[\s"]/.test(a) ? `"${a.replace(/"/g, '""')}"` : a)

startCheckRun({ tier: 'L1', cmd, argv })
let code = 0
const pass = (r) => {
  if (r.stdout) process.stdout.write(r.stdout)
  if (r.stderr) process.stderr.write(r.stderr)
  code = r.status ?? 1
}
if (bin) {
  const opts = { cwd: REPO, encoding: 'buffer', stdio: ['inherit', 'pipe', 'pipe'] }
  pass(process.platform === 'win32'
    ? spawnSync([bin, ...binArgs].map(quoteWin).join(' '), { ...opts, shell: true })
    : spawnSync(bin, binArgs, opts))
} else {
  for (const t of targets) {
    pass(spawnSync(process.execPath, [resolve(REPO, t)], { cwd: REPO, encoding: 'buffer', stdio: ['inherit', 'pipe', 'pipe'] }))
    if (code !== 0) break
  }
}
// 用 exitCode 而非 process.exit()：stdout 是管道时 process.exit() 会截断目标输出。
process.exitCode = code
