# 算子入参类型契约 PRD

> 状态：**已定稿（用户 2026-12-03 签字，见 §7.4）**｜日期：2026-12-02｜修订：v3（签字 + U-3 裁决）｜范围：`src/docgen/models/shared/operators.ts`、`src/docgen/models/rules/types/schema.ts`、`src/docgen/models/shared/walk.ts`、`data/docgen/models/rules/jsons/`、`data/docgen/models/agents/jsons/`、`data/docgen/registry/waivers.json`、`scripts/common/checks/`、`scripts/common/tools/`。
> 出口（两段）：**定稿前** = §7.2 决议获签字 + §6.1「基线档」命令可跑且数字与 §2.3 一致；**施工出口** = §6.1「终态档」全绿，归 spec 验收，不作本文定稿前置。§7.2 已于 2026-12-03 签字，可据此改生产代码。
> 本文是讨论记录 + 需求定义，不是设计定稿；技术设计另出 spec。

## 0 一句话

算子从来没有声明「我这一份入参是什么基类」；`v` 在签名上是 `unknown`，值从哪来、是什么类型全靠调用方与运行时强制转换兜。门 1 用「有没有 `entry` 字段」去补这个缺口，补错了层次，于是只能靠豁免把它压绿——而豁免条数从 18 涨到 27，说明缺口在复制，不是收敛。

## 1 问题起点

讨论从 `data/docgen/registry/waivers.json` 的豁免开始：为什么这些算子需要豁免？

**v1（X4 改造前）**：18 条 = 16 条 `PRIMITIVE_ENTRY` + 2 条 `PRIMITIVE_SHAPE`（`range` / `order` 两类空类）。

**v2（X4 完成后，当前实测）**：27 条 = 26 条 `PRIMITIVE_ENTRY` + 1 条 `PRIMITIVE_SHAPE`。

变化本身就说明问题：

- `order` 类已由 `sequenceStatement` 填上（`operators.ts:731`，`primitive: 'order'`），空类只剩 `range` 一条；
- 新增的 10 条 X4 判定算子——`permissionTier` / `permissionWrite` / `permissionCommand` / `banStatement` / `globalRuleStatement` / `escalationStatement` / `ruleTriggerStatement` / `ruleObligationStatement` / `sequenceStatement` / `seatRoleStatement`——**全部没有字段引用，全部登记了新豁免**。

也就是说：**每补 10 个算子，就多 10 条豁免。** 这不是历史遗留，是正在复制的形态。豁免之所以站不住，是因为它在替一个缺失的类型契约打补丁。

## 2 现状证据

### 2.1 取值位置被指定了，类型没有被指定

- `evalCond(c, input: Record<string, unknown>)`（`src/docgen/models/rules/types/schema.ts:197`）
- `return spec.fn(input[c.field as string], c, input)`（同文件 `:212`）
- `CondNode` 里 `field?: string`（同文件 `:43`）——只有名字，没有类型
- agent 侧 `resolveValue(args, input): unknown`（`src/docgen/models/shared/walk.ts:73`）；调用点 `spec.judge(resolveValue(args, ctx.input), …)`（同文件 `:160`）
- 算子签名 `RuleJudge = (v: unknown, a: OpArg, input?)`（`src/docgen/models/shared/operators.ts:57`）

结论：系统固定了「读哪个名字」，没固定「那个值是什么类型」。类型全部由算子内部临时强转兜底（`num()` 在非数值上返回 `NaN`、`String(v ?? '')`）。

### 2.2 基类词表已存在，但从未被执行

`OpDomain = 'scalar' | 'array' | 'record' | 'command'`（`operators.ts:16`），76 条算子的 `domain` 都填了。但全仓 `domain` 只用于分桶与查重：

- `const key = \`${o.domain}|${o.context}\``（`scripts/common/tools/system-selfcheck.mjs:54`）
- `const key = \`${r.primitive}|${r.domain}|${r.context}\``（`scripts/common/tools/operator-audit.mjs:74`）

没有任何一处拿 `domain` 比对实际值。**有基类声明，无基类校验。**

### 2.3 `unknown` 是默认口径，且 X4 之后更多了

| 现象 | v1（改造前） | v2（当前） |
|---|---|---|
| `Record<string, unknown>` | 139 处 / 39 文件 | **147 处 / 40 文件** |
| `as unknown as` | 16 处 / 10 文件 | 16 处 / 10 文件 |
| `unknown` 出现在 `models/` | 136 处 / 20 文件 | **301 处 / 41 文件** |
| `unknown` 出现在 `infra/` | 59 处 / 11 文件 | 59 处 / 11 文件 |
| rule 模型 `"field":` 引用 | 29 处 / 5 文件 | 29 处 / 5 文件 |
| agent 模型 `"of":` 引用 | 649 处 / 37 文件 | **647 处 / 37 文件**（2026-12-03 删 `senior-sdet` 未使用的 predicate：源模型 −1、其 `_baseline.json` 快照同步 −1） |

`models/` 的 `unknown` 从 136 涨到 301，是 X4 一次性补了 40 余条算子与新测试的直接结果：**新代码继续用 `unknown` 当默认口径**。

取数命令（复跑口径，均在仓库根执行）：

| 数字 | 命令 |
|---|---|
| `Record<string, unknown>` 147/40 | Grep `Record<string, unknown>`，范围 `src/docgen` |
| `as unknown as` 16/10 | Grep `as unknown as`，范围 `src/docgen` |
| `models/` 301/41、`infra/` 59/11 | Grep `\bunknown\b`，范围分别为 `src/docgen/models`、`src/docgen/infra` |
| rule `"field":` 29/5 | Grep `"field":`，范围 `data/docgen/models/rules/jsons`，glob `index.json` |
| agent `"of":` 647/37 | Grep `"of":`，范围 `data/docgen/models/agents/jsons`，glob `*.json` |
| 算子 76 / judge 48 | `node scripts/common/tools/operator-audit.mjs` → 首行 `operators 76/76`；`node scripts/common/checks/check-operator-system.mjs` → `PRIMITIVE_ENTRY 0/48` |

典型反例：算子注册表自己就在绕过类型系统——
`Object.assign(render, { id, family: 'agent', render, ...meta }) as unknown as AgentOpSpec`（`operators.ts:300`）。

### 2.4 规范与检测的真实缺口（v2 重写）

**已变化的部分（v1 说错的地方）**：`check-operator-system` 已接入主干（`scripts/check-all.mjs:778`，正则 `/^ok\s+PRIMITIVE_ENTRY /`），当前 `gates 12/12`，任一门红即 exit 1（`check-operator-system.mjs:5`、`:180`）。所以「最强门没接主干」这一条已不成立，必须从结论里删掉。

**仍然成立的部分**：

- 规范侧的值检查只认**形态**：`PROSE_VALUE` 判「值里有整句」（`scripts/common/checks/check-model-values.mjs:1-3`）；`model-contract.md` 的「值形态」小节只讲句末标点与短名词，从未涉及类型。
- 接入的工具仍只报数不改退出码：`operator-audit.mjs:151` 打印 `verdicts ok=… red=…` 后 `return 0`；`system-selfcheck.mjs:182` 打印表格行后 `return 0`（只有「判据失能」抛异常才 1）。当前两处恰好都是 0，所以看不出——但判据一旦变红，主干不会拦。
- 豁免仍与被豁免项脱钩：`check-waivers` 注册在 `check-all.mjs:767`，早于 `operator-system`（`:778`），且只校验登记表六字段；没有「该 finding 是否真的产生过」的核对。

**v2 新增的两条**：

- `statement-passthrough` 是**报告项，不阻断**（`system-selfcheck.mjs:3` 注释「报告项（不阻断）」；`check-all.mjs:786` 接入）。当前输出 `L1 48 / 整句直通 8 / 排版兜底 23`，exit 0。
- `statement: true` 的 8 条算子被**排除在门 3 同类形状比较之外**（`system-selfcheck.mjs:35` 注释、`:51` 的 `filter(([, o]) => o.statement !== true)`）。这等于在代码里开了一个豁免通道：不走 `waivers.json`，不受六字段与过期约束。

**根因归纳（v2，五条）**：

1. 判据对象选错：只到「形态」，没到「类型」。
2. 约束加错层：要求算子自带 `entry`，而不是要求入参边界有固定基类。
3. 判定与陈述混用：`statement: true` + `args.text` 让 `judge` 承担整句输出，且被自动豁免出形状门。
4. 检查不阻断：`operator-audit` / `system-selfcheck` 的计数不进退出码；`statement-passthrough` 明确是报告项。
5. 机制空转：豁免没有对应的、可执行的 finding 来源；问题量随算子数线性增长。

### 2.5 判定与陈述混用（v2 新增）

8 条算子声明了 `statement: true`：`permissionTier`、`banStatement`、`globalRuleStatement`、`escalationStatement`、`ruleTriggerStatement`、`ruleObligationStatement`、`sequenceStatement`、`seatRoleStatement`。

以 `permissionTier` 为例（`operators.ts:578-589`）：

```ts
args: {
  text: { type: 'string', required: true },   // 整句从数据搬进算子
  tier: { type: 'string' },
  tools: { type: 'string[]' },
},
judge: (v, a) => ((a.tools as string[]) ?? []).includes(String(v)),
render: (o) => String(o.text ?? ''),
```

判定只剩一行 `includes`，主职其实是「把 `text` 原样输出」。这与本次问题同源：**判定与呈现混用，靠一个自述字段 `statement` 获得豁免资格**。门 5（sayable）因为 `render` 非空而绿，等于用「有渲染」冒充「可陈述」。

8 条并非同一种病：3 条是真判定（只是句面直通）、4 条是文本自证（`judge` 只检查 `a.text`）、1 条是二次求值（`judge` 内自己 `JSON.parse` 再调算子）。逐条分类与修法见 §4.6；门账与三轴基线见 §9。

## 3 目标与非目标

### 3.1 目标

1. 每个算子的入参有一个**声明的基类**，且这个基类**参与运行时校验**。基类分两套，各管一件事：
   - `domain`（`scalar` / `array` / `record` / `command`）：分类与分桶，门 3 用；
   - `accepts`（`ValueBase = string | number | boolean | string[] | number[] | ValueRecord | ValueRecord[]`，`ValueRecord` 为递归记录；2026-12-03 按实测补记录数组，见 spec §6.1）：实际校验用，**必须细到标量内部**。理由：`gte('5')` 经 `Number()` 能过、`gte('abc')` 静默 `false`，只声明 `scalar` 两者都拦不住。不细到 `int/float`——当前无算子需要。声明与实际值不符即 `INPUT_TYPE_MISMATCH:<point>:<field>`，校验点只有两处：`schema.evalCond`（rule 侧 `evalCond` 里的 `guardValue`）与 `walk.visit`（agent 侧 `visit` 里的同一守卫）。`<point>` 记这两个**稳定校验点标识**（`<模块>.<函数>`），不记行号——行号会随改动漂移，标识不会（2026-12-03 改签）。
2. 每次取值都能解析到三元组「来源声明 + 字段 + 类型」；解析不到即红。
3. 类型信息只在一处入口产生，之后一路具体类型。**归零集合** = 三类计数 × 目录：`Record<string, unknown>`、`as unknown as`、裸 `unknown`；目录 = `models/`、`infra/`、`builders/`。迁移期「只降不升」（基线：models 301/41、infra 59/11、全仓 `Record<string, unknown>` 147/40、`as unknown as` 16/10）；终态 P5 三类计数均为 0。
4. 规范与检测同源同步：规范给指导思想与正反判例，检测给最低底线，两边词表同源。
5. 豁免收敛到只剩真实缺口：**终态仅 `range` 1 条**，且每个豁免都能对上一条**会被执行**的 finding。方案① 下 B 类仍为 judge，26 条 `PRIMITIVE_ENTRY` 在 S2–S4 期间不递减；P4 删 `entry` 判据后一次归零（口径见 §9）。
6. 判定不承担整句陈述：`statement: true` 只能作为有到期日的过渡，且必须同时给出取值类型；`statement-passthrough` 从报告项转为阻断项。

### 3.2 非目标

- 不改渲染产物的任何字节（改造必须做到 `output/` 与 `_baseline.json` 零 diff）。
- 「本轮」指 **PRD 阶段（定稿前）**：不重写 X4 已落地的 8 条 `statement` 算子；重写属 §5 P4 的 S2–S4 批次，PRD 阶段只登记缺口与到期约束。
- 不引入外部 schema 库；schema 以仓库内 JSON 数据为准。
- 不把业务语义塞进解码器（见 §4.3）。
- 本轮不动 `waivers.json` 的六字段结构与 `applyWaivers` 的匹配规则（除新增 `WAIVER_ORPHAN` 判据）。

## 4 方案总览

### 4.1 双轨：规范给判断力，检测守底线

| 侧 | 载体 | 给什么 |
|---|---|---|
| 规范 | `skills/modeling-conventions/references/model-contract.md` 新增「值域契约」小节 + 一正一反判例；`SKILL.md` 的「语义必须落字段」补半句「字段必须有类型来源」 | 为什么、什么算好、什么算坏 |
| 规范 | `skills/rule-modeling`、`skills/agent-modeling` | 建模前置一步：先声明输入形态，再写判定调用 |
| 检测 | `scripts/common/checks/check-input-contract.mjs`（新） | 枚举三类取值点：rule `field`、agent `of`、testcase `input`（**testcase 的声明源 = 其所指向 rule 的 `inputSchema`**）。分母 = 枚举出的取值点数（为 0 即判据失能）；**未解析点数 > 0 即红**（`INPUT_CONTRACT_UNRESOLVED:<point>`）——不用「`scanned ≠ total`」这种同源判据。判红与阻断分两层：**判据恒按 `> 0` 判红**；**定稿前只读数字、不要求门绿**（§6.2 基线档），阻断从 P4 起 |
| 检测 | `scripts/common/checks/check-type-boundary.mjs`（新） | `unknown` / `as unknown as` 零容忍；解码入口唯一；新代码不许超 v2 基线 |
| 检测 | `scripts/common/tools/operator-audit.mjs` | `domain` 从「分桶字段」升级为「值域输出」；**删 `entry` 判据**，改为「解析目标存在且类型声明可得」 |
| 检测 | `scripts/common/tools/system-selfcheck.mjs` | `statement-passthrough` 由报告项转阻断；`statement` 不再从门 3 形状比较中排除 |
| 检测 | `scripts/common/checks/check-waivers.mjs` | 新增 `WAIVER_ORPHAN:<id>`：孤儿 = 豁免 id 在**过滤前**的原始 finding 全集里找不到。全集必须有载体——各门把 finding 写入 `output/registry/findings.json`，或 `check-waivers` 现场调用各门 `scan*`（**仅挪注册位置不成立**）。匹配统一走 `applyWaivers` 三件：完整 id + `file` 相等 + 未过期 |
| 检测 | `scripts/check-all.mjs` | 新检查按 `runCheck(...)` 注册，且**退出码由判据决定**；不再用「首行格式」当通过条件 |

三条绑定纪律：

1. **判据单一来源**：`Value` / `accepts` 词表只在 `operators.ts` 定义一次，规范只引用不复制。
2. **每条 finding 有规范锚，每条规范有 finding code**；写不出 finding code 的要求视为软要求，删掉。
3. **同一次提交**：规范、检测、夹具、豁免收敛一起过 `npm run check`。

规范侧判例（一正一反，写进 `model-contract.md` 的「值域契约」小节）：

- **正例**：`fieldNonEmpty` 的 `of: record.<id>.<field>` 指向已声明字段、`accepts` 为 `record`，取值可解析到「声明 + 字段 + 类型」——不需要豁免。
- **反例**：`gt` 收 `judge(v: unknown)`，字段名由条件节点 `c.field` 给、无声明可核，类型靠 `Number()` 兜——这就是要修掉的形态；登记豁免不算修。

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

上界：引擎 O(1)、schema 数据 O(字段数)、语义校验 O(算子数)（当前 76 条 `OPERATORS`，其中 judge 48）。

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
4. **不许用「白名单文件 + 预算」给 `unknown` 划合法区。** 白名单漏配即永久后门，预算会变成永久配额。
5. **不许让解码器承担业务校验。** 「allow / forbid 冲突」这类规则留在算子 `check` 或模型 `when`，塞进解码器必然膨胀。
6. **不许用 `statement: true` + `args.text` 把整句塞进 `judge`。** 这等于把 text 职责伪装成判定，并借助 `statement` 自动逃出形状门（v2 新发现，现已 8 条）。
7. **不许用代码开关替代豁免登记。** `statement` 排除、报告项不阻断，都是不写进 `waivers.json`、不受六字段与过期约束的口子。

### 4.6 `statement-passthrough` 通道的修复建议（v2 新增）

#### 4.6.1 先分类：8 条 `statement` 不是同一种病

逐条读 `judge` 之后可以分成三类，修法完全不同：

| 类 | 算子 | `judge` 实际在判什么 | 病在哪 |
|---|---|---|---|
| **A 真判定** | `permissionTier`、`banStatement`、`ruleTriggerStatement` | `v` 参与判定（工具名是否在档位、动作是否命中禁面、陈述是否落在触发面） | 判定是真的，但句面靠 `args.text` 直通，`render` 只是 `String(o.text)` |
| **B 自证判定** | `escalationStatement`、`ruleObligationStatement`、`sequenceStatement`、`seatRoleStatement` | 既不吃 `v` 也不吃 `input`，只检查 `a.text` 里有没有某些词 | 这是**文本自证**：证明「这段字里出现了这些词」，不是对模型的判定。它是校验器，不是算子 |
| **C 求值聚合** | `globalRuleStatement` | 不用 `v`，`JSON.parse(a.checksJson)` 后自己按 `of` 路径取值、再调 `OPERATORS[op].judge` | 在 `judge` 里实现了**第二个求值入口**，与 `evalCond` 重复，且绕过 `compose` |

#### 4.6.2 五条判据（先让问题显形）

| 编号 | 判据 | 命中 | 归属 |
|---|---|---|---|
| S-1 | `judge` 函数源码不得读取 `a.text` / `o.text`（AST 判 `MemberExpression`，退路为正则 `\ba\.text\b`） | B 类 4 条 | `check-input-contract` |
| S-2 | `statement: true` 必须同时带 `owner` + `expiresAt` + `accepts`，缺一即红 | 当前 8 条全红（都没到期日） | `check-waivers` 同源校验 |
| S-3 | 门 3 形状比较**不再排除** `statement`：删 `system-selfcheck.mjs:51` 的 `filter(([, o]) => o.statement !== true)` | 8 条重新进同类比较 | `system-selfcheck` |
| S-4 | `judge` 内不得出现第二求值入口：源码含 `JSON.parse` 且含 `OPERATORS[` 即红 | C 类 1 条 | `operator-audit` |
| S-5 | `statement-passthrough` 由报告项转阻断；**分子不用 `statement` 字段**，改用 AST 判「`judge` 源码读 `a.text` / `o.text`」的算子数，finding `JUDGE_TEXT_PASSTHROUGH:<op>`，目标 = 0 | 当前 8 条（自述口径）；AST 口径基线在 S1 出 | `check-all`（`:786`） |

#### 4.6.3 分类修复动作（每批产物零 diff）

- **B 类 4 条 → 保留 `judge`，改判结构化参数（方案①）。** `judge` 改判 `modes` / `steps` / `markers` 等结构化参数且全部 optional，使 `required=[]` 与 `permissionWrite` / `permissionCommand` 对齐；删 `args.text` 与 `render`；句面由新增的 text 出句算子承担（一句一算子，`judgedBy` 指回各自 judge，`carries: 'logic'` + `carriesWhat` + `textReason: 'logic-carrier'`），门 5 由 judge 侧的 `sayBy` 指向该出句算子。收益：`judge` 不再读 `a.text`（AST 轴 4 → 0），整句不再寄生在判定算子里；门 1/4/5 分母**不变**（仍为 judge），26 条豁免不变（P4 一次归零）。门 11 口径按 spec §6.8 扩：carrier 全为 text 但 `judgedBy` 指向存在且 `kind==='judge'` 的算子时记 `ok`（多载体任一成立即 `ok`）。
- **C 类 1 条 → 走 `evalCond`。** 把 `checksJson` 字符串拆成模型里的条件节点数组（`allOf`），删掉手写 `JSON.parse` 与路径解析，复用 `evalCond` + `compose`。收益：求值入口回到唯一一份。
- **A 类 3 条 → 拆「判定 / 出句」。** 判定留 `judge(v, a)`，`render` 与 `args.text` 删除；句面由段模板拼（`fieldValue` / `dispatch` / 布局已有能力），或改由 `sayBy` 指向的 text 算子承担。收益：判定算子不再持有整句。
- **收尾**：`statement` 字段整体删除（含类型 `operators.ts:50`），门 3 的排除逻辑一并删。

#### 4.6.4 分批与验收

| 批 | 内容 | 验收 |
|---|---|---|
| S1 | 上 S-1~S-5 判据，不修；判据只跑独立脚本，**不注册进 `check-all`** | 5 条 finding 各有输出（允许红，这就是基线）；`_baseline.json` 无 diff |
| S2 | B 类 4 条改判结构化参数（保留 judge）+ 4 条 text 出句算子 | 自述 8→4；**AST 4→0**；结构 8→4；门 3 `drift=0`/`empty=0`；门 5/7/8/9/11 = 0；门 1/4/5 不变（48/192/48）；text 侧 24→28；产物零 diff |
| S3 | C 类 1 条改 `evalCond` | 自述 4→3；结构 4→3；`judge` 内无 `JSON.parse` + `OPERATORS[` |
| S4 | A 类 3 条拆判定/出句 + 删 `statement` 字段 | 三轴同时 0（自述 / AST / 结构）；`statement?:` 与 `statement: true` 均 0 命中；产物零 diff |
| ~~S5~~ | ~~收敛豁免~~（**已取消**） | 方案① 下 B 类仍为 judge，26 条 `PRIMITIVE_ENTRY` 不递减；P4 删 `entry` 后一次归零（见 §9 说明 3） |

每批一条提交，`output/` 与 `_baseline.json` 零 diff 才进下一批。反向夹具各一条：`S-1：judge 读 a.text → 红`、`S-2：statement 缺 expiresAt → 红`、`S-3：statement 形状不一致 → 红`、`S-4：judge 内二次求值 → 红`、`S-5：整句直通 > 0 → 红`。

#### 4.6.5 风险

- B 类降级会改变 finding 归属（从算子门转到模型门），需在 `check-model-values` 或新 `check-statement.mjs` 里登记，避免「红了但没人接」。
- `排版兜底 23` 尚未定性：它可能是「布局兜底」而非「逻辑由文字承载」。**先定性再定目标**，不要把它与「整句直通」混成一个指标。
- 拆 A 类会动 `args.text`，容易碰到产物文案；必须用 `_baseline.json` 逐字节比对，不能只跑 `npm run check` 绿就过。

### 4.7 豁免对账机制（三条落地）

| # | 规则 | 可观察形态 |
|---|---|---|
| 1 收清单 | 各门在产出 finding 时同时写入 `output/registry/findings.json`：`{ "findings": [{ "code": "PRIMITIVE_ENTRY:eq", "file": "src/docgen/models/shared/operators.ts" }] }`，**记录过滤前**的原始 finding | 每轮 `check` 前清空该文件；跑完条数 > 0 或结构可解析 |
| 2 对账 | `check-waivers` 读清单做差集：豁免 id 不在清单 → `WAIVER_ORPHAN:<id>`；清单有且豁免命中 → 放行；清单有但无豁免 → 由原门报红 | 反向夹具：登记一条本次不存在的 finding → 红 |
| 3 拦人 | 所有门「有红即 exit 1」，删掉打印后的 `return 0`（`operator-audit.mjs:151`、`system-selfcheck.mjs:182`）；`check-all` 不以「首行格式匹配」当通过 | 反向夹具：人为造 1 条 red verdict / `empty=1` → 退出码非 0 |

依赖与风险：

- `check-waivers` 必须在本轮所有产 finding 的门之后运行，或直接读同轮写出的 `findings.json`；两者取其一并写进 `check-all` 注释。
- `findings.json` 是运行产物（`output/` 已 gitignore），每轮开头必须清空，否则上一轮残留会造成假绿。
- 三条要同一次提交落地：只做 1/2 而不做 3，等于「能查但不拦」；只做 3 而不做 1/2，`WAIVER_ORPHAN` 无数据可判。

## 5 落地阶段

| 阶段 | 内容 | 出口判据 |
|---|---|---|
| P0 冻结新增 | 把 v2 计数写成基线快照（`Record<string, unknown>` 147/40、`as unknown as` 16/10、`models/ unknown` 301/41、`infra/ unknown` 59/11），**只存全局计数、不含任何文件/目录白名单**，新代码超基线即红 | 基线文件入库；新增 `unknown` 立刻红 |
| P1 建引擎 | `Json` + `decode` + 固定组合子，只加不接 | `npm run check` 保持绿；引擎单测齐 |
| P2 单点接入（探针） | 选字段最少的 rule 模型先走解码器 | 暴露 schema 表达力缺口清单 |
| P3 批量迁移 | 拆 4~5 批，按目录（rules / agents / builders / infra），每批一次提交 | 产物零 diff（`output/` 用 hash 快照比对，见 §6.2）+ `_baseline.json` 无 diff + **该批目录内计数归零** |
| P4 收口 | **先**按 §4.6 走 S1–S4 收掉 `statement` 通道（26 条 `PRIMITIVE_ENTRY` 在此期间不变）；**再**门 1 改判据并删 `entry`（26 条当场全部失效 → 删除，只留 `range`）；`check-waivers` 新增 `WAIVER_ORPHAN` 并以 `output/registry/findings.json` 为全集载体；新检查接主干且退出码由判据决定 | `npm run check` 绿 + 豁免只剩 `range` + 孤儿豁免为 0 + `JUDGE_TEXT_PASSTHROUGH` 0 |
| P5 删旧路径 | 清 `Record<string, unknown>`、`as unknown as`、裸 `unknown`、双重断言工厂 | 三类计数在 models / infra / builders 均归零 |

时序说明：方案① 下没有「S5 递减」这一步——B 类保留 `judge`，26 条 `PRIMITIVE_ENTRY` 在 S1–S4 全程有效；P4 删 `entry` 判据后 26 条一次全部失效并删除，终态只剩 `range` 1 条（见 §9 说明 3）。

三条硬约束：

- 改造期冻结模型新增字段，或新增字段必须同时带 schema。否则边改边加，永远收不了口。
- 每批必须过 `npm run check` 且 `_baseline.json` 无 diff，否则不许进下一批。**例外：S1 是只读基线批**——判据不进 `check-all`、允许红，门槛为「5 条 finding 各有输出 + `_baseline.json` 无 diff」。
- 回滚粒度 = 一批。任何一批失败只回退该批，不允许「全局预算」式妥协。

## 6 验收

### 6.1 目标 → 判据 → 验收

| 目标（§3.1） | 判据 | 验收 |
|---|---|---|
| 1 入参声明基类 + 运行时校验 | `accepts` 与 `domain` 双套；声明与实际值不符 → `INPUT_TYPE_MISMATCH`（校验点仅 `schema.evalCond` / `walk.visit`） | `check-input-contract.mjs` ok + 反向夹具「声明 number、喂 `'abc'` → 红」 |
| 2 取值可解析三元组 | 三类取值点逐个解析；testcase 声明源 = 所指向 rule 的 `inputSchema` | 分母 = 枚举点数；未解析 = 0 |
| 3a 迁移期 `unknown` 不增 | 三类计数不超 §2.3 基线 | `check-type-boundary.mjs --baseline`（历史档；P5-4 后基线文件已删，改以 3b 的 `--zero` 为准） |
| 3b 终态 `unknown` 归零 | models / infra / builders 三类计数均 0 | `check-type-boundary.mjs --zero`（P5） |
| 4 规范与检测同源 | 规范词表只引用 `operators.ts`；每条 finding 有规范锚 | 规范评审 + `check-skill-single-source.mjs` |
| 5 豁免收敛 | 终态只剩 `range`；孤儿豁免 0（对账 `findings.json`，口径见 §4.7） | `check-waivers.mjs` → ok（孤儿 0）+ 反向夹具「登记不存在的 finding → 红」 |
| 6 陈述不冒充判定 | `judge` 不读 `a.text`（AST）；分子不用 `statement` 字段 | `JUDGE_TEXT_PASSTHROUGH` = 0 |

### 6.2 命令

```bash
# 终态档（施工出口；P4/P5 已完成，以下为当前口径）
node scripts/common/checks/check-input-contract.mjs              # 未解析 0；分母 = 枚举点数（322）
node scripts/common/checks/check-type-boundary.mjs --zero        # 三类计数均 0（P5-4 起在 check-all 阻断）
node scripts/common/tools/system-selfcheck.mjs --table statement-passthrough  # 报告项：整句直通 0 / 排版兜底 23
node scripts/common/checks/check-statement.mjs                   # JUDGE_TEXT_PASSTHROUGH 0

# 每批通用
npm run check                                                    # exit 0
git diff --stat -- '**/_baseline.json'                           # 空
```

`--baseline` 档随 P5-4 删除 `docs/reports/baseline/type-boundary.json` 退役，只作历史对照；`check-decode-single.mjs` 不属 R1–R6（见 testcase G-4），PRD 不再把它列为验收命令。

**产物零 diff 的取数方式**：`output/` 被 `.gitignore:33` 忽略，`git diff` 看不到，必须用 hash 快照比对。改造前快照入库 `docs/reports/baseline/`；每批比对用临时文件，收尾清空。

```powershell
Get-ChildItem -Recurse output -File |
  Get-FileHash -Algorithm SHA256 |
  Sort-Object Path > .session/tmp/output-hash.txt
# 与 docs/reports/baseline/ 下的快照逐行比对；差异必须为空，否则该批回滚
```

以上全部满足才算落实；少一条即「看起来做了」。

## 7 决议与决策记录

### 7.1 已形成的决议（2026-12-03 已签字）

1. **输入形态落 `inputSchema`**，不复用 `records.<id>.shape` 的 `type` 词表。`inputSchema` 只写基类（`ValueBase`），业务断言留在 `when` 与算子 `judge`。
2. **基类细到标量内部**：`accepts` 用 `ValueBase`，`domain` 只做分类与分桶；不细到 `int/float`。
3. **`WAIVER_ORPHAN` 的「全集」= `applyWaivers` 过滤前的原始 finding**，必须有载体：各门写入 `output/registry/findings.json`，或 `check-waivers` 现场调用各门 `scan*`；**仅挪注册位置不成立**。匹配统一走 `applyWaivers` 三件（完整 id + `file` 相等 + 未过期）。
4. **`entry` 判据整体删除**。`entry` 是自述、可伪造；`of` / `field` 是结构事实、可核。改为校验「解析目标存在且类型声明可得」。
5. **零容忍，按批次归零**。不用全局预算；P3 拆 4~5 批，每批内该目录计数归零才能进下一批；回滚粒度 = 一批。
6. **`statement` 不是豁免资格，只是有限期过渡**。过渡期内 8 条必须带 `owner` + `expiresAt` + `accepts`；按 §4.6 的 S1–S4 分类拆除，S4 前删除 `statement` 字段；`statement-passthrough` 从报告项转阻断（v2 新增）。
7. **运行时也要有判据**：`accepts` 不只是静态声明，运行时不符即 `INPUT_TYPE_MISMATCH:<point>:<field>`，校验点固定为 `schema.evalCond` 与 `walk.visit` 两个稳定标识（v3 新增；标识口径 2026-12-03 由「文件:行号」改为「模块.函数」）。
8. **testcase 的声明源**复用其所指向 rule 的 `inputSchema`，不另建第二份（v3 新增）。

### 7.2 决策记录

| 编号 | 问题 | 结论 | 依据 | 状态 |
|---|---|---|---|---|
| Q-1 | rule 侧输入形态放哪 | 模型级 `inputSchema`，只写基类 | rule 无 `records` 概念；`shape.type` 是业务断言（如 `nonEmpty`），混用会重演「判定冒充类型」 | 已签字（2026-12-03） |
| Q-2 | `Value` 粒度 | 细到 `string` / `number` / `boolean`；不细到 `int/float` | `gte('5')` 与 `gte('abc')` 只声明 `scalar` 拦不住 | 已签字（2026-12-03） |
| Q-3 | `WAIVER_ORPHAN` 口径 | 全集 = `applyWaivers` 过滤**前**的原始 finding；载体 = `output/registry/findings.json` 或现场调各门 `scan*`；**仅挪注册位置不成立** | 豁免跑在门之前，且只校验表格式，finding 可不产生 | 已签字（2026-12-03） |
| Q-4 | `entry` 是否保留 | 整体删除，改核 `of` / `field` 的解析目标 | 自述可伪造，结构事实可核 | 已签字（2026-12-03） |
| Q-5 | 迁移期是否预算式 | 不用预算；分批零容忍 | 「暂不接入」曾长期不接入；预算会固化 | 已签字（2026-12-03） |
| Q-6 | `statement-passthrough` 何时转阻断 | P4 转阻断，按 §4.6 分 S1–S4 落地 | 现为报告项，`整句直通 8` 不阻断 | 已签字（2026-12-03） |
| Q-7 | `statement` 是否保留在门 3 排除之外 | 不保留；按 §4.6 分类拆解后删除该字段 | 代码开关等于免登记豁免，不受六字段与过期约束 | 已签字（2026-12-03） |
| Q-8 | testcase `input` 的声明源 | 复用所指向 rule 的 `inputSchema` | 现状 `Testcase.cases[].input` 是 `unknown`，无独立载体；另立 schema 会造第二份真相 | 已签字（2026-12-03） |
| Q-9 | 裸别名 `type Json = unknown` 是否计入 `--zero` | **计入**；实现口径 = AST 解析别名链为主 + 正则 `type \w+ = unknown` 兜底，裸别名的使用点与直接使用同等计数 | 零 `unknown` 不留白名单（§4.5 误伤清单第 4 条）；别名只是改名，若不计入则「改名伪装」可绕过 P5 二值出口 | 已签字（2026-12-03） |

签字后本节转「已定稿」，并据此出 spec——2026-12-03 已完成：spec 见 `docs/superpowers/specs/2026-12-02-operator-input-type-contract-design.md`。

### 7.2.1 签字记录（2026-12-03）

| 项 | 内容 |
|---|---|
| 签字人 | 用户 |
| 签字时点 | 2026-12-03（本 PRD v3） |
| 签字范围 | §7.1 八条决议 + §7.2 Q-1～Q-8 + 新增 Q-9（U-3） |
| 签字方式 | 会话内确认「签字并落字」；U-3 选择「计入」 |
| 未决项 | 无（原 U-3 已由 Q-9 收口） |
| 施工授权 | §7.2 全部决议可据此改生产代码；批次与验收沿用 plan |

### 7.3 待核与已了结

**已了结**：v1 记录的「`operator-audit` 把 `workKind` / `reviewKind` 的 `primitive` 打印错」已消失——源码现在就是 `workKind: primitive: 'compare'`（`operators.ts:561`）、`reviewKind: primitive: 'exist'`（`:572`），与审计输出一致。

**已核（2026-12-03）**：

- 门 1 口径已由 `entry` 改 `accepts`（P4）：分母 48 不变，当前 `PRIMITIVE_ENTRY 0/48`；`waivers.json` 仅剩 1 条 `PRIMITIVE_SHAPE:range`（26 条 `PRIMITIVE_ENTRY` 一次归零）。
- `statement-passthrough` 的「排版兜底 23」：处置 = **保留报告项，不转阻断**。理由：它统计的是段级 layout 兜底掩盖的散文句，不是 judge 读 `text` 的逻辑直通（后者由 `JUDGE_TEXT_PASSTHROUGH` 单列且已为 0）；两者混轴会稀释 R6 口径。`system-selfcheck` 的 `statement-passthrough` 表按设计不产 finding。

## 8 附录：关键行号索引（v2 复核）

> 2026-12-03：`INPUT_TYPE_MISMATCH` 的 `<point>` 已改为稳定标识 `schema.evalCond` / `walk.visit`；下列行号仅是 v2 复核时的快照，不再作为定位口径（`Point` 取值见 §3.1 第 1 条）。

- `src/docgen/models/rules/types/schema.ts:43` — `field?: string`（无类型）
- `src/docgen/models/rules/types/schema.ts:197` — `evalCond(c, input: Record<string, unknown>)`
- `src/docgen/models/rules/types/schema.ts:212` — `spec.fn(input[c.field as string], c, input)`
- `src/docgen/models/shared/walk.ts:73` — `resolveValue(...): unknown`
- `src/docgen/models/shared/walk.ts:160` — `spec.judge(resolveValue(args, ctx.input), …)`
- `src/docgen/models/shared/operators.ts:16` — `OpDomain` 四类
- `src/docgen/models/shared/operators.ts:50` — `statement?: boolean`（自述式豁免开关）
- `src/docgen/models/shared/operators.ts:57` — `RuleJudge = (v: unknown, …)`
- `src/docgen/models/shared/operators.ts:300` — `as unknown as AgentOpSpec`
- `src/docgen/models/shared/operators.ts:578-589` — `permissionTier`（`args.text` 整句直通）
- `src/docgen/models/shared/operators.ts:731` — `sequenceStatement`（`primitive: 'order'`）
- `scripts/common/tools/system-selfcheck.mjs:35`、`:51` — `statement` 排除出形状比较
- `scripts/common/tools/system-selfcheck.mjs:54` — `domain` 用于分桶
- `scripts/common/tools/system-selfcheck.mjs:182` — 打印后 `return 0`
- `scripts/common/tools/operator-audit.mjs:74` — `domain` 用于分桶
- `scripts/common/tools/operator-audit.mjs:151` — 打印后 `return 0`
- `scripts/check-all.mjs:767` — `check-waivers` 位置（早于门）
- `scripts/check-all.mjs:778` — `operator-system` 已接入
- `scripts/check-all.mjs:786` — `selfcheck-statement`（报告项）
- `skills/modeling-conventions/references/model-contract.md:15-22` — 算子注册表
- `skills/modeling-conventions/references/model-contract.md:36-41` — 值形态（只讲字符串形态）
- `skills/modeling-conventions/references/model-contract.md:49-54` — 豁免六字段（可作模子）

## 9 计数轴与门账基线（v3 同步，2026-12-03）

| 项 | 读数（起点 → 终态） | 取数口径 |
|---|---|---|
| AST 轴 `JUDGE_TEXT_PASSTHROUGH` | **4（S1 基线）→ 0（S2 起，终态 0）** | `judge` 函数体读 `a.text` / `o.text`；「整句直通 8」是自述口径，不是 AST 口径 |
| 自述轴 `statement: true` | **8 → 4（S2）→ 3（S3）→ 0（S4）** | Grep `statement: true`，范围 `src/docgen/models/shared/operators.ts`（字段已于 S4 删除） |
| 结构轴 `JUDGE_HOLDS_TEXT` | **8 → 4（S2）→ 3（S3）→ 0（S4）** | `kind==='judge'` 的算子 `args` 里含 `text` 键 |
| 门 1 / 门 4 / 门 5 分母 | **48/192/48（全程不变）** | `node scripts/common/checks/check-operator-system.mjs` → `PRIMITIVE_ENTRY 0/48`、`PRIMITIVE_COMPOSABLE 0/192`、`PRIMITIVE_SAYABLE 0/48` |
| text 侧门 7 / 8 / 9 分母 | **24 → 28（S2）→ 29（S3）→ 32（S4）** | 同命令 → `TEXT_NO_LITERAL 0/32`、`TEXT_CARRIES_REQUIRED 0/32`、`LOGIC_HAS_JUDGE 0/32` |
| 豁免条数 | **26 → 1（P4 后仅 `PRIMITIVE_SHAPE:range`）** | `node scripts/common/checks/check-waivers.mjs` → `check-waivers ok（1 条豁免 / 0 过期 / 孤儿 0）` |

三条口径说明：

1. B 类 4 条降级后**仍为** `kind:'judge'`、`group:'judge'`（§4.6 方案①），故门 1/4/5 分母**不变**。PRD/spec/testcase 早期写过的 `44/176/44` 属「B 类退出 judge」旧方案残留，2026-12-03 废弃。
2. 三轴分离，禁止混用；S4 验收须自述 / AST / 结构三轴**同时为 0**（见 §4.6）。
3. 豁免不递减：B 类仍占 4 条 `PRIMITIVE_ENTRY`，`PRIMITIVE_ENTRY` 26 条在 S2–S4 期间全部有效；P4 删 `entry` 判据后 26 条**一次归零**，终态只剩 `PRIMITIVE_SHAPE:range` 1 条。早期「S5：26 → 22」口径随 B 类保留 judge 一并废弃。
