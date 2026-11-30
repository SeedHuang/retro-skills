// check-baseline-note.mjs —— 基线变更说明门（spec §5 失败面「基线漂移无说明」）
//
// 判据：`_baseline.json` 相对「比对基准」有变更，但 `docs/devworkflows/**/gate-record.md`
// 里没有一处完整提到该 id → 报 `BASELINE_NO_NOTE:<id>`。
// 为什么要有它：重签基线会把「输出变了」洗成「正常」，没有说明就无法区分「预期迁移」与「悄悄改判据」。
// 判据只看「有没有写」，不判说明写得对不对（那是审计 / 议会的事）。
// 比对基准：缺省 HEAD（只管工作区未提交的变更）；要覆盖已提交的变更（CI）须显式传 `--base origin/HEAD`。
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { REPO } from '../lib/repo-root.mjs'

/** 纯判据：变了但没说明 → 一条错误码；没变 / 有说明 → 空 */
export function scanBaselineNote({ id, changed, note }) {
  if (!changed) return []
  if (typeof note === 'string' && note.trim() !== '') return []
  return [`BASELINE_NO_NOTE:${id}`]
}

// id 整词命中：`reviewer-audit` 不得被 `reviewer-auditor` 冒充（前后为字母/数字/连字符都不算命中）
function mentionsId(text, id) {
  const esc = String(id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![\\w-])${esc}(?![\\w-])`).test(text)
}

/**
 * 装配侧：逐份 baseline 比对 HEAD 内容，变更且 notes 未提该 id → 红。
 * @param {{files: {id: string, kind: string, rel: string}[], read: (rel: string) => string, gitShow: (rel: string) => string | null, notes: string}} opts
 * @returns {{findings: string[], checked: number, changed: number}}
 */
export function scanBaselines({ files, read, gitShow, notes }) {
  const findings = []
  let changed = 0
  for (const f of files) {
    const base = gitShow(f.rel)
    // 基准里没有该文件（新增 baseline）同样按变更处理：新建的锁定同样需要说明
    const isChanged = base === null || base !== read(f.rel)
    if (isChanged) changed += 1
    const note = isChanged && mentionsId(String(notes ?? ''), f.id) ? 'mentioned' : ''
    findings.push(...scanBaselineNote({ id: f.id, changed: isChanged, note }))
  }
  return { findings, checked: files.length, changed }
}

// rule / agent 两侧 baseline 的落点（与 src/docgen/builders/agents/components/baseline.ts 的两清单同域）
const BASELINE_PARENTS = [
  ['rule', 'data/docgen/models/rules/jsons'],
  ['agent', 'data/docgen/models/agents/jsons'],
]

/** 枚举仓库内全部 `_baseline.json`（目录名即 id） */
export function collectBaselineFiles(root) {
  const out = []
  for (const [kind, relDir] of BASELINE_PARENTS) {
    const abs = join(root, relDir)
    if (!existsSync(abs) || !statSync(abs).isDirectory()) continue
    for (const e of readdirSync(abs, { withFileTypes: true })) {
      if (!e.isDirectory()) continue
      const rel = `${relDir}/${e.name}/_baseline.json`
      if (existsSync(join(root, rel))) out.push({ kind, id: e.name, rel })
    }
  }
  return out
}

/** 汇总所有任务目录的 gate-record 正文（说明的唯一载体） */
export function collectNotes(root) {
  const dir = join(root, 'docs/devworkflows')
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return ''
  const parts = []
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue
    const p = join(dir, e.name, 'gate-record.md')
    if (existsSync(p)) parts.push(readFileSync(p, 'utf8'))
  }
  return parts.join('\n')
}

function isGitRepo(root) {
  const r = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], { cwd: root, encoding: 'utf8' })
  return r.status === 0 && String(r.stdout).trim() === 'true'
}

/** `git show <ref>:<path>`：路径在基准里不存在（新增文件）返回 null，由装配侧按「变更」处理 */
function gitShowAt(root, ref, rel) {
  const r = spawnSync('git', ['show', `${ref}:${rel}`], { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
  if (r.status !== 0) return null
  return r.stdout
}

/** 比对基准：显式 `--base` 优先；缺省 HEAD（只判工作区未提交的变更）。不可解析时返回 null */
function resolveBase(root, explicit) {
  const ref = explicit ?? 'HEAD'
  const r = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], { cwd: root, encoding: 'utf8' })
  return r.status === 0 ? ref : null
}

function parseArgs(argv) {
  const out = { base: null }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--base') {
      const v = argv[++i]
      if (!v) throw new Error('--base 需要 ref')
      out.base = v
    } else {
      throw new Error(`未知参数：${a}`)
    }
  }
  return out
}

function main(argv) {
  let args
  try {
    args = parseArgs(argv)
  } catch (e) {
    console.error(`baseline-note 用法错：${e.message}`)
    return 2
  }
  const files = collectBaselineFiles(REPO)
  if (files.length === 0) {
    console.error('baseline-note 扫描 0 份 baseline（判据失能：路径或目录名变了？）')
    return 1
  }
  // 非 git 环境无可比基准：显式标注跳过原因，不伪装成「全部一致」
  if (!isGitRepo(REPO)) {
    console.log(`baseline-note ok（${files.length} 份 baseline / 非 git 环境无可比基准，跳过变更检测）`)
    return 0
  }
  const base = resolveBase(REPO, args.base)
  if (base === null) {
    console.error(`baseline-note 未通过：比对基准 ${args.base ?? 'HEAD'} 不可解析（传 --base <ref> 指定可用的 ref）`)
    return 2
  }
  const r = scanBaselines({
    files,
    read: (rel) => readFileSync(join(REPO, rel), 'utf8'),
    gitShow: (rel) => gitShowAt(REPO, base, rel),
    notes: collectNotes(REPO),
  })
  if (r.findings.length > 0) {
    for (const f of r.findings) console.error(f)
    console.error(`baseline-note 未通过：${r.findings.length} 份 baseline 相对 ${base} 有变更但无说明（变更 ${r.changed}/${r.checked} 份；在 docs/devworkflows/<任务>/gate-record.md 写明该 id）`)
    return 1
  }
  console.log(`baseline-note ok（${r.checked} 份 baseline / 相对 ${base} 变更 ${r.changed} 份且均有说明）`)
  return 0
}

if (isMainModule(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2))
}
