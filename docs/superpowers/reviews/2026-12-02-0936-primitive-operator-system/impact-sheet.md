# 基础算子体系 / V-8 改判影响清单（impact-sheet，当次）

> 归属：本批（`docs/devworkflows/20261202093627-primitive-operator-system/`，Task 0～7 + X4 七批）的 R8 回扫记账。
> 生命期：评估期留 `.session/reviews/`；收口（出口签字表签完，见台账 §19）后随目录迁 `docs/superpowers/reviews/`——本文件即迁移后的归档位置。
> 判红口径：`node scripts/dev-workflow/checks/scope-sweep.mjs --check`（R8 的真判据命令）。

## 一、本批判据级改判范围

1. 卡面验收口径：从「字节不变」改为「语义不变」，出处 `docs/prd/20261202093627-logic-vs-noun/index.md:86`（该行含 `语义不变`）与同文件 §5（:174）。
2. 算子体系新增十二门：`node scripts/common/checks/check-operator-system.mjs` 末行 `gates 12/12`。
3. 台账新增「体系必填项」五项校验：`node scripts/dev-workflow/checks/check-gate-record.mjs` 首行 `tasks 14 rows 87 bad 0`。

## 二、口径逐条处置（27 个）

| 口径 | 含义 | 命中数（现算） | 处置 | 说明 |
|---|---|---|---|---|
| I1 | 卡面验收口径（字节 / 逐字节） | 13 | 已改 | 本批把验收口径定为「语义不变」，由本批 PRD 承载；`docs/prd/20261024073606-dev-workflow-mainline/index.md:52` 的旧留痕保留为历史 |
| I2 | 卡面成员计数（21 / 23 项） | 13 | 不改 | 本批未动卡面成员计数 |
| I3 | 路径清单项数（`expanded[` / 第 12 位） | 20 | 不改 | 路径清单未增删 |
| I4 | 档位表 `TIERS` / 四档 | 66 | 不改 | 3 处命中指向现行 `TIERS` 单一来源（`patternRegistry.ts:2`、`:4`、`:46`），属合法现状引用 |
| I5 | 下载类命令 | 14 | 不改 | 本批未动下载类命令 |
| I6 | `escalationWriter` / `clause` 承载 | 32 | 不改 | 本批出句改造未改该承载语义 |
| I7 | `not-allowed` / `TemplateReadFailed` | 28 | 不改 | 本批未动该两支 |
| I9 | `__default__` / `SEAT_NAMES` | 74 | 不改 | 席位集合未变（18 席） |
| I10 | 围栏行不可作证据 | 0 | 不改 | 本批未触及；仍在 scope 登记 |
| I11 | `node --test *.test.mjs` | 4 | 不改 | 测试命令形态未变 |
| I12 | `check-plan.mjs coverage --plan` | 2 | 不改 | 命中即现行命令（`skills/dev-workflow/references/stage-2b-plan-gate.md:19`、测试夹具 `dev-workflow-checks.ts:130`） |
| I13 | `preScript` | 2 | 不改 | 命中为 R9② 判据沿革说明（`dev-workflow-checks.ts:136`、`:143`） |
| I14 | 按 `### TC-` 落盘 | 0 | 不改 | 本批未触及 |
| I15 | 12 键逐键删除 | 7 | 不改 | 均落在 2026-10 的历史计划 / 测试件 |
| I16 | 共享判据 id | 7 | 不改 | 同上 |
| I17 | 缺 README 必 gate exit 1 | 1 | 不改 | 历史测试件 |
| I18 | 表头 + 7 段 = 8 行 | 2 | 不改 | 历史测试件 |
| I19 | `git diff --quiet HEAD` | 6 | 不改 | 历史计划 / 测试件 |
| I20 | 卡内「必答/必问」列表格 | 0 | 不改 | 本批未触及 |
| I21 | 全仓扫 `tools/` | 2 | 不改 | 命中为 `2026-11-01-s2-card-rewrite-design.md:76`、`:117` 记录的当时收窄决定，属该 spec 历史记录 |
| I28 | `readCounterFiles` / `counterProbes` | 0 | 不改 | 本批未触及 |
| I30 | findings 为空时的正文 | 0 | 不改 | 本批未触及 |
| I31 | 12 键齐 / 恰等 12 键 | 0 | 不改 | 本批未触及 |
| I32 | 整值与插值混用 | 1 | 不改 | 历史 spec |
| I33 | V10（`kind` 四值） | 0 | 不改 | 本批未触及 |
| I34 | 只判两词面 | 0 | 不改 | 本批未触及 |
| I35 | 槽集 12 个 | 2 | 不改 | 历史 spec（`2026-11-04-s6-b-boundary-convergence-design.md:162`、`:165`） |

## 三、命中文件逐条处置（14 个 / 296 行）

| 文件 | 行数 | 命中口径 | 处置 |
|---|---|---|---|
| `docs/prd/20261024073606-dev-workflow-mainline/index.md` | 2 | I1 | 不改（2026-10-24 的历史留痕，本批新口径另由本批 PRD 承载） |
| `docs/superpowers/specs/2026-10-25-docgen-policy-single-source-design.md` | 22 | I1、I2、I4、I5、I6、I7、I9 | 不改（历史记录） |
| `docs/superpowers/specs/2026-10-25-docgen-policy-single-source-design-testcase.md` | 233 | I1、I2、I3、I4、I5、I6、I7、I9 | 不改（历史记录） |
| `docs/superpowers/specs/2026-10-29-agent-card-s4-render-design-testcase.md` | 16 | I15、I16、I17、I18、I19 | 不改（历史记录） |
| `docs/superpowers/specs/2026-11-01-s2-card-rewrite-design.md` | 2 | I21 | 不改（历史记录） |
| `docs/superpowers/specs/2026-11-03-s-a-data-layer-design.md` | 1 | I32 | 不改（历史记录） |
| `docs/superpowers/specs/2026-11-04-s6-b-boundary-convergence-design.md` | 2 | I35 | 不改（历史记录） |
| `docs/superpowers/plans/2026-10-27-s2-observation-check.md` | 3 | I11 | 不改（历史记录） |
| `docs/superpowers/plans/2026-10-30-agent-card-s4-render.md` | 6 | I15、I16、I19 | 不改（历史记录） |
| `docs/handoffs/2026-10-27-s3-gate-wiring.md` | 1 | I11 | 不改（历史记录） |
| `docs/handoffs/2026-10-31-agent-card-s4-quality.md` | 1 | I15 | 不改（历史记录） |
| `skills/dev-workflow/references/stage-2b-plan-gate.md` | 1 | I12 | 不改（活文件，命中为现行命令） |
| `src/docgen/builders/agents/components/patternRegistry.ts` | 3 | I4 | 不改（活文件，命中为现行 `TIERS` 引用） |
| `src/docgen/builders/agents/test/support/dev-workflow-checks.ts` | 3 | I12、I13 | 不改（活文件，命中为现行命令与判据沿革注释） |

## 四、本批产物改动面

- 逐批记录：`docs/devworkflows/20261202093627-primitive-operator-system/gate-record.md`（§1–§18）。
- 产物变化批次：Task 0（9 席边界段）、X4 批 1（3 句职责）、批 7（2 处）；其余批次产物零变化。
- 逐句「原句 → 新句 → 逻辑 → 承载」映射：`data/docgen/registry/semantic-map.json`。

## 五、需要处置上游签字件的项

无。本批未推翻任何已签 PRD / spec 的判据句：唯一改向的口径（字节 → 语义）由本批 PRD 自身承载，旧 PRD 保留原文。

## 六、复算命令

```powershell
node scripts/dev-workflow/checks/scope-sweep.mjs --check   # 期望：sweep ok（命中未超基线、清单齐、scope 齐）
node scripts/dev-workflow/checks/scope-sweep.mjs --json    # 逐条命中（id / file / line / kind / words）
```
