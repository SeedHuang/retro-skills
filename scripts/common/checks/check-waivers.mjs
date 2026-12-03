// 豁免登记检查（spec §3.2 / §5 / §6.4）：`data/docgen/registry/waivers.json`。
// 判据：六字段齐（id、rule、file、reason、owner、expiresAt）；过期即红（spec §5「豁免必须带 reason、owner、期限；过期即红」）。
// 孤儿：给了 `--findings` 时，豁免 `(code,file)` 必须在**过滤前**原始 finding 全集里，否则 `WAIVER_ORPHAN`。
// applyWaivers 只让「三要素齐且未过期」的条目生效：过期/缺件的豁免不得吞掉 finding。
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { REPO } from '../lib/repo-root.mjs'

/** 豁免登记路径（相对仓库根） */
export const WAIVERS_PATH = 'data/docgen/registry/waivers.json'

/** 生效三要素：三缺一或过期都不生效 */
const LIVE_FIELDS = ['owner', 'reason', 'expiresAt']

/** 登记完整性六字段（spec §3.2） */
const ALL_FIELDS = ['id', 'rule', 'file', 'reason', 'owner', 'expiresAt']

const filled = (v) => typeof v === 'string' && v.trim() !== ''

/** 日期是否已过（只比到天；非法日期视为缺失） */
function expired(expiresAt) {
  if (!filled(expiresAt)) return false
  const t = Date.parse(expiresAt)
  if (Number.isNaN(t)) return false
  return t < Date.now()
}

/**
 * 登记侧核对：返回 `WAIVER_INCOMPLETE:<id>` / `WAIVER_EXPIRED:<id>`（不读文件系统）。
 * 空清单 → []（豁免本来就是例外通道，没有条目是常态）。
 */
export function scanWaivers(waivers) {
  const out = []
  for (const [i, w] of (Array.isArray(waivers) ? waivers : []).entries()) {
    const id = filled(w?.id) ? w.id : '#' + i
    const missing = ALL_FIELDS.filter((k) => !filled(w?.[k]))
    if (!filled(w?.expiresAt) || Number.isNaN(Date.parse(w?.expiresAt ?? ''))) missing.push('expiresAt')
    if (missing.length > 0) out.push(`WAIVER_INCOMPLETE:${id}（缺 ${[...new Set(missing)].join('、')}）`)
    if (filled(w?.id) && !isFullFinding(w.id)) out.push(`WAIVER_INVALID_ID:${id}（须写完整 finding「CODE:detail」，不许用裸码前缀整类豁免）`)
    if (expired(w?.expiresAt)) out.push(`WAIVER_EXPIRED:${id}（${w.expiresAt}）`)
  }
  return out
}

/**
 * 读本轮 finding 清单（JSONL）：丢掉「存活行」（`code:null` 的占位行）。
 * 清单是 `check-all` 在开跑时删、各门按序追加的**过滤前**原始 finding（spec §6.4）。
 */
export function readFindings(file) {
  const rows = readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim() !== '')
  return rows.map((l) => JSON.parse(l)).filter((r) => r && r.code)
}

/**
 * 孤儿豁免（spec §6.4 / Q-3）：`(id,file)` 在过滤前的原始 finding 全集里找不到 → `WAIVER_ORPHAN:<id>`。
 * 集合取「过滤前」不是「过滤后」：被豁免吞掉的 finding 依然是存在过的问题（TC-033 的判别点）。
 */
export function scanOrphans(waivers, findings) {
  const have = new Set((findings ?? []).map((f) => `${String(f.code)}|${normPath(f.file)}`))
  const out = []
  for (const w of Array.isArray(waivers) ? waivers : []) {
    if (!isFullFinding(w?.id)) continue
    if (!have.has(`${w.id}|${normPath(w.file)}`)) out.push(`WAIVER_ORPHAN:${w.id}`)
  }
  return out
}

/** 生效判定：三要素齐且未过期 */
const live = (w) => LIVE_FIELDS.every((k) => filled(w?.[k])) && !Number.isNaN(Date.parse(w.expiresAt)) && !expired(w.expiresAt)

/**
 * 合法豁免 id：必须是完整 finding（`CODE:detail`）。
 * 裸码前缀（如 `UNKNOWN_NODE`）会整类吞掉同类 finding，登记即判红且不生效（残余风险 R1 收口，2026-12-01）。
 */
const FULL_FINDING_RE = /^[A-Z][A-Z0-9_]*:\S/
const isFullFinding = (id) => typeof id === 'string' && FULL_FINDING_RE.test(id)

/** 路径归一：统一 `/` 分隔、去首尾空白；缺值返回空串（空串不参与匹配 → 失败关，不误吞） */
const normPath = (p) => (typeof p === 'string' ? p.trim().replace(/\\/g, '/').replace(/^\.\//, '') : '')

/**
 * 过滤 finding：命中的生效豁免被移除。
 * 命中需同时满足三件：`id` 相等或以 `<id>:` 开头、`file` 与当前模型文件一致、条目有效（未过期）。
 * - `id` 必须是完整 finding（`CODE:detail`），裸码前缀不生效；
 * - `file` 参与匹配：同一条 finding 出现在别的文件里不会被这条豁免吞掉（2026-12-01 R1 收口，方案 A）。
 */
export function applyWaivers(findings, waivers, { file } = {}) {
  const key = normPath(file)
  const ids = (Array.isArray(waivers) ? waivers : [])
    .filter((w) => live(w) && isFullFinding(w.id) && key !== '' && normPath(w.file) === key)
    .map((w) => w.id)
  return findings.filter((f) => !ids.some((id) => f === id || String(f).startsWith(`${id}:`)))
}

/** 读登记文件：顶层可为数组或 `{ waivers: [] }`；缺文件返回 null（由 main 判红） */
export function loadWaivers(root = REPO) {
  const p = join(root, WAIVERS_PATH)
  if (!existsSync(p)) return null
  const json = JSON.parse(readFileSync(p, 'utf8'))
  return Array.isArray(json) ? json : (json?.waivers ?? [])
}

/**
 * 参数解析（M0）：`--root <dir>` / `--findings <file>` / `--run <id>`。
 * `--findings` / `--run` 是 P4 `WAIVER_ORPHAN` 的读入位：给了 `--findings` 才做孤儿差集。
 */
export function parseArgs(argv = []) {
  const out = { root: REPO, findings: null, run: null }
  for (let i = 0; i < argv.length; i += 1) {
    const name = argv[i]
    if (!['--root', '--findings', '--run'].includes(name)) continue
    const value = argv[i + 1]
    if (value === undefined || value.startsWith('--')) {
      const e = new Error(`${name} 缺值`)
      e.exitCode = 2
      throw e
    }
    out[name.slice(2)] = value
    i += 1
  }
  return out
}

export function main(argv = process.argv.slice(2)) {
  const { root, findings, run } = parseArgs(argv)
  if (findings !== null && !existsSync(findings)) {
    console.error(`check-waivers fail：--findings 指向的清单不存在（${findings}）；孤儿对账必须读同轮写出的清单`)
    return 1
  }
  const waivers = loadWaivers(root)
  if (waivers === null) {
    console.error(`check-waivers fail：缺 ${WAIVERS_PATH}（豁免通道必须有登记文件，不许静默缺省）`)
    return 1
  }
  const findingsList = scanWaivers(waivers)
  // 孤儿对账（P4）：只在给了 `--findings` 时做；清单必须是本轮（run 不符即失能，不按绿）
  if (findings !== null) {
    const rows = readFindings(findings)
    if (run !== null && rows.some((r) => String(r.run) !== String(run))) {
      console.error(`check-waivers fail：findings 清单不是本轮（--run ${run}）；陈旧清单不得用于孤儿对账`)
      return 1
    }
    findingsList.push(...scanOrphans(waivers, rows))
  }
  if (findingsList.length > 0) {
    for (const f of findingsList) console.error(f)
    console.error(`check-waivers 未通过：${findingsList.length} 处（${waivers.length} 条豁免）`)
    return 1
  }
  console.log(`check-waivers ok（${waivers.length} 条豁免 / 0 过期${findings !== null ? ' / 孤儿 0' : ''}）`)
  return 0
}

if (isMainModule(import.meta.url)) {
  try {
    process.exitCode = main()
  } catch (e) {
    console.error(String(e.message ?? e))
    process.exitCode = e.exitCode ?? 1
  }
}
