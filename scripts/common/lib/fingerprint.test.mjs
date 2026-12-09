// 指纹的行为契约：只要输入变了 fps 必变（否则假绿），只有 mtime / findings.jsonl 这类非输入变了 fps 必不变
// （否则复用永不命中）。全部在临时仓里跑：指纹含 `.session` 与 `output/`，不能受真实仓库状态影响。
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { computeFps } from './fingerprint.mjs'

// 显式给身份与签名开关：测试仓不能依赖（也不能改动）运行者的全局 git 配置
function git(cwd, ...args) {
  return execFileSync(
    'git',
    ['-c', 'user.name=fps', '-c', 'user.email=fps@example.invalid', '-c', 'commit.gpgsign=false', ...args],
    { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  )
}

function makeRepo(t) {
  const root = mkdtempSync(join(tmpdir(), 'fps-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  git(root, 'init', '-q')
  writeFileSync(join(root, 'tracked.txt'), 'a')
  git(root, 'add', 'tracked.txt')
  git(root, 'commit', '-q', '-m', 'init')
  return root
}

test('同一目录连续算两次：fps 相同，且形状符合契约', (t) => {
  const root = makeRepo(t)
  const a = computeFps({ root })
  const b = computeFps({ root })
  assert.equal(a.error, null)
  assert.match(a.fps, /^[0-9a-f]{64}$/)
  assert.match(a.fpsDate, /^\d{4}-\d{2}-\d{2}$/)
  assert.equal(a.fps, b.fps)
  assert.deepEqual(Object.keys(a.parts), ['head', 'status', 'node', 'scs', 'utils', 'session', 'output', 'date'])
})

test('改已跟踪文件的内容（长度不变）：fps 不同', (t) => {
  const root = makeRepo(t)
  const a = computeFps({ root })
  writeFileSync(join(root, 'tracked.txt'), 'b')
  const b = computeFps({ root })
  assert.notEqual(a.fps, b.fps)
})

test('只改 mtime、内容不变：fps 相同（不靠 mtime）', (t) => {
  const root = makeRepo(t)
  const a = computeFps({ root })
  const past = new Date(Date.now() - 3600 * 1000)
  utimesSync(join(root, 'tracked.txt'), past, past)
  const b = computeFps({ root })
  assert.equal(a.fps, b.fps)
})

test('新增未跟踪文件：fps 不同（-uall 让未跟踪文件的内容进指纹）', (t) => {
  const root = makeRepo(t)
  const a = computeFps({ root })
  writeFileSync(join(root, 'untracked.txt'), 'u')
  const b = computeFps({ root })
  assert.notEqual(a.fps, b.fps)
})

test('删除已跟踪文件：fps 不同', (t) => {
  const root = makeRepo(t)
  const a = computeFps({ root })
  unlinkSync(join(root, 'tracked.txt'))
  const b = computeFps({ root })
  assert.notEqual(a.fps, b.fps)
})

test('非 git 目录：error 非空且 fps 为 null', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'fps-nogit-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  writeFileSync(join(root, 'x.txt'), 'x')
  const r = computeFps({ root })
  assert.equal(r.fps, null)
  assert.equal(typeof r.error, 'string')
  assert.ok(r.error.length > 0)
})

test('传入固定 now 跨两天：fpsDate 与 fps 都不同（跨日失效）', (t) => {
  const root = makeRepo(t)
  const day1 = computeFps({ root, now: () => new Date(2026, 0, 1, 10, 0, 0) })
  const day2 = computeFps({ root, now: () => new Date(2026, 0, 2, 10, 0, 0) })
  assert.notEqual(day1.fpsDate, day2.fpsDate)
  assert.notEqual(day1.fps, day2.fps)
})

test('git status 失败（index 损坏）：返回中文 error，不抛穿调用方', (t) => {
  const root = makeRepo(t)
  // rev-parse HEAD 仍可用，只有 status 失败：覆盖「两个 git 调用同一出口」这条路
  writeFileSync(join(root, '.git', 'index'), 'garbage-not-an-index')
  const r = computeFps({ root })
  assert.equal(r.fps, null)
  assert.match(r.error, /git status/)
})

test('未跟踪目录内新增文件：fps 不同（锁住 -uall 不退化成目录名）', (t) => {
  const root = makeRepo(t)
  mkdirSync(join(root, 'newdir'), { recursive: true })
  writeFileSync(join(root, 'newdir', 'a.txt'), 'a')
  const a = computeFps({ root })
  // -unormal 下 porcelain 始终只给 `?? newdir/`：往里加第二个文件时 fps 不变，这条断言就会红
  writeFileSync(join(root, 'newdir', 'b.txt'), 'b')
  const b = computeFps({ root })
  assert.equal(b.error, null)
  assert.notEqual(a.fps, b.fps)
})

test('git mv 重命名：fps 不同且不抛错（-z 的 origin 字段解析）', (t) => {
  const root = makeRepo(t)
  const a = computeFps({ root })
  git(root, 'mv', 'tracked.txt', 'renamed.txt')
  const b = computeFps({ root })
  assert.equal(b.error, null)
  assert.notEqual(a.fps, b.fps)
  assert.equal(b.fps, computeFps({ root }).fps, '重命名后两次计算结果必须稳定')
})

test('含空格与中文的路径：变化可见且稳定（不受 core.quotepath 引号影响）', (t) => {
  const root = makeRepo(t)
  const name = '带 空格 的 文件.txt'
  const a = computeFps({ root })
  writeFileSync(join(root, name), 'x')
  const b = computeFps({ root })
  assert.equal(b.error, null)
  assert.notEqual(a.fps, b.fps)
  assert.equal(b.fps, computeFps({ root }).fps)
})

test('output/registry/findings.jsonl 变化不计入，output/ 下其余文件计入', (t) => {
  const root = makeRepo(t)
  const findings = join(root, 'output', 'registry', 'findings.jsonl')
  mkdirSync(join(root, 'output', 'registry'), { recursive: true })
  writeFileSync(findings, '{"run":"1"}\n')
  const a = computeFps({ root })
  writeFileSync(findings, '{"run":"2"}\n')
  const b = computeFps({ root })
  assert.equal(a.fps, b.fps, 'findings.jsonl 每轮重写，不能影响 fps')
  writeFileSync(join(root, 'output', 'registry', 'other.json'), '{}')
  const c = computeFps({ root })
  assert.notEqual(b.fps, c.fps, 'output/ 下其余文件必须计入')
})
