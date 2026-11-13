// infra/gate.mjs —— 全 kind 只读门禁（spec §3.2 / §6.3 的纯函数部分，不含 CLI 与 env 预检）
import { listIds } from './load.mjs'
import { verifyModel } from './verify.mjs'
import { compare, unregistered, publishedIds, inventory } from './artifacts.mjs'
import { renderText } from './render.mjs'
import { dataRoot } from './load.mjs'
import { relative } from 'node:path'

export function gate(kinds = []) {
  const drifts = []
  for (const kind of kinds) {
    const ids = listIds(kind)
    for (const id of ids) {
      for (const f of verifyModel(kind, id).findings) drifts.push(f)
    }
    drifts.push(...compare(kind))
    drifts.push(...unregistered(kind))
    for (const fn of kind.kindChecks ?? []) {
      const ctx = {
        kind,
        ids,
        publishedIds: publishedIds(kind),
        modelOf: (id) => verifyModel(kind, id),
        renderText: (id) => renderText(kind, id),
        rel: (abs) => relative(kind.repoRoot ?? dataRoot(kind), abs).replace(/\\/g, '/'),
      }
      for (const f of fn(ctx)) drifts.push(f)
    }
  }
  return drifts
}

export { inventory }
