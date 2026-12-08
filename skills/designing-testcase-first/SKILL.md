---
name: designing-testcase-first
description: Use when 需要把一个已定稿 PRD 落成「testcase → spec → plan」的前置设计，或用户说「按测试左移做设计」「先写 testcase 再写 spec」「走三档设计流程」时。Do not use for 只写 PRD（走 writing-prd）、只写 spec / plan（superpowers 的 brainstorming / writing-plans）、评审（走 light-review-panel）、代码实现。
---

# designing-testcase-first：先写 testcase 的三档前置设计

## 依赖

无外部依赖：纯文档技能，只靠本目录的判据与模板执行，不调用脚本、不调用仓库命令。跨技能协作只写技能名，不引用对方内部路径。

## 它做什么

把一个**已定稿 PRD** 落成「testcase → spec → plan」的前置设计：先按风险定档，再按档位产出、送审、放行。本文件只留指针，判据与步骤都在下列文件里：

- 三档定义、定级规则、N 值与每档放行判据 → `references/tiers.md`
- 每份产物（testcase / spec / plan）的必备项与合格判据 → `references/tiers.md`
- P0 退回重做、P1/P2 原地补丁、同一文件不建 `-v2` → `references/spec-patch.md`
- spec 骨架（头部含**设计档**与 N、R → testcase 承接表、技术方案、验收判据、check 使用点表、修订记录）→ `assets/spec-template.md`
- 修订记录表 → `assets/revision-log.md`

## 协作面

| 对象 | 关系 |
|---|---|
| `senior-sdet` | 写 testcase 的独立编写者；本技能只派发与核对，不改判据 |
| `brainstorming` / `writing-plans` | 全量档出 spec / plan 时调用；本技能在 spec 上追加技术方案与承接表 |
| `light-review-panel` | spec 与 testcase 作为一件交付物送审；本技能不替代评审 |
| `spec-testcase-gate` | testcase 命名与六条绑定判据（第 6 条为覆盖闭合） |
| `writing-prd` | 上游：PRD 定稿后才进本技能 |

## 边界

| 场景 | 归谁 |
|---|---|
| 起草 / 定稿 PRD | `writing-prd` |
| 定档、testcase 先行、spec 承接、按档放行 | 本技能 |
| 只写 spec / 只写 plan（无 testcase 前置） | `brainstorming` / `writing-plans` |
| 评审 | `light-review-panel` |
| 代码实现 | 不在本技能范围 |

## 验证

- 档位与 N 同时写在 testcase 与 spec 头部，两处一致（全量 3 / 标准 2 / 轻量 1）；
- **门 1 覆盖闭合**（逐条对表）：testcase 里每条 TC 在 spec 的 S 条款表里有行；每行 S 有条款内容、有 TC、有落点；spec 不引用用例里不存在的 TC。差集非空即不合格，核对记录写进送审说明。判据见下节「门 1 判据（五条）」；
- 每档产物齐，放行判据在 `references/tiers.md` 里逐条有核对行；
- 纠偏只改同一份 spec 文件，全文检索 `-v2` 为 0。
- spec 必须有 check 使用点表（三列 + 应有档只读）；本技能只要求表存在，审查不在本技能范围。

### 门 1 判据（五条，逐条对表）

门 1 管三跳：testcase 的每条 TC → spec 的 S 表 → 落点。五条，缺一即不合格：

1. **每条 TC 被 ≥1 行 S 引用**：testcase 的 TC 全集 ⊆ S 表 TC 引用集；
2. **每行 S 的条款列非空**：不得只写编号、不写施工要求；
3. **每行 S 挂 TC 且单行 ≤3 条**：防「一行空话吞掉整组用例」；
4. **每行 S 有 `落点:`**，路径指向本次交付物；设计期允许标「待建」，交付前必须真实存在并去掉「待建」；
5. **不得引用 testcase 里不存在的 TC**：反向差集为空。

写法约束：TC 列**逐条列举**（`TC-001, TC-002`），不写 `～` 区间——区间会让展开依赖心算，无法机械对表；S 编号按升序排列。

分工：本技能给判据与逐行对表；plan 侧的「TC 全集已被 Task 认领、附录 A 第二列即验收命令」由 `check-plan.mjs map` 机械兜底；两者的差额与核对人写进送审说明。

<!-- 只有 R 承接表 = 假覆盖（R 有落点、用例约束没进 spec）；门 1 是唯一机械兜底，别用「我读过用例」替代它。 -->
