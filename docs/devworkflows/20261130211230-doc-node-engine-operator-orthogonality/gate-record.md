# gate-record：文档节点引擎与算子正交

> 实例路径：`docs/devworkflows/20261130211230-doc-node-engine-operator-orthogonality/gate-record.md`；格式源 `skills/dev-workflow/references/gate-record-template.md`（六列口径与上限以 `scripts/dev-workflow/checks/check-gate-record.mjs` 为准）。
> spec = `docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design.md`；testcase = `docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design-testcase.md`；plan = `docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md`。
> 状态：P4 按段迁移与 `schemaVersion=1` 分支退场已完成（§4），Task 14 技能资产同步（§4.1）、Task 15 M0 收口（§4.2）、交付后收尾（§4.3）已完成；①～⑤ 于 2026-12-01 签字，其中 ②～④ 由 `reviewer-audit` / `senior-sdet` 独立复核后签署（发现与处置见 §5）。

## 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | 范围：文档节点引擎与算子正交（P1a 补语义 → P1b 正交 → P2 引擎旁路 → P3 双席试点 → P4 按段迁移）；动 `data/docgen/models/agents/jsons/`、`data/docgen/models/rules/jsons/`、`src/docgen/models/shared/`、`src/docgen/registry/`、`scripts/common/checks/`；不动 Markdown 序列化层与既有错误码语义；M0 已于 2026-12-01 签字 | `npm run check` 末行 `check 全部通过`；`node src/docgen/builders/cli.ts generate --kind agent --check` 实测 147 ms | 主 agent | 用户 | 已签（2026-12-01）—— 范围与总门已核 |
| ② | 设计门：spec 已定稿（2026-12-01 签字）、testcase 89 条齐备、交付审计 Rev.7 P0 = 0 / P1 = 0、H-1～H-7 随 M0 生效 | `docs/reports/review/2026-11-30-doc-node-engine-operator-orthogonality/delivery-audit.md:582`（§14.5「通过」）；`docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design.md:12` | 主 agent | 审计（reviewer-audit 独立复核 2026-12-01） | 过 —— 三件定稿且审计清零 |
| ②→③ | 计划门：17 个任务、99 步齐备；`deps` 有机器判据；`map` / `size` / `coverage` 因无附录 A / 无议会轮数 / 无 S# 阶段记 n/a | `node scripts/dev-workflow/checks/check-plan.mjs deps --plan docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md` 首行 `deps: cycle 0 dangling 0（nodes 16 / edges 13） => ok` | 主 agent | 审计（reviewer-audit 独立复核 2026-12-01） | 过 —— deps 真跑；三条 n/a 已声明 |
| ③ | 实现门：`OPERATORS` 60 条、`LAYOUTS` 15 条、`schemaVersion=1` 分支已删；18 席与 5 条 rule 产物逐字节不变 | `npm run agents:gate` = `agents 18/18`；`npm run rules:gate` = `rules 5/5`；`npm run index:check` = `index ok（3 个家族 / 81 条）` | 主 agent | 审计（reviewer-audit 独立复核 2026-12-01） | 过 —— 三席门与索引全绿 |
| ④ | 质量门：单测全绿（doc-nodes 9 / a6 7 / waivers 5）；结构门 8 计数全 0；A-6 为白名单前置限定；7 类模型级失败面走 CLI，表级两码由 `assertOrthogonal` 单测覆盖 | `node --test scripts/common/checks/check-doc-nodes.test.mjs` → `pass 9`；`node scripts/common/checks/check-doc-nodes.mjs` → ok 行末段 `OP_DUPLICATE=0 UNKNOWN_VERSION=0` | 主 agent | sdet（senior-sdet 独立复核 2026-12-01） | 过（R1–R4 已收口，见 §5.5） |
| ⑤ | 验收门：`npm run check` 全绿；`agents:gate` / `rules:gate` / `index:check` 全过；工作树 clean；无遗留未写代码或文档 | `npm run check` 末行 `check 全部通过`；`git status --short` 无输出 | 主 agent | 用户 | 过 —— 交付验收通过 |

## 1 基线（执行前实测）

| 命令 | 实测 | 日期 |
|---|---|---|
| `node src/docgen/builders/cli.ts generate --kind agent --check` | 147 ms（阈值 = 147 × 1.5 = 221 ms，与 plan 一致，不重定阈值） | 2026-12-01 |
| `npm run typecheck` | exit 0（`tsc --noEmit` 无输出） | 2026-12-01 |
| `node --test --test-reporter=tap "**/*.test.mjs" "**/*.test.ts"` | `# tests 1525` / `# pass 1523` / `# fail 0` / `# skipped 2` | 2026-12-01 |
| `npm run check` | 末行 `check 全部通过`（修完 delivery-audit 21 处表格列数后复跑） | 2026-12-01 |
| `output/agents/detective-observer.md` 试点前哈希 | `2658C7A40CA5501172AC54EFF44A74B31F605DCEB10EDCB3B039F0E461903D77` | 2026-12-01 |
| `output/agents/reviewer-qa.md` 试点前哈希 | `86CD1720963CC25A510BADB0903B7597A0740C0078B4AD005E05108AA08D7109` | 2026-12-01 |
| 试点后同两席哈希 | 与上两行逐字节相同（`Get-FileHash` 复跑） | 2026-12-01 |
| 试点后 `generate --kind agent --check` | 142–154 ms（三次实测，阈值 221 ms） | 2026-12-01 |

## 2 十类注入（先红后绿）与基线变更说明

### 2.1 十类注入

> 注入方式：按 spec §6.4 在内存里构造模型/算子表，调门与正交门的同一函数（`scanDocNodes` / `assertOrthogonal`）；CLI 侧的红由 `scripts/common/checks/check-doc-nodes.mjs` 的 findings → exit 1 兜底。

| 类 | 注入点（文件 + 键） | 注入前（红，实测首行） | 修复后（绿，实测） |
|---|---|---|---|
| 未登记布局 | `seat.description.layout = 'ghost'` | `UNKNOWN_LAYOUT:ghost` | 真实 23 模型 `findings=0` |
| 越界子节点 | `table` 下挂 `sentence` | `UNKNOWN_NODE:$[0].children@table` | 同上 |
| 节点形态非法 | 同节点写 `layout` + `op` | `UNKNOWN_NODE:$[0]:both` | 同上 |
| 参数类型错 | `dispatch.by: 123` | `BAD_ARG:$[0].children[0].args.by` | 同上 |
| ref 越界 | `dispatch.by: 'shared.nope'` | `BAD_ARG:$[0].children[0].args.by` | 同上 |
| 裸字符串 | 节点外写 `'由'` | `PROSE_VALUE:$[0].children[1]` | 同上 |
| 重复算子 | 注入 `gte2`（三维同 `gte`） | `OP_DUPLICATE:gte,gte2` | `assertOrthogonal` 返回 0 条 |
| 双源 | `description` 同含 `parts` 与 `layout` | `DUAL_SOURCE:seat.description` | 真实 23 模型 `findings=0` |
| 未扫路径 | `records.issueCardFull.shape[0].when` 用 `ghostOp` | `UNKNOWN_OPERATOR:records.issueCardFull.shape[0].when:ghostOp` | 同上 |
| 冻结集缺失 | 删 `notContains` 案例 | `BAD_ARG:notContains.equivalentTo` | `assertOrthogonal` 返回 0 条 |

复跑（2026-12-01，Task 15 Step 1）：注入侧逐类调 `walk` / `scanDocNodes` / `assertOrthogonal`，取 findings 首行（上表第三列）；绿侧实测「真实模型 23 个 `findings = 0`」「正交门（`OPERATORS` 60 条）`= 0 条`」。

### 2.2 基线变更说明

| 批次 | 模型 id | 重签理由 | 复验命令 |
|---|---|---|---|
| P3 试点（无重签） | detective-observer / reviewer-qa | 只换 `schemaVersion` 与 `seat.description` 写法，产物逐字节不变，故不重签 | `npm run agents:baseline:check`（`18 席一致`） |
| P4 rule 段 | evidence-before-conclusion / import-guard / no-git-write / no-unverified-number / observable-criteria | 模型新增 `sections.body`（只装呈现结构，判据仍在 `when`/`assert`），模型文件哈希变化而 `projection` 逐字节不变；按基线口径重签 | `npm run rules:baseline:check`（`rules baseline 一致（5 条）`） |
| P4 席描述段（16 席） | evidence-reader / respondent-architect / respondent-dev / reviewer-actuary / reviewer-ai / reviewer-audit / reviewer-backend / reviewer-frontend / reviewer-interaction / reviewer-ops / reviewer-product / reviewer-reader / reviewer-security / reviewer-ui / senior-sdet / speaker | 16 席 `seat.description` 由 `parts` 模板改为节点树（`schemaVersion: 2`），模型文件哈希变化而 18 席产物逐字节不变；按基线口径重签 | `npm run agents:baseline:check`（`update-baseline: 18 席一致`）、`npm run agents:check`（`baseline 19/19`） |

## 3 回滚演练

| 场景 | 命令 | 结果 |
|---|---|---|
| 批次回滚（2026-12-01 复跑） | `git revert --no-edit 7eb98b10` → `npm run check` → `git revert --no-edit HEAD` | 第一次 revert 后 `git status --short` 为空、`check 全部通过`；第二次 revert 复原，`git status --short` 为空。演练产生的 revert / reapply 两提交已 `git rebase --onto 7eb98b10` 摘除（内容净效果不变，`git diff --stat 7eb98b10..HEAD` 只剩台账一处） |
| 批次回滚（首轮） | `git revert --no-edit df29bbbc` → `npm run check` | 回滚后 `check 全部通过`（exit 0）；`git revert --no-edit HEAD` 复原后 `baseline 19/19` |
| 产物回收（2026-12-01 复跑） | `Remove-Item output/agents/*.md; npm run agents:generate; git status --short output/` | 清空后 0 份 → `agents 已写入：18 席（预览已清）`、`baseline 19/19`；`git status --short output/` 无输出 |

## 4 P4（Task 13）进度

按用户裁定（2026-12-01）分两段推进：

- 已完成（2026-12-01）：**frontmatter 段**迁到节点树。18 席 `sections.frontmatter` = `layout: frontmatter` + 3 个取值算子（`fieldValue` / `seatDescription` / `toolsList`）；段实现按「模型是否带 `sections.<段>`」分流（不读 `schemaVersion`，保持 §5.1 的唯一版本分流点）；`npm run agents:check` 末行 `baseline 19/19`（19 件产物逐字节不变），性能 147–159 ms（阈值 221 ms）。
- 已完成（2026-12-01）：**表格类段（本席清单）**迁到节点树。18 席 `sections.checklist` = `layout: section`（`gap:'none'`）+ `para` + 段级算子 `checklistTable`；表头与行内容仍由 `checklist` / `checkCriteria` 派生，结构（标题、列头、空行策略）由数据与布局决定；`_shared.json` 增 `vocab.sectionTitles`；`baseline 19/19`、性能 145–149 ms。
- 已完成（2026-12-01）：**列表类段（禁止 / 校验 / 产出）**迁到节点树。18 席 `sections.never` / `.outputFormat` / `.outputs` = `layout: section` + `bullets` 布局（新增第 12 条布局，`- ` 前缀仍由布局给，条目由 `neverItems` / `outputsItems` 逐行给）或 `para` + `outputFormatBody`；`vocab.sectionTitles` 增 `禁止` / `产出` / `输出格式`；`baseline 19/19`。
- 已完成（2026-12-01）：**escalation 段**迁到节点树。18 席 `sections.escalation` = `layout: section`（`gap:'none'`）+ 新增 `steps` 布局（有序序号由布局给）+ `escalationSteps` / `escalationAftermath`；`section` 布局改为丢弃空子节点（无步骤的 policy 席不产生多余空行）；`vocab.sectionTitles` 增 `越界处置`；`baseline 19/19`。
- 已完成（2026-12-01）：**rule 段（正文）**迁到节点树。5 条 rule 的 `sections.body` = `layout: doc` + 新增 `title`（`# `）/ `quote`（`> `）布局 + 段级算子 `ruleTitle` / `ruleTriggerLine` / `ruleObligationsBlock` / `ruleGlossBlock` / `ruleMetaBlock`；义务编号、术语定义、另见/落点文案仍由 `renderObligation` / `renderGloss` 派生，布局只给块形态；产物逐字节不变（`baseline 19/19`），模型文件哈希因新增 `sections` 变化，按 §2.2 口径重签 5 条 rule 基线。
- 已完成（2026-12-01）：**席描述段（16 席）**迁到节点树。`seat.description` 由 `parts` 模板改为 `layout: sentence` + 5 条新 text 算子（`triggerPhrases` / `respondentBrief` / `readingBrief` / `occasionBrief` / `sdetBrief`），`dispatchReview` 增 `doGap`（「做」前空格逐席不同，由数据选值）与 perspective 中英混排补空格；18 席产物逐字节不变（`baseline 19/19`），基线按 §2.2 重签。
- 已完成（2026-12-01）：**删 `schemaVersion=1` 分支（TC-88）**。`descriptionOf` 只走 `walk`，非 2 一律 `UNKNOWN_VERSION`（含缺省按 1）；`check-doc-nodes` 同口径（席模型缺 `schemaVersion` 即红）；`v1Description` 函数删除。
- 判「不适用」（2026-12-01）：**skill 判据/流程/触发段不迁**。docgen 只有 agent / rule 两个 kind（`src/docgen/models/` 下无 skills 目录；`builders/cli.ts:132` 只渲染 agent/rule），skill 正文无渲染入口、无产物、无逐字节门；且 PRD 已裁定 skill 正文生成不立项（`docs/prd/20261112134234-rule-skill-generation-pause/index.md:13`「skill 生成器从未实现…属判据检查，不是生成」）。故 P4 阶段判据按「agent / rule 全部可迁段 + 18 席描述」收口。

### 4.1 Task 14 技能资产同步

| 动作 | 改了什么 | 复验 |
|---|---|---|
| 算子 / 布局清单回填 | `modeling-conventions/references/model-contract.md`：`OPERATORS` 45 条 → **60 条**（rule 14 + agent 22 + 试点 5 + 段级 14 + 席描述 5）；新增 `LAYOUTS` 15 条一行；`seat.description` 双引擎节改为单引擎（`schemaVersion` 只许 2，`parts` 已退场）+ `sections.<段名>` 段树说明 | `node -e "…OPERATORS…"` 输出 `OPERATORS 60` / `LAYOUTS 15` |
| 模型键表回填 | `agent-modeling/references/model-schema.md`：顶层键 18 → **20**（补 `schemaVersion` / `sections` 两行）；`seat.description` 注明节点树；渲染顺序节补「段树存在即走 `walk`，两条路径同字节」 | `npm run agents:check` 末行 `baseline 19/19` |
| rule 侧白名单 | `rule-modeling/SKILL.md`：字段白名单补 `sections`（只装呈现结构，判据仍只许 `when` / `assert`）；正文渲染指针补「带 `sections.body` 走节点树」 | `npm run rules:check` 末行 `baseline 19/19` |
| agent 侧硬约束 | `agent-modeling/SKILL.md`：新增第 4 条「描述与段结构走节点树」（`schemaVersion: 2`、`sections.<段名>`、模型不放裸字符串）；`modeling-conventions/SKILL.md` 第 2 条补「呈现结构交给布局节点」 | `npm run check:skills` → `check-skill-single-source ok（55 个技能文件）` |
| references 分层对齐 | `agent-modeling/references/tpl-model-interpreter.md` 补「布局节点 = 模板（view）/ 逻辑节点 = 解释器（logic）/ 数据字段 = 模型（data）」对照表与新句子归属判法；`references/grammar-gaps.md` 注明呈现形式由布局节点给、不落字段；spec 状态行去掉「P4 延期」改「P4 已收口」 | `npm run check:skills` → `check-skill-single-source ok（55 个技能文件）`；`npm run check` 末行 `check 全部通过` |
| A-6 措辞门（方案 C：正向限定，2026-12-01） | `scripts/common/checks/check-a6-wording.mjs` + `check-a6-wording.test.mjs`，接入 `check-all` 的 `a6-wording` 段。**判据**：范围内每处「已可判」必须带 J1 限定（`J1` 或 `夹具`），否则红——这样「产品已可判」「产品层已可判」「系统已可判」等同义变体一并覆盖。**范围** = `docs/prd` + `docs/guide` + `skills` + 仓根 `README*`；判据载体（spec / testcase / plan）、审计（`docs/reports`）与台账（`docs/devworkflows`）不计（须原样引用判据原句）。PRD 两处措辞随新判据调整：`index.md:250` 补「（可判只到 J1 夹具层）」、`:495` 验收行改为「每处『已可判』必须带 J1 夹具限定」；PRD 已定稿，改动在此留痕 | `node scripts/common/checks/check-a6-wording.mjs` → `a6-wording ok（127 个文件 / 范围 docs/prd docs/guide skills README*）`；单测 `pass 3 / fail 0`（`产品层已可判` 命中、`J1 夹具层已可判` 放行）；`npm run check` 末行 `check 全部通过` |

| 门 | 结果 |
|---|---|
| `npm run check:skills` | `check-skill-single-source ok（55 个技能文件）` |
| `npm run check:skill-criteria` | `skill-criteria 4 条 / 绿 4 / 红 0` |
| `npm run check` | 末行 `check 全部通过` |

### 4.2 Task 15 M0 收口

| 步骤 | 做了什么 | 实测 |
|---|---|---|
| Step 1 十类注入 | 逐类在内存里注入，取 `walk` / `scanDocNodes` / `assertOrthogonal` 的 findings 首行；撤销后跑真实模型与全表正交门 | 十类红行见 §2.1（10/10 命中）；绿侧「真实模型 23 个 `findings = 0`」「正交门（60 条）`= 0 条`」 |
| Step 2 回滚演练 | `git revert --no-edit 7eb98b10` → `npm run check` → `git revert --no-edit HEAD`；产物清空后重生成 | 见 §3：回滚后 `check 全部通过` 且工作区空；`agents 已写入：18 席`、`baseline 19/19` |
| Step 3 全量验收 | `npm run check; npm run agents:gate; npm run rules:gate; npm run index:check` | `check 全部通过`；`agents 18/18`（`baseline 19/19`）；`rules 5/5`；`index ok（3 个家族 / 81 条）` |

### 4.3 交付后收尾（2026-12-01）

| 项 | 处置 | 复验 |
|---|---|---|
| P2-N9（审计 §14.4，状态原为「未做」） | **改**：`sharedTable` 由 `src/docgen/infra/render.ts` 导出，`check-doc-nodes.mjs` 两处 walk 的 `vocab` 改调同一函数（原「裁定不改」的备注已删，改为处置说明） | `node scripts/common/checks/check-doc-nodes.mjs` → `check-doc-nodes ok（23 个模型 / 7 个计数全 0）` |
| plan 步骤勾选 | 99 条 `- [ ]` 全部回填 `- [x]`；plan 头部加 `> 状态：已完成（2026-12-01）` 与勾选依据（本台账 §1/§2/§3/§4/§4.1/§4.2），并注明 skill 段判「不适用」、条件性步骤按「已判断、条件未触发」回填 | `npm run check:plans`（本计划按「已完成」跳过判据） |
| 计划清单登记 | `docs/superpowers/plans/current.json` 增 `doc-node-engine-operator-orthogonality`（status = 已完成），`updatedAt` 改 2026-12-01 | `npm run check:plans` → 详情含 `[doc-node-engine-operator-orthogonality] 已完成（跳过判据）` |
| 交接件 | `docs/handoffs/2026-12-01-doc-node-engine-operator-orthogonality-impl.md` 状态行改「已执行完毕」，P2-N9 行改「已处置为改」，文末加「收尾（2026-12-01）」节（总门 / P4 / 算子布局 / Task 14-15 / 只差签字） | 文件内锚点可读；`npm run check` 末行 `check 全部通过` |
| spec 假设句 | `spec:12` 去掉「标『待签字』…签字前不是结论」，改为「M0 已于 2026-12-01 签字，故假设生效」 | 与 §13 表头口径一致（`spec:564`） |

## 5 独立复核记录（2026-12-01）

> 两个角色在独立上下文、只读条件下复核（`reviewer-audit` 与 `senior-sdet`），结论由主 agent 代录；本节只记「发现 → 处置」，不改 §1–§4 的实测。

### 5.1 审计发现与处置

| # | 发现 | 处置 |
|---|---|---|
| A1 | testcase 状态行仍写「待评审」（`docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design-testcase.md:7`） | 改「已定稿（随 M0 2026-12-01 签字）」 |
| A2 | `layouts.ts:1` 自报「11 条布局」与实际 15 条漂移 | 删自报数字，改「布局注册表」 |
| A3 | 审计报告被非本席改过（21 处表格列数）但无说明 | 追加 `delivery-audit.md` §15.1 格式修订说明（只补竖线、不改判定） |
| A4 | P2-N9 仍记「未做」 | 处置为「改」；§14.4 加前向指针、§15.2 记终局 |
| A5 | ② 行「M0 七条」无锚；②→③ 仅以「跳过判据」为证据 | ② 改锚 `design.md:12`；②→③ 直跑 `check-plan deps` 取首行（见签字表） |

### 5.2 sdet 发现与处置

| # | 发现 | 处置 |
|---|---|---|
| S1 | A-6 门行级判定可绕过：`产品层已可判（J1 夹具另议）` 会放行 | 收紧为「限定词须在触发词之前、同分句、≤12 字」，`J1` 按词边界；补 4 条负例（`check-a6-wording.test.mjs` pass 5） |
| S2 | 十类注入无 CLI 端到端，「门整体失能」未覆盖 | `check-doc-nodes` 增 `--root`；新增 CLI 负例（夹具根注入 `layout:'ghost'` → exit 1、stderr 带 `UNKNOWN_LAYOUT:ghost`），`check-doc-nodes.test.mjs` pass 8 |
| S3 | `current.json` 标「已完成」跳过四条计划判据 | 直跑 `check-plan deps`（ok）；`map` / `size` / `coverage` 结构不适用，已在签字表写明 |
| S4 | ok 行只统计 7 个计数键，`UNKNOWN_VERSION` 不在内 | 不改口径：红由 exit code 与 stderr findings 兜底；验收以 exit 0 为准（残余风险 R4） |
| S5 | 99 步一次性回填，条件性步骤口径与 §2.2（rule 5 条重签）矛盾 | plan 头部改为「条件成立已执行（Task 13 Step 3）/ 未触发的记『已判断、条件未触发』」 |
| S6 | waiver 前缀匹配可吞 findings，且无负例 | 接受风险：`waivers.json` 为空、六字段与过期门常开；记入 R1 |

### 5.3 残余风险（已知未消）

| # | 风险 | 影响 | 现在靠什么兜 |
|---|---|---|---|
| R1 | ~~`applyWaivers` 只做前缀匹配，一条 `id=UNKNOWN_NODE` 可吞全部同类~~ **已收口（2026-12-01）** | 同左 | 豁免 id 必须写完整 finding（`CODE:detail`）：`applyWaivers` 只让完整 id 生效，登记侧对裸码前缀报 `WAIVER_INVALID_ID`（`check-waivers.mjs:44-61`）；负例见 `check-waivers.test.mjs`「裸码前缀豁免不生效」 |
| R2 | ~~十类注入中 9 类仍是内存级（只验 `walk` / `scanDocNodes`，不验 CLI）~~ **已收口（2026-12-01）** | 同左 | 模型级 7 类失败面各造一个夹具模型，同批注入临时根后跑 CLI：stderr 逐条命中、exit 1、无 ok 行（`check-doc-nodes.test.mjs` 新用例，pass 9）；operator 表级两码（`OP_DUPLICATE` / 冻结集 `BAD_ARG`）由 `assertOrthogonal` 单测覆盖 |
| R3 | ~~A-6 判据是「同分句 + 12 字窗口」近似~~ **已收口（2026-12-01）** | 同左 | 改为白名单前置短语：触发词前同一分句内须以 `J1 夹具层` / `J1 夹具层的判据` / `J1 夹具` 结尾；`按 J1 夹具口径产品层已可判` 现判红（`check-a6-wording.mjs:16-38`，负例见其单测第 3 组） |
| R4 | ~~ok 行只统计 7 个计数键，`UNKNOWN_VERSION` 等其余码不在计数里~~ **已收口（2026-12-01）** | 同左 | `KEYS` 增 `UNKNOWN_VERSION`（8 键），ok 行格式同步 spec §10 / D-13 / D-14 / TC-11 / TC-12 / TC-18 / plan:24 / handoff:59；单测按 8 键断言 |

### 5.4 确认轮（2026-12-01）

- 审计：A1～A5 全部「满足」（复核锚 `testcase:7`、`layouts.ts:1`、`delivery-audit.md:605-622`、`render.ts:89`、`gate-record.md:12-13`）；② / ②→③ / ③ 最终结论均为 **过**，未满足 0 条。
- sdet：S1～S6 全部「满足」；④ 最终结论 **过（附 R1–R3）**，残余风险接受。
- 确认轮提出的两条非阻断建议：① PRD 判据措辞宽于实现（原写「凡写『可判』」，实现只认「已可判」连写）→ 已改 `docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md:495` 为「凡写『已』+『可判』连写处」；② 给 R1 补「waiver id 不得是裸 finding 码前缀」负例 → **已做**（见下条）。

### 5.5 残余风险收口（2026-12-01，第二轮）

| 风险 | 修法 | 复验 |
|---|---|---|
| R1 豁免裸码前缀可整类吞 | `check-waivers.mjs`：`FULL_FINDING_RE = /^[A-Z][A-Z0-9_]*:\S/`，`applyWaivers` 只让完整 id 生效，`scanWaivers` 对裸码前缀报 `WAIVER_INVALID_ID`；补两条用例（裸码不生效 / 完整 id 只吞自己） | `node --test scripts/common/checks/check-waivers.test.mjs` → `pass 6`；`node scripts/common/checks/check-waivers.mjs` → `check-waivers ok（0 条豁免 / 0 过期）` |
| R3 A-6 窗口近似 | 改为**白名单前置短语**（`J1 夹具层` / `J1 夹具层的判据` / `J1 夹具`），要求同一分句内紧接在触发词前；删掉 12 字窗口与子串匹配 | `node --test scripts/common/checks/check-a6-wording.test.mjs` → `pass 5`（含 `按 J1 夹具口径产品层已可判` 判红）；`node scripts/common/checks/check-a6-wording.mjs` → `a6-wording ok（127 个文件）` |
| R2 / R4 | ~~未收~~ **已于第二轮后收口（2026-12-01）** | 见下两条 |

#### R2 收口（CLI 端到端）

- 模型级 7 类失败面各造一个夹具模型（`ghost` / `both` / `badarg` / `badref` / `prose` / `dual` / `unknownop` / `v1`），写到临时根后跑 `check-doc-nodes.mjs --root <tmp>`：断言 exit 1、stderr 逐条命中 `UNKNOWN_LAYOUT:ghost`、`UNKNOWN_NODE:`、`BAD_ARG:`、`PROSE_VALUE:`、`DUAL_SOURCE:seat.description`、`UNKNOWN_OPERATOR:records.r.shape[0].when:ghostOp`、`UNKNOWN_VERSION:1`，且 stdout 无 ok 行。
- operator 表级两码（`OP_DUPLICATE`、冻结集 `BAD_ARG:notContains.equivalentTo`）不是模型数据能造的，仍由 `assertOrthogonal` 单测覆盖。
- 复验：`node --test scripts/common/checks/check-doc-nodes.test.mjs` → `pass 9`。

#### R4 收口（ok 行补 `UNKNOWN_VERSION`）

- `KEYS` 增 `UNKNOWN_VERSION`（7 → 8 键），`summarize` 输出同步；实际 ok 行末段为 `UNKNOWN_VERSION=0`。
- 格式口径同步：spec §10 两处样例、testcase D-13 / D-14 / TC-11 正则 / TC-12（8 键、断言组 3～9）/ TC-18 正则与「8 个捕获组」、plan:24 / plan:1461 / plan:1573、handoff:59。
- 复验：`node --test scripts/common/checks/check-doc-nodes.test.mjs` → `pass 9`；`node scripts/common/checks/check-doc-nodes.mjs` → `… OP_DUPLICATE=0 UNKNOWN_VERSION=0）`。
- sdet 第四轮确认：R2 / R4 均已收（表级两码归 `assertOrthogonal` 单测属可接受分工），④ 维持「过」；本条即其指出的 ④ 签字行口径同步（8 键 / pass 9 / R1–R4）。

sdet 确认轮（第三轮）又指出两处，已在同批补强：

- **误红**：白名单硬编码半角空格，`J1夹具层已可判` / 全角空格版 / `J1 夹具层上的判据已可判` 会被误判 → 比较前归一化空白（`norm`），白名单加「上的判据」变体。
- **残留绕过**：`产品层不限于 J1 夹具已可判` 因片段以「J1 夹具」结尾而放行 → 增范围/否定词黑名单（`RANGE_MARKERS`：不限于 / 不止 / 除了 / 之外 / 以外 / 超出 / 突破 / 超过 / 不再局限），命中即判红。
- 复验：`check-a6-wording.test.mjs` → `pass 7`（新增空格式与范围词两组用例）；`a6-wording ok（127 个文件）`。
- **R1 残留 → 已收口（方案 A，2026-12-01 第三批）**：豁免改为「按文件命中」——`applyWaivers(findings, waivers, { file })` 要求 `w.file` 归一化后等于当前模型文件的仓库相对路径才生效，缺 `file` 或路径不符一律不吞（失败关）；`check-doc-nodes.mjs` 的 `modelsOf` 为每个模型带上 `file`（`data/docgen/models/<区>/jsons/<id>/index.json`）并在过滤时传入。用例 6 条：同 id 跨文件不生效 / 反斜杠与正斜杠等价 / 缺 file 不生效。spec §9.1、`model-contract.md` 同步写明 `file` 参与命中。
- **同批结构性改造（方案乙）**：`check-model-values.mjs` 的 `scanModels` 由「返回 `"<路径>: <CODE:path>"` 字符串」改为**返回结构体** `{ file, text }`（`file` = 仓库相对路径，`text` = 原 finding 串）；`main` 逐条传 `{ file }` 调 `applyWaivers`，`已豁免 N` 恢复真实计数，报错行仍打印 `<file>: <text>`。定义门与产物差集的 finding 没有模型文件身份，**不可按文件豁免**（行为与改造前一致，因为那时也没传 `file`），已在 spec §9.1 与 `model-contract.md` 写明。复验：`check-model-values.test.mjs` → `pass 4`（新增「scanModels 返回结构体」用例）；`check-model-values ok（23 个模型 / 定义 0 条 / 产物 19 件）`；`npm run check` 全部通过。
