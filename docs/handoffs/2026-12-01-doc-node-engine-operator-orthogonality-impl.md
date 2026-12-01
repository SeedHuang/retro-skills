# Session 交接：retro-skills → 文档节点引擎与算子正交 实施（2026-12-01）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-12-01 09:57（Asia/Shanghai） |
| 项目根 | d:\Seed\retro-skills |
| HEAD | 4236597d；工作树：clean（`git status --short` 无输出） |
| 验证基线 | typecheck 0 错误（src .ts 158 个全被 tsc 收录）+ 单测 1523/1525（2 skipped，74 文件，`# fail 0`）+ `npm run check` **失败**（21 处 markdown 表格列数不一致，全在 delivery-audit.md）（09:54–09:57 实跑）；性能 `node src/docgen/builders/cli.ts generate --kind agent --check` = 159 ms（09:57 实测） |
| 继任自 | 无（前一份 handoff 为 docs/handoffs/2026-11-29-dead-logic-cleanup-impl.md，与本任务无继任关系） |
| 状态 | 已执行完毕（2026-12-01 收尾，见文末「收尾」节）；开工时的 3 个开放问题均已裁定 |

## 项目定位

d:\Seed\retro-skills —— rule / agent / skill 三域模型 JSON + 确定性渲染的治理仓库；Node 24 直跑 `.ts`/`.mjs`，无构建步骤，`npm run check` 是总门。

## 现状

- 已完成：PRD（`docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md`）→ spec（634 行）→ testcase（89 条，TC-01～TC-89）→ plan（Task 0～15 + 11A，共 17 个任务）→ 交付审计（Rev.1～Rev.7，结论通过：P0 = 0、P1 = 0，见 `docs/reports/review/2026-11-30-doc-node-engine-operator-orthogonality/delivery-audit.md` §14）。
- 验证证据：见元信息表『验证基线』（单源，勿在此重复）。
- 提交状态：四份文档已在 HEAD 4236597d 提交（`git show --stat 4236597d` 显示 4 个文件、3715 行新增）；工作树无未提交改动。
- 工作树异常：无未提交文件；但总门是红的——`npm run check` 在 `[markdown]` 段报 21 处「表格列数不一致」，全部命中同一个文件 `docs/reports/review/2026-11-30-doc-node-engine-operator-orthogonality/delivery-audit.md`，行号为 86、93、96、99、106、110、122、208、214、241、297、300、315、317、373、375、376、392、423、450、563（`npm run check` 09:54–09:57 实跑输出，末行「21 处问题」）。其余 20 余项检查均 ok（含 `check-model-values`、`check-waivers`、`baseline-note`、`index`、`skill-single-source`）。

## 过程记录

- 交付审计账本：`docs/reports/review/2026-11-30-doc-node-engine-operator-orthogonality/delivery-audit.md`（§1–§7 首轮，§8–§14 为 Rev.2–Rev.7 复审；结论在 §14.2/§14.3「P0 剩余 0」「P1 剩余 0」）
- 设计结论：`docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design.md` §13.1（C-1 `notContains` 不随 P1b 删、C-2 试点算子走 P3 前置批 41 条）
- 执行台账：尚未创建，plan Task 0 Step 1 才建 `docs/devworkflows/20261130211230-doc-node-engine-operator-orthogonality/gate-record.md`
- 历史交接词：`docs/handoffs/2026-11-29-dead-logic-cleanup-impl.md`（前一任务，仅作格式参考，不含本任务状态）

## 本次任务

执行 `docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md` 的 Task 0 → 15（P1a 补语义 → P1b 正交 → P2 引擎旁路 → P3 双席试点 → P4 按段迁移）；流程：M0 签字 → 修 audit 表格让总门转绿 → Task 0 建台账与基线 → Task 1 起逐任务 TDD 实施；起点：M0 签字（尚未完成）。

## 范围依据

- 要读：
  - `docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design.md` §0（三处裁定 S-1～S-3）、§4.3/§4.4（节点模型与 14 种参数类型）、§6.2（错误码表）、§7.3（40→36→41 数量口径）、§8.3（正交门 8 条判据）、§10（门输出格式）、§13.1（C-1/C-2）、§14（M0 判据）
  - `docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md` 头部「本轮边界」+「Global Constraints」，以及 Task 0、1、2、3 的完整步骤
  - `docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design-testcase.md` TC-01～TC-10（十类负例注入）
- 勿重做：
  - 四份文档的互审与审计（3 轮互审 + 7 轮审计已收敛，重开会推翻 Rev.7 结论）
  - spec / testcase / plan 的正文改写（除签字状态字段）
  - `delivery-audit.md` 的结论与判定（只允许修表格列数，不改任何 P0/P1/P2 判定）

## 开放问题

1. **M0 签字是否落**；推断：用户已同意 H-1～H-7 与 C-1/C-2（上一轮问答中已逐条解释并写入 spec §13.1），可落签字——PRD 尾部「出口」行（`docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md:4`）需改为「已定稿」，spec §14 M0 行需标注签字日期；依据：PRD:4 与 spec §14 M0 判据；请用户：确认或纠正（**开工第一问**）。
2. **执行方式**：A = 本会话逐任务出 diff、用户自己跑命令与提交；B = 交执行型 agent 用 `executing-plans` 跑全流程、每任务一 commit。推断：B（17 个任务都要跑测试与 `git commit`，A 的往返成本高）；依据：plan 每个任务末尾都有 Commit 步骤；请用户：确认 A 或 B。
3. **audit 文件 21 处表格由谁修**；推断：由开发者直接补竖线/单元格（机械修格式，不改判定），修完全文件重跑 `npm run check`；依据：`npm run check` 输出显示 21 处全部集中在 delivery-audit.md，且该文件是审计产物中唯一阻断项；请用户：确认由开发者修，或要求重派 reviewer-audit。

## 既定约束（不要重新讨论、不要重新选型）

- 先登记错误码，再写门；未登记的码会被 `src/docgen/builders/cli.ts:552-555` 兜底成 exit 2 —— spec §6.2
- 零输出变化只属于 P1a 与 P2；P1b 与 P4 的改文案批次必须重签基线并在 `gate-record.md` 写说明 —— spec §5.2、plan「Global Constraints」
- `notContains` 不随 P1b 删除，单列改文案批次 —— spec §13.1 C-1
- 5 个试点算子（`timingPhrase`/`dispatch`/`dispatchReview`/`workKind`/`reviewKind`）走 Task 11A，登记后 `OPERATORS` = 41，P1a 仍 40、P1b 仍 36 —— spec §13.1 C-2
- 门输出固定 8 个计数键（`NODE_TEXT_LEAK` 等，含 `UNKNOWN_VERSION`），扫描 0 个模型必须 exit 1 —— spec §10
- 豁免只按席登记六字段，过期即红，不接受目录或通配 —— spec §6.4
- 不新增第三方依赖（不引 mdast/unified/JSON-Schema 库） —— spec §2 非目标 1
- 性能阈值 = 基线 × 1.5；plan 写的是 147 ms → 221 ms，本次实测 159 ms，差异 8.2%（<20% 容差）→ 仍用 221 ms，不重定阈值 —— plan Task 0 Step 2 的容差规则

## 遗留裁决与留观项

- P2-N9（门侧 `walk` 的 vocab 未复用渲染的 `sharedTable`）：**已处置为「改」**（2026-12-01）——`sharedTable` 从 `render.ts` 导出，`check-doc-nodes.mjs` 两处 walk 的 `vocab` 改调同一函数；原「裁定不改」作废。来源：`delivery-audit.md` §14.4 与 `gate-record.md` §4.2
- 其余 19 条 P2 已逐条处置，无需再议 —— 来源：`delivery-audit.md` §14.4
- 留观：testcase TC-36 对覆盖表条目数的断言（6 条，含 2 条「否」）与 plan Task 9 的 `COVERED_PATHS`（6 条，4 scanned + 2 否）是否逐字一致 —— 来源：plan Task 9 Step 3 与 testcase TC-36；收敛时机：Task 9 执行时一并核对

## 开工前先做

1. `git status --short`（应为空）+ `npm run check` 复跑，确认红点仍是 delivery-audit.md 的 21 处 markdown 表格（不是新增的其它问题）
2. 修 `docs/reports/review/2026-11-30-doc-node-engine-operator-orthogonality/delivery-audit.md` 的 21 处表格（行号 86、93、96、99、106、110、122、208、214、241、297、300、315、317、373、375、376、392、423、450、563），只补竖线与单元格、不改判定，然后 `npm run check` 必须转绿
3. 读 spec §13.1 与 §14 M0 行，落签字：改 `docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md:4` 的出口状态为「已定稿」，并在 spec §14 M0 行标签字日期
4. 按 plan Task 0 Step 1 建 `docs/devworkflows/20261130211230-doc-node-engine-operator-orthogonality/gate-record.md`，并实测 `Measure-Command { node src/docgen/builders/cli.ts generate --kind agent --check }` 回填第 1 节
5. 从 plan Task 1（登记 5 个新错误码）开始，每条按 TDD 步骤执行，任务末尾 commit

## 开场话术

读 docs/handoffs/2026-12-01-doc-node-engine-operator-orthogonality-impl.md，按交接词继续：执行文档节点引擎与算子正交的 plan（先落 M0 签字、修 audit 表格让 `npm run check` 转绿，再从 Task 1 开始实施）。

## 收尾（2026-12-01，本节事实取代上文元信息表与「现状」节）

- **状态**：plan Task 0～15 与 11A 全部执行完毕；99 个步骤已回填勾选（`docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md` 头部「状态：已完成」）。
- **总门**：`npm run check` 末行 `check 全部通过`；`npm run build`（`tsc -p tsconfig.build.json`）无输出 exit 0；`agents:gate` = `agents 18/18`、`rules:gate` = `rules 5/5`、`index:check` = `index ok（3 个家族 / 81 条）`。
- **P4 已完成**：agent 六段（frontmatter / checklist / never·outputs·outputFormat / escalation）与 rule 正文、16 席 `seat.description` 全部迁到节点树；`schemaVersion=1` 分支已删（非 2 即 `UNKNOWN_VERSION`）。skill 判据/流程/触发段按 PRD 20261112134234 判「不适用」。
- **算子与布局**：`OPERATORS` 60 条、`LAYOUTS` 15 条（登记表见 `src/docgen/models/shared/{operators,layouts}.ts`）。
- **Task 14 / 15 已收口**：技能资产与新 schema 对齐（`model-contract.md` / `model-schema.md` / 两份 SKILL.md / 两份 references）；A-6 措辞门 `check-a6-wording.mjs` 落地（方案 C：`已可判` 须带 J1）；十类注入与回滚演练实测见 `gate-record.md` §2.1 / §3 / §4.2。
- **P2-N9**：已处置为「改」——`sharedTable` 导出并供门侧 walk 复用（见上文「遗留裁决与留观项」）。
- **计划清单**：`docs/superpowers/plans/current.json` 已登记本计划（status = 已完成）。
- **还差什么**：只剩签字——`gate-record.md` 只有 ① 已签，②～⑤ 需审计 / 用户签（我无权自签）；无其它待写代码或文档。
