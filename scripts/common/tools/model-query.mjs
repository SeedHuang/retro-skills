// model-query.mjs —— 只读工具：从 model 层取席名 / 席数（M2，PRD §4.2）。
// 边界：只走 src/docgen/models/agents/source.ts 的 listSeats()，不另写目录遍历——
// source.ts 加载期已有 SEAT_ORDER ↔ jsons/ 双向相等校验（不一致抛 MODEL_SEAT_DRIFT），重写会绕开这道校验。
// 不预置其它子命令：--rules / --skills 一律不认（exit 2）；将来要取别的模型字段就新增第三个工具。
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { listSeats } from '../../../src/docgen/models/agents/source.ts'

const USAGE = [
  'usage: node scripts/common/tools/model-query.mjs --seats [--count]',
  '  --seats：按 SEAT_ORDER 列席名，一行一个',
  '  --count：只输出席数（整数），与旧 node -e 单行命令的输出逐字一致',
].join('\n')

const BOOL_FLAGS = { '--seats': 'seats', '--count': 'count' }

const usageError = (message) => {
  const e = new Error(`${message}\n${USAGE}`)
  e.exitCode = 2
  return e
}

function parseArgs(argv) {
  const out = { seats: false, count: false }
  for (const a of argv) {
    const key = BOOL_FLAGS[a]
    if (key) {
      out[key] = true
      continue
    }
    throw usageError(`未知参数：${a}`)
  }
  if (!out.seats) throw usageError('缺 --seats')
  return out
}

function main(argv) {
  const opt = parseArgs(argv)
  const seats = listSeats()
  if (opt.count) {
    process.stdout.write(`${seats.length}\n`)
    return 0
  }
  if (seats.length) process.stdout.write(`${seats.join('\n')}\n`)
  return 0
}

if (isMainModule(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2))
  } catch (e) {
    console.error(e.message)
    process.exitCode = e.exitCode ?? 2
  }
}
