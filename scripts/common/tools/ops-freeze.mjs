// 算子冻结输入集（spec §8.3 判据 2 / §8.4 等价证据）：生成即复算，不一致就抛。
// 案例由人工写入 data/docgen/registry/operator-cases.json；本脚本只补指纹并校验，禁止凭空生成 expect。
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { RULE_OPS, AGENT_OPS } from '../../../src/docgen/models/shared/operators.ts'
import { REPO } from '../lib/repo-root.mjs'

export const CASES_PATH = join(REPO, 'data', 'docgen', 'registry', 'operator-cases.json')
export const fingerprintOf = (cases) =>
  'sha256:' + createHash('sha256').update(JSON.stringify(cases)).digest('hex').slice(0, 16)

/** 从既有案例文件取案例；每个案例必须由 judge 复算通过，否则抛错（禁止凭空生成 expect） */
export function freezeAll() {
  const prev = JSON.parse(readFileSync(CASES_PATH, 'utf8'))
  const out = {}
  // 合并顺序与门一致：同 id 时 agent 侧优先（`countGte`，Task 8 删 rule 侧）
  const specs = { ...RULE_OPS, ...AGENT_OPS }
  for (const [id, spec] of Object.entries(specs)) {
    if (spec.kind !== 'judge') continue
    const cases = prev[id]?.cases
    if (!cases || cases.length < 3) throw new Error(`operator-cases 缺案例：${id}（至少 3 例，且 expect 必须由 judge 复算）`)
    for (const c of cases) {
      const actual = Boolean(spec.judge(c.value, c.args, c.input ?? {}))
      if (actual !== c.expect) throw new Error(`${id} 案例与 judge 不一致：${JSON.stringify(c)}（judge=${actual}）`)
    }
    out[id] = { fingerprint: fingerprintOf(cases), cases }
  }
  return out
}

function main() {
  const written = freezeAll()
  writeFileSync(CASES_PATH, `${JSON.stringify(written, null, 2)}\n`)
  console.log(`ops:freeze ok（${Object.keys(written).length} 个判定算子）`)
  return 0
}
if (isMainModule(import.meta.url)) {
  try { process.exitCode = main() } catch (e) { console.error(e.message); process.exitCode = 1 }
}
