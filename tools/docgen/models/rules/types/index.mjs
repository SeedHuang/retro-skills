// rule 模型类型声明（spec §7.2）：语义校验复用 schema.check，不复制算子
import { check } from './schema.mjs'

export const RuleModel = {
  typeName: 'RuleModel',
  fields: ['id', 'impl', 'type', 'scope', 'title', 'when', 'assert', 'residual', 'refs', 'landing'],
  matches: (m) => typeof m?.id === 'string' && m?.impl === 'script' && Array.isArray(m?.assert),
  validate: (m) => {
    const findings = []
    check(m, m?.id ?? 'rule', findings)
    return findings
  },
}
