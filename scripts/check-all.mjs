// check-all.mjs —— 仓库级检查入口（npm run check 的执行体）
// 职责：① skills/ + scripts/ 下非测试 .mjs 语法检查（node --check 遍历，防未被子进程 import 的脚本语法错漏网）
//       ② 全仓测试（node --test，glob 覆盖全仓，node_modules 由 Node 自身默认排除）
//       ③ 技能规范守卫（skill-inspector check.mjs）
//       ④ markdown 机械检查（围栏配对 / 表格列数 / BOM / SKILL.md frontmatter）
//       ⑤ .session 结构守卫（一级只许封闭清单档位 / tmp 收尾必须为空；无该目录则跳过）
// 零外部依赖：只用 Node 内置模块。失败任一 → 非零退出（供脚本化调用拿失败信号）。
import { readdirSync, readFileSync, existsSync, openSync, readSync, closeSync, rmSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
// 「什么算技能目录」判据的唯一真相源（另两处消费方：skill-inspector check.mjs / validate.test.mjs。勿在本文件另写一份）
import { listSkillDirs } from './common/checks/skill-dir.mjs'
import { judgeRuleQuestionsGate } from './rule-eval/checks/rule-questions-gate.mjs'
// docgen baseline 两清单（rule + agent）的共享常量——gate 的 baseline 断言从它派生，勿在本文件另写一份
import { BASELINE_RULES, agentPaths } from '../src/docgen/builders/agents/components/baseline.ts'
// 执行力度矩阵：A 组 + 十键检查
// （判据单源在 src/execution-matrix/，本文件只调用不内联）
import { checkAgentFile } from '../src/execution-matrix/check-agent.ts'
// 名字集来源（A 组检查覆盖集）：与 baseline / gate / check-agents 同一份模型席列表
import { listSeats, modelPathOf } from '../src/docgen/models/agents/source.ts'
// kind 注册表：②.56 判「席位 templates.kind 可解析」（账本模板生成器已随该技能归档到仓外而删除）
import { kinds } from '../src/docgen/builders/agents/components/outputFormats.ts'
import { splitRow, fenceMask } from '@seedhuang/retro-skills-utils/markdown/rows'
// 生成物目录名单源（不要在本文件写 'output' 字面：布局一改，下面的生成前置门就会检查旧路径）
import { ARTIFACTS_DIR_NAME } from '../src/layout.ts'
// ⑥ 段（观察产物门禁）与 ② 段 skip 守卫的判据单源：本文件只调用，不内联文案
import { runObservationGate, formatGateLine } from '../src/observation-check/gate-run.ts'
import { EXEMPT_CARDS, EXPIRY_EVENT, EXPIRY_LANDED, disposeCardFindings } from '../src/observation-check/card-exempt.ts'
// 卡面 findings 实算入口（K-8/K-9 接线）：逐席过模型语义校验，本文件不另写一份
import { collectModelFindings } from '../src/docgen/models/agents/source.ts'
import { SKIP_ALLOWLIST } from './common/checks/test-skip-allowlist.mjs'
import { DEFAULT_SKIP_DIRS, toPosix, walkFiles } from './common/lib/scan.mjs'
import { testConcurrencyArgs } from './common/lib/test-concurrency.mjs'
// 运行账本写方（单源在 common/lib/check-run-log.mjs）：入口记 start，各段/各门记 gate，退出记 end
import { startCheckRun, logGateRun, setRunMeta, archive } from './common/lib/check-run-log.mjs'
// 输入指纹（单源在 common/lib/fingerprint.mjs）：算不出就传 fps:null，让本轮不参与复用判定
import { computeFps } from './common/lib/fingerprint.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

let failed = false

// `--skip-tests`：L2 档用法（按影响面自检）——只跳 ② 测试段，其余段照跑。
// 跳过时结尾打「部分通过」而不是「全部通过」，避免把「没跑」当成「通过」。
const skipTests = process.argv.includes('--skip-tests')
// 输入指纹先于账本入口算：账本 start 行之后的任何写入（含本轮 output/）都不该算进「本轮的输入」
// 算指纹失败不拖垮 check：fps 传 null（本轮不复用），其余段照跑，脏在 stdout 里明说原因
const fps = computeFps({ root })
if (fps.error) console.log(`[指纹] 未算出（${fps.error}）：本次不复用`)
// 账本入口：紧跟开关解析、先于生成前置门——前置门退出也要留下 start/end 一对（缺失的段才看得出是「没跑到」）
// 首行保留 `{ tier: ...` 的形态：check-run-instrumentation.test.mjs 用它钉「入口确实调了写方、并带上档位」
startCheckRun({ tier: skipTests ? 'sub' : 'L4',
  cmd: 'check',
  argv: process.argv.slice(2),
  mode: 'check',
  fps: fps.error ? null : fps.fps,
  fpsDate: fps.fpsDate })

// 成本提示（只提示、不阻断）：账本里 L4 次数占多数，主因是「改完就习惯性跑全量」。
// 每次开跑把成本和替代命令打出来，让误跑在发生的那一刻被看见；--skip-tests 是 check:impact 的内部子跑，不提示。
if (!skipTests) console.log('[check] 全量门：整轮约 1 到 2 分钟，大头在测试段。日常改动自检用 npm run check:impact（按改动面选跑，约 11 秒）；全量只在送审 / 交付节点跑。')

// 账本保留期收口：超过 CHECK_RUN_LOG_KEEP_DAYS（默认 90 天）的日分片按月打包成 gz（archive 只删已成功打包的）。
// 失败只打一行警告：账本整理是旁路，不能因为它读不到目录 / 写不进归档就把 check 弄红或中断。
try {
  archive({ root })
} catch (e) {
  console.warn(`[账本] 归档超期分片失败：${e.message}`)
}

// 生成前置门（Task 12 / TC-053）：`output/` 不进 git（Q-1 = ignored），fresh clone 必须先生成。
// 缺目录时不开跑其余检查——否则 ②⑤ 段会拿空目录给出误导性的通过/失败。
{
  const missing = [
    [`${ARTIFACTS_DIR_NAME}/agents`, 'npm run agents:generate'],
    [`${ARTIFACTS_DIR_NAME}/rules`, 'npm run rules:generate'],
    [`${ARTIFACTS_DIR_NAME}/registry`, 'npm run index:write'],
    [`${ARTIFACTS_DIR_NAME}/registry/attribution.json`, 'npm run attribution:write'],
  ].filter(([rel]) => !existsSync(join(root, rel)))
  if (missing.length > 0) {
    for (const [rel, cmd] of missing) {
      console.error(`[生成前置门] ${rel} 缺失或不存在：先跑 \`${cmd}\`（output/ 不进 git，生成后再跑 npm run check）`)
    }
    console.log('check 未通过')
    process.exit(1)
  }
}

// ⑥ 段总旁路（R6）：唯一开关，只跳 ⑥ 段；未开启时不打印任何 BYPASS 行（留痕可被审计看见）
let bypass = false
if (process.env.CHECK_BYPASS === '1') {
  bypass = true
  console.log(`BYPASS: ${process.env.CHECK_BYPASS_REASON || '(未提供原因)'}`)
}

// ─────────────────────────────────────────────────────────────────────────────
// [doc-tree] 门（spec §11.2.4）：只挂 docs/prd——目录带戳 + 每个目录必须有 index.md
// 判据实现单源在 scs 的 `doc tree`；本仓只做适配，布局见仓根 doc-placement.json。
// 位置：生成前置门之后、⑥ 段总旁路之前（旁路不能跳过它）。
// ─────────────────────────────────────────────────────────────────────────────
const dtRun = spawnSync('scs doc tree --dir docs/prd --require-index --json', { cwd: root, encoding: 'utf8', shell: true })
let dtData = null
try {
  dtData = JSON.parse((dtRun.stdout || '').trim())
} catch {
  dtData = null
}
if (dtRun.status !== 0 || !dtData || dtData.ok !== true) {
  const findings = dtData?.data?.findings ?? []
  const n = findings.length || dtData?.data?.violations || 0
  console.error(`[doc-tree] docs/prd 结构不合格（${n} 项）：`)
  for (const f of findings) console.error(`  - ${f.rel}  期望：${f.expect}`)
  if (findings.length === 0) console.error(`  - ${(dtRun.stderr || dtRun.stdout || '(无输出)').trim().split(/\r?\n/)[0]}`)
  console.error('修复：scs doc migrate --dir docs/prd        # 先看 dry-run 清单，确认后再 --apply')
  console.error('      scs doc new --dir docs/prd --topic <kebab-case-英文短名>')
  console.log('check 未通过')
  process.exit(1)
}
console.log('[doc-tree] 结构检查通过（docs/prd）')

// ① 语法检查：node --check 逐个（只查语法，不执行）
const skillsDir = join(root, 'skills')
const skillsDirExists = existsSync(skillsDir)
if (!skillsDirExists) {
  failed = true
  console.error('[语法] 未找到 skills/ 目录，语法检查未实际执行')
}
// 收集 skills/ + scripts/ 的 **/*.mjs（排除 *.test.mjs——测试文件由 node --test 编译）
// 不跟随 junction/symlink：自引用链接会无限递归，链接到仓库外会扫进外部文件
// 测试文件只认 *.test.mjs 命名（本仓约定如此，其它命名的测试不在此排除，会当普通脚本过语法）
// 只收 .mjs 且排除 *.test.mjs；两目录下均不额外跳目录（与迁移前一致）
// scripts/ 缺失不新增失败（批 3 的布局守卫另行保证）；skills/ 缺失的失败语义保留在上方
const scanDirs = [skillsDir, join(root, 'scripts')]
const mjsFiles = []
for (const dir of scanDirs) {
  if (!existsSync(dir)) continue
  mjsFiles.push(...walkFiles(dir, { include: /^(?!.*\.test\.mjs$).*\.mjs$/, skipDirs: new Set() }))
}
if (mjsFiles.length === 0) {
  failed = true
  console.error('[语法] 未找到任何 .mjs 文件，语法检查未实际执行')
}
for (const file of mjsFiles) {
  const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' })
  if (r.error) {
    failed = true
    console.error(`[语法] ${file} 进程启动失败：${r.error.message}`)
    continue
  }
  if (r.status !== 0) {
    failed = true
    console.error(`[语法] ${file}\n${r.stderr}`)
  }
}
if (!failed) console.log('① 语法检查通过')

// ①b 类型检查（tsc --noEmit --listFiles）：src/ 全量进 tsc，fail-closed 三情形全判红
// 为什么不用 `npx tsc`：PATH 上的 tsc 可能是别的版本/缺失；调用形态定死为仓内 typescript 的绝对路径
// 为什么带 --listFiles：只判退出码时「include 写空 → 扫 0 个文件也退出 0」是静默失能，必须自证扫到了 src/
const tscRun = spawnSync(process.execPath, [join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '--noEmit', '--listFiles'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
const srcTsDisk = walkFiles(join(root, 'src'), { include: /\.ts$/ })
let tscSrcListed = 0
const TSC_SRC_PREFIX = `${toPosix(root)}/src/`
if (tscRun.error) {
  failed = true
  console.error(`[类型] tsc 进程启动失败：${tscRun.error.message}`)
} else if (tscRun.status === null) {
  failed = true
  console.error('[类型] tsc 未正常退出（status = null）')
} else {
  if (tscRun.status !== 0) {
    failed = true
    // stdout 含数千行 lib 路径，只挑诊断行与汇总行（否则报错被噪音淹没）
    const diag = (tscRun.stdout || '').split(/\r?\n/).filter((l) => /error TS/.test(l) || /^Found \d+ error/.test(l))
    for (const l of diag) console.error(`[类型] ${l}`)
    if (diag.length === 0) console.error(`[类型] tsc 退出 ${tscRun.status} 但未打印 error TS 行`)
    if (tscRun.stderr) console.error(tscRun.stderr)
  }
  tscSrcListed = (tscRun.stdout || '').split(/\r?\n/).map((l) => toPosix(l.trim())).filter((l) => l.startsWith(TSC_SRC_PREFIX)).length
  if (tscSrcListed === 0) {
    failed = true
    console.error('[类型] tsc --listFiles 里没有任何 src/ 文件（include 失配或 tsc 未生效，类型检查未实际执行）')
  } else if (tscSrcListed !== srcTsDisk.length) {
    failed = true
    console.error(`[类型] tsc 收录的 src/ 文件数 ${tscSrcListed} ≠ 磁盘 .ts 数 ${srcTsDisk.length}（有文件没被类型检查覆盖）`)
  }
}

// ①c 批次预算守卫（TS 化 spec §3.3 / AC-12）：`src/**/*.mjs` 只减不增，上限按当前状态名取
// current 缺失或非整数、budget 文件缺失/不可解析 → 一律判红（fail-closed，不把「读不到」当成「没超」）
const budgetPath = join(root, 'data', 'ts-migration-budget.json')
let budgetCfg = null
try {
  budgetCfg = JSON.parse(readFileSync(budgetPath, 'utf8'))
} catch (e) {
  failed = true
  console.error(`[预算] 无法读取 data/ts-migration-budget.json：${e.message}`)
}
if (budgetCfg) {
  const current = budgetCfg.current
  const limit = budgetCfg.batches?.[current]
  const srcMjsCount = walkFiles(join(root, 'src'), { include: /\.mjs$/ }).length
  if (typeof current !== 'string' || current.trim() === '') {
    failed = true
    console.error(`[预算] current 缺失或非字符串（当前值 ${JSON.stringify(current)}）`)
  } else if (!Number.isInteger(limit)) {
    failed = true
    console.error(`[预算] batches.${current} 不是整数（当前值 ${JSON.stringify(limit)}）：该批上限未登记`)
  } else if (srcMjsCount > limit) {
    failed = true
    console.error(`[预算] src/ 剩余 .mjs ${srcMjsCount} 个 > ${current} 上限 ${limit}（只减不增）`)
  } else {
    // 预算在限内也一律留痕：前面 ①b 判红时仍需看到当期上限与实值（否则审计拿不到「只减不增」的证据）
    console.log(`① 类型检查通过（src .ts ${tscSrcListed} 个全被 tsc 收录）；预算 ${current}：src .mjs ${srcMjsCount} ≤ ${limit}`)
  }
}

// ①d 终态断言（TS 化 spec AC-1 / plan T4）：`src/**` 不得再有 `.mjs`
// 不读 budget 文件——budget 被删/被改成宽松上限时本条仍判红，终态不依赖可配置项
{
  const leftover = walkFiles(join(root, 'src'), { include: /\.mjs$/ })
  if (leftover.length > 0) {
    failed = true
    for (const f of leftover.slice(0, 10)) console.error(`[终态] src/ 仍残留 .mjs：${toPosix(f).slice(toPosix(root).length + 1)}`)
    console.error(`[终态] src/ 残留 .mjs ${leftover.length} 个（终态要求 0；迁移已收口，新增 .mjs 属回归）`)
  }
}

// ② 测试：node --test（glob 由 Node 展开，引号包住防 shell 展开差异）
// glob 覆盖全仓（不只 skills/，否则 skilldependencies/ 等目录下的测试会漏跑）；node_modules 由 Node 自身默认排除
// maxBuffer 要给足：下面要回读 "# tests N" 判定测试是否真跑，输出被截断会误报成「解析不出用例总数」
const testEnv = { ...process.env, DOCGEN_CHECK_ACTIVE: '1' }
for (const key of ['DOCGEN_TMP_ROOT', 'DOCGEN_RULES_DIR', 'DOCGEN_AGENTS_DIR', 'DOCGEN_BASELINE_PATH', 'DOCGEN_BUILD_DATA_DIR', 'DOCGEN_BUILD_OUT_DIR', 'DOCGEN_BUILD_RULES_DIR', 'DOCGEN_TEST_MODE', 'DOCGEN_NESTED', 'NODE_TEST_CONTEXT']) delete testEnv[key]
// 测试并发度：解析规则与非法值报错的单源在 scripts/common/lib/test-concurrency.mjs
// （默认 8；实测 31 并发峰值内存 5.4 GB / 16 并发 3.2 GB / 8 并发 1.9 GB，全量约 46 s / 56 s / 73 s）。
const concResolved = testConcurrencyArgs()
if (concResolved.error) {
  console.error(`[配置] ${concResolved.error}`)
  process.exit(2)          // 配置错在开跑前退出，此时无 stdout 可截断
}
if (concResolved.note) console.log(`[配置] ${concResolved.note}`)
const concurrencyArgs = concResolved.args
const t0Tests = process.hrtime.bigint()
const t = skipTests
  ? { stdout: '', status: 0, error: null }
  : spawnSync(process.execPath, ['--test', ...concurrencyArgs, '--test-reporter=tap', '**/*.test.mjs', '**/*.test.ts'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: testEnv })
// 跳过时不记 gate 行：账本里 exit 0 会被读成「测试通过」，与本段「没跑 ≠ 通过」的既有约定相悖。
if (!skipTests) logGateRun('tests', Number(process.hrtime.bigint() - t0Tests) / 1e6, t.status ?? null, Buffer.byteLength(t.stdout || ''))
// ② 段输出：默认只打失败块 + 汇总（全量 TAP 上千行会刷屏）；CHECK_VERBOSE=1 打全量。
// 解析（# tests / skip / todo 守卫）仍读完整 t.stdout，与是否打印无关。
const TAP_SUMMARY = /^\s*#\s*(tests|suites|pass|fail|cancelled|skipped|todo|duration_ms)\s+\d/
const printTestOutput = (stdout = '') => {
  if (process.env.CHECK_VERBOSE === '1') {
    console.log(stdout)
    return
  }
  let inFail = false
  let hasFail = false
  for (const line of stdout.split(/\r?\n/)) {
    if (TAP_SUMMARY.test(line)) {
      console.log(line.trim())
      continue
    }
    if (/^\s*not ok\b/.test(line)) {
      inFail = true
      hasFail = true
    } else if (/^(?:not )?ok\b/.test(line)) {
      inFail = false
    }
    if (inFail) console.log(line)
  }
  if (hasFail) console.log('[测试] 以上仅失败用例；全量输出设 CHECK_VERBOSE=1')
}
if (skipTests) {
  console.log('[L2] 测试段已跳过（--skip-tests：本次未执行任何用例，不得据此认定测试通过）')
} else {
  printTestOutput(t.stdout)
  if (t.error) {
    failed = true
    console.error('[测试] 进程启动失败：' + t.error.message)
  } else {
    if (t.status !== 0) {
      failed = true
      if (t.stderr) console.error(t.stderr)
    }
    // 零匹配时 node --test 仍 exit 0（# tests 0），故必须回读用例总数，失能即失败
    const testsLine = /^\s*#\s*tests\s+(\d+)\s*$/m.exec(t.stdout || '')
    if (!testsLine) {
      failed = true
      console.error('[测试] 无法从 node --test 输出解析出用例总数（缺少 "# tests N" 行）')
    } else if (Number(testsLine[1]) === 0) {
      failed = true
      console.error('[测试] 用例总数为 0，测试未实际执行（glob 零匹配？）')
    }
  }
}
// 用例总数写进账本（end 行的 testsN）：跳过测试段 / 解析不出都记 null，不拿 0 冒充「跑了 0 个」
{
  const testsMatch = skipTests ? null : /^\s*#\s*tests\s+(\d+)\s*$/m.exec(t.stdout || '')
  setRunMeta({ testsN: testsMatch ? Number(testsMatch[1]) : null })
}

// ② 段续：测试发现面不得缩水（AC-11 / F-9）——只数 src/ 下的测试文件（与 data/ts-baseline.json 的
// testFiles 同口径）；不数全仓 glob：scripts/ 侧的测试文件会让「本批新增 .test.ts 数 == 增量」恒偏。
// 基线数从 data/ts-baseline.json 取（单一来源）：读不到 / 非整数 → 判红，不在本文件另写一份同值常量
let srcTestBaseline = null
try {
  srcTestBaseline = JSON.parse(readFileSync(join(root, 'data', 'ts-baseline.json'), 'utf8')).testFiles
} catch (e) {
  failed = true
  console.error(`[测试] 无法读取 data/ts-baseline.json 的 testFiles：${e.message}`)
}
const srcTestFiles = walkFiles(join(root, 'src'), { include: /\.test\.(mjs|ts)$/ }).length
if (!Number.isInteger(srcTestBaseline)) {
  failed = true
  console.error(`[测试] testFiles 基线缺失或非整数（当前值 ${JSON.stringify(srcTestBaseline)}）：测试发现面判据未生效`)
} else {
  console.log(`[测试] 测试文件数 ${srcTestFiles}（src/**，基线 ${srcTestBaseline}）`)
  if (srcTestFiles < srcTestBaseline) {
    failed = true
    console.error(`[测试] src/ 测试文件数 ${srcTestFiles} < 基线 ${srcTestBaseline}（测试发现面缩水，glob 可能没匹配到新后缀）`)
  }
}

// ② 段续：全仓测试发现面不得缩水（拆分后的分片也算）——上面的 src/ 基线只覆盖 src/**，
// 而拆分把 1 个文件变成 24 个分片（scripts/ 侧），误删任意一个都不会让任何断言变红。
// 故补一条全仓口径：测试文件数与会话总数都不得低于 data/test-discovery.json 的基线（单一来源）。
// 口径与 ② 的 glob 一致：全仓 .test.mjs / .test.ts，跳过 DEFAULT_SKIP_DIRS 里的过程目录。
let discovery = null
try {
  discovery = JSON.parse(readFileSync(join(root, 'data', 'test-discovery.json'), 'utf8'))
} catch (e) {
  failed = true
  console.error(`[测试] 无法读取 data/test-discovery.json：${e.message}`)
}
const discoveryFiles = walkFiles(root, { include: /\.test\.(mjs|ts)$/ }).length
if (!Number.isInteger(discovery?.testFiles) || !Number.isInteger(discovery?.cases)) {
  failed = true
  console.error(`[测试] test-discovery 基线缺失或非整数（当前值 ${JSON.stringify(discovery)}）：全仓发现面判据未生效`)
} else {
  console.log(`[测试] 全仓测试文件 ${discoveryFiles} 个（基线 ${discovery.testFiles}）`)
  if (discoveryFiles < discovery.testFiles) {
    failed = true
    console.error(`[测试] 全仓测试文件数 ${discoveryFiles} < 基线 ${discovery.testFiles}（用例发现面缩水：分片被删或 glob 失配）`)
  }
  if (!skipTests) {
    const total = Number((/^\s*#\s*tests\s+(\d+)\s*$/m.exec(t.stdout || '') ?? [])[1])
    if (Number.isInteger(total) && total < discovery.cases) {
      failed = true
      console.error(`[测试] 用例总数 ${total} < 基线 ${discovery.cases}（用例被删：确认是故意删除后同步更新 data/test-discovery.json）`)
    }
  }
}

// ② 段续：静默 skip / todo 守卫（R9）——只按用例名白名单核，不比较条数。
// 解析形态定死为 TAP 内联指令（名字取第 1 捕获组、reason 丢弃）；不存在独立的 `# SKIP <名>` 行。
if (!skipTests && !t.error && t.stdout) {
  const TAP_DIRECTIVE = /^\s*(?:not )?ok\s+\d+\s+-\s+(.*?)\s+#\s+(SKIP|TODO)\b/
  const parsed = { SKIP: [], TODO: [] }
  for (const line of t.stdout.split(/\r?\n/)) {
    const m = line.match(TAP_DIRECTIVE)
    if (m) parsed[m[2]].push(m[1].trim())
  }
  for (const kind of ['SKIP', 'TODO']) {
    const label = kind === 'SKIP' ? 'skip' : 'todo'
    for (const name of parsed[kind]) {
      if (!SKIP_ALLOWLIST.includes(name)) {
        failed = true
        console.error(`[测试] 名单外 ${label}：${name}`)
      }
    }
    // fail-closed：计数 >0 但解析不出任何名字 = TAP 形态漂移，守卫已失能
    const counted = new RegExp(`^\\s*#\\s*${label}\\s+(\\d+)\\s*$`, 'm').exec(t.stdout)
    if (counted && Number(counted[1]) > 0 && parsed[kind].length === 0) {
      failed = true
      console.error(`[测试] # ${label} ${counted[1]} 但解析不出用例名（TAP 形态漂移，守卫失能）`)
    }
  }
}

// ②.5 docgen gate：整文件生成物与 baseline 的只读守卫（P2：切换到 src/docgen/builders/agents/cli.mjs gate；baseline 从共享常量派生）
const gateEnv = process.env.DOCGEN_NESTED === '1'
  ? { ...process.env, DOCGEN_CHECK_ACTIVE: '1' }
  : { ...testEnv, DOCGEN_CHECK_ACTIVE: '1' }
const baselineN = BASELINE_RULES.length + agentPaths().length
const g = spawnSync(process.execPath, ['src/docgen/builders/agents/cli.ts', 'gate'], { cwd: root, encoding: 'utf8', env: gateEnv })
if (g.error) {
  failed = true
  console.error('[docgen] 进程启动失败：' + g.error.message)
} else {
  if (g.stdout) console.log(g.stdout.trim())
  if (g.status !== 0) {
    failed = true
    if (g.stderr) console.error(g.stderr)
  } else if (!new RegExp(`baseline ${baselineN}\/${baselineN}`).test(g.stdout || '')) {
    failed = true
    console.error(`[docgen] gate 退出 0 但未打印 baseline ${baselineN}/${baselineN}`)
  }
}

// ②.6 执行力度矩阵：A 组 + 十键检查
// （对齐既有 gate 模式：failed=true 统一出口）
// 覆盖每个模型席（覆盖集直接取 listSeats：18 席全量，不写死试点席）
const seats = listSeats().sort()
if (seats.length === 0) {
  failed = true
  console.error('[execution-matrix] 模型席列表为空，A 组检查未实际执行')
}
console.log(`[execution-matrix] A 组+十键检查已覆盖 ${seats.length} 席：${seats.join(', ')}`)
for (const seat of seats) {
  const agentRes = checkAgentFile(seat)
  if (!agentRes.ok) {
    failed = true
    console.error(`[execution-matrix] ${seat} A 组检查失败：${JSON.stringify(agentRes.findings)}`)
  }
}

// ②.7 S-C 卡面形状守卫（spec §11.2 #7 #8 / §11.3 / §11.5）：三态只在「本席清单」表头声明 + trigger.kind 四型。
// 判法 = **只看退出码**（不解析首行：首行是给人看的，退出码才是判据）；本段不接 ⑥ 的旁路开关。
for (const rel of ['src/docgen/builders/agents/check-tristate-header.ts', 'src/docgen/builders/agents/check-trigger-kind.ts']) {
  const r = spawnSync(process.execPath, [rel], { cwd: root, encoding: 'utf8', env: testEnv })
  if (r.stdout) console.log(r.stdout.trim().split(/\r?\n/)[0])
  if (r.error) {
    failed = true
    console.error(`[s-c] ${rel} 进程启动失败：${r.error.message}`)
  } else if (r.status !== 0) {
    failed = true
    if (r.stderr) console.error(r.stderr)
  }
}

// ②.8 未使用导出（观察期：只打印，不判红；转正另开任务加 --strict）
{
  const scanner = join(root, 'scripts/common/checks/check-unused-exports.mjs')
  const r = spawnSync(process.execPath, [scanner], { cwd: root, encoding: 'utf8' })
  if (r.error) {
    failed = true
    console.error(`[未使用导出] 进程启动失败：${r.error.message}`)
  } else if (r.status !== 0) {
    failed = true
    console.error(`[未使用导出] 扫描器退出码 ${r.status}`)
    if (r.stderr) console.error(r.stderr.trim())
  } else {
    for (const line of (r.stdout || '').split(/\r?\n/).filter(Boolean)) console.log(line)
  }
}

// ③ 技能守卫（2026-11-09 迁公共 CLI）：`scs check skills`——仓内副本已删除（spec R13）
const c = spawnSync('scs check skills --root . --manifest skilldependencies/manifest.json', { cwd: root, encoding: 'utf8', shell: true })
console.log(c.stdout)
if (c.error) {
  failed = true
  console.error('[守卫] 进程启动失败：' + c.error.message)
} else if (c.status !== 0) {
  failed = true
  if (c.stderr) console.error(c.stderr)
}

// ─────────────────────────────────────────────────────────────────────────────
// ④ markdown 机械检查
// 为什么要有这四项：它们坏了不会让任何构建/测试失败，只会让文档渲染坏掉或技能加载不了，
// 而损坏点通常在成百上千行里靠人眼扫不出来（围栏多一条就把后面正文吞成等宽字体；
// 表格少一列就静默丢一格内容；BOM 让 SKILL.md 被 npx skills add 判成非法；frontmatter 缺字段技能直接不可用）。
// ─────────────────────────────────────────────────────────────────────────────

// 扫描范围 = 仓库内受版本管理的文档面；跳过 .git 与 .gitignore 里的过程目录
// （.superpowers/ .session/ tmp/ lessons/ .trae/ 是一次性工作区与个人数据，坏了也不进仓库，不该由本检查拦）
// tmp/ 额外含 T5 故意损坏的账本夹具（坏行 / BOM / CRLF），被本段判红会与夹具用途自相矛盾
// 单源在 scripts/common/lib/scan.mjs；此处只保留别名，避免两份字面量漂移
const MD_SKIP_DIRS = DEFAULT_SKIP_DIRS

// 表格单元格切分 = @seedhuang/retro-skills-utils/markdown/rows 的共享单源（反引号跨度内的竖线是字面量）
// 为什么不再在本文件留一份：与执行力度矩阵守卫的 splitRow 逻辑完全一致（2026-10-20 归一化逐行比对
// 19 行仅差注释/分号/空格 + 全仓 6653 条表格行实跑输出 0 条不一致），两份实现必然漂移 → 合成一份。
// 改动切分口径时改 markdown-rows.mjs 一处，本文件与那边自动同步。

const isDelim = c => c.length > 0 && c.every(x => /^:?-{1,}:?$/.test(x))
// 表格行只覆盖首竖线写法（`| A | B |`）——本仓约定所有表格都用首竖线。
// 放宽到 GFM 的无首竖线写法会把正文里含 `|` 的行大量误判成表格（本 session 实测过 5 条假阳）
const TABLE_ROW_RE = /^\s*\|/

// 围栏掩码 fenceMask 也是共享单源（@seedhuang/retro-skills-utils/markdown/rows）：
// 「围栏内内容算不算结构」只能有一个口径——本文件的 markdown 机械检查与 A 组结构检查若各写一份，
// 同一份卡会在两处得出相反结论。语义（含未闭合围栏的处理）见该文件注释。

const mdFindings = []
const mdFiles = walkFiles(root, { include: /\.md$/, skipDirs: MD_SKIP_DIRS })
if (mdFiles.length === 0) {
  failed = true
  console.error('[markdown] 未找到任何 .md 文件，markdown 检查未实际执行')
}
let tableCount = 0
for (const file of mdFiles) {
  const rel = file.slice(root.length + 1)
  const text = readFileSync(file, 'utf8')
  const lines = text.split(/\r?\n/)
  const { mask, unclosedLine } = fenceMask(lines)

  // 检查 4.1 · 代码围栏配对：未闭合 → 报出开围栏所在行（多余一条 ``` 就会把后面正文吞成等宽字体）
  if (unclosedLine) mdFindings.push({ file: rel, line: unclosedLine, check: '代码围栏未闭合' })

  // 检查 4.2 · 表格列数一致性
  // 三道闸门防误报：① 跳过围栏内部（代码块里的表格骨架不是表）
  // ② 下一行必须是合法分隔行，否则「以 | 开头的行」不算表（正文里的竖线分隔会大量假阳）
  // ③ 分隔行列数必须等于表头列数，对不上就不是一张表 → 跳过不报
  for (let i = 0; i + 1 < lines.length; i++) {
    if (mask[i] || mask[i + 1]) continue
    if (!TABLE_ROW_RE.test(lines[i]) || !TABLE_ROW_RE.test(lines[i + 1])) continue
    const head = splitRow(lines[i])
    const delim = splitRow(lines[i + 1])
    if (!isDelim(delim) || delim.length !== head.length) continue
    tableCount++
    for (let j = i + 2; j < lines.length && !mask[j] && TABLE_ROW_RE.test(lines[j]); j++) {
      const n = splitRow(lines[j]).length
      if (n !== head.length) {
        mdFindings.push({ file: rel, line: j + 1, check: `表格列数不一致（表头 ${head.length} 列，该行 ${n} 列）` })
      }
    }
  }
}

// 检查 4.3 · markdown 不得带 UTF-8 BOM
// 只读前 3 字节比对，不整文件读进内存（本仓规则 powershell-file-encoding：BOM 已导致过两次实际故障）
for (const file of mdFiles) {
  const fd = openSync(file, 'r')
  try {
    const buf = Buffer.alloc(3)
    const n = readSync(fd, buf, 0, 3, 0)
    if (n === 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {
      mdFindings.push({ file: file.slice(root.length + 1), line: 1, check: '文件带 UTF-8 BOM' })
    }
  } finally {
    closeSync(fd)
  }
}

// 检查 4.3b · 源文件（非 .md）不得带 UTF-8 BOM（FR-03）：扫 scripts / skills / src / data 四类源文件根
const SRC_EXT = /\.(mjs|ts|js|cjs|json|css|html|yml|yaml)$/
for (const dir of ['scripts', 'skills', 'src', 'data']) {
  const base = join(root, dir)
  if (!existsSync(base)) continue
  for (const file of walkFiles(base, { include: SRC_EXT, skipDirs: MD_SKIP_DIRS })) {
    const fd = openSync(file, 'r')
    try {
      const buf = Buffer.alloc(3)
      const n = readSync(fd, buf, 0, 3, 0)
      if (n === 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {
        mdFindings.push({ file: file.slice(root.length + 1), line: 1, check: '文件带 UTF-8 BOM' })
      }
    } finally {
      closeSync(fd)
    }
  }
}

// 检查 4.4 · SKILL.md frontmatter 完整性（技能靠 name/description 两个字段加载，缺任一即不可用）
// 只把「含 SKILL.md 的目录」当技能——非技能目录（如技能下嵌套的 node_modules/）不得报「缺少 SKILL.md」
// 口径与 skilldependencies/validate.test.mjs 一致（按 SKILL.md 过滤）
const FM_RE = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/
const skillsRoot = join(root, 'skills')
let skillDirs = []
let frontmatterSkipped = false
if (!existsSync(skillsRoot)) {
  failed = true
  frontmatterSkipped = true
  console.error('[markdown] 未找到 skills/ 目录，frontmatter 检查未实际执行')
} else {
  // 技能目录判定：两层 + 错误契约全在 scripts/common/checks/skill-dir.mjs（唯一真相源），本文件不另写
  skillDirs = listSkillDirs(skillsRoot)
  if (skillDirs.length === 0) {
    failed = true
    frontmatterSkipped = true
    console.error('[markdown] skills/ 下没有任何技能目录，frontmatter 检查未实际执行')
  }
}
for (const name of skillDirs) {
  const p = join(skillsRoot, name, 'SKILL.md')
  // 开头剥 BOM：BOM 已由 4.3 单独报，同一根因不重复报两条
  const fm = FM_RE.exec(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
  if (!fm) {
    mdFindings.push({ file: `skills/${name}/SKILL.md`, line: 1, check: 'frontmatter 缺失或未闭合' })
    continue
  }
  for (const field of ['name', 'description']) {
    if (!new RegExp(`^${field}\\s*:\\s*\\S`, 'm').test(fm[1])) {
      mdFindings.push({ file: `skills/${name}/SKILL.md`, line: 1, check: `frontmatter 缺 ${field}` })
    }
  }
}

for (const f of mdFindings) console.error(`[markdown] ${f.file}:${f.line} ${f.check}`)
// 扫描没真跑（mdFiles 为空，或 frontmatter 检查被跳过）时不得打「通过」——否则会紧跟「check 未通过」自相矛盾
if (mdFindings.length === 0 && mdFiles.length > 0 && !frontmatterSkipped) console.log(`④ markdown 检查通过（${mdFiles.length} 个文件 / ${tableCount} 张表）`)
else if (mdFindings.length > 0) {
  failed = true
  console.error(`[markdown] ${mdFindings.length} 处问题`)
}

// ─────────────────────────────────────────────────────────────────────────────
// ②.56 席位 kind 绑定（spec §3 同步改动）：席位 `templates[*].kind` 必须能在 kind 注册表里解析。
// 2026-12-08：assets 表头比对半段随该技能（已归档到仓外）一并退役（账本模板生成器已删，无磁盘生成物可比）；

// 本段只剩「kind 可解析」这半——它不碰退役技能的产物，仍防模板指向已消失的 kind 字面量。
// ─────────────────────────────────────────────────────────────────────────────
const kindFindings = []
let kindBindings = 0
for (const seat of listSeats()) {
  const m = JSON.parse(readFileSync(modelPathOf(seat), 'utf8'))
  for (const [id, t] of Object.entries(m.templates || {})) {
    kindBindings += 1
    if (typeof t.kind !== 'string' || !kinds[t.kind]) {
      kindFindings.push(`${seat}: templates.${id}.kind 不可解析（${t.kind}）`)
    }
  }
}
for (const f of kindFindings) console.error(`[ledger-kinds] ${f}`)
if (kindFindings.length > 0) failed = true
else console.log(`[ledger-kinds] 席位模板 ${kindBindings} 条 kind 可解析`)

// ─────────────────────────────────────────────────────────────────────────────
// ⑤ .session 结构守卫（只查形状与临时件，不查内容）
// 为什么要有它：文档放置纪律（现由 `scs doc` 承载）定了两条硬规矩——「.session 一级只许有目的的文件夹」与
//   「tmp/ 收尾必须为空」——但此前只有一句要人手动敲的命令，等于没有执行机制（规则写完靠自觉 = 会漏）。
// 为什么不并进 ④：④ 跳过 .session 是因为「内容是个人数据、坏了也不进仓库」；这里查的是**结构**，
//   与内容无关。.session/ 在 .gitignore 里，干净环境（克隆 / CI）根本没有该目录 → 直接通过。
// ─────────────────────────────────────────────────────────────────────────────
const SESSION_DIR = join(root, '.session')
// 封闭清单以本文件的 SESSION_ALLOWED 为准（原放置技能已删，清单随迁到门禁）；sdd-<日期>-<主题>/ 按前缀放行
const SESSION_ALLOWED = new Set(['README.md', 'reviews', 'rule-checks', 'tmp', 'temp', 'myconversationwithai'])
// 目录形态另有一份清单：'log' 只作为**目录**放行（账本落 .session/log/check/runs-YYYY-MM-DD.jsonl）。
// 散文件分支仍用上面 6 项——同名普通文件必须判红：`.session/log` 是文件时账本 mkdir 会 ENOTDIR 静默失效。
const SESSION_ALLOWED_DIRS = new Set([...SESSION_ALLOWED, 'log'])
let sessionOk = true
if (existsSync(SESSION_DIR)) {
  for (const entry of readdirSync(SESSION_DIR, { withFileTypes: true })) {
    const name = entry.name
    if (entry.isDirectory()) {
      if (!SESSION_ALLOWED_DIRS.has(name) && !name.startsWith('sdd-')) {
        sessionOk = false
        console.error(`[session] .session/${name}/ 不在封闭清单里（见本仓 scripts/check-all.mjs 的 SESSION_ALLOWED）`)
      }
    } else if (!SESSION_ALLOWED.has(name)) {
      sessionOk = false
      console.error(`[session] .session/${name} 是一级散文件（一级只许 README.md）`)
    }
  }
  const tmpDir = join(SESSION_DIR, 'tmp')
  if (existsSync(tmpDir)) {
    const leftovers = []
    const walk = (dir, rel) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const r = `${rel}/${e.name}`
        if (e.isDirectory()) walk(join(dir, e.name), r)
        else leftovers.push(r)
      }
    }
    walk(tmpDir, 'tmp')
    for (const r of leftovers) {
      sessionOk = false
      console.error(`[session] .session/${r} 残留（tmp/ 收尾必须为空：该搬 docs/ 或删）`)
    }
  }
  if (sessionOk) console.log('⑤ .session 结构检查通过（一级只含封闭清单档位；tmp/ 为空）')
} else {
  console.log('⑤ .session 结构检查跳过（无该目录：干净环境 / CI）')
}
if (!sessionOk) failed = true

// ─────────────────────────────────────────────────────────────────────────────
// ⑥ 观察产物门禁（S3）：归档三态 + 反向清单 + git 断言 + 过程侧四段 + F-24 窗口状态行
// 文案唯一来源 = formatGateLine(res)；本文件只 console.log，不内联逐条前缀 / 计数行字面量。
// ─────────────────────────────────────────────────────────────────────────────
if (bypass) {
  console.log('⑥ 观察产物门禁跳过（BYPASS）')
} else {
  const gateRes = runObservationGate()
  console.log(formatGateLine(gateRes))
  if (gateRes.findings.length > 0) failed = true
  // 卡面 findings 源在 S1（K-8/K-9 接线）：n/w/b 全部取自实跑值，不写字面量；
  // 阻断非空 → check 变红（否则「阻断」计数只是装饰，仍是假绿）。
  const cardFindings = collectModelFindings()
  const disposed = disposeCardFindings(cardFindings)
  for (const f of disposed.blockers) console.error(`[卡面] ${f.file} ${f.code}: ${f.message ?? ''}`)
  if (disposed.blockers.length > 0) failed = true
  console.log(`[豁免窗口] ${EXEMPT_CARDS.length} 张角色卡（到期 = S4 首次重生成，EXPIRY_EVENT=${EXPIRY_EVENT} / EXPIRY_LANDED=${EXPIRY_LANDED}）；卡面 findings ${cardFindings.length} / 告警 ${disposed.warnings.length} / 阻断 ${disposed.blockers.length}`)
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑦ 可观察判据（S1）：跑公共 CLI `scs check observable --check --json`；失败即 check 非 0。
// 为什么不再调仓内脚本：该校验器被 4 个技能引用（carrier-conventions / dev-workflow /
// rule-inspector / rule-writer），实现已迁到 `skill-common-script`（2026-11-08），仓内不留副本。
// 计数单源 = 子命令的 `--json`（本段不重算、不解析文本）；本段**不走旁路开关**
// （旁路只跳 ⑥，见上方 `:51-56`；不得把本段接进旁路分支）。
// ─────────────────────────────────────────────────────────────────────────────
const obsRun = spawnSync('scs check observable --check --json --terms data/docgen/models/rules/vocab/observable-terms.json --exempt data/docgen/models/rules/vocab/observable-exempt.json', { cwd: root, encoding: 'utf8', shell: true })
if (obsRun.error || obsRun.status === null) {
  failed = true
  console.error(`[observable] 无法执行 scs（${obsRun.error?.code ?? 'status=null'}）：请先全局安装公共 CLI（npm i -g skill-common-script）`)
}
const obsLine = (obsRun.stdout || '').split(/\r?\n/)[0]
let obsJson = null
try { obsJson = JSON.parse(obsLine) } catch { obsJson = null }
if (!obsJson || obsRun.status !== 0 || obsJson.ok !== true) failed = true
if (obsJson) {
  console.log(`[observable] 扫描 ${obsJson.scanned.length} 个 .md / 未豁免命中 ${obsJson.hits.length} 行 / 已豁免 ${obsJson.exemptedLines} 行 / stale ${obsJson.stale.length} 条`)
  for (const h of obsJson.hits) console.error(`[observable] ${h.path}:${h.line}  ${h.terms.join(',')}`)
  // 判定 5「规则文档复制词表」的原因行：`--json` 只在非空时带 `copyProblems`（保 C16 的 5 键形态），
  // 故这里用 `?? []` 兜住空态；不打这行的话，唯一红点会只剩「未豁免命中 0 行」+ `check 未通过`，看不到原因。
  for (const c of obsJson.copyProblems ?? []) console.error(`[observable][copy] ${c}`)
} else {
  console.error('[observable] --json 首行不可解析（校验器前置不过？）')
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑧ 判据引擎（M2 起由统一 gate 承接）：`gate --kind rule` 覆盖 testcase 34 例、A9 结构/预算、A10 共享片段。
// 原 criteria-engine 子命令已退役（spec §5.3 / §6.5）；本段不被旁路开关跳过。
const ceRun = spawnSync(process.execPath, ['src/docgen/builders/cli.ts', 'gate', '--kind', 'rule'], { cwd: root, encoding: 'utf8' })
const ceLines = (ceRun.stdout || '').trim().split(/\r?\n/).filter(Boolean)
if (ceLines[0]) console.log(ceLines[0])
if (ceRun.error || ceRun.status === null) {
  failed = true
  console.error(`[gate-rule] 无法执行统一 gate（${ceRun.error?.code ?? 'status=null'}）`)
} else if (ceRun.status !== 0) {
  failed = true
  if (ceLines.length > 1) console.error(ceLines.slice(1).join('\n'))
  if (ceRun.stderr) console.error(ceRun.stderr)
} else if (!/^rules \d+\/\d+$/.test(ceLines[0] ?? '')) {
  failed = true
  console.error(`[gate-rule] 退出 0 但首行不是「rules N/N」：${ceLines[0]}`)
}
const scRun = spawnSync(process.execPath, [join(root, 'scripts', 'common', 'checks', 'check-skill-criteria.mjs')], { cwd: root, encoding: 'utf8' })
const scLines = (scRun.stdout || '').trim().split(/\r?\n/).filter(Boolean)
if (scLines[0]) console.log(scLines[0])
if (scRun.status !== 0) {
  failed = true
  if (scLines.length > 1) console.error(scLines.slice(1).join('\n'))
  if (scRun.stderr) console.error(scRun.stderr)
} else if (!/^skill-criteria \d+ 条 \/ 绿 \d+ \/ 红 \d+$/.test(scLines[0] ?? '')) {
  failed = true
  console.error(`[skill-criteria] 退出 0 但首行不是「skill-criteria N 条 / 绿 M / 红 K」：${scLines[0]}`)
} else if (scLines.length > 1) {
  console.log(scLines[scLines.length - 1])
}
const auditRun = spawnSync(process.execPath, [join(root, 'scripts', 'rule-eval', 'eval', 'rule-audit-lite.mjs')], { cwd: root, encoding: 'utf8' })
const auditLines = (auditRun.stdout || '').trim().split(/\r?\n/).filter(Boolean)
if (auditLines[0]) console.log(auditLines[0])
if (auditRun.status !== 0) {
  failed = true
  if (auditLines.length > 1) console.error(auditLines.slice(1).join('\n'))
  if (auditRun.stderr) console.error(auditRun.stderr)
} else if (auditLines.length > 1) {
  console.log(auditLines[auditLines.length - 1])
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑨ rule 评测资产机器路径守卫：跑 `scripts/rule-eval/checks/check-machine-paths.mjs`。
// 为什么：`d:\Seed\...` 只在本机可解析，换机/搬家后锚与命令不可复现；2026-11-14 已清一轮，本段防回潮。
// 范围与豁免（v1 留档 / legacy-*）的唯一口径在脚本头注；计数单源 = 子进程首行 `machine-paths ok（N 个文件）`。
// 本段**不走旁路开关**（旁路只跳 ⑥，见上方 `:51-56`）。
// ─────────────────────────────────────────────────────────────────────────────
const mpRun = spawnSync(process.execPath, [join(root, 'scripts', 'rule-eval', 'checks', 'check-machine-paths.mjs')], { cwd: root, encoding: 'utf8' })
const mpFirst = (mpRun.stdout || '').split(/\r?\n/)[0]
if (mpRun.stdout) console.log(mpFirst)
if (mpRun.error) {
  failed = true
  console.error(`[machine-paths] 进程启动失败：${mpRun.error.message}`)
} else if (mpRun.status !== 0) {
  failed = true
  if (mpRun.stderr) console.error(mpRun.stderr)
} else if (!/^machine-paths ok（\d+ 个文件）$/.test(mpFirst)) {
  failed = true
  console.error(`[machine-paths] 退出 0 但首行不是「machine-paths ok（N 个文件）」：${mpFirst}`)
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑩ rule 理解度/执行度题库门禁（S8）：跑 `scripts/rule-eval/eval/rule-questions.mjs check`（含 gate-check）。
// 软门只豁免未签署（E_KEY_SIGN）；E_COVERAGE / E_GATE 等其它错误照常判红。
// 默认软门（答案键未签）；签署后设 RULE_QUESTIONS_HARD_GATE=1 转全量硬门。
// 计数单源 = 子进程末行 `check ok：N 题` / `check 失败：M 个错误`。
// 本段**不走旁路开关**（旁路只跳 ⑥，见上方 `:51-56`）。
// ─────────────────────────────────────────────────────────────────────────────
const RULE_QUESTIONS_HARD = process.env.RULE_QUESTIONS_HARD_GATE === '1'
const rqRun = spawnSync(process.execPath, [join(root, 'scripts', 'rule-eval', 'eval', 'rule-questions.mjs'), 'check', '--rule', 'evidence-before-conclusion'], { cwd: root, encoding: 'utf8' })
const rqLines = (rqRun.stdout || '').trim().split(/\r?\n/).filter(Boolean)
const rqVerdict = judgeRuleQuestionsGate({
  status: rqRun.status,
  stderr: rqRun.stderr,
  summary: rqLines[rqLines.length - 1] ?? '',
  hard: RULE_QUESTIONS_HARD,
  spawnError: rqRun.error,
})
if (rqVerdict.failed) {
  failed = true
  console.error(rqVerdict.line)
} else {
  console.log(rqVerdict.line)
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑪ 其余门禁：模型自由文本 / 卡面组名 / 先改后记 / skill-dir 单源。
// 这些脚本原先只在测试或专项流程里跑，`npm run check` 没覆盖；这里统一接入。
// 每个脚本自己负责判据，本段只看退出码与首行，不重算细节。
// ─────────────────────────────────────────────────────────────────────────────
const runCheck = (label, script, okRe, checkArgs = []) => {
  const t0Gate = process.hrtime.bigint()
  const r = spawnSync(process.execPath, [join(root, 'scripts', script), ...checkArgs], { cwd: root, encoding: 'utf8' })
  logGateRun(label, Number(process.hrtime.bigint() - t0Gate) / 1e6, r.status ?? null, Buffer.byteLength(r.stdout || ''))
  const lines = (r.stdout || '').trim().split(/\r?\n/).filter(Boolean)
  if (lines[0]) console.log(lines[0])
  if (r.error) {
    failed = true
    console.error(`[${label}] 进程启动失败：${r.error.message}`)
    return
  }
  if (r.status !== 0) {
    failed = true
    if (r.stderr) console.error(r.stderr)
    return
  }
  if (okRe && !okRe.test(lines[0] ?? '')) {
    failed = true
    console.error(`[${label}] 退出 0 但首行不符：${lines[0]}`)
  }
}
runCheck('model-prose', 'common/checks/check-model-prose.mjs', /^check-model-prose ok：\d+ 个模型$/)
runCheck('command-layer', 'agent-modeling/checks/check-command-layer.mjs', /^command-layer ok$/)
runCheck('before-after', 'agent-modeling/checks/check-before-after.mjs', /^before-after ok/)
runCheck('skill-dir', 'common/checks/check-skill-dir-single-source.mjs', /^skill-dir ok$/)
runCheck('markdown-generation', 'common/checks/check-markdown-generation.mjs', /^markdown-generation ok/)
// A-6 措辞（spec §9.1 A-6）：docs/prd + docs/guide + skills + README* 里每处「已可判」必须带 J1/夹具 限定；
// 判据载体（spec/testcase/plan）、审计与台账必须引用原句，不计——口径见 gate-record §4.1
runCheck('a6-wording', 'common/checks/check-a6-wording.mjs', /^a6-wording ok/)
// 基线变更说明门（spec §5「基线漂移无说明」）：baseline 相对 HEAD 有变更，就必须在 gate-record 写明该 id
runCheck('baseline-note', 'common/checks/check-baseline-note.mjs', /^baseline-note ok/)
// 索引新鲜度（spec §3 / §4）：索引与源表不一致 / 缺文件 / 空家族都红
runCheck('registry-index', 'common/tools/registry-index.mjs', /^index ok/, ['--check'])
// findings.jsonl（spec §9.1）：开跑前删上轮清单，生成本轮 run 并透传给各产 finding 的门；
// 无 finding 的门也写存活行，供 P4 的 WAIVER_ORPHAN 做 `(code,file)` 差集。
const RUN_ID = `r-${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}`
rmSync(join(root, 'output/registry/findings.jsonl'), { force: true })
// 值形态（spec §5 整句散文）+ 未知类型/节点/布局 + 产物差集：模型契约的静态面
runCheck('model-values', 'common/checks/check-model-values.mjs', /^check-model-values ok/, ['--run', RUN_ID])
// 入参类型契约（spec §6.1 / §6.2 / §6.3）：M 批以独立脚本跑，P4 起接入主干并阻断
runCheck('input-contract', 'common/checks/check-input-contract.mjs', /^input-contract rule \d+ \/ agent \d+ \/ testcase \d+ \/ points \d+ \/ unresolved 0$/)
// 类型边界（spec §6.3 / §18.5 P5-4）：P5-4 起零档阻断——五项全 0 才过，基线档与 `docs/reports/baseline/type-boundary.json` 一并退役
runCheck('type-boundary', 'common/checks/check-type-boundary.mjs', /^type-boundary-zero record 0\/0 as 0\/0 models 0\/0 infra 0\/0 builders 0\/0$/, ['--zero'])
// 技能单一来源（spec §5）：跨技能复制判据 / 悬空指针 / 术语未登记 / 值域术语无锚
runCheck('skill-single-source', 'common/checks/check-skill-single-source.mjs', /^check-skill-single-source ok/)
// 结构化门（spec §7.4 / §8.1）：形态 / 登记 / 参数 / 裸串 / 覆盖 / 双源 / 正交
runCheck('doc-nodes', 'common/checks/check-doc-nodes.mjs', /^check-doc-nodes ok/)
// 表达能力覆盖门 L1 / L2（spec §7.1 / §7.2）：产物结构无布局可表达 / 算子无判定理由 → 计数可见；
// T5 起以 `--check` 调用：散文七码（prose-scan）已并入该门，七码全 0 才放行
runCheck('expressiveness', 'common/checks/check-expressiveness.mjs', /^expressiveness ok/, ['--check'])
// 算子体系（spec §9 A-1 / A-3 / A-6）：元数据自证、自检表、语义映射校验。
runCheck('operator-audit', 'common/tools/operator-audit.mjs', /^operators \d+\/\d+$/, ['--run', RUN_ID])
runCheck('semantic-map', 'common/tools/semantic-map.mjs', /^rows \d+\/\d+$/, ['--check'])
// 门 12/12 已全绿（X4 批 6 后）：接入十二门与产物句审计（spec §9 A-4 / A-5）
runCheck('operator-system', 'common/checks/check-operator-system.mjs', /^ok\s+PRIMITIVE_ENTRY /)
// 陈述通道（spec §6.5 / §12.2 唯一例外）：S2 起注册但**带 `--report`**（B 类降级需可见性），S4 才转阻断
runCheck('statement', 'common/checks/check-statement.mjs', /^statement passthrough \d+ holds \d+ incomplete \d+$/)
// 句审计必须先跑：`output/registry/sentence-audit.json` 是 type-coverage / statement-passthrough 的唯一输入
runCheck('sentence-audit', 'common/tools/sentence-audit.mjs', /^sentences \d+\/\d+ files \d+\/\d+$/, ['--check'])
runCheck('selfcheck-type-coverage', 'common/tools/system-selfcheck.mjs', /^type-coverage /, ['--table', 'type-coverage', '--run', RUN_ID])
runCheck('selfcheck-shape', 'common/tools/system-selfcheck.mjs', /^shape /, ['--table', 'shape', '--run', RUN_ID])
runCheck('selfcheck-orthogonal', 'common/tools/system-selfcheck.mjs', /^orthogonal /, ['--table', 'orthogonal', '--run', RUN_ID])
runCheck('selfcheck-sayable', 'common/tools/system-selfcheck.mjs', /^sayable /, ['--table', 'sayable', '--run', RUN_ID])
// 报告项（不阻断）：judge 整句直通 args.text 的算子数 / 排版兜底掩盖的散文句数
runCheck('selfcheck-statement', 'common/tools/system-selfcheck.mjs', /^statement-passthrough /, ['--table', 'statement-passthrough', '--run', RUN_ID])
// 豁免登记（spec §3.2 / §6.4）：**最后跑**——孤儿对账要读本轮 findings.jsonl 的过滤前全集（各 finding 门已写）
runCheck('waivers', 'common/checks/check-waivers.mjs', /^check-waivers ok/, ['--findings', 'output/registry/findings.jsonl', '--run', RUN_ID])
// 执行侧提交留痕一致性守卫（提交留痕 spec §3.2）：run ↔ accepted 提交账双向闭合；legacy run 不追溯。
runCheck('exec-submissions', 'rule-eval/checks/check-exec-submissions.mjs', /^exec-submissions ok（\d+ run \/ \d+ accepted；legacy \d+）$/)
// 布局守卫（spec §6.2）：旧目录复活 / 跨 skill 私有 import / common 反向依赖 / 层级推根 一律红
runCheck('scripts-layout', 'common/checks/check-scripts-layout.mjs', /^scripts-layout ok/)
// 命令行自描述：skill-facing 命令必须有 --help + specSource；兼容层只做 re-export
runCheck('cli-help', 'common/checks/check-cli-help.mjs', /^check-cli-help ok/)
runCheck('legacy-paths-shim', 'common/checks/check-legacy-paths.mjs', /^check-legacy-paths ok/, ['--phase=shim'])
// ─────────────────────────────────────────────────────────────────────────────
// ⑫ 可判层六器（core-rollout）：slots / contracts / single-source / attribution / vocab / skill-refs。
// 六器的判据在器内，本段只看退出码（不传 okRe）——它们的首行是 `CODE : n` 码行，
// 逐码断言等于在总门里再抄一份判据，改一处要改两处；判据单源留在各器。
// 切换某器到默认阻断的唯一条件见 spec（覆盖 ≥3 次真实改动且误报 = 0），本段不预设。
// ─────────────────────────────────────────────────────────────────────────────
runCheck('check-slots', 'common/checks/check-slots.mjs', null, ['--carrier', 'agent'])
// 语义类型（spec B0）：首行是 `CODE : n` 码行，判据在器内，本段只看退出码
runCheck('check-semantic-types', 'common/checks/check-semantic-types.mjs', null)
runCheck('check-contracts', 'common/checks/check-contracts.mjs', null, ['--carrier', 'agent', '--run'])
runCheck('check-single-source', 'common/checks/check-single-source.mjs', null, ['--carrier', 'agent', '--tier', 'T1'])
// 真件 exit 0：D 批把连接符移出数据后 `FORM_IMPL_IN_DATA` 已归零（`baselineOf` 恒 0），新增一处即红
runCheck('check-attribution', 'common/checks/check-attribution.mjs', null, ['--carrier', 'agent'])
runCheck('check-vocab', 'common/checks/check-vocab.mjs', null, ['--carrier', 'agent'])
// 有 `SKILL_REF_WARN : 2`（非阻断存量告警）但 exit 0；`SKILL_REF_BROKEN` 仍是 0
runCheck('check-skill-refs', 'common/checks/check-skill-refs.mjs', null)
// rule 侧不是 agent 侧的镜像：rule 模型没有 duty / seat / triggers / display，故
// VALUE_NOT_IN_VOCAB、TRIGGER_UNKNOWN（slots）、STRUCT_FIELD_IN_DATA、CONTENT_NOT_ID、DISPLAY_UNMARKED
// （attribution）在 rule 载体上结构性恒 0；rule 侧真正生效的是 FORM_IMPL_IN_DATA / RENDER_DRIFT /
// SLOT_UNREGISTERED / SOURCE_NOT_WHITELISTED / SAME_TEXT_ACROSS_SEATS。
// 接这边的目的是堵 rule 载体回归（此前只在人工 runbook T2 档跑），不宣称逐码对称。
runCheck('check-slots-rule', 'common/checks/check-slots.mjs', null, ['--carrier', 'rule'])
runCheck('check-contracts-rule', 'common/checks/check-contracts.mjs', null, ['--carrier', 'rule', '--run'])
runCheck('check-single-source-rule', 'common/checks/check-single-source.mjs', null, ['--carrier', 'rule', '--tier', 'T1'])
runCheck('check-attribution-rule', 'common/checks/check-attribution.mjs', null, ['--carrier', 'rule'])
runCheck('check-vocab-rule', 'common/checks/check-vocab.mjs', null, ['--carrier', 'rule'])
// 外部输入登记门（观察期）：扫出未登记的命令 / 环境变量只打印，不看首行、只认退出码；
// 脚本恒 exit 0（`--strict` 才判红，本任务不接入），故这里不会因存量未登记项把 check 弄红。
runCheck('fingerprint-inputs', 'common/checks/check-fingerprint-inputs.mjs', null)

if (failed) {
  console.error('check 未通过')
  process.exitCode = 1          // 不要 process.exit(1)：管道/CI 下会截断 stdout，正好隐藏要报的 findings
} else {
  console.log(skipTests ? 'check 部分通过（测试段已跳过：本次未执行任何用例）' : 'check 全部通过')
}
