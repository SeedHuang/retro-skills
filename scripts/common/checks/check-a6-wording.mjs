// A-6 措辞门（spec §9.1 A-6，方案 C：正向限定）：范围内每处「已可判」前必须**紧接**白名单限定短语。
// 为什么用白名单而不是「窗口内出现 J1」：窗口写法下 `按 J1 夹具口径产品层已可判` 仍会放行
// （sdet 复核与 R3 收口，2026-12-01）；改成「同一分句内以 `J1 夹具层` / `J1 夹具` 结尾」才只放行
// 真正的前置限定。`J1 之外，产品层已可判`（跨分句）与 `产品层已可判（J1 另议）`（限定在后）都判红。
// 2026-12-01 口径裁定（gate-record §4.1）：判据载体（docs/superpowers 的 spec/testcase/plan）、
// 审计（docs/reports）与台账（docs/devworkflows）必须原样引用判据原句才能被复核，不计入扫描。
// 扫描范围 = 产品需求与对外表述：docs/prd、docs/guide、skills、仓根 README*。
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, basename } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { REPO } from '../lib/repo-root.mjs'

/** 触发词：出现即要求其**之前**紧接限定短语（任何「已可判」式的宣称都算） */
export const PHRASE = '已可判'

/** 允许的前置限定短语（比较前先归一化空白：半角/全角空格、无空格都认） */
export const LEADING_LIMITS = ['J1夹具层的判据', 'J1夹具层上的判据', 'J1夹具层', 'J1夹具']

/** 范围词/否定词：出现即说明限定不是「只到 J1」，即便结尾命中白名单也判红（`产品层不限于 J1 夹具已可判`） */
export const RANGE_MARKERS = ['不限于', '不止', '除了', '之外', '以外', '超出', '突破', '超过', '不再局限']

/** 分句分隔符：限定词跨句不能算（`J1 之外，产品层已可判` 必须判红） */
const CLAUSE_BREAK = /[，。；！？：、（）()[\]\n]/

/** 空白归一：`J1 夹具层` / `J1　夹具层` / `J1夹具层` 视为同一短语 */
const norm = (s) => String(s).replace(/\s+/g, '')

/** 该触发位置之前是否有合格前置限定：同一分句内、以白名单短语结尾、且不带范围/否定词 */
function hasLeadingLimit(line, at) {
  const before = line.slice(0, at)
  let start = 0
  for (let i = before.length - 1; i >= 0; i -= 1) {
    if (CLAUSE_BREAK.test(before[i])) { start = i + 1; break }
  }
  const seg = norm(before.slice(start))
  if (RANGE_MARKERS.some((m) => seg.includes(m))) return false
  return LEADING_LIMITS.some((p) => seg.endsWith(p))
}

/** 扫描范围（相对仓库根）：产品需求与对外表述 */
export const SCAN_DIRS = ['docs/prd', 'docs/guide', 'skills']

/** 仓根 README* 也在范围内（对外入口） */
const ROOT_README_RE = /^README.*\.md$/i

const walk = (dir, out = []) => {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name)
    if (ent.isDirectory()) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue
      walk(p, out)
    } else if (ent.name.endsWith('.md')) out.push(p)
  }
  return out
}

/** 范围内文件（绝对路径）；目录缺失即跳过（本仓 docs/guide 可能为空） */
export function filesOf(root = REPO) {
  const out = []
  for (const rel of SCAN_DIRS) {
    const abs = join(root, rel)
    if (existsSync(abs) && statSync(abs).isDirectory()) walk(abs, out)
  }
  for (const ent of readdirSync(root, { withFileTypes: true })) {
    if (ent.isFile() && ROOT_README_RE.test(ent.name)) out.push(join(root, ent.name))
  }
  return out
}

/** 纯扫描：返回「已可判」缺前置限定的行（`{ file, line, text }`），供单测与 CLI 共用 */
export function scanText(text, file, rel) {
  const hits = []
  for (const [i, line] of String(text ?? '').split(/\r?\n/).entries()) {
    let at = line.indexOf(PHRASE)
    let bad = false
    while (at >= 0) {
      if (!hasLeadingLimit(line, at)) { bad = true; break }
      at = line.indexOf(PHRASE, at + PHRASE.length)
    }
    if (bad) hits.push({ file: rel ?? basename(file), line: i + 1, text: line.trim().slice(0, 80) })
  }
  return hits
}

/** 逐文件扫描：只统计真正读过的文件，空扫描由 CLI 判失能 */
export function scanFiles({ root = REPO } = {}) {
  const files = filesOf(root)
  const hits = files.flatMap((abs) => scanText(readFileSync(abs, 'utf8'), abs, relative(root, abs).replace(/\\/g, '/')))
  return { ok: hits.length === 0, scanned: files.length, hits }
}

function main() {
  const r = scanFiles()
  if (r.scanned === 0) {
    console.error('a6-wording 扫描 0 个文件（判据失能：范围目录都不存在？）')
    return 1
  }
  for (const h of r.hits) console.error(`HIT ${h.file}:${h.line} ${h.text}`)
  if (!r.ok) {
    console.error(`a6-wording 未通过：${r.hits.length} 处「${PHRASE}」没有 J1 限定（只许写「J1 夹具层可判」，不得宣称产品层/J2 可判）`)
    return 1
  }
  console.log(`a6-wording ok（${r.scanned} 个文件 / 范围 ${[...SCAN_DIRS, 'README*'].join(' ')}）`)
  return 0
}

if (isMainModule(import.meta.url)) process.exitCode = main()
