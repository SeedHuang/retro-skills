// rule 模型类型声明（spec §7.2）：语义校验复用 schema.check，不复制算子
import { check } from './schema.ts'

// ── 类型面：只描述 rule 模型的形状（数据来自 index.json），判定与文案一字不动 ──
/** 模型视图：本模块只读 id / impl / assert，其余键由 `check` 的白名单比对 */
export interface ModelView {
  [key: string]: unknown
  id?: string
  impl?: string
  assert?: { [key: string]: unknown }[]
}

/** schema 校验产物：finding 只有两键 */
export interface Finding { code: string; message: string }

export const RuleModel = {
  typeName: 'RuleModel',
  fields: ['id', 'impl', 'type', 'scope', 'title', 'when', 'assert', 'residual', 'refs', 'landing'],
  matches: (m?: ModelView) => typeof m?.id === 'string' && m?.impl === 'script' && Array.isArray(m?.assert),
  validate: (m: ModelView) => {
    const findings: Finding[] = []
    check(m, m?.id ?? 'rule', findings)
    return findings
  },
}
