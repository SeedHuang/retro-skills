# 交付审计：文档节点引擎与算子正交（plan 对 spec / testcase 的承接）

> 审计席：`reviewer-audit`（本席，只署本实例名）
> 日期：2026-11-30
> 审计对象（只读，未改动）：`docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design.md`（下称 spec）、`docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design-testcase.md`（下称 testcase）、`docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md`（下称 plan）、`docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md`（下称 PRD）
> 适用范围：仓库 `d:\Seed\retro-skills`，主线工作区，2026-11-30 时点；只核对文档承接与可执行性，不评价实现质量（实现尚未发生）。
> 回答目标：这份 plan 能否作为 Task 0～Task 15 的执行依据——即 spec 的失败面 / 验收判据 / 假设、testcase 的 89 条用例，是否都有任务承接；每个任务是否具备确切文件、接口（Consumes/Produces）、测试代码、运行命令、预期结果、回滚/commit；是否违反 plan 自己的 Global Constraints。
> 判定口径：P0 = 无法执行或结论错误；P1 = 漏覆盖、判据不可核、与 spec 冲突；P2 = 改进建议（三态：建议 / 影响 / 状态）。
> 越界声明：本席只写本文件；未改 spec / testcase / plan / PRD / 业务代码 / `data/`；未 commit、未 push、未建分支；越界处置动作计数 = 0，故不产生「越界而未声明」。
> 命令声明：本次会话未提供命令通道（本席仅有读写/检索工具），**未执行任何命令**；下文所有命令均为交执行者复算的可复算口径，本席的实证一律用 `文件:行号` + 该行原文子串给出。
> 问题项：正文（§4–§6）非空（P0 3 / P1 18 / P2 11），故按判据不写「全过、无问题」。**Rev.1 结论见 §7：不通过（打回）；Rev.2 见 §9；Rev.3 见 §10；Rev.4 见 §11；Rev.5 见 §12；Rev.6 见 §13；Rev.7 见 §14，结论以 §14 为准（通过）。**

## 0 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 承接 | plan 里某个 Task 的文件 / 步骤 / 判据，能对上 spec 的某条失败面、验收判据或 testcase 的某个 TC 编号 |
| 失败面 | spec §6.1 F-1～F-13 列的「会出错的地方」，每类要有检测码、阻断出口、修法 |
| 判据可核 | 该条判据能用退出码、首行格式或字符串前缀机械观察；不用形容词、不靠人工读一遍 |
| 实现前红 | 判据在实现落地之前必须失败；若实现前已绿，说明该判据没有判别力 |
| 判据失能 | 检查扫不到任何对象（如 0 个模型）却报绿；spec 要求此时必须 exit 1 |
| 幽灵项 | 用分隔符 join 再 split 传子节点文本时，0 个子节点会切出 1 个空串元素，渲染层误当 1 项 |
| 冻结输入集 | 每个判定算子的一组固定输入与期望值，回归与等价声明都以它为证；改它必须重冻结 |
| 等价声明（`equivalentTo`） | 两个算子被声明为同一语义时写的三元组（指向方 / 理由 / 冻结集 id），是门唯一接受的「重复但免责」凭据 |
| 实现指纹 | `judge.toString()` 的 sha256，用来抓「函数体逐字相同、`form` 不同」的重复算子 |
| 双源（DUAL_SOURCE） | 同一席同时存在旧 `parts` 与新节点树；不猜优先级，一律红 |
| 逐字节门 | 用 `generate --check` 比较新渲染结果与已提交产物，完全一致才算过 |
| 覆盖表 | 代码常量，逐行列「哪些数据路径被算子登记检查扫过」；新增数据路径不加行即红 |
| 打回清单 | 不通过时逐条列出的「改哪一侧、改成什么、复算命令」 |
| 三态（P2） | 每条改进建议必须写：建议做什么 / 不做的影晌 / 当前状态（未做 / 已记录 / 已放弃） |

## 1 核对项、核对内容、结果、证据

| # | 核对项 | 核对内容 | 结果 | 证据 |
|---|---|---|---|---|
| 1 | 交付物正文：依据多源 | 依据锚计数 ≥ 2 且来自 ≥ 2 个不同文件 | hit（reason：本文件锚来自 plan、spec、testcase、PRD、`package.json`、`exitCodes.ts`、`render.ts`、`operators.ts`、`verify/operators.ts`、`families/operator.ts`、`operators.test.ts`、`check-all.mjs`、`check-waivers.mjs`、`check-model-values.mjs`、`_shared.json`、`detective-observer/index.json` 共 16 个来源） | 本文件 §2 A3、§5–§7 各「依据锚」列 |
| 2 | 交付物证据：结论行各带依据锚 | 每条 P0/P1/P2 结论行都有 `文件:行号` | hit（reason：§5 3 条、§6 18 条、§7 11 条，每条「依据锚」列均非空且带原文子串） | 本文件 §5、§6、§7 |
| 3 | 交付物正文：术语有中文解释 | 中文解释非空 | hit（reason：§0 共 14 条，解释列全部非空） | 本文件 §0 |
| 4 | 交付物正文：无问题时写「全过、无问题」 | 问题项为空时该行必须存在 | na（reason：正文问题项非空——P0 3 条 + P1 18 条，该行不适用） | 本文件 §5、§6 |
| 5 | 交付物附录：无问题时写「全过、无问题」 | 问题项为空时该行必须存在 | na（reason：附录（§7 P2）问题项非空，11 条，该行不适用） | 本文件 §7 |
| 6 | A 节 过程闭环 | A1 终态对账、A2 P0/P1 清零、A3 落点抽查 ≥3、A4 P2 三态齐、A5 数字一致、A6 升级项终裁 | miss（reason：A2 未清零、A5 有两处数字不一致，见 §2） | §2 表 |
| 7 | B 节 逐交付物核对 | 交付物 = spec / testcase / plan / 台账 四类，逐类一行 | miss（reason：testcase 与 plan 两侧均有未承接项，见 §3） | §3 表 |
| 8 | 席卡 1：卡片合规 | 字段覆盖必填、建议解法非空、原文引句非空 | hit（reason：§4–§6 每条含「一句话 / 依据锚（含原文子串）/ 处置」三列；处置列非空） | §4、§5、§6 |
| 9 | 席卡 2：级别匹配 | 冲突证据计数 ≥ 2、触发序列非空 | hit（reason：每条 P0 给 ≥2 处冲突证据；触发序列 = 读四输入 → 抽锚核对 → 定级 → 写 audit） | §4 各条「依据锚」；本文件首部 |
| 10 | 席卡 3：答辩合规 | 答辩判定非空、修法落点非空 | hit（reason：§7「打回清单」逐条给「应改哪一侧 + 落点」；本文件不含辩论记录，故无答辩判定项，按「修法落点」口径核） | §7 |
| 11 | 席卡 4：计数一致 | 求和 = 卡片数 | hit（reason：P0 3 + P1 18 + P2 11 = 32 张卡片，§4–§6 实列 32 行） | §4（3 行）、§5（18 行）、§6（11 行） |
| 12 | 席卡 5：轮际对账 | 承诺全部在本轮清单 | miss（reason：plan 自承的 3 项「执行期回填」未进入任何任务步骤，见 P1-04） | plan:1540 |
| 13 | 席卡 6：落点真实 | 抽查锚点行存在 | hit（reason：A3 抽查 7 个仓内锚点，逐条读到原文，见 §2 A3） | §2 A3 表 |
| 14 | 席卡 7：证据复算 | 记录输出首行 = 实际输出首行 | na（reason：本席未获命令通道，无「记录输出首行」可复算；所有实证改为 `path:line` + 原文子串） | 本文件首部命令声明 |
| 15 | 席卡 8：转录核对 | gate-record 摘句行号 | na（reason：执行轮未开始，`gate-record.md` 尚未创建，无摘句可对账；plan 已定义其骨架与路径） | plan:59、plan:67–87 |
| 16 | 禁止 1：越界后不留声明 | 越界处置动作计数 ≥ 1 且正文无声明行即违反 | hit（reason：越界处置动作计数 = 0，正文首部有越界声明；未出现该禁止情形） | 本文件首部越界声明 |
| 17 | 禁止 2：证据栏缺项 | 证据栏空即违反 | hit（reason：全文各表证据列均非空） | 本文件各表 |
| 18 | 禁止 3：代填他人签名 | 所记名称须为本实例名 | hit（reason：全文只署 `reviewer-audit`；spec / testcase / plan 作者一律转述，不代签） | 本文件首部；testcase:3 |
| 19 | 校验：卡片必填字段全在 | 18 个必填字段全覆盖 | hit（reason：核对项/核对内容/结果/证据 → §1；A 节至 A6 → §2；B 节与三列 → §3；结论 → §7；打回清单 → §7） | §1、§2、§3、§7 |
| 20 | 校验：gate-record 行存在 | plan 内定义台账落点与骨架 | hit（reason：Task 0 建档路径与骨架已写死；物理文件待执行轮创建，本轮按「计划轮」不创建） | plan:59、plan:67–87 |

## 2 A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A1 | 终态对账：前序承诺（testcase §6.1 S-01～S-23 自称闭环、plan 自承待回填项）是否兑现在文档里 | 抽查 3 条承诺，锚点与原文一致 | 终态 | hit | 抽查 S-01（`render.ts` 行数 78 与 `renderModel` 在 `:54`）、S-09（147 ms → ≤221 ms）、S-21（`:765` 后 `:767` 前）三条，spec 与仓内原文一致 | 适用 | spec:510、spec:457、spec:516；`src/docgen/infra/render.ts:76`（`export function renderText`，全文 78 行）；`scripts/check-all.mjs:765`（`runCheck('skill-single-source', ...)`）、`:767`（`runCheck('exec-submissions', ...)`） |
| A2 | P0/P1 清零 | P0 = 0 且 P1 = 0 | 终态 | miss | P0 3 条（§4）、P1 18 条（§5）未清 | 适用 | §4、§5 |
| A3 | 落点抽查 ≥3 | 抽查 ≥3 个仓内锚点，行存在且原文可读 | 终态 | hit | 抽查 7 处全部命中 | 适用 | spec:112「`scripts/common/checks/check-doc-nodes.mjs`（新建）」→ 目录 `scripts/common/checks/` 存在；`src/docgen/builders/cli/exitCodes.ts:20`（`// spec §5 / §6.2：未注册算子与未注册键都是业务失败`）与 spec:514 `exitCodes.ts:20-33` 一致；`src/docgen/models/shared/operators.ts:41`（`export const RULE_OPS`）、`:121`（`export const AGENT_OPS`）与 spec:502–503 一致；`src/docgen/models/agents/verify/operators.ts:24`（`export function assertKnownOps`）与 spec:338 一致；`src/docgen/models/shared/test/operators.test.ts:12`（`assert.equal(Object.keys(RULE_OPS).length, 18)`）、`:15`（`assert.equal(RULE_OPS.countGte.fn(3, ...`）、`:20`（`assert.equal(Object.keys(AGENT_OPS).length, 22)`）与 spec:329 逐行一致；`src/docgen/registry/families/operator.ts:25`（`const AGENT_PARAMS`）、`:42`（`mode: 'render'`）与 spec:328 一致；`scripts/check-all.mjs:765`/`:767` 与 spec:516 一致 |
| A4 | P2 三态齐 | 每条 P2 写「建议 / 影响 / 状态」 | 终态 | hit | §6 每条三列齐（「建议 / 影响 / 状态」内嵌于处置列） | 适用 | §6 |
| A5 | 数字一致 | plan 内数字与 spec / testcase 逐一核对 | 终态 | miss | 一致项：36/14/22（plan:946–948 ↔ testcase:143）、40（plan:529 ↔ testcase:140）、11 条布局（plan:333–334 ↔ spec:307–319）、覆盖表 6 行（plan:1088–1091 ↔ spec:333–340）、23 个模型（plan:1193 行模板 ↔ spec:475）、147→221 ms（plan:29、plan:1389 ↔ spec:457）；**不一致项**：容差 30%（plan:92）vs 20%（testcase:147）；冻结集算子数 `>= 30`（plan:850）无取数来源 | 适用 | plan:92、plan:850；testcase:147 |
| A6 | 升级项终裁 | 需他人裁定的事项逐条列出 | 终态 | hit | 升 2 项给 spec 作者/用户：①`ArgSpec` 缺「子 schema 载体」字段（spec:179），②spec:206「`walk` 之外不得再读 `schemaVersion`」与 §5.1 校验路径分工冲突。本席不裁决，只记录应改哪一侧 | 适用 | spec:179、spec:206；plan:263、plan:1178 |

## 3 B 节 按完成判据逐交付物核对

| 项 | 交付物 | 完成判据核对 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | spec（失败面 / 验收判据 / 假设） | 每类失败面、每条 A/D/E 判据、每条 H 假设都有任务承接 | 交付物 | miss | 失败面 F-10（`MissingComponentData` 收窄）与 §6.3 边界无任务；A-6 的文档措辞扫描无任务；H-15～H-25 中 H-16/H-17/H-18/H-23/H-24 由 Task 2/1/8 覆盖，其余靠「全篇按假设落地」一句话带过（plan:1537），无逐条落点 | 适用 | spec:247（F-10 行）、spec:271–276（§6.3）、spec:434（A-6）、spec:567–577（H-15～H-25）；plan:1537 |
| B2 | testcase（89 条 TC） | 每个 TC 至少一个 Task 的「承接」行列出 | 交付物 | miss | 89 条已核（检索式 `^\| TC-\d\d \|` 命中 89）；缺承接 3 条：TC-28、TC-52、TC-55；承接行存在但无实现 6 条：TC-06、TC-18、TC-35、TC-36、TC-85、TC-88 | 适用 | testcase:146（TC-28）、testcase:190（TC-52）、testcase:193（TC-55）；plan 承接行 16 条（检索式 `^\*\*承接：\*\*` 命中 16） |
| B3 | plan：任务要素六项 | 每任务具备 文件 / 接口 / 测试代码 / 运行命令 / 预期 / 回滚+commit | 交付物 | hit | 16 个任务逐项具备；Task 12 的「Test」槽写「既有 `--check` 命令即判据」，spec §10 未要求试点单测落点，可接受 | 适用 | plan:58–63（Task0 六项）、plan:1126–1129（Task10 接口与产出）、plan:1341（Task12 Test 槽） |
| B4 | plan：Global Constraints 遵守 | 逐条核对 12 条全局约束 | 交付物 | miss | 违反 3 条：①「未知项一律红，不设默认放行」——门把 `NODE_TEXT_LEAK` 写死为 0（P0-01）；②「零输出变化只属于 P1a 与 P2」——Task 8 改名 `countGte`（P1-01）会改索引与别名口径；③「先登记错误码再写门」——遵守（Task 1 先于 Task 10） | 适用 | plan:24（未知项一律红）、plan:26（零输出变化）、plan:20（先登记码）；plan:1193、plan:978 |
| B5 | plan：头部「本轮只产出文档」与各任务 Commit | 二者不得自相矛盾 | 交付物 | hit | 不矛盾：plan:16 显式区分「计划轮只产出四份文档」与「执行轮才按各任务末尾 Commit 提交」，Commit 步骤属于执行轮；仅 Task 15 Step 3（送审计）/Step 4（commit）把计划轮产物混进执行序列，按 P2 处理 | 适用 | plan:16（`本轮（计划轮）只产出 spec / testcase / plan / 审计四份文档，不执行下方任务。`）与 plan:102–104（Task0 Commit）不冲突；plan:1490–1499 |
| B6 | plan：门输出格式（spec §10 + TC-11/12/18） | 全量行 7 个计数键 + 逐席 `model=<id>` 行，逐字一致 | 交付物 | miss | 全量行模板一致但有硬编码 0（P0-01）；逐席行完全缺失（P1-05） | 适用 | spec:475、spec:481；plan:1193–1195、plan:1213（`filter((m) => !only \|\| m.id === only)` 后仍走同一 `summarize`，无 `model=` 分支） |
| B7 | plan：性能判据 | 147 ms 基线、≤221 ms 阈值与 spec §9.3 一致 | 交付物 | hit | 一致：阈值 221 出现在 plan:29、plan:1389 与 spec:457；复测容差口径不一致按 P2 处理 | 适用 | plan:29（`≤ 221 ms（基线 147 ms × 1.5）`）、plan:80（台账基线 147 ms）、spec:457 |
| B8 | 台账（`gate-record.md`） | 十类注入与基线记录的落点、骨架、填充任务 | 交付物 | hit | 落点、骨架、填充任务（Task 0 建档 / Task 15 填满）齐备；物理文件待执行轮创建 | 适用 | plan:59（`Create: docs/devworkflows/20261130211230-.../gate-record.md`）、plan:82–87（十类注入骨架）、plan:1480–1483（Task15 填满）、spec:470（注入落点） |

## 4 P0 清单（3 条：无法执行或结论错误）

| # | 一句话 | 依据锚（原文子串） | 冲突 / 影响判据 | 处置 |
|---|---|---|---|---|
| P0-01 | 结构门把「零裸串」计数写死为常量 0，`scanDocNodes` 根本没有 `PROSE_VALUE` 分支——A-1 判据永久绿，真实裸串不会被拦 | plan:1193（`return \`check-doc-nodes ok（${models.length} 个模型 / NODE_TEXT_LEAK=0 UNKNOWN_LAYOUT=...`）、plan:1176–1187（`scanDocNodes` 仅判 `schemaVersion` / 双源 / `assertOrthogonal`）、spec:429（`| A-1 | ... \| `NODE_TEXT_LEAK` 计数 \| = 0 \|`）、testcase:109（TC-06 判据：`断言首条以 `PROSE_VALUE:` 开头`，并注明「由 `check-doc-nodes` 判」） | 违反 plan 自己的 Global Constraints「未知项一律红，不设默认放行」（plan:24）；违反 spec §6.1 F-6 与 F-13 的判据失能口径（spec:243、spec:250） | 改 plan：`summarize` 必须真实统计 `NODE_TEXT_LEAK`（按 `PROSE_VALUE` findings 计数或独立计数器），并在 `scanDocNodes` 补 `PROSE_VALUE:` 产出；改后 `NODE_TEXT_LEAK=$n(/^PROSE_VALUE:/)`，不得写字面 0 |
| P0-02 | 参数 schema 语言里 `args` 类型没有「指向子 schema」的字段，`eq` 又被声明为 `{ value: {type:'args'} }`；而校验器对非对象值直接判 `BAD_ARG`——spec 自己的冻结例 `{"value": 0}` 会被判红 | spec:179（`interface ArgSpec { type: ArgType; required?: boolean; of?: readonly string[]; namespace?: RefNamespace }`，无子 schema 字段）、plan:578（``| `eq` | judge | scalar | value | `{ value: {type:'args'} }`（任意 JSON 值） |``）、plan:282（``if (!isObj(value)) return [`BAD_ARG:${path}`]``）、plan:263（`case 'args': return checkArgs({} as ArgSchema, v, path, ctx, knownOp)`）、spec:390（`{ "eq": { "fingerprint": "sha256:…", "cases": [ { "value": 0, "args": { "value": 0 }, "expect": true } ] } }`）、testcase:211（TC-66 要求「在子 schema 内注入类型错 → 递归校验生效」） | 结论错误：合法模型被判红、TC-66 无法实现；根在 spec 侧类型面缺字段 | 改 spec（升级项 A6-①）：`ArgSpec` 增 `schema?: ArgSchema`（或 `args` 用 `of` 指向子 schema 名）；然后改 plan：`eq` 不用 `args`（新增 `any` 值类型或 `value: { type: 'raw' }`），Task 2 的 `case 'args'` 传子 schema 而非 `{}` |
| P0-03 | 冻结输入集的 `expect` 由脚本凭空生成（骨架例），且无「`judge(case) === expect`」复算——等价声明的回归证据自证，spec 唯一承认的语义等价凭据失效 | plan:883–888（`const cases = prev[id]?.cases ?? [ { value: '', args: {}, expect: false }, ... ]`）、plan:872–874（`fingerprintOf` 只对 cases 做 sha256，不跑 judge）、spec:385（`coversAll` 与 `setSubset` 这类「语义可能互译」的算子只能靠 `equivalentTo` + 冻结集回归（人工声明 + 可复算证据））、plan:847–853（测试只断言 `cases.length >= 3` 与指纹随内容变化） | 结论错误：`OP_DUPLICATE`/`BAD_ARG:*.equivalentTo` 全绿不代表语义已被回归证过；spec §8.3 判据 2、TC-41/TC-46 的判据因此不可核 | 改 plan：`freezeAll` 生成后必须逐条跑 `spec.judge(value, args)` 与 `expect` 比对，不一致即红；`operator-cases.json` 首次冻结须由「judge 复算通过」的用例集构成；测试补一条「篡改 expect 后 `ops:freeze` exit ≠ 0」 |

## 5 P1 清单（18 条：漏覆盖 / 判据不可核 / 与 spec 冲突）

| # | 一句话 | 依据锚（原文子串） | 冲突 / 影响判据 | 处置 |
|---|---|---|---|---|
| P1-01 | Task 8 把 agent 侧 `countGte` 改名 `fieldCountGte`，与 spec「只在 rule 侧删、agent 侧仍叫 `countGte`」及别名表口径直接冲突 | plan:978（``agent `countGte` 改 id 为 `fieldCountGte`（`render` 与 label 不变 → 输出不变）``）、spec:227（``同名仍在表内者（如 rule 侧删 `countGte`、agent 侧仍叫 `countGte`）都不进别名表``）、spec:403（`rule 侧删后只剩 agent 侧一份`）、testcase:171（TC-43：`Select-String -Path src/docgen/models/shared/operators.ts -Pattern 'countGte'` → 1 命中）、testcase:191（TC-53：`!Object.hasOwn(aliases,'countGte')`（同名仍在表内）） | 执行后 TC-43 与 TC-53 至少一条必红；改名还会让「零输出变化」失效（索引条目 id 变） | 改 plan：删掉改名一行，保留 agent 侧 `countGte` 原名；若确需改名，则须同步改 spec §5.3/§8.4 与 TC-43/TC-53（三处一起改，不得只改 plan） |
| P1-02 | Task 4 表尾引了不存在的「spec §7.7」，并把 5 个根本不在两张算子表里的 id 当算子补字段 | plan:595（`| `timingPhrase`/`dispatch`/`dispatchReview`/`workKind`/`reviewKind`（spec §7.7） | text（workKind/reviewKind 为 judge） |`）、spec:333–342（§7 只有 7.1–7.4，无 §7.7）、`src/docgen/models/shared/operators.ts:41`/`:121`（两张表内无这 5 个 id） | 40 口径无法闭合（若真补进去是 45）；Task 4 测试 `assert.equal(all.length, 40)`（plan:529）会红 | 改 plan：删除该行，或在 spec 新增 §7.7 明确这 5 个 id 的登记位置；同步修 `40 = 18 + 22` 的口径表 |
| P1-03 | Task 12 引「spec §7.6」——spec 无该章节（§7.6 是 PRD 的章节） | plan:1365（`按 spec §7.6「不是实现问题，是 schema 缺节点」补组件`）、spec:333–342（§7 仅 7.1–7.4） | 执行者按此找不到条款，试点失败时无判定依据 | 改 plan：锚改为 spec §12.2「布局粒度过粗 → 退回拼串」（spec:540）或 PRD §7.6；写明引用的是 PRD |
| P1-04 | spec §8.3 判据 7（`form↔render` 一对一）与判据 8（observable 只许 judge）无任何实现，plan 自己在 Self-Review 承认缺口并写「执行期回填」 | plan:1532（``判据 7（form↔render 一对一）需在 Task 8 测试里补一条 `form` 唯一性断言``）、plan:1540（`已知执行期须回填`）、spec:382（判据 7）、spec:383（``出现即 `BAD_ARG:<path>:text-op` ``）、testcase:245（TC-85） | 违反 spec §14 不接受项 7「以『以后再补』形式留下未映射的失败面」（spec:597）；TC-85 承接在 Task 5（plan:741）却无对应实现 | 改 plan：Task 8 Step 4 增判据 7（`form` → `render` 映射唯一性）与判据 8（4 条 observable 路径上 `kind:'text'` → `BAD_ARG:<path>:text-op`）的实现与断言；删掉「执行期回填」免责句 |
| P1-05 | spec §10 要求的逐席 `model=<id>` 输出行在门里完全缺失 | plan:1189–1196（`summarize` 只有 `${models.length} 个模型 / NODE_TEXT_LEAK=...`）、plan:1213（`--model` 只过滤模型后仍调同一 `summarize`）、spec:481（`check-doc-nodes ok（1 个模型 / model=detective-observer NODE_TEXT_LEAK=0 ...）`）、testcase:131（TC-18） | TC-18 必红；逐席子集格式（S-19 已定稿）落空 | 改 plan：`summarize` 增 `only` 参数，逐席分支输出 `1 个模型 / model=<id> NODE_TEXT_LEAK=...`（`model=` 后无斜杠），并按 spec:481 逐字 |
| P1-06 | TC-88（P4 后无单席回滚、v1 分支已删）在 plan 里没有任何步骤 | testcase:248（TC-88 判据：`Select-String -Path src/docgen -Pattern 'schemaVersion\s*===\s*1' -Recurse` → 0 命中）、spec:229（`**无单席手段**：v1 分支已删`）、spec:565（H-13：`P4 完成后删 `schemaVersion=1` 分支`）、plan:1436（Task 13 承接列写了 TC-30、TC-88，但 Task 13 四步无删分支动作） | 承接行存在但无步骤；P4 完成判据不可核 | 改 plan：Task 13 增一步「删 `schemaVersion === 1` 分支并跑 TC-88 的两条命令」；或在 Task 13 明确该动作属另一任务并补 Task |
| P1-07 | 两处失败面无实现：`PROSE_VALUE`（裸串）与 `UNKNOWN_NODE:coverage:<path>`（覆盖缺口） | plan:1176–1187（`scanDocNodes` 全文无 `PROSE_VALUE`、无 `coverage`）、spec:243（F-6 检测 = `PROSE_VALUE`）、spec:342（``否则报 `UNKNOWN_NODE:coverage:<path>` ``）、testcase:158（TC-35）、testcase:159（TC-36） | TC-06/TC-35/TC-36 必红；F-6 与 F-9 的「覆盖表本身要红」无着陆点 | 改 plan：`scanDocNodes` 增裸串检测（节点外字面量）与覆盖表常量 `COVERED_PATHS` 的「未登记路径 → `UNKNOWN_NODE:coverage:<path>`」分支 |
| P1-08 | Task 9 把 `seat.description.parts` 列进「已覆盖 6 行」，与 spec 覆盖表把它标为「否（旧形态）」冲突——正是 F-9 禁止的「未扫却记为已覆盖」 | plan:1088–1091（`'checkCriteria.*.observable', 'predicates.*.slots', 'predicates.*.guard', 'outputFormat.checks.*.observable', 'records.*.shape.*.when', 'seat.description.parts'`）、spec:339（`| `seat.description.parts` | 否（旧形态） | `render/sections.ts:322` | `schemaVersion=2` 后走 `walk` |`）、spec:246（`P1a 之前该负例按「未覆盖」记待办，不得记为已覆盖`） | 覆盖表 6 行口径与 spec §7.4 六行内容不一致（spec 第 6 行是 `must/never/outputs/forms`，不是 `parts`）；TC-36 断言「条目数 = 6（含 2 条「否」行）」会把错表判绿 | 改 plan：`COVERED_PATHS` 按 spec §7.4 原六行照抄（末行为 `must/never/outputs/forms`），`seat.description.parts` 单列「v2 后走 walk」不计入已扫 |
| P1-09 | `equivalentTo.cases` 的语义在 plan 里被写成「算子 id」，且门校验的是算子表而不是冻结集 | plan:980（`notContains` 保留并标 `equivalentTo: { id: 'containsAny', reason: '...', cases: 'notContains' }`）、plan:1009（`if (o.equivalentTo && !ops[o.equivalentTo.cases]) out.push(...)`）、spec:154（`equivalentTo?: { id: OpId; reason: string; cases: string }  // cases = 冻结输入集 id`）、spec:377（判据 2：`cases` 指向 `operator-cases.json` 里存在的冻结集） | 判据不可核：把算子 id 当冻结集 id，真实缺冻结集时仍绿 | 改 plan：`cases` 值改为冻结集键（如 `'notContains'` 若冻结集键同名则可，但校验必须 `operatorCases[o.equivalentTo.cases]`）；`assertOrthogonal` 增 `operator-cases.json` 依赖或由调用方注入 |
| P1-10 | 三条用例无承接：TC-28（P2-E2 不接生产数据）、TC-52（批次回滚）、TC-55（产物回滚） | testcase:146（`git diff --stat data/docgen/models/` → 输出为空）、testcase:190（`git revert --no-edit <该批 sha>` 后断言）、testcase:193（`npm run agents:generate` → exit 0；`git status --short output/` → 空）；16 个任务各自 `**承接：**` 行内均无这三条 | 漏覆盖：回滚四层（spec §5.3）只有「单席」与「批次」文字约束（plan:30），无任务级验证 | 改 plan：Task 3 承接列补 TC-28；Task 0 或 Task 15 补一条「回滚演练」步骤承接 TC-52/TC-55 |
| P1-11 | `noCase` 用「输入 JSON 字符串里包含算子 id」当覆盖判据，且测试只跑 3 席却声称 18 席 | plan:801（`if (!pos.some((p) => p.expect === 'pass' && JSON.stringify(p.input ?? {}).includes(op)))`）、plan:764–769（`for (const seat of ['reviewer-qa', 'reviewer-audit', 'detective-observer'])`）、spec:369（`每个 criterion 的 `observable` 每个算子都要被至少一条 `positive` 的 `expect: 'pass'` … 覆盖`）、testcase:141（TC-23） | 判据不可核：字符串包含 ≠ judge 在该输入上 pass；18 席里 15 席无断言 | 改 plan：覆盖判据改为「用该算子的 `judge` 跑 `positive.input`，须为 true」；测试遍历 18 席目录（或由目录枚举，不硬编码 3 席） |
| P1-12 | Task 5 的语义单测只有负例，无一条正例断言 | plan:647–676（`test('每个判定算子在负例输入上返回 false'`，全表 `assert.equal(o.judge!(...), false, id)`）、spec:369（正例与负例各至少一条）、testcase:232（TC-77：`断言正反各 ≥1`） | 漏覆盖一半：judge 恒返回 false 也能过该测试 | 改 plan：Task 5 Step 1 每个算子补至少一条 `expect: true` 的正例断言 |
| P1-13 | Task 9 给 `assertKnownOps` 加了第二参数 `{strictCoverage: true}`，但 Interfaces 只声明单参，且该分支无实现 | plan:1075（`assertKnownOps({ records: ... }, { strictCoverage: true })`）、plan:1057（`Consumes: `assertKnownOps(model)`（既有）`）、`src/docgen/models/agents/verify/operators.ts:24`（`export function assertKnownOps(model: Record<string, unknown>): string[]`）、plan:1076（`assert.ok(f.every((x) => x.startsWith('UNKNOWN_OPERATOR:'))` —— 全真断言，形同空检查） | 判据不可核（该测试恒绿）；接口签名与既有实现不符 | 改 plan：Interfaces 写明新增可选参数与语义；`strictCoverage` 分支产出 `UNKNOWN_NODE:coverage:<path>` 并断言其前缀（与 P1-07 合并实现） |
| P1-14 | Task 15 的示例注入命令在 CJS 下不可执行（`node -e` 里用顶层 await + `import()`） | plan:1482（``Run（示例，其余按 spec §6.4 表）：`node -e "const {assertOrthogonal}=await import('./src/docgen/models/shared/operators.ts')"``） | 无法执行：`node -e` 默认 CJS，顶层 await 报 SyntaxError | 改 plan：改为 `node --input-type=module -e "..."` 或落一个 `tmp/` 脚本；并把「红 → 绿」两次输出首行写回台账（承接 TC-80） |
| P1-15 | Task 8 Step 1 的测试调用两个未定义函数，且未 import 派生表 | plan:947–948（`assert.equal(RULE_OPS_LEN(), 14)` / `assert.equal(AGENT_OPS_LEN(), 22)`）、plan:943（`import { OPERATORS, assertOrthogonal } from '../operators.ts'`） | 无法执行：测试文件本身跑不起来 | 改 plan：改为 `Object.keys(RULE_OPS).length` / `Object.keys(AGENT_OPS).length` 并补 import（与 TC-25 判据一致） |
| P1-16 | walker 用 `\u0000` join/split 传子节点文本：0 个子节点切出 1 个空串（幽灵项），且「1 个空串子节点」与「0 个子节点」不可区分 | plan:467（`texts.push(L.render(inner.text.split('\u0000'), ...)`）、plan:478（`return { text: texts.join('\u0000'), findings }`）、spec:134（`inline = 子节点拼成一个行内串；each = 每个子节点各占一条`）、testcase:223（TC-73 断言 `out.split('\n').length === 3`）、testcase:247（TC-87 断言 `out.split('\n').length===2`） | 可实现性风险：空 `list` 会渲染出 `- `（多一行）；子节点渲染成空串时行数判断失真；若某节点文本内出现 `\u0000` 会错切 | 改 plan：walker 返回 `{ text, parts: string[] }`（渲染子节点直接传 `parts`），不再用分隔符 join/split；或改用不可出现在产物里的数组结构（不经字符串） |
| P1-17 | `section` 的 `title` 声明为 `ref/shared`（三段式），`render` 却当单键查 `vocab`，与 spec「title（term id）」冲突 | plan:394（`props: { title: { type: 'ref', namespace: 'shared', required: true } }`）、plan:395（`ctx.vocab('sectionTitles', String(p.title))`）、spec:310（`| `section` | 二级标题 + 子块 | `block` | `title`（term id） | 12 段 |`）、spec:187（`shared` 是唯一三段式） | 判据自相矛盾：合法值按 ref 应是 `shared.<表>.<key>`，render 却把整串当词表 key → 产物必错或数据必红 | 改 plan：`title` 改为 `{ type: 'string', required: true }`（词表 id）并按 `vocab('sectionTitles', id)` 使用，或改为两段/三段并拆参；与 spec §7.2 二者取一并对齐 |
| P1-18 | spec 的 F-10（`MissingComponentData` 收窄）、§6.3 一码一义边界、§9.1 A-6 的文档措辞扫描均无任务承接 | spec:247（`` \| F-10 \| 布局已登记但 `render` 实现缺失 \| `MissingComponentData` \| exit 2 \| ``）、spec:265（`收窄为「布局已登记、实现缺失」`）、spec:273（``1. `UNKNOWN_LAYOUT` 不吞 `MissingComponentData` ``）、spec:434（A-6：``docs/` 无「产品已可判」表述``）、plan:1533（Self-Review 声称 §9.1 全覆盖） | 漏覆盖；B1 结论所依据的「F-1～F-13 全覆盖」不成立 | 改 plan：Task 3 或 Task 10 增一步（`MissingComponentData` 只在「已登记 + 缺实现」时抛，`UNKNOWN_LAYOUT` 只在「未登记」时抛，各一条断言）；Task 14 增 `docs/` 措辞扫描（承接 TC-16 后半） |

## 6 P2 清单（11 条：改进建议，三态齐）

> 三态写法：建议 / 影响 / 状态。

| # | 一句话 | 依据锚（原文子串） | 建议 / 影响 / 状态 |
|---|---|---|---|
| P2-01 | 头部「计划轮只产出文档」与 Task 15 的「送审计 + commit」混排 | plan:16（`本轮（计划轮）只产出 spec / testcase / plan / 审计四份文档`）、plan:1490–1499（Step 3 送审计、Step 4 Commit 台账） | 建议：把「送审计」移出任务序列，改为 M0 流程说明；影响：执行者可能误把审计产物纳入执行批次的 commit 范围；状态：未做（本轮只记录） |
| P2-02 | 基线复测容差两处不一致（30% vs 20%） | plan:92（`若与本机 147 ms 相差 >30%`）、testcase:147（`若与本机差异 > 20% 需在台账写明`） | 建议：统一为 30%（plan 侧新写，testcase 侧更新）；影响：台账判定口径二选一，可能出现「该记录却没记录」；状态：未做 |
| P2-03 | 双源判定用真值而非「是否数组」 | plan:1174（`const dup = (d) => !!(d?.parts && (d.layout \|\| d.children))`）、spec:172（`含 `parts` 数组`） | 建议：改 `Array.isArray(d.parts) && ('layout' in d \|\| 'children' in d)`（Task 10 与 Task 11 同改）；影响：`parts: ''`/`parts: {}` 之类非法形态漏判；状态：未做 |
| P2-04 | Task 14 承接列把 TC-79（walker 单测）算到自己名下 | plan:1467（`**承接：** TC-79、TC-80。`）、plan:500（Task 3 已承接 TC-79） | 建议：Task 14 只留 TC-80；影响：承接账重复计数，掩盖真实缺口；状态：未做 |
| P2-05 | `walk` 的 findings 只带路径，不带父布局 id | plan:464（``findings.push(`UNKNOWN_NODE:${p}.children`)``）、testcase:247（TC-87 要求「文本含对应的父布局 id 与 `children`」） | 建议：消息改为 `UNKNOWN_NODE:<path>.children@<父布局 id>`；影响：TC-87 断言不可满足；状态：未做 |
| P2-06 | 越界子节点仍被递归渲染并进入产物文本 | plan:463–467（`for (const kid of kids) if (!childAllowed(...)) findings.push(...)`；随后仍 `walk(kids, ...)` 并 `L.render(inner.text...)`） | 建议：越界后不再把该子节点文本交给父节点（或整节点短路）；影响：红的同时仍产出错误文本，逐字节门会掩盖结构错误；状态：未做 |
| P2-07 | spec 的「`walk` 之外不得再读 `schemaVersion`」与 §5.1 校验路径分工冲突（记录，建议改 spec 侧措辞） | spec:206（`**分流点唯一**：在这两个入口内读一次 `schemaVersion` 并选出 `description` 的取值函数；`walk` 之外不得再读该键。`）、spec:202（校验路径 = `check-doc-nodes` + `walk` 的 findings）、plan:1178（门读 `model.schemaVersion`）、plan:1299（`descriptionOf` 再读一次） | 建议：spec 侧改为「渲染入口之外不得再以分流为目的读该键；校验器读取仅限版本合法性判定」；影响：照字面执行则门无法判 v1/v2，照 plan 执行则与 spec 字面冲突；状态：未做（升级项 A6-②，交 spec 作者裁） |
| P2-08 | testcase §6.2 的两条「spec 内部残留」在 spec 中已消解，属陈旧结论 | spec:342（`（与 F-9 同码；`unknownCoverage` 不是码）`）、spec:187（`（例：`shared.actions.verify`；…`schedule` 本身不是任何表里的 key）`）、testcase:307–308（R-1 称 §7.4 末句「仍写 `unknownCoverage` 红」、R-2 称 `spec:187` 示例为 `shared.actions.schedule`） | 建议：testcase 侧修订 R-1/R-2 为「已闭环」；影响：后续轮次会重复引用两条伪残留，干扰裁决；状态：未做（本轮只记录，不改 testcase） |
| P2-09 | 冻结集测试的算子数用 `>= 30` 且无取数来源 | plan:850（`assert.ok(ids.length >= 30)`）、spec:327（P1b 后 `Object.keys(OPERATORS).length === 36`） | 建议：改为「`ids` 等于 `OPERATORS` 中 `kind === 'judge'` 的键集合」，不写死数字；影响：数字随实现漂移，判据退化为「差不多」；状态：未做 |
| P2-10 | `term` 的 `BAD_ARG` 用例留了「二选一」备注，未定稿 | plan:485（`若 `term` 的 `BAD_ARG` 用例因 `vocab` 返回 `undefined` 未触发，改为在 `term.render` 里 `if (!v) throw`…`）、testcase:222（TC-72 要求第一种为 `BAD_ARG:`） | 建议：定稿为「`term.render` 缺词表项抛 `BAD_ARG`，由 walker 捕获成 finding」；影响：执行者自选路径，可能选到不产出 finding 的一种；状态：未做 |
| P2-11 | `table.props.headers` 用 `string[]`（允许裸串），与 spec「词表 id」及零裸串边界未对齐 | plan:400（`props: { headers: { type: 'string[]', required: true } }`）、spec:313（`| `table` | 表格（表头 + 行） | `{ only: ['row'] }` | `headers: string[]`（词表 id） |`）、spec:25（Global：零裸串） | 建议：改为 `{ type: 'string[]' }` + 追加「每项必须是词表 key」的校验与负例；影响：表头可塞任意中文，零裸串被绕过；状态：未做 |

## 7 结论

- **不通过（打回）。**
- 判据：P0 = 3 > 0，按「P0 不清零不得进执行轮」直接打回；同时 P1 = 18 > 0，不满足 spec §14 M0「审计 P0/P1 清零；用户签字」（spec:583）。

### 打回清单（逐条给「改哪一侧 + 落点 + 复算命令」）

| # | 打回项 | 改哪一侧 | 落点 | 复算命令（交执行者运行） |
|---|---|---|---|---|
| 1 | P0-01 门计数硬编码 | plan | plan:1189–1196 `summarize`；plan:1176–1187 `scanDocNodes` | `npm run check:model` → 首行含 `NODE_TEXT_LEAK=<n>`；注入字面串后 `n ≥ 1` |
| 2 | P0-02 `args` 无子 schema 载体 | spec（升级项）+ plan | spec:179 `ArgSpec`；plan:578、plan:263、plan:282 | `node --test src/docgen/models/shared/test/args.test.ts`（含 `eq` 标量正例） |
| 3 | P0-03 冻结集 self-evident | plan | plan:876–891 `freezeAll`；plan:847–853 测试 | `npm run ops:freeze`；篡改一条 `expect` 后重跑须 exit ≠ 0 |
| 4 | P1-01 `countGte` 改名 | plan（或 spec+testcase 三处同改） | plan:978 | `Select-String -Path src/docgen/models/shared/operators.ts -Pattern 'countGte'` → 1 命中 |
| 5 | P1-02 引 §7.7 与 5 个非注册 id | plan（或 spec 增 §7.7） | plan:595；plan:529 | `node --test src/docgen/models/shared/test/operators-registry.test.ts` → 40 |
| 6 | P1-03 引 §7.6 | plan | plan:1365 | 锚可查到条款（spec §12.2 或 PRD §7.6） |
| 7 | P1-04 判据 7/8 无实现 | plan | plan:1532、plan:1540；Task 8 Step 4 | `node --test src/docgen/models/shared/test/operators-orthogonality.test.ts`（含 `:text-op` 与 form 唯一性断言） |
| 8 | P1-05 逐席行缺失 | plan | plan:1189–1196、plan:1213 | `node scripts/common/checks/check-doc-nodes.mjs --model detective-observer` → 匹配 spec:481 正则 |
| 9 | P1-06 v1 分支未删 | plan | Task 13（plan:1403–1436） | `Select-String -Path src/docgen -Pattern 'schemaVersion\s*===\s*1' -Recurse` → 0 |
| 10 | P1-07 `PROSE_VALUE` / coverage 无实现 | plan | plan:1176–1187 | `node --test scripts/common/checks/check-doc-nodes.test.mjs`（TC-06、TC-36 断言块） |
| 11 | P1-08 覆盖表内容与 spec 不一致 | plan | plan:1088–1091 | `node --test src/docgen/models/agents/test/verify-operators.test.ts` + 逐行对 spec:333–340 |
| 12 | P1-09 `cases` 语义错位 | plan | plan:980、plan:1009 | 删掉冻结集一条后 `npm run check:model` 须报 `BAD_ARG:*.equivalentTo` |
| 13 | P1-10 三条用例无承接 | plan | Task 3 承接列；Task 15 或 Task 0 增回滚演练 | 承接行含 TC-28/TC-52/TC-55 |
| 14 | P1-11 `noCase` 近似判据 + 只测 3 席 | plan | plan:794–808、plan:764–769 | `node --test src/docgen/models/agents/test/report-positive.test.ts` |
| 15 | P1-12 无正例断言 | plan | Task 5 Step 1（plan:631–677） | `node --test src/docgen/models/shared/test/operators-semantics.test.ts`（正反各 ≥1） |
| 16 | P1-13 `strictCoverage` 未声明且空断言 | plan | plan:1057、plan:1073–1077 | 同上测试文件，`coverage` 前缀断言非空检查 |
| 17 | P1-14 顶层 await 命令不可执行 | plan | plan:1482 | 改后命令 exit 0 且首行含 `OP_DUPLICATE` |
| 18 | P1-15 未定义函数 | plan | plan:947–948 | `node --test src/docgen/models/shared/test/operators-orthogonality.test.ts` |
| 19 | P1-16 分隔符幽灵项 | plan | plan:451–480 `walk` | `walk([{layout:'list',children:[]}]).text.split('\n').length === 0`（或按定稿后的 parts 契约断言） |
| 20 | P1-17 `section.title` 类型与用法矛盾 | plan | plan:394–396 | `node --test src/docgen/models/shared/test/walk.test.ts`（section 合法夹具 findings 为空且标题非空） |
| 21 | P1-18 F-10 / §6.3 / A-6 无承接 | plan | Task 3 或 Task 10；Task 14 | 两条断言（未登记 vs 已登记缺实现）+ `Select-String -Path docs -Pattern '产品已可判'` → 0 |

**放行条件（全部满足才可进执行轮）**：P0 3 条清零；P1 18 条清零或降级为 P2 并写明理由；P2 中 P2-07（spec 措辞冲突）、P2-08（testcase 陈旧残留）需由对应作者给出「改 / 不改」的书面结论；M0 签字见 spec:583。

## 8 依据锚与复算命令汇总

| # | 结论 | 依据锚（`path:line` + 原文子串） |
|---|---|---|
| 1 | plan 有 16 个任务、每个都有承接行 | plan:107（`**承接：** TC-80。`）…plan:1502（`**承接：** TC-80。`）；检索式 `^\*\*承接：\*\*` → 16 命中 |
| 2 | testcase 有 89 条用例 | testcase:104（`` \| TC-01 \| §6.4 行1 未登记布局 ``）…testcase:249（`` \| TC-89 \| §4.4:189 ref 段数不符 ``）；检索式 `^\| TC-\d\d \|` → 89 命中 |
| 3 | 算子数 18 / 22 | `src/docgen/models/shared/operators.ts:41`（`export const RULE_OPS`）、`:121`（`export const AGENT_OPS`）；`src/docgen/models/shared/test/operators.test.ts:12`（`length, 18`）、`:20`（`length, 22`） |
| 4 | 现有扫描面 4 条路径 | `src/docgen/models/agents/verify/operators.ts:24`（`export function assertKnownOps`）、`:27`/`:31`/`:32`/`:36`（四条路径） |
| 5 | 单装配路径 78 行、`renderModel` 在 `:54`、`renderModelFrom` 在 `:65` | `src/docgen/infra/render.ts:54`（`export function renderModel<`）、`:65`（`export function renderModelFrom<`）、`:76`（`export function renderText<`） |
| 6 | 接线插入点 | `scripts/check-all.mjs:765`（`runCheck('skill-single-source', ...)`）、`:767`（`runCheck('exec-submissions', ...)`） |
| 7 | 错误码 exit 1 组位置 | `src/docgen/builders/cli/exitCodes.ts:21`（`'UNKNOWN_OPERATOR', 'UNKNOWN_KEY', 'PROSE_VALUE',`）、`:28`（`'BASELINE_NO_NOTE',`）、`:38`（`export function exitCodeFor`） |
| 8 | 索引家族手写表与 `mode` | `src/docgen/registry/families/operator.ts:25`（`const AGENT_PARAMS`）、`:42`（`mode: 'render'`） |
| 9 | 豁免接口签名（plan 调用顺序正确） | `scripts/common/checks/check-waivers.mjs:51`（`export function applyWaivers(findings, waivers)`）、`:57`（`export function loadWaivers(root = REPO)`） |
| 10 | 「扫描 0 个模型」既有口径 | `scripts/common/checks/check-model-values.mjs:110`（`console.error('check-model-values 扫描 0 个模型（判据失能）')`） |
| 11 | `check:model` 现值 | `package.json:16`（`"check:model": "node scripts/common/checks/check-model-values.mjs",`）；`package.json` 内无 `ops:freeze`（scripts 段 `:5`–`:47`） |
| 12 | 性能口径 | PRD:527（`≤ 233 ms（现 155 ms 的 1.5 倍）`）→ spec:457 改为本机 147 ms / ≤221 ms，plan:29、plan:1389 与 spec 一致 |
| 13 | `shared.actions.behavior-check` 是合法实体 | `data/docgen/models/agents/jsons/_shared.json:1362`（`"behavior-check": "行为核实"`）——故 Task 12 该 ref 不成问题；但 `seat.schedule`（`_shared.json` 无该键）仍是 spec:189 已裁的笔误 |

## 9 Rev.2 复审（第二轮，结论以本节为准）

> 席位：`reviewer-audit`（同一实例续审）；日期：2026-11-30。
> 审计对象：spec / plan 的 Rev.2 文本（testcase 未改，仍 89 条；检索式 `^\| TC-\d\d \|` → 89 命中）。
> 适用范围：仓库 `d:\Seed\retro-skills`，主线工作区，Rev.2 时点。回答目标：Rev.1 的 P0 3 / P1 18 是否清零、P2 11 是否有处置结论；若未清，剩余项与修法是什么。
> 命令声明：本会话仍无命令通道，**未执行任何命令**；本节所有实证为 `文件:行号` + 该行原文子串，命令仅为交执行者的复算口径。
> 越界声明：本节只写本文件；未改 spec / testcase / plan / PRD / 业务代码 / `data/`；未 commit、未 push、未建分支；越界处置动作计数 = 0。
> 位置说明：Rev.1 的 §8 是「依据锚汇总」，故本轮复审段顺延为 §9（内容即要求的「复审段」）。§8 第 1、2 行的 plan 行号基于 Rev.1 文本，Rev.2 已漂移；新锚为 plan:164（`**承接：** TC-01、TC-04、TC-08、TC-49、TC-53。`）与 plan:1761（`**承接：** TC-52、TC-55、TC-80。`）。

### 9.1 逐条判定（Rev.1 的 32 条：P0 3 + P1 18 + P2 11）

| 原编号 | 一句话 | 判定 | 依据锚（Rev.2 原文子串） | 说明 |
|---|---|---|---|---|
| P0-01 | 门计数写死 0 | 已清 | plan:1429（`const KEYS = ['PROSE_VALUE', 'UNKNOWN_LAYOUT', ...]`）、plan:1435（`` const counts = `NODE_TEXT_LEAK=${n('PROSE_VALUE')} ...` ``）、plan:22（`` **每个计数都是实际统计值，不得写死 0** ``）、plan:1375（`assert.match(summarize([{ name: 'p', findings: f }]), /NODE_TEXT_LEAK=1/)`） | 计数改实算，并有「注入裸串 → 计数变 1」的反向断言 |
| P0-02 | `args` 无子 schema 载体、`eq` 标量被判红 | 已清 | spec:185（`schema?: ArgSchema              // args 的子 schema（递归校验用；缺省按空 schema）`）、spec:179（`` | 'raw' \| 'term' \| 'term[]' ``）、spec:192（`- `raw`：任意 JSON 值，只判「键存在」`）、plan:676（`` \| `eq` \| judge \| scalar \| value \| `{ value: { type: 'raw', required: true } }` \| ``）、plan:224（`assert.deepEqual(checkArgs(r, { value: 0 }, '$', refCtx), [])`） | spec 增字段、plan 用 `raw`；`eq` 冻结例 `value: 0` 不再被判红 |
| P0-03 | 冻结集 `expect` 自造、无复算 | 已清 | plan:1024（`` if (!cases \|\| cases.length < 3) throw new Error(`operator-cases 缺案例：${id}…`) ``）、plan:1027（`` if (actual !== c.expect) throw new Error(`${id} 案例与 judge 不一致…`) ``）、plan:987（`for (const c of cases) assert.equal(Boolean(spec.judge(c.value, c.args)), c.expect, …)`）、plan:1076（`Step 5: 篡改一条 expect，确认 exit≠0`） | 生成即复算、不一致即抛；补了篡改演练 |
| P1-01 | agent `countGte` 被改名 | 已清 | plan:1169（`` - **agent 侧 `countGte` 保留原 id，不改名**（spec §8.4 行 7…TC-43 要求 `countGte` 恰 1 命中）。 ``）、plan:1247（`` `countGte` 在 agent 侧仍存在 → 都不入表 ``） | 与 spec:227/§8.4、TC-43、TC-53 对齐 |
| P1-02 | 引不存在的 spec §7.7 + 5 个非注册 id | **残留** | plan:694（`**注意**：…是 PRD §7.7 的候选新算子，**不在本次 40 条内**，也不在本任务登记`）、plan:1587（`{ "op": "timingPhrase", "args": { "timing": "trigger.timing" } },`）、plan:1588（`{ "op": "dispatch", "args": { "by": "seat.speaker", … } }`）、plan:1601（`{ "op": "dispatchReview", … }`）、PRD:432（`本节用到 5 个新算子，都不在原 40 条体检清单内，必须与 P0 一并登记`） | 引锚已修（PRD §7.7 真实存在，PRD:430），但 Task 12 的试点 JSON 仍用 3 个未登记算子，且 plan 无登记任务；`walk` 的 `knownOp` 会判 `UNKNOWN_OPERATOR` 并返回空文本 → Task 12 Step 3 的 `--check` exit 0 不可达 |
| P1-03 | 引不存在的 spec §7.6 | 已清 | plan:1595（`按 PRD §7.6 的判伪条件处理`）、PRD:428（`**若 D-1 或 D-5 不成立**：不是实现问题，是 schema 缺节点`） | 锚已改为 PRD §7.6，条款存在 |
| P1-04 | 判据 7/8 无实现 + 「执行期回填」免责 | **残留（判据 8 已清，判据 7 口径错）** | 已清侧：plan:1204（`export function assertObsOnlyJudge(model: Record<string, unknown>): string[] {`）、plan:1156（`assert.match(assertObsOnlyJudge(model)[0], /^BAD_ARG:checkCriteria\.a\.observable\[0\]:text-op/)`）；残留侧：plan:1197（`` else if (a.form === b.form) out.push(`OP_DUPLICATE:${ai},${bi}`) // 判据 7 ``）对 testcase:244（`同一 form 允许对多个算子，但不允许对多个不同 render 实现`） | 「执行期回填」行已删（plan:1792 改为「无」）；但判据 7 实现成「同 `form` 即红」，严于 TC-84，且不比较 `render` 引用 → 合法共形会误红 |
| P1-05 | 逐席 `model=<id>` 行缺失 | 已清 | plan:1437（`` const head = only ? `1 个模型 / model=${only}` : `${models.length} 个模型 /` ``）、plan:1384（`assert.match(summarize([{ name: 'detective-observer', findings: [] }], 'detective-observer'), … model=detective-observer NODE_TEXT_LEAK=0 …)`） | 与 spec:481 的「无斜杠」格式一致 |
| P1-06 | TC-88 / v1 分支未删 | 已清 | plan:1666（`Step 5: 全部迁移完成后删 v1 分支（TC-88）`）、plan:1670（`` if (v !== 2) throw Object.assign(new Error(`UNKNOWN_VERSION:...`) ``）、plan:1673（`Select-String -Path src/docgen -Pattern 'schemaVersion\s*===\s*1' -Recurse`） | 有步骤、有命令、有期望 0 命中 |
| P1-07 | `PROSE_VALUE` / coverage 无实现 | 已清 | plan:536（`` if (typeof kid === 'string') { findings.push(`PROSE_VALUE:${path}.children[${i}]`); return } ``）、plan:1322（`` out.push(`UNKNOWN_NODE:coverage:${p}`) ``） | 两处失败面均有着陆点（coverage 的具体缺陷见 P0-R1） |
| P1-08 | 覆盖表把 `parts` 记为已覆盖 | 已清 | plan:1289（`'outputFormat.checks.*.observable', 'records.*.shape.*.when', 'must/never/outputs/forms',`）、plan:1287（`assert.deepEqual([...COVERED_PATHS], [`） | 六行与 spec:333–340 逐字一致，末行换成 `must/never/outputs/forms` |
| P1-09 | `equivalentTo.cases` 语义错位 | 已清 | plan:1190（`if (a.equivalentTo && verifyCases(cases, a.equivalentTo.cases).length)`）、plan:1062（`export function verifyCases(table: CaseTable, id: string): string[] {`）、plan:1170（`` cases: 'notContains' } ``，由 Task 7 的冻结集表提供） | 校验对象改为冻结集表；Task 8 测试用 CASES 证据表注入 |
| P1-10 | TC-28 / TC-52 / TC-55 无承接 | 已清 | plan:598（`**承接：** TC-01、TC-02、TC-03、TC-27、TC-28、TC-70～TC-75、TC-87。`）、plan:1761（`**承接：** TC-52、TC-55、TC-80。`）、plan:1745（`git revert --no-edit <任一任务 sha>; npm run check; …`）、plan:1746（`Remove-Item output/agents/*.md; npm run agents:generate; git status --short output/`） | 三条均有承接行 + 演练步骤 |
| P1-11 | `noCase` 用字符串包含、只测 3 席 | **残留** | 已清侧：plan:887（`readdirSync(MODELS, { withFileTypes: true })`）、plan:928（`const ok = cases.some((p) => spec.judge!(…)`）；残留侧：plan:919（`const resolveV = (input, args) => args.field ? input[String(args.ofRef)]?.[String(args.field)] : input[String(args.ofRef)]`）与 plan:928（实参 `p.args ?? {}`）——`observable` 的 `ofRef/field` 在 plan:925（`new Set((c.observable ?? []).map((x) => x.op))`）已被丢成纯 id | 18 席枚举已修；但 v 用 positive 自带的 `args` 解析，而 positive 只有 `input/expect`（plan:911）→ `v = input[undefined]` → 判定恒 false → Step 5 的 `noCase` 为空不可达 |
| P1-12 | 只有负例 | 已清 | plan:777（`test('每个判定算子：负例 false、正例 true', () => {`）、plan:782（``assert.equal(o.judge!(good.v, good.args, good.input ?? {}), true, `${id} 正例`)``） | 22 个算子各一正一反 |
| P1-13 | `strictCoverage` 未声明且空断言 | 已清 | plan:1270（`assertKnownOps(model: Record<string, unknown>, opts?: { strictCoverage?: boolean }): string[]`）、plan:1295（`assert.ok(f.some((x) => x.startsWith('UNKNOWN_NODE:coverage:')), f.join(';'))`） | 签名进 Interfaces，断言有前缀（语义缺陷见 P0-R1） |
| P1-14 | 顶层 await 命令不可执行 | 已清 | plan:1738（`node --input-type=module -e "import('./src/docgen/models/shared/operators.ts').then(m=>{…})"`） | 改为 ESM 显式 + `.then`，无顶层 await |
| P1-15 | 未定义 `RULE_OPS_LEN()` | 已清 | plan:1115（`import { OPERATORS, RULE_OPS, AGENT_OPS, assertOrthogonal, assertObsOnlyJudge } from '../operators.ts'`）、plan:1128–1129（`assert.equal(Object.keys(RULE_OPS).length, 14)` / `…(AGENT_OPS).length, 22`） | 与 TC-25 判据一致 |
| P1-16 | `\u0000` 分隔符幽灵项 | 已清 | plan:377（`walk(...): { text: string; parts: string[]; findings: string[] }`（`parts` 与 `text` 一一对应，**不使用分隔符拼串**））、plan:574（`if (r.text !== '') parts.push(r.text)`）、plan:410（`assert.equal(empty.text, '')`） | 空 list 不再产生幽灵行，且有专门断言 |
| P1-17 | `section.title` 类型与用法矛盾 | 已清 | plan:460（`id: 'section', props: { title: { type: 'term', required: true } }, children: 'block',`）、spec:310（`` \| `section` \| 二级标题 + 子块 \| `block` \| `title`（term id） \| ``） | 类型与 spec 一致，render 仍查 `sectionTitles` 词表 |
| P1-18 | F-10 / §6.3 / A-6 无承接 | **残留（A-6 已清，F-10 分工恒真）** | 已清侧：plan:1704（``Run: `Select-String -Path docs -Pattern '产品已可判' -Recurse` ``）；残留侧：plan:1449–1451（`` if (!L) { const registered = (node as LayoutNode).layout in LAYOUTS; return … registered ? `MissingComponentData:…` : `UNKNOWN_LAYOUT:…` } ``） | `registered` 在 `!L` 分支内恒 false → `MissingComponentData` 不可达，F-10（spec:247/265）仍无有效判据；Step 4 补的断言验的是 `BAD_ARG`（F-4），不是 F-10 |
| P2-01 | 头部与 Task 15 混排 | 已处置 | plan:16（`**计划轮**（即本轮）只产出 spec / testcase / plan / delivery-audit 四份文档，审计已在计划轮完成，不进入下方任务序列。`）；Task 15 已无「送审计」步（plan:1748 `Step 3: 全量验收`） | — |
| P2-02 | 容差 30% vs 20% | **未处置** | plan:99（`若与本机 147 ms 相差 >30%`）对 testcase:147（`若与本机差异 > 20% 需在台账写明`） | plan 侧未改、testcase 侧未改，两处口径仍分叉 |
| P2-03 | `parts` 用真值判 | 已处置 | plan:1417（`const isDual = !!desc && typeof desc === 'object' && Array.isArray(desc.parts) && ('layout' in desc \|\| 'children' in desc)`） | 与 spec:172「含 `parts` 数组」一致；Task 11 同步（plan:1534） |
| P2-04 | Task 14 承接 TC-79 | 已处置 | plan:1720（`**承接：** TC-80。`） | — |
| P2-05 | findings 不带父布局 id | 已处置 | plan:538（`` findings.push(`UNKNOWN_NODE:${path}.children@${L.id}`) ``）、plan:401（`assert.match(…, /^UNKNOWN_NODE:.*children@table/)`） | 满足 TC-87 的「含父布局 id」 |
| P2-06 | 越界子节点仍渲染 | 已处置 | plan:537–540（`if (!childAllowed(L.children, kid)) { findings.push(…); return }`）、plan:413（`assert.equal(bad.text.includes('\|'), false, '越界子节点不得进入产物文本')`） | — |
| P2-07 | spec 分流点措辞冲突 | 已处置 | spec:215（`` **分流点唯一**：`descriptionOf(model)` 是唯一「以分流为目的」读 `schemaVersion` 的函数；其余模块（含门）只允许为「版本合法性判定」读该键 ``） | 与 §5.1 校验路径分工不再打架 |
| P2-08 | testcase R-1/R-2 陈旧 | **未处置** | testcase:307（`` \| R-1 \| `unknownCoverage` 与 `UNKNOWN_NODE:coverage:<path>` 两处并存 \| ``）、testcase:308（`` \| R-2 \| `shared.actions.schedule` 这个示例自相矛盾 \| ``）对 spec:342（`` `unknownCoverage` 不是码 ``）、spec:196（`` 例：`shared.actions.verify` ``） | testcase 未改；两条「残留」在 spec 中已消解，属伪残留 |
| P2-09 | 冻结集 `>= 30` | 已处置 | plan:977–980（`const judgeIds = [...Object.values(RULE_OPS), ...Object.values(AGENT_OPS)].filter((o) => o.kind === 'judge').map((o) => o.id).sort()` / `assert.deepEqual(Object.keys(freezeAll()).sort(), judgeIds)`） | 改为派生，不写死数字 |
| P2-10 | `term` BAD_ARG 二选一 | 已处置 | plan:546–550（`try { text = L.render(...) } catch (e) { if ((e as { code?: string }).code === 'BAD_ARG') findings.push((e as Error).message)`）、plan:417（`assert.match(walk([{ layout: 'term', props: { id: '丙' } }], ctx).findings[0], /^BAD_ARG:.*\.props\.id/)`） | 定稿为「先经 `checkArgs` 判 `BAD_ARG`，render 抛 `BAD_ARG` 兜底」 |
| P2-11 | `table.headers` 允许裸串 | 已处置 | plan:466（`id: 'table', props: { headers: { type: 'term[]', required: true } }, children: { only: ['row'] },`） | 与 spec:313「词表 id」一致 |

### 9.2 P0 剩余（1 条）

| # | 一句话 | 依据锚（原文子串） | 影响 | 修法 |
|---|---|---|---|---|
| P0-R1 | `strictCoverage` 把覆盖表第 6 行当「必须存在于模型顶层键」的路径校验，而该行是 `must/never/outputs/forms` 这种复合描述 → 每个模型恒报 `UNKNOWN_NODE:coverage:must/never/outputs/forms`，门恒红 | plan:1320–1322（`` for (const p of COVERED_PATHS) { const root = p.split('.')[0]; if (!scanned.has(root)) out.push(`UNKNOWN_NODE:coverage:${p}`) } ``）、plan:1289（`'outputFormat.checks.*.observable', 'records.*.shape.*.when', 'must/never/outputs/forms',`）、spec:340（`` \| `must` / `never` / `outputs` / `forms` \| 否（无算子） \| — \| 不要求 \| ``）、plan:1423（`out.push(...assertKnownOps(model, { strictCoverage: true }))`） | 判据恒红 = 判据失能：`npm run check:model` 永不为绿，连带 Task 10 Step 6（plan:1472）、Task 12 Step 5（plan:1608）、Task 13 Step 2（plan:1651）、Task 15 Step 3（plan:1750）的 Expected 全部不可达 | 改 plan：`strictCoverage` 只对「要求被扫」的 5 行做存在性校验（第 6 行按 spec:340 是「不要求」，应从校验集合里剔除，或改为分录 `must`/`never`/`outputs`/`forms` 四个键各自的明确口径）；并在 Task 9 测试里补一条「真实模型不得因第 6 行报 coverage」的断言 |

### 9.3 P1 剩余（5 条：4 条残留 + 1 条新发现）

| # | 一句话 | 依据锚（原文子串） | 影响判据 | 修法 |
|---|---|---|---|---|
| P1-R1（原 P1-02） | Task 12 两个试点席的 description 仍用 3 个未登记算子（`timingPhrase` / `dispatch` / `dispatchReview`），plan 无登记任务，PRD 要求与 P0 一并登记 | plan:1587–1588（`{ "op": "timingPhrase", … }` / `{ "op": "dispatch", … }`）、plan:1601（`{ "op": "dispatchReview", … }`）、plan:694（`**不在本次 40 条内**，也不在本任务登记`）、PRD:432（`必须与 P0 一并登记，否则 Demo 与算子治理两张皮`） | Task 12 Step 3 的 `--check` exit 0 不可达；TC-17/TC-21 必红；「零裸串」目标在两席试点处破口 | 改 plan：新增 Task（或 Task 4 的分册步骤）登记这 5 个算子（`kind/domain/context/form/args`，text 者写 `textReason`），并明确它们**不入 40 口径**（口径改为「40 + 5」）；或改 spec §7.2 增能表达「…后」「由 A 调度做 B」的布局 |
| P1-R2（原 P1-04 残留） | 判据 7 实现为「同 `form` 即 `OP_DUPLICATE`」，不比较 `render` 引用，严于 spec §8.3 判据 7 与 TC-84 | plan:1197（`` else if (a.form === b.form) out.push(`OP_DUPLICATE:${ai},${bi}`) // 判据 7 ``）对 testcase:244（`同一 form 允许对多个算子，但不允许对多个不同 render 实现`）、spec:382（`单测断言 `form → render` 一对一`） | `assertOrthogonal(OPERATORS)` 可能在合法表上误红 → Task 8 Step 6 的「测试 PASS」不可达；TC-84 的实际口径（比 `render`）未被验证 | 改 plan：判据 7 改为「同一 `form` 只许对应同一 `render` 引用」——收集 `form → Set<render>`，`size > 1` 才红；测试补「同 form 同 render 不红 / 同 form 不同 render 红」两条 |
| P1-R3（原 P1-11 残留） | `noCase` 的 v 用 positive 自带的 `args` 解析，而 positive 只有 `input/expect`；`observable` 的 `ofRef/field` 被丢成纯 op id → 判定恒 false | plan:925（`for (const o of new Set((c.observable ?? []).map((x) => x.op)))`）、plan:928（`const ok = cases.some((p) => spec.judge!(resolveV(p.input ?? {}, (p.args ?? {}) as Record<string, unknown>), (p.args ?? {}) as Record<string, unknown>, p.input ?? {}))`）、plan:911（`"positive": { "input": { "issueCardFull": { "quote": "证据行" } }, "expect": "pass" }`） | Task 6 Step 5 的「`noCase` 为空」不可达 → 18 席全红；TC-23/TC-16 必红 | 改 plan：遍历 `observable` 时保留完整对象（`ofRef/field/…`），用 observable 的 `args` 调 `judge`：`spec.judge(resolveV(p.input, obs), obs, p.input)`；positive 不需要自带 `args` |
| P1-R4（原 P1-18 残留） | F-10 的「已登记但实现缺失」分工写成恒真式，`MissingComponentData` 分支不可达 | plan:1449–1451（`` if (!L) { const registered = (node as LayoutNode).layout in LAYOUTS; return { … registered ? `MissingComponentData:${…}` : `UNKNOWN_LAYOUT:${…}` } } ``）、spec:247（`` \| F-10 \| 布局已登记但 `render` 实现缺失 \| `MissingComponentData` \| exit 2 \| ``）、spec:265（`收窄为「布局已登记、实现缺失」`） | F-10 仍无有效判据；Self-Review 的「无（F-10 分工在 Task 10 Step 4）」（plan:1786）不成立 | 改 plan：布局表改为「登记项 + 实现表」两段（`LAYOUTS` 只声明 id/props/children，`RENDERERS` 存实现），或对 `render` 缺失（`typeof L.render !== 'function'`）判 `MissingComponentData` 并补一条负例；否则改 spec 侧删掉 F-10 |
| P1-N1（新） | `fields` 递归用空 schema `{}`，会把内嵌观测点对象的 `op`/`args` 两键报 `UNKNOWN_KEY`，与同任务测试的 `[]` 期望冲突 | plan:326（``else out.push(...checkArgs({} as ArgSchema, item.op, `${path}[${i}].op`, ctx, knownOp))``）、plan:249（`assert.deepEqual(checkArgs(f, { fields: [{ key: 'a', op: { op: 'eq', args: { value: 1 } } }] }, '$', refCtx), [])`）、plan:340（``for (const k of Object.keys(value)) if (!(k in schema)) out.push(`UNKNOWN_KEY:${path}.${k}`)``）、spec:201（``- `fields` 专供 `frontmatter`：`{ key: string; op?: Args }[]`…``） | Task 2 Step 4 的 Expected「PASS（8 条）」不可达；TC-86 的「合法样本 `findings.length === 0`」必红 | 改 plan：`fields` 的 `op` 用显式 schema 递归——`checkArgs({ op: { type: 'op' }, args: { type: 'args', schema: … } }, item.op, …)`（或先按 `op` 取算子再取其 `args` schema），并在测试里保留「合法样本为空、子键错报在 `.op.args.…` 上」两条 |

### 9.4 P2 未处置（2 条）

| # | 一句话 | 依据锚（原文子串） | 未处置原因 | 建议处置 |
|---|---|---|---|---|
| P2-02 | 基线复测容差 30% vs 20% | plan:99（`若与本机 147 ms 相差 >30%`）；testcase:147（`若与本机差异 > 20% 需在台账写明`） | plan 侧未改、testcase 侧亦未改，两处仍分叉（按本轮口径「plan 侧改了才算已处置」） | 二选一写死到两侧：建议 plan 改 20% 与 TC-29 对齐，或 testcase 改 30% 与 Task 0 对齐；同时把阈值改「实测值 × 1.5」的措辞同步（plan:99 已有前半） |
| P2-08 | testcase R-1/R-2 属伪残留 | testcase:307（`` \| R-1 \| `unknownCoverage` 与 `UNKNOWN_NODE:coverage:<path>` 两处并存 \| ``）、testcase:308（`` \| R-2 \| `shared.actions.schedule` 这个示例自相矛盾 \| ``）对 spec:342（`` `unknownCoverage` 不是码 ``）、spec:196（`` 例：`shared.actions.verify` ``） | testcase 未改（本轮明确不改 testcase），两条在 spec 中已消解 | 由 testcase 作者（`senior-sdet`）修订 §6.2 为「已闭环」；本轮只记录，不影响 plan 放行 |

### 9.5 复审结论

- **仍不通过（打回）。** P0 剩余 1 条（P0-R1）、P1 剩余 5 条（P1-R1～P1-R4 + P1-N1）、P2 未处置 2 条（P2-02、P2-08）。
- 判据：spec §14 M0 要求「审计 P0/P1 清零；用户签字」（spec:583）——P0 ≠ 0，且 P1 ≠ 0，故不打回不足以放行。
- 进展认定：Rev.1 的 3 条 P0 全部真清（有反向断言，不是改字面）；18 条 P1 中 14 条真清（P1-01/03/05/06/07/08/09/10/12/13/14/15/16/17）、4 条未清（P1-02 属「引锚已修、内容未修」；P1-04/P1-11/P1-18 属部分清）；11 条 P2 中 9 条已处置、2 条未处置。
- 计数一致：Rev.1 卡片 32 张 → 本轮判定为「已清 / 已处置 26 张 + 残留 4 张 + 未处置 2 张 = 32」，另加新增结论 2 张（P0-R1、P1-N1），本轮独立结论共 34 条（26 + 4 + 2 + 2）。检索式复核：plan 承接行 `^\*\*承接：\*\*` → 16（未被删）；testcase TC 行 `^\| TC-\d\d \|` → 89（未变）。

### 9.6 放行条件（全部满足才进执行轮）

1. P0-R1 清零：`strictCoverage` 不再对「不要求」的第 6 行做存在性校验，`npm run check:model` 恢复可绿（复算：`npm run check:model` → 首行 `check-doc-nodes ok（…）` 且 7 个计数键全 0）。
2. P1-R1 清零：3 个试点用算子有登记任务（或在 spec §7.2 增对应布局），Task 12 的 `--check` 可达 exit 0（复算：`node src/docgen/builders/cli.ts generate --kind agent --name detective-observer --check`）。
3. P1-R2 清零：判据 7 比 `render` 引用而非「同 form」（复算：`node --test src/docgen/models/shared/test/operators-orthogonality.test.ts`，含同 form 同 render 不红一条）。
4. P1-R3 清零：`noCase` 用 observable 的 `ofRef/field` 解析 v（复算：`node --test src/docgen/models/agents/test/report-positive.test.ts`）。
5. P1-R4 清零：F-10 有可达分支与负例，或 spec 侧删 F-10（复算：`node --test scripts/common/checks/check-doc-nodes.test.mjs` 含 `MissingComponentData` 断言）。
6. P1-N1 清零：`fields` 的 `op` 用显式 schema 递归（复算：`node --test src/docgen/models/shared/test/args.test.ts` → 8 条全绿）。
7. P2-02、P2-08 由对应作者给出「改 / 不改」的书面结论（前者改数字，后者修 testcase 或确认保留）。
8. M0 签字（spec:583）。

### 9.7 本节依据锚与复算命令

| # | 结论 | 依据锚（`path:line` + 原文子串） | 复算命令（交执行者） |
|---|---|---|---|
| 1 | Rev.2 的 spec 已增 `schema` / `raw` / `term[]` | spec:185（`schema?: ArgSchema`）、spec:179（`` \| 'raw' \| 'term' \| 'term[]' ``）、spec:193（`- `term` / `term[]`：值必须是词表 key`） | `Select-String -Path docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design.md -Pattern 'raw\|term\[\]'` |
| 2 | Rev.2 的 spec 已重写分流点措辞 | spec:215（`其余模块（含门）只允许为「版本合法性判定」读该键`） | 同上，`-Pattern '分流点唯一'` |
| 3 | PRD 确有 §7.6 / §7.7 两节 | PRD:418（`### 7.6 验收标准`）、PRD:430（`### 7.7 Demo 引入的新算子与分隔符归属（B-7、M-9）`） | `Select-String -Path docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md -Pattern '^### 7\.[67]'` |
| 4 | 覆盖表第 6 行是复合描述（非数据路径） | spec:340（`` \| `must` / `never` / `outputs` / `forms` \| 否（无算子） \| — \| 不要求 \| ``）、plan:1289（`'must/never/outputs/forms',`） | `Select-String -Path docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md -Pattern 'must/never/outputs/forms'` |
| 5 | Task 12 仍用未登记算子 | plan:1587（`{ "op": "timingPhrase"`）、plan:1601（`{ "op": "dispatchReview"`）；对照 `src/docgen/models/shared/operators.ts:121`（`export const AGENT_OPS`，表内无这三个 id） | `Select-String -Path src/docgen/models/shared/operators.ts -Pattern 'timingPhrase|dispatchReview'` → 0 命中 |
| 6 | `freezeAll` 已复算 | plan:1027（`if (actual !== c.expect) throw new Error(…`） | `npm run ops:freeze`（篡改一条 `expect` 后须 exit 1） |
| 7 | 门计数已实算 | plan:1435（`` const counts = `NODE_TEXT_LEAK=${n('PROSE_VALUE')} …` ``） | `npm run check:model` → 首行含 7 个键 |
| 8 | testcase 未改（89 条） | testcase:104（`` \| TC-01 \| §6.4 行1 未登记布局 ``）…testcase:249（`` \| TC-89 \| §4.4:189 ref 段数不符 ``） | 检索式 `^\| TC-\d\d \|` → 89 命中 |
| 9 | plan 承接行仍 16 条（Task 0–15） | plan:164（`**承接：** TC-01、TC-04、TC-08、TC-49、TC-53。`）…plan:1761（`**承接：** TC-52、TC-55、TC-80。`） | 检索式 `^\*\*承接：\*\*` → 16 命中 |

## 10 Rev.3 复审（结论以本节为准）

> 席位：`reviewer-audit`（同一实例续审）；日期：2026-11-30。
> 审计对象：spec / plan 的 Rev.3 文本（testcase 同步更新，仍 89 条：检索式 `^\| TC-\d\d \|` → 89 命中）。
> 适用范围：仓库 `d:\Seed\retro-skills`，主线工作区，Rev.3 时点。回答目标：Rev.2 的 P0 1 / P1 5 / P2 2 是否清零、P2 是否有处置结论；若未清，剩余项与修法是什么。
> 命令声明：本会话仍无命令通道，**未执行任何命令**；本节实证为 `文件:行号` + 该行原文子串，命令仅为交执行者的复算口径。
> 越界声明：本节只写本文件；未改 spec / testcase / plan / PRD / 业务代码 / `data/`；未 commit、未 push、未建分支；越界处置动作计数 = 0。
> 结构变化：plan 新增 Task 11A（试点算子登记），任务数 16 → 17，承接行 `^\*\*承接：\*\*` → 17 命中（上一版 16）。

### 10.1 逐条判定（Rev.2 的 8 条：P0-R1 1 + P1-R1～R4/N1 5 + P2-02/P2-08 2）

| 原编号 | 一句话 | 判定 | 依据锚（Rev.3 原文子串） | 说明 |
|---|---|---|---|---|
| P0-R1 | `strictCoverage` 按顶层键判、`must/never/outputs/forms` 恒红 | 已清（改判据形态） | plan:1341–1348（`{ path: 'must/never/outputs/forms', scanned: false },   // 不要求`）、plan:1374–1377（`const paths: string[] = []` / `collectOpPaths(model, '', paths)` / `if (!SCANNED_RES.some((re) => re.test(p))) out.push(...)`）、plan:1383（`**为什么不再按顶层键判**（P0-R1）`）、plan:1326（`assert.equal(clean.some((x) => x.startsWith('UNKNOWN_NODE:coverage:')), false, clean.join(';'))`） | 判据换成「模型里出现的 op 路径是否被扫描面覆盖」，第 6 行标 `scanned:false` 不参与；agent 侧干净模型不再红（rule 侧仍红，见 P0-R2） |
| P1-R1 | 试点 3 个算子未登记、Task 12 不可达 | 已清（登记已补） | plan:1624（`Produces: timingPhrase / dispatch / dispatchReview（kind:'text'）、workKind / reviewKind（kind:'judge'）；OPERATORS 从 36 变 41`）、plan:1644（`assert.equal(Object.keys(OPERATORS).length, 41)`）、plan:1917（`… → 11 → 11A → 12 → …`）、spec:337（`**试点算子单列**（H-27）…登记后为 41`）、spec:589（`| H-27 | PRD §7.7 的 5 个试点算子单列为 P3 前置批次`） | 登记任务与顺序依赖齐备；但登记内容的判定体与 ref 语义仍错（见 P1-N3、P1-N4） |
| P1-R2 | 判据 7 写「同 form 即红」、不比较 render | 已清 | plan:1222–1226（``else if (a.form === b.form) { if (fp(a.render) === fp(b.render)) out.push(`OP_DUPLICATE:...`) else out.push(`BAD_ARG:${ai}.form`) }``）、plan:1172–1176（同 form 同 render → `OP_DUPLICATE`；同 form 异 render → `BAD_ARG:eq3.form`） | 口径与 TC-84 的「比 render」一致，并补了两条反向断言 |
| P1-R3 | `noCase` 用 positive 自带 args 解析 v | 已清 | plan:942–948（`for (const o of c.observable ?? []) { const spec = AGENT_OPS[o.op] … return spec.judge!(resolveV(input, o as Record<string, unknown>), o as …, input)`）、plan:947（`// 用 observable 自己的 ofRef/field 解析被测值（positive 只带 input，不带 args）`） | 被测值与 args 都改用 observable 自身 |
| P1-R4 | F-10 分工恒真、`MissingComponentData` 不可达 | 已清（改为可注入 + 可测） | plan:545–548（`const table = ctx.layouts ?? LAYOUTS` / `if (!L) … UNKNOWN_LAYOUT …` / `if (typeof L.render !== 'function') … MissingComponentData:${L.id}`）、plan:434–435（`const broken = { ...LAYOUTS, para: { ...LAYOUTS.para, render: undefined } }` / `assert.match(walk([{ layout: 'para' }], { ...ctx, layouts: broken }).findings[0], /^MissingComponentData:para/)`）、plan:517（`/** 测试注入用；生产不传，取 LAYOUTS */`） | 分支可达且有负例；生产侧靠静态表不可能触发，属可接受的设计取舍 |
| P1-N1 | `fields` 用空 schema 递归 → `op`/`args` 误报 `UNKNOWN_KEY` | 已清 | plan:327–334（`for (const k of Object.keys(item.op)) if (!['op', 'args'].includes(k)) …` / ``if (typeof opId !== 'string' || !knownOp(opId)) out.push(`UNKNOWN_OPERATOR:...`)``）、plan:246（`test('fields：key 必填、op/args 递归（不把 op/args 误判为未知键）'`）、plan:253（`assert.match(checkArgs(f, { fields: [{ key: 'a', op: { op: 'ghost' } }] }, …)[0], /^UNKNOWN_OPERATOR:/)`） | 合法样本为空的断言成立；但 `op.args` 仍未按其算子 schema 递归（见 P1-N5） |
| P2-02 | 容差 30% vs 20% | 已处置 | plan:99（`若与本机 147 ms 相差 >20%，… （与 testcase TC-29 的 20% 口径一致）`）、testcase:9（`**P2-02 已消**（性能容差统一 20%…）`） | 两侧统一 20% |
| P2-08 | testcase R-1/R-2 属伪残留 | 已处置 | testcase:302（`### 6.2 第 3 轮 2 条已闭环（R-1、R-2，spec 已改）`）、testcase:308（`` \| **已闭环（spec 已改）** \| ``）、testcase:313（`全过、无问题（0 条）。`） | testcase 侧已把两条改「已闭环」并写明 §6.3 未决 0 条 |

### 10.2 P0 剩余（1 条：新发现，由上轮修复引出）

| # | 一句话 | 依据锚（原文子串） | 影响 | 修法 |
|---|---|---|---|---|
| P0-R2 | 新的 `strictCoverage` 收集「模型里所有含 `op` 的路径」并用 5 条 **agent 专用**正则匹配，而门同时扫 5 份 rule 模型；rule 侧的算子路径（`when` / `assert[*]` / `assert[*].allOf[*]`）不在 5 条正则内 → 每份 rule 模型恒报 `UNKNOWN_NODE:coverage:…`，`npm run check:model` 永不为绿 | plan:1374–1377（`collectOpPaths(model, '', paths)` / `SCANNED_RES.some((re) => re.test(p))`）、plan:1351–1357（5 条正则全部形如 `^checkCriteria\.…` / `^predicates\.…` / `^outputFormat\.…` / `^records\.…`）、plan:1479（`out.push(...assertKnownOps(model, { strictCoverage: true }))`）、spec:475（`check-doc-nodes ok（23 个模型 / …）`，23 = 18 agent + 5 rule）、`data/docgen/models/rules/jsons/evidence-before-conclusion/index.json:9-11`（`"when": { "field": "claimsEvidence", "op": "eq",`）、同文件 `:21-25`（`"allOf": [ { "name": "只给出处", "field": "anchor", "op": "notContains",`）、spec:345–350（§7.4 覆盖表只列 agent 路径，无 rule 侧任何行） | 判据恒红 = 判据失能：Task 10 Step 6（plan:1521 `npm run check 全绿`）、Task 12 Step 5（plan:1758）、Task 13 Step 2、Task 15 Step 3 的 Expected 全部不可达 | 改 plan（二选一，须写进 Task 9）：①`strictCoverage` 只对 agent 模型生效（`modelsOf` 带 `kind`，rule 侧不传该 opts）；②补 rule 侧扫描面正则（`^when$`、`^assert\[\d+\]$`、`^assert\[\d+\]\.allOf\[\d+\]$`、`^assert\[\d+\]\.suite…`）并在 spec §7.4 增对应行；同时把「23 个模型」的计数口径写进 Task 10 测试 |

### 10.3 P1 剩余（4 条：均为本轮新发现）

| # | 一句话 | 依据锚（原文子串） | 影响判据 | 修法 |
|---|---|---|---|---|
| P1-N2 | `walk` 的 op 分支只查 `knownOp` 与子节点，**从不校验 `args`**——spec §4.3 判据 4 的「参数同上」在节点层失守，`dispatch.by: 123` 这类错值不会被报 | plan:571–582（`const op = (node as OpNode).op` / `if (!ctx.knownOp(op)) …` / 子节点循环 / `return { text: ctx.opRender?.[op]?.(…) ?? '', findings }`，全段无 `checkArgs`）、plan:549（布局分支有 `checkArgs(L.props, …)`，op 分支无对应）、spec:170（`4. 有 `op`：未登记 → `UNKNOWN_OPERATOR:<id>`；参数同上；逻辑子节点里出现布局节点 → `UNKNOWN_NODE:<path>`。`）、testcase:107（TC-04：夹具 `{op:'dispatch',args:{by:123,…}}` → `断言 x.startsWith('BAD_ARG:') && x.includes('.by')`） | TC-04、TC-19、TC-65、TC-72（ref/枚举/键三类参数错）在节点层不可满足；`check-doc-nodes` 的 `BAD_ARG` 计数对 op 节点恒 0 | 改 plan：`WalkCtx` 增 `opSpec?: (id: string) => OpSpec \| undefined`，op 分支补 `findings.push(...checkArgs(spec?.args ?? {}, args, \`${path}.args\`, ctx.refs ?? {}, ctx.knownOp))`；Task 3 测试补一条「`{op:'dispatch',args:{by:123}}` → `BAD_ARG:…args.by`」 |
| P1-N3 | Task 11A 里 `workKind` 与 `reviewKind` 的 `judge` 源码**逐字相同**，同 `domain`+`context` → 判据 6（实现指纹）必红，而 Task 11A 的测试期望 `assertOrthogonal(...) === []` | plan:1688（`judge: (v, a) => v === a.kind, render: () => '工作类型',`）、plan:1693（`judge: (v, a) => v === a.kind, render: () => '评审类型',`）、plan:1221（``else if (a.domain === b.domain && a.context === b.context && a.judge && b.judge && fp(a.judge) === fp(b.judge)) out.push(`OP_DUPLICATE:...`)``）、plan:1645（`assert.deepEqual(assertOrthogonal(OPERATORS, CASES), [])`） | Task 11A Step 1 的期望不可达（`OP_DUPLICATE:reviewKind,workKind`）；且门会把两个真·不同语义的算子判重复 | 改 plan：让两者判定体不同——`reviewKind` 按 PRD:440 写成带 `redirectTo` 路由的实现（如 `(v, a) => v === a.kind \|\| v === a.redirectTo`），或抽公共 `kindIs(a)` 工厂使 `toString()` 不同；并在 Task 11A 测试补「两 judge 指纹不同」断言 |
| P1-N4 | Task 11A 把「trigger 的**字段**」登记成 `ref/trigger` 的**实体 id**，Task 12 夹具因此写 `trigger.timing` / `trigger.objects` / `trigger.perspective`；而三个 id 都不是 trigger 实体（真实 trigger id 是 `behavior-check` / `qa-review`） | plan:1668（`args: { timing: { type: 'ref', namespace: 'trigger', required: true } },`）、plan:1679–1681（`by: …/ objects: { type: 'ref', namespace: 'trigger', … } / perspective: { type: 'ref', namespace: 'trigger', … }`）、plan:1737（`{ "op": "timingPhrase", "args": { "timing": "trigger.timing" } },`）、plan:1752（`"objects": "trigger.objects", "perspective": "trigger.perspective"`）、spec:194（`` `path` **是该登记表里的实体 id，不是模型字段路径** ``）、`data/docgen/models/agents/jsons/detective-observer/index.json:10`（`"id": "behavior-check",`）与 `:11-15`（`"timing": { "scene": …, "moment": …, "repeat": … }` 是字段）、`data/docgen/models/agents/jsons/reviewer-qa/index.json:11`（`"id": "qa-review",`）与 `:12`/`:17`（`"objects": [` / `"perspective": "qa",` 是字段） | P1-N2 一旦修好，Task 12 两席试点即报 `BAD_ARG` → 逐字节门必红；不修则 args 形状不可核（判据悬空） | 改 plan（与 P1-N2 同批）：把三处参数类型改为能表达「trigger 字段」的形态——推荐 `args: { by: { type: 'ref', namespace: 'trigger' }, field: { type: 'enum', of: ['timing','objects','perspective'] } }`，或新增 `refField` 类型并在 spec §4.4 加一行；Task 12 夹具同步改为 `trigger.behavior-check` + `field: 'timing'` 一类可解析写法 |
| P1-N5 | `fields[*].op.args` 只判「是对象」，不按该算子的 `args` schema 递归 → spec §4.4「`op` 递归校验」只到结构层 | plan:333（``if (item.op.args !== undefined && !isObj(item.op.args)) out.push(`BAD_ARG:${p2}.args`)``，无 schema 校验）、spec:201（``- `fields` 专供 `frontmatter`：`{ key: string; op?: Args }[]`，逐项按 `key` 必填 + `op` 递归校验（S-05）。``）、testcase:246（TC-86 ③：``注入三种：…③`op` 内嵌一个类型错的算子参数`` → ``含 `.fields[0].op` 的子路径``） | TC-86 ③ 的「参数类型错」用例无判据（只有「args 不是对象」会红） | 改 plan：`fields` 分支在 `knownOp(opId)` 通过后取该算子的 `args` schema，对 `item.op.args` 再跑一次 `checkArgs`（`WalkCtx`/`checkArgs` 需能拿到 `OperatorSpec`）；Task 2 测试补一条「`{op:'whenEq',args:{value:…类型错}}` → `BAD_ARG:…fields[0].op.args.…`」 |

### 10.4 P2（未处置 0 条；本轮新记 4 条，均不阻断）

| # | 一句话 | 依据锚（原文子串） | 建议 / 影响 / 状态 |
|---|---|---|---|
| P2-N1 | Task 3 的 Expected 写「PASS（6 条）」，实列 7 个 `test(` 块 | plan:600（`Expected: PASS（6 条）。`）、plan:398/404/411/423/428/432/438（7 处 `test(`，含新增的 `F-10 分工`） | 建议：改为「PASS（7 条）」；影响：执行者按数字核对会误判通过与否；状态：未做 |
| P2-N2 | `COVERED_PATHS` 六行与 spec §7.4 表不同构（缺 `seat.description.parts` 行），但 Interfaces 仍称「逐字一致」 | plan:1300（`COVERED_PATHS: readonly string[]`（与 spec §7.4 六行逐字一致））、plan:1341–1348（六行：4 条 agent + `records` + `must/never/outputs/forms`）、spec:349（`` \| `seat.description.parts` \| 否（旧形态） \| … \| ``）、testcase:159（TC-36 预期「条目数 = 6（含 2 条「否」行）」） | 建议：常量补 `{ path: 'seat.description.parts', scanned: false }` 并改 Interfaces 措辞，或改 spec §7.4 合并该行；影响：TC-36「2 条否行」与常量不一致，规范源与代码表各说一套；状态：未做 |
| P2-N3 | Self-Review 未反映本轮新增的 H-27 与 41 口径 | plan:1947（`` \| §13 H-1～H-25 \| 全篇按假设落地 \| … H-24 由 Task 8 Step 7 体现 \| ``）、spec:589（`` \| H-27 \| PRD §7.7 的 5 个试点算子单列为 P3 前置批次 … ``）、spec:337（`登记后为 41`） | 建议：Self-Review 增一行「§7.3 41 口径 + H-27 → Task 11A；H-25/H-26 说明落点」；影响：审阅者按 Self-Review 核对会漏掉 11A 的存在；状态：未做 |
| P2-N4 | Task 10 的 Files 仍列「修改 `walk.ts`（`MissingComponentData` 分工）」，但 Step 4 已改为只复跑 Task 3 的测试 | plan:1409（`` - Modify: `src/docgen/models/shared/walk.ts`（`MissingComponentData` 分工） ``）、plan:1499（`F-10 分工已在 Task 3 落地（UNKNOWN_LAYOUT vs MissingComponentData），此处只补一条门级断言`） | 建议：删掉该 Files 行（或改为 Test 行）；影响：同一文件在两处被声明修改，回滚边界不清；状态：未做 |

### 10.5 复审结论

- **仍不通过（打回）。** P0 剩余 1 条（P0-R2）、P1 剩余 4 条（P1-N2/N3/N4/N5）、P2 未处置 0 条（新记 4 条不阻断）。
- 判据：spec §14 M0 要求「审计 P0/P1 清零；用户签字」（spec:583）——P0 ≠ 0 且 P1 ≠ 0。
- 进展认定：Rev.2 的 8 条结论 **8/8 全部处置**（P0-R1 换判据形态、P1-R1 补 Task 11A、P1-R2 比 render、P1-R3 用 observable 解析、P1-R4 注入式分支、P1-N1 显式 fields 递归、P2-02 统一 20%、P2-08 改「已闭环」）；但本轮**新增** P0 1 条 + P1 4 条，其中 3 条（P0-R2、P1-N3、P1-N4）是上一轮修复引入或暴露的连带问题。
- 计数一致：Rev.2 独立结论 8 条 → 已处置 8 条；本轮新记 9 条（P0-R2、P1-N2～N5、P2-N1～N4），合计本轮判定 17 条（8 + 9）。检索式复核：plan 承接行 `^\*\*承接：\*\*` → 17（新增 Task 11A）；testcase TC 行 `^\| TC-\d\d \|` → 89（未变）。

### 10.6 放行条件（全部满足才进执行轮）

1. P0-R2 清零：rule 侧 `when` / `assert[*]` / `assert[*].allOf[*]` 要么不参与 `strictCoverage`，要么进 `SCANNED_RES` 与 spec §7.4（复算：`npm run check:model` → 首行 `check-doc-nodes ok（23 个模型 …）` 且 7 个键全 0）。
2. P1-N2 清零：`walk` 的 op 分支接 `checkArgs`（复算：`node --test src/docgen/models/shared/test/walk.test.ts`，含 `BAD_ARG:…args.by` 一条）。
3. P1-N3 清零：`workKind` / `reviewKind` 判定体不同（复算：`node --test src/docgen/models/shared/test/operators-demo.test.ts` → `assertOrthogonal(...) === []` 成立）。
4. P1-N4 清零：三处 trigger 参数改为可表达「trigger 字段」的形态，Task 12 夹具同步（复算：`node src/docgen/builders/cli.ts generate --kind agent --name detective-observer --check` / `--name reviewer-qa --check`）。
5. P1-N5 清零：`fields[*].op.args` 按算子 schema 递归（复算：`node --test src/docgen/models/shared/test/args.test.ts`，含 `fields[0].op.args.…` 一条）。
6. P2-N1～N4 由 plan 作者选择「改 / 不改」并写明（不阻断，但需留结论）。
7. M0 签字（spec:583）。

### 10.7 本节依据锚与复算命令

| # | 结论 | 依据锚（`path:line` + 原文子串） | 复算命令（交执行者） |
|---|---|---|---|
| 1 | 覆盖表已改为「路径 + scanned」六条 | plan:1341（`export const COVERED_PATHS: readonly CoveredPath[] = [`）、plan:1347（`{ path: 'must/never/outputs/forms', scanned: false },`） | `Select-String -Path docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md -Pattern 'scanned: false'` |
| 2 | rule 模型确有 `when` / `assert[*]` 的 op | `data/docgen/models/rules/jsons/evidence-before-conclusion/index.json:11`（`"op": "eq",`）、`:25`（`"op": "notContains",`）、`:64`（`"op": "nonEmpty",`） | `Select-String -Path data/docgen/models/rules/jsons/*/index.json -Pattern '"op":\s*"'` → 按算子分组计数 |
| 3 | 5 条扫描面正则只覆盖 agent 路径 | plan:1352–1356（`/^checkCriteria\.[^.]+\.observable…/`、`/^predicates\.[^.]+\.slots\[\d+\]$/`、`/^predicates\.[^.]+\.guard$/`、`/^outputFormat\.checks\[\d+\]\.observable$/`、`/^records\.[^.]+\.shape\[\d+\]\.when$/`） | 同上，`-Pattern 'SCANNED_RES'` |
| 4 | op 分支无参数校验 | plan:571–572（`const op = (node as OpNode).op` / `if (!ctx.knownOp(op)) …`）与 plan:549（`findings.push(...checkArgs(L.props, …)`）对照 | `Select-String -Path docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md -Pattern 'checkArgs\('` → 布局分支 1 处、`fields` 内 1 处（op 分支 0 处） |
| 5 | 两个 judge 源码逐字相同 | plan:1688（`judge: (v, a) => v === a.kind, render: () => '工作类型',`）、plan:1693（`judge: (v, a) => v === a.kind, render: () => '评审类型',`） | `Select-String -Path docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md -Pattern 'v === a.kind'` → 2 命中，文本相同 |
| 6 | 真实 trigger id 与夹具 ref 不符 | `data/docgen/models/agents/jsons/detective-observer/index.json:10`（`"id": "behavior-check",`）、`data/docgen/models/agents/jsons/reviewer-qa/index.json:11`（`"id": "qa-review",`） | `Select-String -Path data/docgen/models/agents/jsons/*/index.json -Pattern '"id": "(timing\|objects\|perspective)"'` → 0 命中 |
| 7 | testcase 已把 R-1/R-2 标「已闭环」 | testcase:302（`### 6.2 第 3 轮 2 条已闭环（R-1、R-2，spec 已改）`）、testcase:313（`全过、无问题（0 条）。`） | `Select-String -Path docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design-testcase.md -Pattern '已闭环'` |
| 8 | 性能容差两侧统一 20% | plan:99（`若与本机 147 ms 相差 >20%`）、testcase:9（`**P2-02 已消**（性能容差统一 20%）`） | `Select-String -Path docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md -Pattern '20%'` |
| 9 | 任务数/承接行 17 条（新增 11A） | plan:1917（`` `Task 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11 → 11A → 12 → 13 → 14 → 15` ``） | 检索式 `^\*\*承接：\*\*` → 17 命中 |

## 11 Rev.4 复审（结论以本节为准）

> 席位：`reviewer-audit`（同一实例续审）；日期：2026-11-30。
> 审计对象：spec / plan 的 Rev.4 文本（testcase 未改，仍 89 条：检索式 `^\| TC-\d\d \|` → 89 命中）。
> 适用范围：仓库 `d:\Seed\retro-skills`，主线工作区，Rev.4 时点。回答目标：Rev.3 的 P0 1 / P1 4 / P2 4 是否清零、P2 是否有处置结论；若仍有新 P0/P1，最小修法是什么。
> 命令声明：本会话仍无命令通道，**未执行任何命令**；本节实证为 `文件:行号` + 该行原文子串，命令仅为交执行者的复算口径。
> 越界声明：本节只写本文件；未改 spec / testcase / plan / PRD / 业务代码 / `data/`；未 commit、未 push、未建分支；越界处置动作计数 = 0。
> 行号漂移提示：Task 2 增行后，plan 中 Task 3 起的所有行号后移（例：任务顺序行 §10.7 记的 plan:1917 → 现为 plan:1960）；本节锚一律按 Rev.4 现文。

### 11.1 逐条判定（Rev.3 的 9 条：P0-R2 1 + P1-N2～N5 4 + P2-N1～N4 4）

| 原编号 | 一句话 | 判定 | 依据锚（Rev.4 原文子串） | 说明 |
|---|---|---|---|---|
| P0-R2 | `strictCoverage` 对 rule 侧 `when`/`assert` 恒红 | 已清 | plan:1383–1391（`const SCANNED_RES: readonly RegExp[] = [` … `/^when(\.\|$)/` / `/^assert\[\d+\]/`，并注 `// rule 侧不在本表 … 但不得报 coverage 误红`）、plan:1384–1387（键名改用 `.*`：`/^checkCriteria\..*\.observable(\[\d+\])?$/` 等）、plan:1357–1358（`const rule = assertKnownOps({ when: { field: 'x', op: 'nonEmpty' }, assert: [{ field: 'y', op: 'empty' }] }, …)` → 断言不报 coverage） | rule 模型实测路径为 `when` 与 `assert[0]`/`assert[0].allOf[0]`（`data/docgen/models/rules/jsons/evidence-before-conclusion/index.json:11`、`:25`、`:64`），均落两条新正则内 |
| P1-N2 | `walk` 的 op 分支不校 `args` | 已清 | plan:601–602（`// 参数校验（spec §4.3 判据 4「参数同上」）：schema 取自算子登记，缺 schema 视为无参数` / ``findings.push(...checkArgs(ctx.opSchema?.(op) ?? {}, (node as OpNode).args ?? {}, `${path}.args`, refsOf(ctx)))``）、plan:548（`const refsOf = (ctx) => ({ ...(ctx.refs ?? {}), knownOp: ctx.knownOp, opSchema: ctx.opSchema })`）、plan:456–461（新测试「op 节点也校验参数」三条断言，含 `BAD_ARG:.*\.args\.by`） | op 分支已接 `checkArgs`，且 `knownOp`/`opSchema` 经 `refsOf` 注入 |
| P1-N3 | `workKind`/`reviewKind` 判定体逐字相同 | 已清 | plan:1731（`judge: (v, a) => v === a.kind, render: () => '工作类型',`）对 plan:1736（`judge: (v) => v === 'readonly', render: () => '只读评审',`）、plan:1696–1697（`reviewKind.judge!('readonly', {}) === true` / `('executable', {}) === false`） | 两函数源码不同 → 实现指纹不撞；`reviewKind` 改为无 args 判定 |
| P1-N4 | trigger 字段被登记成 `ref` 实体 id | 已清 | plan:1711（`args: { timing: { type: 'path', required: true } },   // trigger.timing 这类模型字段路径`）、plan:1723–1724（`objects: { type: 'path', required: true }` / `perspective: { type: 'path', required: true }`）、plan:323（``case 'path': return typeof v === 'string' && ctx.paths?.has(v) ? [] : [`BAD_ARG:${path}`]``）、spec:194（`- `path`：模型内字段路径（如 `trigger.timing` …）`）、spec:591（`` \| H-28 \| 新增 `path` 参数类型（模型内字段路径），与 `ref`（登记实体 id）分工 ``） | 语义分工写进 spec 与 H-28，夹具值与 `trigger.<key>` 白名单一致 |
| P1-N5 | `fields[*].op.args` 不按算子 schema 递归 | 已清 | plan:352–353（`const sub = ctx.opSchema?.(opId)` / ``if (item.op.args !== undefined && sub) out.push(...checkArgs(sub, item.op.args, `${p2}.args`, ctx))``）、plan:264（`assert.match(checkArgs(f, { fields: [{ key: 'a', op: { op: 'eq', args: { nope: 1 } } }] }, '$', c)[0], /^UNKNOWN_KEY:\$\.fields\[0\]\.op\.args\.nope/)`） | 递归到算子 args schema，未知键报 `UNKNOWN_KEY` |
| P2-N1 | Task 3 Expected 写 6 条 | 已清 | plan:630（`Expected: PASS（8 条）。`）；实列 8 个 `test(` 块（plan:416/422/429/441/446/450/456/464） | 数字与测试块数一致 |
| P2-N2 | `COVERED_PATHS` 缺 `parts` 行 | 已清 | plan:1378（`{ path: 'seat.description.parts', scanned: false },      // 否：v2 后走 walk，不是算子扫描面`）、plan:1347（`assert.equal(COVERED_PATHS.filter((p) => p.scanned).length, 4)`） | 六行 = 4 已扫 + 2 不要求，与 spec §7.4 行数一致 |
| P2-N3 | Self-Review 未覆盖 H-27/41 | 已清 | plan:1990（`` \| §13 H-1～H-28 \| … H-26 由 Task 2 体现（`raw`/`term`/`path`/`schema`）；H-27 由 Task 11A 体现 …；H-28 由 Task 2 的 `path` 类型体现 \| ``） | 假设范围与新增两条均列出 |
| P2-N4 | Task 10 Files 仍列 `walk.ts` | 已清 | plan:1438–1442（`Create: check-doc-nodes.mjs` / `Create: check-doc-nodes.test.mjs` / `Modify: package.json:16` / `Modify: scripts/check-all.mjs（:765 后插入）`，无 `walk.ts`） | Files 与 Step 4 的「只复跑」一致 |

### 11.2 P0 剩余（1 条：新发现）

| # | 一句话 | 依据锚（原文子串） | 影响 | 最小修法 |
|---|---|---|---|---|
| P0-R3 | 生产渲染路径没给 `walk` 传 `opRender`，且 3 个 text 试点算子的 `render` 是占位串 → v2 描述里的逻辑节点一律渲染为空/占位文本，试点两席的逐字节门**必然**红 | plan:1634（`return walk([d as never], { knownOp: (id) => !!OPERATORS[id], vocab: () => '' }).text` —— 无 `opRender`、无 `opSchema`）、plan:612（`return { text: ctx.opRender?.[op]?.(…) ?? '', findings }`）、plan:1712（`textReason: 'formatting-only', render: (o) => `每轮${String(o.timing)}后`,` —— 插值的是路径串 `trigger.timing`）、plan:1717（`textReason: 'formatting-only', render: () => '由…调度做…',`）、plan:1726（`textReason: 'formatting-only', render: () => '当…调度对…做…评审',`）、testcase:131（TC-17：`渲染与现卡完全一致` → `generate … --name detective-observer --check` → exit 0）、spec:451（`` \| D-1 \| detective-observer 的 description 与现卡逐字节一致 \| ``） | Task 12 Step 3/5（plan:1802、plan:1815）的 `--check` exit 0 不可达；TC-17、TC-21 必红；P3 出口（D-1/D-5）无判据可达 | 改 plan（两处，不扩面）：①Task 11 的 `descriptionOf` 给 walk 传 `opRender` 适配器（`opRender[id] = (args) => OPERATORS[id].render(args, agentCtx)`，`agentCtx` 复用 `sections.ts` 现有的 `fieldLabel/recLabel/renderObs`）；②Task 11A 把 3 个 text 算子的 `render` 从占位串改成按 `args`+词表解析的真实文案（与现卡逐字一致），并在 Task 11A 测试里加一条「`render` 输出 === 现卡对应片段」 |

### 11.3 P1 剩余（1 条：新发现）

| # | 一句话 | 依据锚（原文子串） | 影响判据 | 最小修法 |
|---|---|---|---|---|
| P1-N6 | 门层构造的 `RefCtx` 只有 `paths`，没有 `seat`/`shared`/`trigger`/`duty`/`record` 实体集；`ref` 类参数因此恒判 `BAD_ARG`（`checkRef` 在表缺失时返回 `BAD_ARG`），而试点算子 `dispatch` 明确用 `ref/seat` 与 `ref/shared` | plan:1513–1518（`out.push(...walk([desc], { knownOp: …, opSchema: …, vocab: () => '', refs: { paths } }).findings)` —— `refs` 仅 `paths`）、plan:310–311（`const table = ctx[a.namespace as 'seat' \| 'trigger' \| 'duty' \| 'record']` / ``return table?.has(parts[1]) ? [] : [`BAD_ARG:${path}`]``）、plan:1716（`args: { by: { type: 'ref', namespace: 'seat', required: true }, do: { type: 'ref', namespace: 'shared', required: true } }`）、plan:1802/plan:1815（Task 12 的 `--check` 与 `npm run check` 期望 exit 0） | 试点两席在 `check:model` 层必报 `BAD_ARG:…args.by` → `npm run check:model` 与 `npm run check` 恒红（Task 10 Step 6、Task 12 Step 5、Task 13 Step 2、Task 15 Step 3 的 Expected 全不可达） | 改 plan：`scanDocNodes` 构造完整 `refs`——`seat` 取共享层席表、`shared` 由 `_shared.json` 的 `actions/schedules/…` 展开为 `<表>.<key>` Map、`trigger/duty/record` 取模型内同名表的 id 集合（与 `paths` 同源），并补一条测试「合法 ref 不报 BAD_ARG、越界 ref 报 BAD_ARG」 |

### 11.4 P2（未处置 0 条；本轮新记 2 条，均不阻断）

| # | 一句话 | 依据锚（原文子串） | 建议 / 影响 / 状态 |
|---|---|---|---|
| P2-N5 | Self-Review 仍写「§4.4 参数 schema（13 种类型）」，而 `ArgType` 已增 `path` 变 14 种 | plan:1975（`` \| §4.4 参数 schema（13 种类型） \| Task 2 \| 无 \| ``）、plan:277–278（`export type ArgType = … \| 'term[]' \| 'path'`）、spec:179（`` \| 'raw' \| 'term' \| 'term[]' \| 'path' ``） | 建议：改为 14 种；影响：读者按 13 核对会漏 `path`；状态：未做 |
| P2-N6 | Task 2 的 Interfaces（Produces）未同步本轮新增：`ArgType` 缺 `path`、`RefCtx` 缺 `paths`/`knownOp`/`opSchema`、`checkArgs` 仍是旧签名 | plan:177（`` type ArgType = 'string' \| … \| 'term[]' ``，无 `path`）、plan:180（`interface RefCtx { seat?…; vocab?: Set<string> }`，无 `paths`/`knownOp`/`opSchema`）、plan:179（`checkArgs(schema: ArgSchema, value: unknown, path: string, ctx: RefCtx): string[]`）；实现侧为 plan:277–297 | 建议：Interfaces 与实现同步（`path`、`paths`、`knownOp`、`opSchema` 四项）；影响：下游（Task 3/10）按 Interfaces 接线会少传 `opSchema`，退回本轮 P1-N2 的旧缺陷；状态：未做 |

### 11.5 复审结论

- **仍不通过（打回）。** P0 剩余 1 条（P0-R3）、P1 剩余 1 条（P1-N6）、P2 未处置 0 条（新记 2 条不阻断）。
- 判据：spec §14 M0 要求「审计 P0/P1 清零；用户签字」（spec:597：`` \| M0（P0） \| 本 spec + testcase + plan + 审计 \| 审计 P0/P1 清零；用户签字 \| ``）。
- 进展认定：Rev.3 的 9 条结论 **9/9 全部处置**（P0-R2 补 rule 正则与 `.*` 键匹配、P1-N2 接 `checkArgs`、P1-N3 改判定体、P1-N4 增 `path` 类型 + H-28、P1-N5 递归 `op.args`、P2-N1～N4 逐条闭环）；本轮新记 4 条：P0-R3、P1-N6 是「P1-N2 落地后暴露的下游缺口」（校验已通、但渲染与实体集没接），P2-N5/N6 属文档同步。
- 计数一致：Rev.3 独立结论 9 条 → 已处置 9 条；本轮新记 4 条（P0-R3、P1-N6、P2-N5、P2-N6），合计本轮判定 13 条（9 + 4）。检索式复核：plan 承接行 `^\*\*承接：\*\*` → 17（Task 0–15 + 11A）；testcase TC 行 `^\| TC-\d\d \|` → 89（未变）。

### 11.6 放行条件（全部满足才进执行轮）

1. P0-R3 清零：`descriptionOf` 传 `opRender` 适配器 + 3 个 text 算子 `render` 产出真实文案（复算：`node src/docgen/builders/cli.ts generate --kind agent --name detective-observer --check` 与 `--name reviewer-qa --check` 均 exit 0）。
2. P1-N6 清零：`scanDocNodes` 构造完整 `RefCtx` 实体集（复算：`npm run check:model` → 首行 `check-doc-nodes ok（23 个模型 …）` 且 `BAD_ARG=0`）。
3. P2-N5、P2-N6 由 plan 作者改或不改并留结论（不阻断）。
4. M0 签字。

### 11.7 本节依据锚与复算命令

| # | 结论 | 依据锚（`path:line` + 原文子串） | 复算命令（交执行者） |
|---|---|---|---|
| 1 | rule 侧 coverage 误报已修 | plan:1389（`/^when(\.\|$)/,`）、plan:1390（`/^assert\[\d+\]/,`）、plan:1357（`const rule = assertKnownOps({ when: … , assert: […] }, { strictCoverage: true })`） | `node --test src/docgen/models/agents/test/verify-operators.test.ts` |
| 2 | op 参数已接校验 | plan:602（`findings.push(...checkArgs(ctx.opSchema?.(op) ?? {}, (node as OpNode).args ?? {}, …)`） | `node --test src/docgen/models/shared/test/walk.test.ts`（含「op 节点也校验参数」一条） |
| 3 | 两个 judge 判定体不同 | plan:1731（`judge: (v, a) => v === a.kind,`）对 plan:1736（`judge: (v) => v === 'readonly',`） | `Select-String -Path docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md -Pattern 'v === a.kind\|v === ''readonly'''` |
| 4 | `path` 类型与 H-28 已入 spec | spec:194（`- `path`：模型内字段路径（如 `trigger.timing` …）`）、spec:591（`` \| H-28 \| 新增 `path` 参数类型 ``） | `Select-String -Path docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design.md -Pattern 'H-28\|模型内字段路径'` |
| 5 | 门层 `refs` 只有 `paths`（P1-N6 证据） | plan:1517（`refs: { paths },`）、plan:311（``return table?.has(parts[1]) ? [] : [`BAD_ARG:${path}`]``） | `Select-String -Path docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md -Pattern 'refs: \{ paths \}'` → 1 命中 |
| 6 | v2 渲染未接 `opRender`（P0-R3 证据） | plan:1634（`return walk([d as never], { knownOp: (id) => !!OPERATORS[id], vocab: () => '' }).text`）、plan:612（`ctx.opRender?.[op]?.(…) ?? ''`） | 同上，`-Pattern 'opRender'` → 定义与 fallback 各 1 处，`descriptionOf` 调用处 0 处 |
| 7 | 试点算子 render 为占位串（P0-R3 证据） | plan:1712（`render: (o) => `每轮${String(o.timing)}后`,`）、plan:1717（`render: () => '由…调度做…',`）、plan:1726（`render: () => '当…调度对…做…评审',`） | 同上，`-Pattern '由…调度做…'` → 1 命中 |
| 8 | testcase 未改（89 条） | testcase:131（`` \| TC-17 \| §9.2 D-1 \| ``）…testcase:135（`` \| TC-21 \| §9.2 D-5 \| ``） | 检索式 `^\| TC-\d\d \|` → 89 命中 |

## 12 Rev.5 复审（结论以本节为准）

> 席位：`reviewer-audit`（同一实例续审）；日期：2026-11-30。
> 审计对象：spec / plan 的 Rev.5 文本（testcase 未改，仍 89 条：检索式 `^\| TC-\d\d \|` → 89 命中）。
> 适用范围：仓库 `d:\Seed\retro-skills`，主线工作区，Rev.5 时点。回答目标：Rev.4 的 P0 1 / P1 1 / P2 2 是否清零；若仍阻断，最小修法是什么。
> 命令声明：本会话仍无命令通道，**未执行任何命令**；本节实证为 `文件:行号` + 该行原文子串，命令仅为交执行者的复算口径。
> 越界声明：本节只写本文件；未改 spec / testcase / plan / PRD / 业务代码 / `data/`；未 commit、未 push、未建分支；越界处置动作计数 = 0。
> 口径约束：只列**阻断项**（判据必红 / 必抛错 / 必不一致）；「执行者可按 spec 自行决定」的实现偏好不计 P1。

### 12.1 逐条判定（Rev.4 的 4 条：P0-R3 1 + P1-N6 1 + P2-N5/N6 2）

| 原编号 | 一句话 | 判定 | 依据锚（Rev.5 原文子串） | 说明 |
|---|---|---|---|---|
| P0-R3 | v2 渲染没接 `opRender`、text 算子 render 是占位串 | **部分清（结构已接、出句仍不可达）** | 已清侧：plan:1697（`function opRenderOf(model: Record<string, unknown>, shared: Record<string, unknown>) {`）、plan:1734–1739（`return walk([d as never], { knownOp: …, opSchema: …, opRender: opRenderOf(model, shared), vocab: …, refs: … }).text`）、plan:1744（`renderModel` / `renderModelFrom` 调 `descriptionOf(M, shared)`）；未清侧：见 §12.2 P0-R4、P0-R5 | 占位串已换成查表实现，但 `opRenderOf` 的查表层级与 ref/path 解析仍与真实数据结构不符 → Task 11A Step 4b 的期望串（plan:1892）与 Task 12 的逐字节门仍不可达 |
| P1-N6 | 门层 `RefCtx` 缺实体集 | 已清 | plan:1521–1538（`export function refsOf(model, shared) {` … `seat: new Set(Object.keys(SEATS))` / `trigger: new Set((model.seat?.triggers ?? []).map((t) => t.id)…` / `duty` / `record` / `shared: sharedIdx` / `vocab`）、plan:1540（`export function scanDocNodes(model, shared = {}) {`）、plan:1593–1598（`const shared = sharedOf(root)` … `scanDocNodes(m.model, shared)`）、plan:1473–1486（新测试「ref 上下文齐全：合法 ref 不报 BAD_ARG，越界 ref 报」） | `state`/`shared`/`trigger`/`duty`/`record` 全给；`SEATS` 实有 `speaker`（`src/docgen/builders/agents/policy/definitions/seats.ts:24` `'speaker': {`，`:25` `display: '议长',`） |
| P2-N5 | Self-Review 写「13 种类型」 | 已清 | plan:2127（`` \| §4.4 参数 schema（14 种类型） \| Task 2 \| 无 \| ``） | 与 `ArgType` 14 项一致（plan:177 含 `'path'`） |
| P2-N6 | Task 2 Interfaces 未同步 | 已清 | plan:177（`` type ArgType = … \| 'term[]' \| 'path' ``）、plan:180（`interface RefCtx { seat?; trigger?; duty?; record?; shared?; vocab?; paths?; knownOp?; opSchema? }`（下游必须传 `opSchema`…）） | Interfaces 与实现对齐（plan:277–297） |

### 12.2 P0 剩余（2 条）

| # | 一句话 | 依据锚（原文子串） | 影响 | 最小修法 |
|---|---|---|---|---|
| P0-R4 | `opRenderOf` 的词表查表读 `shared[t]`，而词表实际在 `shared.vocab[t]` 下 → `timingPhrase` 的 `repeat`/`moment` 查不到，出句退化成 id 串 | plan:1707–1710（`const vocab = (t: string, k: string) => { if (t === 'scenes') return ((shared.timing …)?.scenes ?? {})[k] ?? k; return table(t)[k] ?? k }`，`table = (t) => (shared[t] ?? {})`）、plan:1830（``return `${c.vocab('repeat', t.repeat)}${c.vocab('scenes', t.scene)}${c.vocab('moment', t.moment)}后``）、`data/docgen/models/agents/jsons/_shared.json:279`（`"vocab": {`，其下 `:283` `"repeat": {`、`:280` `"moment": {`） | Task 11A Step 4b 的期望串 `每轮答辩结束后…`（plan:1892）不可达：`vocab('repeat','round')` 得 `round`；Task 12 的逐字节门连带必红 | 改 plan 一行：`const vocab = (t, k) => (t === 'scenes' ? (shared.timing?.scenes ?? {})[k] : (shared.vocab?.[t] ?? {})[k]) ?? k`；`descriptionOf` 的 `vocab`（plan:1738）同改 |
| P0-R5 | 出句实现把 ref/path 实参当裸 key/裸属性路径用：①`label('seat', 'seat.speaker')` 与 `label('action', 'shared.actions.verify')` 直接查表 → 返回整串；②`resolve('trigger.objects')` 从 model 根按属性下降 → `model.trigger` 不存在 → `undefined.map(...)` 抛 TypeError；③Task 12 夹具的 `do` 值 `shared.actions.verify` 与现卡文案不一致（现卡 trigger.action = `behavior-check` → `actions['behavior-check'] = 行为核实`） | ①plan:1837（`` render: (o, c) => `由${c.label('seat', String(o.by))}调度做${c.label('action', String(o.do))}` ``，配 plan:1700–1706 `label` 直接 `SEATS[id]` / `table('actions')[id]`）、②plan:1848（`const objs = (c.resolve(String(o.objects)) as string[]).map(...)`，配 plan:1698 `const resolve = (p) => p.split('.').reduce((o, k) => o?.[k], model)`）、③plan:1887（`{ op: 'dispatch', args: { by: 'seat.speaker', do: 'shared.actions.verify' } }`）与 `data/docgen/models/agents/jsons/_shared.json:1345`（`"verify": "核实",`）、`:1362`（`"behavior-check": "行为核实"`）；卡面现文由 `data/docgen/models/agents/jsons/detective-observer/index.json:34`（`"slot": "action"`）取自 trigger.action = `behavior-check`（同文件 `:17` `"action": "behavior-check",`） | Step 4b 期望 `由议长调度做行为核实`（plan:1892）不可达（实得 `由seat.speaker调度做shared.actions.verify` 类串）；`dispatchReview` 走 reviewer-qa 时抛 TypeError（Task 12 Step 5 `npm run check` 必红） | 改 plan 三处、不扩面：①`label(kind, ref)` 先按 §4.4 拆 id——`seat.<id>`→`id`、`shared.<表>.<key>`→`<key>`，再查表；②`resolve(p)` 把 `trigger.*` 映射到 `seat.triggers[0].*`（`record.*`/`duty.*` 同理），其余仍按属性下降；③Task 12 Step 2 夹具把 `do` 改成 `shared.actions.behavior-check`（与现卡一致），Step 4 的 `objects`/`perspective` 保持 `trigger.objects`/`trigger.perspective` |

### 12.3 P1 剩余

全过、无问题（0 条）。Rev.4 的 P1-N6 已清；本节未发现新的阻断级 P1。

### 12.4 P2（未处置 0 条；本轮新记 1 条，不阻断）

| # | 一句话 | 依据锚（原文子串） | 建议 / 影响 / 状态 |
|---|---|---|---|
| P2-N7 | Task 10 的 Commit 行仍 `git add … walk.ts`，而本任务 Files 已不含 `walk.ts` | plan:1645（`git add scripts/common/checks/check-doc-nodes.mjs scripts/common/checks/check-doc-nodes.test.mjs src/docgen/models/shared/walk.ts package.json scripts/check-all.mjs`）、plan:1440–1442（Files 只有 2 Create + 2 Modify） | 建议：从 `git add` 去掉 `walk.ts`；影响：`git add` 未改文件无害，但回滚边界与 Files 声明不一致；状态：未做 |

### 12.5 复审结论

- **仍不通过（打回）。** P0 剩余 2 条（P0-R4、P0-R5）；P1 剩余 0 条；P2 未处置 0 条（新记 1 条）。
- 判据：spec §14 M0 要求「审计 P0/P1 清零；用户签字」（spec:597）。
- 进展认定：Rev.4 的 2 条 P0/P1 中，P1-N6 真清、P0-R3 只清了结构（`opRender` 已接、占位串已换），出句链路仍有三处与真实数据结构不符，故拆成 P0-R4/R5 继续阻断；P2-N5/N6 均闭环。
- 计数一致：Rev.4 独立结论 4 条 → 已清 3 条 + 部分清 1 条（拆为 2 条新 P0）；本轮新记 3 条（P0-R4、P0-R5、P2-N7），合计本轮判定 7 条（4 + 3）。

### 12.6 放行条件（全部满足才进执行轮）

1. P0-R4 清零：`opRenderOf.vocab` 与 `descriptionOf.vocab` 统一读 `shared.vocab[t]`（`scenes` 仍读 `shared.timing.scenes`）；复算：`node --test src/docgen/infra/test/render-version.test.ts`，Step 4b 期望串成立。
2. P0-R5 清零：`label` 拆 ref id、`resolve` 支持 `trigger.*` 映射、Task 12 夹具 `do` 改 `shared.actions.behavior-check`；复算：`node src/docgen/builders/cli.ts generate --kind agent --name detective-observer --check` 与 `--name reviewer-qa --check` 均 exit 0。
3. P2-N7 由 plan 作者改或不改并留结论（不阻断）。
4. M0 签字（spec:597）。

### 12.7 本节依据锚与复算命令

| # | 结论 | 依据锚（`path:line` + 原文子串） | 复算命令（交执行者） |
|---|---|---|---|
| 1 | `opRender` 已接进 v2 渲染 | plan:1737（`opRender: opRenderOf(model, shared),`）、plan:1697（`function opRenderOf(model, shared) {`） | `Select-String -Path docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md -Pattern 'opRenderOf'` → 定义 1 处、调用 2 处 |
| 2 | 词表实际在 `shared.vocab` 下 | `data/docgen/models/agents/jsons/_shared.json:279`（`"vocab": {`）、`:283`（`"repeat": {`）、`:284`（`"per-round": "每轮"`） | `Select-String -Path data/docgen/models/agents/jsons/_shared.json -Pattern '"(vocab\|repeat\|moment)": \{'` |
| 3 | 适配器查表读的是 `shared[t]` | plan:1699（`const table = (t: string) => (shared[t] ?? {}) as Record<string, string>`）、plan:1707–1710（`vocab` 定义） | 同上，`-Pattern 'shared\[t\]'` |
| 4 | ref 实参是完整串、label 未拆 | plan:1887（`{ op: 'dispatch', args: { by: 'seat.speaker', do: 'shared.actions.verify' } }`）、plan:1837（`c.label('seat', String(o.by))` / `c.label('action', String(o.do))`） | 同上，`-Pattern "c.label\('seat'"` |
| 5 | `resolve` 从 model 根下降，`trigger.*` 无从解析 | plan:1698（`const resolve = (p) => p.split('.').reduce((o, k) => (o as …)?.[k], model)`） | 同上，`-Pattern 'const resolve'` |
| 6 | 现卡 action 是 `behavior-check` | `data/docgen/models/agents/jsons/detective-observer/index.json:17`（`"action": "behavior-check",`）、`data/docgen/models/agents/jsons/_shared.json:1362`（`"behavior-check": "行为核实"`） | `Select-String -Path data/docgen/models/agents/jsons/detective-observer/index.json -Pattern '"action":'` |
| 7 | `SEATS.speaker.display` 为「议长」 | `src/docgen/builders/agents/policy/definitions/seats.ts:24`（`'speaker': {`）、`:25`（`display: '议长',`） | `Select-String -Path src/docgen/builders/agents/policy/definitions/seats.ts -Pattern "'speaker'"` |
| 8 | P1-N6 已清（门有完整 RefCtx） | plan:1521（`export function refsOf(model, shared) {`）、plan:1553（`refs: refsOf(model, shared),`） | `node --test scripts/common/checks/check-doc-nodes.test.mjs`（含「ref 上下文齐全」一条） |

## 13 Rev.6 复审（结论以本节为准）

> 席位：`reviewer-audit`（同一实例续审）；日期：2026-11-30。
> 审计对象：spec / plan 的 Rev.6 文本（testcase 未改，仍 89 条：检索式 `^\| TC-\d\d \|` → 89 命中）。
> 适用范围：仓库 `d:\Seed\retro-skills`，主线工作区，Rev.6 时点。回答目标：Rev.5 的 P0 2 / P1 0 / P2 1 是否清零；若仍有阻断项，最小修法是什么。
> 命令声明：本会话仍无命令通道，**未执行任何命令**；本节实证为 `文件:行号` + 该行原文子串，命令仅为交执行者的复算口径。
> 越界声明：本节只写本文件；未改 spec / testcase / plan / PRD / 业务代码 / `data/`；未 commit、未 push、未建分支；越界处置动作计数 = 0。
> 口径约束：只列**阻断项**（判据必红 / 必抛错 / 文本必不一致）；措辞与写法偏好一律记 P2。

### 13.1 逐条判定（Rev.5 的 3 条：P0-R4、P0-R5、P2-N7；P1 为空）

| 原编号 | 一句话 | 判定 | 依据锚（Rev.6 原文子串） | 说明 |
|---|---|---|---|---|
| P0-R4 | 词表查表层级错（`shared[t]` 应为 `shared.vocab[t]`） | 已清 | plan:1703–1707（`const table = (t: string) => {` / `if (t === 'repeat' \|\| t === 'moment') return ((shared.vocab …)?.[t]) ?? {}` / `if (t === 'scenes') return ((shared.timing …)?.scenes) ?? {}` / `return (shared[t] ?? {}) as Record<string, string>`）、plan:1714（`vocab: (t, k) => table(t)[k] ?? k`） | `repeat`→`shared.vocab.repeat`（`_shared.json:283` `"repeat": {`、`:284` `"per-round": "每轮"`）✓；`scenes`→`shared.timing.scenes`（`_shared.json:8` `"scenes": {`、`:10` `"defense": "答辩"`）✓ |
| P0-R5 | ref/path 实参未解析（label 拿整串、resolve 不认 `trigger.*`） | 已清（detective 侧）/ 遗留一处（见 P0-R6） | plan:1698–1702（`const resolve = (p: string) => {` / `const root = ns === 'trigger' ? ((model.seat…).triggers ?? [])[0] : ns === 'seat' ? model.seat : model` / `return rest.reduce(…)`）、plan:1708–1713（`const label = (_kind: string, ref: string) => { const segs = String(ref).split('.'); const key = segs[segs.length - 1]; … return table(segs[1] ?? '')?.[key] ?? key }`）、plan:1891（`{ op: 'dispatch', args: { by: 'shared.schedules.speaker', do: 'shared.actions.behavior-check' } }`）、plan:1896（`assert.equal(text, '每轮答辩结束后由议长调度做行为核实', text)`） | `resolve('trigger.timing')`→`seat.triggers[0].timing` ✓；`label('schedules','shared.schedules.speaker')`→`议长` ✓（`_shared.json:1523`）；`label('actions','shared.actions.behavior-check')`→`行为核实` ✓（`_shared.json:1362`）；Step 4b 期望串可合成 |
| P2-N7 | Task 10 的 Commit 行仍 `git add … walk.ts` | 已清 | plan:1645（`git add scripts/common/checks/check-doc-nodes.mjs scripts/common/checks/check-doc-nodes.test.mjs package.json scripts/check-all.mjs`，已无 `walk.ts`） | 与 Files（plan:1440–1443）一致 |

### 13.2 P0 剩余（1 条）

| # | 一句话 | 依据锚（原文子串） | 影响 | 最小修法 |
|---|---|---|---|---|
| P0-R6 | `dispatchReview.render` 传给 `label` 的是**表名**（`'objectKinds'`/`'perspectives'`）但实现忽略该参数、改按 ref 段推断表名；这两个实参是**裸 key**（`spec`/`tech-design`/`qa`），推断出空表名 → 回退成原始 key，reviewer-qa 出句退化为 id 串，与现卡显示名不一致 | plan:1708（`const label = (_kind: string, ref: string) => {`，参数名带下划线且未使用）、plan:1712（`return table(segs[1] ?? '')?.[key] ?? key`）、plan:1851（`const objs = (c.resolve(String(o.objects)) as string[]).map((x) => c.label('objectKinds', x)).join('、')`）、plan:1853（`…做${c.label('perspectives', c.resolve(String(o.perspective)) as string)}评审`）、现卡取值依据：`src/docgen/models/agents/render/sections.ts:379`（`objects: pre((one.objects \|\| []).map((o) => shared.objectKinds?.[o] \|\| o).join(…)`）、`:380`（`perspective: pre(shared.perspectives?.[one.perspective as string] \|\| one.perspective \|\| '')`）；词表：`_shared.json:1504`（`"tech-design": "技术方案",`）、`:1519`（`"qa": "测试视角",`） | Task 12 Step 4/5 的 `--name reviewer-qa --check`（plan:1954 一带）与 `npm run check` 必红：出句为 `…对spec、plan、tech-design做qa评审`，现卡为 `…对spec、plan、技术方案做测试视角评审`；TC-21（testcase:135）不可达 | 改 plan 一行：`const label = (kind: string, ref: string) => { const key = String(ref).split('.').pop()!; if (kind === 'seat' \|\| String(ref).startsWith('seat.')) return SEATS[key]?.display ?? key; return table(kind)?.[key] ?? key }`（即用调用方传入的表名，`seat` 仍走 `SEATS`）；其余不变 |

### 13.3 P1 剩余

全过、无问题（0 条）。Rev.5 无 P1 遗留；本节未发现新的阻断级 P1。

### 13.4 P2（未处置 0 条；本轮新记 1 条，不阻断）

| # | 一句话 | 依据锚（原文子串） | 建议 / 影响 / 状态 |
|---|---|---|---|
| P2-N8 | `descriptionOf` 里 walk 的 `vocab` 仍读顶层 `shared[t]`，与 `opRenderOf.table()`（`repeat`/`moment` 走 `shared.vocab`）不同源 | plan:1741（`vocab: (t, k) => ((shared[t] ?? {}) as Record<string, string>)[k] ?? k,`）对 plan:1703–1707（`table()` 三分支） | 建议：两处抽同一个 `table()` 或让 `descriptionOf` 复用 `opRenderOf` 暴露的 `vocab`；影响：当前只影响 `term`/`section` 布局的词表查表（试点两席未用），不影响判据；状态：未做 |

### 13.5 复审结论

- **仍不通过（打回）。** P0 剩余 1 条（P0-R6）、P1 剩余 0 条、P2 未处置 0 条（新记 1 条）。
- 判据：spec §14 M0 要求「审计 P0/P1 清零；用户签字」（spec:597）。
- 进展认定：Rev.5 的 2 条 P0 中，P0-R4 真清、P0-R5 的分段与 `trigger.*` 映射已清（detective 侧出句可合成为 `每轮答辩结束后由议长调度做行为核实`）；剩余唯一阻断是同一函数内 `label` 的表名来源问题（reviewer-qa 侧）。P2-N7 已清。
- 收敛度：六轮下来阻断点从「多处」收敛到 **1 处一行**；修复后即可进入 P0/P1 清零状态。
- 计数一致：Rev.5 的 3 条结论（P0-R4、P0-R5、P2-N7；P1 为空）→ 已处置 3 条（其中 P0-R5 的遗留转 P0-R6）；本轮新记 2 条（P0-R6、P2-N8），合计本轮判定 5 条（3 + 2）。

### 13.6 放行条件（全部满足才进执行轮）

1. P0-R6 清零：`label(kind, ref)` 用调用方传入的表名（`seat` 例外走 `SEATS`）；复算：`node src/docgen/builders/cli.ts generate --kind agent --name reviewer-qa --check` 与 `--name detective-observer --check` 均 exit 0。
2. 复查 Step 4b 与 Task 12 Step 5（`node --test src/docgen/infra/test/render-version.test.ts`、`npm run check` 全绿）。
3. P2-N8 由 plan 作者改或不改并留结论（不阻断）。
4. M0 签字（spec:597）。

### 13.7 本节依据锚与复算命令

| # | 结论 | 依据锚（`path:line` + 原文子串） | 复算命令（交执行者） |
|---|---|---|---|
| 1 | 词表层级已修 | plan:1704（`if (t === 'repeat' \| 'moment') return ((shared.vocab …)?.[t]) ?? {}`） | `Select-String -Path docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md -Pattern 'shared.vocab'` → ≥1 命中 |
| 2 | `resolve` 已按 namespace 分流 | plan:1700（`const root = ns === 'trigger' ? ((model.seat…).triggers ?? [])[0] : ns === 'seat' ? model.seat : model`） | 同上，`-Pattern 'triggers \?\? \[\]\)\[0\]'` |
| 3 | `label` 忽略传入表名（P0-R6 证据） | plan:1708（`const label = (_kind: string, ref: string) => {`）、plan:1712（`return table(segs[1] ?? '')?.[key] ?? key`） | 同上，`-Pattern '_kind'` → 1 命中（仅形参） |
| 4 | `dispatchReview` 以裸 key 调 label | plan:1851（`c.label('objectKinds', x)`）、plan:1853（`c.label('perspectives', …)`） | 同上，`-Pattern "label\('objectKinds'\|label\('perspectives'"` |
| 5 | 现卡用 display 名 | `src/docgen/models/agents/render/sections.ts:379`（`shared.objectKinds?.[o] \|\| o`）、`:380`（`shared.perspectives?.[one.perspective as string] \|\| one.perspective`） | `Select-String -Path src/docgen/models/agents/render/sections.ts -Pattern 'objectKinds\|perspectives'` |
| 6 | 词表值 | `data/docgen/models/agents/jsons/_shared.json:1504`（`"tech-design": "技术方案",`）、`:1519`（`"qa": "测试视角",`） | `Select-String -Path data/docgen/models/agents/jsons/_shared.json -Pattern '"qa"\|"tech-design"'` |
| 7 | detective 侧可合成期望串 | plan:1891（`by: 'shared.schedules.speaker', do: 'shared.actions.behavior-check'`）、plan:1896（`assert.equal(text, '每轮答辩结束后由议长调度做行为核实', text)`） | `node --test src/docgen/infra/test/render-version.test.ts` |
| 8 | P2-N7 已清 | plan:1645（`git add … package.json scripts/check-all.mjs`，无 `walk.ts`） | 同上，`-Pattern 'git add scripts/common/checks/check-doc-nodes'` |

## 14 Rev.7 复审（结论以本节为准：通过）

> 席位：`reviewer-audit`（同一实例续审）；日期：2026-11-30。
> 审计对象：spec / plan 的 Rev.7 文本（testcase 未改，仍 89 条：检索式 `^\| TC-\d\d \|` → 89 命中）。
> 适用范围：仓库 `d:\Seed\retro-skills`，主线工作区，Rev.7 时点。回答目标：Rev.6 的 P0 1（`label` 忽略传入表名）/ P1 0 / P2 1（walk vocab 不同源）是否清零；能否宣布 P0/P1 清零。
> 命令声明：本会话仍无命令通道，**未执行任何命令**；本节实证为 `文件:行号` + 该行原文子串，命令仅为交执行者的复算口径。
> 越界声明：本节只写本文件；未改 spec / testcase / plan / PRD / 业务代码 / `data/`；未 commit、未 push、未建分支；越界处置动作计数 = 0。

### 14.1 逐条判定（Rev.6 的 2 条：P0-R6 1 + P2-N8 1；P1 为空）

| 原编号 | 一句话 | 判定 | 依据锚（Rev.7 原文子串） | 说明 |
|---|---|---|---|---|
| P0-R6 | `label` 忽略传入表名 → reviewer-qa 出句用 id 串 | 已清 | plan:1711–1716（`const label = (kind: string, ref: string) => {` / `const key = segs[segs.length - 1]` / `if (kind === 'seat' \|\| segs[0] === 'seat') return SEATS[key]?.display ?? key` / `return table(kind)?.[key] ?? key`）、plan:1840（``render: (o, c) => `由${c.label('schedules', String(o.by))}调度做${c.label('actions', String(o.do))}` ``）、plan:1851（`c.label('objectKinds', x)`）、plan:1853（`c.label('perspectives', …)`） | 逐项复算：`label('objectKinds','tech-design')`→`技术方案`（`_shared.json:1504`）、`label('perspectives','qa')`→`测试视角`（`:1519`）、`label('schedules','shared.schedules.speaker')`→`议长`（`:1523`）、`label('actions','shared.actions.behavior-check')`→`行为核实`（`:1362`） |
| P2-N8 | `descriptionOf` 的 walk vocab 与 `opRenderOf.table` 不同源 | 已清 | plan:1697–1701（`function sharedTable(shared: Record<string, unknown>, t: string): Record<string, string> {` / `if (t === 'repeat' \|\| t === 'moment') return ((shared.vocab …)?.[t]) ?? {}` / `if (t === 'scenes') return ((shared.timing …)?.scenes) ?? {}`）、plan:1710（`const table = (t: string) => sharedTable(shared, t)`）、plan:1744（`vocab: (t, k) => sharedTable(shared, t)[k] ?? k,`） | 三处（`opRenderOf` / `descriptionOf` walk vocab）共用 `sharedTable`，同源 |

### 14.2 P0 剩余

全过、无问题（0 条）。Rev.6 的 P0-R6 已清；本节未发现新的阻断项。

### 14.3 P1 剩余

全过、无问题（0 条）。Rev.5 起 P1 即为 0，本轮未见回退。

### 14.4 P2（未处置 0 条；本轮新记 1 条，不阻断）

| # | 一句话 | 依据锚（原文子串） | 建议 / 影响 / 状态 |
|---|---|---|---|
| P2-N9 | 门侧 `scanDocNodes` 的 walk `vocab` 仍读顶层 `shared[t]`，未复用 `sharedTable` | plan:1552（`vocab: (t, k) => (shared[t] ?? {})[k] ?? k,`）、plan:1479（同类写法在测试夹具） | 建议：门侧也改调 `sharedTable`（该函数目前在 `render.ts`，需导出或移到 shared 层）；影响：门只取 findings 不渲染文本，当前无判据影响；状态：未做（终局处置为「改」，见 §15.2） |

### 14.5 复审结论

- **通过（P0 = 0、P1 = 0；P2 未处置 0，新记 1 条不阻断）。**
- 判据：spec §14 M0 要求「审计 P0/P1 清零；用户签字」（spec:597）——清零已达成，剩余为签字动作。
- 等价性复核（本轮新增，用于确认 P0-R6 的修复确实产出与现卡同文）：现卡槽位渲染在 `src/docgen/models/agents/render/sections.ts:377`（`const pre = (s: string) => (/^[A-Za-z0-9]/.test(s) ? ' ' : '') + s`）、`:379`（`objects: pre((one.objects \|\| []).map((o) => shared.objectKinds?.[o] \|\| o).join(M.seat.description.joiner \|\| '、'))`）、`:380`（`perspective: pre(shared.perspectives?.[one.perspective as string] \|\| one.perspective \|\| '')`）；新实现在 plan:1851–1853 复刻同一「ASCII 前补空格 + `、` 连接 + display 名查表」三件事 → reviewer-qa 两侧同为「当议长调度对 spec、plan、技术方案做测试视角评审」。
- 七轮账：Rev.1 P0 3 / P1 18 / P2 11 → Rev.7 P0 0 / P1 0 / P2 未处置 0。累计判定结论：P0 9 条（P0-01/02/03、P0-R1、P0-R2、P0-R3、P0-R4、P0-R5、P0-R6）、P1 24 条（P1-01～P1-18、P1-N1～P1-N6）、P2 20 条（P2-01～P2-11、P2-N1～P2-N9），全部有终态（已清 / 已处置 / 转 P2 不阻断）。

### 14.6 放行条件（进入执行轮前）

1. M0 签字（spec:597 `审计 P0/P1 清零；用户签字`）——审计侧条件已满足。
2. 执行轮首个动作建议：先跑 Task 11 的 `node --test src/docgen/infra/test/render-version.test.ts`（含 Task 11A Step 4b 冒烟）与两席 `generate --check`，作为「出句等价」的第一道实证（本席无命令通道，未实跑）。
3. P2-N9 由 plan 作者改或不改并留结论（不阻断）。

### 14.7 本节依据锚与复算命令

| # | 结论 | 依据锚（`path:line` + 原文子串） | 复算命令（交执行者） |
|---|---|---|---|
| 1 | `label` 已用传入表名 | plan:1711（`const label = (kind: string, ref: string) => {`）、plan:1715（`return table(kind)?.[key] ?? key`） | `Select-String -Path docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md -Pattern 'table\(kind\)'` → 1 命中 |
| 2 | `seat` 例外仍走 `SEATS` | plan:1714（`if (kind === 'seat' \|\| segs[0] === 'seat') return SEATS[key]?.display ?? key`） | 同上，`-Pattern 'SEATS\[key\]'` |
| 3 | 两处 vocab 同源 | plan:1697（`function sharedTable(`）、plan:1710（`const table = (t: string) => sharedTable(shared, t)`）、plan:1744（`sharedTable(shared, t)[k]`） | 同上，`-Pattern 'sharedTable'` → 定义 1 处、调用 2 处 |
| 4 | 现卡同文的三件事 | `src/docgen/models/agents/render/sections.ts:377`（`const pre = (s: string) => (/^[A-Za-z0-9]/.test(s) ? ' ' : '') + s`）、`:379`、`:380` | `Select-String -Path src/docgen/models/agents/render/sections.ts -Pattern 'const pre ='` |
| 5 | 词表显示名 | `data/docgen/models/agents/jsons/_shared.json:1504`（`"tech-design": "技术方案",`）、`:1519`（`"qa": "测试视角",`）、`:1523`（`"speaker": "议长"`）、`:1362`（`"behavior-check": "行为核实"`） | `Select-String -Path data/docgen/models/agents/jsons/_shared.json -Pattern '"tech-design"\|"qa"\|"speaker"\|"behavior-check"'` |
| 6 | detective 侧期望串 | plan:1891（`by: 'shared.schedules.speaker', do: 'shared.actions.behavior-check'`）、plan:1896（`assert.equal(text, '每轮答辩结束后由议长调度做行为核实', text)`） | `node --test src/docgen/infra/test/render-version.test.ts` |
| 7 | testcase 未改（89 条） | testcase:131（`` \| TC-17 \| §9.2 D-1 \| ``）…testcase:135（`` \| TC-21 \| §9.2 D-5 \| ``） | 检索式 `^\| TC-\d\d \|` → 89 命中 |

## 15 终局复核（2026-12-01）

> 本节由审计角色实例（`reviewer-audit`，独立上下文、只读）复核后给出结论，主 agent 代录；不改 §1–§14 的历史判定。

### 15.1 本文件的格式修订说明

- 2026-12-01 开工首日，主 agent 为让 `npm run check` 转绿，修过本文件 21 处 markdown 表格列数（执行台账 §1 第 4 行有记）。只补竖线与单元格，未改任何 P0 / P1 / P2 的判定、锚点与结论。
- 因此文件头「本席只写本文件、未修改 spec / PRD / 业务代码」是 Rev.7 时点的陈述；修订事实以本节为准。

### 15.2 P2-N9 终局（已处置为「改」）

- 处置：`sharedTable` 由 `src/docgen/infra/render.ts:89` 导出；`scripts/common/checks/check-doc-nodes.mjs:8` 引入，`:57` 与 `:67` 两处 walk 的 `vocab` 改调同一函数。
- 结果：`check-doc-nodes ok（23 个模型 / 7 个计数全 0）`，findings 无变化。

### 15.3 终局结论

- P0 = 0、P1 = 0 不变；P2 未处置 = 0（P2-N9 已闭环）。
- 本文件此后只作历史快照；执行期证据与 ①～⑤ 签字见 `docs/devworkflows/20261130211230-doc-node-engine-operator-orthogonality/gate-record.md`。

### 15.4 ok 行计数键 7 → 8（2026-12-01）

- 处置 R4：check-doc-nodes 的 KEYS 增 UNKNOWN_VERSION，ok 行末段变为 UNKNOWN_VERSION=<n>；原先「7 个计数键全 0 ≠ 零 finding」的口径缺口关闭。
- 同步点：spec §10 两处样例、testcase D-13 / D-14 / TC-11 / TC-12 / TC-18、plan:24 / plan:1461 / plan:1573、handoff:59；本文件 §2 的 B6 行是 Rev.7 时点陈述（当时 7 键），保留原样。
