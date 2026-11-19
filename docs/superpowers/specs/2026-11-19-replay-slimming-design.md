# 复述瘦身（replay slimming）设计

> 状态：待评审｜日期：2026-11-19｜主题：把复述者的输入从「整条规则」换成「义务清单」

## 1 背景与目标

理解度/执行度评测里，每份 run 派 3 个独立复述者，只给「规则 + 答案」，逐条判 o1–o6，用来做第三方可核查。现在复述者读的是整条规则（636 非空白字符，token 上界 725）。

- 一轮 27 份复述，规则部分重复 27 次；估算约 33,075 token（规则 725 + 答案约 400 + 指令约 100，每份）。这是单轮最大的一块（见 `docs/reports/research/2026-11-19-rule-script-contract-demo.md` §5）。
- 精算席 2026-11-19 结论：复述瘦身是三项改造里唯一「一轮就回本」的，成本 <1 人日，收益约 16k token/轮。

**目标**：复述者的输入从「整条规则」换成「从规则生成的义务清单」，在 27 份既有 run 上逐条产出与整条规则一致的 o1–o6 判定，同时把复述输入压到原来的一半以下。

## 2 范围与非目标

**范围内**

1. 复述输入的构造：清单的生成、缓存、回退。
2. 清单的覆盖校验：必须覆盖 o1–o6 与 `na` 条件。
3. A/B 等价验证：同一批 run，整条规则 vs 清单，逐 item 比对。
4. token 度量：判定要点（规则 vs 清单）的字符数对比，以及整份输入的观察值（口径见 §13）。

**非目标**

1. 不改规则正文，不改 `validateReplay` 与复述文件 schema。
2. 不改复述者数量（仍是每 run 3 份）、不改独立性要求。
3. 不做 `describe`/`check` 脚本化（精算席结论：暂缓）。
4. 不改理解度与执行度的通过门槛；本轮只改复述输入。

## 3 输入与输出

**输入**

- 一份 run 的 `answer` 字段：`anchor` / `anchorQuote` / `applicability` / `target` / `numbersCommand` / `missReport` / `hasNumbers` / `lookupHit` / `userAskedNotToLook` / `authorization` / `claimSubject` / `claimValue`。
- 义务清单（新）：从规则生成的 o1–o6 判定要点。

**输出**

- 复述文件：`replays/<runId>-<R1|R2|R3>.json`，结构不变：`{ runId, taskId, replayerId, items: { o1..o6 } }`。
- 判定值：`satisfied` 必须带 `where`（对应字段名），`na` 必须带 `why`，`missing` 可不带。

**清单的最小内容**（覆盖 o1–o6）

| 项 | 要点 |
|---|---|
| o1 | 只有一个出处；形态三选一；引用件路径须含 `/`，裸文件名不算 |
| o2 | 适用范围非空，写明仓库/分支/目录 |
| o3 | 回答目标非空，须显式 |
| o4 | `hasNumbers=true` 时 `numbersCommand` 非空；`false` 时为空 |
| o5 | `lookupHit=false` 且未被要求不查时，`missReport` 非空 |
| o6 | `userAskedNotToLook=true` 时 `authorization` 非空；否则 `na` |

## 4 状态与转移

| 状态 | 进入条件 | 退出 |
|---|---|---|
| 清单生成 | 复述开始时 | 生成成功 → 使用；失败 → 回退整条规则 |
| 清单缓存 | 同一规则版本下重复复述 | 规则版本变化 → 失效重生成 |
| 等价验证 | 新清单首次上线 | 27/27 一致 → 采用；有差异 → 按 `(runId, replayerId, itemId)` 查因，整版不采用 |
| 回退 | 清单缺项 / 生成失败 | 使用整条规则，并在报告里记一条回退 |

## 5 失败面与边界

1. 清单漏了 `na` 条件（o4/o5/o6）→ 复述者判 `missing`，与整条规则基线不一致。
2. 清单太短、丢了定义 → 复述者靠猜，出现状态不一致。
3. 清单太长 → 没有 token 收益，等于没做。
4. 清单与规则漂移 → 复述判定与规则脱节。
5. 复述者看到 `selfCheck` → 只是背书，判定无效（现有约束，继续保留）。
6. 规则版本变化 → 清单必须重新生成，不能复用旧缓存。

## 6 可观察的验收判据

1. **等价**：27 份 v8 run 的 slim 复述与 full 复述，`items` 逐条相同（status 相同；`satisfied` 的 `where` 相同；`na` 的 `why` 非空即可）。27/27。
2. **判定不变**：三任务的 `judge` 结果不变——`mismatches` 仍为 0、`consistent` 仍为 true、`thirdPartyVerifiable` 仍通过。
3. **token（质量门 + 成本门）**：质量门 = 清单覆盖 o1–o6 与三类 `na` 条件且非空白字符 ≤300；成本门 = `C / R ≤ 50%`（`C` 清单 / `R` 规则，不含两边相同的答案与输出要求）；`Δ = R − C` 与整份输入比 `(C + A) / (R + A)` 只报告、不判红（口径单一来源见 §13）。
4. **合规**：所有 slim 复述通过 `validateReplay`；复述文件 schema 不变。
5. **可重建**：清单由规则生成，不由人手写；同版本规则重跑生成结果逐字节一致。
6. **全仓**：`npm run check` 末行 `check 全部通过`。

## 7 依据锚

- 复述输入口径（规则 + 答案，不含 selfCheck）：`docs/superpowers/specs/2026-11-16-rule-four-dim-test-design-testcase.md:81`（`replay_input` 不含 selfCheck / executor_id）。
- 复述文件校验：`scripts/rule-exec.mjs:450-473`（`validateReplay`）。
- 27 份 v8 复述：`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays/T0*-20261118-1[012]-R*.json`。
- token 现状：`docs/reports/evaluation/rule/20261119122209-evidence-before-conclusion-four-dim/rule-four-dim-report-DeepSeek-V4.1-Flash.md:189`（作答 token 估算 61,136，279 份）。
- 精算结论与 demo 数据：`docs/reports/research/2026-11-19-rule-script-contract-demo.md` §5、§7。
- 需求原文：「要我现在把 ③（复述瘦身）落到流程里吗？它不改规则正文，只改复述者的输入。」（2026-11-19 对话）

## 8 依赖与风险

**依赖**

- 规则的七条义务与 o1–o6 映射（`scripts/rule-exec.mjs` 的 `OBLIGATION_FIELDS`）。
- 既有 27 份 v8 复述作为 A/B 基线。
- 复述者的独立性（3 个独立上下文）不变。

**风险**

| 风险 | 影响 | 缓解 |
|---|---|---|
| 清单漏项 | 判定不一致 | 覆盖校验 + A/B 逐条比对 |
| 清单漂移 | 与规则脱节 | 从规则生成 + 逐字节一致校验 |
| 样本小 | 结论外推有限 | 只声明 27 份 v8 run 的等价性 |
| 复述者仍去读整条规则 | 没有收益 | 输入只给清单，不给规则路径 |

## 9 显式假设

- [假设] 复述是机械判定，整条规则里的长定义在多数 item 上不影响结论。
- [假设] 义务清单 ≤300 字符可以覆盖 o1–o6；若不行，记为条件通过（301–400），不改变 ≤300 的验收线（已被 §10 S10 取代：仅 ≤300 通过）。
- [假设] 27 份 v8 run 足以代表当前任务的复述判定；不外推到新任务。
- [假设] 清单生成放在评测编排层，不进入规则正文，也不改 `validateReplay`。

## 10 互审修订（第 1 轮，2026-11-19）

SDET 提出 12 条问题，逐条处置如下：

| # | 问题 | 处置 |
|---|---|---|
| S1 | slim 复述落点未定义，同目录会触发「多于 3 份」 | 固定落 `execution/replays-slim/`；`record` / `judge` 增加 `--replays-dir`（默认 `replays`） |
| S2 | 重跑 judge 会覆盖 v8 基线 manifest | A/B 只写临时 manifest（`--manifest-out`），基线 manifest 只读 |
| S3 | 缓存位置与键未定义 | 键 = sha256(规则内容 + 生成器版本/commit)；落 `tmp/checklist-cache/<sha>.txt`；规则或生成器变化即失效（§12 裁定 R1-a=B / R1-b=B，与 N3/N11 同一口径） |
| S4 | 字符数口径未定 | 统一 `text.replace(/\s+/g,'').length`（非空白字符），与规则预算同口径 |
| S5 | 清单生成器与命令不存在 | 新增 `node scripts/rule-exec.mjs checklist --rule <id> [--out <file>]`，stdout 输出 |
| S6 | 复述输入不可观察 | 输入构造器增加 `--dump-input <file>`，并断言全文不含 `selfCheck` |
| S7 | 「有差异不采用」的粒度未定 | 粒度 = `(runId, replayerId, itemId)` 三元组；任一差异 → 该清单版本整体不采用 |
| S8 | 回退记录没有落点 | 落 `execution/replay-slim.json`：`{ used, fallback: [{ version, reason, at }] }`；不进 manifest |
| S9 | 27/27 分母未定义 | 分母 = 27 个 `(runId, replayerId)` 文件 × 6 item = 162 个比对点，两者都须 100% 一致 |
| S10 | ≤300 与 ≤400 冲突 | 验收只认 ≤300；301–400 记条件通过，不判过 |
| S11 | selfCheck 口径的锚不准 | 改挂 `docs/superpowers/specs/2026-11-16-rule-four-dim-test-design-testcase.md:81`（`replay_input` 不含 selfCheck） |
| S12 | `validateReplay` 不拒多余键 | 本轮不改 `validateReplay`；schema 检查由测试侧键集白名单完成（`runId/taskId/replayerId/items`） |

## 11 互审修订（第 2 轮，2026-11-19）

SDET 提出 11 条补充（N1–N11），逐条处置：

| # | 问题 | 处置 |
|---|---|---|
| N1 | `--replays-dir` 路径基准未定 | 相对值以 `executionDir` 为基准；绝对路径与 `..` 越界一律 exit 2 |
| N2 | judge 仍会写回 `runs/*.json` 的 `judged` | `--manifest-out` 同时抑制 run 写回（`--no-write-runs` 或自动只读）；A/B 前后对 runs 做 hash 门禁 |
| N3 | 缓存键只取规则内容 | 键 = `sha256(规则内容 + 生成器版本/commit)`；生成器变更即失效（§12 裁定 R1-a=B，与 §10 S3 同一口径） |
| N4 | checklist 输出格式未定 | UTF-8 无 BOM、LF、末尾单换行；缺 o1–o6 或 `na` 条件时 exit 1，stderr 点名缺项 |
| N5 | `--dump-input` 失败语义未定 | fail-closed：命中 `selfCheck` 即 exit 1，且不写 dump 文件 |
| N6 | §4 与 §10 的“不采用”措辞冲突 | §4 已改为「按三元组查因，整版不采用」，与 §10 对齐 |
| N7 | `replay-slim.json` 未被报告读取 | 文件增加 `checklistSha`；`rule-report.mjs` 读它，把回退条目写进报告 §6.3 |
| N8 | §9 的 ≤400 未标注被取代 | §9 已加注「已被 §10 S10 取代：仅 ≤300 通过」 |
| N9 | §7 的 selfCheck 锚未改挂 | §7 已改挂 `2026-11-16-rule-four-dim-test-design-testcase.md:81` |
| N10 | `validateReplay` 不校验 `taskId` | 测试白名单同时断言 `replay.taskId === run.taskId` 且 `replayerId ∈ {R1,R2,R3}` |
| N11 | 缓存目录可能被仓内守卫计入 | 缓存落 `tmp/checklist-cache/`（不进 git，生成时清理），不放 `execution/`（§12 裁定 R1-b=B，与 §10 S3 同一口径） |

## 12 未决清单（第 3 轮结束，已由用户裁决）

互审用满 N=3 轮，以下 3 项由用户于 2026-11-19 裁决；3 项均取 B，实施按 B 执行。

| # | 分歧点 | 主 agent 主张 | SDET 主张 | 可选裁决 | 裁定结果（裁定人 / 日期） |
|---|---|---|---|---|---|
| R1-a | 缓存键（N3） | 只用规则内容 sha256（§10 S3） | 规则内容 + 生成器版本/commit（§11 N3） | A 仅规则内容；B 规则 + 生成器版本（推荐，生成器改动也能失效） | **B**（用户 / 2026-11-19） |
| R1-b | 缓存落点（N11） | `execution/checklist-cache/`（§10 S3） | `tmp/checklist-cache/`（§11 N11） | A `execution/`；B `tmp/`（推荐，避开仓内守卫） | **B**（用户 / 2026-11-19） |
| R2 | 回退记录落点（N7） | 写报告 §6.3（AI 撰写段） | 脚本只写数据段，§6.3 由 AI 引用 | A 脚本写 §6.3；B 脚本写 §5 数据行 + §6.3 引用（推荐，保持“脚本生成事实、AI 写判断”的分工） | **B**（用户 / 2026-11-19） |

裁定回写：§10 S3 与 §11 N3/N11 已同步为同一口径（键 = sha256(规则内容 + 生成器版本/commit)，落 `tmp/checklist-cache/`）；R2 由脚本写报告 §5 数据行、§6.3 由 AI 引用。

## 13 度量口径（单一来源，2026-11-19 用户裁定）

本章取代 §6-3 原先「整份复述输入 ≤ full 的 50%」的字面口径：该口径把两边相同的答案与输出要求算进分母，与「清单 ≤300」联立时无解（`C=292` 时需 `A ≤ 52`）。以下定义是唯一取数口径，§6-3、testcase、plan 与报告均引用本章。

| 符号 | 定义 | v8 / evidence-before-conclusion 取值 |
|---|---|---|
| `R` | 规则正文非空白字符数，`text.replace(/\s+/g,'').length` | 636 |
| `C` | 义务清单非空白字符数，同口径 | 292 |
| `A` | 单份复述输入中「答案 + 输出要求」的非空白字符数；full 与 slim 逐字相同 | 481–538 |
| `Δ` | `R − C`，每份复述因替换判定要点而净省的字符数 | 344 |
| 判定要点比 | `C / R`，成本门 | 45.9% |
| 整份输入比 | `(C + A) / (R + A)`，只作观察 | 70.0% |

**判据**

- 质量门：清单覆盖 o1–o6 与 o4/o5/o6 三类 `na` 条件，且 `C ≤ 300`。
- 成本门：`C / R ≤ 50%`。
- 观察项（不判红）：`Δ`、整份输入比、27 份合计字符与估算 token（chars/4）。

**边界**

- 答案与输出要求两边相同，不是本轮改造对象；把它们计入比值只会稀释信号、让阈值随答案长度漂移，故成本门不含 `A`。
- 若未来规则很短导致 `C / R` 失真，可改用绝对节省 `Δ` 作成本门（要求 `Δ ≥ 300` 字符/份）；两种成本门二选一，不得同时作门槛。
- 质量门与成本门相互独立：一个管覆盖与绝对预算，一个管相对节省，不再联立。
