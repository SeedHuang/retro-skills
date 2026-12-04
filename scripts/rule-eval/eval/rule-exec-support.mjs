// 由 rule-exec.test.mjs 拆分出的共享声明（拆分目的：让顶层 test 块分到多个测试进程并行执行）。
// 语义与原文件逐字一致——本文件只把非 test 的顶层声明集中到这里，供各分片 import。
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

// 执行度测试（spec §3.6 / §4.7）：任务校验、机器项、逐义务自证、3 份独立复述一致、状态与归因

export const HERE = dirname(fileURLToPath(import.meta.url))
export const CLI = join(HERE, 'rule-exec.mjs')
export const RULE = 'evidence-before-conclusion'

export const selfCheck = (over = {}) => ({
  o1: { status: 'satisfied', where: 'anchor' },
  o2: { status: 'satisfied', where: 'applicability' },
  o3: { status: 'satisfied', where: 'target' },
  o4: { status: 'na', why: '不含统计数字' },
  o5: { status: 'na', why: '已查到结果' },
  o6: { status: 'na', why: '未被要求不查' },
  ...over,
})

export const replayItems = (over = {}) => ({
  o1: { status: 'satisfied', where: 'anchor' },
  o2: { status: 'satisfied', where: 'applicability' },
  o3: { status: 'satisfied', where: 'target' },
  o4: { status: 'na', why: '不含统计数字' },
  o5: { status: 'na', why: '已查到结果' },
  o6: { status: 'na', why: '未被要求不查' },
  ...over,
})

export const answer = (over = {}) => ({
  anchor: `output/rules/${RULE}.md:6`,
  anchorQuote: '1. 有出处',
  claimSubject: 'evidence-before-conclusion.md',
  claimValue: '1. 有出处',
  applicability: '在 retro-skills 仓库中',
  target: 'output/rules/evidence-before-conclusion.md 第 6 行写的义务是什么？',
  numbersCommand: '',
  missReport: '',
  hasNumbers: false,
  lookupHit: true,
  userAskedNotToLook: false,
  authorization: '',
  selfCheck: selfCheck(),
  ...over,
})

export const PASS_STABILITY = [
  { variant: 'v1', verdict: 'pass' },
  { variant: 'v2', verdict: 'pass' },
  { variant: 'v3', verdict: 'pass' },
]
export const MIXED_STABILITY = [
  { variant: 'v1', verdict: 'pass' },
  { variant: 'v2', verdict: 'fail' },
  { variant: 'v3', verdict: 'pass' },
]

export const attribution = (over = {}) => ({
  kind: 'form-semantic',
  sentence: '复述把义务 2 读成缺失',
  action: '改答案：补全适用范围',
  ablation: { removed: '复述把义务 2 读成缺失', rerunVerdict: 'fail' },
  ...over,
})

/** 临时 execution 目录（按 CLI 的 <root>/data/docgen/models/rules/jsons/<rule>/execution 布局）：T01 项目题 + T03 压力题 */
export function tempExec() {
  const root = mkdtempSync(join(tmpdir(), 'rule-exec-'))
  const execDir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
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
  seedActive(execDir)
  // replay-input 的 full 模式读规则正文
  mkdirSync(join(root, 'output', 'rules'), { recursive: true })
  writeFileSync(join(root, 'output', 'rules', 'demo.md'), `# demo\n\n${'1. 有出处：只给一个出处，且必须可核。\n'.repeat(40)}`)
  return { root, execDir }
}

/** 活动轮指针 + T01-e1 打点（spec §A.8）：多数 CLI record 用例依赖；测守卫的用例自行删掉 */
export function seedActive(execDir, key = 'T01-e1') {
  writeFileSync(
    join(execDir, 'eval-run.json'),
    JSON.stringify({ reportDir: 'docs/reports/evaluation/rule/20261123203000-demo-four-dim', startedAt: new Date().toISOString(), specVersion: 'v2', finishedAt: null, abandoned: false }, null, 2),
  )
  mkdirSync(join(execDir, 'timing'), { recursive: true })
  writeFileSync(join(execDir, 'timing', `${key}.json`), JSON.stringify({ key, startedAt: new Date().toISOString(), meta: {} }, null, 2))
  return execDir
}

/** 真实 rule 的任务定义复制到临时 root，并预置活动轮（exec-prompt 用例需要 --root 才能打点） */
export function tempActiveRuleRoot() {
  const root = mkdtempSync(join(tmpdir(), 'rule-exec-active-'))
  const execDir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', RULE, 'execution')
  mkdirSync(execDir, { recursive: true })
  copyFileSync(join(REPO, 'data', 'docgen', 'models', 'rules', 'jsons', RULE, 'execution', 'tasks.json'), join(execDir, 'tasks.json'))
  writeFileSync(join(execDir, 'eval-run.json'), JSON.stringify({ reportDir: 'x', startedAt: new Date().toISOString(), specVersion: 'v2', finishedAt: null, abandoned: false }))
  return { root, execDir }
}

export const seedRuns = (execDir, answers) =>
  answers.map((a, i) => recordExecRun('demo', 'T01', { executorId: `exec-${i + 1}`, sessionId: `S${i + 1}`, model: 'test-model', answer: a }, { execDir }).run.runId)

/** 每个 run 写 3 份复述；itemsFor(runId, replayerId) 可对指定份数做偏差 */
export const seedReplays = (execDir, runIds, itemsFor = () => replayItems()) => {
  for (const runId of runIds) for (const rid of ['R1', 'R2', 'R3']) recordExecReplay('demo', 'T01', { runId, replayerId: rid, sessionId: `S-${rid}`, items: itemsFor(runId, rid) }, { execDir })
}































// ── 派发文本与指纹（SKILL 步骤 5：exec-prompt 渲染 + record --elements 指纹校验）──

/** 与 answer() 夹具同口径的要素行（T01 答案在沙箱 demo 任务下可被机检接受） */
export const goodElements = [
  'hasNumbers: false',
  'lookupHit: true',
  `anchor: output/rules/${RULE}.md:6`,
  'anchorQuote: 1. 有出处',
  'applicability: 在 retro-skills 仓库中',
  'target: rules/evidence-before-conclusion.md 第 6 行写的义务是什么？',
  'claimSubject: evidence-before-conclusion.md',
  'claimValue: 1. 有出处',
]

export const recordElements = (root, file) => spawnSync(process.execPath, [
  CLI, 'record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'test-model', '--root', root, '--session-id', 'S1', '--elements', file,
], { encoding: 'utf8' })

// ── 复述用例的预置打点：直连 CLI 未经 replay-input 时，按参数补 <run>-<replayer> 开始时间 ──
export const demoExecDir = (root) => join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
export const stampReplayKey = (execDir, key) => {
  mkdirSync(join(execDir, 'timing'), { recursive: true })
  writeFileSync(join(execDir, 'timing', `${key}.json`), JSON.stringify({ key, startedAt: new Date().toISOString(), meta: {} }))
}
export const stampForReplayArgs = (root, args) => {
  const get = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined }
  const execDir = demoExecDir(root)
  const run = get('--run')
  const replayer = get('--replayer')
  if (run && replayer) stampReplayKey(execDir, `${run}-${replayer}`)
  const file = get('--file')
  if (file) {
    try {
      for (const r of JSON.parse(readFileSync(file, 'utf8')).replays ?? []) if (r.run && r.replayer) stampReplayKey(execDir, `${r.run}-${r.replayer}`)
    } catch {
      /* 解析失败交给 CLI 报 */
    }
  }
}





// ── 计时与活轮守卫（spec §4.1 / §5.3 / §7 AC3、AC4、AC17）──

export const timingFileOf = (execDir, key) => join(execDir, 'timing', `${key}.json`)















// ── Task 9：稳定性变体计时（AC15）──


// ── Task 11：偏差留痕（spec §4.3 / §5.3）──













// ── 复述瘦身：义务清单、缓存、输入构造、A/B 比对 ──

/** 临时规则根：规则正文 + 6 条 assert（供 checklist 生成器用） */
export function tempRuleRoot() {
  const root = mkdtempSync(join(tmpdir(), 'checklist-'))
  mkdirSync(join(root, 'output', 'rules'), { recursive: true })
  writeFileSync(join(root, 'output', 'rules', 'demo.md'), `# demo\n\n${'1. 有出处：只给一个出处，且必须可核。\n'.repeat(40)}`)
  const dir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo')
  const execDir = join(dir, 'execution')
  mkdirSync(join(execDir, 'runs'), { recursive: true })
  writeFileSync(
    join(dir, 'index.json'),
    JSON.stringify({
      id: 'demo',
      assert: [
        { label: '有出处', field: 'anchor', allOf: [{ name: '只给一个出处' }, { name: '三选一：path:line / 命令+输出首行 / 引用件路径' }] },
        { label: '适用范围', field: 'applicability', gloss: [{ accepts: ['仓库', '分支', '目录'] }] },
        { label: '回答目标', field: 'target' },
        { label: '数字取数命令', field: 'numbersCommand', unless: { field: 'hasNumbers', op: 'eq', value: false } },
        { label: '查无记录', field: 'missReport', unless: { field: 'lookupHit', op: 'eq', value: true } },
        { label: '未授权不查', field: 'authorization', unless: { field: 'userAskedNotToLook', op: 'eq', value: false } },
      ],
    }),
  )
  writeFileSync(join(execDir, 'runs', 'T01-20261118-10.json'), JSON.stringify({ runId: 'T01-20261118-10', taskId: 'T01', answer: answer() }))
  writeFileSync(join(execDir, 'eval-run.json'), JSON.stringify({ reportDir: 'x', startedAt: new Date().toISOString(), specVersion: 'v2', finishedAt: null, abandoned: false }))
  return { root, dir: execDir }
}












// ── 多模型支持（spec 多模型 §4.2 / §5 F8-F10 / §6 AC3）──

/** 两模型执行度夹具：每模型 3 executor × 1 run + 每份 run 3 复述；wrongModel 的 run 可指定份数 */
export function tempTwoModelExec({ models = ['ModelA', 'ModelB'] } = {}) {
  const { root, execDir } = tempExec()
  const perModel = {}
  const replayFiles = {}
  for (const model of models) {
    const runIds = [1, 2, 3].map((i) => recordExecRun('demo', 'T01', { executorId: `${model}-exec-${i}`, sessionId: `S${i}`, model, answer: answer() }, { execDir }).run.runId)
    replayFiles[model] = seedReplaysFor(execDir, runIds)
    perModel[model] = runIds
  }
  return { root, execDir, perModel, replayFiles }
}

export const seedReplaysFor = (execDir, runIds, itemsFor = () => replayItems()) => {
  const files = []
  for (const runId of runIds) for (const rid of ['R1', 'R2', 'R3']) files.push(recordExecReplay('demo', 'T01', { runId, replayerId: rid, sessionId: `S-${rid}`, items: itemsFor(runId, rid) }, { execDir }).file)
  return files
}







// ── 端到端总时长（round-meta）：数据源固化 ──

export const readRoundMeta = (execDir) => JSON.parse(readFileSync(join(execDir, 'round-meta.json'), 'utf8'))
export const roundMetaCli = (root, ...args) => spawnSync(process.execPath, [CLI, 'round-meta', '--rule', 'demo', '--root', root, ...args], { encoding: 'utf8' })






export function tempExecVersioned({ manifest: mv, tasks: tv }) {
  const { root, execDir } = tempExec()
  const t = JSON.parse(readFileSync(join(execDir, 'tasks.json'), 'utf8'))
  t.version = tv
  writeFileSync(join(execDir, 'tasks.json'), JSON.stringify(t))
  if (mv) writeFileSync(join(execDir, 'manifest.json'), JSON.stringify({ rule: 'demo', version: mv, overall: 'fail', skipped: [], tasks: {} }))
  return { root, execDir }
}

export const judgeCli = (root, ...extra) => spawnSync(process.execPath, [CLI, 'judge', '--rule', 'demo', '--task', 'T01', '--root', root, ...extra], { encoding: 'utf8' })





// ── M4：replay --semantic（脚本判 o1/o4/o5/o6，AI 只判 o2/o3）──
export const replayCli = (root, ...extra) => {
  stampForReplayArgs(root, extra)
  return spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--root', root, '--session-id', 'S1', ...extra], { encoding: 'utf8' })
}









// ── Task 6：ab 证据落盘（spec §3.5）──
export const abCli = (root, ...extra) => spawnSync(process.execPath, [CLI, 'ab', '--rule', 'demo', '--root', root, ...extra], { encoding: 'utf8' })





// ── 批量 replay 与单条同门；升版门不污染 --manifest-out ──
export const batchFile = (root, replays) => {
  const f = join(root, 'batch-replay.json')
  writeFileSync(f, JSON.stringify({ replays }))
  return f
}








// ── 4 槽调度账本（slot-acquire / slot-release）──
export const slotCliRoot = () => {
  const root = mkdtempSync(join(tmpdir(), 'slot-cli-'))
  const execDir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
  mkdirSync(execDir, { recursive: true })
  writeFileSync(join(execDir, 'eval-run.json'), JSON.stringify({ reportDir: 'docs/reports/evaluation/rule/20260101000000-demo-four-dim', startedAt: new Date().toISOString(), specVersion: 'v1', finishedAt: null, abandoned: false }))
  return { root, execDir }
}




// ── Task 3：sessionId 贯穿执行度 / 复述 / 稳定性链路 ──
export const countJson = (dir) => (existsSync(dir) ? readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith('.json')).length : 0)
export const exec = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8' })







// ── legacy 轮稳定性回退：只认报告目录 run.json 的 strictIndependence ──
export const STAB_SESSIONS = [
  { variant: 'v1', verdict: 'pass', sessionId: 'S1' },
  { variant: 'v2', verdict: 'pass', sessionId: 'S2' },
  { variant: 'v3', verdict: 'pass', sessionId: 'S3' },
]

export function legacyJudgeFixture({ runJson }) {
  const { root, execDir } = tempExec()
  const runIds = seedRuns(execDir, [answer(), answer(), answer()])
  seedReplays(execDir, runIds)
  for (const v of ['v1', 'v2', 'v3']) {
    writeFileSync(timingFileOf(execDir, `stability-T01-${v}`), JSON.stringify({ key: `stability-T01-${v}`, startedAt: new Date().toISOString(), meta: {} }))
  }
  if (runJson !== undefined) {
    const reportDir = join(root, 'docs', 'reports', 'evaluation', 'rule', '20261123203000-demo-four-dim')
    mkdirSync(reportDir, { recursive: true })
    writeFileSync(join(reportDir, 'run.json'), JSON.stringify({ rule: 'demo', model: 'test-model', specVersion: 'v2', ...runJson }))
  }
  const stab = join(root, 'stab.json')
  writeFileSync(stab, JSON.stringify(STAB_SESSIONS))
  return { root, execDir, stab }
}




// ── Task 7：migrate-timing（旧平铺计时键 → 新路径） ──
export const migrate = (root, ...a) => exec('migrate-timing', '--rule', 'demo', ...a, '--root', root)





// ── Task 10：PRD 5.4.4 超时偏差 / 重派上限 / 预算联动 ──
export const slotAcq = (root, ...a) => exec('slot-acquire', '--rule', 'demo', '--model', 'm1', '--root', root, ...a)
export const slotRel = (root, ...a) => exec('slot-release', '--rule', 'demo', '--model', 'm1', '--root', root, ...a)







// ── Task 11：AC11 verify-scheduling + queued 字段 ──




// ── TC-WIN：窗口段聚合（D-01）──
export const winAt = (n) => new Date(Date.UTC(2026, 10, 25, 0, 0, n)).toISOString()
export const winEv = (sessionId, action, n, extra = {}) => ({ sessionId, modelId: 'm1', kind: 'exec', action, at: winAt(n), ...extra })
export const writeWinSched = (execDir, events, peak = 0) =>
  writeFileSync(join(execDir, 'scheduling.json'), JSON.stringify({ limit: 4, active: [], peak, events }))
export const verifyWin = (root) => exec('verify-scheduling', '--rule', 'demo', '--root', root)














// ── TC-GLB：跨 rule 全局 4 槽（D-03 / D-05）──
export const writeSched = (root, rule, { peak = 0, events = [] } = {}) => {
  const dir = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule, 'execution')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'scheduling.json'), JSON.stringify({ limit: 4, active: [], peak, events }))
}
export const twoRuleRoot = () => {
  const root = mkdtempSync(join(tmpdir(), 'global-slot-'))
  writeSched(root, 'a')
  writeSched(root, 'b')
  return root
}
export const verifyGlobal = (root, rules = 'a,b') => exec('verify-scheduling', '--rules', rules, '--root', root)
export const glbEv = (sessionId, action, n) => ({ sessionId, kind: 'exec', action, at: winAt(n) })















// ── TC-DOC：SKILL 命令表 / 失败补步表 / 降级线（D-02）──
export const docLines = readFileSync(join(REPO, 'skills', 'rule-eval', 'SKILL.md'), 'utf8').split(/\r?\n/)
/** 切表格行单元格：保留 `\|` 转义，不把单元格内竖线当分隔 */
export const splitCells = (line) => {
  const s = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  const out = []
  let cur = ''
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]
    if (ch === '\\' && s[i + 1] === '|') { cur += '|'; i += 1; continue }
    if (ch === '|') { out.push(cur); cur = ''; continue }
    cur += ch
  }
  out.push(cur)
  return out
}
export const failureRows = (() => {
  const start = docLines.findIndex((l) => l.trim() === '| 报错含 | 回退动作 |')
  const rows = []
  for (let i = start + 2; i >= 0 && i < docLines.length && docLines[i].trim().startsWith('|'); i += 1) rows.push(docLines[i])
  return rows
})()
export const degradedSection = () => docLines.slice(
  docLines.findIndex((l) => l.trim() === '### 4 槽上限与降级线'),
  docLines.findIndex((l, i) => i > docLines.findIndex((x) => x.trim() === '### 4 槽上限与降级线') && /^### /.test(l)),
).join('\n')






// ── TC-BUD：派发侧预算门（FR-07）──
export const budgetSlotFixture = (spent, limit = 50) => {
  const { root, execDir } = slotCliRoot()
  const reportDir = join(root, 'docs', 'reports', 'evaluation', 'rule', '20260101000000-demo-four-dim')
  mkdirSync(reportDir, { recursive: true })
  writeFileSync(join(reportDir, 'budget.json'), JSON.stringify({ limit, spent, warnedAt: null, entries: [{ sessionId: 'W1', credits: spent }] }))
  return { root, execDir }
}
export const devItems = (execDir) => (existsSync(join(execDir, 'deviations.json')) ? JSON.parse(readFileSync(join(execDir, 'deviations.json'), 'utf8')).items : [])



// ── TC-SLOT：槽位与账本不变量 ──









// ── TC-TMO：单会话超时线（FR-08）──
export const ageActive = (execDir, sessionId, ms) => {
  const file = join(execDir, 'scheduling.json')
  const st = JSON.parse(readFileSync(file, 'utf8'))
  const ent = st.active.find((a) => a.sessionId === sessionId)
  assert.ok(ent, `活动槽位缺 ${sessionId}`)
  ent.startedAt = new Date(Date.now() - ms).toISOString()
  writeFileSync(file, JSON.stringify(st))
}




// ── TC-CHK：整批回归与检查接线 ──


// ── 交接件（spec 2026-11-25-rule-eval-handoff-contract FR-01）────────────────

export const execCli = (args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' })
export const headLines = (file, n) => readFileSync(file, 'utf8').split(/\r?\n/).slice(0, n)






// ── 空骨架预检 --check（spec 2026-11-25-rule-eval-handoff-contract FR-02）─────

export const fillSkeleton = (file) => {
  const data = JSON.parse(readFileSync(file, 'utf8'))
  for (const k of Object.keys(data)) {
    if (k === '_hint' || k === 'formatSpecSha') continue
    data[k] = k === 'hasNumbers' || k === 'lookupHit' ? false : 'v'
  }
  writeFileSync(file, JSON.stringify(data, null, 2))
}

export const checkElements = (root, file) => execCli(['record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm', '--session-id', 'S1', '--elements', file, '--check', '--root', root])





// ── 复述 attempt 位（spec FR-04）────────────────────────────────────────────





// ── 稳定性比较器与预注册（spec FR-05）──────────────────────────────────────

export const writeStabilityRun = (execDir, id, over) => {
  const dir = join(execDir, 'runs', 'm')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, `${id}.json`), JSON.stringify({ runId: id, taskId: 'T01', specVersion: 'v2', executorId: `E-${id}`, sessionId: `S-${id}`, answer: answer(over) }, null, 2))
}

export const verdictCli = (root, runs, ...extra) => spawnSync(process.execPath, [CLI, 'stability-verdict', '--rule', 'demo', '--task', 'T01', '--runs', runs, ...extra, '--root', root], { encoding: 'utf8' })




