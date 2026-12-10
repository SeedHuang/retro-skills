# 研究稿：从一句话到可判结构——建模方法与算子搭配

> **状态**：结论定稿（2026-12-06，含当日追加 2 条结论 / 1 条坑）；落地由 PRD `docs/prd/20261209094559-operator-lego-foundation/` 承接（进行中）
> **定稿**：2026-12-10（用户确认，designing-testcase-first 代签；作为 PRD 的补充输入）
> **创建**：2026-12-06 12:27:47
> **来源**：本 session 用户七次教学原话（整句当字段 / 只解场景不解一类 / 翻译不是抄录 / 算子怎么组合 / 共性双向与场景 / 语法与客观性 / 介词按角色拆）+ 对 `docs/prd/20261205205804-agent-trigger-capability-model/index.md` 的复核与冷读实测
> **落点**：`docs/research/20261206122747-json-schema-modeling-and-operators/index.md`
> **适用范围**：仓库 `d:\Seed\retro-skills`，`data/docgen/models/agents/`、`src/docgen/models/shared/operators.ts`、`skills/{agent-modeling,modeling-conventions,writing-prd}`
> **回答目标**：面对「一句话里带逻辑」的模型，如何判断该不该拆、拆到哪、落到哪个字段、由什么算子出句？这套方法能否复用到别的句子与席？
> **设计准则指针**：本稿结论在设计侧的承接纲见 `README.md` 的「设计准则：可判层」（语义写在结构里、形态写在算子里、顺序写在骨架里、正确性写在判据里）
> **数字取数命令**：`node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');console.log(Object.keys(s.triggerPhrases).length)"` → 输出首行 `7`
> **查无记录**：范围 `skills/writing-prd`；检索式 `痛点|根因|背景|为什么现在|动机|后果`；结果 `0 条`（2026-12-06）

> 说明：本稿只写研究结论、经验与踩坑；落地方案由 PRD / spec 承接，不在本研究范围。

## 1 结论

**核心（总纲）**：一句话的模型化，只有三条同时成立才算完成——

① **语义清晰**：每个槽说得清装什么、能填什么值、空值什么意思；
② **意图可测**：每条意图能落成断言，有正反例、有失败码；
③ **只存一份**：同一语义只有一个来源，第二处只能引用或取同一渲染结果。

三条互不蕴含：实测里「只存一份 + 读得懂」成立时，「可测」仍然失败（§6 V6）。判断一段文字归谁，用两条测试——**换席测试**（换个席还成立吗）、**删除测试**（删了会不会丢判定）：两者都指向「内容进数据，逻辑与布局归算子」。

1. **看问题先看三件事**：同一语义是否有多份载体、字段角色是否装错语义、每个修饰词是否有判定含义。三者任一成立，就不是改文案的事（E-13 教 1；E-4、E-5）。
2. **建模四步**：归位（八类部件）→ 拆原子（以「可单独判定」为界）→ 判修饰符（升槽 / 删 / 改形）→ 落槽（值只能是 id、枚举、数字或引用），句子交给算子（E-11、E-15）。（落地版的四步与命名见 PRD §3.4，与本条不等同）
3. **翻译不是抄录**：输出槽位值，不保留原句语序与修饰语——「专门」删、「被忽视的」升为判据、「设计并编写」降级为动作 + 方式（E-13 教 3；E-14）。
4. **结构分析三问**：最大共同性（21 个 trigger 的公共字段）、扩展性（加条件不改能力、加能力不改条件）、必填 / 非必填（省略 = 不设限）；答不出就不算建模（E-13 教 1；E-16、E-2）。
5. **判断「解决了一类问题」**：换一句话、换一个席仍成立；只修 `testcase-design` 一句仍是场景解（E-13 教 2；E-1）。
6. **算子组合**：布局给位置、视图给值、算子给句；一能力一节点；用 id 引用而非下标；碎片算子与多句算子都会让一句失去唯一承载者（E-12；推断）。
7. **静态门只验形态**：引用悬空与判据产出不同源都逃得过扫描，只能靠冷读八问发现（E-8）。
8. **共性要双向看**：先取全集共性定核心（`id` / `kind` 21/21），再对非共性问四件事——子群体共性（`objects` 13/21、`perspective` 11/21 都集中在 dispatch 席）、现役场景、未来场景是否必现、删了是否丢失判定；按真实价值决定存留（E-13 教 5；E-16）。
9. **语法只给形式，动词给框架**：语法拆出成分与形式类；介词短语不是一类——`for sb`（受益者）、`for sth`（目的）、`in some way`（方式）、`with tool`（工具）、`to X`（落点）是不同角色，角色由动词论元框架决定；同形歧义必须改名或拆槽（E-13 教 7）。
10. **每个词必须客观可判**：形容词/副词先做客观性测试——能转成阈值、枚举或引用就落槽（"充分" → 依据锚 ≥ 2、来自 ≥ 2 个文件，E-17；"被忽视的" → `sdet.blind-spot`），转不了且删了不影响判定就删；定义里冒出新形容词要继续递归（"好 → 友善"示例，E-13 教 6）。
11. **字段存留决定算子参数**：不为无场景的槽写算子分支；算子 args 按动词框架生成，而不是平铺可选槽；删掉 `text` 这类无场景字段，4 个 brief 算子的 `x.text` 分支才该消失（E-13 教 5、教 7；E-1 佐证 `text` 0/21）。
12. **归属只有三种**：内容进数据（id / 枚举 / 数字 / 引用）；连接、断句、排列、前缀、缩进归算子；槽名查词表，不许自造。复合算子由基础算子组成，必须能展开成「取值 / 逻辑 / 布局」链；展开后出现字面内容即越界（§6 V3、V6；§6.1）。
13. **展示层可豁免，但必须标出来**：不参与判定的文字（`seatPrefix`、`category`、`landingLabel`）可以不是 id，但必须显式标 `display`、且不被任何判据读取；否则它随时会变成第二份判定载体（§6 V4 推翻「所有文字都要归位」）。
14. **形态必须进数据，且是四类**：前缀（`触发：`）、连接（`、` / `或`）、标点、尾巴（`；不用于：…`）。只补一项仍复现不了卡面；引用化以后连接词若不由算子或参数提供，字面就会变（§6 V1、V6）。（**2026-12-10 收窄**：D 批与算子乐高 PRD 已把前缀、连接、标点改为由算子提供，本条只保留「形态必须可复现」半句；强读法的边界见 §5 末条）
15. **单源有两种病，修法不同**：内容错位——内容只在代码，数据复现不了卡面；标签多点——同名字在多处写，改了会漂（`触发：` 4 处）。前者搬数据，后者收成一处定义（§6 V3）。
16. **可测以词表为前提**：自由文本没有 id，只能判「非空 / 长度」，判不了语义；先登记词表，契约与门才有断言对象（§6 V5、V6；§6.1 五条债皆因词表缺位）。
17. **核心不绑载体**：agent 卡、rule 卡、skill 正文都是「槽位 + 值 + 句子 + 判定」的投影；核心三条与两条测试对三者同构，但槽名表、词表、契约要按载体各登记一份——同名槽在不同载体可不同义，`scope` 即例（rule 侧是 `{kind, name}`，agent 侧是字符串）。
18. **可判层分三类检查**：数据形状（槽名、契约、值域、空值）、句子（两处同源、内容不在代码、形态齐备、复合算子可展开）、判据与产物（展示层标记、冷读、产物一致）。缺任一类，「意图可测」都会落空——三类在现役都能找到反例：`scope` 值不是 id（数据形状）、尾巴只在代码（句子）、`category` 未标 display（判据）。
19. **载体能力天然不对称**：rule 侧已有字段白名单（`skills/rule-modeling/SKILL.md:34`）与 pass/fail 判例，agent 侧只有键表（`skills/agent-modeling/references/model-schema.md:7`）。同一理论落地必须按载体各登记槽名表与契约，不能照搬——这也是「核心不绑载体」的具体证据。

## 2 问题与背景

用户七次教学原话（逐字摘录，未修正错别字；本 session，2026-12-06）：

**教 1（2 句）**

> 不是这个问题，原因是因为你没有很好的执行将模型的语义和建模做好，你做的模型的非常的粗糙，甚至与把一大段有逻辑，有配置的的对象，以一句文本的形式放到了 _shared.json 1772 - 1772 中，我整个prd在做的事情就是告诉你，如何建模，如何看待一句话的逻辑，甚至与为不产生漂移，告诉应该如何复用已有的模型字段，是因为你的失职导致了我一边又一遍和你说清楚，不能存在散文，反而会用简单的拼接句子，和狡辩来，变相实现散文，或者就是纯粹散文，你有没有像我给你的数据结构，来想想看，这个数据结构的最大共同性，扩展性，哪些是必填，哪些是非必填，这些方面去考虑过?你没有吧，只是在和我玩文字游戏，现在这问题依旧存在

**教 2（2 句）**

> 你依然看得太短了，你是要在现有的场景之下通过建模，解决一类通用的问题，你只是在解决场景的问题，我是怎么看到 _shared.json 1766 - 1766 这个问题，我是怎么解决的呢？我告诉你怎么建模的，你知道吗？

**教 3（1 句）**

> 我指定的是每个字段之间通过字段和算子就能知道他们是干什么的，他们之间就是就是很明确的逻辑关系，而且拆分成足够的原子化，每个修饰符都是有含义的，所以解释不清楚的修饰符就应该去掉，或者它可以另外一种符合要求规范的形式，就不应该拘泥于现在文字，你是在做翻译不是在做抄录，你把未经加工的话要翻译成符合规范表标准的话

**教 4（1 句）**

> 那你正对的算子呢，怎么组合？

**教 5（3 句）**

> 最大共性是让你找到核心，哪些是大家都有的，翻过来说不是最大共性的我们也需要取看它的共性与特殊性，以及他是否应该存在，他现有场景吗？他以后有场景吗？这些场景是肯定会出现的还是我我瞎编的，这些都是判断的然后根据真正价值去判断是否应该存在，这些对于算子和建模都有益处

**教 6（3 句）**

> 你知道我怎么判断，是否一些模型字段和它的架构，以及算子是否有存在的必要，其实是可以通过语法来参考的，不论是中文语法，还是英语语法，你都要先清楚一句话有多少个组成部分，他们的作用是什么？而对于我们的建模来说，写上去的所有的词都要可以逻辑和算法解释的，如果有一个无法判断和客观描述的词出现，那就是没有用的，我举个例子，比如你是一个好人，这里面其实就一个字是模糊的，什么是好，好必须有解释，比如说话没有脏字，没有犯罪记录，对人友善，你会发现判断标准里面又多了一个友善，友善又是一个形容词，没有客观描述，你懂我的意思吗？每个字都是在客观描述，如果你有非客观的形容词，则需要数据客观描述，如果描述不了，或者这个形容词对于整句话的意思并不重要，去掉他不影响对于正句话的理解，减法是更好的，在建模的过程中，倾向于不必要的场景做减法，必要的场景则需要准确描述

**教 7（1 句）**

> 你所谓的介词短语也包含了不同含义，for sb / sth， in someway，do sth，你发现了吗

研究问题：这七条要求能否落成一套可复用、可验收的建模方法，而不是只修好当前的 `_shared.json:1772`？

### 2.1 逐句解析（我的理解，非原话改写）

> 读法：**句子是上下文单位，不拆**——每句整句照录一次，读的时候上下句连着走；原句之后先给一句整句理解，再往下讲。多句的教（教 1、2、5、6）标「句 k（共 m 句）」，只有一句的教（教 3、4、7）只写 `教 N`。句内只在**说的是不同问题**时才拆要点：像 教 7 那样 `for sb / sth`、`in someway`、`do sth` 只是同一个问题的几个例子，合成一条讲，不拆；拆出的要点各自带 bad / good，可单独删改而不牵动同句其他条，标题取原句原字，整句本身不抄成要点。本节共 13 句、19 个要点。每个要点三行：理解（一句话）、bad（片段 → 为什么坏 → 出处）、good（片段 → 为什么好 → 状态 + 出处）。状态只取三值：`现役` = 仓库里能跑；`目标态` = 设计未落地，出处给 PRD 与 [demo-code.md](../prd/20261205205804-agent-trigger-capability-model/demo-code.md) 的完整路径与行号；`—` = 方法级判断，出处写「无（方法判断）」。出处一律仓库相对完整路径 + 行号，不用缩写，不引本稿自身。

**教 1 · 句 1（2 句中的第 1 句）**

> 原句：不是这个问题，原因是因为你没有很好的执行将模型的语义和建模做好，你做的模型的非常的粗糙，甚至与把一大段有逻辑，有配置的的对象，以一句文本的形式放到了 _shared.json 1772 - 1772 中，我整个prd在做的事情就是告诉你，如何建模，如何看待一句话的逻辑，甚至与为不产生漂移，告诉应该如何复用已有的模型字段，是因为你的失职导致了我一边又一遍和你说清楚，不能存在散文，反而会用简单的拼接句子，和狡辩来，变相实现散文，或者就是纯粹散文，你有没有像我给你的数据结构，来想想看，这个数据结构的最大共同性，扩展性，哪些是必填，哪些是非必填，这些方面去考虑过?

- 理解：模型粗糙的根子是没把语义落成结构——整句塞进一个字段、也不复用已有字段，最后只能靠改文案应付。

**要点 1 · 你做的模型的非常的粗糙，甚至与把一大段有逻辑，有配置的的对象，以一句文本的形式放到了 _shared.json 1772 - 1772 中**
- 理解：粗糙不是说句子长，是整句语义塞进一个字符串——并列、外键、必填全丢了。
- bad：`"testcase-design": "当需要为 PRD、spec 设计并编写测试用例（testcase.md），或为 rule 出理解度题，或专门找出被忽视的边界与失败场景"` → 一段文本承载 1 个条件 + 3 项能力，无法逐条判；出处：`data/docgen/models/agents/jsons/_shared.json:1772`
- good：`{"conditions": {"match": "any", "ids": ["testcase-design"]}, "for": ["prd", "spec"], "verb": "write-testcase", "object": "testcase", "degree": [{"kind": "criteria", "id": "testcase.coverage"}], "emit": ["quote", "line-no", "purpose"]}` → 同一句拆成 6 槽、逐槽可判；状态：目标态；出处：`docs/prd/20261205205804-agent-trigger-capability-model/index.md:145-155`

**要点 2 · 我整个prd在做的事情就是告诉你，如何建模**
- 理解：交付物是方法，不是这一句的修法。
- bad：`"testcase-design": "当需要为 PRD、spec 设计并编写测试用例（testcase.md）"` 改完仍是单句 → 另外 20 个 trigger 照旧；出处：`data/docgen/models/agents/jsons/_shared.json:1772`
- good：`kind | 是 | 枚举 dispatch / need / occasion / moment，四值必须随 schema 给释义` → 同一张字段表套 21 个 id；状态：目标态；出处：`docs/prd/20261205205804-agent-trigger-capability-model/index.md:127`

**要点 3 · 甚至与为不产生漂移，告诉应该如何复用已有的模型字段**
- 理解：同一语义只留一份载体。
- bad：`"…或专门找出被忽视的边界与失败场景"` → 与清单第 8 条同义，等于第二份载体；出处：`data/docgen/models/agents/jsons/_shared.json:1772`
- good：`"criterion": "sdet.blind-spot"` → 清单只存判据 id，正文落在 `checkCriteria`；状态：现役；出处：`data/docgen/models/agents/jsons/senior-sdet/index.json:106`

**要点 4 · 不能存在散文，反而会用简单的拼接句子，和狡辩来，变相实现散文**
- 理解：散文包括拼接出来的——两个字段硬叠成一句，仍是散文。
- bad：`动作：对${a.objects.join('与')}做${a.scope}${a.verb}` → 两槽叠出「取证取证通读」；出处：`src/docgen/models/shared/operators.ts:1084`
- good：`{"op": "capabilityItem", "args": {"capabilityId": "read-for-evidence"}}` → 一句一节点，取值由视图给，不重叠拼接；状态：目标态；出处：`docs/prd/20261205205804-agent-trigger-capability-model/index.md:175`、`docs/prd/20261205205804-agent-trigger-capability-model/demo-code.md:124`

**要点 5 · 这个数据结构的最大共同性，扩展性，哪些是必填，哪些是非必填**
- 理解：结构分析三问。
- bad：`Trigger: (o, p) => { const el = ['objects', 'perspective', 'scope', 'action', 'timing', 'schedule'].some((k) => k in o); return el || 'id' in o ? [] : [...] }` → 任一 element 键即通过，必填 / 可选分不出；出处：`src/docgen/models/agents/types/base.ts:29-31`
- good：`Seat: (o, p) => req(o, ['id', 'display', 'triggers', 'description', 'artifacts'], p)` → 必填项写成清单，缺哪个报哪个；状态：现役；出处：`src/docgen/models/agents/types/base.ts:28`

**教 1 · 句 2（2 句中的第 2 句）**

> 原句：你没有吧，只是在和我玩文字游戏，现在这问题依旧存在

- 理解：只改文案不换结构，就是玩文字游戏，问题照旧。

**要点 6 · 只是在和我玩文字游戏，现在这问题依旧存在**
- 理解：结构没变 = 问题还在；门码是 PRD 里可机判的检查项（`TRIGGER_SHARED_SINGLE_USE` = 共享表条目被引用席数 < 2 就告警），用门代替人眼。
- bad：`"testcase-design"` 与 `"speaker-round"` 两条仍是整句 → 结构没动；出处：`data/docgen/models/agents/jsons/_shared.json:1772`
- good：`TRIGGER_SHARED_SINGLE_USE` 的「共享表条目引用席数 < 2 → warning」这类可机判验收项 → 用门代替人眼；状态：目标态；出处：`docs/prd/20261205205804-agent-trigger-capability-model/index.md:274`

**教 2 · 句 1（2 句中的第 1 句）**

> 原句：你依然看得太短了，你是要在现有的场景之下通过建模，解决一类通用的问题，你只是在解决场景的问题，我是怎么看到 _shared.json 1766 - 1766 这个问题，我是怎么解决的呢？

- 理解：只解一个实例是补丁，要解一类；先看清同一语义有几份载体，再动手。

**要点 7 · 你依然看得太短了，你是要在现有的场景之下通过建模，解决一类通用的问题，你只是在解决场景的问题**
- 理解：只解一个实例是补丁；发现靠「同一语义有几份载体」，解决靠先查已有承载者再动手。
- bad：只修 `"testcase-design"`，`"speaker-round": "当议会评审轮需要按程序点名、收卡与判定本轮结束"` 仍是整句 → 只解一例；出处：`data/docgen/models/agents/jsons/_shared.json:1773`
- good：`"conditions": { "match": "any", "ids": ["testcase-design"] }` → 换席只换 ids，句式不动；状态：目标态；出处：`docs/prd/20261205205804-agent-trigger-capability-model/index.md:137`

**教 2 · 句 2（2 句中的第 2 句）**

> 原句：我告诉你怎么建模的，你知道吗？

- 理解：方法要能说给别人听、别人能照做。

**要点 8 · 我告诉你怎么建模的，你知道吗**
- 理解：方法要能被复述。
- bad：只留一句结论、模型里 `"testcase-design": "当需要为 PRD、spec 设计并编写测试用例（testcase.md）…"` 照旧 → 下一句仍不会拆；出处：`data/docgen/models/agents/jsons/_shared.json:1772`
- good：`Closed` / `Display` / `NeedDef` / `NeedTranslate` 四态表 → 每步判断都有终止条件，换个人也能照表复述；状态：现役；出处：`skills/agent-modeling/references/grammar-gaps.md:41-48`

**教 3**

> 原句：我指定的是每个字段之间通过字段和算子就能知道他们是干什么的，他们之间就是就是很明确的逻辑关系，而且拆分成足够的原子化，每个修饰符都是有含义的，所以解释不清楚的修饰符就应该去掉，或者它可以另外一种符合要求规范的形式，就不应该拘泥于现在文字，你是在做翻译不是在做抄录，你把未经加工的话要翻译成符合规范表标准的话

- 理解：这一句要求四类事——字段与算子自解释、槽位值要原子且可引用、修饰符要有判据或删或改形、把口语译成槽位值；下面按可独立核查的最小单位拆成 4 条要点。

**要点 9 · 每个字段之间通过字段和算子就能知道他们是干什么的**
- 理解：字段与算子的名字即语义。
- bad：`"scope": "成本与收益视角"` → 字段名读不出装的是视角、范围还是场合；出处：`data/docgen/models/agents/jsons/reviewer-actuary/index.json:43`
- good：`{"op": "countGte", "value": 2, "of": "record.anchor"}` → 算子名与参数名自解释；状态：现役；出处：`data/docgen/models/agents/jsons/_shared.json:584-586`

**要点 10 · 他们之间就是就是很明确的逻辑关系，而且拆分成足够的原子化**
- 理解：槽位值要是可引用的最小单位——一个槽只装一个角色，值是词表 id 或引用，不是显示串。
- bad：`"objects": ["PRD", "spec", "rule 理解度题"]` → 一槽混装不同角色，且三个值都不是词表 id；出处：`data/docgen/models/agents/jsons/senior-sdet/index.json:38-42`
- good：`"category": "失败面核对"` + `"criterion": "sdet.failure"` → 一槽一个值，值是判据 id；状态：现役；出处：`data/docgen/models/agents/jsons/senior-sdet/index.json:75-76`

**要点 11 · 每个修饰符都是有含义的，所以解释不清楚的修饰符就应该去掉，或者它可以另外一种符合要求规范的形式**
- 理解：修饰符只有三条路——有判定含义就留；说不清就删；能改形（阈值 / 枚举 / 引用）就改形。
- bad：`"objects": ["长文（对话记录、评审账、规范原文）"]` → 括号里的枚举既不删也不改形，停在修饰层；出处：`data/docgen/models/agents/jsons/evidence-reader/index.json:43-45`
- good：`{"op": "distinctGte", "by": "path", "byLabel": "文件", "value": 2}` → 「多源」改形成可判参数；状态：现役；出处：`data/docgen/models/agents/jsons/_shared.json:589-593`

**要点 12 · 就不应该拘泥于现在文字，你是在做翻译不是在做抄录，你把未经加工的话要翻译成符合规范表标准的话**
- 理解：输出的是槽位值（id / 枚举 / 引用），不是原句，也不是原句的改写。
- bad：`"verb": "取证通读"`、`"scope": "取证"`、`"objects": ["长文（对话记录、评审账、规范原文）"]` → 三个显示串，仍是原文；出处：`data/docgen/models/agents/jsons/evidence-reader/index.json:41-45`
- good：同一席同一动作译成 6 槽——`"verb": "read"`、`"object": "long-text"`、`"objectScope": ["conversation", "review-ledger", "spec-text"]`、`"emit": ["quote", "line-no", "purpose"]`、`"degree": [{"kind": "criteria", "id": "evidence.triple"}]`、`"for": []`；状态：目标态；出处：`docs/prd/20261205205804-agent-trigger-capability-model/demo-code.md:57-67`

**教 4**

> 原句：那你正对的算子呢，怎么组合？

- 理解：结构要被算子说出口——一句话的每个成分都该有字段承载（包括「不用于」的边界），多个算子各出一句、串成一段职责。
- bad：`；不用于：修改业务代码、写实现方案、或只读的议会评审（那走 reviewer-qa）` → 边界说明是算子里的常量，没有字段承载；出处：`src/docgen/models/shared/operators.ts:1465`
- good：`触发：当需要为 PRD、spec 设计并编写测试用例（testcase.md）…` + `动作：对PRD与spec与rule 理解度题做测试设计，逐条给出覆盖与判据，结论写回 testcase 文件。` + `约束：只评审、记录，不裁决他人分歧…` → 三个算子各出一句、串成一段职责；状态：现役；出处：`output/agents/senior-sdet.md:10-12`

**教 5 · 句 1（3 句中的第 1 句）**

> 原句：最大共性是让你找到核心，哪些是大家都有的，翻过来说不是最大共性的我们也需要取看它的共性与特殊性，以及他是否应该存在，他现有场景吗？

- 理解：最大共性定核心，非共性要看子群共性，并判断字段该不该存在、有没有现役场景。

**要点 13 · 最大共性是让你找到核心，哪些是大家都有的，翻过来说不是最大共性的我们也需要取看它的共性与特殊性**
- 理解：共性是双向的——全集共性定核心，非共性按子群看。
- bad：`['objects', 'perspective', 'scope', 'action', 'timing', 'schedule'].some((k) => k in o)` 任一命中即算通过 → `objects` / `perspective` 被降成「可选」，dispatch 子群分不出；出处：`src/docgen/models/agents/types/base.ts:30`
- good：`{"id": "cost-benefit", "objects": ["any-document"], "perspective": "cost-benefit"}` → dispatch 子群实例，可与 `{"id": "testcase-design", "kind": "need"}` 分开统计；状态：现役；出处：`data/docgen/models/agents/jsons/reviewer-actuary/index.json:11-15`

**要点 14 · 以及他是否应该存在，他现有场景吗**
- 理解：存留先看现役场景——有实例才留，没实例先别建。
- bad：`manner: { kind: 'template' | 'checklist' | 'criteria', id }` 先写成可选槽 → 槽先于场景存在；出处：`docs/prd/20261205205804-agent-trigger-capability-model/index.md:141`
- good：`"emit": ["覆盖", "判据"]` 有现役实例 → 保留；状态：现役；出处：`data/docgen/models/agents/jsons/senior-sdet/index.json:43-46`

**教 5 · 句 2（3 句中的第 2 句）**

> 原句：他以后有场景吗？

- 理解：未来场景也要问，答不出「必现」的理由就当没有。

**要点 15 · 他以后有场景吗**
- 理解：答不出必现理由，就当没有这个场景，字段先不建。
- bad：`keywords | 否 | 后置项，本期不新增` 仍先占一行字段表 → 字段先于场景进表；出处：`docs/prd/20261205205804-agent-trigger-capability-model/index.md:130`
- good：`"perspective": "cost-benefit"` 有现役实例 → 不必靠「以后可能有」立字段；状态：现役；出处：`data/docgen/models/agents/jsons/reviewer-actuary/index.json:15`

**教 5 · 句 3（3 句中的第 3 句）**

> 原句：这些场景是肯定会出现的还是我我瞎编的，这些都是判断的然后根据真正价值去判断是否应该存在，这些对于算子和建模都有益处

- 理解：场景真假单独判，最后按真实价值决定存留。

**要点 16 · 这些场景是肯定会出现的还是我我瞎编的，这些都是判断的然后根据真正价值去判断是否应该存在**
- 理解：先判场景真假，再按「删了是否丢判定」定存留。
- bad：`"scope": ""` 空串字段仍留在模型里（对称凑数）→ 出句时无话可说；出处：`data/docgen/models/agents/jsons/senior-sdet/index.json:37`
- good：删掉 `"scope": ""` 后，`"verb": "测试设计"` + `"objects": ["PRD", "spec", "rule 理解度题"]` 仍能出句 → 删了不丢判定；状态：目标态；出处：`docs/prd/20261205205804-agent-trigger-capability-model/demo-code.md:113`

**教 6 · 句 1（3 句中的第 1 句）**

> 原句：你知道我怎么判断，是否一些模型字段和它的架构，以及算子是否有存在的必要，其实是可以通过语法来参考的，不论是中文语法，还是英语语法，你都要先清楚一句话有多少个组成部分，他们的作用是什么？

- 理解：字段清单从语法成分来——先数成分，再定每个成分的作用。

**要点 17 · 其实是可以通过语法来参考的，不论是中文语法，还是英语语法，你都要先清楚一句话有多少个组成部分，他们的作用是什么**
- 理解：先数成分，再按每个成分的作用定槽——字段清单不该先想好，再往句子里塞。
- bad：`for | 否 | 为谁，objectKinds 的 id 数组` 一槽只按「为谁」定义 → 同形的 `for sth`（目的）无处放；出处：`docs/prd/20261205205804-agent-trigger-capability-model/index.md:138`
- good：`| 4 | 对象 |「对交付物」| duty.action.objects |` 与 `| 7 | 落点 |「写回 round-check.md」| forms / outputs / defaultLanding |` → 每个成分都有指定去处；状态：现役；出处：`skills/agent-modeling/references/grammar-gaps.md:7-16`

**教 6 · 句 2（3 句中的第 2 句）**

> 原句：而对于我们的建模来说，写上去的所有的词都要可以逻辑和算法解释的，如果有一个无法判断和客观描述的词出现，那就是没有用的，我举个例子，比如你是一个好人，这里面其实就一个字是模糊的，什么是好，好必须有解释，比如说话没有脏字，没有犯罪记录，对人友善，你会发现判断标准里面又多了一个友善，友善又是一个形容词，没有客观描述，你懂我的意思吗？

- 理解：每个词都要能逻辑或算法解释；形容词必须换成可观测定义，定义里再冒出形容词就继续拆。

**要点 18 · 写上去的所有的词都要可以逻辑和算法解释的，如果有一个无法判断和客观描述的词出现，那就是没有用的**
- 理解：可解释 = 可判——词要么是 id / 枚举 / 阈值，要么能一路拆到这些；判不了就是没用，形容词冒一次就再拆一层。
- bad：`"landingSubject": "结论"` → 名词无词表 id，定义链断在词上；出处：`data/docgen/models/agents/jsons/senior-sdet/index.json:47`
- good：`"observable": [{"op": "fieldNonEmpty", "of": "record.testcaseRow.quote"}]` → 抽象要求落到一个具体的字段检查；状态：现役；出处：`data/docgen/models/agents/jsons/senior-sdet/index.json:392-397`

**教 6 · 句 3（3 句中的第 3 句）**

> 原句：每个字都是在客观描述，如果你有非客观的形容词，则需要数据客观描述，如果描述不了，或者这个形容词对于整句话的意思并不重要，去掉他不影响对于正句话的理解，减法是更好的，在建模的过程中，倾向于不必要的场景做减法，必要的场景则需要准确描述

- 理解：描述不了或不重要的修饰就删，减法优先；必要场景才精确描述。

**要点 19 · 如果描述不了，或者这个形容词对于整句话的意思并不重要，去掉他不影响对于正句话的理解，减法是更好的，在建模的过程中，倾向于不必要的场景做减法，必要的场景则需要准确描述**
- 理解：减法优先——删了不影响判定的就删；非留不可的场景才精确描述。
- bad：`"verb": "取证通读"` 与 `"scope": "取证"` 同义两处并存 → 删一个不丢判定；出处：`data/docgen/models/agents/jsons/evidence-reader/index.json:41-42`
- good：`要求依据充分、来源多源——依据锚 项 ≥ 2、依据锚 来自 ≥ 2 个不同文件` → 必要场景不留形容词，精确到可复跑阈值；状态：现役；出处：`output/agents/senior-sdet.md:19`

**教 7**

> 原句：你所谓的介词短语也包含了不同含义，for sb / sth， in someway，do sth，你发现了吗

- 理解：这句话只讲一件事——介词短语不是一类：`for sb`（受益者）、`for sth`（目的）、`in someway`（方式）、`do sth`（谓语）是不同角色，同形不能塞进同一个字段。
- bad：`当需要通读长文并交出可核对的原文与行号（…）` → 四个 brief 算子各写死一套句式，动词换了角色也不换；出处：`src/docgen/models/shared/operators.ts:1429`
- good：`"for": ["prd", "spec"]` + `"object": "testcase"` + `"manner": {"kind": "template", "id": "testcase"}` → 受益者、客体、方式各占一槽；状态：目标态；出处：`docs/prd/20261205205804-agent-trigger-capability-model/index.md:138-141`

## 3 证据与对比

| 项 | 事实 | 出处 |
|---|---|---|
| 词表条目 | `triggerPhrases` 7 条，其中 2 条是整句 | `data/docgen/models/agents/jsons/_shared.json:1772` 原文 `"testcase-design": "当需要为 PRD、spec 设计并编写测试用例`；`:1773` 同形 |
| 引用脱节 | 18 席引用 21 个 id，14 个未登记 | E-2（命令 + 输出首行 `未登记 id 数: 14`） |
| 能力载体 | 18 席 `capabilities` / `manner` / `degree` 均为 0 | E-3（输出首行 `席 18 含 capabilities 0 含 manner 0 含 degree 0`） |
| 五槽与缺省 | 能力落到「情况 / 为谁 / 方式 / 做什么 / 程度」，每槽可判、可缺省、可外键 | `docs/prd/20261205205804-agent-trigger-capability-model/index.md:105` 原文 `**执行侧五槽**` |
| 拼接病句 | `scope` 与 `verb` 重叠，卡面出「取证取证通读」 | `data/docgen/models/agents/jsons/evidence-reader/index.json:41` 原文 `"verb": "取证通读",`、`:42` 原文 `"scope": "取证",`；`output/agents/evidence-reader.md:11` |
| 词表被绕过 | `verb` / `scope` 写显示串，抄 `actions` / `perspectives` | `data/docgen/models/agents/jsons/reviewer-actuary/index.json:42` 原文 `"verb": "评审",`、`:43` 原文 `"scope": "成本与收益视角",`；`_shared.json:1598`、`:1752` |
| 重复载体 | 同一动作在触发句与清单各写一份 | `data/docgen/models/agents/jsons/senior-sdet/index.json:75`、`:105`、`:117`；`_shared.json:1772` |
| 门现状 | 15 个门码全部 0 命中 | E-7（输出首行 `TRIGGER_SHARED_SINGLE_USE : 0 个文件`） |
| 冷读实测 | 四轮：v1 7/8 → v2 空值语义缺 → v3 8/8 但抓出 `emit` 缺项 → v4 闭合 | `docs/prd/20261205205804-agent-trigger-capability-model/index.md:236-239` |
| 声明与实际 | skill 声明「无外部依赖」却调 `scs`，被门判红 | `scripts/common/checks/skill-copy.test.mjs:48` 原文 `声明无外部依赖但首屏有外部命令`；`skills/writing-prd/SKILL.md:10` 原文 `需要 scs >= 0.2.2` |

推断：上述「拼接病句」不是个案——只要 `scope` / `verb` 这类字段没有定义域，渲染器就会把任意两份文本拼在一起（推断；E-4 佐证，尚无全量统计）。

### 3.1 共同性分析（21 个 trigger）

| 字段 | 出现次数 | 必填 / 可选 | 结论 |
|---|---|---|---|
| `id` | 21/21 | 必填 | 唯一键，同时是词表键 |
| `kind` | 21/21 | 必填 | 四值枚举，缺定义则读者只能猜 |
| `objects` | 13/21 | 可选 | 只在 dispatch 席出现 |
| `perspective` | 11/21 | 可选 | 只在 dispatch 席出现 |
| `text` | 0/21 | 禁止 | 已退场，但 4 个算子仍读 `x.text` |
| 词表登记 | 7/21 | 必填 | 缺口 14，外键未闭合 |

扩展性结论：新增条件只加 `id` + `label`，不动能力；新增能力只挂 `conditions`，不动词表；两组字段互不牵连（E-16；E-2 佐证登记缺口）。

## 4 经验与踩坑

| # | 坑 | 违反的方法 | 怎么被发现 | 代价 | 得到的规则 |
|---|---|---|---|---|---|
| 1 | 把整句当字段：`triggerPhrases` 装 1 个条件 + 3 条能力 | 「看三件事」第 1 条 | 与 `checklist` / `duty.action` 对照 | 无法逐条判定，词表与引用脱节（E-1、E-2、E-6） | 先查已有承载者，再做减法 |
| 2 | 先建 `capabilities[]` 再往里搬 | 减法优先 | 复盘发现两条动作已在清单承载 | 重复载体，改一处漏一处（E-6） | 有承载者就引用或删除 |
| 3 | 照抄修饰符：「专门」「被忽视的」原样保留 | 翻译不是抄录 | 逐词裁决时发现无归宿 | 修饰符无法判定（E-13 教 3） | 可判→升槽、可派生→删、口语→删 |
| 4 | 只修 `testcase-design` 一句 | 解决一类问题 | 换 `speaker-round` 又卡 | 场景解，下一个句子重来（E-1） | 换句 / 换席自检 |
| 5 | 用拼接句实现散文 | 原子化与算子组合 | 卡面出现「取证取证通读」 | 病句由机器产出（E-4、E-5） | 一句一算子、删无定义域字段 |
| 6 | 引用悬空：`manner` / `landing` 指向不存在的模板 / 产物 | 落槽必须闭合 | 冷读第 1 轮 | 读者按错引用理解（E-8） | 写引用前先查闭包 |
| 7 | 判据与产出不同源：`degree` 要三元组、`emit` 少一项 | 每槽可判 | 冷读第 3 轮 | 自相矛盾且静态门抓不到（E-8） | 判据与产出同源检查 |
| 8 | 行号漂移：`evidence-reader` 的 `verb` / `scope` 写成 36/37，实际 41/42 | 证据可核 | 回验锚点时发现 | 引用指错字段（E-4） | 写完必回验锚点 |
| 9 | 声明与实际不符：skill 写「无外部依赖」却调 `scs` | 声明即可核 | 全量检查判红 | 声明成为第二真相（E-9） | 声明随实现改 |
| 10 | 把介词短语当一类槽：`for sb`、`in some way`、`do sth` 混在一行 | 语法只给形式、角色未定 | 复述教学时发现 | 读的人分不清受益者 / 目的 / 方式（E-13 教 7） | 先定动词框架，再按角色入槽 |
| 11 | 只找全集共性，把 dispatch 的共性降成「可选」 | 共性单向看 | 统计 13/21、11/21 | 必填 / 可选语义模糊（E-16） | 子群体共性单独看 |
| 12 | 为无场景的槽建字段（`manner` / `keywords`） | 场景真实性未判 | 冷读与复盘 | 悬空引用、想象的未来（E-3） | 现役 / 未来 / 价值四问 |
| 13 | 通用框架句写进渲染，三处各一份（「义务（全部成立才合规；缺一件 = 不合格）」「定义（读判据前先看）」） | 单一载体 | 扫 rule 渲染入口，同一句出现在 `src/docgen/models/rules/render/body.ts:31`、`:37`、`:58` | 改一处漏两处，卡面措辞漂移 | 框架句收成一处模板定义，其余引用 |

## 5 结论的边界与未验证

> 已做的六项验证与强度见 §6；本节只列验证之外的不确定项，不重复 §6。

- **落地未开始**：18 席未迁、`capabilities[]` 未进引擎、15 个门未实现；18 卡展开与真卡比对只证明机制，不证明迁移后仍成立（E-3、E-7；§6）。
- **已部分验证**：多轮独立读者给出相同结论（§6 V1–V6）；但样本 2–3 人，不构成统计证据，只能说方向一致。
- **未验证假设**：独立 agent 会遵守「不读仓库」约束。依据：各轮首行声明「未调用工具」；可证伪：答案出现只存在于 Markdown 的内容。
- **推断**：坑 5（字段无定义域 → 拼接病句）可能是全仓性问题，但目前只有 1 个实例（E-4），没有全量统计。
- **未验证假设（2026-12-09 追加）**：结论 14 的强读法（「连接符必须进数据」）来自 V6 结果条「前提是尾巴与连接词都进数据」，不是结论 14 原句；结论 14 原文是条件句「连接词若不由算子或参数提供，字面就会变」，已允许「由算子提供」。V6 的证据形态是「同一算子 + 给/不给连接词参数」对照，未把「并列与择一由不同算子承载」作为对照组测过。故该强读法的适用范围限于「结构无法区分连接语义」的模型。另：V1 只测了尾巴，「形态四类」是 V1 + V6 合并后的结论，不是 V1 单独测出。

### 5.1 研究建议（判断，未落地）

> 以下是从结论推出的研究建议，不是落地方案；采纳与排期由 PRD / spec 决定。

1. `for` 一词多义：若同时要表达「为谁」与「为了什么」，建议改名 `beneficiary` 或拆出 `purpose`，避免同形歧义（依据：E-13 教 7；推断）。
2. trigger 按 `kind` 分区（need / dispatch），把 `objects` / `perspective` 变成 dispatch 子类的必填，而不是平铺可选（依据：E-16）。
3. `manner` / `keywords` 暂不建：无现役实例、未来场景不确定（依据：E-3；E-13 教 5、教 6）。
4. 算子 args 按动词框架生成；无场景的槽不写分支（依据：E-13 教 7；推断）。

## 6 验证结果（六项，含强度）

> 口径：这六项都是证伪导向，结论只写「支持 / 推翻 / 未验证」，不写「证明」；样本 2–3 个独立读者，属方向性证据。实验材料在 `tmp/` 下（未入库，可复跑）。

| # | 验证项 | 方法 | 结果 | 结论 | 强度与局限 |
|---|---|---|---|---|---|
| V1 | 卡面能否只靠数据复现（形态是否必须进数据） | 两版模型：现状无形态参数 vs 加尾巴；5 个独立读者答三问 | 现状版 0/2 写不出尾巴；加尾巴版 3/3 写全 | 支持：形态必须可复现；本项只测「数据提供形态」一路，未测「算子提供形态」（结论 14 已按 2026-12-10 收窄） | 反向强、正向弱（加参数版接近同义反复） |
| V2 | 四分法（角色名 / 结构 / 内容 / 排版）是否可操作 | 12 个片段，3 个独立读者归类，同一片段 ≥2/3 一致算稳定 | 9/12 稳定；3 个不稳的全是未拆开的混合片段（`专门`、`；不用于：`、`（那走 reviewer-qa）`） | 支持：四类可操作，但前提是先拆原子，混合片段必然分歧 | 方向性，样本 3 |
| V3 | 现役链的单源审计（只读） | 扫 `src` 里句式常量，逐条追数据来源；再搜数据里有无同文本 | 6 个句子片段在数据里 0 命中；内容常量 5 处只在代码；`触发：` 标签在 agent 与 rule 两族共 4 处 | 支持：单源问题分两种——内容错位（只在代码）与标签多点（4 处），修法不同 | 阳性强、阴性弱（未穷尽代码路径） |
| V4 | 「不参与判定的文字也必须归位」是否成立 | 搜反例：不归位但结果正确的写法 | 找到 3 类：`seatPrefix`（18/18）、`category`（18/18）、`landingLabel`（10/18），均为展示文本、不参与判定 | **推翻**原命题；改写为「参与判定的文字必须归位；纯展示可豁免，但须显式标 display」 | 阳性反例，强 |
| V5 | 六栏契约是否比三栏够用 | 同一槽两版契约，4 个独立读者判 5 个输入 | 六栏 2/2 全对；三栏 2/2 同一套错（缺省、空串、null 误判非法，且给不出错误码） | 支持「必填与空值」「失败码」两栏；「来源」栏未被这组用例覆盖，未验证 | 方向性；正向半近同义反复 |
| V6 | 核心三条能否同时成立 | 真卡当标准答案（`output/agents/senior-sdet.md` 的触发行），四种还原方式比字节；再把 18 张卡的触发/动作/约束句展开成基础算子链 | 只取数据短语缺尾巴；尾巴进数据逐字还原；引用化不给连接词少一个「或」，给连接词又逐字相同；18 卡展开后内容债集中在 3 处模板 | 支持：三条可同时成立，前提是尾巴与连接词都进数据；复合算子可展开成「取值 / 逻辑 / 布局」链，越界处会自己浮出 | 卡面比字节 + 18 卡展开；仍是原型，未入 CI |

**这节不能推出的结论**

1. 不能说「六栏即完备契约」——只测了两栏的价值，「来源」栏未验证。
2. 不能说「四类穷尽且互斥」——只测了分类稳定性，没构造反例集。
3. 不能说「单源问题只有这些」——审计是抽样，不是穷举。
4. 不能把「支持」写成「证明」——样本 2–3 人，材料未入库。

### 6.1 遗留债务（18 张卡展开后仍在代码里的内容）

| # | 现值 | 位置 | 应归 | 目标落点 | 影响席数 |
|---|---|---|---|---|---|
| 1 | `，逐条` | `src/docgen/models/shared/operators.ts:1084` | 方式（删了丢判定） | `manner` 槽 | 18 |
| 2 | `写回 ` | `src/docgen/models/shared/operators.ts:1084` | 落点表达 | `duty.action.landing` 三态或落点模板 | 18 |
| 3 | `（只记入评审账本，不写文件）` | `src/docgen/models/shared/operators.ts:1083` | 落点说明 | `landing.kind = ledger` 对应说明 | 9 |
| 4 | `当需要通读长文并交出可核对的原文与行号` | `src/docgen/models/shared/operators.ts:1429` | 触发内容（整句） | `triggers` + 词表短语 | 1 |
| 5 | `；不用于：修改业务代码、写实现方案、或只读的议会评审（那走 reviewer-qa）` | `src/docgen/models/shared/operators.ts:1465` | 规则 + 落点 | `notFor.items[]` + `routeTo` | 1 |

注：2 与 3 是同一件事（落点表达与落点说明），应合成一次设计；`当`、`当议会` 是展开脚本漏收形式词导致的误报，不计入债务。

## 附录 A 证据账

| 编号 | 证据 | 出处 |
|---|---|---|
| E-1 | 共享词表 7 条，2 条整句 | `data/docgen/models/agents/jsons/_shared.json:1772`、`:1773` |
| E-2 | 14 个 trigger id 未登记 | 命令 `node -e "const fs=require('fs');const d='data/docgen/models/agents/jsons';let ids=[];for(const s of fs.readdirSync(d)){const p=d+'/'+s+'/index.json';if(!fs.existsSync(p))continue;for(const t of (JSON.parse(fs.readFileSync(p,'utf8')).seat?.triggers||[]))ids.push(t.id)}const sh=require('./data/docgen/models/agents/jsons/_shared.json');console.log('未登记 id 数:',[...new Set(ids)].filter(i=>!(i in sh.triggerPhrases)).length)"` → 输出首行 `未登记 id 数: 14` |
| E-3 | 三字段 18 席均为 0 | 命令 `node`（脚本：遍历 18 份 `index.json`，按 `includes('"capabilities"')` / `'"manner"'` / `'"degree"'` 计数）→ 输出首行 `席 18 含 capabilities 0 含 manner 0 含 degree 0` |
| E-4 | 拼接病句 | `data/docgen/models/agents/jsons/evidence-reader/index.json:41`、`:42`；`output/agents/evidence-reader.md:11` |
| E-5 | 词表被绕过 | `data/docgen/models/agents/jsons/reviewer-actuary/index.json:42`、`:43`；`_shared.json:1598`、`:1752` |
| E-6 | 动作与清单重复 | `data/docgen/models/agents/jsons/senior-sdet/index.json:75`、`:105`、`:117`；`_shared.json:1772` |
| E-7 | 15 门 0 实现 | 命令 `foreach ($p in <15 码>) { (Get-ChildItem scripts,src -Recurse -Include *.mjs,*.ts \| Select-String -Pattern $p -List \| Measure-Object).Count }` → 输出首行 `TRIGGER_SHARED_SINGLE_USE : 0 个文件`，其余 14 码同为 0 |
| E-8 | 冷读四轮记录 | `docs/prd/20261205205804-agent-trigger-capability-model/index.md:236-239`（§3.3） |
| E-9 | 声明与实际不符被判红 | `scripts/common/checks/skill-copy.test.mjs:48`；`skills/writing-prd/SKILL.md:10` |
| E-10 | `writing-prd` 无背景/根因判据 | 查无记录：范围 `skills/writing-prd`，检索式 `痛点\|根因\|背景\|为什么现在\|动机\|后果`，结果 0 条 |
| E-11 | 拆解口径：四态终止、拆解算子 | `skills/agent-modeling/references/grammar-gaps.md:41`（四态终止）、`:52`（拆解算子） |
| E-12 | 三层分工：布局给位置、视图给值、算子给句 | `docs/prd/20261205205804-agent-trigger-capability-model/index.md:165`（§3.1.3） |
| E-13 | 用户七次教学原话（逐字见 §2 教 1–教 7） | 本 session 对话（2026-12-06）；非仓库文件，无法给出 `path:line` |
| E-14 | 五槽与必填 / 缺省语义 | `docs/prd/20261205205804-agent-trigger-capability-model/index.md:105` |
| E-15 | 八类部件与缺口四元组 | `skills/agent-modeling/references/grammar-gaps.md:3`、`:20` |
| E-16 | 21 个 trigger 的字段分布 | 命令 `node -e "const fs=require('fs');const d='data/docgen/models/agents/jsons';let n=0,kind=0,obj=0,per=0,txt=0;for(const s of fs.readdirSync(d)){const p=d+'/'+s+'/index.json';if(!fs.existsSync(p))continue;for(const t of (JSON.parse(fs.readFileSync(p,'utf8')).seat?.triggers||[])){n++;if(t.kind)kind++;if(t.objects)obj++;if(t.perspective)per++;if('text' in t)txt++;}}console.log('triggers',n,'kind',kind,'objects',obj,'perspective',per,'text',txt)"` → 输出首行 `triggers 21 kind 21 objects 13 perspective 11 text 0` |
| E-17 | 形容词落成可观测阈值 | `output/agents/senior-sdet.md:19` 原文 `要求依据充分、来源多源——依据锚 项 ≥ 2、依据锚 来自 ≥ 2 个不同文件` |
