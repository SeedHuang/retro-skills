# retro-skills 过期逻辑清理（PRD）

> **状态**：草案（待评审）
> **创建**：2026-11-29 16:31:17
> **来源**：本轮对话（用户与主 agent，2026-11-29）。起因是清理 `docs/bak/rules` 与 `bak_skill` 时发现：归档的 6 个文件里，3 个是测试快照（合理），另 3 个是没人读的孤儿，却被 `npm run check` 里的自我对账代码养着。用户据此提出：**先固化这条结论，再全仓排查同类「过期且没人用」的逻辑**。
> **适用范围**：`d:\Seed\retro-skills` 的 `src/`、`scripts/`、`skills/`、`data/` 中「检查/守卫/CLI」类代码与其被检对象。
> **回答目标**：把「什么算过期逻辑」的判定标准、已确认的处置清单、以及后续排查与确认机制固定下来；回答「哪些代码可以删、依据是什么、谁来复核」。
> **不适用**：`scripts/` 转 TS（已由 TS PRD 定案）；`output/` 生成物内容；行为语义与退出码的变更。

---

## 0 已裁结论

| 编号 | 决定 | 备注 |
|---|---|---|
| U-1 | 判定标准 = **活对象原则**：一条检查必须对着「运行时真有人读」或「生成流程真会写」的对象；否则视为过期逻辑 | 用户原话：检查一个不是某生效 skill 一部分的文件，「检查了一个寂寞」 |
| U-2 | 归档的 3 个测试快照收进 `docs/testRefFiles/`，视为 testcase 的一部分，保留 | 已于 `41c7975b` 落地，附 README 说明清单与纪律 |
| U-3 | `execution-matrix` 中「执行力度/归桶/模式表/评级/共享项台账」整条链判定为过期逻辑，**待删** | 见 §2 |
| U-4 | `check-agent.ts` 保留：它检查的是 `output/agents/*.md`（AI 席真正在用的角色卡），属活产物 | 保留其 36 条测试 |
| U-5 | 删除前必须有 **SDET + 审计** 两方确认「没找错」；结论落本 PRD 附录 | 用户要求 |
| U-6 | 本 PRD 只记录与判定，不直接改行为；实施另出计划 | — |

---

## 1 事实基线（已取证）

### 1.1 归档 6 个文件的真实状态

| 文件 | 真实读者 | 判定 |
|---|---|---|
| `docs/testRefFiles/dev-workflow-mainline.md` | `dev-workflow-rule.test.ts`、`dev-workflow-files.test.ts` | 测试快照，保留 |
| `docs/testRefFiles/spec-testcase-gate.md` | `migrate.test.ts`（逐字节黄金基线） | 测试快照，保留 |
| `docs/testRefFiles/observable-criteria.md` | `check-observable.test.mjs` | 测试快照，保留 |
| `src/execution-matrix/carriers/rule-inspector-criteria.md` | 仅 `check-buckets.ts` / `check-pattern-table.ts` / `shared-items.ts` 的自我对账 | 孤儿，待删 |
| `src/execution-matrix/carriers/skill-authoring-convention.md` | 同上 | 孤儿，待删 |
| `src/execution-matrix/carriers/no-git-write.md` | 仅 `pattern-table.md:9` 的 `文件:行号` 锚点 | 孤儿，待删 |

### 1.2 被判为过期的链（证据）

| 对象 | 证据 | 结论 |
|---|---|---|
| 执行力度 ①–⑨ / X1–X3 的评分 | 属外部 CLI `scs check rules` 的扩展组；本仓无任何代码实现评分 | 本仓这份是**镜像** |
| 现役 rule 评测是否用它 | `skills/rule-eval/references/legacy-scoring.md:12,16-21`：执行力度列为「扩展组」，且「不能当主判据，也不能当及格门槛」 | 现役评测不用 |
| `pattern-table.md` / `rate.ts` | `rate.ts` 无业务 import（仅自身测试）；`package.json` 无 `rate` 命令 | 评级空转 |
| `check-buckets.ts`（rule/skill 面）+ `shared-changes/` | 唯一读者是自身测试与 `check-all` ②.6 段；产出仅影响 check 红绿 | 自我对账 |
| `criteria.md`（A/B/C 15 项） | `check-agent.ts` 只在注释里引用，不读文件；`skills/` 0 处引用；A3–A7 逻辑已硬编码在代码里 | 无人读的说明书 |
| AI 判的那半（A1/A2/B1–B4/C 组） | 落位 `data/quality/.inspector-annotations.json`，但无任何活技能指示谁判谁写；只有测试写 | 无人执行 |

### 1.3 判据出处

- `docs/testRefFiles/*` 与 `src/execution-matrix/*` 的迁移见提交 `41c7975b`、`650b4f92`。
- 「执行力度属外部评分扩展组」见 `skills/rule-eval/references/legacy-scoring.md:5-21`。

---

## 2 处置清单

### 2.1 待删（U-3）

| 对象 | 连带 |
|---|---|
| `src/execution-matrix/carriers/`（3 文件） | — |
| `src/execution-matrix/pattern-table.md` | 模式表守卫、`rate.ts` 与其测试 |
| `src/execution-matrix/rate.ts` + `rate.test.ts` | 4 条测试 |
| `src/execution-matrix/check-pattern-table.ts` + `.test.ts` | 10 条测试 |
| `src/execution-matrix/check-buckets.ts` + `.test.ts` | 16 条测试 |
| `src/execution-matrix/shared-changes/`（守卫 + `changes.md` + 测试） | 4 条测试 |
| `src/execution-matrix/shared-items.ts` | — |
| `src/execution-matrix/criteria.md` | 机器判据仍在 `check-agent.ts` |
| `scripts/check-all.mjs` ②.6 段调用、`src/index.ts` 两个导出、`data/scope-sweep/keywords.json` 中指向 `carriers/` 的 scope | 漏改会让 check 红 |

预计影响：`# tests` 1564 → 约 1530。

### 2.2 保留（U-4）

`src/execution-matrix/check-agent.ts` + `check-agent.test.ts`（36 条）：检查对象是 `output/agents/*.md`，属活产物。

---

## 3 待排查：其他过期逻辑

### 3.1 排查方法（按活对象原则）

对每个「检查/守卫/CLI/常量表」问三句，任一为否即怀疑过期：

1. 被检对象是运行时被读或被生成流程写的吗？
2. 除自身测试外，还有活代码/活技能引用它吗？
3. 它的产出（finding / 退出码）会改变别的行为，还是只改变 check 红绿？

线索优先级：无人调用的 CLI → 只被自身测试 import 的模块 → 只服务镜像的守卫 → 注释里写着「过渡态 / 阶段 X 收口 / 临时」但一直没收口的机制。

### 3.2 排查结论

> 待填（每发现一条按 §2 格式记录：对象 / 证据 / 判定 / 处置 / 影响）

---

## 4 确认机制（U-5）

| 角色 | 任务 | 产出 |
|---|---|---|
| SDET | 复核每条「过期」判定是否会误删：找出被忽视的调用方、隐性依赖、边界场景 | 逐条 `确认 / 推翻 / 存疑` + 理由 |
| 审计（reviewer-audit） | 复核过程与证据：判定是否有出处、处置是否有遗漏、影响估算是否可复算 | 逐条核对表 + 放行结论 |

两方结论均落本 PRD 附录；出现「推翻」的条目从 §2 删除并记录原因。

---

## 5 风险

| 风险 | 说明 | 处置 |
|---|---|---|
| 误删活对象 | 某模块被外部工具或未入仓脚本调用 | 删除前用 SDET + 审计双确认；分批提交，单批可 revert |
| 计数下降引误解 | 删除带来 `# tests` 下降 | 在每批提交信息与本 PRD 记明下降原因与条数 |
| 判据丢失 | `criteria.md` 的 A/B/C 口径随文件删除而消失 | 机器判据已在 `check-agent.ts`；AI 判的那半若以后要用，重写为活技能的自检清单，不复活本文件 |

---

## 附录 A：SDET 复核结论

> 待填

## 附录 B：审计核对结论

> 待填
