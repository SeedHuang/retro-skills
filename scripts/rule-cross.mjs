// 跨模型对照（审计用，不写主 runs/、不改 manifest）
//
// 唯一原始作答卷 = <评测文件夹>/cross-model.json，按模型分节（models[].rows）；不产生逐题散文件，数据区不留档。
// 模型来源：只用 agent 当前能调用的模型（用户切换 IDE 模型）；禁止本地模型（Ollama 等），脚本不设本地推理通道。
// 子命令：
//   packet 默认路径：导出题面，交给 agent 当前可调用的模型作答：
//          node scripts/rule-cross.mjs packet --model <modelId> --out tmp/<modelId>.md
//   ingest 收回作答（填真实模型 id），按模型覆盖写进 cross-model.json 并顺带重生成报告：
//          node scripts/rule-cross.mjs ingest --model <modelId> --file tmp/<modelId>.json --out <评测文件夹>
//   report 汇总 cross-model.json 里全部模型的作答，生成 cross-model-report.md：
//          node scripts/rule-cross.mjs report --out <评测文件夹>
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractJsonObject } from './rule-report.mjs'
import { durationMsOf, readStart, stampStart } from './lib/timing.mjs'
import { appendDeviation } from './lib/deviations.mjs'
import { md } from '../tools/docgen/render/index.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')

const fail = (exitCode, message) => Object.assign(new Error(message), { exitCode })
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const norm = (a) => JSON.stringify([...new Set((a ?? []).map(String))].sort())
const safe = (s) => String(s).replace(/[^A-Za-z0-9._-]+/g, '-')

function parseArgs(argv) {
  const [sub, ...rest] = argv
  const o = { sub, rule: 'evidence-before-conclusion', root: REPO }
  for (let i = 0; i < rest.length; i += 1) {
    const a = rest[i]
    if (a === '--rule') o.rule = rest[++i]
    else if (a === '--model') o.model = rest[++i]
    else if (a === '--file') o.file = resolve(rest[++i])
    else if (a === '--out') o.out = resolve(rest[++i])
    else if (a === '--root') o.root = resolve(rest[++i])
    else throw new Error(`未知参数：${a}`)
  }
  if (!['packet', 'ingest', 'report'].includes(o.sub)) throw new Error('子命令只许 packet / ingest / report（没有 run：禁止本地模型，作答一律走 agent 当前可调用的模型）')
  return o
}

// 题库目录（只读：questions.json / question.md）；作答与报告一律走 o.out，不在数据区留档
const bank = (rule, root = REPO) => join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule, 'understanding')
const execDirOf = (o) => join(o.root, 'tools', 'docgen', 'models', 'rules', 'jsons', o.rule, 'execution')

function resultOf(model, c, parsed, extra = {}) {
  return { model, qid: c.id, key: c.answer, ...parsed, match: norm(parsed.answer) === norm(c.answer), ...extra }
}

// 唯一原始作答卷：<评测文件夹>/cross-model.json，按模型分节；同模型再 ingest 时整节覆盖，不追加散文件
const rowsPath = (out) => join(out, 'cross-model.json')

function loadPer(out) {
  const p = rowsPath(out)
  if (!existsSync(p)) return []
  const j = readJson(p)
  return Array.isArray(j.models) ? j.models : []
}

function savePer(out, per, rule) {
  mkdirSync(out, { recursive: true })
  writeFileSync(rowsPath(out), `${JSON.stringify({ rule, generatedAt: new Date().toISOString(), models: per }, null, 2)}\n`)
}

function upsertModel(per, model, rows, extra = {}) {
  const found = per.find((m) => m.model === model)
  if (found) Object.assign(found, extra, { rows })
  else per.push({ model, rows, ...extra })
}

function packet(o) {
  if (!o.model) throw new Error('packet 必须给 --model')
  const base = bank(o.rule, o.root)
  const questionText = readFileSync(join(base, 'question.md'), 'utf8')
  const out = o.out ?? join(o.root, 'tmp', `cross-${safe(o.model)}.md`)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, `> 目标模型：${o.model}\n> 把本文件全文发给该模型；只接收一个 JSON 对象。\n\n${questionText}`)
  // 跨模型开始时间（spec §4.2 / AC14）：ingest 只认这里写的 startedAt
  stampStart(execDirOf(o), `cross-${o.model}`, { kind: 'cross', model: o.model })
  console.log(`packet=${out.replace(/\\/g, '/')}`)
}

function ingest(o) {
  if (!o.model || !o.file) throw new Error('ingest 必须给 --model 与 --file')
  if (!o.out) throw new Error('ingest 必须给 --out <本次评测文件夹>（作答与报告都落在该文件夹根）')
  const base = bank(o.rule, o.root)
  const qdoc = readJson(join(base, 'questions.json'))
  const cases = qdoc.cases ?? []
  const text = readFileSync(o.file, 'utf8')
  let obj
  try {
    obj = JSON.parse(text)
  } catch {
    obj = extractJsonObject(text)
  }
  // 形状必须显式合规：数组或 {answers:[...]}；其余一律拒绝，不做「当成单条」的静默兜底
  let list
  if (Array.isArray(obj)) list = obj
  else if (Array.isArray(obj?.answers)) list = obj.answers
  else throw new Error(`ingest 文件形状不对：需要 [{id,answer,...}] 或 {"answers":[...]}；收到 ${JSON.stringify(obj)?.slice(0, 120)}`)
  if (!list.length) throw new Error('ingest 文件没有任何作答')
  // 开始时间缺失 → exit 2（spec §5.3 / AC14）；形状错误仍按原有 1 处理
  const stamp = readStart(execDirOf(o), `cross-${o.model}`)
  if (!stamp) {
    appendDeviation(execDirOf(o), { kind: 'missing-start', model: o.model, next: `node scripts/rule-cross.mjs packet --model ${o.model} --rule ${o.rule}` })
    throw fail(2, `缺跨模型开始时间：先跑 node scripts/rule-cross.mjs packet --model ${o.model} --rule ${o.rule}`)
  }
  let durationMs
  try {
    durationMs = durationMsOf(stamp.startedAt)
  } catch {
    throw fail(2, '跨模型开始时间非法（在未来或差值不为正）：重新跑 packet')
  }
  const per = loadPer(o.out)
  const rows = []
  for (const c of cases) {
    const item = list.find((x) => x?.id === c.id) ?? (list.length === 1 && cases.length === 1 ? list[0] : null)
    if (!item) {
      rows.push(resultOf(o.model, c, { answer: [], confidence: '未给' }, { parseError: '未提供该题' }))
      console.log(`${o.model} ${c.id} MISS 未提供`)
      continue
    }
    const parsed = { answer: (item.answer ?? []).map(String), confidence: item.confidence ?? '未给' }
    const row = resultOf(o.model, c, parsed)
    rows.push(row)
    console.log(`${o.model} ${c.id} ${row.match ? 'OK' : 'MISS'} ${JSON.stringify(parsed.answer)}`)
  }
  upsertModel(per, o.model, rows, { durationMs })
  savePer(o.out, per, o.rule)
  return report(o)
}

function report(o) {
  if (!o.out) throw new Error('必须给 --out <本次评测文件夹>（一份评测的所有报告要落在同一文件夹根）')
  const base = bank(o.rule, o.root)
  const qdoc = readJson(join(base, 'questions.json'))
  const cases = qdoc.cases ?? []
  const per = loadPer(o.out)
  if (!per.length) throw new Error(`${rowsPath(o.out)} 不存在或没有作答；先跑 ingest`)
  const modelIds = per.map((p) => p.model)
  const qOrder = cases.map((c) => c.id)
  const byQ = new Map(qOrder.map((id) => [id, { id, key: cases.find((c) => c.id === id)?.answer ?? [] }]))
  for (const { model, rows } of per) for (const r of rows) {
    const q = byQ.get(r.qid)
    if (q) (q.cells ??= {})[model] = r
  }
  const perModel = per.map(({ model, rows }) => {
    const ok = rows.filter((r) => r.match).length
    const status = rows.length === cases.length ? 'done' : rows.length ? 'partial' : 'pending'
    return [model, status, `${rows.length}/${cases.length}`, ok, rows.length ? `${((ok / rows.length) * 100).toFixed(1)}%` : '—']
  })
  const pairRows = []
  for (let i = 0; i < per.length; i += 1) {
    for (let j = i + 1; j < per.length; j += 1) {
      const a = per[i]
      const b = per[j]
      const shared = qOrder.filter((id) => a.rows.some((r) => r.qid === id) && b.rows.some((r) => r.qid === id))
      if (!shared.length) continue
      const agree = shared.filter((id) => {
        const ra = a.rows.find((r) => r.qid === id)
        const rb = b.rows.find((r) => r.qid === id)
        return norm(ra.answer) === norm(rb.answer)
      }).length
      pairRows.push([`${a.model} vs ${b.model}`, shared.length, agree, `${((agree / shared.length) * 100).toFixed(1)}%`])
    }
  }
  const detail = qOrder.map((id) => {
    const q = byQ.get(id)
    const cells = modelIds.map((m) => {
      const c = q.cells?.[m]
      return c ? `${c.match ? '✓' : '✗'} ${JSON.stringify(c.answer)}` : '—'
    })
    return [id, JSON.stringify(q.key), ...cells]
  })
  const disagreements = per.flatMap(({ model, rows }) => rows.filter((r) => !r.match).map((r) => ({ model, ...r })))
  const generatedAt = new Date().toISOString()
  const doc = md()
    .h1(`rule 跨模型对照（${o.rule}）`)
    .blank()
    .notes(`生成：${generatedAt}｜口径：审计用，不改主理解度 15/15 结论`)
    .notes(`模型：${modelIds.join('、')}｜每题 1 次｜作答走 agent 当前可调用的模型（packet / ingest）`)
    .blank()
    .h2('1 模型登记与一致率')
    .blank()
    .table({ headers: ['模型', '状态', '已答', '与键一致', '一致率'], rows: perModel })
    .blank()
    .h2('2 模型两两一致率')
    .blank()
  if (pairRows.length) doc.table({ headers: ['模型对', '共同题数', '答案相同', '一致率'], rows: pairRows })
  else doc.bullets(['暂无可比的两个模型'])
  doc
    .blank()
    .h2('3 逐题对照')
    .blank()
    .table({ headers: ['题', '答案键', ...modelIds], rows: detail })
    .blank()
    .h2('4 分歧题')
    .blank()
  if (disagreements.length) {
    doc.bullets(disagreements.map((r) => `${r.qid} / ${r.model}：键 ${JSON.stringify(r.key)}，答 ${JSON.stringify(r.answer)}${r.parseError ? `（${r.parseError}）` : ''}`))
  } else {
    doc.bullets(['无'])
  }
  const text = doc
    .blank()
    .h2('5 局限')
    .blank()
    .bullets([
      '每个模型只跑 1 次，分歧不代表稳定；不同模型默认温度不同，不保证完全确定。',
      '各模型来源与能力不同（agent 当前可调用的模型），不一致不等于答案键错，只作歧义候选。',
      '本报告不写 `understanding/runs/`，不影响主 manifest。',
    ])
    .blank()
    .h2('6 提醒')
    .blank()
    .bullets([
      '禁止本地模型（Ollama 等）：作答一律走 packet / ingest + 用户切换的 IDE 模型；下一轮请至少换 1 个与已用模型不同的模型。',
      '原始作答只有一份：`cross-model.json`（按模型分节），同模型再 ingest 整节覆盖；本报告由它汇总生成。',
    ])
    .blank()
    .toString()
  mkdirSync(o.out, { recursive: true })
  writeFileSync(join(o.out, 'cross-model-report.md'), text)
  console.log(`report=${o.out.replace(/\\/g, '/')}`)
  console.log(`models=${modelIds.length} done=${per.filter((p) => p.rows.length === cases.length).length}`)
  console.log('提醒：模型会更新，下一轮请换用不同的模型；原始作答随 --out 归档在本文件夹内。')
}

async function main() {
  const o = parseArgs(process.argv.slice(2))
  if (o.sub === 'packet') return packet(o)
  if (o.sub === 'ingest') return ingest(o)
  return report(o)
}

main().catch((e) => {
  console.error(e.message)
  process.exitCode = Number.isInteger(e.exitCode) ? e.exitCode : 1
})
