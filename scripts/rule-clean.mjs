// 清理 rule 评测的执行产物（理解度 runs / 执行度 runs·submissions·replays / 清单 / 快照 / 缓存 / 报告）
//
// 默认只预演（dry-run）；加 --yes 才真删。保护项（题面、叶子、矩阵、任务、答案键、limits）永不删。
// 用法：
//   node scripts/rule-clean.mjs --rule <id> --all                    # 预演：清掉该 rule 的全部执行产物
//   node scripts/rule-clean.mjs --rule <id> --all --yes               # 真删
//   node scripts/rule-clean.mjs --rule <id> --model DeepSeek-V4.1-Flash --yes   # 只删该模型
//   可选：--cache（连带清 tmp 缓存，仅 --all 生效）、--reports（连带删报告）、--root <路径>（测试用）
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')

const CACHE_DIRS = [
  'checklist-cache',
  'replay-inputs',
  'replay-inputs-full',
  'replay-slim-items',
  'replay-slim-items-v2',
  'replays-slim-v1',
  'slim-judge',
]

function parseArgs(argv) {
  const o = { rule: 'evidence-before-conclusion', models: [], all: false, yes: false, reports: false, cache: false, root: REPO }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--rule') o.rule = argv[++i]
    else if (a === '--model') o.models.push(...String(argv[++i]).split(',').map((s) => s.trim()).filter(Boolean))
    else if (a === '--all') o.all = true
    else if (a === '--yes') o.yes = true
    else if (a === '--reports') o.reports = true
    else if (a === '--cache') o.cache = true
    else if (a === '--root') o.root = resolve(argv[++i])
    else throw new Error(`未知参数：${a}`)
  }
  if (!o.all && !o.models.length) throw new Error('必须给 --all 或 --model <modelId>（避免误删）')
  if (o.all && o.models.length) throw new Error('--all 与 --model 不能同时给')
  return o
}

const isDir = (p) => existsSync(p) && statSync(p).isDirectory()
const isFile = (p) => existsSync(p) && statSync(p).isFile()
const listDirs = (p) => (isDir(p) ? readdirSync(p).filter((f) => isDir(join(p, f))) : [])
const listFiles = (p) => (isDir(p) ? readdirSync(p).filter((f) => isFile(join(p, f))) : [])
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const writeJson = (p, v) => writeFileSync(p, `${JSON.stringify(v, null, 2)}\n`)
const rel = (root, p) => relative(root, p).replace(/\\/g, '/')

function countFiles(p) {
  if (isFile(p)) return 1
  if (!isDir(p)) return 0
  return readdirSync(p).reduce((n, f) => n + countFiles(join(p, f)), 0)
}

function main() {
  const o = parseArgs(process.argv.slice(2))
  const dataRoot = join(o.root, 'tools', 'docgen', 'models', 'rules', 'jsons', o.rule)
  if (!isDir(dataRoot)) throw new Error(`找不到 rule 数据目录：${rel(o.root, dataRoot)}`)

  const keepLower = o.models.map((m) => m.toLowerCase())
  const modelMatch = (name) => o.all || keepLower.includes(name.toLowerCase())
  const targets = [] // { path, kind: 'dir'|'file', bucket }
  const deletedRunIds = new Set()
  const add = (path, kind, bucket) => {
    if (!existsSync(path)) return
    targets.push({ path, kind, bucket })
  }

  // 1) 理解度 runs：<版本>/<模型>/
  const uRuns = join(dataRoot, 'understanding', 'runs')
  for (const ver of listDirs(uRuns)) {
    for (const model of listDirs(join(uRuns, ver))) {
      if (!modelMatch(model)) continue
      const mp = join(uRuns, ver, model)
      for (const f of listFiles(mp)) deletedRunIds.add(f.replace(/\.json$/, ''))
      add(mp, 'dir', '理解度 runs')
    }
  }

  // 2) 执行度 runs：<日期>/<模型>/ 与 submissions：<版本>/<模型>/
  for (const bucket of ['runs', 'submissions']) {
    const base = join(dataRoot, 'execution', bucket)
    for (const ver of listDirs(base)) {
      for (const model of listDirs(join(base, ver))) {
        if (!modelMatch(model)) continue
        const mp = join(base, ver, model)
        if (bucket === 'runs') for (const f of listFiles(mp)) deletedRunIds.add(f.replace(/\.json$/, ''))
        add(mp, 'dir', `执行度 ${bucket}`)
      }
    }
  }

  // 3) 复述：按被删 runId 精确匹配（兼容平铺与两级「轮次/模型」目录，递归）
  if (deletedRunIds.size) {
    const walkReplays = (dir) => {
      if (!isDir(dir)) return
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, e.name)
        if (e.isDirectory()) walkReplays(p)
        else if (e.isFile() && e.name.endsWith('.json') && e.name !== 'README.md') {
          const id = e.name.replace(/-R\d+\.json$/, '').replace(/\.json$/, '')
          if (deletedRunIds.has(id)) add(p, 'file', '复述')
        }
      }
    }
    for (const dir of [join(dataRoot, 'execution', 'replays'), join(dataRoot, 'execution', 'replays-slim')]) walkReplays(dir)
  }

  // 4) 清单与派生文件
  const understandingManifest = join(dataRoot, 'understanding', 'manifest.json')
  const executionManifest = join(dataRoot, 'execution', 'manifest.json')
  const replaySlim = join(dataRoot, 'execution', 'replay-slim.json')
  const snapshot = join(o.root, 'tools', 'docgen', 'models', 'rules', 'evals', 'results', `${o.rule}.json`)

  if (o.all) {
    // 全量：清单直接移除，下次 judge 重建
    add(understandingManifest, 'file', '清单')
    add(executionManifest, 'file', '清单')
    add(replaySlim, 'file', '清单')
    add(snapshot, 'file', '结果快照')
    // 版本批次元数据 round.json（模型无关）
    for (const ver of listDirs(uRuns)) add(join(uRuns, ver, 'round.json'), 'file', '清单')
    // A/B 审计证据（spec §3.5）：跨模型、按版本对命名；仅全量清理时移除，--model 保留以便事后审计
    const execHome = join(dataRoot, 'execution')
    for (const f of listFiles(execHome)) if (/^ab-.+\.json$/.test(f)) add(join(execHome, f), 'file', 'ab 证据')
  }

  // 5) 端到端总时长：--all 整文件删；--model 只裁 models[modelId] 键（删空则删文件）
  const roundMeta = join(dataRoot, 'execution', 'round-meta.json')
  if (o.all) {
    add(roundMeta, 'file', 'round-meta')
  } else if (isFile(roundMeta)) {
    const j = readJson(roundMeta)
    const drop = o.models.filter((m) => Object.prototype.hasOwnProperty.call(j.models ?? {}, m))
    if (drop.length) targets.push({ path: roundMeta, kind: 'prune', bucket: 'round-meta', files: Object.keys(j.models).length === drop.length ? 1 : 0 })
  }

  // 6) 缓存（仅 --all + --cache；缓存与模型无关）
  if (o.all && o.cache) {
    for (const d of CACHE_DIRS) add(join(o.root, 'tmp', d), 'dir', '缓存')
  }

  // 7) 报告（--reports 才动）
  if (o.reports) {
    const repRoot = join(o.root, 'docs', 'reports', 'evaluation', 'rule')
    for (const folder of listDirs(repRoot)) {
      if (!folder.endsWith(`-${o.rule}-four-dim`)) continue
      const fp = join(repRoot, folder)
      if (o.all) {
        add(fp, 'dir', '报告')
        continue
      }
      for (const f of listFiles(fp)) {
        if (f.startsWith('rule-four-dim-report-') && modelMatch(f.slice('rule-four-dim-report-'.length).replace(/\.md$/, ''))) {
          add(join(fp, f), 'file', '报告')
        }
      }
      add(join(fp, 'cross-model.json'), 'file', '报告（待裁剪）')
    }
  }

  // 汇总
  const byBucket = new Map()
  for (const t of targets) {
    const cur = byBucket.get(t.bucket) ?? { n: 0, files: 0 }
    cur.n += 1
    cur.files += t.kind === 'prune' ? (t.files ?? 0) : countFiles(t.path)
    byBucket.set(t.bucket, cur)
  }
  const totalFiles = [...byBucket.values()].reduce((n, v) => n + v.files, 0)

  console.log(`${o.yes ? '删除' : '预演（dry-run，未删除）'}：rule=${o.rule}｜范围=${o.all ? '全部模型' : o.models.join(',')}｜root=${rel(REPO, o.root) || '.'}`)
  for (const [bucket, v] of byBucket) console.log(`  ${bucket}：${v.n} 项 / ${v.files} 个文件`)
  console.log(`  合计：${targets.length} 项 / ${totalFiles} 个文件`)
  if (!o.yes) {
    console.log('提示：加 --yes 才会真删；加 --cache 连带清缓存（仅 --all）；加 --reports 连带删报告。')
    return
  }

  // 执行删除（prune 项只裁键，由 pruneRoundMeta 处理，不整文件删）
  for (const t of targets) if (t.kind !== 'prune') rmSync(t.path, { recursive: true, force: true })
  // 清掉删空的版本目录（不删 base 本身）；replays 两级目录也一并修剪
  for (const base of [uRuns, join(dataRoot, 'execution', 'runs'), join(dataRoot, 'execution', 'submissions'), join(dataRoot, 'execution', 'replays')]) pruneEmptyDirs(base)

  // 按模型裁剪清单（--all 已整份删除，无需裁剪）；--model 时同时裁 manifest 的模型键（spec 多模型 §4.4）
  if (!o.all && (deletedRunIds.size || o.models.length)) {
    pruneUnderstanding(understandingManifest, deletedRunIds, o.models)
    pruneExecution(executionManifest, deletedRunIds, o.models)
    pruneRoundMeta(roundMeta, o.models)
    pruneCrossModel(o.root, o.rule, keepLower, o.reports)
  }

  // 保护项自检：确认 authored 配置仍在
  const protectedFiles = [
    join(dataRoot, 'understanding', 'leaves.json'),
    join(dataRoot, 'understanding', 'questions.json'),
    join(dataRoot, 'understanding', 'matrix.json'),
    join(dataRoot, 'understanding', 'question.md'),
    join(dataRoot, 'understanding', 'runs', 'contexts.json'),
    join(dataRoot, 'understanding', 'runs', 'fact-c06.json'),
    join(dataRoot, 'execution', 'tasks.json'),
    join(dataRoot, 'eval', 'cases.json'),
    join(dataRoot, 'eval', 'answers.json'),
  ]
  const missing = protectedFiles.filter((p) => !existsSync(p))
  console.log(`保护项：${protectedFiles.length - missing.length}/${protectedFiles.length} 完好${missing.length ? `（缺 ${missing.map((p) => rel(o.root, p)).join('、')}）` : ''}`)
  console.log(`已删除 ${targets.length} 项 / ${totalFiles} 个文件。`)
}

/** 递归删除空目录（base 本身保留） */
function pruneEmptyDirs(base) {
  if (!isDir(base)) return
  for (const d of listDirs(base)) {
    const p = join(base, d)
    pruneEmptyDirs(p)
    if (readdirSync(p).length === 0) rmSync(p, { recursive: true, force: true })
  }
}

/** 理解度清单：剔除已删 runId；byModel 结构按模型裁键、某题全模型删光 → 整题置 null（spec 多模型 §4.4）；旧单值结构沿用原语义 */
function pruneUnderstanding(manifestPath, deletedRunIds, deletedModels = []) {
  if (!isFile(manifestPath)) return
  const j = readJson(manifestPath)
  const modelSet = new Set(deletedModels)
  let touched = 0
  for (const [qid, q] of Object.entries(j.questions ?? {})) {
    if (!q) continue
    if (q.models) {
      // byModel：删掉的模型直接裁键；留下的模型若 runIds 命中已删 run 也重置
      for (const [m, entry] of Object.entries(q.models)) {
        if (modelSet.has(m)) {
          delete q.models[m]
          touched += 1
          continue
        }
        const before = (entry.runIds ?? []).length
        entry.runIds = (entry.runIds ?? []).filter((id) => !deletedRunIds.has(id))
        if (entry.runIds.length !== before) {
          touched += 1
          entry.attempts = entry.runIds.length
          entry.status = null
          entry.statusEvidence = {}
          entry.hesitant = false
          entry.frozen = false
          entry.reasons = ['已清理 run，待重判']
        }
      }
      if (Object.keys(q.models).length === 0) {
        j.questions[qid] = null
        touched += 1
      }
      continue
    }
    const before = (q.runIds ?? []).length
    q.runIds = (q.runIds ?? []).filter((id) => !deletedRunIds.has(id))
    if (q.runIds.length === before) continue
    touched += 1
    q.attempts = q.runIds.length
    q.status = null
    q.statusEvidence = {}
    q.hesitant = false
    q.frozen = false
    q.reasons = ['已清理 run，待重判']
  }
  if (!touched) return
  const qs = Object.values(j.questions ?? {}).filter(Boolean)
  const counts = {}
  for (const q of qs) {
    for (const entry of Object.values(q.models ?? { x: q })) {
      const k = entry.status ?? 'pending'
      counts[k] = (counts[k] ?? 0) + 1
    }
  }
  // byModel 结构：顶层不写混算 statusCounts（计数按模型派生）；旧单值结构沿用顶层计数
  if (!qs.some((q) => q.models)) j.statusCounts = counts
  j.models = j.models ?? {}
  for (const m of deletedModels) delete j.models[m]
  j.overall = qs.length > 0 && qs.every((q) => Object.values(q.models ?? {}).every((e) => e.status === 'pass')) ? 'pass' : 'fail'
  writeJson(manifestPath, j)
  console.log(`理解度清单：${touched} 处已重置/裁键`)
}

/** 执行度清单：剔除已删 run；byModel 按模型裁键、全模型删光 → 整任务置 null；旧单值结构沿用原语义 */
function pruneExecution(manifestPath, deletedRunIds, deletedModels = []) {
  if (!isFile(manifestPath)) return
  const j = readJson(manifestPath)
  const modelSet = new Set(deletedModels)
  let touched = 0
  for (const [tid, t] of Object.entries(j.tasks ?? {})) {
    if (!t) continue
    if (t.models) {
      for (const [m, entry] of Object.entries(t.models)) {
        if (modelSet.has(m)) {
          delete t.models[m]
          touched += 1
          continue
        }
        const before = (entry.runIds ?? []).length
        entry.runIds = (entry.runIds ?? []).filter((id) => !deletedRunIds.has(id))
        entry.runs = (entry.runs ?? []).filter((r) => !deletedRunIds.has(r.runId))
        if (entry.runIds.length !== before) {
          touched += 1
          entry.status = null
          entry.stability = null
          entry.firstPass = null
          entry.reasons = ['已清理 run，待重判']
        }
      }
      if (Object.keys(t.models).length === 0) {
        j.tasks[tid] = null
        touched += 1
      }
      continue
    }
    const before = (t.runIds ?? []).length
    t.runIds = (t.runIds ?? []).filter((id) => !deletedRunIds.has(id))
    t.runs = (t.runs ?? []).filter((r) => !deletedRunIds.has(r.runId))
    if (t.runIds.length === before) continue
    touched += 1
    t.status = null
    t.stability = null
    t.firstPass = null
    t.reasons = ['已清理 run，待重判']
  }
  if (!touched) return
  const ts = Object.values(j.tasks ?? {}).filter(Boolean)
  const counts = {}
  for (const t of ts) {
    for (const entry of Object.values(t.models ?? { x: t })) {
      const k = entry.status ?? 'pending'
      counts[k] = (counts[k] ?? 0) + 1
    }
  }
  if (!ts.some((t) => t.models)) j.statusCounts = counts
  j.models = j.models ?? {}
  for (const m of deletedModels) delete j.models[m]
  j.overall = ts.length > 0 && ts.every((t) => Object.values(t.models ?? {}).every((e) => e.status === 'pass')) ? 'pass' : 'fail'
  delete j.executionScore
  writeJson(manifestPath, j)
  console.log(`执行度清单：${touched} 处已重置/裁键`)
}

/** 轮次总时长：按模型裁 models 键；删空则删整个文件 */
function pruneRoundMeta(roundMetaPath, deletedModels = []) {
  if (!isFile(roundMetaPath)) return
  const j = readJson(roundMetaPath)
  let touched = 0
  for (const m of deletedModels) {
    if (!Object.prototype.hasOwnProperty.call(j.models ?? {}, m)) continue
    delete j.models[m]
    touched += 1
  }
  if (!touched) return
  if (Object.keys(j.models).length === 0) {
    rmSync(roundMetaPath, { force: true })
    console.log('round-meta：已清空并删除')
  } else {
    writeJson(roundMetaPath, j)
    console.log(`round-meta：${touched} 项已裁键`)
  }
}

/** 跨模型作答卷：按模型剔除；空了就删文件 */
function pruneCrossModel(root, rule, keepLower, reports) {
  if (!reports) return
  const repRoot = join(root, 'docs', 'reports', 'evaluation', 'rule')
  for (const folder of listDirs(repRoot)) {
    if (!folder.endsWith(`-${rule}-four-dim`)) continue
    const p = join(repRoot, folder, 'cross-model.json')
    if (!isFile(p)) continue
    const j = readJson(p)
    const models = (j.models ?? []).filter((m) => !keepLower.includes(String(m.model).toLowerCase()))
    if (models.length === (j.models ?? []).length) continue
    if (!models.length) {
      rmSync(p, { force: true })
      rmSync(join(repRoot, folder, 'cross-model-report.md'), { force: true })
      console.log('跨模型作答卷：已清空并删除')
    } else {
      j.models = models
      writeJson(p, j)
      console.log(`跨模型作答卷：保留 ${models.length} 个模型（cross-model-report.md 已过期，需重跑 report 重生成）`)
    }
  }
}

main()
