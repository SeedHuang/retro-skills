# 文档节点引擎与算子正交（Layout + Logic）PRD

> 状态：草案（待评审）｜日期：2026-11-30｜范围：`data/docgen/models/agents/jsons/`、`data/docgen/models/rules/jsons/`、`src/docgen/models/shared/operators.ts`、`src/docgen/models/agents/render/`、`src/docgen/registry/`。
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

1. **agent 算子必须补 `judge`**。只有 `render` 的算子是文案组件，不构成可判语义；「模型化」若只换容器不补判定，等于没做。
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
3. 渲染与校验**同源**：同一个 walker 遍历一次，边渲染边判。判据三条：结构合法、语义唯一、算子正交。
4. **算子正交（0 重复）**可机器判：同语义同场景的两个算子即红；允许场景差异，但场景必须显式登记。
5. rule / agent / skill 共用一套节点模型与渲染器。

**非目标**

1. 不引入 mdast / unified 等第三方 AST 库；节点模型自建，规模只需覆盖本仓两类产物。
2. 不改 Markdown 序列化层（块函数、转义、表格拼行）——那部分由 `20261123170927-markdown-render-unify` 承接。
3. 不追求「措辞贴切」（自然语言审美不可判，且不在本次计算范围）。
4. 不做可视化编辑器 / 表单设计器。
5. 本 PRD 只做**引擎与算子治理**，数据迁移不在其中。治理无法避免的输出变更（删 / 并算子导致的文案变化）单列批次、重签基线、写变更说明——不得混入「零输出变化」的批次。

## 3 术语

| 术语 | 定义 |
|---|---|
| 布局节点 | 管 Markdown 形式的组件：document / section / para / list / table / row / cell / frontmatter / term / clause 等 |
| 逻辑节点 | 管语义的组件：算子 id + 参数；参数里可嵌逻辑节点（嵌套算子） |
| 组合许可 | 某个布局节点允许哪些子节点；由布局注册表声明，运行期判 |
| 语义等价 | 对任意输入，两算子的判定结果一致 |
| 形态等价 | 两算子的出句模板一致 |
| 场景（context） | 算子被用在哪个位置：值级 / 记录级 / 流程级；场景不同不算重复 |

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
| 算子表 | `id`、`args` 类型、`domain`、`form`、`context`、`judge?`、`render` | 未登记 → `UNKNOWN_OPERATOR`；参数不符 → `BAD_ARG`；重复 → `OP_DUPLICATE` |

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

## 6 算子治理：把「0 重复」变成可判

### 6.1 等价的三个维度

| 维度 | 判法 | 现状 |
|---|---|---|
| 语义等价 | 由 `judge` 函数决定；用性质测试对同一输入集比对输出（有限输入集只能**证伪**，不能证明等价） | rule 有 `fn` 可比；**agent 无 `fn`，不可比** → 必须先补 |
| 形态等价 | 由 `form`（出句模板 id）决定，比结构不比字符串 | 只有 `label` 字符串，无法比 |
| 场景差异 | 由 `context`（值级 / 记录级 / 流程级）决定 | **维度缺失** |

只有三维齐备，「switch / if-else / 三元」这类「语义可互译但场景不同」的算子才能被判成**合法的不重复**，而不是靠人写说明。

### 6.2 注册表要加的四列

```ts
interface OpSpec {
  domain: 'scalar' | 'array' | 'record' | 'command'
  form: FormId            // 出句模板（与 render 实现一一对应）
  context: 'value' | 'record' | 'flow'
  judge?: (v: unknown, a: Args, input?: Record<string, unknown>) => boolean
  render: (a: Args, children: string[], ctx: Ctx) => string
  equivalentTo?: string   // 声明「组合层表达不了」时填写，必须附理由
}
```

门的三条判据：

1. 同 `(domain, form, context)` 的两个算子，若未声明差异或未删除 → 红。
2. 声明 `equivalentTo` 的算子**必须**附两样东西：「为什么组合层表达不了」的理由 + 冻结输入集回归记录。门只判这两样在不在，**不声称能证明语义等价**（有限输入集只能证伪）。
3. `context` 未登记或不在枚举内 → 红。

### 6.3 现状体检（40 条，待逐条确认）

| 类 | 算子 | 处置建议 |
|---|---|---|
| 函数逐字相同 | `countGte` ≡ `gte`；`countLte` ≡ `lte` | 删一组；保留哪个由「出句是否要区分计数语境」决定 |
| 互补（有 `not` 即重复） | `empty` / `notContains` / `notMatches` | rule 侧删；依赖 `not` 组合层 |
| 互补（agent 无 `not`，暂留） | `fieldEmpty` / `lineAbsent` / `fieldNeq` / `fieldNotIn` | 补 `not` 后删；补之前必须标 `equivalentTo` + 理由 |
| 方向可互换 | `coversAll`（A ⊇ B）与 `setSubset`（A ⊆ B） | 统一成一个 + 参数顺序，或证明两向语义不同 |
| 名实不符 | `textMatches`：名字像通用正则，实现固定渲染「出现评审结论词」，且 `params` 不读 `pattern` | 改名（如 `reviewVerdictWord`）或补真实现 |
| 跨族同名 | `countGte` 在 rule（判定）与 agent（渲染）各一份 | 同 `form` 但不同 `context`，需显式登记后才不算重复 |
| 内部带控制流 | `whenEq` / `whenEmpty`（算子内嵌 `then`） | 属 `context = flow`；与谓词 `guard` 的关系需定 |

## 7 Demo：detective-observer 的 description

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
    { "layout": "term", "props": { "ref": "trigger.timing" } },
    { "op": "dispatch", "args": { "by": "seat.schedule", "do": "trigger.action" } }
  ]
}
```

- `layout: sentence`：管句子层的连接与标点（形式）。
- `layout: term`：取登记实体（`trigger.timing` 展开为「每轮答辩结束后」，词表来自 `_shared.json` 的 `vocab` / `timing`）。
- `op: dispatch`：语义是「由 A 调度做 B」；`by` 必须是已登记的席 id，`do` 必须是已登记的 action id；**「由」「调度做」这两组字写在 `dispatch.render` 里**。

### 7.3 walker 走一遍

```ts
walk({ layout: 'sentence', children: [
  { layout: 'term', props: { ref: 'trigger.timing' } },
  { op: 'dispatch', args: { by: 'seat.schedule', do: 'trigger.action' } },
] })
// term  → "每轮答辩结束后"
// dispatch(args) → "由议长调度做行为核实"（连接词在实现里；by/do 先查登记表）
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

### 7.5 验收标准

| # | 判据 | 观察方式 |
|---|---|---|
| D-1 | `detective-observer` 的 description 渲染与现卡**逐字节一致** | `node src/docgen/builders/cli.ts generate --kind agent --name detective-observer --check` exit 0 |
| D-2 | 目标 JSON 里**零裸字符串** | 新门扫描模型：节点外出现 `typeof === 'string'` 即红 |
| D-3 | `slot` / `ref` 写错必须报错 | 注入未登记 ref → `BAD_ARG` exit 1 |
| D-4 | 其余 17 席不受影响 | `npm run check` 全绿；18 席渲染与旧版逐字节比对一致（除本席） |

**若 D-1 不成立**：不是实现问题，是 schema 缺节点——应按缺失的语义补布局/逻辑组件，而不是在 JSON 里加回字面串。这条是试点的判伪条件。

## 8 迁移路线

| 阶段 | 内容 | 出口 |
|---|---|---|
| P0 设计定稿 | `DocNode` 联合类型 + 布局表 / 算子表字段 + 组合许可 + 6 个码 + 算子三维登记 | 本文评审通过；字段与码表定稿 |
| P1a 算子补语义（零输出变化） | 给 agent 算子补 `judge`、给两侧算子补 `domain` / `form` / `context` 与参数 schema；为「只有文案没有语义」的算子定类 | 40 个算子逐个有判定，或明确标「纯文案组件」；**现有输出零变化**（`agents:gate` / `rules:gate` 绿，基线哈希 19/19） |
| P1b 算子正交（输出变更批次） | 按 §6.3 删 / 并重复算子；加 `OP_DUPLICATE` 门与冻结输入集回归 | 同义算子清零；删 / 改名产生的文案变化**单独一批**，重签基线 + 写变更说明 |
| P2 引擎（旁路） | 写 walker + 两个注册表 + 单测；**不接生产数据**，只用夹具证明「布局 + 逻辑」能渲染等价 Markdown | 夹具测试全绿；旧路径零改动 |
| P3 单席试点 | 迁移 `detective-observer` 的 description；`schemaVersion` 允许新旧并存 | D-1 至 D-4 全过 |
| P4 按段迁移 | frontmatter → 表格类段 → 列表类段 → escalation；agent 完成后迁 rule；最后抽 skill 公共段 | 每段逐字节比对通过；必须改文案的批次单独重签基线 |

顺序理由（由 §0 的动因决定）：**先让「对错」可判，再让「显示」统一**。

- P1a 放在最前，因为补 `judge` 与参数 schema 是纯增量：不改渲染、不改产物，却立刻让 22 个 agent 算子进入单测覆盖。这是「可判」这条核心的最短路径，也是唯一能宣称「零输出变化」的批次。
- P1b 才动算子集合。删除 / 改名必然改文案（`countGte` 的 label 是「计数 >= N」，`gte` 是「>= N」），所以它**不能**与 P1a 共用一个批次，也**不能**宣称零输出变化；必须重签基线并写变更说明。
- P1b 必须先于 P2/P3：若不先清，后面的引擎与试点会把同义算子一起搬进新架构，判定路径再次分叉。
- P2/P3 属于表达层，可后做；但若 P1a 之后发现某算子的语义无法写出 `judge`（例如 `textMatches` 这种只有文案没有语义的），说明它本就该降级为布局组件——这个结论必须在 P2 之前得出。

## 9 验收标准

| # | 判据 | 观察方式 |
|---|---|---|
| A-1 | 模型里不存在裸字符串节点（`label` / `term` 除外） | 新门扫描：`NODE_TEXT_LEAK` = 0 |
| A-2 | 所有节点（布局 / 逻辑）在注册表内，参数类型相符 | 新门：`UNKNOWN_LAYOUT` / `UNKNOWN_NODE` / `BAD_ARG` = 0 |
| A-3 | 算子表无重复：同 `(domain, form, context)` 的算子必须已删、或声明差异并附理由与回归记录 | 新门：`OP_DUPLICATE` = 0（门只判理由与证据是否齐备，不声称证明语义等价） |
| A-4 | rule / agent / skill 走同一个 walker | 代码层只有一个 `walk` 入口；`npm run check` 全绿 |
| A-5 | 输出可控：迁移阶段除已声明的批次外逐字节不变 | `agents:gate` / `rules:gate` + 基线哈希 19/19 |

## 10 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| 算子返回字符串，改结构片段触及 8 个未迁段 | 高 | P2 引擎走旁路，旧路径不动；双引擎并存 |
| 布局粒度失控（太细数据爆炸 / 太粗退回拼串） | 中高 | P1–P2 锁定最小布局集（估 10 个上下） |
| agent 算子补 `judge` 等于新增 22 条语义 | 中 | 分批：先补 observable 真正用到的算子，未用的标「纯文案组件」 |
| 迁移期必须改文案的批次与「逐字节不变」冲突 | 中 | 按段切批次；每批重签基线 + 写变更说明 |
| 自研 AST 框架的长期维护成本 | 中 | 不做通用表达式能力；只做布局 + 算子 + 参数类型；用 C5 matrix 式正反例兜住 |

## 11 待决问题

| # | 问题 | 建议 | 状态 |
|---|---|---|---|
| Q-1 | 逻辑节点是否允许包含布局节点（D1） | 不允许 | 待用户确认 |
| Q-2 | 是否允许受控 `term` 文本节点（D2） | 允许，只接受词表 id | 待用户确认 |
| Q-3 | `context` 取值是否就用「值级 / 记录级 / 流程级」三段 | 先用三段，试点后调整 | 待评审 |
| Q-4 | rule 侧的 `not` 已存在，是否据此删除 `empty` / `notContains` / `notMatches` | 删，但需先确认 5 份规则投影逐字节不变 | 待评审 |
| Q-5 | `countGte` / `countLte` 与 `gte` / `lte` 保留哪一组 | 保留 `gte` / `lte`，计数语境由 `context` 或参数表达 | 待评审 |

## 参考

- Formily 协议驱动渲染（`x-component` / `x-decorator` / `SchemaField`）：[SchemaField](https://vue.formilyjs.org/api/components/schema-field)、[核心概念](https://vue.formilyjs.org/guide/concept.html)
- mdast / unist / remark（类型化 Markdown AST 与 visitor）：[remark](https://github.com/remarkjs/remark)、[unified 项目索引](https://unifiedjs.com/explore/project/)
- 正交设计原则（「同一动作不应有两种表达方式」）：[Orthogonal instruction set](https://handwiki.org/wiki/Orthogonal_instruction_set)、[编程语言正交设计讲义](https://cs.nyu.edu/~mishra/COURSES/08.PL/l4%209-29.pdf)
- 仓内前置 PRD（Markdown 序列化层）：`docs/prd/20261123170927-markdown-render-unify/index.md`
