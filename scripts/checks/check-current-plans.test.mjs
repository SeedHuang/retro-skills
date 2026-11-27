// check-current-plans.mjs 的常驻测试：清单 schema / 引用文件 / 清单过期 / 适用性 / 四种子项转发。
//
// 纪律：只经 CLI 子进程驱动；夹具一律 mkdtempSync 自建、finally 里 rmSync；
// 不拿仓内真计划当夹具（`--root` 把文件基准指到临时根）。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import os from 'node:os'

const CLI = resolve(dirname(fileURLToPath(import.meta.url)), 'check-current-plans.mjs')
const MANIFEST = 'docs/superpowers/plans/current.json'

const mkRoot = (files = {}) => {
  const root = mkdtempSync(join(os.tmpdir(), 'current-plans-'))
  for (const [rel, text] of Object.entries(files)) {
    const abs = join(root, rel)
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, text)
  }
  return root
}

const withRoot = (files, fn) => {
  const root = mkRoot(files)
  try {
    return fn(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

const manifest = (plans) => JSON.stringify({ updatedAt: '2026-11-17', plans }, null, 2)
const run = (root) => spawnSync(process.execPath, [CLI, '--root', root], { cwd: root, encoding: 'utf8' })
const firstLine = (r) => (r.stdout ?? '').split(/\r?\n/)[0]

const PLAN_TASKS = ['# 计划', '', '### Task 1 起步', '', '### Task 2 收尾', '- Consumes: Task 1', ''].join('\n')
const PLAN_PLAIN = ['# 计划', '', '## 1 完成定义', '- 无结构前提', ''].join('\n')

test('空清单：0 份也判 ok，并写明清单为空', () =>
  withRoot({ [MANIFEST]: manifest([]) }, (root) => {
    const r = run(root)
    assert.equal(r.status, 0)
    assert.equal(firstLine(r), 'current-plans: 0 份（进行中 0 / 已完成 0 / 受阻 0）/ checks 0 / fail 0 => ok')
    assert.match(r.stdout, /清单为空/)
  }))

test('plans 不是数组：exit 2，报文以固定前缀开头', () =>
  withRoot({ [MANIFEST]: JSON.stringify({ plans: {} }) }, (root) => {
    const r = run(root)
    assert.equal(r.status, 2)
    assert.match(r.stderr, /^\[check-current-plans\] 清单错：清单缺 plans 数组/)
  }))

test('id 重复：exit 2', () =>
  withRoot(
    {
      [MANIFEST]: manifest([
        { id: 'x', status: '进行中', plan: 'plan.md' },
        { id: 'x', status: '进行中', plan: 'plan.md' },
      ]),
      'plan.md': PLAN_PLAIN,
    },
    (root) => {
      const r = run(root)
      assert.equal(r.status, 2)
      assert.match(r.stderr, /id 重复：x/)
    },
  ))

test('引用的 plan 不存在：exit 1，报清单过期', () =>
  withRoot({ [MANIFEST]: manifest([{ id: 'x', status: '进行中', plan: 'missing.md' }]) }, (root) => {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stdout, /\[x\] 清单过期：plan 不存在或不是文件/)
  }))

test('plan 状态行已标完成：exit 1，报清单过期', () =>
  withRoot(
    {
      [MANIFEST]: manifest([{ id: 'x', status: '进行中', plan: 'plan.md' }]),
      'plan.md': '# 计划\n\n> 状态：**已完成**（2026-11-17）\n',
    },
    (root) => {
      const r = run(root)
      assert.equal(r.status, 1)
      assert.match(r.stdout, /清单过期：plan 状态行已标完成/)
    },
  ))

test('有 Task 节点：deps 被跑且通过，checks 计 1', () =>
  withRoot(
    {
      [MANIFEST]: manifest([{ id: 'x', status: '进行中', plan: 'plan.md' }]),
      'plan.md': PLAN_TASKS,
    },
    (root) => {
      const r = run(root)
      assert.equal(r.status, 0)
      assert.equal(firstLine(r), 'current-plans: 1 份（进行中 1 / 已完成 0 / 受阻 0）/ checks 1 / fail 0 => ok')
      assert.match(r.stdout, /\[x\] deps: cycle 0 dangling 0（nodes 2 \/ edges 1） => ok/)
      assert.match(r.stdout, /\[x\] coverage：n\/a（清单未声明 prd）/)
      assert.match(r.stdout, /\[x\] map：n\/a（plan 无 \*\*Testcase:\*\* 行、无附录 A 节）/)
      assert.match(r.stdout, /\[x\] size：n\/a（清单未同时声明 spec \/ testcase \/ rounds）/)
    },
  ))

test('结构全缺：四条全 n/a，不伪造通过', () =>
  withRoot(
    {
      [MANIFEST]: manifest([{ id: 'x', status: '进行中', plan: 'plan.md' }]),
      'plan.md': PLAN_PLAIN,
    },
    (root) => {
      const r = run(root)
      assert.equal(r.status, 0)
      assert.equal(firstLine(r), 'current-plans: 1 份（进行中 1 / 已完成 0 / 受阻 0）/ checks 0 / fail 0 => ok')
    },
  ))

test('声明 size 且 spec 超 350 行：判据红，checks 计 1', () =>
  withRoot(
    {
      [MANIFEST]: manifest([
        { id: 'x', status: '进行中', plan: 'plan.md', spec: 'spec.md', testcase: 'tc.md', rounds: 1 },
      ]),
      'plan.md': PLAN_PLAIN,
      'spec.md': Array.from({ length: 351 }, (_, i) => `行 ${i + 1}`).join('\n'),
      'tc.md': '#### P01 甲\n',
    },
    (root) => {
      const r = run(root)
      assert.equal(r.status, 1)
      assert.match(r.stdout, /\[x\] size: spec 351\/350 tc 1\/80 rounds 1\/3 => fail/)
      assert.match(r.stdout, /ts spec 行数 351 > 350|spec 行数 351 > 350/)
    },
  ))

test('声明 coverage 但 PRD 无 F→S 表：exit 2 被计为失败（清单声明错）', () =>
  withRoot(
    {
      [MANIFEST]: manifest([{ id: 'x', status: '进行中', plan: 'plan.md', prd: 'prd.md', stage: 'S1' }]),
      'plan.md': PLAN_PLAIN,
      'prd.md': '# PRD\n\n无覆盖表\n',
    },
    (root) => {
      const r = run(root)
      assert.equal(r.status, 1)
      assert.match(r.stdout, /\[x\] coverage：清单声明可跑但结构不满足（exit 2）/)
    },
  ))

test('受阻：跳过判据，仍计受阻', () =>
  withRoot(
    {
      [MANIFEST]: manifest([{ id: 'x', status: '受阻', plan: 'plan.md', blockedBy: '等用户拍板' }]),
      'plan.md': PLAN_TASKS,
    },
    (root) => {
      const r = run(root)
      assert.equal(r.status, 0)
      assert.equal(firstLine(r), 'current-plans: 1 份（进行中 0 / 已完成 0 / 受阻 1）/ checks 0 / fail 0 => ok')
      assert.match(r.stdout, /\[x\] 跳过（受阻：等用户拍板）/)
    },
  ))

test('已完成：跳过判据，仍计已完成，且不打印下一步', () =>
  withRoot(
    {
      [MANIFEST]: manifest([{ id: 'x', status: '已完成', plan: 'plan.md', next: ['遗留事项'] }]),
      'plan.md': PLAN_TASKS,
    },
    (root) => {
      const r = run(root)
      assert.equal(r.status, 0)
      assert.equal(firstLine(r), 'current-plans: 1 份（进行中 0 / 已完成 1 / 受阻 0）/ checks 0 / fail 0 => ok')
      assert.match(r.stdout, /\[x\] 已完成（跳过判据）/)
      assert.doesNotMatch(r.stdout, /下一步/)
    },
  ))
