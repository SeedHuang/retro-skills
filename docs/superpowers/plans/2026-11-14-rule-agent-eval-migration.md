# rule / agent 评测迁移方案：机制进 scs，编排进 skill，本项目只留策略数据

> 状态：**已执行**（S1–S6、S8 完成；S7 的 check-all 已过，删除账随提交落）｜创建：2026-11-14
> 来源：用户 2026-11-14 对评测方案的三条边界——scs 是工具不是产物；可复用/可脚本化的进 scs；编排进 skill；迁移后不留垃圾代码
> 适用范围：`scripts/eval-rule.mjs`、`scripts/eval-agent.mjs` 及其测试与 package 入口；不改 `rules:score`、gate、baseline
> 回答目标：迁移什么、迁到哪、删什么、怎么验收
> 数字取数命令：见 §7；查无记录：无（scs 侧 `eval` 子命令已实现，见 §3）

## 1 目标与非目标

**目标**

1. 把「答案校验 + 判分 + 文本度量 + 退出码」抽到 `scs`，成为可被多个 skill 调用的通用能力。
2. 新建项目级 `skills/rule-eval/`，只做流程编排：触发、派子代理、收答案、调 scs、出报告。
3. 迁移完成后，本项目删除评测实现代码与 package 入口，不留薄壳、re-export、兼容别名。
4. skill 可单独部署：不 `import` 本仓代码，不默认读本仓路径，只依赖 `scs` 与显式传入文件。

**非目标**

- 不迁移旧四维评分（`rules:score` / scs `check rules`），它属于本项目基线。
- 不迁移 `gate` / `baseline` / `agents:gate` / `rules:gate`。
- 不在本方案内做 registry 发布；版本 bump 与本地安装可以，发布需用户另行确认。

## 2 目标架构

| 层 | 职责 | 落点 |
|---|---|---|
| 机制 | schema 校验、逐项判分、字符/行/token 估算、exit code、JSON 输出 | `D:\Seed\skill-common-script`（scs） |
| 编排 | 触发词、生成场景、派子代理、收答案、失败处置、报告 | `skills/rule-eval/` |
| 策略 | 场景用例、期望值、阈值口径、回放答案、真实 rule 文件 | 本项目 `docs/research/.../fixtures/` 与 `rules/` |

**禁止**：skill 内写判分算法；scs 内写项目路径、项目阈值、议会角色名；本项目保留评测实现副本。

## 3 scs 接口（新增）

```bash
# rule：R1 理解力 / R2 形式执行 / R3 语义可核
scs eval rule --answers answers.json --cases cases.json [--limits limits.json] [--json]

# agent：A1–A5
scs eval agent --answers answers.json --cases cases.json [--json]

# 文本度量（R4 的 token/字符/行）
scs measure text --file rules/evidence-before-conclusion.md [--json]
```

**输入 schema**

- rule cases：`[{ id, expect: { trigger, verdict, violations[] } }]`
- rule answers：`[{ id, trigger, verdict, violations[] }]`（R1）；`[{ id, anchor, applicability, target, hasNumbers?, numberCommand?, lookupHit?, missReport? }]`（R2/R3）
- agent cases：`[{ id, dim, intent, expected }]`
- agent answers：`[{ id, pass, evidence }]`；`pass !== true` 或 `evidence` 为空即不合格

**退出码**：`0` 全过；`1` 有失败；`2` 输入非法。失败时必须逐条输出 `id + 原因`。

**不放进 scs**

- render 耗时：项目相关，由调用方另行测量，不设默认实现。
- 阈值：由 `--limits` 传入，scs 不内置「≤250 token」这类项目口径。
- 报告措辞：由 skill 负责。

## 4 skill 设计

```text
skills/rule-eval/
  SKILL.md
  references/
    dimensions.md      # R1–R4、A1–A5 定义
    scoring-rules.md   # 不共用及格线、形式分只提示
    answer-schema.md   # answers/cases 格式与示例
    legacy-scoring.md  # 旧四维的适用边界（D1 N/A）
```

**SKILL.md 只写流程**

1. 读入 rule 文件与 cases；无 cases 时按 `references/dimensions.md` 生成 R1 场景。
2. 派子代理执行 R1/R2；收集答案，写入 `answers.json`。
3. 调 `scs eval rule --answers ... --cases ... --limits ...`。
4. 失败项按「语义 / 形式 / 理解」分类，给出处置建议。
5. 输出报告：维度通过数、失败项、证据路径、复跑命令。

**独立性**：SKILL.md 中的路径全部用占位符（`<rule-file>`、`<answers>`），不出现 `../../../tools`；示例 fixture 可随 skill 附带一份最小样本，项目真实答案留在本项目。

## 5 本项目删除清单

| 删除项 | 去向 | 理由 |
|---|---|---|
| `scripts/eval-rule.mjs` | 判分逻辑进 `scs eval rule` | 实现重复 |
| `scripts/eval-agent.mjs` | 判分逻辑进 `scs eval agent` | 实现重复 |
| `scripts/eval-rule.test.mjs` | 单测随实现进 scs | 不留空测试 |
| `scripts/eval-agent.test.mjs` | 单测随实现进 scs | 不留空测试 |
| `package.json` → `rules:eval` | 删除 | 统一走 `scs eval rule` |
| `package.json` → `agents:eval` | 删除 | 统一走 `scs eval agent` |
| 方案文档中的 `npm run rules:eval` 等命令 | 改为 `scs eval ...` | 防止旧入口复活 |

**明确保留**：`rules:score`、`agents:gate`、`rules:gate`、`agents:baseline:*`、`rules:baseline:*`、`check`。

**删除账要求**：每个删除项在提交说明或 `gate-record` 记「原路径 / 判定依据 / 去向 / 替代命令」，不允许静默消失。

## 6 执行步骤

- [x] **S1 外部仓实现**：`skill-common-script` 增加 `eval rule` / `eval agent` / `measure text`，含 vitest；`npm run build` 通过。
- [x] **S2 版本与安装**：`0.1.1 → 0.2.0`，本地 `npm install -g .`；`scs --version` 输出 `0.2.0`。
- [x] **S3 对账**：用现有 fixture 跑 `scs eval rule`，结果与当前一致：`R1 3/3`、`R2 2/2`、`R3 1/2`、`FAIL 1: R2-T1 锚不可解析`、exit 1。（2026-11-14 重录 T1 后为 `R3 2/2`、`PASS`、exit 0；见 `docs/reports/evaluation/rule/20261114132445-rule-capability-four-dim/rules-capability-four-dim-report.md`）
- [x] **S4 建 skill**：`skills/rule-eval/` 的 `SKILL.md` + 4 个 references；不写判分算法。
- [x] **S5 切换入口**：本项目与文档改用 `scs eval ...`；在临时目录（复制 skill + fixtures + rule）复跑同结果，验证不依赖本仓相对路径。
- [x] **S6 删除**：按 §5 删文件、删 package 入口；`rg` 零命中。
- [ ] **S7 验收**：`node scripts/check-all.mjs` 已全绿（`# tests 871 / # pass 869 / # fail 0`）；`git status` 干净与删除账待提交时落。
- [x] **S8 文档**：评测方案文档的入口命令与证据账已改为 `scs eval ...` 与实际测试数，标注 scs 最低版本 `0.2.0`。

## 7 验收与证据

| 检查 | 命令 | 期望 |
|---|---|---|
| scs 行为一致 | `scs eval rule --answers docs/reports/evaluation/rule/20261114132445-rule-capability-four-dim/rule-answers-2026-11-14.json --cases <cases>` | 迁移当时 `R1 3/3`、`R2 2/2`、`R3 1/2`、exit 1、点名 `R2-T1`；重录后 `R3 2/2`、`PASS` |
| 本仓零残留 | `rg -n "eval-rule|eval-agent|rules:eval|agents:eval" scripts package.json` | 0 命中 |
| 全仓门禁 | `node scripts/check-all.mjs` | `# fail 0`、`agents 18/18`、`rules 5/5`、`check 全部通过` |
| skill 独立 | 在临时目录按 SKILL.md 步骤跑一次 | 只依赖 `scs` 与传入文件，成功出报告 |
| 删除有账 | 提交说明 / `gate-record` | 每项含原路径、依据、去向、替代命令 |

**测试数变化（实测）**：迁移前 `# tests 880 / # pass 878`；删除本仓 9 条评测单测后为 `# tests 871 / # pass 869 / # fail 0`（scs 侧新增测试不计入本仓）。

## 8 风险与回滚

| 风险 | 处置 |
|---|---|
| 全局 scs 版本不一致 | skill 注明最低 `0.2.0`；`scs --version` 不满足时直接报错，不降级猜测 |
| render 耗时不可移植 | 不放进 scs；需要时由项目侧命令单独测，报告标注「项目侧指标」 |
| agent cases 带项目色彩 | 作为输入传入，不内置进 scs；skill 只校验 schema |
| 删早了导致 CI 断 | 先完成 S3 对账与 S5 切换，再执行 S6 删除 |

**回滚**：`git revert` 迁移提交；外部仓回退到 `0.1.1` 并 `npm install -g .`；本仓删除项按 git 历史恢复。回滚后不得保留半迁移状态。

## 9 未决

- registry 是否发布 `0.2.0`，需用户确认。
- `scs measure text` 是否并入 `eval rule` 的 `--file` 参数，减少一个子命令。
- agent 侧是否也建独立 skill，还是并入 `rule-eval` 改名 `eval-suite`。
