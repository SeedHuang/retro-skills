// 模型 ↔ 产物差集（spec §5「模型与产物不一致」→ OUTPUT_MISMATCH:<id>）。
// 双向：有模型无产物、有产物无模型都算不一致；两侧一致（含同为空集）不算问题。
// 纯函数，不读盘：模型清单由调用方给（publishedIds），产物清单由调用方扫盘给。

/** 双向差集：返回 `OUTPUT_MISMATCH:<id>`，按 id 排序（输出可复现） */
export function reconcile(models, outputs) {
  const m = new Set(models)
  const o = new Set(outputs)
  const bad = new Set()
  for (const id of m) if (!o.has(id)) bad.add(id)
  for (const id of o) if (!m.has(id)) bad.add(id)
  return [...bad].sort().map((id) => `OUTPUT_MISMATCH:${id}`)
}
