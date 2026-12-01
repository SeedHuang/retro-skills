# 测试用例（testcase）：算子组合能力与参数契约通用性

> 作者：senior-sdet
> 日期：2026-12-01
> 被审对象 spec：`docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design.md`（下文 `spec:行号`，已按第 3 轮改后版本逐条重核；§6.1 补 `STALE_ATTRIBUTION` 行后，该行以下的 spec 行号整体 +1）
> 上游 PRD（对照，不改）：`docs/prd/20261201101500-operator-composition-arg-contract/index.md`（下文 `PRD:行号`）
> 落点：`docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design-testcase.md`
> 状态：草稿（待互审，第 3 轮 / 末轮）
> 本轮写作用域：仅本文件。未修改 spec / PRD / 业务代码 / `data/`；未执行任何命令（本席档位无命令授权），下文所有命令均为交执行者运行的观察口径。本席读到的行号来自 Read/Grep/Glob，不含命令输出。
> 轮次记录：第 1 轮 41 条 + Q-01～Q-10；第 2 轮新增 3 条（TC-42/43/44）、修订 12 条用例 + 7 处段落、新记 Q-11～Q-14；**第 3 轮：复核 Q-11～Q-14（3 项清零、1 项仍有残留 → 转 Q-15），全文 spec 锚点按其新行号重核（≥ spec:243 的引用 +1），§6.4 改写为复核表 + 未决清单**。总数：44 条用例 + 未决 1 项（Q-15）。

## 0 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 算子节点（OpNode） | 数据里表达一个逻辑的最小形状 `{ op, args? }`；`op` 是算子 id，`args` 是该算子的参数（spec:77） |
| 组合算子 | 参数位收算子节点、只做逻辑聚合的算子：`allOf` / `anyOf` / `oneOf` / `not`（spec:79） |
| 叶子算子 | 直接读一个值就出判断的算子，内部不含其他算子（spec:78） |
| 真值（verdict） | 某节点在给定输入下是否成立，类型 `boolean`；没有 `judge` 的叶子为 `undefined`（spec:82） |
| 归属（origin） | 产物里某一句由哪个模型字段或布局产出的标识，形如 `never[0].predicates[0]` 或 `layout:table`（spec:83） |
| 反向归属 | 由产物反查归属的过程；查不到即 `UNATTRIBUTED_SENTENCE`（spec:84） |
| 否定式（renderNeg） | 叶子算子提供的「该判定的中文否定说法」，供 `not` 调用（spec:86） |
| 夹具（fixture） | 夹具表里的一条断言对；载体已写死为 `operator-cases.ts` 的 `OpCase { value, args, input?, expect }`（spec:101、spec:474） |
| legacy 参数模式 | 允许旧类型 `op` / `args` / `raw` / `fields`，但报 `DEPRECATED_ARG_TYPE`（spec:87） |
| strict 参数模式 | 旧类型被拒（`BAD_ARG`），只认 13 类（spec:88） |
| L1 结构层 | Markdown 形态层：`#` / `- ` / `\|` / `>` / frontmatter 能不能由已登记布局产出（spec:275） |
| L2 语义层 | 算子层：每个算子「可判」或「已登记不可判理由」（spec:291-300） |
| L3 归属层 | 句子层：产物每一句都能在归属表里查到 origin（spec:302-332） |
| 实现前红 | 用例在实现落地之前必须失败；失败本身就是「这条判据有判别力」的证据 |
| 判据失能 | 门扫到 0 个对象却报 ok；必须报错而不是静默通过（`scripts/common/checks/check-doc-nodes.mjs:82`） |
| 基线重签 | C2 批次允许改产物字节，但必须与基线同批更新并留 `baseline-note`；它是**动作**，可观察形态见 TC-42（spec:487 的 Q-5 即为此提的质询） |

## 1 前置条件

| # | 前置 | 判据（可观察） |
|---|---|---|
| P-1 | 仓库根为 `d:\Seed\retro-skills`，工作区干净 | `git status --short` 输出为空 |
| P-2 | 所有负例注入**不改 `data/`**：夹具为单测内联对象，或写入 `tmp/`（gitignored）后由 `check-doc-nodes.mjs` 的 `--root` 消费（`scripts/common/checks/check-doc-nodes.mjs:124-128` 已有 `--root`） | 每个用例执行后 `git status --short data/` 仍为空 |
| P-3 | 现成命令（`package.json:5-47`，不臆造）：`npm run check`、`check:model`、`typecheck`、`agents:check`、`rules:check`、`agents:baseline:check`、`rules:baseline:check`、`ops:freeze`、`index:check` | `npm run` 无 `Missing script` |
| P-4 | **新码必须先登记**到 `src/docgen/builders/cli/exitCodes.ts` 的 exit 1 组（spec:246 的登记要求）。以码表（spec:228-244）为准，**新增码共 10 个**：`DEPRECATED_ARG_TYPE`、`BAD_OP_NODE`、`NEG_UNSUPPORTED`、`JUDGE_MISSING`、`DEPTH_EXCEEDED`、`UNATTRIBUTED_SENTENCE`、`UNMAPPED_STRUCTURE`、`OPERATOR_UNJUDGED`、`ATTRIBUTION_MISSING`、`STALE_ATTRIBUTION`（末条见 spec:243）。未登记时 `exitCodeFor` 抛错后被 `src/docgen/builders/cli.ts:552-555` 兜底成 exit 2，与码表「exit 1」冲突 | `node -e "import('./src/docgen/builders/cli/exitCodes.ts').then(m=>console.log(m.exitCodeFor('STALE_ATTRIBUTION')))"` 输出 `1`；对 10 个码逐个成立 |
| P-5 | 待新建文件（用例引用即标「待新建」）：`src/docgen/models/shared/test/compose.test.ts`（spec:388）、`src/docgen/models/shared/test/fixtures.test.ts`（spec:390）、`scripts/common/checks/check-expressiveness.mjs`（spec:60、spec:391）、`data/docgen/schema/doc-node.json`（spec:59）、`output/registry/attribution.json`（spec:61） | `Test-Path` 逐个返回 True |
| P-6 | 已存在（可直接引用，勿当待新建）：`src/docgen/models/shared/test/args.test.ts`、`.../test/walk.test.ts`、`.../test/operators.test.ts`、`scripts/common/tools/ops-freeze.mjs`、`src/docgen/models/shared/operator-cases.ts`、`scripts/common/checks/check-doc-nodes.mjs`、`scripts/common/checks/check-baseline-note.mjs` | `Test-Path` 逐个返回 True |
| P-7 | 单测跑法：`node --test <文件路径>`（仓内既有范式） | 命令对已存在文件返回 exit 0 |
| P-8 | 断言对象纪律：**真值断言**指对 `judge` / `visit` 返回值直接断言；**产物字符串断言**必须标层（L1/L2/L3）并写明为何不是真值断言（spec:379 不接受项 1） | 用例表每行「覆盖」列都带层标记或写「源码层」 |

## 2 取数基线（期望值来源）

> 本席无命令授权，下表「值」来自 Read/Glob 读到的文件与列表；「复算命令」交执行者运行，跑前请核与表一致。

| # | 事实 | 值 | 复算命令 / 锚 |
|---|---|---|---|
| D-1 | agent 产物数 | 18 个 `.md` | `(Get-ChildItem output/agents/*.md).Count`；Glob `output/agents/*.md` 命中 18 |
| D-2 | rule 产物数 | 1 个 `.md`（`evidence-before-conclusion.md`） | `(Get-ChildItem output/rules/*.md).Count`；Glob `output/rules/*` 命中 1 |
| D-3 | 产物合计 | 19（D-1 + D-2），与 spec:364 的「18 份 + 1 份」一致 | `((Get-ChildItem output/agents/*.md)+(Get-ChildItem output/rules/*.md)).Count` |
| D-4 | 规则模型数 | 5（`evidence-before-conclusion` / `import-guard` / `no-git-write` / `no-unverified-number` / `observable-criteria`） | Glob `data/docgen/models/rules/jsons/*/index.json` 命中 5 |
| D-5 | 基线文件数 | 23（18 agent + 5 rule 的 `_baseline.json`） | `(Get-ChildItem data/docgen/models/*/jsons/*/_baseline.json).Count` |
| D-6 | `output/registry/index.json` 逐算子列条目 | 是，`families.operator.entries[]` 逐条含 `id` / `args` / `kind` / `form` / `context` / `family`；spec:110 已写明「必然变化」 | `output/registry/index.json:199-212`（`"operator": { "entries": [ { "id": "allExist", ...`）；spec:110 |
| D-7 | 现状 `ArgType` 项数 | 14 类，含 `raw` / `op` / `args` / `fields` | `src/docgen/models/shared/args.ts:3-4`（`\| 'enum' \| 'ref' \| 'args' \| 'op' \| 'fields' \| 'raw' \| 'term' \| …`） |
| D-8 | 现状 `visit` 返回值 | `{ text, findings }`，无 `verdict` / `origin` | `src/docgen/models/shared/walk.ts:39`（`function visit(node: DocNode, ctx: WalkCtx, path: string): { text: string; findings: string[] }`） |
| D-9 | 现状两条执行路径 | `sections.ts:348` 直接调 `AGENT_OPS[o.op](o, ctx)` | `src/docgen/models/agents/render/sections.ts:348` |
| D-10 | 门 `ok` 行计数键 | 8 个，无 `BAD_OP_NODE` / `DEPTH_EXCEEDED` | `scripts/common/checks/check-doc-nodes.mjs:79`（`const KEYS = ['PROSE_VALUE', 'UNKNOWN_LAYOUT', …]`） |
| D-11 | `doc-nodes` 门的接线位 | `runCheck('doc-nodes', …)` 在 `:770`；`baseline-note` 在 `:760`（`okRe` = `/^baseline-note ok/`） | `scripts/check-all.mjs:770`、`:760` |
| D-12 | `vocab` 现有子表 | 4 个：`moment` / `repeat` / `object` / `sectionTitles`；无 `quantifier` | `data/docgen/models/agents/jsons/_shared.json:279-299` |
| D-13 | 夹具载体现状 | `operator-cases.ts` 的 `OpCase` 形状为 `{ value, args, input?, expect }`；spec:101 / H-14（spec:474）已把此形状定为唯一载体 | `src/docgen/models/shared/operator-cases.ts:7` |
| D-14 | `kind:'text'` 算子的 `textReason` 字段已存在 | 是，`OpSpec` 上有该字段；试点算子取值为 `'formatting-only'`；spec:296 已写明「字段已存在」 | `src/docgen/models/shared/operators.ts:63`、`:485`（`textReason: 'formatting-only'`） |
| D-15 | `checklistTable` 是 `kind:'text'` 且 `args` 为空 | `kind: 'text'`、`args: {}` | `src/docgen/models/shared/operators.ts:481-487`（`:482` `id: 'checklistTable', kind: 'text' …`；`:484` `args: {}`） |

## 3 覆盖矩阵（spec 章节 → 用例号）

| spec 章节 | 覆盖点 | 用例号 |
|---|---|---|
| §6.2 边界（spec:248-262） | B-1 ～ B-11 逐条，一条一个用例 | TC-01 ～ TC-11 |
| §8.1 全局判据（spec:348-364） | S-01 ～ S-15 | TC-12 ～ TC-26 |
| §8.1 新增 S-20 / S-21（spec:365、spec:366） | 索引同步、展示词迁移 | TC-43、TC-41 |
| §8.2 边界判据（spec:370-375） | S-16 ～ S-19 | TC-27 ～ TC-30 |
| §9 负例注入 8 类（spec:395-406） | 每类一条，端到端 | TC-31 ～ TC-38 |
| §4.6 双通道求值（spec:176-193） | origin 三条规则 + verdict 归属 | TC-39 |
| §5.1 参数模式状态机（spec:197-204） | legacy ↔ strict 切换口径 | TC-40 |
| §4.5 R2（spec:172）+ §3.5 展示词迁移（PRD:349-356） | `byLabel` / `计数 ≥` / `quantifier` | TC-41（挂 S-21）；与 S-07 的分工见 TC-18 |
| §5.3 C2 出口（spec:219）+ §11.2 风险（spec:449）+ spec:487 Q-5 | 「重签基线」的可观察形态 | TC-42 |
| §6.1 错误码表（spec:228-244）+ 登记要求（spec:246） | 10 个新码的 exit 1 与登记 | P-4、TC-07、TC-16、TC-29、TC-30、TC-36、TC-37、TC-38、TC-44 |
| §6.3 与既有码边界（spec:265-271） | 一码一义，不混用（含 `BAD_OP_NODE` vs `UNKNOWN_KEY`，spec:271） | TC-06、TC-07、TC-08、TC-09、TC-32、TC-35 |
| §7.2 L2（spec:291-300）+ 码名口径（spec:300） | `textReason` 已存在；`OPERATOR_UNJUDGED` 未定前不判绿 | TC-23 |
| §7.3 归属表与门（spec:302-332） | 命令、第 0 步 `ATTRIBUTION_MISSING`、双向比对 | TC-24、TC-25、TC-37、TC-38、TC-44 |
| §7.4 三层与门时点（spec:334-340） | L1/L2/L3 的首次可测与清零时点 | TC-22、TC-23、TC-24、TC-25（含 Q-1 复核） |
| §1.2 G-6（spec:40）、§4.2 索引行（spec:110） | 零字节 + 索引必然变 | TC-26、TC-43 |

## 4 用例表

> 判据列写法：`命令 → 期望`。预期列只写错误码、退出码、`expect true|false` 或可观察串，不写「正常」。
> 「覆盖」列末段是**断言层**：真值层 / 源码层 / L1 / L2 / L3 / 门层 / 字节层。凡断言产物字符串，均在「判据」列写明为何不写真值断言。

### 4.1 A 组：§6.2 边界 B-1 ～ B-11（真值层，纯函数，不落盘）

| 编号 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-01 | §6.2 B-1（spec:252）｜真值层 | `oneOf` 已登记且 `args.of` 类型为 `opNodeList`；组合算子签名按 `PRD:343` 取 `judge(kids 的 verdict 数组, args)` 与 `render(args, kids 的 text 数组)`；单测内联，不写 `data/` | 调 `OPERATORS.oneOf.judge([], { of: [] })`；再调 `OPERATORS.oneOf.render({ of: [] }, [])` | `judge` 严格返回 `false`（不是 `undefined`、不是 `0`）；`render` 返回 `''`；findings 为空 | 断言 `v === false` 失败、或 `render !== ''`、或 findings 非空 → 红。用 `assert.strictEqual`，禁 `assert.ok(!v)`（会把 `undefined` 放过） |
| TC-02 | §6.2 B-2（spec:253）｜真值层 | 同 TC-01（签名同 `PRD:343`） | `OPERATORS.allOf.judge([], { of: [] })`；`OPERATORS.anyOf.judge([], { of: [] })`；两者 `render({of:[]}, [])` | `allOf` → `true`；`anyOf` → `false`；`render` 均为 `''` | 两者任一不等于期望 → 红。**判别点**：若实现先做 `kids.length === 0 → 报错`，两处都会红，说明把集合论恒等写成了非法输入 |
| TC-03 | §6.2 B-3（spec:254）｜真值层 | `countGte` 现状无 `renderNeg`（`src/docgen/models/shared/operators.ts:293-297` 只有 `judge` / `render`） | 单测内联：`visit({ op:'not', args:{ of:{ op:'countGte', args:{ ofRef:'record.x', value:1 } } } }, ctx)` | findings 含 `NEG_UNSUPPORTED:` 前缀（码 + 节点路径）；`text === ''`；`exitCodeFor('NEG_UNSUPPORTED') === 1` | 若 `text` 非空（出现「不 计数 ≥ 1」这类半句话）→ 红；若 `exitCodeFor` 抛「未知错误码」→ 红（码未登记，P-4） |
| TC-04 | §6.2 B-4（spec:255）｜真值层 | 取 `checklistTable` 作 `kind:'text'` 样本；它自己的 `args: {}`（D-15，`operators.ts:484`），故步骤里必须显式给 `args: {}`，**先满足该算子的 args schema**，再看 `JUDGE_MISSING` | `visit({ op:'allOf', args:{ of:[{ op:'checklistTable', args:{} }] } }, ctx)`；断言 findings 里**不含** `BAD_ARG` | findings 含 `JUDGE_MISSING:`；返回对象的 `verdict` 为 `undefined`（**不得**变成 `false`）；findings 不含 `BAD_ARG`；`exitCodeFor('JUDGE_MISSING') === 1` | 若 `verdict === false` 而 findings 为空 → 红；若 findings 只有 `BAD_ARG`（参数校验先红掩盖了本码）→ 红。判别原理：`allOf.every` 对 `undefined` 天然给 `false`，实现若只写 `every(Boolean)` 就会静默通过 |
| TC-05 | §6.2 B-5（spec:256）｜真值层 | 深度口径已写死（spec:256）：根算子 = 第 1 层，沿 `args.of` 每层 +1，布局节点不计层；上限 32（spec:471 的 H-11） | 程序生成两棵树：33 层 `allOf` 与 32 层 `allOf`（每层 `of:[下一层]`，最内层放 `countGte`）；分别 `visit` | 33 层 → findings 含 `DEPTH_EXCEEDED:`，`exitCodeFor('DEPTH_EXCEEDED') === 1`；32 层 → findings 为空 | 33 层抛 `RangeError` / 栈溢出而不是 `DEPTH_EXCEEDED` → 红；32 层被拒（阈值写成 `>= 32`）→ 红；同一棵树两种计数起点给出不同结论 → 红（口径已写死，不再可「按实现解释」） |
| TC-06 | §6.2 B-6（spec:257）｜真值层 | 算子表已加载（`OPERATORS`，`src/docgen/models/shared/operators.ts:83` 起） | `visit({ op:'allOf', args:{ of:[{ op:'ghost' }] } }, ctx)` | findings 首条以 `UNKNOWN_OPERATOR:` 开头且含 `ghost`；**不得**出现 `BAD_OP_NODE` | 报成 `BAD_OP_NODE` → 红（§6.3 spec:269：前者「算子存在但不可判」，后者「算子不存在」） |
| TC-07 | §6.2 B-7（spec:258）｜真值层 | `opNode` / `opNodeList` 校验已落地 | `visit({ op:'allOf', args:{ of:[{ foo:1 }] } }, ctx)` | findings 首条以 `BAD_OP_NODE:` 开头；`exitCodeFor('BAD_OP_NODE') === 1` | 报成 `BAD_ARG` 或 `UNKNOWN_OPERATOR` → 红（§6.3 spec:268：形状不是算子节点归 `BAD_OP_NODE`） |
| TC-08 | §6.2 B-8（spec:259）｜真值层 | `countGte` 的 args schema 已收敛为 `{ ofRef: ref, value: number }`（对应 spec:141 的 `ref`、spec:136 的 `number`） | `visit({ op:'allOf', args:{ of:[{ op:'countGte', args:{ ofRef:'record.x', value:1, extra:2 } }] } }, ctx)` | findings 含 `UNKNOWN_KEY:` 且路径含 `.extra`；`exitCodeFor('UNKNOWN_KEY') === 1` | 只报 `BAD_ARG` → 红；findings 为空（多余键被静默忽略）→ 红 |
| TC-09 | §6.2 B-9（spec:260）｜真值层 | 同 TC-07；分工见 §6.3 新增行（spec:271） | `visit({ op:'allOf', args:{ of:[{ op:'countGte', args:{ ofRef:'record.x', value:1 }, extra:2 }] } }, ctx)`（多出来的键在**算子节点顶层**，不在 `args` 内） | findings 含 `BAD_OP_NODE:`（形状不合法），**不得**报 `UNKNOWN_KEY` | 报成 `UNKNOWN_KEY` → 红。B-8 与 B-9 是相邻边界：`args` 内多键 = `UNKNOWN_KEY`，节点顶层多键 = `BAD_OP_NODE`；两码互换即两用例同时红 |
| TC-10 | §6.2 B-10（spec:261）｜真值层 | `RefCtx` 五张表已建（`check-doc-nodes.mjs:32-40` 同构：`seat` / `trigger` / `duty` / `record` / `shared`） | `visit({ op:'allOf', args:{ of:[{ op:'countGte', args:{ ofRef:'record.noSuchRecord', value:1 } }] } }, ctx)` | findings 含 `BAD_ARG:` 且路径含 `.ofRef`；`exitCodeFor('BAD_ARG') === 1` | 静默取空值后 `judge === false` 且无 finding → 红（现 `args.ts:37` 已会报 `BAD_ARG`，新 `ref[]` 若漏检就是回归） |
| TC-11 | §6.2 B-11（spec:262）｜真值层 | 口径已写死（spec:262）：`renderNeg()` 返回值 `trim() === ''` 即视为缺失，含空串与纯空白 | 单测内联两个临时叶子（不写 `data/`）：`probeEmptyNeg` 的 `renderNeg: () => ''`、`probeBlankNeg` 的 `renderNeg: () => '   '`；各被 `not` 包裹后 `visit` | 两个都报 findings 含 `NEG_UNSUPPORTED:`；两者 `text === ''` | 任一未报码（空白串被当合法否定式）→ 红；输出 `「」` 或纯空白 → 红。**判别点**：判 `=== ''` 的实现只过一半（纯空白串逃逸），必须两例都对 |

### 4.2 B 组：§8.1 全局判据 S-01 ～ S-15、S-20

| 编号 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-12 | §8.1 S-01（spec:350）｜门层 | `compose.test.ts`（待新建）存在；四算子已登记 | `node --test src/docgen/models/shared/test/compose.test.ts`；另断言 `['allOf','anyOf','oneOf','not'].every(id => Object.hasOwn(OPERATORS,id) && typeof OPERATORS[id].judge === 'function')` | exit 0；四条断言全 `true` | 文件不存在（现状：`src/docgen/models/shared/test/` 下只有 `operators*.test.ts` / `args.test.ts` / `walk.test.ts` / `clause.test.ts`）→ 红，即实现前必红 |
| TC-13 | §8.1 S-02（spec:351，口径已改）｜源码层 | 四算子源码已落地；R2/R3 已写死（spec:172-173） | 两步：①**以词为单位**取四个算子实现里的中文**词**（先剥离 `：`、`、`、`，`、`（`、`）` 等标点），与 `vocab` 的中文值（黑名单）比对；②在 `not` 实现体内搜字面量 `不` | ①中文词与 `vocab` 中文值交集 = 0（即不含任何业务名词）；②`不` 命中数 = 0 | 出现任何业务名词（如「计数」「来自」「交付物」）→ 红；`not` 体内命中 `不` → 红。**spec 已与本用例一致**（spec:351 原文「取中文**词**……用 `vocab` 中文值做黑名单，不按标点比对」），Q-14 已清零。附：这是源码层断言，不是产物断言——产物里「且」可能来自布局或段函数，无法反证组合算子 |
| TC-14 | §8.1 S-03（spec:352）｜真值层 | Demo A 夹具已写（PRD:419-467 的「禁止 1」）；`allOf` 可 judge | 内联夹具两条：①输入「越界处置动作 计数 ≥ 1 且 交付物正文 无声明行」→ `expect true`；②同一句但「有声明行」→ `expect false`；跑 `allOf.judge` | 两条分别返回 `true` / `false`，各一条 | 两条同为 `true` 或同为 `false` → 红；若断言改为「产物含『且』」→ 直接判红（spec:379 不接受项 1：以产物看起来对代替 judge 断言） |
| TC-15 | §8.1 S-04（spec:353）｜源码层 | `args.ts` 已收敛 | `npm run typecheck`（`package.json:8`）；另跑三条独立检索：`Select-String -Path src/docgen/models/shared/args.ts -Pattern "case 'raw'"`、`"case 'op'"`、`"'fields'"`；并核对 `ArgType` 联合项数为 13 | typecheck exit 0；三条检索各 0 命中；联合类型逐项与 spec:133-147 的 13 行一致 | 任一旧类型仍在联合或仍留 `case` 分支 → 红。现状 14 类含四旧类型（D-7，`args.ts:3-4`），实现前必红 |
| TC-16 | §8.1 S-05（spec:354）｜门层 | `check-doc-nodes.mjs` 的 `KEYS` 已加 `BAD_OP_NODE` | 用 `--root tmp/neg-badnode`（夹具根，不改 `data/`）注入 `{ foo:1 }` 到 `checkCriteria.<k>.observable[0].args.of[0]`，跑 `node scripts/common/checks/check-doc-nodes.mjs --root tmp/neg-badnode` | 退出码 1；stderr 含 `BAD_OP_NODE:`；`ok` 行出现 `BAD_OP_NODE=1` 计数键 | 退出码 ≠ 1 → 红；`ok` 行无 `BAD_OP_NODE` 键（`check-doc-nodes.mjs:79` 现无该键，D-10）→ 计数不可见，判红 |
| TC-17 | §8.1 S-06（spec:355）｜门层 | 算子全集口径按 Q-2 复核结论写死：形状分母只取 `kind === 'judge'` 的算子 | 对 judge 子集两两配对（含自配），把一对算子分别放进 `allOf.args.of[0]` 与 `of[1]`，逐对 `checkArgs`；`not.args.of` 位只放「有 `renderNeg`」的算子，其余单独判 `NEG_UNSUPPORTED` | `BAD_OP_NODE` 计数 = 0；路径含 `.args.of` 的 `BAD_ARG` 计数 = 0（形状类为 0） | 任一计数 > 0 → 红。**判别点**：若把 `kind:'text'` 算子也塞进 `allOf` 并因此得 `JUDGE_MISSING`，那是语义测试（TC-35）而不是本用例；把 `JUDGE_MISSING` 记进形状类会让本用例失真 |
| TC-18 | §8.1 S-07（spec:356，口径已收窄）｜源码层 | 采 `operators.ts` 中 args 默认值与 `render` 的**中文字面量**；`vocab` 的中文值作比对集 | 提取上述中文字面量集合与 `vocab` 中文值集合，做**整值相等**比对 | 交集 = 0 | 交集 > 0 → 红。**范围已明示**：`byLabel`（键名）与 `计数`（render 常量）**不在本用例内**，由 TC-41 独立检索（spec:356 已写）。若实现把 `vocab.object` 的**键**（`_shared.json:286-291`，如 `deliverable.body`）也算进「vocab 中文值」→ 属口径越界，本用例判红并回改实现 |
| TC-19 | §8.1 S-08（spec:357）｜源码层 | `verify/operators.ts` 已删白名单 | 两条独立检索：`Select-String -Path src/docgen/models/agents/verify/operators.ts -Pattern 'COVERED_PATHS'`、`-Pattern 'SCANNED_RES'` | 各 0 命中 | 任一命中 ≥ 1 → 红。现状两标识符在 `verify/operators.ts:7`、`:22`，实现前必红 |
| TC-20 | §8.1 S-09（spec:358）｜源码层 | `sections.ts` 已改薄适配器 | 全仓检索 `AGENT_OPS[`：`Select-String -Path src -Pattern 'AGENT_OPS\[' -Recurse` | 命中集合只允许出现在适配器内部；适配器外命中 = 0。适配器内部须同时出现 `visit(` | 出现第二处直接调用（且所在函数内无 `visit(`）→ 红。现状 `sections.ts:348`（D-9）即实现前红点 |
| TC-21 | §8.1 S-10（spec:359）｜门层 | 夹具载体已写死（spec:101、H-14 spec:474）：唯一载体 `operator-cases.ts` 的 `loadCases`，形状 `OpCase { value, args, input?, expect }`；**不存在**算子的 `fixtures` 字段；§9 的 `fixtures.test.ts` 行（spec:390）已同步为按 `loadCases` 遍历 | 遍历 `OPERATORS`，逐个查 `loadCases` 表里是否有该 id 的 case；`node --test src/docgen/models/shared/test/fixtures.test.ts`（待新建） | 夹具执行率 = 100%；`kind === 'judge'` 且 `loadCases` 里无该 id 的算子计数 = 0 | 出现 `kind:'judge'` 且无 case 的算子 → 红。**判别点**：若实现按旧写法去读 `OPERATORS[id].fixtures`（现不存在，`operators.ts:49-64` 无该字段），执行率会恒为 0；读到 undefined 却算「已执行」→ 红。Q-13 已清零（spec:390 已改） |
| TC-22 | §8.1 S-11（spec:360）｜**L1** | `check-expressiveness.mjs`（待新建）已接入；布局未改（spec:67） | 跑门，读 `UNMAPPED_STRUCTURE` 计数；再对 `output/**/*.md` 扫 `#` / `- ` / `\|` / `>` / `**` / frontmatter 六类特征 | `UNMAPPED_STRUCTURE` = 0；映射表无空格（spec:288） | > 0 → 红。**为何不是真值断言**：L1 判的是 Markdown 形态到布局 id 的映射完整性，`judge` 不参与——真值层只有「这句话成立不成立」，没有「这个 `#` 是谁产出的」。替代锚：产物里出现表外特征（如加粗整行）即 `UNMAPPED_STRUCTURE:<file>:<col>` |
| TC-23 | §8.1 S-12（spec:361）+ §7.2 码名口径（spec:300）｜**L2** | `textReason` 字段已存在（D-14，`operators.ts:63`；spec:296 已写明）；码名口径**尚未定**（spec:300 给了①映射②改名两选一） | 跑门，读 `OPERATOR_UNJUDGED` 计数；同时读同一批算子是否被 `BAD_ARG:*.textReason` 抓出（`operators.ts:684` 现用该码） | 口径已定（spec:300 二选一落地）后：计数 = 0；口径未定时：**不得**输出「= 0 且绿」的结论，门须显式报「口径未定」（否则记「口径待定」） | 若 `OPERATOR_UNJUDGED` = 0 而同批算子被 `BAD_ARG:*.textReason` 抓出 → 判红（假绿，spec:300 明写「未定之前该门不得按 = 0 判绿」）。**为何不是真值断言**：L2 判「算子有没有 judge 或理由」，是登记表属性，不是某次输入下的真值 |
| TC-24 | §8.1 S-13（spec:362）｜**L3** | 归属表可产出；命令按 spec:307 为 `npm run agents:generate -- --explain`（该 flag 属 C3 实现项，备选独立脚本 `attribution.mjs`，产物路径不变）；§9 的命令行（spec:393）已与之同文；产物 19 份（D-3） | ①跑上述命令产出 `output/registry/attribution.json`；②跑门，读 `UNATTRIBUTED_SENTENCE` 计数；③抽查 3 份产物逐句比对归属表 | 归属表文件存在（非空 JSON）；计数 = 0；`git status --short output/*.md` 为空（`--explain` 不得改产物） | > 0 → 红；用「豁免」把计数压到 0 → 同样判红（spec:381 不接受项 3）；`--explain` 改了 `output/**/*.md` → 红（spec:310 明写「不得改动」）。**为何不是真值断言**：L3 判「这句话由谁产出」，`judge` 只回答「成立不成立」，无法回答归属；且同一句话可能由两处产出，真值断言无从区分（spec:332） |
| TC-25 | §8.1 S-14（spec:363）｜**L3** | 同 TC-24；归属表已存在（否则先被 TC-44 的 `ATTRIBUTION_MISSING` 拦住） | 从归属表删除一条（`tmp/` 副本），产物不动，跑门；再反向：归属表保留、产物删掉对应句，跑门 | 前者：`STALE_ATTRIBUTION` ≥ 1，退出码 1；后者：`UNATTRIBUTED_SENTENCE` ≥ 1（归属表里有、产物里没有，由 §7.3 第 5 步反查，spec:330） | 前者退出码 0（只做单向查）→ 红；后者被当成「全绿」→ 红。**为何不是真值断言**：同 TC-24，归属是产物级关系，不是算子真值 |
| TC-26 | §8.1 S-15（spec:364，口径已收紧）｜字节层 | 基线 19 份产物（D-3）已重签；口径 = **19 = 18 份 `output/agents/*.md` + 1 份 `output/rules/*.md`，不含 `output/registry/index.json`** | 逐份算 SHA256 与基线比；再跑 `npm run check` | 19/19 哈希一致；`npm run check` exit 0；`git status --short output/agents output/rules` 为空 | 任一 md 哈希变 → 红；把 `output/registry/index.json` 的变更算进本用例（要么据此判红、要么据此判绿）→ 红：该文件**必然变**（spec:110），其判据是 TC-43，不是本用例。**为何不是真值断言**：G-6 的判据就是「字节不变」，真值层看不到字节 |
| TC-43 | §8.1 S-20（spec:365）｜门层（索引） | `npm run index:check` 可用（`package.json:15`）；四算子已登记 | ①`npm run index:check`；②读 `output/registry/index.json` 的 `families.operator.entries[]`，查四个 id；③反向：在 `tmp/` 副本里删掉 `allOf` 条目后重跑 `index:check`（`registry-index.mjs --check` 支持指定根时用副本） | ①exit 0；②`allOf` / `anyOf` / `oneOf` / `not` 各命中 1 条，且每条含 `kind` / `form` / `context`；③exit ≠ 0 | ②缺任一 id → 红（索引未同步）；③仍 exit 0 → 红（校验没比对条目集合，等于只校验格式）。**为何不是真值断言**：索引是算子表的派生视图，`judge` 不产出它。**与 TC-26 分工**：TC-26 判 19 份 md 字节不变，本用例判索引跟着算子表变，两者不互相替代 |

### 4.3 C 组：§8.2 边界判据 S-16 ～ S-19（门层，与 A 组分工写明）

> A 组断言**函数返回值**；C 组断言**门与退出码链路**。同一语义两处各测一次不是重复：A 组管「算得对不对」，C 组管「错了有没有红、红的是哪条」。

| 编号 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-27 | §8.2 S-16（spec:372）｜门层 | 三算子的 `OpCase` 夹具各含一条空数组用例（形状按 D-13） | 跑 `fixtures.test.ts`；再走门：空数组夹具经 `checkArgs` 校验 | 三条全过：`oneOf([]) → false`、`allOf([]) → true`、`anyOf([]) → false`；门 findings 为空 | 任一 `expect` 不符 → 红；空数组被 `opNodeList` 判成 `BAD_ARG`（长度 0 视为非法）→ 红（B-1/B-2 明确「不报错」） |
| TC-28 | §8.2 S-17（spec:373）｜门层 | 存在 `kind:'text'` 叶子可作子节点（D-15 的 `checklistTable`，`args: {}`） | 夹具 `allOf` 内含该算子（显式 `args: {}`），跑门 | findings 含 `JUDGE_MISSING:` 且**只含**这一族码；退出码 1 | 无 `JUDGE_MISSING`（静默给出 `false`）→ 红；同时冒出 `OP_DUPLICATE` / `BAD_ARG` 混淆 → 红（§6.3 spec:269） |
| TC-29 | §8.2 S-18（spec:374）｜门层 | `check-doc-nodes.mjs` 的 `KEYS` 已加 `DEPTH_EXCEEDED`；深度口径同 TC-05（spec:256） | 33 层夹具走 `--root` 门 → 期望 exit 1；32 层夹具走门 → 期望 exit 0；读 `ok` 行 | 33 层：stderr 含 `DEPTH_EXCEEDED:`，`ok` 行有 `DEPTH_EXCEEDED=1`；32 层：exit 0，`DEPTH_EXCEEDED=0` | `KEYS`（D-10，`check-doc-nodes.mjs:79`）无该键 → 计数恒 0 → 红；33 层 exit 0 → 红 |
| TC-30 | §8.2 S-19（spec:375）｜门层 | `NEG_UNSUPPORTED` 已登记（P-4） | `not(countGte)` 夹具走门 | stderr 含 `NEG_UNSUPPORTED:`；退出码 **1** | 退出码 = 2 → 红。原因：该码未登记时 `exitCodeFor` 抛出，`cli.ts:552-555` 兜底成 2，与码表（spec:232）的 exit 1 冲突；本用例是这条冲突的探针 |

### 4.4 D 组：§9 八类负例注入（端到端，先红后绿；一条一类，不合并）

> 统一前置：注入物落 `tmp/neg-*`（gitignored），经 `--root` 消费（`check-doc-nodes.mjs:124-128`）；`data/` 不动（P-2）。

| 编号 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-31 | §9 行1 非算子对象（spec:399）｜门层 | `opNodeList` 校验已落地 | 在 `tmp/neg-badnode/data/docgen/models/agents/jsons/detective-observer/index.json` 的 `checkCriteria.<k>.observable[0].args.of[0]` 写入 `{ "foo": 1 }`，跑 `node scripts/common/checks/check-doc-nodes.mjs --root tmp/neg-badnode` | stderr 含 `BAD_OP_NODE:`；退出码 1 | 退出码 ≠ 1 或码不符 → 红；把码写成 `BAD_ARG` → 红（§6.3 spec:268） |
| TC-32 | §9 行2 未知算子（spec:400）｜门层 | 同 TC-31 | `args.of[0] = { "op": "ghost" }` | stderr 含 `UNKNOWN_OPERATOR:`；退出码 1 | 报 `BAD_OP_NODE` → 红（§6.3 spec:269） |
| TC-33 | §9 行3 深度（spec:401）｜门层 | 同 TC-31；深度口径同 TC-05 | 生成 33 层 `allOf` 写入同一位置；再生成 32 层版本 | 33 层：`DEPTH_EXCEEDED:`，退出码 1；32 层：退出码 0 | 33 层退出码 0、或抛 `RangeError` 而非 `DEPTH_EXCEEDED` → 红 |
| TC-34 | §9 行4 无否定式（spec:402）｜门层 | `not` 已落地 | `args.of = { "op":"not", "args": { "of": { "op":"countGte", "args": { "ofRef":"record.x", "value":1 } } } }` | stderr 含 `NEG_UNSUPPORTED:`；退出码 1；产物无「不 计数 ≥」这类拼「不」的句子 | 拼出「不」字（R3，spec:173）→ 红；退出码 ≠ 1 → 红（P-4） |
| TC-35 | §9 行5 不可判（spec:403）｜门层 | `kind:'text'` 算子已登记（D-15） | `allOf.args.of[0]` 放一个 `kind:'text'` 算子（显式 `args: {}`） | stderr 含 `JUDGE_MISSING:`；退出码 1 | 报 `BAD_ARG` 或静默 `false` → 红。与 TC-17 分工：本用例故意跨语义边界，TC-17 的分子只取 judge 集 |
| TC-36 | §9 行6 旧类型（spec:404）｜门层 | `data/docgen/schema/doc-node.json`（待新建）含 `paramMode`；两种模式各跑一次 | 在夹具模型的 args schema 位注入 `{ "x": { "type": "raw" } }`；`paramMode:"legacy"` 跑一次，`paramMode:"strict"` 再跑一次 | legacy：`DEPRECATED_ARG_TYPE:`，退出码 1（可豁免）；strict：`BAD_ARG:`，退出码 1，且**不得**出现 `DEPRECATED_ARG_TYPE` | 两模式行为相同 → 红（等于没实现状态机）；legacy 下退出码 ≠ 1 → 红；`paramMode` 缺失 → 红（见 TC-40） |
| TC-37 | §9 行7 无归属（spec:405）｜**L3** | `check-expressiveness.mjs`（待新建）+ 归属表可产出（命令按 spec:307）；归属表**已存在**（缺失先由 TC-44 拦） | 在 `tmp/` 的产物副本里手写追加一行「这是一句手写句。」，归属表不动，跑门 | `UNATTRIBUTED_SENTENCE:<file>:<line>:<sentence>`，退出码 1 | 手写句未被切出（切句漏切）、或退出码 0 → 红。**为何不是真值断言**：断言对象是「归属表里没有该句的 origin」，不是「产物含某句」；真值层没有「句子」这个概念 |
| TC-38 | §9 行8 归属过期（spec:406）｜**L3** | 同 TC-37 | 归属表删一条（`tmp/` 副本），产物保留，跑门 | `STALE_ATTRIBUTION:<file>:<sentence>`，退出码 1；`UNATTRIBUTED_SENTENCE` = 0 | 退出码 0（只做单向查）→ 红。**为何不是真值断言**：同 TC-37，双向比对是归属表与产物之间的集合关系。附：该码已在码表补行（spec:243），登记进 exit 1 组（P-4）后本用例才可能 exit 1 |

### 4.5 E 组：补充用例

| 编号 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|
| TC-39 | §4.6 双通道求值三条规则（spec:190-193）｜**L3** | `visit` 返回 `{ text, verdict, origin }`（spec:179-185） | 构造三层夹具：`section`（布局）⊃ `allOf`（组合）⊃ `lineExists`（叶子），`ctx.path = 'seat.never'`；逐个读 `origin` | 叶子 `origin` 以 `seat.never` 开头且含最内层节点在 JSON 里的路径段（形如 `…args.of…`，即「自身路径」）；布局 `origin === 'layout:section'`；组合 `origin` 等于该组合节点自身路径（`seat.never.children[0]`），且与叶子 `origin` **不相等**（子节点保留各自 origin，未被父覆盖）；`kind:'text'` 叶子的 `verdict === undefined` | 三层 origin 全相同（父覆盖子）→ 红：句子级归属失效，TC-24 会永远查不到分句来源。**为何不是真值断言**：origin 回答「谁产出的」，`judge` 不产出它；但本用例断言的是 `visit` 返回值（与真值同源），不是产物字符串——产物字符串断言留给 TC-24 |
| TC-40 | §5.1 参数模式状态机（spec:197-204）｜门层 | `data/docgen/schema/doc-node.json`（待新建）已含 `paramMode` 字段 | 读该文件断言 `paramMode ∈ {legacy, strict}`；只改该字段（不改代码）各跑一次 TC-36 的注入 | 开关存在于 `doc-node.json` 且取值合法；改字段即切换行为（legacy ↔ strict） | 开关落在代码常量里（改模式需改 `.ts`）→ 红；`paramMode` 缺失 → 红。**为何不是真值断言**：这是配置态，不是某次输入的真值 |
| TC-41 | §8.1 S-21（spec:366）｜源码层 | `vocab` 已补 `quantifier`；`byLabel` / `计数` 现状见 `operators.ts:300` / `:297` | 两条独立检索：`Select-String -Path src/docgen/models/shared/operators.ts -Pattern 'byLabel'`、`-Pattern '计数'`；再读 `_shared.json` 的 `vocab` 子表键集合 | 两条检索各 0 命中；`vocab` 子表含 `quantifier` | 任一命中 ≥ 1 → 红；`quantifier` 缺失 → 红。**与 S-07 的分工**（spec:356 已写）：S-07（TC-18）只比 args / render 的**中文字面量**，`byLabel` 是 args 的**键名**、`计数` 是 render 常量中未被 vocab 收录的词，两者都落在 S-21 而非 S-07。**轮次说明**：本条改挂 S-21（第 2 轮），主 agent 建议的「新增 TC-44 专测 S-21」未采纳，理由是与本条完全重合 |
| TC-42 | §5.3 C2 出口（spec:219）+ §11.2 风险（spec:449）+ spec:487 的 Q-5｜字节层 | C2 批次已单独提交；`npm run agents:baseline:check` 可用（`package.json:31`）；`baseline-note` 已进 `npm run check`（`check-all.mjs:760`，`okRe` = `/^baseline-note ok/`） | 三步：①C2 分支上跑 `npm run agents:baseline:check`（基线已同批重签）→ 期望 exit 0；②把 `data/docgen/models/agents/jsons/*/_baseline.json` 回退到 C2 之前、产物保留 C2 之后 → 期望 exit ≠ 0 且 stderr 含 `BaselineDrift`；③跑 `npm run check`，读 `baseline-note` 段 | ①exit 0；②exit ≠ 0 且含 `BaselineDrift`（该码登记在 exit 2 组，`exitCodes.ts:34`）；③stdout 存在以 `baseline-note ok` 开头的一行 | ②仍 exit 0 → 红（基线没跟着产物走 = 重签等于没做）；③缺 `baseline-note ok` 行 → 红（改了产物却没留变更说明）。**为何不是真值断言**：判据是「产物字节与基线是否同批同步」，`judge` 不参与。**这条补的是 spec:487 的 Q-5**：「重签基线」原本是动作，本用例给它可观察形态（双向比对 + `baseline-note` 行） |
| TC-44 | §7.3 第 0 步（spec:325）+ §6.1 `ATTRIBUTION_MISSING`（spec:242）｜**L3** | `check-expressiveness.mjs`（待新建）已接入；`ATTRIBUTION_MISSING` 已登记（P-4） | 删除 `tmp/` 副本里的 `output/registry/attribution.json`（或把门指向一个不含该文件的根），产物保留，跑门 | stderr 含 `ATTRIBUTION_MISSING:`；退出码 1；**不得**输出 `check-expressiveness ok` 行，也不得因「0 句可比」而给 `UNATTRIBUTED_SENTENCE=0` | 退出码 0、或输出 ok 行、或给出 `UNATTRIBUTED_SENTENCE=0` 而无 `ATTRIBUTION_MISSING` → 红（这就是 spec:242 说的「不得按『无句子可比』判绿」）。**与 TC-25 分工**：TC-25 是「表在但缺条」（`STALE_ATTRIBUTION`），本用例是「表根本不存在」；两者都判绿说明门的第 0 步没实现。**为何不是真值断言**：判的是门对缺失输入的处置，不是算子真值 |

## 5 实现前红台账（用例必须在实现落地之前失败）

| 用例 | 实现前状态（可观察） | 为什么会红 | 变绿的条件 |
|---|---|---|---|
| TC-01 ～ TC-12、TC-14、TC-17、TC-27、TC-28、TC-29、TC-30、TC-39 | `node --test src/docgen/models/shared/test/compose.test.ts` 报文件不存在（exit 1） | `compose.test.ts` 待新建（P-5）；现 `src/docgen/models/shared/test/` 无该文件 | 四算子 + 深度 + `JUDGE_MISSING` + `NEG_UNSUPPORTED` 断言块落地 |
| TC-15 | `args.ts:3-4` 的联合类型仍含 `raw`/`op`/`args`/`fields`（D-7）；`args.ts:48` 仍有 `case 'raw': return []` | 参数类型未收敛 | 联合类型 13 项、四旧 `case` 分支删除 |
| TC-19、TC-20 | `verify/operators.ts:7` 有 `COVERED_PATHS`、`:22` 有 `SCANNED_RES`；`sections.ts:348` 仍直接调 `AGENT_OPS` | 白名单未删、第二路径未改适配器 | 两标识符 0 命中；`AGENT_OPS[` 只在适配器内 |
| TC-16、TC-29 | `check-doc-nodes.mjs:79` 的 `KEYS` 无 `BAD_OP_NODE` / `DEPTH_EXCEEDED`（D-10） | 新计数键未加，`ok` 行格式不含它们 | `KEYS` 加两键，`ok` 行出现对应计数 |
| TC-22、TC-24、TC-25、TC-37、TC-38、TC-44 | `scripts/common/checks/check-expressiveness.mjs` 不存在；`output/registry/attribution.json` 不存在（spec:60-61） | L1/L2/L3 门与归属表待新建 | 门落地（含第 0 步 `ATTRIBUTION_MISSING`，spec:325）、`--explain` 可产归属表、接入 `scripts/check-all.mjs:770` 附近 |
| TC-23 | 现实现报 `BAD_ARG:*.textReason`（`operators.ts:684`），不报 `OPERATOR_UNJUDGED`；spec:300 的码名口径尚未落地 | 码名未统一 → 计数恒 0（假绿） | 按 spec:300 定稿（映射或改名）且门能区分「未定」与「= 0」 |
| TC-21 | `OpSpec`（`operators.ts:49-64`）无 `fixtures` 字段；夹具由 `operator-cases.ts:13` 的 `loadCases` 读（D-13） | 若按旧写法读 `fixtures`，执行率恒 0 | 按 H-14（spec:474）以 `loadCases` 为唯一载体，且「judge 无 case = 红」成立 |
| TC-26 | 19 份产物存在（D-1/D-2/D-3），口径已收紧为 18+1（spec:364） | 口径若再混入基线 23 件或规则模型 5 件即失真 | 口径写死后重签基线；`index.json` 移交 TC-43 |
| TC-42 | 无「基线未同步」的可观察信号；`baseline-note` 段存在（`check-all.mjs:760`） | C2 之前没有产物变更，②的回退场景无从构造 | C2 提交后执行；双向比对 + `baseline-note ok` 行都成立 |
| TC-43 | `output/registry/index.json` 现无四算子条目（D-6 现仅既有算子）；`npm run index:check` 现为绿 | 新算子未登记时不报红（索引与算子表同步校验未覆盖新增） | 四算子进 `entries[]`，且删条目能报红 |
| TC-30、TC-34、TC-36、TC-37、TC-38、TC-44 | 10 个新码未登记（`exitCodes.ts:21-32` 无其一） | `exitCodeFor` 抛出 → `cli.ts:552-555` 兜底 exit 2 | 10 码登记进 exit 1 组（P-4） |
| TC-18、TC-41 | `byLabel`（`operators.ts:300`）与 `计数 ≥`（`:297`）仍在；`vocab` 无 `quantifier`（D-12） | 展示词迁移未做 | 两处字面量消失，`quantifier` 补进 `vocab` |
| TC-40 | `data/docgen/schema/doc-node.json` 不存在（spec:59） | 参数模式开关无处安放 | 文件落地且含 `paramMode` |

## 6 给开发的建议（spec 评审意见，双向互审的一侧）

> 锚格式：`spec:行号` 指被审 spec，`PRD:行号` 指上游 PRD，其余为仓库相对路径 + 行号。

### 6.1 Q-01 ～ Q-10 的处置核验（第 2 轮定稿，第 3 轮复检仍成立）

| # | 第 1 轮的质询 | spec 落地锚 | 本席核验结论 |
|---|---|---|---|
| Q-01 | `npm run generate -- --explain` 不是仓内脚本 | spec:307（改为 `npm run agents:generate -- --explain`，并写明 flag 属 C3 实现项、备选独立脚本 `attribution.mjs`） | **已采纳**（第 3 轮复检：§9 命令行 spec:393 已同文，残留清零） |
| Q-02 | 7 个新码未登记，会落成 exit 2 | spec:246（登记要求段：新码须先进 exit 1 组，并点明兜底路径 `cli.ts:552-555`） | **已采纳**；其中的计数错误已由 Q-11 → Q-15 承接 |
| Q-03 | S-15 的 19 / 18 / 5 三个数不能同时成立 | spec:364（19 = 18 份 agent + 1 份 rule，明确不含索引） | **已采纳**。TC-26 据此收紧 |
| Q-04 | 索引不是「可能增」而是「必然增」 | spec:40（G-6 写明必然变化）、spec:110（§4.2 索引行改写）、spec:365（新增 S-20） | **已采纳**，由 TC-43 承接判据 |
| Q-05 | S-07 的「差集」口径不可判，且抓不到 `byLabel` / `计数` | spec:356（收窄为「中文字面量整值比对」并明写两者不在口径内）、spec:366（S-21） | **已采纳**。TC-18 改口径，TC-41 改挂 S-21 |
| Q-06 | 夹具载体二义 | spec:101（载体改为 `loadCases`，形状 `OpCase`）、spec:474（H-14）；spec:390（§9 已同步） | **已采纳**（第 3 轮复检：§9 行已改，Q-13 清零） |
| Q-07 | S-12 的 `OPERATOR_UNJUDGED` 与现状 `BAD_ARG` 不一致，会假绿 | spec:296（字段已存在）、spec:300（码名口径二选一，未定前不得按 = 0 判绿）、spec:475（H-15） | **已采纳**。TC-23 保留假绿探针 |
| Q-08 | 深度计数起点未定义 | spec:256（根 = 第 1 层，沿 `args.of` 每层 +1，布局不计层） | **已采纳**。TC-05 / TC-29 / TC-33 引用同一口径 |
| Q-09 | `BAD_OP_NODE` vs `UNKNOWN_KEY` 分工缺行 | spec:271（新增一行：节点顶层多余键 → `BAD_OP_NODE`；`args` 内部 → `UNKNOWN_KEY`） | **已采纳**。TC-08 / TC-09 成对判 |
| Q-10 | `renderNeg` 返回空白串是否算缺失 | spec:262（`trim() === ''` 即缺失） | **已采纳**。TC-11 两例（空串 + 纯空白） |

### 6.2 第 2 轮质询的原文与修法（Q-11 ～ Q-14，保留质询原文备查）

| # | 第 2 轮质询（原文怎么写的） | 第 2 轮为何测不了 | 第 2 轮建议 |
|---|---|---|---|
| Q-11 | 「上表全部新码必须先登记……『登记 9 个新码』」（当时 spec:245） | 码表只列 9 个新增码，`STALE_ATTRIBUTION` 无码表行，却被 spec 的门第 5 步与 S-14 使用 | 码表补一行 `STALE_ATTRIBUTION`，并把「9 个」改成「10 个」 |
| Q-12 | §9 测试落点表仍写 `npm run generate -- --explain`（当时 spec:392） | 与 §7.3 已改的 `agents:generate` 不一致，按 §9 跑会 `Missing script` | 命令只在 §7.3 保留一处，§9 同步 |
| Q-13 | §9 的 `fixtures.test.ts` 内容写「遍历 `OPERATORS` 的 `fixtures`」（当时 spec:389） | 与 H-14「不新增 `fixtures` 字段、唯一载体是 `loadCases`」直接冲突，执行率会恒 0 却「看起来跑过了」 | §9 该行改为遍历 `loadCases` |
| Q-14 | S-02 写「中文字符串常量 ⊆ {且, 或, 只能其一}」（当时 spec:350） | 与 `oneOf` 的 render「只能其一：A、B」冲突：字面量必然含 `：` 与 `、`，按枚举比对会把合法标点判红 | 改「以词为单位 + `vocab` 中文值黑名单，不按标点比对」 |

### 6.3 对 spec §13 六条薄弱处的复核（Q-1 ～ Q-6）

| # | spec 原文（锚） | 本席结论 | 理由与依据 | 对应动作 |
|---|---|---|---|---|
| Q-1 | spec:483：「L3 归属表由渲染期打标，但旧段函数（`sections.ts`）大量直接拼串，C3 前根本产不出 origin」 | **同意**（判定：这条薄弱处成立） | 现状 `sections.ts` 的句子由模板串拼出：`:352` `join('、')`、`:368` `（和${...}）`、`:412` `；出现即违反。`——三处都不经 `visit`，`origin` 无处产生（`walk.ts:39` 的 `visit` 现在连 `origin` 都还没返回，D-8）。spec 的时点表（spec:340）写「首次可测时点 C3」，与 §5.3 的 C3 出口（spec:220）一致，时点本身不矛盾；缺的是「C3 之前这条门算什么状态」的记法 | 已由 TC-24 + TC-39 承担（TC-39 把 origin 三条规则钉在 `visit` 返回值上，不依赖产物）；另建议 spec 明写「C3 前该门不进 `npm run check`，台账记『未就绪』而不是『通过』」 |
| Q-2 | spec:484：「S-06 的算子全集是否含 `kind: 'text'` 算子」 | **需要补一条用例**（判定：以用例固化分母，不改 spec 判据） | `kind:'text'` 算子没有 `judge`，放进 `allOf` 必得 `JUDGE_MISSING`（spec:255 的 B-4 就这么要求），不能进「形状类」分子，否则 S-06 的「合计 = 0」永远达不成。样本：`checklistTable` 是 `kind:'text'`、`args: {}`（D-15，`operators.ts:481-487`） | TC-17 已把口径写进「前置」（形状分母只取 `kind === 'judge'`；`not` 位另按有无 `renderNeg` 判）；TC-35 承担「text 进 `allOf` → `JUDGE_MISSING`」 |
| Q-3 | spec:485：「S-15 的 19 份是否因新增算子而改 `index.json`（索引条目增）」 | **已闭环**（判定：spec 已把「可能增」改成「必然变化」并新增 S-20） | spec:40（G-6）、spec:110（§4.2）、spec:365（S-20）；`index.json:199-212` 逐条含 `id`/`args`/`kind`/`form`/`context`/`family` | TC-26 显式排除索引，TC-43 专测索引同步；第 1 轮判「不同意其表述」的理由已被 spec 采纳 |
| Q-4 | spec:486：「H-3 的 `then` 改法是否属于『零输出变化』」 | **同意，已闭环**（判定：spec 已把 G-6 改为「零**字节**变化，允许 args 形状变化」） | spec:40 原文已含「（允许 args 形状变化）」；现状 `whenEq.args` 是 `{ value: {type:'raw'}, then: {type:'args'} }`（`operators.ts:305`），两种旧类型都在被删之列（spec:155） | 不需新用例：TC-26 按字节判，TC-15 按「旧类型不存在」判 |
| Q-5 | spec:487：「C2 会改产物，但『重签基线』是动作不是判据：谁签、签完看什么，没写」 | **同意，需要补一条用例** | 可观察形态在仓内已有两半：基线双向比对（`npm run agents:baseline:check`，`package.json:31`）与变更说明（`check-baseline-note.mjs` 接入 `check-all.mjs:760`，`okRe` = `/^baseline-note ok/`）。二者合起来才构成「这一批的产物变更是被批准的」 | 已补 **TC-42**：基线没跟着产物走 → 红；缺 `baseline-note ok` 行 → 红 |
| Q-6 | spec:488：「`--explain` 若改为独立脚本，S-13 / S-14 的观察命令要跟着改」 | **同意，已闭环**（第 3 轮判定） | 第 2 轮时两处命令不一致（§7.3 已改、§9 未改），现已同步：spec:307 与 spec:393 同文，并都写明「或 `node scripts/common/tools/attribution.mjs`」。命令文本在两处出现但内容一致，不再产生分歧 | 命令仍未收敛到单处；建议后续把 §9 改为「见 §7.3 的命令」，本席不因此判红（内容一致即可执行） |

### 6.4 未决问题（1 项）

**第 3 轮复核（按要求逐条，4 项）**

| 我的 Q | 第 2 轮质询 | spec 本轮修法（锚） | 复核结论 |
|---|---|---|---|
| Q-11 | `STALE_ATTRIBUTION` 漏码表 | spec:243 已补行（`STALE_ATTRIBUTION`，exit 1，新增），位于 `ATTRIBUTION_MISSING`（spec:242）之后、`OP_DUPLICATE`（spec:244）之前 | **仍有残留**：码表已补行（Q-11 主体清零），但 spec:246 仍写「**登记 9 个新码**」——按码表数：新增 6 条（spec:230-235）+ 4 条（spec:240-243）= **10 个**，「9 个」与表内行数不符 → 转 **Q-15** |
| Q-12 | §9 命令与 §7.3 不一致 | spec:393 已改为 `npm run agents:generate -- --explain`（或 `node scripts/common/tools/attribution.mjs`），与 spec:307 同文 | **清零** |
| Q-13 | §9 仍写遍历 `fixtures` | spec:390 已改为「遍历 `operator-cases.ts` 的 `loadCases` 夹具（`OpCase { value, args, input?, expect }`），执行率 100%」 | **清零**（TC-21 的「前置」与本条一致） |
| Q-14 | S-02 标点口径 | spec:351 已改为「取四个算子实现里的中文**词**，断言不含任何业务名词（用 `vocab` 中文值做黑名单），不按标点比对」 | **清零**（TC-13 的步骤与本条逐字对应） |

**结论**：Q-11～Q-14 中 3 项清零（Q-12、Q-13、Q-14）、1 项仍有残留（Q-11 → Q-15）。Q-01～Q-10 已全部闭环（第 3 轮复检仍成立），故 **Q-01～Q-14 除 Q-11 的计数尾巴外全部闭环**。

**未决清单（1 项）**

| # | 原文怎么写的 | 为什么测不了 | 建议怎么改 |
|---|---|---|---|
| Q-15 | spec:246：「因此『登记 **9 个新码**』是本 spec 的第 0 号前置」 | 与码表自相矛盾：spec:230-235 有 6 条「新增」，spec:240-243 有 4 条「新增」（`UNMAPPED_STRUCTURE` / `OPERATOR_UNJUDGED` / `ATTRIBUTION_MISSING` / `STALE_ATTRIBUTION`），合计 10 个。按「9 个」登记会漏掉 1 个，漏的那个若恰是 `STALE_ATTRIBUTION` 或 `ATTRIBUTION_MISSING`，TC-38 / TC-44 会红在 exit 2 而不是 exit 1 | 把 spec:246 的「9 个」改成「10 个」（或改成「上表全部新增码」不写数字）。本席 P-4 已按「以码表为准 = 10 个」写，等 spec 对齐 |

未决项非空（1 项），故按判据 4/5 不写「全过、无问题」。

## 7 附录：本文件自查表

| # | 检查项 | 结论 | 依据 |
|---|---|---|---|
| 1 | 依据锚计数 ≥ 2 且来自 ≥ 2 个不同文件 | 成立（引 `spec`、`PRD`、`args.ts`、`walk.ts`、`operators.ts`、`operator-cases.ts`、`sections.ts`、`verify/operators.ts`、`check-doc-nodes.mjs`、`check-all.mjs`、`exitCodes.ts`、`cli.ts`、`package.json`、`_shared.json`、`index.json`，共 15 个来源） | §2、§4、§6 的锚列 |
| 2 | 结论行各带依据锚 | 成立：§6.1 每行有「spec 落地锚」；§6.2 每行带当时的 spec 行号；§6.3 每行「spec 原文（锚）」与「理由与依据」两列均有锚；§6.4 复核表每行「spec 本轮修法（锚）」列有 `spec:行号` | §6.1～§6.4 |
| 3 | 术语有中文解释且非空 | 成立（§0 共 16 条，全部有中文解释） | §0 |
| 4 | 正文问题项为空时须写「全过、无问题」 | 不适用：正文问题项非空（Q-15 未决），已在 §6.4 末行显式说明为何不写该行 | §6.4 |
| 5 | 附录问题项为空时须写「全过、无问题」 | 不适用：同上，附录未决项与正文同一批（1 项 Q-15），非空 | §6.4、本表第 4 行 |
| 6 | 越界声明 | 本轮未越界：只写本文件；未改 spec / PRD / 业务代码 / `data/`；未执行任何命令（本席无命令授权），因此不产生「越界处置动作」条目 | 文首声明 |
| 7 | 未代填他人签名 | 成立：只署 senior-sdet；spec / PRD 作者与签字位留空，spec 侧处置由 spec 作者声明；主 agent 的修改与建议本席逐条判定并署名，未代其签字 | 文首声明、§6 |
| 8 | 用例编号连续、无缺号 | 成立：TC-01 ～ TC-44，共 44 条（TC-44 由主 agent 建议的「TC-45」落位；建议的「TC-44 专测 S-21」未采纳、内容并入 TC-41，故无空号）。复算须限定在 §4 区间：全文匹配 `^\| TC-\d\d \|` 会命中 51 行（44 条用例 + §5 台账中以 `\| TC-xx \|` 起头的 7 行：TC-15、TC-21、TC-23、TC-26、TC-40、TC-42、TC-43），故复算命令为 `(Select-String -Path docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design-testcase.md -Pattern '^\| TC-\d\d \|').Count - 7` 应得 44（本席未获命令授权，未实跑；用 Grep 只读核对命中 51 行） | §4.1～§4.5、§5 |
| 9 | 必填五段齐全 | 成立：每条用例行都有「覆盖 / 前置 / 步骤 / 预期 / 判据」五列，无空格 | §4.1～§4.5 |
| 10 | 硬要求覆盖度 | 成立：§6.2 的 B-1～B-11 逐条一条（TC-01～TC-11，11 条，未合并）；§8.1 的 S-01～S-15（TC-12～TC-26）+ S-20（TC-43）/ S-21（TC-41）；§8.2 的 S-16～S-19（TC-27～TC-30）；§9 的 8 类负例注入逐类一条（TC-31～TC-38） | §3 覆盖矩阵、§4 |
| 11 | 产物字符串断言标层 | 成立：TC-22（L1）、TC-23（L2）、TC-24/25/37/38/39/44（L3）、TC-13/15/18/19/20/41（源码层）、TC-26/42/43（字节层 / 索引层），每行均在「判据」列写明为何不写成真值断言 | §4 各用例「判据」列 |
| 12 | 预期可判定 | 成立：每条「预期」只给错误码、退出码、`expect true\|false` 或可观察串，无「正常」「正确」类词 | §4 各用例「预期」列 |
| 13 | 主 agent 第 2 轮 4 条建议逐条有判定 | 成立：TC-42 采纳、TC-43 采纳、TC-44（S-21 版）不采纳并写明理由、TC-44（`ATTRIBUTION_MISSING`）采纳 | §4.5、§6.1～§6.2 |
| 14 | 主 agent 第 2 轮 3 条收紧建议逐条有判定 | 成立：TC-13 采纳（词为单位 + 黑名单）、TC-04 采纳（显式 `args: {}`）、TC-26 采纳（只留 18+1 / 哈希 / 索引单列） | §4.1、§4.2 |
| 15 | 第 3 轮按要求完成的三件事 | 成立：①§6.4 对 Q-11～Q-14 逐条给「清零 / 仍有残留」；②因仍有残留，§6.4 未改为「未决问题（0 项）」，而是列明残留为 Q-15 并指明 spec:246；③文首「轮次记录」已改为第 3 轮 | §6.4、文首 |
| 16 | spec 行号重核 | 成立：§6.1 新增 `STALE_ATTRIBUTION` 行（spec:243）后，该行以下引用整体 +1，本版已全量重核（例：B-5 由 255 → spec:256、S-02 由 350 → spec:351、§9 命令由 392 → spec:393、§13 Q-5 由 486 → spec:487） | §3、§4、§6 的锚列 |
