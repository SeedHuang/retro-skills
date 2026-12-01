# 测试用例（testcase）：文档节点引擎与算子正交

> 作者：senior-sdet
> 日期：2026-11-30
> 被审对象 spec：`docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design.md`
> 需求原文：`docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md`
> 状态：已定稿（随 M0 于 2026-12-01 签字；第 3 轮，最后一轮）。本文件只由 senior-sdet 署名；spec 与 PRD 作者的签字不由本席代填。
> 本轮写作用域：仅本文件。未修改 spec / PRD / 业务代码 / `data/`；未执行任何命令（本席档位无命令授权），下文所有命令均为交执行者运行的观察口径。
> 轮次记录：第 1 轮 16 条建议（S-01～S-16）→ 第 2 轮 7 条（S-17～S-23）→ 第 3 轮 2 条（R-1、R-2）。审计 Rev.2 后：**P2-08 已消**（R-1、R-2 经复核 spec 已改，状态改为「已闭环」，结论保留，见 §6.2）；**P2-02 已消**（性能容差统一 20%，见 §1 P-8 与 TC-29）；未决项 0 条（§6.3）。本版所有 `spec:行号` 已按 spec 最新版重核。

## 0 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 布局节点（layout node） | 数据里对「布局组件」的一次引用：`layout` + `props` + `children`，决定 Markdown 的形式（段、列表、表格、句子连接） |
| 逻辑节点（op node） | 数据里对「算子」的一次实例化：`op` + `args` + `children`，表达可判语义 |
| 算子（operator） | 注册表里的一条登记，含 `id` / `kind` / `domain` / `form` / `context` / `args` / `judge?` / `render` |
| 文案组件（kind: text） | 只有 `render`、没有 `judge` 的算子；不参与正交比对，必须写 `textReason`（无法判定的理由） |
| 三维修正（three-dimension） | 用「语义 `judge`」「形态 `form`」「场景 `context`」三个维度判断两个算子是否重复 |
| 出句模板（form） | 一个 id，对应 `render` 的一种句型；比结构不比字符串 |
| 场景（context） | 算子被用在哪个层级：`value` 值级 / `record` 记录级 / `flow` 自带控制流 |
| 参数 schema | 描述 `props` / `args` 每个键的类型与必填性的一套小语言（10 种 `ArgType`：string / number / boolean / string[] / number[] / enum / ref / args / op / fields） |
| 组合许可（children 许可） | 某个布局节点允许挂哪些子节点；运行期判，越界即 `UNKNOWN_NODE` |
| each 档（`children: 'each'`） | 布局的一种子节点许可：每个子节点各占一条（列表的一项），与 `inline`（全部拼成一个行内串）相对 |
| 行内节点（`InlineNode`） | 能进 `inline` / `each` 档的子节点：逻辑节点（`op`）、`term`、`sentence`（spec:141） |
| 块节点（`BlockNode`） | 能进 `block` 档的子节点：`section` / `para` / `list` / `table` / `frontmatter` / `not-for`（spec:142） |
| 实现指纹（judge fingerprint） | `judge.toString()` 的 sha256；用于抓「函数体逐字相同但 `form` 不同」的重复算子（spec §8.3 判据 6） |
| J1 夹具 | 判定的输入来自模型内的正反例（`positive` / `negative`），不依赖真实交付物 |
| 冻结输入集 | 每个判定算子的一组固定输入与期望值，用于回归与等价声明；改它必须重冻结 |
| DUAL_SOURCE | 同一席同时存在旧 `parts` 与新节点树；不猜优先级，一律红 |
| 逐字节门 | 用 `generate --check` 比较「新渲染结果」与「已提交产物」，完全一致才算过 |
| 实现前红 | 用例在实现落地之前必须失败；失败本身就是「这条判据有判别力」的证据 |
| 覆盖表（coverage table） | 代码里的常量清单，逐条列出「哪些数据路径被算子登记检查扫过」 |

## 1 前置条件

| # | 前置 | 判据（可观察） |
|---|---|---|
| P-1 | 仓库根为 `d:\Seed\retro-skills`，Node 24 / PowerShell 5，工作区干净 | `git status --short` 输出为空 |
| P-2 | 所有负例注入都**不改 `data/`**：夹具为单测内联对象，或写入 `tmp/`（gitignored），由导出的纯函数 `scanDocNodes(model)` 消费 | `git status --short data/` 在每个用例执行后仍为空 |
| P-3 | 现有可复用命令（`package.json:5-47`，不得臆造）：`npm run check`、`check:model`、`check:skills`、`index:check`、`agents:gate`、`agents:check`、`agents:generate`、`agents:baseline:check`、`rules:gate`、`rules:check`、`rules:generate`、`rules:baseline:check`、`typecheck`、`test:contract` | `npm run` 无「Missing script」 |
| P-4 | 待新建文件（用例里凡引用即标「待新建」）：`scripts/common/checks/check-doc-nodes.mjs`、`scripts/common/checks/check-doc-nodes.test.mjs`、`src/docgen/models/shared/layouts.ts`、`src/docgen/models/shared/test/operators-registry.test.ts`、`src/docgen/models/shared/test/operators-semantics.test.ts`、`src/docgen/models/shared/test/operators-orthogonality.test.ts`、`src/docgen/models/shared/test/walk.test.ts`、`data/docgen/registry/operator-cases.json`、`data/docgen/registry/operator-aliases.json`、`package.json` 的 `scripts.ops:freeze`（spec §2.1:61 列为待新建） | `Test-Path` 逐个返回 True；`npm run ops:freeze --help` 不报「Missing script」 |
| P-5 | 豁免通道现为空清单 | `data/docgen/registry/waivers.json:2` 为 `"waivers": []` |
| P-6 | 单测跑法：`node --test <文件路径>`（仓内既有范式，如 `src/docgen/models/shared/test/operators.test.ts`） | 命令对已存在文件返回 exit 0 |
| P-7 | 错误码→退出码的唯一映射在 `src/docgen/builders/cli/exitCodes.ts`；未登记的码由 `src/docgen/builders/cli.ts:552-555` 兜底成 exit 2 | `exitCodeFor('<码>')` 不抛 `未知错误码` |
| P-8 | 性能测量口径与容差（与 plan 一致）：基线命令 `node src/docgen/builders/cli.ts generate --kind agent --check`；**容差 20%**，超差先记台账再按「实测值 × 1.5」定阈值 | 本机参考 147 ms（`spec:467`）；若 `Measure-Command` 实测与本机基准相差 > 20%，`docs/devworkflows/<任务>/gate-record.md` 内出现该实测值与新阈值（`plan:99`） |

## 2 取数基线（期望值的来源，全部可复算）

| # | 事实 | 值 | 取数命令 / 锚 |
|---|---|---|---|
| D-1 | rule 模型数 | 5 | `(Get-ChildItem data/docgen/models/rules/jsons -Directory).Count` |
| D-2 | agent 模型数 | 18 | `(Get-ChildItem data/docgen/models/agents/jsons -Directory \| Where-Object { Test-Path (Join-Path $_.FullName 'index.json') }).Count` |
| D-3 | rule 算子用量 | eq 16 / nonEmpty 9 / containsAny 1 / notForbiddenCommand 1 / notContains 1 / matches 1（合计 29 条 `"op":`） | `Select-String -Path data/docgen/models/rules/jsons/*/index.json -Pattern '"op":\s*"([A-Za-z]+)"'` |
| D-4 | agent `index.json` 里的 `eq` | 3 处：`reviewer-audit:724`、`respondent-dev:548`、`respondent-architect:559` | `Select-String -Path data/docgen/models/agents/jsons/*/index.json -Pattern '"op":\s*"eq"'` |
| D-5 | agent `_shared.json` 里的 `eq` | 6 处：`:144`、`:1030`、`:1041`、`:1092`、`:1370`、`:1386`（spec §8.5:427 已纳入取数，边界见 `spec:431`） | `Select-String -Path data/docgen/models/agents/jsons/_shared.json -Pattern '"op":\s*"eq"'` |
| D-6 | 算子总数 / 分族（P1a 时点） | rule 18 + agent 22 = 40 | `src/docgen/models/shared/operators.ts:41`（`RULE_OPS` 起）、`:121`（`AGENT_OPS` 起）；既有断言 `src/docgen/models/shared/test/operators.test.ts:12`、`:20` |
| D-7 | 基线文件 / 产物 | 基线 23 件（18 agent + 5 rule）；产物 19 件（`output/agents/*.md` 18 + `output/rules/*.md` 1） | `(Get-ChildItem data/docgen/models/*/jsons/*/_baseline.json).Count`、`(Get-ChildItem output/agents/*.md).Count`、`(Get-ChildItem output/rules/*.md).Count` |
| D-8 | 现门覆盖的数据路径 | 4 条（`checkCriteria[*].observable` / `predicates[*].slots` / `predicates[*].guard` / `outputFormat.checks[*].observable`），不含 `records[*].shape[*].when` | `src/docgen/models/agents/verify/operators.ts:24-37` |
| D-9 | `src/docgen` 内 `function walk(` 命中数（A-4 实现前） | 0 | `Select-String -Path src/docgen -Pattern 'function walk\(' -Recurse` |
| D-10 | 算子数量口径（P1b 后，spec:336） | `OPERATORS` 36；`RULE_OPS` 14；`AGENT_OPS` 22；且同一 id 在两处取到同一对象引用 | `spec:336`；P1b-E1 的观察方式已从「模式命中 1」改为 `node --test src/docgen/models/shared/test/operators.test.ts`（`spec:463`、plan:1148） |
| D-11 | `render.ts` 实际行数 / 函数落点 | 78 行；`renderModel` 在 `:54`、`renderModelFrom` 在 `:65`（spec §5.1:215 的锚为 `:54-77`，与实测一致） | `(Get-Content src/docgen/infra/render.ts).Count` |
| D-12 | `check-all.mjs` 的 runCheck 接线区 | `:751-772`；插入点 `:765`（`skill-single-source`）之后、`:767`（`exec-submissions`）之前（S-21 已闭环，见 `spec:526`） | `scripts/check-all.mjs:751`、`:772` |
| D-13 | 门 `ok` 行的固定格式（spec:485） | `check-doc-nodes ok（23 个模型 / NODE_TEXT_LEAK=0 UNKNOWN_LAYOUT=0 UNKNOWN_NODE=0 UNKNOWN_OPERATOR=0 BAD_ARG=0 DUAL_SOURCE=0 OP_DUPLICATE=0 UNKNOWN_VERSION=0）` | `spec:482-486`；模型总数 23 = 18 agent + 5 rule（与 D-1/D-2 一致）；8 个计数键含 `UNKNOWN_VERSION`（R4 收口，2026-12-01） |
| D-14 | 门 `ok` 行的**逐席子集**格式（spec:491，S-19 已定稿） | `check-doc-nodes ok（1 个模型 / model=detective-observer NODE_TEXT_LEAK=0 UNKNOWN_LAYOUT=0 UNKNOWN_NODE=0 UNKNOWN_OPERATOR=0 BAD_ARG=0 DUAL_SOURCE=0 OP_DUPLICATE=0 UNKNOWN_VERSION=0）`（注意 `model=<id>` 后**无**斜杠，与全量行不同） | `spec:488-492` |

## 3 覆盖矩阵（spec 章节 → 用例号）

| spec 章节 | 覆盖点 | 用例号 |
|---|---|---|
| §4.3 节点形态判据 1–4 + 双源判定式 | 双键/无键/布局/逻辑四类形态；双源判定式 | TC-01、TC-02、TC-03、TC-07、TC-08、TC-50 |
| §4.3:135-142 三档子节点白名单 | `inline`/`each` 只收行内节点、`block` 只收块节点 | TC-71、TC-87 |
| §4.4 参数 schema 语言（10 种 `ArgType`） | 10 种类型 + 必填缺失 + 4 个错误码 | TC-56 ～ TC-69、TC-86 |
| §4.4:185-189 ref 段数 | `shared` 唯一三段式；其余两段式；段数不符即 `BAD_ARG` | TC-63、TC-64、TC-65、TC-89 |
| §5.1 双引擎与 `schemaVersion` | 1 / 2 / 未知 / 双源 / 并存 / 分流点唯一 | TC-47 ～ TC-51、TC-08 |
| §5.2 迁移阶段出口 | P1a–P4 每阶段可观察出口 | TC-22 ～ TC-30 |
| §5.3 回滚（含别名表「有后继」） | 批次 / 别名 / 单席（P4 前）/ 单席（P4 后）/ 产物 | TC-52 ～ TC-55、TC-88、TC-53 |
| §6.1 失败面 F-1～F-13 | 每类失败面至少一条注入（含 F-12 冻结集、F-13 零模型） | TC-01 ～ TC-10、TC-81、TC-82 |
| §6.2 错误码表 | 每个新码登记 + exit 1（含 `UNKNOWN_VERSION`） | TC-01 ～ TC-10、TC-12、TC-49 |
| §6.3 与既有码的边界 | 一码一义；新门不产出 `Schema` | TC-03、TC-12、TC-69 |
| §6.4 十类负例注入 | 十类逐条 | TC-01 ～ TC-10 |
| §7.1 D1/D2/D3 组合许可 | 嵌套方向、term、按段迁移 | TC-72、TC-75、TC-87、TC-30 |
| §7.2 布局表 11 条 + 档位 | 11 条登记与许可、`each` 每项一条、`{only}` 白名单覆盖 | TC-70 ～ TC-74、TC-87 |
| §7.3 算子表两态 + 数量口径 36/14/22 | P1a 增补 / P1b 单表 / 索引家族退役 | TC-22、TC-25、TC-43 |
| §7.4 扫描覆盖表 6 行 | 每行「已扫/未扫」+ 覆盖缺口码 | TC-31 ～ TC-36 |
| §8.2 judge 与 J1 夹具 | 正反例覆盖、边界声明 | TC-23、TC-77、TC-16 |
| §8.3 正交门判据 1～8 + 能力边界 | 三维、equivalentTo、context、textReason 枚举、id 唯一、实现指纹、form 一对一、judge 下限；「只判结构重复」 | TC-07、TC-26、TC-37 ～ TC-46、TC-83 ～ TC-85、TC-13 |
| §8.4 现状处置 10 行 | 每个算子的处置 | TC-37 ～ TC-46 |
| §8.5 取数 | 用途量、`_shared.json` 边界、输出零变化 | TC-24、TC-37、TC-38、TC-39、TC-44、TC-46 |
| §9.1 A-1 ～ A-6 | 全局判据（A-3 口径 = 无未声明重复） | TC-11 ～ TC-16、TC-13 |
| §9.2 D-1 ～ D-5 | 试点判据 | TC-17 ～ TC-21 |
| §9.3 P1a-E1 ～ P4-E1 | 阶段判据 9 条 | TC-22 ～ TC-30 |
| §10 测试与门落点 + 两种 `ok` 行 + 接线插入点 | 6 个落点 + 回归 + 注入 + 全量/逐席格式 + `:765`/`:767` 之间 | TC-76 ～ TC-80、TC-11、TC-18 |

## 4 用例表

> 判据列写法：`命令 → 期望`。「找得到」类断言一律用退出码或字符串前缀，不用形容词。

### 4.1 A 组：§6.4 十类负例注入（先红后绿）

统一前置（除 TC-09、TC-10 另注）：`scripts/common/checks/check-doc-nodes.mjs`（待新建）已导出纯函数 `scanDocNodes(model)` 与其单测 `scripts/common/checks/check-doc-nodes.test.mjs`（待新建）；夹具为单测内联对象，不落盘。

| 编号 | 覆盖（spec 章节） | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-01 | §6.4 行1 未登记布局 / §4.3 判据3 | 布局表 `layouts.ts`（待新建）已登记 11 条 | 夹具 `{layout:'ghost'}` 传入 `scanDocNodes`；另断言 `exitCodeFor('UNKNOWN_LAYOUT')` | findings 首条以 `UNKNOWN_LAYOUT:ghost` 开头；退出码 1 | `node --test scripts/common/checks/check-doc-nodes.test.mjs` → exit 0；断言块含 `startsWith('UNKNOWN_LAYOUT:ghost')` 与 `exitCodeFor(...) === 1` |
| TC-02 | §6.4 行2 越界子节点 / §7.2 `table` | `table` 的 `children` 为 `{only:['row']}` | 夹具 `{layout:'table',children:[{layout:'sentence',children:[]}]}` | findings 含 `UNKNOWN_NODE:` 前缀且含 `table` 路径 | 同上测试文件 → 断言 `f.some(x => x.startsWith('UNKNOWN_NODE:') && x.includes('children'))` |
| TC-03 | §6.4 行3 形态非法 / §4.3 判据1、2 | — | 夹具甲 `{layout:'para',op:'eq'}`；夹具乙 `{children:[]}`（两键都无） | 甲 → `UNKNOWN_NODE:<path>:both`；乙 → `UNKNOWN_NODE:<path>:none` | 同上 → 断言两条 findings 分别以 `:both`、`:none` 结尾 |
| TC-04 | §6.4 行4 参数类型错 / §4.4 | `dispatch` 的 `by` 声明为 `{type:'ref',namespace:'seat'}` | 夹具 `{op:'dispatch',args:{by:123,do:'trigger.action'}}` | findings 含 `BAD_ARG:` 且含 `.by`；`exitCodeFor('BAD_ARG') === 1` | 同上 → 断言 `x.startsWith('BAD_ARG:') && x.includes('.by')` |
| TC-05 | §6.4 行5 ref 越界 / §4.4 | 5 个 namespace 已登记 | 夹具 `args:{by:'trigger.nope'}` | findings 含 `BAD_ARG:` 且含 `trigger.nope` | 同上 → 断言 substring `trigger.nope` 出现在 findings 内 |
| TC-06 | §6.4 行6 裸字符串 / §6.1 F-6 | 值为字面串 `"由"`（非整句） | 夹具 `{layout:'sentence',children:["由"]}` | findings 含 `PROSE_VALUE:`；`exitCodeFor('PROSE_VALUE') === 1` | 同上 → 断言首条以 `PROSE_VALUE:` 开头（注意：`check-model-values` 只拦「整句」，此处由 `check-doc-nodes` 判「节点外字面串」，两者不互相替代） |
| TC-07 | §6.4 行7 重复算子 / §8.3 判据1 | 算子表已合并为 `OPERATORS` | 注册临时算子 `countGte2`，其 `domain/form/context` 与 `gte` 相同 | findings 含 `OP_DUPLICATE:` 且同时含 `countGte2` 与 `gte`；`exitCodeFor('OP_DUPLICATE') === 1` | `node --test src/docgen/models/shared/test/operators-orthogonality.test.ts`（待新建）→ 断言 findings 字符串同时含两个 id |
| TC-08 | §6.4 行8 双源 / §4.3:172 判定式 | 双源判定式已写死：`description` 是对象且**同时**含 `parts` 数组与（`layout` 或 `children` 之一） | 夹具甲 `{parts:['当'],children:[]}`；夹具乙 `{parts:['当'],layout:'sentence'}`；夹具丙 `{parts:['当'],node:{}}`（只有 `node`，无 `layout`/`children`） | 甲、乙**必须**报 `DUAL_SOURCE`；丙**不得**报（`description.node` 不是判定字段，`spec:172`）；`exitCodeFor('DUAL_SOURCE') === 1` | A 组测试文件 → 三条断言：甲、乙各命中 `DUAL_SOURCE:`；丙 `findings.length === 0`（spec §6.4 行8 的注入文字见 `spec:298`，已与判定式对齐） |
| TC-09 | §6.4 行9 未扫路径 / §7.4 行4 / §6.1 F-9 | 现扫描面见 `verify/operators.ts:24-37`（4 条路径，不含 `records`）；**生效时点：P1a 之后**（`spec:255`） | 夹具 `{records:{a:{shape:[{when:{op:'ghostOp'}}]}}}` 传入 `assertKnownOps` | findings 存在以 `UNKNOWN_OPERATOR:` 开头、含 `shape`、以 `:ghostOp` 结尾的一条 | `node --test src/docgen/models/agents/test/verify-operators.test.ts`（待新建）→ 断言 `f.some(...)`；实现前必须红（现返回 `[]`）。P1a 之前该注入**不得**记为「已覆盖」（§6.1 F-9 的要求） |
| TC-10 | §6.4 行10 冻结集缺失 / §6.1 F-12 | `operator-cases.json`（待新建）已冻结；每算子 ≥3 例 | 从内存副本删除 `eq` 的一条 case，重算指纹后校验 | findings 含 `BAD_ARG:` 且含 `operator-cases`；`exitCodeFor('BAD_ARG') === 1` | `node --test src/docgen/models/shared/test/operators-orthogonality.test.ts` → 断言 findings 含 `operator-cases` |

### 4.2 B 组：§9.1 全局判据 A-1 ～ A-6

| 编号 | 覆盖（spec 章节） | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-11 | §9.1 A-1 零裸串 / §10:485 固定格式 | `check-doc-nodes` 接入 `check:model` 聚合（`package.json` 的 `check:model` 改为两条命令串联） | 跑聚合命令，按正则解析 `ok` 行 | `ok` 行匹配固定格式；`NODE_TEXT_LEAK` 捕获值 = 0；`个模型` 捕获值 = 23（D-1+D-2） | `npm run check:model` → exit 0；stdout 存在一行匹配 `/^check-doc-nodes ok（(\d+) 个模型 \/ NODE_TEXT_LEAK=(\d+) UNKNOWN_LAYOUT=(\d+) UNKNOWN_NODE=(\d+) UNKNOWN_OPERATOR=(\d+) BAD_ARG=(\d+) DUAL_SOURCE=(\d+) OP_DUPLICATE=(\d+) UNKNOWN_VERSION=(\d+)）$/`（`spec:485` 逐字）；断言组1 = 23、组2 = 0（实现前必红：现 `check:model` 只跑 `check-model-values`，`package.json:16`，且其 `ok` 行为 `check-model-values ok（…）`） |
| TC-12 | §9.1 A-2 节点/参数/双源 | 同 TC-11 | 同上，读同一 `ok` 行的全部捕获组 | 8 个计数键全为 0（不只 4 个） | 同 TC-11 正则 → 断言组 3～9 全等于 0；缺任一键即正则不匹配 → 判红 |
| TC-13 | §9.1 A-3（`spec:441`）算子正交 / §8.3:395 能力边界 | 正交门已接入；A-3 口径已改为「无未声明重复」（`spec:395`） | 同上，读 `OP_DUPLICATE` 捕获组；另查能力边界句是否落在文档 | `OP_DUPLICATE` 为 0；且文档含能力边界表述 | 同 TC-11 正则 → 断言组 8 = 0；`Select-String -Path docs -Pattern '不声称能证明语义等价' -Recurse` → ≥ 1 命中（`spec:395` 要求「必须写进文档」）。本用例的 0 **不得**被解释为「语义等价已证明」——A-3 口径只到「无未声明重复」 |
| TC-14 | §9.1 A-4 单一 walk（口径加严） | walker 已落地 | 统计 `function walk(` 命中，并核对命中来源 | 恰好 1 处，且来自新 walker 模块；旧辅助不算 | (a) `Select-String -Path src/docgen -Pattern 'function walk\(' -Recurse` → 恰 1 命中（D-9 现为 0，实现前必红）；(b) 该命中的文件必须位于 `src/docgen/models/shared/` 且导出 `walk`；(c) 旧辅助不算命中：分别跑 `Select-String -Path src/docgen -Pattern 'function walkObs\(' -Recurse` 与 `... -Pattern 'function walkCond\(' -Recurse`，两者的命中文件集合与 (a) 的文件**不相交**（`walkObs` 现于 `src/docgen/models/agents/verify/operators.ts:15`）；(d) 注释里出现 `function walk(` 不算命中，用 `Select-String -Pattern '^export function walk\('` 复核 |
| TC-15 | §9.1 A-5 逐字节不变 | 基线 23 件、产物 19 件（D-7） | 四条命令 + 工作区检查 | 四条全 exit 0，产物无改动 | `npm run agents:check`、`npm run rules:check`、`npm run agents:baseline:check`、`npm run rules:baseline:check` → 全 exit 0；`git status --short output/` → 输出为空 |
| TC-16 | §9.1 A-6「可判」边界 | criteria 已补 `positive` | 跑模型门 + 跑 A-6 措辞门 | 正例缺项 0；`docs/prd` / `docs/guide` / `skills` / 仓根 `README*` 中每处「已可判」带 J1/夹具 限定 | `npm run check:model` → `ok` 行 `BAD_ARG` 捕获组 = 0（`:no-case` 属 `BAD_ARG` 族，`spec:379`）且 stdout 无匹配 `:no-case` 的行；`node scripts/common/checks/check-a6-wording.mjs` → `a6-wording ok（N 个文件 / 范围 docs/prd docs/guide skills README*）`（判据载体、审计与台账不计，口径见 gate-record §4.1）；反例：`产品层已可判` 命中、`J1 夹具层已可判` 放行（见单测） |

### 4.3 C 组：§9.2 试点判据 D-1 ～ D-5

| 编号 | 覆盖（spec 章节） | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-17 | §9.2 D-1 | `detective-observer` 已迁 `schemaVersion=2`；现卡在 `output/agents/detective-observer.md` | 跑 CLI 逐字节检查 | 渲染与现卡完全一致 | `node src/docgen/builders/cli.ts generate --kind agent --name detective-observer --check` → exit 0 |
| TC-18 | §9.2 D-2 / §10:491 逐席子集格式 | 门支持 `--model <id>`；逐席样本行已在 spec 定稿（D-14） | 只对该席求计数 | 输出逐席样本行，`个模型` = 1，带 `model=<id>`，8 个计数键全 0 | `node scripts/common/checks/check-doc-nodes.mjs --model detective-observer` → exit 0；stdout 存在一行匹配 `/^check-doc-nodes ok（1 个模型 \/ model=detective-observer NODE_TEXT_LEAK=(\d+) UNKNOWN_LAYOUT=(\d+) UNKNOWN_NODE=(\d+) UNKNOWN_OPERATOR=(\d+) BAD_ARG=(\d+) DUAL_SOURCE=(\d+) OP_DUPLICATE=(\d+) UNKNOWN_VERSION=(\d+)）$/`（`spec:491` 逐字；**注意** `model=<id>` 后直接接 `NODE_TEXT_LEAK`，无斜杠，与全量行正则不同，见 D-14）；8 个捕获组全为 0 |
| TC-19 | §9.2 D-3 | ref 校验已落地 | 夹具注入未登记 ref（`seat.ghost`） | 报 `BAD_ARG`，退出 1 | 同 TC-05 的测试文件 → 断言 `BAD_ARG:` 前缀 + `exitCodeFor('BAD_ARG') === 1` |
| TC-20 | §9.2 D-4 其余 16 席不受影响 | 只有两席试点，且两席须逐字节一致 | 全仓检查 + 产物差异 | 全绿；`output/agents/` 零改动 | `npm run check` → exit 0；`npm run agents:check` → exit 0；`git diff --stat -- output/agents/` → 输出为空（若因已声明改文案批次非空，则变更文件集合 ⊆ `{detective-observer.md, reviewer-qa.md}`，用 `git diff --name-only -- output/agents/` 去重比对） |
| TC-21 | §9.2 D-5 | `reviewer-qa` 已迁 `schemaVersion=2` | 跑 CLI 逐字节检查 | 与现卡完全一致 | `node src/docgen/builders/cli.ts generate --kind agent --name reviewer-qa --check` → exit 0 |

### 4.4 D 组：§9.3 阶段判据 P1a-E1 ～ P4-E1

| 编号 | 覆盖（spec 章节） | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-22 | §9.3 P1a-E1（`spec:460`）/ §7.3:336 P1a 时点 | 40 个算子已增补字段（**P1a 时点：`RULE_OPS` 18 + `AGENT_OPS` 22 = 40**，不含 P1b 的删除） | 跑注册表单测 | 每个算子 `kind ∈ {judge,text}`；`judge` 有函数；`text` 的 `textReason ∈ {no-input, no-truth-source, formatting-only}`；总数 40 | `node --test src/docgen/models/shared/test/operators-registry.test.ts`（待新建）→ exit 0；文件内含 `assert.equal(ids.length, 40)`（D-6，与 plan Task 4 的 `assert.equal(all.length, 40)` 同口径，见 `docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md:644`）与「`textReason` 必须取自三值枚举」断言（`spec:389`）。P1a 之后**不得**出现 36 的断言（那是 P1b 口径，见 TC-25）；也**不得**把 41 写进本用例（41 是 plan Task 12A 的 P3 前置换算，`plan:1624`、`plan:1712` 明确「TC-22 的 40 口径不含该任务」） |
| TC-23 | §9.3 P1a-E2 / §8.2 | 每条 criterion 已补 `positive` | 跑模型门 | 正例缺项 0 | `npm run check:model` → `ok` 行 `BAD_ARG` 捕获组 = 0，且 stdout 无匹配 `:no-case` 的行 |
| TC-24 | §9.3 P1a-E3 产物零变化 | P1a 改动已提交 | 四条命令 + 产物差集 | 全 exit 0；`output/` 零改动 | 同 TC-15 的四条命令 → 全 exit 0；`git status --short output/` → 空 |
| TC-25 | §9.3 P1b-E1（`spec:463`）/ §7.3:336 P1b 数量口径 | `OPERATORS` 已合并，P1b 删完 `empty`/`notMatches`/rule 侧 `countGte`/`countLte` | 跑既有算子单测（按 §7.3 已改为派生断言） | `OPERATORS` 36、`RULE_OPS` 14、`AGENT_OPS` 22；同 id 同引用 | `node --test src/docgen/models/shared/test/operators.test.ts`（**既有文件**，`spec:463`）→ exit 0；断言 `Object.keys(OPERATORS).length === 36`、`Object.keys(RULE_OPS).length === 14`、`Object.keys(AGENT_OPS).length === 22`，且对 `RULE_OPS`/`AGENT_OPS` 每个键断言 `X[k] === OPERATORS[k]`（同引用；与 plan Task 8 的 `assert.equal(Object.keys(OPERATORS).length, 36)` 同口径，`plan:1148`）。**不把 41 写进本用例**：41 出现在 plan Task 12A（P3 前置新增 5 个算子后为 41，`plan:1624`），`plan:1712` 明示「TC-25 的 36 口径在 Task 8 出口」。**不再**用「`Record<string, OpSpec>` 命中 1」作判据：`operators.ts:41` 现在就命中 1，该式实现前已绿（旧 D-10） |
| TC-26 | §9.3 P1b-E2 冻结集齐 | 冻结集与 `equivalentTo` 齐备 | 跑模型门 + 正交单测 | 无 equivalentTo 缺证；无实现指纹重复 | `npm run check:model` → `ok` 行 `BAD_ARG` = 0 且 `OP_DUPLICATE` = 0，且 stdout 无含 `.equivalentTo` 的失败行；`node --test src/docgen/models/shared/test/operators-orthogonality.test.ts` → exit 0 |
| TC-27 | §9.3 P2-E1 walker 夹具等价 | 布局表 + walker 已落地 | 跑 walker 单测 | 11 条布局 × 允许/越界 × 参数错全绿 | `node --test src/docgen/models/shared/test/walk.test.ts`（待新建）→ exit 0 |
| TC-28 | §9.3 P2-E2 不接生产数据 | P2 只做旁路 | 检查模型目录改动 | 无改动 | `git diff --stat data/docgen/models/` → 输出为空 |
| TC-29 | §9.3 P3-E1 试点 + 性能（1.5× 基线） | 两席已迁；基线已实测 | 两条 `--check` + 计时 | 两席 exit 0；耗时 ≤ 221 ms（= 实测 × 1.5） | `node src/docgen/builders/cli.ts generate --kind agent --name detective-observer --check` 与 `... --name reviewer-qa --check` → 均 exit 0；`Measure-Command { node src/docgen/builders/cli.ts generate --kind agent --check }` → `TotalMilliseconds` ≤ 221（基线 147 ms × 1.5，`spec:467`）。**容差 20%，与 plan 一致**：基线 147 ms 是 spec 作者本机实测值，执行机须先复测；若与本机 147 ms 相差 > 20%，把实测值写进台账并用「实测值 × 1.5」作阈值（`docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md:99`；与 §1 P-8 同口径） |
| TC-30 | §9.3 P4-E1 按段迁移 | 每段独立批次 | 每段迁移后跑命令 | 两条产物检查 exit 0；改文案批次有基线说明 | `npm run agents:check`、`npm run rules:check` → exit 0；改文案批次的 `npm run check` 中 `baseline-note` 段输出以 `baseline-note ok` 开头（`scripts/check-all.mjs:757`） |

### 4.5 E 组：§7.4 扫描覆盖表逐行

| 编号 | 覆盖（spec 章节） | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-31 | §7.4 行1 `checkCriteria[*].observable`（已扫，保持） | 现实现 `verify/operators.ts:24-37` | 夹具：`checkCriteria.x.observable[0].op='ghostOp'` | 报 `UNKNOWN_OPERATOR` | `node --test src/docgen/models/shared/test/check-doc-nodes.test.mjs` → 断言 findings 含 `checkCriteria.x.observable[0]` 与 `:ghostOp`（该断言实现前应已绿，用于防回归） |
| TC-32 | §7.4 行2 `predicates[*].slots` / `guard` | 同上 | 夹具两处各注一个未登记算子 | 两条 `UNKNOWN_OPERATOR` | 同上 → 断言 findings 计数 = 2 且分别含 `slots[0]`、`guard` |
| TC-33 | §7.4 行3 `outputFormat.checks[*].observable` | 同上 | 夹具注入未登记算子 | 一条 `UNKNOWN_OPERATOR` | 同上 → 断言含 `outputFormat.checks[0].observable` |
| TC-34 | §7.4 行4 `records[*].shape[*].when`（现未扫，P1a 补） | `assertKnownOps` 已扩扫描面 | 同 TC-09 夹具 | 报 `UNKNOWN_OPERATOR` | 同 TC-09 判据；实现前 `assertKnownOps` 返回 `[]` → 必红 |
| TC-35 | §7.4 行5 `seat.description.parts`（旧形态） | `schemaVersion=2` 后走 `walk` | 该席设 `schemaVersion=2` 且 `parts` 内保留字面串 | 报 `PROSE_VALUE`（不再静默通过） | 同 A 组测试文件 → 断言 `PROSE_VALUE:` 前缀；另 `node src/docgen/builders/cli.ts generate --kind agent --name <该席> --check` → 非 0 |
| TC-36 | §7.4 行6 `must/never/outputs/forms`（不要求）+ 覆盖表本身 | 覆盖表已实现为代码常量 | 断言常量条目数；再注入一条表中不存在的路径 | 条目数 = 6（含 2 条「否」行）；注入第 7 类路径时报覆盖缺口 | `node --test scripts/common/checks/check-doc-nodes.test.mjs` → 断言覆盖常量 `length === 6`；注入未知路径后 findings 含 `UNKNOWN_NODE:coverage:` 前缀（`spec:255`/`spec:553`/`spec:352` 三处已统一此码），`exitCodeFor('UNKNOWN_NODE') === 1` |

### 4.6 F 组：§8.4 现状处置（每行一条）

| 编号 | 覆盖（spec 章节） | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-37 | §8.4 行1 `countGte` ≡ `gte`、`countLte` ≡ `lte` | P1b 已执行删除 | 查 rule 侧残留 + 用途量 + 产物 | rule 表无这两个键；5 份 rule 无用量；产物不变 | `node --test src/docgen/models/shared/test/operators.test.ts`（既有文件）→ 断言 `!Object.hasOwn(RULE_OPS,'countGte')` 与 `!Object.hasOwn(RULE_OPS,'countLte')`；两条独立命令各 0 命中：`Select-String -Path data/docgen/models/rules/jsons/*/index.json -Pattern '"op":\s*"countGte"'`、`... -Pattern '"op":\s*"countLte"'`（避免在 PowerShell 正则里用 `\|` 当或）；`npm run rules:baseline:check` → exit 0 |
| TC-38 | §8.4 行2 `empty` 删 → `not(nonEmpty)` | rule 侧有 `not` 组合层 | 查表 + 查用量 | `empty` 不在表内；无用量；产物不变 | 同上单测 → `!Object.hasOwn(RULE_OPS,'empty')`；`Select-String -Path data/docgen/models/rules/jsons/*/index.json -Pattern '"op":\s*"empty"'` → 0 命中；`npm run rules:check` → exit 0 |
| TC-39 | §8.4 行3 `notMatches` 删 → `not(matches)` | 同上 | 查表 + 查用量 | `notMatches` 不在表内；`matches` 用量仍为 1（D-3） | 同上单测 → `!Object.hasOwn(RULE_OPS,'notMatches')`；`Select-String -Path data/docgen/models/rules/jsons/*/index.json -Pattern '"op":\s*"matches"'` → 1 命中 |
| TC-40 | §8.4 行4 `notContains` 暂留（唯一有输出影响） | `evidence-before-conclusion` 在用 | 查表 + 查数据 + 查批次边界 | 算子仍在；该规则仍用它；删除批次单独且路径落白名单 | `Select-String -Path data/docgen/models/rules/jsons/evidence-before-conclusion/index.json -Pattern '"op":\s*"notContains"'` → 1 命中（`:25`）；该批提交的 `git diff --name-only HEAD~1` 行全部属于 `data/docgen/models/rules/jsons/evidence-before-conclusion/`、`output/rules/evidence-before-conclusion.md`、`docs/devworkflows/` 三者之一 |
| TC-41 | §8.4 行5 `coversAll` / `setSubset` 方向可互换 | 保留 `coversAll` | 查表 + 查等价声明 | `setSubset` 标 `equivalentTo` 且 reason 非空、cases 指向存在冻结集 | `node --test src/docgen/models/shared/test/operators-orthogonality.test.ts` → 断言 `OPERATORS.setSubset.equivalentTo.reason.trim() !== ''` 且 cases 键存在于 `operator-cases.json`；`npm run check:model` → 无 `BAD_ARG` 含 `setSubset.equivalentTo` 的行 |
| TC-42 | §8.4 行6 `textMatches` 名实不符 | 二选一在 P1b 定 | 分支 A 改名；分支 B 补真实现 | A：旧 id 消失、新 id 在位；B：参数含 `pattern` 且判定读它 | A：`Select-String -Path src/docgen -Pattern 'textMatches'` → 0 命中，且 `Object.hasOwn(AGENT_OPS,'reviewVerdictWord')` 为真；B：注册表该项 `args` 含 `pattern` 且单测断言同一文本对两个不同 `pattern` 得不同结果。**现状**：`src/docgen/registry/families/operator.ts:33` 的 `textMatches: ['ofRef']` 不含 `pattern` |
| TC-43 | §8.4 行7 跨族同名 `countGte` / §7.3:323 索引家族退役 | rule 侧已删（TC-37）；`AGENT_PARAMS` 已删、索引不再输出 `mode` | 查表 + 查索引唯一性 + 查索引键 | 只剩 agent 侧一份；索引无重复 id 且无 `mode` 键 | `Select-String -Path src/docgen/models/shared/operators.ts -Pattern 'countGte'` → 1 命中（`AGENT_OPS` 内）；`Select-String -Path src/docgen/registry/families/operator.ts -Pattern 'AGENT_PARAMS'` → 0 命中；`npm run index:check` → exit 0；`Select-String -Path output/registry/index.json -Pattern '"mode"'` → 0 命中（`spec:323`） |
| TC-44 | §8.4 行8 跨族共用 `eq` / §8.5:431 边界 | — | 查 family + 查数据（含共享层）+ 查产物 | `eq` 为 `family:'both'`；各席 `index.json` 3 处与 `_shared.json` 6 处用法都不变；产物与基线不变 | 单测断言 `OPERATORS.eq.family === 'both'`；`Select-String -Path data/docgen/models/agents/jsons/*/index.json -Pattern '"op":\s*"eq"'` → 3 命中（D-4）；`Select-String -Path data/docgen/models/agents/jsons/_shared.json -Pattern '"op":\s*"eq"'` → 6 命中（D-5，`spec:431` 明确这 6 处不改）；`npm run agents:baseline:check` → exit 0 |
| TC-45 | §8.4 行9 内部带控制流 `whenEq` / `whenEmpty` | — | 查 context + 注入同分支双表达 | 两者 `context='flow'`；同一 criterion 内 flow 算子与 `guard` 并存即 `OP_DUPLICATE` | 单测断言 `OPERATORS.whenEq.context === 'flow'` 且 `whenEmpty.context === 'flow'`；夹具注入同分支双表达 → findings 含 `OP_DUPLICATE:` 且同时含该 flow 算子 id 与 `guard` |
| TC-46 | §8.4 行10 四个否定对暂留 | agent 无 `not` 组合层 | 查存在性 + 查等价声明 | 四个仍在表内，且各自 `equivalentTo.reason` 非空 | 单测断言四个 id 均 `Object.hasOwn(OPERATORS, id)`；每个 `equivalentTo.reason.trim() !== ''`；`npm run check:model` → 无对应 `BAD_ARG` 行 |

### 4.7 G 组：§5.1 `schemaVersion` 与 `DUAL_SOURCE`

| 编号 | 覆盖（spec 章节） | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-47 | §5.1 值 `1`（缺省） | 18 席现均无 `schemaVersion` | 跑两条产物检查 | 走旧段实现，输出不变 | `npm run agents:check`、`npm run agents:baseline:check` → 均 exit 0；`Select-String -Path data/docgen/models/agents/jsons/*/index.json -Pattern '"schemaVersion"'` → 0 命中（缺省态基线） |
| TC-48 | §5.1 值 `2` | walker 已落地 | 试点席设 2，跑逐字节检查 + 计数 walk 调用 | 走 walk 一次遍历，产物一致 | `node src/docgen/builders/cli.ts generate --kind agent --name detective-observer --check` → exit 0；单测断言该席渲染过程中 `walk` 被调用次数 ≥ 1 且渲染入口只有 `renderModel`（`src/docgen/infra/render.ts:54`） |
| TC-49 | §5.1:212 未知版本 / §6.2:272 | 码已登记 | 夹具设 `schemaVersion: 3` | 不兜底走 v1；报 `UNKNOWN_VERSION:3`，退出 1 | A 组测试文件 → 断言 findings 首条以 `UNKNOWN_VERSION:3` 开头；`exitCodeFor('UNKNOWN_VERSION') === 1`；`Select-String -Path src/docgen/builders/cli/exitCodes.ts -Pattern 'UNKNOWN_VERSION'` → 1 命中（码名不得写成 `UNKNOWN_NODE`，`spec:272`/H-17） |
| TC-50 | §5.1:200 双源 | 同 TC-08 判定式（`parts` + `layout`/`children`） | 同 TC-08 | `DUAL_SOURCE`，退出 1 | 同 TC-08 判据（甲、乙红；只有 `node` 的丙不红） |
| TC-51 | §5.1:215 分流点唯一 + 同批并存 | 一席 v1、一席 v2 | 全仓检查 + 读次数计数 | 全绿；一次渲染只读 `schemaVersion` ≤ 1 次；`walk` 内不读 | `npm run check` → exit 0；单测用 `Object.defineProperty(model,'schemaVersion',{get(){reads++;return 2}})` 包住渲染，断言 `reads <= 1`；再直接调用 `walk(node,ctx)` 断言 `reads === 0`（`spec:215`：「`walk` 之外不得再读该键」） |

### 4.8 H 组：§5.3 回滚

| 编号 | 覆盖（spec 章节） | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-52 | §5.3 批次回滚 | 每批一次提交 | 对某批做一次 `git revert`，再跑检查 | 只回退该批；工作区干净；检查全绿 | `git revert --no-edit <该批 sha>` 后：`git status --short` → 空；`npm run check` → exit 0；`git log --oneline -1` 的标题以 `Revert` 开头 |
| TC-53 | §5.3:236 算子别名表（只登记「已消失且有后继」） | `operator-aliases.json`（待新建）已建；P1b 已删 rule 侧 `countGte`/`countLte` 与 `empty`/`notMatches` | 查键集合 + 查方向 + 查可解析 | 键只含「已消失且有后继」的 id：`countLte` 在；`countGte`（同名仍在 agent 表）、`empty`/`notMatches`（无后继，组合改写）都不在 | `node --test src/docgen/models/shared/test/operators-orthogonality.test.ts` → 五条断言：①`aliases.countLte === 'lte'`；②`!Object.hasOwn(aliases,'countGte')`（同名仍在表内，`spec:236`）；③`!Object.hasOwn(aliases,'empty')` 且 `!Object.hasOwn(aliases,'notMatches')`（无后继，只在 §8.4 留档，H-24）；④每个键满足 `!Object.hasOwn(OPERATORS, key)`；⑤每个值满足 `Object.hasOwn(OPERATORS, value)`，且不存在 `aliases[aliases[k]]` 反向链 |
| TC-54 | §5.3 单席回滚（P4 之前） | 试点席 `schemaVersion=2`，v1 分支仍在 | 把该席改回 1，不碰代码 | 该席产物与旧卡一致，其它席不受影响 | 改回后：`node src/docgen/builders/cli.ts generate --kind agent --name detective-observer --check` → exit 0；`git diff --name-only` → 只 1 个文件（该席 `index.json`） |
| TC-55 | §5.3 产物回滚 | 生成物不入 git | 删 `output/agents/*.md` 后重生成 | 产物可由命令复原，且不产生 git 改动 | `npm run agents:generate` → exit 0；`git status --short output/` → 空（用 `agents:generate`，按 `package.json:29`，不臆造 `generate` 命令） |

### 4.9 I 组：§4.4 参数 schema 的每种类型与每个错误码

统一前置：参数 schema 语言已落地为 `ArgSpec`；校验入口接受内存对象（不读盘）。判据文件统一为 `scripts/common/checks/check-doc-nodes.test.mjs`（待新建）。

| 编号 | 覆盖（spec 章节） | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-56 | §4.4 `string` | 声明 `{type:'string',required:true}` | 注入 `42` / `'ok'` 两例 | 前者 `BAD_ARG`，后者通过 | 断言 `findings.length === 1` 且前缀 `BAD_ARG:` |
| TC-57 | §4.4 `number` | `{type:'number'}` | 注入 `'3'`（字符串）/ `3` | 前者 `BAD_ARG`，后者通过 | 同上（字符串不做隐式转换） |
| TC-58 | §4.4 `boolean` | `{type:'boolean'}` | 注入 `'true'` / `true` | 前者 `BAD_ARG`，后者通过 | 同上 |
| TC-59 | §4.4 `string[]` | `{type:'string[]'}` | 注入 `[1]` / `['a']` | 前者 `BAD_ARG`，后者通过 | 同上 |
| TC-60 | §4.4 `number[]` | `{type:'number[]'}` | 注入 `['1']` / `[1]` | 前者 `BAD_ARG`，后者通过 | 同上 |
| TC-61 | §4.4 `enum` 合法 | `{type:'enum',of:['a','b']}` | 注入 `'a'` | 通过 | 断言 `findings.length === 0` |
| TC-62 | §4.4 `enum` 越界 | 同上 | 注入 `'c'` | `BAD_ARG` | 断言前缀 `BAD_ARG:` 且文本含 `'c'` |
| TC-63 | §4.4:194-198 `ref` 合法（5 个 namespace + 段数） | 各登记表可取：席 id `speaker`（`data/docgen/models/agents/jsons/_shared.json:1523`）、trigger id `behavior-check`（`data/docgen/models/agents/jsons/detective-observer/index.json:10`）、动作 key `verify`（`data/docgen/models/agents/jsons/_shared.json:1345`） | 每个 namespace 各注入一条合法样本，且段数合规 | 5 条全部通过：`trigger`/`seat`/`duty`/`record` 两段式、`shared` 三段式 | 断言 `findings.length === 0`；样本固定为 `trigger.behavior-check`、`seat.speaker`、`duty.<该模型首个 dutyId>`、`record.<该模型首个 recordId>`、`shared.actions.verify`（与 spec 现示例一致，`spec:196`）。附：`actions` 表实有 key 见 `_shared.json:1344-1356`（`verify`/`summarize`/…），`speaker` 属 `schedules`（`:1522-1524`）——示例不得写 `shared.actions.schedule`（R-2 已闭环） |
| TC-64 | §4.4 `ref` 命名空间越界 | 声明 `{type:'ref',namespace:'seat'}` | 注入 `'trigger.timing'` | `BAD_ARG`（不静默取空） | 断言前缀 `BAD_ARG:` 且文本含 `trigger` |
| TC-65 | §4.4 `ref` 第二段不是登记实体 id | 同上 | 注入 `'seat.ghost'` | `BAD_ARG` | 断言前缀 `BAD_ARG:` 且文本含 `seat.ghost` |
| TC-66 | §4.4 `args` 嵌套 | `{type:'args'}` 指向子 schema | 在子 schema 内注入类型错 | 递归校验生效：报在子键路径上 | 断言 findings 含 `.then.` 与 `.by` 这类子路径片段（`whenEq.then` 形态） |
| TC-67 | §4.4 `op` 参数位 | `{type:'op'}` | 注入未登记算子 id | `UNKNOWN_OPERATOR`（不是 `BAD_ARG`） | 断言前缀 `UNKNOWN_OPERATOR:` 且 `exitCodeFor('UNKNOWN_OPERATOR') === 1`（`exitCodes.ts:21` 已登记） |
| TC-68 | §4.4 未声明键 | schema 只声明 `by` / `do` | 注入第三个键 `extra` | `UNKNOWN_KEY`（不新造码） | 断言前缀 `UNKNOWN_KEY:` 且 `exitCodeFor('UNKNOWN_KEY') === 1` |
| TC-69 | §4.4:202 必填缺失 | `{type:'string',required:true}` | 缺该键 | 固定 `BAD_ARG:<path>.<key>:missing`；新门**不得**产出 `Schema` | 断言 findings 首条匹配 `/^BAD_ARG:.+\.[^.:]+:missing$/`；断言 `findings.every(f => !f.startsWith('Schema'))`；`exitCodeFor('BAD_ARG') === 1`（`spec:202` + `spec:276`「新门不产出 `Schema`」） |

### 4.10 J 组：§7.1 / §7.2 布局表与组合许可

| 编号 | 覆盖（spec 章节） | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-70 | §7.2 首批 11 条 + §4.3:134-142 五档 | `layouts.ts`（待新建）已落地 | 断言表条目、字段与档位取值 | 11 条且 id 集合与 §7.2 逐字一致；每条有 `props` / `children` / `render`；`children` 只取五档之一 | `node --test src/docgen/models/shared/test/walk.test.ts` → 断言 `Object.keys(LAYOUTS).sort()` 等于 `['cell','doc','frontmatter','list','not-for','para','row','section','sentence','table','term']`；逐条断言 `['none','inline','each','block'].includes(c) || ('only' in c)`；定点断言 `LAYOUTS.doc.children==='block'`、`LAYOUTS.list.children==='each'`、`LAYOUTS.term.children==='none'`、`LAYOUTS.table.children.only` 深等于 `['row']` |
| TC-71 | §7.2 每条布局的合法子节点（按三档白名单） | 同 TC-70；`InlineNode` / `BlockNode` 联合类型已落地（`spec:141-142`） | 11 条布局各给 1 条**档位内**的合法夹具 | 11 条全部渲染成功、findings 为空 | 同上 → 11 组夹具逐条 `findings.length === 0` 且返回串非空：`doc`⊃`section`；`section`⊃`para`；`para`⊃`sentence`+`term`；`list`⊃`sentence`；`table`⊃`row`；`row`⊃`cell`；`cell`⊃`term`；`frontmatter` 无子；`term` 无子；`sentence`⊃逻辑节点；`not-for`⊃逻辑节点。注：`row`/`cell` 不在 `BlockNode`/`InlineNode` 并集里，靠 `{only}` 白名单放行——用例需显式覆盖这两条「只经 `only` 可达」的路径 |
| TC-72 | §7.1 D2 文本节点 | `term` 只接受词表 id | 注入 `{layout:'term',props:{id:'不存在的词'}}` 与 `{layout:'term',props:{text:'由'}}` | 前者 `BAD_ARG`；后者 `UNKNOWN_KEY`（只许 `id`/`table`） | 同上 → 两条断言分别以 `BAD_ARG:`、`UNKNOWN_KEY:` 开头 |
| TC-73 | §7.2:307 `list` 的 `each` 档 | 分隔符由实现给；`list.children === 'each'` | 3 项夹具，断言输出行数与前缀；再断言档位取值 | 输出 3 行，每行以 `- ` 开头；数据里不出现 `joiner`；`children` 取值为 `each` | `node --test src/docgen/models/shared/test/walk.test.ts` → 断言 `LAYOUTS.list.children === 'each'`、`out.split('\n').length === 3`、每行 `startsWith('- ')`；越界与「each vs inline 的区别」由 TC-87 判 |
| TC-74 | §7.2:311 `frontmatter` 的 `fields` | `props.fields` 的类型为 §4.4 新增的 `fields` | 断言 props schema；注入 2 个字段 | `frontmatter.children === 'none'`；`props.fields.type === 'fields'`；输出 YAML 头 2 行 | `node --test src/docgen/models/shared/test/walk.test.ts` → 断言上述两个取值 + 输出以 `---` 起止且含 2 个 `key:`；`fields` 的类型校验（key 必填、op 递归）由 TC-86 判 |
| TC-75 | §7.1 D1 嵌套方向 | 逻辑节点 children 只许逻辑 | 夹具 `{op:'nonEmpty',children:[{layout:'para'}]}` | `UNKNOWN_NODE` | 同上 → 断言前缀 `UNKNOWN_NODE:` 且文本含 `children` |

### 4.11 K 组：§10 四个测试落点

| 编号 | 覆盖（spec 章节） | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-76 | §10 结构门落点 + 两种 `ok` 行 + 接线插入点 | `check-doc-nodes.mjs` 已接入 | 查门存在、接线**顺序**、首行格式 | 门文件在；`doc-nodes` 的 `runCheck` 位于 `skill-single-source` 之后、`exec-submissions` 之前；首行与 `spec:485` 逐字一致 | `Test-Path scripts/common/checks/check-doc-nodes.mjs` → True；`Select-String -Path scripts/check-all.mjs -Pattern "runCheck\('doc-nodes'"` → 1 命中；顺序断言（不用绝对行号，抗行号漂移）：该命中行号 > `runCheck('skill-single-source'` 的行号 且 < `runCheck('exec-submissions'` 的行号（`spec:526`：锚 `:751-772`，插入点 `:765` 之后、`:767` 之前）；`node scripts/common/checks/check-doc-nodes.mjs` → exit 0 且首行匹配 TC-11 的全量正则（`check-all.mjs:746` 的 `okRe` 要求首行可匹配） |
| TC-77 | §10 语义单测落点 | 每个判定算子有正反例 | 跑语义单测 | 每个 `kind:'judge'` 的算子至少 1 正 1 反 | `node --test src/docgen/models/shared/test/operators-semantics.test.ts`（待新建）→ exit 0；文件内含「按算子 id 遍历、断言正反各 ≥1」的计数断言；算子总数按阶段取 40（P1a）或 `OPERATORS` 的长度（P1b 后 36），不硬编码 |
| TC-78 | §10 正交单测落点 | 正交门已落地 | 跑正交单测 | 判据 1～7 各有断言块 | `node --test src/docgen/models/shared/test/operators-orthogonality.test.ts`（待新建）→ exit 0；断言覆盖 TC-07、TC-41、TC-46、TC-83、TC-84 的断言块均存在 |
| TC-79 | §10 walker 单测落点 | walker 已落地 | 跑 walker 单测 | 11 布局 × 许可/越界 × 参数错三类断言齐 | `node --test src/docgen/models/shared/test/walk.test.ts`（待新建）→ exit 0 |
| TC-80 | §10 注入台账落点 | 十类注入各跑过一次（TC-01～TC-10）+ F-12/F-13（TC-81/TC-82） | 查台账文件 | 12 类逐条留痕，含「注入前红 / 修复后绿」两次结果 | `docs/devworkflows/<任务>/gate-record.md` 存在；分三条独立命令统计命中行数：`(Select-String -Path docs/devworkflows -Pattern 'UNKNOWN_LAYOUT' -Recurse).Count`、`(Select-String -Path docs/devworkflows -Pattern 'DUAL_SOURCE' -Recurse).Count`、`(Select-String -Path docs/devworkflows -Pattern 'OP_DUPLICATE' -Recurse).Count` 三者**均 ≥ 1**（PowerShell 正则里 `\|` 是字面竖线、不是「或」，故拆成三条；要或才写 `A|B`）；`npm run check` 中 `baseline-note` 段以 `baseline-note ok` 开头 |

### 4.12 L 组：第 2 轮新增（F-12 / F-13 / §8.3 判据 6–8 / `fields` / `each` / P4 后回滚）

| 编号 | 覆盖（spec 章节） | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-81 | §6.1 F-13 门扫描 0 个模型 / §10:494 | 门已落地 | 单测传空模型数组；CLI 用 `--root` 指向空临时目录 | 门自身报「扫描 0 个模型（判据失能）」并 exit 1 | 单测：`scanDocNodes({})` 或 `scanDocNodes([])` → 返回的 findings 含以 `扫描 0 个模型` 开头的字符串（不是静默 ok）；CLI：`node scripts/common/checks/check-doc-nodes.mjs --root tmp/empty-doc-nodes` → **exit 1** 且 stderr 首行含 `扫描 0 个模型（判据失能）`。若门不支持 `--root`，则改在单测层断言（口径以 `spec:494` 为准，实施时二者择一并在台账写明） |
| TC-82 | §6.1 F-12 / §2.1:61 `ops:freeze`（待新建） | `package.json` 已有 `ops:freeze` 脚本；`operator-cases.json` 已冻结 | 断言脚本存在；重算指纹并比对 | 脚本存在；指纹一致时 exit 0；篡改一条 case 后 exit 1 | `npm run ops:freeze` → exit 0 且 stdout 含指纹行（`sha256:` 前缀）；`Select-String -Path package.json -Pattern '"ops:freeze"'` → 1 命中；把 `operator-cases.json` 的一条 case 改值（在 `tmp/` 副本上）后重跑 → exit 1 且报 `BAD_ARG`（与 TC-10 同族失败面） |
| TC-83 | §8.3:376 判据 6 实现指纹 | 正交门已落地 | 注册两个 `judge` 函数体逐字相同、`form` 不同的算子 | 报 `OP_DUPLICATE`（第 1 条抓不到，第 6 条抓得到） | `node --test src/docgen/models/shared/test/operators-orthogonality.test.ts` → 构造 `const dup = (v,a)=>(v===a.value)`，两个算子共用该引用但 `form` 不同，断言 findings 含 `OP_DUPLICATE:` 且同时含两者 id；反向断言：两个 `judge` 仅格式化不同（多一行空行/换行）时**不得**报（指纹只能抓逐字相同，`spec:532`） |
| TC-84 | §8.3:377 判据 7 `form` 一对一 | `form` 人工登记 | 查 `form → render` 一对一；构造「同形不同 id」 | 一个 `form` 只对应一个 `render`；改 render 必须改 form id | 单测：遍历 `OPERATORS`，断言 `form` 值到 `render` 引用的映射无「一个 form 对两个不同 render」也无「两个 form 对同一 render」（同一 form 允许对多个算子，但不允许对多个不同 render 实现）；注入「复制 render 但另起 form id」的夹具 → 断言门报红（判据 1 或 7 之一，记录实际码） |
| TC-85 | §8.3:393 判据 8 observable 只许 judge | P1a 字段已齐 | 在 `checkCriteria[*].observable` 放一个 `kind:'text'` 算子 | `BAD_ARG:<path>:text-op` | A 组测试文件 → 断言 findings 匹配 `/^BAD_ARG:.+:text-op$/`；同一夹具放到布局位（如 `dispatch` 的 children）**不得**报（判据 8 只管 4 条 observable 路径，`spec:393`）；`exitCodeFor('BAD_ARG') === 1` |
| TC-86 | §4.4:187 `fields` 类型 | `frontmatter` 的 `props.fields` 声明为 `{type:'fields'}` | 注入三种：①缺 `key`；②`key` 非字符串；③`op` 内嵌一个类型错的算子参数 | ①`BAD_ARG:<path>.fields[i].key:missing`；②`BAD_ARG:…key`；③递归到 `op` 子键报错 | 断言三条 findings 各自匹配 `/^BAD_ARG:.+\.fields\[\d+\]\.key/`（①②）与含 `.fields[0].op` 的子路径（③）；合法样本（`key` + 合法 `op`）时 `findings.length === 0` |
| TC-87 | §4.3:136-142 三档白名单 / §7.2:321 `each` | `list.children==='each'`；`table.children={only:['row']}`；`InlineNode`/`BlockNode` 已落地 | 四组夹具：甲 `list`(each)+2×`sentence`；乙 `list`(each)+`table`；丙 `doc`(block)+`sentence`；丁 `para`(inline)+`table` | 甲通过且输出 2 行；乙、丙、丁均 `UNKNOWN_NODE` | `node --test src/docgen/models/shared/test/walk.test.ts` → 甲 `findings.length===0` 且 `out.split('\n').length===2`；乙/丙/丁各自的 findings 首条以 `UNKNOWN_NODE:` 开头，且文本含对应的父布局 id 与 `children`。附：同一 3 项夹具下 `each` 输出 3 行、`inline` 输出 1 行，记录该差异作为档位语义证据（`spec:134`） |
| TC-88 | §5.3:238 P4 之后无单席回滚 | P4 完成，`schemaVersion=1` 分支已删 | 查 v1 分支确已删；确认只剩批次手段 | v1 分支不存在；单席改 1 不再生效；只能用批次 revert | `Select-String -Path src/docgen -Pattern 'schemaVersion\s*===\s*1' -Recurse` → 0 命中；对某席写 `schemaVersion: 1` 后 `node src/docgen/builders/cli.ts generate --kind agent --name <该席> --check` → **exit ≠ 0**（`schemaVersion` 只接受 2，`spec:212` 的未知值档报 `UNKNOWN_VERSION`）；`git revert --no-edit <该段迁移 sha>` → `npm run check` exit 0 |
| TC-89 | §4.4:198 ref 段数不符 | `shared` 是唯一三段式（`spec:196`）；其余命名空间两段式（`spec:197`） | 注入两条段数错的样本：①`shared.verify`（两段，缺表名）；②`seat.a.b`（三段，seat 只两段） | 两条都报 `BAD_ARG`（不静默取空） | A 组测试文件 → 两条 findings 均以 `BAD_ARG:` 开头，且分别含 `shared.verify` 与 `seat.a.b`；`exitCodeFor('BAD_ARG') === 1`。注：段数判定须先于「实体是否登记」判定，否则 ① 会被当成「实体不存在」——同属 `BAD_ARG`，但错误文本须能区分（`spec:198` 未要求分文本，落实时二者皆可，台账记实际选择） |

## 5 实现前红台账（用例必须在实现落地之前失败）

| 用例 | 实现前状态（可观察） | 为什么会红 | 变绿的条件 |
|---|---|---|---|
| TC-01～TC-06、TC-08、TC-72、TC-75、TC-81、TC-85、TC-86、TC-89 | `node --test scripts/common/checks/check-doc-nodes.test.mjs` 报文件不存在（exit 1） | 新门与其单测尚未创建 | 门落地且断言块通过 |
| TC-27、TC-70、TC-71、TC-73、TC-79、TC-87 | `node --test src/docgen/models/shared/test/walk.test.ts` 报文件不存在 | walker 与布局表尚未创建（`layouts.ts` 待新建） | 11 条布局 + 三档白名单落地且断言块通过 |
| TC-07、TC-26、TC-41、TC-53（别名表）、TC-78、TC-83、TC-84 | `node --test .../operators-orthogonality.test.ts` 报文件不存在 | 正交单测与别名表尚未创建 | 正交门落地；别名表落地 |
| TC-09、TC-34 | `assertKnownOps({records:{a:{shape:[{when:{op:'ghostOp'}}]}}})` 返回 `[]` | 现扫描面只有 4 条路径（D-8），不含 `records[*].shape[*].when`；生效时点 P1a 之后（`spec:255`） | 扫描面补 `records[*].shape[*].when` |
| TC-10（冻结集缺失） | `operator-cases.json` 不存在（`Test-Path` 为 False） | 冻结集未建 | 冻结集落地且指纹一致 |
| TC-82（F-12 `ops:freeze`） | `npm run ops:freeze` 报 `Missing script: "ops:freeze"`（`package.json:5-47` 无该脚本） | 脚本待新建（`spec:61`） | 脚本落地且指纹可重算 |
| TC-81（F-13 零模型） | 门文件不存在；`check-model-values` 对空扫描的口径可参照（`scripts/common/checks/check-model-values.mjs:109-112` 输出 `扫描 0 个模型（判据失能）` 并 return 1） | 新门未落地，且需复刻同一口径（`spec:259`/`:494`） | 门对 0 模型 exit 1 |
| TC-11、TC-12、TC-13、TC-16、TC-18、TC-23、TC-26 | `npm run check:model` 的 `ok` 行是 `check-model-values ok（…）`，不含 `NODE_TEXT_LEAK` 等 7 个键 → TC-11 的全量正则与 TC-18 的逐席正则都不匹配 | `check:model` 现只跑 `check-model-values`（`package.json:16`），聚合第二条命令未接（`spec:482`） | 聚合门落地且 `ok` 行符合 `spec:485`/`spec:491` |
| TC-14（单一 walk） | `Select-String -Path src/docgen -Pattern 'function walk\(' -Recurse` 命中 0（D-9） | walker 未写 | 恰好 1 处命中且位于 `src/docgen/models/shared/` |
| TC-22、TC-77 | 注册表单测文件不存在 | 新单测未建 | 40 个算子字段齐备（P1a 时点） |
| TC-25（P1b-E1） | 既有 `operators.test.ts` 现在**能跑过**，但断言的是 18 / 22（`:12`、`:20`），不是 36 / 14 / 22 → TC-25 的断言在现文件上必失败 | 判据按 P1b 口径写（36/14/22 + 同引用），现文件未改 | 按 `spec:338` 改为派生断言且 P1b 删除完成 |
| TC-31～TC-33 | 现状应已绿 | 属防回归断言，不是新失败面 | 保持绿；若变红说明扫描面被破坏 |
| TC-49、TC-51、TC-88（P4 后） | `UNKNOWN_VERSION` 不在 `exitCodes.ts:3-36`；`schemaVersion` 读取点尚未收敛到 `render.ts`；`schemaVersion === 1` 分支仍存在 | 码未登记、分流点未收敛、P4 未完成 | 码登记 + 分流点唯一；TC-88 只能在 P4 完成后执行，P4 之前记「未就绪」而非通过 |

## 6 给开发的建议（spec 评审意见，双向互审的一侧）

> 锚格式：`spec:行号` 指本 spec，其余按仓库相对路径。前两轮的 23 条（S-01～S-23）见 §6.1，均已闭环；第 3 轮新记的 2 条（R-1、R-2）经复核 spec 已改，见 §6.2；未决项见 §6.3（全过、无问题）。本版所有 `spec:行号` 已按 spec 最新版重新核过行号（rev.3 起 spec 正文有增行）。

### 6.1 前两轮 23 条的闭环核验（S-01～S-23）

| # | 一句话标题 | spec 落地锚 | 验收用例 | 核验结论 |
|---|---|---|---|---|
| S-01 | `render.ts` 锚越界 | `spec:215`（锚改 `:54-77` + 分流点唯一）、`spec:520`（依据锚表同步）；实测 `renderModel` 在 `src/docgen/infra/render.ts:54`、`renderModelFrom` 在 `:65` | TC-51 | 闭环 |
| S-02 | 三个码没有码表行 | `spec:212`（`UNKNOWN_VERSION` 独立码）、`spec:255`（`UNKNOWN_NODE:coverage:<path>`）、`spec:276`（新门不产出 `Schema`） | TC-49、TC-36、TC-69 | 闭环 |
| S-03 | 未扫路径负例时点未定 | `spec:255`（F-9 加「生效时点：P1a 之后」） | TC-09、TC-34 | 闭环 |
| S-04 | `list` 的「每项一条」无法表达 | `spec:136`（`children` 加 `each`）、`spec:321`（`list` 用 `each`） | TC-73、TC-87 | 闭环（白名单补充见 S-23） |
| S-05 | `frontmatter.fields` 无类型 | `spec:178`（`ArgType` 加 `fields`）、`spec:201`（key 必填 + op 递归） | TC-86、TC-74 | 闭环 |
| S-06 | 三维门抓不到 `countGte` ≡ `gte` | `spec:391`（判据 6 实现指纹）、`spec:392`（判据 7 form→render 一对一） | TC-83、TC-84 | 闭环（指纹仍只抓逐字相同，边界见 S-20） |
| S-07 | P1a-E1 可被「全标 text」平凡满足 | `spec:389`（`textReason` 三值枚举）、`spec:393`（判据 8 observable 只许 judge）、`spec:460`（P1a-E1 双判据） | TC-22、TC-85 | 闭环 |
| S-08 | `npm run ops:freeze` 不存在 | `spec:61`（列入 §2.1 待新建）、`spec:258`（F-12 修法） | TC-82 | 闭环 |
| S-09 | 性能判据换命令且无基线 | `spec:467`（`generate --kind agent --check`，147 ms → ≤ 221 ms）；容差 20% 见 `docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md:99` | TC-29 | 闭环（147 ms 是作者本机值，执行机需复测；容差口径见 §1 P-8） |
| S-10 | `DUAL_SOURCE` 判定字段名未定义 | `spec:172`（判定式写死：含 `parts` 且含 `layout`/`children`）、`spec:214` | TC-08、TC-50 | 闭环 |
| S-11 | `eq` 取数漏 `_shared.json` | `spec:427`（取数加共享层）、`spec:431`（边界说明） | TC-44 | 闭环 |
| S-12 | `countGte` 别名表方向矛盾 | `spec:236`（只登记「已消失且有后继」）；无后继见 S-17 | TC-53 | 闭环 |
| S-13 | P1b 判据与既有单测互相打脸 | `spec:336`（36/14/22）、`spec:338`（连带改 `operators.test.ts:12/15/20`）、`spec:463`（E1 改观察方式） | TC-25、TC-22 | 闭环 |
| S-14 | PRD 的 `by:"seat.schedule"` 自相矛盾 | `spec:194-198`（ref 第二段是登记实体 id）、`spec:198`（更正为 `seat.speaker`） | TC-63、TC-65、TC-19 | 闭环（段数写死见 S-22；示例 key 见 R-2） |
| S-15 | P4 后单席回滚无手段 | `spec:238`（补「P4 之后无单席手段，只能按批次 revert」） | TC-88 | 闭环 |
| S-16 | 索引家族 `AGENT_PARAMS` / `mode` 未退役 | `spec:337`（P1a 删 `AGENT_PARAMS`；P1b 不再输出 `mode`） | TC-43 | 闭环 |
| S-17 | `empty` / `notMatches` 删除后无新 id，别名表无处可写 | `spec:236`（只登记「已消失**且有后继**」；无后继者只在 §8.4 留档）、H-24（`spec:586`） | TC-53 | 闭环 |
| S-18 | §6.4 的「双源」注入行仍写 `description.node` | `spec:298`（注入改为「同时含 `parts` 与 `layout`/`children`」）、与 `spec:172` 判定式一致 | TC-08 | 闭环 |
| S-19 | `--model <id>` 子集输出没有样本行 | `spec:488-492`（逐席样本行，`model=<id>` 后无斜杠） | TC-18 | 闭环 |
| S-20 | 判据 6 指纹只抓逐字相同，语义等价无门禁 | `spec:395`（能力边界段：只判结构重复）、`spec:441`（A-3 口径改「无未声明重复」） | TC-13、TC-83、TC-41 | 闭环（边界已写明，门不再被误读为「语义已证」） |
| S-21 | 接线锚差 7 行，插入点未指定 | `spec:526`（锚 `scripts/check-all.mjs:751-772`，插入点 `:765` 之后、`:767` 之前） | TC-76 | 闭环（用例改用「文本顺序」断言，抗行号漂移） |
| S-22 | `shared` 三段式与两段式表述不一致 | `spec:194-198`（`shared` 唯一三段式，其余两段；段数不符即 `BAD_ARG`）、H-23（`spec:585`） | TC-63、TC-64、TC-65、TC-89 | 闭环（示例 key 见 R-2，已由 spec 改为 `shared.actions.verify`） |
| S-23 | `each` 档是否隐含子节点类型白名单 | `spec:135-142`（`inline`/`each` 只收行内节点，`block` 只收块节点；`InlineNode`/`BlockNode` 联合类型）、H-22（`spec:584`） | TC-70、TC-71、TC-87 | 闭环（`list` 挂 `table` 判 `UNKNOWN_NODE`，已写入 TC-87 乙） |

### 6.2 第 3 轮 2 条已闭环（R-1、R-2，spec 已改）

> 这两条原记为本席第 3 轮的「spec 内部残留」。审计 Rev.2 指出 spec 最新版已消解，本席按最新 spec 复核后确认，状态由「待裁」改为「已闭环（spec 已改）」；**结论保留**：码名用 `UNKNOWN_NODE:coverage:<path>`、`shared` 三段示例用真实 key。历史条目不删，只改状态与措辞。

| # | 一句话标题 | spec 落地锚（复核） | 结论（保留） | 验收用例 | 状态 |
|---|---|---|---|---|---|
| R-1 | `unknownCoverage` 与 `UNKNOWN_NODE:coverage:<path>` 并存 | `spec:352`（§7.4 末句已改为「否则报 `UNKNOWN_NODE:coverage:<path>`（与 F-9 同码；`unknownCoverage` 不是码）」）；另见 F-9（`spec:255`）、§12.2（`spec:553`） | 码名统一用 **`UNKNOWN_NODE:coverage:<path>`**；`unknownCoverage` 不是码（若误产出会被 `cli.ts:552-555` 兜底成 exit 2，与 F-9 的 exit 1 冲突） | TC-36 | **已闭环（spec 已改）** |
| R-2 | `shared.actions.schedule` 这个示例自相矛盾 | `spec:196`（示例已改为 `shared.actions.verify`，并写明 `actions` 表实有 `verify`/`summarize`/…、`schedules` 表实有 `speaker`，「`schedule` 本身不是任何表里的 key」）；判据见 `spec:198` | `shared` 三段示例一律用**真实 key**（`shared.actions.verify` 或 `shared.schedules.speaker`）；实有 key 见 `data/docgen/models/agents/jsons/_shared.json:1344-1356`（`actions`）与 `:1522-1524`（`schedules`） | TC-63、TC-89 | **已闭环（spec 已改）** |

### 6.3 未决问题

全过、无问题（0 条）。前两轮 23 条（S-01～S-23）见 §6.1，第 3 轮 2 条（R-1、R-2）见 §6.2，均已闭环；截至本版未发现新的未决项。

## 7 附录：本文件自查表

| # | 检查项 | 结论 | 依据 |
|---|---|---|---|
| 1 | 依据锚计数 ≥ 2 且来自 ≥ 2 个不同文件 | 成立（引用 `package.json`、`operators.ts`、`check-all.mjs`、`check-model-values.mjs`、`check-waivers.mjs`、`exitCodes.ts`、`cli.ts`、`verify/operators.ts`、`render.ts`、`families/operator.ts`、`operators.test.ts`、`waivers.json`、`detective-observer/index.json`、`_shared.json`、spec、PRD 共 16 个来源） | 见 §0～§6 的锚 |
| 2 | 结论行各带依据锚 | 成立 | §6.1 每行有 `spec:行号`；§6.2 每行的「spec 落地锚（复核）」列均有 `spec:行号`；§6.3 结论为「全过、无问题」（该行无待裁项，故无需逐条锚） |
| 3 | 术语有中文解释且非空 | 成立（§0 共 19 条，全部有中文解释；第 2 轮新增 `each 档`、`实现指纹`，第 3 轮新增 `行内节点`、`块节点`） | §0 |
| 4 | 正文问题项为空时须写「全过、无问题」 | 成立：正文未决问题项为空，§6.3 已显式写「全过、无问题（0 条）」（S-01～S-23、R-1、R-2 均已闭环，属历史记录不计入未决） | §6.1、§6.2、§6.3 |
| 5 | 附录问题项为空时须写「全过、无问题」 | 成立：附录未决问题项为空，§6.3 已显式写「全过、无问题（0 条）」 | §6.3 |
| 6 | 越界声明 | 本轮未越界：只写本文件；未改 spec / PRD / 业务代码 / `data/`；未执行任何命令（无命令授权），故不产生「越界处置动作」 | 见文首声明 |
| 7 | 未代填他人签名 | 成立：只署 senior-sdet；spec / PRD 作者与签字位留空；spec 的「已处置」由 spec 作者声明，本席只做核验，不代签 | 见文首声明、§6.1 |
| 8 | 用例编号连续、无缺号 | 成立：TC-01 ～ TC-89，共 89 条；取数命令 `Select-String -Path docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design-testcase.md -Pattern '^\| TC-\d\d \|'` 应得 89 命中（此处 `\|` 表示**字面竖线**，正确；与 TC-80 里「要或、不带反斜杠」是两种不同意图）。本席未获命令授权，未实跑，编号由序列给出 | §4.1～§4.12 |
