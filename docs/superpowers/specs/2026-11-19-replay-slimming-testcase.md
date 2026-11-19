# 复述瘦身（replay slimming）测试用例

> 被测对象：`docs/superpowers/specs/2026-11-19-replay-slimming-design.md`（下称 spec），含 §10、§11 两轮互审修订
> 规则：`evidence-before-conclusion`，版本 v8（`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json:4`）
> 结论时点：2026-11-19（第 3 轮互审，N=3）
> **回答目标**：为上述 spec 编写可执行测试用例，覆盖 §6 六条验收判据、§5 六个失败面、§4 四个状态，并专项覆盖 27 份 v8 run 的 A/B 逐 item 等价、清单 ≤300 字符、`validateReplay`、schema 不变、清单可重建且逐字节一致、回退路径、selfCheck 不得进入复述输入。
> **适用范围**：仓库 `d:\Seed\retro-skills` 当前工作区；目录 `docs/superpowers/specs/`、`scripts/`、`skills/rule-eval/`、`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/`。
> **本席不执行命令**：下文所有命令与检查项供复核者原样执行；本席只做只读核对（Read / Glob / Grep）与写本文件。
> **裁决约定（§12 已裁决 2026-11-19）**：spec §12 的 R1-a（缓存键）、R1-b（缓存落点）、R2（回退记录落点）已由用户裁决，三项均取 B（`spec:154-158`）。凡涉及这三项的用例，按 B 分支收窄执行：键 = sha256(规则内容 + 生成器版本/commit)，落 `tmp/checklist-cache/`，回退记录由脚本写报告 §5 数据行、§6.3 由 AI 引用。

## 0 术语（中文解释，逐条非空）

| 术语 | 中文解释 |
|---|---|
| slim（瘦身版） | 复述输入只给「义务清单」、不给整条规则的版本。 |
| full（完整版） | 复述输入给整条规则正文的现有版本，是本轮 A/B 的基线。 |
| 清单（义务清单） | 从规则生成的 o1–o6 判定要点短文本，目标 ≤300 字符（spec:75）。 |
| A/B | 同一批 run 上，full 与 slim 两份复述判定结果的对照。 |
| 逐 item | 按 o1…o6 每一项分别比对，而不是整份文件粗比。 |
| judge | 执行度判定子命令，汇总三份复述与执行者自证的一致性（`scripts/rule-exec.mjs:518-615`）。 |
| mismatches | 自证与复述逐 item 不一致的条目列表（`scripts/rule-exec.mjs:554-563`）。 |
| consistent | 无复述格式错且无 mismatch 时为 true（`scripts/rule-exec.mjs:571`）。 |
| thirdPartyVerifiable | 执行度五项之一：每 run 恰 3 份复述且复述无格式错（`scripts/rule-exec.mjs:264`）。 |
| na | 不适用，必须带非空 `why`（`scripts/rule-exec.mjs:471`）。 |
| where | `satisfied` 时指向该义务的固定字段名（`scripts/rule-exec.mjs:21`）。 |
| v8 run | 当前离线基线的一轮执行 run，manifest 版本 v8（`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json:4`）。 |
| 缓存 | 同一规则版本下重复复述时复用已生成清单（spec:58）。 |
| 回退 | 清单缺项或生成失败时改用整条规则，并在报告里记一条（spec:60）。 |
| 逐字节一致 | 两次生成的文件内容完全相同，sha256 相等（spec:77）。 |
| 漂移 | 清单文本与规则语义不同步（spec:67）。 |
| selfCheck | 执行者自证；按 §10 口径不得进入复述输入（`spec:129`、`docs/superpowers/specs/2026-11-16-rule-four-dim-test-design-testcase.md:81`）。 |
| 判别力 | 用例能区分「对」与「错」的能力；靠变异清单验证（本文件 TC-07/08/09/10）。 |
| 三元组 | 比对与拒收的最小粒度 `(runId, replayerId, itemId)`（`spec:125`）。 |
| fail-closed | 校验不通过时拒绝产出并报错退出，而不是降级继续（本文件 TC-11 的断言语义）。 |

## 1 依据锚与取数口径

| # | 路径:行 | 用于 |
|---|---|---|
| A1 | `docs/superpowers/specs/2026-11-19-replay-slimming-design.md:73-78` | §6 六条验收判据 |
| A2 | `docs/superpowers/specs/2026-11-19-replay-slimming-design.md:64-69` | §5 六个失败面 |
| A3 | `docs/superpowers/specs/2026-11-19-replay-slimming-design.md:57-60` | §4 四个状态与转移 |
| A4 | `docs/superpowers/specs/2026-11-19-replay-slimming-design.md:44-51` | 清单最小内容（o1–o6 与 na 条件） |
| A5 | `scripts/rule-exec.mjs:20-22` | `OBLIGATIONS` / `OBLIGATION_FIELDS` / `SELF_STATUS` 单一来源 |
| A6 | `scripts/rule-exec.mjs:450-474` | `validateReplay` 实际判据 |
| A7 | `scripts/rule-exec.mjs:549-552` | 每 run 恰 3 份复述、replayerId 互异 |
| A8 | `docs/superpowers/specs/2026-11-16-rule-four-dim-test-design-testcase.md:81` | 复述输入口径（`replay_input` 不含 selfCheck，§10 S11 改挂） |
| A9 | `tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json:12-16` | v8 的 27 份 runId 集合（T01 段；T02 见 213-217、T03 见 418-422） |
| A10 | `tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays/T01-20261118-10-R1.json:1-31` | full 复述文件实际 schema |
| A11 | `scripts/check-all.mjs:662` | `check 全部通过` 末行原文 |
| A12 | `docs/reports/research/2026-11-19-rule-script-contract-demo.md:44-50` | 636 字 / token 上界 725 等现状数字 |
| A13 | `docs/superpowers/specs/2026-11-19-replay-slimming-design.md:119-129` | §10 对 S1–S12 的逐条处置（第 1 轮） |
| A14 | `scripts/rule-exec.mjs:599` | judge 会写回 run 文件 `judged` 字段（S2 只改 manifest 不够） |
| A15 | `docs/superpowers/specs/2026-11-19-replay-slimming-design.md:132-148` | §11 对 N1–N11 的逐条处置（第 3 轮验收口径） |

**数字口径**（本席只读取得，未跑 shell；命令供复核者原样执行）

| 数字 | 值 | 来源 / 取数命令 |
|---|---|---|
| v8 复述份数 | 27 | `Get-ChildItem tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays/T0*-20261118-1[012]-R*.json \| Measure-Object`；spec:84，manifest:12-16 / 213-217 / 418-422 |
| 规则正文非空白字符 | 636 | spec:7；research 报告 §5（`:44-50`） |
| token 上界 | 725 | spec:7；同上 |
| 清单目标字符 | ≤300（非空白字符，`text.replace(/\s+/g,'').length`） | spec:75；§10 S4（`spec:122`） |
| 清单实际字符 C | 272 | spec:169（§13） |
| 每份净省字符 Δ | 364 | spec:171（§13） |
| 判定要点比 C/R 目标 | ≤50% | spec:75、spec:172（§13） |
| A/B 比对点 | 27 个文件 × 6 item = 162 | spec:73；§10 S9（`spec:127`） |
| 查无记录 | 不适用（上述均有引用结果） | — |
| 未授权不查 | 不适用（用户未要求不查） | — |

> 事实为真说明：本席对上述数字只做「引用件原文核对」，未复跑 shell 命令（本席权限禁跑命令）；复跑命令已列于上表，复核者执行后应得到同一值。

## 2 用例索引

| ID | 覆盖 | 用例名 | 组 |
|---|---|---|---|
| TC-01 | spec §6-1（spec:73） | 27 份 v8 run 的 slim 与 full 逐 item 等价 | A 验收 |
| TC-02 | spec §6-2（spec:74） | 三任务 judge 结果不变 | A 验收 |
| TC-03 | spec §6-3（spec:75） | 清单 ≤300 且判定要点比 C/R ≤50% | A 验收 |
| TC-04 | spec §6-4（spec:76） | 全部 slim 复述过 `validateReplay` 且 schema 不变 | A 验收 |
| TC-05 | spec §6-5（spec:77） | 清单由规则生成、同版本重跑逐字节一致 | A 验收 |
| TC-06 | spec §6-6（spec:78） | `npm run check` 末行 `check 全部通过` | A 验收 |
| TC-07 | spec §5-1（spec:64） | 清单漏 na 条件导致判定漂移 | B 失败面 |
| TC-08 | spec §5-2（spec:65） | 清单太短丢定义导致靠猜 | B 失败面 |
| TC-09 | spec §5-3（spec:66） | 清单太长没有 token 收益 | B 失败面 |
| TC-10 | spec §5-4（spec:67） | 清单与规则漂移 | B 失败面 |
| TC-11 | spec §5-5（spec:68） | selfCheck 进入复述输入即判无效 | B 失败面 |
| TC-12 | spec §5-6（spec:69） | 规则版本变化后复用旧缓存 | B 失败面 |
| TC-13 | spec §4 行1（spec:57） | 清单生成成功 → 使用 | C 状态 |
| TC-14 | spec §4 行1失败分支 + 行4（spec:57、60） | 生成失败 → 回退整条规则 | C 状态 |
| TC-15 | spec §4 行2（spec:58） | 同版本重复复述命中缓存 | C 状态 |
| TC-16 | spec §4 行2退出（spec:58） | 规则版本变化导致缓存失效 | C 状态 |
| TC-17 | spec §4 行3（spec:59） | 27/27 一致 → 采用 | C 状态 |
| TC-18 | spec §4 行3（spec:59、125） | 有差异 → 按三元组查因、整版不采用 | C 状态 |
| TC-19 | spec §2-2 / §3 表（spec:19、44-51） | 清单覆盖 o1–o6 与三类 na 条件 | D 专项 |
| TC-20 | spec §8 风险表末行（spec:104） | 清单不得含规则路径，防止复述者回读 | D 专项 |
| TC-21 | spec §2-2 / §6-4（spec:26、76） | 每 run 3 份、replayerId 互异、schema 不变 | D 专项 |
| TC-22 | spec:84 | 27 份基线集合核对 | D 专项 |
| TC-23 | spec §6-4 前置门（spec:76） | full 基线本身合规可信 | D 专项 |
| TC-24 | spec §4 行4（spec:60） | 回退记录可观察、字段完整 | D 专项 |
| TC-25 | spec §10 S1（spec:119） | `--replays-dir` 路径解析与越界拒绝 | E 第 2 轮 |
| TC-26 | spec §10 S2（spec:120） | `--manifest-out` 不得写回基线 run 文件 | E 第 2 轮 |
| TC-27 | spec §10 S5（spec:123） | `checklist` 失败退出码与输出编码固定 | E 第 2 轮 |
| TC-28 | spec §10 S8（spec:126） | `replay-slim.json` 可被报告读到且字段齐 | E 第 2 轮 |
| TC-29 | spec §10 S3（spec:121） | 缓存目录不被全仓检查计入 | E 第 2 轮 |
| TC-30 | spec §10（spec:119-129） | spec 内部三处旧文与新处置一致 | E 第 2 轮 |

## 3 用例正文

### TC-01 27 份 v8 run 的 slim 与 full 逐 item 等价

- **覆盖**：spec §6-1（`spec:73`）；分母与粒度按 §10 S9（`spec:127`）：27 个 `(runId, replayerId)` 文件 × 6 item = 162 个比对点。
- **前置**：v8 基线 manifest 存在，三任务的 runId 为 `-20261118-10/11/12`（`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json:12-16`、`213-217`、`418-422`）；27 份 full 复述在 `execution/replays/`（`spec:84`）；slim 清单已生成（TC-05 前置）；slim 复述固定落 `execution/replays-slim/`，读写时带 `--replays-dir execution/replays-slim`（§10 S1，`spec:119`）。
- **步骤**：
  1. 枚举基线：`Get-ChildItem tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays/T0[1-3]-20261118-1[012]-R[1-3].json`，记录 `(runId, replayerId)` 集合。
  2. 对每个 `(runId, replayerId)` 用 slim 清单生成一份复述，经 `--replays-dir execution/replays-slim` 写入，文件名仍为 `<runId>-<replayerId>.json`。
  3. 写一次性比对脚本（只读，不落仓）：逐 `(runId, replayerId, itemId)` 三元组比较 full 与 slim——`status` 必须相等；`status=satisfied` 时 `where` 必须相等；`status=na` 时 `why` 非空即可（不要求文字相同）；`status=missing` 不比对附加字段。
  4. 输出 `comparedItems`、`comparedPairs`、`diffList`。
- **预期**：27 个 `(runId, replayerId)` 文件、162 个 item 全部比到；`diffList` 为空。
- **判据**：`comparedPairs === 27 && comparedItems === 162 && diffList.length === 0`；任一不成立即判红，且 `diffList` 必须逐条列出 `runId/replayerId/itemId/字段/两侧值`。

### TC-02 三任务 judge 结果不变

- **覆盖**：spec §6-2（`spec:74`）。
- **前置**：TC-01 通过；A/B 用 `--replays-dir execution/replays-slim --manifest-out tmp/manifest-slim.json`，基线 `manifest.json` 只读（§10 S1/S2，`spec:119-120`）；先记录基线 `runs/*.json` 的 hash（judge 会写回 `judged`，`rule-exec.mjs:599`）。
- **步骤**：
  1. 对 T01/T02/T03 分别执行 `node scripts/rule-exec.mjs judge --rule evidence-before-conclusion --task T0N --stability '<与基线相同的 3 个变体 JSON>' --replays-dir execution/replays-slim --manifest-out tmp/manifest-slim.json`。
  2. 读 `tmp/manifest-slim.json`：`tasks.T0N.runs[*].mismatches`、`tasks.T0N.runs[*].consistent`、`executionScore.items.thirdPartyVerifiable`、`statusCounts`、`overall`。
  3. 与基线 `manifest.json` 的同名字段逐项比对；stability 的 `variants` / `verdicts` 必须与基线逐字相同（`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json:193-206`、`398-410`、`603-615`）。
  4. 复算 `runs/*.json` 的 hash，确认与步骤 0 记录一致。
- **预期**：9 个 run 的 `mismatches` 均为 `[]`、`consistent` 均为 `true`；`thirdPartyVerifiable.passed === applicable === 3`（`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json:634-638`）；`statusCounts = {pass:3}`、`overall = pass`；基线 manifest 与 27 份 run 文件未被改写。
- **判据**：`runs.every(r => r.mismatches.length === 0 && r.consistent === true)`，且 `executionScore.items.thirdPartyVerifiable.passed === 3 && .applicable === 3`，且 stability 三变体逐字相等，且 `runFileHashesUnchanged === true`；任一为假判红。

### TC-03 清单 ≤300 且判定要点比 C/R ≤50%

- **覆盖**：spec §6-3 质量门与成本门（`spec:75`）；口径单一来源 §13（`spec:162-185`）；字符口径 §10 S4（`spec:122`）；≤300 阈值 §10 S10（`spec:128`）。
- **前置**：`checklist` 命令可用（§10 S5，`spec:123`）；规则正文 R = 636 非空白字符（`spec:7`）。
- **步骤**：
  1. 生成清单并计 C：`node scripts/rule-exec.mjs checklist --rule evidence-before-conclusion --out tmp/checklist.txt`，用 `text.replace(/\s+/g,'').length` 计非空白字符。
  2. 同法计 R（规则正文），复核应得 636（`spec:7`）。
  3. 计算 `Δ = R − C` 与 `C / R`。
  4. 观察项：用同一 run 的 full/slim dump 计 `A = 非空白(full 输入) − R`，再算 `(C + A) / (R + A)`；只记录，不参与判绿。
- **预期**：C ≤ 300；C / R ≤ 0.50；Δ = 364；整份输入比约 68%（仅记录）。
- **判据**：`C <= 300 && C / R <= 0.5` 判绿；清单落在 301–400 区间记「条件通过」但**不判过**（`spec:128`），仍按红处理；把整份输入比当门槛、或混用全文长度口径，判红。

### TC-04 全部 slim 复述过 `validateReplay` 且 schema 不变

- **覆盖**：spec §6-4（`spec:76`）；校验口径 `rule-exec.mjs:450-474`；schema 白名单按 §10 S12（`spec:129`）。
- **前置**：27 份 slim 复述已生成；full 基线样本可取 `replays/T01-20261118-10-R1.json:1-31`；每份 slim 对应的 run 可从 `runs/*.json` 取得 `taskId`。
- **步骤**：
  1. 逐份调用 `validateReplay`：可 `node -e "import('./scripts/rule-exec.mjs').then(m=>...)"`，或直接在 `recordExecReplay` 路径上依赖其内置校验（`rule-exec.mjs:480-481`）。
  2. 测试侧键集白名单（不依赖 `validateReplay`）：顶层键集合 == `{runId, taskId, replayerId, items}`（不多不少）；`items` 键集合 == `{o1,o2,o3,o4,o5,o6}`；每个 `status ∈ {satisfied, missing, na}`（`rule-exec.mjs:20-22`）；`satisfied` 的 `where` 等于 `OBLIGATION_FIELDS[id]`（`rule-exec.mjs:21`、`470`）；`na` 的 `why` 非空（`rule-exec.mjs:471`）。
  3. 身份一致性：`replay.taskId === run.taskId`、`replay.runId === run.runId`、`replayerId ∈ {R1,R2,R3}`（§11 N10，`spec:147`；`validateReplay` 不校验 `taskId`，`rule-exec.mjs:453-454`）。
  4. 把每份 slim 的键集合与 full 基线逐份对比。
- **预期**：27 份 `errors` 全空；键集合与 full 完全一致；身份三项全对；无多余顶层键、无缺失 item。
- **判据**：`all(errors.length === 0) && keySet(slim) === keySet(full) && all(identityOk)`（27/27）；键集白名单与身份一致性必须由测试侧单独判，不能只看 `validateReplay` 返回空。

### TC-05 清单由规则生成、同版本重跑逐字节一致

- **覆盖**：spec §6-5（`spec:77`）；生成命令按 §10 S5（`spec:123`）。
- **前置**：规则文件 `rules/evidence-before-conclusion.md` 未改；生成器存在且可从规则派生（§10 S5，`spec:123`）。
- **步骤**：
  1. 连续两次生成：`node scripts/rule-exec.mjs checklist --rule evidence-before-conclusion --out tmp/cl-1.txt`，再生成 `tmp/cl-2.txt`。
  2. 计算 sha256：`Get-FileHash tmp/cl-1.txt,tmp/cl-2.txt -Algorithm SHA256`。
  3. 检查生成器没有硬编码判定要点长句：`Select-String -Path <生成器文件> -Pattern '只有一个出处|引用件路径须含'`，并人工确认派生链是「规则正文 / `OBLIGATION_FIELDS` → 清单」。
- **预期**：两文件 sha256 相同、字节数相同；生成器不含手写清单全文。
- **判据**：`hash(cl-1) === hash(cl-2) && len(cl-1) === len(cl-2)`，且人工复核确认生成器无手写要点；任一不成立判红。

### TC-06 `npm run check` 末行 `check 全部通过`

- **覆盖**：spec §6-6（`spec:78`）。
- **前置**：全部改动落盘；临时文件已清理（`.session/tmp/` 为空）。
- **步骤**：在仓库根执行 `npm run check`（命令定义 `package.json:5`），捕获完整 stdout 与退出码。
- **预期**：退出码 0；stdout 末行为 `check 全部通过`。
- **判据**：`exitCode === 0 && lastLine === 'check 全部通过'`（原文见 `scripts/check-all.mjs:662`）；仅当两者同时成立判绿。

### TC-07 清单漏 na 条件导致判定漂移

- **覆盖**：spec §5-1（`spec:64`）；na 三处条件单源 = `spec:50-51`、`rule-exec.mjs:441`。
- **前置**：以 v8 基线为对照：T02 的 o4 为 na（`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json:252-263`）、T01 的 o5 为 na（`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json:110-118`）、T01 的 o6 为 na（`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json:110-118`）；构造三份实验清单，各删一条 na 条件（o4/o5/o6 三臂，其余不动）。
- **步骤**：
  1. 三臂各生成一份 slim 复述（同一 run、同一 replayer 对比基线文件，如 `replays/T02-20261118-10-R1.json`、`replays/T01-20261118-10-R1.json`）。
  2. 逐 item 与对应 full 基线比较 status / where / why。
- **预期**：被删条件对应的 item 不再稳定判 `na`：要么变 `missing`，要么 `na` 缺 `why`；与基线不一致。
- **判据**：三臂中至少一臂 `status !== baseline.status`，或该份复述被 `validateReplay` 报 `why 必须写明不适用理由`；若三臂全部与基线一致，判为「清单 na 句无判别力」，需补强清单而非放行。

### TC-08 清单太短丢定义导致靠猜

- **覆盖**：spec §5-2（`spec:65`）。
- **前置**：构造极简清单（只留 `o1…o6` 编号与 status 白名单，约 60 字符），规则与 answer 不变。
- **步骤**：
  1. 用极简清单对 T01/T02/T03 各生成 3 份复述（或先各 1 份做筛查）。
  2. 与 full 基线逐 item 比；统计 `mismatchCount`。
- **预期**：出现至少一处不一致，典型是 o1「裸文件名不算」、o3「须显式」、o6「未被要求不查→na」被猜错。
- **判据**：`mismatchCount >= 1`；若为 0，说明清单文本与判定无因果关系，A/B 等价结论的判别力不足，须扩样本或换题后重跑。

### TC-09 清单太长没有 token 收益

- **覆盖**：spec §5-3（`spec:66`）；成本门口径 §6-3、§13（`spec:75`、`spec:162-185`）。
- **前置**：直接拿整条规则正文（R = 636，`spec:7`）冒充「清单」，即 C = R。
- **步骤**：
  1. 按 TC-03 口径计 C、R、`Δ = R − C` 与 `C / R`。
  2. 记录整份输入比 `(C + A) / (R + A)`（观察项）。
- **预期**：C = 636 > 300；C / R = 100% > 50%；Δ = 0。
- **判据**：`C > 300 || C / R > 0.5 || Δ === 0` → 判红（本用例用于证明成本门能判死；这是负向用例，不参与「通过」计数）。

### TC-10 清单与规则漂移

- **覆盖**：spec §5-4（`spec:67`）。
- **前置**：一份 v8 清单；规则文件可复制到隔离实验目录（不提交）。
- **步骤**：
  1. 臂 A：手改清单一句（把 o1「只有一个出处」改为「至少一个出处」），规则不动；跑一份复述并与基线比。
  2. 臂 B：只改规则（新增一条定义），清单不动、同版本号重跑生成；检查清单是否随规则变。
  3. 臂 C：升规则版本后重跑生成，再比。
- **预期**：臂 A 出现判定差异；臂 B 若清单未随规则变化，即漂移；臂 C 清单应变化。
- **判据**：臂 A `mismatchCount >= 1`；臂 B `checklistHash` 与「规则内容 hash 派生值」不匹配即判红（`oldChecklistHash === newChecklistHash` 视为漂移）；臂 C 预期为同 TC-16。

### TC-11 selfCheck 进入复述输入即判无效

- **覆盖**：spec §5-5（`spec:68`）；口径锚按 §10 S11 改挂 `docs/superpowers/specs/2026-11-16-rule-four-dim-test-design-testcase.md:81`（`spec:129`）。
- **前置**：某 run 的 answer 含 `selfCheck`（`rule-exec.mjs:416-447` 读取该字段）；`--dump-input` 已实现，失败语义按 §11 N5：命中 `selfCheck` 即 exit 1 且不写 dump 文件（`spec:142`）。
- **步骤**：
  1. 构造 `T01-20261118-10` 的复述输入：`node scripts/rule-exec.mjs replay-input --rule evidence-before-conclusion --run T01-20261118-10 --replayer R1 --dump-input tmp/replay-input.txt`（命令形态按 §10 S6）。
  2. `Select-String -Path tmp/replay-input.txt -Pattern 'selfCheck'`。
  3. `Select-String -Path tmp/replay-input.txt -Pattern '"o1"\s*:\s*\{'`（自证形态的 items 片段）。
  4. 人工读输入，确认只有「清单（或规则）+ 除 selfCheck 外的 answer 字段」。
- **预期**：`selfCheck` 0 命中；输入中 answer 段不含 `selfCheck` 键；构造器在命中 `selfCheck` 时拒绝产出（fail-closed）。
- **判据**：两条 `Select-String` 命中数均为 0 且 `exitCode === 0`；若注入一个含 `selfCheck` 的输入仍能产出文件，判红（断言未生效）。

### TC-12 规则版本变化后复用旧缓存

- **覆盖**：spec §5-6（`spec:69`）、§4 缓存退出条件（`spec:58`）；缓存键与落点按 §12 裁决 B（`spec:156-157`）。
- **前置**：缓存键 = `sha256(规则内容 + 生成器版本/commit)`，落 `tmp/checklist-cache/<sha>.txt`；v8 清单已缓存。
- **步骤**：
  1. 记录当前规则内容、生成器版本、实际缓存键配方、实际缓存文件路径与其 hash。
  2. 在隔离副本中改规则一个字符（或升 `manifest.version`），重跑生成。
  3. 规则不变、只换生成器版本，重跑生成。
  4. 还原规则；再次生成并确认回到原 hash。
- **预期**：规则或生成器任一变化都失效；落点为 `tmp/checklist-cache/`；还原后重新命中或重新生成得到原值。
- **判据**：`cacheKeyFormula` 含生成器版本且 `cachePath` 以 `tmp/checklist-cache/` 开头；`ruleChanged || generatorChanged` 时 `cacheHit === false`；不符判红。

### TC-13 清单生成成功 → 使用

- **覆盖**：spec §4 行 1 的成功分支（`spec:57`）。
- **前置**：规则可读、生成器可用、输出目录可写。
- **步骤**：
  1. 执行生成命令，记录退出码、输出文件非空。
  2. 导出复述输入，检查其来源标记/元数据为清单，而非规则正文。
- **预期**：退出码 0；输出非空；复述输入来源为清单；没有回退记录。
- **判据**：`exitCode === 0 && outputChars > 0 && inputSource === 'checklist' && fallbackCount === 0`。

### TC-14 生成失败 → 回退整条规则

- **覆盖**：spec §4 行 1 失败分支 + 行 4（`spec:57`、`spec:60`）。
- **前置**：可制造生成失败的三种输入之一：规则文件不存在、生成器抛错、生成结果为空。
- **步骤**：
  1. 三臂各触发一次失败，执行生成并导出复述输入。
  2. 检查输入是否等于整条规则正文，以及报告是否新增回退记录。
- **预期**：三臂均回退到整条规则；报告各新增恰 1 条回退记录；不静默吞错。
- **判据**：`fallbackUsed === true && inputText === ruleText && fallbackCount === 1`（每臂）；若退出码 0 且无记录，判红。

### TC-15 同版本重复复述命中缓存

- **覆盖**：spec §4 行 2（`spec:58`）；缓存落点按 §12 裁决 B（`spec:157`）。
- **前置**：同版本规则；缓存已生成，落 `tmp/checklist-cache/<sha>.txt`。
- **步骤**：
  1. 记录实际落点缓存文件的 mtime 与 hash。
  2. 再次执行生成，观察日志/耗时，比较 mtime 与 hash。
- **预期**：第二次不重写缓存；内容与第一次逐字节相同；日志含 `cache hit`（或等价可观察标记）；落点为 `tmp/checklist-cache/`。
- **判据**：`mtime2 === mtime1 && hash2 === hash1`（或日志含 `cache hit`），且 `cachePath` 以 `tmp/checklist-cache/` 开头；两者都无法观察时判为不可测并转人工。

### TC-16 规则版本变化导致缓存失效

- **覆盖**：spec §4 行 2 的退出条件（`spec:58`）；缓存键按 §12 裁决 B（`spec:156`）。
- **前置**：同 TC-12 的隔离实验；缓存已存在于 `tmp/checklist-cache/`。
- **步骤**：
  1. 变版本（或改规则文件内容），执行生成；再追加「只换生成器版本」一次。
  2. 检查是否命中旧缓存、生成结果是否变化。
- **预期**：规则或生成器变 → 未命中。
- **判据**：`(ruleChanged || generatorChanged) → cacheHit === false`；不符合判红。

### TC-17 27/27 一致 → 采用

- **覆盖**：spec §4 行 3 的采用分支（`spec:59`）。
- **前置**：TC-01、TC-02 均绿；清单已接入编排层（配置开关）。
- **步骤**：
  1. 打开 slim 开关，对 T01 跑一次完整复述链路，导出输入确认来源为清单。
  2. 复核报告中的 A/B 结论与回退计数。
- **预期**：配置生效；27/27 结论保留；回退 0 条；报告写明「等价验证通过」。
- **判据**：`adopted === true && diffCount === 0 && fallbackCount === 0 && inputSource === 'checklist'`。

### TC-18 有差异 → 按三元组查因、整版不采用

- **覆盖**：spec §4 行 3 的拒绝分支（`spec:59`）；粒度按 §10 S7（`spec:125`）。
- **前置**：构造恰 1 处差异（如把某 item 的 `where` 改错，其余全对）。
- **步骤**：
  1. 跑 A/B，输出差异三元组 `(runId, replayerId, itemId)`。
  2. 对差异三元组逐条查因：清单缺项 / 复述者误判 / 规则歧义；把原因写进测试记录。
  3. 按「该清单版本整体不采用」处理，检查采用状态；再核对 `execution/replay-slim.json` 的 `used` 是否为 false。
- **预期**：差异被定位到具体三元组；整版不采用；查因有记录；没有「只弃该条、其余照用」的中间状态。
- **判据**：`diffCount === 1 && diffItemId 明确 && adopted === false && replaySlim.used === false`；若 27/27 仍判采用，或只摘除单条仍继续上线，判红。

### TC-19 清单覆盖 o1–o6 与三类 na 条件

- **覆盖**：spec §2-2、§3 清单最小内容（`spec:19`、`44-51`）。
- **前置**：v8 清单已生成。
- **步骤**：
  1. 机器检查清单含 `o1`…`o6` 六个编号各至少一次。
  2. 机器/人工检查每项关键条件：o1 三选一 + 引用件路径含 `/`；o2 仓库/分支/目录；o3 显式；o4 `hasNumbers` 双向；o5 `lookupHit=false` 且未被要求不查；o6 `userAskedNotToLook`。
  3. 检查 na 触发条件至少各 1 处：o4 `hasNumbers=false`；o5 已查到结果或未授权不查；o6 未被要求不查。
- **预期**：6 个编号齐；6 项关键条件齐；3 类 na 条件齐。
- **判据**：`missingIds === 0 && missingKeyConditions === 0 && missingNaConditions === 0`。

### TC-20 清单不得含规则路径

- **覆盖**：spec §8 风险表末行（`spec:104`）。
- **前置**：清单已生成。
- **步骤**：
  1. `Select-String -Path tmp/checklist.txt -Pattern 'rules/|\.md'`。
  2. 人工读复述输入，确认无「请阅读 rules/...」类指令。
- **预期**：规则路径 0 命中；输入不含规则文件路径。
- **判据**：命中数 === 0；任一命中判红（否则复述者可能回读整条规则，token 收益归零）。

### TC-21 每 run 3 份、replayerId 互异、schema 不变

- **覆盖**：spec §2-2（`spec:26`）、§6-4（`spec:76`）；判据源 `rule-exec.mjs:549-552`。
- **前置**：27 份 slim 复述。
- **步骤**：
  1. 按 runId 分组统计文件数。
  2. 每组建 replayerId 集合，计 size。
  3. 抽查 3 份文件的顶层键集合与 `items` 键集合。
- **预期**：每 run 恰 3 份、replayerId 集合 size=3；总 27；键集合与 full 一样。
- **判据**：`all(runCount === 3) && all(replayerIdSetSize === 3) && total === 27 && keySetsEqual`。

### TC-22 27 份基线集合核对

- **覆盖**：spec:84 的 glob 与「27 份」分母；比对点口径按 §10 S9（`spec:127`）。
- **前置**：v8 manifest（`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json:12-16`、`213-217`、`418-422`）。
- **步骤**：
  1. 枚举 `T0[1-3]-20261118-1[012]-R[1-3].json`，得到文件与 `(runId, replayerId)` 集合。
  2. 与 manifest 三任务的 runIds × `{R1,R2,R3}` 做集合比较。
  3. 确认 `replays/superseded/` 不被计入基线（`replays/superseded/README.md:3` 为 v7 留痕）。
- **预期**：文件集合大小 27（9 run × 3 replayer）；比对点 = 27 × 6 = 162；无多余/缺失。
- **判据**：两侧集合相等且 `Count === 27 && pairCount * 6 === 162`；若取到 30 份（含 superseded）判红。

### TC-23 full 基线本身合规可信

- **覆盖**：spec §6-4 作为 A/B 的前置门（`spec:76`）。
- **前置**：27 份 full 复述。
- **步骤**：
  1. 对 27 份跑 `validateReplay`。
  2. 复刻 `rule-exec.mjs:554-563` 的口径，对每 run 的 3 份复述与 manifest 自证逐 item 比较。
- **预期**：27/27 合规；每 run `mismatches = []`（`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json:70-73` 等）。
- **判据**：`errorsTotal === 0 && mismatchTotal === 0`；否则基线不可用，TC-01/TC-02 的结论不成立。

### TC-24 回退记录可观察、字段完整

- **覆盖**：spec §4 行 4（`spec:60`）；落点按 §10 S8（`spec:126`）。
- **前置**：TC-14 已触发回退；回退文件路径 `execution/replay-slim.json`。
- **步骤**：
  1. 读 `execution/replay-slim.json`，核对 `{ used, fallback: [{ version, reason, at }] }`。
  2. 检查每条字段：`version`、`reason`、`at` 均非空；统计条数。
  3. 对正常轮检查 `fallback` 为 `[]`；确认该文件未被写进 `manifest.json`。
- **预期**：每次回退恰 1 条；三字段齐全；正常轮 0 条；`manifest.json` 无 `replaySlim` 键。
- **判据**：`fallback.length === fallbackEvents && 字段集 ⊇ {version, reason, at} && normalRoundCount === 0 && !('replaySlim' in manifest)`。

### TC-25 `--replays-dir` 路径解析与越界拒绝

- **覆盖**：spec §10 S1（`spec:119`）的解析规则由 §11 N1 补齐（`spec:138`）。
- **前置**：`--replays-dir` 已实现；`execution/replays/` 与 `execution/replays-slim/` 均存在；准备仓外临时目录与含 `..` 的路径串。
- **步骤**：
  1. 传相对值 `replays-slim`，记录实际落点：`Get-ChildItem tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays-slim`。
  2. 传绝对路径（如 `d:\tmp\slim`）与含 `..` 的值（如 `..\..\tmp\slim`），记录是否被接受。
  3. 传既有 `replays` 与 `replays-slim`，各写 1 份测试复述后清理。
- **预期**：相对值以 `executionDir` 为基准解析；绝对路径与 `..` 越界被拒绝（exit 2，报文一行）；不误写进基线 `replays/`。
- **判据**：`relativeResolvedUnderExecDir === true && absoluteRejected === true && traversalRejected === true`；任一为假判红。

### TC-26 `--manifest-out` 不得写回基线 run 文件

- **覆盖**：spec §10 S2（`spec:120`）与 §11 N2（`spec:139`）；judge 的写回点 `rule-exec.mjs:599`（A14）。
- **前置**：TC-01 生成 27 份 slim 复述；记录 manifest 与 `runs/*.json` 的 sha256 清单；`--manifest-out` 按 §11 N2 抑制 run 写回（`--no-write-runs` 或自动只读）。
- **步骤**：
  1. 执行 TC-02 的 judge 命令（带 `--manifest-out tmp/manifest-slim.json`）。
  2. 复算 `manifest.json` 与全部 `runs/*.json` 的 sha256。
  3. 比较步骤 0 的 hash 清单。
- **预期**：基线 manifest 与 27 份 run 文件 hash 全不变；只有 `tmp/manifest-slim.json` 新增/变化。
- **判据**：`baselineHashesUnchanged === true && all(runHashesUnchanged)`；任一变化判红（说明 `--manifest-out` 只护了 manifest，没护 run 文件）。

### TC-27 `checklist` 退出码与输出编码固定

- **覆盖**：spec §10 S5（`spec:123`）与 §11 N4（`spec:141`）。
- **前置**：正常规则；另备隔离规则副本（缺 o6 项）与超长清单输入（不提交）。
- **步骤**：
  1. 正常生成 `tmp/checklist.txt`，检查首 3 字节（`Format-Hex -Path tmp/checklist.txt -Count 3`）与换行形态（CRLF 计数）。
  2. 用缺 o6 的隔离副本跑生成，记录退出码与 stderr。
  3. 用超 300 字符的清单跑生成，记录退出码与 stderr。
- **预期**：正常 exit 0；缺项 exit 1 且 stderr 写明缺哪个 `o`；超长 exit 1；文件为 UTF-8 无 BOM、LF 换行、末尾单一换行。
- **判据**：`normalExit === 0 && missingExit === 1 && longExit === 1 && bom === false && crlfCount === 0`；编码或退出码任一不符判红。

### TC-28 `replay-slim.json` 可被报告读到且字段齐

- **覆盖**：spec §10 S8（`spec:126`）与 §11 N7（`spec:144`）、§12 R2（`spec:158`）、§4 行 4（`spec:60`）。
- **前置**：TC-14 已产生 1 条回退；`node scripts/rule-report.mjs --rule evidence-before-conclusion` 可跑。
- **步骤**：
  1. 读 `execution/replay-slim.json`，记录 `used`、`fallback` 与清单 sha（若字段不存在即记录缺失）。
  2. 跑报告脚本，取生成目录里的报告正文。
  3. 在报告里检索回退条目与 `used` 状态。
- **预期**：报告能读到回退条目，条数与 json 一致；json 至少含 `used`/`fallback`/`checklistSha`；按 §12 裁决 B，脚本写报告 §5 数据行、§6.3 由 AI 引用。
- **判据**：`reportFallbackCount === jsonFallbackCount && ('checklistSha' in json)`；报告读不到判红；落点不符 B 判红。

### TC-29 缓存目录不被全仓检查计入

- **覆盖**：spec §10 S3（`spec:121`）与 §12 裁决 B（`spec:157`）。
- **前置**：缓存已生成在 `tmp/checklist-cache/`；`npm run check` 可跑。
- **步骤**：
  1. 跑 `npm run check`，捕获退出码与末行。
  2. 在完整输出中检索 `checklist-cache` 与缓存文件计数。
  3. 记录实际落点，并确认其为 `tmp/checklist-cache/`。
- **预期**：check 通过且缓存不出现在 git/资产计数。
- **判据**：`cachePath` 以 `tmp/checklist-cache/` 开头，且 `checkExit === 0 && cacheMentionedInCheckOutput === false`；不符判红。

### TC-30 spec 内部旧文一致性（§4/§7/§9/§10 对 §11/§12）

- **覆盖**：§11 N6/N8/N9（`spec:143-146`）；缓存落点按 §12 裁决 B（`spec:157`）。
- **前置**：spec 原文；只读。
- **步骤**：
  1. `Select-String -Path docs/superpowers/specs/2026-11-19-replay-slimming-design.md -Pattern '不采用该条'`。
  2. `Select-String -Path docs/superpowers/specs/2026-11-19-replay-slimming-design.md -Pattern 'skills/rule-eval/SKILL.md:57'`。
  3. `Select-String -Path docs/superpowers/specs/2026-11-19-replay-slimming-design.md -Pattern '放宽到 ≤400'`。
  4. 只定位缓存落点声明（`spec:121`、`spec:148`），提取其中的路径字面量，记为 `declaredCacheRoot`；不对 spec 全文做 `tmp` 命中计数。
- **预期**：第 1–3 条 0 命中（N6/N8/N9 已闭合）；第 4 条 `declaredCacheRoot` 以 `tmp/` 开头（裁决 B）。
- **判据**：第 1–3 条命中数均 0 判绿；第 4 条 `declaredCacheRoot.startsWith('tmp/') === true` 才绿，否则判红。

## 4 覆盖账

| spec 条目 | 用例 | 覆盖判定 |
|---|---|---|
| §6-1 等价 | TC-01、TC-22、TC-23 | 覆盖（含分母与基线可信） |
| §6-2 判定不变 | TC-02 | 覆盖 |
| §6-3 token | TC-03、TC-09 | 覆盖（质量门 + 成本门 + 观察项） |
| §6-4 合规 | TC-04、TC-21、TC-23 | 覆盖 |
| §6-5 可重建 | TC-05、TC-15、TC-16 | 覆盖（含缓存分支） |
| §6-6 全仓 | TC-06 | 覆盖 |
| §5-1 漏 na | TC-07、TC-19 | 覆盖 |
| §5-2 太短 | TC-08 | 覆盖 |
| §5-3 太长 | TC-09 | 覆盖 |
| §5-4 漂移 | TC-10、TC-12、TC-16 | 覆盖 |
| §5-5 selfCheck | TC-11、TC-20 | 覆盖 |
| §5-6 版本变化 | TC-12、TC-16 | 覆盖 |
| §4 行1 生成 | TC-13、TC-14 | 覆盖（成功/失败两分支） |
| §4 行2 缓存 | TC-15、TC-16 | 覆盖（命中/失效） |
| §4 行3 等价验证 | TC-17、TC-18 | 覆盖（采用/拒绝） |
| §4 行4 回退 | TC-14、TC-24 | 覆盖 |
| 专项：A/B 逐 item | TC-01、TC-22、TC-23 | 覆盖 |
| 专项：≤300 字符 | TC-03、TC-09 | 覆盖 |
| 专项：validateReplay | TC-04、TC-21、TC-23 | 覆盖 |
| 专项：schema 不变 | TC-04、TC-21 | 覆盖（键集合单列） |
| 专项：规则生成 + 逐字节 | TC-05、TC-10 | 覆盖 |
| 专项：回退路径 | TC-14、TC-24 | 覆盖 |
| 专项：selfCheck 不进入 | TC-11、TC-20 | 覆盖 |
| §10 S1 落点/`--replays-dir` | TC-01、TC-02、TC-21、TC-25 | 覆盖（含路径越界） |
| §10 S2 `--manifest-out` | TC-02、TC-26 | 覆盖（含 run 写回） |
| §10 S3 缓存键/位置 | TC-12、TC-15、TC-16、TC-29 | 覆盖 |
| §10 S4 非空白口径 | TC-03、TC-09 | 覆盖 |
| §13 度量口径（R/C/A/Δ） | TC-03、TC-09 | 覆盖（成本门与观察项分离） |
| §10 S5 `checklist` 命令 | TC-03、TC-05、TC-27 | 覆盖（含失败退出码） |
| §10 S6 `--dump-input` | TC-11 | 覆盖（fail-closed） |
| §10 S7 三元组粒度 | TC-01、TC-18 | 覆盖 |
| §10 S8 `replay-slim.json` | TC-24、TC-28 | 覆盖 |
| §10 S9 162 比对点 | TC-01、TC-22 | 覆盖 |
| §10 S10 只认 ≤300 | TC-03 | 覆盖 |
| §10 S11 selfCheck 锚 | TC-11 | 覆盖 |
| §10 S12 测试侧键集白名单 | TC-04、TC-21 | 覆盖 |
| §10 内部一致性（N6/N8/N9） | TC-30 | 覆盖（第 4 条按裁决 B 比对） |
| §11 N1 路径解析 | TC-25 | 覆盖 |
| §11 N2 manifest-out 抑制写回 | TC-26 | 覆盖 |
| §11 N3 缓存键 | TC-12、TC-16 | 覆盖 |
| §11 N4 checklist 编码/退出码 | TC-27 | 覆盖 |
| §11 N5 fail-closed | TC-11 | 覆盖 |
| §11 N6 措辞对齐 | TC-18、TC-30 | 覆盖 |
| §11 N7 回退进报告 | TC-28 | 覆盖（已裁决取 B） |
| §11 N8 ≤300 取代 ≤400 | TC-03、TC-30 | 覆盖 |
| §11 N9 锚改挂 | TC-11、TC-30 | 覆盖 |
| §11 N10 taskId 校验 | TC-04 | 覆盖 |
| §11 N11 缓存落 tmp | TC-15、TC-29 | 覆盖（已裁决取 B） |
| §12 R1-a 缓存键 A/B | TC-12、TC-16、TC-30 | 覆盖（已裁决取 B） |
| §12 R1-b 缓存落点 A/B | TC-12、TC-15、TC-29、TC-30 | 覆盖（已裁决取 B） |
| §12 R2 回退落点 A/B | TC-28 | 覆盖（已裁决取 B） |

**覆盖结论**：§6 六条 = 6/6 有用例；§5 六个失败面 = 6/6 有用例；§4 四个状态与两条退出分支 = 4/4 覆盖。§10 S1–S12、§11 N1–N11 均有对应用例。§12 的 3 项（R1-a/R1-b/R2）已裁决取 B（见 §7.3）；§13 的度量口径由 TC-03、TC-09 覆盖。

## 5 交付审计与自检

### 5.1 一定会（逐行必答）

| # | 条目 | 结论 | 依据锚 |
|---|---|---|---|
| 1 | 依据充分、来源多源 | hit：依据锚 15 条，来自 7 个不同文件（spec、rule-exec.mjs、manifest.json、replays 样本、check-all.mjs、research 报告、2026-11-16 测试设计） | `spec:73-78`、`spec:119-129`、`spec:132-148`、`scripts/rule-exec.mjs:450-474`、`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json:12-16`、`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays/T01-20261118-10-R1.json:1-31`、`scripts/check-all.mjs:662`、`docs/reports/research/2026-11-19-rule-script-contract-demo.md:44-50`、`docs/superpowers/specs/2026-11-16-rule-four-dim-test-design-testcase.md:81` |
| 2 | 证据（结论行各带锚） | hit：每条用例的「覆盖 / 判据」均带 `文件:行`；审计行同 | 本文件 §2、§3、§4 各行；`spec:73-78`、`scripts/rule-exec.mjs:549-552` |
| 3 | 术语有中文解释 | hit：§0 共 20 条，解释均非空 | 本文件 §0 |
| 4 | 正文无问题项时写「全过、无问题」 | 不适用：正文问题项非空（§7.3 有 §12 待裁决 3 项），故不写「全过、无问题」 | 本文件 §7 |
| 5 | 附录无问题项时写「全过、无问题」 | hit：附录（§6）为比对模板，无缺陷项，写「全过、无问题」 | 本文件 §6 |

### 5.2 禁止与越界（逐行必答）

| # | 条目 | 结论 | 依据锚 |
|---|---|---|---|
| 1 | 越界后不留声明 | 未越界：本轮只读（Read/Glob/Grep）并只写本文件；未改 spec、未改业务代码、未跑命令、未建分支、未 commit | 本文件 §0 声明；`spec:1-15` 原文未动 |
| 2 | 证据栏缺项 | 无：所有结论行均带 `文件:行` | 本文件 §3、§4 |
| 3 | 代填他人签名 | 无：本文件不含任何签名栏，未转录他人签字 | 本文件全文 |

### 5.3 本席清单（10 项，逐项判定）

| # | 条目 | 判定 | 说明与依据 |
|---|---|---|---|
| 1 | 输入空间核对 | hit | 复述输入 = 规则/清单 + answer 12 字段（`spec:34`），selfCheck 排除（`spec:129`）；TC-11 覆盖 |
| 2 | 状态与转移核对 | hit | §4 四状态两分支全部有用例（`spec:57-60`）；TC-13–TC-18、TC-24 |
| 3 | 失败面核对 | hit | §5 六条逐一有用例（`spec:64-69`）；TC-07–TC-12 |
| 4 | 判据来源核对 | hit | 判据均落到 spec 或脚本行号（`spec:73-78`、`spec:119-148`、`rule-exec.mjs:450-474`） |
| 5 | 确定性核对 | hit | 逐字节一致 + 缓存失效 + 编码固定（`spec:77`、`spec:140-141`、`spec:148`）；TC-05、TC-15、TC-16、TC-27 |
| 6 | 回归资产核对 | hit | 27 份 v8 复述与 manifest runIds（`spec:84`、`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json:12-16`）；TC-22、TC-23 |
| 7 | 判别力核对 | hit | 负向变异用例 TC-07–TC-10 能判红；若变异后仍全绿即判「无判别力」 |
| 8 | 盲点雷达核对 | hit | 第 1 轮 12 条、第 2 轮 11 条已处置；§12 已裁决 3 项取 B（§7.3），用例已收窄 |
| 9 | 覆盖账核对 | hit | §4 覆盖账：§6 6/6、§5 6/6、§4 4/4、§10 12/12、§11 11/11（`spec:57-78`、`spec:119-148`） |
| 10 | 出题分支覆盖核对 | na | 不适用：本 spec 的范围内不含理解度出题或题库变更，非目标明确排除（`spec:23-28`）；无出题分支可覆盖 |

## 6 附录：A/B 逐 item 比对检查表（模板）

每行填 `(runId, replayerId)`，共 27 行；列按 `spec:73` 定义。

| runId | replayerId | o1 | o2 | o3 | o4 | o5 | o6 | 不一致数 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| T01-20261118-10 | R1 | | | | | | | | |
| … | … | | | | | | | | |

比对规则（单列，防口径漂移）：

1. `status` 必须相等；
2. `status=satisfied` 时 `where` 必须相等；
3. `status=na` 时仅要求 `why` 非空，文字不要求相等；
4. `status=missing` 不比对附加字段；
5. 分母固定为 27 个文件 × 6 项 = 162 个比对点。

**附录问题项：全过、无问题**（附录为模板，不含缺陷项）。

## 7 给开发的建议（每条一句可执行修法）

### 7.1 第 1 轮 12 条：第 2 轮已解决（处置原文见 `spec:119-129`）

| # | 问题 | 第 2 轮处置 | 状态 |
|---|---|---|---|
| S1 | slim 复述落点会触发「多于 3 份」 | 固定 `execution/replays-slim/`；`record`/`judge` 加 `--replays-dir`（`spec:119`） | 第 2 轮已解决 |
| S2 | 重跑 judge 覆盖 v8 基线 manifest | A/B 只写临时 manifest（`--manifest-out`），基线只读（`spec:120`） | 第 2 轮已解决（遗留见 N2） |
| S3 | 缓存位置与缓存键未定义 | 键 = 规则内容 sha256；落 `execution/checklist-cache/<sha>.txt`（`spec:121`） | 第 2 轮已解决；键与落点交 §12 R1-a/R1-b 裁决 |
| S4 | 字符数口径未定 | 统一 `text.replace(/\s+/g,'').length`（`spec:122`） | 第 2 轮已解决 |
| S5 | 清单生成器与命令不存在 | 新增 `node scripts/rule-exec.mjs checklist --rule <id> [--out <file>]`（`spec:123`） | 第 2 轮已解决（遗留见 N4） |
| S6 | 复述输入不可观察 | 加 `--dump-input <file>` 并断言不含 `selfCheck`（`spec:124`） | 第 2 轮已解决（遗留见 N5） |
| S7 | 「有差异不采用」粒度未定 | 三元组 `(runId, replayerId, itemId)`；任一差异整版不采用（`spec:125`） | 第 2 轮已解决（遗留见 N6） |
| S8 | 回退记录没有落点 | 落 `execution/replay-slim.json`（`spec:126`） | 第 2 轮已解决（遗留见 N7） |
| S9 | 27/27 分母未定义 | 27 文件 × 6 item = 162 个比对点（`spec:127`） | 第 2 轮已解决 |
| S10 | ≤300 与 ≤400 冲突 | 验收只认 ≤300，301–400 条件通过不判过（`spec:128`） | 第 2 轮已解决（遗留见 N8） |
| S11 | selfCheck 口径的锚不准 | 改挂 `2026-11-16-rule-four-dim-test-design-testcase.md:81`（`spec:129`） | 第 2 轮已解决（遗留见 N9） |
| S12 | `validateReplay` 不拒多余键 | 本轮不改校验器；测试侧键集白名单（`spec:129`） | 第 2 轮已解决（遗留见 N10） |

### 7.2 第 2 轮 11 条：第 3 轮已解决（处置原文见 `spec:132-148`）

| # | 问题 | 第 3 轮处置 | 状态 |
|---|---|---|---|
| N1 | `--replays-dir` 路径基准未定 | 相对值以 `executionDir` 为基准；绝对路径与 `..` 越界 exit 2（`spec:138`） | 第 3 轮已解决 |
| N2 | `--manifest-out` 仍写回 run 文件 | 同时抑制 run 写回；A/B 前后 hash 门禁（`spec:139`） | 第 3 轮已解决（实现方式二选一，不影响判据） |
| N3 | 缓存键只取规则内容 | 键 = `sha256(规则内容 + 生成器版本/commit)`（`spec:140`）；§12 R1-a 已裁定取 B | 已裁决（B） |
| N4 | `checklist` 输出格式未定 | UTF-8 无 BOM、LF、末尾单换行；缺项 exit 1（`spec:141`） | 第 3 轮已解决 |
| N5 | `--dump-input` 失败语义未定 | fail-closed：命中即 exit 1 且不写文件（`spec:142`） | 第 3 轮已解决 |
| N6 | §4 与 §10 措辞冲突 | §4 已改为三元组查因、整版不采用（`spec:143`） | 第 3 轮已解决 |
| N7 | `replay-slim.json` 未被报告读取 | 加 `checklistSha`，报告读回退条目（`spec:144`）；§12 R2 已裁定取 B | 已裁决（B） |
| N8 | §9 的 ≤400 未标注被取代 | §9 已加注「仅 ≤300 通过」（`spec:145`） | 第 3 轮已解决 |
| N9 | §7 的 selfCheck 锚未改挂 | §7 已改挂新锚（`spec:146`） | 第 3 轮已解决 |
| N10 | `validateReplay` 不校验 `taskId` | 测试白名单加 `taskId === run.taskId` 与 `replayerId ∈ {R1,R2,R3}`（`spec:147`） | 第 3 轮已解决 |
| N11 | 缓存目录可能被仓内守卫计入 | 主张落 `tmp/checklist-cache/`（`spec:148`）；§12 R1-b 已裁定取 B | 已裁决（B） |

### 7.3 已由 §12 裁决的 3 项（2026-11-19，三项均取 B）

| # | 分歧点 | 选项 A | 选项 B（已裁定） | 对应用例 |
|---|---|---|---|---|
| R1-a | 缓存键 | 仅规则内容 sha256（`spec:121`） | 规则内容 + 生成器版本/commit（`spec:140`） | TC-12、TC-16、TC-30 |
| R1-b | 缓存落点 | `execution/checklist-cache/`（`spec:121`） | `tmp/checklist-cache/`（`spec:148`） | TC-12、TC-15、TC-29、TC-30 |
| R2 | 回退记录落点 | 脚本写报告 §6.3（`spec:144`） | 脚本写数据段 + §6.3 引用（`scripts/rule-report.mjs:3` 的契约） | TC-28 |

**裁决后规则**：上述用例按 B 分支执行并判绿；A 分支不再作为预期。裁定记录见 `spec:154-160`。

## 8 用例计数

- 用例总数：30（A 组 6 + B 组 6 + C 组 6 + D 组 6 + E 组 6）。
- 覆盖：§6 六条 6/6；§5 六个失败面 6/6；§4 四个状态 4/4；§10 S1–S12 12/12；§11 N1–N11 均有承接（N3/N7/N11 的落点已裁决取 B）；§13 度量口径由 TC-03/TC-09 覆盖。
- 建议：第 1 轮 12 条、第 2 轮其余 8 条已解决；§12 的 3 项（R1-a、R1-b、R2）已裁决取 B，相关用例已收窄；§13 度量口径由 TC-03、TC-09 覆盖。

