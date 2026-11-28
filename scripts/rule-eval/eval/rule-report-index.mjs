import { maybePrintHelp } from '../../common/lib/cli-entry.mjs';
import { SPECS } from '../../common/lib/cli-specs.mjs';
if (maybePrintHelp(SPECS['rule-report-index'], import.meta.url)) process.exit(0);

// 一次评测内的总结 index：同一文件夹里至少 3 个模型时才生成
// 用法：node scripts/rule-eval/eval/rule-report-index.mjs --dir docs/reports/evaluation/rule/<stamp>-<rule>-four-dim
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { md, link } from '@seedhuang/retro-skills-utils/markdown'
import { readJsonIf } from '@seedhuang/retro-skills-utils/fs/json'
function parseArgs(argv) {
  const o = { minModels: 3 }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--dir') o.dir = resolve(argv[++i])
    else if (a === '--min-models') o.minModels = Number(argv[++i]) || 3
    else throw new Error(`未知参数：${a}`)
  }
  if (!o.dir) throw new Error('必须给 --dir <评测文件夹>')
  return o
}
const pct = (n, d) => (d ? `${((n / d) * 100).toFixed(1)}%` : '—')
function main() {
  const o = parseArgs(process.argv.slice(2))
  const cross = readJsonIf(join(o.dir, 'cross-model', 'cross-model.json')) ?? readJsonIf(join(o.dir, 'cross-model.json'))
  const fourDim = readdirSync(o.dir)
    .filter((n) => n.startsWith('rule-four-dim-report-') && n.endsWith('.md'))
    .sort()
  const reports = readdirSync(o.dir).filter((n) => n.endsWith('.md'))
  const models = new Set(fourDim.map((n) => n.slice('rule-four-dim-report-'.length, -'.md'.length)))
  for (const m of cross?.models ?? []) models.add(m.model)
  const list = [...models]
  if (list.length < o.minModels) {
    console.log(`models=${list.length} < ${o.minModels}，跳过 index.md（${list.join('、') || '无'}）`)
    return
  }
  const rows = list.map((id) => {
    const m = (cross?.models ?? []).find((x) => x.model === id)
    const total = m?.rows?.length ?? 0
    const ok = (m?.rows ?? []).filter((r) => r.match).length
    return [id, total || '—', total ? ok : '—', total ? pct(ok, total) : '—']
  })
  const crossPath = existsSync(join(o.dir, 'cross-model', 'cross-model-report.md'))
    ? 'cross-model/cross-model-report.md'
    : existsSync(join(o.dir, 'cross-model-report.md'))
      ? 'cross-model-report.md'
      : null
  const doc = md()
    .h1(`评测总结（${basename(o.dir)}）`)
    .blank()
    .notes(`生成：${new Date().toISOString()}｜模型数：${list.length}`)
    .notes(`模型：${list.join('、')}`)
    .blank()
    .h2('1 产物')
    .blank()
    .bullets([...fourDim.map((n) => link(n, n)), ...(crossPath ? [link('跨模型对照', crossPath)] : [])])
    .blank()
    .h2('2 模型一致率')
    .blank()
  if (rows.length) doc.table({ headers: ['模型', '已答', '与键一致', '一致率'], rows })
  else doc.bullets(['暂无跨模型数据'])
  const text = doc
    .blank()
    .notes('`—` 表示该模型未走跨模型采集；主模型的结论见上面的四维报告。')
    .blank()
    .h2('3 结论与提醒')
    .blank()
    .bullets([
      '主四维结论以四维报告为准；跨模型只做审计，不改主 manifest。',
      '模型会更新：下一轮请至少换 1 个与本次不同的模型。',
      '本 index 由 `scripts/rule-eval/eval/rule-report-index.mjs` 生成，勿手改。',
    ])
    .blank()
    .toString()
  writeFileSync(join(o.dir, 'index.md'), text)
  console.log(`index=${join(o.dir, 'index.md').replace(/\\/g, '/')}`)
  console.log(`models=${list.length}`)
}
try {
  main()
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}