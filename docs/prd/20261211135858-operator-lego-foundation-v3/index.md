# 算子乐高地基 v3：补齐全载体骨架与技能闭环（PRD 整理稿）

> **整理自**：`docs/prd/20261210165928-operator-lego-foundation-v2/index.md`（下称 V2）；V2 为对照源，本次不改动
> **整理范围**：按执行顺序与功能模块排序、已落终稿的待裁条目收进处置记录、同句去重；**不改任何裁定结论、验收判据与批次内容**
> **补全**：补齐 §2 目标第 26 条、§5.1 功能映射 35–46 行、§5.3 命令索引 C24–C35、§6 风险 7 条，并把 §7 与 §0 的重复裁定表合并为指向 §0；2026-12-12 落定 Q-27（x-modeling 输入物），待裁清零
> **状态**：草案（待评审；待裁 0 条）
> **创建**：2026-12-10 16:59:28
> **来源**：用户原话「prd记得，还有漏的的吗？」「你重新编写新的prd，把这些要做的，要补的作为需求不进去，不要偷懒，本来写了什么，prd里面就要些什么，写详细了，不要漏」；上游 v1 PRD `docs/prd/20261209094559-operator-lego-foundation/index.md`（已定稿）；本轮全量对账实测（命令见 §5.3）
> **适用范围**：仓库 `d:\Seed\retro-skills`、分支 `master`（HEAD `75c98378`）下的 `src/docgen/models/**`、`data/docgen/models/**`、`scripts/common/checks/**`、`scripts/common/tools/**`（B17a / B17b 新建）、`skills/modeling-conventions/**`、`skills/agent-modeling/**`、`skills/rule-modeling/**`、`skills/writing-agent/**` 与 `skills/writing-rule/**`（后两者由 B17b / B17c 新建，属项目级写作辅助技能，不是 skill 载体）、`README.md`；不覆盖 `skills/` 下其它技能的判据、`output/` 产物排版与语用、v1 已完成的 A/B 清理本身
> **回答目标**：v1 PRD 的 14 条验收里哪些真做到、哪些没做？把没做的补成可机判需求后，这条生产线能否闭环产出「结构承载语义」的 agent 与 rule 模型及 markdown 产物？
> **不适用**：不覆盖 agent 席位内容与 rule 卡文案本身的设计；不覆盖 `output/` 排版语用；不覆盖 `join` 删除（D 批已完成）；不覆盖 skill 骨架（用户已同意本期不做）

---

## 0 结论摘要（全部已裁）

| 编号 | 议题 | 裁定 | 前置 / 备注 |
|---|---|---|---|
| Q-1 | 组合能力的形态 | **已裁（A）**：参数值允许「算子节点」（`{ op: 'phraseList', args: {...} }`），引擎递归求值 | 能力已存在：`args.ts:12` 有 `opNode`/`opNodeList`，`walk.ts:145` 已递归；深度上限 `args.ts:40` `MAX_DEPTH = 32` |
| Q-2 | 语义类型系统落在哪 | **已裁（A）**：算子注册表加输入/输出语义类型字段（AND 列表 / OR 列表 / 文本 / 对象集合），生成前静态校验 | 可挂在现有 `carries`/`judgedBy` 旁（`operators.ts:141`） |
| Q-3 | 模型是否表达组合 | **已裁（A）**：不表达，模型只给 `ref`/`path`，组合关系写在算子侧 | 与 PRD `20261208171501-core-rollout/index.md:76` 一致 |
| Q-4 | 迁移范围 | **已裁（A）**：只迁 `sdetBrief` / `readingBrief` / `occasionBrief` 三个句式算子 | 三算子各 1 席使用（1.1 表） |
| Q-5 | 新旧算子兼容策略 | **已裁（A）**：新旧并存一个版本，产物 sha 逐席相等后才删旧 | 需 14 席 sha 清单作出口 |
| Q-6 | 校验失败时的行为 | **已裁（A）**：构建期判红（非 0 退出），不做运行期降级 | 与六器「默认阻断」一致 |
| Q-7 | 骨架组织 | **已裁**：同一大类一个基类骨架，同大类下可按类型建派生；派生只写差异 | 已落 §3.4.1 |
| Q-8 | 禁止散文 | **已裁**：算子与 schema 里不出现散文；散文只允许在产物、模型数据值、设计文档、注释，以及有 id 承载的显示名与字形 | 已落 §2 目标 11、§3.4.1 键白名单、B7 |
| Q-9 | rule 骨架做不做 | **已裁（做）**：用户 2026-12-10 原话「rule一定要做，他已经存在了」，推翻 v1 遗留 9 的「rule 本期不做」 | 前置：carrier 泛化（§3.4.3）、SECTION_OPS 分载体（§3.4.2）、门 15 双 carrier（§3.4.2） |
| Q-10 | 两个 x-modeling 技能改到什么程度 | **已裁（完整流程）**：`agent-modeling` / `rule-modeling` 各走「选骨架 / 提派生 / 按骨架二次改」三动作 | 用户原话「rule-modeling和agent-modeling都是这次优化的重点，她都要走完完整的流程」 |
| Q-11 | `modeling-conventions` 的职责 | **已裁（解构 + 拼装）**：职责从「六条通用自查」扩为「人话 → 可判槽」与「槽 → 产物」 | 依据 v1 PRD §3.5；现状 SKILL.md:17 仍写「只做一件事：给出…共用的六条自查」 |
| Q-12 | 数据词表里的整句算不算散文 | **已裁（按道术判）**：模型里的整句说明按散文处理。判定点必须有 `field` / `op` / `probe` 承载；显示名进词表，句子由算子拼。**词表条目只允许「id + 显示名」，判据是语义而非长度**：无判定词（必须 / 不得 / 若 / 则 / 即）、无连接词（且 / 或 / 、）、名词性可定位。**名词在此有结构定义**：由 `carries: 'noun'` 的算子消费、取值来自 `nounSource` 指向的模型字段（`operators.ts:136-139`），不是语言学词性；对应的逻辑句由 `carries: 'logic'` + `judgedBy` 承载。整句不得入库。长度不设限——专名可能很长（如毛利语山名），长度与「是否整句」无因果关系。；句框与连接词属算子模板，不属词表。`display` / `from` 因通用性不足砍掉，`text` 整句删除。`README.md:142` 的「模型数据值」只覆盖显示名与短值，不覆盖整句判定 | 判据链：道 1「语义写在结构里」→ 术 2 切判定点 → 术 3 找承载 → 术 6 减法；见 §3.5.2 |
| Q-13 | rule 骨架的节粒度 | **已裁（3 节）**：`title` / `obligations` / `definitions`，产物 0 diff。按道 1「顺序写在骨架里」，3 节才把节序搬进骨架；1 节只是壳 | 现状产物正好 4 段（标题 / 触发 / 义务 / 定义），见 §1.4；「产物 0 diff」经 Q-17 修正为「骨架拆分本身 0 diff」，B18 节点化后的文本变化逐行核算 |
| Q-14 | 验收命令口径 | **已裁（修正）**：`reason: '` 改 `\breason: '`；`TYPE_SECTIONS` 加 `--glob '!**/test/**'`；`SECTION_OPS` 给出可执行 `node -e` | 原命令会子串命中 `textReason` 与测试自引用，详见 §1.5 |
| Q-15 | 道术尺子放在哪、怎么用 | **已裁（进 `modeling-conventions`）**：道三问、道术关系、术六步、四条硬判据、六类判例写入 `references/decomposition.md` §5–§9 与 `references/examples.md` §9，作为本次 JSON 优化与后续建模的统一尺子 | 用户 2026-12-10 原话「把他们作为尺子，同时要把这个放到 model-conventions 中」；落点经 Q-16 修正：§5–§8 搬至 `references/dao-shu.md` |
| Q-16 | 道术 reference 的落点 | **已裁（A：搬）**：新建 `references/dao-shu.md` 承载 `decomposition.md` §5–§8，原节改指针；Q-15 的落点随之修正 | 用户 2026-12-11 裁定；执行归 B12，本 PRD 只记裁定与验收 |
| Q-17 | rule 侧 `cnJoin` 是否本期类型化 | **已裁（B：本期做）**：新增 B18——`cnJoin` 注册进 `OPERATORS`、rule 的 `Gloss.accepts/rejects` 改 `{op:'cnJoin', args}` 节点、类型系统判其产出；B10 的「产物 0 diff」收窄为「骨架拆分本身 0 diff」，B18 的文本变化逐行核算 | 用户 2026-12-11 裁定；收益是四码覆盖 rule，代价是 rule schema 与 testcase 基线重算 |
| Q-18 | 三处 `mode` 枚举参数是否保留例外 | **已裁（A：全拆，无例外）**：`notForbiddenCommand` / `:919` judge / `writeForbid` 各拆三个算子（共九个，一个算子一种逻辑），`mode` 参数清零；`reviewer-actuary` 模型数据改写；A1 / V-29 口径调整为「除 B13 landing 行与 B19 writeForbid 行外逐字节不变」 | 用户 2026-12-11 裁定；计数硬编码 3 测试同批改派生（遗留 4） |
| Q-19 | 算子自描述字段的形态 | **已裁**：统一为必填 `$$comment: string`，只作注释，任何使用方不得读取；替换 `carriesWhat`（不并存）；检查器保证「成员访问 0 + 每算子非空」 | 用户 2026-12-11 提出；落地 B20 / V-42 |
| Q-20 | 术的总纲是什么 | **已裁（翻译）**：拿到需求后的动作是「翻译」——把用户逻辑不严谨的话术，译成逻辑严谨、可被算子表现、最终可判的话术。链：原话 → 读意思并补全角色 → 严谨话术 → 算子表现 → 可判。术六步是该链的六道工序，不是并列方法 | 用户 2026-12-11 原话「我们做的事情就是翻译……最终就是可判」；落地 B12 与 `dao-shu.md` |
| Q-21 | 翻译的终点形态 | **已裁（总结）**：严谨但冗长不算译完；终点是**最短直白表述**——一个字 / 一个词 / 一个短句能说清，就不许用整段。例：`<序号>｜<规则>（针对<对象>）；出现即违反。` 总结为 `禁止<对象>`。底线：压缩不得丢判定点，压完每个判定点仍须指到 `field` / `op` / `probe` | 用户 2026-12-11 原话「最后还是要总结」；落地术 5「定形态」判据与 `dao-shu.md` |
| Q-22 | 算子入参的名词审计 | **已裁（做）**：用名词判定术过一遍全部 schema——① 定位名词位（`carries: 'noun'` 消费 / `nounSource` 指向 / 显示类 `string` 参数）；② 判值（去掉非名词成分后语义是否变）；③ 处置：语义不变 → **减法**删杂质；语义变 → **重构**（算子重组合或改结构）。产出错误清单（字段路径 / 值 / 判据 / 处置），不许留着不处置 | 用户 2026-12-11 指令；落地 B22 / V-44；术写入 `modeling-conventions` references |
| Q-23 | 算子 + 数据 与含义的关系 | **已裁**：**算子 + 数据 = 表达确切逻辑含义的文字**，这是预期而非异常。含义出错按三层归因：① 缺算子（积木不全）→ 补算子；② 算子在但选错或填错位（使用者问题）→ 改数据，不动算子；③ 拼错却查不出（判据缺失）→ 补门。**不得用「加类型标签」替代「把算子拆对」**；算子入参须自解释（名字与结构能区分用途），选错由使用者负责 | 用户 2026-12-11 乐高比喻；落地 §3.5 总纲，并约束遗留 2 / 6 的裁法 |
| Q-24 | 路径引用错误的校验时机 | **已裁（加载期，依据类型表）**：校验不依赖 TS 编译（模型是 JSON，`JSON.parse` 得 `any`），而是依赖仓库自有的运行期类型表 `BaseModel.fields`（`base.ts:97`）逐段校验。当前表未到叶子（`outputFormat: ['object']`、`sections: ['object']`），故深路径校不了；**B23 的重点是把表补到叶子**，不是另建路径表。补完后 load 期遍历三类路径引用（`when.path` / `args.path` / `nounSource`），缺失即抛 `PATH_UNRESOLVED`，报错含「模型 id / 引用位置 / 路径 / 缺失段」四要素；`judgedBy` 的值是判定 id、不是路径，改由「判定 id 已登记在判据表」独立断言，不进本项。 | 用户 2026-12-11「开发期就该验证」；落地 B23 / V-45，收编遗留 8 |
| Q-25 | 文档引用检查的覆盖范围 | **已裁（扩面）**：`check-skill-refs` 的扫描面从 `skills/**` 扩到 `README.md` + `docs/guide/**` + `docs/prd/**`；历史归档按 `doc-placement.json` 的 `skipRefPaths` 排除；PRD 内 16 条省略前缀的短路径一并补全 | 用户 2026-12-11 同意；落地 B24 / V-46 |
| Q-26 | 骨架继承的原则 | **已裁**：父类有的，子类一定有；派生只能新增节或覆盖节内配置，**不得删除父类的节**。需要「某类型不要这节」时，在父类该节上写 `when` 条件，而不是让子类删。现有 `remove` 键（`parse-skeleton.ts:14`、`:26`、`:111`）零使用且违反此原则，本期删除 | 用户 2026-12-11「子类要删父类字段，说明父类设计有问题」；落地 B9，并关闭遗留 11 |
| Q-27 | x-modeling 的输入物谁为准 | **已裁**：需求源 = 用户需求文档原话 + 现有卡面（仅当该席已存在，作事实基线）；**PRD 只作背景与约束，不作为需求源**。冲突顺序：用户最新裁定 > 需求文档原话 > 现有卡面事实 > PRD 背景。理由：本仓库的 PRD 是地基设计文档，把它当某席的需求源会把设计约束误读成需求 | 用户 2026-12-12 按候选裁；落地 §3.3 输入源与 B12 落文，关闭遗留 12 |

**裁定 → 落点（整理索引）**

| 裁定 | 正文落点 |
|---|---|
| Q-1 组合能力 / Q-2 语义类型 / Q-3 模型不表达组合 | §3.6.1 |
| Q-4 迁移范围 / Q-5 新旧并存 / Q-6 构建期判红 | §3.6 |
| Q-7 骨架组织 | §3.4 |
| Q-8 禁止散文 | §3.6.3 |
| Q-9 rule 骨架 / Q-13 rule 三节 | §3.4.2 |
| Q-10 两个 x-modeling / Q-11 conventions 职责 / Q-12 整句裁决 | §3.3 / §3.5 |
| Q-14 验收命令口径 | §5.3 |
| Q-15 道术尺子 / Q-16 道术落点 / Q-20 翻译 / Q-21 总结 | §3.5 |
| Q-17 rule 节点化 / Q-18 `mode` 拆分 / Q-19 `$$comment` | §3.6.2 / §4 B18–B20 |
| Q-22 名词审计 | §3.5 / B22 |
| Q-23 算子 + 数据 | §3.5 总纲 |
| Q-24 路径校验时机 | B23 |
| Q-25 文档引用检查 | B24 |
| Q-26 继承原则 | §3.4 / B9 |
| Q-27 x-modeling 的输入物 | §3.3 / B12 |

一句话结论：v1 的 A/B/C 主体已落地，但仍有 24 项没做；其中 rule 骨架、两个 x-modeling 流程、`modeling-conventions` 职责是本次重点。补齐后，生产线才能从「能产 markdown」升级为「能产结构承载语义、可拆可装、生成前红」的模型。

## 1 事实基线

### 1.1 v1 立项时基线（2026-12-09，保留 v1 原文作对照）

> 以下六张表是 v1 PRD 立项时的事实。部分项已被 v1 改变（如语义类型已上线），保留原文用于对照「立项时缺什么」与「现在缺什么」。

#### 1.1.1 现状：组合能力已经存在，不是从零建

| 项 | 值 | 取数方式 |
|---|---|---|
| 参数类型已含算子引用 | `opNode` / `opNodeList` | `src/docgen/models/shared/args.ts:12` 原文 `| 'literal' | 'opNode' | 'opNodeList'` |
| 递归求值已实现 | args 里的算子节点与旧式 children 走同一条递归 | `src/docgen/models/shared/walk.ts:145` 原文 `// 子节点：\`args\` 里的 opNode / opNodeList 与旧式 \`children\` 走同一条递归，各带自己的 origin` |
| 深度上限 | 32，越限报 `DEPTH_EXCEEDED` | `args.ts:40` 原文 `export const MAX_DEPTH = 32`；`args.ts:78` 原文 `if (depth > MAX_DEPTH) return [\`DEPTH_EXCEEDED:${path}\`]` |
| 组合算子 4 个 | `allOf` / `anyOf` / `oneOf` / `not` | `src/docgen/models/shared/operators.ts:1556` 起 `const COMPOSE_TABLE`；`:1557` 原文 `allOf: composeOp('allOf', 'all', { of: { type: 'opNodeList', required: true } }, (_a, ctx) => joinKids(ctx, '且'), allJudge),`；`:1558` `anyOf`、`:1559` `oneOf`、`:1564` `not` |
| 连接符固定（写死在算子里） | `且` / `或` | `operators.ts:1528` 原文 `const joinKids = (ctx: RenderCtx, sep: string): string => kidTexts(ctx).join(sep)`；调用点 `:1557`（`且`）/`:1558`（`或`） |
| 组合已被真实使用 | 4 个数据文件 | `rg -l 'allOf|anyOf|oneOf' data/ --glob "*.json"` → 5 个文件，其中 `…/understanding/leaves.json` 的唯一命中是 `"path": "assert[0].allOf[0]"` 字符串值、不是键，排除后得 4 个：`data/docgen/models/skills/designing-testcase-first.json`、`data/docgen/models/agents/jsons/_shared.json`、`data/docgen/registry/operator-cases.json`、`data/docgen/models/rules/jsons/evidence-before-conclusion/index.json` |

#### 1.1.2 现状：缺的是语义类型，不是组合能力

| 项 | 值 | 取数方式 |
|---|---|---|
| 算子已有「承载 / 判据」声明 | `carries` / `carriesWhat` / `judgedBy` | `operators.ts:141` 原文 `judgedBy?: string[]`；`:703` 原文 `group: 'render', carries: 'logic', carriesWhat: '触发时机', judgedBy: ['trigger:timing'],` |
| 没有输入 / 输出语义类型 | 无 `in` / `out` 类型字段 | `rg -n "carries|judgedBy|inType|outType" src/docgen/models/shared/operators.ts` 只回 `carries`/`judgedBy` 两类 |
| 组合校验只看形状不看语义 | 只校 `op` 是否存在、args 类型与深度 | `args.ts:77`–`:92` 的 `checkOpNode` |
| 后果 | 句框算子可以吃任意子节点，「文本吃判定值」这类错配不会红 | 由 1.1.4 的实例说明 |

#### 1.1.3 现状：句式算子仍是单体

| 项 | 值 | 取数方式 |
|---|---|---|
| `logic-carrier` 算子总数 | 23 | `rg -c "textReason: 'logic-carrier'" src/docgen/models/shared/operators.ts` → `23`；`rg -c "logic-carrier"` 为 `24`，多出的 1 行是 `:122` 的类型别名 `type TextReason = … | 'logic-carrier'`，不是算子 |
| 三个句式算子各 1 席使用 | `sdetBrief`（`senior-sdet`）、`readingBrief`（`evidence-reader`）、`occasionBrief`（`reviewer-audit`） | `node -e` 遍历三席 `seat.description` 的 `op` → `sdetBrief` / `readingBrief` / `occasionBrief` |
| 零使用算子 | `triggerPhrases` | `rg -o '"triggerPhrases"' data/docgen/models/agents/jsons --glob index.json` → `0` 命中 |
| 列举逻辑重复 | 「前段顿号 + 末位或」的切片逻辑出现 2 处 | `rg -c "slice\(0, -1\)\.join\('、'\)" src/docgen/models/shared/operators.ts` → `2` |

#### 1.1.4 现状：产物里已知的语义歧义

| 产物 | 原文 | 判断 | 取数方式 |
|---|---|---|---|
| `output/agents/reviewer-audit.md:3` | 「当议会评审需要过程标准核对、轮际对账或交付审计」 | 同 `:10`（description 行同样带歧义） | `rg -n '[^。｜]{0,24}、[^。｜]{0,24}或' output/agents` |
| `output/agents/senior-sdet.md:3` | 「为 PRD、spec 设计并编写测试用例…，或为 rule 出理解度题，或…」 | 同 `:10`，层级混用不算歧义 | 同上 |
| `output/agents/reviewer-audit.md:10` | 「当议会评审需要过程标准核对、轮际对账或交付审计」 | **确定歧义**：可读成「三选一」，也可读成「前两项并列 + 一个可选项」 | `rg -n '[^。｜]{0,24}、[^。｜]{0,24}或' output/agents` |
| `output/agents/senior-sdet.md:10` | 「为 PRD、spec 设计并编写测试用例…，或为 rule 出理解度题，或…」 | 不算歧义：顿号在对象层、「或」在动作层，层级不同 | 同上 |
| `output/rules/evidence-before-conclusion.md:16` | 「写明仓库、分支或目录」 | 轻微：语境可消解为三选一，但字面仍可两读 | `rg -n '[^。｜]{0,24}、[^。｜]{0,24}或' output/rules` |

范围界定：以上是**已发现**的；其余产物既未被证明清晰，也未被证明不清晰，因为 v1 立项时没有判据去判（`AMBIGUOUS` 码尚不存在）。

补充：`reviewer-audit` 那句在**数据侧**结构是清楚的（三个 trigger 的数组 + `occasionBrief` 的 OR 语义），缺的是「OR 类型声明」。输出字面与目标态相同，但 v1 立项时是「碰巧对」，目标态是「被证明对」。

#### 1.1.5 背景与根因

- **根本目的**：人话常带不严谨的逻辑、主观形容词和模糊范围，直接交给 AI 执行会放大幻觉。模型化与算子化就是把逻辑收成结构、把范围收成枚举与引用，让执行有确定落点；不是为了让人读得更舒服。
- **痛点**：每加一种句式就要新造一个算子，句框和列举在同一段 render 里绑死；想复用「列举」，只能复制整段。
- **已发生的成本**：D 批后 `occasionBrief` 与 `triggerPhrases` 各自持有同一段「前段顿号、末位或」逻辑（1.1.3 的 2 处重复），`sdetBrief` / `readingBrief` 又各写一份 `phrases.join('、')`。
- **为什么现在做**：D 批把连接符移出数据（`FORM_IMPL_IN_DATA : 0`），算子成了唯一形态源。此时不把列举抽成零件，下一次新句式仍会复制这段逻辑，单源会被稀释，而且现有检查器查不出「逻辑重复」。
- **不做的后果**：句式算子数随需求线性增长，每加一种组合多一份复制；语义错配（文本位置塞判定值）只能靠人读。

#### 1.1.6 现状：装配层骨架是代码，段序三份重复

| 项 | 值 | 取数方式 |
|---|---|---|
| 段函数 11 个 | `frontmatter` / `duty` / `must` / `never` / `conflict` / `checklist` / `outputFormat` / `outputs` / `permissions` / `ban` / `escalation` | `rg -n "^  [a-zA-Z]+: \{" src/docgen/models/agents/render/section-ops.ts` → 11 行，`:167`–`:300`（`sections.ts` 现为转发层，350 行） |
| 段序表已存在，但三份完全相同 | `ReviewerModel` / `AuditorModel` / `RespondentModel` 是同一串 11 个 id | `src/docgen/models/agents/render/index.ts:7`–`:9`（历史件：该文件已随 `39bdef86` 删除，锚点仅供归档追溯） |
| 段形态不统一 | 4 段返回 `Block[]`，7 段返回 `string` 靠装配层包 `raw()` | `render/index.ts:12` `BLOCK_SECTIONS = new Set(['frontmatter','duty','must','never'])`；`agents/kind.ts:47` `sections[name] = BLOCK_SECTIONS.has(name) ? fn : (M, share, h) => [raw(fn(M, share, h))]`（历史件：`render/index.ts` 已随 `39bdef86` 删除；`agents/kind.ts:47` 现已改为骨架驱动装配，此处引的是改动前原文） |
| 算子表无 section 族 | `OpEntry` 只有三种，`render` 返回 `string` | `operators.ts:1575` 原文 `export type OpEntry = OpSpec | AgentOpSpec | TextOpSpec` |
| 签名不齐 | `ban(M, shared)` 少一个 `h`，其余 10 个是 `(M, shared, h)` | `sections.ts:601`（历史锚；现 `section-ops.ts:288` 的 `ban` 已带 `h`） |
| 结论 | 段序写在代码、section 无身份、骨架不可校验；三份相同的段序违反「同域一份模型」 | 由前四行推出 |

### 1.2 v1 交付后实测（2026-12-10，本窗口复跑）

| 项 | 值 | 取数方式 |
|---|---|---|
| 语义四码（三红 + 观察码） | `TYPE_MISSING : 0`、`TYPE_MISMATCH : 0`、`AMBIGUOUS : 0`、`TYPE_PENDING : 0`（观察码，不计入四码，见 §5.2） | C1 |
| 骨架门 15 | `SKELETON_*` 十条全 0，`gates 13/13`，exit 0 | C2 |
| agent 骨架 | 11 节、9 节带 `when`、`frontmatter` 唯一必填 | C7 |
| 段内早退 | `section-ops.ts` 仍 12 处 `return []`（L140 / 191 / 200 / 202 / 211 / 225 / 249 / 268 / 282 / 291 / 293 / 303） | C3 |
| `TYPE_SECTIONS` | 严格命令 2 命中，均在 `src/docgen/models/agents/test/layout-from-skeleton.test.ts:25-26` 的测试自身字符串 | C4 |
| 列表节点化 | `objectList` 11 席、`choiceList` 1 席 | C5 |
| 派生骨架 | `extends` 0 命中（本期零派生） | C6 |
| 注册表散文 | `\breason: '` 0；`spec: '` 12 | C8 |
| 技能机判 | 「具体拆解流程归各建模技能」「新四码」「60 条」均 0；三份 references 存在 | C9 |
| README 与产物 | README 写「18」5 处；`output/agents/*.md` 实际 14 个 | C10 |
| rule 侧 | 带 `index.json` 的 rule 目录 1 个；`output/rules/*.md` 1 个 | C11 |
| 工作树 | HEAD `75c98378`，`git status --porcelain` 0 行 | C13 |

### 1.3 v1 未交付清单（24 项）

> **编号口径**：本节的 A / B / C / D / F 编号只在本节内有效，跨节引用须写「§1.3-C1」；它们与 §4 的批次 `B0–B24`、§5.3 的命令 `C1–C34` 不是同一套编号。正文里出现的 `C3` / `C6` / `C7` / `C10` / `C12` / `D1` / `D2` / `D4` 等短号，凡未标「§5.3」或「§4」的，一律指本节编号。

判定口径：没做到 = 没做。机判通过但内容没落地，也判没做。

#### A 骨架与解析（5 项）

| # | 缺什么 | 证据 | 干什么用 |
|---|---|---|---|
| A1 | 段内早退未清零 | C3：`return []` 12 处 | B5 的出口判据要求空节由骨架 `when` 决定，算子不得自己早退 |
| A2 | 合并算法第 4 步未实现 | `parse-skeleton.ts:136` 合并后只查「有无必填」，未重跑合并前六条 | 派生删光/改坏必填节时要红，不能只靠一条兜底 |
| A3 | carrier 未泛化 | `parse-skeleton.ts:57` 原文 `if (s.carrier !== 'agent') throw fail(...)`；`:27` `carrier: 'agent'` 写死 | rule 骨架无法复用同一解析器 |
| A4 | rule 骨架不存在 | `data/docgen/models/skeletons` 下只有 `agent`（C6/C7） | rule 的段序仍在代码里，无法被门 15 校验 |
| A5 | rule 无 section 算子族 | `src/docgen/models/rules/kind.ts:38-39` 原文 `sections: { body: renderBody }, layout: () => ['body']` | rule 的节没有身份，拆节与排序无法数据化 |

#### B 判据与验收（5 项）

| # | 缺什么 | 证据 | 干什么用 |
|---|---|---|---|
| B1 | 判据未覆盖 rule | `check-semantic-types.mjs:105-108` 对 `carrier === 'rule'` 只 push 一条 PENDING 后 `return`；实测 `TYPE_PENDING : 0`，说明该分支未生效 | 目标 6 要求 agent / rule / skill 共用一套校验 |
| B2 | 门 15 只认 agent | `check-operator-system.mjs` 硬编码 `skeletons/agent` | rule 骨架写进去也不会被门 15 判 |
| B3 | prose-scan 只扫 agent | `SECTION_SRC` 单文件指向 `section-ops.ts` | rule section 源成散文盲区 |
| B4 | 冷读未按独立 agent 执行 | `cold-read.md` 为自写，无独立 agent ID | V-7 要求「独立 agent 只读卡面答 8 问」 |
| B5 | 多个 V 未在本窗口复跑 | V-2 / V-3 / V-6 只有台账记录 | 出口判据要能当场复跑，不能只靠历史台账 |

#### C 技能与流程（6 项）

| # | 缺什么 | 证据 | 干什么用 |
|---|---|---|---|
| C1 | `modeling-conventions` 职责未改 | `SKILL.md:17` 原文「只做一件事：给出…共用的六条自查」；description 也仍写「需要按共用六条自查」 | 用户要求它承担「解构 + 拼装」 |
| C2 | `agent-modeling` 无三动作 | `选骨架|提派生|二次改|按骨架` 在 `skills/` 下 0 命中 | 给骨架和描述，技能要能拆能装 |
| C3 | `rule-modeling` 无三动作 | 同上 | 同上，载体换 rule |
| C4 | `examples.md` 判例不可执行 | v1 台账记录「判例不可执行」，本窗口未复核 | 「一正一反」要能跑出 pass / fail |
| C5 | 判定序列四步未落流程 | `decomposition.md` 存在，但两个 x-modeling 未引用 | AI 拆句要有确定落点 |
| C6 | 三方职责未写进技能 | `§3.1` 的责任表只在 PRD 里 | 谁选骨架、谁判对错必须写成技能正文 |

#### D 数据、文档与台账（8 项）

| # | 缺什么 | 证据 | 干什么用 |
|---|---|---|---|
| D1 | 算子内仍有成句 | `operators.ts:1196` 原文 `return v.landing.kind === 'ledger' ? '判定只记入本轮评审账本，不写盘。' : …`；`:1226`、`:1228`、`:1230` 同类；对账记录共 12 处 | 成句写死在算子里，改文案必须改代码 |
| D2 | 调用点内联散文无检查器 | 无内联散文码（B13 定为 `TEXT_NO_SENTENCE`） | README:150 要求实参来自模型树或词表 |
| D3 | `landingVerbs` 5 键同值 | `_shared.json:1754-1760` 原文五键均为 `"写回 "`（C12） | 同域一份值，5 份重复会漂移 |
| D4 | `_shared.json` 的 note/description 未裁决 | 14 处命中：13 处是 `"kind": "description"` 节点类型，1 处是 `_shared.json:281` 的 `"note"` 结构节点（C12） | 裁决后才能说「数据层零散文」是否成立 |
| D5 | README 数字与两表冲突 | C10：写 18 共 5 处，实际 14；`README.md:130` 结构层「不写句式」与 `:142` 允许 `criterion` 未裁决 | 尺子自身要自洽，否则下游无法引用 |
| D6 | `model-contract.md` 分项被过删 | v1 台账记录，本窗口未复核 | 契约卡与代码同源 |
| D7 | `spec-map.md` 指针未核 | v1 评审记录 | 文档指针要可点可读 |
| D8 | 台账不完整 | `gate-record.md` B6 写 17 条、实际 19 条；缺 B6 / B8 前快照；附录约 20 条 TC 未逐条跑 | 台账是交付证据，不是摘要 |

### 1.4 rule 侧现状

| 项 | 值 | 取数方式 |
|---|---|---|
| rule 模型 | 1 席：`data/docgen/models/rules/jsons/evidence-before-conclusion/index.json` | C11 |
| 字段结构 | `id` / `impl` / `type` / `scope` / `title` / `inputSchema` / `when` / `assert` / `definitions` 等 | `index.json:1-31` |
| 渲染入口 | `src/docgen/models/rules/kind.ts:8` 引 `renderBody`；L38-39 写死 1 节 `body` | 原文 `sections: { body: renderBody }, layout: () => ['body'],` |
| 产物 | 1 个 md，4 段：L1 标题、L3 触发引用、L5 义务列表、L14 定义列表 | `output/rules/evidence-before-conclusion.md:1` / `:3` / `:5` / `:14` |
| 结论 | rule 没有骨架、没有 section 算子族、没有扫描面；Q-9 裁定要把这三件补齐 | 由前四行推出 |

### 1.5 验收命令自身缺陷

| # | 缺陷 | 影响 | 修正 |
|---|---|---|---|
| F1 | V-13 写 `rg -n "reason: '"`，会子串命中 `textReason: '`，本窗口实测 33 处 | 按字面跑永远不 0 | 改 `rg -n "\breason: '"`，本窗口实测 0 |
| F2 | B5 / V-10 写 `rg -n "TYPE_SECTIONS" src/`，命中测试自引用 2 处（C4） | 严格跑不 0 | 加 `--glob '!**/test/**'`，本窗口实测 0 |
| F3 | V-9 写「`node -e` 读 `SECTION_OPS`」但未给命令 | 不可直接复跑 | §5.3 给 C14 |
| F4 | V-7 未定义「独立 agent」留档格式 | 自写记录可冒充独立冷读 | §3.9.2 定义留档五栏：agent ID / 8 问原文 / 逐问答案 / 计分 / 只读声明 |

### 1.6 核心论点与目标（README 原文）

| 位置 | 原文 | 对本次改造的约束 |
|---|---|---|
| `README.md:118` | `**目标**：把「人话」变成「可判结构」，让执行有确定落点，减少幻觉。` | 所有新增能力必须服务「可判」，不是让文档更好看 |
| `README.md:122` | `- 人话里的不严谨、主观形容词、模糊范围，必须被收敛成 id、枚举、引用或阈值。` | 类型、骨架、词表都是收敛手段 |
| `README.md:123` | `- 卡面由「数据 + 算子」确定性生成，不靠散文拼接。` | 算子内成句要清零（D1） |
| `README.md:124` | `- 每条规则都有码、有命令、有负例，不靠人读兜底。` | 每个新需求都要挂 V 与负例 |
| `README.md:126` | `**论点**：语义写在结构里，形态写在算子里，顺序写在骨架里，正确性写在判据里。` | rule 骨架补的是第四层「顺序」 |
| `README.md:130` | 结构（数据）行的三列：本层写 AND / OR、id、枚举、引用；不写连接符、句式、顺序 | 与 `:142` 的冲突按 Q-12 已裁 |
| `README.md:142` | 模型数据值行：`seat.display`、`criterion` 是内容源，被 id / 结构引用 | 数据值允许的前提是 id / 结构承载 |
| `README.md:148` | 不允许无 id 承载又承担语义的说明文字：注册表 reason、schema 的 description / note、算子里写死的成句文案 | D1 与 D4 的判据 |
| `README.md:150` | 文本可以流过算子：句框算子要收 text 才能工作；但调用点不得内联散文实参，实参必须来自模型树或词表 | D2 的判据 |

改造目的（用户 2026-12-10 确认）：零件可拼、类型可判、顺序在骨架、生成前红；新增句式或卡片不写新算子、不改代码。

### 1.7 上游一致性核对

- 与 D-15（连接语义由结构承载）一致，无冲突；本 PRD 不重开 `join` 判据。
- 与产物 PRD `20261208171501-core-rollout/index.md:76`（模型只含 `path` / `join` / `tailKind` / `refs` / `routeTo`）一致：Q-3 裁定模型不表达组合。
- 与 core-rollout V-13a 的关系：D 批已归零，本 PRD 不重开。
- 冲突项：`triggerPhrases` 是零使用算子，与「单源」目标相悖；**已裁保留**（理由与锚见 §7 移出表）。
- 与 research 结论 6（`docs/research/20261206122747-json-schema-modeling-and-operators/index.md:29`）一致：结论要求「碎片算子与多句算子都会让一句失去唯一承载者」，本 PRD 的拆零件因此要求整句仍由句框算子承载，列举算子只作子节点。
- 与 research 结论 12（同文件 `:35`）一致：「复合算子由基础算子组成，必须能展开成『取值 / 逻辑 / 布局』链；展开后出现字面内容即越界」，本 PRD 的类型声明与「可展开」校验同向。
- 与 research 结论 14（同文件 `:37`）**不一致**：结论 14 主张「连接符必须进数据」，本 PRD 主张由结构承载、字形归算子。边界已在该文件 §5（`:315`）追加：结论 14 的证据来自「同一算子 + 给/不给连接词参数」对照，未测「结构区分连接语义」的路径；本 PRD 取该结论「由算子或参数提供」半句，不取其「必须进数据」强版本。
- 系统升级核对（2026-12-10）：`master` 的检查器账本 / 指纹升级只新增 `data/fingerprint-inputs.json`（`{commands:["scs","git","node"], envs:[]}`），未改 `src/docgen` 与 `data/docgen`；v1 PRD 的事实基线仅 `operators.ts` 行号漂移（`COMPOSE_TABLE` 1541→1520、`allOf` 1542→1521、`joinKids` 1524→1503、`OPERATORS` 1563→1542），已按实测更新，结论不变。2026-12-11 复核：HEAD 上已再漂移，现为 `COMPOSE_TABLE` 1556、`allOf` 1557、`joinKids` 1528、`OPERATORS` 1578，正文锚已按现值更新。
- v2 事实修正三条：① `sem-scope.json` 现为 10 个算子（`allOf` / `anyOf` / `oneOf` / `not` / `capabilityAction` / `sdetBrief` / `readingBrief` / `occasionBrief` / `objectList` / `choiceList`）；② `_shared.json` 的 14 处 `note` / `description` 中 13 处是节点类型、1 处是结构化 `parts`，不属散文；③ rule 侧不是 374 席，带 `index.json` 的只有 1 席，其余是 `execution/` 回放。

## 2 目标与非目标

**目标**

1. **声明集合内每个渲染算子声明输入 / 输出语义类型**：集合清单是 `data/docgen/registry/sem-scope.json`；集合内算子带 `in` / `out`（如 `文本` / `AND 列表` / `OR 列表` / `判定值` / `对象集合`），缺声明在生成前判红；集合外算子记 `TYPE_PENDING`（观察码，不阻断）。v1 已交付。
2. **组合错配在生成前判红**：往「只吃文本」的位置塞一个「产出判定值」的算子，构建期非 0 退出，且首行给出错配路径。v1 已交付。
3. **三个句式算子拆成零件**：`sdetBrief` / `readingBrief` / `occasionBrief` 各自拆成「句框」与「列举」两类零件；拆完后 14 席产物逐席 sha 相等。v1 已交付（台账记录）。
4. **列举逻辑单一来源**：「前段顿号 + 末位或」的切片逻辑从 2 处降为 1 处。v1 已交付。
5. **不新增连接符参数**：延续 D 批 D-5，算子 args 里不出现 `join` / `joiner` / `lastJoiner` / `sep` / `separator` / `glue`。v1 已交付。
6. **判据对全部载体通用**：类型声明与四码挂在 `OPERATORS` 上，agent、rule 与将来的 skill 共用同一套校验，不各写一份。**v1 未交付，v2 补（§3.6.2）。**
7. **语义正确性分三级且有独立判据**：算子级（单测锁输入输出）、组合级（类型匹配）、原意级（黄金样本 + 冷读抽检），三级不互相替代。v1 部分；冷读按 V-7 重做（§3.9.2）。
8. **段序从代码搬到骨架**：11 节的顺序、必填、出句算子写进 `data/docgen/models/skeletons/agent/base.json`；`sections.ts` 与 `TYPE_SECTIONS` 不再各自持有段序。v1 已交付。
9. **section 有身份且形态统一**：11 个段统一返回 `Block[]`，注册为 `SECTION_OPS` 的 11 项；不靠 `BLOCK_SECTIONS` 垫片区分形态。v1 已交付。
10. **通用判据单一来源**：归位、换席 / 删除测试、八类部件只保留一份（上移到 `skills/modeling-conventions`），`agent-modeling` / `rule-modeling` 引用它，只写各自载体的槽表与硬约束；将来的 `skill-modeling` 同样只写差异。v1 只加了引用，职责未改；v2 补（§3.5 / §3.3.1）。
11. **算子与 schema 里零散文沉淀**：骨架只接受结构键，`description` / `note` 这类字段在解析期就写不进去；算子注册表不出现无 id 承载的说明文字；调用点不得内联散文实参。允许的只有字形、有 id 承载的显示名、以及流过的数据文本。v1 只做了 `reason` → `spec`；v2 补 D1 / D2（§3.6.3）。
12. **rule 骨架落地**：新建 `data/docgen/models/skeletons/rule/base.json`，rule 的节序、必填、出句算子由骨架给；`rules/kind.ts` 不再写死 `['body']`。
13. **骨架解析器 carrier 泛化**：`parse-skeleton.ts` 接受 `agent` / `rule` 两种 carrier，路径按 carrier 取，未知 carrier 构建期红。
14. **合并算法补齐第 4 步**：派生合并后重跑合并前六条，防止派生绕过单文件校验。
15. **rule 进类型扫描面**：`check-semantic-types` 扫 rule 模型；`cnJoin` 声明类型或显式记 PENDING，不再静默 0。
16. **两个 x-modeling 走完整流程**：`agent-modeling` / `rule-modeling` 各写清「选骨架 / 提派生 / 按骨架二次改」三动作，并引用 `modeling-conventions` 的解构与拼装判据。
17. **`modeling-conventions` 承担解构 + 拼装**：SKILL.md 与 description 改职责表述；三份 references 从「附录」升级为流程入口。
18. **判例可执行**：`examples.md` 的骨架、解构、拼装三类判例各一正一反，每条带命令与期望 exit。
19. **算子内零成句**：`operators.ts` 里写死的整句改为「句框 + 词表 / 数据槽」，对账记录的 12 处清零。
20. **调用点内联散文可判**：新增 `TEXT_NO_SENTENCE` 码的内联散文分支与负例（码名与 V-25 同一，不另设 `INLINE_PROSE`），模型 `text` 实参不得内联成句。
21. **词表单源**：`landingVerbs` 5 个同值键收成 1 个默认值与覆盖表，产物 sha 不变。
22. **README 尺子自洽**：`18` 改 `14`；`L133` 与 `L145` 的冲突按 Q-12 已裁决落文：模型里的整句说明按散文处理，判定点必须有结构承载；`L151` 与算子成句清零对齐。
23. **端到端拆装演练**：给一段 agent 描述与一段 rule 描述，按骨架拆成模型、过四码与门 15、出产物、逐字节比对；两份记录落 `docs/reports/`。
24. **台账与冷读补齐**：V-2 / V-3 / V-6 当场复跑；独立 agent 冷读 8 问留档；`gate-record.md` B6 计数修正；B6 / B8 前快照补齐；附录 TC 逐条跑。
25. **道术尺子落地**：把道三问、道术关系、术六步、四条硬判据写入 `modeling-conventions` 的 `references/dao-shu.md`（Q-16 落点，从 `decomposition.md` §5–§8 搬出），六类 good case / bad case 写入 `references/examples.md`，作为本次 JSON 优化与后续建模的统一尺子。
26. **骨架 template 与 writing skill 自动生成**：`skeleton-template` 把骨架完整摊成 template，`skill-builder` 由 hbs + 道术指针生成 `skills/writing-<carrier>/SKILL.md`；生成物入库但不得手改，手改一行 `--check` 即红。见 §3.10，批次 B17a～B17c，验收 V-35～V-37。

**非目标**

- 不做运行期降级：校验失败一律构建期红，不做「渲染时告警并回退旧路径」。假设：回退路径会让类型系统失效，收益为负。
- 不让模型表达组合：模型仍只给 `ref` / `path`，组合关系写在算子侧。假设：模型一旦能写组合，形态会回流进数据，违反 PRD `index.md:76`。
- 不重写 `COMPOSE_TABLE` 的四个组合算子：它们已是「一个算子一种逻辑 + 连接符写死」的范式，本 PRD 只给它们补类型声明。
- 不删除零使用算子 `triggerPhrases`：**已裁保留**（数据侧 0 引用、代码侧 4 处消费，见 §7 移出表）。假设：删除属独立清理，混进本批会让产物 diff 归因变复杂。
- 不改 14 席 agent 卡面文案：除 D 批已批准的 2 席变化外，本 PRD 要求产物零 diff。假设：句式拆零件只改实现路径，不改渲染结果。
- 不改 rule 产物文案：rule 骨架拆节只允许节间空行由装配器接管，正文逐字不变。
- 不做可视化编排 / 自定义 DSL：假设：当前需求只到「零件可组合 + 类型可判」，配置层不在本期。
- 不覆盖 `skills/modeling-conventions` 之外技能的判据：本 PRD 只改 `modeling-conventions`、`agent-modeling`、`rule-modeling` 三个既有技能的正文；另按 §3.10 新建 `skills/writing-agent/`、`skills/writing-rule/` 两个生成物目录（B17b / B17c，项目级写作辅助技能，不是 skill 载体，与 §7 移出表不冲突）；`skills/` 下其它技能不动；`docs/` 仅冷读与演练记录落盘。
- 不管语用层：语气、强调、修辞、省略不在本期范围。假设：本期目标是「语义可判、可核」，语用属另一类需求。
- 不把 section 算子并入 `OPERATORS`：`render` 返回类型不同（`Block[]` vs `string`），并入会让门 1–9 的分母失真。
- AI 不直接改产物：AI 只产出结构，产物文字只由算子生成；改文字只能改数据或改算子。
- AI 不参与校验与出句：校验与出句全由脚本执行，AI 只出现在拆解、演练与冷读三处。
- 不用 NLP 判散文：只机判结构形态（骨架键白名单、注册表 `spec` 指针、算子成句清单、调用点实参），不做文本风格检测。
- 不做 skill 骨架：**本期完整 = agent + rule 两 carrier 全覆盖**；skill 无 producer（`skeletons/` 仅 `agent/base.json`）也无 consumer（`output/` 无 skills），收益 0，见 §7 移出表。

## 3 生产线设计（按执行顺序）

> **重排说明（2026-12-10）**：本节按生产线执行顺序组织，每个模块固定五段：输入 → 步骤 → 输出 → 失败回哪 → 验收。
> 旧节号对照：总览 = 原 §3.6 + §3.18；入口 = 新增；x-modeling = 原 §3.4 + §3.11 + 新增「起草稿」；骨架引擎 = 原 §3.3 + §3.7 + §3.8 + §3.9；conventions = 原 §3.5 + §3.17 + 新增「产出格式与回填」；算子与类型 = 原 §3.2 + §3.10 + §3.12 + §3.13 + §3.14；判据与门禁 = 原 §3.6 的「判据承接面」；渲染与产物 / 全量回归 = 新增（出口判据原在 B15 / V-18 / V-29 / V-34）。
> 原 §3.1 方案 A 比较原文移入附录 B，不删。

### 3.1 总览：流程图与三方职责

**乐高引擎 = 两半**：`modeling-conventions` 的方法（解构 + 拼装）与 `check-operator-system` 的判据。缺一半只剩「有检查没打法」或「有打法没检查」。

| 模块 | 做什么 | 输入 | 输出 | 不做什么 |
|---|---|---|---|---|
| x-modeling（`agent-modeling` / `rule-modeling`） | 选骨架；取 template 写草稿；提派生；按骨架二次改 | 需求文档 / PRD；本载体骨架清单 | `data/docgen/models/<kind>/jsons/<id>/index.json`；骨架类型引用；派生文件（如有） | 不做拆装手法；不跑判据 |
| `modeling-conventions` | 解构（人话 → 可判槽）；拼装（槽 → 产物）；维护载体槽表 | 草稿 + 骨架 | 「句子 → 槽」对照；拼装结果；`references/carriers.md` 的载体差异 | 不选骨架；不判对错 |
| `check-operator-system` | 判 13 门（其中骨架十码）、散文门（7 / 8 / 9 / 11）；语义四码归 `check-semantic-types`，见 §5.2 | 模型 + 骨架 + 算子表 | findings / exit code | 不产出文案；修法在 `conclusions.md` |
| `docgen` | 出句与出产物 | 模型 + 骨架 + 算子 | `output/**` | 不做判定 |

**读法**：实线 = 必经；虚线 = 回流或可选；方框 = 步骤；菱形 = 判据；圆柱 = 数据。对照代码为 `master` HEAD `75c98378`。

```mermaid
flowchart TB
  subgraph HUMAN["人"]
    H1["需求 PRD / 一句话"]
    H2["裁定（原文 text + top3）"]
  end

  subgraph XM["x-modeling · agent-modeling / rule-modeling"]
    X1["1 定 carrier<br/>agent / rule / skill（暂无）"]
    X2["2 选骨架<br/>type 匹配 → base → 派生"]
    X3["3 取 template 写草稿<br/>句子表，一行一事"]
  end

  subgraph LEGO["乐高地基 · 两半，缺一不可"]
    subgraph HA["半 A · 方法 · modeling-conventions（skills/）"]
      M1["4 按术拆解 + 道验"]
      M2{"合道？"}
      M3["拆不动 → 读道三问"]
      M4["5 选算子 + 组合 + 回填 → 模型 JSON"]
    end
    subgraph HB["半 B · 判据 · check-operator-system（scripts，不属该 skill）"]
      J2{"13 门<br/>注册表 6 · 归属 2 · 文本 3 · 台账 1 · 骨架 10"}
    end
  end

  subgraph OTHER["外围判据 · 不属两半"]
    O1["四码 · check-semantic-types"]
    O2["散文禁键 · check-model-prose"]
    O3["契约 · 槽 · 单源 · 归属 · 词表"]
  end

  subgraph DATA["data"]
    D1[("骨架 JSON")]
    D2[("模型 JSON")]
    D4[("testcase.json<br/>rule 输入件")]
    D3[("基线 _baseline.json<br/>登记 rules.json")]
  end

  subgraph DG["docgen"]
    G0["6a generate 写盘<br/>cli.ts:226-232"]
    G1["6b gate 只读比对<br/>渲染 vs 盘上 + BaselineDrift"]
    G3["7 产物 output/agents · output/rules"]
  end

  H1 --> X1 --> X2 --> X3
  D1 --> X2
  X3 -->|草稿 + 骨架| M1
  M1 --> M2
  M2 -->|合道| M4
  M2 -.->|不合道，回拆| M1
  M1 -.->|不知道怎么拆| M3
  M3 -.->|懂了| M1
  M2 -.->|满 3 次| H2
  M3 -.->|满 3 次| H2
  H2 --> H1
  M4 -->|调用，不改其归属| J2
  M4 --> O1
  M4 --> O2
  M4 --> O3
  J2 -.->|红：骨架码| X3
  J2 -.->|红：算子码| M4
  J2 -->|绿| D2
  O1 -->|绿| D2
  O2 -->|绿| D2
  O3 -->|绿| D2
  D2 --> G0
  G0 --> G3
  G3 --> G1
  G3 -->|登记 rules.json| D3
  G1 -->|无漂移| D3
  D3 -->|基线回读| G1
  D4 -.->|testcase 输入| D3
  G1 -.->|漂移| M4
```

**不进主链的差异与治理项**

| 项 | 一句话 | 锚 |
|---|---|---|
| rule 无 shared 层 | `6a load` 对 rule 的展开是空操作，不是跳过 | `src/docgen/infra/load.ts:100-114`、`src/docgen/models/agents/kind.ts:71-73` |
| template 派生 | 写草稿前按骨架取 template；template 由 `skeleton-template` 从骨架生成（完整展开），writing skill 由 `skill-builder` 生成，只链接 assets、道术与选骨架判据只放指针 | §3.10 |
| 目录两态 | `entry.prefer=nested / fallback=flat`；当前数据 only nested | `src/docgen/models/rules/kind.ts:58`、`src/docgen/infra/load.ts:87-97` |
| 语义映射表 | 判据侧的第三份数据，门 10 判 | `scripts/common/checks/check-operator-system.mjs:18` |
| 改算子表 | 门 1–9、12 判 `OPERATORS`；新增句式走评审 | 同文件 `:30`、`:42`、`:49`、`:59`、`:74`、`:81`、`:89`、`:99`、`:110`、`:143` |
| 豁免 | 判据红后的第二出路：登记豁免 | `scripts/check-all.mjs:867` |
| 冷读 | 抽检 8 问，不阻断交付 | 本文件 `§3.9.2` |
| 提交前总闸（节点：提交） | `npm run check:impact` exit 0，输出不含「本会升级全量」 | 出处：RULE（AGENTS.md「节点定义」：提交 L0–L3）；技能侧对应 `skills/modeling-conventions/SKILL.md:26` |

**与实现的对应**

| 图元素 | 实现锚 |
|---|---|
| `6a generate` 写盘 | `src/docgen/builders/cli.ts:226-232`（`writeArtifact` / `writeFileAtomic`）；`--preview` 分支只写 `tmp/preview`，见 `cli.ts:181-190` |
| `6b gate` 只读 | `src/docgen/infra/gate.ts:2-7` 只引读侧模块，函数体 `:36-64` 无写调用 |
| 产物登记 | `src/docgen/models/rules/kind.ts:57`（`register.key='rules'`）；未登记由 `gate.ts:48` 报 |
| 基线三字段 | `src/docgen/models/rules/kind.ts:41`（`rule` / `testcase` 输入 / `projection` 快照字段），真产物是 `output/rules`（`kind.ts:57`） |

**取舍**：图只放主链 19 节点，7 项差异与治理项落表，避免 29 节点不可读；代价是读图要配表，收益是主链不被兼容位与旁路污染。机判锚：`rg -c "^flowchart TB"` 本文件 → 1（行首锚，避开锚文本自身与引用句）。

### 3.2 入口：需求形态与 carrier 判定

**做什么**：把「人想表达的东西」转成建模可用的三件：目标句、carrier、引用件。

| 步 | 动作 | 判据 | 失败回哪 |
|---|---|---|---|
| 1 | 收需求 | 需求是 PRD、口述或现有产物之一，且能指到原文 | 三样都没有 → 停，回人 |
| 2 | 定 carrier | agent / rule / skill；按产出物判，不按目录判（skill 本期无 producer 与 consumer，见 §7 移出表） | carrier 说不出来 → 回 1 补需求 |
| 3 | 抽目标句 | 逐句抽出「这张卡 / 这条规则要做到什么」，一句一事 | 抽不出可判定句 → 回 1 澄清 |
| 4 | 落引用 | 目标句带出处（PRD 节号 / 现有产物 `path:line`） | 引不到 → 不进入 x-modeling |

**输出**：目标句清单（每句带出处）+ carrier + 引用件。交给 §3.4.1 起草稿。

### 3.3 x-modeling：判定序列

**输入源（Q-27）**：以用户需求文档原话 + 现有卡面（仅当该席已存在，作事实基线）为准；PRD 只作背景与约束，不作为需求源。冲突按 **用户最新裁定 > 需求文档原话 > 现有卡面事实 > PRD 背景** 的顺序取。

1. **归位**：这句话属于触发 / 动作 / 能力 / 边界 / 产出。
2. **该不该拆**：换席测试（换一个席还成立吗）+ 删除测试（删了会丢判定吗）。
3. **可判测试**：能转成 id / 枚举 / 数字 / 引用吗；转不了就转成可观测阈值，或删。
4. **承载匹配**：按句子结构找算子（并列 / 择一 / 组合 / 单值）；匹配不到报 `NO_OPERATOR`，新增算子走评审。

依据：research `:22`（换席 / 删除测试）、`:25`（建模四步）、`:33`（客观性测试）、`:35`（归属三种）。

#### 3.3.1 三动作对照

**`agent-modeling/SKILL.md`** 增加「骨架三动作」一节，内容取 §3.1 表，并补：
- 读骨架清单：`ls data/docgen/models/skeletons/agent/`；base 之外按 `type` 匹配派生。
- 写派生：只写 `extends` 与差异节；不复制 base；文案差异不建派生。
- 二次改：产物不符先看骨架节序，再改模型；禁止改 `output/agents/*.md`。
- 输入物：需求文档 + 现有卡面为准，PRD 只作背景；冲突以用户最新裁定为准（§7 遗留 12 的裁决）。
- 输出物：`jsons/<seat>/index.json` + 骨架引用 + 派生文件（如有）。

**`rule-modeling/SKILL.md`** 同构，载体换 `rule`：
- 骨架清单 `skeletons/rule/`；Q-13 A 案下为 3 节。
- rule 特有：`when`（触发）/ `assert`（判据）是模型字段，不是骨架节；骨架只决定 title / obligations / definitions 的顺序与出现。
- 二次改：先查节序与必填，再查 `assert` 节点树。

**两份技能都要引用** `modeling-conventions/references/decomposition.md`（拆解四步与四测试）、`dao-shu.md`（道三问 / 术六步 / 四条硬判据）与 `assembly.md` 的对应小节，不复制全文（`carrier-conventions` 的引用纪律）。

#### 3.3.2 起草稿

> 前置：先按 §3.3 选定骨架（选骨架归 x-modeling，Q-10 不变），再取该骨架的 template（B17a 的 `skeleton-template` 派生，完整展开）；writing skill 由 B17b 的 `skill-builder` 生成（hbs + 道术指针，SKILL.md 只链接 assets、不复制道术）。本步只读 template 写草稿。方案见 §3.10。

**做什么**：把目标句整理成草稿；草稿只回答「要表达什么」，不做算子选择。

| 项 | 要求 | 判据 |
|---|---|---|
| 形态 | 一行一句，一行只一件事 | 一行两件事 → 拆行 |
| 出处 | 每行带来源（PRD 节号 / 产物 `path:line`） | 无出处 → 补 |
| 粒度 | 一句对应一个候选判定点 | 一句里两个「必须」→ 拆 |
| 禁写 | 不写算子名、字段名、骨架键 | 写了 → 删，留给 §3.5 |

**输出**：草稿（句子表）+ 选定骨架文件路径，交给 §3.5 拆解。
**失败**：整张草稿都是叙述而无判定 → 回 §3.6.1 重抽目标句，不进入拆解。

### 3.4 骨架引擎：schema / 派生 / 合并 / carrier 泛化

#### 3.4.1 骨架 schema 与 section 算子化

**做法**：把段序从代码搬到数据，把 11 个段函数注册成 section 算子。分三步，每步都是等价变换。

**第一步：形态统一**。11 段统一返回 `Block[]`；`ban` 补 `h` 参数；删 `BLOCK_SECTIONS` 与 `kind.ts:47` 的三元判断（历史件：`render/index.ts` 已随 `39bdef86` 删除，本节记的是 v1 当时要改的落点）。未迁的 7 段现在已被装配层包成 `[raw(fn(...))]`，把这个包装移进函数自身。同时删掉 11 段尾随的空行元素（如原 `sections.ts:565` 末尾的 `''`；该空行已删，现为 `section-ops.ts:241`），改由装配器切节（见本节「装配规则」第 3 条）。两处都是等价变换，产物必 0 diff。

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

> **与实件对照**：`data/docgen/models/skeletons/agent/base.json` 现文件根键多一行 `"type": "base"`；`duty` 无 `when`（对应早退仍在 `section-ops.ts:191`）；`checklist` 带 `when`（与下表「无早退」不一致）；`must` 只 1 条条件；`conflict` / `permissions` 的 `path` 不带 `sections.` 前缀；`escalation` 多一条 `sections.escalation`。上面这段是 B5 完成后的目标态，差异在 B5 出口逐条对齐。

节的 `id` 直接就是 `SECTION_OPS` 的键：本期一对一，不再设 `op` 字段——两个名字指同一件事就是双源。

每条 `when` 都对应现状里的一处早退，所以 B5 把判断从算子搬到骨架时不改产物：

| 节 | 现状早退（原文，`section-ops.ts`） | 骨架 `when` |
|---|---|---|
| duty | `:191` `if (!tree) return []` | `sections.duty` 存在 |
| must | `:200` `if (!M.must?.length) return []`；`:202` `if (!tree) return []` | 两条 AND |
| never | `:211` `if (!M.never?.length) return []` | `never` 非空 |
| conflict | `:225` `if (!tree) return []` | `sections.conflict` 存在 |
| outputFormat | `:249` `if (!o) return []` | `outputFormat` 存在 |
| outputs | `:268` `if (!M.outputs.items.length) return []` | `outputs.items` 非空 |
| permissions | `:282` `if (!tree) return []` | `sections.permissions` 存在 |
| ban | `:291` `if (!writesOf(M)) return []`；`:293` `if (!tree) return []` | `writes` 为真 + 存在 |
| escalation | `:303` `if (!writesOf(M)) return []`（唯一早退；无树走 `:315` 兜底 `const out = [h2('越界处置')]`） | `writes` 为真 |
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
| 3 | 标题与空行 | 形态 + 顺序 | 节内字形（`## 标题`、项目符号、段内空行）归该节算子；**节间恰好一个空行、文末恰好一个换行**归装配器。section 算子不再自带收尾空行——原 `sections.ts:565` `return ['## 本席清单', ...tableLines(checklistTableOf(M, h)), '']` 就是「标题属算子、末位空行属装配器」混在一处的现状；该空行已删，现为 `section-ops.ts:241` `return [h2('本席清单'), ...tableLines(checklistTableOf(M, h)).map((l) => para(l))]` |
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
| `SKELETON_PATH_UNKNOWN` | `when.path` 任一段不在字段表里（首段缺失报本码；深层缺失由 B23 的 `PATH_UNRESOLVED` 承接），或 `when.key` 不在闭集 |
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

**改动面**：`sections.ts` 11 段搬家（删尾随空行）+ `render/index.ts` 删 `BLOCK_SECTIONS` 与 `TYPE_SECTIONS`（历史件：该文件已随 `39bdef86` 删除，此处记的是 v1 当时的改动面） + `agents/kind.ts:47` 改装配 + `infra/render.ts` 接「节间空行 / 文末换行」+ 新增 `section-ops.ts`、`parse-skeleton.ts` 与 `skeletons/agent/base.json` + 门 15 十条。

**两条边界**：① 骨架管「有哪些节、什么顺序、每节由谁出句」，模型只管「这个节里的值」，两者不重叠；② 骨架只给落点，不决定该不该拆——拆不拆仍由 §3.3 的换席 / 删除测试判。

**取舍**：解决三件事——段序双源（代码 + 三份相同的 `TYPE_SECTIONS`）、section 无身份、骨架不可校验；代价是 11 段搬家与装配改造，但每步等价、产物 0 diff 可验。

#### 3.4.2 rule 骨架

**现状**：rule 1 席，产物 4 段，`rules/kind.ts:38-39` 写死 1 节 `body`。详见 §1.4。

**候选结构（Q-13 A 案）**：

```jsonc
// data/docgen/models/skeletons/rule/base.json
{
  "version": 1,
  "carrier": "rule",
  "sections": [
    { "id": "title", "required": true },
    { "id": "obligations", "required": true },
    { "id": "definitions", "when": [{ "path": "definitions", "exists": true }] }
  ]
}
```

- `title`：出 `# <title>`，`when.label` 存在时再出 `> 触发：<label>`。对应产物 `:1` 与 `:3`。
- `obligations`：出「义务（全部成立才合规；缺一件 = 不合格）：」+ 编号列表。对应产物 `:5` 到 `:12`。
- `definitions`：出「定义（读判据前先看）：」+ 列表。对应产物 `:14` 到 `:26`。
- 节间空行与文末换行归装配器，section 算子不自带。

**section 算子族**：新增 `src/docgen/models/rules/render/section-ops.ts`，注册 `title` / `obligations` / `definitions` 三项；`renderBody` 拆成这三段后删除或降为兼容转发（与 B4 的 `sections.ts` 转发同策略）。

**SECTION_OPS 分载体**：推荐 `SECTION_OPS_BY_CARRIER = { agent: AGENT_SECTION_OPS, rule: RULE_SECTION_OPS }`；`SECTION_OPS` 保留为 `AGENT_SECTION_OPS` 的别名一个版本（同 Q-5 并存策略），14 席 sha 相等后删别名。门 15 与 `kind.ts` 改读 `SECTION_OPS_BY_CARRIER[carrier]`。

**解析路径**：`resolveSkeleton('rule', type, { root })` 读 `skeletons/rule/base.json`；`SKELETON_PATH_UNKNOWN` 的字段表按 carrier 取（agent 用 `BaseModel.fields`，rule 用 `RuleModel` 字段表），否则 `title` / `definitions` 会误红。

**门 15 双 carrier**：`check-operator-system.mjs` 从硬编码 `skeletons/agent` 改为遍历 `SUPPORTED_CARRIERS`；每个 carrier 各跑十条；输出前缀区分 `agent` / `rule`。负例：给 rule base 注入未知节 `id` → `SKELETON_OP_UNKNOWN : 1`。

**prose-scan 双 carrier**：`SECTION_SRC` 从单文件改为 `{ agent: 'src/docgen/models/agents/render/section-ops.ts', rule: 'src/docgen/models/rules/render/section-ops.ts' }`；`PROSE_SECTIONS` 按 carrier 取；分母非空断言对两个 carrier 都成立。

**验收**：rule 产物 `output/rules/evidence-before-conclusion.md` 逐字节不变；`npm run rules:check` exit 0；门 15 对 rule 十条全 0。

**取舍**：3 节比 1 节多写两个 section 算子，但换来 rule 段序可数据化、可派生、可校验；若 Q-13 选 B（1 节 body），则本批只打通 carrier 通路，拆节留到下一个派生，PRD 仍需保留「rule 至少 1 节骨架」的出口。

#### 3.4.3 carrier 泛化

- 类型：`export interface Skeleton { version: number; carrier: 'agent' | 'rule'; ... }`；`SUPPORTED_CARRIERS = ['agent', 'rule'] as const`。
- 校验：`parse-skeleton.ts:57` 改为 `if (!SUPPORTED_CARRIERS.includes(s.carrier)) throw fail('SKELETON_PATH_UNKNOWN', ...)`。不新增第十一码，复用现有码，保持「十条」口径不变。B23 新增的 `PATH_UNRESOLVED` 属 load 期引用校验族，**不计入骨架十码**。
- 路径：`skeletons/<carrier>/base.json`；`mergeOf` 的 `dir` 已按 carrier 拼，只需放开 carrier 校验。
- 字段表：`PATH_ROOTS` 按 carrier 取；rule 的顶层字段表需登记 `title` / `definitions` / `assert` / `when` / `scope`。
- 回归：agent 14 席 sha 全等；`npm run agents:verify` exit 0；rule 产物 0 diff。

#### 3.4.4 合并算法第 4 步

现状 `mergeOf` 在应用派生后只查「有无必填」（`parse-skeleton.ts:136`），未重跑六条。补：

```ts
// 应用派生之后、合并后四条之前
const merged: Skeleton = { ...base, sections: out }
checkBeforeMerge(merged, `${carrier}/${type || 'base'} 合并结果`)
```

`checkBeforeMerge` 已有六条：version / carrier / 节 id 在 SECTION_OPS / required 不带 when / id 不重复 / when.path 根在字段表。merged 的 `type` 可能为空，`extends` 也已消费，不影响六条。

**负例**：派生新增 `{ "id": "no-such-section" }` → 第 4 步 `SKELETON_OP_UNKNOWN : 1`；派生新增重复 id → `SKELETON_DUP_ID : 1`；派生给必填节加 `when` → `SKELETON_WHEN_ON_REQUIRED : 1`。三条都必须在合并后被捕获，不能只在单文件阶段。

### 3.5 modeling-conventions：术、道、产出与回填

**总纲（Q-20：翻译）**：拿到需求后的动作是翻译——把用户逻辑不严谨的话术，译成逻辑严谨、可被算子表现、最终可判的话术。

```text
原话（不严谨）→ 读意思并补全角色 → 严谨话术 → 算子表现 → 可判
```

- 翻译完成判据三条：**角色齐**（主体 / 动作 / 对象 / 条件 / 结果五问无空白）、**无歧义**（一个意思只有一种读法）、**可判**（每个判定点指到 `field` / `op` / `probe`）。
- **总结（Q-21）**：严谨但冗长不算译完，终点是最短直白表述——一个字 / 一个词 / 一个短句能说清，就不许用整段。例：`<序号>｜<规则>（针对<对象>）；出现即违反。` 总结为 `禁止<对象>`。底线是压缩不丢判定点：压完每个判定点仍须指到 `field` / `op` / `probe`，指不到的补承载，补不上按术 6 删。
- 术六步是这条链的六道工序（归位 → 切判定点 → 找承载 → 选算子 → 定形态 → 减法），不是并列方法；其中术 5「定形态」的验收判据即「最短直白表述」。
- **算子 + 数据 = 表达确切逻辑含义的文字（Q-23）**，这是预期而非异常。含义出错按三层归因：缺算子 → 补算子；算子在但选错 / 填错位 → 改数据，不动算子；拼错却查不出 → 补门。不得用「加类型标签」替代「把算子拆对」；入参须自解释，选错由使用者负责。
- 翻译不出来的部分按术 6 删除，不得硬造结构。

职责从「六条通用自查」扩为 **解构 + 拼装**：解构 = 把一句人话拆成可判槽；拼装 = 按骨架把槽还原成产物。骨架选择与派生仍归 x-modeling（`agent-modeling` / `rule-modeling`），本技能只引用。

**删（与新设计冲突，留着会教错）**

| 位置 | 现状 | 为什么删 | v1 状态 |
|---|---|---|---|
| `SKILL.md:17` | 「具体拆解流程归各建模技能，本技能不复述」 | 与「解构归本技能」正相反 | 句子已删，但职责仍写「只做一件事：给出…六条自查」，未改 |
| `model-contract.md:73` | agent 段清单 6 个 | 代码 11 个段函数；B5 后由骨架给，留下即第二源 | 台账记「分项被过删」，本窗口未复核 |
| `prose-scan.mjs:8` | `SECTION_PROSE` = 方法体 CJK 字面量 | 字形（`## 本席清单`）不算散文，按旧口径会把合法字形判红；扫描目标 `SECTION_SRC`（`prose-scan.mjs:48`）在 B4 后只剩转发，须同批切到 `section-ops.ts` | v1 已做（B4 前移） |
| `conclusions.md:25` | 叫法「新四码」 | 与本文语义四码同名不同义 | 已做（C9：0 命中） |

**改（事实或术语已错）**

| 位置 | 问题 | 改法 | v1 状态 |
|---|---|---|---|
| `model-contract.md:17` | 「`OPERATORS` 60 条」 | 实测 103；同时补 `SECTION_OPS` 与骨架一节 | 已做（C9：0 命中） |
| `SKILL.md:22` | 「落不下就回退改文案或交人」 | 出口改为 `NO_OPERATOR` / `NO_CARRIER`；新增算子走评审 | 已做（现文 L32） |
| `check-model-prose.mjs:13` | 禁键缺 `reason` | 补 `reason`（模型里 0 处使用，加了不破存量） | 台账记已做，本窗口未复核 |
| `conclusions.md` | 只有归置类码 | 补语义四码 + 骨架十码 + 「码 → 器 → 命令」索引 | 台账记已做，本窗口未复核 |
| `examples.md` | 5 条判例无骨架 / 解构 / 拼装 | 各补一条正反例 | 未做（C4 判例不可执行） |

**新增**

| 文件 | 内容 | v1 状态 |
|---|---|---|
| `references/decomposition.md` | 解构四步 + 换席 / 删除 / 可判三测试 + 散文三问 + 「句子 → 槽」对照（道术 §5–§8 经 Q-16 搬出） | 已建，未成为流程入口 |
| `references/dao-shu.md` | 道三问 + 道术关系 + 术六步 + 四条硬判据（Q-16 落点） | 待 B12 拆出 |
| `references/assembly.md` | 拼装四条 + 骨架选择只引用不决定 + `when` 两种原子（`{path,exists}` / `{key}`）+ 数组即全部满足 + 骨架禁描述键 | 已建，未成为流程入口 |
| `references/carriers.md` | agent / rule / skill 三张槽表与各自 `base` 引用 | 已建，只写到 agent，rule 侧待 v2 补 |

**§3.5 的 v2 追加项**

1. `SKILL.md:17` 与 `description` 改为「解构 + 拼装」职责，六条自查降为其中一节，不再是全部职责。
2. `SKILL.md` 增加「按载体查槽表」入口：agent 11 节、rule 3 节（Q-13 裁定后）。
3. `carriers.md` 的 rule 表补 3 行（`title` / `obligations` / `definitions`），每行给「句子 → 槽」示例。
4. `examples.md` 新增 3 类判例共 6 条（骨架 / 解构 / 拼装各一正一反），每条给命令与期望 exit。
5. 「码 → 器 → 命令」索引补 v2 新码：`TEXT_NO_SENTENCE`、`PATH_UNRESOLVED`、rule 侧 `TYPE_*`；`SKELETON_CARRIER_UNKNOWN` 不新增，复用 `SKELETON_PATH_UNKNOWN`。

**术语避让**：仓库已有 9 张契约卡（`data/docgen/models/contracts/<carrier>/<slot>.md`，六栏，`check-contracts.mjs:18` 的对象），本文旧稿把 `BaseModel.fields` 也叫「契约卡」——已全文改称「字段表」，不再混用。

**脚本处置**：动 4 个——`check-model-prose`（补禁键，B8）、`prose-scan`（`SECTION_PROSE` 口径与目标，**前移到 B4**，否则 B4 之后 `npm run check` 直接红）、`check-expressiveness`（跟改，B4）、`check-operator-system`（扩门 15，B6）；`check-contracts` 与六器（slots / single-source / attribution / vocab / skill-refs）不动。v2 新增 `check-inline-prose`（或并入 `check-model-prose`）。

#### 3.5.1 拆解产出格式与回填映射

**产出格式（三列对照，逐句一行）**

| 句子 | 判定点 | 承载 |
|---|---|---|
| 逐字摘原句 | 换值测试能切出的点（可多个） | `field:<路径>` / `op:<算子 id>` / `probe:<命令或判据>` |

**回填映射**

| 拆解结果 | 回填到 | 判据 |
|---|---|---|
| 判定点 | 模型 `sections.<节 id>` 的节点数组，顺序即产物句序 | 骨架须有该节 id；无该节 → 回 §3.3 换骨架 |
| 并列 / 择一 / 条件 | 组合算子节点（`objectList` / `choiceList` / `anyOf` 等） | 算子须已在注册表；不在 → 走算子评审，不新建 |
| 单值 | 字段（`field`） | 字段须在类型字段表内；不在 → 回 §3.1 补类型或改判 |

**3 轮计数写在哪**：同一句每回一次 §3.5 计一次，计数与「卡点 / 已试拆法 / top3」写入本次建模记录（`docs/reports/` 下当批文件）；满 3 次即停并问人。

#### 3.5.2 道术尺子与判例库

**落点**：`skills/modeling-conventions/references/dao-shu.md`（道三问、道术关系、术六步、四条硬判据；Q-16 从 `decomposition.md` §5–§8 搬出，原节留指针）与 `examples.md` §9（六类判例，每类「场景 / good case / bad case」三段）。以 references 为准，本节只给指针与批次，不复制正文。

**道术关系（需求，B12 落地）**：现状 `decomposition.md` §6（Q-16 搬出后为 `dao-shu.md` §6）仍是「先道后术」三句；B12 改为四步：术先拆、道后验、不符重拆（同一句最多 3 轮）、三轮不定带「卡点 + 已试拆法与失败点 + 2–3 个候选方案及代价」问人。验收见 V-32。

**术的更新（评审后，B12 落地）**：

1. **术 2 切判定点**改三步换值测试：① 记当前值 v；② 换最小非法值 v′（空串 / 缺项 / 越界枚举）；③ 跑承载判据，码或产物变化才是独立点；三换均不变则删该点。观测口径：该 section 产物 diff 或 `check-semantic-types` 首行。
2. **术 3 找承载**加记账约束：指不到 `field` / `op` / `probe` 记 `NO_OPERATOR`，不得用「删」代替记账。
3. **§2 三测试扩为四测试**：归位 / 换席 / 删除 / 换值；换值与删除的分工是：删除判「是不是槽」，换值判「是不是独立判定点」。
4. **§8 去重**：通用性、减法优先指向术 6，不两处维护；保留「显示名可删」「文字不许多于结构」两条独立判据。
5. **不新增**：术 7 原意验证（冷读为批次级、不阻断，见 §3.9.2）、术 8 布局形态（已有 `LAYOUTS` 与 `SKILL.md:22`）、判例 7 新增算子前置证明（已有 `SKILL.md:32` 与术 3 出口）。三方评审一致否掉，按减法不写。验收见 V-33。

**用法**：先用术 1–6 拆出「句子 → 判定点 → 承载」三列对照，再逐条对照道 1/2/3；不符则回术 2 / 3 / 4 重拆，同一句最多 3 轮；3 轮仍不定，带卡点、已试拆法与 2–3 个候选方案问人。判定点按换值测试切分，承载只认 `field` / `op` / `probe`；新增字段按术 6 判，使用点少于两处、无校验器就不加。

**取舍**：成本是 references 约 90 行维护量、B12 与 B13 两批耦合、每轮技能加载多读两节；收益是 B13 拆句有统一对照格式。验收主判在 V-25（成句清单 0）与 V-26（`TEXT_NO_SENTENCE` 负例），尺子只是过程指引，不替代机判。

### 3.6 算子与类型：列表 / 语义类型 / 组合 / 词表 / 去散文

#### 3.6.1 列表节点化与三算子拆零件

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
| 组合能力现状（`opNode` / `walk` / `COMPOSE_TABLE`） | 本文 §1.1.1；`src/docgen/models/shared/args.ts:12`、`walk.ts:145`、`operators.ts:1556` |
| 建模六步判定与依据 | 本文 §3.3；research `index.md` 结论 2（`:25`）、结论 12（`:35`）、§5 未验证假设（`:315`） |
| 四码定义与正负例 | 本文 §5.2 |
| 骨架字段与 section 算子化 | 本文 §3.4.1 |
| 拆零件不得碎片化的约束 | research `index.md:29`（结论 6「碎片算子与多句算子都会让一句失去唯一承载者」） |
| rule 骨架与分载体 section 算子 | 本文 §3.4.2 |
| carrier 泛化与合并第 4 步 | 本文 §3.4.3 / §3.4.4 |

#### 3.6.2 类型面扩 rule

现状：`check-semantic-types.mjs:105-108` 对 rule 直接 push 一条 PENDING 并 return；实测 `TYPE_PENDING : 0`，说明该分支连 PENDING 都没进主输出。

改法：
1. **先证伪「直接写进白名单」**：`cnJoin` 定义在 `src/docgen/models/rules/types/schema.ts:130`，不在 `OPERATORS` 注册表；`sem-scope.json` 若登记非算子 id，会命中 `check-semantic-types.mjs:74` 的 `throw bad(...)` → exit 2（判据失能，不是红）。
2. **rule 模型的形态决定扫描面**：rule 模型是 `{name, field}` 数据表（`index.json:37` 的 `allOf` 元素），不是 `{op, args}` 节点树；`isNode` 要求 `node.op`（`check-semantic-types.mjs:80`），入口只从 `model.sections` / `seat.description` 起走（`:139-140`）。父子边只在节点树上存在，所以在 **B18 之前** rule 侧没有可注入 `TYPE_MISMATCH` 的点；B18 把 `Gloss.accepts` / `rejects` 改成 `{op:'cnJoin'}` 节点后节点树成立，注入点随之出现，负例由 V-39 判。
3. **本期口径（已定，Q-17：B 方案）**：动作与验收判据的唯一出处是 §4 B18，本节不复述；本节只补一条比 B18 更严的边界——rule 产物与冻结基线的差异，只允许拼接结构变化，不允许语义变化。
4. 分母：rule 侧 `data/docgen/models/rules/jsons/*/index.json` 的实件数（当前 1），不写死；`TYPE_PENDING` 的理由由 `sem-scope.json` 可选字段 `pendingReason` 承载，无理由则只报 0。

#### 3.6.3 去散文

> 本节所有字段改动先用 §3.5.2 的道术尺子过一遍：每个判定点指到 `field` / `op` / `probe`；指不到就删文字或补结构；新字段先证通用，解释不了不加。

**算子内成句**：对账记录 12 处，已确认样本 5 处：
- `operators.ts:1196` 原文 `return v.landing.kind === 'ledger' ? '判定只记入本轮评审账本，不写盘。' : …`
- `:1224` 原文 `return \`越权清单（${vars[0] ?? ''}）**由越权者写进本人产物**（只限「权限」段所列产物）。${vars[1] ?? ''}\``
- `:1226` 原文 `return '复算由独立于越权者的另一席完成（不得自证），复算结论随该席产物一并留档。'`
- `:1228` 原文 `return \`可复原（tracked）→ 复原命令由你给出、用户执行（禁 agent 自跑 ${vars.map((v) => \`\\\`${v}\\\`\`).join(' / ')}）。\``
- `:1230` 原文 `return '不可复原（gitignored）→ 以轮初快照（本轮开始时记录的原文）为基线，能比对就比对，不能就明写「不可复原 + 缺失基线」。'`

改法：
- `landingLine` 的 ledger 分支不再拼整句：改由 `landing.kind` 的显示名（入词表，判据同 Q-12：无判定词 / 无连接词 / 名词性）+ 算子句框拼接；`landingNotes.ledger` 的整句值退役（与 Q-12「整句不得入库」一致）。
- `obligationLine` 的四个分支改为「id + 词表槽」：`record` / `recompute` / `restore` / `baseline` 各给一个模板与词表键，整句由模板拼；词表进 `_shared.json`，模型只给 id 与 vars。
- 其余 7 处按同一模式处理；B13 开工时先产出「成句清单」再改，清单落 `docs/reports/`。

**调用点内联散文**：新增 `TEXT_NO_SENTENCE` 的内联散文分支（同一码名，不另设 `INLINE_PROSE`），扫模型节点树里作为 `text` 实参的字符串；判据：含 `。` 或 `；` 或两个以上 `，`，且父节点是文本类算子。允许字形白名单：`，因为`、`且`、`或`、标题模板。负例：给 `duty` 的 `text` 塞一句完整句子 → 1 条红。

**`_shared.json` 裁决**：14 处命中里 13 处是 `"kind": "description"`（节点类型），1 处是 `_shared.json:281` 的 `"note"`（内容为 `parts` 结构节点，含 slot 引用）。两者都有 id/结构承载，不属散文。结论：数据层散文缺口只剩算子成句与调用点实参两处，D4 从「14 处待核」改为「已核，0 处违规」。

#### 3.6.4 词表单源

`landingVerbs` 5 键同值（`_shared.json:1754-1760`，C12）。改为：

```jsonc
"landingVerbs": {
  "default": "写回 ",
  "overrides": {}
}
```

读取处改为 `landingVerbs[k] ?? landingVerbs.default`；`overrides` 为空时产物不变。验收：`rg -c '"写回 "' data/docgen/models/agents/jsons/_shared.json` → 1；14 席 sha 全等。

#### 3.6.5 README 尺子修正

1. `README.md:158` / `:162` / `:163` / `:165` / `:166` 的 18 改 14；C10 实测 `output/agents/*.md` 14 个。
2. `README.md:130` 与 `:142` 的冲突按 Q-12 已裁决落文：模型里的整句说明按散文处理，判定点必须有结构承载；`README.md:142` 的「模型数据值」只覆盖显示名与短值，不覆盖整句判定。
3. `README.md:148` 与算子成句：B13 清零后自然一致；若保留任何成句，必须在 README 写明例外并给 id，否则删。
4. `README.md:150` 调用点内联散文：B13 检查器上线后，在 README 加命令指针（`check-operator-system` 的 `TEXT_NO_SENTENCE`）。

### 3.7 判据与门禁：四码 / 13 门 / 散文 / 承接面

**判据承接面（2026-12-10 三方审计，账本 `.session/reviews/2026-12-10-panel-script-vs-skill-boundary/submission.md`）**

| 面 | 门 / 项 | 承接 |
|---|---|---|
| 形态与元数据（10 门） | 1–5、12 判算子注册表；8、9 判 `text` 元数据；10 判台账 sha；15 判骨架 | 已由 script 承接，不搬进技能 |
| 依赖启发式（3 门） | 6、11 吃 `sentence-audit` 的归属；7 靠 `JUDGE_WORDS` 五词 + `若/当` 正则 | script 照跑，但维护面在词表与断句 |
| 决策本身（无器） | 术 1 归位、术 2 的动作编排、术 5 定形态、术 6 减法、道 1/2/3 | 留在建模侧；门只判该术产物的形态 |
| 人工台账 | `NO_OPERATOR` | 不设自动器，且**不交门 11**：门 11 分母是产物句，覆盖不到「有槽无算子」这类出不来句子的情形；分母写死为「每批建模」 |

门 15 口径：本期派生骨架为 0，十码中合并后 4 码记 n/a（输出 `skeleton-derived 0`），且该门 `ok` 为 `red === 0`、不要求分母 > 0。故 `gates 13/13` 只能读作「11 门有分母 + 门 15 六码」全绿，不可读作 13 门都判到了。

本节机判锚（按审计结论不新增 V）：`rg -c "^\| \`check-operator-system\` \| 判：语义四码" docs/prd/20261210165928-operator-lego-foundation-v2/index.md` → 0。正则锚定表格行首，避免把本条锚文本自身算成命中。

**AI / 脚本分工**：AI 做草稿、选骨架、提派生、二次改与解构判断；脚本做拼装、出句、判据与回滚验收。AI 不直接改产物、不参与校验与出句（与 §2 非目标一致）。

**二次改的入口**：产物不符时只走三条回流——四码红回「可判落槽」（AI 重拆）、sha 不符回「sections 组装」（脚本重出句）、冷读不足回「归位」（人澄清），口径见 §4「迭代与收敛」。

**x-modeling 三动作对照（v2 新增，写进技能正文）**

| 动作 | 输入 | 判据 | 输出 | 禁止 |
|---|---|---|---|---|
| 选骨架 | 载体 + 类型 | `skeletons/<carrier>/` 下 `type` 精确匹配；无匹配用 `base` | 骨架文件路径 + 合并后节表 | 在代码里写段序 |
| 提派生 | 与 base 的节级差异 | 跨 ≥1 个节的结构差异；文案差异不建 | `skeletons/<carrier>/<type>.json`，只写差异 | 复制整份 base |
| 二次改 | 产物不符 | 先查节序 / 必填，再查模型节点树 | 改后的 `index.json` | 手改 `output/**` |

### 3.8 渲染与产物：generate / gate / 基线 / 登记

| 步 | 命令 | 写什么 | 失败回哪 |
|---|---|---|---|
| 1 generate | `node src/docgen/builders/cli.ts generate --kind <k> --name <id> --apply` | 只写 `output/<kind>/`（`cli.ts:226-232`） | 渲染抛错 → 回 §3.5 改模型 |
| 2 gate | `node src/docgen/builders/cli.ts gate` | 只读：渲染文本 vs 盘上 + `BaselineDrift`（`gate.ts:1`） | 漂移 → 回 §3.5；环境错 exit 2 → 停 |
| 3 基线 | `npm run baseline:update` → `npm run baseline:check` | `data/docgen/models/<kind>/jsons/<id>/_baseline.json` | Mismatch → 先确认改动是否预期，否则回 §3.5 |
| 4 登记 | rule 须出现在 `rules.json`（`rules/kind.ts:57` 的 `register.key='rules'`） | 无新增 rule 则清单不变 | 未登记 → `gate.ts:48` 报 `unregistered` |

**注意**：`--preview` 分支写 `tmp/preview`，不是产物（`cli.ts:181-190`）。

### 3.9 全量回归：15 件 L1 + L2 双读

**基准**：`data/archive/originoutput/`（14 席 + 1 rule，冻结于 2026-12-10，清单 `sha256.json`）。

| 层 | 谁跑 | 怎么跑 | 判据 | 失败回哪 |
|---|---|---|---|---|
| L1 结构 | script | `node src/docgen/builders/cli.ts gate` + `Get-FileHash` 15 件对照 `sha256.json` | 除 landing 行外 sha 相等；节序 / 义务条数 / 触发与落点行相等 | 结构不等 → 回 §3.5 改模型 |
| L2 语义 | AI 双读 | 逐件读 `originoutput/<x>.md` 与新 `output/<x>.md`，按三档判 | 等价 / 更好 / 变差；不要求逐字一致 | 「变差」≥1 件 → 回 §3.1 改算子渲染，不许手改产物 |

**记录**：15 行表落 `docs/reports/2026-12-10-operator-lego-foundation/semantic-regression.md`，一行一件，列：文件 / L1 结论 / L2 档位 / 若变差则改哪条算子。
**节奏**：L1 一次跑完 15 件；L2 一件一行读，不合并、不抽样。

#### 3.9.1 端到端拆装演练记录

**输入**：一段 agent 描述（取 `output/agents/reviewer-audit.md` 的 description 段）+ `skeletons/agent/base.json`；一段 rule 描述（取 `output/rules/evidence-before-conclusion.md` 的义务段）+ `skeletons/rule/base.json`。

**步骤**：
1. 解构：按 `decomposition.md` 四步，把描述拆成「句子 → 槽」表。
2. 落槽：每个槽给 `path` / `op` / 值来源。
3. 选骨架：确认 `base` 够用，或给出派生理由。
4. 写模型：产出 `index.json` 草稿到 `tmp/e2e/`（不入 git）。
5. 跑判据：四码 + 门 15 + `check-model-prose`，全 0。
6. 出产物：`npm run agents:preview -- --name <seat>`（rule 用 `rules:preview`），与现有产物逐字节比对。
7. 记录：命令、exit、diff 结论落 `docs/reports/2026-12-10-operator-lego-e2e/`。

**验收**：两份记录齐全；产物 0 diff；任何一步红都算演练失败，不许手改产物绕过。

#### 3.9.2 验收命令修正与冷读留档

**命令修正**：
- `reason`：`rg -n "\breason: '" src/docgen/models/shared/operators.ts` → 0。
- `TYPE_SECTIONS`：`rg -n "TYPE_SECTIONS" src --glob '!**/test/**'` → 0。
- `SECTION_OPS`：`node -e 'import("./src/docgen/models/agents/render/section-ops.ts").then(m => console.log(Object.keys(m.SECTION_OPS).length))'` → 11。
- `extends`：`rg -l "extends" data/docgen/models/skeletons/` → 0。

**冷读留档五栏**（V-7 重做）：
1. agent ID（独立 subagent，非本会话自写）；
2. 8 问原文；
3. 逐问答案；
4. 计分（≥7/8 为观测通过，不阻断）；
5. 只读声明（未写任何文件）。

落盘：`docs/reports/2026-12-10-operator-lego-cold-read/`，文件名带 agent ID。

### 3.10 骨架 template 与 writing skill 生成（纯 script）

**问题**：写草稿没有结构参照，到 conventions 才发现句子归不了位、反复回拆。解法是把每个 carrier 已有的整套骨架预先摊成 template，写草稿时照着填。

**架构**（AI 只在「写草稿」出现）：

```mermaid
flowchart LR
  subgraph SRC["唯一源"]
    SK[("data/docgen/models/skeletons/carrier/*.json")]
    DS[("references/dao-shu.md<br/>道三问 / 术六步 / 硬判据")]
  end
  subgraph GEN["纯 script"]
    G1["skeleton-template<br/>resolveSkeleton 逐份展开"]
    G2["skill-builder<br/>hbs 渲染 + 注入指针 + 扫描索引"]
  end
  subgraph OUT["生成物（入库，勿手改）"]
    T[("skills/writing-<carrier>/assets/templates/")]
    S[("skills/writing-<carrier>/SKILL.md")]
  end
  subgraph USE["使用（AI）"]
    D["读 SKILL.md → 按清单打开 template → 写草稿"]
    C["conventions 拆解 + 道验 + 回填"]
    M[("模型 JSON → output")]
  end
  SK --> G1 --> T
  DS -->|只注入指针，不复制| G2
  T -->|扫描清单| G2
  G2 --> S
  S -.->|链接，不内嵌正文| T
  S --> D --> C --> M
```

**生成器职责**：

| 生成器 | 路径 | 输入 | 输出 | 规则 |
|---|---|---|---|---|
| `skeleton-template` | `scripts/common/tools/skeleton-template.mjs` | 全部骨架（`resolveSkeleton` 读 `data/docgen/models/skeletons/<carrier>/*.json`） | `skills/writing-<carrier>/assets/templates/<carrier>/<type>.md`：完整节序 + 逐节「id / 必填或可选 / when 摘要」+ 首部差异行 | 同输入两次字节相等；`--check` 不一致 exit 1 |
| `skill-builder` | `scripts/common/tools/skill-builder.mjs` | `.hbs`（`scripts/common/templates/writing-<carrier>.hbs`）+ `dao-shu.md` 指针 + assets 扫描清单 | `skills/writing-<carrier>/SKILL.md` | 同输入两次字节相等；`--check`；只内嵌「type → 路径」清单，不内嵌正文，不复制道术 |

**hbs 固定段**：

| 段 | 内容 | 来源 |
|---|---|---|
| frontmatter | `name`、`description`；触发词只写「写草稿」 | 写死 |
| 触发与边界 | 何时用我；何时走 x-modeling / conventions | 写死 |
| 通用写作规则 | 三条：frontmatter 合法、引用可解析、正文不写实现（每行一条，低于 `SKILL_COPY` 阈值） | 写死 |
| 道术 | 只放指针：`references/dao-shu.md` + 何时读它 | 注入指针 |
| 选 template | type 精确匹配 → 无匹配用 `base.md`；判据一行 + 指向 `skeleton-selection.md` | 注入一句 + 指针 |
| template 清单 | 本 carrier 全部 `type → 路径` | 扫描 assets |

**触发条件**：改模板正文不重生成 SKILL.md；增删 template 必须重生成（清单变），由 `--check` 兜底。

**产物位置**：本批写 `skills/writing-agent/`、`skills/writing-rule/`（新建）；`skill-modeling` 落地后只改输出根为 `output/skills/`。

**共享 reference 与 Q-16**：
- 新建 `references/dao-shu.md`（道三问 / 道术关系 / 术六步 / 四条硬判据），`decomposition.md` §5–§8 改指针 —— Q-16 已裁（A），执行归 B12。
- 新建 `references/skeleton-selection.md`（type 匹配 → base → 差异跨 ≥1 节才建派生），x-modeling 与 writing skill 共用；B12 的「选骨架」段改为引用它。
- 两份 reference 在 SKILL.md 里只放指针：`SKILL_COPY` = 跨技能连续 ≥3 行 + 块长 ≥80 字符 + 含判据词，三条同时满足才红。
- V-33 拆两条命令：`## 2 四测试` 仍扫 `decomposition.md`；`三步：①` 与 `不得用「删」代替记账` 扫 `dao-shu.md`。

**与 v2 其他节的关系**：不改 Q-10 三动作归属；§3.3.2 起草稿前加「读对应 template」；不与「skill 载体移出本版」冲突（writing-* 是项目级建模辅助技能）。

**本期保留理由**（评审卡 25 的反驳已裁，保留）：删掉 B17 会让 §3.3.2 的起草稿退回手抄骨架；template 与 `SKILL.md` 都是可由 `--check` 复算的生成物，成本一次性、收益本期即用；`skill-modeling` 只是将来复用同一生成器，不在本期实现，也不构成额外成本。

## 4 落地顺序

> **出口口径**：每批出口只列该批改动面的定向判据，不跑全量门。**批出口 B16** 跑 `npm run check:impact`（L3），exit 0 且输出不含「本会升级全量」；`npm run check`（L4）只在**送审 / 交付**节点跑，末行须为 `check 全部通过`，不接受 `--skip-tests` 打出的 `check 部分通过`。B0–B7 出口中的 `npm run check` 是 v1 已完成记录，不再执行。
>
> **前置门**：`npm run check` 开跑前先验 `output/agents`、`output/rules`、`output/registry`、`output/registry/attribution.json` 四件齐不齐，缺任一直接打 `check 未通过` 并 exit 1。干净环境须先按序跑 `npm run agents:generate`、`npm run rules:generate`、`npm run index:write`、`npm run attribution:write`；这四条缺失属环境未初始化，不是代码红。
>
> **编号口径**：B17 拆为 B17a / B17b / B17c / B17d 四个子批，故本表实有 28 行、连续编号仍为 B0–B24 共 24 个。按编号计数会漏 4 行，§5.1 的批次列按子批写。
>
> **执行序**：按表序执行，三处例外——B20 先于 B19（B19 新建的九个算子须出生即带 `$$comment`，否则要被 B20 改名两遍）；B18 先于 B15（B15 的 rule 行差异以 B18 记录为准）；B15、B16 收口在 B19 之后（冷读须在卡面定稿后做）。编号只表分组，不表先后。

| 批次 | 内容 | 出口判据 | 回滚 |
|---|---|---|---|
| B0 | 方案 A：B0 声明集合的类型声明 + 组合匹配 + `check-semantic-types`（v1 已完成） | `TYPE_MISSING : 0`；`npm run check` exit 0；14 席产物 sha 全等 | 单 commit 回滚，不动数据 |
| B1 | 方案 B：11 席多元素 `objects` 迁 `objectList` + 1 席 `triggers` 迁 `choiceList` + 三算子拆零件 + `AMBIGUOUS` 检出上线（v1 已完成） | `objectList` 11 席、`choiceList` 1 席；14 席 sha 全等；`AMBIGUOUS : 0`（仅限本项目已迁移面） | 回滚 B1，B0 保留 |
| B2 | 歧义样本转正 + 冷读抽检（v1 类型部分完成，冷读未做） | `reviewer-audit` 的 `seat.triggers` 被判为 `orList`；冷读不在此批登记，归 B16 | 回滚 B2 |
| B3 | 方案 C 步 1：11 段形态统一、`ban` 补 `h`、删 `BLOCK_SECTIONS` 与三元、删尾随空行（v1 已完成） | 14 席 sha 全等；`BLOCK_SECTIONS` 0 命中 | 单 commit 回滚，等价变换 |
| B4 | 方案 C 步 2：建 `SECTION_OPS` 11 项、`sections.ts` 转发、`prose-scan` 同批切目标（v1 已完成） | 14 席 sha 全等；`SECTION_OPS` 11 项；`npm run check` exit 0 | 回滚 B4，B3 保留 |
| B5 | 方案 C 步 3：建 `skeletons/agent/base.json`、`kind.ts` 读骨架、删 `TYPE_SECTIONS`、段内早退上移为 `when`（v1 骨架完成，早退未清零） | 14 席 sha 全等；`TYPE_SECTIONS` 0（排除测试）；base 11 节；`return []` 0；`npm run check` exit 0 | 回滚 B5，B4 保留 |
| B6 | 门 15：骨架十条 + 两条注入负例（v1 已完成） | `SKELETON_*` 全 0；注入未知节 → 1；给 `frontmatter` 加 `when` → 1；exit 1 | 回滚 B6 |
| B7 | 去散文：`reason` 12 处改 `spec`、加骨架键白名单负例（v1 已完成） | `\breason: '` 0；`spec: '` 12；14 席 sha 全等；`npm run check` exit 0 | 单 commit 回滚 |
| B8 | `modeling-conventions` 改造：删 4 / 改 5 / 增 3（v1 只完成机判项，职责未改） | 三条 rg 0；三份 references 存在；SKILL.md 职责改为解构 + 拼装 | 单 commit 回滚 |
| **B9** | **合并算法第 4 步 + carrier 泛化**：`checkBeforeMerge(merged)`；`SUPPORTED_CARRIERS`；`Skeleton.carrier` 联合类型；rule 字段表；**删 `remove` 键（Q-26：子类不得删父类节）** | 三条注入负例在第 4 步红；未知 carrier → `SKELETON_PATH_UNKNOWN`（exit 2）；`rg -n "remove" src/docgen/models/agents/render/parse-skeleton.ts` → 0；agent 14 席 sha 全等 | 回滚 B9，B8 保留 |
| **B10** | **rule 骨架**：`skeletons/rule/base.json` 3 节；`RULE_SECTION_OPS`；`rules/kind.ts` 读骨架；`renderBody` 拆 3 段 | **骨架拆分本身**产物逐字节不变（Q-17 修正：B18 节点化会改文本，差异由 B18 逐行核算）；`resolveSkeleton('rule', 'evidence-before-conclusion')` 返回 3 节（C15）；`npm run rules:check` exit 0；`extends` 0 | 回滚 B10，rule 回到 1 节 body |
| **B11** | **门 15 与扫描面双 carrier**：门 15 遍历 carrier；prose-scan 双文件；`check-semantic-types` 扫 rule（收窄口径见 §3.6.2） | rule 侧 `SKELETON_*` 全 0；`--carrier rule` exit 0 且分母按实件数；`TYPE_PENDING` 带 `pendingReason` 或 0；**不要求**注入 `TYPE_MISMATCH`（B18 前；B18 后归 B18 出口） | 回滚 B11 |
| **B12** | **x-modeling 三动作 + `modeling-conventions` 职责**：两个 SKILL.md 加表；SKILL.md:17 与 description 改；carriers.md 补 rule；examples 补 6 条；抽 `references/dao-shu.md`（Q-16），`decomposition.md` §5–§8 改指针；输入源口径落文（Q-27） | 三关键词在 agent-modeling / rule-modeling 各 ≥3 命中（与 V-22 / C17 同值）；SKILL.md:17 不再写「只做一件事」；两份 SKILL.md 的输入节含「需求文档 / 卡面 / PRD 背景」三源与冲突顺序；6 条判例命令 exit 符合；V-32 / V-33 按新锚复跑 | 单 commit 回滚（只动技能正文） |
| **B13** | **去散文（道术尺子驱动）**：先用 `dao-shu.md` §7 六步逐条产出「句子 → 判定点 → 承载」对照；句子算子成句改词表 / 槽；`landingLine` 用 `landing.kind` 短名 + 句框（不再拼整句）；新增 `TEXT_NO_SENTENCE` 检查器（码名与 V-25 同一）；`_shared` 裁决落文 | 成句清单 0；`TEXT_NO_SENTENCE` 负例 1 条红；`git diff -U0 -- output/agents` 的变更行全部命中 landing 白名单（`判定只记入`），白名单外 0 行，命中行逐条落 B13 记录；`npm run baseline:update` + `npm run baseline:check` exit 0 | 单 commit 回滚（只动算子与词表） |
| **B14** | **词表与 README**：`landingVerbs` 收成 default + overrides；README 18→14；Q-12 裁定落文；L153 加命令指针；`triggerPhrases` 词表完整性校验（V-41） | `rg -c '"写回 "'` → 1；README 18 相关 0；14 相关命中；`triggerPhrases` 被引用 id 集 ⊆ `_shared.json` 键集 | 单 commit 回滚 |
| **B15** | **端到端演练 + 全量 L1**：agent 与 rule 各一份「描述 + 骨架 → 模型 → 产物」记录；另跑 `data/archive/originoutput/` 的 15 件（14 席 + 1 rule）L1：sha / 节序 / 义务条数 / 触发与落点行 | 两份记录齐全；15 行 L1 表除 landing 行（B13）与 writeForbid 行（B19）外全绿；`git diff -U0 -- output/agents output/rules` 的变更行全部命中 landing / writeForbid 白名单，白名单外 0 行；rule 行差异以 B18 的逐行核算记录为准，不重复核算；四码与门 15 全 0 | 不涉及代码回滚，记录留档 |
| **B16** | **冷读与台账**：独立 agent 冷读 8 问；V-2 / V-3 / V-6 当场复跑；gate-record B6 计数修正；B6 / B8 前快照补齐；附录 TC 逐条 | 冷读 ≥ 7/8 且带 agent ID；三条 V 有本窗口输出；台账计数一致；快照文件存在；TC 逐条有结论 | 不涉及代码回滚 |
| **B17a** | **骨架 → template**：`scripts/common/tools/skeleton-template.mjs` + `--check`（完整展开 + 首部差异行），覆盖 `agent/base` | `node scripts/common/tools/skeleton-template.mjs --check` exit 0；连跑两次字节差 0 | 删生成物，骨架不动 |
| **B17b** | **writing-agent**：两份 `.hbs` + `scripts/common/tools/skill-builder.mjs` + `skills/writing-agent/`（仅 agent） | `node scripts/common/tools/skill-builder.mjs --check` exit 0；手改一行 → exit 1 | 删目录，不影响骨架 |
| **B17c** | **writing-rule**：rule 模板 + `skills/writing-rule/` 全部（前置 B10） | 同 B17a/B17b 命令，针对 rule | 同上 |
| **B17d** | **并入 B12，不单列**：x-modeling 两份 SKILL.md 的「选骨架」段改为引用 `skeleton-selection.md` | 复跑 V-22 仍各 ≥3 命中；`rg -n "选骨架" skills/agent-modeling skills/rule-modeling` 只指向 reference | 随 B12 回滚 |
| **B18** | **rule 节点化与 `cnJoin` 类型化（Q-17）**：`cnJoin` 注册进 `OPERATORS`（补 `carries` / `judgedBy`）；rule 的 `Gloss.accepts` / `rejects` 改 `{op:'cnJoin', args}` 节点；`renderGloss` 改读节点 | `--carrier rule` 下 `TYPE_MISMATCH` 负例 1 条红；`cnJoin` 产出判为 `orList`；rule 产物与冻结基线差异逐行核算且无语义变化；testcase 18 条重算记录齐全（分母 = `testcase.json` 的 `cases` 数） | 单 commit 回滚（rule 回到字符串数组） |
| **B19** | **三处 `mode` 拆算子（Q-18，前置 B20）**：`notForbiddenCommand` / `:919` judge / `writeForbid` 各拆三个算子（共九个，一个算子一种逻辑）；`reviewer-actuary` 模型数据改写；算子计数 3 测试改派生（遗留 4） | `rg -n "mode: \{ type: 'enum'" src/docgen/models/shared/operators.ts` → 0；九算子全部注册；`reviewer-actuary` 产物差异逐行核算且无语义变化；14 席用 `git diff -U0 -- output/agents` 比对，变更行全部命中 writeForbid 白名单，白名单外 0 行；18 条 testcase 重算记录（分母 = `data/docgen/models/rules/jsons/evidence-before-conclusion/testcase.json` 的 `cases` 数） | 单 commit 回滚 |
| **B20** | **算子注释字段统一（Q-19）**：① 各族 spec 接口加必填 `$$comment: string`（含 Text / Rule 各族）；② `carriesWhat` 机械改名，缺失者由编译器报出后补写；③ 新检查器：成员访问 0 + 非空数 = 算子数，负例删一条必红；④ 顺序约定「`$$comment` 为算子对象首键」只写约定、不做 AST 机检（成本大于收益） | `rg -n "carriesWhat" src` → 0；`rg -n "\.\$\$comment" src scripts` → 0；非空 `$$comment` 数 = 算子总数；产物 sha 全等 | 单 commit 回滚 |
| **B21** | **判例与判据补充（Q-18～Q-21）**：4 条判据进 `dao-shu.md`（翻译总纲、最短直白总结、枚举参数化禁令、注释字段规则）；4 类判例进 `examples.md`（句框 vs 成句、词表命名空间 vs 模型字段、翻译前后、总结前后），每类三段式（场景 / good / bad）+ 证据锚 | 8 类各 ≥1 组；每条证据锚可打开（path:line 或命令）；`examples.md` 每类各含一段场景 / 一段 good / 一段 bad | 单 commit 回滚（只动技能正文） |
| **B22** | **名词审计与处置（Q-22）**：按三步术扫描 `data/docgen/models/**/jsons/**`（排除 `_baseline.json`）；产出「字段路径 / 值 / 判定 / 处置」四列清单；减法项删杂质，重构项换算子组合或改结构；术写入 `modeling-conventions` references | 清单覆盖全部字符串值、每条有判定与处置、无「待定」；减法项产物 0 diff；重构项差异逐行核算；术在 references 中 ≥1 处 | 单 commit 回滚 |
| **B23** | **类型表补到叶子 + 引用路径校验（Q-24）**：把 `BaseModel.fields` 的 `outputFormat` / `sections` 等补到叶子（不新建路径表）；load 期遍历三类路径引用（`when.path` / `args.path` / `nounSource`）逐段校验；`judgedBy` 另判「判定 id 已登记在判据表」；新增 `PATH_UNRESOLVED`，报错含四要素（模型 id / 引用位置 / 路径 / 缺失段） | 表覆盖到叶子且无 `object` 占位；三类各注入一条错路径负例均红且报错含四要素；`judgedBy` 注入一条未登记 id → 1 条红；正确引用 0 红；14 席产物 0 diff | 单 commit 回滚 |
| **B24** | **文档引用检查扩面（Q-25）**：补全 PRD 16 条省略前缀的短路径；`check-skill-refs` 扫描面加 `README.md`、`docs/guide`、`docs/prd`；归档目录按 `skipRefPaths` 排除；正文带「历史件」标记的锚不计死链（本 PRD 1 处：`render/index.ts:7`） | 三处各注入一条死链均红；未标注历史件的死链 0；归档目录不误报；历史件锚不误报 | 单 commit 回滚 |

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
| 7 | 冷读抽检（非必过门） | V-7 | B2 / B16 |
| 8 | 11 段形态统一返回 `Block[]` | V-8 | B3 |
| 9 | section 有身份，独立注册 11 项 | V-9 | B4 |
| 10 | 段序由骨架驱动，三份重复消失 | V-10 | B5 |
| 11 | 骨架十条可判 | V-11 | B6 |
| 12 | schema 里写不进散文 | V-12 | B5 |
| 13 | 注册表无无主散文 | V-13 | B7 |
| 14 | `modeling-conventions` 承担解构 + 拼装 | V-14 | B8 / B12 |
| 15 | 合并后重跑六条 | V-15 | B9 |
| 16 | carrier 泛化，rule 可解析 | V-16 | B9 |
| 17 | rule 骨架 3 节可判 | V-17 | B10 |
| 18 | rule 产物零 diff | V-18 | B10 |
| 19 | 门 15 双 carrier | V-19 | B11 |
| 20 | prose-scan 双 carrier 分母非空 | V-20 | B11 |
| 21 | rule 进类型扫描面 | V-21 | B11 |
| 22 | 两个 x-modeling 三动作 | V-22 | B12 |
| 23 | 技能职责改为解构 + 拼装 | V-23 | B12 |
| 24 | 判例可执行（骨架 / 解构 / 拼装） | V-24 | B12 |
| 25 | 算子内零成句 | V-25 | B13 |
| 26 | 调用点内联散文可判 | V-26 | B13 |
| 27 | 词表单源 | V-27 | B14 |
| 28 | README 尺子自洽 | V-28 | B14 |
| 29 | 端到端拆装演练 | V-29 | B15 |
| 30 | 独立冷读留档 | V-30 | B16 |
| 31 | 道术尺子与六类判例落地 | V-31 | B12 / B13 |
| 32 | 道术关系改为术先拆、道后验、三轮带方案问人 | V-32 | B12 |
| 33 | 术 2 / 术 3 / 四测试按评审更新 | V-33 | B12 |
| 34 | 全量 15 件语义回归（L2，变差即改算子渲染） | V-34 | B15 / B16 |
| 35 | template 与骨架一致（差异行可指认） | V-35 | B17a |
| 36 | SKILL.md 可复算（生成物不得手改） | V-36 | B17b |
| 37 | 道术只放指针、不复制正文 | V-37 | B17c |
| 38 | 派生差异三类可测（加节 / required / when） | V-38 | B9 / B17a |
| 39 | rule 侧 `cnJoin` 类型化 | V-39 | B18 |
| 40 | 三处 `mode` 枚举清零 | V-40 | B19 |
| 41 | `triggerPhrases` 词表完整（被引用 id 必有短语） | V-41 | B14 |
| 42 | 算子注释字段统一为 `$$comment` | V-42 | B20 |
| 43 | 判例与判据沉淀（4 条判据 / 4 类判例） | V-43 | B21 |
| 44 | 名词审计与处置（四列清单） | V-44 | B22 |
| 45 | 三类路径校验 + `judgedBy` 登记断言 | V-45 | B23 |
| 46 | 文档引用可打开（扫描面扩三处） | V-46 | B24 |

### 5.2 验收判据

**语义四码与骨架十码（原文保留）**

| 码 | 触发 | 正例 | 反例 | 输出方 | 批次 |
|---|---|---|---|---|---|
| `TYPE_MISSING` | 声明集合内算子缺 `out` | `occasionBrief.out = 'orList'` | 删掉 `allOf.out` → 1 条 | `check-semantic-types` ① 算子表 | B0 |
| `TYPE_MISMATCH` | 组合点父参数 `argsIn` 与子节点 `out` 不符 | `capabilityAction.argsIn.objects = 'andList'` 收 `objectList` | 往 `text` 位置塞 `judge` 算子 → 1 条 | `check-semantic-types` ② 模型组合点 | B0 |
| `AMBIGUOUS` | 同一节点有两种合法读法（AND / OR）且父参数未声明类型 | `reviewer-audit` 的 `seat.triggers` 声明为 `choiceList` 后读法唯一 | 迁移前同一句可读「三选一」或「前两项并列 + 可选」→ 1 条 | `check-semantic-types` ② 模型组合点 | B1 |
| `NO_OPERATOR` | §3.3 第 4 步承载匹配找不到算子 | 并列句匹配到 `objectList` | 「成本与收益视角」既无算子也无字段 → 记 1 条 | 人工评审，记入该批清单（不设自动器） | 每批建模 |
| `TEXT_NO_SENTENCE` | 句子算子（`operators.ts`）源码里出现整句（句框模板 + 变量拼接不算）；section 算子不扫，理由见 §7 移出表·遗留 19 | 算子返回 `objectList` 片段 | 在 `landingLine` 里写「判定只记入本轮评审账本，不写盘。」→ 1 条 | `check-operator-system`（散文门扩充） | B13 |

`TYPE_PENDING` 是观察码，不属四码，不计入任何断门。四码前三项由 `check-semantic-types` 判，`NO_OPERATOR` 由人工台账记、不设自动器；承接面与缺口见 §3.1「判据承接面」。

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | B0 声明集合（4 组合 + 3 句式 + 子节点算子，共 10 个）全部有 `out` | C1 → 首行 `TYPE_MISSING : 0`，exit 0 |
| V-2 | 往 `text` 位置塞 `judge` 算子必红 | 副本注入 1 处 → `TYPE_MISMATCH : 1`，exit 1（造副本见 C35）；B16 当场复跑并留输出 |
| V-3 | 删一个 `out` 必红 | 副本删 1 处 → `TYPE_MISSING : 1`，exit 1（造副本见 C35）；B16 当场复跑并留输出 |
| V-4 | 列表已节点化 | C5 → `objectList` 11 个文件、`choiceList` 1 个文件 |
| V-5 | 歧义句被类型证明（不靠删字） | `rg -n "choiceList" data/docgen/models/agents/jsons/reviewer-audit/index.json` → ≥1（类型声明落在该席 `seat.triggers`，可观察）；C1 `AMBIGUOUS : 0`；产物仍为「过程标准核对、轮际对账或交付审计」 |
| V-6 | 三算子零件化产物不变 | 前 / 后 sha 清单：14 席全等；B16 当场复跑 `npm run agents:verify` 并留输出 |
| V-7 | 冷读 ≥ 7/8（抽检项，不阻断交付） | 独立 agent 只读卡面答 8 问，按 §3.9.2 五栏落 `docs/reports/` |
| V-8 | 11 段形态统一 | C2 中 `BLOCK_SECTIONS` 0；`rg -n "ban\(M: ModelView, shared: SharedView\)"` → 0；14 席 sha 全等 |
| V-9 | section 算子表 11 项 | C14 → 11；每项只含 `id` / `blocks` |
| V-10 | 骨架驱动段序 | C7 → 11 节 / 9 `when` / 唯一必填 `frontmatter`；C4 → 0（排除测试）；C6 → 0；14 席 sha 全等 |
| V-11 | 骨架十条可判 | C2 → `SKELETON_*` 全 0；副本注入未知节 → `SKELETON_OP_UNKNOWN : 1`；`frontmatter` 加 `when` → `SKELETON_WHEN_ON_REQUIRED : 1`，exit 1 |
| V-12 | 骨架键白名单 | 副本给 `frontmatter` 加 `"description": "…"` → `SKELETON_UNKNOWN_FIELD`，exit 2；原骨架 exit 0 |
| V-13 | 注册表无无主散文 | C8 → `\breason: '` 0；`spec: '` 12；`jobSplit` / `equivalentTo` 是接口字段声明（`operators.ts:145`、`:198`），本版不清理，也不作为判据 |
| V-14 | 技能职责与判据对齐 | C9 → 三条 rg 0、三份 references 存在；B12 追加 SKILL.md:17 与 description 已改 |
| V-15 | 合并算法第 4 步 | 派生注入未知节 / 重复 id / 必填 + `when` 三种副本 → 均在合并后红，exit 1（造副本见 C35） |
| V-16 | carrier 泛化 | C15 → `resolveSkeleton('rule', 'evidence-before-conclusion')` 返回 3 节；未知 carrier → `SKELETON_PATH_UNKNOWN`，exit 2 |
| V-17 | rule 骨架 | C16 → rule base 3 节，`title` / `obligations` 必填，`definitions` 带 `when` |
| V-18 | rule 产物零 diff | `npm run rules:check` → exit 0（含 `TestcaseMismatch : 0`，`models/rules/verify/checks.ts:71`）；`git status --porcelain output/rules` 0 行；`_baseline.json` 的 `testcase.sha256` / `projection.sha256` 与实件一致（`rules/kind.ts:47-53`） |
| V-19 | 门 15 双 carrier | C2 输出含 agent 与 rule 两段 `SKELETON_*` 全 0；rule base 注入未知节 → 1（副本见 C35） |
| V-20 | prose-scan 双 carrier | `prose-scan` 对 `agent` / `rule` 两源各跑一次，分母均非空；rule section 源注入一句成句 → 1 条红 |
| V-21 | rule 进扫描面（收窄口径，B18 前） | `node scripts/common/checks/check-semantic-types.mjs --carrier rule` exit 0；分母 = `data/docgen/models/rules/jsons/*/index.json` 实件数（当前 1）；`TYPE_PENDING` 逐条带 `pendingReason` 或 0；**B18 之前**不要求 rule 侧注入 `TYPE_MISMATCH`（B18 前 rule 模型非节点树，理由见 §3.6.2 第 2 条）；B18 之后的注入负例归 V-39 |
| V-22 | x-modeling 三动作 | `rg -n "选骨架|提派生|二次改" skills/agent-modeling skills/rule-modeling` → 两目录各 ≥3 命中 |
| V-23 | 职责改为解构 + 拼装 | `rg -n "只做一件事" skills/modeling-conventions` → 0；`description` 含「解构」与「拼装」 |
| V-24 | 判例可执行（节点：批出口） | `examples.md` §1–§8 八条各有码名或 rg 锚与期望；逐条用**对应器**复跑，`pass` 类 exit 0、`fail` 类非 0（解析期码为 exit 2，见 §6 / §8）；全量门不在本条跑（L4 归送审 / 交付，见 §4 出口口径）；§9 六类为散文判据，不计入本项 |
| V-25 | 算子内零成句 | 码名单一：`TEXT_NO_SENTENCE`（§5.2 码表补触发条件与正反例）；`rg -c "TEXT_NO_SENTENCE" scripts/common/checks/check-operator-system.mjs` ≥1；原件 0，注入 1 处成句 → `TEXT_NO_SENTENCE : 1` exit 1；成句清单落 `docs/reports/` 且逐条带 `file:line`，不用「B13 自产清单 0 条」自证 |
| V-26 | 调用点内联散文 | `TEXT_NO_SENTENCE` 对原模型 0 条；注入一句完整句 → `TEXT_NO_SENTENCE : 1`，exit 1（码名与 V-25 同一，不另设 `INLINE_PROSE`） |
| V-27 | 词表单源 | C22 → `"写回 "` 1 处（B14 后）；C12 的 5 处为迁移前基线，两者不可混用；14 席 sha 全等 |
| V-28 | README 自洽 | `rg -c "18 席|18 张" README.md` → 0；`rg -c "14 席|14 张"` ≥ 1；Q-12 裁定句存在 |
| V-29 | 端到端演练 + 全量 L1 | 两份记录存在，含命令、exit、产物 diff 结论；15 行 L1 表（14 席 + 1 rule，对照 `data/archive/originoutput/`）除 landing 行（B13）与 writeForbid 行（B19）外全绿，rule 行差异以 B18 记录为准、不重复核算；四码与门 15 全 0。命令：`node src/docgen/builders/cli.ts gate`（首行 agent / rule 计数）+ `Get-FileHash` 15 件对照 `data/archive/originoutput/sha256.json` |
| V-30 | 独立冷读 | 记录含 agent ID、8 问原文、逐问答案、计分；≥7/8；无写盘声明 |
| V-31 | 道术尺子可用 | 用尺子拆 1 条真实句子（取 `_shared.json:389` 的「每行必答…」），产出「句子 → 判定点 → 承载」三列对照并落 `docs/reports/2026-12-10-operator-lego-e2e/`；每个判定点落在 `field` / `op` / `probe` 任一，落不了记 `NO_OPERATOR` |
| V-32 | 道术关系落地 | B12 后 `rg -n "术先拆|道后验|三轮不定" skills/modeling-conventions/references/dao-shu.md` → 3 命中；§6 含「卡点 / 已试拆法 / 2–3 个候选方案」三样 |
| V-33 | 术更新落地 | `rg -n "三步：①" skills/modeling-conventions/references/dao-shu.md` → 1；`rg -n "不得用「删」代替记账" skills/modeling-conventions/references/dao-shu.md` → 1；`rg -n "## 2 四测试" skills/modeling-conventions/references/decomposition.md` → 1（§2 未搬）；`rg -n "^\\| 术 7|^\\| 术 8" skills/modeling-conventions/references/dao-shu.md` → 0 |
| V-34 | 全量 15 件语义回归（L2） | B16 产出 15 行表（14 席 + 1 rule），每行判一档：等价 / 更好 / 变差；B19 改写的 writeForbid 行必有一档结论；「变差」≥1 行即回 B13 或 B19 改算子渲染，不得手改产物；表落 `docs/reports/2026-12-10-operator-lego-foundation/semantic-regression.md` |
| V-35 | template 与骨架一致 | 基线绿 → 交换 `base.json` 两节次序 → `--check` 红且 diff 指向该两节；改一节 `required` → 红且 diff 指向该节「必填/可选」行；还原 → 绿 |
| V-36 | SKILL.md 可复算 | `node scripts/common/tools/skill-builder.mjs --check` exit 0；手改一行 → exit 1 |
| V-37 | 道术不复制（agent 半边；rule 在 B17c 后同法复跑） | `rg -n "dao-shu.md" skills/writing-agent/SKILL.md` → ≥1；`rg -n "切判定点" skills/writing-agent` → 0；`node scripts/common/checks/check-skill-single-source.mjs` exit 0 |
| V-38 | 派生差异可测（首个派生骨架落地时） | 差异行**三类**：`+ 节 / required 变化 / when 变化`（Q-26 后不存在「− 节」）；改 `required` 或加 `when` → `skeleton-template --check` exit 1 且 diff 命中该行；还原 → exit 0 |
| V-39 | rule 侧 `cnJoin` 类型化（Q-17） | `rg -n "cnJoin" src/docgen/models/shared/operators.ts` → ≥1；`node scripts/common/checks/check-semantic-types.mjs --carrier rule` exit 0；把某条 `accepts` 写成 `andList` 的负例 → `TYPE_MISMATCH` 1 条红；`output/rules/evidence-before-conclusion.md:16` 的「仓库、分支或目录」在核算表中有结论 |
| V-40 | 三处 `mode` 枚举清零（Q-18） | `rg -n "mode: \{ type: 'enum'" src/docgen/models/shared/operators.ts` → 0；九算子均注册且各只有一种逻辑；`rg -n "allowOnly\|denyOnly\|signoff-ledger\|deny-by-default" data/docgen/models/agents/jsons` → 0（旧值已不在模型）；`reviewer-actuary` 产物 diff 逐行核算表存在 |
| V-41 | `triggerPhrases` 词表完整 | `rg -o "triggerPhrases', '?[A-Za-z-]+" src -N \| sort -u` 得到的 id 集 ⊆ `_shared.json` 的 `triggerPhrases` 键集；负例：删 `full-read` 一条 → 渲染退化为 id 字面 → 红 |
| V-42 | 算子注释字段（Q-19） | `rg -n "carriesWhat" src` → 0；`rg -n "\.\$\$comment" src scripts` → 0；非空 `$$comment` 数 = 算子总数；负例：删一个算子的 `$$comment` → 检查器红；产物 0 diff |
| V-43 | 判例与判据沉淀（B21） | `dao-shu.md` 含 4 条判据（翻译总纲 / 最短直白 / 枚举参数化禁令 / 注释字段规则），每条 ≥1 命中；`examples.md` 新增 4 类，每类含「场景 / good case / bad case」各一段；每条证据锚可打开；负例：某类缺 bad case 段 → 红 |
| V-44 | 名词审计（B22） | 清单四列齐全且无「待定」；被判定为非名词的值要么已删、要么已重构（按清单逐条复跑 0 残留）；减法项产物 sha 不变；重构项差异逐行核算；名词判定术在 `modeling-conventions` references 中可查 |
| V-45 | 引用路径校验（B23） | 三类各注入一条错路径，报错均含「模型 id / 引用位置 / 路径 / 缺失段」四要素；`judgedBy` 注入一条未登记 id → 1 条红；正确路径 0 红；产物 0 diff |
| V-46 | 文档引用可打开（B24） | `README.md` / `docs/guide` / `docs/prd` 各注入一条死链 → 均红；未标注历史件的死链 0（现存 1 处历史件锚 `render/index.ts:7` 按标记豁免）；`docs/handoffs` 等归档目录不误报 |

### 5.3 复跑命令索引

| 编号 | 命令 | 期望 |
|---|---|---|
| C1 | `node scripts/common/checks/check-semantic-types.mjs` | 首行 `TYPE_MISSING : 0`，exit 0 |
| C2 | `node scripts/common/checks/check-operator-system.mjs` | 末行 `gates 13/13`，exit 0 |
| C3 | `rg -n "return \[\]" src/docgen/models/agents/render/section-ops.ts` | 12 行（B5 后应为 0） |
| C4 | `rg -n "TYPE_SECTIONS" src --glob '!**/test/**'` | 0 |
| C5 | `rg -l '"op": "objectList"' data/docgen/models/agents/jsons --glob index.json`；`rg -l '"op": "choiceList"' data/docgen/models/agents/jsons --glob index.json` | 11 / 1（只扫模型目录；从仓根裸跑会命中本 PRD 的同名字面量） |
| C6 | `rg -l "extends" data/docgen/models/skeletons/` | 0 |
| C7 | 读 `data/docgen/models/skeletons/agent/base.json` | 11 节 / 9 `when` / 必填 `frontmatter` |
| C8 | `rg -n "\breason: '" src/docgen/models/shared/operators.ts`；`rg -c "spec: '" src/docgen/models/shared/operators.ts` | 0 / 12 |
| C9 | `rg -n "具体拆解流程归各建模技能|新四码|60 条" skills/modeling-conventions` | 0 |
| C10 | `Select-String README.md -Pattern '18'`；`(Get-ChildItem output/agents -Filter *.md).Count` | 5 处 / 14 个 |
| C11 | `Get-ChildItem data/docgen/models/rules/jsons -Directory` 中含 `index.json` 的目录数；`output/rules/*.md` | 1 / 1 |
| C12 | `Select-String _shared.json -Pattern '"note"|"description"'`；`"写回 "`；`landingVerbs` | 14（13 个 kind + 1 个 note）/ 5 / L1754 |
| C13 | `git rev-parse --short HEAD`；`git status --porcelain` | `75c98378` / 0 行 |
| C14 | `node -e 'import("./src/docgen/models/agents/render/section-ops.ts").then(m => console.log(Object.keys(m.SECTION_OPS).length))'` | 11 |
| C15 | `node -e 'import("./src/docgen/models/agents/render/parse-skeleton.ts").then(m => console.log(m.resolveSkeleton("rule","evidence-before-conclusion",{root:"."}).sections.length))'` | 3（B10 后） |
| C16 | 读 `data/docgen/models/skeletons/rule/base.json` | 3 节 / 2 必填 / 1 带 `when` |
| C17 | `rg -n "选骨架|提派生|二次改" skills/agent-modeling skills/rule-modeling` | 两目录各 ≥3 命中（B12 后） |
| C18 | `rg -n "只做一件事" skills/modeling-conventions` | 0（B12 后） |
| C19 | `rg -n "18 席|18 张" README.md` | 0（B14 后） |
| C20 | `npm run rules:check` | exit 0（B10 后） |
| C21 | `npm run agents:verify` | exit 0（每次改骨架后） |
| C22 | `rg -c '"写回 "' data/docgen/models/agents/jsons/_shared.json` | 1（B14 后） |
| C23 | `rg -c "TEXT_NO_SENTENCE" scripts/common/checks/check-operator-system.mjs` | ≥1（B13 后）；配合 V-25 / V-26 的注入负例 |
| C24 | `node scripts/common/tools/skeleton-template.mjs --check` | exit 0（B17a 后）；连跑两次字节差 0 |
| C25 | `node scripts/common/tools/skill-builder.mjs --check` | exit 0（B17b 后）；手改一行 → exit 1 |
| C26 | `rg -n "dao-shu.md" skills/writing-agent/SKILL.md`；`rg -n "切判定点" skills/writing-agent` | ≥1 / 0（B17b 后）；B17c 后同法跑 `writing-rule` |
| C27 | `rg -n "cnJoin" src/docgen/models/shared/operators.ts` | ≥1（B18 后） |
| C28 | `rg -n "mode: \{ type: 'enum'" src/docgen/models/shared/operators.ts` | 0（B19 后） |
| C29 | `rg -o "triggerPhrases', '?[A-Za-z-]+" src -N` | 取到的 id 集 ⊆ `_shared.json` 的 `triggerPhrases` 键集（B14 后） |
| C30 | `rg -n "carriesWhat" src` | 0（B20 后） |
| C31 | `rg -n "翻译|最短直白|枚举参数化|注释字段" skills/modeling-conventions/references/dao-shu.md` | 四类各 ≥1（B21 后） |
| C32 | `rg -n "PATH_UNRESOLVED" src` | ≥1（B23 后）；三类注入负例见 V-45 |
| C33 | `node scripts/common/checks/check-skill-refs.mjs` | exit 0（B24 后） |
| C34 | 读 B22 产出的名词审计清单 | 四列齐全、无「待定」、逐行带复跑命令 |
| C35 | `Copy-Item src,data tmp/neg -Recurse -Force`，在副本注入 1 处错配后 `node scripts/common/checks/check-semantic-types.mjs --root tmp/neg` | 注入项红、其余 0；exit 2 = 判据失能（副本缺 `src/` 或 `data/`），不算通过 |

## 6 风险与对策

| 风险 | 触发场景 | 对策 |
|---|---|---|
| 改 `objects` 结构动到 11 席数据 | B1 迁移 | 前 / 后 sha 清单 + 逐席词级 diff；要求 0 席变化，有变化必须逐席解释 |
| 类型声明退化成「文档字段」 | 只写声明不接校验 | V-2 / V-3 必须有注入负例并变红 |
| 参数化回潮（`join` 改名 `style` 回来） | 有人加 `sep` / `style` | 沿用 D-5 黑名单断言（`d-join-structure.test.ts:51`） |
| 拆零件导致一句话失去唯一承载者 | 三算子拆零件 | 整句仍由句框算子承载，列举算子只作子节点（research 结论 6） |
| 产物语用下降（读起来生硬） | 强制按类型排版 | 本期明确只管可判语义，不管语气与修辞；语用另立需求 |
| 段序双源（代码 + 骨架） | B5 迁移期 | 删 `TYPE_SECTIONS` 后用 `rg` 钉 0 命中；`kind.ts` 只读骨架一处 |
| section 与句子算子混淆 | 有人把 section 塞进 `OPERATORS` | 门 15 的 `op` 只查 `SECTION_OPS`；`OPERATORS` 不出现 `kind: 'section'` |
| AI 绕过算子手改产物 | 有人让 AI 直接编辑 `output/` | 产物只由 `cli.ts generate` 写；`check-single-source` 的 `RENDER_DRIFT` 会抓到不一致；冷读只读不写 |
| rule 拆节导致产物 diff | B10 拆 3 节 | 先冻结产物字节基线；拆节只动节间空行归属；diff 出现即回滚，不接受内容变化 |
| carrier 泛化破坏 agent 路径 | B9 改 `parse-skeleton.ts` | 每次改后跑 `npm run agents:verify`；agent 14 席 sha 必须全等 |
| 去散文误伤字形 | B13 清成句 | 白名单：`，因为` / `且` / `或` / 标题模板；白名单进检查器，不靠人记 |
| README 改动引出外部引用失效 | B14 改数字 | 只改事实数字与冲突句；不改章节标题与链接锚点 |
| 冷读被自写冒充 | B16 冷读 | 留档必须含独立 agent ID；无 ID 的冷读判没做 |
| x-modeling 流程写成散文 | B12 改技能 | 只写步骤表与命令，不写理由；理由留在 PRD 与 references |
| rule 侧 `cnJoin` 类型判错 | B11 扩扫描面，B18 节点化 | 先跑一份现状快照；误报不登记例外（遗留 5 已裁「不登记例外」），按遗留 5 的裁法改文案使层级一致；`cnJoin` 走 B18 节点化后由 V-39 判 |
| 生成物被手改 | B17a / B17b 产出的 template 与 SKILL.md | 生成物头部标「勿手改」；`--check` 进 `npm run check`，手改一行即 exit 1 |
| 骨架改动后 template 未重生成 | B17a / B17c 改骨架 | 改骨架必须同批重生成；`--check` 兜底，不一致即红 |
| rule 节点化改产物文本 | B18 把 `accepts` / `rejects` 换成节点 | 先冻结字节基线；只允许拼接结构变化，不允许语义变化；差异逐行核算 |
| 拆九算子改产物 | B19 拆 `notForbiddenCommand` / judge / `writeForbid` | 14 席 sha 除 writeForbid 行外全等；该行差异落 B19 记录 |
| `$$comment` 改名遗漏 | B20 机械改名 `carriesWhat` | 编译器报缺 + 检查器双保险（成员访问 0、非空数 = 算子数）；负例删一条必红 |
| 路径校验误报存量数据 | B23 打开 `PATH_UNRESOLVED` | 先跑存量全量取误报清单；误报靠把字段表补到叶子解决，不许加白名单 |
| 引用检查扩面误报归档 | B24 扫 `docs/prd` | 归档目录按 `skipRefPaths` 排除；先跑存量 0 死链再开门 |

## 7 已裁结论与遗留

**已裁结论**：全部裁定（Q-1～Q-27）连同前置与依据统一登记在 §0 裁定表，本节不复列，避免两处口径漂移。其中 2026-12-09 / 12-10 拍板的 12 条（Q-1～Q-11、Q-14）在 §0 里带更完整的前置与出处，以 §0 为准。本节只保留两块：移出目标完整版本（表）、遗留处置记录（清单）。

**移出目标完整版本（用户 2026-12-10 确认；不是「下次再做」，是判定不进本版，逐项给可核理由）**

| # | 项 | 不进本版的可核理由 |
|---|---|---|
| — | `mode` / `style` 枚举参数 | **已收回本期**（Q-18）：三处全拆、无例外，见 B19 与 V-40 |
| — | 算子计数硬编码 3 测试 | **已收回本期**：B19 拆算子会改总数，硬编码必红（假红），改派生常量并入 B19；原「收益 0」理由不成立（同一事实写三处即多源） |
| — | `carriesWhat` 中文短语 | **已收回本期**（Q-19）：统一为必填 `$$comment`，只作注释、禁止读取，见 B20 与 V-42 |
| 遗留 9 / 13 | skill 载体 | 无 producer（`data/docgen/models/skeletons/` 仅 `agent/base.json`）、无 consumer（`output/` 仅 agents 与 rules），收益 0 |
| — | rule 模型节点化 | **已收回本期**（Q-17）：见 B18 与 V-39；原移出理由（代价与收益不相称）因用户要求做完整而作废 |
| 遗留 19 | `section-ops.ts` 模板句（`:113`、`:126`、`:144`、`:145`） | 它**本身就是段算子**：`neverItemsOf`（`:107`）由 `SECTION_OPS.never`（`:208-217`）调用，中文外壳已在算子内，不存在「待归位」；B13 的「零成句」只针对句子算子（`operators.ts`），**不扫 `SECTION_OPS`**（两套算子，边界写死防误改）；`TEXT_NO_LITERAL` 已覆盖 text 算子侧 |

**遗留处置记录（20 条；已全部裁定，均落正文或有明确出口）**

1. `triggerPhrases`：**不是遗留债，原「数据侧 0 引用」结论不实**——它是词表命名空间，在 `_shared.json:1729`（如 `:1736` 的 `full-read`），代码 4 处经 `ctx.label('triggerPhrases', id)` 取字形（`operators.ts:1445`、`:1446`、`:1472`、`:1534`）。按道 1 属「有 id 承载的显示名」，保留原位；缺的是校验：**被引用的每个 id 都必须在词表里有短语**，缺失时 `ctx.label` 会退化成返回 id，渲染出垃圾字且不报错。
2. 语义类型枚举的完整清单——**已裁（Q-23）**：不扩清单，只保留 B18 需要的 OR 列表定义；「判定值」「引用」不加、不检查。理由：标签是检查器的位置契约，不是帮助理解的手段；含义由「算子 + 数据」表达，错配的根因是算子没拆对，靠加标签治不了。
3. `mode` / `style` 类业务枚举参数 3 处（`notForbiddenCommand` / `:919` judge / `writeForbid`）——**不合道 1（语义在值里）与道 3（写错值不红）**；按术 6 减法，终点是拆成九个算子（一个算子一种逻辑）。**Q-18 已裁：本期全拆、无例外**，见 B19 / V-40。
4. 算子总数硬编码在 3 个测试（`operators-demo.test.ts:16`、`operators-orthogonality.test.ts:16`、`operators-registry.test.ts:13`）——**B19 连带改为派生**：拆算子会改总数，硬编码必红。
5. `senior-sdet.md:10` 的层级混用（顿号在对象层、「或」在动作层）——**已裁：不登记例外**。登记例外等于承认歧义可存在，与道 1 相反；等 B11 实跑，若 `AMBIGUOUS` 真报了，改那句文案让层级一致。
6. 未纳入 B0 声明集合的其余算子（103 − 10）——**已裁（Q-23）**：不为检查而补 `out`。只有当某个门确实要读它时才补；否则「算子 + 数据」已表达含义，补标签只是摆设。
7. rules 侧 `cnJoin`（`src/docgen/models/rules/types/schema.ts:130`）未类型化，其产出的 `output/rules/evidence-before-conclusion.md:16`「仓库、分支或目录」仍轻微可两读；**已收回本期（Q-17）**：B18 做节点化与类型注入，V-39 验收，产物差异逐行核算。
8. 骨架 `when` 与字段表的对齐只到顶层键：`BaseModel.fields` 登记的是顶层字段（`src/docgen/models/agents/types/base.ts:97`），`sections` 的类型是 `object`、没有子结构，所以 `SKELETON_PATH_UNKNOWN` 只校首段；深层（如 `sections.duty`）存在性由运行期 `when` 求值兜底。**已收编 Q-24**：不新建路径表，把 `BaseModel.fields` 补到叶子，再由 load 期对三类路径引用逐段校验（`judgedBy` 另判「判定 id 已登记」），缺失即抛 `PATH_UNRESOLVED`（见 B23 / V-45）。
9. `rule` / `skill` 的骨架：rule 已裁做（Q-9）；skill **移出本版**（无 producer + 无 consumer，收益 0，见 §7 移出表）。
10. `carriesWhat`：**已收回本期（Q-19）**——统一改为必填 `$$comment`，只作注释、任何使用方不得读取；`carriesWhat` 删除不并存。原「不参与判定所以可留」的判定作废（0 消费者 + TS 可写注释 → 留而无用）。
11. 派生准入门槛——**已裁（Q-26）**：派生只能新增节或覆盖节内配置，**不得删除父类的节**；「某类型不要这节」在父类该节写 `when` 表达；文案差异不进派生。原 `remove` 键随 B9 删除。
12. x-modeling 的输入物——**已裁（Q-27）**：需求源 = 用户需求文档原话 + 现有卡面（仅当该席已存在，作事实基线）；PRD 只作背景与约束，不作为需求源。冲突顺序：用户最新裁定 > 需求文档原话 > 现有卡面事实 > PRD 背景。落地 §3.3 输入源段与 B12 落文（B12 出口已加「输入节含三源与冲突顺序」）。
13. 新载体接入：**已裁（保持现状，本期不建 skill 载体）**。`skill-modeling` 的定位与 `agent-modeling` / `rule-modeling` 相同：需求 → 乐高地基（骨架 + 模子 + 算子 + 判据）→ skill 产物，产物须满足道；它是第三个建模技能，不是第四个载体。它落地时才需要载体实现（base 骨架、槽表、section 算子族、判据），届时按 B9 的 carrier 泛化照做。
14. 数据词表整句的裁决（Q-12）：**已裁**。按 `README.md:148` 判：模型里的整句说明按散文处理，判定点必须有 `field` / `op` / `probe` 承载；显示名进词表，句子由算子拼；`display` / `from` 砍掉。
15. rule 骨架节粒度（Q-13）：**已裁（3 节）**。按道 1「顺序写在骨架里」，3 节才把节序搬进骨架；1 节只是壳。B10 按 3 节执行，产物 0 diff 是硬出口。
16. 算子成句「12 处」的口径：B13 开工时先产出清单（文件:行 + 原文），清单之外的成句按新发现处理，不预设上限。
17. 独立冷读的 agent 来源：B16 用 subagent 启动，记录 agent ID；若无法启动独立 agent，V-7 判没做，不许自写冒充。
18. 附录 TC 逐条跑的范围：v1 的 82 条 TC（`docs/superpowers/specs/2026-12-10-operator-lego-foundation-design-testcase.md`）中，「相交」的判定式为：该行「复跑命令」触达的文件集 ∩ v2 改动面（`src/docgen/models/rules/**`、`scripts/common/checks/**`、`data/docgen/models/skeletons/**`、`skills/{modeling-conventions,agent-modeling,rule-modeling}/**`）非空；B16 产出 `docs/reports/2026-12-10-operator-lego-foundation/tc-intersect.md`（TC 行号 / 相交依据两列），82 行逐条标「跑过 / 未相交 + 理由」，不许整段跳过；§5.1 与 §1 的「约 20 条」口径统一为「82 行逐条结论」。
19. `gate-record.md` B6 计数修正：现写 17 条、实际 19 条，B16 改并注明差异来源。
20. B6 / B8 前快照缺失：B16 补当前状态快照（文件哈希 + 命令输出），历史快照不可补，注明「历史缺失」。

## 附录 A 预先设计的 demo 代码与模板（参考）

不适用（本 PRD 无预先设计代码；§3.4.2 的 `base.json` 是设计示例，不是 demo 代码）。

## 附录 B 方案 A/B/C 比较（原文保留，2026-12-10 重排时移入）

### B.1 方案 A：只声明类型，不改数据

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

**改动面**：新增 `sem.ts`、`data/docgen/registry/sem-scope.json`、`operators.ts` 的 **B0 声明集合**（4 组合 + 3 句式 + 子节点算子，共 10 个；集合外 103 − 10 个不要求声明，记 `TYPE_PENDING` 与 §7 遗留 6）、`args.ts` 匹配函数、1 个检查器 + 测试、1 行契约。

**取舍**：不动 14 席数据，产物零 diff。但 A 只判声明与组合，`reviewer-audit` 那处歧义要等 B1 把 `seat.triggers` 声明为 `choiceList` 后才能判为 `orList`（`AMBIGUOUS` 检出随 B1 上线）。

> 方案 B 与方案 C 的正文已承 §3.6.1 / §3.4.1，原文未删；本节只保留方案 A 的对比原文。

