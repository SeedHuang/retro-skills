# rule-eval 评测卫生修复（执行计划）

> 关联 spec：`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design.md`
> 关联 testcase：`docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md`
> 状态：执行中（H1/H3 已完成，H2/H4 等 diff 接受）

## Step 0 记录与落点

- [x] 建立 spec / testcase / plan 三份文档
- [x] spec 与 testcase 同目录、文件名符合 `spec-testcase-gate` 第 1 条

## Step 1 H1 移除本地模型通道

- [x] `rule-cross.mjs` 删除 `run` 子命令与 Ollama 全链（常量 / `chat` / `runOllama` / `assertOllama`）
- [x] 删除 `--models`、`--limit` 与无用的 `readdirSync` 导入
- [x] `SKILL.md` 第 103、112 行改为「禁止本地模型，一律 packet → 模型作答 → ingest」
- [x] `references/dimensions.md` 第 16 行、`references/lessons.md` 第 38 行同口径
- [x] 冒烟：`node scripts/rule-cross.mjs run --models a` → 首行 `未知参数：--models`
- [x] 冒烟：不带子命令 → 首行 `子命令只许 packet / ingest / report（没有 run…）`

## Step 2 H2 执行度 `--model` 必填

- [x] `scripts/rule-exec.mjs` 的 `runRecord` 把 `'model'` 加入 `need(flags, [...])`
- [x] 修正 `recordExecRun` 过期注释（`--model` 会写入 `modelId`）
- [x] `SKILL.md` 执行度命令补 `--model <modelId>`
- [x] `SKILL.md` 判定口径新增「模型必填，取当前运行模型名，不得写 unknown / auto」
- [x] `npm run check` 末行 `check 全部通过`

## Step 3 H3 清理脚本

- [x] `scripts/rule-clean.mjs` 落地（dry-run 默认、`--all` / `--model`、`--yes`、`--cache`、`--reports`）
- [x] 保护项清单与自检
- [x] 临时副本验证按模型：删除 37 项 / 305 个文件，保护项 9/9 完好
- [x] 临时副本验证全量：删除 190 项 / 572 个文件，`understanding/runs` 等清空，仅留 `replays/superseded`
- [ ] 真实数据执行（待用户确认）
- [x] 边界修正：`runs/contexts.json` 与 `runs/fact-c06.json` 列为保护项（C06 的 runRef 证据源，属评测输入）

## Step 4 H4 npm 快捷命令

- [x] `package.json` 增加 `rules:clean`（`--all --cache`）
- [x] `package.json` 增加 `rules:clean:apply`（`--all --cache --yes`）
- [x] 预演核对：真实数据 `npm run rules:clean` 输出 198 项 / 680 个文件（临时副本不含快照与缓存，故项数不同）

## Step 5 H5 耗时口径

- [x] 记录 `duration_ms` 来源：`--started-at` / `--finished-at` 或 `--duration-ms`，缺省 0
- [x] 记录报告判读：`performanceStats` 只读当前 `specVersion`，全 0 判「未度量」
- [x] 记录整模型总耗时无字段，需外层计时

## Step 6 干净重跑 DeepSeek 四维

- [x] `npm run rules:clean:apply`
- [x] 理解度：16 题 × 3 个独立上下文
- [x] 执行度：3 个任务 × 3 个执行者，每份 run 3 个复述
- [x] 生成报告并核对状态
- [x] 报告：`docs/reports/evaluation/rule/20261119172445-evidence-before-conclusion-four-dim/rule-four-dim-report-DeepSeek-V4.1-Flash.md`（状态 PASS）
- [x] 缺陷修正：`judge` 新建 manifest 时沿用 `tasks.json` 的 version（原硬编码 v2 导致 firstPass=unknown、耗时读不到样本）

## Step 7 收口验证

- [x] `npm run check` 末行 `check 全部通过`
- [x] `npm run doc:name` 输出 `命名检查通过（docs）`
- [ ] `aas` 体检退出码 0
- [ ] git 提交

## 待决

- [x] 已删除库函数兜底：`opts.model` 缺失即抛错（exit 2）；14 处测试调用补 `model: 'test-model'`，并新增「库层缺 model 抛错且不落盘」单测
- [ ] 是否新增 `rules:clean:purge`（含 `--reports`）
