// infra/baseline.mjs —— 模型基线生成/比对（spec §4.5）
// 基线是快照里 kind.baseline.fields 指定的键；缺失或不等一律 Mismatch（1）。
import { existsSync } from 'node:fs'
import { writeFileAtomic } from '@seedhuang/retro-skills-utils/fs/atomic-write'
import { join } from 'node:path'
import { dataRoot, loadModel, readAux, readJson } from './load.ts'
import { renderModel } from './render.ts'
import type { ValueBase, ValueRecord } from '../models/shared/operators.ts'

// kind 声明的最小面（本模块只读这几项；`layout` 供 render 侧分段）
interface KindDecl {
  name: string
  dir: string
  dataDir: string
  shared?: string | null
  layout: (type: string) => string[]
  baseline?: { fields?: string[]; snapshot?: (ctx: SnapshotContext) => ValueRecord } | null
}

// 快照入参：基线钩子只读这几项（由本模块组好传下去）
interface SnapshotContext {
  kind: KindDecl
  id: string
  model: ValueRecord
  modelPath: string
  testcase: ValueRecord | null
  testcasePath: string | null
  render: () => { type: string | null; text: string; lines: number }
}

// 基线比对结论
interface BaselineFinding { code: string; file: string; message: string }

const json = (v: ValueBase | null | undefined): string => JSON.stringify(v)

function pick(snapshot: ValueRecord | undefined, fields: string[]): ValueRecord {
  const out: ValueRecord = {}
  for (const f of fields) out[f] = snapshot?.[f]
  return out
}

export function baselinePath(kind: KindDecl, id: string): string {
  const root = dataRoot(kind)
  return existsSync(join(root, id, 'index.json')) ? join(root, id, '_baseline.json') : join(root, `${id}._baseline.json`)
}

export function snapshot(kind: KindDecl, id: string): ValueRecord {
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

export function baselineWrite(kind: KindDecl, id: string): string {
  const path = baselinePath(kind, id)
  writeFileAtomic(path, JSON.stringify(snapshot(kind, id), null, 2) + '\n')
  return path
}

export function baselineCheck(kind: KindDecl, id: string): BaselineFinding[] {
  const path = baselinePath(kind, id)
  if (!existsSync(path)) return [{ code: 'Mismatch', file: path, message: '基线缺失' }]
  const frozen = readJson(path)
  const current = pick(snapshot(kind, id), kind.baseline?.fields ?? [])
  const bad = Object.keys(current).filter((k) => json(current[k]) !== json(frozen?.[k]))
  return bad.length ? [{ code: 'Mismatch', file: path, message: `基线漂移：${bad.join(',')}` }] : []
}
