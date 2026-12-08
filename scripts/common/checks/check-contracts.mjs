// 契约门（spec S-1…S-4 / V-1 / V-2）：六栏齐 + 正反例可跑；只读，不写盘。
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { parseArgs, finish, fail } from './check-cli.mjs'

const COLUMNS = ['语义', '值域', '必填空值', '来源', '失败码', '正反例']
const CARDS = {
  agent: ['triggers', 'duty', 'capability', 'boundary'],
  rule: ['triggers', 'obligation', 'definition', 'landing', 'body'],
}
// 契约卡只声明 owner / required，不抄字面量（S-3）：出现这些串即视为「卡内抄了实现」
const CARD_FORBIDDEN = ['、或', '{items}', '不用于：', 'separators']
// 值形态判据：字符串值只能是 id / 枚举 / 数字 / 引用，标点与布局枚举不算
const VALUE_FORBIDDEN = ['、或', '{', '；', '不用于：']
const STRUCT_VALUE = new Set(['template', 'separators', 'layout', 'space', 'none'])

const cardFile = (root, carrier, slot) => join(root, 'data/docgen/models/contracts', carrier, `${slot}.md`)

export function readCard(root, carrier, slot) {
  const file = cardFile(root, carrier, slot)
  if (!existsSync(file)) return null
  const text = readFileSync(file, 'utf8')
  const columns = [...text.matchAll(/^\|\s*([^|]+?)\s*\|/gm)].map((m) => m[1])
  const fm = Object.fromEntries([...text.matchAll(/^([a-zA-Z]+):\s*(.+)$/gm)].map((m) => [m[1], m[2].trim()]))
  const examples = [...text.matchAll(/`(fixtures\/contracts\/[^`]+)`/g)].map((m) => m[1])
  return { file, text, columns, fm, examples }
}

export function isDataShaped(v) {
  if (v === null) return true
  if (typeof v === 'number' || typeof v === 'boolean') return true
  if (typeof v === 'string') return !VALUE_FORBIDDEN.some((f) => v.includes(f)) && !STRUCT_VALUE.has(v)
  if (Array.isArray(v)) return v.every(isDataShaped)
  if (typeof v === 'object') {
    return Object.entries(v).every(([k, x]) => !STRUCT_VALUE.has(k) && isDataShaped(x))
  }
  return false
}

// 槽级值域：在通用形态之上补该槽自己的最小值域（如 triggers 的 id 必须是 kebab-case）
const SLOT_RULES = {
  triggers: (v) => Array.isArray(v) && v.length > 0 && v.every((t) => typeof t.id === 'string' && /^[a-z][a-z0-9-]*$/.test(t.id)),
  duty: (v) => typeof v === 'object' && v !== null,
  // 卡面值域为 `capabilities[]`，实体按模型字段形态承载即 `{ capabilities: [...] }`；卡面「一旦出现就必须 ≥1 项」两处都要加长度
  capability: (v) => (Array.isArray(v)
    ? v.length > 0
    : (typeof v === 'object' && v !== null && Array.isArray(v.capabilities) && v.capabilities.length > 0)),
  boundary: (v) => typeof v === 'object' && v !== null,
  obligation: (v) => Array.isArray(v) && v.every((o) => typeof o.id === 'string' && o.id.length > 0),
  definition: (v) => Array.isArray(v) && v.every((o) => typeof o.term === 'string' && o.term.length > 0),
  landing: (v) => typeof v === 'object' && v !== null && typeof v.target === 'string' && v.target.length > 0,
  body: (v) => typeof v === 'object' && v !== null,
}

const slotOk = (slot, value) => isDataShaped(value) && (SLOT_RULES[slot] ? SLOT_RULES[slot](value) : true)

export function scan(root, carrier, { run = false } = {}) {
  const codes = { CONTRACT_MISSING: 0, CONTRACT_EXAMPLE_FAIL: 0 }
  for (const slot of CARDS[carrier]) {
    const card = readCard(root, carrier, slot)
    if (!card) { codes.CONTRACT_MISSING += 1; continue }
    codes.CONTRACT_MISSING += COLUMNS.filter((c) => !card.columns.includes(c)).length
    if (!card.fm.owner || !card.fm.required) codes.CONTRACT_MISSING += 1
    if (CARD_FORBIDDEN.some((f) => card.text.includes(f))) codes.CONTRACT_MISSING += 1
    if (!run) continue
    const good = card.examples.find((p) => p.endsWith('/good.json'))
    const bad = card.examples.find((p) => p.endsWith('/bad.json'))
    if (!good || !bad) { codes.CONTRACT_EXAMPLE_FAIL += 1; continue }
    const ok = (rel) => {
      const p = join(root, 'scripts/common/checks', rel)
      if (!existsSync(p)) return false
      return slotOk(slot, JSON.parse(readFileSync(p, 'utf8')).value)
    }
    if (!ok(good) || ok(bad)) codes.CONTRACT_EXAMPLE_FAIL += 1
  }
  return codes
}

if (isMainModule(import.meta.url)) {
  try {
    const a = parseArgs(process.argv.slice(2), { carrier: true, run: true })
    const codes = scan(a.root, a.carrier, { run: a.run })
    finish({
      codes,
      required: ['CONTRACT_MISSING', 'CONTRACT_EXAMPLE_FAIL'],
      report: a.report,
      // 本器的扫描单元是「卡」，seats_scanned 取该载体的应有卡数（agent 4 / rule 5）
      seatCount: CARDS[a.carrier].length,
      scope: `data/docgen/models/contracts/${a.carrier}/**`,
    })
  } catch (e) {
    fail(e)
  }
}
