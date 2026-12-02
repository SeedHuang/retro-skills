# gate-record：Task 8 六段迁移（Task 0 接线批）

> 实例路径：`docs/devworkflows/2026-12-02-task8-section-migration/gate-record.md`
> plan = `docs/superpowers/plans/2026-12-01-task8-agent-data-migration.md`（Task 0～Task 7）
> 状态：Task 0 已完成；Task 1～7 待执行。

## 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | Task 0：六段接线 + 矩阵 `rendered` / `consumed` 口径 | `node scripts/common/tools/coverage-matrix.mjs` 末行 `coverage-matrix ok（18 席 / 5 条 rule；legacy 段 90 格；加粗行 90；unconsumed 0…）` | 主 agent | 用户 | 待签 |
| ② | 产物不变：19 份哈希前后全等 | `tmp/hashes/task0-before.json` 与 `tmp/hashes/task0-after.json` 逐条比对 `same: true files: 19`；`npm run agents:baseline:check` 首行 `update-baseline: 18 席一致` | 主 agent | 审计 | 待签 |
| ③ | 全量门 | `npm run check` 末行 `check 全部通过`；`node --test scripts/common/tools/coverage-matrix.test.mjs` 末行 `# fail 0` | 主 agent | 审计 | 待签 |

## 1 先红：死树可被记成 tree（接线前的假绿）

做法：在 `senior-sdet`（policy 席，`ban` 段有产出）临时加一棵 `sections.ban` 树，树内容用 `neverItems` 算子；此时 `ban()` 不读树。

| 观察 | 实测 | 判据 |
|---|---|---|
| 结构门 | `check-doc-nodes ok（23 个模型 / … BAD_ARG=0 …）` | 死树在 schema 层完全合法 |
| 矩阵 | `ban 17 1 117 45`（`legacy 17 / tree 1`），汇总 `legacy 段 107 格` | 矩阵把死树记成 `tree` |
| 产物 | 19 份哈希比对 `same: true` | 产物一字未变 |
| 结论 | 「数据写了、产物没变、门全绿」成立 | 这就是 Task 0 要修的假绿 |

复原：删除该临时树后 `git diff --stat data/docgen/models/agents/jsons/senior-sdet/index.json` 无输出。

## 2 接线（代码）

| 文件 | 改动 |
|---|---|
| `src/docgen/models/agents/render/sections.ts` | `duty` / `must` / `conflict` / `permissions` / `ban` / `boundary` 各加 `const tree = M.sections?.<段>; if (tree) …`；`duty` / `must` 返回 `[raw(text.split('\n')), blank()]`，其余返回 `[...text.split('\n'), '']`；`ban` / `boundary` 保留 `policy` 分流在前 |
| `scripts/common/tools/coverage-matrix.mjs` | `statsOfSection` 增 `rendered`；新增 `consumedOf`（Proxy 记录段函数是否读 `M.sections.<段>`）；`totals` 只在 `rendered` 时计 `legacy` / `tree` 与 `unconsumed`；汇总行打印 `unconsumed` |
| `scripts/common/tools/coverage-matrix.test.mjs` | 新增 3 条单测：`rendered` / `totals` 分母 / `consumedOf` 三态 |

## 3 绿测（真实数据）

`node scripts/common/tools/coverage-matrix.mjs` 末行：

```
coverage-matrix ok（18 席 / 5 条 rule；legacy 段 90 格；加粗行 90；unconsumed 0；已写入 …）
```

- `legacy` 108 → 90：差值 18 = `ban` 9 个空段格 + `boundary` 9 个空段格（`rendered=false`，不再计入分母）。
- `unconsumed 0`：已迁段（frontmatter / never / checklist / outputFormat / outputs / escalation）均被判 `consumed=yes`。
- 单测：`node --test scripts/common/tools/coverage-matrix.test.mjs` → `pass 3 / fail 0`。

## 4 产物不变

`tmp/hashes/task0-before.json` 与 `tmp/hashes/task0-after.json`（19 份，`output/agents/*.md` 18 + `output/rules/*.md` 1）逐条比对：`same: true files: 19`。

## 5 已知事项（未在本批处置）

| # | 事项 | 影响 | 去向 |
|---|---|---|---|
| 1 | 归属表为 5 条 rule 建行，但 `output/rules` 只有 1 份产物 | `attribution.json` 报「23 份产物」，与实测 19 不符 | 后续单独立项 |
| 2 | `agents:baseline:check` 只比 `must/never/predicates/records` 四键 | 检不出其余段漂移，只能作旁证 | 已在 plan 写明，产物证据用哈希 |
