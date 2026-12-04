// spec §7.2：布局注册表（子节点白名单 + render）。布局只负责「怎么摆」，判定在 judge。
import type { ArgSchema } from './args.ts'
import type { OpArg } from './operators.ts'

export type LayoutId = 'doc' | 'section' | 'title' | 'quote' | 'para' | 'list' | 'bullets' | 'steps' | 'table' | 'row'
  | 'cell' | 'frontmatter' | 'term' | 'sentence' | 'not-for' | 'bold'
export type DocNode = LayoutNode | OpNode
/** 布局 props：键集由各布局的 `ArgSchema` 给，值面与算子参数同族 */
export interface LayoutNode { layout: LayoutId; props?: OpArg; children?: DocNode[] }
export interface OpNode { op: string; args?: OpArg; children?: OpNode[] }
export interface LayoutSpec {
  id: LayoutId
  props: ArgSchema
  children: 'none' | 'inline' | 'each' | 'block' | { only: LayoutId[] }
  render: (children: string[], props: OpArg, ctx: { vocab: (t: string, k: string) => string }) => string
}

const INLINE: readonly LayoutId[] = ['term', 'sentence', 'bold']
const BLOCK: readonly LayoutId[] = ['section', 'title', 'quote', 'para', 'list', 'bullets', 'steps', 'table', 'frontmatter', 'not-for']
export const CHILD_RULES = { INLINE, BLOCK }

export const LAYOUTS: Record<LayoutId, LayoutSpec> = {
  // 空子块不参与拼接：条件性子块缺失时不产生多余空行
  doc: { id: 'doc', props: {}, children: 'block', render: (c) => c.filter((x) => x !== '').join('\n\n') },
  // 一级标题（rule 卡面）：标题文字由内联子节点给（`term` 或算子），布局只给 `# ` 形式
  title: { id: 'title', props: {}, children: 'inline', render: (c) => `# ${c.join('')}` },
  // 引用块（rule 触发行）：`> ` 由布局给
  quote: { id: 'quote', props: {}, children: 'inline', render: (c) => `> ${c.join('')}` },
  section: {
    id: 'section', props: { title: { type: 'term', required: true }, gap: { type: 'enum', of: ['blank', 'none'] } },
    children: 'block',
    // `gap:'none'` 供「标题紧跟表格」的旧排版逐字节对齐（默认空行，符合 Markdown 常规）；
    // 空子节点（如无步骤的段）不参与拼接，避免多余空行
    render: (c, p, ctx) => [`## ${ctx.vocab('sectionTitles', String(p.title))}`, ...c.filter((x) => x !== '')]
      .join(p.gap === 'none' ? '\n' : '\n\n'),
  },
  para: { id: 'para', props: {}, children: 'inline', render: (c) => c.join('') },
  list: { id: 'list', props: {}, children: 'each', render: (c) => c.map((x) => `- ${x}`).join('\n') },
  // 动态条数的列表：子节点给一段「每行一项」的文本，前缀仍由布局给（`list` 需要逐项节点，数据无法枚举）
  bullets: {
    id: 'bullets', props: {}, children: 'inline',
    render: (c) => c.join('').split('\n').filter((x) => x.trim() !== '').map((x) => `- ${x}`).join('\n'),
  },
  // 有序列号列表：与 bullets 同源，只是前缀为 `1. ` 递增
  steps: {
    id: 'steps', props: {}, children: 'inline',
    render: (c) => c.join('').split('\n').filter((x) => x.trim() !== '').map((x, i) => `${i + 1}. ${x}`).join('\n'),
  },
  table: {
    id: 'table', props: { headers: { type: 'term[]', required: true } }, children: { only: ['row'] },
    render: (rows, p) => {
      const h = (p.headers as string[]).join(' | ')
      const sep = (p.headers as string[]).map(() => '---').join(' | ')
      return [`| ${h} |`, `| ${sep} |`, ...rows].join('\n')
    },
  },
  row: { id: 'row', props: {}, children: { only: ['cell'] }, render: (c) => `| ${c.join(' | ')} |` },
  cell: { id: 'cell', props: {}, children: 'inline', render: (c) => c.join('') },
  frontmatter: {
    // 字段行 = `key: <第 i 个子节点文本>`：键序由 props 定，值由逻辑节点算（spec §7.2）
    id: 'frontmatter', props: { fields: { type: 'fields', required: true } }, children: 'inline',
    render: (c, p) => {
      const fields = p.fields as { key: string }[]
      return ['---', ...fields.map((f, i) => `${f.key}: ${c[i] ?? ''}`), '---'].join('\n')
    },
  },
  term: {
    id: 'term', props: { id: { type: 'term', required: true }, table: { type: 'string' } }, children: 'none',
    render: (_c, p, ctx) => ctx.vocab(String(p.table ?? 'vocab'), String(p.id)),
  },
  sentence: { id: 'sentence', props: {}, children: 'inline', render: (c) => c.join('') },
  // 行内加粗：`**` 由布局给，文字由内联子节点给（L1 结构对账里 `**` 映射到本条）
  // 空子节点不产出 `****`（条件性子句在无内容席上会返回空串，交给段级空块过滤）
  bold: { id: 'bold', props: {}, children: 'inline', render: (c) => (c.join('') === '' ? '' : `**${c.join('')}**`) },
  'not-for': { id: 'not-for', props: {}, children: 'inline', render: (c) => `；不用于：${c.join('、')}` },
}
