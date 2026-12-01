# 算子组合能力与参数契约通用性：设计（spec）

> 状态：草稿（待互审）｜日期：2026-12-01
> PRD：`docs/prd/20261201101500-operator-composition-arg-contract/index.md`（下文简称「本 PRD」）
> 上游 PRD：`docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md`（下文简称「旧 PRD」）
> 本 spec 只做设计，不含实现步骤；实现步骤见 plan（`docs/superpowers/plans/2026-12-01-operator-composition-arg-contract.md`）。

## 0 与 PRD 的差异声明（先读）

本 spec 对 PRD 有四处**收窄或补全**，其余按 PRD 不变：

| # | PRD 写法 | 本 spec | 理由 |
|---|---|---|---|
| X-1 | §2.5.2 反向归属「对现产物逐句求归属」 | 归属由**渲染期打标**产出，不靠事后字符串匹配 | 字符串匹配对同义句会误配，且改一个字就失配；打标是确定性的 |
| X-2 | §3.4 `visit(node, input)` 返回 `{ text, verdict }` | 增加 `origin` 字段，返回 `{ text, verdict, origin }` | X-1 的实现前提；不增加则不满足 L3 |
| X-3 | §3.3 组合算子 `args: { of: ... }` | `oneOf` 的空数组、`not` 的子算子缺失 `renderNeg`、嵌套深度上限三条边界在此写死 | PRD 只列了 D-8 一条，另两条会直接导致运行期异常或误判 |
| X-4 | §7 C5 把 L3 门放最后一批 | 拆分：L1 / L2 在 C0 后即可测，L3 在 C3 后即可测（不等 C4 数据迁移） | 若等 C4，缺口发现得太晚；门应尽早红 |

## 1 背景与目标

### 1.1 背景

旧 PRD 第 21 行把可判分三层（结构 / 语义 / 组合），其中「组合」写的是「嵌套算子（anyOf / allOf / not / then）的整体结论 ｜ 确定的函数组合 ｜ 单测」。实际实现只有前两层：

- 结构层有门（`check-doc-nodes` 报 `UNKNOWN_*` / `BAD_ARG` 等，证据：`scripts/common/checks/check-doc-nodes.mjs:79` 的 `KEYS`）。
- 语义层有 `judge`（证据：`src/docgen/models/shared/operators.ts:274` 的 `judge: (v, a) => ...`）。
- 组合层没有对象：并列是 `join('、')`，合取是 `（和…）`，后果是 `；出现即违反。`（证据：本 PRD §1 P-1 的三处行号）。

后果：产物里「出现 **且** 无声明行才违反」这类条件，机器判不了；单测只能断言「输出非空」（证据：`src/docgen/models/agents/test/c5-matrix.test.ts:82`）。

### 1.2 目标

| # | 目标 | 可观察形态 |
|---|---|---|
| G-1 | 算子可嵌套到任意层（受深度上限约束） | `allOf` 内可放 `not`，`not` 内可放 `countGte`，`checkArgs` 递归通过 |
| G-2 | 并列 / 择一 / 互斥 / 否定由四个组合算子表达 | 产物中这四种关系的连接词只由组合算子的 `render` 产出 |
| G-3 | 参数同构：任意两算子互换位置不因形状失败 | 两两组合测试形状类 `BAD_ARG` = 0 |
| G-4 | 同一棵树既有文本又有真值 | `judge(tree, input)` 能对 Demo A 给出一真一假 |
| G-5 | 表达覆盖可测，缺口可见 | `UNATTRIBUTED_SENTENCE` 有数；L1 / L2 可对账 |
| G-6 | 本期产物零**字节**变化（允许 args 形状变化） | 19 份产物哈希不变；`output/registry/index.json` 因新增四算子**必然**变化，单独判 `index:check` 绿 |

### 1.3 目标之外（不做，但要说明为什么不阻碍目标）

- 不做通用表达式引擎（无算术、无变量绑定）：G-1 只需要「算子作参数」，不需要「表达式求值」。
- 不做 J2（真实产物 facts 抽取）：G-4 的输入是 J1 夹具，沿用旧 PRD §5.5。
- 不迁移 18 席数据：G-6 要求产物不变，数据迁移必须等能力齐备后单独立批。

## 2 范围与非目标

### 2.1 范围（改这些文件）

| 文件 | 现状角色 | 本 spec 改动 |
|---|---|---|
| `src/docgen/models/shared/args.ts` | 参数 schema 语言，14 类（`:3-4`） | 收敛为 13 类；删 `raw` / `op` / `args` / `fields`，加 `ref[]` / `opNode` / `opNodeList` |
| `src/docgen/models/shared/walk.ts` | 唯一遍历，出文本 | `VisitResult` 增 `verdict` / `origin`；`opRender` 收 `VisitResult[]` |
| `src/docgen/models/shared/operators.ts` | 算子注册表（`RULE_OPS` + `AGENT_OPS` + 试点） | 新增四个组合算子；叶子补 `renderNeg`；args 改 `ref` |
| `src/docgen/models/agents/render/sections.ts` | 旧引擎，22 条 `AGENT_OPS` 调用（`:348`） | 改为 `visit` 适配器 |
| `src/docgen/models/agents/verify/operators.ts` | 位置白名单校验（`:22-33`、`:68-83`） | 删白名单，交 `checkArgs` 递归 |
| `data/docgen/schema/doc-node.json` | 不存在 | 新增：只写节点形状 |
| `scripts/common/checks/check-expressiveness.mjs` | 不存在 | 新增：L3 反向归属门 |
| `output/registry/attribution.json` | 不存在 | 新增：`--explain` 产出的归属表 |

### 2.2 非目标

1. 不改 Markdown 序列化层（块函数、转义、表格拼行）。
2. 不改任何错误码的既有语义；新码只新增，不复用旧码。
3. 不改 `LAYOUTS` 的 15 条布局的渲染行为（`section` 的 `gap`、`table` 的拼行均不动）。
4. 不新增布局；Demo B 用现有 `table` / `row` / `cell` 表达。
5. 不改产物字节（G-6）。
6. Demo B（表格单元格算子）与 Demo C（`oneOf` 互斥）只作为 C4 的参考形态，不进本期验收；本期只为它们准备能力。
6. 不评价文案好坏（措辞审美不可判，沿用旧 PRD §2 非目标 3）。

## 3 术语（首次出现给中文解释）

| 术语 | 中文解释 |
|---|---|
| 算子节点（OpNode） | 数据里表达一个逻辑的最小形状：`{ op, args? }`。`op` 是算子 id，`args` 是该算子的参数 |
| 叶子算子 | 直接读一个值并出判断的算子（如 `countGte`）；不包含其他算子 |
| 组合算子 | 参数位收算子节点、只做逻辑聚合的算子：`allOf` / `anyOf` / `oneOf` / `not` |
| 参数类型（ArgType） | schema 语言里描述「这个参数位允许放什么」的枚举 |
| 引用（ref） | 指向模型内某个值的字符串，写法 `namespace.path`（如 `record.exceedAction`） |
| 真值（verdict） | 某节点在给定输入下是否成立，`boolean`；无 `judge` 的叶子为 `undefined` |
| 归属（origin） | 产物里某一句是由哪个模型字段或布局产出的，形如 `never[0].predicates[0]` 或 `layout:table` |
| 反向归属 | 由产物反查归属的过程；查不到即 `UNATTRIBUTED_SENTENCE` |
| 夹具（fixture） | 算子自带的 `{ input, expect }` 断言对，用于判真值而非文案 |
| 否定式（renderNeg） | 叶子算子提供的「该判定的中文否定说法」，供 `not` 调用 |
| legacy 参数模式 | 允许旧类型 `op` / `args` / `raw` / `fields`，但报 `DEPRECATED_ARG_TYPE` |
| strict 参数模式 | 旧类型被拒（`BAD_ARG`），只认 13 类 |

## 4 输入与输出

### 4.1 输入

| 输入 | 位置 | 本 spec 是否改 |
|---|---|---|
| 模型 JSON | `data/docgen/models/{rules,agents}/jsons/<id>/index.json` | 否（本期不迁数据） |
| 算子注册表 | `src/docgen/models/shared/operators.ts` 的 `OPERATORS` | 是 |
| 布局注册表 | `src/docgen/models/shared/layouts.ts` 的 `LAYOUTS` | 否 |
| 词表 | `data/docgen/models/agents/jsons/_shared.json` 的 `vocab` 等表 | 是（补 `quantifier`） |
| 节点结构 schema | `data/docgen/schema/doc-node.json` | 新增 |
| 夹具 | `src/docgen/models/shared/operator-cases.ts` 的 `loadCases` 读取的夹具表；条目形状为 `OpCase { value, args, input?, expect }` | 是：补 `judge` 夹具，**不改形状** |

### 4.2 输出

| 输出 | 形态 | 本期是否变化 |
|---|---|---|
| 产物 | `output/agents/*.md`、`output/rules/*.md` | **零字节变化** |
| findings | 错误码行，格式 `<CODE>:<detail>` | 新增四类码 |
| 归属表 | `output/registry/attribution.json`，`{ file: [{ sentence, origin }] }` | 新增（旁路产物） |
| 索引 | `output/registry/index.json` | **必然变化**：`families.operator.entries[]` 逐算子列 `id` / `args` / `kind` / `form` / `context`，新增四算子必改此节 |

### 4.3 算子节点契约

```ts
/** 数据里唯一能表达逻辑的形状（本 PRD §3.1） */
export interface OpNode {
  op: string
  args?: Record<string, unknown>
}
```

三种旧形状的处置（本 PRD §3.1 的废止表）：

| 旧形状 | 现状锚 | 处置 |
|---|---|---|
| `{ op: 'countGte', ofRef: ..., value: ... }`（op 与 args 同层） | `src/docgen/models/agents/render/sections.ts:348` 的 `AGENT_OPS[o.op](o, ctx)` | 保留为输入形态（旧引擎数据），适配器负责转为 `{ op, args }` |
| `ArgType: 'op'`（存 id 字符串） | `src/docgen/models/shared/args.ts:61` | 删；legacy 模式报 `DEPRECATED_ARG_TYPE` |
| `ArgType: 'args'`（无 schema 即放行） | `src/docgen/models/shared/args.ts:62-64` | 删；legacy 模式报 `DEPRECATED_ARG_TYPE` |
| `fields[i].op`（手写递归） | `src/docgen/models/shared/args.ts:65-84` | 删；由 `opNodeList` 覆盖 |

### 4.4 参数类型契约（13 类）

| # | 类型 | 接受 | 判定参与 | 可放算子 |
|---|---|---|---|---|
| 1 | `string` | 字符串 | 是 | 否 |
| 2 | `number` | 有限数字 | 是 | 否 |
| 3 | `boolean` | 布尔 | 是 | 否 |
| 4 | `string[]` | 字符串数组 | 是 | 否 |
| 5 | `number[]` | 数字数组 | 是 | 否 |
| 6 | `enum` | `of` 白名单内 | 是 | 否 |
| 7 | `ref` | `namespace.path` 且指向已登记实体 | 是 | 否 |
| 8 | `ref[]` | 上者数组 | 是 | 否 |
| 9 | `term` | 词表 id | 否（仅渲染） | 否 |
| 10 | `term[]` | 词表 id 数组 | 否（仅渲染） | 否 |
| 11 | `path` | 模型内字段路径白名单 | 是 | 否 |
| 12 | `opNode` | 单个算子节点 | 递归 | **是** |
| 13 | `opNodeList` | 算子节点数组 | 递归 | **是** |

删掉的四类与理由：

| 删 | 理由 | 替代 |
|---|---|---|
| `raw`（`:48` 原文 `case 'raw': return []`） | 「什么都放行」，schema 在组合处失效 | 具体类型 |
| `op`（`:61`） | 只存 id，丢掉参数，无法递归 | `opNode` |
| `args`（`:62-64`） | 无 schema 时整体放行，是逃逸口 | `opNode` / `opNodeList` |
| `fields`（`:65-84`） | 与 `opNodeList` 职责重复，且是第二份递归实现 | `opNodeList` |

### 4.5 组合算子契约

| id | args | judge（只聚合） | render（只出连接词） | renderNeg |
|---|---|---|---|---|
| `allOf` | `{ of: opNodeList }` | `kids.every(Boolean)`；任一 `undefined` → `JUDGE_MISSING` | 子文本以「且」相连 | 不提供 |
| `anyOf` | `{ of: opNodeList }` | `kids.some(Boolean)`；同上 | 子文本以「或」相连 | 不提供 |
| `oneOf` | `{ of: opNodeList }` | `kids.filter(Boolean).length === 1`；空数组 → `false` | 「只能其一：A、B」 | 不提供 |
| `not` | `{ of: opNode }` | `!kid` | 调 `of` 算子的 `renderNeg`；缺失 → `NEG_UNSUPPORTED` | 不提供 |

四条实现规则（本 PRD §3.3 R1–R4），在本 spec 里补上可观察判据：

| 规则 | 可观察判据 |
|---|---|
| R1 组合算子不含业务判断 | 组合算子源码里不出现 `countGte` / `lineExists` 等叶子 id |
| R2 组合算子只出连接词 | 组合算子 `render` 的字符串常量集合 = {「且」,「或」,「只能其一」}（`allOf`/`anyOf`/`oneOf` 各自一条），无其他中文名词 |
| R3 `not` 不拼「不」 | `not` 源码里不存在字面量 `不` |
| R4 叶子不得私带 `then` | `operators.ts` 内 `then` 只允许出现在组合算子的 `args` schema 中（本期为 0 处） |

### 4.6 双通道求值契约

```ts
export interface VisitResult {
  text: string                 // 渲染结果
  verdict?: boolean            // 真值；无 judge 的叶子为 undefined
  origin: string               // 归属：模型字段路径或布局 id
  findings: string[]           // 该节点及其子树产生的错误码；与 text 同一次遍历产出
}

export function visit(node: DocNode, ctx: VisitCtx): VisitResult
```

规则：

1. `visit(node, ctx, path = '$')`：`path` 缺省为 `'$'`。
2. 叶子节点的 `origin` = 传入的 `path`；布局节点 = `layout:<id>`；组合节点 = 自身 `path`，子节点各自保留自己的 `origin`（用于句子级归属）。
3. 路径生成规则（默认遍历路径）：根为 `'$'`；布局子节点为 `${path}.children[${i}]`；算子 `args` 内的子节点为 `${path}.args.<key>[${i}]`。调用方需要字段级定位时透传真实路径覆盖。
4. `verdict` 只在 `kind === 'judge'` 的节点上有值。
5. **算子文本只有一个出口**：`visit` 内直接 `OPERATORS[op].render(...)`。**不存在 `ctx.opRender` 注入**，也不存在第二套算子调用路径。

## 5 状态与转移

### 5.1 参数模式状态机

| 状态 | 旧类型（`op`/`args`/`raw`/`fields`） | 新类型（`opNode`/`opNodeList`/`ref[]`） | 门的行为 |
|---|---|---|---|
| `legacy` | 可用 | 可用 | 用旧类型报 `DEPRECATED_ARG_TYPE`（exit 1，可豁免） |
| `strict` | 拒绝（`BAD_ARG`） | 可用 | 旧类型即红 |

转移条件：C0 后进入 `legacy`；C2 完成后切 `strict`。切换开关放在 `data/docgen/schema/doc-node.json` 的 `paramMode` 字段，不散落在代码里。

### 5.2 执行路径状态

| 状态 | 算子调用入口 | 达成条件 |
|---|---|---|
| `dual`（现状） | `walk` 的 `opRender` + `sections.ts` 的 `AGENT_OPS` | 现在 |
| `single` | 只有 `visit`；`sections.ts` 是薄适配器 | C3 完成 |

### 5.3 迁移批次状态（沿用本 PRD §7，按 X-4 调整门的时点）

| 批次 | 出口状态 | 门 |
|---|---|---|
| C0 | `legacy` + `dual` | 13 类可用；`DEPRECATED_ARG_TYPE` 可观测 |
| C1 | `legacy` + `dual` | 四个组合算子可 judge；夹具全绿 |
| C2 | `strict` + `dual` | 旧类型清零；产物重签基线 |
| C3 | `strict` + `single` | 归属表可产出 |
| C4 | `strict` + `single` | 18 席逐段迁移，逐字节比对 |
| C5 | `strict` + `single` | 三道覆盖门归零 |

## 6 失败面与边界

### 6.1 错误码表

| 码 | 含义 | 出口 | 新增/沿用 |
|---|---|---|---|
| `DEPRECATED_ARG_TYPE` | 使用了已废止的参数类型 | exit 1（可豁免） | 新增 |
| `BAD_OP_NODE` | `opNode` / `opNodeList` 位放的不是合法算子节点（无 `op`、`op` 非字符串、含多余键） | exit 1 | 新增 |
| `NEG_UNSUPPORTED` | `not` 的子算子没有 `renderNeg` | exit 1 | 新增 |
| `JUDGE_MISSING` | 组合算子收到 `verdict === undefined` 的子节点 | exit 1 | 新增 |
| `DEPTH_EXCEEDED` | 算子节点嵌套深度 > 32 | exit 1 | 新增 |
| `UNATTRIBUTED_SENTENCE` | 产物某句无归属 | exit 1 | 新增 |
| `UNKNOWN_OPERATOR` | 算子未登记 | exit 1 | 沿用 |
| `BAD_ARG` | 参数类型不符 / 引用不存在 | exit 1 | 沿用 |
| `UNKNOWN_KEY` | 参数里出现 schema 未声明的键 | exit 1 | 沿用 |
| `PROSE_VALUE` | 字面量整句漏进节点 | exit 1 | 沿用 |
| `UNMAPPED_STRUCTURE` | 产物出现布局映射表外的结构特征 | exit 1 | 新增 |
| `OPERATOR_UNJUDGED` | 算子既非 `kind: 'judge'` 也无 `textReason` | exit 1 | 新增 |
| `ATTRIBUTION_MISSING` | 归属表文件不存在（不得按「无句子可比」判绿） | exit 1 | 新增 |
| `STALE_ATTRIBUTION` | 归属表里有、产物里已没有该句（归属表过期） | exit 1 | 新增 |
| `OP_DUPLICATE` | 算子语义/形态/场景三维等价 | exit 1 | 沿用 |

**登记要求（Q-02）**：上表**全部新增码**必须先登记进 `src/docgen/builders/cli/exitCodes.ts` 的 exit 1 组（不写死数量，避免后续加码时数字漂移）。未登记时 `exitCodeFor` 抛「未知错误码」（`exitCodes.ts:42`），`src/docgen/builders/cli.ts:552-555` 兜底成 exit 2，与本表「exit 1」冲突。因此「登记新增码」是本 spec 的第 0 号前置，先于任何一条判据。实测：`exitCodes.ts:21-32` 现有码中不含上表任一新增码。

### 6.2 边界（必须逐条有测试）

| # | 边界 | 期望 |
|---|---|---|
| B-1 | `oneOf` 的 `of` 为空数组 | `judge` 返回 `false`；`render` 返回空串；不报错 |
| B-2 | `allOf` / `anyOf` 的 `of` 为空数组 | `allOf` → `true`；`anyOf` → `false`（集合论恒等，写死并测） |
| B-3 | `not` 的子算子无 `renderNeg` | `NEG_UNSUPPORTED`，不渲染半句话 |
| B-4 | 组合算子的子节点 `verdict` 为 `undefined` | `JUDGE_MISSING`，**不按 `false` 处理** |
| B-5 | 嵌套深度 33 层 | `DEPTH_EXCEEDED`；32 层通过。口径：根算子 = 第 1 层，沿 `args.of` 每层 +1，布局节点不计层 |
| B-6 | `opNode` 位放 `{ op: 'ghost' }` | `UNKNOWN_OPERATOR` |
| B-7 | `opNode` 位放 `{ foo: 1 }` | `BAD_OP_NODE` |
| B-8 | `opNode` 位放 `{ op: 'countGte', args: { ofRef: 'x', value: 1, extra: 2 } }` | `UNKNOWN_KEY` |
| B-9 | 同一 `opNode` 内 `op` 与 `args` 之外的键 | `BAD_OP_NODE` |
| B-10 | `ref` 指向不存在的实体 | `BAD_ARG` |
| B-11 | `renderNeg()` 返回值 `trim() === ''`（含空串与纯空白） | 视为缺失，`NEG_UNSUPPORTED` |

### 6.3 与既有码的边界（防同义两码）

| 新码 | 易混旧码 | 分工 |
|---|---|---|
| `BAD_OP_NODE` | `BAD_ARG` | `BAD_OP_NODE` 只管「形状不是算子节点」；参数值类型错仍 `BAD_ARG` |
| `JUDGE_MISSING` | `UNKNOWN_OPERATOR` | 前者是「算子存在但不可判」，后者是「算子不存在」 |
| `UNATTRIBUTED_SENTENCE` | `PROSE_VALUE` | 前者查产物归属，后者查模型值形态；两者不互相替代 |
| `BAD_OP_NODE` | `UNKNOWN_KEY` | 算子节点**顶层**多余键归 `BAD_OP_NODE`；`args` **内部**按 schema 判出的多余键归 `UNKNOWN_KEY` |

## 7 完备性测量（L1 / L2 / L3）

### 7.1 L1 构句完备：布局对账

方法：扫 `output/**/*.md`，对每个 Markdown 结构特征（`#` 标题、`- ` 列表、`|` 表格、`>` 引用、`**` 加粗、frontmatter `---`），映射到布局 id；映射表里出现未登记布局即红。

| 产物特征 | 布局 id | 现状 |
|---|---|---|
| `#` 标题 | `title` | 已有 |
| `- ` 列表 | `bullets` / `steps` | 已有 |
| `- 1｜…` 编号项 | `list`（带 `numbered`） | 已有 |
| `|` 表格 | `table` / `row` / `cell` | 已有 |
| `> ` 引用 | `quote` | 已有 |
| frontmatter | `frontmatter` | 已有 |
| 段落 | `para` | 已有 |

判据：映射表无空格。若产物出现表外特征（如加粗整行），报 `UNMAPPED_STRUCTURE:<file>:<col>`。

### 7.2 L2 语义完备：算子可判或已登记不可判

判据：`OPERATORS` 每条满足二者之一——

- `kind === 'judge'` 且 `judge` 是函数；
- `kind === 'text'` 且 `textReason` 是非空字符串（字段**已存在**，见 `operators.ts:63`，现有值为 `'formatting-only'`）。

红点：`OPERATOR_UNJUDGED:<id>`（既非 judge 也无理由）。

码名口径（Q-07）：现状该失败面报 `BAD_ARG`（`textReason` 的校验走既有参数校验分支）。本 spec 要求覆盖门以 `OPERATOR_UNJUDGED` 计数。二者择一在 C0 定：①门把 `BAD_ARG:*textReason*` 映射进 `OPERATOR_UNJUDGED`；②统一改名。**未定之前该门不得按「= 0」判绿**，否则是假绿。

### 7.3 L3 覆盖完备：反向归属

**产出归属表（渲染期打标）**：

```
npm run agents:generate -- --explain
```

该 `--explain` 开关现不存在（`package.json:29` 只有 `agents:generate` 无该参数），属 C3 的实现项；若最终决定不加 CLI 开关，则改为独立脚本 `node scripts/common/tools/attribution.mjs`，产物路径不变。无论哪种，**不得改动 `output/**/*.md`**。

产出 `output/registry/attribution.json`：

```json
{
  "agents/detective-observer.md": [
    { "sentence": "每轮答辩结束后由议长调度做行为核实", "origin": "seat.description" },
    { "sentence": "越界处置动作 计数 ≥ 1 且 交付物正文 无声明行", "origin": "never[0].predicates[0]" }
  ]
}
```

**两种模式**（避免「有缺口」与「门全过」互斥）：

| 模式 | 触发 | 退出码 | 用途 |
|---|---|---|---|
| `--report`（默认） | C3 起接入 `npm run check` | 恒 0（`ATTRIBUTION_MISSING` 与「扫描 0 个」除外） | 只打计数，红点即缺口清单 |
| `--check` | C4 出口切换 | 有红即 1 | 清零后作为阻断门 |

**门的判法**（`check-expressiveness.mjs`）：

0. 归属表不存在 → `ATTRIBUTION_MISSING`（exit 1），不按「无句子可比」判绿。
1. 读归属表与产物 md。
2. 产物按「句末标点」切句：只切 `。` 与 `；`；跳过围栏代码块与表格分隔行。
3. 每句在归属表里查同 `file` 下的完全匹配。
4. 查不到 → `UNATTRIBUTED_SENTENCE:<file>:<line>:<sentence>`。
5. 归属表里出现、产物里没有 → `STALE_ATTRIBUTION`（防止归属表过期后假装全绿）。

**关键约束**：门只认归属表，不做事后模糊匹配。这是 X-1 的理由——字符串匹配无法区分「同一句话由两处产出」，也无法在改一个标点后仍然正确。

### 7.4 三层与门的关系

| 层 | 门 | 首次可测时点 | 清零时点 |
|---|---|---|---|
| L1 | `UNMAPPED_STRUCTURE` | C0（布局未变，先对账） | C0 |
| L2 | `OPERATOR_UNJUDGED` | C0（算子表未变，先扫） | C1 |
| L3 | `UNATTRIBUTED_SENTENCE` / `STALE_ATTRIBUTION` | C3（`visit` 单路径后才有 origin） | C4 |

## 8 可观察的验收判据

> 每条判据的「观察方式」必须是可执行命令或可读文件，不写主观描述。

### 8.1 全局判据（承接本 PRD V-1 至 V-10）

| # | 判据 | 观察方式 |
|---|---|---|
| S-01 | 四个组合算子登记且 `judge` 可执行 | `node --test src/docgen/models/shared/test/compose.test.ts` 全过 |
| S-02 | 组合算子只出连接词 | 取四个算子实现里的中文**词**，断言不含任何业务名词（用 `vocab` 中文值做黑名单），不按标点比对；`not` 内无字面 `不` |
| S-03 | 组合算子能从 `allOf` 判出「真」与「假」 | Demo A 两条断言：`expect true` / `expect false` 各一 |
| S-04 | 参数类型收敛为 13 类 | `args.ts` 的 `ArgType` 联合类型逐项与 §4.4 表一致；`raw` / `op` / `args` / `fields` 不存在 |
| S-05 | `opNode` 位非算子对象被拒 | 注入 `{ foo: 1 }` → `BAD_OP_NODE` exit 1 |
| S-06 | 任意两算子互换位置形状不失败 | 两两组合测试：`BAD_OP_NODE` 与形状类 `BAD_ARG` 合计 = 0 |
| S-07 | args 内无展示词 | 采 `operators.ts` 中 args 默认值与 `render` 的**中文字面量**，与 `vocab` 的中文值做**整值相等**比对，交集 = 0。`byLabel`（键名）与 `计数`（render 常量）不在该口径内，由 S-21 独立检索 |
| S-08 | 无位置白名单 | `verify/operators.ts` 内 `COVERED_PATHS` 与 `SCANNED_RES` 标识符不存在 |
| S-09 | 只有一条执行路径 | 全仓 `AGENT_OPS[` 直接调用 = 0（适配器内部除外） |
| S-10 | 每个算子有夹具 | 夹具执行率 100%；`kind: 'judge'` 且无夹具 → 红 |
| S-11 | L1 无未映射结构 | `UNMAPPED_STRUCTURE` = 0 |
| S-12 | L2 无未判且无理由的算子 | `OPERATOR_UNJUDGED` = 0 |
| S-13 | L3 无无归属句 | `UNATTRIBUTED_SENTENCE` = 0 |
| S-14 | 归属表不过期 | `STALE_ATTRIBUTION` = 0 |
| S-15 | 本期产物零**字节**变化 | 19 份产物（18 份 `output/agents/*.md` + 1 份 `output/rules/*.md`）SHA256 与基线一致；**不含** `output/registry/index.json` |
| S-20 | 索引与算子同步 | `npm run index:check` exit 0；四个组合算子出现在 `output/registry/index.json` 的 `families.operator.entries[]` |
| S-21 | 展示词迁移完成 | `operators.ts` 内 `byLabel` 与字面量 `计数` 各 0 命中；`vocab` 含 `quantifier` 子表 |

### 8.2 边界判据（承接 §6.2）

| # | 判据 | 观察方式 |
|---|---|---|
| S-16 | 空数组语义 | `oneOf([]) → false`；`allOf([]) → true`；`anyOf([]) → false` |
| S-17 | 不可判子节点不被当 `false` | `allOf(lineExists 无 verdict)` → `JUDGE_MISSING` |
| S-18 | 深度上限 | 33 层 → `DEPTH_EXCEEDED`；32 层通过 |
| S-19 | 否定式缺失硬失败 | `not(无 renderNeg 的算子)` → `NEG_UNSUPPORTED` |

### 8.3 不接受项

1. 以「产物看起来对」代替 `judge` 断言。
2. 以「归属表手工维护」代替渲染期打标。
3. 以「豁免」让 L3 归零（L3 不允许豁免，因为它是覆盖率本身）。
4. 在 C2 之外改产物字节。

## 9 测试与门落点

| 类型 | 落点 | 内容 |
|---|---|---|
| 单测 | `src/docgen/models/shared/test/compose.test.ts` | 四算子真值、空数组、深度、`JUDGE_MISSING`、`NEG_UNSUPPORTED` |
| 单测 | `src/docgen/models/shared/test/args.test.ts` | 13 类逐个正反例；`opNode` / `opNodeList` 递归；`DEPRECATED_ARG_TYPE` |
| 单测 | `src/docgen/models/shared/test/fixtures.test.ts` | 遍历 `operator-cases.ts` 的 `loadCases` 夹具（`OpCase { value, args, input?, expect }`），执行率 100% |
| 门 | `scripts/common/checks/check-expressiveness.mjs` | L1 / L2 / L3 三组；接入 `scripts/check-all.mjs` |
| 门 | 现有 `check-doc-nodes` | 新增 `BAD_OP_NODE` / `DEPTH_EXCEEDED` 两个计数键 |
| 命令 | `npm run agents:generate -- --explain`（或 `node scripts/common/tools/attribution.mjs`） | 产出归属表；不改产物 |

负例注入（每类一条，先红后绿）：

| 类 | 注入 | 期望 |
|---|---|---|
| 非算子对象 | `allOf.args.of[0] = { foo: 1 }` | `BAD_OP_NODE` |
| 未知算子 | `of[0] = { op: 'ghost' }` | `UNKNOWN_OPERATOR` |
| 深度 | 生成 33 层 `allOf` | `DEPTH_EXCEEDED` |
| 无否定式 | `not(countGte)` | `NEG_UNSUPPORTED` |
| 不可判 | `allOf` 内含 `kind: 'text'` 算子 | `JUDGE_MISSING` |
| 旧类型 | `args: { x: { type: 'raw' } }` | `DEPRECATED_ARG_TYPE` |
| 无归属 | 产物加一行手写句 | `UNATTRIBUTED_SENTENCE` |
| 归属过期 | 归属表删一条，产物保留 | `STALE_ATTRIBUTION` |

## 10 依据锚

| # | 结论 | 依据 |
|---|---|---|
| A-01 | 组合层承诺存在但未落地 | `docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md:21`（「组合 ｜ 嵌套算子（anyOf / allOf / not / then）的整体结论 ｜ 确定的函数组合 ｜ 单测」） |
| A-02 | 节点模型曾预留 `children` 装配子算子 | 同上 `:173`（`// children 仅用于嵌套算子（anyOf/allOf/not）`） |
| A-03 | 并列由 `join` 表达 | `src/docgen/models/agents/render/sections.ts:352`（`const obs = c.observable.map(renderObs).join('、')`） |
| A-04 | 合取由 `（和…）` 表达 | 同文件 `:368`（`const guard = p.guard ? \`（和${renderObs(p.guard)}）\` : ''`） |
| A-05 | 后果由固定尾巴表达 | 同文件 `:412`（`…（针对${M.vocab.object[target.object]}）；出现即违反。`） |
| A-06 | 作者自认缺 `not` 组合层 | `src/docgen/models/shared/operators.ts:282`（`reason: '否定语义靠 not 组合层，agent 暂无'`） |
| A-07 | 遍历只把子节点文本交给算子 | `src/docgen/models/shared/walk.ts:10`（`opRender?: Record<string, (args, children: string[]) => string>`） |
| A-08 | 子节点在渲染即折叠为字符串 | 同文件 `:84`（`ctx.opRender?.[op]?.(..., rendered)`） |
| A-09 | 三种算子参数写法 | `src/docgen/models/shared/args.ts:61`、`:62-64`、`:65-84` |
| A-10 | `raw` 全放行 | 同文件 `:48`（`case 'raw': return []`） |
| A-11 | 引用形状各写各的 | `src/docgen/models/shared/operators.ts:287`、`:295`、`:300`、`:305` |
| A-12 | 展示词在 args | 同文件 `:300` 的 `byLabel`；`:297` 的 `计数 ≥` |
| A-13 | 算子内按取值特判 | 同文件 `:279`（`o.ofRef === 'allPass' ? '该行必须存在' : ...`） |
| A-14 | 递归只认 `then` | `src/docgen/models/agents/verify/operators.ts:50` |
| A-15 | 位置白名单 | 同文件 `:22-33`、`:68-83` |
| A-16 | 两条执行路径 | `src/docgen/models/agents/render/sections.ts:348` |
| A-17 | 现有测试只测非空 | `src/docgen/models/agents/test/c5-matrix.test.ts:82` |
| A-18 | 覆盖矩阵缺口三处 | 本 PRD §2.5.3 的 N-1 / N-2 / N-3（对应 `sections.ts:412`、`:422`、`:424`） |
| A-19 | 参数类型现为 14 类 | `src/docgen/models/shared/args.ts:3-4` |
| A-20 | 产物基线 19 份 | `npm run check` 输出 `baseline 19/19`（2026-12-01 实测） |

## 11 依赖与风险

### 11.1 依赖

| 依赖 | 状态 | 若缺失的后果 |
|---|---|---|
| 旧 PRD 的 `schemaVersion: 2` 分流 | 已落地（`descriptionOf` 唯一分流点） | 无影响，本期不碰分流 |
| `LAYOUTS` 的 15 条 | 已落地 | Demo B 需 `table` / `row` / `cell`，已存在 |
| `CHECK` 组 `check-all.mjs` 的接入位 | 已落地 | 新门无法进总门 |
| `19 份产物基线` | 已落地（`baseline 19/19`） | G-6 无法验证 |

### 11.2 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| `--explain` 的归属表在旧段函数下覆盖不全，L3 一开始大面积红 | 中 | 分批：C3 后先只对已迁移段要求归属，未迁移段登记豁免（豁免到期 = C4 完成） |
| `ref` 统一改动触及全部算子 args，C2 改产物 | 高 | C2 单独提交 + 重签基线 + 逐席 diff 说明 |
| `renderNeg` 需要为每个叶子写否定式，工作量大 | 中 | 先只给 `lineExists` / `fieldEmpty` / `eq` 等实际被 `not` 包裹的算子；其余缺失即 `NEG_UNSUPPORTED`，不阻塞 |
| 组合算子成为新逃逸口（业务词漏进组合层） | 中 | S-02 扫描 + 组合算子 args 只允许 `opNode` / `opNodeList` |
| 归属表与产物不同步 | 中高 | `STALE_ATTRIBUTION` 双向比对 |
| Demo A 的 render 结果与现卡逐字不同 | 高 | Demo A 只作为单测夹具，**不改产物**；逐字一致到 C4 才要求 |

## 12 显式假设

> 以下均为**未获用户确认**的推断，按本 PRD §10 的建议值写死以便推进；用户否决则改本表并回改受影响章节。

| # | 假设 | 对应 PRD 待决 | 若否决的影响 |
|---|---|---|---|
| H-1 | 新建 `data/docgen/schema/doc-node.json`，只写形状不写算子清单 | D-1 | §2.1 范围减少一项；编辑器补全能力缺失，不影响门 |
| H-2 | `args.of` 彻底替代旧 PRD 的 `children` 装配算子 | D-2 | §4.5 结构改写；`children` 与布局子节点同名风险重新出现 |
| H-3 | `whenEq` / `whenEmpty` 的 `then` 改为 `opNode` 参数，不新增第三种嵌套写法 | D-3 | 需在 §4.4 增加第四种参数类型 |
| H-4 | `renderNeg` 不强制全量，缺失时被 `not` 包裹即 `NEG_UNSUPPORTED` | D-4 | C1 工作量增加；但可分批提供 |
| H-5 | C2 与 C4 不合并 | D-5 | 若合并，产物变更与结构变更同批，回滚粒度变粗 |
| H-6 | 覆盖矩阵由脚本生成 | D-6 | 人工维护会漏，L1 / L3 不可信 |
| H-7 | `judge` 输入只承诺 J1 夹具 | D-7 | J2 需要 facts 抽取器，属另一子系统 |
| H-8 | `oneOf([]) = false`，`allOf([]) = true`，`anyOf([]) = false` | D-8 | 集合论恒等；若用户要「空即错」，三处一起改 |
| H-9 | `kind: 'text'` 的占比上限不预设数字，先测基线 | D-9 | 不影响本期门；C5 后定 |
| H-10 | L3 门进 `npm run check` | D-10 | 若只手工跑，覆盖率不会持续可信 |
| H-11 | 嵌套深度上限 = 32 | 本 spec 新增（X-3） | 现行数据最大深度约 3，32 足够；若业务需要更深再加 |
| H-12 | 参数模式开关放 `doc-node.json` 的 `paramMode` 字段 | 本 spec 新增 | 若放代码常量，切换需发版；不影响判据 |
| H-13 | L3 的切句只按 `。` 与 `；`，不切 `，` | 本 spec 新增（X-1） | 切太细会让半句无法归属；切太粗会掩盖缺口 |
| H-14 | 夹具唯一载体是 `operator-cases.ts` 的 `loadCases`，形状 `OpCase { value, args, input?, expect }`；**不新增**算子的 `fixtures` 字段 | 新增（回应 Q-06） | 若改为算子内联 `fixtures`，S-08 / S-10 的分母与读取方式都要改 |
| H-15 | L2 覆盖门的码统一为 `OPERATOR_UNJUDGED`，现状 `BAD_ARG` 在 C0 映射或改名 | 新增（回应 Q-07） | 若不改，L2 计数恒 0，TC-23 会假绿 |

## 13 待互审问题（本 spec 已知的薄弱处）

以下由 SDET 在 testcase 中质询，主 agent 在互审轮修复：

| # | 薄弱处 | 可能的意见 |
|---|---|---|
| Q-1 | L3 归属表由渲染期打标，但旧段函数（`sections.ts`）大量直接拼串，C3 前根本产不出 origin | 门在 C3 前不可用，是否算「已实现」 |
| Q-2 | S-06「任意两算子互换位置」的算子全集是否含 `kind: 'text'` 算子（它们没有 `judge`，放进组合必 `JUDGE_MISSING`） | 形状测试与语义测试的边界 |
| Q-3 | S-15 的「19 份产物」是否会因 C1 新增算子而改变 `index.json`（索引条目增，但产物不变） | 基线口径是否包含索引 |
| Q-4 | H-3 的 `then` 改法会改变 `whenEq` / `whenEmpty` 的 args 形状，是否属于「零输出变化」范围 | 参数形状变、产物不变是否算零变化 |
| Q-5 | C2 会改产物，但「重签基线」是动作不是判据：谁签、签完看什么，本 spec 没写 | 「重签」缺可观察形态，可能变成口头动作 |
| Q-6 | `--explain` 若最终改为独立脚本（`attribution.mjs`），S-13 / S-14 的观察命令要跟着改，否则用例步骤不可执行 | 命令与判据的绑定点只应有一处 |
