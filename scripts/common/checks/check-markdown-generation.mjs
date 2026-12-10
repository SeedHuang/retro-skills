// markdown-generation 扫描器：生成侧出现手写表头/分隔行/标题/引用/列表前缀，或 trimEnd().split 即失败。
// 判据与豁免来自 spec §6 与 §12.1（每项豁免必须带理由，缺理由即失败）。
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { REPO as REPO_IMPORT } from '../lib/repo-root.mjs'

export const REPO = REPO_IMPORT

// 命中即失败：拼表格/块前缀的基因
export const BLACKLIST = [
  { rule: 'table-sep-compact', re: /\|---/ },
  { rule: 'table-sep-spaced', re: /\| ---/ },
  { rule: 'trimend-split', re: /trimEnd\(\)\s*\.split\(/ },
  { rule: 'heading-splice', re: /`#{1,3}\s*\$\{/ },
  { rule: 'table-row-splice', re: /`\|\s*\$\{/ },
  { rule: 'quote-splice', re: /`>\s*\$\{/ },
  { rule: 'bullet-splice', re: /`-\s*\$\{/ },
]

// 文件级豁免（spec §12.1，现两项）：不得整文件豁免 A 类迁移文件；每项 reason 必填
// 2026-11-28：原九项里的 `src/docgen/render/index.mjs` 随 S7 删兼容层一并移除（实现已迁
// `@seedhuang/retro-skills-utils/markdown`，仓内不再有该文件），死豁免条目留着只会误导排查。
export const ALLOWLIST = [
  { file: 'scripts/common/checks/check-markdown-generation.mjs', reason: '扫描器自身；黑名单模式以字符串形式存在（自指）' },
  // 2026-11-30：sections.ts 的手写表格已由 tableLines 组件替换，原整文件豁免收紧为「文件 + 命中规则」。

  // 以下按 spec §12.1 脚注追加，均收紧到「文件 + 命中规则」，不整文件放行。
  // 一、B 类误报：目录名后缀 / console 前缀 / 输出前缀 / 比较符，不是 Markdown 结构
  { file: 'scripts/rule-eval/lib/rule-eval-state.mjs', rule: 'bullet-splice', reason: '目录名后缀（-<rule>-four-dim），非 Markdown 列表（B 类误报）' },
  { file: 'scripts/rule-eval/lib/report-dirs.mjs', rule: 'bullet-splice', reason: '目录名后缀（-<rule>-four-dim），非 Markdown 列表（B 类误报）' },
  { file: 'scripts/rule-eval/eval/rule-clean.mjs', rule: 'bullet-splice', reason: '目录名后缀（-<rule>-four-dim），非 Markdown 列表（B 类误报）' },
  { file: 'scripts/rule-eval/eval/rule-eval-session.mjs', rule: 'bullet-splice', reason: 'console.log 输出前缀，非 Markdown 文件' },
  { file: 'src/docgen/builders/cli.ts', rule: 'bullet-splice', reason: 'diff 人读输出前缀（stdout），非 Markdown 文件' },
  { file: 'src/docgen/models/rules/types/schema.ts', rule: 'quote-splice', reason: '判据标签里的比较符（`>` / `>=`），非 Markdown 引用' },
  // 三、本单范围外：执行派发文本（PRD M1–M13 未列）
  { file: 'scripts/rule-eval/eval/rule-exec.mjs', rule: 'bullet-splice', reason: '执行派发文本（prompt）拼接，不在本单迁移范围' },

  // A 类文件的必要行级豁免（表头/分隔行在静态模板资产内，本行只拼行体）
  { file: 'scripts/rule-eval/eval/rule-report.mjs', rule: 'table-row-splice', reason: '数据行拼接；表头/分隔行在 report-template.md（静态模板）' },

  // sections.ts 的豁免：表格已由 tableLines 组件替换，剩下的只有 bullet 列表与标题模板
  { file: 'src/docgen/models/agents/render/sections.ts', rule: 'bullet-splice', reason: '冲突 case / 校验 / 产出三处 bullet 项，非表格（表格已迁 tableLines）' },
  { file: 'src/docgen/models/agents/render/sections.ts', rule: 'heading-splice', reason: 'outputFormat 标题模板，非表格' },
  // section-ops.ts：B4 从 sections.ts 原样迁入的校验项 bullet 前缀（同规则同理由）
  { file: 'src/docgen/models/agents/render/section-ops.ts', rule: 'bullet-splice', reason: '校验项 bullet 前缀（由 sections.ts 迁入，非表格）' },
  // operators.ts：`gt` / `gte` 的渲染标签是比较符（`>` / `>=`），非 Markdown 引用
  { file: 'src/docgen/models/shared/operators.ts', rule: 'quote-splice', reason: '判据标签里的比较符（`>` / `>=`），非 Markdown 引用' },
  // layouts.ts：布局注册表就是 Markdown 结构的唯一生成处（spec §7.2「怎么摆」），
  // 标题/列表/表格行由布局节点的 render 产出，不再散落在各段函数里
  { file: 'src/docgen/models/shared/layouts.ts', rule: 'heading-splice', reason: '布局注册表：section 布局产标题行（spec §7.2）' },
  { file: 'src/docgen/models/shared/layouts.ts', rule: 'quote-splice', reason: '布局注册表：quote 布局产引用行（spec §7.2）' },
  { file: 'src/docgen/models/shared/layouts.ts', rule: 'bullet-splice', reason: '布局注册表：list 布局产列表项（spec §7.2）' },
  { file: 'src/docgen/models/shared/layouts.ts', rule: 'table-row-splice', reason: '布局注册表：table / row 布局产表头与数据行（spec §7.2）' },
]

// dist 是 tsc 产物（gitignored）：`.d.ts` 也会落在这里，扫进来只会拿生成物判红
const SKIP_SEGMENTS = new Set(['node_modules', 'docs', 'skills', 'fixtures', '.git', '.superpowers', 'tmp', 'dist'])

/** 扫描范围（spec §6-1）：不扫文档/技能/夹具/临时区/测试；tools 下含 test 段的目录单独跳过 */
export function isSkipped(file) {
  const f = String(file ?? '').replace(/\\/g, '/')
  if (f.endsWith('.test.mjs') || f.endsWith('.test.ts')) return true
  const segs = f.split('/')
  if (SKIP_SEGMENTS.has(segs[0])) return true
  if ((segs[0] === 'tools' || segs[0] === 'src') && segs.includes('test')) return true
  return false
}

const hasReason = (a) => typeof a?.reason === 'string' && a.reason.trim() !== ''
const exempts = (a, hit) =>
  hasReason(a) && a.file === hit.file && (a.line === undefined || a.line === hit.line) && (a.rule === undefined || a.rule === hit.rule)

/** 单文件文本扫描：返回未豁免命中与已豁免命中；allowlist 缺理由 → ok=false */
export function scanText(text, { file = '', allowlist = ALLOWLIST } = {}) {
  const invalidAllowlist = allowlist.filter((a) => !hasReason(a))
  if (isSkipped(file)) return { ok: invalidAllowlist.length === 0, hits: [], exempted: [], invalidAllowlist }
  const hits = []
  const lines = String(text ?? '').split(/\r?\n/)
  for (const [i, line] of lines.entries()) {
    for (const { rule, re } of BLACKLIST) {
      if (re.test(line)) hits.push({ file, line: i + 1, rule })
    }
  }
  const exempted = hits.filter((h) => allowlist.some((a) => exempts(a, h)))
  const unexempted = hits.filter((h) => !exempted.includes(h))
  return { ok: unexempted.length === 0 && invalidAllowlist.length === 0, hits: unexempted, exempted, invalidAllowlist }
}

function walk(dir, out = []) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === '.git') continue
    const p = join(dir, ent.name)
    if (ent.isDirectory()) walk(p, out)
    else if (/\.(mjs|ts)$/.test(ent.name)) out.push(p)
  }
  return out
}

/** 目录扫描：只统计真正读过的文件；scanned===0 由 CLI 判红 */
export function scanFiles({ root = REPO, allowlist = ALLOWLIST } = {}) {
  const base = resolve(root)
  let scanned = 0
  const hits = []
  const exempted = []
  const invalidAllowlist = allowlist.filter((a) => !hasReason(a))
  for (const abs of walk(base)) {
    const rel = relative(base, abs).replace(/\\/g, '/')
    if (isSkipped(rel)) continue
    scanned += 1
    const r = scanText(readFileSync(abs, 'utf8'), { file: rel, allowlist })
    hits.push(...r.hits)
    exempted.push(...r.exempted)
  }
  return { ok: hits.length === 0 && invalidAllowlist.length === 0, scanned, hits, exempted, invalidAllowlist }
}

function main(argv) {
  let json = false
  let root = REPO
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--json') json = true
    else if (a === '--root') {
      const v = argv[++i]
      if (!v) {
        console.error('--root 需要一个目录')
        return 2
      }
      root = resolve(v)
      if (!existsSync(root) || !statSync(root).isDirectory()) {
        console.error(`--root 不是目录：${root}`)
        return 2
      }
    } else {
      console.error(`未知参数：${a}`)
      return 2
    }
  }
  const r = scanFiles({ root })
  if (r.scanned === 0) {
    console.error(`markdown-generation 扫描 0 个文件（root=${root}），疑似失能`)
    return 1
  }
  if (json) {
    console.log(JSON.stringify(r, null, 2))
    return r.ok ? 0 : 1
  }
  for (const h of r.hits) console.error(`HIT ${h.file}:${h.line} [${h.rule}]`)
  for (const a of r.invalidAllowlist) console.error(`ALLOWLIST 缺理由：${a.file}`)
  if (!r.ok) {
    console.error(`markdown-generation 未通过：${r.hits.length} 条命中 / ${r.invalidAllowlist.length} 条豁免缺理由`)
    return 1
  }
  console.log(`markdown-generation ok（${r.scanned} 个文件 / ${r.exempted.length} 条豁免）`)
  return 0
}

if (isMainModule(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2))
}
