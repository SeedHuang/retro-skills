// 拷走契约（Task 13 / AC-13）：skills/ 只放可分发资产；拷走后必须能从 SKILL.md 首屏判断缺什么依赖。
// 判据来源：spec §5「skill 目录无可分发项目工具」、TC-039（拷走 + 依赖声明）、TC-041（skill 不得 import 项目内部）。
// 依赖声明三型（措辞固定，便于机器判定）：`无外部依赖` / `需要 scs >= x.y.z` / `需要 retro-skills 仓库`。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync, cpSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { REPO } from '../lib/repo-root.mjs'

const SKILLS_DIR = join(REPO, 'skills')
const NAMES = readdirSync(SKILLS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
const skillText = (name) => readFileSync(join(SKILLS_DIR, name, 'SKILL.md'), 'utf8')
// 首屏 = 前 40 行（TC-039 步骤 2 的「首屏」口径）
const firstScreen = (text) => text.split(/\r?\n/).slice(0, 40).join('\n')
const DECL_RE = /无外部依赖|需要 scs >=|需要 retro-skills 仓库/
// 三型声明各自的「必须为真」形态：纯文档不得出现外部命令；其余必须出现对应来源的命令
const PURE_DECL_RE = /无外部依赖/
const SCS_DECL_RE = /需要 scs >=/
const REPO_DECL_RE = /需要 retro-skills 仓库/
const EXTERNAL_CMD_RE = /(?:^|[\s`])(?:node\s+(?:src|scripts)\/|scs\s+[a-z])/m

function walk(dir, out = []) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name)
    if (ent.isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}

test('skills/ 内不得有项目工具脚本（拷走即断的分发物）', () => {
  const hits = NAMES.flatMap((n) => walk(join(SKILLS_DIR, n)).filter((p) => p.endsWith('.mjs')))
  assert.deepEqual(hits.map((p) => p.slice(REPO.length + 1).replace(/\\/g, '/')), [])
})

test('每个 skill 首屏都有依赖声明行（TC-039）', () => {
  const missing = NAMES.filter((n) => !DECL_RE.test(firstScreen(skillText(n))))
  assert.deepEqual(missing, [])
})

test('声明必须与实际相符：纯文档不调外部命令，依赖型必须写出对应来源', () => {
  const bad = []
  for (const n of NAMES) {
    const screen = firstScreen(skillText(n))
    // 「有外部命令」按全文判：只扫首屏会让「首屏写无外部依赖、第 41 行起出现命令」的声明矛盾漏过去
    const external = EXTERNAL_CMD_RE.test(skillText(n))
    if (PURE_DECL_RE.test(screen) && external) bad.push(`${n}: 声明无外部依赖但首屏有外部命令`)
    if (REPO_DECL_RE.test(screen) && !/node\s+(?:src|scripts)\//.test(skillText(n))) bad.push(`${n}: 声明需要仓库但全文无 node src/ 或 node scripts/ 命令`)
    if (SCS_DECL_RE.test(screen) && !/\bscs\s+[a-z]/.test(skillText(n))) bad.push(`${n}: 声明需要 scs 但全文无 scs 命令`)
  }
  assert.deepEqual(bad, [])
})

test('拷走测试：复制到空目录后首屏仍可判依赖，且目录内无 .mjs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'skill-copy-'))
  try {
    for (const n of NAMES) {
      const dst = join(dir, n)
      cpSync(join(SKILLS_DIR, n), dst, { recursive: true })
      const text = readFileSync(join(dst, 'SKILL.md'), 'utf8')
      assert.ok(DECL_RE.test(firstScreen(text)), `${n}: 拷走后首屏无依赖声明`)
      const mjs = walk(dst).filter((p) => p.endsWith('.mjs'))
      assert.deepEqual(mjs, [], `${n}: 拷走目录内仍有项目脚本`)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('SKILL.md 引用的项目命令路径必须真实存在（文档漂移即红）', () => {
  const bad = []
  for (const n of NAMES) {
    for (const m of skillText(n).matchAll(/node\s+((?:src|scripts)\/[\w./-]+\.mjs)/g)) {
      if (!existsSync(join(REPO, m[1]))) bad.push(`${n}: ${m[1]}`)
    }
  }
  assert.deepEqual(bad, [])
})

test('skill 内文件不得 import 项目内部或别的 skill 的脚本（TC-041）', () => {
  // 出界前缀按段拼，避免本文件自身被「旧路径活引用」门禁误判
  const OUTSIDE = ['src', 'scripts', 'tools']
  const hits = []
  for (const n of NAMES) {
    for (const p of walk(join(SKILLS_DIR, n))) {
      if (!/\.(mjs|md)$/.test(p)) continue
      const text = readFileSync(p, 'utf8')
      const rel = p.slice(REPO.length + 1).replace(/\\/g, '/')
      for (const m of text.matchAll(/from\s*['"]([^'"]+)['"]/g)) {
        const spec = m[1]
        if (spec.startsWith('..') && OUTSIDE.some((seg) => spec.includes(`/${seg}/`))) hits.push(`${rel}: ${spec}`)
        if (/skills\/[a-z0-9-]+\/(scripts|lib)\//.test(spec)) hits.push(`${rel}: ${spec}`)
      }
    }
  }
  assert.deepEqual(hits, [])
})
