# 三档风险分档（designing-testcase-first）

> 判据来源：PRD §3.3（`docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md` 的定级表、每档产物与放行判据、每份产物判据）。
> 适用范围：`d:\Seed\retro-skills` 的任务；跨仓任务按同一张表换成本仓可指认的对应物。

## 1 定级表（命中任一即升级）

| 档 | 本仓具体触发（命中任一即升级） | 默认 N |
|---|---|---|
| 全量 | ① 同时动到 `src/docgen`、`scripts`、`skills`、`data/docgen/models` 里的多个位置；② 改 `schema.ts`、`cli-inventory.json`、`skilldependencies/manifest.json`、`doc-placement.json` 这类公共契约；③ 改 `data/docgen/models/**` 或需要迁移 `docs/**` / `output/**`；④ 改 agent 权限 / 安全 / 并发；⑤ 用户显式要求 | 3 |
| 标准 | 单模块、有可测行为、不动公共契约与数据模型（**默认档**） | 2 |
| 轻量 | 单文件 / 单文档 / 单技能正文；无接口、无数据、无测试变更 | 1 |

## 2 定级规则

1. **默认档 = 标准**：没命中全量触发、也不满足轻量条件时，落在标准。
2. **只能升级、不能降级**：中途发现隐藏复杂度只能升级；降级请求一律拒绝，拒绝记录写进该次评审账（`.session/reviews/<那次>/`）。
3. **拿不准按上一档**：标准与全量之间拿不准 → 全量；轻量与标准之间拿不准 → 标准。
4. **定级落两处**：档位与 N 写进 testcase 与 spec 的头部，两处必须一致；不得出现「全量 + N=2」这类错配。

## 3 每档产物与放行判据

| 档 | 产物 | 放行判据 |
|---|---|---|
| 全量 | testcase（SDET）+ spec（brainstorming + 本技能追加）+ plan（writing-plans）+ delivery-audit | 门 1 覆盖闭合无差集；门 2 需求点闭合 `missing 0 / dangling 0`；testcase P0/P1=0；spec P0/P1=0；plan 审计 P0/P1=0；三份签名齐且基线可核才放行（delivery-audit 为过程记录） |
| 标准 | testcase + 最小 spec（本技能写）+ plan + 审计 1 轮 | 同上口径（含门 2），N=2；三份签名齐且基线可核才放行 |
| 轻量 | testcase + 最小 spec + plan（或内联） | 门 1 通过；门 2 `missing 0 / dangling 0`；无 P0 即可放行；P1 必须逐条记录 |

**门 1（覆盖闭合，三档共用，逐条对表）**：testcase 每条 TC 在 spec 的 S 条款表里有行；每行 S 有条款内容、有 TC、有 `落点:`；spec 不引用用例里不存在的 TC。四个方向对完，差集非空即红；每行 S 挂 TC 且单行 ≤3 条。核对记录（对表结果 + 谁核）写进送审说明。设计期允许落点标「待建」，交付前必须去掉并把件建出来。

**门 2（需求点闭合，三档共用，机判）**：PRD §5.2 的 V 全集与 testcase 的 V 覆盖表（首列 `V` + `折成的 R` 列）双向差集为空；V 表每行的 R 在 testcase R 表里；testcase R 集与 spec §2 R 承接表 R 集双向相等；spec 每行有 TC、TC 在 testcase 可查、技术落点非空。判据、命令与历史豁免口径见 `references/prd-point-binding.md`；过时留痕 `r-binding ok（points n / R m / TC k / missing 0 / dangling 0）`。

**plan 认领闭合（三档共用）**：testcase 的 TC 全集 − plan 附录 A 认领集 = ∅（差集为空）。plan 附录 A 的表头第二列须字面等于 `验收命令`，缺列即红；机械判据已随 `dev-workflow` 于 2026-12-08 归档到仓外，本档改为人工对表：逐条 TC 在附录 A 找到认领行，差集与缺列两处都由对表人签字。

<!-- 只有 R 承接表 = 假覆盖：R 有落点，但用例里的具体约束没进 spec。S 表是防这件事的唯一凭据。 -->

## 4 每份产物的必备项与合格判据

| 产物 | 必备 | 合格判据 |
|---|---|---|
| testcase | 五要素（覆盖 / 前置 / 步骤 / 预期 / 判据）、R 编号、R 表、**V 覆盖表（V → 折成的 R）**、编写者 / 独立性声明 | 五要素齐全；负例 + 边界 ≥ 正例；R 表每行带 PRD 依据锚；**V 覆盖表覆盖 PRD §5.2 全部 V（门 2 过）** |
| spec | R → testcase 承接表、**S 条款表（S 编号 / 条款 / TC / 落点）**、技术方案节、验收判据、**check 使用点表（命令 / 节点 / 出处）**、修订记录 | 每条 R 有落点；**每条 TC 被 ≥1 行 S 引用、每行 S 有条款与 TC 与落点（门 1 过）**；**R 集与 testcase R 表双向一致、每行 TC 可查（门 2 过）**；技术方案含接口 / 数据 / 失败面；验收可观察；check 使用点表三列齐 + 应有档只读；修订有记录 |
| plan | superpowers 头部（Goal / Architecture / Tech Stack / Spec / Global Constraints）、`current.json` 条目、gate-record、**附录 A 两列：首列 `TC` 与第二列 `验收命令`（第三列写实现 / 执行 Task）** | 每 Task 可独立验收；计划门通过；gate-record 六列齐；**TC 全集 − plan 认领 = ∅**（人工对表报 `missing 0 dangling 0`） |

## 5 定级判例（五个全量样态 + 两个下档）

| 样态 | 命中 | 档 | N |
|---|---|---|---|
| 同时改 `src/docgen`、`scripts`、`skills`、`data/docgen/models` 多个位置 | 全量 ① | 全量 | 3 |
| 改 `schema.ts` / `cli-inventory.json` / `skilldependencies/manifest.json` / `doc-placement.json` | 全量 ② | 全量 | 3 |
| 改 `data/docgen/models/**`，或迁移 `docs/**` / `output/**` | 全量 ③ | 全量 | 3 |
| 改 agent 权限 / 安全 / 并发 | 全量 ④ | 全量 | 3 |
| 用户显式要求走全量 | 全量 ⑤ | 全量 | 3 |
| 单模块、有可测行为、不动公共契约与数据模型 | 默认 | 标准 | 2 |
| 单文件 / 单文档 / 单技能正文；无接口、无数据、无测试变更 | 轻量行 | 轻量 | 1 |

## 6 常见错配

- 把「只改一个技能正文」定成全量：多花两轮评审，不是错，但 N 与档位要对上；要降档只能重新定级，不能中途降。
- 把「改 `skilldependencies/manifest.json`」当标准：命中全量 ②，按全量。
- 只在 spec 头部写档位、testcase 头部漏写：放行前按「定级落两处」打回。
- testcase 只写 R 表、不写 V 覆盖表：门 2 报 `NO_V_TABLE`，按 `references/prd-point-binding.md` 补表后再送审。
