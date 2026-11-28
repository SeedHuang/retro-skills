import { BaseModel } from './base.ts'

// 模型视图（与 `base.ts` 的 `ModelNode` 同形）：本模块只读 outputs / predicates / records 三段
interface LandingView { landingMode?: string; landingLabel?: string }
interface ModelView {
  [key: string]: unknown
  modelType?: string
  action?: LandingView
  items?: ModelView[]
  outputs?: { items?: { artifact?: unknown }[] }
  predicates?: Record<string, unknown>
  records?: Record<string, unknown>
}

const artifactsOf = (m: ModelView) => new Set((m.outputs?.items || []).map((i) => i.artifact))

export class ReviewerModel extends BaseModel {
  static typeName = 'ReviewerModel'

  static matches(m?: ModelView): boolean {
    return artifactsOf(m as ModelView).has('artifact.issueCard')
  }

  static extra(m: ModelView): string[] {
    return m.predicates?.['issue-without-solution'] ? [] : ['MISSING:predicates.issue-without-solution']
  }
}

export class AuditorModel extends BaseModel {
  static typeName = 'AuditorModel'

  static matches(m?: ModelView): boolean {
    const a = artifactsOf(m as ModelView)
    return a.has('artifact.roundCheck') || a.has('artifact.deliveryAudit')
  }

  static extra(m: ModelView): string[] {
    return m.records?.roundCheck ? [] : ['MISSING:records.roundCheck']
  }
}

export class RespondentModel extends BaseModel {
  static typeName = 'RespondentModel'

  static matches(m?: ModelView): boolean {
    const a = artifactsOf(m as ModelView)
    return ['artifact.factSummary', 'artifact.defenseRecord', 'artifact.detective'].some((x) => a.has(x))
  }

  static extra(m: ModelView): string[] {
    return artifactsOf(m).has('artifact.issueCard') ? ['CONFLICT:artifact.issueCard'] : []
  }
}
