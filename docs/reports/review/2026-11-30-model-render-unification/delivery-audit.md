# 交付审计：模型与渲染统一（plan 对 spec / testcase 的承接）

> 审计席：`reviewer-audit`（本席）
> 日期：2026-11-30
> 审计对象（只读，未改动）：`docs/superpowers/specs/2026-11-30-model-render-unification-design.md`（下称 spec）、`docs/superpowers/specs/2026-11-30-model-render-unification-design-testcase.md`（下称 testcase）、`docs/superpowers/plans/2026-11-30-model-render-unification.md`（下称 plan）
> 适用范围：仓库 `d:\Seed\retro-skills`，主线工作区；本次审计只核对文档承接关系与任务要素齐备性，不评价实现质量（实现尚未发生）。
> 回答目标：这份 plan 能否作为 M0–M5 的执行依据——即 spec 的失败面/验收判据/M 里程碑、testcase 的 111 条用例，是否都有任务承接；每条任务是否具备确切文件、接口、测试代码、运行命令、预期结果、回滚/commit 步骤；是否违反全局约束。
> 判定口径：P0 = 无法执行或结论错误；P1 = 漏覆盖、判据不可核、与 spec 冲突；P2 = 改进建议。
> 越界声明：本席只写本文件；未改 spec / testcase / plan / 业务代码；未 commit、未 push、未建分支；越界处置动作计数 = 0。
> 问题项：首轮（§7）非空（P0 4 / P1 10 / P2 7），故轮内不写「全过、无问题」；终局（§11）三项均已清零，按判据在 §11 写「全过、无问题」。**最终结论见 §11：通过。**

## 0 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 失败面 | spec §5 表列的 16 类「会出错的地方」，每类都要有检测、阻断、修法 |
| 承接 | plan 里有具体任务（文件 + 步骤 + 判据）对应到 spec 的某个失败面 / 判据 / 用例 |
| 退出码口径 | 业务错误码 → exit 1；系统错误 → exit 2；未映射码 → 2；业务失败不得吞成 0（spec:148-153） |
| 同一校验器 | `check:model` 与 `agents:check` / `rules:check` 共用一份校验实现，同一失败面两边都必须红（spec:153） |
| 错误码登记表 | `src/docgen/builders/cli/exitCodes.ts` 的 `EXIT` 表；未登记的码会让 `exitCodeFor` 抛错、被入口兜底成 2（`exitCodes.ts:2`、`cli.ts:524`） |
| 先红后绿 | 检查实现前负例必须红、实现后必须绿；A9 的唯一证据（spec:230） |
| 双向对账 | 既比「模型→产物」重渲染一致，也比「产物→模型」每份盘上产物都有生成来源（testcase:54） |
| 负例 | 故意注入错误后必须变红的用例；没有负例的检查不算闭环（spec:309） |
| 回滚步骤 | 任务失败时把工作区恢复到任务起点的手段（`git revert` / 重跑上一步生成 / 分支丢弃） |
| 总入口接线 | 新检查必须挂进 `npm run check`（`scripts/check-all.mjs`），否则 A1 的绿不代表新检查绿（spec:75） |

## 1 核对项、核对内容、结果、证据

| # | 核对项 | 核对内容 | 结果 | 证据 |
|---|---|---|---|---|
| 1 | 审计要求 1：P0/P1/P2 分级 | 按「无法执行/结论错误、漏覆盖/判据不可核/与 spec 冲突、改进建议」三档逐条定级，每条带 `文件:行号` | hit | 本文件 §4、§5、§6；例：plan:4 与 plan:89-94 冲突定为 P0-3 |
| 2 | 审计要求 2：M0–M5 覆盖 + M6 拆出理由 | M0=Task1；M1=Task2/3/4；M2=Task5/6；M3=Task7；M4=Task8；M5=Task9/10；M6 在 plan:640-642 明确拆出 | miss（reason：M1–M5 覆盖不完整，见 P0-1/P0-2、P1-1、P1-2、P1-3、P1-4、P1-5；M6 拆出理由本身成立——句式 schema 确未在 spec 定义，spec §10.2 只写「连接词枚举放共享句式注册表」，无节点 schema） | plan:51-54（M0）、plan:151-253（M1）、plan:257-368（M2）、plan:372-476（M3/M4）、plan:480-601（M5）、plan:640-642（M6 拆出）；spec:282 |
| 3 | 审计要求 3：每条任务六要素 | 逐任务核对：确切文件、接口、测试代码、运行命令、预期结果、回滚/commit | miss（reason：文件/接口/测试/命令/预期五项在 11 个任务中均具备；「回滚」无一任务给出，见 P2-1；且 Task2 的预期不可核，见 P1-9） | plan:100-104、plan:136-140（Task2 五要素）；plan:89-94（只有 commit，无回滚） |
| 4 | 审计要求 4：testcase 用例承接 | 111 条用例逐面对照 plan 任务 | miss（reason：未知类型/节点/布局、OUTPUT_MISMATCH、BASELINE_NO_NOTE、豁免、句子模板/连接词/manual 四件/label-only 等无任务，见 P1-1…P1-5） | testcase:195（总数 111）；testcase:344-365（TC-15/16/17）；testcase:625-665（TC-53…58）；testcase:777-798（TC-73…75）；testcase:738-771（TC-68…72）；testcase:410-450（TC-24…29） |
| 5 | 审计要求 5：全局约束遵守 | 输出不变、未知项红、0 扫描红、本轮不 commit、退出码口径 | miss（reason：① plan:4「不 commit」与 plan:89-94 等 11 处 Commit 步骤直接冲突；② 输出不变在 Task2 无比对命令（P1-9）；③ 「扫描 0 个文件 = 红」（spec:214）未落到 Task7 / Task10 两个新检查器，任务里无任何 filesScanned ≥ 1 的断言；④ 退出码口径因未登记错误码必落 2，与 spec:150 冲突（P0-1）） | plan:4、plan:17-24（Global Constraints）、plan:89-94、plan:140；spec:150；exitCodes.ts:2；cli.ts:524 |
| 6 | 一定会 1：交付物正文依据多源 | 依据锚计数 ≥ 2 且来自 ≥ 2 个不同文件 | hit（reason：本文件依据锚来自 spec、testcase、plan、`package.json`、`exitCodes.ts`、`cli.ts`、`check-all.mjs`、`render/index.ts`、`schema.ts` 等 ≥ 2 个文件） | 本文件 §2 A3 落点抽查表 11 行，覆盖 9 个不同文件 |
| 7 | 一定会 2：结论行各带依据锚 | 每条 P0/P1/P2 结论都带 `文件:行号` | hit | 本文件 §4、§5、§6 每条「依据」列均非空 |
| 8 | 一定会 3：术语有中文解释 | 术语表中文解释非空 | hit | 本文件 §0 十行，解释列全部非空 |
| 9 | 一定会 4：正文无问题时写「全过、无问题」 | 问题项为空则必须写该行 | na（reason：正文问题项非空，P0 4 条 + P1 10 条，该行不适用） | 本文件 §4、§5 |
| 10 | 一定会 5：附录无问题时写「全过、无问题」 | 问题项为空则必须写该行 | na（reason：附录（§6 P2）问题项非空，7 条，该行不适用） | 本文件 §6 |
| 11 | 禁止 1：越界后不留声明 | 越界处置动作计数 ≥ 1 且正文无声明行即违反 | hit（reason：本席越界处置动作计数 = 0，且正文首部有越界声明行；未出现「越界但无声明」） | 本文件首部「越界声明」行 |
| 12 | 禁止 2：证据栏缺项 | 证据栏为空即违反 | hit（reason：§1、§3、§4、§5、§6、§7 证据列均非空） | 本文件各表 |
| 13 | 禁止 3：代填他人签名 | 所记名称须为本实例名 | hit（reason：全文只署 `reviewer-audit`；spec/testcase/plan 的作者署名一律以「作者/编写者」转述，未代填） | 本文件首部；testcase:3（senior-sdet 署名由该文件自述） |
| 14 | 席卡 1：卡片合规 | 字段覆盖必填、建议解法非空、原文引句非空 | hit（reason：本表四列齐；每条 P0/P1/P2 有处置建议；依据锚均带原文子串或可读路径） | 本文件 §3、§4、§5、§6 |
| 15 | 席卡 2：级别匹配 | 冲突证据计数 ≥ 2、触发序列非空 | hit（reason：P0 每条给出 ≥ 2 处冲突证据；触发序列 = 读三输入 → 抽锚核对 → 定级 → 写 audit） | 本文件 §4 每条「依据」列；本文件首部流程 |
| 16 | 席卡 3：答辩合规 | 答辩判定非空、修法落点非空 | hit（reason：无他席答辩对象；修法落点即 P0/P1 清单的「处置」列） | 本文件 §4、§5 |
| 17 | 席卡 4：计数一致 | 求和 = 卡片数 | hit（reason：4 + 10 + 7 = 21，与 §4/§5/§6 条数一致） | 本文件 §4（4 行）、§5（10 行）、§6（7 行） |
| 18 | 席卡 5：轮际对账 | 上轮承诺全部在本轮清单 | na（reason：本次为首次交付审计，无上一轮 round-check 与承诺清单可对账） | 本文件 §2 A1 |
| 19 | 席卡 6：落点真实 | 抽查锚点行存在 | hit（reason：8 处锚点行均实读存在，见 §3） | 本文件 §3 |
| 20 | 席卡 7：证据复算 | 记录输出首行 = 实际输出首行 | hit（reason：本席只读文件与检索，未重放命令；所有引用为文件行原文，逐行实读；命令锚一律标为「待执行者复算」） | 本文件 §3；§7 复算表 |
| 21 | 席卡 8：转录核对 | gate-record 摘句行号一致 | na（reason：本轮尚无 `docs/devworkflows/**/gate-record.md`，plan Task1 Step4 才创建，无转录可比对） | plan:85-87 |

## 2 A 节 过程闭环

### A1 终态对账

| 项 | 内容 |
|---|---|
| 状态 | na（无上一轮） |
| 理由 | 本目录首次生成 `delivery-audit.md`，无 `round-check.md` 与上轮承诺清单，无法对账 |
| 证据 | `docs/reports/review/2026-11-30-model-render-unification/` 此前不存在（同目录族仅见 2026-11-23…2026-11-29 其他任务） |

### A2 P0 / P1 清零

| 项 | 内容 |
|---|---|
| 状态 | 未清零 |
| 数字 | P0 = 4，P1 = 10 |
| 证据 | 本文件 §4、§5 |

### A3 落点抽查 ≥ 3（实读原文）

| # | 锚点 | 原文子串 | 用途 |
|---|---|---|---|
| 1 | `package.json:6` | `"check": "node scripts/check-all.mjs",` | 总入口实为 check-all.mjs，plan 需在此接线 |
| 2 | `package.json:5`–`:43` | scripts 段无 `check:model` / `check:skills` / `index:` / `check:skills` | 三条新命令确未登记（对应 plan Task5/7/10 的 package.json 改动必要） |
| 3 | `src/docgen/builders/cli/exitCodes.ts:2` | `新码必须先登记本表，否则 exitCodeFor 抛「未知错误码」` | 新码未登记 → 兜底 2（P0-1 依据） |
| 4 | `src/docgen/builders/cli/exitCodes.ts:20-22` | 退出码 2 档含 `MissingComponentData`、`InvalidArgs`、`InvalidBaseline` | 2 档清单里没有 18 个新码 |
| 5 | `src/docgen/builders/cli.ts:524` | `exit = 2; // I2 fix：未映射错误码（系统错误 ENOENT/TypeError 等）兜底归环境档，不崩溃` | 未映射码落 2，与 spec:150 冲突（P0-1 依据） |
| 6 | `src/docgen/builders/cli.ts:194` | `} else if (check) {` | `agents:check` = generate --check，此分支只比字节，不跑模型语义（P0-2 依据） |
| 7 | `src/docgen/builders/cli.ts:273` | `const findings = collectModelFindings();` | 语义校验只在 gate 前置（P0-2 依据） |
| 8 | `scripts/check-all.mjs:750` | `runCheck('model-prose', 'common/checks/check-model-prose.mjs', ...)` | 已有散文检查并已接总入口（P1-6 依据） |
| 9 | `src/docgen/models/agents/render/index.ts:41` | `export function renderModel(ownPath: string, shared: SharedView) {` | plan Task9 待删对象确实存在，且测试文件引用它 |
| 10 | `src/docgen/models/rules/types/schema.ts:139` | `export const OPS: Record<string, OpSpec> = {` | spec 依据锚成立，plan Task2/3 改动对象真实 |
| 11 | `src/docgen/models/rules/types/schema.ts:259`、`:498` | `export function judge(`、`export function check(` | plan Task3 测试 import 的两个符号确实导出（该任务可执行） |

### A4 P2 三态齐

| 判定 | 内容 |
|---|---|
| 状态 | 齐 |
| 三态定义 | 建议（怎么改）/ 影响（不改会怎样）/ 状态（建议采纳 / 待定） |
| 证据 | 本文件 §6 七行，三列均非空 |

### A5 数字一致

| 判定 | 内容 |
|---|---|
| 状态 | 一致 |
| 复算 | P0 行数 = 4（P0-1…P0-4）；P1 行数 = 10（P1-1…P1-10）；P2 行数 = 7（P2-1…P2-7）；4 + 10 + 7 = 21 = 本文件声明条数 |
| 证据 | 本文件 §4、§5、§6；首部「问题项非空（P0 4 / P1 10 / P2 7）」 |

### A6 升级项终裁

| 升级项 | 冲突对象 | 终裁 | 采纳依据 |
|---|---|---|---|
| P0-4（baseline-hashes 形态） | plan:73-77 产 `{path,sha256}` vs spec:145 规定 `{kind,id,sha256,command}` | 采纳 spec（规则 > 本席），plan 需改；依 spec:145 与 testcase TC-02/104 | 优先级「用户 > 规则 > 本席」：spec 是规则层，plan 是被审对象 |
| P0-3（本轮是否 commit） | plan:4「不 commit」vs plan:89-94 等 Commit 步骤 | 采纳用户/规则：本轮审计不 commit（用户明令）；plan 内部冲突须由 plan 作者消歧 | 用户指令「不 commit、不 push、不建分支」 |
| P1-5（句式/算子声明面归属） | spec §2.1 列句式层在范围，M6 拆出理由只覆盖 schema 未定部分 | 待产品/技术评审终裁，本席只记录：TC-24/25/27/29 不依赖句式 schema，应落 M1/M3 | spec:282、spec:285；本席不裁决他人分歧 |

## 3 B 节 按完成判据逐交付物核对

| # | 交付物（spec:305） | 完成判据核对 | 结果 | 证据 |
|---|---|---|---|---|
| B1 | spec | 存在、含 §5 失败面、§6 A1–A10、§11 M0–M6 | hit | spec:167-209、spec:218-231、spec:291-301 |
| B2 | testcase | 存在、111 条、五要素、A9 台账 | hit | testcase:195（111 条）、testcase:201-203（五要素）、testcase:205-220（A9 台账） |
| B3 | plan | 存在；M0–M5 有任务；M6 拆出并给理由 | hit（存在与拆出成立；覆盖完整性记 miss，见 §1 第 2/4 行） | plan:1、plan:640-642 |
| B4 | 实现代码 | 每个失败面有对应文件落点 | miss（reason：未知类型/节点/布局、OUTPUT_MISMATCH、BASELINE_NO_NOTE、豁免无落点） | plan:26-47（File Structure 无对应文件）；spec:173、182、186、215 |
| B5 | 测试 | 每个新增检查至少一条负例 | miss（reason：DEF_INDEX_STALE、SKILL_COPY、TERM_UNREGISTERED 无负例） | plan:444-449、plan:571-575；spec:230、spec:309 |
| B6 | 索引 | `index:write` / `index:check`、缺失/过期/空家族三码 | hit | plan:298-300；spec:202-204 |
| B7 | 技能资产 | 三个建模技能正文/reference/脚本迁移 | hit（部分：仅最小闭环，句式层留 M6 且已声明） | plan:548-601、plan:480-544 |
| B8 | `gate-record.md` | 六类注入台账 | hit | plan:85-87、plan:614-629 |
| B9 | 故障注入记录 | 六类注入 + 撤销复绿 | hit | plan:614-620；spec:229、spec:301 |
| B10 | 变更说明（重签同批） | M0–M5 不需要；M6 需要 | na（reason：重签只发生在 M6，本 plan 明确不含 M6；但 plan 未写「由 M6 承接」，记 P1-3） | plan:640-642；spec:54 |

## 4 P0 清单（4 条）

| # | 问题 | 依据（文件:行号） | 为什么是 P0 | 处置 |
|---|---|---|---|---|
| P0-1 | 18 个新错误码没有登记任务，全部会落成 exit 2，M1–M5 出口与 A3/A4/A5/A6 的「exit 1」判据系统性错 | `src/docgen/builders/cli/exitCodes.ts:2`（新码必须先登记，否则抛错）、`:3-25`（EXIT 表无 `UNKNOWN_KEY`/`UNKNOWN_OPERATOR`/`PROSE_VALUE`/`DEF_*`/`INDEX_*`/`OUTPUT_MISMATCH`/`SKILL_*`/`TERM_UNREGISTERED`/`BASELINE_NO_NOTE`）、`src/docgen/builders/cli.ts:524`（未映射码兜底 2）、spec:150-152、testcase:1082（13.2 第 1 条已指明）、plan:151-253 与 plan:372-476（Task3/4/7/8 只写「抛 UNKNOWN_OPERATOR / 返回错误码数组」，无一条改 exitCodes.ts） | 计划照此执行，注入后退出码为 2 而非 1，TC-11/12/07/32 的「业务码必须 1」判据全部红；这是结论级错误，不是覆盖不全 | 在 Task3 前新增「登记错误码」步骤：把 18 码按 spec:150 落 1 档（`MissingComponentData` 现状在 2 档，与 spec:196 口径冲突，须一并裁决）；并补一条负例断言 `exitCodeFor('UNKNOWN_KEY:x') === 1` |
| P0-2 | spec:153「同一失败面两边都红」无任务承接：`agents:check` 走 generate --check，只比字节不跑语义校验；plan 的 Task7 预期只写 `check:model`，Task3/4 只写各自一侧 | spec:153（两边都红，不是任一红）、`src/docgen/builders/cli.ts:194-198`（check 分支只 compareBuffers）、`src/docgen/builders/cli.ts:273`（语义校验只在 gate）、testcase:290-292（TC-07 要求 ②③ 都 exit 1）、plan:404-413（Task7 Step3/4 只提单侧） | A3/A4 与 M3 出口（spec:298）依赖「两边都红」；照计划做，`agents:check` 对未知键/未知算子仍绿，正文明写的验收判据无法成立 | 新增一条任务：把 `collectModelFindings`（含 `assertKnownOps`、未知键、值形态）接进 generate 的 `--check` 分支，并补 TC-07/11/12 的三命令联合负例 |
| P0-3 | plan 自相矛盾：头部声明「本轮只写文档，不执行实现、不 commit、不 push、不建分支」，而 11 个任务各含 Commit 步骤，且 Global Constraints 又要求「每个里程碑一个分支」 | plan:4、plan:17、plan:89-94（Task1 Step5 Commit）、plan:142-147（Task2 Step5）…plan:631-636（Task11 Step5） | 执行者无法判定该不该落盘与提交：照头部做=计划不执行；照任务做=违反头部。属「无法执行」 | 删掉 plan:4 的「本轮只写文档/不 commit」句，改为「本轮由执行者在独立分支实施；本轮不 push」；或明确区分「计划文档轮」与「实施轮」两阶段 |
| P0-4 | Task1 产出的 `baseline-hashes.json` 形态与 spec:145 规定的条目 schema 冲突，A7/M0 的证据不可用于后续比对 | plan:72-78（PowerShell 输出 `{path, sha256}` 数组）、spec:145（条目须 `kind`、`id`、`sha256`、`command`）、testcase:1006-1011（TC-104 要求四字段齐、`command` ∈ 两条基线命令、落点唯一）、testcase:248-253（TC-02 ④ 同样要四字段） | M0 出口（spec:295）以该文件为证据；照 plan 生成的文件在 TC-02/TC-104 判红，M0 不可通过，且 Task2/9 的「与 Task1 哈希相同」失去比对键 | 改为按 `kind`（agent/rule）+ `id`（席名/rule id）+ `sha256` + `command` 生成；命令取 `npm run agents:baseline:check` / `npm run rules:baseline:check` |

## 5 P1 清单（10 条）

| # | 问题 | 依据（文件:行号） | 处置 |
|---|---|---|---|
| P1-1 | 失败面「未知节点 / 未知类型 / 未知布局」无任何任务 | spec:173（失败面第 3 行）、spec:194-196（三码）、testcase:343-362（TC-15/16/17）、testcase:992-997（TC-102 含 `UNKNOWN_TYPE`/`UNKNOWN_NODE`/`MissingComponentData`）、plan:205-253（Task4 只做 `assertKnownOps`，扫的是 `observable`/`slots`/`guard`/`outputFormat.checks`，不含节点键与 `modelType`/布局段） | 新增任务：节点键白名单 + `modelType` 注册表 + 布局段名注册表，三码分别有负例，并接进 `check:model` |
| P1-2 | 失败面「模型与产物不一致」（`OUTPUT_MISMATCH`）无任务 | spec:182、spec:205、testcase:625-665（TC-53…58）、testcase:264-267（TC-04 只判 baseline:check）、plan:51-96（Task1 只留哈希快照，不产该码）、plan:526-537（Task9 只保 S0 哈希一致） | 新增「双向对账」任务：模型→产物重渲染比对 + 产物→模型来源比对，报 `OUTPUT_MISMATCH:<id>` |
| P1-3 | `BASELINE_NO_NOTE` 无里程碑归属：既不在 M0–M5 任务，也不在 M6 拆出理由的清单里 | spec:186、spec:209、spec:301（M6 六类注入不含基线说明）、testcase:777-782（TC-73）、testcase:985-990（TC-101）、plan:640-642（M6 拆出理由只提「句式节点 schema」）、plan:17-24（Global Constraints 未提该码） | 二选一：在 M6 plan 的必做清单里显式列「基线重签 + 变更说明 + `BASELINE_NO_NOTE`」；或在 spec 层把它移出 §5 |
| P1-4 | 豁免登记 `waivers.json` 只在 File Structure 出现，11 个任务无一创建或校验 | plan:46（File Structure 列了文件）、plan:22（Global Constraints「豁免必须带 reason/owner/expiresAt」）、spec:70、spec:215、spec:288、testcase:738-771（TC-68…72）、testcase:1041-1046（TC-109） | 新增任务：创建 `data/docgen/registry/waivers.json` 与三要素 + 过期校验，负例 4 条（缺 reason/缺 owner/缺期限/过期）+ 正例 1 条 |
| P1-5 | 值形态/算子声明面四项无任务，且归属未声明：句子模板、连接词枚举、`manual` 四件、`label-only` 退役 | spec:282（连接词受控枚举）、spec:285（`manual` 必须给四件）、testcase:410-415（TC-24）、testcase:417-429（TC-25/26）、testcase:431-443（TC-27/28）、testcase:445-450（TC-29）、plan:404（Task7 `scanValue` 只判「句末标点 + 谓语/连接词」）、plan:640-642（M6 理由只覆盖句式节点 schema） | 拆清归属：TC-27/28/29（算子声明面）落 M1 或 M3；TC-24 落 M3；TC-25/26 若确需句式 schema，须在 M6 plan 中列为必做，不得悬空 |
| P1-6 | Task7 新建值形态检查与既有 `check-model-prose.mjs` 语义重叠，未做差集/退役，违反「同一语义只有一个实现」 | spec:26（一个语义一个类型定义、一个渲染实现）、`scripts/check-all.mjs:750`（`model-prose` 已接总入口）、`scripts/common/checks/check-model-prose.mjs:5-17`（已有说明键与算子词防线）、plan:372-413（Task7 全篇未提既有检查） | Task7 增一步：先评估 `check-model-prose` 与 `scanValue` 的边界（合并或明确分工），并在 File Structure 说明二者关系；否则出现两份散文判据 |
| P1-7 | Task8 定义四条门缺 `DEF_INDEX_STALE` 的测试与负例，四条门只测三条 | plan:444-449（测试只断言 DANGLING/ORPHAN/DUPLICATE）、spec:201、spec:227（A6 要四类负例分别红）、testcase:491-496（TC-35）、spec:230（每个新增检查至少一条负例） | Step1 补一条：改 body 后不跑 `index:write`，断言 `DEF_INDEX_STALE:<id>`；Step4 补 `npm run index:write` 前后对照 |
| P1-8 | Task10 新增 `SKILL_COPY` / `TERM_UNREGISTERED` 两个检查，测试只断言 `SKILL_POINTER` | plan:571-575（测试只 `some(x => x.startsWith('SKILL_POINTER:'))`）、spec:206-208、testcase:971-983（TC-99/100）、spec:230、spec:309（不接受项：检查写了但没有负例） | Step1 补两条断言：复制段 → `SKILL_COPY:<file>`；新造词 → `TERM_UNREGISTERED:<term>`；三个码各一条负例 |
| P1-9 | Task2 的预期「生成物与 Task 1 哈希相同」不可核：命令里没有生成与哈希比对，且改算子表后未跑 `generate`/`baseline:check` | plan:132-140（Run 只 `node --test`、`agents:check`、`rules:check`；Expected 却声称哈希相同）、spec:228（A7 点名两条 baseline:check）、testcase:264-267（TC-04 判定方式） | Step4 改为：`npm run agents:generate; npm run rules:generate; npm run agents:baseline:check; npm run rules:baseline:check` + 与 `baseline-hashes.json` 逐条比对 |
| P1-10 | `check:model` / `check:skills` 未接总入口：Task6 只把 registry-index 接进 `check-all.mjs` | spec:75（`npm run check` 包含以上全部）、testcase:922-927（TC-92）、testcase:600-605（TC-50）、plan:351（Task6 Step3 只加 `runCheck('registry-index', ...)`）、plan:404、plan:584（Task7/10 只改 package.json） | Task7 与 Task10 各补一步：把两条命令挂进 `scripts/check-all.mjs` 的 `runCheck`（`scripts/check-all.mjs:731` 起），并给段标识供 TC-92 检索 |

## 6 P2 清单（7 条，三态齐）

| # | 问题 | 依据（文件:行号） | 建议 | 影响 | 状态 |
|---|---|---|---|---|---|
| P2-1 | 11 个任务只有 Commit，无回滚步骤 | plan:89-94、plan:142-147、plan:196-201、plan:248-253、plan:312-317、plan:363-368、plan:415-420、plan:471-476、plan:539-544、plan:596-601、plan:631-636 | 每任务末补「回滚：`git revert <本任务 commit>` 或丢弃本里程碑分支；生成物用 `npm run agents:generate; npm run rules:generate` 复原」 | 任务半途失败时只能靠人工猜恢复路径；与 spec:159-163 的状态守卫「任一环缺失不得前进」不相称 | 建议采纳 |
| P2-2 | Task5 测试硬编码魔数 `"count": 18` | plan:288 | 改为读 JSON 后改任一已知键（如某算子 `params`），不依赖条目总数 | 索引结构或家族数一变，测试即假红，且会诱导实现固化 18 | 建议采纳 |
| P2-3 | Task6 在生产 CLI 上加测试专用后门 `--inject-used` | plan:337-340、plan:351（「`--inject-used` 只给测试用」） | 改为测试临时目录里的夹具源文件，或仅测试文件内导出纯函数注入三集 | 与「未知项一律红、不设放行默认」（spec:213）精神冲突；后门本身就是未知项通道 | 建议采纳 |
| P2-4 | Task9 的 Files 与 Steps 不对应：列了 `skills/agent-modeling/SKILL.md`、`scripts/common/tools/build-cli-inventory.mjs`，但 Step1–6 无任何针对它们的改动内容 | plan:489-490 vs plan:496-544 | 补具体改动（指针改写、清单来源切索引），或从 Files 删去 | 执行者会漏改或误改；commit 范围与 Files 声明不一致 | 建议采纳 |
| P2-5 | Task9 Step1 断言「18 席都有输出」无计数命令，且把中间产物写进 `tmp/skill-render-before/` 未收尾 | plan:500-505、`scripts/check-all.mjs:6`（⑤ 段 tmp 收尾必须为空） | 改为 `(Get-ChildItem ... ).Count` 断言并显式 `Remove-Item tmp/skill-render-before -Recurse` | 18 为无出处数字；残留 tmp 会让 `npm run check` ⑤ 段红 | 建议采纳 |
| P2-6 | 定义与术语命名空间只建了部分目录 | plan:428（只建 `definitions/common/.gitkeep`）、plan:554（只建 `terms/rule.json`）、spec:68-69（三命名空间）、testcase:526-531（TC-40）、testcase:1034-1039（TC-108） | M4 一次建齐 `definitions/{common,rule,agent}` 与 `terms/{common,rule,agent}.json` | TC-40/107/108 需要三域同时存在；缺目录会让正例无法执行 | 建议采纳 |
| P2-7 | 任务未标承接的 testcase 编号，追溯要人工反查 | plan 全文（无 TC 编号） | 每个任务头部加一行「承接：TC-xx、TC-yy；覆盖失败面：spec:1xx」 | 覆盖缺口无法被机械核对（正是本次 P1-1…P1-5 出现的原因） | 建议采纳 |

## 7 结论

**审计结论：打回。**

| 项 | 值 |
|---|---|
| P0 | 4 |
| P1 | 10 |
| P2 | 7 |
| 判定 | 打回（P0 ≠ 0，按「P0/P1 清零」门不可进入实施） |
| 放行条件 | P0-1…P0-4 全部修完；P1 至少 P1-1…P1-5、P1-7、P1-8、P1-10 修完（其余 P1 需明确「由 M6 承接」的书面落点） |
| 复算建议 | 修完后由执行者按 testcase §0.7 台账跑一遍「实现前红」，并把输出首行贴进 `gate-record.md` |

> 本节为第 1 轮结论，保留原样。Rev.2 复审结论见 §9（含 P0/P1 剩余项与 P2 处置核对）。

### 打回清单（按修改顺序）

| 序 | 改哪 | 改什么 | 对应条目 |
|---|---|---|---|
| 1 | plan:4 | 删除「本轮只写文档、不 commit」或改为两阶段声明 | P0-3 |
| 2 | 新增任务（置 Task3 前） | 18 码登记进 `src/docgen/builders/cli/exitCodes.ts`，按 spec:150 落 1 档；`MissingComponentData` 档位裁决 | P0-1 |
| 3 | 新增任务（置 Task7 后） | `collectModelFindings` 接进 generate `--check`，达成 spec:153 两边都红 | P0-2 |
| 4 | plan:72-78 | 哈希条目改四字段（kind/id/sha256/command） | P0-4 |
| 5 | 新增任务 | 未知类型 / 未知节点 / 未知布局三码 + 负例 | P1-1 |
| 6 | 新增任务 | 双向对账 + `OUTPUT_MISMATCH` + 负例 | P1-2 |
| 7 | 新增任务 | 豁免登记三要素 + 过期 + 负例 | P1-4 |
| 8 | 新增任务或归属声明 | 句子模板 / 连接词 / `manual` 四件 / `label-only` | P1-5 |
| 9 | plan:640-642 | M6 拆出理由旁补「`BASELINE_NO_NOTE` 由 M6 承接」 | P1-3 |
| 10 | plan:444-449 | 补 `DEF_INDEX_STALE` 负例 | P1-7 |
| 11 | plan:571-575 | 补 `SKILL_COPY` / `TERM_UNREGISTERED` 负例 | P1-8 |
| 12 | plan:132-140 | 补生成 + 基线比对命令 | P1-9 |
| 13 | plan:351、404、584 | `check:model` / `check:skills` 接 `check-all.mjs` | P1-10 |
| 14 | plan:372-413 | 说明与既有 `check-model-prose.mjs` 的边界 | P1-6 |
| 15 | plan 各任务 | 补回滚步骤与 TC 编号（P2-1、P2-7）；其余 P2 按建议择机 | P2 全 7 条 |

## 8 依据锚与复算命令（供独立席复算）

| 结论 | 依据锚 | 复算命令（本席未执行，由执行者在注入-复原协议下跑） |
|---|---|---|
| 新错误码未登记、未映射码落 2 | `src/docgen/builders/cli/exitCodes.ts:2`、`:3-25`；`src/docgen/builders/cli.ts:524` | `Select-String -Path src/docgen/builders/cli/exitCodes.ts -Pattern 'UNKNOWN_KEY或UNKNOWN_OPERATOR或PROSE_VALUE或DEF_DANGLING或INDEX_MISSING或SKILL_COPY'` → 预期 0 条 |
| `agents:check` 不跑语义校验 | `src/docgen/builders/cli.ts:194`、`:273` | `Select-String -Path src/docgen/builders/cli.ts -Pattern 'collectModelFindings\(\)'` → 命中 `:273` 一处 |
| 既有散文检查已接总入口 | `scripts/check-all.mjs:750`；`scripts/common/checks/check-model-prose.mjs:5` | `Select-String -Path scripts/check-all.mjs -Pattern 'model-prose'` |
| 三条新命令未登记 | `package.json:5`–`:43` | `Select-String -Path package.json -Pattern 'check:model或check:skills或index:'` → 预期 0 条 |
| 待删的重复渲染驱动真实存在 | `src/docgen/models/agents/render/index.ts:41` | `Select-String -Path src/docgen/models/agents/render/index.ts -Pattern 'export function renderModel'` |
| plan 头与 Commit 步骤冲突 | plan:4、plan:89-94 | 打开 plan 第 4 行与第 89-94 行对照 |
| 哈希条目形态冲突 | plan:72-78、spec:145、testcase:1006-1011 | 打开三处原文对照 |

## 9 复审（Rev.2）

> 复审席：`reviewer-audit`（本席）；日期 2026-11-30。
> 复审对象：plan 的「Rev.2 增补」段（`docs/superpowers/plans/2026-11-30-model-render-unification.md:659-939`）与正文被改动的行；spec、testcase 未变。
> 复审口径（按用户本轮要求）：只判 P0/P1 是否清零；P2 只看是否逐条有处置结论，不重评建议本身质量。
> 本次仍只写本文件；未改 plan / spec / testcase / 业务代码；未 commit、未 push、未建分支；越界处置动作计数 = 0。

### 9.1 逐条核对（原 21 条 → 第 2 轮判定）

| 原条目 | Rev.2 落点 | 判定 | 证据 |
|---|---|---|---|
| P0-1 错误码未登记 | Task 1A（plan:663-709） | 已清零（17 码）；档位残留转 P1-11 | plan:681 码表首项 `'UNKNOWN_KEY'`、plan:682 `for (const code of codes) assert.equal(exitCodeFor(code), 1)` |
| P0-2 语义校验未接 check | Task 1B（plan:711-759） | **未清零** | 见 §9.2 |
| P0-3 计划头与 Commit 冲突 | plan:4 | 已清零 | plan:4 原文「本轮只写文档，不执行下方任务。执行阶段才按各任务末尾的 Commit 步骤提交；本轮不 commit」 |
| P0-4 哈希条目形态 | plan:75、plan:78 | 已清零 | plan:75 原文 `kind = 'agent'; id = $_.BaseName; sha256 = ...; command = 'npm run agents:baseline:check'` |
| P1-1 未知类型/节点/布局 | Task 4A（plan:761-803） | **未清零** | 见 §9.3 |
| P1-2 OUTPUT_MISMATCH | Task 6A（plan:805-848） | **未清零** | 见 §9.3 |
| P1-3 BASELINE_NO_NOTE 无归属 | M6 承接清单 M6-5（plan:923） | 已清零（措辞问题转 P2） | plan:923 原文「BASELINE_NO_NOTE 的六类注入 或 M6-5」 |
| P1-4 豁免无任务 | Task 7A（plan:850-894） | **未清零** | 见 §9.3 |
| P1-5 值形态四件归属 | M6-1…M6-3（plan:919-921） | 已清零（范围描述不一致转 P2） | plan:920 原文「句子模板、literal 退役 或 M6-2」、plan:921「manual 四件、label-only 转换 或 M6-3」 |
| P1-6 与 check-model-prose 重叠 | Task 7A Step3（plan:878） | 已清零（缺机械断言转 P2） | plan:878 原文「`check-model-prose` 改为调用 `check-model-values`，不再保留第二套值判断」 |
| P1-7 DEF_INDEX_STALE 负例 | Task 8A（plan:896-904） | **未清零** | 见 §9.3 |
| P1-8 技能两码负例 | Task 10A（plan:906-913） | **未清零** | 见 §9.3 |
| P1-9 Task2 哈希预期不可核 | plan:142-147 | 已清零 | plan:143 原文 `(Get-Content ...baseline-hashes.json 或 ConvertFrom-Json) 或 ForEach-Object { $h["$($_.kind)/$($_.id)"] = $_.sha256 }` |
| P1-10 check:model / check:skills 未接线 | plan:832（承诺后置） | **未清零** | 见 §9.3 |
| P1-11（新）`MissingComponentData` 档位 | plan:693 | **未清零** | 见 §9.3 |
| P2-1…P2-7 | plan:929-939 | 处置结论齐 7/7；未处置 3 | 见 §9.4 |

### 9.2 P0 剩余（1 条）

| # | 问题 | 依据（文件:行号） | 为什么仍是 P0 |
|---|---|---|---|
| P0-2（剩余） | Task 1B 不可执行：① 目标测试文件已存在却标 `Create`；② 测试未做任何注入却断言红；③ 执行顺序把 1B 排在 Task 3/4 之前、又依赖后置的 Task 7A | `docs/superpowers/plans/2026-11-30-model-render-unification.md:715`（`- Create: src/docgen/builders/agents/test/checkall.test.ts`）、`src/docgen/builders/agents/test/checkall.test.ts:6`（该文件已存在，首条为 `test('check-all.mjs：gate 调用已切到 src/docgen/builders/agents/cli.ts gate', () => {`）、`plan:729`（注释「在临时副本或夹具中注入 op: notAnOp，复原后复跑」但 plan:730-733 无注入、直接断言 `status === 1`）、`plan:927`（顺序 `Task 1 → 1A → 1B → 2 → 3 → 4…`）、`plan:743`（「先用 Task 7A 的豁免登记再开硬门」） | 照写即覆盖既有守卫测试（结论错误）；测试在干净树上必红、无注入步骤（无法执行）；实现要用的 `UNKNOWN_OPERATOR` 在其后两个任务才存在（顺序倒置） |

### 9.3 P1 剩余（7 条）

| # | 问题 | 依据（文件:行号） | 补什么即可清零 |
|---|---|---|---|
| P1-1 | Task 4A 缺实现落点、夹具键错域、观察命令不全：Files 只列 `registry/nodes.ts` 与测试，但 Step1 从 `../verify/operators.ts` 导入；夹具 `{ when: { nope: [] } }` 用了 rule 专属键；Step4 只跑 `check:model` | plan:763-765（Files）、plan:772（`import { assertKnownModel } from '../verify/operators.ts'`）、plan:776（`assertKnownModel({ when: { nope: [] } })`）、testcase:350（TC-16 用 rule 的 `assert[0].allOf[0]`）、testcase:360-362（TC-17 要求 `check:model` 与 `agents:preview` 都非 0）、plan:794 | 三处：Files 补 `verify/operators.ts`；夹具改 rule 模型或改 agent 实际节点键；Step4 加 `npm run agents:preview` |
| P1-2 | Task 6A 观察命令与 spec 不符：spec 规定 `OUTPUT_MISMATCH` 由 `npm run check:model` 观察，Task 6A 只接 `check-all`，且未给出 `runCheck` 行；缺「删产物 / 多产物」两条负例 | spec:205（观察命令列 `npm run check:model`）、plan:832（「本任务只接 output 对账」）、plan:837-840（Run 只 `node --test` + `npm run check`）、testcase:632-644（TC-54/TC-55） | 把 `reconcile` 接进 `check:model`；补两条 CLI 负例 |
| P1-4 | Task 7A 负例不全且放行语义缺失：只测「过期」与「缺 owner」；`缺 reason`、`缺期限`、`三要素齐且未过期` 三例无覆盖；Task 1B 依赖的「用豁免放行历史模型」无任务实现 | plan:866-867（两条断言：`WAIVER_EXPIRED:w1`、`WAIVER_INCOMPLETE:w2`）、testcase:738-771（TC-68…72，四负一正）、plan:743（「先用 Task 7A 的豁免登记再开硬门」）、plan:878（只做条目校验，无「按 file/rule 抑制 finding」） | 补三条断言；或把 Task 1B 的豁免依赖删掉 |
| P1-7 | Task 8A 与 Task 8 接口冲突：8A 给 `validateDefinitions` 传第三个参数，Task 8 的 Produces / Step3 只有两个参数 | plan:901（`validateDefinitions(defs, ['common.a'], { 'common.a': 'sha256:old' })`）、plan:442（Produces 只列码）、plan:466（`validateDefinitions(defs, refs)`） | 在 Task 8 接口与 Step3 补 `fingerprints` 形参 |
| P1-8 | Task 10A 与 Task 10 接口冲突：`scanSkills` 第二参数 `{ terms: [] }` 在 Interfaces、Step3、Step1 用例里都不存在 | plan:912（`scanSkills({ 'a/SKILL.md': '使用未登记词' }, { terms: [] })`）、plan:569（Produces 只列码）、plan:579（`scanSkills({ 'a/SKILL.md': ... })` 单参）、plan:591 | 在 Task 10 Interfaces 补 `scanSkills(files, { terms })` |
| P1-10 | Task 6A 的接线承诺无落点：声称 `check:model` / `check:skills` 在 Task 7、Task 10 后接入，但这两个任务正文（含 Rev.2 的 7A）都没有接 `check-all` 的步骤 | plan:832（承诺句）、plan:379-427（Task 7 全文）、plan:555-608（Task 10 全文）、plan:856/878（7A 只接豁免） | 在 Task 7、Task 10 各补一条 `runCheck(...)` 步骤 |
| P1-11（新） | `MissingComponentData` 档位三方冲突：spec 把它列进 18 行码表且要求「上表所有业务错误码 → exit 1」；plan 明确「沿用现有映射」＝保持 2；testcase 又要求 `exitCode === 2` | spec:150（`上表所有业务错误码 → exit 1。`）、spec:196（`未知布局 或 MissingComponentData:<section>`）、plan:693（「`MissingComponentData` 沿用现有映射」）、`src/docgen/builders/cli/exitCodes.ts:22`（该码在 2 档）、testcase:360（`、'exitCode === 2'`） | 需 spec 侧裁决（本席不裁决他人分歧，只记录冲突）；裁决后同步 plan:693 与 testcase:360 |

### 9.4 P2 处置核对（7 条，未处置 3 条）

| # | 处置表原文（plan:929-939） | 正文是否已改 | 判定 |
|---|---|---|---|
| P2-1 回滚步骤 | plan:933「采纳：执行时每个 Commit 前写回滚」 | 正文仍无回滚行（plan:92-97 只有 Commit） | 已处置（承诺式，执行时落地） |
| P2-2 魔数 18 | plan:934「已改为改 `"id": "eq"`」 | 已改（plan:295） | 已处置（已落地） |
| P2-3 生产后门 | plan:935「Task 6 改用 `tests/fixtures/used.json` 夹具，不加生产后门」 | 未改：plan:345、plan:358 仍是 `--inject-used` | **未处置**（口实不符） |
| P2-4 Files 与步骤不对应 | plan:936「执行时按 Files 逐项补步骤」 | 正文未改（plan:489-544） | 已处置（承诺式） |
| P2-5 18 席计数与 tmp 清理 | plan:937「Task 9 加计数断言，结束删 `tmp/skill-render-before`」 | 未改：plan:507-512 无计数断言、无清理 | **未处置**（口实不符） |
| P2-6 三命名空间 | plan:938「Task 8 Files 已建 common / rule / agent」 | definitions 侧已改（plan:435）；terms 侧仍只有 `rule.json`（plan:561） | **未处置**（部分：terms 缺 common/agent） |
| P2-7 TC 编号 | plan:939「执行时为每个任务头补承接 TC」 | 正文未改 | 已处置（承诺式） |

### 9.5 复审 A 节与数字一致

| 项 | 内容 |
|---|---|
| A1 终态对账 | na（本轮复审对账对象是 §9.1 的 21 条原条目，非上一轮承诺清单；无 round-check 可对） |
| A2 P0/P1 清零 | 未清零：P0 剩 1（P0-2）、P1 剩 7（P1-1、P1-2、P1-4、P1-7、P1-8、P1-10、P1-11） |
| A3 落点抽查 ≥3 | 3 处实读：plan:715 原文 `- Create: src/docgen/builders/agents/test/checkall.test.ts`；checkall.test.ts:6 原文 `test('check-all.mjs：gate 调用已切到 src/docgen/builders/agents/cli.ts gate', () => {`；spec:150 原文 `上表所有业务错误码 → exit 1。`；补 2 处：exitCodes.ts:22（`MissingComponentData` 在 2 档）、plan:832（承诺句） |
| A4 P2 三态齐 | 齐：§9.4 七行均有「处置原文 / 正文是否已改 / 判定」三列 |
| A5 数字一致 | 一致：P0 剩余 1 + P1 剩余 7 + P2 未处置 3 = 11；已清：P0 4−1=3、P1 原 10−6=4（P1-3/5/6/9 清零），新增 P1-11 一条，故 P1 剩余 = 6+1 = 7 |
| A6 升级项终裁 | P1-11 升级至 spec 侧裁决（spec:150 与 spec:196/testcase:360 互斥）；P2-3、P2-5、P2-6 记「未处置」，退回 plan 作者补正文，不由本席代改 |

### 9.6 复审结论

**复审结论：仍打回。** P0 剩余 1，P1 剩余 7，P2 未处置 3。

| 项 | 值 |
|---|---|
| P0 剩余 | 1（P0-2） |
| P1 剩余 | 7（P1-1、P1-2、P1-4、P1-7、P1-8、P1-10、P1-11） |
| P2 未处置 | 3（P2-3、P2-5、P2-6） |
| 已清零 | P0-1、P0-3、P0-4；P1-3、P1-5、P1-6、P1-9 |
| 放行条件 | 上列 1 + 7 条清零；P2 三条补正文或改处置表措辞 |

### 9.7 复审打回清单（按修改顺序，11 条）

| 序 | 改哪 | 改什么 | 对应 |
|---|---|---|---|
| 1 | plan:927 | 把 Task 1B 移到 Task 3/4 之后（`UNKNOWN_OPERATOR` 已存在） | P0-2 |
| 2 | plan:715 | 目标测试文件改 `Modify`（`src/docgen/builders/agents/test/checkall.test.ts` 已存在），或换新文件名 | P0-2 |
| 3 | plan:728-733 | 测试补真实注入与复原（或改为对纯函数 `assertKnownModel` / findings 的单测），去掉「干净树上必红」的写法 | P0-2 |
| 4 | plan:743 | 删掉对 Task 7A 的前向依赖，或在 1B 内自带豁免实现 | P0-2 / P1-4 |
| 5 | plan:763-765、772、776、794 | 补 `verify/operators.ts` 到 Files；夹具改用 rule 模型或 agent 真实节点键；Step4 加 `agents:preview` | P1-1 |
| 6 | plan:832、837-840 | `reconcile` 接进 `check:model`；补 TC-54/TC-55 两条负例 | P1-2 |
| 7 | plan:866-867 | 补「缺 reason」「缺期限」「齐且未过期→绿」三条断言；或删 plan:743 的豁免依赖 | P1-4 |
| 8 | plan:442、466 | 补 `fingerprints` 形参，与 plan:901 对齐 | P1-7 |
| 9 | plan:569、591 | 补 `scanSkills(files, { terms })` 形参，与 plan:912 对齐 | P1-8 |
| 10 | plan:379-427、555-608 | 各补一条 `runCheck(...)` 接 `check-all.mjs` 的步骤 | P1-10 |
| 11 | spec:150 与 spec:196 / testcase:360 | 裁决 `MissingComponentData` 档位后同步 plan:693 | P1-11 |
| 12 | plan:345、358 / plan:507-512 / plan:561 | 分别落地 P2-3、P2-5、P2-6 的处置（或改处置表措辞为「执行时」） | P2-3/5/6 |

### 9.8 复审依据锚与复算

| 结论 | 依据锚（唯一） | 复算命令（本席未执行） |
|---|---|---|
| Task 1B 目标测试文件已存在 | `src/docgen/builders/agents/test/checkall.test.ts:6`，原文 `test('check-all.mjs：gate 调用已切到 src/docgen/builders/agents/cli.ts gate', () => {` | `Select-String -Path src/docgen/builders/agents/test/checkall.test.ts -Pattern 'check-all.mjs：gate 调用'` → 命中 1 条 |
| Task 1B 测试无注入却断言红 | `docs/superpowers/plans/2026-11-30-model-render-unification.md:730-733`（`spawnSync(... '--check' ...)` 后直接 `assert.equal(r.status, 1)`） | 打开 plan 第 728-733 行 |
| 1B 顺序倒置 | `docs/superpowers/plans/2026-11-30-model-render-unification.md:927`，原文 `Task 1 → 1A → 1B → 2 → 3 → 4（含 4A）→ …` | 打开 plan 第 927 行 |
| `MissingComponentData` 仍在 2 档 | `src/docgen/builders/cli/exitCodes.ts:22`，原文段含 `'MissingComponentData'` | `Select-String -Path src/docgen/builders/cli/exitCodes.ts -Pattern 'MissingComponentData'` → 1 条，位于 2 档列表 |
| spec 要求业务码 → 1 | `docs/superpowers/specs/2026-11-30-model-render-unification-design.md:150`，原文 `上表所有业务错误码 → exit 1。` | 打开 spec 第 150 行 |
| testcase 要求该码 exitCode 为 2 | `docs/superpowers/specs/2026-11-30-model-render-unification-design-testcase.md:360`，原文含 "exitCode === 2" | 打开 testcase 第 360 行 |
| P2-3 承诺与正文不符 | plan:935（处置表「改用 `tests/fixtures/used.json` 夹具」）vs plan:345（`const r = run(['--check', '--inject-used', 'notAnOp'], out)`） | 打开 plan 第 935 行与第 345/358 行 |
| P2-5 承诺与正文不符 | plan:937（处置表「Task 9 加计数断言，结束删 `tmp/skill-render-before`」）vs plan:507-512（无计数、无清理） | 打开 plan 第 937 行与第 507-512 行 |
| P2-6 terms 侧未建三域 | plan:938（「Task 8 Files 已建 common / rule / agent」）vs plan:561（`- Create: data/docgen/terms/rule.json`） | 打开 plan 第 435、561、938 行 |

## 10 复审（Rev.3）

> 复审席：`reviewer-audit`（本席）；日期 2026-11-30。
> 复审对象：plan 正文被改动的任务（Task 1B/4A/6A/7A/8/9/10）与「Rev.2 增补」段的执行顺序、P2 处置表；spec 的 §3.4 退出码口径（本轮新增例外条款）。
> 复审口径（按用户本轮要求）：只判 P0/P1 是否清零；P2 只看是否逐条有处置结论；不新开 P2 条目。
> 本次仍只写本文件；未改 plan / spec / testcase / 业务代码；未 commit、未 push、未建分支；越界处置动作计数 = 0。

### 10.1 上一轮 8 条（1 P0 + 7 P1）逐条判定

| 上轮条目 | Rev.3 落点 | 判定 | 证据 |
|---|---|---|---|
| P0-2 Task 1B 不可执行 | plan:722-767、plan:944 | 三项已修；整体仍**未清零**（见 §10.2） | plan:724-725 新建 `check-semantic.ts` 与 `cli/test/check-semantic.test.ts`；plan:738-741 改为纯函数 `semanticFindings` 单测（不再 spawn CLI、不需注入）；plan:944 顺序改为「… 7（含 7A）→ 1B → 8（含 8A）…」 |
| P1-1 Task 4A 落点/夹具/观察 | plan:769-817 | 已清零 | plan:772-774 Files 含 `src/docgen/registry/model-check.ts` 与 `verify/operators.ts`；plan:786-787 改用 `agentKind` / `ruleKind` 双域；plan:805-808 Step4 含 `agents:check`/`rules:check`/`agents:preview`/`rules:preview` |
| P1-2 `OUTPUT_MISMATCH` 观察命令与负例 | plan:819-862、plan:895 | 已清零 | plan:846 原文「`reconcile(models, outputs)` 双向差集，接入 `check:model`（Task 7 创建后接线）；补 TC-54/55」；plan:834-835 双向断言（多一个/少一个）；plan:895 把 output reconcile 列入 `check:model` 聚合 |
| P1-4 豁免负例与放行 | plan:864-911 | 已清零 | plan:879-884 四负一正（过期、缺 owner、缺 reason、缺期限、`applyWaivers` 正例） |
| P1-7 Task 8 签名 | plan:466 | 已清零 | plan:466 原文「`validateDefinitions(defs, refs, fingerprints = {})` 返回错误码数组；`stale` 用 `fingerprints[id]` 比对」 |
| P1-8 Task 10 签名 | plan:600 | 已清零 | plan:600 原文「导出 `scanSkills(files, opts = { terms: [] })`」 |
| P1-10 check:model / check:skills 接线 | plan:895、plan:600 | 已清零 | plan:895 `runCheck('model-values', ...)` 与 `runCheck('waivers', ...)`；plan:600「`check-all` 加 `runCheck('skill-single-source', ...)`」 |
| P1-11 `MissingComponentData` 档位 | spec:150；plan:702 | 已清零 | spec:150 原文「上表业务错误码 → exit 1；`MissingComponentData` 保留现有 exit 2（环境/配置档），作为唯一例外。」；plan:702「`MissingComponentData` 沿用现有映射」 |

### 10.2 P0 剩余（1 条）

| # | 问题 | 依据（文件:行号） | 为什么仍算 P0 |
|---|---|---|---|
| P0-2（剩余） | 「同一失败面两边都红」只做了 `--check` 一侧：`semanticFindings` 只被 `--check` 调用，`check:model` 的聚合清单是封闭枚举，不含语义校验 → `UNKNOWN_OPERATOR` / `UNKNOWN_TYPE` / `UNKNOWN_NODE` 在 `check:model` 一侧不红 | spec:153（原文「`check:model` 与 `agents:check` / `rules:check` 使用同一校验器：同一失败面必须两边都红，不是任一红。」）、plan:729（Produces 原文「`semanticFindings(model): string[]`；`--check` 在字节比对后调用它」）、plan:895（原文「`check:model` 聚合 `check-model-values`、定义四条门与 Task 6A 的 output reconcile」——三项封闭枚举，无 `semanticFindings`）、testcase:319（TC-11 ③ 要求 `npm run check:model` 含 `UNKNOWN_OPERATOR`）、testcase:326（TC-12 ③ 同）、testcase:347（TC-15 ② 要求 `check:model` 含 `UNKNOWN_TYPE`）、testcase:354（TC-16 ② 要求 `check:model` 含 `UNKNOWN_NODE`） | 照现计划落地后，四条用例的 `check:model` 断言必红，A3（spec:224）与 M1 出口（spec:296）的「两个检查都红」不成立；这是验收判据级错误，不是覆盖不足 |

修法（只需一处）：在 plan:895 的 `check:model` 聚合清单里加入 `semanticFindings`（agent 侧的 `assertKnownOps` / `assertKnownModel`、rule 侧的 `check`），即把 plan:729 的 `--check` 调用点改成 `--check` 与 `check:model` 共用同一 `semanticFindings`。

### 10.3 P1 剩余（0 条）

| 项 | 内容 |
|---|---|
| 剩余条数 | 0 |
| 已清条目 | P1-1、P1-2、P1-4、P1-7、P1-8、P1-10、P1-11（7 条，逐条见 §10.1） |
| 复算 | 上轮 P1 剩余 7 条，本轮 7 条全部命中「已清零」判定 → 7 − 7 = 0 |

### 10.4 P2 处置核对（7 条，未处置 0 条）

| # | 处置结论（plan:946-956） | 正文核对 | 判定 |
|---|---|---|---|
| P2-1 回滚步骤 | plan:950「执行时每个 Commit 前写回滚」 | 正文仍无回滚行（plan:92-97） | 已处置（承诺式，执行时落地） |
| P2-2 魔数 18 | plan:951「已改为改 `"id": "eq"`」 | plan:295 已是 `a.replace('"id": "eq"', '"id": "neq"')` | 已处置（已落地） |
| P2-3 生产后门 | plan:952「改用 `tests/fixtures/used.json` 夹具」 | plan:345 已是 `run(['--check', '--used', 'tests/fixtures/used.json'], out)`；plan:358「`--used <file>` 读夹具，不加生产后门」 | 已处置（已落地）；附注：plan:354 仍写「Expected: FAIL，无 `--inject-used`。」为措辞残留，不改判 |
| P2-4 Files 与步骤 | plan:953「执行时按 Files 逐项补步骤」 | 正文 Task 9 Files 未变（plan:496-497） | 已处置（承诺式） |
| P2-5 计数与 tmp 清理 | plan:954「Task 9 加计数断言，结束删 tmp」 | plan:546-553 新增 Step6：`(Get-ChildItem tmp/skill-render-before -Filter *.md).Count` + `Remove-Item -Recurse -Force` | 已处置（已落地） |
| P2-6 三命名空间 | plan:955「Task 8 Files 已建 common / rule / agent」 | plan:435 三目录；plan:570 三份 `terms/{common,rule,agent}.json` | 已处置（已落地） |
| P2-7 TC 编号 | plan:956「执行时为每个任务头补承接 TC」 | 正文未改 | 已处置（承诺式） |
| 未处置数 | 0 | 7 条均有处置结论：3 条承诺式（P2-1/4/7）+ 4 条已落地（P2-2/3/5/6） | — |

### 10.5 复审 A 节与数字一致

| 项 | 内容 |
|---|---|
| A1 终态对账 | na（本轮对账对象是 §9 列出的 1 P0 + 7 P1，非承诺清单；无 round-check 可对） |
| A2 P0/P1 清零 | 未清零：P0 剩 1（P0-2 剩余）、P1 剩 0 |
| A3 落点抽查 ≥3 | 4 处实读：spec:150「…`MissingComponentData` 保留现有 exit 2（环境/配置档），作为唯一例外。」；plan:895「`check:model` 聚合 `check-model-values`、定义四条门与 Task 6A 的 output reconcile」；plan:944「Task 1 → 1A → 2 → 3 → 4（含 4A）→ … → 7（含 7A）→ 1B → 8（含 8A）→ …」；plan:546「Step 6: 计数与清理」 |
| A4 P2 三态齐 | 齐：§10.4 七行均有「处置结论 / 正文核对 / 判定」三列 |
| A5 数字一致 | 一致：P0 剩余 1 + P1 剩余 0 + P2 未处置 0 = 1；上轮 §9 记 P0 剩 1、P1 剩 7，本轮 P1 全部清零（7 − 7 = 0），P0 仍 1 |
| A6 升级项终裁 | 无新增升级项；上一轮 P1-11 已由 spec:150 例外条款裁决闭合 |

### 10.6 复审结论

**复审结论：仍打回。** P0 剩余 1（P0-2 剩余），P1 剩余 0，P2 未处置 0。

| 项 | 值 |
|---|---|
| P0 剩余 | 1 |
| P1 剩余 | 0 |
| P2 未处置 | 0 |
| 打回原因 | 唯一阻塞项：`check:model` 未接 `semanticFindings`，spec:153「两边都红」仍缺一侧 |
| 放行条件 | 改 1 处（plan:895 聚合清单加 `semanticFindings`）后即可通过；其余项无须再改 |
| 复核方式 | 改完只需核对 plan:895 一行 + plan:729 的调用点，无须重跑全量审计 |

### 10.7 依据锚与复算

| 结论 | 依据锚（唯一） | 复算命令（本席未执行） |
|---|---|---|
| spec:153 要求两边同一校验器 | `docs/superpowers/specs/2026-11-30-model-render-unification-design.md:153`，原文 "check:model` 与 `agents:check` / `rules:check` 使用同一校验器：同一失败面必须两边都红，不是任一红。` | 打开 spec 第 153 行 |
| `check:model` 聚合清单缺语义校验 | `docs/superpowers/plans/2026-11-30-model-render-unification.md:895`，原文 "check:model` 聚合 `check-model-values`、定义四条门与 Task 6A 的 output reconcile` | 打开 plan 第 895 行 |
| `semanticFindings` 只接 `--check` | `docs/superpowers/plans/2026-11-30-model-render-unification.md:729`，原文 "semanticFindings(model): string[]`；`--check` 在字节比对后调用它` | 打开 plan 第 729 行 |
| 1B 已改纯函数、顺序已后移 | plan:738-741、plan:944 | 打开 plan 第 738-741、944 行 |
| 四负一正与 applyWaivers 已落 | plan:879-884 | 打开 plan 第 879-884 行 |
| Task 9 计数与清理已落 | plan:546-553 | 打开 plan 第 546-553 行 |
| 三份术语文件已列 | plan:570，原文 `- Create: data/docgen/terms/common.json、data/docgen/terms/rule.json、data/docgen/terms/agent.json` | 打开 plan 第 570 行 |
| P2-3 后门已改夹具 | plan:345、plan:358 | 打开 plan 第 345、358 行 |

## 11 终局结论（Rev.4）

> 复审席：`reviewer-audit`（本席）；日期 2026-11-30。
> 本轮只核对两处：① plan:895 是否把 `semanticFindings` 加进 `check:model` 聚合；② `--inject-used` 措辞残留是否清掉。其余条目沿用 §10 判定。
> 本次仍只写本文件；未改 plan / spec / testcase / 业务代码；未 commit、未 push、未建分支；越界处置动作计数 = 0。

### 11.1 本轮两处核对

| # | 核对项 | 结果 | 证据 |
|---|---|---|---|
| 1 | `check:model` 是否聚合 `semanticFindings`（P0-2 唯一阻塞项） | hit | plan:895 原文「`check:model` 聚合 `semanticFindings`（agent 侧 `assertKnownOps` + `assertKnownModel`，rule 侧 `check`）、`check-model-values`、定义四条门与 Task 6A 的 output reconcile」；另一侧 plan:751「`cli.ts` 的 `--check` 分支在字节比对后调用它」→ spec:153「两边都红」两侧齐全 |
| 2 | `--inject-used` 措辞残留 | hit（已清） | 检索 `docs/superpowers/plans/2026-11-30-model-render-unification.md`，式 `inject-used或semanticFindings` → 6 命中，其中 `--inject-used` 仅 plan:952 一条，且位于 P2 处置表的条目名（`| P2-3 '--inject-used' 生产后门 |`），正文无残留（Task 6 现为 plan:345 `--used tests/fixtures/used.json`、plan:358「不加生产后门」） |

### 11.2 最终计数

| 项 | 数 |
|---|---|
| P0 剩余 | 0 |
| P1 剩余 | 0 |
| P2 未处置 | 0 |
| 判定 | 通过 |

### 11.3 清零依据（逐条）

| 轮次 | 条目 | 状态 | 依据 |
|---|---|---|---|
| 第 1 轮 P0-1 | 错误码未登记 | 清零（Rev.2 Task 1A） | plan:690-691（17 码）、plan:702 |
| 第 1 轮 P0-2 | 两边都红只做一侧 | 清零（Rev.2 Task 1B + Rev.4 plan:895） | plan:729、plan:751、plan:895、plan:944 |
| 第 1 轮 P0-3 | 计划头与 Commit 冲突 | 清零（Rev.2 plan:4） | plan:4 |
| 第 1 轮 P0-4 | 哈希条目形态 | 清零（Rev.2 plan:75、plan:78） | plan:75 |
| 第 1 轮 P1-1…P1-11 | 11 条 | 清零（Rev.2 + Rev.3，见 §10.1） | plan:466、772-774、786-787、805-808、846、879-884、895、600、944；spec:150 |
| P2-1…P2-7 | 7 条 | 处置结论 7/7（3 承诺式 + 4 已落地），未处置 0 | plan:950-956；已落地项 plan:295、345/358、546-553、435/570 |

### 11.4 一定会项

| # | 条目 | 结果 | 证据 |
|---|---|---|---|
| 1 | 交付物正文依据充分、来源多源 | hit | 依据锚来自 spec、testcase、plan、`exitCodes.ts`、`cli.ts`、`check-all.mjs` 等 ≥ 2 个文件（§2 A3 表、§10.7 表） |
| 2 | 结论行各带依据锚 | hit | §11.1、§11.3 每行均有 `文件:行号` 或检索式 |
| 3 | 术语有中文解释 | hit | §0 术语表 |

### 11.5 问题项

正文问题项：全过、无问题。

附录问题项：全过、无问题。

（口径：P0/P1/P2 均为 0；§7、§9、§10 为历史轮次记录，保留不改写。）

### 11.6 结论

**最终结论：通过。** P0 剩余 0、P1 剩余 0、P2 未处置 0，plan 可作为 M0–M5 的执行依据进入实施。

| 项 | 内容 |
|---|---|
| 放行范围 | plan 的 Rev.2/Rev.3/Rev.4 增补后的 M0–M5 任务序列（plan:944） |
| 不由本席签署 | 实施期签字仍由申报人写 `docs/devworkflows/**/gate-record.md`；本席只判文档承接，不代签 |
| 执行期须回填 | testcase §0.7「实现前红」台账输出首行（testcase:205-220）与六类注入记录（spec:229） |
| 复判条件 | 若实施中改动 plan 的任务序列/接口签名/观察命令，须重新送审；仅补措辞不必重审 |

### 11.7 依据锚与复算

| 结论 | 依据锚（唯一） | 复算命令（本席未执行） |
|---|---|---|
| `check:model` 已聚合语义校验 | `docs/superpowers/plans/2026-11-30-model-render-unification.md:895`，原文含 "check:model` 聚合 `semanticFindings`（agent 侧 `assertKnownOps` + `assertKnownModel`，rule 侧 `check`）` | 打开 plan 第 895 行 |
| `--check` 同源调用 | `docs/superpowers/plans/2026-11-30-model-render-unification.md:751`，原文 "cli.ts` 的 `--check` 分支在字节比对后调用它，任一 finding 即 exit 1` | 打开 plan 第 751 行 |
| `--inject-used` 正文已清 | `docs/superpowers/plans/2026-11-30-model-render-unification.md:345`，原文 `const r = run(['--check', '--used', 'tests/fixtures/used.json'], out)` | `Select-String -Path docs/superpowers/plans/2026-11-30-model-render-unification.md -Pattern 'inject-used'` → 1 条（plan:952，处置表条目名） |
| 执行顺序含 1B 后置 | `docs/superpowers/plans/2026-11-30-model-render-unification.md:944`，原文 `Task 1 → 1A → 2 → 3 → 4（含 4A）→ 5 → 6（含 6A）→ 7（含 7A）→ 1B → 8（含 8A）→ 9 → 10（含 10A）→ 11 → M6。` | 打开 plan 第 944 行 |
