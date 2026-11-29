// 议会账本模板生成器：数据 components/outputFormats.mjs 的 `docs` → skills/parliament-ledger/assets/*.md
// 模板文字的**唯一来源**是 outputFormats.mjs；本文件只做投影。
// 生成物手改即红：默认只比对（exit 1 = 漂移），--apply 才落盘（与 agent 卡同一纪律）
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { outputFormats, kinds } from './components/outputFormats.ts'
import { h1, h2, para, notes, bullets, blank, raw, renderBlocks, tableLines, type Block } from '@seedhuang/retro-skills-utils/markdown'

const DIR = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(DIR, '..', '..', '..', '..')
export const OUT = path.join(ROOT, 'skills', 'parliament-ledger', 'assets')

/** 合法块键：每个 block 必须且只能含其中 1 个；写错键 = 抛错，不静默丢段 */
export const BLOCK_KEYS = ['h1', 'h2', 'para', 'notes', 'bullets', 'table']

// 模板字面块的松散视图：块键由 `BLOCK_KEYS` 约束，值形态按块键各取（表块另见 `TableBlock`）
export interface LedgerBlock {
  h1?: string
  h2?: string
  para?: string
  notes?: string[]
  bullets?: string[]
  table?: TableBlock
}

// 表块：只有 `kind` 是合同内字段；自带 `columns` / `rows` 即违约（`collectDocs` 判红）
interface TableBlock { kind?: string; columns?: string[]; rows?: unknown[] }

// 表块解析结果：表头文本 + 数据行（行由填充器后置生成）
interface TableHeader { columns: string[]; rows: unknown[][] }

// 文档条目（校验通过后）：`file` / `kind` 已确定为字符串
interface LedgerDoc { file: string; kind: string; blocks?: LedgerBlock[] }

// 输入侧宽松视图：缺 file / 缺 kind / 表块自带 columns 的坏数据由 `collectDocs` 统一判红
interface LedgerDraft { file?: string; kind?: string; blocks?: LedgerBlock[] }

// 输出格式条目：只有 `docs` 是本模块消费的面（`fields` / `checks` 留在类型面里，以便与无 docs 的条目同形）
interface FormatEntry { docs?: LedgerDraft[]; fields?: string[]; checks?: string[] }

// kind 注册表的索引视图：注册表键在数据侧是字面量 union，运行期按字符串取用
interface KindDef { columns: { id: string; label: string }[] }
const KINDS: Record<string, KindDef> = kinds

function blockKeyOf(b: LedgerBlock, file: string | undefined, i: number): string {
  const keys = Object.keys(b ?? {})
  const hit = BLOCK_KEYS.filter((k) => keys.includes(k))
  if (hit.length !== 1) {
    throw new Error(`${file ?? '(未命名)'} blocks[${i}] 必须且只能含一个块键（${BLOCK_KEYS.join(' / ')}），实得 ${JSON.stringify(keys)}`)
  }
  return hit[0]
}

/** 表块取 kind：表块自带的 kind 覆盖文档 kind（issue-card 的观察记录表属 detective） */
export function kindOf(t: TableBlock, defaultKind: string | undefined): string | undefined {
  // 两者皆缺时返回 `undefined`：`tableOf` 走「无 kind」分支，`collectDocs` 判「表块 kind 未注册」
  return t.kind ?? defaultKind
}

/** kind → 列；未注册即抛错（列的唯一真相在 kinds 注册表） */
export function columnsOf(kind: string) {
  const columns = KINDS[kind]?.columns
  if (!columns) throw new Error(`表块 kind 未注册：${kind}`)
  return columns
}

/** 表块取列：给出 kind 时表头渲 kind 的 label，且不预置数据行（行由填充器按 checklist 生成） */
function tableOf(t: TableBlock, defaultKind: string | undefined): TableHeader {
  const kind = kindOf(t, defaultKind)
  // 无 kind = 数据违约路径：原样返回表块（调用方的 `columns` / `rows` 自担）
  if (!kind) return t as TableHeader
  return { columns: columnsOf(kind).map((c) => c.label), rows: [] }
}

export function renderTemplate(tpl: LedgerDraft): string {
  if (!tpl || !Array.isArray(tpl.blocks)) throw new Error(`${tpl?.file ?? '(未命名)'} 缺 blocks 数组`)
  const blocks: Block[] = []
  // `blockKeyOf` 已保证每块恰含一个块键，故各分支取到的字段必非空（`!` 只消类型）
  for (const [i, b] of tpl.blocks.entries()) {
    const k = blockKeyOf(b, tpl.file, i)
    if (k === 'h1') blocks.push(h1(b.h1), blank())
    else if (k === 'h2') blocks.push(h2(b.h2), blank())
    else if (k === 'para') blocks.push(para(b.para), blank())
    else if (k === 'notes') blocks.push(...b.notes!.map((n) => notes(n)), blank())
    else if (k === 'bullets') blocks.push(bullets(b.bullets!), blank())
    else {
      const t = tableOf(b.table!, tpl.kind)
      blocks.push(raw(tableLines({ headers: t.columns, rows: t.rows, sep: 'compact' })), blank())
    }
  }
  return renderBlocks(blocks).replace(/\n+$/, '') + '\n'
}

/** 取全部账本模板条目，并校验 file 非空且唯一（同名 file 会在 --apply 时互相覆盖） */
export function collectDocs(formats: Record<string, FormatEntry> = outputFormats): LedgerDoc[] {
  const docs = Object.values(formats).flatMap((f) => f?.docs ?? [])
  const seen = new Set<string>()
  for (const d of docs) {
    if (typeof d.file !== 'string' || d.file.trim() === '') throw new Error('docs 条目缺 file')
    if (seen.has(d.file)) throw new Error(`docs 文件名重复：${d.file}`)
    seen.add(d.file)
  }
  // file 检查通过后再验 kind：生产文档必须由 kind 取列取行，表块不得自带第二份 columns/rows
  for (const d of docs) {
    if (typeof d.kind !== 'string' || !KINDS[d.kind]) throw new Error(`${d.file} 缺合法 kind：${d.kind}`)
    for (const b of d.blocks ?? []) {
      if (!b.table) continue
      if ('columns' in b.table || 'rows' in b.table) {
        throw new Error(`${d.file} 表块不得自带 columns/rows（列取 kind，行由 checklist 生成）`)
      }
      const tableKind = kindOf(b.table, d.kind)
      if (!tableKind || !KINDS[tableKind]) throw new Error(`${d.file} 表块 kind 未注册：${tableKind}`)
    }
  }
  // 上方两轮校验已判红 `file` / `kind` 非空且合法，故返回侧按「已校验」视图收窄（`as` 只消可选性）
  return docs as LedgerDoc[]
}

/** 全部账本模板：{ file, text }[]，来自 outputFormats 各 kind 的 `docs` */
export function renderAll(formats: Record<string, FormatEntry> = outputFormats) {
  return collectDocs(formats).map((d) => ({ file: d.file, text: renderTemplate(d) }))
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const apply = process.argv.includes('--apply')
  if (apply) mkdirSync(OUT, { recursive: true })
  let drift = 0
  for (const { file, text } of renderAll()) {
    const target = path.join(OUT, file)
    if (apply) {
      writeFileSync(target, text, 'utf8')
      console.log(`写入 ${file}`)
      continue
    }
    const onDisk = existsSync(target) ? readFileSync(target, 'utf8').replace(/^\uFEFF/, '') : null
    if (onDisk !== text) {
      drift += 1
      console.log(`DIFF ${file}`)
    } else console.log(`ok ${file}`)
  }
  if (!apply && drift > 0) {
    console.log(`drift ${drift} 份`)
    process.exit(1)
  }
  console.log(apply ? 'ledger 已生成' : 'ledger ok')
}
