import { maybePrintHelp } from '../lib/cli-entry.mjs';
import { SPECS } from '../lib/cli-specs.mjs';
if (maybePrintHelp(SPECS['md-table'], import.meta.url)) process.exit(0);

// Markdown 表格 CLI：JSON → 表格文本（表头 + 分隔行 + 数据行），供议会卡 / 审计表填行使用。
// 用法：
//   node scripts/common/doc/md-table.mjs --json <table.json> [--out <file>]
// 输入：{"headers":["项","结果"],"rows":[["A","pass"]],"align":["left","center"]}
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { readJsonDoc } from '../lib/intake.mjs'
import { renderTable } from '../lib/md-table.mjs'
import { fail, isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
function parseArgs(argv) {
  const o = { json: null, out: null }
  const valueOf = (i, flag) => {
    const v = argv[i + 1]
    if (v === undefined || v === '' || v.startsWith('--')) throw fail(2, `${flag} 缺值`)
    return v
  }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--json') o.json = valueOf(i++, '--json')
    else if (a === '--out') o.out = valueOf(i++, '--out')
    else throw fail(2, `未知参数：${a}`)
  }
  if (!o.json) throw fail(2, '必须给 --json <文件>')
  return o
}
export function main(argv = process.argv.slice(2)) {
  try {
    const o = parseArgs(argv)
    const doc = readJsonDoc(o.json)
    const text = renderTable(doc?.headers, doc?.rows ?? [], { align: doc?.align ?? [] })
    if (o.out) {
      const out = resolve(o.out)
      mkdirSync(dirname(out), { recursive: true })
      writeFileSync(out, text, 'utf8')
      console.log(`table → ${out}`)
    } else {
      process.stdout.write(text)
    }
    return 0
  } catch (e) {
    console.error(`${e.exitCode === 2 ? 'InvalidInput' : 'Error'}: ${e.message}`)
    return e.exitCode ?? 1
  }
}
if (isMainModule(import.meta.url)) process.exit(main())