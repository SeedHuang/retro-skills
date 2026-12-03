import test from 'node:test'
import assert from 'node:assert/strict'
import { scanWaivers, applyWaivers, parseArgs, scanOrphans } from './check-waivers.mjs'

const FILE = 'data/docgen/models/agents/jsons/x/index.json'
/** 合法豁免的最小面：六字段齐、未过期、id 是完整 finding、file 指向当前模型 */
const w = (over = {}) => ({ id: 'UNKNOWN_KEY:a', rule: 'doc-nodes', file: FILE, owner: 'x', reason: 'r', expiresAt: '2999-01-01', ...over })

test('豁免四负一正', () => {
  assert.ok(scanWaivers([w({ expiresAt: '2000-01-01' })]).some((e) => e.startsWith('WAIVER_EXPIRED:')))
  assert.ok(scanWaivers([w({ reason: '' })]).some((e) => e.startsWith('WAIVER_INCOMPLETE:')))
  assert.ok(scanWaivers([w({ owner: '' })]).some((e) => e.startsWith('WAIVER_INCOMPLETE:')))
  assert.ok(scanWaivers([w({ expiresAt: '' })]).some((e) => e.startsWith('WAIVER_INCOMPLETE:')))
  assert.deepEqual(applyWaivers(['UNKNOWN_KEY:a'], [w()], { file: FILE }), [])
})

// spec §5 边界：豁免过期即红，且不再享有豁免效力（不能靠过期条目把 finding 吞掉）
test('过期豁免不生效：finding 原样留下', () => {
  const expired = [w({ expiresAt: '2000-01-01' })]
  assert.deepEqual(applyWaivers(['UNKNOWN_KEY:a'], expired, { file: FILE }), ['UNKNOWN_KEY:a'])
})

test('空清单不误报；未命中的 finding 不被动', () => {
  assert.deepEqual(scanWaivers([]), [])
  assert.deepEqual(applyWaivers(['UNKNOWN_KEY:b'], [w()], { file: FILE }), ['UNKNOWN_KEY:b'])
})

// R1 收口（第一步）：裸码前缀的豁免既不生效，也在登记侧判红
test('裸码前缀豁免不生效 → WAIVER_INVALID_ID', () => {
  const bare = [w({ id: 'UNKNOWN_NODE' })]
  assert.deepEqual(applyWaivers(['UNKNOWN_NODE:seat.description'], bare, { file: FILE }), ['UNKNOWN_NODE:seat.description'])
  assert.ok(scanWaivers(bare).some((e) => e.startsWith('WAIVER_INVALID_ID:UNKNOWN_NODE')), scanWaivers(bare).join(';'))
})

test('完整 finding 的豁免只吞它自己', () => {
  const one = [w({ id: 'UNKNOWN_NODE:seat.description' })]
  assert.deepEqual(applyWaivers(['UNKNOWN_NODE:seat.description', 'UNKNOWN_NODE:other'], one, { file: FILE }), ['UNKNOWN_NODE:other'])
})

// R1 收口（第二步，方案 A）：file 参与匹配——同一条 finding 在别的文件里不被吞
test('同 id 跨文件不生效；路径分隔符差异不影响命中；缺 file 一律不生效', () => {
  const waivers = [w({ id: 'UNKNOWN_NODE:seat.description' })]
  const other = 'data/docgen/models/agents/jsons/y/index.json'
  assert.deepEqual(applyWaivers(['UNKNOWN_NODE:seat.description'], waivers, { file: other }), ['UNKNOWN_NODE:seat.description'])
  assert.deepEqual(applyWaivers(['UNKNOWN_NODE:seat.description'], waivers, { file: FILE.replace(/\//g, '\\') }), [])
  assert.deepEqual(applyWaivers(['UNKNOWN_NODE:seat.description'], waivers), ['UNKNOWN_NODE:seat.description'])
})

// P4 孤儿对账（spec §6.4 / TC-031 / TC-033 / TC-037）：`(code,file)` 不在过滤前全集 → WAIVER_ORPHAN
test('孤儿豁免：全集里找不到同 id 同 file → WAIVER_ORPHAN', () => {
  const ws = [w({ id: 'UNKNOWN_KEY:a' })]
  assert.deepEqual(scanOrphans(ws, []), ['WAIVER_ORPHAN:UNKNOWN_KEY:a'])
  assert.deepEqual(scanOrphans(ws, [{ code: 'UNKNOWN_KEY:a', file: FILE }]), [])
  // file 不符也算孤儿（与 applyWaivers 三件同一口径）
  assert.deepEqual(scanOrphans(ws, [{ code: 'UNKNOWN_KEY:a', file: 'other/x.json' }]), ['WAIVER_ORPHAN:UNKNOWN_KEY:a'])
})

test('M0 参数：--root / --findings / --run 解析与缺值拒绝', () => {
  assert.deepEqual(parseArgs(['--root', 'tmp/copy', '--findings', 'tmp/f.jsonl', '--run', 'r-1']), {
    root: 'tmp/copy', findings: 'tmp/f.jsonl', run: 'r-1',
  })
  assert.equal(parseArgs([]).root.length > 0, true)
  assert.deepEqual(parseArgs(['--bogus', 'x']), { root: parseArgs([]).root, findings: null, run: null })
  assert.throws(() => parseArgs(['--root']), (e) => e.exitCode === 2)
  assert.throws(() => parseArgs(['--findings', '--run', 'r-1']), (e) => e.exitCode === 2)
})
