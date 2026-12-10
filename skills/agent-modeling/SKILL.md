---
name: agent-modeling
description: 把 agent 需求文档（新席）或现有卡面（存量席）拆成模型 JSON，再由确定性渲染产出 output/agents/<seat>.md 的七阶建模流程；新增与修改 agent 都走这里，在分支上产出模型改动与预览，不手写卡面。当用户要「新增 agent / 修改 agent / 给某席建模 / 修改职责或权限 / 校验模型等价」时使用。Do not use for 评测席卡质量（走 light-review-panel）、起草规则（走 rule-modeling）。
---

## 依赖

需要 retro-skills 仓库：`verify` / `render` / 生成命令都在仓库根执行，读 `data/docgen/models/agents/` 的模型与引擎。本技能目录不含项目脚本，拷走单独使用时这些命令不可用（缺依赖须报错，不得静默降级）。

# agent-modeling：卡面 ↔ 模型

把一份 agent 需求文档（或存量卡面 `output/agents/<seat>.md`）拆成 `jsons/<seat>/index.json`，再用引擎渲染出 `output/agents/<seat>.md`；拆解中的每个缺口都要落到可判字段，落不下就回退改文案。

算子 / 定义 / 索引 / 值形态的契约见 `modeling-conventions` 的 [model-contract.md](../modeling-conventions/references/model-contract.md)；本技能不复制这几类清单。

预演（成立条件无数据）走 probing-with-mvp，不在此复制方法。

## 适用边界

- 输入是需求文档（新席）或现有卡面（存量席）；新增与修改同一条链路。
- `output/agents/*.md` 不手写，正式卡面由 docgen 生成（见「硬约束」）。
- 只改渲染器代码 → 直接改 `src/docgen/models/agents/render/`，不走建模流程。

## 七阶流程

按 `references/grammar-gaps.md` 的拆解算子执行，每一阶做完核对门，门不过停在本阶：

| 阶 | 做什么 | 门（不过即停） |
|---|---|---|
| P0 归位 | 判断这句话属于哪个维度 | 归不进任何维 → 它不属于 agent，下沉到 skill |
| P1 拆解 | 句 → 子句 → 要素 → 叶子 | 拆不动的叶子必须标 `NeedTranslate` 或 `NeedDef`，不许留自由字符串 |
| P2 定义 | 抽象谓词用「属加种差」展开 | 给不出定义 → 交人，不许自造 |
| P3 判据化 | 属性落成 `observable[]` + `verify` | 落不到字段 → 回 P2 |
| P4 重写 | 用要素重述文案 | 新文案必须能反推回同一判据 |
| P5 验证 | 负例必失败、渲染字节不变、命令可判 | 任一不成立 → 回 P3 |
| P6 收口 | 卡面零手写逻辑，文案由引擎出 | 还有手写逻辑 → 未收口 |

字段键、`extends` / 浅合并、展开顺序见 `references/model-schema.md`；权限三维见 `references/permissions.md`。

## 与引擎的接口

引擎在 `data/docgen/models/agents/`（本 skill 只调用，不复制实现）。

```powershell
# 以下命令在仓库根（含 package.json 的那一层）执行
node scripts/agent-modeling/lib/verify.mjs <model.json>
node scripts/agent-modeling/lib/render.mjs <model.json>
```

参数（`--ref` / `--shared` / `--allow-no-baseline` / `--out`）、返回状态与退出码以 `node scripts/agent-modeling/lib/verify.mjs --help` / `node scripts/agent-modeling/lib/render.mjs --help` 为准；本文不抄参数表。

落正式卡面走仓库根 `node src/docgen/builders/cli.ts generate --kind agent --name <seat>`；`output/agents/*.md` 禁止手写。

状态词：`EQUIVALENT` = 有 `_baseline` 且展开后与基线相等；`CHECKS_PASS` = 显式 `--allow-no-baseline` 时无基线只过校验码；`FAIL` = 有码。缺基线默认 exit 1（不静默降级）。`--shared` 会真正替换共享层参与展开与比对。

退出码：`verify` 无码且（若给 `--ref`）等价 → 0，否则 1；`render` 成功 → 0，抛错 → 1。逐码含义与复现手法见 `references/checks.md`。

## 硬约束

1. **变更走 git 分支，不建草稿区**：新增 / 修改 / 批量新增 agent 一律开分支（如 `agent/<seat>`），在分支上直接改 `jsons/<seat>/index.json` 并登记 `SEAT_ORDER` + `SEAT_POLICY`；`verify` + `gate` + `npm run check`（交付节点）末行 `check 全部通过` 后合并（出处：MAP3 §3 映射表；全量理由：改了门禁自身 `scripts/check-all.mjs`）。禁止手写 `output/agents/**`；正式卡面由 docgen 生成，不设独立草稿目录。
2. **共用建模约束**：按 `modeling-conventions` 的六条执行（模型唯一源 / 语义落字段 / 不改引擎 / 同域一份模型 / 判例一正一反 / 改完跑三件），缺一条不合格；本技能不复述正文。通用判据见 [decomposition.md](../modeling-conventions/references/decomposition.md)。
3. **派生文本由引擎出**：`outputFormat.checks[].text`、`checkCriteria.summary` 禁止手写；手写会报 `OUTPUT_TEXT_HANDWRITTEN` / `TitleDrift`。
4. **描述与段结构走节点树**：`seat.description` 必须是节点树且 `schemaVersion: 2`（`parts` 模板已退场，缺版本即 `UNKNOWN_VERSION`）；段结构写在 `sections.<段名>`，布局只给 Markdown 形式、算子只取值出句，模型里不放裸字符串。

## 做完核对（缺一不合格）

1. 跑 `verify.mjs`，首行含 `EQUIVALENT`，退出码 0。
2. 跑 `render.mjs`，`preview.md` 生成且 `## ` 段顺序与现役卡一致。
3. 若本席已建模，加 `--ref` 指向现模型，首行含 `REF_EQUIVALENT`。
4. 跑 `node src/docgen/builders/cli.ts generate --kind agent --name <seat>` 落 `output/agents/<seat>.md`，再跑 `npm run agents:check` 退出 0。

## 参考文件

- `references/grammar-gaps.md`：八类语法部件、缺口四元组、四型断点、四态终止。拆解前按它判定叶子态，产出「缺口四元组清单」。
- `references/checks.md`：校验码全集与每码的最小复现。校验失败时按码定位，产出「码 → 修法」对照。
- `references/model-schema.md`：模型键与展开规则。写新模型前按它列键，产出完整键表。
- `references/permissions.md`：权限三维与 `permissionGroups`。动权限前按它核对三维，产出与 `seat.artifacts` 一致的写清单。
- `references/tpl-model-interpreter.md`：模板 / 模型 / 解释器的分层判据。改模板或往渲染层加逻辑前，按它对每句判「骨架 / 判定 / 数据」，产出「句子 → 层」对照；判不出的句子删掉，不得留自由字符串。
- 标题 / 判据词约束（建模场景）：见 `assertion-quality`（跨技能只引用技能名）；给判据、清单条目、禁令、字段起名时按它的标题约束执行，产出「标题断言词 → 可观测算子」对照。本节不复制正文。
