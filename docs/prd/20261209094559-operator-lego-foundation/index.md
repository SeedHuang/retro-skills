# 算子乐高地基（PRD）

> **状态**：已定稿
> **定稿**：2026-12-10（用户确认，designing-testcase-first 代签）
> **创建**：2026-12-09 09:45:59
> **来源**：用户原话「从语义理解 可扩展性 我指的是像乐高那样使用算子 以表达正确意义上来讲 哪个方向更好」「按这个方案来，先执行 A 清理，再规划 B 的乐高地基」；上游裁定 `docs/superpowers/specs/2026-12-08-core-rollout-design.md` 的 D-15（连接语义由结构承载）
> **适用范围**：仓库 `d:\Seed\retro-skills`、分支 `master`（HEAD `afd6cbed`）下的 `src/docgen/models/shared/**`、`data/docgen/models/**`、`scripts/common/checks/**`、`skills/modeling-conventions/**`；不覆盖 `skills/` 下其它技能的判据与 `docs/`（V-7 冷读记录除外）
> **回答目标**：要不要给渲染算子加「组合能力 + 语义类型系统」，让句框与列举可拼装？现状为什么不够、乐高化的收益与代价各是什么、按什么批次落地？
> **不适用**：不覆盖 agent 席位内容与 rule 卡文案本身的设计；不覆盖 `output/` 产物排版；不覆盖 `skills/modeling-conventions` 之外技能的判据；不覆盖 `join` 删除（D 批已完成）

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
| Q-7 | 骨架组织 | 同一大类一个基类骨架，同大类下可按类型建派生；派生只写差异 | 已落 §3.3 |
| Q-8 | 禁止散文 | 算子与 schema 里不出现散文；散文只允许在产物、模型数据值、设计文档、注释，以及有 id 承载的显示名与字形 | 已落 §2 目标 11、§3.3 键白名单、B7 |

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

- **根本目的**：人话常带不严谨的逻辑、主观形容词和模糊范围，直接交给 AI 执行会放大幻觉。模型化与算子化就是把逻辑收成结构、把范围收成枚举与引用，让执行有确定落点；不是为了让人读得更舒服。
- **痛点**：每加一种句式就要新造一个算子，句框和列举在同一段 render 里绑死；想复用「列举」，只能复制整段。
- **已发生的成本**：D 批后 `occasionBrief` 与 `triggerPhrases` 各自持有同一段「前段顿号、末位或」逻辑（1.3 的 2 处重复），`sdetBrief` / `readingBrief` 又各写一份 `phrases.join('、')`。
- **为什么现在做**：D 批把连接符移出数据（`FORM_IMPL_IN_DATA : 0`），算子成了唯一形态源。此时不把列举抽成零件，下一次新句式仍会复制这段逻辑，单源会被稀释，而且现有检查器查不出「逻辑重复」。
- **不做的后果**：句式算子数随需求线性增长，每加一种组合多一份复制；语义错配（文本位置塞判定值）只能靠人读。

### 1.6 现状：装配层骨架是代码，段序三份重复

| 项 | 值 | 取数方式 |
|---|---|---|
| 段函数 11 个 | `frontmatter` / `duty` / `must` / `never` / `conflict` / `checklist` / `outputFormat` / `outputs` / `permissions` / `ban` / `escalation` | `rg -n "^  [a-zA-Z]+\(M: ModelView" src/docgen/models/agents/render/sections.ts` → 11 行，`:495`–`:612` |
| 段序表已存在，但三份完全相同 | `ReviewerModel` / `AuditorModel` / `RespondentModel` 是同一串 11 个 id | `src/docgen/models/agents/render/index.ts:7`–`:9` |
| 段形态不统一 | 4 段返回 `Block[]`，7 段返回 `string` 靠装配层包 `raw()` | `render/index.ts:12` `BLOCK_SECTIONS = new Set(['frontmatter','duty','must','never'])`；`agents/kind.ts:47` `sections[name] = BLOCK_SECTIONS.has(name) ? fn : (M, share, h) => [raw(fn(M, share, h))]` |
| 算子表无 section 族 | `OpEntry` 只有三种，`render` 返回 `string` | `operators.ts:1539` 原文 `export type OpEntry = OpSpec | AgentOpSpec | TextOpSpec` |
| 签名不齐 | `ban(M, shared)` 少一个 `h`，其余 10 个是 `(M, shared, h)` | `sections.ts:601` |
| 结论 | 段序写在代码、section 无身份、骨架不可校验；三份相同的段序违反「同域一份模型」 | 由前四行推出 |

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

1. **B0 声明集合内每个渲染算子声明输入 / 输出语义类型**：集合清单是 `data/docgen/registry/sem-scope.json`；集合内算子带 `in` / `out`（如 `文本` / `AND 列表` / `OR 列表` / `判定值` / `对象集合`），缺声明在生成前判红；集合外算子记 `TYPE_PENDING`（观察码，不阻断）。
2. **组合错配在生成前判红**：往「只吃文本」的位置塞一个「产出判定值」的算子，构建期非 0 退出，且首行给出错配路径。
3. **三个句式算子拆成零件**：`sdetBrief` / `readingBrief` / `occasionBrief` 各自拆成「句框」与「列举」两类零件；拆完后 14 席产物逐席 sha 相等（相对 B1 前基线，即本批允许 0 席变化）。
4. **列举逻辑单一来源**：「前段顿号 + 末位或」的切片逻辑从 2 处降为 1 处（`rg -c "slice\(0, -1\)\.join\('、'\)"` 从 `2` 变 `1`）。
5. **不新增连接符参数**：延续 D 批 D-5，算子 args 里不出现 `join` / `joiner` / `lastJoiner` / `sep` / `separator` / `glue`。
6. **判据对全部载体通用**：类型声明与四码挂在 `OPERATORS` 上，agent、rule 与将来的 skill 共用同一套校验，不各写一份。
7. **语义正确性分三级且有独立判据**：算子级（单测锁输入输出）、组合级（类型匹配）、原意级（黄金样本 + 冷读抽检），三级不互相替代。
8. **段序从代码搬到骨架**：11 节的顺序、必填、出句算子写进 `data/docgen/models/skeletons/agent/base.json`；`sections.ts` 与 `TYPE_SECTIONS` 不再各自持有段序。
9. **section 有身份且形态统一**：11 个段统一返回 `Block[]`，注册为 `SECTION_OPS` 的 11 项；不靠 `BLOCK_SECTIONS` 垫片区分形态。
10. **通用判据单一来源**：归位、换席 / 删除测试、八类部件只保留一份（上移到 `skills/modeling-conventions`），`agent-modeling` / `rule-modeling` 引用它，只写各自载体的槽表与硬约束；将来的 `skill-modeling` 同样只写差异。
11. **算子与 schema 里零散文沉淀**：骨架只接受结构键，`description` / `note` 这类字段在解析期就写不进去；算子注册表不出现无 id 承载的说明文字；调用点不得内联散文实参。允许的只有字形、有 id 承载的显示名、以及流过的数据文本。

**非目标**

- 不做运行期降级：校验失败一律构建期红，不做「渲染时告警并回退旧路径」。假设：回退路径会让类型系统失效，收益为负。
- 不让模型表达组合：模型仍只给 `ref` / `path`，组合关系写在算子侧。假设：模型一旦能写组合，形态会回流进数据，违反 PRD `index.md:76`。
- 不重写 `COMPOSE_TABLE` 的四个组合算子（`allOf` / `anyOf` / `oneOf` / `not`）：它们已是「一个算子一种逻辑 + 连接符写死」的范式，本 PRD 只给它们补类型声明。
- 不删除零使用算子 `triggerPhrases`：处置留 §7 遗留，由用户单独裁。假设：删除属独立清理，混进本批会让产物 diff 归因变复杂。
- 不改 14 席卡面文案：除 D 批已批准的 2 席变化外，本 PRD 要求产物零 diff。假设：句式拆零件只改实现路径，不改渲染结果。
- 不做可视化编排 / 自定义 DSL：假设：当前需求只到「零件可组合 + 类型可判」，配置层不在本期。
- 不覆盖 `skills/modeling-conventions` 之外的技能与 `docs/`：本 PRD 只动 `skills/modeling-conventions/**`；`docs/` 仅 V-7 冷读记录落盘。
- 不管语用层：语气、强调、修辞、省略不在本期范围。假设：本期目标是「语义可判、可核」，语用属另一类需求，混进来会让判据不可机判。
- 不把 section 算子并入 `OPERATORS`：`render` 返回类型不同（`Block[]` vs `string`），并入会让门 1–9 的分母失真。假设：`SECTION_OPS` 单独可寻址即可满足骨架校验。
- AI 不直接改产物：AI 只产出结构（`jsons/<seat>/index.json`），产物文字只由算子生成；改文字只能改数据或改算子。假设：AI 能改 `output/` 就等于绕过算子模板，可复现性失效。
- AI 不参与校验与出句：校验（`check-operator-system` 等）与出句（`docgen`）全由脚本执行，AI 只出现在拆解与冷读两处。假设：把校验交给 AI 会让判据不可复现。
- 不用 NLP 判散文：只机判三种结构形态（骨架键白名单、注册表 `reason` 指针化、调用点字面量），不做文本风格检测。假设：风格检测不可复现，误报会让门失去可信度。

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
- 新增 `check-semantic-types.mjs`，两个扫描面：① **算子表**按 `sem-scope.json` 白名单扫，集合内缺 `out` 报 `TYPE_MISSING`，集合外记 `TYPE_PENDING`（不阻断）；② **模型组合点**（`sections.*` 节点树的父子边）按父参数 `argsIn` 与子节点 `out` 比对，不匹配报 `TYPE_MISMATCH`，同一节点存在两种合法读法且父参数未声明类型时报 `AMBIGUOUS`。
- 契约卡 `contracts/agent/duty.md` 加「语义类型」栏，与代码同源。

**改动面**：新增 `sem.ts`、`data/docgen/registry/sem-scope.json`、`operators.ts` 的 **B0 声明集合**（`COMPOSE_TABLE` 4 个 + `sdetBrief` / `readingBrief` / `occasionBrief` + 它们引用的子节点算子，共约 10 个；集合外 101 − 约 10 个不要求声明，记 `TYPE_PENDING` 与 §7 遗留 6）、`args.ts` 匹配函数、1 个检查器 + 测试、1 行契约。

**取舍**：不动 14 席数据，产物零 diff。但 A 只判声明与组合，`reviewer-audit` 那处歧义要等 B1 把 `seat.triggers` 声明为 `choiceList` 后才能判为 `orList`（`AMBIGUOUS` 检出随 B1 上线）。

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

**推荐**：A → B → C 顺序落地。A 单独就有价值（缺声明判红、零件有类型）；B 把「文字靠碰巧」变成「文字由类型决定」；C 把段序从代码搬到骨架，并让 section 有身份。C 排在最后，因为它要按 A / B 落定后的真实数据判「这一节该不该出」（骨架 `when` 引用的 `sections.<id>` / `outputs.items` 都是数据侧对象）。

**外部设计文档指针**

| 要看什么 | 读哪一节 |
|---|---|
| 组合能力现状（`opNode` / `walk` / `COMPOSE_TABLE`） | 本文 §1.1；`src/docgen/models/shared/args.ts:12`、`walk.ts:145`、`operators.ts:1520` |
| 建模六步判定与依据 | 本文 §3.4；research `index.md` 结论 2（`:25`）、结论 12（`:35`）、§5 未验证假设（`:315`） |
| 四码定义与正负例 | 本文 §5.2 |
| 骨架字段与 section 算子化 | 本文 §3.3 |
| 拆零件不得碎片化的约束 | research `index.md:29`（结论 6「碎片算子与多句算子都会让一句失去唯一承载者」） |

### 3.3 方案 C：骨架 schema + section 算子化（装配层）

**做法**：把段序从代码搬到数据，把 11 个段函数注册成 section 算子。分三步，每步都是等价变换。

**第一步：形态统一**。11 段统一返回 `Block[]`；`ban` 补 `h` 参数；删 `BLOCK_SECTIONS` 与 `kind.ts:47` 的三元判断。未迁的 7 段现在已被装配层包成 `[raw(fn(...))]`，把这个包装移进函数自身。同时删掉 11 段尾随的空行元素（如 `sections.ts:565` 末尾的 `''`），改由装配器切节（见本节「装配规则」第 3 条）。两处都是等价变换，产物必 0 diff。

**第二步：section 算子化**。新建 `SECTION_OPS`（独立表，不并入 `OPERATORS`）：

```ts
export interface SectionOpSpec {
  id: string
  blocks: (M: ModelView, shared: SharedView, h: Helpers) => Block[]
}
```

`blocks` 而不是 `render`，刻意与句子算子区分：一个返回 `Block[]`，一个返回 `string`。

section 算子只管一件事：**这一节长什么样**（标题、项目符号、段内空行、句框）。它不声明自己何时出现、是否必填、排第几——那三件事全在骨架里。切分依据是 README「设计准则：可判层」：形态归算子，顺序归骨架。**声明了却不由该层驱动的字段一律不留**：早期草案的 `slots`（`{ path, sem, required }`）就属此类——算子直接读 `M` 取值，`slots` 驱动不了取值，只能与实现漂移；`repeat` 同理，本期 0 处使用（没有「按列表逐项成节」的节），留着就是死字段。两者都已删。将来真出现重复节，先定义「每项怎么传给算子」，再进骨架。

**第三步：骨架 JSON**。按「一个大类一个基类，派生只在有差异时建」组织：新建 `data/docgen/models/skeletons/agent/base.json`（11 节全量），`kind.ts` 改为读骨架，删 `TYPE_SECTIONS`。

```jsonc
// data/docgen/models/skeletons/agent/base.json
{
  "version": 1,
  "carrier": "agent",
  "sections": [
    { "id": "frontmatter", "required": true },
    { "id": "duty",         "when": [{ "path": "sections.duty", "exists": true }] },
    { "id": "must",         "when": [{ "path": "must", "exists": true }, { "path": "sections.must", "exists": true }] },
    { "id": "never",        "when": [{ "path": "never", "exists": true }] },
    { "id": "conflict",     "when": [{ "path": "sections.conflict", "exists": true }] },
    { "id": "checklist" },
    { "id": "outputFormat", "when": [{ "path": "outputFormat", "exists": true }] },
    { "id": "outputs",      "when": [{ "path": "outputs.items", "exists": true }] },
    { "id": "permissions",  "when": [{ "path": "sections.permissions", "exists": true }] },
    { "id": "ban",          "when": [{ "key": "writes" }, { "path": "sections.ban", "exists": true }] },
    { "id": "escalation",   "when": [{ "key": "writes" }] }
  ]
}
```

节的 `id` 直接就是 `SECTION_OPS` 的键：本期一对一，不再设 `op` 字段——两个名字指同一件事就是双源。

每条 `when` 都对应现状里的一处早退，所以 B5 把判断从算子搬到骨架时不改产物：

| 节 | 现状早退（原文） | 骨架 `when` |
|---|---|---|
| duty | `sections.ts:516` `if (!tree) return []` | `sections.duty` 存在 |
| must | `:525` `if (!M.must?.length) return []`；`:527` `if (!tree) return []` | 两条 AND |
| never | `:535` `if (!M.never?.length) return []` | `never` 非空 |
| conflict | `:547` `if (!tree) return []` | `sections.conflict` 存在 |
| outputFormat | `:570` `if (!o) return []` | `outputFormat` 存在 |
| outputs | `:579` `if (!M.outputs.items.length) return []` | `outputs.items` 非空 |
| permissions | `:594` `if (!tree) return []` | `sections.permissions` 存在 |
| ban | `:603` `if (!writesOf(M)) return []`；`:605` `if (!tree) return []` | `writes` 为真 + 存在 |
| escalation | `:614` `if (!writesOf(M)) return []`（唯一早退；无树走 `:628` 兜底 `const out = ['## 越界处置']`） | `writes` 为真 |
| checklist / frontmatter | 无早退（两节恒出） | 无 `when` |

合计 9 节带 `when`、11 条条件；`frontmatter` 是唯一 `required: true`。

派生骨架只写差异：

```jsonc
// data/docgen/models/skeletons/agent/auditor.json（示例，本期不建）
{
  "carrier": "agent",
  "type": "AuditorModel",
  "extends": "base",
  "sections": [
    { "id": "checklist", "remove": true }
  ]
}
```

合并规则按 `id` 匹配：同 `id` 覆盖写了的字段；同 `id` 加 `"remove": true` 删除该节；新 `id` 追加到末尾（可用 `after` 指定位置）。合并后再跑一次十条，防止派生删光必填节。

**本期零派生**：实测三个类型段序完全相同，`TYPE_TABLE` 的三个 key 全指向 `base`。不为对称先建三个空派生，那等于把三份重复换成三份空壳。等某个类型真出现差异，再建那一个派生文件。

**骨架解析**：`resolveSkeleton(carrier, type)` 读 `skeletons/<carrier>/base.json`，再扫同目录其余 `*.json`，按 `type` 字段匹配当前类型后合并上去；本期目录只有 base，等价于直接读 base，第一个派生落地时不需要再改解析代码。

**装配规则四条**（`infra/render.ts` 的 `assemble()` 行为契约）：

| # | 规则 | 归属层 | 做法 |
|---|---|---|---|
| 1 | 节序 | 顺序 | 骨架 `sections` 数组顺序是唯一来源；`layout(type)` 返回合并后的节 id 列表，`TYPE_SECTIONS` / `TYPE_TABLE` 删除；派生插位只认 `after` |
| 2 | 节内顺序 | 结构 + 形态 | 骨架**不**表达节内顺序。一节里有几句话、谁在前，由模型 `sections.<id>` 的节点数组顺序（结构）与算子模板（形态）决定。骨架只到节粒度：同一节各席句数不同，写进骨架就与模型数组顺序构成第二源，必然漂移 |
| 3 | 标题与空行 | 形态 + 顺序 | 节内字形（`## 标题`、项目符号、段内空行）归该节算子；**节间恰好一个空行、文末恰好一个换行**归装配器。section 算子不再自带收尾空行——`sections.ts:565` `return ['## 本席清单', ...tableLines(checklistTableOf(M, h)), '']` 就是「标题属算子、末位空行属装配器」混在一处的现状 |
| 4 | `when` 不满足 | 正确性 | 可选节静默跳过（产物少一节）；**必填节不得带 `when`**，门 15 报 `SKELETON_WHEN_ON_REQUIRED`——否则「必填」会被数据静默绕过 |

`when` 只有两种原子，刻意不做表达式求值：

```ts
export type WhenClause =
  | { path: string; exists: true }   // 数据位：数组 / 字符串按非空判，其余按非 null 判
  | { key: 'writes' }                // 派生位：闭集，实现即 writesOf（verify/writes.ts:30）
```

数组即「全部满足」。要 `key` 是因为 `ban` / `escalation` 的早退条件是 `writesOf(M)` 的四条件派生（`verify/writes.ts:16`），不是某个路径的存在性；硬塞成 `path` 会写出一个不存在的路径。做成闭集而不是可注册函数表，是为了让门 15 能静态判「这个 key 不存在」。

**借鉴 Formily 的设计思想**（不是字段对应）：

| 思想 | 我们的落点 | 与 Formily 的差异 |
|---|---|---|
| schema 是数据，不是代码 | 段序写进 `skeletons/agent/base.json`，`kind.ts` 读它 | 我们是「节级」骨架，Formily 是「字段级」表单树 |
| schema 可被解释器消费 | 装配器按节 `id` 调 section 算子，按 `when` 判是否出节 | 解释器是本仓的 `assemble()`，不引入 Formily 运行时 |
| 必填与校验属于 schema | `required` + 十条（`SKELETON_*`） | 校验在构建期跑，不在交互期 |
| 渲染方式与数据解耦 | 节 `id` 决定该节由哪个算子出句 | 借「组件映射」的思想，但映射目标是算子，不是 React 组件 |
| 联动用声明式表达 | `when: [{ path, exists }]` + 闭集 `{ key }` | **刻意不做表达式求值**：表达式会让判据无法静态检查，与「可判」冲突 |

**骨架校验十条**（门 15 的输出，校验骨架自身而非模型）。分两段：合并前逐文件六条，合并后四条。

**合并前（单文件）**

| 码 | 触发 |
|---|---|
| `SKELETON_VERSION` | `version` 不在引擎支持列表 |
| `SKELETON_OP_UNKNOWN` | 节 `id` 不在 `SECTION_OPS` |
| `SKELETON_WHEN_ON_REQUIRED` | `required: true` 的节带了 `when` |
| `SKELETON_PATH_UNKNOWN` | `when.path` 首段不在字段表 `BaseModel.fields` 里，或 `when.key` 不在闭集 |
| `SKELETON_DUP_ID` | 同一骨架里 `id` 重复 |
| `SKELETON_EXTENDS_UNKNOWN` | 派生骨架的 `extends` 指向不存在的基类 |

**合并算法（五步）**

1. 读 base，得到有序 `sections`。
2. 读派生，`extends` 递归解析基类，并检测环。
3. 逐项应用派生：`remove: true` 从数组删掉同 `id` 项；同 `id` 存在则字段级覆盖（只覆盖派生写了的键）；同 `id` 不存在则插入（有 `after` 插到其后，否则追加末尾）。
4. 对合并结果再跑一遍合并前六条。
5. 跑合并后四条。

**合并后**

| 码 | 判定 | 为什么红 |
|---|---|---|
| `SKELETON_REQUIRED_REMOVED` | base 里 `required: true` 的 `id`，在合并结果里不存在，或 `required` 被改成 `false` | 必填节丢了，产物会缺一整节；删节与放宽都算丢失，不区分 |
| `SKELETON_REMOVE_UNKNOWN` | 派生写了 `remove: true`，但合并结果里没有该 `id` | 派生基于过期基类写的，静默忽略会掩盖漂移 |
| `SKELETON_AFTER_UNKNOWN` | 派生写了 `after: "x"`，但合并结果里没有 `x` | 同上 |
| `SKELETON_CYCLE` | `extends` 链出现环 | 无限递归 |

**校验时机**：`kind.ts` 装配前与门 15 各调一次，但实现只有一份 `parseSkeleton`；失败一律构建期红，不降级。`SKELETON_EMPTY` 不单设码——只要有必填节，删光必然先触发 `SKELETON_REQUIRED_REMOVED`。

**键白名单（禁止散文的结构形态）**：骨架只接受 `version` / `carrier` / `type` / `extends` / `sections` / `id` / `required` / `when` / `after` / `remove`，其余键在 `parseSkeleton` 阶段硬失败（`SKELETON_UNKNOWN_FIELD`，exit 2）——`description` / `note` 这类散文字段在结构上就写不进去。这是解析期错误，进不了门 15，故仍计十条。

**改动面**：`sections.ts` 11 段搬家（删尾随空行）+ `render/index.ts` 删 `BLOCK_SECTIONS` 与 `TYPE_SECTIONS` + `agents/kind.ts:47` 改装配 + `infra/render.ts` 接「节间空行 / 文末换行」+ 新增 `section-ops.ts`、`parse-skeleton.ts` 与 `skeletons/agent/base.json` + 门 15 十条。

**两条边界**：① 骨架管「有哪些节、什么顺序、每节由谁出句」，模型只管「这个节里的值」，两者不重叠；② 骨架只给落点，不决定该不该拆——拆不拆仍由 §3.4 的换席 / 删除测试判。

**取舍**：解决三件事——段序双源（代码 + 三份相同的 `TYPE_SECTIONS`）、section 无身份、骨架不可校验；代价是 11 段搬家与装配改造，但每步等价、产物 0 diff 可验。

### 3.4 判定序列（x-modeling 侧，四步）

1. **归位**：这句话属于触发 / 动作 / 能力 / 边界 / 产出。
2. **该不该拆**：换席测试（换一个席还成立吗）+ 删除测试（删了会丢判定吗）。
3. **可判测试**：能转成 id / 枚举 / 数字 / 引用吗；转不了就转成可观测阈值，或删。
4. **承载匹配**：按句子结构找算子（并列 / 择一 / 组合 / 单值）；匹配不到报 `NO_OPERATOR`，新增算子走评审。

依据：research `:22`（换席 / 删除测试）、`:25`（建模四步）、`:33`（客观性测试）、`:35`（归属三种）。

### 3.5 建模侧：`modeling-conventions` 的改造

职责从「六条通用自查」扩为 **解构 + 拼装**：解构 = 把一句人话拆成可判槽；拼装 = 按骨架把槽还原成产物。骨架选择与派生仍归 x-modeling（`agent-modeling` / `rule-modeling`），本技能只引用。

**删（与新设计冲突，留着会教错）**

| 位置 | 现状 | 为什么删 |
|---|---|---|
| `SKILL.md:17` | 「具体拆解流程归各建模技能，本技能不复述」 | 与「解构归本技能」正相反 |
| `model-contract.md:73` | agent 段清单 6 个 | 代码 11 个段函数；B5 后由骨架给，留下即第二源 |
| `prose-scan.mjs:8` | `SECTION_PROSE` = 方法体 CJK 字面量 | 字形（`## 本席清单`）不算散文，按旧口径会把合法字形判红；扫描目标 `SECTION_SRC`（`prose-scan.mjs:48`）在 B4 后只剩转发，须同批切到 `section-ops.ts`，否则 0 命中假绿或 ENOENT 红 |
| `conclusions.md:25` | 叫法「新四码」 | 与本文语义四码同名不同义 |

**改（事实或术语已错）**

| 位置 | 问题 | 改法 |
|---|---|---|
| `model-contract.md:17` | 「`OPERATORS` 60 条」 | 实测 101；同时补 `SECTION_OPS` 与骨架一节 |
| `SKILL.md:22` | 「落不下就回退改文案或交人」 | 出口改为 `NO_OPERATOR` / `NO_CARRIER`；新增算子走评审 |
| `check-model-prose.mjs:13` | 禁键缺 `reason` | 补 `reason`（模型里 0 处使用，加了不破存量） |
| `conclusions.md` | 只有归置类码 | 补语义四码 + 骨架十码 + 「码 → 器 → 命令」索引 |
| `examples.md` | 5 条判例无骨架 / 解构 / 拼装 | 各补一条正反例 |

**新增**

| 文件 | 内容 |
|---|---|
| `references/decomposition.md` | 解构四步 + 换席 / 删除 / 可判三测试 + 散文三问 + 「句子 → 槽」对照 |
| `references/assembly.md` | 拼装四条 + 骨架选择只引用不决定 + `when` 两种原子（`{path,exists}` / `{key}`）+ 数组即全部满足 + 骨架禁描述键 |
| `references/carriers.md` | agent / rule / skill 三张槽表与各自 `base` 引用 |

**术语避让**：仓库已有 9 张契约卡（`data/docgen/models/contracts/<carrier>/<slot>.md`，六栏，`check-contracts.mjs:18` 的对象），本文旧稿把 `BaseModel.fields` 也叫「契约卡」——已全文改称「字段表」，不再混用。

**脚本处置**：动 4 个——`check-model-prose`（补禁键，B8）、`prose-scan`（`SECTION_PROSE` 口径与目标，**前移到 B4**，否则 B4 之后 `npm run check` 直接红）、`check-expressiveness`（跟改，B4）、`check-operator-system`（扩门 15，B6）；`check-contracts` 与六器（slots / single-source / attribution / vocab / skill-refs）不动。

### 3.6 流水线与三方职责

**乐高引擎 = 两半**：`modeling-conventions` 的方法（解构 + 拼装）与 `check-operator-system` 的判据。缺一半只剩「有检查没打法」或「有打法没检查」。

| 模块 | 做什么 | 输入 | 输出 | 不做什么 |
|---|---|---|---|---|
| x-modeling（`agent-modeling` / `rule-modeling`） | 写草稿；选骨架；提派生；按骨架二次改 | 需求文档 / PRD；本载体骨架清单 | `data/docgen/models/<kind>/jsons/<id>/index.json`；骨架类型引用；派生文件（如有） | 不做拆装手法；不跑判据 |
| `modeling-conventions` | 解构（人话 → 可判槽）；拼装（槽 → 产物）；维护载体槽表 | 草稿 + 骨架 | 「句子 → 槽」对照；拼装结果；`references/carriers.md` 的载体差异 | 不选骨架；不判对错 |
| `check-operator-system` | 判：语义四码、骨架十码、散文码 | 模型 + 骨架 + 算子表 | findings / exit code | 不产出文案；修法在 `conclusions.md` |
| `docgen` | 出句与出产物 | 模型 + 骨架 + 算子 | `output/**` | 不做判定 |

**AI / 脚本分工**：AI 做草稿、选骨架、提派生、二次改与解构判断；脚本做拼装、出句、判据与回滚验收。AI 不直接改产物、不参与校验与出句（与 §2 非目标一致）。

**二次改的入口**：产物不符时只走三条回流——四码红回「可判落槽」（AI 重拆）、sha 不符回「sections 组装」（脚本重出句）、冷读不足回「归位」（人澄清），口径见 §4「迭代与收敛」。

## 4 落地顺序

| 批次 | 内容 | 出口判据 | 回滚 |
|---|---|---|---|
| B0 | 方案 A：B0 声明集合的类型声明 + 组合匹配 + `check-semantic-types` | `TYPE_MISSING : 0`；`npm run check` exit 0；14 席产物 sha 全等 | 单 commit 回滚，不动数据 |
| B1 | 方案 B：11 席多元素 `objects` 迁 `objectList` + 1 席 `triggers` 迁 `choiceList` + 三算子拆零件 + `AMBIGUOUS` 检出上线 | `objectList` 11 席、`choiceList` 1 席；14 席 sha 全等（相对 B0 后）；`AMBIGUOUS : 0`（**仅限本项目已迁移面**：11 席 objects + 1 席 triggers；rules 侧未类型化，见 §7 遗留 7） | 回滚 B1，B0 保留 |
| B2 | 歧义样本转正 + 冷读抽检 | `reviewer-audit` 的 `seat.triggers` 被类型判据判为 `orList`（证明，不改字形）；冷读 ≥ 7/8 作为观测项，不作阻断门 | 回滚 B2 |
| B3 | 方案 C 步 1：11 段形态统一（全返回 `Block[]`）、`ban` 补 `h`、删 `BLOCK_SECTIONS` 与 `kind.ts:47` 三元、删 11 段尾随空行（改由装配器切节） | 14 席 sha 全等；`rg -n "BLOCK_SECTIONS" src/` 0 命中 | 单 commit 回滚，等价变换 |
| B4 | 方案 C 步 2：建 `SECTION_OPS` 11 项（辅助函数如 `escalationStepsOf` 留在 `sections.ts`，`section-ops.ts` 只放 11 个段方法）；`sections.ts` 改为转发；`prose-scan` 的 `SECTION_SRC` 同批切到 `section-ops.ts`（`PROSE_SECTIONS` 5 → 11，口径从「CJK 字面量」改为「成句」；`TREE_SCOPE_SECTIONS` 维持现值，不与 `PROSE_SECTIONS` 合并） | 14 席 sha 全等；`SECTION_OPS` 11 项，每项只含 `id` / `blocks`；`npm run check` exit 0，且 `SECTION_PROSE` 扫描分母非空 | 回滚 B4，B3 保留 |
| B5 | 方案 C 步 3：建 `skeletons/agent/base.json`（11 节 / 9 节带 `when`），`kind.ts` 读骨架，删 `TYPE_SECTIONS`，段内早退上移为 `when` | 14 席 sha 全等；`rg -n "TYPE_SECTIONS" src/` 0 命中；base 骨架 11 节；`rg -l "extends" data/docgen/models/skeletons/` → 0（本期零派生）；`rg -n "return \[\]" src/docgen/models/agents/render/section-ops.ts` → 0 命中（空节由骨架 `when` 决定）；`npm run check` exit 0 | 回滚 B5，B4 保留 |
| B6 | 门 15：骨架十条 + 两条注入负例 | `check-operator-system` 门 15 → `SKELETON_*` 全 0；注入未知节 `id` → `SKELETON_OP_UNKNOWN : 1`；给 `frontmatter` 加 `when` → `SKELETON_WHEN_ON_REQUIRED : 1`；均 exit 1；`npm run check` exit 0 | 回滚 B6 |
| B7 | 去散文：`reason` 12 处改文档指针（字段改 `spec`，值只允许 `docs/...:§x`）、加骨架键白名单负例 | `rg -n "reason: '" src/docgen/models/shared/operators.ts` → 0 命中；`rg -c "spec: '"` → 12；14 席 sha 全等；`npm run check` exit 0 | 单 commit 回滚（只动元数据） |
| B8 | 方案 D：`modeling-conventions` 改造（删 4 / 改 5 / 增 3，见 §3.5；`prose-scan` 已前移 B4，不在本批） | `rg -n "具体拆解流程归各建模技能" skills/modeling-conventions` → 0；`rg -n "新四码" skills/modeling-conventions` → 0；`rg -n "60 条" skills/modeling-conventions/references/model-contract.md` → 0；三份新 references 存在；`npm run check` exit 0 | 单 commit 回滚（只动技能正文） |

**迭代与收敛**（三种回流）：

| 失败 | 回到 | 谁执行 | 可自动 |
|---|---|---|---|
| 四码红 | ① 可判落槽 | 脚本判红，AI 重拆 | 是 |
| sha 不符 | ③ `sections` 组装 | 脚本重出句 | 是 |
| 冷读不足 | ① 归位 | 人澄清 | 否 |

收敛三条：同一处连续 2 次红即停，交人裁定；每澄清一次，歧义计数必须下降；总轮次上限 5。

## 5 功能与验收（可机判）

### 5.1 功能映射

| # | 功能 | 验收项 | 批次 |
|---|---|---|---|
| 1 | B0 声明集合内算子声明输入 / 输出语义类型 | V-1 | B0 |
| 2 | 组合处类型不匹配即红 | V-2 | B0 |
| 3 | 缺声明即红 | V-3 | B0 |
| 4 | 列表类型由节点身份表达 | V-4 | B1 |
| 5 | 歧义句由类型证明（字形不变） | V-5 | B1 |
| 6 | 三算子零件化且产物受控 | V-6 | B1 |
| 7 | 冷读抽检（非必过门） | V-7 | B2 |
| 8 | 11 段形态统一返回 `Block[]` | V-8 | B3 |
| 9 | section 有身份，独立注册 11 项 | V-9 | B4 |
| 10 | 段序由骨架驱动，三份重复消失 | V-10 | B5 |
| 11 | 骨架十条可判 | V-11 | B6 |
| 12 | schema 里写不进散文 | V-12 | B5 |
| 13 | 注册表无无主散文 | V-13 | B7 |
| 14 | modeling-conventions 承担解构 + 拼装 | V-14 | B8 |

### 5.2 语义四码与验收判据

**语义四码**（`check-semantic-types` 与建模评审共同使用；码名与含义一经发布不改）：

| 码 | 触发 | 正例 | 反例 | 输出方 | 批次 |
|---|---|---|---|---|---|
| `TYPE_MISSING` | 声明集合内算子缺 `out` | `occasionBrief.out = 'orList'` | 删掉 `allOf.out` → 1 条 | `check-semantic-types` ① 算子表 | B0 |
| `TYPE_MISMATCH` | 组合点父参数 `argsIn` 与子节点 `out` 不符 | `capabilityAction.argsIn.objects = 'andList'` 收 `objectList` | 往 `text` 位置塞 `judge` 算子 → 1 条 | `check-semantic-types` ② 模型组合点 | B0 |
| `AMBIGUOUS` | 同一节点有两种合法读法（AND / OR）且父参数未声明类型 | `reviewer-audit` 的 `seat.triggers` 声明为 `choiceList` 后读法唯一 | 迁移前同一句可读「三选一」或「前两项并列 + 可选」→ 1 条 | `check-semantic-types` ② 模型组合点 | B1 |
| `NO_OPERATOR` | §3.4 第 4 步承载匹配找不到算子 | 并列句匹配到 `objectList` | 「成本与收益视角」既无算子也无字段 → 记 1 条 | 人工评审，记入该批清单（不设自动器） | 每批建模 |

`TYPE_PENDING` 是观察码，不属四码，不计入任何断门。

**验收判据**

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | B0 声明集合（4 组合 + 3 句式 + 子节点算子，约 10 个）全部有 `out` | `node scripts/common/checks/check-semantic-types.mjs` → 首行 `TYPE_MISSING : 0`，exit 0 |
| V-2 | 往 `text` 位置塞 `judge` 算子必红 | 副本注入 1 处 → `TYPE_MISMATCH : 1`，exit 1 |
| V-3 | 删一个 `out` 必红 | 副本删 1 处 → `TYPE_MISSING : 1`，exit 1 |
| V-4 | 列表已节点化 | `rg -l '"op": "objectList"' data/docgen/models/agents/jsons --glob index.json` → 11 个文件；`rg -l '"op": "choiceList"'` → 1 个文件（reviewer-audit） |
| V-5 | 歧义句被类型证明（不靠删字） | `check-semantic-types` 对 `reviewer-audit` 的 `seat.triggers` 判为 `orList` 且 `AMBIGUOUS : 0`；产物仍为「过程标准核对、轮际对账或交付审计」，与 §1.4 登记的「现状是碰巧对、目标态是被证明对」一致，本批不改字形 |
| V-6 | 三算子零件化产物不变 | 前 / 后 sha 清单：14 席全等（相对 B0 后基线）；若有差异，逐席给 `git diff --no-index --word-diff=plain` 并说明原因 |
| V-7 | 冷读 ≥ 7/8（抽检项，不阻断交付） | 独立 agent 只读卡面答 8 问，记录在 `docs/reports/` |
| V-8 | 11 段形态统一 | `rg -n "BLOCK_SECTIONS" src/` → 0 命中；`rg -n "ban\(M: ModelView, shared: SharedView\)"` → 0；14 席 sha 全等 |
| V-9 | section 算子表 11 项 | `node -e` 读 `SECTION_OPS` → 11 个 key；每项只含 `id` / `blocks`（`required` / `when` / `slots` 均不在算子侧） |
| V-10 | 骨架驱动段序 | `node -e` 读合并后骨架 → 11 节、9 节带 `when`、`frontmatter` 为唯一 `required`；`rg -n "TYPE_SECTIONS" src/` → 0 命中；`rg -l "extends" data/docgen/models/skeletons/` → 0（本期零派生）；14 席 sha 全等 |
| V-11 | 骨架十条可判 | 门 15 输出 `SKELETON_*` 全 0；副本注入未知节 `id` → `SKELETON_OP_UNKNOWN : 1`；`frontmatter` 加 `when` → `SKELETON_WHEN_ON_REQUIRED : 1`，exit 1 |
| V-12 | 骨架键白名单 | 副本给 `frontmatter` 加 `"description": "…"` → `SKELETON_UNKNOWN_FIELD`，exit 2；原骨架 exit 0 |
| V-13 | 注册表无无主散文 | `rg -n "reason: '" src/docgen/models/shared/operators.ts` → 0 命中；`rg -c "spec: '" src/docgen/models/shared/operators.ts` → 12；`rg -n "jobSplit\|equivalentTo" scripts/common/checks/check-operator-system.mjs` → 0 命中（改字段不影响门） |
| V-14 | 技能职责与判据对齐 | `decomposition.md` / `assembly.md` / `carriers.md` 三份存在；`rg -n "具体拆解流程归各建模技能" skills/modeling-conventions` → 0 命中；`rg -n "新四码" skills/modeling-conventions` → 0；`rg -n "60 条" skills/modeling-conventions/references/model-contract.md` → 0；`npm run check` exit 0 |

## 6 风险与对策

| 风险 | 触发场景 | 对策 |
|---|---|---|
| 改 `objects` 结构动到 11 席数据 | B1 迁移 | 前 / 后 sha 清单 + 逐席词级 diff；要求 0 席变化，有变化必须逐席解释 |
| 类型声明退化成「文档字段」 | 只写声明不接校验 | V-2 / V-3 必须有注入负例并变红 |
| 参数化回潮（`join` 改名 `style` 回来） | 有人加 `sep` / `style` | 沿用 D-5 黑名单断言（`d-join-structure.test.ts:51`） |
| 拆零件导致一句话失去唯一承载者 | 三算子拆零件 | 整句仍由句框算子承载，列举算子只作子节点（research 结论 6） |
| 产物语用下降（读起来生硬） | 强制按类型排版 | 本期明确只管可判语义，不管语气与修辞；语用另立需求 |
| 段序双源（代码 + 骨架） | B5 迁移期 | 删 `TYPE_SECTIONS` 后用 `rg` 钉 0 命中；`kind.ts` 只读骨架一处 |
| section 与句子算子混淆 | 有人把 section 塞进 `OPERATORS` | 门 15 的 `op` 只查 `SECTION_OPS`；`OPERATORS` 不出现 `kind: 'section'`，非目标已声明 |
| AI 绕过算子手改产物 | 有人让 AI 直接编辑 `output/` | 产物只由 `cli.ts generate` 写；`check-single-source` 的 `RENDER_DRIFT` 会抓到不一致；冷读只读不写 |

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
| Q-7 | 骨架组织：同一大类一个基类骨架（`base`），同大类下可按类型建派生；派生只写差异，基类只一个 |
| Q-8 | 禁止散文：算子与 schema 里不出现散文。允许的只有字形（句框模板 / 连接词）、有 id 承载的显示名、流过的数据文本，以及产物 / 模型数据值 / 设计文档 / 代码注释 |

**遗留待确认**

1. `triggerPhrases` 零使用算子的处置（删 / 留 / 合并）——待 B 批次盘点后由用户裁定。
2. 语义类型枚举的完整清单（除 AND 列表 / OR 列表 / 文本 / 对象集合外是否还要「判定值」「引用」）——待 §3 方案定稿时一并给出。
3. `mode` / `style` 类业务枚举参数 3 处（如 `allowOnly` / `denyOnly` / `both`）——按「参数不能改语义」的原则同样不合格，但属既有算子的业务分支，不在本期处理。
4. 算子总数硬编码在 3 个测试（`operators-demo.test.ts:16`、`operators-orthogonality.test.ts:16`、`operators-registry.test.ts:13`）——删一个算子要改三处，属计数硬编码债。
5. `senior-sdet.md:10` 的层级混用（顿号在对象层、「或」在动作层）——当前判为不算歧义，但若 `AMBIGUOUS` 码上线后误报，需在此登记为例外。
6. 未纳入 B0 声明集合的其余算子（101 − 约 10）暂不要求 `out`，待 B1 后按需补；届时 V-1 的扫描面再扩。
7. rules 侧 `cnJoin`（`src/docgen/models/rules/types/schema.ts:130`）未类型化，其产出的 `output/rules/evidence-before-conclusion.md:16`「仓库、分支或目录」仍轻微可两读；不属 B1 迁移面，故 B1 的 `AMBIGUOUS : 0` 只覆盖本项目已迁移面，规则侧待后续批。
8. 骨架 `when` 与字段表的对齐只到顶层键：`BaseModel.fields` 登记的是顶层字段（`src/docgen/models/agents/types/base.ts:97`），`sections` 的类型是 `object`、没有子结构，所以 `SKELETON_PATH_UNKNOWN` 只校首段；深层（如 `sections.duty`）存在性由运行期 `when` 求值兜底（不满足即跳过，不红）。要全路径可判，先把字段表扩成路径表。
9. `rule` / `skill` 的骨架本期不做：本 PRD 只落 `skeletons/agent/base.json`；rule 侧待 agent 基类骨架跑通一个版本后按同一 schema 建自己的 base，skill 侧等 `skill-modeling` 出现再建。每个大类一个 base，派生只在真有类型差异时创建。
10. `carriesWhat` 的 31 处中文短语按「有 id 承载的显示名」判为允许（背后是 `judgedBy` / `nounSource` 的 id），本期不动；若将来要求显示名由 id 派生、不再手写，另开一批（届时门 8 的 `TEXT_CARRIES_REQUIRED` 要同步改判）。
11. 派生准入门槛未定：什么差异允许建派生、而不是直接改 base。候选判据是「跨 ≥1 个节的结构差异，且合并后仍过十条」；文案差异一律不进派生。待 agent base 跑通一版后再裁。
12. x-modeling 的输入物未定：需求文档、PRD、现有卡面三者谁为准；本期不预设，待第一轮实跑后确认。
13. 新载体接入清单未定：`skill-modeling` 出现时要做什么（建 base、写槽表、注册 section 算子族、挂判据），本期只给方向（遗留 9）。

## 附录 A 预先设计的 demo 代码与模板（参考）

> 无预先设计代码 / 原型时写「不适用」。

不适用（本 PRD 目前无预先设计代码；若后续在讨论中产出原型，再补 `demo-code.md`）。
