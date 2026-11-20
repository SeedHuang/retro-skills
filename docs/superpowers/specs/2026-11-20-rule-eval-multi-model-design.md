# rule 评测多模型支持（目录迁移 + script 改造）设计

> 编写者：主 agent。`spec:N` 指本文件第 N 行。
> 需求来源：用户裁决——「设计初衷是测 3 个模型，一个测好就删数据违背初衷」「要做好目录迁移和 script 改造」。落点按 docs-placement 约定。

## 0 术语

| 术语 | 中文解释 |
|---|---|
| 圈定 | 判定或统计前，把 run 集合按维度过滤；本文把现有单一 `specVersion` 圈定升级为 `(specVersion, modelId)` 双圈定。 |
| byModel | manifest 里按模型分键的结构：`questions.<qid>.models.<modelId>` 承载该模型对该题的判定结果。 |
| 主模型 | 一份四维报告对应的那个模型；旧实现取 manifest 里出现次数最多的 modelId（众数），新实现一模型一报告。 |
| 迁移幂等 | 同一数据目录重复跑 migrate，第二次起为 no-op，不报错、不改文件。 |
| 一次通过门 | 执行度前置门：accepted 提交中存在 `attempt > 1` 即不合格；本文改为按模型圈定后判定。 |
| 复述 | 每份执行 run 由 3 个独立复述 agent 逐条重述义务判定；文件名 `<runId>-<replayerId>.json`。 |

## 1 背景与目标

存储层早就按模型分层（理解度 run 落 `runs/<轮次>/<模型>/`，[rule-run.mjs:123](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L123)；执行度 run 落 `runs/<日期>/<模型>/`，[rule-exec.mjs:371](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L371)；submissions 落 `submissions/<日期-版本>/<模型>/`，[rule-exec.mjs:325](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L325)；报告文件名带模型名，[rule-report.mjs:357-365](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L357-L365)），但判定与统计层把模型维度丢了：

1. `computeStatus` 只按 `specVersion` 圈定（[rule-run.mjs:136](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L136)），两个模型各 3 份 = 6 份，撞上「attempts 超 3 判 failed」（[rule-run.mjs:138](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L138)）。
2. `attemptNo` 全量计数不分模型（[rule-run.mjs:114](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L114)、[rule-exec.mjs:361](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L361)）；执行度 attempt 按 `(executorId, specVersion)` 计（[rule-exec.mjs:320-323](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L320-L323)）。
3. `judgeTask` 取 `runs.slice(-3)`，无模型圈定（[rule-exec.mjs:746-748](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L746-L748)）。
4. 报告主模型取众数单值（[rule-report.mjs:341-355](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L341-L355)）；token / 性能对 `runs/` 全量求和，不按模型过滤（[rule-report.mjs:529-547](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L529-L547)、[rule-report.mjs:564-578](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L564-L578)）。
5. 复述目录平铺（`replays/<runId>-<replayerId>.json`，[rule-exec.mjs:397](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L397)、[rule-exec.mjs:411-417](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L411-L417)），是唯一缺模型层的数据目录。
6. manifest 单值键：`questions.<qid>.status` 只有一份（[manifest 实例](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/manifest.json#L10-L29)）。

**目标**：多个模型的评测数据并存互不干扰，每个模型独立判定、独立出四维报告；删除数据可按模型维度进行；存量 DeepSeek 数据迁移后判定结果逐题不变。

**非目标**：不改跨模型审计轨道（`rule-cross.mjs` 的 `packet` / `ingest` 保持现状）；不新建独立脚本（迁移做成 `rule-run.mjs` 的 `migrate` 子命令）；不改题库（`questions.json` / `tasks.json`）与 token 估算口径定义；不给其他模型出「跨模型对照的四维」语义（每模型四维报告是各自独立的全量评测结果）。

## 2 输入与输出

**输入**：现有数据目录 `tools/docgen/models/rules/jsons/<id>/{understanding,execution}/`（含旧布局数据）。

**输出**：
- 迁移后的目录：`execution/replays/<日期-版本>/<模型>/<runId>-<replayerId>.json`；两份 manifest 重写为 byModel 结构。
- 改造后的 CLI：`rule-run` / `rule-exec` / `rule-report` / `rule-clean` 支持按模型圈定；`rule-run migrate` 子命令。
- 文档：`skills/rule-eval/SKILL.md` 判定口径与报告目录段同步。
- 测试：`rule-run.test.mjs` / `rule-exec.test.mjs` / `rule-report.test.mjs` 补多模型用例。

## 3 状态与转移

每题（或任务）× 每模型是**独立的状态机**，状态枚举与转移沿用现有实现（`pass` / `stale` / `blocked-model` / `blocked-gate` / `key-disputed` / `out-of-spec` / `未校准` / `failed`，[rule-run.mjs:16](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L16)）。转移规则不变（spec `2026-11-16-rule-four-dim-test-design.md` §4.6），只把「谁的状态」从「题目」改为「题目 × 模型」。

manifest 新结构（理解度；执行度同构，键名 `tasks`）：

```json
{
  "rule": "evidence-before-conclusion",
  "version": "v2",
  "overall": "pass",
  "questions": {
    "C01": {
      "models": {
        "DeepSeek-V4.1-Flash": { "status": "pass", "runIds": ["…"], "attempts": 3, "…": "现有字段原样挂在模型键下" }
      }
    }
  }
}
```

- `overall` 语义升级：所有「有数据的 (题, 模型)」状态都为 `pass` 才 `pass`（有任一模型 fail 即 fail；无数据不算）；`questions.<qid> = null`（整题置 null，如清理后）视为未判定，不参与 fail 判定。
- `statusCounts` / `understandingScore` / `executionScore` 改为按模型派生（`scoreUnderstanding` / `scoreExecution` 接收单模型的视图后计算），结果挂 **manifest 顶层 `models.<modelId>` 下**（如 `manifest.models.<modelId>.understandingScore`、`manifest.models.<modelId>.statusCounts`）；题目级 `questions.<qid>.models.<modelId>` 只放该题该模型的判定字段。
- `skipped` / `nodes` / `stale` 模型无关，留在顶层。

**兼容读取**：读侧若 `questions.<qid>` 缺 `models` 键（旧结构），视作单模型 manifest——模型从 `runIds` 对应 run 文件的 `modelId` 反推，行为与现在完全一致。写入一律新结构。

## 4 设计（按模块）

### 4.1 rule-run.mjs（理解度）

1. `countAttempts` / `computeStatus` / `judgeQuestion` 增加 `modelId` 圈定参数：预算 3 份 = **每模型每 specVersion 3 份**；超 3、contextId 互异、答案一致性、key-disputed 全部在模型内判定。
2. `attemptNo` 改为 `(questionId, specVersion, modelId)` 内递增；**runId 生成规则不变**（当日序号 `seq` 仍按全量计数，[rule-run.mjs:78](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L78)），避免两模型同日同题生成相同 runId 互相覆盖。
3. `record` 落盘路径已两级，不动；`readRuns` 已递归读，不动。
4. `judgeQuestion` 写 manifest：把 outcome 挂到 `questions.<qid>.models.<modelId>`；兼容旧结构（读到旧结构先原地升级为新结构再写）。
5. `judge` CLI 加可选 `--model`：给了只判该模型；不给则对该题下所有有 run 的模型循环判定（替代旧的全量混判）。
6. `statusReport` 输出按模型分行，保留现有 `runs=` 证据列（[rule-run.mjs:507](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L507)）：`<qid>\t<modelId>\t<status>\tattempts=N\truns=<runId,...>`。

### 4.2 rule-exec.mjs（执行度）

1. `recordExecRun`：attempt 按 `(taskId, executorId, specVersion, modelId)` 计（现有 filter 加 model 条件，[rule-exec.mjs:320-323](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L320-L323)）；`attemptNo` 按 `(taskId, modelId)` 内递增（runId 生成规则不变，同 §4.1-2）。
2. `judgeTask`：run 集合先按 manifest 当前版本 + 模型圈定，再取 3 份。模型来源与理解度 judge 对称：CLI `--model` 给了只判该模型；不给则对该任务下所有有 run 的模型循环判定。executorId 互异在模型内判；一次通过门（`deriveFirstPass`，[rule-exec.mjs:214](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L214)）按模型圈定 submissions。
3. `readRunReplays` 兼容两级目录：先查 `replays/<runId>-*.json`（旧平铺），再查 `replays/<日期-版本>/<模型>/<runId>-*.json`；两处都有时只认新目录（迁移后旧目录应已清空，防双读）。
4. 复述写入（`recordExecReplay`，[rule-exec.mjs:684](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L684)）：目标目录改为 `replays/<日期-版本>/<模型>/`；日期-版本与模型从 `runId` 反查对应 run 文件得出，`--replays-dir` 覆盖路径的越界校验保留。
5. `replay-slim.json`（瘦身清单缓存）**不迁移不拆分**：清单内容由规则正文派生、模型无关（缓存键 = sha256(规则内容 + CHECKLIST_GENERATOR_VERSION)，[rule-exec.mjs:547](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L547)）。
6. manifest 写入按 byModel 结构（同 §3）。
7. 新增 `status` 子命令（与 `rule-run status` 对称，现子命令白名单无此项，[rule-exec.mjs:1041](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1041)）：按模型分行打印每任务状态，行格式与理解度一致：`<taskId>\t<modelId>\t<status>\tattempts=N\truns=<runId,...>`；供 AC1 迁移等价核对与日常巡检使用。
8. **循环判定的失败处置**（理解度 judge 与执行度 judgeTask 同规）：不给 `--model` 循环判定时，单模型失败（run 不足、超预算、归因缺失等抛错）不中断其他模型的判定，stdout 记录失败模型与原因；循环结束后有任一模型失败 → exit 1，全部成功 → exit 0（与批量 `record --file` 的「单条失败不中断、有失败退出码 1」口径一致）。

### 4.3 rule-report.mjs（报告）

1. 报告形态 = **一次评测一个文件夹，内含多份模型报告**：`<stamp>-<rule>-four-dim/rule-four-dim-report-<model>.md`（现有 `defaultReportPath` 命名规则与撞名 shortHash 机制保留，[rule-report.mjs:357-365](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L357-L365)）。
2. `primaryModel` 从「众数单值」改为「枚举 manifest byModel 中出现的模型」；report CLI 加可选 `--model`：给了只出该模型（模型不存在 → 报错 exit 2）；不给则对每个「数据完整」的模型各出一份报告。**数据完整 = `questions.json` 全部适用题在该模型下已判 + `tasks.json` 全部任务在该模型下已判**（不硬编码 16 题 / 3 任务，其他 rule 题量不同也适用）；数据不完整的模型跳过并在 stdout 说明。
3. token / 性能统计（`answerTokenStats` / perf）增加模型过滤：按 run 文件的 `modelId` 圈定后再求和；执行性能沿用「当前 specVersion」口径叠加模型口径。
4. `index.md`（`rule-report-index.mjs`）逻辑不变：同一文件夹报告数 ≥3 时生成。
5. 模板 `report-template.md` 不改版式；顶部「主模型」字段即该份报告的模型。

### 4.4 rule-clean.mjs（清理）

`--model` 删除某模型数据时：同时裁剪两份 manifest 对应 `models.<modelId>` 键；某题的所有模型键都被删光 → `questions.<qid> = null`（整题对象置 null，读侧把 null 视为未判定，与现有 prune「受影响项置 null」的可见效果一致，[rule-clean.mjs:204-260](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L204-L260)）；只删一个模型不影响其他模型键。保护项清单不变。

### 4.5 migrate 子命令（rule-run.mjs 内，不新建脚本）

`node scripts/rule-run.mjs migrate --rule <id> [--yes] [--root <dir>]`：

1. **replays 迁移**：把 `execution/replays/` 平铺的 `<runId>-<replayerId>.json` 移入 `replays/<日期-版本>/<模型>/`；日期-版本与模型从 runId 对应的 run 文件反查（run 不在 → 报错停，不猜）；同名目标已存在 → 报错停。`replays/superseded/` 子目录（含其内 README.md）**原位保留，不迁移**（superseded 内无 `.json` 即可）；replays 根层若存在 README.md 等非 `.json` 文件同样原位保留。
2. **manifest 重写**：两份 manifest 升级为 byModel 结构；`models.<modelId>` 下字段从现有单值键原样搬入（模型从 runIds 对应 run 的 `modelId` 反推）。
3. **两阶段提交，失败不落半态**：① 复制阶段——所有平铺复述复制（copy，不删源）到新位置、manifest 重写为内存对象；② 校验阶段——对每个模型重放理解度 `computeStatus` 与执行度 score 口径，判定结果必须与迁移前 manifest 逐题一致；③ 提交阶段——校验通过后才删除源平铺文件并写盘 manifest。任一阶段失败 → 删除已复制的新文件，源目录与 manifest 保持尝试前布局（不依赖 git 也满足 F3/F4；git 仍是兜底）。
4. **幂等**：无平铺 replays 且 manifest 已是新结构 → no-op，exit 0。
5. `--yes` 缺省时只打印将发生的变更（预演），不写盘。

## 5 失败面与边界

| # | 场景 | 行为 |
|---|---|---|
| F1 | 同模型同题第 4 份 run | attempts 超 3 判 `failed`（口径不变，只是圈定单位从 specVersion 变为 specVersion+model） |
| F2 | 两模型并存，judge 不带 `--model` | 循环判定两个模型，各自独立出状态 |
| F3 | 迁移时 runId 反查不到 run 文件 | 报错停，exit 2，删除已复制新文件，源保持尝试前布局（两阶段提交，spec §4.5-3） |
| F4 | 迁移校验发现判定结果不一致 | 报错退出；同 F3 回滚已复制文件；git 兜底 |
| F5 | 报告时某模型数据不完整（缺题或缺任务） | 跳过该模型，stdout 说明，不产半份报告 |
| F6 | 模型名含非法字符 | 沿用 `safeName`（落盘）与 `safeModelName`（报告名，[rule-report.mjs:334](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L334)）清洗，撞名走 shortHash |
| F7 | 旧单值 manifest 在新代码下 judge | 读时原地升级为 byModel 再写，行为等价（模型反推自 runIds） |
| F8 | `readRunReplays` 新旧目录各有同名复述 | 只认新目录；迁移保证旧目录清空，测试覆盖该边界 |
| F9 | contextId / executorId 互异 | 模型内互异即可；跨模型重复不判失败（独立上下文本就是模型内概念） |
| F10 | `--elements` 包壳拒收 / 拒收落账 | 口径不变，attempt 计数改为按模型圈定后的口径 |

## 6 可观察的验收判据

- **AC1 迁移等价**：对现仓 `evidence-before-conclusion` 执行 `migrate --yes` 后，`node scripts/rule-run.mjs status --rule evidence-before-conclusion` 每题状态与迁移前一致（16 题 pass）；`node scripts/rule-exec.mjs status --rule evidence-before-conclusion`（新增子命令，spec §4.2-7）3 任务 pass 不变；migrate 重跑第二次 exit 0 且无文件变更（git status 干净）。
- **AC2 目录形态**：迁移后 `execution/replays/20261119-v8/DeepSeek-V4.1-Flash/` 下 27 份复述；`execution/replays/` 根层无 `.json` 残留；`superseded/`（含其 README.md）原位保留（spec §4.5-1）。
- **AC3 多模型并存**：fixture 中模型 A 已有 3 份 pass run，再录模型 B 3 份 → `judge` 不报「attempts 超 3」，manifest 出现 `models.A` 与 `models.B` 两键，两模型状态各自独立。
- **AC4 同模型超预算**：模型 A 第 4 份 → 该模型该题 `failed`，模型 B 不受影响。
- **AC5 报告按模型**：两模型数据完整时 `rule-report` 产出两份 `rule-four-dim-report-<model>.md`；token / 性能数字等于按模型过滤后的求和（fixture 断言，防串账）。
- **AC6 按模型清理**：`rule-clean --model A --yes` 后，manifest `models.A` 键消失、`models.B` 保留、A 的 runs/submissions/replays 目录删除、B 的目录完好。
- **AC7 测试全绿**：`node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-report.test.mjs` 全过，含新增多模型用例。

## 7 依赖与风险

| 风险 | 缓解 |
|---|---|
| manifest 结构变更波及 `rule-clean` prune、`rule-report` 各 build 段、`rule-audit-lite` 等读侧 | 兼容读取（§3）+ 全仓 `grep models\.` / 读 manifest 的调用点排查（用 `scripts/search.mjs`） |
| 迁移把平铺 replays 移走后，旧版脚本无法判 | 数据目录受 git 管理，回滚 = `git checkout`；migrate 校验不过即报错不落半态 |
| `judge` 循环判定改变 CLI 语义（原来一次只写一个状态） | SKILL.md 同步 + 测试覆盖 F2 |
| attempts 语义变化（每模型 3 份）后旧数据 `attempts: 3` 字段位置 | 字段搬入 `models.<modelId>` 下，值不变 |
| 测试量增加 | 新用例集中 3 组（并存 / 超预算 / 报告串账），不追求穷举 |

依赖：`scripts/lib/scan.mjs`（只读检索）、现有测试文件三份、`skills/rule-eval/SKILL.md` 同步修改。

## 8 显式假设

1. **报告形态取「同一文件夹多份模型报告」**（用户上一轮询问中未明确裁决，主 agent 推荐此形态——与现有 `rule-four-dim-report-<model>.md` 命名及 `index.md` ≥3 机制一致）。用户可推翻；推翻则 §4.3-1 改为每模型独立文件夹。
2. `replay-slim.json` 内容模型无关，不按模型拆分（依据 [rule-exec.mjs:547](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L547) 缓存键只含规则内容与生成器版本）。
3. 数据目录（`tools/docgen/models/rules/jsons/**`）受 git 管理，迁移失败可用 git 恢复（依据现仓该目录已提交，DeepSeek 存量文件在 `git ls-files` 中可见）。
4. 「3 个模型」是设计期望值而非硬上限：实现按「任意多模型并存」设计，3 只是 `index.md` 的生成阈值（现有逻辑，[SKILL.md:102](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L102)）。
