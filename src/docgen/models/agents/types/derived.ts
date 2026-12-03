import { BaseModel } from './base.ts'

// 模型视图（与 `base.ts` 的 `ModelNode` 同形）：本模块只读 outputs / predicates / records 三段。
// 用类型别名（不是 interface）：卡型 `matches` 要能接住 infra 的松散模型面（隐式索引签名）。
type LandingView = { landingMode?: string; landingLabel?: string }
type ModelView = {
  modelType?: string
  action?: LandingView
  items?: ModelView[]
  outputs?: { items?: { artifact?: string }[] }
  predicates?: Record<string, { kind?: string }>
  records?: Record<string, { kind?: string }>
}

const artifactsOf = (m: ModelView) => new Set((m.outputs?.items || []).map((i) => i.artifact))

// 类型探测的入参收松散模型面（`object`）：坏数据也要能接住，具体形状在 `artifactsOf` 处收窄
const viewOf = (m?: object) => m as ModelView

export class ReviewerModel extends BaseModel {
  static typeName = 'ReviewerModel'

  static matches(m?: object): boolean {
    return artifactsOf(viewOf(m)).has('artifact.issueCard')
  }

  static extra(m: ModelView): string[] {
    return m.predicates?.['issue-without-solution'] ? [] : ['MISSING:predicates.issue-without-solution']
  }
}

export class AuditorModel extends BaseModel {
  static typeName = 'AuditorModel'

  static matches(m?: object): boolean {
    const a = artifactsOf(viewOf(m))
    return a.has('artifact.roundCheck') || a.has('artifact.deliveryAudit')
  }

  static extra(m: ModelView): string[] {
    return m.records?.roundCheck ? [] : ['MISSING:records.roundCheck']
  }
}

export class RespondentModel extends BaseModel {
  static typeName = 'RespondentModel'

  static matches(m?: object): boolean {
    const a = artifactsOf(viewOf(m))
    return ['artifact.factSummary', 'artifact.defenseRecord', 'artifact.detective'].some((x) => a.has(x))
  }

  static extra(m: ModelView): string[] {
    return artifactsOf(m).has('artifact.issueCard') ? ['CONFLICT:artifact.issueCard'] : []
  }
}
