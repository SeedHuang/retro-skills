# rule-eval 评测产物目录去轮次层 + rule hash 清空（spec）

> 状态：定稿（第 1 轮互审后修订）｜日期：2026-11-23｜需求来源：[PRD](file:///d:/Seed/retro-skills/docs/prd/20261123123324-rule-eval-flat-layout-rule-hash.md)｜范围：`scripts/rule-run.mjs`、`scripts/rule-exec.mjs`、`scripts/rule-clean.mjs`、`scripts/rule-report.mjs`、`scripts/check-exec-submissions.mjs`、相关测试、`skills/rule-eval/SKILL.md`；**不改** `rules/` 正文、评分口径与报告结构
>
> 修订记录：第 1 轮互审吸收 S-1…S-15：补退出码、S0 dry-run、标记校验、迁移字段来源、名字不符落点、根层白名单、AC13 收窄、ab 根层 glob、`--all` 删标记、守卫逐字文案、标记原子写、路径表述统一、补 SKILL.md 判据；并明确不提供故障注入钩子（S-4/S-5 记为验收债）。第 2 轮吸收 R-1…R-8：失败时删除旧标记、`replay-slim` 无 runId 说明、文件名只比对不取值、禁止从文件名回填、AC13 定为最后一列、AC14 按节切片、S0 dry-run 给逐字串、写入必带 `evaluatedAt`。

## 0 术语

| 术语 | 中文解释 |
|---|---|
| 轮次层 | 模型目录之上多出的一层目录，名字形如 `<YYYYMMDD>-<specVersion>` 或 `<YYYYMMDD>`；它只重复文件字段里已有的信息 |
| 模型目录 | 直接以 `modelId`（经 `safeName` 归一）命名的目录，本轮改造后是四个产物目录的唯一子层 |
| 产物目录 | `understanding/runs`、`execution/runs`、`execution/submissions`、`execution/replays` 四个目录 |
| rule hash | `sha256(rules/<id>.md 原始字节)` 的小写十六进制；只认被评规则正文 |
| 标记文件 | 规则数据目录根部的 `rule-hash.json`（完整路径 `tools/docgen/models/rules/jsons/<id>/rule-hash.json`），记录上次评测时的 rule hash |
| 数据目录 | `tools/docgen/models/rules/jsons/<id>/`；后文 `<id>/` 均指这个目录 |
| authored 配置 | 人工维护、评测过程不得删除的文件：题库、叶子、矩阵、任务、答案键、上下文、事实记录等 |
| 派生文件 | 由评测过程生成、可重建的清单：两份 manifest、`replay-slim.json`、`ab-*.json`、`round-meta.json` |
| 扁平迁移 | 把存量轮次层目录下沉为模型目录的一次性数据迁移 |
| specVersion | 轮次版本号；判定与统计的圈定单位，留在文件字段里，不从目录推断 |
| 形状优先分类 | 迁移时先按「子目录内有没有子目录」判性质，再对空目录退回日期正则 |

## 1 背景与目标

### 1.1 现状（可核）

| 事实 | 依据锚（原文子串） |
|---|---|
| 理解度 run 写入轮次层 | [rule-run.mjs:127](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L127)「`const roundDir = join(runsDir(understanding), \`${date}-${run.specVersion}\`, safeName(run.modelId))`」 |
| 执行度提交账写入轮次层 | [rule-exec.mjs:338](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L338)「`const subDir = join(submissionsDir(execDir), \`${date}-${specVersion}\`, safeName(model))`」 |
| 执行度 run 写入轮次层 | [rule-exec.mjs:386](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L386)「`const roundDir = join(execDir, 'runs', date, safeName(model))`」 |
| 复述写入轮次层 | [rule-exec.mjs:731](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L731)「`targetDir = join(replaysDir(execDir), \`${dateSeg}-${specVersion}\`, safeName(runModelId(entry) ?? 'unknown'))`」 |
| 守卫把目录层级当契约 | [check-exec-submissions.mjs:66](file:///d:/Seed/retro-skills/scripts/check-exec-submissions.mjs#L66)「`if (parts.length !== 3) {`」；同处 :70「`if (!round.endsWith(\`-${s.specVersion}\`))`」 |
| 清理按轮次层遍历 | [rule-clean.mjs:74](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L74)「`for (const ver of listDirs(uRuns)) {`」 |
| 清空与规则版本无绑定 | [rule-clean.mjs:26-42](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L26-L42) 仅有 `--all` / `--model` 两个显式范围参数，无 hash 判据 |
| 读取侧已递归，布局可下沉 | [rule-exec.mjs:426-448](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L426-L448)「`兼容两级「轮次/模型」目录`」；[rule-run.mjs:48-54](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L48-L54) `readRuns` 走 `listJsonFiles` 递归 |

### 1.2 目标

1. **G1 布局单层**：四个产物目录只保留 `<模型>/<文件>`，不再创建轮次层。
2. **G2 口径只靠字段**：`specVersion`、`modelId`、`executedAt` 继续留在 JSON 字段里；任何判定、统计、清理都不从目录名推断版本。
3. **G3 清空由 rule hash 决定**：规则正文变化才清空产物；同一 hash 重复评测不清空、不丢证据。
4. **G4 存量可迁移**：提供一次性扁平迁移，迁移前后 runId 集合、manifest 引用、文件计数一致；失败可回滚。

## 2 范围与非目标

**范围**

| 编号 | 内容 |
|---|---|
| M1 | 四个写入点改为模型单层 |
| M2 | 读取、守卫、清理改为模型单层判据；submissions 文件名加版本前缀 |
| M3 | `rule-clean` 新增 `--if-rule-changed` + `rule-hash.json` 标记 |
| M4 | 存量数据扁平迁移（并入 `rule-run migrate`） |
| M5 | 测试夹具与 `skills/rule-eval/SKILL.md` 同步 |

**非目标**

1. 不改评分口径：3 份预算、多模型圈定、执行度五项、理解度叶子口径全部不动。
2. 不改报告目录与命名，不改报告 §1–§6 结构。
3. 不删除 `specVersion` 字段，不做「目录即版本」的反向迁移。
4. 不做 `record` / `judge` 自动清空：隐式删除会抹掉证据。
5. 不提供故障注入环境变量或测试后门；清理/迁移中断的处置是代码审查项（见 §8）。
6. 不改写历史 spec 正文与既有报告；取代关系只在本 spec 与后续 plan 中记录。

## 3 输入与输出

| 动作 | 输入 | 输出 | 落点 |
|---|---|---|---|
| 理解度 record | 规则、题号、答案、模型、上下文 | run JSON | `understanding/runs/<模型>/<runId>.json` |
| 执行度 record | 任务、答案、执行者、模型 | run JSON + 提交账 | `execution/runs/<模型>/`、`execution/submissions/<模型>/` |
| 执行度 replay | runId、复述者、items | 复述 JSON | `execution/replays/<模型>/` |
| 清空判定 | `rules/<id>.md`、`rule-hash.json` | 清理动作 + 新标记 | 四个产物目录、`rule-hash.json` |
| 扁平迁移 | 存量四个产物目录 | 单层布局 | 同目录原位下沉 |

## 4 目录布局与读写契约

### 4.1 目标布局

以下路径相对数据目录 `<id>/`：

```
understanding/runs/<模型>/<runId>.json
understanding/runs/contexts.json                      # 受保护根文件
understanding/runs/fact-<id>.json                     # 受保护根文件
execution/runs/<模型>/<runId>.json
execution/submissions/<模型>/<specVersion>--<submissionId>.json
execution/replays/<模型>/<runId>-<replayerId>.json
execution/replays/superseded/...                      # 原位保留
rule-hash.json                                        # 清空判据标记
```

约束：

- 产物目录的**直接子目录只能是模型目录**；不允许出现形如 `20261123` 或 `20261123-v14` 的目录。
- `understanding/runs` 根层只允许 `contexts.json` 与 `fact-*.json`；`execution/replays` 根层只允许 `superseded/` 与 `README.md`；`execution/runs`、`execution/submissions` 根层不允许任何文件。其他根层文件由迁移报错，不猜。

### 4.2 写入契约

| 位置 | 新路径表达式 | 附加要求 |
|---|---|---|
| [rule-run.mjs:126-131](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L126-L131) | `join(runsDir(understanding), safeName(run.modelId))` | `date` 仍用于 `runId` 计算，不用于目录 |
| [rule-exec.mjs:332-338](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L332-L338) | `join(submissionsDir(execDir), safeName(model))` | 文件名为 `${specVersion}--${submissionId}.json` |
| [rule-exec.mjs:364-389](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L364-L389) | `join(execDir, 'runs', safeName(model))` | `seq` 仍按「同任务同日」计数，规则不变 |
| [rule-exec.mjs:720-738](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L720-L738) | `join(replaysDir(execDir), safeName(runModelId(entry) ?? 'unknown'))` | `--replays-dir` 覆盖与越界校验保留 |

### 4.3 submissions 命名契约

- `submissionId` 字段保持 `<taskId>-<executor>-<attempt>`，不改格式、不改语义。
- 文件名为 `<specVersion>--<submissionId>.json`，用于消解跨版本同名：`attempt` 按 `(taskId, executorId, specVersion, modelId)` 重置（[rule-exec.mjs:332-337](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L332-L337)），同一 `submissionId` 会在不同版本重现。
- 守卫的索引键 `specVersion/submissionId` 已能吸收版本（[check-exec-submissions.mjs:40-42](file:///d:/Seed/retro-skills/scripts/check-exec-submissions.mjs#L40-L42)），文件名只负责不覆盖。
- 写入方与迁移方都必须按「字段优先」生成文件名：先读 `specVersion` / `submissionId` 字段；迁移时字段缺失才允许从轮次目录名 `<日期>-<specVersion>` 取版本，仍取不到则报错退出 2。
- 读取方不得从文件名解析 `submissionId` 或 `specVersion`；一律读字段。

### 4.4 读取契约

- 继续使用 `listJsonFiles` 递归读取（[scan.mjs:41-43](file:///d:/Seed/retro-skills/scripts/lib/scan.mjs#L41-L43)），不新增「单层专用」读取器。
- 模型身份优先级保持：run 的 `modelId` 字段优先；legacy 从 `dirname(file)` 反推（[rule-exec.mjs:166-168](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L166-L168)、[rule-report.mjs:409-410](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L409-L410)）。下沉后 `dirname(file)` 即模型目录，表达式无需改。
- `readRunReplays` 的「新目录优先、旧平铺兜底」保留（[rule-exec.mjs:426-448](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L426-L448)）；迁移完成后旧平铺不存在，兜底自然失效。

### 4.5 守卫契约

`check-exec-submissions` 的目录与文件判据改为：

1. 相对 `submissions/` 的路径段数必须为 2，形状 `<模型>/<文件>`；否则报：
   `提交账须落在 submissions/<模型>/<specVersion>--<submissionId>.json（当前 ${parts.length} 级）`。
2. 目录名必须等于 `safeName(modelId)`；否则报现有文案：`目录模型 ${modelDir} 与 modelId ${modelId} 不一致`。
3. 文件名必须等于 `${specVersion}--${submissionId}.json`；否则报：
   `文件名 ${name} 与 ${specVersion}--${submissionId}.json 不一致`。该检查只用字段**生成期望值再比对**，不从文件名取任何值。
4. 删除「轮次目录名以 `-<specVersion>` 结尾」的断言。
5. 保留 `submissionId` 跨版本重复检测：同轮重复仍报错，跨轮允许。

## 5 rule hash 清空

### 5.1 判据

- `rule sha256 = sha256(readFileSync('rules/<id>.md') 原始字节)`，小写十六进制，与现有 `checklistCacheKey` 的编码口径一致（[rule-exec.mjs:577-580](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L577-L580)）。
- 哈希只覆盖规则正文；题库、任务、`FORMAT_SPEC` 变化**不**触发自动清空，仍走 `--all`（见 §9-A1）。
- 哈希在门禁命令开始时计算一次；评测过程中规则再变化不在本 spec 处理范围（见 §8-R3）。

### 5.2 标记文件

落点：数据目录根部 `rule-hash.json`（完整路径 `tools/docgen/models/rules/jsons/<id>/rule-hash.json`），字段：

```json
{
  "rule": "<id>",
  "rulesPath": "rules/<id>.md",
  "sha256": "<64 位小写十六进制>",
  "evaluatedAt": "<ISO8601>"
}
```

校验规则：

| 字段 | 要求 | 不合规 |
|---|---|---|
| JSON 整体 | 可解析为对象 | 退出 2 |
| `rule` | 等于入参 `<id>` | 退出 2 |
| `rulesPath` | 等于 `rules/<id>.md` | 退出 2 |
| `sha256` | 匹配 `/^[0-9a-f]{64}$/` | 退出 2 |
| `evaluatedAt` | 可选、仅信息用途；存在时不校验格式 | 忽略 |

写入规则：

- 原子写：先写 `rule-hash.json.tmp`，再 `rename` 覆盖；避免半截 JSON 被下次判为损坏。
- 写入时四项必写：`rule`、`rulesPath`、`sha256`、`evaluatedAt`（当前时间 ISO8601）；读取时 `evaluatedAt` 可选、不校验格式。
- 不提供并发锁：同一规则同时只允许一个评测编排者；并发执行时后写者覆盖，属使用约束而非脚本保证。
- 该文件属于派生元数据：`--all` 时一并删除；`--if-rule-changed` 不删它，只覆盖。

### 5.3 命令与参数

```bash
node scripts/rule-clean.mjs --rule <id> --if-rule-changed            # 默认 dry-run，退出 0
node scripts/rule-clean.mjs --rule <id> --if-rule-changed --yes      # 真删并写标记，退出 0
```

参数约束：

- `--if-rule-changed` 与 `--all` / `--model` 互斥，同给退出码 2。
- 保留 `--reports`、`--cache` 的既有语义；`--cache` 仅 `--all` 生效的规则不变。
- 默认 dry-run：打印将删除的项与数量、将写入的标记；不写盘、不写标记；退出 0。S0 无产物时输出逐字含 `将写标记 <sha256>`；S0 有产物或 S1 hash 不同时输出逐字含 `将清理 <n> 项；将写标记 <sha256>`。

### 5.4 清理范围

| 项 | `--model <m>` | `--all` | `--if-rule-changed` |
|---|---|---|---|
| `understanding/runs/<m>/` | 删除 | 删除全部模型目录 | 删除全部模型目录 |
| `execution/runs/<m>/` | 删除 | 删除全部模型目录 | 删除全部模型目录 |
| `execution/submissions/<m>/` | 删除 | 删除全部模型目录 | 删除全部模型目录 |
| `execution/replays/<m>/` | 删除 | 删除全部模型目录 | 删除全部模型目录 |
| 两份 manifest | 按模型裁键 | 删除 | 删除 |
| `execution/replay-slim.json` | 保留（只含清单回退记录，不含 runId，不产生悬空引用） | 删除 | 删除 |
| `execution/ab-*.json`（根层 glob） | 保留 | 删除 | 删除 |
| `execution/round-meta.json` | 按模型裁键 | 删除 | 删除 |
| `rule-hash.json` | 保留 | 删除 | 覆盖为新 hash |
| `evals/results/<id>.json` | 保留 | 删除 | 删除 |
| 报告目录 | 按模型删报告 | 仅 `--reports` 时删除 | 仅 `--reports` 时删除 |
| authored 配置 | 保留 | 保留 | 保留 |
| runs 根层 `contexts.json` / `fact-*.json` | 保留 | 保留 | 保留 |
| replays 根层 `superseded/` / `README.md` | 保留 | 保留 | 保留 |

实现约束：删除模型目录时只遍历产物目录的直接子目录，不得整目录 `rm -rf` 产物目录；`ab-*.json` 等根层派生文件按显式路径/glob 删除，不纳入目录遍历。

### 5.5 状态与转移

| 当前状态 | 条件 | 动作 | 退出码 | 下一状态 |
|---|---|---|---|---|
| S0 未初始化 | 标记缺失且四个产物目录无模型子目录，`--yes` | 只写标记，不删任何东西 | 0 | S1（hash=H1） |
| S0 未初始化 | 标记缺失且四个产物目录无模型子目录，dry-run | 打印「将写标记 H1」，不写盘 | 0 | S0 不变 |
| S0 未初始化 | 标记缺失但存在模型子目录，dry-run | 打印将清理项与将写标记，不写盘 | 0 | S0 不变 |
| S0 未初始化 | 标记缺失但存在模型子目录，`--yes` | 视为规则已变：清理 + 写标记 | 0 | S1（hash=H1） |
| S1 已初始化 | 当前 hash == 标记 hash（含 dry-run） | 打印「rule 未变（sha=…），跳过清理」 | 0 | S1 不变 |
| S1 已初始化 | 当前 hash != 标记 hash，dry-run | 打印将清理项与新 hash，不写盘 | 0 | S1 不变 |
| S1 已初始化 | 当前 hash != 标记 hash，`--yes` | 清理 + 覆盖标记 | 0 | S1（hash=H2） |
| 任意 | 标记不可解析 / `rule` 或 `rulesPath` 不符 / `sha256` 非 64 位十六进制 | 报错，不删任何东西 | 2 | 原状态不变 |
| 任意 | `rules/<id>.md` 不存在 | 报错，不写标记 | 2 | 原状态不变 |
| 任意 | 同给 `--all` / `--model` | 报错 | 2 | 原状态不变 |
| 任意 | `--yes` 清理中途失败 | 输出已删项与失败项；**删除旧标记**（若存在），确保下次按 S0 有产物重清 | 1 | 原状态不变（无标记，下次按 S0 处理） |

补充：迁移（§6）不改变 hash 状态；迁移只动目录布局，不动 `rule-hash.json`。

### 5.6 失败面与边界

| 情况 | 期望 |
|---|---|
| 规则正文只有换行符差异（CRLF/LF） | 哈希不同 → 清空。这是字节级判据，不尝试归一化 |
| 标记文件存在但 hash 字段为空串 | 视为不可解析 → 退出码 2 |
| 产物目录不存在 | 不视为错误；写标记后退出 0 |
| `--if-rule-changed --yes` 清理中途失败 | 已删除项不回滚（删除不可逆）；输出已删项与失败项，退出码 1；**删除旧标记**，使下次执行必然视为「有产物的 S0」重新清空，避免「部分清空却被当成完整」。**不提供故障注入钩子**，该分支由代码审查覆盖，对应测试记为验收债 |
| 用户先 `--if-rule-changed` 再 `--all` | 允许；`--all` 会连标记一起删，回到 S0 |

## 6 存量数据扁平迁移

### 6.1 命令

并入现有 `rule-run migrate`，保持「默认预演、`--yes` 才写盘」：

```bash
node scripts/rule-run.mjs migrate --rule <id>          # 预演：列出每个文件的源/目标，退出 0
node scripts/rule-run.mjs migrate --rule <id> --yes    # 执行，成功退出 0
```

迁移目标：四个产物目录全部变为 §4.1 的单层布局；同时保留原有的 manifest byModel 升级能力（[rule-run.mjs:466-567](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L466-L567)）。

### 6.2 目录分类算法

对每个产物目录的直接子目录，按**形状优先**分类：

1. 子目录内**至少有一个子目录** → 轮次目录（轮次元数据文件如 `round.json` 可与模型子目录并存，不改变分类）。
2. 子目录内**只有文件、没有子目录** → 模型目录，原位保留；**不**对顶层模型目录做模型名交叉校验（已是目标布局，不猜不改）。
3. 空目录 → 若名字匹配 `^\d{8}(-v\d+)?$` 视为轮次空壳（提交阶段删除）；否则报「无法分类的空目录」，退出码 2。
4. 轮次目录内的每个子目录按模型处理：
   - 读该子目录内文件的 `modelId` 字段；字段一致时，目标目录名 = 子目录名。
   - 字段不一致时，以**字段**为准：迁入 `safeName(modelId)` 目录，并在 stdout 输出告警「目录名 X 与字段 modelId Y 不一致，已按字段迁入」。
   - 子目录为空 → 视为空壳，提交阶段删除并告警。
5. `replays/superseded/` 与 `understanding/runs` 根层白名单文件跳过。
6. 轮次目录内的 `round.json`（无写入方，见 PRD 附录 A.1）：不迁入、不读取，提交阶段删除，并在输出中列出。
7. 产物根层的散 JSON 文件（兼容旧平铺布局）：
   - `understanding/runs/<runId>.json`、`execution/runs/<runId>.json`：有 `modelId` 字段则迁入 `<safeName(modelId)>/`，否则报错退出 2。
   - `execution/submissions/<file>.json`：有 `modelId` 与 `specVersion` 字段则迁入 `<模型>/` 并按 §4.3 重命名；缺任一字段报错退出 2，**不允许从文件名回填字段**。
   - `execution/replays/<runId>-<replayerId>.json`：按 `runId` 在 `execution/runs` 里反查 `modelId`；查到则迁入 `<模型>/`，查不到报错退出 2。
   - 根层白名单外、又不满足上述任一形态的 `.json` → 报错退出 2，不猜归属。

### 6.3 两阶段提交与校验

沿用现有 migrate 的三段式（[rule-run.mjs:466-567](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L466-L567)）：

1. **计划**：只读扫描，产出 `{from, to}` 列表、冲突列表、待删空壳列表；不写盘。
2. **校验**：每个目标路径不得已存在（内容相同的除外）；每个源文件必有一个目标；迁移后 runId 集合与迁移前一致；所有目标路径不落在 `superseded/` 或受保护文件上。
3. **提交**：创建目录 → 复制 → 逐字节比对副本 → 删除源文件 → 删除空壳 → 最后重写 manifest 的 `statusEvidence` 路径。

`understanding/manifest.json` 的 `statusEvidence` 存的是相对路径（[rule-run.mjs:393](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L393)），迁移必须把其中的轮次段去掉；重写后逐条校验目标文件存在。`execution/manifest.json` 只存 runId，无需改路径。

### 6.4 边界

| 情况 | 期望 |
|---|---|
| submissions 跨版本同名 `submissionId` | 目标文件名加 `specVersion--` 前缀，天然不冲突；版本取字段，字段缺失才从轮次目录名取 |
| 同名目标已存在且内容不同 | 迁移前即报错并列出冲突，退出码 2，一个文件都不动 |
| 同名目标已存在且内容相同 | 视为已迁移，删除源文件，计数为「跳过」 |
| 空轮次目录 / 空模型目录 | 记录为待删空壳，提交阶段删除；不产生文件移动 |
| 根层出现白名单外未知 `.json` | 报错退出 2，不猜归属 |
| 顶层模型目录名与字段不一致 | 不动、不告警：已是目标布局，迁移不改名 |
| 轮次内模型目录名与字段不一致 | 按字段迁入并告警 |
| 迁移中断 | 删除已创建的副本，源目录与 manifest 保持迁移前布局。**不提供故障注入钩子**，该分支由代码审查覆盖，对应测试记为验收债 |

### 6.5 幂等

- 无轮次目录、无平铺文件、manifest 已是 byModel → 输出「已是目标布局，no-op」，退出码 0。
- 重复执行 `--yes` 不产生二次改名或重复文件。

## 7 可观察的验收判据

> 所有命令在仓库根执行；破坏性验证只落 `tmp/tc-*` 夹具。

| 编号 | 判据（可观察） | 验证方式 |
|---|---|---|
| AC1 | 新 record 后理解度 run 落在 `understanding/runs/<模型>/<runId>.json`；`runs` 顶层无 `^\d{8}` 目录 | 夹具执行 `record`，列目录断言路径 |
| AC2 | 执行度 run 落在 `execution/runs/<模型>/`，提交账落在 `execution/submissions/<模型>/<specVersion>--<submissionId>.json` | 同上 |
| AC3 | 复述落在 `execution/replays/<模型>/<runId>-<replayerId>.json`，`replays` 根层无该文件 | 同上 |
| AC4 | 同一 `submissionId` 在两个 `specVersion` 下各存一份，互不覆盖 | 夹具造两份提交，断言两个文件都存在且字段版本正确 |
| AC5 | `check-exec-submissions` 对单层布局通过；对三级布局报「提交账须落在 submissions/<模型>/<specVersion>--<submissionId>.json（当前 3 级）」并退出 1；文件名/模型目录不符各报对应文案 | 三份夹具各跑一次 |
| AC6 | `--if-rule-changed`：hash 相同 → 输出「rule 未变」、文件数与 mtime 不变、退出 0 | 连跑两次，比较文件清单 |
| AC7 | `--if-rule-changed`：hash 不同 → 模型目录与派生文件消失，authored 配置与 runs 根层文件仍在，标记更新为新 hash | 改规则夹具字节后执行 `--yes` |
| AC8 | `--if-rule-changed` 默认 dry-run：不删文件、不写标记、退出 0；S0 与 S1 两种状态都打印将执行的动作 | 预演后比较文件清单与标记 mtime |
| AC9 | 标记 JSON 损坏、`rule`/`rulesPath` 不符、`sha256` 非 64 位十六进制、规则文件缺失 → 退出 2，产物与标记均不变 | 四套夹具各跑一次 |
| AC10 | `migrate` 把两级夹具迁成单层；迁移前后 runId 集合一致；`statusEvidence` 指向的文件全部存在；再跑一次为 no-op | 预演 + `--yes` + 复跑 |
| AC11 | 迁移冲突（同名目标内容不同）→ 退出 2，源目录逐字节不变 | 造冲突夹具 |
| AC12 | `node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-clean.test.mjs scripts/check-exec-submissions.test.mjs scripts/rule-report.test.mjs` 全绿；`npm run check` 的 `exec-submissions` 段通过 | 执行命令看退出码 |
| AC13 | `rule-report` 对同一夹具在迁移前后生成的 §3/§4 数据行计数一致（§3 指 `buildUnderstandingSection` 的题目表，其最后一列「证据」忽略） | 迁移前后各生成一次并比对 |
| AC14 | `skills/rule-eval/SKILL.md` 的「评测顺序」节含 `--if-rule-changed` 与 `rule-hash.json`；「资产与报告落点」节含 `<模型>/` 与 `<specVersion>--<submissionId>` 形态 | 按两个节标题切片后做字符串断言 |
| AC15 | 单层布局下 `rule-clean --model <m>` 只删该模型目录并裁 manifest 键；`--all` 删全部模型目录、派生文件与 `rule-hash.json`，保留 authored 与 runs 根层文件 | 两份夹具各跑一次 |

## 8 依赖与风险

| 编号 | 风险 | 影响 | 处置 |
|---|---|---|---|
| R1 | 既有报告内嵌旧路径链接 | 迁移后旧报告的证据链接指向不存在的文件 | 旧报告冻结；迁移后重生成当前报告；git 保留旧路径历史 |
| R2 | 跨版本 `submissionId` 重名 | 文件互相覆盖、守卫配错 | 文件名加 `specVersion--` 前缀（§4.3） |
| R3 | 哈希在评测中途变化 | 新一轮数据混入旧规则答案 | 本 spec 只保证门禁时点；编排层应在评测开始后冻结规则文件（SKILL 第 0 步约束） |
| R4 | 迁移把受保护根文件当产物删掉 | 题库/上下文丢失 | 迁移只移动轮次目录内文件；runs 根层白名单跳过（§5.4/§6.2） |
| R5 | 目录分类把模型名误判成日期 | 迁移后多一层嵌套 | 形状优先；空目录才退回日期正则（§6.2） |
| R6 | 清理/迁移中途失败无自动化注入 | 失败处置分支缺机器证据 | 不引入后门；由代码审查覆盖，测试记为验收债（TC 侧标注） |

依赖：

- `scripts/lib/scan.mjs` 的递归枚举（已存在）。
- `scripts/rule-exec.mjs` 的 `ruleTextOf` / `createHash` 口径（已存在）。
- `node:crypto`、`node:fs`，无新增第三方依赖。

## 9 显式假设

以下推断未经用户逐条确认，按 PRD §10 的建议值落为本 spec 的默认口径；用户如否决，按对应条目改 spec 后再进 plan。

| 编号 | 假设 | 来源 |
|---|---|---|
| A1 | rule hash 只覆盖 `rules/<id>.md`，不含题库 / tasks / `FORMAT_SPEC` | PRD §10-D1 建议 |
| A2 | 存量数据走扁平迁移，不清空重跑 | PRD §10-D2 建议 |
| A3 | submissions 只改文件名加 `specVersion--` 前缀，不改 `submissionId` 字段 | PRD §10-D3 建议 |
| A4 | 清空只由显式 `rule-clean --if-rule-changed` 触发，`record` / `judge` 不自动删 | PRD §10-D4 建议 |
| A5 | `round.json` 无写入方，迁移时随轮次目录删除 | PRD §10-D5 建议；检索记录见 PRD 附录 A.1 |
| A6 | testcase 文件名采用仓库既有 `<主题>-design-testcase.md`，而非裸 `testcase.md`（裸名过不了 `npm run doc:name` 的日期前缀判据） | [doc-name.mjs:95-99](file:///d:/Seed/retro-skills/scripts/doc-name.mjs#L95-L99)「`DATE_DIRS.some((d) => under(rel, d))`」 |
| A7 | 不提供 `RULE_CLEAN_FAIL_AFTER` / `RULE_MIGRATE_FAIL_AFTER` 一类故障注入钩子；中断分支由代码审查覆盖 | 避免生产后门；D 类风险见 §8-R6 |

## 10 依据锚汇总

| 主题 | 锚 |
|---|---|
| 四个写入点 | [rule-run.mjs:127](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L127)、[rule-exec.mjs:338](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L338)、[rule-exec.mjs:386](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L386)、[rule-exec.mjs:731](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L731) |
| 目录层级守卫 | [check-exec-submissions.mjs:64-72](file:///d:/Seed/retro-skills/scripts/check-exec-submissions.mjs#L64-L72) |
| 清理遍历 | [rule-clean.mjs:72-94](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L72-L94)、:184-186 |
| 受保护清单 | [rule-clean.mjs:197-208](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L197-L208) |
| 迁移现状 | [rule-run.mjs:466-567](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L466-L567) |
| statusEvidence 路径 | [rule-run.mjs:393](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L393) |
| attempt 重置口径 | [rule-exec.mjs:332-337](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L332-L337) |
| 守卫索引键 | [check-exec-submissions.mjs:40-42](file:///d:/Seed/retro-skills/scripts/check-exec-submissions.mjs#L40-L42) |
| 规则正文读取与 hash 口径 | [rule-exec.mjs:517-523](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L517-L523)、:577-580 |
| 技能资产描述 | [SKILL.md:34-35](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L34-L35)、:143-144 |
