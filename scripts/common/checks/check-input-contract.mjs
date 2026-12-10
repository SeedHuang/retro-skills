// 入参契约枚举门（spec §6.2）：report 模式，**不注册 `check-all`**（P4 才转阻断）。
// 三类取值点：rule `field` / agent `of` / testcase `input`；每个点必须解析到「来源声明 + 字段 + 类型」，
// 解析不到即 `INPUT_CONTRACT_UNRESOLVED:<point>:<path>`。
//
// 用法：`node scripts/common/checks/check-input-contract.mjs [--root <dir>]`
// 首行：`input-contract rule <n> / agent <n> / testcase <n> / points <n> / unresolved <n>`
// 产物：`<root>/output/registry/input-contract.json`（三键 points / unresolved / rows）
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { DOMAIN_TO_ACCEPTS, OPERATORS, acceptsOf } from '../../../src/docgen/models/shared/operators.ts'
import { REPO } from '../lib/repo-root.mjs'

export const CONTRACT_OUT = 'output/registry/input-contract.json'
export const RULES_DIR = 'data/docgen/models/rules/jsons'
export const AGENTS_DIR = 'data/docgen/models/agents/jsons'
const AGENT_SNAPSHOT = '_baseline.json'
const SHARED_NAME = '_shared.json'

const toPosix = (p) => String(p).split(sep).join('/')
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))

/** 递归列文件（返回绝对路径） */
function walkFiles(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walkFiles(join(dir, e.name)) : [join(dir, e.name)]))
}

/** 深度优先收集所有名为 key 的键值（含数组下标路径，供错误定位） */
function collectKey(node, key, path = '$', out = []) {
  if (Array.isArray(node)) {
    node.forEach((v, i) => collectKey(v, key, `${path}[${i}]`, out))
    return out
  }
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === key) out.push({ value: v, path: `${path}.${k}` })
      collectKey(v, key, `${path}.${k}`, out)
    }
  }
  return out
}

/** 收集 `op` 与 `field` 同现的条件节点（rule 叶子）：供 `inputSchema` ↔ 算子 `accepts` 相容性核对 */
function keyedOps(node, path = '$', out = []) {
  if (Array.isArray(node)) {
    node.forEach((v, i) => keyedOps(v, `${path}[${i}]`, out))
    return out
  }
  if (node && typeof node === 'object') {
    if (typeof node.op === 'string' && typeof node.field === 'string') out.push({ op: node.op, field: node.field, path })
    for (const [k, v] of Object.entries(node)) keyedOps(v, `${path}.${k}`, out)
  }
  return out
}

/** 形态词表（与 `AcceptForm` 同源：`DOMAIN_TO_ACCEPTS` 的并集，不另抄一份） */
const ACCEPT_FORMS = new Set(Object.values(DOMAIN_TO_ACCEPTS).flat())

/** 代理记录解析：`extends: _shared.json` 时合并共享记录，模型自有记录优先 */
export function agentRecords(model, shared) {
  const base = model?.extends === SHARED_NAME ? (shared?.records ?? {}) : {}
  return { ...base, ...(model?.records ?? {}) }
}

/** 记录内字段存在性：`shape` 为数组（元素含 id）或对象；返回该字段项（缺则 null） */
function recordField(record, field) {
  const shape = record?.shape
  if (Array.isArray(shape)) return shape.find((s) => s?.id === field) ?? null
  if (shape && typeof shape === 'object') return field in shape ? shape[field] : null
  return null
}

/**
 * 枚举 + 解析（纯读取，不写盘）。
 * @returns {{points:number, unresolved:number, rows:Array<{point:string,source:string,declaredType:string|null}>, findings:string[], nums:{rule:number,agent:number,testcase:number,ruleFiles:number,agentFiles:number,agentSnapshot:number,testcaseFiles:number}}}
 */
export function scanInputContract(root = REPO) {
  const rows = []
  const findings = []
  const nums = { rule: 0, agent: 0, testcase: 0, ruleFiles: 0, agentFiles: 0, agentSnapshot: 0, testcaseFiles: 0 }

  // 1) rule `"field":` → 声明源 = 该 rule 的 `inputSchema`
  const ruleFiles = walkFiles(join(root, RULES_DIR)).filter((f) => f.endsWith(`${sep}index.json`))
  const ruleModels = new Map()
  for (const f of ruleFiles) {
    const model = readJson(f)
    if (model?.id) ruleModels.set(model.id, model)
    const hits = collectKey(model, 'field')
    if (hits.length > 0) nums.ruleFiles += 1
    const rel = toPosix(relative(root, f))
    const schema = model?.inputSchema ?? null
    for (const h of hits) {
      nums.rule += 1
      const declared = schema && typeof h.value === 'string' && h.value in schema ? schema[h.value] : null
      rows.push({ point: 'rule', source: `${rel}#field`, declaredType: declared })
      if (declared === null) findings.push(`INPUT_CONTRACT_UNRESOLVED:rule:${rel}#field（${h.path}=${JSON.stringify(h.value)}）`)
    }
    if (schema && typeof schema === 'object') {
      // 1b) `inputSchema` 自身也是声明面：值必须落在形态词表里（写错一个词全绿 = 空声明）
      for (const [field, form] of Object.entries(schema)) {
        if (ACCEPT_FORMS.has(form)) continue
        findings.push(`INPUT_CONTRACT_UNRESOLVED:rule:${rel}#inputSchema（${field}=${JSON.stringify(form)} 不在形态词表 ${[...ACCEPT_FORMS].join(' / ')}）`)
      }
      // 1c) 声明与消费算子必须相容：`inputSchema` 说 string、算子只收 number，两份声明已经漂移
      for (const hit of keyedOps(model)) {
        const form = schema[hit.field]
        const accepts = acceptsOf(OPERATORS[hit.op] ?? {})
        if (typeof form !== 'string' || accepts.length === 0 || accepts.includes(form)) continue
        findings.push(`INPUT_CONTRACT_UNRESOLVED:rule:${rel}#inputSchema（${hit.path}：${hit.field} 声明 ${form}，算子 ${hit.op} 只接受 ${accepts.join(' / ')}）`)
      }
    }
  }

  // 2) agent `"of":` → 声明源 = `records.<id>.shape`（`_baseline.json` 快照单列、不计入）
  const agentFiles = walkFiles(join(root, AGENTS_DIR))
    .filter((f) => f.endsWith('.json'))
    .sort()
  const sharedPath = join(root, AGENTS_DIR, SHARED_NAME)
  const shared = existsSync(sharedPath) ? readJson(sharedPath) : {}
  for (const f of agentFiles) {
    const isSnapshot = f.endsWith(`${sep}${AGENT_SNAPSHOT}`)
    const hits = collectKey(readJson(f), 'of').filter((h) => typeof h.value === 'string')
    if (hits.length === 0) continue
    const rel = toPosix(relative(root, f))
    if (isSnapshot) {
      nums.agentSnapshot += hits.length
      continue
    }
    nums.agentFiles += 1
    const model = readJson(f)
    const records = agentRecords(model, shared)
    for (const h of hits) {
      nums.agent += 1
      const parts = String(h.value).split('.')
      const rec = parts[0] === 'record' ? records[parts[1]] : null
      let declared = null
      let ok = Boolean(rec)
      if (ok && parts.length === 3) {
        const item = recordField(rec, parts[2])
        ok = Boolean(item)
        // 类型源 = 消费算子的 `accepts`（M2 起可用）；记录内 `type` 是业务断言，不冒充类型
        declared = null
      }
      rows.push({ point: 'agent', source: `${rel}#of`, declaredType: declared })
      if (!ok) findings.push(`INPUT_CONTRACT_UNRESOLVED:agent:${rel}#of（${h.path}=${JSON.stringify(h.value)}）`)
    }
  }

  // 3) testcase `input` → 声明源 = 所指向 rule 的 `inputSchema`（不另建第二份）
  // 只收 rule 侧 testcase（`rules/jsons/**/testcase.json`）；skill 用例（`models/skills/*.testcase.json`）
  // 不在本契约覆盖内——skill 尚未模型化，没有可声明的类型载体（2026-12-03 裁决，分母 54/6 → 39/5）
  const tcFiles = walkFiles(join(root, RULES_DIR)).filter((f) => f.endsWith(`${sep}testcase.json`))
  for (const f of tcFiles) {
    const tc = readJson(f)
    const rel = toPosix(relative(root, f))
    nums.testcaseFiles += 1
    if (tc && typeof tc === 'object' && 'inputSchema' in tc) {
      findings.push(`INPUT_CONTRACT_UNRESOLVED:testcase:${rel}#input（duplicate-schema：testcase 不得自建 inputSchema）`)
    }
    const ruleModel = ruleModels.get(tc?.rule)
    const schema = ruleModel?.inputSchema ?? null
    for (const [i, c] of (tc?.cases ?? []).entries()) {
      nums.testcase += 1
      const keys = Object.keys(c?.input ?? {})
      const missing = schema === null ? keys : keys.filter((k) => !(k in schema))
      const ok = schema !== null && missing.length === 0
      rows.push({ point: 'testcase', source: `${rel}#input`, declaredType: ok ? 'record' : null })
      if (!ok) {
        const why = schema === null ? `所指向 rule（${tc?.rule ?? '-'}）无 inputSchema` : `键未声明=${missing.join('、')}`
        findings.push(`INPUT_CONTRACT_UNRESOLVED:testcase:${rel}#input（cases[${i}]：${why}）`)
      }
    }
  }

  const points = nums.rule + nums.agent + nums.testcase
  return { points, unresolved: findings.length, rows, findings, nums }
}

/**
 * `accepts` 与 `domain` 的声明面核对（spec §6.1）：分母 = L1（`judge`/`judge`/非 compose）。
 * 缺声明归 `INPUT_CONTRACT_UNRESOLVED:operator:<id>`（U-5-6）；形态不在 `DOMAIN_TO_ACCEPTS[domain]` 内归
 * `ACCEPTS_DOMAIN_MISMATCH:<id>`。
 */
export function scanAccepts(ops = OPERATORS) {
  const l1 = Object.entries(ops).filter(([, o]) => o?.kind === 'judge' && o?.group === 'judge' && !o?.compose)
  const missing = []
  const mismatches = []
  for (const [id, o] of l1) {
    const forms = acceptsOf(o)
    if (forms.length === 0) {
      missing.push(id)
      continue
    }
    const allowed = DOMAIN_TO_ACCEPTS[o.domain] ?? []
    if (!forms.every((f) => allowed.includes(f))) mismatches.push(`${id}（${forms.join('/')} ∉ ${o.domain}）`)
  }
  return { l1: l1.length, missing, mismatches }
}

function main(argv = process.argv.slice(2)) {
  const ri = argv.indexOf('--root')
  const root = ri >= 0 ? argv[ri + 1] : REPO
  const r = scanInputContract(root)
  const acc = scanAccepts()
  const head = `input-contract rule ${r.nums.rule} / agent ${r.nums.agent} / testcase ${r.nums.testcase} / points ${r.points} / unresolved ${r.unresolved}`
  const p = join(root, CONTRACT_OUT)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, `${JSON.stringify({ points: r.points, unresolved: r.unresolved, rows: r.rows }, null, 2)}\n`)

  if (r.points === 0) {
    console.error(`check-input-contract 判据失能：枚举点为 0（root=${root}）`)
    return 1
  }
  console.log(head)
  console.log(`文件数 rule ${r.nums.ruleFiles} / agent ${r.nums.agentFiles} / testcase ${r.nums.testcaseFiles}；agent 快照单列 ${r.nums.agentSnapshot}（不计入 points）`)
  console.log(`accepts L1 ${acc.l1} / missing ${acc.missing.length} / domain-mismatch ${acc.mismatches.length}`)
  for (const id of acc.missing) console.error(`INPUT_CONTRACT_UNRESOLVED:operator:${id}（缺 accepts 声明）`)
  for (const m of acc.mismatches) console.error(`ACCEPTS_DOMAIN_MISMATCH:${m}`)
  for (const f of r.findings) console.error(f)
  // 判据恒按 `unresolved > 0` 判红（PRD §4.1）；定稿前出口只核读数，不要求门绿
  return r.unresolved > 0 || acc.missing.length > 0 || acc.mismatches.length > 0 ? 1 : 0
}

if (isMainModule(import.meta.url)) {
  try {
    process.exitCode = main()
  } catch (e) {
    console.error(String(e.message ?? e))
    process.exitCode = e.exitCode ?? 1
  }
}
