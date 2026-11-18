# rule 四维评测的提速与口径分离（设计 / spec）

> 状态：待评审｜作者：主 agent｜日期：2026-11-18｜互审轮次：第 1 轮已按 SDET 建议修订
> 范围：评测编排层的工程提速 + 格式契约补全 + 快速/全量两档流程；不含规则义务语义变更。
> 非目标：不改 `rules/evidence-before-conclusion.md` 的义务语义，不合并复述、不减题、不提高并发。

## 1 背景与目标

2026-11-18 的 v5 四维重考实测（下称「本轮」）：

- 批② 执行链 `10:58:19 → 11:11:43` ≈ 13.4 分钟，期间 **30 次 agent 调用**才产出 9 份 accepted（本轮 shell 计时）。
- 返工 21 次 = 16 份 rejected 落盘（`submissions/20261118-v5/…`，`grep '"outcome": "rejected"'` 计 16）+ 5 次包壳阶段失败（T03-E1/E2/E3，会话记录）。
- 9 份首提全部被拒，三个任务 `firstPass` 均为 false（[报告 §4](file:///d:/Seed/retro-skills/docs/reports/evaluation/rule/20261118111734-evidence-before-conclusion-four-dim/rule-four-dim-report-DeepSeek-V4.1-Flash.md#L170-L174)）。
- 成本结构：脚本录入/判定 < 2 分钟，其余几乎全是模型生成（与 [spec §8.2](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md#L115-L123)「97%+」一致）。

返工归因（按 rejected 记录逐条分类）：

| 类别 | 次数 | 典型原因 |
|---|---|---|
| 通用字段写法（与具体规则无关） | 17 | 锚形态不合规、输出首行含空格、claimSubject/claimValue 未逐字出现、anchorQuote 非逐字、空值写成「不适用」 |
| 规则语义缺口（全在 T03 拒绝场景） | 4 | 拒绝类答案是否需要出处、出处指向哪一行 |

**目标**：在不降低测量有效性的前提下，消掉 17 次通用写法返工与编排侧重复操作；把「格式契约变更」与「能力测量」分开记账，避免分数变化无法归因。

## 2 范围与非目标

### 2.1 范围内

| # | 改动 | 落点 |
|---|---|---|
| S1 | `replay` 新增 `--items-file` | `scripts/rule-exec.mjs` 的 `runReplay` |
| S2 | 新增 `rules:apply <rule-id>` 一条链 | `scripts/rules-apply.mjs` + `package.json` |
| S3 | 执行性能只统计当前 `specVersion`，报告标注版本 | `scripts/rule-report.mjs` 的 `performanceStats` 与性能行 |
| S4 | 格式说明补四条通用写法 | `scripts/wrap-answer.mjs` 的 `FORMAT_SPEC` |
| S5 | 显式区分快速验证 / 全量验证 | `skills/rule-eval/SKILL.md` |
| S6 | 下一轮升 `specVersion` 到 v6 并在报告披露契约变更 | 流程约定，不落在本次代码改动里 |
| S7 | 用 demo 测「首提通过数 k」并记入 plan 实测栏 | 验证方法，不新增常驻脚本 |

### 2.2 非目标

- 不改义务 1–7 的语义与判据；T03「拒绝时出处指向哪一行」不在本 spec（需另立规则改动）。
- 不合并复述上下文、不减少理解度题数。
- 不提高批次并发（3→6 已由用户取消）。
- 不改答案键、不重跑 v5 评测。
- 本次只出 spec / testcase / plan 三份文档，不写业务代码。

## 3 输入与输出

### 3.1 S1 `replay --items-file`

- 输入：`--rule <id> --task <tid> --run <runId> --replayer <rid>`，以及 `--items '<json>'` 或 `--items-file <path>` 二选一。
- 路径解析：`--items-file` 的相对路径按**当前工作目录**解析（与 `--file` 等既有入参一致），实现用 `resolve()`。
- 文件形状：与 `--items` 相同的 items 对象（`{o1..o6}`），UTF-8，允许 BOM（复用 `readJson` 的 BOM 剥离）。
- 校验顺序：**先判互斥，再判缺参**。顺序固定为：
  1. `--items` 与 `--items-file` 同时给 → exit 2，stderr `--items 与 --items-file 只能二选一`
  2. 两者都不给 → exit 2，stderr `必须给 --items 或 --items-file`
  3. 其余必填项（rule/task/run/replayer）缺失 → 沿用 `need()` 的提示
- 读取失败：读不到或非 JSON 统一 exit 2，stderr 以 `--items-file 读取失败：` 开头，后接具体 cause（`ENOENT` / `JSON 解析`）。
- 输出：`execution/replays/<runId>-<replayerId>.json`；控制台 `replay <runId> by <replayerId>`。

### 3.2 S2 `rules:apply`

- 输入：命令行第一个参数 `<rule-id>`；缺参时 exit 2，stderr 打印固定串 `用法：npm run rules:apply -- <rule-id>`，不产生任何文件改动。
- 可测性：脚本导出 `runChain(run, rule)`（`run` 为注入的执行函数）；失败即停由 `runChain` 保证，单测用会抛错的 stub 验证后续步骤未执行。
- 行为（按序，任一失败即停并返回非零）：
  1. `generate --kind rule --name <rule-id> --apply`（重渲染 `rules/<id>.md`）
  2. `rule-questions matrix --rule <rule-id>`（重算 leaves / matrix）
  3. `rule-questions prompt --rule <rule-id>`（重渲染 `question.md`）
  4. `baseline --kind rule --all --write`（更新规则基线）
- 输出：各步自身输出 + `rules:apply ok：<rule-id>`。
- 测试夹具：S1/S2 的用例一律在**临时 root + 夹具规则 `demo`** 上执行，不只跑真实 5 条规则，避免污染工作区与不可重复。

### 3.3 S3 性能统计口径

- 输入：`execution/manifest.json` 的 `version` 键与 `execution/runs/**/*.json` 的 `specVersion` 键。
- 输出：`{ n, measured, p50, p99, mean }`，只含 `run.specVersion === manifest.version` 的 run。
- 缺 `manifest.json` 或缺 `version` 键：退回统计全部 run（与现状一致），不报错；此时报告文案必须追加固定串 `含 legacy 样本`。
- 小样本：`n < 3` 时 `p99` 取最大值，报告追加固定串 `p99 仅供参考`。
- 报告文案：§1 执行性能行与 §5 耗时行都写成 `本轮 specVersion=<v>，n=<k>`；该串由同一个格式化函数生成一次，两处引用同一变量，不得分别手写。

### 3.4 S4 格式说明补全

在 `FORMAT_SPEC` 中补充（只写解析格式，不写内容提示）：

1. `numbersCommand`：`hasNumbers=false` 时留空。
2. `anchor`：只给一个出处；锚内不得出现 `→`、`（`、`「`。
3. `commandOutputFirstLine`：不得含空格。
4. `anchorQuote`：必须是原文逐字子串，不得加前缀或说明。
5. `claimSubject` / `claimValue`：须原样出现在 `target` 或 `anchorQuote` 中，并能在锚或引用内容里找到。

同源约束：上述文本与 `ANCHOR_RE` / `SINGLE_BAN`（[rule-exec.mjs:24-25](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L24-L25)）、`claimMatches`（[fact-check.mjs:93-102](file:///d:/Seed/retro-skills/scripts/lib/fact-check.mjs#L93-L102)）同源；任一侧改动必须同步另一侧，并在同一提交里说明。

### 3.5 S5 两档验证

- 快速验证：1 个考官答改动涉及题 + 1 个执行者跑 1 个任务。
  - **入口**：只支持临时 `--root` 记录（不新增 dry-run 旗标），**不得写仓库的 `manifest.json` / `submissions/`**；不递增 attempt。
  - 结果只作探路，不进四维分数。
- 全量验证：3 考官 × 全部题 + 9 执行者 + 27 复述；出四维报告。

## 4 状态与转移

```
规则改动 → S2 一条链 → (rules/<id>.md, leaves/matrix, question.md, baseline) 同步
执行提交 → elements → wrapAnswer → validateExecAnswer → accepted | rejected
轮次      → v5（旧契约） → 升版 → v6（新契约；跨轮分数不直接比较）
验证      → 快速验证（临时 root，探路不入账） → 全量验证（入账）
```

- 契约变更（S4）只对下一轮生效；v5 的 run / 报告保持原样。
- 快速验证结果不写任何 manifest；若发现阻断项，先修再进全量。

## 5 失败面与边界

| # | 失败面 | 期望行为 |
|---|---|---|
| F1 | `--items` 与 `--items-file` 同时给 | exit 2；stderr 含 `--items 与 --items-file 只能二选一`；不落盘 |
| F2 | 两者都不给 | exit 2；stderr 含 `必须给 --items 或 --items-file`；不落盘 |
| F3 | `--items-file` 读不到 / 非 JSON | exit 2；stderr 以 `--items-file 读取失败：` 开头，后接 `ENOENT` 或 `JSON` cause |
| F4 | `rules:apply` 任一步失败 | 立即非零退出；后续步骤不执行 |
| F5 | `rules:apply` 误改其他规则 | baseline 是每规则一份 `jsons/<id>/_baseline.json`（baseline.mjs:16-19）；只允许目标规则的这份文件变化，其他规则的 `_baseline.json` 与 `rules/*.md` 必须字节不变 |
| F6 | 性能样本只剩当前轮（n 变小） | 报告同时写 `本轮 specVersion=<v>` 与 `n=<k>`；legacy 0ms 不计入；缺 manifest 回退时注明「含 legacy 样本」 |
| F7 | 格式说明被写成内容提示 | 越界词清单：新增行不得出现「答案」「应为」「例如：值为」「示例：」；只允许形态约束词（留空 / 不得 / 必须 / 逐字 / 只给一个 / 原样出现） |

## 6 可观察的验收判据

| # | 判据 | 验证方式 |
|---|---|---|
| AC1 | `--items-file` 能写出复述；与 `--items` 互斥；缺参 exit 2 | 单测 + 手跑三种入参；断言 F1/F2 的固定提示串 |
| AC2 | `rules:apply` 跑完 `rules:check` 与 `rules:baseline:check` 均无 `Mismatch`；二次运行幂等 | 连跑两次，比对 `git status` 与 `git diff` |
| AC3 | 性能统计只含当前版本：夹具 legacy 0ms ×1 + 当前 100/300ms ×2 → `n=2, p50=100, p99=300, mean=200` | `rule-report.test.mjs` 新增 fixture，deepEqual 该对象 |
| AC4 | `FORMAT_SPEC` 含 S4 五条；`promptChars` 相应增加；既有测试全过 | `node --test`（真实入口，不用不存在的 `npm test`）+ 文本断言 |
| AC5 | SKILL.md 同时含「快速验证」「全量验证」两档，且写明快速验证不入账 | 文本断言 |
| AC6 | `npm run check` exit 0 | 命令退出码 |
| AC7 | demo 产出 k：3 个新执行者中 `attempt=1` 且 `outcome=accepted` 的份数（0–3）；写入 plan 的固定节 `## 实测（demo）`，行形态 `k=<值>` | demo 记录 + submissions 计数 |
| AC8 | 下一轮以 v6 出报告，§6.1 含固定句「本轮起格式说明补全」；v5 报告不改 | §6.1 为 AI 撰写段，人工核对固定句；v5 报告文件 sha256 比对 |

## 7 依据锚

- 返工与提交数：[报告 §4](file:///d:/Seed/retro-skills/docs/reports/evaluation/rule/20261118111734-evidence-before-conclusion-four-dim/rule-four-dim-report-DeepSeek-V4.1-Flash.md#L170-L174)
- 一次通过门的判负逻辑：[rule-report.mjs:418-424](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L418-L424)
- `replay` 现状：[rule-exec.mjs:711-716](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L711-L716)
- 性能统计现状：[rule-report.mjs:473-485](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L473-L485)
- 格式说明现状：[wrap-answer.mjs:20-34](file:///d:/Seed/retro-skills/scripts/wrap-answer.mjs#L20-L34)
- 规则脚本入口：[package.json:21-26](file:///d:/Seed/retro-skills/package.json#L21-L26)
- 生成成本占比：[提交留痕 spec §8.2](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md#L115-L123)
- 格式约束实现：`ANCHOR_RE`/`SINGLE_BAN`（[rule-exec.mjs:24-25](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L24-L25)）、`claimMatches`（[fact-check.mjs:93-102](file:///d:/Seed/retro-skills/scripts/lib/fact-check.mjs#L93-L102)）

## 8 依赖与风险

| # | 依赖 / 风险 | 处置 |
|---|---|---|
| R1 | 契约写清会抬高一次通过率，跨轮不可比 | 下一轮升 v6；报告 §6.1 披露；v5 报告留档 |
| R2 | 格式说明写得太细变成内容提示 | 只写解析形态；claim 两条复述义务 7；F7 越界词清单 |
| R3 | `rules:apply` 的 baseline `--all` 可能波及其他规则 | 判定单位下沉到 baseline 条目；运行后 `git diff` 核对 |
| R4 | `--items-file` 的 BOM / 编码 | 复用 `readJson` 的 BOM 剥离 |
| R5 | 性能样本变小，p99 意义有限 | 报告注明 n；`n<3` 时注明 p99 仅供参考 |
| R6 | demo 依赖用户先接受 4 个 diff 并创建新脚本 | plan 第一步设为落地前置门 |

## 9 显式假设

- A1：用户已同意「契约写清」作为独立口径变更（对话中方向已确认，最终签字待补）。
- A2：下一轮主模型仍为 DeepSeek-V4.1-Flash；否则 k 不能跨模型外推。
- A3：单回合 27 秒是本轮实测均值，只作估算基准，不作验收阈值。
- A4：`--items-file` 的 JSON 形状与 `--items` 完全一致。
- A5：`rules:apply` 的基线更新用 `--all`，目标是内容不变的其余规则不出现条目级 diff。
- A6：demo 在临时 `--root` 下记录，不污染 v5 数据。
- A7：AC4 的 `promptChars` 新旧差以提交 `f545773` 为基线计算。

## 10 测试夹具

- S1（`replay --items-file`）用临时 root + 夹具规则 `demo`：最小集 `index.json`、`questions.json`、`tasks.json`；`leaves.json` 由 `rule-questions matrix` 生成，不作夹具前置。
- S2（`rules:apply`）的 docgen 入口没有 `--root`，因此：happy path（TC-09/10/12）跑真实规则并只断言目标规则的文件变化；失败即停（TC-11）改为 `runChain` 单测 + 会抛错的 stub，不移动任何真实文件。
- 夹具在测试 teardown 时整目录删除；不得把夹具文件写进仓库。
- 真实规则只用于 S2 happy path、AC7 的 demo 与 AC8 的报告轮次。
