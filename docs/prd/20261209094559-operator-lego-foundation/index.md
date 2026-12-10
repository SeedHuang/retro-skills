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
| 组合已被真实使用 | 4 个数据文件 | `rg -l 'allOf|anyOf|oneOf' data/ --glob "*.json"` → 5 个文件，其中 `…/understanding/leaves.json` 的唯一命中是 `"path": "assert[0].allOf[0]"` 字符串值、不是键，排除后得 4 个：`data/docgen/models/skills/designing-testcase-first.json`、`data/docgen/models/agents/jsons/_shared.json`、`data/docgen/registry/operator-cases.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/index.json` |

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
| `logic-carrier` 算子总数 | 23 | `rg -c "textReason: 'logic-carrier'" src/docgen/models/shared/operators.ts` → `23`；`rg -c "logic-carrier"` 为 `24`，多出的 1 行是 `:122` 的类型别名 `type TextReason = … | 'logic-carrier'`，不是算子 |
| 三个句式算子各 1 席使用 | `sdetBrief`（`senior-sdet`）、`readingBrief`（`evidence-reader`）、`occasionBrief`（`reviewer-audit`） | `node -e` 遍历三席 `seat.description` 的 `op` → `sdetBrief` / `readingBrief` / `occasionBrief` |
| 零使用算子 | `triggerPhrases` | `rg -o '"triggerPhrases"' data/docgen/models/agents/jsons --glob index.json` → `0` 命中 |
| 列举逻辑重复 | 「前段顿号 + 末位或」的切片逻辑出现 2 处 | `rg -c "slice\(0, -1\)\.join\('、'\)" src/docgen/models/shared/operators.ts` → `2` |

### 1.4 现状：产物里已知的语义歧义

| 产物 | 原文 | 判断 | 取数方式 |
|---|---|---|---|
| `output/agents/reviewer-audit.md:3` | 「当议会评审需要过程标准核对、轮际对账或交付审计」 | 同 `:10`（description 行同样带歧义） | `rg -n '[^。｜]{0,24}、[^。｜]{0,24}或' output/agents` |
| `output/agents/senior-sdet.md:3` | 「为 PRD、spec 设计并编写测试用例…，或为 rule 出理解度题，或…」 | 同 `:10`，层级混用不算歧义 | 同上 |
| `output/agents/reviewer-audit.md:10` | 「当议会评审需要过程标准核对、轮际对账或交付审计」 | **确定歧义**：可读成「三选一」，也可读成「前两项并列 + 一个可选项」 | `rg -n '[^。｜]{0,24}、[^。｜]{0,24}或' output/agents` |
| `output/agents/senior-sdet.md:10` | 「为 PRD、spec 设计并编写测试用例…，或为 rule 出理解度题，或…」 | 不算歧义：顿号在对象层、「或」在动作层，层级不同 | 同上 |
| `output/rules/evidence-before-conclusion.md:16` | 「写明仓库、分支或目录」 | 轻微：语境可消解为三选一，但字面仍可两读 | `rg -n '[^。｜]{0,24}、[^。｜]{0,24}或' output/rules` |

范围界定：以上是**已发现**的；其余产物既未被证明清晰，也未被证明不清晰，因为当前没有判据去判（`AMBIGUOUS` 码尚不存在）。

补充：`reviewer-audit` 那句在**数据侧**结构是清楚的（三个 trigger 的数组 + `occasionBrief` 的 OR 语义），缺的是「OR 类型声明」。所以它不是拆错了，是「差一个类型声明来锁死读法」。输出字面与目标态相同，但现状是「碰巧对」，目标态是「被证明对」。

### 1.5 背景与根因

- **痛点**：每加一种句式就要新造一个算子，句框和列举在同一段 render 里绑死；想复用「列举」，只能复制整段。
- **已发生的成本**：D 批后 `occasionBrief` 与 `triggerPhrases` 各自持有同一段「前段顿号、末位或」逻辑（1.3 的 2 处重复），`sdetBrief` / `readingBrief` 又各写一份 `phrases.join('、')`。
- **为什么现在做**：D 批把连接符移出数据（`FORM_IMPL_IN_DATA : 0`），算子成了唯一形态源。此时不把列举抽成零件，下一次新句式仍会复制这段逻辑，单源会被稀释，而且现有检查器查不出「逻辑重复」。
- **不做的后果**：句式算子数随需求线性增长，每加一种组合多一份复制；语义错配（文本位置塞判定值）只能靠人读。

**上游一致性核对**：
- 与 D-15（连接语义由结构承载）一致，无冲突；本 PRD 不重开 `join` 判据。
- 与产物 PRD `20261208171501-core-rollout/index.md:76`（模型只含 `path` / `join` / `tailKind` / `refs` / `routeTo`）一致：Q-3 裁定模型不表达组合。
- 与 core-rollout V-13a 的关系：D 批已归零，本 PRD 不重开。
- 冲突项：`triggerPhrases` 是零使用算子，与「单源」目标相悖；已落 §7 遗留（处置待定，不在本 PRD 删除）。
- 与 research 结论 6（`docs/research/20261206122747-json-schema-modeling-and-operators/index.md:29`）一致：结论要求「碎片算子与多句算子都会让一句失去唯一承载者」，本 PRD 的拆零件因此要求整句仍由句框算子承载，列举算子只作子节点。
- 与 research 结论 12（同文件 `:35`）一致：「复合算子由基础算子组成，必须能展开成『取值 / 逻辑 / 布局』链；展开后出现字面内容即越界」，本 PRD 的类型声明与「可展开」校验同向。
- 与 research 结论 14（同文件 `:37`）**不一致**：结论 14 主张「连接符必须进数据」，本 PRD 主张由结构承载、字形归算子。边界已在该文件 §5（`:315`）追加：结论 14 的证据来自「同一算子 + 给/不给连接词参数」对照，未测「结构区分连接语义」的路径；本 PRD 取该结论「由算子或参数提供」半句，不取其「必须进数据」强版本。
- 系统升级核对（2026-12-10）：`master` 的检查器账本 / 指纹升级只新增 `data/fingerprint-inputs.json`（`{commands:["scs","git","node"], envs:[]}`），未改 `src/docgen` 与 `data/docgen`；本 PRD 的事实基线仅 `operators.ts` 行号漂移（`COMPOSE_TABLE` 1541→1520、`allOf` 1542→1521、`joinKids` 1524→1503、`OPERATORS` 1563→1542），已按实测更新，结论不变。`writing-prd` 技能同期只改了「定稿前一次」的措辞，流程骨架未变。

## 2 目标与非目标

**目标**

1. **每个渲染算子声明输入 / 输出语义类型**：注册表里每个算子带 `in` / `out`（如 `文本` / `AND 列表` / `OR 列表` / `判定值` / `对象集合`），缺声明的算子在生成前判红。
2. **组合错配在生成前判红**：往「只吃文本」的位置塞一个「产出判定值」的算子，构建期非 0 退出，且首行给出错配路径。
3. **三个句式算子拆成零件**：`sdetBrief` / `readingBrief` / `occasionBrief` 各自拆成「句框」与「列举」两类零件；拆完后 14 席产物逐席 sha 相等（相对 B1 前基线，即本批允许 0 席变化）。
4. **列举逻辑单一来源**：「前段顿号 + 末位或」的切片逻辑从 2 处降为 1 处（`rg -c "slice\(0, -1\)\.join\('、'\)"` 从 `2` 变 `1`）。
5. **不新增连接符参数**：延续 D 批 D-5，算子 args 里不出现 `join` / `joiner` / `lastJoiner` / `sep` / `separator` / `glue`。
6. **判据对全部载体通用**：类型声明与四码挂在 `OPERATORS` 上，agent、rule 与将来的 skill 共用同一套校验，不各写一份。
7. **语义正确性分三级且有独立判据**：算子级（单测锁输入输出）、组合级（类型匹配）、原意级（黄金样本 + 冷读抽检），三级不互相替代。

**非目标**

- 不做运行期降级：校验失败一律构建期红，不做「渲染时告警并回退旧路径」。假设：回退路径会让类型系统失效，收益为负。
- 不让模型表达组合：模型仍只给 `ref` / `path`，组合关系写在算子侧。假设：模型一旦能写组合，形态会回流进数据，违反 PRD `index.md:76`。
- 不重写 `COMPOSE_TABLE` 的四个组合算子（`allOf` / `anyOf` / `oneOf` / `not`）：它们已是「一个算子一种逻辑 + 连接符写死」的范式，本 PRD 只给它们补类型声明。
- 不删除零使用算子 `triggerPhrases`：处置留 §7 遗留，由用户单独裁。假设：删除属独立清理，混进本批会让产物 diff 归因变复杂。
- 不改 14 席卡面文案：除 D 批已批准的 2 席变化外，本 PRD 要求产物零 diff。假设：句式拆零件只改实现路径，不改渲染结果。
- 不做可视化编排 / 自定义 DSL：假设：当前需求只到「零件可组合 + 类型可判」，配置层不在本期。
- 不覆盖 `skills/` 与 `docs/`：这不是本 PRD 的对象（头部「不适用」已声明）。
- 不管语用层：语气、强调、修辞、省略不在本期范围。假设：本期目标是「语义可判、可核」，语用属另一类需求，混进来会让判据不可机判。

## 3 技术方案

两个方案是包含关系：A 是 B 的前置。

### 3.1 方案 A：只声明类型，不改数据

**做法**：给算子注册表加输入 / 输出语义类型，组合时做静态匹配。

```ts
export type SemType = 'text' | 'andList' | 'orList' | 'judge' | 'refList'

export interface SemSpec {
  argsIn?: Record<string, SemType>   // 参数名 → 期望类型
  out: SemType
}
```

- `operators.ts` 给相关算子补 `argsIn` / `out`：`capabilityAction.argsIn.objects = 'andList'`、`occasionBrief.argsIn.path = 'orList'`、`allOf.out = 'andList'`、`anyOf.out = 'orList'`。
- `args.ts` 的 `checkArgs` 取子节点 `out` 与父参数 `argsIn` 比对：精确匹配通过；`text` 接受列表（列表可退化为文本）；反向不成立。
- 新增 `check-semantic-types.mjs`：扫全部算子，缺 `out` 报 `TYPE_MISSING`；组合处不匹配报 `TYPE_MISMATCH`。
- 契约卡 `contracts/agent/duty.md` 加「语义类型」栏，与代码同源。

**改动面**：新增 `sem.ts`、`operators.ts` 的 **B0 声明集合**（`COMPOSE_TABLE` 4 个 + `sdetBrief` / `readingBrief` / `occasionBrief` + 它们引用的子节点算子，共约 10 个；不要求 101 个算子全部声明，未覆盖项记 §7 遗留 6）、`args.ts` 匹配函数、1 个检查器 + 测试、1 行契约。

**取舍**：不动 14 席数据，产物零 diff。但 `TYPE_MISMATCH` 判别力有限（现有显式组合只 4 个文件），`reviewer-audit` 那处歧义抓不到。

### 3.2 方案 B：A + 列表节点化 + 三算子拆零件

**做法**：类型不再由参数表达，而由节点身份表达。

```jsonc
// 并列
"objects": { "op": "objectList", "args": { "of": ["PRD", "spec", "plan"] } }

// 择一
"objects": { "op": "choiceList", "args": { "of": ["引用件", "对话记录"] } }
```

- `objectList.out = 'andList'`，`choiceList.out = 'orList'`；类型写在身份里，不写参数，延续 D-15「参数不能改语义」。
- 三个句式算子拆零件：整句仍由一个句框算子承载，列举算子只作它的子节点，避免 research 结论 6 警告的「一句话失去唯一承载者」。
- `reviewer-audit` 的 `seat.triggers` 迁成 `choiceList`：这才是歧义句的真正来源（`occasionBrief` 读 triggers，不读 `objects`）；`duty.action.objects` 只承载并列。
- 渲染按 `out` 类型选字形：`andList` 用 `、`，`orList` 用「前段顿号、末位或」；歧义不再靠排版猜。

**改动面**：A 全部 + 11 席多元素 `duty.action.objects` 迁成 `objectList`（3 席单元素保持数组）+ 1 席 `seat.triggers` 迁成 `choiceList` + 消费面 + 产物前 / 后 sha 清单。

**取舍**：判别力完整，能把 `reviewer-audit` 的歧义句从「碰巧对」变成「被类型证明」（字形不变，产物 0 席变化）；代价是 11 + 1 席数据迁移与逐席 sha 比对。注意：本批目标是「证明」而非「消除」歧义，改字形会改语义。

**推荐**：B，分两步落地（先 A 后 B）。理由：A 单独就有价值（缺声明判红、零件有类型），B 才把「文字靠碰巧」变成「文字由类型决定」；先 A 可以用最小代价拿到第一层判据，再决定是否继续 B。

**外部设计文档指针**

| 要看什么 | 读哪一节 |
|---|---|
| 组合能力现状（`opNode` / `walk` / `COMPOSE_TABLE`） | 本文 §1.1；`src/docgen/models/shared/args.ts:12`、`walk.ts:145`、`operators.ts:1520` |
| 建模六步判定与依据 | 本文 §3.3；research `index.md` 结论 2（`:25`）、结论 12（`:35`）、§5 未验证假设（`:315`） |
| 四码定义与正负例 | 本文 §5.2 |
| 拆零件不得碎片化的约束 | research `index.md:29`（结论 6「碎片算子与多句算子都会让一句失去唯一承载者」） |

### 3.3 判定序列（建模侧，四步）

1. **归位**：这句话属于触发 / 动作 / 能力 / 边界 / 产出。
2. **该不该拆**：换席测试（换一个席还成立吗）+ 删除测试（删了会丢判定吗）。
3. **可判测试**：能转成 id / 枚举 / 数字 / 引用吗；转不了就转成可观测阈值，或删。
4. **承载匹配**：按句子结构找算子（并列 / 择一 / 组合 / 单值）；匹配不到报 `NO_OPERATOR`，新增算子走评审。

依据：research `:22`（换席 / 删除测试）、`:25`（建模四步）、`:33`（客观性测试）、`:35`（归属三种）。

## 4 落地顺序

| 批次 | 内容 | 出口判据 | 回滚 |
|---|---|---|---|
| B0 | 方案 A：B0 声明集合的类型声明 + 组合匹配 + `check-semantic-types` | `TYPE_MISSING : 0`；`npm run check` exit 0；14 席产物 sha 全等 | 单 commit 回滚，不动数据 |
| B1 | 方案 B：11 席多元素 `objects` 迁 `objectList` + 1 席 `triggers` 迁 `choiceList` + 三算子拆零件 | `objectList` 11 席、`choiceList` 1 席；14 席 sha 全等（相对 B0 后）；`AMBIGUOUS : 0`（**仅限本项目已迁移面**：11 席 objects + 1 席 triggers；rules 侧未类型化，见 §7 遗留 7） | 回滚 B1，B0 保留 |
| B2 | 歧义样本转正 + 冷读抽检 | `reviewer-audit` 的 `seat.triggers` 被类型判据判为 `orList`（证明，不改字形）；冷读 ≥ 7/8 作为观测项，不作阻断门 | 回滚 B2 |

## 5 功能与验收（可机判）

### 5.1 功能映射

| # | 功能 | 验收项 | 批次 |
|---|---|---|---|
| 1 | 每个算子声明输入 / 输出语义类型 | V-1 | B0 |
| 2 | 组合处类型不匹配即红 | V-2 | B0 |
| 3 | 缺声明即红 | V-3 | B0 |
| 4 | 列表类型由节点身份表达 | V-4 | B1 |
| 5 | 歧义句由类型证明（字形不变） | V-5 | B1 |
| 6 | 三算子零件化且产物受控 | V-6 | B1 |
| 7 | 冷读抽检（非必过门） | V-7 | B2 |

### 5.2 验收判据

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | B0 声明集合（4 组合 + 3 句式 + 子节点算子，约 10 个）全部有 `out` | `node scripts/common/checks/check-semantic-types.mjs` → 首行 `TYPE_MISSING : 0`，exit 0 |
| V-2 | 往 `text` 位置塞 `judge` 算子必红 | 副本注入 1 处 → `TYPE_MISMATCH : 1`，exit 1 |
| V-3 | 删一个 `out` 必红 | 副本删 1 处 → `TYPE_MISSING : 1`，exit 1 |
| V-4 | 列表已节点化 | `rg -l '"op": "objectList"' data/docgen/models/agents/jsons --glob index.json` → 11 个文件；`rg -l '"op": "choiceList"'` → 1 个文件（reviewer-audit） |
| V-5 | 歧义句被类型证明（不靠删字） | `check-semantic-types` 对 `reviewer-audit` 的 `seat.triggers` 判为 `orList` 且 `AMBIGUOUS : 0`；产物仍为「过程标准核对、轮际对账或交付审计」，与 §1.4 登记的「现状是碰巧对、目标态是被证明对」一致，本批不改字形 |
| V-6 | 三算子零件化产物不变 | 前 / 后 sha 清单：14 席全等（相对 B0 后基线）；若有差异，逐席给 `git diff --no-index --word-diff=plain` 并说明原因 |
| V-7 | 冷读 ≥ 7/8（抽检项，不阻断交付） | 独立 agent 只读卡面答 8 问，记录在 `docs/reports/` |

## 6 风险与对策

| 风险 | 触发场景 | 对策 |
|---|---|---|
| 改 `objects` 结构动到 11 席数据 | B1 迁移 | 前 / 后 sha 清单 + 逐席词级 diff；要求 0 席变化，有变化必须逐席解释 |
| 类型声明退化成「文档字段」 | 只写声明不接校验 | V-2 / V-3 必须有注入负例并变红 |
| 参数化回潮（`join` 改名 `style` 回来） | 有人加 `sep` / `style` | 沿用 D-5 黑名单断言（`d-join-structure.test.ts:51`） |
| 拆零件导致一句话失去唯一承载者 | 三算子拆零件 | 整句仍由句框算子承载，列举算子只作子节点（research 结论 6） |
| 产物语用下降（读起来生硬） | 强制按类型排版 | 本期明确只管可判语义，不管语气与修辞；语用另立需求 |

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
3. `mode` / `style` 类业务枚举参数 3 处（如 `allowOnly` / `denyOnly` / `both`）——按「参数不能改语义」的原则同样不合格，但属既有算子的业务分支，不在本期处理。
4. 算子总数硬编码在 3 个测试（`operators-demo.test.ts:16`、`operators-orthogonality.test.ts:16`、`operators-registry.test.ts:13`）——删一个算子要改三处，属计数硬编码债。
5. `senior-sdet.md:10` 的层级混用（顿号在对象层、「或」在动作层）——当前判为不算歧义，但若 `AMBIGUOUS` 码上线后误报，需在此登记为例外。
6. 未纳入 B0 声明集合的其余算子（101 − 约 10）暂不要求 `out`，待 B1 后按需补；届时 V-1 的扫描面再扩。
7. rules 侧 `cnJoin`（`src/docgen/models/rules/types/schema.ts:130`）未类型化，其产出的 `output/rules/evidence-before-conclusion.md:16`「仓库、分支或目录」仍轻微可两读；不属 B1 迁移面，故 B1 的 `AMBIGUOUS : 0` 只覆盖本项目已迁移面，规则侧待后续批。

## 附录 A 预先设计的 demo 代码与模板（参考）

> 无预先设计代码 / 原型时写「不适用」。

不适用（本 PRD 目前无预先设计代码；若后续在讨论中产出原型，再补 `demo-code.md`）。
