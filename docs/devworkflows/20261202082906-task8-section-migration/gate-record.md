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
| ③@Task1 | Task 1：`boundary` 段迁移（9 席） | `node scripts/common/tools/coverage-matrix.mjs` 的 `boundary` 行 `0 9 18 0 0`（legacy 0 / tree 9 / unconsumed 0） | 主 agent | 审计 | 待签 |
| ④@Task1 | 产物不变 + 结构门 | 19 份哈希 `same: true files: 19`；`npm run check` 末行 `check 全部通过` | 主 agent | sdet | 待签 |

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

## 5 算子清单与存放位置（验收用）

> 取数时间：2026-12-02；判据来源 `src/docgen/models/shared/operators.ts` 与 `output/registry/index.json`。

### 5.1 总量

| 维度 | 数量 | 取数 |
|---|---|---|
| 算子总数 | **65** | `node scripts/common/tools/registry-index.mjs --check` 首行 `index ok（3 个家族 / 86 条）`；operator 家族 65 条 |
| 判定类（`kind: 'judge'`） | 42 | `node -e "…OPERATORS…"` → `kind {"judge":42,"text":23}` |
| 文本类（`kind: 'text'`） | 23 | 同上 |
| 族归属 | rule 18 / agent 42 / both 5 | 同上 → `family {"both":5,"rule":18,"agent":42}` |

### 5.2 基础算子（原语）与复合算子

| 类 | 数量 | 说明 |
|---|---|---|
| 基础原语（八类初判） | **37** | 42 个判定算子 − 4 个组合 − 1 个多职责特例；八类为比较 / 区间 / 集合 / 存在 / 计数 / 枚举 / 时序 / 范围 |
| 组合算子 | **4** | `allOf` / `anyOf` / `oneOf` / `not` |
| 待处置（多职责或条件耦合） | **1** | `notForbiddenCommand`（六个参数，PRD P-5 E2 要求拆分） |
| 区间 / 时序 / 通用范围 | **0 / 0 / 0** | 整类缺失，见 PRD P-4 |

> 说明：`primitive` 字段与分组尚未落地（PRD §10 第 7 条），上表「八类初判」是按算子名与语义手工归类；spec 签收后改由 `output/registry/operator-audit.json` 机器统计，手工表作废。

### 5.3 文本类算子的承载物（初判）

| 承载物 | 数量 | 处置 |
|---|---|---|
| 承载逻辑（需重写） | 17 | 输出的是禁令 / 条件 / 过程，进 PRD X4 |
| 名词类（可保留） | 6 | `toolsList` / `outputsItems` / `ruleTitle` / `ruleGlossBlock` / `ruleMetaBlock` / `fieldValue`（需限名词字段） |

### 5.4 本批新增的算子

| 批次 | 新增 | 状态 |
|---|---|---|
| Task 0（接线批） | 0 | 只改段函数与度量，不动算子表 |
| Task 1（`boundary` 迁移） | **1**：`boundaryText` | 按 PRD Q1「删段」裁定**待回滚**；回滚后本批净新增 **0** |

### 5.5 存放位置与查看方式

| 要看什么 | 位置 / 命令 |
|---|---|
| 算子定义（唯一源） | `src/docgen/models/shared/operators.ts`（`RULE_TABLE` + `AGENT_TABLE` + `PILOT_TABLE` + `COMPOSE_TABLE` → 合并为 `OPERATORS`） |
| 索引（可读清单） | `output/registry/index.json` 的 `families.operator.entries`（65 条） |
| 索引重建 / 校验 | `npm run index:write` / `npm run index:check` |
| 结构门（参数与登记） | `node scripts/common/checks/check-doc-nodes.mjs` |
| 冻结夹具（判定算子案例） | `data/docgen/registry/operator-cases.json`；`npm run ops:freeze`（`42 个判定算子`） |
| 审计视图（待建） | `output/registry/operator-audit.json`（PRD §10 第 4 条；spec 落地前不存在） |

## 6 Task 1：`boundary` 段（9 席 / 18 句 / 0 加粗）

### 6.1 §2.5.4 三步判定

| 步 | 判定 | 证据 |
|---|---|---|
| 1 参数覆盖 | 不成立 | `fieldValue` 的 `path` 只认 `pathsOf` 白名单（`seat.*` + 首个触发的键，`src/docgen/infra/render.ts:136-141`），`boundary.text` 不在其中；且 9 席 `kind` 全为 `default`，句子不在模型里，换 args 取不到 |
| 2 组合覆盖 | 不成立 | 现有叶子是取值 / 判定原子（`fieldValue` / `neverItems` / `countGte` 等），无「按 `boundary.kind` 选模型字面量或共享默认句」的陈述能力，四类组合算子只能在已有真值 / 文本上连接 |
| 3 原语缺失 | 成立 → 新增 `boundaryText` | 唯一源保持 policy 侧 `DEFAULT_BOUNDARY`（`src/docgen/builders/agents/components/patternRegistry.ts:24`），不在 9 席数据里复制文本 |

### 6.2 数据与代码

| 文件 | 改动 |
|---|---|
| `data/docgen/models/agents/jsons/reviewer-{backend,frontend,interaction,ops,product,qa,reader,security,ui}/index.json` | 各加 `sections.boundary` = `section`（title `边界`、`gap:'none'`）+ `para` + `boundaryText` |
| `src/docgen/models/shared/operators.ts` | 新增 `boundaryText`（kind `text`、`textReason: 'formatting-only'`）；`PilotCtx` 增 `boundaryText` |
| `src/docgen/models/agents/render/sections.ts` | `boundary` 树分支传 `{ boundaryText: () => body }`，`body` 仍按 `literal` / `default` 取值 |
| `src/docgen/models/shared/test/operators-{registry,orthogonality,demo}.test.ts` | 算子总数 64 → 65 |

### 6.3 验证

| 判据 | 实测 |
|---|---|
| 矩阵 `boundary` 行 | `0 9 18 0 0`（legacy 0 / tree 9 / unconsumed 0） |
| 汇总 | `coverage-matrix ok（… legacy 段 81 格 … unconsumed 0 …）` |
| 产物哈希 | `same: true files: 19`（`tmp/hashes/task0-before.json` vs `tmp/hashes/boundary-after.json`） |
| 基线 | `baseline 19/19`（`sections` 不在 `baseline.fields`，故无重签） |
| 索引 | `index ok（3 个家族 / 86 条；已写入 …）` |
| 夹具冻结 | `ops:freeze ok（42 个判定算子）` |
| 全量门 | `npm run check` 末行 `check 全部通过`；`npm run typecheck` 无输出 |
| 词表 | `_shared.json` 的 `vocab.sectionTitles` 增 `边界`（否则 `section.props.title` 报 `BAD_ARG`） |

## 7 已知事项（未在本批处置）

| # | 事项 | 影响 | 去向 |
|---|---|---|---|
| 1 | 归属表为 5 条 rule 建行，但 `output/rules` 只有 1 份产物 | `attribution.json` 报「23 份产物」，与实测 19 不符 | 后续单独立项 |
| 2 | `agents:baseline:check` 只比 `must/never/predicates/records` 四键 | 检不出其余段漂移，只能作旁证 | 已在 plan 写明，产物证据用哈希 |
