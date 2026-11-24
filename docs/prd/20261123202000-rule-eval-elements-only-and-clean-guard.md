# rule-eval：派发只留 elements + clean 无标记不清证据 + 开始时间打点

> 状态：草案（待评审）｜日期：2026-11-23｜范围：`scripts/rule-exec.mjs`、`scripts/rule-clean.mjs`、`scripts/rule-run.mjs`、`scripts/rule-report.mjs`、`scripts/rule-cross.mjs`、`skills/rule-eval/SKILL.md`、相关测试；**不改** `rules/` 正文、评分口径与报告结构

## 1 背景与问题

本轮评测出现两次返工，另有两处能力缺口。共同点是：脚本的默认值或入口把「正确做法」留给了人记。

| # | 现象 | 根因 | 证据 |
|---|---|---|---|
| 1 | 执行度派发件缺 `format-spec-sha`，3 份要素被 `record --elements` 当场拒收 | `exec-prompt` 的 `mode` 默认 `flags`，该分支不注入格式规范与指纹 | [rule-exec.mjs:1044-1045](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1044-L1045)、[rule-exec.mjs:1056](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1056) |
| 2 | 报告生成后执行 `rule-clean --if-rule-changed --yes`，整轮证据被清空，只能重放 | 无标记 + 有模型目录时判为「规则已变」并清空 | [rule-clean.mjs:161](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L161) |
| 3 | 分维度、单题/单任务耗时全部缺失，`duration_ms` 为 0 | 派发侧不写开始时间，record 只记结束时刻 | [rule-run.mjs:121](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L121)、[rule-exec.mjs:1156-1158](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1156-L1158) |
| 4 | 收尾仍可能再跑一次 clean | 脚本不禁止该动作；状态探针把 clean 列为下一步，而它属于开工动作 | [SKILL.md:49](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L49) |

## 2 改动一：`exec-prompt` 只产出 elements

### 2.1 现状

- `mode` 缺省 `flags`（[rule-exec.mjs:1044](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1044)），`--mode` 允许 `flags` / `elements`。
- `flags` 分支输出 `wrap-answer` 参数式派发件，不含格式规范全文与指纹（[rule-exec.mjs:1056-1075](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1056-L1075)）。
- 只有 `elements` 分支注入 `FORMAT_SPEC` 与 `format-spec-sha`（[rule-exec.mjs:1077-1094](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1077-L1094)）。

### 2.2 改法

- `mode` 缺省改为 `elements`。
- `--mode` 只接受 `elements`；传 `flags` 直接 exit 2，文案写明「flags 派发模式已移除」。
- 删除 `flags` 分支，避免两套口径并存。

### 2.3 影响与测试

- 派发件必定含格式规范与指纹，指纹校验不再被派发通道绕过。
- 保留 `record --answer / --answer-file` 供测试与 legacy 使用；本次只断派发侧。
- 测试：不带 `--mode` 时输出含 `format-spec-sha:`；传 `--mode flags` 退出码 2。

## 3 改动二：`clean --if-rule-changed` 无标记时只写标记

### 3.1 现状

判据为 `shouldClean = marker ? true : hasModelDirs(dataRoot)`（[rule-clean.mjs:161](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L161)）：

- 有标记：hash 不同就清空。
- 无标记但有模型目录：直接清空。
- 无标记且无模型目录：只写标记。

`rules:clean:apply` 会连 `rule-hash.json` 一起删（[rule-clean.mjs:257](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L257)），于是「clean 后重评、收尾再 clean」必然落在「无标记 + 有产物」这一格。

### 3.2 改法

- 判据改为 `shouldClean = Boolean(marker)`。
- 无标记时只写标记，并打印「未发现标记，按未变更处理；如需清空请用 --all」。
- 清空只保留两条显式路径：`--all`（`rules:clean:apply`）与新增的 `--force`（仅与 `--if-rule-changed` 同用生效）。

### 3.3 影响与测试

- legacy 数据不再被 `--if-rule-changed` 误清。
- 测试：无标记 + 有目录 → 不删且写标记；有标记 + hash 不同 → 仍清；无标记 + `--force` → 清。

## 4 改动三：开始时间打点

### 4.1 目标

一次评测给出三类时间，全部来自实测，不用事后估算：

| 层级 | 含义 | 口径 |
|---|---|---|
| 整轮 | 从收到评测命令到报告落盘 | 开工写 `startedAt`，收尾写 `finishedAt`，差值即总时长 |
| 分段 | 理解度 / 执行度 / 复述 / 稳定性 | 各段单项记录的 min(start) 到 max(end) |
| 单项 | 单题 / 单任务 / 单次复述 | 派发时写 start，回收时写 end，差值即 `duration_ms` |

### 4.2 整轮：开工即落文件

- 新增 `rule-report --init --rule <id> --model <id>`。
- 立刻按当前时间建报告目录，并写 `run.json`：`{ rule, model, specVersion, startedAt }`。
- 收尾 `rule-report` 复用该目录，补 `finishedAt` 与 `durationMs`，并在 §5 标 `measure=wall-clock`。
- 目录名以 `startedAt` 为戳，不再在收尾时重新取时间（现为 [rule-report.mjs:485](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L485)）。
- `round-meta` 保留，新增 `--start` / `--finish` 两态：`--start` 只写 `startedAt`，`--finish` 用当前时间减 `startedAt`；显式 `--started-at/--finished-at` 仍优先。

### 4.3 单项：派发写 start，回收读 start

| 做题点 | 写 start | 读 start 并落 duration |
|---|---|---|
| 执行度 | `exec-prompt` 按 `task+executor` 写 | `record --elements`，缺失 start 则 exit 2 |
| 复述 | `replay-input` 按 `run+replayer` 写 | `replay`，缺失则 exit 2 |
| 跨模型 | `rule-cross packet` 按 `model` 写 | `ingest` |
| 理解度 | `rule-questions prompt` 按「rule+批次」写 | `rule-run record`（批次级） |
| 稳定性 | 新增 `stability-start` / `stability-end` | `judge` 读取 |

- 起点落 `execution/timing/<key>.json` 与 `understanding/timing/<key>.json`，内容 `{ startedAt, key, meta }`。
- 显式 `--started-at/--finished-at` 或 `--duration-ms` 优先于 start 文件；三者都没有时，要素路径直接拒收，不再静默写 0。
- 理解度默认批次级（一次渲染 16 题）；单题级需新增 `prompt --question`，列为二期，不在本次范围。

### 4.4 测试

- `exec-prompt` 后存在 start 文件；`record` 后 `duration_ms > 0`。
- 无 start 文件且未给时间参数 → exit 2。
- `rule-report --init` 后 `run.json` 含 `startedAt`；收尾后含 `finishedAt` 与正数 `durationMs`。

## 5 改动四：标记写入前移，消除「收尾 clean」

### 5.1 为什么收尾还会跑 clean

改动二只保证「无标记时不删」，没阻止这个动作本身。动作的动机来自两点：

- `rule-eval-status` 在 `fresh` / `legacy-no-marker` 状态把 clean 列为下一步（[SKILL.md:49](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L49)），而它属于开工动作；
- 我把「写标记」理解成收尾登记。

### 5.2 改法

- `rule-report --init`（或等价的 `rule-eval begin`）在开工时顺手写 `rule-hash.json`。
- 收尾无论谁再跑 `--if-rule-changed`，都命中「rule 未变，跳过清理」。
- `rule-eval-status` 在已有产物时不再把 `--if-rule-changed` 列为下一步。
- 轮中若规则正文真被修改，收尾 clean 仍会清空；这是正确语义，报告须在 §6 标注「本轮中途规则变更」。

## 6 影响面

| 文件 | 位置 | 改动 | 风险 |
|---|---|---|---|
| `scripts/rule-exec.mjs` | [1044-1094](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1044-L1094)、[1532-1547](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1532-L1547) | elements 唯一；新增 start 文件与 `--start/--finish`；缺 start 拒收 | 中；影响派发与计时 |
| `scripts/rule-clean.mjs` | [161](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L161) | 无标记不清空；新增 `--force` | 中 |
| `scripts/rule-run.mjs` | [121](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L121) | 记录 `startedAt`，读 start 文件算 duration | 低 |
| `scripts/rule-report.mjs` | [485](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L485)、[713](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L713) | 新增 `--init`；读 `run.json`；输出 wall-clock | 中 |
| `scripts/rule-cross.mjs` | packet / ingest | 写/读 start 文件 | 低 |
| `skills/rule-eval/SKILL.md` | 第 24、49 行 | 写明只产 elements；调整状态动作顺序 | 低 |

## 7 不做的事

- 不改 `rules/` 正文、评分口径、报告结构与产物目录布局。
- 不删 `record --answer / --answer-file`。
- 不做理解度单题级打点（二期）。

## 8 验收

```powershell
node --test scripts/rule-exec.test.mjs
node --test scripts/rule-clean.test.mjs
node --test scripts/rule-run.test.mjs
node --test scripts/rule-report.test.mjs
```

- 四条测试全绿。
- 手工：`rule-report --init` → 有 `run.json` 与 `startedAt`；跑一轮 → §5 有 wall-clock 总时长与分段；收尾再跑 `rule-clean --if-rule-changed --yes` → 不删任何文件。

## 9 回滚

逐文件 `git checkout --` 即可；本 PRD 不改变数据产物布局，回滚不影响历史证据。

## 10 执行契约：写在哪、怎么记

目标：执行顺序不靠人记，靠命令守卫与状态机。契约分三层落点，缺一层就会出现「知道该做、但没地方记」。

### 10.1 唯一顺序（SKILL 正文照此写）

| 步 | 命令 | 前置 | 失败时 |
|---|---|---|---|
| 0 | `rule-eval-status --rule <id>` | 无 | 按输出的 `next` 执行，不自行排顺序 |
| 1 | `rule-report --init --rule <id> --model <id>` | 状态为 fresh / legacy-no-marker / rule-changed | 已存在本轮 `run.json` 时幂等返回 |
| 2 | `rule-questions prompt --rule <id>` | `run.json` 已存在 | 缺开始时间则拒绝渲染 |
| 3 | `rule-run record / judge` | 有本批次开始时间 | 缺则 exit 2，提示回第 2 步 |
| 4 | `rule-exec exec-prompt --task --executor` | 同上 | 缺则 exit 2 |
| 5 | `rule-exec record --elements` | 有该 `task+executor` 的开始时间 | 缺则 exit 2 |
| 6 | `rule-exec replay-input` → `replay` | 有该 `run+replayer` 的开始时间 | 缺则 exit 2 |
| 7 | `rule-exec judge --stability-file` | 复述齐 3 份 | 缺则 exit 2 |
| 8 | `rule-report --finish --rule <id> --model <id>` | 判定完成 | 缺开始时间/判定则 exit 2 |

硬规则：**任何一步的报错文案都必须包含「下一步该跑什么命令」**。AI 只按报错补步，不按记忆排程。

### 10.2 记录落点（数据在哪）

| 内容 | 落点 | 写入方 | 读取方 |
|---|---|---|---|
| 整轮开始/结束 | `docs/reports/evaluation/rule/<开始戳>-<rule>-four-dim/run.json` | `rule-report --init` / `--finish` | 报告 §5 |
| 理解度批次开始 | `understanding/timing/<key>.json` | `rule-questions prompt` | `rule-run record` |
| 执行度单项开始 | `execution/timing/<task>-<executor>.json` | `rule-exec exec-prompt` | `rule-exec record` |
| 复述单项开始 | `execution/timing/<run>-<replayer>.json` | `rule-exec replay-input` | `rule-exec replay` |
| 稳定性变体开始 | `execution/timing/stability-<task>-<variant>.json` | `rule-exec stability-prompt` | `judge` |
| 编排偏差 | `execution/deviations.json` | 所有拒收点 | `--finish` 汇总打印 |
| 规则标记 | `tools/docgen/models/rules/jsons/<id>/rule-hash.json` | `rule-report --init` | `rule-clean` |
| 轮次时长 | `execution/round-meta.json` | `round-meta --finish` | 报告 §5 |

### 10.3 写进 SKILL 的段落（skills/rule-eval/SKILL.md）

1. **步骤 0 改为「先探针、后动作」**：任何评测第一步跑 `rule-eval-status`，按 `next` 执行；禁止先跑 clean 或先派发。
2. **去掉 `--mode` 选项**：派发只有 elements 一种，`$PROMPT` 描述改为「唯一派发入口」。
3. **新增「开始时间」小节**：说明开始时间由派发命令自动写入，禁止手工填；`record` 缺开始时间必须回上一步。
4. **收尾只跑 `rule-report --finish`**：不跑 clean；clean 只出现在 `--init` 内部。
5. **失败补步表**：列出每条报错 → 对应回退命令，避免自由发挥。

### 10.4 写进脚本的部分

- `--help` 与错误文案：每条命令写清「前置、落点、下一步命令」。
- 默认值站在安全侧：elements 唯一、clean 无标记不删、时间缺失拒收。
- 校验用退出码表达：缺前置 exit 2，机检不过 exit 1，成功 exit 0。
- 测试即契约：每条守卫至少一条测试，测试名直接写规则（如「record 无开始时间必须 exit 2」）。

### 10.5 验收（补充）

- 按 §10.1 从第 0 步跑到第 8 步，中途故意跳过第 1 步：第 2 步必须报错并提示回到第 1 步。
- 收尾只跑 `rule-report --finish`，不跑 clean；再手动跑一次 `rule-clean --if-rule-changed --yes`，必须跳过。
- 报告 §5 必须出现整轮与四段实测时长；缺任一段则报告标「未完成」，不得输出 PASS。

## 11 实施顺序与交付物

原则：先让守卫能拦住，再改 SKILL，最后跑冒烟。顺序反过来会让 SKILL 指向尚不存在的命令。

### 11.1 阶段

| 阶段 | 交付 | 完成标志 |
|---|---|---|
| S1-a 关键守卫 | elements 唯一、clean 无标记不删、`rule-report --init/--finish`、整轮与单项开始时间 | 跳过开工步骤时，下一步必须 exit 2 |
| S1-b 补齐 | `stability-prompt`、`deviations.json`、跨模型 packet/ingest 打点 | 稳定性与跨模型也有开始时间与拒收留痕 |
| S2 测试 | 每条守卫至少一条测试 | `node --test scripts/*.test.mjs` 全绿 |
| S3 SKILL | 按 §10.3 改写步骤、去掉 `--mode`、加「失败补步表」 | SKILL 里每条命令均已在 S1 实现 |
| S4 冒烟 | 一轮最小评测（可只跑 1 题 + 1 任务） | `run.json`、`timing/`、`deviations.json`、报告 §5 均有实测值 |

### 11.2 文件清单

| 文件 | 要改的点 |
|---|---|
| `scripts/rule-exec.mjs` | 默认 elements；`exec-prompt` / `replay-input` 写开始时间；`record` / `replay` 读取并拒缺；`stability-prompt`；时间参数优先于 start 文件 |
| `scripts/rule-clean.mjs` | `shouldClean = Boolean(marker)`；新增 `--force`；`--if-rule-changed` 不再清空有产物无标记的数据 |
| `scripts/rule-run.mjs` | run 记录 `startedAt`；读批次开始时间算 `duration_ms` |
| `scripts/rule-questions.mjs` | `prompt` 写批次开始时间；渲染前要求本轮 `run.json` 已存在 |
| `scripts/rule-report.mjs` | 新增 `--init` / `--finish`；目录以开始时间为戳；读 `run.json` 输出 wall-clock；缺时间标「未完成」 |
| `scripts/rule-cross.mjs` | `packet` 写开始时间、`ingest` 读取 |
| `scripts/lib/rule-eval-state.mjs` | `next` 按证据计算；已有产物时不再建议 `--if-rule-changed` |
| `skills/rule-eval/SKILL.md` | 按 §10.3 改写 |
| `scripts/*.test.mjs` | 守卫测试与冒烟用例 |

### 11.3 不在本次范围

- 理解度单题级打点（一次渲染 16 题，默认批次级）。
- 模型答题与语义判定本身（仍由 AI 完成）。
- 评分口径、报告结构、`rules/` 正文。

### 11.4 回滚点

- 每个阶段独立提交，可单独 `git revert`。
- S1-a 完成即可挡住本轮两类返工；S1-b 失败不影响已获得的时间证据。
