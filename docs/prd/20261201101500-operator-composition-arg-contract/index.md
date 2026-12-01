# 算子组合能力与参数契约通用性 PRD

> 状态：草稿（待评审）｜日期：2026-12-01｜范围：`src/docgen/models/shared/args.ts`、`src/docgen/models/shared/walk.ts`、`src/docgen/models/shared/operators.ts`、`src/docgen/models/agents/render/sections.ts`、`src/docgen/models/agents/verify/operators.ts`、`data/docgen/schema/`（新增）。
> 出口：§10 的 D-1 至 D-8 全部有结论并由用户签字后转「已定稿」；签字前不写生产代码。
> 上游：`docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md`（下文简称「旧 PRD」）。本 PRD **不改**其结论，只补它承诺过但未落地的「组合层」与「参数通用性」。

## 0 一句话

旧 PRD 第 21 行把「组合」列为三层可判之一（`anyOf / allOf / not / then` 的整体结论由确定的函数组合判定），但实现里没有组合层：逻辑关系由连接符字符串拼出来。本 PRD 要补的不是「更多算子」，而是**让算子可嵌套、可聚合、参数同构**，从而使「组合」这一层真正可求值、可单测。

同时回答一个更前置的问题：**现有算子够不够把源 markdown 翻译成目标 markdown**。这个答案不由人读产物给出，由 §2.5 的三层测量给出；当前结论是「不够」，反例见 §2.5.3。

## 1 问题清单

每条按「现象 → 证据 → 原因 → 后果」写。证据只给一处，行号附该行原文。

### P-1 组合层缺位，逻辑关系由连接符字符串表达

**现象**：并列、互斥、否定三种关系在产物里都存在，但代码里没有对应的逻辑对象。

**证据**：

- `src/docgen/models/agents/render/sections.ts:352`
  ```ts
  const obs = c.observable.map(renderObs).join('、')
  ```
- `src/docgen/models/agents/render/sections.ts:368`
  ```ts
  const guard = p.guard ? `（和${renderObs(p.guard)}）` : ''
  ```
- `src/docgen/models/agents/render/sections.ts:412`
  ```ts
  items.push(`${n}｜${h.renderRule({ ...rule, targets: [target] }, false)}（针对${M.vocab.object[target.object]}）；出现即违反。`)
  ```

`、`、`和`、`；出现即违反。` 这三个串分别承担了「并列」「合取」「后果」三种语义。

**旧 PRD 已承诺**：`docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md:21` 写「组合 ｜ 嵌套算子（anyOf / allOf / not / then）的整体结论 ｜ 确定的函数组合 ｜ 单测」，同件 `:173` 的节点模型已留 `children` 位（`// children 仅用于嵌套算子（anyOf/allOf/not）`）。

**原因**：`OPERATORS` 里只有叶子算子，没有组合算子；需要组合时，唯一可用手段是字符串拼接。

**后果**：

- 「越界处置动作 计数 ≥ 1（和交付物正文无声明行）；出现即违反」这句的真实条件是「出现 **且** 无声明行」。写成串之后，机器无法判「有声明行时不算违反」，只能靠人读。
- 作者自己记录了这条缺口。`src/docgen/models/shared/operators.ts:282` 原文：
  ```ts
  equivalentTo: { id: 'lineExists', reason: '否定语义靠 not 组合层，agent 暂无', cases: 'lineAbsent' },
  ```

### P-2 walker 在算子节点处把子结构折叠成文本，结构在渲染时就丢了

**现象**：即使补上 `allOf`，它也拿不到子算子的结构。

**证据**：`src/docgen/models/shared/walk.ts:10`
```ts
opRender?: Record<string, (args: Record<string, unknown>, children: string[]) => string>
```
`src/docgen/models/shared/walk.ts:84`
```ts
return { text: ctx.opRender?.[op]?.((node as { args?: Record<string, unknown> }).args ?? {}, rendered) ?? '', findings }
```

子节点在 `walk.ts:75-83` 已被渲染成 `rendered: string[]`，算子只收到字符串数组。

**原因**：`walk` 是单一遍历，只服务「出文本」这一个消费者，没有并行产出判定值。

**后果**：组合算子若在此实现，只能做 `children.join(' 且 ')`，与现在的 `join('、')` 同层，`judge` 无从下手。**这是「补了算子仍然可判不了」的直接原因**——组合层必须能同时拿到子节点的文本与真值。

### P-3 同一套参数语言里有三种「算子作参数」的写法，互不通用

**现象**：表达「这里放一个算子」有三条互不相通的路径。

**证据**（均在同一文件 `src/docgen/models/shared/args.ts`）：

| 写法 | 行 | 关键片段 | 校验强度 |
|---|---|---|---|
| `op` | `:61` | 只接受 id 字符串，`knownOp(v)` 查登记 | 无参数校验 |
| `args` | `:62-64` | `isObj` 通过后，有 schema 才递归，无 schema 直接返回空 | **无 schema 时整体放行** |
| `fields` | `:65-84` | 读 `item.op.op`，再 `knownOp` + `opSchema` 递归 | 完整，但只在 `fields` 内可用 |

三行原文（按上表顺序，`src/docgen/models/shared/args.ts`）：

```ts
case 'op': return typeof v === 'string' && knownOp(v) ? [] : [`UNKNOWN_OPERATOR:${path}:${String(v)}`]

case 'args':
  if (!isObj(v)) return [`BAD_ARG:${path}`]
  return a.schema ? checkArgs(a.schema, v, path, ctx) : []

for (const k of Object.keys(item)) if (!['key', 'op'].includes(k)) out.push(`UNKNOWN_KEY:${path}[${i}].${k}`)
```

**原因**：没有「算子节点」这一共同类型。`args` 本可充当它，但未给 schema 就退化成「任意对象」，等于逃逸口；`fields.op` 于是又手写了一遍递归校验。

**后果**：

- 组合算子的每个参数位都得先问「对方是 `op` 字符串、`args` 对象，还是 `fields` 条目」，无法统一。
- `args` 位可以放任意对象且不报错——嵌套不可判。

### P-4 参数的「取值引用」形状各写各的，组合层无法统一传值

**现象**：每个算子用不同的键指向自己的输入。

**证据**（`src/docgen/models/shared/operators.ts`）：

| 算子 | 行 | 原文 |
|---|---|---|
| `countGte` | `:295` | `args: { ...OF_REF, value: { type: 'number', required: true } },` |
| `quoteInLine` | `:287` | `args: withField({ path: { type: 'string' }, line: { type: 'string' }, quote: { type: 'string' } }),` |
| `distinctGte` | `:300` | `args: { ...OF_REF, value: { type: 'number', required: true }, by: { type: 'string', required: true }, byLabel: { type: 'string' } },` |
| `whenEq` | `:305` | `args: withField({ value: { type: 'raw' }, then: { type: 'args' } }),` |

**原因**：没有统一的「取哪个槽、哪条路径」的引用类型，各算子自拟键名。

**后果**：任意两个算子互换位置时形状不匹配，组合在类型层就失败。这是「经不起各种组合」的机制性根因。

### P-5 展示词与值特判混进 args，算子与某句话绑定

**现象**：为让渲染出的句子通顺而存在的词、以及按取值分支的话术，被写进参数或实现。

**证据**：

- `src/docgen/models/shared/operators.ts:300` 的 `byLabel`（`:300` 原文见 P-4 表）——只参与渲染，不参与判定。
- `src/docgen/models/shared/operators.ts:297`
  ```ts
  }, (o, c) => cn(c.recLabel(o.ofRef), ` 计数 ≥ ${o.value}`)),
  ```
  `计数` 是某条话术的量词，不是「个数比较」这个逻辑的属性。
- `src/docgen/models/shared/operators.ts:279`
  ```ts
  }, (o, c) => (o.ofRef === 'allPass' ? '该行必须存在' : cn(c.recLabel(o.ofRef), '行存在'))),
  ```
  算子内部按 `ofRef` 的具体值切换话术。

**原因**：args 同时承担「逻辑参数」与「话术参数」两种职责。

**后果**：算子无法被复用到另一种话术；新增一个取值就要改代码。

### P-6 递归只认一个键名，可嵌套位置靠白名单枚举

**现象**：能放算子的位置是写死的清单。

**证据**：

- `src/docgen/models/agents/verify/operators.ts:50`
  ```ts
  if (rec.then !== undefined) checkOne(rec.then, `${path}.then`, out)
  ```
  只递归 `then` 一个键。
- 同文件 `:22-33` 的 `SCANNED_RES` 是 7 条正则，`:68-83` 是逐位置 `for` 循环。

**原因**：遍历按「已知位置」写，不按「参数类型」写。

**后果**：新增一处可嵌套位置，要同时改函数与正则；漏改即静默不校验。

### P-7 存在两条算子执行路径

**现象**：算子有两套调用入口。

**证据**：

- 新引擎：`src/docgen/models/shared/walk.ts:84`（`ctx.opRender`，收 `children: string[]`）
- 旧引擎：`src/docgen/models/agents/render/sections.ts:348`
  ```ts
  const renderObs = (o: Observable): string => (AGENT_OPS[o.op] ? AGENT_OPS[o.op](o, ctx) : '')
  ```

**原因**：迁移期双引擎并存（旧 PRD §8.1 的设计）。

**后果**：组合算子若只在一处实现，另一处仍靠拼接，18 席产物不受益。

### P-8 没有组合语义的夹具，组合只能测「像不像那句话」

**现象**：现有断言针对产物字符串，无法断言「有声明行时不算违反」。

**证据**：`src/docgen/models/agents/test/c5-matrix.test.ts:82` 的用例标题为 `C5 render/sections：renderObs 全部 op 输出非空`——测的是「输出非空」。

**原因**：算子只有 `render` 可测，没有「给定输入判真值」的断言位。

**后果**：组合语义无验收手段；改完只能靠人工读产物确认。

## 2 目标与非目标

**目标**

1. **算子可嵌套**：任何声明为「算子节点」的参数位都能放算子，递归到任意层。
2. **算子可聚合**：并列 / 择一 / 互斥 / 否定四种关系由组合算子表达，不由连接符表达。
3. **参数同构**：任意两个算子互换位置，schema 层不因形状不匹配而失败。
4. **双通道同源**：同一棵算子树的 `render` 与 `judge` 来自同一结构，单测断言真值而非文案。
5. **params 只管逻辑**：展示词、量词、连接词一律不出现在 args 里。

**非目标**

1. 不做通用表达式引擎（不加算术、变量绑定、循环）。
2. 不做可视化编辑器。
3. 本期**不迁移** 18 席数据、**不改**任何产物字节；只加能力与门禁（产物零变化是硬约束）。
4. 不处理 J2（真实产物 facts 抽取），沿用旧 PRD §5.5 的 J1 边界。

## 2.5 完备性：怎么证明算子够用

§1 是问题清单，只能证明「改的这几处对了」，不能证明「没有漏」。本节定义「够用」，并给出测量方法与当前结论。

### 2.5.1 「够用」= 三层都可核，缺一层不算

| 层 | 判什么 | 怎么测 | 现状 |
|---|---|---|---|
| L1 构句完备 | 现产物用到的每一种版式，都有布局能拼出来 | 扫产物结构（段落 / 表格 / 列表 / 引用 / 加粗行内），逐个映射到布局 id | 15 个布局，未逐项对账 |
| L2 语义完备 | 每个算子要么有 `judge`，要么登记为 `kind: 'text'` 并写明为什么不可判 | 扫 `OPERATORS`：`kind === 'judge'` 必须有 `judge` 函数；`kind === 'text'` 必须有理由字段 | 旧 PRD §6.2 判据 4 已定义，未强制 |
| L3 覆盖完备 | 现产物每一句都能归到「布局 / 算子 / 词表 / 登记的不可判陈述」 | 反向归属（2.5.2），产出 `UNATTRIBUTED_SENTENCE` | **无此门，未测过** |

「够用」= L1 / L2 / L3 同时成立。任何一条没有测量，就不能说够用——包括不能说「读了一遍产物，感觉能拼」。

### 2.5.2 L3 的测量：反向归属，不靠人读

对现产物逐句（按 `。` `；` 切分）求归属，结果四选一：

| 归属 | 含义 |
|---|---|
| 模型字段路径 | 该句由某个字段渲染而来（如 `never[0].predicates[0]`） |
| 布局 id | 该句是版式产物（如 `table` 的表头） |
| 词表项 | 该句只由 `vocab` 查表组成 |
| 无归属 | **缺口**：这句话是散文，或由代码硬拼 |

无归属的行报 `UNATTRIBUTED_SENTENCE:<file>:<line>:<sentence>`。门只在无归属数为 0 时通过。

这个门的关键是：它不接受「这段是模板，所以不算」。模板句也必须能指认到布局或算子——指认不出，就是没有算子承载它的语义。

### 2.5.3 已知反例：现在不够用

三处当前算子集合**表达不了**的语义。它们都不是「文案不好看」，而是「没有算子承载」：

| # | 产物语句 | 语义原语 | 现状 | 证据 |
|---|---|---|---|---|
| N-1 | `（针对交付物正文）` | **范围限定**：这条约束作用于哪个对象 | 无算子，直接拼词表 | `src/docgen/models/agents/render/sections.ts:412` 里 `${M.vocab.object[target.object]}` 直接插值 |
| N-2 | `按 review-qa 技能的判据核查，写回 output/...` | **四元过程**：按 A 的 B 做 C，结果写回 D | `dispatch` 只覆盖三元（旧 PRD `:363` 写「语义是「由 A 调度做 B」」） | `src/docgen/models/agents/render/sections.ts:422` 一行拼出四段 |
| N-3 | `字段名只用 a / b；自造键不合规` | **封闭集合约束**：只许枚举内，且禁止新增 | 有判定的 `setSubset`，无「陈述」算子能把这条规则说成一句话 | `src/docgen/models/agents/render/sections.ts:424` 拼 `outputKeys.join(' / ')` |

三处都说明同一件事：**现有算子的表达能力边界在「单个事实的判定」，不在「约束的范围」「多方参与的过程」「封闭集合」**。这正是 §1 的问题清单看不出来的缺口——它不在已知 bug 里，它在新语句里。

### 2.5.4 「有同场景算子就不补」的判定顺序

你说得对：同场景已有算子时不补。判定必须按顺序走完三步，任何一步成立即不新增：

1. **参数覆盖**：现有算子换一组 args 能否表达？能 → 不补（例：`countGte` 的 `value` 改一下即可覆盖「≥ 3」）。
2. **组合覆盖**：现有叶子算子 + `allOf` / `anyOf` / `oneOf` / `not` 能否拼出？能 → 不补（例：`not(lineExists)` 覆盖 `lineAbsent`）。
3. **原语缺失**：前两步都不成立 → 才新增，且必须附「为什么前两步不成立」的说明。

第 3 步的说明不是形式要求：它是防止「一句话一个算子」的唯一闸门。没有它，「补算子」会退化成「把散文换个名字叫算子」。

### 2.5.5 判定顺序与完备性测量的关系

| 你的问法 | 由谁回答 |
|---|---|
| 这个场景已有算子了吗 | 2.5.4 三步 + 旧 PRD §6.2 三维（`domain` / `form` / `context`） |
| 够不够用 | 2.5.1 三层；L3 由 2.5.2 的门测 |
| 哪里不够 | 2.5.2 的 `UNATTRIBUTED_SENTENCE` 清单，不是人工总结 |
| 补了会不会重复 | 2.5.4 第 3 步的说明 + `OP_DUPLICATE` 门（旧 PRD §9 A-3） |

**结论（当前）**：L1 未对账、L2 未强制、L3 无门。所以现在**不能**保证算子够用；2.5.3 已给出三处反例，证明确实不够。本 PRD 的 C 批次完成后，L3 才第一次有数。

## 3 设计

### 3.1 节点模型：唯一的「算子节点」

现状有三种写法（P-3），统一收敛成一种：

```ts
/** 算子节点：数据里唯一能表达逻辑的形状 */
interface OpNode {
  op: string                 // 算子 id，全局唯一
  args?: Args                // 该算子自己的参数；其中 opNode / opNodeList 位可再放算子
}
```

废止项：

| 废止 | 替代 | 处理 |
|---|---|---|
| `ArgType` 的 `'op'`（`:61`，只存 id 字符串） | `'opNode'` | 迁移期保留解析、报 `DEPRECATED_ARG_TYPE` |
| `ArgType` 的 `'args'`（`:62-64`，无 schema 即放行） | `'opNode'` 或 `'opNodeList'` | 拆成两个精确类型 |
| `fields[i].op` 的手写递归（`:65-84`） | `'opNodeList'` | 删除重复实现，复用同一递归 |

新增两个参数类型，是「可嵌套」的唯一入口：

```ts
type ArgType = 'string' | 'number' | 'boolean' | 'string[]' | 'number[]'
  | 'enum' | 'ref' | 'ref[]' | 'term' | 'term[]' | 'path'
  | 'opNode'        // 单个算子节点
  | 'opNodeList'    // 算子节点数组（并列 / 择一 / 互斥）
```

**删除 `'raw'`**：`src/docgen/models/shared/args.ts:48` 的 `case 'raw': return []` 是「什么都放行」，它使 schema 在组合时失效。现有唯一使用处 `operators.ts:305` 随 P-4 的引用统一一并消掉。

### 3.2 参数契约：四类，且只有四类

| 类 | 类型 | 参与判定 | 可组合 | 例 |
|---|---|---|---|---|
| 字面量 | `string` / `number` / `boolean` / `enum` | 是 | 否 | `value: 1` |
| 引用 | `ref` / `ref[]` | 是 | 否 | `of: 'record.exceedAction'` |
| 词表 | `term` / `term[]` | 否（仅渲染） | 否 | 见 3.5 |
| 算子 | `opNode` / `opNodeList` | 递归 | 是 | `allOf.args` |

三条硬约束：

1. **引用只有一种形状**。`Ref = string`，写法 `namespace.path`（沿用 `args.ts:5` 的 `RefNamespace`）。P-4 里 `field` / `by` / `path` / `line` 全部退化为 `ref`；两个引用需要区分时用两个键名（`of` / `by`），而不是两种类型。
2. **args 不出现展示词**。`byLabel` 删除，改由渲染层查 `vocab`（P-5）。
3. **量词不进算子实现**。`countGte` 的 render 只出「≥ N」，量词由引用所指对象的词表给出。

### 3.3 组合算子：四个，只出连接词

```ts
allOf      args: { of: OpNode[] }    // 并列，全部成立
anyOf      args: { of: OpNode[] }    // 择一，任一成立
oneOf      args: { of: OpNode[] }    // 互斥，恰好一个成立
not        args: { of: OpNode }      // 否定，取子算子否定式
```

四条实现规则：

| 规则 | 内容 | 为什么 |
|---|---|---|
| R1 | `judge` 只做聚合：`every` / `some` / `filter(...).length === 1` / `!` | 组合算子不含业务判断，业务全在叶子 |
| R2 | `render` 只出连接词（「且」「或」「只能其一」）与子节点文本，不含业务名词 | 业务名词来自叶子，组合层不知道自己在说什么 |
| R3 | `not` 调用子算子的 `renderNeg`，**不拼「不」** | 「不」在中文里不通用（`lineExists` 的否定是「无声明行」不是「不有声明行」）；缺失 `renderNeg` 报 `NEG_UNSUPPORTED` |
| R4 | 叶子算子不得声明 `context: 'flow'` 的隐式组合（`whenEq.then` 需改为 `opNode` 参数或由 `allOf` 表达） | 一个分支不能有两种表达路径（旧 PRD §6.3 已提出） |

R3 是 P-1 的直接解法：`lineAbsent` 这种互补算子由 `not + lineExists.renderNeg` 替代，而不是再增一个算子。

### 3.4 双通道求值：一次遍历，两个产物

`walk` 的返回从「文本」扩成「文本 + 真值」，`opRender` 签名随之改变（P-2 的解法）：

```ts
interface VisitResult {
  text: string                 // 渲染结果
  verdict?: boolean            // 该节点在给定输入下的真值；无 judge 的叶子为 undefined
}

visit(node: DocNode, input: Input): VisitResult
```

- 叶子：`{ text: spec.render(args), verdict: spec.judge?.(value, args, input) }`
- 组合：先递归子节点，再 `{ text: spec.render(args, kids.map(k => k.text)), verdict: spec.judge(kids.map(k => k.verdict), args) }`

关键点：**组合算子拿的是 `VisitResult[]`，不再是 `string[]`**。这是「可判」与「只是拼接」的分界。

旧引擎（P-7）在同一期改为在 `OPERATORS` 上做适配器：`AGENT_OPS[op](o, ctx)` 变成 `visit({ op, args: o }, input)` 的薄封装，删掉第二份实现。

### 3.5 展示词去哪：词表，不进 args

| 现状 | 位置 | 新位置 |
|---|---|---|
| `byLabel`（`operators.ts:300`） | args | `vocab` 按 `by` 的取值查 |
| `计数`（`operators.ts:297`） | 算子实现 | 引用对象的词表项 `quantifier` |
| `（和…）`（`sections.ts:368`） | 段函数 | `allOf.render` 的连接词 |
| `；出现即违反。`（`sections.ts:412`） | 段函数 | 由 `ruleStatement` 陈述算子按「条件 + 后果」生成 |

### 3.6 遍历按类型递归，不按位置枚举

`checkArgs` 见到 `opNode` / `opNodeList` 即递归（P-6 的解法）：

```ts
case 'opNode':     return checkOpNode(v, path, ctx)
case 'opNodeList': return Array.isArray(v) ? v.flatMap((x, i) => checkOpNode(x, `${path}[${i}]`, ctx)) : [`BAD_ARG:${path}`]
```

`checkOpNode` 做三件事：`op` 必须登记、`args` 按该算子的 schema 递归、多余键报 `UNKNOWN_KEY`。

随之删除 `verify/operators.ts` 的 `COVERED_PATHS` / `SCANNED_RES` / 逐位置 `for` 循环——「哪里能放算子」由 schema 回答，不再由位置清单回答。这条也顺带消除 P-3 的 `fields` 特例（`opNodeList` 覆盖它）。

### 3.7 schema 存放在哪：两处，职责不交叉

| schema | 存放 | 谁消费 | 为什么不合并 |
|---|---|---|---|
| 算子参数 schema | `src/docgen/models/shared/operators.ts` 内联（现状不变） | `checkArgs`、索引导出 | 必须与 `judge` / `render` 同文件同改，分开必漂移 |
| 节点结构 schema | 新增 `data/docgen/schema/doc-node.json` | 编辑器补全、门禁自校验 | 它只描述「节点有两种 + 参数四类」，不含任何具体算子；算子增删不应改它 |

`doc-node.json` 只写形状（`OpNode` / `LayoutNode` / 四类参数），**不写算子清单**；算子清单由 `output/registry/index.json` 提供（`src/docgen/registry/manifest.ts:20-29` 已有 `FAMILIES` 聚合）。

对应类型定义位置：

| 类型 | 文件 |
|---|---|
| `OpNode` / `VisitResult` / `ArgType` | `src/docgen/models/shared/args.ts`（收敛现有 14 类） |
| `OperatorSpec`（`judge` / `render` / `renderNeg` / `args`） | `src/docgen/models/shared/operators.ts` |
| 模型层 `DocNode` 联合 | `src/docgen/models/shared/layouts.ts` |

### 3.8 schema-first：先写 args 与夹具，再写实现

单测的断言对象是**算子树**，不是产物字符串（P-8 的解法）。每个算子登记时附：

```json
{
  "id": "allOf",
  "fixtures": [
    { "input": { "a": [1, 2], "b": "" },        "expect": true  },
    { "input": { "a": [1, 2], "b": "已声明" },   "expect": false }
  ]
}
```

开发顺序固定为：**写 args → 写 `{input, expect}` 夹具 → 跑红 → 写 `judge` / `render` → 跑绿**。夹具进 `OPERATORS` 登记，由单测文件遍历执行，新增算子自动纳入，不需要逐个补测试函数。

## 4 逐问题解法对照

| 问题 | 改哪个文件 | 改成什么 | 验收 |
|---|---|---|---|
| P-1 组合层缺位 | `shared/operators.ts` | 新增 `allOf` / `anyOf` / `oneOf` / `not` 四条，`kind: 'judge'` | §8 V-1 |
| P-2 walker 折叠结构 | `shared/walk.ts` | `opRender` 收 `VisitResult[]`；`visit` 返回 `{text, verdict}` | §8 V-2 |
| P-3 三种算子参数写法 | `shared/args.ts` | 收 `'op'` / `'args'`，加 `'opNode'` / `'opNodeList'`；删 `fields.op` 的重复递归 | §8 V-3 |
| P-4 引用形状不统一 | `shared/operators.ts` | 全算子改用 `ref`；`field`/`by`/`path`/`line` 退化为 `ref` | §8 V-4 |
| P-5 展示词混入 args | `operators.ts` + 词表 | 删 `byLabel`、`计数`；`vocab` 补 `quantifier` | §8 V-5 |
| P-6 递归按位置白名单 | `agents/verify/operators.ts` | 删 `COVERED_PATHS` / `SCANNED_RES`，交 `checkArgs` 递归 | §8 V-6 |
| P-7 两条执行路径 | `agents/render/sections.ts` | `renderObs` 改为 `visit` 适配器 | §8 V-7 |
| P-8 无组合夹具 | `shared/operators.ts` + `test/` | 每算子带 `fixtures`，单测遍历执行 | §8 V-8 |

## 5 Demo

### 5.1 Demo A：`detective-observer` 的「禁止 1」

现产物（`output/agents/detective-observer.md:27`）：

```
- 1｜不得越界后不留声明——越界处置动作 计数 ≥ 1（和交付物正文无声明行）（针对交付物正文）；出现即违反。
```

现在这句的语义来源是：`sections.ts:412` 拼尾巴 + `sections.ts:368` 拼「（和…）」+ `operators.ts:297` 拼量词。三处都是字符串。

目标结构（零连接符，全部节点）：

```json
{
  "layout": "quote",
  "children": [
    { "layout": "sentence", "children": [
      { "op": "ruleStatement", "args": {
          "subject": "record.deliverable",
          "when": { "op": "allOf", "args": { "of": [
            { "op": "countGte",  "args": { "of": "record.exceedAction", "value": 1 } },
            { "op": "not", "args": { "of":
              { "op": "lineExists", "args": { "of": "record.deliverableText" } } } }
          ] } },
          "then": "record.violation",
          "guard": "record.deliverable"
      } }
    ] }
  ]
}
```

两个消费者，同一棵树：

```js
// 判定：越界动作 2 次、正文无声明 → 违反
judge(tree, { exceedAction: [1, 2], deliverableText: { text: '' } })          // → true

// 判定：越界动作 2 次、正文已声明 → 不违反（现写法测不出这条）
judge(tree, { exceedAction: [1, 2], deliverableText: { text: '已登记整改项' } }) // → false

// 渲染：连接词来自 allOf / not，量词来自词表，后果来自 ruleStatement
render(tree)  // → 「不得越界后不留声明——越界处置动作 计数 ≥ 1 且 交付物正文 无声明行（针对交付物正文）；出现即违反。」
```

「无声明行」不是 `not` 拼出来的「不」+「有声明行」，而是 `lineExists.renderNeg` 给出的否定式（3.3 R3）。这是 `lineAbsent` 可以被删掉的前提。

**验收点**：`judge` 的第二个断言（`false`）现在不存在任何等价测试；补上它才叫「组合可判」。

### 5.2 Demo B：本席清单表用布局 + 单元格算子表达

现状是一段黑盒渲染：`sections.ts:397-402` 生成 `headers` / `rows` 后交给表格布局，单元格内容由 `h.renderCriterion(c)` 与 `h.judgeOf(c)` 直接产字符串。

目标：表格本身是布局，单元格内容是算子节点，于是「这一列是判据」「这一列是判定方」可分别被扫描与替换。

```json
{
  "layout": "table",
  "props": { "headers": ["#", "条目", "判据", "判定方"] },
  "children": [
    { "layout": "row", "children": [
        { "layout": "cell", "children": [ { "op": "seatPrefix", "args": { "of": "seat.category" } } ] },
        { "layout": "cell", "children": [ { "op": "observableList", "args": { "of": "record.observable" } } ] },
        { "layout": "cell", "children": [ { "op": "judgeOwner", "args": { "of": "record.verdictBy" } } ] }
    ] }
  ]
}
```

要点：`observableList` 内部是 `opNodeList`，列内多个判据由 `allOf` 或布局 `list` 决定，不再由 `renderCriterion` 一个函数全包。

### 5.3 Demo C：互斥用 `oneOf`，不用两个互补算子

「处置方式只能其一」这类约束，现在是两条互补 observable 的隐含约定；目标是一棵树：

```json
{ "op": "oneOf", "args": { "of": [
  { "op": "eq", "args": { "of": "record.disposal", "value": "rework" } },
  { "op": "eq", "args": { "of": "record.disposal", "value": "waive" } }
] } }
```

夹具（3.8 格式）：

```json
{ "input": { "disposal": "rework" }, "expect": true  }
{ "input": { "disposal": "waive"  }, "expect": true  }
{ "input": { "disposal": "both"   }, "expect": false }
```

第三行就是「互斥」的语义，现写法无法表达，只能写进中文说明。

### 5.4 覆盖矩阵（完整性方法）

问题不是「找几个例子改」，而是「哪些语义永远没进算子」。用矩阵逐格填，格空即缺口：

| 席 \ 段 | frontmatter | 职责 | 一定会 | 禁止 | 冲突裁决 | 本席清单 | 输出格式 | 产出 | 权限 | 越界处置 |
|---|---|---|---|---|---|---|---|---|---|---|
| detective-observer | 布局 | 布局 | 样板句 | **算子** | 布局 | 布局+算子 | 布局+算子 | 布局 | 布局 | 布局+算子 |
| reviewer-qa | 布局 | 布局 | 样板句 | **算子** | 布局 | 布局+算子 | 布局+算子 | 布局 | 布局 | 布局+算子 |
| …（18 行） | | | | | | | | | | |

每格只填三类：**布局**（纯形式）/ **算子**（含语义）/ **缺口**（现为散文或硬编码串）。填满后：

- 「缺口」列合计 = 待补算子清单（本 PRD 交付物的输入）；
- 「样板句」列合计 = 可下沉为共享模板的部分（18 席结构同构，差异只在条目名与槽位）。

矩阵必须由脚本从 18 份 `data/docgen/models/agents/jsons/*/index.json` 生成，不手填——手填会漏，而漏掉的那格正是问题所在。

## 6 与旧 PRD 的关系

| 旧 PRD 结论 | 本 PRD | 说明 |
|---|---|---|
| §0 三层可判（结构 / 语义 / 组合） | 补第三层实现 | 旧件只有前两层落地 |
| §5.1 `children` 仅用于嵌套算子 | 改为 `args.of` | `children` 与布局子节点同名，易混；`args` 内更利于 schema 校验 |
| §6.2 `equivalentTo` + 理由 + 回归 | 由 `renderNeg` 吸收否定对 | 有 `not` 后，互补算子应删而非声明等价 |
| §6.3 建议删 `empty` / `notContains` / `notMatches` / `lineAbsent` 等 | 给出删除的机制前提 | 前提是 §3.3 R3 落地 |
| §9 A-1 至 A-6 | 沿用，不新增验收编号体系 | 本 PRD 的 V-* 是其补充 |

## 7 迁移批次

| 批次 | 内容 | 出口 | 输出变化 |
|---|---|---|---|
| C0 契约落地 | `args.ts` 四类参数 + `opNode` / `opNodeList` + 删 `raw`；`doc-node.json` | 新类型可用，旧类型报 `DEPRECATED_ARG_TYPE` | 零 |
| C1 组合算子 | `allOf` / `anyOf` / `oneOf` / `not` + `renderNeg` + 夹具 | V-1 / V-2 通过 | 零（无数据使用） |
| C2 参数收敛 | 全算子改 `ref`；删 `byLabel` / `量词`；`vocab` 补 `quantifier` | V-3 / V-4 / V-5 通过 | **有**：render 文本可能变，需重签基线 + 变更说明 |
| C3 遍历收敛 | 删 `COVERED_PATHS` / `SCANNED_RES`；`sections.ts` 改 `visit` 适配器 | V-6 / V-7 通过 | 零 |
| C4 数据迁移 | 按 §5.4 矩阵逐段迁移 18 席 | 每段逐字节比对 | 逐段可控 |
| C5 表达覆盖门 | 反向归属脚本 + L1 布局对账 + L2 `text` 算子理由强制 | §8 V-9 / V-10 通过；`UNATTRIBUTED_SENTENCE` 归零 | 零 |

C2 是唯一会改产物的批次，必须单独提交并重签基线（沿用旧 PRD §8 的批处理原则）。C0 / C1 / C3 必须零输出变化，用哈希逐字节验证。

## 8 验收标准

| # | 判据 | 观察方式 |
|---|---|---|
| V-1 | 并列 / 择一 / 互斥 / 否定只能由四个组合算子表达 | 全仓扫描：叶子算子实现里出现 `且` / `和` / `或` / `只能其一` 即红 |
| V-2 | 组合算子能同时产出文本与真值 | Demo A 的两条 `judge` 断言一真一假 |
| V-3 | 不存在第二种「算子作参数」写法 | `args.ts` 中 `'op'` / `'args'` 已删；`fields` 分支已删 |
| V-4 | 任意两算子互换位置，schema 不因形状报错 | 两两组合测试：形状类 `BAD_ARG` = 0；语义类拒绝不计 |
| V-5 | args 内无展示词 | 用 `vocab` 做差集：args 里出现词表项即红 |
| V-6 | 「哪里能放算子」由 schema 回答 | `verify/operators.ts` 内 `COVERED_PATHS` / `SCANNED_RES` 不存在 |
| V-7 | 只有一条算子执行路径 | 全仓只有一个 `visit` 入口；`AGENT_OPS[op](...)` 直接调用 = 0 |
| V-8 | 每算子有 `{input, expect}` 夹具，单测遍历执行 | 夹具执行率 100%；新增算子未带夹具即红 |
| V-9 | L3 覆盖完备：现产物每一句都有归属 | 反向归属报告 `UNATTRIBUTED_SENTENCE` = 0（§2.5.2） |
| V-10 | L1 / L2 可核：版式全有布局、算子全有 `judge` 或登记理由 | 布局对账表无空格；`kind: 'text'` 且理由为空即红 |

## 9 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| C2 改文案，18 席产物全部变化 | 高 | 单独批次 + 重签基线 + 逐席 diff 说明；不接受「顺手一起改」 |
| `ref` 统一后，现有 `field` / `by` 语义丢失 | 中 | 逐算子列映射表，改名不改义；映射表进变更说明 |
| `not` + `renderNeg` 的中文表达不通用 | 中 | 缺失 `renderNeg` 时硬报 `NEG_UNSUPPORTED`，不允许回退拼「不」 |
| 组合算子被当成「万能包装」，业务词重新漏进组合层 | 中 | V-1 扫描 + 组合算子 `args` 只允许 `opNode` / `opNodeList`，无字符串位 |
| `visit` 返回双通道后，无 `judge` 的算子 `verdict` 为 `undefined`，组合层误判 | 中高 | 组合算子遇到 `verdict === undefined` 直接报 `JUDGE_MISSING`，不按 `false` 处理 |
| 矩阵生成脚本本身漏段 | 中 | 段名白名单来自 `sections` 注册表，不写死；段数对不上即红 |

## 10 待决问题

| # | 问题 | 建议 | 状态 |
|---|---|---|---|
| D-1 | 节点结构 schema 是否新建 `data/docgen/schema/doc-node.json` | 建，只写形状不写算子 | 待确认 |
| D-2 | 「算子可放参数位」是否彻底替代 `children`（旧 PRD §5.1 的 `children`） | 替代，统一用 `args.of` | 待确认 |
| D-3 | `whenEq` / `whenEmpty` 这类自带 `then` 的算子如何处置 | 改为 `opNode` 参数，或整体由 `allOf` + 谓词表达；不保留第三种 | 待确认 |
| D-4 | `renderNeg` 是否强制所有叶子算子提供 | 强制；不提供的标 `NEG_UNSUPPORTED` 且禁止被 `not` 包裹 | 待确认 |
| D-5 | C2 与 C4 是否合并为一次重签 | 不合并；先能力后数据，避免一次改动同时改语义与结构 | 待确认 |
| D-6 | 18 席 × 10 段矩阵由谁维护（脚本生成 / 人工） | 脚本生成，进 `npm run check` | 待确认 |
| D-7 | 组合算子的 `judge` 输入从哪来（J1 夹具） | 沿用旧 PRD §5.5，只承诺 J1 | 待确认 |
| D-8 | `oneOf` 的「恰好一个」在空数组时的语义 | `false`（空集不满足「恰好一个」） | 待确认 |
| D-9 | 不可判陈述（`kind: 'text'`）占产物语句的比例上限 | 先测出基线再定上限，不预设数字；每条必须带理由 | 待确认 |
| D-10 | 反向归属门是否进 `npm run check`（会扫全部 23 份产物） | 进；与 `check-doc-nodes` 并列，不合并 | 待确认 |

## 参考

- 旧 PRD（节点引擎与算子正交）：`docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md`
- 参数 schema 语言现状：`src/docgen/models/shared/args.ts`
- 遍历现状：`src/docgen/models/shared/walk.ts`
- 算子注册表现状：`src/docgen/models/shared/operators.ts`
- 索引家族（算子清单导出）：`src/docgen/registry/manifest.ts`
