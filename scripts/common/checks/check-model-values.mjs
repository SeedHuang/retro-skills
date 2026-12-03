// 值形态检查（spec §5「值里有整句」→ PROSE_VALUE）：只认形态，不按键名放行。
// 判据：字符串叶子含句末标点（。！？）且含谓语/情态词 → 整句。
// 单独一个句号（如「停手。」）不判：那是短语，不是把判据复述成句。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { basename, join, relative } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { appendFindings, parseRun } from '../lib/findings-log.mjs'
import { loadDefinitions, validateDefinitions } from '../../../src/docgen/models/shared/definitions.ts'
import { isProseSentence } from '../../../src/docgen/models/shared/prose.ts'
import { kind as ruleKind } from '../../../src/docgen/models/rules/kind.ts'
import { kind as agentKind } from '../../../src/docgen/models/agents/kind.ts'
import { assertKnownModel } from '../../../src/docgen/registry/model-check.ts'
import { publishedIds } from '../../../src/docgen/infra/artifacts.ts'
import { reconcile } from '../tools/output-reconcile.mjs'
import { loadWaivers, applyWaivers } from './check-waivers.mjs'
import { REPO } from '../lib/repo-root.mjs'

// 整句判据的唯一实现在 `shared/prose.ts`（脚本与校验层不各写一套检测器）

/** 单值扫描：返回全部 `PROSE_VALUE:<path>`（不读文件系统） */
export function scanValue(value, path = '$') {
  const out = []
  walk(value, path, out)
  return out
}

function walk(v, p, out) {
  if (typeof v === 'string') {
    if (isProseSentence(v)) out.push(`PROSE_VALUE:${p}`)
    return
  }
  if (Array.isArray(v)) {
    v.forEach((x, i) => walk(x, `${p}[${i}]`, out))
    return
  }
  if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) {
      // pattern 是正则字面量（可含句末标点字符），不是散文
      if (k === 'pattern') continue
      walk(x, `${p}.${k}`, out)
    }
  }
}

const MODEL_ROOTS = ['data/docgen/models/rules/jsons', 'data/docgen/models/agents/jsons']

/** 模型根 → kind 声明：未知类型/节点/布局的核对要用它 */
const MODEL_KINDS = { 'data/docgen/models/rules/jsons': ruleKind, 'data/docgen/models/agents/jsons': agentKind }

/**
 * 模型 finding：`{ file, text }`。
 * - `file`：仓库相对路径（`data/docgen/models/.../index.json`），供豁免按文件匹配；
 * - `text`：仍是 `<CODE>:<path>`，报错行与豁免 `id` 都用它。
 */
export function scanModels(root = REPO) {
  const findings = []
  let scanned = 0
  for (const rel of MODEL_ROOTS) {
    const dir = join(root, rel)
    if (!existsSync(dir)) continue
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory()) continue
      const file = join(dir, e.name, 'index.json')
      if (!existsSync(file)) continue
      scanned += 1
      const model = JSON.parse(readFileSync(file, 'utf8'))
      const where = relative(root, file).replace(/\\/g, '/')
      for (const f of scanValue(model, `$${e.name}`)) findings.push({ file: where, text: f })
      for (const f of assertKnownModel(MODEL_KINDS[rel], model)) findings.push({ file: where, text: f })
    }
  }
  return { findings, scanned }
}

/** 产物差集（spec §5 模型与产物不一致）：注册模型清单 vs 盘上产物，双向比对 */
export function scanOutputs(root = REPO) {
  const findings = []
  let scanned = 0
  for (const k of [ruleKind, agentKind]) {
    const ids = publishedIds(k)
    const dir = join(root, k.artifacts.dir)
    const files = existsSync(dir)
      ? readdirSync(dir).filter((n) => n.endsWith(k.artifacts.ext)).map((n) => basename(n, k.artifacts.ext))
      : []
    scanned += files.length
    findings.push(...reconcile(ids, files))
  }
  return { findings, scanned }
}

/** 被引用的定义 id：扫 rule 模型里 `assert[*].gloss[*].ref`（gloss 也可用 `id` 形式） */
export function collectDefinitionRefs(root = REPO) {
  const refs = []
  for (const rel of MODEL_ROOTS) {
    const dir = join(root, rel)
    if (!existsSync(dir)) continue
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory()) continue
      const file = join(dir, e.name, 'index.json')
      if (!existsSync(file)) continue
      const model = JSON.parse(readFileSync(file, 'utf8'))
      for (const a of Array.isArray(model.assert) ? model.assert : []) {
        for (const g of Array.isArray(a?.gloss) ? a.gloss : []) {
          if (typeof g?.ref === 'string' && g.ref.trim() !== '') refs.push(g.ref)
        }
      }
    }
  }
  return refs
}

function main(argv = process.argv.slice(2)) {
  const r = scanModels(REPO)
  if (r.scanned === 0) {
    console.error('check-model-values 扫描 0 个模型（判据失能）')
    return 1
  }

  // 定义四条门（spec §5）：悬空 / 孤儿 / 重复 / 过期。数据为空时自然全过，不误报。
  const { defs, fingerprints } = loadDefinitions(REPO)
  const defFindings = validateDefinitions(defs, collectDefinitionRefs(REPO), fingerprints)

  // 产物差集（spec §5）：注册模型与盘上产物不一致即红
  const out = scanOutputs(REPO)

  // 豁免（spec §5）：按「文件 + 完整 finding」匹配——模型 finding 带 file，定义 / 产物 finding 无文件身份故不可豁免；
  // 过期条目由 check-waivers 负责报红
  const waivers = loadWaivers(REPO) ?? []
  const modelKept = r.findings.filter(({ file, text }) => applyWaivers([text], waivers, { file }).length > 0)
  const waived = r.findings.length - modelKept.length
  const all = [...modelKept.map((f) => `${f.file}: ${f.text}`), ...defFindings, ...out.findings]

  // findings.jsonl 写方（spec §9.1 / §6.4）：清单记**过滤前**原始 finding 全集（被豁免吞掉的也算存在过的问题），
  // 且 `code` 写完整 finding 文本——与 `waivers.json` 的 `CODE:detail` 口径一致，截成裸码前缀会让孤儿对账永远对不上。
  // 定义 / 产物侧 finding 无文件身份，记 `file: null`（不可豁免）。
  appendFindings(REPO, {
    gate: 'check-model-values',
    run: parseRun(argv),
    findings: [
      ...r.findings.map((f) => ({ code: f.text, file: f.file })),
      ...[...defFindings, ...out.findings].map((t) => ({ code: String(t), file: null })),
    ],
  })

  if (all.length > 0) {
    for (const f of all) console.error(f)
    console.error(`check-model-values 未通过：${all.length} 处（值形态与未知项 ${modelKept.length} / 定义门 ${defFindings.length} / 产物差集 ${out.findings.length} / 已豁免 ${waived}）`)
    return 1
  }
  console.log(`check-model-values ok（${r.scanned} 个模型 / 定义 ${defs.length} 条 / 产物 ${out.scanned} 件）`)
  return 0
}

if (isMainModule(import.meta.url)) {
  process.exitCode = main()
}
