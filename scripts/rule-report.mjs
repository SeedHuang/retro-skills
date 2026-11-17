// rule-report.mjs —— 一条命令产出 rule 四维评测报告的数据段
// 分工：本脚本只生成「事实」——分数、逐题结果、R4 度量、复跑命令、结果快照；
//       判断段（改动原因 / 失败归因 / 局限 / 结论）留给 AI，在模板的 AI 段落里补。
// 不覆盖历史报告：默认每次新建 docs/reports/evaluation/rule/<时间戳>-<rule>-four-dim/。
// 退出码：0 成功；2 配置不全（未评测）；1 评测 FAIL 或执行错误。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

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

export function renderReport({ cfg, root, result, cases, answers, version, generatedAt, snapshotPath, understandingSection, executionSection }) {
  const template = readFileSync(join(root, 'skills', 'rule-eval', 'assets', 'report-template.md'), 'utf8')
  const d = result.dimensions
  const scopes = result.byScope ?? {}
  const m = result.metrics
  const total = cases.length
  const judgeCount = cases.filter((c) => c.expect).length
  const writeCount = cases.filter((c) => c.require).length

  const dimLine = (k, name) => `| ${name} | ${d[k].passed}/${d[k].total} | 机器判定，逐题见 §2 |`
  const resultTable = [
    '| 维度 | 通过 | 说明 |',
    '|---|---|---|',
    dimLine('R1', 'R1 理解力'),
    dimLine('R2', 'R2 形式执行'),
    dimLine('R3', 'R3 锚可解析'),
    m ? `| R4 成本 | ${m.tokensUpper}${existsSync(cfg.limits) ? ` / ${JSON.parse(readFileSync(cfg.limits, 'utf8')).tokensUpper ?? '—'}` : ''} | 字符 ${m.chars} / 行 ${m.lines} |` : '| R4 成本 | 未度量 | 未给 --file |',
  ].join('\n')

  const countByScope = {
    common: cases.filter((c) => c.scope === 'common').length,
    specific: cases.filter((c) => c.scope === 'specific').length,
  }
  const scopeRow = (k, label) => {
    const s = scopes[k]
    if (!s) return `| ${label} | — | — | — | — |`
    return `| ${label} | ${countByScope[k]} | ${s.R1.total ? `${s.R1.passed}/${s.R1.total}` : '—'} | ${s.R2.total ? `${s.R2.passed}/${s.R2.total}` : '—'} | ${s.R3.total ? `${s.R3.passed}/${s.R3.total}` : '—'} |`
  }
  const scopeTable = [
    '| 范围 | 用例数 | R1 | R2 | R3 |',
    '|---|---|---|---|---|',
    scopeRow('common', 'common（公共覆盖点）'),
    scopeRow('specific', 'specific（本 rule 专属）'),
    `| 合计 | ${total} | ${d.R1.passed}/${d.R1.total} | ${d.R2.passed}/${d.R2.total} | ${d.R3.passed}/${d.R3.total} |`,
  ].join('\n')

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

  const status = overallStatus(root, cfg.rule, result).status

  return template
    .replaceAll('{{rule}}', cfg.rule)
    .replaceAll('{{totalCases}}', String(total))
    .replaceAll('{{judgeCount}}', String(judgeCount))
    .replaceAll('{{writeCount}}', String(writeCount))
    .replaceAll('{{generatedAt}}', generatedAt)
    .replaceAll('{{ruleFile}}', rel(cfg.ruleFile))
    .replaceAll('{{scsVersion}}', version)
    .replaceAll('{{snapshotPath}}', rel(snapshotPath))
    .replaceAll('{{status}}', status)
    .replaceAll('{{resultTable}}', resultTable)
    .replaceAll('{{scopeTable}}', scopeTable)
    .replaceAll('{{perCaseJudge}}', judgeRows.join('\n'))
    .replaceAll('{{perCaseWrite}}', writeRows.join('\n'))
    .replaceAll('{{understandingSection}}', understandingSection ?? buildUnderstandingSection(root, cfg.rule))
    .replaceAll('{{executionSection}}', executionSection ?? buildExecutionSection(root, cfg.rule))
    .replaceAll('{{rerunCommand}}', rerun)
}

const pad = (n) => String(n).padStart(2, '0')
export function stamp(d = new Date()) {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
}

export function defaultReportPath(root, rule) {
  return join(root, 'docs', 'reports', 'evaluation', 'rule', `${stamp()}-${rule}-four-dim`, 'rule-four-dim-report.md')
}

/** 库内题库/任务数据的位置（理解力 + 执行力） */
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

/** 报告总状态：旧四维 + 理解力 + 执行力 全部 pass 才算 PASS；缺 manifest 记未判定 */
export function overallStatus(root, rule, result) {
  const paths = locateReviewData(root, rule)
  const u = readJsonIf(paths.understandingManifest)
  const e = readJsonIf(paths.executionManifest)
  const parts = []
  if (!result.ok) parts.push(`旧四维 FAIL ${(result.failures ?? []).length}`)
  if (!u) parts.push('理解力未判定')
  else if (u.overall !== 'pass') parts.push(`理解力 ${u.overall}（pass ${u.statusCounts?.pass ?? 0} / 共 ${Object.keys(u.questions ?? {}).length}）`)
  if (!e) parts.push('执行力未判定')
  else if (e.overall !== 'pass') parts.push(`执行力 ${e.overall}`)
  return parts.length === 0 ? { ok: true, status: 'PASS' } : { ok: false, status: `FAIL（${parts.join('；')}）` }
}
const normAnswer = (a) => JSON.stringify([...new Set((a ?? []).map(String))].sort())
const relOf = (root, p) => relative(root, p).replace(/\\/g, '/')

/** 理解力段：读 understanding/manifest.json + runs/ + matrix.json（spec §3.7） */
export function buildUnderstandingSection(root, rule) {
  const paths = locateReviewData(root, rule)
  const manifest = readJsonIf(paths.understandingManifest)
  if (!manifest) {
    return `未判定：缺 \`${relOf(root, paths.understandingManifest)}\`（先跑 \`node scripts/rule-run.mjs judge --rule ${rule} --question <qid>\`）。`
  }
  const rows = Object.entries(manifest.questions ?? {}).map(([id, q]) => {
    const runs = (q.runIds ?? []).map((rid) => readJsonIf(join(paths.understanding, 'runs', `${rid}.json`))).filter(Boolean)
    const distinctContexts = new Set(runs.map((r) => r.contextId)).size === 3
    const three = runs.length === 3 && distinctContexts && new Set(runs.map((r) => normAnswer(r.answer))).size === 1
    const evidence = (q.runIds ?? []).map((rid) => `\`runs/${rid}.json\``).join('<br>') || '—'
    return `| ${id} | ${q.status} | ${three ? '是' : '否'} | ${q.attempts ?? '—'} | ${evidence} |`
  })
  const matrix = readJsonIf(paths.matrix)
  const cov = matrix?.coverage
  const coverage = cov
    ? `${cov.covered ?? '—'}/${cov.leaves ?? '—'}（${Number.isFinite(cov.rate) ? `${(cov.rate * 100).toFixed(1)}%` : '—'}）`
    : '未生成 matrix.json'
  const uncalibrated = Object.values(manifest.questions ?? {}).filter((q) => q.status === '未校准').length
  return [
    `> 数据：\`${relOf(root, paths.understandingManifest)}\`；3/3 = 三份独立上下文、答案归一化后一致。`,
    '',
    '| 题号 | 状态 | 3/3 | attempts | 证据 |',
    '|---|---|---|---|---|',
    ...(rows.length ? rows : ['| — | 未判定 | — | — | — |']),
    '',
    `- 整体：${manifest.overall}`,
    `- 覆盖率（叶子口径）：${coverage}`,
    `- 未校准题数：${uncalibrated}`,
    `- skipped：${(manifest.skipped ?? []).length ? manifest.skipped.join('、') : '无'}`,
  ].join('\n')
}

/** 执行力段：读 execution/manifest.json（spec §3.7） */
export function buildExecutionSection(root, rule) {
  const paths = locateReviewData(root, rule)
  const manifest = readJsonIf(paths.executionManifest)
  if (!manifest) {
    return `未判定：缺 \`${relOf(root, paths.executionManifest)}\`（先跑 \`node scripts/rule-exec.mjs judge --rule ${rule} --task <tid>\`）。`
  }
  const rows = Object.entries(manifest.tasks ?? {}).map(([id, t]) => {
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
    return `| ${id} | ${t.status} | ${machine} | ${consistent} | ${stability} | ${esc(why)} |`
  })
  const outOfSpec = Object.entries(manifest.tasks ?? {}).filter(([, t]) => t.status === 'out-of-spec').map(([id]) => id)
  return [
    `> 数据：\`${relOf(root, paths.executionManifest)}\`；机器项（8 项：结构项 1–6 + 单锚 + 锚可解析）= 全过份数/份数，自证+复述 = 逐义务一致的 run 份数/份数。`,
    '',
    '| 任务 | 状态 | 机器项 | 自证+复述 | 稳定性 | 说明 |',
    '|---|---|---|---|---|---|',
    ...(rows.length ? rows : ['| — | 未判定 | — | — | — | — |']),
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
      const out = opt.out ?? defaultReportPath(opt.root, opt.rule)
      mkdirSync(dirname(out), { recursive: true })
      const md = renderReport({ cfg, root: opt.root, result, cases, answers, version: scsVersion(), generatedAt, snapshotPath: cfg.snapshot })
      writeFileSync(out, md)
      console.log(`report=${relative(opt.root, out).replace(/\\/g, '/')}`)
      console.log(`snapshot=${relative(opt.root, cfg.snapshot).replace(/\\/g, '/')}`)
      const overall = overallStatus(opt.root, opt.rule, result)
      console.log(`status=${overall.status}`)
      process.exitCode = overall.ok ? 0 : 1
    } catch (e) {
      console.error(e.message)
      process.exitCode = e.code === 'NOT_READY' ? 2 : 1
    }
  }
}
