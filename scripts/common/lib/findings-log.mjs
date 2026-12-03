// findings.jsonl 写方（spec §9.1）：各门在产出 finding 时追加；**无 finding 也写一行存活行**（`code:null`）。
// 只在传入 `run` 时写：`check-all` 负责开跑前删文件并生成 run；单门直跑保持只读（不污染上一轮清单）。
import { appendFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const FINDINGS_REL = 'output/registry/findings.jsonl'

/**
 * 追加本轮 finding。
 * @param {string} root 仓库/副本根
 * @param {{gate:string, run:string|null, findings?:Array<{code:string,file?:string|null}|string>}} opts
 * @returns {number} 写入行数（0 = 未写，因为缺 run）
 */
export function appendFindings(root, { gate, run, findings = [] }) {
  if (!run) return 0
  const p = join(root, FINDINGS_REL)
  mkdirSync(dirname(p), { recursive: true })
  const rows = findings.length > 0
    ? findings.map((f) => ({ gate, code: String(f?.code ?? f), file: f?.file ?? null, run }))
    : [{ gate, code: null, file: null, run }]
  appendFileSync(p, rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
  return rows.length
}

/** `--run <id>` 解析；缺值抛 exitCode 2（不静默按空串写） */
export function parseRun(argv = []) {
  const i = argv.indexOf('--run')
  if (i < 0) return null
  const v = argv[i + 1]
  if (v === undefined || v.startsWith('--')) {
    const e = new Error('--run 缺值')
    e.exitCode = 2
    throw e
  }
  return v
}
