// agent kind 契约声明（spec §3.1）：数据、类型、段、基线、产物与入口全部由此驱动 infra。
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ReviewerModel, AuditorModel, RespondentModel } from './types/derived.mjs'
import { makeHelpers, sections as rawSections } from './render/sections.mjs'
import { TYPE_SECTIONS, BLOCK_SECTIONS } from './render/index.mjs'
import { expandOwn } from './verify/expand.mjs'
import { checks } from './verify/checks.mjs'
import { loadShared, readJson } from '../../infra/load.mjs'
import { raw } from '@seedhuang/retro-skills-utils/markdown'

const dir = dirname(fileURLToPath(import.meta.url))

// 段适配：已迁 Block[] 的段原样返回；未迁的段仍产行数组，这里包成 raw 块
const sections = {}
for (const [name, fn] of Object.entries(rawSections)) {
  sections[name] = BLOCK_SECTIONS.has(name) ? fn : (M, share, h) => [raw(fn(M, share, h))]
}

function layout(type) {
  if (!TYPE_SECTIONS[type]) {
    const e = new Error(`MissingComponentData: ${type}`)
    e.code = 'MissingComponentData'
    e.exitCode = 2
    throw e
  }
  return TYPE_SECTIONS[type]
}

// 类型特征沿用三类的 matches；结构校验体在 checks/领域侧，旧 verify 从未在此处跑 validate，
// 本轮不把历史模型的潜在结构项变成新门禁（A1 要求 18 席逐字节不变）。
const types = [ReviewerModel, AuditorModel, RespondentModel].map((C) => ({
  typeName: C.typeName,
  matches: (M) => C.matches(M),
}))

export const kind = {
  name: 'agent',
  dir,
  repoRoot: resolve(dir, '../../../..'),
  // 代码在 src/、模型数据在 data/docgen/（B2b-2）
  dataDir: '../../../../data/docgen/models/agents/jsons',
  shared: '_shared.json',
  // 渲染视图 = shared 顶层键 + 本席展开（与旧 render 的 { ...shared, ...expand(own) } 同形）
  expand: (own, share) => ({ ...share, ...expandOwn(own, share) }),
  types,
  checks: [checks],
  sections,
  layout,
  makeHelpers,
  baseline: {
    fields: ['must', 'never', 'predicates', 'records'],
    // 基线文件 = 本席展开（不含 shared 顶层键），与旧 update-baseline 逐字节同形
    snapshot: ({ kind: k, modelPath }) => expandOwn(readJson(modelPath), loadShared(k)),
  },
  artifacts: { dir: 'output/agents', ext: '.md', register: null },
  entry: { prefer: 'nested', fallback: 'flat' },
}
