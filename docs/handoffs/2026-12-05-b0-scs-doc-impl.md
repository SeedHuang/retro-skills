# Session 交接：retro-skills → B0 开工（scs `doc` 命令组 + 本仓放置配置 + 四门）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-12-05 14:27（Asia/Shanghai） |
| 项目根 | `d:\Seed\retro-skills`（跨仓只读/改写 `d:\Seed\skill-common-script`） |
| HEAD | `a7994666`（`docs(skills/writing-prd): add demo code archive guidance and update PRD process`）；工作树：`M docs/reports/review/2026-12-05-docs-placement-scs-flow/delivery-audit.md`（表格列数修正）+ `?? docs/handoffs/2026-12-05-b0-scs-doc-impl.md`（本交接词自身），两处均未提交 |
| 验证基线 | typecheck 0 错误（`src` 下 184 个 `.ts` 全被 tsc 收录）；`npm run check` 末行 `check 全部通过`，`# tests 1757 / # pass 1755 / # fail 0`，全仓测试文件 193、`src/**` 92（基线 66）；`npm run doc:name` → `命名检查通过（docs）`（14:26:19–14:27:33 实跑） |
| 继任自 | 无（本任务首份 handoff；`docs/handoffs/2026-12-04-prose-scan-t0.md` 属另一任务，不构成链条） |
| 状态 | 可直开工（1 个开放问题见「开放问题」节，不阻塞 T0 编码） |

## 项目定位

`d:\Seed\retro-skills` —— 规则 / 技能 / agent 角色卡的载体仓库：正文用 markdown，结构用 `data/docgen/models/**` 的 JSON 模型，产物由 `src/docgen` 生成，仓库自检靠 `scripts/check-all.mjs`（`npm run check`）与跨仓 CLI `scs`。

## 现状

- 已完成：PRD 定稿（Q-1…Q-18）；testcase 105 条（P43 / N30 / B32）；spec 走满 3 轮评审且 P0/P1 清零；plan 走满 3 轮审计且第 3 轮放行；`writing-prd` 的 demo 归档步骤已改（即 HEAD 那次提交）。
- 验证证据：见元信息表『验证基线』（单源，勿在此重复）。
- 提交状态：PRD（`docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/{index.md,demo-code.md}`）、testcase、spec、plan、delivery-audit **均已包含在 HEAD `a7994666`**（`git ls-tree -r HEAD --name-only` 可查）；`delivery-audit.md` 的表格修正未提交，由下一 session 决定是否随 T0 一起提交。
- 工作树异常：除上述两处外无其它改动；`tmp/check-out.txt` 为本次 `npm run check` 的完整日志（`tmp/` 被 gitignore，不属受控件）。另：`.session/reviews/2026-12-05-docs-placement-spec/round-check.md` 被 `.gitignore:12`（`.session/`）忽略，**审计原文不在 git 里**，只在本地磁盘。

## 过程记录

- `docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-testcase.md` §8（SDET 三轮评审意见，435 行起；每轮带「计数」行，可核对轮次与 P0/P1/P2 数）
- `docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md` §13 评审修订记录（4 行：初稿 + 3 轮补丁，逐行写「改哪 / 为什么」）
- `docs/reports/review/2026-12-05-docs-placement-scs-flow/delivery-audit.md`（plan 三轮审计：放行结论在第 3 轮节末）
- `.session/reviews/2026-12-05-docs-placement-spec/round-check.md`（spec 三轮审计原文，先读尾部；**已被 gitignore**）
- 历史交接词：无同任务前序

## 本次任务

执行 plan 的 **T0（= PRD 的 B0 批）**：在 scs 仓新建 `doc` 命令组（`init` / `name` / `new` / `tree` / `rename` / `migrate`），在本仓落 `doc-placement.json`，跑通 B0 四门。后续 T1…T8 依次为迁移、删面、两个新技能、删旧 command、迁 D19、收口 `writing-prd`。流程：testcase（已闭环）→ spec（已闭环）→ plan（已放行）→ **实现阶段 T0 → T8**；起点：**T0 Step 1**。

## 范围依据

- 要读（按顺序）：
  - `docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md` **第 23–37 行**（T0 全节：Files / Step 1–7 / 验收）；全局约束在第 11–21 行。
  - `docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md` **§11.2.1–§11.2.5（第 320–406 行）**（命令契约 / 退出码 / `--json` 包络 / 配置模型 / 门禁文案 / 文案字面表）与 **§11.3.2（第 428 行起）**（B1 步骤，T0 之后要用）。
  - `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` **§1–§5**（`doc.ts` / `doc.test.ts` / `program.ts` / `registry.ts` / `doc-placement.json` 的基线代码，718 行全文）。
  - scs 仓：`src/commands/json-envelope.ts`（信封单源）、`src/program.ts` 第 24–27 行（命令注册顺序）、`src/registry.ts`（`check skills` / `check observable` 的 META 形态样板）。
- 勿重做：PRD 的两个文件、testcase、spec、plan、delivery-audit 的内容结论；`skills/writing-prd/SKILL.md` 的 demo 归档步骤（HEAD 已含，属 T8 的「核验」而非新增）。

## 开放问题

1. `delivery-audit.md` 的表格修正（1 处 `M`）由谁提交、何时提交？推断：随 T0 Step 1 的「登记本任务」小提交一起提交即可——它是审计产物的格式修正，不影响任何判据（依据：plan 第 13 行把登记笔定义为唯一例外提交，且该文件已随 HEAD 入库，修正只是修 `[markdown]` 门）。请用户：确认。

## 既定约束（不要重新讨论、不要重新选型）

- `--json` 输出对齐 scs 既有 `jsonEnvelope`（多行、`code` 字符串、结果在 `data` 下）——出处：spec §11.2.2 与 TC K-3（用户已裁 U-1 选 ①）。
- `skipRefPaths` 只写在本仓 `doc-placement.json`，**不进** scs `DEFAULT_CONFIG`——出处：spec §9 A2（守 scs R11：默认值不得指向具体仓布局）。
- 迁移（T1）必须先于门禁（T2）——出处：PRD `index.md:295`。
- 本任务档位 = 全量档、N=3——出处：PRD `:126-128` 与 spec 头部。
- 设计期不落实现（T0 之前不建实现文件）——出处：PRD Q-16。
- specs / plans / handoffs 保持单文件 + `YYYY-MM-DD-` 前缀，只有 `docs/prd` 与 `docs/research` 改「目录 + index.md」——出处：PRD `:110` 的 7 条 rules。
- 不新建 `writing-handoffs`——出处：PRD Q-8。
- 不更新 eval 答案键 `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`——出处：spec §9 A16（冻结基准）。

## 遗留裁决与留观项

- P2 未采项（spec §13 第 4 行）：`check-skill-criteria.test.mjs` 需按 `rg` 全量清点、门禁「`[doc-tree]` 只出现一次」缺判定命令、`docs/guide/skills/README.md` 的 22 处需逐处改 —— 来源：spec §13 第 4 行 + plan T2；收敛时机：T2 施工时。
- `check-skill-criteria` 门在 T2 后空转（0 个 model，输出 `0 条 / 绿 0 / 红 0` 仍算通过）—— 来源：spec §8 风险 3；收敛时机：下次需要给新技能建判据数据时。
- eval 答案键所述「15 个技能目录」已与现场 16 个不符 —— 来源：spec §9 A16；收敛时机：下次触碰该 eval 数据集时。

## 开工前先做

1. `git status --short`（应只有 `M docs/reports/review/2026-12-05-docs-placement-scs-flow/delivery-audit.md`）与 `git log -1 --format="%h %s"`（应为 `a7994666`）；再跑一次 `npm run doc:name` 确认基线（输出含 `命名检查通过`）。
2. 读 plan 第 11–37 行（全局约束 + T0 全节），把 T0 的 Step 1 先做掉：建 `docs/devworkflows/20261205113623-docs-placement-scs-and-testcase-first-flow/`、写 `current.json` 条目、提交登记笔、**之后**再记 `$base`。
3. 读 spec §11.2.1–§11.2.5（第 320–406 行），把六条命令的入参 / 退出码 / 文案字面抄成对照表再动手写代码。
4. `cd d:\Seed\skill-common-script`，读 `src/program.ts:24-27` 与 `src/registry.ts` 的既有 META，确认注册与 META 的书写形态后再落 `doc.ts`。
5. 确认 scs 仓可 `npm run build` + `npm i -g .`（`npm run check` 与门禁都走 PATH 上的 `scs`）。

## 开场话术

```text
读 docs/handoffs/2026-12-05-b0-scs-doc-impl.md，按交接词继续：执行 plan 的 T0（B0：scs doc 命令组 + 本仓 doc-placement.json + 四门）。
```
