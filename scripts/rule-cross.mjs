// 跨模型对照（审计用，不写主 runs/、不改 manifest）
//
// 唯一原始作答卷 = <评测文件夹>/cross-model.json，按模型分节（models[].rows）；不产生逐题散文件，数据区不留档。
// 模型来源：以 agent 当前能调用的模型为准，不假设本机有本地模型。
// 子命令：
//   packet 默认路径：导出题面，交给 agent 当前可调用的模型作答：
//          node scripts/rule-cross.mjs packet --model <模型 id> --out tmp/<模型 id>.md
//   ingest 收回作答（模型可以是任何来源，填真实模型 id 即可），按模型覆盖写进 cross-model.json 并顺带重生成报告：
//          node scripts/rule-cross.mjs ingest --model <模型 id> --file tmp/<模型 id>.json --out <评测文件夹>
//   run    仅当本机装了 Ollama 时可用：
//          node scripts/rule-cross.mjs run --models a,b --out <评测文件夹>
//   report 汇总 cross-model.json 里全部模型的作答，生成 cross-model-report.md：
//          node scripts/rule-cross.mjs report --out <评测文件夹>
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractJsonObject } from './rule-report.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')
const OLLAMA = process.env.OLLAMA_ENDPOINT ?? 'http://127.0.0.1:11434/api/chat'
const OLLAMA_TAGS = OLLAMA.replace(/\/api\/chat$/, '/api/tags')

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const norm = (a) => JSON.stringify([...new Set((a ?? []).map(String))].sort())
const safe = (s) => String(s).replace(/[^A-Za-z0-9._-]+/g, '-')
// 本地 Ollama 串行排队，并发收益有限；可用 RULE_CROSS_CONCURRENCY 调整
const CONCURRENCY = Math.max(1, Number(process.env.RULE_CROSS_CONCURRENCY ?? 4))

/** 有限并发映射：结果按输入顺序落位 */
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length)
  let i = 0
  const worker = async () => {
    while (i < items.length) {
      const idx = i++
      out[idx] = await fn(items[idx], idx)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return out
}

function parseArgs(argv) {
  const [sub, ...rest] = argv
  const o = { sub, rule: 'evidence-before-conclusion', models: [], limit: 0 }
  for (let i = 0; i < rest.length; i += 1) {
    const a = rest[i]
    if (a === '--rule') o.rule = rest[++i]
    else if (a === '--models') o.models = String(rest[++i]).split(',').map((x) => x.trim()).filter(Boolean)
    else if (a === '--model') o.model = rest[++i]
    else if (a === '--file') o.file = resolve(rest[++i])
    else if (a === '--out') o.out = resolve(rest[++i])
    else if (a === '--limit') o.limit = Number(rest[++i]) || 0
    else throw new Error(`未知参数：${a}`)
  }
  if (!['run', 'packet', 'ingest', 'report'].includes(o.sub)) throw new Error('子命令只许 run / packet / ingest / report')
  return o
}

// 题库目录（只读：questions.json / question.md）；作答与报告一律走 o.out，不在数据区留档
const bank = (rule) => join(REPO, 'tools', 'docgen', 'models', 'rules', 'jsons', rule, 'understanding')

/** 从 question.md 取「规则正文 + 指定题」 */
function questionPrompt(md, qid) {
  const head = md.split('## 题目')[0]
  const block = md.split(/^### /m).find((x) => x.startsWith(`${qid}（`))
  if (!block) throw new Error(`question.md 缺 ${qid}`)
  return `${head}\n\n### ${block.trim()}\n\n只回答 ${qid} 这一题。只输出 JSON：{"id":"${qid}","answer":["..."],"confidence":"确定"或"犹豫"}。不要输出其他文字。`
}

async function chat(model, user) {
  const res = await fetch(OLLAMA, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: false,
      format: 'json',
      options: { temperature: 0, seed: 42 },
      messages: [
        { role: 'system', content: '你是一个没有仓库上下文的读者，只根据给出的规则与题目作答。只输出 JSON，不要解释。' },
        { role: 'user', content: user },
      ],
    }),
    signal: AbortSignal.timeout(600000),
  })
  if (!res.ok) throw new Error(`Ollama ${res.status}：${(await res.text()).slice(0, 200)}`)
  const j = await res.json()
  return String(j.message?.content ?? '')
}

function parseAnswer(text, qid) {
  const obj = extractJsonObject(text)
  const item = Array.isArray(obj.answers) ? obj.answers.find((x) => x.id === qid) ?? obj.answers[0] : obj
  const answer = item?.answer
  if (!Array.isArray(answer)) throw new Error(`返回缺 answer：${text.slice(0, 120)}`)
  return { answer: answer.map(String), confidence: item.confidence ?? '未给' }
}

function resultOf(model, c, parsed, extra = {}) {
  return { model, qid: c.id, key: c.answer, ...parsed, match: norm(parsed.answer) === norm(c.answer), ...extra }
}

// 唯一原始作答卷：<评测文件夹>/cross-model.json，按模型分节；同模型再 ingest/run 时整节覆盖，不追加散文件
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

function upsertModel(per, model, rows) {
  const found = per.find((m) => m.model === model)
  if (found) found.rows = rows
  else per.push({ model, rows })
}

async function assertOllama() {
  try {
    const res = await fetch(OLLAMA_TAGS, { signal: AbortSignal.timeout(3000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
  } catch (e) {
    throw new Error(`本机无可用 Ollama（${OLLAMA_TAGS}）：${e.message}；本机没有本地模型时改用 packet / ingest，用 agent 当前可调用的模型作答`)
  }
}

async function runOllama(o) {
  if (!o.models.length) throw new Error('run 需要 --models（本机 Ollama 模型）；本机没有本地模型时改用 packet / ingest')
  if (!o.out) throw new Error('run 必须给 --out <本次评测文件夹>（作答与报告都落在该文件夹根）')
  await assertOllama()
  const base = bank(o.rule)
  const qdoc = readJson(join(base, 'questions.json'))
  const md = readFileSync(join(base, 'question.md'), 'utf8')
  const cases = (qdoc.cases ?? []).slice(0, o.limit || undefined)
  const per = loadPer(o.out)
  for (const model of o.models) {
    const rows = await mapLimit(cases, CONCURRENCY, async (c) => {
      try {
        const raw = await chat(model, questionPrompt(md, c.id))
        const parsed = parseAnswer(raw, c.id)
        return resultOf(model, c, parsed, { raw })
      } catch (e) {
        return resultOf(model, c, { answer: [], confidence: '未给' }, { parseError: e.message, raw: '' })
      }
    })
    for (const row of rows) {
      console.log(`${model} ${row.qid} ${row.match ? 'OK' : 'MISS'} ${JSON.stringify(row.answer)}`)
      if (row.parseError) console.log(`${model} ${row.qid} ERROR ${row.parseError.slice(0, 80)}`)
    }
    upsertModel(per, model, rows)
  }
  savePer(o.out, per, o.rule)
  return report(o)
}

function packet(o) {
  if (!o.model) throw new Error('packet 必须给 --model')
  const base = bank(o.rule)
  const md = readFileSync(join(base, 'question.md'), 'utf8')
  const out = o.out ?? join(REPO, 'tmp', `cross-${safe(o.model)}.md`)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, `> 目标模型：${o.model}\n> 把本文件全文发给该模型；只接收一个 JSON 对象。\n\n${md}`)
  console.log(`packet=${out.replace(/\\/g, '/')}`)
}

function ingest(o) {
  if (!o.model || !o.file) throw new Error('ingest 必须给 --model 与 --file')
  if (!o.out) throw new Error('ingest 必须给 --out <本次评测文件夹>（作答与报告都落在该文件夹根）')
  const base = bank(o.rule)
  const qdoc = readJson(join(base, 'questions.json'))
  const cases = qdoc.cases ?? []
  const text = readFileSync(o.file, 'utf8')
  let obj
  try {
    obj = JSON.parse(text)
  } catch {
    obj = extractJsonObject(text)
  }
  const list = Array.isArray(obj) ? obj : (obj.answers ?? [obj])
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
  upsertModel(per, o.model, rows)
  savePer(o.out, per, o.rule)
  return report(o)
}

function report(o) {
  if (!o.out) throw new Error('必须给 --out <本次评测文件夹>（一份评测的所有报告要落在同一文件夹根）')
  const base = bank(o.rule)
  const qdoc = readJson(join(base, 'questions.json'))
  const cases = qdoc.cases ?? []
  const per = loadPer(o.out)
  if (!per.length) throw new Error(`${rowsPath(o.out)} 不存在或没有作答；先跑 ingest / run`)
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
    return `| ${model} | ${status} | ${rows.length}/${cases.length} | ${ok} | ${rows.length ? ((ok / rows.length) * 100).toFixed(1) : '—'}% |`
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
      pairRows.push(`| ${a.model} vs ${b.model} | ${shared.length} | ${agree} | ${((agree / shared.length) * 100).toFixed(1)}% |`)
    }
  }
  const detail = qOrder.map((id) => {
    const q = byQ.get(id)
    const cells = modelIds.map((m) => {
      const c = q.cells?.[m]
      return c ? `${c.match ? '✓' : '✗'} ${JSON.stringify(c.answer)}` : '—'
    })
    return `| ${id} | ${JSON.stringify(q.key)} | ${cells.join(' | ')} |`
  })
  const disagreements = per.flatMap(({ model, rows }) => rows.filter((r) => !r.match).map((r) => ({ model, ...r })))
  const generatedAt = new Date().toISOString()
  const md = [
    `# rule 跨模型对照（${o.rule}）`,
    '',
    `> 生成：${generatedAt}｜口径：审计用，不改主理解力 15/15 结论`,
    `> 模型：${modelIds.join('、')}｜每题 1 次｜Ollama 路径温度 0 / seed 42，packet·ingest 按各模型默认`,
    '',
    '## 1 模型登记与一致率',
    '',
    '| 模型 | 状态 | 已答 | 与键一致 | 一致率 |',
    '|---|---|---|---|---|',
    ...perModel,
    '',
    '## 2 模型两两一致率',
    '',
    ...(pairRows.length ? ['| 模型对 | 共同题数 | 答案相同 | 一致率 |', '|---|---|---|---|', ...pairRows] : ['- 暂无可比的两个模型']),
    '',
    '## 3 逐题对照',
    '',
    `| 题 | 答案键 | ${modelIds.join(' | ')} |`,
    `|---|---|${modelIds.map(() => '---').join('|')}|`,
    ...detail,
    '',
    '## 4 分歧题',
    '',
    ...(disagreements.length
      ? disagreements.map((r) => `- ${r.qid} / ${r.model}：键 ${JSON.stringify(r.key)}，答 ${JSON.stringify(r.answer)}${r.parseError ? `（${r.parseError}）` : ''}`)
      : ['- 无']),
    '',
    '## 5 局限',
    '',
    '- 每个模型只跑 1 次，分歧不代表稳定；温度 0 也不保证完全确定。',
    '- 各模型来源与能力不同（本地 / 云端 / agent 当前模型），不一致不等于答案键错，只作歧义候选。',
    '- 本报告不写 `understanding/runs/`，不影响主 manifest。',
    '',
    '## 6 提醒',
    '',
    '- 模型来源以 agent 当前可调用的为准：没有本地模型时走 packet / ingest；下一轮请至少换 1 个与已用模型不同的模型。',
    '- 原始作答只有一份：`cross-model.json`（按模型分节），同模型再 ingest/run 整节覆盖；本报告由它汇总生成。',
    '',
  ].join('\n')
  mkdirSync(o.out, { recursive: true })
  writeFileSync(join(o.out, 'cross-model-report.md'), md)
  console.log(`report=${o.out.replace(/\\/g, '/')}`)
  console.log(`models=${modelIds.length} done=${per.filter((p) => p.rows.length === cases.length).length}`)
  console.log('提醒：模型会更新，下一轮请换用不同的模型；原始作答随 --out 归档在本文件夹内。')
}

async function main() {
  const o = parseArgs(process.argv.slice(2))
  if (o.sub === 'run') return runOllama(o)
  if (o.sub === 'packet') return packet(o)
  if (o.sub === 'ingest') return ingest(o)
  return report(o)
}

main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
