# gate-record：引用键统一（ref 迁移）

> 实例路径：`docs/devworkflows/20261201160000-ref-key-unification/gate-record.md`；格式源 `skills/dev-workflow/references/gate-record-template.md`。
> 上游：plan `docs/superpowers/plans/2026-12-01-operator-composition-arg-contract.md` 的 Task 8（原文「另立 plan」，本记录即该批的入口与出口账）。
> spec = `docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design.md`；PRD = `docs/prd/20261201101500-operator-composition-arg-contract/index.md`。
> 范围：只做「引用只有一种形状」这一条（PRD §3.2 硬约束 1）；不含 L3 清零、不含缺口算子新增。

## 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | 范围：`ofRef` + `field` 合并为 `of: 'record.<id>[.<field>]'`；`within` 改 ref；`path` / `line` / `quote` / `by` / `withinField` / `left` / `right` / `carries` 保持 string；不动布局 `fields`、不动错误码 | `docs/prd/20261201101500-operator-composition-arg-contract/index.md:305`（「引用只有一种形状……`of` / `by`」）；用户在 2026-12-01 本会话对两条细则作了裁定 | 主 agent | 用户 | 已定（口头裁定，见本会话） |
| ② | 契约：ref 只一种形状，segment 数按命名空间固定（record 2 或 3 段，shared 3 段，其余 2 段） | `src/docgen/models/shared/args.ts:52`（`record` 允许 2 段或 3 段，记录 id 必须在 `ctx.record` 里） | 主 agent | 审计（未签：随 Task 8 一并送审） | 待签 |
| ③ | 实现：18 份 `index.json`、`_shared.json`、`operator-cases.json` 迁到新键；schema 不再声明旧键；无兼容分支 | `node scripts/common/checks/check-doc-nodes.mjs` 首行 `check-doc-nodes ok（23 个模型 / NODE_TEXT_LEAK=0 … UNKNOWN_OPERATOR=0 BAD_ARG=0 …）` | 主 agent | 审计（未签：随 Task 8 一并送审） | 待签 |
| ④ | 产物零字节变化：迁移前后 18 份 `output/agents/*.md` 的 SHA256 逐份相同 | `Get-FileHash output/agents/*.md` 迁移前后两次排序比对 → `SAME 18`；`npm run agents:baseline:check` → `update-baseline: 18 席一致` | 主 agent | sdet（未签：随 Task 8 一并送审） | 待签 |
| ⑤ | 总门：`npm run check` 全绿，L1/L2/L3 计数与迁移前一致 | `npm run check` 末行 `check 全部通过`；`expressiveness ok（report）UNMAPPED_STRUCTURE=90 OPERATOR_UNJUDGED=0 UNATTRIBUTED_SENTENCE=1174 STALE_ATTRIBUTION=42 ATTRIBUTION_MISSING=0` | 主 agent | 用户 | 待验收 |

## 1 基线变更说明（`baseline-note` 的唯一载体）

本批改动 23 份 baseline 中的 18 份（agent 侧全部），原因是 `_baseline.json` 内嵌模型快照（`predicates` / `records.verify` 等），引用键从 `ofRef` + `field` 合并为 `of` 后快照必然变化；diff 只含键名合并，**不含任何文案变化**（产物哈希逐份相同，见上表 ④）。

逐 id 列出（`baseline-note` 按整词匹配本文件）：

detective-observer、evidence-reader、respondent-architect、respondent-dev、reviewer-actuary、reviewer-ai、reviewer-audit、reviewer-backend、reviewer-frontend、reviewer-interaction、reviewer-ops、reviewer-product、reviewer-qa、reviewer-reader、reviewer-security、reviewer-ui、senior-sdet、speaker。

rule 侧 5 份 baseline（`evidence-before-conclusion` 等）未变。

## 2 键映射表（逐算子）

| 算子 | 旧键 | 新键 |
|---|---|---|
| fieldNonEmpty / fieldEmpty / fieldTrue / fieldMissing / refExists / whenEq / whenEmpty | `ofRef` + `field` | `of: 'record.<id>.<field>'` |
| countGte / distinctGte / eachHas / eachCarries / coversAll / allExist / lineExists / lineAbsent / quoteInLine | `ofRef`（+ `field` 若有） | `of: 'record.<id>[.<field>]'` |
| setSubset | `ofRef` + `field` + `within` | `of` 同上；`within: 'record.<id>'`（type `ref`） |
| fieldEnumIn / fieldNotIn | `ofRef` + `field` + 枚举键 `of: string[]` | `of` 同上；枚举键改名 `values: string[]`（`of` 已让位给取值引用） |
| fieldsEq / fieldNeq | `ofRef` + `left` / `right` | `of` 同上；`left` / `right` 仍 string |
| textMatches | `ofRef` + `field` + `pattern` | `of` 同上；`pattern` 仍 string |

## 3 验证记录

| 命令 | 实测 |
|---|---|
| `npm run typecheck` | exit 0（无诊断行） |
| `npm run check` | 末行 `check 全部通过` |
| `npm run agents:baseline:check` | `update-baseline: 18 席一致` |
| `npm run rules:baseline:check` | `rules baseline 一致（5 条）` |
| `npm run index:write` | `index ok（3 个家族 / 85 条）` |
| `npm run attribution:write` | `attribution ok（23 份产物 / 222 句）` |
| 迁移前后产物比对 | `Get-FileHash` × 18 排序后 `Compare-Object` → 无差异（`SAME 18`） |
