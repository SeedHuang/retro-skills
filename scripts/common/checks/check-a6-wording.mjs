// A-6 措辞门（spec §9.1 A-6，方案 C：正向限定）：范围内每处「已可判」必须带 J1 限定（`J1` 或 `夹具`）。
// 为什么不查单个短语：只查「产品已可判」时，「产品层已可判」「系统已可判」这类同义变体会漏过去。
// 2026-12-01 口径裁定（gate-record §4.1）：判据载体（docs/superpowers 的 spec/testcase/plan）、
// 审计（docs/reports）与台账（docs/devworkflows）必须原样引用判据原句才能被复核，不计入扫描。
// 扫描范围 = 产品需求与对外表述：docs/prd、docs/guide、skills、仓根 README*。
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, basename } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { REPO } from '../lib/repo-root.mjs'

/** 触发词：出现即要求同一处带 J1 限定（任何「已可判」式的宣称都算） */
export const PHRASE = '已可判'

/** 限定词：同一处（行）出现任一即视为边界显式 */
export const LIMIT_WORDS = ['J1', '夹具']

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

/** 纯扫描：返回无 J1 限定的「已可判」行（`{ file, line, text }`），供单测与 CLI 共用 */
export function scanText(text, file, rel) {
  const hits = []
  for (const [i, line] of String(text ?? '').split(/\r?\n/).entries()) {
    if (!line.includes(PHRASE)) continue
    if (LIMIT_WORDS.some((w) => line.includes(w))) continue
    hits.push({ file: rel ?? basename(file), line: i + 1, text: line.trim().slice(0, 80) })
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
