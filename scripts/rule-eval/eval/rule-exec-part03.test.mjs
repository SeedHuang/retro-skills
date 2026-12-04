// rule-exec-part03.test.mjs —— 从 rule-exec.test.mjs 拆分出的第 3/5 片（用例体逐字未改）。
// 拆分理由：同一文件内的用例串行执行，单文件过大会卡住整个测试段；分片后由测试运行器并行调度。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, existsSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { FORMAT_SPEC, formatSpecSha, promptCharsFor, tokenEstimateOf } from './wrap-answer.mjs'
import {
  CHECKLIST_MAX_CHARS,
  EXEC_ITEMS,
  anchorResolvable,
  buildChecklist,
  checklistChars,
  compareReplays,
  deriveFirstPass,
  findRunById,
  generateChecklist,
  judgeTask,
  machineItems,
  migrateSubmissions,
  parseReplayItems,
  parseSemantic,
  scriptReplayItems,
  checkItemsAgainstScript,
  readRunReplays,
  readReplaySlim,
  readTaskRuns,
  readTaskSubmissions,
  recordExecReplay,
  recordExecRun,
  resolveReplaysDir,
  scoreExecution,
  validateAttribution,
  validateChecklist,
  validateReplay,
  validateSelfCheck,
  validateTasks,
  writeReplaySlim,
} from './rule-exec.mjs'
import { readDeviations } from '../lib/deviations.mjs'
import { SESSION_EXPECTED_MS } from '../lib/slots.mjs'
import { cleanByVersion } from './rule-clean.mjs'
import { REPO } from '../../common/lib/repo-root.mjs'
import { HERE, CLI, RULE, selfCheck, replayItems, answer, PASS_STABILITY, MIXED_STABILITY, attribution, tempExec, seedActive, tempActiveRuleRoot, seedRuns, seedReplays, goodElements, recordElements, demoExecDir, stampReplayKey, stampForReplayArgs, timingFileOf, tempRuleRoot, tempTwoModelExec, seedReplaysFor, readRoundMeta, roundMetaCli, tempExecVersioned, judgeCli, replayCli, abCli, batchFile, slotCliRoot, countJson, exec, STAB_SESSIONS, legacyJudgeFixture, migrate, slotAcq, slotRel, winAt, winEv, writeWinSched, verifyWin, writeSched, twoRuleRoot, verifyGlobal, glbEv, docLines, splitCells, failureRows, degradedSection, budgetSlotFixture, devItems, ageActive, execCli, headLines, fillSkeleton, checkElements, writeStabilityRun, verdictCli } from './rule-exec-support.mjs'

test('TC-CHK-01 既有 verify-scheduling 用例整组仍全绿', () => {
  // 锚定 ^verify-scheduling：只跑既有的 4 条，避免匹配到本用例名而自我递归；
  // 清掉 NODE_TEST_CONTEXT：否则子进程被当成测试 worker，不输出 TAP 汇总
  const env = { ...process.env }
  delete env.NODE_TEST_CONTEXT
  // 拆分后同一批用例分布在 rule-exec.test.mjs 及其分片里，故按文件集合跑（覆盖集仍是原来那 5 条）
  const execFiles = readdirSync(HERE)
    .filter((n) => n === 'rule-exec.test.mjs' || /^rule-exec-part\d+\.test\.mjs$/.test(n))
    .map((n) => join(HERE, n))
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern', '^(verify-scheduling|slot-acquire --queued)', ...execFiles], { cwd: REPO, encoding: 'utf8', env })
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
  assert.match(r.stdout, /# fail 0/)
  assert.match(r.stdout, /# tests 5/)
})

test('TC-STAB-07/08/09/10/14：参数门、绑定校验与 judge 可消费', () => {
  const { root, execDir } = tempExec()
  try {
    writeStabilityRun(execDir, 'T01-01', {})
    writeStabilityRun(execDir, 'T01-02', {})
    writeStabilityRun(execDir, 'T01-03', {})
    assert.equal(verdictCli(root, 'T01-01,T01-02').status, 2)
    assert.equal(verdictCli(root, 'T01-01,T01-01,T01-02').status, 2)
    assert.equal(verdictCli(root, 'T01-01,T01-02,T01-99').status, 2)
    assert.equal(verdictCli(root, 'T01-01,T01-02,T01-03').status, 0)
    const out = JSON.parse(verdictCli(root, 'T01-01,T01-02,T01-03', '--json').stdout)
    const file = join(root, 'stability.json')
    writeFileSync(file, JSON.stringify(out))
    for (const x of out) for (const k of ['variant', 'verdict', 'sessionId']) assert.ok(k in x)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-TMO-02 replay 超时线 67500ms：60s 不报、70s 报', () => {
  const { root, execDir } = slotCliRoot()
  try {
    assert.equal(slotAcq(root, '--session-id', 'P1', '--kind', 'replay').status, 0)
    ageActive(execDir, 'P1', 60000)
    assert.equal(slotRel(root, '--session-id', 'P1', '--outcome', 'ok').status, 0)
    assert.equal(devItems(execDir).some((i) => i.kind === 'session-timeout'), false)

    assert.equal(slotAcq(root, '--session-id', 'P2', '--kind', 'replay').status, 0)
    ageActive(execDir, 'P2', 70000)
    assert.equal(slotRel(root, '--session-id', 'P2', '--outcome', 'ok').status, 0)
    const item = devItems(execDir).find((i) => i.kind === 'session-timeout')
    assert.ok(item)
    assert.equal(item.slotKind, 'replay')
    assert.equal(item.expectedMs, 67500)
    assert.ok(item.elapsedMs > 67500)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('slot CLI：非法 --kind / --outcome → exit 2，不落账', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const badKind = spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'm1', '--session-id', 'S1', '--kind', 'bogus', '--root', root], { encoding: 'utf8' })
    assert.equal(badKind.status, 2)
    assert.match(`${badKind.stderr}${badKind.stdout}`, /--kind/)
    assert.equal(existsSync(join(execDir, 'scheduling.json')), false)

    assert.equal(spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'm1', '--session-id', 'S1', '--kind', 'exec', '--root', root], { encoding: 'utf8' }).status, 0)
    const badKindRelease = spawnSync(process.execPath, [CLI, 'slot-release', '--rule', 'demo', '--model', 'm1', '--session-id', 'S1', '--kind', 'bogus', '--outcome', 'ok', '--root', root], { encoding: 'utf8' })
    assert.equal(badKindRelease.status, 2)
    assert.match(`${badKindRelease.stderr}${badKindRelease.stdout}`, /--kind/)
    const badOutcome = spawnSync(process.execPath, [CLI, 'slot-release', '--rule', 'demo', '--model', 'm1', '--session-id', 'S1', '--outcome', 'maybe', '--root', root], { encoding: 'utf8' })
    assert.equal(badOutcome.status, 2)
    assert.match(`${badOutcome.stderr}${badOutcome.stdout}`, /--outcome/)
    assert.equal(JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8')).active.length, 1, '非法参数不得改动槽位')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('ab --items o2,o3：只比 AI 实际参与的义务，机器项差异不计入', () => {
  const { root, execDir } = tempExecVersioned({ manifest: null, tasks: 'v9' })
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    const base = join(execDir, 'ab-base-items'); mkdirSync(base, { recursive: true })
    const cand = join(execDir, 'ab-cand-items'); mkdirSync(cand, { recursive: true })
    const same = { ...scriptReplayItems(answer()), o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
    for (const runId of runIds) for (const rid of ['R1', 'R2', 'R3']) {
      writeFileSync(join(base, `${runId}-${rid}.json`), JSON.stringify({ runId, replayerId: rid, items: { ...same, o6: { status: 'satisfied', where: 'authorization' } } }, null, 2))
      writeFileSync(join(cand, `${runId}-${rid}.json`), JSON.stringify({ runId, replayerId: rid, items: same }, null, 2))
    }
    const r = abCli(root, '--baseline', base, '--candidate', cand, '--to', 'v10', '--items', 'o2,o3', '--note', '排除样本：target 含 claimValue')
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /^ab pairs=9 items=18 diffs=0$/m)
    assert.deepEqual(JSON.parse(readFileSync(join(execDir, 'ab-v9-v10.json'), 'utf8')).itemsCompared, ['o2', 'o3'])
    assert.match(JSON.parse(readFileSync(join(execDir, 'ab-v9-v10.json'), 'utf8')).note, /排除样本/)

    // 重复值去重：o2 只比一次，items 计数不虚高
    const dup = abCli(root, '--baseline', base, '--candidate', cand, '--to', 'v10', '--items', 'o2,o2,o3')
    assert.equal(dup.status, 0, dup.stderr)
    assert.match(dup.stdout, /^ab pairs=9 items=18 diffs=0$/m)
    assert.deepEqual(JSON.parse(readFileSync(join(execDir, 'ab-v9-v10.json'), 'utf8')).itemsCompared, ['o2', 'o3'])
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay 落盘含 executedAt（ISO 格式，供独立性按 runId 排序）', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    assert.equal(
      spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', 'R1', '--kind', 'replay', '--root', root], { encoding: 'utf8' }).status,
      0,
    )
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--run', runId, '--replayer', 'R1', '--session-id', 'R1', '--items-file', items, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const rep = readRunReplays(execDir, runId)[0].replay
    assert.match(rep.executedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
    assert.ok(Number.isFinite(Date.parse(rep.executedAt)))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('slot-acquire --queued 非负整数校验；事件带 queued', () => {
  const { root, execDir } = slotCliRoot()
  try {
    assert.match(exec('slot-acquire', '--rule', 'demo', '--model', 'm1', '--session-id', 'S1', '--kind', 'exec', '--queued', '-1', '--root', root).stderr, /--queued 必须是非负整数/)
    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec', '--queued', '2').status, 0)
    const st = JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8'))
    assert.equal(st.events.find((e) => e.action === 'acquire').queued, 2)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('AC17：锚行号越界 → exit 1、rejected、attempt +1', () => {
  const { root, execDir } = tempExec()
  try {
    const dispatched = spawnSync(process.execPath, [CLI, 'exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--root', root], { encoding: 'utf8' })
    assert.equal(dispatched.status, 0, dispatched.stderr)
    const file = join(root, 'bad-anchor.txt')
    const lines = goodElements.map((l) => (l.startsWith('anchor: ') ? `anchor: output/rules/${RULE}.md:99999` : l))
    writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${lines.join('\n')}\n`, 'utf8')
    const r = recordElements(root, file)
    assert.equal(r.status, 1, `${r.stdout}${r.stderr}`)
    const subs = readTaskSubmissions(execDir, 'T01')
    assert.equal(subs.length, 1)
    assert.equal(subs[0].submission.outcome, 'rejected')
    assert.equal(subs[0].submission.attempt, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-SLOT-02 同 (sessionId,kind) 未 release 再占 exit 2', () => {
  const { root } = slotCliRoot()
  try {
    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec').status, 0)
    const again = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(again.status, 2, `${again.stdout}${again.stderr}`)
    assert.match(again.stderr, /SESSION_ACTIVE: S1\/exec 已在槽位中/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('ab：零差异 → exit 0 且写证据文件', () => {
  const { root, execDir } = tempExecVersioned({ manifest: null, tasks: 'v9' })
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    const base = join(execDir, 'ab-base'); mkdirSync(base, { recursive: true })
    const cand = join(execDir, 'ab-cand'); mkdirSync(cand, { recursive: true })
    const items = { ...scriptReplayItems(answer()), o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
    for (const runId of runIds) for (const rid of ['R1', 'R2', 'R3']) {
      const body = JSON.stringify({ runId, replayerId: rid, items }, null, 2)
      for (const dir of [base, cand]) writeFileSync(join(dir, `${runId}-${rid}.json`), body)
    }
    const r = abCli(root, '--baseline', base, '--candidate', cand, '--to', 'v10')
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /^ab pairs=9 items=54 diffs=0$/m)
    const ev = JSON.parse(readFileSync(join(execDir, 'ab-v9-v10.json'), 'utf8'))
    assert.equal(ev.diffs, 0)
    assert.equal(ev.from, 'v9')
    assert.equal(ev.to, 'v10')
    assert.ok(ev.generatedAt)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('firstPass 派生：全 attempt=1 → true；judge 写入 manifest；无提交史 → unknown', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    assert.deepEqual(deriveFirstPass(execDir, 'T01'), { firstPass: true, submissionCount: 3 })
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir })
    assert.equal(out.manifest.tasks.T01.models['test-model'].firstPass, true)
    assert.equal(out.manifest.tasks.T01.models['test-model'].submissionCount, 3)
    const t3 = judgeTask('demo', 'T03', {}, { execDir })
    assert.equal(t3.manifest.tasks.T03.models.unknown.firstPass, 'unknown')
    assert.equal(t3.manifest.tasks.T03.models.unknown.submissionCount, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }

  // spec §5：同一执行者先被拒一次、改至全过（accepted attempt=2）→ manifest firstPass=false、submissionCount=4
  const second = tempExec()
  try {
    recordExecRun('demo', 'T01', { executorId: 'exec-1', sessionId: 'S1', model: 'test-model', note: 'test-note', answer: answer({ anchor: '见上文' }) }, { execDir: second.execDir })
    const runIds = seedRuns(second.execDir, [answer(), answer(), answer()])
    seedReplays(second.execDir, runIds)
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir: second.execDir })
    assert.equal(out.status, 'pass')
    assert.equal(out.manifest.tasks.T01.models['test-model'].firstPass, false)
    assert.equal(out.manifest.tasks.T01.models['test-model'].submissionCount, 4)

    // 新一轮（v3）全一次通过：先按版本前置清 v2 产物，attempt 换轮重置、不撞名
    cleanByVersion(second.execDir, 'v3')
    for (const eid of ['exec-1', 'exec-2', 'exec-3']) {
      recordExecRun('demo', 'T01', { executorId: eid, sessionId: 'S1', model: 'test-model', answer: answer(), specVersion: 'v3' }, { execDir: second.execDir })
    }
    assert.deepEqual(deriveFirstPass(second.execDir, 'T01', 'v3'), { firstPass: true, submissionCount: 3 })
  } finally {
    rmSync(second.root, { recursive: true, force: true })
  }
})

test('TC-WIN-09 补位后新窗口段填满 4 → 不判', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      ...['A1', 'A2', 'A3', 'A4'].map((s, i) => winEv(s, 'acquire', i, { queued: 20 })),
      winEv('A1', 'release', 4, { outcome: 'ok', queued: 20 }),
      winEv('A5', 'acquire', 5, { queued: 20 }),
      ...['A2', 'A3', 'A4', 'A5'].map((s, i) => winEv(s, 'release', 6 + i, { outcome: 'ok' })),
    ], 4)
    const v = verifyWin(root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.doesNotMatch(v.stdout, /IDLE_SPIN/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('CLI replay --items-file 写出复述（happy path，落模型单层目录，TC-EXEC-07）', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    stampForReplayArgs(root, ['--run', runId, '--replayer', 'R1'])
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--run', runId, '--replayer', 'R1', '--session-id', 'R1', '--items-file', items, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    // 目标布局：replays/<模型>/<runId>/<replayerId>/attempt-1.json
    const flat = join(execDir, 'replays', `${runId}-R1.json`)
    assert.equal(existsSync(flat), false, '不得平铺在 replays/ 根层')
    const nested = join(execDir, 'replays', 'test-model', runId, 'R1', 'attempt-1.json')
    assert.equal(existsSync(nested), true, `应落在 ${nested}`)
    const out = JSON.parse(readFileSync(nested, 'utf8'))
    assert.deepEqual(out.items, replayItems())
    assert.equal(out.attempt, 1)
    assert.equal(out.outcome, 'accepted')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay 单条缺 --session-id → exit 2 且 replays 零新增', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    const before = countJson(join(execDir, 'replays'))
    const r = exec('replay', '--rule', 'demo', '--task', 'T01', '--run', runId, '--replayer', 'R1', '--items-file', items, '--root', root)
    assert.equal(r.status, 2)
    assert.match(r.stderr, /--session-id/)
    assert.equal(countJson(join(execDir, 'replays')), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-HAND-03：replay-input --handoff 产出三件，input.md 与 stdout 一致', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    const h = join(root, 'hr')
    const r = execCli(['replay-input', '--rule', 'demo', '--run', runId, '--model', 'test-model', '--handoff', h, '--root', root])
    assert.equal(r.status, 0, r.stderr)
    assert.deepEqual(readdirSync(h).sort(), ['input.md', 'replay-items.json', 'task.md'])
    assert.equal(readFileSync(join(h, 'input.md'), 'utf8'), r.stdout)
    assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(h, 'replay-items.json'), 'utf8'))), ['o1', 'o2', 'o3', 'o4', 'o5', 'o6'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-WIN-05 stale-release 断开窗口段，段内最大 3 判 1 条', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      winEv('A1', 'acquire', 0, { queued: 20 }), winEv('A2', 'acquire', 1, { queued: 20 }), winEv('A3', 'acquire', 2, { queued: 20 }),
      winEv('A1', 'stale-release', 3), winEv('A2', 'release', 4), winEv('A3', 'release', 5),
    ], 3)
    const v = verifyWin(root)
    assert.equal(v.status, 1, `${v.stdout}${v.stderr}`)
    assert.equal((v.stdout.match(/IDLE_SPIN/g) ?? []).length, 1)
    assert.doesNotMatch(v.stdout, /UNPAIRED_RELEASE/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('exec-prompt 默认产出 elements：含格式规范与指纹（AC1）', () => {
  const { root, execDir } = tempActiveRuleRoot()
  try {
    const r = spawnSync(process.execPath, [CLI, 'exec-prompt', '--rule', RULE, '--task', 'T02', '--executor', 'E1', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.ok(r.stdout.includes(`format-spec-sha: ${formatSpecSha()}`), '缺指纹行')
    assert.match(r.stdout, /^hasNumbers: /m)
    assert.doesNotMatch(r.stdout, /scripts\/eval\/wrap-answer\.mjs/, '不得再给 flags 调用命令')
    // 派发不写计时（TIME-P1）：计时只由 slot-acquire 写
    assert.equal(existsSync(join(execDir, 'timing', 'T02-E1.json')), false, 'exec-prompt 不得写 timing')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-WIN-03 窗口只占 1 槽 → IDLE_SPIN 恰 1 条', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [winEv('A1', 'acquire', 0, { queued: 20 }), winEv('A1', 'release', 1)], 1)
    const v = verifyWin(root)
    assert.equal(v.status, 1, `${v.stdout}${v.stderr}`)
    assert.equal((v.stdout.match(/IDLE_SPIN/g) ?? []).length, 1)
    assert.doesNotMatch(v.stdout, /UNPAIRED_RELEASE/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('CLI round-meta：rule 不存在 → exit 2，且不建目录', () => {
  const { root } = tempExec()
  try {
    const ghost = join(root, 'data/docgen/models/rules/jsons')
    const r = spawnSync(process.execPath, [CLI, 'round-meta', '--rule', 'nope', '--root', root, '--model', 'ModelA', '--duration-ms', '1000', '--note', 'x'], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(`${r.stdout}${r.stderr}`, /找不到 rule 的执行度目录/)
    assert.equal(existsSync(join(ghost, 'nope')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-BUD-04 slot-acquire 超预算 exit 2 且不动账本', () => {
  const { root, execDir } = budgetSlotFixture(50)
  try {
    const r = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /BUDGET_EXCEEDED: 已用 50 ≥ 上限 50/)
    assert.equal(existsSync(join(execDir, 'scheduling.json')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-HAND-02：stability-prompt --handoff 产出两件', () => {
  const { root } = tempExec()
  try {
    const h = join(root, 'hs')
    const r = execCli(['stability-prompt', '--rule', 'demo', '--task', 'T01', '--variant', 'v1', '--model', 'm', '--handoff', h, '--root', root])
    assert.equal(r.status, 0, r.stderr)
    assert.deepEqual(readdirSync(h).sort(), ['elements.json', 'task.md'])
    assert.ok(headLines(join(h, 'task.md'), 5).includes('统计规则文件数'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-GLB-14 --rules 与 --rule 同给 → exit 2 互斥', () => {
  const root = twoRuleRoot()
  try {
    const r = exec('verify-scheduling', '--rules', 'a,b', '--rule', 'a', '--root', root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /互斥/)
    assert.doesNotMatch(r.stdout, /^(OK|FAIL)/m)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-13 reject 在 inFlight<4、随后补到 4 → 不判（P1-2 取舍）', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      winEv('A1', 'acquire', 0, { queued: 20 }), winEv('A2', 'acquire', 1, { queued: 20 }),
      winEv('A3', 'reject', 2, { queued: 1 }),
      winEv('A3', 'acquire', 3, { queued: 20 }), winEv('A4', 'acquire', 4, { queued: 20 }),
      ...['A1', 'A2', 'A3', 'A4'].map((s, i) => winEv(s, 'release', 5 + i, { outcome: 'ok' })),
    ], 4)
    const v = verifyWin(root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.doesNotMatch(v.stdout, /IDLE_SPIN/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-SLOT-05 账本坏 JSON → exit 2', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeFileSync(join(execDir, 'scheduling.json'), '{bad json')
    const r = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /调度账本损坏/)
    assert.match(r.stderr, /不是合法 JSON/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('judge：自证指到空字段 / 复述不足 3 份 / 稳定性不一致 / 原样重复 / run 不足', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    assert.throws(() => judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir }), /复述不足 3 份/)
    seedReplays(execDir, runIds)
    const emptyField = judgeTask('demo', 'T01', { stability: MIXED_STABILITY, attribution: attribution() }, { execDir })
    assert.equal(emptyField.status, 'failed')
    assert.ok(emptyField.reasons.some((r) => r.includes('稳定性 3 次判定不一致')))
    const repeated = ['v1', 'v1', 'v1'].map((variant) => ({ variant, verdict: 'pass' }))
    const repeatOut = judgeTask('demo', 'T01', { stability: repeated, attribution: attribution() }, { execDir })
    assert.equal(repeatOut.status, 'failed')
    assert.ok(repeatOut.reasons.some((r) => r.includes('原样重复')))
    assert.equal(judgeTask('demo', 'T03', {}, { execDir }).status, 'out-of-spec')

    const small = tempExec()
    try {
      seedRuns(small.execDir, [answer(), answer()])
      assert.throws(() => judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir: small.execDir }), /不足 3 份/)
    } finally {
      rmSync(small.root, { recursive: true, force: true })
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judgeTask 不带 --model：循环判定两模型（TC-EXEC-13）', () => {
  const { root, execDir } = tempTwoModelExec()
  try {
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir })
    assert.equal(out.results.length, 2)
    assert.equal(out.failures.length, 0)
    assert.deepEqual(out.results.map((r) => r.modelId).sort(), ['ModelA', 'ModelB'])
    assert.equal(out.manifest.overall, 'pass')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：执行者自证承认缺义务（3 份复述也读成缺）→ 仍然 failed', () => {
  const { root, execDir } = tempExec()
  try {
    const lacking = answer({ selfCheck: selfCheck({ o3: { status: 'missing' } }) })
    const runIds = seedRuns(execDir, [lacking, answer(), answer()])
    seedReplays(execDir, runIds, (runId, rid) => (runId === runIds[0] ? replayItems({ o3: { status: 'missing' } }) : replayItems()))
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY, attribution: attribution() }, { execDir })
    assert.equal(out.status, 'failed')
    assert.ok(out.reasons.some((r) => r.includes('自证承认缺义务')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-ATT-06/07/08/15：旧平铺读作 attempt 1；新目录存在时不双读、不改旧文件', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    const flatDir = join(execDir, 'replays', 'test-model')
    mkdirSync(flatDir, { recursive: true })
    const flat = join(flatDir, `${runId}-R1.json`)
    writeFileSync(flat, JSON.stringify({ runId, replayerId: 'R1', items: replayItems(), sessionId: 'S1' }))
    const legacyOnly = readRunReplays(execDir, runId)
    assert.equal(legacyOnly.length, 1)
    assert.equal(legacyOnly[0].replay.attempt, 1)
    assert.equal(legacyOnly[0].replay.outcome, 'accepted')

    writeFileSync(join(flatDir, `${runId}-R2.json`), JSON.stringify({ runId, replayerId: 'R2', items: replayItems(), sessionId: 'S2' }))
    recordExecReplay('demo', 'T01', { runId, replayerId: 'R1', sessionId: 'S3', items: replayItems() }, { execDir })
    const both = readRunReplays(execDir, runId)
    assert.equal(both.length, 1, '目录级：新目录存在则平铺不读')
    assert.equal(both[0].replay.replayerId, 'R1')
    assert.equal(JSON.parse(readFileSync(flat, 'utf8')).attempt, undefined, '旧平铺不被改写')
    assert.equal(existsSync(flat), true)

    // 回归：根层与模型层旧平铺并存时，模型层优先（不得反转成根层优先）
    const otherId = 'T01-99'
    writeFileSync(join(execDir, 'replays', `${otherId}-R1.json`), JSON.stringify({ runId: otherId, replayerId: 'R1', items: replayItems(), sessionId: 'ROOT' }))
    writeFileSync(join(flatDir, `${otherId}-R1.json`), JSON.stringify({ runId: otherId, replayerId: 'R1', items: replayItems(), sessionId: 'MODEL' }))
    const legacyPair = readRunReplays(execDir, otherId)
    assert.equal(legacyPair.length, 1)
    assert.equal(legacyPair[0].replay.sessionId, 'MODEL')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('attemptNo 按 (task, model) 递增：ModelB 首份 run attemptNo=1（TC-EXEC-02）', () => {
  const { root, execDir } = tempExec()
  try {
    recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', model: 'ModelA', answer: answer() }, { execDir })
    recordExecRun('demo', 'T01', { executorId: 'e2', sessionId: 'S2', model: 'ModelA', answer: answer() }, { execDir })
    const b1 = recordExecRun('demo', 'T01', { executorId: 'e3', sessionId: 'S3', model: 'ModelB', answer: answer() }, { execDir })
    assert.equal(b1.run.attemptNo, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay-slim：正常轮 fallback=[]；回退追加 version/reason/at', () => {
  const dir = mkdtempSync(join(tmpdir(), 'replay-slim-'))
  try {
    assert.deepEqual(readReplaySlim(dir, 'R1'), { used: false, checklistSha: null, fallback: [] })
    writeReplaySlim(dir, 'R1', { used: true, checklistSha: 'abc', fallback: [] })
    assert.deepEqual(readReplaySlim(dir, 'R1'), { used: true, checklistSha: 'abc', fallback: [] })
    writeReplaySlim(dir, 'R1', { used: false, checklistSha: 'abc', fallback: [{ version: 'v1', reason: 'x', at: 't' }] })
    assert.equal(readReplaySlim(dir, 'R1').fallback.length, 1)
    assert.deepEqual(Object.keys(readReplaySlim(dir, 'R1').fallback[0]), ['version', 'reason', 'at'])
    // 分轮隔离：另一轮不覆盖 R1
    writeReplaySlim(dir, 'R2', { used: true, checklistSha: 'def', fallback: [] })
    assert.equal(readReplaySlim(dir, 'R1').used, false)
    assert.equal(readReplaySlim(dir, 'R2').used, true)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('record：note 超过 200 字符时截断', () => {
  const { root, execDir } = tempExec()
  try {
    const long = 'x'.repeat(300)
    const ok = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', answer: answer(), model: 'test-model', note: long }, { execDir })
    assert.equal(ok.submission.note.length, 200)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('parseReplayItems：文件非 JSON 报读取失败', () => {
  const dir = mkdtempSync(join(tmpdir(), 'replay-items-'))
  const p = join(dir, 'bad.json')
  writeFileSync(p, 'not json', 'utf8')
  try {
    assert.throws(
      () => parseReplayItems({ 'items-file': p }),
      (e) => e.exitCode === 2 && e.message.startsWith('--items-file 读取失败：'),
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('--replays-dir：相对值落在 executionDir 下；绝对路径与 .. 越界 exit 2', () => {
  const execDir = join(REPO, 'data', 'docgen', 'models', 'rules', 'jsons', RULE, 'execution')
  assert.equal(resolveReplaysDir(execDir, 'replays-slim'), join(execDir, 'replays-slim'))
  assert.equal(resolveReplaysDir(execDir, undefined), join(execDir, 'replays'))
  assert.throws(() => resolveReplaysDir(execDir, join(execDir, 'replays')), (e) => e.exitCode === 2 && /绝对路径/.test(e.message))
  assert.throws(() => resolveReplaysDir(execDir, '..\\..\\tmp'), (e) => e.exitCode === 2 && /越界/.test(e.message))
})

test('anchorResolvable：Windows 盘符大小写不敏感', { skip: process.platform !== 'win32' }, () => {
  const abs = join(REPO, 'output', 'rules', `${RULE}.md`)
  const lower = abs.charAt(0).toLowerCase() + abs.slice(1)
  assert.equal(anchorResolvable(`${lower}:6`), true)
})

test('TC-DOC-02 失败补步表含 OVER_ISSUE_GLOBAL 行', () => {
  assert.ok(failureRows.some((l) => /^\|\s*`?OVER_ISSUE_GLOBAL`?\s*\|/.test(l)), '缺 OVER_ISSUE_GLOBAL 补步行')
})

test('TC-M4-02：有数字 + 查无记录 → o4 / o5 satisfied', () => {
  const a = {
    ...answer(),
    hasNumbers: true,
    numbersCommand: 'node -e "console.log(1)"',
    anchor: '命令：node -e "console.log(1)"；输出首行：1',
    anchorQuote: '1', claimSubject: 'console.log(1)', claimValue: '1',
    lookupHit: false, missReport: '在 retro-skills 仓库 rules/ 目录检索 *.md：结果 0 条',
  }
  const s = scriptReplayItems(a)
  assert.deepEqual(s.o4, { status: 'satisfied', where: 'numbersCommand' })
  assert.deepEqual(s.o5, { status: 'satisfied', where: 'missReport' })
})
