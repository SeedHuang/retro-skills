﻿﻿﻿﻿﻿# rule 评测多模型支持（目录迁移 + script 改造）实施计划

> 依据：[spec](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md)（`spec:N` 指其行号）+ [testcase](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design-testcase.md)（50 例：正 19 / 负 12 / 边界 19；`TC-*` 指其用例号）。
> **Testcase:** docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design-testcase.md
> 编写者：主 agent（计划作者 ≠ spec 审阅方 sdet ≠ 审计席）。
> 实施纪律：每步完成判据全过才进下一步；顺序不变量 = **真数据目录只在 Step 4.3 被写一次（migrate 提交阶段），此前所有改造与验证只落在 scripts 与 tmp 夹具**——不存在「新代码 + 未迁移真数据被 judge/record」的混态窗口（Step 5.3 端到端演练也在夹具上做）。

## Step 0 前置与存量快照

- [x] 0.1 确认工作区干净（`git status --porcelain` 为空）；若有未提交改动先提交（本计划不改这些文件）。完成判据：`git status --porcelain` 输出 0 行。
- [x] 0.2 建 tmp 夹具：按 testcase §A A1 复制 `tools/docgen/models/rules/jsons/evidence-before-conclusion/` → `tmp/mm-fixture/`。完成判据：A2 逐字节比对 `fixture=source`（TC-FIX-01）。
- [x] 0.3 记录迁移前基线到 `tmp/mm-baseline/`：① 复制两份 manifest（understanding / execution）作为快照；② `node scripts/rule-run.mjs status --rule evidence-before-conclusion` stdout 存档。完成判据：三个基线文件存在且 status 输出含 16 题行；0.3 快照是**逐题状态语义对照物**（对照 status 值，不对照整行格式）；TC-MIG-03 的 before 快照在 Step 4.3 前用新代码重抓（旧单值 manifest 经兼容读取可正常输出，模型列反推自 runIds）。
- 验证命令：`git status --porcelain`；testcase §A A1/A2。
- 风险与回滚：本步只读 + 写 tmp，无回滚需求。

## Step 1 rule-run.mjs 理解度改造（spec §4.1）

- [x] 1.1 `countAttempts` / `computeStatus` / `judgeQuestion` 加 `modelId` 圈定；预算 = 每模型每 specVersion 3 份（spec:73）。
- [x] 1.2 `attemptNo` 按 `(questionId, specVersion, modelId)` 递增；runId seq 规则不变（spec:74）。
- [x] 1.3 manifest 读写 byModel：judgeQuestion 写 `questions.<qid>.models.<modelId>`；读侧兼容旧单值结构原地升级（spec:76、spec:67 兼容读取、spec:63 overall 语义）；`statusCounts` / `understandingScore` 按模型派生挂模型键下（spec:64）；`skipped` / `nodes` / `stale` 留顶层（spec:65）；`record` 落盘路径与 `readRuns` 递归读不动（确认项，spec:75）。
- [x] 1.4 `judge` CLI 可选 `--model`：给了只判该模型，不给循环判定；循环失败处置按 spec §4.2-8 同规（单模型失败不中断、任一失败 exit 1）（spec:77、spec:89）。
- [x] 1.5 `statusReport` 按模型分行，格式 `<qid>\t<modelId>\t<status>\tattempts=N\truns=<runId,...>`（spec:78）。
- 完成判据：TC-S3-01～06、TC-RUN-01～08 全过；`node --test scripts/rule-run.test.mjs` 全绿。
- 验证命令：`node --test scripts/rule-run.test.mjs`；testcase §4.1/§4.2 用例（夹具 `--root tmp/mm-fixture` 或 A5 新夹具）。
- 风险与回滚：改动是加参数与分支，`git checkout scripts/rule-run.mjs` 即回滚；manifest 写入只发生在 judge，迁移前不跑 judge 即无写入。

## Step 2 rule-exec.mjs 执行度改造（spec §4.2）

- [x] 2.1 `recordExecRun` attempt 按 `(taskId, executorId, specVersion, modelId)` 计；`attemptNo` 按 `(taskId, modelId)` 递增（spec:82）；拒收落账口径不变、按模型圈定计数（F10，spec:126，TC-F10-01 绑本条）。
- [x] 2.2 `judgeTask` 模型圈定 + `--model` / 循环判定 + 失败处置同规（spec:83、spec:89）。
- [x] 2.3 `readRunReplays` 兼容两级目录、只认新目录防双读（spec:84）；`recordExecReplay` 写 `replays/<日期-版本>/<模型>/`（spec:85）。
- [x] 2.4 `replay-slim.json` 不动（spec:86）；manifest byModel 写入 + 兼容（spec:87）。
- [x] 2.5 新增 `status` 子命令，行格式 `<taskId>\t<modelId>\t<status>\tattempts=N\truns=<runId,...>`（spec:88）。
- [x] 2.6 一次通过门 `deriveFirstPass` 按模型圈定 submissions（spec:83）。
- 完成判据：TC-EXEC-01～14、TC-F10-01 全过；`node --test scripts/rule-exec.test.mjs` 全绿。
- 验证命令：`node --test scripts/rule-exec.test.mjs`。
- 风险与回滚：`git checkout scripts/rule-exec.mjs`；submissions/runs 写盘路径只增不改旧路径名，回滚后旧读法仍能读旧布局。

## Step 3 rule-report.mjs + rule-clean.mjs 改造（spec §4.3 / §4.4）

- [x] 3.1 报告形态确认：一文件夹多份 `rule-four-dim-report-<model>.md`（spec:93）；`primaryModel` 改枚举 byModel 模型；report CLI 可选 `--model`（不存在 exit 2）；数据完整 = 全部适用题 + 全部任务在该模型下已判（spec:94）。
- [x] 3.2 token / 性能统计按 `(specVersion, modelId)` 过滤后求和（spec:95）。
- [x] 3.3 `index.md` 与 `report-template.md` 不改（确认即可，spec:96-97）。
- [x] 3.4 `rule-clean` prune 按 `models.<modelId>` 裁键；全部模型键删光 → `questions.<qid> = null`（spec:101）。
- 完成判据：TC-REP-01～07、TC-CLEAN-01～04 全过；`node --test scripts/rule-report.test.mjs` 全绿。
- 验证命令：`node --test scripts/rule-report.test.mjs`。
- 风险与回滚：`git checkout` 单文件回滚；报告是纯新增产物文件，无破坏。

## Step 4 migrate 子命令实现与存量迁移（spec §4.5）

- [x] 4.1 实现 migrate：replays 平铺迁两级（superseded/ 与非 json 原位保留，spec:107）+ manifest 重写 byModel（spec:108）+ 两阶段提交（复制→校验→提交，失败删新文件保持原布局，spec:109）+ 幂等（spec:110）+ 预演（spec:111）。
- [x] 4.2 夹具全量验证：先 `migrate`（预演）→ `migrate --yes` → 两次判定等价核对 + 幂等重跑。完成判据：TC-MIG-01～08 全过。
- [x] 4.3 存量迁移：前置——真数据仍为旧单值 manifest 时，用新代码重抓 TC-MIG-03 口径的 before 快照（兼容读取，不写盘）；然后执行 `node scripts/rule-run.mjs migrate --rule evidence-before-conclusion --yes`。完成判据：AC1——`rule-run status` 16 题与基线语义一致、`rule-exec status` 3 任务与基线语义一致、重跑 exit 0 且 `git status --porcelain` 显示数据目录无变更（幂等）；AC2——`execution/replays/20261119-v8/DeepSeek-V4.1-Flash/` 27 份、根层无 `.json`、superseded 原位。
- [ ] 4.4 提交迁移产物（数据目录 + 脚本改动分开成组提交；提交信息注明迁移等价核对结果）。
- 验证命令：testcase §A 全套；`node scripts/rule-run.mjs migrate --rule evidence-before-conclusion`（预演）→ `--yes` → 复跑。
- 风险与回滚：两阶段提交保证失败不落半态；git 兜底（数据目录受版本管理）；若 4.3 判定等价失败，`git checkout tools/docgen/models/rules/jsons/evidence-before-conclusion/` 恢复后按 F3/F4 排查。

## Step 5 SKILL.md 同步与全量测试

- [x] 5.1 `skills/rule-eval/SKILL.md` 同步：判定口径段（模型圈定 / 循环判定 / 失败处置）、报告目录段（一文件夹多模型报告）、评测顺序（migrate 前置说明）、跨模型审计段不变（spec §2 非目标）。完成判据：SKILL.md 无「一次只伺候一个模型」式旧表述；`rules:check` 类投影检查不受影响。
- [x] 5.2 全量测试：`node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-report.test.mjs`（TC-AC7-01）。
- [x] 5.3 端到端冒烟：tmp 夹具录 GLM-5.3-Flash 3 份理解度 run → judge → 确认与 DeepSeek 键并存（AC3 完整链路演练，不碰真数据）。
- 完成判据：5.2 全绿；5.3 manifest 两模型键并存。
- 风险与回滚：SKILL.md 回滚 `git checkout skills/rule-eval/SKILL.md`。

## 风险与触发信号（计划级）

| 风险 | 触发信号 | 处置 |
|---|---|---|
| byModel 结构变更漏改读侧 | 全仓 grep `manifest.questions` 命中未改造点 | 用 `scripts/search.mjs` 全仓查账（spec:147 风险行），逐个改造 |
| 循环判定改变 CLI 语义 | SKILL.md 与实现口径不一致 | Step 5.1 一并核对；不一致即修文档 |
| 迁移校验与旧判定不一致 | Step 4.3 等价核对 fail | 停在 4.3，git 恢复，定位偏差后重跑 |
| 测试夹具互串 | 用例间共享 tmp 目录导致偶发红 | 每组用例独立夹具目录（TC-FIX-01 已约定） |
