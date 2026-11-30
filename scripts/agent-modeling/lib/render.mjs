import { maybePrintHelp } from '../../common/lib/cli-entry.mjs';
import { SPECS } from '../../common/lib/cli-specs.mjs';
if (maybePrintHelp(SPECS['render'], import.meta.url)) process.exit(0);

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { parseArgs } from './args.mjs'
import { renderModelFrom } from '../../../src/docgen/infra/render.ts'
import { loadShared } from '../../../src/docgen/infra/load.ts'
import { kind as agentKind } from '../../../src/docgen/models/agents/kind.ts'
const { positional, flags } = parseArgs(process.argv.slice(2), ['out', 'shared'])
const modelPath = positional[0]
if (!modelPath) {
  console.error('用法：node scripts/agent-modeling/lib/render.mjs <model.json> [--out <dir>] [--shared <shared.json>]')
  process.exit(1)
}
// 预览是临时件：默认落系统临时目录（不入仓）；--out 可覆盖
// 共享层缺省取 kind 声明的单源（`_shared.json`），不再拼裸路径
const shared = flags.shared ? JSON.parse(readFileSync(resolve(flags.shared), 'utf8')) : loadShared(agentKind)
try {
  // 与生产入口共用同一条装配路径（infra/render.ts），两处渲染同一模型必须同字节
  const { type, text, lines } = renderModelFrom(agentKind, { modelPath: resolve(modelPath), shared })
  const base = basename(modelPath)
  const id = base === 'index.json' ? basename(dirname(modelPath)) : base.replace(/-model\.json$/, '')
  const outDir = flags.out ? resolve(flags.out) : join(tmpdir(), 'agent-modeling', id)
  mkdirSync(outDir, { recursive: true })
  const outFile = flags.out ? join(outDir, `${id}.md`) : join(outDir, 'preview.md')
  writeFileSync(outFile, text)
  console.log(`${id} [${type}] ${lines} lines`)
  console.log(`  -> ${outFile}`)
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}