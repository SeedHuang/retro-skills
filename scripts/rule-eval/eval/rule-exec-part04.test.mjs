// rule-exec-part04.test.mjs —— 从 rule-exec.test.mjs 拆分出的第 4/5 片（用例体逐字未改）。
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

test('TC-WIN-06 acquire 事件缺 queued 时不误报', () => {
  const { root } = slotCliRoot()
  try {
    for (const s of ['K1', 'K2', 'K3', 'K4']) assert.equal(slotAcq(root, '--session-id', s, '--kind', 'exec').status, 0)
    for (const s of ['K1', 'K2', 'K3', 'K4']) assert.equal(slotRel(root, '--session-id', s, '--outcome', 'ok').status, 0)
    const v = verifyWin(root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.doesNotMatch(v.stdout, /IDLE_SPIN/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-STAB-16：--sessions 绑定 stability 会话后，verdict 输出可直接喂 judge', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    for (const sid of ['V1', 'V2', 'V3']) assert.equal(exec('slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', sid, '--kind', 'stability', '--root', root).status, 0)
    assert.equal(verdictCli(root, runIds.join(','), '--sessions', 'V1,V2').status, 2)
    assert.equal(verdictCli(root, runIds.join(','), '--sessions', 'V1,V1,V3').status, 2)
    assert.equal(verdictCli(root, runIds.join(','), '--sessions', 'V1,v 2,V3').status, 2)
    const v = verdictCli(root, runIds.join(','), '--sessions', 'V1,V2,V3', '--json')
    assert.equal(v.status, 0, v.stderr)
    assert.deepEqual(JSON.parse(v.stdout).map((x) => x.sessionId), ['V1', 'V2', 'V3'])
    const file = join(root, 'stability.json')
    writeFileSync(file, v.stdout)
    const j = exec('judge', '--rule', 'demo', '--task', 'T01', '--model', 'test-model', '--stability-file', file, '--root', root)
    assert.equal(j.status, 0, `${j.stdout}${j.stderr}`)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay：非法语义与互斥 → exit 2', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer(), answer(), answer()])[0]
    for (const bad of [
      ['--replayer', 'R1', '--semantic', 'o1:satisfied:anchor'],
      ['--replayer', 'R2', '--semantic', 'o2:satisfied:target'],
      ['--replayer', 'R3', '--semantic', 'o2:na'],
      ['--replayer', 'R5', '--semantic', 'o7:missing'],
      ['--replayer', 'R6', '--semantic', 'o3:satisfied:applicability'],
      ['--replayer', 'R7', '--semantic', 'o2:missing:extra'],
    ]) {
      assert.equal(replayCli(root, '--run', runId, ...bad).status, 2)
    }
    const both = replayCli(root, '--run', runId, '--replayer', 'R4', '--semantic', 'o2:satisfied:applicability', '--items', '{}')
    assert.equal(both.status, 2)
    assert.match(both.stdout + both.stderr, /互斥/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('slot-release 超该 kind 预期时长 → deviations 记 session-timeout；未超不记', () => {
  const { root, execDir } = slotCliRoot()
  try {
    assert.equal(slotAcq(root, '--session-id', 'S2', '--kind', 'exec').status, 0)
    assert.equal(slotRel(root, '--session-id', 'S2', '--outcome', 'ok').status, 0)
    const dev0 = existsSync(join(execDir, 'deviations.json')) ? JSON.parse(readFileSync(join(execDir, 'deviations.json'), 'utf8')).items : []
    assert.equal(dev0.some((i) => i.kind === 'session-timeout'), false, '未超时不记')

    // FR-08：exec 超时线 135000ms；130000ms（旧的 120000 会报）现在不该报
    assert.equal(slotAcq(root, '--session-id', 'S3', '--kind', 'exec').status, 0)
    const ledger3 = JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8'))
    ledger3.active[0].startedAt = new Date(Date.now() - 130000).toISOString()
    writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify(ledger3))
    assert.equal(slotRel(root, '--session-id', 'S3', '--outcome', 'ok').status, 0)
    const dev3 = existsSync(join(execDir, 'deviations.json')) ? JSON.parse(readFileSync(join(execDir, 'deviations.json'), 'utf8')).items : []
    assert.equal(dev3.some((i) => i.kind === 'session-timeout'), false, '130s 未超新线 135s，不该记')

    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec').status, 0)
    const ledger = JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8'))
    ledger.active[0].startedAt = new Date(Date.now() - 140000).toISOString()
    writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify(ledger))
    assert.equal(slotRel(root, '--session-id', 'S1', '--outcome', 'ok').status, 0)
    const dev = JSON.parse(readFileSync(join(execDir, 'deviations.json'), 'utf8')).items
    const item = dev.find((i) => i.kind === 'session-timeout')
    assert.ok(item, '超时应记偏差')
    assert.equal(item.sessionId, 'S1')
    assert.equal(item.slotKind, 'exec')
    assert.ok(item.elapsedMs > 135000 && item.expectedMs === 135000, JSON.stringify(item))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('CLI round-meta：缺 --model / 三选一冲突 / --measure 非法 → exit 2', () => {
  const { root, execDir } = tempExec()
  try {
    const missingModel = spawnSync(process.execPath, [CLI, 'round-meta', '--rule', 'demo', '--root', root, '--duration-ms', '1000'], { encoding: 'utf8' })
    assert.equal(missingModel.status, 2)
    assert.match(`${missingModel.stdout}${missingModel.stderr}`, /必须给 --model/)

    const both = roundMetaCli(root, '--model', 'ModelA', '--duration-ms', '1000', '--started-at', '2026-11-20T11:51:20Z', '--finished-at', '2026-11-20T12:29:20Z')
    assert.equal(both.status, 2)
    assert.match(`${both.stdout}${both.stderr}`, /只能二选一/)

    const half = roundMetaCli(root, '--model', 'ModelA', '--started-at', '2026-11-20T11:51:20Z')
    assert.equal(half.status, 2)
    assert.match(`${half.stdout}${half.stderr}`, /必须给 --finished-at/)

    const none = roundMetaCli(root, '--model', 'ModelA')
    assert.equal(none.status, 2)
    assert.match(`${none.stdout}${none.stderr}`, /必须给 --started-at/)

    const badMeasure = roundMetaCli(root, '--model', 'ModelA', '--duration-ms', '1000', '--measure', 'stopwatch')
    assert.equal(badMeasure.status, 2)
    assert.match(`${badMeasure.stdout}${badMeasure.stderr}`, /--measure 只能是/)

    const noNote = roundMetaCli(root, '--model', 'ModelA', '--duration-ms', '1000')
    assert.equal(noNote.status, 2, '人工观察口径必须有 note')
    assert.match(`${noNote.stdout}${noNote.stderr}`, /必须用 --note 注明不可复核/)

    assert.equal(existsSync(join(execDir, 'round-meta.json')), false, '非法输入不落盘')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-SLOT-03 同对象本轮第 3 次占槽 exit 2 REDISPATCH_LIMIT', () => {
  const { root } = slotCliRoot()
  try {
    for (let i = 0; i < 2; i += 1) {
      assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec').status, 0)
      assert.equal(slotRel(root, '--session-id', 'S1', '--outcome', 'ok').status, 0)
    }
    const third = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(third.status, 2, `${third.stdout}${third.stderr}`)
    assert.match(third.stderr, /REDISPATCH_LIMIT/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-STAB-04/05/06/15：只差命令写法全 pass；差材料字段该份 fail；输出幂等', () => {
  const { root, execDir } = tempExec()
  try {
    writeStabilityRun(execDir, 'T01-01', { numbersCommand: 'a' })
    writeStabilityRun(execDir, 'T01-02', { numbersCommand: 'b' })
    writeStabilityRun(execDir, 'T01-03', { numbersCommand: 'c' })
    const ok = verdictCli(root, 'T01-01,T01-02,T01-03', '--json')
    assert.equal(ok.status, 0, ok.stderr)
    const out = JSON.parse(ok.stdout)
    assert.deepEqual(out.map((x) => x.verdict), ['pass', 'pass', 'pass'])
    assert.equal(out[0].variant, 'v1')

    writeStabilityRun(execDir, 'T01-03', { claimValue: '2. 只给一个出处' })
    const bad = verdictCli(root, 'T01-01,T01-02,T01-03', '--json')
    assert.equal(bad.status, 1)
    const badOut = JSON.parse(bad.stdout)
    assert.equal(badOut[2].verdict, 'fail')
    assert.equal(badOut[2].diffs[0].field, 'claimValue')

    const a1 = verdictCli(root, 'T01-01,T01-02,T01-03', '--json')
    const a2 = verdictCli(root, 'T01-01,T01-02,T01-03', '--json')
    assert.equal(a1.stdout, a2.stdout)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('CLI --answer-file：合法 JSON 与 --answer 同口径落盘；非法/缺失/与 --answer 同给均 exit 2', () => {
  const { root, execDir } = tempExec()
  const record = (...extra) => spawnSync(process.execPath, [
    CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'test-model', '--root', root, '--session-id', 'S1', ...extra,
  ], { encoding: 'utf8' })
  try {
    const okFile = join(root, 'answer.json')
    writeFileSync(okFile, JSON.stringify(answer()))
    const ok = record('--answer-file', okFile)
    assert.equal(ok.status, 0, ok.stderr)
    assert.equal(readTaskRuns(execDir, 'T01').length, 1)
    assert.equal(readTaskSubmissions(execDir, 'T01').length, 1)

    const bad = join(root, 'bad.json')
    writeFileSync(bad, '{ 不是 JSON')
    const badRun = record('--answer-file', bad)
    assert.equal(badRun.status, 2)
    assert.match(`${badRun.stderr}${badRun.stdout}`, /--answer-file 读取失败/)

    const missing = record('--answer-file', join(root, 'not-exist.json'))
    assert.equal(missing.status, 2)
    assert.match(`${missing.stderr}${missing.stdout}`, /--answer-file 读取失败/)

    const both = record('--answer', JSON.stringify(answer()), '--answer-file', okFile)
    assert.equal(both.status, 2)
    assert.match(`${both.stderr}${both.stdout}`, /只能二选一/)
    assert.equal(readTaskRuns(execDir, 'T01').length, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-ATT-09/10：ab 读新布局；键集合对不齐 exit 2', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    const base = join(execDir, 'ab-base')
    const cand = join(execDir, 'ab-cand')
    const items = { ...scriptReplayItems(answer()), o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
    for (const dir of [base, cand]) {
      for (const runId of runIds) for (const rid of ['R1', 'R2', 'R3']) {
        const p = join(dir, 'test-model', runId, rid)
        mkdirSync(p, { recursive: true })
        for (const n of [1, 2]) writeFileSync(join(p, `attempt-${n}.json`), JSON.stringify({ runId, replayerId: rid, items, attempt: n, outcome: 'accepted' }))
      }
    }
    const out = join(root, 'ab.json')
    const r = abCli(root, '--baseline', base, '--candidate', cand, '--items', 'o2,o3', '--out', out)
    assert.equal(r.status, 0, r.stderr)
    assert.equal(JSON.parse(readFileSync(out, 'utf8')).pairs, 9)

    rmSync(join(cand, 'test-model', runIds[0], 'R1'), { recursive: true, force: true })
    const bad = abCli(root, '--baseline', base, '--candidate', cand, '--items', 'o2,o3', '--out', join(root, 'ab2.json'))
    assert.equal(bad.status, 2)
    assert.match(bad.stderr, /ab 配对缺失：/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-SLOT-09 陈旧锁（>30s）→ 清理后占槽成功', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const lock = join(execDir, 'scheduling.lock')
    mkdirSync(lock)
    const old = new Date(Date.now() - 40000)
    utimesSync(lock, old, old)
    const r = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.equal(existsSync(lock), false)
    assert.equal(JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8')).events.filter((e) => e.action === 'acquire').length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-09 阈值：全局峰值 4 通过、5 失败', () => {
  const okRoot = twoRuleRoot()
  try {
    writeSched(okRoot, 'a', { events: [glbEv('A1', 'acquire', 0), glbEv('A2', 'acquire', 1), glbEv('A1', 'release', 4), glbEv('A2', 'release', 5)] })
    writeSched(okRoot, 'b', { events: [glbEv('B1', 'acquire', 0), glbEv('B2', 'acquire', 1), glbEv('B1', 'release', 6), glbEv('B2', 'release', 7)] })
    const ok = verifyGlobal(okRoot)
    assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`)
    assert.match(ok.stdout, /peak=4/)
  } finally { rmSync(okRoot, { recursive: true, force: true }) }

  const badRoot = twoRuleRoot()
  try {
    writeSched(badRoot, 'a', { events: [glbEv('A1', 'acquire', 0), glbEv('A2', 'acquire', 1), glbEv('A1', 'release', 4), glbEv('A2', 'release', 5)] })
    writeSched(badRoot, 'b', { events: [glbEv('B1', 'acquire', 0), glbEv('B2', 'acquire', 1), glbEv('B3', 'acquire', 2), glbEv('B1', 'release', 6), glbEv('B2', 'release', 7), glbEv('B3', 'release', 8)] })
    const bad = verifyGlobal(badRoot)
    assert.equal(bad.status, 1, `${bad.stdout}${bad.stderr}`)
    assert.match(bad.stdout, /OVER_ISSUE_GLOBAL inFlight=5/)
  } finally { rmSync(badRoot, { recursive: true, force: true }) }
})

test('slot-acquire exec 的区间 meta 参与格式规范守卫：坏 sha → record exit 2', () => {
  const { root, execDir } = tempExec()
  try {
    const slot = exec('slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', 'S1', '--kind', 'exec', '--root', root)
    assert.equal(slot.status, 0, slot.stderr)
    const intervalFile = join(execDir, 'timing', 'test-model', '20261123203000-demo-four-dim', 'exec', 'S1.json')
    const rec = JSON.parse(readFileSync(intervalFile, 'utf8'))
    assert.equal(rec.formatSpecSha, formatSpecSha(), 'acquire 须把当前格式指纹写进区间 meta')
    rec.formatSpecSha = 'deadbeef0000'
    writeFileSync(intervalFile, JSON.stringify(rec))
    const file = join(root, 'elements.txt')
    writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`, 'utf8')
    const r = recordElements(root, file)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr + r.stdout, /本轮格式规范已变化/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('verify-scheduling --rules：跨 rule 全局在飞 >4 → exit 1；分时执行 ≤4 → 0', () => {
  const t = (s) => new Date(Date.UTC(2026, 10, 25, 0, 0, s)).toISOString()
  const put = (root, rule, events) => {
    const dir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule, 'execution')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'scheduling.json'), JSON.stringify({ limit: 4, active: [], peak: 0, events }))
  }
  const run = (root) => spawnSync(process.execPath, [CLI, 'verify-scheduling', '--rules', 'a,b', '--root', root], { encoding: 'utf8' })

  const bad = mkdtempSync(join(tmpdir(), 'global-slot-'))
  try {
    put(bad, 'a', [0, 1, 2].map((i) => ({ action: 'acquire', sessionId: `A${i}`, kind: 'exec', at: t(i) })))
    put(bad, 'b', [3, 4, 5].map((i) => ({ action: 'acquire', sessionId: `B${i}`, kind: 'exec', at: t(i) })))
    const r = run(bad)
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /OVER_ISSUE_GLOBAL/)
  } finally { rmSync(bad, { recursive: true, force: true }) }

  const ok = mkdtempSync(join(tmpdir(), 'global-slot-'))
  try {
    put(ok, 'a', [
      ...[0, 1, 2].map((i) => ({ action: 'acquire', sessionId: `A${i}`, kind: 'exec', at: t(i) })),
      ...[3, 4, 5].map((i) => ({ action: 'release', sessionId: `A${i - 3}`, kind: 'exec', at: t(i) })),
    ])
    put(ok, 'b', [
      ...[6, 7, 8].map((i) => ({ action: 'acquire', sessionId: `B${i - 6}`, kind: 'exec', at: t(i) })),
      ...[9, 10, 11].map((i) => ({ action: 'release', sessionId: `B${i - 9}`, kind: 'exec', at: t(i) })),
    ])
    const r = run(ok)
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.match(r.stdout, /^OK rules=2/)
  } finally { rmSync(ok, { recursive: true, force: true }) }
})

test('CLI status：按模型分行 5 列（taskId/modelId/status/attempts/runs）（TC-EXEC-12）', () => {
  const { root, execDir } = tempTwoModelExec()
  try {
    judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir })
    const { status, stdout } = spawnSync(process.execPath, [CLI, 'status', '--rule', 'demo', '--root', root], { encoding: 'utf8' })
    assert.equal(status, 0)
    const lines = stdout.trim().split('\n').filter((l) => l.startsWith('T01'))
    assert.equal(lines.length, 2)
    for (const line of lines) {
      const cols = line.split('\t')
      assert.equal(cols.length, 5, `5 列：${line}`)
      assert.match(cols[3], /^attempts=\d+$/)
      assert.match(cols[4], /^runs=.+/)
    }
    assert.match(stdout, /overall: pass/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI replay --file：批量落账 + defaults 合并；单条失败不中断整批且 exit 1', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    const batch = join(root, 'batch-replay.json')
    writeFileSync(batch, JSON.stringify({
      defaults: { task: 'T01', itemsFile: items },
      replays: [
        { run: runIds[0], replayer: 'R1' },
        { run: runIds[1], replayer: 'R2' },
        { run: runIds[1], replayer: 'R1' },
        { run: 'no-such-run', replayer: 'R9' },
        { replayer: 'R4' },
        { run: runIds[0], replayer: 'R2', items: replayItems(), itemsFile: items },
      ],
    }), 'utf8')
    for (const [runId, rid] of [[runIds[0], 'R1'], [runIds[1], 'R2'], [runIds[1], 'R1'], [runIds[0], 'R2']]) stampReplayKey(execDir, `${runId}-${rid}`)
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--file', batch, '--root', root, '--session-id', 'S1'], { encoding: 'utf8' })
    assert.equal(r.status, 1, `stdout=${r.stdout}\nstderr=${r.stderr}`)
    assert.match(r.stdout, /batch replay 失败：3\/6 项/)
    assert.match(r.stderr, /第 4 项（no-such-run \/ R9）：无此 run/)
    assert.match(r.stderr, /第 5 项（\? \/ R4）：缺 task \/ run \/ replayer/)
    assert.match(r.stderr, /第 6 项（.* \/ R2）：items 与 itemsFile 只能二选一/)
    for (const [runId, rid] of [[runIds[0], 'R1'], [runIds[1], 'R2'], [runIds[1], 'R1']]) {
      const nested = join(execDir, 'replays', 'test-model', runId, rid, 'attempt-1.json')
      assert.equal(existsSync(nested), true, `应落在 ${nested}`)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-M4-08：missing / na:<why> 合法形态被接受', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer(), answer(), answer()])[0]
    const r = replayCli(root, '--run', runId, '--replayer', 'R1', '--semantic', 'o2:missing', '--semantic', 'o3:na:目标未写明')
    assert.equal(r.status, 0, r.stderr)
    const rep = readRunReplays(execDir, runId)[0].replay
    assert.deepEqual(rep.items.o2, { status: 'missing' })
    assert.equal(rep.items.o3.status, 'na')
    assert.equal(rep.items.o3.why, '目标未写明')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay --file：items 与脚本冲突 → 该条落 rejected attempt-1 且 exit 1', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    const items = { ...scriptReplayItems(answer()), o1: { status: 'missing' }, o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
    const f = batchFile(execDir, [{ task: 'T01', run: runId, replayer: 'RB1', items }])
    const r = replayCli(root, '--file', f)
    assert.equal(r.status, 1)
    assert.match(r.stdout + r.stderr, /o1/)
    const got = readRunReplays(execDir, runId)
    assert.equal(got.length, 1)
    assert.equal(got[0].replay.outcome, 'rejected')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('record --elements：指纹正确 + 要素合规 → accepted 不回归；completionChars 仍按原始 text 计', () => {
  const { root, execDir } = tempExec()
  try {
    const file = join(root, 'elements.txt')
    const text = `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`
    writeFileSync(file, text, 'utf8')
    const doc = JSON.parse(readFileSync(join(execDir, 'tasks.json'), 'utf8'))
    const task = doc.tasks.find((t) => t.id === 'T01')
    const expected = tokenEstimateOf(promptCharsFor({ root, rule: 'demo', task }), text.length)
    const r = recordElements(root, file)
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout, new RegExp(`accepted；tokenEstimate ${expected}）`), `tokenEstimate 应按原始 text 计，实际输出：${r.stdout}`)
    assert.equal(readTaskRuns(execDir, 'T01').length, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay：--file 与 --semantic 互斥 → exit 2', () => {
  const { root } = tempExec()
  try {
    const f = batchFile(root, [{ task: 'T01', run: 'T01-x-01', replayer: 'R1', items: replayItems() }])
    const r = replayCli(root, '--file', f, '--semantic', 'o2:missing')
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /互斥/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('CLI round-meta：写盘无 BOM、2 空格缩进、末尾换行', () => {
  const { root, execDir } = tempExec()
  try {
    const r = roundMetaCli(root, '--model', 'ModelA', '--duration-ms', '2280000', '--note', '仅校验文件形态')
    assert.equal(r.status, 0, r.stderr)
    const buf = readFileSync(join(execDir, 'round-meta.json'))
    assert.notEqual(buf[0], 0xef, '不得带 BOM')
    const text = buf.toString('utf8')
    assert.equal(text.includes('\r'), false, '只允许 LF')
    assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'), '末尾单换行')
    assert.match(text, /\n  "models": \{\n    "ModelA": \{/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-GLB-08 分时执行 ≤4 → exit 0 且 OK rules=2', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [
      ...[0, 1, 2].map((i) => glbEv(`A${i}`, 'acquire', i)),
      ...[3, 4, 5].map((i) => glbEv(`A${i - 3}`, 'release', i)),
    ] })
    writeSched(root, 'b', { events: [
      ...[6, 7, 8].map((i) => glbEv(`B${i - 6}`, 'acquire', i)),
      ...[9, 10, 11].map((i) => glbEv(`B${i - 9}`, 'release', i)),
    ] })
    const r = verifyGlobal(root)
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout, /^OK rules=2/m)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('record 缺 --session-id → exit 2 且 runs 零新增', () => {
  const { root, execDir } = tempExec()
  try {
    const ans = join(root, 'answer.json')
    writeFileSync(ans, JSON.stringify(answer()))
    const before = countJson(join(execDir, 'runs'))
    // --duration-ms 绕开打点，确保失败只因缺 sessionId
    const r = exec('record', '--rule', 'demo', '--task', 'T01', '--executor', 'E1', '--model', 'm1', '--answer-file', ans, '--duration-ms', '100', '--root', root)
    assert.equal(r.status, 2)
    assert.match(r.stderr, /session-id/)
    assert.equal(countJson(join(execDir, 'runs')), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：manifest v9 / tasks v10 不一致 → exit 2 且不改写 manifest', () => {
  const { root, execDir } = tempExecVersioned({ manifest: 'v9', tasks: 'v10' })
  try {
    const before = readFileSync(join(execDir, 'manifest.json'), 'utf8')
    const r = judgeCli(root)
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /v9/)
    assert.match(r.stdout + r.stderr, /v10/)
    assert.equal(readFileSync(join(execDir, 'manifest.json'), 'utf8'), before)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('record --elements：format-spec-sha 不匹配 → exit 1，消息带两个值，同样不落盘', () => {
  const { root, execDir } = tempExec()
  try {
    const file = join(root, 'elements.txt')
    writeFileSync(file, `format-spec-sha: 000000000000\n${goodElements.join('\n')}\n`, 'utf8')
    const r = recordElements(root, file)
    assert.equal(r.status, 1, `${r.stdout}${r.stderr}`)
    const both = `${r.stderr}${r.stdout}`
    assert.match(both, /format-spec-sha 不匹配/)
    assert.match(both, /要素文件=000000000000/)
    assert.ok(both.includes(`当前格式规范=${formatSpecSha()}`), '消息须带期望值')
    assert.equal(existsSync(join(execDir, 'submissions')), false)
    assert.equal(existsSync(join(execDir, 'runs')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-SLOT-06 账本结构不合规 → exit 2', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify({ limit: 4, active: [] }))
    const r = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /结构不合规（需 limit\/active\/peak\/events）/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('judge：无 manifest（首判）不报版本错，且不创建 manifest', () => {
  const { root, execDir } = tempExecVersioned({ manifest: null, tasks: 'v9' })
  try {
    const r = judgeCli(root)
    assert.notEqual(r.status, 0)
    assert.match(r.stdout + r.stderr, /run 不足 3 份/)
    assert.doesNotMatch(r.stdout + r.stderr, /版本.*不一致/)
    assert.equal(existsSync(join(execDir, 'manifest.json')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-07 跨 rule 全局在飞 6 → exit 1 OVER_ISSUE_GLOBAL', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [
      ...[0, 1, 2].map((i) => glbEv(`A${i}`, 'acquire', i)),
      ...[3, 4, 5].map((i) => glbEv(`A${i - 3}`, 'release', i)),
    ] })
    writeSched(root, 'b', { events: [
      ...[0, 1, 2].map((i) => glbEv(`B${i}`, 'acquire', i)),
      ...[9, 10, 11].map((i) => glbEv(`B${i - 9}`, 'release', i)),
    ] })
    const r = verifyGlobal(root)
    assert.equal(r.status, 1, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout, /OVER_ISSUE_GLOBAL inFlight=6/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-12 降级轮（3 槽）误传 queued → 判红，不自动豁免（R-07）', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      ...['A1', 'A2', 'A3'].map((s, i) => winEv(s, 'acquire', i, { queued: 20 })),
      ...['A1', 'A2', 'A3'].map((s, i) => winEv(s, 'release', 3 + i)),
    ], 3)
    const v = verifyWin(root)
    assert.equal(v.status, 1, `${v.stdout}${v.stderr}`)
    assert.equal((v.stdout.match(/IDLE_SPIN/g) ?? []).length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-SLOT-07 历史事件缺 roundId，单 rule 校验不受影响', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [winEv('S1', 'acquire', 0), winEv('S1', 'release', 1)], 1)
    const v = verifyWin(root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.match(v.stdout, /OK events=2 sessions=1 peak=1/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-08 release→stale-release→acquire 补位不判空转', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      ...['A1', 'A2', 'A3', 'A4'].map((s, i) => winEv(s, 'acquire', i)),
      winEv('A1', 'release', 4, { outcome: 'ok', queued: 1 }),
      winEv('A2', 'stale-release', 5),
      winEv('A5', 'acquire', 6),
      winEv('A3', 'release', 7, { outcome: 'ok' }),
      winEv('A4', 'release', 8, { outcome: 'ok' }),
      winEv('A5', 'release', 9, { outcome: 'ok' }),
    ], 4)
    const v = verifyWin(root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.doesNotMatch(v.stdout, /IDLE_SPIN/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('judge：3 份执行自证 + 每份 3 份独立复述一致 → pass，manifest 不留三票字段', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir })
    assert.equal(out.status, 'pass')
    assert.equal(out.manifest.overall, 'pass')
    const entry = out.manifest.tasks.T01.models['test-model']
    const row = entry.runs[0]
    assert.equal(row.consistent, true)
    assert.deepEqual(row.replays, ['R1', 'R2', 'R3'])
    assert.deepEqual(row.selfErrors, [], '自证明细落盘：第①项不再依赖 reasons 文本兜底')
    assert.equal(row.selfCheck.o1.where, 'anchor')
    assert.equal(entry.judges, undefined)
    assert.equal(entry.caseItems, undefined)
    assert.equal(out.manifest.models['test-model'].executionScore.passed, 5)
    assert.equal(out.manifest.models['test-model'].executionScore.applicable, 5)
    assert.equal(out.manifest.models['test-model'].executionScore.rate, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge --manifest-out/--no-write-runs：基线 manifest 与 runs 不被改写；--replays-dir 指定复述目录', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    const slimDir = join(execDir, 'replays-slim')
    for (const runId of runIds) for (const rid of ['R1', 'R2', 'R3']) recordExecReplay('demo', 'T01', { runId, replayerId: rid, sessionId: `S-${rid}`, items: replayItems() }, { execDir, replaysDir: slimDir })
    const manifestPath = join(execDir, 'manifest.json')
    const runFile = findRunById(execDir, runIds[0]).file
    const runHash = readFileSync(runFile, 'utf8')
    const out = join(root, 'tmp', 'manifest-slim.json')
    const rel = judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir, replaysDir: slimDir, manifestOut: out, writeRuns: false })
    assert.equal(rel.status, 'pass')
    assert.equal(existsSync(manifestPath), false, '基线 manifest 不写')
    assert.equal(existsSync(out), true, '临时 manifest 写出')
    assert.equal(readFileSync(runFile, 'utf8'), runHash, 'run 文件不被改写')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-ATT-11/12/13：judge 遇 rejected 记失败并数 replayAttempts；不再报复述已存在', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    const runId = runIds[0]
    writeFileSync(join(execDir, 'replays', 'test-model', runId, 'R1', 'attempt-2.json'), JSON.stringify({ runId, replayerId: 'R1', items: replayItems(), sessionId: 'S9', attempt: 2, outcome: 'rejected', reasons: ['o1 status 不一致'] }))
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY, attribution: attribution() }, { execDir })
    assert.equal(out.status, 'failed')
    const entry = out.manifest.tasks.T01.models['test-model']
    assert.ok(JSON.stringify(entry.runs.flatMap((r) => r.reasons)).includes('replay rejected'))
    assert.equal(entry.replayAttempts[runId], 4)
    assert.equal(entry.replayAttempts[runIds[1]], 3)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('record：录入即路径守卫——机器绝对路径拒收（gate=precheck）；URL 不算', () => {
  const { root, execDir } = tempExec()
  try {
    const bad = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', model: 'test-model', note: 'test-note', answer: answer({ applicability: 'd:\\Seed\\retro-skills 仓库' }) }, { execDir })
    assert.equal(bad.outcome, 'rejected')
    assert.equal(bad.submission.gate, 'precheck')
    assert.ok(bad.reasons.some((r) => r.includes('机器绝对路径')))
    assert.equal(readTaskRuns(execDir, 'T01').length, 0)

    const ok = recordExecRun('demo', 'T01', { executorId: 'e2', sessionId: 'S1', model: 'test-model', answer: answer({ authorization: '参见 https://example.com/doc' }) }, { execDir })
    assert.equal(ok.outcome, 'accepted')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record：accepted 不写 note 也允许，落盘为空串', () => {
  const { root, execDir } = tempExec()
  try {
    const ok = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', answer: answer(), model: 'test-model' }, { execDir })
    assert.equal(ok.outcome, 'accepted')
    assert.equal(ok.submission.note, '')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('migrate-submissions：dry-run 零落盘、去前缀、重复/冲突中止（AC-04）', () => {
  const { root, execDir } = tempExec()
  const dir = join(execDir, 'submissions', 'M1')
  const put = (name, obj) => {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, name), JSON.stringify(obj))
  }
  try {
    put('v9--T01-E1-01.json', { submissionId: 'T01-E1-01', specVersion: 'v9', taskId: 'T01' })
    put('v9--T01-E2-01.json', { submissionId: 'T01-E2-01', specVersion: 'v9', taskId: 'T01' })

    migrateSubmissions('demo', { root, dryRun: true })
    assert.deepEqual(readdirSync(dir).sort(), ['v9--T01-E1-01.json', 'v9--T01-E2-01.json'], 'dry-run 不得改名')

    migrateSubmissions('demo', { root, yes: true })
    assert.deepEqual(readdirSync(dir).sort(), ['T01-E1-01.json', 'T01-E2-01.json'])

    // 同 submissionId 跨版本共存 → 冲突中止、零改名
    put('v9--T01-E3-01.json', { submissionId: 'T01-E3-01', specVersion: 'v9', taskId: 'T01' })
    put('v10--T01-E3-01.json', { submissionId: 'T01-E3-01', specVersion: 'v10', taskId: 'T01' })
    assert.throws(() => migrateSubmissions('demo', { root, yes: true }), (e) => e.exitCode === 2)
    assert.ok(existsSync(join(dir, 'v9--T01-E3-01.json')) && existsSync(join(dir, 'v10--T01-E3-01.json')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
