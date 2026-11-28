// Task 1（F-01 / spec §3.1）：命令组 `layer` + 五码校验。
// 报码优先级在此冻结（testcase §7 缺口 5）：Missing → Invalid → Mixed → Empty → Duplicated。
import test from 'node:test'
import assert from 'node:assert/strict'
import { LAYERS, commandGroups, validateCommandLayers } from '../policy/definitions/commands.ts'
import { exitCodeFor } from '../components/exitCodes.ts'

// 命令组的形状（`commands.ts` 用 `satisfies` 保留了字面量键，测试按字符串取用需索引视图）
type GroupShape = { layer: string; purpose: string; verbs: string[] }
const GROUPS: Record<string, GroupShape> = commandGroups
// 带码错误的最小面（`validateCommandLayers` 抛的 `Error.code`，测试只读这一项）
type CodedError = { code?: string }

test('F-01 五组 layer 合法且一组一层', () => {
  assert.deepEqual(Object.keys(commandGroups).sort(), ['audit.lookup', 'docgen.read', 'git.read', 'repo.check', 'tool.time'])
  for (const [g, v] of Object.entries(GROUPS)) assert.ok(LAYERS.includes(v.layer), `${g}: ${v.layer}`)
})

test('F-01 五组 verb 条数 4 / 1 / 3 / 5 / 3，总数 16，无 check.local', () => {
  assert.deepEqual(
    ['repo.check', 'tool.time', 'audit.lookup', 'git.read', 'docgen.read'].map((g) => GROUPS[g].verbs.length),
    [4, 1, 3, 5, 3],
  )
  assert.equal(Object.values(GROUPS).reduce((n, g) => n + g.verbs.length, 0), 16) // counter-probe: off 本字面量是允许命令总数（16 条），不是席位数
  assert.equal(GROUPS['check.local'], undefined)
})

test('缺 layer → GroupLayerMissing', () => {
  assert.throws(() => validateCommandLayers({ a: { verbs: ['x'] } }), (e) => (e as CodedError).code === 'GroupLayerMissing')
})

test('非法 layer → GroupLayerInvalid', () => {
  assert.throws(() => validateCommandLayers({ a: { layer: 'prod', verbs: ['x'] } }), (e) => (e as CodedError).code === 'GroupLayerInvalid')
})

test('同组两 layer → GroupMixedLayer', () => {
  assert.throws(() => validateCommandLayers({ a: { layer: ['dev', 'run'], verbs: ['x'] } }), (e) => (e as CodedError).code === 'GroupMixedLayer')
})

test('空 verbs → GroupEmpty', () => {
  assert.throws(() => validateCommandLayers({ a: { layer: 'run', verbs: [] } }), (e) => (e as CodedError).code === 'GroupEmpty')
})

test('verb 跨组 → VerbDuplicated', () => {
  assert.throws(() => validateCommandLayers({
    a: { layer: 'run', verbs: ['git status'] },
    b: { layer: 'dev', verbs: ['git status'] },
  }), (e) => (e as CodedError).code === 'VerbDuplicated')
})

test('R12 verbs 仍是字符串', () => {
  for (const g of Object.values(GROUPS)) for (const v of g.verbs) assert.equal(typeof v, 'string')
})

test('layer 为 null / 空数组 → Invalid（不误报 Mixed）', () => {
  for (const bad of [null, []]) {
    assert.throws(() => validateCommandLayers({ a: { layer: bad, verbs: ['x'] } }),
      (e) => (e as CodedError).code === 'GroupLayerInvalid', `${JSON.stringify(bad)} 应报 Invalid`)
  }
  assert.doesNotThrow(() => validateCommandLayers({ a: { layer: ['dev', 'dev'], verbs: ['x'] } }))
})

test('报码优先级冻结：Missing > Invalid > Mixed > Empty > Duplicated', () => {
  // 组序反着放：先把 Invalid / Empty / 重复排在前面，仍应先报 Missing
  assert.throws(() => validateCommandLayers({
    a: { layer: 'prod', verbs: ['x'] },
    b: { layer: 'run', verbs: [] },
    c: { verbs: ['y'] },
  }), (e) => (e as CodedError).code === 'GroupLayerMissing')
  assert.throws(() => validateCommandLayers({
    a: { layer: 'run', verbs: [] },
    b: { layer: ['dev', 'run'], verbs: ['y'] },
    c: { layer: 'prod', verbs: ['z'] },
  }), (e) => (e as CodedError).code === 'GroupLayerInvalid')
  assert.throws(() => validateCommandLayers({
    a: { layer: 'run', verbs: [] },
    b: { layer: ['dev', 'run'], verbs: ['y'] },
  }), (e) => (e as CodedError).code === 'GroupMixedLayer')
})

test('TC-006 六个新码全部登记为 exit 1', () => {
  for (const code of ['GroupLayerMissing', 'GroupLayerInvalid', 'GroupMixedLayer', 'GroupEmpty',
    'VerbDuplicated', 'NonRunGroupGranted']) {
    assert.equal(exitCodeFor(code), 1, `${code} 未登记进 EXIT 表`)
  }
})
