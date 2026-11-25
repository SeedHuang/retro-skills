# spec：rule-eval 一致性与命名治理（runId / 版本前缀 / 报告目录 / 正文矛盾 / 证据口径）

> 状态：待评审（本 spec 与同目录 testcase 作为一件交付物送审）
> 日期：2026-11-25｜来源 PRD：[20261125130630-rule-eval-consistency-and-naming.md](file:///d:/Seed/retro-skills/docs/prd/20261125130630-rule-eval-consistency-and-naming.md)
> 目标读者：rule-eval 的维护者、下一轮执行者、审计席。
> 边界：不含性能与积分优化（见性能 PRD）；不改判分语义（一次通过门、执行度五项、理解度叶子口径）。

术语（首次出现给中文解释）：

- **runId**：一次作答（理解度题 / 执行度任务）的落盘编号，形如 `<题或任务 id>-<序号>`。
- **submissionId**：一次提交的编号，形如 `<taskId>-<executorId>-<两位 attempt>`，同一 run 与提交账双向链接。
- **roundId**：一次评测轮的标识，写在 `run.json` / `submission` / `replay` 的 `roundId` 字段与活动轮指针里。
- **replay（复述）**：另一个会话只看输入、把执行答案逐项读回并比对一致性的动作，每 run 三份独立 `sessionId`。
- **replay-slim**：复述输入从「整条规则（full）」换成「义务清单（slim）」的瘦身记录文件。
- **stale（报告过期）**：状态探针判定「证据比报告新，或报告缺完整模型」时的报告状态。

## 1 背景与目标

### 1.1 背景

一次完整四维评测暴露出三类与性能无关的问题：文件名承担了不该承担的冗余分区（日期、版本号）；正文与工具默认值互相矛盾；证据口径（稳定性 verdict、三上下文、复述派发）没有在报告里固定标注。它们不改变「这轮模型行不行」的结论，却会让下一轮执行者走岔或让报告自相矛盾。

### 1.2 目标（可观察）

1. 新增 run 的文件名不含日期与版本前缀，跨日、跨轮重跑不撞名、不覆盖。
2. 报告目录能按版本聚合，且 `rule-eval-status` 不再对刚按规范收尾的轮报 `stale`。
3. 复述默认输入只有一个口径，技能文字与工具默认值一致。
4. 报告固定写明三处证据软点。
5. 源文件零 BOM（含脚本与工具目录，不只 `.md`）。

## 2 范围与非目标

### 2.1 范围（P0 优先，P1 随后）

| 优先级 | 需求 | 编号 |
|---|---|---|
| P0 | runId 去日期 + 全局 `max+1` 计数（含迁移） | FR-01 |
| P0 | submissions 去版本前缀（含前置与迁移） | FR-02 |
| P0 | 源文件零 BOM 门（`scripts/` `skills/` `tools/`） | FR-03 |
| P0 | `replay-slim.json` 按 `roundId` 隔离 | FR-04 |
| P0 | stale 判据修正 | FR-05 |
| P1 | 复述默认输入口径对齐（默认 full） | FR-06 |
| P1 | 拒收落账措辞对齐 | FR-07 |
| P1 | 派发与预检纪律落文 | FR-08 |
| P1 | 报告固定标注证据软点 | FR-09 |
| P1 | 报告目录三层化 + 版本级 index | FR-10 |

### 2.2 非目标

- 不改判分语义与阈值（一次通过门、执行度五项、理解度叶子口径、SLOW 门）。
- 不改历史报告结论；历史报告目录只识别不迁移（FR-10 仅约束新轮）。
- 不为命名改造回溯改写已封存历史轮的内容（迁移只改文件名与指针字段，不改判定）。
- 不改变整轮耗时与积分；FR-06 只选默认值口径，不新增模型调用（Q2 见 §7）。

## 3 现状与依据锚

以下「现状」均是本仓 `main`（HEAD `661a7ff0d6930c8cff4ec2bd43565463e4507e0b`）实测。

| 编号 | 现状结论 | 依据锚（文件:行 + 原文子串） |
|---|---|---|
| E-01 | 理解度 runId 由「当日计数 + 1」拼日期 | [rule-run.mjs](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L88) `const seq = runs.filter((r) => r.run.runId.startsWith(`${questionId}-${date}-`)).length + 1`；[rule-run.mjs:107](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L107) `runId: `${questionId}-${date}-${String(seq).padStart(2, '0')}`,` |
| E-02 | 执行度 runId 同口径 | [rule-exec.mjs:411](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L411) `const seq = runs.filter((r) => r.run.runId.startsWith(`${taskId}-${date}-`)).length + 1`；[rule-exec.mjs:413](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L413) `runId: `${taskId}-${date}-${String(seq).padStart(2, '0')}`,` |
| E-03 | submissions 文件名带版本前缀 | [rule-exec.mjs:405](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L405) 与 [rule-exec.mjs:457](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L457) `const file = join(subDir, `${specVersion}--${submissionId}.json`)` |
| E-04 | 复述输入默认 full | [rule-exec.mjs:1650](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1650) `const mode = flags.mode ?? 'full'` |
| E-05 | 技能正文说复述方「只看清单」 | [SKILL.md:277](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L277) `复述方只看清单（清单生成失败时回退整条规则）+ 执行答案，不看自证`；[SKILL.md:79](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L79) `派 3 个复述 agent（只看清单 + 答案；清单生成失败时回退整条规则）` |
| E-06 | replay-slim 单一全局文件、无 roundId | [rule-exec.mjs:676](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L676) `export const replaySlimPath = (execDir) => join(execDir, 'replay-slim.json')`；[rule-report.mjs:671](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L671) `const p = join(paths.execution, 'replay-slim.json')` |
| E-07 | stale 判据要求最新目录含全部「完整模型」报告 | [rule-eval-state.mjs:251](file:///d:/Seed/retro-skills/scripts/lib/rule-eval-state.mjs#L251) `if (completeModels.some((model) => !normalized.some((f) => reportFilePattern(model).test(f)))) {` |
| E-08 | BOM 检查只覆盖 `.md` | [check-all.mjs:273](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L273) `const mdFiles = walkFiles(root, { include: /\.md$/, skipDirs: MD_SKIP_DIRS })`；[check-all.mjs:315](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L315) `if (n === 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {` |
| E-09 | 源文件存在 BOM（测试首行 10 个 U+FEFF） | [rule-exec.test.mjs:1](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L1) 行首连续 BOM 字符（`﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿// 执行度测试…`） |
| E-10 | 拒收落账表述并存两类口径 | [SKILL.md:79](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L79) `要素层错误…不写 submissions/、不计 attempt` 与同段 `缺 note 的拒收仍会落账`；[lessons.md:66](file:///d:/Seed/retro-skills/skills/rule-eval/references/lessons.md#L66) `要么在要素层当场拒（不写 submissions/、不计 attempt）`、[lessons.md:68](file:///d:/Seed/retro-skills/skills/rule-eval/references/lessons.md#L68) `缺 note 的 rejected 仍落账并标『缺 --note』` |
| E-11 | 报告目录平铺，带时间戳与 `-four-dim` 后缀 | [rule-report.mjs:539](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L539) `export const reportDirFor = (root, rule, startedAt = new Date()) => join(root, 'docs', 'reports', 'evaluation', 'rule', `${stamp(new Date(startedAt))}-${rule}-four-dim`)` |
| E-12 | 报告模板无证据软点固定行 | [report-template.md](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md)（全文无 `稳定性`/`stability` 固定标注行） |
| E-13 | 「已登记，不等于已审计」已是固定串 | [SKILL.md:149](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L149) `报告固定写「已登记，不等于已审计」，不得宣称已验证真实独立性` |
| E-14 | 日期正则与「不得出现日期目录」断言并存 | [rule-run.test.mjs:572](file:///d:/Seed/retro-skills/scripts/rule-run.test.mjs#L572) `assert.match(rel, /\/understanding\/runs\/DeepSeek-V4\.1-Flash\/C01-\d{8}-\d{2}\.json$/)`；[rule-run.test.mjs:573](file:///d:/Seed/retro-skills/scripts/rule-run.test.mjs#L573) `assert.equal(/\/runs\/\d{8}/.test(rel), false, '不得出现日期目录')` |
| E-15 | `rule-clean --model` 按目录删 run 文件并收集 runId | [rule-clean.mjs:240](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L240) `for (const f of listFiles(mp)) deletedRunIds.add(f.replace(/\.json$/, ''))` |
| E-16 | 复述文件名以 `<runId>-` 前缀匹配 | [rule-exec.mjs:481](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L481) `.filter((e) => e.isFile() && e.name.endsWith('.json') && e.name.startsWith(`${runId}-`))` |

数值口径（2026-11-25 实测）：理解度 run 文件 144、执行度 run 文件 27、复述文件 81、submissions 27；`understanding/runs` 根层另有 `contexts.json`、`fact-c06.json` 两个受保护夹具，故 `*.json` 计数为 146。取数命令：`Get-ChildItem -Recurse -File -Filter *.json tools/docgen/models/rules/jsons | Where-Object { $_.FullName -match '\\understanding\\runs\\' -and $_.Directory.Name -ne 'runs' } | Measure-Object` → `Count = 144`。

## 4 功能设计

### FR-01 runId 去日期，改全局序号

**输入**：任一 `rule-run record`（理解度）或 `rule-exec record`（执行度）提交。
**输出**：`runs/<模型>/<id>-<NN>.json`，文件名不含日期。

规则：

1. `runId` 格式改为 `<qid|tid>-<NN>`；`NN` 为该题/任务在**现存全部 run** 中的最大序号 + 1，`String(n).padStart(2, '0')`（超过 99 位自然升为 3 位，不截断）。
2. 解析序号分两步、先 legacy 后新格式，避免把 `C01-20261120-01` 误读成 `01`：
   - legacy 判定：`^(?<id>.+)-(\d{8})-(\d+)$` → 取第三段为序号；
   - 新格式判定：`^(?<id>.+)-(\d+)$` → 取第二段为序号；
   - 其余形态忽略并记一条 `run-id-unparseable` 偏差（不参与 `max`）。
3. `id` 合法字符集 `[A-Za-z0-9_]+`（现有 qid 形如 `C01`、tid 形如 `T01`），出现其它字符的 run 文件不参与 `max` 且报偏差：`{ kind: "run-id-unparseable", file, at }`，理解度写 `understanding/deviations.json` 的 `items`、执行度写 `execution/deviations.json` 的 `items`（沿用 `lib/deviations.mjs` 的 `appendDeviation`）。
4. 不改：`${runId}-<replayerId>` 复述前缀匹配（E-16）、`findRunFileByRunId` / `findRunAny`、legacy `runs/<日期>/` 目录读取。
5. 只统计能被 `readTaskRuns` / `readRuns` 识别为 run 的文件；同目录内同名但非 run 的占位文件（如 `C01-03.json` 内容为哨兵）不参与 `max`，但会占位——新 run 必须跳到下一个空位，不得覆盖占位文件。

**状态转移**：run 无「序号状态」，只有「已落盘 / 已删除」。**部分删除**时不回填空洞：现存 `01`、`02` 删 `01` 后下一次为 `03`（`max(02)+1`）。**全部删除**后 `max=0`，下一次回到 `01`（旧文件已不存在，不构成覆盖）。两者都不允许覆盖任何现存文件。

**失败面与边界**：

- 文件名碰撞（同 id 同 NN 已存在）→ 选下一个空位，且不得静默覆盖。
- 迁移中同一 `<id>` 出现两个 legacy 同日序号（历史重复）→ 迁移脚本须报错并列出冲突文件，交人工，不自动重排。
- `rule-clean --model` 删掉 01–03 后重跑：`max` 取现存最大 + 1，不再从 1 重号覆盖（修正 E-15 场景）。

#### 4.1 迁移（FR-01）

- 入口：新子命令 `node scripts/rule-run.mjs migrate-run-ids --rule <id> [--dry-run] [--yes]`（与既有 `migrate` 布局迁移分开，避免一命令两职责）。
- 范围：144 理解度 run + 27 执行度 run + 81 复述 + 2 份 manifest 的 `runIds`/`statusEvidence` + 27 份 submission 的 `linkedRunId`（合计 252 个数据文件 + 2 份 manifest）。
- 映射：**不能只去日期**——旧序号是「当日内」计数，`C01-20261124-04` 与 `C01-20261125-04` 去日期后会撞成同一个 `C01-04`。按 `id` 分组、按 `(日期, 旧序号, 路径)` 升序重排为全局 `1..N`，得到唯一新 `runId`；复述文件名 `<legacyRunId>-<replayerId>.json` → `<newRunId>-<replayerId>.json`，文件内 `runId` 字段同步改写（E-16）。
- `--dry-run`：只打印 `rename <from> -> <to>` 与计数，零落盘；`--yes` 才执行。
- 幂等：已是新格式的文件不处理；第二次执行输出 `no-op` 且文件不变。
- 冲突：同一 `<id>` 出现两个 legacy 同日序号（历史重复）→ 迁移中止，列出冲突文件，交人工，不自动重排。
- 等价校验：迁移前后 runId 一一对应（映射唯一、不合并）；每个 `statusEvidence` 指向的 run 存在；失败则整体回滚（先全量校验、后提交，参照 `rule-run.mjs` 既有两阶段迁移 `:627`）。

### FR-02 submissions 去版本前缀

**输入**：`rule-exec record` 的 rejected / accepted 提交。
**输出**：`submissions/<模型>/<submissionId>.json`，版本只留在 JSON 的 `specVersion`。

规则：

1. 落盘文件名去掉 `${specVersion}--` 前缀（E-03 两处）。
2. `submissionId` 仍为 `<taskId>-<executorId>-<attempt>`；`attempt` 按 `(taskId, executorId, specVersion, modelId)` 递增（既有口径）。
3. **前置**：`rule-clean` 增加版本维度；`--init` **与 `--reopen` 同规则**：检测到 `manifest.version` 与 `tasks.json` 的 `version` 不一致时先清旧版本产物。清理前置「git 工作区干净」门。
4. **单活跃版本不变式**：同一 rule 同一模型同一时刻只允许一个 specVersion 的 submissions 共存。理由：`attempt` 跨 specVersion 重置，删前缀后 `<task>-<exec>-01` 可能同名；该不变式保证删前缀后无碰撞。
5. **冲突键**：以 `submissionId`（`<taskId>-<executorId>-<两位 attempt>`）为键，在「同 rule × 同模型 × 全部 specVersion」范围内检测重名；命中即冲突。

**迁移**：入口 `node scripts/rule-exec.mjs migrate-submissions --rule <id> [--dry-run] [--yes]`；把 `submissions/<模型>/<specVersion>--<submissionId>.json` 改为 `<submissionId>.json`；幂等、可重跑；冲突即中止且零改名。

**失败面与边界**：

- 迁移时发现同一 `<submissionId>` 在不同 `specVersion` 下共存 → 迁移中止并列出冲突（违反单活跃版本不变式），交人工先清理再迁。
- git 工作区不干净时 `--init`/`--reopen` 需要清理 → `exit 2`，stderr 固定串 `清理前置失败：git 工作区不干净，请先提交或 stash`，不自动强清。
- rejected 提交仍落盘（与 FR-07 口径一致：落账类拒收留痕）。

### FR-03 源文件零 BOM 门

**输入**：`npm run check`。
**输出**：`scripts/`、`skills/`、`tools/` 下源文件前导字符无 U+FEFF；有则检查失败并点名文件。

规则：

1. 在 `check-all.mjs` ④ 段现有 `.md` BOM 检查（E-08）之外，新增源文件扫描。扫描矩阵如下（根 × 扩展名）：

   | 扫描根 | 扩展名 | 子目录跳过 |
   |---|---|---|
   | `scripts/` | `.mjs .js .cjs .json .md` | `node_modules/` |
   | `skills/` | `.mjs .js .cjs .json .md .css .html .yml .yaml` | `node_modules/`、`assets/` 下的二进制附件 |
   | `tools/` | `.mjs .js .cjs .json .md .css .html .yml .yaml` | `node_modules/` |

2. 判定：文件首 3 字节为 `EF BB BF` 即报错，`<file>:1 文件带 UTF-8 BOM`。
3. 不在扫描根内的目录（`.session/`、`tmp/`、`docs/`、`rules/`）本就不扫描，不列排除项空转；`docs/` 下的历史 sdd 产物与报告不纳入。
4. 「生成物判红」只对落在 `tools/`、`skills/` 扫描根内的生成物成立（如 `tools/docgen/models/**`）；落 `docs/reports/` 的报告不属源文件，不纳入本门。
5. 同步修复现存 BOM：`scripts/rule-exec.test.mjs` 首行（E-09）清零；上线前先跑一次全量扫描列出存量清单。

**失败面与边界**：

- 只读首 3 字节，不整文件读入内存（沿用 E-08 实现方式）。
- 门上线即红时，先按存量清单批量修复再开门，不放宽判定。

### FR-04 replay-slim 状态按轮隔离

**输入**：`replay-input --mode slim` 产出成功后的状态写入；`rule-report` 读取。
**输出**：`replay-slim.json` 以 `roundId` 为键，报告只读本轮记录。

规则：

1. 文件结构改为 `{ "rounds": { "<roundId>": { used, checklistSha, fallback: [] } } }`。
2. 写入（`writeReplaySlim`）与读取（`readReplaySlim`）必须带 `roundId`；`roundId` 取当前活动轮（`safeCurrentRoundId`，参照 `rule-exec.mjs:364` 用法）。
3. 报告（`rule-report.mjs:671` 起的 `replaySlimStats`）只读当前轮键；缺该键 → 按「本轮未启用/未登记」处理。
4. 兼容：读到旧扁平结构（无 `rounds` 键）→ 视为 legacy 全局记录，报告在观察项标 `replay-slim:legacy`，不计入本轮。
5. **`--reopen` 语义**：`--reopen` **新建 `reportDir` 与 `roundId`**（`rule-report.mjs:1059` 注释「新目录 + 指针重置，旧目录零写入」、`:1089` `reportDirFor(root, rule, now)`），旧 `roundId` 键保留、不覆盖。故不存在同键重写。
6. **写入顺序**：先成功生成文本，再写 `replay-slim.json`，最后写 `--dump-input` 文件（沿用现有顺序 `rule-exec.mjs:1681-1686`）。dump 失败不回滚已写状态，作为已知偏差记入报告观察项 `slim-state-before-dump`。

**状态转移**：本轮未记录 → 记录 `used=true`（slim 命中）或 `used=false` + fallback（回退）；`--finish` 后本轮键固化；`--reopen` 因新 `roundId` 而写新键，旧键不动。

**失败面与边界**：

- 同一 `roundId` 多次写入：同轮内以最后一次成功产出为准（后续产出覆盖同轮键）。
- 回退路径（清单生成失败）仍写 `used=false` 并追加 `fallback`（不写 dump，沿用 `rule-exec.mjs:1678-1681` fail-closed）。

### FR-05 stale 判据修正

**输入**：`rule-eval-status --rule <id> [--current-model <m>]`。
**输出**：报告状态 `current` / `stale`，按「本轮模型」判定。

规则：

1. 最新轮目录内存在**本轮模型**的报告即 `current`；`--current-model` 给出时只校验该模型。
2. 未给 `--current-model` 时，从最新轮 `run.json` 的 `modelId` 推断本轮模型；推断不到再退回「全部完整模型齐」的旧判据，输出新增字段 `infer: "legacy"`（推断成功为 `infer: "model"`）。`basis` 仍只表示 `mtime` / `existence` 判据模式，不承载推断语义。
3. 不得靠复制他轮报告凑数：只认最新轮目录内的文件。
4. 保留 `--report-staleness mtime|existence` 两模式（`existence` 只看存在，`mtime` 还要报告不早于证据）。

**失败面与边界**：

- 本轮模型报告缺失但其他模型报告存在 → `stale`（不因「有报告」而误判 current）。
- 最新目录为空 → `stale`（既有行为保留）。
- 迁移/新布局并存时（FR-10），legacy 平铺目录若排序为最新 → 按 legacy 口径识别。

### FR-06 复述默认输入口径

**输入**：`rule-exec replay-input` 的 `--mode` 缺省值 + 技能正文。
**输出**：文字与代码一致。采用 PRD 建议①之外的口径：**默认 full，`--mode slim` 显式启用清单**（代码已是 full，见 E-04）。

规则：

1. 不改代码默认值（保持 `'full'`）。
2. 改正文：`SKILL.md:79`、`SKILL.md:277` 必须出现固定串「复述默认读整条规则；`--mode slim` 才用义务清单；清单生成失败自动回退整条规则」，且删除「复述方只看清单」的独占陈述。
3. 明确「复述方仍不看自证（`selfCheck`）」，保留证据强度描述。

**失败面与边界**：正文与 `--mode` 非法值 exit 2 的描述需一致（`rule-exec.mjs:1651`）。

### FR-07 拒收落账措辞

**规则**：全仓统一为一句话——「**落账类拒收**（`--answer` / precheck：机器项、事实为真、形态、绝对路径）落 `submissions/`、计 attempt、需 `--note` 归因；**包壳/要素层拒收**（`--elements` 指纹缺失或不匹配、`wrapAnswer` 要素错误）不落账、不计 attempt、无需 note」。

改动点：`SKILL.md:79`、`SKILL.md:252`、`lessons.md:66`、`lessons.md:68`。原 E-10 两处不再并列陈述，改为按「是否落账」二分，且正文必须出现固定串「落账类拒收」与「不落账类拒收」。

**失败面与边界**：`--note` 长度上限 200 字符、缺 note 的落账类拒收仍落账并标『缺 --note』（既有行为保留）。

### FR-08 派发与预检纪律

**规则**：

1. agent 直接写要素 / items 产出文件（如 `--elements <file>`），编排方不得转录，避免二次抄写引入偏差。
2. 预检只允许「拒收并退回重判」；不得自动把模型答案对齐到脚本判定（否则复述降为照表填，证据失效）。
3. 失败补步表（`SKILL.md:82` 起）增加一行：「`复述与脚本判定不一致` → 换新 `sessionId` 重派」。

**失败面与边界**：换 `sessionId` 重派仍不一致 → 记归因，不得改判分器迁就。本条是**流程约束**，靠文档 grep + 评审，不由脚本判定（对应 AC-12）。

### FR-09 报告固定标注证据软点

**规则**：`assets/report-template.md` 增加**脚本必出**的固定软点区（占位符由 `rule-report` 填入，AI §6 段只作补充，不得替代）：

1. 固定标签 `证据软点：稳定性判定来源`，正文「三变体 verdict 由编排方登记，非独立会话判定」（Q2 未改来源，见 §7）。
2. 固定标签 `证据软点：单模型三上下文`，正文「三份复述/作答来自同一模型的三个上下文，`已登记` 不等于 `已审计`」（沿用 E-13）。
3. 固定标签 `证据软点：复述派发口径`，正文「复述默认 full / `--mode slim` 显式启用清单」+ 本轮 fallback 条数与版本。

**失败面与边界**：

- 模板缺任一固定标签 → 由 `scripts/rule-report.test.mjs` 断言模板含三条标签，`npm run check`（② 测试段）直接红。
- 运行时渲染结果缺任一标签 → 报告状态写 `INCOMPLETE` 并在 §6.3 点名缺哪条，不得 PASS。

### FR-10 报告目录三层化 + 版本级 index（P1）

**输入**：`rule-report --init` / `--finish`。
**输出**：新轮报告落 `docs/reports/evaluation/rule/<rule>/<version>/<roundId>/`，该 `<version>` 目录下有 `index.md`。

规则：

1. 新轮目录 = `docs/reports/evaluation/rule/<rule>/<version>/<roundId>/`；`<version>` = 本轮 `specVersion`，`<roundId>` = `--init` / `--reopen` 的 `stamp(startedAt)`（`YYYYMMDDHHmmss`，全局唯一且可排序），单模型报告名沿用 `rule-four-dim-report-<model>.md`。`reportDir` 的 basename 仍是 `roundId`，`lib/session.mjs` 取 `roundId` 的方式不变。
2. `index.md` 由 `--finish` 自动生成（挂 `--finish`，不靠人手跑），列出该版本下各轮报告链接与状态。
3. 统一目录发现函数 `reportRoundDirs(root, rule)`：返回两类轮目录——新布局 `<rule>/<version>/<roundId>/`（含 `rule-four-dim-report-*.md` 的目录）与 legacy `<stamp>-<rule>-four-dim/`。`rule-eval-status`、`rule-clean`、`rule-report` 全部改用它，不再各自写 `endsWith('-'+rule+'-four-dim')`。
4. `index.md` 生成算法：读旧 `index.md` → 解析已有 `roundId` 链接 → 按 `roundId` 去重并追加本轮 → 原子写（`index.md.tmp` 后 rename）。旧文件不存在则新建。
5. 历史平铺目录（`<stamp>-<rule>-four-dim`）不迁移、不改名。
6. `rule-clean --reports` 的匹配口径改用第 3 条的统一函数。

**失败面与边界**：

- 同一 `<version>` 多轮并存 → `index.md` 按 `roundId` 去重追加，不覆盖已有轮。
- `index.md` 写入失败 → `--finish` 退出 1，保留旧 `index.md` 不破坏；报告本体已生成则本轮仍标「报告已生成、索引缺失」。
- 旧目录名与新布局混排时，选「最新轮」用 `roundId`（时间戳/可排序序号）而非目录名字典序，避免 `<rule>/...` 与 `<stamp>-...` 排序错乱。

## 5 状态与转移（汇总）

| 对象 | 状态 | 转移条件 | 落点 |
|---|---|---|---|
| run | 已落盘 | `record` 成功 | `runs/<模型>/<id>-<NN>.json` |
| submission | rejected（落账）/ accepted | `record` 判定 | `submissions/<模型>/<submissionId>.json` |
| 包壳拒收 | 不落盘 | 指纹缺失/不匹配 | 仅报告 §6.2 记编排偏差 |
| replay-slim | 本轮未记录 / used=true / used=false+fallback | `replay-input` 成功产出 | `replay-slim.json.rounds[<roundId>]` |
| 报告 | none → active → finished | `--init` / `--finish` / `--abandon` | `<rule>/<version>/<roundId>/`（新）/ legacy 平铺 |
| 报告新鲜度 | current / stale / missing / n/a | 本轮模型报告存在且不早于证据 | `rule-eval-status` 输出 |

## 6 可观察的验收判据

每条都可命令判定；测试用例见 §8 外链。

| AC | 判据（可观察） | 判定方式 |
|---|---|---|
| AC-01 | 同一题连续 `record` 两次，文件名形如 `C01-01.json`、`C01-02.json`，不含 8 位日期 | 目录列名匹配 `^C01-\d{2,}\.json$` 且不匹配 `\d{8}` |
| AC-02 | 现存 `C01-01.json`、`C01-02.json`，删掉 `01` 后重跑，新文件为 `C01-03.json`（部分删除不回填空洞）；全部删除后再 record 为 `C01-01.json`（不覆盖任何现存文件） | 目录列名集合断言（两种场景分别断言） |
| AC-03 | 迁移脚本连跑两次，第二次输出 `no-op`；迁移前后 runId 集合一致；每个 `statusEvidence` 目标存在；不可解析的 run 文件在对应 `deviations.json` 的 `items` 追加 `run-id-unparseable` | 脚本 stdout + 集合比对 + 读 deviations |
| AC-04 | `submissions/<模型>/` 下文件名为 `<submissionId>.json`，无 `--`；JSON 内 `specVersion` 仍在 | 文件名正则 + 读 JSON |
| AC-05 | 放一个首字节 `EF BB BF` 的 `scripts/_tmp_bom.mjs`，`npm run check` 失败并点名该文件；删除后通过；`scripts/rule-exec.test.mjs` 首 3 字节非 `EF BB BF` | 命令退出码 + 十六进制首字节 |
| AC-06 | 轮 A 写 `used=true` 后，轮 B 报告读到的 `used` 为 B 自己的值（未记录时写「本轮未登记」） | 两轮报告对照 |
| AC-07 | 按规范只出本轮模型报告后，`rule-eval-status --rule X --current-model M` 输出 `report: current` | stdout 含 `report: current` |
| AC-08 | `SKILL.md` 含固定串「复述默认读整条规则；`--mode slim` 才用义务清单」，且不再出现「复述方只看清单」的独占陈述；`rule-exec.mjs` 默认值仍为 `'full'` | Grep 固定串命中 + 独占串 0 命中 + 代码读值 |
| AC-09 | `SKILL.md` 与 `lessons.md` 同时出现固定串「落账类拒收」「不落账类拒收」；「要素层…不写 submissions」与「缺 note…仍落账」不再并列于同一规则段 | Grep 固定串 + 人工核对分段 |
| AC-10 | `--finish` 生成的报告含三条固定标签 `证据软点：稳定性判定来源` / `证据软点：单模型三上下文` / `证据软点：复述派发口径` 与「已登记，不等于已审计」 | Grep 报告文件（三条标签各 1 命中） |
| AC-11 | 新轮报告路径匹配 `docs/reports/evaluation/rule/<rule>/<version>/<roundId>/rule-four-dim-report-<model>.md`；该版本目录有 `index.md` 且按 `roundId` 去重含本轮链接 | 路径正则 + 读 `index.md` |
| AC-12 | `SKILL.md` 含三条纪律文本（agent 直写要素文件 / 预检只拒收退回 / 不一致换新 `sessionId` 重派），失败补步表含「复述与脚本判定不一致」行 | Grep 三条关键词分别命中 + 补步表行命中（流程约束，靠评审不靠脚本） |

## 7 依赖、风险、显式假设

### 7.1 依赖

- 既有 spec：[2026-11-23-rule-eval-flat-layout-design.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md)（模型单层布局）、[2026-11-19-replay-slimming-design.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-19-replay-slimming-design.md)（replay-slim）、[2026-11-23-rule-eval-state-probe-design.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md)（状态探针）。
- 测试夹具：[rule-run.test.mjs:572](file:///d:/Seed/retro-skills/scripts/rule-run.test.mjs#L572) 的日期正则需同步；[rule-run.test.mjs:573](file:///d:/Seed/retro-skills/scripts/rule-run.test.mjs#L573) 的「不得出现日期目录」断言与 runId 无关，**不得误删**。

### 7.2 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| runId 改名波及复述文件名与 `runId` 字段 | 漏改导致「复述找不到 run」 | 迁移等价校验 + 全量 `node --test` |
| submissions 去前缀后跨版本同名 | 文件互相覆盖 | 单活跃版本不变式 + 迁移冲突中止 |
| 报告目录三层化后 stale 选最新轮靠字典序 | 误判 latest | 用 `roundId`/时间字段选轮（FR-10 边界） |
| BOM 检查扩到源文件后暴露存量违规 | `npm run check` 由绿转红 | 同批修复 `rule-exec.test.mjs` |
| 迁移非幂等 | 重复执行破坏数据 | 先校验后提交、已迁移跳过 |

### 7.3 显式假设（未经用户确认，评审时逐条确认）

| 假设 | 内容 | 依据 |
|---|---|---|
| A-1 | Q1 复述默认选 **full**，`--mode slim` 显式启用 | PRD §5 Q1 建议；代码已是 full（E-04） |
| A-2 | Q2 稳定性 verdict **仍由编排方登记**，本轮只做报告标注，不改独立会话 | PRD 2.2 P1-3 只要求标注；改来源属另立项 |
| A-3 | Q3 报告目录选 `<rule>/<version>/<roundId>/` 三层 | PRD 2.2 P1-1 + §5 Q3 |
| A-4 | Q4 版本级 `index.md` **挂 `--finish` 自动生成** | PRD §5 Q4 建议 |
| A-5 | 迁移只改文件名与指针字段，不改任何判定值与结论 | PRD 4.2 |
| A-6 | 新 BOM 门纳入 `npm run check` ④ 段，不新开命令 | PRD FR-03 触发点 |
| A-7 | FR-10 只约束新轮；历史平铺目录不迁移、只识别 | PRD 2.3 |

## 8 测试说明（外链，不内联用例）

本 spec 的验收判据（AC-01～AC-12）与失败面由独立编写的 testcase 覆盖，重点测：runId 生成与迁移幂等、submissions 去前缀与跨版本冲突、BOM 门正负例、replay-slim 按轮隔离、stale 判据、正文口径一致性、报告目录与 index、派发纪律文本。

测试用例文件：[2026-11-25-rule-eval-consistency-and-naming-design-testcase.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design-testcase.md)

## 9 五条判据自查（spec-testcase-gate）

| # | 判据 | 状态 |
|---|---|---|
| 1 | 文件存在、与 spec 同目录、命名 `<spec>-testcase.md` | 已核：文件存在且命名符合（testcase 头 `:1-5`） |
| 2 | 编写者独立（senior-sdet，全新上下文，文件头声明） | 已核：testcase `:3-5` 有编写者与独立性声明 |
| 3 | 用例五要素齐、负例与边界 ≥ 正例、覆盖表指回 spec/AC | 已核：testcase `:157-172` 覆盖账；共 65 条（正 19 / 负 18 / 边界 28），负+边界 ≥ 正 |
| 4 | spec 测试节只写测什么/为什么 + 外链 | 本节已满足 |
| 5 | spec 与 testcase 一起送审 | 已核：本文件与 testcase 同目录、同日送审 |
