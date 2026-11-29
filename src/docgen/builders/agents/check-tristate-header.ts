// 卡面三态承载守卫（P5 新基线）：逐席从模型渲染，判「本席清单」段表头是否逐字含模型声明的三态取值。
//
// 数据源 = `data/docgen/models/agents/jsons/<seat>/index.json` 的 `verdicts.enum`；不再读旧 `card-model` 常量。
// 仍只看表头行、不扫整卡：整卡扫会被「输出格式/权限」段的同值文案假通过，负例（删值 / 挪出段）失效。
//
// 本文件既是入口脚本也是可导入模块：判据在导出的函数里（供单测），打印与退出码只在直接执行时发生
// （`process.argv[1]` 守卫，与 `ledger.ts` 同一写法）——避免「import 一下就渲染 18 席并改 exitCode」。
//
// 输出首行固定：`check-tristate-header: seats <N> / ok <k> / bad <n> => ok|fail`；`bad > 0` → exit 1。
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { listSeats, renderSeatText, modelWithShared } from '../../models/agents/source.ts'

// ── 类型面：判红条目与三态取值项的形状（判据与文案一字不动）──
/** 带码错误：渲染异常可能带 code */
export interface CodedError extends Error { code?: string }
/** 判红条目 */
export interface BadEntry { seat: string; why: string }
/** 三态取值项：本守卫只读 `id` 与 `label` */
export interface VerdictView { id: string; label: string }
/** 一次全席检查的结果 */
export interface TristateResult { seats: string[]; ok: number; bad: BadEntry[] }

const SECTION_RE = /^## 本席清单\s*$/m

/** 模型声明的判定取值句——表头必须逐字含它 */
export function verdictNote(enumView: VerdictView[]): string {
  return `判定取值：${enumView.map((x) => `${x.id}（${x.label}）`).join('、')}`
}

/** 取「本席清单」段内的第一行表格行；段缺失或无表行 → '' */
export function firstTableHeader(text: string): string {
  const seg = String(text).split(SECTION_RE)[1]
  if (seg === undefined) return ''
  return seg.split(/\r?\n/).find((l) => l.trim().startsWith('|')) || ''
}

/** 全席检查（不打印、不改退出码）：判红项进 `bad`，通过计数进 `ok` */
export function checkTristateHeader(): TristateResult {
  const seats = listSeats()
  const bad: BadEntry[] = []
  let ok = 0
  for (const seat of seats) {
    let text = ''
    try {
      text = renderSeatText(seat)
    } catch (e) {
      const err = e as CodedError
      bad.push({ seat, why: `渲染失败 ${err && (err.code || err.name)}` })
      continue
    }
    const note = verdictNote(modelWithShared(seat).verdicts.enum as VerdictView[])
    const head = firstTableHeader(text)
    if (head.includes(note)) ok += 1
    else bad.push({ seat, why: head === '' ? '本席清单段无表头行' : '表头未逐字含模型声明的判定取值' })
  }
  return { seats, ok, bad }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const r = checkTristateHeader()
  const verdict = r.bad.length > 0 ? 'fail' : 'ok'
  console.log(`check-tristate-header: seats ${r.seats.length} / ok ${r.ok} / bad ${r.bad.length} => ${verdict}`)
  if (r.bad.length > 0) {
    for (const b of r.bad) console.error(`  ${b.seat}: ${b.why}`)
    process.exitCode = 1
  }
}
