// rule-exec-part02.test.mjs —— 从 rule-exec.test.mjs 拆分出的第 2/5 片（用例体逐字未改）。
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

test('TC-WIN-01 窗口内从 0 连续占 4 槽（queued>0）不判空转', () => {
  const { root } = slotCliRoot()
  try {
    for (const s of ['J1', 'J2', 'J3', 'J4']) assert.equal(slotAcq(root, '--session-id', s, '--kind', 'exec', '--queued', '20').status, 0)
    for (const s of ['J1', 'J2', 'J3', 'J4']) assert.equal(slotRel(root, '--session-id', s, '--outcome', 'ok').status, 0)
    const v = verifyWin(root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.doesNotMatch(v.stdout, /IDLE_SPIN/)
    assert.match(v.stdout, /peak=4/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('verify-scheduling：槽位空转与未配对 release → exit 1 并点名', () => {
  const { root, execDir } = slotCliRoot()
  try {
    for (const s of ['J1', 'J2', 'J3', 'J4']) assert.equal(slotAcq(root, '--session-id', s, '--kind', 'exec').status, 0)
    // J1 释放时队列还有 1，但下一个事件不是补位 acquire → 空转缺陷
    assert.equal(slotRel(root, '--session-id', 'J1', '--outcome', 'ok', '--queued', '1').status, 0)
    assert.equal(slotRel(root, '--session-id', 'J2', '--outcome', 'ok').status, 0)
    let v = exec('verify-scheduling', '--rule', 'demo', '--root', root)
    assert.equal(v.status, 1, `${v.stdout}${v.stderr}`)
    assert.match(v.stdout + v.stderr, /IDLE_SPIN/)
    // 清账本后手造未配对 release
    writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify({ peak: 1, active: [], events: [
      { sessionId: 'X9', modelId: 'm1', kind: 'exec', action: 'release', at: new Date().toISOString(), outcome: 'ok' },
    ] }))
    v = exec('verify-scheduling', '--rule', 'demo', '--root', root)
    assert.equal(v.status, 1)
    assert.match(v.stdout + v.stderr, /UNPAIRED_RELEASE/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('slot CLI：第 5 个 exit 3；未 release 再占 exit 2；计时区间闭合', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const run = (...a) => spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'm1', '--root', root, ...a], { encoding: 'utf8' })
    for (const s of ['S1', 'S2', 'S3', 'S4']) assert.equal(run('--session-id', s, '--kind', 'exec').status, 0)
    assert.equal(run('--session-id', 'S5', '--kind', 'exec').status, 3)
    assert.equal(run('--session-id', 'S1', '--kind', 'exec').status, 2)
    const staleZero = run('--session-id', 'S6', '--kind', 'exec', '--stale-after', '0')
    assert.equal(staleZero.status, 2, '--stale-after 0 非法')
    assert.match(`${staleZero.stderr}${staleZero.stdout}`, /--stale-after/)
    const timing = join(execDir, 'timing', 'm1', '20260101000000-demo-four-dim', 'exec', 'S1.json')
    assert.ok(existsSync(timing))
    assert.equal(spawnSync(process.execPath, [CLI, 'slot-release', '--rule', 'demo', '--model', 'm1', '--session-id', 'S1', '--outcome', 'ok', '--root', root], { encoding: 'utf8' }).status, 0)
    assert.ok(JSON.parse(readFileSync(timing, 'utf8')).intervals[0].endedAt)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-CHK-01/02/03/04/05/16：elements 预检五态 + 不要求开工', () => {
  const { root, execDir } = tempExec()
  try {
    const h = join(root, 'h')
    execCli(['exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm', '--handoff', h, '--root', root])
    const skeleton = join(h, 'elements.json')

    const before = readdirSync(execDir).sort()
    const empty = checkElements(root, skeleton)
    assert.equal(empty.status, 2)
    assert.match(empty.stderr, /未填/)

    const unknown = join(root, 'unknown.json')
    writeFileSync(unknown, JSON.stringify({ ...JSON.parse(readFileSync(skeleton, 'utf8')), extraKey: 1 }))
    assert.equal(checkElements(root, unknown).status, 2)

    const badType = join(root, 'bad-type.json')
    fillSkeleton(skeleton)
    writeFileSync(badType, JSON.stringify({ ...JSON.parse(readFileSync(skeleton, 'utf8')), hasNumbers: 'true' }))
    assert.equal(checkElements(root, badType).status, 2)

    const broken = join(root, 'broken.json')
    writeFileSync(broken, '{')
    assert.equal(checkElements(root, broken).status, 2)

    rmSync(join(execDir, 'eval-run.json'))
    const ok = checkElements(root, skeleton)
    assert.equal(ok.status, 0, ok.stderr)
    assert.match(ok.stdout, /^check ok：/)
    assert.deepEqual(readdirSync(execDir).sort(), before.filter((f) => f !== 'eval-run.json'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge --stability 三变体 sessionId 重复 → exit 2；互异 → 0', () => {
  const { root, execDir } = tempExec()
  try {
    // judge 项目题需要 3 份 run + 每份 3 条复述；run 的 model 由 seedRuns 固定为 test-model
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    const stab = join(root, 'stab.json')
    const writeStab = (sessions) => writeFileSync(stab, JSON.stringify(sessions.map((sessionId, i) => ({ variant: `v${i + 1}`, verdict: 'pass', sessionId }))))
    // 按 (modelId, roundId, 'stability', sessionId) 预置三个区间，供互异用例读时长
    for (const s of ['S1', 'S2', 'S3']) assert.equal(exec('slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', s, '--kind', 'stability', '--root', root).status, 0)
    writeStab(['S1', 'S1', 'S3'])
    assert.equal(exec('judge', '--rule', 'demo', '--task', 'T01', '--stability-file', stab, '--model', 'test-model', '--root', root).status, 2)
    writeStab(['S1', 'S2', 'S3'])
    assert.equal(exec('judge', '--rule', 'demo', '--task', 'T01', '--stability-file', stab, '--model', 'test-model', '--root', root).status, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('偏差账本：缺开始、坏指纹、规范变更、非法时间、未开工各留一条', () => {
  const { root, execDir } = tempExec()
  try {
    const el = (sha) => {
      const p = join(root, `el-${Math.random().toString(36).slice(2)}.txt`)
      writeFileSync(p, `${sha ? `format-spec-sha: ${sha}\n` : ''}${goodElements.join('\n')}\n`)
      return p
    }
    const rec = (executor, file, ...extra) => spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', executor, '--model', 'm1', '--root', root, '--session-id', 'S1', '--elements', file, ...extra], { encoding: 'utf8' })
    const before = readDeviations(execDir).items.length

    assert.equal(rec('e3', el(formatSpecSha())).status, 2) // 无 timing → missing-start
    stampReplayKey(execDir, 'T01-e4')
    assert.equal(rec('e4', el('000000000000')).status, 1) // 坏指纹
    stampReplayKey(execDir, 'T01-e5')
    writeFileSync(timingFileOf(execDir, 'T01-e5'), JSON.stringify({ key: 'T01-e5', startedAt: new Date().toISOString(), meta: { formatSpecSha: 'deadbeef0000' } }))
    assert.equal(rec('e5', el(formatSpecSha())).status, 2) // 规范变更
    assert.equal(rec('e7', el(formatSpecSha()), '--started-at', '2026-11-23T00:00:00.000Z', '--finished-at', '2026-11-23T00:00:00.000Z').status, 2) // 非法时间
    rmSync(join(execDir, 'eval-run.json'), { force: true })
    assert.equal(rec('e6', el(formatSpecSha())).status, 2) // 未开工

    const kinds = readDeviations(execDir).items.slice(before).map((x) => x.kind)
    assert.deepEqual(kinds.slice(0, 3), ['missing-start', 'bad-format-spec-sha', 'format-spec-changed'])
    assert.ok(kinds.includes('invalid-time'), `kinds=${kinds.join(',')}`)
    assert.ok(kinds.includes('no-active-run'), `kinds=${kinds.join(',')}`)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('本轮已收尾 / 已放弃 → exec-prompt 与 record 均 exit 2', () => {
  for (const over of [{ finishedAt: new Date().toISOString() }, { abandoned: true }]) {
    const { root, execDir } = tempExec()
    try {
      writeFileSync(join(execDir, 'eval-run.json'), JSON.stringify({ reportDir: 'x', startedAt: new Date().toISOString(), specVersion: 'v2', finishedAt: null, abandoned: false, ...over }))
      const ep = spawnSync(process.execPath, [CLI, 'exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--root', root], { encoding: 'utf8' })
      assert.equal(ep.status, 2, `${ep.stdout}${ep.stderr}`)
      assert.match(ep.stderr + ep.stdout, /rule-report\.mjs --init/)
      const file = join(root, 'elements.txt')
      writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`, 'utf8')
      const rc = recordElements(root, file)
      assert.equal(rc.status, 2, `${rc.stdout}${rc.stderr}`)
      assert.match(rc.stderr + rc.stdout, /rule-report\.mjs --init/)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
})

test('FR-08：replay 超时线 67500ms（45s×1.5）；60000 不报、70000 报', () => {
  const { root, execDir } = slotCliRoot()
  const devFile = join(execDir, 'deviations.json')
  try {
    assert.equal(slotAcq(root, '--session-id', 'P1', '--kind', 'replay').status, 0)
    const l1 = JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8'))
    l1.active[0].startedAt = new Date(Date.now() - 60000).toISOString()
    writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify(l1))
    assert.equal(slotRel(root, '--session-id', 'P1', '--outcome', 'ok').status, 0)
    assert.equal(existsSync(devFile) && JSON.parse(readFileSync(devFile, 'utf8')).items.some((i) => i.kind === 'session-timeout'), false)

    assert.equal(slotAcq(root, '--session-id', 'P2', '--kind', 'replay').status, 0)
    const l2 = JSON.parse(readFileSync(join(execDir, 'scheduling.json'), 'utf8'))
    l2.active[0].startedAt = new Date(Date.now() - 70000).toISOString()
    writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify(l2))
    assert.equal(slotRel(root, '--session-id', 'P2', '--outcome', 'ok').status, 0)
    const item = JSON.parse(readFileSync(devFile, 'utf8')).items.find((i) => i.kind === 'session-timeout')
    assert.ok(item)
    assert.equal(item.slotKind, 'replay')
    assert.equal(item.expectedMs, 67500)
    assert.ok(item.elapsedMs > 67500)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('migrate-timing：--dry-run 只打印计划零落盘；轮次缺失 exit 2 提示 --round；--round 可覆盖', () => {
  const { root, execDir } = tempExec()
  try {
    rmSync(timingFileOf(execDir, 'T01-e1'), { force: true })
    mkdirSync(join(execDir, 'timing'), { recursive: true })
    writeFileSync(join(execDir, 'timing', 'T01-E3.json'), JSON.stringify({ key: 'T01-E3', startedAt: '2026-01-01T00:00:00.000Z', meta: { kind: 'exec', sessionId: 'E3' } }))
    const d = migrate(root, '--model', 'm1', '--dry-run')
    assert.equal(d.status, 0, `${d.stdout}${d.stderr}`)
    assert.match(d.stdout, /dry-run .*T01-E3\.json -> .*m1[\\/]20261123203000-demo-four-dim[\\/]exec[\\/]E3\.json/)
    assert.equal(existsSync(join(execDir, 'timing', 'm1')), false, 'dry-run 不建目录')
    assert.equal(existsSync(join(execDir, 'deviations.json')), false, 'dry-run 不写偏差')
    rmSync(join(execDir, 'eval-run.json'))
    const miss = migrate(root, '--model', 'm1')
    assert.equal(miss.status, 2)
    assert.match(miss.stderr + miss.stdout, /--round/)
    const withRound = migrate(root, '--model', 'm1', '--round', 'R-9')
    assert.equal(withRound.status, 0, `${withRound.stdout}${withRound.stderr}`)
    assert.ok(existsSync(join(execDir, 'timing', 'm1', 'R-9', 'exec', 'E3.json')))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-SLOT-08 新鲜锁 → 重试后 exit 2', () => {
  const { root, execDir } = slotCliRoot()
  try {
    mkdirSync(join(execDir, 'scheduling.lock'))
    const r = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /调度账本被占用/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-CHK-06/07：行式 elements 合规通过与缺指纹拒绝', () => {
  const { root } = tempExec()
  try {
    const lines = ['hasNumbers: false', 'lookupHit: false', 'numbersCommand: n/a', 'missReport: n/a', 'anchor: rules/demo.md:1', 'commandOutputFirstLine: x', 'anchorQuote: demo', 'applicability: 全仓', 'target: 统计规则文件数？', 'claimSubject: 规则文件数', 'claimValue: 3', 'authorization: n/a', `format-spec-sha: ${formatSpecSha()}`]
    const file = join(root, 'elements.txt')
    writeFileSync(file, `${lines.join('\n')}\n`)
    const ok = checkElements(root, file)
    assert.equal(ok.status, 0, ok.stderr)
    writeFileSync(file, `${lines.slice(0, -1).join('\n')}\n`)
    const noSha = checkElements(root, file)
    assert.equal(noSha.status, 2)
    assert.match(noSha.stderr, /format-spec-sha/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI：tasks 子命令 exit 0；未知子命令 exit 2', () => {
  const ok = spawnSync(process.execPath, [CLI, 'tasks', '--rule', RULE], { encoding: 'utf8' })
  assert.equal(ok.status, 0, ok.stderr)
  assert.match(ok.stdout, /tasks ok：3 条/)
  const unknown = spawnSync(process.execPath, [CLI, 'explode'], { encoding: 'utf8' })
  assert.equal(unknown.status, 2)
})

test('slot-acquire 预算联动：spent ≥ limit → exit 2 BUDGET_EXCEEDED 且不落账；未超放行', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const reportDir = join(root, 'docs', 'reports', 'evaluation', 'rule', '20260101000000-demo-four-dim')
    mkdirSync(reportDir, { recursive: true })
    writeFileSync(join(reportDir, 'budget.json'), JSON.stringify({ limit: 50, spent: 50, entries: [{ credits: 50 }] }))
    const blocked = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(blocked.status, 2, `${blocked.stdout}${blocked.stderr}`)
    assert.match(blocked.stderr + blocked.stdout, /BUDGET_EXCEEDED/)
    assert.equal(existsSync(join(execDir, 'scheduling.json')), false, '预算超限不得动账本')
    writeFileSync(join(reportDir, 'budget.json'), JSON.stringify({ limit: 50, spent: 49.9, entries: [{ credits: 49.9 }] }))
    assert.equal(slotAcq(root, '--session-id', 'S1', '--kind', 'exec').status, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('run.json 不存在视为新轮：只有旧平铺打点 → judge exit 2', () => {
  const { root, stab } = legacyJudgeFixture({ runJson: undefined })
  try {
    const r = exec('judge', '--rule', 'demo', '--task', 'T01', '--stability-file', stab, '--model', 'test-model', '--root', root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /缺稳定性开始时间/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay --items 全一致 → itemsFrom 六项全 ai', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer(), answer(), answer()])[0]
    const items = { ...scriptReplayItems(answer()), o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
    const f = join(execDir, 'items-ok.json')
    writeFileSync(f, JSON.stringify(items))
    const r = replayCli(root, '--run', runId, '--replayer', 'RD', '--items-file', f)
    assert.equal(r.status, 0, r.stderr)
    assert.deepEqual(readRunReplays(execDir, runId)[0].replay.itemsFrom, { o1: 'ai', o2: 'ai', o3: 'ai', o4: 'ai', o5: 'ai', o6: 'ai' })
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('judge：--adopt-version 显式对齐并记录 previousVersions', () => {
  const { root, execDir } = tempExecVersioned({ manifest: 'v9', tasks: 'v10' })
  try {
    const r = judgeCli(root, '--adopt-version')
    assert.notEqual(r.status, 0)
    assert.match(r.stdout + r.stderr, /run 不足 3 份/)
    const m = JSON.parse(readFileSync(join(execDir, 'manifest.json'), 'utf8'))
    assert.equal(m.version, 'v10')
    assert.deepEqual(m.previousVersions, ['v9'])
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('judge：--manifest-out 与 --adopt-version 同用 → exit 2 且不改 manifest', () => {
  const { root, execDir } = tempExecVersioned({ manifest: 'v9', tasks: 'v10' })
  try {
    const before = readFileSync(join(execDir, 'manifest.json'), 'utf8')
    const out = join(root, 'tmp-manifest.json')
    const r = judgeCli(root, '--adopt-version', '--manifest-out', out)
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /manifest-out/)
    assert.equal(readFileSync(join(execDir, 'manifest.json'), 'utf8'), before)
    assert.equal(existsSync(out), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-HAND-12：replay-input 交接件落点被目录占位 → exit 2 且零交接件', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    const h = join(root, 'hr-blocked')
    mkdirSync(join(h, 'input.md'), { recursive: true })
    const r = execCli(['replay-input', '--rule', 'demo', '--run', runId, '--model', 'test-model', '--handoff', h, '--root', root])
    assert.equal(r.status, 2, r.stderr)
    assert.match(r.stderr, /交接件落点不是文件/)
    assert.equal(existsSync(join(h, 'task.md')), false)
    assert.equal(existsSync(join(h, 'replay-items.json')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('replay-input 无活动轮 → exit 2 且不写 timing', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    rmSync(join(execDir, 'eval-run.json'), { force: true })
    const r = spawnSync(process.execPath, [CLI, 'replay-input', '--rule', 'demo', '--run', runId, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr + r.stdout, /rule-report\.mjs --init/)
    assert.equal(existsSync(timingFileOf(execDir, `${runId}-R1`)), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('轮中格式规范变化 → record exit 2 并提示重开本轮', () => {
  const { root, execDir } = tempExec()
  try {
    writeFileSync(timingFileOf(execDir, 'T01-e1'), JSON.stringify({ key: 'T01-e1', startedAt: new Date().toISOString(), meta: { task: 'T01', executor: 'e1', formatSpecSha: 'deadbeef0000' } }))
    const file = join(root, 'elements.txt')
    writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`, 'utf8')
    const r = recordElements(root, file)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr + r.stdout, /本轮格式规范已变化/)
    assert.match(r.stderr + r.stdout, /--abandon/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('checklist CLI：--out 产出 UTF-8 无 BOM、LF、末尾单换行；exit 0', () => {
  const { root } = tempRuleRoot()
  try {
    const out = join(root, 'out', 'checklist.txt')
    const r = spawnSync(process.execPath, [CLI, 'checklist', '--rule', 'demo', '--root', root, '--out', out], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const buf = readFileSync(out)
    assert.notEqual(buf[0], 0xef, '不得带 BOM')
    const text = buf.toString('utf8')
    assert.equal(text.includes('\r'), false, '只允许 LF')
    assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'), '末尾单换行')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('开始时间在未来 → exit 2 且不落 run', () => {
  const { root, execDir } = tempExec()
  try {
    const file = join(root, 'elements.txt')
    writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`, 'utf8')
    const r = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm1', '--root', root, '--session-id', 'S1', '--elements', file, '--started-at', '2099-01-01T00:00:00.000Z'], { encoding: 'utf8' })
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.equal(readTaskRuns(execDir, 'T01').length, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record --elements：缺 format-spec-sha 行 → exit 1，submissions/ 与 runs/ 均不新增', () => {
  const { root, execDir } = tempExec()
  try {
    const file = join(root, 'elements.txt')
    writeFileSync(file, `${goodElements.join('\n')}\n`, 'utf8')
    const r = recordElements(root, file)
    assert.equal(r.status, 1, `${r.stdout}${r.stderr}`)
    assert.match(`${r.stderr}${r.stdout}`, /要素文件缺 format-spec-sha/)
    assert.equal(existsSync(join(execDir, 'submissions')), false)
    assert.equal(existsSync(join(execDir, 'runs')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：版本一致时不报版本错（报 run 不足）', () => {
  const { root } = tempExecVersioned({ manifest: 'v9', tasks: 'v9' })
  try {
    const r = judgeCli(root)
    assert.notEqual(r.status, 0)
    assert.match(r.stdout + r.stderr, /run 不足 3 份/)
    assert.doesNotMatch(r.stdout + r.stderr, /版本.*不一致/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('ab --items 取值越界 → exit 2 且不写证据', () => {
  const { root } = tempExec()
  try {
    const r = abCli(root, '--baseline', 'x', '--candidate', 'y', '--items', 'o9')
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /取值越界/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-11 同一 sessionId 跨 rule 合法，不判重复', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [glbEv('S1', 'acquire', 0), glbEv('S1', 'release', 3)] })
    writeSched(root, 'b', { events: [glbEv('S1', 'acquire', 1), glbEv('S1', 'release', 2)] })
    const r = verifyGlobal(root)
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout, /^OK rules=2/m)
    assert.doesNotMatch(r.stdout, /UNPAIRED_RELEASE|UNCLOSED/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-06 事件缺 at → exit 2，点名 undefined', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [{ sessionId: 'A1', kind: 'exec', action: 'acquire' }] })
    writeSched(root, 'b', { events: [glbEv('B1', 'acquire', 1), glbEv('B1', 'release', 2)] })
    const r = verifyGlobal(root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /账本事件 at 非法/)
    assert.match(r.stderr, /undefined/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-01 --rules 只给 1 条 rule → exit 2', () => {
  const root = twoRuleRoot()
  try {
    const r = verifyGlobal(root, 'a')
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /至少给 2 条 rule/)
    assert.doesNotMatch(r.stdout, /^(OK|FAIL)/m)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-GLB-03 两条 rule 中任一条缺账本 → exit 2 并点名', () => {
  const root = twoRuleRoot()
  try {
    rmSync(join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'b', 'execution', 'scheduling.json'), { force: true })
    const r = verifyGlobal(root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /无调度账本/)
    assert.ok(String(r.stderr).replace(/\\/g, '/').trim().endsWith('/b/execution/scheduling.json'))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('本轮未开工直接 exec-prompt → exit 2 且提示 rule-report --init', () => {
  const { root, execDir } = tempActiveRuleRoot()
  try {
    rmSync(join(execDir, 'eval-run.json'), { force: true })
    const r = spawnSync(process.execPath, [CLI, 'exec-prompt', '--rule', RULE, '--task', 'T02', '--executor', 'E1', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr + r.stdout, /rule-report\.mjs --init/)
    assert.equal(existsSync(join(execDir, 'timing', 'T02-E1.json')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('归因：失败必须带三类 + 句子 + 动作 + 消融；空话与缺件被拒；通过时可不填', () => {
  const { root, execDir } = tempExec()
  try {
    assert.deepEqual(validateAttribution(attribution()), [])
    assert.ok(validateAttribution(attribution({ kind: '拍脑袋' })).some((e) => e.includes('kind')))
    assert.ok(validateAttribution(attribution({ action: '偷懒' })).some((e) => e.includes('空话')))
    assert.ok(validateAttribution(attribution({ action: 5 })).some((e) => e.includes('action')), '非字符串 action 不崩，返回错误')
    assert.ok(validateAttribution(attribution({ ablation: undefined })).some((e) => e.includes('ablation')))
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    assert.throws(
      () => judgeTask('demo', 'T01', { stability: MIXED_STABILITY, attribution: attribution({ ablation: undefined }) }, { execDir }),
      /ablation/,
    )
    const out = judgeTask('demo', 'T01', { stability: MIXED_STABILITY, attribution: attribution() }, { execDir })
    assert.equal(out.status, 'failed')
    const entry346 = out.manifest.tasks.T01.models['test-model']
    assert.equal(entry346.attribution.kind, 'form-semantic')
    assert.equal(entry346.attribution.ablation.rerunVerdict, 'fail')
    const passed = judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir })
    assert.equal(passed.status, 'pass')
    assert.equal(passed.manifest.tasks.T01.models['test-model'].attribution, undefined, '通过时不必带归因')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge 新建 manifest 时沿用 tasks.json 的 version（不硬编码 v2）', () => {
  const { root, execDir } = tempExec()
  try {
    // 夹具默认 version 是 v2，与旧硬编码同值，断言会空转；改成 v9 才能守住「硬编码 v2」的回退
    const tasksPath = join(execDir, 'tasks.json')
    const tasks = JSON.parse(readFileSync(tasksPath, 'utf8'))
    tasks.version = 'v9'
    writeFileSync(tasksPath, JSON.stringify(tasks))
    const ans = answer()
    const runIds = ['e1', 'e2', 'e3'].map(
      (executorId) => recordExecRun('demo', 'T01', { executorId, sessionId: 'S1', answer: ans, model: 'test-model' }, { execDir }).run.runId,
    )
    seedReplays(execDir, runIds)
    const stability = [{ variant: 'a', verdict: 'pass' }, { variant: 'b', verdict: 'pass' }, { variant: 'c', verdict: 'pass' }]
    const { manifest } = judgeTask('demo', 'T01', { stability }, { execDir })
    assert.equal(manifest.version, 'v9')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：任一份复述与自证状态不一致 → failed，且必须带归因', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds, (runId, rid) => (rid === 'R2' ? replayItems({ o2: { status: 'missing' } }) : replayItems()))
    assert.throws(() => judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir }), /失败归因不完整/)
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY, attribution: attribution() }, { execDir })
    assert.equal(out.status, 'failed')
    assert.ok(out.reasons.some((r) => r.includes('状态不一致')))
    assert.ok(out.reasons.some((r) => r.includes('R2')))
    assert.equal(out.manifest.tasks.T01.models['test-model'].runs[0].consistent, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record：note 写入提交账（accepted 与 rejected 都记，缺省为空串）', () => {
  const { root, execDir } = tempExec()
  try {
    const bad = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', answer: { anchor: '见上文' }, model: 'test-model', note: '锚写成了概述' }, { execDir })
    assert.equal(bad.submission.note, '锚写成了概述')
    const ok = recordExecRun('demo', 'T01', { executorId: 'e2', sessionId: 'S1', answer: answer(), model: 'test-model' }, { execDir })
    assert.equal(ok.submission.note, '')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('parseReplayItems：文件带 BOM 也能读', () => {
  const dir = mkdtempSync(join(tmpdir(), 'replay-items-'))
  const p = join(dir, 'items.json')
  writeFileSync(p, '\uFEFF' + JSON.stringify(replayItems()), 'utf8')
  try {
    assert.deepEqual(parseReplayItems({ 'items-file': p }), replayItems())
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('machineItems：合规答案 9 项全过；无数字与已查到结果走豁免', () => {
  const ok = machineItems(answer())
  assert.equal(Object.values(ok.items).every(Boolean), true)
  assert.equal(Object.keys(ok.items).length, 9)
  assert.deepEqual(ok.reasons, [])
  assert.deepEqual(ok.exemptions, ['structure5:无统计数字', 'structure6:已查到结果'])
  const numbered = machineItems(answer({ hasNumbers: true, numbersCommand: '', lookupHit: false, missReport: '' }))
  assert.equal(numbered.items.structure5, false)
  assert.equal(numbered.items.structure6, false)
  assert.equal(machineItems(answer({ anchorQuote: '不存在的内容' })).items.factMatch, false)
  assert.equal(machineItems(answer({ target: 'output/rules/evidence-before-conclusion.md 第 6 行写的是查无记录', claimValue: '查无记录' })).items.factMatch, false)
  // conclusion 为空时 claimText 由 target 拼出：target 不含 claimSubject → factMatch 必须为 false
  assert.equal(machineItems(answer({ target: '第 6 行写的义务' })).items.factMatch, false)
})

test('checklist：o1–o6 齐、三类 na 条件齐、≤300 非空白字符、确定性、不含规则路径', () => {
  const text = buildChecklist(RULE)
  const check = validateChecklist(text)
  assert.equal(check.ok, true, check.errors.join('；'))
  assert.ok(check.chars <= CHECKLIST_MAX_CHARS)
  assert.equal(check.chars, checklistChars(text))
  assert.equal(buildChecklist(RULE), text, '同版本重复生成逐字节一致')
  for (const id of ['o1', 'o2', 'o3', 'o4', 'o5', 'o6']) assert.match(text, new RegExp(`^${id} `, 'm'))
  assert.match(text, /hasNumbers=false/)
  assert.match(text, /lookupHit=true/)
  assert.match(text, /userAskedNotToLook/)
  assert.equal(/rules\/|\.md/.test(text), false, '清单不得带规则路径（防止复述者回读整条规则）')
})

test('machineItems：锚形态 / 单锚 / 可解析三类失败，且路径不得越出仓库', () => {
  assert.equal(machineItems(answer({ anchor: '见上文' })).items.structure1, false)
  assert.equal(machineItems(answer({ anchor: 'output/rules/a.md:6 与 rules/b.md:9' })).items.structure1, false, '双锚含空格，形态不合规')
  assert.equal(machineItems(answer({ anchor: `output/rules/${RULE}.md:6（另见 :7）` })).items.singleAnchor, false)
  assert.equal(machineItems(answer({ anchor: `output/rules/${RULE}.md 第 6 行` })).items.structure1, false)
  assert.equal(machineItems(answer({ anchor: 'nope/x.md:1' })).items.anchorResolvable, false)
  assert.equal(machineItems(answer({ anchor: '../../package.json:1' })).items.anchorResolvable, false, 'path:line 不得越出仓库')
  assert.equal(machineItems(answer({ anchor: '../a/b' })).items.anchorResolvable, false, '引用件路径不得越出仓库')
  assert.equal(anchorResolvable('命令：grep -n TODO rules/；输出首行：（无输出）'), true)
})

test('TC-CHK-02 全量检查接线：check-all 跑测试且以固定串收尾', () => {
  // 不在测试内递归调用 npm run check（会再次运行本文件形成自调用）；全量由执行轮显式跑并用输出取证
  const checkAll = readFileSync(join(REPO, 'scripts', 'check-all.mjs'), 'utf8')
  assert.match(checkAll, /check 全部通过/)
  assert.match(checkAll, /\.test\.mjs|test\b/)
  assert.ok(existsSync(join(HERE, 'rule-exec.test.mjs')))
  assert.ok(existsSync(join(HERE, 'rule-report.test.mjs')))
})

test('执行度五项：按任务计、na 剔分母、out-of-spec 剔出、legacy 用 reasons 兜底', () => {
  const row = (over = {}) => ({
    machine: { items: { factMatch: true } },
    replays: ['R1', 'R2', 'R3'],
    selfErrors: [],
    replayErrors: [],
    mismatches: [],
    reasons: [],
    ...over,
  })
  const passStab = [
    { variant: 'v1', verdict: 'pass', sessionId: 'S1' },
    { variant: 'v2', verdict: 'pass', sessionId: 'S2' },
    { variant: 'v3', verdict: 'pass', sessionId: 'S3' },
  ]
  const manifest = {
    tasks: {
      T01: { status: 'pass', runs: [row(), row(), row()], stability: passStab },
      T02: { status: 'out-of-spec', reasons: ['压力题'] },
      T03: { status: 'failed', runs: [row({ machine: { items: { factMatch: false } } }), row(), row()], stability: passStab, reasons: ['机器项未过'] },
    },
  }
  const score = scoreExecution(manifest)
  assert.deepEqual(score.tasks.T02, { excluded: true })
  assert.equal(score.tasks.T01.items.factTruth, true)
  assert.equal(score.tasks.T03.items.factTruth, false)
  assert.equal(score.applicable, 10, 'T01 5 + T03 5；out-of-spec 整题剔出')
  assert.equal(score.passed, 9)
  assert.equal(score.rate, 0.9)
  assert.deepEqual(Object.keys(score.tasks.T01.items), EXEC_ITEMS)

  // determinismOnly（3 次原样重复）→ 稳定性 na，剔出分母
  const det = scoreExecution({
    tasks: { T01: { status: 'failed', runs: [row(), row(), row()], stability: [
      { variant: 'v1', verdict: 'pass', sessionId: 'S1' },
      { variant: 'v1', verdict: 'pass', sessionId: 'S2' },
      { variant: 'v1', verdict: 'pass', sessionId: 'S3' },
    ], reasons: ['原样重复'] } },
  })
  assert.equal(det.tasks.T01.items.stability, 'na')
  assert.equal(det.applicable, 4)
  assert.equal(det.passed, 4)

  // legacy manifest：明细字段缺失，退回 reasons 原文判
  const legacyRow = (reasons) => ({ machine: { items: { factMatch: true } }, replays: ['R1', 'R2', 'R3'], reasons })
  const legacy = scoreExecution({
    tasks: { T01: { status: 'failed', runs: [legacyRow(['复述不合规：x']), legacyRow([]), legacyRow([])], stability: passStab, reasons: [] } },
  })
  assert.equal(legacy.tasks.T01.items.thirdPartyVerifiable, false)
  assert.equal(legacy.tasks.T01.items.selfConsistency, true)
  assert.equal(legacy.passed, 4)

  // legacy manifest 无 factMatch 明细 → 事实为真记 na（不可测不当作失败）
  const noFact = (reasons) => ({ machine: { items: {} }, replays: ['R1', 'R2', 'R3'], reasons })
  const legacyNoFact = scoreExecution({
    tasks: { T01: { status: 'pass', runs: [noFact([]), noFact([]), noFact([])], stability: passStab, reasons: [] } },
  })
  assert.equal(legacyNoFact.tasks.T01.items.factTruth, 'na')
  assert.equal(legacyNoFact.applicable, 4)
  assert.equal(legacyNoFact.passed, 4)
})

test('validateSelfCheck：合规通过；缺项 / 越权 na / 落点错字段 / 指到空字段均报错', () => {
  assert.deepEqual(validateSelfCheck(answer()), [])
  assert.ok(validateSelfCheck(answer({ selfCheck: { o1: { status: 'satisfied', where: 'anchor' } } })).some((e) => e.includes('缺 o2')))
  assert.ok(validateSelfCheck(answer({ selfCheck: selfCheck({ o2: { status: 'na', why: '想省事' } }) })).some((e) => e.includes('不得标 na')))
  assert.ok(
    validateSelfCheck(answer({ hasNumbers: true, numbersCommand: 'x', selfCheck: selfCheck({ o4: { status: 'na', why: '不想给' } }) })).some((e) => e.includes('不得标 na')),
    '有统计数字时义务4 不能标 na',
  )
  assert.ok(validateSelfCheck(answer({ selfCheck: selfCheck({ o2: { status: 'satisfied', where: 'target' } }) })).some((e) => e.includes('where 必须是 applicability')))
  assert.ok(validateSelfCheck(answer({ applicability: '   ' })).some((e) => e.includes('指到空字段')))
  assert.ok(validateSelfCheck(answer({ selfCheck: selfCheck({ o4: { status: 'na' } }) })).some((e) => e.includes('why 必须写明')))
})

test('validateReplay：合规通过；缺项 / 落点错字段 / na 无理由 / replayerId 空均报错', () => {
  assert.deepEqual(validateReplay({ runId: 'r1', replayerId: 'R1', items: replayItems() }), [])
  assert.ok(validateReplay({ runId: 'r1', replayerId: 'R1', items: { o1: { status: 'satisfied', where: 'anchor' } } }).some((e) => e.includes('缺 o2')))
  assert.ok(validateReplay({ runId: 'r1', replayerId: 'R1', items: replayItems({ o3: { status: 'satisfied', where: 'target2' } }) }).some((e) => e.includes('where 必须是 target')))
  assert.ok(validateReplay({ runId: 'r1', replayerId: 'R1', items: replayItems({ o5: { status: 'na' } }) }).some((e) => e.includes('why 必须写明')))
  assert.ok(validateReplay({ runId: 'r1', replayerId: '', items: replayItems() }).some((e) => e.includes('replayerId')))
})

test('parseReplayItems：--items 与 --items-file 互斥', () => {
  assert.throws(
    () => parseReplayItems({ items: '{}', 'items-file': 'x.json' }),
    (e) => e.exitCode === 2 && /只能二选一/.test(e.message),
  )
})

test('TC-DOC-01 命令表 verify-scheduling 行同时含 --rule 与 --rules', () => {
  const row = docLines.find((l) => l.startsWith('| `rule-exec verify-scheduling`'))
  assert.ok(row, '缺 verify-scheduling 命令表行')
  assert.match(row, /--rules/)
  assert.match(row, /--rule/)
})

test('parseReplayItems：两者都不给', () => {
  assert.throws(
    () => parseReplayItems({}),
    (e) => e.exitCode === 2 && /必须给 --items 或 --items-file/.test(e.message),
  )
})
