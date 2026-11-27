// 作答格式配置的单源：要素键、格式说明全文、格式指纹（原在 scripts/eval/wrap-answer.mjs 顶部）
// 下沉理由：lib/* 需要 ELEMENT_KEYS / formatSpecSha，从入口文件反向 import 会让 lib 依赖入口，成环风险留给后来者
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..', '..')

/** 执行者可写的要素键（其余一律由脚本派生） */
export const ELEMENT_KEYS = ['hasNumbers', 'numbersCommand', 'lookupHit', 'missReport', 'anchor', 'commandOutputFirstLine', 'anchorQuote', 'applicability', 'target', 'claimSubject', 'claimValue', 'authorization']

const FORMAT_SPEC_FILE = join(REPO, 'tools', 'docgen', 'models', 'rules', 'evals', 'common', 'format-spec.json')

function loadFormatSpec() {
  if (!existsSync(FORMAT_SPEC_FILE)) throw new Error(`缺作答格式配置：${FORMAT_SPEC_FILE}`)
  const doc = JSON.parse(readFileSync(FORMAT_SPEC_FILE, 'utf8').replace(/^\uFEFF/, ''))
  const lines = doc?.lines
  if (!Array.isArray(lines) || lines.length === 0) throw new Error('format-spec.json 的 lines 必须是非空字符串数组')
  for (const [i, line] of lines.entries()) {
    if (typeof line !== 'string' || !line.trim()) throw new Error(`format-spec.json 第 ${i + 1} 行不是非空字符串`)
  }
  return lines.join('\n')
}

/** 作答格式说明：发给执行者的那部分输入，计入 promptChars（token spec §3.1） */
export const FORMAT_SPEC = loadFormatSpec()

/** 格式规范短哈希（12 位十六进制）：派发文本指纹，执行者原样复制到要素文件首行，record --elements 校验用 */
export function formatSpecSha() {
  return createHash('sha256').update(FORMAT_SPEC, 'utf8').digest('hex').slice(0, 12)
}
