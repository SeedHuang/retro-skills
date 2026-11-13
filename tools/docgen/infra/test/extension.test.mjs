// A8 扩展点：空插件夹具走通 load/render/verify/baseline/gate，且不改 infra 树（spec 附录 B / TC-19、TC-30–32）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { kind } from './fixtures/skill-kind/kind.mjs'
import { loadModel } from '../load.mjs'
import { renderModel } from '../render.mjs'
import { verifyModel, validateModel } from '../verify.mjs'
import { baselineCheck } from '../baseline.mjs'
import { gate } from '../gate.mjs'

test('空插件夹具：五个函数全跑通', () => {
  assert.equal(loadModel(kind, 'demo').id, 'demo')
  const r = renderModel(kind, 'demo')
  assert.equal(r.type, 'DemoModel')
  assert.equal(r.text, '# demo\ndemo')
  assert.deepEqual(verifyModel(kind, 'demo').findings, [])
  assert.deepEqual(validateModel(kind, 'demo'), verifyModel(kind, 'demo').findings)
  assert.deepEqual(baselineCheck(kind, 'demo'), [])
  assert.ok(Array.isArray(gate([kind])))
})

test('扩展点不写盘：跑前跑后 git status --porcelain tools/docgen/infra 不变', () => {
  const cwd = join(import.meta.dirname, '..', '..', '..', '..')
  const status = () => spawnSync('git', ['status', '--porcelain', 'tools/docgen/infra'], { encoding: 'utf8', cwd })
  const before = status()
  assert.equal(before.status, 0, before.stderr)
  renderModel(kind, 'demo')
  verifyModel(kind, 'demo')
  baselineCheck(kind, 'demo')
  gate([kind])
  const after = status()
  assert.equal(after.status, 0, after.stderr)
  assert.equal(after.stdout, before.stdout)
})
