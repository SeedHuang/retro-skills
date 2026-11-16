# 执行计划：rule 四维测试设计

> 日期：2026-11-16；输入：`docs/prd/20261114190000-rule-four-dim-test-design/index.md`（PRD）、`docs/superpowers/specs/2026-11-16-rule-four-dim-test-design-testcase.md`（43 条）、`docs/superpowers/specs/2026-11-16-rule-four-dim-test-design.md`（v5，已过 sdet + 审计）
> 目标：按 spec 的 S1–S8 落地理解力/执行力评测机制；token 与执行性能只落字段。
> 约束：不手改 `agents/**`、`rules/**`；不改 `matrix.md`；P0-29 等 §12-1 完成后再补测。

## 1 完成定义

- `node scripts/rule-questions.mjs check --rule evidence-before-conclusion` 退出码 0。
- `matrix.json` 覆盖率 = 100%（未覆盖叶子数 0）。
- 12 题补齐 `dependsOn`；C06 事实改为 `(Get-ChildItem rules -Filter *.md).Count`，期望 `1`，答案键重签。
- 3 题试点产生 3×3 份 `runs/` 与 `manifest.json`，整体状态按 spec §4.6 计算。
- 每步新增 `.test.mjs` 与实现同批提交；`npm run check` 只余与本计划无关的既有失败。

## 2 步骤

### S1 叶子提取 + 矩阵 + 缺口记录

交付：

- `tools/docgen/models/rules/verify/predicates.mjs`
- `scripts/rule-questions.mjs`（`leaves` / `matrix` 子命令）
- `tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/leaves.json`
- 同目录 `matrix.json`、`matrix-leaves.md`（不覆盖 `matrix.md`）
- `tools/docgen/models/rules/verify/predicates.test.mjs`、`scripts/rule-questions.test.mjs`

动作：

1. 读模型 JSON，按 `when` / 每条 `assert` / `allOf` 子条件（锚三选一、单锚）/ `unless` / 锚三形态 / `manual` 叶子枚举；每个叶子写 `leafId`、`domain`、`path`、`kind`、`manual`。
2. `unresolvedWords` 从 PRD §3.0 表初始化（4 个词，状态未决）。
3. 生成 `matrix.json`，只列叶子，题号先留空（`unassigned`）；S2 补 `dependsOn` 后再跑一次 `matrix` 回填。

验证：

```powershell
node scripts/rule-questions.mjs leaves --rule evidence-before-conclusion
node scripts/rule-questions.mjs matrix --rule evidence-before-conclusion
node --test tools/docgen/models/rules/verify/predicates.test.mjs scripts/rule-questions.test.mjs
```

预期：叶子清单非空；`matrix.json` 有 `coverage` 字段；测试全绿。回滚：删除新增文件即可，不动既有 `matrix.md`。

### S2 schema 迁移 + C06 事实

交付：

- `questions.json` v2（`type` / `dependsOn` / `interpretation` / `wrong_marks` / `gate` / `facts` / `keySignature`）
- `understanding/runs/fact-c06.json`
- `tools/docgen/models/rules/verify/schema-notes.md`（三字段语义）

动作：

1. 12 题补 `type` / `interpretation` / `wrong_marks`；`dependsOn` 按 PRD §5 取值域补，补完重跑 `matrix` 回填题号。
2. 三字段语义写入 `schema-notes.md`：`missing` 实际缺、`exempt` 实际不适用、`wrong_marks` 断言判断错。
3. C06 用 `rule-questions fact --rule evidence-before-conclusion --fact c06` 跑真实命令，写 `runs/fact-c06.json`；把题面 `12` 改为 `1`，结论改为「1 个规则文件」；提交重签（签署在 S5）。
4. 不启用 `check` 的完整段（facts/signature），只跑基础字段。

验证：

```powershell
(Get-ChildItem rules -Filter *.md).Count   # 期望 1
node scripts/rule-questions.mjs fact --rule evidence-before-conclusion --fact c06
node scripts/rule-questions.mjs matrix --rule evidence-before-conclusion   # 回填题号
```

预期：`runs/fact-c06.json` 的 `actual` 为 `1`；C06 题面不再出现 `12`；`matrix.json` 的 `unassigned` 为空。回滚：`git checkout -- tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json`，删除 `runs/fact-c06.json`，并声明 C06 旧签署作废。

### S3 基础校验器

交付：

- `tools/docgen/models/rules/verify/question-check.mjs`（`E_REQUIRED` / `E_TYPE` / `E_DEPENDS` / `E_OPTIONS` / `E_PROMPT_LEAK`）
- `tools/docgen/models/rules/verify/question-check.test.mjs`
- `scripts/rule-questions.mjs check` 接线

动作：

1. 六必填字段、六种 type、`dependsOn` 域、7 个选项语义、答题输入泄漏。
2. `trigger` / `attribution` 的选项域单独判。
3. 错误汇总为 `errors[]`；exit 0 / 1 / 2。

验证：

```powershell
node scripts/rule-questions.mjs check --rule evidence-before-conclusion
node --test tools/docgen/models/rules/verify/question-check.test.mjs
```

反例（必须 exit 1）：删一个 `dependsOn`；把 `type` 改成未知值；把 `answer` 塞进 prompt。回滚：删除校验器与接线，恢复 `rule-questions.mjs`。

### S4 运行/判定/状态机 + 处置记录

交付：

- `scripts/rule-run.mjs`（`record` / `judge` / `status`）
- `understanding/runs/<runId>.json`（字段见 spec §4.4）
- `understanding/manifest.json`（字段见 spec §4.5）
- `scripts/rule-run.test.mjs`

动作：

1. `record` 写 3 份答案（含 `contextId` / `confidence` / `changed` / `readings` / `suggestion` / `disposition`）。
2. `judge` 按四条判定 + 状态转移（spec §4.6）写 manifest；首次 pass 与 blocked-gate / key-disputed / 未校准出口都要覆盖。
3. `status` 输出状态表与 `overall`；`skipped` 不计分母。

验证：

```powershell
node scripts/rule-run.mjs status --rule evidence-before-conclusion
node --test scripts/rule-run.test.mjs
```

反例：只有 2 份 run → 不判 pass；`gate.status != pass` → judge 拒绝写 pass；3/3 不一致 → 不判 pass。回滚：删除 `rule-run.mjs` 与 `runs/`、`manifest.json`。

### S5 零追问门 + 完整校验

交付：

- `tools/docgen/models/rules/verify/gate-check.mjs`
- `question-check.mjs` 完整段（`E_KEY_SIGN` / `E_FACT_SOURCE` / `E_FACT_MISMATCH` / `E_COVERAGE`）
- 答案键签署记录（`keySignature`）
- `gate-check.test.mjs`、`question-check.test.mjs` 增补

动作：

1. 校验 `followupCount == 0`、`fourQuestions` 四非空且无模糊词、`aiFilterCalibrated` 语义。
2. 校验 `signer != author`、`validity` 四项全 true。
3. 校验 `facts[].runRef` 存在且 `actual == value`。
4. 覆盖率 100% 硬门留 S8；本步只验字段与门，不判覆盖率。

验证：

```powershell
node scripts/rule-questions.mjs check --rule evidence-before-conclusion --allow-incomplete
node --test tools/docgen/models/rules/verify/gate-check.test.mjs
```

反例：`followupCount=1` → exit 1；`signer=author` → exit 1；C06 保留 `12` → `E_FACT_MISMATCH` exit 1；覆盖率不足 → 本步不判，S8 判红。回滚：删除 gate-check，恢复 `question-check.mjs` 到 S3 版本。

### S6 执行力测试

交付：

- `scripts/rule-exec.mjs`（`tasks` / `record` / `judge`）
- `execution/tasks.json`、`execution/runs/`、`execution/manifest.json`
- `scripts/rule-exec.test.mjs`

动作：

1. `tasks` 校验可机器验证 / 压力题 / `dependsOn`。
2. `record` 写执行答案八字段；`judge` 写 machine（结构 1–6 + 单锚 + 锚可解析）、caseItems（5 项，3/3）、exemptions、calibrated、stability。
3. P0-33 用「事实错但判据真」与「事实对但锚不支持」两个样本。

验证：

```powershell
node scripts/rule-exec.mjs tasks --rule evidence-before-conclusion
node --test scripts/rule-exec.test.mjs
```

反例：2/3 一致 → 不采用；`calibrated=false` → 不计 pass；原样重复当稳定性 → 判错。回滚：删除 `rule-exec.mjs` 与 `execution/`。

### S7 报告接入

交付：

- `scripts/rule-report.mjs` 增理解力/执行力段
- `scripts/rule-report.test.mjs` 增补

动作：

1. 读 `understanding/manifest.json` 与 `execution/manifest.json`，输出状态表、3/3、未校准数、覆盖率、结构项/判据真实项/稳定性。
2. 报告只写结论 markdown，数据引用 `runs/` 路径。

验证：

```powershell
node scripts/rule-report.mjs --rule evidence-before-conclusion
node --test scripts/rule-report.test.mjs
```

预期：报告含两段；不复制原始数据。回滚：恢复 `rule-report.mjs` 到改动前。

### S8 迁移收口 + 试点 + 门禁 ⑪

交付：

- `scripts/check-all.mjs` ⑪ 段（`rule-questions check` + `gate-check`）
- 3 题试点 `runs/` 与报告
- `scripts/rule-questions-gate.test.mjs`（⑪ 软/硬门判定用例；原计划的 `check-all.test.mjs` 因 check-all 是执行体、无法 import，改为抽纯函数测试）

动作：

1. S2 已补存量 12 题 `dependsOn`；本步只给未覆盖叶子补新题并补新题 `dependsOn`；答案键由出题人以外签署。
2. 3 题各跑 3 个独立子代理，逐条 `rule-run record` 写 9 份 run（`contextId` 必须互异，清单留在 `runs/contexts.json`）；`rule-run judge` 写 manifest。
3. 跑 `matrix` 并判覆盖率 100%。
4. ⑪ 段接入；默认软门只豁免未签署（`E_KEY_SIGN`），`E_COVERAGE` / `E_GATE` 等其它错误仍判红；答案键签署后设 `RULE_QUESTIONS_HARD_GATE=1` 切全量硬门（原计划的 `RULE_QUESTIONS_ALLOW_INCOMPLETE` 更名为单向硬门开关，默认软门由用户确认）。

验证：

```powershell
node scripts/rule-questions.mjs matrix --rule evidence-before-conclusion
node scripts/rule-questions.mjs check --rule evidence-before-conclusion
node scripts/check-all.mjs
$env:RULE_QUESTIONS_HARD_GATE="1"; node scripts/check-all.mjs
```

预期：check 仅剩未签署错误；默认软门只报告 E_KEY_SIGN，其它错误仍红；设 `RULE_QUESTIONS_HARD_GATE=1` 后 ⑪ 为全量硬门；check-all 只余与本计划无关的既有失败。回滚：⑪ 段开关可关；试点数据可删。

### S9 §12-1 收口：节点改名 + 字段回写 + P0-29 补测

交付：

- 模型 `index.json` / `testcase.json` / `eval/answers.json` / `evals/common/answers.json` 字段 `anchorSupportsClaim` → `anchorCoversClaim`
- 叶子提取器字段映射同步（`D-锚内容`）
- `rule-run.mjs` 对 `dependsOn` 做现值域校验：旧名（如 `D-锚支撑`）断链 exit 2
- `rule-run.test.mjs` 补 P0-29：nodes → questions 双向一致 + 旧名断链反例

验证：

```powershell
node scripts/rule-questions.mjs matrix --rule evidence-before-conclusion
node --test scripts/rule-run.test.mjs
npm run check
```

预期：`leaves.json` 仍 13 叶、域名不变；P0-29 用例全绿；全仓只余既有 `OCR-S1-TC-F08`。

## 3 用例映射

| 计划步 | testcase |
|---|---|
| S1 | P0-17、P1-01 |
| S2 | P0-26、P0-30 至 P0-32 |
| S3 | P0-04、P0-05、P0-26 |
| S4 | P0-06 至 P0-16、P0-27、P0-28、P1-02、P1-03 |
| S5 | P0-01 至 P0-03、P0-18、P0-19 |
| S6 | P0-20 至 P0-25、P0-33、P1-06 至 P1-09 |
| S7 | 无独立用例；验收 6 属 S8 |
| S8 | P1-04、P1-05、P1-10；P0-29 待 §12-1 后补测 |

## 4 风险与回滚

| 风险 | 处理 |
|---|---|
| 12 题补丁后仍有叶子未覆盖 | S8 新增题，不硬凑存量题 |
| C06 重签前被误用 | `E_KEY_SIGN` 拦截；旧签署作废 |
| ⑪ 段迁移期误红 | `--allow-incomplete` 只报告，S8 末切硬门 |
| `matrix.md` 被覆盖 | 生成物只写 `matrix-leaves.md` |
| P0-29 阻塞整体 | `skipped` 不计分母，不写状态 |
| 组件与 `rule-report` 双轨 | 报告只读 manifest，不另算一套 |

## 5 提交边界

- 每步一个提交，提交信息写「步号 + 产物」；不混入无关改动。
- 不改 `rules/**`、`agents/**`、`matrix.md`。
- 测试与实现同批提交；失败即停，不跳过。
