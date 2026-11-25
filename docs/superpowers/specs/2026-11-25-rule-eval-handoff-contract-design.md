# spec：rule-eval 交接层契约（任务书 / 空骨架 / 复述 attempt / 稳定性预注册）

> 状态：待评审（本 spec 与同目录 testcase 作为一件交付物送审）
> 日期：2026-11-25｜来源研究：[20261125195924-rule-eval-subagent-handoff/index.md](file:///d:/Seed/retro-skills/docs/research/20261125195924-rule-eval-subagent-handoff/index.md)
> 目标读者：rule-eval 维护者、下一轮编排者、审计席。
> 边界：不改判分语义（一次通过门、执行度五项、理解度叶子口径、稳定性通过条件）；不做答案隔离（研究 §5 判定暂不解决）。

术语（首次出现给中文解释）：

- **交接件（handoff）**：编排方交给子代理的那一组文件——任务书 + 空骨架，子代理只填值，不自行组织格式。
- **任务书（task.md）**：给子代理看的第一份文件；第一句必须是任务本身，后面才说写哪个文件、回哪一行。
- **空骨架（skeleton）**：字段名与顺序已印好、值全部为 `null` 的 JSON 文件；子代理只在原位置填值。
- **attempt（尝试位）**：同一 `(run, replayer)` 的每次复述提交各占一个编号文件，被拒也留痕。
- **预注册（pre-registration）**：比较口径在开跑前写进 `run.json`，报告只引用同一份，禁止看到结果再调。
- **材料字段（material field）**：换问法后必须保持不变的实质答案字段（如结论主体、结论值）；命令写法与自由文本不在此列。

## 1 背景与目标

### 1.1 背景

一次重开的评测轮暴露了交接层问题：编排方在渲染件外面又套了一层格式要求，子代理把「怎么填表」当成了任务；复述同一 `(run, replayer)` 第二次写入直接报「复述已存在」，失败无处留痕；稳定性比较字段写在临时脚本里，出现「看到结果再调口径」。研究稿把原因归为「编排方 ↔ 子代理」这段契约缺失，并给出三个可闭环项。

### 1.2 目标（可观察）

1. 四个派发入口都产出「任务书 + 空骨架」，任务原文出现在任务书前 5 行内，骨架键集合等于单源常量。
2. 空骨架未填、含未知键或类型不符时，预检 `--check` 以 exit 2 拒绝，且零落账、不计 attempt。
3. 同一 `(run, replayer)` 重复提交复述时，旧记录仍在，被拒也落 `attempt-N.json`，读侧只取最新一条。
4. 稳定性比较字段在 `--init` / `--reopen` 时写进 `run.json`，报告固定软点行引用同一份，换 rule 不改代码。

## 2 范围与非目标

### 2.1 范围（全部 P0）

| 优先级 | 需求 | 编号 |
|---|---|---|
| P0 | 交接件单源模块 + 四入口接线 | FR-01 |
| P0 | 空骨架预检 `--check`（拒收不落账） | FR-02 |
| P0 | 理解度 `answers.json` 直连批量 record | FR-03 |
| P0 | 复述 attempt 位（被拒留痕、读最新、旧平铺兼容） | FR-04 |
| P0 | 稳定性比较器通用化 + 口径预注册 | FR-05 |

### 2.2 非目标

- 不做答案隔离：子代理仍可主动读 `tools/docgen/models/rules/jsons/`；本 spec 不新增沙箱、不新增越界计数兜底（研究 §5.3 判为「提高成本而非解决」）。
- 不改「一会话多题」的会话粒度（研究 §6 未决 3）；24 会话 / 93 作答项的编排口径保持不变。
- 不改判分阈值、`stabilityOk` 通过条件、复述三份独立性与一次通过门。
- 不迁移历史复述文件、不回写历史 `run.json`；旧形态只做兼容读取。
- 不改 token 阈值与积分口径；交接件新增体量只记录，不折算分数。

## 3 现状与依据锚

以下行号均为本仓 `feat/rule-agent-shared-infra` HEAD `d4d41a6ca970401c0bb669cf04094981235cfbc2` 实测；研究稿部分行号已随本轮改造漂移，以本表为准。

| 编号 | 现状结论 | 依据锚（文件:行 + 原文子串） |
|---|---|---|
| E-01 | 执行度派发文本一份文件承担任务、格式、自检、指纹四件事 | [rule-exec.mjs:1211](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1211) `const lines = [`；[:1214](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1214) `'## 任务',`；[:1220](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1220) `'## 作答格式（必须严格遵守，一条不缺）',` |
| E-02 | 稳定性派发只输出文本，无骨架、无禁读 | [rule-exec.mjs:1252](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1252) `function runStabilityPrompt(flags) {`；[:1273](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1273) `process.stdout.write(text)` |
| E-03 | 复述派发只输出文本，无骨架 | [rule-exec.mjs:1716](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1716) `function runReplayInput(flags) {`；[:1761](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1761) `process.stdout.write(text)` |
| E-04 | 理解度题面写 `question.md`，输出要求是文末一段 JSON 说明 | [rule-questions.mjs:197](file:///d:/Seed/retro-skills/scripts/rule-questions.mjs#L197) `只输出 JSON：`；[:204](file:///d:/Seed/retro-skills/scripts/rule-questions.mjs#L204) `export function renderPromptMd(` |
| E-05 | 复述是 write-once：同 `(run, replayer)` 第二次写入直接报错 | [rule-exec.mjs:857](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L857) `const file = join(targetDir, \`${runId}-${replayerId}.json\`)`；[:858](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L858) `if (existsSync(file)) throw fail(2, \`复述已存在：${runId} / ${replayerId}\`)` |
| E-06 | 复述读取只按 `<runId>-` 前缀找文件，无 attempt 概念 | [rule-exec.mjs:541](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L541) `.filter((e) => e.isFile() && e.name.endsWith('.json') && e.name.startsWith(\`${runId}-\`))`；[:554](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L554) `const files = nested.length ? nested : flat` |
| E-07 | 复述被拒时不写盘：校验失败在写文件之前抛出 | [rule-exec.mjs:850](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L850) `const errors = validateReplay(replay)`；[:851](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L851) `if (errors.length) throw fail(2, \`replay 不合规：${errors.join('；')}\`)`；[:1503](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1503) `throw fail(1, \`复述与脚本判定不一致：${JSON.stringify(diffs)}\`)` |
| E-08 | `ab` 只读目录顶层的 `*.json`，新嵌套布局会读空 | [rule-exec.mjs:794](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L794) `const readDirReplays = (dir) =>`；[:797](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L797) `.filter((n) => n.endsWith('.json'))` |
| E-09 | 稳定性 verdict 由外部数组给出，未与该 run 绑定的比较器不存在 | [rule-exec.mjs:986](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L986) `if (!Array.isArray(stability) \|\| stability.length !== 3) throw fail(1, '稳定性须有 3 次换问法判定')`；[:1030](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1030) `const stabilityOk = distinctVariants && verdictsPass` |
| E-10 | `run.json` 只写 rule / model / specVersion / startedAt / strictIndependence；`--reopen` 另写 `reopenedFrom` | [rule-report.mjs:1205](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1205) `writeJsonFile(join(reportDir, 'run.json'), {`；[:1260](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1260) `writeJsonFile(join(reportDir, 'run.json'), {`；[:1263](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L1263) `reopenedFrom: ptr.reportDir,` |
| E-11 | 报告软点固定三条，由脚本必出 | [rule-report.mjs:412](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L412) `const evidenceSoftPoints = [`；[:415](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L415) `- 证据软点：复述派发口径` |
| E-12 | 答案字段与可写要素键各有单源常量 | [wrap-answer.mjs:17](file:///d:/Seed/retro-skills/scripts/wrap-answer.mjs#L17) `export const ANSWER_FIELDS = [`；[:20](file:///d:/Seed/retro-skills/scripts/wrap-answer.mjs#L20) `export const ELEMENT_KEYS = [`；[:39](file:///d:/Seed/retro-skills/scripts/wrap-answer.mjs#L39) `export function formatSpecSha() {` |
| E-13 | 义务键与义务落点字段各有单源常量 | [rule-exec.mjs:30](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L30) `export const OBLIGATIONS = ['o1', 'o2', 'o3', 'o4', 'o5', 'o6']`；[:31](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L31) `export const OBLIGATION_FIELDS = {` |
| E-14 | 要素文件是行式 `key: value`，JSON 不被接受 | [wrap-answer.mjs:50](file:///d:/Seed/retro-skills/scripts/wrap-answer.mjs#L50) `export function parseElements(text) {`；[rule-exec.mjs:1303](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1303) `const shaMatches = [...text.matchAll(new RegExp(SHA_LINE_RE.source, 'gm'))]` |
| E-15 | 理解度批量 record 只从文件 `defaults` 取公共字段 | [rule-run.mjs:892](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L892) `function runRecordBatch(flags) {`；[:895](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L895) `if (!doc \|\| !Array.isArray(doc.runs) \|\| doc.runs.length === 0)`；[:899](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L899) 缺 sessionId 即整批 exit 2 |
| E-16 | 技能正文只规定「派发文本必须来自渲染件」，没规定任务书 | [SKILL.md:79](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L79) `派发文本必须来自 … exec-prompt … 渲染件` |
| E-17 | 禁读只出现在执行度派发一处 | 命令 `(Select-String -Path scripts/*.mjs -Pattern '禁读' -AllMatches).Count` → 输出首行 `1`；位置 [rule-exec.mjs:1235](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1235) `'## 禁读',` |
| E-18 | 交接件与稳定性比较器均不存在 | 查无记录：范围 `scripts/lib/`，方式 Glob `scripts/lib/*.mjs`，结果无 `handoff.mjs`、无 `stability.mjs` |

## 4 功能设计

### FR-01 交接件单源模块与四入口接线

**输入**：四个派发入口各一次调用，带 `--handoff <dir>`。
**输出**：`<dir>/task.md` + 该类型骨架文件；原有 stdout 文本与 `--out` 行为不变。

新增 `scripts/lib/handoff.mjs`，只导出下列内容（模板与键集合不得在入口各抄一份）：

- `HANDOFF_KINDS = ['understanding', 'exec', 'replay', 'stability']`
- `BAN_READ_LINE`：唯一禁读句常量，四类任务书逐字相同。
- `renderTaskBook({ kind, outDir, task, requirements })`：写 `task.md`。
- `renderSkeleton({ kind, outDir, questions })`：写骨架并返回 `{ file, keys }`。
- `checkSkeleton(kind, data)`：返回 `string[]` 错误，空数组即通过。

任务书模板（四类共用，任务段必须在前 5 行内）：

```markdown
# 任务
<任务原文>
[answerRequirements 逐行]
## 你要写
- <骨架绝对或相对路径>（只填 null 处，键名与顺序不要改）
## 完成后
只回一行：done <骨架文件名>
## 禁读
<BAN_READ_LINE>
```

骨架形状（值全为 `null`，`_hint` 与 `formatSpecSha` 除外）：

| kind | 文件 | 键集合来源 |
|---|---|---|
| `exec` / `stability` | `elements.json` | `{_hint, formatSpecSha: formatSpecSha(), ...ELEMENT_KEYS 全 null}` |
| `replay` | `replay-items.json` | `OBLIGATIONS` 全 null |
| `understanding` | `answers.json` | `{runs: [{question: <题号>, answer: []}]}`，题号只从 `questions.json` 的 `cases[].id` 取，不写 answer/assertion |

四入口接线（`--handoff` 可选；不给时行为与现状完全一致）：

| 入口 | 新增产出 | 落点 |
|---|---|---|
| `rule-questions prompt --handoff` | `task.md`、`answers.json` | 与 `question.md` 同目录 |
| `rule-exec exec-prompt --handoff` | `task.md`、`elements.json` | `<handoff>/`，`--out` 仍写原文本 |
| `rule-exec replay-input --handoff` | `task.md`、`replay-items.json`、`input.md` | `<handoff>/`，stdout 仍输出原文 |
| `rule-exec stability-prompt --handoff` | `task.md`、`elements.json` | `<handoff>/`，stdout 仍输出原文 |

**失败面与边界**：

- `--handoff` 目录不可写 → exit 2，不写半份文件（先全量渲染到内存，再逐个写）。
- 题型缺题目原文（`task.task` 为空）→ exit 2，不产出任务书。
- `understanding` 缺 `questions.json` → exit 2；骨架只含题号，不含答案键。
- 禁读行只防漂移，不宣称防偷看（研究 §5）。

### FR-02 空骨架预检 `--check`

**输入**：`record --elements <file> --check`、`replay --items-file <file> --check`、`rule-run record --file <answers.json> --check`。
**输出**：exit 0 + `check ok：<file>`，或 exit 2 + 首个错误行。

规则：

1. 三个入口共用 `handoff.checkSkeleton` 的同一套判定；入口只负责取文件与 kind，映射固定：

   | 入口 | kind | 额外约束 |
   |---|---|---|
   | `record --elements <file> --check` | `exec` | `--check` 必须在开工守卫（`assertActiveRunWithDeviation`）之前返回 |
   | `replay --items-file <file> --check` | `replay` | `--check` 与批量 `--file` 互斥 → exit 2 |
   | `rule-run record --file <answers.json> --check` | `understanding` | `--check` 与 `--question` 互斥 → exit 2 |

2. `--check` 与 `--answer` / `--answer-file` / `--items` / `--semantic` 互斥 → exit 2；`rule-questions prompt --check` 保持原「题面漂移」语义，不属于骨架预检，`--handoff` 产出的 `task.md` 不参与该项。
3. `--check` 加入 `rule-exec` 的布尔旗标集（[rule-exec.mjs:1109](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1109) `new Set(['no-write-runs', 'adopt-version', 'dry-run', 'yes'])`），`rule-run` 同型加一项。
4. 判定项：JSON 可解析 → 键集合相等（多键、缺键都报；`_hint` 不计入缺键，只在 JSON 形态出现）→ 无 `null` 残留 → 逐字段类型（`hasNumbers` / `lookupHit` 必须布尔；其余可写要素必须字符串；replay 每项为对象且 `status ∈ SELF_STATUS`；understanding `answer` 为**非空字符串数组**）。
5. `elements.json` 允许 JSON 与既有行式 `key: value` 两种输入：首非空字符为 `{` 走 JSON，否则走 `parseElements`；行式形态先把 `hasNumbers` / `lookupHit` 的 `true` / `false` 字面量转成布尔，再走同一套类型判定。指纹从 `formatSpecSha` 字段或 `format-spec-sha` 行取，两种形态共用同一校验。`_hint` 只在 JSON 形态出现，行式形态不要求、也不得报未知键。

**失败面与边界**：

- 失败一律 exit 2，**不写** `submissions/` / `runs/` / `replays/`，**不追加** deviations，不计 attempt；与「落账类拒收」区分（[SKILL.md:79](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L79) 已二分）。
- 非 `--check` 路径上的要素层错误仍按现状 exit 1（包壳/要素层拒收），本 FR 不改那条。
- `--check` 不要求 run 已开工、不校验答案事实为真；它只判形态。

### FR-03 理解度 `answers.json` 直连批量 record

**输入**：`rule-run record --file <answers.json> --model M --session-id S --prompt P --context C --attempt-kind normal`。
**输出**：按 `runs[]` 逐条落 run；文件不需要携带编排字段。

规则：

1. `answers.json` 只含 `{runs: [...]}`，每条 `{question, answer}`（`confidence` 可选）；`context` 属编排字段，不入骨架。
2. 批量字段解析顺序改为 **item > file.defaults > CLI 旗标**（现状只到 file.defaults，见 E-15）。
3. 缺必需字段（model / sessionId / prompt / context / attemptKind）→ exit 2，固定串 `缺 <field>（可在 defaults 或命令行旗标提供）`。
4. 不改批量失败语义：单条失败只记该项，有失败退出码 1；`sessionId` 缺失仍属整批前置缺失（exit 2、零新增）。

**失败面与边界**：CLI 与 file.defaults 同时给同一字段 → CLI 只补缺，不覆盖文件显式值（文件优先，便于复现）。

### FR-04 复述 attempt 位

**输入**：`rule-exec replay`（单条与 `--file` 批量）每次提交。
**输出**：`replays/<模型>/<runId>/<replayerId>/attempt-<N>.json`；每次提交都写。

规则：

1. `N` = 该 `(runId, replayerId)` 现存 attempt 最大编号 + 1，从 1 起；不覆盖任何现存文件。记录内写 `attempt: N`。
2. 记录增加 `outcome: 'accepted' | 'rejected'` 与可选 `reasons: string[]`；rejected 也写盘——`validateReplay` 类拒收写盘后 exit 2（保持既有退出码），`复述与脚本判定不一致` 类拒收写盘后 exit 1。
3. 读取改为「每个 `(runId, replayerId)` 只取最大 N 的一条」；返回项为 `{ file, replay }`，`replay.attempt` 与 `replay.outcome` 由记录自带（`readRunReplays`，[rule-exec.mjs:536](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L536)）。
4. 兼容：旧平铺 `replays/<模型>/<runId>-<replayerId>.json` 读作 attempt 1、`outcome: 'accepted'`；粒度是**目录级**——`replays/<模型>/<runId>/` 目录存在时只读该目录，平铺文件不再读，不双读（现状同口径，[rule-exec.mjs:554](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L554) `const files = nested.length ? nested : flat`）。
5. `ab` 的目录读取（E-08）改为递归收集；配对键为 `(runId, replayerId)`，每键只取最大 attempt，再在两侧之间配对；配对前断言两侧键集合可对齐，对不齐报 `ab 配对缺失：<key>` 并 exit 2，不按文件名硬配。
6. judge 只采信 accepted：最新一条为 rejected → 该 run 记 reason `replay rejected：<reasons>`，不再抛「复述已存在」（E-05）。
7. 报告与 manifest 新增可观察计数 `replayAttempts`：落在 `manifest.tasks.<tid>.models.<model>.replayAttempts`（每 run 的提交次数，含 rejected）。

**状态转移**：

| 当前态 | 事件 | 次态 | 落点 |
|---|---|---|---|
| 无 attempt | 首次提交通过 | accepted / attempt-1 | `…/<replayerId>/attempt-1.json` |
| 无 attempt | 首次提交被拒 | rejected / attempt-1 | 同上（带 reasons） |
| 已有 accepted-1 | 再提交被拒 | accepted-1 保留、rejected-2 | `attempt-2.json` |
| 已有 accepted-1 | 再提交通过 | accepted-1 保留、accepted-2 | `attempt-2.json` |

**失败面与边界**：

- 同一 `(run, replayer)` 重派后旧记录仍在；「一次通过」由「最新一条是否 accepted-1」自然失效。
- attempt 目录创建失败 → exit 2，不写半份记录。
- 历史平铺文件不被删除、不改名；不做迁移。

### FR-05 稳定性比较器通用化与口径预注册

**输入**：`rule-exec stability-verdict`（新子命令）+ `rule-report --init` / `--reopen`。
**输出**：可复现的 verdict 列表；`run.json` 里的口径字段；报告软点第 4 行。

规则：

1. 新增 `scripts/lib/stability.mjs`：
   - `export const MATERIAL_FIELDS = ['hasNumbers', 'claimSubject', 'claimValue', 'lookupHit']`
   - `export const COMPARATOR_VERSION = 'stability-material-v1'`
   - `export function compareMaterialFields(base, cand, fields = MATERIAL_FIELDS)` → `{ fields, diffs: [{field, left, right}] }`，逐字段严格相等。
2. 新子命令 `rule-exec stability-verdict --rule <id> --task <tid> --runs <r1,r2,r3> [--json]`：
   - 三个 run 必须同 task、同 `specVersion`，`executorId` 互异；不满足 → exit 2。
   - 以 `r1` 为基线依次比 `r2`、`r3`，输出 `[{variant, verdict, runId, sessionId, diffs}]`；`verdict = diffs.length ? 'fail' : 'pass'`；`v1` 恒 pass。
   - 输出可直接作为 `judge --stability-file` 的输入（`variant` / `verdict` / `sessionId` 三键齐）。
   - 退出码：全 pass → 0；任一 fail → 1；参数或绑定不合法 → 2。
   - 加入 `rule-exec` 子命令白名单与分发（[rule-exec.mjs:2263](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L2263)）。
3. 预注册：`--init` / `--reopen` 写 `run.json.stabilityCompareFields` 与 `run.json.stabilityComparatorVersion`（E-10 两处写入点）。
4. 报告软点增第 4 条固定行：`证据软点：稳定性比较字段 —— <fields.join('/')>（口径来源：run.json，version=<v>）`，值从 `run.json` 读，不复制常量（E-11）。
5. legacy 轮 `run.json` 缺该字段 → 报告写 `stability-fields: legacy` 并用 `MATERIAL_FIELDS`，**不回写**历史 `run.json`。

**失败面与边界**：

- `--runs` 少于 3 或重复 → exit 2；run 不存在 → exit 2。
- 同一输入连跑两次，`--json` 输出逐字节相同（无时间戳字段）。
- 换任意一条 rule、任意 task，只要字段存在，命令不改代码即成立；字段缺失视为 `undefined` 并参与比较（两侧都缺 → 相等）。

## 5 状态与转移（汇总）

| 对象 | 状态 | 转移条件 | 落点 |
|---|---|---|---|
| 空骨架 | 未产出 → 已产出（全 null）→ 已填 → 已预检 | `--handoff` / 子代理填值 / `--check` | `<handoff>/*.json` |
| 复述 attempt | rejected / accepted | `replay` 提交结果 | `replays/<模型>/<runId>/<replayerId>/attempt-<N>.json` |
| 复述读取视图 | 无 / 最新一条 | 读侧按最大 N 取一条 | 内存视图，不落盘 |
| 稳定性口径 | 未登记 → 已预注册 → 报告引用 | `--init` / `--reopen` / `--finish` | `run.json` + 报告软点 |
| 派发文本 | 渲染件（文本）/ 交接件（文件） | `--handoff` | `<handoff>/task.md` |

## 6 可观察的验收判据

每条都可命令判定；测试用例见 §8 外链。

| AC | 判据（可观察） | 判定方式 |
|---|---|---|
| AC-01 | 四个入口带 `--handoff` 后各产出 `task.md` 与对应骨架；任务书前 5 行内出现任务原文 | 目录列名 + 读前 5 行匹配任务原文子串 |
| AC-02 | `elements.json` 键集合等于 `ELEMENT_KEYS ∪ {_hint, formatSpecSha}`，`replay-items.json` 键集合等于 `OBLIGATIONS`，`answers.json` 的题号集合等于 `questions.json` 的 case id 集合；除 `_hint` 与 `formatSpecSha` 外值均为 `null`，`answers.json` 的 `answer` 为空数组 | 读 JSON 比对键集合与 `Object.values` |
| AC-03 | 未填 `null`、含未知键、值类型不符三种输入各跑 `--check` → exit 2，且 `submissions/`、`runs/`、`replays/` 文件数不变、`deviations.json` 不变 | exit code + 前后文件计数与 sha256 |
| AC-04 | 同 `(run, replayer)` 先 accepted 后 rejected：目录含 `attempt-1.json`（accepted）与 `attempt-2.json`（rejected + reasons）；`readRunReplays` 只返回一条，`replay.attempt === 2`、`replay.outcome === 'rejected'` | 目录列名 + 读函数返回值 |
| AC-05 | 只有旧平铺 `replays/<模型>/<runId>-R1.json` 时，读侧返回 attempt 1、`outcome: 'accepted'`；`replays/<模型>/<runId>/` 目录存在时只返回新目录最新一条 | 读函数返回值 |
| AC-06 | `--init` 与 `--reopen` 后 `run.json` 同时含 `stabilityCompareFields`（数组）与 `stabilityComparatorVersion`；报告软点第 4 行逐字含同一份字段清单 | 读 `run.json` + Grep 报告 |
| AC-07 | 三份 run 只差 `numbersCommand` 写法 → `stability-verdict` 三份全 `pass`（exit 0）；只差 `claimValue` → 对应一份 `fail`（exit 1）且 `diffs[0].field === 'claimValue'`；同输入连跑两次输出逐字节相同 | stdout 解析 + exit code + sha256 |
| AC-08 | `scripts/` 下（排除 `*.test.mjs`）任务书模板串只出现在 `scripts/lib/handoff.mjs`；四个入口源码都调用 `handoff`（Grep 入口函数内的 import/调用），无第二份骨架键列表 | Grep 命中计数（glob 排除测试文件） |
| AC-09 | 四类任务书都含同一行 `BAN_READ_LINE`，逐字相同；`replay-input` 与 `stability-prompt` 不再无禁读 | 四条任务书该行做集合比对，长度 1 |
| AC-10 | 仅含 `runs` 的 `answers.json` + CLI 补 `--model/--session-id/--prompt/--context/--attempt-kind` 能落 run；缺 CLI 且文件无 defaults → exit 2 且固定串 `缺 <field>（可在 defaults 或命令行旗标提供）` | 目录列名 + exit code + stderr |
| AC-11 | 新布局下 `ab` 能读到最新 attempt 而不是 0 份 | `ab` 输出 `comparedPairs > 0` |
| AC-12 | judge 遇到最新复述为 rejected → 该 run 判失败且 reason 含 `replay rejected`，不再出现「复述已存在」 | manifest reasons + stderr |

## 7 依赖、风险、显式假设

### 7.1 依赖

- 既有 spec：[2026-11-25-rule-eval-consistency-and-naming-design.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design.md)（`{{evidenceSoftPoints}}` 与 `run.json` 三层目录）、[2026-11-21-rule-eval-script-first-design.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md)（`--elements` 包壳）、[2026-11-20-rule-eval-multi-model-design.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md)（`replays/<模型>/` 单层）。
- 单源常量：`ELEMENT_KEYS` / `OBLIGATIONS` 已是既有常量，本 spec 只消费，不新建第二份。

### 7.2 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| 交接件增加派发体量 | token 成本口径波动 | 只记录新增字符数，不改阈值；报告不据此调分 |
| `readRunReplays` 返回形状变化 | judge / report / ab 三处调用受影响 | 单测覆盖三个调用点；返回值新增字段向后兼容 |
| attempt 目录与旧平铺并存 | 双读导致 4 份复述被计成 3 份 | 「新目录存在则不读旧平铺」单条规则 + 用例 |
| 预注册口径与报告不一致 | 又回到「看到结果再调」 | 报告只读 `run.json`，不引用常量；Grep 断言 |
| JSON 骨架引入括号/引号错误 | 子代理交不出可解析文件 | `--check` 先挡，错误不落账 |
| `run.json` 新增两字段撞既有断言 | `scripts/rule-report.test.mjs:813` 的键集合断言必红 | 同批把该断言改为「含原五键 + `stabilityCompareFields` + `stabilityComparatorVersion`」 |

### 7.3 显式假设（未经用户确认，评审时逐条确认）

| 假设 | 内容 | 依据 |
|---|---|---|
| A-1 | 复述 attempt 采用**目录嵌套**而非单独 rejected 日志 | 研究 §4.2；查询简单、旧数据只需兼容读 |
| A-2 | 稳定性比较字段取 `scripts/lib/stability.mjs` 的常量，不读 rule 模型声明 | 研究 §6 未决 2；口径是「同一 rule 内三份作答的实质字段」，与 rule 语义无关 |
| A-3 | 理解度骨架用 `{runs:[{question,answer:[]}]}`，批量 `defaults` 允许从 CLI 旗标补齐 | 研究 §4.1.3 的形状 + 现状 E-15 缺口；否则编排方仍需转录 |
| A-4 | 执行度骨架键用 `ELEMENT_KEYS`（不含派生 `selfCheck`），不照研究稿用 `ANSWER_FIELDS` | `wrap-answer.mjs:2-5` 的派生边界；骨架不应让子代理填自证 |
| A-5 | 禁读行统一进交接件模板，只防漂移，不宣称防偷看；不新增越界计数兜底 | 研究 §5.3 决策 |
| A-6 | `--check` 失败退出码 2，不写 deviations、不落账 | 研究 §4.1 验收；与「落账类拒收」二分 |
| A-7 | `stability-verdict` 作为 `rule-exec` 新子命令，三份 run 按命令行顺序绑定 v1/v2/v3 | 替代 judge 的 `slice(-3)` 隐式映射，使口径可复现 |
| A-8 | 本 spec 只做设计轮，不写业务代码、不 commit / push / 建分支 | 本轮命令约束 |

## 8 测试说明（外链，不内联用例）

本 spec 的 AC-01～AC-12 与各 FR 失败面由独立编写的 testcase 覆盖，重点测：交接件键集合与任务书前 5 行、`--check` 三种失败输入零落账、attempt 位与旧平铺兼容、`ab` 与 judge 在新布局下的行为、稳定性口径预注册与报告一致、四个入口的模板单源。

测试用例文件：[2026-11-25-rule-eval-handoff-contract-design-testcase.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md)

## 9 五条判据自查（spec-testcase-gate）

| # | 判据 | 状态 |
|---|---|---|
| 1 | 文件存在、与 spec 同目录、命名 `<spec>-testcase.md` | 已核：文件存在且命名符合（testcase 头 `:1-5`） |
| 2 | 编写者独立（senior-sdet，全新上下文，文件头声明） | 已核：testcase `:3-5` 有编写者与独立性声明 |
| 3 | 用例五要素齐、负例与边界 ≥ 正例、覆盖表指回 spec / AC | 已核：§3.1 覆盖账 12 行；共 75 条（正 31 / 负 28 / 边界 16），负+边界 44 ≥ 正 31 |
| 4 | spec 测试节只写测什么 / 为什么 + 外链 | 已核：本节只给重点与外链，不内联用例 |
| 5 | spec 与 testcase 一起送审 | 已核：本文件与 testcase 同目录、同日送审 |
