# 算子乐高地基（operator-lego-foundation）—— 测试用例（testcase）

> **状态**：草案（待评审）
>
> **设计档**：**全量**；**N=3**。定级依据：本任务同时动到 `src/docgen`、`scripts`、`skills`、`data/docgen/models` 多处（命中「全量①」），且改 `data/docgen/models/**` 并迁移 `output/**`（命中「全量③」）。锚：`skills/designing-testcase-first/references/tiers.md:10` 原文含 `① 同时动到 'src/docgen'、'scripts'、'skills'、'data/docgen/models' 里的多个位置`、`③ 改 'data/docgen/models/**' 或需要迁移 'docs/**' / 'output/**'`。
>
> **被测算 PRD**：`docs/prd/20261209094559-operator-lego-foundation/index.md`（下文简称 **PRD**，行号均指该文件；定稿 2026-12-10）
>
> **research（补充输入，不作判据来源）**：`docs/research/20261206122747-json-schema-modeling-and-operators/index.md`（下文简称 **RES**；用其结论 6、12、14 与 §5 收窄边界做用例口径校验）
>
> **对应 spec**：`docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md`（本文件名 = spec 文件名去 `.md` 加 `-testcase.md`：`…-design.md` → `…-design-testcase.md`；命名依据 `skills/designing-testcase-first/references/binding-check.md:9`）；本文件的 R/TC 集合与条数不变，待澄清项 C1–C11 已由 spec §2.2 逐条裁决（见 §8）。
>
> **编写者**：senior-sdet。**独立性声明**：本文件由 senior-sdet 在全新上下文独立编写；未参与 PRD 起草、未参与 research 撰写、未参与本任务 spec/plan 编写、未参与施工；本席只读输入（Read / Glob / Grep）、不提问、不执行命令、未执行任何 git 写操作。若后续 spec 或施工由本席承担，本文件即失效，须另换编写者重写。
>
> **落点**：`docs/superpowers/specs/2026-12-10-operator-lego-foundation-design-testcase.md`（本席本次唯一写入文件）
>
> **适用范围**：仓库 `d:\Seed\retro-skills`、分支 `master` 的跟踪树 —— `src/docgen/models/shared/**`、`src/docgen/models/agents/{render,types}/**`、`src/docgen/infra/render.ts`、`data/docgen/models/**`、`data/docgen/registry/**`、`scripts/common/checks/**`、`skills/modeling-conventions/**`、`output/agents|rules/**`（生成物，gitignored）、`docs/reports/**`；**不含** `tmp/` 作为交付物的部分、不含仓外技能安装副本。
>
> **回答目标**：PRD 的目标 1–11、非目标约束、B0–B8 批次出口、V-1…V-14、§3.3 装配规则四条与骨架十条、§5.2 语义四码、散文禁令三种形态、§3.5/§3.6 建模侧改造，能否被逐条机械判出；哪些判据在当前仓库形态下会恒真、恒假或指向不存在的对象而失去判别力。
>
> **未授权不查**：本席无命令权限（权限段「跑命令：不跑任何命令」），下文所有仓库读数均来自 Read / Glob / Grep 的工具输出，**不是命令执行记录**；「复跑命令」列供审核方与施工方独立复算，不是本席的执行证据。

---

## 0 术语表（每个术语给中文解释）

| 术语 | 中文解释 |
|---|---|
| 语义类型（`SemType`） | 算子的输入 / 输出「语义种类」标签，本期五值：文本 / AND 列表 / OR 列表 / 判定值 / 引用列表；用来在组合处判「这类值能不能塞进那个位置」 |
| `argsIn` / `out` | `argsIn` = 参数名到期望语义类型的映射（这个位置只收哪种值）；`out` = 该算子产出哪种语义类型 |
| B0 声明集合 | 本期必须声明类型的算子白名单，清单落在 `data/docgen/registry/sem-scope.json`；集合内缺声明判红，集合外记观察码 |
| `TYPE_PENDING` | 观察码：集合外算子还没声明类型；只记账、不阻断构建 |
| 语义四码 | `TYPE_MISSING`（集合内缺 `out`）/ `TYPE_MISMATCH`（父子类型不符）/ `AMBIGUOUS`（同节点两种合法读法）/ `NO_OPERATOR`（承载匹配找不到算子） |
| 零件化 | 把一个句式算子拆成「句框」（管整句骨架）与「列举」（只管顿号 / 或的排布）两类，句框仍是整句的唯一承载者 |
| `objectList` / `choiceList` | 两个列表节点身份：前者产出 AND 列表（并列，字形 `、`），后者产出 OR 列表（择一，字形「前段顿号 + 末位或」） |
| 骨架（skeleton） | 描述「有哪些节、什么顺序、每节由谁出句、何时出现」的 JSON 数据文件；本期只有 `skeletons/agent/base.json` |
| `SECTION_OPS` | section 算子表：11 个段各自一个算子，键 = 节 `id`，值只有 `id` / `blocks`（返回 `Block[]`） |
| `when` | 骨架里的出节条件，两种原子：`{path, exists}`（数据位）与 `{key:'writes'}`（派生位闭集），数组即「全部满足」 |
| 骨架十条 | 门 15 的十个失败码，合并前六条（`VERSION` / `OP_UNKNOWN` / `WHEN_ON_REQUIRED` / `PATH_UNKNOWN` / `DUP_ID` / `EXTENDS_UNKNOWN`）+ 合并后四条（`REQUIRED_REMOVED` / `REMOVE_UNKNOWN` / `AFTER_UNKNOWN` / `CYCLE`） |
| `SKELETON_UNKNOWN_FIELD` | 解析期错误：骨架出现键白名单之外的键（如 `description`）即硬失败 exit 2，进不了门 15 |
| 散文三形态 | 只机判三种结构形态：骨架键白名单、注册表 `reason` 指针化、调用点字面量；不做文本风格检测 |
| 零派生 | 本期不建任何派生骨架：三个类型段序相同，全指 `base`，`extends` 命中数 = 0 |
| 零 diff | 迁移批的硬约束：数据 / 实现大改，重生成后产物字节与改前完全一致 |
| 判别力 | 判据必须能区分「改了」与「没改」；扫到 0 个对象仍报通过、或 `git diff` 恒空，都算判据失能 |
| 注入负例 | 把违规改在副本上（`tmp/tc-lego/<case>/`）再跑判据，确认真件绿、副本红 |
| 名单闭环 | 同一笔（被判事项）必须同时有「清单条目 + 结论一句话」，缺任一半即不算交付 |

---

## 1 交付物声明（写入范围 / 越界处置 / 命令）

| # | 声明项 | 内容 |
|---|---|---|
| 1 | 本轮写入文件 | 只有 `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design-testcase.md` 一个 |
| 2 | 未写入 | 未改 PRD、未改 research、未写 spec / plan、未改 `src/`、`scripts/`、`skills/`、`data/`、`output/`、`progress.md`、`gate-record.md`；未新建夹具目录（夹具只在用例「步骤」里由执行方在 `tmp/tc-lego/` 下建） |
| 3 | 越界处置动作 | **0 项**。本轮无越界写入，故无越权清单（文件 + 改前 / 改后 sha256）、无待复原文件、无复算请求 |
| 4 | 命令执行 | 本席无命令权限，未执行任何命令。§2 的读数来自 Read / Glob / Grep；「复跑命令」列供审核方复算 |
| 5 | git 写操作 | 不执行任何 git 写操作（不 commit / 不 checkout / 不 restore）。全部负例一律「复制到 `tmp/tc-lego/` 后改副本」 |
| 6 | 与 PRD 的关系 | 只读不改。PRD 中不可判 / 指不到对象的条款不擅自修改，一律在相关 TC 的「前置」标 `待澄清 Cx`，并在 §8 逐条列名 |
| 7 | 检测限度 | `output/` 被 `.gitignore:33` 覆盖、`tmp/` 被 `.gitignore:29` 覆盖；本席对这两处的「改前 / 改后是否一致」无观测能力，sha 类判据一律改用文件哈希快照（见 §8 C2） |

---

## 2 事实基线与依据锚

> 口径：「读数」列是 Read / Glob / Grep 的结果；「锚」列给 path:line + 原文子串；「复跑命令」列给审核方独立复算。行号以读取当时为准，施工后以命令复跑为准。

| # | 事实 | 读数 / 原文摘句 | 锚（path:line + 原文） | 复跑命令（审核方） |
|---|---|---|---|---|
| 1 | agent 席 14 个、产物 14 份 | Glob 命中 14 个 `index.json`、14 个 `output/agents/*.md` | `output/agents/reviewer-audit.md:2` 原文 `name: reviewer-audit`；PRD:108 原文 `拆完后 14 席产物逐席 sha 相等` | `(Get-ChildItem data/docgen/models/agents/jsons -Directory).Count` → `14`；`(Get-ChildItem output/agents -Filter *.md -File).Count` → `14` |
| 2 | 组合能力已存在（`opNode` 参数类型 + 递归 + 深度上限 32） | `args.ts:12` 已含 `opNode`；`walk.ts:145` 注释说明递归 | `src/docgen/models/shared/args.ts:12` 原文 ``| 'literal' | 'opNode' | 'opNodeList'``；`src/docgen/models/shared/walk.ts:145` 原文 ``// 子节点：`args` 里的 opNode / opNodeList 与旧式 `children` 走同一条递归``；`args.ts:40` 原文 `export const MAX_DEPTH = 32` | `(rg -n "opNodeList" src/docgen/models/shared/args.ts).Count` → `≥1` |
| 3 | 组合算子 4 个、连接符写死在算子里 | `COMPOSE_TABLE` 存在，`joinKids` 收 `sep` | `operators.ts:1503` 原文 `const joinKids = (ctx: RenderCtx, sep: string): string => kidTexts(ctx).join(sep)`；`operators.ts:1520` 原文 `const COMPOSE_TABLE: Record<string, OpSpec> = {`；PRD:37 | `(rg -c "textReason: 'logic-carrier'" src/docgen/models/shared/operators.ts)` → `23` |
| 4 | 三个句式算子各 1 席使用，行号可指 | `readingBrief:1403`、`occasionBrief:1418`、`sdetBrief:1438` | `operators.ts:1403` 原文 `readingBrief: {`；`operators.ts:1438` 原文 `sdetBrief: {`；PRD:55 | `(rg -n "^  (readingBrief|occasionBrief|sdetBrief):" src/docgen/models/shared/operators.ts).Count` → `3` |
| 5 | 「前段顿号 + 末位或」切片逻辑现 2 处 | 两行同形 | `operators.ts:1398` 原文 `? phrases.slice(0, -1).join('、') + '或' + phrases.at(-1)`；`operators.ts:1432` 同形；PRD:57 | `(rg -c "slice\(0, -1\)\.join\('、'\)" src/docgen/models/shared/operators.ts)` → `2` |
| 6 | 注册表 `reason` 现 12 处、`spec` 现 0 处 | 计数 | `operators.ts:241` 原文 `equivalentTo: { id: 'containsAny', reason: 'agent/rule 组合层尚未覆盖旧渲染文案', cases: 'notContains' },`；PRD:412 | `(rg -c "reason: '" src/docgen/models/shared/operators.ts)` → `12`；`(rg -c "spec: '" …)` → `0` |
| 7 | 段序三份完全相同、`BLOCK_SECTIONS` 垫片存在 | 三个类型同一串 11 个 id | `src/docgen/models/agents/render/index.ts:6` 原文 `export const TYPE_SECTIONS = {`；`:13` 原文 `export const BLOCK_SECTIONS = new Set(['frontmatter', 'duty', 'must', 'never'])`；PRD:86 | `(rg -n "BLOCK_SECTIONS" src).Count` → `4`（B3 后 `0`） |
| 8 | `kind.ts` 用三元选形态、`layout()` 读 `TYPE_TABLE` | 两处 | `src/docgen/models/agents/kind.ts:47` 原文 `sections[name] = BLOCK_SECTIONS.has(name) ? fn : (M: ModelView, share: SharedView, h: Helpers) => [raw(fn(M, share, h))]`；`:40` 原文 `const TYPE_TABLE: Record<string, string[]> = TYPE_SECTIONS`；PRD:87 | `(rg -n "TYPE_TABLE" src/docgen/models/agents/kind.ts).Count` → `2`（B5 后 `0`） |
| 9 | `ban` 签名少一个 `h`；11 段中 4 段返回 `Block[]` | 签名与段表 | `src/docgen/models/agents/render/sections.ts:601` 原文 `ban(M: ModelView, shared: SharedView) {`；`:565` 原文 `return ['## 本席清单', ...tableLines(checklistTableOf(M, h)), '']`；PRD:89 | `(rg -n "ban\(M: ModelView, shared: SharedView\)" src).Count` → `1`（B3 后 `0`） |
| 10 | `SECTION_OPS` 未定义、`OpEntry` 无 section 族 | 检索 0 命中 | `operators.ts:1539` 原文 `export type OpEntry = OpSpec | AgentOpSpec | TextOpSpec`；`operators.ts:1542` 原文 `export const OPERATORS: Record<string, OpEntry> = { ...RULE_TABLE, ...AGENT_TABLE, ...PILOT_TABLE, ...COMPOSE_TABLE }`；PRD:88 | `(rg -n "SECTION_OPS" src).Count` → `0`（B4 后 `≥1`） |
| 11 | `sem-scope.json` 不存在 | Glob `data/docgen/registry/*` → 4 个文件，无该名（查无记录：范围 `data/docgen/registry/`，方式 Glob，结果 0） | PRD:106 原文 ``集合清单是 `data/docgen/registry/sem-scope.json` ``；`data/docgen/registry/operator-cases.json:1` 原文 `{`（同目录现存件） | `Test-Path data/docgen/registry/sem-scope.json` → 现 `False`（B0 后 `True`） |
| 12 | `data/docgen/models/skeletons/` 不存在 | Glob `data/docgen/models/skeletons/**` → 0（查无记录：范围 `data/docgen/models/`，方式 Glob，结果 0） | PRD:211 原文 ``新建 `data/docgen/models/skeletons/agent/base.json`（11 节全量）``；PRD:269 原文 `**本期零派生**` | `Test-Path data/docgen/models/skeletons/agent/base.json` → 现 `False`（B5 后 `True`） |
| 13 | 骨架 `when` 用的顶层键都在字段表里 | `sections` / `must` / `never` / `outputs` / `outputFormat` 均登记 | `src/docgen/models/agents/types/base.ts:124` 原文 `sections: ['object', false],`；`:116` 原文 `must: ['Rule[]', true],`；`:118` 原文 `never: ['Rule[]', false],`；`:120` 原文 `outputFormat: ['object', false],` | `(rg -n "sections: \['object', false\]" src/docgen/models/agents/types/base.ts).Count` → `1` |
| 14 | 歧义原句在产物里，字形未变 | 两行同句 | `output/agents/reviewer-audit.md:3` 原文 `description: 当议会评审需要过程标准核对、轮际对账或交付审计`；`:10` 原文 `触发：当议会评审需要过程标准核对、轮际对账或交付审计`；PRD:65 | `(rg -n "过程标准核对、轮际对账或交付审计" output/agents/reviewer-audit.md).Count` → `2` |
| 15 | rule 侧连接逻辑未类型化（遗留 7） | 一处 `cnJoin` | `src/docgen/models/rules/types/schema.ts:130` 原文 `const cnJoin = (arr: string[], sep = '或'): string => (arr.length > 1 ? ...`；`output/rules/evidence-before-conclusion.md:16` 原文 `- 适用范围：写明仓库、分支或目录`；PRD:514 | `(rg -c "cnJoin" src/docgen/models/rules/types/schema.ts)` → `3` |
| 16 | 连接符黑名单已有回归资产（6 词） | 一组 banned | `src/docgen/models/agents/test/d-join-structure.test.ts:55` 原文 `const banned = ['join', 'joiner', 'lastJoiner', 'sep', 'separator', 'glue']`；PRD:484 原文 `沿用 D-5 黑名单断言（'d-join-structure.test.ts:51'）` | `(rg -n "lastJoiner" src/docgen/models/agents/test/d-join-structure.test.ts).Count` → `≥1` |
| 17 | 契约卡 `duty` 已有「渲染算子语义类型」一行；契约门列名固定 6 栏 | 加栏与现有门口径可能冲突 | `data/docgen/models/contracts/agent/duty.md:14` 原文 `| 渲染算子语义类型 | 'capabilityAction'、'sdetBrief'、'readingBrief' 为 AND 列表（固定 '、'）；`；`scripts/common/checks/check-contracts.mjs:7` 原文 `const COLUMNS = ['语义', '值域', '必填空值', '来源', '失败码', '正反例']`；PRD:153 | `(rg -n "渲染算子语义类型" data/docgen/models/contracts/agent/duty.md).Count` → `1` |
| 18 | `prose-scan` 现只扫 5 段、目标源是 `sections.ts` | 两个常量 | `scripts/common/checks/prose-scan.mjs:46` 原文 `export const PROSE_SECTIONS = ['duty', 'must', 'conflict', 'permissions', 'ban']`；`:48` 原文 `const SECTION_SRC = 'src/docgen/models/agents/render/sections.ts'`；PRD:409 | `(rg -n "PROSE_SECTIONS" scripts/common/checks/prose-scan.mjs).Count` → `≥2` |
| 19 | `check-model-prose` 禁键不含 `reason` | 禁键集 6 个 | `scripts/common/checks/check-model-prose.mjs:13` 原文 `export const FORBIDDEN_KEYS = new Set(['meaning', 'explain', 'rationale', 'why', 'remark', 'remarks'])`；PRD:371 | `(rg -n "'reason'" scripts/common/checks/check-model-prose.mjs).Count` → 现 `0`（B8 后 `≥1`） |
| 20 | 门禁体系现 12 门、末行 `gates <green>/12` | 末行文案写死在注释里 | `scripts/common/checks/check-operator-system.mjs:5` 原文 ``// 末行：`gates <green>/12`；任一门红 → exit 1。``；`:171` 原文 ``return { gates, green, text: `gates ${green}/12` }``；PRD:302 | `(rg -n "gates \$\{green\}/12" scripts/common/checks/check-operator-system.mjs).Count` → `1` |
| 21 | 骨架十条 / 键白名单现 0 实现 | 十码检索 0（查无记录：范围 `scripts/`、`src/`，方式 rg 十码，结果每个 0 文件） | PRD:302 原文 `**骨架校验十条**（门 15 的输出，校验骨架自身而非模型）`；PRD:334 原文 ``其余键在 `parseSkeleton` 阶段硬失败（`SKELETON_UNKNOWN_FIELD`，exit 2）`` | `(rg -l "SKELETON_" src scripts).Count` → 现 `0`（B6 后 `≥1`） |
| 22 | `modeling-conventions` 现 5 份文件，三份新 references 不存在 | Glob 得 `SKILL.md` + 4 份 references（查无记录：`decomposition.md` / `assembly.md` / `carriers.md`，方式 Glob，结果 0） | `skills/modeling-conventions/SKILL.md:17` 原文 `只做一件事：给出 'agent-modeling' / 'rule-modeling'（以及后续 skill 建模）共用的六条自查。具体拆解流程归各建模技能，本技能不复述。`；`references/model-contract.md:17` 原文 `- 单一表 'OPERATORS' 60 条：rule 14 + agent 22 + ...`；`references/conclusions.md:25` 原文 `## 别名表（新四码 ↔ 旧六码）`；PRD:413 | `(Get-ChildItem skills/modeling-conventions -Recurse -File).Count` → `5`（B8 后 `8`） |
| 23 | `output/` 与 `tmp/` 均 gitignored | 两行 | `.gitignore:33` 原文 `output/`；`.gitignore:29` 原文 `tmp/`；PRD:468 原文 `前 / 后 sha 清单：14 席全等` | `git check-ignore -v output/agents/senior-sdet.md` → 命中 `.gitignore:33` |
| 24 | rule 模型现存 1 个、产物 1 份 | 1 个 `index.json` | `data/docgen/models/rules/jsons/evidence-before-conclusion/index.json:1` 原文 `{`；`output/rules/evidence-before-conclusion.md:1` 原文 `# 说出口的结论必须有可核出处`；PRD:514 原文 ``rules 侧 `cnJoin` … 未类型化`` | `(Get-ChildItem data/docgen/models/rules/jsons -Directory).Count` → `1` |
| 25 | 11 席「多元素 `objects`」在 PRD 只给计数、未给名单 | PRD 给计数，本轮未逐席点数 | PRD:176 原文 `11 席多元素 'duty.action.objects' 迁成 'objectList'（3 席单元素保持数组）`；PRD:466 原文 `'rg -l '"op": "objectList"' … → 11 个文件`；`data/docgen/models/agents/jsons/reviewer-backend/index.json:44` 原文 `"objects": [` | `node -e`（按 `duty.action.objects.length > 1` 统计席数）→ 期望 `11`（见 §8 C3） |

---

## 3 需求条目（R-01…R-74）

> R 是「可被独立验收的需求单元」；一条 R 只装一个可判约束，语义码 / 骨架码不合并。R → TC 的总表见 §5。

| R | 需求（可判约束） | PRD 依据锚 | 挂的 V |
|---|---|---|---|
| R-01 | `data/docgen/registry/sem-scope.json` 存在且可读；集合内每个算子带 `in` / `out`，干净树报 `TYPE_MISSING : 0` 且 exit 0 | PRD:106 原文 `**B0 声明集合内每个渲染算子声明输入 / 输出语义类型**：集合清单是 'data/docgen/registry/sem-scope.json'`；PRD:463 | V-1 |
| R-02 | 删掉集合内一处 `out` → `TYPE_MISSING : 1`，exit 1 | PRD:465 原文 `` 副本删 1 处 → 'TYPE_MISSING : 1'，exit 1 ``；PRD:452 | V-3 |
| R-03 | 往只吃文本的位置塞产出判定值的算子 → `TYPE_MISMATCH : 1`，exit 1，首行给错配路径 | PRD:107 原文 `往「只吃文本」的位置塞一个「产出判定值」的算子，构建期非 0 退出，且首行给出错配路径`；PRD:464 | V-2 |
| R-04 | 集合外算子记 `TYPE_PENDING`（观察码）且不阻断（exit 0） | PRD:106 原文 `集合外算子记 'TYPE_PENDING'（观察码，不阻断）`；PRD:457 原文 `'TYPE_PENDING' 是观察码，不属四码，不计入任何断门。` | — |
| R-05 | 三个句式算子拆成「句框」与「列举」两类零件，且整句仍由句框算子唯一承载 | PRD:108；PRD:172 原文 `三个句式算子拆零件：整句仍由一个句框算子承载，列举算子只作它的子节点` | V-6 |
| R-06 | 拆完后 14 席产物逐席 sha 相等（相对 B1 前基线，0 席变化） | PRD:108 原文 `拆完后 14 席产物逐席 sha 相等（相对 B1 前基线，即本批允许 0 席变化）`；PRD:468 | V-6 |
| R-07 | 「前段顿号 + 末位或」切片逻辑从 2 处降为 1 处 | PRD:109 原文 `从 2 处降为 1 处（'rg -c "slice\(0, -1\)\.join\('、'\)"' 从 '2' 变 '1'）` | — |
| R-08 | 算子 args 不出现 `join` / `joiner` / `lastJoiner` / `sep` / `separator` / `glue` | PRD:110 原文 `算子 args 里不出现 'join' / 'joiner' / 'lastJoiner' / 'sep' / 'separator' / 'glue'` | — |
| R-09 | 类型声明与四码挂在 `OPERATORS` 上，agent / rule / 将来 skill 共用同一套校验 | PRD:111 原文 `类型声明与四码挂在 'OPERATORS' 上，agent、rule 与将来的 skill 共用同一套校验，不各写一份` | — |
| R-10 | 语义正确性三级（算子级单测 / 组合级类型 / 原意级冷读）各有独立判据，不互相替代 | PRD:112 原文 `语义正确性分三级且有独立判据：算子级（单测锁输入输出）、组合级（类型匹配）、原意级（黄金样本 + 冷读抽检），三级不互相替代` | — |
| R-11 | 11 节顺序 / 必填 / 出句算子写进 `skeletons/agent/base.json`，`sections.ts` 与 `TYPE_SECTIONS` 不再各持段序 | PRD:113 原文 `**段序从代码搬到骨架**：11 节的顺序、必填、出句算子写进 'data/docgen/models/skeletons/agent/base.json'` | V-10 |
| R-12 | 11 段统一返回 `Block[]` 并注册为 `SECTION_OPS` 的 11 项；不靠 `BLOCK_SECTIONS` 区分形态；`SECTION_OPS` 不并入 `OPERATORS` | PRD:114 原文 `11 个段统一返回 'Block[]'，注册为 'SECTION_OPS' 的 11 项；不靠 'BLOCK_SECTIONS' 垫片区分形态`；PRD:128 | V-8、V-9 |
| R-13 | 通用判据（归位、换席 / 删除测试、八类部件）只留一份在 `modeling-conventions`，两个建模技能只写各载体差异 | PRD:115 原文 `只保留一份（上移到 'skills/modeling-conventions'），'agent-modeling' / 'rule-modeling' 引用它` | V-14 |
| R-14 | 骨架键白名单：出现 `description` / `note` 等额外键 → `SKELETON_UNKNOWN_FIELD`，exit 2；原骨架 exit 0 | PRD:116；PRD:334；PRD:474 | V-12 |
| R-15 | 算子注册表 `reason` 12 处改 `spec` 指针，值只允许 `docs/...:§x` 形态 | PRD:412 原文 `` `reason` 12 处改文档指针（字段改 'spec'，值只允许 'docs/...:§x'）``；PRD:475 | V-13 |
| R-16 | 调用点不得内联散文实参 | PRD:116 原文 `调用点不得内联散文实参` | — |
| R-17 | 匹配规则：精确匹配通过；`text` 接受列表（列表可退化为文本）；反向不成立 | PRD:151 原文 ``精确匹配通过；'text' 接受列表（列表可退化为文本）；反向不成立`` | — |
| R-18 | 契约卡 `contracts/agent/duty.md` 的「语义类型」栏与代码同源 | PRD:153 原文 `契约卡 'contracts/agent/duty.md' 加「语义类型」栏，与代码同源。` | — |
| R-19 | 同一节点存在两种合法读法（AND / OR）且父参数未声明类型 → `AMBIGUOUS : 1` | PRD:454 原文 `同一节点有两种合法读法（AND / OR）且父参数未声明类型`；PRD:152 | — |
| R-20 | B1 迁移面（11 席 objects + 1 席 triggers）迁完后 `AMBIGUOUS : 0` | PRD:406 原文 `` `AMBIGUOUS : 0`（**仅限本项目已迁移面**：11 席 objects + 1 席 triggers；rules 侧未类型化，见 §7 遗留 7）`` | V-5 |
| R-21 | `NO_OPERATOR` 由人工评审记入该批清单（不设自动器），缺失即不算交付 | PRD:455 原文 `人工评审，记入该批清单（不设自动器）`；PRD:347 原文 `匹配不到报 'NO_OPERATOR'` | — |
| R-22 | `objectList.out = 'andList'`、`choiceList.out = 'orList'`，类型写在节点身份里 | PRD:171 原文 `` 'objectList.out = 'andList''，'choiceList.out = 'orList''；类型写在身份里，不写参数`` | V-4 |
| R-23 | 11 席多元素 `duty.action.objects` 迁 `objectList`、1 席 `seat.triggers` 迁 `choiceList` | PRD:466；PRD:406 | V-4 |
| R-24 | 歧义句被类型证明且字形不变（`reviewer-audit` 仍是「过程标准核对、轮际对账或交付审计」） | PRD:467 原文 `本批不改字形`；PRD:178 原文 `本批目标是「证明」而非「消除」歧义，改字形会改语义` | V-5 |
| R-25 | 冷读 ≥ 7/8 作观测项，不作阻断门 | PRD:469 原文 `独立 agent 只读卡面答 8 问，记录在 'docs/reports/'`；PRD:436 | V-7 |
| R-26 | 11 段统一返回 `Block[]`；`ban` 补 `h`；删 `BLOCK_SECTIONS` 与 `kind.ts` 三元判断 | PRD:196 原文 `11 段统一返回 'Block[]'；'ban' 补 'h' 参数；删 'BLOCK_SECTIONS' 与 'kind.ts:47' 的三元判断`；PRD:470 | V-8 |
| R-27 | `SECTION_OPS` 11 项，每项只含 `id` / `blocks`（`required` / `when` / `slots` 均不在算子侧） | PRD:471 原文 `` 每项只含 'id' / 'blocks'（'required' / 'when' / 'slots' 均不在算子侧）`` | V-9 |
| R-28 | 骨架 11 节、9 节带 `when`、合计 11 条条件、`frontmatter` 为唯一 `required: true` | PRD:251 原文 `合计 9 节带 'when'、11 条条件；'frontmatter' 是唯一 'required: true'。`；PRD:472 | V-10 |
| R-29 | 装配规则①：骨架 `sections` 数组顺序是节序唯一来源；`layout(type)` 返回合并后 id；`TYPE_SECTIONS` / `TYPE_TABLE` 删除 | PRD:277 | — |
| R-30 | 装配规则②：骨架**不**表达节内顺序 | PRD:278 原文 `骨架**不**表达节内顺序` | — |
| R-31 | 装配规则③：节内字形归该节算子；节间恰好一个空行、文末恰好一个换行归装配器 | PRD:279 原文 `**节间恰好一个空行、文末恰好一个换行**归装配器` | — |
| R-32 | 装配规则④：可选节 `when` 不满足静默跳过；必填节不得带 `when`，否则门 15 报 `SKELETON_WHEN_ON_REQUIRED` | PRD:280 | — |
| R-33 | 本期零派生：三个类型全指 `base`，`extends` 命中 0 | PRD:269 原文 `**本期零派生**：实测三个类型段序完全相同，'TYPE_TABLE' 的三个 key 全指向 'base'`；PRD:472 | — |
| R-34 | `resolveSkeleton(carrier, type)` 读 base 并按 `type` 合并同目录派生；本期等价于直读 base | PRD:271 | — |
| R-35 | 11 段尾随空行元素删除，改由装配器切节 | PRD:196 原文 `同时删掉 11 段尾随的空行元素（如 'sections.ts:565' 末尾的 ''''），改由装配器切节` | — |
| R-36 | section 算子不并入 `OPERATORS`；`OPERATORS` 不出现 `kind: 'section'` | PRD:128 原文 `不把 section 算子并入 'OPERATORS'`；PRD:488 | — |
| R-37 | `prose-scan` 的 `SECTION_SRC` 同批切到 `section-ops.ts`，`PROSE_SECTIONS` 5 → 11，`TREE_SCOPE_SECTIONS` 不与 `PROSE_SECTIONS` 合并 | PRD:409 原文 `` 'prose-scan' 的 'SECTION_SRC' 同批切到 'section-ops.ts'（'PROSE_SECTIONS' 5 → 11，口径从「CJK 字面量」改为「成句」；'TREE_SCOPE_SECTIONS' 维持现值，不与 'PROSE_SECTIONS' 合并）`` | — |
| R-38 | `SKELETON_VERSION`：`version` 不在引擎支持列表即报 | PRD:308 | — |
| R-39 | `SKELETON_OP_UNKNOWN`：节 `id` 不在 `SECTION_OPS` 即报 | PRD:309；PRD:411 原文 `注入未知节 'id' → 'SKELETON_OP_UNKNOWN : 1'` | — |
| R-40 | `SKELETON_WHEN_ON_REQUIRED`：`required: true` 的节带 `when` 即报 | PRD:310；PRD:411 原文 `给 'frontmatter' 加 'when' → 'SKELETON_WHEN_ON_REQUIRED : 1'` | — |
| R-41 | `SKELETON_PATH_UNKNOWN`：`when.path` 首段不在字段表，或 `when.key` 不在闭集即报 | PRD:311；PRD:515 原文 `'SKELETON_PATH_UNKNOWN' 只校首段` | — |
| R-42 | `SKELETON_DUP_ID`：同一骨架里 `id` 重复即报 | PRD:312 | — |
| R-43 | `SKELETON_EXTENDS_UNKNOWN`：派生 `extends` 指向不存在的基类即报 | PRD:313 | — |
| R-44 | `SKELETON_REQUIRED_REMOVED`：base 的必填 `id` 在合并结果里不存在，或 `required` 被改成 `false` | PRD:327 | — |
| R-45 | `SKELETON_REMOVE_UNKNOWN`：`remove: true` 但合并结果没有该 `id` | PRD:328 | — |
| R-46 | `SKELETON_AFTER_UNKNOWN`：`after: "x"` 但合并结果没有 `x` | PRD:329 | — |
| R-47 | `SKELETON_CYCLE`：`extends` 链成环 | PRD:330 | — |
| R-48 | 干净骨架上门 15 输出 `SKELETON_*` 全 0，且 `npm run check:impact` exit 0 | PRD:411 原文 `` 'check-operator-system' 门 15 → 'SKELETON_*' 全 0 ``；PRD:473 | V-11 |
| R-49 | 删 `SKILL.md:17`「具体拆解流程归各建模技能，本技能不复述」 | PRD:360；PRD:413 原文 `'rg -n "具体拆解流程归各建模技能" skills/modeling-conventions' → 0` | — |
| R-50 | 删 `model-contract.md:73` 的 agent 段清单 6 个 | PRD:361 | — |
| R-51 | 删 `prose-scan.mjs:8` 的 `SECTION_PROSE` 旧口径（方法体 CJK 字面量） | PRD:362 | — |
| R-52 | 删 `conclusions.md:25` 的叫法「新四码」 | PRD:363；PRD:413 原文 `'rg -n "新四码" skills/modeling-conventions' → 0` | — |
| R-53 | 改 `model-contract.md:17`「`OPERATORS` 60 条」为实测数，并补 `SECTION_OPS` 与骨架一节 | PRD:369；PRD:413 原文 `'rg -n "60 条" skills/modeling-conventions/references/model-contract.md' → 0` | — |
| R-54 | 改 `SKILL.md:22` 出口为 `NO_OPERATOR` / `NO_CARRIER`，新增算子走评审 | PRD:370 | — |
| R-55 | 改 `check-model-prose.mjs:13` 禁键补 `reason` | PRD:371 | — |
| R-56 | 改 `conclusions.md`：补语义四码 + 骨架十码 + 「码 → 器 → 命令」索引 | PRD:372 | — |
| R-57 | 改 `examples.md`：骨架 / 解构 / 拼装各补一条正反例 | PRD:373 | — |
| R-58 | 新增 `references/decomposition.md`（解构四步 + 三测试 + 散文三问 + 句子→槽对照） | PRD:378；PRD:476 | V-14 |
| R-59 | 新增 `references/assembly.md`（拼装四条 + 骨架选择只引用不决定 + `when` 两种原子 `{path,exists}` / `{key}` + 数组即全部满足 + 骨架禁描述键） | PRD:379；PRD:476 | V-14 |
| R-60 | 新增 `references/carriers.md`（agent / rule / skill 三张槽表与各自 `base` 引用） | PRD:380；PRD:476 | V-14 |
| R-61 | 不做运行期降级：校验失败一律构建期红 | PRD:120 原文 `不做运行期降级：校验失败一律构建期红，不做「渲染时告警并回退旧路径」` | — |
| R-62 | 不让模型表达组合：模型仍只给 `ref` / `path` | PRD:121 原文 `不让模型表达组合：模型仍只给 'ref' / 'path'，组合关系写在算子侧` | — |
| R-63 | 不重写 `COMPOSE_TABLE` 四个组合算子，只补类型声明 | PRD:122 原文 `不重写 'COMPOSE_TABLE' 的四个组合算子（'allOf' / 'anyOf' / 'oneOf' / 'not'）` | — |
| R-64 | 不删除零使用算子 `triggerPhrases` | PRD:123 原文 `不删除零使用算子 'triggerPhrases'`；PRD:508 | — |
| R-65 | 不改 14 席卡面文案（除 D 批已批准的 2 席变化外，要求零 diff） | PRD:124 原文 `不改 14 席卡面文案：除 D 批已批准的 2 席变化外，本 PRD 要求产物零 diff` | — |
| R-66 | 不做可视化编排 / 自定义 DSL | PRD:125 | — |
| R-67 | 只动 `skills/modeling-conventions/**`；rule / skill 骨架本期不做 | PRD:126；PRD:516 原文 `'rule' / 'skill' 的骨架本期不做` | — |
| R-68 | 不管语用层（语气、强调、修辞、省略） | PRD:127 | — |
| R-69 | AI 不直接改产物，产物只由 `cli.ts generate` 写 | PRD:129 原文 `AI 不直接改产物`；PRD:489 | — |
| R-70 | AI 不参与校验与出句，校验与出句全由脚本执行 | PRD:130 原文 `AI 不参与校验与出句`；PRD:397 | — |
| R-71 | 不用 NLP 判散文，只机判三种结构形态 | PRD:131 原文 `不用 NLP 判散文：只机判三种结构形态（骨架键白名单、注册表 'reason' 指针化、调用点字面量）` | — |
| R-72 | B0 出口三件：`TYPE_MISSING : 0`、`npm run check:impact` exit 0、14 席 sha 全等 | PRD:405 | — |
| R-73 | B7 出口四件：`reason` 0 命中、`spec` 12、14 席 sha 全等、`npm run check:impact` exit 0 | PRD:412 | — |
| R-74 | 三方职责边界：`docgen` 不做判定、`check-operator-system` 不产出文案 | PRD:394 原文 `` 'check-operator-system' | 判：语义四码、骨架十码、散文码 | 模型 + 骨架 + 算子表 | findings / exit code | 不产出文案；修法在 'conclusions.md' ``；PRD:395 原文 `` 'docgen' | 出句与出产物 | 模型 + 骨架 + 算子 | 'output/**' | 不做判定 `` | — |

---

## 4 用例

> 约定：类型列 **P = 正例**、**N = 负例**、**B = 边界**。全部负例在 `tmp/tc-lego/<case>/` 下跑副本，不动被跟踪件。判据一律写成「命令 + 期望首行 / 退出码」。
> 事实口径：`check-semantic-types.mjs`、`sem.ts`、`SECTION_OPS`、`parse-skeleton.ts`、`section-ops.ts`、`skeletons/agent/base.json` 当前**都不存在**（§2 第 10、11、12、21 行）；凡依赖它们的 TC，前置写「B0 后 / B4 后 / B5 后」，不把目标态当现状。
> sha 口径：`output/` 被 `.gitignore:33` 覆盖，`git diff output/` 恒空（§2 第 23 行）；因此「14 席 sha 全等」一律用**文件哈希快照**：批前 `(Get-ChildItem output/agents -Filter *.md | Get-FileHash).Hash` 落 `tmp/tc-lego/pre-<batch>.sha`，批后重算比对，差异行数必须为 `0`。此替代口径见 §8 C2。

### 4.1 B0 —— 语义类型声明与组合匹配（R-01…R-04、R-09、R-17、R-18、R-72）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-001 | R-01 / V-1 / B0 | P | B0 已落地；`sem-scope.json` 已建（schema 见 spec §2.2 C1） | 1) 读 `sem-scope.json`；2) 跑语义类型检查器 ① 算子表面 | B0 = 8 个（B1 后 10 个），集合内算子全带 `out`；首行 `TYPE_MISSING : 0`，exit 0 | `node scripts/common/checks/check-semantic-types.mjs` → 首行 `TYPE_MISSING : 0` 且 exit `0`；`node -e "const s=require('./data/docgen/registry/sem-scope.json');console.log((s.ops??[]).length)"` → 首行 `8`（B1 后 `10`）（PRD:463） |
| TC-002 | R-02 / V-3 / B0 | N | 同 TC-001；`tmp/tc-lego/` 可写 | 1) 复制 `data/` + `src/` 到 `tmp/tc-lego/tc002/`；2) 删掉副本里 `allOf` 的 `out`；3) 对副本跑检查器 | 副本报 `TYPE_MISSING : 1`，exit 1；真件仍 `0` | `node scripts/common/checks/check-semantic-types.mjs --root tmp/tc-lego/tc002` → 首行 `TYPE_MISSING : 1`，exit `1`；不带 `--root` → `TYPE_MISSING : 0`、exit `0`（PRD:465）。**判别力**：副本若仍 `0`，说明只数了名字没读 `out`，判红 |
| TC-003 | R-03 / V-2 / B0 | N | 同 TC-001；「只吃文本」的参数位已定位（spec 定） | 1) 副本里往该参数塞一个 `out: 'judge'` 的算子节点；2) 跑检查器 ② 模型组合点 | 副本报 `TYPE_MISMATCH : 1`，exit 1，首行含错配路径（父参数 + 子节点） | 同命令 `--root tmp/tc-lego/tc003` → 首行 `TYPE_MISMATCH : 1` 且含 `路径` 字段；exit `1`；真件 `TYPE_MISMATCH : 0`（PRD:464）。**判别力**：报 `0` 或首行无路径即判红 |
| TC-004 | R-04 / B0 | B | 同 TC-001 | 1) 在副本里把一个集合外算子当作被组合子节点；2) 跑检查器 | 记 `TYPE_PENDING ≥ 1`，但 exit 仍 0（观察码不阻断） | `node scripts/common/checks/check-semantic-types.mjs --root tmp/tc-lego/tc004` → 输出含 `TYPE_PENDING : ≥1` 且 exit `0`；若 exit `1` → 把观察码当断门，判红（PRD:457） |
| TC-005 | R-17 / B0 | B | 同 TC-001；匹配函数已落地 | 两向各造一例：① 列表产出塞进 `text` 位置 → 应通过；② 文本产出塞进 `andList` 位置 → 应报错 | ① `TYPE_MISMATCH : 0`；② `TYPE_MISMATCH : 1` | 两次 `--root tmp/tc-lego/tc005-{a,b}` 各跑一次 → ① exit `0`、② exit `1` 且 `TYPE_MISMATCH : 1`（PRD:151）。**说明**：只测一向不算过，反向不成立是该规则的一半 |
| TC-006 | R-09 / B0 | P | B0 已落地 | 1) 查类型字段挂在 `OPERATORS` 条目上；2) 用同一检查器跑 rule 载体 | 两载体同一器同一码表；不存在第二份校验实现 | `(rg -n "argsIn\|out:" src/docgen/models/shared/operators.ts).Count` → `≥2`；`node scripts/common/checks/check-semantic-types.mjs --carrier rule` → exit `0`；`(rg -l "check-semantic-types" src).Count` → `0`（校验只在 `scripts/`）（PRD:111） |
| TC-007 | R-18 / B0 | B | B0 已落地 | 1) 查契约卡 `duty` 的语义类型栏；2) 查它是否指向代码单源而非复述表 | 栏存在且指向 `sem.ts` / `operators.ts`；卡内不重复写语义枚举全表 | `(rg -n "语义类型" data/docgen/models/contracts/agent/duty.md).Count` → `≥1`；`(rg -n "sem\.ts\|operators\.ts" data/docgen/models/contracts/agent/duty.md).Count` → `≥1`；`node scripts/common/checks/check-contracts.mjs --carrier agent` → exit `0`（PRD:153）。见 §8 C6 |
| TC-008 | R-72 / B0 | P | B0 已落地且已提交；批前快照已存 | 1) 跑 `TYPE_MISSING`；2) 跑总门禁；3) 比对 14 席哈希 | 三件同时成立：`TYPE_MISSING : 0`、`npm run check:impact` exit 0、14 席差异 `0` | `node scripts/common/checks/check-semantic-types.mjs` → `TYPE_MISSING : 0`；`npm run check:impact` → exit `0`（节点：批出口）；哈希比对差异行数 `= 0`（PRD:405） |

### 4.2 B1 —— 列表节点身份与三算子拆零件（R-05…R-08、R-19…R-24、R-06）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-009 | R-19 / B1 | N | B1 已落地（`AMBIGUOUS` 检出上线） | 1) 副本里把 `reviewer-audit` 的 `seat.triggers` 退回迁移前形态（无 `choiceList`）；2) 跑检查器 ② | 副本报 `AMBIGUOUS : 1`，exit 1 | `node scripts/common/checks/check-semantic-types.mjs --root tmp/tc-lego/tc009` → 首行 `AMBIGUOUS : 1`，exit `1`；真件 `AMBIGUOUS : 0`（PRD:454） |
| TC-010 | R-20 / V-5 / B1 | P | B1 已落地；迁移面 = 11 席 objects + 1 席 triggers | 1) 跑检查器 ②；2) 核 `reviewer-audit` 的 `seat.triggers` 已节点化为 `choiceList`（其 `out` 见 TC-011）；3) 核 B1 后 `sem-scope.json` 的 `ops` 已追加到 10 个 | `AMBIGUOUS : 0`；该节点为 `choiceList`；`ops` 计数 `10` | `node scripts/common/checks/check-semantic-types.mjs` → `AMBIGUOUS : 0`，exit `0`；`node -e "const m=require('./data/docgen/models/agents/jsons/reviewer-audit/index.json');console.log((m.seat?.triggers??[])[0]?.op??'')"` → 首行 `choiceList`；`node -e "console.log(require('./data/docgen/registry/sem-scope.json').ops.length)"` → 首行 `10`（PRD:467、PRD:406） |
| TC-011 | R-22 / V-4 / B1 | B | B1 已落地 | 1) 读两处列表节点定义；2) 核 `out` 值 | `objectList.out = 'andList'`、`choiceList.out = 'orList'` | `node -e "import('./src/docgen/models/shared/operators.ts').then(m=>console.log(m.OPERATORS.objectList?.out, m.OPERATORS.choiceList?.out))"` → 首行 `andList orList`（PRD:171） |
| TC-012 | R-23 / V-4 / B1 | P | B1 已落地 | 按 V-4 两条 `rg -l` 取文件数 | `objectList` → 11 个文件；`choiceList` → 1 个文件（`reviewer-audit`） | `(rg -l '"op": "objectList"' data/docgen/models/agents/jsons --glob index.json).Count` → `11`；`(rg -l '"op": "choiceList"' data/docgen/models/agents/jsons --glob index.json).Count` → `1`，且文件名为 `reviewer-audit/index.json`（PRD:466） |
| TC-013 | R-23 / B1 | N | 同 TC-012 | 1) 副本里漏迁一席（保留数组）；2) 重跑两条计数 | `objectList` → `10 ≠ 11`，判红 | 副本：`(rg -l '"op": "objectList"' tmp/tc-lego/tc013/data/docgen/models/agents/jsons --glob index.json).Count` → `10`；真件：`(rg -l '"op": "objectList"' data/docgen/models/agents/jsons --glob index.json).Count` → `11`（PRD:176）。**判别力**：只迁 10 席也会「命令跑得通」，靠计数卡住 |
| TC-014 | R-05 / V-6 / B1 | P | B1 已落地 | 1) 查三个句式算子拆出「句框」与「列举」两类；2) 核整句仍由句框算子承载（列举只作子节点） | 三类零件都在；不存在「列举算子单独承载整句」的调用点 | `(rg -n "objectList\|choiceList" src/docgen/models/shared/operators.ts).Count` → `≥2`；`node -e "const fs=require('fs');const d='data/docgen/models/agents/jsons';const rows=[];for(const s of fs.readdirSync(d)){const p=d+'/'+s+'/index.json';if(!fs.existsSync(p))continue;const m=JSON.parse(fs.readFileSync(p,'utf8'));rows.push(s+'='+(m?.seat?.description?.children??[]).map(x=>x.op).join(','))};console.log(rows.join(' '))"` → 首行含 `reviewer-audit=occasionBrief` 与 `senior-sdet=sdetBrief`，14 席根 `op` 全为句框算子（`dispatchReview` / `occasionBrief` / `sdetBrief` / `readingBrief`），不出现 `objectList` / `choiceList`（PRD:172、RES:29） |
| TC-015 | R-07 / B1 | B | B1 已落地 | 跑目标 4 的原命令 | 计数从 `2` 变 `1` | `(rg -c "slice\(0, -1\)\.join\('、'\)" src/docgen/models/shared/operators.ts)` → `1`（PRD:109、§2 第 5 行现 `2`） |
| TC-016 | R-07 / B1 | N | 同 TC-015 | 1) 副本里抽出公共函数但保留另一处内联复制；2) 重跑计数 | 计数仍 `2` → 判红 | 副本计数 `2` → 判红；真件 `1`。**说明**：本 TC 防「新建了函数但没替换调用点」的假完成 |
| TC-017 | R-08 / B1 | B | B1 已落地；黑名单回归资产已存在（§2 第 16 行） | 1) 跑 D-5 结构测试；2) 在 args 声明里检索 6 个禁词 | 6 词在算子 args 里 0 命中；结构测试 exit 0 | `node --test src/docgen/models/agents/test/d-join-structure.test.ts` → exit `0`；`(rg -n "\bjoiner\b\|lastJoiner\|\bseparator\b\|\bglue\b" src/docgen/models/shared/operators.ts).Count` → `0`（仅 `joinKids` 内部变量豁免，见 PRD:484） |
| TC-018 | R-06 / V-6 / B1 | P | B1 已落地；B1 前快照已存 | 1) 重生成 14 席；2) 与 B1 前快照比对 | 14 席哈希全等，差异 `0` | `node src/docgen/builders/cli.ts generate --kind agent` 后哈希比对 → 差异 `0`（PRD:468、§2 第 23 行） |
| TC-019 | R-24 / V-5 / B1 | B | B1 已落地 | 在产物里检索歧义原句 | 原句仍在（`2` 处），字形未改 | `(rg -n "过程标准核对、轮际对账或交付审计" output/agents/reviewer-audit.md).Count` → `2`（§2 第 14 行）。若为 `0` → 改了字形，判红（PRD:467） |
| TC-021 | R-21 / B1 | N | B1 已落地；清单落点已由 spec §2.2 C4 定 | 1) 打开该批建模清单；2) 核三列结构；3) 检索 `NO_OPERATOR` 记录 | 三列（句子原文 / 无算子无字段 / 处置）齐；至少 1 条记录；0 条即判红 | `Test-Path docs/reports/2026-12-10-operator-lego-foundation/no-operator.md` → `True`；`(rg -c "NO_OPERATOR" docs/reports/2026-12-10-operator-lego-foundation/no-operator.md).Count` → `≥1`；`(rg -c "句子原文" docs/reports/2026-12-10-operator-lego-foundation/no-operator.md).Count` → `≥1`；`(rg -c "处置" docs/reports/2026-12-10-operator-lego-foundation/no-operator.md).Count` → `≥1`（PRD:455） |

### 4.3 B2 —— 歧义句被证明 + 冷读观测（R-25、R-10）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-020 | R-25 / R-10 / V-7 / B2 | P | B2 已落地；冷读记录落 `docs/reports/` | 1) 查冷读记录文件；2) 核得分与八问逐条有答案 | 得分 ≥ 7/8；`cold-read.md` 含 Q1–Q8 八行且每行 ≥1 句；记录存在但**不**进任何断门 | `Test-Path docs/reports/2026-12-10-operator-lego-foundation/cold-read.md` → `True`；`(Select-String -Path docs/reports/2026-12-10-operator-lego-foundation/cold-read.md -Pattern '^Q[1-8]').Count` → `8`；`(rg -n "7/8|8/8" docs/reports/2026-12-10-operator-lego-foundation/cold-read.md).Count` → `≥1`。**说明**：三级判据独立 = 算子级单测（TC-006 侧）、组合级（TC-003）、原意级（本 TC），缺一级判红；本 TC 只记观测，进不了断门 |

### 4.4 B3 —— 11 段形态统一（R-26、R-35）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-022 | R-26 / V-8 / B3 | P | B3 已落地 | 跑 V-8 两条 `rg` | `BLOCK_SECTIONS` 0 命中；旧 `ban` 签名 0 命中 | `(rg -n "BLOCK_SECTIONS" src).Count` → `0`；`(rg -n "ban\(M: ModelView, shared: SharedView\)" src).Count` → `0`（PRD:470、§2 第 7、9 行现为 `4` / `1`） |
| TC-023 | R-35 / B3 | B | B3 已落地 | 1) 检索 11 段函数体是否仍以空串收尾；2) 检索 `sections.ts:565` 的原形态 | 11 段不再以 `''` 收尾；原 `:565` 形态 0 命中 | `(rg -n ", ''\]" src/docgen/models/agents/render/sections.ts).Count` → `0`；`(rg -n "return \['## 本席清单', \.\.\.tableLines" src/docgen/models/agents/render).Count` → `0`（PRD:196、PRD:279） |
| TC-026 | R-31 / B3 | B | B3 已落地 | 1) 数每份产物的 `##` 节数；2) 数连续空行；3) 数文末换行 | 三条可复算断言：① 每份 `\n\n## ` 计数 = 该席合并骨架出节数 − 1（`frontmatter` 出 YAML 不含 `##`）；② `\n\n\n` 计数 = 0；③ 文件末 `\n` 计数 = 1 | `node -e "const fs=require('fs');const d='output/agents';const bad=[];for(const f of fs.readdirSync(d).filter(x=>x.endsWith('.md'))){const t=fs.readFileSync(d+'/'+f,'utf8');const a=(t.match(/\n\n## /g)||[]).length,b=(t.match(/\n\n\n/g)||[]).length,c=(t.match(/\n$/g)||[]).length;if(b!==0||c!==1)bad.push(f+' '+a+'/'+b+'/'+c);else console.log(f,a,b,c)}console.log('bad='+bad.length)"` → 末行 `bad=0`（②③ 全过）；第 2 列逐席为 `10`（`evidence-reader` / `reviewer-actuary` / `reviewer-ai` / `reviewer-audit`）/ `9`（`senior-sdet`）/ `7`（其余 9 席）——可选节按 `when` 跳过，故「一律 10」不成立，判据取「与各席出节数一致」而非固定值（PRD:279） |

### 4.5 B4 —— `SECTION_OPS` 与 prose-scan 切换（R-27、R-37、R-12、R-36）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-028 | R-27 / V-9 / B4 | P | B4 已落地 | 1) 数 `SECTION_OPS` 键；2) 逐项查键集 | 11 项；每项键 ⊆ `{id, blocks}` | `node -e "import('./src/docgen/models/agents/render/section-ops.ts').then(m=>{const k=Object.keys(m.SECTION_OPS);const bad=k.filter(x=>Object.keys(m.SECTION_OPS[x]).some(y=>!['id','blocks'].includes(y)));console.log(k.length,bad.length)})"` → 首行 `11 0`（PRD:471） |
| TC-029 | R-27 / B4 | N | 同 TC-028 | 1) 副本里给某项加 `required` / `when` / `slots`；2) 重跑计数 | `bad.length ≥ 1` → 判红 | 副本首行 `11 1` → 判红；真件 `11 0`。**说明**：`slots` / `repeat` 是 PRD 明确删除的死字段（PRD:209），加回来必须被这行抓到 |
| TC-030 | R-37 / B4 | P | B4 已落地 | 1) 查 `SECTION_SRC`；2) 查 `PROSE_SECTIONS` 条数；3) 查 `TREE_SCOPE_SECTIONS` 是否未被合并；4) 记切换前 / 后命中数 | 源指向 `section-ops.ts`；`PROSE_SECTIONS` 11 项；两集合仍分开；正文命中数「改前 N / 改后 M」逐条归因，`M < N` 时每条给出「旧口径误报」的证据（旧=CJK 字面量口径、新=`isSentenceLiteral`） | `(rg -n "const SECTION_SRC" scripts/common/checks/prose-scan.mjs)` → 首行含 `section-ops.ts`；`node -e "import('./scripts/common/checks/prose-scan.mjs').then(m=>console.log(m.PROSE_SECTIONS.length))"` → 首行 `11`；`(rg -n "TREE_SCOPE_SECTIONS" scripts/common/checks/prose-scan.mjs).Count` → `≥2` 且不与 `PROSE_SECTIONS` 同一数组；`node scripts/common/checks/prose-scan.mjs --check` 的命中行数记「改前 N → 改后 M」，并对 `M < N` 的每条在 `docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md` 记「旧口径误报证据」（PRD:409、§2 第 18 行现为 5 项 + `sections.ts`） |
| TC-031 | R-37 / B4 | N | 同 TC-030 | 1) 副本里把 `PROSE_SECTIONS` 置空（模拟切换后分母归零）；2) 跑 `check-expressiveness` | 扫描分母为 0 → 判「判据失能」红，不得报绿 | `node scripts/common/checks/check-expressiveness.mjs --check --root tmp/tc-lego/tc031` → exit `1`（或输出含「扫描 0 个」）；真件 exit `0`（PRD:409 原文 `'SECTION_PROSE' 扫描分母非空`） |
| TC-032 | R-12 / V-9 / B4 | P | B4 已落地；B4 前快照已存 | 重生成后比 14 席哈希 | 差异 `0` | `node src/docgen/builders/cli.ts generate --kind agent` 后哈希比对 → 差异 `0`（PRD:409、PRD:471） |
| TC-033 | R-12 / B4 | B | B4 已落地 | 1) 取 `SECTION_OPS` 键集与 `OPERATORS` 键集；2) 求交集 | 交集为空（11 个段名都不是算子名）；两表独立可寻址 | `node -e "Promise.all([import('./src/docgen/models/agents/render/section-ops.ts'),import('./src/docgen/models/shared/operators.ts')]).then(([a,b])=>{const A=Object.keys(a.SECTION_OPS),B=new Set(Object.keys(b.OPERATORS));console.log(A.filter(x=>B.has(x)).length)})"` → 首行 `0`（PRD:128、PRD:198） |
| TC-027 | R-36 / B4 | N | B4 已落地 | 1) 副本里把一个 section 算子塞进 `OPERATORS` 并打 `kind:'section'`；2) 用真件同一条断言复跑 | 真件 section 族条目 `0`；副本注入后计数变 `1`（判据能抓到） | 真件 `node -e "import('./src/docgen/models/shared/operators.ts').then(m=>{const n=Object.values(m.OPERATORS).filter(o=>o.kind==='section').length;console.log(n);process.exit(n===0?0:1)})"` → 首行 `0`、exit `0`；副本 `(rg -n "kind: 'section'" tmp/tc-lego/tc027/src/docgen/models/shared/operators.ts).Count` → `1`；真件 `(rg -n "kind: 'section'" src/docgen/models/shared/operators.ts).Count` → `0`（PRD:488） |

### 4.6 B5 —— 骨架驱动段序（R-28、R-11、R-29、R-30、R-32…R-34、R-65）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-034 | R-28 / V-10 / B5 | P | B5 已落地；`base.json` 已建 | 1) 读合并后骨架；2) 数节数、带 `when` 的节数、`when` 条件总数、`required` 数 | 11 节；9 节带 `when`；条件共 11 条；`frontmatter` 唯一 `required: true` | `node -e "const s=require('./data/docgen/models/skeletons/agent/base.json');const w=s.sections.filter(x=>x.when).length;const c=s.sections.reduce((n,x)=>n+(x.when?.length??0),0);const r=s.sections.filter(x=>x.required).length;console.log(s.sections.length,w,c,r)"` → 首行 `11 9 11 1`（PRD:251、PRD:472） |
| TC-035 | R-28 / B5 | N | 同 TC-034 | 1) 副本里删掉一节；2) 重跑四项计数 | 节数 `10 ≠ 11` → 判红 | 副本：`node -e "const s=require('./tmp/tc-lego/tc035/data/docgen/models/skeletons/agent/base.json');const w=s.sections.filter(x=>x.when).length;const c=s.sections.reduce((n,x)=>n+(x.when?.length??0),0);const r=s.sections.filter(x=>x.required).length;console.log(s.sections.length,w,c,r)"` → 首行 `10 9 11 1`；真件同命令（路径 `./data/docgen/models/skeletons/agent/base.json`）→ `11 9 11 1` |
| TC-036 | R-11 / V-10 / B5 | B | 同 TC-034 | 1) 检索 `TYPE_SECTIONS`；2) 查 `kind.ts` 读骨架的入口 | `TYPE_SECTIONS` 0 命中；`kind.ts` 只从 `resolveSkeleton` 取节序 | `(rg -n "TYPE_SECTIONS" src).Count` → `0`；`(rg -n "resolveSkeleton" src/docgen/models/agents/kind.ts).Count` → `≥1`（PRD:472、§2 第 7 行现为 `6`） |
| TC-037 | R-32 / V-11 / B5 | B | B5 已落地；门 15 已接（B6） | 1) 副本里给 `frontmatter` 加 `when`；2) 跑门 15 | 报 `SKELETON_WHEN_ON_REQUIRED : 1`，exit 1 | `node scripts/common/checks/check-operator-system.mjs --root tmp/tc-lego/tc037` → 输出含 `SKELETON_WHEN_ON_REQUIRED : 1`，exit `1`；真件 `: 0`（PRD:411、PRD:280） |
| TC-038 | R-33 / B5 | B | B5 已落地 | 跑本期零派生两条判据 | `extends` 在骨架目录 0 命中；三个类型均解析为 11 节（同指 base） | `(rg -l "extends" data/docgen/models/skeletons/).Count` → `0`；`node -e "import('./src/docgen/models/agents/render/parse-skeleton.ts').then(m=>console.log(['ReviewerModel','AuditorModel','RespondentModel'].map(t=>m.resolveSkeleton('agent',t).sections.length).join(' ')))"` → 首行 `11 11 11`（PRD:269、PRD:472） |
| TC-039 | R-34 / B5 | B | B5 已落地 | 1) 三个类型各跑一次 `resolveSkeleton`；2) 副本骨架目录加一份最小派生（`type` + `extends:"base"`）后重跑 | 三次均等价直读 `agent/base.json`（各 11 个 id）；派生合并半段**人工观测，不进断门**（本期零派生，造派生只为证明「第一个派生落地时不改解析代码」） | `node -e "import('./src/docgen/models/agents/render/parse-skeleton.ts').then(m=>console.log(['ReviewerModel','AuditorModel','RespondentModel'].map(t=>m.resolveSkeleton('agent',t).sections.length).join(' ')))"` → 首行 `11 11 11`；派生合并半段：人工观测，不进断门（PRD:271） |
| TC-040 | R-65 / B5 | P | B5 已落地；B5 前快照已存 | 重生成后比 14 席哈希 | 差异 `0`；不为 0 时以 `docs/reports/evidence/2026-12-08-core-rollout/d-signoff.md` 的 sha 为准 | 哈希比对 → 差异行数 `0`；差异不为 0 时与该证据里的 sha 逐席比对：仅在证据标记的 2 席内 → 逐席说明，其余 → 判红（PRD:124、PRD:472） |
| TC-041 | R-32 / B5 | N | B5 已落地；`tmp/tc-lego/tc041/` 副本只含骨架目录 | 1) 副本里删掉可选节 `checklist`（等价于该节 `when` 不满足时不出现在产物）；2) 用 `parseSkeleton` 读副本骨架数节数；3) 真件跑同一条节数断言 | 副本首行 `10`，解析不抛错（可选节缺失静默跳过、无 `SKELETON_*` 码）；断言脚本因 `10 ≠ 11` exit `1`（说明该判据真的能抓到少一节）；真件 `11`、exit `0` | 真件：`node -e "import('./src/docgen/models/agents/render/parse-skeleton.ts').then(m=>console.log(m.resolveSkeleton('agent','ReviewerModel').sections.length))"` → 首行 `11`，exit `0`；副本：`node -e "import('./src/docgen/models/agents/render/parse-skeleton.ts').then(m=>{const n=m.parseSkeleton('tmp/tc-lego/tc041/data/docgen/models/skeletons/agent/base.json').sections.length;console.log(n);process.exit(n===11?0:1)})"` → 首行 `10`，exit `1`（PRD:280） |
| TC-024 | R-29 / V-10 / B5 | B | B5 已落地（节序迁出后） | 1) 检索段序表；2) 查 `layout()` 取值来源 | `TYPE_SECTIONS` / `TYPE_TABLE` 0 命中；`layout(type)` 返回合并后节 id 列表 | `(rg -n "TYPE_SECTIONS\|TYPE_TABLE" src).Count` → `0`；`node -e "import('./src/docgen/models/agents/kind.ts').then(m=>console.log(m.kind.layout('ReviewerModel').join(' ')))"` → 首行 `frontmatter duty must never conflict checklist outputFormat outputs permissions ban escalation`（11 个 id，逐字等于合并后骨架的 `sections` 顺序）（PRD:277、PRD:472） |
| TC-025 | R-30 / B5 | B | B5 已落地 | 在骨架 JSON 里检索节内顺序类键 | 骨架不含 `order` / `sequence` / `children` 等节内顺序键 | `(rg -n '"order"\|"sequence"\|"children"' data/docgen/models/skeletons).Count` → `0`（无命中时命令无输出、计数 `0`）；白名单外的键由 TC-053 兜（PRD:278、PRD:334） |

### 4.7 B6 —— 门 15 骨架十条与键白名单（R-38…R-49）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-042 | R-48 / V-11 / B6 | P | B6 已落地；`iteration-log.md` 已建 | 1) 干净树跑门 15；2) 核末行门数；3) 核账本里的零派生行 | `SKELETON_*` 全 0，末行 `gates 13/13`，exit 0；合并后四码（`REQUIRED_REMOVED` / `REMOVE_UNKNOWN` / `AFTER_UNKNOWN` / `CYCLE`）本期分母 0 → 记 `n/a`，不判失能红，账本记一行 `skeleton-derived 0` | `node scripts/common/checks/check-operator-system.mjs` → 每个 `SKELETON_*` 均 `: 0`，末行 `gates 13/13`，exit `0`；`(rg -n "skeleton-derived 0" docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md).Count` → `≥1`（PRD:411、PRD:473） |
| TC-043 | R-38 / B6 | N | 同 TC-042 | 副本里把 `version` 改为引擎不支持的值（如 `99`） | `SKELETON_VERSION : 1` | 同命令 `--root tmp/tc-lego/tc043` → 输出含 `SKELETON_VERSION : 1`，exit `1`（PRD:308） |
| TC-044 | R-39 / V-11 / B6 | N | 同 TC-042 | 副本里把某节 `id` 改成 `SECTION_OPS` 里没有的名字 | `SKELETON_OP_UNKNOWN : 1`，exit 1 | 同命令 `--root tmp/tc-lego/tc044` → 输出含 `SKELETON_OP_UNKNOWN : 1`，exit `1`（PRD:411） |
| TC-045 | R-40 / V-11 / B6 | N | 同 TC-042 | 副本里给 `frontmatter`（`required: true`）加 `when` | `SKELETON_WHEN_ON_REQUIRED : 1`，exit 1 | 同命令 `--root tmp/tc-lego/tc045` → 输出含 `SKELETON_WHEN_ON_REQUIRED : 1`，exit `1`（PRD:411）。与 TC-037 的区别：本 TC 只验码与退出码，TC-037 验 B5 出口口径 |
| TC-046 | R-41 / B6 | N | 同 TC-042 | 副本里把 `when.path` 首段改成字段表里没有的键（如 `foo.bar`）；再单独把 `when.key` 改成闭集外的值 | 两例各报 `SKELETON_PATH_UNKNOWN : 1` | 两次 `--root tmp/tc-lego/tc046-{a,b}` → 各含 `SKELETON_PATH_UNKNOWN : 1`（PRD:311）。**说明**：只测一例不算过——`path` 与 `key` 是两条分支 |
| TC-047 | R-42 / B6 | N | 同 TC-042 | 副本里复制一节使同一骨架内 `id` 重复 | `SKELETON_DUP_ID : 1` | 同命令 `--root tmp/tc-lego/tc047` → 输出含 `SKELETON_DUP_ID : 1`（PRD:312） |
| TC-048 | R-43 / B6 | N | 同 TC-042；夹具 `tmp/tc-lego/derived-cases/` 已建 | 在共用夹具里新增一份派生，`extends` 指向不存在的基类名 | `SKELETON_EXTENDS_UNKNOWN : 1` | 共用命令 `node scripts/common/checks/check-operator-system.mjs --root tmp/tc-lego/derived-cases` → 输出含 `SKELETON_EXTENDS_UNKNOWN : 1`，exit `1`（TC-048…051 共用一次门跑，夹具表驱动） |
| TC-049 | R-44 / B6 | N | 同 TC-048 | 夹具里派生写 `{ "id": "frontmatter", "remove": true }` | `SKELETON_REQUIRED_REMOVED : 1`（删节与放宽都算丢失） | 共用命令同上 → 输出含 `SKELETON_REQUIRED_REMOVED : 1`；再把 `required` 改 `false` → 同码仍 `1` |
| TC-050 | R-45 / B6 | N | 同 TC-048 | 夹具里对合并结果不存在的 `id` 写 `remove: true` | `SKELETON_REMOVE_UNKNOWN : 1` | 共用命令同上 → 输出含 `SKELETON_REMOVE_UNKNOWN : 1` |
| TC-051 | R-46 / B6 | N | 同 TC-048 | 夹具里对不存在的 `id` 写 `after: "x"` | `SKELETON_AFTER_UNKNOWN : 1` | 共用命令同上 → 输出含 `SKELETON_AFTER_UNKNOWN : 1` |
| TC-052 | R-47 / B6 | N | 独立夹具 `tmp/tc-lego/derived-cycle/`（成环会整体抛错，与另 4 码分开避免计数污染） | 夹具里造两份派生互相 `extends` 成环 | `SKELETON_CYCLE : 1`（不得栈溢出 / 不得挂死） | `node scripts/common/checks/check-operator-system.mjs --root tmp/tc-lego/derived-cycle` → 输出含 `SKELETON_CYCLE : 1`，exit `1`，且进程在超时内退出 |
| TC-053 | R-14 / V-12 / B6 | N | 同 TC-042 | 1) 副本里给 `frontmatter` 加 `"description": "…"`；2) 对副本跑门 15 入口 | `SKELETON_UNKNOWN_FIELD`，exit **2**（解析期错误，进不了门 15）；原骨架 exit 0 | `node scripts/common/checks/check-operator-system.mjs --root tmp/tc-lego/tc053` → exit `2` 且输出含 `SKELETON_UNKNOWN_FIELD`；真件不带 `--root` → exit `0`（PRD:334、PRD:474）。**说明**：`cli.ts generate` 不认 `--root`（spec §3.1），副本侧只走 `check-operator-system --root` 或 `parseSkeleton('<副本骨架路径>')` |

### 4.8 B7 —— 注册表去散文（R-15、R-16、R-55）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-054 | R-15 / V-13 / B7 | P | B7 已落地 | 跑 V-13 两条计数 | `reason` 0 命中；`spec` 12 处 | `(rg -n "reason: '" src/docgen/models/shared/operators.ts).Count` → `0`；`(rg -c "spec: '" src/docgen/models/shared/operators.ts)` → `12`（PRD:475、§2 第 6 行现为 `12` / `0`） |
| TC-055 | R-15 / B7 | N | 同 TC-054 | 1) 检索 `spec` 值形态；2) 副本里把一个 `spec` 值改成裸散文（如 `spec: '因为组合层还没覆盖'`） | 值必须形如 `docs/...:§x`；裸散文出现即判红 | `node --experimental-strip-types -e "import('./src/docgen/models/shared/operators.ts').then(m=>{const bad=Object.values(m.OPERATORS).map(o=>o.spec).filter(Boolean).filter(v=>!/^docs\/.+\.md:.+§/.test(v));console.log(bad.length)})"` → 首行 `0`；副本注入后 → `1` → 判红（PRD:412） |
| TC-056 | R-55 / B8 | B | B8 已落地；副本 `tmp/tc-lego/tc056/` 里给某模型加 `reason` 键 | 1) 查禁键集是否含 `reason`；2) 跑导出函数 `scanModelProse({ repoRoot })` | 禁键含 `reason`；副本输出现 `ForbiddenProseKey` | `(rg -n "'reason'" scripts/common/checks/check-model-prose.mjs).Count` → `≥1`；`node -e "import('./scripts/common/checks/check-model-prose.mjs').then(m=>console.log(m.scanModelProse({repoRoot:'tmp/tc-lego/tc056'}).map(f=>f.code).join(',')))"` → 输出含 `ForbiddenProseKey`（真件：同调用不带 `repoRoot` → 输出不含该码）（PRD:371、§2 第 19 行） |
| TC-057 | R-16 / B7 | B | B7 已落地 | 逐调用点人工过一遍；辅助计数与两道门同批跑 | 人工观测，不进断门：结论一句话「调用点无内联散文实参」；辅助留痕三项全绿 | 人工观测，不进断门（逐调用点人工过一遍，结论一句话）。留痕：`(rg -n "reason: '\|note: '" src/docgen/models/shared/operators.ts).Count` → `0`；`node scripts/common/checks/check-operator-system.mjs` → exit `0`（门 8/9 不破）；`node scripts/common/checks/check-expressiveness.mjs --check` → exit `0`（PRD:116） |

### 4.9 B8 —— 建模侧改造（R-49…R-60、R-13）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-058 | R-49 / B8 | N | B8 已落地 | 跑 B8 出口原命令 | 原句 0 命中 | `(rg -n "具体拆解流程归各建模技能" skills/modeling-conventions).Count` → `0`（PRD:413、§2 第 22 行现为 `1`） |
| TC-059 | R-50 / B8 | N | 同 TC-058 | 1) 检索 `model-contract.md` 的 agent 段清单；2) 查该节是否只剩指向骨架的一行 | 段清单 6 个的枚举 0 命中 | `(rg -n "agent 为 'frontmatter' / 'checklist' / 'never' / 'outputFormat' / 'outputs' / 'escalation'" skills/modeling-conventions/references/model-contract.md).Count` → `0`（PRD:361） |
| TC-060 | R-51 / B8 | N | 同 TC-058 | 1) 查 `SECTION_PROSE` 的口径描述；2) 查扫描目标 | 口径不再是「方法体 CJK 字面量」，目标是 `section-ops.ts`，且与实际扫描对象一致（不得 0 命中假绿 / ENOENT 红） | `(rg -n "CJK" scripts/common/checks/prose-scan.mjs).Count` → `0`；`node scripts/common/checks/prose-scan.mjs --check` → exit `0` 且扫描分母 `≥1`（PRD:362、PRD:409） |
| TC-061 | R-52 / B8 | N | 同 TC-058 | 跑 B8 出口原命令 | 「新四码」0 命中 | `(rg -n "新四码" skills/modeling-conventions).Count` → `0`（PRD:413、§2 第 22 行现为 `2`） |
| TC-062 | R-53 / B8 | P | 同 TC-058 | 1) 检索「60 条」；2) 查实测数是否写入；3) 查是否补 `SECTION_OPS` 与骨架一节 | 「60 条」0 命中；出现实测算子数；出现 `SECTION_OPS` 与「骨架」两节 | `(rg -n "60 条" skills/modeling-conventions/references/model-contract.md).Count` → `0`；`(rg -n "SECTION_OPS" skills/modeling-conventions/references/model-contract.md).Count` → `≥1`；`(rg -n "^## .*骨架" skills/modeling-conventions/references/model-contract.md).Count` → `≥1`（PRD:369） |
| TC-063 | R-54 / B8 | P | 同 TC-058 | 检索 SKILL.md 的出口句 | 出口含 `NO_OPERATOR` 与 `NO_CARRIER`；原「回退改文案或交人」消失 | `(rg -n "NO_OPERATOR\|NO_CARRIER" skills/modeling-conventions/SKILL.md).Count` → `≥2`；`(rg -n "落不下就回退改文案" skills/modeling-conventions).Count` → `0`（PRD:370） |
| TC-064 | R-56 / B8 | B | 同 TC-058 | 1) 查四码是否在 `conclusions.md`；2) 查十码；3) 查「码 → 器 → 命令」索引 | 4 码 + 10 码 + 索引行都在，且每码能查到器名与命令 | `node -e "const fs=require('fs');const t=fs.readFileSync('skills/modeling-conventions/references/conclusions.md','utf8');const codes=['TYPE_MISSING','TYPE_MISMATCH','AMBIGUOUS','NO_OPERATOR','SKELETON_VERSION','SKELETON_OP_UNKNOWN','SKELETON_WHEN_ON_REQUIRED','SKELETON_PATH_UNKNOWN','SKELETON_DUP_ID','SKELETON_EXTENDS_UNKNOWN','SKELETON_REQUIRED_REMOVED','SKELETON_REMOVE_UNKNOWN','SKELETON_AFTER_UNKNOWN','SKELETON_CYCLE'];console.log(codes.filter(c=>t.includes(c)).length)"` → 首行 `14`；`(rg -n "码 → 器\|码→器\|器 → 命令" skills/modeling-conventions/references/conclusions.md).Count` → `≥1`（PRD:372） |
| TC-065 | R-57 / B8 | B | 同 TC-058 | 1) 数 `examples.md` 判例条数；2) 核骨架 / 解构 / 拼装三类各有一条正反例 | 三类各 ≥1 条正例 + 1 条反例 | `(rg -c "expect: pass" skills/modeling-conventions/references/examples.md)` 与 `(rg -c "expect: fail" skills/modeling-conventions/references/examples.md)` → 两者都 ≥ `3`；`(rg -n "骨架\|解构\|拼装" skills/modeling-conventions/references/examples.md).Count` → 三类名称均命中（PRD:373） |
| TC-066 | R-58 / V-14 / B8 | P | 同 TC-058 | 1) 查文件存在；2) 核四步 + 三测试 + 散文三问 + 句子→槽对照 | 文件在，五块内容齐 | `Test-Path skills/modeling-conventions/references/decomposition.md` → `True`；文件内 `归位` / `换席` / `删除测试` / `可判` / `散文` 五个词各 `≥1`（PRD:378） |
| TC-067 | R-59 / V-14 / B8 | P | 同 TC-058 | 1) 查文件；2) 核拼装四条 + 骨架选择只引用不决定 + `when` 两种原子（`{path,exists}` / `{key}`）+ 数组即全部满足 + 骨架禁描述键 | 五块齐 | `Test-Path skills/modeling-conventions/references/assembly.md` → `True`；文件内 `节序` / `节内顺序` / `标题与空行` / `when` / `禁描述键` 各 `≥1`；`(rg -n "数组即全部满足" skills/modeling-conventions/references/assembly.md).Count` → `≥1`；`(rg -n "第三种|三种" skills/modeling-conventions/references/assembly.md).Count` → `0`（口径已由 spec §2.2 C8 裁决：只两种原子） （PRD:379） |
| TC-068 | R-60 / V-14 / B8 | P | 同 TC-058 | 1) 查文件；2) 核三张槽表 + 各自 `base` 引用 | agent / rule / skill 三张表都在；各自指向自己的 `base` | `Test-Path skills/modeling-conventions/references/carriers.md` → `True`；`(rg -n "agent\|rule\|skill" skills/modeling-conventions/references/carriers.md).Count` → `≥3`；`(rg -n "base" skills/modeling-conventions/references/carriers.md).Count` → `≥1`（PRD:380） |
| TC-069 | R-13 / V-14 / B8 | B | 同 TC-058；两个建模技能目录可见 | 1) 查 `agent-modeling` / `rule-modeling` 是否只写槽表与硬约束；2) 查是否引用通用判据 | 两技能不再各写一份归位 / 换席 / 八类部件；改为引用 `modeling-conventions` | `(rg -n "换席测试" skills/agent-modeling skills/rule-modeling).Count` → `0`；`(rg -n "modeling-conventions" skills/agent-modeling/SKILL.md skills/rule-modeling/SKILL.md).Count` → `≥2`；`npm run check:impact` → exit `0`（节点：批出口）（PRD:115、PRD:476） |

### 4.10 非目标与职责边界（R-61…R-71、R-74）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-070 | R-61 | B | B0 + B6 已落地 | 1) 在类型校验与骨架解析路径里检索降级 / 回退分支；2) 注入错配看退出码 | 无「告警后回退旧路径」分支；失败一律 exit ≠ 0 | `(rg -n "fallback\|回退\|降级" src/docgen/models/shared/sem.ts src/docgen/models/agents/render/parse-skeleton.ts).Count` → `0`；注入错配 → exit `1`（PRD:120） |
| TC-071 | R-62 | B | B1 已落地 | 在 14 席模型里检索组合算子键 | 模型里 0 处以算子身份表达组合（组合只在算子侧） | `(rg -l '"op": "allOf"\|"op": "anyOf"\|"op": "oneOf"' data/docgen/models/agents/jsons --glob index.json).Count` → `0`；`(rg -n '"ref"\|"path"' data/docgen/models/agents/jsons/reviewer-audit/index.json).Count` → `≥1`（PRD:121） |
| TC-072 | R-63 | B | B0 已落地；每批开工前 `git rev-parse HEAD` 落 `tmp/tc-lego/pre-<batch>.commit`（与 C2 的席位指纹 `pre-<batch>.sha` 分开存） | 1) 查四个组合算子的 `judge` 函数体是否被改写；2) 查只新增了类型字段 | 四个组合算子逻辑与写死连接符形态不变；`git diff -U0` 对 `operators.ts` 的 `-` 行数 = `0`（除 `argsIn` / `out` / `spec` 增补，这三类只出现在 `+` 侧） | `git diff -U0 (Get-Content tmp/tc-lego/pre-b0.commit) -- src/docgen/models/shared/operators.ts` 的 `-` 行数 = `0`（`argsIn` / `out` / `spec` 的增补同为 `+` 行，不算改写）；`(rg -n "joinKids\(ctx, '且'\)\|joinKids\(ctx, '或'\)" src/docgen/models/shared/operators.ts).Count` → `2`（PRD:122、PRD:38） |
| TC-073 | R-64 | B | 任一批落地后 | 检索零使用算子 | `triggerPhrases` 仍在（1 处定义） | `(rg -n "^  triggerPhrases:" src/docgen/models/shared/operators.ts).Count` → `1`（PRD:123、§2 第 2 行） |
| TC-074 | R-66 | B | 全部批次落地后 | 1) 检索 DSL / 编排文件；2) 查配置层入口 | 无新增 DSL / 可视化编排产物 | Glob `**/*.dsl`、`**/orchestration*` → `0`；`(rg -n "dsl\|orchestrat" src/docgen data/docgen --glob "*.ts" --glob "*.json").Count` → `0`（PRD:125） |
| TC-075 | R-67 | B | B5 已落地 | 1) 列出骨架目录；2) 查是否建了 rule / skill 骨架 | 只有 `agent/base.json`；rule / skill 骨架 0 个 | `(Get-ChildItem data/docgen/models/skeletons -Recurse -Filter *.json).Count` → `1`，路径为 `agent/base.json`（PRD:516） |
| TC-076 | R-68 | B | 全部批次落地后 | 在模型 schema 与算子 args 里检索语用类字段 | 无语气 / 强调 / 修辞 / 省略类字段 | `(rg -n "tone\|emphasis\|rhetoric\|ellipsis" src/docgen/models/agents/types data/docgen/models/agents/jsons --glob "*.ts" --glob "*.json").Count` → `0`（PRD:127） |
| TC-077 | R-69 | N | B1 已落地 | 1) 直接手改 `output/agents/senior-sdet.md` 一个字；2) 跑一致性检查 | 报产物漂移（`RENDER_DRIFT` 类码），exit ≠ 0 | `node scripts/common/checks/check-single-source.mjs --carrier agent` → exit `1` 且输出含漂移码；重生成后 exit `0`（PRD:489） |
| TC-078 | R-70 | B | B6 已落地 | 1) 在 `src/docgen` 里检索语义四码；2) 在检查器里检索出句调用 | 语义四码只在 `scripts/`；`SKELETON_*` 允许出现在 `src/docgen/models/agents/render/`（解析器自身抛码）；检查器不调出句 | `(rg -n "TYPE_MISSING\|TYPE_MISMATCH\|AMBIGUOUS\|NO_OPERATOR" src/docgen).Count` → `0`（只查语义四码，不查 `SKELETON_`）；`(rg -n "generate\|renderModel" scripts/common/checks/check-operator-system.mjs).Count` → `0`（PRD:130、PRD:394） |
| TC-079 | R-71 | B | B6 + B7 已落地 | 1) 查散文判据是否只有三种结构形态；2) 检索 NLP / 风格检测依赖 | 无分词 / 情感 / 风格检测依赖；三形态各有码 | `(rg -n "jieba\|nlp\|sentiment\|style-check" scripts src package.json).Count` → `0`；三形态均能由码指认：`SKELETON_UNKNOWN_FIELD` / `reason: '` / 调用点字面量各 `≥1` 条判据（PRD:131） |
| TC-080 | R-74 | B | B6 + B7 已落地 | 1) 查 `docgen` 是否含判定逻辑；2) 查检查器是否写 `output/` | `docgen` 不做判定；检查器不写产物 | `(rg -n "findings\|exitCode" src/docgen/builders/cli.ts).Count` → 仅参数透传，不含判据码（同 TC-078 交叉核）；`(rg -n "writeFileSync" scripts/common/checks/check-operator-system.mjs).Count` → `0`（PRD:394、PRD:395） |

### 4.11 收口（R-73、R-72）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-081 | R-73 / B7 | B | B7 已落地且已提交；批前快照已存 | 跑 B7 出口四件 | 四件同时成立 | `reason` 计数 `0`；`spec` 计数 `12`；14 席哈希差异 `0`；`npm run check:impact` → exit `0`（节点：批出口）（PRD:412） |
| TC-082 | R-72、R-73 | P | 任一批落地后，工作树干净 | 跑总门禁 | exit 0 | `npm run check:impact` → exit `0`（节点：批出口）（PRD:405、PRD:412）。**说明**：本席不预设末行文案，只判退出码 |

---

## 5 覆盖总表（每条 TC 一行，每行指回 R）

| 批次 | R | TC 编号 | 类型分布 | 条数 |
|---|---|---|---|---|
| B0 | R-01 | TC-001 | 1P | 1 |
| B0 | R-02 | TC-002 | 1N | 1 |
| B0 | R-03 | TC-003 | 1N | 1 |
| B0 | R-04 | TC-004 | 1B | 1 |
| B0 | R-09 | TC-006 | 1P | 1 |
| B0 | R-17 | TC-005 | 1B | 1 |
| B0 | R-18 | TC-007 | 1B | 1 |
| B0 | R-72 | TC-008、TC-082 | 1B、1P | 2 |
| B1 | R-05 | TC-014 | 1P | 1 |
| B1 | R-06 | TC-018 | 1P | 1 |
| B1 | R-07 | TC-015、TC-016 | 1B、1N | 2 |
| B1 | R-08 | TC-017 | 1B | 1 |
| B2 | R-10 | TC-020 | 1P | 1 |
| B1 | R-19 | TC-009 | 1N | 1 |
| B1 | R-20 | TC-010 | 1P | 1 |
| B1 | R-21 | TC-021 | 1N | 1 |
| B1 | R-22 | TC-011 | 1B | 1 |
| B1 | R-23 | TC-012、TC-013 | 1P、1N | 2 |
| B1 | R-24 | TC-019 | 1B | 1 |
| B2 | R-25 | TC-020 | 与 R-10 共用 1P | 1（共用） |
| B3 | R-26 | TC-022 | 1P | 1 |
| B5 | R-29 | TC-024 | 1B | 1 |
| B5 | R-30 | TC-025 | 1B | 1 |
| B3 | R-31 | TC-026 | 1B | 1 |
| B3 | R-35 | TC-023 | 1B | 1 |
| B4 | R-36 | TC-027 | 1N | 1 |
| B4 | R-12 | TC-032、TC-033 | 1P、1B | 2 |
| B4 | R-27 | TC-028、TC-029 | 1P、1N | 2 |
| B4 | R-37 | TC-030、TC-031 | 1P、1N | 2 |
| B5 | R-11 | TC-036 | 1B | 1 |
| B5 | R-28 | TC-034、TC-035 | 1P、1N | 2 |
| B5 | R-32 | TC-037、TC-041 | 1B、1N | 2 |
| B5 | R-33 | TC-038 | 1B | 1 |
| B5 | R-34 | TC-039 | 1B | 1 |
| B5 | R-65 | TC-040 | 1P | 1 |
| B6 | R-14 | TC-053 | 1N | 1 |
| B6 | R-38 | TC-043 | 1N | 1 |
| B6 | R-39 | TC-044 | 1N | 1 |
| B6 | R-40 | TC-045 | 1N | 1 |
| B6 | R-41 | TC-046 | 1N | 1 |
| B6 | R-42 | TC-047 | 1N | 1 |
| B6 | R-43 | TC-048 | 1N | 1 |
| B6 | R-44 | TC-049 | 1N | 1 |
| B6 | R-45 | TC-050 | 1N | 1 |
| B6 | R-46 | TC-051 | 1N | 1 |
| B6 | R-47 | TC-052 | 1N | 1 |
| B6 | R-48 | TC-042 | 1P | 1 |
| B7 | R-15 | TC-054、TC-055 | 1P、1N | 2 |
| B7 | R-16 | TC-057 | 1B | 1 |
| B7 | R-73 | TC-081、TC-082 | 1B、1P | 2 |
| B8 | R-13 | TC-069 | 1B | 1 |
| B8 | R-49 | TC-058 | 1N | 1 |
| B8 | R-50 | TC-059 | 1N | 1 |
| B8 | R-51 | TC-060 | 1N | 1 |
| B8 | R-52 | TC-061 | 1N | 1 |
| B8 | R-53 | TC-062 | 1P | 1 |
| B8 | R-54 | TC-063 | 1P | 1 |
| B8 | R-55 | TC-056 | 1B | 1 |
| B8 | R-56 | TC-064 | 1B | 1 |
| B8 | R-57 | TC-065 | 1B | 1 |
| B8 | R-58 | TC-066 | 1P | 1 |
| B8 | R-59 | TC-067 | 1P | 1 |
| B8 | R-60 | TC-068 | 1P | 1 |
| 非目标 | R-61 | TC-070 | 1B | 1 |
| 非目标 | R-62 | TC-071 | 1B | 1 |
| 非目标 | R-63 | TC-072 | 1B | 1 |
| 非目标 | R-64 | TC-073 | 1B | 1 |
| 非目标 | R-66 | TC-074 | 1B | 1 |
| 非目标 | R-67 | TC-075 | 1B | 1 |
| 非目标 | R-68 | TC-076 | 1B | 1 |
| 非目标 | R-69 | TC-077 | 1N | 1 |
| 非目标 | R-70 | TC-078 | 1B | 1 |
| 非目标 | R-71 | TC-079 | 1B | 1 |
| 职责 | R-74 | TC-080 | 1B | 1 |
| **合计** | **R-01…R-74（74 个）** | TC-001…TC-082（82 条，逐条列举、无区间） | **22P / 28N / 32B** | **82** |

**R → TC 逐条核对（74 行，每行至少 1 条 TC）**

| R | TC | R | TC |
|---|---|---|---|
| R-01 | TC-001 | R-38 | TC-043 |
| R-02 | TC-002 | R-39 | TC-044 |
| R-03 | TC-003 | R-40 | TC-045 |
| R-04 | TC-004 | R-41 | TC-046 |
| R-05 | TC-014 | R-42 | TC-047 |
| R-06 | TC-018 | R-43 | TC-048 |
| R-07 | TC-015、TC-016 | R-44 | TC-049 |
| R-08 | TC-017 | R-45 | TC-050 |
| R-09 | TC-006 | R-46 | TC-051 |
| R-10 | TC-020 | R-47 | TC-052 |
| R-11 | TC-036 | R-48 | TC-042 |
| R-12 | TC-032、TC-033 | R-49 | TC-058 |
| R-13 | TC-069 | R-50 | TC-059 |
| R-14 | TC-053 | R-51 | TC-060 |
| R-15 | TC-054、TC-055 | R-52 | TC-061 |
| R-16 | TC-057 | R-53 | TC-062 |
| R-17 | TC-005 | R-54 | TC-063 |
| R-18 | TC-007 | R-55 | TC-056 |
| R-19 | TC-009 | R-56 | TC-064 |
| R-20 | TC-010 | R-57 | TC-065 |
| R-21 | TC-021 | R-58 | TC-066 |
| R-22 | TC-011 | R-59 | TC-067 |
| R-23 | TC-012、TC-013 | R-60 | TC-068 |
| R-24 | TC-019 | R-61 | TC-070 |
| R-25 | TC-020 | R-62 | TC-071 |
| R-26 | TC-022 | R-63 | TC-072 |
| R-27 | TC-028、TC-029 | R-64 | TC-073 |
| R-28 | TC-034、TC-035 | R-65 | TC-040 |
| R-29 | TC-024 | R-66 | TC-074 |
| R-30 | TC-025 | R-67 | TC-075 |
| R-31 | TC-026 | R-68 | TC-076 |
| R-32 | TC-037、TC-041 | R-69 | TC-077 |
| R-33 | TC-038 | R-70 | TC-078 |
| R-34 | TC-039 | R-71 | TC-079 |
| R-35 | TC-023 | R-72 | TC-008、TC-082 |
| R-36 | TC-027 | R-73 | TC-081、TC-082 |
| R-37 | TC-030、TC-031 | R-74 | TC-080 |

**差集核对（留痕写数字）**：R 共 **74** 个，TC 共 **82** 条；每个 R 至少 1 条 TC（差集 **0**）；每条 TC 至少挂 1 个 R（差集 **0**，TC-020 挂 R-10 与 R-25，TC-082 挂 R-72 与 R-73）。

---

## 6 V 覆盖核对（V-1 至 V-14 逐条）

| V | 判据摘要 | 折成的 R | 正例 | 负例 / 边界 |
|---|---|---|---|---|
| V-1 | 集合内约 10 个算子全部有 `out`，`TYPE_MISSING : 0` | R-01 | TC-001、TC-006 | TC-002 |
| V-2 | 往 `text` 位置塞 `judge` 必红 | R-03 | TC-001 | TC-003、TC-005 |
| V-3 | 删一个 `out` 必红 | R-02 | TC-001 | TC-002 |
| V-4 | 列表已节点化（`objectList` 11 / `choiceList` 1） | R-22、R-23 | TC-012 | TC-011、TC-013 |
| V-5 | 歧义句被类型证明、字形不变 | R-20、R-24 | TC-010 | TC-009、TC-019 |
| V-6 | 三算子零件化产物不变（14 席 sha 全等） | R-05、R-06 | TC-014、TC-018 | TC-013（漏迁一席） |
| V-7 | 冷读 ≥ 7/8（不阻断） | R-25 | TC-020 | —（观测项，无负例） |
| V-8 | 11 段形态统一 | R-12、R-26 | TC-022、TC-032 | TC-023 |
| V-9 | section 算子表 11 项、每项只 `id` / `blocks` | R-12、R-27 | TC-028、TC-033 | TC-029 |
| V-10 | 骨架驱动段序（11 节 / 9 带 `when` / 零派生 / 14 席 sha） | R-11、R-28、R-33 | TC-034、TC-036、TC-038 | TC-035、TC-039、TC-040 |
| V-11 | 骨架十条可判 + 两条指定注入 | R-48、R-39、R-40 | TC-042 | TC-044、TC-045、TC-037 |
| V-12 | 骨架键白名单（`description` → exit 2） | R-14 | TC-042 | TC-053 |
| V-13 | 注册表无无主散文（`reason` 0 / `spec` 12） | R-15 | TC-054 | TC-055、TC-057 |
| V-14 | 技能职责与判据对齐（三份 references 齐 + 三条 0 命中） | R-13、R-58、R-59、R-60 | TC-066、TC-067、TC-068 | TC-069、TC-058、TC-061、TC-062 |

**未覆盖的 V**：无。V-1…V-14 共 14 个 V 号，逐条有正例与至少 1 条负例 / 边界（V-7 为 PRD 明定的观测项，不含负例，故只有正例，理由见 PRD:436 原文 `冷读抽检（非必过门）`）。

**批次出口核对**：B0 = R-72（TC-008）；B1 = R-20、R-23、R-24、R-06（TC-009…TC-019、TC-021）；B2 = R-25、R-10（TC-020）；B3 = R-26、R-35、R-31（TC-022、TC-023、TC-026）；B4 = R-27、R-37、R-12、R-36（TC-027…TC-033）；B5 = R-11、R-28、R-29、R-30、R-33、R-34、R-65（TC-024、TC-025、TC-034…TC-041）；B6 = R-38…R-49（TC-042…TC-053）；B7 = R-15、R-16、R-73（TC-054…TC-057、TC-081）；B8 = R-13、R-49…R-60（TC-056、TC-058…TC-069）；收口 = TC-082。

---

## 7 用例统计

| 类别 | 条数 | 用例编号 |
|---|---|---|
| 正例 P | **22** | TC-001、TC-006、TC-008、TC-010、TC-012、TC-014、TC-018、TC-020、TC-022、TC-028、TC-030、TC-032、TC-034、TC-040、TC-042、TC-054、TC-062、TC-063、TC-066、TC-067、TC-068、TC-082 |
| 负例 N | **28** | TC-002、TC-003、TC-009、TC-013、TC-016、TC-021、TC-027、TC-029、TC-031、TC-035、TC-041、TC-043、TC-044、TC-045、TC-046、TC-047、TC-048、TC-049、TC-050、TC-051、TC-052、TC-053、TC-055、TC-058、TC-059、TC-060、TC-061、TC-077 |
| 边界 B | **32** | TC-004、TC-005、TC-007、TC-011、TC-015、TC-017、TC-019、TC-023、TC-024、TC-025、TC-026、TC-033、TC-036、TC-037、TC-038、TC-039、TC-056、TC-057、TC-064、TC-065、TC-069、TC-070、TC-071、TC-072、TC-073、TC-074、TC-075、TC-076、TC-078、TC-079、TC-080、TC-081 |
| 合计 | **82** | TC-001 至 TC-082，逐条列举、无区间 |
| 硬指标核对 | 负例 + 边界 = 28 + 32 = **60** ≥ 正例 **22** → **满足**「负例与边界条数 ≥ 正例条数」 | — |

> 口径说明：上表 P / N / B = 22 / 28 / 32，合计 82，每条 TC 只归一类（不重复计数）。复核取数命令（交审核方复算，本席无命令权限、未执行）：`(Select-String -Path docs/superpowers/specs/2026-12-10-operator-lego-foundation-design-testcase.md -Pattern '^\| TC-\d{3}').Count` → 期望 `82`；对「类型」列分别按 `\| P \|` / `\| N \|` / `\| B \|` 计数 → 期望 `22` / `28` / `32`。

---

## 8 待澄清（阻塞 spec）

> 口径：只列「PRD 给定条款不可机判或缺对象」的项，不擅自改 PRD。每条给 PRD 节号 + 为什么不可判 + 本文件的临时处置。

| # | PRD 节号 | 不可判在哪 | 处置（C1–C11 已由 spec §2.2 逐条裁决） |
|---|---|---|---|---|
| C1 | §3.1（PRD:152）、§3.3（PRD:302） | `check-semantic-types.mjs` 的 CLI 约定（`--root` / `--carrier` / 退出码三档）与 `sem-scope.json` 的 schema 都没给；另：门 15 的编号是「15」，而现役门禁只有 12 门、末行写死 `gates <green>/12`（§2 第 20 行），新增后末行分母应为多少未定 | 已裁决（见 spec §2.2 C1）：CLI = `--root <dir> --carrier <agent\|rule> [--report]`、退出码 0/1/2；`sem-scope.json` = `{ version, ops: string[] }`；门 15 编号沿用 15，末行分母改 `${gates.length}`，加入门 15 后末行为 `gates 13/13`（TC-001、TC-042 判） |
| C2 | §5.2 V-6（PRD:468）、B0/B3/B4/B5 出口（PRD:405、408、409、410） | 「14 席 sha 全等」未给基线存放位置与取数方式；`output/` 被 `.gitignore:33` 覆盖，`git diff output/` 恒空（§2 第 23 行），按原文字面跑会得到恒真判据 | 已裁决（见 spec §2.2 C2）：全部改为「批前 `Get-FileHash` 快照 + 批后比对」，基线落 `tmp/tc-lego/pre-<batch>.sha`（TC-008、TC-018、TC-032、TC-040、TC-081） |
| C3 | §3.2（PRD:176）、§4 B1（PRD:406） | 「11 席多元素 `objects`」与「3 席单元素保持数组」只给计数、未点名席位；`rg -l` 只能数文件数，判不出「该迁的迁了、该留的留了」 | 已裁决（见 spec §2.2 C3）：席位名单已钉死（11 席 objects + 3 席保持数组 + 1 席 `reviewer-audit` triggers），逐席点名判（TC-012、TC-013） |
| C4 | §5.2 `NO_OPERATOR`（PRD:455） | 明确「不设自动器」且「记入该批清单」，但清单文件路径 / 格式未定；无对象可判 | 已裁决（见 spec §2.2 C4）：清单落 `docs/reports/2026-12-10-operator-lego-foundation/no-operator.md`，一行一条（句子原文 / 无算子无字段 / 处置）；TC-021 判据已填该路径 |
| C5 | §2 非目标（PRD:124） | 「除 D 批已批准的 2 席变化外要求零 diff」未点名是哪 2 席、也未给 D 批基线 sha；无法把「合法 2 席差异」与「越界改写」分开 | 已裁决（见 spec §2.2 C5）：spec 不点名，以 `docs/reports/evidence/2026-12-08-core-rollout/d-signoff.md` 的 sha 为准——差异仅在该证据标记的 2 席内则逐席说明，其余判红（TC-040） |
| C6 | §3.1（PRD:153） | 「契约卡加『语义类型』栏」与现状重叠：`contracts/agent/duty.md:14` 已有「渲染算子语义类型」一行（§2 第 17 行），而 `check-contracts.mjs:7` 的列名固定 6 栏；「加第 7 栏」是否算缺栏 / 多栏、以及「与代码同源」无命令可证 | 已裁决（见 spec §2.2 C6）：不加第 7 栏、改行——保留 `duty.md:14` 那行，内容换成指向 `sem.ts` / `operators.ts` 的单一来源指针；TC-007 判「行在 + 指向两文件 + 契约门 exit 0」 |
| C7 | §2 目标 11（PRD:116） | 「调用点不得内联散文实参」没有专用码与检查器（三种形态里另两种都有码：骨架键、`reason`）；无判据可执行 | 已裁决（见 spec §2.2 C7）：不新增码；三条代理判据为 `reason:` / `note:` 计数 0 + 门 8/9 不破 + 表达能力门 exit 0；TC-057 降为人工观测项、不进断门 |
| C8 | §3.3（PRD:284-290）vs §3.5（PRD:379） | `§3.3` 说 `when` 只有**两种**原子（`{path,exists}`、`{key:'writes'}`），`§3.5` 新增文件 `assembly.md` 却要求写第三种形态；两条对不上，无法判 `assembly.md` 是否达标 | 已裁决（见 spec §2.2 C8）：只按两种原子（`{path,exists}` / `{key}`）+ 数组即全部满足，不写第三种；TC-067 按此判 |
| C9 | §3.3（PRD:332） | 「`kind.ts` 装配前与门 15 各调一次 `parseSkeleton`，但实现只有一份」：如何证明「只有一份」未给判据（引用计数不可机判） | 已裁决（见 spec §2.2 C9）：判据 = `(rg -l "export function parseSkeleton\|export const parseSkeleton" src/).Count` → `1`，列入 spec §4 的 B6 批次出口项 |
| C10 | §3.5（PRD:409） | `PROSE_SECTIONS` 口径从「CJK 字面量」改为「**成句**」，但「成句」无定义函数；误报 / 漏报无法复算 | 已裁决（见 spec §2.2 C10）：定义 = 含句读 `，。；：` 之一或 CJK 字数 > 12；判据 = `(rg -l "export function isSentenceLiteral\|export const isSentenceLiteral" src/).Count` → `1`，列入 spec §4 的 B4 批次出口项 |
| C11 | §3.6（PRD:423） | 收敛三条（同一处连续 2 次红即停 / 歧义计数必须下降 / 总轮次上限 5）没有载体（无账本文件、无计数命令） | 已裁决（见 spec §2.2 C11）：落 `docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md`（每轮一行）；spec 只写口径、不新增脚本 |

---

## 9 给开发的建议

> 建议项**不进验收**；每条给「建议 / 触发用例 / 采纳与否 / 理由」。

| # | 建议 | 触发用例 | 采纳与否 | 理由 |
|---|---|---|---|---|
| 1 | `check-semantic-types.mjs` 先落 `--report` 只报不拦，覆盖 ≥3 次真实改动、误报 0 后再开阻断 | TC-001、TC-003 | 建议采纳 | 与上一批 `core-rollout` 的「先 report 后阻断」一致，可避免新器一上线就红掉主干 |
| 2 | 类型校验的负例一律「先做 1 份基线副本，再按 case 只覆盖 1–2 个文件」注入，不用「改真件再还原」 | TC-002、TC-003、TC-043…TC-052 | 强烈建议采纳 | 本席无命令权限、无法复原；且 `output/`、`tmp/` 被 gitignore（§2 第 23 行），改真件一旦漏还原不可检测；副本体积口径见 spec §3.3（按需子树复制，约 80 文件 / 份） |
| 3 | 14 席 sha 全等一律用文件哈希快照，并把快照文件放 `tmp/tc-lego/`（不入库） | TC-008、TC-018、TC-032、TC-040 | 建议采纳 | `git diff output/` 恒空（§8 C2），原文字面判据失能 |
| 4 | 骨架十条的注入负例各造一份最小副本骨架，不要在一份副本里叠两个错 | TC-043…TC-052 | 建议采纳 | 叠错会让「报了几个码」不可归因，也无法定位是哪条判据失效 |
| 5 | `SECTION_OPS` 的 11 项用「键 = 节 id」的单一映射，别在算子值里再写 `op` 或 `id` 重复名 | TC-028、TC-033 | 建议采纳 | PRD:234 已明说「两个名字指同一件事就是双源」，但仍可能被写成值里带 `id` 的形态 |
| 6 | `prose-scan` 切源时同批跑一次「改前 vs 改后」计数对照，把 5 → 11 的差值逐条列名 | TC-030、TC-060 | 建议采纳 | 切源最容易出现「新目标路径写错 → ENOENT 红」或「扫 0 个假绿」，两者都要靠差值证明 |
| 7 | `reason` → `spec` 的 12 处逐条给「码 → 文档节」映射表，别只改字段名 | TC-054、TC-055 | 建议采纳 | 值形态只允许 `docs/...:§x`（PRD:412），映射乱写会让「可核」退化成「有个字符串」 |
| 8 | B8 的删 / 改 / 增 12 项各留一条命令输出（`rg` 计数 + 文件存在性），进 `docs/reports/` | TC-058…TC-068 | 建议采纳 | 本批 12 项全是「措辞级」改动，没有输出留档就无法在交付审计时复核 |
| 9 | 把 C11（收敛三条）落成一份轮次账本，否则「连续 2 次红即停」永远是口头约定 | §8 C11 | 待用户裁定 | 属流程新增物，超出本 PRD 的改动面；混进来会让本批 diff 归因变复杂 |

---

## 10 本席清单自核（10 项，逐行给原文摘句）

| # | 条目 | 原文摘句（依据锚） | 判定 |
|---|---|---|---|
| 1 | 输入空间核对 | PRD:7 原文 `` 适用范围：仓库 'd:\Seed\retro-skills'、分支 'master'（HEAD 'afd6cbed'）下的 'src/docgen/models/shared/**'、'data/docgen/models/**'、'scripts/common/checks/**'、'skills/modeling-conventions/**' ``（输入面四处，§4 按批逐处落到 TC） | hit |
| 2 | 状态与转移核对 | `src/docgen/models/agents/render/index.ts:6` 原文 `export const TYPE_SECTIONS = {`（现状：段序在代码）→ PRD:211 原文 `新建 'data/docgen/models/skeletons/agent/base.json'（11 节全量）`（目标态：段序在数据）；另 `check-operator-system.mjs:5` 原文 ``// 末行：'gates <green>/12' `` → PRD:302「门 15」。两个状态转移分别由 TC-034 / TC-036 与 TC-042 判 | hit |
| 3 | 失败面核对 | PRD:327 原文 `base 里 'required: true' 的 'id'，在合并结果里不存在，或 'required' 被改成 'false'`；PRD:334 原文 ``其余键在 'parseSkeleton' 阶段硬失败（'SKELETON_UNKNOWN_FIELD'，exit 2）``（失败面 = 十码 + 解析期硬失败，分别进 TC-042…TC-052 与 TC-053） | hit |
| 4 | 判据来源核对 | PRD:463 原文 `` 'node scripts/common/checks/check-semantic-types.mjs' → 首行 'TYPE_MISSING : 0'，exit 0 ``（判据来自 PRD §5.2）；`scripts/common/checks/check-operator-system.mjs:171` 原文 ``return { gates, green, text: 'gates ${green}/12' }``（同一「首行 + 退出码」格式的现役实现，来自另一个文件；判据可执行性以此为准） | hit |
| 5 | 确定性核对 | PRD:251 原文 `合计 9 节带 'when'、11 条条件；'frontmatter' 是唯一 'required: true'。`；PRD:466 原文 `` 'rg -l '"op": "objectList"' data/docgen/models/agents/jsons --glob index.json' → 11 个文件 ``（计数与名单都是确定性取数，不依赖人工勾选；TC-034、TC-012 直接照抄） | hit |
| 6 | 回归资产核对 | `src/docgen/models/agents/test/d-join-structure.test.ts:55` 原文 `const banned = ['join', 'joiner', 'lastJoiner', 'sep', 'separator', 'glue']`；`scripts/common/checks/prose-scan.mjs:46` 原文 `export const PROSE_SECTIONS = ['duty', 'must', 'conflict', 'permissions', 'ban']`（两条现成资产，TC-017 与 TC-030 直接复用） | hit |
| 7 | 判别力核对 | `src/docgen/models/agents/kind.ts:47` 原文 `sections[name] = BLOCK_SECTIONS.has(name) ? fn : (M: ModelView, share: SharedView, h: Helpers) => [raw(fn(M, share, h))]`（三元分支是「形态不统一」的唯一判据点；TC-022 同时检 `BLOCK_SECTIONS` 与旧 `ban` 签名两处，只检一处会漏） | hit |
| 8 | 盲点雷达核对 | `.gitignore:33` 原文 `output/`；`.gitignore:29` 原文 `tmp/`；PRD:468 原文 `前 / 后 sha 清单：14 席全等`（sha 类判据依赖的路径恰好不可观测 → 已转 §8 C2，并给出哈希快照替代口径） | hit |
| 9 | 覆盖账核对 | PRD:436 原文 `冷读抽检（非必过门）`；PRD:469 原文 `独立 agent 只读卡面答 8 问，记录在 'docs/reports/'`（覆盖账按「V 号 × 正例 / 负例」记，V-7 只有正例并在 §6 写明理由，不是漏记） | hit |
| 10 | 出题分支覆盖核对 | PRD:405-413 八批出口 + PRD:421 原文 `三个类型段序完全相同，'TYPE_TABLE' 的三个 key 全指向 'base'`（同一功能按 B0/B1/B2/B3/B4/B5/B6/B7/B8 分支出题：TC-001…TC-008 / TC-009…TC-019、TC-021 / TC-020 / TC-022、TC-023、TC-026 / TC-027…TC-033 / TC-024、TC-025、TC-034…TC-041 / TC-042…TC-053 / TC-054…TC-057、TC-081 / TC-056、TC-058…TC-069，八个分支都有 TC） | hit |

---

## 11 附录

### 11.1 判据命令速查（V 系列照抄 PRD §5.2，前缀按 §8 C1 补）

| 用途 | 命令 |
|---|---|
| V-1 / V-2 / V-3 / V-4（语义四码） | `node scripts/common/checks/check-semantic-types.mjs` → `TYPE_MISSING : 0` / `TYPE_MISMATCH : 0` / `AMBIGUOUS : 0`，exit `0`；注入副本各得 `: 1`、exit `1` |
| V-4（列表已节点化） | `(rg -l '"op": "objectList"' data/docgen/models/agents/jsons --glob index.json).Count` → `11`；`(rg -l '"op": "choiceList"' …).Count` → `1` |
| V-5（歧义被证明） | `AMBIGUOUS : 0` 且 `reviewer-audit` 的 `seat.triggers` 判为 `orList`；产物原句仍 2 处（TC-019） |
| V-6 / V-8 / V-10（sha 全等） | 批前 `(Get-ChildItem output/agents -Filter *.md \| Get-FileHash).Hash` 快照 → 批后比对，差异 `0`（替代 `git diff output/`，见 §8 C2） |
| V-7（冷读） | 记录落 `docs/reports/`，得分 ≥ `7/8`，不作门 |
| V-8 / V-9 / V-10 结构类 | `(rg -n "BLOCK_SECTIONS" src).Count` → `0`；`(rg -n "TYPE_SECTIONS\|TYPE_TABLE" src).Count` → `0`；`node -e` 读 `SECTION_OPS` → 11 项、每项键 ⊆ `{id, blocks}` |
| V-11 / V-12（骨架十条 + 白名单） | `node scripts/common/checks/check-operator-system.mjs` → 十码全 `: 0`，exit `0`；注入 → 对应码 `: 1`、exit `1`；`SKELETON_UNKNOWN_FIELD` → exit `2` |
| V-13（注册表去散文） | `(rg -n "reason: '" src/docgen/models/shared/operators.ts).Count` → `0`；`(rg -c "spec: '" …)` → `12`；`(rg -n "jobSplit\|equivalentTo" scripts/common/checks/check-operator-system.mjs).Count` → `0` |
| V-14（技能改造） | 三份新 references `Test-Path` → `True`；`具体拆解流程归各建模技能` / `新四码` / `60 条` 三条 `rg` → `0` |
| 收口 | 由 plan 收口统一跑 L4（本条不重复命令） |

### 11.2 术语与用例的对应（防止「术语表有、用例没用」）

| 术语 | 落到哪些用例 |
|---|---|
| 语义类型 / `argsIn` / `out` | TC-001、TC-002、TC-003、TC-005、TC-006 |
| `TYPE_PENDING` | TC-004 |
| 语义四码 | TC-002、TC-003、TC-009、TC-021 |
| 零件化 / `objectList` / `choiceList` | TC-011、TC-012、TC-014、TC-015 |
| 骨架 / `SECTION_OPS` / `when` | TC-024、TC-025、TC-028、TC-034、TC-037、TC-041 |
| 骨架十条 | TC-042、TC-043…TC-052 |
| `SKELETON_UNKNOWN_FIELD` | TC-053、TC-079 |
| 散文三形态 | TC-053、TC-054、TC-057、TC-079 |
| 零派生 | TC-038、TC-039、TC-075 |
| 零 diff / 判别力 / 注入负例 | TC-008、TC-016、TC-018、TC-029、TC-031、TC-040、TC-077 |
| 名单闭环 | TC-021、TC-064、TC-081 |

### 11.3 正文问题项

正文问题项：全过、无问题。已核项：五要素（覆盖 / 前置 / 步骤 / 预期 / 判据）82 条齐（TC-001…TC-082）；R 编号 74 个且每条 TC 都挂 R；覆盖总表每行指回 R（§5）；负例 + 边界 60 ≥ 正例 22；文件头含设计档「全量」、N=3、被测算 PRD 路径、research 路径、编写者 senior-sdet、独立性声明（未参与 PRD 起草、只读输入、不提问）。PRD 现存缺陷不属「正文问题」，已全部转入 §8（C1…C11），不在此重复。

### 11.4 附录问题项

附录问题项：全过、无问题。附录三节（11.1 命令速查、11.2 术语对应、11.3 正文问题项）均有实际内容：11.1 覆盖 V-1…V-14 全部判据行并给出可执行命令与期望首行 / 退出码；11.2 的每个术语都能指到 ≥1 条 TC；无占位符、无「待补」。
