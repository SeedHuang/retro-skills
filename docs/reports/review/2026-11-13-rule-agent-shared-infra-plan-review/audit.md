# rule / agent 共用基建 · 计划门（②→③）审计

- 对象：`docs/superpowers/plans/2026-11-13-rule-agent-shared-infra.md`（HEAD `3bbb671`）；对照 spec v3、testcase v5（75 条）、PRD v0.4、`docs/devworkflows/20261113211416-rule-agent-shared-infra/gate-record.md`
- 角色：reviewer-audit（过程与证据审计；只读，不运行命令）
- 结论：**可进 ③**（P0 = 0；P1 = 9，均为非阻断项；已按结论追加 `②→③` 行）
- 适用范围：plan 是否新增判据/放宽 A1–A10、Task 0–12 与 spec §3–§9 及 testcase 的承接、任务可执行性、A1/A2 护栏与回滚、账本签字分离与锚点、M3/M4 风险前置
- 回答目标：判定 plan 能否作为 ③ 段执行依据；只列阻断项与非阻断项，不改 plan/spec/testcase/代码
- 数字取数命令：`(Select-String -Path docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design-testcase.md -Pattern '^\| TC-').Count` = 150（矩阵 75 + 明细 75）；与 plan:12 的「75 条」一致
- 查无记录：无（plan 有 13 个 Task、testcase 75 条、spec §3–§9 与 A1–A10 均查到对应锚）

## P0（阻断）

| # | 问题 | 证据（plan:line + spec 锚） |
|---|---|---|
| — | 未发现 P0：plan 无 `## 新增设计决策`，无新增判据或放宽 A1–A10；Task 0–12 与 spec §3–§9 的骨架、M1/M3/M4 顺序均有落点 | `plan:15-26`（Global）、`plan:61-375`（Task 0–12）；`spec:38-531` |

## P1（非阻断，应修）

| # | 问题 | 证据（plan:line / 其他锚） |
|---|---|---|
| P1-1 | **testcase 75 条的覆盖映射不完整**：Task 0 未列 TC-68；Task 6/7/10 未列 TC-71/72；Task 2 把 TC-74 写成「load 侧」，但 TC-74 是 `verifyModel` 的 `type===null` 短路（应归 Task 5） | `plan:61-88`（Task 0）、`plan:174`（TC-74 归 load）、`plan:251,270,329`；`tc:103`（TC-68）、`tc:106`（TC-71）、`tc:107`（TC-72）、`tc:109`（TC-74）；`spec:191` |
| P1-2 | **M4 调用点清单漏 `builders/agents/test/rule-render.test.mjs`**：Task 12 Step 2 列举了 `render.test.mjs` 但未列该 agent 测试；spec §5.3 明确列它 | `plan:354-360`；`spec:302` |
| P1-3 | **M3 外部 scs 发布未写成硬前置**：Task 11 Step 1 只说「改 scs…发布后记录」，未写「未发布则停在 M2」；spec §10 要求该停点 | `plan:333-340`；`spec:542-543` |
| P1-4 | **每任务 A1 护栏未逐任务落步骤**：Global 要求每任务 `check-frozen --agents`，但 Task 2/3/4/5/7/8/9/10/11 的 Step 只跑测试/check-all，未显式跑 `--agents`；A1 回归可能被漏 | `plan:18`；`plan:166-170,189,207,226,267,281,304-308,324-326,341-345` |
| P1-5 | **Task 1 的 A5 验证不完整**：`--cases` 传入冻结文件 `rule-cases.json` 是自比（spec §8.2 A4 要求传 gate 实际 JSON）；且 Task 1 未跑 `--scores`，A5 冻结件未在 M0 验证 | `plan:126-135`；`spec:501`（A4/A5）、`spec:480-490`（契约） |
| P1-6 | **Task 12 把 `②→③` 签字放在 M4 之后**：Step 5 在实现收口时才追加 ②→③，阶段顺序倒置；本次已按计划门追加，Task 12 应只追加 ③ 实现行 | `plan:371-375`；PRD `:176`；本报告 `:1-10` |
| P1-7 | **Task 8/10/11/12 缺 `Interfaces` 段**：Task 0–7、9 有 Files/Interfaces/验证/提交；8/10/11/12 只有 Files/步骤，未写消费/产出接口，执行粒度不齐 | `plan:274-283`（Task 8）、`plan:315-329`（Task 10）、`plan:333-348`（Task 11）、`plan:352-375`（Task 12） |
| P1-8 | **回滚范围不完整**：Rollback 只 restore `tools scripts package.json skills rules`、clean `infra` 与 `models/rules`，未覆盖 Task 1 的 `docs/reports/...`、新 `builders/cli.mjs`、`models/agents/kind.mjs` 等未跟踪产物；失败后可能残留 | `plan:379-383`；`plan:33-57`（File Structure） |
| P1-9 | **gate-record ② 行锚点只指向章节标题**：`audit.md#L136` 是「第 3 轮复核」标题，结论在 `#L139`；`sdet.md#L204` 是标题，结论在 `#L208`；可追到章节但非结论行 | `gate-record.md:10`；`docs/reports/review/2026-11-13-rule-agent-shared-infra-spec-review/audit.md:136,139`；同目录 `sdet.md:204,208` |

## 已核无问题项

- **无新判据**：全文无 `## 新增设计决策`；`plan:25` 明确「任何判据分歧回 spec §12 先裁决，本文件不新造判据」；未发现放宽 A1–A10 的措辞。
- **主覆盖**：Task 1 冻结 A1–A5；Task 2–5 六模块；Task 6 agent kind；Task 7 统一入口；Task 8 A8 夹具；Task 9 M1 rule + 最小 `gate --kind rule --json`；Task 10 M2 A6/A7/A9/A10；Task 11 M3 原子迁移；Task 12 M4 收口；A1–A10 均有任务落点（见 `plan:90-375`）。
- **关键顺序**：M1 最小 gate 在 `plan:287-311`；M3 单提交 `git mv` 在 `plan:333-346`；M4 旧链入 bak 在 `plan:352-375`；与 spec §9 一致。
- **A1/A2 护栏落点**：Global `plan:18-20`、Task 1 `plan:129-135`、Task 6 `plan:247-248`、Task 9 `plan:304-308`、Task 12 `plan:368`；A2 义务 13/34/整行均有 `check-frozen` 命令。
- **旧链可用性**：`plan:23` 明写 M4 前 `builders/rules/**` 保持可用、不删不改语义；新代码不得 import bak。
- **账本分离**：gate-record ① 行为主 agent 申报/用户签字；② 行为主 agent、senior-sdet 申报/审计签字，无自签；② 锚点见 P1-9（属锚点精度问题，已列入 P1 表）。
- **testcase 计数**：75 条、矩阵+明细 150 行；与 plan:12 一致。

## 结论

- **可进 ③**。P0 = 0；P1 = 9，均为覆盖/执行粒度/流程顺序/回滚范围/锚点类非阻断项；不影响 plan 作为 ③ 段执行依据。
- 计划门签字：已在 `gate-record.md` 追加 `②→③` 行（申报人 主 agent；签字人 审计（reviewer-audit）；结论「过 —— plan 覆盖 A1–A10，可进 ③」）；未改 ①、② 行。
- 建议在 ③ 开工前顺手修 P1-1/P1-2/P1-3/P1-6，其余可在执行中补。
