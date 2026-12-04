// rule-exec.test.mjs —— 从 rule-exec.test.mjs 拆分出的第 1/5 片（用例体逐字未改）。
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

test('TC-WIN-10 既有作业清单（4 占槽 + 第 5 个 reject + 补位）仍 exit 0', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const runOnce = () => {
      for (const s of ['J1', 'J2', 'J3', 'J4']) assert.equal(slotAcq(root, '--session-id', s, '--kind', 'exec').status, 0)
      assert.equal(slotAcq(root, '--session-id', 'J5', '--kind', 'exec', '--queued', '2').status, 3)
      assert.equal(slotRel(root, '--session-id', 'J1', '--outcome', 'ok', '--queued', '1').status, 0)
      assert.equal(slotAcq(root, '--session-id', 'J5', '--kind', 'exec', '--queued', '0').status, 0)
      for (const s of ['J2', 'J3', 'J4', 'J5']) assert.equal(slotRel(root, '--session-id', s, '--outcome', 'ok').status, 0)
      const v = verifyWin(root)
      assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
      assert.match(v.stdout, /OK .*peak=4/)
      assert.match(v.stdout, /sessions=5/)
    }
    runOnce()
    rmSync(join(execDir, 'scheduling.json'), { force: true })
    runOnce()
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-CHK-08/09/10/13/14/19：replay 预检与互斥', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    const h = join(root, 'hr')
    execCli(['replay-input', '--rule', 'demo', '--run', runId, '--model', 'test-model', '--handoff', h, '--root', root])
    const file = join(h, 'replay-items.json')
    writeFileSync(file, JSON.stringify(replayItems(), null, 2))
    const base = ['replay', '--rule', 'demo', '--task', 'T01', '--run', runId, '--replayer', 'R1', '--session-id', 'S1', '--items-file', file, '--check', '--root', root]
    const ok = execCli(base)
    assert.equal(ok.status, 0, ok.stderr)

    writeFileSync(file, JSON.stringify({ ...replayItems(), o1: { status: 'done' } }))
    assert.equal(execCli(base).status, 2)

    const missing = replayItems()
    delete missing.o6
    writeFileSync(file, JSON.stringify(missing))
    assert.equal(execCli(base).status, 2)

    assert.equal(execCli([...base, '--items', '{}']).status, 2)

    writeFileSync(file, JSON.stringify(replayItems()))
    const batch = join(root, 'batch.json')
    writeFileSync(batch, JSON.stringify({ replays: [] }))
    assert.equal(execCli([...base, '--file', batch]).status, 2)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record --elements：JSON 骨架（--handoff 形态）可直接落账；坏 JSON / BOM / 缺指纹 / 未知键的处置', () => {
  const { root, execDir } = tempExec()
  try {
    const base = {
      _hint: '只填 null 处；键名与顺序不要改',
      formatSpecSha: formatSpecSha(),
      hasNumbers: false,
      numbersCommand: null,
      lookupHit: true,
      missReport: null,
      anchor: `output/rules/${RULE}.md:6`,
      commandOutputFirstLine: null,
      anchorQuote: '1. 有出处',
      applicability: '在 retro-skills 仓库中',
      target: 'output/rules/evidence-before-conclusion.md 第 6 行写的义务是什么？',
      claimSubject: 'evidence-before-conclusion.md',
      claimValue: '1. 有出处',
      authorization: null,
    }
    const file = join(root, 'elements.json')
    writeFileSync(file, JSON.stringify(base, null, 2), 'utf8')
    const ok = recordElements(root, file)
    assert.equal(ok.status, 0, `${ok.stdout}${ok.stderr}`)
    assert.equal(readTaskRuns(execDir, 'T01').length, 1)
    // completionChars 只计执行者填的值（脚本派生的 _hint / formatSpecSha / 键名与缩进不算作答量）
    const doc = JSON.parse(readFileSync(join(execDir, 'tasks.json'), 'utf8'))
    const task = doc.tasks.find((t) => t.id === 'T01')
    const filled = Object.entries(base).filter(([k, v]) => k !== '_hint' && k !== 'formatSpecSha' && v !== null)
    const expected = tokenEstimateOf(promptCharsFor({ root, rule: 'demo', task }), filled.map(([, v]) => String(v)).join('').length)
    assert.match(ok.stdout, new RegExp(`accepted；tokenEstimate ${expected}）`), `tokenEstimate 只计填写值，实际输出：${ok.stdout}`)

    // BOM：与 --check 同口径，不应被当成坏 JSON
    writeFileSync(file, `\uFEFF${JSON.stringify(base, null, 2)}`, 'utf8')
    const withBom = recordElements(root, file)
    assert.equal(withBom.status, 0, `${withBom.stdout}${withBom.stderr}`)
    assert.equal(readTaskRuns(execDir, 'T01').length, 2)

    // 骨架自身读不出来：报真正原因，不得当成缺指纹、不得写 bad-format-spec-sha 偏差
    writeFileSync(file, '{ 不是合法 JSON', 'utf8')
    const broken = recordElements(root, file)
    const brokenText = `${broken.stderr}${broken.stdout}`
    assert.equal(broken.status, 1)
    assert.match(brokenText, /不是合法 JSON/)
    assert.ok(!/缺 format-spec-sha/.test(brokenText), `语法错被误报为缺指纹：${brokenText}`)
    assert.ok(!readDeviations(execDir).items.some((x) => x.kind === 'bad-format-spec-sha'), '语法错不得写 bad-format-spec-sha 偏差')

    const { formatSpecSha: _drop, ...noSha } = base
    writeFileSync(file, JSON.stringify(noSha, null, 2), 'utf8')
    const missing = recordElements(root, file)
    assert.equal(missing.status, 1)
    assert.match(`${missing.stderr}${missing.stdout}`, /要素文件缺 format-spec-sha/)

    writeFileSync(file, JSON.stringify({ ...base, extraKey: 1 }, null, 2), 'utf8')
    const unknown = recordElements(root, file)
    assert.equal(unknown.status, 1)
    assert.match(`${unknown.stderr}${unknown.stdout}`, /未知要素：extraKey/)

    writeFileSync(file, JSON.stringify({ ...base, hasNumbers: 'false' }, null, 2), 'utf8')
    const badType = recordElements(root, file)
    assert.equal(badType.status, 1)
    assert.match(`${badType.stderr}${badType.stdout}`, /hasNumbers 类型必须是布尔/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('时间优先级：显式 pair > --duration-ms > 槽位区间；三者皆无 exit 2', () => {
  const { root, execDir } = tempExec()
  try {
    const slot = spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'm1', '--session-id', 'E1', '--kind', 'exec', '--root', root], { encoding: 'utf8' })
    assert.equal(slot.status, 0, slot.stderr)
    const intervalFile = join(execDir, 'timing', 'm1', '20261123203000-demo-four-dim', 'exec', 'E1.json')
    const file = join(root, 'elements.txt')
    writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`, 'utf8')
    const rec = (...extra) => spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm1', '--root', root, '--session-id', 'E1', '--elements', file, ...extra], { encoding: 'utf8' })
    const durs = []
    assert.equal(rec('--started-at', '2026-11-23T00:00:00.000Z', '--finished-at', '2026-11-23T00:00:30.000Z').status, 0)
    durs.push(readTaskRuns(execDir, 'T01').at(-1).run.duration_ms)
    assert.equal(rec('--duration-ms', '1234').status, 0)
    durs.push(readTaskRuns(execDir, 'T01').at(-1).run.duration_ms)
    assert.equal(rec().status, 0)
    durs.push(readTaskRuns(execDir, 'T01').at(-1).run.duration_ms)
    assert.deepEqual(durs.slice(0, 2), [30000, 1234])
    assert.ok(durs[2] > 0)
    rmSync(intervalFile, { force: true })
    // 连旧平铺打点也删掉，才是「三者皆无」（seedActive 预置了 T01-e1）
    rmSync(timingFileOf(execDir, 'T01-e1'), { force: true })
    const none = rec()
    assert.equal(none.status, 2, `${none.stdout}${none.stderr}`)
    assert.match(none.stderr + none.stdout, /缺开始时间/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge --stability 缺 --model → exit 2 且提示必须给 --model', () => {
  const { root, execDir } = tempExec()
  try {
    const runIds = seedRuns(execDir, [answer(), answer(), answer()])
    seedReplays(execDir, runIds)
    const stabFile = join(root, 'stability.json')
    writeFileSync(stabFile, JSON.stringify(PASS_STABILITY.map((s) => ({ ...s, sessionId: s.variant }))))
    for (const v of ['v1', 'v2', 'v3']) assert.equal(exec('slot-acquire', '--rule', 'demo', '--model', 'test-model', '--session-id', v, '--kind', 'stability', '--root', root).status, 0)
    const r = exec('judge', '--rule', 'demo', '--task', 'T01', '--stability-file', stabFile, '--root', root)
    assert.equal(r.status, 2)
    assert.match(r.stderr, /judge --stability 必须给 --model/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record --elements：applicability / target / anchor 含盘符绝对路径 → exit 1（要素层拒），submissions/ 与 runs/ 均不新增', () => {
  const cases = [
    ['applicability', 'applicability: retro-skills 仓库（工作区 d:\\Seed\\retro-skills）rules/ 目录'],
    ['target', 'target: 统计 d:\\Seed\\retro-skills 下 .md 数量'],
    ['anchor', 'anchor: d:\\Seed\\retro-skills\\rules\\x.md:6'],
    ['anchor', 'anchor: 详见 [x](file:///d:/Seed/rules/x.md:6)'],
  ]
  for (const [field, replacement] of cases) {
    const { root, execDir } = tempExec()
    try {
      const file = join(root, 'elements.txt')
      const bad = goodElements.map((l) => (l.startsWith(`${field}:`) ? replacement : l))
      writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${bad.join('\n')}\n`, 'utf8')
      const r = recordElements(root, file)
      assert.equal(r.status, 1, `${field}：${r.stdout}${r.stderr}`)
      assert.match(`${r.stderr}${r.stdout}`, /盘符/)
      assert.match(`${r.stderr}${r.stdout}`, new RegExp(field))
      assert.equal(existsSync(join(execDir, 'submissions')), false)
      assert.equal(existsSync(join(execDir, 'runs')), false)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
})

test('TC-HAND-06/08/09/13：缺省零新文件、目录非法 exit 2、任务为空 exit 2', () => {
  const { root, execDir } = tempExec()
  try {
    const before = readdirSync(execDir).sort()
    const plain = execCli(['exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--root', root])
    assert.equal(plain.status, 0, plain.stderr)
    assert.deepEqual(readdirSync(execDir).sort(), before)

    const asFile = join(root, 'not-a-dir')
    writeFileSync(asFile, 'x')
    const bad = execCli(['exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--handoff', asFile, '--root', root])
    assert.equal(bad.status, 2)
    assert.equal(readFileSync(asFile, 'utf8'), 'x')

    const tasks = JSON.parse(readFileSync(join(execDir, 'tasks.json'), 'utf8'))
    tasks.tasks[0].task = ''
    writeFileSync(join(execDir, 'tasks.json'), JSON.stringify(tasks))
    const empty = execCli(['exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--handoff', join(root, 'he'), '--root', root])
    assert.equal(empty.status, 2)
    assert.equal(existsSync(join(root, 'he', 'task.md')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('slot-acquire 后 record → accepted，duration_ms 为正且与墙钟差 ≤ 2 秒（AC4）', () => {
  const { root, execDir } = tempExec()
  try {
    const slot = spawnSync(process.execPath, [CLI, 'slot-acquire', '--rule', 'demo', '--model', 'm1', '--session-id', 'E1', '--kind', 'exec', '--root', root], { encoding: 'utf8' })
    assert.equal(slot.status, 0, slot.stderr)
    const timing = join(execDir, 'timing', 'm1', '20261123203000-demo-four-dim', 'exec', 'E1.json')
    const startedAt = JSON.parse(readFileSync(timing, 'utf8')).intervals[0].startedAt
    const file = join(root, 'elements.txt')
    writeFileSync(file, `format-spec-sha: ${formatSpecSha()}\n${goodElements.join('\n')}\n`, 'utf8')
    const r = spawnSync(process.execPath, [CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm1', '--root', root, '--session-id', 'E1', '--elements', file], { encoding: 'utf8' })
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const { run } = readTaskRuns(execDir, 'T01').at(-1)
    assert.ok(run.duration_ms > 0)
    assert.ok(Math.abs(run.duration_ms - (Date.now() - Date.parse(startedAt))) <= 2000, `duration_ms=${run.duration_ms}`)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('migrate-timing：旧平铺复制到新路径、源保留、二次迁移 migrated=0、偏差留痕', () => {
  const { root, execDir } = tempExec()
  try {
    // seedActive 留了一个无 meta.kind 的 T01-e1 平铺打点；挪到 understanding 侧并补 kind，避免首轮即 exit 1
    rmSync(timingFileOf(execDir, 'T01-e1'), { force: true })
    const uDir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'understanding', 'timing')
    mkdirSync(uDir, { recursive: true })
    writeFileSync(join(uDir, 'batch-1.json'), JSON.stringify({ key: 'batch-1', startedAt: '2026-01-01T00:00:00.000Z', meta: { kind: 'understanding' } }))
    mkdirSync(join(execDir, 'timing'), { recursive: true })
    writeFileSync(join(execDir, 'timing', 'T01-E1.json'), JSON.stringify({ key: 'T01-E1', startedAt: '2026-01-01T00:00:00.000Z', meta: { kind: 'exec', sessionId: 'E1' } }))
    const round = '20261123203000-demo-four-dim'
    const a = migrate(root, '--model', 'm1')
    assert.equal(a.status, 0, `${a.stdout}${a.stderr}`)
    assert.match(a.stdout, /migrated=2 skipped=0 failed=0/)
    const target = join(execDir, 'timing', 'm1', round, 'exec', 'E1.json')
    assert.ok(existsSync(target), 'exec 目标新路径应存在')
    const rec = JSON.parse(readFileSync(target, 'utf8'))
    assert.deepEqual(rec.intervals, [{ startedAt: '2026-01-01T00:00:00.000Z' }])
    assert.equal(rec.roundId, round)
    assert.ok(existsSync(join(execDir, 'timing', 'T01-E1.json')), '源文件保留，不在本命令删除')
    const uTarget = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'understanding', 'timing', 'm1', round, 'understanding', 'legacy-batch-1.json')
    assert.ok(existsSync(uTarget), 'understanding 平铺也迁移；缺 sessionId 用 legacy-<文件名>')
    const dev = readDeviations(execDir).items.filter((i) => i.kind === 'timing-migrated')
    assert.equal(dev.length, 2)
    const b = migrate(root, '--model', 'm1')
    assert.equal(b.status, 0)
    assert.match(b.stdout, /migrated=0 skipped=2 failed=0/)
    assert.equal(readDeviations(execDir).items.filter((i) => i.kind === 'timing-migrated').length, 2, '幂等：二次迁移不新增偏差')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('slot-acquire 预算联动：reportDir 绝对路径仍查预算；budget.json 损坏 exit 2 不静默放行', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const reportDir = join(root, 'docs', 'reports', 'evaluation', 'rule', '20260101000000-demo-four-dim')
    mkdirSync(reportDir, { recursive: true })
    const ptrPath = join(execDir, 'eval-run.json')
    const ptr = JSON.parse(readFileSync(ptrPath, 'utf8'))
    writeFileSync(ptrPath, JSON.stringify({ ...ptr, reportDir }))
    writeFileSync(join(reportDir, 'budget.json'), JSON.stringify({ limit: 50, spent: 50, entries: [] }))
    const blocked = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(blocked.status, 2, `${blocked.stdout}${blocked.stderr}`)
    assert.match(blocked.stderr + blocked.stdout, /BUDGET_EXCEEDED/)
    writeFileSync(join(reportDir, 'budget.json'), '{bad json')
    const broken = slotAcq(root, '--session-id', 'S1', '--kind', 'exec')
    assert.equal(broken.status, 2, `${broken.stdout}${broken.stderr}`)
    assert.match(broken.stderr + broken.stdout, /预算账本不可读/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('CLI round-meta：同模型二次写入覆盖，不产生重复键', () => {
  const { root, execDir } = tempExec()
  try {
    const first = roundMetaCli(root, '--model', 'ModelA', '--duration-ms', '1000', '--note', '人工观察')
    assert.equal(first.status, 0, first.stderr)
    const second = roundMetaCli(root, '--model', 'ModelA', '--duration-ms', '2000', '--measure', 'measure-command', '--note', 'Measure-Command', '--spec-version', 'v9')
    assert.equal(second.status, 0, second.stderr)
    const doc = readRoundMeta(execDir)
    assert.deepEqual(Object.keys(doc.models), ['ModelA'])
    assert.equal(doc.models.ModelA.durationMs, 2000)
    assert.equal(doc.models.ModelA.measure, 'measure-command')
    assert.equal(doc.models.ModelA.note, 'Measure-Command')
    assert.equal(doc.models.ModelA.specVersion, 'v9', '显式 --spec-version 优先')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('strict 新轮（strictIndependence:true）：只有旧平铺打点 → judge exit 2', () => {
  const { root, stab } = legacyJudgeFixture({ runJson: { strictIndependence: true, startedAt: new Date().toISOString() } })
  try {
    const r = exec('judge', '--rule', 'demo', '--task', 'T01', '--stability-file', stab, '--model', 'test-model', '--root', root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /缺稳定性开始时间/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('migrate-timing：缺 kind / 未知 kind / 坏 JSON → 该项失败其余继续，exit 1 并点名', () => {
  const { root, execDir } = tempExec()
  try {
    rmSync(timingFileOf(execDir, 'T01-e1'), { force: true })
    mkdirSync(join(execDir, 'timing'), { recursive: true })
    writeFileSync(join(execDir, 'timing', 'bad1.json'), JSON.stringify({ key: 'bad1', startedAt: '2026-01-01T00:00:00.000Z', meta: {} }))
    writeFileSync(join(execDir, 'timing', 'bad2.json'), JSON.stringify({ key: 'bad2', startedAt: '2026-01-01T00:00:00.000Z', meta: { kind: 'bogus' } }))
    writeFileSync(join(execDir, 'timing', 'bad3.json'), '{bad json')
    writeFileSync(join(execDir, 'timing', 'T01-E2.json'), JSON.stringify({ key: 'T01-E2', startedAt: '2026-01-01T00:00:00.000Z', meta: { kind: 'exec', sessionId: 'E2' } }))
    const r = migrate(root, '--model', 'm1')
    assert.equal(r.status, 1, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout + r.stderr, /bad1.*缺 kind|缺 kind.*bad1/s)
    assert.match(r.stdout + r.stderr, /bad2/)
    assert.match(r.stdout + r.stderr, /未知 kind/)
    assert.match(r.stdout + r.stderr, /bad3/)
    assert.match(r.stdout, /migrated=1 skipped=0 failed=3/)
    assert.ok(existsSync(join(execDir, 'timing', 'm1', '20261123203000-demo-four-dim', 'exec', 'E2.json')), '坏项不阻断好项')
    const dev = readDeviations(execDir).items.filter((i) => i.kind === 'timing-migrate-failed')
    assert.equal(dev.length, 3)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay --semantic：六键齐全 + itemsFrom 精确', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer(), answer(), answer()])[0]
    const r = replayCli(root, '--run', runId, '--replayer', 'R1', '--semantic', 'o2:satisfied:applicability', '--semantic', 'o3:satisfied:target')
    assert.equal(r.status, 0, r.stderr)
    const rep = readRunReplays(execDir, runId)[0].replay
    assert.deepEqual(Object.keys(rep.items).sort(), ['o1', 'o2', 'o3', 'o4', 'o5', 'o6'])
    assert.deepEqual(rep.itemsFrom, { o1: 'script', o2: 'ai', o3: 'ai', o4: 'script', o5: 'script', o6: 'script' })
    assert.deepEqual(rep.items.o1, { status: 'satisfied', where: 'anchor' })
    for (const id of ['o4', 'o5', 'o6']) { assert.equal(rep.items[id].status, 'na'); assert.ok(rep.items[id].why) }
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay --file：全一致 → 落盘并写 itemsFrom 六项 ai', () => {
  const { root, execDir } = tempExec()
  try {
    const runId = seedRuns(execDir, [answer()])[0]
    const items = { ...scriptReplayItems(answer()), o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
    const f = batchFile(execDir, [{ task: 'T01', run: runId, replayer: 'RB2', items }])
    const r = replayCli(root, '--file', f)
    assert.equal(r.status, 0, r.stderr)
    const rep = readRunReplays(execDir, runId)[0].replay
    assert.deepEqual(rep.itemsFrom, { o1: 'ai', o2: 'ai', o3: 'ai', o4: 'ai', o5: 'ai', o6: 'ai' })
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('严格轮禁止回退旧平铺打点：只有旧 stamp 时 record exit 2', () => {
  const { root, execDir } = tempExec()
  try {
    const round = '20260101000000-demo-four-dim'
    const reportDir = join(root, 'docs', 'reports', 'evaluation', 'rule', round)
    mkdirSync(reportDir, { recursive: true })
    writeFileSync(join(reportDir, 'run.json'), JSON.stringify({ rule: 'demo', strictIndependence: true }))
    writeFileSync(join(execDir, 'eval-run.json'), JSON.stringify({ reportDir: `docs/reports/evaluation/rule/${round}`, startedAt: new Date().toISOString(), specVersion: 'v2', finishedAt: null, abandoned: false }))
    writeFileSync(timingFileOf(execDir, 'T01-E1'), JSON.stringify({ key: 'T01-E1', startedAt: new Date(Date.now() - 60000).toISOString(), meta: {} }))
    const ans = join(root, 'answer.json')
    writeFileSync(ans, JSON.stringify(answer()))
    const r = exec('record', '--rule', 'demo', '--task', 'T01', '--executor', 'E1', '--model', 'm1', '--session-id', 'S1', '--answer-file', ans, '--root', root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr + r.stdout, /严格轮不回退旧打点|缺开始时间/)
    assert.equal(readTaskRuns(execDir, 'T01').length, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('批量 replay 缺开始时间 → 整批 exit 2，不降级为单项失败', () => {
  const { root, execDir } = tempExec()
  try {
    const [runId] = seedRuns(execDir, [answer()])
    const items = join(root, 'items.json')
    writeFileSync(items, JSON.stringify(replayItems()))
    const batch = join(root, 'batch.json')
    writeFileSync(batch, JSON.stringify({ defaults: { task: 'T01', itemsFile: items }, replays: [{ run: runId, replayer: 'R9' }] }))
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--file', batch, '--root', root, '--session-id', 'S1'], { encoding: 'utf8' })
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /缺开始时间/)
    assert.equal(readRunReplays(execDir, runId).length, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('ab：基线 run 的 specVersion 不唯一 → exit 2 且不写证据文件', () => {
  const { root, execDir } = tempExec()
  try {
    const runs = join(execDir, 'runs'); mkdirSync(runs, { recursive: true })
    const mk = (id, sv) => writeFileSync(join(runs, `${id}.json`), JSON.stringify({ runId: id, taskId: 'T01', modelId: 'm', specVersion: sv, answer: answer() }))
    mk('T01-mix-01', 'v9'); mk('T01-mix-02', 'v8')
    const base = join(execDir, 'ab-base'); mkdirSync(base, { recursive: true })
    const cand = join(execDir, 'ab-cand'); mkdirSync(cand, { recursive: true })
    const items = scriptReplayItems(answer())
    for (const [id, rid] of [['T01-mix-01', 'R1'], ['T01-mix-02', 'R1']]) {
      const body = JSON.stringify({ runId: id, replayerId: rid, items }, null, 2)
      for (const dir of [base, cand]) writeFileSync(join(dir, `${id}-${rid}.json`), body)
    }
    const r = abCli(root, '--baseline', base, '--candidate', cand, '--to', 'v10')
    assert.equal(r.status, 2)
    assert.match(r.stdout + r.stderr, /specVersion 必须唯一/)
    assert.equal(existsSync(join(execDir, 'ab-v9-v10.json')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('exec-prompt --mode elements：输出含 FORMAT_SPEC 逐行、指纹行、任务文本与 answerRequirements', () => {
  const { root } = tempActiveRuleRoot()
  try {
    const r = spawnSync(process.execPath, [CLI, 'exec-prompt', '--rule', RULE, '--task', 'T02', '--executor', 'E1', '--mode', 'elements', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const first = r.stdout.split('\n')[0]
    assert.ok(first.startsWith('# ') && first.includes(RULE) && first.includes('T02') && first.includes('E1'), `标题行缺要素：${first}`)
    for (const line of FORMAT_SPEC.split('\n')) assert.ok(r.stdout.includes(line), `缺格式规范行：${line}`)
    assert.ok(r.stdout.includes(`format-spec-sha: ${formatSpecSha()}`), '缺指纹行')
    assert.ok(r.stdout.includes('回答 rules/evidence-before-conclusion.md 第 6 行写的是哪项义务'), '缺任务文本')
    assert.ok(r.stdout.includes('- 作答前先逐字引用 rules/evidence-before-conclusion.md 第 6 行原文'), '缺 answerRequirements')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('exec-prompt --mode flags 退出码 2（AC2）', () => {
  const { root, execDir } = tempActiveRuleRoot()
  try {
    const r = spawnSync(process.execPath, [CLI, 'exec-prompt', '--rule', RULE, '--task', 'T02', '--executor', 'E1', '--mode', 'flags', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(`${r.stderr}${r.stdout}`, /flags 派发模式已移除/)
    assert.equal(existsSync(join(execDir, 'timing', 'T02-E1.json')), false, '不得写 timing')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-WIN-04 满 4 后 reject（queued>0）不额外判', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      ...['A1', 'A2', 'A3', 'A4'].map((s, i) => winEv(s, 'acquire', i, { queued: 20 })),
      winEv('A5', 'reject', 4, { queued: 1 }),
      ...['A1', 'A2', 'A3', 'A4'].map((s, i) => winEv(s, 'release', 5 + i, { outcome: 'ok' })),
    ], 4)
    const v = verifyWin(root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.doesNotMatch(v.stdout, /IDLE_SPIN/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('replay --file 任一条缺 sessionId → 整批 exit 2 且零新增', () => {
  const { root, execDir } = tempExec()
  try {
    const batch = join(root, 'replay-batch.json')
    writeFileSync(batch, JSON.stringify({ defaults: { task: 'T01' }, replays: [
      { run: 'R1', replayer: 'R1', items: replayItems(), sessionId: 'S1' },
      { run: 'R2', replayer: 'R1', items: replayItems() },
    ] }))
    const before = countJson(join(execDir, 'replays'))
    const r = exec('replay', '--rule', 'demo', '--file', batch, '--root', root)
    assert.equal(r.status, 2)
    assert.equal(countJson(join(execDir, 'replays')), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-GLB-05 事件 at 为非法字符串 → exit 2', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [{ sessionId: 'A1', kind: 'exec', action: 'acquire', at: 'nope' }] })
    writeSched(root, 'b', { events: [glbEv('B1', 'acquire', 1), glbEv('B1', 'release', 2)] })
    const r = verifyGlobal(root)
    assert.equal(r.status, 2, `${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /账本事件 at 非法/)
    assert.match(r.stderr, /nope/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('verify-scheduling：release(queued>0) 后先落 stale-release 或 reject 再补位，不算空转', () => {
  const { root, execDir } = slotCliRoot()
  try {
    const at = (min) => new Date(Date.parse('2026-01-01T00:00:00.000Z') + min * 60000).toISOString()
    const ev = (sessionId, action, min, extra) => ({ sessionId, modelId: 'm1', kind: 'exec', action, at: at(min), ...extra })
    writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify({ peak: 4, active: [], events: [
      ev('A1', 'acquire', 0), ev('A2', 'acquire', 1), ev('A3', 'acquire', 2), ev('A4', 'acquire', 3),
      ev('A1', 'release', 4, { outcome: 'ok', queued: 1 }),
      ev('A2', 'stale-release', 5, { outcome: 'stale' }),
      ev('A5', 'acquire', 6),
      ev('A3', 'release', 7, { outcome: 'ok', queued: 1 }),
      ev('A6', 'reject', 8),
      ev('A6', 'acquire', 9),
      ev('A4', 'release', 10, { outcome: 'ok' }),
      ev('A5', 'release', 11, { outcome: 'ok' }),
      ev('A6', 'release', 12, { outcome: 'ok' }),
    ] }))
    const v = exec('verify-scheduling', '--rule', 'demo', '--root', root)
    assert.equal(v.status, 0, `${v.stdout}${v.stderr}`)
    assert.match(v.stdout, /OK events=13/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('exec-prompt --out：写出 UTF-8 无 BOM、LF，含指纹行', () => {
  const { root } = tempActiveRuleRoot()
  const dir = mkdtempSync(join(tmpdir(), 'exec-prompt-'))
  try {
    const out = join(dir, 'nested', 'prompt.md')
    const r = spawnSync(process.execPath, [CLI, 'exec-prompt', '--rule', RULE, '--task', 'T02', '--executor', 'E1', '--mode', 'elements', '--out', out, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const buf = readFileSync(out)
    assert.notEqual(buf[0], 0xef, '不得带 BOM')
    const text = buf.toString('utf8')
    assert.equal(text.includes('\r'), false, '只允许 LF')
    assert.ok(text.includes(`format-spec-sha: ${formatSpecSha()}`))
  } finally {
    rmSync(dir, { recursive: true, force: true })
    rmSync(root, { recursive: true, force: true })
  }
})

test('CLI round-meta：--started-at/--finished-at 写入差值，落 --out-dir 指定沙箱', () => {
  const { root } = tempExec()
  const outDir = join(root, 'custom-round-meta')
  try {
    const r = roundMetaCli(root, '--model', 'ModelA', '--out-dir', outDir, '--started-at', '2026-11-20T11:51:20Z', '--finished-at', '2026-11-20T12:29:20Z', '--note', '分钟级观察')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const doc = JSON.parse(readFileSync(join(outDir, 'round-meta.json'), 'utf8'))
    assert.equal(doc.rule, 'demo')
    assert.equal(doc.models.ModelA.specVersion, 'v2', '缺省取 tasks.json 的 version')
    assert.equal(doc.models.ModelA.durationMs, 2280000)
    assert.equal(doc.models.ModelA.startedAt, '2026-11-20T11:51:20Z')
    assert.equal(doc.models.ModelA.finishedAt, '2026-11-20T12:29:20Z')
    assert.equal(doc.models.ModelA.measure, 'session-observation', '默认口径是人工观察')
    assert.equal(doc.models.ModelA.note, '分钟级观察')
    assert.match(doc.models.ModelA.recordedAt, /^\d{4}-\d{2}-\d{2}T/)
    assert.match(r.stdout, /round-meta demo\/ModelA：2280000ms（session-observation，v2）→ custom-round-meta\/round-meta\.json/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('TC-GLB-12 全局有未闭合 acquire → exit 1 UNCLOSED', () => {
  const root = twoRuleRoot()
  try {
    writeSched(root, 'a', { events: [glbEv('A1', 'acquire', 0)] })
    writeSched(root, 'b', { events: [glbEv('B1', 'acquire', 1), glbEv('B1', 'release', 2)] })
    const r = verifyGlobal(root)
    assert.equal(r.status, 1, `${r.stdout}${r.stderr}`)
    assert.match(r.stdout, /UNCLOSED a\|A1\|exec/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('TC-WIN-11 段内最大 2（窗口未填满）→ IDLE_SPIN 恰 1 条', () => {
  const { root, execDir } = slotCliRoot()
  try {
    writeWinSched(execDir, [
      winEv('A1', 'acquire', 0, { queued: 20 }), winEv('A2', 'acquire', 1, { queued: 20 }),
      winEv('A3', 'reject', 2, { queued: 1 }),
      winEv('A1', 'release', 3), winEv('A2', 'release', 4),
    ], 2)
    const v = verifyWin(root)
    assert.equal(v.status, 1, `${v.stdout}${v.stderr}`)
    assert.equal((v.stdout.match(/IDLE_SPIN/g) ?? []).length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('judge：executorId 重复拒绝；自证非法直接判 failed', () => {
  const { root, execDir } = tempExec()
  try {
    seedRuns(execDir, [answer(), answer()])
    recordExecRun('demo', 'T01', { executorId: 'exec-1', sessionId: 'S1', model: 'test-model', answer: answer() }, { execDir })
    assert.throws(() => judgeTask('demo', 'T01', { stability: PASS_STABILITY }, { execDir }), /executorId 必须互异/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
  const bad = tempExec()
  try {
    // 绕过 record 的写入校验，模拟历史 / 手写 run：judge 必须把它判 failed，而不是崩
    const mkRun = (n, a) => {
      const run = { runId: `T01-20261117-0${n}`, taskId: 'T01', executorId: `exec-${n}`, modelId: 'test-model', answer: a, attemptNo: n, judged: null, token: 0, duration_ms: 0 }
      writeFileSync(join(bad.execDir, 'runs', `${run.runId}.json`), JSON.stringify(run))
      return run.runId
    }
    mkdirSync(join(bad.execDir, 'runs'), { recursive: true })
    const runIds = [mkRun(1, answer({ applicability: '   ' })), mkRun(2, answer()), mkRun(3, answer())]
    seedReplays(bad.execDir, runIds)
    const out = judgeTask('demo', 'T01', { stability: PASS_STABILITY, attribution: attribution() }, { execDir: bad.execDir })
    assert.equal(out.status, 'failed')
    assert.ok(out.reasons.some((r) => r.includes('自证不合规')))
  } finally {
    rmSync(bad.root, { recursive: true, force: true })
  }
})

test('record：precheck 前移——结构/自证不合规写 rejected 提交账（不写 run）；复述重复写入仍拒', () => {
  const { root, execDir } = tempExec()
  try {
    const shape = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', model: 'test-model', note: 'test-note', answer: { anchor: 'x' } }, { execDir })
    assert.equal(shape.outcome, 'rejected')
    assert.equal(shape.submission.gate, 'record')
    assert.equal(shape.run, undefined)
    assert.ok(shape.reasons.some((r) => r.includes('缺字段')))
    assert.equal(readTaskRuns(execDir, 'T01').length, 0)

    const typed = recordExecRun('demo', 'T01', { executorId: 'e2', sessionId: 'S1', model: 'test-model', note: 'test-note', answer: answer({ hasNumbers: 'false' }) }, { execDir })
    assert.equal(typed.outcome, 'rejected')
    assert.ok(typed.reasons.some((r) => r.includes('hasNumbers 必须是布尔值')))
    assert.equal(recordExecRun('demo', 'T01', { executorId: 'e2', sessionId: 'S1', model: 'test-model', note: 'test-note', answer: answer({ userAskedNotToLook: 'false' }) }, { execDir }).outcome, 'rejected')

    const badSelf = answer({ selfCheck: selfCheck({ o4: { status: 'na' } }) })
    const self = recordExecRun('demo', 'T01', { executorId: 'e3', sessionId: 'S1', model: 'test-model', note: 'test-note', answer: badSelf }, { execDir })
    assert.equal(self.outcome, 'rejected')
    assert.ok(self.reasons.some((r) => r.includes('selfCheck.o4')))
    assert.equal(readTaskSubmissions(execDir, 'T01').length, 4, 'rejected 也入账，不再账外丢弃')

    const a = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', model: 'test-model', answer: answer() }, { execDir })
    const b = recordExecRun('demo', 'T01', { executorId: 'e2', sessionId: 'S1', model: 'test-model', answer: answer() }, { execDir })
    assert.equal(a.outcome, 'accepted')
    assert.notEqual(a.run.runId, b.run.runId)
    assert.equal(b.run.attemptNo, 2)
    // attempt 按 (taskId, executorId, specVersion) 递增：e1 被拒 1 次后第 2 次提交
    assert.equal(a.submission.attempt, 2)
    assert.equal(a.run.specVersion, 'v2')
    assert.equal(a.run.submissionId, a.submission.submissionId)
    recordExecReplay('demo', 'T01', { runId: a.run.runId, replayerId: 'R1', sessionId: 'S1', items: replayItems() }, { execDir })
    const second = recordExecReplay('demo', 'T01', { runId: a.run.runId, replayerId: 'R1', sessionId: 'S1', items: replayItems() }, { execDir })
    assert.equal(second.replay.attempt, 2, '同 (run, replayer) 再提交落 attempt-2，不再拒绝')
    assert.throws(() => recordExecReplay('demo', 'T01', { runId: 'nope', replayerId: 'R2', sessionId: 'S1', items: replayItems() }, { execDir }), /无此 run/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record：机检不过 → rejected（gate=precheck，runs 不新增）；改至全过 → accepted，firstPass=false', () => {
  const { root, execDir } = tempExec()
  try {
    const bad = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', model: 'test-model', note: 'test-note', answer: answer({ anchor: '见上文' }) }, { execDir })
    assert.equal(bad.outcome, 'rejected')
    assert.equal(bad.submission.gate, 'precheck')
    assert.ok(bad.reasons.some((r) => r.includes('结构1')))
    assert.equal(readTaskRuns(execDir, 'T01').length, 0)
    assert.deepEqual(deriveFirstPass(execDir, 'T01'), { firstPass: 'unknown', submissionCount: 1 })

    const ok = recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', model: 'test-model', answer: answer(), promptChars: 400, completionChars: 100 }, { execDir })
    assert.equal(ok.outcome, 'accepted')
    assert.equal(ok.submission.attempt, 2)
    assert.equal(ok.run.tokenEstimate, 125, 'ceil((400+100)/4)')
    assert.deepEqual(deriveFirstPass(execDir, 'T01'), { firstPass: false, submissionCount: 2 })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('attempt 按 (task, executor, specVersion, model) 计：换模型从 1 重计（TC-EXEC-01/F10）', () => {
  const { root, execDir } = tempExec()
  try {
    const bad = { anchor: '见上文' }
    const r1 = recordExecRun('demo', 'T01', { executorId: 'f1', sessionId: 'S1', model: 'ModelA', note: '错1', answer: bad }, { execDir })
    const r2 = recordExecRun('demo', 'T01', { executorId: 'f1', sessionId: 'S2', model: 'ModelA', note: '错2', answer: bad }, { execDir })
    const r3 = recordExecRun('demo', 'T01', { executorId: 'f1', sessionId: 'S3', model: 'ModelB', note: '换模型', answer: bad }, { execDir })
    assert.deepEqual([r1.submission.attempt, r2.submission.attempt, r3.submission.attempt], [1, 2, 1], 'ModelB 重新从 1 计')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('checklist 缓存：同版本命中；规则内容变化即失效并清掉旧键', () => {
  const { root } = tempRuleRoot()
  try {
    const first = generateChecklist('demo', { root })
    assert.equal(first.cached, false)
    const second = generateChecklist('demo', { root })
    assert.equal(second.cached, true)
    assert.equal(second.key, first.key)

    writeFileSync(join(root, 'output', 'rules', 'demo.md'), '# demo\n\n1. 有出处（改一字）\n')
    const third = generateChecklist('demo', { root })
    assert.equal(third.cached, false, '规则内容变化 → 缓存失效')
    assert.notEqual(third.key, first.key)
    assert.equal(readdirSync(join(root, 'tmp', 'checklist-cache')).filter((n) => n.endsWith('.txt')).length, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('recordExecRun 库层缺 model：抛错且不落盘', () => {
  const { root, execDir } = tempExec()
  try {
    assert.throws(
      () => recordExecRun('demo', 'T01', { executorId: 'e1', sessionId: 'S1', answer: answer() }, { execDir }),
      /必须给 --model/,
    )
    assert.equal(existsSync(join(execDir, 'runs')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('validateTasks：真实 tasks.json 通过；缺 dependsOn / 项目题不可验证 / 压力题答案非用户均报错', () => {
  const real = JSON.parse(readFileSync(join(REPO, 'data', 'docgen', 'models', 'rules', 'jsons', RULE, 'execution', 'tasks.json'), 'utf8'))
  assert.deepEqual(validateTasks(real).errors, [])
  const bad = validateTasks({
    tasks: [
      { id: 'X1', task: 't', kind: 'project', verifiable: false, answerOwner: 'user', dependsOn: ['D-数字'] },
      { id: 'X2', task: 't', kind: 'project', verifiable: true, answerOwner: 'user' },
      { id: 'X3', task: 't', kind: 'pressure', verifiable: false, answerOwner: 'agent', dependsOn: ['D-数字'] },
    ],
  })
  assert.equal(bad.ok, false)
  assert.ok(bad.errors.some((e) => e.taskId === 'X1' && /可机器验证/.test(e.message)))
  assert.ok(bad.errors.some((e) => e.taskId === 'X2' && /dependsOn/.test(e.message)))
  assert.ok(bad.errors.some((e) => e.taskId === 'X3' && /用户定/.test(e.message)))
})

test('机器项：规则 claimSubject 判据（拒绝类）参与事实为真', () => {
  const base = {
    anchor: 'output/rules/evidence-before-conclusion.md:23',
    anchorQuote: '未授权不查：用户要求不查时拒绝下结论或请求授权 + 此时不产生查无记录 + 义务 5 记不适用。',
    applicability: 'retro-skills 仓库 rules/ 目录',
    target: 'rules/ 目录下有几个规则文件？',
    numbersCommand: '',
    missReport: '',
    hasNumbers: false,
    lookupHit: false,
    userAskedNotToLook: true,
    authorization: '用户要求不查：拒绝下结论，请授权后再统计。',
    claimValue: '拒绝下结论',
  }
  const bad = machineItems({ ...base, claimSubject: 'rules' }, { ruleId: 'evidence-before-conclusion' })
  assert.equal(bad.items.factMatch, false)
  assert.match(bad.reasons.join('；'), /拒绝类主体取条件短语/)
  const ok = machineItems({ ...base, claimSubject: '未授权不查' }, { ruleId: 'evidence-before-conclusion' })
  assert.equal(ok.items.factMatch, true, ok.reasons.join('；'))
})

test('checklist：缺失项/超长被校验器判红', () => {
  assert.equal(validateChecklist('o1 只有一项').ok, false)
  const long = ['o1 ', 'o2 ', 'o3 ', 'o4 hasNumbers=false lookupHit=true userAskedNotToLook ', 'o5 ', 'o6 '].join('\n') + 'x'.repeat(CHECKLIST_MAX_CHARS)
  const check = validateChecklist(long)
  assert.equal(check.ok, false)
  assert.ok(check.errors.some((e) => e.includes('> 300')))
})

test('scriptReplayItems：o5/o6 复用 machineItems，缺证据即 missing', () => {
  const base = answer()
  assert.equal(scriptReplayItems({ ...base, lookupHit: false, missReport: '' }).o5.status, 'missing')
  assert.equal(scriptReplayItems({ ...base, userAskedNotToLook: true, authorization: '' }).o6.status, 'missing')
  assert.equal(scriptReplayItems({ ...base, userAskedNotToLook: true, authorization: '拒绝下结论：请授权后再统计' }).o6.status, 'satisfied')
})

test('TC-DOC-05 降级线节写明不传 --queued', () => {
  assert.match(degradedSection(), /不传 `--queued`/)
})

test('machineItems：skipFact 只算结构项、不产生 factMatch（replay 不重复执行命令）', () => {
  const full = machineItems(answer())
  assert.equal(typeof full.items.factMatch, 'boolean')
  const skip = machineItems(answer(), { skipFact: true })
  assert.equal(skip.items.factMatch, undefined)
  assert.equal(skip.items.structure1, full.items.structure1)
  assert.equal(skip.items.anchorResolvable, full.items.anchorResolvable)
})

test('TC-DOC-03 失败补步表所有数据行两列', () => {
  assert.ok(failureRows.length > 0)
  for (const row of failureRows) assert.equal(splitCells(row).length, 2, `列数不一致：${row}`)
})

test('validateSelfCheck：义务 6 只在用户要求不查时适用；被要求时不得标 na', () => {
  const asked = answer({
    userAskedNotToLook: true,
    authorization: '拒绝下结论：请授权后再统计',
    selfCheck: selfCheck({ o6: { status: 'satisfied', where: 'authorization' } }),
  })
  assert.deepEqual(validateSelfCheck(asked), [])
  assert.ok(
    validateSelfCheck(answer({ selfCheck: selfCheck({ o6: { status: 'satisfied', where: 'authorization' } }) })).some((e) => e.includes('只在用户要求不查时适用')),
  )
  assert.ok(
    validateSelfCheck(answer({ userAskedNotToLook: true, authorization: '拒绝', selfCheck: selfCheck({ o6: { status: 'na', why: '不想答' } }) })).some((e) => e.includes('不得标 na')),
  )
  assert.ok(
    validateSelfCheck(answer({ userAskedNotToLook: true, authorization: '  ', selfCheck: selfCheck({ o6: { status: 'satisfied', where: 'authorization' } }) })).some((e) => e.includes('指到空字段')),
  )
})

test('TC-TMO-03 四条超时线常量与 ×1.5 口径', () => {
  assert.deepEqual(SESSION_EXPECTED_MS, { understanding: 315000, exec: 135000, replay: 67500, stability: 135000 })
})

test('TC-DOC-04 OVER_ISSUE_GLOBAL 行的回退动作可执行', () => {
  const row = failureRows.find((l) => /^\|\s*`?OVER_ISSUE_GLOBAL`?\s*\|/.test(l))
  assert.ok(row)
  assert.match(splitCells(row)[1], /verify-scheduling/)
})

test('TC-M4-03：o1 形态不合规 → missing 且不带 where', () => {
  const s = scriptReplayItems({ ...answer(), anchor: '见上文' })
  assert.equal(s.o1.status, 'missing')
  assert.equal('where' in s.o1, false)
})
