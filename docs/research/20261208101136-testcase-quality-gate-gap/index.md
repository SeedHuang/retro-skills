# 研究稿：testcase 质量门位置缺陷（testcase 错 → spec 承接 → 返工）

> **状态**：草稿（结论未落地）
> **创建**：2026-12-08 10:11:36
> **来源**：用户原话「所以如果testcase一开始设计就有问题，后面spec的开发不就是基于错误的testcase进行开发，这个不就是在浪费时间吗？」（前序追问：「testcase写完之后经过审核吗？」「所以如果testcase有问题，spec还根据testcase改吗？」）
> **落点**：`docs/research/20261208101136-testcase-quality-gate-gap/index.md`
> **适用范围**：仓库 `d:\Seed\retro-skills`，分支 `master`（HEAD `37bc80bf`），对象：`skills/designing-testcase-first/**` 与 `skills/spec-testcase-gate/SKILL.md`
> **回答目标**：在现行 `designing-testcase-first` 流程里，testcase 写完之后是否存在「只审 testcase」的质量门；若不存在，testcase 缺陷是否会原样传导给 spec 并造成返工
> **数字取数命令**：`rg -c '^### TC-' docs/superpowers/specs/2026-12-07-npm-check-tier-governance-design-testcase.md` → `79`；`rg -n 'testcase P0/P1=0' skills/designing-testcase-first/references/tiers.md | Measure-Object -Line` → `1`
> **查无记录**：范围 `skills/designing-testcase-first`；方式 `rg -n 'testcase (送审|评审|冻结|退回|单独)'`；结果 `0 条`

## 1 结论

1. 现行技能**没有 testcase 单独质量门**：testcase 与 spec 被绑成同一件交付物送审，testcase 写完之后不存在「过门才允许写 spec」的关卡（E-1、E-2）。
2. 覆盖闭合（门 1）是**单向包含**：只核「每条 TC 是否有 S 行接住」，不核「TC 本身是否正确」（E-2、E-7）。
3. testcase 的质量判据只有「负例 + 边界 ≥ 正例」的数量比与「编写者 / 独立性声明」，两者都不是门（E-5）。
4. 「推断」：testcase 漏覆盖、预期不可观察或判据写错时，这些缺陷会被 S 条款与 `落点:` 固定，并随 plan 的 TC 认领传到实现，返工发生在最贵的阶段。
5. testcase 缺陷没有回灌通路：`spec-patch.md` 只处置 **spec 自身**的 P0/P1，未见任何「用例错则改用例、再重跑门 1」的规则（E-6）。

## 2 问题与背景

讨论起于一个顺序质疑：本技能把「先写 testcase」作为测试左移的抓手，但如果 testcase 一开始就是错的，spec 是照着错用例开发的，左移反而放大了返工面。

已有事实基线（阅读所得，非推测）：

- 流程定位是「已定稿 PRD → testcase → spec → plan」，并且「先按风险定档，再按档位产出、送审、放行」（E-8）。
- testcase 由 `senior-sdet` 独立编写，「本技能只派发与核对，不改判据」（E-9）。
- 三档（全量 N=3 / 标准 N=2 / 轻量 N=1）的放行判据都以「testcase P0/P1=0」为门槛，但门槛出现在**送审之后**，不是 spec 开工之前（E-3、E-4）。
- 本仓同日完成的批次（`docs/superpowers/specs/2026-12-07-npm-check-tier-governance-design-testcase.md`）有 79 条 TC（`rg -c '^### TC-'` → `79`），spec 与 plan 全量承接——量级决定了「用例错一次，返工整套」。

## 3 证据与对比

| 项 | 事实 | 出处 |
|---|---|---|
| 送审单位 | 送审对象是「spec 与 testcase 作为一件交付物」，没有 testcase 单独一轮 | `skills/designing-testcase-first/SKILL.md:28`（`spec 与 testcase 作为一件交付物送审；本技能不替代评审`） |
| testcase 作者 | testcase 由独立编写者写，本技能派发与核对 | `skills/designing-testcase-first/SKILL.md:26`（`写 testcase 的独立编写者；本技能只派发与核对，不改判据`） |
| 门 1 方向 | 判据 1 是「testcase 的 TC 全集 ⊆ S 表 TC 引用集」，只覆盖一个方向 | `skills/designing-testcase-first/SKILL.md:54`（`1. **每条 TC 被 ≥1 行 S 引用**：testcase 的 TC 全集 ⊆ S 表 TC 引用集；`） |
| 门 1 阻断力 | 差集非空即不合格，但差集只对「未被承接」敏感 | `skills/designing-testcase-first/SKILL.md:45`（`差集非空即不合格，核对记录写进送审说明`） |
| 全量档门槛 | `testcase P0/P1=0` 与 delivery-audit 并列，属放行条件 | `skills/designing-testcase-first/references/tiers.md:25`（`testcase P0/P1=0；spec P0/P1=0；plan 审计 P0/P1=0；缺 delivery-audit 不放行`） |
| 轻量档门槛 | 只要求门 1 通过、无 P0；P1 只记录不阻断 | `skills/designing-testcase-first/references/tiers.md:27`（`门 1 通过；无 P0 即可放行；P1 必须逐条记录`） |
| testcase 质量判据 | 只有五要素、负例数量比与独立性声明 | `skills/designing-testcase-first/references/tiers.md:39`（`五要素齐全；负例 + 边界 ≥ 正例；覆盖总表每行指回 R`） |
| 纠偏通路 | P0 退回重做的是 **spec**（回 `brainstorming`），不是 testcase | `skills/designing-testcase-first/references/spec-patch.md:10`（`| P0 | 方向 / 范围错：解决的问题、边界、验收主体不对 | 退回 `brainstorming` 重做 spec |`） |
| 绑定判据 | 同口径单向：差集非空即不合格 | `skills/spec-testcase-gate/SKILL.md:23`（`逐条对表，差集非空即不合格。只有 R 承接表不算过`） |

**推断**：把上面九条放在一起，本技能的「左移」只移动了产物顺序（testcase 先于 spec），没有同步前移质量门；质量门仍挂在「spec + testcase 一起送审」这一刻。因此 testcase 的缺陷不是被挡住，而是被 spec 的 S 表吸收并固化。

## 4 经验与踩坑

| # | 坑 / 失败模式 | 怎么被发现 | 代价 | 经验结论 |
|---|---|---|---|---|
| 1 | 质量门与下游产物绑在同一件交付物里 | 对照 `SKILL.md:28` 的送审单位，与「先按档位产出、送审、放行」的表述 | 错误用例先被 spec 承接，送审时才暴露，返工落在 spec / plan | 门挂在哪一刻，决定了错误在哪一刻停下；顺序左移不等于门左移 |
| 2 | 覆盖闭合被误当作用例质量的替代品 | 读 `SKILL.md:54` 的单向包含式 | 漏边界的用例反而更容易通过（无 S 行冲突） | 「覆盖闭合」证明的是承接完整，不是用例正确 |
| 3 | 用「声明」代替质量证据 | `tiers.md:39` 把「独立性声明」列进必备项 | 声明无法检出「预期不可观察」「步骤不可执行」 | 声明是知会，不是判据；判据要能红 |

## 5 结论的边界与未验证

| 类型 | 内容 | 依据 / 可证伪条件 | 何时复核 |
|---|---|---|---|
| 边界 | 结论只基于本仓 `designing-testcase-first` 与 `spec-testcase-gate` 的正文；不含 `parliament` 内部流程与 `.session/reviews/` 实际记录 | E-1…E-9 均取自两个技能文档 | 议会实际评审记录被纳入分析时 |
| 边界 | 结论覆盖三档共同路径；全量档因多一道 delivery-audit，缺陷被拦住的概率高于轻量档，但拦截点仍在 spec 完成之后 | `tiers.md:25` 与 `:27` 对照 | 档位规则变更时 |
| 假设（推断） | 「一轮 testcase 单独评审的成本低于一次 spec/plan 返工」 | 未度量；可证伪 = 统计本批 79 条 TC 的返工轮次与耗时 | 下一批交付结束后 |
| 未验证 | `parliament` 在实跑中是否事实上承担了 testcase 质量门（口头/流程上） | 未检索 `.session/reviews/**` | 下次评审记录可读时 |

## 附录 A 证据账

| 编号 | 证据 | 出处 |
|---|---|---|
| E-1 | 送审单位是 spec + testcase 一件交付物 | `skills/designing-testcase-first/SKILL.md:28`（`spec 与 testcase 作为一件交付物送审；本技能不替代评审`） |
| E-2 | 门 1 判据 1 为单向包含 | `skills/designing-testcase-first/SKILL.md:54`（`testcase 的 TC 全集 ⊆ S 表 TC 引用集`） |
| E-3 | 全量档放行门槛含 testcase P0/P1=0 与 delivery-audit | `skills/designing-testcase-first/references/tiers.md:25`（`testcase P0/P1=0；spec P0/P1=0…缺 delivery-audit 不放行`） |
| E-4 | 轻量档只要求门 1 通过、无 P0，P1 仅记录 | `skills/designing-testcase-first/references/tiers.md:27`（`门 1 通过；无 P0 即可放行；P1 必须逐条记录`） |
| E-5 | testcase 质量判据为数量比 + 独立性声明 | `skills/designing-testcase-first/references/tiers.md:39`（`负例 + 边界 ≥ 正例；覆盖总表每行指回 R`） |
| E-6 | P0 退回重做只针对 spec | `skills/designing-testcase-first/references/spec-patch.md:10`（`退回 `brainstorming` 重做 spec`） |
| E-7 | 绑定判据同为单向 | `skills/spec-testcase-gate/SKILL.md:23`（`逐条对表，差集非空即不合格。只有 R 承接表不算过`） |
| E-8 | 流程定位为「PRD → testcase → spec → plan」，先定档再产出送审放行 | `skills/designing-testcase-first/SKILL.md:14`（`把一个**已定稿 PRD** 落成「testcase → spec → plan」的前置设计`） |
| E-9 | testcase 作者为 senior-sdet，本技能只派发与核对 | `skills/designing-testcase-first/SKILL.md:26`（`本技能只派发与核对，不改判据`） |
