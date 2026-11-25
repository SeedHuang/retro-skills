# testcase：rule-eval 交接层契约（任务书 / 空骨架 / 复述 attempt / 稳定性预注册）

编写者：senior-sdet（独立上下文）
独立性声明：编写者 ≠ spec 作者；未参与本 spec 撰写，只做测试设计，不改 spec、不改源码/测试源码、不跑命令。
对应 spec：`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md`｜版本：2026-11-25 第 2 轮修订稿（299 行，锚行号按修订稿实测；脚本锚仍按 HEAD `d4d41a6ca970401c0bb669cf04094981235cfbc2`）｜本文件同步第 2 轮：G-01～G-11 全部关闭、T-1～T-6 全部修复

---

## §0 本轮边界声明

- 越界处置动作：**0**（未改 spec、未改任何源码或测试源码、未跑命令、未 commit/push/建分支）。若后续出现越界，按本席「越界处置」段记录并交独立席复算；本文件不承担该记录。
- 不改 spec：对 spec 的全部意见只记在 §8（11 条，第 2 轮已全部关闭），不代改、不裁决 spec 内部矛盾；第 1 轮指出、第 2 轮由 spec 作者采纳或裁决，本轮不再重提。
- 本轮不做：真实模型调用、答案隔离评估、判分语义（一次通过门 / 执行度五项 / 稳定性通过条件）调整。
- 检测限度：本席无命令权限，所有「命令锚」均为转写，未复跑；抽查结论基于 Read / Grep / Glob 工具读取的原文（见 §2 抽查表），不声称已执行任何 `node` 命令。
- 本轮交付物只有本文件；不改 `progress.md`、不写 gate-record。

---

## §1 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 交接件（handoff） | 编排方交给子代理的一组文件：任务书 + 空骨架，子代理只填值、不自行组织格式。 |
| 任务书（task.md） | 给子代理看的第一份文件，第一句是任务本身，之后才说写哪个文件、回哪一行。 |
| 空骨架（skeleton） | 字段名与顺序已印好、值全为 `null` 的 JSON（`_hint` 与 `formatSpecSha` 例外），子代理只在原位置填值。 |
| attempt 位 | 同一 `(run, replayer)` 的每次复述提交各占一个编号文件 `attempt-<N>.json`，被拒也留痕。 |
| 预注册（pre-registration） | 比较口径在开跑前写进 `run.json`，报告只引用同一份，禁止看到结果再调口径。 |
| 材料字段（material field） | 换问法后必须保持不变的实质答案字段（`hasNumbers` / `claimSubject` / `claimValue` / `lookupHit`）；命令写法与自由文本不在内。 |
| 单源常量 | 只在一处定义的键集合或模板串（如 `ELEMENT_KEYS`、`OBLIGATIONS`、`BAN_READ_LINE`），入口不得另抄一份。 |
| 落账 / 零落账 | 落账 = 写 `submissions/`、`runs/`、`replays/` 并计 attempt；零落账 = 这些目录完全不变。 |
| 落账类拒收 / 不落账类拒收 | 前者进提交账并计 attempt（exit 1）；后者当场拒、不写盘、不计 attempt（exit 2 或按现有 exit 1 保留）。 |
| deviations | `execution/deviations.json` 记录编排偏差；`--check` 失败不得追加。 |
| 软点（evidence soft point） | 报告里由脚本必出的固定提示行，标注口径来源与不可审计之处。 |
| 幂等逐字节 | 同一输入连跑两次，输出文件字节完全相同（无时间戳、无随机序）。 |
| 未知键 / 类型错 | `--check` 的三类坏输入之二：骨架里出现单源常量之外的键；值类型不符（如 `hasNumbers` 给字符串）。 |
| 判别力 | 负例必须在缺陷存在时变红；负例若与正例共享同一放行路径，则视为无判别力。 |

---

## §2 夹具与命令基线

### 2.1 命令缩写与落点

| 缩写 | 展开 | 依据锚 |
|---|---|---|
| `EXEC` | `node scripts/rule-exec.mjs` | scripts/rule-exec.mjs:2260 `export function main(argv = process.argv.slice(2)) {` |
| `RUN` | `node scripts/rule-run.mjs` | scripts/rule-run.mjs:1119 `export function main(argv = process.argv.slice(2)) {` |
| `REPORT` | `node scripts/rule-report.mjs` | scripts/rule-report.test.mjs:785 `const runReport = (root, ...extra) =>` |
| `Q` | `node scripts/rule-questions.mjs` | scripts/rule-questions.mjs:330 `export function main(argv = process.argv.slice(2)) {` |
| `E(root)` | `<root>/tools/docgen/models/rules/jsons/demo/execution` | scripts/rule-exec.test.mjs:109 `const execDir = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')` |
| `U(root)` | `<root>/tools/docgen/models/rules/jsons/demo/understanding` | scripts/rule-run.test.mjs:33 `const understanding = join(dir, 'tools', 'docgen', 'models', 'rules', 'jsons', 'demo', 'understanding')` |
| `RPL(root)` | `E(root)/replays` | scripts/rule-exec.mjs:522 `export const replaysDir = (execDir) => join(execDir, 'replays')` |

四个 CLI 都支持 `--root`（Q scripts/rule-questions.mjs:285 `if (argv[i] === '--root') {`；RUN scripts/rule-run.mjs:883 `const rootOf = (flags) => (flags.root ? resolve(flags.root) : REPO)`；EXEC scripts/rule-exec.mjs:1141 `const execDirOf = (flags) => executionDir(flags.rule, flags.root ? resolve(flags.root) : REPO)`），因此全部用例都在 `mkdtempSync` 临时 root 内跑，不触碰真实仓库证据。

### 2.2 复用既有 helper（不新建生产代码）

| helper | 位置 | 用途 |
|---|---|---|
| `tempExec()` | scripts/rule-exec.test.mjs:107 | 造 `E(root)` + `tasks.json`（T01 项目题 / T03 压力题）+ `rules/demo.md` |
| `seedActive(execDir, key)` | scripts/rule-exec.test.mjs:130 | 写 `E(root)/eval-run.json` 活动轮指针 + 旧平铺打点 |
| `selfCheck()` / `replayItems()` / `answer()` | scripts/rule-exec.test.mjs:50 / :60 / :70 | 三类合规样本（答案 / 复述 items / 自证） |
| `seedRuns(execDir, answers)` | scripts/rule-exec.test.mjs:150 | 直接写 3 份 run（`exec-1..3`，sessionId 互异） |
| `seedReplays(execDir, runIds, itemsFor)` | scripts/rule-exec.test.mjs:154 | 每 run 写 R1/R2/R3 三份复述 |
| `tempActiveRuleRoot()` | scripts/rule-exec.test.mjs:141 | 真实 rule 任务定义 + 活动轮指针的临时 root |
| `tempUnderstanding(cases)` | scripts/rule-run.test.mjs:31 | 造 `U(root)` + `questions.json`（`C01`） |
| `fullFixture()` | scripts/rule-report.test.mjs:741 | 整仓最小子集（规则正文 + 证据 + 公共题库 + 报告模板 + 生成器指纹三文件） |
| `runReport(root, ...)` / `pointerOf(root)` / `stampOf(iso)` | scripts/rule-report.test.mjs:785 / :787 / :821 | 报告 CLI 调用与轮次目录定位 |
| `snapshotFiles(root)` | scripts/rule-report.test.mjs:858 | `runs/submissions/replays/manifest` 体积快照（零变化断言） |
| `readJsonAt(p)` | scripts/rule-report.test.mjs:786 | BOM 安全读 JSON |

回归资产连带改动（spec:270 已登记）：scripts/rule-report.test.mjs:813 `assert.deepEqual(Object.keys(run).sort(), ['model', 'rule', 'specVersion', 'startedAt', 'strictIndependence'])` 须同批改为「原五键 + `stabilityCompareFields` + `stabilityComparatorVersion`」；本文件在 TC-STAB-01 的覆盖列点名该文件与行号。

### 2.3 需新增的测试 helper（只加在测试文件内，不进生产脚本）

| 新 helper | 所属测试文件 | 职责 |
|---|---|---|
| `runCli(cli, args)` | 四个测试文件共用副本 | 统一 `spawnSync(process.execPath, [cli, ...args])`，回 `{ status, stdout, stderr }` |
| `digestTree(dir)` | rule-exec / rule-report 测试 | 递归 `sha256(相对路径 + 内容)` 列表，用于「零变化」与「逐字节相同」 |
| `headLines(file, n)` | rule-exec 测试 | 取前 n 行，供「任务段前 5 行」断言 |
| `readTaskBookLines(dir)` | rule-exec / 新增 `scripts/lib/handoff.test.mjs` | 返回任务书行数组（`## 禁读` 行定位） |
| `writeRunFixture(execDir, { runId, executorId, answer, ... })` | rule-exec 测试 | 直接写 `runs/<模型>/<runId>.json`（稳定性三份 run 用，绕开 CLI 计时门） |
| `writeAttempts(execDir, runId, replayerId, attempts)` | rule-exec 测试 | 写 `replays/<模型>/<runId>/<replayerId>/attempt-N.json` |

### 2.4 执行方式与用例分布

- 执行：`node --test scripts/rule-exec.test.mjs scripts/rule-run.test.mjs scripts/rule-report.test.mjs scripts/lib/handoff.test.mjs scripts/lib/stability.test.mjs`。
- 新增测试文件两个：`scripts/lib/handoff.test.mjs`（FR-01/FR-02 单源与预检）、`scripts/lib/stability.test.mjs`（FR-05 比较器）；其余用例追加进既有三个文件。
- 分布：TC-HAND 14 / TC-CHK 19 / TC-ANS 12 / TC-ATT 15 / TC-STAB 15，合计 **75**；正例 31、负例 28、边界 16。
- 全部结论由夹具合成，无真实模型调用；报告类用例复用 `fullFixture()`，执行度类复用 `tempExec()`，理解度类复用 `tempUnderstanding()`。

### 2.5 spec §3 依据锚抽查（18/18）

| 编号 | spec 摘句（行） | 本席核对锚（file:line + 原文子串） | 结论 |
|---|---|---|---|
| 依据 E-01 | §3 表 `执行度派发文本一份文件承担任务、格式、自检、指纹四件事`（行 56） | scripts/rule-exec.mjs:1211 `const lines = [`；:1214 `'## 任务',`；:1220 `'## 作答格式（必须严格遵守，一条不缺）',` | 吻合 |
| 依据 E-02 | `稳定性派发只输出文本，无骨架、无禁读`（行 57） | scripts/rule-exec.mjs:1252 `function runStabilityPrompt(flags) {`；:1273 `process.stdout.write(text)` | 吻合 |
| 依据 E-03 | `复述派发只输出文本，无骨架`（行 58） | scripts/rule-exec.mjs:1716 `function runReplayInput(flags) {`；:1761 `process.stdout.write(text)` | 吻合 |
| 依据 E-04 | `理解度题面写 question.md，输出要求是文末一段 JSON 说明`（行 59） | scripts/rule-questions.mjs:197 `para('只输出 JSON：`；:204 `export function renderPromptMd(` | 吻合（第 2 轮引文已换成可 grep 子串 `只输出 JSON：`） |
| 依据 E-05 | `复述是 write-once`（行 60） | scripts/rule-exec.mjs:857 `const file = join(targetDir,`；:858 `if (existsSync(file)) throw fail(2,` | 吻合 |
| 依据 E-06 | `复述读取只按 <runId>- 前缀找文件，无 attempt 概念`（行 61） | scripts/rule-exec.mjs:541 `.filter((e) => e.isFile() && e.name.endsWith('.json') && e.name.startsWith(`；:554 `const files = nested.length ? nested : flat` | 吻合 |
| 依据 E-07 | `复述被拒时不写盘`（行 62） | scripts/rule-exec.mjs:850 `const errors = validateReplay(replay)`；:851 `if (errors.length) throw fail(2,`；:1503 `throw fail(1,` | 吻合 |
| 依据 E-08 | `ab 只读目录顶层的 *.json`（行 63） | scripts/rule-exec.mjs:794 `const readDirReplays = (dir) =>`；:797 `.filter((n) => n.endsWith('.json'))` | 吻合 |
| 依据 E-09 | `稳定性 verdict 由外部数组给出`（行 64） | scripts/rule-exec.mjs:986 `if (!Array.isArray(stability) || stability.length !== 3)`；:1030 `const stabilityOk = distinctVariants && verdictsPass` | 吻合 |
| 依据 E-10 | `run.json 只写 rule / model / specVersion / startedAt / strictIndependence；--reopen 另写 reopenedFrom`（行 65） | scripts/rule-report.mjs:1205 `writeJsonFile(join(reportDir, 'run.json'), {`；:1260 同串；:1263 `reopenedFrom: ptr.reportDir,` | 吻合（G-06 已解决：spec 已写明 reopen 另写 `reopenedFrom`） |
| 依据 E-11 | `报告软点固定三条`（行 66） | scripts/rule-report.mjs:412 `const evidenceSoftPoints = [`；:415 `- 证据软点：复述派发口径` | 吻合（第 2 轮引文已换成可 grep 子串） |
| 依据 E-12 | `答案字段与可写要素键各有单源常量`（行 67） | scripts/wrap-answer.mjs:17 `export const ANSWER_FIELDS = [`；:20 `export const ELEMENT_KEYS = [`；:39 `export function formatSpecSha() {` | 吻合 |
| 依据 E-13 | `义务键与义务落点字段各有单源常量`（行 68） | scripts/rule-exec.mjs:30 `export const OBLIGATIONS = ['o1', 'o2', 'o3', 'o4', 'o5', 'o6']`；:31 `export const OBLIGATION_FIELDS = {` | 吻合 |
| 依据 E-14 | `要素文件是行式 key: value，JSON 不被接受`（行 69） | scripts/wrap-answer.mjs:50 `export function parseElements(text) {`；scripts/rule-exec.mjs:1303 `const shaMatches = [...text.matchAll(new RegExp(SHA_LINE_RE.source, 'gm'))]` | 吻合 |
| 依据 E-15 | `理解度批量 record 只从文件 defaults 取公共字段`（行 70） | scripts/rule-run.mjs:892 `function runRecordBatch(flags) {`；:895 `if (!doc || !Array.isArray(doc.runs) || doc.runs.length === 0)`；:899 `const badIndex = doc.runs.findIndex((item) => sessionIdError(item?.sessionId ?? defaults.sessionId))` | 吻合（G-03 已解决：FR-03 已补 `context` 与固定串） |
| 依据 E-16 | `技能正文只规定派发文本必须来自渲染件`（行 71） | skills/rule-eval/SKILL.md:79 含 `派发文本必须来自` | 吻合 |
| 依据 E-17 | `禁读只出现在执行度派发一处`（行 72） | Grep `禁读` → 唯一命中 scripts/rule-exec.mjs:1235 `'## 禁读',` | 吻合（Grep 工具，未跑 shell） |
| 依据 E-18 | `交接件与稳定性比较器均不存在`（行 73） | Glob `scripts/lib/*.mjs` 24 个文件，无 `handoff.mjs`、无 `stability.mjs` | 吻合 |

补充抽查（spec 正文内联锚）：FR-02 规则 3 → scripts/rule-exec.mjs:1109 `const booleanFlags = new Set(['no-write-runs', 'adopt-version', 'dry-run', 'yes'])`；FR-04 规则 3 → scripts/rule-exec.mjs:536 `export function readRunReplays(execDir, runId, dir = replaysDir(execDir)) {`；FR-05 规则 2 → scripts/rule-exec.mjs:2263 `if (!['tasks', 'record', ...`。

---

## §3 用例覆盖总表

类型只用「正例 / 负例 / 边界」。分布：正例 31、负例 28、边界 16，合计 75。

| 用例 ID | 覆盖对象 | 类型 | 一句话说明 |
|---|---|---|---|
| TC-HAND-01 | FR-01 入口 exec-prompt | 正例 | `exec-prompt --handoff` 产出 task.md 与 elements.json，stdout 行为不变 |
| TC-HAND-02 | FR-01 入口 stability-prompt | 正例 | `stability-prompt --handoff` 产出 task.md 与 elements.json |
| TC-HAND-03 | FR-01 入口 replay-input | 正例 | `replay-input --handoff` 产出 task.md、replay-items.json 与 input.md |
| TC-HAND-04 | FR-01 入口 rule-questions prompt | 正例 | 产出 task.md 与 answers.json，与 question.md 同目录 |
| TC-HAND-05 | FR-01 骨架键集合 / AC-02 | 正例 | 三类骨架键集合等于单源常量，值全 null（`_hint`/`formatSpecSha` 例外） |
| TC-HAND-06 | FR-01 缺省行为 | 正例 | 不给 `--handoff` 时不产出任何新文件、stdout 与现状一致 |
| TC-HAND-07 | FR-01 `--out` 与 `--handoff` 并存 | 边界 | 两处都写且文本内容一致 |
| TC-HAND-08 | FR-01 目录不可写 | 负例 | exit 2 且不写半份文件 |
| TC-HAND-09 | FR-01 任务原文为空 | 负例 | exit 2 且不产出任务书 |
| TC-HAND-10 | FR-01 understanding 缺 questions.json | 负例 | exit 2 且不产出骨架 |
| TC-HAND-11 | FR-01 任务段前 5 行 / AC-01 | 正例 | exec/stability/replay 三份前 5 行含任务原文；understanding 份含「回答」与题号 |
| TC-HAND-12 | FR-01 禁读行单源 / AC-09 | 正例 | 四类任务书该行逐字相同，集合大小 1 |
| TC-HAND-13 | FR-01 `--handoff` 指到已存在文件 | 边界 | exit 2，不覆盖该文件 |
| TC-HAND-14 | FR-01 模板单源 / AC-08 | 正例 | 排除 `*.test.mjs` 后，模板串只命中 `scripts/lib/handoff.mjs`，四入口均有 import/调用 |
| TC-CHK-01 | FR-02 elements 合规 | 正例 | 填好的 elements JSON 过 `--check`，exit 0 + `check ok：` |
| TC-CHK-02 | FR-02 null 残留 / AC-03 | 负例 | 未填骨架 exit 2 且零落账 |
| TC-CHK-03 | FR-02 未知键 / AC-03 | 负例 | 多一个键 exit 2 且零落账 |
| TC-CHK-04 | FR-02 类型错 / AC-03 | 负例 | `hasNumbers:"true"` exit 2 且零落账 |
| TC-CHK-05 | FR-02 JSON 不可解析 | 负例 | 截断 JSON exit 2 |
| TC-CHK-06 | FR-02 行式输入（规则 5） | 正例 | `key: value` + 指纹行合规 → exit 0 |
| TC-CHK-07 | FR-02 行式缺指纹行 | 负例 | 无 `format-spec-sha` 行 → exit 2 |
| TC-CHK-08 | FR-02 replay-items 合规 | 正例 | 填好的 replay-items 过 `--check` |
| TC-CHK-09 | FR-02 replay status 越界 | 负例 | `status` 不在 `SELF_STATUS` → exit 2 |
| TC-CHK-10 | FR-02 replay 键集合不等 | 负例 | 缺 `o6` / 多 `o7` → exit 2 |
| TC-CHK-11 | FR-02 understanding 合规 | 正例 | 填好的 answers.json 过 `--check` |
| TC-CHK-12 | FR-02 understanding 未填 / AC-03 | 负例 | `answer: []` 非「非空字符串数组」→ exit 2（G-02 已采纳） |
| TC-CHK-13 | FR-02 互斥（规则 2） | 负例 | `--check` + `--answer-file` → exit 2 |
| TC-CHK-14 | FR-02 互斥（规则 2） | 负例 | `--check` + `--semantic` → exit 2 |
| TC-CHK-15 | FR-02 互斥（规则 2） | 负例 | understanding `--check` + `--question` → exit 2 |
| TC-CHK-16 | FR-02 不要求开工 | 边界 | 无 `eval-run.json` 时 `--check` 仍可判定 |
| TC-CHK-17 | FR-02 零副作用 / AC-03 | 边界 | 三类失败前后三目录与 deviations sha 不变 |
| TC-CHK-18 | FR-02 非 check 路径不变（规则「本 FR 不改那条」） | 负例 | 非 `--check` 的要素层错误仍 exit 1 |
| TC-CHK-19 | FR-02 规则 1 表：replay 批次互斥（spec:140） | 负例 | `replay --items-file --check` 与批量 `--file` 同给 → exit 2 |
| TC-ANS-01 | FR-03 仅 runs + CLI 补 / AC-10 | 正例 | 只含 `{runs}` 的文件 + CLI 旗标能落 run |
| TC-ANS-02 | FR-03 文件优先（行 159） | 正例 | 文件 defaults 与 CLI 同字段时文件胜 |
| TC-ANS-03 | FR-03 item > defaults | 正例 | item 级字段覆盖 defaults |
| TC-ANS-04 | FR-03 缺 model | 负例 | 无 defaults、无 CLI → exit 2 |
| TC-ANS-05 | FR-03 缺 sessionId | 负例 | exit 2 且零新增 |
| TC-ANS-06 | FR-03 缺 prompt | 负例 | → exit 2 |
| TC-ANS-07 | FR-03 缺 attemptKind | 负例 | → exit 2 |
| TC-ANS-08 | FR-03 单条失败语义 | 边界 | 一条坏、余条落账，整体 exit 1 |
| TC-ANS-09 | FR-03 多题顺序 | 边界 | 按 `runs[]` 顺序逐条落 run |
| TC-ANS-10 | FR-03 结构坏 | 负例 | 缺 `runs` / 空数组 → exit 2 |
| TC-ANS-11 | FR-03 confidence 可选 | 边界 | 不给 confidence 不报错 |
| TC-ANS-12 | FR-03 观测计数 | 边界 | 落账后 `status` 的 attempts 计数正确 |
| TC-ATT-01 | FR-04 首次通过 | 正例 | 首次提交 → `attempt-1.json`（accepted） |
| TC-ATT-02 | FR-04 accepted 后再过 | 正例 | 旧 `attempt-1` 保留，新增 accepted `attempt-2` |
| TC-ATT-03 | FR-04 accepted 后被拒 / AC-04 | 负例 | 批量提交被拒 → rejected `attempt-2` + reasons + exit 1 |
| TC-ATT-04 | FR-04 首提被拒 | 正例 | 首次即 rejected，仍落 `attempt-1` 且不再报「复述已存在」 |
| TC-ATT-05 | FR-04 读侧取最新 / AC-04 | 正例 | `readRunReplays` 只返回最大 N 一条，带 attempt/outcome |
| TC-ATT-06 | FR-04 旧平铺兼容 / AC-05 | 正例 | 旧平铺读作 attempt 1、accepted |
| TC-ATT-07 | FR-04 新旧同 replayer / AC-05 | 边界 | 新目录存在时只读新目录最新一条 |
| TC-ATT-08 | FR-04 新旧不同 replayer | 边界 | 目录级不双读：新目录存在时平铺 R2 不出现（G-04 已裁决） |
| TC-ATT-09 | FR-04 ab 新布局 / AC-11 | 正例 | `ab` 递归读到最新 attempt，`pairs > 0` |
| TC-ATT-10 | FR-04 ab 配对键 / AC-11 | 边界 | 按 `(runId,replayerId)` 取最新配对；对不齐 → `ab 配对缺失：<key>` exit 2（G-05 已采纳） |
| TC-ATT-11 | FR-04 judge 采信 / AC-12 | 正例 | 最新为 rejected → run 判失败且 reason 含 `replay rejected` |
| TC-ATT-12 | FR-04 不再报错 / AC-12 | 负例 | judge stderr 不含「复述已存在」 |
| TC-ATT-13 | FR-04 `replayAttempts` 计数 | 正例 | `manifest.tasks.<tid>.models.<model>.replayAttempts` 含 rejected |
| TC-ATT-14 | FR-04 attempt 目录创建失败 | 边界 | exit 2 且无半份记录 |
| TC-ATT-15 | FR-04 不迁移历史 | 边界 | 旧平铺文件不删、不改名 |
| TC-STAB-01 | FR-05 `--init` 预注册 / AC-06（含同批改 scripts/rule-report.test.mjs:813） | 正例 | `run.json` 含两字段且字段清单正确 |
| TC-STAB-02 | FR-05 `--reopen` 预注册 / AC-06 | 正例 | `--reopen` 同样写两字段 |
| TC-STAB-03 | FR-05 报告软点第 4 行 / AC-06 | 正例 | 报告第 4 条软点逐字含同一份清单与 version |
| TC-STAB-04 | FR-05 只差命令写法 / AC-07 | 正例 | `numbersCommand` 不同 → 三份全 `pass` |
| TC-STAB-05 | FR-05 只差材料字段 / AC-07 | 负例 | `claimValue` 不同 → 对应份 `fail` 且 `diffs[0].field` |
| TC-STAB-06 | FR-05 幂等 / AC-07 | 正例 | 同输入两次 `--json` 输出逐字节相同 |
| TC-STAB-07 | FR-05 `--runs` 参数门 | 负例 | 少于 3 或重复 → exit 2 |
| TC-STAB-08 | FR-05 run 不存在 | 负例 | → exit 2 |
| TC-STAB-09 | FR-05 绑定校验 | 负例 | 不同 task / 不同 specVersion → exit 2 |
| TC-STAB-10 | FR-05 独立性 | 负例 | `executorId` 不互异 → exit 2 |
| TC-STAB-11 | FR-05 legacy 轮 / AC-06 | 边界 | 缺字段 → 报告写 `stability-fields: legacy`，不回写 |
| TC-STAB-12 | FR-05 换 rule/task | 边界 | 另一 rule 夹具不改代码即成立 |
| TC-STAB-13 | FR-05 缺字段比较 | 边界 | 两侧都缺 → 相等；单侧缺 → diff |
| TC-STAB-14 | FR-05 输出契约 | 正例 | 输出三键齐，可直接作 `judge --stability-file` |
| TC-STAB-15 | FR-05 v1 恒 pass | 正例 | `v1` 恒为 `pass`、diffs 空 |

### §3.1 AC 覆盖账

| AC | 对应用例 | 是否有缺口 |
|---|---|---|
| 验收 AC-01（spec:241 四入口产出 + 前 5 行） | TC-HAND-01/02/03/04/11 | 无 |
| 验收 AC-02（spec:242 键集合与 null/空数组，含 `_hint`/`formatSpecSha` 例外） | TC-HAND-05、TC-CHK-01/02/12 | 无（G-01 已解决：AC 已加例外句） |
| 验收 AC-03（spec:243 三类输入 exit 2 + 零变化） | TC-CHK-02/03/04/17 | 无 |
| 验收 AC-04（spec:244 attempt 并存与读最新） | TC-ATT-01/02/03/05 | 无 |
| 验收 AC-05（spec:245 旧平铺兼容 + 目录级不双读） | TC-ATT-06/07/08 | 无（G-04 已裁决：目录级，AC 与 FR-04:4 已改） |
| 验收 AC-06（spec:246 两字段与软点第 4 行） | TC-STAB-01/02/03/11 | 无（G-07 连带改动已在 §2.2 与 TC-STAB-01 点名 scripts/rule-report.test.mjs:813） |
| 验收 AC-07（spec:247 三份比对 + 幂等 + 退出码） | TC-STAB-04/05/06 | 无 |
| 验收 AC-08（spec:248 模板单源，glob 排除测试文件） | TC-HAND-14 | 无（T-1 已修：判据改为排除 `*.test.mjs` 后计数） |
| 验收 AC-09（spec:249 禁读行逐字相同） | TC-HAND-12 | 无（G-10 已裁决：只比四份 `task.md` 的禁读行，`prompt --check` 不参与） |
| 验收 AC-10（spec:250 仅 runs + CLI 补含 `--context` + 固定串） | TC-ANS-01/04/05/06/07 | 无（G-03 已解决：FR-03/AC-10 已补 `context`） |
| 验收 AC-11（spec:251 ab 读到最新 attempt） | TC-ATT-09/10 | 无（G-05 已解决：配对键已定义） |
| 验收 AC-12（spec:252 judge 遇 rejected 记失败） | TC-ATT-11/12 | 无 |

说明：TC-CHK-19 不对应任何 AC，对应 FR-02 规则 1 映射表（spec:140「`--check` 与批量 `--file` 互斥」），已在 §6 登记。

---

## §4 输入空间核对

| 输入域 | spec 原文摘句（行） | 对应用例 | 说明 |
|---|---|---|---|
| 四派发入口各一次调用 + `--handoff <dir>` | spec:79 「**输入**：四个派发入口各一次调用，带 `--handoff <dir>`。」 | TC-HAND-01/02/03/04 | 每入口一条正例，落点按 spec:116-119 |
| `--handoff` 可选性 | spec:112 「四入口接线（`--handoff` 可选；不给时行为与现状完全一致）」 | TC-HAND-06 | 缺省零新文件 |
| `--out` 仍写原文本 | spec:117 「`--out` 仍写原文本」 | TC-HAND-07 | 两处内容一致 |
| 骨架键集合来源与例外 | spec:104 「值全为 `null`，`_hint` 与 `formatSpecSha` 除外」＋spec:108-110 表 | TC-HAND-05 | 三 kind 各自断言；`answers.runs[]` 键只有 `question`/`answer` |
| 任务书前 5 行含任务原文 | spec:90 「任务书模板（四类共用，任务段必须在前 5 行内）」 | TC-HAND-11 | `headLines(task.md, 5)` 含 `task.task` |
| understanding 题号来源 | spec:110 「题号只从 `questions.json` 的 `cases[].id` 取，不写 answer/assertion」 | TC-HAND-05、TC-HAND-10 | 键集合 = case id 集合 |
| `--check` 三入口与文件参数 | spec:130 「`record --elements <file> --check`、`replay --items-file <file> --check`、`rule-run record --file <answers.json> --check`」 | TC-CHK-01/08/11 | 三入口各一条正例 |
| kind 映射表（规则 1） | spec:135-141 「三个入口共用 `handoff.checkSkeleton` 的同一套判定；入口只负责取文件与 kind，映射固定」 | TC-CHK-01/08/11/16/19 | 映射表逐行 |
| `record --elements --check` 在开工守卫之前返回 | spec:139 「`--check` 必须在开工守卫（`assertActiveRunWithDeviation`）之前返回」 | TC-CHK-16 | 无 `eval-run.json` 仍 exit 0 |
| `replay --check` 与批量 `--file` 互斥 | spec:140 「`--check` 与批量 `--file` 互斥 → exit 2」 | TC-CHK-19 | 新增负例 |
| understanding `--check` 与 `--question` 互斥 | spec:141 「`--check` 与 `--question` 互斥 → exit 2」 | TC-CHK-15 | 负例 |
| `--check` 与 `--answer`/`--answer-file`/`--items`/`--semantic` 互斥 | spec:143 「`--check` 与 `--answer` / `--answer-file` / `--items` / `--semantic` 互斥 → exit 2」 | TC-CHK-13/14 | 负例 |
| `--check` 布尔旗标集 | spec:144 「`--check` 加入 `rule-exec` 的布尔旗标集（[rule-exec.mjs:1109] `new Set(['no-write-runs', 'adopt-version', 'dry-run', 'yes'])`）」 | TC-CHK-13/14/15/16 | 互斥与开工前置 |
| elements 两种输入形态 + `_hint` 行式不要求 | spec:146 「首非空字符为 `{` 走 JSON，否则走 `parseElements`…`_hint` 只在 JSON 形态出现，行式形态不要求、也不得报未知键」 | TC-CHK-06/07 | 行式分支 |
| 理解度批量输入（含 `--context`） | spec:156 「`rule-run record --file <answers.json> --model M --session-id S --prompt P --context C --attempt-kind normal`」 | TC-ANS-01/02/03 | CLI 补缺与优先级 |
| `context` 不入骨架 | spec:161 「`context` 属编排字段，不入骨架」 | TC-HAND-05、TC-ANS-01 | 骨架键不含 context |
| 缺必需字段固定串 | spec:163 「缺必需字段（model / sessionId / prompt / context / attemptKind）→ exit 2，固定串 `缺 <field>（可在 defaults 或命令行旗标提供）`」 | TC-ANS-04/06/07 | 精确匹配 |
| 复述单条与批量 | spec:170 「`rule-exec replay`（单条与 `--file` 批量）每次提交」 | TC-ATT-01/02（单条）、TC-ATT-03（批量） | 两形态各覆盖 |
| 稳定性输入与 `--runs` | spec:200、spec:209 「`rule-exec stability-verdict --rule <id> --task <tid> --runs <r1,r2,r3> [--json]`」 | TC-STAB-04/07/08/09/10 | 参数与绑定校验 |
| 报告写入点 | spec:215 「`--init` / `--reopen` 写 `run.json.stabilityCompareFields` 与 `run.json.stabilityComparatorVersion`（E-10 两处写入点）」 | TC-STAB-01/02 | 两个写入点各一条 |
| legacy 输入 | spec:217 「legacy 轮 `run.json` 缺该字段 → 报告写 `stability-fields: legacy`」 | TC-STAB-11 | 边界 |

---

## §5 状态与转移核对

| 对象 | spec 原文摘句（行） | 对应用例 | 判据 |
|---|---|---|---|
| 空骨架 | spec:229 「未产出 → 已产出（全 null）→ 已填 → 已预检」 | TC-HAND-01/05、TC-CHK-01/02 | 状态由文件存在性与 `--check` 退出码观察 |
| 复述 attempt（四态） | spec:187-190 「无 attempt / 首次提交通过 → accepted / attempt-1」「已有 accepted-1 / 再提交被拒 → accepted-1 保留、rejected-2」 | TC-ATT-01/04（首提两态）、TC-ATT-03（再拒）、TC-ATT-02（再过） | 目录列名 + 记录 `outcome` 字段 |
| 复述读取视图 | spec:231 「无 / 最新一条 … 读侧按最大 N 取一条」 | TC-ATT-05/06/07/08 | `readRunReplays` 返回数组长度与 `attempt` 值 |
| 稳定性口径 | spec:232 「未登记 → 已预注册 → 报告引用 … `run.json` + 报告软点」 | TC-STAB-01/02/03/11 | `run.json` 字段 + 报告固定行 |
| 派发文本 | spec:233 「渲染件（文本）/ 交接件（文件） … `<handoff>/task.md`」 | TC-HAND-06/07 | 不给 handoff 无文件；给了两处并存 |
| 一次通过自然失效 | spec:194 「「一次通过」由「最新一条是否 accepted-1」自然失效」 | TC-ATT-02/13 | `submissionCount` / `replayAttempts` > 1 |

---

## §6 失败面核对

| FR | spec 失败面原文摘句（行） | 对应用例 |
|---|---|---|
| 功能 FR-01 | spec:123 「`--handoff` 目录不可写 → exit 2，不写半份文件（先全量渲染到内存，再逐个写）」 | TC-HAND-08 |
| 功能 FR-01 | spec:124 「题型缺题目原文（`task.task` 为空）→ exit 2，不产出任务书」 | TC-HAND-09 |
| 功能 FR-01 | spec:125 「`understanding` 缺 `questions.json` → exit 2；骨架只含题号，不含答案键」 | TC-HAND-10 |
| 功能 FR-01 | spec:126 「禁读行只防漂移，不宣称防偷看」 | TC-HAND-12（只断言单源与逐字一致，不测防偷看） |
| 功能 FR-02 | spec:139 「`--check` 必须在开工守卫（`assertActiveRunWithDeviation`）之前返回」 | TC-CHK-16 |
| 功能 FR-02 | spec:140 「`--check` 与批量 `--file` 互斥 → exit 2」 | TC-CHK-19 |
| 功能 FR-02 | spec:141 「`--check` 与 `--question` 互斥 → exit 2」 | TC-CHK-15 |
| 功能 FR-02 | spec:150 「失败一律 exit 2，**不写** `submissions/` / `runs/` / `replays/`，**不追加** deviations，不计 attempt」 | TC-CHK-02/03/04/17 |
| 功能 FR-02 | spec:151 「非 `--check` 路径上的要素层错误仍按现状 exit 1（包壳/要素层拒收），本 FR 不改那条」 | TC-CHK-18 |
| 功能 FR-02 | spec:152 「`--check` 不要求 run 已开工、不校验答案事实为真；它只判形态」 | TC-CHK-16 |
| 功能 FR-03 | spec:163 「缺必需字段（model / sessionId / prompt / context / attemptKind）→ exit 2，固定串 `缺 <field>（可在 defaults 或命令行旗标提供）`」 | TC-ANS-04/06/07 |
| 功能 FR-03 | spec:164 「`sessionId` 缺失仍属整批前置缺失（exit 2、零新增）」 | TC-ANS-05 |
| 功能 FR-03 | spec:166 「CLI 与 file.defaults 同时给同一字段 → CLI 只补缺，不覆盖文件显式值」 | TC-ANS-02 |
| 功能 FR-04 | spec:194 「同一 `(run, replayer)` 重派后旧记录仍在」 | TC-ATT-02/03 |
| 功能 FR-04 | spec:195 「attempt 目录创建失败 → exit 2，不写半份记录」 | TC-ATT-14 |
| 功能 FR-04 | spec:196 「历史平铺文件不被删除、不改名；不做迁移」 | TC-ATT-15 |
| 功能 FR-05 | spec:221 「`--runs` 少于 3 或重复 → exit 2；run 不存在 → exit 2」 | TC-STAB-07/08 |
| 功能 FR-05 | spec:222 「同一输入连跑两次，`--json` 输出逐字节相同（无时间戳字段）」 | TC-STAB-06 |
| 功能 FR-05 | spec:223 「换任意一条 rule、任意 task，只要字段存在，命令不改代码即成立；字段缺失视为 `undefined` 并参与比较」 | TC-STAB-12/13 |

---

## §7 逐条用例

> 所有前置默认：临时 root 由 `tempExec()` / `tempUnderstanding()` / `fullFixture()` 生成；命令均带 `--root <tmp>`；不调用真实模型。`E/U/RPL` 见 §2.1。

### 7.1 确定性基线（供 §9 第 5 行）

- 一切「逐字节相同」断言都用 `digestTree()` 或 `sha256(文件内容)`，不用 mtime。
- 本组用例：TC-STAB-06（`--json` 幂等）、TC-CHK-17（零副作用）、TC-ATT-05（读侧确定取最大 N）、TC-ATT-13（计数确定）。
- 依据锚：spec:222 「`--json` 输出逐字节相同（无时间戳字段）」；spec:243 「`submissions/`、`runs/`、`replays/` 文件数不变、`deviations.json` 不变」。

### 7.2 判别力说明（供 §9 第 7 行）

- 每条负例都指向一个「若实现漏做就会放行」的具体分支：TC-CHK-02 指 null 判定缺失、TC-CHK-03 指键集合比对缺失、TC-CHK-04 指类型判定缺失、TC-ATT-03 指「rejected 不写盘」的旧行为、TC-ATT-11 指 judge 仍按旧平铺读、TC-STAB-05 指比较器把非材料字段也算进 diff。
- 负例与正例不共享放行断言：正例断言「存在/等于」，负例断言「exit 码 + 零变化 + 特定子串」。

### 7.3 盲点雷达（本轮不覆盖，登记为风险）

| 盲点 | 为什么不覆盖 | 依据锚 |
|---|---|---|
| 答案隔离 / 子代理主动读 `jsons/` | spec 明确非目标，不新增沙箱与越界计数 | spec:44 「不做答案隔离」 |
| 真实模型下的任务书遵循度 | 本轮不调真实模型，全部夹具合成 | 本轮任务约束；spec:283 「本 spec 只做设计轮，不写业务代码」 |
| 「一会话多题」的会话粒度 | spec 明确不改 | spec:45 「不改「一会话多题」的会话粒度」 |
| token 阈值与积分口径 | spec 只记录新增体量，不折算分数 | spec:48 「不改 token 阈值与积分口径」 |
| 已提交写与写后还原的检测 | 本席无命令权限，看不到 tracked 工作区 | 本席「检测限度」 |

### 7.4 用例表

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-HAND-01 | 正例 | FR-01 exec-prompt / AC-01 | `tempExec()` + `seedActive()`；`tasks.json` 有 T01 | `EXEC exec-prompt --rule demo --task T01 --executor e1 --model m --handoff <h> --root <tmp>` | exit 0；`<h>/task.md`、`<h>/elements.json` 存在；stdout 仍为派发原文 | exit=0；文件名正则 `^(task\.md\|elements\.json)$` 各 1；`stdout` 含 `## 作答格式` |
| TC-HAND-02 | 正例 | FR-01 stability-prompt / AC-01 | 同上 | `EXEC stability-prompt --rule demo --task T01 --variant v1 --model m --handoff <h> --root <tmp>` | exit 0；`task.md` + `elements.json` | exit=0；两文件存在；stdout 含 `# 稳定性派发：task=T01` |
| TC-HAND-03 | 正例 | FR-01 replay-input / AC-01 | `tempExec()` + `seedRuns()`；`rules/demo.md` 存在 | `EXEC replay-input --rule demo --run T01-… --model m --handoff <h> --root <tmp>` | exit 0；`task.md`、`replay-items.json`、`input.md` 三件 | exit=0；文件名三件各 1；`input.md` 内容 = stdout 逐字节（sha256 相等） |
| TC-HAND-04 | 正例 | FR-01 rule-questions prompt / AC-01 | `tempUnderstanding()` + `E(root)/eval-run.json` 活动轮；`questions.json` 有 C01 | `Q prompt --rule demo --handoff <h> --root <tmp>` | exit 0；`task.md` 与 `answers.json` 与 `question.md` 同目录 | exit=0；三文件同目录（`dirname` 相等）；`answers.json.runs[0].question === 'C01'` |
| TC-HAND-05 | 正例 | FR-01 骨架键集合 / AC-02 | 同 HAND-01/03/04 三个 handoff 产物 | 读三个骨架，与单源常量比对 | 键集合全等；除 `_hint`/`formatSpecSha` 外值全 null；`answers.runs[]` 只有 `question`/`answer` | `JSON.stringify(Object.keys(elements).sort())` == `['_hint','anchor','anchorQuote','applicability','authorization','claimSubject','claimValue','commandOutputFirstLine','hasNumbers','lookupHit','missReport','numbersCommand','target','formatSpecSha'].sort()`；`replay-items` 键 == `['o1'..'o6']`；`answers` 题号集合 == case id 集合；`Object.keys(answers.runs[0]).sort()` == `['answer','question']`（无 `context`） |
| TC-HAND-06 | 正例 | FR-01 缺省行为（回归） | `tempExec()` + `seedActive()` | 同一命令去掉 `--handoff` 跑两次 | 无任何新文件；stdout 与改造前快照逐字节相同 | exit=0；`digestTree(execDir)` 前后相等；`stdout` sha256 == 基线 |
| TC-HAND-07 | 边界 | FR-01 `--out` + `--handoff` | `tempExec()` + `seedActive()` | `EXEC exec-prompt … --out <f> --handoff <h>` | `<f>` 与 stdout 一致；`<h>/task.md` 存在；两者不互相覆盖 | exit=0；`sha256(<f>) == sha256(<h>/task.md)` |
| TC-HAND-08 | 负例 | FR-01 目录不可写 | `tempExec()` + `seedActive()`；把 `<h>` 建成只读文件或写入非法名 | `EXEC exec-prompt … --handoff <h>` | exit 2；`<h>` 内无任何文件 | exit=2；`readdirSync` 为空或抛错；`stderr` 匹配 `/handoff/` |
| TC-HAND-09 | 负例 | FR-01 task 为空 | `tasks.json` 的 T01 `task: ""` | `EXEC exec-prompt --rule demo --task T01 … --handoff <h>` | exit 2；无 `task.md` | exit=2；`existsSync(<h>/task.md) === false` |
| TC-HAND-10 | 负例 | FR-01 缺 questions.json | `tempUnderstanding()` 后删 `questions.json` | `Q prompt --rule demo --handoff <h> --root <tmp>` | exit 2；无 `answers.json` | exit=2；`existsSync(<h>/answers.json) === false`；stderr 匹配 `/questions\.json/` |
| TC-HAND-11 | 正例 | FR-01 前 5 行 / AC-01 | `tasks.json` T01 `answerRequirements: ['r1','r2','r3']` | 跑四入口，取各自 `task.md` 前 5 行 | exec/stability/replay 三份含 `tasks.tasks[0].task`；understanding 份含「回答」与题号（或 `answers.json`），不要求含 exec 任务原文 | 三份 `headLines(task.md,5).join('\n').includes(tasks.tasks[0].task) === true`；understanding 份 `head.includes('回答') === true && (head.includes('C01') || head.includes('answers.json')) === true` |
| TC-HAND-12 | 正例 | FR-01 禁读行 / AC-09 | 四份 handoff 产物 | 取每份 `## 禁读` 后的第一条非空行，做集合 | 集合大小 1；`replay`/`stability` 任务书也有该行 | `new Set(lines).size === 1`；四份 `lines.length === 4`；该行 === `BAN_READ_LINE` 常量（import 比对） |
| TC-HAND-13 | 边界 | FR-01 handoff 指向文件 | 先 `writeFileSync(<h>, 'x')` | 跑 `exec-prompt --handoff <h>` | exit 2；该文件内容不变 | exit=2；`readFileSync(<h>) === 'x'` |
| TC-HAND-14 | 正例 | FR-01 模板单源 / AC-08 | 改造后源码 | Grep `## 你要写`、`## 完成后`、`只回一行：done `、`## 禁读` 于 `scripts/**/*.mjs` 且 **glob 排除 `*.test.mjs`**；Grep `handoff` 于四入口 | 模板串只命中 `scripts/lib/handoff.mjs`；四入口各有 `from './lib/handoff.mjs'` 或调用 | Grep 计数（排除测试文件后）：四串各 1（均在 `scripts/lib/handoff.mjs`）；四入口 import 命中 4；`scripts/lib/handoff.mjs` 存在 |
| TC-CHK-01 | 正例 | FR-02 elements 合规 | `tempExec()` + 填好的 elements JSON（`formatSpecSha` + 全字段非 null） | `EXEC record --rule demo --task T01 --executor e1 --model m --session-id S1 --elements <f> --check --root <tmp>` | exit 0；stdout `check ok：<f>`；无落账 | exit=0；stdout 匹配 `/^check ok：/`；`digestTree(E(root))` 前后相等 |
| TC-CHK-02 | 负例 | FR-02 null 残留 / AC-03 | 直接使用 `--handoff` 产出的未填 elements.json | 同上换 `<f>` 为骨架 | exit 2；零落账 | exit=2；`submissions/`、`runs/`、`replays/` 文件数前后相等；`deviations.json` 缺失或 sha 不变 |
| TC-CHK-03 | 负例 | FR-02 未知键 / AC-03 | 填好骨架后加 `"extraKey": 1` | 跑 `--check` | exit 2；零落账 | exit=2；stderr 匹配 `/未知\|extraKey/`；三目录计数不变 |
| TC-CHK-04 | 负例 | FR-02 类型错 / AC-03 | `hasNumbers` 写成 `"true"` | 跑 `--check` | exit 2；零落账 | exit=2；stderr 匹配 `/类型\|hasNumbers/`；三目录计数不变 |
| TC-CHK-05 | 负例 | FR-02 JSON 不可解析 | 把 elements.json 截断成 `{` | 跑 `--check` | exit 2 | exit=2；stderr 匹配 `/JSON/` |
| TC-CHK-06 | 正例 | FR-02 行式输入 | 写 `hasNumbers: false` 等行 + `format-spec-sha: <当前值>` | 跑 `--check` | exit 0 + `check ok` | exit=0；stdout 匹配 `/^check ok：/` |
| TC-CHK-07 | 负例 | FR-02 行式缺指纹 | 同上但删指纹行 | 跑 `--check` | exit 2 | exit=2；stderr 匹配 `/format-spec-sha/` |
| TC-CHK-08 | 正例 | FR-02 replay-items 合规 | `tempExec()` + `seedRuns()`；写填好的 `replay-items.json`（o1..o6 合法） | `EXEC replay --rule demo --task T01 --run <rid> --replayer R1 --session-id S1 --items-file <f> --check --root <tmp>` | exit 0 | exit=0；stdout 匹配 `/^check ok：/`；`RPL(root)` 无新文件 |
| TC-CHK-09 | 负例 | FR-02 replay status 越界 | `o1.status: "done"` | 跑 `--check` | exit 2 | exit=2；stderr 匹配 `/status/` |
| TC-CHK-10 | 负例 | FR-02 replay 键集合 | 删 `o6`；另一轮加 `o7` | 跑 `--check` 两次 | 两次 exit 2 | exit=2 各一次；stderr 匹配 `/o6/o7/` |
| TC-CHK-11 | 正例 | FR-02 understanding 合规 | `tempUnderstanding()`；写 `{runs:[{question:'C01',answer:['C','E']}]}` | `RUN record --rule demo --file <f> --check --root <tmp>` | exit 0 | exit=0；stdout 匹配 `/^check ok：/`；`U(root)/runs` 无新文件 |
| TC-CHK-12 | 负例 | FR-02 understanding 未填 / AC-03 | 使用 handoff 产出的 `answers.json`（`answer: []`） | 跑 `--check` | exit 2；零落账 | exit=2；stderr 匹配 `/answer/`（FR-02 规则 4 要求非空字符串数组，spec:145）；三目录计数不变 |
| TC-CHK-13 | 负例 | FR-02 互斥 | 填好的 elements + 另给 `--answer-file` | 跑 `record … --check --answer-file <f>` | exit 2 | exit=2；stderr 匹配 `/互斥/` |
| TC-CHK-14 | 负例 | FR-02 互斥 | 同时给 `--check` 与 `--semantic o2:satisfied:applicability` | `EXEC replay … --check --semantic …` | exit 2 | exit=2；stderr 匹配 `/互斥/` |
| TC-CHK-15 | 负例 | FR-02 互斥 | `RUN record --file <f> --check --question C01` | 跑 | exit 2 | exit=2；stderr 匹配 `/互斥/` |
| TC-CHK-16 | 边界 | FR-02 不要求开工 | 依据 spec:139「`--check` 必须在开工守卫（`assertActiveRunWithDeviation`）之前返回」；`tempExec()` 但**删掉** `eval-run.json`；elements 已填好 | 跑 `--check` | exit 0（只判形态） | exit=0；stderr 不含 `本轮未开工` |
| TC-CHK-17 | 边界 | FR-02 零副作用 / AC-03 | `tempExec()` + `seedRuns()` + `seedReplays()` | 依次跑 null/未知键/类型错三次 `--check` | 三次全 exit 2；证据零变化 | 三次 exit=2；`digestTree([submissions,runs,replays])` 前后相等；`deviations.json` sha 不变 |
| TC-CHK-18 | 负例 | FR-02 非 check 路径不变 | elements 行式缺必填 `target`，**不带** `--check` | `EXEC record … --elements <f> --answer-file?`（不带 check） | exit 1（要素层拒收），不写 submissions | exit=1；stderr 匹配 `/缺必填要素：target/`；`submissions/` 无新文件 |
| TC-CHK-19 | 负例 | FR-02 规则 1 表：replay 批次互斥（spec:140） | `tempExec()` + `seedRuns()`；准备填好的 `replay-items.json` 与一个批量 `--file` 文件 | `EXEC replay --rule demo --task T01 --run <rid> --replayer R1 --session-id S1 --items-file <f> --check --file <batch> --root <tmp>` | exit 2；零落账 | exit=2；stderr 匹配 `/互斥/`；`RPL(root)` 文件数前后相等 |
| TC-ANS-01 | 正例 | FR-03 仅 runs / AC-10 | `tempUnderstanding()` + 活动轮指针；`answers.json` 只有 `{runs:[{question:'C01',answer:['C','E']}]}` | `RUN record --rule demo --file <f> --model m --session-id S1 --prompt p1 --context c1 --attempt-kind normal --root <tmp>` | exit 0；落一份 run | exit=0；`U(root)/runs` 下新增 1 个 `.json`；`run.questionId === 'C01'` |
| TC-ANS-02 | 正例 | FR-03 文件优先 | 文件 `defaults: {model:'file-m'}`；CLI 同时给 `--model cli-m` | 跑批量 | 落 run 的 `modelId === 'file-m'` | exit=0；`run.modelId === 'file-m'` |
| TC-ANS-03 | 正例 | FR-03 item 优先 | `defaults.prompt:'p1'`；item `prompt:'p2'` | 跑批量 | 该条 `promptVersion === 'p2'` | exit=0；`run.promptVersion === 'p2'` |
| TC-ANS-04 | 负例 | FR-03 缺 model / AC-10（spec:163） | 文件无 defaults，CLI 不给 `--model` | 跑批量 | exit 2；零新增 | exit=2；stderr 匹配 `/缺 model（可在 defaults 或命令行旗标提供）/`；`runs` 计数不变 |
| TC-ANS-05 | 负例 | FR-03 缺 sessionId | 文件与 CLI 都不给 sessionId | 跑批量 | exit 2；零新增 | exit=2；stderr 匹配 `/sessionId/` |
| TC-ANS-06 | 负例 | FR-03 缺 prompt（spec:163） | 不给 `--prompt`、无 defaults | 跑批量 | exit 2 | exit=2；stderr 匹配 `/缺 prompt（可在 defaults 或命令行旗标提供）/` |
| TC-ANS-07 | 负例 | FR-03 缺 attemptKind（spec:163） | 不给 `--attempt-kind`、无 defaults | 跑批量 | exit 2 | exit=2；stderr 匹配 `/缺 attemptKind（可在 defaults 或命令行旗标提供）/` |
| TC-ANS-08 | 边界 | FR-03 单条失败 | 两条：一条 `answer` 非法（如字符串）、一条合法 | 跑批量 | 合法条落账；非法条记失败；整体 exit 1 | exit=1；`runs` 新增 1；stdout 匹配 `/失败：1\/2/` |
| TC-ANS-09 | 边界 | FR-03 多题顺序 | 三条不同 question，合法 | 跑批量 | 按序落 3 份 | exit=0；落盘 run 的 `questionId` 数组 == 输入顺序 |
| TC-ANS-10 | 负例 | FR-03 结构坏 | 文件为 `{}` 与 `{runs:[]}` | 跑批量两次 | 两次 exit 2 | exit=2；stderr 匹配 `/runs/` |
| TC-ANS-11 | 边界 | FR-03 confidence 可选 | 合法条不带 confidence | 跑批量 | 落账且 confidence 缺省不报错 | exit=0；`run.confidence` 为 `undefined` 或缺省值 |
| TC-ANS-12 | 边界 | FR-03 观测计数 | 同一题同一模型落 2 份（不同 session） | `RUN status --rule demo --root <tmp>` | attempts 显示 2 | exit=0；stdout 行匹配 `/\tattempts=2\t/` |
| TC-ATT-01 | 正例 | FR-04 首次通过 | `tempExec()` + `seedRuns()`（1 份） | `EXEC replay --rule demo --task T01 --run <rid> --replayer R1 --session-id S1 --semantic o2:satisfied:applicability --semantic o3:satisfied:target --root <tmp>` | exit 0；写 `attempt-1.json` | exit=0；路径正则 `replays/[^/]+/<rid>/R1/attempt-1\.json`；`outcome==='accepted'` |
| TC-ATT-02 | 正例 | FR-04 accepted 后再过 | 已有 `attempt-1` accepted | 同 run/replayer，换 sessionId 再提交一次 | 旧文件保留，新增 `attempt-2` accepted | exit=0；两文件都存在；`attempt-2.outcome==='accepted'` |
| TC-ATT-03 | 负例 | FR-04 被拒留痕 / AC-04 | 已有 `attempt-1` accepted；批量文件给一条**与脚本判定不一致**的 items（如 o1 status 错） | `EXEC replay --rule demo --file <batch> --root <tmp>` | exit 1；新增 `attempt-2.json` 且 `outcome==='rejected'`、`reasons` 非空；`attempt-1` 未变 | exit=1；`attempt-2.outcome==='rejected'`；`Array.isArray(attempt-2.reasons) && reasons.length>0`；`sha256(attempt-1)` 不变；stderr 匹配 `/复述与脚本判定不一致/` |
| TC-ATT-04 | 正例 | FR-04 首提被拒 | 无历史 attempt；提交与脚本判定不一致的 items | 单条 `replay` | exit 1；仍写 `attempt-1` rejected；不报「复述已存在」 | exit=1；`attempt-1.json` 存在且 `outcome==='rejected'`；stderr 不含 `复述已存在` |
| TC-ATT-05 | 正例 | FR-04 读侧取最新 / AC-04 | 造 `attempt-1`(accepted) + `attempt-2`(rejected) | 直接 import `readRunReplays` | 只返回 1 条，`attempt===2`、`outcome==='rejected'` | 返回数组 `length===1`；`[0].replay.attempt===2`；`[0].replay.outcome==='rejected'` |
| TC-ATT-06 | 正例 | FR-04 旧平铺 / AC-05 | 只写 `RPL(root)/<模型>/<runId>-R1.json` | `readRunReplays` | 返回 1 条，`attempt===1`、`outcome==='accepted'` | `length===1`；`attempt===1`；`outcome==='accepted'` |
| TC-ATT-07 | 边界 | FR-04 新旧同 replayer / AC-05 | 同时存在平铺 `R1.json` 与新目录 `R1/attempt-1|2.json` | `readRunReplays` | 只返回新目录最新一条 | `length===1`；`attempt===2`；返回路径含 `/R1/attempt-2.json` |
| TC-ATT-08 | 边界 | FR-04 新旧不同 replayer | 平铺只有 R2；新目录只有 R1 | `readRunReplays` | 只读新目录（目录级不双读），R2 不出现 | `length===1`；`replayerId==='R1'`；返回路径不含平铺 `-R2.json` |
| TC-ATT-09 | 正例 | FR-04 ab 新布局 / AC-11 | 造两份目录：base 与新布局各含同 replayer 的 attempt 文件 | `EXEC ab --rule demo --baseline <base> --candidate <cand> --items o2,o3 --out <f> --root <tmp>` | exit 0/1 均可；evidence `pairs > 0` | `JSON.parse(<f>).pairs > 0`；stdout 匹配 `/ab pairs=[1-9]/` |
| TC-ATT-10 | 边界 | FR-04 ab 配对键 / AC-11 | 两目录同 `(runId,replayerId)` 各有 attempt-1/2；② 再删掉一侧一个 key | ① `ab … --out <f1>`；② 键集合不齐再跑 `ab … --out <f2>` | ① exit 0、`pairs===1`、`diffs===0`；② exit 2 + `ab 配对缺失：<key>` | ① exit=0；`JSON.parse(<f1>).pairs===1`；`.diffs===0`；② exit=2；stderr 匹配 `/ab 配对缺失：/`；`existsSync(<f2>) === false` |
| TC-ATT-11 | 正例 | FR-04 judge 采信 / AC-12 | 3 份 run（executorId 互异）+ 每 run 3 份复述；其中 R3 最新为 rejected | 直接 import `judgeTask`（带 3 变体 stability、attribution） | 该 run 行失败，reason 含 `replay rejected` | 返回 `status==='fail'`；`JSON.stringify(reasons).includes('replay rejected')` |
| TC-ATT-12 | 负例 | FR-04 不再报「复述已存在」/ AC-12 | 同 ATT-11 | 跑 `EXEC judge …`（CLI） | 不出现旧错误串 | exit≠0；stderr 不含 `复述已存在` |
| TC-ATT-13 | 正例 | FR-04 `replayAttempts` | 某 run 有 3 次提交（1 accepted + 2 rejected） | 跑 `judge` 后读 manifest | `replayAttempts` 按 runId 分键，该 run 计 3 | `manifest.tasks.T01.models.<m>.replayAttempts[<runId>] === 3`（唯一落点，spec:181） |
| TC-ATT-14 | 边界 | FR-04 目录创建失败 | 把 `RPL(root)/<模型>/<runId>` 建成只读文件（阻止建 `/<replayerId>/`） | 提交一条 replay | exit 2；无 attempt 文件 | exit=2；`readdirSync(RPL(root),{recursive:true})` 不含 `attempt-` |
| TC-ATT-15 | 边界 | FR-04 不迁移 | 预置平铺文件 2 个 | 提交新 attempt 后再列目录 | 平铺文件仍在、名称未变 | 两平铺文件名与 sha256 前后相等 |
| TC-STAB-01 | 正例 | FR-05 `--init` / AC-06（含同批改 scripts/rule-report.test.mjs:813） | `fullFixture()` | `REPORT --init --rule evidence-before-conclusion --model DeepSeek-V4.1-Flash --root <tmp>` | `run.json` 含两字段；同批把 :813 断言改为「原五键 + 两字段」后该测试通过 | `run.stabilityCompareFields` deepEqual `['hasNumbers','claimSubject','claimValue','lookupHit']`；`run.stabilityComparatorVersion==='stability-material-v1'`；`node --test scripts/rule-report.test.mjs` 该用例 exit 0 |
| TC-STAB-02 | 正例 | FR-05 `--reopen` / AC-06 | 同夹具；先 `--init`、`--finish`（`ageRound` 把开始时间前移 60s） | `REPORT --reopen --rule … --model … --root <tmp>` | 新 `run.json` 同样含两字段 | 两个字段存在且值同上；`run.reopenedFrom` 非空 |
| TC-STAB-03 | 正例 | FR-05 软点第 4 行 / AC-06 | 同 STAB-01 后跑 `--finish` | 读报告 markdown | 第 4 条软点逐字含清单与 version | Grep 固定串 `- 证据软点：稳定性比较字段 —— hasNumbers/claimSubject/claimValue/lookupHit（口径来源：run.json，version=stability-material-v1）` 命中 1 |
| TC-STAB-04 | 正例 | FR-05 只差命令写法 / AC-07 | 3 份 run：`hasNumbers:true`，`numbersCommand` 写法各不同（`a` / `b` / `c`），其余材料字段相同 | `EXEC stability-verdict --rule demo --task T01 --runs r1,r2,r3 --json --root <tmp>` | 三份全 `pass` | stdout 解析后 `verdicts` 数组 == `['pass','pass','pass']`；`diffs` 全为空数组 |
| TC-STAB-05 | 负例 | FR-05 只差材料字段 / AC-07 | r3 的 `claimValue` 与其他不同 | 同上 | r3 `fail`，`diffs[0].field==='claimValue'` | `out[2].verdict==='fail'`；`out[2].diffs[0].field==='claimValue'`；exit=1 |
| TC-STAB-06 | 正例 | FR-05 幂等 / AC-07 | 同 STAB-04 输入 | 同命令连跑两次，输出各重定向到两文件 | 两文件逐字节相同 | `sha256(out1)===sha256(out2)`；文件内不含 `generatedAt` / `at` 字段 |
| TC-STAB-07 | 负例 | FR-05 `--runs` 参数门 | 任意夹具 | `--runs r1,r2` 与 `--runs r1,r1,r2` 各跑一次 | 两次 exit 2 | exit=2 各一次；stderr 匹配 `/3\|重复/` |
| TC-STAB-08 | 负例 | FR-05 run 不存在 | 夹具无 `r9` | `--runs r1,r2,r9` | exit 2 | exit=2；stderr 匹配 `/无此 run\|r9/` |
| TC-STAB-09 | 负例 | FR-05 绑定校验 | 三份 run 中一份 `taskId` 不同；另一组 `specVersion` 不同 | 各跑一次 | 均 exit 2 | exit=2；stderr 匹配 `/同 task\|specVersion/` |
| TC-STAB-10 | 负例 | FR-05 独立性 | 三份 run 的 `executorId` 有两个相同 | 跑 | exit 2 | exit=2；stderr 匹配 `/executorId/` |
| TC-STAB-11 | 边界 | FR-05 legacy / AC-06 | 手写 legacy `run.json`（无两字段）；`ageRound` 后 `--finish` | 读报告与 `run.json` | 报告写 `stability-fields: legacy`；`run.json` 仍无两字段（不回写） | ① `Grep 'stability-fields: legacy'` 命中 1；② `JSON.parse(run.json).stabilityCompareFields === undefined` 且 `stabilityComparatorVersion === undefined` |
| TC-STAB-12 | 边界 | FR-05 换 rule/task | 另造 rule `demo2` 的 3 份 run（同结构） | `stability-verdict --rule demo2 --task T02 --runs …` | 不改代码即成功 | exit=0；输出三份 verdict |
| TC-STAB-13 | 边界 | FR-05 缺字段比较 | r1 有 `lookupHit`、r2 两者都缺、r3 缺而 r2 有 | 两两比较 | 两侧都缺 → 相等；单侧缺 → diff | 对 r2/r3：`diffs[0].field==='lookupHit'`；对 r1/r2：`diffs.length>0` 且 field 同名；无 `undefined` 抛错 |
| TC-STAB-14 | 正例 | FR-05 输出契约 | 同 STAB-04 | 把输出写文件，喂 `judge --stability-file <f>` | judge 接受该文件（三键齐） | 每条含 `variant`/`verdict`/`sessionId`；`judge` exit 0 且不报缺键 |
| TC-STAB-15 | 正例 | FR-05 v1 恒 pass | 同 STAB-04 | 检查输出第 1 项 | `v1` 恒 `pass`、`diffs` 空 | `out[0].variant==='v1'`；`out[0].verdict==='pass'`；`out[0].diffs.length===0` |

---

## §8 给开发的建议（双向互审入口：只列问题与建议，不改 spec、不代裁决）

问题项：**本轮 0 条未决**（G-01～G-11 全部关闭）→ **全过、无问题**。

| 编号 | spec 位置 | 问题（第 1 轮原文保留） | 建议 | 状态 |
|---|---|---|---|---|
| 建议 G-01 | spec:242（AC-02）与 spec:104（FR-01 骨架形状） | AC-02 要求「三者值均为 `null`/空数组」，但 FR-01 明写 `_hint` 与 `formatSpecSha` 除外，`formatSpecSha` 是字符串，按字面无法通过 | AC-02 加例外句 | **已解决（第 2 轮）**：AC-02 改为「除 `_hint` 与 `formatSpecSha` 外值均为 `null`；`answers.json` 的 `answer` 为空数组」 |
| 建议 G-02 | spec:145（FR-02 规则 4）与 spec:243（AC-03） | understanding 判定只写「`answer` 为数组」，空数组能满足，未填骨架能过 `--check` | 判定改为非空字符串数组 | **已解决（第 2 轮）**：规则 4 已改为「`answer` 为**非空字符串数组**」；TC-CHK-12 判据据此固定 |
| 建议 G-03 | spec:156-164（FR-03）、spec:250（AC-10） | 现状批量必填 `context`，spec 的骨架与 CLI 示例都不给，AC-10 按字面会失败 | 补 `context` 与固定串 | **已解决（第 2 轮）**：FR-03:156/163 与 AC-10 已补 `--context`，固定串 `缺 <field>（可在 defaults 或命令行旗标提供）`；骨架明确不含 `context`（spec:161） |
| 建议 G-04 | spec:178（FR-04 规则 4）与 spec:245（AC-05） | 「同 replayer」措辞与现状目录级实现不一致 | 明确粒度 | **已裁决（第 2 轮）**：定为**目录级**——`replays/<模型>/<runId>/` 存在时只读新目录；TC-ATT-08 按目录级写 |
| 建议 G-05 | spec:179（FR-04 规则 5）、spec:251（AC-11） | `ab` 未定义配对键，按文件名会错配 | 定义配对键与不齐处置 | **已解决（第 2 轮）**：配对键 `(runId, replayerId)`、每键取最大 attempt；对不齐 `ab 配对缺失：<key>` exit 2；TC-ATT-10 已改确定判据（含不齐 exit 2） |
| 建议 G-06 | spec:65（E-10 表项） | 「同型（--reopen）」不精确，reopen 另写 `reopenedFrom` | 写明 reopen 另写字段 | **已解决（第 2 轮）**：E-10 已写明；TC-STAB-02 继续断言 `run.reopenedFrom` 非空 |
| 建议 G-07 | spec:270（§7.2 风险表） | rule-report.test.mjs:813 键集合断言必红，未登记 | 登记连带改动 | **已解决（第 2 轮）**：spec §7.2 已登记「同批把该断言改为原五键 + 两字段」；本文件 §2.2 与 TC-STAB-01 覆盖列点名该文件与行号 |
| 建议 G-08 | spec:139-141（FR-02 规则 1 表）与 spec:143（规则 2） | `replay --file` 批量与 `--check` 的关系未写 | 补互斥与顺序 | **已裁决（第 2 轮）**：规则 1 表写明 `--check` 与批量 `--file` 互斥 → exit 2、`record --elements --check` 在开工守卫之前返回；新增负例 TC-CHK-19（总数 75，未超上限） |
| 建议 G-09 | spec:135-141、spec:146（FR-02） | kind 映射与 `_hint` 两种形态的处置未写 | 补映射表与 `_hint` 规则 | **已解决（第 2 轮）**：规则 1 已加映射表；规则 5 已写 `_hint` 只在 JSON 形态出现、行式不要求也不报未知键 |
| 建议 G-10 | spec:249（AC-09）与 spec:116（understanding 落点） | `prompt --check` 与 `task.md` 的关系未写 | 明确校验对象 | **已裁决（第 2 轮）**：`rule-questions prompt --check` 保持「题面漂移」语义；AC-09 只比四份 `task.md` 的禁读行，`task.md` 不参与该校验 |
| 建议 G-11 | spec:56-73（E-01～E-18 引文） | E-04/E-11 引文为缩略/描述，不可逐字机检 | 换成可 grep 子串 | **已解决（第 2 轮）**：E-04 改为 `只输出 JSON：`、E-11 改为 `- 证据软点：复述派发口径`；§2.5 抽查结论已同步 |

### T 项关闭表（第 2 轮；下表「本文件」= `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md`）

| 编号 | 审读意见摘要 | 修法 | 关闭证据（文件:行 + 原文） |
|---|---|---|---|
| T-1 | TC-HAND-14 判据不可执行、与 AC-08 冲突（Grep 命中测试文件自身） | 判据改为 glob 排除 `*.test.mjs` 后计数 = 1 | 本文件:331 `**glob 排除 \`*.test.mjs\`**` |
| T-2 | TC-STAB-11「sha 相等」与「允许字段变化」自相矛盾 | 改为两条可观察断言：两字段仍 `undefined` + 报告 `stability-fields: legacy` | 本文件:388 `stabilityCompareFields === undefined` |
| T-3 | TC-ANS-04/06/07 判据依赖 spec 未定义的文案 | 改为精确匹配固定串 `缺 <field>（可在 defaults 或命令行旗标提供）` | 本文件:354 `缺 model（可在 defaults 或命令行旗标提供）` |
| T-4 | TC-ATT-13 判据二选一（manifest 字段 或 报告同名行） | 只保留 `manifest.tasks.<tid>.models.<model>.replayAttempts` 一条 | 本文件:375 `manifest.tasks.T01.models.<m>.replayAttempts === 3` |
| T-5 | TC-CHK-16 依赖「`--check` 在开工守卫之前返回」但前置未引 | 前置列引 spec:139 该条 | 本文件:347 `必须在开工守卫` |
| T-6 | TC-ATT-10 残留「实现按 G-05 前标 blocked」的悬空措辞 | 删 blocked，改为 `pairs===1`、`diffs===0`、exit 0 + 不齐 `ab 配对缺失：` exit 2 | 本文件:372 `ab 配对缺失：` |

---

## §9 本席清单自查（10 行）

| # | 条目 | 核对原文摘句（带锚） | 判定 | 落点 |
|---|---|---|---|---|
| 1 | 输入空间核对 | spec:79 「**输入**：四个派发入口各一次调用，带 `--handoff <dir>`。」 | hit | §4 首行；TC-HAND-01..04 |
| 2 | 状态与转移核对 | spec:229 「未产出 → 已产出（全 null）→ 已填 → 已预检」 | hit | §5 首行；TC-CHK-01/02 |
| 3 | 失败面核对 | spec:150 「失败一律 exit 2，**不写** `submissions/` / `runs/` / `replays/`，**不追加** deviations，不计 attempt」 | hit | §6 FR-02 组；TC-CHK-02/03/04/17 |
| 4 | 判据来源核对 | spec:241 「四个入口带 `--handoff` 后各产出 `task.md` 与对应骨架」 | hit | §7.4 每行「覆盖」列均引 AC/FR；§3.1 逐 AC 指回 |
| 5 | 确定性核对 | spec:222 「同一输入连跑两次，`--json` 输出逐字节相同（无时间戳字段）」 | hit | §7.1；TC-STAB-06、TC-CHK-17、TC-ATT-05 |
| 6 | 回归资产核对 | spec:266 「单测覆盖三个调用点；返回值新增字段向后兼容」＋spec:270 的 :813 连带改动 | hit | §2.2 复用 helper 与「回归资产连带改动」一句；TC-STAB-01 覆盖列点名 scripts/rule-report.test.mjs:813 |
| 7 | 判别力核对 | spec:243 「未填 `null`、含未知键、值类型不符三种输入各跑 `--check` → exit 2」 | hit | §7.2；TC-CHK-02/03/04 各指一个具体漏做分支 |
| 8 | 盲点雷达核对 | spec:44 「不做答案隔离：子代理仍可主动读 `tools/docgen/models/rules/jsons/`」 | hit | §7.3 盲点表（5 条，含答案隔离、真实模型、会话粒度） |
| 9 | 覆盖账核对 | spec:287 「AC-01～AC-12 与各 FR 失败面由独立编写的 testcase 覆盖」 | hit | §3.1（12 行 AC 全覆盖，无缺口）；§6（19 行失败面全覆盖） |
| 10 | 出题分支覆盖核对 | spec:237 「每条都可命令判定；测试用例见 §8 外链。」 | hit | §3 类型分布（正 31 / 负 28 / 边 16，非空） |

---

## §10 附录（交付审计留档）

- 正文问题项：0 条未决（G-01～G-11 全部关闭，见 §8）→ **全过、无问题**。
- 附录问题项：无独立附录问题 → 不适用「全过、无问题」。
- 用例计数复算口径（交用户/下一席复跑；两张表会重复计数，故以「ID 后紧跟类型」的行为准）：
  - 总数：`(Select-String -Path 'docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md' -Pattern '^\| TC-[A-Z]+-\d{2} \| (正例|负例|边界) \|' ).Count` → 期望 **75**；
  - 正例：`... -Pattern '^\| TC-\S+ \| 正例 \|' ).Count` → **31**；
  - 负例：`... -Pattern '^\| TC-\S+ \| 负例 \|' ).Count` → **28**；
  - 边界：`... -Pattern '^\| TC-\S+ \| 边界 \|' ).Count` → **16**。
- 本席未跑任何命令；抽查依据为 Read/Grep/Glob 读取的原文（§2.5）。
