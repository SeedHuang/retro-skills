// 零追问门测试（spec §3.5）：followupCount / 四问 / aiFilterCalibrated / 未决词
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blockingDomains, checkGates } from '../gate-check.ts'

const LEAVES = {
  unresolvedWords: [
    { word: '支撑', status: '未决', affects: ['D-锚内容'] },
    { word: '统计数字', status: '已改', affects: ['D-数字'] },
  ],
}

const gate = (over: Partial<GateView> = {}): GateView => ({
  followupCount: 0,
  status: 'blocked-gate',
  readerContext: 'no-repo-context',
  fourQuestions: { when: '作答前', action: '逐项判定', target: '结论句', doneValue: '选中集合恰为 {C}' },
  aiFilterCalibrated: false,
  ...over,
})

/** 门视图：本文件只造门字段（与 `gate-check.ts` 的 `Gate` 同域） */
type GateView = {
  followupCount: number
  status: string
  readerContext?: string
  fourQuestions?: { when: string; action: string; target: string; doneValue: string }
  aiFilterCalibrated?: boolean
}

/** 用例最小面：本文件只造 id / dependsOn / gate */
type CaseView = { id: string; dependsOn: string[]; gate?: GateView }

const questions = (...cases: CaseView[]) => ({ cases })

test('未决词映射：已改的词不再冻结其影响域', () => {
  const blocked = blockingDomains(LEAVES)
  assert.equal(blocked.get('D-锚内容'), '支撑')
  assert.equal(blocked.has('D-数字'), false)
})

test('blocked-gate 且四问齐备（AI 未校准）：通过且不判红', () => {
  const result = checkGates(questions({ id: 'C01', dependsOn: ['D-锚内容'], gate: gate() }), LEAVES)
  assert.deepEqual(result.errors, [])
  assert.equal(result.ok, true)
})

test('followupCount > 0 / status 非法 / readerContext 不合法均报错', () => {
  const bad = checkGates(
    questions(
      { id: 'A', dependsOn: [], gate: gate({ followupCount: 1 }) },
      { id: 'B', dependsOn: [], gate: gate({ status: 'pending' }) },
      { id: 'C', dependsOn: [], gate: gate({ readerContext: 'repo' }) },
    ),
    LEAVES,
  )
  assert.equal(bad.errors.filter((e) => e.code === 'E_GATE').length, 3)
})

test('四问：AI 已校准时硬判红，未校准只记 warning', () => {
  const broken = gate({ fourQuestions: { when: '作答前', action: '', target: '结论句', doneValue: '合理即可' } })
  const hard = checkGates(questions({ id: 'C01', dependsOn: [], gate: { ...broken, aiFilterCalibrated: true } }), LEAVES)
  assert.ok(hard.errors.some((e) => e.code === 'E_GATE' && e.message.includes('action')))
  const soft = checkGates(questions({ id: 'C01', dependsOn: [], gate: broken }), LEAVES)
  assert.deepEqual(soft.errors, [])
  assert.ok(soft.warnings.some((w) => w.code === 'W_GATE' && w.message.includes('doneValue')))
})

test('引用未决词却标 pass → 报错；标 blocked-gate 则一致', () => {
  const bad = checkGates(questions({ id: 'C01', dependsOn: ['D-锚内容'], gate: gate({ status: 'pass' }) }), LEAVES)
  assert.ok(bad.errors.some((e) => e.message.includes('引用未决词却标 pass：支撑')))
  const ok = checkGates(questions({ id: 'C01', dependsOn: ['D-锚内容'], gate: gate({ status: 'blocked-gate' }) }), LEAVES)
  assert.deepEqual(ok.errors, [])
  assert.ok(checkGates(questions({ id: 'C02', dependsOn: ['D-数字'], gate: gate({ status: 'pass' }) }), LEAVES).ok, '已改词不冻结')
})

test('缺 gate / 缺 fourQuestions 字段均报错', () => {
  assert.ok(checkGates(questions({ id: 'C01', dependsOn: [] }), LEAVES).errors.some((e) => e.message === '缺 gate'))
  const noFour = checkGates(questions({ id: 'C01', dependsOn: [], gate: gate({ fourQuestions: undefined, aiFilterCalibrated: true }) }), LEAVES)
  assert.ok(noFour.errors.some((e) => e.code === 'E_GATE'))
})
