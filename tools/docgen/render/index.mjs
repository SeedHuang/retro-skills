// 共享块渲染：两侧只共用「块 → 文本」，不读任何领域字段。
import { escapeCell, splitRow } from '../../execution-matrix/markdown-rows.mjs'

const s = (v) => String(v ?? '')
const list = (items) => items.map(s)

export const h1 = (text) => ({ kind: 'h1', text: s(text) })
export const h2 = (text) => ({ kind: 'h2', text: s(text) })
export const h3 = (text) => ({ kind: 'h3', text: s(text) })
export const para = (text) => ({ kind: 'para', text: s(text) })
export const notes = (text) => ({ kind: 'notes', text: s(text) })
export const bullets = (items) => ({ kind: 'bullets', items: list(items) })
export const ordered = (items) => ({ kind: 'ordered', items: list(items) })
export const blank = () => ({ kind: 'blank' })
// raw 只给 agent 侧迁移垫片与「已有整段字符串」；rule 侧必须用结构化块
export const raw = (lines) => ({ kind: 'raw', lines: list(lines) })

function expand(block) {
  switch (block?.kind) {
    case 'h1': return [`# ${block.text}`]
    case 'h2': return [`## ${block.text}`]
    case 'h3': return [`### ${block.text}`]
    case 'para': return [block.text]
    case 'notes': return [`> ${block.text}`]
    case 'bullets': return block.items.map((t) => `- ${t}`)
    case 'ordered': return block.items.map((t, i) => `${i + 1}. ${t}`)
    case 'blank': return ['']
    case 'raw': return block.lines
    default: throw new Error(`未知块类型 ${JSON.stringify(block?.kind)}`)
  }
}

/** 按行展开后以 \n 连接；不自动加尾换行 */
export function renderBlocks(blocks) {
  return blocks.flatMap(expand).join('\n')
}

export class RenderError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

const ALIGNS = { left: ':---', center: ':---:', right: '---:', default: '---' }
const cellOf = (c) => (c && typeof c === 'object' && 'raw' in c ? String(c.raw) : escapeCell(c))

/** 表格 → 字符串（末尾单换行）；表头/数据行恒带空格，sep 只影响分隔行 */
export function table({ headers, rows = [], align = [], sep = 'compact' } = {}) {
  if (!Array.isArray(headers) || headers.length === 0) throw new RenderError('TABLE_HEADERS', 'headers 必须是非空数组')
  if (!Array.isArray(align)) throw new RenderError('TABLE_ALIGN', 'align 必须是数组')
  const width = headers.length
  const sepCells = Array.from({ length: width }, (_, i) => {
    const k = align[i] ?? 'default'
    if (!(k in ALIGNS)) throw new RenderError('TABLE_ALIGN', `align[${i}] 只支持 left / center / right / default（收到 ${k}）`)
    return ALIGNS[k]
  })
  const rowLine = (cells) => `| ${cells.join(' | ')} |`
  const sepLine = (cells) => (sep === 'compact' ? `|${cells.join('|')}|` : `| ${cells.join(' | ')} |`)
  const lines = [rowLine(headers.map(escapeCell)), sepLine(sepCells)]
  for (const [i, row] of rows.entries()) {
    if (!Array.isArray(row) || row.length !== width) throw new RenderError('TABLE_WIDTH', `第 ${i + 1} 行列数 ${Array.isArray(row) ? row.length : '非数组'} ≠ 表头 ${width}`)
    const rendered = rowLine(row.map(cellOf))
    if (splitRow(rendered).length !== width) throw new RenderError('TABLE_RAW_PIPE', `第 ${i + 1} 行含裸竖线，列数 ${splitRow(rendered).length} ≠ ${width}`)
    lines.push(rendered)
  }
  return `${lines.join('\n')}\n`
}

/** 文本 → 行数组：CRLF→LF、去尾空白、空串→[] */
export function toLines(text) {
  const str = String(text ?? '').replace(/\r\n/g, '\n').trimEnd()
  return str === '' ? [] : str.split('\n')
}

export const tableLines = (opts) => toLines(table(opts))
export const renderTableLines = (headers, rows, opts = {}) => tableLines({ headers, rows, ...opts })

export const text = (x) => s(x)
export const bold = (x) => `**${s(x)}**`
export const italic = (x) => `*${s(x)}*`
export const inlineCode = (x) => (s(x).includes('`') ? `\`\` ${s(x)} \`\`` : `\`${s(x)}\``)
export const link = (label, url) => {
  const l = s(label)
  const u = s(url)
  if (l.includes(']') || u.includes(')') || /[\r\n]/.test(u)) throw new RenderError('INLINE_LINK', 'link 标签含 ] 或 URL 含 ) / 换行')
  return `[${l}](${u})`
}
export const code = (lang, value) => {
  const v = s(value)
  if (/(^|\n)\s*(`{3,}|~{3,})/.test(v)) throw new RenderError('CODE_FENCE', 'code 内容含围栏行')
  return `\`\`\`${s(lang)}\n${v}\n\`\`\``
}
export const hr = () => '---'

/** 块数组 → 文档字符串；有内容时末尾恰一个 \n，空数组返回 '' */
export function renderDocument(blocks) {
  const out = renderBlocks(blocks)
  return out === '' ? '' : out.endsWith('\n') ? out : `${out}\n`
}

/** 链式文档构造；空行仍需显式 .blank() */
export function md() {
  const blocks = []
  const api = { toString: () => renderDocument(blocks) }
  for (const [name, fn] of Object.entries({
    h1, h2, h3, para, notes, bullets, ordered, raw,
    code: (l, v) => ({ kind: 'raw', lines: code(l, v).split('\n') }),
    hr: () => ({ kind: 'raw', lines: [hr()] }),
  })) {
    api[name] = (...args) => {
      blocks.push(fn(...args))
      return api
    }
  }
  api.blank = () => {
    blocks.push(blank())
    return api
  }
  api.table = (opts) => {
    blocks.push(raw(tableLines(opts)))
    return api
  }
  return api
}

