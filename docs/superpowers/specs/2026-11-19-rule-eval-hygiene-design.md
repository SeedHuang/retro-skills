# rule-eval 评测卫生修复（设计 / spec）

> 状态：待评审｜作者：主 agent｜日期：2026-11-19
> 范围：移除本地模型通道、执行度模型身份必填、新增评测产物清理脚本与快捷命令、明确耗时口径。
> 非目标：不改 `rules/evidence-before-conclusion.md` 的义务语义，不改题库与答案键，不改四维通过门槛。

## 1 背景与目标

2026-11-19 的跨模型审计与四维重跑准备过程中暴露四类工程缺陷：

1. **本地模型通道仍在**：`skills/rule-eval` 的文档写着「本机装了 Ollama 才可用 `run`」，`scripts/rule-cross.mjs` 也保留了完整的 Ollama 调用与 `run` 子命令。结果是跨模型审计绕过「用 agent 当前可调用的模型」，直接跑本机 qwen。
2. **模型身份可缺失**：执行度 `record` 的命令行文档没写 `--model`，脚本用 `opts.model ?? 'unknown'` 兜底，产出 `execution/runs/<日期>/unknown/`。当前被 manifest 采纳的 `T01/T02/T03-20261118-10/11/12` 全部落在 `unknown/`，报告无法说明证据属于哪个模型。
3. **旧结论无法清理**：理解度同题超过 3 份即判 `failed`，但没有清理入口；缓存与旧 manifest 也会让下一轮不是干净重跑。
4. **耗时口径不清**：`duration_ms` 由调用方传入，缺省为 0；报告在全 0 时标「未度量」，且「单个模型整体耗时」在数据模型里没有字段。

**目标**：把本地模型通道物理关闭；模型身份改为必填并 fail-fast；提供可预演、可全量、可按模型的清理脚本与 npm 快捷命令；写清耗时的真实来源与获取方式。

## 2 范围与非目标

### 2.1 范围内

| # | 改动 | 落点 |
|---|---|---|
| H1 | 删除 `run` 子命令与全部 Ollama 通道 | `scripts/rule-cross.mjs` |
| H2 | 执行度 `record` 的 `--model` 改为必填 | `scripts/rule-exec.mjs`、`skills/rule-eval/SKILL.md` |
| H3 | 新增评测产物清理脚本 | `scripts/rule-clean.mjs` |
| H4 | 新增 npm 快捷命令 | `package.json` |
| H5 | 明确耗时字段的来源与获取方式 | `skills/rule-eval/SKILL.md`、`skills/rule-eval/references/*.md` |

### 2.2 非目标

- 不改义务 1–7 的语义、题库、答案键、`limits.json`。
- 不改四维通过门槛与判定口径。
- 不改复述瘦身的清单生成与缓存机制。
- 不删除 `docs/reports/` 下的历史报告（除非显式 `--reports`）。

## 3 变更明细

### 3.1 H1 移除本地模型通道

- `rule-cross.mjs` 子命令收敛为 `packet` / `ingest` / `report`；`run` 不再存在。
- 删除 `OLLAMA` / `OLLAMA_TAGS` 常量、`chat()`、`runOllama()`、`assertOllama()`、`--models`、`--limit` 与随之无用的 `readdirSync` 导入。
- 子命令校验失败时的提示写明「没有 run：禁止本地模型，作答一律走 agent 当前可调用的模型」。
- 报告页脚不再出现「Ollama 路径温度 0 / seed 42」，改为「作答走 agent 当前可调用的模型（packet / ingest）」。
- `SKILL.md`、`references/dimensions.md`、`references/lessons.md` 三处口径统一为：只用 agent 当前可调用的模型；禁止本地模型；一律 `packet` → 模型作答 → `ingest`。

### 3.2 H2 执行度模型身份必填

- `scripts/rule-exec.mjs` 的 `runRecord` 把 `'model'` 加入 `need(flags, [...])`；缺失即 `exit 2`，不再落到 `'unknown'`。
- 修正 `recordExecRun` 的过期注释：`--model` 会写入 `modelId`，不是只决定目录。
- `SKILL.md` 执行度命令补 `--model <modelId>`；判定口径新增一条：modelId 取**当前运行的模型名**，不得省略、不得写 `unknown` / `auto`。
- 理解度侧已由 `scripts/rule-run.mjs` 的 `requireFlags(..., 'model', ...)` 强制，本次不重复改动。

### 3.3 H3 清理脚本 `scripts/rule-clean.mjs`

- 默认 dry-run；`--yes` 才真删。
- 范围二选一：`--all`（全量）或 `--model <modelId>[,<modelId>]`（按模型）；两者都不给直接报错。
- `--cache` 仅在 `--all` 下生效，清 `tmp/` 的 7 个缓存目录；`--reports` 才动 `docs/reports/evaluation/rule/*-<rule>-four-dim/`。
- 删除项：理解度 `runs/<版本>/<模型>/`、`round.json`；执行度 `runs/<日期>/<模型>/`、`submissions/<版本>/<模型>/`、按被删 runId 精确匹配的 `replays` 与 `replays-slim`、`manifest.json`、`replay-slim.json`；`evals/results/<rule>.json`。
- 保留项（保护项，永不删）：`leaves.json`、`questions.json`、`matrix.json`、`question.md`、`runs/contexts.json`、`runs/fact-c06.json`、`tasks.json`、`eval/{cases,answers,limits}.json`；其中 `runs/contexts.json` 是 pilot 上下文登记，`runs/fact-c06.json` 是 C06 的 runRef 证据源，均属评测输入；每次执行后自检并打印 `保护项：N/N 完好`。
- 清单处理：`--all` 直接删除 manifest，下次 `judge` 重建；`--model` 只裁掉该模型的 runId，受影响题/任务置 `null`（待重判），`attempts` 按剩余 run 重算，`overall` 与 `statusCounts` 重算，执行度丢弃 `executionScore` 让报告就地派生。
- 删空的版本目录会被清理，但 `execution/replays/superseded/README.md` 保留。

### 3.4 H4 npm 快捷命令

| 命令 | 行为 |
|---|---|
| `npm run rules:clean` | 全量预演：`--all --cache`，不删任何文件 |
| `npm run rules:clean:apply` | 全量真删：`--all --cache --yes` |

两条都固定 `--rule evidence-before-conclusion`，不按模型过滤。是否新增 `rules:clean:purge`（含 `--reports`）见 §7。

### 3.5 H5 耗时口径

- `duration_ms` 不是脚本测量值：`record` 只有传 `--started-at` / `--finished-at` 或 `--duration-ms` 才有非零值，否则为 `0`。
- 报告 `performanceStats` 只读 `execution/runs` 中当前 `specVersion` 的 `duration_ms`；全为 0 时判「未度量」。
- 「单个模型整体评测耗时」在数据模型中没有字段，必须由外层计时（如 `Measure-Command`）记录并写入报告正文。
- 清理后不存在本地缓存复用，但这不等于自动获得完整耗时。

## 4 验收判据

1. `node scripts/rule-cross.mjs run --models a` 首行报 `未知参数：--models`；不带子命令时报 `子命令只许 packet / ingest / report（没有 run…）`。
2. `record` 缺 `--model` 时 `exit 2`，且不产生任何 `unknown/` 目录。
3. `rule-clean` 在 dry-run 下不改变任何文件；`--yes` 后保护项完好。
4. `--all` 清理后，`understanding/runs`、`execution/runs`、`execution/submissions`、`execution/replays-slim` 为空（`replays/superseded/README.md` 除外）。
5. `--model` 清理只影响该模型目录，其他模型目录与保护项不变。
6. `npm run check` 末行 `check 全部通过`；`npm run doc:name` 输出 `命名检查通过（docs）`。

## 5 测试

- 测什么：本地模型通道是否物理关闭、模型身份是否 fail-fast、清理脚本的删除边界与保护项、快捷命令是否指向预演/真删两种模式、耗时字段的缺省与判读。
- 为什么：这四项都直接决定评测证据能否归属到模型、能否干净重跑，出错会污染报告结论而不是报错。
- 测试用例文件：[2026-11-19-rule-eval-hygiene-design-testcase.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md)

## 6 风险与回滚

| 风险 | 处置 |
|---|---|
| 清错目录导致证据丢失 | 预演默认开启；保护项每次自检；历史报告默认不删 |
| `--model` 强制后旧调用方失败 | 报错信息写明「必须给 --model」，按提示补参即可；库函数默认值保留给单测 |
| 按模型删除后清单裁剪不一致 | 受影响项置 `null` 待重判，不保留旧判定 |

回滚：`rule-clean.mjs` 与两条 npm 命令可直接删除；`rule-exec.mjs` 的 `need` 去掉 `'model'` 即恢复旧行为。

## 7 待决项

1. 已决（2026-11-19）：删除库函数兜底，`opts.model` 缺失即 `exit 2`；同步改 `rule-exec.test.mjs` 的 14 处调用并新增库层缺参单测。
2. 是否新增 `rules:clean:purge`（`--all --cache --reports --yes`），把历史报告一并清掉。
3. 测试用例当前由主 agent 记录，按 `spec-testcase-gate` 第 2 条需由 `senior-sdet` 在独立上下文重写后才能送审。
