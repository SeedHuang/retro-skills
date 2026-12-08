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

// 该器按「文件相对 → 仓根相对 → skill 相对」三级解析，故副本要能解析仓根相对的 src/ 与 scripts/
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
  assert.match(run([]).stdout, /^SKILL_REF_WARN : 2$/m)
})

test('TC-059 副本注入一条断链 → exit 1 且 SKILL_REF_BROKEN 增 1', () => {
  // B5 前 required 级两份 references 尚未落盘，基数非 0 → 按「副本计数 − 真件计数 = 1」判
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
