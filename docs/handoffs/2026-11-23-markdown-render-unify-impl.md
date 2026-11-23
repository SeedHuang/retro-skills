# Session 交接：retro-skills → Markdown 生成层统一（实现执行）（2026-11-23）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-11-23 17:55（Asia/Shanghai） |
| 项目根 | d:\Seed\retro-skills |
| HEAD | 34ba2fe8e40b836295847997b1f9d98ce08ebd8c；工作树：1 项修改（`docs/superpowers/plans/current.json`）+ 5 项未跟踪（PRD 目录、spec、testcase、plan、审计报告目录） |
| 验证基线 | `npm run check`：tests 1226 / pass 1224 / fail 0 / skipped 2；markdown 683 文件 / 3091 表；末行 `check 全部通过`。`npm run check:plans`：6 份（进行中 3 / 已完成 3 / 受阻 0）/ fail 0（17:54–17:55 实跑） |
| 继任自 | 无（本任务首份 handoff） |
| 状态 | 可直开工（0 个阻塞开放问题） |

## 项目定位

d:\Seed\retro-skills —— 规则 / 技能 / 议会资产仓库；`tools/docgen/render/` 是 rule 与 agent 投影的共享渲染层，`scripts/` 下是评测与门禁脚本，`npm run check` 是仓库级总门禁。

## 现状

- 已完成：PRD（`docs/prd/20261123170927-markdown-render-unify/index.md`，通过 `npm run doc:name` 与 `npm run check`）；spec（含 §12 D1–D11 裁定）；testcase（69 例：正 33 / 负 11 / 边界 25）；plan（10 个 Task）；交付审计 5 轮，最终 P0/P1/P2 = 0/0/0；`current.json` 已登记 `markdown-render-unify`（进行中）。
- 验证证据：见元信息表『验证基线』（单源，勿重复）。
- 提交状态：上述 1 修改 + 5 未跟踪全部未提交；是否 commit 由用户决定，本 session 未 commit。
- 工作树异常：无（`git status --porcelain` 输出与上一条逐项一致；无临时 `tmp/` 残留）。

## 过程记录

- 交付审计（先读尾部，含 5 轮结论与 P2 处置）：`docs/reports/review/2026-11-23-markdown-render-unify/delivery-audit.md`
- 需求源：`docs/prd/20261123170927-markdown-render-unify/index.md`（§1 背景、§5 修复清单 M1–M11、§6 扫描器、§7 AC1–AC8、§9 实施顺序、§10 开放问题）
- spec：`docs/superpowers/specs/2026-11-23-markdown-render-unify-design.md`（§2 契约、§4 修复清单、§4.1 逐字节面、§6 扫描器、§7+§12.2 失败面、§8 AC1–AC10、§12 D1–D11）
- testcase：`docs/superpowers/specs/2026-11-23-markdown-render-unify-design-testcase.md`（§5 用例正文、§6 总表 69 例、§7 覆盖账、§8 两处易错点）
- plan：`docs/superpowers/plans/2026-11-23-markdown-render-unify.md`（Global Constraints、Task 1–10、验收对照）
- 清单：`docs/superpowers/plans/current.json`（`markdown-render-unify` 条目，第 47–55 行）
- 历史交接词：无（同目录 `2026-11-23-rule-eval-state-probe-impl.md` 属另一任务，不构成继任链）

## 本次任务

按 plan 执行 Markdown 生成层统一的实现；流程：Task 1 View 层扩展 → Task 2 `md-table` 委托 → Task 3 `rule-cross` → Task 4 `rule-report-index` → Task 5 `rule-report` 8 表 → Task 6 `rule-questions` → Task 7 `renderObservation` → Task 8 `ledger.renderTemplate` → Task 9 扫描器与接线 → Task 10 全量回归；起点：Task 1。

## 范围依据

- 要读：plan 的「Global Constraints」「文件结构」「Task 1–10」「验收对照」；spec §2（API 契约）、§4.1（逐字节面）、§6（扫描器）、§7（失败面）、§8（AC）、§12（D1–D11）；testcase §8（分隔行风格、尾换行/空行两处易错点）；PRD §5（M1–M11）、§6（机器检查）。
- 勿重做：spec、testcase、plan、delivery-audit、`current.json` 登记——这五件已定稿并通过审计，本轮只写代码与测试。

## 开放问题

无阻塞项。非阻塞项见「遗留裁决与留观项」。

## 既定约束（不要重新讨论、不要重新选型）

- 只扩展 `tools/docgen/render/index.mjs`，不新建模块、不引第三方序列化库 —— 出处：PRD §2 非目标 3；spec §1.4。
- `renderBlocks` 与既有 8 种块行为不变；5 份 rule 投影、3 份 ledger assets、`renderObservation` 输出逐字节不变 —— 出处：spec §4.1。
- `table` 缺省 `sep='compact'`；**表头与数据行恒为 `| x | y |`，`sep` 只影响分隔行** —— 出处：spec §2.2 + §12 D8。
- `md()` 不自动插空行；`renderDocument([]) === ''` —— 出处：spec §2.4 + §12 D1。
- `md-table.renderTable` 保持 `spaced` 且坏参仍抛 `IntakeError(exitCode 2)`；`tableLines` 必须用 `toLines`，不得在 `md-table.mjs` 再写 `trimEnd().split` —— 出处：spec §2.5 + §12 D10。
- `checks.mjs` 不得保留 `'|---'` 字面量；open 段先无条件 `'', MD_OPEN_SECTION, ''`，`doc.open` 为空仍走 `MD_NONE` —— 出处：spec §12 D11。
- M6 独立 golden 用 `tools/observation-check/golden.test.mjs`，比较口径与该测试的 `checkRendered` 归一化一致 —— 出处：spec §12 D9。
- 扫描器：导出 `scanText` / `scanFiles`，CLI 支持 `--root`；`scanned===0` exit 1；allowlist 每项必须带 `reason`；`bak_skill/` 不整体跳过 —— 出处：spec §6 + §12 D3/D6 + §12.1。
- 不迁移 M8 `run-pilot`、M12 `sections.mjs`、M13 `observation-check/render.mjs`、M9–M11 `bak_skill/**`、外部仓 `scs` —— 出处：spec §4 + §12.1。
- 不 commit / push / 建分支，除非用户明确说“提交” —— 出处：plan「Global Constraints」最后一条。

## 遗留裁决与留观项

- `{raw}` 单元格长期保留 —— 来源：审计 P2-10（接受）；spec §9 R1；收敛时机：后续产品决策时再补 spec。
- M12 `sections.mjs` 迁移需同批更新 agent baseline —— 来源：spec §4 M12；收敛时机：另立 baseline 更新单。
- M13 `observation-check/render.mjs` 属 S2 历史副本，删除/迁移走 S2 修订 —— 来源：spec §4 M13。
- `scs`（`D:\Seed\skill-common-script`）是否同步同一套块/表接口 —— 来源：PRD §10 最后一条；收敛时机：跨仓另立 PRD。
- 分隔行风格差异（`|---|` vs `| --- |`）已由 `sep` 冻结，不再作为风险讨论 —— 来源：spec §12 D8、审计 P0-1 已闭合。

## 开工前先做

1. `git status --porcelain`：确认与元信息表「工作树」逐项一致（1 修改 + 5 未跟踪），不要清理或回退这些文件。
2. 读 `docs/superpowers/plans/2026-11-23-markdown-render-unify.md` 的「Global Constraints」与「Task 1」，再读 spec 的 §2 与 §12。
3. 复跑基线：`npm run check`（应为 tests 1226 / pass 1224 / fail 0）与 `npm run check:plans`（6 份 / fail 0）。
4. 读 `tools/docgen/render/index.mjs` 与 `tools/docgen/render/render.test.mjs`，确认 `renderBlocks` 与 5 份投影断言现状。
5. 读 testcase §8「两处易错点专项」，避免把 `md-table` 改成紧凑分隔行或给 `renderBlocks` 加尾换行。

## 开场话术

读 docs/handoffs/2026-11-23-markdown-render-unify-impl.md，按交接词继续：按 plan 从 Task 1 开始实现 Markdown 生成层统一（函数化 View），先跑 `npm run check` 复核基线。注意：本轮只写代码与测试，未提交的 spec/testcase/plan/审计报告不要改动，也不要自行 commit。
