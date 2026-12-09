// check-signature.mjs —— 交付签名机判：spec / testcase / plan 正文内各 1 行签名行。
// 独立入口：不接入 check-all，交付时手动跑（`npm run check:signature`）；交付放行仍以 `npm run check` 为准。
//
// 判据（逐文件三条，缺一即红）：
//   ① 含且仅含 1 行 `^> **交付签名**：<件种>｜<申报人>｜正文基线 <短 sha>｜证据 <命令> 末行 <末行原文>`
//   ② 该行的基线 sha 是 HEAD 祖先；且该 sha 下存在本文件（`--allow-untracked` 时跳过后半条，仅供 tmp 自测）
//   ③ 无签名行时，同文件必须含 `> **未签原因**：` —— 显式失败，不得静默跳过
//
// 清单来源（不扫 docs/superpowers 全目录，避免存量件无签名必红）：
//   --files <a,b,c>：显式清单
//   否则：递归扫 docs/reports/**/delivery-audit.md，凡含 `> spec = ` 或 `> plan = ` 登记行即交付批次，默认核；
//         `> 签名：不适用（<理由>）` 为显式豁免；无登记行 = review/ 过程件，跳过（存量不回填）
//
// 用法：node scripts/common/checks/check-signature.mjs [--files a,b] [--allow-untracked] [--root <dir>]
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, resolve, relative, sep } from 'node:path'
import { spawnSync } from 'node:child_process'

const argv = process.argv.slice(2)
const filesIdx = argv.indexOf('--files')
const rootIdx = argv.indexOf('--root')
const allowUntracked = argv.includes('--allow-untracked')
const root = resolve(rootIdx >= 0 ? argv[rootIdx + 1] : '.')

const toPosix = (p) => p.split(sep).join('/')
const git = (args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' })

const SIG_RE = /^> \*\*交付签名\*\*：(spec|testcase|plan)｜([^｜]+)｜正文基线 ([0-9a-f]{7,40})｜证据 \S/m
const UNSIGNED_RE = /^> \*\*未签原因\*\*：\S/m
const SPEC_LINE_RE = /^> spec = `([^`]+)`/m
const PLAN_LINE_RE = /^> plan = `([^`]+)`/m

function walkAudits(dir, depth = 0, out = []) {
  if (depth > 2 || !existsSync(dir)) return out
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) walkAudits(p, depth + 1, out)
    else if (e.name === 'delivery-audit.md') out.push(p)
  }
  return out
}

function deliveryBatches() {
  const out = []
  for (const audit of walkAudits(join(root, 'docs', 'reports'))) {
    const batch = audit.split(sep).slice(-2)[0]
    const text = readFileSync(audit, 'utf8')
    if (/^> 签名：不适用/m.test(text)) continue
    const spec = text.match(SPEC_LINE_RE)?.[1]
    const plan = text.match(PLAN_LINE_RE)?.[1]
    if (!spec && !plan) continue
    if (!spec) return { batch, error: '有 `> plan = ` 但缺 `> spec = ` 登记行' }
    const list = [spec.replace(/^`|`$/g, '')]
    const tc = spec.replace(/-design\.md$/, '-design-testcase.md')
    if (tc === spec) return { batch, error: `无法从 spec 名推导 testcase：${spec}` }
    list.push(tc.replace(/^`|`$/g, ''))
    if (plan) list.push(plan.replace(/^`|`$/g, ''))
    else return { batch, error: '有 `> spec = ` 但缺 `> plan = ` 登记行' }
    out.push({ batch, files: list })
  }
  return out
}

function checkFile(rel, errors) {
  if (!existsSync(join(root, rel))) {
    errors.push(`${rel} — 文件不存在`)
    return false
  }
  const text = readFileSync(join(root, rel), 'utf8')
  const lines = text.split(/\r?\n/).filter((l) => /^> \*\*交付签名\*\*/.test(l))
  if (lines.length === 0) {
    if (UNSIGNED_RE.test(text)) {
      errors.push(`${rel} — 显式未签（\`> **未签原因**：\` 在位），不得放行`)
    } else {
      errors.push(`${rel} — 缺交付签名行，且无 \`> **未签原因**：\``)
    }
    return false
  }
  if (lines.length > 1) {
    errors.push(`${rel} — 交付签名行 ${lines.length} 行，只许 1 行`)
    return false
  }
  if (!SIG_RE.test(lines[0])) {
    errors.push(`${rel} — 签名行格式不合（须 件种｜申报人｜正文基线 <sha>｜证据 …）：${lines[0].slice(0, 80)}`)
    return false
  }
  const sha = lines[0].match(SIG_RE)[3]
  if (git(['rev-parse', '--verify', `${sha}^{commit}`]).status !== 0) {
    errors.push(`${rel} — 基线 ${sha} 不是本仓 commit`)
    return false
  }
  if (git(['merge-base', '--is-ancestor', sha, 'HEAD']).status !== 0) {
    errors.push(`${rel} — 基线 ${sha} 不是 HEAD 祖先`)
    return false
  }
  if (!allowUntracked) {
    const tracked = toPosix(relative(root, join(root, rel)))
    if (git(['cat-file', '-e', `${sha}:${tracked}`]).status !== 0) {
      errors.push(`${rel} — 基线 ${sha} 下不存在本文件（首次签名的未跟踪文件请用 --allow-untracked 自测）`)
      return false
    }
  }
  return true
}

const errors = []
let checked = 0
let skipped = []

if (filesIdx >= 0) {
  const files = (argv[filesIdx + 1] ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (files.length === 0) {
    console.error('check-signature 失败：--files 后没有路径')
    process.exit(1)
  }
  for (const f of files) {
    checked += 1
    checkFile(toPosix(f), errors)
  }
} else {
  const batches = deliveryBatches()
  for (const b of batches) {
    if (b.error) {
      errors.push(`批次 ${b.batch} — ${b.error}`)
      continue
    }
    for (const f of b.files) {
      checked += 1
      checkFile(f, errors)
    }
  }
  skipped = batches.filter((b) => !b.error).map((b) => b.batch)
}

if (errors.length > 0) {
  for (const e of errors) console.error(`check-signature 失败：${e}`)
  process.exit(1)
}
const scope = checked === 0 ? '无待核交付批次' : `${checked} 份文件`
console.log(`check-signature ok（${scope}${skipped.length ? `；批次 ${skipped.join(', ')}` : ''}）`)
