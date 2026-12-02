# 算子验收文档

> 用途：验收时核对「算子总量 / 基础原语口径 / 本批新增 / 存放位置」。
> 数据时点：2026-12-02｜数据来源：`src/docgen/models/shared/operators.ts`、`output/registry/index.json`
> 关联：PRD `docs/prd/20261202093627-logic-vs-noun/index.md`；台账 `docs/devworkflows/20261202082906-task8-section-migration/gate-record.md`

## 1 口径声明（先读）

本文档有两类数字，必须分开看：

| 类型 | 来源 | 可信度 |
|---|---|---|
| **机器数**：算子总数、判定 / 文本分类、族与域分布、索引条数 | 直接读算子表与索引，可命令复算 | 可直接用于验收 |
| **人工初判**：基础原语归类（八类） | 按算子名与语义手工归类 | 仅作过渡；`primitive` 字段落地后作废（PRD §10 第 7 条） |

## 2 总量与分布（机器数）

| 维度 | 数量 | 复算方式 |
|---|---|---|
| 算子总数 | **65** | `output/registry/index.json` 的 `families.operator.entries.length` = 65 |
| 判定类 | 42 | `node -e "…OPERATORS…"` → `kind {"judge":42,"text":23}` |
| 文本类 | 23 | 同上 |
| 族分布 | rule 18 / agent 42 / both 5 | 同上 |
| 域分布 | scalar 10 / array 23 / record 31 / command 1 | 同上 |

复算命令（仓库根执行）：

```powershell
node -e "import('./src/docgen/models/shared/operators.ts').then(m=>{const a=Object.entries(m.OPERATORS);const c=(f)=>{const o={};for(const[,v]of a){const k=f(v);o[k]=(o[k]||0)+1}return o};console.log('total',a.length);console.log('kind',JSON.stringify(c(v=>v.kind)));console.log('domain',JSON.stringify(c(v=>v.domain)))})"
```

## 3 基础原语统计口径

### 3.1 定义

基础原语 = 只回答**一个是非问题**、且能指向取值的判定算子。它不属于组合算子，也不是「一句话一个算子」的整句陈述。

### 3.2 算法

```
原语数 = 判定类算子 − 组合算子 − 待处置算子
       = 42 − 4 − 5
       = 33
```

三类互斥的判定规则：

| 类 | 判定规则 | 数量 |
|---|---|---|
| 基础原语 | 回答单个是非问题，且形状落在八类之一 | **33** |
| 组合算子 | 只连真值，不产出新判定（`allOf` / `anyOf` / `oneOf` / `not`） | 4 |
| 待处置 | 多职责、条件与结果耦合、或领域特例，须先拆分再归类 | 5 |

### 3.3 八类归属（初判）

| 类型 | 数量 | 算子 |
|---|---|---|
| 比较 | 9 | `eq` `gt` `gte` `lt` `lte` `matches` `textMatches` `fieldsEq` `fieldNeq` |
| 区间 | **0** | —（整类缺失，「从 10 行至 20 行」只能写散文） |
| 集合 | 7 | `containsAny` `notContains` `startsWithAny` `includesAll` `includesAny` `setSubset` `coversAll` |
| 存在 | 9 | `nonEmpty` `fieldNonEmpty` `fieldEmpty` `fieldMissing` `allExist` `lineExists` `lineAbsent` `refExists` `fieldTrue` |
| 计数 | 3 | `countEq` `countGte` `distinctGte` |
| 枚举 | 2 | `fieldEnumIn` `fieldNotIn` |
| 时序 | **0** | —（整类缺失，「先…后…」只能写散文） |
| 范围 | 3 | `quoteInLine` `eachCarries` `eachHas` |
| 合计 | **33** | 与 §3.2 一致 |

### 3.4 组合与待处置清单

| 类 | 算子 | 说明 |
|---|---|---|
| 组合（4） | `allOf` `anyOf` `oneOf` `not` | 语义是「且 / 或 / 只能其一 / 否定」，不含业务名词 |
| 待处置（5） | `notForbiddenCommand` | 六个参数，同时做解析、判冲突、给默认值（PRD E2 要求拆分） |
| | `whenEq` `whenEmpty` | 条件与结果（`then`）耦在一个节点，外层无法组合（PRD E3） |
| | `workKind` `reviewKind` | 领域特例，先判是否可并入枚举类 |

## 4 文本类算子（23）

| 承载物 | 数量 | 清单 |
|---|---|---|
| 承载逻辑（需重写） | **17** | `timingPhrase` `dispatch` `dispatchReview` `seatDescription` `checklistTable` `neverItems` `outputFormatBody` `escalationSteps` `escalationAftermath` `boundaryText` `triggerPhrases` `respondentBrief` `readingBrief` `occasionBrief` `sdetBrief` `ruleTriggerLine` `ruleObligationsBlock` |
| 名词类（可保留） | **6** | `toolsList` `outputsItems` `ruleTitle` `ruleGlossBlock` `ruleMetaBlock` `fieldValue`（须限制为名词字段） |

## 5 新增算子列表

### 5.1 本批（Task 8 相关）

| 批次 | 提交 | 新增算子 | 状态 |
|---|---|---|---|
| Task 0 接线 | `0a4101bd` | **0**（只改段函数与度量，不动算子表） | 已完成 |
| Task 1 `boundary` 迁移 | `dd82da24` | **1**：`boundaryText`（文本类，零参数） | **待回滚**（PRD Q1 裁定删段） |

回滚后本批净新增 **0**。

### 5.2 关联批次（本 PRD 评审对象的上游）

| 批次 | 新增 | 状态 |
|---|---|---|
| 算子组合能力（上游 plan Task 4） | 4 个组合算子：`allOf` `anyOf` `oneOf` `not` | 已交付 |
| ref 键迁移 | 0（只改引用形状） | 已交付 |

## 6 存放位置与查看方式

| 要看什么 | 位置 / 命令 |
|---|---|
| 算子定义（唯一源） | `src/docgen/models/shared/operators.ts`（`RULE_TABLE` + `AGENT_TABLE` + `PILOT_TABLE` + `COMPOSE_TABLE` 合并为 `OPERATORS`） |
| 可读清单 | `output/registry/index.json` 的 `families.operator.entries`（65 条） |
| 索引重建 / 校验 | `npm run index:write` / `npm run index:check` |
| 结构门（登记与参数） | `node scripts/common/checks/check-doc-nodes.mjs` |
| 判定算子夹具 | `data/docgen/registry/operator-cases.json`；`npm run ops:freeze`（42 个判定算子） |
| 审计视图（待建） | `output/registry/operator-audit.json`（PRD §10 第 4 条；spec 落地前不存在） |
| 产物里用了哪些 | `output/registry/attribution.json`（句 → 段 / 算子） |

## 7 已知偏差与待办

| # | 事项 | 影响 | 去向 |
|---|---|---|---|
| 1 | `primitive` 字段未落地，八类归属是人工初判 | 「33」不能当机器数 | PRD §10 第 7 条；spec 落地后由 `operator-audit.json` 重算 |
| 2 | `boundaryText` 待回滚 | 文本类逻辑项 17 → 16 | 执行 PRD Q1 |
| 3 | 区间 / 时序 / 通用范围三类为空 | 相关事实只能写散文 | PRD X3 批次 |
| 4 | 5 个待处置算子未拆 | 组合时形状不匹配 | PRD X2 批次 |
