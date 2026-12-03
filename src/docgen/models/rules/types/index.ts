// rule 模型类型声明（spec §7.2）：语义校验复用 schema.check，不复制算子
import { check, type CondNode } from './schema.ts'

// ── 类型面：只描述 rule 模型的形状（数据来自 index.json），判定与文案一字不动 ──
/** 模型视图：本模块只读 id / impl / assert，其余键由 `check` 的白名单比对（别名以便按松散模型面透传） */
export type ModelView = {
  id?: string
  impl?: string
  assert?: CondNode[]
}

/** schema 校验产物：finding 只有两键 */
export interface Finding { code: string; message: string }

export const RuleModel = {
  typeName: 'RuleModel',
  fields: ['id', 'impl', 'type', 'scope', 'title', 'when', 'assert', 'residual', 'refs', 'landing'],
  // 入参收松散模型面（`object`）：类型探测要能接住坏数据，具体形状在这里收窄
  matches: (m?: object) => {
    const r = m as ModelView | undefined
    return typeof r?.id === 'string' && r?.impl === 'script' && Array.isArray(r?.assert)
  },
  validate: (m: object) => {
    const r = m as ModelView
    const findings: Finding[] = []
    check(r, r?.id ?? 'rule', findings)
    return findings
  },
}
