// 语义映射取数（spec §4.4 / §5.1 / §6 门 10）：三类行判据、`beforeRef` 可解析、base 侧按提交重建。
// 唯一取数入口：`node scripts/common/tools/semantic-map.mjs --check`（末行 `rows <n>/<n>`），不设第二个入口。
//
// 用法：
//   --check                 校验映射表（三类行 / beforeRef / 批次一致性），末行 `rows <n>/<n>`
//   --diff <base> <tip>     重算两侧 (file, sentence) 多重集差（base 侧按提交重建，tip 侧取磁盘产物）
//   --rebuild <sha>         只做 base 重建（worktree + node_modules junction + agent/rule 各一次 generate）
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { ARTIFACTS_DIR_NAME } from '../../../src/layout.ts'
import { REPO } from '../lib/repo-root.mjs'
import { splitSentences } from '../checks/check-expressiveness.mjs'

export const MAP_PATH = 'data/docgen/registry/semantic-map.json'
export const ROW_KINDS = ['rewrite', 'delete', 'move']
const BEFORE_REF_RE = /^gen:([0-9a-f]{7,40}):([^:]+):(\d+)$/

export function loadMap(root = REPO) {
  const p = join(root, MAP_PATH)
  if (!existsSync(p)) return null
  return JSON.parse(readFileSync(p, 'utf8'))
}

/** `gen:<sha>:<file>:<line>` → `{ sha, file, line }`；解析失败返回 null（门 10 判红） */
export function parseBeforeRef(ref) {
  const m = BEFORE_REF_RE.exec(String(ref ?? ''))
  return m ? { sha: m[1], file: m[2], line: Number(m[3]) } : null
}

/** 单行判据：kind 合法 + 必填键齐 + beforeRef 可解析且 sha 等于该批 base */
export function validateRow(row, batches) {
  const batch = batches.find((b) => b.id === row.batch)
  if (!batch) return `batch-missing:${row.batch}`
  if (!ROW_KINDS.includes(row.kind)) return `kind-invalid:${row.kind}`
  const ref = parseBeforeRef(row.beforeRef)
  if (!ref) return 'beforeRef-unparsable'
  if (ref.sha !== batch.base) return `beforeRef-sha-mismatch:${ref.sha}≠${batch.base}`
  const file = row.kind === 'move' ? row.fromFile : row.file
  if (!file || ref.file !== file) return `beforeRef-file-mismatch:${ref.file}`
  if (row.kind === 'rewrite' && (typeof row.before !== 'string' || typeof row.after !== 'string')) return 'rewrite-missing-before-after'
  if (row.kind === 'delete' && (typeof row.before !== 'string' || !row.afterAbsentReason)) return 'delete-missing-reason'
  if (row.kind === 'move' && (!row.toFile || typeof row.before !== 'string' || typeof row.after !== 'string')) return 'move-missing-fields'
  return null
}

/** 全表校验：`{ total, resolved, reasons, text }`；total 为 0 → 判据失能（text 仍打印 rows 0/0） */
export function checkMap(map) {
  const batches = Array.isArray(map?.batches) ? map.batches : []
  const rows = Array.isArray(map?.rows) ? map.rows : []
  const reasons = []
  for (const [i, r] of rows.entries()) {
    const bad = validateRow(r, batches)
    if (bad) reasons.push(`row#${i}:${bad}`)
  }
  const resolved = rows.length - reasons.length
  return { total: rows.length, resolved, reasons, ok: rows.length > 0 && resolved === rows.length, text: `rows ${resolved}/${rows.length}` }
}

// ── base 重建（spec §5.1）：worktree + junction + agent/rule 各一次 generate ──

const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()

/**
 * 清理 worktree：先摘 `node_modules` junction（`rmdir` 只删链接、不跟进目标），
 * 再 `git worktree remove`；Windows 上 junction 会让 remove 失败，此时直接删目录并 prune。
 */
export function removeWorktree(dir, { repo = REPO } = {}) {
  const nm = join(dir, 'node_modules')
  if (existsSync(nm)) {
    try { rmdirSync(nm) } catch { /* 不是 junction 时留给 rmSync */ }
  }
  try {
    git(['worktree', 'remove', '--force', dir], repo)
  } catch {
    if (existsSync(dir)) rmSync(dir, { recursive: true, force: true })
    try { git(['worktree', 'prune'], repo) } catch { /* 已无登记即无需 prune */ }
  }
}

/** 在 `repo` 旁建 `<sha>` 的 worktree 并生成两侧产物；失败抛出（该批判「未完成」，不得按空集处理） */
export function rebuildBase(sha, { repo = REPO } = {}) {
  const dir = resolve(repo, '..', `.tmp-base-${sha}`)
  if (existsSync(dir)) removeWorktree(dir, { repo })
  git(['worktree', 'add', dir, sha], repo)
  const nm = join(dir, 'node_modules')
  if (!existsSync(nm)) symlinkSync(join(repo, 'node_modules'), nm, 'junction')
  for (const kind of ['agent', 'rule']) {
    execFileSync(process.execPath, ['src/docgen/builders/cli.ts', 'generate', `--kind`, kind, '--force'], { cwd: dir, stdio: 'pipe' })
  }
  return dir
}

/** 读产物目录的句子多重集：`{ "<file>": [sentence...] }` */
export function sentencesOf(root) {
  const out = {}
  for (const fam of ['agents', 'rules']) {
    const dir = join(root, ARTIFACTS_DIR_NAME, fam)
    if (!existsSync(dir)) continue
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.md')) continue
      const file = `${ARTIFACTS_DIR_NAME}/${fam}/${f}`
      out[file] = splitSentences(readFileSync(join(dir, f), 'utf8'))
    }
  }
  return out
}

const multiset = (obj) => {
  const m = new Map()
  for (const [file, list] of Object.entries(obj)) for (const s of list) m.set(`${file}\u0000${s}`, (m.get(`${file}\u0000${s}`) ?? 0) + 1)
  return m
}

/**
 * `(file, sentence)` 多重集差（spec §5.1）：返回 `{ moved, added, removed, changed }`。
 * 同句跨文件 = `move`（收发各计 1），同文件改写 = 一删一增（计 2），纯删 = 1。
 */
export function sentenceDiff(base, tip) {
  const b = multiset(base)
  const t = multiset(tip)
  const removed = []
  const added = []
  for (const [k, n] of b) {
    const d = n - (t.get(k) ?? 0)
    for (let i = 0; i < d; i += 1) removed.push(k)
  }
  for (const [k, n] of t) {
    const d = n - (b.get(k) ?? 0)
    for (let i = 0; i < d; i += 1) added.push(k)
  }
  const key = (k) => { const [f, s] = k.split('\u0000'); return { file: f, sentence: s } }
  const moved = []
  const restAdded = [...added]
  const restRemoved = []
  for (const k of removed) {
    const { file, sentence } = key(k)
    const j = restAdded.findIndex((x) => { const y = key(x); return y.sentence === sentence && y.file !== file })
    if (j >= 0) { moved.push({ from: file, to: key(restAdded[j]).file, sentence }); restAdded.splice(j, 1) }
    else restRemoved.push(k)
  }
  return {
    moved,
    added: restAdded.map(key),
    removed: restRemoved.map(key),
    changed: moved.length * 2 + restAdded.length + restRemoved.length,
  }
}

function main() {
  const argv = process.argv.slice(2)
  const check = argv.includes('--check')
  const di = argv.indexOf('--diff')
  const bi = argv.indexOf('--rebuild')
  if (bi >= 0) {
    const dir = rebuildBase(argv[bi + 1])
    console.log(`rebuild ok（${dir}）`)
    return 0
  }
  if (di >= 0) {
    const base = rebuildBase(argv[di + 1])
    try {
      const tip = join(REPO, ARTIFACTS_DIR_NAME)
      const d = sentenceDiff(sentencesOf(base), sentencesOf(join(REPO)))
      console.log(`diff changed=${d.changed} move=${d.moved.length} added=${d.added.length} removed=${d.removed.length}（base=${base} tip=${tip}）`)
    } finally {
      removeWorktree(base)
    }
    return 0
  }
  const map = loadMap()
  if (!map) {
    console.error(`semantic-map 未通过：缺 ${MAP_PATH}（唯一取数入口，spec §3.1）`)
    return 1
  }
  const out = checkMap(map)
  for (const r of out.reasons) console.error(r)
  console.log(out.text)
  if (!check) return 0
  return out.ok ? 0 : 1
}

if (isMainModule(import.meta.url)) {
  process.exitCode = main()
}
