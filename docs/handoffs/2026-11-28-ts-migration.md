# Session 交接：retro-skills → 实施 TypeScript 化（2026-11-28）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-11-28 17:38（Asia/Shanghai） |
| 项目根 | `d:\Seed\retro-skills` |
| HEAD | `541c1e09`；工作树：2 个未提交修改（`docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md`、`…-design-testcase.md`，均为本次交接前修的 markdown 表格列数）+ 本交接文件本身未跟踪（`docs/handoffs/2026-11-28-ts-migration.md`） |
| 验证基线 | `npm run typecheck` 0 错误（exit 0）+ `npm run build` 成功（exit 0）+ `npm run check`：`# tests 1584` / `# pass 1582` / `# fail 0` / `# skipped 2` / 末行 `check 全部通过`（17:37 实跑） |
| 继任自 | 无（本 session 首份 TS 化交接） |
| 状态 | **已完成（2026-11-28 收口）**：见下方「收口结果」，本文件转为历史记录 |

## 收口结果（2026-11-28）

| 项 | 结果 |
|---|---|
| AC-1 | `src/` 178 个 `.ts` / **0 个 `.mjs`**（`Get-ChildItem src -Recurse -Filter *.mjs` = 0） |
| 批次 | S1 护栏 + S2a…S2l 共 13 个提交（每批 ≤60 改动文件、单批可 `git revert`、提交信息含状态名） |
| 终态门禁 | `scripts/check-all.mjs` ①d：`src/**/*.mjs` ≠ 0 即红（不依赖 budget 文件；负例实测红） |
| 预算 | `data/ts-migration-budget.json`：`current = S8`、`batches.S8 = 0` |
| 导出面 | `src/index.ts` 45 个导出（layout / docgen / 执行矩阵 / 观察门禁 / 评审账本） |
| A-9 | `npm run build` exit 0；`dist/index.js` 相对说明符已重写为 `.js`（`rewriteRelativeImportExtensions` 生效） |
| AC-9 | `scripts/` 内 `from '…../src/…mjs'` = 0；`'src/…mjs'` 裸路径 = 0（两条 `rg` 均 0 命中） |
| AC-13 | `data/` 的 4 处白名单：**2 处答案键命令串已改**为 `source.ts`（`8f09ebe2`，用户裁定，见下方遗留段）；2 处负数用例输入（`respondent-architect` 的 `index.json` / `_baseline.json`）未改。`dataMjsAllowlist` 随之去重为 3 条 |
| 生成物 | 19 份 `output/**` sha256 与 `data/ts-baseline.json` 全一致（`files=19 bad=0`） |
| 范围守卫 | `scope-sweep --json` hits = 297 = 基线 |
| 门禁 | `npm run check` 末行 `check 全部通过`；`# tests 1584` / `# fail 0` |

**过程中确定的偏离**：批次按「依赖闭包」重划为 12 批（plan 附录 B），原「子树 = 批」在 TS7016 下不可执行。

**遗留（不影响门禁，供后续处理）**：`src/docgen/builders/agents/policy/definitions/commands.ts` 之外仍有若干**注释/产出文案**写着旧 `.mjs` 路径（`review-ledger/scripts/run-pilot.ts` 生成的报告正文、`rate.ts` 用法注释、`rule-report.mjs` 的指纹说明标签）。`data/…/eval/answers.json` 的 W5 取数命令已于 `8f09ebe2` 改为 `source.ts`（实跑输出首行 18），该文件仍在 `dataMjsAllowlist` 内是因为正文保留 `scripts/check-all.mjs`（`scripts/` 不转）。


## 项目定位

`d:\Seed\retro-skills` —— 一套以技能（skills/）为分发单位、由项目 CLI 与共享库支撑的规则/角色卡/评审流程工具仓；`src/` 是项目功能代码（当前 177 个 `.mjs` + 1 个 `.ts`），`scripts/` 是开发期与 CI 脚本（115 个 `.mjs`），`data/` 是模型与词表数据，`output/` 是生成物（gitignored）。

## 现状

- 已完成（本 session）：分层改造 Task 0–14 全部结案（HEAD `541c1e09` 之前）；共享库改为已发布包 `@seedhuang/retro-skills-utils@~0.1.0`；5 个兼容层已删（`scripts/common/checks/check-legacy-paths.mjs` 的 `SHIMS = []`）。
- 已完成（本次需求前置设计）：PRD、spec、testcase（40 条 TC-001…TC-040）、plan、交付审计五份文档齐备，审计 R6 结论 = **通过（P0=0 / P1=0 / P2 16 条在册）**。
- 验证证据：见元信息表『验证基线』（单源，勿重复填）。
- 提交状态：五份文档与 PRD 已由用户提交（HEAD `541c1e09`）；**当前 2 个未提交修改由继任者自行 commit 或保留**。
- 工作树异常：无（交接前 3 处 markdown 表格列数不一致已修，实跑 `check 全部通过` 复核）。

## 过程记录

- 交付审计（**先读尾部，含 R1–R6 逐轮打回项与 P2 处置**）：`docs/reports/review/2026-11-28-retro-skills-typescript/delivery-audit.md`
- spec：`docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md`
- testcase（SDET 席）：`docs/superpowers/specs/2026-11-28-retro-skills-typescript-design-testcase.md`
- plan：`docs/superpowers/plans/2026-11-28-retro-skills-typescript.md`
- PRD：`docs/prd/20261128164043-retro-skills-typescript/index.md`
- 历史交接词：无（链式继任关系不适用）

## 本次任务

按 plan 实施 `src/` 全量 `.mjs` → `.ts`（分期 8 批，`scripts/` 不转）；流程：T0 护栏 → T1a/T1b/T1c（docgen）→ T2a/T2b/T2c → T3 引用面 → T4 收口；起点：**T0**（护栏未就位前不得动任何 `.ts` 改名）。

## 范围依据

- 要读：
  - `docs/superpowers/plans/2026-11-28-retro-skills-typescript.md` 全文（重点 §全局约束 G-1…G-8、§Task T0 的 8 个 Step、§附录 A 的 AC→Task 映射）
  - `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md` §3.3（两个 tracked 载体的 schema：7 键基线、`batches[current]` 预算）、§4（S1–S8 状态与批次闭环规则）、§5（F-1…F-12 失败面）、§6（AC-1…AC-15）、§9（A-1…A-9 假设）
  - `docs/reports/review/2026-11-28-retro-skills-typescript/delivery-audit.md` 尾部（P2-19 / P2-20 的触发信号：命中即升级 P1 并回补清单）
- 勿重做（已闭环，改它们等于推翻审计结论）：
  - spec / testcase / plan 三份文档的互审结论（3 轮收敛）
  - 交付审计（R6 通过，不得重开）
  - 分层改造 Task 0–14 的任何内容（含 `output/` 生成物、aas 配置、兼容层删除）

## 开放问题

1. **开工第一问：A-1 运行方式**。spec §9 A-1 取「Node 原生 type stripping 直跑 `.ts`，`engines.node` 抬到 `>=22.18`，不建 `dist` 运行链路」。推断依据：spec §3.2 已按此写死门禁与 AC-6，且本机 Node 24.22 满足（`node src/index.ts` 可跑）。请用户：**确认 A 方案**；若改选 B（编到 `dist` 再跑），须同步改 spec §3/§4/§6、plan T3 与 AC-6，再开工。

## 既定约束（不要重新讨论、不要重新选型）

- `scripts/**` 不转 TS（`mjs ≥ 115`、`ts = 0`）—— 出处：PRD `20261128164043` §0.1 U-3；spec §2.2
- 禁止 `@ts-nocheck` / `as any` 造绿 —— 出处：spec §4 R-3、§6 AC-7
- 不引入新工具链（devDependencies 只能是 `@types/node`、`typescript`）—— 出处：spec §9 A-6、AC-14
- 每批必须 `npm run check` 末行 `check 全部通过` 才可进下一批 —— 出处：plan G-1
- 每批单独提交且提交信息含 `S<n>`（如 `refactor(S2): …`）—— 出处：plan G-8（TC-032 依赖它判批名）
- 生成物 `output/**` 的 19 份 sha256 不得变（行为零漂移）—— 出处：spec AC-5、plan G-5
- 批次 = 被转文件 + 指向它们的说明符（importer 同批改 `.ts`）—— 出处：spec §4 批次闭环规则、plan G-7（审计 P0-1 的收敛结论）

## 遗留裁决与留观项

- P2-19：T1b 未逐行列出 `scripts/check-all.mjs` 的 5 行 builders 裸路径（`:184`、`:200`、`:246` 两个文件、`:568`）—— 来源：审计报告 R6 尾；触发信号：T1b 结束 `check` 在 check-all 的 spawn 行报 ENOENT → 升级 P1，回补清单；收敛时机：T1b。
- P2-20：`package.json` 18 处 `node src/…mjs` 的改动时点（G-7 说同批、plan T3 说 S8）—— 触发信号：T1b 后跑 `npm run agents:check` 报 ENOENT → 升级 P1；收敛时机：T1b 或 S8。
- P2-13：若一个状态内切子批，提交标签允许 `S2a`/`S2b`（仍匹配 `S[1-8]`）—— 来源：审计 R5；收敛时机：T1a 首次提交时定。
- A-9：`tsconfig.build.json` 的 emit 方案要用 `rewriteRelativeImportExtensions`；T0 Step 8 会验，验不过改 `emitDeclarationOnly` —— 收敛时机：T0。

## 开工前先做

1. `cd d:\Seed\retro-skills; git status --porcelain`（预期 3 行：2 个 ` M` 的 docs 修改 + 1 个 `??` 的本交接文件）+ `git log --oneline -1`（预期 `541c1e09`）；先决定这 2 个 docs 修改与交接文件是提交还是保留。
2. `npm run check` 复核基线（预期 `# tests 1584` / `# fail 0` / 末行 `check 全部通过`）；数字不符先查原因，不要直接开工。
3. 读 plan §Task T0 的 8 个 Step 与 spec §3.3 的 7 键 schema，确认 `data/ts-baseline.json` 与 `data/ts-migration-budget.json` 的字段名。
4. 采样基线：对 `output/**/*.md`（19 份）逐个 `Get-FileHash -Algorithm SHA256`，连同 `tests`=1584、`testFiles`=80、`sweepHits`（跑 `node scripts/dev-workflow/checks/scope-sweep.mjs --json` 求和）、`asAnyCount`（`rg -c 'as any' src`）、`dataMjsAllowlist`（4 条）写入 `data/ts-baseline.json`。
5. 就 A-1 拿到用户确认后再改 `tsconfig.json` 与 `package.json` 的 `engines`。

## 开场话术

读 `docs/handoffs/2026-11-28-ts-migration.md`，按交接词继续：按 plan 实施 `src/` 全量 `.mjs` → `.ts`，从 T0 护栏开始。注意：先确认 A-1 运行方式（默认直跑 `.ts` + `engines >= 22.18`），并决定当前 2 个未提交的 docs 修改是提交还是保留。
