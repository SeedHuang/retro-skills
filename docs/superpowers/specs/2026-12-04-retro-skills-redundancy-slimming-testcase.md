# retro-skills 冗余与目录瘦身 —— 测试用例（testcase）

> **编写者：senior-sdet**
>
> **编写时间**：2026-12-04（第 1 轮）；2026-12-04（第 2 轮修订）
>
> **独立性声明**：本文件由 senior-sdet 依据 PRD 原文（`docs/prd/20261204153013-retro-skills-redundancy-slimming.md`，下文简称 PRD，行号均指该文件）编写。本席未参与实现、未修改任何被测算代码、未改 `package.json`、未改 PRD。文件中的所有「判据」栏是**供施工方与审核方执行的命令/断言**，不是本席的执行记录（本席权限为不跑任何命令，见 §1 第 4 行）。若后续由同一实例实施 R1–R10 任一条，则「编写者 ≠ 施工者」不成立，须换席复核后才可作验收依据。
>
> **需求源（唯一权威）**：`docs/prd/20261204153013-retro-skills-redundancy-slimming.md`。
>
> **评审账（只读）**：`.session/reviews/2026-12-04-redundancy-slimming/round-check.md`（第 1 轮，结论「打回」）。
>
> **落点**：`docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-testcase.md`（本文件为本次唯一写入产物）。
>
> **状态**：**第 3 轮（待复审）**。第 1 轮（P0 1 + P1 13 + P2 7）与第 2 轮（P1 4 + P2 6）均已逐条处置，处置表见 §6；仍未闭合的 3 条标「待用户裁定」，见 §5.2。本轮为末轮：所有判据按「照抄命令即可执行」写。用例未被执行。

---

## 0 术语表（每个术语都给中文解释）

| 术语 | 中文解释 |
|---|---|
| A-1（批次） | PRD 里对「同形 CLI 解析」的三份文件批次命名，落点是 `md-table` / `rule-eval-session` / `rule-eval-status` |
| 同形 | 三份文件的 `valueOf` 缺值判断逐字相同、退出通道都是 `fail(2, msg)`，因此可以抽同一份 helper |
| helper | 被抽出来的公共函数；本次是 `parseFlags(argv, spec, onError, { bool, equals })` |
| spec 映射 | helper 的入参：`{ '--flag': 'key' }`，把命令行旗标名映射成输出对象的属性名（解决 `--lock-id → lockId` 这类改名） |
| bool 旗标 | 只表示开关、后面不跟值的旗标（如 `--json`），helper 不得吞掉下一个 token |
| equals 形态 | 允许 `--flag=value` 的写法（如 `--report-staleness=mtime`），与空格形态并存 |
| onError 注入 | helper 不自己决定怎么退出，而是调用方传入 `onError(msg)`；helper 负责 `throw onError(msg)`，从而保留 `fail(2,msg)`、`fail(2,msg,'bad_arg')`、`console.error + process.exit` 三种退出通道 |
| 退出通道 | 出错时走哪条路退出：抛 `fail(2,…)`（可带码）/ 直接 `console.error + process.exit(2)` |
| 报错文案 | 写到 stderr 的固定字符串（如 `未知参数：--bogus`、`--json 缺值`）。迁移只许搬移，不许改字 |
| 未使用导出 | 在 `src/` 里 `export` 了、但在全仓任何非自身文件里零引用的符号 |
| 候选（清单） | 扫描器给出「可能可删」的符号列表。候选 ≠ 可删，必须人工复核 |
| baseline（登记表） | `data/quality/unused-exports-baseline.json`：人工确认的判定与理由，用来降噪，避免每轮重判 |
| 三态判定 | baseline 每条 `decision` 取 `delete`（删）/ `keep`（留）/ `confirm`（需确认）之一 |
| 降噪 | baseline 中 `decision=keep` 的项只进输出 `kept` 数组，不再进 `candidates` 数组 |
| 活符号 | 看着像死代码、实际有读者的符号（如只有两行 re-export 的兼容垫片，仍有 2 个活读者） |
| 误报面 | 扫描器已知会误报的输入类型（动态 `import()`、非字面量说明符、只经字符串路径使用的符号、`node xxx.ts` 直接执行的入口） |
| 动态说明符 | `import(someVar)` 这种参数不是字符串字面量的写法，静态分析拿不到目标，必然可能误报 |
| barrel 再导出 | `index.ts` 里 `export * from './x'` 这类汇总再导出，引用索引必须穿透它 |
| 观察期 | 门禁接线第一阶段：只打印候选数量，不判红（exit 0） |
| 转正 | 门禁接线第二阶段：`当前候选数 > baseline 数` 才判红，且只拦「新增」 |
| 脏树 | `git status --porcelain --untracked-files=no` 有输出（有未提交的**被跟踪**改动） |
| 冷克隆 | 刚 `git clone` 下来、还没跑过任何生成命令的仓库；此时 `output/` 不存在 |
| 生成前置门 | `npm run check` 开头那段：`output/agents`、`output/rules`、`output/registry` 等缺一个就直接 exit 1（`scripts/check-all.mjs:42-55`） |
| 布局守卫 | `check-scripts-layout.mjs`：管 `scripts/` 的目录归属、文件命名、依赖方向 |
| 判据失能 | 判据扫到 0 个对象仍报「通过」。此时「0 条问题」证明的是没扫到东西，不是合格 |
| 批次（提交批） | 一次删除动作对应一个提交，文件数 ≤ 10，提交信息含批次号与文件数 |
| 目录级删除 | 一次删除整个目录（`git status` 里形如 ` D <dir>/…` 的成片删除），必须先有书面判定 |
| 契约假设 | PRD 未定义、但本 testcase 必须能判定的接口项（字段名、参数名、取值域），集中登记在 §2.1，作为对施工方 spec 的硬要求 |
| 夹具（fixture） | 为触发某条判据而临时构造的最小目录树，放在仓外临时目录或 `tmp/` 下，不污染被跟踪件 |
| 待裁定项 | 本席无权裁决、须由用户二选一的问题，集中登记在 §5.2 |

---

## 1 交付物声明（写入范围 / 越界处置 / 命令）

| # | 声明项 | 内容 |
|---|---|---|
| 1 | 本轮写入文件 | 只有 `docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-testcase.md` 一个 |
| 2 | 未写入 | 未改 PRD、未写 spec、未写 plan、未改 `src/`、`scripts/`、`data/`、`package.json`、`skills/`、`output/`、`progress.md`、`gate-record.md`；未创建 `.session/` 下文件（评审账由主 agent 与审计席维护，本席只读） |
| 3 | 越界处置动作 | **0 项**。本轮无越界写入，故无越权清单、无待复原文件、无复算请求 |
| 4 | 命令执行 | 本席无命令权限（不跑任何命令）。本文件出现的仓库事实均来自 Read / Glob / Grep 的读取结果（锚见 §2），不含任何 shell 输出；判据栏给的是供他方执行的命令 |
| 5 | 与当前工作树的关系 | 任务说明称工作树存在未提交改动（根 `rules/` 已删、`rule-baseline.mjs` 已补 `--rules-dir`、`SKILL.md` 与 `architecture.md:24` 已改）。本文件**不假设**这些改动一定落地，用例按「最终应有行为」写，并把这些点当作**必须被验证**的对象（见 R6 / R7）；TC-R7-03 因此同时给出「已提交」与「未提交」两种 diff 口径 |
| 6 | git 写操作 | 本席不执行任何 git 写操作（不 commit、不 checkout、不 restore） |
| 7 | 本轮修订范围 | 只动本文件：新增 §2.1 契约假设、§5.2 待裁定项；改 §3 的 R1–R10 判据；重算 §4 计数与 §8 覆盖总表；填 §6 处置表与 §7 建议表 |

---

## 2 事实基线与依据锚

> 口径：本席用 Read / Glob / Grep 读数；「复跑命令」列给审核方独立复算。行号以读取当时的文件为准；若施工后行号漂移，**以命令定位为准，不以行号为准**（见 §5.1 观察 1）。

| # | 事实 | 值 / 原文摘句 | 锚（path:line + 原文） | 复跑命令（审核方） |
|---|---|---|---|---|
| 1 | `scripts/` 内 `^function parseArgs` 份数 | 14 份（与 PRD:39 一致） | `scripts/dev-workflow/checks/check-plan.mjs:37` 原文 `function parseArgs(cmd, argv) {`；`scripts/rule-eval/eval/rule-clean.mjs:31` 原文 `function parseArgs(argv) {` | `rg -n "^function parseArgs" scripts` → 14 行 |
| 2 | 三份同形的缺值判断（逐字相同） | 三处同一行 | `scripts/common/doc/md-table.mjs:18` 原文 `if (v === undefined \|\| v === '' \|\| v.startsWith('--')) throw fail(2, ${flag} 缺值)`；`scripts/rule-eval/eval/rule-eval-session.mjs:17` 同形；`scripts/rule-eval/eval/rule-eval-status.mjs:21` 同形但多一个 `'bad_arg'` 实参 | `rg -n "缺值" scripts/common/doc/md-table.mjs scripts/rule-eval/eval/rule-eval-session.mjs scripts/rule-eval/eval/rule-eval-status.mjs` |
| 3 | 未知参数文案 | md-table/session 为 `未知参数：${a}`，status 同文案但带码 `'bad_arg'` | `scripts/common/doc/md-table.mjs:25` 原文 `else throw fail(2, 未知参数：${a})`；`scripts/rule-eval/eval/rule-eval-status.mjs:37` 原文 `else throw fail(2, 未知参数：${a}, 'bad_arg')` | `rg -n "未知参数" scripts/common/doc/md-table.mjs scripts/rule-eval/eval/rule-eval-session.mjs scripts/rule-eval/eval/rule-eval-status.mjs` |
| 4 | status 的错误输出形态 | `--json` 时错误 JSON 走 stdout，含 `error.code` | `scripts/rule-eval/eval/rule-eval-status.mjs:158` 原文 `` process.stdout.write(`${JSON.stringify({ error: { code: e.code ?? 'error', message: e.message }, next }, null, 2)}\n`) `` | `rg -n "error: \{ code" scripts/rule-eval/eval/rule-eval-status.mjs` |
| 5 | status 的 equals 形态 | 存在两条分支：空格形态与 `=` 形态 | `scripts/rule-eval/eval/rule-eval-status.mjs:36` 原文 `else if (a.startsWith('--report-staleness=')) o.staleness = a.slice('--report-staleness='.length)` | `rg -n "report-staleness=" scripts/rule-eval/eval/rule-eval-status.mjs` |
| 6 | status 互斥/空项/码 | 四条分支各有专属码 | `scripts/rule-eval/eval/rule-eval-status.mjs:39` 原文 `if (ruleArg !== null && rulesArg !== null) throw fail(2, '--rule 与 --rules 不能同时给', 'conflict')` | `rg -n "conflict\|empty_rules\|bad_staleness\|missing_rule" scripts/rule-eval/eval/rule-eval-status.mjs` |
| 7 | 现有回归资产（status 未知参数） | 断言 exit 2 | `scripts/rule-eval/eval/rule-eval-status.test.mjs:225` 原文 `assert.equal(runCli(['--rule', rule, '--root', root, '--bogus']).status, 2)` | `rg -n "--bogus" scripts/rule-eval/eval/rule-eval-status.test.mjs` |
| 8 | 现有回归资产（session 缺值） | 断言 exit 2 | `scripts/rule-eval/eval/rule-eval-session.test.mjs:122` 原文 `assert.equal(runCli(['begin', '--rule', 'a', '--model', 'M1', '--root']).status, 2)` | `rg -n "参数缺值" scripts/rule-eval/eval/rule-eval-session.test.mjs` |
| 9 | 现有回归资产（md-table） | 无参 → exit 2；无「缺值」断言 | `scripts/common/doc/md-table.test.mjs:53` 原文 `assert.equal(spawnSync(process.execPath, [CLI], { encoding: 'utf8' }).status, 2)` | `rg -n "缺值" scripts/common/doc/md-table.test.mjs` → 0 命中（缺口，见 TC-R1-08 附注） |
| 10 | 规则库单源 | 产出物落 `output/rules` | `src/layout.ts:21` 原文 `export const rulesDir = (root = REPO) => join(artifactsRoot(root), 'rules');` | `rg -n "export const rulesDir" src/layout.ts` |
| 11 | 评分链入口与参数 | 不带 `--rules-dir` 时 scs 会扫到空库 | `package.json:42` 原文 `"rules:score": "node scripts/rule-eval/eval/rule-baseline.mjs --check-only --out tmp/score-after",`；`scripts/rule-eval/eval/rule-baseline.mjs:60` 原文（节选，逐字）`'--rules-dir', rulesDir(REPO)` | `rg -n "rules:score" package.json`；`rg -n "'--rules-dir'" scripts/rule-eval/eval/rule-baseline.mjs` |
| 12 | 评分链脏树前置 | 脏树 exit 2 | `scripts/rule-eval/eval/rule-baseline.mjs:56` 原文 `` if (dirty) { console.error(`DirtyWorkTree: ${dirty.split(/\r?\n/)[0]}`); process.exit(2) } `` | `rg -n "DirtyWorkTree" scripts/rule-eval/eval/rule-baseline.mjs` |
| 13 | 评分链成功输出 | `baseline N 条；rules M 份` | `scripts/rule-eval/eval/rule-baseline.mjs:73` 原文 `` console.log(`baseline ${records.length} 条；rules ${manifest.rulesSha256.length} 份`) `` | `rg -n "baseline \$\{records.length\}" scripts/rule-eval/eval/rule-baseline.mjs` |
| 14 | 评分链的前置失败通道（不落文件） | `InvalidInputPath` 后 `process.exit(2)`；写盘在其后 | `scripts/rule-eval/eval/rule-baseline.mjs:58` 原文 `` if (!existsSync(ANNOTATIONS)) { console.error(`InvalidInputPath: ${ANNOTATIONS}`); process.exit(2) } ``；`:70` 原文 `mkdirSync(outDir, { recursive: true })`；`:71` 原文 `writeFileSync(baselineFile, JSON.stringify(records, null, 2) + '\n')` | `rg -n "InvalidInputPath\|mkdirSync(outDir" scripts/rule-eval/eval/rule-baseline.mjs` |
| 15 | 现役规则库内容（V-7 的 N≥1 依据） | `output/rules/` 下有 1 份 md | `output/rules/evidence-before-conclusion.md`（Glob `output/rules/*.md` → 1 条） | `node -e "console.log(require('fs').readdirSync('output/rules').filter(f=>f.endsWith('.md')).length)"` → 期望 `1` |
| 16 | 总门禁末行 | `check 全部通过` | `scripts/check-all.mjs:810` 原文 `console.log('check 全部通过')` | `rg -n "check 全部通过" scripts/check-all.mjs` |
| 17 | 生成前置门 | 缺 `output/*` 即 exit 1 | `scripts/check-all.mjs:51` 原文 `` console.error(`[生成前置门] ${rel} 缺失或不存在：先跑 \`${cmd}\`（output/ 不进 git，生成后再跑 npm run check）`) `` | `rg -n "生成前置门" scripts/check-all.mjs` |
| 18 | 布局守卫输出契约与命名规则 | `scripts-layout ok（N 个文件）`；文件须小写 kebab | `scripts/common/checks/check-scripts-layout.mjs:197` 原文 `` console.log(`scripts-layout ok（${files} 个文件）`) ``；`:17` 原文 `const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.test)?\.mjs$/` | `rg -n "scripts-layout ok" scripts/common/checks/check-scripts-layout.mjs` |
| 19 | 布局守卫的旧目录判据 | 旧目录复活即 `E_LEGACY` | `scripts/common/checks/check-scripts-layout.mjs:90` 原文 `if (existsSync(join(scriptsDir, name))) push('E_LEGACY', 'scripts/${name}', '旧目录名不得复活（按归属迁到 common/ 或 <skill>/）')` | `rg -n "E_LEGACY" scripts/common/checks/check-scripts-layout.mjs` |
| 20 | 允许的功能组 | `common` 下只允许 lib/checks/doc/tools | `scripts/common/checks/check-scripts-layout.mjs:15` 原文 `const COMMON_GROUPS = new Set(['lib', 'checks', 'doc', 'tools'])` | `rg -n "COMMON_GROUPS" scripts/common/checks/check-scripts-layout.mjs` |
| 21 | legacy 路径门禁的扫描排除表 | `docs/ data/ output/ dist/ tmp/ .session/` 不在扫描范围 | `scripts/common/checks/check-legacy-paths.mjs:23` 原文 `const EXCLUDED = ['docs/', 'data/', 'output/', 'dist/', 'tmp/', '.session/', 'node_modules/']` | `rg -n "const EXCLUDED" scripts/common/checks/check-legacy-paths.mjs` |
| 22 | 路径串现状（R7 目标） | 两处已是 `output/rules` | `skills/rule-modeling/SKILL.md:3` 原文 `…渲染成 output/rules/<id>.md 并过 gate…`；`skills/rule-modeling/SKILL.md:27` 原文 `` 5. **生成**：`npm run rules:check` → … 落 `output/rules/<id>.md` ``；`docs/architecture.md:24` 原文 `  output/rules/       ──同步──►  ~\.trae-cn\user_rules\` | `rg -n "output/rules" skills/rule-modeling/SKILL.md docs/architecture.md` |
| 23 | 活入口（扫描器误报面） | `cli.ts` 被门禁以子进程调用 | `scripts/check-all.mjs:277` 原文 `const g = spawnSync(process.execPath, ['src/docgen/builders/agents/cli.ts', 'gate'], { cwd: root, encoding: 'utf8', env: gateEnv })` | `rg -n "agents/cli.ts" scripts/check-all.mjs` |
| 24 | 目录基线（R9 保留对象） | handoffs 114 篇；after 22 篇；plans 82 篇；definitions 三份 `.gitkeep` | `docs/handoffs/2026-12-04-prose-scan-t0.md`（Glob `docs/handoffs/*` 提示 `Showing 100 of 114`）；`docs/after/20261117195000-rule-eval-glm-full-reexam-retrospective.md`（22 条）；`data/docgen/definitions/agent/.gitkeep`、`.../common/.gitkeep`、`.../rule/.gitkeep` | `(Get-ChildItem docs/handoffs -Filter *.md).Count`；`(Get-ChildItem docs/after -Filter *.md).Count`；`(Get-ChildItem docs/superpowers/plans -Filter *.md).Count`；`(Get-ChildItem data/docgen/definitions -Recurse -Force -Filter .gitkeep).Count` |
| 25 | baseline 落点现状 | `data/quality/` 下只有一份注释文件，尚无未使用导出 baseline | `data/quality/.inspector-annotations.json`（Glob `data/quality/*` → 1 条） | `Get-ChildItem data/quality -Force \| Select-Object -ExpandProperty Name` |
| 26 | 本地产物目录被忽略 | `tmp/`、`output/` 等不进 git | `.gitignore:29` 原文 `tmp/`；`.gitignore:33` 原文 `output/` | `rg -n "^(tmp\|output)/$" .gitignore` |
| 27 | 依赖现状（Q-2 的基线） | `dependencies` 仅 1 个；`devDependencies` 仅 2 个 | `package.json:52` 原文 `"@seedhuang/retro-skills-utils": "~0.1.0"`；`package.json:58` 原文 `"@types/node": "^26.6.11",`；`package.json:59` 原文 `"typescript": "^7.0.2"` | `node -e "const p=require('./package.json');console.log(Object.keys(p.dependencies).join(','), '/', Object.keys(p.devDependencies).join(','))"` |

---

## 2.1 契约假设（本 testcase 强制要求实现的接口）

> **性质**：PRD 未定义这些字段名与参数名；但判据要能判定，就必须有确定的名字。本席**在此把它们定为硬要求**：本次 spec 的「接口契约」段必须逐字落实本表；spec 若改名，则本文件同批替换（同一次提交内改完，不留跨轮、不留「以定名为准」的活口）。
>
> **依据**：PRD:143-147（`getExportsOfModule`、引用索引、`tmp/unused-exports.json` + stdout、baseline 三项）只定了「有什么」，没定「叫什么」；PRD:177（`当前候选数 > baseline 数`）只定了比较关系。

| 接口项 | 类型 / 取值域 | 中文语义 | 落点 |
|---|---|---|---|
| `file` | string（**相对 `--root` 的路径**，`/` 分隔；`--root` 缺省为仓根时即仓内相对路径） | 该符号所在文件；扫描输出与 baseline **必须同口径** | 扫描输出与 baseline 共用 |
| `symbol` | string | 导出符号名 | 同上 |
| `dynamicNote` | string（可为空串） | 误报面说明；非动态说明符时必须是空串，动态说明符时必须非空 | 扫描输出 `candidates[]` |
| `reason` | string（非空） | 人工判定理由（「为什么删/留/需确认」） | baseline 每条 |
| `decision` | enum：`delete` \| `keep` \| `confirm` | 删 / 留 / 需确认 三态 | baseline 每条 |
| `scannedFiles` | number | 本轮扫过的 `src/**/*.ts` 文件数 | 扫描输出顶层 |
| `candidates` | array | 未登记候选（已 `keep` 的不在此列） | 扫描输出顶层 |
| `kept` | array | baseline 中 `decision=keep` 的项（降噪结果） | 扫描输出顶层 |
| `--root` | string（目录） | 扫描根；夹具用 | 扫描器参数 |
| `--baseline` | string（文件） | baseline 路径；缺省取 `data/quality/unused-exports-baseline.json` | 扫描器参数 |
| `--strict` | bool | 严格模式：`candidates.length > baseline 条数` 即 exit 1；**失败时 stderr 必须逐行点名新增符号，格式 `file:symbol`（同日多符号可同行）** | 扫描器参数 |
| `--out` | string（文件） | 机器 JSON 输出路径；缺省 `tmp/unused-exports.json` | 扫描器参数 |

**假设 A-1（归属）**：`rule-eval-status.mjs` 属于 A-1 三份之一（以 PRD §3.1 的 A-1 批次表 PRD:131 为准）；PRD:54 只是「差异举例」列，不构成把它排除出 A-1 的依据（该行同时给它的判据是「文案与码不同」→ 迁移须保留 `'bad_arg'`，见 TC-R1-04/06/07）。

**假设 A-2（比较口径）**：`当前候选数 > baseline 数` 中的「候选数」取 `candidates.length`（**不含** `kept`）；「baseline 数」取 baseline 数组长度。

**假设 A-3（路径口径，第 2 轮 P1-1 的落地）**：`file` 一律**相对本次扫描的 `--root`**，baseline 里同一符号必须写同口径路径。因此：不传 `--root`（仓根）时 `file` 形如 `src/docgen/builders/agents/cli.ts`；传 `--root <fixture>/A` 时 `file` 形如 `src/a1.ts`。**禁止**一边按仓根写、一边按夹具根写——`(file, symbol)` 是配对键，口径不一致会让 `kept` 永不命中、`candidates` 虚增（正是第 2 轮判红的成因）。

---

## 3 用例（R1–R10）

约定：类型列 **P = 正例**、**N = 负例**、**B = 边界**。用例编号 `TC-R<需求号>-<序号>`。所有「TAP」判据统一用 `node --test --test-reporter=tap <file>` 取 `# fail 0`（默认 reporter 打的是 `ℹ fail 0`，不可混用）。

### 3.1 R1 —— CLI 参数解析 helper + A-1 三份迁移（源：PRD:16、PRD:112-135）

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-R1-01 | P | helper 落地后 md-table 正常路径零变化（stdout 出表 / `--out` 落文件） | 已实现 `scripts/common/lib/cli-args.mjs` 且 md-table 已改为调用它；临时目录可写 | 1) 造 `t.json` 内容 `{"headers":["项","结果"],"rows":[["A","pass"]],"align":["left","left"]}`；2) `node scripts/common/doc/md-table.mjs --json t.json`；3) `node scripts/common/doc/md-table.mjs --json t.json --out t.md` | 两次 exit 0；步骤 2 stdout 首行含表头词 `项` 与 `结果`；步骤 3 生成 `t.md` 且同一行含 `A` 与 `pass` | `node --test --test-reporter=tap scripts/common/doc/md-table.test.mjs` 输出 `# fail 0` 且 exit 0；`Select-String -Path t.md -Pattern 'A.*pass'` 命中（与 `:45` 的表头正则断言同源） |
| TC-R1-02 | P | helper 落地后 session 的 begin/end/list 三子命令零变化 | 同上；`--root` 指向临时目录 | 1) `node scripts/rule-eval/eval/rule-eval-session.mjs begin --rule a --model M1 --root <tmp>`；2) `… end --rule a --model M1 --status pass --root <tmp>`；3) `… list --root <tmp>` | 三步 exit 0；步骤 1 stdout 两行，分别以 `session: ` 与 `lockId: ` 开头；步骤 3 输出以 `session ` 开头的行 | `node --test --test-reporter=tap scripts/rule-eval/eval/rule-eval-session.test.mjs` → `# fail 0`；步骤 1 首行匹配 `/^session: /`（`scripts/rule-eval/eval/rule-eval-session.mjs:46`） |
| TC-R1-03 | P | helper 落地后 status 正常路径零变化（`--rule` / `--rules` / `--json`） | 同上；仓库内存在规则 id `evidence-before-conclusion` | 1) `node scripts/rule-eval/eval/rule-eval-status.mjs --rule evidence-before-conclusion --json`；2) `… --rules evidence-before-conclusion --json` | 两次 exit 0；stdout 可 `JSON.parse` 且 `rules` 为数组、`rules[0].state` 为字符串 | `node --test --test-reporter=tap scripts/rule-eval/eval/rule-eval-status.test.mjs` → `# fail 0`（含 `:214` 的只读断言、`:343` 的 `--rules` 断言） |
| TC-R1-04 | N | 三份的 **未知参数** → 仍是 exit 2 且文案逐字不变 | 三份已迁移 | 1) `node scripts/common/doc/md-table.mjs --json x --bogus`；2) `node scripts/rule-eval/eval/rule-eval-session.mjs list --bogus`；3) `node scripts/rule-eval/eval/rule-eval-status.mjs --rule a --json --bogus` | 三次 exit 2；1/2 的 stderr 含 `InvalidInput: 未知参数：--bogus`；3 的 stdout JSON `error.code === 'bad_arg'` 且 `error.message` 含 `未知参数：--bogus` | `node --test --test-reporter=tap scripts/rule-eval/eval/rule-eval-status.test.mjs` → `# fail 0`（`:225` 已断言 exit 2）；1/2 用 `2>&1 \| Select-String -SimpleMatch '未知参数：--bogus'` 命中 |
| TC-R1-05 | N | 三份的 **缺值** → exit 2 且文案逐字不变（末尾缺值 / 后跟另一旗标） | 同上 | 1) `md-table --json`；2) `md-table --json --out x`；3) `session begin --rule a --model M1 --root`；4) `status --rule` | 四次 exit 2；1/2 stderr 含 `--json 缺值`；3 stderr 含 `--root 缺值`；4 stderr（`--json` 下为 JSON）含 `--rule 缺值` | `node --test --test-reporter=tap scripts/rule-eval/eval/rule-eval-session.test.mjs` → `# fail 0`（`:122-124`）；1/2 用 `Select-String -SimpleMatch '--json 缺值'` 命中；md-table 的缺值断言若不存在须先补（见 TC-R1-08 附注） |
| TC-R1-06 | N | status 的 **`=` 形态**与专属错误码不被 helper 吃掉 | 同上 | 1) `status --rule a --report-staleness=bogus`；2) `status --rule a --report-staleness=bogus --json` | 1 退出 2 且 stderr 含 `--report-staleness 只认 mtime / existence`；2 的 JSON `error.code === 'bad_staleness'` | `rg -n "report-staleness=" scripts/rule-eval/eval/rule-eval-status.mjs` 命中（分支存在，`scripts/rule-eval/eval/rule-eval-status.mjs:36`）；该行为须有回归断言：`rg -n "report-staleness=" scripts/rule-eval/eval/rule-eval-status.test.mjs` 执行前零命中 → 施工方须补一条断言，补后 `node --test --test-reporter=tap <file>` `# fail 0` |
| TC-R1-07 | N | status 的互斥/空项/去重分支保持原判 | 同上；仓库内存在规则 id `evidence-before-conclusion` | 1) `status --rule evidence-before-conclusion --rules evidence-before-conclusion`；2) `status --rules ' , '`；3) `status --rules 'a,,b'`；4) `status --rules evidence-before-conclusion,evidence-before-conclusion --json` | 1 exit 2 且含 `--rule 与 --rules 不能同时给`；2/3 exit 2 且码 `empty_rules`；4 exit 0 且 `rules` 数组长度 = 1（去重生效） | `rg -n "conflict\|empty_rules" scripts/rule-eval/eval/rule-eval-status.test.mjs` 命中数 ≥ 2（现状 0，须补测）；4 用 `node -e` 断言 `rules.length === 1`；补测后 `node --test --test-reporter=tap <file>` `# fail 0` |
| TC-R1-08 | B | 值以 `--` 开头时按「缺值」处理，不吞下一个旗标 | 同上 | `node scripts/common/doc/md-table.mjs --json --out x` | exit 2，stderr 含 `--json 缺值`，且**不得**出现「读不到文件 `--out`」这类误判 | 命令 exit code = 2 且 `2>&1 \| Select-String -SimpleMatch '--json 缺值'` 命中。附注：`scripts/common/doc/md-table.test.mjs` 现有 55 行内**无**缺值断言（`:53` 只测无参），本行为目前无回归资产，施工方须补一条 |
| TC-R1-09 | B | `--help` 仍先于参数解析生效，不被当成未知参数 | 同上 | 1) `node scripts/common/doc/md-table.mjs --help`；2) `node scripts/rule-eval/eval/rule-eval-session.mjs --help` | 1 exit 0 且 stdout 非空、含 `Usage` 或 `用法` 之一（不绑定具体词表）；2 仍 exit 2（该 CLI 无 help spec），且 stderr **不含**栈帧行（`/^\s+at /m` 零命中） | `echo $LASTEXITCODE` 依次为 0 / 2；`rg -n "maybePrintHelp" scripts/common/doc/md-table.mjs` 命中（提前返回必须保留，`scripts/common/lib/cli-entry.mjs:6` 原文 `if (!isMainModule(importMetaUrl) \|\| !argv.includes('--help')) return false;`） |
| TC-R1-10 | N | 迁移不得把 `--rules-dir` 泄漏给这三份 | 同上 | 三份各传 `--rules-dir x` | 三次均 exit 2，stderr 含 `未知参数：--rules-dir` | 三次 exit code = 2 且 `Select-String -SimpleMatch '未知参数：--rules-dir'` 命中（若变 exit 0，说明 helper 是宽松解析，判红） |
| TC-R1-11 | P | helper 的三类语义有三份**现有测试**兜住（不新增测试文件） | 三份现有测试文件已存在（`md-table.test.mjs` / `rule-eval-session.test.mjs` / `rule-eval-status.test.mjs`）；helper 已落地 | 在每份现有测试内补 ≥1 条针对 helper 语义的断言：md-table 补「spec 改名」或「bool 不吞值」，session 补「缺值文案逐字」，status 补「equals 形态 + 专属码」 | 三份文件各有改动；三份 `node --test --test-reporter=tap` 全绿 | ①改动口径二选一（择一执行并写明所比基线）：未提交 → `git diff --stat -- scripts/common/doc/md-table.test.mjs scripts/rule-eval/eval/rule-eval-session.test.mjs scripts/rule-eval/eval/rule-eval-status.test.mjs` 显示 `3 files changed`；已提交 → `git show --stat --oneline <该批次提交> -- scripts/common/doc/md-table.test.mjs scripts/rule-eval/eval/rule-eval-session.test.mjs scripts/rule-eval/eval/rule-eval-status.test.mjs` 同样显示 3 个文件；②`node --test --test-reporter=tap scripts/common/doc/md-table.test.mjs scripts/rule-eval/eval/rule-eval-session.test.mjs scripts/rule-eval/eval/rule-eval-status.test.mjs` exit 0 且输出 `# fail 0`。**不判 `scripts/common/lib/cli-args.test.mjs` 是否存在**（PRD:205 的 V-3 只要求三份现有测试全通过，新增测试文件不是验收项） |
| TC-R1-12 | B | 空 argv / 未知子命令的行为与文案不变 | 同上 | 1) `node scripts/common/doc/md-table.mjs`；2) `node scripts/rule-eval/eval/rule-eval-session.mjs` | 两次 exit 2；1 stderr 含 `必须给 --json <文件>`；2 stderr 含 `未知子命令：undefined（begin / end / list）` | 两次 exit code = 2 且两条 `Select-String -SimpleMatch` 分别命中（原文见 `scripts/common/doc/md-table.mjs:27`、`scripts/rule-eval/eval/rule-eval-session.mjs:40`） |

### 3.2 R2 —— 其余 11 份「不迁」并留理由（源：PRD:231、PRD:47-54）

> 落点已钉死：**`docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md` 的附录 A「11 份不迁清单」**（路径逐字写死；不得放别处、不得写成「建议落 X 或 Y」、不得用通配符——通配符会命中本 testcase 自身的同名段落）。

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-R2-01 | P | 迁移后仍保留 11 份私有 `parseArgs`，一份也没被顺手迁走 | A-1 已完成 | 全仓计数 `^function parseArgs` | 命中 **11** 行（14 − 3），且不含三份已迁文件 | `rg -n "^function parseArgs" scripts` 行数 = 11；`rg -n "^function parseArgs" scripts/common/doc/md-table.mjs scripts/rule-eval/eval/rule-eval-session.mjs scripts/rule-eval/eval/rule-eval-status.mjs` **零命中** |
| TC-R2-02 | P | 「不迁理由」留档在 spec 附录 A，逐条有非空理由 | 本次 spec 已产出：`docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md` 含「附录 A」且枚举 11 份。**spec 未产出时本用例判 blocked（前置未满足），不计功能失败**（与 TC-R6-02 处理 `DirtyWorkTree:` 的口径一致） | 1) `Test-Path docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md`；2) 打开该 spec 的附录 A，逐条核 11 个路径 | 文件存在时为 11 条记录，每条含：文件路径 + 差异类型（可重复旗标 / 子命令白名单 / 退出通道不同 / 文案与码不同）+ 非空理由；文件不存在时结论 = blocked | 文件存在判据：`rg -n "附录 A" docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md` 命中（路径**逐字写死，不用通配符**——通配符会命中本 testcase 自身的同名段落，形成假阳性）；11 个路径逐个 `rg -n "<path>" docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md` 均命中：`scripts/rule-eval/eval/rule-baseline.mjs`、`scripts/common/checks/check-type-boundary.mjs`、`scripts/common/tools/registry-index.mjs`、`scripts/common/checks/check-baseline-note.mjs`、`scripts/rule-eval/eval/rule-report.mjs`、`scripts/rule-eval/eval/rule-questions.mjs`、`scripts/rule-eval/eval/rule-clean.mjs`、`scripts/rule-eval/eval/rule-report-index.mjs`、`scripts/rule-eval/eval/rule-cross.mjs`、`scripts/dev-workflow/checks/check-current-plans.mjs`、`scripts/dev-workflow/checks/check-plan.mjs`。文件不存在判据：`Test-Path …-design.md` = False → 结论记 blocked，不判红 |
| TC-R2-03 | N | 附录 A 不得把「未迁的写成已迁」（自相矛盾） | 同上 | 对附录 A 里每个标记，去源码核 `parseArgs` 是否存在 | 标「不迁」的必须仍有 `^function parseArgs`（1 命中）；标「已迁」的必须零命中 | 逐个文件 `rg -c "^function parseArgs" <path>`，结果与附录 A 标记一致（1 ↔ 不迁，0 ↔ 已迁）。任一不一致判红 |
| TC-R2-04 | B | 三份已迁文件不得留「半迁移」残迹（自建 valueOf 又调 helper） | A-1 已完成 | 在三份文件内检索 `valueOf` 与 `parseFlags` | md-table/session/status 内 `valueOf` 零命中、`parseFlags` 各命中 1 次 | `rg -n "valueOf" scripts/common/doc/md-table.mjs scripts/rule-eval/eval/rule-eval-session.mjs scripts/rule-eval/eval/rule-eval-status.mjs` **零命中**；`rg -c "parseFlags" <三份各一>` 每份 = 1 |

### 3.3 R3 —— 只读「未使用导出」扫描器（源：PRD:139-147）

> 字段名/参数名一律按 §2.1 契约；本节不再出现「以定名为准」。

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-R3-01 | P | 扫描器存在、只读、默认 exit 0，且同时产出机器 JSON 与人读清单 | `scripts/common/checks/check-unused-exports.mjs` 已存在 | `node scripts/common/checks/check-unused-exports.mjs` | exit 0；生成 `tmp/unused-exports.json`；stdout 有按目录分组的人读清单（含至少一个 `src/` 分组标题） | 命令 exit code = 0；`Test-Path tmp/unused-exports.json` = True；stdout 有以 `src/` 开头的分组行（`Select-String -Pattern '^src/'` 命中） |
| TC-R3-02 | P | JSON 结构稳定可机读（按 §2.1 契约） | 同上 | 解析 `tmp/unused-exports.json` | 顶层含 `scannedFiles`（整数）、`candidates`（数组）、`kept`（数组）；每条候选含 `file`、`symbol`、`dynamicNote`（字符串，可为空串） | `node -e "const j=require('./tmp/unused-exports.json');const ok=Number.isInteger(j.scannedFiles)&&Array.isArray(j.candidates)&&Array.isArray(j.kept)&&j.candidates.every(x=>typeof x.file==='string'&&x.file&&typeof x.symbol==='string'&&x.symbol&&typeof x.dynamicNote==='string');if(!ok)process.exit(1);console.log('ok',j.candidates.length)"` 首行 `ok <N>` |
| TC-R3-03 | N | 零引用导出必须进 `candidates`（否则扫描器失效） | 夹具 `<fixture>/zero/src/probe.ts` 内容 `export const foo = 1`；目录下无其它文件 | `node scripts/common/checks/check-unused-exports.mjs --root <fixture>/zero --out <fixture>/zero/out.json` | `foo` 出现在 `candidates` | `node -e "const j=require('<fixture>/zero/out.json');process.exit(j.candidates.some(c=>c.symbol==='foo')?0:1)"` exit 0；stdout 人读清单含 `foo` 行 |
| TC-R3-04 | N | 活符号不得进 `candidates`（防误删）——用现存活垫片做真实样本 | 仓库现状（干净树可选） | `node scripts/common/checks/check-unused-exports.mjs` | `components/exitCodes.ts` 的再导出符号不出现在 `candidates` | `node -e "const j=require('./tmp/unused-exports.json');process.exit(j.candidates.some(c=>c.file.includes('components/exitCodes.ts'))?1:0)"` exit 0；`rg -n "components/exitCodes" src/docgen/builders/agents/components/renderByName.ts src/docgen/builders/agents/test/policy-layer.test.ts` 命中（活读者存在，PRD:62） |
| TC-R3-05 | B | 动态 `import()`（字面量说明符）的符号不得进 `candidates` | 夹具 `<fixture>/dyn/src/bar.ts` 内容 `export const bar = 1`；`<fixture>/dyn/scripts/use.mjs` 内容 `await import('../src/bar.ts')` | `node scripts/common/checks/check-unused-exports.mjs --root <fixture>/dyn --out <fixture>/dyn/out.json` | `bar` 不在 `candidates` | `node -e "const j=require('<fixture>/dyn/out.json');process.exit(j.candidates.some(c=>c.symbol==='bar')?1:0)"` exit 0 |
| TC-R3-06 | B | 非字面量说明符 → 进 `candidates` 但 `dynamicNote` 非空，不得静默 | 夹具 `<fixture>/nondyn/src/baz.ts` 内容 `export const baz = 1`；`<fixture>/nondyn/scripts/use.mjs` 内容 `const p='../src/baz.ts'; await import(p)` | `node scripts/common/checks/check-unused-exports.mjs --root <fixture>/nondyn --out <fixture>/nondyn/out.json` | `baz` 进 `candidates`，且该项 `dynamicNote` 非空 | `node -e "const j=require('<fixture>/nondyn/out.json');const c=j.candidates.find(x=>x.symbol==='baz');process.exit(c&&c.dynamicNote.trim()?0:1)"` exit 0；`rg -n "误报面" scripts/common/checks/check-unused-exports.mjs` 命中（PRD:151-156 要求写进脚本注释） |
| TC-R3-07 | B | `node xxx.ts` 直接执行的入口不得被判成无引用文件 | 仓库现状 | 跑扫描器 | `builders/agents/cli.ts` 不出现在 `candidates` | `Select-String -Path tmp/unused-exports.json -SimpleMatch 'builders/agents/cli.ts'` 零命中；依据 `scripts/check-all.mjs:277`（该文件被门禁以子进程调用） |
| TC-R3-08 | N | 可复跑且结果稳定（V-4） | 同一棵树、无并发改动 | 1) `node scripts/common/checks/check-unused-exports.mjs`；2) `Copy-Item tmp/unused-exports.json tmp/unused-exports.run1.json -Force`；3) 再跑一次；4) `Copy-Item tmp/unused-exports.json tmp/unused-exports.run2.json -Force` | run1 与 run2 逐字节一致 | `(Get-FileHash tmp/unused-exports.run1.json -Algorithm SHA256).Hash` = `(Get-FileHash tmp/unused-exports.run2.json -Algorithm SHA256).Hash`；不等则 `git diff --no-index tmp/unused-exports.run1.json tmp/unused-exports.run2.json` 定位抖动字段 |
| TC-R3-09 | P | 扫描器只读：不改被跟踪件 | 干净树（先记录一次状态） | 跑扫描器前后各取一次状态 | 两次状态一致（`tmp/` 被忽略，不计） | `git status --porcelain --untracked-files=no` 两次输出逐行相等（依据 `.gitignore:29` 的 `tmp/`） |
| TC-R3-10 | B | 新增脚本不破坏布局守卫（命名与功能组），且旧目录不复活 | 新文件已落地 | 跑布局守卫（文本 + JSON 两种输出） | 首行格式符合契约；`E_LEGACY` 零命中 | `node scripts/common/checks/check-scripts-layout.mjs` stdout 首行匹配 `/^scripts-layout ok（\d+ 个文件）$/`；`node scripts/common/checks/check-scripts-layout.mjs --json` 的 `violations` 中 `code === 'E_LEGACY'` 条数 = 0（依据 `:90`、`:197`）。**N 的具体数值不进本用例判据**（V-2 的「N 不增」口径待用户裁定，见 §5.2 T-1） |
| TC-R3-11 | N | Q-2：不得引入 knip 或任何新增依赖 | B0 已冻结 `package.json` 依赖基线（基线值见 §2 第 27 行） | 读 `package.json` 的依赖键集合与全文 | `dependencies` 键集合 = `@seedhuang/retro-skills-utils`；`devDependencies` 键集合 = `@types/node,typescript`；`package.json` 全文不含 `knip` | `node -e "const p=require('./package.json');const k=o=>Object.keys(o\|\|{}).sort().join(',');const a=k(p.dependencies),b=k(p.devDependencies);if(a!=='@seedhuang/retro-skills-utils'\|\|b!=='@types/node,typescript'){console.error(a+' / '+b);process.exit(1)}console.log('ok')"` 首行 `ok`；`node -e "process.exit(/knip/.test(require('fs').readFileSync('package.json','utf8'))?1:0)"` exit 0（依据 PRD:17、PRD:149） |

### 3.4 R4 —— 人工复核 + baseline 登记（源：PRD:147、PRD:151-156、PRD:189）

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-R4-01 | P | baseline 三态与理由齐备（「每条都有判定与依据」） | 已产出 `data/quality/unused-exports-baseline.json` | 解析并逐条检查 | 为数组且长度 ≥ 1；每条含 `file`、`symbol`、`reason`、`decision`；`reason` 去空格后非空；`decision` ∈ {delete, keep, confirm} | `node -e "const b=require('./data/quality/unused-exports-baseline.json');const S=new Set(['delete','keep','confirm']);const ok=Array.isArray(b)&&b.length>0&&b.every(x=>x.file&&x.symbol&&String(x.reason\|\|'').trim()&&S.has(x.decision));if(!ok)process.exit(1);console.log('ok',b.length)"` 首行 `ok <N>`（N ≥ 1） |
| TC-R4-02 | N | 已登记项降噪：`keep` 进 `kept`、不进 `candidates` | baseline 含至少 1 条 `decision === 'keep'` | 跑 `node scripts/common/checks/check-unused-exports.mjs` | 该符号在 `kept` 出现 1 次、在 `candidates` 出现 0 次 | `node -e "const b=require('./data/quality/unused-exports-baseline.json');const j=require('./tmp/unused-exports.json');const s=b.find(x=>x.decision==='keep');if(!s)process.exit(2);const c=j.candidates.filter(x=>x.symbol===s.symbol&&x.file===s.file).length;const k=j.kept.filter(x=>x.symbol===s.symbol&&x.file===s.file).length;if(c!==0\|\|k!==1){console.error(c,k);process.exit(1)}console.log('ok')"` 首行 `ok`（exit 2 = 前置不满足：baseline 无 keep 项，先补一条再重跑） |
| TC-R4-03 | B | baseline 为空数组时不崩、不静默 | 把 baseline 临时改为 `[]`（测完复原由用户执行） | 1) 空 baseline 跑一次；2) 换回原 baseline 再跑一次 | 两次都 exit 0；`candidates` 条目数相同；不出现「0 条 = 合格」式结论 | 两次 exit code = 0；`node -e` 断言两次 `candidates.length` 相等；stdout `Select-String -Pattern '无问题\|0 条，通过'` 零命中 |
| TC-R4-04 | N | `confirm` 项不得进入删除集合（三态缺一半的补口） | baseline 含至少 1 条 `decision === 'confirm'`；删除批次已提交 | 1) `git log --diff-filter=D --name-only <范围> > tmp/deleted.txt`（范围口径见 §10.1）；2) 求 confirm 文件集与被删文件集的交集 | 交集为空 | `node -e "const b=require('./data/quality/unused-exports-baseline.json');const s=new Set(b.filter(x=>x.decision==='confirm').map(x=>x.file));const d=require('fs').readFileSync('tmp/deleted.txt','utf8').split(/\r?\n/).filter(Boolean);const bad=d.filter(f=>s.has(f));if(bad.length){console.error(bad);process.exit(1)}console.log('ok')"` 首行 `ok`（依据 PRD:189「逐条标删 / 留 / 需确认」） |

> 原 TC-R4-03「baseline 条目失效（stale）必须报出」已按第 1 轮 P1-6 移出验收面，改列 §7 建议 1（PRD 未要求，需先走 PRD 增补才能回到验收）。

### 3.5 R5 —— 分批删除（每批 ≤10 文件）（源：PRD:190）

> 提交信息格式（本节与 TC-R10-01 共用，**三处共用同一批次号域 `B[0-6]`**）：`B<n>: <动宾> <k> 个文件 …`，`<n>` 允许 `3` 或 `3.1` 形态。共用前缀正则 `PFX = /^B[0-6](\.\d+)?: .*\d+ 个文件/`；删除批次专用正则 `DEL = /^B[0-6](\.\d+)?: 删除 \d+ 个文件/`（`DEL` 是 `PFX` 的子集：前缀同域 + 动宾必须是「删除」）。

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-R5-01 | P | 每个删除批次一个提交，信息符合写死格式 | 已有删除批次提交 | 1) `git log --format=%H%x09%s <范围>` 取候选；2) 只留匹配 `DEL` 的行 | 命中数 ≥ 1；每行信息里的 `<k>` = 该 SHA 的变更文件数 | 步骤 2 命中数 ≥ 1；对每个 SHA：`(git show --name-only --format= <sha>).Count` = 信息中的 `<k>`；`<范围>` 口径见 §10.1 |
| TC-R5-02 | N | 单批 >10 文件必须拆分；且候选不得为 0（判据失能守门） | 同上 | 同 ① ②，再逐批计数 | 命中数 ≥ 1（为 0 → 判红：判据失能）；每批文件数 ≤ 10 | 步骤 2 命中数 = 0 → **判红**（不是「无批次故通过」）；每批 `(git show --name-only --format= <sha>).Count` ≤ 10；任一 > 10 判红（PRD:190） |
| TC-R5-03 | N | 每个删除批次后总门禁必须绿 | 干净树（`git status --porcelain --untracked-files=no` 空） | 在该批次提交上跑 `npm run check` | 末行 `check 全部通过`，exit 0 | `npm run check` exit code = 0 且末行逐字 `check 全部通过`（`scripts/check-all.mjs:810`）；若 stderr 出现 `DirtyWorkTree:`（`scripts/rule-eval/eval/rule-baseline.mjs:56`）先判「前置未满足」，不计功能失败 |
| TC-R5-04 | B | 被删文件必须先在 baseline 登记为 `delete` | baseline 含 `delete` 项；删除批次已提交 | 1) `git log --diff-filter=D --name-only <范围> > tmp/deleted.txt`；2) 与 baseline 的 delete 集合求差 | 差集为空 | `node -e "const b=require('./data/quality/unused-exports-baseline.json');const s=new Set(b.filter(x=>x.decision==='delete').map(x=>x.file));const d=require('fs').readFileSync('tmp/deleted.txt','utf8').split(/\r?\n/).filter(Boolean);const bad=d.filter(f=>!s.has(f));if(bad.length){console.error(bad);process.exit(1)}console.log('ok')"` 首行 `ok` |
| TC-R5-05 | N | 不得删掉活垫片（过度删除的判别力用例） | 仓库现状 | 查 baseline 对 `exitCodes.ts` 的判定 | 该文件不得标 `delete`（应为 `keep` 或 `confirm`） | `node -e "const b=require('./data/quality/unused-exports-baseline.json');const e=b.find(x=>x.file.includes('components/exitCodes.ts'));if(!e\|\|e.decision==='delete')process.exit(1);console.log('ok')"` 首行 `ok`；`rg -n "components/exitCodes" src/docgen/builders/agents/components/renderByName.ts` 命中（活读者存在） |

### 3.6 R6 —— 删根 `rules/` 并把评分链指到 `output/rules`（源：PRD:18、PRD:70、PRD:162、PRD:209、PRD:219）

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-R6-01 | P | 仓库根 `rules/` 已不存在（连 `.gitkeep` 一并删） | 删除已提交 | 检查目录与被跟踪文件 | `rules/` 目录不存在；`git ls-files rules` 零输出 | `Test-Path rules` = False；`git ls-files rules` 无输出行 |
| TC-R6-02 | P | 评分链不断：干净树下退出 0 且记录非空（V-7） | 干净树；`output/rules/` 已有 1 份 md（`output/rules/evidence-before-conclusion.md`）；`scs` 可用 | `npm run rules:score` | exit 0；stdout 末行形如 `baseline N 条；rules M 份`，且 N ≥ 1 | exit code = 0；stdout 匹配 `/^baseline (\d+) 条；rules (\d+) 份$/m` 且捕获 N ≥ 1（`scripts/rule-eval/eval/rule-baseline.mjs:73`）；若得 `DirtyWorkTree:` 先判前置未满足（`:56`），不算功能失败 |
| TC-R6-03 | N | 脏树必须仍是 exit 2（新失败形态不得被吞成 0） | 制造一处被跟踪文件改动（测完由用户复原） | `npm run rules:score` | exit 2，stderr 含 `DirtyWorkTree:` | exit code = 2 且 `2>&1 \| Select-String -SimpleMatch 'DirtyWorkTree:'` 命中（`:56`） |
| TC-R6-04 | N | 不传 `--rules-dir` 时 scs 默认库在现树上失效（证明「必须指过去」） | ①干净树（`git status --porcelain --untracked-files=no` 空）；②`scs --version` exit 0；③`data/docgen/models/rules/vocab/observable-terms.json` 与 `data/quality/.inspector-annotations.json` 都存在（`Test-Path` 均 True）；④根 `rules/` 已删 | 1) `scs check rules --root . --terms data/docgen/models/rules/vocab/observable-terms.json --annotations data/quality/.inspector-annotations.json --json > tmp/scs-default.json 2> tmp/scs-default.err`；2) 按退出码分两支核判 | ①`Test-Path rules` = False；②**甲支**：exit 0 且 `files.length === 0`；**乙支**：exit ≠ 0 且 stderr 同时满足「含 `rules` 目录相关词（`rules` / `not found` / `ENOENT` / `不存在` 任一）」且「不含 `DirtyWorkTree:`」「不含 `InvalidArgs:`」「不含 `unknown option`」 | ①`Test-Path rules` = False；②甲支：exit code = 0 且 `node -e "const j=require('./tmp/scs-default.json');process.exit(j.files.length===0?0:1)"` exit 0；乙支：exit code ≠ 0 **且** `Select-String -Path tmp/scs-default.err -Pattern 'rules\|not found\|ENOENT\|不存在'` 命中 **且** `Select-String -Path tmp/scs-default.err -SimpleMatch 'DirtyWorkTree:'` 零命中 **且** `Select-String -Path tmp/scs-default.err -SimpleMatch 'InvalidArgs:'` 零命中 **且** `Select-String -Path tmp/scs-default.err -SimpleMatch 'unknown option'` 零命中。三支任一不满足即判红（`DirtyWorkTree:` 命中 = 前置未满足，记 blocked 而非通过）；③`rg -n "'--rules-dir'" scripts/rule-eval/eval/rule-baseline.mjs` 必须命中（`:60`） |
| TC-R6-05 | B | 冷克隆（无 `output/rules`）时的失败形态必须可诊断 | 一个不含 `output/` 的克隆；干净树 | 在该克隆跑 `npm run rules:score` | 退出码 = 2；stderr 命中 `scs check rules 退出码` 或 `InvalidInputPath`；不得出现 `baseline 0 条` 当成成功 | exit code = 2；stderr 命中 `scs check rules 退出码\|InvalidInputPath`（`scripts/rule-eval/eval/rule-baseline.mjs:61` / `:58`）；stdout 不含 `baseline 0 条`。这是 PRD:241 遗留 3 的实测落点，测完须回报「接受 / 不接受」结论 |
| TC-R6-06 | B | `--rules-dir` 指向不存在目录时不得静默通过、不得落文件 | 干净树（`git status --porcelain --untracked-files=no` 空）；该树无 `output/rules` | `node scripts/rule-eval/eval/rule-baseline.mjs --check-only --out tmp/probe` | exit **2**；stderr 命中 `InvalidInputPath` 或 `scs check rules 退出码`；不生成 `tmp/probe/baseline.json` | exit code = 2（不是任意非零）；stderr 命中上述二字样之一；`Test-Path tmp/probe/baseline.json` = False —— 依据 `scripts/rule-eval/eval/rule-baseline.mjs:58`（`InvalidInputPath` 后 `process.exit(2)`）与 `:70-71`（`mkdirSync`/`writeFileSync` 在退出之后才执行，故不落文件） |

### 3.7 R7 —— 引用对齐（只改路径字符串）（源：PRD:167-170）

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-R7-01 | P | `skills/rule-modeling/SKILL.md` 两处旧写法零命中、新写法命中 | 已改 | 逐形态检索（行首裸写 / 缩进裸写 / 非 output 前缀） | 三种旧形态全零命中；`output/rules/<id>.md` 命中 2 处 | ①`rg -n "(^\|[^/[:alnum:]_-])rules/<id>\.md" skills/rule-modeling/SKILL.md` **零命中**（`^` 覆盖行首裸写，`[^/[:alnum:]_-]` 覆盖缩进与标点前缀，且排除 `output/rules/`——其前一个字符是 `/`）；②单独确认行首形态：`rg -n "^rules/<id>\.md" skills/rule-modeling/SKILL.md` **零命中**；③正向：`rg -c "output/rules/<id>\.md" skills/rule-modeling/SKILL.md` = 2（`:3`、`:27`） |
| TC-R7-02 | P | `docs/architecture.md:24` 数据流图已指向 `output/rules/` | 已改 | 看该行 | 该行以 `  output/rules/` 开头并含 `──同步──►`，且不含裸 `  rules/` | `Read docs/architecture.md` 第 24 行原文含 `output/rules/`（当前为 `  output/rules/       ──同步──►  ~\.trae-cn\user_rules\`）；`rg -n "^  rules/" docs/architecture.md` 零命中 |
| TC-R7-03 | N | 只改路径字符串，不改语义句（判别力：防顺手重写） | 见判据两口径（择一执行并写明所比基线） | 取 diff 后逐行比对 | 恰 2 个文件被改；变更行内除路径 token 外与对侧逐字相同 | 口径 1（已提交）：`git --no-optional-locks diff --stat <B0 冻结提交> <B3 批次提交> -- skills/rule-modeling/SKILL.md docs/architecture.md` 恰 2 文件；口径 2（未提交）：`git --no-optional-locks diff --stat -- skills/rule-modeling/SKILL.md docs/architecture.md`（基线 = 工作树 vs HEAD）恰 2 文件。再用 `node -e` 把两侧 `+` / `-` 行的路径 token 归一化后逐字比较，必须全等 |
| TC-R7-04 | B | 运行域无裸根 `rules/` 字面量 | 已改 | 扫 `src/ scripts/ skills/` | 命中项全部是允许形态（`data/docgen/models/rules/`、`output/rules/`、`scripts/.../rules-*` 等） | `rg -n "(^\|'\|")rules/" src scripts skills` 逐条确认；任一属裸根 `rules/` 判红 |

### 3.8 R8 —— 门禁接线两段式（源：PRD:172-179、PRD:235）

> **夹具（本节全套，路径与内容写死；`<fixture>` 取仓外临时目录或 `tmp/`）**
>
> | 路径 | 内容 |
> |---|---|
> | `<fixture>/A/src/a1.ts` | `export const alpha = 1` |
> | `<fixture>/A/src/a2.ts` | `export const beta = 1` |
> | `<fixture>/A-baseline.json` | `[{"file":"src/a1.ts","symbol":"alpha","reason":"夹具保留项","decision":"keep"}]` |
> | `<fixture>/B/src/a1.ts`、`B/src/a2.ts` | 与 A 同 |
> | `<fixture>/B/src/a3.ts` | `export const gamma = 1` |
> | `<fixture>/B-baseline.json` | 与 `A-baseline.json` **逐字相同** |
> | `<fixture>/C/src/a1.ts`、`a2.ts`、`a3.ts` | `alpha` / `beta` / `gamma` 三个导出 |
> | `<fixture>/C-baseline.json` | 三条全登记，每条 `"decision": "keep"` |
>
> **路径口径（§2.1 假设 A-3）**：本表 `file` 一律**相对该夹具自己的 `--root`**（即 A 的扫描根是 `<fixture>/A`，故写 `src/a1.ts`，不写 `<fixture>/A/src/a1.ts`）；三份 baseline 与三次扫描输出必须同口径，否则 `(file, symbol)` 配不上。
>
> **候选数复算（§2.1 假设 A-2 / A-3）**：
> - A：`kept` = alpha（`src/a1.ts`），`candidates` = beta（`src/a2.ts`）→ `1 > 1` **不成立** → exit 0；
> - B：`kept` = alpha，`candidates` = beta + gamma（`src/a2.ts`、`src/a3.ts`）→ `2 > 1` **成立** → exit 1；
> - C：三条全 `keep` → `candidates` = 0 → `0 > 3` 不成立 → exit 0，`kept.length` = 3。
>
> 三者与 `--strict` 的契约（§2.1 契约表的 `--strict` 行：`candidates.length > baseline 条数` 即 exit 1）逐条对得上。

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-R8-01 | P | 观察期：接线存在、有输出、但**不判红** | 扫描器已接入 `scripts/check-all.mjs`（观察期，不带 `--strict`） | 1) 记 `node scripts/common/checks/check-unused-exports.mjs` 的 stdout 首行 S；2) 在树上制造 1 条未登记导出（候选 > baseline）；3) `npm run check` | `npm run check` exit 0、末行 `check 全部通过`，且输出含以 S 开头的行 | exit code = 0；末行逐字 `check 全部通过`；`npm run check` 输出中 `Select-String -SimpleMatch S` 命中（S 取脚本首行原样） |
| TC-R8-02 | N | 转正后只拦「新增」：候选 = baseline → 绿；候选 = baseline + 1 → 红 | 已转正；夹具 A/B 就位（见本节前置表与路径口径） | 1) `node scripts/common/checks/check-unused-exports.mjs --root <fixture>/A --baseline <fixture>/A-baseline.json --strict --out <fixture>/out-A.json`；2) `node scripts/common/checks/check-unused-exports.mjs --root <fixture>/B --baseline <fixture>/B-baseline.json --strict --out <fixture>/out-B.json` | 1) exit 0，`out-A.json` 的 `candidates.length` = 1；2) exit 1，且 **stderr 至少一行同时含 `gamma` 与 `新增`**（§2.1 的 `--strict` 输出义务：逐行点名 `file:symbol`），`out-B.json` 的 `candidates.length` = 2 | 两次 exit code 依次 **0 / 1**；`node -e "const a=require('<fixture>/out-A.json'),b=require('<fixture>/out-B.json');process.exit(a.candidates.length===1&&b.candidates.length===2?0:1)"` exit 0；第二次把 stderr 落到 `tmp/r8-b.err` 后：`Select-String -Path tmp/r8-b.err -Pattern 'gamma.*新增\|新增.*gamma'` **命中**（同一行同时含两词，缺任一词即判红） |
| TC-R8-03 | N | 转正后不拦历史已登记项（避免门恒红） | 已转正；夹具 C 就位 | `node scripts/common/checks/check-unused-exports.mjs --root <fixture>/C --baseline <fixture>/C-baseline.json --strict --out <fixture>/out-C.json` | exit 0；`candidates.length` = 0；`kept.length` = 3 | exit code = 0；`node -e "const j=require('<fixture>/out-C.json');process.exit(j.candidates.length===0&&j.kept.length===3?0:1)"` exit 0 |
| TC-R8-04 | B | 转正前必须能出示三类证据（事件 / 次数 / 时点 / 误报重置） | 观察期进行中 | 依次索取并核对四类证据 | ①≥3 次「带新增导出」的真实改动且扫描器判对；②≥10 次 `npm run check` 通过；③起点日期（2 周兜底）；④误报即重置的记录 | 证据来源**三选一**（三个路径写死，不含任何「定名」支）：甲 `data/quality/unused-exports-observation.json`；乙 `docs/after/` 下文件名含「观察期」的 md（`(Get-ChildItem docs/after -Filter *观察期*.md).Count` ≥ 1）；丙 `tmp/unused-exports-observation.log`。判据 = 三个 `Test-Path`/计数中至少一个成立，且该来源能被逐条指出：`rg -n "带新增导出\|checkRuns\|误报\|reset" <该来源文件>` 至少命中 **2 类**关键词。**不硬断言键名**（键名仅作 §7 建议 2） |
| TC-R8-05 | B | 观察期不得改变总门禁退出码语义 | 观察期接线已生效；夹具 B 情形 | `npm run check` | exit 0 且末行 `check 全部通过`，且新段有输出 | exit code = 0；末行逐字 `check 全部通过`；`Select-String -SimpleMatch S` 命中（两条同时成立才判绿；只满足其一 = 接线未生效） |

### 3.9 R9 —— 归档 / 占位 / 本地产物目录保持不动（源：PRD:19、PRD:71-75、PRD:163-165）

> **基线留档物（写死，B0 批次产出）**：`docs/reports/baseline/2026-12-04-redundancy-slimming-baseline.json`，内容：
>
> ```json
> { "headSha": "<B0 的 git rev-parse HEAD 输出>", "counts": { "handoffs": 114, "after": 22, "plans": 82 } }
> ```
>
> 生成方式（B0 执行）：`headSha` 取 `git rev-parse HEAD`；三个 counts 取三条 `(Get-ChildItem <目录> -Filter *.md).Count` 的读数，写入上述 JSON。本节所有比较一律「≥ 该文件里的 counts」——**不使用等值判据**（等值会被本任务自身新增文档打破）。该文件缺失 → 本节点全部用例判 blocked（前置未满足），不计功能失败。

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-R9-01 | P | 三个归档目录未减少（≥ B0 基线） | `docs/reports/baseline/2026-12-04-redundancy-slimming-baseline.json` 存在且含 `counts.handoffs` / `counts.after` / `counts.plans` 与 `headSha` | 1) 取当前三目录计数；2) 与留档比 | 三个差值均 ≥ 0（新增不判红） | 一条命令：`node -e "const f='docs/reports/baseline/2026-12-04-redundancy-slimming-baseline.json';const b=require('./'+f).counts;const fs=require('fs');const n=p=>fs.readdirSync(p).filter(x=>x.endsWith('.md')).length;const now={handoffs:n('docs/handoffs'),after:n('docs/after'),plans:n('docs/superpowers/plans')};const bad=Object.keys(b).filter(k=>now[k]<b[k]);if(bad.length){console.error('减少:',bad.map(k=>k+' '+b[k]+'→'+now[k]).join(', '));process.exit(1)}console.log('ok',JSON.stringify(now))"` 首行 `ok {"handoffs":…,"after":…,"plans":…}`。取数命令（留档生成与人工复核共用）：`(Get-ChildItem docs/handoffs -Filter *.md).Count`、`(Get-ChildItem docs/after -Filter *.md).Count`、`(Get-ChildItem docs/superpowers/plans -Filter *.md).Count`、`git rev-parse HEAD`。留档缺失 → `Test-Path` False → 记 blocked |
| TC-R9-02 | P | 占位目录三份 `.gitkeep` 仍在 | B0 已留档 `git ls-files data/docgen/definitions` 输出 | 检查 definitions | 三份 `.gitkeep` 都在 | `(Get-ChildItem data/docgen/definitions -Recurse -Force -Filter .gitkeep).Count` = 3；`git ls-files data/docgen/definitions` 输出 3 行 |
| TC-R9-03 | N | 四类目录的删除必须被拒绝 | B0 已留档 | 查工作树状态与提交历史 | 不出现这四类目录的删除行 | 对 `git status --porcelain` 与 `git log --diff-filter=D --name-only <范围>` 的输出执行 `rg -n "^D\s+(docs/handoffs/\|docs/after/\|docs/superpowers/plans/\|data/docgen/definitions/)"`，**零命中**；任一命中判红 |
| TC-R9-04 | N | 本地产物目录不得被提交进 git | 同上 | 查被跟踪文件 | 四目录下无被跟踪文件 | `git ls-files output tmp .session dist` 零输出行（依据 `.gitignore:29` / `.gitignore:33`） |

### 3.10 R10 —— 每批提交可追溯 + 目录级删除先有书面判定（源：PRD:207、PRD:208）

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-R10-01 | P | 每条提交含批次号与文件数（与 R5 共用 `PFX`） | 本次改动已提交 | `git log --format='%s' <范围>`（`<范围>` 口径见 §10.1） | 每行匹配 `PFX` | 逐行匹配 `/^B[0-6](\.\d+)?: .*\d+ 个文件/`；任一行不匹配判红（共用正则见 §3.5 开头的 `PFX` 定义） |
| TC-R10-02 | N | 目录级删除必须有书面判定（V-6） | 同上 | 取被删目录集合，与 PRD §1.4「判定 = 删除」的行求差 | 被删目录 ⊆ §1.4 判定列写「删除」的行（当前仅 `rules/`）；且不触碰 R9 四类目录 | `node -e` 求差集为空；白名单只取 PRD §1.4 判定列写「删除」的行，不得取首列全量；并交叉核对 TC-R9-03（handoffs/after/plans/definitions 一律禁止删） |
| TC-R10-03 | B | 提交信息缺文件数即不合规（判别力：防「批次号写了就算过」） | 同上 | 宽松判定与严格判定各跑一次 | 严格必须拦下宽松放过者 | 宽松 `/^B[0-6]/` vs 严格 `PFX`；若某行只满足宽松不满足严格，该行判红（证明两条判据有判别力差异，不得只留宽松那条） |
| TC-R10-04 | N | 单批文件数按「变更文件数」计，rename 只算 1（防计数注水） | 存在 rename 的批次 | 对比 `--stat` 与 `--name-only` 两种计数 | 两种计数一致 | `(git show --name-only --format= <sha>).Count` = `git show --stat` 的 changed 数；不等时以 `--name-only` 为准并判红 |

---

## 4 计数（正例 / 负例 / 边界）

| 类别 | 条数 | 用例编号 |
|---|---|---|
| 正例 P | **19** | R1:01,02,03,11；R2:01,02；R3:01,02,09；R4:01；R5:01；R6:01,02；R7:01,02；R8:01；R9:01,02；R10:01 |
| 负例 N | **24** | R1:04,05,06,07,10；R2:03；R3:03,04,08,11；R4:02,04；R5:02,03,05；R6:03,04；R7:03；R8:02,03；R9:03,04；R10:02,04 |
| 边界 B | **16** | R1:08,09,12；R2:04；R3:05,06,07,10；R4:03；R5:04；R6:05,06；R7:04；R8:04,05；R10:03 |
| **合计** | **59** | — |
| 硬指标核对 | 负例 + 边界 = 24 + 16 = 40 ≥ 正例 19 → **满足**「负例与边界条数 ≥ 正例条数」 | — |
| 与第 1 轮的差 | +1（新增 TC-R3-11）＋1（新增 TC-R4-04）−2（TC-R4-03 stale 移入 §7、TC-R9-05 并入口径说明）= 净 0 → 仍 **59** | — |
| 与第 2 轮的差 | **零增减**（第 2 轮只改判据文本与类型归属，未新增/未删除用例；TC-R1-11 类型仍为 P）：P19 / N24 / B16 / 合计 **59** 不变；R1 仍 12 条、R9 仍 4 条，故 §8 覆盖总表条数不变 | — |

---

## 5 与 PRD 的不一致观察与待裁定项

### 5.1 不一致观察（4 条，本席只记录不裁决）

| # | 观察 | 原文锚与摘句 | 对本文件的影响（已如何处置） |
|---|---|---|---|
| 1 | PRD 把 `scs check rules` 定位在 `rule-baseline.mjs:59`；当前文件该调用在 `:60`，`:59` 是注释行 | `scripts/rule-eval/eval/rule-baseline.mjs:60` 原文（节选，逐字）`'--rules-dir', rulesDir(REPO)`；PRD:219 原文「删前给 rule-baseline.mjs:59 补 --rules-dir <output/rules>」 | 本文件锚一律附原文摘句，判据用 `rg -n "'--rules-dir'"` 定位，不依赖行号（见 §2 第 11 行） |
| 2 | V-2 写「N 不增」，但本任务要新增 `.mjs`，新增文件必然使 N 增加 | PRD:204 原文 `N 不增`；对照 `scripts/common/checks/check-scripts-layout.mjs:164` 原文 `return { files: files.length, violations }`（N 是脚本总数） | 第 1 轮已把 TC-R3-10 改成「N = 166 + 新增数」，本轮按 P1-12 撤回硬断言，只留格式与 `E_LEGACY`；口径变更转 §5.2 T-1 待裁定 |
| 3 | `rule-eval-status.mjs` 同时出现在「同形 3 份」与「不同形 11 份」两处 | PRD:44 原文 `scripts/rule-eval/eval/rule-eval-status.mjs:21`（同形组）；PRD:54 原文 `同一处失败要带 'bad_arg' 码；另有 --flag=value 形态`（不同形组） | 在 §2.1 用「假设 A-1」钉死归属（属 A-1），并以 TC-R1-06/07 锁死它的两类通道；若用户裁定「status 不迁」，则 TC-R1-06/07 降级为纯回归用例（仍可执行、仍有效） |
| 4 | PRD:5 称工作树 `git status --porcelain` 为空；任务说明与本席读取显示工作树已有未提交改动（根 `rules/` 已无文件、`rule-baseline.mjs` 已有 `--rules-dir`、两处路径已改） | `scripts/rule-eval/eval/rule-baseline.mjs:60` 已含 `--rules-dir`；`skills/rule-modeling/SKILL.md:3` 已写 `output/rules/<id>.md` | 本文件不把已有改动当作「已验收」；R6/R7 用例照常要求可判定命令，TC-R7-03 同时给「已提交 / 未提交」两种口径（见 §1 第 5 行） |

### 5.2 待用户裁定（本席无裁决权，3 条）

| # | 待裁定问题 | 二选一 | 若选 A | 若选 B | 当前写法 |
|---|---|---|---|---|---|
| T-1 | V-2 的 N 口径（PRD:204 原文 `N 不增`） | A：维持「N 不增」；B：改为「N 增量 = 本批新增 `.mjs` 数」，并同步改 PRD:204 | 选 A 则本轮**不允许**新增任何 `.mjs`，与 R1（`cli-args.mjs`）、R3（`check-unused-exports.mjs`）直接冲突 → A 实质不可行 | 选 B 则算式为 `166 + 2 = 168`（`check-unused-exports.mjs` + `cli-args.mjs`）；若施工方另外自发补 `cli-args.test.mjs`（第 2 轮 P1-3 已明写**不是验收项**），则 `169` | 本文件**按 B 描述现实但不下断言**：TC-R3-10 只判「首行格式 + `E_LEGACY` 零命中」，不算 N 的数值 |
| T-2 | baseline 失效条目（stale）是否纳入验收 | A：纳入（需先给 PRD 增补一条义务）；B：不纳入（留在 §7 建议） | 选 A：恢复为验收用例（本轮已移出，编号为原 TC-R4-03） | 选 B：维持现状 | 本文件按 B：移入 §7 建议 1 |
| T-3 | 观察期留档是否要硬 schema | A：要（需写进 PRD 或 spec 的接口契约段）；B：不要（只要求「能出示三类证据」） | 选 A：TC-R8-04 恢复为键名硬断言 | 选 B：维持现状 | 本文件按 B：TC-R8-04 只判来源存在 + 关键词命中 |

---

## 6 审核意见与处置

> 逐条对第 1 轮 `round-check.md` §2 与 §5；签署人 = senior-sdet。不采纳项已写理由并标「待用户裁定」。

| # | 意见 | 级别 | 处置 | 处置后位置 | 签署人 | 日期 |
|---|---|---|---|---|---|---|
| 1 | P0-1：R8「转正只拦新增」判据无命令、参数名推给「以定名为准」 | P0 | 采纳。TC-R8-02/03 命令写死为 `node scripts/common/checks/check-unused-exports.mjs --root <fixture>/A --baseline <fixture>/A-baseline.json --strict --out <fixture>/out-A.json`；夹具 A/B/C 的目录树与文件内容写进 §3.8 前置表；三个参数名进 §2.1 契约 | §3.8 前置表 + TC-R8-02/03；§2.1 | senior-sdet | 2026-12-04 |
| 2 | P1-1：字段/参数名不可判定，「以定名为准」留活口 | P1 | 采纳。新增 §2.1 契约假设，硬定 `file`/`symbol`/`reason`/`decision`(delete\|keep\|confirm)/`dynamicNote` 与 `--root`/`--baseline`/`--strict`/`--out`；删掉 TC-R4-02 的活口，改硬字段名；TC-R3-02/06 同改 | §2.1；TC-R3-02、TC-R3-06、TC-R4-01、TC-R4-02 | senior-sdet | 2026-12-04 |
| 3 | P1-2：夹带新增单测，且 N=168 算错（应为 169） | P1 | 部分采纳 + 一处不采纳（后者见 P1-12）。**保留** TC-R1-11；「N = 166 + 新增数（含 `.test.mjs`）」的算法与 `166+3=169` 已写进 §5.2 T-1，但**不作为 TC-R3-10 判据**（因 P1-12 要求撤回 N 硬断言）。两审意见在同一处冲突，我按更严的 P1-12 执行，算式仍留档 | §5.2 T-1；TC-R3-10 | senior-sdet | 2026-12-04 |
| 4 | P1-3：TC-R9-01 等值判据与 ≥ 自相矛盾 | P1 | 采纳。TC-R9-01 全改「≥ B0 留档值」，并写明基线取数时点（`git rev-parse HEAD` + 三目录计数留档）；删 TC-R9-05，降为 §3.9 开头的一段口径说明 | §3.9 开头口径说明 + TC-R9-01 | senior-sdet | 2026-12-04 |
| 5 | P1-4：TC-R5-02 可能扫到 0 条仍判绿 | P1 | 采纳（附差异说明）。筛选口径统一为「先取候选 → 再按 `PFX` / `DEL` 过滤」；加「候选数 = 0 → 判红（判据失能）」；提交格式写死为 `B<n>: <动宾> <k> 个文件 …`。**差异**：P1-4 要求三处共用同一正则，但 B0/B1/B4 等非删除批次不能写「删除」字样，故共用 `PFX`（前缀+文件数），删除批次另用 `DEL`，两者都写在 §3.5 开头 | §3.5 开头正则定义；TC-R5-01、TC-R5-02、TC-R10-01 | senior-sdet | 2026-12-04 |
| 6 | P1-5：TC-R6-04/06「非零即过」假阳性 | P1 | 采纳。TC-R6-04 补 `--terms` + `--annotations`、声明前置干净树、显式排除 `DirtyWorkTree:`；TC-R6-06 要求 exit **= 2** 且 stderr 命中 `InvalidInputPath` 或 `scs check rules 退出码` | TC-R6-04、TC-R6-06 | senior-sdet | 2026-12-04 |
| 7 | P1-6：TC-R4-03 夹带 PRD 未要求的 stale 检测 | P1 | 采纳。从验收面移出，改列 §7 建议 1，并标 T-2 待裁定（若纳入需先 PRD 增补） | §7 建议 1；§5.2 T-2 | senior-sdet | 2026-12-04 |
| 8 | P1-7：TC-R8-04 夹带观察期留档 schema | P1 | 采纳。改为「转正前必须能出示三类证据」，来源三选一，键名只作 §7 建议 2，不再硬断言 | TC-R8-04；§7 建议 2；§5.2 T-3 | senior-sdet | 2026-12-04 |
| 9 | P1-8：锚错位（把「不落文件」挂到 PRD:7） | P1 | 采纳。删除对 PRD:7 的引用，改引 `scripts/rule-eval/eval/rule-baseline.mjs:58` 与 `:70-71` | TC-R6-06；§2 第 14 行 | senior-sdet | 2026-12-04 |
| 10 | P1-9：TC-R7-03 引用未提交 SHA | P1 | 采纳。给两口径：已提交（B0 冻结提交 → B3 批次提交）/ 未提交（`git --no-optional-locks diff -- <两文件>`，基线 = 工作树 vs HEAD），要求写明所比基线 | TC-R7-03 | senior-sdet | 2026-12-04 |
| 11 | P1-10：Q-2「不引 knip」无用例 | P1 | 采纳。新增 TC-R3-11（N），断言 `dependencies` / `devDependencies` 键集合等于 B0 基线且全文不含 `knip` | TC-R3-11；§2 第 27 行 | senior-sdet | 2026-12-04 |
| 12 | P1-11：baseline 三态缺一半 | P1 | 采纳。TC-R4-01 扩为三态 + `reason` 非空；新增一条 N 用例（原建议编号 TC-R4-05，因 TC-R4-03 已移出、编号顺延，落为 **TC-R4-04**）：「confirm 项不得进删除集合」 | TC-R4-01、TC-R4-04 | senior-sdet | 2026-12-04 |
| 13 | P1-12：V-2 口径越权 | P1 | 采纳。TC-R3-10 撤回 N 硬断言，只留「首行格式 + `E_LEGACY` 零命中」；「V-2 是否改 N 增量口径」进 §5.2 T-1 待用户裁定 | TC-R3-10；§5.2 T-1；§5.1 观察 2 | senior-sdet | 2026-12-04 |
| 14 | M-P1-1：R2 留档落点二选一（审计与主 agent 两方同条，合并登记、不重复计数） | P1 | 采纳。钉死为 `docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md` 的「附录 A：11 份不迁清单」，判据改 `rg -n "附录 A" <该 spec 路径>` + 11 路径逐个命中；spec 未产出记 blocked | §3.2 顶部声明 + TC-R2-02 | senior-sdet | 2026-12-04 |
| 15 | P2-1：TAP 断言未带 reporter | P2 | 采纳。全部改 `node --test --test-reporter=tap <file>` 且要求 exit 0；§10.1 固定该写法 | §3.1 约定行 + TC-R1-01/02/03/04/05/06/07/11；§10.1 | senior-sdet | 2026-12-04 |
| 16 | P2-2：TC-R3-08 无快照动作 | P2 | 采纳。步骤补 `Copy-Item tmp/unused-exports.json tmp/unused-exports.run1.json -Force` 与 run2 | TC-R3-08 | senior-sdet | 2026-12-04 |
| 17 | P2-3：TC-R10-02 白名单含「不删」目录 | P2 | 采纳。白名单改取 PRD §1.4 **判定列为「删除」**的行，并交叉引用 TC-R9-03 | TC-R10-02 | senior-sdet | 2026-12-04 |
| 18 | P2-4：TC-R7-01 正则漏判行首 | P2 | 采纳（第 2 轮再修正，见 #28）。第 1 轮改 `(^\|[^t])/rules/<id>\.md`；该式仍检不出行首裸写，第 2 轮换成 `(^\|[^/[:alnum:]_-])rules/<id>\.md` 并加 `^rules/<id>\.md` 独立断言 | TC-R7-01、TC-R7-04 | senior-sdet | 2026-12-04 |
| 19 | P2-5：`<范围>`/`<sha>` 未给取法 | P2 | 采纳。§10.1 增「范围 / SHA 取法」行；R5/R10 用例正文引用该口径 | §10.1；TC-R5-01、TC-R5-02、TC-R10-01、TC-R10-02、TC-R10-04 | senior-sdet | 2026-12-04 |
| 20 | M-P2-1：status 归属未在假设节点明 | P2 | 采纳。§2.1「假设 A-1」明写 status 属 A-1（以 PRD:131 的 A-1 表为准），PRD:54 仅为差异举例 | §2.1 假设 A-1；§5.1 观察 3 | senior-sdet | 2026-12-04 |
| 21 | M-P2-2：TC-R1-09 绑定 help 文案 | P2 | 采纳。改为「exit 0 且 stdout 非空、含 `Usage` 或 `用法` 之一」 | TC-R1-09 | senior-sdet | 2026-12-04 |

| 22 | 第 2 轮 R2-P1-1：`file` 口径（「仓内相对路径」）与 §3.8 夹具（按扫描根写）矛盾，会让合格实现的 A 候选数变 2 而被判红 | P1 | 采纳。§2.1 的 `file` 改为「**相对 `--root` 的路径**，`--root` 缺省为仓根时即仓内相对路径」，并新增「假设 A-3（路径口径）」明写「禁止一边按仓根写、一边按夹具根写」；§3.8 前置表补「本表 `file` 一律相对该夹具自己的 `--root`」，并逐条复算 A=1（beta）/ B=2（beta+gamma）/ C=0，与 `--strict`（`candidates.length > baseline 条数` 即 exit 1）三次判定 0 / 1 / 0 对齐 | §2.1 假设 A-3 + `file` 行；§3.8 路径口径与候选数复算；TC-R8-02/03 | senior-sdet | 2026-12-04 |
| 23 | 第 2 轮 R2-P1-2：TC-R9-01 判据不可执行（留档物未命名、`node -e` 无命令体） | P1 | 采纳。留档物写死为 `docs/reports/baseline/2026-12-04-redundancy-slimming-baseline.json`，内容 `{ "headSha": …, "counts": { "handoffs": 114, "after": 22, "plans": 82 } }`；判据给出一条可直接跑的 `node -e`（读留档 → 读当前三目录计数 → 断言三个 `now >= base`），并给四条取数命令；留档缺失记 blocked | §3.9 基线留档物段 + TC-R9-01 | senior-sdet | 2026-12-04 |
| 24 | 第 2 轮 R2-P1-3：TC-R1-11 夹带「新增 `cli-args.test.mjs`」，越出 V-3（PRD:205 只要求三份现有测试全通过） | P1 | 采纳。撤销「新增 `scripts/common/lib/cli-args.test.mjs`」硬要求；改为「在三份**现有**测试文件内各补 ≥1 条 helper 语义断言」；判据 = `git diff --stat -- <三份现有测试>` 显示 `3 files changed` **且** 三份 `node --test --test-reporter=tap` exit 0 + `# fail 0`；明写「不判 `cli-args.test.mjs` 是否存在」 | TC-R1-11 | senior-sdet | 2026-12-04 |
| 25 | 第 2 轮 R2-P1-4：TC-R6-04「非零即过」只堵脏树一半，scs 缺失 / `--terms` 写错仍算通过 | P1 | 采纳。前置固定四条（干净树 / `scs --version` exit 0 / `--terms` 与 `--annotations` 文件 `Test-Path` True / 根 `rules/` 已删）；判据改二选一：甲支 exit 0 且 `files.length === 0`；乙支 exit ≠ 0 且 stderr 命中 `rules\|not found\|ENOENT\|不存在` **且** `DirtyWorkTree:` / `InvalidArgs:` / `unknown option` 三者零命中；任一不满足判红 | TC-R6-04 | senior-sdet | 2026-12-04 |
| 26 | 第 2 轮 R2-P2-1：TC-R8-02 的 stderr 契约缺口（§2.1 没定「失败须点名新增符号」） | P2 | 采纳（双向补齐）。§2.1 的 `--strict` 行补输出义务「失败时 stderr 逐行点名 `file:symbol`」；TC-R8-02 预期写死为「stderr 至少一行同时含 `gamma` 与 `新增`」，判据用 `Select-String -Pattern 'gamma.*新增\|新增.*gamma'` 命中同一行 | §2.1 `--strict` 行；TC-R8-02 | senior-sdet | 2026-12-04 |
| 27 | 第 2 轮 R2-P2-2：批次号域不一致（`PFX` 限 `B[0-6]`，`DEL` 用 `B\d+`） | P2 | 采纳。`DEL` 归一为 `^B[0-6](\.\d+)?: 删除 \d+ 个文件`，与 `PFX` 同域；§3.5 开头写明「三处（TC-R5-01 / TC-R5-02 / TC-R10-01）共用同一批次号域，`DEL` 是 `PFX` 的子集」 | §3.5 开头正则定义；TC-R5-01、TC-R5-02、TC-R10-01 | senior-sdet | 2026-12-04 |
| 28 | 第 2 轮 R2-P2-3：TC-R7-01 正则仍检不出行首裸写 `rules/<id>.md` | P2 | 采纳。改为 `rg -n "(^\|[^/[:alnum:]_-])rules/<id>\.md"`（`^` 覆盖行首、字符类覆盖缩进/标点、排除 `output/rules/`），并**单独再加一条** `rg -n "^rules/<id>\.md"` 零命中做行首形态断言；保留 `output/rules/<id>\.md` = 2 的正向计数 | TC-R7-01 | senior-sdet | 2026-12-04 |
| 29 | 第 2 轮 R2-P2-4：TC-R2-02 锚定的 spec 尚未创建，执行时是文件不存在硬错误而非可判定结论 | P2 | 采纳。spec 路径写死为 `docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md`（无通配符）；前置与判据各写「`Test-Path` False → 结论记 blocked（前置未满足），不判红」，与 TC-R6-02 处理 `DirtyWorkTree:` 的口径一致 | §3.2 顶部声明；TC-R2-02 | senior-sdet | 2026-12-04 |
| 30 | 第 2 轮 R2-P2-5：TC-R8-04 留「该 spec 定名的留档」软活口 | P2 | 采纳。三来源写死为甲 `data/quality/unused-exports-observation.json` / 乙 `docs/after/` 下文件名含「观察期」的 md / 丙 `tmp/unused-exports-observation.log`，删掉「spec 定名」一支 | TC-R8-04 | senior-sdet | 2026-12-04 |
| 31 | 第 2 轮 R2-P2-6：§6 重复登记 M-P1-1，表内 22 行与「P1 = 13」对不上 | P2 | 采纳。合并为 #14 一行（注明「审计与主 agent 两方同条，合并登记、不重复计数」），删除原第 20 行并把后两行上移，表内行数 = 21，与「P0 1 + P1 13 + P2 7」对齐 | §6 #14；本表行数 | senior-sdet | 2026-12-04 |

**计数**：第 1 轮 P0 = 1、P1 = 13（12 审计 + 1 主 agent）、P2 = 7，全部已处置（原 22 行已合并为 21 行）；第 2 轮 P1 = 4、P2 = 6，全部已处置。合并后本表共 **31 行 = 第 1 轮 21 行 + 第 2 轮 10 行**。**待用户裁定 3 条**：T-1、T-2、T-3（见 §5.2），均为 PRD 层面口径，不影响本文件可执行性。

---

## 7 给开发的建议

> 建议项**不进验收**；每条须给「建议 / 触发用例 / 采纳与否 / 理由」。带「待用户裁定」的，采纳前需先改 PRD 或 spec。
>
> 本表分两组：**#1–#3** 来自用例自身口径（第 2 轮遗留）；**#4–#16** 来自 2026-12-04 对 spec（`docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md`）的测试视角审查——只回答「能不能测、测不测得出」，不评价方案好坏，也不代写 spec。
>
> **承接表核对结论**：spec §13 的 R1–R10 → TC 编号与本文件 §8 覆盖总表逐条一致（12/4/11/4/5/6/4/5/4/4 = 59），**无编号错位**；唯一语义缺口是 R3 行未提 Q-2（见 #14）。

| # | 建议 | 触发用例 | 采纳与否 | 理由 |
|---|---|---|---|---|
| 1 | baseline 增「失效条目（stale）回收」：baseline 指向已删符号时，扫描输出应指名该条失效，避免登记表长期积灰 | 原 TC-R4-03（已移出验收） | 待用户裁定（§5.2 T-2） | PRD:147 只要求「登记确认保留的符号与理由」，未要求失效回收；属功能增补，须先走 PRD 增补 |
| 2 | 观察期留档建议 schema：`{ startedAt, events:[{sha,addedExports}], checkRuns, resets:[{at,reason}] }` | TC-R8-04 | 待用户裁定（§5.2 T-3） | PRD:179 只给转正条件（3 次改动 / 10 次 check / 2 周 / 误报重置），未定留档形态；建议值仅供实现参考 |
| 3 | 若用户裁定 T-1 选 B（N 增量口径），须同批改 PRD:204，并在该批提交信息里写清新增 `.mjs` 清单（验收必需：`check-unused-exports.mjs`、`cli-args.mjs` → 168；若另加自发补的 `cli-args.test.mjs` 则为 169，该文件不是验收项） | TC-R3-10 | 待用户裁定（§5.2 T-1） | 改 V-2 属验收口径变更，本席无权单方面改 PRD |
| 4 | **（交用户裁定）** `registered` 与 `kept` 的边界要定死：同一 `decision=keep` 项会同时落入两个数组，与「已登记项只出现一处」互斥；二选一——`kept` 只是 `registered` 的投影（允许重复），或 `registered` 只收 `delete`/`confirm` | TC-R4-02 | 已采纳（spec §5.3 取后者：`registered` 只收 `delete`/`confirm`，并新增「互斥关系」行，L156-L158） | spec §5.3 的 `kept` 行原文「`registered` 中 `decision=keep` 的条目」与 `registered` 行原文「保证「已登记项只出现一处」」自相矛盾。TC-R4-02 只判 `candidates` 0 次、`kept` 1 次，判不出重复；且 §2.1 契约未收 `registered`，59 条无用例覆盖它。**属「spec 必须改否则测不了」** |
| 5 | `stale` 的「可选」与幂等冲突：须写明「无论有无命中都必须输出 `stale` 键（无命中给空数组）」 | TC-R3-08 | 已采纳（spec §5.3 `stale` 行改为「**必填**（可为空数组）」，L159） | spec §5.3 把 `stale` 标原文「**不纳入验收**（假设 A-5）」且示例里给了 `"stale": []`，而 §9 幂等要求「`tmp/unused-exports.json` 逐字节一致」。若实现按需省略该键，TC-R3-08 的两次哈希比较会因「一次有键一次无键」假红。**属「spec 必须改否则测不了」** |
| 6 | B0 留档物要有确定路径与字段名（TC-R9-01 已写死 `docs/reports/baseline/2026-12-04-redundancy-slimming-baseline.json`，字段 `headSha` + `counts{handoffs,after,plans}`），spec 需同步给出同一路径与字段 | TC-R9-01 | 已采纳（spec §6 S0 L192 + §8 L228；路径与 schema 与 TC-R9-01 逐字相同） | spec §6 S0 的「允许动作」栏只写原文「记录 `npm run check` 全文、`scripts-layout` 文件数、`git status`、三目录计数与 HEAD」，无文件名/字段名；TC-R9-01 的 `node -e` 与 `Test-Path` 必须锚到一个确定的文件，否则判据无处落地。**属「spec 必须改否则测不了」** |
| 7 | `scannedFiles = 0` 的「判据失能」要单独成一条用例（spec 已给固定字样，缺的是用例） | 新增建议用例（建议编号 TC-R3-12，N 型） | 已采纳（spec §5.3 L154 已定「判据失能」字样；缺用例属 TC 侧，spec 无需改） | spec §7 F-6 原文「exit 0 但 stdout 明示「判据失能」，不得当合格」+ §5.3 `scannedFiles` 行；TC 只有 §0 的动词定义，59 条里没有任何一条构造「扫到 0 个文件」的输入，属判据失能风险最高的位置却零覆盖 |
| 8 | baseline **缺失**（文件不存在）要与「baseline 为空数组」分开成用例：F-4 定「空表 + stderr 警告 + exit 0」 | 新增建议用例（建议编号 TC-R4-05，N 型）；对照现有 TC-R4-03 | 已采纳（spec §5.2 L123 + §7 F-4 行为已定；缺用例属 TC 侧，spec 无需改） | spec §7 F-4 原文「视为空表 + stderr 警告，exit 0（观察期语义）」；TC-R4-03 的前置是原文「把 baseline 临时改为 `[]`」——文件存在且为空，与 F-4 的文件不存在是两个状态，现有用例判不出「缺失是否被当空表而非报错」 |
| 9 | 扫描器侧的三条 exit 2 失败面各要一条用例：`--root` 不存在（F-3）、baseline 解析失败（F-5）、`--out` 不可写（§5.2 退出码表） | 新增建议用例（建议编号 TC-R3-13 / TC-R3-14，N 型） | 已采纳（spec §5.2 L133 + §7 F-3/F-5 行为已定；缺用例属 TC 侧，spec 无需改） | spec §5.2 退出码表原文「2 \| 用法错 / `--root` 不存在 / baseline 解析失败 / `--out` 不可写」+ §7 F-3/F-5。现有 TC 只在 `rule-baseline.mjs` 侧覆盖同类形态（TC-R6-06），扫描器侧零覆盖 → 假绿风险 |
| 10 | 排序规则要能被判：spec 定 `candidates`/`kept` 按 `(file,symbol)` 字典序，需要一条序断言，不能只靠两次哈希 | TC-R3-08（建议加一条序断言，或新增建议用例） | 已采纳（spec §5.3 排序行 L161 已定 `(file, symbol)` 字典序；序断言属 TC 侧） | spec §5.3 排序行原文「`candidates` 与 `kept` 均按 `(file, symbol)` 字典序，保证重复运行结果逐字节稳定」。「稳定」与「有序」是两件事：一个稳定但乱序的实现能让 TC-R3-08 全绿。当前 59 条无一断言序 |
| 11 | 性能预算与超时退出码要拆开：spec 用 exit 2 表示「超时失败」，与「用法错」同码，判据无法区分原因 | 新增建议用例（建议编号 TC-R3-15，B 型） | 已采纳（spec §5.2 L137 新增超时行：exit 2 且 stderr 以 `Timeout:` 开头，可与「用法错」区分） | spec §9 原文「单次 < 5s；门禁新增段 < 5s；超 60s 视为失败并给退出码 2」。exit 2 既可表示「参数错」也可表示「超时」，且 5s 目标与 60s 阈值是两条判据；现有 59 条均未覆盖任何时序 |
| 12 | `onError` 如何携带 `'bad_arg'` 码要明写（helper 传第二参 / 调用方闭包固定码，二选一），否则 status 的错误码断言有两种实现读法 | TC-R1-04、TC-R1-06 | 已采纳（spec §5.1 L110：错误对象由调用方 `onError` 产出，helper 原样抛出、不改写 `code` / `exitCode`） | spec §5.1 只定义 `onError(msg)` 单参（原文「调用 `onError(\`未知参数：${a}\`)` 并抛出」），§5.5 又写「helper 无自有码…现状：`fail(2, msg)` 或 `fail(2, msg, 'bad_arg')`」。若实现选「helper 不含码」，TC-R1-04 的 `error.code === 'bad_arg'` 与 TC-R1-06 的 `bad_staleness` 会红——是判定口径问题，不是实现缺陷 |
| 13 | 位置参数与 session 子命令的关系要写清：「子命令由调用方在调 helper 前剥离」 | TC-R1-02、TC-R1-12 | 已采纳（spec §5.1 L113 新增「旗标段边界」行：子命令与位置参数由调用方先剥离） | spec §5.1 原文「位置参数 \| 与未知旗标同路径（本仓现役 CLI 均不接受位置参数）」，但 `rule-eval-session` 的首 token 是 `begin`/`end`/`list`（现由 `main` 先取 `argv[0]`）。若实现把整段 argv 交给 helper，`begin` 会被判成位置参数 → 报 `未知参数：begin`。TC-R1-02 能兜住，但 spec 该补一句以免误实现 |
| 14 | 承接表 R3 行漏了 Q-2：TC 把「零新增依赖」也挂在 R3，spec §13 只写「只读未使用导出扫描器」 | TC-R3-11 | 已采纳（spec §13 R3 行 L300 已补「+ 不新增依赖（Q-2）」与「TC-R3-11 核依赖清单」） | spec §13 R3 行原文「只读未使用导出扫描器 \| TC-R3-01…TC-R3-11（11 条）」vs TC §8 的 R3 行原文「只读未使用导出扫描器（JSON + 人读 + 可复跑稳定）＋ Q-2 零新增依赖」。条数对得上（11 = 11），但读者看不出第 11 条承载的是 Q-2 |
| 15 | A-4 把「本批 +2 → 168」写成执行口径，但 T-1 仍待裁定，且无用例核这个数字 | TC-R3-10 | 未采纳（spec 附录 B T-1 L391 保留「裁定前不把 N 写进判据」；168 仅作预览值，不进验收） | spec §16 A-4 原文「V-2 的「N 不增」按「N 增量 = 本批新增 `.mjs` 数」执行（本批 +2 → 168）」。TC-R3-10 只判首行格式与 `E_LEGACY` 零命中、不判 N，于是 168 在整份交付物里无人复核：要么 spec 把它降为「待裁定时仅供预览的估值」，要么补一条核 N 的用例 |
| 16 | spec §5.2 给了 `--strict` 判红的精确行格式，建议把 TC-R8-02 的正则从「同行含 `gamma` 与 `新增`」收紧为该格式 | TC-R8-02 | 已采纳（spec §5.2 L135 仍保留 `file:symbol 新增`；TC-R8-02 可收紧为精确正则，属 TC 侧） | spec §5.2 原文「stderr 每行点名一个新增项，格式 `file:symbol 新增`」。既然格式已定，TC-R8-02 可收紧为 `^src/a3\.ts:gamma 新增$`（夹具 B 的 `file` 相对 `--root` 即 `src/a3.ts`，见 §2.1 假设 A-3），从「能判」提升到「判得细」 |

---

## 8 覆盖总表（R1…R10 → 用例编号）

| R | 需求摘要 | 用例编号 | 覆盖状态 |
|---|---|---|---|
| R1 | 新增 `parseFlags` helper，迁 A-1 三份；文案与退出码零变化 | TC-R1-01 … TC-R1-12（12 条） | 已覆盖 |
| R2 | 其余 11 份「不迁」并留理由（落 spec 附录 A） | TC-R2-01 … TC-R2-04（4 条） | 已覆盖 |
| R3 | 只读未使用导出扫描器（JSON + 人读 + 可复跑稳定）＋ Q-2 零新增依赖 | TC-R3-01 … TC-R3-11（11 条） | 已覆盖 |
| R4 | 人工复核 + baseline 三态登记（删 / 留 / 需确认） | TC-R4-01 … TC-R4-04（4 条） | 已覆盖 |
| R5 | 分批删除未使用导出与文件，每批 ≤10 | TC-R5-01 … TC-R5-05（5 条） | 已覆盖 |
| R6 | 删根 `rules/`，评分链指到 `output/rules`，记录非空 | TC-R6-01 … TC-R6-06（6 条） | 已覆盖 |
| R7 | 引用对齐：两处路径字符串 | TC-R7-01 … TC-R7-04（4 条） | 已覆盖 |
| R8 | 门禁两段式（观察期不判红 → 转正只拦新增） | TC-R8-01 … TC-R8-05（5 条） | 已覆盖 |
| R9 | 归档 / 占位 / 本地产物目录保持不动 | TC-R9-01 … TC-R9-04（4 条） | 已覆盖 |
| R10 | 每批提交可追溯；目录级删除先有书面判定 | TC-R10-01 … TC-R10-04（4 条） | 已覆盖 |

**未覆盖的 R**：无。R1–R10 逐条均有用例（合计 59 条）。

---

## 9 本席清单自核（10 项，逐行给原文摘句）

| # | 条目 | 原文摘句（依据锚） | 判定 |
|---|---|---|---|
| 1 | 输入空间核对 | `scripts/common/doc/md-table.mjs:18` 原文 `if (v === undefined \|\| v === '' \|\| v.startsWith('--')) throw fail(2, ${flag} 缺值)` | hit |
| 2 | 状态与转移核对 | `scripts/rule-eval/eval/rule-eval-status.mjs:39` 原文 `if (ruleArg !== null && rulesArg !== null) throw fail(2, '--rule 与 --rules 不能同时给', 'conflict')` | hit |
| 3 | 失败面核对 | `scripts/rule-eval/eval/rule-baseline.mjs:56` 原文 `` if (dirty) { console.error(`DirtyWorkTree: ${dirty.split(/\r?\n/)[0]}`); process.exit(2) } `` | hit |
| 4 | 判据来源核对 | `scripts/check-all.mjs:810` 原文 `console.log('check 全部通过')` | hit |
| 5 | 确定性核对 | `scripts/common/checks/check-scripts-layout.mjs:197` 原文 `` console.log(`scripts-layout ok（${files} 个文件）`) `` | hit |
| 6 | 回归资产核对 | `scripts/rule-eval/eval/rule-eval-status.test.mjs:225` 原文 `assert.equal(runCli(['--rule', rule, '--root', root, '--bogus']).status, 2)` | hit |
| 7 | 判别力核对 | `src/layout.ts:21` 原文 `export const rulesDir = (root = REPO) => join(artifactsRoot(root), 'rules');` | hit |
| 8 | 盲点雷达核对 | `scripts/common/checks/check-legacy-paths.mjs:23` 原文 `const EXCLUDED = ['docs/', 'data/', 'output/', 'dist/', 'tmp/', '.session/', 'node_modules/']` | hit |
| 9 | 覆盖账核对 | `package.json:42` 原文 `"rules:score": "node scripts/rule-eval/eval/rule-baseline.mjs --check-only --out tmp/score-after",` | hit |
| 10 | 出题分支覆盖核对 | PRD:16 原文 `收敛，**只收同形的 3 份**；其余 11 份明确「不迁」并写明理由` | hit |

---

## 10 附录

### 10.1 判据命令速查（按用途分组）

| 用途 | 命令 |
|---|---|
| 总门禁 | `npm run check`（末行 `check 全部通过`） |
| 三份定向测试（V-3） | `node --test --test-reporter=tap scripts/rule-eval/eval/rule-eval-session.test.mjs scripts/rule-eval/eval/rule-eval-status.test.mjs scripts/common/doc/md-table.test.mjs`（判 `# fail 0` + exit 0） |
| 布局守卫（V-2） | `node scripts/common/checks/check-scripts-layout.mjs`（文本）/ 加 `--json` 取 `violations` |
| 评分链（V-7） | `npm run rules:score` |
| 树状态（V-6） | `git status --porcelain`（只看被跟踪件时加 `--untracked-files=no`） |
| 批次可追溯（V-5） | `git log --format=%H%x09%s <范围>` / `git show --stat=200 --oneline <sha>` / `git show --name-only --format= <sha>` |
| 扫描器可复跑（V-4） | 连跑两次 + `Copy-Item` 快照后取 `Get-FileHash tmp/unused-exports.run1.json -Algorithm SHA256` |
| **范围 / SHA 取法** | `<范围>` = `B0 冻结提交..当前 HEAD` 的 `git log` 范围表达式；单个 `<sha>` 由 `git log --format=%H <范围>` 逐行取得；B0 冻结提交由 B0 批次的 `git rev-parse HEAD` 留档 |
| **B0 基线留档物（R9 用）** | 文件 `docs/reports/baseline/2026-12-04-redundancy-slimming-baseline.json`，内容 `{ "headSha": "<sha>", "counts": { "handoffs": 114, "after": 22, "plans": 82 } }`；生成取值：`git rev-parse HEAD` + 三条 `(Get-ChildItem <dir> -Filter *.md).Count` |

### 10.2 术语与用例的对应（防止「术语表有、用例没用」）

| 术语 | 落到哪些用例 |
|---|---|
| equals 形态 | TC-R1-06 |
| bool 旗标 | TC-R1-11 |
| onError 注入 / 退出通道 | TC-R1-04、TC-R1-05、TC-R1-06 |
| 误报面 / 动态说明符 | TC-R3-06 |
| 活符号 | TC-R3-04、TC-R5-05 |
| 契约假设（§2.1） | TC-R3-02、TC-R3-06、TC-R4-01、TC-R4-02、TC-R8-02、TC-R8-03 |
| 路径口径（§2.1 假设 A-3） | TC-R3-03、TC-R3-04、TC-R3-05、TC-R3-06、TC-R8-02、TC-R8-03 |
| 三态判定 / 降噪 | TC-R4-01、TC-R4-02、TC-R4-04 |
| 观察期 / 转正 | TC-R8-01、TC-R8-02、TC-R8-03、TC-R8-05 |
| 脏树 / 冷克隆 | TC-R6-03、TC-R6-05、TC-R6-06 |
| 判据失能 | TC-R4-03、TC-R5-02、TC-R8-05 |
| 批次 / 目录级删除 | TC-R5-01、TC-R5-02、TC-R9-03、TC-R10-01、TC-R10-02 |
| 待裁定项 | §5.2 T-1 / T-2 / T-3（分别影响 TC-R3-10、§7 建议 1、TC-R8-04） |

### 10.3 附录问题项

附录问题项：无（全过、无问题）。正文问题项 = §5.1 观察 4 条 + §5.2 待裁定 3 条，均不计入附录。
