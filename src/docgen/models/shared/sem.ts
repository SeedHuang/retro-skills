// 语义类型面（spec §3.1 ①）：只从 `OPERATORS` 读字段，不新增第二份类型表。
// `argsIn` = 参数位期望的语义类型；`out` = 该算子产出的语义类型。
// 本文件与 `operators.ts` 只单向依赖（`operators.ts` 用 `import type` 取 `SemType`），运行期不成环。
import { OPERATORS } from './operators.ts'

/** 本期五值：文本 / AND 列表 / OR 列表 / 判定值 / 引用列表 */
export type SemType = 'text' | 'andList' | 'orList' | 'judge' | 'refList'

/** 算子语义声明：`out` 必填（集合内），`argsIn` 只在有组合位时给 */
export interface SemSpec {
  argsIn?: Record<string, SemType>
  out: SemType
}

/** 三个列表值：`text` 位可退化接收它们（反向不成立） */
const LISTS: readonly SemType[] = ['andList', 'orList', 'refList']

/** 唯一取数口：读 `OPERATORS[id]` 的 `argsIn` / `out`；缺 `out` 视为未声明 */
export function semOf(id: string): SemSpec | undefined {
  const e = OPERATORS[id]
  if (!e || !e.out) return undefined
  return { argsIn: e.argsIn, out: e.out }
}

/**
 * 匹配三档：精确通过；`text` 收列表（列表可退化为文本）；未声明不判。
 * **反向不成立**：列表位不收 `text`（TC-005 的两向都要过才算过）。
 */
export function accepts(want: SemType | undefined, got: SemType): boolean {
  if (want === undefined) return true
  if (want === got) return true
  return want === 'text' && LISTS.includes(got)
}

/** 「成句」定义（spec §2.2 C10）：含句读 `，。；：` 之一，或 CJK 字数 > 12 */
export function isSentenceLiteral(s: string): boolean {
  if (typeof s !== 'string') return false
  if (/[，。；：]/.test(s)) return true
  return [...s].filter((c) => /[\u3400-\u9fff]/.test(c)).length > 12
}
