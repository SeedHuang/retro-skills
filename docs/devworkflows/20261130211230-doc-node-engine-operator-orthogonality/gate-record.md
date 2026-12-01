# gate-record：文档节点引擎与算子正交

> 实例路径：`docs/devworkflows/20261130211230-doc-node-engine-operator-orthogonality/gate-record.md`；格式源 `skills/dev-workflow/references/gate-record-template.md`（六列口径与上限以 `scripts/dev-workflow/checks/check-gate-record.mjs` 为准）。
> spec = `docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design.md`；testcase = `docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design-testcase.md`；plan = `docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md`。
> 状态：执行轮开工，① 已建，②～⑤ 随任务收口补行；本表不预填结论。

## 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | 范围：文档节点引擎与算子正交（P1a 补语义 → P1b 正交 → P2 引擎旁路 → P3 双席试点 → P4 按段迁移）；动 `data/docgen/models/agents/jsons/`、`data/docgen/models/rules/jsons/`、`src/docgen/models/shared/`、`src/docgen/registry/`、`scripts/common/checks/`；不动 Markdown 序列化层与既有错误码语义；M0 已于 2026-12-01 签字 | `npm run check` 末行 `check 全部通过`；`node src/docgen/builders/cli.ts generate --kind agent --check` 实测 147 ms | 主 agent | 用户 | 待签 —— 范围与总门已核，待用户确认 |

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

| 类 | 注入点（文件 + 键） | 注入前（红） | 修复后（绿） |
|---|---|---|---|
| 未登记布局 | 待填 | 待填 | 待填 |

### 2.2 基线变更说明

| 批次 | 模型 id | 重签理由 | 复验命令 |
|---|---|---|---|
| 待填 | 待填 | 待填 | 待填 |

## 3 回滚演练

| 场景 | 命令 | 结果 |
|---|---|---|
| 批次回滚 | `git revert --no-edit <sha>` | 待填 |
| 产物回收 | `npm run agents:generate` | 待填 |
