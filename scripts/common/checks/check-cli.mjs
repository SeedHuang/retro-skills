// 六个检查器共用 CLI 层（spec §3.1 约定 1/2/4）：解析 → 计数 → 输出 `CODE : n` → 退出码 0/1/2。
// 本文件不定义任何失败码含义；含义单源在 skills/modeling-conventions/references/conclusions.md。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'

const CARRIERS = ['agent', 'rule']
const GATES = ['G1', 'G2', 'G3', 'G4a']

const tagged = (msg, exitCode) => Object.assign(new Error(msg), { exitCode })
export const badArgs = (msg) => tagged(msg, 2)
export const missingDep = (msg) => tagged(msg, 1)

/** 严格旗标解析：只认各器声明的开关，其余一律 exit 2（不把「没跑」记成「0 违规」） */
export function parseArgs(argv, { carrier = false, carrierDefault = null, run = false, tier = false, gate = false } = {}) {
  const out = { report: false, run: false, carrier: carrierDefault, tier: null, gate: null, root: REPO }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    const value = () => {
      const v = argv[i + 1]
      if (v === undefined || v === '' || v.startsWith('--')) throw badArgs(`${a} 缺值`)
      i += 1
      return v
    }
    if (a === '--report') { out.report = true; continue }
    if (a === '--run' && run) { out.run = true; continue }
    if (a === '--carrier' && carrier) {
      const v = value()
      if (!CARRIERS.includes(v)) throw badArgs(`CARRIER_INVALID: ${v}`)
      out.carrier = v
      continue
    }
    if (a === '--tier' && tier) { out.tier = value(); continue }
    if (a === '--gate' && gate) {
      const v = value()
      if (!GATES.includes(v)) throw badArgs(`GATE_INVALID: ${v}`)
      out.gate = v
      continue
    }
    if (a === '--root') { out.root = value(); continue }
    throw badArgs(`未知参数：${a}`)
  }
  if (carrier && !out.carrier) throw badArgs('--carrier 必填（agent|rule）')
  return out
}

/** 载体 → 模型目录（仓内相对路径）：唯一映射，`seatsOf` 与各器的 `scan_scope` 共用，避免两处写法漂 */
export const jsonsRel = (carrier) => `data/docgen/models/${carrier === 'rule' ? 'rules' : 'agents'}/jsons`

const jsonsDir = (root, carrier) => join(root, jsonsRel(carrier))

/** 席集合：目录下有 index.json 的席，按名字排序（席位集合不写死，防硬编码漂移） */
export function seatsOf(root, carrier) {
  const dir = jsonsDir(root, carrier)
  if (!existsSync(dir)) throw missingDep(`${dir} 不存在，先跑 agents:generate / rules:generate`)
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .filter((s) => existsSync(join(dir, s, 'index.json')))
    .sort()
}

export function modelOf(root, carrier, seat) {
  return JSON.parse(readFileSync(join(jsonsDir(root, carrier), seat, 'index.json'), 'utf8'))
}

/** 输出契约：每码独占一行 `CODE : n`；末行 scan_scope / 计数（默认 seats_scanned，非席扫描的器可改名）；退出码按 required 与 --report 定 */
export function finish({ codes, required, report, seatCount, scope, extra = [], countLabel = 'seats_scanned' }) {
  for (const [code, n] of Object.entries(codes)) console.log(`${code} : ${n}`)
  for (const line of extra) console.log(line)
  console.log(`scan_scope=${scope} ${countLabel}=${seatCount}`)
  const red = required.filter((c) => (codes[c] ?? 0) > 0)
  process.exitCode = report ? 0 : (red.length > 0 ? 1 : 0)
}

export function fail(e) {
  console.error(String(e.message).split(/\r?\n/)[0])
  process.exitCode = e.exitCode === 2 ? 2 : 1
}
