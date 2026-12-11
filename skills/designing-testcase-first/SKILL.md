---
name: designing-testcase-first
description: Use when 需要把一个已定稿 PRD 落成「testcase → spec → plan」的前置设计，或用户说「按测试左移做设计」「先写 testcase 再写 spec」「走三档设计流程」时。PRD 必选、research 可选；两者未定稿时先问用户是否签字定稿，拒签则停。Do not use for 只写 PRD（走 writing-prd）、只写 spec / plan（superpowers 的 brainstorming / writing-plans）、评审（走 light-review-panel）、代码实现。任何要进 plan 的 spec（含存量修订）都走本流程；文件头标「探索稿」的 spike 免绑定、不进 plan。
---

# designing-testcase-first：先写 testcase 的三档前置设计

## 依赖

文档期无外部依赖：判据与模板都在本目录。唯一的核对期外部命令是门 2 的 `npm run check:r-binding -- <spec 相对路径>`（脚本 `scripts/common/checks/check-r-binding.mjs`，判据单源在本目录 `references/prd-point-binding.md`）。拷出本仓单用时，按该判据文件手工对表，并在送审说明留同样的数字行。

## 它做什么

把一个**已定稿 PRD**（research 可选）落成「testcase → spec → plan」的前置设计：先按风险定档，再按档位产出、送审、放行。任何要进 plan 的 spec（含存量修订）都走本流程；文件头标「探索稿」的 spike 免绑定、不进 plan。入口先判 PRD / research 的类型与定稿状态，见下节。本文件只留指针，判据与步骤都在下列文件里：

- 三档定义、定级规则、N 值与每档放行判据 → `references/tiers.md`
- 每份产物（testcase / spec / plan）的必备项与合格判据 → `references/tiers.md`
- P0 退回重做、P1/P2 原地补丁、同一文件不建 `-v2` → `references/spec-patch.md`
- spec 骨架（头部含**设计档**与 N、R → testcase 承接表、技术方案、验收判据、check 使用点表、修订记录）→ `assets/spec-template.md`
- 修订记录表 → `assets/revision-log.md`
- 绑定检查 11 条 → `references/binding-check.md`
- spec 骨架的 S 条款表 → `assets/spec-template.md` §2.1
- 门 2（PRD 需求点 ↔ V 覆盖表 ↔ R 承接表）判据、命令与豁免 → `references/prd-point-binding.md`

## 入口检查（PRD / research）

拿到输入先做三件事，缺一件不动手：

1. **判类型**：先看路径（`docs/prd/<时间戳>-<短名>/index.md` 为 PRD，`docs/research/<时间戳>-<短名>/index.md` 为 research），再看头部状态词，最后看结构（PRD 有 §0 结论摘要，research 有 §1 结论）。三者冲突以路径为准。
2. **PRD 必选**：没给 PRD，停。状态不是「已定稿」，问用户「PRD 未定稿，是否签字定稿？」；用户同意则代签后继续，不同意则停。
3. **research 可选**：没给，只用 PRD 继续。给了但状态不是「已定稿」，问同样的签字问题；用户同意则代签后继续，不同意则停，并说明「你要求参照 research，但它未定稿，无法继续」。

**代签只改两处**：把状态改为「已定稿」；在头部加一行 `> **定稿**：<YYYY-MM-DD>（用户确认，designing-testcase-first 代签）`。不改正文与结论。

## 协作面

| 对象 | 关系 |
|---|---|
| `senior-sdet` | 写 testcase 的独立编写者；本技能只派发与核对，不改判据 |
| `brainstorming` / `writing-plans` | 全量档出 spec / plan 时调用；本技能在 spec 上追加技术方案与承接表 |
| `light-review-panel` | spec 与 testcase 作为一件交付物送审；本技能不替代评审 |
| `writing-prd` | 上游：PRD 定稿后才进本技能 |
| `writing-research` | 上游（可选）：research 定稿后可作补充输入 |

## 边界

| 场景 | 归谁 |
|---|---|
| 起草 / 定稿 PRD | `writing-prd` |
| 起草 research | `writing-research` |
| 判定 PRD / research 类型与代签定稿 | 本技能（只改状态与定稿行，不改正文） |
| 定档、testcase 先行、spec 承接、按档放行 | 本技能 |
| 只写 spec / 只写 plan（无 testcase 前置） | `brainstorming` / `writing-plans` |
| 评审 | `light-review-panel` |
| 代码实现 | 不在本技能范围 |

## 验证

- 入口：PRD 为已定稿；给了 research 也必须是已定稿；代签行在位（`> **定稿**：...`）。
- 档位与 N 同时写在 testcase 与 spec 头部，两处一致（全量 3 / 标准 2 / 轻量 1）；
- **门 1 覆盖闭合**（逐条对表）：判据见 `references/tiers.md` 门 1 段，核对记录写进送审说明；
- **门 2 需求点闭合**（机判）：`npm run check:r-binding -- <spec 相对路径>` → 首行 `r-binding ok（points n / R m / TC k / missing 0 / dangling 0）`、exit 0；该行抄进送审说明。判据、输出契约与历史豁免见 `references/prd-point-binding.md`（节点：门 2 / 送审前）；
- 每档产物齐，放行判据在 `references/tiers.md` 里逐条有核对行；
- **交付签名**：交付放行以 `npm run check` 为准，末行 `check 全部通过`（交付节点；出处：MAP3（§3 映射表）；全量理由：本批改了门禁自身 `scripts/check-all.mjs`）。签名核验是自查动作，不替代上一条：testcase / spec / plan 三份各自文内含 1 行 `> **交付签名**：<件种>｜<申报人>｜正文基线 <commit 短 sha>｜证据 <命令> 末行 <末行原文>`，跑 `npm run check:signature` 核；交付批次的 delivery-audit 须写 `> spec = ` / `> plan = ` 登记行，纯调研批次写 `> 签名：不适用（<理由>）`；
- 纠偏只改同一份 spec 文件，全文检索 `-v2` 为 0。
- spec 必须有 check 使用点表（三列 + 应有档只读）；本技能只要求表存在，审查不在本技能范围。

### 门 1 判据

门 1 的判据与核对口径只在 `references/tiers.md` 定义一次；本节不再复写。门 1 过 = `references/tiers.md` 门 1 段全条成立（四方向差集全空 + 单行 ≤3 条），核对记录写进送审说明。

写法约束：TC 列**逐条列举**（`TC-001, TC-002`），不写 `～` 区间——区间会让展开依赖心算，无法机械对表；S 编号按升序排列。

分工：本技能给判据与逐行对表；门 2 由 `check-r-binding` 机判；plan 侧的「TC 全集已被 Task 认领、附录 A 第二列即验收命令」由人工对表兜底（原机械脚本已随 `dev-workflow` 归档）；两者的差额与核对人写进送审说明。

### 门 2 判据

门 2 的判据、四张表的固定表头与输出契约只在 `references/prd-point-binding.md` 定义一次；本节不再复写。门 2 过 = 该文件 §3 判据全空且脚本 exit 0。

<!-- 只有 R 承接表 = 假覆盖（R 有落点、用例约束没进 spec）；门 1 是唯一机械兜底，别用「我读过用例」替代它。 -->
