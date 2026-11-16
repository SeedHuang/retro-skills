// check-machine-paths.mjs —— 守卫：rule 评测资产与规则投影里不得出现机器绝对路径
// 为什么要有它：`d:\Seed\...` 这类路径只在本机能解析，换机器/搬家后锚与命令不可复现，
// 且会把本机目录结构带进评测证据。2026-11-14 已人工清过一轮（31 处活资产），本段防回潮。
// 判定口径：盘符 + 反斜杠/斜杠（含 file:///d:/ 形式）；`https://` 这类 URL 不算（前一字符是字母）。
// 范围：tools/docgen/models/rules/**/*.json + rules/*.md；v1 冻结留档与 legacy-* 历史配置不查。
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const MACHINE_PATH_RE = /(?<![A-Za-z0-9])[A-Za-z]:[\\/]/
const ARCHIVE_NAME_RE = /-v1\.json$/
const SKIP_DIRS = new Set(['node_modules'])

export function collectScanFiles(root) {
  const out = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isSymbolicLink() || SKIP_DIRS.has(entry.name)) continue
      const p = join(dir, entry.name)
      if (entry.isDirectory()) {
        // legacy-* 是被取代的历史配置，随留档保留机器路径
        if (entry.name.startsWith('legacy-')) continue
        walk(p)
      } else if (entry.name.endsWith('.json') && !ARCHIVE_NAME_RE.test(entry.name)) {
        out.push(p)
      }
    }
  }
  const rulesModels = join(root, 'tools', 'docgen', 'models', 'rules')
  if (statSync(rulesModels, { throwIfNoEntry: false })?.isDirectory()) walk(rulesModels)
  const rulesDir = join(root, 'rules')
  if (statSync(rulesDir, { throwIfNoEntry: false })?.isDirectory()) {
    for (const entry of readdirSync(rulesDir, { withFileTypes: true })) {
      if (!entry.isSymbolicLink() && entry.name.endsWith('.md')) out.push(join(rulesDir, entry.name))
    }
  }
  return out
}

export function findMachinePaths(root) {
  const findings = []
  for (const file of collectScanFiles(root)) {
    const rel = relative(root, file).replace(/\\/g, '/')
    readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, i) => {
      if (MACHINE_PATH_RE.test(line)) findings.push({ file: rel, line: i + 1, text: line.trim() })
    })
  }
  return findings
}

const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isCli) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const files = collectScanFiles(root)
  const findings = findMachinePaths(root)
  for (const f of findings) console.error(`${f.file}:${f.line}  ${f.text}`)
  if (findings.length > 0) {
    console.log(`machine-paths ${findings.length} 处（${files.length} 个文件）`)
    process.exitCode = 1
  } else {
    console.log(`machine-paths ok（${files.length} 个文件）`)
  }
}
