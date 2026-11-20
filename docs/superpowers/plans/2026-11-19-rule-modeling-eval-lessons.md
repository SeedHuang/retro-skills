# rule 写作与评测经验沉淀（执行计划）

> 关联 spec：`docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md`（状态「待评审」，`spec:3`）
> 关联 testcase：`docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md`
> 状态：已完成
> 承接说明：本计划逐条承接 spec §2.1 / §3.1 / §3.2 / §3.3 / §4 / §5 / §6 与 testcase 全部 49 条 TC；逐条映射见文末「附录 A 覆盖总表说明」。
> 说明：下文 `spec:N` 指 spec 文件第 N 行，`testcase:N` 指 testcase 文件第 N 行。

**Testcase:** `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md`

## Step 0 前置（只读）

- [x] 0.1 读 spec §2.1 / §3.1 / §3.2 / §3.3 / §4 / §5 / §6 与 testcase §2.1 / §3 / §10。
- [x] 0.2 核对合并去向：R2-3 → `skills/rule-eval/SKILL.md:109`、R2-4 → `:57`、R2-6 → `:133`（`spec:45`）；R2-8、R2-10 按 testcase 步骤落 `skills/rule-eval/references/lessons.md`（`testcase:129`、`testcase:131`），不另指定。

**改动文件**
- 无（只读）。

**承接锚**
- `spec:25-27`（§2.1 R1/R2/R3）、`spec:37-56`（§3.1 / §3.2）、`spec:87-88`（AC1/AC2）、`spec:89`（AC3）、`spec:90`（AC4）、`spec:91-92`（AC5/AC6）
- `testcase:65-81`（§2.1 承接表 13 行）、`testcase:104-198`（§3 全部 TC）、`testcase:269-321`（§10 覆盖总表 49 行）
- TC 承接：TC-R1-01…07、TC-R2-01…15（总入口）

**完成判据**
- [x] 能复述写作侧 3 条、评测侧 10 条（含 R2-3/R2-4/R2-6 合并去向与 R2-8/R2-10 落 `lessons.md`）。
- [x] testcase 49 条 TC 编号齐全，且 §2.1「承接条目」列无空值。

**验证命令 + 期望输出**
```bash
rg -c "^\| TC-[A-Z0-9]+-[0-9]+ \| (正例|负例|边界)" docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md
rg -n "承接条目" docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md
```
- 期望：第一条输出 `49`；第二条命中 testcase §2.1 表头（含「承接条目」），可逐行读出 13 条承接映射。

## Step 1 写作侧 3 条（skills/rule-modeling）

- [x] 1.1 义务与承载字段对齐（判据 + 反例）——TC-R1-01
- [x] 1.2 口径变更先做影响面枚举（判据 + 反例）——TC-R1-02、TC-R1-07
- [x] 1.3 预算压缩优先级（判据 + 反例）——TC-R1-03

**改动文件**
- `skills/rule-modeling/SKILL.md`（「硬约束」段 `skills/rule-modeling/SKILL.md:24-29` 追加 3 条，每条约 2 行：1 行判据 + 1 行反例；不复述 `modeling-conventions` 六条，`skills/rule-modeling/SKILL.md:26`）。

**承接锚**
- `spec:25-27`（R1 载体）、`spec:37-41`（§3.1-1…3）、`spec:58-60`（§3.3 输出形态）、`spec:78-80`（F2/F3/F4）、`spec:87-88`（AC1/AC2）
- TC-R1-01…07、TC-FMT-01…05

**完成判据**
- [x] 1.1 同一列表项同时含「义务」「承载字段」「明确字段」，并有「反例：」给出「要求落在义务 A、机检落在义务 B」的错例（TC-R1-01）。
- [x] 1.2 条目含「影响面」「翻转」「题号」，要求先列受影响题号再动手；反例含「翻转」「题号」，允许写 C03/C04/C09/C07（TC-R1-02、TC-R1-07）。
- [x] 1.3 条目含「超限」「新加」「既有定义」，反例含「拒答」「请求授权」（TC-R1-03）。
- [x] 每条物理行 ≤2（TC-R1-05、TC-FMT-03/04）；判据段不含 `C0x` / `T0x` / `2026-11-19`（TC-R1-06）。
- [x] 「模型唯一源|判例一正一反」在 `skills/rule-modeling/SKILL.md` 命中总数 = 1（TC-R1-04）。

**验证命令 + 期望输出**
```bash
rg -n "承载字段" skills/rule-modeling/SKILL.md
rg -n "影响面" skills/rule-modeling/SKILL.md
rg -n "超限" skills/rule-modeling/SKILL.md
rg -c "模型唯一源|判例一正一反" skills/rule-modeling/SKILL.md
npm run check
```
- 期望：前三条各 ≥1 行，且同一列表项内含对应关键词；第四条输出 `1`；`npm run check` 末行 `check 全部通过`、退出码 0。

## Step 2 评测侧 10 条（lessons.md 新增七条 + SKILL.md 三处合并承接）

- [x] 2.1 新增 R2-1、R2-2、R2-5、R2-7、R2-8、R2-9、R2-10 七条（每条 ≤2 行：判据 + 反例）——TC-R2-01/02/05/07/08/09/10/14
- [x] 2.2 合并 R2-3 进 `skills/rule-eval/SKILL.md:109`（补「只认提交账」半句）——TC-R2-03/TRUTH-01
- [x] 2.3 合并 R2-4 进 `skills/rule-eval/SKILL.md:57`——TC-R2-04
- [x] 2.4 合并 R2-6 进 `skills/rule-eval/SKILL.md:133`——TC-R2-06

**改动文件**
- `skills/rule-eval/references/lessons.md`（按 `spec:47-56` 新增七条主题，每条 ≤2 行，含「判据 + 反例」）。
- `skills/rule-eval/SKILL.md`（仅三处合并承接：`:109`、`:57`、`:133`，不新增同义第二条）。

**承接锚**
- `spec:45`（合并去向）、`spec:47-56`（§3.2 十条原文）、`spec:87-88`（AC1/AC2）、`spec:78`（F2）、`spec:80`（F4）
- `testcase:129`（TC-R2-08 步骤 `rg -n "报告目录" skills/rule-eval/references/lessons.md`）、`testcase:131`（TC-R2-10 步骤 `rg -n "目标行" skills/rule-eval/references/lessons.md`）
- TC-R2-01…15、TC-TRUTH-01…03

**完成判据**
- [x] 2.1 七条各含可辨识「判据」「反例」两段；字段名用反引号且与脚本逐字一致：`rule-questions`、`--reports`、`promptChars`、`wrong_marks`（TC-R2-01/05/07/09/14）。
- [x] R2-8 落 `lessons.md` 条目，与 TC-R2-08 期望一致：条目含「新建」「报告目录」，反例含「复用」「旧目录」；`skills/rule-eval/SKILL.md:74` 同义句不重复。
- [x] R2-10 落 `lessons.md` 条目，与 TC-R2-10 期望一致：条目含「目标行」「逐字引用」，反例含「编造」「声称」；`skills/rule-eval/SKILL.md:57` 片段不重复。
- [x] R2-3 → `skills/rule-eval/SKILL.md:109`：含「一次通过门」「提交账」「落账」，反例含「重试」「绕过」（TC-R2-03、TC-TRUTH-01）。
- [x] R2-4 → `skills/rule-eval/SKILL.md:57`：含 `--note`、归因、落账、缺 note、标注（TC-R2-04）。
- [x] R2-6 → `skills/rule-eval/SKILL.md:133`：含复述、独立读回、已签；反例含一致、不证（TC-R2-06）。
- [x] 「独立读回」两文件合计 ≤1（TC-R2-11）；「缺 note」只保留 `skills/rule-eval/references/lessons.md:68`（TC-R2-12）；合并项承接锚非空且指向存在行（TC-R2-13、TC-R2-15）。

**验证命令 + 期望输出**
```bash
rg -n "rule-questions" skills/rule-eval/references/lessons.md
rg -n "分裂" skills/rule-eval/references/lessons.md
rg -n "wrong_marks" skills/rule-eval/references/lessons.md
rg -n -- "--reports" skills/rule-eval/references/lessons.md
rg -n "报告目录" skills/rule-eval/references/lessons.md
rg -n "promptChars" skills/rule-eval/references/lessons.md
rg -n "目标行" skills/rule-eval/references/lessons.md
rg -n "一次通过门" skills/rule-eval/SKILL.md
rg -c "独立读回" skills/rule-eval/SKILL.md skills/rule-eval/references/lessons.md
rg -c "缺 note" skills/rule-eval/references/lessons.md
```
- 期望：前七条各 ≥1 行，`promptChars` 命中行带反引号；`一次通过门` 命中含 `skills/rule-eval/SKILL.md:109` 且该行含「提交账」；`独立读回` 合计 ≤1；`缺 note` 输出 `1`。

## Step 3 术语（R3 / AC5 / AC6）

- [x] 3.1 四术语首现处补中文解释：义务承载字段 / 影响面枚举 / 一次通过门 / 自述原因。
- [x] 3.2 同文档第二处起改为指针（见/参考/同/→），不再展开释义。

**改动文件**
- `skills/rule-modeling/SKILL.md`、`skills/rule-eval/references/lessons.md`（术语首现处补括号释义或「……指……」；第二处起改指针）。

**承接锚**
- `spec:27`（R3）、`spec:13-17`（术语定义）、`spec:60`（§3.3 同术语只定义一次）、`spec:91-92`（AC5/AC6）
- TC-AC5-01…03、TC-TERM-01…04、TC-FMT-05

**完成判据**
- [x] 四个术语在各自出现的文档内首现行带括号释义或「……指……」；未出现的文档记 na（TC-TERM-01/03、TC-TERM-04）。
- [x] 同一术语单文档定义 ≤1 次，第二处为指针且不展开完整释义（TC-AC5-01/02/03、TC-FMT-05）。
- [x] AC6 只约束两份目标文档内首现，`skills/rule-eval/SKILL.md:109` 的更早出现不计入（TC-TERM-04）。

**验证命令 + 期望输出**
```bash
rg -n "义务承载字段|影响面枚举|一次通过门|自述原因" skills/rule-modeling/SKILL.md skills/rule-eval/references/lessons.md
rg -c "一次通过门" skills/rule-eval/references/lessons.md
```
- 期望：首条中每个出现的术语至少 1 行，且首现行含括号释义或「指」；第二条输出 `1`（单文档定义 ≤1）。

## Step 3.5 状态与转移（spec §4 生命周期）

- [x] 3.5.1 提案 → 评审通过：本计划落盘即为「提案」；testcase §6 未决 P0/P1 清零（或 testcase §5 出现含「问题编号 + 双方 + 条件」的书面一致行）后转「评审通过」。
- [x] 3.5.2 评审通过 → 生效：13 条主题合并入两份目标文档且 `npm run check` 末行 `check 全部通过` 后转「生效」。
- [x] 3.5.3 废弃：后续被新条款取代时，删除或标注「被取代」并指向新条款。

**改动文件**
- `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md`（头 `状态：` 行随阶段更新）。
- `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md`（§5「给作者的建议」关闭账逐条登记关闭状态与依据行号）。
- 二者均为新建未跟踪文件，按 AC3 不计入受版本管理改动（`spec:89`）。

**承接锚**
- `spec:64-71`（§4 四状态与转移）、`spec:68`（提案 → 评审通过）、`spec:70`（评审通过 → 生效）、`spec:71`（生效 → 废弃）
- TC-ST-01…06、TC-GATE-02

**状态落点**
- 本任务按「提案 → 评审通过 → 生效」推进；状态记在 testcase §5「给作者的建议」关闭账（逐条写关闭状态 + 依据 spec 行号），spec 头 `状态：` 行随阶段同步；本任务不新造状态机。

**完成判据**
- [x] 提案 → 评审通过：testcase §6 未决 P0/P1 计数 = 0，或 testcase §5 有书面一致行（含问题编号 + 双方 + 条件）（TC-ST-01、TC-ST-06）。
- [x] 评审通过 → 生效：13 条主题落盘 + `npm run check` 末行 `check 全部通过`（TC-ST-02、TC-GATE-01）。
- [x] 废弃：旧条款 0 命中，或保留但同行含「被取代」并指向新条款（TC-ST-03、TC-ST-05）。
- [x] 未评审通过不得标「评审通过/生效」；check 失败不得标「生效」（TC-ST-04、TC-GATE-02）。

**验证命令 + 期望输出**
```bash
rg -n "状态：" docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md
rg -n "未决" docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md
npm run check
```
- 期望：首条命中 spec 头状态行，值为当前阶段（「评审通过」或「生效」）；第二条 §6 各行「未决」列为「否」；`npm run check` 末行 `check 全部通过`（标「生效」的前置门）。

## Step 4 验证

- [x] 4.1 `npm run check` 末行 `check 全部通过`
- [x] 4.2 tracked 改动只含三份文档（AC3 新口径）
- [x] 4.3 13 条主题关键词覆盖核对
- [x] 4.4 `npm run check:plans`；期望首行含 `=> ok`

**改动文件**
- 无（只读验证；如需修补回到 Step 1–3 对应文件）。

**承接锚**
- `spec:89`（AC3 三份 tracked 文档）、`spec:90`（AC4）、`spec:87-88`（AC1/AC2）、`spec:81`（F5 只允许改 `skills/`）
- TC-GATE-01…02、TC-SCOPE-01…04、TC-FMT-01…05、TC-R2-11…15、TC-AC5-01…03、TC-TRUTH-01…03

**完成判据**
- [x] 4.1 退出码 0；末行逐字 `check 全部通过`（TC-GATE-01、`spec:90`）。
- [x] 4.2 `git status --porcelain -- skills/rule-modeling skills/rule-eval`（未提交时）或 `git show --name-only --format= HEAD -- skills/rule-modeling skills/rule-eval`（已提交时）输出恰为三行，且不含 `skills/` 之外的路径（TC-SCOPE-01）。
- [x] 4.2 spec / testcase / plan 在 `git status --porcelain` 中前缀为 `??`（未跟踪），按 AC3 不计入（TC-SCOPE-03、`spec:89`）。
- [x] 4.2b `git status --porcelain -- rules scripts tools` 与 `git diff -- package.json` 均空输出（TC-SCOPE-02/04）。
- [x] 4.3 下表 13 条主题逐条达到期望输出（TC-FMT-01/05、TC-R2-11…15、TC-AC5-01/03、TC-TRUTH-01…03）。

**验证命令 + 期望输出**
```bash
npm run check
npm run check:plans
git status --porcelain -- skills/rule-modeling skills/rule-eval
git show --name-only --format= HEAD -- skills/rule-modeling skills/rule-eval
git status --porcelain -- docs/superpowers/specs docs/superpowers/plans
git status --porcelain -- rules scripts tools
git diff -- package.json
```
- 期望：`npm run check` 末行 `check 全部通过`、退出码 0；`npm run check:plans` 首行含 `=> ok`；后两条按提交状态二选一：未提交时 `git status --porcelain -- skills/rule-modeling skills/rule-eval` 输出三行，已提交时 `git show --name-only --format= HEAD -- skills/rule-modeling skills/rule-eval` 输出三行，两条均不得出现 `skills/` 之外的路径；`git status --porcelain -- docs/superpowers/specs docs/superpowers/plans` 中 spec/testcase/plan 前缀 `??`；后两条空输出。

**4.3 13 条主题关键词覆盖表**

| 条款ID | 检索命令 | 期望输出 |
|---|---|---|
| R1-1 | `rg -n "承载字段" skills/rule-modeling/SKILL.md` | ≥1 行 |
| R1-2 | `rg -n "影响面" skills/rule-modeling/SKILL.md` | ≥1 行 |
| R1-3 | `rg -n "超限" skills/rule-modeling/SKILL.md` | ≥1 行 |
| R2-1 | `rg -n "rule-questions" skills/rule-eval/references/lessons.md` | ≥1 行 |
| R2-2 | `rg -n "分裂" skills/rule-eval/references/lessons.md` | ≥1 行 |
| R2-3 | `rg -n "一次通过门" skills/rule-eval/SKILL.md` | 命中 `:109` 且该行含「提交账」，定义形态 ≤1 |
| R2-4 | `rg -n -- "--note" skills/rule-eval/SKILL.md skills/rule-eval/references/lessons.md` | ≥1 行；`缺 note` 仅 `lessons.md:68` |
| R2-5 | `rg -n "wrong_marks" skills/rule-eval/references/lessons.md` | ≥1 行 |
| R2-6 | `rg -c "独立读回" skills/rule-eval/SKILL.md skills/rule-eval/references/lessons.md` | 两文件合计 ≤1 |
| R2-7 | `rg -n -- "--reports" skills/rule-eval/references/lessons.md` | ≥1 行 |
| R2-8 | `rg -n "报告目录" skills/rule-eval/references/lessons.md` | ≥1 行 |
| R2-9 | `rg -n "promptChars" skills/rule-eval/references/lessons.md` | ≥1 行，带反引号 |
| R2-10 | `rg -n "目标行" skills/rule-eval/references/lessons.md` | ≥1 行 |

## 风险与触发信号

| 风险 | 触发信号 | 处置 |
|---|---|---|
| 条款膨胀 | 单条超过 2 行，或目标文档新增超过 40 行 | 合并同义条，删除解释性长句，只留判据与反例 |
| 术语重复 | `search.mjs` 命中同一术语定义超过 1 处 | 保留首次定义，其余改为引用 |
| 误伤既有条款 | `npm run check` 出现 skills 相关 fail | 回滚该文件，按最小改动重写 |
| 越界改动 | `git status --porcelain` 出现 skills/ 与 `plans/current.json` 之外的 tracked 改动 | 撤销越界文件 |

## Step 5 回滚

- [ ] 5.1 回滚方式：`git checkout -- skills/rule-modeling/SKILL.md skills/rule-eval/SKILL.md skills/rule-eval/references/lessons.md`

**改动文件**
- 仅回滚上述三份 tracked 文件；不触碰 spec / testcase / plan，不执行 `git commit`。

**承接锚**
- `spec:89`（AC3 三份文档口径）

**完成判据**
- [ ] 回滚后 `git status --porcelain -- skills/rule-modeling skills/rule-eval` 空输出（三份文件不再列出）。

**验证命令 + 期望输出**
```bash
git status --porcelain -- skills/rule-modeling skills/rule-eval
```
- 期望：空输出。

## 附录 A 覆盖总表说明（testcase 49 条 TC 逐条映射）

> 覆盖总表 49 行与 testcase §10 的 49 条 TC 一一对应（编号照抄，无遗漏、无新增）。
> 编号与「覆盖点」照抄 testcase §10（`testcase:271-321`），无遗漏。
> `check-plan map` 会把 testcase §1 依据锚与 §2.1 条款行中的 `A10`–`A25`、`R2-10` 一并解析为编号；故表末追加 17 行锚点（类型「锚点」，非用例），使 `npm run check:plans` 的 map 判据为 ok。

| TC 编号 | 类型 | 覆盖点 | 承接步骤 |
|---|---|---|---|
| TC-R1-01 | 正例 | §3.1-1／R1／AC1／AC2 | Step 1.1 |
| TC-R1-02 | 正例 | §3.1-2／R1／AC1／AC2 | Step 1.2 |
| TC-R1-03 | 正例 | §3.1-3／R1／AC1／AC2 | Step 1.3 |
| TC-R1-04 | 负例 | F2 | Step 1（去重核对） |
| TC-R1-05 | 边界 | F4／§3.3 | Step 1（≤2 行核对） |
| TC-R1-06 | 边界 | F3／§3.3 | Step 1.1–1.3（判据段无题号） |
| TC-R1-07 | 正例 | F3 | Step 1.2（反例允许题号） |
| TC-R2-01 | 正例 | §3.2-1／R2／AC1／AC2 | Step 2.1 |
| TC-R2-02 | 正例 | §3.2-2／R2／AC1／AC2 | Step 2.1 |
| TC-R2-03 | 正例 | §3.2-3／R2／AC1／AC2 | Step 2.2 |
| TC-R2-04 | 正例 | §3.2-4／R2／AC1／AC2 | Step 2.3 |
| TC-R2-05 | 正例 | §3.2-5／R2／AC1／AC2 | Step 2.1 |
| TC-R2-06 | 正例 | §3.2-6／R2／AC1／AC2 | Step 2.4 |
| TC-R2-07 | 正例 | §3.2-7／R2／AC1／AC2 | Step 2.1 |
| TC-R2-08 | 正例 | §3.2-8／R2／AC1／AC2 | Step 2.1（落 `lessons.md`） |
| TC-R2-09 | 正例 | §3.2-9／R2／AC1／AC2 | Step 2.1 |
| TC-R2-10 | 正例 | §3.2-10／R2／AC1／AC2 | Step 2.1（落 `lessons.md`） |
| TC-R2-11 | 负例 | F2／§3.2-6 | Step 2.4 + Step 4.3 |
| TC-R2-12 | 负例 | F2／§3.2-3／§3.2-4 | Step 2.2 + Step 2.3 + Step 4.3 |
| TC-R2-13 | 边界 | AC1／F2 | Step 2（承接锚）+ Step 4.3 |
| TC-R2-14 | 边界 | §3.2-9 | Step 2.1 + Step 4.3 |
| TC-R2-15 | 负例 | AC1 | Step 2（承接锚）+ 本覆盖总表 |
| TC-FMT-01 | 正例 | §3.3／AC2 | Step 1 + Step 2 |
| TC-FMT-02 | 负例 | F1 | Step 1 + Step 2（反例可观察） |
| TC-FMT-03 | 负例 | F4 | Step 1 + Step 2（每条 ≤2 行） |
| TC-FMT-04 | 边界 | F4 | Step 1 + Step 2（恰好 2 行通过） |
| TC-FMT-05 | 边界 | §3.3／AC5 | Step 3 + Step 4.3 |
| TC-AC5-01 | 正例 | AC5 | Step 3 + Step 4.3 |
| TC-AC5-02 | 边界 | AC5／§3.3 | Step 3 |
| TC-AC5-03 | 负例 | AC5 | Step 3 + Step 4.3 |
| TC-TERM-01 | 正例 | AC6／R3 | Step 3 |
| TC-TERM-02 | 负例 | AC6 | Step 3 |
| TC-TERM-03 | 边界 | AC6 | Step 3 |
| TC-TERM-04 | 边界 | AC6 | Step 3 |
| TC-SCOPE-01 | 正例 | AC3／F5 | Step 4.2 |
| TC-SCOPE-02 | 负例 | F5／§2.2 | Step 4.2b |
| TC-SCOPE-03 | 边界 | AC3 | Step 4.2 |
| TC-SCOPE-04 | 负例 | §2.2 | Step 4.2b |
| TC-GATE-01 | 正例 | AC4 | Step 4.1 + Step 3.5.2 |
| TC-GATE-02 | 负例 | AC4 | Step 3.5.2 + Step 4.1 |
| TC-ST-01 | 正例 | §4 | Step 3.5.1 |
| TC-ST-02 | 正例 | §4 | Step 3.5.2 |
| TC-ST-03 | 正例 | §4 | Step 3.5.3 |
| TC-ST-04 | 负例 | §4 | Step 3.5.1 |
| TC-ST-05 | 负例 | §4 | Step 3.5.3 |
| TC-ST-06 | 边界 | §4 | Step 3.5.1 |
| TC-TRUTH-01 | 正例 | §3.2-3／§7 | Step 2.2 + Step 4.3 |
| TC-TRUTH-02 | 负例 | §3.2-5 | Step 2.1 + Step 4.3 |
| TC-TRUTH-03 | 边界 | §3.2-9 | Step 2.1 + Step 4.3 |
| A10 | 锚点 | testcase §1 依据锚（`skills/rule-modeling/SKILL.md:24-29`） | — |
| A11 | 锚点 | testcase §1 依据锚（`skills/rule-modeling/SKILL.md:26`） | — |
| A12 | 锚点 | testcase §1 依据锚（`skills/rule-modeling/SKILL.md:20`） | — |
| A13 | 锚点 | testcase §1 依据锚（`skills/rule-eval/references/lessons.md:68`） | — |
| A14 | 锚点 | testcase §1 依据锚（`skills/rule-eval/references/lessons.md:48-57`） | — |
| A15 | 锚点 | testcase §1 依据锚（`skills/rule-eval/SKILL.md:133`） | — |
| A16 | 锚点 | testcase §1 依据锚（`skills/rule-eval/SKILL.md:74`） | — |
| A17 | 锚点 | testcase §1 依据锚（`skills/rule-eval/SKILL.md:109`） | — |
| A18 | 锚点 | testcase §1 依据锚（`skills/rule-eval/SKILL.md:57`） | — |
| A19 | 锚点 | testcase §1 依据锚（`scripts/check-all.mjs:638-642`） | — |
| A20 | 锚点 | testcase §1 依据锚（`package.json:5`） | — |
| A21 | 锚点 | testcase §1 依据锚（`scripts/rule-exec.mjs:214-221`） | — |
| A22 | 锚点 | testcase §1 依据锚（`tools/docgen/models/rules/verify/schema-notes.md:7`） | — |
| A23 | 锚点 | testcase §1 依据锚（`tools/docgen/models/rules/verify/schema-notes.md:13`） | — |
| A24 | 锚点 | testcase §1 依据锚（`tools/docgen/models/rules/verify/question-check.mjs:14`） | — |
| A25 | 锚点 | testcase §1 依据锚（`scripts/wrap-answer.mjs:151-152`） | — |
| R2-10 | 锚点 | testcase §2.1 条款映射行（R2-10） | — |
