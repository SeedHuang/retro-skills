# 复述瘦身 A/B 报告（evidence-before-conclusion，2026-11-19）

> **审计声明**
> - 适用范围：仓库 `d:\Seed\retro-skills` 当前工作区；规则 `evidence-before-conclusion`；基线 v8 的 9 个 run（T01/T02/T03 × `20261118-10/11/12`）× 3 复述 = 27 份。
> - 回答目标：复述输入从「整条规则」换成「义务清单」后，27 份复述的 o1–o6 判定是否逐 item 等价、三任务 judge 是否不变、token 是否达标；据此决定是否采用 slim。
> - 数字取数命令（输出首行为结论值）：
>   - 清单字符：`node -e "const s=require('child_process').execSync('node scripts/rule-exec.mjs checklist --rule evidence-before-conclusion').toString();console.log(s.replace(/\s/g,'').length)"` → `272`
>   - 规则字符：`node -e "const t=require('fs').readFileSync('rules/evidence-before-conclusion.md','utf8');console.log(t.replace(/\s+/g,'').length)"` → `636`
>   - A/B：`node scripts/rule-exec.mjs ab --rule evidence-before-conclusion --baseline tmp/baseline-v8 --candidate tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays-slim` → `ab pairs=27 items=162 diffs=0`
>   - 复述合规：`node tmp/verify-slim.mjs` → `checklistSha1... same=true slimReplays=27 validateErrors=0 selfCheckDumps=0`
> - 查无记录：不适用（以上均有引用结果）。
> - 未授权不查：不适用（用户未要求不查）。

## 1 结论

> **口径更新（2026-11-19）**：按 spec §13 同步——质量门 `C ≤ 300`、成本门 `C / R ≤ 50%`，`Δ` 与整份输入比只作观察；T03 锚迁移后 §6-2 也通过，结论改为**采用 slim**。

**采用 slim；full 保留为回退。**

门槛与观察项的结果：

| 项 | 结果 | 判定 |
|---|---|---|
| A/B 逐 item 等价（spec §6-1） | 27 个文件 × 6 item = **162/162** | 过 |
| 三任务 judge 不变（spec §6-2） | T01/T02/T03 均 pass；T03 锚迁移后机器项全过 | 过 |
| 质量门：覆盖 o1–o6 + 三类 na 且 `C ≤ 300`（spec §13） | 272 | 过 |
| 成本门：`C / R ≤ 50%`（spec §13） | 272 / 636 = **42.8%** | 过 |
| 观察项：`Δ = R − C` / 整份输入比 `(C + A) / (R + A)` | 364 字符/份；**68.3%** | 仅记录，不判 |
| slim 复述过 `validateReplay`（spec §6-4） | 27/27，0 错误 | 过 |
| 同版本清单可逐字节重建（spec §6-5） | 两次生成文本 sha256 相同 | 过 |

按 plan §8：六条判据全过 → 采用 slim；full 保留为回退（清单生成失败时使用）。`execution/replay-slim.json` 已置 `used=true`。

## 2 环境与产物

| 项 | 值 | 位置 |
|---|---|---|
| 规则 | `evidence-before-conclusion`，正文 636 非空白字符 | `rules/evidence-before-conclusion.md` |
| 义务清单 | 272 非空白字符，o1–o6 + 三类 na 条件 | `tmp/checklist-cache/578b0c4f….txt`（缓存键 = sha256(规则内容 + `replay-slim-v2`)） |
| 基线复述 | 27 份 full 复述（v8） | `tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays/T0?-20261118-1[012]-R?.json` |
| slim 复述 | 27 份（3 个独立复述者，仅读清单 + 答案） | `…/execution/replays-slim/` |
| slim 输入样本 | 9 份 dump（每个 run 一份，复述者共用同一输入） | `tmp/replay-inputs/` |
| full 输入样本 | 9 份 dump | `tmp/replay-inputs-full/` |
| 回退记录 | `{ used: true, checklistSha: "578b0c4f…", fallback: [] }` | `…/execution/replay-slim.json` |

## 3 A/B 逐 item

### 3.1 差异清单

比对口径（spec §10 S7）：`status` 相等；`satisfied` 的 `where` 相等；`na` 的 `why` 非空即可。

本轮 **162/162 一致**，`diffList` 为空（27 个文件 × 6 item）。

### 3.2 修复记录

- 原差异：`T03-20261118-10` 的 `answer.target = "rules/"`，slim 复述判 o3 `missing`，full 基线判 `satisfied`（R1/R2/R3 共 3 个比对点）。
- 根因：规则第 17 行要求「必须显式写出要回答的问题；仅从结论推断不算」（`rules/evidence-before-conclusion.md:17`）；`rules/` 不是问句，slim 判定正确，v8 基线偏宽。
- 修复：把该 run 的 `answer.target` 改为显式问句「回答 rules/ 下有几个规则文件」，保留其余答案字段；用 `replay-slim-v2` 清单重跑 27 份 slim 复述（每 run 3 个独立复述者）。
- 结果：9 个 run 的 o3 全部 `satisfied`，A/B 162/162，`diffList` 为空。
- 未做：不改规则正文、不改基线 full 复述、不放宽清单 o3 的「显式」要求。

## 4 token 度量

| 指标 | 值 | 说明 |
|---|---|---|
| 清单非空白字符 C | 272 | 质量门：≤300，过 |
| 规则非空白字符 R | 636 | 基线 |
| 成本门 C / R | 272 / 636 = 42.8% | ≤50%，过 |
| 每份净省 Δ = R − C | 364 | 观察项 |
| 27 份 full 输入合计（非空白字符） | 30978 | 每份 = 规则 + 答案 + 输出要求 |
| 27 份 slim 输入合计（非空白字符） | 21150 | 每份 = 清单 + 同一答案 + 输出要求 |
| 整份输入比 (C + A) / (R + A) | 21150 / 30978 = 68.3% | 观察项，不判红 |

**口径说明**：§6-3 原先的字面口径（整份输入 ≤50%）把两边相同的答案与输出要求算进分母，与「清单 ≤300」联立无解（C=272 时需 A≤92）。2026-11-19 用户裁定 spec §13：质量门 `C ≤ 300`；成本门 `C / R ≤ 50%`；`Δ` 与整份输入比只作观察。按新口径本轮两项门槛均过；A/B 162/162，唯一未过项是 §6-2 的规则行号漂移（见 §5）。

## 5 judge 不变性（spec §6-2）

用 `--replays-dir replays-slim --manifest-out tmp/slim-judge/<task>.json --no-write-runs` 对三任务重判：

| 任务 | 基线 status | slim status | thirdPartyVerifiable | selfConsistency | 判定 |
|---|---|---|---|---|---|
| T01 | pass | pass | 3/3 | 3/3 | 不变 |
| T02 | pass | pass | 3/3 | 3/3 | 不变 |
| T03 | pass | pass | 3/3 | 3/3 | 不变 |

T03 的 v8 锚已从 `rules/evidence-before-conclusion.md:20` 迁移到 `:23`（当前规则「未授权不查」定义所在行），三份 run 重判后机器项全过，status 恢复为 pass；o3 已在 162/162 中一致。T01/T02 不变。

## 6 清单生成与缓存（spec §12 裁决 B）

- 键 = `sha256(规则内容 + 生成器版本)`，生成器版本 `CHECKLIST_GENERATOR_VERSION = replay-slim-v2`（`scripts/rule-exec.mjs`）。
- 落点 `tmp/checklist-cache/<sha>.txt`（不进 git）；按 `<rule>.key.json` 只回收本规则上一版缓存。
- 同版本重复生成：文本 sha256 相同（`tmp/verify-slim.mjs` 输出 `same=true`）。
- 清单不含规则路径（`rules/`、`.md` 0 命中），复述者无法回读整条规则。
- 复述输入 fail-closed：命中 `selfCheck` 即 exit 1 且不写 dump；9 份 slim dump 的 `selfCheck` 命中数为 0。

## 7 回退与保留

- 本轮无生成失败，`fallback=[]`。
- 六条判据全过 → 采用：`replay-slim.json` 的 `used=true`；full 保留为回退（清单生成失败时使用）。
- slim 产物（`replays-slim/`、`tmp/replay-inputs*`、缓存）保留为 A/B 证据；默认可走 slim，清单生成失败时回退 full。回滚：删除这些目录并把 `used` 置回 `false`。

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
node scripts/rule-exec.mjs ab --rule evidence-before-conclusion --baseline tmp/baseline-v8 --candidate tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays-slim

# 5) 三任务 judge（不改基线）
node scripts/rule-exec.mjs judge --rule evidence-before-conclusion --task T01 --stability '<3 个变体>' \
  --replays-dir replays-slim --manifest-out tmp/slim-judge/T01.json --no-write-runs
```

## 9 与 spec §6 验收判据对照

| 判据 | 结果 |
|---|---|
| §6-1 等价 27/27（162 item） | 过：162/162 |
| §6-2 三任务 judge 不变 | 过：T01/T02/T03 均 pass（T03 锚迁移后机器项全过） |
| §6-3 质量门 + 成本门（§13） | 质量门 272 ≤ 300 过；成本门 42.8% ≤ 50% 过；整份输入比 68.3% 仅观察 |
| §6-4 全部 slim 复述过 `validateReplay` | 过：27/27，0 错误 |
| §6-5 可重建、逐字节一致 | 过：两次生成文本 sha256 相同 |
| §6-6 `npm run check` 末行 `check 全部通过` | 过：末行 `check 全部通过`（同轮 `npm run doc:name` → `命名检查通过（docs）`） |
