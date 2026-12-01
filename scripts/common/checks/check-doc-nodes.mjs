// 结构化门（spec §7.4 / §8.1）：形态 / 登记 / 参数 / 裸串 / 覆盖 / 双源 / 正交。
// 只读模型与算子表，不写盘；每个计数键都是实际统计值，扫描 0 个模型按判据失能报错。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { walk } from '../../../src/docgen/models/shared/walk.ts'
import { OPERATORS, assertOrthogonal, assertObsOnlyJudge } from '../../../src/docgen/models/shared/operators.ts'
import { sharedTable, pilotCtxOf } from '../../../src/docgen/infra/render.ts'
import { loadCases } from '../../../src/docgen/models/shared/operator-cases.ts'
import { assertKnownOps } from '../../../src/docgen/models/agents/verify/operators.ts'
import { SEATS } from '../../../src/docgen/builders/agents/policy/definitions/seats.ts'
import { loadWaivers, applyWaivers } from './check-waivers.mjs'
import { REPO } from '../lib/repo-root.mjs'

const TABLES = ['vocab', 'actions', 'schedules', 'objectKinds', 'perspectives']

/** 模型的实体/词表上下文：ref 与 term 校验都靠它（缺了会把合法 ref 判红） */
export function refsOf(model, shared, paramMode = 'legacy') {
  const paths = new Set()
  // `seat.*` 也属模型字段路径（frontmatter 段的 `fieldValue` 用 `seat.id` 这类路径）
  for (const k of Object.keys(model.seat ?? {})) paths.add(`seat.${k}`)
  for (const k of Object.keys((model.seat?.triggers ?? [])[0] ?? {})) paths.add(`trigger.${k}`)
  const sharedIdx = new Map()
  const vocab = new Set()
  for (const t of TABLES) {
    for (const k of Object.keys(shared[t] ?? {})) { sharedIdx.set(`${t}.${k}`, true); vocab.add(k) }
  }
  // `shared.vocab` 的子表（moment / repeat / sectionTitles…）的键也是合法词表 id（`term` 用）
  for (const table of Object.values(shared.vocab ?? {})) {
    for (const k of Object.keys(table ?? {})) vocab.add(k)
  }
  return {
    paths,
    seat: new Set(Object.keys(SEATS)),
    trigger: new Set((model.seat?.triggers ?? []).map((t) => t.id).filter(Boolean)),
    duty: new Set(Object.keys(model.duty ?? {})),
    record: new Set(Object.keys(model.records ?? {})),
    shared: sharedIdx,
    vocabSet: vocab,
    paramMode,
  }
}

export function scanDocNodes(model, shared = {}, paramMode = 'legacy') {
  const out = []
  // v1 分支已删（P4 收口）：席模型必须显式 `schemaVersion: 2`，缺省按 1 报（与渲染侧同口径）
  const ver = model.schemaVersion ?? (model.seat ? 1 : undefined)
  if (ver !== undefined && ver !== 2) out.push(`UNKNOWN_VERSION:${ver}`)
  const desc = model.seat?.description
  const isDual = !!desc && typeof desc === 'object' && Array.isArray(desc.parts) && ('layout' in desc || 'children' in desc)
  if (isDual) out.push('DUAL_SOURCE:seat.description')
  if (model.schemaVersion === 2) {
    if (!desc || Array.isArray(desc) || !desc.layout) out.push('UNKNOWN_NODE:seat.description')
    else {
      out.push(...walk([desc], {
        knownOp: (id) => !!OPERATORS[id],
        opSchema: (id) => OPERATORS[id]?.args,
        renderCtx: pilotCtxOf(model, shared),
        vocab: (t, k) => sharedTable(shared, t)[k] ?? k,
        refs: refsOf(model, shared, paramMode),
      }).findings)
    }
  }
  // P4 段节点树：每个段树各自走一次 walk（存在性分流，与渲染侧同一套 ctx）
  for (const [, tree] of Object.entries(model.sections ?? {})) {
    out.push(...walk([tree], {
      knownOp: (id) => !!OPERATORS[id],
      opSchema: (id) => OPERATORS[id]?.args,
      renderCtx: pilotCtxOf(model, shared),
      vocab: (t, k) => sharedTable(shared, t)[k] ?? k,
      refs: refsOf(model, shared, paramMode),
    }).findings)
  }
  out.push(...assertKnownOps(model, { strictCoverage: true }))
  out.push(...assertObsOnlyJudge(model))
  out.push(...assertOrthogonal(OPERATORS, loadCases(REPO)))
  // P2-N9 已处置（2026-12-01）：门侧 walk 的 vocab 改调 render 侧同一函数 `sharedTable`，
  // 与渲染期的取表口径（`vocab.repeat/moment`、`timing.scenes` 的子表定位）保持同一份实现。
  return out
}

const KEYS = ['PROSE_VALUE', 'UNKNOWN_LAYOUT', 'UNKNOWN_NODE', 'UNKNOWN_OPERATOR', 'BAD_ARG', 'DUAL_SOURCE', 'OP_DUPLICATE', 'UNKNOWN_VERSION', 'BAD_OP_NODE', 'DEPTH_EXCEEDED']

export function summarize(models, only = null) {
  if (models.length === 0) throw new Error('check-doc-nodes 扫描 0 个模型（判据失能）')
  const all = models.flatMap((m) => m.findings)
  const n = (k) => all.filter((f) => f.startsWith(`${k}:`)).length
  const counts = `NODE_TEXT_LEAK=${n('PROSE_VALUE')} UNKNOWN_LAYOUT=${n('UNKNOWN_LAYOUT')} UNKNOWN_NODE=${n('UNKNOWN_NODE')} `
    + `UNKNOWN_OPERATOR=${n('UNKNOWN_OPERATOR')} BAD_ARG=${n('BAD_ARG')} DUAL_SOURCE=${n('DUAL_SOURCE')} OP_DUPLICATE=${n('OP_DUPLICATE')} `
    + `UNKNOWN_VERSION=${n('UNKNOWN_VERSION')} BAD_OP_NODE=${n('BAD_OP_NODE')} DEPTH_EXCEEDED=${n('DEPTH_EXCEEDED')}`
  const head = only ? `1 个模型 / model=${only}` : `${models.length} 个模型 /`
  return `check-doc-nodes ok（${head} ${counts}）`
}

/** 模型枚举：agent + rule 两侧（与 spec §10「23 个模型」一致）；`file` 是仓库相对路径，供豁免按文件匹配 */
function modelsOf(root) {
  const out = []
  for (const rel of ['data/docgen/models/agents/jsons', 'data/docgen/models/rules/jsons']) {
    const dir = join(root, rel)
    if (!existsSync(dir)) continue
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory()) continue
      const p = join(dir, e.name, 'index.json')
      if (existsSync(p)) out.push({ id: e.name, file: `${rel}/${e.name}/index.json`, model: JSON.parse(readFileSync(p, 'utf8')) })
    }
  }
  return out
}

const sharedOf = (root) =>
  JSON.parse(readFileSync(join(root, 'data', 'docgen', 'models', 'agents', 'jsons', '_shared.json'), 'utf8'))

/**
 * 参数模式（spec §5.1）：`data/docgen/schema/doc-node.json` 的 `paramMode` 必须存在且为 legacy / strict。
 * 文件缺失、字段缺失、值非法一律红——不允许「字段名拼错就静默走旧模式」。
 */
export function paramModeOf(root) {
  const p = join(root, 'data', 'docgen', 'schema', 'doc-node.json')
  let cfg
  try { cfg = JSON.parse(readFileSync(p, 'utf8')) } catch { throw new Error('BAD_ARG:doc-node.paramMode') }
  const m = cfg?.paramMode
  if (m !== 'legacy' && m !== 'strict') throw new Error('BAD_ARG:doc-node.paramMode')
  return m
}

/** 跑全量或单席；豁免按席生效 */
export function run(root = REPO, only = null) {
  const paramMode = paramModeOf(root)
  const shared = sharedOf(root)
  const waivers = loadWaivers(root) ?? []
  const models = modelsOf(root)
    .filter((m) => !only || m.id === only)
    .map((m) => ({ name: m.id, findings: applyWaivers(scanDocNodes(m.model, shared, paramMode), waivers, { file: m.file }) }))
  return { models, text: summarize(models, only), paramMode }
}

if (isMainModule(import.meta.url)) {
  const argv = process.argv.slice(2)
  const i = argv.indexOf('--model')
  const ri = argv.indexOf('--root')
  // `--root` 供端到端负例（夹具根上注入未登记布局，验 finding → exit 1 这条链路）
  const root = ri >= 0 ? argv[ri + 1] : REPO
  try {
    if (!root) throw new Error('--root 需要一个目录')
    const r = run(root, i >= 0 ? argv[i + 1] : null)
    if (r.models.some((m) => m.findings.length)) {
      for (const m of r.models) for (const f of m.findings) console.error(`${f}（${m.name}）`)
      process.exitCode = 1
    } else console.log(r.text)
  } catch (e) {
    console.error(e.message)
    process.exitCode = 1
  }
}
