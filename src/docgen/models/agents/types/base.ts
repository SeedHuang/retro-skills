// BaseModel：所有 agent 卡共有字段
// 字段格式：[类型, 必填]
import type { ValueBase, ValueRecord } from '../../shared/operators.ts'

// 校验入口的对象视图：键名由各校验子按需访问（`req` / `in` 判定）；
// 嵌套对象（duty 的 `action`）与条目数组（checklist / outputs 的 `items`）另有宽松视图。
// 用类型别名（不是 interface）：模型 JSON 视图要能按松散模型面透传（隐式索引签名）。
type LandingView = { landingMode?: string; landingLabel?: string; manner?: MannerView }
/** 方式槽（B2）：`kind` 取 `criteria`；`qualifier` 是动作限定语（归位自旧 `scope`，须非空字符串） */
type MannerView = { kind?: string; qualifier?: string }
type ModelNode = {
  /** 显式类型名：`validate` 用它比对三张已知卡型 */
  modelType?: string
  /** duty 的落点对象：`landingMode` / `landingLabel` 两个字段参与校验 */
  action?: LandingView
  /** checklist / outputs 的条目数组：逐项下钻校验 */
  items?: ModelNode[]
}

/** 校验子：收对象与路径，返回错误串（空数组 = 通过） */
type ShapeChecker = (o: ModelNode, p: string) => string[]

/** 字段表的值：[类型名, 是否必填] */
type FieldSpec = [string, boolean]

/** 数组下标校验用的元素视图：元素形态不参与匹配，只取长度与下标 */
type ValueList = (string | number | boolean | ModelNode)[]

export const VALUE_CHECKS: Record<string, ShapeChecker> = {
  Seat: (o, p) => req(o, ['id', 'display', 'triggers', 'description', 'artifacts'], p),
  Trigger: (o, p) => {
    const el = ['objects', 'perspective', 'scope', 'action', 'timing', 'schedule'].some((k) => k in o)
    return el || 'id' in o ? [] : [`MISSING:${p}.(element|id)`]
  },
  Timing: (o, p) => req(o, ['scene', 'moment', 'repeat'], p),
  Duty: (o, p) => req(o, ['trigger', 'action'], p).concat(
    o.action && 'landingMode' in o.action && o.action.landingMode !== 'file' ? [`LANDINGMODE_UNKNOWN:${p}.action`] : [],
    o.action && o.action.landingMode === 'file' && !o.action.landingLabel ? [`MISSING:${p}.action.landingLabel`] : [],
  ),
  Checklist: (o, p) =>
    req(o, ['items'], p).concat((o.items || []).flatMap((x, i) => req(x, ['no', 'seatPrefix', 'category', 'criterion'], `${p}.items[${i}]`))),
  Criterion: (o, p) => req(o, ['action', 'mode', 'observable', 'negative', 'residual'], p),
  Observable: (o, p) => req(o, ['op', 'of'], p),
  Negative: (o, p) => req(o, ['input', 'expect', 'failsOn'], p),
  Residual: (o, p) => req(o, ['who', 'sample', 'fields', 'objective'], p),
  Objective: (o, p) =>
    (!('target' in o) ? [`MISSING:${p}.target`] : []).concat('machineCmd' in o || 'reason' in o ? [] : [`MISSING:${p}.(machineCmd|reason)`]),
  Record: (o, p) => req(o, ['label', 'unit', 'source', 'shape'], p),
  Field: (o, p) => req(o, ['id', 'label', 'type', 'required'], p),
  Source: (o, p) => (!('kind' in o) ? [`MISSING:${p}.kind`] : []),
  Form: (o, p) =>
    req(o, ['text', 'kind'], p).concat(['path', 'prefix', 'match'].some((k) => k in o) ? [] : [`MISSING:${p}.(path|prefix|match)`]),
  Template: (o, p) => req(o, ['skill', 'label', 'kind'], p),
  Outputs: (o, p) => req(o, ['items'], p).concat((o.items || []).flatMap((x, i) => req(x, ['phase', 'artifact', 'template', 'action', 'mode'], `${p}.items[${i}]`))),
  Permissions: (o, p) => req(o, ['policy', 'action', 'write', 'command'], p),
  Rule: (o, p) => req(o, ['id', 'criterion', 'targets'], p),
  Predicate: (o, p) => req(o, ['ok', 'bad', 'slots'], p),
  Escalation: (o, p) => req(o, ['title', 'recipients', 'report', 'steps'], p),
}

function req(o: ModelNode, keys: string[], p: string): string[] {
  return keys.filter((k) => !(k in o)).map((k) => `MISSING:${p}.${k}`)
}

function checkShape(type: string, v: ValueBase | null | undefined, p: string): string | null {
  const fn = VALUE_CHECKS[type]
  if (!fn) return null
  if (v === null || typeof v !== 'object') return `TYPE:${p}!=${type}`
  return fn(v as ModelNode, p)[0] || null
}

function checkValue(type: string, v: ValueBase | null | undefined, p: string): string | null {
  if (type === 'string|null') return v === null || typeof v === 'string' ? null : `TYPE:${p}!=string|null`
  if (type === 'Escalation|null') return v === null ? null : checkShape('Escalation', v, p)
  if (type.startsWith('Map<')) {
    const inner = type.slice(4, -1)
    for (const [k, x] of Object.entries((v || {}) as ValueRecord)) {
      const e = checkShape(inner, x, `${p}.${k}`)
      if (e) return e
    }
    return null
  }
  if (type.endsWith('[]')) {
    const inner = type.slice(0, -2)
    for (let i = 0; i < ((v || []) as ValueList).length; i++) {
      const e = checkShape(inner, (v as ValueList)[i], `${p}[${i}]`)
      if (e) return e
    }
    return null
  }
  return checkShape(type, v, p)
}

export class BaseModel {
  static typeName = 'BaseModel'

  static fields: Record<string, FieldSpec> = {
    version: ['number', true],
  // 迁移期双引擎（spec §5.1）：1 = parts 模板，2 = 节点树；缺省按 1
  schemaVersion: ['number', false],
    id: ['string', true],
    extends: ['string', true],
    modelType: ['string', false],
    seat: ['Seat', true],
    duty: ['Duty', true],
    timing: ['Timing', true],
    defaultLanding: ['string|null', true],
    checklist: ['Checklist', true],
    checkCriteria: ['Map<Criterion>', true],
    templates: ['Map<Template>', true],
    outputs: ['Outputs', true],
    forms: ['Map<Form>', true],
    records: ['Map<Record>', true],
    permissions: ['Permissions', true],
    escalation: ['Escalation|null', true],
    must: ['Rule[]', true],
    // `never`：禁止项清单（speaker 等席使用），形态与 must 同（id + criterion + targets）
    never: ['Rule[]', false],
    predicates: ['Map<Predicate>', true],
    outputFormat: ['object', false],
    // 边界三型（policy / literal / default）：由 verify/checks.ts 的 boundaryBad 判语义，这里只登记键
    boundary: ['object', false],
    // P4 段节点树（spec §5.2）：键 = 段名，存在即走 walk；未登记的段仍走旧段函数
    sections: ['object', false],
    // 展示字段清单（B2）：只给人看的三处字段名（`seatPrefix` / `category` / `landingLabel`），判据不得读取
    display: ['string[]', false],
  }

  /** 子类实现：是否为该类型 */
  static matches() {
    return false
  }

  /** 子类实现：类型专属约束 */
  static extra(_obj?: ModelNode): string[] {
    return []
  }

  static validate(model: object): string[] {
    const obj = model as ModelNode
    const rec = obj as Record<string, ValueBase | undefined>
    const errs = []
    // 顶层未知键（spec §5 / TC-07）的唯一生产判据在 `verify/checks.ts` 的 `report()`：
    // 本类不经 infra 的 `t.validate` 调用，此处不再复写一份白名单，避免两处口径漂移。
    for (const [k, [type, required]] of Object.entries(this.fields)) {
      if (!(k in rec)) {
        if (required) errs.push(`MISSING:${k}`)
        continue
      }
      const e = checkValue(type, rec[k], k)
      if (e) errs.push(e)
    }
    // 显式类型只接受三个已知类型名；不写则不校验（退回特征推断）
    // `in` 已保证该键存在，`as string` 只消 `modelType?` 的可选性（键在但值显式 undefined 时行为不变）
    if ('modelType' in obj && !['ReviewerModel', 'AuditorModel', 'RespondentModel'].includes(obj.modelType as string)) {      errs.push(`MODELTYPE_UNKNOWN:${obj.modelType}`)
    }
    return errs.concat(this.extra(obj))
  }
}
