// notForbiddenCommand 三档模式：allowOnly / denyOnly / both + 历史形态
// 判据：白黑名单互斥；both 必须写清 default 与 precedence；渲染必须带默认封闭语。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check, evalCond, renderObligation } from '../types/schema.ts'

// ── 类型面：只描述条件节点 / 规则的最小面（`schema.ts` 的同域视图），造数与断言一字不动 ──
/** 条件节点视图：`op` + 各算子参数同住一型 */
interface NodeView {
  [key: string]: unknown
  label?: string
  field?: string
  op?: string
  value?: unknown
  mode?: string
  allow?: string[]
  forbid?: string[]
  conflict?: string
  default?: string
  precedence?: string
  probe?: { [key: string]: unknown; kind: string }
  unless?: NodeView
}

/** 规则视图：本文件只造一条探针规则 */
interface RuleView {
  [key: string]: unknown
  id: string
  impl: string
  type: string
  scope: { kind: 'global' } | { kind: 'project' | 'skill'; name: string }
  title: string
  when: NodeView
  assert: NodeView[]
  residual: { [key: string]: unknown; who: string; sample: number; fields: string[]; objective: { kind: 'manual' | 'command' | 'file'; target: string } }
  landing: { kind: 'artifact' | 'file' | 'ledger' | 'command' | 'section'; target: string }
}

const node = (over: NodeView): NodeView => ({ label: '命令', field: 'command', op: 'notForbiddenCommand', probe: { kind: 'manual' }, ...over })
const allows = (n: NodeView, cmd: string) => evalCond(n, { command: cmd })

const ruleOf = (assertNode: NodeView): RuleView => ({
  id: 'probe-rule',
  impl: 'script',
  type: '持续适用',
  scope: { kind: 'global' },
  title: '探针规则',
  when: { field: 'go', op: 'eq', value: true, label: '触发' },
  assert: [assertNode],
  residual: { who: 'reviewer-audit', sample: 1, fields: ['go'], objective: { kind: 'manual', target: 'reviewer-audit' } },
  landing: { kind: 'artifact', target: '答案' },
})
const codes = (assertNode: NodeView) => {
  const out: { code: string; message: string }[] = []
  check(ruleOf(assertNode), 'probe-rule.json', out)
  return out.map((f) => f.message).join('\n')
}

test('allowOnly：只能命中允许清单，未列出 = 拒绝', () => {
  const n = node({ mode: 'allowOnly', allow: ['git status', 'git log'] })
  assert.equal(allows(n, 'git status'), true)
  assert.equal(allows(n, 'git log --oneline'), true)
  assert.equal(allows(n, 'git push'), false)
  assert.equal(allows(n, 'ls'), false)
})

test('denyOnly：只拒绝禁止清单，未列出 = 允许', () => {
  const n = node({ mode: 'denyOnly', forbid: ['git push', 'git reset'] })
  assert.equal(allows(n, 'git push origin main'), false)
  assert.equal(allows(n, 'git status'), true)
  assert.equal(allows(n, 'ls'), true)
})

test('both：default / precedence 决定未列出与冲突', () => {
  const denyBase = node({ mode: 'both', allow: ['git status'], forbid: ['git status', 'git push'], default: 'deny', precedence: 'deny' })
  assert.equal(allows(denyBase, 'git status'), false, '冲突时以禁止为准')
  assert.equal(allows(denyBase, 'git branch'), false, '未列出默认拒绝')

  const allowBase = node({ mode: 'both', allow: ['git status'], forbid: ['git status'], default: 'allow', precedence: 'allow' })
  assert.equal(allows(allowBase, 'git status'), true, '冲突时以允许为准')
  assert.equal(allows(allowBase, 'git push'), true, '未列出默认允许')

  const longest = node({ mode: 'both', allow: ['git status -s'], forbid: ['git status'], default: 'deny', precedence: 'longest' })
  assert.equal(allows(longest, 'git status -s'), true, '允许前缀更长')
  assert.equal(allows(longest, 'git status'), false, '等长时以禁止为准')
})

test('历史形态保持：黑名单 + allow 例外，未列出 = 允许', () => {
  const n = node({ allow: ['git status'], forbid: ['git push'], conflict: 'longestAllowWins' })
  assert.equal(allows(n, 'git status'), true)
  assert.equal(allows(n, 'git push'), false)
  assert.equal(allows(n, 'ls'), true)
})

test('渲染：三档各带默认封闭语，历史形态不变', () => {
  const only = renderObligation(node({ mode: 'allowOnly', allow: ['git status'] }), 0)
  assert.match(only, /未列出的命令一律不允许。/)

  const deny = renderObligation(node({ mode: 'denyOnly', forbid: ['git push'] }), 0)
  assert.match(deny, /未列出的命令一律允许。/)

  const both = renderObligation(node({ mode: 'both', allow: ['git status'], forbid: ['git push'], default: 'deny', precedence: 'deny' }), 0)
  assert.match(both, /未列出的命令默认：不允许。/)
  assert.match(both, /冲突时：以禁止为准。/)

  const legacy = renderObligation(node({ allow: ['git status'], forbid: ['git push'], conflict: 'longestAllowWins' }), 0)
  assert.doesNotMatch(legacy, /未列出的命令/)
  assert.match(legacy, /- 允许：git status/)
  assert.match(legacy, /- 禁止：git push/)
})

test('校验：非法组合逐条点名', () => {
  assert.match(codes(node({ mode: 'allowOnly', allow: ['git status'], forbid: ['git push'] })), /白名单模式不得带 forbid/)
  assert.match(codes(node({ mode: 'denyOnly', forbid: ['git push'], allow: ['git status'] })), /黑名单模式不得带 allow/)
  assert.match(codes(node({ mode: 'allowOnly', allow: [] })), /allow 不得为空/)
  assert.match(codes(node({ mode: 'both', allow: ['git status'], forbid: ['git push'] })), /default 只许 allow \/ deny/)
  assert.match(codes(node({ mode: 'both', allow: ['git status'], forbid: ['git push'], default: 'deny' })), /precedence 只许 allow \/ deny \/ longest/)
  assert.match(codes(node({ mode: 'sideways', allow: ['git status'] })), /mode 只许 allowOnly \/ denyOnly \/ both/)
  assert.match(codes(node({ allow: ['git status'], forbid: ['git push'] })), /conflict 只许 longestAllowWins/)
})
