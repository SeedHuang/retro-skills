// 结构化门（spec §7.4 / §8.1）：形态 / 登记 / 参数 / 裸串 / 覆盖 / 双源 / 正交，一次遍历收 findings
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { scanDocNodes, summarize, refsOf } from './check-doc-nodes.mjs'
import { walk } from '../../../src/docgen/models/shared/walk.ts'

/** 夹具根的参数模式档：缺它时门必红（`BAD_ARG:doc-node.paramMode`），故每个临时根都要写 */
const writeSchema = (root, paramMode = 'legacy') => {
  mkdirSync(join(root, 'data/docgen/schema'), { recursive: true })
  writeFileSync(join(root, 'data/docgen/schema/doc-node.json'), JSON.stringify({ paramMode }))
}

test('doc-node.json 缺失 → exit 1 且 BAD_ARG:doc-node.paramMode', () => {
  const root = mkdtempSync(join(tmpdir(), 'doc-nodes-'))
  try {
    const r = spawnSync(process.execPath, ['scripts/common/checks/check-doc-nodes.mjs', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stderr, /BAD_ARG:doc-node\.paramMode/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('paramMode 非法值 → exit 1 且 BAD_ARG:doc-node.paramMode', () => {
  const root = mkdtempSync(join(tmpdir(), 'doc-nodes-'))
  try {
    writeSchema(root, 'loose')
    const r = spawnSync(process.execPath, ['scripts/common/checks/check-doc-nodes.mjs', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stderr, /BAD_ARG:doc-node\.paramMode/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('ok 行含全部计数键且逐项为 0（干净模型）', () => {
  const out = summarize([{ name: 'probe', findings: [] }])
  assert.match(out, /^check-doc-nodes ok（1 个模型 \/ NODE_TEXT_LEAK=0 UNKNOWN_LAYOUT=0 UNKNOWN_NODE=0 UNKNOWN_OPERATOR=0 BAD_ARG=0 DUAL_SOURCE=0 OP_DUPLICATE=0 UNKNOWN_VERSION=0 BAD_OP_NODE=0 DEPTH_EXCEEDED=0）$/)
})

test('裸字符串 → PROSE_VALUE，且计数键随之变 1', () => {
  const f = scanDocNodes({ seat: { description: { layout: 'sentence', children: ['由'] } }, schemaVersion: 2 })
  assert.ok(f.some((x) => x.startsWith('PROSE_VALUE:')), f.join(';'))
  assert.match(summarize([{ name: 'p', findings: f }]), /NODE_TEXT_LEAK=1/)
})

test('双源 / 未知版本 / coverage', () => {
  assert.ok(scanDocNodes({ seat: { description: { parts: [], layout: 'sentence', children: [] } } }).some((x) => x.startsWith('DUAL_SOURCE:')))
  assert.ok(scanDocNodes({ schemaVersion: 3 }).some((x) => x.startsWith('UNKNOWN_VERSION:3')))
})

test('ref 上下文齐全：合法 ref 不报 BAD_ARG，越界 ref 报', () => {
  const shared = { actions: { verify: '行为核实' } }
  const model = { seat: { triggers: [{ id: 't1', timing: {}, objects: ['spec'], perspective: 'qa' }] } }
  const ctx = {
    knownOp: () => true,
    opSchema: () => ({ by: { type: 'ref', namespace: 'seat', required: true } }),
    vocab: (t, k) => (shared[t] ?? {})[k] ?? k,
    refs: refsOf(model, shared),
  }
  const okNode = [{ op: 'probe', args: { by: 'seat.reviewer-ai' } }]
  assert.deepEqual(walk(okNode, ctx).findings.filter((f) => f.startsWith('BAD_ARG')), [])
  const badNode = [{ op: 'probe', args: { by: 'seat.ghost' } }]
  assert.ok(walk(badNode, ctx).findings.some((f) => f.startsWith('BAD_ARG')))
})

test('逐席子集行带 model=<id>', () => {
  assert.match(summarize([{ name: 'detective-observer', findings: [] }], 'detective-observer'),
    /^check-doc-nodes ok（1 个模型 \/ model=detective-observer NODE_TEXT_LEAK=0 /)
})

test('扫描 0 个模型 → 抛错（CLI 判 exit 1）', () => {
  assert.throws(() => summarize([]), /扫描 0 个模型/)
})

test('CLI 端到端：opNode 位放非算子对象 → exit 1 且 stderr 带 BAD_OP_NODE', () => {
  const root = mkdtempSync(join(tmpdir(), 'doc-nodes-'))
  try {
    const jsons = join(root, 'data/docgen/models/agents/jsons')
    mkdirSync(join(jsons, 'badnode'), { recursive: true })
    writeSchema(root)
    writeFileSync(join(jsons, '_shared.json'), '{}')
    writeFileSync(join(jsons, 'badnode/index.json'), JSON.stringify({
      schemaVersion: 2,
      seat: { description: { layout: 'sentence', children: [{ op: 'whenEmpty', args: { of: 'record.r', then: { foo: 1 } } }] } },
    }))
    const r = spawnSync(process.execPath, ['scripts/common/checks/check-doc-nodes.mjs', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stderr, /BAD_OP_NODE:/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI 端到端：干净夹具 → exit 0，ok 行含两个新计数键（证明键存在）', () => {
  const root = mkdtempSync(join(tmpdir(), 'doc-nodes-'))
  try {
    const jsons = join(root, 'data/docgen/models/agents/jsons')
    mkdirSync(join(jsons, 'clean'), { recursive: true })
    writeSchema(root)
    writeFileSync(join(jsons, '_shared.json'), '{}')
    writeFileSync(join(jsons, 'clean/index.json'), JSON.stringify({ schemaVersion: 2, seat: { description: { layout: 'sentence', children: [] } } }))
    const r = spawnSync(process.execPath, ['scripts/common/checks/check-doc-nodes.mjs', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.match(r.stdout, /BAD_OP_NODE=0 DEPTH_EXCEEDED=0/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('sections 段节点树也走同一套校验（P4 按段迁移）', () => {
  const layout = scanDocNodes({ sections: { frontmatter: { layout: 'ghost' } } })
  assert.ok(layout.some((x) => x.startsWith('UNKNOWN_LAYOUT:ghost')), layout.join(';'))
  const prose = scanDocNodes({ sections: { frontmatter: { layout: 'sentence', children: ['由'] } } })
  assert.ok(prose.some((x) => x.startsWith('PROSE_VALUE:')), prose.join(';'))
})

test('CLI 端到端：夹具根上注入未登记布局 → exit 1 且 stderr 带 UNKNOWN_LAYOUT（finding→退出码这条链）', () => {
  const root = mkdtempSync(join(tmpdir(), 'doc-nodes-'))
  try {
    const jsons = join(root, 'data/docgen/models/agents/jsons')
    mkdirSync(join(jsons, 'ghost'), { recursive: true })
    writeSchema(root)
    writeFileSync(join(jsons, '_shared.json'), '{}')
    writeFileSync(join(jsons, 'ghost/index.json'), JSON.stringify({ schemaVersion: 2, seat: { description: { layout: 'ghost' } } }))
    const r = spawnSync(process.execPath, ['scripts/common/checks/check-doc-nodes.mjs', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stderr, /UNKNOWN_LAYOUT:ghost/)
    assert.equal(/^check-doc-nodes ok/m.test(r.stdout), false, '红行不得同时打印 ok 行')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// R2 收口：模型级各码走同一条 CLI 链（operator 表级两码由 assertOrthogonal 单测覆盖）
const FIXTURES = {
  ghost: { schemaVersion: 2, seat: { description: { layout: 'ghost' } } },
  both: { schemaVersion: 2, seat: { description: { layout: 'sentence', op: 'dispatch', args: { by: 'shared.schedules.speaker', do: 'shared.actions.verify' } } } },
  badarg: { schemaVersion: 2, seat: { description: { layout: 'sentence', children: [{ op: 'dispatch', args: { by: 123, do: 'shared.actions.verify' } }] } } },
  badref: { schemaVersion: 2, seat: { description: { layout: 'sentence', children: [{ op: 'dispatch', args: { by: 'shared.nope', do: 'shared.actions.verify' } }] } } },
  prose: { schemaVersion: 2, seat: { description: { layout: 'sentence', children: ['由'] } } },
  dual: { schemaVersion: 2, seat: { description: { layout: 'sentence', parts: [], children: [] } } },
  unknownop: { schemaVersion: 2, seat: { description: { layout: 'sentence', children: [] } }, records: { r: { shape: [{ when: { op: 'ghostOp' } }] } } },
  v1: { schemaVersion: 1, seat: { description: { parts: [] } } },
}

test('CLI 端到端：七类模型级失败面同批注入 → stderr 逐条命中、exit 1、无 ok 行', () => {
  const root = mkdtempSync(join(tmpdir(), 'doc-nodes-'))
  try {
    const jsons = join(root, 'data/docgen/models/agents/jsons')
    mkdirSync(jsons, { recursive: true })
    writeSchema(root)
    writeFileSync(join(jsons, '_shared.json'), '{}')
    for (const [id, model] of Object.entries(FIXTURES)) {
      mkdirSync(join(jsons, id), { recursive: true })
      writeFileSync(join(jsons, id, 'index.json'), JSON.stringify(model))
    }
    const r = spawnSync(process.execPath, ['scripts/common/checks/check-doc-nodes.mjs', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 1, r.stdout + r.stderr)
    for (const re of [/UNKNOWN_LAYOUT:ghost/, /UNKNOWN_NODE:/, /BAD_ARG:/, /PROSE_VALUE:/, /DUAL_SOURCE:seat\.description/, /UNKNOWN_OPERATOR:records\.r\.shape\[0\]\.when:ghostOp/, /UNKNOWN_VERSION:1/]) {
      assert.match(r.stderr, re)
    }
    assert.equal(/^check-doc-nodes ok/m.test(r.stdout), false, '红行不得同时打印 ok 行')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
