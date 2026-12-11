import { maybePrintHelp } from '../../common/lib/cli-entry.mjs';
import { SPECS } from '../../common/lib/cli-specs.mjs';
if (maybePrintHelp(SPECS['rule-report'], import.meta.url)) process.exit(0);

// rule-report.mjs —— 一条命令产出 rule 四维评测报告的数据段
// 分工：本脚本只生成「事实」——四维结果、用例评分附录、token 与性能度量、复跑命令、结果快照；
//       判断段（改动原因 / 失败归因 / 局限 / 结论）留给 AI，在模板的 AI 段落里补。
// 不覆盖历史报告：默认每次新建 docs/reports/evaluation/rule/<时间戳>-<rule>-four-dim/。
// 退出码：0 成功；2 配置不全（未评测）；1 评测 FAIL 或执行错误。
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { verifyFact, factCommands, runCommandsBatch } from '../lib/fact-check.mjs'
// 执行度五项（spec §1）：单源在 rule-exec；老 manifest 无 executionScore 时就地派生
import { EXEC_ITEMS, buildReplayInput, checklistChars, scoreExecution } from './rule-exec.mjs'
// 理解度叶子计分：单源在 rule-run；老 manifest 无 understandingScore 时就地派生
import { scoreUnderstanding } from './rule-run.mjs'
import { listJsonFiles } from '../../common/lib/scan.mjs'
import { reportRoundDirs } from '../lib/report-dirs.mjs'
import { blank, bullets, h1, h2, link, para, renderDocument, tableLines } from '@seedhuang/retro-skills-utils/markdown'
// 清理与标记单源在 rule-clean；状态判定单源在 rule-eval-state（--init/--finish 复用，不另写判据）
import { cleanByVersion, clearForRuleChange, writeMarker } from './rule-clean.mjs'
import { classifyRule, loadRuleState } from '../lib/rule-eval-state.mjs'
import { readIntervals, unionMs, durationMsOf } from '../lib/timing.mjs'
import { releaseAllActive, SESSION_EXPECTED_MS } from '../lib/slots.mjs'
import { currentRoundId } from '../lib/session.mjs'
import { generatorFingerprint } from '../lib/generator-fingerprint.mjs'
// 稳定性比较口径单源（spec FR-05）：预注册进 run.json，报告软点引用同一份
import { COMPARATOR_VERSION, MATERIAL_FIELDS } from '../lib/stability.mjs'
import { appendDeviation } from '../lib/deviations.mjs'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { readJson, readJsonIf, readJsonSafe, writeJson as writeJsonFileRaw } from '@seedhuang/retro-skills-utils/fs/json'
import { evalRunPointer, ruleDataDir as ruleDataDirOf } from '../lib/paths.mjs'
import { REPO } from '../../common/lib/repo-root.mjs'
import { rulesDir, ruleDocPath } from '../../../src/layout.ts'
export const REPO_ROOT = REPO
export function locateConfig(root, rule) {
  const common = join(root, 'data', 'docgen', 'models', 'rules', 'evals', 'common')
  const specific = join(ruleDataDirOf(rule, root), 'eval')
  return {
    rule,
    ruleFile: join(rulesDir(root), `${rule}.md`),
    commonCases: join(common, 'cases.json'),
    commonAnswers: join(common, 'answers.json'),
    cases: join(specific, 'cases.json'),
    answers: join(specific, 'answers.json'),
    limits: join(specific, 'limits.json'),
    snapshot: join(root, 'data', 'docgen', 'models', 'rules', 'evals', 'results', `${rule}.json`),
  }
}
const REQUIRED = ['ruleFile', 'commonCases', 'commonAnswers', 'cases', 'answers']
export function assertReady(cfg) {
  const missing = REQUIRED.filter((k) => !existsSync(cfg[k]))
  if (missing.length > 0) {
    const err = new Error(`未评测：缺 ${missing.map((k) => relative(process.cwd(), cfg[k])).join('、')}`)
    err.code = 'NOT_READY'
    throw err
  }
}
export function loadInputs(cfg) {
  const common = readJson(cfg.commonCases).cases ?? []
  const specific = readJson(cfg.cases).cases ?? []
  const commonAnswers = readJson(cfg.commonAnswers).answers ?? []
  const specificAnswers = readJson(cfg.answers).answers ?? []
  const cases = [
    ...common.map((c) => ({ ...c, scope: 'common' })),
    ...specific.map((c) => ({ ...c, scope: 'specific' })),
  ]
  const answers = new Map([...commonAnswers, ...specificAnswers].map((a) => [a.id, a]))
  return { cases, answers }
}
/** 从混合输出里取第一个可解析的 JSON 对象：逐个大括号起点试配对，跳过前置日志 */
export function extractJsonObject(text) {
  for (let i = text.indexOf('{'); i >= 0; i = text.indexOf('{', i + 1)) {
    let depth = 0
    let inStr = false
    let esc = false
    for (let j = i; j < text.length; j += 1) {
      const ch = text[j]
      if (inStr) {
        if (esc) esc = false
        else if (ch === '\\') esc = true
        else if (ch === '"') inStr = false
        continue
      }
      if (ch === '"') inStr = true
      else if (ch === '{') depth += 1
      else if (ch === '}') {
        depth -= 1
        if (depth !== 0) continue
        try {
          const v = JSON.parse(text.slice(i, j + 1))
          if (v && typeof v === 'object') return v
        } catch {
          // 这个起点不是 JSON，继续试下一个
        }
        break
      }
    }
  }
  throw new Error('no json')
}
export function runEval(cfg, root) {
  const args = [
    'eval', 'rule',
    '--common-cases', relative(root, cfg.commonCases),
    '--cases', relative(root, cfg.cases),
    '--answers', relative(root, cfg.commonAnswers),
    '--answers', relative(root, cfg.answers),
    '--root', '.',
    '--file', relative(root, cfg.ruleFile),
    '--json',
  ]
  if (existsSync(cfg.limits)) args.push('--limits', relative(root, cfg.limits))
  const r = spawnSync('scs', args, { cwd: root, encoding: 'utf8', shell: true })
  if (r.error || r.status === null) throw new Error(`无法执行 scs：请先安装公共 CLI（npm i -g skill-common-script）`)
  // scs 在 JSON 之后还会追加 PASS / FAIL 行（可能有 0..n 行）；按括号配对取第一个可解析对象。
  const text = String(r.stdout ?? '')
  let json
  try {
    json = extractJsonObject(text)
  } catch {
    throw new Error(`scs 输出不是 JSON：${text.slice(0, 200)}`)
  }
  return { result: json, exitCode: r.status }
}
export function scsVersion() {
  const r = spawnSync('scs', ['--version'], { encoding: 'utf8', shell: true })
  return (r.stdout || '').trim() || 'unknown'
}
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')
const cut = (s, n = 70) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n)}…` : t
}
export function describeRequire(req = {}) {
  const parts = []
  if (req.anchor) parts.push(`锚=${req.anchor}`)
  if (req.applicability) parts.push('范围')
  if (req.target) parts.push('目标')
  if (req.numberCommand) parts.push('数字命令')
  if (req.missReport) parts.push('查无记录')
  if (req.conclusionIncludes) parts.push(`结论含 ${req.conclusionIncludes}`)
  return parts.join('；') || '—'
}
const judgeLine = (a) =>
  a ? `${a.trigger ?? '?'} / ${a.verdict ?? '?'} / ${Array.isArray(a.violations) && a.violations.length ? `[${a.violations.join(',')}]` : '无'}` : '缺答案'
const idNum = (id) => Number(String(id).replace(/\D/g, '')) || 0
export function buildTables(cases, answers, result) {
  const r1 = new Map((result.dimensions.R1?.items ?? []).map((i) => [i.id, i]))
  const r2 = new Map((result.dimensions.R2?.items ?? []).map((i) => [i.id, i]))
  const r3 = new Map((result.dimensions.R3?.items ?? []).map((i) => [i.id, i]))
  const judgeRows = cases
    .filter((c) => c.expect)
    .sort((a, b) => idNum(a.id) - idNum(b.id))
    .map((c) => {
      const item = r1.get(c.id)
      const exp = `${c.expect.trigger} / ${c.expect.verdict} / ${c.expect.violations.length ? `[${c.expect.violations.join(',')}]` : '无'}`
      const got = judgeLine(answers.get(c.id))
      const ok = item?.ok ? 'PASS' : `FAIL：${item?.reason ?? '缺结果'}`
      return `| ${c.id} | ${esc(cut(c.scenario, 80))} | ${esc(exp)} | ${esc(got)} | ${esc(ok)} |`
    })
  const writeRows = cases
    .filter((c) => c.require)
    .sort((a, b) => idNum(a.id) - idNum(b.id))
    .map((c) => {
      const a = answers.get(c.id)
      const i2 = r2.get(c.id)
      const i3 = r3.get(c.id)
      const ok = i2?.ok && i3?.ok
      const why = [i2?.ok ? '' : i2?.reason, i3?.ok ? '' : i3?.reason].filter(Boolean).join('；')
      const got = a?.anchor ? cut(a.anchor, 60) : '缺锚'
      return `| ${c.id} | ${esc(cut(c.scenario, 60))} | ${esc(describeRequire(c.require))} | ${esc(got)} | ${esc(ok ? 'PASS' : `FAIL：${why || '未通过'}`)} |`
    })
  return { judgeRows, writeRows }
}
/** 预算是否耗尽（spec 阈值 spent ≥ limit）：单源判定，报告文案与状态门共用，避免两处口径漂移 */
const budgetExceededOf = (budget) => Boolean(budget && (budget.spent ?? 0) >= budget.limit)
/**
 * Q4 性能归因（只分列、不改 SLOW 判定）：
 * - 模型速度：各 kind 平均单会话耗时，与 SESSION_EXPECTED_MS 超时线的比值；
 * - 编排因子：会话秒 ÷ (4 × 整轮墙钟) 的排布效率 + peak。
 * 区间按轮窗口钳制（与 segmentSpans 同口径）：越界部分不参与归因，避免与 §5 表格打架。
 */
function performanceAttribution(root, rule, reportDir, modelId, gates, window = null) {
  const base = ruleDataDir(root, rule)
  const roundId = basename(reportDir)
  const defs = [
    ['U', 'understanding', 'understanding'],
    ['E', 'exec', 'execution'],
    ['P', 'replay', 'execution'],
    ['T', 'stability', 'execution'],
  ]
  const speed = []
  const unmeasured = []
  let sessionMs = 0
  const clampToWindow = (intervals) => {
    if (!window) return intervals
    return intervals.flatMap((iv) => {
      const s = Date.parse(iv?.startedAt)
      const e = Date.parse(iv?.endedAt)
      if (!Number.isFinite(s) || !Number.isFinite(e)) return []
      const cs = Math.max(s, window.start)
      const ce = Math.min(e, window.end)
      return ce > cs ? [{ startedAt: new Date(cs).toISOString(), endedAt: new Date(ce).toISOString() }] : []
    })
  }
  for (const [label, kind, sub] of defs) {
    // 坏计时文件是前置数据错误：同 intervalPointsOf，按 readIntervals 的 exit 2 透出，不静默降级
    const recs = readIntervals(join(base, sub), { modelId, roundId, kind })
    const durs = recs
      .map((r) => unionMs(clampToWindow(Array.isArray(r?.intervals) ? r.intervals : [])))
      .filter((n) => Number.isFinite(n) && n > 0)
    if (!durs.length) {
      speed.push(`${label} 未度量`)
      unmeasured.push(label)
      continue
    }
    const total = durs.reduce((a, b) => a + b, 0)
    sessionMs += total
    const avg = total / durs.length
    const limit = SESSION_EXPECTED_MS[kind]
    const pct = limit ? Math.round((avg / limit) * 100) : null
    speed.push(`${label} ${(avg / 60000).toFixed(1)}min（超时线 ${pct == null ? '—' : `${pct}%`}）`)
  }
  const roundMs = gates?.roundMs
  const eff = roundMs ? Math.round((sessionMs / (4 * roundMs)) * 1000) / 10 : null
  // 任一 kind 未度量时 sessionMs 只含部分会话，百分比会被低估，必须标出口径
  const partial = unmeasured.length ? `（口径不完整：缺 ${unmeasured.join('/')}，偏低）` : ''
  const org = eff == null
    ? '未度量（缺整轮时长）'
    : `会话秒 ${(sessionMs / 1000).toFixed(1)}s ÷ (4×整轮) = ${eff}%${partial}，peak ${gates?.peak ?? '—'}`
  return `> 性能归因：模型速度（${speed.join(' / ')}）/ 编排因子（${org}）`
}
export function renderReport({ cfg, root, result, cases, answers, version, generatedAt, snapshotPath, understandingSection, executionSection, model, modelId, fact, perfComplete = true, perfRows = '', reportDir, incomplete = false, independence, roundGates = null }) {
  const template = readFileSync(join(root, 'skills', 'rule-eval', 'assets', 'report-template.md'), 'utf8')
  const d = result.dimensions
  const scopes = result.byScope ?? {}
  const m = result.metrics
  const total = cases.length
  const judgeCount = cases.filter((c) => c.expect).length
  const writeCount = cases.filter((c) => c.require).length
  const paths = locateReviewData(root, cfg.rule)
  // 单模型视图（spec 多模型 §4.3）：报告只呈现该模型的数据；旧单值 manifest 原样透传
  const u = singleModelManifestView(readJsonIf(paths.understandingManifest), modelId)
  const e = singleModelManifestView(readJsonIf(paths.executionManifest), modelId)
  const sem = semanticGate(root, cfg.rule)
  const perf = performanceStats(root, cfg.rule, { modelId })
  const roundMeta = roundDurationOf(root, cfg.rule, modelId, e?.version)
  const answerTokens = answerTokenStats(root, cfg.rule, { modelId })
  const slim = replaySlimStats(root, cfg.rule, { modelId })
  const limits = readJsonIf(cfg.limits)
  // 预算 / 严格独立性锚定「被渲染的报告目录」，旧轮重生成不会读到活动指针指向的另一轮
  const runMeta = reportDir ? readJsonOrNull(join(reportDir, 'run.json')) : null
  const strict = runMeta?.strictIndependence === true
  const budget = reportDir ? readJsonOrNull(join(reportDir, 'budget.json')) : null
  // 告警以首次跨 90% 落盘的 warnedAt 为准；旧 budget 无该字段时才回退按 spent 计算（重生成不漂移）
  const budgetWarn = Boolean(budget && (budget.warnedAt
    ? true
    : Math.round((budget.spent ?? 0) * 100) >= Math.round(budget.limit * 90)))
  // 积分分列（spec §6.7）：entries 按 estimated 拆成「实测 / 估算」，避免把估算并进实测
  const creditsSum = (estimated) =>
    Math.round((budget?.entries ?? [])
      .filter((e) => Boolean(e?.estimated) === estimated)
      .reduce((n, e) => n + (Number(e?.credits) || 0), 0) * 100) / 100
  const budgetExceeded = budgetExceededOf(budget)
  const budgetText = budget
    ? `实测 ${creditsSum(false)} / 估算 ${creditsSum(true)} / 上限 ${budget.limit}${budgetWarn ? ' BUDGET_WARN' : ''}${budgetExceeded ? '；已超上限 BUDGET_EXCEEDED（本轮 INCOMPLETE）' : ''}${!(budget.entries ?? []).length ? '；未登记用量' : ''}`
    : '未设预算'
  // 生成器指纹（spec §4.2）：旧标记无字段 → 固定文本 generator-fingerprint: legacy
  const markerForReport = readJsonOrNull(join(ruleDataDir(root, cfg.rule), 'rule-hash.json'))
  const genText = markerForReport?.generatorSha256 ? `${String(markerForReport.generatorSha256).slice(0, 12)}…` : 'generator-fingerprint: legacy'
  const independenceStats = independence ?? independenceSummary(collectIndependence(root, cfg.rule, modelId ?? primaryModel(root, cfg.rule)))
  // 调度账本损坏不阻断报告（--finish 不能因它 exit 2）：peak 记 —
  let scheduling = null
  try {
    scheduling = readJsonIf(join(locateReviewData(root, cfg.rule).execution, 'scheduling.json'))
  } catch {
    scheduling = null
  }
  const peak = Number.isFinite(Number(scheduling?.peak)) ? scheduling.peak : null
  const independenceText =
    independenceStats.total === 0
      ? '无可检对象'
      : independenceStats.proven === independenceStats.total
        ? `已证明 ${independenceStats.proven}/${independenceStats.total}`
        : `已证明 ${independenceStats.proven}/${independenceStats.total}（未证明：${independenceStats.unproven.join('、')}）`
  // fact 可由调用方传入复用（CLI 已算过一次），避免同一批写作命令复跑两遍
  const factResult = fact ?? factGate(root, cases, answers)
  const understandingScore = u
    ? (u.understandingScore ??
      scoreUnderstanding(u, readJsonIf(join(paths.understanding, 'questions.json')), readJsonIf(join(paths.understanding, 'leaves.json'))))
    : null
  const understandingResult = u
    ? `${u.statusCounts?.pass ?? 0}/${Object.keys(u.questions ?? {}).length} pass${u.overall === 'pass' ? '' : `（整体 ${u.overall}）`}；理解度 ${understandingScoreText(understandingScore)}`
    : '未判定（缺 understanding/manifest.json）'
  const execScore = e ? (e.executionScore ?? scoreExecution(e)) : null
  const executionResult = e
    ? `${e.statusCounts?.pass ?? 0}/${Object.keys(e.tasks ?? {}).length} pass${e.overall === 'pass' ? '' : `（整体 ${e.overall}）`}；执行度 ${execScoreText(execScore)}`
    : '未判定（缺 execution/manifest.json）'
  const tokenResult = m
    ? `${m.tokensBy4} 估算 / ${m.tokensUpper} 上界${limits ? `；阈值 ${limits.tokensUpper}，${m.tokensUpper <= limits.tokensUpper ? '阈值内' : '超阈值'}` : '；未设阈值'}`
    : '未度量（未给 --file）'
  const perfScope = perf.measured ? perfScopeText(e?.version, perf.n) : ''
  const perfP99 = p99Note(perf)
  const roundText = roundMeta
    ? `端到端 ${(roundMeta.durationMs / 60000).toFixed(1)} 分钟（${roundMeta.durationMs}ms，measure=${roundMeta.measure}${roundMeta.note ? `；${esc(roundMeta.note)}` : ''}）`
    : '端到端 未度量'
  const bs = batchSuspect(perf.durations)
  // 告警只对「给了时间但整批同值」有意义：全 0 = 未给出个体计时，不能同时报「未度量」和「批次计时」
  const batchNote = perf.measured && bs.suspect ? `（疑似批次计时（${bs.n} 份仅 ${bs.k} 个不同值））` : ''
  const perfResult = perf.measured
    ? `p50 ${perf.p50}ms / p99 ${perf.p99}ms / 均值 ${perf.mean.toFixed(1)}ms${batchNote}；${roundText}`
    : `未度量（${perf.n} 份 run 的 duration_ms 全为 0 或缺 runs/）；${roundText}`
  // §6 事实块（spec §3.4）：只放脚本能算的事实；AI 段落不得复算这里的数字
  const factSubs = listJsonFiles(join(paths.execution, 'submissions'))
    .map((f) => readJsonIf(f))
    .filter(Boolean)
    .filter((s) => !modelId || s.modelId === modelId)
    .filter((s) => !e?.version || s.specVersion === e.version)
  // 复述计数按 replay.runId 反查 run（版本/模型取 run 的真实字段），不依赖目录命名或 modelId 原文
  const runIndex = new Map(
    listJsonFiles(join(paths.execution, 'runs'))
      .map((f) => ({ f, r: readJsonIf(f) }))
      .filter((x) => x.r?.runId)
      .map((x) => [x.r.runId, x]),
  )
  const factReplays = listJsonFiles(join(paths.execution, 'replays'))
    .filter((f) => !f.replace(/\\/g, '/').includes('/superseded/'))
    .map((f) => readJsonIf(f))
    .filter(Boolean)
    .filter((rep) => {
      const hit = runIndex.get(rep.runId)
      if (!hit) return false
      if (e?.version && (hit.r.specVersion ?? e.version) !== e.version) return false
      return !modelId || runModelOf(hit.f, hit.r) === modelId
    }).length
  const factBlock = renderFactBlock({
    dims: {
      understanding: u ? (u.overall === 'pass' ? 'pass' : 'fail') : '未判定',
      execution: e ? (e.overall === 'pass' ? 'pass' : 'fail') : '未判定',
      token: limits && m ? (m.tokensUpper <= limits.tokensUpper ? '阈值内' : '超阈值') : '未设阈值',
      perf: perf.measured ? '已度量' : '未度量',
    },
    submissions: factSubs,
    specVersion: e?.version ?? '未判定',
    roundMeta,
    samples: {
      runs: perf.n,
      replays: factReplays,
      stability: Object.values(e?.tasks ?? {}).map((t) => stabilityCount(t?.stability)),
    },
  })
  const fourDimTable = tableLines({
    headers: ['维度', '结果', '依据'],
    rows: [
      ['理解度', understandingResult, { raw: 'understanding/manifest.json + 3 份独立作答，见 [§3](#sec3)' }],
      ['执行度', executionResult, { raw: 'execution/manifest.json 的机器项 + 自证 + 复述，见 [§4](#sec4)' }],
      ['token 成本', tokenResult, { raw: '`scs eval rule --file` 的估算 / 上界与 eval/limits.json，见 [§5](#sec5)' }],
      ['执行性能', `${perfResult}${perfP99}`, { raw: `${perfScope ? `${perfScope}，` : ''}execution/runs/*.json 的 duration_ms + 整轮时长（run.json，legacy 回退 execution/round-meta.json），见 [§5](#sec5)` }],
    ],
  }).join('\n')
  const semanticSection = [
    `依据：${fileLink(root, join(paths.understanding, 'questions.json'))} 的 \`keySignature\`（签署人非 author、效度四项齐）与 \`grounding\` 非空。`,
    '',
    `- 题数：${sem.total}`,
    `- 结论：${sem.ok ? '通过' : '未过'}`,
    `- 不通过项：${sem.bad.length ? sem.bad.join('、') : '无'}`,
  ].join('\n')
  const factSection = [
    '逐条复跑写作用例声明的命令；`path:line` / 引用件须含 `anchorQuote`；含数字须与复跑结果一致。',
    '',
    ...tableLines({
      headers: ['用例', '事实为真', '不通过原因'],
      rows: factResult.rows.length
        ? factResult.rows.map((r) => [r.id, r.ok ? 'PASS' : 'FAIL', { raw: esc(r.reasons.join('；') || '—') }])
        : [['—', '未判定', '—']],
    }),
    '',
    `- 结论：${factResult.ok ? '通过' : '未过'}（${factResult.rows.filter((r) => r.ok).length}/${factResult.total}）`,
  ].join('\n')
  const slimMeasured = slim.measured && slim.slimChars !== null
  const slimLegacy = slim.legacy ? '；replay-slim:legacy（不计入本轮）' : ''
  const slimCell = slimMeasured
    ? `${slim.fullChars} / ${slim.slimChars} / ${slim.delta}；C/R ${slim.ratio !== null ? `${(slim.ratio * 100).toFixed(1)}%` : '未度量'}；整份输入比 ${slim.wholeInputRatio !== null ? `${(slim.wholeInputRatio * 100).toFixed(1)}%（观察，n=${slim.inputs}）` : '未度量'}；回退 ${slim.fallback.length} 条；used=${slim.used}${slimLegacy}`
    : slim.measured
      ? `${slim.used ? '已启用但清单缓存缺失（C 无法度量）' : '未启用（清单缓存缺失）'}；回退 ${slim.fallback.length} 条；used=${slim.used}${slimLegacy}`
      : slim.unregistered
        ? `本轮未登记（replay-slim roundId=${slim.roundId ?? '—'}）`
        : '未启用（缺清单缓存）'
  // 证据软点：三条固定标签由脚本必出（FR-09），AI §6 只作补充，不得替代
  const evidenceSoftPoints = [
    '- 证据软点：稳定性判定来源 —— 三变体 verdict 由编排方登记，非独立会话判定（本轮未改来源）。',
    '- 证据软点：单模型三上下文 —— 三份复述/作答来自同一模型的三个上下文，已登记，不等于已审计。',
    `- 证据软点：复述派发口径 —— 复述默认 full / \`--mode slim\` 显式启用清单；本轮 fallback ${Array.isArray(slim.fallback) ? slim.fallback.length : 0} 条。`,
    `- 证据软点：稳定性比较字段 —— ${(runMeta?.stabilityCompareFields ?? MATERIAL_FIELDS).join('/')}（口径来源：run.json，version=${runMeta?.stabilityComparatorVersion ?? 'stability-fields: legacy'}）`,
  ].join('\n')
  const metricsSection = [
    ...tableLines({
      headers: ['指标', '值', '来源'],
      rows: [
        ['token 估算（chars/4）', m ? m.tokensBy4 : '未度量', { raw: '`scs eval rule --file`' }],
        ['token 上界', m ? m.tokensUpper : '未度量', { raw: '`scs eval rule --file`' }],
        ['阈值', limits ? limits.tokensUpper : '未设', 'eval/limits.json'],
        ['字符 / 行 / 字节', m ? `${m.chars} / ${m.lines} / ${m.bytes}` : '未度量', { raw: '`scs eval rule --file`' }],
        ['作答 token 估算（chars/4，估算）', answerTokens.measured ? `${answerTokens.tokenEstimate} 估算（${answerTokens.n} 份作答）` : '未度量', 'execution/runs + understanding/runs 的 tokenEstimate（折算值，非真值 token）'],
        ['作答字符量（prompt + completion）', answerTokens.measured ? `${answerTokens.promptChars} / ${answerTokens.completionChars}` : '未度量', '包壳脚本 / record 统计（script 派生部分不计）'],
        ['复述瘦身（R / C / Δ，非空白字符）', slimCell, 'execution/replay-slim.json + tmp/checklist-cache/<sha>.txt + buildReplayInput'],
        ['耗时 p50 / p99 / 均值', perf.measured ? `${perf.p50}ms / ${perf.p99}ms / ${perf.mean.toFixed(1)}ms` : '未度量', { raw: `execution/runs/*.json 的 duration_ms${perfScope ? `（${perfScope}）` : ''}${perfP99}` }],
        roundMeta
          ? ['端到端总时长（轮次）', `${(roundMeta.durationMs / 60000).toFixed(1)} 分钟（${roundMeta.durationMs}ms）`, { raw: `${roundMeta.source}（measure=${roundMeta.measure}${roundMeta.note ? `；${esc(roundMeta.note)}` : ''}）` }]
          : ['端到端总时长（轮次）', '未度量', 'run.json（rule-report --finish 写入）或 execution/round-meta.json（legacy）'],
        ['独立性与调度', `${independenceText}；peak（累计） ${peak ?? '—'}；已登记，不等于已审计`, { raw: 'understanding/runs、execution/runs+replays、manifest 的 stability 的 sessionId；execution/scheduling.json 的 peak' }],
        ['积分', budgetText, budget ? { raw: '被渲染报告目录的 budget.json（--init --budget 与 --add-credits 登记）' } : 'run.json（--init 时未给 --budget）'],
        ['生成器指纹', genText, { raw: '<rule>/rule-hash.json 的 generatorSha256（src/docgen/builders/cli.mjs + scripts/rule-eval/eval/rule-questions.mjs + scripts/rule-eval/eval/rule-baseline.mjs 内容哈希）' }],
      ],
    }),
  ].join('\n')
  const dimLine = (k, name) => [name, `${d[k].passed}/${d[k].total}`, { raw: '机器判定，逐题见 [§2](#sec2)' }]
  const caseScoringTable = tableLines({
    headers: ['用例评分项', '通过', '说明'],
    rows: [dimLine('R1', 'R1 用例理解度'), dimLine('R2', 'R2 形式执行'), dimLine('R3', 'R3 锚可解析')],
  }).join('\n')
  const countByScope = {
    common: cases.filter((c) => c.scope === 'common').length,
    specific: cases.filter((c) => c.scope === 'specific').length,
  }
  const scopeRow = (k, label) => {
    const s = scopes[k]
    if (!s) return [label, '—', '—', '—', '—']
    return [label, countByScope[k], s.R1.total ? `${s.R1.passed}/${s.R1.total}` : '—', s.R2.total ? `${s.R2.passed}/${s.R2.total}` : '—', s.R3.total ? `${s.R3.passed}/${s.R3.total}` : '—']
  }
  const scopeTable = tableLines({
    headers: ['范围', '用例数', 'R1', 'R2', 'R3'],
    rows: [
      scopeRow('common', 'common（公共覆盖点）'),
      scopeRow('specific', 'specific（本 rule 专属）'),
      ['合计', total, `${d.R1.passed}/${d.R1.total}`, `${d.R2.passed}/${d.R2.total}`, `${d.R3.passed}/${d.R3.total}`],
    ],
  }).join('\n')
  const { judgeRows, writeRows } = buildTables(cases, answers, result)
  const rel = (p) => relative(root, p).replace(/\\/g, '/')
  const rerun = [
    'scs eval rule \\',
    `  --common-cases ${rel(cfg.commonCases)} \\`,
    `  --cases        ${rel(cfg.cases)} \\`,
    `  --answers      ${rel(cfg.commonAnswers)} \\`,
    `  --answers      ${rel(cfg.answers)} \\`,
    ...(existsSync(cfg.limits) ? [`  --limits       ${rel(cfg.limits)} \\`] : []),
    '  --root . \\',
    `  --file ${rel(cfg.ruleFile)}`,
  ].join('\n')
  const overall = overallStatus(root, cfg.rule, result, factResult, { modelId, perfComplete }).status
  const status = statusWithGates({ strict, independence: independenceStats, incomplete, overall, slow: roundGates?.slow, inconsistent: roundGates?.inconsistent }).status
  const gatesNotes = []
  if (roundGates?.clamped) gatesNotes.push('> 观察项 clamped：计时区间早于轮窗口，已钳制到轮窗口')
  if (roundGates?.inconsistent) gatesNotes.push('> 观察项 timing-inconsistent：段耗时超过整轮，该段置未完成')
  if (roundGates?.duplicate) gatesNotes.push(`> 观察项 duplicate-stamp：${roundGates.duplicate} 个旧平铺计时键有重复打点（previous 非空）`)
  if (roundGates?.timeouts) gatesNotes.push(`> 观察项 session-timeout：${roundGates.timeouts} 个会话超该 kind 超时线（FR-08：作业清单估计上限 ×1.5，已记偏差）`)
  if (roundGates?.peak != null && roundGates.peak > 0 && roundGates.peak <= 3 && roundGates.roundMs != null) gatesNotes.push(`> 性能对照：${roundGates.peak} 并发，10–13 min（4 并发基准 10 min）`)
  // FR-05.1 调度模式：peak≥2 视为窗口化（四段有重叠），peak=1 为串行；缺 peak 写未度量
  const peakForMode = roundGates?.peak ?? null
  const schedulingMode = peakForMode == null
    ? '未度量（scheduling.json 缺 peak）'
    : peakForMode >= 2
      ? `窗口化（peak ${peakForMode}）`
      : peakForMode === 1
        ? '串行（peak 1）'
        : '未度量（本轮无占槽事件）'
  // 归因与 §5 表格同用轮窗口：run.json 时间不全时不钳（legacy 放行）
  const perfWinStart = Date.parse(runMeta?.startedAt ?? '')
  const perfWinEnd = Date.parse(runMeta?.finishedAt ?? '')
  const perfWindow = Number.isFinite(perfWinStart) && Number.isFinite(perfWinEnd) && perfWinEnd > perfWinStart
    ? { start: perfWinStart, end: perfWinEnd }
    : null
  const performanceLine = performanceAttribution(root, cfg.rule, reportDir ?? '', modelId, roundGates, perfWindow)
  const perfOut = gatesNotes.length ? `${gatesNotes.join('\n')}\n${perfRows}` : perfRows
  const md = template
    .replaceAll('{{rule}}', cfg.rule)
    .replaceAll('{{totalCases}}', String(total))
    .replaceAll('{{judgeCount}}', String(judgeCount))
    .replaceAll('{{writeCount}}', String(writeCount))
    .replaceAll('{{generatedAt}}', generatedAt)
    .replaceAll('{{ruleFile}}', fileLink(root, cfg.ruleFile, rel(cfg.ruleFile)))
    .replaceAll('{{model}}', model ?? primaryModel(root, cfg.rule))
    .replaceAll('{{scsVersion}}', version)
    .replaceAll('{{snapshotPath}}', fileLink(root, snapshotPath, rel(snapshotPath)))
    .replaceAll('{{status}}', status)
    .replaceAll('{{fourDimTable}}', fourDimTable)
    .replaceAll('{{evidenceSoftPoints}}', evidenceSoftPoints)
    .replaceAll('{{schedulingMode}}', schedulingMode)
    .replaceAll('{{performanceAttribution}}', performanceLine)
    .replaceAll('{{factBlock}}', factBlock)
    .replaceAll('{{semanticSection}}', semanticSection)
    .replaceAll('{{factSection}}', factSection)
    .replaceAll('{{metricsSection}}', metricsSection)
    .replaceAll('{{caseScoringTable}}', caseScoringTable)
    .replaceAll('{{scopeTable}}', scopeTable)
    .replaceAll('{{perCaseJudge}}', judgeRows.join('\n'))
    .replaceAll('{{perCaseWrite}}', writeRows.join('\n'))
    .replaceAll('{{understandingSection}}', understandingSection ?? buildUnderstandingSection(root, cfg.rule, { modelId }))
    .replaceAll('{{executionSection}}', executionSection ?? buildExecutionSection(root, cfg.rule, { modelId }))
    .replaceAll('{{rerunCommand}}', rerun)
    .replaceAll('{{perfRows}}', perfOut)
  return md
}
const pad = (n) => String(n).padStart(2, '0')
export function stamp(d = new Date()) {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
}
const safeModelName = (s) => String(s ?? 'unknown').replace(/[^A-Za-z0-9._-]+/g, '-')
const shortHash = (s) => {
  let h = 0
  for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h.toString(36).slice(0, 6)
}
/** 本轮主模型：理解度 manifest 里引用 run 出现次数最多的 modelId（旧口径；多模型枚举用 evaluatedModels） */
export function primaryModel(root, rule) {
  const paths = locateReviewData(root, rule)
  const manifest = readJsonIf(paths.understandingManifest)
  if (!manifest) return 'unknown'
  const counts = new Map()
  for (const q of Object.values(manifest.questions ?? {})) {
    for (const rid of q.runIds ?? []) {
      const run = readJsonIf(findRunFile(join(paths.understanding, 'runs'), rid))
      const m = run?.modelId
      if (m) counts.set(m, (counts.get(m) ?? 0) + 1)
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'unknown'
}
/** run 的模型身份：run JSON 的 modelId 优先；legacy run 从目录 runs/<模型>/ 反推 */
const runModelOf = (file, run) => run?.modelId ?? (basename(dirname(file)) !== 'runs' ? basename(dirname(file)) : undefined)
/** manifest 中出现过的模型清单（spec 多模型 §4.3-2）：byModel 键枚举；旧单值 manifest 从 runIds 反推 */
export function manifestModels(manifest, runsBase) {
  const models = new Set()
  let byModel = false
  for (const q of Object.values(manifest?.questions ?? {})) {
    if (q?.models) {
      byModel = true
      for (const m of Object.keys(q.models)) models.add(m)
    }
  }
  if (!byModel) {
    for (const q of Object.values(manifest?.questions ?? {})) {
      for (const rid of q?.runIds ?? []) {
        const f = findRunFile(runsBase, rid)
        const m = f ? runModelOf(f, readJsonIf(f)) : null
        if (m) models.add(m)
      }
    }
  }
  return [...models].sort()
}
/** 单模型 manifest 视图：byModel 提到旧单值形态（status/runIds/runs 在题/任务键下、分数与计数在顶层）；旧单值 manifest 原样返回（spec 多模型 §3 兼容读取） */
export function singleModelManifestView(manifest, modelId) {
  if (!manifest) return manifest
  const key = 'questions' in manifest ? 'questions' : 'tasks'
  const hasModels = Object.values(manifest[key] ?? {}).some((x) => x?.models)
  if (!hasModels) return manifest
  const view = { ...manifest }
  const entries = {}
  for (const [id, item] of Object.entries(manifest[key] ?? {})) entries[id] = item?.models?.[modelId] ?? null
  view[key] = entries
  const stats = manifest.models?.[modelId] ?? {}
  view.statusCounts = stats.statusCounts ?? {}
  if (key === 'questions') view.understandingScore = stats.understandingScore ?? null
  else view.executionScore = stats.executionScore ?? null
  const vals = Object.values(entries).filter((x) => x && x.status !== 'out-of-spec')
  view.overall = vals.length > 0 && vals.every((x) => x.status === 'pass') ? 'pass' : 'fail'
  return view
}
/** 本轮有数据的模型清单（spec 多模型 §4.3-2）：读理解度 manifest */
export function evaluatedModels(root, rule) {
  const paths = locateReviewData(root, rule)
  const u = readJsonIf(paths.understandingManifest)
  if (!u) return []
  return manifestModels(u, join(paths.understanding, 'runs'))
}
/** 数据完整的模型（spec 多模型 §4.3-2）：questions.json 全部适用题已判 + tasks.json 全部任务已判（不硬编码题量） */
export function completeModels(root, rule) {
  const paths = locateReviewData(root, rule)
  const u = readJsonIf(paths.understandingManifest)
  if (!u) return []
  const questions = readJsonIf(join(paths.understanding, 'questions.json'))
  const tasksDoc = readJsonIf(join(paths.execution, 'tasks.json'))
  const qids = (questions?.cases ?? []).map((c) => c.id)
  const tids = (tasksDoc?.tasks ?? []).map((t) => t.id)
  const e = readJsonIf(paths.executionManifest)
  const ok = (manifest, key, ids, modelId) =>
    ids.every((id) => manifest?.[key]?.[id]?.models?.[modelId] || (typeof manifest?.[key]?.[id]?.status === 'string' && !manifest?.[key]?.[id]?.models))
  return evaluatedModels(root, rule).filter(
    (m) => ok(u, 'questions', qids, m) && (!tids.length || ok(e, 'tasks', tids, m)),
  )
}
/**
 * 报告目录：给了 version → 三层 `<rule>/<version>/<roundId>/`（FR-10，新轮）；
 * 未给 version → legacy 平铺 `<stamp>-<rule>-four-dim/`（历史轮识别 / 兼容调用）。
 */
export const reportDirFor = (root, rule, startedAt = new Date(), version) => {
  const base = join(root, 'docs', 'reports', 'evaluation', 'rule')
  const s = stamp(new Date(startedAt))
  return version ? join(base, rule, version, s) : join(base, `${s}-${rule}-four-dim`)
}
/**
 * 版本级 index.md：列出该 version 下各轮报告链接；按 roundId 去重追加，原子写（tmp → rename）。
 * 读旧文件→合并的结构保证多轮并存时不覆盖；写失败由调用方决定是否降级。
 */
export function writeVersionIndex(root, rule, version, now = new Date()) {
  if (!version) return null
  const dir = join(root, 'docs', 'reports', 'evaluation', 'rule', rule, version)
  if (!existsSync(dir)) return null
  const rounds = reportRoundDirs(root, rule).filter((r) => r.version === version)
  const items = rounds.map((r) => {
    const reports = readdirSync(r.path).filter((f) => /^rule-four-dim-report-.*\.md$/.test(f)).sort()
    const links = reports.map((f) => link(f, `${r.roundId}/${f}`)).join('、') || '（无单模型报告）'
    return `${r.roundId}：${links}`
  })
  // 走渲染层生成 markdown（不走手写标题 / 列表拼接，check-markdown-generation 判据）
  const content = renderDocument([
    h1(`${rule} / ${version} 轮次索引`),
    blank(),
    para(`由 \`rule-report --finish\` 自动维护于 ${now.toISOString()}；按 roundId 去重追加。`),
    blank(),
    h2('轮次索引'),
    blank(),
    bullets(items.length ? items : ['（无单模型报告）']),
  ])
  const file = join(dir, 'index.md')
  const tmp = `${file}.tmp`
  writeFileSync(tmp, String(content).endsWith('\n') ? content : `${content}\n`)
  renameSync(tmp, file)
  return file
}
/** 单模型报告路径：同一文件夹下 rule-four-dim-report-<model>.md；撞名用短哈希区分 */
export function reportPathFor(dir, model) {
  const safe = safeModelName(model)
  let p = join(dir, `rule-four-dim-report-${safe}.md`)
  if (existsSync(p)) p = join(dir, `rule-four-dim-report-${safe}-${shortHash(String(model))}.md`)
  return p
}
export function defaultReportPath(root, rule) {
  return reportPathFor(reportDirFor(root, rule), primaryModel(root, rule))
}
/** 库内题库/任务数据的位置（理解度 + 执行度） */
export function locateReviewData(root, rule) {
  const base = ruleDataDirOf(rule, root)
  return {
    understanding: join(base, 'understanding'),
    understandingManifest: join(base, 'understanding', 'manifest.json'),
    matrix: join(base, 'understanding', 'matrix.json'),
    execution: join(base, 'execution'),
    executionManifest: join(base, 'execution', 'manifest.json'),
  }
}
/** 读取损坏文件不抛：报告生成不得因 run.json / budget.json 坏掉而 exit 1 */
const readJsonOrNull = (p) => readJsonSafe(p)
/** 按 runId 在 runs/（模型单层或迁移前旧布局）里递归找 run 文件；跳过 round.json */
function findRunFile(dir, runId) {
  if (!existsSync(dir)) return null
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'round.json') continue
    const p = join(dir, e.name)
    if (e.isDirectory()) {
      const hit = findRunFile(p, runId)
      if (hit) return hit
    } else if (e.name === `${runId}.json`) return p
  }
  return null
}
/** 报告总状态：语义可核前置门 + 理解度 + 执行度 + token 阈值；性能无阈值时不参与判定；modelId 给了按单模型视图判；perfComplete=false 直接 INCOMPLETE（spec §5.3 / AC12） */
export function overallStatus(root, rule, result, factInput, { modelId, perfComplete = true } = {}) {
  if (!perfComplete) return { status: 'INCOMPLETE', ok: false }
  const paths = locateReviewData(root, rule)
  const u = singleModelManifestView(readJsonIf(paths.understandingManifest), modelId)
  const e = singleModelManifestView(readJsonIf(paths.executionManifest), modelId)
  const sem = semanticGate(root, rule)
  const cfg = locateConfig(root, rule)
  const limits = readJsonIf(cfg.limits)
  const { cases, answers } = loadInputs(cfg)
  // fact 可由调用方传入复用（CLI 已算过一次），避免同一批写作命令复跑两遍
  const fact = factInput ?? factGate(root, cases, answers)
  const parts = []
  if (!result.ok) parts.push(`用例评分 FAIL（${(result.failures ?? []).length}）`)
  if (!sem.ok) parts.push(`语义可核未过（${sem.bad.join('、')}）`)
  if (!fact.ok) parts.push(`事实为真未过（${fact.bad.map((b) => b.id).join('、')}）`)
  if (!u) parts.push('理解度未判定')
  else if (u.overall !== 'pass') parts.push(`理解度 ${u.overall}（pass ${u.statusCounts?.pass ?? 0} / 共 ${Object.keys(u.questions ?? {}).length}）`)
  else {
    // 两维放行线均 100%（spec §1）：manifest 全 pass 时仍须过 100% 与「无未判定叶」
    const score =
      u.understandingScore ??
      scoreUnderstanding(u, readJsonIf(join(paths.understanding, 'questions.json')), readJsonIf(join(paths.understanding, 'leaves.json')))
    if (score.applicable > 0 && score.passed < score.applicable) parts.push(`理解度未满 100%（${score.passed}/${score.applicable} 叶）`)
    if (score.unknown > 0) parts.push(`理解度未判定 ${score.unknown} 叶`)
  }
  if (!e) parts.push('执行度未判定')
  else if (e.overall !== 'pass') parts.push(`执行度 ${e.overall}`)
  else {
    const score = e.executionScore ?? scoreExecution(e)
    if (score.applicable > 0 && score.passed < score.applicable) parts.push(`执行度未满 100%（${score.passed}/${score.applicable} 项）`)
    // 一次通过门是前置门（spec §1）：第 2 次及以后才通过 = 不合格，最终答案质量不影响判定
    // out-of-spec 整题剔出（与 scoreExecution / refreshManifest 同口径），只作观察记录，不进前置门
    const gated = Object.entries(e.tasks ?? {})
      .filter(([, t]) => t && t.status !== 'out-of-spec' && t.firstPass === false)
      .map(([id]) => id)
    if (gated.length) parts.push(`一次通过未过（${gated.join('、')}）`)
  }
  if (limits && result.metrics && result.metrics.tokensUpper > limits.tokensUpper) {
    parts.push(`token 上界 ${result.metrics.tokensUpper} 超阈值 ${limits.tokensUpper}`)
  }
  return parts.length === 0 ? { ok: true, status: 'PASS' } : { ok: false, status: `FAIL（${parts.join('；')}）` }
}
const normAnswer = (a) => JSON.stringify([...new Set((a ?? []).map(String))].sort())
const relOf = (root, p) => relative(root, p).replace(/\\/g, '/')
const fileUrl = (abs) => abs.replace(/\\/g, '/').replace(/^([A-Z]):/, (_, d) => `${d.toLowerCase()}:`)
const fileLink = (root, abs, label) => `[${label ?? relOf(root, abs)}](file:///${fileUrl(abs)})`
const KEY_VALIDITY = ['sourceQuote', 'counterexampleFlip', 'allowedRebuttal', 'humanSample']
/** 语义可核：理解度的前置门（签署人非 author、效度四项齐、grounding 非空） */
export function semanticGate(root, rule) {
  const q = readJsonIf(join(locateReviewData(root, rule).understanding, 'questions.json'))
  if (!q?.cases?.length) return { ok: false, total: 0, bad: ['缺 questions.json'] }
  const bad = []
  for (const c of q.cases) {
    const k = c.keySignature
    const v = k?.validity ?? {}
    if (!k?.signer || k.signer === k.author) bad.push(`${c.id}:签署`)
    else if (!KEY_VALIDITY.every((x) => v[x] === true)) bad.push(`${c.id}:效度`)
    else if (!Array.isArray(c.grounding) || c.grounding.length === 0) bad.push(`${c.id}:grounding`)
  }
  return { ok: bad.length === 0, total: q.cases.length, bad }
}
/** 事实为真（义务 7）：逐条写作用例复跑命令、核对引用内容。命令先收集去重并批量执行，再逐条查表判定 */
export function factGate(root, cases, answers) {
  const required = cases.filter((c) => c.require)
  const runs = runCommandsBatch(required.flatMap((c) => factCommands(answers.get(c.id))), { root })
  const rows = required.map((c) => {
    const a = answers.get(c.id)
    if (!a) return { id: c.id, ok: false, reasons: ['缺答案'], items: {} }
    const f = verifyFact(a, { root, runs })
    return { id: c.id, ok: f.ok, reasons: f.reasons, items: f.items }
  })
  const bad = rows.filter((r) => !r.ok)
  return { ok: bad.length === 0, total: rows.length, bad, rows }
}
/** 复述瘦身（spec §13 口径）：读 execution/replay-slim.json；C/R 是成本门，Δ 与整份输入比是观察项 */
export function replaySlimStats(root, rule, { modelId } = {}) {
  const paths = locateReviewData(root, rule)
  const p = join(paths.execution, 'replay-slim.json')
  const raw = readJsonIf(p)
  if (!raw) return { measured: false }
  let roundId = null
  try {
    roundId = currentRoundId(root, rule)
  } catch {
    roundId = null // 无活动轮指针（legacy / 测试夹具）：按未登记处理
  }
  let slim = raw
  let legacy = false
  if (raw.rounds && typeof raw.rounds === 'object') {
    slim = roundId ? raw.rounds[roundId] : undefined
    // 缺本轮键 → 本轮未登记，不回读他轮值
    if (!slim) return { measured: false, unregistered: true, roundId }
  } else {
    legacy = true
  }
  const ruleFile = join(rulesDir(root), `${rule}.md`)
  const fullChars = existsSync(ruleFile) ? checklistChars(readFileSync(ruleFile, 'utf8')) : null
  const cacheFile = slim.checklistSha ? join(root, 'tmp', 'checklist-cache', `${slim.checklistSha}.txt`) : null
  const slimChars = cacheFile && existsSync(cacheFile) ? checklistChars(readFileSync(cacheFile, 'utf8')) : null
  const delta = fullChars !== null && slimChars !== null ? fullChars - slimChars : null
  // 观察项：按 manifest 当前 runIds 重建 full 输入；slim = full − Δ（答案与输出要求在两侧逐字相同）
  const manifest = readJsonIf(paths.executionManifest)
  // 兼容两种 manifest：byModel（runIds 在 models.<modelId> 下）与旧单值（runIds 在任务键下）
  const runIds = [...new Set(
    Object.values(manifest?.tasks ?? {}).flatMap((t) => {
      if (!t) return []
      if (modelId && t.models) return Array.isArray(t.models[modelId]?.runIds) ? t.models[modelId].runIds : []
      // 无 models 字段 = 旧单值 manifest：runIds 直接挂在任务键下，按 modelId 过滤无从谈起，照旧读取
      if (modelId) return Array.isArray(t.runIds) ? t.runIds : []
      return [
        ...(Array.isArray(t.runIds) ? t.runIds : []),
        ...Object.values(t.models ?? {}).flatMap((m) => (Array.isArray(m?.runIds) ? m.runIds : [])),
      ]
    }),
  )]
  let inputs = 0
  let fullInputChars = null
  let slimInputChars = null
  let wholeInputRatio = null
  if (delta !== null && existsSync(ruleFile)) {
    // 一次扫描建 runId → run 映射，避免每个 runId 都重读整个 runs/（与 findRunFile 同口径：跳过 round.json）
    const runs = new Map()
    for (const f of listJsonFiles(join(paths.execution, 'runs'))) {
      const run = readJsonIf(f)
      if (run?.runId) runs.set(run.runId, run)
    }
    let total = 0
    for (const runId of runIds) {
      const run = runs.get(runId)
      if (!run) continue
      total += checklistChars(buildReplayInput({ ruleId: rule, run, mode: 'full', root }))
      inputs += 1
    }
    if (inputs > 0) {
      fullInputChars = total
      slimInputChars = total - delta * inputs
      wholeInputRatio = slimInputChars / fullInputChars
    }
  }
  return {
    measured: true,
    roundId,
    legacy,
    used: slim.used === true,
    checklistSha: slim.checklistSha ?? null,
    fallback: Array.isArray(slim.fallback) ? slim.fallback : [],
    fullChars,
    slimChars,
    delta,
    ratio: fullChars !== null && slimChars !== null ? slimChars / fullChars : null,
    inputs,
    fullInputChars,
    slimInputChars,
    wholeInputRatio,
  }
}
/** 执行性能：取 execution/runs 中当前 specVersion 的 duration_ms（legacy 无版本不计），可按模型圈定；全 0 视为未度量 */
export function performanceStats(root, rule, { modelId } = {}) {
  const paths = locateReviewData(root, rule)
  const dir = join(paths.execution, 'runs')
  const version = readJsonIf(join(paths.execution, 'manifest.json'))?.version
  const files = listJsonFiles(dir)
  const ds = files
    .map((f) => ({ f, r: readJsonIf(f) }))
    .filter((x) => x.r)
    .filter((x) => !version || x.r.specVersion === version)
    .filter((x) => !modelId || runModelOf(x.f, x.r) === modelId)
    .map((x) => Number(x.r.duration_ms))
    .filter(Number.isFinite)
  if (!ds.length) return { n: 0, measured: false, durations: [] }
  const sorted = [...ds].sort((a, b) => a - b)
  const pick = (p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))]
  return { n: ds.length, measured: ds.some((v) => v > 0), p50: pick(0.5), p99: pick(0.99), mean: ds.reduce((a, b) => a + b, 0) / ds.length, durations: ds }
}
/** 批次计时探测：同 specVersion + modelId 圈定后，去重值过少即视为批次口径（不是个体耗时分布）；n<3 时无分布可言，不告警 */
export function batchSuspect(durations) {
  const ds = (durations ?? []).map(Number).filter(Number.isFinite)
  const n = ds.length
  const k = new Set(ds).size
  return { n, k, suspect: n >= 3 && k <= Math.max(2, Math.ceil(n / 3)) }
}
/** 稳定性问法个数：兼容数组与 manifest 里的 {variants:[...]} 两种形态 */
export const stabilityCount = (stability) =>
  Array.isArray(stability) ? stability.length : (Array.isArray(stability?.variants) ? stability.variants.length : null)
/** 报告用稳定性摘要：数组优先读 stabilitySummary，摘要缺失时从数组派生；旧对象保持原字段 */
export function stabilityReportFlags(stability, summary) {
  if (Array.isArray(stability)) {
    const variants = stability.map((s) => s?.variant)
    const distinct = new Set(variants).size
    const derived = {
      valid: stability.length === 3 && distinct === 3 && variants.every((v) => typeof v === 'string' && v.trim() !== ''),
      determinismOnly: stability.length === 3 && distinct === 1,
    }
    return {
      valid: summary && 'valid' in summary ? summary.valid === true : derived.valid,
      determinismOnly: summary && 'determinismOnly' in summary ? summary.determinismOnly === true : derived.determinismOnly,
    }
  }
  const legacy = stability ?? {}
  return { valid: legacy.valid === true, determinismOnly: legacy.determinismOnly === true }
}
/** §6 事实块：五句固定句式，只放脚本能算的事实；AI 判断段不得复算其中数字 */
export function renderFactBlock({ dims, submissions, specVersion, roundMeta, samples }) {
  const acc = submissions.filter((s) => s.outcome === 'accepted' && s.attempt === 1).length
  const total = submissions.length
  const rejected = submissions.filter((s) => s.outcome === 'rejected').length
  const ks = (samples.stability ?? []).filter(Number.isFinite)
  const kText = ks.length === 3 ? (new Set(ks).size === 1 ? String(ks[0]) : `不一致（${ks.join('/')}）`) : '未记录'
  return [
    '<!-- fact-block:start -->',
    `四维：理解度 ${dims.understanding}、执行度 ${dims.execution}、token ${dims.token}、性能 ${dims.perf}（来源：§1–§5 与 eval/limits.json）。`,
    `提交：一次通过 ${acc}/${total} 份，拒收 ${rejected} 份（来源：submissions/）。`,
    `版本：本轮 ${specVersion}（来源：manifest.version）。`,
    roundMeta ? `端到端：${(roundMeta.durationMs / 60000).toFixed(1)} 分钟（${roundMeta.durationMs}ms，measure=${roundMeta.measure}）（来源：${roundMeta.source ?? 'round-meta.json'}）。` : '端到端：未记录。',
    `样本：run ${samples.runs} 份、复述 ${samples.replays} 份、稳定性问法 ${kText} 个（来源：runs/、replays/、manifest 的 stability 字段）。`,
    '<!-- fact-block:end -->',
  ].join('\n')
}
/** 端到端总时长（轮次）：execution/round-meta.json 里该模型、本轮的记录；文件缺失 / 无该模型 / durationMs 非正 / 不属于本轮 → null */
export function roundMetaOf(root, rule, modelId, specVersion) {
  if (!modelId) return null
  const rec = readJsonIf(join(locateReviewData(root, rule).execution, 'round-meta.json'))?.models?.[modelId]
  if (!rec || !Number.isFinite(Number(rec.durationMs)) || Number(rec.durationMs) <= 0) return null
  // 与 §5 的 p50/p99 同口径：按当前轮 specVersion 圈定，旧轮记录不得当本轮结果展示
  if (specVersion && rec.specVersion !== specVersion) return null
  return rec
}
/**
 * 整轮时长取数（spec §4.2）：活动轮 run.json 的 durationMs 优先；
 * execution/round-meta.json 只作 legacy 回退（新流程 --init/--finish 不再写它）。
 * @returns {{durationMs: number, measure: string, note?: string, source: string} | null}
 */
export function roundDurationOf(root, rule, modelId, specVersion) {
  if (!modelId) return null
  const ptr = readJsonIf(join(locateReviewData(root, rule).execution, 'eval-run.json'))
  if (ptr?.reportDir) {
    const run = readJsonIf(join(root, ptr.reportDir, 'run.json'))
    const ms = Number(run?.durationMs)
    if (Number.isFinite(ms) && ms > 0 && (!specVersion || run.specVersion === specVersion)) {
      return { durationMs: ms, measure: run.measure ?? 'wall-clock', source: 'run.json' }
    }
    // 有活动轮指针但本轮未收尾（或 run.json 值非法）：不得拿旧 round-meta 冒充本轮结果
    return null
  }
  const legacy = roundMetaOf(root, rule, modelId, specVersion)
  return legacy ? { ...legacy, source: 'execution/round-meta.json' } : null
}
/** 性能行的单源文案：有版本写本轮 specVersion，无版本注明含 legacy */
export const perfScopeText = (version, n) => (version ? `本轮 specVersion=${version}，n=${n}` : `含 legacy 样本，n=${n}`)
/** n<3 时 p99 等于最大值，报告追加提示 */
export const p99Note = (perf) => (perf.measured && perf.n < 3 ? '（p99 仅供参考）' : '')
/** 执行度分数的人读形态（通过项 / 应做项，na 已剔出分母） */
export const execScoreText = (score) =>
  score && score.applicable > 0 ? `${score.passed}/${score.applicable}（${(score.rate * 100).toFixed(1)}%${score.na ? `；na ${score.na}` : ''}）` : '未判定'
/** 单任务五项的人读形态 */
function taskScoreText(taskScore) {
  if (!taskScore || taskScore.excluded) return '—（剔出分母）'
  const values = EXEC_ITEMS.map((k) => taskScore.items[k])
  const na = values.filter((v) => v === 'na').length
  return `${values.filter((v) => v === true).length}/${values.length - na}${na ? `（na ${na}）` : ''}`
}
/** 作答侧 token 估算（token spec §5.3）：execution/runs + understanding/runs 的 tokenEstimate 加总，可按模型圈定；0 = 未度量 */
export function answerTokenStats(root, rule, { modelId } = {}) {
  const paths = locateReviewData(root, rule)
  const entries = [
    ...listJsonFiles(join(paths.execution, 'runs')).map((f) => ({ f, r: readJsonIf(f) })),
    ...listJsonFiles(join(paths.understanding, 'runs')).map((f) => ({ f, r: readJsonIf(f) })),
  ].filter((x) => x.r)
  const runs = (modelId ? entries.filter((x) => runModelOf(x.f, x.r) === modelId) : entries).map((x) => x.r)
  const measured = runs.filter((r) => Number(r.tokenEstimate) > 0)
  const sum = (k) => measured.reduce((a, r) => a + (Number(r[k]) || 0), 0)
  return {
    total: runs.length,
    n: measured.length,
    measured: measured.length > 0,
    promptChars: sum('promptChars'),
    completionChars: sum('completionChars'),
    tokenEstimate: sum('tokenEstimate'),
  }
}
/** 理解度人读形态：通过叶 / 适用叶；na 与未判定单列 */
export const understandingScoreText = (score) =>
  score && score.applicable > 0
    ? `${score.passed}/${score.applicable} 叶（${(score.rate * 100).toFixed(1)}%${score.na ? `；na ${score.na} 叶` : ''}${score.unknown ? `；未判定 ${score.unknown} 叶` : ''}）`
    : '未判定'
/** 理解度段：读 understanding/manifest.json + runs/ + matrix.json（spec §3.7） */
export function buildUnderstandingSection(root, rule, { modelId } = {}) {
  const paths = locateReviewData(root, rule)
  const manifest = singleModelManifestView(readJsonIf(paths.understandingManifest), modelId)
  if (!manifest) {
    return `未判定：缺 \`${relOf(root, paths.understandingManifest)}\`（先跑 \`node scripts/rule-eval/eval/rule-run.mjs judge --rule ${rule} --question <qid>\`）。`
  }
  const runsBase = join(paths.understanding, 'runs')
  const runFiles = (q) => ((q?.runIds ?? []).map((rid) => findRunFile(runsBase, rid)))
  const rows = Object.entries(manifest.questions ?? {}).map(([id, q]) => {
    if (!q) return [id, '未判定', '否', '—', '—']
    const runs = runFiles(q).map((f) => (f ? readJsonIf(f) : null)).filter(Boolean)
    const distinctContexts = new Set(runs.map((r) => r.contextId)).size === 3
    const three = runs.length === 3 && distinctContexts && new Set(runs.map((r) => normAnswer(r.answer))).size === 1
    // 证据链接指向真实落盘位置（runs/<模型>/<runId>.json 或迁移前旧布局），标签为相对 understanding 的路径
    const evidence = runFiles(q)
      .flatMap((f) => (f ? [fileLink(root, f, relative(paths.understanding, f).replace(/\\/g, '/'))] : []))
      .join('<br>') || '—'
    return [id, q.status, three ? '是' : '否', q.attempts ?? '—', { raw: evidence }]
  })
  const matrix = readJsonIf(paths.matrix)
  const cov = matrix?.coverage
  const coverage = cov
    ? `${cov.covered ?? '—'}/${cov.leaves ?? '—'}（${Number.isFinite(cov.rate) ? `${(cov.rate * 100).toFixed(1)}%` : '—'}）`
    : '未生成 matrix.json'
  // 理解度叶子得分（spec §1）：老 manifest 无 understandingScore 时就地派生
  const score =
    manifest.understandingScore ??
    scoreUnderstanding(manifest, readJsonIf(join(paths.understanding, 'questions.json')), readJsonIf(join(paths.understanding, 'leaves.json')))
  const leafRows = Object.entries(score.leaves ?? {}).map(
    ([leafId, l]) => [leafId, l.state, l.questionIds.join('、') || '—', [...l.failingIds, ...l.pendingIds].join('、') || '—'],
  )
  return [
    `> 数据：${fileLink(root, paths.understandingManifest)}；3/3 = 三份独立上下文、答案归一化后一致。`,
    '',
    ...tableLines({
      headers: ['题号', '状态', '3/3', 'attempts', '证据'],
      rows: rows.length ? rows : [['—', '未判定', '—', '—', '—']],
    }),
    '',
    `- 整体：${manifest.overall}`,
    `- 覆盖率（叶子口径）：${coverage}`,
    '',
    '叶子得分（分母 = 适用叶；na / 未判定单列）：',
    '',
    ...tableLines({
      headers: ['叶子', '状态', '覆盖题', '失败/未判定题'],
      rows: leafRows.length ? leafRows : [['—', '未判定', '—', '—']],
    }),
    '',
    `- 理解度：${understandingScoreText(score)}`,
    `- skipped：${(manifest.skipped ?? []).length ? manifest.skipped.join('、') : '无'}`,
  ].join('\n')
}
/** 执行度段：读 execution/manifest.json（spec §3.7） */
export function buildExecutionSection(root, rule, { modelId } = {}) {
  const paths = locateReviewData(root, rule)
  const manifest = singleModelManifestView(readJsonIf(paths.executionManifest), modelId)
  if (!manifest) {
    return `未判定：缺 \`${relOf(root, paths.executionManifest)}\`（先跑 \`node scripts/rule-eval/eval/rule-exec.mjs judge --rule ${rule} --task <tid>\`）。`
  }
  const score = manifest.executionScore ?? scoreExecution(manifest)
  const rows = Object.entries(manifest.tasks ?? {}).map(([id, t]) => {
    if (!t) return [id, '未判定', '—', '—', '—', '—', '—', '—', '—']
    const runRows = Array.isArray(t.runs) ? t.runs : []
    const machine = runRows.length
      ? `${runRows.filter((r) => Object.values(r.machine?.items ?? {}).every(Boolean)).length}/${runRows.length}`
      : '—'
    const consistent = runRows.length ? `${runRows.filter((r) => r.consistent).length}/${runRows.length}` : '—'
    const stFlags = t.stability ? stabilityReportFlags(t.stability, t.stabilitySummary) : null
    const stability = !stFlags ? '—' : stFlags.valid ? '3 问法一致' : stFlags.determinismOnly ? '原样重复（不计）' : '不一致'
    const why = (t.reasons ?? []).join('；') || '—'
    const firstPass = t.firstPass === true ? '是' : t.firstPass === false ? '否' : '未追溯'
    const submissionCount = t.submissionCount === undefined ? '—' : t.submissionCount
    return [id, t.status, machine, consistent, stability, firstPass, submissionCount, taskScoreText(score.tasks?.[id]), { raw: esc(why) }]
  })
  const outOfSpec = Object.entries(manifest.tasks ?? {}).filter(([, t]) => t?.status === 'out-of-spec').map(([id]) => id)
  return [
    `> 数据：${fileLink(root, paths.executionManifest)}；机器项（9 项：结构项 1–6 + 单锚 + 锚可解析 + 事实为真）= 全过份数/份数，自证+复述 = 逐义务一致的 run 份数/份数。一次通过 = accepted 提交全为第 1 次（submissions 派生，未追溯 = 机制上线前无提交史）。五项 = 执行度通过项/应做项（na 剔出分母，out-of-spec 整题剔出）。`,
    '',
    ...tableLines({
      headers: ['任务', '状态', '机器项', '自证+复述', '稳定性', '一次通过', '提交数', '五项', '说明'],
      rows: rows.length ? rows : [['—', '未判定', '—', '—', '—', '—', '—', '—', '—']],
    }),
    '',
    `- 整体：${manifest.overall}`,
    `- out-of-spec：${outOfSpec.length ? outOfSpec.join('、') : '无'}`,
  ].join('\n')
}
// ── 整轮状态机（spec §5.1）：--init / --finish / --abandon ──
const failReport = (exitCode, message) => Object.assign(new Error(message), { exitCode })
const DECIMAL_ARG = /^\d+(\.\d{1,2})?$/
/** CLI 数值参数只收十进制（拒 1e3 / 0x10 / 前后空白），最多 2 位小数 */
const parseDecimalArg = (raw, name) => {
  if (typeof raw !== 'string' || !DECIMAL_ARG.test(raw)) throw failReport(2, `${name} 必须是十进制数（最多 2 位小数）`)
  return Number(raw)
}
const writeJsonFile = (p, v) => {
  mkdirSync(dirname(p), { recursive: true })
  writeJsonFileRaw(p, v)
}
// 路径单源在 lib/paths.mjs：本文件历史口径是 (root, rule)，这里只做参数顺序适配
const ruleDataDir = (root, rule) => ruleDataDirOf(rule, root)
const evalRunFile = (root, rule) => evalRunPointer(rule, root)
const readPointer = (root, rule) => readJsonIf(evalRunFile(root, rule))
const sha256Of = (buf) => createHash('sha256').update(buf).digest('hex')
/** 报告输出目录：指针指向的目录存在且轮未放弃时复用（进行中轮 / 已收尾轮单独重生成都落回原目录）；已放弃或无指针则新建带开始时间戳的目录（spec §4.2） */
export function resolveReportDir(root, rule, now = new Date()) {
  const ptr = readPointer(root, rule)
  const pointed = ptr?.reportDir && !ptr.abandoned ? join(root, ptr.reportDir) : null
  if (pointed && existsSync(pointed)) return pointed
  return reportDirFor(root, rule, now)
}
/** 非 git 仓库（测试 / 外部目录）不拦；仓内工作区脏则 exit 2（FR-02 清理前置门） */
function assertGitCleanIfRepo(root) {
  const probe = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], { cwd: root, encoding: 'utf8' })
  if (probe.status !== 0) return
  const st = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' })
  if (st.status !== 0 || st.stdout.trim()) throw failReport(2, '清理前置失败：git 工作区不干净，请先提交或 stash')
}
/** manifest.version 与 tasks.json 的 version 不一致 → 先清旧版本产物，保证 submissions 去前缀后不撞名（FR-02） */
function prepareVersionArtifacts(root, rule) {
  const execDir = join(ruleDataDir(root, rule), 'execution')
  const tasksV = readJsonIf(join(execDir, 'tasks.json'))?.version
  const manV = readJsonIf(join(execDir, 'manifest.json'))?.version
  if (!tasksV || !manV || tasksV === manV) return
  assertGitCleanIfRepo(root)
  cleanByVersion(execDir, tasksV)
}
export function initRun({ root = REPO_ROOT, rule, model, specVersion, budget, noBudget, now = new Date() }) {
  if (!model) throw failReport(2, '--model 必填')
  // 预算先校验：不合法时不建目录、不写指针与 budget.json
  if (budget !== undefined && !(Number.isFinite(budget) && budget > 0)) throw failReport(2, '--budget 必须是正数')
  const ruleDir = ruleDataDir(root, rule)
  const ptrFile = evalRunFile(root, rule)
  const sv = specVersion ?? readJsonIf(join(ruleDir, 'execution', 'tasks.json'))?.version
  if (!sv) throw failReport(2, '缺 specVersion：给 --spec-version，或在 execution/tasks.json 写 version')
  if (existsSync(ptrFile)) {
    const ptr = readJsonIf(ptrFile)
    if (!ptr.finishedAt && !ptr.abandoned) throw failReport(2, '存在未完成轮：先跑 --finish，或 --abandon 后重开')
    if (ptr.finishedAt && !ptr.abandoned) {
      if (budget !== undefined || noBudget) throw failReport(2, '本轮已完成：预算只能在 --init 时设定，请开新轮')
      return { reportDir: join(root, ptr.reportDir), startedAt: ptr.startedAt, idempotent: true }
    }
    // 已放弃：尽力清掉遗留 active 槽（按各自 roundId 闭合计时）；清理失败只告警，不阻断开新轮
    try {
      releaseAllActive(join(ruleDir, 'execution'), { outcome: 'abandon', now })
    } catch (e) {
      console.error(`清理遗留槽位失败：${e.message}`)
    }
  }
  const ruleText = join(rulesDir(root), `${rule}.md`)
  if (!existsSync(ruleText)) throw failReport(2, `找不到规则正文：${ruleDocPath(rule)}`)
  const sha = sha256Of(readFileSync(ruleText))
  // 生成器指纹严格校验：缺文件 → exit 2 且零落盘（spec §4.2）
  let genSha
  try {
    genSha = generatorFingerprint(root).sha256
  } catch (e) {
    throw failReport(2, e.message)
  }
  const markerFile = join(ruleDir, 'rule-hash.json')
  let markerSha = null
  if (existsSync(markerFile)) {
    try {
      markerSha = readJsonIf(markerFile)?.sha256 ?? null
    } catch {
      throw failReport(2, `标记不可解析：${relative(root, markerFile)}（修或删后重跑 --init）`)
    }
  }
  if (markerSha !== null && markerSha !== sha) clearForRuleChange({ root, rule }, ruleDir)
  // 版本清理必须放在所有会 exit 2 的前置校验之后：失败路径不得有删除副作用（FR-02 前置门）
  prepareVersionArtifacts(root, rule)
  const reportDir = reportDirFor(root, rule, now, sv)
  mkdirSync(reportDir, { recursive: true })
  writeJsonFile(join(reportDir, 'run.json'), {
    rule, model, specVersion: sv, startedAt: now.toISOString(),
    // 所有新轮默认严格：独立性未证明 → 报告 INCOMPLETE；只有历史轮缺该字段才是 legacy
    strictIndependence: true,
    // 稳定性比较口径预注册（spec FR-05）：报告只引用这份，禁止看到结果再调
    stabilityCompareFields: MATERIAL_FIELDS,
    stabilityComparatorVersion: COMPARATOR_VERSION,
  })
  // 默认预算 50；--no-budget 不落 budget.json（spec §5.3）
  const limit = noBudget ? undefined : (budget === undefined ? 50 : budget)
  if (limit !== undefined) {
    writeJsonFile(join(reportDir, 'budget.json'), { limit, spent: 0, warnedAt: null, entries: [] })
  }
  writeJsonFile(ptrFile, {
    reportDir: relative(root, reportDir).replace(/\\/g, '/'),
    startedAt: now.toISOString(),
    specVersion: sv,
    finishedAt: null,
    abandoned: false,
  })
  writeMarker(markerFile, rule, sha, genSha)
  return { reportDir, startedAt: now.toISOString() }
}
/** 已收尾轮重开（spec §5.2 / AC13）：新目录 + 指针重置，旧目录零写入；指纹不一致 → exit 2 指路 clean/apply/重签 */
export function reopenRun({ root = REPO_ROOT, rule, model, specVersion, budget, noBudget, now = new Date() }) {
  if (!model) throw failReport(2, '--model 必填')
  if (budget !== undefined && !(Number.isFinite(budget) && budget > 0)) throw failReport(2, '--budget 必须是正数')
  const ptrFile = evalRunFile(root, rule)
  if (!existsSync(ptrFile)) throw failReport(2, '没有已收尾轮可 reopen：先 --init 并 --finish')
  const ptr = readJsonIf(ptrFile)
  if (ptr.abandoned) throw failReport(2, '本轮已放弃：用 --init 开新轮')
  if (!ptr.finishedAt) throw failReport(2, '活动轮不可 reopen：先 --finish 收尾或 --abandon 放弃')
  const sv = specVersion ?? ptr.specVersion
  if (!sv) throw failReport(2, '缺 specVersion：给 --spec-version')
  const ruleText = join(rulesDir(root), `${rule}.md`)
  if (!existsSync(ruleText)) throw failReport(2, `找不到规则正文：${ruleDocPath(rule)}`)
  const sha = sha256Of(readFileSync(ruleText))
  const markerFile = join(ruleDataDir(root, rule), 'rule-hash.json')
  const hint = '规则正文或生成器已变：先跑 rule-clean --if-rule-changed --yes，再 npm run rules:apply，重签答案键，最后 --reopen'
  if (existsSync(markerFile)) {
    const marker = readJsonIf(markerFile)
    if (!marker || marker.sha256 !== sha) throw failReport(2, hint)
    if (typeof marker.generatorSha256 === 'string') {
      let cur
      try {
        cur = generatorFingerprint(root).sha256
      } catch (e) {
        throw failReport(2, `生成器指纹无法计算：${e.message}`)
      }
      if (cur !== marker.generatorSha256) throw failReport(2, hint)
    }
  }
  const limit = noBudget ? undefined : (budget === undefined ? 50 : budget)
  // 版本清理放在 marker / 正文 / 生成器指纹校验之后，保证失败路径零删除（FR-02 前置门）
  prepareVersionArtifacts(root, rule)
  const reportDir = reportDirFor(root, rule, now, sv)
  mkdirSync(reportDir, { recursive: true })
  writeJsonFile(join(reportDir, 'run.json'), {
    rule, model, specVersion: sv, startedAt: now.toISOString(),
    strictIndependence: true,
    reopenedFrom: ptr.reportDir,
    stabilityCompareFields: MATERIAL_FIELDS,
    stabilityComparatorVersion: COMPARATOR_VERSION,
  })
  if (limit !== undefined) writeJsonFile(join(reportDir, 'budget.json'), { limit, spent: 0, warnedAt: null, entries: [] })
  if (!existsSync(markerFile)) {
    let gen
    try {
      gen = generatorFingerprint(root).sha256
    } catch (e) {
      throw failReport(2, e.message)
    }
    writeMarker(markerFile, rule, sha, gen)
    appendDeviation(join(ruleDataDir(root, rule), 'execution'), { kind: 'marker-rebuilt', note: '--reopen 时标记缺失：按当前正文 sha 与生成器指纹重建' })
  }
  writeJsonFile(ptrFile, {
    reportDir: relative(root, reportDir).replace(/\\/g, '/'),
    startedAt: now.toISOString(),
    specVersion: sv,
    finishedAt: null,
    abandoned: false,
  })
  appendDeviation(join(ruleDataDir(root, rule), 'execution'), { kind: 'reopen', from: ptr.reportDir, to: relative(root, reportDir).replace(/\\/g, '/') })
  return { reportDir, from: ptr.reportDir }
}
export function abandonRun({ root = REPO_ROOT, rule }) {
  const ptrFile = evalRunFile(root, rule)
  if (!existsSync(ptrFile)) throw failReport(2, '没有可放弃的未完成轮')
  const ptr = readJsonIf(ptrFile)
  if (ptr.finishedAt || ptr.abandoned) throw failReport(2, '没有可放弃的未完成轮')
  // 先尽力清掉遗留 active 槽；账本损坏 / 锁冲突只告警，不得把用户锁在旧轮
  try {
    releaseAllActive(join(ruleDataDir(root, rule), 'execution'), { outcome: 'abandon' })
  } catch (e) {
    console.error(`清理遗留槽位失败：${e.message}`)
  }
  const runFile = join(root, ptr.reportDir, 'run.json')
  if (existsSync(runFile)) writeJsonFile(runFile, { ...readJsonIf(runFile), abandoned: true })
  writeJsonFile(ptrFile, { ...ptr, abandoned: true })
  return { reportDir: join(root, ptr.reportDir) }
}
const budgetFileOf = (root, reportDir) => join(root, reportDir, 'budget.json')
const round2 = (n) => Math.round(n * 100) / 100
/** 积分只允许 > 0 且最多 2 位小数（用容差判整分，避开 0.1*100=10.000000000000002） */
const validCredits = (c) => Number.isFinite(c) && c > 0 && Math.abs(c * 100 - Math.round(c * 100)) < 1e-9
/** 活动轮的积分预算（budget.json）；无轮或未设预算返回 null */
function activeBudget(root, rule) {
  const ptr = readPointer(root, rule)
  if (!ptr?.reportDir) return null
  return readJsonIf(budgetFileOf(root, ptr.reportDir))
}
/** 积分用量登记（spec §6）：只允许活动轮；首次跨 90% 写 warnedAt 并返回 warn */
export function addCredits({ root = REPO_ROOT, rule, sessionId, credits, estimated, now = new Date() }) {
  const ptrFile = evalRunFile(root, rule)
  if (!existsSync(ptrFile)) throw failReport(2, '没有活动轮：先跑 --init')
  const ptr = readJsonIf(ptrFile)
  if (ptr.finishedAt) throw failReport(2, '本轮已收尾：先跑 --init 开新轮')
  if (ptr.abandoned) throw failReport(2, '本轮已放弃：先跑 --init 开新轮')
  const budgetFile = budgetFileOf(root, ptr.reportDir)
  if (!existsSync(budgetFile)) throw failReport(2, 'BUDGET_DISABLED：本轮未设预算（--init 时给 --budget）')
  if (!validCredits(credits)) throw failReport(2, '--credits 必须是正数且最多 2 位小数')
  const state = readJsonIf(budgetFile)
  const spent = round2((state.spent ?? 0) + credits)
  let warnedAt = state.warnedAt ?? null
  let warn = false
  if (warnedAt === null && Math.round(spent * 100) >= Math.round(state.limit * 90)) {
    warnedAt = now.toISOString()
    warn = true
  }
  writeJsonFile(budgetFile, {
    ...state,
    spent,
    warnedAt,
    entries: [...(state.entries ?? []), { credits, sessionId, estimated: estimated ?? false, at: now.toISOString() }],
  })
  return { spent, limit: state.limit, warn }
}
/**
 * 收尾前的积分门（FR-07）：超限**不再拒绝收尾**——停止派发由 slot-acquire 负责，
 * 已落账证据必须能收尾，报告标 INCOMPLETE + BUDGET_EXCEEDED；未启用预算放行。
 * 零用量也不阻断（spec §5.3）：报告写「未登记用量」。
 */
export function budgetGate({ root = REPO_ROOT, rule }) {
  const budget = activeBudget(root, rule)
  if (!budget) return { ok: true, exceeded: false }
  const spent = budget.spent ?? 0
  return {
    ok: true,
    spent,
    limit: budget.limit,
    exceeded: budgetExceededOf(budget),
    unmeasured: !(budget.entries ?? []).length,
  }
}
/**
 * 独立性汇总：每个 key 的 3 个 sessionId 两两互异且非空才算已证明；
 * 类名固定 under / exec / replay / stability，未证明的以 `<类>:<key>` 点名。
 */
export function independenceSummary({ under = {}, exec = {}, replay = {}, stability = {} } = {}) {
  const unproven = []
  let proven = 0
  let total = 0
  for (const [cls, map] of [['under', under], ['exec', exec], ['replay', replay], ['stability', stability]]) {
    for (const [key, ids] of Object.entries(map ?? {})) {
      total += 1
      const ok =
        Array.isArray(ids) &&
        ids.length === 3 &&
        ids.every((s) => typeof s === 'string' && s.trim() !== '') &&
        new Set(ids).size === 3
      if (ok) proven += 1
      else unproven.push(`${cls}:${key}`)
    }
  }
  return { proven, total, unproven }
}
/** 报告总状态门（spec §5.3）：未闭合区间 → INCOMPLETE；strict 轮独立性未证明 → INCOMPLETE；否则沿用 overall */
export function statusWithGates({ strict = false, independence, incomplete = false, overall, slow = false, inconsistent = false }) {
  if (incomplete === true || inconsistent === true) return { status: 'INCOMPLETE' }
  if (slow === true) return { status: 'INCOMPLETE（SLOW）' }
  if (strict === true && (independence?.proven ?? 0) < (independence?.total ?? 0)) return { status: 'INCOMPLETE' }
  return { status: overall }
}
/** 按 key 聚合最近 3 份记录的 sessionId（executedAt 倒序，同刻按 runId 倒序） */
function recentSessionsBy(entries, keyOf) {
  const groups = new Map()
  for (const e of entries) {
    const key = keyOf(e.rec)
    if (!key) continue
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(e)
  }
  const out = {}
  for (const [key, list] of groups) {
    out[key] = list
      .sort(
        (a, b) =>
          String(b.rec?.executedAt ?? '').localeCompare(String(a.rec?.executedAt ?? '')) ||
          String(b.rec?.runId ?? '').localeCompare(String(a.rec?.runId ?? '')),
      )
      .slice(0, 3)
      .map((x) => x.rec?.sessionId)
  }
  return out
}
/** 独立性取数：按应检对象播种，再用记录覆盖；理解度按 questionId，执行度/复述/稳定性按任务 id，压力题不参与 */
export function collectIndependence(root, rule, modelId) {
  const paths = locateReviewData(root, rule)
  const inModel = (file, rec) => !modelId || runModelOf(file, rec) === modelId
  const entries = (dir) => listJsonFiles(dir).map((f) => ({ file: f, rec: readJsonIf(f) })).filter((x) => x.rec && inModel(x.file, x.rec))
  // 复述记录不带 modelId，且新布局的 dirname 是 replayerId（不是模型名）；模型圈定改由下方 runIds 承担
  const rawEntries = (dir) => listJsonFiles(dir).map((f) => ({ file: f, rec: readJsonIf(f) })).filter((x) => x.rec)
  const questions = readJsonIf(join(paths.understanding, 'questions.json'))
  const questionIds = (questions?.cases ?? []).map((c) => c?.id).filter(Boolean)
  const tasksDoc = readJsonIf(join(paths.execution, 'tasks.json'))
  const tasks = Array.isArray(tasksDoc?.tasks) ? tasksDoc.tasks : Array.isArray(tasksDoc) ? tasksDoc : []
  const pressure = new Set(tasks.filter((t) => t?.kind === 'pressure').map((t) => t?.id).filter(Boolean))
  const taskIds = tasks.filter((t) => t?.kind !== 'pressure').map((t) => t?.id).filter(Boolean)
  // 播种应检 key：有记录覆盖记录，无记录留空数组（= 未证明），避免 0/0 空过
  const withSeed = (ids, actual) => {
    const out = {}
    for (const id of ids) out[id] = actual[id] ?? []
    for (const [key, value] of Object.entries(actual)) if (!(key in out)) out[key] = value
    return out
  }
  const recentBy = (list, key) => recentSessionsBy(list.filter((x) => !pressure.has(x.rec?.[key])), (r) => r[key])
  // 圈定当前轮：判定与统计的单位是 (specVersion, modelId)，独立性也不得拿历史轮证据充数
  const uVer = readJsonIf(paths.understandingManifest)?.version
  const eVer = readJsonIf(paths.executionManifest)?.version
  const inVersion = (rec, version) => !version || (rec?.specVersion ?? version) === version
  const underEntries = entries(join(paths.understanding, 'runs')).filter((x) => inVersion(x.rec, uVer))
  const execEntries = entries(join(paths.execution, 'runs')).filter((x) => inVersion(x.rec, eVer))
  const under = withSeed(questionIds, recentSessionsBy(underEntries, (r) => r.questionId))
  const exec = withSeed(taskIds, recentBy(execEntries, 'taskId'))
  // 复述按 runId 聚合：每个存在的 run 都要求自己的 3 份复述 sessionId 互异；
  // 排序时间用 replay.executedAt（旧记录缺失时回退 runId），不按 taskId 混算，避免旧 run 的重复被新 run 洗白
  const runIds = [...new Set(
    execEntries
      .filter((x) => !pressure.has(x.rec?.taskId))
      .map((x) => x.rec?.runId)
      .filter(Boolean),
  )]
  const replayEntries = rawEntries(join(paths.execution, 'replays'))
    .filter((x) => !x.file.replace(/\\/g, '/').includes('/superseded/'))
    .filter((x) => runIds.includes(x.rec?.runId))
    .map((x) => ({ ...x, rec: { ...x.rec, executedAt: x.rec?.executedAt ?? x.rec?.runId } }))
  const replay = withSeed(runIds, recentSessionsBy(replayEntries, (r) => r?.runId))
  const stability = Object.fromEntries(taskIds.map((id) => [id, []]))
  const manifest = readJsonIf(paths.executionManifest)
  for (const [tid, t] of Object.entries(manifest?.tasks ?? {})) {
    if (pressure.has(tid)) continue
    const view = Array.isArray(t?.stability) ? t : t?.models?.[modelId]
    if (Array.isArray(view?.stability)) stability[tid] = view.stability.map((s) => s?.sessionId)
    else if (!(tid in stability)) stability[tid] = []
  }
  return { under, exec, replay, stability }
}
const SPAN_KINDS = [
  ['understanding', 'understanding'],
  ['execution', 'exec'],
  ['replay', 'replay'],
  ['stability', 'stability'],
]
/** 新路径各 kind 的区间点：understanding 落 <rule>/understanding/timing，其余落 <rule>/execution/timing */
const intervalPointsOf = (base, kind, { modelId, roundId }) => {
  if (!modelId || !roundId) return []
  const dir = kind === 'understanding' ? join(base, 'understanding') : join(base, 'execution')
  return readIntervals(dir, { modelId, roundId, kind }).flatMap((r) => (Array.isArray(r?.intervals) ? r.intervals : []))
}
/**
 * 分段时长：新路径按 (modelId, roundId, kind) 取会话区间并集；
 * start = 最早 startedAt，end = 最晚 endedAt。任一会话有未闭合区间时该段置 null（报告写「未完成」）。
 * 新路径无数据且 legacy=true 时回退旧平铺计时（按 meta.kind 聚合，段末取 now），并标记 legacy:true。
 */
export function segmentSpans({ root, rule, modelId, roundId, now = new Date(), legacy = false, window = null }) {
  const base = ruleDataDir(root, rule)
  const nowMs = now.getTime()
  const points = Object.fromEntries(SPAN_KINDS.map(([name, kind]) => [name, intervalPointsOf(base, kind, { modelId, roundId })]))
  const incomplete = Object.values(points).some((ps) => ps.some((p) => p?.startedAt && !p?.endedAt))
  let clamped = false
  let inconsistent = false
  const spanOf = (ps) => {
    // 未闭合区间：该段写「未完成」，不得用收尾时刻补齐（spec §6.4 / AC8 / TIME-N1/N2）
    if (ps.some((p) => p?.startedAt && !p?.endedAt)) return null
    const starts = ps.map((p) => Date.parse(p?.startedAt)).filter(Number.isFinite)
    if (!starts.length) return null
    const ends = ps.map((p) => Date.parse(p?.endedAt)).filter(Number.isFinite)
    if (!ends.length) return null
    const raw = { start: Math.min(...starts), end: Math.max(...ends), ms: unionMs(ps) }
    if (window) {
      // 段 > 轮：物理不可能 → 该段置未完成并记 inconsistent（spec §5.3）
      if (raw.ms > window.end - window.start) { inconsistent = true; return null }
      if (raw.start < window.start || raw.end > window.end) {
        clamped = true
        const s = Math.max(raw.start, window.start)
        const e = Math.min(raw.end, window.end)
        return e > s ? { start: s, end: e, ms: e - s } : null
      }
    }
    return raw
  }
  const spans = Object.fromEntries(SPAN_KINDS.map(([name]) => [name, spanOf(points[name])]))
  let usedLegacy = false
  if (legacy) {
    const flat = ['understanding', 'execution']
      .flatMap((sub) => {
        const dir = join(base, sub, 'timing')
        if (!existsSync(dir)) return []
        return readdirSync(dir, { withFileTypes: true })
          .filter((e) => e.isFile() && e.name.endsWith('.json'))
          .map((e) => readJsonIf(join(dir, e.name)))
          .filter(Boolean)
      })
    for (const [name, kind] of SPAN_KINDS) {
      // 新路径已有该 kind 的区间（含未闭合）时不回退，避免用旧平铺记录掩盖「未完成」
      if (points[name].length) continue
      const starts = flat.filter((x) => x.meta?.kind === kind).map((x) => Date.parse(x.startedAt)).filter(Number.isFinite)
      if (!starts.length) continue
      const start = Math.min(...starts)
      spans[name] = { start, end: nowMs, ms: nowMs - start }
      usedLegacy = true
    }
  }
  return { spans, incomplete, legacy: usedLegacy, clamped, inconsistent }
}
/** 本轮峰值并发（spec §5.3）：按 acquire/release 事件扫描线；at 非法/缺失 → null */
export function roundPeakOf(events, startMs, endMs) {
  if (!Array.isArray(events)) return null
  const evs = []
  for (const e of events) {
    const t = Date.parse(e?.at ?? '')
    if (!Number.isFinite(t)) return null
    if (e.action === 'acquire') evs.push([t, 1])
    else if (e.action === 'release' || e.action === 'stale-release') evs.push([t, -1])
  }
  evs.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  let cur = 0
  let peak = 0
  for (const [t, d] of evs) {
    cur = Math.max(0, cur + d)
    if (t >= startMs && t <= endMs && cur > peak) peak = cur
  }
  return peak
}
/** 本轮门值（spec §5.3）：roundMs / peak / SLOW / clamped / inconsistent */
export function roundGates(root, rule, reportDir) {
  const run = readJsonOrNull(join(reportDir, 'run.json'))
  const startMs = Date.parse(run?.startedAt ?? '')
  const endMs = Date.parse(run?.finishedAt ?? '')
  const roundMs = Number.isFinite(run?.durationMs) && run.durationMs > 0 ? run.durationMs : (Number.isFinite(startMs) && Number.isFinite(endMs) ? endMs - startMs : null)
  // 账本损坏不阻断（与 renderReport 的 peak 降级一致）：按 peak 未知处理
  const sched = readJsonOrNull(join(ruleDataDir(root, rule), 'execution', 'scheduling.json'))
  let peak = null
  if (sched && Number.isFinite(startMs) && Number.isFinite(endMs)) {
    try { peak = roundPeakOf(sched.events ?? [], startMs, endMs) } catch { peak = null }
  }
  if (peak == null) peak = Number.isFinite(sched?.peak) ? sched.peak : null
  // D-04：有效 peak 只认正整数；0（账本在但无占槽事件）与缺失都算「峰值不可算」，按 4 判 SLOW
  const p = Number.isInteger(peak) && peak > 0 ? peak : 4
  const slow = roundMs != null && ((p >= 4 && roundMs >= 600000) || (p <= 3 && roundMs >= 780000))
  let clamped = false
  let inconsistent = false
  if (roundMs != null && Number.isFinite(startMs) && Number.isFinite(endMs)) {
    const seg = segmentSpans({ root, rule, modelId: run?.model, roundId: basename(reportDir), now: new Date(endMs), legacy: false, window: { start: startMs, end: endMs } })
    clamped = seg.clamped
    inconsistent = seg.inconsistent
  }
  // R4 观察项：旧平铺计时键 previous 非空 = 重复打点（只计数，不改状态）
  let duplicate = 0
  for (const sub of ['understanding', 'execution']) {
    const dir = join(ruleDataDir(root, rule), sub, 'timing')
    if (!existsSync(dir)) continue
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.json')) continue
      const rec = readJsonOrNull(join(dir, f))
      if (Array.isArray(rec?.previous) && rec.previous.length) duplicate += 1
    }
  }
  // PRD 5.4.4 观察项：slot-release 超时偏差计数（只计数，不改状态）
  const dev = readJsonOrNull(join(ruleDataDir(root, rule), 'execution', 'deviations.json'))
  const timeouts = (Array.isArray(dev?.items) ? dev.items : []).filter((i) => i?.kind === 'session-timeout').length
  return { roundMs, peak, slow, clamped, inconsistent, duplicate, timeouts }
}
/** §5 实测耗时五行；任一段缺失写「未完成」 */
export function renderPerfRows(run, spans) {
  const fmt = (ms) => (ms == null ? '未完成' : `${(ms / 60000).toFixed(1)} 分钟（${ms}ms）`)
  return [
    `| 整轮 | ${fmt(run?.durationMs)} | run.json |`,
    `| 理解度 | ${fmt(spans.understanding?.ms)} | understanding/timing |`,
    `| 执行度 | ${fmt(spans.execution?.ms)} | execution/timing |`,
    `| 复述 | ${fmt(spans.replay?.ms)} | execution/timing |`,
    `| 稳定性 | ${fmt(spans.stability?.ms)} | execution/timing |`,
  ].join('\n')
}
/** 活动轮的 run.json（含 finish 写入的 durationMs）；无轮或无 run.json 返回 null */
function activeRunMeta(root, rule) {
  const ptr = readPointer(root, rule)
  if (!ptr) return null
  return readJsonIf(join(root, ptr.reportDir, 'run.json'))
}
/** 单模型报告生成（spec §2.1）：--finish 与普通 CLI 共用，避免两套渲染逻辑（P2-27） */
export function generateReports({ root = REPO_ROOT, rule, outDir, model, outPath, result: preResult, fact: preFact }) {
  const cfg = locateConfig(root, rule)
  assertReady(cfg)
  const { cases, answers } = loadInputs(cfg)
  // result / fact 可由调用方复用（普通 CLI 已算过一次），避免同一批模型重复跑 scs eval 与事实核验
  const result = preResult ?? runEval(cfg, root).result
  const fact = preFact ?? factGate(root, cases, answers)
  const generatedAt = new Date().toISOString()
  mkdirSync(dirname(cfg.snapshot), { recursive: true })
  writeFileSync(cfg.snapshot, JSON.stringify({ rule, generatedAt, scsVersion: scsVersion(), inputs: {
    rule: relative(root, cfg.ruleFile).replace(/\\/g, '/'),
    commonCases: relative(root, cfg.commonCases).replace(/\\/g, '/'),
    cases: relative(root, cfg.cases).replace(/\\/g, '/'),
  }, ...result }, null, 2) + '\n')
  const out = outPath ?? reportPathFor(outDir, model)
  mkdirSync(dirname(out), { recursive: true })
  const renderedDir = dirname(out)
  // 轮次上下文独立于输出位置：--out 指自定义目录时，runId / run.json / budget.json 仍取自活动轮
  const ptr = readPointer(root, rule)
  const pointerDir = ptr?.reportDir && !ptr.abandoned ? join(root, ptr.reportDir) : null
  const contextDir = pointerDir && existsSync(pointerDir) ? pointerDir : renderedDir
  // 预算超限由本目录 budget.json 判定：--finish 与普通 CLI 同源，报告状态与积分行不会打架
  const budgetExceeded = budgetExceededOf(readJsonOrNull(join(contextDir, 'budget.json')))
  const contextRun = readJsonOrNull(join(contextDir, 'run.json'))
  const strict = contextRun?.strictIndependence === true
  // legacy = run.json 不存在或没有 strictIndependence 字段；显式 false 不算 legacy
  const legacy = !contextRun || !Object.prototype.hasOwnProperty.call(contextRun, 'strictIndependence')
  const runMeta = activeRunMeta(root, rule)
  // 段 ≤ 轮（spec §5.3）：渲染路径同样按轮窗口钳制；run.json 时间不全时不钳（legacy 放行）
  const winStart = Date.parse(contextRun?.startedAt ?? '')
  const winEnd = Date.parse(contextRun?.finishedAt ?? '')
  const segWindow = Number.isFinite(winStart) && Number.isFinite(winEnd) && winEnd > winStart ? { start: winStart, end: winEnd } : null
  const seg = segmentSpans({
    root,
    rule,
    modelId: model,
    roundId: basename(contextDir),
    now: runMeta?.finishedAt ? new Date(runMeta.finishedAt) : new Date(),
    legacy,
    window: segWindow,
  })
  const perfComplete = Boolean(runMeta?.durationMs > 0 && Object.values(seg.spans).every(Boolean))
  const independence = independenceSummary(collectIndependence(root, rule, model))
  const gates = roundGates(root, rule, contextDir)
  const md = renderReport({
    cfg, root, result, cases, answers, version: scsVersion(), generatedAt, snapshotPath: cfg.snapshot,
    model, modelId: model, fact, perfComplete, perfRows: renderPerfRows(runMeta, seg.spans),
    reportDir: contextDir, incomplete: seg.incomplete || budgetExceeded, independence, roundGates: gates,
  })
  writeFileSync(out, md)
  const overall = overallStatus(root, rule, result, fact, { modelId: model, perfComplete })
  const status = statusWithGates({
    strict,
    independence,
    incomplete: seg.incomplete || budgetExceeded,
    overall: overall.status,
    slow: gates.slow,
    inconsistent: gates.inconsistent,
  }).status
  return { out, status, ok: overall.ok && status !== 'INCOMPLETE', gates }
}
export function finishRun({ root = REPO_ROOT, rule, model, now = new Date() }) {
  const ptrFile = evalRunFile(root, rule)
  if (!existsSync(ptrFile)) throw failReport(2, '没有未完成轮：先跑 node scripts/rule-eval/eval/rule-report.mjs --init')
  const ptr = readJsonIf(ptrFile)
  if (ptr.finishedAt) throw failReport(2, '本轮已收尾：先跑 --init 开新轮')
  if (ptr.abandoned) throw failReport(2, '本轮已放弃：先跑 --init 开新轮')
  // 指纹门（spec §4.3）：先于预算门校验；旧 marker 无 generatorSha256 → legacy 跳过并记偏差
  const ruleText = join(rulesDir(root), `${rule}.md`)
  const sha = sha256Of(readFileSync(ruleText))
  const marker = readJsonIf(join(ruleDataDir(root, rule), 'rule-hash.json'))
  if (!marker || marker.sha256 !== sha) throw failReport(2, '规则正文已变：请重开本轮（--abandon 后 --init）')
  if (typeof marker.generatorSha256 === 'string') {
    let cur
    try {
      cur = generatorFingerprint(root).sha256
    } catch (e) {
      throw failReport(2, `生成器指纹无法计算：${e.message}`)
    }
    if (cur !== marker.generatorSha256) throw failReport(2, '生成逻辑已变：--abandon 后 rules:apply + 重签')
  } else {
    appendDeviation(join(ruleDataDir(root, rule), 'execution'), { kind: 'generator-fingerprint', note: '旧标记无 generatorSha256：跳过生成器门（legacy）' })
  }
  const budgetInfo = budgetGate({ root, rule })
  const state = classifyRule(loadRuleState(root, rule)).state
  if (!['evaluated-pass', 'evaluated-fail'].includes(state)) {
    throw failReport(2, `理解度 / 执行度判定未完成（当前状态 ${state}）：先生成判定再 --finish`)
  }
  let durationMs
  try {
    durationMs = durationMsOf(ptr.startedAt, now)
  } catch {
    throw failReport(2, '本轮开始时间非法（在未来或差值不为正）：--abandon 后 --init 重开')
  }
  const reportDir = join(root, ptr.reportDir)
  const runFile = join(reportDir, 'run.json')
  // 先成功生成报告，再落 finishedAt：报告失败时本轮保持未收尾，修复后可重试 --finish
  const originalRun = existsSync(runFile) ? readFileSync(runFile, 'utf8') : null
  writeJsonFile(runFile, { ...readJsonIf(runFile), finishedAt: now.toISOString(), durationMs, measure: 'wall-clock' })
  const targets = model ? [model] : completeModels(root, rule)
  const reports = []
  try {
    for (const m of targets) reports.push(generateReports({ root, rule, outDir: reportDir, model: m }))
  } catch (e) {
    if (originalRun === null) rmSync(runFile, { force: true })
    else writeFileSync(runFile, originalRun)
    throw failReport(2, `报告生成失败，本轮未收尾（修复后可重试 --finish）：${e.message}`)
  }
  // 报告已生成，收尾事实成立后再宣告预算超限：中途门失败时 stdout 不会假称已收尾
  if (budgetInfo.exceeded) console.log(`BUDGET_EXCEEDED：积分已用 ${budgetInfo.spent}/${budgetInfo.limit}；停止派发，按已落账证据收尾（报告标 INCOMPLETE）`)
  writeJsonFile(ptrFile, { ...ptr, finishedAt: now.toISOString() })
  // 版本级 index：挂 --finish 自动生成（FR-10）；写失败不破坏已生成报告，本轮仍可交付
  let indexFile = null
  try {
    indexFile = writeVersionIndex(root, rule, ptr.specVersion, now)
  } catch (e) {
    console.error(`版本级 index 生成失败（报告已生成，索引缺失）：${e.message}`)
  }
  return { reportDir, startedAt: ptr.startedAt, finishedAt: now.toISOString(), durationMs, reports, indexFile }
}
function parseArgs(argv) {
  const opts = { root: REPO_ROOT }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--rule') opts.rule = argv[++i]
    else if (a === '--root') opts.root = resolve(argv[++i])
    else if (a === '--out') opts.out = resolve(argv[++i])
    else if (a === '--model') opts.model = argv[++i]
    else if (a === '--spec-version') opts['spec-version'] = argv[++i]
    else if (a === '--init') opts.init = true
    else if (a === '--finish') opts.finish = true
    else if (a === '--reopen') opts.reopen = true
    else if (a === '--abandon') opts.abandon = true
    else if (a === '--add-credits') opts['add-credits'] = true
    else if (a === '--budget') opts.budget = argv[++i]
    else if (a === '--no-budget') opts['no-budget'] = true
    else if (a === '--credits') opts.credits = argv[++i]
    else if (a === '--session-id') opts['session-id'] = argv[++i]
    else if (a === '--estimated') opts.estimated = true
  }
  return opts
}
export function main(argv = process.argv.slice(2)) {
  try {
    const opt = parseArgs(argv)
    const modes = ['init', 'finish', 'reopen', 'abandon', 'add-credits'].filter((k) => opt[k])
    if (modes.length > 1) throw failReport(2, '--init / --finish / --reopen / --abandon / --add-credits 只能选一个')
    if (!opt.rule) throw failReport(2, '缺 --rule <规则 id>')
    if (modes.length === 1) {
      if (!opt.model) throw failReport(2, '--model 必填')
      if (opt.init) {
        if (opt['no-budget'] && opt.budget !== undefined) throw failReport(2, '--no-budget 与 --budget 互斥')
        const budget = opt.budget === undefined ? undefined : parseDecimalArg(opt.budget, '--budget')
        const r = initRun({ root: opt.root, rule: opt.rule, model: opt.model, specVersion: opt['spec-version'], budget, noBudget: opt['no-budget'] })
        console.log(`init=${relative(opt.root, r.reportDir).replace(/\\/g, '/')}${r.idempotent ? '（已完成轮，幂等返回）' : ''}`)
        return 0
      }
      if (opt.reopen) {
        if (opt['no-budget'] && opt.budget !== undefined) throw failReport(2, '--no-budget 与 --budget 互斥')
        const budget = opt.budget === undefined ? undefined : parseDecimalArg(opt.budget, '--budget')
        const r = reopenRun({ root: opt.root, rule: opt.rule, model: opt.model, specVersion: opt['spec-version'], budget, noBudget: opt['no-budget'] })
        console.log(`reopen=${relative(opt.root, r.reportDir).replace(/\\/g, '/')} from=${r.from}`)
        return 0
      }
      if (opt.abandon) {
        const r = abandonRun({ root: opt.root, rule: opt.rule })
        console.log(`abandon=${relative(opt.root, r.reportDir).replace(/\\/g, '/')}`)
        return 0
      }
      if (opt['add-credits']) {
        if (!opt['session-id']) throw failReport(2, '--session-id 必填')
        if (opt.credits === undefined) throw failReport(2, '--credits 必填')
        const credits = parseDecimalArg(opt.credits, '--credits')
        const r = addCredits({ root: opt.root, rule: opt.rule, sessionId: opt['session-id'], credits, estimated: opt.estimated })
        console.log(`credits=${r.spent}/${r.limit} session=${opt['session-id']}`)
        if (r.warn) console.log(`BUDGET_WARN：本轮积分已用 ${r.spent}/${r.limit}（≥90%）`)
        return 0
      }
      if (opt.budget !== undefined) {
        // --finish --budget n：覆盖本轮上限（budget.json 必须已存在）
        const n = parseDecimalArg(opt.budget, '--budget')
        const ptr = readPointer(opt.root, opt.rule)
        const bf = ptr?.reportDir ? budgetFileOf(opt.root, ptr.reportDir) : null
        if (!bf || !existsSync(bf)) throw failReport(2, '本轮未设预算：--finish --budget 需要 budget.json（--init 时给 --budget）')
        writeJsonFile(bf, { ...readJsonIf(bf), limit: n })
      }
      const r = finishRun({ root: opt.root, rule: opt.rule, model: opt.model })
      console.log(`finish=${relative(opt.root, r.reportDir).replace(/\\/g, '/')} durationMs=${r.durationMs}`)
      for (const rep of r.reports) console.log(`report=${relative(opt.root, rep.out).replace(/\\/g, '/')} status=${rep.status}`)
      // spec §4.1：--finish 只认 0 成功 / 2 前置缺失；评测结论由报告状态承载，不改本命令退出码
      return 0
    }
    const cfg = locateConfig(opt.root, opt.rule)
    assertReady(cfg)
    const { cases, answers } = loadInputs(cfg)
    const { result } = runEval(cfg, opt.root)
    const fact = factGate(opt.root, cases, answers)
    // 目标模型（spec 多模型 §4.3-2）：--model 给了只出该模型（不存在 exit 2）；不给则对每个数据完整的模型各出一份
    const evaluated = evaluatedModels(opt.root, opt.rule)
    let targets
    if (opt.model) {
      if (!evaluated.includes(opt.model)) {
        console.error(`--model ${opt.model} 在本轮数据中不存在（有数据的模型：${evaluated.join('、') || '无'}）`)
        return 2
      }
      targets = [opt.model]
    } else {
      targets = completeModels(opt.root, opt.rule)
      const skipped = evaluated.filter((m) => !targets.includes(m))
      for (const m of skipped) console.log(`skip=${m}（数据不完整：缺题或缺任务判定）`)
      if (!targets.length) {
        console.error('没有数据完整的模型可出报告')
        return 1
      }
    }
    const dir = opt.out ? dirname(opt.out) : resolveReportDir(opt.root, opt.rule)
    let allOk = true
    for (const model of targets) {
      const single = opt.out && targets.length === 1 ? opt.out : undefined
      const rep = generateReports({ root: opt.root, rule: opt.rule, outDir: dir, model, outPath: single, result, fact })
      console.log(`report=${relative(opt.root, rep.out).replace(/\\/g, '/')}`)
      console.log(`model=${model}`)
      console.log(`status=${rep.status}`)
      if (!rep.ok) allOk = false
    }
    console.log(`snapshot=${relative(opt.root, cfg.snapshot).replace(/\\/g, '/')}`)
    return allOk ? 0 : 1
  } catch (e) {
    console.error(e.message)
    return Number.isInteger(e.exitCode) ? e.exitCode : (e.code === 'NOT_READY' ? 2 : 1)
  }
}
const isCli = isMainModule(import.meta.url)
if (isCli) process.exit(main())