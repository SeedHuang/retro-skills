# 交付审计表：rule-eval 状态探针与多 rule 编排（plan）

> 声明：本审计表由审计席 reviewer-audit 本人实例完成；主持人代填即违规；证据栏空 = 不通过，不是待补。
>
> 审计对象（只读，未修改）：
> - spec：[2026-11-23-rule-eval-state-probe-design.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md)
> - testcase：[2026-11-23-rule-eval-state-probe-design-testcase.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design-testcase.md)
> - plan：[2026-11-23-rule-eval-state-probe.md](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md)
>
> 审计范围：plan 及其对 spec / testcase 的承接关系。未改 spec / testcase / plan，未 commit。
>
> 取证说明：
> - 适用范围：`d:\Seed\retro-skills` 当前工作区，时点 2026-11-23。
> - 回答目标：该 plan 是否完整承接 spec 与 testcase 的验收判据、是否可执行、是否越界。
> - 取数方式：Read / Grep 直接读取文件与行号；本席命令白名单不含 `npm`，故未复跑 `npm run doc:name`。命名结论按 [doc-name.mjs:29](file:///d:/Seed/retro-skills/scripts/doc-name.mjs#L29)「`const DATE_FILE_RE = /^\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]*\.md$/`」与 [doc-name.mjs:44](file:///d:/Seed/retro-skills/scripts/doc-name.mjs#L44)「`export const DATE_DIRS = ['docs/superpowers/specs', 'docs/superpowers/plans', 'docs/handoffs']`」逐项抽查；用户提供的运行结果为「命名检查通过（docs）」。

## A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A1 | 终态对账：plan 勾选框是否全终态 | 勾选框全终态 | 过程 | miss | 31 个步骤勾选框全部为 `- [ ]`，勾选 0/31；plan 自述「状态：待执行」，未进入可交付终态。 | 适用 | [plan:3](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L3)「`> 状态：待执行`」；任务步骤见 [plan:53](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L53)–[plan:728](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L728) |
| A2 | P0 / P1 清零 | P0 = 0 且 P1 = 0 | 过程 | hit | 首轮 P0 5 / P1 11；第二轮 P0 3 / P1 6 / P2 4；二次复审 P0 1 / P1 4 / P2 0；三次复审 P0 1 / P1 1 / P2 3；四次复审 P0 0 / P1 1 / P2 3；五次复审 P0 0 / P1 0 / P2 3（观察）。P0/P1 已清零。 | 适用 | 首轮见「发现清单」；第二轮见「复审记录（第二轮）」；二次见「二次复审记录」；三次见「三次复审记录」；四次见「四次复审记录」；最新见「五次复审记录」 |
| A3 | 落点抽查 ≥3 | 抽查锚点行均存在 | 过程 | hit | 抽查 6 个锚点，全部可读且行存在：plan 59、spec 324、testcase 740、question-check 6、SKILL 15、package.json 11。 | 适用 | [plan:59](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L59)「`import { createHash } from 'node:crypto'`」；[spec:324](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L324)「`AC16`」；[testcase:740](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design-testcase.md#L740)「`TC-SES-18`」；[question-check.mjs:6](file:///d:/Seed/retro-skills/tools/docgen/models/rules/verify/question-check.mjs#L6)「`export const REQUIRED_FIELDS = ['type', 'dependsOn', 'interpretation', 'question', 'options', 'answer']`」；[SKILL.md:15](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L15)「`## 项目入口（调用前确认）`」；[package.json:11](file:///d:/Seed/retro-skills/package.json#L11)「`"check:plans": "node scripts/check-current-plans.mjs"`」 |
| A4 | P2 三态齐 | 每条 P2 有位置、问题、建议修法 | 过程 | hit | P2-1–P2-5 均给出文件:行、原文子串、问题与建议。 | 适用 | 见「发现清单」P2-1–P2-5 |
| A5 | 数字一致 | 求和 = 发现条数；引用计数可复算 | 过程 | hit | P0 5 + P1 11 + P2 5 = 21，与发现清单 21 行一致；testcase §6 表 80 行，与 §7.3「正 28 / 负 20 / 边界 32」相加 80 一致。 | 适用 | [testcase:864](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design-testcase.md#L864)「`## 6 总表（80 例）`」；[testcase:1003](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design-testcase.md#L1003)「`正 28 / 负 20 / 边界 32；负 + 边界 = 52 ≥ 正 28。`」 |
| A6 | 升级项终裁 | 无升级项或已终裁 | 过程 | na | 本轮无议会升级项；发现按 P0 直接打回，不升用户裁决。不适用理由：本审计对象是新建 plan，不存在待终裁的升级单。 | 不适用 | 无升级单；结论见本表末节 |

## B 节 按完成判据逐交付物核对

走 `parliament` 技能的文档分类完成判据，逐交付物一行 + 证据栏：

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | plan 完成判据 | 勾选框全终态、每任务有验收命令 | plan | miss | 「每任务有验收命令」基本成立（Task 1–6 均有 `node --test` 或断言命令）；但「勾选框全终态」不成立：0/31 勾选，plan 仍为「待执行」。 | 适用 | [plan:3](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L3)「`> 状态：待执行`」；[plan:673](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L673)–[plan:728](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L728) |
| B2 | spec 承接核对 | 14 态、AC1–AC26、§2 CLI 契约、§3 聚合、§5 完整判据、§6 计时、§7 锁、§9 失败面均有 plan 任务/步骤承接 | spec→plan | miss | 14 态枚举与锁粒度、lockId、`--root`、exit 2 有承接；但 AC16（报告四态 + n/a + basis + existence）、AC19/AC20（多 rule 隔离 / 共享缓存）虽已补映射，测试仍未真正覆盖；§5 细节、§7 会话锁、§9 多项失败面无验收步骤。 | 适用 | [plan:732](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L732)–[plan:743](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L743)「Testcase 覆盖映射」已列 AC16/AC19/AC20，但测试见复审 P0-4/P0-5；[spec:324](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L324)「`AC16`」；[spec:327](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L327)「`AC19`」；[spec:328](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L328)「`AC20`」 |
| B3 | testcase 承接核对 | 80 个 TC 均有 plan Task 或显式验收债承接 | testcase→plan | miss | testcase 80 例中，TC-RPT-01–07、TC-ISO-01–04、多数 TC-SES-*、TC-CLI-05/06/08/09/11、TC-CMP-03–07、TC-TIME-01 无 plan 任务或测试步骤；显式验收债仅 EPERM 与同 rule 同时出报告两项，未覆盖上述缺口。 | 适用 | [testcase:864](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design-testcase.md#L864)「`## 6 总表（80 例）`」；[testcase:1044](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design-testcase.md#L1044)–[testcase:1048](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design-testcase.md#L1048) 仅列 EPERM / 同 rule 同时出报告两项验收债；复审见 P1-R6 |
| B4 | 命名与落点 | 符合 `npm run doc:name` 判据 | 文档 | hit | 三份文档均在 `DATE_DIRS` 下且文件名命中 `YYYY-MM-DD-<主题>.md`；审计落点目录名 `2026-11-23-rule-eval-state-probe` 命中日期目录形态，文件 `delivery-audit.md` 为通用名可通过。本席未复跑 npm（权限不含），按脚本判据抽查；用户提供的运行结果为通过。 | 适用 | [doc-name.mjs:29](file:///d:/Seed/retro-skills/scripts/doc-name.mjs#L29)「`const DATE_FILE_RE = /^\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]*\.md$/`」；[doc-name.mjs:44](file:///d:/Seed/retro-skills/scripts/doc-name.mjs#L44)「`export const DATE_DIRS = ['docs/superpowers/specs', 'docs/superpowers/plans', 'docs/handoffs']`」；[doc-name.mjs:35](file:///d:/Seed/retro-skills/scripts/doc-name.mjs#L35)「`const DATE_DIR_NAME_RE = /^\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]*$/`」 |
| B5 | 越界与破坏性操作 | 不声称本轮写业务代码/执行实现/提交；破坏性真实数据操作需确认 | 过程 | hit | plan 自述「待执行」，未声称本轮实现；全局约束明确状态探针只读、破坏性测试只落 `tmp/tc-*`、所有新 CLI 支持 `--root`。但 Task 内联 `git commit` 与「是否提交由用户定」矛盾，另列 P1-4。 | 适用 | [plan:3](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L3)「`> 状态：待执行`」；[plan:19](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L19)「状态探针只读：不得创建/删除/改写任何文件」；[plan:20](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L20)「破坏性测试只落 `tmp/tc-*`；所有新 CLI 必须支持 `--root`」 |

## 发现清单

> 说明：本节保留首轮发现原文与当时行号，用于追溯；plan 修订后行号已变化，逐条关闭状态与新行号见「复审记录（第二轮）」。

### P0（打回）

| 编号 | 位置 | 问题 | 建议修法 |
|---|---|---|---|
| P0-1 | [plan:81](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L81)「`const crypto = require('node:crypto')`」 | 测试文件为 `rule-eval-state.test.mjs`，顶部已用 ESM `import`；在 ESM 中 `require` 未定义。`ready` 用例走到 `marker === 'match'` 时抛 `ReferenceError`，Task 1 的「ready：标记匹配且无证据」测试不可通过。 | 在测试文件顶部加 `import { createHash } from 'node:crypto'`，删除函数内 `require`；或在 `makeRule` 外计算 sha 传入。 |
| P0-2 | [plan:74](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L74)「`put('understanding/questions.json', { rule, cases: [{ id: 'C01', answer: ['A']`」 | 夹具 `questions.json` 只有 `id`、`answer`、`gate`、`keySignature`；而 `checkQuestions` 的必填字段是 `type`、`dependsOn`、`interpretation`、`question`、`options`、`answer`。`authoredState` 会判 `authored-invalid`（优先级 3），压过 `fresh` / `ready` / `rule-changed` / `legacy-no-marker`，Task 1 四个测试的期望状态全部落空。 | 夹具补齐 `REQUIRED_FIELDS` 六项，并让 `matrix.json` 覆盖 `options` 域；或在单元测试中注入 `checkQuestions` 桩并在断言前先核 `authored.ok === true`。同时补 `leaves` / `matrix` 与题库域名一致。 |
| P0-3 | [plan:151](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L151)「`const marker = readJsonIf(markerFile)`」 | `readJsonIf` 直接 `JSON.parse`，没有 `try/catch`。`rule-hash.json` 写坏时 `loadRuleState` 会抛异常，与 [spec:318](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L318)「`标记 JSON 坏 → marker-malformed，不崩`」及 [spec:359](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L359)「`JSON 文件不可解析...不崩溃`」冲突。 | 把标记读取包进 `try/catch`：解析失败时返回 `{ present: true, sha256: null, matches: false, malformed: true }`；并加 `marker-malformed` 单测断言不抛。 |
| P0-4 | [plan:458](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L458)–[plan:463](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L463)「Testcase 覆盖映射」 | 覆盖映射无 AC16；Task 1–6 也没有报告四态 `missing/stale/current/n/a`、`report.basis`、`--report-staleness existence` 的步骤或测试。这是 spec 的核心验收项（[spec:324](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L324)），且 testcase TC-RPT-01–07 全部落空。 | 新增 Task（或并入 Task 1/2）承接 AC16：测试四种报告状态、无证据时 `n/a` 优先、`basis` 取值、`existence` 模式；覆盖 TC-RPT-01–07，并在覆盖映射加 AC16。 |
| P0-5 | [plan:458](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L458)–[plan:463](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L463)「Testcase 覆盖映射」 | 覆盖映射无 AC19/AC20；plan 没有多 rule 隔离与 `checklist-cache` 隔离的任务/测试。spec 明确要求报告目录、锁文件、证据目录互不覆盖，缓存键由规则正文 hash 派生、索引按 rule 名（[spec:327](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L327)、[spec:328](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L328)）；testcase TC-ISO-01–04 全部落空。 | 新增多 rule 夹具测试（`tmp/tc-iso`）：两 rule 的 status 输出、报告目录、锁、证据目录、缓存键/索引分别断言；覆盖 TC-ISO-01–04，并在映射表加 AC19/AC20。 |

### P1（应改）

| 编号 | 位置 | 问题 | 建议修法 |
|---|---|---|---|
| P1-1 | [plan:156](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L156)「`const lock = readLock(root, rule)`」 | `loadRuleState` 调用 `readLock`，但 Task 1 的接口与代码片段均未定义 `readLock`；锁库在 Task 3 才创建。按 Task 1 步骤执行会在每个测试里抛 `ReferenceError: readLock is not defined`，依赖顺序倒置。 | 在 Task 1 定义最小 `readLock(root, rule)`（只读锁文件，解析失败按 `locked-stale`），或把锁读取与 `locked-*` 状态移到 Task 3 并调整任务顺序；在 Interfaces 明写签名。 |
| P1-2 | [plan:184](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L184)「`evidenceState` 需统计四个目录的模型、manifest、specVersion；`reportState` 需按 `mtime|existence` 与 `n/a` 规则；`classifyRule` 按 spec §3.2/§3.3 优先级实现」 | 14 态优先级、聚合规则、`next` 生成与报告状态是核心逻辑，但只有一句描述、没有代码或可执行算法；[plan:478](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L478)「`关键函数与测试给出实际片段`」与实际不符（只描述不示码）。 | 至少给出 `classifyRule` 的优先级表驱动代码或完整伪代码、`evidenceState` / `reportState` 的字段与判定代码；每个状态分支配一个可断言测试。 |
| P1-3 | [plan:338](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L338)「`/* 断言 exit 2 + 文案 */`」 | Task 4 Step 1 的第二个测试只有占位注释，没有实际断言；属于未示码的占位步骤，无法验收「非法 status」与「坏账本 list」。 | 写出实际断言：非法 `--status` → `status === 2` 且账本 sha 不变；坏账本 `list` → `status === 2` 且输出命中 `/session-invalid/`。 |
| P1-4 | [plan:25](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L25)「`（是否提交由用户定）`」与各 Task 的 `git commit` 步骤 | 全局约束说「是否提交由用户定」，但 Task 1–6 的提交步骤均无条件执行 `git commit`（如 [plan:195](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L195)、[plan:445](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L445)）。执行者按步骤走会越过「用户决定」的边界。 | 把每个提交步骤改为「经用户确认后提交」，或统一移到 Task 6 末尾并标注可选；同时在 Global Constraints 写明「未确认不得 commit」。 |
| P1-5 | [plan:217](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L217)–[plan:230](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L230) | Task 2 CLI 测试只覆盖 `--rule/--rules` 同给、空项、去重、未知 rule；缺：人类输出七字段（[spec:76](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L76)）、JSON 结构与枚举（[spec:77](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L77)–[spec:80](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L80)）、`report.basis`、纯 JSON stdout、`--rules ""`、逗号空格 trim/保序（AC25）。 | 按 testcase TC-CLI-08/09/11、TC-CLI-02/03 补测试；至少覆盖 JSON 键、枚举、`basis`、七字段与 `--rules " rule-a , rule-b , rule-a "`。 |
| P1-6 | [plan:240](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L240)「`next[0]` 按 spec §8.1 模板」 | `next[0]` 模板只在实现步骤一句话带过，Task 1/2 没有任何 `next[0]` 断言。spec §8.1 冻结了每种状态的首条命令（[spec:336](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L336)–[spec:349](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L349)），AC1/AC6/AC7/AC14 等依赖它。 | 在 Task 1/2 加 `next[0]` 断言：至少覆盖 `fresh`、`ready`、`rule-changed`、`legacy-no-marker`、`evaluated-pass`、`evaluated-fail`、`authored-*`、`locked-*`、`marker-malformed`、`unknown`。 |
| P1-7 | [plan:193](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L193)「`加：partial（2 run）、stale-version（全部旧版本）...`」 | §5 完整判据只测了 partial / stale-version / pass / fail / unknown / authored-* / marker-malformed / models=[]；缺 `out-of-spec` 不计、`status` 空串、`replays`/`verdicts` 不足、`firstPass`/`submissionCount` 未派生、混合新旧 `specVersion`（[spec:205](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L205)–[spec:216](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L216)）。 | 补 TC-CMP-03/04/05/06/07 对应单测；每个 §5 子判据至少一个反例。 |
| P1-8 | [plan:325](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L325)–[plan:338](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L338) | Task 3/4 会话测试缺 §7/§9 多项失败面：同会话重复 `begin`（[spec:363](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L363)）、`end` 找不到 `begin`（[spec:364](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L364)）、`lockId` 不匹配（[spec:365](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L365)）、非法 `--status`（占位）、坏账本 `session-invalid`（占位）、并发 `end`（[spec:367](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L367)）、会话锁 TTL（[spec:302](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L302)）。AC23 无实际测试。 | 按 TC-SES-06/07/08/12/16/20/23 补测试；AC23 用两条 `end` 并发夹具验证两条记录都保留、无会话锁残留。 |
| P1-9 | [plan:328](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L328)–[plan:337](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L337) | Task 4 只断言账本 `finishedAt` / `status`，没有断言 `round-meta.json` 在 begin/end 前后 sha 不变；§6 要求单 rule 计时仍落 `round-meta`（[spec:252](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L252)），testcase TC-SES-03 / TC-TIME-01 落空。 | 加 `round-meta.json` 前后 sha 相等断言；同时断言账本 `startedAt`/`finishedAt` 可解析且 `finishedAt >= startedAt`。 |
| P1-10 | [plan:396](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L396)–[plan:402](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L402)「`const ok=s.includes('$STATUS')&&s.includes('--rules')...`」 | Task 5 的断言只查子串，不能证明「第 0 步先跑 status 且在 `--if-rule-changed` 之前」（TC-SKL-01），也不能证明「不手抄状态表」（TC-SKL-03）。 | 用 testcase 的分区切片与正则断言：截取「评测顺序」到「快速验证与全量验证」之间内容，断言 `$STATUS` 位置早于 `--if-rule-changed`；加状态表负向正则。 |
| P1-11 | [plan:454](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L454)–[plan:463](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L463)「`## Testcase 覆盖映射`」 | 映射按 AC 而非 80 个 TC；除 P0-4/P0-5 外，TC-SES-*、TC-CLI-05/06/08/09/11、TC-CMP-03–07、TC-TIME-01、TC-FIX-01/03 仍无任务或验收债承接。 | 增加「TC → Task/步骤」表，或逐条列验收债；未承接的 TC 不得默认视为已覆盖。 |

### P2（记录）

| 编号 | 位置 | 问题 | 建议修法 |
|---|---|---|---|
| P2-1 | [plan:289](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L289)「`pid: 999999`」 | 「死 pid 锁」用固定 pid 999999；Windows 上 `process.kill(999999, 0)` 可能抛 `EPERM` 而非 `ESRCH`，测试在「EPERM 视为活」的实现下会判为活锁，导致用例平台相关。 | 用 `spawn` 一个立即退出的真实子进程并取其 pid；或把 `kill` 判定注入为可替换函数，单测直接给 `ESRCH`。 |
| P2-2 | [package.json:11](file:///d:/Seed/retro-skills/package.json#L11)「`"check:plans": "node scripts/check-current-plans.mjs"`」；[current.json:4](file:///d:/Seed/retro-skills/docs/superpowers/plans/current.json#L4)「`"plans": [`」 | 新 plan 未登记到 `docs/superpowers/plans/current.json`；Task 6 的 `npm run check:plans` 不会检查这份 plan，「均退出码 0」对它是空跑。 | 在 `current.json` 加一条 `status: 进行中`（或由编排者在计划门登记）；若刻意不登记，Task 6 需写明「本 plan 不在清单，check:plans 不覆盖」。 |
| P2-3 | [plan:157](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L157)「`malformed: Boolean(marker && (!marker || typeof marker.sha256 !== 'string'))`」 | `marker && (!marker || ...)` 中的 `!marker` 永远不可达，表达式冗余，读者易误判坏标记判定条件。 | 简化为 `Boolean(marker && typeof marker.sha256 !== 'string')`；解析失败由 P0-3 的 `try/catch` 单独置 `malformed: true`。 |
| P2-4 | [plan:270](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L270)「`beginSession/endSession/listSessions`」 | Task 3 接口名与 Task 4 的 CLI 实现步骤没有对应关系，Task 4 只写「`begin/end/list` 参数」；实现者需要自行猜库函数与 CLI 的调用边界。 | 在 Task 3/4 对齐函数签名：CLI `begin/end/list` 分别调用 `beginSession/endSession/listSessions`，并写清返回值与错误码。 |
| P2-5 | [SKILL.md:15](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L15)「`## 项目入口（调用前确认）`」；[plan:371](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L371)「`在入口表加：`」 | Task 5 说「项目入口表」，实际标题是「项目入口（调用前确认）」；落点可读但未给精确锚，执行者可能加错表。 | 在 Task 5 写明「在 `## 项目入口（调用前确认）` 的变量表末尾加 `$STATUS` / `$SESSION` 两行」。 |

## 校验区

- 卡片必填字段：本轮无 `problems.md` / `cards.md` 议会卡账本，卡片数 0，故「卡片必填字段全在」记 na（不适用理由：交付审计对象是 plan，不是问题卡）。
- 求和 = 卡片数：卡片数 0，求和 0，成立。
- 锚点计数：本表 A3 抽查 6 个锚点，≥3，成立。
- gate-record 行：本 plan 未走 `dev-workflow` 计划门签字，无 `gate-record.md`；记 na（不适用理由：审计对象是新建 plan 文档，不是 gate 交付签字）。

## 结论（五次复审后）

- 通过：不成立（plan 仍为「待执行」，31 个勾选框 0/31，未达 plan 完成判据）。
- 有条件通过（候选项 + 触发信号列明）：
  - 条件：P0/P1 已清零；按 Task 1–6 执行，测试绿，31 个勾选框全部终态。
  - 触发信号：执行完成并提交本轮复核；若执行中出现新 P0/P1，本结论自动失效。
- 不通过：不成立（无剩余 P0/P1）。
- P2 观察（不阻塞）：
  1. P2-O1 多模型下“某完整 model 缺报告文件而其他文件仍在”未测，`reportState` 仍可能判 `current`（TC-RPT-04）。
  2. P2-O2 SKILL 断言的首处 `$STATUS` 是入口表行，不能严格证明第 0 步顺序。
  3. P2-O3 覆盖映射未含 TC-ST-18（`locked-stale` 压过 `marker-malformed`）。

> P0 剩余 0；P1 剩余 0；P2 剩余 3 条观察。P1-R7 已关闭：全 `none` 判 `partial`，全 `stale` 才判 `stale-version`。

---

## 审计席自检（本席五条必答 + 禁止项）

| # | 条目 | 判定 | 证据 |
|---|---|---|---|
| 1 | 交付物正文｜依据充分、来源多源 | hit | 依据锚来自 plan（`plan:3` 至 `plan:478`）、spec（`spec:73` 至 `spec:374`）、testcase（`testcase:740` 至 `testcase:1048`）、`question-check.mjs:6`、`doc-name.mjs:29/44`、`package.json:11`、`SKILL.md:15`，≥2 个不同文件。 |
| 2 | 交付物证据｜结论行各带依据锚 | hit | A/B 表每行带文件:行；P0/P1/P2 每条带位置与原文子串。 |
| 3 | 交付物正文｜术语有中文解释 | hit | 本表术语在首现处给出中文语境（如「验收债」「终态对账」「落点」）；引用原文保留原文。 |
| 4 | 交付物正文｜无问题时显式写「全过、无问题」 | na | 首轮 21 条发现；五次复审后 P0 0 / P1 0 / P2 3（观察），P2 观察仍属问题项，不触发「无问题时」条件；按席卡记 na 并给理由。 |
| 5 | 交付物附录｜无问题时显式写「全过、无问题」 | na | 同上：仍有 3 条 P2 观察，故不写「全过、无问题」。 |

**禁止项自查**：本席只创建本文件，未改 spec / testcase / plan，未写 `progress.md`、`gate-record.md`，未 commit；证据栏无缺项；未代填他人签名（只署 reviewer-audit）。

---

## 复审记录（第二轮）

> 复审对象：同一路径 plan 的 2026-11-23 修订版。只读 spec / testcase / plan，未修改、未 commit。
> 复审结论：P0-1/P0-2/P0-3 关闭；P0-4/P0-5 未关闭；新增 P0-6。P1 关闭 5 条、部分关闭 6 条；P2 关闭 2 条、仍开 3 条、新增 1 条。

### 一、原 P0 / P1 / P2 逐条关闭状态

| 原编号 | 复审核对 | 关闭状态 | 证据 | 备注 |
|---|---|---|---|---|
| P0-1 | Task 1 测试是否已用 ESM `import { createHash }`，不再 `require` | 关闭 | [plan:59](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L59)「`import { createHash } from 'node:crypto'`」；[plan:80](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L80)「`const sha = createHash('sha256').update(readFileSync(...)).digest('hex')`」 | 全文已无 `require('node:crypto')`。 |
| P0-2 | 夹具是否改为复制真实 `questions/leaves/matrix/tasks/eval`，不再手搓必填字段 | 关闭 | [plan:64](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L64)「`const SRC = join(process.cwd(), 'tools', 'docgen', 'models', 'rules', 'jsons', 'evidence-before-conclusion')`」；[plan:76](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L76)「`for (const rel of ['understanding/questions.json', 'understanding/leaves.json', ...]) copy(rel)`」 | 复制真实配置，`checkQuestions` 的必填/覆盖前提由真实数据满足；`rule` 字段仍为源 rule 名，不在判据内。 |
| P0-3 | `readMarkerSafe` 是否坏 JSON 不抛，`marker-malformed` 可达 | 关闭 | [plan:151](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L151)「`const m = readMarkerSafe(markerFile)`」；[plan:169](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L169)–[plan:179](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L179)「`try { ... } catch { return { present: true, marker: null, malformed: true } }`」；[plan:295](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L295)「`if (s.marker.malformed) return { state: 'marker-malformed', ... }`」 | 坏 JSON 不抛，`marker-malformed` 分支可达。 |
| P0-4 | 报告四态 `n/a/missing/stale/current`、`report.basis`、`--report-staleness existence` 是否有任务与测试（Task 2 Step 1c） | 未关闭 | [plan:437](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L437)–[plan:446](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L446) 有四态测试；但 [plan:432](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L432)「`utimesSync(p, new Date(mtimeMs), new Date(mtimeMs))`」改的是报告文件 mtime，而 [plan:266](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L266)「`const reportMtime = statSync(p).mtimeMs`」读的是报告目录 mtime | `stale` 用例会得到 `current`；且未覆盖 [spec:178](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L178)「`或某个完整 model 没有报告文件`」与 [spec:360](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L360)「`报告目录存在但为空 | report=stale`」。 |
| P0-5 | 多 rule 隔离（AC19）与 checklist 缓存隔离（AC20）是否有 Task 2 Step 1c / Task 6 覆盖 | 未关闭 | [plan:447](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L447)–[plan:453](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L453) 只断言 `models[0].model` 为 M1/M2；[plan:741](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L741) 映射写 AC19/AC20，但 [plan:716](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L716)–[plan:721](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L721) 代码审查只记 EPERM / 同 rule 同时出报告 | 未断言报告目录、锁文件、证据目录互不覆盖；无 `checklistCacheKey` / `generateChecklist` 测试。 |
| P1-1 | `readLock` 是否已在 Task 1 定义，不再跨 Task 依赖 | 关闭 | [plan:270](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L270)–[plan:286](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L286)「`function readLock(root, rule) ... function pidAlive(pid)`」 | Task 1 已自带锁读取与僵死判定。 |
| P1-2 | `evidenceState/reportState/classifyRule` 是否有实际代码而非描述 | 部分关闭 | [plan:229](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L229)、[plan:258](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L258)、[plan:288](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L288) 均有实际代码；但 [plan:299](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L299)–[plan:302](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L302) 的 `classifyRule` 不返回 `stale-version` / `unknown`，Step 5 片段 [plan:344](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L344)–[plan:347](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L347) 未合并进主函数 | `unknown` 会落到 `partial`；`stale-version` 不可达。 |
| P1-3 | Task 4 的占位注释是否换成实际断言 | 关闭 | [plan:574](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L574)–[plan:588](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L588) 有非法 `--status` 与坏账本 `session-invalid` 的实际断言 | 原占位注释已删除。 |
| P1-4 | commit 步骤是否已注释/标注需用户确认 | 关闭 | [plan:25](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L25)「`各 Task 的 git commit 步骤默认不执行，只有用户明确说“提交”时才执行`」；提交命令均改为注释，如 [plan:362](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L362)「`# git commit -m ...`」 | 无未确认的提交步骤。 |
| P1-5 | CLI 七字段、JSON 枚举/basis、`--rules` trim/去重是否有测试 | 关闭 | [plan:399](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L399)–[plan:408](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L408) 七字段、`understanding` / `verdict` / `lock.state` / `report.state` / `report.basis`；[plan:409](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L409)–[plan:413](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L413) trim/去重 | `--rules ""` 仍无测试，记 P2 残留，不单列 P1。 |
| P1-6 | `next[0]` 是否有测试 | 部分关闭 | [plan:409](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L409)–[plan:413](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L413)「`assert.match(j.rules[0].next[0], /rule-clean|rule-questions|rule-run|rule-report|^#/)`」 | 只有宽正则，未按 [spec:336](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L336)–[spec:349](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L349) 逐状态冻结 `next[0]`。 |
| P1-7 | 完整性边界（out-of-spec/status 空/replays 不足/firstPass 缺/混合版本）是否有表 | 部分关闭 | [plan:350](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L350)–[plan:356](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L356) 有五行表；但无对应测试代码 | `evidenceState` [plan:229](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L229)–[plan:255](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L255) 只查 entry 数量和 `status`/`runIds.length`，不查 replays/`firstPass`/run 文件存在。 |
| P1-8 | 会话失败面是否有测试 | 部分关闭 | [plan:516](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L516)–[plan:523](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L523) 列 6 项；[plan:526](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L526)–[plan:529](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L529) 只有 `end` 无 begin 与 lockId 不匹配两条断言 | 坏账本 `begin/end`、重复 `begin`、并发 `end`、会话锁死 pid/超 TTL 仍无实际断言。 |
| P1-9 | round-meta 不变是否有测试 | 关闭 | [plan:589](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L589)–[plan:597](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L597)「`test('begin/end 不改 round-meta', ...)`」 | 前后 `readFileSync` 字符串相等。 |
| P1-10 | SKILL 断言是否证明「第 0 步先跑 status、且不手抄状态表」 | 部分关闭 | [plan:658](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L658)「`const step0=lines.find(l=>/^0\.\s/.test(l))??''; const ok=step0.includes('$STATUS')&&step0.includes('--rules')&&...&&!s.includes('| 优先级 | 状态 |')`」 | 能证明第 0 步含 `$STATUS`、无该表头；不能证明 `$STATUS` 位于 `--if-rule-changed` 之前（testcase TC-SKL-01 的 `beforeClean`）。 |
| P1-11 | 覆盖映射是否按 TC 组扩展 | 部分关闭 | [plan:736](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L736)–[plan:741](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L741) 已补 AC16/AC19/AC20；[plan:743](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L743)「`80 个 TC 的逐条映射以 testcase §7 为准；上表只列每个 Task 的主覆盖组`」 | 仍按 AC 列，不是 TC 组到 Task 的映射；testcase §7 是 AC 映射，不能替代 Task 映射。 |
| P2-1 | 死 pid 固定 999999 是否改 | 未关闭 | [plan:507](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L507)「`pid: 999999`」 | 平台相关风险仍在。 |
| P2-2 | plan 是否登记 current.json | 关闭 | [plan:698](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L698)–[plan:714](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L714)「`在 docs/superpowers/plans/current.json 的 plans 数组追加`」 | 已补登记步骤。 |
| P2-3 | `marker.malformed` 冗余表达式是否清理 | 关闭 | [plan:163](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L163)「`malformed: m.malformed`」 | 冗余 `!marker` 已移除。 |
| P2-4 | `beginSession/endSession/listSessions` 命名是否与 CLI 对齐 | 未关闭 | [plan:488](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L488)「`beginSession/endSession/listSessions`」；[plan:607](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L607) 仍只写「`begin/end/list` 参数」 | 库函数与 CLI 的调用边界仍未写成接口。 |
| P2-5 | SKILL 落点是否给精确标题 | 未关闭 | [plan:630](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L630)「`在入口表加：`」 | 未写「`## 项目入口（调用前确认）`」这一精确锚。 |
| 新增 P2-6 | Task 6 步骤编号是否唯一 | 新开 | [plan:716](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L716)「`Step 4: 代码审查记录`」与 [plan:723](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L723)「`Step 4: 提交`」 | 同 Task 内两个 Step 4，建议后者改 Step 5。 |

### 二、本轮重点核对 1–14

| # | 重点 | 复审结果 | 证据 |
|---|---|---|---|
| 1 | P0-1 ESM `createHash` | 关闭 | [plan:59](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L59)「`import { createHash } from 'node:crypto'`」 |
| 2 | P0-2 夹具复制真实配置 | 关闭 | [plan:64](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L64)、[plan:76](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L76) |
| 3 | P0-3 `readMarkerSafe` 不抛 | 关闭 | [plan:169](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L169)–[plan:179](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L179) |
| 4 | P0-4 报告四态/basis/existence | 未关闭 | [plan:432](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L432) 与 [plan:266](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L266) 口径不一致；缺 [spec:178](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L178) 第二条件与 [spec:360](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L360) 空目录 |
| 5 | P0-5 AC19/AC20 | 未关闭 | [plan:447](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L447)–[plan:453](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L453) 只测 model 名；无 cache 测试 |
| 6 | P1-1 `readLock` 在 Task 1 | 关闭 | [plan:270](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L270)–[plan:286](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L286) |
| 7 | P1-2 实际代码 | 部分关闭 | [plan:229](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L229)/[plan:258](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L258)/[plan:288](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L288) 有代码；`unknown`/`stale-version` 未合并 |
| 8 | P1-3 Task 4 占位注释 | 关闭 | [plan:574](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L574)–[plan:588](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L588) |
| 9 | P1-4 commit 需用户确认 | 关闭 | [plan:25](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L25)；[plan:362](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L362) 等已注释 |
| 10 | P1-5/P1-6 CLI 七字段/枚举/basis/trim/`next[0]` | 部分关闭 | 七字段/枚举/basis/trim 有测试 [plan:399](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L399)–[plan:413](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L413)；`next[0]` 仅宽正则 |
| 11 | P1-7 完整性边界表 | 部分关闭 | [plan:350](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L350)–[plan:356](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L356) 有表，无断言代码 |
| 12 | P1-8/P1-9 会话失败面/round-meta | 部分关闭 | round-meta 已测 [plan:589](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L589)；会话失败面 6 项仅 2 项断言 [plan:526](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L526)–[plan:529](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L529) |
| 13 | P1-10 SKILL 断言 | 部分关闭 | [plan:658](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L658) 未证明 `$STATUS` 在 `--if-rule-changed` 之前 |
| 14 | P1-11 覆盖映射按 TC 组 | 部分关闭 | [plan:736](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L736)–[plan:741](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L741) 仍按 AC；[plan:743](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L743) 只指向 testcase §7 |

### 三、复审新增 / 剩余问题清单

| 编号 | 级别 | 位置 | 问题 | 建议修法 |
|---|---|---|---|---|
| P0-6 | P0 | [plan:293](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L293)「`return { state: 'authored-invalid', next: ['# 先修题库：checkQuestions 未过'] }`」 | `authored-invalid` 的 `next[0]` 与 spec §8.1 的 `authored-missing` / `authored-invalid` 模板及 [testcase:361](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design-testcase.md#L361)「`next[0]` 以 `# 先补配置` 开头」冲突。 | 改为 `next: ['# 先补配置：' + (s.authored.missing?.join('、') || 'checkQuestions 未过')]`，或按 spec 模板输出。 |
| P1-R1 | P1 | [plan:299](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L299)–[plan:302](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L302) | `classifyRule` 主实现只按 verdict 聚合，`stale-version` / `unknown` 不可达；Step 5 的 [plan:344](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L344)–[plan:347](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L347) 是片段，未合并进主函数。 | 把 `kinds` 判定并入 `classifyRule`，在 verdict 聚合前处理 `unknown` / `stale-version`；Step 5 测试必须能跑到这两个分支。 |
| P1-R2 | P1 | [plan:409](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L409)–[plan:413](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L413) | `next[0]` 仅宽正则，不能证明 `fresh` 首条为 `rule-clean --if-rule-changed`、`evaluated-pass` 首条为 `rule-report` 等冻结模板。 | 逐状态断言 `next[0] === '...'`，至少覆盖 spec §8.1 的 10 行。 |
| P1-R3 | P1 | [plan:350](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L350)–[plan:356](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L356) | 完整性边界只有表，没有测试代码；`evidenceState` 不检查 run 文件存在、`specVersion`、replays/verdicts、`firstPass`/`submissionCount`，且 `evidence.any` 只看四个产物目录文件、忽略两份 manifest，表里的期望无法由实现产生。 | 每个边界补一个夹具 + 断言；在 `evidenceState` 增加对应字段检查，并把 manifest 是否存在纳入 `evidence.any`。 |
| P1-R4 | P1 | [plan:516](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L516)–[plan:529](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L529) | 会话失败面 6 项只落 2 项断言；坏账本 `begin/end`、重复 `begin`、并发 `end`、会话锁死 pid/超 TTL 无实际测试。 | 按表逐项补测试；AC23 用两条 `end` 并发并断言两条记录都保留、无 `.session.lock` 残留。 |
| P1-R5 | P1 | [plan:658](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L658) | 断言只证明第 0 步含 `$STATUS`，未证明 `$STATUS` 在 `--if-rule-changed` 之前；不能完全满足 TC-SKL-01 的 `beforeClean`。 | 在「评测顺序」段内比较 `indexOf('$STATUS') < indexOf('--if-rule-changed')`，或按 testcase TC-SKL-01 的切片断言。 |
| P1-R6 | P1 | [plan:736](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L736)–[plan:743](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L743) | 覆盖映射仍按 AC 列；注释说「以 testcase §7 为准」，但 testcase §7 是 AC 映射，不是 80 TC 到 Task 的映射。 | 增加 TC 组（TC-ST / TC-RPT / TC-CLI / TC-CMP / TC-SES / TC-ISO / TC-SKL / TC-REG / TC-TIME）→ Task/步骤表。 |
| P2-1 | P2 | [plan:507](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L507)「`pid: 999999`」 | 固定死 pid 在 Windows 可能触发 `EPERM`，被实现判为活锁。 | 用真实短命子进程 pid，或注入 `kill` 判定。 |
| P2-4 | P2 | [plan:488](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L488) | `beginSession/endSession/listSessions` 与 Task 4 的 CLI 步骤未对齐。 | 写明 CLI 子命令调用哪个库函数及返回/错误码。 |
| P2-5 | P2 | [plan:630](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L630)「`在入口表加：`」 | 未给精确标题，执行者可能加错表。 | 改为「在 `## 项目入口（调用前确认）` 的变量表末尾加」。 |
| P2-6 | P2 | [plan:716](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L716)、[plan:723](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L723) | Task 6 有两个 `Step 4`。 | 后者改为 `Step 5`。 |

---

## 二次复审记录

> 复审对象：同一路径 plan 的最新修订版。只读 spec / testcase / plan，未修改、未 commit。
> 本轮只复核用户指定的 P0-4 / P0-5 / P0-6、P1-R1…P1-R6、P2-1/4/5/6。
> 结论：P0-4 / P0-6 关闭；P0-5 未关闭。P1-R5 / P1-R6 关闭；P1-R1 / P1-R2 / P1-R3 / P1-R4 部分关闭。P2-1/4/5/6 关闭；另有 3 条 P2 观察。

### 一、指定项逐条结果

| # | 复核项 | 关闭状态 | 证据 | 说明 |
|---|---|---|---|---|
| 1 | P0-4：`reportState` 按报告文件最大 mtime，补空目录与缺文件测试 | 关闭 | [plan:290](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L290)「`const files = isDir(p) ? readdirSync(p, { recursive: true }).map(...).filter(isFile) : []`」；[plan:291](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L291)「`if (!files.length) return { state: 'stale', ... }`」；[plan:293](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L293)「`const reportMtime = Math.max(...files.map((f) => statSync(f).mtimeMs))`」；测试 [plan:468](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L468)–[plan:480](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L480) | 文件 mtime 口径已修正；空目录与删唯一报告文件均断言 `stale`。多模型下“某完整 model 缺报告文件而其他文件仍在”未测，记 P2-O1。 |
| 2 | P0-5：Task 2 Step 1c 断言两 rule 报告/锁/证据隔离，并测 `checklistCacheKey` | 未关闭 | [plan:481](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L481)–[plan:500](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L500) 有隔离与 `checklistCacheKey` 断言；但 [plan:497](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L497)「`const keyA = checklistCacheKey('a', { root })`」所需的 `rules/a.md` / `rules/b.md` 未创建，`ruleTextOf` 会抛 [rule-exec.mjs:520](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L520)「`const p = join(root, 'rules', `${ruleId}.md`)`」/[rule-exec.mjs:521](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L521)「`if (!existsSync(p)) throw fail(2, `缺规则正文：${p}`)`」；且未 import `checklistCacheKey` / `acquireRuleLock` | 报告目录与锁有断言；证据隔离仍主要靠 model 名。测试按当前写法不可执行，AC20 仍未落地。 |
| 3 | P0-6：`authored-invalid` 的 `next[0]` | 关闭 | [plan:320](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L320)「`return { state: 'authored-invalid', next: ['# 先补配置：checkQuestions 未过'] }`」 | 与 [spec:340](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L340)「`# 先补配置：<missing 相对路径列表>`」及 [testcase:361](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design-testcase.md#L361)「`next[0]` 以 `# 先补配置` 开头」一致。 |
| 4 | P1-R1：`classifyRule` 含 `unknown` / `stale-version`，`evidenceState` 产出 `kind` 并查 run/specVersion/replays/verdicts/firstPass | 部分关闭 | [plan:270](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L270)「`const kind = missingRefs.length ? 'unknown' : stale ? 'stale' : complete ? 'complete' : ...`」；[plan:326](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L326)–[plan:328](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L328) 有 `unknown` / `stale-version` 分支；[plan:257](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L257)–[plan:264](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L257)–[plan:264](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L264) 查 run 文件与 `specVersion` | `kind` 与两分支已落地；但 [plan:255](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L255)「`if (entry.firstPass === undefined || entry.submissionCount === undefined)`」对 `uEntries`（理解度条目）也生效，导致任何理解度证据都记“派生字段缺”、`complete=false`，AC6 `evaluated-pass` 不可达。 |
| 5 | P1-R2：`next[0]` 逐状态模板测试 | 部分关闭 | [plan:439](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L439)–[plan:444](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L444)「`test('next[0] 按状态模板', ...)`」 | 只覆盖 `fresh`、`ready`、`evaluated-pass` 三态；缺 `rule-changed`、`legacy-no-marker`、`evaluated-fail`、`authored-*`、`locked-*`、`marker-malformed`、`stale-version`、`unknown`。 |
| 6 | P1-R3：完整性边界有断言代码/表 | 部分关闭 | [plan:380](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L380)–[plan:386](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L386) 有五行表；[plan:249](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L249)–[plan:268](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L249)–[plan:268](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L268) 有 `status` / `runIds` / replays / verdicts / firstPass 检查 | 仍无逐边界断言代码；`firstPass` 检查作用域错误（见 P1-R1）；`entry.runs` 缺失时不标记复述/verdict。 |
| 7 | P1-R4：会话失败面补重复 begin、坏账本、并发 end、会话锁 TTL | 部分关闭 | [plan:574](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L574)–[plan:601](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L574)–[plan:601](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L601) 有 `end` 无 begin、lockId 不匹配、重复 begin、坏账本 `end`、并发 `end` | 会话锁死 pid / 超 TTL 只在表 [plan:570](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L570) 列出，无实际测试；坏账本只测 `end`，未测 `begin`。 |
| 8 | P1-R5：SKILL 断言证明 `$STATUS` 在 `--if-rule-changed` 之前 | 关闭 | [plan:730](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L730)「`s.indexOf('$STATUS')<s.indexOf('--if-rule-changed')`」 | 字面顺序断言已加。首处 `$STATUS` 是入口表行而非第 0 步，语义强度不足，记 P2-O2。 |
| 9 | P1-R6：覆盖映射改为 Task → TC 组 | 关闭 | [plan:804](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L804)–[plan:815](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L804)–[plan:815](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L815) 表头「`Task | TC 组 | AC`」 | 已改为 Task → TC 组 → AC；TC-ST-18 未被任何 Task 组覆盖，记 P2-O3。 |
| 10 | P2-1：dead pid 改 0 | 关闭 | [plan:554](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L554)「`pid: 0`」 | `pidAlive` 对 0 返回 false，不再依赖平台 `EPERM`。 |
| 11 | P2-4：CLI 直接调用 `beginSession/endSession/listSessions` | 关闭 | [plan:679](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L679)「`begin/end/list 三个子命令直接调用 Task 3 的 beginSession / endSession / listSessions，不另写一套账本逻辑`」 | 接口边界已写明。 |
| 12 | P2-5：SKILL 标题精确 | 关闭 | [plan:702](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L702)「`在 ## 项目入口（调用前确认） 的入口表加`」 | 已给精确标题。 |
| 13 | P2-6：Task 6 无重复 Step 4 | 关闭 | [plan:788](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L788)「`Step 4: 代码审查记录`」；[plan:795](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L795)「`Step 5: 提交（需用户确认）`」 | 编号已改为 4/5。 |

### 二、二次复审剩余项

| 编号 | 级别 | 位置 | 问题 | 建议修法 |
|---|---|---|---|---|
| P0-5 | P0 | [plan:481](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L481)–[plan:500](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L481-L500) | AC19/AC20 测试不可执行：`rules/a.md` / `rules/b.md` 未创建，`checklistCacheKey` 会抛 `fail(2, 缺规则正文)`；缺 `checklistCacheKey` / `acquireRuleLock` import；证据隔离仅断言 model 名。 | 在夹具中创建内容不同的 `rules/a.md`、`rules/b.md`；补 import；增加两 rule 证据目录/报告目录/锁文件路径的显式断言。 |
| P1-R1 | P1 | [plan:255](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L255) | `firstPass` / `submissionCount` 检查同时套到 understanding entry，理解度条目没有这两个字段，导致 `complete=false`，`evaluated-pass` 不可达。 | 把派生字段检查限定在 `eEntries`（执行度条目）；理解度条目只查 `status` / `runIds` / `statusEvidence` / `attempts` / `reasons`。 |
| P1-R2 | P1 | [plan:439](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L439)–[plan:444](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L439-L444) | `next[0]` 只测三态，未逐状态覆盖 spec §8.1 全部模板。 | 按 [spec:336](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L336)–[spec:349](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L349) 每行补一个 `next[0]` 等值断言。 |
| P1-R3 | P1 | [plan:380](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L380)–[plan:386](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L380-L386) | 完整性边界只有表和部分代码，无逐边界断言；`entry.runs` 缺失时复述/verdict 检查被跳过；`firstPass` 作用域错误。 | 每个边界写一个夹具 + 断言；`!Array.isArray(entry.runs)` 时记 `partial`；修正 firstPass 作用域。 |
| P1-R4 | P1 | [plan:570](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L570) | 会话锁死 pid / 超 TTL 只有表行，无测试代码；坏账本 `begin` 无测试。 | 按 [spec:302](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L302) 补会话锁 TTL 测试；补坏账本 `begin` 断言。 |

### 三、P2 观察（不阻塞）

| 编号 | 位置 | 观察 | 建议 |
|---|---|---|---|
| P2-O1 | [plan:290](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L290)–[plan:294](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L290-L294) | 报告文件存在但某完整 model 缺报告文件时，`reportState` 仍可能判 `current`；TC-RPT-04 场景未覆盖。 | 增加“按完整 model 检查报告文件存在性”的分支与测试。 |
| P2-O2 | [plan:730](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L730) | `s.indexOf('$STATUS')` 首处命中的是入口表 `$STATUS` 行（SKILL 表格在评测顺序之前），不能严格证明第 0 步的顺序。 | 截取「## 评测顺序」到「## 快速验证与全量验证」之间再比较 `indexOf`。 |
| P2-O3 | [plan:808](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L808)–[plan:809](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L808-L809) | 映射写 `TC-ST-01…17`、`TC-ST-01/11`，未含 TC-ST-18（`locked-stale` 压过 `marker-malformed`）。 | 把 TC-ST-18 加入 Task 1 或 Task 3 的覆盖组。 |

---

## 三次复审记录

> 复审对象：同一路径 plan 的最新修订版。只读 spec / testcase / plan，未修改、未 commit。
> 本轮只复核 P0-5、P1-R1…P1-R4。
> 结论：P1-R1 / P1-R2 / P1-R4 关闭；P0-5 / P1-R3 未关闭。

### 一、指定项逐条结果

| # | 复核项 | 关闭状态 | 证据 | 说明 |
|---|---|---|---|---|
| 1 | P0-5：创建 `rules/a.md`/`rules/b.md`，import `checklistCacheKey`/`acquireRuleLock`，隔离断言含报告/锁/证据 | 未关闭 | [plan:529](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L529)–[plan:532](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L529-L532) 已创建两 rule 正文；[plan:496](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L496) 已补 import；隔离断言见 [plan:541](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L541)–[plan:550](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L541-L550) | `import { checklistCacheKey } from '../rule-exec.mjs'` 路径错误：测试文件在 `scripts/rule-eval-status.test.mjs`，`../rule-exec.mjs` 解析到仓库根 `rule-exec.mjs`（不存在），应为 `./rule-exec.mjs`。证据隔离仍只断言 `models[0].model`，未断言两 rule 的证据目录路径。 |
| 2 | P1-R1：`completenessKind` 按 uEntries/eEntries 分开检查，`firstPass`/`submissionCount` 只查执行度，并接入 `evidenceState` | 关闭 | [plan:239](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L239)–[plan:268](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L239-L268)「`const check = (entry, isExec) => { ... if (isExec) { ... firstPass ... } }`」；[plan:280](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L280)–[plan:287](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L280-L287) 已接入 `evidenceState` | `firstPass` / `submissionCount` 只在 `isExec` 分支检查；理解度条目不再误触发“派生字段缺”。 |
| 3 | P1-R2：`next[0]` 14 态逐条断言 | 关闭 | [plan:471](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L471)–[plan:491](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L471-L491)「`test('next[0] 逐状态模板（14 态）', ...)`」 | 14 个状态均有 `next[0]` 正则断言，覆盖 `locked-live` 至 `unknown`。 |
| 4 | P1-R3：`completenessKind` 边界有断言代码（out-of-spec/status 空/replays 不足/firstPass 缺/混合版本/unknown） | 未关闭 | [plan:405](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L405)–[plan:417](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L405-L417) 覆盖 out-of-spec、status 空、replays 不足、firstPass 缺、全旧 `stale`、`unknown`；但无“混合旧/新”断言 | [plan:264](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L264)「`const stale = runSpecs.length > 0 && runSpecs.every((v) => !expected.includes(v))`」只判“全旧”；混合时 `stale=false`，`complete` 仍可能为真，与 [spec:316](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L316)「`混合新旧 → partial`」冲突。另 [plan:286](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L286)「`runLookup: (rid) => { ... return f ? readJson(f).specVersion ?? null : null }`」用 `null` 同时表示 run 缺失与 `specVersion` 缺失，后者会判 `unknown` 而非 `partial`。 |
| 5 | P1-R4：会话锁死 pid/超 TTL、坏账本 begin、并发 end 有断言代码 | 关闭 | [plan:638](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L638)–[plan:649](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L638-L649)「`会话锁死 pid/超 TTL`」「`坏账本 begin`」；[plan:650](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L650)–[plan:664](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L650-L664) 并发 `end` | 四类失败面均有实际断言代码。 |

### 二、最终剩余项

| 编号 | 级别 | 位置 | 问题 | 建议修法 |
|---|---|---|---|---|
| P0-5 | P0 | [plan:496](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L496)「`import { checklistCacheKey } from '../rule-exec.mjs'`」 | 路径错误导致测试文件加载失败；应为 `./rule-exec.mjs`。证据隔离仍只断言 model 名。 | 改为 `import { checklistCacheKey } from './rule-exec.mjs'`；补两 rule 证据目录路径断言（如 `understanding/runs/M1` 与 `understanding/runs/M2` 各自存在）。 |
| P1-R3 | P1 | [plan:264](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L264) | 混合 `specVersion` 未被判 `partial`；`complete` 不检查“所有 run 版本 = 当前版本”；`runLookup` 的 `null` 混淆“run 缺失/版本缺失”。 | 在 `completenessKind` 增加：任一 run 版本不在 `expected` 且非全旧 → `partial`；`runLookup` 区分 `{ missing: true }` 与 `{ specVersion: null }`；补混合版本断言。 |

### 三、P2 观察（不阻塞）

| 编号 | 位置 | 观察 | 建议 |
|---|---|---|---|
| P2-O1 | [plan:300](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L300)–[plan:312](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L300-L312) | 报告文件存在但某完整 model 缺报告文件时，`reportState` 仍可能判 `current`；TC-RPT-04 场景未覆盖。 | 增加按完整 model 检查报告文件存在性的分支与测试。 |
| P2-O2 | [plan:793](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L793) | `s.indexOf('$STATUS')` 首处命中入口表行，不能严格证明第 0 步顺序。 | 截取「## 评测顺序」到「## 快速验证与全量验证」之间再比较。 |
| P2-O3 | [plan:871](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L871)–[plan:872](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L871-L872) | 映射未含 TC-ST-18。 | 把 TC-ST-18 加入 Task 1 或 Task 3 的覆盖组。 |

---

## 四次复审记录

> 复审对象：同一路径 plan 的最新修订版。只读 spec / testcase / plan，未修改、未 commit。
> 本轮只复核 P0-5、P1-R3，并检查是否还有 P0/P1 未关闭。
> 结论：P0-5、P1-R3 关闭；新增 P1-R7（全 `none` 模型被判 `stale-version`）。

### 一、指定项逐条结果

| # | 复核项 | 关闭状态 | 证据 | 说明 |
|---|---|---|---|---|
| 1 | P0-5：import 是否为 `./rule-exec.mjs`；是否断言两 rule 证据目录、报告目录、锁状态 | 关闭 | [plan:502](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L502)「`import { checklistCacheKey } from './rule-exec.mjs'`」；[plan:535](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L535)–[plan:538](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L535-L538) 创建 `rules/a.md`/`rules/b.md`；[plan:549](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L549)–[plan:550](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L549-L550) 断言两 rule 证据目录；[plan:551](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L551)–[plan:552](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L551-L552) 断言报告目录；[plan:553](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L553)–[plan:554](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L553-L554) 断言锁状态 | import 路径已修正；证据、报告、锁三类隔离均有断言；`checklistCacheKey` 用内容不同的 a/b 正文，键不相等。 |
| 2 | P1-R3：区分 run 缺失（false→unknown）、specVersion 缺失（null→partial）、全旧（stale）、混合（partial）；测试覆盖混合与 null | 关闭 | [plan:254](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L254)–[plan:271](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L254-L271)「`if (v === false) missingRefs.push(rid); else { runSpecs.push(v); if (v === null) findings.push('specVersion 缺') }`」「`const stale = ...`」「`const mixed = ...`」；测试 [plan:421](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L421)–[plan:422](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L421-L422) 覆盖混合版本与 `specVersion` null | `false` → unknown；`null` → findings + partial；全旧 → stale；混合 → mixed→partial。测试均覆盖。 |
| 3 | 是否还有 P0/P1 未关闭 | 有 P1-R7 | [plan:349](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L349)「`if (kinds.length && kinds.every((k) => k === 'stale' || k === 'none')) return { state: 'stale-version', ... }`」 | `kind === 'none'` 表示该 model 无任何条目；当证据存在但 manifest 尚无该 model 条目时，`kinds` 全为 `none`，会误判 `stale-version`。`none` 不等于“旧 `specVersion`”，应为 `partial`/`unknown`。`next[0]` 14 态测试 [plan:490](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L490) 只覆盖 `kind:'stale'`，未覆盖 `kind:'none'`。 |

### 二、最终剩余项

| 编号 | 级别 | 位置 | 问题 | 建议修法 |
|---|---|---|---|---|
| P1-R7 | P1 | [plan:349](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L349) | `kinds.every((k) => k === 'stale' || k === 'none')` 把全 `none` 也判为 `stale-version`；无条目不等于旧版本。 | 改为仅当 `kinds.some((k) => k === 'stale')` 且没有 `complete`/`partial` 时判 `stale-version`；全 `none` 走 `partial`/`unknown`。补 `kind:'none'` 的 `next[0]` 断言。 |

### 三、P2 观察（不阻塞）

| 编号 | 位置 | 观察 | 建议 |
|---|---|---|---|
| P2-O1 | [plan:304](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L304)–[plan:316](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L304-L316) | 报告文件存在但某完整 model 缺报告文件时，`reportState` 仍可能判 `current`；TC-RPT-04 场景未覆盖。 | 增加按完整 model 检查报告文件存在性的分支与测试。 |
| P2-O2 | [plan:793](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L793) | `s.indexOf('$STATUS')` 首处命中入口表行，不能严格证明第 0 步顺序。 | 截取「## 评测顺序」到「## 快速验证与全量验证」之间再比较。 |
| P2-O3 | [plan:871](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L871)–[plan:872](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L871-L872) | 映射未含 TC-ST-18。 | 把 TC-ST-18 加入 Task 1 或 Task 3 的覆盖组。 |

---

## 五次复审记录

> 复审对象：同一路径 plan 的最新修订版。只读 spec / testcase / plan，未修改、未 commit。
> 本轮只复核 P1-R7 与是否还有 P0/P1 未关闭。
> 结论：P1-R7 关闭；P0/P1 清零。

### 一、指定项逐条结果

| # | 复核项 | 关闭状态 | 证据 | 说明 |
|---|---|---|---|---|
| 1 | `classifyRule` 是否把全 `none` 判 `partial`，不再与全 `stale` 共用 `stale-version` | 关闭 | [plan:349](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L349)「`if (kinds.length && kinds.every((k) => k === 'none')) return { state: 'partial', ... }`」；[plan:350](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L350)「`if (kinds.length && kinds.every((k) => k === 'stale')) return { state: 'stale-version', ... }`」 | 全 `none` → `partial`；全 `stale` → `stale-version`；`stale` + `none` 混合落到后续 verdict 聚合，返回 `partial`。 |
| 2 | `next[0]` 14+1 态测试是否含 `partial-none` | 关闭 | [plan:493](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L493)「`['partial-none', S({ evidence: { any: true, models: [{ kind: 'none', verdict: 'unknown' }] } }), /^node scripts\/rule-run/]`」 | 用例表共 15 项（14 态 + `partial-none`），逐项断言 `next[0]`。 |
| 3 | 是否还有 P0/P1 未关闭 | 无 | 无新增 P0/P1；P0-5、P1-R3、P1-R7 均已关闭 | 仅余 3 条 P2 观察（P2-O1/O2/O3），不阻塞。 |

### 二、最终剩余项

| 编号 | 级别 | 位置 | 问题 | 建议修法 |
|---|---|---|---|---|
| — | — | — | 无 P0 / P1 未关闭 | — |

### 三、P2 观察（不阻塞）

| 编号 | 位置 | 观察 | 建议 |
|---|---|---|---|
| P2-O1 | [plan:304](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L304)–[plan:316](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L304-L316) | 报告文件存在但某完整 model 缺报告文件时，`reportState` 仍可能判 `current`；TC-RPT-04 场景未覆盖。 | 增加按完整 model 检查报告文件存在性的分支与测试。 |
| P2-O2 | [plan:793](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L793) | `s.indexOf('$STATUS')` 首处命中入口表行，不能严格证明第 0 步顺序。 | 截取「## 评测顺序」到「## 快速验证与全量验证」之间再比较。 |
| P2-O3 | [plan:871](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L871)–[plan:872](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md#L871-L872) | 映射未含 TC-ST-18。 | 把 TC-ST-18 加入 Task 1 或 Task 3 的覆盖组。 |

