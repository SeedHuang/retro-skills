// infra/gate.mjs —— 全 kind 只读门禁（spec §3.2 / §6.3 的纯函数部分，不含 CLI 与 env 预检）
import { listIds } from './load.ts'
import { verifyModel } from './verify.ts'
import { compare, unregistered, publishedIds, inventory } from './artifacts.ts'
import { renderText } from './render.ts'
import { dataRoot } from './load.ts'
import { relative } from 'node:path'

// ── 类型面：只描述 kind 声明与 finding 的形状；聚合顺序与判定一字不动 ──
/** finding：码 + 文案 + 落点（`file` 来自 verify 侧，`path` 来自 artifacts 比对侧） */
interface GateFinding { code: string; message: string; file?: string; path?: string }

/** kindChecks 入参：领域侧只读这几项（与 `rules/verify/checks.ts` 的 `RuleCheckContext` 同形） */
interface GateCheckContext {
  kind: KindDecl
  ids: string[]
  publishedIds: string[]
  modelOf: (id: string) => ReturnType<typeof verifyModel>
  renderText: (id: string) => string
  rel: (abs: string) => string
}

/** kind 声明的最小面：本模块只读这几项（其余段归各领域与 infra 其余模块） */
interface KindDecl {
  name: string
  dir: string
  repoRoot: string
  dataDir: string
  shared?: string | null
  layout: (type: string) => string[]
  artifacts: { dir: string; ext: string; register?: { file: string; key?: string } | null }
  entry?: { prefer?: string; fallback?: string }
  kindChecks?: ((ctx: GateCheckContext) => GateFinding[])[]
}

export function gate(kinds: KindDecl[] = []) {
  const drifts: GateFinding[] = []
  for (const kind of kinds) {
    const ids = listIds(kind)
    const verifyFindings: GateFinding[] = []
    for (const id of ids) {
      for (const f of verifyModel(kind, id).findings) verifyFindings.push(f)
    }
    drifts.push(...verifyFindings)
    // 模型校验已红 → 不再渲染比对（spec §4「先检测、再阻断」）：
    // 未知算子会让渲染期 `PREDICATE[op]` 抛 TypeError，把 finding 埋成 exit 2，且报错失去 UNKNOWN_OPERATOR 码。
    if (verifyFindings.length === 0) drifts.push(...compare(kind))
    drifts.push(...unregistered(kind))
    if (verifyFindings.length === 0) {
      for (const fn of kind.kindChecks ?? []) {
        const ctx = {
          kind,
          ids,
          publishedIds: publishedIds(kind),
          modelOf: (id: string) => verifyModel(kind, id),
          renderText: (id: string) => renderText(kind, id),
          rel: (abs: string) => relative(kind.repoRoot ?? dataRoot(kind), abs).replace(/\\/g, '/'),
        }
        for (const f of fn(ctx)) drifts.push(f)
      }
    }
  }
  return drifts
}

export { inventory }
