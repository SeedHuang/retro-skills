# Docgen PRD 索引

> 状态：生效（活索引，按 §6 变更）｜更新：2026-11-12｜作用：只放共享决策、PRD 清单与状态、依赖关系；不写实现细节。

## 1 PRD 清单

| # | 文件 | 功能 | 状态 | 依赖 |
|---|---|---|---|---|
| 索引 | `docgen-index.md` | 共享决策 / 状态 / 依赖 | 生效 | — |
| P1 | `20261018214426-docgen-rule-whole-file.md` | 一条 rule 的整文件生成（`spec-testcase-gate` 整文件链路验证） | **验证通过（V1–V11 全绿，2026-10-18）** | 索引 |
| P2 | `20261019093443-docgen-agent-generation.md` | **agent 整文件生成**（13 席数据搬家 + senior-sdet 转录 = 14 个）+ description / 触发表 + gen-agents 收编与旧脚本退役（D14）；执行 = 逐 agent 串行巩固（P2-7，§6 逐步迁移方案）；生成物走「草稿 → 确认 → 替换」（参考 rule 草稿机制） | **生成章节被 P5 替代（2026-11-12）**；其余纪律仍有效 | P1 |
| P3 | `docgen-rule-generation.md` | **rule 整文件生成扩容**：rule 六组合骨架（持续 / 条件触发 / 模式门控 × 义务 / 禁令）+ 其余手写 rule 收编；复用 P2 基建 + 草稿机制 | 暂停（2026-11-12 用户决定：先暂停 rule / skill 文件生成，见 D19） | P2 |
| P4 | `docgen-skill-generation.md` | **skill 整文件生成**：frontmatter + 正文转录，17 个手写 skill 按需收编（D16）；复用 P2 基建 + 草稿机制 | 暂停（2026-11-12 用户决定：先暂停 rule / skill 文件生成，见 D19） | P2 |
| P5 | `20261111145723-agent-model-pipeline.md` | **agent 卡模型化**：18 席模型 JSON →（`tools/docgen/models/agents`）确定性渲染；旧 `agentData` / `cardPipeline` / `card-model` / `docs/agents` 退场；gate 比对新基线 | **验证通过（用户终签 2026-11-12；账本 `.session/reviews/2026-11-12-1240-p5-close-r2/`）** | P2 |
| P6 | `20261124141524-rule-eval-process-autonomy.md` | **rule-eval 流程自治化**：G0 模型核对门 + 单一来源清单（零跨轮参考）+ 并行纪律（上限 3 / 禁超发 / 3 槽流水线）+ 打点纪律（随到随记）+ initRun 重开路径；含流程图、状态转移表与全分支逻辑 | 待评审（2026-11-24，R2 修订） | 索引 |

**状态词表**：生效 / 待评审 / 已定稿 / 未创建 / 验证通过 / 暂停。

> P1 验证证据（2026-10-18）：`tools/docgen-spike/run.mjs` 13/13 PASS；`--gate` baseline 21/21；`npm run check` 357 tests（347 pass / 10 skip）/ 0 findings / 190 文件 / 586 表 / exit 0。

**规则**：一次只审一份 PRD + 本索引；已通过且依赖未变的 PRD 不重审。

## 2 共享决策

| # | 决策 | 出处 |
|---|---|---|
| D1 | 逻辑进代码组件；markdown 是生成视图 | 用户 2026-10-18 |
| D2 | 运行时 JS（Node ≥22） | 主持人决定（仓库只有 node） |
| D3 | 内容四类：逻辑组件 / 生成视图 / 叙述正文 / 过程记录 | 用户 2026-10-18 |
| D4 | 固定模板：skill / rule / agent；漏格 = 生成失败 | 主持人决定（用户 2026-10-18 授权：该项主持人自定） |
| D5 | 命名承担「做什么」；JSDoc 承担「为什么」；关键理由进测试断言 | 主持人决定 |
| D6 | 生成物禁手改；`npm run check` 只读重渲染并逐字节比对 | 用户 2026-10-18 |
| D7 | 跨组件引用只写 `comp:<Name>`；组件名全局唯一 | 主持人决定 |
| D8 | 组件单一职责；跨组件只 import，不复述 | 用户 2026-10-18 |
| D9 | `description` 只写触发条件；来源是触发表（P2 才做） | 用户 2026-10-18 |
| D10 | 删流程图，以状态转移表为准 | 主持人决定 |
| D11 | 单件流：做完一件 → 审 → 修，再下一件；本仓串行 | 用户 2026-10-18 |
| D12 | 首战靶子 = `spec-testcase-gate` 这条 rule（整文件） | 主持人决定 |
| D13 | testcase 由 `senior-sdet` 独立编写（≠ spec 作者、≠ 施工者） | 用户 2026-10-18 |
| D14 | 只保留一个生成来源：docgen 吸收 `gen-agents` 的 `ROLES` 与 `--check` | 用户 2026-10-18 |
| D15 | 生成物随源进 git，落原路径 | 主持人决定 |
| D16 | 存量按需迁移，不追溯 | 用户 2026-10-18 |
| D17 | 10-16 旧方案（任务 0–6）作废，只吸收审查对账思路 | 用户 2026-10-18 |
| D18 | **v1 不做 spec 片段生成**；spec 不参与生成 | 用户 2026-10-18（确认原话/轮次待补；曾记为待点头） |
| D19 | **rule / skill 文件生成恢复（2026-11-13 用户批准）**：P3、P4 启动范围限于 `docs/superpowers/plans/2026-11-13-rule-agent-render-alignment.md` 的 M0a–M3；`rules/*.md` 仍由判据 json 渲染，手改即红；M4 四维另立 PRD | 用户 2026-11-13（原话见 `docs/devworkflows/20261113161413-rule-agent-render-alignment/gate-record.md` 的 `## D19 授权`） |

## 3 内容分类与唯一源

| 类别 | 装什么 | 写在哪 | 谁改 |
|---|---|---|---|
| 逻辑组件 | 状态机、终态、守恒、可判定边界、失败面 | `tools/docgen/components/*.mjs`（spike 期：`tools/docgen-spike/**`） | 改代码 |
| 生成视图 | 组件渲染出的整份 markdown | `rules/*.md`、`skills/*/SKILL.md`、`agents/*.md` | 禁止手改 |
| 叙述正文 | 何时用、怎么做、为什么 | 组件的字面量格 / JSDoc | 改组件源 |
| 过程记录 | 交接词、复盘、报告、审查账、历史快照 | `docs/handoffs/`、`docs/superpowers/retro/`、`docs/reports/`、`docs/superpowers/reviews/` | 手写 |

**唯一源**：同一逻辑只存在于组件一处；视图是派生物；叙述只能引用 `comp:<Name>`，不能复述逻辑。PRD / plan 属上游叙述，手写。

## 4 评审规则

1. 名单按议会点将矩阵；本仓形态必选**读者 + 审计**，技术 PRD 按需加产品 / 后端 / 测试。
2. 一次只开卷「当前 PRD + 本索引」；不重审已通过且依赖未变的 PRD。
3. 通过 = 阻断项（P0）= 0 且必须修项 ≤ 5（每条有明确修法）；不通过 = 阻断项 > 0 或必须修项 > 5，列**最多 5 个必须修项**，不铺开。
4. 评审记录落 `.session/reviews/<那一次>/`；处置完整目录迁 `docs/superpowers/reviews/`。

## 5 全局不做（各 PRD 不再重复）

| # | 不做 | 何时重新考虑 |
|---|---|---|
| N1 | 全量迁移 | 单类文档连续两次因手写出错 |
| N2 | spec 片段 / region | 整文件跑通后仍需要 spec 内同步 |
| N3 | 流程图渲染器 | 状态表无法表达时序 |
| N4 | readonly 权限锁 | 平台提供不可绕过只读 |
| N5 | 全文编译器 | 有机器可验的语义等价判据 |
| N6 | PHP / Java | 运行时有独立需求 |
| N7 | 10-16 旧方案 | 某项被证明是唯一解 |
| N8 | 改 aas 分发 | 分发成为瓶颈 |

## 6 变更规则

- 改共享决策：改本索引 + 记录日期 / 出处；受影响 PRD 标「需重审」。
- 改单个 PRD：只审该 PRD + 本索引。
- 已通过 PRD 冻结；被取代时原文保留（历史记录）。
- 2026-11-12：P5 用户终签通过（状态改「验证通过」）；账本见 `.session/reviews/2026-11-12-1240-p5-close-r2/`。
- 2026-11-12：用户指令暂停 rule / skill 文件生成；P3、P4 状态由「未创建」改「暂停」，共享决策记 D19。口径（用户 2026-11-12 确认）：只停立项与新增生成，现有生成链零改动、`rules/*.md` 冻结；说明见 `docs/prd/20261112134234-rule-skill-generation-pause/index.md`。
