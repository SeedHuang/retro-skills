# V-8 端到端一张真卡（`senior-sdet`）：两行比对 + 冷读证据

> 谁看 = 评审席；看什么 = 两个实例 id、8 条答案与逐题判分、两行比对与六器读数

- 适用范围：仓库 `d:\Seed\retro-skills`，分支 `feat/core-rollout`（上一 commit `3b83a3a1`），对象件 `output/agents/senior-sdet.md`。
- 回答目标：V-8（TC-064）的「卡面两行去前缀逐字相等」是否成立、六器是否零违规、冷读八问实际得几分、两个实例 id 是否不同。

## 1 比较口径与两条命令输出

**不能比整行**：`:3` 是 frontmatter 的 `description:`（带 YAML 键名 `description: `），`:10` 是正文「触发：」行（`seat.description` 派生，前缀 `触发：` 由渲染补上）。两行前缀不同，整行 `diff` 必然报差异 → 判据失效（TC-065 已钉死「若改用整行 `diff` → 判据失效判红」）。故**只把 `:3` 去掉 `description: `、`:10` 去掉 `触发：`，再逐字（`-ceq`，大小写敏感）比对**。

```powershell
$c = Get-Content output/agents/senior-sdet.md
$a = $c[2] -replace '^description: ', ''
$b = $c[9] -replace '^触发：', ''
"len {0} {1}" -f $a.Length, $b.Length
"equal {0}" -f ($a -ceq $b)
```
```
len 109 109
equal True
```

结论：去前缀后两行长度同为 109、逐字相等 → 卡面「一句话两处」一致（字节比对通过）。

## 2 六器读数（逐器首行码行 + exit，照录实测）

| 器 | 输出 | exit |
|---|---|---|
| `check-slots --carrier agent` | `SLOT_UNREGISTERED : 0` / `VALUE_NOT_IN_VOCAB : 0` / `TRIGGER_UNKNOWN : 0` / `SOURCE_NOT_WHITELISTED : 0`，`seats_scanned=14` | 0 |
| `check-contracts --carrier agent --run` | `CONTRACT_MISSING : 0` / `CONTRACT_EXAMPLE_FAIL : 0`，`seats_scanned=4` | 0 |
| `check-single-source --carrier agent --tier T1` | `RENDER_DRIFT : 0` / `CONTENT_IN_CODE : 0` / `SAME_TEXT_ACROSS_SEATS : 0`，`seats_scanned=14` | 0 |
| `check-attribution --carrier agent` | `STRUCT_FIELD_IN_DATA : 0` / `FORM_IMPL_IN_DATA : 14` / `CONTENT_NOT_ID : 0` / `DISPLAY_UNMARKED : 0` / `FORM_IMPL_RESIDUAL : 14`，`seats_scanned=14` | 0 |
| `check-vocab --carrier agent` | `VOCAB_NOT_APPROVED : 0` / `TRIGGER_ID_UNREGISTERED : 0`，`seats_scanned=14` | 0 |
| `check-skill-refs` | `SKILL_REF_BROKEN : 0` / `SKILL_REF_WARN : 2` | 0 |

口径说明两条：

- **`FORM_IMPL_IN_DATA : 14` 是登记残余，不是 0**。构成 = 10 处 `duty.action.objects[0]` 单串内嵌 `、` + 4 处 `seat.description.children[0].args.joiner`/`lastJoiner` 传字形 `、`/`或`（归零要改算子入参形态，属改引擎）。基线语义：`FORM_IMPL_BASELINE = 14`，只判「超出基线的部分」，实际值以 `FORM_IMPL_RESIDUAL` 行同屏打印、不隐身；新增一处 → 15 → exit 1。详见 `docs/reports/2026-12-08-core-rollout/negative.md:39`（原文子串 `FORM_IMPL_BASELINE = 14` 是登记残余，裁定 D / T11）。
- `SKILL_REF_WARN : 2` 是非失败码（不计入判红）；派发里写「13 个码」，按六器实际输出逐行数是 **16 个失败码行**（slots 4 + contracts 2 + single-source 3 + attribution 4 + vocab 2 + skill-refs 1），全为 `0`，另有 2 个非失败码行（`FORM_IMPL_RESIDUAL : 14`、`SKILL_REF_WARN : 2`）。计数口径差异不影响「零违规」结论。

## 3 八问逐题答案 + 逐题判分

### 3.1 逐题判分（判卷实例 `judge-5e8835acf53c`）

| # | 问题 | 分 | 判卷理由 |
|---|---|---|---|
| 1 | （问题文字未随本轮派发提供） | 1 | 答对 |
| 2 | （同上） | 1 | 答对 |
| 3 | （同上） | 1 | 答对 |
| 4 | （同上） | 1 | 答对 |
| 5 | （同上） | 1 | 答对 |
| 6 | （同上） | 1 | 答对 |
| 7 | （同上） | 1 | 答对 |
| 8 | 它对应哪个词表 id | 0 | 卡上无此字段 |

**总分 7/8**（第 1…7 问各 1 分，第 8 问 0 分）。

### 3.2 答题原文 8 条：**未落盘，本节待补（不代笔）**

答题实例 `answer-20261209003127` 的 8 条作答文字没有落在仓内，也不在本轮派发内容里。检索方式与结果：以 `answer-20261209003127|judge-5e8835acf53c` 为检索式检索 `tmp/`、`.session/`、`docs/` 全部文件 → 命中 5 行，全部是本文件（`:44` / `:61` / `:67`）与 `docs/reports/2026-12-08-core-rollout/ai-log.jsonl`（`:1` / `:2`）自身；除这两件外 **0 命中**。`.session/reviews/` 下 5 个评审目录内只有 `submission.md` / `round-check.md`，无冷读记录。

纪律约束：不得为了让证据好看而补写或改写答案原文。故本节留空待补——**主 agent 把答题实例的 8 条原文（一字不改）补入本节后，V-8 的「8 条答案」才算齐**。第 3.1 的逐题判分不依赖原文，可直接使用。

## 4 两个实例 id 与判分口径

- 答题实例 id = `answer-20261209003127`；判卷实例 id = `judge-5e8835acf53c`。**两 id 不同**，答题与判卷分属两个独立实例（未自证自判），TC-065 的「答题 id = 判卷 id → 判红」条件不成立。

### 裁定 E（V-8 冷读记 7/8，不记 8/8）

**结论一（未达 8/8 的原因）**：第 8 问「它对应哪个词表 id」在本卡上**结构性不可答**。卡面只渲染词表条目的 **label**（如 `不用于：修改业务代码、写实现方案、或只读的议会评审（那走 reviewer-qa）`），词表 id（`no-business-code` / `no-impl-plan` / `no-readonly-review`，见 `data/docgen/models/vocab-approvals.jsonl:12`、`:13`、`:14`）按设计不入卡。故 TC-064 的「冷读八问 8/8」记为**未达**，实质结论写成：**可答题 7/7 全对 + 1 题结构性不可答**。

**结论二（另一种读法，留痕但不作判分依据）**：若把「词表 id」理解为**席 id**（卡面 `name: senior-sdet` 正是 `vocab-approvals.jsonl` 的 `seat` 列值，见 `:12`），则该题可答、总分 8/8。判卷实例按严格口径（要求卡面直接给出 id 字段）给了 0 分。两种读法并列留痕，供评审席复核；本文件不改判分。
