import { maybePrintHelp } from '../lib/cli-entry.mjs';
import { SPECS } from '../lib/cli-specs.mjs';
if (maybePrintHelp(SPECS['check-model-prose'], import.meta.url)) process.exit(0);

// 模型里的自由文本防线：说明键一律红；说明字段里出现判据算子词也红。
// 适用 rule / agent / skill 模型（只扫 <kind>/jsons/<id>/index.json）。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { REPO as REPO_IMPORT } from '../lib/repo-root.mjs'
export const REPO = REPO_IMPORT
// 说明键：出现即违规（原始问题就是 `definitions[].meaning`；B7 起 `reason` 也归此——散文只走 `spec` 指针）
export const FORBIDDEN_KEYS = new Set(['meaning', 'explain', 'rationale', 'why', 'remark', 'remarks', 'reason'])
// 允许的说明字段：仍不许夹带判据算子
export const PROSE_KEYS = new Set(['description', 'summary', 'note', 'notes', 'comment'])
// 判据算子/状态词：出现在说明字段里 = 该语义应落字段
export const OPERATOR_RE = /不算|只许|除非|已满足|已查到|任一|全部满足|必须|不得/
function walk(node, path, file, out) {
  if (Array.isArray(node)) {
    node.forEach((v, i) => walk(v, `${path}[${i}]`, file, out))
    return
  }
  if (!node || typeof node !== 'object') return
  for (const [k, v] of Object.entries(node)) {
    const keyPath = path ? `${path}.${k}` : k
    if (FORBIDDEN_KEYS.has(k)) {
      // `reason` 兼作机器枚举位（`residual.objective.reason = 'SCHEMA_UNFROZEN'`）：全大写码不算散文，其余照红；
      // `positive/negative.input` 子树是夹具取值（字段名本身可叫 `reason`），不作模型散文判
      const machineCode = k === 'reason' && /^[A-Z][A-Z_]*$/.test(String(v))
      const inFixture = keyPath.includes('.input.')
      if (!machineCode && !inFixture) out.push({ code: 'ForbiddenProseKey', file, key: keyPath, value: String(v).slice(0, 60) })
    }
    if (PROSE_KEYS.has(k) && typeof v === 'string' && OPERATOR_RE.test(v)) {
      out.push({ code: 'ProseCarriesOperator', file, key: keyPath, hit: v.match(OPERATOR_RE)[0], value: v.slice(0, 80) })
    }
    walk(v, keyPath, file, out)
  }
}
export function modelFiles(repoRoot = REPO) {
  const roots = [
    join(repoRoot, 'data/docgen/models/rules/jsons'),
    join(repoRoot, 'data/docgen/models/agents/jsons'),
    join(repoRoot, 'data/docgen/models/skills/jsons'),
  ]
  const files = []
  for (const root of roots) {
    if (!existsSync(root)) continue
    for (const d of readdirSync(root, { withFileTypes: true })) {
      if (!d.isDirectory()) continue
      const f = join(root, d.name, 'index.json')
      if (existsSync(f)) files.push(f)
    }
  }
  return files
}
export function scanModelProse({ repoRoot = REPO } = {}) {
  const findings = []
  for (const file of modelFiles(repoRoot)) {
    walk(JSON.parse(readFileSync(file, 'utf8')), '', relative(repoRoot, file), findings)
  }
  return findings
}
if (isMainModule(import.meta.url)) {
  const files = modelFiles()
  const findings = scanModelProse()
  if (findings.length) {
    for (const f of findings) {
      console.error(`${f.code} ${f.file}:${f.key}${f.hit ? ` → ${f.hit}` : ''}：${f.value}`)
    }
    process.exitCode = 1
  } else {
    console.log(`check-model-prose ok：${files.length} 个模型`)
  }
}