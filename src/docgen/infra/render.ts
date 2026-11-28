// infra/render.mjs —— 段装配 → Block[] → 文本（spec §4.3）
// 不补尾换行（D5）；段返回非数组直接 InvalidArgs，未知类型直接失败（不兜底）。
import { loadModel, loadShared } from './load.ts'
import { detect } from './types.ts'
import { renderBlocks, type Block } from '@seedhuang/retro-skills-utils/markdown'

// kind 声明的最小面（本模块只读这几项；`name` / `dir` / `dataDir` 供 load 侧定位数据根）
// 模型 / 共享层 / 辅助三面的具体形状由各领域给出：本模块只把三者原样转发给段函数，
// 故三面随 kind 一并推断（不在此处收窄成 Record，领域视图才能与段函数签名接合）。
// 段返回值按 `unknown` 收：未迁段仍产 raw 行数组，`Block[]` 与行数组共用同一条装配路径。
interface KindDecl<MV extends Record<string, unknown>, SV extends Record<string, unknown>, HV> {
  name: string
  dir: string
  dataDir: string
  layout: (type: string) => string[]
  makeHelpers?: (M: MV, shared: SV) => HV
  sections?: Record<string, (M: MV, shared: SV, helpers: HV) => unknown>
}

// 带码错误：`code` 与退出码由调用点给定
interface RenderError extends Error { code: string; exitCode: number }

function fail(code: string, message: string | undefined, exitCode: number): RenderError {
  const e = new Error(message ?? code) as RenderError
  e.code = code
  e.exitCode = exitCode
  return e
}

export function renderModel<MV extends Record<string, unknown>, SV extends Record<string, unknown>, HV>(kind: KindDecl<MV, SV, HV>, id: string) {
  // 盘上 json / 共享层即本 kind 的两面视图：形状由领域侧的段函数与辅助声明，本模块不读其内部
  const M = loadModel(kind, id) as MV
  const { type, findings } = detect(kind, M)
  if (type === null) throw fail(findings[0].code, findings[0].message, 1)

  const names = kind.layout(type)
  const shared = loadShared(kind) as SV
  // 无 makeHelpers 的 kind 其段函数不读辅助（运行期仍原样传 `{}`，与改造前同形）
  const h = kind.makeHelpers ? kind.makeHelpers(M, shared) : ({} as HV)
  const blocks: Block[] = []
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

export function renderText<MV extends Record<string, unknown>, SV extends Record<string, unknown>, HV>(kind: KindDecl<MV, SV, HV>, id: string) {
  return renderModel(kind, id).text
}
