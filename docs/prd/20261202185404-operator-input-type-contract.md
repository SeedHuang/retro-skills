# 算子入参类型契约 PRD

> 状态：待评审｜日期：2026-12-02｜范围：`src/docgen/models/shared/operators.ts`、`src/docgen/models/rules/types/schema.ts`、`src/docgen/models/shared/walk.ts`、`data/docgen/models/rules/jsons/`、`data/docgen/models/agents/jsons/`、`data/docgen/registry/waivers.json`、`scripts/common/checks/`、`scripts/common/tools/`。
> 出口：§7.2 五项决议获用户签字、§7.3 待核事项有结论、§6 的验收命令全绿，之后转「已定稿」；未签字前不得据此改生产代码。
> 本文是讨论记录 + 需求定义，不是设计定稿；技术设计另出 spec。

## 0 一句话

算子从来没有声明「我这一份入参是什么基类」；`v` 在签名上是 `unknown`，值从哪来、是什么类型全靠调用方与运行时强制转换兜。门 1 用「有没有 `entry` 字段」去补这个缺口，补错了层次，于是只能靠 16 条豁免把它压绿。

## 1 问题起点

讨论从 `data/docgen/registry/waivers.json` 的 18 条豁免开始：为什么这些算子需要豁免？

第一层答案是「设计认可的形态」：

- `PRIMITIVE_ENTRY` 16 条：`eq` / `nonEmpty` / `containsAny` / `notContains` / `startsWithAny` / `matches` / `gt` / `gte` / `lt` / `lte` / `countEq` / `includesAll` / `includesAny` / `notForbiddenCommand` / `workKind` / `reviewKind`。它们 `args` 里没有字段引用，被测值由判定入口传入。
- `PRIMITIVE_SHAPE` 2 条：`range`（区间）、`order`（时序）两类尚无算子，门 3 对空类按「判据失能」报红。

第二层答案是本 PRD 要解决的问题：**「值由判定入口传入」不等于「没有契约」**。豁免之所以站不住，是因为它替一个缺失的类型契约打了补丁。

## 2 现状证据

### 2.1 取值位置被指定了，类型没有被指定

- `evalCond(c, input: Record<string, unknown>)`（`src/docgen/models/rules/types/schema.ts:197`）
- `return spec.fn(input[c.field as string], c, input)`（同文件 `:212`）
- `CondNode` 里 `field?: string`（同文件 `:43`）——只有名字，没有类型
- agent 侧 `resolveValue(args, input): unknown`（`src/docgen/models/shared/walk.ts:73-79`）
- 算子签名 `RuleJudge = (v: unknown, a: OpArg, input?)`（`src/docgen/models/shared/operators.ts:51`）

结论：系统固定了「读哪个名字」，没固定「那个值是什么类型」。类型全部由算子内部临时强转兜底（`num()` 在非数值上返回 `NaN`、`String(v ?? '')`）。

### 2.2 基类词表已存在，但从未被执行

`OpDomain = 'scalar' | 'array' | 'record' | 'command'`（`operators.ts:16`），36 条定义的 `domain` 都填了。但全仓 `domain` 只用于分桶与查重：

- `const key = \`${o.domain}|${o.context}\``（`scripts/common/tools/system-selfcheck.mjs:53`）
- `const key = \`${r.primitive}|${r.domain}|${r.context}\``（`scripts/common/tools/operator-audit.mjs:78`）

没有任何一处拿 `domain` 比对实际值。**有基类声明，无基类校验。**

### 2.3 `unknown` 是默认口径，不是例外

| 现象 | 取数 |
|---|---|
| `Record<string, unknown>` | 139 处 / 39 文件（`src/docgen`） |
| `as unknown as` | 16 处 / 10 文件（`src/docgen`） |
| `unknown` 出现在 `models/`（判定与渲染层） | 136 处 / 20 文件 |
| `unknown` 出现在 `infra/` | 59 处 / 11 文件 |
| rule 模型里的 `"field":` 引用 | 29 处 / 5 文件（`data/docgen/models/rules/jsons`，glob `index.json`） |
| agent 模型里的 `"of":` 引用 | 649 处 / 37 文件（含 `_baseline.json` 快照） |

取数命令（复跑口径，均在仓库根执行）：

| 数字 | 命令 |
|---|---|
| `Record<string, unknown>` 139/39 | Grep `Record<string, unknown>`，范围 `src/docgen` |
| `as unknown as` 16/10 | Grep `as unknown as`，范围 `src/docgen` |
| `models/` 136/20、`infra/` 59/11 | Grep `\bunknown\b`，范围分别为 `src/docgen/models`、`src/docgen/infra` |
| rule `"field":` 29/5 | Grep `"field":`，范围 `data/docgen/models/rules/jsons`，glob `index.json` |
| agent `"of":` 649/37 | Grep `"of":`，范围 `data/docgen/models/agents/jsons`，glob `*.json` |
| 算子定义 36（14 rule + 22 agent） | Grep `(agentOp\|ruleOp)\('`，范围 `src/docgen/models/shared/operators.ts` |

典型反例：算子注册表自己就在绕过类型系统——
`Object.assign(render, { id, family: 'agent', render, ...meta }) as unknown as AgentOpSpec`（`operators.ts:294`）。

### 2.4 规范与检测的真实缺口

- 规范侧的值检查只认**形态**：`PROSE_VALUE` 判「值里有整句」（`scripts/common/checks/check-model-values.mjs:1-3`）；`model-contract.md` 的「值形态」小节只讲句末标点与短名词，从未涉及类型。
- 最强的那道门没有接入主干：`check-operator-system` 与 `sentence-audit --check` 明确「暂不接入」（`scripts/check-all.mjs:776-778`），理由是门 3 / 门 11 长期红。
- 接进来的工具只报数不改退出码：`operator-audit.mjs:152` 打印 `verdicts ok=… red=…` 后 `return 0`；`system-selfcheck.mjs:157` 打印表格行后 `return 0`（只有「判据失能」抛异常才返回 1）。`check-all` 用 `/^operators \d+\/\d+$/`、`/^shape /` 这类行首格式匹配，天然看不到 red 计数。
- 豁免与被豁免项脱钩：`check-waivers` 已接入（`check-all.mjs:767`），但它只校验登记表六字段；被它豁免的 finding 来自未接入的门，于是登记表永远绿、问题永远不出现。

**根因归纳（四条）**：

1. 判据对象选错：只到「形态」，没到「类型」。
2. 约束加错层：要求每个算子自带 `entry`，而不是要求入参边界有固定基类。
3. 检查不阻断：会红的门没接主干，接入的工具 `return 0`。
4. 机制空转：豁免没有对应的、可执行的 finding 来源。

## 3 目标与非目标

### 3.1 目标

1. 每个算子的入参有一个**声明的基类**，且这个基类**参与运行时校验**。基类分两套，各管一件事：
   - `domain`（`scalar` / `array` / `record` / `command`）：分类与分桶，门 3 用；
   - `accepts`（`ValueBase = string | number | boolean | string[] | number[] | Record<string, ValueBase>`）：实际校验用，**必须细到标量内部**。理由：`gte('5')` 经 `Number()` 能过、`gte('abc')` 静默 `false`，只声明 `scalar` 两者都拦不住。不细到 `int/float`——当前无算子需要。
2. 每次取值都能解析到三元组「来源声明 + 字段 + 类型」；解析不到即红。
3. 全仓 `unknown` 与 `as unknown as` 归零；类型信息只在一处入口产生，之后一路具体类型。
4. 规范与检测同源同步：规范给指导思想与正反判例，检测给最低底线，两边词表同源。
5. 豁免只保留真实缺口（`range` / `order`），且每个豁免都能对上一条**会被执行**的 finding。

### 3.2 非目标

- 不改渲染产物的任何字节（改造必须做到 `output/` 与 `_baseline.json` 零 diff）。
- 不引入外部 schema 库；schema 以仓库内 JSON 数据为准。
- 不把业务语义塞进解码器（见 §4.3）。
- 本轮不动 `waivers.json` 的六字段结构与 `applyWaivers` 的匹配规则（除新增 `WAIVER_ORPHAN` 判据）。

## 4 方案总览

### 4.1 双轨：规范给判断力，检测守底线

| 侧 | 载体 | 给什么 |
|---|---|---|
| 规范 | `skills/modeling-conventions/references/model-contract.md` 新增「值域契约」小节 + 一正一反判例；`SKILL.md` 的「语义必须落字段」补半句「字段必须有类型来源」 | 为什么、什么算好、什么算坏 |
| 规范 | `skills/rule-modeling`、`skills/agent-modeling` | 建模前置一步：先声明输入形态，再写判定调用 |
| 检测 | `scripts/common/checks/check-input-contract.mjs`（新） | 枚举三类取值点（rule `field`、agent `of`、testcase `input`），逐条解析到声明；扫 0 或 `scanned ≠ total` 即红 |
| 检测 | `scripts/common/checks/check-type-boundary.mjs`（新） | `unknown` / `as unknown as` 零容忍；解码入口唯一 |
| 检测 | `scripts/common/tools/operator-audit.mjs` | `domain` 从「分桶字段」升级为「值域输出」；**删 `entry` 判据**，改为「解析目标存在且类型声明可得」 |
| 检测 | `scripts/check-all.mjs` | 新检查按 `runCheck(...)` 注册，且**退出码由判据决定** |
| 检测 | `scripts/common/checks/check-waivers.mjs` | 新增 `WAIVER_ORPHAN:<id>`；**注册位置从 `:767` 挪到该段最后**，等全量 finding 汇总完再比对 |

三条绑定纪律：

1. **判据单一来源**：`Value` / `accepts` 词表只在 `operators.ts` 定义一次，规范只引用不复制。
2. **每条 finding 有规范锚，每条规范有 finding code**；写不出 finding code 的要求视为软要求，删掉。
3. **同一次提交**：规范、检测、夹具、豁免收敛一起过 `npm run check`。

### 4.2 解码器：一个引擎 + schema 数据

- `Json` 类型：`null | boolean | number | string | Json[] | { [k: string]: Json }`
- 唯一入口：`const x: Json = JSON.parse(text)`（无 `as`、无 `unknown`），随后 `decodeModel(x): AgentModel`
- 引擎组合子固定一组：`object / array / oneOf / literal / enum / ref / record`
- 复用现有资产：`data/docgen/schema/doc-node.json`、`ArgSchema`（`models/shared/args.ts`）、`records.<id>.shape`、`data/docgen/terms/*.json`

膨胀的边界：

| 形态 | 判据 | 结论 |
|---|---|---|
| 数据膨胀（schema 条目随字段增长） | 新增模型只需加 schema 数据 | 正常、线性、本来就是模型的一部分 |
| 代码膨胀（每个模型一个 `decodeXxx`） | 新增模型需要新增函数 | 禁止，出现即红 |

上界：引擎 O(1)、schema 数据 O(字段数)、语义校验 O(算子数)（当前 36 条定义 = 14 rule + 22 agent；`OPERATORS` 总数 64，含试点与组合）。

### 4.3 三层分工，别混

1. **结构解码**（一个引擎）：值形状对不对。
2. **语义校验**（挂在算子上）：如 allow / forbid 冲突，上界 = 算子数，每条配反向夹具。
3. **跨字段约束**（模型级 `when`）：复用 `evalCond`，不新建机制。

### 4.4 解码器不等于可以写 `unknown`

这是本次讨论的明确决议。有解码器之后，更不该出现 `unknown`：

| 层次 | 正确形态 | 反模式 |
|---|---|---|
| 入口 | `decodeModel(x: Json): AgentModel` | 返回 `Json` / `Value` / `Record<string, Json>` |
| 模型声明 | 显式字段 + 基类 | `[k: string]: unknown` 或 `[k: string]: Json` 索引签名 |
| 算子入参 | `judge(v: Value)` + 按 `domain` 收窄 | `judge(v: unknown)` |
| 中间结构 | 具名接口（如 `Observable`） | `Record<string, unknown>` 兜底 |

反模式一句话：把 `unknown` 改名叫 `Json`，检查计数归零但类型信息一点没多，问题原地保留。

### 4.5 误伤清单（讨论中出现过的歧路，明令禁止）

1. **不许把 `unknown` 换成 `any` 了事。** `any` 比 `unknown` 更糟：`unknown` 至少强制收窄一次，`any` 会把污染扩散到调用链。
2. **不许把 `records.<id>.shape` 的 `type: "nonEmpty"` 当输入类型。** 那是业务断言，不是类型；混用等于用判定词冒充类型词，两边都不成立。`inputSchema` 只写基类。
3. **不许为了过检查给算子补假的 `of` / `inputSchema`。** 声明必须对应当前真实取值路径；补假字段等于把「无契约」换成「假契约」，比原来更难发现。
4. **不许用「白名单文件 + 预算」给 `unknown` 划合法区。** 白名单漏配即永久后门，预算会变成永久配额；`check-operator-system` 的「暂不接入」就是前例。
5. **不许让解码器承担业务校验。** 「allow / forbid 冲突」这类规则留在算子 `check` 或模型 `when`，塞进解码器必然膨胀。

## 5 落地阶段

| 阶段 | 内容 | 出口判据 |
|---|---|---|
| P0 冻结新增 | 把当前计数写成基线快照，新代码超基线即红 | 基线文件入库；新增 `unknown` 立刻红 |
| P1 建引擎 | `Json` + `decode` + 固定组合子，只加不接 | `npm run check` 保持绿；引擎单测齐 |
| P2 单点接入（探针） | 选字段最少的 rule 模型先走解码器 | 暴露 schema 表达力缺口清单 |
| P3 批量迁移 | 拆 4~5 批，按目录（rules / agents / builders / infra），每批一次提交 | `output/` 与 `_baseline.json` 零 diff，且**该批目录内计数归零** |
| P4 收口 | 新检查接主干（退出码由判据决定）；门 1 改判据并删 `entry`；`check-waivers` 挪到段末并新增 `WAIVER_ORPHAN`；删 16 条 `PRIMITIVE_ENTRY` 豁免 | `npm run check` 绿 + 豁免只剩 `range` / `order` + 孤儿豁免为 0 |
| P5 删旧路径 | 清 `Record<string, unknown>`、`as unknown as`、双重断言工厂 | 两个计数归零 |

三条硬约束：

- 改造期冻结模型新增字段，或新增字段必须同时带 schema。否则边改边加，永远收不了口。
- 每批必须过 `npm run check` 且 `_baseline.json` 无 diff，否则不许进下一批。
- 回滚粒度 = 一批。任何一批失败只回退该批，不允许「全局预算」式妥协。

## 6 验收命令

```bash
node scripts/common/checks/check-input-contract.mjs   # ok（分母 = 取值点总数）
node scripts/common/checks/check-type-boundary.mjs    # unknown 0 / as unknown as 0
node scripts/common/checks/check-decode-single.mjs    # ok（解码入口唯一）
npm run check                                         # exit 0
git diff --stat -- '**/_baseline.json'                # 空
```

五条同时满足才算落实；少一条即「看起来做了」。

## 7 决议与决策记录

### 7.1 已形成的决议（待签字）

1. **输入形态落 `inputSchema`**，不复用 `records.<id>.shape` 的 `type` 词表。`inputSchema` 只写基类（`ValueBase`），业务断言留在 `when` 与算子 `judge`。
2. **基类细到标量内部**：`accepts` 用 `ValueBase`（`string` / `number` / `boolean` / `string[]` / `number[]` / 记录），`domain` 只做分类与分桶；不细到 `int/float`。
3. **`WAIVER_ORPHAN` 以 `npm run check` 的全量 finding 全集为准**，且 `check-waivers` 的注册位置从 `check-all.mjs:767` 挪到该段最后——否则豁免跑在 finding 产生之前，会被全部判成孤儿。
4. **`entry` 判据整体删除**。`entry` 是自述、可伪造；`of` / `field` 是结构事实、可核。改为校验「解析目标存在且类型声明可得」。
5. **零容忍，按批次归零**。不用全局预算（预算会变成永久配额）；P3 拆 4~5 批，每批内该目录计数归零才能进下一批；回滚粒度 = 一批。

### 7.2 决策记录

| 编号 | 问题 | 结论 | 依据 | 状态 |
|---|---|---|---|---|
| Q-1 | rule 侧输入形态放哪 | 模型级 `inputSchema`，只写基类 | rule 无 `records` 概念；`shape.type` 是业务断言（如 `nonEmpty`），混用会重演「判定冒充类型」 | 建议，待签字 |
| Q-2 | `Value` 粒度 | 细到 `string` / `number` / `boolean`；不细到 `int/float` | `gte('5')` 与 `gte('abc')` 只声明 `scalar` 拦不住 | 建议，待签字 |
| Q-3 | `WAIVER_ORPHAN` 口径 | 全量 finding 全集；`check-waivers` 挪到段末 | 若按侧门输出，豁免仍可空转 | 建议，待签字 |
| Q-4 | `entry` 是否保留 | 整体删除，改核 `of` / `field` 的解析目标 | 自述可伪造，结构事实可核 | 建议，待签字 |
| Q-5 | 迁移期是否预算式 | 不用预算；分批零容忍 | 「暂不接入」已变成长期不接入，预算会固化 | 建议，待签字 |

签字后本节转「已定稿」，并据此出 spec。

### 7.3 待核事项

- `operator-audit` 运行时把 `workKind` 的 `primitive` 打印为 `compare`、`reviewKind` 打印为 `exist`，而源码写的是 `enum`（`operators.ts:555`、`:563`）。原因未查明，可能影响门 3 分桶与值域判定；P2 探针阶段一并核实。
- 门 1 的现有口径基线：分母 38（`judge` 且 `group=judge` 的算子数），带豁免 `PRIMITIVE_ENTRY 0/38`，去掉豁免后 red 16，与 `waivers.json` 的 16 条一一对应。此基线用于核对「16 条豁免」而非引用枚举清单。

## 8 附录：关键行号索引

- `src/docgen/models/rules/types/schema.ts:43` — `field?: string`（无类型）
- `src/docgen/models/rules/types/schema.ts:197` — `evalCond(c, input: Record<string, unknown>)`
- `src/docgen/models/rules/types/schema.ts:212` — `spec.fn(input[c.field as string], c, input)`
- `src/docgen/models/shared/walk.ts:73-79` — `resolveValue(...): unknown`
- `src/docgen/models/shared/operators.ts:16` — `OpDomain` 四类
- `src/docgen/models/shared/operators.ts:51` — `RuleJudge = (v: unknown, …)`
- `src/docgen/models/shared/operators.ts:294` — `as unknown as AgentOpSpec`
- `scripts/common/tools/system-selfcheck.mjs:53` — `domain` 用于分桶
- `scripts/common/tools/system-selfcheck.mjs:157` — 打印后 `return 0`
- `scripts/common/tools/operator-audit.mjs:78` — `domain` 用于分桶
- `scripts/common/tools/operator-audit.mjs:152` — 打印后 `return 0`
- `scripts/check-all.mjs:767` — `check-waivers` 已接入
- `scripts/check-all.mjs:776-778` — `check-operator-system` 暂不接入
- `skills/modeling-conventions/references/model-contract.md:15-22` — 算子注册表
- `skills/modeling-conventions/references/model-contract.md:36-41` — 值形态（只讲字符串形态）
- `skills/modeling-conventions/references/model-contract.md:49-54` — 豁免六字段（可作模子）
