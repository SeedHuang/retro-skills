// agent kind 契约声明（spec §3.1）：数据、类型、段、基线、产物与入口全部由此驱动 infra。
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ReviewerModel, AuditorModel, RespondentModel } from './types/derived.ts'
import { makeHelpers } from './render/sections.ts'
import { SECTION_OPS } from './render/section-ops.ts'
import { resolveSkeleton, whenOk } from './render/parse-skeleton.ts'
import type { ModelView, SharedView, Helpers } from './render/section-types.ts'
import { expandOwn } from './verify/expand.ts'
import { checks } from './verify/checks.ts'
import { loadShared, readJson } from '../../infra/load.ts'
import type { Block } from '@seedhuang/retro-skills-utils/markdown'
import type { ValueRecord } from '../shared/operators.ts'

const dir = dirname(fileURLToPath(import.meta.url))

// ── 类型面：段函数表 / 类型表按字符串键取用，其余形状取既有签名的入参（段序与文案一字不动）──
/** 单席模型：与 `expandOwn` 的第一入参同形 */
type SeatModel = Parameters<typeof expandOwn>[0]
/** 共享层：与 `expandOwn` 的第二入参同形 */
type SharedModel = NonNullable<Parameters<typeof expandOwn>[1]>
/** 共享层的读取面：`loadShared` 返回松散 JSON，与展开所需的段面在此接合 */
type SharedJson = ValueRecord
/** 类型类 `matches` 的入参（可选，故去掉 `undefined`） */
type MatchesView = Parameters<typeof ReviewerModel.matches>[0]
/** 段函数的返回面：11 段统一为 `Block[]`（B3 后不再有行数组垫片） */
type SectionReturn = Block[]
/** 段函数的调用面：入参三段固定，返回 `Block[]` 交给装配器 */
type SectionCall = (M: ModelView, shared: SharedView, h: Helpers) => SectionReturn
/** 带码错误：`code` 决定归属，`exitCode` 由本文件给定 */
interface KindError extends Error { code: string; exitCode: number }
/** 基线快照入参：与 `infra/baseline` 组好传下来的上下文对齐（本文件只读这两项） */
interface SnapshotInput { kind: Parameters<typeof loadShared>[0]; modelPath: string }

// 节序唯一来源是骨架 `sections` 数组顺序（spec §3.3 装配规则①）：代码不再持段序。
const SKELETON_CACHE = new Map<string, ReturnType<typeof resolveSkeleton>>()
const skeletonOf = (type: string) => {
  let s = SKELETON_CACHE.get(type)
  if (!s) { s = resolveSkeleton('agent', type); SKELETON_CACHE.set(type, s) }
  return s
}

// 段表：`SECTION_OPS` 的 11 项按骨架 `when` 门控（可选节条件不满足 → 静默返回 []，同装配器「空段跳过」）
const sections: Record<string, SectionCall> = Object.fromEntries(
  Object.entries(SECTION_OPS).map(([id, spec]) => [
    id,
    ((M: ModelView, shared: SharedView, h: Helpers) => {
      const node = skeletonOf(String((M as { modelType?: string }).modelType ?? '')).sections.find((s) => s.id === id)
      return whenOk(node?.when, M as never) ? spec.blocks(M, shared, h) : []
    }) as SectionCall,
  ]),
)

function layout(type: string) {
  return skeletonOf(type).sections.map((x) => x.id)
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
