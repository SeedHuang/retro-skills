// check-r-binding.mjs —— 门 2：PRD 需求点（V）→ testcase V 覆盖表（V→R）→ spec R 承接表（R→TC）闭合核对。
// 判据单源：skills/designing-testcase-first/references/prd-point-binding.md（本文件只实现，不另立判据）
// 用法：node scripts/common/checks/check-r-binding.mjs --spec <spec 路径> [--prd <路径>] [--testcase <路径>] [--json]
// 输出：过 → 首行 `r-binding ok（points n / R m / TC k / missing 0 dangling 0）`；
//       红 → 首行 `r-binding fail（...）` + stderr 每行 `[r-binding] <code> <target>：<message>`；
//       用法错 → 首行 `r-binding usage: ...`，exit 2。
// 退出码：0 过／1 差集非空或结构缺件／2 用法错。
// 不接 `npm run check`：本门按单个 spec 运行，且历史 spec 没有 V 覆盖表；全量门保持原样，接法见判据文件 §5。
import { existsSync, readFileSync, statSync } from 'node:fs'
import { isAbsolute, resolve } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { fenceMask, splitRow } from '@seedhuang/retro-skills-utils/markdown/rows'
import { REPO } from '../lib/repo-root.mjs'

const bad = (msg) => { const e = new Error(msg); e.exitCode = 2; return e }

const R_RE = /^R-?(\d+)$/i
const V_RE = /^V-?(\d+)$/
const TC_RE = /\bTC-[A-Z0-9]+(?:-[A-Z0-9]+)*\b/g

const canonR = (s) => {
  const m = R_RE.exec(String(s ?? '').trim())
  return m ? `R-${Number(m[1])}` : null
}
const canonV = (s) => {
  const m = V_RE.exec(String(s ?? '').trim())
  return m ? `V-${Number(m[1])}` : null
}
const tcIn = (s) => [...String(s ?? '').matchAll(TC_RE)].map((m) => m[0])
const normHeader = (s) => String(s ?? '').replace(/[`*]/g, '').trim()
const rIn = (s) => [...String(s ?? '').matchAll(/\bR-?\d+\b/gi)]
  .map((m) => canonR(m[0]))
  .filter(Boolean)

const isDelimRow = (cells) => cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(String(c).trim()))

/** 扫描全文的表格；跳过代码围栏与分隔行，列数不齐的行交给全量 markdown 检查，这里跳过 */
export function scanTables(text) {
  const lines = String(text).split(/\r?\n/)
  const { mask } = fenceMask(lines)
  const tables = []
  for (let i = 0; i + 1 < lines.length; i += 1) {
    if (mask[i] || mask[i + 1]) continue
    if (!/^\s*\|/.test(lines[i])) continue
    const header = splitRow(lines[i])
    const delim = splitRow(lines[i + 1])
    if (!isDelimRow(delim) || delim.length !== header.length) continue
    const rows = []
    let j = i + 2
    for (; j < lines.length && !mask[j] && /^\s*\|/.test(lines[j]); j += 1) {
      const cells = splitRow(lines[j])
      if (cells.length !== header.length) continue
      rows.push({ cells, line: j + 1 })
    }
    tables.push({ header, rows, line: i + 1 })
    i = j - 1
  }
  return tables
}

export function prdPointRows(tables) {
  const rows = []
  for (const t of tables) {
    // 需求点表 = 首列 `编号` 且含 `判据` 列（PRD 模板 §5.2）；§0 / §7 的编号表与其它表格不参与
    if (normHeader(t.header[0]) !== '编号' || !t.header.some((h) => normHeader(h).includes('判据'))) continue
    for (const row of t.rows) {
      const v = canonV(row.cells[0])
      if (v) rows.push(v)
    }
  }
  return rows
}

export function prdPoints(tables) {
  return new Set(prdPointRows(tables))
}

function duplicates(values) {
  const seen = new Set()
  const dup = new Set()
  for (const v of values) {
    if (seen.has(v)) dup.add(v)
    else seen.add(v)
  }
  return dup
}

/** testcase 的 V 覆盖表：首列表头 `V`，且有一列 `折成的 R` */
export function vCoverTable(tables) {
  return tables.find((t) => normHeader(t.header[0]) === 'V'
    && t.header.some((h) => normHeader(h) === '折成的 R')) ?? null
}

/** testcase 的 R 表：首列表头 `R` */
export function tcRTable(tables) {
  return tables.find((t) => normHeader(t.header[0]) === 'R') ?? null
}

/** spec 的 R 承接表：首列表头 `R 编号`，且含 `承接的 testcase 用例` 与 `技术落点` */
export function specRTable(tables) {
  return tables.find((t) => normHeader(t.header[0]) === 'R 编号'
    && t.header.some((h) => normHeader(h) === '承接的 testcase 用例')
    && t.header.some((h) => normHeader(h) === '技术落点')) ?? null
}

function columnIndex(table, name) {
  return table.header.findIndex((h) => normHeader(h) === name)
}

function headerPath(text, label) {
  const re = new RegExp(`>\\s*\\*\\*${label}\\*\\*[：:]\\s*\`([^\`]+\\.md)\``)
  const m = re.exec(String(text))
  return m ? m[1] : null
}

function readOrThrow(root, p, code) {
  const abs = isAbsolute(p) ? p : resolve(root, p)
  if (!existsSync(abs) || !statSync(abs).isFile()) throw bad(`${code}：文件不存在 ${p}`)
  return readFileSync(abs, 'utf8')
}

/**
 * 核对一份 spec。root 默认仓根；路径可为绝对路径或相对 root 的路径。
 * 返回 { ok, points, r, tc, missing, dangling, findings, summary }。
 */
export function checkRBinding({ root = REPO, specPath, prdPath, testcasePath }) {
  if (!specPath) throw bad('缺 --spec')
  const specText = readOrThrow(root, specPath, 'spec 不存在')
  const specTables = scanTables(specText)
  const specTable = specRTable(specTables)

  const prdRel = prdPath ?? headerPath(specText, '来源 PRD')
  if (!prdRel) throw bad('缺 --prd，且 spec 头部没有 `> **来源 PRD**：` 路径')
  const tcRel = testcasePath ?? headerPath(specText, 'Testcase')
  if (!tcRel) throw bad('缺 --testcase，且 spec 头部没有 `> **Testcase**：` 路径')

  const prdText = readOrThrow(root, prdRel, 'PRD 不存在')
  const tcText = readOrThrow(root, tcRel, 'testcase 不存在')
  const prdVals = prdPointRows(scanTables(prdText))
  const prdSet = new Set(prdVals)
  const tcTables = scanTables(tcText)
  const vTable = vCoverTable(tcTables)
  const rTable = tcRTable(tcTables)

  const findings = []
  const add = (code, target, message) => findings.push({ code, target, message })
  const missingV = new Set()
  const danglingV = new Set()
  const missingR = new Set()
  const danglingR = new Set()
  const unmappedV = new Set()
  const unknownVRefR = new Set()
  const unknownTC = new Set()
  const noTC = new Set()
  const noLanding = new Set()

  if (prdSet.size === 0) add('NO_PRD_POINTS', 'PRD', 'PRD 里没找到任何 V 行（需求点口径见判据文件 §1）')
  for (const v of duplicates(prdVals)) add('V_DUP', v, 'PRD §5.2 有重复的需求点行')
  if (!vTable) add('NO_V_TABLE', 'testcase', '缺 V 覆盖表（首列 `V` + `折成的 R` 列）')
  if (!rTable) add('NO_R_TABLE', 'testcase', '缺 R 表（首列 `R`）')
  if (!specTable) add('NO_SPEC_R_TABLE', 'spec', '缺 R 承接表（首列 `R 编号` + `承接的 testcase 用例` + `技术落点`）')

  const tcRVals = []
  if (rTable) for (const row of rTable.rows) { const r = canonR(row.cells[0]); if (r) tcRVals.push(r) }
  const tcR = new Set(tcRVals)
  for (const r of duplicates(tcRVals)) add('R_DUP', r, 'testcase R 表有重复行')

  const specRows = []
  if (specTable) {
    const tcIdx = columnIndex(specTable, '承接的 testcase 用例')
    const landIdx = columnIndex(specTable, '技术落点')
    for (const row of specTable.rows) {
      const r = canonR(row.cells[0])
      if (!r) continue
      specRows.push({
        r,
        line: row.line,
        tcs: tcIn(row.cells[tcIdx] ?? ''),
        landing: String(row.cells[landIdx] ?? '').trim(),
      })
    }
  }
  const specR = new Map()
  for (const row of specRows) {
    if (specR.has(row.r)) add('R_DUP', row.r, `spec R 承接表有重复行（第 ${row.line} 行）`)
    else specR.set(row.r, { tcs: row.tcs, landing: row.landing })
  }

  const tcTC = new Set([...String(tcText).matchAll(TC_RE)].map((m) => m[0]))

  // V→R：PRD 的每个 V 必须在覆盖表里出现，且挂到至少 1 个真实 R
  const vCovered = new Set()
  const vVals = []
  if (vTable) {
    const vIdx = 0
    const rIdx = columnIndex(vTable, '折成的 R')
    for (const row of vTable.rows) {
      const v = canonV(row.cells[vIdx])
      if (!v) continue
      vVals.push(v)
      vCovered.add(v)
      const refs = rIn(row.cells[rIdx])
      if (refs.length === 0) { unmappedV.add(v); add('V_UNMAPPED', v, '该需求点没有折成任何 R') }
      for (const r of refs) {
        if (rTable && !tcR.has(r)) { unknownVRefR.add(r); add('V_REF_R_UNKNOWN', v, `引用了 testcase R 表里不存在的 ${r}`) }
      }
    }
    for (const v of duplicates(vVals)) add('V_DUP', v, 'testcase V 覆盖表有重复行')
  }
  for (const v of prdSet) if (!vCovered.has(v)) { missingV.add(v); add('V_MISSING', v, 'PRD 需求点未被 testcase 的 V 覆盖表承接') }
  for (const v of vCovered) if (!prdSet.has(v)) { danglingV.add(v); add('V_DANGLING', v, 'testcase 覆盖表引用了 PRD 不存在的需求点') }

  // R 集：testcase R 表 ↔ spec R 承接表，双向相等
  for (const r of tcR) if (!specR.has(r)) { missingR.add(r); add('R_MISSING_IN_SPEC', r, 'testcase 有该 R，spec 承接表缺行') }
  for (const r of specR.keys()) if (!tcR.has(r)) { danglingR.add(r); add('R_DANGLING_IN_SPEC', r, 'spec 承接表有该 R，testcase R 表缺行') }

  // 行内：TC 必须可查、落点必须非空（逐行核对；重复行也不跳过）
  for (const row of specRows) {
    if (row.tcs.length === 0 && !noTC.has(row.r)) { noTC.add(row.r); add('R_NO_TC', row.r, '该行没有承接的 testcase 用例') }
    for (const tc of row.tcs) {
      if (!tcTC.has(tc) && !unknownTC.has(tc)) { unknownTC.add(tc); add('TC_UNKNOWN', tc, `spec 的 ${row.r} 引用了 testcase 里不存在的用例`) }
    }
    if (row.landing === '' && !noLanding.has(row.r)) { noLanding.add(row.r); add('R_NO_LANDING', row.r, '该行技术落点为空') }
  }

  const missing = missingV.size + missingR.size + unmappedV.size + noTC.size + noLanding.size
  const dangling = danglingV.size + danglingR.size + unknownVRefR.size + unknownTC.size
  const ok = findings.length === 0
  const summary = `points ${prdSet.size} / R ${specR.size} / TC ${tcTC.size} / missing ${missing} / dangling ${dangling}`
  return {
    ok,
    points: prdSet.size,
    r: specR.size,
    tc: tcTC.size,
    missing,
    dangling,
    missingV: [...missingV],
    danglingV: [...danglingV],
    missingR: [...missingR],
    danglingR: [...danglingR],
    unknownTC: [...unknownTC],
    noLanding: [...noLanding],
    findings,
    summary,
  }
}

const USAGE = 'r-binding usage: <spec 路径>（或 --spec <路径>）[--prd <路径>] [--testcase <路径>] [--root <目录>] [--json]'

export function parseArgs(argv, repo = REPO) {
  const out = { root: repo, specPath: null, prdPath: null, testcasePath: null, json: false }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    const next = (name) => {
      const v = argv[i + 1]
      if (!v || v.startsWith('--')) throw bad(`${name} 缺值`)
      i += 1
      return v
    }
    if (a === '--spec') { out.specPath = next('--spec'); continue }
    if (a === '--prd') { out.prdPath = next('--prd'); continue }
    if (a === '--testcase') { out.testcasePath = next('--testcase'); continue }
    if (a === '--root') { out.root = next('--root'); continue }
    if (a === '--json') { out.json = true; continue }
    if (a === '--help' || a === '-h') { out.help = true; continue }
    if (!a.startsWith('--')) {
      if (out.specPath) throw bad(`多了位置参数：${a}`)
      out.specPath = a
      continue
    }
    throw bad(`未知参数：${a}`)
  }
  if (out.root.split(/[\\/]/).includes('..')) throw bad(`--root 不得含 ..：${out.root}`)
  if (!existsSync(out.root) || !statSync(out.root).isDirectory()) throw bad(`--root 不是目录：${out.root}`)
  return out
}

function main(argv) {
  let args
  try {
    args = parseArgs(argv)
    if (args.help) {
      console.log(USAGE)
      return 0
    }
    const result = checkRBinding({ root: args.root, specPath: args.specPath, prdPath: args.prdPath, testcasePath: args.testcasePath })
    if (args.json) {
      console.log(JSON.stringify(result, null, 2))
    } else {
      for (const f of result.findings) console.error(`[r-binding] ${f.code} ${f.target}：${f.message}`)
      console.log(`r-binding ${result.ok ? 'ok' : 'fail'}（${result.summary}）`)
    }
    return result.ok ? 0 : 1
  } catch (e) {
    if (e && e.exitCode === 2) {
      console.log(`r-binding usage: ${e.message}`)
      return 2
    }
    console.error(`[r-binding] INTERNAL ${e && e.stack ? e.stack : e}`)
    return 1
  }
}

if (isMainModule(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2))
}
