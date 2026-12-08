// 单源门（spec S-12 / S-18 / S-25 / S-28 / V-4…V-6）：两处同源 + 内容在代码 + 跨席同义副本。只读。
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { parseArgs, finish, fail, seatsOf, modelOf } from './check-cli.mjs'

// 债 1/2/3/4/5 的字面量指纹（研究稿 §6.1）：迁出前逐条命中，B3 后必须为 0
const DEBT_PATTERNS = ['，逐条', '写回 ', '只记入评审账本，不写文件', '当需要通读长文并交出可核对的原文与行号', '；不用于：']

export function contentInCode(root) {
  const p = join(root, 'src/docgen/models/shared/operators.ts')
  if (!existsSync(p)) return DEBT_PATTERNS.length
  const text = readFileSync(p, 'utf8')
  return DEBT_PATTERNS.filter((s) => text.includes(s)).length
}

/** 两处同源：跑仓内渲染入口的只读比对（`generate --check`），无漂移 = exit 0 */
export function renderDrift(root, carrier) {
  // root 须先解析成绝对路径：`--root` 允许相对路径（如 `tmp/tc-core-rollout/tc019`），
  // 而子进程的 cwd 已是该目录，相对脚本路径会再拼一层 → 拿到 ENOENT 被误记成「1 处漂移」
  const base = resolve(root)
  const r = spawnSync(process.execPath, [join(base, 'src/docgen/builders/cli.ts'), 'generate', '--kind', carrier, '--check'], { cwd: base, encoding: 'utf8' })
  if (r.error || r.status === null) return 1
  // CLI 的 `baseline n/m` 是定值回显（`src/docgen/builders/cli.ts:240` 恒打 N/N），席级差异只体现在退出码，
  // 故按退出码折算：0 → 0 漂移；非 0 → 记 1（该门的判据是「有没有漂移」，不是「漂了几席」）
  return r.status === 0 ? 0 : 1
}

const HAN = /[\u4e00-\u9fa5]/g
export function sameTextAcrossSeats(root, carrier) {
  const owner = new Map()
  const collect = (v, seat) => {
    if (typeof v === 'string') {
      const han = (v.match(HAN) ?? []).length
      if (v.length >= 12 && han >= 4 && !/[.\/、]/.test(v)) {
        if (!owner.has(v)) owner.set(v, new Set())
        owner.get(v).add(seat)
      }
      return
    }
    if (Array.isArray(v)) { for (const x of v) collect(x, seat); return }
    if (v && typeof v === 'object') for (const x of Object.values(v)) collect(x, seat)
  }
  for (const seat of seatsOf(root, carrier)) {
    const m = modelOf(root, carrier, seat)
    collect({ duty: m.duty, seat: m.seat?.triggers, checklist: m.checklist, obligations: m.obligations }, seat)
  }
  return [...owner.values()].filter((s) => s.size > 1).length
}

if (isMainModule(import.meta.url)) {
  try {
    const a = parseArgs(process.argv.slice(2), { carrier: true, tier: true })
    const seats = seatsOf(a.root, a.carrier)
    const codes = {
      RENDER_DRIFT: renderDrift(a.root, a.carrier),
      CONTENT_IN_CODE: contentInCode(a.root),
      SAME_TEXT_ACROSS_SEATS: sameTextAcrossSeats(a.root, a.carrier),
    }
    finish({
      codes,
      required: ['RENDER_DRIFT', 'CONTENT_IN_CODE', 'SAME_TEXT_ACROSS_SEATS'],
      report: a.report,
      seatCount: seats.length,
      scope: a.tier === 'T1'
        ? `data/docgen/models/${a.carrier}/jsons/*/index.json`
        : `data/docgen/models/${a.carrier}/jsons/**`,
    })
  } catch (e) {
    fail(e)
  }
}
