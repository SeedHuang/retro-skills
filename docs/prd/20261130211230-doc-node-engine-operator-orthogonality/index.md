# 文档节点引擎与算子正交（Layout + Logic）PRD

> 状态：已定稿｜日期：2026-11-30｜签字：2026-12-01（用户）｜范围：`data/docgen/models/agents/jsons/`、`data/docgen/models/rules/jsons/`、`src/docgen/models/shared/operators.ts`、`src/docgen/models/agents/render/`、`src/docgen/registry/`。
> 出口：§11 的 Q-1 至 Q-7 全部有结论，且用户在本行签字后转「已定稿」；未签字前不得据此开写生产代码。**已于 2026-12-01 由用户签字，状态转「已定稿」，可据此开写生产代码。**
> **不动** Markdown 序列化层（块函数与转义，见 `docs/prd/20261123170927-markdown-render-unify/index.md`），不动校验门禁的既有错误码语义。

## 0 设计动因：可判是核心

**要解决的问题不是「文案怎么写」，而是「逻辑是否正确由谁判」。**

现状：agent 的判据是一句中文，正确性由 AI 在运行时读着判断。后果是不可测、不可复现、改一次要重新问一次 AI。这与本项目从头到尾强调的「可判」相反。

目标：把判定权从自然语言搬到代码。算子的 `judge` 是纯函数，参数带类型，结构有门——于是「逻辑关系是否正确」在**开发期**就能由单测判定，不必等到 AI 跑一遍才知道，从而减少不必要的返工。

三层可判，缺一层就退化：

| 层 | 判什么 | 载体 | 什么时候判 |
|---|---|---|---|
| 结构 | 节点/算子/参数是否登记、类型是否相符、子节点是否被允许 | 注册表 + 静态门 | 提交时 |
| 语义 | 单个算子在给定输入下的判定结果 | `judge` 纯函数 | 单测 |
| 组合 | 嵌套算子（anyOf / allOf / not / then）的整体结论 | 确定的函数组合 | 单测 |

三条推论（直接约束方案）：

1. **agent 算子必须补 `judge`**。无 `judge` 的算子即文案组件（`kind: 'text'`），不构成可判语义；「模型化」若只换容器不补判定，等于没做。
2. **算子必须正交（0 重复）**。两个同义算子 = 同一逻辑有两条判定路径，单测无法覆盖唯一真相，最后仍要靠 AI 裁决。
3. **可判优先于表达**。渲染器解决「怎么显示」，可判解决「对不对」；后者先落地，且补 `judge` 是纯增量、不改变任何现有输出。

## 1 背景与问题

### 1.1 一句话

现在 rule / agent 的模型 JSON 里同时装着「语义」和「句子的碎片」，而这两者只有前者可判。目标是把 Markdown 的构成收敛成两类组件：**布局组件（管形式）+ 逻辑组件（算子，管语义）**，让一个通用渲染器渲染 rule / agent / skill，且模型里不再允许裸字符串。

### 1.2 现状证据（按严重度排序）

**P0-1 agent 的判据只有文案，没有判定。**

`AGENT_OPS` 的 22 个算子**全部**是 `(o, ctx) => string`，只产文案（`src/docgen/models/shared/operators.ts:121-144`）。模型校验侧对 `op` 只做「存在性 / 与 action 配套」检查（`src/docgen/models/agents/verify/checks.ts:438`、`:477`），从不求值。

后果：agent 的 observable 现在是「渲染成一句中文，交给 LLM 去执行」，机器无法判它是否被违反。于是「同语义算子不能重复」这条要求**不可执行**——数据里没有语义，只有文案。

**P0-2 `seat.description.parts` 是完形填空式散文，且是判据门的逃逸口。**

- 渲染实现就是一行拼接：`parts.map((p) => typeof p === 'string' ? p : (fill[p.slot] ?? '')).join('')`（`src/docgen/models/agents/render/sections.ts:322-323`）。
- 未知槽位静默变空串（`?? ''`），写错不报。
- 18 席共 43 个字面碎片，其中含整句，例如 `senior-sdet` 的 `"；不用于：修改业务代码、写实现方案、或只读的议会评审（那走 reviewer-qa）"`；`evidence-reader` 的 `"当需要通读长文并交出可核对的原文与行号（"` 与 `"）"`。
- 同一段文字若放进 `label`，会被 `LabelShape` / `PROSE_VALUE` 拦下（`src/docgen/models/rules/types/schema.ts:318-335`）；放进 `description.parts` 就放行。**同一仓、两套标准。**

取数：对 `data/docgen/models/agents/jsons/*/index.json` 递归统计字符串叶子 → `字符串叶子总数=4879`、`description.parts 字面串=43`。

**P1-3 rule 侧 5 个算子重复或可归约。**

| 算子 | 实现事实 | 判定 |
|---|---|---|
| `empty` | `String(v??'').trim()===''`（`operators.ts:44`），与 `nonEmpty`（`:43`）正好互补 | 组合层有 `not` 时 = `not(nonEmpty)`，可归约 |
| `notContains` | `!values.some(包含)`（`:46`），与 `containsAny`（`:45`）互补 | = `not(containsAny)`，可归约 |
| `notMatches` | `!regex.test`（`:55`），与 `matches`（`:54`）互补 | = `not(matches)`，可归约 |
| `countGte` | `cmp(v,a,(n,x)=>n>=x)`（`:62`） | 与 `gte`（`:57`）**函数逐字相同**，仅 label 不同 |
| `countLte` | `cmp(v,a,(n,x)=>n<=x)`（`:61`） | 与 `lte`（`:59`）**函数逐字相同**，仅 label 不同 |

后两条按「同一动作不得有两种表达」应删；前三条是否删取决于组合层是否提供 `not`。

**P1-4 agent 侧 4 个否定对，在补 `not` 后会立刻变成重复。**

`fieldEmpty` / `lineAbsent` / `fieldNeq` / `fieldNotIn`（`operators.ts:123,131,139,141`）。现在不冗余的唯一理由是 agent 没有 `not` 组合层——这不是设计，是缺件。

**P1-5 声明了类型、但没人解释的「装饰性 schema」。**

| 数据 | 声明 | 谁消费 |
|---|---|---|
| `records[*].shape[].type`（`nonEmpty`/`path`/`int`/`bool`/`ref`/`seatId`） | 字段类型 | **无人**：渲染只读 `id` 与 `label`（`sections.ts:337`、`:553`） |
| `outputFormat.requiredFields[].type` | 字段类型 | **无人**：只读 `label`（`sections.ts:503`） |

这类标签比散文更危险：看起来可校验，实际是注释。

**P2-6 布局焊在代码里，加一个形式要改三处。**

agent 三种类型共用完全相同的 12 段序列（`src/docgen/models/agents/render/index.ts:6-13`），其中仅 4 段（frontmatter / duty / must / never）迁到了 Block 形态，其余 8 段仍产行数组走 raw 垫片（`:16`）。新增一段要同时改 `TYPE_SECTIONS`、段函数、`BLOCK_SECTIONS`，18 席一起受影响。

### 1.3 后果

1. **逻辑不可判**：agent 判据的正确性只能靠人读中文；重复算子无法用机器发现。
2. **扩展成本**：加语义改三处、加形式改三处，且两处都可能漏（漏了就是 P1-5 那种死标签）。
3. **skill 无法复用**：skill 的 Markdown 与 rule / agent 是两套写法，第三种消费者会带来第三套。

## 2 目标与非目标

**目标**

0. **把逻辑正确性的判定权从 AI 移到代码**：算子带 `judge`、参数带类型、结构有门，开发期由单测判定（§0）。
1. Markdown 的全部内容由两类节点构成：**布局节点**（形式）与**逻辑节点**（算子 + 参数，可嵌套算子）。
2. 模型里**没有裸字符串节点**：连接词、量词、标点归组件实现；唯一允许的字面量是登记为「短名词」的 `label` / `term`（≤12 字符、无逻辑词）。
3. 渲染与校验**同源**：同一个 walker 遍历一次，边渲染边判。三道门：结构合法、语义唯一、算子正交。
4. **算子正交（0 重复）**可机器判：同语义同场景的两个算子即红；允许场景差异，但场景必须显式登记。
5. rule / agent / skill 共用一套节点模型与渲染器。

**非目标**

1. 不引入 mdast / unified 等第三方 AST 库；节点模型自建，规模只需覆盖本仓两类产物。
2. 不改 Markdown 序列化层（块函数、转义、表格拼行）——那部分由 `20261123170927-markdown-render-unify` 承接。
3. 不追求「措辞贴切」（自然语言审美不可判，且不在本次计算范围）。
4. 不做可视化编辑器 / 表单设计器。
5. 本 PRD 只做**引擎与算子治理**，数据迁移不在其中。治理无法避免的输出变更（删 / 并算子导致的文案变化）单列批次、重签基线、写变更说明——不得混入「零输出变化」的批次。
6. skill 只迁**可被判据表达的部分**（判据、流程、触发条件）；教程性说明文与示例保留人写散文，判定口径见 §9.1。

## 3 术语

| 术语 | 定义 |
|---|---|
| 算子（operator） | 注册表里的一条登记，五要素 = `id`（全局唯一）、`args` schema、`judge?`（判定纯函数）、`render`（出句实现）、`context`（value / record / flow）。它是逻辑节点的**唯一实现来源**；数据里只能出现 id 与 args |
| 逻辑节点 | 数据里对算子的引用（`op` + `args` + 可选 `children`）；一个逻辑节点 = 算子的一次实例化 |
| 布局节点 | 数据里对布局组件的引用（`layout` + `props` + `children`），负责 Markdown 形式：document / section / para / list / table / row / cell / frontmatter / term / clause 等 |
| 组件 vs 节点 | **组件** = 注册表里的实现；**节点** = 数据里的实例。二者不混用：说「加一个组件」= 改代码，说「加一个节点」= 改数据 |
| 文案组件 | `kind: 'text'` 的算子：无 `judge`，产出文案但不构成可判语义，**不参与正交比对**，且必须登记「为什么无法判定」（否则等于把散文藏在算子名下） |
| 模型（model） | 一份数据实例，即 `data/docgen/models/<kind>/jsons/<id>/index.json`。**不是** TypeScript 类型名，也**不是**产物；索引家族里的 `model` 指类型，本文一律称「模型类型」 |
| 模型类型（modelType） | `RuleModel` / `ReviewerModel` / `AuditorModel` / `RespondentModel`；索引家族 `model`（`registry/families/model.ts`）登记的就是这一类 |
| 产物（artifact） | `output/<kind>/<id>.md`，由模型渲染得到；「现卡」= 当前已提交的产物 |
| 判据（criterion） | 模型里 `checkCriteria[*]` 的一条，由 observable（算子集合）构成。门禁的「三条」一律称「三道门」，避免同词两义 |
| 组合许可 | 某个布局节点允许哪些子节点；由布局注册表声明，运行期判 |
| 语义等价 | 对任意输入，两算子的判定结果一致 |
| 形态等价 | 两算子的出句模板一致 |
| 场景（context） | 算子被用在哪个位置：值级 / 记录级 / 流程级；场景不同不算重复 |
| ref 命名空间 | 引用登记实体的写法：`<namespace>.<path>`，命名空间只许 `trigger` / `seat` / `duty` / `shared` / `record`；越界或指向不存在即 `BAD_ARG` |

### 3.1 与既有 spec / 代码的术语关系（裁定表）

同一个词在仓里已有多种形态，本文按下表裁定；**未列入的以本文为准**。

| 概念 | spec `2026-11-30-...-design.md` | 注册表 / 代码 | 本文 | 裁定 |
|---|---|---|---|---|
| 算子描述 | `Operator<P>`：`id` / `mode: executable\|manual` / `params` / `judge?` / `label` / `cases`（`:91-98`） | `RULE_OPS { label, fn }`；`AGENT_OPS (o,ctx)=>string`；`OperatorEntry { id, params, mode: judge\|render, family }` | `kind` / `domain` / `form` / `context` / `judge?` / `render` / `args` | 本文五要素**取代** spec §3.3 的算子形态；`params` 统一改称 `args`，`label` 统一改称 `render`，`cases` 由 §5.5 的 `positive/negative` 承接 |
| `mode` | `executable \| manual` | `judge \| render` | 不再使用 `mode`，改用 `kind: judge \| text` | **废止 `mode`**：manual ≈ text（无 judge）；judge/render 由 `kind` + 有无 `judge` 表达 |
| 模型 | JSON 实例；同时 `model` 家族条目写 `typeName、fields、validate、owner`（`:135`） | `modelEntries()` 实际产出 `{ id, fields, family }`（`families/model.ts:10-19`） | 「模型」= JSON 实例；「模型类型」= typeName | 「模型」只指 JSON 实例；类型一律叫「模型类型」。spec 与代码的家族条目差异（`typeName` vs `id`、缺 `validate/owner`）列为 P0 待对齐项 |
| 文案 | 未定义 | `AGENT_OPS` 全部只产文案 | 算子 + 字面量（词表） | 自然语言只许出现在**词表**与**组件实现**里；数据里出现的字面量按 §5.6 判红 |

裁定后的直接后果：P0 需同步三处——spec §3.3 标注被本文取代、注册表 `OperatorEntry` 增补 `kind`/`domain`/`form`/`context`、§6.2 的 `OpSpec` 成为唯一字段集。

## 4 调研结果

### 4.1 外部（三条，均已核对来源）

| 参照 | 做法 | 我们取什么 | 我们不取什么 |
|---|---|---|---|
| Formily（`x-*` 协议驱动渲染） | 标准 JSON Schema 之上扩展 `x-component` / `x-decorator`，把**组件名写进数据**，`SchemaField` 递归渲染 | 「类型 → 组件」的映射 + 递归渲染这一形态 | 组件名进数据。那会让改名即数据失效，并把类型安全从编译期推到运行期 |
| mdast / unist / remark | Markdown 表达成**类型化 JSON 树**，节点有 `type` 与 `children`，用 visitor 遍历、用处理器序列化 | 树 + visitor + 单一序列化入口 | 允许无类型文本节点：mdast 的 `text` 节点正是我们要禁掉的那类 |
| 正交设计原则（指令集 / 语言设计） | 「同一动作不应有两种表达方式」「组件可自由组合、无隐藏约束」 | 「0 重复」的判据来源：等价即重复 | 不追求指令集的完备性证明 |

来源见文末「参考」。

### 4.2 内部（三块可复用资产，不是从零开始）

| 资产 | 位置 | 现状 | 在目标里的角色 |
|---|---|---|---|
| 算子注册表 + 参数键名 | `operators.ts:41-144`；`src/docgen/registry/families/operator.ts:14-34` | 40 个算子（18 rule + 22 agent），`params` 只有键名 | 逻辑节点的原型；缺参数类型、缺 agent 侧判定函数 |
| 句式节点（连接词受控） | `src/docgen/models/shared/clause.ts:7-44` | 模型只存连接词 id，中文文案在代码常量表 | 布局节点在句子层的现成先例，可直接复用 |
| 类型正反例矩阵 | `src/docgen/models/agents/test/c5-matrix.test.ts:66-72` | `VALUE_CHECKS` 每个类型一条正例、一条反例 | 正交门与节点门的测试范式 |

结论：这是一次**合并**，不是重建。

## 5 解决方向

### 5.1 节点模型

```ts
/** 参数面：布局的 props 与逻辑的 args 共用同一套 schema 语言（否则 §0 的「参数带类型」只覆盖一半） */
type Args = Record<string, unknown>

type Doc = Node[]

type Node =
  | { layout: LayoutId; props?: Args; children?: Node[] }
  | { op: OpId; args: Args; children?: Node[] }   // children 仅用于嵌套算子（anyOf/allOf/not）
```

布局节点的 `props` 与逻辑节点的 `args` 都由注册表里的参数 schema 校验，**不存在「布局属性不做类型检查」的例外**——这是 §0 结构可判的前提。

两条注册表：

| 注册表 | 登记内容 | 判定 |
|---|---|---|
| 布局表 | `id`、`props` 类型、允许的子节点集合、渲染函数 | 未登记 → `UNKNOWN_LAYOUT`；子节点越界 → `UNKNOWN_NODE` |
| 算子表 | `id`（全局唯一）、`args` 类型、`domain`、`form`、`context`、`judge?`、`render` | 未登记 → `UNKNOWN_OPERATOR`；参数不符 → `BAD_ARG`；重复 → `OP_DUPLICATE` |

`judge` 可缺省：缺省即「文案组件」，必须在注册表登记 `kind: 'text'` 并说明它为什么无法表达为判定（否则按 §0 推论 1 视同未完成）。

### 5.2 组合许可（需拍板的三条）

| 决策 | 建议 | 理由 |
|---|---|---|
| D1 嵌套方向 | 布局可含布局 / 逻辑；逻辑的 args 可含逻辑，**不含布局** | 语义句子里不该长出 Markdown 形式；布局包语义是自然需求 |
| D2 文本节点 | 允许受控 `term` 节点，只接受词表 id，不接受裸串 | 否则「、」「：」这类分隔符会被逼进数据，等于换个地方写散文 |
| D3 迁移方式 | 按段迁；每段以「与旧渲染逐字节一致」为门；必须改文案的批次单独重签基线 | 把「换引擎」和「改文案」分开，否则无法判断回归来源 |

### 5.3 一个 walker，渲染与校验同源

```ts
function walk(node: Node, ctx: Ctx): string {
  if ('layout' in node) {
    const L = LAYOUTS[node.layout]
    if (!L) throw coded('UNKNOWN_LAYOUT', node.layout)
    checkProps(L, node.props)            // 参数类型
    checkChildren(L, node.children)      // 子节点许可
    return L.render((node.children ?? []).map((c) => walk(c, ctx)), node.props, ctx)
  }
  const O = OPS[node.op]
  if (!O) throw coded('UNKNOWN_OPERATOR', node.op)
  checkArgs(O, node.args)                // 参数类型（含 ofRef 指向的实体是否存在）
  return O.render(node.args, (node.children ?? []).map((c) => walk(c, ctx)), ctx)
}
```

关键点：**连接词与量词只存在于 `L.render` / `O.render` 的实现里**，模型给的是 id 与参数。这样「所有文字由算子 + 变量组成」才是真的，而不是换个位置拼串。

### 5.4 错误码

| 码 | 含义 | 出口 |
|---|---|---|
| `UNKNOWN_LAYOUT` | 布局节点未登记 | exit 1 |
| `UNKNOWN_NODE` | 子节点不被父节点允许；或节点键未登记 | exit 1 |
| `UNKNOWN_OPERATOR` | 算子未登记（沿用现有码） | exit 1 |
| `BAD_ARG` | 参数类型不符 / 指向不存在（如 `ofRef` 指向未登记 record） | exit 1 |
| `OP_DUPLICATE` | 算子与另一算子语义、形态、场景三者同时等价 | exit 1 |
| `PROSE_VALUE` | 仍出现整句字面量（沿用现有码） | exit 1 |
| `DUAL_SOURCE` | 同一席同时存在旧 `parts` 与新节点树（§8.1） | exit 1 |

**与既有码的关系（M-1，先定再写代码，避免同类问题两个码）**

| 新码 | 与哪个旧码重叠 | 处置 |
|---|---|---|
| `UNKNOWN_LAYOUT` | `MissingComponentData`（现有 exit 2） | 分工：`UNKNOWN_LAYOUT` = 节点 id 未登记（业务失败，exit 1）；`MissingComponentData` 收窄为「布局已登记但实现函数缺失」（环境失败，exit 2） |
| `UNKNOWN_NODE` | 既有同名码（`clause.ts` 已在用） | 复用，不新增；语义统一为「子节点不被父节点允许」 |
| `BAD_ARG` | `Schema` / `UNKNOWN_KEY` | 分工：键未登记仍用 `UNKNOWN_KEY`；`BAD_ARG` 只判「参数类型不符 / ref 指向不存在」。不把 `Schema` 的职责并入 |
| `OP_DUPLICATE` | 无 | 新增，exit 1（登记进 `exitCodes.ts` 的 1 组） |

### 5.5 `judge` 的输入域与消费点（B-1）

「可判」在 PRD 里必须只指一种输入，否则承诺会被放大。三档输入，必须显式选：

| 档 | 输入从哪来 | 能判什么 | 不能判什么 | 现状 |
|---|---|---|---|---|
| J1 夹具 | 模型内 `negative.input`；正例需新增 `positive[]`（或把 `negative` 扩成 `cases[]`） | 算子语义是否如声明（负例必 fail、正例必 pass） | 真实交付物是否符合 | `negative` 每 criterion 一条，**无正例** |
| J2 产物 facts | 交付物解析出的结构化 facts（需 facts 抽取器） | 真实产物是否被违反 | — | **抽取器不存在**，属另一个子系统 |
| J3 人工 / AI 复核 | 中文判据 + AI 阅读 | 什么都不能稳定复现 | 可回归、可解释 | 现状就是这一档 |

**决策**

1. **P1a 只承诺 J1**。理由：J1 不依赖任何新子系统，且能把 22 个 agent 算子全部纳入单测；J2 需要 facts 抽取器，单独立项（见 §11 Q-6）。
2. **正例必须补齐**：每个 criterion 增 `positive.input`（或在 `negative` 旁扩成 `cases: [{ input, expect }]`）。这是数据侧变更，不改渲染、不改产物，属 P1a 的「零输出变化」范围。
3. **P1a 不接生产校验路径**：`verify/checks.ts` 的 `actionBad` 等既有逻辑保持不动，`judge` 先只作为单测与未来门的载体。把 observable 求值接进 gate 单列一项（P1c），触发条件是「J1 全覆盖 + 正例齐备」。**只写 `judge` 不接生产 = 只到测试层**，这一点必须在验收里写明，避免误以为产品层能判（J1 夹具层才是当前上限）。
4. PRD 其余章节凡出现「可判」，默认指 J1；若指 J2 必须显式标注。

### 5.6 词表与 ref 的约束（B-8、B-9）

「零裸字符串」不等于「零自然语言」：字面量的唯一合法去处是**词表**（`_shared.json` 的 `vocab` / `actions` / `schedules` / `objectKinds` / `perspectives`）。词表本身必须受约束，否则散文只是搬家：

| 约束 | 判据 | 复用什么 |
|---|---|---|
| 短名词 | 长度 ≤ 12 字符、不含逻辑词 / 情态词 / 标点 | 与 `checkLabel` 同口径（`rules/types/schema.ts:318-335`） |
| 唯一 | 同一 id 不得对应两个不同中文 | 词表 key 唯一性检查 |
| 可溯源 | 每个词表项登记 `owner` + 使用处 | 由索引家族派生 |

`ref` 写法统一为 `<namespace>.<path>`，命名空间只许 `trigger` / `seat` / `duty` / `shared` / `record`；`path` 必须是已登记字段。越界或指向不存在 → `BAD_ARG`，**不得静默取空**（这正是 `parts` 现在的病）。

## 6 算子治理：把「0 重复」变成可判

### 6.1 等价的三个维度

| 维度 | 判法 | 现状 |
|---|---|---|
| 语义等价 | 由 `judge` 函数决定；用性质测试对同一输入集比对输出（有限输入集只能**证伪**，不能证明等价） | rule 有 `fn` 可比；**agent 无 `fn`，不可比** → 必须先补 |
| 形态等价 | 由 `form`（出句模板 id）决定，比结构不比字符串 | 只有 `label` 字符串，无法比 |
| 场景差异 | 由 `context`（值级 / 记录级 / 流程级）决定 | **维度缺失** |

只有三维齐备，「switch / if-else / 三元」这类「语义可互译但场景不同」的算子才能被判成**合法的不重复**，而不是靠人写说明。

### 6.2 注册表要加哪些字段

```ts
interface OpSpec {
  kind: 'judge' | 'text'  // text = 只有文案、无判定（§3「文案组件」），不参与正交比对
  domain: 'scalar' | 'array' | 'record' | 'command'
  form: FormId            // 出句模板（与 render 实现一一对应）
  context: 'value' | 'record' | 'flow'   // flow = 自带控制流（when/then 类），不是「值级判定」
  judge?: (v: unknown, a: Args, input?: Record<string, unknown>) => boolean
  render: (a: Args, children: string[], ctx: Ctx) => string
  equivalentTo?: string   // 声明「组合层表达不了」时填写，必须附理由 + 冻结输入集回归
}
```

门的三条判据：

1. 同 `(domain, form, context)` 的两个算子，若未声明差异或未删除 → 红。
2. 声明 `equivalentTo` 的算子**必须**附两样东西：「为什么组合层表达不了」的理由 + 冻结输入集回归记录。门只判这两样在不在，**不声称能证明语义等价**（有限输入集只能证伪）。
3. `context` 未登记或不在枚举内 → 红。
4. `kind: 'text'` 的算子不参与第 1 条，但必须登记「为什么无法表达为判定」；理由为空 → 红。
5. **算子 id 全局唯一**（不分 family）：同 id 出现在 rule 与 agent 两族 → 报 `OP_DUPLICATE`。跨族同名不是「场景不同」，而是同名不同义（现例：`countGte` 在两族各一份，`operators.ts:62` 与 `:133`），必须改名或合并。

### 6.3 现状体检（40 条，待逐条确认）

| 类 | 算子 | 处置建议 |
|---|---|---|
| 函数逐字相同 | `countGte` ≡ `gte`；`countLte` ≡ `lte` | 删一组；保留哪个由「出句是否要区分计数语境」决定 |
| 互补（有 `not` 即重复） | `empty` / `notContains` / `notMatches` | rule 侧删；依赖 `not` 组合层 |
| 互补（agent 无 `not`，暂留） | `fieldEmpty` / `lineAbsent` / `fieldNeq` / `fieldNotIn` | 补 `not` 后删；补之前必须标 `equivalentTo` + 理由 |
| 方向可互换 | `coversAll`（A ⊇ B）与 `setSubset`（A ⊆ B） | 统一成一个 + 参数顺序，或证明两向语义不同 |
| 名实不符 | `textMatches`：名字像通用正则，实现固定渲染「出现评审结论词」，且 `params` 不读 `pattern` | 改名（如 `reviewVerdictWord`）或补真实现 |
| 跨族同名 | `countGte` 在 rule（判定）与 agent（渲染）各一份 | 这是**同名不同义**，不是场景差异：按 §6.2 判据 5 必须改名或合并 |
| 内部带控制流 | `whenEq` / `whenEmpty`（算子内嵌 `then`） | 登记 `context = flow` + `kind: 'judge'`；同时明确它**不得**与谓词 `guard` 表达同一条分支（二者择一，否则同一分支两条表达路径） |

## 7 Demo：A 族与 B 族各一席

### 7.0 句法家族盘点（B-2）

18 席的 description 不是一个句式，至少四个家族。只演练一族会给出「可行」的假信号：

| 族 | 特征 | 席 | 所需组件 |
|---|---|---|---|
| A | 「由 X 调度做 Y」 | detective-observer（1 席） | `timingPhrase` + `dispatch` |
| B | 「当 X 调度对 O 做 Y 评审」 | reviewer-actuary / ai / backend / frontend / interaction / ops / product / qa / reader / security / ui（11 席） | `dispatch` + **对象列表**（`、` 分隔） |
| C | 「当……需要 A、B 或 C」 | reviewer-audit、speaker、senior-sdet、evidence-reader、respondent-architect、respondent-dev（6 席） | 列表布局 + `、` 与 `或` 两种连接词 |
| D | C + 「不用于」尾巴 | senior-sdet（与 C 重叠） | `notFor` + `redirectTo` |

合计 1 + 11 + 6 = 18 席。

**试点选择**：A 族只作最小回归（sentence 拼装能否跑通），**主试点取 B 族 `reviewer-qa`**——它比 A 族多一个对象列表，能验证「列表 + 连接词由布局负责」这条关键假设。C / D 族留到 P4，但必须在本节列出所需组件，避免迁移时才发现缺件。

### 7.1 现状（能渲染，但语义不可判）

`data/docgen/models/agents/jsons/detective-observer/index.json`（`seat.description`）：

```json
{
  "joiner": "、",
  "lastJoiner": "、",
  "parts": [
    { "slot": "timing" },
    "由",
    { "slot": "schedule" },
    "调度做",
    { "slot": "action" }
  ]
}
```

渲染结果：`每轮答辩结束后由议长调度做行为核实`（`sections.ts:372-392`）。
问题：`"由"` / `"调度做"` 是散文碎片；`slot` 写错静默变空串。

### 7.2 目标（零字面串，语义可判）

```json
{
  "layout": "sentence",
  "children": [
    { "op": "timingPhrase", "args": { "timing": "trigger.timing" } },
    { "op": "dispatch", "args": { "by": "seat.schedule", "do": "trigger.action" } }
  ]
}
```

- `layout: sentence`：管句子层的连接与标点（形式）。
- `op: timingPhrase`：把 `timing` 三元组（`repeat` + `scene` + `moment`）按词表拼成「每轮答辩结束后」。**不能用 `term` 冒充**：它是三次词表查表加一个固定尾词「后」（`sections.ts:383-385`），单个 `term` 只能表达一次查表。
- `op: dispatch`：语义是「由 A 调度做 B」；`by` 必须是已登记的席 id，`do` 必须是已登记的 action id；**「由」「调度做」这两组字写在 `dispatch.render` 里**。

### 7.3 walker 走一遍

```ts
walk({ layout: 'sentence', children: [
  { op: 'timingPhrase', args: { timing: 'trigger.timing' } },
  { op: 'dispatch', args: { by: 'seat.schedule', do: 'trigger.action' } },
] })
// timingPhrase → "每轮答辩结束后"（三次查表 + 固定尾词「后」，都在实现里）
// dispatch     → "由议长调度做行为核实"（连接词在实现里；by/do 先查登记表）
// sentence 拼接 → "每轮答辩结束后由议长调度做行为核实"
```

### 7.4 第二例：senior-sdet 的「不用于」

现状是一整句字面串：`"；不用于：修改业务代码、写实现方案、或只读的议会评审（那走 reviewer-qa）"`。

目标拆成结构：

```json
{
  "notFor": [
    { "op": "workKind", "args": { "kind": "code-edit" } },
    { "op": "workKind", "args": { "kind": "write-spec" } },
    { "op": "reviewKind", "args": { "kind": "readonly" }, "redirectTo": "reviewer-qa" }
  ]
}
```

`notFor` 是新增字段（当前没有承载位置），渲染由 `layout: not-for` + 上面三个逻辑节点完成；`redirectTo` 让「那走 reviewer-qa」这条路由也变成可判数据，而不是括号里的自然语言。

### 7.5 B 族样例：reviewer-qa（主试点）

现状：`seat.description.parts = ["当议长调度对", {slot:objects}, "做", {slot:perspective}, "评审"]`，`objects = ["spec","plan","tech-design"]`，`perspective = "qa"`，渲染为 `当议长调度对 spec、plan、技术方案做测试视角评审`。

目标：

```json
{
  "layout": "sentence",
  "children": [
    { "op": "dispatchReview", "args": {
        "by": "seat.schedule",
        "objects": "trigger.objects",
        "perspective": "trigger.perspective"
    } }
  ]
}
```

- 「当」「对」「做」「评审」四段连接词在 `dispatchReview.render` 里；数据里没有。
- `objects` 的 `、` 与「英文前补空格」（`spec` 前那个空格，来自现有 `pre()` 规则，`sections.ts:377-379`）属于**混排布局规则**，由实现统一给出，数据里也不出现。
- 与 A 族的差别只在「多一个对象列表 + 视角」——这正是选它做主试点的原因：能证伪「列表与混排归布局」这条假设。

### 7.6 验收标准

| # | 判据 | 观察方式 |
|---|---|---|
| D-1 | `detective-observer`（A 族）的 description 渲染与现卡**逐字节一致** | `node src/docgen/builders/cli.ts generate --kind agent --name detective-observer --check` exit 0 |
| D-2 | 目标 JSON 里**零裸字符串** | 新门扫描模型：节点外出现 `typeof === 'string'` 即红 |
| D-3 | `slot` / `ref` 写错必须报错 | 注入未登记 ref → `BAD_ARG` exit 1 |
| D-4 | 未参与试点的 **16 席**不受影响 | `npm run check` 全绿；18 席渲染与旧版逐字节比对一致（除两席试点） |
| D-5 | `reviewer-qa`（B 族）的 description 渲染与现卡**逐字节一致** | `node src/docgen/builders/cli.ts generate --kind agent --name reviewer-qa --check` exit 0 |

**若 D-1 或 D-5 不成立**：不是实现问题，是 schema 缺节点——应按缺失的语义补布局/逻辑组件，而不是在 JSON 里加回字面串。这条是试点的判伪条件。

### 7.7 Demo 引入的新算子与分隔符归属（B-7、M-9）

本节用到 5 个新算子，都不在原 40 条体检清单内，必须与 P0 一并登记，否则 Demo 与算子治理两张皮：

| 算子 | family | context | kind | 语义 |
|---|---|---|---|---|
| `timingPhrase` | agent | value | text | 三次查表 + 固定尾词「后」；无可判对象 |
| `dispatch` | agent | record | text | 「由 A 调度做 B」；A / B 查登记表 |
| `dispatchReview` | agent | record | text | 「当 A 调度对 O 做 P 评审」 |
| `workKind` | agent | value | judge | 判定工作类型（`code-edit` 等） |
| `reviewKind` | agent | value | judge | 判定评审类型；带 `redirectTo` 路由 |

分隔符归属（`joiner` / `lastJoiner` 删除后不留空档）：

- `objects` 列表的 `、` 由布局 `list` 的固定分隔符给出，数据不再提供 `joiner`。
- 多 trigger 合成一句时的 `lastJoiner` 由 `dispatchReview` 实现固定为 `、`（沿用 `sections.ts:391` 的现行为），数据里不再出现。
- 结论：两个键在 P3 后从数据中删除，属「有接替」而非「只删不接」。

## 8 迁移路线

| 阶段 | 内容 | 出口 |
|---|---|---|
| P0 设计定稿 | `DocNode` 联合类型 + 布局表 / 算子表字段 + 组合许可 + 6 个码 + 算子三维登记 | 本文评审通过；字段与码表定稿 |
| P1a 算子补语义（零输出变化） | 给 agent 算子补 `judge`、给两侧算子补 `domain` / `form` / `context` 与参数 schema；补 `positive` 夹具；为「只有文案没有语义」的算子定类 | 40 个算子逐个有判定，或明确标「纯文案组件」；正例齐备率 100%；**现有输出零变化**（`agents:gate` / `rules:gate` 绿，基线哈希 19/19）；`judge` 仅到测试层（J1），未接生产 |
| P1b 算子正交（输出变更批次） | 按 §6.3 删 / 并重复算子；加 `OP_DUPLICATE` 门与冻结输入集回归 | 同义算子清零；删 / 改名产生的文案变化**单独一批**，重签基线 + 写变更说明 |
| P2 引擎（旁路） | 写 walker + 两个注册表 + 单测；**不接生产数据**，只用夹具证明「布局 + 逻辑」能渲染等价 Markdown | 夹具测试全绿；旧路径零改动 |
| P3 双席试点 | 迁移 `detective-observer`（A 族）与 `reviewer-qa`（B 族）；`schemaVersion` 允许新旧并存 | D-1 至 D-5 全过 |
| P4 按段迁移 | frontmatter → 表格类段 → 列表类段 → escalation；agent 完成后迁 rule；最后抽 skill 公共段 | 每段逐字节比对通过；必须改文案的批次单独重签基线 |

顺序理由（由 §0 的动因决定）：**先让「对错」可判，再让「显示」统一**。

- P1a 放在最前，因为补 `judge` 与参数 schema 是纯增量：不改渲染、不改产物，却立刻让 22 个 agent 算子进入单测覆盖。这是「可判」这条核心的最短路径，也是唯一能宣称「零输出变化」的批次。
- P1b 才动算子集合。删除 / 改名必然改文案（`countGte` 的 label 是「计数 >= N」，`gte` 是「>= N」），所以它**不能**与 P1a 共用一个批次，也**不能**宣称零输出变化；必须重签基线并写变更说明。
- P1b 必须先于 P2/P3：若不先清，后面的引擎与试点会把同义算子一起搬进新架构，判定路径再次分叉。
- P2/P3 属于表达层，可后做；但若 P1a 之后发现某算子的语义无法写出 `judge`（例如 `textMatches` 这种只有文案没有语义的），说明它本就该降级为布局组件——这个结论必须在 P2 之前得出。

### 8.1 双引擎、开关与回滚（M-3、M-5）

**开关**：模型 JSON 顶层新增 `schemaVersion`。

| 值 | 含义 | 渲染路径 |
|---|---|---|
| `1`（缺省） | 旧形态：`seat.description.parts` | 现有段实现，一行不改 |
| `2` | 新形态：`description` 为节点树 | walker |

- 未知值 → 红，不按 1 兜底（否则拼错版本会静默走旧路径）。
- 同一席同时存在 `parts` 与 `description.node` → `DUAL_SOURCE` 红，**不猜优先级**。
- 两条路径由同一 `renderModel` 入口分流，产物路径不变。

**回滚**：

1. 每批一次 `git revert`，不跨批回滚。
2. P1b 删算子前先把旧 id 写入 `data/docgen/registry/operator-aliases.json`（单向：旧 id → 新 id），回滚与外部引用都可据此继续解析。
3. P3 试点回滚只需把该席 `schemaVersion` 改回 1，不碰代码。
4. 退出条件：P4 完成后删除 `schemaVersion=1` 分支；别名表转只读存档。

## 9 验收标准

| # | 判据 | 观察方式 |
|---|---|---|
| A-1 | 模型里不存在裸字符串节点（`label` / `term` 除外） | 新门扫描：`NODE_TEXT_LEAK` = 0 |
| A-2 | 所有节点（布局 / 逻辑）在注册表内，参数类型相符，无新旧双源 | 新门：`UNKNOWN_LAYOUT` / `UNKNOWN_NODE` / `BAD_ARG` / `DUAL_SOURCE` = 0 |
| A-3 | 算子表无重复：同 `(domain, form, context)` 的算子必须已删、或声明差异并附理由与回归记录 | 新门：`OP_DUPLICATE` = 0（门只判理由与证据是否齐备，不声称证明语义等价） |
| A-4 | rule / agent / skill 走同一个 walker | 代码层只有一个 `walk` 入口；`npm run check` 全绿 |
| A-5 | 输出可控：迁移阶段除已声明的批次外逐字节不变 | `agents:gate` / `rules:gate` + 基线哈希 19/19 |
| A-6 | 「可判」的范围有显式边界：J1 夹具层可判；J2 产品层未实现 | 每条 criterion 的 `positive` 齐备率 100%；文档与 §5.5 一致，凡写「已」+「可判」连写处必须前置 J1 夹具限定（`check-a6-wording` 按此判，`docs/prd` 与 `docs/guide` / `skills` / 仓根 `README*` 一并扫描） |

### 9.1 门的落点、负例与豁免（M-2、M-4、B-10）

**落点**：新增 `scripts/common/checks/check-doc-nodes.mjs`（`common/checks` 组），接入 `scripts/check-all.mjs` 的 `runCheck('doc-nodes', ...)` 与 `check:model` 聚合，与 `check-model-values` / `check-model-prose` 并列**而非替代**。skill 的可迁移范围用同一条门判：只有能被算子表达的段落（判据、流程、触发条件）才要求节点化；教程性正文登记为豁免（M-8）。

**负例注入（每类一条，先红后绿）**

| 类 | 注入 | 期望 |
|---|---|---|
| 未登记布局 | `layout: 'ghost'` | `UNKNOWN_LAYOUT` exit 1 |
| 越界子节点 | `table` 下挂 `sentence` | `UNKNOWN_NODE` exit 1 |
| 参数类型错 | `dispatch.by: 123` | `BAD_ARG` exit 1 |
| ref 越界 | `ref: 'trigger.nope'` | `BAD_ARG` exit 1 |
| 裸字符串 | 节点外写 `"由"` | `PROSE_VALUE` exit 1 |
| 重复算子 | 新增 `countGte2`，三维与 `gte` 相同 | `OP_DUPLICATE` exit 1 |
| 双源 | 同席既有 `parts` 又有 `description.node` | `DUAL_SOURCE` exit 1 |

**豁免**：门上线初期对未迁移席必然全红，用 `data/docgen/registry/waivers.json` 登记（六字段：`id` / `rule` / `file` / `reason` / `owner` / `expiresAt`，过期即红）。豁免**只能按席登记**，不接受目录或通配——否则等于给整类文件开白名单。

### 9.2 量级与性能（M-6）

现测基线（本机 `Measure-Command`）：

| 命令 | 现状 |
|---|---|
| `gate --kind agent` | 221 ms |
| `gate --kind rule` | 204 ms |
| `generate --check` | 155 ms |

节点规模预估：18 席 × 12 段 ≈ 216 个布局节点；rule 侧现有条件节点 32 个（5 份规则合计）；description 新增约 18 × 3 ≈ 54 个节点。合计约 300–400 节点，walker 为 O(n) 单次遍历，增量应在毫秒级。

**验收口径**：P3 完成后 `npm run generate --check` 耗时 ≤ 233 ms（现 155 ms 的 1.5 倍）。

## 10 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| 算子返回字符串，改结构片段触及 8 个未迁段 | 高 | P2 引擎走旁路，旧路径不动；双引擎并存 |
| 布局粒度失控（太细数据爆炸 / 太粗退回拼串） | 中高 | P1–P2 锁定最小布局集（估 10 个上下） |
| agent 算子补 `judge` 等于新增 22 条语义 | 中 | 分批：先补 observable 真正用到的算子，未用的标「纯文案组件」 |
| 迁移期必须改文案的批次与「逐字节不变」冲突 | 中 | 按段切批次；每批重签基线 + 写变更说明 |
| 自研 AST 框架的长期维护成本 | 中 | 不做通用表达式能力；只做布局 + 算子 + 参数类型；用 C5 matrix 式正反例兜住 |
| `judge` 只到夹具层（J1），产品仍不可判 | 中高 | 在验收与文档里显式标注「J1 ≠ 产品可判」；J2 的 facts 抽取器单独立项（§11 Q-6） |

## 11 待决问题

| # | 问题 | 建议 | 状态 |
|---|---|---|---|
| Q-1 | 逻辑节点是否允许包含布局节点（D1） | 不允许 | 待用户确认 |
| Q-2 | 是否允许受控 `term` 文本节点（D2） | 允许，只接受词表 id | 待用户确认 |
| Q-3 | `context` 取值是否就用「值级 / 记录级 / 流程级」三段 | 先用三段，试点后调整 | 待评审 |
| Q-4 | rule 侧的 `not` 已存在，是否据此删除 `empty` / `notContains` / `notMatches` | 删，但需先确认 5 份规则投影逐字节不变 | 待评审 |
| Q-5 | `countGte` / `countLte` 与 `gte` / `lte` 保留哪一组 | 保留 `gte` / `lte`，计数语境由 `context` 或参数表达 | 待评审 |
| Q-6 | J2（产物层可判）是否立项做 facts 抽取器 | 单独立项，不与本 PRD 混做；先确认 J1 是否够用 | 待用户拍板 |
| Q-7 | 逻辑节点需要输出列表时，如何复用布局（B 族暴露的问题） | 两条路：实现内调用 `renderTermList`（数据不出现分隔符）；或放宽 D1 允许逻辑节点携带布局子节点。倾向前者 | 待评审 |

## 参考

- Formily 协议驱动渲染（`x-component` / `x-decorator` / `SchemaField`）：[SchemaField](https://vue.formilyjs.org/api/components/schema-field)、[核心概念](https://vue.formilyjs.org/guide/concept.html)
- mdast / unist / remark（类型化 Markdown AST 与 visitor）：[remark](https://github.com/remarkjs/remark)、[unified 项目索引](https://unifiedjs.com/explore/project/)
- 正交设计原则（「同一动作不应有两种表达方式」）：[Orthogonal instruction set](https://handwiki.org/wiki/Orthogonal_instruction_set)、[编程语言正交设计讲义](https://cs.nyu.edu/~mishra/COURSES/08.PL/l4%209-29.pdf)
- 仓内前置 PRD（Markdown 序列化层）：`docs/prd/20261123170927-markdown-render-unify/index.md`
