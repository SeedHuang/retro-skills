// Markdown 表格渲染：与全仓单元格切分单源（tools/execution-matrix/markdown-rows.mjs）互逆。
// 目的：让议会问题卡 / 交付审计表等数据行由脚本生成，列数不一致与竖线未转义在生成阶段就被挡住。
import { escapeCell } from '../../tools/execution-matrix/markdown-rows.mjs'
import { IntakeError } from './intake.mjs'

const ALIGNS = { left: ':---', center: ':---:', right: '---:', default: '---' }

/**
 * @param {string[]} headers 表头
 * @param {Array<Array<unknown>>} rows 数据行；每行列数必须等于表头
 * @param {{ align?: Array<'left'|'center'|'right'|'default'> }} [opts]
 * @returns {string} 含表头、分隔行、数据行的 Markdown 表格（末尾单换行）
 */
export function renderTable(headers, rows, { align = [] } = {}) {
  if (!Array.isArray(headers) || headers.length === 0) throw new IntakeError('headers 必须是非空数组')
  const width = headers.length
  if (!Array.isArray(align)) throw new IntakeError('align 必须是数组')
  const sepCells = Array.from({ length: width }, (_, i) => {
    const key = align[i] ?? 'default'
    if (!(key in ALIGNS)) throw new IntakeError(`align[${i}] 只支持 left / center / right / default（收到 ${key}）`)
    return ALIGNS[key]
  })
  const lines = [
    `| ${headers.map(escapeCell).join(' | ')} |`,
    `| ${sepCells.join(' | ')} |`,
  ]
  for (const [i, row] of (rows ?? []).entries()) {
    if (!Array.isArray(row) || row.length !== width) {
      throw new IntakeError(`第 ${i + 1} 行列数 ${Array.isArray(row) ? row.length : '非数组'} ≠ 表头 ${width}`)
    }
    lines.push(`| ${row.map(escapeCell).join(' | ')} |`)
  }
  return `${lines.join('\n')}\n`
}
