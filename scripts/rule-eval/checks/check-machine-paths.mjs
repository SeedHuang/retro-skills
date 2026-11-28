// check-machine-paths.mjs —— 守卫：rule 评测资产与规则投影里不得出现机器绝对路径
// 为什么要有它：`d:\Seed\...` 这类路径只在本机能解析，换机器/搬家后锚与命令不可复现，
// 且会把本机目录结构带进评测证据。2026-11-14 已人工清过一轮（31 处活资产），本段防回潮。
// 判定口径：盘符 + 反斜杠/斜杠（含 file:///d:/ 形式）；`https://` 这类 URL 不算（前一字符是字母）。
// 范围：data/docgen/models/rules/**/*.json + rules/*.md；v1 冻结留档与 legacy-* 历史配置不查。
import { readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { walkFiles } from '../../common/lib/scan.mjs'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { REPO } from '../../common/lib/repo-root.mjs'
import { rulesDir as rulesOut } from '../../../src/layout.mjs'

export const MACHINE_PATH_RE = /(?<![A-Za-z0-9])[A-Za-z]:[\\/]/

export function collectScanFiles(root) {
  // 范围不变：rules 子树只收 json（跳 -v1 留档与 legacy-*），规则投影只收 output/rules 根层 md
  const rulesModels = join(root, 'data', 'docgen', 'models', 'rules')
  const rulesDir = rulesOut(root)
  return [
    ...walkFiles(rulesModels, {
      include: /^(?!.*-v1\.json$).*\.json$/,
      skipDirs: new Set(['node_modules']),
      skipDirPrefixes: ['legacy-'],
    }),
    ...walkFiles(rulesDir, { include: /\.md$/, skipDirs: new Set(), maxDepth: 0 }),
  ]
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

const isCli = isMainModule(import.meta.url)
if (isCli) {
  const root = REPO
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
