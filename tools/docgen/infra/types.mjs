// infra/types.mjs —— 类型注册与探测（spec §4.2）
// 显式声明优先，特征只做缺省推断；码值不拼冒号参数（参数进 message）。
const finding = (code, message) => ({ code, message })

export function detect(kind, M) {
  const types = kind.types ?? []
  const hits = types.filter((t) => t.matches(M))
  const names = hits.map((t) => t.typeName)
  const explicit = M?.modelType

  if (explicit !== undefined && explicit !== null && explicit !== '') {
    const registered = types.some((t) => t.typeName === explicit)
    if (!registered) return { type: null, findings: [finding('TYPE_UNKNOWN', String(explicit))] }
    if (hits.length === 0) return { type: explicit, findings: [] }
    if (hits.length > 1) return { type: null, findings: [finding('TYPE_CONFLICT', names.join(','))] }
    if (names[0] !== explicit) return { type: null, findings: [finding('TYPE_CONFLICT', `${explicit},${names[0]}`)] }
    return { type: explicit, findings: [] }
  }

  if (hits.length === 0) return { type: null, findings: [finding('MODEL_TYPE_UNKNOWN', '未命中任何注册类型')] }
  if (hits.length > 1) return { type: null, findings: [finding('MODEL_TYPE_CONFLICT', names.join(','))] }
  return { type: names[0], findings: [] }
}

/** 类型校验的返回归一化：字符串 → ModelInvalid；Finding 原样 */
export function normalizeFindings(items) {
  return (items ?? []).map((x) => (typeof x === 'string' ? { code: 'ModelInvalid', message: x } : x))
}
