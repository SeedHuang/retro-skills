// L1 域门统一壳：记一行 tier:"L1" 账本运行 → 跑真实检查器 → 原样透传输出 → 退出码等于目标。
// 用法：
//   node scripts/common/tools/check-l1.mjs --cmd <check:域> --targets <a.mjs,b.mjs>
//   node scripts/common/tools/check-l1.mjs --cmd <check:域> -- <bin> [args]
import { spawn } from 'node:child_process'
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

// Windows 上 PATH 里只有 scs.cmd / scs.ps1，spawn('scs') 直接起不来。
// 故 -- <bin> 形式在 win32 走 shell，并把 [bin, ...args] 拼成一条命令串；
// 含空白、引号或 cmd 元字符的参数加双引号（引号内的 & | < > ^ ( ) 不再被解释）。
const CMD_META = /[\s"&|<>^()]/
const quoteWin = (a) => (CMD_META.test(a) ? `"${a.replace(/"/g, '""')}"` : a)

startCheckRun({ tier: 'L1', cmd, argv })

// 流式透传：spawn + 逐块写回，长检查仍能实时看到输出；spawn 没有 maxBuffer 上限。
function runOnce(command, args, opts) {
  return new Promise((resolvePromise) => {
    let child
    try {
      child = spawn(command, args, opts)
    } catch (e) {
      console.error(`check-l1: 起不来 ${command}：${e.message}`)
      resolvePromise(1)
      return
    }
    child.stdout?.on('data', (chunk) => process.stdout.write(chunk))
    child.stderr?.on('data', (chunk) => process.stderr.write(chunk))
    child.on('error', (e) => console.error(`check-l1: 起不来 ${command}：${e.message}`))
    child.on('close', (code) => resolvePromise(typeof code === 'number' ? code : 1))
  })
}

let code = 0
if (bin) {
  const opts = { cwd: REPO, stdio: ['inherit', 'pipe', 'pipe'] }
  if (process.platform === 'win32') {
    // % 在 cmd 命令行无法安全转义（引号内也会展开），发现即拒跑，不静默改写参数
    const pct = [bin, ...binArgs].find((a) => a.includes('%'))
    if (pct) {
      console.error(`check-l1: 参数含 % 无法在 cmd 下安全转义：${pct}`)
      process.exit(2)
    }
    code = await runOnce([bin, ...binArgs].map(quoteWin).join(' '), undefined, { ...opts, shell: true })
  } else {
    code = await runOnce(bin, binArgs, opts)
  }
} else {
  for (const t of targets) {
    code = await runOnce(process.execPath, [resolve(REPO, t)], { cwd: REPO, stdio: ['inherit', 'pipe', 'pipe'] })
    if (code !== 0) break
  }
}
// 用 exitCode 而非 process.exit()：stdout 是管道时 process.exit() 会截断目标输出。
process.exitCode = code
