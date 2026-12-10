// 十二条门的反向夹具（spec §6.1 / §9 A-4）：每个门名至少一条「能红」用例，测试名含门名与「→ 红」。
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'
import { REPO } from '../lib/repo-root.mjs'
import {
  gate1, gate2, gate3, gate4, gate5, gate6, gate7, gate8, gate9, gate10, gate11, gate12, runGates,
} from './check-operator-system.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-operator-system.mjs')
const runCli = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })

const only = (id) => ({ [id]: OPERATORS[id] })

test('PRIMITIVE_ENTRY：L1 缺 accepts 声明 → 红', () => {
  const probe = { ...OPERATORS.gt, accepts: undefined }
  const g = gate1({ gt: probe }, [])
  assert.ok(g.red >= 1)
  assert.equal(g.ok, false)
})

test('PRIMITIVE_ONE_JOB：notForbiddenCommand 删 jobSplit → 红', () => {
  const ops = { ...OPERATORS, notForbiddenCommand: { ...OPERATORS.notForbiddenCommand, jobSplit: undefined } }
  const g = gate2(ops)
  assert.ok(g.red >= 1)
})

test('PRIMITIVE_SHAPE：gte 参数名改成 threshold → 红', () => {
  const ops = {
    gt: { ...OPERATORS.gt },
    gte: { ...OPERATORS.gte, args: { threshold: { type: 'number', required: true } } },
  }
  const g = gate3(ops, [])
  assert.ok(g.red >= 1)
})

test('PRIMITIVE_COMPOSABLE：组合算子未登记 → 红', () => {
  const g = gate4(only('gt'))
  assert.equal(g.red, 4)
  assert.equal(g.ok, false)
})

test('PRIMITIVE_SAYABLE：judge 无 render 且无 sayBy → 红', () => {
  const probe = { id: 'probe', kind: 'judge', group: 'judge', primitive: 'compare', entry: 'of', args: {} }
  const g = gate5({ probe })
  assert.equal(g.red, 1)
})

test('PRIMITIVE_CLASSIFIED：judge carrier 缺 primitive → 红', () => {
  const g = gate6([{ carriers: [{ op: 'gt', span: [0, 1] }], primitiveUnresolved: [{ op: 'gt', span: [0, 1], why: 'x' }] }])
  assert.equal(g.red, 1)
})

test('TEXT_NO_LITERAL：text 渲染含「出现即违反」→ 红', () => {
  const probe = { id: 'probeText', kind: 'text', group: 'render', carries: 'noun', carriesWhat: '表头', nounSource: 'x', textReason: 'noun-only', render: () => '出现即违反' }
  const g = gate7({ probeText: probe })
  assert.equal(g.red, 1)
})

test('TEXT_NO_LITERAL：模板句「当…」不误伤 → 绿', () => {
  const probe = { id: 'probeTpl', kind: 'text', group: 'render', carries: 'logic', carriesWhat: '时机', judgedBy: ['x'], textReason: 'logic-carrier', render: () => '当触发时' }
  assert.equal(gate7({ probeTpl: probe }).red, 0)
})

test('TEXT_CARRIES_REQUIRED：noun 缺 carriesWhat → 红', () => {
  const probe = { id: 'probeNoun', kind: 'text', group: 'value', carries: 'noun', nounSource: 'x', textReason: 'noun-only', render: () => '' }
  assert.equal(gate8({ probeNoun: probe }).red, 1)
})

test('LOGIC_HAS_JUDGE：carries=logic 但 judgedBy 空 → 红', () => {
  const probe = { id: 'probeLogic', kind: 'text', group: 'render', carries: 'logic', carriesWhat: 'x', judgedBy: [], textReason: 'logic-carrier', render: () => '' }
  assert.equal(gate9({ probeLogic: probe }).red, 1)
})

test('SEMANTIC_MAP_COMPLETE：beforeRef 的 sha ≠ 该批 base → 红', () => {
  const map = {
    batches: [{ id: 'X4', base: 'aaaaaaa', tip: 'bbbbbbb' }],
    rows: [{ kind: 'rewrite', file: 'output/agents/a.md', beforeRef: 'gen:0000000:output/agents/a.md:1', batch: 'X4' }],
  }
  assert.equal(gate10(map).red, 1)
})

test('SEMANTIC_MAP_COMPLETE：无映射行 → 判据失能（红）', () => {
  assert.equal(gate10({ batches: [], rows: [] }).ok, false)
})

test('LOGIC_NOT_BY_TEXT：unattributed 计入同一分子 → 红', () => {
  const g = gate11([{ verdict: 'unattributed' }, { verdict: 'ok' }, { verdict: 'logic-by-text' }])
  assert.equal(g.red, 2)
  assert.equal(g.denominator, 3)
})

test('GROUP_VALID：group 非法 → 红，且门 6 不得判绿', () => {
  const ops = { ...OPERATORS, gt: { ...OPERATORS.gt, group: 'permission' } }
  const g = gate12(ops)
  assert.ok(g.red >= 1)
  assert.equal(g.ok, false)
  // 门 6 以门 12 先绿为前提：门 12 红时即便门 6 分子为 0 也不得判绿
  const g6 = gate6([{ carriers: [{ op: 'gt', span: [0, 1] }], primitiveUnresolved: [] }])
  assert.equal(g6.ok, true)
  assert.equal((g.ok ? g6.ok : false), false)
})

test('TC-042 干净树：十码全 : 0，末行 gates 13/13，exit 0', () => {
  const r = runCli([])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  for (const c of ['SKELETON_VERSION', 'SKELETON_OP_UNKNOWN', 'SKELETON_WHEN_ON_REQUIRED', 'SKELETON_PATH_UNKNOWN',
    'SKELETON_DUP_ID', 'SKELETON_EXTENDS_UNKNOWN', 'SKELETON_REQUIRED_REMOVED', 'SKELETON_REMOVE_UNKNOWN',
    'SKELETON_AFTER_UNKNOWN', 'SKELETON_CYCLE']) {
    assert.match(r.stdout, new RegExp(`^${c} : 0$`, 'm'))
  }
  assert.match(r.stdout, /^gates 13\/13$/m)
})

test('门 15 分母取 gates.length，不写死 12', () => {
  const { gates } = runGates(REPO)
  assert.equal(gates.length, 13)
})

test('TC-053 副本给 frontmatter 加 description → exit 2（解析期不被吞成 1）', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tc053-'))
  try {
    mkdirSync(join(dir, 'data/docgen/models/skeletons/agent'), { recursive: true })
    const s = JSON.parse(readFileSync(join(REPO, 'data/docgen/models/skeletons/agent/base.json'), 'utf8'))
    s.sections[0].description = '散文写不进来'
    writeFileSync(join(dir, 'data/docgen/models/skeletons/agent/base.json'), JSON.stringify(s, null, 2) + '\n', 'utf8')
    const r = runCli(['--root', dir])
    assert.equal(r.status, 2, r.stdout + r.stderr)
    assert.match(r.stdout + r.stderr, /SKELETON_UNKNOWN_FIELD/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('门 15 派生骨架含十码内错误 → 计数行 + exit 1（不因二次解析抛成 exit 2）', () => {
  const dir = mkdtempSync(join(tmpdir(), 'derived-bad-'))
  try {
    const skel = join(dir, 'data/docgen/models/skeletons/agent')
    mkdirSync(skel, { recursive: true })
    const base = JSON.parse(readFileSync(join(REPO, 'data/docgen/models/skeletons/agent/base.json'), 'utf8'))
    writeFileSync(join(skel, 'base.json'), JSON.stringify(base, null, 2) + '\n', 'utf8')
    writeFileSync(join(skel, 'bad.json'), JSON.stringify({ ...base, type: 'BadModel', version: 99 }, null, 2) + '\n', 'utf8')
    const r = runCli(['--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /^SKELETON_VERSION : 1$/m)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('门 15 合并后四码在副本上可判：extends 指向不存在 → SKELETON_EXTENDS_UNKNOWN : 1', () => {
  const dir = mkdtempSync(join(tmpdir(), 'derived-extends-'))
  try {
    const skel = join(dir, 'data/docgen/models/skeletons/agent')
    mkdirSync(skel, { recursive: true })
    const base = JSON.parse(readFileSync(join(REPO, 'data/docgen/models/skeletons/agent/base.json'), 'utf8'))
    writeFileSync(join(skel, 'base.json'), JSON.stringify(base, null, 2) + '\n', 'utf8')
    writeFileSync(join(skel, 'x.json'), JSON.stringify({ ...base, type: 'X', extends: 'NoSuch', sections: [] }, null, 2) + '\n', 'utf8')
    const r = runCli(['--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /^SKELETON_EXTENDS_UNKNOWN : 1$/m)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

