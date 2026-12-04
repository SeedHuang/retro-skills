# 未使用导出候选复核（B2）

> **状态**：定稿（本批基线登记）
> **创建**：2026-12-04
> **适用范围**：`d:\Seed\retro-skills` 仓库的 `src/**/*.ts`（不含 `.d.ts`），基线时点 = `B0` 留档 HEAD 之后的 `B1` 提交。
> **回答目标**：回答「扫描器给出的每个候选，本批是删、留还是需确认，依据是什么」。
> **取数命令**：`node scripts/common/checks/check-unused-exports.mjs`（产物 `tmp/unused-exports.json`）；候选清单只来自该命令的 `candidates`，未手工增删。
> **复核方法**：对每条候选，检索全仓 `src/`、`scripts/` 与 `data/` 中的同名词并核对 import 语句；只有「无任何文件 import 该模块的该符号」才判 `delete`。

## 1 计数

| 判定 | 条数 | 处置 |
|---|---|---|
| `delete` | 47 | 去掉该声明的 `export` 关键字（保留本地使用），按 Task 8 分批提交 |
| `keep` | 4 | 显式再导出垫片，本批不动 |
| `confirm` | 1 | 本批不删，登记待作者确认 |
| 合计 | 52 | 与 `candidates` 数一致 |

复核后扫描器输出：`candidates=0 kept=4 registered=48 stale=0`。

## 2 逐条判定

| # | 文件 | 符号 | 判定 | 依据 |
|---|---|---|---|---|
| 1 | `src/docgen/builders/agents/check-trigger-kind.ts` | `BadEntry` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 2 | `src/docgen/builders/agents/check-trigger-kind.ts` | `checkTriggerKind` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 3 | `src/docgen/builders/agents/check-trigger-kind.ts` | `CodedError` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 4 | `src/docgen/builders/agents/check-trigger-kind.ts` | `DescriptionRead` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 5 | `src/docgen/builders/agents/check-trigger-kind.ts` | `KIND_ORDER` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 6 | `src/docgen/builders/agents/check-trigger-kind.ts` | `ModelView` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 7 | `src/docgen/builders/agents/check-trigger-kind.ts` | `TriggerRead` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 8 | `src/docgen/builders/agents/check-trigger-kind.ts` | `TriggerResult` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 9 | `src/docgen/builders/agents/check-trigger-kind.ts` | `TriggerRow` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 10 | `src/docgen/builders/agents/check-tristate-header.ts` | `BadEntry` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 11 | `src/docgen/builders/agents/check-tristate-header.ts` | `checkTristateHeader` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 12 | `src/docgen/builders/agents/check-tristate-header.ts` | `CodedError` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 13 | `src/docgen/builders/agents/check-tristate-header.ts` | `TristateResult` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 14 | `src/docgen/builders/agents/check-tristate-header.ts` | `VerdictView` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 15 | `src/docgen/builders/agents/components/compare.ts` | `assertInside` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 16 | `src/docgen/builders/agents/components/compare.ts` | `withReadProbe` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 17 | `src/docgen/builders/agents/components/patternRegistry.ts` | `boundaryBySeat` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 18 | `src/docgen/builders/agents/components/patternRegistry.ts` | `patternRegistry` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 19 | `src/docgen/builders/agents/components/patternRegistry.ts` | `tierBySeat` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 20 | `src/docgen/builders/agents/components/patternRegistry.ts` | `tierOf` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 21 | `src/docgen/builders/agents/components/renderBoundary.ts` | `renderRaw` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 22 | `src/docgen/builders/agents/components/renderBoundary.ts` | `TEMPLATE_ALLOWED_LITERALS` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 23 | `src/docgen/builders/agents/components/renderedAssets.ts` | `writeRenderedRule` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 24 | `src/docgen/builders/cli.ts` | `assertAgentName` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 25 | `src/docgen/builders/cli.ts` | `cmdBaselineCheck` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 26 | `src/docgen/builders/cli.ts` | `cmdBaselineWrite` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 27 | `src/docgen/builders/cli.ts` | `cmdDiff` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 28 | `src/docgen/builders/cli.ts` | `cmdDump` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 29 | `src/docgen/builders/cli.ts` | `cmdPolicy` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 30 | `src/docgen/builders/cli.ts` | `cmdRuleBaseline` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 31 | `src/docgen/builders/cli.ts` | `diffLines` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 32 | `src/docgen/builders/cli.ts` | `formatDiff` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 33 | `src/docgen/builders/cli.ts` | `gateChecks` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 34 | `src/docgen/builders/cli.ts` | `renderByName` | `keep` | 再导出垫片：本文件 `export { … }` 行声明对外契约，非死代码 |
| 35 | `src/docgen/builders/cli.ts` | `sha256Hex` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 36 | `src/docgen/infra/gate.ts` | `inventory` | `keep` | 再导出垫片：本文件 `export { … }` 行声明对外契约，非死代码 |
| 37 | `src/docgen/models/agents/verify-models.ts` | `expandOwn` | `keep` | 再导出垫片：本文件 `export { … }` 行声明对外契约，非死代码 |
| 38 | `src/docgen/models/agents/verify-models.ts` | `shared` | `keep` | 再导出垫片：本文件 `export { … }` 行声明对外契约，非死代码 |
| 39 | `src/docgen/models/rules/types/index.ts` | `Finding` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 40 | `src/docgen/models/rules/types/index.ts` | `ModelView` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 41 | `src/docgen/models/shared/args.ts` | `ArgSpec` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 42 | `src/docgen/models/shared/args.ts` | `ArgType` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 43 | `src/docgen/models/shared/args.ts` | `RefNamespace` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 44 | `src/docgen/models/shared/clause.ts` | `ClauseNodeBase` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 45 | `src/docgen/models/shared/clause.ts` | `ClauseRenderOptions` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 46 | `src/docgen/models/shared/clause.ts` | `ClauseSubject` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 47 | `src/docgen/models/shared/clause.ts` | `ConnectorId` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 48 | `src/docgen/models/shared/clause.ts` | `CONNECTORS` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 49 | `src/docgen/models/shared/clause.ts` | `Node` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 50 | `src/docgen/registry/families/model.ts` | `ModelEntry` | `delete` | 全仓无 import 引用；仅本文件内部使用 |
| 51 | `src/observation-check/checks.ts` | `VERDICTS` | `confirm` | 零导入但语义像对外词表，交作者确认 |
| 52 | `src/observation-check/gate-scan.ts` | `ATTACHMENT_RE` | `delete` | 全仓无 import 引用；仅本文件内部使用 |

## 3 `confirm` 与 `keep` 的专项说明

- `confirm` 1 条：`src/observation-check/checks.ts:VERDICTS`。它零导入，但名字与位置像「证据判定取值表」，是否公开由作者定；本批不删，登记为 `registered`，因此不会再出现在 `candidates` 里。
- `keep` 4 条均为「再导出垫片」：`src/docgen/builders/cli.ts:renderByName`（该文件 75–76 行注释写明对外仍从 cli 取渲染器）、`src/docgen/infra/gate.ts:inventory`（第 66 行 `export { inventory }`）、`src/docgen/models/agents/verify-models.ts:expandOwn`（第 6 行与 `expand`/`anyError` 同组再导出）、同文件 `shared`（第 52 行）。它们在全仓确实零 `import`，但删掉会破坏对外形状。

## 4 已知偏差与留观

- `skills/` 引用口径：`skills/` 的 Markdown 里写到的 `src/*.ts` 不计入引用索引（整文件 wild 会永久藏住真死导出），这是 `check-unused-exports.mjs` 文件头写明的误报面；本批只登记、不改扫描器。
- 空 baseline 对照：把 baseline 置 `[]` 后重跑得 `candidates=52`，与登记后 `candidates=0` 相比，证明降噪确实生效。
- PowerShell 5 的 `Set-Content` 会写 BOM，导致 `JSON.parse` 失败（exit 2）；对照实验改用 `[IO.File]::WriteAllText` 复跑。属环境行为，不改扫描器语义。

## 5 补充复核（代码审查修复 .mjs 引用口径后新暴露）

审查修复把 `.mjs` 的 import 从「整文件 wild」改为「按命名绑定」后，此前被整文件标记藏住的 59 个符号进入候选。逐条核对结果：

| 判定 | 条数 |
|---|---|
| `delete` | 58 |
| `keep` | 1 |
| `confirm` | 0 |

核对方法：对每条在 `src/`、`scripts/`、`data/` 全文检索同名词并回读该文件 import 语句；文本命中均为同名异声明（例：`schema.ts:RuleModel` 与 `types/index.ts:RuleModel` 是两个不同声明），实际零 `import`。

| # | 文件 | 符号 | 判定 |
|---|---|---|---|
| 1 | `src/docgen/builders/agents/components/baseline.ts` | `cardPathOfSeat` | `delete` |
| 2 | `src/docgen/builders/agents/ledger.ts` | `ROOT` | `delete` |
| 3 | `src/docgen/builders/agents/policy/facts.ts` | `POLICY_FACT_KEYS` | `delete` |
| 4 | `src/docgen/infra/render.ts` | `SectionReturn` | `delete` |
| 5 | `src/docgen/models/agents/source.ts` | `SEAT_ORDER` | `delete` |
| 6 | `src/docgen/models/agents/verify/checks.ts` | `ReportView` | `delete` |
| 7 | `src/docgen/models/agents/verify/expand.ts` | `SharedEntry` | `delete` |
| 8 | `src/docgen/models/agents/verify/writes.ts` | `WritesDetail` | `delete` |
| 9 | `src/docgen/models/agents/verify/writes.ts` | `WritesView` | `delete` |
| 10 | `src/docgen/models/rules/types/schema.ts` | `ALLOWED_KEYS` | `delete` |
| 11 | `src/docgen/models/rules/types/schema.ts` | `CRITERION_TYPES` | `delete` |
| 12 | `src/docgen/models/rules/types/schema.ts` | `DEFINITION_MAX_CHARS` | `delete` |
| 13 | `src/docgen/models/rules/types/schema.ts` | `EvalCtx` | `delete` |
| 14 | `src/docgen/models/rules/types/schema.ts` | `GLOSS_KEYS_BY_KIND` | `delete` |
| 15 | `src/docgen/models/rules/types/schema.ts` | `GLOSS_KINDS` | `delete` |
| 16 | `src/docgen/models/rules/types/schema.ts` | `LOGIC_LABELS` | `delete` |
| 17 | `src/docgen/models/rules/types/schema.ts` | `PREDICATE` | `delete` |
| 18 | `src/docgen/models/rules/types/schema.ts` | `PROBE_TEXT` | `delete` |
| 19 | `src/docgen/models/rules/types/schema.ts` | `RuleModel` | `delete` |
| 20 | `src/docgen/models/rules/types/schema.ts` | `validate` | `delete` |
| 21 | `src/docgen/models/rules/verify/question-check.ts` | `REQUIRED_FIELDS` | `delete` |
| 22 | `src/docgen/models/shared/definitions.ts` | `DEFINITION_SCOPES` | `delete` |
| 23 | `src/docgen/models/shared/definitions.ts` | `Definition` | `delete` |
| 24 | `src/docgen/models/shared/layouts.ts` | `LayoutId` | `delete` |
| 25 | `src/docgen/models/shared/layouts.ts` | `OpNode` | `delete` |
| 26 | `src/docgen/models/shared/operator-cases.ts` | `OpCase` | `delete` |
| 27 | `src/docgen/models/shared/operators.ts` | `Accepts` | `delete` |
| 28 | `src/docgen/models/shared/operators.ts` | `AgentJudge` | `delete` |
| 29 | `src/docgen/models/shared/operators.ts` | `AgentOpId` | `delete` |
| 30 | `src/docgen/models/shared/operators.ts` | `AgentOpSpec` | `delete` |
| 31 | `src/docgen/models/shared/operators.ts` | `ComposeKind` | `delete` |
| 32 | `src/docgen/models/shared/operators.ts` | `JudgeInput` | `delete` |
| 33 | `src/docgen/models/shared/operators.ts` | `Kid` | `delete` |
| 34 | `src/docgen/models/shared/operators.ts` | `ObservableValue` | `delete` |
| 35 | `src/docgen/models/shared/operators.ts` | `OpContext` | `delete` |
| 36 | `src/docgen/models/shared/operators.ts` | `OpDomain` | `delete` |
| 37 | `src/docgen/models/shared/operators.ts` | `OpEquivalence` | `delete` |
| 38 | `src/docgen/models/shared/operators.ts` | `OpFamily` | `delete` |
| 39 | `src/docgen/models/shared/operators.ts` | `OpGroup` | `delete` |
| 40 | `src/docgen/models/shared/operators.ts` | `OpKind` | `delete` |
| 41 | `src/docgen/models/shared/operators.ts` | `OpSystemMeta` | `delete` |
| 42 | `src/docgen/models/shared/operators.ts` | `PilotCtx` | `delete` |
| 43 | `src/docgen/models/shared/operators.ts` | `PrimitiveType` | `delete` |
| 44 | `src/docgen/models/shared/operators.ts` | `RuleJudge` | `delete` |
| 45 | `src/docgen/models/shared/operators.ts` | `RuleOpId` | `delete` |
| 46 | `src/docgen/models/shared/operators.ts` | `Scalar` | `delete` |
| 47 | `src/docgen/models/shared/operators.ts` | `ScalarList` | `delete` |
| 48 | `src/docgen/models/shared/operators.ts` | `TextReason` | `delete` |
| 49 | `src/docgen/models/shared/operators.ts` | `matchesForm` | `delete` |
| 50 | `src/docgen/models/shared/walk.ts` | `VisitResult` | `delete` |
| 51 | `src/docgen/models/shared/walk.ts` | `WalkPart` | `delete` |
| 52 | `src/docgen/registry/manifest.ts` | `FAMILIES` | `delete` |
| 53 | `src/docgen/registry/manifest.ts` | `Family` | `delete` |
| 54 | `src/docgen/registry/manifest.ts` | `FamilyEntry` | `delete` |
| 55 | `src/docgen/registry/manifest.ts` | `OperatorEntry` | `keep` |
| 56 | `src/docgen/registry/manifest.ts` | `RegistryIndex` | `delete` |
| 57 | `src/docgen/registry/model-check.ts` | `COND_NODE_KEYS` | `delete` |
| 58 | `src/execution-matrix/check-agent.ts` | `checkStruct` | `delete` |
| 59 | `src/execution-matrix/check-agent.ts` | `tableBlocks` | `delete` |

`keep` 唯一一条：`src/docgen/registry/manifest.ts:OperatorEntry`（第 44 行 `export type { OperatorEntry }`，把 `families/operator` 的类型纳入 registry 对外形状）。
