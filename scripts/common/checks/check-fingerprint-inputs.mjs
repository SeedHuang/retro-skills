// 外部输入登记门（观察期）：扫 scripts/**/*.mjs 与 src/**/*.ts 里出现的外部命令与环境变量，
// 与 data/fingerprint-inputs.json（已并入 fingerprint.mjs 的输入清单）比对，**只打印不判红**。
//
// 为什么要有这道门：新增 check 项时若引入指纹没覆盖的外部输入（新 CLI、新环境变量），
// 「本次输入与上次逐字节相同」就会算错 —— 输入变了却复用上次结论 = 假绿。
// 第一版只观察（未登记项照样 exit 0）：存量十几项未登记，现在就判红等于把 check 永久弄红、逼人加豁免。
// 转正靠 `--strict`（未登记项 exit 1），本任务不接入。
//
// 登记表口径：登记 = 「这个输入已被指纹覆盖」。新增条目之前先确认它真的进了 fingerprint.mjs，
// 否则登记表只是一张自我安慰的白名单。
//
// 输出契约（详情行只在直接跑本脚本时可见：check-all 的 runCheck 只打首行）：
//   [fingerprint-inputs] 未登记的外部输入 N 项（观察期，不判红）
//     command: rg（scripts/common/checks/foo.mjs:12）
//     env: CHECK_BYPASS（scripts/check-all.mjs:68）
//   全部已登记 → `[fingerprint-inputs] ok（外部输入均已登记）`
import { existsSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readTextFile, toPosix, walkFiles } from '../lib/scan.mjs'
import { REPO } from '../lib/repo-root.mjs'

const REGISTRY_REL = 'data/fingerprint-inputs.json'
// 每项最多列 5 个出现位置，超出只报总数（一个命令可能出现在几十处，全列会把 stdout 刷没）
const MAX_LOCATIONS = 5

// 三个「起子进程」入口后接的**第一个字面量参数**即命令名；`spawnSync(process.execPath, …)` 这类
// 非字面量（变量、表达式）不入表 —— 它没有可登记的名字。
const CMD_RE = /(?:spawnSync|execFileSync|execSync)\(\s*(['"])([^'"]+)\1/g
// 环境变量两种写法都要收：点号式与下标式（下标式只认字面量键，动态键没有可登记的名字）
const ENV_DOT_RE = /process\.env\.([A-Za-z_$][A-Za-z0-9_$]*)/g
const ENV_IDX_RE = /process\.env\[\s*(['"])([^'"]+)\1\s*\]/g

// 扫描面：只这两处是 check 的实现在哪；测试不算 check 的输入（里面的临时命令不参与判定）
const SCAN_DIRS = ['scripts', 'src']
const SOURCE_RE = /\.(?:mjs|ts)$/
const TEST_FILE_RE = /\.test\.(?:mjs|ts)$/
// 「排除测试」要两条判据，缺一条就出假阳：
// ① 文件名后缀 `.test.*`；② 路径任一段是 `test` 目录 —— 夹具放在 `src/…/test/support/` 下，
//    文件名不带 `.test` 却是测试专用（`card-fixtures.ts` 里的 tar 曾被算成 check 的外部输入）。
const TEST_DIR_SEG = 'test'
const isTestPath = (rel) => TEST_FILE_RE.test(rel) || rel.split('/').includes(TEST_DIR_SEG)

const cmpText = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

// 命令只取第一个空格前的部分（`scs check skills …` 登记的是 `scs`）
const commandName = (raw) => raw.trim().split(/\s+/)[0]

function lineOf(text, index) {
  let line = 1
  for (let i = 0; i < index; i += 1) if (text.charCodeAt(i) === 10) line += 1
  return line
}

/**
 * 扫源码里的外部输入。
 * @param {{root?: string}} [opts]
 * @returns {{files: string[], entries: Array<{type: 'command'|'env', name: string, file: string, line: number}>}}
 *   files 是实际扫到的源文件（相对 root 的 '/'-路径）：为 0 说明扫描面失配，结果不可信
 */
export function scanSources({ root = REPO } = {}) {
  const scanned = []
  for (const dir of SCAN_DIRS) {
    const base = join(root, dir)
    if (!existsSync(base)) continue
    for (const abs of walkFiles(base, { include: SOURCE_RE })) {
      const rel = toPosix(relative(root, abs))
      if (isTestPath(rel)) continue
      scanned.push({ abs, rel })
    }
  }
  const entries = []
  for (const { abs, rel } of scanned) {
    const text = readTextFile(abs)
    const collect = (type, re, nameOf) => {
      re.lastIndex = 0
      let m
      while ((m = re.exec(text))) entries.push({ type, name: nameOf(m), file: rel, line: lineOf(text, m.index) })
    }
    collect('command', CMD_RE, (m) => commandName(m[2]))
    collect('env', ENV_DOT_RE, (m) => m[1])
    collect('env', ENV_IDX_RE, (m) => m[2])
  }
  return { files: scanned.map((s) => s.rel), entries }
}

/**
 * 与登记表比对。
 * @param {{scanned: Array<{type: string, name: string, file: string, line: number}>, registry: {commands?: string[], envs?: string[]}}} p
 * @returns {{groups: Array<{type: 'command'|'env', items: Array<{name: string, locations: Array<{file: string, line: number}>}>}>, unregisteredCount: number}}
 *   unregisteredCount 按**项**（去重后的名字）计，与输出首行的 N 同一口径
 */
export function diffInputs({ scanned, registry }) {
  const registered = {
    command: new Set(registry?.commands ?? []),
    env: new Set(registry?.envs ?? []),
  }
  const byType = { command: new Map(), env: new Map() }
  for (const e of scanned ?? []) {
    if (registered[e.type]?.has(e.name)) continue
    if (!byType[e.type]) continue
    if (!byType[e.type].has(e.name)) byType[e.type].set(e.name, [])
    byType[e.type].get(e.name).push({ file: e.file, line: e.line })
  }
  const groups = []
  for (const type of ['command', 'env']) {
    const items = [...byType[type].keys()]
      .sort(cmpText)
      .map((name) => ({ name, locations: byType[type].get(name) }))
    if (items.length > 0) groups.push({ type, items })
  }
  return { groups, unregisteredCount: groups.reduce((n, g) => n + g.items.length, 0) }
}

// 每项最多列 MAX_LOCATIONS 处；超出写「等 M 处」（M = 实际出现处数，不是被截断的剩余数）
export function formatLocations(locations) {
  const head = locations.slice(0, MAX_LOCATIONS).map((l) => `${l.file}:${l.line}`).join('、')
  return locations.length > MAX_LOCATIONS ? `${head} 等 ${locations.length} 处` : head
}

export function loadRegistry(file) {
  if (!existsSync(file)) throw Object.assign(new Error(`登记表不存在：${file}`), { exitCode: 2 })
  let parsed
  try {
    parsed = JSON.parse(readTextFile(file))
  } catch (e) {
    throw Object.assign(new Error(`登记表不可解析：${file}（${e.message}）`), { exitCode: 2 })
  }
  if (!Array.isArray(parsed?.commands) || !Array.isArray(parsed?.envs)) {
    throw Object.assign(new Error(`登记表形态不对：${file} 需含 commands[] 与 envs[]`), { exitCode: 2 })
  }
  return parsed
}

function valueOf(argv, flag) {
  const i = argv.indexOf(flag)
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : undefined
}

/**
 * 跑一次门。观察期恒返回 0（未登记项只打印）；`--strict` 时未登记项返回 1（转正预留，暂不接入）。
 */
export function run(argv = process.argv.slice(2)) {
  const strict = argv.includes('--strict')
  const root = resolve(valueOf(argv, '--root') ?? REPO)
  const registry = loadRegistry(resolve(valueOf(argv, '--registry') ?? join(root, REGISTRY_REL)))
  const { files, entries } = scanSources({ root })
  // 扫描面失配时不打 ok：那会把「没扫到」包装成「已登记」——闸门最该防的假干净。
  // 转正后（--strict）「没扫到」也必须是红的：否则删空扫描目录就能让这道门永久 pass。
  if (files.length === 0) {
    console.log(`[fingerprint-inputs] 跳过判定：扫描文件为 0（${SCAN_DIRS.join('、')} 下没有源文件，扫描面失配）`)
    return strict ? 1 : 0
  }
  const { groups, unregisteredCount } = diffInputs({ scanned: entries, registry })
  if (unregisteredCount === 0) {
    console.log('[fingerprint-inputs] ok（外部输入均已登记）')
    return 0
  }
  console.log(`[fingerprint-inputs] 未登记的外部输入 ${unregisteredCount} 项（观察期，不判红）`)
  for (const g of groups) {
    for (const item of g.items) console.log(`  ${g.type}: ${item.name}（${formatLocations(item.locations)}）`)
  }
  return strict ? 1 : 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = run()
  } catch (e) {
    console.error(e.message)
    process.exitCode = e.exitCode ?? 2
  }
}
