# rule 评测多模型支持（目录迁移 + script 改造）测试用例

> 被测 spec：`docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md`（下称 spec，`spec:N` 指其第 N 行）。
> 编写者：senior-sdet（独立上下文编写者）。编写日期：2026-11-20。修订：2026-11-20 第 1 轮互审对齐（G1–G8，新增 TC-EXEC-12 / TC-EXEC-13）；第 2 轮互审再对齐——G9–G12 处理结果标注于 §8（第 2 轮问题清零），新增 TC-EXEC-14，TC-CLEAN-03 补 overall 断言（G9 落定），TC-EXEC-12 判据改按钉死行格式机械核对（G10 落定），全部 `spec:N` 锚按当前 spec 行号重新校准（spec §4.2 增第 8 条，spec:89 起行号 +1 漂移）。
> **独立性声明**：spec 作者为主 agent（[spec:3](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L3)「编写者：主 agent」），本文件编写者为 senior-sdet，二者不是同一实例；本文件未继承 spec 作者的任何判断，条款解读分歧见 §8「给开发的建议」。
> 输出约定：本文所有步骤命令默认在仓库根目录（`d:/Seed/retro-skills`）执行，PowerShell 与 POSIX bash 通用（JSON 参数一律单引号包裹）；`spec:N` 锚均为 [spec](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md) 行号。

## 0 存量数据保护声明（先读这里）

**存量数据一律不得直接操作。** 涉及现仓真实数据（DeepSeek-V4.1-Flash 的 27 份执行复述、48 份理解度 run、两份 manifest、9 份提交账）的用例，必须先用本文 §A 的复制命令把 `tools/docgen/models/rules/jsons/evidence-before-conclusion/` 整目录复制到 `tmp/` 下的夹具根，再对夹具执行。依据：

1. 夹具落点 `tmp/` 受 [.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)（行原文子串「tmp/」）覆盖，写入夹具不会污染 `git status`，也不进版本库。
2. 复制源目录受 git 管理（spec:154 假设 3「数据目录……受 git 管理」，本席以 Glob 抽查确认现仓该目录文件均在，DeepSeek 存量 run 如 `understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C01-20261119-01.json` 存在）。
3. 所有带 `--root` 的脚本（[rule-run.mjs:357](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L357) `const rootOf = (flags) => (flags.root ? resolve(flags.root) : REPO)`、[rule-exec.mjs:859](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L859)、[rule-report.mjs:684](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L684)、[rule-clean.mjs:36](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L36)）均支持夹具重定向，无任何用例需要碰真数据。
4. 源数据未动的核对判据：每个夹具类用例的判据都含「真数据目录 sha256 / git status 不变」或「夹具与源逐字节一致」之一（命令见 §A）。

## 1 实施状态（如实记录，断言以 spec 为准）

- **spec 未落盘为仓库既有文件**：spec 是本轮新写的设计文档；实现（scripts 四脚本 + migrate 子命令 + report 多模型）**尚未动工**。证据：[rule-run.mjs:516](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L516) 子命令白名单仍是 `['record', 'judge', 'status']`（无 migrate）；[rule-run.mjs:135](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L135) `computeStatus` 仍只按 `specVersion` 圈定（行原文子串「runs.filter((r) => r.specVersion === specVersion)」）；[rule-exec.mjs:748](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L748) `judgeTask` 仍取 `runs.slice(-3)` 无模型圈定；[rule-report.mjs:344](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L344) `primaryModel` 仍是众数单值（行原文子串「出现次数最多的 modelId」语义，代码为 `sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'unknown'`）；[rule-clean.mjs:171](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L171) 清理仍按 runId 裁剪而非按模型裁键。
- **spec 已按第 1、2 轮互审修订**（本席 12 条建议 G1–G12 全部落款为 spec 条款；处理结果逐条标注于 §8，第 2 轮问题清零）；实现仍未动工，上列现状锚仍有效。
- 因此本文件的**预期与判据全部以 spec 条款为准**（现状仅用于构造前置与对照）；实现合入后按判据逐条复核，若实现与 spec 不符，以判据记录偏差、不代改实现。
- 判据里标注「现状锚」的行描述的是当前脚本行为（迁移前基线），标注「spec 锚」的行描述目标行为。

## 2 术语表（中文解释）

| 术语 | 中文解释 | 出处 |
|---|---|---|
| 圈定 | 判定或统计前把 run 集合按维度过滤；本文把单一 specVersion 圈定升级为 (specVersion, modelId) 双圈定 | [spec:10](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L10) |
| byModel | manifest 里按模型分键的结构：`questions.<qid>.models.<modelId>` 承载该模型对该题的判定结果 | [spec:11](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L11) |
| 主模型 | 一份四维报告对应的模型；旧实现取 manifest 里出现次数最多的 modelId（众数），新实现一模型一报告 | [spec:12](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L12) |
| 迁移幂等 | 同一数据目录重复跑 migrate，第二次起为 no-op，不报错、不改文件 | [spec:13](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L13) |
| 一次通过门 | 执行度前置门：accepted 提交中存在 attempt > 1 即不合格；多模型后按模型圈定判定 | [spec:14](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L14) |
| 复述 | 每份执行 run 由 3 个独立复述 agent 逐条重述义务判定；文件名 `<runId>-<replayerId>.json` | [spec:15](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L15) |
| 正例 | 验证 spec 规定行为正确发生的用例 | 本文件约定 |
| 负例 | 验证错误输入 / 错误状态被拒绝或如实记红的用例 | 本文件约定 |
| 边界 | 验证临界值、兼容性、幂等、不变量等非典型路径的用例 | 本文件约定 |
| 夹具 | 从真数据复制到 `tmp/` 的操作副本，所有破坏性步骤只落在夹具上 | §0 |

## 3 SDET 席卡核对（逐项原文摘句，全部命中）

| # | 条目 | 判定 | 原文摘句（均出自 spec） |
|---|---|---|---|
| 1 | 输入空间核对 | hit | spec:34「现有数据目录 `tools/docgen/models/rules/jsons/<id>/{understanding,execution}/`（含旧布局数据）」；spec:10「把现有单一 `specVersion` 圈定升级为 `(specVersion, modelId)` 双圈定」 |
| 2 | 状态与转移核对 | hit | spec:44「每题（或任务）× 每模型是**独立的状态机**，状态枚举与转移沿用现有实现」；spec:67「读侧若 `questions.<qid>` 缺 `models` 键（旧结构），视作单模型 manifest」 |
| 3 | 失败面核对 | hit | spec:117-126 F1–F10 十条失败面表（F1「attempts 超 3 判 `failed`」…F10「口径不变，attempt 计数改为按模型圈定后的口径」；F3 已按两阶段提交改写「报错停，exit 2，删除已复制新文件，源保持尝试前布局」） |
| 4 | 判据来源核对 | hit | spec:130-136 AC1–AC7 七条验收判据（AC1「每题状态与迁移前一致」…AC7「`node --test` 全过」） |
| 5 | 确定性核对 | hit | spec:109「判定结果必须与迁移前 manifest 逐题一致」＋「任一阶段失败 → 删除已复制的新文件，源目录与 manifest 保持尝试前布局」；spec:110「无平铺 replays 且 manifest 已是新结构 → no-op，exit 0」 |
| 6 | 回归资产核对 | hit | spec:40「测试：`rule-run.test.mjs` / `rule-exec.test.mjs` / `rule-report.test.mjs` 补多模型用例」；AC7（spec:136）；现有回归基线 [rule-run.test.mjs:200](file:///d:/Seed/retro-skills/scripts/rule-run.test.mjs#L200)（attempts 预算测试）、[rule-exec.test.mjs:551](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L551)（firstPass 派生测试） |
| 7 | 判别力核对 | hit | spec:63「`overall` 语义升级：所有「有数据的 (题, 模型)」状态都为 `pass` 才 `pass`」；AC5（spec:134）「token / 性能数字等于按模型过滤后的求和（fixture 断言，防串账）」 |
| 8 | 盲点雷达核对 | hit | spec:113-126 失败面表 + spec:138-146 风险表（「manifest 结构变更波及…读侧」「judge 循环判定改变 CLI 语义」） |
| 9 | 覆盖账核对 | hit | spec:71-111 §4.1–§4.5 五个模块条款（含 §4.2-8 循环失败处置） + spec:42-67 §3 状态与转移；本文件 §6 覆盖账逐条对账 |
| 10 | 出题分支覆盖核对 | hit | 本文件 §5 总表 50 例（正 19 / 负 12 / 边界 19，负+边界 ≥ 正）+ §6 覆盖账非空 |

## 4 用例正文

### 4.0 夹具准备

#### TC-FIX-01（边界）夹具复制与源数据保护
- **覆盖**：§0 声明；spec:34（输入目录）；spec:154（假设 3 数据受 git 管理）。
- **前置**：仓库根目录；工作区无未提交改动（`git status --porcelain` 为空）。
- **步骤**：
  1. 执行 §A 命令 A1，把存量数据复制到 `tmp/tc-fixture`；
  2. 执行 §A 命令 A2（夹具 manifest 与源逐字节比对）；
  3. 记录源数据快照：`git status --porcelain`。
- **预期**：A1 输出 `fixture-ok`；A2 输出 `fixture=source`；`git status --porcelain` 输出为空（源数据未动）。
- **判据**：A2 比对结果 `fixture=source`（机械：两文件 sha256 相等）；`git status --porcelain` 输出 0 行（锚：[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)「tmp/」被忽略 + spec:154）。

### 4.1 §3 状态与转移（byModel 结构 / overall / 兼容读取）

#### TC-S3-01（正）judge 后 manifest 落 byModel 结构
- **覆盖**：spec:56-60（byModel JSON 形态）；spec:76（§4.1-4 outcome 挂 `questions.<qid>.models.<modelId>`）。
- **前置**：执行 §A A5 建 `tmp/tc-mm` 夹具（1 题 C01，键 `['C']`，ModelA/ModelB 各 3 份 run）。
- **步骤**：`node scripts/rule-run.mjs judge --rule demo --root tmp/tc-mm --question C01 --model ModelA`；然后读取 manifest：
  `node -e "const m=require('./tmp/tc-mm/tools/docgen/models/rules/jsons/demo/understanding/manifest.json');console.log(JSON.stringify(m.questions.C01.models))"`
- **预期**：`models.ModelA` 存在且含 `status:'pass'`、`runIds`（3 个）、`attempts:3`；旧单值键 `questions.C01.status` 不再直接承载判定（判定值在模型键下）。
- **判据**：`m.questions.C01.models.ModelA.status === 'pass'` 且 `attempts === 3` 且 `runIds.length === 3`（spec 锚 [spec:56-60](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L56-L60)「`"questions": { "C01": { "models": { … } } }`」；现状锚 [rule-run.mjs:292](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L292)「manifest.questions[questionId] = {」为单值写入，实现后应消失该形态）。

#### TC-S3-02（边界）overall 语义升级：有数据的 (题, 模型) 全 pass 才 pass
- **覆盖**：spec:63（overall 语义升级）。
- **前置**：执行 §A A5 建 `tmp/tc-mm`；再给 ModelB 录 3 份错误答案 run：`node scripts/rule-run.mjs record --rule demo --root tmp/tc-mm --question C01 --answer '["X"]' --model ModelB --prompt p1 --context ctx-b4 --attempt-kind normal`（并在 ctx-b5、ctx-b6 各录一份，共 3 份）。
- **步骤**：`node scripts/rule-run.mjs judge --rule demo --root tmp/tc-mm --question C01 --model ModelA` 与 `--model ModelB` 各跑一次；读 `manifest.overall`。
- **预期**：ModelA 判 pass、ModelB 判 failed（答案偏离键），`overall` 为 `fail`。
- **判据**：`m.overall === 'fail'` 且 `models.ModelA.status==='pass'` 且 `models.ModelB.status==='failed'`（spec 锚 [spec:63](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L63)「有任一模型 fail 即 fail；无数据不算」）。

#### TC-S3-03（边界）statusCounts / 理解度分按模型派生，挂在模型键下
- **覆盖**：spec:64（`statusCounts` / `understandingScore` 改为按模型派生，结果挂 manifest 顶层 `models.<modelId>` 下；题目级 `questions.<qid>.models.<modelId>` 只放判定字段）。
- **前置**：TC-S3-02 完成后的 `tmp/tc-mm`。
- **步骤**：读 manifest：`node -e "const m=require('./tmp/tc-mm/tools/docgen/models/rules/jsons/demo/understanding/manifest.json');console.log(JSON.stringify({topSc:m.statusCounts,topUs:m.understandingScore,modelKeys:Object.keys(m.models||{}),modelA:m.models&&m.models.ModelA}))"`。
- **预期**：顶层不再有全模型混算的 `statusCounts` / `understandingScore`；`m.models.ModelA.statusCounts` 与 `m.models.ModelA.understandingScore` 存在且为 ModelA 单模型视图的派生值。
- **判据**：`m.models.ModelA.understandingScore` 存在且其值与单模型视图重算一致（用 §A A9 命令复算 ModelA 视图比对相等）；顶层 `m.statusCounts` 与 `m.understandingScore` 均为 undefined（spec 锚 [spec:64](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L64)「结果挂 **manifest 顶层 `models.<modelId>` 下**」；现状锚 [rule-run.mjs:306](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L306)「manifest.understandingScore = scoreUnderstanding(…)」为全量混算）。

#### TC-S3-04（边界）skipped / nodes / stale 模型无关，留在顶层
- **覆盖**：spec:65（`skipped` / `nodes` / `stale` 留在顶层）。
- **前置**：`tmp/tc-mm` 已判（TC-S3-01 后）。
- **步骤**：读 manifest 顶层键：`node -e "const m=require('./tmp/tc-mm/tools/docgen/models/rules/jsons/demo/understanding/manifest.json');console.log(JSON.stringify({skipped:m.skipped,stale:m.stale,nodes:m.nodes}))"`。
- **预期**：三个键仍在 manifest 顶层（不进模型键）；`nodes` 内容与题目 dependsOn 派生一致。
- **判据**：`m.skipped`/`m.stale`/`m.nodes` 三个顶层键存在且类型不变（spec 锚 [spec:65](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L65)「模型无关，留在顶层」；现状锚 [rule-run.mjs:254](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L254)「manifest.nodes = buildNodes(questions)」）。

#### TC-S3-05（边界）兼容读取：旧单值 manifest 行为与现在完全一致（F7 读侧）
- **覆盖**：spec:67（兼容读取）；F7（spec:123）。
- **前置**：新建夹具 `tmp/tc-old`（复制 A5 的 questions.json），手工写一份**旧单值** manifest：`node -e "const f=require('fs');const p='tmp/tc-old/tools/docgen/models/rules/jsons/demo/understanding/manifest.json';f.writeFileSync(p,JSON.stringify({rule:'demo',version:'v2',overall:'fail',skipped:[],statusCounts:{},questions:{},stale:[],nodes:{}}))"`；录 ModelA 3 份 run（A5 同款 record 命令换 `--root tmp/tc-old`）。
- **步骤**：`node scripts/rule-run.mjs judge --rule demo --root tmp/tc-old --question C01 --model ModelA`；随后用**读侧**入口 `node scripts/rule-run.mjs status --rule demo --root tmp/tc-old`。
- **预期**：判定结果与单模型现状一致（pass）；status 输出该题状态正常；读侧不因旧结构（判定前）缺 `models` 键报错。
- **判据**：status stdout 含 `C01` 行且状态为 `pass`；judge 后 manifest 中该题字段值与 TC-S3-01 单模型结果逐字段相等（spec 锚 [spec:67](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L67)「模型从 `runIds` 对应 run 文件的 `modelId` 反推，行为与现在完全一致」）。

#### TC-S3-06（正）题目 × 模型是独立状态机：同题两模型状态可不同
- **覆盖**：spec:44（每题 × 每模型独立状态机）；spec:46（执行度同构）。
- **前置**：执行 §A A5 建 `tmp/tc-mm2`（ModelA 3 份正确答案 + ModelB 3 份错误答案，构造方式同 TC-S3-02 前置）。
- **步骤**：分别 `judge --model ModelA` 与 `judge --model ModelB`；读 manifest 两键状态。
- **预期**：`models.ModelA.status='pass'` 与 `models.ModelB.status='failed'` 同时存在于同一题下，互不覆盖。
- **判据**：两键状态如上且 `Object.keys(m.questions.C01.models).length === 2`（spec 锚 [spec:44](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L44)「独立的状态机……只把「谁的状态」从「题目」改为「题目 × 模型」」）。

### 4.2 §4.1 rule-run.mjs（理解度）

#### TC-RUN-01（正）judge `--model` 圈定：两模型并存不报 attempts 超 3（AC3 理解度侧）
- **覆盖**：spec:73（§4.1-1 每模型每 specVersion 3 份）；spec:77（§4.1-5 `--model`）；AC3（spec:132）。
- **前置**：`tmp/tc-mm`（§A A5，ModelA 3 + ModelB 3，共 6 份 run）。
- **步骤**：`node scripts/rule-run.mjs judge --rule demo --root tmp/tc-mm --question C01 --model ModelA`；读 manifest。
- **预期**：exit 0；不出现「attempts 超 3（6）」；`models.ModelA.status='pass'`，`attempts=3`（按模型圈定）。
- **判据**：命令退出码 0；stdout 无 `attempts 超 3`；`m.questions.C01.models.ModelA.attempts === 3`（spec 锚 [spec:73](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L73)「预算 3 份 = **每模型每 specVersion 3 份**」；现状锚 [rule-run.mjs:137-138](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L137-L138) 全量 counted 超 3 即 failed——6 份在现状实现下必红，实现后必须转绿）。

#### TC-RUN-02（负）同模型同题第 4 份 run → 该模型 failed，另一模型不受影响（F1 / AC4）
- **覆盖**：F1（spec:117）；AC4（spec:133）；spec:73。
- **前置**：TC-RUN-01 完成后，给 ModelA 补第 4 份：`node scripts/rule-run.mjs record --rule demo --root tmp/tc-mm --question C01 --answer '["C"]' --model ModelA --prompt p1 --context ctx-a4 --attempt-kind normal`。
- **步骤**：`node scripts/rule-run.mjs judge --rule demo --root tmp/tc-mm --question C01 --model ModelA`；再 `judge --model ModelB`；读两键状态。
- **预期**：ModelA 状态 `failed`，reasons 含「attempts 超 3（4）」；ModelB 仍 `pass`。
- **判据**：`m.questions.C01.models.ModelA.status==='failed'` 且 reasons 含「attempts 超 3」子串；`m.questions.C01.models.ModelB.status==='pass'`（spec 锚 [spec:117](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L117)「attempts 超 3 判 `failed`（口径不变，只是圈定单位从 specVersion 变为 specVersion+model）」；AC4 锚 [spec:133](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L133)「模型 B 不受影响」）。

#### TC-RUN-03（正）judge 不带 `--model`：对有 run 的所有模型循环判定（F2）
- **覆盖**：spec:77（§4.1-5 不给则循环判定，替代旧全量混判）；F2（spec:118）。
- **前置**：`tmp/tc-mm`（ModelA 3 + ModelB 3，且 ModelA 已被 TC-RUN-02 判 failed 也行；为结果确定，本例用 TC-RUN-01 后、TC-RUN-02 前的状态）。
- **步骤**：`node scripts/rule-run.mjs judge --rule demo --root tmp/tc-mm --question C01`（不带 `--model`）；读 manifest。
- **预期**：`models.ModelA` 与 `models.ModelB` 两键各自写入状态（都是 pass），无混判红；命令退出码 0。
- **判据**：`Object.keys(m.questions.C01.models).sort()` 深等于 `['ModelA','ModelB']`，两键 status 均 `'pass'`（spec 锚 [spec:77](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L77)「不给则对该题下所有有 run 的模型循环判定（替代旧的全量混判）」；退出码锚 [spec:89](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L89)「循环结束后……全部成功 → exit 0」（G11 修订落款，理解度 judge 与执行度 judgeTask 同规）；现状锚 [rule-run.mjs:494](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L494) runJudge 无 model 参数）。

#### TC-RUN-04（边界）attemptNo 按 (questionId, specVersion, modelId) 内递增
- **覆盖**：spec:74（§4.1-2）。
- **前置**：`tmp/tc-mm` 六份 run 已录（A5）。
- **步骤**：读 6 份 run 文件的 `attemptNo`：`node -e "const f=require('fs'),p=require('path');const base='tmp/tc-mm/tools/docgen/models/rules/jsons/demo/understanding/runs';const out=[];const w=d=>{for(const e of f.readdirSync(d,{withFileTypes:true})){const x=p.join(d,e.name);e.isDirectory()?w(x):out.push([x.split(p.sep).slice(-2).join('/'),JSON.parse(f.readFileSync(x,'utf8')).attemptNo])}};w(base);console.log(JSON.stringify(out))"`。
- **预期**：ModelA 的 3 份 attemptNo 为 1、2、3；ModelB 的 3 份 attemptNo 也是 1、2、3（不是 4、5、6）；6 个 runId 互异。
- **判据**：两模型各自 attemptNo 集合均深等于 `[1,2,3]`，且 6 个 runId 两两不同（spec 锚 [spec:74](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L74)「`attemptNo` 改为 `(questionId, specVersion, modelId)` 内递增」＋「**runId 生成规则不变**（当日序号 `seq` 仍按全量计数）……避免两模型同日同题生成相同 runId 互相覆盖」——G7 修订已落款，本判据的「runId 两两不同」即防实现顺手改 seq 的坑；现状锚 [rule-run.mjs:114](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L114)「attemptNo: runs.length + 1」全量计数）。

#### TC-RUN-05（边界）record 落盘路径保持两级、readRuns 保持递归读
- **覆盖**：spec:75（§4.1-3 落盘路径已两级，不动；readRuns 已递归读，不动）。
- **前置**：`tmp/tc-mm`（A5 录制后）。
- **步骤**：列目录验证两级形态：`node -e "const f=require('fs');console.log(JSON.stringify(f.readdirSync('tmp/tc-mm/tools/docgen/models/rules/jsons/demo/understanding/runs')))"`，并列出轮次目录下一层。
- **预期**：runs 下只有 `<日期>-v2/<模型>/` 两级（如 `runs/20261120-v2/ModelA/C01-20261120-01.json`），run 文件全部在模型层。
- **判据**：`runs` 顶层无 `.json` 文件（全为目录），每个模型目录内 run 文件名匹配 `C01-\d{8}-\d{2}\.json`（spec 锚 [spec:75](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L75)「`record` 落盘路径已两级，不动」；现状锚 [rule-run.mjs:123](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L123)「runs/<轮次(日期-specVersion)>/<模型>/<runId>.json」）。

#### TC-RUN-06（负）旧单值 manifest 在新代码下 judge：原地升级为 byModel 再写（F7 写侧）
- **覆盖**：F7（spec:123）；spec:76（读到旧结构先原地升级）。
- **前置**：TC-S3-05 的 `tmp/tc-old` 判定后，把 manifest 手工回退成旧单值形态：`node -e "const f=require('fs');const p='tmp/tc-old/tools/docgen/models/rules/jsons/demo/understanding/manifest.json';const m=JSON.parse(f.readFileSync(p,'utf8'));const q=m.questions.C01.models.ModelA;m.questions.C01={...q};delete m.questions.C01.models;f.writeFileSync(p,JSON.stringify(m,null,2))"`。
- **步骤**：再录 ModelB 3 份 run 并 `judge --model ModelB`；读 manifest。
- **预期**：manifest 变为 byModel：`questions.C01.models.ModelA`（反推自旧 runIds 的 run 文件 modelId）与 `models.ModelB` 并存，ModelA 原有字段值不变。
- **判据**：`m.questions.C01.models.ModelA.status === m.questions.C01.models.ModelB.status === 'pass'`，且 ModelA 键下 `runIds` 与升级前单值键 `runIds` 相等（spec 锚 [spec:123](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L123)「读时原地升级为 byModel 再写，行为等价（模型反推自 runIds）」）。

#### TC-RUN-07（正）statusReport 按模型分行输出
- **覆盖**：spec:78（§4.1-6 输出按模型分行 `<qid>\t<modelId>\t<status>\tattempts=N\truns=<runId,...>`，保留 `runs=` 证据列）。
- **前置**：`tmp/tc-mm` 两模型已判（TC-RUN-03 后）。
- **步骤**：`node scripts/rule-run.mjs status --rule demo --root tmp/tc-mm`，捕获 stdout。
- **预期**：每个 (题, 模型) 一行，形如 `C01\tModelA\tpass\tattempts=3\truns=<runId,...>`（保留 `runs=` 证据列）；两模型两行。
- **判据**：stdout 匹配正则 `/^C01\tModelA\tpass\tattempts=3\truns=.+/m` 与 `/^C01\tModelB\tpass\tattempts=3\truns=.+/m`，且匹配行数 ≥2（spec 锚 [spec:78](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L78)「输出按模型分行，保留现有 `runs=` 证据列：`<qid>\t<modelId>\t<status>\tattempts=N\truns=<runId,...>`」——G8 修订已落款；现状锚 [rule-run.mjs:507](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L507) 现格式 `${r.id}\t${r.status}\tattempts=${r.attempts}\truns=…` 无模型列，实现后新增模型列且 runs= 列不丢）。

#### TC-RUN-08（负）`--model` 指向无 run 的模型：不落该模型键
- **覆盖**：spec:77（§4.1-5 给了只判该模型）+ 现有 run 不足语义推论。
- **前置**：`tmp/tc-mm` 判定后。
- **步骤**：`node scripts/rule-run.mjs judge --rule demo --root tmp/tc-mm --question C01 --model NoRun`；读 manifest。
- **预期**：exit 1（run 不足 3 份），stderr 含「run 不足 3 份」；manifest 不新增 `models.NoRun` 键。
- **判据**：退出码 1；`m.questions.C01.models.NoRun === undefined`（判据来源：spec:77 圈定语义 + 现状锚 [rule-run.mjs:273](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L273)「if (!outcome.status) throw fail(1, …)」run 不足抛 exit 1 的既有语义；G1 已修为循环判定口径（spec:89 仅约束「不给 `--model`」的循环分支），本例 `--model` 给定时单模型路径 run 不足照旧 exit 1，语义不受影响）。

### 4.3 §4.2 rule-exec.mjs（执行度）

#### TC-EXEC-01（正）提交账 attempt 按 (taskId, executorId, specVersion, modelId) 计
- **覆盖**：spec:82（§4.2-1 attempt 四键计）。
- **前置**：执行 §A A6 建 `tmp/tc-ex`（T01，ModelA/ModelB 各 3 executor）。
- **步骤**：单独验证：`node --input-type=module -e "import {recordExecRun} from './scripts/rule-exec.mjs';const ans={/* 同 A6 答案对象 */};const ed='tmp/tc-ex/tools/docgen/models/rules/jsons/demo/execution';const a=recordExecRun('demo','T01',{executorId:'solo',model:'ModelA',answer:ans},{execDir:ed});const b=recordExecRun('demo','T01',{executorId:'solo',model:'ModelB',answer:ans},{execDir:ed});console.log(a.submission.attempt,b.submission.attempt)"`（答案对象逐字段复制 §A A6 的 `ans`）。
- **预期**：两次输出 `1 1`——同一 executor 同 specVersion 在两个模型下各自从 1 计。
- **判据**：stdout 为 `1 1`，且两份提交分别落在 `submissions/<日期>-v2/ModelA/T01-solo-01.json` 与 `…/ModelB/T01-solo-01.json`（spec 锚 [spec:82](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L82)「attempt 按 `(taskId, executorId, specVersion, modelId)` 计」；现状锚 [rule-exec.mjs:320-323](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L320-L323) filter 只含 executorId+specVersion，同 executor 换模型会连计）。

#### TC-EXEC-02（边界）attemptNo 按 (taskId, modelId) 内递增
- **覆盖**：spec:82（§4.2-1 attemptNo 按 `(taskId, modelId)` 内递增）。
- **前置**：`tmp/tc-ex`（A6 播种后，每模型 3 run）。
- **步骤**：读 run 文件 attemptNo：`node -e "const f=require('fs'),p=require('path');const base='tmp/tc-ex/tools/docgen/models/rules/jsons/demo/execution/runs';const out=[];const w=d=>{for(const e of f.readdirSync(d,{withFileTypes:true})){const x=p.join(d,e.name);e.isDirectory()?w(x):out.push([x.split(p.sep).slice(-2).join('/'),JSON.parse(f.readFileSync(x,'utf8')).attemptNo])}};w(base);console.log(JSON.stringify(out))"`。
- **预期**：ModelA 与 ModelB 的 attemptNo 各为 1、2、3。
- **判据**：两模型 attemptNo 集合均深等于 `[1,2,3]`（spec 锚 [spec:82](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L82)；现状锚 [rule-exec.mjs:361](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L361)「attemptNo: runs.length + 1」全量计数）。

#### TC-EXEC-03（正）judgeTask 按 `--model` 圈定 run 集合再取 3 份（AC3 执行度侧）
- **覆盖**：spec:83（§4.2-2）；AC3（spec:132）。
- **前置**：`tmp/tc-ex`（A6：ModelA 3 + ModelB 3）。
- **步骤**：`node scripts/rule-exec.mjs judge --rule demo --task T01 --root tmp/tc-ex --model ModelA --stability '[{"variant":"v1","verdict":"pass"},{"variant":"v2","verdict":"pass"},{"variant":"v3","verdict":"pass"}]'`；读 manifest：`node -e "const m=require('./tmp/tc-ex/tools/docgen/models/rules/jsons/demo/execution/manifest.json');console.log(JSON.stringify(m.tasks.T01.models&&m.tasks.T01.models.ModelA&&m.tasks.T01.models.ModelA.runIds))"`。
- **预期**：exit 0；status pass；`runIds` 3 个且全部属于 ModelA 目录下的 run（不混入 ModelB）。
- **判据**：`runIds.length===3` 且每个 runId 对应 run 文件的 modelId 均为 `'ModelA'`（spec 锚 [spec:83](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L83)「模型来源与理解度 judge 对称：CLI `--model` 给了只判该模型」——G1 修订后新口径；现状锚 [rule-exec.mjs:748](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L748)「runs.slice(-3)」无圈定）。

#### TC-EXEC-04（边界）executorId 互异只在模型内判（F9）
- **覆盖**：F9（spec:125）；spec:83（executorId 互异在模型内判）。
- **前置**：`tmp/tc-ex` 中两模型刻意用同名 executor（A6 已是 `e1/e2/e3` × 2 模型，即跨模型重复）。
- **步骤**：`node scripts/rule-exec.mjs judge --rule demo --task T01 --root tmp/tc-ex --model ModelB --stability '[{"variant":"v1","verdict":"pass"},{"variant":"v2","verdict":"pass"},{"variant":"v3","verdict":"pass"}]'`。
- **预期**：exit 0，ModelB 判 pass；不触发「executorId 必须互异」错误（跨模型重名不判失败）。
- **判据**：退出码 0 且 `m.tasks.T01.models.ModelB.status==='pass'`；负向对照——同模型内重名仍拒（另录 ModelC 三份 run 全用 executorId `e1`，judge `--model ModelC` 退出码 1 且 stderr 含「executorId 必须互异」，现状锚 [rule-exec.mjs:749](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L749)）（spec 锚 [spec:125](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L125)「模型内互异即可；跨模型重复不判失败」；圈定锚 spec:83「executorId 互异在模型内判」）。

#### TC-EXEC-05（边界）一次通过门按模型圈定 submissions
- **覆盖**：spec:83（`deriveFirstPass` 按模型圈定 submissions）；spec:14（一次通过门定义）。
- **前置**：新夹具 `tmp/tc-ex2`（A6 的 tasks.json 部分单独建）；ModelA 先录一次**被拒**提交（答案不合规，如 `recordExecRun('demo','T01',{executorId:'f1',model:'ModelA',note:'x',answer:{anchor:'见上文'}},{execDir:ed})`）再录 3 份合规 accepted（executor f1/f2/f3）；ModelB 只录 3 份合规 accepted（executor f1/f2/f3）。
- **步骤**：分别 `judge --model ModelA` 与 `judge --model ModelB`；读两键 `firstPass`。
- **预期**：`models.ModelA.firstPass === false`（A 的 accepted 里有 attempt>1）；`models.ModelB.firstPass === true`；互不污染。
- **判据**：两键 firstPass 如上（spec 锚 [spec:83](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L83)「按模型圈定 submissions」；现状锚 [rule-exec.mjs:214-221](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L214-L221) `deriveFirstPass` 只按 specVersion 过滤）。

#### TC-EXEC-06（边界）新旧复述目录各有同名文件：只认新目录（F8）
- **覆盖**：spec:84（§4.2-3 两处都有时只认新目录，防双读）；F8（spec:124）。
- **前置**：`tmp/tc-ex` 某 run（记 runId 为 R，取 `readTaskRuns` 第一个）判定资料齐备后，人为再造：把 `replays/<R>-R1.json` 复制一份到旧平铺位置 `tmp/tc-ex/.../execution/replays/<R>-R1.json`（新旧同名），并修改旧那份的 `replayerId` 为 `"OLD"`。
- **步骤**：`node scripts/rule-exec.mjs judge --rule demo --task T01 --root tmp/tc-ex --model ModelA --stability '[…三份 pass…]'`（同 TC-EXEC-03 命令）；读 manifest 的 runs 行 replays 字段。
- **预期**：replays 恰为 `['R1','R2','R3']`（全部来自新目录）；不出现「多于 3 份」错误（若双读会把 OLD 也算进去凑成 4 份而报错）。
- **判据**：`runs[0].replays` 深等于 `['R1','R2','R3']` 且退出码 0（spec 锚 [spec:84](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L84)「两处都有时只认新目录」；F8 锚 [spec:124](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L124)；现状锚 [rule-exec.mjs:411-417](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L411-L417) `readRunReplays` 用 `readdirSync(dir)` 只读单层——实现后需兼容两级且去旧）。

#### TC-EXEC-07（正）复述写入两级目录 `replays/<日期-版本>/<模型>/`
- **覆盖**：spec:85（§4.2-4 目标目录改为两级；日期-版本与模型从 runId 反查 run 文件得出）。
- **前置**：`tmp/tc-ex` 已录 run（A6，未判也可）。
- **步骤**：`node --input-type=module -e "import {readTaskRuns,recordExecReplay} from './scripts/rule-exec.mjs';const ed='tmp/tc-ex/tools/docgen/models/rules/jsons/demo/execution';const items={o1:{status:'satisfied',where:'anchor'},o2:{status:'satisfied',where:'applicability'},o3:{status:'satisfied',where:'target'},o4:{status:'na',why:'不含统计数字'},o5:{status:'na',why:'已查到结果'},o6:{status:'na',why:'未被要求不查'}};const {run}=readTaskRuns(ed,'T01')[0];const r=recordExecReplay('demo','T01',{runId:run.runId,replayerId:'RX',items},{execDir:ed});console.log(r.file)"`。
- **预期**：输出路径形如 `tmp/tc-ex/…/execution/replays/<日期>-v2/ModelA/<runId>-RX.json`（日期-版本与模型与该 run 的 specVersion / modelId 一致）。
- **判据**：文件存在且父目录两级匹配 `replays/<\d{8}-v2>/<modelId>/`，且 `replays` 根层未新增该文件（spec 锚 [spec:85](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L85)「目标目录改为 `replays/<日期-版本>/<模型>/`」；现状锚 [rule-exec.mjs:689-694](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L689-L694) 平铺写入 `join(targetDir, …)`）。

#### TC-EXEC-08（负）`--replays-dir` 越界校验保留
- **覆盖**：spec:85（「`--replays-dir` 覆盖路径的越界校验保留」）。
- **前置**：`tmp/tc-ex` 存在（无需 run）。
- **步骤**：`node scripts/rule-exec.mjs replay --rule demo --task T01 --run X --replayer R1 --items '{"o1":{"status":"satisfied","where":"anchor"}}' --replays-dir ../.. --root tmp/tc-ex`；再试绝对路径变体 `--replays-dir 'C:/Windows/tmp'`（Windows）或 `--replays-dir '/tmp'`（POSIX）。
- **预期**：两种均 exit 2，stderr 含「越界」/「绝对路径」。
- **判据**：退出码 2 且 stderr 匹配 `/越界|绝对路径/`（spec 锚 [spec:85](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L85)；现状锚 [rule-exec.mjs:400-408](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L400-L408) `resolveReplaysDir` 校验逻辑，实现后须原样保留）。

#### TC-EXEC-09（边界）replay-slim.json 不迁移不拆分
- **覆盖**：spec:86（§4.2-5 清单内容由规则正文派生、模型无关，缓存键 = sha256(规则内容 + CHECKLIST_GENERATOR_VERSION)）。
- **前置**：`tmp/tc-fixture`（TC-FIX-01）；若夹具无 `execution/replay-slim.json`，先写哨兵：`node -e "require('fs').writeFileSync('tmp/tc-fixture/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replay-slim.json',JSON.stringify({used:false,checklistSha:'sentinel',fallback:[]},null,2))"`；记录该文件 sha256。
- **步骤**：跑 TC-MIG-01 的 migrate `--yes`；重算该文件 sha256 并比对；再跑 `node scripts/rule-exec.mjs checklist --rule evidence-before-conclusion --root tmp/tc-fixture --out tmp/checklist-after.txt`，确认生成成功（缓存键逻辑未坏）。
- **预期**：replay-slim.json 字节不变；checklist 生成 exit 0。
- **判据**：migrate 前后 replay-slim.json sha256 相等；checklist 退出码 0（spec 锚 [spec:86](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L86)；现状锚 [rule-exec.mjs:547](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L547)「缓存键 = sha256(规则内容 + CHECKLIST_GENERATOR_VERSION)」不含模型）。

#### TC-EXEC-10（正）执行度 manifest 按 byModel 写入
- **覆盖**：spec:87（§4.2-6 manifest 写入按 byModel 结构，同 §3）；spec:46（执行度同构，键名 tasks）。
- **前置**：TC-EXEC-03 完成后的 `tmp/tc-ex`。
- **步骤**：读 manifest：`node -e "const m=require('./tmp/tc-ex/tools/docgen/models/rules/jsons/demo/execution/manifest.json');console.log(JSON.stringify(Object.keys(m.tasks.T01.models||{})))"`。
- **预期**：`tasks.T01.models` 含 `ModelA`（若已判 B 则含两键），判定字段挂在模型键下。
- **判据**：`Object.keys(m.tasks.T01.models)` 包含 `'ModelA'` 且 `m.tasks.T01.models.ModelA.status==='pass'`（spec 锚 [spec:87](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L87)；现状锚 [rule-exec.mjs:810](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L810)「manifest.tasks[taskId] = {」单值写入）。

#### TC-EXEC-11（负）混判防护：圈定错误的实现会被既有校验拦下
- **覆盖**：spec:83（圈定语义的否定验证）；AC3（spec:132）。
- **前置**：`tmp/tc-ex` 中两模型 executor 名刻意相同（A6 已满足：两模型都用 e1/e2/e3）。
- **步骤**：若实现未按模型圈定而直接取全局 `slice(-3)`，则 ModelA 判定会混入 ModelB 的 run（executorId 重名、run 超量）。执行 TC-EXEC-03、TC-EXEC-04（`tmp/tc-ex`）与 TC-EXEC-13（`tmp/tc-ex4`）的 judge 命令，检查是否出现 `executorId 必须互异` 或 `run 不足 3 份` 或复述对不上的错误。
- **预期**：各 judge 均干净通过（exit 0），无任何混判症状。
- **判据**：各命令退出码均 0，stderr 为空（spec 锚 [spec:83](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L83)；负向症状清单来自现状锚 [rule-exec.mjs:749](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L749) 与 [rule-exec.mjs:747](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L747) 的现有校验）。

#### TC-EXEC-12（正）`rule-exec status` 子命令按模型分行输出，格式按 spec:88 钉死五列（G3 新增条款 / G10 落定）
- **覆盖**：spec:88（§4.2-7 新增 `status` 子命令，行格式钉死 `<taskId>\t<modelId>\t<status>\tattempts=N\truns=<runId,...>`）；AC1（spec:130 执行度侧等价核对使用该命令）。
- **前置**：`tmp/tc-ex4`（A6 同款命令换根路径播种）两模型已判——先执行 TC-EXEC-13 的不带 `--model` 判定（或对两模型各跑一次 TC-EXEC-03 同款 `--model` 判定）。
- **步骤**：
  1. `node scripts/rule-exec.mjs status --rule demo --root tmp/tc-ex4 > tmp/exec-status-out.txt`（PowerShell 下重定向须加 `-Encoding utf8`，避免 UTF-16 干扰，同 TC-MIG-03）；
  2. 机械核对：`node -e "const f=require('fs');const rows=f.readFileSync('tmp/exec-status-out.txt','utf8').split(/\r?\n/).filter(l=>/^T01\t/.test(l));console.log(JSON.stringify(rows.map(r=>r.split('\t'))))"`。
- **预期**：每任务每模型一行，格式恰为五列：`T01\tModelA\tpass\tattempts=3\truns=<runId,...>` 与 `T01\tModelB\tpass\tattempts=3\truns=<runId,...>`，无缺列无多余列。
- **判据**：步骤 2 输出中 ModelA 行与 ModelB 行各 ≥1，每行按 `\t` 切分恰 5 列，且第 1 列 `T01`、第 3 列 `pass`、第 4 列匹配 `/^attempts=\d+$/`、第 5 列匹配 `/^runs=.+$/`（runs= 证据列存在且非空）（spec 锚 [spec:88](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L88)「行格式与理解度一致：`<taskId>\t<modelId>\t<status>\tattempts=N\truns=<runId,...>`」——G10 修订落款，判据可机械核对 tab 分列数与 runs= 列存在；现状锚 [rule-exec.mjs:1041](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1041) 子命令白名单无 `status`——实现后须新增）。

#### TC-EXEC-13（正）judgeTask 不带 `--model`：对该任务下所有有 run 的模型循环判定（G1 新分支）
- **覆盖**：spec:83（§4.2-2「不给则对该任务下所有有 run 的模型循环判定」——G1 修订后新口径的「不给」分支）；F2（spec:118 执行度侧）。
- **前置**：新夹具 `tmp/tc-ex4`（A6 同款命令换根路径 `tmp/tc-ex4` 播种，ModelA 3 + ModelB 3，executorId 两模型同名；为独立可复跑不与 TC-EXEC-04 的 ModelC 注入共用夹具）。
- **步骤**：`node scripts/rule-exec.mjs judge --rule demo --task T01 --root tmp/tc-ex4 --stability '[{"variant":"v1","verdict":"pass"},{"variant":"v2","verdict":"pass"},{"variant":"v3","verdict":"pass"}]'`（不带 `--model`）；读 manifest：`node -e "const m=require('./tmp/tc-ex4/tools/docgen/models/rules/jsons/demo/execution/manifest.json');console.log(JSON.stringify(Object.keys(m.tasks.T01.models||{})))"`。
- **预期**：exit 0；`tasks.T01.models` 同时出现 `ModelA` 与 `ModelB` 两键，各自 status pass；无混判症状。
- **判据**：`Object.keys(m.tasks.T01.models).sort()` 深等于 `['ModelA','ModelB']` 且两键 status 均 `'pass'`（spec 锚 [spec:83](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L83)「不给则对该任务下所有有 run 的模型循环判定」＋ [spec:89](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L89)「全部成功 → exit 0」（G11 修订落款）；对称条款 spec:77 理解度侧同分支由 TC-RUN-03 覆盖；判别力：现状实现（无圈定 slice(-3)）只写单值键 `tasks.T01`、无 `models` 键，本判据实现后必须转绿）。

#### TC-EXEC-14（负）循环判定单模型失败：不中断其他模型、stdout 记录、任一失败 exit 1（G11 新增条款）
- **覆盖**：spec:89（§4.2-8 循环判定的失败处置：不给 `--model` 循环判定时，单模型失败（run 不足、超预算、归因缺失等抛错）不中断其他模型的判定，stdout 记录失败模型与原因；循环结束后有任一模型失败 → exit 1；理解度 judge 与执行度 judgeTask 同规）。
- **前置**：新夹具 `tmp/tc-ex5`（§A A10 播种：ModelA 3 份 run + 9 复述齐备；ModelB 故意只 2 份 run——run 不足 3 份）。
- **步骤**：`node scripts/rule-exec.mjs judge --rule demo --task T01 --root tmp/tc-ex5 --stability '[{"variant":"v1","verdict":"pass"},{"variant":"v2","verdict":"pass"},{"variant":"v3","verdict":"pass"}]'`（不带 `--model`），记录退出码与 stdout；读 manifest：`node -e "const m=require('./tmp/tc-ex5/tools/docgen/models/rules/jsons/demo/execution/manifest.json');console.log(JSON.stringify(Object.keys(m.tasks.T01.models||{})))"`。
- **预期**：exit 1；stdout 含 `ModelB` 及其失败原因（run 不足）；`tasks.T01.models.ModelA` 已写入且 status pass（ModelB 失败未中断 ModelA 的判定与落盘）。
- **判据**：退出码 1；stdout 匹配 `/ModelB/` 且含 `不足|失败` 子串；`m.tasks.T01.models.ModelA.status==='pass'`（spec 锚 [spec:89](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L89)「单模型失败（run 不足、超预算、归因缺失等抛错）不中断其他模型的判定，stdout 记录失败模型与原因；循环结束后有任一模型失败 → exit 1，全部成功 → exit 0」；判据注：失败模型在 manifest 中的键形态 spec:89 未钉死，落键与否均不违反明文，本判据不断言 ModelB 键，属实现自由度；理解度侧同规失败路径不另设例，happy path 的退出码断言见 TC-RUN-03）。

### 4.4 §4.3 rule-report.mjs（报告）

> 本组用例前置：报告 CLI 依赖 `scs` 公共 CLI（[rule-report.mjs:105](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L105)「请先安装公共 CLI（npm i -g skill-common-script）」）。两模型夹具 = `tmp/tc-rep`（存量复制 + §A A8 ModelB 全量播种），报告产物落 `tmp/tc-rep/docs/reports/evaluation/rule/<stamp>-evidence-before-conclusion-four-dim/`。

#### TC-REP-01（正）两模型数据完整 → 同一文件夹两份模型报告（AC5）
- **覆盖**：spec:93（§4.3-1 一文件夹多份报告）；spec:94（§4.3-2 枚举 byModel 模型各出一份）；AC5（spec:134）。
- **前置**：`tmp/tc-rep`：DeepSeek（存量）与 ModelB（A8 播种并判定）两模型理解度 16 题全判 + 执行度 3 任务全判。
- **步骤**：`node scripts/rule-report.mjs --rule evidence-before-conclusion --root tmp/tc-rep`；列出报告文件夹内容。
- **预期**：exit 0；同一 `<stamp>-evidence-before-conclusion-four-dim/` 文件夹内出现两份 `rule-four-dim-report-*.md`，文件名分别含 `DeepSeek-V4.1-Flash` 与 `ModelB`。
- **判据**：`readdirSync(报告文件夹)` 过滤 `^rule-four-dim-report-.*\.md$` 恰得 2 个文件，两个文件名分别含两模型名（spec 锚 [spec:93](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L93)「内含多份模型报告」；命名机制现状锚 [rule-report.mjs:357-365](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L357-L365) `defaultReportPath`）。

#### TC-REP-02（正）report `--model` 只出该模型
- **覆盖**：spec:94（§4.3-2 report CLI 加可选 `--model`，给了只出该模型）。
- **前置**：`tmp/tc-rep`（TC-REP-01 后，另起一个 stamp 自动新建文件夹）。
- **步骤**：`node scripts/rule-report.mjs --rule evidence-before-conclusion --root tmp/tc-rep --model ModelB`；检查最新报告文件夹。
- **预期**：只产出 1 份报告，文件名含 `ModelB`；无 DeepSeek 报告。
- **判据**：最新文件夹中 `rule-four-dim-report-*.md` 恰 1 个且含 `ModelB`（spec 锚 [spec:94](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L94)；现状锚 [rule-report.mjs:679-688](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L679-L688) `parseArgs` 无 `--model`，实现后须新增）。

#### TC-REP-03（负）数据不完整的模型跳过并说明，不产半份报告（F5，按 G4 新口径）
- **覆盖**：F5（spec:121）；spec:94（数据完整 = `questions.json` 全部适用题在该模型下已判 + `tasks.json` 全部任务在该模型下已判，不硬编码 16 题 / 3 任务）。
- **前置**：新夹具 `tmp/tc-rep2`（存量复制 + §A A8 ModelB 全量播种并判定后，删去理解度 manifest 中 C16 的 ModelB 键：`node -e "const f=require('fs');const p='tmp/tc-rep2/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/manifest.json';const m=JSON.parse(f.readFileSync(p,'utf8'));delete m.questions.C16.models.ModelB;f.writeFileSync(p,JSON.stringify(m,null,2))"`——ModelB 缺 1 题，不满足「全部适用题已判」；DeepSeek 侧完整）。
- **步骤**：`node scripts/rule-report.mjs --rule evidence-before-conclusion --root tmp/tc-rep2`；检查 stdout 与报告文件夹。
- **预期**：只产出 DeepSeek 一份报告；stdout 有针对 ModelB 的跳过说明（如「ModelB 数据不完整，已跳过」）；无 ModelB 半份报告。
- **判据**：报告文件夹中 ModelB 报告不存在（文件名过滤为 0）且 stdout 匹配 `/ModelB/` 且含「跳过|不完整」（spec 锚 [spec:121](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L121)「跳过该模型，stdout 说明，不产半份报告」＋ [spec:94](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L94)「**数据完整 = `questions.json` 全部适用题在该模型下已判 + `tasks.json` 全部任务在该模型下已判**（不硬编码 16 题 / 3 任务，其他 rule 题量不同也适用）」——G4 修订已落款）。

#### TC-REP-04（边界）token / 性能统计按模型过滤，防串账（AC5）
- **覆盖**：spec:95（§4.3-3 token / 性能统计增加模型过滤）；AC5（spec:134 防串账）。
- **前置**：`tmp/tc-rep`，且 A8 给 ModelB 执行 run 显式 `promptChars:1000, completionChars:1000`（tokenEstimate 恒 500/run × 9 = 4500）。
- **步骤**：TC-REP-01 产出两份报告后，逐份提取「作答 token 估算」行并与按模型过滤的求和比对：求和命令 `node -e "const f=require('fs'),p=require('path');const sum=(base,model)=>{let n=0,c=0;const w=d=>{for(const e of f.readdirSync(d,{withFileTypes:true})){const x=p.join(d,e.name);if(e.isDirectory())w(x);else{const r=JSON.parse(f.readFileSync(x,'utf8'));if(r.modelId===model&&Number(r.tokenEstimate)>0){n+=r.tokenEstimate;c++}}}};w(base);return [n,c]};console.log('ModelB',sum('tmp/tc-rep/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/runs','ModelB'))"`。
- **预期**：ModelB 报告的「作答 token 估算」执行度侧份额 = 4500（9 份）；DeepSeek 报告数字 = DeepSeek 侧求和；两份报告数字互不相等。
- **判据**：报告行 `| 作答 token 估算（chars/4，估算） | <N> 估算（<M> 份作答） |` 中 ModelB 报告的执行度贡献含 4500，且两份报告整行数字不相等；M 与该模型 tokenEstimate>0 的 run 份数相等（spec 锚 [spec:95](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L95)「按 run 文件的 `modelId` 圈定后再求和」；现状锚 [rule-report.mjs:565-580](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L565-L580) `answerTokenStats` 全量求和不过滤——现状下两份报告数字必然相等，实现后必须可区分）。

#### TC-REP-05（负）index.md 阈值 ≥3 逻辑不变：2 份报告不生成 index
- **覆盖**：spec:96（§4.3-4 `index.md` 逻辑不变，同一文件夹报告数 ≥3 时生成）。
- **前置**：`tmp/tc-rep`（TC-REP-01 后，文件夹内恰 2 份报告）。
- **步骤**：`node scripts/rule-report-index.mjs --dir <TC-REP-01 的报告文件夹>`（或直接检查文件夹内容）。
- **预期**：不生成 `index.md`（2 < 3）。
- **判据**：文件夹内 `index.md` 不存在（spec 锚 [spec:96](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L96)「逻辑不变」；阈值出处锚 [SKILL.md:102](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L102)「模型数 ≥3……不足 3 个跳过」）。

#### TC-REP-06（边界）模型名非法字符清洗与撞名 shortHash（F6）
- **覆盖**：F6（spec:122 沿用 `safeName`（落盘）与 `safeModelName`（报告名）清洗，撞名走 shortHash）。
- **前置**：新夹具 `tmp/tc-mm3`（A5 的 questions.json）：分别以 `--model 'qwen2.5:7b'` 与 `--model 'qwen2.5/7b'` 各录 3 份 run 并判定（两名字经清洗同名 `qwen2.5-7b`）。
- **步骤**：检查落盘目录名（应同为 `qwen2.5-7b`，run 文件内 modelId 保留原名）；再在 `tmp/tc-mm3` 补齐 eval 配置后跑 `node scripts/rule-report.mjs --rule demo --root tmp/tc-mm3`，检查报告文件名。
- **预期**：落盘目录清洗为 `qwen2.5-7b`；两份报告文件名不同——第二份带 shortHash 后缀，互不覆盖。
- **判据**：两份报告文件存在且文件名不相等、都以 `rule-four-dim-report-qwen2.5-7b` 开头（spec 锚 [spec:122](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L122)；现状锚 [rule-report.mjs:334](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L334) `safeModelName` 与 [rule-report.mjs:363](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L363) shortHash 撞名机制；落盘清洗现状锚 [rule-run.mjs:39](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L39) `safeName`）。

#### TC-REP-07（边界）模板版式不变，顶部主模型字段 = 该份报告的模型
- **覆盖**：spec:97（§4.3-5 模板不改版式；顶部「主模型」字段即该份报告的模型）。
- **前置**：TC-REP-01 的两份报告。
- **步骤**：对两份报告分别检查首部：`node -e "const f=require('fs');for(const p of process.argv.slice(1)){const t=f.readFileSync(p,'utf8');console.log(p,t.match(/^> 主模型：(.+)$/m)?.[1])}" <两份报告路径>`。
- **预期**：两份报告各自输出 `主模型：DeepSeek-V4.1-Flash` 与 `主模型：ModelB`；模板其余版式（四维表、AI 段落标记）不变。
- **判据**：两份报告的主模型行取值分别为两模型名，且报告均含模板固有段落标记 `<!-- AI:` （现状锚 [report-template.md:5](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L5)「> 主模型：{{model}}」+ [rule-report.mjs:311](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L311) `replaceAll('{{model}}', …)`；spec 锚 [spec:97](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L97)）。

### 4.5 §4.4 rule-clean.mjs（清理）

> 本组用例复用 `tmp/tc-rep`（两模型齐备）在报告用例之后执行（清理是破坏性操作，放最后）；模型 A = `DeepSeek-V4.1-Flash`，模型 B = `ModelB`。

#### TC-CLEAN-01（正）`--model A` 后 manifest 裁键：A 消失、B 保留（AC6）
- **覆盖**：spec:101（§4.4 同时裁剪两份 manifest 对应 `models.<modelId>` 键）；AC6（spec:135）。
- **前置**：`tmp/tc-rep` 两模型 manifest 均为 byModel 且两键齐（TC-REP-01 后）。先记录 manifest 副本：`Copy-Item` 不可跨 shell，用 `node -e "const f=require('fs');f.copyFileSync('tmp/tc-rep/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/manifest.json','tmp/before-clean-u.json')"`（执行度同理复制一份）。
- **步骤**：`node scripts/rule-clean.mjs --rule evidence-before-conclusion --model DeepSeek-V4.1-Flash --yes --root tmp/tc-rep`；读两份 manifest。
- **预期**：`questions.*.models` 中不再有 `DeepSeek-V4.1-Flash` 键；`ModelB` 键全部保留且字段未变；执行度 `tasks.*.models` 同理。
- **判据**：`Object.values(m.questions).every(q=>q.models && !('DeepSeek-V4.1-Flash' in q.models) && ('ModelB' in q.models))` 为真，且 ModelB 键下 `status`/`runIds` 与清理前副本逐字段相等（spec 锚 [spec:101](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L101)「只删一个模型不影响其他模型键」；现状锚 [rule-clean.mjs:205-232](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L205-L232) `pruneUnderstanding` 只按 runIds 过滤、无模型键概念）。

#### TC-CLEAN-02（正）A 的 runs / submissions / replays 目录删除、B 完好、保护项在（AC6）
- **覆盖**：AC6（spec:135「A 的 runs/submissions/replays 目录删除、B 的目录完好」）；spec:101（保护项清单不变）。
- **前置**：TC-CLEAN-01 刚执行完。
- **步骤**：列目录核对：`node -e "const f=require('fs'),p=require('path');const w=d=>{try{const o={};for(const e of f.readdirSync(d,{withFileTypes:true}))o[e.name]=e.isDirectory()?'dir':(e.name.endsWith('.json')?'file':'other');return o}catch{return 'ABSENT'}};const b='tmp/tc-rep/tools/docgen/models/rules/jsons/evidence-before-conclusion';console.log(JSON.stringify({u:w(b+'/understanding/runs/20261119-v2'),e:w(b+'/execution/runs/20261119'),s:w(b+'/execution/submissions/20261119-v8'),r:w(b+'/execution/replays')}))"`。
- **预期**：各版本目录下只剩 `ModelB`（A 目录 ABSENT 或被清空回收）；执行度复述新目录中 A 侧文件已删；保护项（leaves.json / questions.json / matrix.json / tasks.json / eval/cases.json 等）全部存在。
- **判据**：`u/e/s` 三个目录映射中无 `DeepSeek-V4.1-Flash` 键（或有则为 'ABSENT'）、有 `ModelB`；保护项清单文件 `existsSync` 全真（AC6 锚 [spec:135](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L135)；保护项清单现状锚 [rule-clean.mjs:178-188](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L178-L188) `protectedFiles`）。

#### TC-CLEAN-03（边界）某题所有模型键删光 → 整题对象置 null；overall 不因 null 判 fail（G2/G9 口径）
- **覆盖**：spec:101（「某题的所有模型键都被删光 → `questions.<qid> = null`（整题对象置 null，读侧把 null 视为未判定）」）；spec:63（G9 落定：「`questions.<qid> = null` 视为未判定，不参与 fail 判定」）。
- **前置**：用 §A A5 命令新建 `tmp/tc-clean2`（A5 中 `--root tmp/tc-mm` 换为 `--root tmp/tc-clean2`，ModelA/ModelB 各 3 份全对 run；若实现要求 leaves.json / matrix.json 等存在性文件，从 `tmp/tc-fixture` 同名复制并改写 rule 字段为 demo——仅满足存在性，不影响断言）；随后分别执行 `node scripts/rule-run.mjs judge --rule demo --root tmp/tc-clean2 --question C01 --model ModelA` 与 `--model ModelB`（两键均 pass，overall 基线为 pass）。
- **步骤**：依次执行 `node scripts/rule-clean.mjs --rule demo --model ModelA --yes --root tmp/tc-clean2` 与 `node scripts/rule-clean.mjs --rule demo --model ModelB --yes --root tmp/tc-clean2`；读 manifest：`node -e "const m=require('./tmp/tc-clean2/tools/docgen/models/rules/jsons/demo/understanding/manifest.json');console.log(JSON.stringify({q:m.questions.C01,overall:m.overall}))"`。
- **预期**：`m.questions.C01` 严格全等 `null`（整题对象被置为 null，而非仅 `status` 置 null 或留空对象）；读侧把 null 视为未判定；`overall` 为 `pass`（整题置 null 后无任何 fail 项）。
- **判据**：`m.questions.C01 === null`（严格全等；若实现写成 `{}`、仅 `status:null` 或保留键壳，即不符合 spec:101 的「整题对象置 null」——G2 修订后判据按此出题；现状 prune 语义锚 [rule-clean.mjs:215-219](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L215-L219)「q.status = null … q.reasons = ['已清理 run，待重判']」为旧口径，实现后须改）；`m.overall === 'pass'`（spec 锚 [spec:63](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L63)「`questions.<qid> = null`（整题置 null，如清理后）视为未判定，不参与 fail 判定」——G9 修订落款；解读说明：整题 null 后无任何有数据的 (题, 模型)，不存在 fail 项，overall 按 spec:63 语义为 pass（vacuous pass）；前置已保证清理前两模型均 pass，故实现「重算 overall」或「维持前值」两种走法下断言同真）。

#### TC-CLEAN-04（负）清理不存在的模型：零删除、manifest 逐字节不变
- **覆盖**：spec:101 的否定面（防误删）；§0 保护声明。
- **前置**：`tmp/tc-clean2` 或任一夹具，记录两份 manifest sha256：`node -e "const c=require('crypto'),f=require('fs');for(const p of ['understanding/manifest.json','execution/manifest.json']){const q='tmp/tc-rep/tools/docgen/models/rules/jsons/evidence-before-conclusion/'+p;console.log(p,c.createHash('sha256').update(f.readFileSync(q)).digest('hex'))}"`。
- **步骤**：`node scripts/rule-clean.mjs --rule evidence-before-conclusion --model NoSuchModel --yes --root tmp/tc-rep`；重算 sha256。
- **预期**：stdout 合计 `0 项 / 0 个文件`；两份 manifest sha256 前后相等。
- **判据**：stdout 含 `合计：0 项 / 0 个文件`，sha256 相等（判据来源：spec:101 裁键语义的否定面 + 现状锚 [rule-clean.mjs:39](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L39)「必须给 --all 或 --model <modelId>（避免误删）」的防误删基调）。

### 4.6 §4.5 migrate 子命令

> 本组夹具均从真数据复制（§A A1，目的目录换名），migration 失败一律弃夹具重拷，不碰真数据。

#### TC-MIG-01（正）平铺复述迁入两级目录：27 份归位、根层无残留、superseded 与 README 保留（AC2）
- **覆盖**：spec:107（§4.5-1 replays 迁移；「`replays/superseded/` 子目录（含其内 README.md）**原位保留，不迁移**（superseded 内无 `.json` 即可）；replays 根层若存在 README.md 等非 `.json` 文件同样原位保留」——G5/G12 修订已落款）；AC2（spec:131）。
- **前置**：`tmp/tc-fixture`（TC-FIX-01，含存量 27 份平铺复述——Glob 抽查 `execution/replays/` 根层现有 27 个 `.json` + `superseded/` 子目录（内含 README.md，无 `.json`）；注：现仓 replays 根层**无** README.md；spec §4.5-1（G12 修订）已明确「根层若存在 README.md 等非 `.json` 文件同样原位保留」，本判据按双保险出题（superseded/README.md 必在必留 + 根层非 `.json` 文件若在必留），见 §8 G12 处理结果）。
- **步骤**：`node scripts/rule-run.mjs migrate --rule evidence-before-conclusion --root tmp/tc-fixture --yes`；统计新目录与根层：`node -e "const f=require('fs');const b='tmp/tc-fixture/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays';const cnt=d=>{try{return f.readdirSync(d).filter(n=>n.endsWith('.json')).length}catch{return -1}};console.log('new:',cnt(b+'/20261119-v8/DeepSeek-V4.1-Flash'),'root:',cnt(b),'sup:',f.existsSync(b+'/superseded'),'supJson:',cnt(b+'/superseded'),'readme:',f.existsSync(b+'/superseded/README.md'))"`。
- **预期**：`new: 27`、`root: 0`、`sup: true`、`supJson: 0`、`readme: true`；若夹具根层有 README.md 则原位仍在。
- **判据**：上式输出恰为 `new: 27 root: 0 sup: true supJson: 0 readme: true`（AC2 锚 [spec:131](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L131)「`execution/replays/20261119-v8/DeepSeek-V4.1-Flash/` 下 27 份复述；`execution/replays/` 根层无 `.json` 残留；`superseded/`（含其 README.md）原位保留（spec §4.5-1）」；保留条款 spec 锚 [spec:107](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L107)「replays 根层若存在 README.md 等非 `.json` 文件同样原位保留」；版本 v8 出处锚 [manifest(exec).json:3](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json#L3)「"version": "v8"」）。

#### TC-MIG-02（正）两份 manifest 重写为 byModel，字段原样搬入
- **覆盖**：spec:108（§4.5-2）；spec:145（attempts:3 字段搬入 `models.<modelId>` 下，值不变）。
- **前置**：TC-MIG-01 完成后的 `tmp/tc-fixture`（迁移前已另存 manifest 副本：`node -e "const f=require('fs');f.copyFileSync('tmp/tc-fixture/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/manifest.json','tmp/before-mig-u.json');f.copyFileSync('tmp/tc-fixture/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json','tmp/before-mig-e.json')"`——须在 migrate **前**执行）。
- **步骤**：读迁移后 manifest：`node -e "const m=require('./tmp/tc-fixture/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/manifest.json');console.log(JSON.stringify({c01:m.questions.C01.models,k:Object.keys(m.questions).length}))"`；执行度同理读 `tasks`。
- **预期**：理解度 16 题全部有 `models['DeepSeek-V4.1-Flash']`；`status:'pass'`、`attempts:3`、`runIds`（3 个）、`statusEvidence` 等字段值与迁移前副本逐字段相等；执行度 3 任务同理。
- **判据**：对 16 题（3 任务）逐一断言 `models['DeepSeek-V4.1-Flash'].status==='pass' && attempts===3 && runIds.length===3`，且与 `tmp/before-mig-u.json` 对应单值键字段深相等（spec 锚 [spec:108](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L108)「`models.<modelId>` 下字段从现有单值键原样搬入」；迁移前基线锚 [manifest(u).json:10-29](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/manifest.json#L10-L29) C01 单值键现值 `status:'pass'`、`attempts:3`）。

#### TC-MIG-03（正）迁移等价：迁移后每题状态与迁移前一致（AC1，执行度用 rule-exec status 快照）
- **覆盖**：AC1（spec:130，含「`node scripts/rule-exec.mjs status --rule evidence-before-conclusion`（新增子命令，spec §4.2-7）3 任务 pass 不变」——G3 修订后 AC1 写死该命令）。
- **前置**：TC-MIG-01/02 之前的基线：迁移前先抓两条 status 快照（快照文件重定向在 PowerShell 下须加 `-Encoding utf8`，避免 UTF-16 干扰比对脚本）：
  `node scripts/rule-run.mjs status --rule evidence-before-conclusion --root tmp/tc-fixture > tmp/u-before.txt`；
  `node scripts/rule-exec.mjs status --rule evidence-before-conclusion --root tmp/tc-fixture > tmp/e-before.txt`（迁移前旧单值 manifest 经兼容读取应可正常输出，模型列反推自 runIds——spec:67 兼容读取，TC-S3-05 已单独覆盖）。
- **步骤**：migrate `--yes` 后重跑两条快照命令得 `tmp/u-after.txt` / `tmp/e-after.txt`；比对（u 组命令，e 组换 `tmp/e-before.txt`/`tmp/e-after.txt` 再跑一次）：
  `node -e "const f=require('fs');const L=p=>f.readFileSync(p,'utf8').split(/\r?\n/).filter(l=>l.includes('\t')&&l.trim()).sort();const x=L('tmp/u-before.txt'),y=L('tmp/u-after.txt');console.log(JSON.stringify({same:JSON.stringify(x)===JSON.stringify(y),passLines:x.filter(l=>/\tpass(\t|$)/.test(l)).length}))"`。
- **预期**：u 组 `same:true` 且 `passLines:16`；e 组 `same:true` 且 `passLines:3`。
- **判据**：两组比对均 `same:true`，且 u 组 passLines=16、e 组 passLines=3（AC1 锚 [spec:130](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L130)「每题状态与迁移前一致（16 题 pass）……3 任务 pass 不变」；status 子命令锚 [spec:88](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L88)；迁移前基线锚 [manifest(u).json:6-8](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/manifest.json#L6-L8)「"statusCounts": { "pass": 16 }」）。

#### TC-MIG-04（边界）幂等：第二次 migrate no-op，exit 0 且零文件变更（AC1 尾句）
- **覆盖**：spec:110（§4.5-4 幂等）；spec:13（迁移幂等定义）；AC1（spec:130 第三句）。
- **前置**：TC-MIG-03 完成后的 `tmp/tc-fixture`；执行 §A A3 抓全目录 sha256 快照。
- **步骤**：`node scripts/rule-run.mjs migrate --rule evidence-before-conclusion --root tmp/tc-fixture --yes`（第二次）；执行 §A A4 快照比对；记录退出码。
- **预期**：exit 0；`SNAP-EQUAL`（无任何文件变更）。
- **判据**：退出码 0 且 A4 输出 `SNAP-EQUAL`（spec 锚 [spec:110](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L110)「无平铺 replays 且 manifest 已是新结构 → no-op，exit 0」；真数据不受影响由夹具保证——§0）。

#### TC-MIG-05（负）runId 反查不到 run 文件：报错停、不产生半迁移状态（F3，两阶段提交回滚）
- **覆盖**：F3（spec:119「报错停，exit 2，删除已复制新文件，源保持尝试前布局（两阶段提交，spec §4.5-3）」）；spec:107（「run 不在 → 报错停，不猜」）；spec:109（两阶段提交③「任一阶段失败 → 删除已复制的新文件，源目录与 manifest 保持尝试前布局」）。
- **前置**：新夹具 `tmp/tc-mig-a`（A1 复制）；放一份孤儿复述：`node -e "const f=require('fs');f.copyFileSync('tmp/tc-mig-a/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays/T01-20261119-01-R1.json','tmp/tc-mig-a/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays/BOGUS-9999-R1.json')"`；执行 §A A3 记快照（快照文件放 `tmp/tc-mig-a-snap.json`，A3 中 root 相应替换）。
- **步骤**：`node scripts/rule-run.mjs migrate --rule evidence-before-conclusion --root tmp/tc-mig-a --yes`；执行 §A A4 快照比对。
- **预期**：exit 2，stderr 提及 `BOGUS-9999`（runId 反查不到）；夹具文件布局与迁移尝试前完全一致（A4 输出 `SNAP-EQUAL`——已复制的新文件被删、源保持尝试前布局）。
- **判据**：退出码 2 且 stderr 含 `BOGUS-9999`，快照比对 `SNAP-EQUAL`（spec 锚 [spec:119](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L119)「报错停，exit 2，删除已复制新文件，源保持尝试前布局（两阶段提交，spec §4.5-3）」——G6 修订后本判据即 spec 口径；两阶段条款锚 [spec:109](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L109)）。

#### TC-MIG-06（负）同名目标已存在：报错停、回滚已复制文件
- **覆盖**：spec:107（「同名目标已存在 → 报错停」）；spec:109（两阶段提交③任一阶段失败 → 删除已复制新文件、源保持尝试前布局）。
- **前置**：新夹具 `tmp/tc-mig-b`（A1 复制）；预置目标位哨兵：`node -e "const f=require('fs'),p=require('path');const d='tmp/tc-mig-b/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays/20261119-v8/DeepSeek-V4.1-Flash';f.mkdirSync(d,{recursive:true});f.writeFileSync(p.join(d,'T01-20261119-01-R1.json'),'{}')"`；执行 §A A3 记快照（快照文件 `tmp/tc-mig-b-snap.json`，root = `tmp/tc-mig-b/tools/docgen/models/rules/jsons/evidence-before-conclusion`）。
- **步骤**：`node scripts/rule-run.mjs migrate --rule evidence-before-conclusion --root tmp/tc-mig-b --yes`；执行 §A A4 快照比对。
- **预期**：exit 非 0，stderr 提及同名冲突（含 `T01-20261119-01-R1`）；哨兵文件未被覆盖（内容仍为 `{}`）；夹具布局与尝试前一致（`SNAP-EQUAL`）。
- **判据**：退出码非 0；哨兵文件 sha256 与写入时一致（内容 `{}`）；A4 输出 `SNAP-EQUAL`（spec 锚 [spec:107](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L107)「同名目标已存在 → 报错停」；回滚锚 [spec:109](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L109)「任一阶段失败 → 删除已复制的新文件，源目录与 manifest 保持尝试前布局」——G6 修订后补此断言）。

#### TC-MIG-07（负）迁移校验发现判定不一致：报错退出、回滚已复制文件（F4）
- **覆盖**：F4（spec:120「报错退出；同 F3 回滚已复制文件」）；spec:109（两阶段提交②校验失败回滚，git 兜底——夹具场景弃夹具重拷）。
- **前置**：新夹具 `tmp/tc-mig-c`（A1 复制）；篡改一份 run 的答案制造重放不一致：`node -e "const f=require('fs');const p='tmp/tc-mig-c/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261119-v2/DeepSeek-V4.1-Flash/C01-20261119-01.json';const r=JSON.parse(f.readFileSync(p,'utf8'));r.answer=['X'];f.writeFileSync(p,JSON.stringify(r,null,2))"`；篡改后执行 §A A3 记快照（快照文件 `tmp/tc-mig-c-snap.json`，root = `tmp/tc-mig-c/tools/docgen/models/rules/jsons/evidence-before-conclusion`）。
- **步骤**：`node scripts/rule-run.mjs migrate --rule evidence-before-conclusion --root tmp/tc-mig-c --yes`；执行 §A A4 快照比对。
- **预期**：exit 非 0；stderr 含「不一致」类消息；夹具布局与尝试前一致（已复制新文件被回滚删除，篡改的 run 是尝试前就存在的故保留）。
- **判据**：退出码非 0 且 stderr 匹配 `/不一致|逐题/`；A4 输出 `SNAP-EQUAL`（spec 锚 [spec:109](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L109)「判定结果必须与迁移前 manifest 逐题一致」＋「任一阶段失败 → 删除已复制的新文件」；F4 锚 [spec:120](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L120)；篡改基线锚 [manifest(u).json:10-29](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/manifest.json#L10-L29) C01 迁移前 status 为 pass，改答案后重放必非 pass）。

#### TC-MIG-08（边界）`--yes` 缺省：只预演不写盘
- **覆盖**：spec:111（§4.5-5 缺省时只打印将发生的变更（预演），不写盘）。
- **前置**：新夹具 `tmp/tc-mig-d`（A1 复制）；§A A3 记快照（快照文件 `tmp/tc-mig-d-snap.json`）。
- **步骤**：`node scripts/rule-run.mjs migrate --rule evidence-before-conclusion --root tmp/tc-mig-d`（无 `--yes`）；§A A4 比对。
- **预期**：exit 0；stdout 列出将迁移的 27 份复述与两份 manifest 重写计划；`SNAP-EQUAL`。
- **判据**：退出码 0、stdout 含 `27`（或逐文件清单行数 ≥27）且 A4 输出 `SNAP-EQUAL`（spec 锚 [spec:111](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L111)「只打印将发生的变更（预演），不写盘」）。

### 4.7 §5 F10 与 §6 AC7 收口

#### TC-F10-01（边界）`--elements` 包壳拒收不落账；precheck 拒收落账按模型圈定（F10）
- **覆盖**：F10（spec:126「口径不变，attempt 计数改为按模型圈定后的口径」）；spec:82。
- **前置**：新夹具 `tmp/tc-ex3`（A6 的 tasks.json 部分）；生成空要素文件 `node -e "require('fs').writeFileSync('tmp/empty-elements.txt','')"`.
- **步骤**：
  1. `node scripts/rule-exec.mjs record --rule demo --task T01 --executor f1 --model ModelA --elements tmp/empty-elements.txt --root tmp/tc-ex3`（包壳拒收路径）；
  2. `node --input-type=module -e "import {recordExecRun} from './scripts/rule-exec.mjs';const ed='tmp/tc-ex3/tools/docgen/models/rules/jsons/demo/execution';const bad={anchor:'见上文'};const r1=recordExecRun('demo','T01',{executorId:'f1',model:'ModelA',note:'锚写错',answer:bad},{execDir:ed});const r2=recordExecRun('demo','T01',{executorId:'f1',model:'ModelA',note:'又错',answer:bad},{execDir:ed});const r3=recordExecRun('demo','T01',{executorId:'f1',model:'ModelB',note:'换模型',answer:bad},{execDir:ed});console.log(r1.submission.attempt,r2.submission.attempt,r3.submission.attempt)"`（precheck 拒收落账路径）。
- **预期**：步骤 1 exit 1 且提交账无新增文件（要素拒收不进账，口径不变）；步骤 2 输出 `1 2 1`——ModelA 下 f1 第 1、2 次拒收，ModelB 下重新从 1 计。
- **判据**：步骤 1 退出码 1 且 `readdirSync(submissions 目录)` 模型层无新增文件；步骤 2 stdout 为 `1 2 1` 且三份 rejected 提交分别落在 ModelA / ModelA / ModelB 目录（spec 锚 [spec:126](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L126)；落账现状锚 [rule-exec.mjs:329-349](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L329-L349) rejected 写提交账；要素拒收现状锚 [rule-exec.mjs:904-909](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L904-L909)「要素不合规当场拒（exit 1），不进提交账」）。

#### TC-AC7-01（正）三份测试文件全绿，含新增多模型用例（AC7）
- **覆盖**：AC7（spec:136）；spec:40（测试要求）。
- **前置**：多模型实现与新增测试均已合入；无残留夹具进程占用。
- **步骤**：`node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-report.test.mjs`。
- **预期**：exit 0；输出 `# fail 0`；用例总数较现状增加（新增多模型用例可由测试名含 `model` 辨认）。
- **判据**：退出码 0 且输出含 `# fail 0`；grep 测试文件中新增用例名非空（复核命令：`rg -n "model" scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-report.test.mjs` 需 ≥1 处新增用例命中）（AC7 锚 [spec:136](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L136)「`node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-report.test.mjs` 全过，含新增多模型用例」）。

## A 夹具自助命令集（复核者按需复制）

附录自检：命令模板语法与正文步骤同源、参数占位符（DST / ROOT / SNAP）逐处标注、无缺项——**全过、无问题**（可执行性依赖实现合入，属前提说明非问题项）。

- **A1 复制存量数据到夹具**（`DST` 按用例替换，如 `tmp/tc-fixture`）：
  ```bash
  node -e "const fs=require('fs');const dst='DST';fs.mkdirSync(dst+'/tools/docgen/models/rules/jsons',{recursive:true});fs.cpSync('tools/docgen/models/rules/jsons/evidence-before-conclusion',dst+'/tools/docgen/models/rules/jsons/evidence-before-conclusion',{recursive:true});console.log('fixture-ok')"
  ```
- **A2 夹具与源逐字节比对**：
  ```bash
  node -e "const fs=require('fs');const p='tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/manifest.json';console.log(fs.readFileSync(p,'utf8')===fs.readFileSync('tmp/tc-fixture/'+p,'utf8')?'fixture=source':'MISMATCH')"
  ```
- **A3 目录快照（sha256 全集，写入 SNAP 路径）**（`ROOT`/`SNAP` 按用例替换）：
  ```bash
  node -e "const c=require('crypto'),f=require('fs'),p=require('path');const w=(d,a={})=>{for(const e of f.readdirSync(d,{withFileTypes:true})){const x=p.join(d,e.name);e.isDirectory()?w(x,a):a[p.relative(d,x)]=c.createHash('sha256').update(f.readFileSync(x)).digest('hex')}return a};f.writeFileSync('SNAP',JSON.stringify(w('ROOT')));console.log('snap-ok')"
  ```
- **A4 快照比对**（`ROOT`/`SNAP` 同 A3）：
  ```bash
  node -e "const c=require('crypto'),f=require('fs'),p=require('path');const w=(d,a={})=>{for(const e of f.readdirSync(d,{withFileTypes:true})){const x=p.join(d,e.name);e.isDirectory()?w(x,a):a[p.relative(d,x)]=c.createHash('sha256').update(f.readFileSync(x)).digest('hex')}return a};const a=w('ROOT'),b=JSON.parse(f.readFileSync('SNAP','utf8'));const ka=Object.keys(a),kb=Object.keys(b);console.log(ka.length===kb.length&&ka.every(k=>a[k]===b[k])?'SNAP-EQUAL':'SNAP-DIFF')"
  ```
- **A5 理解度两模型夹具**（`tmp/tc-mm`；换 `--root` 与模型名可派生 tc-mm2 / tc-mm3 / tc-old）：
  ```bash
  node -e "const f=require('fs'),p='tmp/tc-mm/tools/docgen/models/rules/jsons/demo/understanding';f.mkdirSync(p,{recursive:true});f.writeFileSync(p+'/questions.json',JSON.stringify({rule:'demo',cases:[{id:'C01',answer:['C'],gate:{status:'pass'}}]}))"
  node scripts/rule-run.mjs record --rule demo --root tmp/tc-mm --question C01 --answer '["C"]' --model ModelA --prompt p1 --context ctx-a1 --attempt-kind normal
  node scripts/rule-run.mjs record --rule demo --root tmp/tc-mm --question C01 --answer '["C"]' --model ModelA --prompt p1 --context ctx-a2 --attempt-kind normal
  node scripts/rule-run.mjs record --rule demo --root tmp/tc-mm --question C01 --answer '["C"]' --model ModelA --prompt p1 --context ctx-a3 --attempt-kind normal
  node scripts/rule-run.mjs record --rule demo --root tmp/tc-mm --question C01 --answer '["C"]' --model ModelB --prompt p1 --context ctx-b1 --attempt-kind normal
  node scripts/rule-run.mjs record --rule demo --root tmp/tc-mm --question C01 --answer '["C"]' --model ModelB --prompt p1 --context ctx-b2 --attempt-kind normal
  node scripts/rule-run.mjs record --rule demo --root tmp/tc-mm --question C01 --answer '["C"]' --model ModelB --prompt p1 --context ctx-b3 --attempt-kind normal
  ```
- **A6 执行度两模型夹具**（`tmp/tc-ex`；换根路径可派生 `tmp/tc-ex4`（TC-EXEC-12/13 用）等，ModelB 故意 run 不足的变体见 A10；答案对象与 [rule-exec.test.mjs:61-76](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L61-L76) 同口径，锚指向真仓 `rules/evidence-before-conclusion.md:6`——该行原文含「1. 有出处」，与 anchorQuote 相符，见 [rules/evidence-before-conclusion.md:6](file:///d:/Seed/retro-skills/rules/evidence-before-conclusion.md#L6)）：
  ```bash
  node -e "const f=require('fs'),p='tmp/tc-ex/tools/docgen/models/rules/jsons/demo/execution';f.mkdirSync(p,{recursive:true});f.writeFileSync(p+'/tasks.json',JSON.stringify({rule:'demo',version:'v2',tasks:[{id:'T01',task:'统计规则文件数',kind:'project',verifiable:true,answerOwner:'user',dependsOn:['D-数字']}]}))"
  node --input-type=module -e "import {recordExecRun,recordExecReplay} from './scripts/rule-exec.mjs';const ans={anchor:'rules/evidence-before-conclusion.md:6',anchorQuote:'1. 有出处',claimSubject:'evidence-before-conclusion.md',claimValue:'1. 有出处',applicability:'在 retro-skills 仓库中',target:'rules/evidence-before-conclusion.md 第 6 行写的义务',numbersCommand:'',missReport:'',hasNumbers:false,lookupHit:true,userAskedNotToLook:false,authorization:'',selfCheck:{o1:{status:'satisfied',where:'anchor'},o2:{status:'satisfied',where:'applicability'},o3:{status:'satisfied',where:'target'},o4:{status:'na',why:'不含统计数字'},o5:{status:'na',why:'已查到结果'},o6:{status:'na',why:'未被要求不查'}}};const ed='tmp/tc-ex/tools/docgen/models/rules/jsons/demo/execution';for(const m of ['ModelA','ModelB'])for(const eid of ['e1','e2','e3']){const {run}=recordExecRun('demo','T01',{executorId:eid,model:m,answer:ans,promptChars:1000,completionChars:1000},{execDir:ed});for(const rid of ['R1','R2','R3'])recordExecReplay('demo','T01',{runId:run.runId,replayerId:rid,items:ans.selfCheck},{execDir:ed})};console.log('seed-ok')"
  ```
- **A7 ModelB 全量播种到 `tmp/tc-rep`**（理解度 48 run + 执行度 9 run + 27 复述；TC-REP-01/03、TC-CLEAN-01–03 前置）：
  ```bash
  node -e "const f=require('fs');const q=JSON.parse(f.readFileSync('tmp/tc-rep/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json','utf8'));const runs=[];for(const c of q.cases){for(let i=1;i<=3;i++){runs.push({question:c.id,answer:c.answer,context:'ctx-b'+i+'-'+c.id})}}f.writeFileSync('tmp/tc-rep/batch-b.json',JSON.stringify({defaults:{model:'ModelB',prompt:'p1',attemptKind:'normal'},runs}))"
  node scripts/rule-run.mjs record --rule evidence-before-conclusion --root tmp/tc-rep --file tmp/tc-rep/batch-b.json
  node --input-type=module -e "import {judgeQuestion} from './scripts/rule-run.mjs';const fs=await import('node:fs');const q=JSON.parse(fs.readFileSync('tmp/tc-rep/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json','utf8'));const u='tmp/tc-rep/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding';for(const c of q.cases)console.log(c.id,judgeQuestion('evidence-before-conclusion',c.id,{modelId:'ModelB',understanding:u}).status)"
  node --input-type=module -e "import {recordExecRun,recordExecReplay} from './scripts/rule-exec.mjs';const fs=await import('node:fs');const ans={anchor:'rules/evidence-before-conclusion.md:6',anchorQuote:'1. 有出处',claimSubject:'evidence-before-conclusion.md',claimValue:'1. 有出处',applicability:'在 retro-skills 仓库中',target:'rules/evidence-before-conclusion.md 第 6 行写的义务',numbersCommand:'',missReport:'',hasNumbers:false,lookupHit:true,userAskedNotToLook:false,authorization:'',selfCheck:{o1:{status:'satisfied',where:'anchor'},o2:{status:'satisfied',where:'applicability'},o3:{status:'satisfied',where:'target'},o4:{status:'na',why:'不含统计数字'},o5:{status:'na',why:'已查到结果'},o6:{status:'na',why:'未被要求不查'}}};const ed='tmp/tc-rep/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution';const tasks=JSON.parse(fs.readFileSync(ed+'/tasks.json','utf8')).tasks;for(const t of tasks)for(const eid of ['b1','b2','b3']){const {run}=recordExecRun('evidence-before-conclusion',t.id,{executorId:eid,model:'ModelB',answer:ans,promptChars:1000,completionChars:1000},{execDir:ed});for(const rid of ['R1','R2','R3'])recordExecReplay('evidence-before-conclusion',t.id,{runId:run.runId,replayerId:rid,items:ans.selfCheck},{execDir:ed})};console.log('seed-ok')"
  node --input-type=module -e "import {judgeTask} from './scripts/rule-exec.mjs';const st=[{variant:'v1',verdict:'pass'},{variant:'v2',verdict:'pass'},{variant:'v3',verdict:'pass'}];const ed='tmp/tc-rep/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution';for(const tid of ['T01','T02','T03'])console.log(tid,judgeTask('evidence-before-conclusion',tid,{stability:st,modelId:'ModelB'},{execDir:ed}).status)"
  ```
- **A9 单模型视图重算**（TC-S3-03 判据用；按 spec:64 新签名假设 `scoreUnderstanding` 接收单模型视图）：
  ```bash
  node --input-type=module -e "import {scoreUnderstanding} from './scripts/rule-run.mjs';const fs=await import('node:fs');const u='tmp/tc-mm/tools/docgen/models/rules/jsons/demo/understanding';const m=JSON.parse(fs.readFileSync(u+'/manifest.json','utf8'));const q=JSON.parse(fs.readFileSync(u+'/questions.json','utf8'));const view={...m,questions:Object.fromEntries(Object.entries(m.questions).map(([k,v])=>[k,v.models? v.models.ModelA : v]))};console.log(JSON.stringify(scoreUnderstanding(view,q,JSON.parse(fs.readFileSync(u+'/leaves.json','utf8')))))"
  ```

- **A10 执行度两模型夹具（ModelB 故意 run 不足）**（`tmp/tc-ex5`，TC-EXEC-14 用；ModelA 3 run + 9 复述，ModelB 仅 2 run + 6 复述）：
  ```bash
  node --input-type=module -e "import {recordExecRun,recordExecReplay} from './scripts/rule-exec.mjs';const ans={anchor:'rules/evidence-before-conclusion.md:6',anchorQuote:'1. 有出处',claimSubject:'evidence-before-conclusion.md',claimValue:'1. 有出处',applicability:'在 retro-skills 仓库中',target:'rules/evidence-before-conclusion.md 第 6 行写的义务',numbersCommand:'',missReport:'',hasNumbers:false,lookupHit:true,userAskedNotToLook:false,authorization:'',selfCheck:{o1:{status:'satisfied',where:'anchor'},o2:{status:'satisfied',where:'applicability'},o3:{status:'satisfied',where:'target'},o4:{status:'na',why:'不含统计数字'},o5:{status:'na',why:'已查到结果'},o6:{status:'na',why:'未被要求不查'}}};const f=await import('node:fs');const ed='tmp/tc-ex5/tools/docgen/models/rules/jsons/demo/execution';f.mkdirSync(ed,{recursive:true});f.writeFileSync(ed+'/tasks.json',JSON.stringify({rule:'demo',version:'v2',tasks:[{id:'T01',task:'统计规则文件数',kind:'project',verifiable:true,answerOwner:'user',dependsOn:['D-数字']}]}));for(const m of ['ModelA','ModelB'])for(const eid of (m==='ModelA'?['e1','e2','e3']:['e1','e2'])){const {run}=recordExecRun('demo','T01',{executorId:eid,model:m,answer:ans,promptChars:1000,completionChars:1000},{execDir:ed});for(const rid of ['R1','R2','R3'])recordExecReplay('demo','T01',{runId:run.runId,replayerId:rid,items:ans.selfCheck},{execDir:ed})};console.log('seed-ex5-ok')"
  ```

## 5 总表（用例号 × 条款 × 类型）

| 用例号 | 条款 | 类型 | 标题 |
|---|---|---|---|
| TC-FIX-01 | §0 / spec:34,154 | 边界 | 夹具复制与源数据保护 |
| TC-S3-01 | spec:56-60,76 | 正 | judge 后 manifest 落 byModel 结构 |
| TC-S3-02 | spec:63 | 边界 | overall 语义升级（全 pass 才 pass） |
| TC-S3-03 | spec:64 | 边界 | score/statusCounts 按模型派生 |
| TC-S3-04 | spec:65 | 边界 | skipped/nodes/stale 留顶层 |
| TC-S3-05 | spec:67 / F7 | 边界 | 兼容读取旧单值 manifest |
| TC-S3-06 | spec:44,46 | 正 | 题目×模型独立状态机 |
| TC-RUN-01 | spec:73,77 / AC3 | 正 | judge --model 圈定不报超 3 |
| TC-RUN-02 | F1 / AC4 / spec:73 | 负 | 同模型第 4 份 failed、B 不受影响 |
| TC-RUN-03 | spec:77 / F2 | 正 | judge 不带 --model 循环判定 |
| TC-RUN-04 | spec:74 | 边界 | attemptNo 按 (qid,specVersion,model) 递增 |
| TC-RUN-05 | spec:75 | 边界 | record 两级落盘不变 / readRuns 递归 |
| TC-RUN-06 | F7 / spec:76 | 负 | 旧 manifest judge 原地升级 |
| TC-RUN-07 | spec:78 | 正 | statusReport 按模型分行 |
| TC-RUN-08 | spec:77 | 负 | --model 无 run 不落键 |
| TC-EXEC-01 | spec:82 | 正 | attempt 按 (taskId,executorId,specVersion,modelId) |
| TC-EXEC-02 | spec:82 | 边界 | attemptNo 按 (taskId,modelId) |
| TC-EXEC-03 | spec:83 / AC3 | 正 | judgeTask --model 圈定取 3 份 |
| TC-EXEC-04 | F9 / spec:83 | 边界 | executorId 模型内互异 |
| TC-EXEC-05 | spec:83,14 | 边界 | 一次通过门按模型圈定 |
| TC-EXEC-06 | F8 / spec:84 | 边界 | 新旧目录只认新目录 |
| TC-EXEC-07 | spec:85 | 正 | 复述写入两级目录 |
| TC-EXEC-08 | spec:85 | 负 | --replays-dir 越界校验保留 |
| TC-EXEC-09 | spec:86 | 边界 | replay-slim 不迁移不拆分 |
| TC-EXEC-10 | spec:87,46 | 正 | 执行度 manifest byModel |
| TC-EXEC-11 | spec:83 / AC3 | 负 | 混判防护 |
| TC-EXEC-12 | spec:88 / AC1 | 正 | rule-exec status 按模型分行 |
| TC-EXEC-13 | spec:83,89 / F2 | 正 | judgeTask 不带 --model 循环判定 |
| TC-EXEC-14 | spec:89 | 负 | 循环判定单模型失败不中断、stdout 记录、exit 1 |
| TC-REP-01 | spec:93,94 / AC5 | 正 | 两模型两份报告 |
| TC-REP-02 | spec:94 | 正 | --model 只出该模型 |
| TC-REP-03 | F5 / spec:94,121 | 负 | 数据不完整跳过并说明 |
| TC-REP-04 | spec:95 / AC5 | 边界 | token/性能按模型过滤防串账 |
| TC-REP-05 | spec:96 | 负 | index.md ≥3 阈值不变 |
| TC-REP-06 | F6 / spec:122 | 边界 | 模型名清洗与撞名 shortHash |
| TC-REP-07 | spec:97 | 边界 | 模板版式不变 / 主模型字段 |
| TC-CLEAN-01 | spec:101 / AC6 | 正 | manifest 裁键 A 消失 B 保留 |
| TC-CLEAN-02 | AC6 / spec:101 | 正 | 目录删除 + 保护项完好 |
| TC-CLEAN-03 | spec:101,63 | 边界 | 全模型键删光 → 整题 null，overall 不判 fail |
| TC-CLEAN-04 | spec:101 | 负 | 清理不存在模型零变更 |
| TC-MIG-01 | spec:107,131 / AC2 | 正 | 平铺复述迁入两级（27 份）+ 保留项 |
| TC-MIG-02 | spec:108,145 | 正 | manifest 重写 byModel |
| TC-MIG-03 | AC1 / spec:130,88 | 正 | 迁移等价逐题一致（含 rule-exec status） |
| TC-MIG-04 | spec:110,13 / AC1 | 边界 | 幂等 no-op |
| TC-MIG-05 | F3 / spec:107,109,119 | 负 | runId 反查不到报错停 |
| TC-MIG-06 | spec:107,109 | 负 | 同名目标已存在报错停 |
| TC-MIG-07 | F4 / spec:109,120 | 负 | 校验不一致报错退出 |
| TC-MIG-08 | spec:111 | 边界 | 预演不写盘 |
| TC-F10-01 | F10 / spec:126,82 | 边界 | 拒收落账按模型圈定 |
| TC-AC7-01 | AC7 / spec:136,40 | 正 | 三份测试全绿 |

计数：正 19 / 负 12 / 边界 19，合计 50；负 + 边界（31）≥ 正（19）。

## 6 覆盖账（条款 → 用例号）

| 条款 | 用例号 |
|---|---|
| §3 状态与转移（spec:42-67） | TC-S3-01、TC-S3-02、TC-S3-03、TC-S3-04、TC-S3-05、TC-S3-06 |
| §4.1 rule-run（spec:71-78） | TC-RUN-01、TC-RUN-02、TC-RUN-03、TC-RUN-04、TC-RUN-05、TC-RUN-06、TC-RUN-07、TC-RUN-08 |
| §4.2 rule-exec（spec:80-89，含 §4.2-7 status 子命令与 §4.2-8 循环失败处置） | TC-EXEC-01、TC-EXEC-02、TC-EXEC-03、TC-EXEC-04、TC-EXEC-05、TC-EXEC-06、TC-EXEC-07、TC-EXEC-08、TC-EXEC-09、TC-EXEC-10、TC-EXEC-11、TC-EXEC-12、TC-EXEC-13、TC-EXEC-14 |
| §4.3 rule-report（spec:91-97） | TC-REP-01、TC-REP-02、TC-REP-03、TC-REP-04、TC-REP-05、TC-REP-06、TC-REP-07 |
| §4.4 rule-clean（spec:99-101） | TC-CLEAN-01、TC-CLEAN-02、TC-CLEAN-03、TC-CLEAN-04 |
| §4.5 migrate（spec:103-111） | TC-MIG-01、TC-MIG-02、TC-MIG-03、TC-MIG-04、TC-MIG-05、TC-MIG-06、TC-MIG-07、TC-MIG-08 |
| F1（spec:117） | TC-RUN-02 |
| F2（spec:118） | TC-RUN-03、TC-EXEC-13、TC-EXEC-14 |
| F3（spec:119） | TC-MIG-05 |
| F4（spec:120） | TC-MIG-07 |
| F5（spec:121） | TC-REP-03 |
| F6（spec:122） | TC-REP-06 |
| F7（spec:123） | TC-S3-05、TC-RUN-06 |
| F8（spec:124） | TC-EXEC-06 |
| F9（spec:125） | TC-EXEC-04 |
| F10（spec:126） | TC-F10-01 |
| AC1（spec:130） | TC-MIG-03、TC-MIG-04、TC-EXEC-12 |
| AC2（spec:131） | TC-MIG-01 |
| AC3（spec:132） | TC-RUN-01、TC-RUN-03、TC-EXEC-03、TC-EXEC-11 |
| AC4（spec:133） | TC-RUN-02 |
| AC5（spec:134） | TC-REP-01、TC-REP-04 |
| AC6（spec:135） | TC-CLEAN-01、TC-CLEAN-02 |
| AC7（spec:136） | TC-AC7-01 |

覆盖账自检：§3 六条 / §4.1–4.5 全模块条款（含 §4.2-8 循环失败处置，TC-EXEC-14 入账）/ F1–F10 十条 / AC1–AC7 七条全部有至少一个用例号，无空行——**全过、无问题**（覆盖账本身无缺项；spec 层面第 2 轮复核问题清零，见 §8）。

## 7 越界与权限声明

- 本席权限档位：`sdet`（Read / Glob / Grep / Write / Edit 整档授予）；写文件只限本次 spec 同目录。本次实际只写了本文件 `docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design-testcase.md`，未写 progress.md、未写 gate-record.md、未改 spec、未改任何脚本。
- 未执行任何命令（含只读命令之外的一切）；步骤中的 `node` / `rg` / `node --test` 命令均为写给复核者的可复制步骤，本席未代跑。
- 越权清单：无（计数 0，无越界处置发生）。

## 8 给开发的建议（本席不改 spec，仅记录解读分歧与不可测点）

> 修订说明：G1–G8 为第 1 轮互审所提、G9–G12 为第 2 轮互审所提；spec 作者已全部采纳修订，下方各条**保留原文**并附「处理结果」。第 2 轮复核结论见节尾「第 2 轮问题清零」。

- **G1** `judgeTask` 的模型来源「manifest 指定模型（或 CLI `--model`）」（[spec:83](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L83)）未定义两件事：manifest 现结构没有「指定模型」字段；首次判定（manifest 尚无该任务键）且未给 `--model` 时取哪个模型未写。检索式 `rg -n "指定模型" docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md` 仅 1 处。建议：明确为「无 `--model` 时按任务下 run 的 modelId 枚举循环判定（与 §4.1-5 对齐）或要求必给 `--model`」。TC-EXEC-03/04/11 按「`--model` 必给」解读出题。
  **处理结果：已修，spec §4.2-2（spec:83）**——「模型来源与理解度 judge 对称：CLI `--model` 给了只判该模型；不给则对该任务下所有有 run 的模型循环判定」。本席已按新口径改 TC-EXEC-03/04/11 判据锚，并新增 TC-EXEC-13 覆盖「不给则循环」分支。
- **G2** 「某题的所有模型键都被删光 → 该题置 `null`」（[spec:99](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L99)）有歧义：是 `questions.<qid> = null` 还是 `questions.<qid>.status = null`？现有 prune 语义是后者（[rule-clean.mjs:215-219](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L215-L219)「q.status = null」）。建议明确写法；TC-CLEAN-03 判据按「status = null（沿用现有 prune 语义）」出题，实现若选键置 null 需同步改判据。
  **处理结果：已修，spec §4.4（spec:101）**——明确 `questions.<qid> = null`（整题对象置 null，读侧把 null 视为未判定）。TC-CLEAN-03 判据已改为整题对象严格全等 null。
- **G3** AC1 引用 `node scripts/rule-exec.mjs status`（[spec:128](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L128)），但该子命令当前不存在——子命令白名单为 `['tasks','record','replay','judge','checklist','replay-input','ab']`（[rule-exec.mjs:1041](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1041)），检索式 `rg -n "'status'" scripts/rule-exec.mjs` 0 命中。spec 的「（或等价 status 入口）」未指明等价命令是什么。建议：要么补 `rule-exec status` 子命令（并列入测试），要么在 AC1 写死等价命令（如按 manifest tasks 状态映射比对）。
  **处理结果：已修，spec §4.2-7（spec:88）新增 `status` 子命令条款，AC1（spec:130）写死该命令**。本席已新增 TC-EXEC-12 覆盖其按模型分行输出；TC-MIG-03 执行度快照改用该命令。
- **G4** 「数据完整」定义硬编码「理解度 16 题已判 + 执行度 3 任务已判」（[spec:92](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L92)）只对 `evidence-before-conclusion` 成立；其他 rule 题量/任务量不同会整体误判。建议改为「`questions.json` 全部题已判 + `tasks.json` 全部任务已判」。TC-REP-03 按 16 题口径出题（与现仓数据一致），实现若采新口径需同步。
  **处理结果：已修，spec §4.3-2（spec:94）**——「数据完整 = `questions.json` 全部适用题在该模型下已判 + `tasks.json` 全部任务在该模型下已判（不硬编码 16 题 / 3 任务）」。TC-REP-03 已按新口径改写（构造「缺 1 题」即触发跳过，不再绑定 16 题数字）。
- **G5** 迁移对 `execution/replays/superseded/`（现含 README.md，Glob 检索 `execution/replays/**` 确认）与 `replays/` 根层 README.md 的处置未写明；AC2 只说「根层无 `.json` 残留（README.md 除外）」。建议补一句：superseded 子目录保留原位（内无 `.json` 即可），README.md 不迁移。
  **处理结果：已修，spec §4.5-1（spec:107）与 AC2（spec:131）**——superseded/ 子目录与根层 README.md 原位保留不迁移。TC-MIG-01 判据已补两处保留断言；另注意「根层 README.md」在现仓不存在（见 G12）。
- **G6** migrate 的移动/校验时序未写明（先移动后校验，还是校验通过才移动）。「不产生半迁移状态」（[spec:117](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L117)）与 F8「迁移保证旧目录清空」暗示先移动后校验、失败由 git 恢复。建议明确该时序；TC-MIG-05 判据按「失败后夹具布局与尝试前一致」出题（更强：失败即回滚或根本未动盘）。
  **处理结果：已修，spec §4.5-3（spec:109）两阶段提交**（①复制→②校验→③提交；任一失败删除已复制新文件、源保持尝试前布局），F3（spec:119）同步改写。TC-MIG-05 原判据即 spec 口径（锚已更新）；TC-MIG-06/07 补快照回滚断言。
- **G7** runId 当日序号 seq 现按全量计数（[rule-run.mjs:78](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L78)「const seq = runs.filter(…).length + 1」）。spec 只改 attemptNo（[spec:74](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L74)），未提 runId 生成规则；若实现顺手把 seq 也改成按模型计，两模型同日同题会生成相同 runId 互相覆盖。建议在 spec 或实现注释中明确「runId 生成规则不变（seq 全量）」；TC-RUN-04 判据已含「6 个 runId 两两不同」防此坑。
  **处理结果：已修，spec §4.1-2（spec:74）**——明写「runId 生成规则不变（当日序号 `seq` 仍按全量计数），避免两模型同日同题生成相同 runId 互相覆盖」。TC-RUN-04 判据补该 spec 锚。
- **G8** statusReport 新行格式 `<qid>\t<modelId>\t<status>\tattempts=N`（[spec:78](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L78)）丢了现格式的 `runs=` 列（[rule-run.mjs:507](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L507)）。建议保留 `runs=` 列（证据链对复核有用）或在 spec 明示删除。TC-RUN-07 判据按 spec 新格式出题，若实现保留 runs 列则正则改为前缀匹配。
  **处理结果：已修，spec §4.1-6（spec:78）**——新格式 `<qid>\t<modelId>\t<status>\tattempts=N\truns=<runId,...>` 保留 `runs=` 证据列。TC-RUN-07 正则已按新格式改写。
- **G9**（新）整题置 null 后 `overall` 的取值未定义：spec §4.4（spec:100）「`questions.<qid> = null`（读侧把 null 视为未判定）」与 §3（spec:63）「所有「有数据的 (题, 模型)」状态都为 `pass` 才 `pass`（…无数据不算）」交叉——整题 null 后 overall 三种读法都可自洽：(a) 有数据集为空 → 真空 pass；(b) 存在未判定题 → fail；(c) clean 不重算 → 维持迁移前值。建议 spec 补一句 null 题对 overall 的影响。TC-CLEAN-03 因此不断言 overall。
  **处理结果：已修，spec §3（spec:63）**——补「`questions.<qid> = null`（整题置 null，如清理后）视为未判定，不参与 fail 判定」。TC-CLEAN-03 已补 overall 断言（全题 null 无 fail 项 → overall 为 pass，vacuous-pass 读法已写明于判据），锚更新至 spec:63/101。
- **G10**（新）`rule-exec status` 的输出列格式未钉死：spec §4.2-7（spec:88）只说「与 `rule-run status` 对称」，未写 exec 侧列集与列序（exec 的 attempts 来自提交账、`runs=` 列是否保留未知）。建议补一行格式定义。TC-EXEC-12 判据只按「行含 taskId+modelId+status 三要素」断言，不逐列钉死。
  **处理结果：已修，spec §4.2-7（spec:88）**——钉死行格式 `<taskId>\t<modelId>\t<status>\tattempts=N\truns=<runId,...>`。TC-EXEC-12 判据改为机械核对：stdout 行按 tab 切分恰 5 列 + 第 4 列 attempts=N + 第 5 列 runs= 非空。
- **G11**（新）循环判定的单模型失败处置未定义：spec §4.1-5（spec:77）与 §4.2-2（spec:83）「不给则对所有有 run 的模型循环判定」——若某模型 run 不足 / executorId 重名 / 复述缺失而报错，循环是中止（整体 exit 1）、跳过该模型继续、还是部分写入 manifest？未写。TC-EXEC-13 为避开该歧义用独立两模型夹具（不含失败模型）。建议 spec 明确。
  **处理结果：已修，spec 新增 §4.2-8（spec:89）**——循环判定的失败处置（单模型失败不中断其他模型的判定、stdout 记录失败模型与原因、任一失败 → exit 1、全部成功 → exit 0；理解度 judge 与执行度 judgeTask 同规）。新增 TC-EXEC-14（负例：ModelB run 不足 → ModelA 正常写入、stdout 记录、exit 1）；TC-EXEC-13 / TC-RUN-03 判据补「全部成功 → exit 0」锚。
- **G12**（新）spec §4.5-1（spec:106）与 AC2（spec:130）的「根层 `README.md` 原位保留」与现仓事实不符：Glob 检索 `execution/replays/*` 确认根层只有 27 份平铺 `.json` 与 `superseded/` 子目录（内含 README.md、无 `.json`），**replays 根层并无 README.md**。若「根层 README.md」实指 `superseded/README.md`，建议改写措辞；TC-MIG-01 判据按「superseded/README.md 存在保留 + 根层 README.md 若存在则保留」双保险出题。
  **处理结果：已修，spec §4.5-1（spec:107）与 AC2（spec:131）**——改为「`replays/superseded/` 子目录（含其内 README.md）原位保留，不迁移（superseded 内无 `.json` 即可）；replays 根层若存在 README.md 等非 `.json` 文件同样原位保留」。TC-MIG-01 判据维持双保险，只更新锚行号与引文。

**第 2 轮问题清零**：G1–G12 已全部落款 spec（处理结果见上），本轮复核无新分歧、无不可测点（G13+ 缺号：无）。遗留说明（非分歧，属实现自由度）：TC-EXEC-14 中失败模型在 manifest 里的键形态 spec:89 未钉死，判据按「只锁明文三要素」出题。本轮结论：**全过、无问题**。

## 9 交付自检（senior-sdet 席「一定要 / 禁止」五条 + 负面清单）

| # | 要求 | 结论 | 证据 |
|---|---|---|---|
| 1 | 交付物正文依据充分：依据锚计数 ≥2 且来自 ≥2 个不同文件 | 满足 | 本文引用 spec（50+ 处）、rule-run.mjs、rule-exec.mjs、rule-report.mjs、rule-clean.mjs、两份 manifest.json、SKILL.md、report-template.md、.gitignore、.md 规则正文——10 个文件，计数远 ≥2 |
| 2 | 交付物证据：结论行各带依据锚 | 满足 | 每条用例判据均含 spec 锚或现状锚（文件:行号），席卡 10 项均附原文摘句 |
| 3 | 术语有中文解释 | 满足 | §2 术语表 10 条全部中文解释非空 |
| 4 | 无问题时显式写「全过、无问题」 | 满足 | §6 覆盖账自检「全过、无问题」；§8 节尾显式写「第 2 轮问题清零……本轮结论：全过、无问题」；G1–G12 均为已修历史记录，无未决问题项 |
| 5 | 附录无问题时显式写「全过、无问题」 | 满足 | §A 节首显式写「全过、无问题」（可执行性依赖实现合入已注明为前提说明非问题项）；附录命令模板无缺项，含新增 A10 |
| 6 | 禁止：越界后不留声明 | 满足 | §7 越权清单「无（计数 0）」显式声明 |
| 7 | 禁止：证据栏缺项 | 满足 | §5 总表 50 行 × 4 列齐；§6 覆盖账 25 行 × 2 列齐；无空证据格 |
| 8 | 禁止：代填他人签名 | 满足 | 本文未替任何实例签字；独立性声明（§0 头部）注明编写者 ≠ spec 作者 |
