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

- **`FORM_IMPL_IN_DATA : 14` 是登记残余，不是 0**。构成 = 10 处 `duty.action.objects[0]` 单串内嵌 `、` + 4 处 `seat.description.children[0].args.joiner`/`lastJoiner` 传字形 `、`/`或`（归零要改算子入参形态，属改引擎）。基线语义：`FORM_IMPL_BASELINE = 14`，只判「超出基线的部分」，实际值以 `FORM_IMPL_RESIDUAL` 行同屏打印、不隐身；新增一处 → 15 → exit 1。详见 `docs/reports/evidence/2026-12-08-core-rollout/negative.md:39`（原文子串 `FORM_IMPL_BASELINE = 14` 是登记残余，裁定 D / T11）。
- `SKILL_REF_WARN : 2` 是非失败码（不计入判红）；派发里写「13 个码」，按六器实际输出逐行数是 **16 个失败码行**（slots 4 + contracts 2 + single-source 3 + attribution 4 + vocab 2 + skill-refs 1），其中**15 行为 `0`**，另 1 行 `FORM_IMPL_IN_DATA : 14` 是**登记残余**（构成 = 10 `objects` + 4 `joiner`/`lastJoiner`，基线语义见 `docs/reports/evidence/2026-12-08-core-rollout/negative.md:39`）；另有 2 个非失败码行（`FORM_IMPL_RESIDUAL : 14`、`SKILL_REF_WARN : 2`）。故本页的口径是「**无未登记违规**」，不是「零违规」。

## 3 八问逐题答案 + 逐题判分

### 3.1 逐题判分（判卷实例 `judge-5e8835acf53c`）

| # | 问题 | 分 | 判卷理由（判卷实例原文） |
|---|---|---|---|
| 1 | 这张卡的触发条件是什么？ | 1 | `:10`「触发：当需要为 PRD、spec 设计并编写测试用例…」原文一致 |
| 2 | 它做什么动作、对哪些对象？ | 1 | `:11`「动作：对PRD与spec与rule 理解度题做测试设计」原文一致 |
| 3 | 它产出什么？ | 1 | 六字段 `:50-59`、校验 `:63-64`、证据含文件:行号 `:17` 均在卡（引行号偏移，无实质错） |
| 4 | 它的落点在哪？ | 1 | `:74`「写文件：只限本次 spec 同目录」、`:75` 不跑命令、`:18` 写回一致 |
| 5 | 它用什么视角维度？ | 1 | `:38-47` 本席清单恰 10 条，所列名称逐条对得上（`:38` 摘句在卡） |
| 6 | 它的越界声明是什么（`notFor` 指向哪）？ | 1 | 卡上确无 notFor 字段；`:3`「不用于…（那走 reviewer-qa）」指向正确，`:79` 亦在卡 |
| 7 | 它的判定标准写在哪条清单里？ | 1 | `:36` 判据列 hit/miss/na 与废卡规则一致；`:38-47` 判定方均为「本席」 |
| 8 | 它对应哪个词表 id？ | 0 | 卡上无此字段（已查 frontmatter、职责、一定会、禁止、本席清单、输出格式、权限） |

**总分 7/8**（第 1…7 问各 1 分，第 8 问 0 分）。判卷实例原话：「这张卡能独立回答前 7 问，但第 8 问所需的词表 id 在卡上不存在对应字段，因此无法独立回答全部 8 问。」

### 3.2 答题原文 8 条（答题实例 `answer-20261209003127`，一字未改）

```
1. 触发是 frontmatter description 与职责段的「触发：」，条件为「当需要为 PRD、spec 设计并编写测试用例（testcase.md），或为 rule 出理解度题，或专门找出被忽视的边界与失败场景」（`output/agents/senior-sdet.md:10`「触发：当需要为 PRD、spec 设计并编写测试用例」）。
2. 动作是「对PRD与spec与rule 理解度题做测试设计，逐条给出覆盖与判据，结论写回 testcase 文件」，对象即 PRD、spec、rule 理解度题三类（`output/agents/senior-sdet.md:11`「动作：对PRD与spec与rule 理解度题做测试设计」）。
3. 产出 testcase 文件（testcase.md），按「输出格式」必填 6 字段：覆盖、前置、步骤、预期、判据、给开发的建议，校验「测试用例行全在」「输出首行非空」；「一定会」段另要求每行证据栏含文件:行号（`output/agents/senior-sdet.md:52`「必填字段：」）。
4. 落点写文件「只限本次 spec 同目录」，「跑命令：不跑任何命令」，判定结果「判定写回 testcase 文件」（`output/agents/senior-sdet.md:74`「写文件：只限本次 spec 同目录」）。
5. 视角维度是「本席清单」的 10 条核对项：输入空间、状态与转移、失败面、判据来源、确定性、回归资产、判别力、盲点雷达、覆盖账、出题分支覆盖（`output/agents/senior-sdet.md:38`「SDET 席卡：输入空间核对」）。
6. 卡上没有名为 notFor 的字段，越界声明写在 description 的「不用于：修改业务代码、写实现方案、或只读的议会评审（那走 reviewer-qa）」，指向 reviewer-qa；另有「不裁决他人分歧；无中断评审的权力」（`output/agents/senior-sdet.md:3`「不用于：修改业务代码、写实现方案、或只读的议会评审（那走 reviewer-qa）」）。
7. 判定标准写在「本席清单」表格，取值为 hit/miss/na、miss 须写 reason 否则算废卡、na 须写明不适用理由，判定方一栏均为「本席」（`output/agents/senior-sdet.md:36`「判据（判定取值：hit（命中）、miss（未命中）、na（不适用）」）。
8. 卡上未写：我查过 frontmatter（name/description/tools 三个字段）、「职责」「一定会」「禁止」「本席清单」「输出格式」「权限」各段，均无词表 id 字段。
```

> 原文自标行号 `:52` 为 `| # | 字段 |` 表头，`必填字段：` 实为 `:50`；按原文保留不改（答案原文一字未动）。
>
> 采集方式：答题实例为独立冷读实例，只读 `output/agents/senior-sdet.md` 一张卡作答（未读模型 JSON、生成器代码与设计文档）；原文由主 agent 从该实例的返回逐字转录（含它自己标的行号），未做改写。

## 4 两个实例 id 与判分口径

- 答题实例 id = `answer-20261209003127`；判卷实例 id = `judge-5e8835acf53c`。**两 id 不同**，答题与判卷分属两个独立实例（未自证自判），TC-065 的「答题 id = 判卷 id → 判红」条件不成立。

### 裁定 E（V-8 冷读记 7/8，不记 8/8）

**结论一（未达 8/8 的原因）**：第 8 问「它对应哪个词表 id」在本卡上**结构性不可答**。卡面只渲染词表条目的 **label**（如 `不用于：修改业务代码、写实现方案、或只读的议会评审（那走 reviewer-qa）`），词表 id（`no-business-code` / `no-impl-plan` / `no-readonly-review`，见 `data/docgen/models/vocab-approvals.jsonl:12`、`:13`、`:14`）按设计不入卡。故 TC-064 的「冷读八问 8/8」记为**未达**，实质结论写成：**可答题 7/7 全对 + 1 题结构性不可答**。

**结论二（另一种读法，留痕但不作判分依据）**：若把「词表 id」理解为**席 id**（卡面 `name: senior-sdet` 正是 `vocab-approvals.jsonl` 的 `seat` 列值，见 `:12`），则该题可答、总分 8/8。判卷实例按严格口径（要求卡面直接给出 id 字段）给了 0 分。两种读法并列留痕，供评审席复核；本文件不改判分。
