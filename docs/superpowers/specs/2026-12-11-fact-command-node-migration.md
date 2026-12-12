# 事实核验命令从 PowerShell 迁到 Node — 技术设计

> **设计档**：全量｜**N**：3（全量 3 / 标准 2 / 轻量 1，设计档与 N 必须对应）
> **来源 PRD**：`docs/prd/20261211201849-fact-command-node-migration/index.md`
> **来源研究稿**：无
> **Testcase**：`docs/superpowers/specs/2026-12-11-fact-command-node-migration-testcase.md`（与 spec 同目录；命名按 `references/binding-check.md` 第 1 条）
> **状态**：草案｜**创建**：2026-12-11
> **退回重做记录**：无
> **交付签名**：spec｜<申报人>｜正文基线 <commit 短 sha>｜证据 <命令> 末行 `<末行原文>`（交付时回填；口径见本技能 SKILL.md 的验证节）

## 1 结论与范围（结论先行）

把 10 条会被自动执行的事实核验命令从 PowerShell 写法换成 `node` 写法，把三处执行器合并成一份 `executeCommand`，再把锚从仓根旧布局校准到产品目录 `output/agents` / `output/rules`：新增两个单一职责工具 `scripts/common/tools/list-files.mjs`（列文件 / 计数 / 按扩展名或基名过滤）与 `scripts/common/tools/model-query.mjs`（只取 `listSeats()` 的席位计数），改 `fact-check.mjs` 与 `rule-questions.mjs` 两个执行器，改三个数据文件的命令段与声明值，补测试夹具与「事实为真」断言，改三处围栏语言标签，重跑时点记录 `runs/fact-c06.json`；**不做**：不动 check 的整体性能策略，不删任何用例，不改 `outputMatches` / `outputHasNumber` / `factGate` 的通过条件，不支持「用户自行装 pwsh」，不清理 `~/.trae-cn/agents` 的 4 条死链，不改 `docs/superpowers` / `docs/prd` / `docs/research` 的历史命令记录（847 处），也不动 `questions.json` 里 65 处 `rules/evidence-before-conclusion.md:行号` 引用锚。

形态迁移（M1–M4）与锚校准（M5）是两批改动，各自可回滚：M4 刻意让 9 条命令保持红，M5 才转绿。

| 项 | 内容 |
|---|---|
| 成本 | 新增 2 文件 + 改 11 文件（Task 0 另登记 `current.json` 1 处）+ 71 TC（其中手工命令约 20 条）+ 约 10 分钟机时 |
| 收益 | PowerShell 形态 9 → 0；`list-files` 服务 9 条命令；`model-query` 服务 1 条并防 `SEAT_ORDER` 校验被绕过 |

## 2 R → testcase 承接表

<!-- 每条需求 R 都必须有落点；落不到 testcase 的 R = 没有验收 -->
<!-- 门 2 不要求本表加 V 列：需求点 → R 的映射只登记在 testcase 的 V 覆盖表（判据见 references/prd-point-binding.md） -->

| R 编号 | 需求一句话 | 承接的 testcase 用例 | 技术落点 |
|---|---|---|---|
| R-01 | 新增 `list-files.mjs`，七类参数语义与 PRD §4.2 表逐条对应 | TC-001 | `scripts/common/tools/list-files.mjs` |
| R-02 | 遍历复用 `scan.mjs` 的 `walkFiles`，工具内不新写递归 | TC-007 | `scripts/common/tools/list-files.mjs`、`scripts/common/lib/scan.mjs` |
| R-03 | `--recurse` 映射 `maxDepth: Infinity`，默认 `maxDepth: 0`，递归与否逐条对应 | TC-003 | `scripts/common/tools/list-files.mjs` |
| R-04 | `--ext` 收成正则 `include`；`--name` 输出相对给定目录的 POSIX 路径 | TC-002, TC-009 | `scripts/common/tools/list-files.mjs` |
| R-05 | `--dirs` 走 `readdirSync` + `isDirectory()`，非递归，与 `Get-ChildItem -Directory` 同义 | TC-001, TC-004 | `scripts/common/tools/list-files.mjs` |
| R-06 | `--basename-like` 在工具内对 basename 做通配匹配 | TC-005, TC-060 | `scripts/common/tools/list-files.mjs` |
| R-07 | 输出显式排序；`--count` 只输出一个整数；`--name` 一行一个且末尾无空行 | TC-002, TC-006, TC-056, TC-057 | `scripts/common/tools/list-files.mjs` |
| R-08 | 目录不存在时 exit 1、只在 stderr 写一行、stdout 保持空 | TC-036, TC-058, TC-059 | `scripts/common/tools/list-files.mjs` |
| R-09 | `list-files` 不得长成万能脚本，不加 `--json`、`--field` | TC-037 | `scripts/common/tools/list-files.mjs` |
| R-10 | 新增 `model-query.mjs`，`--seats --count` 输出与旧 `node -e` 逐字一致 | TC-008 | `scripts/common/tools/model-query.mjs` |
| R-11 | `model-query` 复用 `listSeats()`，不另写 glob 绕开席位漂移校验 | TC-008, TC-038 | `scripts/common/tools/model-query.mjs`、`src/docgen/models/agents/source.ts` |
| R-12 | `model-query` 不预置其它子命令 | TC-039 | `scripts/common/tools/model-query.mjs` |
| R-13 | 三处执行器合并成一份 `executeCommand(command, { root, timeout, session, maxBuffer })` | TC-010, TC-041 | `scripts/rule-eval/lib/fact-check.mjs` |
| R-14 | `node ` 开头命令直接 `spawnSync(process.execPath, argv, { cwd: root })`，不经 shell | TC-011 | `scripts/rule-eval/lib/fact-check.mjs` |
| R-15 | argv 按空白切分，成对引号内保留为同一参数并去引号，不支持转义 | TC-011, TC-060, TC-070 | `scripts/rule-eval/lib/fact-check.mjs` |
| R-16 | PowerShell 形态保留 `powershell -NoProfile -Command` 兜底分支 | TC-012, TC-070 | `scripts/rule-eval/lib/fact-check.mjs` |
| R-17 | `session: true` 走同一函数、由入参区分，不再另写一处 `spawn` | TC-041 | `scripts/rule-eval/lib/fact-check.mjs` |
| R-18 | `stdout` 与 `stderr` 分开返回，供批量会话切标记与回退判定 | TC-010 | `scripts/rule-eval/lib/fact-check.mjs` |
| R-19 | `rule-questions.mjs` 删掉 `process.platform` 分支，改调同一函数 | TC-013, TC-040 | `scripts/rule-eval/eval/rule-questions.mjs` |
| R-20 | `runCommandsBatch` 形态判据不动，会话启动改调 `executeCommand(script, { session: true })` | TC-027 | `scripts/rule-eval/lib/fact-check.mjs` |
| R-21 | `PS_CMD` 正则不改 | TC-012 | `scripts/rule-eval/lib/fact-check.mjs` |
| R-22 | 检索命中的执行器写法行号全部落在 `executeCommand` 定义区间内 | TC-041, TC-042 | `scripts/rule-eval/lib/fact-check.mjs`、`scripts/rule-eval/eval/rule-questions.mjs` |
| R-23 | 10 条被执行命令逐条换成 `node` 形态 | TC-014, TC-071 | `data/docgen/models/rules/evals/common/answers.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json` |
| R-24 | W8 的 `anchor` 与 `numberCommand` 两条都改 | TC-015, TC-044, TC-055 | `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` |
| R-25 | 一律按实名 `numberCommand` 读写，全文不出现 `numbersCommand` | TC-016, TC-055 | `data/docgen/models/rules/evals/common/answers.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` |
| R-26 | M4 不动 `declared` / `conclusion` / `claimValue` / `numberValue` | TC-017 | `data/docgen/models/rules/evals/common/answers.json` |
| R-27 | 每条新命令本地实跑，退出码为 0 或 1，无参数解析错误 | TC-014 | `scripts/common/tools/list-files.mjs`、`scripts/common/tools/model-query.mjs` |
| R-28 | 三个文件的命令段里 PowerShell 形态条数 = 0 | TC-043 | `data/docgen/models/rules/evals/common/answers.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json` |
| R-29 | M4 出口只 `skills` 计数一条首行 = `16`，其余 9 条按红名单保持红 | TC-001 | `scripts/common/tools/list-files.mjs`、`data/docgen/models/rules/evals/common/answers.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`（W13 属 specific 数据集） |
| R-30 | `factGate` 红集合逐项做差，新增项为空 | TC-045, TC-046 | `scripts/rule-eval/eval/rule-report.mjs` |
| R-31 | 23 个分片 ≤ 27,718 ms，连跑 3 次取中位，失败面先断言分片数 | TC-018, TC-063, TC-064 | `scripts/rule-eval/eval/rule-report-part*.test.mjs`、`.session/log/check/runs-*.jsonl` |
| R-32 | 全量 ≤ 79,049 ms 且 `exit=0`，只采信 `tier=L4`、`parent` 为空的 end 行 | TC-019, TC-065 | `.session/log/check/runs-*.jsonl` |
| R-33 | 锚只改目录段 `agents` → `output/agents`、`rules` → `output/rules`，`skills` 不变 | TC-020, TC-062 | `data/docgen/models/rules/evals/common/answers.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` |
| R-34 | 声明值 18 → 14（W2/W6/W9/W5），W8 的 `claimValue` / `numberValue` 不随 18 变 | TC-021, TC-061 | `data/docgen/models/rules/evals/common/answers.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` |
| R-35 | W2/W6/W9/W5 同批改五个字段：`anchor`、`declared`、`conclusion`、`claimValue`、`numberValue` | TC-021, TC-047 | `data/docgen/models/rules/evals/common/answers.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` |
| R-36 | `questions.json` 的 `facts[0].command` 改 `output/rules` 形态，不改 `keySignature` | TC-022 | `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json` |
| R-37 | `fullFixture()` 补复制 `output/agents` | TC-023 | `scripts/rule-eval/eval/rule-report-support.mjs` |
| R-38 | 生成 `output/` 后两个数据集 `ok === true`、`bad` 为空 | TC-024, TC-047, TC-048 | `scripts/rule-eval/eval/rule-report.mjs`、`scripts/rule-eval/eval/rule-report-support.mjs` |
| R-39 | 10 条命令首行 = `declared` / `fact.value`，不等即失败，不许改声明值迁就 | TC-025, TC-051, TC-071 | `data/docgen/models/rules/evals/common/answers.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` |
| R-40 | 只含追踪文件的临时目录里两个 generate 与 10 条命令都 `exit=0` | TC-026, TC-048 | `package.json`、`scripts/common/tools/list-files.mjs` |
| R-41 | 按「只读 PowerShell 批量」语义写的用例改成按形态分类断言 | TC-027 | `scripts/rule-eval/lib/fact-check.test.mjs` |
| R-42 | 新增直接调 `factGate(REPO, cases, answers)` 并断言 `ok === true` 的用例，前置缺失时 skip | TC-027 | `scripts/rule-eval/lib/fact-check.test.mjs` |
| R-43 | 7 条 `win32` 用例不改写，保留 skip | TC-067 | `scripts/rule-eval/lib/fact-check.test.mjs` |
| R-44 | 不删用例，用例数只增不减；账本 `testsN` ≥ 1783 且不为 null | TC-028, TC-049, TC-050 | `scripts/rule-eval/lib/fact-check.test.mjs`、`.session/log/check/runs-*.jsonl` |
| R-45 | Windows 跑 `node --test "scripts/rule-eval/lib/*.test.mjs"` 时 7 条 win32 用例必须执行 | TC-029 | `scripts/rule-eval/lib/fact-check.test.mjs` |
| R-46 | macOS 跑同一命令 `exit=0`、skip 恰为 7 条，结果回填 PRD §13 | TC-049, TC-066, TC-067 | `scripts/rule-eval/lib/fact-check.test.mjs`、`docs/prd/20261211201849-fact-command-node-migration/index.md` |
| R-47 | 三处围栏标签 `powershell` → `text`，块内命令逐字保留 | TC-030 | `skills/agent-modeling/SKILL.md`、`skills/reviewing-check-usage/SKILL.md`、`docs/guide/checks/README.md` |
| R-48 | `reviewing-check-usage` 的 `$env:TEMP` 落点换成仓外可移植路径 `--out ../check-hits.ndjson`（从仓根执行） | TC-031 | `skills/reviewing-check-usage/SKILL.md` |
| R-49 | 三个文件里 `powershell` 围栏命中 0，`git diff` 只出现围栏行与路径行 | TC-030, TC-052 | `skills/agent-modeling/SKILL.md`、`skills/reviewing-check-usage/SKILL.md`、`docs/guide/checks/README.md` |
| R-50 | `runs/fact-c06.json` 的 `command`、`actual`、`match` 与当前命令一致 | TC-032, TC-069 | `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json` |
| R-51 | C06 的 `keySignature.signedAt` 仍 `2026-11-17`、`signer` 仍 `user` | TC-032, TC-053 | `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json` |
| R-52 | 不落 `.bak`，原始记录用 `git show HEAD:<path>` 取回，题面不改 | TC-033 | `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json` |
| R-53 | M4 与 M5 分两次提交，语义修正那条写明「语义修正，非迁移」 | TC-034 | `data/docgen/models/rules/evals/common/answers.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` |
| R-54 | 不以装 pwsh 为前提，非 Windows 不用 `sh` 跑 PowerShell 语法 | TC-040 | `scripts/rule-eval/eval/rule-questions.mjs` |
| R-55 | Windows 机判、macOS 由用户自测、Linux 只作基线记录 | TC-068 | `scripts/rule-eval/lib/fact-check.test.mjs`、`docs/prd/20261211201849-fact-command-node-migration/index.md` |
| R-56 | 历史记录（`docs/superpowers` 727 + `docs/prd` 95 + `docs/research` 25）一律不改 | TC-035, TC-054 | `docs/superpowers/**`、`docs/prd/**`、`docs/research/**` |

## 2.1 S 条款表（TC → 条款 → 落点）

<!--
这张表是「全覆盖」的唯一凭据；核对靠逐条对表，不靠通读印象。
门 1 判据见 `references/tiers.md`；本模板只保留表结构。
补充：条款列必须写实（不许留空，否则一行空条款能吞掉全部 TC）；单行挂 TC 不超过 3 条；落点须指向本任务交付物，不得指向 specs 目录自身或无关文件。
只有 R 承接表 = 假覆盖：R 有落点，但用例里的具体约束没进 spec。
-->

| S 编号 | 条款（施工要求，一条一句） | TC | 落点 |
|---|---|---|---|
| S-1 | `list-files.mjs` 支持 `<dir>`、`--ext <ext>`、`--recurse`、`--dirs`、`--count`、`--name`、`--basename-like <pattern>` 七个参数，且 `--count` 只输出整数、`--dirs` 只列目录不列文件 | TC-001, TC-004, TC-056 | 落点: `scripts/common/tools/list-files.mjs`（待建） |
| S-2 | `--ext .md` 收成 `include: /\.md$/`；`output/agents --count` 与 `output/agents --ext .md --count` 同值（当前都 14） | TC-009, TC-062 | 落点: `scripts/common/tools/list-files.mjs`（待建） |
| S-3 | `--recurse` 映射 `maxDepth: Infinity`、缺省 `maxDepth: 0`，同一目录的递归计数必须大于非递归计数 | TC-003 | 落点: `scripts/common/tools/list-files.mjs`（待建） |
| S-4 | `--name` 输出相对 `<dir>` 的 POSIX 路径，一行一个，stdout 末尾只有一个换行 | TC-002, TC-057 | 落点: `scripts/common/tools/list-files.mjs`（待建） |
| S-5 | 输出显式排序：路径升序、大小写不敏感，不依赖 `readdirSync` 的返回顺序 | TC-006 | 落点: `scripts/common/tools/list-files.mjs`（待建） |
| S-6 | `--basename-like` 在工具内把 pattern 转成通配匹配 basename，含空格的引号内容保留为同一参数 | TC-005, TC-060 | 落点: `scripts/common/tools/list-files.mjs`（待建） |
| S-7 | 遍历复用 `scripts/common/lib/scan.mjs` 的 `walkFiles`，工具内不出现自写递归 | TC-007 | 落点: `scripts/common/tools/list-files.mjs`（待建） |
| S-8 | 目录不存在时 exit 1、stderr 一行原因、stdout 为空；空目录 exit 0 且首行 `0`；`--dirs` 分支同样不得把堆栈打到 stdout | TC-036, TC-058, TC-059 | 落点: `scripts/common/tools/list-files.mjs`（待建） |
| S-9 | 不加 `--json`、`--field` 之类无关参数，传入 `--json` 只报未知参数、不产出 JSON | TC-037 | 落点: `scripts/common/tools/list-files.mjs`（待建） |
| S-10 | `model-query.mjs --seats --count` 只输出一个整数，与旧 `node -e …listSeats().length` 逐字相同（当前都是 14） | TC-008 | 落点: `scripts/common/tools/model-query.mjs`（待建） |
| S-11 | `model-query` 直接 `import()` 复用 `source.ts` 的 `listSeats()`，文件里不出现 `readdirSync`，也不预置 `--rules` / `--skills` 等子命令 | TC-038, TC-039 | 落点: `scripts/common/tools/model-query.mjs`（待建） |
| S-12 | 执行器只剩一份 `executeCommand(command, { root, timeout, session, maxBuffer }) -> { ok, status, first, stdout, stderr }`，`stdout` 与 `stderr` 分开返回 | TC-010 | 落点: `scripts/rule-eval/lib/fact-check.mjs`（已存在） |
| S-13 | `node ` 开头的命令直接 `spawnSync(process.execPath, argv, { cwd: root })` 不经 shell；argv 按空白切分、成对引号内保留为同一参数 | TC-011 | 落点: `scripts/rule-eval/lib/fact-check.mjs`（已存在） |
| S-14 | PowerShell 形态保留 `powershell -NoProfile -Command` 兜底分支、`PS_CMD` 正则不改；`powershell`/`pwsh` 开头的历史形态按 §3.3 走 `shell: true`，Windows 上 exit=0，非 Windows 记已知红、不判失败；兜底分支只服务 `PS_CMD` 命中且不以 powershell/pwsh 开头的形态 | TC-012, TC-070 | 落点: `scripts/rule-eval/lib/fact-check.mjs`（已存在） |
| S-15 | `rule-questions.mjs` 删掉 `process.platform` 分支改调同一函数，文件内 `'sh', args: ['-c'` 与 `process.platform` 命中都是 0 | TC-013, TC-040 | 落点: `scripts/rule-eval/eval/rule-questions.mjs`（已存在） |
| S-16 | 三类执行器写法的命中行号集合全部落在 `executeCommand` 定义区间内，`rule-questions.mjs` 内 `spawnSync` 命中 0，`session: true` 由同一函数的入参区分 | TC-041, TC-042 | 落点: `scripts/rule-eval/lib/fact-check.mjs`（已存在）、`scripts/rule-eval/eval/rule-questions.mjs`（已存在） |
| S-17 | 10 条命令按 PRD §7.2 表逐条换成 `node` 形态，逐条实跑退出码 ∈ {0, 1}、无参数解析错误 | TC-014 | 落点: `data/docgen/models/rules/evals/common/answers.json`（已存在）、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`（已存在） |
| S-18 | W8 的 `anchor` 与 `numberCommand` 两条都换成 `node` 形态，只改 `anchor` 时扫描器仍报 1 条 | TC-015, TC-055 | 落点: `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`（已存在） |
| S-19 | 扫描与改写一律按实名 `numberCommand` 读：`numberCommand` 命中 7、全文 `numbersCommand` 命中 0 | TC-016 | 落点: `data/docgen/models/rules/evals/common/answers.json`（已存在）、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`（已存在） |
| S-20 | 数据层 PowerShell 形态条数为 0（扫描 `anchor`、`numberCommand`、`fact.command` 三个字段，不扫题面），副本只改 `anchor` 时报 1 以证判据有判别力 | TC-043, TC-044 | 落点: `data/docgen/models/rules/evals/common/answers.json`（已存在）、`data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json`（已存在） |
| S-21 | M4 出口不动 `declared` / `conclusion` / `claimValue` / `numberValue`，W2/W6/W9 的声明值仍是 `18` | TC-017 | 落点: `data/docgen/models/rules/evals/common/answers.json`（已存在） |
| S-22 | M4 出口只有 `skills` 那条绿（首行 `16`），其余 9 条按红名单保持红，出现 10 条全绿即说明 M5 混批 | TC-071 | 落点: `data/docgen/models/rules/evals/common/answers.json`（已存在）、`scripts/common/tools/list-files.mjs`（待建） |
| S-23 | M5 只改锚的目录段 `agents` → `output/agents`、`rules` → `output/rules`，`skills` 那条锚不变 | TC-020 | 落点: `data/docgen/models/rules/evals/common/answers.json`（已存在）、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`（已存在） |
| S-24 | W2/W6/W9/W5 同批改五个字段到 `14`：`anchor`、`declared`、`conclusion`、`claimValue`、`numberValue`；产品侧计 14、与全局链接 18 是两个口径；另：W10、W12 的 path 锚 `rules/…:行号` → `output/rules/…:行号`，行号不变；W1 的 `package.json:5` → `:6`；W4 的 `anchorQuote` 收成单行 `"rules": [`（锚仍 `rules.json:2`）；W5 的 `claimSubject` 由 `agents` 改 `model-query`（新命令里没有 `agents`，`anchorHay` 检查会红）——四条都是引文/字段过期，不是布局问题，但 `bad` 转空需要一起校准 | TC-021, TC-061 | 落点: `data/docgen/models/rules/evals/common/answers.json`（已存在）、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`（已存在） |
| S-25 | `claimValue` 未同步回 `"14"` 时，`claimMatches` 必须判该用例红且 reason 指名 `claimValue` | TC-047 | 落点: `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`（已存在） |
| S-26 | `questions.json` 的 `facts[0].command` 改成 `output/rules` 形态的 node 命令，`keySignature` 不动 | TC-022 | 落点: `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json`（已存在） |
| S-27 | `fullFixture()` 在复制 `output/rules` 之外补复制 `output/agents`，测试临时目录里要有产品目录 | TC-023 | 落点: `scripts/rule-eval/eval/rule-report-support.mjs`（已存在） |
| S-28 | 生成 `output/` 后两个数据集 `ok === true`、`bad` 为空；只含追踪文件的临时目录里不跑 generate 时两数据集 `bad` 都非空 | TC-024, TC-048 | 落点: `scripts/rule-eval/eval/rule-report.mjs`（已存在） |
| S-29 | 10 条命令首行逐字等于 `declared` / `fact.value`；副本把 `declared` 改成 `17` 时必须判红并给出「声明 / 实际」对比，不许改声明值迁就 | TC-025, TC-051 | 落点: `data/docgen/models/rules/evals/common/answers.json`（已存在）、`scripts/rule-eval/lib/fact-check.mjs`（已存在） |
| S-30 | 只含 git 追踪文件的目录里依次跑 `npm run agents:generate`、`npm run rules:generate` 与 10 条命令，三步都 `exit=0` | TC-026 | 落点: `package.json`（已存在）、`scripts/common/tools/list-files.mjs`（待建） |
| S-31 | 迁移前后各跑一次 `factGate`，`bad.map(b => b.id).sort()` 逐项做差新增项为空；注入一个错误声明值时差集必须抓到该 id | TC-045, TC-046 | 落点: `scripts/rule-eval/eval/rule-report.mjs`（已存在） |
| S-32 | 先断言分片数 = 23，再按默认并发连跑 3 次取中位 ≤ 27,718 ms；n=2 的均值不作结论 | TC-018, TC-063, TC-064 | 落点: `scripts/rule-eval/eval/rule-report-part*.test.mjs`（已存在） |
| S-33 | 全量取 `tier=L4`、`parent` 为空的 end 行，`durMs` 中位 ≤ 79,049 ms 且三次 `exit=0`，不用 wall clock 也不取子行 | TC-019, TC-065 | 落点: `.session/log/check/runs-*.jsonl`（已存在，只读） |
| S-34 | 账本 `testsN` 为整数且 ≥ 1783，读到 `null` 或缺失一律判失败，不许回退成 `# tests N` | TC-028, TC-050 | 落点: `.session/log/check/runs-*.jsonl`（已存在，只读） |
| S-35 | `fact-check.test.mjs` 新增一条直接调 `factGate(REPO, cases, answers)` 并断言 `ok === true` 的用例，`output/` 缺失时 `t.skip` 而非造红 | TC-027 | 落点: `scripts/rule-eval/lib/fact-check.test.mjs`（已存在） |
| S-36 | 按「只读 PowerShell 批量」语义写的用例改成按形态分类断言；7 条 `win32` 用例保留 skip 不改写；Windows 上 skip=0、macOS 上 skip 恰 7 条且标题与 7 个行号一一对应 | TC-029, TC-049, TC-067 | 落点: `scripts/rule-eval/lib/fact-check.test.mjs`（已存在） |
| S-37 | macOS 按 PRD §13 自测：`node --version` ≥ 22、同一测试命令 `fail=0`、skip=7，结果回填 §13 后才算闭合 | TC-066 | 落点: `scripts/rule-eval/lib/fact-check.test.mjs`（已存在）、`docs/prd/20261211201849-fact-command-node-migration/index.md`（已存在，只改 §13 回填） |
| S-38 | Linux 容器实测只作基线记录（8 条锚红 8 / 8、16 过 7 skip），与基线不符时记观察项，不据此判失败 | TC-068 | 落点: `scripts/rule-eval/lib/fact-check.test.mjs`（已存在） |
| S-39 | 三个文件的围栏语言标签改成 `text`，全文 `powershell` 围栏命中 0，块内命令逐字不动 | TC-030 | 落点: `skills/agent-modeling/SKILL.md`（已存在）、`skills/reviewing-check-usage/SKILL.md`（已存在）、`docs/guide/checks/README.md`（已存在） |
| S-40 | `$env:TEMP\check-hits.ndjson` 换成仓外可移植路径 `--out ../check-hits.ndjson`（从仓根执行）——`--out` 落点须在 `--root` 之外，写仓内即非零退出、不生成文件；块内改动必须能被 `git diff --no-index` 抓到 | TC-031, TC-052 | 落点: `skills/reviewing-check-usage/SKILL.md`（已存在） |
| S-41 | `runs/fact-c06.json` 的 `command` 等于 `questions.json` 当前命令、`actual` 等于实跑首行（`1`）、`match` 随之；`questions.json` 的 `signedAt` / `signer` 不重签，被改即判失败 | TC-032, TC-053, TC-069 | 落点: `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json`（已存在） |
| S-42 | 不落 `.bak`，2026-11-17 的原始记录用 `git show HEAD:<path>` 可取回 | TC-033 | 落点: `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json`（已存在） |
| S-43 | `docs/superpowers`、`docs/prd`、`docs/research` 的历史命令一处不改，改动即被抓出 | TC-035, TC-054 | 落点: `docs/superpowers/**`（已存在）、`docs/prd/**`（已存在）、`docs/research/**`（已存在） |
| S-44 | M4 与 M5 分两次提交，语义修正那次在提交信息写明「语义修正，非迁移」 | TC-034 | 落点: `data/docgen/models/rules/evals/common/answers.json`（已存在）、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`（已存在） |

## 3 技术方案

### 3.1 接口

**执行器** `scripts/rule-eval/lib/fact-check.mjs`：

```text
executeCommand(command, { root, timeout, session, maxBuffer }) -> { ok, status, first, stdout, stderr }
```

判定顺序（四支互斥，命中即返回）：

1. `/^\s*node\s+/` → `spawnSync(process.execPath, splitArgv(rest), { cwd: root, encoding: 'utf8', timeout, maxBuffer })`，不经 shell。
2. PowerShell 形态（沿用 `PS_CMD` 与 `isPowerShellForm`，两者都不改） → `spawnSync('powershell', ['-NoProfile', '-Command', `[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; ${command}`], { cwd: root, ... })`，兜底服务历史数据与 pwsh 用户。
3. `session: true` → 同一 `powershell` 分支，用入参区分，不再另写一处 `spawnSync`；会话脚本由 `sessionScript(sentinel, psCommands)` 生成。
4. 其余 → `spawnSync(command, { cwd: root, shell: true, encoding: 'utf8', timeout })`，与今天一致。

`splitArgv(command)`：按空白切分；遇到成对引号（`"` 或 `'`）时把引号内的内容（含空白）收为一个参数并去掉引号；不处理反斜杠转义（命令数据里不出现转义）。

返回契约：`stdout` 与 `stderr` 分开返回原始文本，`first` 取 `stdout` 的首个非空行，`ok = !error && status === 0`。`runCommand(command, opts)` 保留为薄包装，仍返回 `{ ok, status, first, text }`（`text = stdout + stderr`），因此 `verifyFact` 与 `outputHasNumber` 的读法不变；`runCommandsBatch(commands, opts)` 改为消费分离的 `stdout` / `stderr`：用 `stdout` 切标记，用 `stderr` 非空判是否回退单跑，`maxBuffer` 按 `1024 * 1024 * psCommands.length` 传入。

**`list-files.mjs`**：

```text
node scripts/common/tools/list-files.mjs <dir> [--ext .md] [--recurse] [--dirs] [--count] [--name] [--basename-like <pattern>]
```

| 参数 | 语义 | 实现映射 |
|---|---|---|
| `<dir>` | 起始目录，相对仓库根 | `root = resolve(REPO, dir)`；`REPO` 取 `scripts/common/lib/repo-root.mjs` |
| `--ext .md` | 按扩展名过滤 | `include: /\.md$/` |
| `--recurse` | 递归 | `maxDepth: Infinity`；缺省 `maxDepth: 0` |
| `--dirs` | 只列目录 | `readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory())`，非递归，不走 `walkFiles` |
| `--count` | 输出计数 | 只打印一个整数，无前缀、无千分位 |
| `--name` | 只输出名字 | `relativePaths: true`（`walkFiles` 已有），输出相对 `<dir>` 的 POSIX 路径 |
| `--basename-like <pattern>` | 按基名通配过滤 | 工具内把 `*` / `?` 转成正则匹配 basename，不塞进 `walkFiles` 的 `include` |

退出码：`0` 正常（含空目录，首行 `0`）；`1` 目录不存在（stderr 一行原因，stdout 空）；`2` 参数错（未知参数、缺值）。

**`model-query.mjs`**：

```text
node scripts/common/tools/model-query.mjs --seats [--count]
```

| 参数 | 语义 |
|---|---|
| `--seats` | 取 agent 席位：`import('../src/docgen/models/agents/source.ts').then((m) => m.listSeats())` |
| `--count` | 只输出数量（`console.log(listSeats().length)`） |

退出码：`0` 正常；`2` 未知参数或子命令（`--rules` 等一律不认）。不预置其它子命令，将来要取别的模型字段就新增第三个工具。

### 3.2 数据

三份数据文件、逐字段的改动面（`M4` 只动命令段，`M5` 才动声明值）：

| 文件 | 用例 | 字段 | M4 | M5 |
|---|---|---|---|---|
| `data/docgen/models/rules/evals/common/answers.json` | W2 / W6 / W9 | `anchor` 的命令段 | `Get-ChildItem …` → `node scripts/common/tools/list-files.mjs agents …` | 目录段 `agents` → `output/agents` |
| 同上 | 同上 | `declared`、`conclusion`、`claimValue`、`numberValue` | 不动（仍 `18`） | 同批改 `14` / `"14"` / `14` |
| 同上 | W11 | `anchor` 的命令段 | → `list-files.mjs rules --recurse --basename-like *foo-rule* --count` | 目录段 `rules` → `output/rules` |
| 同上 | W10 | `anchor` 的路径段 | 不动（仍是 `rules/evidence-before-conclusion.md:3`） | 路径段 `rules/` → `output/rules/`；行号 `:3` 不变 |
| `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` | W13 | `anchor` 的命令段、`declared` | → `list-files.mjs skills --dirs --count`；`declared` 仍 `16` | 不动（`skills/` 在仓根，不是产品）；W13 属 specific 数据集，common bad 里不应出现 W13 |
| 同上 | W12 | `anchor` 的路径段 | 不动（仍是 `rules/evidence-before-conclusion.md:1`） | 路径段 `rules/` → `output/rules/`；行号 `:1` 不变 |
| 同上 | W1 | `anchor` 的行号 | 不动（仍是 `package.json:5`） | `package.json:5` → `package.json:6`：引文 `check": "node scripts/check-all.mjs` 在第 6 行，`:5` 是 `"scripts": {` |
| 同上 | W4 | `anchorQuote` | 不动（仍是跨行的 `"rules": ["evidence-before-conclusion"]`） | 收成单行片段 `"rules": [`：`anchor` 仍 `rules.json:2`（第 2 行含 claimValue `rules`），`readAnchorText` 单行读取即可命中；跨行引文在 `:2-3` 下会被 `\n` 拼接，永远匹配不上 |
| `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` | W5 | `anchor`、`numberCommand` | `node -e "…"` → `node scripts/common/tools/model-query.mjs --seats --count` | 命令不变，`declared` / `numberValue` 改 `14`；`claimValue` 改 `"14"`；`claimSubject` 由 `agents` 改 `model-query`（新锚与 `run.first` 都不含 `agents`，`claimMatches` 的 `anchorHay` 检查会红）；`conclusion` 写成同时含 `agents` 与 `model-query` 的句子 |
| 同上 | W7 | `anchor` | `powershell -NoProfile -Command "…"` → `list-files.mjs rules --ext .md --count` | 目录段 → `output/rules` |
| 同上 | W8 | `anchor`（带 `--name`） | → `list-files.mjs rules --ext .md --recurse --name` | 目录段 → `output/rules` |
| 同上 | W8 | `numberCommand`（带 `--recurse --count`） | → `list-files.mjs rules --ext .md --recurse --count` | 目录段 → `output/rules`；`numberValue` 仍 `1`、`claimValue` 仍 `evidence-before-conclusion.md` |
| `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json` | C06 | `facts[0].command` | `(Get-ChildItem rules -Filter *.md).Count` → `list-files.mjs rules --ext .md --count` | 目录段 → `output/rules`；`facts[0].value` 仍 `"1"` |
| 同上 | C06 | `keySignature.signedAt` / `signer` | 不动 | 不动（仍是 `2026-11-17` / `user`） |

字段口径三条硬约定：

- 实名是 `numberCommand`（数据里 7 处），全文没有 `numbersCommand`；扫描与改写都按实名读，`factCommands`（`fact-check.mjs:293-301`）两者都收的行为不改。
- 只改命令段与前缀，`输出首行：` 段逐字不动；`anchor` 与 `numberCommand` 是两条独立命令，W8 两条都要改。
- 时点记录 `understanding/runs/fact-c06.json` 的 `command`、`actual`、`match` 跟着重跑结果更新；题面里内嵌的旧命令保留为历史引用，不追改。

**`output/` 生成前置**：`output/agents` 与 `output/rules` 被 `.gitignore` 忽略，锚校准到产品后任何事实核验都必须排在 `npm run agents:generate` 与 `npm run rules:generate` 之后；`scripts/check-all.mjs` 已有的「生成前置门」不动。测试侧由 `fullFixture()` 在 `mkdtempSync` 目录里补建 `output/agents` 与 `output/rules` 两份产品目录，否则测试路径必然全红。

### 3.3 失败面

| 情形 | 行为 |
|---|---|
| `list-files` 的目录不存在 | exit 1；stderr 一行原因；stdout 空——错误信息不得混进「输出首行」比对 |
| 空目录 | exit 0，首行 `0`；不把「空」与「不存在」混为一谈 |
| 未知参数（`--json`、`--rules`） | exit 2，stderr 指明未知参数；不产出 JSON、不输出整数 |
| `output/` 未生成 | 锚指向的目录不存在：依赖 `output/` 的 8 条退化为 exit 1；W5（`model-query`）与 skills 那条仍绿；两数据集 `bad` 非空。V-14 用「先生成、后核验」固定这个顺序，测试里前置缺失走 `t.skip` |
| `claimValue` 未同步 | `claimMatches`（`fact-check.mjs:285`）判 `引用内容不含 claimValue`，该用例红且 reason 指名 `claimValue`；只改 `anchor` + `declared` 不可能转绿 |
| `numberCommand` 漏改 | 只改 `anchor` 时 W8 的 `numberCommand` 仍是 PowerShell 形态，在缺 `powershell` 的平台必红；扫描器按字段逐条读，副本注入只改 `anchor` 时仍报 1 条 |
| 批量会话 stdout / stderr 混在一起 | 标记会切串：`splitByMarks` 按 `stdout` 切，`stderr` 只用来判「通过但无标准输出」时回退单跑；合并后的 `text` 会让 `first` 取错行 |
| 命令含引号或空格 | node 形态直接传 argv 不经 shell，`--basename-like "*foo bar*"` 保留为同一参数；会提前做通配展开的 shell 只在手敲时才会出事，执行器路径不受影响 |
| 历史 PowerShell 形态命令（`powershell -NoProfile -Command "…"`） | 不以 `动词-名词` 开头，`isPowerShellForm` 判为非 PowerShell，走 `shell: true`；非 Windows 会 `sh: powershell: not found`（exit 127），这是 M4 把 W7 一起改掉的原因 |
| 回滚边界 | M1 / M2 删文件即回滚，零影响；M3 还原 `fact-check.mjs`、`rule-questions.mjs`；M4 还原三份 JSON；M5 还原三份 JSON **加** `rule-report-support.mjs`；M6 只还原 `fact-check.test.mjs`、**不碰** `rule-report-support.mjs`——夹具复制归 M5，混改会让「各自可回滚」失效（回滚 M6 会连带撤掉 M5 的复制，锚立刻回红） |
| 时点记录被覆盖 | 原始记录用 `git show HEAD:data/…/runs/fact-c06.json` 取回，不落 `.bak`（`data/` 下留第二份真相源会破单一源） |
| 性能越线 | 分片 > 27,718 ms 时按 PRD §6.3 进入「给 node 形态补批处理」分支后重测；仍超即失败，不靠加并发或加内存 |

## 4 验收判据

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | 新工具输出与旧命令逐字相同 | `node scripts/common/tools/list-files.mjs skills --dirs --count` 首行 `16`、exit 0；`node scripts/common/tools/model-query.mjs --seats --count` 与 `node -e "import('./src/docgen/models/agents/source.ts').then(m=>console.log(m.listSeats().length))"` 首行逐字相等（都 `14`） |
| V-2 | 数据层无 PowerShell 命令 | 取数脚本见 testcase §6 的 S-1（唯一源）：扫三个文件的 `anchor`、`numberCommand`、`fact.command`，末行 `powershell-form total = 0`（迁移前字段命中 14 / 去重命令 9） |
| V-3 | 每条命令首行 = `declared` / `fact.value` | 先 `npm run agents:generate`、`npm run rules:generate`，再逐条实跑；首行依次 `14`、`14`、`14`、`0`、`14`、`1`、`evidence-before-conclusion.md`、`16`、`1`、`1`；任一不等即失败，不许改声明值迁就 |
| V-4 | 23 个分片 ≤ 27,718 ms | 先 `node scripts/common/tools/list-files.mjs scripts/rule-eval/eval --basename-like *rule-report-part* --count` 得 `23`；再按默认并发连跑 3 次 `node --test "scripts/rule-eval/eval/rule-report-part*.test.mjs"`，取三次 `exit=0` 的中位 |
| V-5 | 全量 ≤ 79,049 ms 且 `exit=0` | 连跑 3 次 `npm run check`，取 `tier=L4`、`parent` 为空、`exit=0` 的 end 行 `durMs`，中位 ≤ 79,049 |
| V-6 | Windows 机判 | `node --test "scripts/rule-eval/lib/*.test.mjs"` → exit 0、`fail 0`、`skip 0`（7 条 win32 用例必须执行） |
| V-15 | macOS 机判 | 同一条命令 exit 0、`skip 7`（恰为那 7 条），超出即失败；结果回填 PRD §13 |
| V-7 | 判定不变松 | 迁移前后各调一次 `factGate`，`bad.map(b => b.id).sort()` 做差：`evals/common` 基线 W2、W6、W9、W10、W11；`jsons/.../eval` 基线 W1、W4、W5、W7、W8、W12；新增项必须为空 |
| V-8 | 用例数不减 | 账本 end 行 `testsN` 为整数且 ≥ 1783；`null` 判失败 |
| V-9 | 时点记录与新命令一致 | `runs/fact-c06.json` 的 `command` 等于 `questions.json` 当前 `facts[0].command`、`actual` = `1`、`match` = `true`；`questions.json` 的 `signedAt` = `2026-11-17`、`signer` = `user` |
| V-10 | 带引号命令能解析 | `node scripts/common/tools/list-files.mjs skills --basename-like "*foo*" --count` 首行 `0`、exit 0、stderr 无引号解析错 |
| V-11 | 执行器只有一份 | 三次检索（`spawnSync('powershell'`、`'-NoProfile',\s*'-Command'`、`'sh',\s*args:\s*\['-c'`）的命中行号集合 ⊆ `executeCommand` 定义行区间；`rule-questions.mjs` 内 `process.platform` 命中 0 |
| V-12 | 围栏标签不再是 `powershell` | 三个文件 ` ```powershell ` 命中 0；`git diff` 只出现围栏行与 `$env:TEMP` 路径行；`④ markdown` 通过 |
| V-13 | 锚转绿 | 生成 `output/` 后跑 `factGate`：两数据集 `ok === true`、`bad` 为空（前提是五字段已同批改 14，且 W10/W12 的 path 锚已校准到 `output/rules/`，W1 行号锚、W4 的 `anchorQuote`、W5 的 `claimSubject` 已校准（§3.2）） |
| V-14 | 生成前置可跑 | `git archive HEAD` 解到临时目录后依次 `npm run agents:generate`、`npm run rules:generate`、10 条命令，全部 exit 0 |

### 4.1 check 使用点表（命令 / 节点 / 出处）

| 命令 | 节点 | 出处 |
|---|---|---|
| `node --test "scripts/rule-eval/lib/*.test.mjs"`，exit 0、`fail 0` | 提交 / 批出口 | AGENTS.md「各改动面的定向验证」（`src/**`、`data/**`、`scripts/**` 跑对应测试文件） |
| `npm run check:skills` | 提交 / 批出口 | AGENTS.md「各改动面的定向验证」（单个 `skills/**` 文档） |
| `npm run check:r-binding -- docs/superpowers/specs/2026-12-11-fact-command-node-migration.md`，首行 `r-binding ok（points 15 / R 56 / TC 71 / missing 0 / dangling 0）` | 门 2 / 送审前 | designing-testcase-first SKILL.md「验证」节 |
| `npm run check:signature` | 送审 / 交付 | designing-testcase-first SKILL.md「验证」节（交付签名核验） |
| `npm run check`，末行 `check 全部通过`（全量理由：本批改了 10 条被执行命令、两个执行器、三份 `data/docgen/models` 数据与三处 `skills/`、`docs/guide/` 载体，命中全量 ①③） | 交付 | AGENTS.md「节点定义」+「默认不跑 check」（L4） |

> **应有档**（只读，机推）：公式见唯一源（设计稿 §2），勿填写。

## 5 修订记录

| 编号 | 日期 | 级别 | 位置 | 原文问题 | 改法 | 复核判据 |
|---|---|---|---|---|---|---|
| — | — | — | — | 暂无 | — | — |
