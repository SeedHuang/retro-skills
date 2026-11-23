# rule 评测产物去轮次层 + 按 rule hash 清空

> 状态：草案（待评审）｜日期：2026-11-23｜范围：`scripts/rule-run.mjs`、`scripts/rule-exec.mjs`、`scripts/rule-clean.mjs`、`scripts/rule-report.mjs`、`scripts/check-exec-submissions.mjs`、相关测试与 `skills/rule-eval/SKILL.md`；**不改** `rules/` 正文、评分口径与报告结构

## 1 背景与问题

四个评测产物目录都在「模型」之上多套了一层轮次目录（`<YYYYMMDD>-<specVersion>` 或 `<YYYYMMDD>`）：

| 目录 | 现状落盘 | 证据 |
|---|---|---|
| 理解度 runs | `understanding/runs/<日期>-<specVersion>/<模型>/<runId>.json` | [rule-run.mjs:126-131](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L126-L131) |
| 执行度 runs | `execution/runs/<日期>/<模型>/<runId>.json` | [rule-exec.mjs:385-389](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L385-L389) |
| 执行度 submissions | `execution/submissions/<日期>-<specVersion>/<模型>/<submissionId>.json` | [rule-exec.mjs:337-338](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L337-L338) |
| 执行度 replays | `execution/replays/<日期>-<specVersion>/<模型>/<runId>-<replayerId>.json` | [rule-exec.mjs:726-731](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L726-L731) |

这层轮次目录的信息已经完整落在文件字段里（run 的 `specVersion` / `executedAt`、提交账的 `specVersion` / `submittedAt`），目录只是重复编码。代价有三：

1. **每个读写方都要懂两套布局**：判分、报告、清理、迁移都要写「两级或旧扁平」的兼容分支（[rule-run.mjs:254-261](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L254-L261)、[rule-exec.mjs:425-448](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L425-L448)、[rule-report.mjs:507-519](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L507-L519)）。
2. **目录层级被当成契约写进守卫**：`check-exec-submissions` 把 submissions 必须 3 级、目录名必须 `endsWith('-'+specVersion)` 写成硬判据（[check-exec-submissions.mjs:64-72](file:///d:/Seed/retro-skills/scripts/check-exec-submissions.mjs#L64-L72)）。
3. **「这轮要不要清空」靠人记**：现在只有 `rule-clean --all` / `--model` 两个显式动作（[rule-clean.mjs:26-42](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L26-L42)），是否该清空与「被评规则有没有变」没有绑定。

目标：产物目录只留模型层；是否清空由规则正文的 hash 是否变化自动判定；历史由 git 承担。

## 2 目标布局

```
<id>/understanding/runs/<模型>/<runId>.json
<id>/understanding/runs/{contexts.json,fact-*.json}        # 受保护根文件，留在 runs 根层
<id>/execution/runs/<模型>/<runId>.json
<id>/execution/submissions/<模型>/<specVersion>--<submissionId>.json
<id>/execution/replays/<模型>/<runId>-<replayerId>.json
<id>/execution/replays/superseded/...                      # 原位保留，不迁移
```

**submissions 文件名带 `specVersion` 前缀的原因**：`attempt` 按 `(taskId, executorId, specVersion, modelId)` 重置（[rule-exec.mjs:332-337](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L332-L337)），同一执行者在两个 specVersion 下会得到同一个 `submissionId`。目录层去掉后若沿用裸 `submissionId.json`，跨轮提交会互相覆盖。`submissionId` 字段本身不改，只改文件名；守卫的索引键 `specVersion/submissionId` 已吸收版本（[check-exec-submissions.mjs:40-42](file:///d:/Seed/retro-skills/scripts/check-exec-submissions.mjs#L40-L42)）。

runs / replays 的 id 天然带日期且当日序号不跨越轮次复用（[rule-run.mjs:97](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L97)、[rule-exec.mjs:367](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L367)），下沉后不会重名。

## 3 写入点改造

| 位置 | 现状 | 改为 |
|---|---|---|
| [rule-run.mjs:127](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L127) | `join(runsDir, <日期>-<specVersion>, safeName(model))` | `join(runsDir, safeName(model))` |
| [rule-exec.mjs:338](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L338) | `join(submissionsDir, <日期>-<specVersion>, safeName(model))` | `join(submissionsDir, safeName(model))`，文件名 `${specVersion}--${submissionId}.json` |
| [rule-exec.mjs:386](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L386) | `join(execDir, 'runs', date, safeName(model))` | `join(execDir, 'runs', safeName(model))` |
| [rule-exec.mjs:726-731](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L726-L731) | `join(replaysDir, <日期>-<specVersion>, safeName(model))` | `join(replaysDir, safeName(model))` |

`date` / `dateSeg` 的计算可从写入路径移除，但 `runId` 里的日期段保留（它是 id 的一部分）。

## 4 读取、校验与清理改造

| 位置 | 现状假设 | 改法 |
|---|---|---|
| [rule-exec.mjs:155-176](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L155-L176) | 递归读，兼容两级 | 逻辑不变；模型目录变浅后自然命中 |
| [rule-exec.mjs:425-448](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L425-L448) | 「有新目录只认新目录」 | 保留递归；`superseded/` 的排除仍交给报告侧（[rule-report.mjs:237-238](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L237-L238)） |
| [rule-report.mjs:409-410](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L409-L410) | legacy 从 `runs/<日期>/<模型>/` 反推 | 下沉后 `dirname(file)` 就是模型目录，表达式不变；注释同步 |
| [rule-report.mjs:507-519](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L507-L519) | 注释写「两级或旧扁平」 | 只改注释；递归实现不动 |
| [check-exec-submissions.mjs:64-72](file:///d:/Seed/retro-skills/scripts/check-exec-submissions.mjs#L64-L72) | `parts.length === 3`；轮次目录 `endsWith('-'+specVersion)` | 改判 2 级：`<模型>/<文件>`；删除轮次目录断言；模型目录仍须等于 `safeName(modelId)` |
| [rule-clean.mjs:72-94](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L72-L94) | 先遍历轮次目录再遍历模型目录 | 直接遍历模型目录；`--model` 只删 `<model>/` |
| [rule-clean.mjs:118-128](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L118-L128) | `--all` 顺带删 `runs/<轮次>/round.json` | 该文件无写入方（见附录 A.1），随轮次层一并退场；清理逻辑删除这一分支 |
| [rule-clean.mjs:184-186](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L184-L186) | 修剪删空的版本目录 | 仍修剪空模型目录，base 保留 |
| [rule-run.mjs:466-567](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L466-L567) | migrate 把平铺复述迁入「日期-版本/模型」 | 迁移目标改为模型层；重新定义 `migrate` 的语义（见 §6） |

`rule-questions` 的事实分支把 `fact-<id>.json` 直接写在 `understanding/runs/` 根层（[rule-questions.mjs:207-227](file:///d:/Seed/retro-skills/scripts/rule-questions.mjs#L207-L227)）。改造必须保证：**只删模型子目录，不动 runs 根层的受保护文件**（`contexts.json`、`fact-*.json`，见 [rule-clean.mjs:197-208](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L197-L208)）。

## 5 rule hash 清空策略

### 5.1 判据

- **rule hash** = `sha256(rules/<id>.md 字节)`，小写十六进制。
- 只认规则正文；题库、tasks、`FORMAT_SPEC` 的变更不触发自动清空，仍走显式 `--all`（见 §10-D1）。
- 现有 `checklistCacheKey` 已经在做「规则正文 + 生成器版本」的哈希（[rule-exec.mjs:577-580](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L577-L580)），实现时可复用同一 `ruleTextOf` 读取与 `createHash` 口径，不新增第二套读文件逻辑。

### 5.2 标记文件

落点：`tools/docgen/models/rules/jsons/<id>/rule-hash.json`

```json
{
  "rule": "<id>",
  "rulesPath": "rules/<id>.md",
  "sha256": "<64 hex>",
  "evaluatedAt": "<ISO>"
}
```

放数据目录根部而不是 runs 里，清空模型目录时不会被连带删掉；它进 git，因此「上次评的是哪版规则」可追溯。

### 5.3 入口

在 `rule-clean` 增加一个显式开关（默认 dry-run）：

```bash
node scripts/rule-clean.mjs --rule <id> --if-rule-changed            # 预演
node scripts/rule-clean.mjs --rule <id> --if-rule-changed --yes      # 真删
```

行为：

| 条件 | 动作 |
|---|---|
| `rule-hash.json` 缺失且无产物 | 只写标记，不删任何东西 |
| `rule-hash.json` 缺失但有产物 | 视为规则已变：清空 + 写标记 |
| hash 相同 | 打印「rule 未变（sha=…），跳过清理」，退出码 0 |
| hash 不同 | 清空 + 写标记 |

清空范围 = 四个产物目录的模型子目录 + 派生文件（`understanding/manifest.json`、`execution/manifest.json`、`replay-slim.json`、`ab-*.json`、`round-meta.json`）；`--reports` 时连带报告。受保护清单不变（`questions.json`、`leaves.json`、`matrix.json`、`tasks.json`、`eval/cases.json`、`eval/answers.json` 等，同 [rule-clean.mjs:197-208](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L197-L208)）。

与现有旗标互斥：`--if-rule-changed` 不得与 `--all` / `--model` 同给（避免语义叠加）。

### 5.4 触发时机

`skills/rule-eval/SKILL.md` 的「评测顺序」新增第 0 步：先跑 `rule-clean --if-rule-changed`（预演给用户看，确认后 `--yes`），再进入叶子/题库/运行。**脚本不自动删**：`record` / `judge` 遇到 hash 不符只提示，不隐式清空（避免一次误跑抹掉证据）。

## 6 存量数据处置

现状：本仓只有 `evidence-before-conclusion` 有实测产物；被 git 跟踪的 understanding runs 50 份、execution runs 27 份（附录 A.2），replays / submissions 亦在版本目录下。

两个方案：

- **A（推荐）一次性扁平迁移**：新增 `rule-run flatten --rule <id> --yes`（或在现有 `migrate` 里做方向切换），把四个目录的轮次层下沉到模型层；submissions 按 §2 规则重命名；`replays/superseded/` 与 runs 根层受保护文件原位不动。迁移做两阶段提交 + 校验（迁移前后文件数、runId 集合、manifest 引用逐项一致），失败回滚。迁移后重生成当前报告，旧报告冻结（其内嵌的旧路径链接会失效，属历史产物）。
- **B 清空重跑**：直接 `rule-clean --all --reports --yes`，靠 git 看历史。改动最小，但当前报告与证据链在 working tree 里断开。

建议 A：本次是布局变更，不是评测结论变更；迁移成本低于重跑一轮四维评测。

## 7 影响清单

### 7.1 代码

- `scripts/rule-run.mjs`：写入路径（:127）、migrate（:466-567）。
- `scripts/rule-exec.mjs`：submissions（:338）、runs（:386）、replays（:726-731）。
- `scripts/rule-clean.mjs`：遍历/删除（:72-94、:118-128、:184-186）、新增 `--if-rule-changed`。
- `scripts/check-exec-submissions.mjs`：目录层级判据（:64-72）。
- `scripts/rule-report.mjs`：仅注释与模型反推说明（:409-410、:507、:772）。

### 7.2 测试

| 文件 | 需改的点 |
|---|---|
| [rule-run.test.mjs:395-407](file:///d:/Seed/retro-skills/scripts/rule-run.test.mjs#L395-L407) | `listRunJson` 注释与布局假设；新增「单模型目录」断言 |
| [rule-exec.test.mjs:862-881](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L862-L881) | TC-EXEC-07 期望路径从 `replays/<日期>-v2/<模型>/` 改为 `replays/<模型>/` |
| [rule-clean.test.mjs:13-51](file:///d:/Seed/retro-skills/scripts/rule-clean.test.mjs#L13-L51) | 夹具改单层；断言（:60-65、:126）同步；新增 `--if-rule-changed` 三态用例（缺标记 / 同 hash / 异 hash） |
| [check-exec-submissions.test.mjs:44](file:///d:/Seed/retro-skills/scripts/check-exec-submissions.test.mjs#L44)、:109-120 | 夹具与「目录不一致」用例改为 2 级；新增「跨 specVersion 同 submissionId 共存」用例 |
| [rule-report.test.mjs:567-568](file:///d:/Seed/retro-skills/scripts/rule-report.test.mjs#L567-L568) | 多模型夹具的 run 路径下沉；报告计数断言不变 |
| [rule-report.test.mjs:529](file:///d:/Seed/retro-skills/scripts/rule-report.test.mjs#L529) | 已是单层路径，确认无需改 |

### 7.3 文档

- [SKILL.md:34-35](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L34-L35)、:69、:110、:143-144：资产描述里补「`<模型>/` 单层」；:47 的 migrate 说明按 §6 改写；「评测顺序」加第 0 步。
- [lessons.md:119](file:///d:/Seed/retro-skills/skills/rule-eval/references/lessons.md#L119)：这是一条历史反例（CLI 平铺 bug），保留原文，追加一句「该布局已于 2026-11-23 改为模型单层」以免被当成现行契约。
- 历史 spec（[2026-11-17-execution-submission-trail-design.md:34-35](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md#L34-L35)、[2026-11-20-rule-eval-multi-model-design.md:37](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L37)）不重写；由本 PRD 后续产出的 spec 记录取代关系。
- `assets/report-template.md:52,70` 与 `references/dimensions.md:12` 用的是 `runs/` 泛指，无需改。

## 8 非目标

1. 不改评分口径：3 份预算、多模型圈定、执行度五项、理解度叶子口径全部不动。
2. 不改报告目录与命名（`docs/reports/evaluation/rule/<stamp>-<rule>-four-dim/`）。
3. 不把 `specVersion` 从字段里删掉；它仍是判分与统计的圈定单位，rule hash 只负责「何时清空」。
4. 不做「record 自动清空」这类隐式删除。

## 9 验收判据

1. 新跑一轮后，四个目录的结构为 `<模型>/<文件>`；顶层无 `<日期>` / `<日期>-<版本>` 目录。
2. `node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-clean.test.mjs scripts/check-exec-submissions.test.mjs scripts/rule-report.test.mjs` 全绿。
3. `node scripts/check-all.mjs` 的 `exec-submissions` 段在真实数据上通过。
4. `rule-clean --if-rule-changed`：同 hash 无删除；异 hash 清空模型目录并写新 hash；默认 dry-run 不写盘。
5. 两个 specVersion 下相同 `submissionId` 的提交可共存、不覆盖，守卫能正确配对。
6. 迁移方案落地时：迁移前后 runId 集合与 manifest 引用逐项一致。

## 10 待决

| 编号 | 问题 | 选项 | 建议 |
|---|---|---|---|
| D1 | rule hash 覆盖范围 | 仅 `rules/<id>.md` / 规则+题库+tasks+`FORMAT_SPEC` | 仅规则正文：它是被评对象；其余变更仍走 `--all` |
| D2 | 存量数据 | A 扁平迁移 / B 清空重跑 | A（保留证据链，成本低于重跑） |
| D3 | submissions 同名 | 文件名加 `specVersion--` 前缀 / 改 `submissionId` 本身 | 只改文件名，不动字段契约 |
| D4 | 清空触发点 | 显式 `rule-clean --if-rule-changed` / `record` 自动清 | 显式；自动删除风险过高 |
| D5 | `round.json` | 迁移时删除 / 原样保留 | 无写入方（附录 A.1），迁移时删除并在输出里列出 |

## 附录 A 检索记录

### A.1 `round.json` 无写入方

命令：`node scripts/search.mjs round.json --include '*.mjs' --limit 20`
输出首行：`scripts/lib/scan.mjs:41: /** 评测数据区常用：递归取 JSON，默认跳过 round.json */`；末行 `hits=9 files=4`。命中均为读取/跳过与测试夹具，无写入点。

### A.2 存量产物规模

命令：`git -C d:\Seed\retro-skills ls-files 'tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs' | Measure-Object -Line`
输出：`Lines 50`。

命令：`git -C d:\Seed\retro-skills ls-files 'tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/runs' | Measure-Object -Line`
输出：`Lines 27`。

适用范围：本仓 `d:\Seed\retro-skills`，分支 `feat/rule-agent-shared-infra`，2026-11-23 工作区。

### A.3 现有 hash 机制

命令：`node scripts/search.mjs 'rule-hash|ruleHash|ruleSha|rulesSha' --regex --limit 20`
输出首行：`docs/superpowers/plans/2026-11-13-rule-agent-render-alignment.md:131: assert.deepEqual(m.rulesSha256, ...)`；末行 `hits=14 files=8`。命中均为 `rule-baseline` 的 `rulesSha256` 快照，评测产物区没有按规则 hash 清空的机制。
