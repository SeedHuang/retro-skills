// Markdown 表格渲染：委托 View 层（@seedhuang/retro-skills-utils/markdown/table），保持宽松分隔行与 IntakeError 约定。
// 目的：让议会问题卡 / 交付审计表等数据行由脚本生成，列数不一致与竖线未转义在生成阶段就被挡住。
import { table, toLines } from '@seedhuang/retro-skills-utils/markdown/table'
import { RenderError } from '@seedhuang/retro-skills-utils/markdown/errors'
import { IntakeError } from './intake.mjs'

/**
 * @param {string[]} headers 表头
 * @param {Array<Array<unknown>>} rows 数据行；每行列数必须等于表头
 * @param {{ align?: Array<'left'|'center'|'right'|'default'> }} [opts]
 * @returns {string} 含表头、分隔行、数据行的 Markdown 表格（末尾单换行）
 */
export function renderTable(headers, rows, { align = [] } = {}) {
  try {
    return table({ headers, rows, align, sep: 'spaced' })
  } catch (e) {
    if (e instanceof RenderError) throw new IntakeError(e.message)
    throw e
  }
}

/** 同一表格的行数组形态（等价 toLines(renderTable(...))），不得在本文件另写切行逻辑 */
export const tableLines = (opts) => toLines(renderTable(opts.headers, opts.rows, opts))
