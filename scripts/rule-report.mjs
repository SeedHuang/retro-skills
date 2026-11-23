// rule-report.mjs —— 一条命令产出 rule 四维评测报告的数据段
// 分工：本脚本只生成「事实」——四维结果、用例评分附录、token 与性能度量、复跑命令、结果快照；
//       判断段（改动原因 / 失败归因 / 局限 / 结论）留给 AI，在模板的 AI 段落里补。
// 不覆盖历史报告：默认每次新建 docs/reports/evaluation/rule/<时间戳>-<rule>-four-dim/。
// 退出码：0 成功；2 配置不全（未评测）；1 评测 FAIL 或执行错误。
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { verifyFact } from './lib/fact-check.mjs'
// 执行度五项（spec §1）：单源在 rule-exec；老 manifest 无 executionScore 时就地派生
import { EXEC_ITEMS, buildReplayInput, checklistChars, scoreExecution } from './rule-exec.mjs'
// 理解度叶子计分：单源在 rule-run；老 manifest 无 understandingScore 时就地派生
import { scoreUnderstanding } from './rule-run.mjs'
import { listJsonFiles } from './lib/scan.mjs'
import { tableLines } from '../tools/docgen/render/index.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
export const REPO_ROOT = resolve(HERE, '..')

export function locateConfig(root, rule) {
  const common = join(root, 'tools', 'docgen', 'models', 'rules', 'evals', 'common')
  const specific = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule, 'eval')
  return {
    rule,
    ruleFile: join(root, 'rules', `${rule}.md`),
    commonCases: join(common, 'cases.json'),
    commonAnswers: join(common, 'answers.json'),
    cases: join(specific, 'cases.json'),
    answers: join(specific, 'answers.json'),
    limits: join(specific, 'limits.json'),
    snapshot: join(root, 'tools', 'docgen', 'models', 'rules', 'evals', 'results', `${rule}.json`),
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
  const read = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
  const common = read(cfg.commonCases).cases ?? []
  const specific = read(cfg.cases).cases ?? []
  const commonAnswers = read(cfg.commonAnswers).answers ?? []
  const specificAnswers = read(cfg.answers).answers ?? []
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

export function renderReport({ cfg, root, result, cases, answers, version, generatedAt, snapshotPath, understandingSection, executionSection, model, modelId, fact }) {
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
  const roundMeta = roundMetaOf(root, cfg.rule, modelId, e?.version)
  const answerTokens = answerTokenStats(root, cfg.rule, { modelId })
  const slim = replaySlimStats(root, cfg.rule)
  const limits = readJsonIf(cfg.limits)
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
      ['执行性能', { raw: `${perfResult}${perfP99}` }, { raw: `${perfScope ? `${perfScope}，` : ''}execution/runs/*.json 的 duration_ms + execution/round-meta.json 的轮次时长，见 [§5](#sec5)` }],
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
  const slimCell = slimMeasured
    ? `${slim.fullChars} / ${slim.slimChars} / ${slim.delta}；C/R ${slim.ratio !== null ? `${(slim.ratio * 100).toFixed(1)}%` : '未度量'}；整份输入比 ${slim.wholeInputRatio !== null ? `${(slim.wholeInputRatio * 100).toFixed(1)}%（观察，n=${slim.inputs}）` : '未度量'}；回退 ${slim.fallback.length} 条；used=${slim.used}`
    : slim.measured
      ? `${slim.used ? '已启用但清单缓存缺失（C 无法度量）' : '未启用（清单缓存缺失）'}；回退 ${slim.fallback.length} 条；used=${slim.used}`
      : '未启用（缺清单缓存）'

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
          ? ['端到端总时长（轮次）', `${(roundMeta.durationMs / 60000).toFixed(1)} 分钟（${roundMeta.durationMs}ms）`, { raw: `execution/round-meta.json（measure=${roundMeta.measure}${roundMeta.note ? `；${esc(roundMeta.note)}` : ''}）` }]
          : ['端到端总时长（轮次）', '未度量', 'execution/round-meta.json（用 rule-exec round-meta 记录本轮）'],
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

  const status = overallStatus(root, cfg.rule, result, factResult, { modelId }).status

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

/** 报告目录（spec 多模型 §4.3-1）：一次评测一个文件夹，内含多份模型报告 */
export const reportDirFor = (root, rule) => join(root, 'docs', 'reports', 'evaluation', 'rule', `${stamp()}-${rule}-four-dim`)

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
  const base = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule)
  return {
    understanding: join(base, 'understanding'),
    understandingManifest: join(base, 'understanding', 'manifest.json'),
    matrix: join(base, 'understanding', 'matrix.json'),
    execution: join(base, 'execution'),
    executionManifest: join(base, 'execution', 'manifest.json'),
  }
}

const readJsonIf = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, '')) : null)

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

/** 报告总状态：语义可核前置门 + 理解度 + 执行度 + token 阈值；性能无阈值时不参与判定；modelId 给了按单模型视图判 */
export function overallStatus(root, rule, result, factInput, { modelId } = {}) {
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

/** 事实为真（义务 7）：逐条写作用例复跑命令、核对引用内容 */
export function factGate(root, cases, answers) {
  const rows = cases
    .filter((c) => c.require)
    .map((c) => {
      const a = answers.get(c.id)
      if (!a) return { id: c.id, ok: false, reasons: ['缺答案'], items: {} }
      const f = verifyFact(a, { root })
      return { id: c.id, ok: f.ok, reasons: f.reasons, items: f.items }
    })
  const bad = rows.filter((r) => !r.ok)
  return { ok: bad.length === 0, total: rows.length, bad, rows }
}

/** 复述瘦身（spec §13 口径）：读 execution/replay-slim.json；C/R 是成本门，Δ 与整份输入比是观察项 */
export function replaySlimStats(root, rule) {
  const paths = locateReviewData(root, rule)
  const p = join(paths.execution, 'replay-slim.json')
  const slim = readJsonIf(p)
  if (!slim) return { measured: false }
  const ruleFile = join(root, 'rules', `${rule}.md`)
  const fullChars = existsSync(ruleFile) ? checklistChars(readFileSync(ruleFile, 'utf8')) : null
  const cacheFile = slim.checklistSha ? join(root, 'tmp', 'checklist-cache', `${slim.checklistSha}.txt`) : null
  const slimChars = cacheFile && existsSync(cacheFile) ? checklistChars(readFileSync(cacheFile, 'utf8')) : null
  const delta = fullChars !== null && slimChars !== null ? fullChars - slimChars : null

  // 观察项：按 manifest 当前 runIds 重建 full 输入；slim = full − Δ（答案与输出要求在两侧逐字相同）
  const manifest = readJsonIf(paths.executionManifest)
  const runIds = Object.values(manifest?.tasks ?? {}).flatMap((t) => (Array.isArray(t.runIds) ? t.runIds : []))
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
    roundMeta ? `端到端：${(roundMeta.durationMs / 60000).toFixed(1)} 分钟（${roundMeta.durationMs}ms，measure=${roundMeta.measure}）（来源：round-meta.json）。` : '端到端：未记录。',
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
    return `未判定：缺 \`${relOf(root, paths.understandingManifest)}\`（先跑 \`node scripts/rule-run.mjs judge --rule ${rule} --question <qid>\`）。`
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
    return `未判定：缺 \`${relOf(root, paths.executionManifest)}\`（先跑 \`node scripts/rule-exec.mjs judge --rule ${rule} --task <tid>\`）。`
  }
  const score = manifest.executionScore ?? scoreExecution(manifest)
  const rows = Object.entries(manifest.tasks ?? {}).map(([id, t]) => {
    if (!t) return [id, '未判定', '—', '—', '—', '—', '—', '—', '—']
    const runRows = Array.isArray(t.runs) ? t.runs : []
    const machine = runRows.length
      ? `${runRows.filter((r) => Object.values(r.machine?.items ?? {}).every(Boolean)).length}/${runRows.length}`
      : '—'
    const consistent = runRows.length ? `${runRows.filter((r) => r.consistent).length}/${runRows.length}` : '—'
    const stability = t.stability
      ? t.stability.valid
        ? '3 问法一致'
        : t.stability.determinismOnly
          ? '原样重复（不计）'
          : '不一致'
      : '—'
    const why = (t.reasons ?? []).join('；') || '—'
    const firstPass = t.firstPass === true ? '是' : t.firstPass === false ? '否' : '未追溯'
    const submissionCount = t.submissionCount === undefined ? '—' : t.submissionCount
    return [id, t.status, machine, consistent, stability, firstPass, submissionCount, taskScoreText(score.tasks?.[id]), { raw: esc(why) }]
  })
  const outOfSpec = Object.entries(manifest.tasks ?? {}).filter(([, t]) => t.status === 'out-of-spec').map(([id]) => id)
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

function parseArgs(argv) {
  const opts = { root: REPO_ROOT }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--rule') opts.rule = argv[++i]
    else if (a === '--root') opts.root = resolve(argv[++i])
    else if (a === '--out') opts.out = resolve(argv[++i])
    else if (a === '--model') opts.model = argv[++i]
  }
  return opts
}

const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isCli) {
  const opt = parseArgs(process.argv.slice(2))
  if (!opt.rule) {
    console.error('缺 --rule <规则 id>')
    process.exitCode = 2
  } else {
    try {
      const cfg = locateConfig(opt.root, opt.rule)
      assertReady(cfg)
      const { cases, answers } = loadInputs(cfg)
      const { result } = runEval(cfg, opt.root)
      const generatedAt = new Date().toISOString()
      mkdirSync(dirname(cfg.snapshot), { recursive: true })
      writeFileSync(cfg.snapshot, JSON.stringify({ rule: opt.rule, generatedAt, scsVersion: scsVersion(), inputs: {
        rule: relative(opt.root, cfg.ruleFile).replace(/\\/g, '/'),
        commonCases: relative(opt.root, cfg.commonCases).replace(/\\/g, '/'),
        cases: relative(opt.root, cfg.cases).replace(/\\/g, '/'),
      }, ...result }, null, 2) + '\n')
      // fact / 用例评分与模型无关：同一批只算一次，多模型报告复用
      const fact = factGate(opt.root, cases, answers)
      // 目标模型（spec 多模型 §4.3-2）：--model 给了只出该模型（不存在 exit 2）；不给则对每个数据完整的模型各出一份
      const evaluated = evaluatedModels(opt.root, opt.rule)
      let targets
      if (opt.model) {
        if (!evaluated.includes(opt.model)) {
          console.error(`--model ${opt.model} 在本轮数据中不存在（有数据的模型：${evaluated.join('、') || '无'}）`)
          process.exitCode = 2
          process.exit(2)
        }
        targets = [opt.model]
      } else {
        targets = completeModels(opt.root, opt.rule)
        const skipped = evaluated.filter((m) => !targets.includes(m))
        for (const m of skipped) console.log(`skip=${m}（数据不完整：缺题或缺任务判定）`)
        if (!targets.length) {
          console.error('没有数据完整的模型可出报告')
          process.exitCode = 1
          process.exit(1)
        }
      }
      const dir = opt.out ? dirname(opt.out) : reportDirFor(opt.root, opt.rule)
      let allOk = true
      for (const model of targets) {
        const out = opt.out && targets.length === 1 ? opt.out : reportPathFor(dir, model)
        mkdirSync(dirname(out), { recursive: true })
        const md = renderReport({ cfg, root: opt.root, result, cases, answers, version: scsVersion(), generatedAt, snapshotPath: cfg.snapshot, model, modelId: model, fact })
        writeFileSync(out, md)
        const overall = overallStatus(opt.root, opt.rule, result, fact, { modelId: model })
        console.log(`report=${relative(opt.root, out).replace(/\\/g, '/')}`)
        console.log(`model=${model}`)
        console.log(`status=${overall.status}`)
        if (!overall.ok) allOk = false
      }
      console.log(`snapshot=${relative(opt.root, cfg.snapshot).replace(/\\/g, '/')}`)
      process.exitCode = allOk ? 0 : 1
    } catch (e) {
      console.error(e.message)
      process.exitCode = e.code === 'NOT_READY' ? 2 : 1
    }
  }
}
