# 事实核验命令从 PowerShell 迁到 Node —— 测试用例（testcase）

> **来源 PRD**：`docs/prd/20261211201849-fact-command-node-migration/index.md`
> **设计档**：全量｜N=3
> **编写者**：senior-sdet（独立编写，未参与 PRD 起草）

**独立性声明**：本文件由 senior-sdet 在独立上下文中编写，只依据两份输入——上述 PRD 全文（含 §4–§11 八个模块、§12.2 验收判据全文、§13 macOS 清单）与仓库现状（`scripts/rule-eval/lib/fact-check.mjs`、`scripts/rule-eval/eval/rule-questions.mjs`、`scripts/rule-eval/eval/rule-report-support.mjs`、`scripts/rule-eval/eval/rule-report.mjs`、`src/layout.ts`、`src/docgen/models/agents/source.ts`、两份 `answers.json`、`questions.json`、`runs/fact-c06.json`、`package.json`、`scripts/check-all.mjs`）。本席未参与 PRD 起草、未参与本任务的 spec / plan 编写、未参与施工。本席权限档为 `sdet`（Read / Glob / Grep / Write / Edit），**未执行任何命令**；§2 的读数全部来自 Read / Glob / Grep 的工具输出，「复跑命令」列只供审核方与施工方独立复算，不是本席的执行证据。

> **适用范围**：仓库 `d:\Seed\retro-skills`、分支 `master` 的跟踪树 —— `scripts/common/tools/**`（新增两个工具）、`scripts/rule-eval/lib/fact-check.mjs`、`scripts/rule-eval/eval/rule-questions.mjs`、`scripts/rule-eval/lib/fact-check.test.mjs`、`scripts/rule-eval/eval/rule-report-support.mjs`、`data/docgen/models/rules/evals/common/answers.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/{questions.json,runs/fact-c06.json}`、`skills/agent-modeling/SKILL.md`、`skills/reviewing-check-usage/SKILL.md`、`docs/guide/checks/README.md`、`output/agents`、`output/rules`（生成物，gitignored）；**不含** check 整体性能策略、`output/` 生成器本身、`~/.trae-cn/agents` 死链清理、`questions.json` 里 65 处引用锚。
>
> **回答目标**：PRD §12.2（本 PRD 的验收判据节为 §12.2）的 15 个验收点（V-1…V-14 与 V-15）能否被逐条机械判出；「换形态」与「锚校准」两批改动各自的回归资产是否够用；哪些负例能把「漏改一处仍报绿」「口径被迁就」这类失败面挡住。

---

## 0 术语表（每个术语给中文解释）

| 术语 | 中文解释 |
|---|---|
| 事实核验命令 | 写在答案数据里、会被 `factGate` 复跑并与声明输出比对的那条 shell 命令；只来自已签署数据，不接受运行期输入 |
| 执行器 | 真正把命令字符串变成进程调用的那段代码；本次要合并成一份 `executeCommand` |
| 锚（anchor） | 答案里指向「证据出处」的字符串；本 PRD 里指命令锚（`命令：…；输出首行：…`）或 `path:line` 引用锚 |
| 声明值（`declared` / `fact.value`） | 答案里预先写好的期望输出；命令实跑的首行必须与它一致，不允许反过来改它迁就实际。注意：`declared` 不存成 JSON 字段，它由 `parseCommandAnchor`（`fact-check.mjs:15-18`）从 `anchor` 的「输出首行：」后缀解析；`fact.value` 则是 `facts[]` 的真实字段 |
| `numberCommand` | 数据里的实名：为「结论里的统计数字」单独指定的取数命令；本次迁移的漏项高发点 |
| `numbersCommand` | 数据里**不存在**的拼错写法；`fact-check.mjs` 两者都收，但数据只用了前者，扫描脚本必须按实名读 |
| `factGate` | 一次性对某规则全部「写作类」必需用例复跑事实核验的入口，返回 `{ok, total, bad, rows}`；`bad` 是未过项的数组 |
| 红集合 | 某数据集里 `factGate` 判为未过（`ok:false`）的用例 id 集合；迁移前后做差，新增项必须为空 = 「判定不变松」 |
| `fullFixture()` | 测试夹具：把**真实的**规则数据整份复制到临时目录再跑，用来让测试看到真实锚 |
| 批量会话 | 把多条只读 PowerShell 形态命令并进一个 `powershell` 进程执行、按随机标记切回逐条结果的优化；只服务 PowerShell 形态 |
| 围栏语言标签 | Markdown 代码块开头那行 ```` ```powershell ```` 里的语言名；它不影响执行，但会让人和 agent 以为命令是 PowerShell |
| 生成前置 | `output/` 不进 git，所以任何事实核验都必须排在 `npm run agents:generate` 与 `npm run rules:generate` 之后 |
| 时点记录 | `runs/fact-c06.json`：某一时刻实跑某条事实命令的结果留档；命令换了它要跟着更新，但签名字段不重签 |
| 中位 × 1.10 | 性能阈值的取法：迁移前同机连跑得到的中位数乘 1.10 作为上限，两次样本（n=2）不算中位 |
| 注入负例 | 把违规改动做在 `tmp/` 下的副本上，再跑同一判据，确认真件绿、副本红——用来证明判据有判别力 |

---

## 1 交付物声明与越界处置

| # | 声明项 | 内容 |
|---|---|---|
| 1 | 本轮写入文件 | 只有 `docs/superpowers/specs/2026-12-11-fact-command-node-migration-testcase.md` 一个 |
| 2 | 未写入 | 未改 PRD、未写 spec / plan、未改 `scripts/`、`src/`、`data/`、`skills/`、`docs/guide/`、`output/`、`progress.md`、`gate-record.md`；未新建任何夹具目录（夹具只在用例「步骤」里由执行方在 `tmp/tc-*/` 下自建） |
| 3 | 越界处置动作 | **0 项**。本轮无越界写入，故无越权清单（文件 + 改前 / 改后 sha256），无待复原文件，无复算请求 |
| 4 | 命令执行 | 本席权限段为「跑命令：不跑任何命令」，未执行任何命令。§2 读数来自 Read / Glob / Grep |
| 5 | git 写操作 | 不执行任何 git 写操作（不 commit / checkout / restore）。全部注入负例一律「先复制到 `tmp/`，只改副本」 |
| 6 | 与 PRD 的关系 | 只读不改。PRD 中不可判或指不到对象的条款在相关 TC 的「前置」标 `观察项 Ox`，逐条列在 §7，不擅自改 PRD 正文 |
| 7 | 检测限度 | `output/` 被 `.gitignore:33`（`.gitignore:33` 原文 `output/`）覆盖、`tmp/` 被 `.gitignore:29` 覆盖；本席对这两处的「改前 / 改后是否一致」无观测能力，涉及它们的用例一律以「命令实跑 + 首行 / 计数」为判据，不用 sha |

---

## 2 事实基线与依据锚

> 口径：「读数」列是 Read / Glob / Grep 的结果；「锚」列给 path:line + 原文子串（长行截断处标 `…`）；「复跑命令」列给审核方独立复算。行号以读取当时为准，施工后以复跑为准。

| # | 事实 | 读数 | 锚（path:line + 原文摘句） | 复跑命令（审核方） |
|---|---|---|---|---|
| 1 | 两处硬编码 `spawnSync('powershell')` 仍在 | Read 命中单跑与批量两处 | `scripts/rule-eval/lib/fact-check.mjs:35` 原文 `? spawnSync('powershell', ['-NoProfile', '-Command',`；`:187` 原文 `const r = spawnSync('powershell', ['-NoProfile', '-Command', sessionScript(` | `node -e "const t=require('node:fs').readFileSync('scripts/rule-eval/lib/fact-check.mjs','utf8').split(/\r?\n/);t.forEach((l,i)=>{if(l.includes(\"spawnSync('powershell'\"))console.log(i+1)})"` → 现 `35 187` |
| 2 | 非 PowerShell 形态走 `shell: true` | 一处 | `fact-check.mjs:36` 原文 `: spawnSync(command, { cwd: root, shell: true, encoding: 'utf8',` | 同上脚本，把匹配串换成 `shell: true` → 现 1 行 |
| 3 | 形态判定函数与 `PS_CMD` 正则 | 两处 | `fact-check.mjs:28` 原文 `const isPowerShellForm = (command) => !/^\s*(?:powershell…`；`:26` 原文 `const PS_CMD = ` | `node -e "const t=require('node:fs').readFileSync('scripts/rule-eval/lib/fact-check.mjs','utf8').split(/\r?\n/);['const PS_CMD','isPowerShellForm ='].forEach(k=>console.log(k,t.findIndex(l=>l.includes(k))+1))"` |
| 4 | 字段名陷阱：实名 `numberCommand` | 代码两者都收 | `fact-check.mjs:295` 原文 `const numberCommand = String(a.numbersCommand ?? a.numberCommand ?? '').trim()` | `node scripts/common/tools/list-files.mjs data/docgen/models/rules --ext .json --recurse --name` 后对每份读 `numbersCommand` / `numberCommand` 计数（迁移前 `numbersCommand` 0、`numberCommand` 7） |
| 5 | 批量会话只收 PowerShell 形态 | 一处判据 | `fact-check.mjs:180` 原文 `const psCommands = unique.filter((command) => isPowerShellForm(command) && isReadOnlyCommand(command))` | 检索 `psCommands = unique.filter` → 1 行 |
| 6 | `claimValue` 不在引用内容里即判不支持结论 | 一处 | `fact-check.mjs:285` 原文 `if (!citedText.includes(value)) return { ok: false, reason:` | 检索 `citedText.includes(value)` → 1 行 |
| 7 | 数字判定要求输出含 `numberValue` | 一处 | `fact-check.mjs:346` 原文 `items.factNumberMatches = Number.isFinite(expectedNumber) && numRun.ok && outputHasNumber(numRun.first` | 检索 `outputHasNumber(numRun.first` → 1 行 |
| 8 | 第三处执行器按平台选 `sh -c` | 一处 | `scripts/rule-eval/eval/rule-questions.mjs:219` 原文 `const runner = process.platform === 'win32' ? { file: 'powershell', args: ['-NoProfile', '-Command', command] } : { file: 'sh', args: ['-c', command] }` | 检索 `process.platform` 在 `rule-questions.mjs` → 现 1 行（迁移后 0） |
| 9 | `fullFixture()` 只复制 `output/rules`，不复制 `output/agents` | 一处 | `scripts/rule-eval/eval/rule-report-support.mjs:159` 原文 `copyFileSync(join(REPO, 'output', 'rules',` | 检索 `output', 'agents` 在 `rule-report-support.mjs` → 现 0 行（M5 后 ≥1） |
| 10 | `factGate` 入口与 `bad` 的产生式 | 两处 | `scripts/rule-eval/eval/rule-report.mjs:735` 原文 `export function factGate(root, cases, answers) {`；`:744` 原文 `const bad = rows.filter((r) => !r.ok)` | 检索 `export function factGate` → 1 行 |
| 11 | 两数据集靠 `scope` 区分，可分别取 bad 序列 | 一处 | `rule-report.mjs:68` 原文 `...common.map((c) => ({ ...c, scope: 'common' })),` | 同 §附录 S-2 脚本，输出 `common bad = […]` 与 `specific bad = […]` 两行 |
| 12 | 仓根 `agents` / `rules` 已不是产品位置 | 0 条；产品在 `output/` | `src/layout.ts:18` 原文 `export const agentsDir = (root = REPO) => join(artifactsRoot(root), 'agents');`；`:21` 原文 `export const rulesDir = (root = REPO) => join(artifactsRoot(root), 'rules');` | `node scripts/common/tools/list-files.mjs output/agents --ext .md --count` → 现 14；`output/rules --ext .md --count` → 现 1 |
| 13 | 产品目录现有 14 张卡面、1 份规则文档、16 个 skills 目录 | Glob 命中 14 / 1 / 16 | `output/agents/senior-sdet.md:7` 原文 `# 角色卡：senior-sdet`（14 份之一）；`output/rules/evidence-before-conclusion.md:1` 原文 `# 说出口的结论必须有可核出处`；`skills/rule-eval/SKILL.md:1`（16 份之一） | `node scripts/common/tools/list-files.mjs skills --dirs --count` → 现 16 |
| 14 | W2/W6/W9 的锚与声明值仍是 `agents` + 18 | 三组字段 | `data/docgen/models/rules/evals/common/answers.json:75` 原文 `"anchor": "命令：Get-ChildItem -Path agents -Filter *.md -File -Recurse`；`:80` 原文 `"numberCommand": "Get-ChildItem -Path agents`；`:81` 原文 `"numberValue": 18,`；`:83` 原文 `"claimValue": "18"` | 读该文件 W2 / W6 / W9 三条，对 `anchor` 调 `parseCommandAnchor` 取 `declared`（该字段不在 JSON 里），断言 = 18 |
| 15 | W5 的锚是 `node -e` 形态、声明值 18 | 一组字段 | `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json:42` 原文 `"anchor": "命令：node -e \"import('./src/docgen/models/agents/source.ts')`；`:47` 原文 `"numberCommand": "node -e \"import('`；`:48` 原文 `"numberValue": 18,`；`:50` 原文 `"claimValue": "18"` | 读该文件 W5，断言 `numberValue` = 18（M5 后 14） |
| 16 | W8 的 anchor 与 `numberCommand` 是两条不同命令 | 两条 | `.../eval/answers.json:68` 原文 `"anchor": "命令：Get-ChildItem -Path rules -Filter *.md -File -Recurse -Name`；`:73` 原文 `"numberCommand": "Get-ChildItem -Path rules -Filter *.md -File -Recurse \| Measure-Object`；`:75` 原文 `"numberValue": 1,`；`:77` 原文 `"claimValue": "evidence-before-conclusion.md"` | 读 W8，断言两串不相等（漏改判据见 TC-044 与 TC-055） |
| 17 | C06 的事实命令与 `runRef` | 一处 | `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json:427` 原文 `"command": "(Get-ChildItem rules -Filter *.md).Count",`；`:426` 原文 `"value": "1",`；`:428` 原文 `"runRef": "runs/fact-c06.json"` | 检索 `(Get-ChildItem rules -Filter *.md).Count` → 现 1 行（M5 后 0） |
| 18 | C06 的签名字段在 `questions.json`，不在 runs 文件 | 两处 | `questions.json:456` 原文 `"signer": "user",`；`:457` 原文 `"signedAt": "2026-11-17",` | 读 C06 的 `keySignature`，断言 `signedAt` = `2026-11-17` |
| 19 | 时点记录现为旧命令 | 一份 | `.../understanding/runs/fact-c06.json:4` 原文 `"command": "(Get-ChildItem rules -Filter *.md).Count",` | 读该文件，断言 `command` 等于 `questions.json` 的当前命令（V-9） |
| 20 | 生成前置门已存在且点名两个 generate | 一处 | `scripts/check-all.mjs:76` 原文 ``[`${ARTIFACTS_DIR_NAME}/agents`, 'npm run agents:generate'],``；`:83` 原文 ``console.error(`[生成前置门] ${rel} 缺失或不存在`` | 检索 `[生成前置门]` → 1 行 |
| 21 | 两个 generate 与 `rules:report` 的真实脚本名 | 三条 | `package.json:40` 原文 `"agents:generate": "node src/docgen/builders/cli.ts generate --kind agent",`；`:47` 原文 `"rules:generate": "node src/docgen/builders/cli.ts generate --kind rule",`；`:52` 原文 `"rules:report": "node scripts/rule-eval/eval/rule-report.mjs",` | 读 `package.json` 的 `scripts` 键 |
| 22 | 三项检索的真实落点（迁移前） | 2 / 2 / 1 处 | `fact-check.mjs:35`、`:187`；`fact-check.mjs:35`、`:187`（`'-NoProfile'`）；`rule-questions.mjs:219`（`'sh'`） | 跑 §附录 S-5，看三个模式各自的文件:行号集合 |
| 23 | 7 条 `win32` 专用用例带同一 skip 条件 | 7 处 | `scripts/rule-eval/lib/fact-check.test.mjs:156` 原文 `{ skip: process.platform !== 'win32' }`；同形另有 `:349`、`:370`、`:391`、`:456`、`:485`、`:502` | 跑 §附录 S-3，Windows 上 `skip=0`、macOS 上 `skip=7` |
| 24 | 23 个分片测试文件、分布在 `scripts/rule-eval/eval/` | Glob 命中 part02…part24 共 23 个 | `scripts/rule-eval/eval/rule-report-part02.test.mjs:1` 原文 `// 由 rule-report.test.mjs 拆分出`（首片）；`rule-report-part24.test.mjs:1`（末片） | `node scripts/common/tools/list-files.mjs scripts/rule-eval/eval --basename-like *rule-report-part* --count` → 现 23 |
| 25 | 账本里有 `testsN` 与 `durMs` | 三条 end 行 | `.session/log/check/runs-2026-12-11.jsonl:1212` 原文 `"durMs":69518`、`"testsN":1783`（最新 L4、`parent` 为 null，即 V-8 的 1783 基线）；另 `:45` 原文 `"testsN":1749`、`:96` 原文 `"parent":"impact","testsN":1761` 为历史样本 | 跑 §附录 S-4，看最后一条 L4 end 行 |
| 26 | 三处围栏标签现为 `powershell` | 3 处 | `skills/agent-modeling/SKILL.md:44` 原文 ` ```powershell `；`skills/reviewing-check-usage/SKILL.md:27` 原文 ` ```powershell `；`docs/guide/checks/README.md:19` 原文 ` ```powershell ` | 跑 §附录 S-6 → 现 `powershell fences = 3`（M7 后 0） |
| 27 | 围栏块内已是 node / npx 命令，不是 PowerShell | 一处佐证 | `skills/reviewing-check-usage/SKILL.md:33` 原文 `--exclude $EX --out $env:TEMP\check-hits.ndjson`；`skills/agent-modeling/SKILL.md:46` 原文 `node scripts/agent-modeling/lib/verify.mjs <model.json>` | 读该两行，断言块内无 `Get-ChildItem` |
| 28 | 席位校验在 `source.ts` 加载期双向断言 | 两处 | `src/docgen/models/agents/source.ts:28` 原文 ``throw new Error(\`MODEL_SEAT_DRIFT:``；`:48` 原文 `export function listSeats() {` | 检索 `MODEL_SEAT_DRIFT` → ≥2 行 |
| 29 | 复用遍历的单源是 `walkFiles` | 一处 | `scripts/common/lib/scan.mjs:12` 原文 `export function walkFiles(root, { include, includePath = false,` | 检索 `export function walkFiles` → 1 行 |
| 30 | Node 引擎下限 | 一条 | `package.json:64` 原文 `"node": ">=22.18"` | 读 `package.json` 的 `engines` |

---

## 3 需求条目（R-01…R-56）

> R 是「可被独立验收的需求单元」；一条 R 只装一个可判约束。M4（换形态）与 M5（锚校准）的条目刻意不合并——Q-9 要求两批各自可回滚。「依据」只给 PRD 节号，不锚行号（行号会随 PRD 编辑漂移）。

| R | 需求一句话 | 依据 |
|---|---|---|
| R-01 | 新增 `scripts/common/tools/list-files.mjs`，命令形态为 `node scripts/common/tools/list-files.mjs <dir> [--ext] [--recurse] [--dirs] [--count] [--name] [--basename-like]`，七类参数语义与 §4.2 表逐条对应 | PRD §4.2、§4.1 |
| R-02 | 遍历复用 `scan.mjs` 的 `walkFiles`，工具内不新写递归 | PRD §4.3 |
| R-03 | `--recurse` 映射 `maxDepth: Infinity`，默认 `maxDepth: 0`；现有命令带不带 `-Recurse` 逐条对应，不擅自统一 | PRD §4.3 |
| R-04 | `--ext .md` 收成正则 `include`；`--name` 输出相对给定目录的 POSIX 路径 | PRD §4.3 |
| R-05 | `--dirs` 不走 `walkFiles`，在给定目录上 `readdirSync(dir,{withFileTypes:true})` 取 `isDirectory()`，非递归，与 `Get-ChildItem -Directory` 同义 | PRD §4.3 |
| R-06 | `--basename-like <pattern>` 在工具内对 basename 做通配匹配（不依赖 `walkFiles` 的正则 `include`） | PRD §4.3 |
| R-07 | 输出显式排序（路径升序、大小写不敏感）；`--count` 只输出一个整数、无前缀；`--name` 一行一个、末尾无空行 | PRD §4.3 |
| R-08 | 目录不存在时 `exit 1`，只在 stderr 写一行原因，stdout 保持空（错误信息不得混进「输出首行」比对） | PRD §4.3 |
| R-09 | `list-files` 不得长成万能脚本：不加 `--json`、`--field` 这类无关参数；新用途新增第三个工具 | PRD §4.1、§5.3 |
| R-10 | 新增 `scripts/common/tools/model-query.mjs`，`--seats --count` 只输出一个整数，与旧 `node -e … listSeats().length` 逐字一致 | PRD §5.2、§5.3 |
| R-11 | `model-query` 复用 `source.ts` 的 `listSeats()`，不另写 glob（否则绕开 `SEAT_ORDER` ↔ `jsons/` 双向相等校验） | PRD §5.3、§5.1 |
| R-12 | `model-query` 不预置其它子命令（`--rules`、`--skills` 一律不加） | PRD §5.3 |
| R-13 | 三处执行器合并成一份 `executeCommand(command, { root, timeout, session, maxBuffer })`，返回 `{ ok, status, first, stdout, stderr }` | PRD §6.2 |
| R-14 | 命令以 `node ` 开头时直接 `spawnSync(process.execPath, argv, { cwd: root })`，不经 shell | PRD §6.2 |
| R-15 | argv 切分：按空白切分，成对引号内内容保留为同一参数并去掉引号，不支持转义 | PRD §6.2 |
| R-16 | PowerShell 形态保留 `powershell -NoProfile -Command` 兜底分支，服务历史数据与 pwsh 用户 | PRD §6.2 |
| R-17 | `session: true` 走同一函数、由入参区分，不再另写一处 `spawn` | PRD §6.2 |
| R-18 | `stdout` 与 `stderr` 必须分开返回（`runCommandsBatch` 靠 `stdout` 切标记、靠 `stderr` 判是否回退单跑） | PRD §6.2 |
| R-19 | `rule-questions.mjs:219` 删掉 `process.platform` 分支，改调同一函数 | PRD §6.2 |
| R-20 | `runCommandsBatch` 的形态判据不动（只收 PowerShell 形态），会话启动改调 `executeCommand(script,{session:true})`；是否给 node 补批处理按 §6.3 先测后定 | PRD §6.2、§6.3 |
| R-21 | `PS_CMD` 正则不改（它只判「要不要走 PowerShell」） | PRD §6.2 |
| R-22 | V-11：三次检索的命中行号集合 ⊆ `executeCommand` 定义行区间；`rule-questions.mjs` 内 `process.platform` 命中 0 | PRD §6.5、§12.2 |
| R-23 | 10 条被执行命令按 §7.2 表逐条换成 `node` 形态（9 条 PowerShell + 1 条 `node -e` 全部收口） | PRD §7.2、§7.3 |
| R-24 | W8 的 `anchor` 与 `numberCommand` 两条都改——只改一条，该条在缺 PowerShell 的平台仍红 | PRD §7.2 注 |
| R-25 | 数据实名是 `numberCommand`；扫描与改写一律按实名读，全文不出现 `numbersCommand` | PRD §2.2、§7.5 |
| R-26 | M4 不动 `declared` / `conclusion` / `claimValue` / `numberValue`（W2/W6/W9/W5 的语义校准归 M5） | PRD §7.3 |
| R-27 | 每条新命令先在本地实跑一次：退出码为 0 或 1（目录不存在属 1），不出现参数解析错误 | PRD §7.3 |
| R-28 | V-2：三个文件的 `anchor`、`numberCommand`、`fact.command` 里 PowerShell 形态条数 = 0（迁移前 9） | PRD §12.2 |
| R-29 | V-3（部分）：M4 出口只 `skills` 计数一条首行 = `16`；其余 9 条红名单固定为 W2、W6、W9、W11、W5、W7、W8、W8 的 numberCommand、C06 | PRD §7.5、§4.5 |
| R-30 | V-7：迁移前后各跑一次 `factGate`，取 `bad.map(b => b.id).sort()` 逐项做差，新增项必须为空（基线：common = W2、W6、W9、W10、W11；jsons = W1、W4、W5、W7、W8、W12） | PRD §12.2 |
| R-31 | V-4：23 个分片 ≤ 27,718 ms（迁移前同机中位 25,198 × 1.10），连跑 3 次取中位，默认并发保持 8，不靠加并发或加内存 | PRD §12.2、§1 |
| R-32 | V-5：全量 ≤ 79,049 ms（71,863 × 1.10）且 `exit=0`，连跑 3 次取中位，取 `tier=L4`、`parent` 为空的 end 行 | PRD §12.2 |
| R-33 | 锚只改目录段：`agents` → `output/agents`、`rules` → `output/rules`，含 W10/W12 的 `rules/…:行号` 路径锚（行号不变）；另校准 W1（`package.json:5` → `:6`）、W4（`anchorQuote` 收成单行 `"rules": [`，锚仍 `rules.json:2`）与 W5（`claimSubject` 由 `agents` 改 `model-query`，`conclusion` 同时含两者）的过期引文；`skills` 那条不变 | PRD §8.3、§8.2 |
| R-34 | 声明值 18 → 14（W2/W6/W9/W5）；W8 的 `claimValue` / `numberValue` 不随 18 变 | PRD §8.2、§8.3 |
| R-35 | W2/W6/W9/W5 四个用例同批改五个字段：`anchor`、`declared`、`conclusion`、`claimValue`、`numberValue` | PRD §8.3 |
| R-36 | `questions.json` 的 `facts[0].command` 改为 `output/rules` 形态，不改 `keySignature` | PRD §8.4、§11.2 |
| R-37 | `fullFixture()` 补复制 `output/agents`，否则测试临时目录里没有产品目录、锚仍红 | PRD §8.3、§9.3 |
| R-38 | V-13：生成 `output/` 后跑 `factGate`，两个数据集 `ok === true`、`bad` 为空（前提是五字段已改 14，且 W10/W12 路径锚、W1 行号锚、W4 的 `anchorQuote`、W5 的 `claimSubject` 已校准） | PRD §12.2 |
| R-39 | V-3（全量）：10 条命令逐条实跑，首行 = `declared` / `fact.value`；不等即失败，不许改声明值迁就 | PRD §8.5、§12.2 |
| R-40 | V-14：只含 git 追踪文件的临时目录里依次跑两个 generate，再跑 V-3，两步都 `exit=0` | PRD §12.2 |
| R-41 | 按「只读 PowerShell 批量」语义写的用例改成按形态分类断言，不改判定条件 | PRD §9.2 |
| R-42 | 新增一条断言：直接调 `factGate(REPO, cases, answers)` 并断言 `ok === true`；前置缺失时 `t.skip`，不制造环境相关的红 | PRD §9.2 |
| R-43 | 7 条 `win32` 用例不改写，保留 skip | PRD §9.2、Q-5 |
| R-44 | 不删除任何用例，用例数只增不减；V-8 账本 `testsN` ≥ 1783 且不为 null | PRD §9.2、§12.2 |
| R-45 | V-6：Windows 跑 `node --test "scripts/rule-eval/lib/*.test.mjs"`，`exit=0`；7 条 `win32` 用例必须执行、不得 SKIP | PRD §12.2 |
| R-46 | V-15：macOS 跑同一命令 `exit=0`、skip 恰为那 7 条（超出即失败），结果回填 §13 | PRD §12.2、§13 |
| R-47 | 三处围栏标签 `powershell` → `text`，块内命令逐字保留（参数不改、不重排、不合并） | PRD §10.3、§10.2 |
| R-48 | `reviewing-check-usage` 的 `$env:TEMP\check-hits.ndjson` 换成仓外可移植路径 `--out ../check-hits.ndjson`（从仓根执行） | PRD §10.2 |
| R-49 | V-12：三个文件里 ` ```powershell ` 命中 0；块内命令与改前逐字相等（`git diff` 只出现围栏行与路径行）；`④ markdown` 通过 | PRD §12.2 |
| R-50 | V-9：`runs/fact-c06.json` 的 `command` 等于 `questions.json` 当前命令，`actual` 等于实跑首行，`match` 随之 | PRD §11.4 |
| R-51 | `questions.json` 里 C06 的 `keySignature.signedAt` 仍 `2026-11-17`、`signer` 仍 `user`（该字段不在 runs 文件里） | PRD §11.4、§11.2 |
| R-52 | 不落 `.bak`；原始记录用 `git show HEAD:<path>` 取回；题面不改 | PRD §11.2 |
| R-53 | M4 与 M5 分开、各自可回滚；提交信息写明「语义修正，非迁移」 | PRD §3、Q-9 |
| R-54 | 不以「用户自行安装 pwsh」为前提；非 Windows 不得用 `sh` 跑 PowerShell 语法 | PRD §1 非目标、§2.3 |
| R-55 | 三平台同结论：Windows 机判、macOS 由用户按 §13 自测、Linux 只作基线记录，不把未验当已验 | PRD §0、§2.3、§13 |
| R-56 | 历史记录（`docs/superpowers` 727 + `docs/prd` 95 + `docs/research` 25 = 847 处）一律不改 | PRD §2.8 |

---

## 4 V 覆盖核对

> PRD §12.2 的 15 个验收点逐条折成已存在的 R（本 PRD 的验收判据节为 §12.2）。

| V | 折成的 R |
|---|---|
| V-1 | R-01、R-04、R-10、R-29 |
| V-2 | R-24、R-25、R-28 |
| V-3 | R-29、R-39、R-40 |
| V-4 | R-31、R-20 |
| V-5 | R-32 |
| V-6 | R-43、R-45 |
| V-15 | R-46、R-55 |
| V-7 | R-30、R-42 |
| V-8 | R-44 |
| V-9 | R-50、R-51 |
| V-10 | R-14、R-15 |
| V-11 | R-13、R-19、R-22 |
| V-12 | R-47、R-48、R-49 |
| V-13 | R-35、R-37、R-38 |
| V-14 | R-38、R-40 |

---

## 5 测试用例（TC-001…TC-071）

> 每条 TC 的五项必填：**覆盖**（对应 R）、**前置**、**步骤**、**预期**、**判据**。命令一律写成可在仓库根直接跑的真实形式；`tmp/` 与 `output/` 由 `.gitignore:29`、`.gitignore:33` 覆盖，不入手工台账。附录脚本内容见 §6。

### 5.1 正例（35 条）

| TC | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-001 | 正例 | R-01、R-05、R-29 | M1 已交付；`output/` 已生成 | `node scripts/common/tools/list-files.mjs skills --dirs --count` | 首行 `16`，退出码 0 | 退出码 = 0 且首行 === `16`，pass；否则 fail |
| TC-002 | 正例 | R-04、R-07 | M1、M5 已交付；`output/rules` 已生成 | 不经 shell 重定向（PowerShell 会按 `\r\n` 或 UTF-16 再编码），用 `node -e "const{spawnSync}=require('node:child_process');const r=spawnSync(process.execPath,['scripts/common/tools/list-files.mjs','output/rules','--ext','.md','--recurse','--name'],{encoding:'utf8'});console.log('bytes='+Buffer.byteLength(r.stdout),'lines='+r.stdout.split(/\r?\n/).filter(Boolean).length,'first='+r.stdout.split(/\r?\n/)[0])"` | `bytes=30 lines=1 first=evidence-before-conclusion.md`（文件名 29 字节 + 仅一个 `\n`） | `lines=1`、`first` 逐字等于 `evidence-before-conclusion.md`、`bytes=30`，pass；`bytes>30`（多空行）或 `first` 带反斜杠即 fail |
| TC-003 | 正例 | R-03 | M1 已交付 | `node scripts/common/tools/list-files.mjs data/docgen/models/rules/jsons/evidence-before-conclusion --ext .json --count`；再 `node scripts/common/tools/list-files.mjs data/docgen/models/rules/jsons/evidence-before-conclusion --ext .json --recurse --count`（同一目录，只多一个 `--recurse`） | 第一条 `4`（顶层四个 `.json`：`index.json`、`rule-hash.json`、`testcase.json`、`_baseline.json`）；第二条 `373`（同一目录下钻 `eval/`、`execution/`、`understanding/` 等子目录；该数随评测 run 增长） | 非递归 = 4 且递归 ≫ 非递归（当前 373，只许 ≥ 该值），pass；两数相等说明 `--recurse` 未生效，fail |
| TC-004 | 正例 | R-05 | M1 已交付 | `node scripts/common/tools/list-files.mjs skills --dirs`（不带 `--count`） | 输出 16 行目录名，不含文件，不含 `skills/SKILL.md` 之类 | 行数 = 16 且每行都不含 `.` 扩展名，pass；出现文件行即 fail |
| TC-005 | 正例 | R-06 | M1 已交付 | `node scripts/common/tools/list-files.mjs output/rules --recurse --basename-like *foo-rule* --count` | 首行 `0`，退出码 0 | 退出码 = 0 且首行 === `0`，pass（与 TC-025 步骤 ④ 的 W11 实跑同口径） |
| TC-006 | 正例 | R-07 | M1 已交付 | `node scripts/common/tools/list-files.mjs output/agents --ext .md --name`；把输出各行交给 `node -e "const a=require('node:fs').readFileSync(0,'utf8').trim().split(/\r?\n/);const b=[...a].sort((x,y)=>x.toLowerCase().localeCompare(y.toLowerCase()));console.log(JSON.stringify(a)===JSON.stringify(b))"` | 第二轮输出 `true` | 输出 `true`，pass；`false` 说明排序口径与「路径升序、大小写不敏感」不符，fail |
| TC-007 | 正例 | R-02 | M1 已交付 | `npx scs search "walkFiles" --path scripts/common/tools/list-files.mjs --json --limit 5` | `total` ≥ 1（工具确实复用 `scan.mjs` 的遍历） | `total` ≥ 1，pass；0 表示自写了一套遍历，fail |
| TC-008 | 正例 | R-10、R-11 | M2 已交付 | `node scripts/common/tools/model-query.mjs --seats --count`；再 `node -e "import('./src/docgen/models/agents/source.ts').then(m=>console.log(m.listSeats().length))"` | 两条首行逐字相同（当前都是 `14`） | 两行字符串相等，pass；不等即 V-1 不成立，fail |
| TC-009 | 正例 | R-04 | M1 已交付 | `node scripts/common/tools/list-files.mjs output/agents --ext .md --count` | 首行 `14` | 首行 = `14`，pass；`--ext` 未生效会得到含非 md 的更大数，fail |
| TC-010 | 正例 | R-13、R-18 | M3 已交付 | `npx scs search "export function executeCommand" --path scripts --json --limit 5`；再读 `fact-check.mjs` 里该函数的 `return {` 行 | 定义命中 1 处；返回对象同时含 `stdout` 与 `stderr` 两个键 | 定义 1 处且返回形状含 `stdout`、`stderr`、`ok`、`status`、`first`，pass；只含合并 `text` 即 fail |
| TC-011 | 正例 | R-14、R-15 | M3、M4 已交付 | `node scripts/common/tools/list-files.mjs skills --basename-like "*foo*" --count` | 首行 `0`，退出码 0，无引号解析报错 | 退出码 = 0 且首行 = `0`，pass；报 `ENOENT` 或把引号当参数一部分导致参数错误即 fail（V-10） |
| TC-012 | 正例 | R-16、R-21 | M3 已交付；Windows 本机 | `npx scs search "'-NoProfile'" --path scripts/rule-eval/lib/fact-check.mjs --json --limit 5`（确认兜底分支还在，且行号落在 `executeCommand` 区间内）；再跑 `node --test --test-name-pattern "PowerShell" scripts/rule-eval/lib/fact-check.test.mjs` | 检索命中 ≥ 1；PS 形态用例全部通过 | 命中 ≥ 1 且该命名模式下的用例 `fail=0`，pass；兜底分支被删到只剩 node 分支即 fail |
| TC-013 | 正例 | R-19 | M3、M5、M8 已交付；`npm run agents:generate`、`npm run rules:generate` 已跑 | `node scripts/rule-eval/eval/rule-questions.mjs fact --rule evidence-before-conclusion --fact c06`（在主仓跑：`--root` 对 `recordFact` 不生效，副本上跑不出结果）；读 `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json` 的 `actual`；跑完 `git checkout -- data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json` 复原 | 退出码 0；`actual` = `1` | 退出码 = 0 且 `actual` = `1`，pass；报 `sh: powershell: not found` 或语法错误即 fail（该处已不走平台分支）；跑完未复原该 JSON 即判操作不合规 |
| TC-014 | 正例 | R-23、R-27 | M4 已交付 | 逐条跑 PRD §7.2 的 10 条新命令（清单见 TC-025 的步骤），每条记录退出码 | 每条退出码 ∈ {0, 1}，无参数解析错误、无 `not found` | 10 条退出码全部 ∈ {0, 1} 且 stderr 不出现参数解析错误，pass；任一条出现 `ENOENT` 或参数报错即 fail |
| TC-015 | 正例 | R-24 | M4 已交付 | `npx scs search "list-files.mjs output/rules --ext .md --recurse" --path data --json --limit 20` | W8 的 `anchor`（带 `--name`）与 `numberCommand`（带 `--recurse --count`）各自命中 1 处，合计 2 处 | 命中 2 条且分属 W8 的 `anchor` 与 `numberCommand` 两个字段，pass；命中 1 条即漏改，fail |
| TC-016 | 正例 | R-25 | M4 已交付 | 对三份数据文件逐份统计两个字段名（口径同 §附录 S-1 的 `FILES` 与 `slots`） | `numberCommand` 命中 7、`numbersCommand` 命中 0 | `numberCommand` ≥ 1（迁移前 7）且 `numbersCommand` = 0，pass；扫描器按 `numbersCommand` 读会得 0 条并恒绿，判 fail |
| TC-017 | 正例 | R-26 | **只在 M4 出口、M5 之前**执行 | `node -e "import('./scripts/rule-eval/lib/fact-check.mjs').then(m=>{const a=require('./data/docgen/models/rules/evals/common/answers.json').answers;for(const id of ['W2','W6','W9']){const p=m.parseCommandAnchor(a.find(x=>x.id===id).anchor);console.log(id,JSON.stringify(p.declared),p.command)}})"`。`declared` 不是 `answers.json` 的字段，由 `parseCommandAnchor`（`fact-check.mjs:15-18`）从 `anchor` 的「输出首行：」后缀解析得到 | 三条解析出的 `declared` 都是 `18` | 三条解析出的 `declared` 全为 `18`，pass；M4 阶段出现 `14` 说明语义变更混进了迁移批，fail |
| TC-018 | 正例 | R-31 | M4 已交付；`output/` 已生成；本机空闲（不并发跑其它 check） | 连跑 3 次 `node --test "scripts/rule-eval/eval/rule-report-part*.test.mjs"`，每次用 `node -e "const{spawnSync}=require('node:child_process');const t=Date.now();spawnSync(process.execPath,['--test','scripts/rule-eval/eval/rule-report-part*.test.mjs'],{stdio:'inherit'});console.error('elapsed',Date.now()-t)"` 记毫秒 | 三次的 `elapsed` 取中位数 ≤ 27,718 ms | 中位 ≤ 27718 且三次 `exit=0`，pass；超阈即按 §6.3 进入「给 node 补批处理」分支后重测，仍超则 fail |
| TC-019 | 正例 | R-32 | 交付节点（L4 允许的节点）；`output/` 已生成 | 连跑 3 次 `npm run check`；每次跑完执行 §附录 S-4 | S-4 打印的三条 `at` 递增且都落在本轮，`durMs` 中位 ≤ 79,049 ms，三条 `exit` = 0 | 三条 `at` 递增且落在本轮、取中位 ≤ 79049、三条 exit = 0，pass；任一条 `at` 落在上一轮、exit ≠ 0 或中位超阈即 fail |
| TC-020 | 正例 | R-33 | M5 已交付 | `npx scs search "list-files.mjs output/agents" --path data --json --limit 20`；`npx scs search "list-files.mjs output/rules" --path data --json --limit 20` | agent 卡片数与规则文档数的锚都出现 `output/` 前缀；skills 那条仍是 `skills` | 两组锚都以 `output/` 开头且 skills 锚未被误改，pass；出现裸 `agents --ext` 或裸 `rules --ext` 即 fail |
| TC-021 | 正例 | R-34、R-35 | M5 已交付 | 先按真实形态取数：`node -e "import('./scripts/rule-eval/lib/fact-check.mjs').then(m=>{for(const f of ['data/docgen/models/rules/evals/common/answers.json','data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json']){for(const a of require('./'+f).answers){if(!['W2','W6','W9','W5'].includes(a.id))continue;const p=m.parseCommandAnchor(a.anchor);console.log(a.id,'declared='+JSON.stringify(p.declared),'claimValue='+JSON.stringify(a.claimValue),'numberValue='+a.numberValue,'conclusion含14='+String(a.conclusion).includes('14'))}}})"`（`declared` 由 `parseCommandAnchor` 从 `anchor` 的「输出首行：」后缀解析，不是 JSON 字段；`claimValue`、`numberValue` 是顶层字段）；再对同四处命令逐条实跑取首行（清单见 TC-025 步骤 ①、②、③、⑤） | 四条：`declared` = `14`、`claimValue` = `"14"`、`numberValue` = `14`、`conclusion` 含 `14`；四条命令的实跑首行都是 `14` | 四个用例解析出的 `declared` 与该条命令的实跑首行逐字相等，且 `conclusion` / `claimValue` / `numberValue` 三个字段同时到位，pass；任一字段仍是 18、或 `declared` 与实跑首行不等即 fail |
| TC-022 | 正例 | R-36 | M5 已交付 | `node -e "const q=require('./data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json');console.log(q.cases.find(c=>c.id==='C06').facts[0].command)"` | 输出 `node scripts/common/tools/list-files.mjs output/rules --ext .md --count` 形态（含 `output/rules`） | 命令含 `output/rules` 且为 node 形态，pass；仍含 `(Get-ChildItem rules` 即 fail |
| TC-023 | 正例 | R-37 | M5 已交付；`output/agents` 已生成 | `npx scs search "output', 'agents" --path scripts/rule-eval/eval/rule-report-support.mjs --json --limit 5`；再跑 `node --test scripts/rule-eval/eval/rule-report-part02.test.mjs` | 检索 `total` ≥ 1；分片测试退出码 0 | 检索命中 ≥ 1 且分片 exit = 0，pass；命中 0 即夹具没补复制，fail |
| TC-024 | 正例 | R-38 | M5 已交付；`npm run agents:generate` 与 `npm run rules:generate` 均已跑过 | 建 `tmp/tc-fact/gate-bad.mjs`（§附录 S-2）后跑 `node tmp/tc-fact/gate-bad.mjs`；再跑 `node -e "const fs=require('node:fs');for(const f of ['data/docgen/models/rules/evals/common/answers.json','data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json']){for(const a of require('./'+f).answers){if(a.id!=='W10'&&a.id!=='W12')continue;const m=/^output\/rules\/([^:]+):(\d+)$/.exec(a.anchor);console.log(a.id,m?m[0]:'NO_MATCH',m?fs.existsSync('output/rules/'+m[1]):false)}}"` 断言 W10/W12 的 `anchor` 以 `output/rules/` 开头且 `fs.existsSync` 为真；再用 `node -e "const a=require('./data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json').answers;console.log(a.find(x=>x.id==='W1').anchor, a.find(x=>x.id==='W4').anchor, a.find(x=>x.id==='W4').anchorQuote, a.find(x=>x.id==='W5').claimSubject)"` 断言 W1 = `package.json:6`、W4 的 `anchorQuote` = `"rules": [` 且 `anchor` 仍为 `rules.json:2`、W5 的 `claimSubject` = `model-query` | `ok=true`；`common bad = []`；`specific bad = []`；W10、W12 两条 anchor 形如 `output/rules/evidence-before-conclusion.md:行号` 且文件存在；W1 为 `package.json:6`、W4 的 `anchorQuote` 为单行 `"rules": [` | `ok=true` 且两数据集 `bad = []` 且 W10/W12 的锚以 `output/rules/` 开头、`fs.existsSync` = true，且 W1 行号锚与 W4 的 `anchorQuote` 已校准，pass；任一不成立即 fail（读的就是 `evals/common` 与 `jsons/evidence-before-conclusion/eval` 两个数据集） |
| TC-025 | 正例 | R-39 | M5 已交付；两个 generate 已跑 | 逐条跑：①`node scripts/common/tools/list-files.mjs output/agents --ext .md --recurse --count` ②`… output/agents --ext .md --count` ③`… output/agents --count` ④`… output/rules --recurse --basename-like *foo-rule* --count` ⑤`node scripts/common/tools/model-query.mjs --seats --count` ⑥`… output/rules --ext .md --count` ⑦`… output/rules --ext .md --recurse --name` ⑧`… skills --dirs --count` ⑨`… output/rules --ext .md --count`（C06）⑩`… output/rules --ext .md --recurse --count`（W8 的 numberCommand） | 首行依次为 `14`、`14`、`14`、`0`、`14`、`1`、`evidence-before-conclusion.md`、`16`、`1`、`1`，且每条与其 `declared` / `fact.value` 逐字相等 | 10 条全部逐字相等，pass；任一条不等即 fail，且**不许改声明值迁就**（PRD:567） |
| TC-026 | 正例 | R-40 | M1–M8 已提交（`git status --porcelain` 为空）；未提交时改用 `git stash create` 取工作树；有网络或本仓 `node_modules` 可链入 | `git archive --format=tar HEAD -o tmp/tc-v14.tar`（未提交时把 `HEAD` 换成 `git stash create` 返回的 sha）；`mkdir tmp/tc-v14`；`tar -xf tmp/tc-v14.tar -C tmp/tc-v14`；`cd tmp/tc-v14` 后 `npm ci`（或把本仓 `node_modules` 以 junction 链入）；`npm run agents:generate`；`npm run rules:generate`；再跑 TC-025 的 10 条命令 | 三个命令 `exit=0`；10 条首行与 TC-025 的预期逐字相同 | 三个 exit 全 0 且 10 条首行全对，pass；任一 generate 非 0 即 fail（V-14） |
| TC-027 | 正例 | R-20、R-41、R-42 | M6 已交付；`output/` 已生成 | `npx scs search "factGate" --path scripts/rule-eval/lib/fact-check.test.mjs --json --limit 10`；再跑 `node --test scripts/rule-eval/lib/fact-check.test.mjs` | 检索 `total` ≥ 1（新断言在）；测试 `exit=0`、`fail 0` | 检索 ≥ 1 且 `fail=0`，pass；检索 0 说明 §2.5 那个「跑了不判」的洞没补，fail |
| TC-028 | 正例 | R-44 | 刚跑完一次 L4 `npm run check` | 跑 §附录 S-4 | `testsN` 为整数且 ≥ 1783 | `testsN` 非 null 且 ≥ 1783，pass；null 或 < 1783 即 fail（不许用 `# tests N` 回退）；1783 是迁移前实测基线，若 M6 新增测试条数，则要求 `> 1783` |
| TC-029 | 正例 | R-45 | Windows 本机；M6 已交付 | 跑 §附录 S-3 | `exit=0`、`fail=0`；7 条 win32 用例出现在 pass 侧，不出现在 skip 侧 | `exit=0` 且 `fail=0` 且 `skip=0`，pass；任一条 win32 用例被 SKIP 即 fail |
| TC-030 | 正例 | R-47、R-49 | M7 已交付 | 跑 §附录 S-6 | 三个文件各 0，`powershell fences = 0` | 计数 = 0，pass；>0 即 fail |
| TC-031 | 正例 | R-48 | M7 已交付 | `npx scs search "env:TEMP" --path skills/reviewing-check-usage --json --limit 5`；再 `npx scs search "check-hits.ndjson" --path skills/reviewing-check-usage --json --limit 5`；再按命中的那行从仓根实跑一次（`--out ../check-hits.ndjson`）；并做对照：先删目标文件，再把 `--out` 指到仓内 `.session/tmp/check-hits.ndjson` 跑一次 | 前者 `total` = 0；后者命中 1 行且形如 `--out ../check-hits.ndjson`；实跑 `exit=0` 且仓外 `../check-hits.ndjson` 生成；对照实验 `exit≠0` 且不生成文件 | 从仓根跑该示例 → `exit=0` 且 `../check-hits.ndjson` 生成；若把 `--out` 指到仓内则 `exit≠0` 且不生成，pass/fail 以此对照 |
| TC-032 | 正例 | R-50、R-51 | M8 已交付 | `node -e "const r=require('./data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json');const q=require('./data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json');const c=q.cases.find(x=>x.id==='C06');console.log(r.command===c.facts[0].command, r.actual, r.match, c.keySignature.signedAt, c.keySignature.signer)"` | `true 1 true 2026-11-17 user` | 五个值逐字如上，pass；`command` 不等、或 `signedAt` / `signer` 被改即 fail |
| TC-033 | 正例 | R-52 | M8 已交付 | `node scripts/common/tools/list-files.mjs data/docgen/models/rules/jsons/evidence-before-conclusion/understanding --recurse --basename-like *.bak --count`；再 `git show HEAD~1:data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json`（M8 提交后取 `HEAD~1`） | 首行 `0`；`git show` 能取回 2026-11-17 的旧命令记录 | 首行 = `0` 且 `git show` 退出码 0 且内容含旧命令，pass；`.bak` 计数 > 0 即破单一源，fail |
| TC-034 | 正例 | R-53 | M4、M5 均已提交 | `git log --oneline -3 -- data/docgen/models/rules`；逐条读提交信息 | 至少有两次提交：一次是形态迁移，一次写明「语义修正，非迁移」 | 两条提交信息各对应一批改动，pass；只有一次提交（混批）即 fail |
| TC-035 | 正例 | R-56 | 全部改动已落盘未提交 | `git diff --stat -- docs/superpowers docs/prd docs/research` | 输出为空 | 无任何行，pass；出现改动即违反「历史记录不改」，fail |

### 5.2 负例（20 条）

> 负例的判据一律是「该判据必须报错 / 必须为空 / 必须不一致」；需要注入的，先复制到 `tmp/`，只改副本。

| TC | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-036 | 负例 | R-08 | M1 已交付 | `node scripts/common/tools/list-files.mjs no-such-dir-xyz --count` | 退出码 1；stdout 空；stderr 一行原因 | 退出码 = 1 且 stdout 长度 = 0 且 stderr 行数 = 1，pass；stdout 出现任何字符即 fail（错误信息混进 stdout 会污染「输出首行」比对） |
| TC-037 | 负例 | R-09 | M1 已交付 | `node scripts/common/tools/list-files.mjs skills --json` | 不产出 JSON：要么非零退出并报未知参数，要么忽略该参且输出与 TC-001 一致 | stdout 不是可解析 JSON 且（退出码 ≠ 0 或 输出 = `16`），pass；输出 JSON 即工具退化成万能脚本，fail |
| TC-038 | 负例 | R-11 | M2 已交付 | `npx scs search "readdirSync" --path scripts/common/tools/model-query.mjs --json --limit 5`；`npx scs search "source.ts" --path scripts/common/tools/model-query.mjs --json --limit 5` | 前者 0，后者 ≥ 1 | `readdirSync` 命中 0 且 `source.ts` 命中 ≥ 1，pass；出现自写目录扫描即绕开 `MODEL_SEAT_DRIFT`，fail |
| TC-039 | 负例 | R-12 | M2 已交付 | `node scripts/common/tools/model-query.mjs --rules` | 不输出整数：非零退出或报未知参数 | stdout 不含纯数字行，pass；输出了数字说明预置了别的子命令，fail |
| TC-040 | 负例 | R-19、R-54 | M3 已交付 | `npx scs search "'sh', args: ['-c'" --path scripts --json --limit 10`；`npx scs search "process.platform" --path scripts/rule-eval/eval/rule-questions.mjs --json --limit 10` | 两条 `total` 都是 0 | 两处都是 0，pass；任一 >0 即非 Windows 仍会用 `sh` 跑 PowerShell 语法，fail |
| TC-041 | 负例 | R-13、R-17、R-22 | M3 已交付 | 跑 §附录 S-5 得到三个模式的「文件:行号」集合；再读 `fact-check.mjs` 里 `export function executeCommand` 的起止行 | 三个模式的所有命中行号都落在 `executeCommand` 定义行区间内 | 命中集合 ⊆ 定义区间，pass；任一行落在区间外即有第二份执行器，fail（V-11） |
| TC-042 | 负例 | R-22 | M3 已交付 | `npx scs search "spawnSync" --path scripts/rule-eval/eval/rule-questions.mjs --json --limit 10` | `total` = 0 | 0，pass；>0 说明该文件仍自己起进程，fail |
| TC-043 | 负例 | R-28 | M4 已交付 | 建 `tmp/tc-fact/scan-ps.mjs`（§附录 S-1）后跑 `node tmp/tc-fact/scan-ps.mjs` | `powershell-form total = 0` | 末行 = 0，pass；>0 即数据层还有 PowerShell 命令，fail（V-2） |
| TC-044 | 负例 | R-24 | M4 已交付；副本已复制 | `node -e "const fs=require('node:fs');fs.cpSync('data','tmp/tc-inject/data',{recursive:true})"`；把副本里 W8 的 `numberCommand` 改回 `Get-ChildItem -Path rules -Filter *.md -File -Recurse` 形态；把 S-1 复制为 `tmp/tc-fact/scan-ps-copy.mjs`，三项 `FILES` 前加 `tmp/tc-inject/` 前缀后跑 | 副本 `powershell-form total = 1`，且打印的是 W8 的 `numberCommand` | 副本报 1、真件报 0（TC-043），pass；副本也报 0 说明判据扫空集恒绿，fail |
| TC-045 | 负例 | R-30 | M4 / M5 各自出口各跑一次 | 跑 §附录 S-2；把输出与基线逐项做差（基线：common = W2、W6、W9、W10、W11；specific = W1、W4、W5、W7、W8、W12） | 新增项为空 | 两个数据集的新增项都为空，pass；出现基线外的新 id 即「判定变松」，fail（V-7） |
| TC-046 | 负例 | R-30 | 副本环境 | `node -e "const fs=require('node:fs');fs.cpSync('.','tmp/tc-inject2',{recursive:true,filter:(s)=>!s.includes('node_modules') && !s.includes('.git')})"`；把副本 W13 的 `anchor` 里「输出首行：16」改成「输出首行：17」；`node tmp/tc-fact/gate-bad.mjs tmp/tc-inject2` | `specific bad = ["W13"]`（迁移后基线为空，故新增项即 W13） | 新增项 = `["W13"]`，pass；新增项为空说明差集判据没有判别力，fail |
| TC-047 | 负例 | R-35、R-38 | M5 已交付；副本环境 | 同 TC-046 的方式复制整仓到 `tmp/tc-inject3`；把副本 W2 的 `claimValue` 留回 `"18"`（其余字段保持 14）；`node tmp/tc-fact/gate-bad.mjs tmp/tc-inject3` | `common bad` 含 `W2`，其 `reasons` 里出现 `claimValue` | 副本红且 reason 指名 `claimValue`，pass；副本绿说明「只改 anchor + declared 也能过」的错判成立，fail |
| TC-048 | 负例 | R-38、R-40 | 只含追踪文件的临时目录（同 TC-026 的 `tmp/tc-v14`），**不跑** 两个 generate | 在 `tmp/tc-v14` 下跑 S-2 同款逻辑 | 两个数据集 `bad` 都非空（锚指向的 `output/` 不存在，全部红） | 两数据集 bad 都非空，pass；出现 `ok=true` 说明核验没有真正依赖 `output/`，生成前置形同虚设，fail |
| TC-049 | 负例 | R-44、R-46 | 副本环境（`tmp/tc-m6/scripts` 为 `scripts/` 的整份副本） | 在副本里给一条非 win32 用例加上 `{ skip: true }`；对副本跑 S-3 同款逻辑 | 副本 skip 计数 = 基线 + 1 | 副本计数大于基线，pass；计数不变说明 S-3 数不到 skip，判据失能，fail |
| TC-050 | 负例 | R-44 | 账本为只读输入 | 用 S-4 的数据源，把一条 `testsN:null` 的 L4 end 行喂给判据（或在副本 jsonl 里构造）后跑 S-4 | 脚本 `exit=1` 并打印 `TESTSN_FAIL` | 看脚本 `exit`：`exit=1` pass；`exit=0` 说明把 null 当通过，fail（PRD:573 明令 null 判失败） |
| TC-051 | 负例 | R-39 | 副本环境 | 同 TC-046 的方式复制整仓到 `tmp/tc-inject4`；把副本 W13 的 `anchor` 里「输出首行：16」改成「输出首行：17」；`node tmp/tc-fact/gate-bad.mjs tmp/tc-inject4` | `specific bad` 含 `W13`，reason 为「命令输出不符：声明「17」，实际「16」」 | 副本红且 reason 形如上述，pass；副本绿说明首行比对没生效，fail |
| TC-052 | 负例 | R-49 | 副本环境 | 复制 `skills/agent-modeling/SKILL.md` 到 `tmp/tc-m7/`；在副本围栏块内改一个字符；`git diff --no-index tmp/tc-m7/SKILL.md skills/agent-modeling/SKILL.md` | diff 里出现块内命令行（非围栏行） | 注入后 diff 必须出现块内命令行，pass；注入后 diff 仍只剩围栏行，说明「块内逐字不动」这条比对方式抓不到误改，判 fail |
| TC-053 | 负例 | R-51 | 副本环境 | 复制 `questions.json` 到 `tmp/tc-m8/`；把副本 C06 的 `signedAt` 改成当天、`signer` 改成 `agent`；对副本跑 TC-032 的同款断言 | 判据报失败并指出签名变了 | 副本失败，pass；副本通过说明签名判据读错文件（该字段在 `questions.json`，不在 runs 文件），fail |
| TC-054 | 负例 | R-56 | 副本环境 | 用 `git show HEAD:docs/prd/20261211201849-fact-command-node-migration/index.md` 落一份到 `tmp/tc-hist/`，在其副本里把一条历史 PowerShell 命令改成 node 形态；`git diff --no-index` 与原版比对 | 出现差异 | 出现差异即证明「历史记录被改」可被 TC-035 抓住，pass；抓不到说明 TC-035 的范围不对 |
| TC-055 | 负例 | R-24、R-25 | M4 已交付；副本环境 | 复制 `data` 到 `tmp/tc-inject5`；只把 W8 的 `anchor` 改成 node 形态、`numberCommand` 保持旧形态；把 S-1 复制为 `tmp/tc-fact/scan-ps-copy5.mjs`，并把 `FILES` 前加 `tmp/tc-inject5/` 前缀后跑 | `powershell-form total = 1` | 副本报 1，pass；报 0 说明判据只读了 `anchor` 没读 `numberCommand`，fail |

### 5.3 边界（16 条）

| TC | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-056 | 边界 | R-07 | M1 已交付 | `node scripts/common/tools/list-files.mjs skills --dirs --count` 的 stdout 全文 | 只有数字与一个换行，无任何前缀 | 全文匹配 `^\d+\r?\n?$`，pass；出现 `Count = 16` 之类前缀即 fail |
| TC-057 | 边界 | R-07 | M1 已交付 | 用 TC-002 的 `node -e` + `spawnSync` 量法读 stdout 字节数（不经 shell 重定向） | `bytes=30`（29 字节文件名 + 1 个 `\n`） | `bytes=30`，pass；`bytes=31`（`\r\n`）或 62（UTF-16）说明测量被 shell 编码污染，判「测量无效」并改回 TC-002 的取法 |
| TC-058 | 边界 | R-08 | M1 已交付；建空目录 `tmp/tc-empty` | `node scripts/common/tools/list-files.mjs tmp/tc-empty --count` | 首行 `0`，退出码 0（空目录不是错误） | 退出码 = 0 且首行 = `0`，pass；退出码 1 说明把「空」与「不存在」混为一谈，fail |
| TC-059 | 边界 | R-08 | M1 已交付 | `node scripts/common/tools/list-files.mjs no-such-dir-xyz --dirs`（走 `readdirSync` 分支，不是 `walkFiles`） | 退出码 1，stdout 空 | 退出码 = 1 且 stdout 空，pass；崩溃堆栈打到 stdout 即 fail |
| TC-060 | 边界 | R-06、R-15 | M1、M3 已交付 | `node scripts/common/tools/list-files.mjs skills --basename-like "*foo bar*" --count` | 首行 `0`，退出码 0（含空格的引号内容保留为同一个参数） | 退出码 = 0 且首行 = `0`，pass；被切成两个参数并报错即 fail |
| TC-061 | 边界 | R-34 | M5 已交付；`~/.trae-cn/agents` 可读（不可读时该条判 na，不判 fail——全局链接不属本 PRD 范围） | `node scripts/common/tools/list-files.mjs output/agents --ext .md --count`；再 `node -e "const fs=require('node:fs'),os=require('node:os'),p=require('node:path');console.log(fs.readdirSync(p.join(os.homedir(),'.trae-cn','agents')).length)"` | 产品侧 `14`，全局条目 `18`（含 4 条死链） | 产品侧 = 14 且 ≠ 18，pass；若两者相等说明锚又指回了链接口径，fail（18 含 4 条死链，不是卡片数） |
| TC-062 | 边界 | R-33 | M5 已交付 | `node scripts/common/tools/list-files.mjs output/agents --count` 与 `… --ext .md --count` | 两值相等（都 14） | 两值相等，pass；不等说明 `output/agents` 混进了非 `.md` 文件，W6 与 W9 的声明值会分叉，该情形判 fail 并记观察项 O2 |
| TC-063 | 边界 | R-31 | M4 已交付 | 先数分片：`node scripts/common/tools/list-files.mjs scripts/rule-eval/eval --basename-like *rule-report-part* --count`，再按 TC-018 计时 | 先得 `23`，再得三次耗时 | 计数 = 23 且中位 ≤ 27,718，pass；计数 ≠ 23 说明分母变了，计时结论不可比，fail（V-4 要求先断言分片数） |
| TC-064 | 边界 | R-31 | 同 TC-018 | 三次 `elapsed` 排序后取第 2 个；同时试算「只跑两次取均值」 | 中位 = 第 2 个值；n=2 的均值不作为结论 | 结论取 n=3 的中位，pass；用 n=2 均值代替中位即 fail（PRD:50 明令不采用） |
| TC-065 | 边界 | R-32 | 同 TC-019 | S-4 打印的最后三条 `at` / `durMs` / `exit` 与中位，与阈值 79,049 比较；同时打印 `parent` 非空的 L4 行做对照 | 三条 `at` 递增且落在本轮；只采信 `parent === null` 的行，中位 `durMs` ≤ 79,049 | 三条 `at` 递增且落在本轮、取中位、≤ 79049，pass；取到 `parent:"impact"` 的子行、`at` 不回落在本轮或用 wall clock 即 fail |
| TC-066 | 边界 | R-46 | macOS 本机（**交用户自测**） | 按 PRD §13 第 1 条 `node --version`；第 3 条 `node --test scripts/rule-eval/lib/fact-check.test.mjs`；跑 S-3 | `node` ≥ 22；`fail=0`；`skip=7` 且 skip 的标题恰是那 7 条 win32 用例 | 三条都满足，pass；`skip` ≠ 7（多或少）即 fail（PRD:571「超出即失败」）。前置：macOS 上须先跑 `npm run agents:generate` 与 `npm run rules:generate`，否则新用例「事实为真：真实答案跑 factGate」会因 `output/` 缺失而多一条 skip，`# SKIP` 会读成 8 |
| TC-067 | 边界 | R-43、R-46 | macOS 本机（**交用户自测**） | 比对 skip 的 7 个标题与 `fact-check.test.mjs` 的 7 个 skip 行号（`:156`、`:349`、`:370`、`:391`、`:456`、`:485`、`:502`）是否一一对应 | 7 个标题与 7 个行号一一对应，无新增 skip | 一一对应，pass；出现第 8 条 skip 即说明有人把新用例写成了条件跳过，fail |
| TC-068 | 边界 | R-55 | Docker 可用 | `docker run --rm -v "D:/Seed/retro-skills:/w" -w /w node:22-slim node --test scripts/rule-eval/lib/fact-check.test.mjs` | 记录到：8 条锚红 8 / 8、测试 16 过 7 skip 0 失败（PRD §2.3 基线） | 只作**基线记录**，不作通过判据；若与基线不符须写进 §7 观察项 O4，不据此判 fail |
| TC-069 | 边界 | R-50 | M8 前（旧命令）与 M8 后（新命令）各一次；两次都先跑 `npm run agents:generate`、`npm run rules:generate` | 按 TC-013 的方式在主仓跑 `fact` 子命令（`--root` 对 `recordFact` 不生效），取 `runs/fact-c06.json` 的 `actual`；与 `questions.json` 里 C06 的 `facts[0].value` 比对；每次跑完 `git checkout -- data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json` 复原 | 两次 `actual` 都是 `1`，且都等于 `facts[0].value`，与 `command` 形态无关 | `actual` 来自实跑而非抄声明值：把 `facts[0].value` 临时改成 `2` 后重跑，`actual` 仍为 `1` 才算过（改动用 `git checkout --` 复原） | 
| TC-070 | 边界 | R-15、R-16 | M3 已交付；Windows 本机 | 用一条以 `powershell -NoProfile -Command "…"` 开头的历史形态命令，经新执行器跑一次 | 该形态不以 `动词-名词` 开头，`isPowerShellForm` 判为非 PowerShell 形态，走 `shell: true` 分支；Windows 上 exit=0 且首行非空 | Windows 上 exit=0 且首行非空，pass；非 Windows 上出现 `sh: powershell: not found`（exit 127）只记观察项，不判 fail（这正是 M4 把 W7 改掉的原因） |
| TC-071 | 边界 | R-23、R-39 | M4 出口 | 对 10 条命令逐条记录「退出码 + 首行」，与 PRD §7.2 的声明值列表对比 | 声明值 `0` 的那条（W11）首行就是 `0`；声明值 `14` / `16` / `1` 的各条在 M4 阶段允许红（目录不存在 → exit 1） | M4 阶段：`skills` 那条必须绿（首行 16），其余 9 条允许红，pass；M4 阶段出现 10 条全绿说明 M5 混进来了，fail |

---

## 6 附录：用例脚本（执行方在 `tmp/` 下自建，不落库）

> 依据 PRD:572「取数方式：临时脚本调 `factGate(REPO, cases, answers)`，只读两数据集的 `bad` id，脚本不落库」。`tmp/` 被 `.gitignore:29` 覆盖。

### S-1 `tmp/tc-fact/scan-ps.mjs`（V-2 取数唯一源；字段名口径也以此为准）

```js
// 数据层 PowerShell 形态条数；PS 正则抄自 scripts/rule-eval/lib/fact-check.mjs:26
import { readFileSync } from 'node:fs'

const PS = /\b(?:Get|Set|Test|Where|Select|Measure|ForEach|New|Remove|Copy|Move|Sort|Group)-[A-Za-z]+/
const FILES = [
  'data/docgen/models/rules/evals/common/answers.json',
  'data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json',
  'data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json',
]
const slots = (o) => [o.anchor, o.numberCommand, o.fact?.command].filter((x) => typeof x === 'string')

let total = 0
for (const f of FILES) {
  const j = JSON.parse(readFileSync(f, 'utf8'))
  for (const it of j.answers ?? []) {
    for (const s of slots(it)) if (PS.test(s)) { total += 1; console.log(`PS ${f} ${it.id}: ${s.slice(0, 50)}`) }
  }
  for (const c of j.cases ?? []) {
    for (const fact of c.facts ?? []) {
      if (typeof fact.command === 'string' && PS.test(fact.command)) { total += 1; console.log(`PS ${f} ${c.id}: ${fact.command.slice(0, 50)}`) }
    }
  }
}
console.log(`powershell-form total = ${total}`)
```

### S-2 `tmp/tc-fact/gate-bad.mjs`（V-7 与 V-13）

```js
// 两数据集 bad id 序列；数据集靠 loadInputs 打的 scope 区分（rule-report.mjs:68）
import { locateConfig, loadInputs, factGate } from '../../scripts/rule-eval/eval/rule-report.mjs'

const root = process.argv[2] ? process.argv[2] : process.cwd()
const cfg = locateConfig(root, 'evidence-before-conclusion')
const { cases, answers } = loadInputs(cfg)
const r = factGate(root, cases, answers)
const scopeOf = new Map(cases.map((c) => [c.id, c.scope]))
for (const s of ['common', 'specific']) {
  const ids = r.bad.filter((b) => scopeOf.get(b.id) === s).map((b) => b.id).sort()
  console.log(`${s} bad = ${JSON.stringify(ids)}`)
}
console.log(`ok=${r.ok} total=${r.total} bad=${r.bad.length}`)
for (const b of r.bad) console.log(`${b.id}: ${b.reasons.join(' / ')}`)
```

### S-3 `tmp/tc-fact/test-tap.mjs`（V-6 与 V-15 的 skip / fail 计数）

```js
// fact-check.test.mjs 的 fail / skip 计数与 skip 标题
import { spawnSync } from 'node:child_process'

const target = process.argv[2] ?? 'scripts/rule-eval/lib/fact-check.test.mjs'
const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', target], { encoding: 'utf8' })
const lines = String(r.stdout ?? '').split(/\r?\n/)
const skip = lines.filter((l) => l.includes('# SKIP'))
const notOk = lines.filter((l) => /\bnot ok\b/.test(l))
console.log(`exit=${r.status}`)
console.log(`fail=${notOk.length} skip=${skip.length}`)
for (const l of skip) console.log(`  skip: ${l.replace(/^ok \d+ - /, '').replace(/ # SKIP.*$/, '')}`)
```

### S-4 `tmp/tc-fact/ledger.mjs`（V-5 与 V-8 的取数）

```js
// 账本最后三条 tier=L4、parent 为空的 end 行；打印 at/durMs/exit 与中位，并做 testsN 闸门（PRD:569 的取行口径）
import { readdirSync, readFileSync } from 'node:fs'

const dir = '.session/log/check'
const rows = readdirSync(dir)
  .filter((f) => /^runs-.*\.jsonl$/.test(f))
  .sort()
  .flatMap((f) => readFileSync(`${dir}/${f}`, 'utf8').split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l)))
const ends = rows.filter((r) => r.kind === 'end' && r.tier === 'L4' && r.parent === null)
const last3 = ends.slice(-3)
if (last3.length < 3) throw new Error('账本里 tier=L4、parent 为空的 end 行不足 3 条，不够取中位')
for (const r of last3) console.log(JSON.stringify({ at: r.at, durMs: r.durMs, exit: r.exit, testsN: r.testsN }))
const durs = last3.map((r) => r.durMs).sort((a, b) => a - b)
console.log(`median durMs = ${durs[1]}`)
const last = ends.at(-1)
if (!Number.isInteger(last.testsN) || last.testsN < 1783) { console.error('TESTSN_FAIL'); process.exitCode = 1 }
```

### S-5 `tmp/tc-fact/exec-hit.mjs`（V-11 的三次检索）

```js
// 三处执行器写法的「文件:行号」集合
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const PATTERNS = [
  ["spawnSync('powershell'", /spawnSync\('powershell'/],
  ['NoProfile+Command', /'-NoProfile',\s*'-Command'/],
  ["sh -c", /'sh',\s*args:\s*\['-c'/],
]
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : (e.name.endsWith('.mjs') ? [join(d, e.name)] : [])))
for (const f of walk('scripts')) {
  readFileSync(f, 'utf8').split(/\r?\n/).forEach((l, i) => {
    for (const [name, re] of PATTERNS) if (re.test(l)) console.log(`${name} ${f.replace(/\\/g, '/')}:${i + 1}`)
  })
}
```

### S-6 `tmp/tc-fact/fences.mjs`（V-12 的围栏计数）

```js
// 三处围栏的 powershell 语言标签计数
import { readFileSync } from 'node:fs'

const FILES = ['skills/agent-modeling/SKILL.md', 'skills/reviewing-check-usage/SKILL.md', 'docs/guide/checks/README.md']
let total = 0
for (const f of FILES) {
  const n = (readFileSync(f, 'utf8').match(/^```powershell\s*$/gm) ?? []).length
  total += n
  console.log(`${f}: ${n}`)
}
console.log(`powershell fences = ${total}`)
```

---

## 7 覆盖账、观察项与自查

### 7.1 覆盖账

| 项 | 值 |
|---|---|
| R 条数 | 56（R-01…R-56） |
| V 覆盖条数 | 15（V-1、V-2、V-3、V-4、V-5、V-6、V-15、V-7、V-8、V-9、V-10、V-11、V-12、V-13、V-14） |
| TC 条数 | 71（TC-001…TC-071，编号连续无缺号） |
| 正例 | 35（TC-001…TC-035） |
| 负例 | 20（TC-036…TC-055） |
| 边界 | 16（TC-056…TC-071） |
| 负例 + 边界 | 36 ≥ 正例 35（满足「不少于正例」） |
| R 覆盖完整性 | 56 个 R 均被至少一条 TC 的「覆盖」列点名（R-01…R-56 逐个可在 §5 检索到） |
| V 覆盖完整性 | 15 个 V 均折到 ≥ 1 个已存在的 R，无空行、无指向不存在 R 的引用 |

### 7.2 观察项（不构成问题项，交施工方与审核方记名）

| 编号 | 观察点 | 来源 |
|---|---|---|
| O1 | W9 的命令是「数目录下**全部**文件」，W6 是「只数 `.md`」。当前 `output/agents` 只有 14 个 `.md`，两者同值 14；将来若混入非 `.md` 文件，两条声明值会分叉。TC-062 已把这一分叉设成 fail 条件 | PRD:360–361 的两条新命令 |
| O2 | `output/agents` 若被写入目录（如子目录），`--ext .md --count` 非递归会漏掉它们，而 `--recurse` 那条会多算；W2（递归）与 W6（非递归）届时不同值 | PRD:359–360 |
| O3 | `--basename-like *foo-rule*` 在 PowerShell 终端里手敲时不做通配展开（无匹配文件），在 `cmd.exe` 里同样原样传递；但若有人用带通配展开能力的 shell 执行，参数会被提前展开。用例只在执行器（不经 shell）路径下验，手敲验证须加引号 | PRD:362、PRD:315 |
| O4 | Linux 容器结果只作基线记录（PRD:109），TC-068 不设通过判据；若实测与「8 条锚红 8 / 8、16 过 7 skip」不符，须写在这里并说明差异，不得据此判 fail | PRD §2.3 |
| O5 | V-6 的 `pass` 基线 PRD 给「现 112 条 test 声明」，本席无法在不开命令的前提下复核该数；TC-029 只断言 `exit=0` 与 `fail=0`，`pass` 数按 S-3 实跑重取并回填 | PRD:570 |
| O6 | `questions.json` 题面里 C06 仍内嵌旧命令（PRD:523 明令不改题面），因此全文检索旧命令串仍会命中题面；TC-043 只扫 `anchor`、`numberCommand`、`fact.command` 三个字段，不扫题面 | PRD:523、PRD:567 |

### 7.3 本席自查（10 项，逐条给原文摘句与判定）

| # | 条目 | 原文摘句 | 判定 |
|---|---|---|---|
| 1 | SDET 席卡：输入空间核对 | §1 声明了本轮唯一写入文件与「未写入」清单；§2 给出 30 条读数的输入面 | hit |
| 2 | SDET 席卡：状态与转移核对 | §3 的 R-53 与「M4 出口 / M5 之前」的前置条件标出了状态切换点（TC-017、TC-045 各出口各跑一次） | hit |
| 3 | SDET 席卡：失败面核对 | §5.2 的 20 条负例逐一给出「必须报错」的判据，含目录不存在、引号切分、`numberCommand` 漏改、`output/` 未生成、`claimValue` 未同步、红集合扩大、skip 超出、声明值不符 | hit |
| 4 | SDET 席卡：判据来源核对 | 每条 R 的「依据」列只锚 PRD 节号、不锚行号；§2 每条事实给 path:line + 原文子串（如 `output/agents/senior-sdet.md:7` 原文 `# 角色卡：senior-sdet`） | hit |
| 5 | SDET 席卡：确定性核对 | 性能阈值写成固定数（27,718 / 79,049）并写明来源（同机中位 × 1.10、连跑 3 次取中位）；计数类断言给确切数字（16 / 14 / 1 / 0 / 23 / 7） | hit |
| 6 | SDET 席卡：回归资产核对 | 迁移前基线红集合（common 5 条、specific 6 条）写进 R-30 与 TC-045，可逐项做差 | hit |
| 7 | SDET 席卡：判别力核对 | TC-044、TC-046、TC-047、TC-049、TC-051、TC-053、TC-055 为注入负例，要求副本红、真件绿 | hit |
| 8 | SDET 席卡：盲点雷达核对 | §7.2 的 O1–O6 列出用例覆盖不到的 6 个盲点（非 md 文件、子目录、通配展开、Linux 记录、pass 基线、题面残留） | hit |
| 9 | SDET 席卡：覆盖账核对 | §7.1 给出 R / V / TC / 正例 / 负例 / 边界六项计数与两条完整性结论 | hit |
| 10 | SDET 席卡：出题分支覆盖核对 | §4 的 15 个 V 全部折成 R，无空行；V-3 同时折到「部分」与「全量」两个 R（R-29 / R-39），覆盖两个分支 | hit |

> 口径：依据列只锚节号，不锚行号，避免漂移。

### 7.4 问题项声明

- **正文问题项：全过、无问题。** 本席未发现 PRD 自相矛盾、不可判或指不到对象的条款；§7.2 的 O1–O6 是施工关注点与用例边界，不构成问题项。
- **附录问题项：全过、无问题。** §6 的六个脚本只用 Node 内置模块与仓内已确认的真实导出（`locateConfig`、`loadInputs`、`factGate` 均出自 `scripts/rule-eval/eval/rule-report.mjs`），未引用不存在的脚本或字段。
