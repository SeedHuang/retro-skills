import { expand } from '../verify-models.ts'
import { ReviewerModel, AuditorModel, RespondentModel } from '../types/derived.ts'
import { makeHelpers, sections } from './sections.ts'
import { raw, renderBlocks, type Block } from '@seedhuang/retro-skills-utils/markdown'

// ── 类型面：模型 / 共享层 / 段函数三面都取本目录既有签名的入参（不另写第二份）──
/** 展开后的单席模型：与 `makeHelpers` 的入参同形 */
type ModelView = Parameters<typeof makeHelpers>[0]
/** 单席模型视图 + 本文件另读的 `modelType`（数据侧是类型名字符串，缺省不写） */
type TypedModelView = ModelView & { modelType?: string }
/** 共享层（`_shared.json`）：与 `makeHelpers` 的第二入参同形 */
type SharedView = Parameters<typeof makeHelpers>[1]
/** 段函数：`sections` 的任一成员（已迁 Block[] 的段与未迁的 raw 行共用这一面） */
type SectionFn = (typeof sections)[keyof typeof sections]

const CLASSES = [ReviewerModel, AuditorModel, RespondentModel]

// 段的出现顺序；空段由 section 自己返回 [] 跳过
export const TYPE_SECTIONS = {
  ReviewerModel: ['frontmatter', 'duty', 'must', 'never', 'conflict', 'checklist', 'outputFormat', 'outputs', 'permissions', 'ban', 'escalation', 'boundary'],
  AuditorModel: ['frontmatter', 'duty', 'must', 'never', 'conflict', 'checklist', 'outputFormat', 'outputs', 'permissions', 'ban', 'escalation', 'boundary'],
  RespondentModel: ['frontmatter', 'duty', 'must', 'never', 'conflict', 'checklist', 'outputFormat', 'outputs', 'permissions', 'ban', 'escalation', 'boundary'],
}

// 索引视图：键在数据侧是类型名字面量，运行期按模型声明的类型名（字符串）取用
const SECTION_ORDER: Record<string, string[]> = TYPE_SECTIONS
// 段函数表同理：键是段名字符串（先例见 components/renderBoundary.ts 的 SEAT_TABLE）
const SECTION_TABLE: Record<string, SectionFn> = sections

const TYPE_NAMES = new Set(CLASSES.map((C) => C.typeName))

export function typeOf(m: TypedModelView) {
  if (m.modelType) return TYPE_NAMES.has(m.modelType) ? m.modelType : null
  const hit = CLASSES.filter((C) => C.matches(m))
  return hit.length === 1 ? hit[0].typeName : null
}

// 已迁到 Block[] 的段；未迁的段整体走 raw 垫片
export const BLOCK_SECTIONS = new Set(['frontmatter', 'duty', 'must', 'never'])

export function renderModel(ownPath: string, shared: SharedView) {
  // 展开结果 + 共享层合并后即单席模型视图：`expand` 的静态类型不含完整段面，故按记录视图过渡
  const merged: Record<string, unknown> = { ...shared, ...expand(ownPath) }
  const M = merged as TypedModelView
  const h = makeHelpers(M, shared)
  const t = typeOf(M)
  // 显式写了非法类型时不得静默兜底：与 verify 的 TYPE_UNKNOWN 保持一致
  if (!t && M.modelType) throw new Error('MODELTYPE_UNKNOWN:' + M.modelType)
  const type = t || 'RespondentModel'
  const blocks: Block[] = []
  for (const k of SECTION_ORDER[type]) {
    const out = SECTION_TABLE[k](M, shared, h)
    if (BLOCK_SECTIONS.has(k)) blocks.push(...(out as Block[]))
    else blocks.push(raw(out))
  }
  const text = renderBlocks(blocks)
  return { type, text, lines: text.split('\n').length }
}
