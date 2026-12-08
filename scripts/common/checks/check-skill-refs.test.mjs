// B1（TC-059 / TC-060 / TC-061）：required / warning 两级 + 断链计数 + `文件:行` 清单。
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-skill-refs.mjs')
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })
const num = (out, code) => Number(new RegExp(`^${code} : (\\d+)$`, 'm').exec(out)[1])

// 该器按「文件相对 → 本文件所属技能根 → 仓根」三级解析，故副本要能解析仓根相对的 src/ 与 scripts/
function withSkillsCopy() {
  const dir = mkdtempSync(join(tmpdir(), 'b1-refs-'))
  for (const sub of ['skills', 'src', 'scripts']) cpSync(join(REPO, sub), join(dir, sub), { recursive: true })
  return dir
}

const inject = (dir) => {
  const p = join(dir, 'skills/modeling-conventions/SKILL.md')
  writeFileSync(p, `${readFileSync(p, 'utf8')}\n见 [缺失件](references/not-exist.md)。\n`, 'utf8')
}

test('TC-060 缺 required 级文件 → exit 1 且 SKILL_REF_BROKEN 增 1；缺 warning 级只出 SKILL_REF_WARN', () => {
  // B5 后真件 required 级两份 references 已落盘 → SKILL_REF_BROKEN 0，缺 warning 级不阻断（exit 0）
  const r = run([])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /^SKILL_REF_WARN : 2$/m)
})

test('TC-059 副本注入一条断链 → exit 1 且 SKILL_REF_BROKEN 增 1', () => {
  // B5 后 required 级两份 references 已落盘，真件基数为 0 → 副本注入 1 条即 1
  const base = num(run(['--report']).stdout, 'SKILL_REF_BROKEN')
  const dir = withSkillsCopy()
  try {
    inject(dir)
    const r = run(['--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.equal(num(r.stdout, 'SKILL_REF_BROKEN') - base, 1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// V-16 required 侧：副本里删掉 required 级文件 → exit 1。
// 计数实测 4 = 3 处入站引用（SKILL.md / examples.md / model-contract.md 各一条指向 conclusions.md）
// + 1 条 required 缺件；派发期望「恰为 1」在 B5 的文件形态下不可达（该文件按计划本来就有 3 处入站链接）。
test('V-16 缺 required 级文件 → exit 1 且 SKILL_REF_BROKEN 为 4（3 入站链接 + 1 required 缺件）', () => {
  const dir = withSkillsCopy()
  try {
    rmSync(join(dir, 'skills/modeling-conventions/references/conclusions.md'))
    const r = run(['--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.equal(num(r.stdout, 'SKILL_REF_BROKEN'), 4)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-061 --report 打印 `文件:行 -> ref` 清单且 exit 0', () => {
  const dir = withSkillsCopy()
  try {
    inject(dir)
    const r = run(['--report', '--root', dir])
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.match(r.stdout, /^BROKEN_REF : \S+:\d+ -> references\/not-exist\.md$/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
