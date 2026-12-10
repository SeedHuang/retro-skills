---
name: modeling-conventions
description: Use when 建立或修改 rule / agent / skill 的模型（需求文档 → 模型 JSON → 渲染产物），需要按共用六条自查：模型唯一源、语义落字段、不改引擎、同域一份模型、判例一正一反、改完跑三件。Do not use for 具体拆解流程（走 agent-modeling / rule-modeling）、载体正文怎么写（走 carrier-conventions）、能力评测（走 rule-eval）。
---

# 建模共用约束

## 依赖

需要 retro-skills 仓库：文档里的 `node src/` / `node scripts/` 命令都在仓库根执行，拷走单独使用时不可用。

模型契约（类型家族 / 算子注册表 / 定义结构 / 索引 / 值形态）见 [model-contract.md](references/model-contract.md)；正文不复制这四类清单。

- 失败码含义与修法 → [conclusions.md](references/conclusions.md)
- 判例（一正一反） → [examples.md](references/examples.md)

只做一件事：给出 `agent-modeling` / `rule-modeling`（以及后续 skill 建模）共用的六条自查。解构与拼装的通用判据见 [decomposition.md](references/decomposition.md) 与 [assembly.md](references/assembly.md)，各载体差异见 [carriers.md](references/carriers.md)。

## 六条（缺一条不合格）

1. **模型是唯一源**：产物（`output/agents/*.md`、`output/rules/*.md`）只由渲染器生成，手写产物 = 不合格。
2. **语义必须落字段**：每个约束落到 `field` / `op` / `probe`（agent 为 `observable[]`）；落不下就记 `NO_OPERATOR`，不许留自由字符串。呈现结构（标题、列表前缀、表格竖线）不写进模型，交给布局节点；模型的正文一律是布局节点 + 逻辑节点的节点树。
3. **不改引擎**：渲染 / 校验逻辑只有一份；要改先改引擎，再回本流程。
4. **同域只留一份模型**：同一判据不得在第二个数组或技能里重复定义；要解释就挂在原判据上。
5. **判例必须一正一反**：至少一条 `expect: pass`、一条 `expect: fail`（agent 为负例必失败）。
6. **改完必跑三件**：生成 / 一致性检查、门禁、`npm run check:impact`（提交节点）；三者 exit 0 才算完（出处：MAP3 §3 映射表）。

「写前三问」、每条的核对动作与检查命令：按 `references/modeling.md` 执行。读完必须产出「句子 → 字段」对照与三条命令输出，二者缺一不合格。

## 出口

出口：`NO_OPERATOR`（匹配不到算子）与 `NO_CARRIER`（句子没有承载物）；新增算子或新增码一律先走评审，不就地改。

## 跨技能引用

只写技能名，不写对方内部路径；按 `carrier-conventions` 的引用纪律核对。

## 验证

1. 本仓跑 `node scripts/common/checks/check-model-prose.mjs` → `check-model-prose ok` 且 exit 0；参数以 `--help` 为准。
2. 第 6 条的三条命令输出留在本轮记录里（命令见第 6 条，本行不重复）；
3. 判例文件里 `pass` 与 `fail` 两类都在且都跑过。
