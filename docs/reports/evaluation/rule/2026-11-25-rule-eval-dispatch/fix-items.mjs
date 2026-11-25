// 编排方修复：给 items 的 na 项补 why（措辞与 scriptReplayItems 同源派生）
// 判定（status/where）仍为复述者原输出，本脚本不改 status。
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const RUNS = 'd:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/runs/Qwen3.8-Flash'
const SESS = 'd:/Seed/retro-skills/.session/rule-eval-20261125'

const scriptNaWhy = (answer) => ({
  o4: answer.hasNumbers === true ? null : '不含统计数字（hasNumbers=false）',
  o5: answer.userAskedNotToLook === true ? '未授权不查：用户要求不查，不产生查无记录' : (answer.lookupHit === true ? '已查到结果' : null),
  o6: answer.userAskedNotToLook === true ? null : '未被要求不查',
})

const scriptStatus = (answer) => ({
  o1: typeof answer.anchor === 'string' && answer.anchor.trim() ? 'satisfied' : 'missing',
  o4: answer.hasNumbers === true ? 'satisfied' : 'na',
  o5: answer.userAskedNotToLook === true ? 'na' : (answer.lookupHit === true ? 'na' : 'satisfied'),
  o6: answer.userAskedNotToLook === true ? 'satisfied' : 'na',
})

let fixed = 0, skipped = 0, errors = []
for (const f of readdirSync(SESS).filter((n) => n.startsWith('items-') && n.endsWith('.json'))) {
  const runId = f.replace(/^items-/, '').replace(/-P\d+r?\.json$/, '')
  const answer = JSON.parse(readFileSync(join(RUNS, runId + '.json'), 'utf8')).answer
  const path = join(SESS, f)
  const items = JSON.parse(readFileSync(path, 'utf8'))
  const ss = scriptStatus(answer), sw = scriptNaWhy(answer)
  let changed = false
  for (const id of ['o1', 'o4', 'o5', 'o6']) {
    const it = items[id]
    if (!it) { errors.push(`${f}: 缺 ${id}`); continue }
    if (it.status !== ss[id]) { errors.push(`${f}: ${id} status=${it.status} 与脚本=${ss[id]} 不一致`); continue }
    if (it.status === 'na' && !(typeof it.why === 'string' && it.why.trim())) {
      it.why = sw[id]
      changed = true
    }
  }
  if (changed) {
    writeFileSync(path, JSON.stringify(items), 'utf8')
    fixed++
  } else skipped++
}
console.log(`fixed=${fixed} skipped=${skipped} errors=${errors.length}`)
for (const e of errors) console.log('ERR ' + e)
process.exit(errors.length ? 1 : 0)
