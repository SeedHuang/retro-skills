# rule-eval 评测卫生修复 测试用例（testcase）

> 被测对象：`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md`（下称 spec），重点 §2 范围、§3 变更明细 H1–H5、§4 验收判据。
> **编写者：senior-sdet（独立上下文）**。
> **独立性声明**：编写者 ≠ spec 作者（主 agent）≠ 施工者（实施 agent）。本文件只读 spec、`scripts/`、`skills/rule-eval/` 与规则数据目录，只在 `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md` 写入；不修改 spec、plan 或任何脚本。
> **适用范围**：仓库当前工作区；路径均以仓库根为基准（相对路径）。目录面：`docs/superpowers/specs/`、`scripts/`、`skills/rule-eval/`、`tools/docgen/models/rules/jsons/evidence-before-conclusion/`、`docs/reports/evaluation/rule/`。
> **回答目标**：回答「spec 的 H1–H5 与 §4 验收判据是否被可执行用例覆盖，每条用例的预期与判据是否可机械核对，负例与边界是否不少于正例」。
> **执行约定**：本席不执行任何命令（只读 Read / Glob / Grep 与写本文件）；下文命令供复核者原样执行。破坏性用例一律在临时副本 `tmp/sdet-fixture` 上跑，禁止对真实评测产物执行 `--yes`。
> **实施状态（2026-11-19 只读核对）**：H1、H3 已落盘；H2、H4 待实施（`docs/superpowers/plans/2026-11-19-rule-eval-hygiene.md:5`）；H5 文档口径未见落盘（`skills/rule-eval/` 检索不到「外层计时 / Measure-Command」，见 §7 建议）。带「实施后」字样的用例，其前置条件以该项落盘为准；断言内容来自 spec §4 验收目标，不因当前未落盘而放宽。

## 0 术语（中文解释，逐条非空）

| 术语 | 中文解释 |
|---|---|
| dry-run（预演） | 只计算并打印将删除的项与文件数，不做任何删除动作（`scripts/rule-clean.mjs:56`）。 |
| fail-fast（快速失败） | 缺必填参数时立即以退出码 2 终止，不用 `unknown` / 默认值降级继续。 |
| 保护项 | authored 配置（`leaves.json`、`questions.json`、`matrix.json`、`question.md`、`tasks.json`、`eval/{cases,answers,limits}.json`），任何清理都不得删除。 |
| 清单（manifest） | 汇总每题 / 每任务状态、`runIds`、`statusCounts`、`overall` 的索引文件。 |
| runId | 一次作答或执行产生的唯一标识，形如 `T01-20261118-10` 或 `C01-20261119-07`。 |
| 复述（replay） | 第三方只看义务清单与答案，复读执行结果并逐项判定义务是否满足。 |
| specVersion | 一轮评测的版本标签（如 `v8`），用于把 run 与当轮 manifest 对齐。 |
| `cross-model.json` | 跨模型审计的唯一原始作答卷，按模型分节，同模型再 `ingest` 整节覆盖。 |
| packet / ingest | 跨模型两步子命令：`packet` 导出题面，`ingest` 收回作答并重生成报告。 |
| `duration_ms` | 单份执行 run 的耗时毫秒数；`record` 未给计时参数时为 0。 |
| p50 / p99 | 耗时样本的中位数 / 99 分位值，用于执行性能维度。 |
| 未度量 | 无有效耗时样本（缺 runs 或当前版本全 0）时报告写的状态标记。 |
| 退出码 2 | 参数或输入错误；区别于判定不通过的退出码 1。 |
| 落盘 | 把结果写入磁盘文件（本文件里指生成 run、submission、报告等产物）。 |

## 1 依据锚（结论行的出处）

| # | 仓库相对路径:行 | 用于 |
|---|---|---|
| A1 | `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:41-45` | H1 移除本地模型通道的变更与口径 |
| A2 | `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:47-52` | H2 模型身份必填与理解度侧回归口径 |
| A3 | `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:54-62` | H3 清理脚本的删除边界、保护项、清单裁剪 |
| A4 | `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:64-71` | H4 两条 npm 快捷命令 |
| A5 | `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:73-78` | H5 耗时来源、全 0 未度量、整模型耗时无字段 |
| A6 | `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:81-87` | §4 六条验收判据 |
| A7 | `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:91-93` | §5 测什么与 testcase 落点 |
| A8 | `scripts/rule-cross.mjs:24-37` | 子命令白名单、未知参数、`--models` 已被删 |
| A9 | `scripts/rule-cross.mjs:67-75` | `packet` 仍可用与输出格式 |
| A10 | `scripts/rule-cross.mjs:154-198` | 报告页脚新口径与「禁止本地模型」提醒 |
| A11 | `scripts/rule-clean.mjs:26-42` | 参数解析与 `--all` / `--model` 互斥、范围必给 |
| A12 | `scripts/rule-clean.mjs:58-71` | rule 数据目录定位与目标收集 |
| A13 | `scripts/rule-clean.mjs:96-153` | 复述精确匹配、清单、缓存、报告的删除边界 |
| A14 | `scripts/rule-clean.mjs:165-197` | dry-run 输出、`--yes` 执行、保护项自检 |
| A15 | `scripts/rule-clean.mjs:200-291` | 空目录裁剪与两份 manifest 的裁剪语义 |
| A16 | `scripts/rule-exec.mjs:313-402` | `recordExecRun` 的落盘目录与 `modelId` |
| A17 | `scripts/rule-exec.mjs:853-855` | `need()` 缺参即退出码 2 |
| A18 | `scripts/rule-exec.mjs:894-949` | `runRecord` 的必填项与耗时参数 |
| A19 | `scripts/rule-run.mjs:347-349` | 理解度侧 `requireFlags` 的缺参行为 |
| A20 | `scripts/rule-run.mjs:464-466` | 理解度 `record` 已强制 `model`（回归不动） |
| A21 | `scripts/rule-report.mjs:540-561` | `performanceStats` 版本过滤、全 0 未度量、p99 提示 |
| A22 | `scripts/rule-report.mjs:209-221` | 执行性能行文案 |
| A23 | `skills/rule-eval/SKILL.md:36` | 执行性能维度口径 |
| A24 | `skills/rule-eval/SKILL.md:49-57` | 理解度 / 执行度命令示例 |
| A25 | `skills/rule-eval/SKILL.md:103` | 禁止本地模型、只走 packet / ingest |
| A26 | `skills/rule-eval/SKILL.md:106-115` | 判定口径段（模型必填、未知值禁用） |
| A27 | `package.json:4-34` | 现有 npm scripts（当前无 `rules:clean*`） |
| A28 | `scripts/check-all.mjs:662` | `check 全部通过` 末行原文 |
| A29 | `scripts/doc-name.mjs:267` | `命名检查通过（docs）` 原文 |
| A30 | `docs/superpowers/plans/2026-11-19-rule-eval-hygiene.md:5` | 实施状态（H1/H3 完成，H2/H4 待办） |

## 2 取数口径、夹具与查无记录

### 2.1 夹具（只用于破坏性用例）

| 夹具 | 构造方式（仓库相对路径） | 用途 |
|---|---|---|
| F1 | `New-Item -ItemType Directory -Force tmp/sdet-fixture/tools/docgen/models/rules/jsons`；`Copy-Item -Recurse tools/docgen/models/rules/jsons/evidence-before-conclusion tmp/sdet-fixture/tools/docgen/models/rules/jsons/`；`Copy-Item -Recurse docs/reports tmp/sdet-fixture/docs/reports`；在 `tmp/sdet-fixture/tmp/` 下建 7 个缓存目录并各放 `sentinel.txt` | 所有 `--root tmp/sdet-fixture` 的清理 / 记录用例，可反复重建 |
| F2 | 在 F1 内建 `docs/reports/evaluation/rule/20990101000000-evidence-before-conclusion-four-dim/`，放 `rule-four-dim-report-ModelA.md`、`rule-four-dim-report-ModelB.md`、`cross-model.json`（models 含 ModelA、ModelB）、`cross-model-report.md`；另建 `20990101000001-rule-behavior-pilot/` 作诱饵；再在 `execution/runs/20990101/ModelA/`、`execution/runs/20990101/ModelB/` 各放一条 run，确保按模型清理时 `deletedRunIds` 非空 | `--reports` 的删除边界与 cross-model 裁剪 |
| F3 | 直接用 F1 的 `execution/tasks.json`、`execution/manifest.json`、`eval/`；探测模型名统一用 `SdetProbeModel` | H2 / H5 的落盘断言 |

夹具命令均以仓库根为工作目录；`tmp/` 被 gitignore 覆盖，不影响仓库。

### 2.2 数字与查无记录口径

| 项 | 值 | 取数命令 / 检索式 | 适用范围 |
|---|---|---|---|
| 用例总数 | 57 | `rg -c "^\| TC-[A-Z0-9]+-[0-9]+ \| (正例|负例|边界)" docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md` | 本文件用例表 |
| 正例 | 18 | `rg -c "^\| TC-[A-Z0-9]+-[0-9]+ \| 正例" docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md` | 本文件用例表 |
| 负例 | 17 | `rg -c "^\| TC-[A-Z0-9]+-[0-9]+ \| 负例" docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md` | 本文件用例表 |
| 边界 | 22 | `rg -c "^\| TC-[A-Z0-9]+-[0-9]+ \| 边界" docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md` | 本文件用例表 |
| 负例 + 边界 | 39 | 上两行之和（负例 17 + 边界 22） | 本文件用例表 |
| 「本机装了 Ollama」残留 | 0 条 | `rg -n "本机装了" skills docs/prd docs/handoffs docs/reports` | 排除 spec 对缺陷的自述（`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:11`）；结果 0 条 |
| 本文件机器绝对路径锚 | 0 条 | `rg -n "file:[/]{3}" docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md`；`rg -n "[A-Za-z]:\\" docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md` | 本文件；两条均 0 条 |

**未授权不查**：本席未被要求不查，只检索仓库内上述目录，未访问仓库外路径；未对真实评测产物做任何写入或删除。

## 3 测试用例

### 3.1 H1 移除本地模型通道

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-H1-01 | 正例 | §3.1 / §4-1（H1） | 仓库根；`scripts/rule-cross.mjs` 已收敛为 packet / ingest / report。 | `node scripts/rule-cross.mjs run --models a` | 退出码 1；stderr 首行 `未知参数：--models`；不生成任何文件。 | 首行逐字等于 `未知参数：--models`（依据 `scripts/rule-cross.mjs:33`、`scripts/rule-cross.mjs:208-210`）。 |
| TC-H1-02 | 正例 | §3.1 / §4-1（H1） | 仓库根。 | `node scripts/rule-cross.mjs`（不带子命令） | 退出码 1；首行 `子命令只许 packet / ingest / report（没有 run：禁止本地模型，作答一律走 agent 当前可调用的模型）`。 | 首行同时含 `子命令只许 packet / ingest / report` 与 `没有 run`（依据 `scripts/rule-cross.mjs:35`）。 |
| TC-H1-03 | 正例 | §3.1（H1） | 题库存在 `tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/question.md`。 | `node scripts/rule-cross.mjs packet --model SdetProbeModel --out tmp/sdet-packet.md` | 退出码 0；stdout 含 `packet=tmp/sdet-packet.md`；文件首行 `> 目标模型：SdetProbeModel`，第二行为「把本文件全文发给该模型；只接收一个 JSON 对象。」。 | 文件存在且首行等于 `> 目标模型：SdetProbeModel`（依据 `scripts/rule-cross.mjs:67-75`）。 |
| TC-H1-04 | 负例 | §3.1（H1） | 仓库根。 | `node scripts/rule-cross.mjs run` | 退出码 1；首行仍是「子命令只许 packet / ingest / report（没有 run…）」；不发起任何本地推理。 | 首行含 `没有 run`，且 `run` 不在白名单（依据 `scripts/rule-cross.mjs:35`）。 |
| TC-H1-05 | 负例 | §3.1（H1） | 仓库根。 | `node scripts/rule-cross.mjs packet --model SdetProbeModel --limit 1` | 退出码 1；首行 `未知参数：--limit`；不生成 packet 文件。 | 首行逐字等于 `未知参数：--limit`（依据 `scripts/rule-cross.mjs:33`）。 |
| TC-H1-06 | 负例 | §3.1（H1） | 仓库根；`tmp/sdet-packet-2.md` 不存在。 | `node scripts/rule-cross.mjs packet --model SdetProbeModel --models a --out tmp/sdet-packet-2.md` | 退出码 1；首行 `未知参数：--models`；`tmp/sdet-packet-2.md` 不存在。 | 首行命中且文件不存在（依据 `scripts/rule-cross.mjs:33`、`scripts/rule-cross.mjs:72-73`）。 |
| TC-H1-07 | 负例 | §3.1 / §4-1（H1） | 全仓文档已按 H1 统一口径；排除 spec 对缺陷的自述。 | `rg -n "本机装了" skills docs/prd docs/handoffs docs/reports` | 0 条命中。 | 命中数 0；查无记录（范围 `skills/`、`docs/prd/`、`docs/handoffs/`、`docs/reports/`；方式为该 rg；结果为 0 条）（依据 `skills/rule-eval/SKILL.md:103`、`skills/rule-eval/references/lessons.md:38`）。 |
| TC-H1-08 | 负例 | §3.1（H1） | 准备 `tmp/sdet-cross/` 内 `cross-model.json`（两个模型、各含全部题）。 | `node scripts/rule-cross.mjs report --out tmp/sdet-cross`；阅读 `tmp/sdet-cross/cross-model-report.md` | 退出码 0；报告不再含 `Ollama 路径温度 0`、`温度 0`、`seed 42`；含 `作答走 agent 当前可调用的模型（packet / ingest）`。 | 三个否定串各 0 命中，肯定串命中（依据 `scripts/rule-cross.mjs:158`、`scripts/rule-cross.mjs:190`）。 |
| TC-H1-09 | 边界 | §3.1（H1） | 仓库根。 | `rg -n "OLLAMA\|runOllama\|assertOllama\|function chat\|--models\|--limit" scripts/rule-cross.mjs` | 0 条命中；导入行只含 `existsSync, mkdirSync, readFileSync, writeFileSync`，不含 `readdirSync`。 | 0 命中且导入白名单成立（依据 `scripts/rule-cross.mjs:12`）。 |
| TC-H1-10 | 边界 | §3.1（H1） | 仓库根。 | `node scripts/rule-cross.mjs RUN` | 退出码 1；子命令按大小写敏感拒绝。 | 首行含 `子命令只许 packet / ingest / report`（依据 `scripts/rule-cross.mjs:35`）。 |

### 3.2 H2 执行度模型身份必填

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-H2-01 | 正例 | §3.2 / §4-2（H2） | H2 实施后；F1 副本；先记录 `execution/runs` 与 `execution/submissions` 的文件数。 | `node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task T01 --executor SdetProbe --answer '{}' --root tmp/sdet-fixture` | 退出码 2；stderr 含 `必须给 --model`；两目录文件数不变；不新建任何 `<运行日期>/unknown/`。 | 退出码 2 + 文件计数相等 + 无新增 `unknown`（依据 `scripts/rule-exec.mjs:901-902`、`scripts/rule-exec.mjs:853-855`）。 |
| TC-H2-02 | 正例 | §3.2（H2） | F1；`SdetProbeModel` 目录预先不存在。 | `node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task T01 --executor SdetProbe --model SdetProbeModel --spec-version v8 --answer '{}' --root tmp/sdet-fixture` | 落盘 `execution/submissions/<运行日期>-v8/SdetProbeModel/<submissionId>.json`；文件内 `modelId == "SdetProbeModel"`；若 precheck 通过，另落 `execution/runs/<运行日期>/SdetProbeModel/<runId>.json`。 | 路径含模型名且 `modelId` 等于入参；任何路径都不得出现 `unknown`（依据 `scripts/rule-exec.mjs:334`、`scripts/rule-exec.mjs:344`、`scripts/rule-exec.mjs:379`）。 |
| TC-H2-03 | 正例（回归） | §3.2（H2） | F1；理解度历史 `runs/` 已存在并记录文件数。 | `node scripts/rule-run.mjs record --rule evidence-before-conclusion --question C01 --answer '["A"]' --prompt p1 --context c1 --attempt-kind normal --root tmp/sdet-fixture` | 退出码 2；stderr 含 `必须给 --model`；`understanding/runs` 文件数不变。 | 退出码 2 + 无新增 run（依据 `scripts/rule-run.mjs:347-349`、`scripts/rule-run.mjs:464-466`）。 |
| TC-H2-04 | 负例 | §3.2（H2） | H2 实施后；F1。 | `node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task T01 --executor SdetProbe --model --answer '{}' --root tmp/sdet-fixture` | 退出码 2；stderr 含 `--model 缺值`。 | 退出码 2 且文案命中（依据 `scripts/rule-exec.mjs:845-847`）。 |
| TC-H2-05 | 负例 | §3.2（H2） | H2 实施后；F1；PowerShell 下执行。 | `node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task T01 --executor SdetProbe --model '' --answer '{}' --root tmp/sdet-fixture` | 退出码 2；stderr 含 `必须给 --model`。 | `need()` 的 `!flags[n]` 把空串视为缺参（依据 `scripts/rule-exec.mjs:853-855`）。 |
| TC-H2-06 | 负例 | §3.2（H2，文档口径） | H2 文档项实施后。 | 阅读 `skills/rule-eval/SKILL.md` 判定口径段；`rg -n "unknown\|auto" skills/rule-eval/SKILL.md` | 判定口径新增一条：modelId 取当前运行的模型名，不得省略、不得写 `unknown` / `auto`。 | 该行同时含 `当前运行`、`不得省略`、`unknown`、`auto`（依据 `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:51`、`skills/rule-eval/SKILL.md:106-115`）。 |
| TC-H2-07 | 边界 | §3.2（H2，文档示例） | H2 文档项实施后。 | 阅读 `skills/rule-eval/SKILL.md` 第 5 步执行度命令示例。 | 示例含 `--model <modelId>`（或语义等价的模型占位符）。 | 样例同时含 `record` 与 `--model`（依据 `skills/rule-eval/SKILL.md:57`、`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:51`）。 |
| TC-H2-08 | 边界 | §3.2 / §7-1（H2） | 在 spec §7 待决 1 中选择「保留库函数兜底」或「删除兜底」之一。 | 保留分支：直接调用 `recordExecRun` 不传 `model`；删除分支：改 `rule-exec.test.mjs` 的 14 处调用后跑 `node --test scripts/rule-exec.test.mjs`。 | 两分支的 CLI 行为都必须缺 `--model` 即退出码 2；删除分支测试全绿；保留分支库函数仍落 `unknown` 但 CLI 不可达。 | 复跑 TC-H2-01 通过 + 选定分支测试退出码 0（依据 `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:106-107`、`scripts/rule-exec.mjs:327`）。 |

### 3.3 H3 清理脚本 `scripts/rule-clean.mjs`

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-H3-01 | 正例 | §3.3 / §4-3（H3） | F1 重建完成；记录 `tmp/sdet-fixture` 文件数与目录结构。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --all --cache --root tmp/sdet-fixture` | 退出码 0；首行 `预演（dry-run，未删除）：rule=evidence-before-conclusion｜范围=全部模型｜root=tmp/sdet-fixture`；打印各桶汇总与 `合计：N 项 / M 个文件`；末行提示加 `--yes`；文件数与目录结构不变。 | 首行以 `预演（dry-run，未删除）` 开头 + 前后文件计数相等（依据 `scripts/rule-clean.mjs:165-170`）。 |
| TC-H3-02 | 正例 | §3.3 / §4-4（H3） | F1。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --all --yes --root tmp/sdet-fixture` | `understanding/runs` 无子目录且 `contexts.json`、`fact-c06.json` **保留**；`execution/runs`、`execution/submissions`、`execution/replays-slim` 为空；`execution/replays/superseded/README.md` 仍在；保护项 9/9。 | 四个目标目录子项计数为 0 + README 存在 + 两个上下文文件存在 + `保护项：9/9 完好`（依据 `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:85`、`scripts/rule-clean.mjs:174-176`、`scripts/rule-clean.mjs:178-190`）。 |
| TC-H3-03 | 正例 | §3.3 / §4-5（H3） | F1 含 `20261118/unknown/` 与 `20261118/DeepSeek-V4.1-Flash/`。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --model DeepSeek-V4.1-Flash --yes --root tmp/sdet-fixture` | 理解度与执行度两侧的 DeepSeek 目录被删；`unknown` 与 `20261117/glm-5.3-flash` 原样；非目标模型目录下的 run / submission 文件计数与哈希不变。 | 目标目录不存在 + 非目标模型目录文件计数与哈希不变（清单改动按 TC-H3-04 单独断言）（依据 `scripts/rule-clean.mjs:63-94`）。 |
| TC-H3-04 | 正例 | §3.3（H3，清单裁剪） | 两份 F1：A 的 understanding manifest 中 `C01` 引用 DeepSeek run；B 的 execution manifest 中 `T01` 引用 `unknown` run。 | A：`--model DeepSeek-V4.1-Flash --yes`；B：`--model unknown --yes`；随后各读对应 `manifest.json`。 | A 中 `C01`：`status=null`、`statusEvidence={}`、`hesitant=false`、`frozen=false`、`reasons=["已清理 run，待重判"]`、`attempts=剩余 runIds 数`；`statusCounts` 重算；`overall` 仅当全部 pass 才 pass。B 中 `T01`：`status`、`stability`、`firstPass` 均为 `null`，且执行度清单顶层的 `executionScore` 键不存在。 | 上述字段逐项相等（依据 `scripts/rule-clean.mjs:211-238`、`scripts/rule-clean.mjs:241-268`）。 |
| TC-H3-05 | 正例 | §3.3（H3，保护项自检） | F1。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --all --yes --root tmp/sdet-fixture` | 输出含 `保护项：9/9 完好` 与末行 `已删除 N 项 / M 个文件。` | 两行均存在且 N、M 为整数（依据 `scripts/rule-clean.mjs:178-191`）。 |
| TC-H3-06 | 负例 | §3.3（H3，范围必给） | F1；记录文件数。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --root tmp/sdet-fixture` | 退出码非 0；stderr 含 `必须给 --all 或 --model <modelId>（避免误删）`；文件不变。 | 文案命中 + 文件计数相等（依据 `scripts/rule-clean.mjs:39`）。 |
| TC-H3-07 | 负例 | §3.3（H3，范围互斥） | 仓库根。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --all --model DeepSeek-V4.1-Flash` | 退出码非 0；stderr 含 `--all 与 --model 不能同时给`。 | 文案命中（依据 `scripts/rule-clean.mjs:40`）。 |
| TC-H3-08 | 负例 | §3.3（H3，未知参数） | 仓库根。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --all --dry-run` | 退出码非 0；stderr 含 `未知参数：--dry-run`。 | 文案命中（依据 `scripts/rule-clean.mjs:37`）。 |
| TC-H3-09 | 负例 | §3.3（H3，数据目录缺失） | F1 中不存在 `jsons/no-such-rule`。 | `node scripts/rule-clean.mjs --rule no-such-rule --all --root tmp/sdet-fixture` | 退出码非 0；stderr 含 `找不到 rule 数据目录：tools/docgen/models/rules/jsons/no-such-rule`。 | 文案含仓库相对路径（依据 `scripts/rule-clean.mjs:60-61`）。 |
| TC-H3-10 | 边界 | §3.3（H3，缓存仅 `--all`） | F1；`tmp/sdet-fixture/tmp/` 下 7 个缓存目录各含 `sentinel.txt`。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --model DeepSeek-V4.1-Flash --cache --yes --root tmp/sdet-fixture` | 7 个缓存目录与哨兵原样；删除摘要中没有 `缓存：` 桶。 | 缓存文件计数不变且无缓存桶（依据 `scripts/rule-clean.mjs:131-134`）。 |
| TC-H3-11 | 边界 | §3.3（H3，默认不动报告） | F1 + F2；记录报告文件哈希。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --all --yes --root tmp/sdet-fixture`（不带 `--reports`） | F2 所有报告文件与目录不变。 | 报告文件计数与哈希不变（依据 `scripts/rule-clean.mjs:136-137`）。 |
| TC-H3-12 | 边界 | §3.3（H3，`--reports` 全量） | F1 + F2（含 `...-evidence-before-conclusion-four-dim/` 与诱饵 `...-rule-behavior-pilot/`）。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --all --reports --yes --root tmp/sdet-fixture` | 前者整个目录被删；后者保留。 | 两目录存在性相反（依据 `scripts/rule-clean.mjs:138-145`）。 |
| TC-H3-13 | 边界 | §3.3（H3，`--reports` 按模型） | F1 + F2；cross-model.json 含 ModelA、ModelB，且两侧各有一条对应 run。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --model ModelA --reports --yes --root tmp/sdet-fixture`；再以 `--model ModelA,ModelB` 复跑 | 首轮只删 `rule-four-dim-report-ModelA.md`；`cross-model.json` 的 models 仅剩 ModelB；`cross-model-report.md` 被删（已过期）；第二轮后 `cross-model.json` 与 `cross-model-report.md` 都被删。 | 文件存在性与 JSON 的 models 长度（依据 `scripts/rule-clean.mjs:146-152`、`scripts/rule-clean.mjs:179-183`、`scripts/rule-clean.mjs:271-291`）。 |
| TC-H3-14 | 边界 | §3.3（H3，无 `--yes` 不删） | F1 + F2。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --all --cache --reports --root tmp/sdet-fixture` | 退出码 0；首行 `预演`；所有文件与目录不变。 | 前后文件计数相等（依据 `scripts/rule-clean.mjs:168-171`）。 |
| TC-H3-15 | 边界 | §3.3（H3，空版本目录） | F1。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --all --yes --root tmp/sdet-fixture` | `understanding/runs`、`execution/runs`、`execution/submissions` 三个 base 目录仍存在且无子目录。 | base 存在且子目录数为 0（依据 `scripts/rule-clean.mjs:174-176`、`scripts/rule-clean.mjs:200-208`）。 |
| TC-H3-16 | 边界 | §3.3（H3，大小写不敏感） | F1。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --model deepseek-v4.1-flash --yes --root tmp/sdet-fixture` | 与 TC-H3-03 相同的目录被删。 | 目标目录不存在（依据 `scripts/rule-clean.mjs:63-64`）。 |
| TC-H3-17 | 边界 | §3.3（H3，逗号多模型） | F1。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --model unknown,SdetProbeModel --yes --root tmp/sdet-fixture` | 两个模型目录都删；其余模型目录不变。 | 两目录不存在且第三目录仍在（依据 `scripts/rule-clean.mjs:31`）。 |
| TC-H3-18 | 边界 | §3.3（H3，复述精确匹配） | F1 的 `replays` 与 `replays-slim` 放入 `T01-20261118-10-R1.json` 与近形 `T01-20261118-100.json`；确保 `T01-20261118-10` 属于被删模型。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --model unknown --yes --root tmp/sdet-fixture` | `T01-20261118-10-R1.json` 被删；`T01-20261118-100.json` 保留。 | 两文件存在性相反（依据 `scripts/rule-clean.mjs:96-105`）。 |
| TC-H3-19 | 边界 | §3.3（H3，保护项缺失自检） | F1 中先删除 `understanding/leaves.json`。 | `node scripts/rule-clean.mjs --rule evidence-before-conclusion --all --yes --root tmp/sdet-fixture` | 输出 `保护项：8/9 完好（缺 tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/leaves.json）`。 | 行含 `8/9` 与缺失相对路径（依据 `scripts/rule-clean.mjs:178-190`）。 |
| TC-H3-20 | 边界 | §3.3（H3，清单 / 快照 / 上下文） | 准备两份 F1：A 跑全量，B 跑按模型。 | A：`--all --yes`；B：`--model DeepSeek-V4.1-Flash --yes` | A 删各 `<版本>/round.json` 与结果快照（`tools/docgen/models/rules/evals/results/evidence-before-conclusion.json`），但保留 `contexts.json`、`fact-c06.json`；B 不动 `fact-c06.json`、`round.json` 与结果快照，也不动 `contexts.json`。 | `contexts.json`、`fact-c06.json` 在两分支均存在；`round.json` 与结果快照 A 不存在、B 存在（依据 `scripts/rule-clean.mjs:107-121`）。 |

### 3.4 H4 npm 快捷命令

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-H4-01 | 正例 | §3.4（H4） | H4 实施后（当前 `package.json` 无该键，见 `package.json:4-34`）。 | 读 `package.json` 的 `scripts`；`node -e "console.log(require('./package.json').scripts['rules:clean'])"` | 值逐字为 `node scripts/rule-clean.mjs --rule evidence-before-conclusion --all --cache`。 | 字符串相等（依据 `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:68`、`package.json:4-34`）。 |
| TC-H4-02 | 正例 | §3.4（H4） | H4 实施后。 | 同上，读 `rules:clean:apply`。 | 值逐字为 `node scripts/rule-clean.mjs --rule evidence-before-conclusion --all --cache --yes`。 | 字符串相等（依据 `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:69`）。 |
| TC-H4-03 | 负例 | §3.4（H4） | H4 实施后。 | 读两条命令字符串。 | `rules:clean` 不含 `--yes`，也不含 `--reports`；`rules:clean:apply` 必须含 `--yes`。 | 子串检查逐项成立（依据 `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:68-69`）。 |
| TC-H4-04 | 边界 | §3.4（H4，预演不删） | H4 实施后；记录目标产物文件数。 | `npm run rules:clean` | 退出码 0；输出首行 `预演（dry-run，未删除）`；目标产物文件数不变。 | 首行命中 + 文件计数相等（依据 `scripts/rule-clean.mjs:165-170`）。 |
| TC-H4-05 | 边界 | §3.4（H4，固定 rule 与不按模型） | H4 实施后。 | 读两条命令字符串。 | 两条都含固定 `--rule evidence-before-conclusion`；都不含 `--model`。 | 子串检查逐项成立（依据 `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:71`）。 |
| TC-H4-06 | 边界 | §3.4 / §7-2（H4 待决） | H4 实施后。 | 读 `package.json`；若存在 `rules:clean:purge` 则检查其值。 | 不存在也判通过（§7 待决）；存在则必须为 `--all --cache --reports --yes`。 | 条件判据：缺键判通过，有键则字符串相等（依据 `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:71`、`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:108`）。 |

### 3.5 H5 耗时口径

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-H5-01 | 正例 | §3.5（H5） | F1；有可接受的 `T01` 答案。 | `node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task T01 --executor SdetProbe --model SdetProbeModel --spec-version v8 --answer '{}' --root tmp/sdet-fixture`（不给任何耗时参数） | accepted run 的 `duration_ms === 0`。 | JSON 字段等值（依据 `scripts/rule-exec.mjs:372`、`scripts/rule-exec.mjs:926-929`）。 |
| TC-H5-02 | 正例 | §3.5（H5） | F1；两次记录使用不同 executor 以区分 run。 | 一次 `--duration-ms 1234`；一次 `--started-at 2026-11-19T10:00:00Z --finished-at 2026-11-19T10:00:02Z` | 两 run 的 `duration_ms` 分别为 1234 与 2000。 | 两个 run 的字段值分别相等（依据 `scripts/rule-exec.mjs:894-899`、`scripts/rule-exec.mjs:927-929`）。 |
| TC-H5-03 | 正例 | §3.5（H5，全 0 未度量） | F1 内当前 `specVersion` 的所有 run 的 `duration_ms` 置 0。 | `node scripts/rule-report.mjs --rule evidence-before-conclusion --root tmp/sdet-fixture` | 执行性能行 `未度量（N 份 run 的 duration_ms 全为 0 或缺 runs/）`；`performanceStats` 返回 `measured:false`。 | 文案含 `未度量（` 与 `全为 0`（依据 `scripts/rule-report.mjs:211-213`、`scripts/rule-report.mjs:551`）。 |
| TC-H5-04 | 负例 | §3.5（H5） | F1。 | `node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task T01 --executor SdetProbe --model SdetProbeModel --duration-ms abc --answer '{}' --root tmp/sdet-fixture` | 退出码 2；stderr 含 `token / duration-ms 必须是数字`。 | 文案命中（依据 `scripts/rule-exec.mjs:930`）。 |
| TC-H5-05 | 负例 | §3.5（H5） | F1。 | `node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task T01 --executor SdetProbe --model SdetProbeModel --started-at 2026-11-19T10:00:02Z --finished-at 2026-11-19T10:00:00Z --answer '{}' --root tmp/sdet-fixture` | 退出码 2；stderr 含 `--started-at / --finished-at 必须是可解析的 ISO 时间且 finished ≥ started`。 | 文案命中（依据 `scripts/rule-exec.mjs:894-899`）。 |
| TC-H5-06 | 边界 | §3.5（H5，混合样本） | F1 内当前版本两条 run：`duration_ms` 分别为 0 与 5000。 | 生成报告或直接调用 `performanceStats`。 | `measured=true`、`n=2`、`p50=0`、`p99=5000`、`mean=2500`；报告附 `p99 仅供参考`。 | 五个数值 + 提示文案（依据 `scripts/rule-report.mjs:548-554`、`scripts/rule-report.mjs:560-561`）。 |
| TC-H5-07 | 边界 | §3.5（H5，版本过滤） | F1 的 `execution/manifest.json` version 为 `v8`；另有一条 `specVersion=v7`、`duration_ms=9999` 的 run。 | 调用 `performanceStats`。 | 该 v7 run 被排除，n 只统计 v8。 | n 与参与样本集合正确（依据 `scripts/rule-report.mjs:544-548`）。 |
| TC-H5-08 | 负例 | §3.5（H5，文档 / 模型无总耗时字段） | H5 文档项实施后。 | `rg -n "totalDuration\|wholeModelDuration\|整模型总耗时" tools/docgen/models/rules/jsons/evidence-before-conclusion/execution`；阅读 `skills/rule-eval/SKILL.md` 与 `references/` | 数据模型无整模型总耗时字段；文档写明由外层计时（如 `Measure-Command`）记录并写入报告正文。 | 字段检索 0 命中 + 文档含 `外层计时` 与 `Measure-Command`（依据 `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:77`）。 |
| TC-H5-09 | 边界 | §3.5（H5，n<3 提示） | F1 内当前版本只有 2 条 run 且 `duration_ms` 均大于 0。 | 生成报告。 | 性能行末尾出现 `（p99 仅供参考）`。 | 子串命中（依据 `scripts/rule-report.mjs:560-561`）。 |

### 3.6 收口与自检

| 编号 | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-GATE-01 | 正例 | §4-6 | 仓库根。 | `npm run check` | 末行 `check 全部通过`。 | 末行逐字相等（依据 `scripts/check-all.mjs:662`）。 |
| TC-GATE-02 | 正例 | §4-6 | 仓库根。 | `npm run doc:name` | 输出 `命名检查通过（docs）`。 | 子串命中（依据 `scripts/doc-name.mjs:267`、`package.json:6`）。 |
| TC-GATE-03 | 负例 | §4-6 / 本文件 | 本文件已落盘。 | `rg -n "file:[/]{3}" docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md`；`rg -n "[A-Za-z]:\\" docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md` | 两条检索均 0 命中。 | 0 命中；本任务路径口径（spec 中的三斜杠文件链接仅作反例，不复制；依据 `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:93`）。 |
| TC-GATE-04 | 边界 | §4-6 / 覆盖账 | 本文件已落盘。 | 提取正文用例编号集合与覆盖总表编号集合，比对两者。 | 两集合相等；覆盖总表每行「覆盖点」非空并含 `H1`–`H5` 或 `§`。 | 集合差为空（依据 `docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:91`）。 |

## 4 覆盖总表（文末 §10）

完整覆盖表见文末「§10 覆盖总表」；该表每行指回 spec 节号或 H 编号。

## 5 负例与边界占比账

| 项 | 数量 | 说明 |
|---|---|---|
| 正例 | 18 | 覆盖 H1–H5 与收口判据的主路径 |
| 负例 | 17 | 参数缺失 / 互斥 / 未知参数 / 文档口径反向检查 |
| 边界 | 22 | 大小写、逗号、精确匹配、空目录、混合样本、版本过滤、n<3、待决项 |
| 合计 | 57 | 负例 + 边界 = 39，≥ 正例 18（满足「负例与边界不少于正例」） |

## 6 给开发的建议（不代表本席裁决，不改 spec / plan / 脚本）

| # | 位置 | 建议 |
|---|---|---|
| 1 | `scripts/rule-exec.mjs:901-902`、`scripts/rule-exec.mjs:327` | H2 尚未落盘：`runRecord` 的 `need` 未含 `model`，`recordExecRun` 仍 `opts.model ?? 'unknown'`。建议按 spec §3.2 实施后再跑 TC-H2-01 / TC-H2-02；是否删除库函数兜底按 §7 待决 1 单独决策。 |
| 2 | `package.json:4-34` | H4 尚未落盘：当前无 `rules:clean` 与 `rules:clean:apply`。建议按 spec §3.4 增加两条脚本（前者不带 `--yes`，后者带 `--yes`）。 |
| 3 | `skills/rule-eval/SKILL.md`、`skills/rule-eval/references/` | H5 文档口径未见落盘：检索不到「外层计时 / Measure-Command / 整模型总耗时」。建议补写「`duration_ms` 由调用方传、缺省 0；整模型总耗时无字段，须外层计时写报告正文」。 |
| 4 | `docs/superpowers/plans/2026-11-19-rule-eval-hygiene.md:5`、`docs/superpowers/plans/2026-11-19-rule-eval-hygiene.md:43-47` | plan 标注 H5 已完成，但与只读检索结果不一致；建议同步 plan 状态，避免把「未落盘」误当「已验证」。 |
| 5 | `skills/rule-eval/SKILL.md:57` | 执行度 `record` 示例仍缺 `--model`；与 spec §3.2 不一致，建议与 H2 一并补齐。 |
| 6 | `package.json:4-34` | 仓库无 `test` 脚本；TC-H2-08 若要跑单测需直接 `node --test scripts/rule-exec.test.mjs`。建议在 plan 或验证记录里写明该入口。 |

## 7 正文自检

| 项 | 结论 |
|---|---|
| 五要素齐全 | 57 条用例均填「覆盖 / 前置 / 步骤 / 预期 / 判据」，无空缺（依据本文件 §3 的 `TC-` 行，`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md:97-178`）。 |
| 覆盖可指回 | 覆盖总表 57 行，每行「覆盖点」均含 `H1`–`H5` 或 `§`，无游离用例（依据本文件 §10，`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md:239-297`）。 |
| 依据锚 | 用例判据逐条带 `path:line`；§1 列 30 条锚，来自 spec、scripts、skill、package.json、plan 多文件（依据本文件 §1，`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md:32-63`）。 |
| 术语中文解释 | §0 共 14 条，解释均非空（依据本文件 §0，`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md:13-28`）。 |
| 问题项 | 全过、无问题（本文件自身未发现五要素缺失或不可指回的用例；依据本文件 §3 与 §10，`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md:97-178`、`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md:239-297`）。 |

## 8 附录 A：本席清单自检（原文摘句，逐条非空）

| # | 条目 | 原文摘句 | 判定 |
|---|---|---|---|
| 1 | 输入空间核对 | 「范围二选一：`--all`（全量）或 `--model <modelId>[,<modelId>]`（按模型）；两者都不给直接报错。」（`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:57`） | hit |
| 2 | 状态与转移核对 | 「受影响题/任务置 `null`（待重判），`attempts` 按剩余 run 重算，`overall` 与 `statusCounts` 重算」（`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:61`） | hit |
| 3 | 失败面核对 | 「`rule-clean` 在 dry-run 下不改变任何文件；`--yes` 后保护项完好。」（`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:84`） | hit |
| 4 | 判据来源核对 | 「`duration_ms` 不是脚本测量值：`record` 只有传 `--started-at` / `--finished-at` 或 `--duration-ms` 才有非零值，否则为 `0`。」（`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:75`） | hit |
| 5 | 确定性核对 | 「默认 dry-run；`--yes` 才真删。」（`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:56`） | hit |
| 6 | 回归资产核对 | 「理解度侧已由 `scripts/rule-run.mjs` 的 `requireFlags(..., 'model', ...)` 强制，本次不重复改动。」（`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:52`） | hit |
| 7 | 判别力核对 | 「保留项（保护项，永不删）：`leaves.json`、`questions.json`、`matrix.json`、`question.md`、`tasks.json`、`eval/{cases,answers,limits}.json`」（`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:60`） | hit |
| 8 | 盲点雷达核对 | 「删空的版本目录会被清理，但 `execution/replays/superseded/README.md` 保留。」（`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:62`） | hit |
| 9 | 覆盖账核对 | 「测什么：本地模型通道是否物理关闭、模型身份是否 fail-fast、清理脚本的删除边界与保护项、快捷命令是否指向预演/真删两种模式、耗时字段的缺省与判读。」（`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:91`） | hit |
| 10 | 出题分支覆盖核对 | 「`--cache` 仅在 `--all` 下生效……`--reports` 才动 `docs/reports/evaluation/rule/*-<rule>-four-dim/`。」（`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md:58`） | hit |

## 9 附录 B：越界与附录自检

| 项 | 声明 |
|---|---|
| 越界清单 | 无（本轮写入仅限本 testcase 文件；未改 spec / plan / scripts；未运行命令；依据本文件文件头写入范围声明，`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md:5`）。 |
| 附录问题项 | 全过、无问题（本席清单 10 条原文摘句均非空，判定均为 hit；依据本文件 §8，`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md:214-227`）。 |
| 可复原性 | 不适用（无越界写入，无需复算；依据本文件 §9 越界清单行，`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md:233`）。 |

## 10 覆盖总表（文末，每行指回 spec 节号或 H 编号）

| 编号 | 覆盖点 | 类型 | 判据摘要 |
|---|---|---|---|
| TC-H1-01 | §3.1 / §4-1（H1） | 正例 | `run --models a` 首行 `未知参数：--models` |
| TC-H1-02 | §3.1 / §4-1（H1） | 正例 | 无子命令首行 `子命令只许 packet / ingest / report` |
| TC-H1-03 | §3.1（H1） | 正例 | `packet` 仍可用并写出题面 |
| TC-H1-04 | §3.1（H1） | 负例 | `run` 单独仍被拒 |
| TC-H1-05 | §3.1（H1） | 负例 | `--limit` 报未知参数 |
| TC-H1-06 | §3.1（H1） | 负例 | `packet --models` 报未知参数且不落文件 |
| TC-H1-07 | §3.1 / §4-1（H1） | 负例 | 「本机装了 Ollama」全仓 0 条 |
| TC-H1-08 | §3.1（H1） | 负例 | 报告页脚无 Ollama 路径温度字样且写新口径 |
| TC-H1-09 | §3.1（H1） | 边界 | 源码无 Ollama 链路与 `--models` / `--limit` |
| TC-H1-10 | §3.1（H1） | 边界 | 子命令大小写敏感 |
| TC-H2-01 | §3.2 / §4-2（H2） | 正例 | 缺 `--model` 退出码 2 且不建 `unknown/` |
| TC-H2-02 | §3.2（H2） | 正例 | 带 `--model X` 落盘目录与 `modelId` 均为 X |
| TC-H2-03 | §3.2（H2 回归） | 正例 | 理解度缺 `--model` 仍退出码 2 |
| TC-H2-04 | §3.2（H2） | 负例 | `--model` 缺值报错 |
| TC-H2-05 | §3.2（H2） | 负例 | 空串 `--model` 视为缺参 |
| TC-H2-06 | §3.2（H2 文档） | 负例 | 判定口径禁止 `unknown` / `auto` |
| TC-H2-07 | §3.2（H2 文档） | 边界 | 执行度示例含 `--model <modelId>` |
| TC-H2-08 | §3.2 / §7-1（H2） | 边界 | 库函数兜底二选一，CLI 必须 fail-fast |
| TC-H3-01 | §3.3 / §4-3（H3） | 正例 | dry-run 不改变文件 |
| TC-H3-02 | §3.3 / §4-4（H3） | 正例 | `--all --yes` 清空且保留 README 与两上下文文件 |
| TC-H3-03 | §3.3 / §4-5（H3） | 正例 | `--model` 只删该模型 |
| TC-H3-04 | §3.3（H3） | 正例 | 清单裁剪字段与重算正确 |
| TC-H3-05 | §3.3（H3） | 正例 | 保护项自检 9/9 |
| TC-H3-06 | §3.3（H3） | 负例 | 无 `--all` / `--model` 拒绝执行 |
| TC-H3-07 | §3.3（H3） | 负例 | `--all` 与 `--model` 互斥 |
| TC-H3-08 | §3.3（H3） | 负例 | 未知参数报错 |
| TC-H3-09 | §3.3（H3） | 负例 | 数据目录缺失报错 |
| TC-H3-10 | §3.3（H3） | 边界 | `--cache` 仅 `--all` 生效 |
| TC-H3-11 | §3.3（H3） | 边界 | 无 `--reports` 不动报告 |
| TC-H3-12 | §3.3（H3） | 边界 | `--all --reports` 删该 rule 报告目录 |
| TC-H3-13 | §3.3（H3） | 边界 | 按模型删报告并裁剪 cross-model |
| TC-H3-14 | §3.3（H3） | 边界 | 无 `--yes` 即使全开也不删 |
| TC-H3-15 | §3.3（H3） | 边界 | 删空版本目录但 base 保留 |
| TC-H3-16 | §3.3（H3） | 边界 | `--model` 大小写不敏感 |
| TC-H3-17 | §3.3（H3） | 边界 | `--model a,b` 多模型 |
| TC-H3-18 | §3.3（H3） | 边界 | 复述按 runId 精确匹配 |
| TC-H3-19 | §3.3（H3） | 边界 | 保护项缺失时打印 N/N 与缺项 |
| TC-H3-20 | §3.3（H3） | 边界 | 全量删 round / 快照但保留 contexts 与 fact-c06；按模型均不动 contexts |
| TC-H4-01 | §3.4（H4） | 正例 | `rules:clean` 值正确 |
| TC-H4-02 | §3.4（H4） | 正例 | `rules:clean:apply` 值正确 |
| TC-H4-03 | §3.4（H4） | 负例 | `rules:clean` 不含 `--yes` |
| TC-H4-04 | §3.4（H4） | 边界 | `npm run rules:clean` 只预演 |
| TC-H4-05 | §3.4（H4） | 边界 | 固定 rule 且不按模型过滤 |
| TC-H4-06 | §3.4 / §7-2（H4） | 边界 | `rules:clean:purge` 按待决处理 |
| TC-H5-01 | §3.5（H5） | 正例 | 缺省 `duration_ms` 为 0 |
| TC-H5-02 | §3.5（H5） | 正例 | 显式时长与时间差写入 `duration_ms` |
| TC-H5-03 | §3.5（H5） | 正例 | 全 0 判「未度量」 |
| TC-H5-04 | §3.5（H5） | 负例 | 非数字 `--duration-ms` 退出码 2 |
| TC-H5-05 | §3.5（H5） | 负例 | `finished < started` 退出码 2 |
| TC-H5-06 | §3.5（H5） | 边界 | 混合 0 与非 0 的统计值 |
| TC-H5-07 | §3.5（H5） | 边界 | 非当前 `specVersion` 被排除 |
| TC-H5-08 | §3.5（H5） | 负例 | 无整模型总耗时字段，文档写外层计时 |
| TC-H5-09 | §3.5（H5） | 边界 | n<3 时 p99 仅供参考 |
| TC-GATE-01 | §4-6 | 正例 | `npm run check` 末行通过 |
| TC-GATE-02 | §4-6 | 正例 | `npm run doc:name` 输出通过 |
| TC-GATE-03 | §4-6 | 负例 | 本文件无机器绝对路径锚 |
| TC-GATE-04 | §4-6 / 覆盖账 | 边界 | 正文与覆盖总表编号集合相等 |
