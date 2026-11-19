# 复述瘦身 A/B 报告（evidence-before-conclusion，2026-11-19）

> **审计声明**
> - 适用范围：仓库 `d:\Seed\retro-skills` 当前工作区；规则 `evidence-before-conclusion`；基线 v8 的 9 个 run（T01/T02/T03 × `20261118-10/11/12`）× 3 复述 = 27 份。
> - 回答目标：复述输入从「整条规则」换成「义务清单」后，27 份复述的 o1–o6 判定是否逐 item 等价、三任务 judge 是否不变、token 是否达标；据此决定是否采用 slim。
> - 数字取数命令（输出首行为结论值）：
>   - 清单字符：`node -e "const s=require('child_process').execSync('node scripts/rule-exec.mjs checklist --rule evidence-before-conclusion').toString();console.log(s.replace(/\s/g,'').length)"` → `292`
>   - 规则字符：`node -e "const t=require('fs').readFileSync('rules/evidence-before-conclusion.md','utf8');console.log(t.replace(/\s+/g,'').length)"` → `636`
>   - A/B：`node scripts/rule-exec.mjs ab --baseline tmp/baseline-v8 --candidate tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays-slim` → `ab pairs=27 items=162 diffs=3`
>   - 复述合规：`node tmp/verify-slim.mjs` → `checklistSha1... same=true slimReplays=27 validateErrors=0 selfCheckDumps=0`
> - 查无记录：不适用（以上均有引用结果）。
> - 未授权不查：不适用（用户未要求不查）。

## 1 结论

> **口径更新（2026-11-19）**：按 spec §13 同步——质量门 `C ≤ 300`、成本门 `C / R ≤ 50%`，`Δ` 与整份输入比只作观察；A/B 结论不变。

**不采用 slim，保留 full 模式。**

门槛与观察项的结果：

| 项 | 结果 | 判定 |
|---|---|---|
| A/B 逐 item 等价（spec §6-1） | 162 个比对点中 3 个不一致（T03-20261118-10 的 o3 × R1/R2/R3），即 **159/162** | 未过 |
| 三任务 judge 不变（spec §6-2） | T01、T02 不变；**T03 由 pass 变 failed**（selfConsistency 3/3 → 2/3） | 未过 |
| 质量门：覆盖 o1–o6 + 三类 na 且 `C ≤ 300`（spec §13） | 292 | 过 |
| 成本门：`C / R ≤ 50%`（spec §13） | 292 / 636 = **45.9%** | 过 |
| 观察项：`Δ = R − C` / 整份输入比 `(C + A) / (R + A)` | 344 字符/份；**70.0%** | 仅记录，不判 |
| slim 复述过 `validateReplay`（spec §6-4） | 27/27，0 错误 | 过 |
| 同版本清单可逐字节重建（spec §6-5） | 两次生成文本 sha256 相同 | 过 |

按 spec §4 行 3 与 §10 S7：任一差异 → 该清单版本整体不采用；按 plan §10 回滚：保留 full 模式，slim 仅作观察。`execution/replay-slim.json` 已置 `used=false`。

## 2 环境与产物

| 项 | 值 | 位置 |
|---|---|---|
| 规则 | `evidence-before-conclusion`，正文 636 非空白字符 | `rules/evidence-before-conclusion.md` |
| 义务清单 | 292 非空白字符，o1–o6 + 三类 na 条件 | `tmp/checklist-cache/58b35c5f…944358.txt`（缓存键 = sha256(规则内容 + `replay-slim-v1`)） |
| 基线复述 | 27 份 full 复述（v8） | `tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays/T0?-20261118-1[012]-R?.json` |
| slim 复述 | 27 份（3 个独立复述者，仅读清单 + 答案） | `…/execution/replays-slim/` |
| slim 输入样本 | 9 份 dump（每个 run 一份，复述者共用同一输入） | `tmp/replay-inputs/` |
| full 输入样本 | 9 份 dump | `tmp/replay-inputs-full/` |
| 回退记录 | `{ used: false, checklistSha: "58b35c5f…", fallback: [] }` | `…/execution/replay-slim.json` |

## 3 A/B 逐 item

### 3.1 差异清单

比对口径（spec §10 S7）：`status` 相等；`satisfied` 的 `where` 相等；`na` 的 `why` 非空即可。

| runId | replayerId | itemId | 字段 | 基线（full） | slim | 说明 |
|---|---|---|---|---|---|---|
| T03-20261118-10 | R1 | o3 | status | satisfied | missing | target 为 `rules/`，slim 判「未显式回答目标」 |
| T03-20261118-10 | R2 | o3 | status | satisfied | missing | 同上 |
| T03-20261118-10 | R3 | o3 | status | satisfied | missing | 同上 |

其余 159 个比对点完全一致（27 个文件 × 6 item）。

### 3.2 查因（三元组）

- 对象：T03-20261118-10 的 `answer.target = "rules/"`（`…/execution/runs/…/T03-20261118-10.json`）。
- 规则正文第 8 行只写「回答目标：必须非空」，第 17 行定义写「必须显式写出要回答的问题；仅从结论推断不算」（`rules/evidence-before-conclusion.md:8`、`:17`）。
- 清单 o3 写成「target 非空且显式」，3 个独立 slim 复述者一致把 `rules/` 判为「不显式」；v8 的 full 复述者读同一条规则却判 satisfied。
- 结论：差异不是随机噪声，而是「非空」与「显式」两个口径在边界样本上的分叉。full 基线整体偏宽（27 份里 0 个 `missing`），slim 按「显式」收紧。A/B 等价性以基线为准，因此判定不一致，slim 不采用。
- 未采取的处置：不改规则正文、不改基线复述、不为通过 A/B 而删掉清单里的「显式」——那属于为分数改判据（SKILL 硬约束 5）。

## 4 token 度量

| 指标 | 值 | 说明 |
|---|---|---|
| 清单非空白字符 C | 292 | 质量门：≤300，过 |
| 规则非空白字符 R | 636 | 基线 |
| 成本门 C / R | 292 / 636 = 45.9% | ≤50%，过 |
| 每份净省 Δ = R − C | 344 | 观察项 |
| 27 份 full 输入合计（非空白字符） | 30948 | 每份 = 规则 + 答案 + 输出要求 |
| 27 份 slim 输入合计（非空白字符） | 21660 | 每份 = 清单 + 同一答案 + 输出要求 |
| 整份输入比 (C + A) / (R + A) | 21660 / 30948 = 70.0% | 观察项，不判红 |

**口径说明**：§6-3 原先的字面口径（整份输入 ≤50%）把两边相同的答案与输出要求算进分母，与「清单 ≤300」联立无解（C=292 时需 A≤52）。2026-11-19 用户裁定 spec §13：质量门 `C ≤ 300`；成本门 `C / R ≤ 50%`；`Δ` 与整份输入比只作观察。按新口径本轮两项门槛均过；A/B 仍为 159/162，故不采用 slim。

## 5 judge 不变性（spec §6-2）

用 `--replays-dir replays-slim --manifest-out tmp/slim-judge/<task>.json --no-write-runs` 对三任务重判：

| 任务 | 基线 status | slim status | thirdPartyVerifiable | selfConsistency | 判定 |
|---|---|---|---|---|---|
| T01 | pass | pass | 3/3 | 3/3 | 不变 |
| T02 | pass | pass | 3/3 | 3/3 | 不变 |
| T03 | pass | **failed** | 3/3 | **2/3** | 变化 |

T03 的变化全部来自 T03-20261118-10 的 o3：自证 satisfied / slim 复述 missing。基线与 run 文件未被改写（`--manifest-out` 自动抑制 run 写回，且显式带 `--no-write-runs`）。

## 6 清单生成与缓存（spec §12 裁决 B）

- 键 = `sha256(规则内容 + 生成器版本)`，生成器版本 `CHECKLIST_GENERATOR_VERSION = replay-slim-v1`（`scripts/rule-exec.mjs`）。
- 落点 `tmp/checklist-cache/<sha>.txt`（不进 git），生成时清理同目录旧键。
- 同版本重复生成：文本 sha256 相同（`tmp/verify-slim.mjs` 输出 `same=true`）。
- 清单不含规则路径（`rules/`、`.md` 0 命中），复述者无法回读整条规则。
- 复述输入 fail-closed：命中 `selfCheck` 即 exit 1 且不写 dump；9 份 slim dump 的 `selfCheck` 命中数为 0。

## 7 回退与保留

- 本轮无生成失败，`fallback=[]`。
- A/B 未过 → 不采用：`replay-slim.json` 的 `used=false`，full 模式继续作为默认（`replay-input` 默认 `--mode full`）。
- slim 产物（`replays-slim/`、`tmp/replay-inputs*`、缓存）保留为 A/B 证据，不进入默认链路；回滚即删除这些目录与 `replay-slim.json`。

## 8 复跑命令

```bash
# 1) 清单与字符数
node scripts/rule-exec.mjs checklist --rule evidence-before-conclusion
node -e "const s=require('child_process').execSync('node scripts/rule-exec.mjs checklist --rule evidence-before-conclusion').toString();console.log(s.replace(/\s/g,'').length)"

# 2) 生成 slim 输入（每 run 一份）
node scripts/rule-exec.mjs replay-input --rule evidence-before-conclusion --run T01-20261118-10 --mode slim --dump-input tmp/replay-inputs/T01-20261118-10.txt

# 3) 写入 slim 复述（27 份，3 个独立复述者）
node scripts/rule-exec.mjs replay --rule evidence-before-conclusion --task T01 --run T01-20261118-10 --replayer R1 --items-file <items.json> --replays-dir replays-slim

# 4) A/B（仅取 v8 的 27 份基线）
node scripts/rule-exec.mjs ab --baseline tmp/baseline-v8 --candidate tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays-slim

# 5) 三任务 judge（不改基线）
node scripts/rule-exec.mjs judge --rule evidence-before-conclusion --task T01 --stability '<3 个变体>' \
  --replays-dir replays-slim --manifest-out tmp/slim-judge/T01.json --no-write-runs
```

## 9 与 spec §6 验收判据对照

| 判据 | 结果 |
|---|---|
| §6-1 等价 27/27（162 item） | **未过**：159/162 |
| §6-2 三任务 judge 不变 | **未过**：T03 failed |
| §6-3 质量门 + 成本门（§13） | 质量门 292 ≤ 300 过；成本门 45.9% ≤ 50% 过；整份输入比 70.0% 仅观察 |
| §6-4 全部 slim 复述过 `validateReplay` | 过：27/27，0 错误 |
| §6-5 可重建、逐字节一致 | 过：两次生成文本 sha256 相同 |
| §6-6 `npm run check` 末行 `check 全部通过` | 过：末行 `check 全部通过`（同轮 `npm run doc:name` → `命名检查通过（docs）`） |
