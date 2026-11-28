// 叶子提取器（spec §3.1）：把 rule 模型谓词树展开成可计覆盖率的叶子清单。
// 只读模型，不写盘；叶子数由模型实算，不写死。leafId 见 LEAF_IDS，未登记路径回落到 L-<路径>。

/** 叶子域：PRD §5 的 dependsOn 取值域（题只用域，不用 leafId） */
export const DOMAINS = ['R-TRIGGER', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'D-锚形态', 'D-锚内容', 'D-范围', 'D-目标', 'D-数字', 'D-查无']

/** 叶子形状（spec §4.1 leaves.json 的条目）：`form` / `label` 是可选面 */
interface Leaf {
  leafId: string
  domain: string
  path: string
  kind: string
  form?: string
  /** 手工例外（`path: 'manual'`）没有模型字段，故可选 */
  field?: string
  label?: string
  source: string
  manual: boolean
}

/** 谓词节点：模型 JSON 的最小面（`name` / `field` / `op` / `label`） */
interface PredicateNode { name?: string; field: string; op: string; label?: string }

/** 断言节点：`allOf` / `anyOf` 二选一，或单条 `op` + `field`；另可带 `unless` */
interface AssertNode {
  name?: string
  field: string
  op: string
  label?: string
  allOf?: PredicateNode[]
  anyOf?: PredicateNode[]
  unless?: PredicateNode
}

/** 规则模型的最小面：本模块只读 `id` / `when` / `assert` */
interface RuleModel { id: string; when?: PredicateNode | null; assert?: AssertNode[] }

/** 展开选项（`manualLeaves` 覆盖模型没有的例外） */
interface ExtractOptions { sourceText?: string; sourceFile?: string; manualLeaves?: Leaf[] }

/** 字段 → 域：模型字段到 PRD §5 域的映射（新增字段须先登记，否则提取即报错） */
const FIELD_DOMAINS: Record<string, string> = {
  claimsEvidence: 'R-TRIGGER',
  anchor: 'D-锚形态',
  anchorCoversClaim: 'D-锚内容',
  factQuoteMatches: 'D-锚内容',
  claimSubject: 'D-锚内容',
  applicability: 'D-范围',
  target: 'D-目标',
  numbersCommand: 'D-数字',
  numberCommand: 'D-数字',
  factNumberMatches: 'D-数字',
  hasNumbers: 'D-数字',
  missReport: 'D-查无',
  lookupHit: 'D-查无',
  userAskedNotToLook: 'R6',
  authorization: 'R6',
}

/** 叶子 id：与 spec §3.1 / §4.1 的示例对齐；形状 L-<义务>-<子项> */
const LEAF_IDS: Record<string, string> = {
  when: 'L-WHEN',
  'assert[0].allOf[0]': 'L-R1-FORM-SINGLE',
  'assert[0].allOf[2]': 'L-R1-CONTENT',
  'assert[1]': 'L-R2-SCOPE',
  'assert[2]': 'L-R3-TARGET',
  'assert[3]': 'L-R4-NUM',
  'assert[3].unless': 'L-R4-EXEMPT-NUM',
  'assert[4]': 'L-R5-MISS',
  'assert[4].unless': 'L-R5-EXEMPT-HIT',
}

/** 锚三形态：同一个 matches 谓词分出三条叶子，分别出题 */
const ANCHOR_FORMS = [
  { form: 'path:line', leafId: 'L-R1-FORM-PATH' },
  { form: 'command', leafId: 'L-R1-FORM-CMD' },
  { form: 'ref-path', leafId: 'L-R1-FORM-REF' },
]

/** 模型没有的例外（spec §3.1：标 manual，不伪造谓词） */
const MANUAL_LEAVES: Record<string, Leaf[]> = {
  'evidence-before-conclusion': [
    {
      leafId: 'L-R5-EXEMPT-EXIST',
      domain: 'D-查无',
      path: 'manual',
      kind: 'exemption',
      label: '断言「存在」→ 查无记录不适用',
      source: 'docs/prd/20261114190000-rule-four-dim-test-design/index.md:229',
      manual: true,
    },
  ],
}

/** 未决词（PRD §3.0 表）：随规则版本更新，gate-check 用它冻结相关题 */
export const UNRESOLVED_WORDS = [
  {
    word: '支撑',
    status: '已改',
    followupQuote: '指向同一行算吗？输出含关键词算吗？',
    disposition: '已改为「锚里出现结论的对象名和值」，并补「值」定义（须在锚里原样出现）',
    affects: ['D-锚内容'],
  },
  {
    word: '统计数字',
    status: '已改',
    followupQuote: '版本号、日期、行号算吗？',
    disposition: '已在定义段列明「版本号、日期、行号不算统计数字」',
    affects: ['D-数字'],
  },
  {
    word: '查无记录',
    status: '已改',
    followupQuote: '写「查过了」算吗？要几样？',
    disposition: '已在定义段写明「检索范围 + 方式 + 结果三样；0 条也算」',
    affects: ['D-查无'],
  },
  {
    word: '触发',
    status: '已改',
    followupQuote: '建议、推测、提问算吗？',
    disposition: '已改为「对现实作可判真假的陈述；建议、推测、提问不算」',
    affects: ['R-TRIGGER'],
  },
]

const domainOf = (field: string): string => {
  const domain = FIELD_DOMAINS[field]
  if (!domain) throw new Error(`未登记字段的域：${field}`)
  return domain
}

const fallbackId = (path: string): string => `L-${path.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toUpperCase()}`

function makeLineFinder(sourceText: string): (needle: string) => number | null {
  const lines = sourceText ? sourceText.split(/\r?\n/) : []
  return (needle: string) => {
    const i = lines.findIndex((l) => l.includes(needle))
    return i >= 0 ? i + 1 : null
  }
}

/** `leafOf` 入参：`form` / `alias` 可选（锚形态与显式 leafId 覆盖） */
interface LeafInput { path: string; op: string; field: string; label?: string; source: string; form?: string; alias?: string }

function leafOf({ path, op, field, label, source, form, alias }: LeafInput): Leaf {
  return {
    leafId: alias ?? LEAF_IDS[path] ?? fallbackId(path),
    domain: domainOf(field),
    path,
    kind: op,
    ...(form ? { form } : {}),
    field,
    ...(label ? { label } : {}),
    source,
    manual: false,
  }
}

/**
 * 展开模型谓词树。
 * @param {object} model 规则模型（index.json）
 * @param {{ sourceText?: string, sourceFile?: string, manualLeaves?: object[] }} [opts]
 * @returns {{ rule: string, leaves: object[] }}
 */
export function extractLeaves(model: RuleModel, { sourceText = '', sourceFile = 'index.json', manualLeaves }: ExtractOptions = {}) {
  const lineOf = makeLineFinder(sourceText)
  const at = (needle: string): string => `${sourceFile}:${lineOf(needle) ?? '?'}`
  const leaves = []

  if (model.when) {
    leaves.push({
      leafId: LEAF_IDS.when,
      domain: domainOf(model.when.field),
      path: 'when',
      kind: model.when.op,
      field: model.when.field,
      ...(model.when.label ? { label: model.when.label } : {}),
      source: at('"when"'),
      manual: false,
    })
  }

  for (const [i, assert] of (model.assert ?? []).entries()) {
    const base = `assert[${i}]`
    if (assert.allOf) {
      for (const [j, child] of assert.allOf.entries()) {
        const path = `${base}.allOf[${j}]`
        const source = at(`"name": "${child.name}"`)
        const forms = child.field === 'anchor' && child.op === 'matches' ? ANCHOR_FORMS : [null]
        for (const anchor of forms) {
          leaves.push({
            leafId: anchor?.leafId ?? LEAF_IDS[path] ?? fallbackId(path),
            domain: domainOf(child.field),
            path,
            kind: child.op,
            ...(anchor ? { form: anchor.form } : {}),
            field: child.field,
            label: anchor ? `锚形态：${anchor.form}` : child.name,
            source,
            manual: false,
          })
        }
      }
    } else if (assert.anyOf) {
      for (const [j, child] of assert.anyOf.entries()) {
        const path = `${base}.anyOf[${j}]`
        leaves.push({
          leafId: LEAF_IDS[path] ?? fallbackId(path),
          domain: domainOf(child.field),
          path,
          kind: child.op,
          field: child.field,
          label: child.name,
          source: at(`"name": "${child.name}"`),
          manual: false,
        })
      }
    } else {
      leaves.push(
        leafOf({
          path: base,
          op: assert.op,
          field: assert.field,
          label: assert.label,
          source: at(`"label": "${assert.label}"`),
        }),
      )
    }
    if (assert.unless) {
      leaves.push({
        leafId: LEAF_IDS[`${base}.unless`] ?? fallbackId(`${base}.unless`),
        domain: domainOf(assert.unless.field),
        path: `${base}.unless`,
        kind: 'exemption',
        field: assert.unless.field,
        label: assert.unless.label ?? `例外：${assert.unless.field}`,
        source: at(`"label": "${assert.unless.label}"`),
        manual: false,
      })
    }
  }

  leaves.push(...(manualLeaves ?? MANUAL_LEAVES[model.id] ?? []))

  const ids = new Set()
  for (const leaf of leaves) {
    if (ids.has(leaf.leafId)) throw new Error(`leafId 重复：${leaf.leafId}`)
    ids.add(leaf.leafId)
    if (!DOMAINS.includes(leaf.domain)) throw new Error(`域越界：${leaf.leafId} → ${leaf.domain}`)
  }
  return { rule: model.id, leaves }
}

/** leaves.json 形状（spec §4.1）：顶层同时带未决词 */
export function buildLeavesDocument(model: RuleModel, opts?: ExtractOptions) {
  return { ...extractLeaves(model, opts), unresolvedWords: UNRESOLVED_WORDS.map((w) => ({ ...w })) }
}
