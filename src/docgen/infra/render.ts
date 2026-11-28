// infra/render.mjs —— 段装配 → Block[] → 文本（spec §4.3）
// 不补尾换行（D5）；段返回非数组直接 InvalidArgs，未知类型直接失败（不兜底）。
import { loadModel, loadShared } from './load.ts'
import { detect } from './types.ts'
import { renderBlocks, type Block } from '@seedhuang/retro-skills-utils/markdown'

// kind 声明的最小面（本模块只读这几项；`name` / `dir` / `dataDir` 供 load 侧定位数据根）
interface KindDecl {
  name: string
  dir: string
  dataDir: string
  layout: (type: string) => string[]
  makeHelpers?: (M: Record<string, unknown>, shared: Record<string, unknown>) => Record<string, unknown>
  sections?: Record<string, (M: Record<string, unknown>, shared: Record<string, unknown>, helpers: Record<string, unknown>) => Block[]>
}

// 带码错误：`code` 与退出码由调用点给定
interface RenderError extends Error { code: string; exitCode: number }

function fail(code: string, message: string | undefined, exitCode: number): RenderError {
  const e = new Error(message ?? code) as RenderError
  e.code = code
  e.exitCode = exitCode
  return e
}

export function renderModel(kind: KindDecl, id: string) {
  const M = loadModel(kind, id)
  const { type, findings } = detect(kind, M)
  if (type === null) throw fail(findings[0].code, findings[0].message, 1)

  const names = kind.layout(type)
  const shared = loadShared(kind)
  const h = kind.makeHelpers ? kind.makeHelpers(M, shared) : {}
  const blocks = []
  for (const name of names) {
    const section = kind.sections?.[name]
    if (!section) throw fail('MissingComponentData', `${kind.name}: layout 指向未注册段 ${name}`, 2)
    const out = section(M, shared, h)
    if (!Array.isArray(out)) throw fail('InvalidArgs', `${kind.name}: 段 ${name} 必须返回 Block[]`, 2)
    blocks.push(...out)
  }
  const text = renderBlocks(blocks)
  return { type, text, lines: text.split('\n').length }
}

export function renderText(kind: KindDecl, id: string) {
  return renderModel(kind, id).text
}
