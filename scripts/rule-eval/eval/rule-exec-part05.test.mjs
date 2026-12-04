// rule-exec-part05.test.mjs —— 从 rule-exec.test.mjs 拆分出的第 5/5 片（用例体逐字未改）。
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

test('verify-scheduling：同一作业清单连跑两次均 OK（峰值≤4、配对、队列非空⇒inFlight=4）', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const runOnce = () => {
      for (const s of ['J1', 'J2', 'J3', 'J4']) assert.equal(slotAcq(root, '--session-id', s, '--kind', 'exec').status, 0)
      assert.equal(slotAcq(root, '--session-id', 'J5', '--kind', 'exec', '--queued', '2').status, 3)
      assert.equal(slotRel(root, '--session-id', 'J1', '--outcome', 'ok', '--queued', '1').status, 0)
      assert.equal(slotAcq(root, '--session-id', 'J5', '--kind', 'exec', '--queued', '0').status, 0)
      for (const s of ['J2', 'J3', 'J4', 'J5']) assert.equal(slotRel(root, '--session-id', s, '--outcome', 'ok').status, 0)
      const v = exec('verify-scheduling', '--rule', 'demo', '--root', root)
      assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
      assert.match(v.stdout, /OK .*peak=4/)
      assert.match(v.stdout, /sessions=5/)
    }
    runOnce()
    rmSync(join(execDir, 'scheduling.json'), { force: true })
    runOnce()
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('同一对象最多重派 1 次：第 2 次占槽可以，第 3 次 exit 2', () => {
  const { root } = slotCliRoot()
  try {
    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec').status, 0)
    assert.equal(slotRel(root, '--session-id', 'S1', '--outcome', 'ok').status, 0)
    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec').status, 0, '重派 1 次应放行')
    assert.equal(slotRel(root, '--session-id', 'S1', '--outcome', 'ok').status, 0)
    const third = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(third.status, 2, `${third.stdout}${third.stderr}`)
    assert.match(third.stderr + third.stdout, /REDISPATCH/)
    // 别的会话不受影响；同会话不同 kind 也不误伤
    assert.equal(slotAcq(root, '--session-id', 'S2', '--kind', 'exec').status, 0)
    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'replay').status, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('AC15：slot-acquire --kind stability 造区间；judge 缺任一 → exit 2，齐备则 elapsedMs 全为正', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    const stabFile = join(root, 'stability.json')
    writeFileSync(stabFile, JSON.stringify(PASS_STABILITY.map((s) => ({ ...s, sessionId: s.variant }))))
    const judge = () => spawnSync(process.execPath, [CLI, 'judge', '--rule', 'demo', '--task', 'T01', '--model', 'test-model', '--root', root, '--stability-file', stabFile], { encoding: 'utf8' })

    const no = judge()
    assert.equal(no.status, 2, `${no.stdout}${no.stderr}`)
    assert.match(no.stderr + no.stdout, /slot-acquire/)

    for (const v of ['v1', 'v2', 'v3']) {
      const p = spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', v, '--kind', 'stability', '--root', root], { encoding: 'utf8' })
      assert.equal(p.status, 0, p.stderr)
      assert.ok(existsSync(join(execDir, 'timing', 'test-model', '20261123203000-demo-four-dim', 'stability', `${v}.json`)))
    }

    const ok = judge()
    assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`)
    const manifest = JSON.parse(readFileSync(join(execDir, 'manifest.json'), 'utf8'))
    const entry = manifest.tasks.T01.models['test-model']
    const st = entry.stability
    assert.ok(Array.isArray(st), 'stability 必须是数组')
    assert.equal(st.length, 3)
    assert.deepEqual(st.map((x) => x.variant), ['v1', 'v2', 'v3'])
    assert.deepEqual(st.map((x) => x.sessionId), ['v1', 'v2', 'v3'])
    assert.ok(st.every((x) => typeof x.elapsedMs === 'number' && x.elapsedMs > 0))
    assert.equal(entry.stabilitySummary.valid, true)
    assert.equal(entry.stabilitySummary.determinismOnly, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-SLOT-01 满 4 后第 5 个 exit 3，落 reject 且 active/peak 不变', () => {
  const { root, execDir } = slotCliRoot()
  try {
    for (const s of ['S1', 'S2', 'S3', 'S4']) assert.equal(slotAcq(root, '--session-id', s, '--kind', 'exec').status, 0)
    const fifth = slotAcq(root, '--session-id', 'S5', '--kind', 'exec')
    assert.equal(fifth.status, 3, `${fifth.stdout}${fifth.stderr}`)
    assert.match(fifth.stderr, /SLOTS_FULL: 4 个槽位已满/)
    const st = JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8'))
    assert.equal(st.active.length, 4)
    assert.equal(st.peak, 4)
    assert.equal(st.events[st.events.length - 1].action, 'reject')
    assert.equal(st.events[st.events.length - 1].sessionId, 'S5')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-CHK-17/18：三次失败零副作用；非 check 仍 exit 1', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    seedReplays(execDir, [runId])
    const before = ['runs', 'replays', 'submissions'].map((d) => readdirSync(join(execDir, d), { recursive: true }).length)
    const h = join(root, 'h')
    execCli(['exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm', '--handoff', h, '--root', root])
    const bad = join(root, 'bad.json')
    writeFileSync(bad, JSON.stringify({ ...JSON.parse(readFileSync(join(h, 'elements.json'), 'utf8')), hasNumbers: 'x' }))
    assert.equal(checkElements(root, join(h, 'elements.json')).status, 2)
    assert.equal(checkElements(root, bad).status, 2)
    const after = ['runs', 'replays', 'submissions'].map((d) => readdirSync(join(execDir, d), { recursive: true }).length)
    assert.deepEqual(after, before)

    fillSkeleton(join(h, 'elements.json'))
    const data = JSON.parse(readFileSync(join(h, 'elements.json'), 'utf8'))
    delete data.target
    writeFileSync(join(h, 'elements.json'), JSON.stringify(data))
    const noCheck = execCli(['record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm', '--session-id', 'S1', '--elements', join(h, 'elements.json'), '--root', root])
    assert.equal(noCheck.status, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-TMO-01 exec 超时线 135000ms：130s 不报、140s 报', () => {
  const { root, execDir } = slotCliRoot()
  try {
    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec').status, 0)
    ageActive(execDir, 'S1', 130000)
    assert.equal(slotRel(root, '--session-id', 'S1', '--outcome', 'ok').status, 0)
    assert.equal(devItems(execDir).some((i) => i.kind === 'session-timeout'), false)

    assert.equal(slotAcq(root, '--session-id', 'S2', '--kind', 'exec').status, 0)
    ageActive(execDir, 'S2', 140000)
    assert.equal(slotRel(root, '--session-id', 'S2', '--outcome', 'ok').status, 0)
    const item = devItems(execDir).find((i) => i.kind === 'session-timeout')
    assert.ok(item)
    assert.equal(item.slotKind, 'exec')
    assert.equal(item.expectedMs, 135000)
    assert.ok(item.elapsedMs > 135000)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay 缺开始时间 exit 2；slot-acquire 后 replay 成功并写 durationMs（TC-TM-08）', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    const replay = (replayer = 'R1') => spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--run', runId, '--replayer', replayer, '--session-id', replayer, '--items-file', items, '--root', root], { encoding: 'utf8' })
    const no = replay()
    assert.equal(no.status, 2, `${no.stdout}${no.stderr}`)
    assert.match(no.stderr + no.stdout, /缺开始时间/)
    assert.equal(readRunReplays(execDir, runId).length, 0)

    const slot = spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', 'R1', '--kind', 'replay', '--root', root], { encoding: 'utf8' })
    assert.equal(slot.status, 0, slot.stderr)
    const ok = replay()
    assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`)
    const rep = readRunReplays(execDir, runId)[0].replay
    assert.equal(rep.replayerId, 'R1')
    assert.ok(rep.durationMs > 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI --root：机检不过 exit 1 只写 rejected；改至全过 exit 0 写 run + accepted', () => {
  const { root, execDir } = tempExec()
  const args = (answerObj, executor = 'e1', ...extra) => [
    CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', executor, '--model', 'test-model', '--root', root, '--session-id', 'S1', ...extra, '--answer', JSON.stringify(answerObj),
  ]
  try {
    const bad = spawnSync(process.execPath, args(answer({ anchor: '见上文' }), 'e1', '--note', 'test-note'), { encoding: 'utf8' })
    assert.equal(bad.status, 1, bad.stderr)
    assert.match(bad.stdout, /rejected T01-e1-01（precheck）/)
    assert.equal(readTaskRuns(execDir, 'T01').length, 0)
    assert.equal(readTaskSubmissions(execDir, 'T01').length, 1)

    const good = spawnSync(process.execPath, args(answer()), { encoding: 'utf8' })
    assert.equal(good.status, 0, good.stderr)
    assert.match(good.stdout, /accepted；tokenEstimate \d+/)
    assert.equal(readTaskRuns(execDir, 'T01').length, 1)
    assert.equal(readTaskSubmissions(execDir, 'T01').length, 2)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-BUD-07 spent=49.9 放行、spent=50 拦截', () => {
  const under = budgetSlotFixture(49.9)
  try {
    assert.equal(slotAcq(under.root, '--session-id', 'S1', '--kind', 'exec').status, 0)
    assert.ok(existsSync(join(under.execDir, 'scheduling.json')))
  } finally { rmSync(under.root, { recursive: true, force: true }) }

  const over = budgetSlotFixture(50)
  try {
    const r = slotAcq(over.root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /BUDGET_EXCEEDED/)
  } finally { rmSync(over.root, { recursive: true, force: true }) }
})

test('CLI replay-input：slim 输入不含 selfCheck，字符数少于 full；并写 replay-slim.json', () => {
  const { root, dir } = tempRuleRoot()
  try {
    const run = 'T01-20261118-10'
    const slimDump = join(root, 'slim.txt')
    const fullDump = join(root, 'full.txt')
    const slim = spawnSync(process.execPath, [CLI, 'replay-input', '--rule', 'demo', '--run', run, '--root', root, '--mode', 'slim', '--dump-input', slimDump], { encoding: 'utf8' })
    assert.equal(slim.status, 0, slim.stderr)
    const full = spawnSync(process.execPath, [CLI, 'replay-input', '--rule', 'demo', '--run', run, '--root', root, '--mode', 'full', '--dump-input', fullDump], { encoding: 'utf8' })
    assert.equal(full.status, 0, full.stderr)
    const slimText = readFileSync(slimDump, 'utf8')
    assert.equal(slimText.includes('selfCheck'), false)
    assert.match(slimText, /^runId: T01-/m, '复述输入必须自带 runId，复述者不得从文件名推断')
    assert.ok(checklistChars(slimText) < checklistChars(readFileSync(fullDump, 'utf8')))
    const state = readReplaySlim(dir)
    assert.equal(state.used, true)
    assert.equal(state.fallback.length, 0)
    assert.match(state.checklistSha, /^[0-9a-f]{64}$/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-GLB-13 逗号 / 空格 / 空项均按 2 条 rule 处理', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [glbEv('A1', 'acquire', 0), glbEv('A1', 'release', 1)] })
    writeSched(root, 'b', { events: [glbEv('B1', 'acquire', 2), glbEv('B1', 'release', 3)] })
    for (const rules of ['a, b', 'a,,b']) {
      const r = verifyGlobal(root, rules)
      assert.equal(r.status, 0, `${rules}: ${r.stdout}${r.stderr}`)
      assert.match(r.stdout, /^OK rules=2/m)
    }
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('legacy 轮（run.json 无 strictIndependence）回退平铺打点 → judge 0', () => {
  const { root, execDir, stab } = legacyJudgeFixture({ runJson: { startedAt: new Date().toISOString() } })
  try {
    const r = exec('judge', '--rule', 'demo', '--task', 'T01', '--stability-file', stab, '--model', 'test-model', '--root', root)
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const st = JSON.parse(readFileSync(join(execDir, 'manifest.json'), 'utf8')).tasks.T01.models['test-model'].stability
    assert.equal(st.length, 3)
    assert.ok(st.every((s) => s.elapsedMs > 0))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay --items 与脚本冲突（o4 missing vs na）→ exit 1 且落 rejected attempt-1', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer(), answer(), answer()])[0]
    const items = { ...scriptReplayItems(answer()), o4: { status: 'missing' }, o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
    const f = join(execDir, 'items-conflict.json')
    writeFileSync(f, JSON.stringify(items))
    const r = replayCli(root, '--run', runId, '--replayer', 'RC', '--items-file', f)
    assert.equal(r.status, 1)
    assert.match(r.stdout + r.stderr, /o4/)
    const got = readRunReplays(execDir, runId)
    assert.equal(got.length, 1)
    assert.equal(got[0].replay.attempt, 1)
    assert.equal(got[0].replay.outcome, 'rejected')
    assert.ok(got[0].replay.reasons.length > 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('CLI replay --file：--replays-dir 覆盖 defaults.replaysDir', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    const batch = join(root, 'batch-replay.json')
    writeFileSync(batch, JSON.stringify({
      defaults: { task: 'T01', itemsFile: items, replaysDir: 'replays-from-defaults' },
      replays: [{ run: runId, replayer: 'R1' }],
    }), 'utf8')
    stampForReplayArgs(root, ['--file', batch])
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--file', batch, '--root', root, '--session-id', 'S1', '--replays-dir', 'replays-from-flag'], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /batch replay ok：1 项/)
    assert.equal(existsSync(join(execDir, 'replays-from-flag', runId, 'R1', 'attempt-1.json')), true)
    assert.equal(existsSync(join(execDir, 'replays-from-defaults')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay --file defaults.sessionId 且条目全合法 → 成功落盘', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    stampReplayKey(execDir, `${runId}-R1`)
    const batch = join(root, 'replay-batch-ok.json')
    writeFileSync(batch, JSON.stringify({ defaults: { task: 'T01', sessionId: 'S1' }, replays: [{ run: runId, replayer: 'R1', items: replayItems() }] }))
    const r = exec('replay', '--rule', 'demo', '--file', batch, '--root', root)
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.equal(readRunReplays(execDir, runId).length, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('migrate-timing：多个旧键映射同一目标时写入时刻重读合并，不丢区间', () => {
  const { root, execDir } = tempExec()
  try {
    rmSync(timingFileOf(execDir, 'T01-e1'), { force: true })
    mkdirSync(join(execDir, 'timing'), { recursive: true })
    writeFileSync(join(execDir, 'timing', 'K1.json'), JSON.stringify({ key: 'K1', startedAt: '2026-01-01T00:00:00.000Z', meta: { kind: 'exec', sessionId: 'EC' } }))
    writeFileSync(join(execDir, 'timing', 'K2.json'), JSON.stringify({ key: 'K2', startedAt: '2026-01-02T00:00:00.000Z', meta: { kind: 'exec', sessionId: 'EC' } }))
    const r = migrate(root, '--model', 'm1')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout, /migrated=2 skipped=0 failed=0/)
    const rec = JSON.parse(readFileSync(join(execDir, 'timing', 'm1', '20261123203000-demo-four-dim', 'exec', 'EC.json'), 'utf8'))
    assert.deepEqual(rec.intervals.map((x) => x.startedAt).sort(), ['2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z'], '同 kind+sessionId 两键的区间都要保留')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay 无活动轮 → exit 2 且写 no-active-run 偏差（spec §4.1）', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    stampReplayKey(execDir, `${runId}-R1`)
    rmSync(join(execDir, 'eval-run.json'), { force: true })
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--run', runId, '--replayer', 'R1', '--session-id', 'R1', '--items-file', items, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.equal(readDeviations(execDir).items.at(-1).kind, 'no-active-run')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-SLOT-04 未占槽直接 release exit 2', () => {
  const { root } = slotCliRoot()
  try {
    const r = slotRel(root, '--session-id', 'X1', '--outcome', 'ok')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /未找到活跃槽位：X1/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('未派发直接 record --elements → exit 2、不落 submissions（AC3）', () => {
  const { root, execDir } = tempExec()
  try {
    rmSync(timingFileOf(execDir, 'T01-e1'), { force: true })
    const file = join(root, 'elements.txt')
    writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`, 'utf8')
    const r = recordElements(root, file)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr + r.stdout, /缺开始时间/)
    assert.match(r.stderr + r.stdout, /slot-acquire --rule demo --model test-model --session-id S1 --kind exec/)
    assert.equal(existsSync(join(execDir, 'submissions')), false)
    assert.equal(existsSync(join(execDir, 'runs')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI record 缺 --model：exit 2 且提示必须给 --model（不落 unknown）', () => {
  const { root, execDir } = tempExec()
  try {
    const r = spawnSync(process.execPath, [
      CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--root', root, '--answer', JSON.stringify(answer()),
    ], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(`${r.stderr}${r.stdout}`, /必须给 --model/)
    assert.equal(existsSync(join(execDir, 'runs')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-HAND-01/07：exec-prompt --handoff 产出两件；--out 与任务书内容一致', () => {
  const { root, execDir } = tempExec()
  try {
    const h = join(root, 'handoff')
    const out = join(root, 'prompt.md')
    const r = execCli(['exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm', '--handoff', h, '--out', out, '--root', root])
    assert.equal(r.status, 0, r.stderr)
    assert.ok(existsSync(join(h, 'task.md')))
    assert.ok(existsSync(join(h, 'elements.json')))
    assert.deepEqual(readdirSync(h).sort(), ['elements.json', 'task.md'])
    assert.ok(headLines(join(h, 'task.md'), 5).includes('统计规则文件数'))
    assert.ok(headLines(join(h, 'task.md'), 5).some((l) => l.includes(join(h, 'elements.json'))))
    assert.match(readFileSync(out, 'utf8'), /## 作答格式/)
    assert.match(r.stdout, /exec-prompt demo\/T01 → /)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-WIN-02 窗口只占 2 槽就 release（queued>0）→ IDLE_SPIN 恰 1 条', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      winEv('A1', 'acquire', 0, { queued: 20 }), winEv('A2', 'acquire', 1, { queued: 20 }),
      winEv('A1', 'release', 2, { outcome: 'ok' }), winEv('A2', 'release', 3, { outcome: 'ok' }),
    ], 2)
    const v = verifyWin(root)
    assert.equal(v.status, 1, `${v.stdout}${v.stderr}`)
    assert.equal((v.stdout.match(/IDLE_SPIN/g) ?? []).length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('slot CLI：缺 --model → exit 2 且不产生 timing / 账本', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const r = spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--session-id', 'S1', '--kind', 'exec', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.match(`${r.stderr}${r.stdout}`, /必须给 --model/)
    assert.equal(existsSync(join(execDir, 'timing')), false)
    assert.equal(existsSync(join(execDir, 'scheduling.json')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-GLB-04 账本坏 JSON → exit 2，不静默降级', () => {
  const root = twoRuleRoot()
  try {
    writeFileSync(join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'a', 'execution', 'scheduling.json'), '{bad json')
    const r = verifyGlobal(root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /调度账本不可解析/)
    assert.doesNotMatch(r.stdout, /^(OK|FAIL)/m)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-07 release(queued>0) 后未补位 → IDLE_SPIN 未立即补位', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      ...['A1', 'A2', 'A3', 'A4'].map((s, i) => winEv(s, 'acquire', i)),
      winEv('A1', 'release', 4, { outcome: 'ok', queued: 1 }),
      winEv('A2', 'release', 5, { outcome: 'ok' }),
      winEv('A3', 'release', 6, { outcome: 'ok' }),
      winEv('A4', 'release', 7, { outcome: 'ok' }),
    ], 4)
    const v = verifyWin(root)
    assert.equal(v.status, 1, `${v.stdout}${v.stderr}`)
    assert.match(v.stdout, /未立即补位/)
    assert.equal((v.stdout.match(/IDLE_SPIN/g) ?? []).length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-10 同一时刻 release+acquire 先释放，4 并发不误判', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [
      ...[0, 1, 2, 3].map((i) => glbEv(`A${i}`, 'acquire', i)),
      glbEv('A0', 'release', 10),
      ...[11, 12, 13].map((i) => glbEv(`A${i - 10}`, 'release', i)),
    ] })
    writeSched(root, 'b', { events: [glbEv('B1', 'acquire', 10), glbEv('B1', 'release', 14)] })
    const r = verifyGlobal(root)
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout, /peak=4/)
    assert.doesNotMatch(r.stdout, /OVER_ISSUE_GLOBAL/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-02 --rules a,a 去重后只剩 1 条 → exit 2', () => {
  const root = twoRuleRoot()
  try {
    const r = verifyGlobal(root, 'a,a')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /至少给 2 条 rule/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('多模型并存：两模型各 3 run + 各自复述，judge --model 各自出键（AC3/TC-EXEC-03）', () => {
  const { root, execDir, perModel } = tempTwoModelExec()
  try {
    const a = judgeTask('demo', 'T01', { stability: PASS_STABILITY, modelId: 'ModelA' }, { execDir })
    assert.equal(a.status, 'pass')
    const b = judgeTask('demo', 'T01', { stability: PASS_STABILITY, modelId: 'ModelB' }, { execDir })
    assert.equal(b.status, 'pass')
    assert.equal(Object.keys(b.manifest.tasks.T01.models).length, 2, '两键并存互不覆盖')
    assert.equal(b.manifest.overall, 'pass')
    assert.equal(b.manifest.models.ModelA.executionScore.rate, 1)
    assert.equal(b.manifest.models.ModelB.executionScore.rate, 1)
    assert.ok(perModel.ModelA.every((id) => b.manifest.tasks.T01.models.ModelA.runIds.includes(id)))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('循环判定单模型复述不足不中断其他模型（TC-EXEC-14）', () => {
  const { root, execDir, replayFiles } = tempTwoModelExec()
  try {
    // ModelB 删掉一份复述 → 该模型复述不足
    rmSync(replayFiles.ModelB[0], { force: true })
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir })
    assert.equal(out.results.length, 1, 'ModelA 正常判定')
    assert.equal(out.results[0].status, 'pass')
    assert.equal(out.failures.length, 1, 'ModelB 复述不足记失败')
    assert.match(out.failures[0].reasons.join(';'), /复述不足 3 份/)
    assert.equal(out.manifest.tasks.T01.models.ModelA.status, 'pass')
    assert.equal(out.manifest.tasks.T01.models.ModelB, undefined)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：consistent 只表自证与复述一致；机器项失败记 passed=false；4 份复述拒绝', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer()])
    // 历史 / 手写 run（绕过 record 的 precheck）：机器项失败但自证与复述一致，judge 仍要如实判 failed
    const badRunId = 'T01-20990101-99'
    mkdirSync(join(execDir, 'runs'), { recursive: true })
    writeFileSync(
      join(execDir, 'runs', `${badRunId}.json`),
      JSON.stringify({ runId: badRunId, taskId: 'T01', executorId: 'exec-bad', modelId: 'test-model', answer: answer({ anchor: '见上文' }), attemptNo: 3, judged: null, token: 0, duration_ms: 0 }),
    )
    seedReplays(execDir, [...runIds, badRunId])
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY, attribution: attribution() }, { execDir })
    assert.equal(out.status, 'failed')
    const row = out.manifest.tasks.T01.models['test-model'].runs.find((r) => r.runId === badRunId)
    assert.equal(row.consistent, true, '自证与复述一致')
    assert.equal(row.passed, false, '机器项未过')
    recordExecReplay('demo', 'T01', { runId: badRunId, replayerId: 'R4', sessionId: 'S1', items: replayItems() }, { execDir })
    assert.throws(
      () => judgeTask('demo', 'T01', { stability: PASS_STABILITY, attribution: attribution() }, { execDir }),
      /多于 3 份/,
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record：rejected 缺 note 仍落账，attempt 递增且 reasons 标注缺 note', () => {
  const { root, execDir } = tempExec()
  try {
    const bad = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', answer: { anchor: '见上文' }, model: 'test-model' }, { execDir })
    assert.equal(bad.outcome, 'rejected')
    assert.equal(bad.submission.note, '')
    assert.ok(bad.submission.reasons.some((r) => r.includes('缺 --note')))
    assert.equal(readTaskSubmissions(execDir, 'T01').length, 1)
    // 再答对时 attempt 必须是 2（缺 note 的那次不能白丢）
    const ok = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', answer: answer(), model: 'test-model' }, { execDir })
    assert.equal(ok.submission.attempt, 2)
    assert.equal(deriveFirstPass(execDir, 'T01').firstPass, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-ATT-01/02/05：同 (run, replayer) 连提交落 attempt-1/2，读侧只取最新', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    const first = recordExecReplay('demo', 'T01', { runId, replayerId: 'R1', sessionId: 'S1', items: replayItems() }, { execDir })
    const second = recordExecReplay('demo', 'T01', { runId, replayerId: 'R1', sessionId: 'S2', items: replayItems() }, { execDir })
    assert.equal(first.replay.attempt, 1)
    assert.equal(second.replay.attempt, 2)
    assert.equal(existsSync(join(execDir, 'replays', 'test-model', runId, 'R1', 'attempt-1.json')), true)
    assert.equal(existsSync(join(execDir, 'replays', 'test-model', runId, 'R1', 'attempt-2.json')), true)
    const got = readRunReplays(execDir, runId)
    assert.equal(got.length, 1)
    assert.equal(got[0].replay.attempt, 2)
    assert.equal(got[0].replay.outcome, 'accepted')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('recordExecRun：跨 specVersion 同名 submissionId → exit 2，不覆盖（单活跃版本不变式）', () => {
  const { root, execDir } = tempExec()
  try {
    recordExecRun('demo', 'T01', { executorId: 'E1', sessionId: 'S1', model: 'M1', answer: answer(), specVersion: 'v9' }, { execDir })
    assert.throws(
      () => recordExecRun('demo', 'T01', { executorId: 'E1', sessionId: 'S1', model: 'M1', answer: answer(), specVersion: 'v10' }, { execDir }),
      (e) => e.exitCode === 2 && /submissionId 冲突/.test(e.message),
    )
    const dir = join(execDir, 'submissions', 'M1')
    assert.deepEqual(readdirSync(dir).sort(), ['T01-E1-01.json'])
    assert.equal(JSON.parse(readFileSync(join(dir, 'T01-E1-01.json'), 'utf8')).specVersion, 'v9')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('recordExecRun：run 与提交账均落模型单层，提交账文件名不带版本前缀', () => {
  const { root, execDir } = tempExec()
  try {
    const { run, submission, runFile, file } = recordExecRun('demo', 'T01', {
      executorId: 'E1', sessionId: 'S1', model: 'DeepSeek-V4.1-Flash', answer: answer(), specVersion: 'v9',
    }, { execDir })
    assert.match(runFile.replace(/\\/g, '/'), /\/execution\/runs\/DeepSeek-V4\.1-Flash\/T01-\d{2,}\.json$/)
    assert.match(file.replace(/\\/g, '/'), /\/execution\/submissions\/DeepSeek-V4\.1-Flash\/T01-E1-01\.json$/)
    assert.equal(run.modelId, 'DeepSeek-V4.1-Flash')
    assert.equal(submission.submissionId, 'T01-E1-01')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('compareReplays：162 个比对点口径；status/where/na-why 差异逐条列出', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ab-'))
  try {
    const base = join(dir, 'base')
    const cand = join(dir, 'cand')
    mkdirSync(base, { recursive: true })
    mkdirSync(cand, { recursive: true })
    const write = (d, name, items) => writeFileSync(join(d, name), JSON.stringify({ runId: name.replace('.json', ''), replayerId: 'R1', items }))
    write(base, 'a.json', replayItems())
    write(cand, 'a.json', replayItems())
    let out = compareReplays(base, cand)
    assert.deepEqual(out, { comparedPairs: 1, comparedItems: 6, diffList: [] })

    write(cand, 'a.json', replayItems({ o2: { status: 'missing' }, o5: { status: 'na', why: '  ' } }))
    out = compareReplays(base, cand)
    assert.equal(out.diffList.length, 2)
    assert.deepEqual(out.diffList.map((d) => d.itemId), ['o2', 'o5'])
    assert.equal(out.diffList[0].field, 'status')
    assert.equal(out.diffList[1].field, 'why')

    write(cand, 'b.json', replayItems())
    out = compareReplays(base, cand)
    assert.ok(out.diffList.some((d) => d.field === 'file' && d.key === 'b::R1'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
