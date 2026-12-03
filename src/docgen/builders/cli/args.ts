// docgen CLI 的严格参数解析（白名单外的 --xxx 一律 InvalidArgs）。
import type { ValueRecord } from '../../models/shared/operators.ts'

export const VALUE = 'value'
export const BOOL = 'bool'

/** 旗标表：值只有 `VALUE` / `BOOL` 两种（白名单外键一律拒） */
type ArgSpec = Record<string, string>
/** 注入的失败出口：实现恒定抛出（`cli.mjs` 的 `fail`），故声明为 never 以保留后续收窄 */
type ArgFail = (code: string, fields: ValueRecord) => never

/** spec 形如 { '--kind': VALUE, '--preview': BOOL }；fail 由调用方注入（保持退出码与消息前缀单源） */
export function parseArgs(rest: string[], spec: ArgSpec, sub: string, fail: ArgFail) {
  const out: Record<string, string | boolean> = {}
  for (let i = 0; i < rest.length; i += 1) {
    const tok = rest[i]
    if (!tok.startsWith('--')) fail('InvalidArgs', { sub, message: `InvalidArgs: sub=${sub} 不接受位置参数 ${tok}` })
    const kind = spec[tok]
    if (!kind) fail('InvalidArgs', { sub, message: `InvalidArgs: sub=${sub} 未知旗标 ${tok}（允许：${Object.keys(spec).join(' ')}）` })
    if (kind === BOOL) { out[tok] = true; continue }
    const value = rest[i + 1]
    // `--kind --name` 这类「下一个 token 还是旗标」视为缺值，不许把旗标当值
    if (value === undefined || value.startsWith('--')) fail('InvalidArgs', { sub, message: `InvalidArgs: sub=${sub} ${tok} 缺值` })
    out[tok] = value
    i += 1
  }
  return out
}
