// agent 算子登记检查：模型里每个观测点/节点都必须能按登记表的 args schema 校验通过。
// 判据从「位置白名单」改为「schema 递归」：凡 schema 声明 `opNode` / `opNodeList` 的位置自动被扫，
// 新增一处可放算子的位置不再需要改本文件（spec §5.2 / §6.3）。
import { OPERATORS, type ValueBase, type ValueRecord } from '../../shared/operators.ts'
import { checkArgs, type RefCtx } from '../../shared/args.ts'
import { pathsOf } from '../../../infra/render.ts'

/** rule 侧顶层键：由 `rules/types/schema.ts` 管，本模块不重复判 */
const RULE_KEYS = new Set(['when', 'assert'])

const isObj = (v: ValueBase | null | undefined): v is ValueRecord => !!v && typeof v === 'object' && !Array.isArray(v)

const refsOf = (model: ValueRecord): RefCtx => ({
  record: new Set(isObj(model.records) ? Object.keys(model.records) : []),
  paths: pathsOf(model as never),
  knownOp: (id: string) => Object.hasOwn(OPERATORS, id),
  opSchema: (id: string) => OPERATORS[id]?.args,
  paramMode: 'strict',
})

/**
 * 返回全部问题串：
 * - `UNKNOWN_OPERATOR:<path>:<op>`：算子未登记
 * - `BAD_ARG:<path>...` / `UNKNOWN_KEY:...` / `BAD_OP_NODE:...`：参数不合 schema
 */
export function assertKnownOps(model: object, _opts: { strictCoverage?: boolean } = {}): string[] {
  const out: string[] = []
  const ctx = refsOf(model as ValueRecord)

  const visitNode = (node: ValueBase | null | undefined, path: string): void => {
    if (Array.isArray(node)) {
      node.forEach((x, i) => visitNode(x, `${path}[${i}]`))
      return
    }
    if (!isObj(node)) return
    const rec = node
    if (typeof rec.op === 'string') {
      const op = rec.op
      if (!Object.hasOwn(OPERATORS, op)) {
        out.push(`UNKNOWN_OPERATOR:${path || '$'}:${op}`)
        return
      }
      // 两种形态共存（Task 8 数据迁移前旧形态仍在）：
      // 节点形态 `{op, args}` 走完整 schema 校验；旧形态把 args 平铺在 op 同级，只判登记与递归，
      // 参数级校验等数据迁到节点形态后再收紧（否则 18 席会因键名差异全红，与「迁移另立 plan」冲突）
      const isNode = rec.args !== undefined && typeof rec.args === 'object'
      if (isNode) {
        for (const k of Object.keys(rec)) if (k !== 'op' && k !== 'args') out.push(`BAD_OP_NODE:${path || '$'}.${k}`)
        out.push(...checkArgs(OPERATORS[op].args ?? {}, rec.args, path || '$', ctx))
        visitNode(rec.args, path || '$')
      } else {
        const { op: _drop, ...rest } = rec
        visitNode(rest, path || '$')
      }
      return
    }
    for (const [k, v] of Object.entries(rec)) {
      if (!path && RULE_KEYS.has(k)) continue
      visitNode(v, path ? `${path}.${k}` : k)
    }
  }

  visitNode(model as ValueBase, '')
  return out
}
