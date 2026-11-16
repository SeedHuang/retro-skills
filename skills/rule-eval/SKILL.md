---
name: rule-eval
description: 对 rule 或 agent 做能力评测——rule 测理解力、形式执行、语义可核、成本；agent 测边界、时机、产物、协议、稳定。当用户说「跑 rule 评测 / rule 四维评分 / 测这条规则能不能被执行 / 跑 agent 行为回放」时触发。不自动触发。Do not use for 文档形态体检（走 scs check rules）、新建规则（走 rule-modeling）。
---

# rule-eval：判据能力评测的编排层

## 触发条件

用户明确要求「评测 / 四维评分 / 理解力 / 执行力 / 语义可核 / 行为回放」时触发。**不自动触发**；不在普通编码、审查、体检流程里自行加跑。

## 硬边界

1. **判分只走 `scs`**：不在对话里手算分数，不改判分口径；`scs eval` 的退出码就是结论。
2. **阈值由调用方给**：`--limits` 不写死在技能里；本技能只提供推荐值，项目可覆盖。
3. **不默认项目路径**：`--root`、`--file`、`--answers`、`--cases` 都由调用方传入；技能不假定 `rules/`、`tools/` 的位置。
4. **评测不改被评对象**：只读 rule / agent 卡；需要修改时另走对应的建模技能（`rule-modeling` / `agent-modeling`）。
5. **无答案不判分**：没有录制好的 `answers.json` 时只能列用例，不能报「合格」。
6. **报告目录只放结论 markdown**：用例、答案、阈值放调用方的配置目录（本仓：公共池 `tools/docgen/models/rules/evals/common/`，rule 专属池 `tools/docgen/models/rules/jsons/<rule>/eval/`），不得放进 `docs/reports/`。

## 前置

- `scs --version` ≥ `0.2.1`（0.2.1 起支持 write case 的 `require` 逐项期望）；低于此版本直接报错，不降级猜测命令。
- rule 评测需要：被评 rule 文件、`cases.json`、`answers.json`。
- agent 评测需要：`cases.json`、`answers.json`。

## rule 评测流程

1. **确认对象**：rule 文件路径、评测范围（单条 / 多条）、报告落点。
2. **生成 cases**：按 `references/dimensions.md` 的 R1 场景模板生成 `cases.json`；每条 rule 的 suite = `common` 公共覆盖点 + `specific` 专属场景两池（字段见 `references/answer-schema.md`），缺任一池不得判分。
3. **派发**：把规则原文 + 场景交给子代理；只给规则原文，不给本仓路径与判分代码，避免污染。
4. **收答案**：按 `references/answer-schema.md` 落 `answers.json`；R1 记触发/判定/违反项，R2 记结论与义务字段。
5. **判分**：

```bash
scs eval rule --common-cases <common-cases.json> --cases <rule-cases.json> \
  --answers <common-answers.json> --answers <rule-answers.json> \
  --root <项目根> --file <rule.md> --limits <limits.json> --json
```

6. **处置**：
   - R1 失败 → 规则触发/豁免表达有歧义，先改规则措辞，不调 cases 迁就。
   - R2 失败 → 输出没按规则补齐字段，记为执行问题。
   - R3 失败 → 锚不可解析或命令无法复现，记为语义问题，交 assertion-quality 类核对。
   - R4 超线 → 记录 token / 行数，给出压缩建议，但不为分数砍判据。
7. **出报告**：优先调运行脚本（本仓：`node scripts/rule-report.mjs --rule <id>`）。脚本自动找两池配置、跑 `scs eval rule --json`、存结果快照、按 `assets/report-template.md` 生成 §1–§2 数据段与复跑命令；AI 只在 §3 补判断（改动原因 / 失败归因 / 局限 / 结论），不得手抄数字。脚本缺答案时输出「未评测」，不得手写 PASS。无脚本的项目：按 `references/scoring-rules.md` 的报告结构手写，数字仍须来自 `--json`。报告落点由调用方指定（本仓约定：`docs/reports/evaluation/<rule|agent>/<YYYYMMDDHHmmss>-<主题>/`）。

## agent 评测流程

1. **取 cases**：用项目提供的 `cases.json`（A1–A5，格式见 `references/answer-schema.md`）；没有就只列用例，不判分。
2. **回放**：按用例逐个跑真实场景，记录 `pass` 与 `evidence`；证据必须可回看（命令输出、产物路径、对话片段）。
3. **判分**：

```bash
scs eval agent --answers <answers.json> --cases <cases.json> --json
```

4. **出报告**：按维度汇总，失败项逐条给证据缺口；确定性 gate 另报，不混为行为分。

## 判据与格式去哪读

- 维度定义与推荐阈值：`references/dimensions.md`
- 判分总则与失败处置：`references/scoring-rules.md`
- answers / cases 格式与示例：`references/answer-schema.md`
- 旧四维的适用边界：`references/legacy-scoring.md`
- 报告模板：`assets/report-template.md`（脚本填数据段，AI 补判断段）
- 判分实现：`scs eval rule` / `scs eval agent`（本技能自身不带判分脚本；报告生成器由项目提供，本仓：`scripts/rule-report.mjs`）
