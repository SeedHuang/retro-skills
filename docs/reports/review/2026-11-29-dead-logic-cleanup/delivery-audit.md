# 交付审计表（复审 · 最终版）— 过期逻辑清理（前置设计）

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `src/review-ledger/**`、`specTestCaseGate.ts` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> 声明：本审计表必由审计专员本人实例完成；主持人代填即违规；证据栏空 = 不通过，不是待补。
>
> **审计人**：`reviewer-audit`（过程与交付审计席）｜**轮次**：第 2 轮（复审）
> **适用范围**：仓库 `d:\Seed\retro-skills` 当前工作区快照；对象为「过期逻辑清理」前置设计三件（spec / testcase / plan，均为修订后版本）与上游 PRD；时点 2026-11-29。
> **回答目标**：上一轮 4 个 P0（R-1…R-4）与 2 个 P1（R-5、R-6）是否真清除，其余 P2 是否处置，三份交付物能否放行进实现？
> **数字取数命令**：本席无 Shell，一律只读检索——`Grep ^### DLC-TC-\d\d `（testcase 用例数）、`Grep ^\| DLC-TC-\d\d \|`（plan 附录 A 行数）、`Grep ^test\(` 按文件计数（各批测试条数）、`Glob`（对象存在性）、人工逐行数（指针处数）。全部标注「未实跑」。
> **查无记录**：① 范围 `skills/**/*.md`、方式 Grep `execution-matrix|specTestCaseGate|definitions/constraints`、结果 0 行；② 范围 plan 全文、方式 Grep `TBD|待定|待补|同上|同 Task|省略|TODO`、结果 0 行；③ 范围 plan 全文、方式 Grep `&&`、结果 1 行且仅出现在说明句（非命令块）。
> **未授权不查**：用户要求本席只读、不跑命令、不改文件，故未执行 `npm run check` / `node --test` / `git status|diff|log` / `Select-String`；运行期结论一律记「未实跑，按原文核对」。

## A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A-1 | spec → testcase → 互审 → plan 的顺序有据可查 | 四环节各有痕迹 | 过程 | hit | 三份互引，且 spec 状态行、testcase 版本行、plan 头部三处口径一致。残留：仍无时间戳/提交锚，顺序只能靠文内自述（P2，维持上轮 R-14 处置为「接受」） | 适用 | spec `:3`「草案（第 2 轮互审后修订，含 V-11/V-12；审计打回项 R-1…R-6 已修）」；testcase `:10`「第 3 版（2026-11-29 第 3 轮…）」；plan `:11-12` |
| A-2 | 互审是否收敛：10 条 + 后补 2 条是否都有落点 | 12/12 有结论，且引文与原文一致 | 过程 | hit | 表 A 10 条、表 B 2 条全部判「已消除」；表 B 的引文已换成 spec 现文，逐字核过（`:237` 的 −22 / 80→77、`:76` 的 10 文件 23 处、`:196` 的第二条判据）。比对上轮：R-4 的「两头不一致」已消除 | 适用 | testcase `:604`「12 条全部已收敛…本轮**新增 0 条**」、`:625`（V-11 引 `:237` 现文）、`:626`（V-12 引 `:76` 现文）；spec `:237`、`:76`、`:196` |
| A-3 | 本轮是否越界写了业务代码（应为 0 个实现改动） | 实现改动数 = 0 | 事实 | na | 不适用：本席无 Shell，取不到工作树状态；只能按文核对——三份均未声称写实现，plan 全为删除/编辑清单。已提交写与 gitignored 路径不可见 | 不适用（见「检测限度」1、4） | plan `:61`「Task 0: 基线快照（不改任何文件）」、`:100-103`（Files 全部是 Delete/Modify）；未实跑 `git --no-optional-locks status --porcelain` |

## B 节 按完成判据逐交付物核对

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B-1 | spec 覆盖：G-1…G-6 各有可观察判据 | 6 条均可机械判定 | 结构 | hit | 维持上轮判定；G-1 可用目录剩余文件数判（实有 21 − 待删 19 = 2） | 适用 | spec `:58-63`；`Glob src/execution-matrix/**/*` = 21 个文件 |
| B-2 | spec 覆盖：AC-1…AC-9 与 F-1…F-11 是否一一对应 | 11 个失败面各有 AC 落点 | 结构 | miss | 仍非一一：F-5（死指针残留）无 AC 承载（被 AS-4 排除出验收），F-1/F-2/F-4/F-7 只能经 AC-1 / AC-8 间接体现。执行上有 testcase 兜底（TC-13/14/58、TC-09/10/40/22），故维持 P2「接受」 | 适用 | spec `:171-181`、`:187-197`、`:176`（F-5 判据为 doc:sweep）、`:240`（AS-4）；testcase `:80`（F-5 → TC-13/14/58） |
| B-3 | testcase 覆盖：63 条覆盖 AC-1…AC-9 与 F-1…F-11；索引与正文一致 | 每条 AC/F ≥1 用例 | 结构 | hit | 正文逐条核过；上轮索引漏登的 4 处**已补齐**（AC-2 加 TC-02、AC-5 加 TC-06、AC-8 加 TC-50、G 段新增 G-4 → TC-01/TC-54） | 适用 | testcase `:67-87`（索引）、`:68`（AC-2 含 TC-02）、`:71`（AC-5 含 TC-06）、`:74`（AC-8 含 TC-50）、`:87`（G-4 → TC-01/TC-54）；用例数 `Grep ^### DLC-TC-\d\d ` → 63 |
| B-4 | plan 承接：附录 A 63 行 = testcase 63 ID；每 AC 有 Task 落点 | ID 集相等 + 每 AC 有 Task | 结构 | hit | 行数 63 = 用例数 63；AC-1→Task 7、AC-2→Task 1/3/4/7、AC-3→Task 1/3/4/7、AC-4→Task 1、AC-5→Task 0–5、AC-6→Task 1/3/4、AC-7→Task 6、AC-8→Task 0/3/4/7、AC-9→Task 4/7 | 适用 | plan `:682-744`、`:735-738`（TC-54…57 → Task 7）；`Grep ^\| DLC-TC-\d\d \|` → 63 |
| B-5 | 数字一致性：三份的 1564 / −65 / 1499 / 80→75→73→72 不许互相矛盾 | 三份同值且与源码静态计数相容 | 数字 | hit | 三份完全一致；源码静态复核：check-shared-changes 9 / check-pattern-table 10 / check-buckets 16 / rate 4 / rating 4 = 43；scaffold 5 / search 7 / render 4 / types.test 5（删 1 留 4）= 17；migrate 5；合计 65 | 适用 | spec `:111`（43/1521/75）、`:113`（17/1504/73）、`:115`（5/1499/72）、`:118`（65、8 个、80→72）、`:62`；testcase `:53-63`、`:183`、`:303`、`:370`、`:384`、`:431`、`:523`、`:590`、`:597`；plan `:107`、`:234`、`:255`、`:303`、`:379`、`:401`、`:454`、`:643` |
| B-6 | plan 可执行性：Files / Interfaces / 勾选步骤 / 验证命令 / 提交齐；PS5 可跑；无占位 | 7 个 Task 五件齐 + 无 `&&` + 无占位 | 结构 | hit | 五件全齐（Task 0 无提交，符合「不改文件」）；`&&` 只在 `:25` 说明句；占位词 0 命中；上轮 `$del` 跨块问题**已修**（Step 2 自带定义）。残留：Task 6 的 Files 清单漏 2 个文件（见 P2 N-2） | 适用 | plan `:61-94`、`:100-107`、`:128-140`（Step 2 内联 `$del`）、`:219-223`、`:25`；`Grep &&` → 仅 `:25`；`Grep TBD\|待定\|…` → 0 |
| B-7 | 回滚与风险：每批单独可 revert；回滚后同步改基线 | 一批一提交 + 回滚改基线写明 | 结构 | hit | 维持上轮判定，未回退 | 适用 | plan `:238-242`、`:285-289`、`:383-387`、`:458-462`、`:516-520`、`:616-620`、`:668-672`、`:748-750` |
| B-8 | 越界检查：不声称改 `package.json` / `output/**` 生成逻辑 / `docs/**` 历史结论 | 三者都不声称改 | 事实 | hit | 上轮的越界点**已改**：Task 7 改为「在 PRD 末尾追加『修订记录』段」，明写附录 A/B 签字原文一字不动；Global Constraints 同步。残留：spec §2.2 的允许面仍只写 README，与 AS-5 / Task 7 差一句（P2 N-4） | 适用 | plan `:18`「PRD 只在末尾**追加**「修订记录」段，附录 A/B 的签字原文一字不动」、`:655-664`；spec `:102`、`:241`（AS-5）；残留对比 spec `:85` |
| B-9 | 依据锚 ≥2 且跨 ≥2 文件；结论行各带锚 | 两条都成立 | 证据 | hit | 维持；spec §1.1 的 20 行事实锚跨 PRD / src / scripts / data 四类；testcase 每条用例末行「判据」带锚，且本轮重写的 3 条锚（`:441`/`:443`/`:499`）逐条核到现文 | 适用 | spec `:29-50`、`:203-216`；testcase `:443`、`:499`、`:626` |
| B-10 | 术语有中文解释（非空） | 术语表每条有解释 | 结构 | hit | 维持（spec §0 6 条、testcase §0.2 11 条，均为完整中文句） | 适用 | spec `:14-21`；testcase `:35-47` |
| B-11 | 问题项为空时须显式写「全过、无问题」 | 仅当问题项为空才要求 | 结构 | na | 不适用：testcase 问题项非空（12 条均已收敛）；spec / plan 无「问题项」区块 | 不适用（问题项非空） | testcase `:604`「问题项 **非空**，但 12 条全部已收敛」 |

## C 节 上轮打回项逐条复核（本轮重点）

| 编号 | 上轮问题（级别） | 本轮核对点 | 结果 | 证据 |
|---|---|---|---|---|
| R-1 | AC-7 ① 第一条无负向断言，改完 `output/agents/...` 仍命中，判据不可满足（P0） | spec AC-7 ① / testcase TC-44 / plan Task 6 Step 1+2 三处正则是否等价且带双 lookbehind | **已修** | spec `:196` 首条判据为「先 `(?<!output/)`、再 `(?<!\.trae/)`，再匹配 `agents/` + 五个分支（`*` / `<角色>` / `<名>` / `reviewer-` 等 / `speaker` 等）」；testcase `:441` 同一表达式，`:443` 另写明「少任一个，改完后仍会把正确写法再判成裸指针」；plan `:540`（具体卡名子集）+ `:550`（通配/占位子集），两者之并 = spec 的单条。推演：`output/agents/reviewer-product.md` 中 `agents/` 前紧邻 `output/` → 首条 lookbehind 失败，不再命中；`.trae/agents/*.md` 前紧邻 `.trae/` → 第二条失败，被正确排除。反证：`skills/agent-modeling/SKILL.md:17`「`output/agents/*.md` 不手写」在旧判据下必命中，新判据下被排除（未实跑，静态推演） |
| R-2 | `rules/*.md` 只列 2 处，漏 3 处，AC-7 ② 必红（P0） | spec §3.2 编辑清单 + plan Task 6 Step 2b 是否覆盖 5 处 4 文件 | **已修** | spec `:137` 列出 `modeling-conventions/SKILL.md:16`、`references/modeling.md:7`、`rule-modeling/SKILL.md:12,16`、`carrier-conventions/references/rule-content.md:44`（并注明 `:44` 是示例命令）；plan `:557-559` 同集，`:562` 给判据命令。实测该形态恰为 5 处 4 文件（Grep `rules/\*\.md` 命中 `modeling-conventions/SKILL.md:16`、`modeling.md:7`、`rule-modeling/SKILL.md:12`、`:16`、`carrier-conventions/references/rule-content.md:44`） |
| R-3 | `parliament/SKILL.md:19` 未列；`doc-taxonomy.md:11` 的 `.trae/agents/*.md` 未区分；处数与清单不符（P0） | :19 是否补、:11 是否区分「只改本仓那份」、处数能否复算 | **已修（清单）/ 残留数字偏差** | 补 :19：spec `:136`「`skills/parliament/SKILL.md:17,19`…`:19` 那一行有 3 处（含 `git diff --no-index agents/<名>.md`）」、plan `:547` 同；区分 :11：spec `:134`「`:11` 只把『本仓 `agents/*.md`』改成『本仓 `output/agents/*.md`』，同格的 `.trae/agents/*.md` 保留」、plan `:537`、`:555` 同；处数：`18 + 5 = 23`、`11 + 7 = 18` 加总自洽，且 **23 个待改位置可逐一枚举、无重复无遗漏**（agents 18 = doc-taxonomy 9 行 + dev-workflow:42 + prd-to-specs:55 + parliament:17 + parliament:19 的 3 处 + assembly:31 + modeling-conventions:16 + modeling.md:7；rules 5 = 前述 5 处）。残留：`10 个文件` 实为 **9 个**（见 P2 N-1），`具体卡名 11 处` 实为 11 个「行位置」且其中 1 个是通配（见 P2 N-7） |
| R-4 | 表 B 引文与 spec 现文不符、spec 无第 2 轮记录（P0） | V-11 / V-12 是否改判「已消除」且引现文；spec 状态行是否写第 2 轮 | **已修** | testcase `:621`（表 B 标题「R-4：复核后均判「已消除」」）、`:625` 引 spec `:237` 现文「**22** 条（C 17 + D 5）、`testFiles` 80 → **77**」——与 spec `:237` 逐字一致；`:626` 引 spec `:76` 现文「共 **10 个文件、23 处**…`rules/` 形态 5 处」——与 spec `:76` 一致，并点到 `:196` 的第二条判据；spec `:3` 已写「第 2 轮互审后修订，含 V-11/V-12」 |
| R-5 | Task 7 要改 PRD 附录 B 的签字结论（P1） | 是否改为「末尾追加 + 附录原表不动」；plan 约束与 spec §2.2 / AS-5 是否一致 | **已修（附 1 条 P2）** | plan `:18`「不改 `docs/**` 的历史记录结论；PRD 只在末尾**追加**「修订记录」段，附录 A/B 的签字原文一字不动」；`:655-664` 给出可直接粘贴的修订记录段（含「附录 B 的 26 条 / 80→76 只覆盖 §3.2 范围…原表作为当时的核对记录保留不动」）；spec `:102`（数字口径声明改为「附录 B 是签字原文、保持不动」）、`:241`（AS-5 同步）。残留：spec `:85` 仍写「只改 `docs/testRefFiles/README.md` 的清单行与 `:18`」，未把「PRD 末尾追加修订记录」列进允许面（P2 N-4） |
| R-6 | TC-01 期望集合漏 plan 文件，执行必红（P1） | 期望集合是否含 plan 及可选的 `M current.json` | **已修** | testcase `:97`「stdout 行集合 ⊆ 四行 {…design.md, …design-testcase.md, …plans/2026-11-29-dead-logic-cleanup.md, `M docs/superpowers/plans/current.json`}」、`:98`「前三行必在；`current.json` 的 `M` 行…有或无都不判红」；与 plan `:76` 三行（或含 `M …current.json`）对齐 |

## D 节 上轮 P2 的处置复核

| 编号 | 上轮问题 | 结果 | 证据 / 处置结论 |
|---|---|---|---|
| R-7 | spec `:76` 分项加总 4+1+2=7 却写「6 处」 | **已修** | spec `:76` 现为「10 个文件、23 处：`agents/` 18 处（具体卡名 11 + 通配/占位 7）、`rules/` 5 处」，`11+7=18`、`18+5=23` 两次加总都对；23 个位置可逐一枚举（见 R-3）。残留标签问题另记 N-7 |
| R-8 | spec `:34` 把「已移出清单」锚在 PRD `:113` | **已修** | spec `:34`「PRD `:120`（「已移出清单」行）」；PRD `:120` 原文「> 已移出清单：`src/review-ledger/scripts/run-pilot.ts`（原 D-9）」 |
| R-9 | spec `:38` 锚 `check-all.mjs:239-241` | **已修** | spec `:38`「`scripts/check-all.mjs:240-243`（打印基线、比较、报错三行）」；实际 `:240` 打印、`:241` 比较、`:243` 报错 |
| R-10 | testcase 覆盖索引漏登 4 处 | **已修** | testcase `:68`、`:71`、`:74`、`:87`（G 段补 G-4 → TC-01/TC-54） |
| R-11 | plan Task 1 Step 2 跨块依赖 `$del` | **已修** | plan `:128-140`（Step 2 自带完整 `$del` 定义 + 删除 + 复核） |
| R-12 | `check-all.mjs` 段注释未清 | **已修** | plan `:174`「最后把 `:17-18` 与 ②.6 段开头那句段注释里的『归桶守卫 + A 组检查 + 共享项变更硬闸门 + 模式表守卫』改成『A 组 + 十键检查』」；对应 `scripts/check-all.mjs:17`、`:306`。注：`:18`「判据单源在 `src/execution-matrix/`」在删剩 `check-agent.ts` 后仍成立，无需改 |
| R-13 | plan Task 6 处数 + README 替换句 | **已修（句子）/ 处数沿用混口径** | plan `:200-210` 给出完整「改前 / 改后」两句，原句 `docs/testRefFiles/README.md:18` 语法接得上；处数仍写「11 处」，与 spec `:76` 同值同口径（见 N-7） |
| R-14 | 三份无时间戳/提交锚，顺序只能靠自述 | **未修** | 处置结论：**接受**。三份靠 `:3` / `:10` / `:11-12` 的互引已能证明「修订版在打回之后」，实现阶段无需求解先后歧义 |

## E 节 本轮新发现（全部 P2，不阻塞）

| 编号 | 问题 | 影响 | 建议 |
|---|---|---|---|
| N-1 | spec `:76` 写「共 **10 个文件**」，P-1 实际涉及 **9 个文件**（doc-taxonomy、dev-workflow/SKILL、prd-to-specs/SKILL、parliament/SKILL、assembly-matrix、modeling-conventions/SKILL、modeling.md、rule-modeling/SKILL、carrier-conventions/references/rule-content） | 只影响可复算性；23 处与各文件路径都已逐一列全，执行不受影响 | 改成「9 个文件、23 处」，或删掉文件数只留处数与清单 |
| N-2 | plan Task 6 的 `Files:`（`:529`）只列 12 个文件，漏 `skills/rule-modeling/SKILL.md` 与 `skills/carrier-conventions/references/rule-content.md`（Step 2b `:557-559` 有，提交用 `git add -A skills` `:617` 也能覆盖） | 用 Files 清单做「只许改这些」的复核会误报越界；步骤本身不缺 | 把两个文件补进 `:529` |
| N-3 | testcase `:606` 写「对照修订版 spec **242 行**」，spec 现为 **243 行**（AS-7 在 `:243`） | 纯陈述偏差 | 改「243 行」或删掉行数 |
| N-4 | spec `:85`（§2.2）仍写「不改 `docs/**` 历史记录的结论；只改 `docs/testRefFiles/README.md`…」，未把「PRD 末尾追加修订记录」列入允许面，与 AS-5 `:241`、plan `:18` / Task 7 差一句 | 严格按 §2.2 读会认为 Task 7 越界 | §2.2 补一句「PRD 只在末尾追加修订记录段，附录 A/B 不动」 |
| N-5 | spec `:76` 把 `.trae/agents/` 称作「仓外花名册」；它是仓内相对路径，只是不存在（PRD `:126`），真正仓外的是 `~/.trae-cn/agents/` | 说法不精确，不影响判据（两者都被 lookbehind 或备选分支排除） | 改成「`.trae/agents/` 目录不存在但按约定保留；`~/.trae-cn/agents/` 属仓外花名册」 |
| N-6 | plan `:629`（Task 7 Files）写「只回填实测数字」，与 Step 3「追加修订记录」措辞不一致 | 易被读成「改附录 B 的数字」 | Files 行改成「在末尾追加修订记录段」 |
| N-7 | spec `:76`「具体卡名 11 处」实为 **11 个行位置**，其中 `doc-taxonomy.md:11` 是通配形态；而 doc-taxonomy 的 8 行里共 **15 个**卡名 | 处数口径混用（行 vs 位置），但总数 23 与实际待改位置数**恰好相等**，不影响执行 | 把「具体卡名 11 处」改成「卡名行 10 处（doc-taxonomy 8 行共 15 个卡名 + 2 个 SKILL）」，`doc-taxonomy.md:11` 归入通配一栏 |

## 结论

- **通过**：0 个 P0、0 个 P1、7 个 P2（N-1…N-7）。
- 有条件通过：不适用（无候选项需要升级为条件）。
- 不通过：不成立（上轮 4 个 P0 + 2 个 P1 已逐条清除，见 C 节）。

**放行依据（三条）**：① AC-7 两条集合判据现在带双 lookbehind，改完 `output/agents/*.md`、`output/rules/*.md` 不再被误判，且 `.trae/agents/*.md` 被正确保留——判据可满足；② `rules/*.md` 5 处、`agents` 侧 18 处已全部进入 spec 编辑清单与 plan 步骤，与 AC 的覆盖面对齐；③ 数字口径（1564 / −65 / 1499 / 80→75→73→72）三份一致，且用源码静态计数据复核成立。遗留的 7 条 P2 均为一句话级修正，不改变任何删除面、判据或分段数字。

## P2 处置结论（实现前建议顺手改，非阻塞）

| 编号 | 处置结论 |
|---|---|
| N-1 | 建议改：`10 个文件` → `9 个文件`（或删数字留清单） |
| N-2 | 建议改：Task 6 Files 补 `rule-modeling/SKILL.md`、`carrier-conventions/references/rule-content.md` |
| N-3 | 建议改：`242 行` → `243 行` |
| N-4 | 建议改：spec §2.2 允许面补「PRD 末尾追加修订记录」 |
| N-5 | 可接受，实现时顺手改措辞 |
| N-6 | 可接受，Task 7 Files 行措辞对齐 Step 3 |
| N-7 | 建议改：处数标签统一为「行 / 位置」一种口径（总数 23 不动） |
| R-14（时间戳） | 接受，不改 |

## 本次审计的检测限度

1. **未跑任何命令**：`npm run check`、`node --test`、`npx tsc --noEmit`、`git status/diff/log`、`Select-String`、`Get-ChildItem`、`Test-Path`、`npm run agents:generate` 一律未执行。凡「命令 + 预期输出」只核了命令文本能否在 PowerShell 5 跑、期望值是否与文档其他处自洽，**没有核实际输出**。
2. **`# tests 1564 / 1499` 未复算**：只用静态近似——`Grep ^test\(` 全仓 `**/*.test.{ts,mjs}` 命中 1549 条顶层声明（少算缩进嵌套与子测试），与 1564 相容，不构成复算。各批条数 43 / 17 / 5 是用单文件顶层 `test(` 计数核的，只能当下界证据。
3. **`testFiles 80` 未实跑 `Get-ChildItem`**：以 `data/ts-baseline.json:4` 的 `"testFiles": 80` 为原文依据，差值靠算式（80−5−2−1）核对。
4. **R-1 的「改完不再命中」是静态推演**：依据是 .NET 正则缺省不加锚、且两条 lookbehind 为定长负向断言；佐证是 `skills/agent-modeling/SKILL.md:17` 的 `output/agents/*.md` 真实存在（旧判据下必命中、新判据下被排除）。未实跑 `Select-String` 取得实际命中数。
5. **23 处 / 9 个文件是人工逐行数的**：取数方式是 Grep 定位候选行 + 逐行读原文计出现次数（`doc-taxonomy.md` 8 行共 15 个卡名、`parliament/SKILL.md:19` 一行 3 处、rules 形态 5 处）。行数类数字对行内多指针的合并方式敏感，若口径不同，N-1 / N-7 的具体数值需按同一口径重算。
6. **零越界无法证明**：本席取不到工作树状态；已提交写、写后还原、gitignored 路径（含 `output/`）都看不见。A-3 记 `na`，不是「已证明为 0」。
7. **`output/` 现状未核**：TC-45/46/53 的 `True` 依赖先跑 `npm run agents:generate`；`output/agents/*.md` 是否存在本身没查，记「前置未验证」；但 seat 模型侧已核 `data/docgen/models/agents/jsons/reviewer-product/index.json` 与 `senior-sdet/index.json` 均存在，生成目标可达。
