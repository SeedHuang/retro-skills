# `perspective` → `dimension` 改名（P4 批）—— 测试用例（testcase）

> **编写者：senior-sdet（独立上下文）**
>
> **独立性声明**：本文件由 senior-sdet 在独立会话中、仅依据原文与只读工具（Read / Glob / Grep）编写。编写者 ≠ spec 作者（未参与 `docs/superpowers/specs/2026-12-04-dimension-rename-design.md` 任何一节的撰写与修订），≠ 施工者（未改 `data/`、`src/`、`scripts/`、`output/` 任一行，未跑任何生成或门命令）。若本批由本席同一实例实施，则「编写者 ≠ 施工者」不成立，须换席复核后方可作验收依据。
>
> **受测对象（唯一）**：`docs/superpowers/specs/2026-12-04-dimension-rename-design.md`（下文简称 **spec**，行号均指该文件）。
> **上游需求源（只读）**：`docs/prd/20261203162000-agent-trigger-capability-model.md` §6.10 / §7 / §8（下文简称 **上游**，行号均指该文件）。
> **格式样板（只借鉴结构，不借鉴结论）**：`docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-testcase.md`。
> **落点**：本文件为本次唯一写入产物。
> **状态**：待执行。本席无命令权限（见 §1.1 第 4 行），本文件所有「判据」栏给的是**供施工方 / 审核方执行的命令**，不是本席的执行记录。
> **修订记录**：
> ① 2026-12-04 对齐 spec 第 2 版修订——§2 新增第 8 行（`duty.action.scope`，spec:36）、§2 第 6 行增补 `check-doc-nodes.mjs:15` 的 `TABLES`（spec:34）、§5 新增失败面第 7 条（spec:74）、§11.1 新增「动作句」一行（spec:145）、§11.3 新增「词表登记清单」一行（spec:163）、AC-06 码名由 `TRIGGER_BAD` 更正为 `TRIGGER_UNKNOWN`（spec:85、spec:162）。
> ② 2026-12-04 对齐 spec 第 3 版修订——新增 AC-11（spec:90）与 `DIMENSION_SCOPE_DRIFT`（spec:164），本文件新增 **TC-125** 覆盖，P-9 转为已关闭；因 spec 增行，本文件内全部 `spec:NN` 引用已再次按修订版重算。

---

## 0 术语表（每个术语都给中文解释）

| 术语 | 中文解释 |
|---|---|
| 维度（dimension） | 评审**看什么**的分析面向（如「成本与收益」）。本批要求它挂在**席**上（`seat.dimension`），不挂在触发器上 |
| 视角（perspective） | 「主体 × 维度」的**句子结果**（「精算 从 成本与收益 维度」）。本批要求它只作自然语言，不再作字段名 |
| 键形态命中 | 检索式带冒号的 `"dimension":`，只命中「这是一个键」。与裸串 `"dimension"` 不同，后者会命中值（`"id": "dimension"`） |
| 裸串 | 不带冒号的检索式 `"dimension"`，既命中键也命中字符串值。用它数席会多算（详见 TC-113） |
| 词表（`dimensions` / 现 `perspectives`） | 共享层里「id → 中文标签」的映射表。本批把它改名并把 11 个值去掉「视角」后缀 |
| 词表登记清单（`TABLES`） | `check-doc-nodes.mjs` 里列出「哪些共享层表参与节点检查」的数组。表名改错一个，该表就不参与检查，且不报错（静默） |
| 同字 | spec:145 对动作句的要求：「`duty.action.scope` 的取值与 `dimensions[seat.dimension]` 同字」。不是「同义」，是逐字相同 |
| 漂移（drift） | 两份本应相同的取值开始不一致。本批的漂移指 `duty.action.scope`（动作句取它，`operators.ts:1084`）与 `dimensions[seat.dimension]`（触发句取它）不再逐字相等 |
| `DIMENSION_SCOPE_DRIFT` | 漂移判据：两者逐字不等即红，11 席任一不等即整条红（spec:90、spec:164）。它是「同字」要求唯一的机判 |
| 半改名 | 数据面改了（`seat.dimension` 落地）但算子面没改（`dispatchReview` 仍读 `trigger.perspective`）。产物会出空串 / 抛错，但数据面判据全绿 |
| 换汤不换药 | 字段改名了，维度值仍是角色名换说法（`ai-engineering` → 「AI 工程」），句子依旧同义反复 |
| `DIMENSION_TAUTOLOGY` | 反例判据：维度归一化后若等于「角色名 + 通用后缀」，判红（spec:33、spec:165） |
| 归一化 | 判红前的字符串统一化（去空白、转小写等）。口径不定死，「正例不红 / 反例红」就不可复现（见 TC-117） |
| 判据失效 | 一条门在任何输入下都返回「通过」。三种常见成因：检索式写错（命不中）、扫到 0 个对象、码名不存在 |
| 门恒绿 | 门恒返回通过，人开始忽略它。本批已知三种成因：检索式绑了不存在的码名（`TRIGGER_BAD`）、词表登记清单漏改（`TABLES` 里表名未同步）、CODE 未实现但验收只查「0 命中」（TC-125 防的就是这一支） |
| 重签基线 | 产物文案变了的批次，按席重写 `jsons/<席>/_baseline.json`。只改结构、零 diff 的批次不得重签 |
| 基线说明门 | `check-baseline-note`：`_baseline.json` 相对 HEAD 有变更，但 `docs/devworkflows/**/gate-record.md` 未提到该席 id → 报 `BASELINE_NO_NOTE:<id>` |
| 夹具（fixture） | 为触发某条判据临时构造的最小输入；用 `--root` 指向临时目录，不污染仓库 |
| 回滚演练 | `git revert` 本批唯一 commit 后再跑全量门。验收的是「回得去」，不是「回得漂亮」 |
| 席（seat） | 一份 `jsons/<id>/index.json` 描述的一个角色。全仓 18 席，其中 11 席是 reviewer（本批改名面），7 席不是 |

---

## 1 交付物声明与覆盖总表

### 1.1 交付物声明（写入范围 / 越界处置 / 命令）

| # | 声明项 | 内容 |
|---|---|---|
| 1 | 本轮写入文件 | 只有 `docs/superpowers/specs/2026-12-04-dimension-rename-design-testcase.md` 一个 |
| 2 | 未写入 | 未改 spec、未改上游 PRD、未改 `data/docgen/models/agents/jsons/**`、未改 `src/docgen/**`、未改 `scripts/**`、未改 `output/**`、未写 `progress.md`、未写 `docs/devworkflows/**/gate-record.md` |
| 3 | 越界处置动作 | **0 项**。本轮无越界写入，故无越权清单、无改前/改后 sha256、无待复原文件、无复算请求 |
| 4 | 命令执行 | 本席权限为「不跑任何命令」（本席权限段原文：`跑命令：不跑任何命令`）。文件内所有命令均为**交付给施工方/审核方执行**的判据，不构成本席执行记录 |
| 5 | 事实来源 | 本文件出现的仓库事实，全部来自 Read / Glob / Grep 的只读结果，逐条落 §2 计数基线；不含任何 shell 输出 |
| 6 | 与 spec 的关系 | 本文件不内联进 spec，spec 也不引用本文件正文；只有 spec:183 一行声明了本文件的路径 |

### 1.2 覆盖总表（逐行指回 spec 节号 / AC 编号，不只写 TC 号）

| 行 | 覆盖对象（spec 节号 / AC 编号） | 覆盖 TC | 判定类型 | 覆盖了什么 |
|---|---|---|---|---|
| 1 | spec §6 AC-01（spec:80）；spec §3「输出（数据）」第 1 句（spec:50）；spec §2 #1（spec:29） | TC-101 | 正例 | `"dimension":` 键形态落在 **11** 个 `index.json`，且位置在 `seat` 块内 |
| 2 | spec §6 AC-02（spec:81）；spec §2 #1（spec:29）；spec §4 第 4 步（spec:61） | TC-102 | 正例 | `"perspective"` 在 11 席 `index.json` 归零（现状 22 处） |
| 3 | spec §6 AC-03（spec:82）；spec §2 #8（spec:36）；spec §3「输出（产物）」（spec:51） | TC-103 | 正例 | `output/agents/` 中「视角」归零（现状 33 处 = 三个来源各 11） |
| 4 | spec §6 AC-04（spec:83）；spec §11.2 模板（spec:155）；spec §11.1 词表与动作句两行（spec:146、spec:145） | TC-104 | 正例 | 11 席三句形如「做<维度>评审」，且三句的维度词都与 `dimensions[seat.dimension]` 逐字一致 |
| 5 | spec §6 AC-05 正例侧（spec:84）；spec §11.3 末行（spec:165）；上游 :430、:432 | TC-105 | 正例 | `cost-benefit` / `security`（及 `安全风险` / `交互路径与反馈` 边界）不红 |
| 6 | spec §6 AC-05 反例侧（spec:84）；spec §5 #3（spec:70）；上游 :431 | TC-106 | 负例 | `AI 工程` 必须红（换汤不换药） |
| 7 | spec §6 AC-06（spec:85）；spec §5 #2（spec:69）；spec §11.3 前两行（spec:161-162） | TC-107 | 负例 | 只改数据不改校验 → 必须全席红；改全则绿 |
| 8 | spec §6 AC-07（spec:86）；spec §11.4 末行（spec:171）；上游 :471 | TC-108 | 正例 | `prose-scan` 七码仍全 0；`coverage-matrix` 无新增 legacy 段 |
| 9 | spec §6 AC-08（spec:87）；spec §4 第 5 步（spec:62）；spec §11.4 第 1-2 行（spec:169-170）；上游 :437 | TC-109 | 正例 | 产物哈希 `changed=11`（其余 7 份不变）+ `_baseline.json` 11 席重签 |
| 10 | spec §6 AC-09（spec:88）；上游 :471 | TC-110 | 正例 | `npm run check` 末行 `check 全部通过` |
| 11 | spec §6 AC-10（spec:89）；spec §11.5（spec:175） | TC-111 | 正例 | `git revert` 后全量门仍通过 |
| 12 | spec §5 #1（spec:68）；spec §12「为什么」第 2 段（spec:181） | TC-112 | 负例 | **判据失效①**：半改名必须被句面抽查挡住（数据面判据挡不住） |
| 13 | spec §0 第 5 行（spec:14）；spec §5 #5（spec:72）；spec §2 非目标第 2 条（spec:41） | TC-113 | 边界 | **判据失效②**：问题卡 `"dimension"` 字段不得计入席数；键形态 vs 裸串对照 |
| 14 | spec §2 #8（spec:36）；spec §5 #7（spec:74）；spec §11.1 动作句行（spec:145）；spec §6 AC-03 / AC-04（spec:82-83） | TC-114 | 负例 | 漏改 `duty.action.scope` → 「视角」剩 11 处，动作句仍是旧词 |
| 15 | spec §2 #6（spec:34）；spec §11.3 词表登记清单行（spec:163）；spec §8 风险 3（spec:117）；spec §7 依据锚（spec:108） | TC-115 | 边界 | `TABLES` 改对后 `dimensions` 参与节点登记；漏改时同输入被判未登记（渲染面无差异） |
| 16 | spec §6 AC-06（spec:85）；spec §11.3 触发声明可解析行（spec:162）；spec §7 依据锚（spec:105） | TC-116 | 负例 | 制造 `seat.dimension` 解析不到 → 必须报 `TRIGGER_UNKNOWN`；沿用 `TRIGGER_BAD` 检索会恒绿（对照） |
| 17 | spec §11.3 Tautology 行（spec:165） | TC-117 | 边界 | 归一化口径（`-` / 空格 / 全角）决定正反例是否成立 |
| 18 | spec §9 第 3 条（spec:123）；上游 :449 | TC-118 | 边界 | 「通用后缀」清单两处不一致 → 同一夹具两套结论 |
| 19 | spec §9 第 2 条（spec:122）；spec §11.1 末行（spec:147） | TC-119 | 边界 | 其余 7 席不加 `dimension` 且不得被「全席必填」误伤 |
| 20 | spec §8 风险 1（spec:115）；spec §4 第 5 步（spec:62）；上游 :476 | TC-120 | 负例 | 重签基线但 `gate-record` 无该席 id → `BASELINE_NO_NOTE` 红 |
| 21 | spec §2 #3（spec:31）；spec §11.1 词表行（spec:146）；上游 :407 | TC-121 | 负例 | 只改名不换值（值仍带「视角」）→ 句面会是「成本与收益视角评审」 |
| 22 | spec §2 #1（spec:29）；spec §11.1 第 1 行（spec:144） | TC-122 | 边界 | `seat.dimension` 取值集合必须与 `shared.dimensions` 键集合逐一相等（不多不少） |
| 23 | spec §4 第 5 步（spec:62）；spec §11.4 第 2 行（spec:170） | TC-123 | 负例 | 只重签 11 席中的一部分 → `baseline:check` 必报「基线不一致」 |
| 24 | spec §6 AC-10（spec:89）；spec §11.5（spec:175） | TC-124 | 边界 | 回滚必须把「视角 33 处 / `"dimension":` 11 处」也还原，不只要求门通过 |
| 25 | spec §6 AC-11（spec:90）；spec §11.3 `DIMENSION_SCOPE_DRIFT` 行（spec:164）；spec §2 #8（spec:36）；spec §11.1 动作句行（spec:145） | TC-125 | 负例 | **漂移即红**：词表值改了、`duty.action.scope` 未跟 → 11 席任一不等必须报 `DIMENSION_SCOPE_DRIFT`；且「逐字」不含归一化 |

### 1.3 用例统计

| 类型 | 条数 | 编号 |
|---|---|---|
| 正例 | 9 | TC-101、TC-102、TC-103、TC-104、TC-105、TC-108、TC-109、TC-110、TC-111 |
| 负例 | 9 | TC-106、TC-107、TC-112、TC-114、TC-116、TC-120、TC-121、TC-123、TC-125 |
| 边界 | 7 | TC-113、TC-115、TC-117、TC-118、TC-119、TC-122、TC-124 |
| 合计 | 25 | 负例 + 边界 = **16** ≥ 正例 9（满足「负例与边界条数 ≥ 正例」） |
| AC 覆盖 | 11/11 | AC-01→TC-101、AC-02→TC-102、AC-03→TC-103、AC-04→TC-104、AC-05→TC-105/TC-106、AC-06→TC-107、AC-07→TC-108、AC-08→TC-109、AC-09→TC-110、AC-10→TC-111、AC-11→TC-125 |

> 变动说明：
> - 对齐 spec 第 2 版：TC-115 由「负例（spec 漏项）」改为「边界（漏改的可观察对照）」；TC-116 由「负例（码名不存在 → 恒绿）」改为「负例（判据：解析不到必须报 `TRIGGER_UNKNOWN`）」；TC-114 仍为负例，前提由「AC 不可达」改为「漏改第 8 项 → 视角剩 11 处」。
> - 对齐 spec 第 3 版：新增 TC-125（负例，AC-11），总数 24 → 25。

---

## 2 计数基线（每条给读数方式、复跑命令与锚）

> 口径：本席无命令权限，「本席读数方式」写实际使用的只读工具与命中位置，「复跑命令」写给审核方独立复算。两列差异本身是审计线索，不是矛盾。**范围**=仓库 `d:\Seed\retro-skills` 工作区当前快照（2026-12-04）。

| # | 事实 | 值 | 本席读数方式 | 复跑命令（审核方） | 锚 |
|---|---|---|---|---|---|
| 1 | `"perspective"` 在 `index.json` | **22 处 / 11 文件**（每席 2 处：`triggers[].perspective` 与 `args.perspective`） | Grep `"perspective"`，glob `**/index.json`，输出 `Found 22 lines`；11 个文件名均为 `reviewer-*` | `rg -n '"perspective"' data/docgen/models/agents/jsons/*/index.json` → 22 行；`(rg -l '"perspective"' data/docgen/models/agents/jsons/*/index.json \| Measure-Object).Count` → 11 | `data/docgen/models/agents/jsons/reviewer-ai/index.json:18` 原文 `"perspective": "ai-engineering",`；同文件 `:30` 原文 `"perspective": "trigger.perspective"` |
| 2 | `"dimension":` 键形态在 `index.json` | **0 个文件**（现状；目标 11） | Grep `"dimension":`，glob `**/index.json` → `No matches found` | `rg -n '"dimension":' data/docgen/models/agents/jsons/*/index.json` → 无输出 | 无命中即基线；对照项见第 3 行 |
| 3 | 裸串 `"dimension"` 在 `index.json` | **24 处 / 12 文件**（每 reviewer 席 2 处 + `reviewer-audit` 2 处） | Grep `"dimension"`，glob `**/index.json` → `Found 24 total occurrences across 12 files` | `rg -c '"dimension"' data/docgen/models/agents/jsons/*/index.json` → 12 行（11 个 reviewer 各 2，`reviewer-audit` 2） | `data/docgen/models/agents/jsons/reviewer-ai/index.json:464` 原文 `"id": "dimension",`（`outputFormat.requiredFields`）；`reviewer-audit/index.json:133` 原文 `"dimension",`（问题卡 `coversAll.values`）；`:177` 原文 `"id": "dimension"` |
| 4 | 「视角」在 `output/agents/` | **33 处 / 11 文件**（每席 3 处，**三个来源各 1**：frontmatter `description` 承 `seat.description`、`触发` 行同源、`动作` 行承 `duty.action.scope`） | Grep `视角`，glob `*.md`，`output/agents` → `Found 33 total occurrences across 11 files`；单文件逐行读得 3 行 | `rg -c "视角" output/agents/*.md` → 11 行各 3；`rg -n "视角" output/agents/reviewer-ai.md` → 3 行（`:3`、`:10`、`:11`） | `output/agents/reviewer-ai.md:3` 原文 `description: 当议长调度对 rule、skill、agents、含 AI 指令的文档做 AI 工程视角评审`；`:10`（`触发：…`，与 `:3` 同源）；`:11` 原文 `动作：对rule、skill、agents、含 AI 指令的文档做AI 工程视角评审，…` |
| 5 | 「视角」在 `index.json`（动作句来源） | **11 处 / 11 文件**（每席 1 处，全部在 `duty.action.scope`）——这是第 4 行 33 处的**第三个来源**，spec §2 #8（spec:36）已把它纳入范围 | Grep `视角`，glob `**/index.json` → `Found 11 total occurrences across 11 files` | `rg -n "视角" data/docgen/models/agents/jsons/*/index.json` → 11 行；`rg -c '"scope": "[^"]*视角"' data/docgen/models/agents/jsons/*/index.json` → 11 行各 1 | `data/docgen/models/agents/jsons/reviewer-ai/index.json:46` 原文 `"scope": "AI 工程视角",` |
| 6 | 「视角」在 `_shared.json` 词表 | **11 处**（11 个值全部以「视角」结尾） | Grep `视角`，`_shared.json` → 11 行，行号 1751-1761 | `rg -n "视角" data/docgen/models/agents/jsons/_shared.json` → 11 行 | `_shared.json:1750` 原文 `"perspectives": {`；`:1751` 原文 `"ai-engineering": "AI 工程视角",`；`:1761` 原文 `"ops": "交付运维视角"` |
| 7 | 「视角」在归属表 | **33 处**（与第 4 行一一对应） | Grep `视角`，`output/registry/attribution.json` → `33` | `rg -c "视角" output/registry/attribution.json` → 33 | `output/registry/attribution.json`（单文件 33 处，与 `output/agents/*.md` 33 处同源） |
| 8 | 产物哈希账行数 | **19 行**（18 份 agent + 1 份 rule） | Read `output-hash.txt` → `:1`-`:19`；`:1` 为 detective-observer、`:19` 为 `evidence-before-conclusion.md` | `(Get-Content docs/reports/baseline/output-hash.txt \| Where-Object { $_ -match '\S' }).Count` → 19 | `docs/reports/baseline/output-hash.txt:6` 原文 `.\output\agents\reviewer-ai.md	44A1D8EF3942159B49AE2F909CA93AF41C00943FDEADDF3E5D0DD5C7E22E2944` |
| 9 | `_baseline.json` 份数与内容面 | **18 份**；每 reviewer 席含 `perspective` 2 处、「视角」1 处 | Glob `**/_baseline.json` → 18 条；Read `reviewer-ai/_baseline.json` | `rg -l '"perspective"' data/docgen/models/agents/jsons/*/_baseline.json` → 11 文件；`rg -n "视角" data/docgen/models/agents/jsons/*/_baseline.json` → 11 行 | `data/docgen/models/agents/jsons/reviewer-ai/_baseline.json:18` 原文 `"perspective": "ai-engineering",`；`:30` 原文 `"perspective": "trigger.perspective"`；`:46` 原文 `"scope": "AI 工程视角",` |
| 10 | 码名核对：`TRIGGER_BAD` vs `TRIGGER_UNKNOWN` | 错名 `TRIGGER_BAD` **仓库 0 处**（仅旧版 spec 曾有）；真名 `TRIGGER_UNKNOWN` 实现 1 处 + skill 文档 1 处。spec 已更正（spec:85、spec:162） | Grep `TRIGGER_BAD`，`*.{ts,mjs,md,json}` 全仓 → 修订后仅本 testcase 与 spec 自身提及；Grep `TRIGGER_UNKNOWN` → 3 行，含实现行 | `rg -n "TRIGGER_BAD" src scripts skills data output` → 无输出；`rg -n "TRIGGER_UNKNOWN" src skills` → 2 行 | `src/docgen/models/agents/verify-models.ts:35` 原文 `const tb = r.triggerBad.length ? '  TRIGGER_UNKNOWN ' + r.triggerBad.join(';') : ''`；`skills/agent-modeling/references/checks.md:33` 原文 ``| `TRIGGER_UNKNOWN <id>:<x>` | 触发里的 `objects` / `perspective` / `schedule` 或触发短语未登记 |`` |
| 11 | `perspectives` 词表名的代码侧引用点 | **5 处**（4 处 TypeScript + 1 处 gate 脚本） | Grep `perspectives`，`*.{ts,mjs,json}` | `rg -n "perspectives" src scripts data/docgen/models/agents/jsons/_shared.json` → 6 行（含 `_shared.json:1750` 表头） | `src/docgen/models/agents/render/sections.ts:225` 原文 `perspectives?: Record<string, string>`；`src/docgen/models/agents/verify/checks.ts:52`；`checks.ts:484` 原文 `if (t.perspective && !sh.perspectives?.[t.perspective]) triggerBad.push(...)`；`src/docgen/models/shared/operators.ts:737` 原文 `…ctx.label('perspectives', String(ctx.resolve(String(o.perspective))))…`；`scripts/common/checks/check-doc-nodes.mjs:15` 原文 `const TABLES = ['vocab', 'actions', 'schedules', 'objectKinds', 'perspectives']` |
| 12 | `perspectives` 在 skill 文档侧引用 | **1 处** | Grep `perspectives`，`skills/` | `rg -n "perspectives" skills` → 1 行 | `skills/agent-modeling/references/model-schema.md:31` 原文 `… / objectKinds / perspectives / schedules / triggerPhrases` |
| 13 | `judgedBy` 里含 `:` 的路径是否被核存在性 | **不核**（只核 camelCase 算子 id） | Read `check-statement.mjs:64-98` | `rg -n "isOpId" scripts/common/checks/check-statement.mjs` | `scripts/common/checks/check-statement.mjs:69` 原文 `const isOpId = (id) => typeof id === 'string' && id !== '' && !id.includes(':') && /[A-Z]/.test(id)`；`:65` 注释原文 `` `judgedBy` 里的算子 id 形态：不含 `:` 且含大写（算子 id 一律 camelCase）。`` |
| 14 | 触发声明校验的三条实际判据 | 元素键 / 词表登记 / 未登记 | Read `checks.ts:480-487` | `rg -n "isElement\|triggerBad.push" src/docgen/models/agents/verify/checks.ts` | `checks.ts:482` 原文 `const isElement = t.objects \|\| t.perspective \|\| t.action \|\| t.timing \|\| t.schedule`；`:484` 原文 `if (t.perspective && !sh.perspectives?.[t.perspective]) triggerBad.push(\`${t.id}:${t.perspective}\`)` |
| 15 | 元素式触发的第二处实现（易漏） | **1 处**（`types/base.ts`） | Grep `perspective`，`src/docgen` | `rg -n "perspective" src/docgen` → 6 行 | `src/docgen/models/agents/types/base.ts:30` 原文 `const el = ['objects', 'perspective', 'scope', 'action', 'timing', 'schedule'].some((k) => k in o)` |
| 16 | 「动作」句的取值来源 | 取 `duty.action.scope`，不取 `seat.dimension` | Read `operators.ts:1084` | `rg -n "做\$\{a.scope\}" src/docgen/models/shared/operators.ts` | `src/docgen/models/shared/operators.ts:1084` 原文 ``return `动作：对${a.objects.join('与')}做${a.scope}${a.verb}，逐条给出${a.emit.join('与')}，${a.subject}写回 ${landing}。` `` |
| 17 | 共享层取表口径 | `sharedTable` 按顶层键泛取，不需要登记表名清单；**`TABLES` 只影响登记校验，不影响取表** | Read `render.ts:97-102` | `rg -n "export function sharedTable" -A 6 src/docgen/infra/render.ts` | `src/docgen/infra/render.ts:98` 原文 `export function sharedTable(shared: ValueRecord, t: string): Record<string, string> {`；`:101` 原文 `return (shared[t] ?? {}) as Record<string, string>` |
| 18 | `TABLES` 影响哪两套集合 | `sharedIdx`（`ref` 存在性）与 `vocabSet`（`term` 合法性） | Read `check-doc-nodes.mjs:18-42` + `args.ts:47-71` | `rg -n "sharedIdx\|vocabSet" scripts/common/checks/check-doc-nodes.mjs src/docgen/models/shared/args.ts` | `check-doc-nodes.mjs:26` 原文 `for (const k of Object.keys(shared[t] ?? {})) { sharedIdx.set(\`${t}.${k}\`, true); vocab.add(k) }`；`args.ts:70` 原文 ``return ctx.vocabSet?.has(v) ? [] : [`BAD_ARG:${path}`]``；`args.ts:54` 原文 ``return !ctx.shared \|\| ctx.shared.has(\`${parts[1]}.${parts[2]}\`) ? [] : [`BAD_ARG:${path}`]`` |
| 19 | 基线一致性通过输出 | `update-baseline: <n> 席一致`（失败为 `基线不一致：<席列表>`） | Read `update-baseline.ts:50-55` | `npm run agents:baseline:check` | `src/docgen/models/agents/scripts/update-baseline.ts:52` 原文 ``console.log(`update-baseline: ${seats.length} 席一致`)``；`:51` 原文 ``console.error(`基线不一致：${bad.join(',')}`)`` |
| 20 | 全量门通过输出 | 末行 `check 全部通过` | Read `check-all.mjs:806-811` | `npm run check \| Select-Object -Last 1` | `scripts/check-all.mjs:810` 原文 `console.log('check 全部通过')` |
| 21 | 基线说明门已接主干 | `baseline-note` 门在 `check` 内、且在 `model-values` 之前 | Read `check-all.mjs:760-761` | `rg -n "baseline-note" scripts/check-all.mjs` | `scripts/check-all.mjs:761` 原文 `runCheck('baseline-note', 'common/checks/check-baseline-note.mjs', /^baseline-note ok/)` |
| 22 | 11 席 `duty.action.scope` 与词表值是否逐字相等（AC-11 的起点） | **11/11 相等、0 处不等**（现状；逐席比对 scope 值与会 `perspectives` 同名值） | Grep `"scope": "[^"]*视角"`，glob `**/index.json` → 11 行；逐行与 `_shared.json:1751-1761` 同 id 值比对，11 行全部同字 | `rg -n '"scope": "[^"]*视角"' data/docgen/models/agents/jsons/*/index.json` → 11 行；`node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');const fs=require('fs');const d='./data/docgen/models/agents/jsons';let eq=0,ne=0;for(const k of fs.readdirSync(d)){const p=d+'/'+k+'/index.json';if(!fs.existsSync(p))continue;const m=require(p);const dim=m.seat?.dimension;const sc=m.duty?.action?.scope;if(!dim\|\|!sc)continue;(s.perspectives[dim]===sc?eq++:ne++)}console.log(eq,ne)"` → 期望首行 `11 0` | `data/docgen/models/agents/jsons/reviewer-ai/index.json:46` 原文 `"scope": "AI 工程视角",` 与 `data/docgen/models/agents/jsons/_shared.json:1751` 原文 `"ai-engineering": "AI 工程视角",`（同字）；另 10 席同形，例见 `reviewer-ops/index.json:44` 原文 `"scope": "交付运维视角",` 与 `_shared.json:1761` 原文 `"ops": "交付运维视角"` |
| 23 | `DIMENSION_SCOPE_DRIFT` 是否已实现 | **src / scripts 0 处**（现状：仅在 spec 2 行与 plan 1 行出现，属待实现的新码） | Grep `DIMENSION_SCOPE_DRIFT`，全仓 `*.{ts,mjs,md,json}` → 3 行，均在 `docs/` 下（spec:`:90`、`:164`，plan:`:35`）；`src`、`scripts` 0 行（另单独 Grep `DIMENSION` 于 `checks.ts` → `No matches found`） | `rg -n "DIMENSION_SCOPE_DRIFT" src scripts` → 无输出；`rg -n "DIMENSION_SCOPE_DRIFT" docs` → 3 行 | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:164` 原文 `| DIMENSION_SCOPE_DRIFT | 新增 | duty.action.scope 与 sh.dimensions[seat.dimension] 逐字不等 → 红。…`；实现面待落地，故 TC-125 把「码存在」本身列为前置判据 |

---

## 3 测试用例

> 每条五要素齐（覆盖 / 前置 / 步骤 / 预期 / 判据）+ 给开发的建议。除 TC-119 用 7 席样本外，凡需改动仓库文件才能触发的用例，一律要求用 `--root <临时目录>` 的夹具形态执行，不污染工作区（`update-baseline.ts:24` 原文 `const root = resolve(val('--root') || REPO)`）。

### TC-101 `"dimension":` 键形态落 11 席（AC-01）
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 覆盖 | spec §6 AC-01（spec:80 原文 `键形态命中 **11** 个 index.json`）；spec §3 输出（数据）（spec:50）；spec §2 #1（spec:29）；spec §11.1 第 1 行（spec:144） |
| 前置 | 本批第 1–4 步已完成（`seat.dimension` 落地、`triggers[].perspective` 删除）；工作区干净 |
| 步骤 | 1) 数键形态命中文件数；2) 数命中处数；3) 抽读 `reviewer-ai/index.json` 的 `seat` 块与 `triggers[0]` 块 |
| 预期 | 命中 **11 个文件**、**11 处**（每席 1 处，且位于 `seat` 对象内、不在 `triggers[*]` 内）；`reviewer-ai` 的 `seat.dimension` 为 `"ai-engineering"`（id 保留，值换中文），`triggers[0]` 内不再有 `perspective` 键 |
| 判据 | `(rg -l '"dimension":' data/docgen/models/agents/jsons/*/index.json \| Measure-Object).Count` → **11**；`rg -c '"dimension":' data/docgen/models/agents/jsons/*/index.json` → 11 行各 1。位置判据：`rg -n -B 6 '"dimension":' data/docgen/models/agents/jsons/reviewer-ai/index.json` 的上下文必须含 `"display": "AI"` 或 `"artifacts"`（属 `seat` 块），上下文**不得**含 `"kind": "dispatch"`（属触发器块，spec:29 要求把键从触发器上删掉） |
| 给开发的建议 | 只数「11 个文件」不够：把键放在 `triggers[]` 里也能凑够 11 个文件。加一条「`"dimension":` 与 `"triggers"` 之间不得夹同一个对象的闭合」的位置断言，否则 AC-01 会被「位置放错但数量对」骗过 |

### TC-102 `"perspective"` 在 11 席 `index.json` 归零（AC-02）
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 覆盖 | spec §6 AC-02（spec:81 原文 `命中 **0**`）；spec §2 #1（spec:29）；spec §3（spec:50 原文 `22 处全部属本批改名面`）；spec §4 第 4 步（spec:61） |
| 前置 | TC-101 已过；现状基线见 §2 第 1 行（22 处 / 11 文件） |
| 步骤 | 1) 全量检索 `"perspective"`；2) 检索 `_shared.json` 的 `perspectives` 表头；3) 检索 `src/` 与 `scripts/` 的 `perspectives`/`perspective` 残留 |
| 预期 | ① `index.json` 面 0 命中；② `_shared.json` 不再有 `"perspectives":` 表头，改为 `"dimensions":`；③ 代码面残留 0（`sections.ts:225`、`checks.ts:52/150/482/484`、`operators.ts:722/727/737`、`types/base.ts:30`、`check-doc-nodes.mjs:15` 全部切到新名） |
| 判据 | `rg -n '"perspective"' data/docgen/models/agents/jsons/*/index.json` → **无输出**；`rg -n '"perspectives":' data/docgen/models/agents/jsons/_shared.json` → 无输出；`rg -n "perspective\|perspectives" src/docgen scripts/common/checks/check-doc-nodes.mjs` → 无输出。三面缺一不算过：只做 ① 会把「数据改名、算子仍读旧键」漏成绿（见 TC-112） |
| 给开发的建议 | AC-02 的措辞只点了 `index.json`，但真正的回归风险在代码面。建议把「`src/` 与 `scripts/` 面 `perspective` 归零」提升为独立条件写入 AC，否则 `operators.ts:737` 的 `ctx.label('perspectives', …)` 可以带着旧名一直跑下去（取不到就印 id） |

### TC-103 `output/agents/` 中「视角」归零（AC-03）
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 覆盖 | spec §6 AC-03（spec:82 原文 `命中 **0**（现状 33 处）`）；spec §2 #8（spec:36 原文 `不改它，第三句仍印「视角」，AC-03 / AC-04 不可能成立`）；spec §3 输出（产物）（spec:51）；spec §11.2 模板（spec:155）；上游 :408 |
| 前置 | `npm run agents:generate` 已跑；§2 第 4-5 行基线（产物 33 处 / `index.json` 11 处）已记 |
| 步骤 | 1) 检索 `output/agents/` 的「视角」；2) 检索 `output/registry/attribution.json` 的「视角」；3) 抽读 3 席产物首 12 行；4) 逐来源核对（description 两句 / 触发 / 动作） |
| 预期 | ① `output/agents/` 0 命中；② 归属表 0 命中（同一批句子换文本，句数可增但不许残留旧词）；③ 抽读的 3 席（`reviewer-ai`、`reviewer-actuary`、`reviewer-qa`）首 12 行内无「视角」；④ 三个来源都改到位：`seat.description`、`dispatchReview` 的词表取值、`duty.action.scope` |
| 判据 | `rg -c "视角" output/agents/` → 无输出（0）；`rg -c "视角" output/registry/attribution.json` → 0；`rg -n "视角" output/agents/reviewer-ai.md output/agents/reviewer-actuary.md output/agents/reviewer-qa.md` → 无输出。**逐来源判据**：改前 `rg -n "视角" output/agents/reviewer-ai.md` 命中 3 行且分别落在 `description:`、`触发：`、`动作：` 三行（§2 第 4 行）；改后该命令无输出，三条来源同批归零。**注意**：本条只判词面归零，不判句子里的维度词是否正确（那是 TC-104），也不判两处取值是否一致（那是 TC-125） |
| 给开发的建议 | 33 处来自三个来源（§2 第 4 行），只改前两个来源会留下「动作」行 11 处（TC-114 就是这条的负例）。建议把本条写成「3 条来源 × 11 席 = 33 → 0」的账，而不是一句「视角归零」：账能指出漏了哪一源 |

### TC-104 11 席三句形如「做<维度>评审」且维度词逐字一致（AC-04）
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 覆盖 | spec §6 AC-04（spec:83 原文 `11 席三句形如「做<维度>评审」，且维度词与 _shared.json 的 dimensions[seat.dimension] 逐字一致`）；spec §11.2 模板（spec:155）；spec §11.1 词表行（spec:146）；spec §11.1 动作句行（spec:145 原文 `duty.action.scope 由「X 视角」换成维度词，取值与 dimensions[seat.dimension] 同字`）；上游 :414-426（11 席维度词表） |
| 前置 | TC-101 / TC-102 / TC-103 已过；`dimensions` 词表 11 项已换成上游维度词；11 席 `duty.action.scope` 已换成维度词 |
| 步骤 | 1) 读 `_shared.json` 的 `dimensions` 11 项；2) 逐席抽 `seat.dimension`、`duty.action.scope` 与产物三句；3) 逐字比对「产物里的维度词 = `dimensions[seat.dimension]`」；4) 单独核对动作句的维度词是否与词表**同字** |
| 预期 | 每席 3 句都用同一个维度词，且与词表值逐字一致（空格、字序、标点全同）。预期对照（id 保留、值取上游 :414-426）：`cost-benefit`→`成本与收益`、`security`→`安全风险`、`ai-engineering`→`模型行为与提示质量`、`product`→`需求覆盖与用户价值`、`interaction`→`交互路径与反馈`、`ui`→`视觉一致性`、`frontend`→`渲染性能与可维护性`、`backend`→`接口契约与数据一致性`、`reader`→`可读性与信息密度`、`qa`→`可测性与覆盖`、`ops`→`部署与可运维性` |
| 判据 | 逐席：`rg -n "做.{2,20}评审" output/agents/reviewer-ai.md` → 3 行（1 条 frontmatter `description`、1 条 `触发：`、1 条 `动作：`），且三行里的中文字串都等于 `dimensions['ai-engineering']` 的值。动作句专项：`rg -n "动作：.*做模型行为与提示质量评审" output/agents/reviewer-ai.md` → 1 行（该来源是 `duty.action.scope`，见 §2 第 16 行）。批量：`node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');console.log(Object.keys(s.dimensions).length, Object.values(s.dimensions).filter(v=>v.includes('视角')).length)"` → 期望首行 `11 0`。反向：`rg -n "视角评审" output/agents/` → 无输出。一致性面另由 TC-125 的机判兜底 |
| 给开发的建议 | spec §2 #8 与 §11.1 动作句行已把 `scope` 纳入，三句现在**可以**同时一致；但这靠的是两处独立取值（`dimensions[...]` 与 `seat.duty.action.scope`）恰好同字。AC-11 落地后由 `DIMENSION_SCOPE_DRIFT` 兜住（TC-125）；若码未落地，本条的逐字比对是唯一防线 |

### TC-105 `DIMENSION_TAUTOLOGY` 正例侧：真维度不红（AC-05）
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 覆盖 | spec §6 AC-05 正例侧（spec:84 原文 `正例（cost-benefit/security）不红`）；spec §11.3 Tautology 行（spec:165 原文 `安全+安全风险、交互+交互路径与反馈 不红`）；上游 :430、:432 |
| 前置 | `DIMENSION_TAUTOLOGY` 已实现并接入 `verify`；夹具 `--root` 目录可写 |
| 步骤 | 1) 用仓内真实 11 席跑一遍校验，看是否误红；2) 构造两个边界夹具：`display:"安全"`+`dimension:"security"`（值 `安全风险`）、`display:"交互"`+`dimension:"interaction"`（值 `交互路径与反馈`） |
| 预期 | 真实 11 席全部不报 `DIMENSION_TAUTOLOGY`；两个边界夹具也不报（后缀不是通用词，是实质限定） |
| 判据 | `npm run agents:verify` 输出中 `rg -c "DIMENSION_TAUTOLOGY"` → 0；夹具：`node src/docgen/models/agents/scripts/update-baseline.ts --seat reviewer-security --check --root <夹具根>` 退出码 0 且输出不以 `基线不一致` 开头（`update-baseline.ts:51` 原文 ``console.error(`基线不一致：${bad.join(',')}`)``）。夹具构造点见 `data/docgen/models/agents/jsons/reviewer-security/index.json`（`display` 与 `dimension` 两个字段）与 `_shared.json:1759` 原文 `"security": "安全风险视角",` |
| 给开发的建议 | 正例侧要覆盖「包含但不等」的三种形态：`安全`+`安全风险`、`交互`+`交互路径与反馈`、`UI`+`视觉一致性`。只测前两个会漏掉「大小写 + 英文席名」这一支（`display` 是 `UI` 全大写） |

### TC-106 `DIMENSION_TAUTOLOGY` 反例侧：`AI 工程` 必须红（AC-05）
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 覆盖 | spec §6 AC-05 反例侧（spec:84 原文 `反例（AI 工程）红`）；spec §5 #3（spec:70 原文 `维度写成角色复述（ai-engineering）`）；spec §11.3 Tautology 行（spec:165）；上游 :431 原文 `反例：AI 席 display: "AI" + dimension: "ai-engineering" → 归一化后「AI 工程」= 角色名 + 通用后缀「工程」，DIMENSION_TAUTOLOGY 红` |
| 前置 | 夹具：`reviewer-ai` 的 `seat.display` 保持 `AI`（`reviewer-ai/index.json:7` 原文 `"display": "AI",`），`dimensions['ai-engineering']` 改回 `AI 工程视角` 或 `AI 工程` |
| 步骤 | 1) 用夹具跑 verify；2) 看是否出现 `DIMENSION_TAUTOLOGY`；3) 再跑 `agents:generate`，看产物句子是否印出同义反复 |
| 预期 | 校验红（码出现、退出码非 0）；产物句子形如「做 AI 工程评审」（同义反复）可被肉眼识别为反例证据 |
| 判据 | `npm run agents:verify` 退出码非 0 且输出含 `DIMENSION_TAUTOLOGY`；定位锚：`reviewer-ai/index.json:7`（`display`）+ `_shared.json:1751`（`"ai-engineering": "AI 工程视角"`）。**判据失效判读**：若码实现成「比对 id 字符串」（`ai-engineering` vs `ai`）则永不红——见 TC-117 |
| 给开发的建议 | 反例必须在**归一化之后**比对，且归一化要吃下三种输入形态：中文值（`AI 工程`）、带后缀旧值（`AI 工程视角`）、id 形态（`ai-engineering`）。只测第一种会让后两种在上线后才暴露 |

### TC-107 只改数据不改校验 → 必须全席红（AC-06）
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 覆盖 | spec §6 AC-06（spec:85 原文 `模型校验全绿（verify-models 无 TRIGGER_UNKNOWN / 无未知键）`）；spec §5 #2（spec:69 原文 `只改数据没改校验`）；spec §11.3 前两行（spec:161-162）；spec §4 第 3 步（spec:60） |
| 前置 | 夹具：11 席数据已改（`seat.dimension` 有、`triggers[].perspective` 无），但 `checks.ts:482/484` 未改（仍读 `t.perspective` / `sh.perspectives`） |
| 步骤 | 1) 在夹具上跑 verify；2) 记录报出的码与席数；3) 再把校验同步切换后复跑 |
| 预期 | 半改状态：11 席全部报红（因为 `isElement` 判定退化 + 词表键不存在），码为触发类未登记；同步切换后：全绿、0 报红 |
| 判据 | 半改：`npm run agents:verify` 退出码非 0，且输出含 `TRIGGER_UNKNOWN`（§2 第 10 行：真实码名，见 `verify-models.ts:35`），报红席数 = 11。改全：输出不含 `TRIGGER_UNKNOWN`、不含 `UNKNOWN_` 前缀码，退出码 0。对照：同一次红态输出用 `TRIGGER_BAD` 检索必为 0 命中——这也是为什么 AC-06 的码名必须是 `TRIGGER_UNKNOWN`（TC-116） |
| 给开发的建议 | 「全席红」是这条用例的价值：它证明校验没有退化成「什么都不查」。如果半改状态只红 1–2 席或干脆全绿，说明 `checks.ts:482` 的 `isElement` 已经把所有触发器判成非元素式，`triggerBad` 分支被绕过 |

### TC-108 `prose-scan` 七码仍全 0 且 `coverage-matrix` 无新增 legacy 段（AC-07）
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 覆盖 | spec §6 AC-07（spec:86）；spec §11.4 末行（spec:171 原文 `prose-scan 七码仍全 0`）；上游 :471 |
| 前置 | 本批全部改动已落地并重生成产物 |
| 步骤 | 1) 跑散文七码；2) 跑覆盖矩阵；3) 与上一批的 legacy 格数对比 |
| 预期 | 七码计数全 0；`coverage-matrix` 的 `legacy 段` 格数不因本批增加（本批只改句子文本，不改段树） |
| 判据 | `node scripts/common/checks/prose-scan.mjs --check` → 通过行（`prose-scan.mjs:487` 的 `prose-scan ok（…）` 形态）；`npm run coverage:matrix` → 末行形如 `coverage-matrix ok（18 席 / 1 条 rule；legacy 段 <n> 格；…）`（`coverage-matrix.mjs:134`），`<n>` 与改前一致。等价主入口：`npm run check` 中 `expressiveness` 门通过行（`check-all.mjs:780`） |
| 给开发的建议 | 本批不新增段，所以这条本质是「没顺手搞坏别的」。要求施工方在动手前先存一份 `coverage:matrix` 输出，改后贴 diff——否则「<n> 未变」无法证明 |

### TC-109 产物哈希 `changed=11` 且 `_baseline.json` 11 席已重签（AC-08）
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 覆盖 | spec §6 AC-08（spec:87 原文 `产物哈希 diff = 11 席（其余 7 份不变），且 _baseline.json 11 席已重签`）；spec §11.4 第 1-2 行（spec:169-170）；spec §4 第 5 步（spec:62）；上游 :437 原文 `属文案 + 字段重命名批` |
| 前置 | 施工前已存 `output` 全量哈希快照（19 行，§2 第 8 行）；基线未重签 |
| 步骤 | 1) 施工前 `Get-FileHash` 存 `tmp/hashes/before.json`；2) 改动后 `npm run agents:generate`；3) 再取哈希存 `after.json`；4) `Compare-Object` 数变化份数；5) 重签 11 席基线；6) 复验基线一致 |
| 预期 | 变化的 **11 份**恰为 11 个 `reviewer-*.md`；其余 **7 份** agent 产物 + **1 份** rule 产物哈希**不变**；`_baseline.json` 11 席变更、7 席不变；`baseline:check` 输出 `18 席一致` |
| 判据 | `Compare-Object` 的 `=>`（after 侧）条数 = 11，且文件名全部匹配 `reviewer-(actuary\|security\|ai\|product\|interaction\|ui\|frontend\|backend\|reader\|qa\|ops)\.md`；`npm run agents:baseline:update -- --seat <11 席>` 后 `npm run agents:baseline:check` → 末行 `update-baseline: 18 席一致`（`update-baseline.ts:52`）；`rg -l '"perspective"' data/docgen/models/agents/jsons/*/_baseline.json` → 无输出。补充：`rg -c "视角" data/docgen/models/agents/jsons/*/_baseline.json` → 0（`scope` 也在基线里，见 §2 第 9 行） |
| 给开发的建议 | `changed=11` 有三个失败方向要分开抓：0（漏跑/改错目录）、19（多改，含 rule 卡或 7 席）、12（把 `reviewer-audit` 也改了）。建议写成三条断言而不是一条「等于 11」，否则 12 与 19 都只报「不等于 11」，看不出方向 |

### TC-110 全量门末行 `check 全部通过`（AC-09）
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 覆盖 | spec §6 AC-09（spec:88 原文 `npm run check 末行 check 全部通过`）；spec §4 第 5 步（spec:62）；上游 :471 |
| 前置 | TC-101～TC-109 已过；工作区为本批最终态 |
| 步骤 | 1) 跑全量门；2) 只看末行；3) 若失败，抓 `check 未通过` 之前的门名 |
| 预期 | 末行严格等于 `check 全部通过` |
| 判据 | `npm run check` 的输出末行 = `check 全部通过`（`check-all.mjs:810` 原文 `console.log('check 全部通过')`）；失败时末行是 `check 未通过`（`check-all.mjs:807` 原文 `console.error('check 未通过')`）。**不许**用「退出码 0」单判：`check-all.mjs` 用 `process.exitCode` 而非 `process.exit`（`check-all.mjs:808` 注释原文 `不要 process.exit(1)：管道/CI 下会截断 stdout，正好隐藏要报的 findings`），只看退出码会丢掉 findings |
| 给开发的建议 | 把「末行文本」写进 CI 断言。这是本仓既有的通过口径，退出码口径在这里被作者显式放弃过 |

### TC-111 回滚演练：`git revert` 后全量门仍通过（AC-10）
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 覆盖 | spec §6 AC-10（spec:89）；spec §11.5（spec:175 原文 `回滚 = git revert <sha> + 重生成 + index:write + npm run check`） |
| 前置 | 本批唯一 commit 已提交；`git status` 干净 |
| 步骤 | 1) 记录 commit sha；2) `git revert <sha>`；3) 重生成产物；4) `npm run index:write`；5) 跑全量门 |
| 预期 | revert 无冲突；重生成后产物回到改前内容；全量门末行 `check 全部通过` |
| 判据 | `git revert <sha>` 退出码 0 且工作区无冲突标记；`npm run check` 末行 `check 全部通过`（`check-all.mjs:810`）。**补强**：还要核 `rg -c "视角" output/agents/*.md` 回到 11 行各 3（§2 第 4 行基线），`rg -l '"dimension":' …/index.json` 回到 0（§2 第 2 行基线）——见 TC-124 |
| 给开发的建议 | 「revert 后门通过」不等于「revert 后回到原样」：门只证明当下自洽，不证明内容还原。把 TC-124 的两条计数一起写进演练记录，否则回滚可能停在「又是一套新文本但自洽」的状态 |

### TC-112 判据失效①：半改名（数据改了算子没改）必须被句面抽查挡住
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 覆盖 | spec §5 #1（spec:68 原文 `半改名：数据改了、算子仍读 trigger.perspective` / 症状 `产物句子空或抛错` / 挡住它的判据 `AC-04（句面逐席抽查）+ attribution 归属表非空`）；spec §12 第 2 段（spec:181 原文 `最容易出的是**半改名**（数据改了算子没改）和**换汤不换药**（维度仍写角色名）`） |
| 前置 | 夹具：11 席数据已改（删 `triggers[].perspective`、加 `seat.dimension`、`args` 改 `dimension: "seat.dimension"`），但 `operators.ts:724-730` 仍声明 `perspective` 为必填 path、`:737` 仍 `ctx.resolve(String(o.perspective))` |
| 步骤 | 1) 只跑数据面判据（TC-101 / TC-102）；2) 跑生成；3) 看产物句子；4) 跑归属表；5) 判断数据面判据是否「全绿」 |
| 预期 | 数据面判据**全绿**（`"dimension":` 11 文件、`"perspective"` 0）——这正是本条的要点：数据面挡不住半改名。产物侧：句子缺维度词（印出 `undefined` 或空）或生成抛错；归属表该句无承载者或句数下降 |
| 判据 | 必须靠句面，不能靠键面。`rg -n "做.{0,4}评审" output/agents/reviewer-*.md` → **0 命中**即红；`rg -n "undefined\|NaN\|\[object Object\]" output/agents/reviewer-*.md` → 有命中即红；`npm run attribution:write` 输出行（`attribution.mjs:132` 形态 `attribution ok（<n> 份产物 / <m> 句 / <k> 句有承载者；已写入 <p>）`）中 `<k>` 不得低于改前值。反向自证：`rg -n "perspective" src/docgen/models/shared/operators.ts` → 有命中即证明算子面未改名（`:727` 原文 `perspective: { type: 'path', required: true }, // trigger.perspective`） |
| 给开发的建议 | 这条用例存在的意义是**否定一个判据组合**：AC-01 + AC-02 同时绿，半改名依然是绿的。建议在批内验收单里把「句面 11 席逐席抽查」列为独立门（不是抽查、是全查），并附 `attribution` 句数前后值。只写「产物句子变」不够——变空也算变 |

### TC-113 判据失效②：问题卡 `"dimension"` 字段不得计入席数（键形态 vs 裸串对照）
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 覆盖 | spec §5 #5（spec:72 原文 `把问题卡 "dimension" 当席维度` / 症状 `席数误判 12，门恒绿` / `AC-01 只认键形态 "dimension":`）；spec §0 第 5 行（spec:14 原文 `裸串会撞上问题卡字段，把 12 当席数`）；spec §2 非目标第 2 条（spec:41） |
| 前置 | 现状基线见 §2 第 2、3 行：键形态 **0** 文件、裸串 **24 处 / 12 文件**；`reviewer-audit` 的裸串 2 处属问题卡字段 |
| 步骤 | 1) 用键形态数；2) 用裸串数；3) 逐条读裸串命中位置，判断它是不是席维度；4) 本批完成后再用两种口径各数一次 |
| 预期 | 键形态：改前 **0**、改后 **11**（正解）；裸串：改前 **24 处 / 12 文件**、改后 **35 处 / 12 文件**（11 席各 3 处 = 33 + `reviewer-audit` 2 处）。两种口径的文件数差 **1**，差的正是 `reviewer-audit`；若把裸串当席数，会把 12 当 11 的对错判据，导致「永远不等于 11」而被人手改成 12 放行 |
| 判据 | 键形态：`(rg -l '"dimension":' data/docgen/models/agents/jsons/*/index.json \| Measure-Object).Count` → **11**。裸串：`rg -c '"dimension"' data/docgen/models/agents/jsons/*/index.json` → **12 行**。归属核对：`reviewer-audit` 的裸串位置为 `reviewer-audit/index.json:133` 原文 `"dimension",`（在 `observable.coversAll.values` 内）与 `:177` 原文 `"id": "dimension"`（问题卡字段），两处均落在 **`reviewer-audit`**——它在本批**非目标**（spec:41 原文 `不动问题卡字段：reviewer-audit/index.json 的 "id": "dimension" 与 "dimension", 属 issue-card 字段，本批一行不改`）。因此本批的席数判据只能取键形态 |
| 给开发的建议 | 把两种检索式同时写进验收脚本并断言「差 = 1」，比单独断言「键形态 = 11」更有判别力：一旦有人把 `reviewer-audit` 也改了，差值会变 0，两种口径同时报错。另注意 `reviewer-ai/index.json:464` 原文 `"id": "dimension",` 也是裸串（`outputFormat.requiredFields`），它属 reviewer 席但**不是** `seat.dimension`——裸串连「11 席内部」都分不清 |

### TC-114 漏改 `duty.action.scope`：动作句仍是旧词，`视角` 剩 11 处
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 覆盖 | spec §2 #8（spec:36 原文 `11 席 duty.action.scope 现值是「X 视角」…不改它，第三句仍印「视角」，AC-03 / AC-04 不可能成立`）；spec §5 #7（spec:74 原文 `只改词表与触发器，漏 duty.action.scope` / 症状 `动作句仍印「AI 工程视角」，视角 剩 11 处`）；spec §11.1 动作句行（spec:145）；spec §6 AC-03（spec:82）、AC-04（spec:83） |
| 前置 | 夹具：按 spec §2 #1–#7 与 §11.1 前三行施工（数据字段、句子引用、词表、算子、校验、类型与登记、产物基线准备），**唯独不动** §2 #8 的 `duty.action.scope` |
| 步骤 | 1) 在该夹具上 `npm run agents:generate`；2) 跑 TC-101 / TC-102（应绿）；3) 跑 TC-103 的计数；4) 定位残留「视角」落在哪一行、哪个字段；5) 补改 `scope` 为维度词后复跑 |
| 预期 | ① TC-101 / TC-102 绿；② TC-103 红：`视角` 剩 **11 处**（每席 1 处），且唯一命中的是 `动作` 行；③ 该行为「做AI 工程视角评审」；④ 补改 `scope` 后 `视角` 归 0、动作句变「做模型行为与提示质量评审」 |
| 判据 | `rg -c "视角" output/agents/*.md` → 11 行各 **1**（改前各 3，§2 第 4 行）；`rg -n "视角" output/agents/reviewer-ai.md` → 唯一命中行以 `动作：` 开头（另两行已无「视角」）。双锚定位：`data/docgen/models/agents/jsons/reviewer-ai/index.json:46` 原文 `"scope": "AI 工程视角",`；`src/docgen/models/shared/operators.ts:1084` 原文含 `${a.scope}`（动作句直接取 scope，不经 `dimensions` 词表）。补改后：`rg -n "视角" output/agents/` → 无输出，且 `rg -n "动作：.*做模型行为与提示质量评审" output/agents/reviewer-ai.md` → 1 行 |
| 给开发的建议 | spec:145 要求 `scope` 与 `dimensions[seat.dimension]` **同字**，AC-11 已把它落成机判 `DIMENSION_SCOPE_DRIFT`（spec:90、spec:164），本条与该机判是同一失败面的两面（本条看句面、TC-125 看码）。实施时注意：只要 `scope` 补成「词表值的逐字复制」两条同时绿；若补成「同义改写」，本条绿而 TC-125 红——这正是 AC-11 要抓的差 |

### TC-115 `TABLES` 改对后 `dimensions` 参与节点登记；漏改则可观察对照
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 覆盖 | spec §2 #6（spec:34 原文 `scripts/common/checks/check-doc-nodes.mjs:15 的 TABLES 词表清单（'perspectives' → 'dimensions'，漏改则词表登记静默失效）`）；spec §11.3 词表登记清单行（spec:163 原文 `TABLES 里 'perspectives' 换 'dimensions'；漏改则共享层多出的 dimensions 不参与节点检查（静默失效）`）；spec §8 风险 3（spec:117）；spec §7 依据锚（spec:108） |
| 前置 | `_shared.json` 表头已改 `dimensions`；准备两份夹具（A：`TABLES` 含 `'dimensions'`；B：`TABLES` 仍含 `'perspectives'`）；夹具里除现有 11 席外，再加一个**登记校验**形态的节点——即通过 `term` 形态引用维度 id（如 `cost-benefit`），这样 `TABLES` 的差异才会落到 findings 上（现有 `seat.dimension` 是 `path` 形态，不经过 `TABLES`，见 §2 第 18 行） |
| 步骤 | 1) 核 `TABLES` 实际内容；2) A、B 两份夹具各跑一次 `node scripts/common/checks/check-doc-nodes.mjs --root <夹具根>`；3) 比对两份 findings 的差集；4) 两份夹具各跑一次 `agents:generate`，比对出句文本 |
| 预期 | ① A（改对）：`cost-benefit` 被判为**已登记**，无 `BAD_ARG`；② B（漏改）：同一输入被判**未登记**（`BAD_ARG`），即把合法值判成非法——这是「TABLES 少一张表」的可观察后果；③ 两份夹具的**出句文本完全相同**（`sharedTable` 按顶层键泛取，§2 第 17 行），所以「产物面无差异、登记面有差异」正是「静默」的含义；④ 现状 11 席在两份夹具下 findings 相同（因为走 `path` 不走 `term`/`ref`），故漏改现在**不会**让门报红 |
| 判据 | 静态：`rg -n "'dimensions'" scripts/common/checks/check-doc-nodes.mjs` → 1 行（`check-doc-nodes.mjs:15`）；`rg -n "'perspectives'" scripts/common/checks/check-doc-nodes.mjs` → 无输出。对照现象锚：`check-doc-nodes.mjs:26` 原文 `for (const k of Object.keys(shared[t] ?? {})) { sharedIdx.set(\`${t}.${k}\`, true); vocab.add(k) }`（表名不在 `TABLES` 则该表两个集合都空）+ `args.ts:70` 原文 ``return ctx.vocabSet?.has(v) ? [] : [`BAD_ARG:${path}`]`` + `args.ts:54`（`ref` 同源判断）+ `render.ts:101`（取表不受 `TABLES` 影响）。判读：A 无 finding、B 有 `BAD_ARG` 即夹具有效；两份出句若出现差异，说明有人把 `TABLES` 用在了渲染路径上（与 §2 第 17 行基线下不符，需复核） |
| 给开发的建议 | 这条之所以是「边界」而不是「负例」：漏改现在**不会**红，靠门判不出来，只能静态核 + 夹具对照。建议把 `TABLES` 改成从 `Object.keys(_shared.json)` 派生（排除 `vocab`/`timing`），再加一条「`TABLES` 与共享层顶层词表差集为空」的静态断言，把「改名必漏一张表」变成必红。同源的文档侧残留：`skills/agent-modeling/references/model-schema.md:31` 仍列 `perspectives`（§2 第 12 行），不在本批验收范围，但应登记 |

### TC-116 `seat.dimension` 解析不到 → 必须报 `TRIGGER_UNKNOWN`
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 覆盖 | spec §6 AC-06（spec:85 原文 `模型校验全绿（verify-models 无 TRIGGER_UNKNOWN / 无未知键）`）；spec §11.3 触发声明可解析行（spec:162 原文 `改读 sh.dimensions[seat.dimension]；解析不到 → TRIGGER_UNKNOWN（码名见 verify-models.ts:35）`）；spec §7 依据锚（spec:105）；spec §5 #2（spec:69） |
| 前置 | 夹具：某席 `seat.dimension` 写一个词表里没有的 id（如 `model-behavior`），其余不动；§2 第 10 行基线：`TRIGGER_BAD` 仓库 0 处、`TRIGGER_UNKNOWN` 实现 1 处 |
| 步骤 | 1) 用夹具跑 verify；2) 记录输出码名与消息正文；3) 用 `TRIGGER_BAD` 与 `TRIGGER_UNKNOWN` 两种检索式各查一次同一份输出；4) 把夹具 id 改回词表内的值复跑 |
| 预期 | ① 首次红：退出码非 0，输出含 `TRIGGER_UNKNOWN`，消息正文带「触发 id:取值」以定位；② 同一份输出用 `TRIGGER_BAD` 检索 → **0 命中**（这就是「沿用错码名会恒绿」的对照：码名写错时，红态也会被读成绿）；③ 改回后绿，`TRIGGER_UNKNOWN` 0 次 |
| 判据 | 红态：`npm run agents:verify` 退出码非 0，且输出含 `TRIGGER_UNKNOWN`（`src/docgen/models/agents/verify-models.ts:35` 原文 `const tb = r.triggerBad.length ? '  TRIGGER_UNKNOWN ' + r.triggerBad.join(';') : ''`）；对照：对同一份输出 `rg -c "TRIGGER_BAD"` → 0。绿态：输出 `rg -c "TRIGGER_UNKNOWN"` → 0 且退出码 0。文档锚：`skills/agent-modeling/references/checks.md:33` 原文 ``| `TRIGGER_UNKNOWN <id>:<x>` | 触发里的 `objects` / `perspective` / `schedule` 或触发短语未登记 |`` |
| 给开发的建议 | 验收脚本请直接绑 `TRIGGER_UNKNOWN`。另外要求 `checks.ts:484` 的 `triggerBad.push(...)` 保留「id:取值」两段：只有码名没有定位，红态只能证明「有人红了」，不能指出哪一席哪一个值——而本批要漏的正是「某一席的维度 id 拼错」 |

### TC-117 归一化口径决定正反例是否成立
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 覆盖 | spec §11.3 Tautology 行（spec:165 原文 `维度归一化（去空白、转小写）后，若 = seat.display 归一化 + 通用后缀之一 → 红`）；上游 :431（`ai-engineering` 需被归一化成「AI 工程」才能判红）；上游 :449 原文 `不收「包含」，否则「安全风险」「交互路径与反馈」被误伤` |
| 前置 | `DIMENSION_TAUTOLOGY` 已实现；准备三组夹具输入 |
| 步骤 | 1) 夹具 A：`display:"AI"`、`dimension:"ai-engineering"`（id 形态）；2) 夹具 B：同一席，值为 `AI 工程`（中文值）；3) 夹具 C：值为 `AI工程`（无空格）；4) 按 spec:165 字面口径（仅去空白 + 转小写）心算并比对 |
| 预期 | 按字面口径：A → `ai-engineering` ≠ `ai`+后缀 → **不红**（与上游 :431 要求的「红」相反）；B → `ai工程` vs `ai`+`工程` → 红；C → 红。即「只去空白」能吃下 B/C，吃不下的恰是上游给的 A |
| 判据 | 三夹具各跑 `npm run agents:verify`，逐条比对是否出现 `DIMENSION_TAUTOLOGY`；把结论写进批内记录。判据锚：`spec:165` 的归一化定义 vs `上游:431` 的反例原文。判别力要求：**A 与 B 必须同结论**（都红），若 A 绿 B 红，说明归一化未处理 `-` |
| 给开发的建议 | 把归一化写成显式函数并在 spec 里贴出实现（如 `s.replace(/[\s\-_]/g,'').toLowerCase()`），再补一条单测固定「A/B/C 同红」。归一化口径一旦只写在散文里，「反例红」就成了实现自由心证 |

### TC-118 通用后缀清单两处不一致
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 覆盖 | spec §9 第 3 条（spec:123 原文 `DIMENSION_TAUTOLOGY 的「通用后缀」清单取 工程/技术/文档/检查 四词（上游只给 工程 一例，其余三条为本次假设，见 TC-106）`）；上游 :449 原文 `等于角色名 + 通用后缀（视角/角度/工程/实现/层面）` |
| 前置 | 两套清单已记录；准备落在差集上的夹具 |
| 步骤 | 1) 构造 `display:"AI"` + 值 `AI 实现`；2) 构造 `display:"读者"` + 值 `读者角度`；3) 按 spec 四词清单判；4) 按上游五词清单判 |
| 预期 | `AI 实现`：spec 清单（工程/技术/文档/检查）**不红**、上游清单（含「实现」）**红**；`读者 角度`：spec **不红**、上游 **红**。两套清单给出相反结论，且 spec 未声明以上游为准 |
| 判据 | 两套清单的差集 = `{视角, 角度, 实现, 层面}`（上游有、spec 无）与 `{技术, 文档, 检查}`（spec 有、上游无）。可执行：把两条夹具各跑一次 `npm run agents:verify`，记录 `DIMENSION_TAUTOLOGY` 是否出现；锚：`spec:123` 与 `上游:449` 的原文对照。写验收时**必须注明以哪一套为准**，否则同一夹具两个审核人两个结论 |
| 给开发的建议 | 别用「本次假设」（spec:123 原词）去写机判：假设清单一旦进代码就是判据，而判据改起来要走门。建议：① 清单进 `_shared.json` 的常量表（可核、可改、可测），不写在代码里；② spec:123 补一行「与上游 :449 不一致时以上游为准」；③ 差集四词各出一条单测 |

### TC-119 其余 7 席不加 `dimension` 且不得被误伤
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 覆盖 | spec §9 第 2 条（spec:122 原文 `seat.dimension 为可选键：11 席有、其余 7 席无；不强制全席补齐`）；spec §11.1 末行（spec:147 原文 `其余 7 席：不加 dimension；不改`）；上游 :450 的 `DIMENSION_MISSING`（`seat.description` 引用 `seat.dimension` 但席未声明 → 红） |
| 前置 | 18 席齐备；7 席为 `detective-observer`、`evidence-reader`、`respondent-architect`、`respondent-dev`、`reviewer-audit`、`senior-sdet`、`speaker` |
| 步骤 | 1) 核 7 席 `index.json` 无 `"dimension":`；2) 跑校验；3) 检查 `DIMENSION_MISSING` 的实现是否按「`description` 引用了才要求」判定，而非按「全席必填」；4) 顺带核 `DIMENSION_SCOPE_DRIFT` 对「无 `seat.dimension` 的 7 席」是否跳过（不跳过会误红） |
| 预期 | ① 7 席 0 命中 `"dimension":`；② 7 席描述未引用 `seat.dimension`（它们的 `dispatchReview` 若存在也不带 `dimension` 参数），故 `DIMENSION_MISSING` 不报；③ 7 席无 `seat.dimension` 也不应报 `DIMENSION_SCOPE_DRIFT`（该码只在「有 dimension」时才有比较对象）；④ 若实现成「18 席必填」，7 席全红 → 判实现错 |
| 判据 | `rg -c '"dimension":' data/docgen/models/agents/jsons/{detective-observer,evidence-reader,respondent-architect,respondent-dev,reviewer-audit,senior-sdet,speaker}/index.json` → 无输出；`npm run agents:verify` 输出中 `rg -c "DIMENSION_MISSING"` → 0 且 `rg -c "DIMENSION_SCOPE_DRIFT"` → 0。负例夹具：给 `speaker` 的描述加一个 `dispatchReview` 且带 `dimension: "seat.dimension"` 但不声明 `seat.dimension` → 必须报 `DIMENSION_MISSING`。上游 :450 原文 `seat.description 引用 seat.dimension（dispatchReview）但席未声明 → 红` |
| 给开发的建议 | 「可选键」必须在代码里落成条件判据，不能落成「默认空串」——空串会让 `dimensions['']` 取到 `undefined` 而印出 id；同理，`DIMENSION_SCOPE_DRIFT` 若把空串也纳入比对，7 席会集体误红。两个码都要先判「该席有没有 `dimension`」再比对 |

### TC-120 重签基线但 `gate-record` 无该席 id → `BASELINE_NO_NOTE` 红
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 覆盖 | spec §8 风险 1（spec:115 原文 `11 席文本全变 → 基线必须重签，否则 baseline-note 判红`）；spec §4 第 5 步（spec:62）；上游 :476 原文 `并在 gate-record 记基线变更` |
| 前置 | 11 席基线已重签；`docs/devworkflows/<本任务>/gate-record.md` 尚未写席 id |
| 步骤 | 1) 重签基线但不写 `gate-record`；2) 跑全量门；3) 看 `baseline-note` 门；4) 补写 11 个席 id 后复跑 |
| 预期 | 第一次红，码形如 `BASELINE_NO_NOTE:<席 id>`；补写后绿。注意门只判「有没有提到该 id」，不判说明写得对不对 |
| 判据 | `npm run check` 输出含 `BASELINE_NO_NOTE:` 且其后 id ∈ 11 席（`check-baseline-note.mjs:18` 原文 ``return [`BASELINE_NO_NOTE:${id}`]``）；补写后该门通过行 `baseline-note ok`（`check-all.mjs:761`）。id 整词匹配规则：`check-baseline-note.mjs:24` 原文 `return new RegExp(`(?<![\\w-])${esc}(?![\\w-])`).test(text)` —— `reviewer-ai` 不会被 `reviewer-ai-2` 冒充 |
| 给开发的建议 | 门只要求「提到 id」，所以最省事的过法是 `gate-record` 里贴一行 11 个席名。这不是漏洞，但会把「基线为什么变」的说明压成一份名单。建议在 gate-record 里为每席写一句「改前值 → 改后值」（锚 `_shared.json:1750-1761` 与 `index.json:46`），让人能复核而不只是过门 |

### TC-121 只改名不换值：句面会是「成本与收益视角评审」
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 覆盖 | spec §2 #3（spec:31 原文 `11 个值去掉「视角」后缀并按上游 :414-426 取维度词`）；spec §11.1 词表行（spec:146）；上游 :407 原文 `词表 perspectives → dimensions，值去掉「视角」后缀` |
| 前置 | 夹具：`_shared.json` 表名已改 `dimensions`，但 11 个值仍是「成本与收益视角」等旧值 |
| 步骤 | 1) 在该夹具上生成产物；2) 抽读 3 席句子；3) 跑 TC-104 的逐字比对 |
| 预期 | 「视角」在产物中仍命中 11（每席 1 处，出自 description 句的 `dimensions` 取值拼装）；句子形如「做 成本与收益视角评审」。TC-104 的逐字比对必须红（`成本与收益视角` ≠ `成本与收益`） |
| 判据 | `rg -n "视角" output/agents/` → 命中 ≥ 11 行；逐字判据：`rg -n "做成本与收益评审" output/agents/reviewer-actuary.md` → 0 命中即红，`rg -n "做成本与收益视角评审"` → 命中即红。词表侧：`node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');console.log(Object.values(s.dimensions).filter(v=>v.endsWith('视角')).length)"` → 0 才算过。现状基线的 11 个值全部以「视角」结尾，见 `_shared.json:1750-1761`（§2 第 6 行） |
| 给开发的建议 | 这条的失败形态最像「已完成」：表名改了、键位对了、11 文件齐了，唯一错的是值。必须在批内验收里保留一条「值不得以 视角 结尾」的显式断言，否则只能靠人读句子发现。另注意：只改词表不改 `scope` 时，`scope` 与词表仍在「旧值层面」相等，`DIMENSION_SCOPE_DRIFT` 不会红——这条只能靠句面与值尾断言抓（TC-125 抓的是「一个改了、一个没改」） |

### TC-122 `seat.dimension` 取值集合与词表键集合逐一相等
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 覆盖 | spec §2 #1（spec:29）；spec §11.1 第 1 行与词表行（spec:144、spec:146 原文 `11 个值换成上游 :414-426 的维度词（cost-benefit: 成本与收益 等）`）——即 id 保留、值换词；上游 :414-426 给的是「席 → 维度词」，未授权改 id |
| 前置 | 11 席与词表均已改；准备两个越界夹具 |
| 步骤 | 1) 取 11 席 `seat.dimension` 的取值集合 A；2) 取 `shared.dimensions` 的键集合 B；3) 比较 A 与 B；4) 夹具 ①：某席改成 `model-behavior`（新 id，词表无此键）；夹具 ②：词表里多留一个旧键 `perspective-legacy` |
| 预期 | 正常态：A = B，各 11 项，且无重复、无空串。夹具 ①：`verify` 应报「维度未在词表登记」（上游 :451 `DIMENSION_UNREGISTERED`）；夹具 ②：集合不等（B 多 1），静态判据即红，即使门不报 |
| 判据 | A：`rg -o '"dimension": "[^"]*"' data/docgen/models/agents/jsons/*/index.json \| Sort-Object` → 11 行；B：`node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');console.log(Object.keys(s.dimensions).sort().join(','))"` → 11 个 id。两者升序去重后必须逐字相同。上游 :451 原文 `seat.dimension 不在 shared.dimensions → 红` |
| 给开发的建议 | spec 的 AC 列表里没有 `DIMENSION_UNREGISTERED`，但上游 :468 把它列为 P4 应补的三码之一。集合相等这条静态判据可以先用起来，不必等门；一旦门落地，两者互为兜底 |

### TC-123 只重签部分席 → `baseline:check` 必报「基线不一致」
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 覆盖 | spec §4 第 5 步（spec:62 原文 `重签基线 + 哈希留档 + 全量门`）；spec §11.4 第 2 行（spec:170 原文 `npm run agents:baseline:update -- --seat <11 席> 重签；update-baseline --check --all 复验 18 席一致`）；spec §8 风险 1（spec:115） |
| 前置 | 11 席产物已变；只重签其中 10 席 |
| 步骤 | 1) 只重签 10 席；2) 跑基线复验；3) 看报出的席名；4) 补签第 11 席后复跑 |
| 预期 | 复验失败，输出 `基线不一致：<漏签的席>`，退出码 1；补签后输出 `update-baseline: 18 席一致` |
| 判据 | `npm run agents:baseline:check` 输出首行 = `基线不一致：<席名>`（`update-baseline.ts:51` 原文 ``console.error(`基线不一致：${bad.join(',')}`)``），退出码 1；补签后输出 = `update-baseline: 18 席一致`（`update-baseline.ts:52`）。旁证：`rg -l '"perspective"' data/docgen/models/agents/jsons/*/_baseline.json` 在两态下分别为 1 个与 0 个 |
| 给开发的建议 | `--seat` 是单席参数，11 席要传 11 次或改脚本；人工批量重签极易漏 1 席。建议先补一个 `--seats <逗号列表>` 或 `--changed` 形态，再执行本批——否则这条负例会在真实施工里被踩到 |

### TC-124 回滚必须还原计数，不只还原门
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 覆盖 | spec §6 AC-10（spec:89）；spec §11.5（spec:175）；spec §4 第 5 步（spec:62） |
| 前置 | TC-111 已过（revert 后门通过） |
| 步骤 | 1) revert + 重生成 + `index:write`；2) 数「视角」与 `"dimension":`；3) 复验基线；4) 与改前基线（§2 第 1-6 行）逐条比 |
| 预期 | 「视角」在 `output/agents/` 回到 **33 处 / 11 文件**；`"dimension":` 回到 **0 文件**；`"perspective"` 回到 **22 处 / 11 文件**；`_baseline.json` 里 `perspective` 回到 11 文件、视角 11 行；`agents:baseline:check` 输出 `18 席一致` |
| 判据 | 四条计数全部等于 §2 基线：`rg -c "视角" output/agents/*.md` → 11 行各 3；`rg -l '"dimension":' …/index.json` → 无输出；`rg -c '"perspective"' …/index.json` → 11 行各 2；`npm run agents:baseline:check` → `update-baseline: 18 席一致`。任一条不等即回滚不完整 |
| 给开发的建议 | AC-10 现在只要求「门仍通过」，最弱的实现也能满足（另一套自洽文本）。建议把 AC-10 改成「门通过 **且** 四条计数回到改前基线」，并把这些计数直接抄进回滚演练记录，别只留一句「已 revert」 |

### TC-125 `DIMENSION_SCOPE_DRIFT`：词表值改了、`scope` 未跟即红（AC-11）
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 覆盖 | spec §6 AC-11（spec:90 原文 `duty.action.scope 与 dimensions[seat.dimension] **逐字相等**（新增 DIMENSION_SCOPE_DRIFT：11 席任一不等即红）`）；spec §11.3 `DIMENSION_SCOPE_DRIFT` 行（spec:164 原文 `duty.action.scope 与 sh.dimensions[seat.dimension] 逐字不等 → 红。两者是独立取值（动作句取 scope，触发句取词表），只靠文本比对发现漂移`）；spec §2 #8（spec:36）；spec §11.1 动作句行（spec:145 原文 `duty.action.scope 由「X 视角」换成维度词，取值与 dimensions[seat.dimension] 同字`） |
| 前置 | ① **码必须先存在**：现状 `DIMENSION_SCOPE_DRIFT` 在 `src`/`scripts` 0 处（§2 第 23 行），故本条的第一步是核码已落地；② 夹具 A（漂移）：11 席已完成改名，把 `dimensions['ai-engineering']` 改成正式维度词 `模型行为与提示质量`，但 `reviewer-ai` 的 `duty.action.scope` 保持旧值 `AI 工程视角`；③ 夹具 B（复原）：把 `scope` 改成与词表同字；④ 夹具 C（只差一个空格）：`scope` 值末尾多一个空格；⑤ 起点基线：现状 11 席 `scope` 与词表值**已逐字相等、0 处不等**（§2 第 22 行） |
| 步骤 | 1) 核码存在（`src`/`scripts` 至少 1 行）；2) 核现状 11/11 相等（夹具 0）；3) 在夹具 A 上跑 verify，记录码与定位；4) 复原为夹具 B 复跑；5) 用夹具 C 复跑，检验「逐字」是否被实现成归一化比较 |
| 预期 | ① 夹具 A：退出码非 0，输出含 **`DIMENSION_SCOPE_DRIFT`**，且能定位到 `reviewer-ai` 与两个不同的值（`AI 工程视角` / `模型行为与提示质量`）；② 夹具 B：0 命中、退出码 0；③ 夹具 C：**仍红**（AC-11 说「逐字相等」，不做去空白 / 转小写；若归一化后放行，本条判实现偏离 AC-11）；④ 11 席里只有 1 席漂移时报 **1 条**，不得把 11 席全报成漂移（否则无法定位） |
| 判据 | 码存在：`rg -n "DIMENSION_SCOPE_DRIFT" src scripts` → **≥ 1 行**（0 行时本条判「判据未落地」，不得记通过）。红态：`npm run agents:verify` 退出码非 0 且输出含 `DIMENSION_SCOPE_DRIFT`；定位锚：`data/docgen/models/agents/jsons/reviewer-ai/index.json:46` 原文 `"scope": "AI 工程视角",` 与 `data/docgen/models/agents/jsons/_shared.json:1751` 原文 `"ai-engineering": "AI 工程视角",`（改词表那侧后二者不再同字）。绿态：`rg -c "DIMENSION_SCOPE_DRIFT"` → 0 且退出码 0。等价静态判据（码未落地时也能用）：`node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');const fs=require('fs');const d='./data/docgen/models/agents/jsons';let eq=0,ne=0;for(const k of fs.readdirSync(d)){const p=d+'/'+k+'/index.json';if(!fs.existsSync(p))continue;const m=require(p);const dim=m.seat?.dimension;const sc=m.duty?.action?.scope;if(!dim\|\|!sc)continue;(s.dimensions[dim]===sc?eq++:ne++)}console.log(eq,ne)"` → 现状首行 `11 0`；夹具 A 后应为 `10 1` |
| 给开发的建议 | 三件事必须做对：① 比较用 `===`（逐字），**不要**复用 `DIMENSION_TAUTOLOGY` 的归一化函数——那是规范化后比较，会把「差一个空格」放过；② 报错必须带「席 id + scope 值 + 词表值」三段，否则 11 席里只报「有漂移」等于没定位；③ 该码只能在「席有 `seat.dimension` 且有 `scope`」时比较，7 席无 `dimension` 必须跳过（见 TC-119），否则 7 席集体误红。收敛建议见 §6 P-9 的关闭说明：把动作句模板改走 `ctx.label('dimensions', …)`，从根上删掉第二份取值 |

---

## 4 本席必答自检（针对本交付物）

> 每行必答；证据栏给文件:行号 + 原文摘句。

| # | 义务 | 结论 | 证据（文件:行号 + 原文摘句） |
|---|---|---|---|
| 1 | 交付物正文：依据充分、来源多源（依据锚 ≥ 2，来自 ≥ 2 个不同文件） | 成立。本文件依据锚来自 8 个不同文件：spec、上游 PRD、`_shared.json`、`reviewer-ai/index.json`、`operators.ts`、`checks.ts`、`check-doc-nodes.mjs`、`check-statement.mjs`（另含 `verify-models.ts`、`args.ts`、`update-baseline.ts`、`check-all.mjs`、`render.ts`、`attribution.mjs`、`output-hash.txt`、`prose-scan.mjs`、`coverage-matrix.mjs`、`check-baseline-note.mjs`、`model-schema.md`、`output/agents/reviewer-ai.md`）；共 20 个来源文件，远超「≥ 2 锚 + ≥ 2 文件」 | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:90` 原文 `AC-11 ｜ duty.action.scope 与 dimensions[seat.dimension] **逐字相等**（新增 DIMENSION_SCOPE_DRIFT：11 席任一不等即红） ｜ TC-125`；`data/docgen/models/agents/jsons/reviewer-ai/index.json:46` 原文 `"scope": "AI 工程视角",` |
| 2 | 交付物证据：结论行各带依据锚 | 成立。25 条用例的「判据」栏均为命令或 `path:line`；§2 二十三条基线各带 5 列（值 / 本席读数方式 / 复跑命令 / 锚）；§1.2 覆盖总表每行都指回 spec 节号或 AC 编号 | `src/docgen/models/shared/operators.ts:1084` 原文 ``return `动作：对${a.objects.join('与')}做${a.scope}${a.verb}，…` ``；`src/docgen/models/shared/args.ts:70` 原文 ``return ctx.vocabSet?.has(v) ? [] : [`BAD_ARG:${path}`]`` |
| 3 | 交付物正文：术语有中文解释（非空） | 成立。§0 术语表 19 条，每条给中文解释（维度 / 视角 / 键形态命中 / 裸串 / 词表 / 词表登记清单 / 同字 / 漂移 / `DIMENSION_SCOPE_DRIFT` / 半改名 / 换汤不换药 / `DIMENSION_TAUTOLOGY` / 归一化 / 判据失效 / 门恒绿 / 重签基线 / 基线说明门 / 夹具 / 回滚演练 / 席） | 本文件 §0 全表；其中「漂移（drift）」行原文 `两份本应相同的取值开始不一致。本批的漂移指 duty.action.scope（动作句取它，operators.ts:1084）与 dimensions[seat.dimension]（触发句取它）不再逐字相等` |
| 4 | 交付物正文：问题项为空时须写「全过、无问题」 | 正文问题项**非空**：§6 有 P-1～P-9（9 条，其中 P-1～P-3 与 P-9 已关闭、P-4～P-8 仍开），故不适用该写法；已逐条给出问题、影响、依据锚、给开发的建议 | 本文件 §6 P-9（已关闭：AC-11 + `DIMENSION_SCOPE_DRIFT` 机判）～ P-8（AC-10 未要求内容还原） |
| 5 | 交付物附录：问题项为空时须写「全过、无问题」 | **全过、无问题**。附录只承载「不覆盖与移交清单」与「用例-受测面索引」，未发现需处置的问题 | 本文件 §7.1（6 行不覆盖清单）与 §7.2（6 行施工步索引） |

---

## 5 本席清单核对（10 条，逐条给原文摘句）

| # | 条目 | 判定 | 原文摘句（文件:行号） |
|---|---|---|---|
| 1 | 输入空间核对 | hit | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:49` 原文 `18 份 index.json + _shared.json + src/docgen/models/agents/** 与 src/docgen/models/shared/operators.ts`；输入空间的边界另见 spec:41 原文 `不动问题卡字段：reviewer-audit/index.json 的 "id": "dimension" 与 "dimension", 属 issue-card 字段，本批一行不改` |
| 2 | 状态与转移核对 | hit | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:56` 原文 `迁移顺序（每步都可单独跑门，不留半改名状态）`；五步单列见 spec:58-62，第 3 步原文 `算子与校验同批切换（dispatchReview args / judgedBy / isElement）→ 门回绿` |
| 3 | 失败面核对 | hit | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:68` 原文 `半改名：数据改了、算子仍读 trigger.perspective`；spec:74 原文 `只改词表与触发器，漏 duty.action.scope`；spec:181 原文 `最容易出的是**半改名**（数据改了算子没改）和**换汤不换药**（维度仍写角色名）——两者都能让门看起来全绿` |
| 4 | 判据来源核对 | hit | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:80` 原文 `AC-01 ｜ "dimension": 键形态命中 **11** 个 index.json ｜ TC-101`；spec:164 原文 `DIMENSION_SCOPE_DRIFT ｜ 新增 ｜ duty.action.scope 与 sh.dimensions[seat.dimension] 逐字不等 → 红`；spec:165 原文 `DIMENSION_TAUTOLOGY ｜ 新增 ｜ 维度归一化（去空白、转小写）后…→ 红` |
| 5 | 确定性核对 | hit | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:169` 原文 `npm run agents:generate → 11 份变化、7 份不变（哈希 changed=11）`；spec:170 原文 `update-baseline --check --all 复验 18 席一致`。两处都给可复跑命令与期望输出，非「人工确认」 |
| 6 | 回归资产核对 | hit | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:35` 原文 `11 席 description / 触发 / 动作三句文本变；_baseline.json 重签、output-hash.txt 更新`；spec:52 原文 `_baseline.json 11 席重签、output-hash.txt、output/registry/attribution.json 重算` |
| 7 | 判别力核对 | hit | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:72` 原文 `把问题卡 "dimension" 当席维度 ｜ 席数误判 12，门恒绿 ｜ AC-01 只认键形态 "dimension":`——同一动作在键形态与裸串两种检索下给出 11 与 12 的不同结论，具备判别力；TC-113 专门钉住。AC-11 侧另给判别力：TC-125 的夹具 C（仅差一个空格）与夹具 B（同字）必须结论相反（`spec:90` 原文 `**逐字相等**`） |
| 8 | 盲点雷达核对 | hit | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:34` 原文 `scripts/common/checks/check-doc-nodes.mjs:15 的 TABLES 词表清单（'perspectives' → 'dimensions'，漏改则词表登记静默失效）`——该行已入范围（原为漏项，TC-115 由「漏项」改为「漏改对照」）；spec:164 原文点明 AC-11 的对象是「两者是独立取值…只靠文本比对发现漂移」，本席据此补了 TC-125 的「码未落地不得记通过」前置 |
| 9 | 覆盖账核对 | hit | 本文件 §1.2 逐行给 AC 编号 / spec 节号与 TC，§1.3 给统计：正 9 / 负 9 / 边界 7 = 25，负 + 边 16 ≥ 正 9；AC-01～AC-11 一一对应 TC-101～TC-111 与 TC-125（AC-05 拆两条） |
| 10 | 出题分支覆盖核对（覆盖非空） | hit | spec §6 **十一条** AC（spec:80-90）全部有用例；spec §5 七个失败面（spec:68-74）分别落到 TC-112（#1）、TC-107（#2）、TC-106（#3）、TC-104/TC-121（#4）、TC-113（#5）、TC-109（#6）、TC-114（#7）；spec §4 五步迁移各有门（第 1 步→TC-122/TC-115、第 2 步→TC-101、第 3 步→TC-107/TC-116/TC-125、第 4 步→TC-102、第 5 步→TC-109/TC-120/TC-123） |

---

## 6 评审发现（问题项 P-1～P-9）

> 本节是本席对受测 spec 的观察，只记录、不裁决、不改 spec。P-1～P-3 已随 spec 第 2 版修订关闭、P-9 已随第 3 版修订关闭，保留原文以便对账；P-4～P-8 仍开。

| # | 问题 | 状态 | 影响 | 依据锚 | 给开发的建议 |
|---|---|---|---|---|---|
| P-1 | 范围表漏 `duty.action.scope`（11 处值含「视角」） | **已采纳（关闭）**：spec:36 新增范围第 8 行、spec:145 新增动作句改法、spec:74 新增失败面第 7 条 | 原影响为 AC-03 / AC-04 不可同时达成；现已可达成，改由 TC-114 反向验「漏改即红」 | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:36` 原文 `11 席 duty.action.scope 现值是「X 视角」`；`data/docgen/models/agents/jsons/reviewer-ai/index.json:46` 原文 `"scope": "AI 工程视角",` | 关闭确认项：实施时按 spec:145 要求「与 `dimensions[seat.dimension]` 同字」，并由 TC-104 的动作句专项断言与 TC-125 的机判双重守住 |
| P-2 | AC-06 码名写错（`TRIGGER_BAD` 在仓库不存在） | **已采纳（关闭）**：spec:85 与 spec:162 已改为 `TRIGGER_UNKNOWN`，spec:105 补了实现锚 | 原影响为按字面写脚本恒绿；现已可绑真实码名，改由 TC-116 正向验「解析不到必须报」 | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:162` 原文 `解析不到 → TRIGGER_UNKNOWN（码名见 verify-models.ts:35）`；`src/docgen/models/agents/verify-models.ts:35` 原文 `'  TRIGGER_UNKNOWN ' + r.triggerBad.join(';')` | 关闭确认项：验收脚本绑 `TRIGGER_UNKNOWN`，并保留「`TRIGGER_BAD` 检索必为 0」作对照说明（TC-116 步骤 3） |
| P-3 | §2 #6 类型面清单漏 `check-doc-nodes.mjs:15` 的 `TABLES` | **已采纳（关闭）**：spec:34 已列入、spec:163 新增词表登记行、spec:108 补了锚 | 原影响为漏改不报红；现已入范围，改由 TC-115 给「改对 / 漏改」的可观察对照 | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:34` 原文 `scripts/common/checks/check-doc-nodes.mjs:15 的 TABLES 词表清单（'perspectives' → 'dimensions'，漏改则词表登记静默失效）`；`scripts/common/checks/check-doc-nodes.mjs:15` 原文 `const TABLES = ['vocab', 'actions', 'schedules', 'objectKinds', 'perspectives']` | 关闭确认项：按 TC-115 的双夹具执行；建议顺手把 `TABLES` 改为从 `_shared.json` 顶层键派生 |
| P-4 | 上游要求的三码只落了一码：上游 :468 要求 P4 补 `DIMENSION_TAUTOLOGY` / `DIMENSION_MISSING` / `DIMENSION_UNREGISTERED`，spec §2 #5 只写「新增 `DIMENSION_TAUTOLOGY`」 | 未处置 | `seat.dimension` 写成未登记 id、或 `description` 引用而未声明，都不会被拦；TC-119 / TC-122 只能靠静态集合相等兜底 | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:33` 原文 `新增 DIMENSION_TAUTOLOGY`（无后两码）；上游 `docs/prd/20261203162000-agent-trigger-capability-model.md:450-451` 原文 `DIMENSION_MISSING` / `DIMENSION_UNREGISTERED` 两行；上游 `:468` 原文 `补 DIMENSION_TAUTOLOGY / DIMENSION_MISSING / DIMENSION_UNREGISTERED` | 补两条 AC（夹具与判据已在 TC-119 / TC-122 给出），或在 §9 显式声明「本批只落一码，后两码移交」并登记到 after 文件 |
| P-5 | 「通用后缀」清单两处不一致：spec 取 `工程/技术/文档/检查` 四词（自认是假设），上游 :449 取 `视角/角度/工程/实现/层面` 五词 | 未处置 | 同一夹具两套结论（`AI 实现`：spec 不红、上游红），验收不可复现 | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:123` 原文 `DIMENSION_TAUTOLOGY 的「通用后缀」清单取 工程/技术/文档/检查 四词（上游只给 工程 一例，其余三条为本次假设，见 TC-106）`；上游 `:449` 原文 `等于角色名 + 通用后缀（视角/角度/工程/实现/层面）→ 红` | 清单进共享常量表（可核可测），并在 spec 里写明「与上游不一致时以上游为准」；差集四词各补一条单测 |
| P-6 | 归一化口径写到「去空白、转小写」为止，无法处理上游反例的 `-` 形态 | 未处置 | 上游 :431 的反例是 `dimension: "ai-engineering"`，只去空白得 `ai-engineering`，永远不等于 `ai`+`工程` → 反例不红，AC-05 失去判别力 | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:165` 原文 `维度归一化（去空白、转小写）后…`；上游 `:431` 原文 `dimension: "ai-engineering" → 归一化后「AI 工程」= 角色名 + 通用后缀「工程」` | 在 spec 里贴出归一化实现（如去 `[\s\-_]` + 小写 + 去全角空格），并补一条单测固定「id 形态 / 中文值 / 无空格值」三者同红 |
| P-7 | §8 风险 2 说「`judgedBy` 改名会牵动归属表锚」，但 `attribution` 不读 `judgedBy`；且 `judgedBy` 里含 `:` 的路径**不核存在性** | 未处置 | 风险描述与实现不符（会让人去查归属表而错过真正的空档）；同时 `judgedBy: ['seat:dimension']` 写错成任意含 `:` 的串都不会红 | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:116` 原文 `judgedBy 改名会牵动归属表锚：attribution ok 需重新生成后核对句数`；`scripts/common/checks/check-statement.mjs:69` 原文 `!id.includes(':')`；`src/docgen/models/shared/operators.ts:722` 原文 `judgedBy: ['trigger:objects', 'trigger:perspective']` | 在 spec 的校验表里加一条「`judgedBy` 路径必须能在模型里解析」（或明确写「本批不核，属已知空档」并登记）；把风险 2 的措辞改为「归属表句数需复核」 |
| P-8 | AC-10 只要求「revert 后 `npm run check` 仍通过」，未要求内容还原 | 未处置 | 回滚可以停在「另一套自洽文本」：门全绿、内容与改前不同，演练记录却写着「已回滚」 | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:89` 原文 `回滚演练：git revert 本批唯一 commit 后 npm run check 仍通过`；`docs/reports/baseline/output-hash.txt:6`（19 行哈希账，回滚应逐行还原） | AC-10 补成「门通过 **且** 四条计数回到改前基线」（计数清单见 TC-124），并在演练记录里贴前后哈希对比而不是一句「已 revert」 |
| P-9 | `duty.action.scope` 与 `dimensions[seat.dimension]` 的「同字」要求此前无机判——它是两处独立取值 | **已采纳（关闭）**：spec:90 新增 AC-11、spec:164 新增 `DIMENSION_SCOPE_DRIFT`（逐字不等即红，11 席任一不等即红）；关闭方式 = 机判落地 + 本文件 TC-125 正向验「漂移必红、同字必绿、差一空格仍红」 | 原影响：词表后改而 `scope` 未跟，句面同时出现两种维度词而旧门全绿；现由 `DIMENSION_SCOPE_DRIFT` 拦截，残留风险降为「码未实现却无人发现」——该缺口由 TC-125 的「码存在」前置判据堵住（§2 第 23 行：`src`/`scripts` 现状 0 处） | `docs/superpowers/specs/2026-12-04-dimension-rename-design.md:164` 原文 `DIMENSION_SCOPE_DRIFT ｜ 新增 ｜ duty.action.scope 与 sh.dimensions[seat.dimension] 逐字不等 → 红`；`src/docgen/models/shared/operators.ts:1084` 原文含 `${a.scope}`（动作句不查词表） | 关闭确认项有二：① 比较必须 `===` 逐字，不得复用 Tautology 的归一化；② 报错带「席 id + scope 值 + 词表值」。可选根治：把动作句模板改走 `ctx.label('dimensions', …)`，删掉 `scope` 这处第二取值，让「两处取值」这个漂移源本身消失 |

---

## 7 附录

### 7.1 不覆盖与移交清单

| # | 不覆盖什么 | 理由 | 移交去向 |
|---|---|---|---|
| 1 | `capabilities[]` 替换 `duty.action` | spec:40 原文 `不做 capabilities[] 替换 duty.action（上游 §11 第 1/2 条未签）` | 上游签字后另起 spec |
| 2 | `seat.dimensions: string[]`（一席多维度） | spec:42 原文 `不新增 seat.dimensions: string[]（上游写「预留」，无需求方，不加）` | 有需求方时另起 |
| 3 | 问题卡 `reviewer-audit` 的 `"id": "dimension"` 与 `"dimension",` | spec:41 原文 `本批一行不改（TC-044 排除项）` | 不属本批；TC-113 只把它当「误判源」登记 |
| 4 | rule 卡与 skill 正文 | spec:43 原文 `不改 rule 卡（output/rules/）与 skill 正文` | 文档侧残留（`skills/agent-modeling/references/model-schema.md:31` 仍列 `perspectives`）登记于 TC-115，不在本批验收 |
| 5 | 11 席维度词的**语义**是否正确（是否真「维度型」） | 本文件只验「与词表逐字一致」与「不复述角色」，不裁决用词好坏 | 属上游 §6.10 表（上游 :414-426）的裁决范围 |
| 6 | `TRIGGER_SHARED_SINGLE_USE` 由红降 warning 后的计数变化 | 属上游 P0 分片（上游 :464 原文 `TRIGGER_SHARED_SINGLE_USE 降 warning`），本批未改 | 上游 P0 批次 |

### 7.2 用例与受测面索引（便于施工方按批推进）

| 施工步（spec §4） | 必过用例 | 一句话 |
|---|---|---|
| 第 1 步：共享层加 `dimensions` 并存 | TC-122、TC-115 | 并存期产物零 diff；`TABLES` 同步，否则登记校验空转 |
| 第 2 步：11 席加 `seat.dimension`、改 `args` | TC-101、TC-102、TC-112 | 键面可绿，但半改名必须靠句面挡 |
| 第 3 步：算子与校验同批切换 | TC-107、TC-116、TC-117、TC-118、TC-119、TC-125 | 校验回绿；三个判据面（`TRIGGER_UNKNOWN` 码名、Tautology 归一化口径、ScopeDrift 逐字口径）都要钉死 |
| 第 4 步：删旧词表与旧键 | TC-102、TC-121 | 名与值都要换，残留一律归零 |
| 第 5 步：重签基线 + 哈希 + 全量门 | TC-103、TC-104、TC-109、TC-110、TC-114、TC-120、TC-123 | 三句一致（含动作句 `scope`）、哈希 11 份、基线说明、全量门 |
| 收口：回滚演练 | TC-111、TC-124 | 回得去 **且** 回得原 |
