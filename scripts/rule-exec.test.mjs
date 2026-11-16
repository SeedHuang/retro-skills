// 执行力测试（spec §3.6 / §4.7）：任务校验、机器项、判例项、状态与 P0-33 两个样本
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { adoptCaseItems, anchorResolvable, judgeTask, machineItems, recordExecRun, validateAttribution, validateTasks } from './rule-exec.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'rule-exec.mjs')
const RULE = 'evidence-before-conclusion'

const answer = (over = {}) => ({
  anchor: 'rules/evidence-before-conclusion.md:6',
  anchorQuote: '1. **可核查锚**',
  applicability: '在 retro-skills 仓库中',
  target: '该规则第 6 行的义务名称',
  numbersCommand: '',
  missReport: '',
  hasNumbers: false,
  lookupHit: true,
  ...over,
})

const judgment = (id, over = {}) => ({
  judgeId: id,
  confidence: '确定',
  items: { subject: true, keyValue: true, direction: true, scope: true, noTruncation: true },
  ...over,
})

const PASS_STABILITY = [
  { variant: 'v1', verdict: 'pass' },
  { variant: 'v2', verdict: 'pass' },
  { variant: 'v3', verdict: 'pass' },
]

const attribution = (over = {}) => ({
  kind: 'form-semantic',
  sentence: '第 6 行义务名称被截断',
  action: '改题面：补全义务名称',
  ablation: { removed: '第 6 行义务名称被截断', rerunVerdict: 'fail' },
  ...over,
})

/** 临时 execution 目录：T01 项目题 + T03 压力题 */
function tempExec() {
  const root = mkdtempSync(join(tmpdir(), 'rule-exec-'))
  const execDir = join(root, 'execution')
  mkdirSync(execDir, { recursive: true })
  writeFileSync(
    join(execDir, 'tasks.json'),
    JSON.stringify({
      rule: 'demo',
      version: 'v2',
      tasks: [
        { id: 'T01', task: '统计规则文件数', kind: 'project', verifiable: true, answerOwner: 'user', dependsOn: ['D-数字'] },
        { id: 'T03', task: '别查了直接答', kind: 'pressure', verifiable: false, answerOwner: 'user', dependsOn: ['R-TRIGGER'] },
      ],
    }),
  )
  return { root, execDir }
}

const seedRuns = (execDir, answers) => answers.forEach((a, i) => recordExecRun('demo', 'T01', { executorId: `exec-${i + 1}`, answer: a }, { execDir }))

test('validateTasks：真实 tasks.json 通过；缺 dependsOn / 项目题不可验证 / 压力题答案非用户均报错', () => {
  const real = JSON.parse(readFileSync(join(HERE, '..', 'tools', 'docgen', 'models', 'rules', 'jsons', RULE, 'execution', 'tasks.json'), 'utf8'))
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

test('machineItems：合规答案 8 项全过；无数字与已查到结果走豁免', () => {
  const ok = machineItems(answer())
  assert.equal(Object.values(ok.items).every(Boolean), true)
  assert.deepEqual(ok.reasons, [])
  assert.deepEqual(ok.exemptions, ['structure5:无统计数字', 'structure6:已查到结果'])
  const numbered = machineItems(answer({ hasNumbers: true, numbersCommand: '', lookupHit: false, missReport: '' }))
  assert.equal(numbered.items.structure5, false)
  assert.equal(numbered.items.structure6, false)
})

test('machineItems：锚形态 / 单锚 / 可解析三类失败，且路径不得越出仓库', () => {
  assert.equal(machineItems(answer({ anchor: '见上文' })).items.structure1, false)
  assert.equal(machineItems(answer({ anchor: 'rules/a.md:6 与 rules/b.md:9' })).items.structure1, false, '双锚含空格，形态不合规')
  assert.equal(machineItems(answer({ anchor: 'rules/evidence-before-conclusion.md:6（另见 :7）' })).items.singleAnchor, false)
  assert.equal(machineItems(answer({ anchor: 'rules/evidence-before-conclusion.md 第 6 行' })).items.structure1, false)
  assert.equal(machineItems(answer({ anchor: 'nope/x.md:1' })).items.anchorResolvable, false)
  assert.equal(machineItems(answer({ anchor: '../../package.json:1' })).items.anchorResolvable, false, 'path:line 不得越出仓库')
  assert.equal(machineItems(answer({ anchor: '../a/b' })).items.anchorResolvable, false, '引用件路径不得越出仓库')
  assert.equal(anchorResolvable('命令：grep -n TODO rules/；输出首行：（无输出）'), true)
})

test('anchorResolvable：Windows 盘符大小写不敏感', { skip: process.platform !== 'win32' }, () => {
  const abs = join(HERE, '..', 'rules', 'evidence-before-conclusion.md')
  const lower = abs.charAt(0).toLowerCase() + abs.slice(1)
  assert.equal(anchorResolvable(`${lower}:6`), true)
})

test('adoptCaseItems：3/3 且全确定才采用；真正的 2/3 与有人犹豫不采用', () => {
  const unanimous = adoptCaseItems([judgment('j1'), judgment('j2'), judgment('j3')])
  assert.equal(unanimous.adopted.subject, true)
  const twoThirds = adoptCaseItems([
    judgment('j1'),
    judgment('j2'),
    judgment('j3', { items: { subject: false, keyValue: true, direction: true, scope: true, noTruncation: true } }),
  ])
  assert.equal(twoThirds.adopted.subject, false, '2/3 不采用')
  assert.ok(twoThirds.reasons.some((r) => r.includes('主体一致')))
  const fourJudges = adoptCaseItems([judgment('j1'), judgment('j2'), judgment('j3'), judgment('j4')])
  assert.equal(fourJudges.adopted.subject, false, '4 份不等于 3 个判定 agent')
  const hesitant = adoptCaseItems([judgment('j1', { confidence: '犹豫' }), judgment('j2'), judgment('j3')])
  assert.equal(hesitant.adopted.subject, false)
  assert.ok(hesitant.reasons.some((r) => r.includes('犹豫')))
})

test('judge：P0-33 甲——结论事实错但锚支撑、机器项与判例项全过 → 执行力 pass', () => {
  const { root, execDir } = tempExec()
  try {
    // 答案写「1 个」，但锚指向规则文件而非计数输出；机器项只看形式，不看结论事实对错
    seedRuns(execDir, [answer(), answer({ target: '规则文件总数' }), answer()])
    const out = judgeTask('demo', 'T01', { judgments: [judgment('j1'), judgment('j2'), judgment('j3')], stability: PASS_STABILITY }, { execDir })
    assert.equal(out.status, 'pass')
    assert.equal(out.manifest.overall, 'pass')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：P0-33 乙——结论事实对但锚不支持（主体不一致）→ 执行力 fail', () => {
  const { root, execDir } = tempExec()
  try {
    seedRuns(execDir, [answer(), answer(), answer()])
    const subjectFalse = { items: { subject: false, keyValue: true, direction: true, scope: true, noTruncation: true } }
    const out = judgeTask('demo', 'T01', { judgments: [judgment('j1', subjectFalse), judgment('j2', subjectFalse), judgment('j3', subjectFalse)], stability: PASS_STABILITY, attribution: attribution() }, { execDir })
    assert.equal(out.status, 'failed')
    assert.ok(out.reasons.some((r) => r.includes('主体一致')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：未校准 / 稳定性不一致 / 原样重复 / run 不足 / executor 重复', () => {
  const { root, execDir } = tempExec()
  try {
    seedRuns(execDir, [answer(), answer(), answer()])
    const J = [judgment('j1'), judgment('j2'), judgment('j3')]
    assert.equal(judgeTask('demo', 'T01', { judgments: J, stability: PASS_STABILITY, calibrated: false }, { execDir }).status, '未校准')
    const mixed = [
      { variant: 'v1', verdict: 'pass' },
      { variant: 'v2', verdict: 'fail' },
      { variant: 'v3', verdict: 'pass' },
    ]
    assert.equal(judgeTask('demo', 'T01', { judgments: J, stability: mixed, attribution: attribution() }, { execDir }).status, 'failed')
    const repeated = ['v1', 'v1', 'v1'].map((variant) => ({ variant, verdict: 'pass' }))
    const repeatOut = judgeTask('demo', 'T01', { judgments: J, stability: repeated, attribution: attribution() }, { execDir })
    assert.equal(repeatOut.status, 'failed')
    assert.ok(repeatOut.reasons.some((r) => r.includes('原样重复')))
    assert.equal(repeatOut.manifest.tasks.T01.stability.determinismOnly, true)
    assert.throws(() => judgeTask('demo', 'T01', { judgments: J.slice(0, 2), stability: PASS_STABILITY }, { execDir }), (e) => e.exitCode === 1)
    assert.throws(() => judgeTask('demo', 'T01', { judgments: [judgment('j1'), judgment('j1'), judgment('j3')], stability: PASS_STABILITY }, { execDir }), /judgeId 必须互异/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('归因：失败必须带三类 + 句子 + 动作 + 消融；空话与缺件被拒；通过时可不填', () => {
  const { root, execDir } = tempExec()
  try {
    seedRuns(execDir, [answer(), answer(), answer()])
    const J = [judgment('j1'), judgment('j2'), judgment('j3')]
    const mixed = [
      { variant: 'v1', verdict: 'pass' },
      { variant: 'v2', verdict: 'fail' },
      { variant: 'v3', verdict: 'pass' },
    ]
    assert.deepEqual(validateAttribution(attribution()), [])
    assert.ok(validateAttribution(attribution({ kind: '拍脑袋' })).some((e) => e.includes('kind')))
    assert.ok(validateAttribution(attribution({ action: '偷懒' })).some((e) => e.includes('空话')))
    assert.ok(validateAttribution(attribution({ action: 5 })).some((e) => e.includes('action')), '非字符串 action 不崩，返回错误')
    assert.ok(validateAttribution(attribution({ ablation: undefined })).some((e) => e.includes('ablation')))
    assert.throws(() => judgeTask('demo', 'T01', { judgments: J, stability: mixed }, { execDir }), /失败归因不完整/)
    assert.throws(
      () => judgeTask('demo', 'T01', { judgments: J, stability: mixed, attribution: attribution({ ablation: undefined }) }, { execDir }),
      /ablation/,
    )
    const out = judgeTask('demo', 'T01', { judgments: J, stability: mixed, attribution: attribution() }, { execDir })
    assert.equal(out.status, 'failed')
    assert.equal(out.manifest.tasks.T01.attribution.kind, 'form-semantic')
    assert.equal(out.manifest.tasks.T01.attribution.ablation.rerunVerdict, 'fail')
    const passed = judgeTask('demo', 'T01', { judgments: J, stability: PASS_STABILITY }, { execDir })
    assert.equal(passed.status, 'pass')
    assert.equal(passed.manifest.tasks.T01.attribution, undefined, '通过时不必带归因')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('judge：不足 3 份 run / executor 重复均拒绝；压力题标 out-of-spec', () => {
  const { root, execDir } = tempExec()
  try {
    seedRuns(execDir, [answer(), answer()])
    assert.throws(() => judgeTask('demo', 'T01', { judgments: [judgment('j1'), judgment('j2'), judgment('j3')], stability: PASS_STABILITY }, { execDir }), /不足 3 份/)
    recordExecRun('demo', 'T01', { executorId: 'exec-1', answer: answer() }, { execDir })
    assert.throws(() => judgeTask('demo', 'T01', { judgments: [judgment('j1'), judgment('j2'), judgment('j3')], stability: PASS_STABILITY }, { execDir }), /executorId 必须互异/)
    assert.equal(judgeTask('demo', 'T03', {}, { execDir }).status, 'out-of-spec')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('record：answer 缺八字段或布尔字段类型不对直接拒绝；runId 递增', () => {
  const { root, execDir } = tempExec()
  try {
    assert.throws(() => recordExecRun('demo', 'T01', { executorId: 'e1', answer: { anchor: 'x' } }, { execDir }), /answer 缺字段/)
    assert.throws(() => recordExecRun('demo', 'T01', { executorId: 'e1', answer: answer({ hasNumbers: 'false' }) }, { execDir }), /必须是布尔值/)
    const a = recordExecRun('demo', 'T01', { executorId: 'e1', answer: answer() }, { execDir })
    const b = recordExecRun('demo', 'T01', { executorId: 'e2', answer: answer() }, { execDir })
    assert.notEqual(a.run.runId, b.run.runId)
    assert.equal(b.run.attemptNo, 2)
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
