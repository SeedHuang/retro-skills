// 生成器指纹：对生成链路固定输入文件做内容哈希，发现「正文没变但生成逻辑变了」（spec §4.2 / §4.3）
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const GENERATOR_INPUTS = [
  'tools/docgen/builders/cli.mjs',
  'scripts/rule-eval/eval/rule-questions.mjs',
  'scripts/rule-eval/eval/rule-baseline.mjs',
]

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')

/** 生成器指纹：相对路径升序 → 逐文件 sha256 → "<rel>\n<sha>\n" 拼接 → 整体 sha256 */
export function generatorFingerprint(root) {
  const files = [...GENERATOR_INPUTS].sort()
  const parts = files.map((rel) => {
    let buf
    try {
      buf = readFileSync(join(root, rel))
    } catch {
      throw new Error(`生成器指纹缺文件：${rel}（--root=${root}）`)
    }
    return `${rel}\n${sha256(buf)}\n`
  })
  return { sha256: sha256(Buffer.from(parts.join(''), 'utf8')), files }
}
