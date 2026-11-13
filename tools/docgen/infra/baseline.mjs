// infra/baseline.mjs —— 模型基线生成/比对（spec §4.5）
// 基线是快照里 kind.baseline.fields 指定的键；缺失或不等一律 Mismatch（1）。
import { existsSync, writeFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { dataRoot, loadModel, readAux, readJson } from './load.mjs'
import { renderModel } from './render.mjs'

const json = (v) => JSON.stringify(v)

function pick(snapshot, fields) {
  const out = {}
  for (const f of fields) out[f] = snapshot?.[f]
  return out
}

export function baselinePath(kind, id) {
  const root = dataRoot(kind)
  return existsSync(join(root, id, 'index.json')) ? join(root, id, '_baseline.json') : join(root, `${id}._baseline.json`)
}

export function snapshot(kind, id) {
  const root = dataRoot(kind)
  const modelPath = existsSync(join(root, id, 'index.json')) ? join(root, id, 'index.json') : join(root, `${id}.json`)
  const testcase = readAux(kind, id, 'testcase')
  const model = loadModel(kind, id)
  if (kind.baseline?.snapshot) {
    return kind.baseline.snapshot({
      kind,
      id,
      model,
      modelPath,
      testcase,
      testcasePath: testcase === null ? null : (existsSync(join(root, id, 'testcase.json')) ? join(root, id, 'testcase.json') : join(root, `${id}.testcase.json`)),
      render: () => renderModel(kind, id),
    })
  }
  return model
}

function atomicWrite(path, text) {
  const tmp = `${path}.tmp-${process.pid}`
  writeFileSync(tmp, text, 'utf8')
  renameSync(tmp, path)
}

export function baselineWrite(kind, id) {
  const path = baselinePath(kind, id)
  atomicWrite(path, JSON.stringify(snapshot(kind, id), null, 2) + '\n')
  return path
}

export function baselineCheck(kind, id) {
  const path = baselinePath(kind, id)
  if (!existsSync(path)) return [{ code: 'Mismatch', file: path, message: '基线缺失' }]
  const frozen = readJson(path)
  const current = pick(snapshot(kind, id), kind.baseline?.fields ?? [])
  const bad = Object.keys(current).filter((k) => json(current[k]) !== json(frozen?.[k]))
  return bad.length ? [{ code: 'Mismatch', file: path, message: `基线漂移：${bad.join(',')}` }] : []
}
