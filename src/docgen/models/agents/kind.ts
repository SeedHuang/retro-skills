// agent kind 契约声明（spec §3.1）：数据、类型、段、基线、产物与入口全部由此驱动 infra。
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ReviewerModel, AuditorModel, RespondentModel } from './types/derived.ts'
import { makeHelpers, sections as rawSections } from './render/sections.ts'
import { TYPE_SECTIONS, BLOCK_SECTIONS } from './render/index.ts'
import { expandOwn } from './verify/expand.ts'
import { checks } from './verify/checks.ts'
import { loadShared, readJson } from '../../infra/load.ts'
import { raw, type Block } from '@seedhuang/retro-skills-utils/markdown'
import type { ValueRecord } from '../shared/operators.ts'

const dir = dirname(fileURLToPath(import.meta.url))

// ── 类型面：段函数表 / 类型表按字符串键取用，其余形状取既有签名的入参（段序与文案一字不动）──
/** 单席模型：与 `expandOwn` 的第一入参同形 */
type SeatModel = Parameters<typeof expandOwn>[0]
/** 共享层：与 `expandOwn` 的第二入参同形 */
type SharedModel = NonNullable<Parameters<typeof expandOwn>[1]>
/** 共享层的读取面：`loadShared` 返回松散 JSON，与展开所需的段面在此接合 */
type SharedJson = ValueRecord
/** 段函数的模型视图：与 `sections` 的入参同形（取首段签名） */
type ModelView = Parameters<typeof rawSections.frontmatter>[0]
/** 段函数的共享层视图：同上 */
type SharedView = Parameters<typeof rawSections.frontmatter>[1]
/** 渲染辅助：`makeHelpers` 的产出 */
type Helpers = ReturnType<typeof makeHelpers>
/** 类型类 `matches` 的入参（可选，故去掉 `undefined`） */
type MatchesView = Parameters<typeof ReviewerModel.matches>[0]
/** 段函数的返回面：已迁段给 Block[]，未迁段给行数组 */
type SectionReturn = Block[] | string[]
/** 段函数的调用面：入参三段固定，返回交给 `raw` 收（未迁段仍产行数组） */
type SectionCall = (M: ModelView, shared: SharedView, h: Helpers) => SectionReturn
/** 带码错误：`code` 决定归属，`exitCode` 由本文件给定 */
interface KindError extends Error { code: string; exitCode: number }
/** 基线快照入参：与 `infra/baseline` 组好传下来的上下文对齐（本文件只读这两项） */
interface SnapshotInput { kind: Parameters<typeof loadShared>[0]; modelPath: string }

// 索引视图：键在数据侧是类型名字面量，运行期按模型声明的类型名（字符串）取用
const TYPE_TABLE: Record<string, string[]> = TYPE_SECTIONS
/** 段函数表的索引视图：键在数据侧是段名字面量，运行期按段名取用 */
const SECTION_TABLE: Record<string, SectionCall> = rawSections

// 段适配：已迁 Block[] 的段原样返回；未迁的段仍产行数组，这里包成 raw 块
const sections: Record<string, SectionCall> = {}
for (const [name, fn] of Object.entries(SECTION_TABLE)) {
  sections[name] = BLOCK_SECTIONS.has(name) ? fn : (M: ModelView, share: SharedView, h: Helpers) => [raw(fn(M, share, h))]
}

function layout(type: string) {
  if (!TYPE_TABLE[type]) {
    const e = new Error(`MissingComponentData: ${type}`) as KindError
    e.code = 'MissingComponentData'
    e.exitCode = 2
    throw e
  }
  return TYPE_TABLE[type]
}

// 类型特征沿用三类的 matches；结构校验体在 checks/领域侧，旧 verify 从未在此处跑 validate，
// 本轮不把历史模型的潜在结构项变成新门禁（A1 要求 18 席逐字节不变）。
const types = [ReviewerModel, AuditorModel, RespondentModel].map((C) => ({
  typeName: C.typeName,
  matches: (M: MatchesView) => C.matches(M),
}))

export const kind = {
  name: 'agent',
  dir,
  repoRoot: resolve(dir, '../../../..'),
  // 代码在 src/、模型数据在 data/docgen/（B2b-2）
  dataDir: '../../../../data/docgen/models/agents/jsons',
  shared: '_shared.json',
  // 渲染视图 = shared 顶层键 + 本席展开（与旧 render 的 { ...shared, ...expand(own) } 同形）
  expand: (own: object, share: object) => ({ ...share, ...expandOwn(own as SeatModel, share) }),
  types,
  checks: [checks],
  sections,
  layout,
  makeHelpers,
  baseline: {
    fields: ['must', 'never', 'predicates', 'records'],
    // 基线文件 = 本席展开（不含 shared 顶层键），与旧 update-baseline 逐字节同形
    snapshot: ({ kind: k, modelPath }: SnapshotInput) => expandOwn(readJson<SeatModel>(modelPath), loadShared(k) as SharedJson),
  },
  artifacts: { dir: 'output/agents', ext: '.md', register: null },
  entry: { prefer: 'nested', fallback: 'flat' },
}
