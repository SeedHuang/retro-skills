# Session 交接：retro-skills → 执行过期逻辑清理（2026-11-29）

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `src/review-ledger/**`、`templates/rule.md.tpl` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-11-29 17:27（Asia/Shanghai） |
| 项目根 | `d:\Seed\retro-skills` |
| HEAD | `019b14cc900fa12a4fe68137e854f179361d4cb8`；工作树：`M docs/superpowers/plans/current.json`、`?? docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design.md`、`?? docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design-testcase.md`、`?? docs/superpowers/plans/2026-11-29-dead-logic-cleanup.md`、`?? docs/reports/review/2026-11-29-dead-logic-cleanup/`、`?? docs/handoffs/2026-11-29-dead-logic-cleanup-impl.md` |
| 验证基线 | typecheck `npm run typecheck` 0 错误（17:25 实跑）；build 未跑（本轮只改文档，无编译产物变更）；unit `# tests 1564 / # pass 1562 / # fail 0 / # skipped 2`（17:24 实跑）；e2e 无独立套件，以 `npm run check` 代替 → 末行 `check 全部通过`、exit 0（17:24 实跑） |
| 继任自 | 无（本 session 由上下文压缩摘要接续，无 handoff 文件；最近一份 `docs/handoffs/2026-11-28-ts-migration.md` 与本任务无关） |
| 状态 | 已结清（3 个开放问题均于实现后结清，逐条见"开放问题"的「结清」行） |

## 项目定位

`d:\Seed\retro-skills` —— 一个用 Node 22 + TypeScript 维护「rule / skill / agent 三套载体 + 门禁脚本」的仓库；`npm run check` 是唯一总门禁（语法、类型、1564 条测试、十余条守卫），`output/` 下的 agent 卡与 rule 文档由 docgen 生成、不进 git。

## 现状

- 已完成：本轮只做「前置设计」，产出 4 份文档 + 1 处登记，全部过门禁。
  - 上游 PRD：`docs/prd/20261129163117-retro-skills-dead-logic-cleanup/index.md`（已提交，含 U-1…U-8 裁定与双复核附录）。
  - spec：`docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design.md`（243 行，未提交）。
  - testcase：`docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design-testcase.md`（63 条，未提交，作者 `senior-sdet`，头部 `:3-10` 有编写者与独立性声明）。
  - plan：`docs/superpowers/plans/2026-11-29-dead-logic-cleanup.md`（750 行，8 个 Task，未提交）。
  - 审计表：`docs/reports/review/2026-11-29-dead-logic-cleanup/delivery-audit.md`（复审结论「通过」，见 `:74`，未提交）。
  - 登记：`docs/superpowers/plans/current.json` 新增 `dead-logic-cleanup` 条目（`M` 状态），`npm run check:plans` 输出 `map: missing 0 dangling 0（cases 63 / mapped 63）`、`deps: cycle 0 dangling 0`、`fail 0 => ok`（17:16 实跑）。
  - `npm run doc:name` 末行「命名检查通过（docs）」，exit 0（17:16 实跑）。
- 验证证据：见元信息表『验证基线』（单源，勿在此重复填写）。
- 提交状态：**已提交**——文档基线 `3cde4456`（4 份文档 + 本交接词 + `current.json` 的 `M`）；之后按批提交，实现批次与终验见 `git log`。
- 工作树异常：无（`git status --porcelain` 只有上述 6 项，无其它改动）。

## 过程记录

- `docs/prd/20261129163117-retro-skills-dead-logic-cleanup/index.md`（先读尾部：U-1…U-8 在 `:14-23`，§2 处置清单 `:60-74`，§3.2 九条待删 `:96-131`，附录 A `:156`、附录 B `:185`）
- `docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design.md`（§3.2 删除/编辑清单 `:104-143`，§6 验收判据 `:186-200`，§9 假设 `:233-243`）
- `docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design-testcase.md`（§1 前置基线 `:88-126`，§8 收尾 `:505`，§9 新增用例 `:580`）
- `docs/superpowers/plans/2026-11-29-dead-logic-cleanup.md`（Task 0 `:61`、Task 1 `:98`、Task 2 `:248`、Task 3 `:295`、Task 4 `:393`、Task 5 `:468`、Task 6 `:526`、Task 7 `:626`、附录 A `:678`、回滚方式 `:748`）
- `docs/reports/review/2026-11-29-dead-logic-cleanup/delivery-audit.md`（结论 `:72`，P2 清单 `:60-70`）
- 历史交接词：无（本 session 无前一份 handoff；`.session/` 下也没有本任务的过程账本）

## 本次任务

按 plan 执行删除：把 PRD 已裁定的过期逻辑删净（§2 的 `execution-matrix` 整链 + §3.2 的 9 条）、修好 4 类过期指针，并让 `npm run check` 每批都为绿；流程：Task 0 基线快照 → Task 1 批 A（19 文件）→ Task 2 批 B（3 个零引用工具）→ Task 3 批 C（4 个只被自身测试调用的对象）→ Task 4 批 D（D-8 四件套）→ Task 5 批 E（删 `constraints.ts`）→ Task 6 批 F（23 处指针）→ Task 7 终验与 PRD 修订记录；起点：Task 0。

## 范围依据

- 要读：
  - `docs/superpowers/plans/2026-11-29-dead-logic-cleanup.md` 的 Task 0–1（`:61-247`）：这两节含 19 个待删文件名、3 处 `check-all.mjs` 接线位置、`src/index.ts:16,18,19`、`data/scope-sweep/keywords.json` 的 4 个条目、`docs/testRefFiles/README.md:18`、`data/ts-baseline.json` 的 `testFiles` 下调。
  - `docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design.md` §3.2（`:104-143`，逐条编辑清单）与 §6（`:186-200`，AC-1…AC-9 的可跑命令）。
  - `docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design-testcase.md` §1（`:88-126`，TC-01…TC-05 是"删除前"基线，只跑一次）。
  - `docs/prd/20261129163117-retro-skills-dead-logic-cleanup/index.md` §2（`:60-74`）与 §3.2（`:96-131`）：删什么、为什么删。
- 勿重做：
  - 不要再论证「哪些算过期」——结论已固化在 PRD 附录 A/B 与 spec §1.1，重复论证会重开已签字的口径。
  - 不要重新生成 testcase：63 条已过 SDET 三轮互审与审计复审（`docs/reports/review/2026-11-29-dead-logic-cleanup/delivery-audit.md:74`）。
  - 不要动 `src/execution-matrix/check-agent.ts` 及其 36 条测试（PRD `:19` U-4）。
  - 不要删 `src/review-ledger/scripts/run-pilot.ts`（PRD `:120` 已移出清单）。

## 开放问题

1. **开工第一问：本轮的 4 份文档什么时候提交？** 推断：先跑 Task 0（TC-01 的期望集合恰好是这 4 份未跟踪文档 + `M current.json`），跑完立刻单独 commit 一次文档基线，再进 Task 1；依据是 testcase `:95-98` 的 TC-01 期望与 plan `:61-94` 的 Task 0 设计。请用户：确认，或改成"先提交文档、TC-01 按已知偏差记录"。
   - 结清：按推断执行，文档基线单独提交为 `3cde4456`。TC-01 实测 6 行而非 ≤4 行（多出本交接词与 `docs/reports/review/2026-11-29-dead-logic-cleanup/`），按已知偏差记录，testcase 未回改。
2. **`skills/parliament/SKILL.md:16` 的「本仓 `agents/` 经 aas 同步」要不要改？** 推断：不改——仓内 `Test-Path agents` 为 False（PRD `:126` 已取证），而 aas 是仓外同步机制、本席未核实其行为，spec 已把它写成 AS-6（`design.md:242`）。请用户：确认不改，或提供 aas 实际行为后改判。
   - 结清：**改判为改**。aas 行为已核实：仓外 `d:\Seed\agent-assets-sync\sync.config.json:34-35` 的 `linkTargets` 第 3 条为 `"srcDir": "output/agents"` / `"dstDir": "~/.trae-cn/agents"`，即 aas 只把 `output/agents/` 链到 `~/.trae-cn/agents/`、不写仓内 `agents/`。原文已改为「本仓 `output/agents/` 经 aas 同步」，提交 `1cb07b0d`，PRD 修订记录同步留痕。
3. **批 A 要不要拆小？** 推断：不拆——19 个文件是一条互相引用的链（`check-buckets.ts:15` 引 `buckets.ts`、`check-all.mjs:19,26,27` 引三者），拆开会让中间态 check 红；spec §4 `:145-166` 已把"批间禁止并行"写成纪律。请用户：确认，或指定只做批 B–E 而把批 A 单独排期。
   - 结清：按推断执行，整批一次绿（提交 `3dd942f7`；段后 `# tests 1521`、测试文件 75）。

## 既定约束（不要重新讨论、不要重新选型）

- 判定标准 = 活对象原则：检查必须对着"运行时真有人读 / 生成流程真会写"的对象 —— PRD `:16`（U-1）。理由：用户原话"检查一个不是某生效 skill 一部分的文件，检查了一个寂寞"。
- D-9 `run-pilot.ts` 属活对象，不删 —— PRD `:120`（被 `fixtures.test.ts:15,32` spawn、被 `measure-token-efficiency.ts:44-45` 调用）。
- D-8 四件套（生成器 + `rule.md.tpl` + `migrate.test.ts` + 快照）一起删 —— PRD `:22`（U-7，用户裁定）。
- D-6 `constraints.ts` 删表，不改为"真单源" —— PRD `:23`（U-8，用户裁定）。
- `types.test.ts` 保留、只删其中 1 条 `types/index` 用例 —— spec `:128` 与 AS-7 `:243`。理由：另 4 条测的是保留模块 `base.ts` / `derived.ts`。
- 数字口径：`# tests` 1564 → 1499（−65）；`src/**` 测试文件 80 → 75 → 73 → 72 —— spec `:111-118`。理由：PRD 附录 B 的 26/76 只覆盖 §3.2 范围。
- PRD 附录 A/B 的签字原文一字不动，实测数字只写进 PRD 末尾**追加**的"修订记录"段 —— spec `:85`、plan `:18`。
- 不重写 `data/scope-sweep/baseline.json`；`npm run doc:sweep -- --check` 不在验收内 —— spec AS-4 `:240`。
- 每批一条提交、批间不得并行；上一批未到 `npm run check` 全绿不得开下一批 —— spec §4 `:145-166`。

## 遗留裁决与留观项

- `.trae/agents/` 的定位说法（"仓外花名册"）已按审计 P2 N-5 改成"目录不存在但按约定保留"，`~/.trae-cn/agents/` 才是仓外 —— 来源：`docs/reports/review/2026-11-29-dead-logic-cleanup/delivery-audit.md:60-70`（E 节 N-5 行）；收敛时机：下次触碰 `skills/parliament/references/doc-taxonomy.md:11` 时复核。
- 三份文档无时间戳/提交锚，仅靠互引证明先后 —— 来源：审计 R-14（`docs/reports/review/2026-11-29-dead-logic-cleanup/delivery-audit.md` 的 D 节 R-14 行）；收敛时机：不需要，实现阶段无先后歧义。
- 审计表 N-1/N-2/N-6 引的是改前原文（那 3 条已在审计后按建议修，行号未动）—— 来源：`docs/reports/review/2026-11-29-dead-logic-cleanup/delivery-audit.md:60-70`（E 节）；收敛时机：无需回改审计表，若有人按表核对看到措辞差异，以本行说明为准。
- `data/ts-baseline.json:3` 的 `tests` 字段是 11-28 旧采样（1584），批 D 会更新为实测 1499 —— 来源：spec `:115` 与 plan Task 4 Step 5；收敛时机：Task 4。

## 开工前先做

1. `cd d:\Seed\retro-skills; git rev-parse --short HEAD; git status --porcelain` —— 确认 HEAD 是 `019b14cc`、工作树只有 6 项改动；再跑 `npm run check`（约 3–4 分钟）复核末行 `check 全部通过` 与 `# tests 1564 / # fail 0`。
2. 读 `docs/superpowers/plans/2026-11-29-dead-logic-cleanup.md` 的 Task 0 与 Task 1（`:61-247`），照它的命令逐条执行，不要自创删除顺序。
3. 读 `docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design.md` §3.2（`:104-143`），确认 19 个文件名与"编辑清单"里的批次归属（批 A 与批 C/D 会改同一个 `check-markdown-generation.mjs`，按内容匹配改）。
4. 读 `docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design-testcase.md` §1（`:88-126`）的 TC-01…TC-05，先跑一次前置基线，别跳过。
5. 处理开放问题第 1 条（文档何时提交），再进 Task 1。

## 开场话术

读 docs/handoffs/2026-11-29-dead-logic-cleanup-impl.md，按交接词继续：执行过期逻辑清理的实现（从 plan 的 Task 0 开始，一批一提交、一批一验绿）。
