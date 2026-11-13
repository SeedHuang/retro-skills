#!/usr/bin/env node
// 基线重生成 / 校验：jsons/<seat>/index.json + jsons/_shared.json → jsons/<seat>/_baseline.json
// 用法：--seat <名> | --all；--check 只读比对（不写盘）；--root <仓根> 重定向（测试用）
// 语义与写盘都由 infra/baseline（kind.baseline.snapshot）驱动，本文件只保留 CLI 形态。
import { readdirSync, existsSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { verify, anyError } from '../verify-models.mjs'
import { kind as agentKind } from '../kind.mjs'
import { baselineWrite, baselineCheck } from '../../../infra/baseline.mjs'
import { readJson } from '../../../infra/load.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(here, '..', '..', '..', '..', '..')
const args = process.argv.slice(2)
const has = (f) => args.includes(f)
const val = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null }
const root = resolve(val('--root') || REPO)
const jsons = join(root, 'tools', 'docgen', 'models', 'agents', 'jsons')
const seatArg = val('--seat')
const all = has('--all')
const check = has('--check')

if (!existsSync(jsons)) { console.error(`jsons 目录不存在：${jsons}`); process.exit(2) }
let seats
if (seatArg) seats = [seatArg]
else if (all) seats = readdirSync(jsons, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('_')).map((e) => e.name).sort()
else { console.error('用法：--seat <名> | --all [--check] [--root <仓根>]'); process.exit(2) }

const shared = readJson(join(jsons, '_shared.json'))
const kind = { ...agentKind, dir: join(root, 'tools', 'docgen', 'models', 'agents') }
const errs = []
const bad = []
for (const seat of seats) {
  const idx = join(jsons, seat, 'index.json')
  if (!existsSync(idx)) { errs.push(`${seat}: 缺 index.json`); continue }
  const r = verify(seat, { modelPath: idx, baseline: false, shared })
  if (anyError(r)) { errs.push(`${seat}: verify 失败 ${JSON.stringify(r).slice(0, 200)}`); continue }
  if (check) { if (baselineCheck(kind, seat).length) bad.push(seat); continue }
  try { baselineWrite(kind, seat) } catch (e) { errs.push(`${seat}: 写基线失败 ${e.message}`) }
}
if (errs.length) { console.error(errs.join('\n')); process.exit(1) }

if (check) {
  if (bad.length) { console.error(`基线不一致：${bad.join(',')}`); process.exit(1) }
  console.log(`update-baseline: ${seats.length} 席一致`)
  process.exit(0)
}
console.log(`update-baseline: 写入 ${seats.length} 席`)
