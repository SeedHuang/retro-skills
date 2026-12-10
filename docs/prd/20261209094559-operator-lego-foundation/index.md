# 算子乐高地基（PRD）

> **状态**：草案（待评审）
> **创建**：2026-12-09 09:45:59
> **来源**：用户原话「从语义理解 可扩展性 我指的是像乐高那样使用算子 以表达正确意义上来讲 哪个方向更好」「按这个方案来，先执行 A 清理，再规划 B 的乐高地基」；上游裁定 `docs/superpowers/specs/2026-12-08-core-rollout-design.md` 的 D-15（连接语义由结构承载）
> **适用范围**：仓库 `d:\Seed\retro-skills`、分支 `master`（HEAD `afd6cbed`）下的 `src/docgen/models/shared/**`、`data/docgen/models/**`、`scripts/common/checks/**`；不覆盖 `skills/` 与 `docs/`
> **回答目标**：要不要给渲染算子加「组合能力 + 语义类型系统」，让句框与列举可拼装？现状为什么不够、乐高化的收益与代价各是什么、按什么批次落地？
> **不适用**：不覆盖 agent 席位内容与 rule 卡文案本身的设计；不覆盖 `output/` 产物排版；不覆盖 `skills/` 下技能判据；不覆盖 `join` 删除（D 批已完成）

---

## 0 结论摘要（已裁 / 待裁）

| 编号 | 议题 | 裁定 | 前置 / 备注 |
|---|---|---|---|
| Q-1 | 组合能力的形态 | **已裁（A）**：参数值允许「算子节点」（`{ op: 'phraseList', args: {...} }`），引擎递归求值 | 能力已存在：`args.ts:12` 有 `opNode`/`opNodeList`，`walk.ts:145` 已递归；深度上限 `args.ts:40` `MAX_DEPTH = 32` |
| Q-2 | 语义类型系统落在哪 | **已裁（A）**：算子注册表加输入/输出语义类型字段（AND 列表 / OR 列表 / 文本 / 对象集合），生成前静态校验 | 可挂在现有 `carries`/`judgedBy` 旁（`operators.ts:139`） |
| Q-3 | 模型是否表达组合 | **已裁（A）**：不表达，模型只给 `ref`/`path`，组合关系写在算子侧 | 与 PRD `20261208171501-core-rollout/index.md:76` 一致 |
| Q-4 | 迁移范围 | **已裁（A）**：只迁 `sdetBrief` / `readingBrief` / `occasionBrief` 三个句式算子 | 三算子各 1 席使用（1.3 表） |
| Q-5 | 新旧算子兼容策略 | **已裁（A）**：新旧并存一个版本，产物 sha 逐席相等后才删旧 | 需 14 席 sha 清单作出口 |
| Q-6 | 校验失败时的行为 | **已裁（A）**：构建期判红（非 0 退出），不做运行期降级 | 与六器「默认阻断」一致 |

一句话结论：要做。组合能力已经存在，缺的是语义类型与句式零件化；按 Q-1…Q-6 的 A 方案推进。

## 1 事实基线

### 1.1 现状：组合能力已经存在，不是从零建

| 项 | 值 | 取数方式 |
|---|---|---|
| 参数类型已含算子引用 | `opNode` / `opNodeList` | `src/docgen/models/shared/args.ts:12` 原文 `| 'literal' | 'opNode' | 'opNodeList'` |
| 递归求值已实现 | args 里的算子节点与旧式 children 走同一条递归 | `src/docgen/models/shared/walk.ts:145` 原文 `// 子节点：\`args\` 里的 opNode / opNodeList 与旧式 \`children\` 走同一条递归，各带自己的 origin` |
| 深度上限 | 32，越限报 `DEPTH_EXCEEDED` | `args.ts:40` 原文 `export const MAX_DEPTH = 32`；`args.ts:78` 原文 `if (depth > MAX_DEPTH) return [\`DEPTH_EXCEEDED:${path}\`]` |
| 组合算子 4 个 | `allOf` / `anyOf` / `oneOf` / `not` | `src/docgen/models/shared/operators.ts:1520` 起 `const COMPOSE_TABLE`；`:1521` 原文 `allOf: composeOp('allOf', 'all', { of: { type: 'opNodeList', required: true } }, (_a, ctx) => joinKids(ctx, '且'), allJudge),`；`:1522` `anyOf`、`:1523` `oneOf`、`:1528` `not` |
| 连接符固定（写死在算子里） | `且` / `或` | `operators.ts:1503` 原文 `const joinKids = (ctx: RenderCtx, sep: string): string => kidTexts(ctx).join(sep)`；调用点 `:1521`（`且`）/`:1522`（`或`） |
| 组合已被真实使用 | 5 个数据文件 | `rg -l '"(allOf|anyOf|oneOf)"' data/ --glob "*.json"` → `data/docgen/registry/operator-cases.json`、`data/docgen/models/skills/designing-testcase-first.json`、`data/docgen/models/agents/jsons/_shared.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/index.json`、`…/understanding/leaves.json` |

### 1.2 现状：缺的是语义类型，不是组合能力

| 项 | 值 | 取数方式 |
|---|---|---|
| 算子已有「承载 / 判据」声明 | `carries` / `carriesWhat` / `judgedBy` | `operators.ts:139` 原文 `judgedBy?: string[]`；`:703` 原文 `group: 'render', carries: 'logic', carriesWhat: '触发时机', judgedBy: ['trigger:timing'],` |
| 没有输入 / 输出语义类型 | 无 `in` / `out` 类型字段 | `rg -n "carries|judgedBy|inType|outType" src/docgen/models/shared/operators.ts` 只回 `carries`/`judgedBy` 两类 |
| 组合校验只看形状不看语义 | 只校 `op` 是否存在、args 类型与深度 | `args.ts:77`–`:92` 的 `checkOpNode` |
| 后果 | 句框算子可以吃任意子节点，「文本吃判定值」这类错配不会红 | 由 1.4 的实例说明 |

### 1.3 现状：句式算子仍是单体

| 项 | 值 | 取数方式 |
|---|---|---|
| `logic-carrier` 算子总数 | 24 | `rg -c "textReason: 'logic-carrier'" src/docgen/models/shared/operators.ts` → `24` |
| 三个句式算子各 1 席使用 | `sdetBrief`（`senior-sdet`）、`readingBrief`（`evidence-reader`）、`occasionBrief`（`reviewer-audit`） | `node -e` 遍历三席 `seat.description` 的 `op` → `sdetBrief` / `readingBrief` / `occasionBrief` |
| 零使用算子 | `triggerPhrases` | `rg -o '"triggerPhrases"' data/docgen/models/agents/jsons --glob index.json` → `0` 命中 |
| 列举逻辑重复 | 「前段顿号 + 末位或」的切片逻辑出现 2 处 | `rg -c "slice\(0, -1\)\.join\('、'\)" src/docgen/models/shared/operators.ts` → `2` |

### 1.4 背景与根因

- **痛点**：每加一种句式就要新造一个算子，句框和列举在同一段 render 里绑死；想复用「列举」，只能复制整段。
- **已发生的成本**：D 批后 `occasionBrief` 与 `triggerPhrases` 各自持有同一段「前段顿号、末位或」逻辑（1.3 的 2 处重复），`sdetBrief` / `readingBrief` 又各写一份 `phrases.join('、')`。
- **为什么现在做**：D 批把连接符移出数据（`FORM_IMPL_IN_DATA : 0`），算子成了唯一形态源。此时不把列举抽成零件，下一次新句式仍会复制这段逻辑，单源会被稀释，而且现有检查器查不出「逻辑重复」。
- **不做的后果**：句式算子数随需求线性增长，每加一种组合多一份复制；语义错配（文本位置塞判定值）只能靠人读。

**上游一致性核对**：
- 与 D-15（连接语义由结构承载）一致，无冲突；本 PRD 不重开 `join` 判据。
- 与产物 PRD `20261208171501-core-rollout/index.md:76`（模型只含 `path` / `join` / `tailKind` / `refs` / `routeTo`）一致：Q-3 裁定模型不表达组合。
- 与 core-rollout V-13a 的关系：D 批已归零，本 PRD 不重开。
- 冲突项：`triggerPhrases` 是零使用算子，与「单源」目标相悖；已落 §7 遗留（处置待定，不在本 PRD 删除）。
- 系统升级核对（2026-12-10）：`master` 的检查器账本 / 指纹升级只新增 `data/fingerprint-inputs.json`（`{commands:["scs","git","node"], envs:[]}`），未改 `src/docgen` 与 `data/docgen`；本 PRD 的事实基线仅 `operators.ts` 行号漂移（`COMPOSE_TABLE` 1541→1520、`allOf` 1542→1521、`joinKids` 1524→1503、`OPERATORS` 1563→1542），已按实测更新，结论不变。`writing-prd` 技能同期只改了「定稿前一次」的措辞，流程骨架未变。

## 2 目标与非目标

**目标**

1. **每个渲染算子声明输入 / 输出语义类型**：注册表里每个算子带 `in` / `out`（如 `文本` / `AND 列表` / `OR 列表` / `判定值` / `对象集合`），缺声明的算子在生成前判红。
2. **组合错配在生成前判红**：往「只吃文本」的位置塞一个「产出判定值」的算子，构建期非 0 退出，且首行给出错配路径。
3. **三个句式算子拆成零件**：`sdetBrief` / `readingBrief` / `occasionBrief` 各自拆成「句框」与「列举」两类零件；拆完后 14 席产物逐席 sha 相等（D 批已变的 2 席除外）。
4. **列举逻辑单一来源**：「前段顿号 + 末位或」的切片逻辑从 2 处降为 1 处（`rg -c "slice\(0, -1\)\.join\('、'\)"` 从 `2` 变 `1`）。
5. **不新增连接符参数**：延续 D 批 D-5，算子 args 里不出现 `join` / `joiner` / `lastJoiner` / `sep` / `separator` / `glue`。

**非目标**

- 不做运行期降级：校验失败一律构建期红，不做「渲染时告警并回退旧路径」。假设：回退路径会让类型系统失效，收益为负。
- 不让模型表达组合：模型仍只给 `ref` / `path`，组合关系写在算子侧。假设：模型一旦能写组合，形态会回流进数据，违反 PRD `index.md:76`。
- 不重写 `COMPOSE_TABLE` 的四个组合算子（`allOf` / `anyOf` / `oneOf` / `not`）：它们已是「一个算子一种逻辑 + 连接符写死」的范式，本 PRD 只给它们补类型声明。
- 不删除零使用算子 `triggerPhrases`：处置留 §7 遗留，由用户单独裁。假设：删除属独立清理，混进本批会让产物 diff 归因变复杂。
- 不改 14 席卡面文案：除 D 批已批准的 2 席变化外，本 PRD 要求产物零 diff。假设：句式拆零件只改实现路径，不改渲染结果。
- 不做可视化编排 / 自定义 DSL：假设：当前需求只到「零件可组合 + 类型可判」，配置层不在本期。
- 不覆盖 `skills/` 与 `docs/`：这不是本 PRD 的对象（头部「不适用」已声明）。

## 3 技术方案

### 3.1 方案 A：<待填>

<待填：做法 / 改动面 / 取舍>

### 3.2 方案 B：<待填>

<待填：做法 / 改动面 / 取舍>

**推荐**：<待填：选哪个 + 理由>

**外部设计文档指针**（凡本 PRD 不复制流程 / 算法时必填；只贴文件不合格）

| 要看什么 | 读哪一节 |
|---|---|
| <待填> | <待填> |

## 4 落地顺序

| 批次 | 内容 | 出口判据 | 回滚 |
|---|---|---|---|
| B0 | <待填> | <待填> | <待填> |

## 5 功能与验收（可机判）

### 5.1 功能映射

| # | 功能 | 验收项 | 批次 |
|---|---|---|---|
| 1 | <待填> | V-1 | B0 |

### 5.2 验收判据

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | <待填> | <待填：命令 + 期望输出 / exit code> |

## 6 风险与对策

| 风险 | 触发场景 | 对策 |
|---|---|---|
| <待填> | <待填> | <待填> |

## 7 已裁结论与遗留

**已裁（2026-12-09，用户）**

| 编号 | 结论 |
|---|---|
| Q-1 | 允许「算子节点」作为参数值，引擎递归求值（已有 `opNode` / `opNodeList`，深度上限 32） |
| Q-2 | 算子注册表加输入 / 输出语义类型，生成前静态校验 |
| Q-3 | 模型不表达组合，组合关系只写在算子侧 |
| Q-4 | 只迁 `sdetBrief` / `readingBrief` / `occasionBrief` |
| Q-5 | 新旧算子并存一个版本，产物 sha 相等后删旧 |
| Q-6 | 校验失败构建期判红，不做运行期降级 |

**遗留待确认**

1. `triggerPhrases` 零使用算子的处置（删 / 留 / 合并）——待 B 批次盘点后由用户裁定。
2. 语义类型枚举的完整清单（除 AND 列表 / OR 列表 / 文本 / 对象集合外是否还要「判定值」「引用」）——待 §3 方案定稿时一并给出。

## 附录 A 预先设计的 demo 代码与模板（参考）

> 无预先设计代码 / 原型时写「不适用」。

不适用（本 PRD 目前无预先设计代码；若后续在讨论中产出原型，再补 `demo-code.md`）。
