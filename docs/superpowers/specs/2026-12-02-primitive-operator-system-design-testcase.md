# 测试用例（testcase）：基础算子体系（逻辑 / 名词二分）

> 作者：senior-sdet｜第 3 版（锚点改名称锚 + semantic-map 单一入口）
> 日期：2026-12-02
> 被审对象 spec：`docs/superpowers/specs/2026-12-02-primitive-operator-system-design.md`
> 上游 PRD（对照，不改）：`docs/prd/20261202093627-logic-vs-noun/index.md`
> 落点：`docs/superpowers/specs/2026-12-02-primitive-operator-system-design-testcase.md`
> 状态：第 3 版（第 1 轮 6 条建议复核见 §5；本轮按审计意见改锚点与 semantic-map 入口）
> **锚点策略**：spec 一律用**章节 / 条目名锚**（如 `spec §9 A-1`、`spec §6 门 4`、`spec §8 F-3`），**不写行号**（spec 行号随修订漂移）；实现文件用 `path:line` 并附该行原文子串，行号来自本轮 Read / Grep。
> 写作作用域声明：本轮只写本文件。未改 spec 正文、未改 plan、未改 PRD、未写业务代码、未写 `data/`、未写 `progress.md`、未写 `gate-record.md`；本席档位无命令执行工具（工具集仅 Read / Glob / Grep / Write / Edit），**未执行任何命令**，`npm run check` 未跑，下文命令均为交执行者运行的观察口径。

## 0 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 原语（primitive） | 判定类算子的最小类型归属，取值 `compare` / `range` / `set` / `exist` / `count` / `enum` / `order` / `scope` 八类之一（spec §4.1 `PrimitiveType`） |
| 取值入口（entry） | 判定算子「从哪个参数名指到字段」的声明，如 `of`；无入口的算子必须登记豁免（spec §4.1 `entry`） |
| 承载者（carrier） | 产物某一句由哪个算子产出，形如 `{ op, span }`；`span` 是该句在整段渲染文本中的 `[start, end)`（spec §4.3 判定规则） |
| 未归属（unattributed） | 一句的 `carriers` 为空，即没有任何算子为它负责；按 P0 处理，不享受「全 text 不判红」豁免（spec §4.3 判定规则） |
| 逻辑由文字承载（logic-by-text） | 一句的承载者全是 text 算子，而该句被归为 `logic`；这是 X4 要清零的对象（spec §4.3 判定规则、spec §6 门 11） |
| 逻辑承载声明（logic-carrier） | `textReason` 的枚举值之一，声明「该 text 算子承载逻辑」；须与 `judgedBy` 同时出现（spec §2.2 唯一例外、spec §4.1 一致性规则表） |
| 陈述路径（sayBy） | 该判定被说成话时所用的算子 id；门 5 用它替代 `render` 作为「该判定能说」的证据（spec §4.1 `sayBy`、spec §6 门 5） |
| 语义映射（semantic-map） | 被改句的「原句 → 新句（或删除 / 搬移）→ 逻辑 → 承载」登记表，入库在 `data/docgen/registry/semantic-map.json`（spec §3 输入与输出表） |
| `beforeRef` | 语义映射里回指 base 侧原句的定位串，形如 `gen:<sha>:output/agents/reviewer-qa.md:75`（spec §4.4） |
| 反向夹具 | 能人为触发红灯的最小输入，用来证明一条门「可红」而不是恒绿（spec §6.1） |
| 判据失能 | 扫描到 0 个对象却报绿；必须 exit 1 报「判据失能」（spec §3.1 末句、spec §8 F-1） |
| 自证（self-proving） | 扫描器自己报出分母（`total`）与实扫数（`scanned`），两数相等才算扫全（spec §1.2 T-1） |
| 空类 | 八类原语中「尚无任何算子」的类；门 3 按判据失能报红，除非在豁免表登记「该类尚无算子」（spec §6 门 3） |
| 四张自检表 | `type-coverage` / `shape` / `orthogonal` / `sayable`，各给每行字段、判据、分母，各输出一行计数（spec §3.1） |
| 语义映射唯一入口 | `node scripts/common/tools/semantic-map.mjs --check`，末行 `rows <n>/<n>`；spec §3.1 明文「不设第二个入口」，故 `system-selfcheck.mjs --table semantic-map` 不是合法入口（spec §3.1） |
| 未完成（incomplete） | 批次做不完 / base 重建失败 / 无人签时的状态，不得判交付、不得按空集通过（spec §7 状态表、spec §8 F-6） |

## 1 前置条件

| # | 前置 | 判据（可观察） |
|---|---|---|
| P-1 | 仓库根为 `d:\Seed\retro-skills`，工作区干净 | `git status --short` 输出为空 |
| P-2 | 负例注入**不改 `output/`、不改 `data/`**：夹具一律落到 `tmp/`（`.gitignore:29` 已忽略）或单测内联对象 | 每个用例执行后 `git status --short data/ output/` 仍为空 |
| P-3 | 现成命令（`package.json:6`、`:8`、`:15`、`:16`、`:24`、`:31`、`:38`，不臆造）：`npm run check`、`npm run typecheck`、`npm run attribution:write`、`npm run coverage:matrix`、`npm run gate:record`、`npm run agents:generate`、`npm run rules:generate` | `npm run` 列表无 `Missing script` |
| P-4 | 本 spec 要求新建、用例引用即标「待新建」：`scripts/common/tools/operator-audit.mjs`（spec §9 A-1）、`sentence-audit.mjs`（spec §9 A-2）、`system-selfcheck.mjs`（spec §9 A-3）、`scripts/common/tools/semantic-map.mjs`（spec §3.1 唯一入口）、`data/docgen/registry/semantic-map.json`（spec §3 输入与输出表）、门夹具 `src/docgen/models/shared/test/primitive-gates.test.ts`（spec §6.1） | `Test-Path` 逐个返回 True（当前全部 False = 实现前必红） |
| P-5 | 已存在、可直接引用（勿当待新建）：`scripts/check-all.mjs`、`scripts/common/checks/check-expressiveness.mjs`、`scripts/common/checks/check-waivers.mjs`、`scripts/common/tools/attribution.mjs`、`scripts/common/tools/coverage-matrix.mjs`、`scripts/dev-workflow/checks/check-gate-record.mjs`、`src/docgen/models/shared/walk.ts`、`src/docgen/models/shared/operators.ts`、`data/docgen/registry/waivers.json` | `Test-Path` 逐个返回 True |
| P-6 | 单测跑法：`node --test <文件路径>`（仓内既有范式） | 对已存在测试文件返回 exit 0 |
| P-7 | 断言纪律：**真值断言**指对扫描函数 / `judge` 返回值直接断言；**产物字符串断言**必须标层（L1/L2/L3）并写明为何不写真值断言 | 每行「覆盖」列都带层标记（真值层 / 源码层 / 门层 / 产物层） |
| P-8 | 门夹具命名纪律：测试名形如 `门名：<场景> → 红`（spec §6.1），门名取 spec §6 表第 2 列全大写常量 | `Select-String -Path src/docgen/models/shared/test/*.test.ts -Pattern 'PRIMITIVE_ENTRY：'` 命中 ≥ 1（TC-024 复核） |
| P-9 | 元数据待扩（spec 已写、实现未写）：`TextReason` 加 `'logic-carrier'` 与 `'noun-only'`（spec §4.1 `textReason` 已列四值；实现仍三值，见 D-5）、`OperatorMeta` 加 `sayBy`（spec §4.1 `sayBy`；`OpSpec` 现无该字段，见 `src/docgen/models/shared/operators.ts:52-70`）、加 `group` / `primitive` / `carries` / `carriesWhat` / `nounSource` / `judgedBy`（spec §4.1 接口全段） | `npx tsc --noEmit` 在实现前对 `'logic-carrier'` 与 `sayBy` 断言报错 = 待扩已确认 |
| P-10 | 语义映射取数只走一个入口（spec §3.1「不设第二个入口」） | `Select-String -Path scripts,src -Pattern 'semantic-map'` 时不出现第二套 `--table semantic-map` 实现（TC-026 复核） |

## 2 取数基线（期望值来源）

> 本席无命令授权，下表「值」来自 Read / Grep 读到的文件；「复算」交执行者运行。

| # | 事实 | 值 | 复算命令 / 锚 |
|---|---|---|---|
| D-1 | 算子条目总数 | 65（判定 42 + 文本 23） | Grep `output/registry/index.json` 中 `"kind": "text"` 与 `"kind": "judge"`；spec §10 依据锚「判定算子 42 / 文本 23 / 合计 65」 |
| D-2 | 产物份数 | 19（agent 18 + rule 1） | Glob `output/agents/*.md` = 18、`output/rules/*.md` = 1；spec §4.3 示例即 `"files": 19` |
| D-3 | `output/` 被 gitignore、`tmp/` 可放夹具 | 是 | `.gitignore:33`（原文 `output/`）、`.gitignore:29`（原文 `tmp/`） |
| D-4 | L2 门对 text 算子的要求 | 必须有非空 `textReason`，否则 `OPERATOR_UNJUDGED` | `scripts/common/checks/check-expressiveness.mjs:74`（原文子串 `o.kind === 'text' && !(typeof o.textReason === 'string'`） |
| D-5 | 实现侧 `TextReason` 枚举 | 三值 `'no-input'` / `'no-truth-source'` / `'formatting-only'`，**无 `'logic-carrier'` / `'noun-only'`** | `src/docgen/models/shared/operators.ts:21`（原文 `export type TextReason = 'no-input' \| 'no-truth-source' \| 'formatting-only'`）；spec §4.1 `textReason` 已列四值 = 实现待扩 |
| D-6 | `gt` 的参数面 | 只有 `value`，无取值入口 | `src/docgen/models/shared/operators.ts:120`（原文子串 `gt: ruleOp('gt', { kind: 'judge', domain: 'scalar'`） |
| D-7 | `notForbiddenCommand` 六参数 | `allow` / `forbid` / `mode` / `conflict` / `default` / `precedence` | `src/docgen/models/shared/operators.ts:138`（原文子串 `notForbiddenCommand: ruleOp('notForbiddenCommand', {`）、`:141`（原文 `allow: { type: 'string[]' }`）、`:146`（原文 `precedence: { type: 'string' }`） |
| D-8 | `boundaryText` 现状 | `kind: 'text'`、`args: {}`、`textReason: 'formatting-only'` | `src/docgen/models/shared/operators.ts:569`（原文 `boundaryText: {`）、`:573`（原文 `textReason: 'formatting-only',`） |
| D-9 | `walk().parts` 现状 | 是 `string[]`，不带 origin；但递归结果已带 `origin` | `src/docgen/models/shared/walk.ts:150`（原文子串 `parts: string[]`）、`:152`（原文 `const parts: string[] = []`）、`:158`（原文 `return { text: parts.join(''), parts, findings }`）、`:143`（原文子串 `return { text, verdict, origin: path, findings }`） |
| D-10 | 归属粒度现状 | 段级（`sections.<段名>`） | `scripts/common/tools/attribution.mjs:3`（原文子串 `归属粒度 = 段`） |
| D-11 | L3 门 `ok` 行格式与**五个计数键**（回归基准） | `expressiveness ok（<mode>）UNMAPPED_STRUCTURE=… OPERATOR_UNJUDGED=… UNATTRIBUTED_SENTENCE=… STALE_ATTRIBUTION=… ATTRIBUTION_MISSING=…`（五个键缺一不可） | `scripts/common/checks/check-expressiveness.mjs:130-131` |
| D-12 | `coverage-matrix` 末行格式（回归基准） | `coverage-matrix ok（18 席 / 1 条 rule；legacy 段 …；加粗行 …；unconsumed …；已写入 …）` | `scripts/common/tools/coverage-matrix.mjs:134` |
| D-13 | `check-gate-record` 首行格式 | `tasks <n> rows <n> bad <n>`；自签才报 `R2 自签` | `scripts/dev-workflow/checks/check-gate-record.mjs:322`（原文子串 `` `tasks ${d.tasks} rows ${d.rows} bad ${bad}` ``）、`:150`（原文子串 `R2 自签`） |
| D-14 | 现有豁免单一源 | `data/docgen/registry/waivers.json`，六字段 `id` / `rule` / `file` / `reason` / `owner` / `expiresAt`，过期即红 | `scripts/common/checks/check-waivers.mjs:10`（原文 `export const WAIVERS_PATH = 'data/docgen/registry/waivers.json'`）、`:16`（原文子串 `ALL_FIELDS = ['id', 'rule', 'file', 'reason', 'owner', 'expiresAt']`）、`:40`（原文子串 `WAIVER_EXPIRED`）、`data/docgen/registry/waivers.json:2`（原文 `"waivers": []`） |
| D-15 | `generate` 支持 `--force` | 是 | `src/docgen/builders/cli.ts:502`（原文子串 `'--force': BOOL`） |
| D-16 | `npm run check` 成功末行 | `check 全部通过` | `scripts/check-all.mjs:786`（原文 `console.log('check 全部通过')`） |
| D-17 | 四张自检表的表名与分母 | `type-coverage`（分母八类）、`shape`（有算子的类）、`orthogonal`（同类两两）、`sayable`（L1 算子） | spec §3.1 表体四行 + 末句「任一表扫描 0 项即判据失能，exit 1」 |
| D-18 | 组合算子恰四个，且 `not` 的 args 形态与其他三个不同 | `ComposeKind = 'all'` / `'any'` / `'one'` / `'not'`；`allOf` / `anyOf` / `oneOf` 为 `opNodeList`，`not` 为 `opNode` | `src/docgen/models/shared/operators.ts:49`（原文 `export type ComposeKind = 'all' \| 'any' \| 'one' \| 'not'`）、`:731-733`、`:738`（原文子串 `not: composeOp('not', 'not', { of: { type: 'opNode', required: true } }`）；spec §6 门 4 已写明同一形态 |
| D-19 | 现网 text 算子的 `textReason` 取值集 | 23 处全为 `'formatting-only'`，须按 spec §4.1 枚举四值行迁移 | Grep `src/docgen/models/shared/operators.ts` 匹配 `textReason: 'formatting-only'` 计 23 处（如 `:451`、`:573`，原文 `textReason: 'formatting-only',`）；spec §4.1 枚举四值行 |
| D-20 | 现有 text 算子渲染句以「当」开头（门 7 误伤风险的存在性证据） | 至少 4 处 | `src/docgen/models/shared/operators.ts:484`、`:613`、`:626`、`:647`（原文子串均为 `return \`当`） |
| D-21 | 语义映射唯一取数入口与末行形态 | `node scripts/common/tools/semantic-map.mjs --check` → 末行 `rows <n>/<n>`；`semantic-map` **不属**自检四表 | spec §3.1 末句（原文子串「唯一取数入口是 `node scripts/common/tools/semantic-map.mjs --check`（末行 `rows <n>/<n>`），不设第二个入口」） |
| D-22 | `semantic-map` 末行键名 `rows` 与 `check-gate-record` 首行的 `rows` 不是同一个量 | 前者 = 映射行数对账（已解析 / 总数），后者 = gate-record 台账行数 | spec §3.1 末句（`rows <n>/<n>`）；`scripts/dev-workflow/checks/check-gate-record.mjs:322`（原文子串 `tasks ${d.tasks} rows ${d.rows} bad ${bad}`） |

## 3 覆盖账（spec → 用例号）

| spec 锚 | 覆盖点 | 用例号 |
|---|---|---|
| spec §9 A-1 | 算子扫描自证 | TC-001 |
| spec §9 A-2 | 产物扫描自证 | TC-002 |
| spec §9 A-3 | 四张自检表逐表出数 | TC-003、TC-031 |
| spec §9 A-4 | 门 1～12 可红 | TC-024（红证据散在 TC-006～TC-018） |
| spec §9 A-5 | 产物侧归零 | TC-025、TC-016、TC-017、TC-035 |
| spec §9 A-6 | 映射完整（入口 `semantic-map.mjs --check`） | TC-026、TC-018、TC-019 |
| spec §9 A-7 | 全量 | TC-027、TC-030 |
| spec §9 A-8 | 终审 | TC-028、TC-021 |
| spec §6 门 1 `PRIMITIVE_ENTRY` | 能红 + 豁免六字段 | TC-006、TC-038 |
| spec §6 门 2 `PRIMITIVE_ONE_JOB` | 能红 | TC-007、TC-022 |
| spec §6 门 3 `PRIMITIVE_SHAPE` | 能红 + 空类失能 | TC-008、TC-032 |
| spec §6 门 4 `PRIMITIVE_COMPOSABLE` | 四组合能红 + 分母 ×4 + `not` 单节点形态 | TC-009、TC-033 |
| spec §6 门 5 `PRIMITIVE_SAYABLE` | 能红 + `sayBy` 正例 | TC-010、TC-037 |
| spec §6 门 6 `PRIMITIVE_CLASSIFIED` | 能红 + 剔 compose | TC-015、TC-034 |
| spec §6 门 7 `TEXT_NO_LITERAL` | 能红 + 词边界 | TC-012、TC-038 |
| spec §6 门 8 `TEXT_CARRIES_REQUIRED` | 能红 | TC-013 |
| spec §6 门 9 `LOGIC_HAS_JUDGE` | 三向一致能红 | TC-014、TC-036 |
| spec §6 门 10 `SEMANTIC_MAP_COMPLETE` | 能红 | TC-018、TC-019、TC-020 |
| spec §6 门 11 `LOGIC_NOT_BY_TEXT` | `unattributed` 与 `logic-by-text` 合分子 | TC-016、TC-017、TC-035 |
| spec §6 门 12 `GROUP_VALID` | 能红且连带门 6 | TC-011 |
| spec §3.1 四张自检表 | 表名 / 字段 / 判据 / 分母 / 0 项失能 | TC-003、TC-031 |
| spec §3.1 语义映射唯一入口 | 只认 `semantic-map.mjs --check`，末行 `rows <n>/<n>` | TC-018、TC-019、TC-026 |
| spec §2.2 唯一例外 | `'logic-carrier'` 是判据扩展而非替换 | TC-036 |
| spec §4.1 一致性规则表 | 六条规则逐条可红 | TC-006～TC-014、TC-036、TC-038 |
| spec §4.3 判定规则 | `verdict` 三值 / 多承载 | TC-015、TC-016、TC-017、TC-029 |
| spec §5.1 base 侧重建 | 重建失败判「未完成」 | TC-020 |
| spec §5.2 归属下沉回归 | **五个计数**（`UNMAPPED_STRUCTURE` / `OPERATOR_UNJUDGED` / `UNATTRIBUTED_SENTENCE` / `STALE_ATTRIBUTION` / `ATTRIBUTION_MISSING`）与 `consumed` 不误红 / 不假绿 | TC-030 |
| spec §6.2 gate-record 必备项 | 五项必备项（批次号 / `base..tip` 链 / 映射行数 / 两署名 / 拒签记录） | TC-021、TC-028、TC-039 |
| spec §8 F-1 | 扫 0 即失能 | TC-004、TC-031 |
| spec §8 F-2 | 份数不等 | TC-005 |
| spec §8 F-3 | unresolved 非空 | TC-015 |
| spec §8 F-4 | carrier 为空 | TC-017 |
| spec §8 F-5 | 搬运未登记 | TC-019 |
| spec §8 F-6 | base 重建失败 | TC-020 |
| spec §8 F-7 | 拒签 / 缺席 | TC-021 |
| spec §8 F-8 | 散文豁免 | TC-022 |
| spec §8 F-9 | 规模超预期 | TC-023 |
| spec §7 状态表 | 8 个状态各有出口用例 | TC-003、TC-020、TC-021、TC-024 |

## 4 用例

> 判据列写法：`命令 → 期望`。预期列只写退出码、首行 / 末行文本、计数，不写「应为」「确认」。

#### 4.1 A 组：两侧扫描自证与四表失能（A-1～A-3、F-1、F-2）

### TC-001 算子扫描自证：scanned 与 total 相等且行数对账（正）
- 覆盖：spec §9 A-1、spec §1.2 T-1、门层
- 前置：`scripts/common/tools/operator-audit.mjs` 已落地（P-4）；`OPERATORS` 可加载（`src/docgen/models/shared/operators.ts:752`）
- 步骤：`node scripts/common/tools/operator-audit.mjs`；再读 `output/registry/operator-audit.json` 取 `total` / `scanned` / `rows.length`
- 预期：退出码 0；首行匹配 `^operators (\d+)/(\d+)$` 且两数相等；`rows.length === total`；`total` 与 D-1 的 65 一致
- 判据：首行两数不等 → 红（spec §1.2 T-1 要求自证）；`rows.length !== total` → 红；写死 65 而 `OPERATORS` 实际条目数不符 → 红（分母必须由扫描器给出，不得硬编码）

### TC-002 产物扫描自证：句数与文件数两对相等（正）
- 覆盖：spec §9 A-2、门层
- 前置：同 TC-001；`output/` 已有 19 份产物（D-2）
- 步骤：`node scripts/common/tools/sentence-audit.mjs`
- 预期：退出码 0；首行匹配 `^sentences (\d+)/(\d+) files (\d+)/(\d+)$`，两对四数各自相等；`files` 两数均为 19
- 判据：任一对数不等 → 红；`files` 报 18 或 20（与磁盘份数不符）→ 红，即 spec §8 F-2 的同类缺陷在常态下已存在

### TC-003 四张自检表逐表出数：四行都得在（正）
- 覆盖：spec §9 A-3、spec §3.1、门层
- 前置：`scripts/common/tools/system-selfcheck.mjs` 已落地；四表名取自 spec §3.1 表体四行；八类原语名取自 spec §4.1 `PrimitiveType`
- 步骤：依次跑 `node scripts/common/tools/system-selfcheck.mjs --table type-coverage`、`--table shape`、`--table orthogonal`、`--table sayable`；再读 `output/registry/system-selfcheck.json`
- 预期：四条命令退出码各 0；每条 stdout 有效行数 = 1；四行分别含自己的表名与至少一个整数计数；json 内四张表各有一个可定位的计数字段
- 判据：退出码非 0 → 红；出现 `UnsupportedTable` / `UnknownTable` → 红；只出 3 行（缺表）→ 红（spec §9 A-3 要求四行都在）；某表计数为 0 而 exit 0 → 红（spec §3.1 末句「任一表扫描 0 项即判据失能，exit 1」）；把 `semantic-map` 也做成第五张 `--table` → 红（spec §3.1 明文 `semantic-map` 不属四表、入口唯一，见 D-21）

### TC-004 扫描到 0 条即判据失能，不得报绿（负）
- 覆盖：spec §8 F-1、门层
- 前置：新建空目录 `tmp/neg-empty`（P-2）
- 步骤：`node scripts/common/tools/operator-audit.mjs --root tmp/neg-empty`
- 预期：退出码 1；stderr 首行含 `判据失能`；stdout **不得**出现 `operators 0/0`
- 判据：退出码 0 → 红（这正是 spec §8 F-1 禁止的「报绿」）；输出 `operators 0/0` 但 exit 0 → 红（自证等式成立却无对象，属假绿）；`--root` 参数未实现则先判红并登记

### TC-005 产物份数与磁盘不等即报缺哪份（负）
- 覆盖：spec §8 F-2、门层
- 前置：夹具根 `tmp/neg-missing` 复制 `output/` 结构但删掉 `output/agents/reviewer-qa.md`（18 → 17 份）
- 步骤：`node scripts/common/tools/sentence-audit.mjs --root tmp/neg-missing`
- 预期：退出码 1；stderr 含 `output/agents/reviewer-qa.md`（报出缺的具体文件名）；首行 `files` 两数不等（如 `files 17/18`）
- 判据：只说「份数不符」而不报文件名 → 红（spec §8 F-2「报缺哪份」）；exit 0 → 红

#### 4.2 B 组：形状类门 1～5、12 的「能红」（A-4）

### TC-006 门 1：判定算子无取值入口且未豁免即红（负）
- 覆盖：spec §6 门 1 `PRIMITIVE_ENTRY`、spec §9 A-4、真值层
- 前置：门夹具文件 `src/docgen/models/shared/test/primitive-gates.test.ts` 已落地；`gt` 现无 `entry`（D-6）
- 步骤：`node --test src/docgen/models/shared/test/primitive-gates.test.ts`；夹具内注入 `{ ...OPERATORS, gt: { ...OPERATORS.gt, entry: undefined } }` 与空豁免表，调扫描函数取 `verdict === 'primitive-entry-missing'` 的行
- 预期：`# pass ≥ 1`、`# fail 0`；扫描函数对该输入返回 1 条 `primitive-entry-missing:gt`；测试名含 `PRIMITIVE_ENTRY：… → 红`
- 判据：返回 0 条 → 红（门恒绿）；测试名不含门名 → 红（spec §6.1）；豁免路必须走 D-14 的 `data/docgen/registry/waivers.json` 六字段，改为读别的文件名或只写三字段 → 红（spec §6 门 1）；豁免 `expiresAt` 早于 2026-12-02 仍报绿 → 红（spec §6 门 1「过期即红」）

### TC-007 门 2：参数 > 3 且无 jobSplit 即红（负）
- 覆盖：spec §6 门 2 `PRIMITIVE_ONE_JOB`、真值层
- 前置：`notForbiddenCommand` 有 6 个参数（D-7）
- 步骤：同上夹具，注入 `{ ...OPERATORS.notForbiddenCommand }` 但删除其 `jobSplit` 字段；调扫描函数
- 预期：返回 1 条 `primitive-multi-job:notForbiddenCommand`；`# fail 0`
- 判据：返回 0 条 → 红；若实现按「args 键数 > 3」判而 `args` 的键数统计漏嵌套 → 返回 0 条即红（判别点是「参数数」的计数口径必须写死）

### TC-008 门 3：同类公共参数集不一致即红（负）
- 覆盖：spec §6 门 3 `PRIMITIVE_SHAPE`、spec §4.1 一致性规则表、真值层
- 前置：`compare` 类公共参数现状为 `{ value }`（D-6 的 `gt.args`）
- 步骤：注入 `{ ...OPERATORS, gte: { ...OPERATORS.gte, args: { threshold: { type: 'number', required: true } } } }`；调扫描函数
- 预期：返回 1 条 `primitive-shape-drift:gte`
- 判据：返回 0 条 → 红（只比类型名不比键名的实现会漏判）；若同时把 `gt` 也改成 `threshold` 后仍报红 → 红（同类同形时不该红，需两例对照）；分母写成「每类原语」而空类被静默跳过 → 红（spec §6 门 3 的空类判据在 TC-032）

### TC-009 门 4：四种组合逐一放入 L1 后形状失败即红（负）
- 覆盖：spec §6 门 4 `PRIMITIVE_COMPOSABLE`、PRD I4（`docs/prd/20261202093627-logic-vs-noun/index.md:134`）、真值层
- 前置：`ComposeKind` 四值（D-18）；`allOf` / `anyOf` / `oneOf` 的 `of` 是算子节点**列表**，`not` 的 `of` 是**单节点**（`src/docgen/models/shared/operators.ts:731-733`、`:738`；spec §6 门 4 已写明同一形态）
- 步骤：对 `allOf`、`anyOf`、`oneOf` 各跑 `visit({ op: name, args: { of: [{ op: 'gt', args: {} }] } }, ctx)`；对 `not` 跑 `visit({ op: 'not', args: { of: { op: 'gt', args: {} } } }, ctx)`；四次分别断言 findings
- 预期：四种组合各产生路径含 `.args.of` 的 `BAD_ARG:$.args.of.…args.value`（缺 required）；门 4 失败计数 = 4；`# fail 0`
- 判据：任一组合 findings 为空（缺参被静默放过）→ 红；报成 `UNKNOWN_OPERATOR` → 红（算子存在，问题在形状）；只测 `allOf` 一种 → 红（spec §6 门 4 分母是 L1 × 4，见 TC-033）；`not` 用列表形态注入 → 红（spec §6 门 4 明写 `not` 的 `args.of` 是单节点，夹具形态错会掩盖门缺陷）

### TC-010 门 5：L1 既无 render 又无 sayBy 即红（负）
- 覆盖：spec §6 门 5 `PRIMITIVE_SAYABLE`、spec §4.1 `sayBy`、真值层
- 前置：注入用临时算子对象，不写 `data/`（P-2）；`sayBy` 已进 `OperatorMeta`（spec §4.1），实现侧待补（P-9）
- 步骤：注入 `{ id: 'probeJudge', kind: 'judge', group: 'judge', primitive: 'compare', entry: 'of' }`（无 `render`、无 `sayBy`）；调扫描函数
- 预期：返回 1 条「无陈述路径：probeJudge」；分母 = L1 算子数（含该临时算子）
- 判据：返回 0 条 → 红（判据未读 `sayBy` 也不算红，缺一不可）；分母不含临时注入算子 → 红（分母须由扫描器给出）；正例见 TC-037

### TC-011 门 12：group 值非法即红且连带门 6 不判绿（负）
- 覆盖：spec §6 门 12 `GROUP_VALID`、真值层
- 前置：`OpGroup` 五值取自 spec §4.1 `OpGroup`
- 步骤：注入 `{ ...OPERATORS.gt, group: 'permission' }`；调扫描函数；再读门 6 的前置位
- 预期：返回 1 条 `group-invalid:gt`；门 6 结果行标记为「前提未绿」，且不得输出 `PRIMITIVE_CLASSIFIED ok`
- 判据：门 12 返回 0 条 → 红；门 12 红而门 6 仍报绿 → 红（spec §6 门 12 明文「门 6 以本门先绿为前提」）

#### 4.3 C 组：text 侧门 7～9 的「能红」

### TC-012 门 7：text 渲染含判定词即红，且「当 / 若」按词边界（负）
- 覆盖：spec §6 门 7 `TEXT_NO_LITERAL`、源码层
- 前置：判定词表取自 spec §6 门 7：`不得` / `必须` / `出现即违反` / `全部成立` / `否则`；`若` / `当` 只认词边界
- 步骤：注入 `{ id: 'probeText', kind: 'text', group: 'render', carries: 'noun', carriesWhat: '表头', nounSource: 'shared.head', textReason: 'noun-only', render: () => '出现即违反' }`；调扫描函数；再对 D-20 的四处现存 `return \`当…\`` 渲染跑一次
- 预期：第一输入返回 1 条 `text-literal:probeText`（含命中词 `出现即违反`）；D-20 四处不产生 `text-literal`（「当」处于句首且后接变量，不构成判定词边界）
- 判据：返回 0 条 → 红；对 D-20 四处误报 → 红（spec §6 门 7 明文「只认词边界，避免误伤模板句」）；误报出口若不走 D-14 的 `waivers.json` 六字段 → 红（spec §11 门 7 风险行）

### TC-013 门 8：noun 类缺 carriesWhat 即红（负）
- 覆盖：spec §6 门 8 `TEXT_CARRIES_REQUIRED`、真值层
- 前置：`boundaryText` 现状为 text 且 `args: {}`（D-8）
- 步骤：注入 `{ ...OPERATORS.boundaryText, carries: 'noun', carriesWhat: undefined }`；调扫描函数
- 预期：返回 1 条 `missing-meta:boundaryText`
- 判据：返回 0 条 → 红；只报 `missing-meta` 但不指出缺的字段名 → 红（无法定位即无法修）

### TC-014 门 9：三向不一致即红（负）
- 覆盖：spec §6 门 9 `LOGIC_HAS_JUDGE`、spec §4.1 一致性规则表、真值层
- 前置：`boundaryText` 现 `textReason: 'formatting-only'`（D-8）
- 步骤：注入 `{ ...OPERATORS.boundaryText, carries: 'logic', judgedBy: [] }`；调扫描函数；再注入 `{ ...OPERATORS.boundaryText, carries: 'logic', judgedBy: ['permission:write'], textReason: 'noun-only' }`
- 预期：第一输入返回 1 条三向不一致（`carries==='logic'` 但 `judgedBy` 空）；第二输入也返回 1 条（`textReason` 应为 `'logic-carrier'` 却给 `'noun-only'`）
- 判据：任一输入返回 0 条 → 红（spec §6 门 9 是三向 ⇔，不是单向蕴含）；只校 `judgedBy` 不校 `textReason` → 第二个输入 0 条即红；与 L2 门的兼容性见 TC-036

#### 4.4 D 组：产物句侧门 6、11 与 F-3、F-4

### TC-015 judge 承载者缺 primitive：门 6 红并指出 op 与 span（负）
- 覆盖：spec §6 门 6 `PRIMITIVE_CLASSIFIED`、spec §8 F-3、产物层
- 前置：夹具根 `tmp/neg-unresolved`，含一份产物，其中某句唯一承载者是 `gt`（judge 类）且其登记项无 `primitive`
- 步骤：`node scripts/common/tools/sentence-audit.mjs --root tmp/neg-unresolved --check`
- 预期：退出码 1；该句 `primitiveUnresolved` 为 `[{ op: 'gt', span: [s, e], why: <非空> }]`；门 6 计数 1；stderr 同时含 `gt` 与 `[s,e]` 数字区间
- 判据：只报计数不报 op 与 span → 红（spec §8 F-3「指出 op 与 span」）；`primitiveResolved` 非空 → 红（spec §4.3 判定规则规定只由 `judge && group==='judge'` 推出）；把 compose carrier 也计入分子 → 红（spec §6 门 6，见 TC-034）

### TC-016 全 text 承载 + 逻辑归类：门 11 红（负）
- 覆盖：spec §6 门 11 `LOGIC_NOT_BY_TEXT`、spec §9 A-5、产物层
- 前置：夹具根 `tmp/neg-logicbytext`，某句唯一承载者为 text 算子且 `carries==='logic'`（用 `boundaryText` 加 `carries:'logic'`、`judgedBy:['permission:write']`、`textReason:'logic-carrier'` 构造，满足 spec §4.1 一致性规则表的合法形态）
- 步骤：`node scripts/common/tools/sentence-audit.mjs --root tmp/neg-logicbytext --check`
- 预期：退出码 1；末行 `unattributed=0 logic-by-text=1`
- 判据：末行两计数均为 0 → 红（门恒绿）；退出码 0 → 红；把该句标 `ok` 而 `carriers` 仍全 text → 红（spec §4.3 判定规则的 `verdict` 只有三值，`ok` 与「全 text + logic」互斥）

### TC-017 句子无任何承载者：记 unattributed 且计入同一分母（负）
- 覆盖：spec §8 F-4、spec §6 门 11、spec §9 A-5、产物层
- 前置：夹具根 `tmp/neg-unattributed`，某句的 `carriers` 为 `[]`（构造方式：归属表里删掉该句对应行，产物保留该句）
- 步骤：`node scripts/common/tools/sentence-audit.mjs --root tmp/neg-unattributed --check`
- 预期：退出码 1；该句 `verdict === 'unattributed'`；末行 `unattributed=1 logic-by-text=0`；门 11 计数 1
- 判据：该句被判 `ok`（借「全 text 不判红」豁免）→ 红（spec §4.3 判定规则明文不适用豁免）；末行 `unattributed=1` 但门 11 计数为 0 → 红（spec §6 门 11 已把 `unattributed` 计入分子）

#### 4.5 E 组：门 10 与语义映射（A-6、F-5、F-6）

### TC-018 beforeRef 的 sha 不等于该批 base：门 10 红（负）
- 覆盖：spec §6 门 10 `SEMANTIC_MAP_COMPLETE`、spec §9 A-6、spec §3.1 语义映射唯一入口、产物层
- 前置：`data/docgen/registry/semantic-map.json` 已存在（P-4），含至少 1 条 `rewrite` 行；入口命令见 D-21
- 步骤：复制该文件到 `tmp/neg-sha/semantic-map.json`，把某行 `beforeRef` 改成 `gen:0000000:output/agents/reviewer-qa.md:75`；`node scripts/common/tools/semantic-map.mjs --check --root tmp/neg-sha`
- 预期：退出码 1；末行匹配 `^rows (\d+)/(\d+)$` 且分子 < 分母（该行未被解析通过）；stderr 含 `beforeRef-sha-mismatch` 与 `reviewer-qa.md:75`
- 判据：退出码 0 → 红；末行不是 `rows <n>/<n>` 形态（例如输出按表名分行）→ 红（spec §3.1 已定末行口径）；报错但不含具体行号 → 红；`beforeRef` 解析失败（非三段式）时静默跳过 → 红（spec §6 门 10「缺失或解析失败即红」）

### TC-019 搬运未登记：旧句消失、新句出现即判映射不全（负）
- 覆盖：spec §8 F-5、spec §6 门 10、spec §3.1 语义映射唯一入口、产物层
- 前置：夹具根 `tmp/neg-move`，base 侧产物在 `output/agents/reviewer-qa.md:75` 有句 A，tip 侧该句消失而在 `output/agents/reviewer-ui.md` 出现同句 A
- 步骤：先不登记 `move` 跑 `node scripts/common/tools/semantic-map.mjs --check --root tmp/neg-move`；再补一条 `kind: 'move'`（`fromFile` / `toFile` / `before` / `after` 齐）重跑
- 预期：未登记 → 退出码 1，末行 `rows` 两数不等，stderr 含 `move-missing` 与两个文件名；登记后 → 退出码 0，末行 `rows <n>/<n>` 两数相等，且该行在 `move` 计数里按 **2 句** 计（收发各 1）
- 判据：未登记仍 exit 0 → 红；登记后按 1 句计 → 红（spec §5.1 末句「`move` 按收发两句计」）；登记后把 `delete` / `rewrite` 也算进来凑数 → 红（三类须分列）

### TC-020 base 重建失败：该批判「未完成」，不得按空集通过（负）
- 覆盖：spec §8 F-6、spec §6 门 10、门层
- 前置：按 spec §5.1 三步建 worktree 后，把 `node_modules` junction 指向不存在的目录（`tmp/neg-junction-target`）
- 步骤：在该 worktree 内跑 `node src/docgen/builders/cli.ts generate --kind agent --force`；再跑对应批次的重建对账
- 预期：generate 退出码非 0；该批状态输出 `incomplete`（或 `未完成`）且退出码 1；**不得**出现 `delete` 行 = 0 且判通过
- 判据：重建失败后仍 exit 0 → 红（等价于「按空集处理」，spec §5.1 第 4 步明文禁止）；把失败折成 0 句差异写进 `semantic-map` → 红

#### 4.6 F 组：终审与规模（A-8、F-7、F-8、F-9）

### TC-021 申报人与签字人同值：R2 自签红，且不得判交付（负）
- 覆盖：spec §8 F-7、spec §9 A-8、门层
- 前置：`docs/devworkflows/<任务>/gate-record.md` 已有签字表（表头六列，首格 `段`、第 4 格 `申报人`，见 D-13 的解析前提）
- 步骤：在 `tmp/neg-selfsign/gate-record.md` 里把某行 `申报人` 与 `签字人` 都写成 `主 agent`；`node scripts/dev-workflow/checks/check-gate-record.mjs --root tmp/neg-selfsign`
- 预期：退出码 1；首行 `tasks 1 rows <n> bad 1`；stderr 含 `（R2 自签）`
- 判据：退出码 0 → 红；首行 `bad 0` → 红；同一输入下任何输出出现 `可交付` / `已终审` → 红（spec §8 F-7：仍无人签判「未终审」）

### TC-022 jobSplit 只给散文：门 2 红，不接受散文豁免（负）
- 覆盖：spec §8 F-8、spec §6 门 2、真值层
- 前置：`notForbiddenCommand` 六参数（D-7）
- 步骤：注入 `{ ...OPERATORS.notForbiddenCommand, jobSplit: { reason: '解析、判冲突、给默认值三段' } }`（无 `subOps`）；调扫描函数
- 预期：返回 1 条 `primitive-multi-job:notForbiddenCommand`；不产生任何「已豁免」记录
- 判据：返回 0 条 → 红（散文被当豁免）；若 `subOps` 给 `['ghost']`（不在 `OPERATORS`）却返回 0 条 → 红（spec §4.1 一致性规则表要求子算子 id 必须存在且自身参数 ≤ 3）

### TC-023 logic-by-text 超 200：按段拆子批，不得降判据（负）
- 覆盖：spec §8 F-9、spec §6 门 11、产物层
- 前置：夹具根 `tmp/neg-201`，构造 201 句「全 text 承载 + `carries==='logic'`」
- 步骤：`node scripts/common/tools/sentence-audit.mjs --root tmp/neg-201 --check`；再 `Select-String -Path tmp/neg-201/registry/sentence-audit.json -Pattern 'waiver\|exempt'`
- 预期：退出码 1；末行 `unattributed=0 logic-by-text=201`；第二条命令 **0 命中**（无句子级豁免字段）
- 判据：末行数字 < 201（按阈值截断）→ 红；`waiver` 或 `exempt` 命中 ≥ 1 → 红（spec §8 F-9「不降判据」）；出现「已按阈值放行」类文本 → 红

#### 4.7 G 组：验收总口径（A-1～A-8 的收口）

### TC-024 十二条门夹具齐备且测试名含门名（正）
- 覆盖：spec §9 A-4、spec §6.1、门层
- 前置：P-8；12 个门名常量取自 spec §6 表第 2 列
- 步骤：`node --test src/docgen/models/shared/test/primitive-gates.test.ts scripts/common/tools/sentence-audit.test.mjs`；再 `Select-String -Path src/docgen/models/shared/test/*.test.ts,scripts/common/tools/*.test.mjs -Pattern 'PRIMITIVE_ENTRY：\|PRIMITIVE_ONE_JOB：\|PRIMITIVE_SHAPE：\|PRIMITIVE_COMPOSABLE：\|PRIMITIVE_SAYABLE：\|PRIMITIVE_CLASSIFIED：\|TEXT_NO_LITERAL：\|TEXT_CARRIES_REQUIRED：\|LOGIC_HAS_JUDGE：\|SEMANTIC_MAP_COMPLETE：\|LOGIC_NOT_BY_TEXT：\|GROUP_VALID：'`
- 预期：`node --test` 末行 `# fail 0`；第二条命令对 12 个门名各命中 ≥ 1（合计 ≥ 12 行）
- 判据：任一门名 0 命中 → 红（该门无反向夹具）；测试名不含门名 → 红（spec §6.1）；`# fail` 非 0 → 红

### TC-025 产物侧归零：末行两计数均为 0（正）
- 覆盖：spec §9 A-5、门 6 / 门 11 收口、产物层
- 前置：TC-002 已过；`output/` 为最新生成物
- 步骤：`node scripts/common/tools/sentence-audit.mjs --check`
- 预期：退出码 0；末行 `unattributed=0 logic-by-text=0`
- 判据：末行缺任一计数键 → 红；任一非 0 → 红；退出码 0 但首行两对数不等 → 红（自证未过时归零不算数）

### TC-026 映射完整：三类行齐备、beforeRef 可解析、末行 rows 相等（正）
- 覆盖：spec §9 A-6、spec §6 门 10、spec §3.1 语义映射唯一入口、产物层
- 前置：`data/docgen/registry/semantic-map.json` 已入库（P-4）；入口命令与末行形态取自 D-21
- 步骤：`node scripts/common/tools/semantic-map.mjs --check`
- 预期：退出码 0；末行匹配 `^rows (\d+)/(\d+)$` 且两数相等；输出含 `rewrite` / `delete` / `move` 三类计数各一行；未解析 `beforeRef` 计数为 0
- 判据：三类任一缺失 → 红；`beforeRef` 未解析数非 0 → 红；末行形态不是 `rows <n>/<n>` → 红（spec §3.1 末句）；改用 `system-selfcheck.mjs --table semantic-map` 才能过 → 红（spec §3.1「不设第二个入口」）；两套入口同时存在（P-10）→ 红

### TC-027 全量门与类型检查（正）
- 覆盖：spec §9 A-7、门层
- 前置：工作区干净（P-1）
- 步骤：`npm run check`；`npm run typecheck`
- 预期：`npm run check` 末行 `check 全部通过`（D-16），退出码 0；`npm run typecheck` stdout 为空，退出码 0
- 判据：末行非 `check 全部通过` → 红；typecheck 有任何输出 → 红；两条任一退出码非 0 → 红

### TC-028 终审：bad 0 且无 R2 自签；留空判未终审（正）
- 覆盖：spec §9 A-8、spec §1.2 T-6、门层
- 前置：签字表六列表头在位（D-13 的解析前提）
- 步骤：`node scripts/dev-workflow/checks/check-gate-record.mjs`（正式账）；再对 `tmp/neg-blank`（签字人留空）跑同命令
- 预期：正式账 → 退出码 0，首行 `tasks <n> rows <n> bad 0`，stderr 无 `R2 自签`；留空夹具 → 退出码 1，首行 `bad 1`，stderr 含 `签字人为空`
- 判据：正式账 `bad > 0` → 红；留空夹具 exit 0 → 红（该判「未终审」）。口径说明：该工具通过时只输出 `tasks` / `rows` / `bad`（D-13），不输出「两署名不等」字样，故本用例以 `bad 0` + 无自签替代 spec §9 A-8 的表述；spec §6.2 的其余四项必备项由 TC-039 覆盖

### TC-029 一句多承载：carriers 为数组且 span 可回切（正）
- 覆盖：spec §4.3 判定规则、spec §1.2 T-2、产物层
- 前置：夹具根 `tmp/pos-multicarrier`，构造一句由两个算子文本拼接而成（句框算子 + 名词算子，两段 span 相邻）
- 步骤：`node scripts/common/tools/sentence-audit.mjs --root tmp/pos-multicarrier`；读该句 `carriers`
- 预期：`carriers.length === 2`；每项含非空 `op` 名；`span` 为 `[start, end)` 且 `end > start`；两段 `span` 回切拼接后等于 `sentence`
- 判据：`carriers` 是单值（字符串）而非数组 → 红（spec §1.2 T-2 要求多承载）；`span` 越界或回切文本不等于 `sentence` → 红；`carriers.length` 恒为 1（整段整句归属）→ 红，即归属未下沉

### TC-030 归属下沉回归：五个计数与 consumed 不误红、不假绿（正）
- 覆盖：spec §5.2、spec §9 A-7、门层
- 前置：先跑一次留快照（改 `walk.parts` 之前）：`node scripts/common/checks/check-expressiveness.mjs`、`node scripts/common/tools/coverage-matrix.mjs`、`npm run attribution:write` 的末行
- 步骤：把 `walk` 的 `parts` 从 `string[]` 改为 `[{ text, origin }]`（`src/docgen/models/shared/walk.ts:150`、`:152`、`:158`；注意 `:143` 已产出 `origin`，改造面只在聚合处）后重跑上述三条命令，逐项比对
- 预期：`check-expressiveness` 的 **五个计数** `UNMAPPED_STRUCTURE` / `OPERATOR_UNJUDGED` / `UNATTRIBUTED_SENTENCE` / `STALE_ATTRIBUTION` / `ATTRIBUTION_MISSING` 与改前**逐键相等**；`coverage-matrix ok（18 席 / 1 条 rule；… unconsumed 0）`；`attribution ok（19 份产物 / <N> 句…）` 的 N 与改前相等
- 判据：五个计数任一键缺失 → 红（D-11 的 `ok` 行必须五键齐）；任一键因下沉而增大 → 红（误红）；五键全 0 但 `<N>` 变 0 或大幅变小 → 红（假绿，spec §5.2 明令「不得误红或假绿」）；`consumed` 增大 → 红；`parts` 已改但 `attribution.mjs` 未同步 → 红

#### 4.8 H 组：四表失能、门 3 空类、门 4 分母、门 6 剔 compose、门 11 合分子、门 5 正例、textReason 兼容、豁免单一源

### TC-031 四表中任一张扫 0 项即失能，不许只给 type-coverage 实现（负）
- 覆盖：spec §3.1 末句、spec §9 A-3、spec §8 F-1、门层
- 前置：夹具根 `tmp/neg-selfcheck-empty`（`OPERATORS` 用空对象、产物目录为空），P-2
- 步骤：分别跑 `node scripts/common/tools/system-selfcheck.mjs --table shape --root tmp/neg-selfcheck-empty`、`--table orthogonal …`、`--table sayable …`
- 预期：三次均退出码 1；stderr 各含 `判据失能` 与自己的表名；stdout 不出现 `<表名> ok`
- 判据：任一表 exit 0 → 红；输出 0 行但仍报绿 → 红；失能判定只对 `type-coverage` 实现、另三表缺 → 红（spec §3.1 末句的主语是「任一表」）；`orthogonal` 在只有 1 个同类算子时判 0 项 → 也按失能红（无两两可比的项，不是「0 重复 = 合格」）

### TC-032 门 3 空类：按判据失能报红，登记豁免后转绿（负 → 正）
- 覆盖：spec §6 门 3、spec §1.1 背景、真值层
- 前置：区间 / 时序 / 通用范围三类现为空（spec §1.1 原文子串「三类为空」）；豁免表当前为空（`data/docgen/registry/waivers.json:2` 原文 `"waivers": []`）
- 步骤：先用无 `range` 类算子的 `OPERATORS` 跑门 3，取「空类」结论；再在 `tmp/neg-shape-waiver/waivers.json` 加一条 `{ "id": "shape-empty-range", "rule": "PRIMITIVE_SHAPE", "file": "src/docgen/models/shared/operators.ts", "reason": "该类尚无算子", "owner": "<owner>", "expiresAt": "2027-06-30" }`，重跑
- 预期：未豁免 → 门 3 计数 ≥ 1、exit 非 0，evidence 含 `range`（不是静默跳过）；豁免后 → 空类项 0、exit 0，其余类仍按 `primitive-shape-drift` 判
- 判据：空类 0 报（静默跳过）→ 红（spec §6 门 3 明文「空类按判据失能报红」）；豁免缺 `owner` / `expiresAt` 任一项 → 仍红（六字段）；豁免 `expiresAt` 早于 2026-12-02 → 仍红（spec §6 门 1「过期即红」）；豁免后把整条门 3 关掉（不再比同类形状）→ 红（豁免粒度是「该类」，不是「本门」）

### TC-033 门 4 分母必须 L1 × 4，且 L1 为 0 时按判据失能（负）
- 覆盖：spec §6 门 4 分母、spec §8 F-1、真值层
- 前置：D-18 的四值；门 5 同一扫描器给出的 L1 计数可作交叉比对
- 步骤：读门 4 输出行的分母与分子，与门 5 的 L1 分母比对；再用空 `OPERATORS` 跑一次
- 预期：正常账：分母 = L1 算子数 × 4，分子 = 0，exit 0；空账：分母 0 且 exit 1（判据失能），不得输出 `PRIMITIVE_COMPOSABLE ok`
- 判据：分母 ≠ L1 × 4 → 红；分母恒等于 4（只测一个算子）→ 红；分母写死常量而不随 L1 变化 → 红（新增 L1 后分母不变即暴露）；空账 exit 0 → 红

### TC-034 门 6 分母剔 compose：compose 唯一 carrier 的句不判红也不入分母（正/负成对）
- 覆盖：spec §6 门 6 分母、spec §4.1 一致性规则表（compose 行）、产物层
- 前置：构造两句：句甲唯一 carrier 为 `allOf`（compose，`primitive` 必须为空）；句乙含 `allOf` + `gt` 两个 carrier 且 `gt` 无 `primitive`
- 步骤：`node scripts/common/tools/sentence-audit.mjs --root tmp/compose-carrier --check`；读两句的 `primitiveResolved` / `primitiveUnresolved` 与门 6 分母
- 预期：句甲 `primitiveUnresolved === []`、`primitiveResolved === null`、不计入门 6 分母；句乙 `primitiveUnresolved` 含 `gt` 一项、计入门 6 分母；门 6 计数 1、exit 1
- 判据：句甲进分子（compose 无 primitive 被判红）→ 红（永红项）；句甲计入分母 → 红（spec §6 门 6 明文「compose 不参与，其 primitive 恒为空」）；句乙因含 compose 被整句剔出分母 → 红（该句的 judge carrier 仍须判）；句乙只报 `allOf` 不报 `gt` → 红（报错了承载者）

### TC-035 门 11 混合分子：unattributed 与 logic-by-text 计入同一分母（负）
- 覆盖：spec §6 门 11、spec §9 A-5、产物层
- 前置：夹具根 `tmp/neg-mixed`，同时含 1 句 `carriers: []` 与 1 句全 text + `carries==='logic'`
- 步骤：`node scripts/common/tools/sentence-audit.mjs --root tmp/neg-mixed --check`
- 预期：退出码 1；末行 `unattributed=1 logic-by-text=1`；门 11 计数 2；分母仍为产物句总数（不因两类拆成两个分母）
- 判据：门 11 计数 1（只算一类）→ 红；两类各报一行独立结论、互不加和 → 红（spec §6 门 11 明文「两类各计入同一分母」）；末行缺任一计数键 → 红；把 `ok` 句也计入分子凑数 → 红（分母与分子口径须可复算）

### TC-036 `textReason='logic-carrier'` 同时满足门 9 与 L2，不再双红（正）
- 覆盖：spec §2.2 唯一例外、spec §4.1 `textReason` 与枚举四值行、spec §6 门 9、L2 门（D-4）、真值层 + 门层
- 前置：`TextReason` 需扩为四值（spec §4.1 已列；实现仍三值，D-5、P-9 待补）；`check-expressiveness.mjs` 的 L2 判据是「`textReason` 非空」而非「等于某值」（D-4）
- 步骤：注入 `{ id: 'probeLogicText', kind: 'text', group: 'render', carries: 'logic', carriesWhat: '写权限', judgedBy: ['permission:write'], textReason: 'logic-carrier', render: () => '…' }`；跑门 8 / 门 9 与 `node scripts/common/checks/check-expressiveness.mjs`
- 预期：门 9 违规 0；L2 输出行 `OPERATOR_UNJUDGED=0`；`npx tsc --noEmit` 无输出（枚举已扩）
- 判据：注入后 L2 仍输出 `OPERATOR_UNJUDGED:probeLogicText` → 红（枚举未扩，第 1 轮 P0-1 的互斥复现）；`textReason` 用枚举外字符串 → typecheck 报错即合规、静默通过即红；把 `'formatting-only'` 一律迁成 `'logic-carrier'` 而不看 `carries` → 红（spec §4.1 枚举四值行的迁移要求会被击穿，名词侧口径见 TC-013）

### TC-037 门 5 正例：有 sayBy 无 render 即绿，与 TC-010 成对（正）
- 覆盖：spec §6 门 5、spec §4.1 `sayBy`、真值层
- 前置：`sayBy` 已进 `OperatorMeta`（spec §4.1 原文 `sayBy?: string`），实现侧待补（P-9）
- 步骤：注入 `{ id: 'probeJudge2', kind: 'judge', group: 'judge', primitive: 'compare', entry: 'of', sayBy: 'gt' }`（无 `render`）调扫描函数；再把 `sayBy` 改成空串 `''` 重跑
- 预期：第一次 → 门 5 返回 0 条「无陈述路径」；第二次 → 返回 1 条（空串不算路径）
- 判据：第一次返回 1 条 → 红（判据没读 `sayBy`，与 TC-010 合起来才证明双向）；第二次返回 0 条 → 红（空串被当合法路径，与 `render` 空串口径不一致）；分母不含临时注入算子 → 红

### TC-038 豁免单一源：门 1 / 3 / 7 都读 waivers.json 六字段，缺字段或过期即红（负）
- 覆盖：spec §6 门 1、spec §6 门 3、spec §11 门 7 风险行、D-14、门层
- 前置：`data/docgen/registry/waivers.json` 现为 `"waivers": []`（D-14）；全仓不应存在第二个豁免文件（第 1 轮 P1-3 已按单一源修复）
- 步骤：`node scripts/common/checks/check-waivers.mjs`（正式账）；再在 `tmp/neg-waivers/` 下放三条夹具：缺 `owner`、缺 `expiresAt`、`expiresAt: '2026-01-01'`（早于今天 2026-12-02），逐条跑 `check-waivers.mjs --root tmp/neg-waivers`
- 预期：正式账 exit 0；三条夹具各 exit 1：缺字段两条的 stderr 含缺失字段名 `owner` / `expiresAt`，过期一条的 stderr 含 `WAIVER_EXPIRED`（D-14 的 `:40`）与 id
- 判据：缺字段不报 → 红；过期不报 → 红；门 1 / 门 3 / 门 7 任一读别的文件路径 → 红（spec §6 门 1 与门 3 均指名 `data/docgen/registry/waivers.json`）；只写三字段（`id` + `reason` + `scope`）而能通过 → 红（第 1 轮 P1-3 的第二来源会复活）

### TC-039 gate-record 台账四项必备项缺项即红：批次号 / 子批链 / 映射行数 / 拒签记录（负）
- 覆盖：spec §6.2 gate-record 必备项（本用例覆盖其中四项——①批次号 ②`base..tip` 子批链 ③映射行数 ④拒签记录）、spec §8 F-7、门层
- 前置：`docs/devworkflows/<任务>/gate-record.md` 已有六列表头（首格 `段`、第 4 格 `申报人`，D-13 的解析前提）；`data/docgen/registry/semantic-map.json` 有 1 批 `batches[].id = X4-boundary`；该批被改句数由 `(file, sentence)` 多重集差实算 = 3（spec §5.1 末句）
- 步骤：在 `tmp/neg-gate-record/` 造四个夹具，逐条跑 `node scripts/dev-workflow/checks/check-gate-record.mjs --root tmp/neg-gate-record`：①台账批次号写 `X4-other`（与 `batches[].id` 不等）；②子批写 `子批[0] = A..B`、`子批[1] = B'..C` 且 `B' ≠ B`；③映射行数写 2，而实算 3；④有拒签行但未写第二审计、且结论写「可交付」
- 预期：四条各退出码 1，首行 `tasks 1 rows <n> bad 1`。stderr 分别含：①`批次号` 与 `X4-other`、`X4-boundary` 两个值；②断链处的两个 sha 与 `base..tip`；③声明值 `2` 与实际值 `3`；④拒签行行号与 `未终审`，且该行任何位置不出现 `可交付`
- 判据：任一夹具 exit 0 → 红（该项无判据）；只报「必备项缺失」而不给期望值与实际值 → 红（无法定位到台账行）；②按「子批内部 `base` 早于 `tip`」判而不按「前批 `tip` = 后批 `base`」判 → 红（spec §6.2 是链式等式 `子批[i].base === 子批[i-1].tip`）；③拿台账自报行数当分母 → 红（分母须由 spec §5.1 的多重集差给出，自报数自证不成立）；④拒签行存在却判「可交付」→ 红（spec §8 F-7：无人签判「未终审」）；把四项合成一个 `bad` 计数而不分列 → 红（无法证明四项各自可红）；四条夹具共用一份台账而不隔离 → 红（无法归因到具体项）

## 5 第 1 轮 6 条建议的复核结论

> 判定只有两档：已修 / 未修。证据列为名称锚（spec）或 `path:line` + 原文子串（实现文件）；每条至少两个不同文件（满足「依据锚 ≥ 2 项、来自 ≥ 2 个文件」）。

| # | 第 1 轮编号 | 复核判定 | 证据（名称锚 / file:line + 原文子串，≥ 2 文件） | 说明 |
|---|---|---|---|---|
| 1 | P0-1 `textReason` 与 L2 门互斥 | 已修 | spec §2.2 唯一例外（原文子串「新增枚举值 `'logic-carrier'`，属判据扩展，不替换原定义」）；spec §4.1 `textReason`；spec §4.1 一致性规则表（原文子串「`judgedBy` 非空、`textReason==='logic-carrier'`」）；`src/docgen/models/shared/operators.ts:21`（原文三值 `'no-input'` / `'no-truth-source'` / `'formatting-only'`，实现侧待扩） | 采纳第 1 轮方案 (a)：新增枚举值 + §2.2 声明唯一例外；L2 门判据「非空」因此不再互斥。用例 TC-036 |
| 2 | P0-2 门 11 不覆盖 `unattributed` | 已修 | spec §6 门 11（原文子串「`unattributed + logic-by-text = 0`（无句子级豁免；两类各计入同一分母）」）；spec §4.3 判定规则（原文子串「记 `unattributed`（P0）」）；`scripts/common/checks/check-expressiveness.mjs:99`（原文子串 `UNATTRIBUTED_SENTENCE`） | 采纳方案①（合分子、同一分母）。用例 TC-016、TC-017、TC-035；spec §8 F-4 同步为「由门 11 / A-5 判红」 |
| 3 | P1-3 豁免通道双源 | 已修 | spec §6 门 1（原文子串「必须登记在 `data/docgen/registry/waivers.json`（沿用六字段 `id / rule / file / reason / owner / expiresAt`，过期即红）」）；spec §6 门 3（全文路径）；spec §11 门 7 风险行（原文子串「误报统一登记 `waivers.json`（六字段，过期即红）」）；`scripts/common/checks/check-waivers.mjs:10`（原文子串 `WAIVERS_PATH = 'data/docgen/registry/waivers.json'`） | 第二来源 `operator-waivers.json` 已在 spec 中消失。用例 TC-038 |
| 4 | P1-4 门 5 引用未声明字段 `sayBy` | 已修 | spec §4.1 `sayBy`（原文子串「`sayBy?: string`」）；spec §6 门 5（原文子串「无陈述路径（`render` 与 `sayBy` 都为空）的 L1 = 0」）；`src/docgen/models/shared/operators.ts:66`（原文子串 `render: (a: OpArg, ctx?: unknown) => string`，`OpSpec` 至今无 `sayBy`，实现侧待补） | 字段已进 `OperatorMeta` 并带中文注释。用例 TC-010（负）、TC-037（正） |
| 5 | P1-5 四张自检表只实例化一张 | 已修 | spec §3.1（原文子串「表名（`--table`）」与四行表体）；spec §9 A-3（原文子串「四行都得在」）；`scripts/common/tools/coverage-matrix.mjs:134`（既有单行计数范式，原文子串「coverage-matrix ok（」） | 四表名 / 字段 / 判据 / 分母齐备，A-3 改为逐表一条命令；`semantic-map` 明确不属四表且入口唯一。用例 TC-003、TC-031、TC-026 |
| 6 | P1-6 门 3 / 4 / 6 分母含永不红项 | 已修 | spec §6 门 3（原文子串「**空类按判据失能报红**，除非该类已在 `data/docgen/registry/waivers.json` 登记」）；spec §6 门 4（原文子串「`not` 的 `args.of` 是单个算子节点」与 `L1 算子数 × 4`）；spec §6 门 6（原文子串「compose 不参与，其 primitive 恒为空」）；`src/docgen/models/shared/operators.ts:49`（原文 `ComposeKind = 'all'` / `'any'` / `'one'` / `'not'`，四值可逐一验证） | 三处均按建议改：门 3 空类转红 + 可豁免、门 4 分母 ×4 且写明 `not` 形态、门 6 剔 compose。用例 TC-032、TC-009、TC-033、TC-034 |

**问题项**：全过、无问题（R-5 已由 TC-039 覆盖关闭）。

## 6 残留观察（不阻塞，交主 agent 判是否入 spec）

> 上一轮 R-1（`'formatting-only'` 迁移映射缺失）已由 spec §4.1 枚举四值行闭环；R-2（门 3 只写裸名 `waivers.json`）已由 spec §6 门 3 改为全路径闭环；R-3（`not` 组合 args 形态未写）已由 spec §6 门 4 写明「`args.of` 是单个算子节点」闭环；R-4（`semantic-map` 表未进四表清单）已由 spec §3.1 末句「不属自检四表 / 唯一入口」闭环。四条均删除，不再列。

| # | 观察 | 证据与影响 |
|---|---|---|
| — | 无新残留（R-5 已由 TC-039 覆盖，本轮关闭） | R-5 原指 spec §6.2 五项必备项中 4 项无用例；现由 TC-039 一次覆盖四项（批次号 / `base..tip` 链 / 映射行数 / 拒签记录），另两项由 TC-021、TC-028 覆盖。证据：spec §6.2（原文子串「子批[i].base === 子批[i-1].tip」）、`scripts/dev-workflow/checks/check-gate-record.mjs:322`（原文子串 `tasks ${d.tasks} rows ${d.rows} bad ${bad}`） |

## 7 本席清单自查（逐条）

> 本表对交付物自身逐条核；spec 侧用名称锚，「原文摘句」取自被核对象原文；实现文件侧保留 `file:line`。表格单元格内的竖线已转义为 `\|`；「判定」取值 hit / miss / na。

| # | 条目 | 原文摘句（名称锚 / 证据 file:line） | 判定 | 说明 |
|---|---|---|---|---|
| 1 | 输入空间核对 | 「归属粒度 = 段」`scripts/common/tools/attribution.mjs:3`；「`parts: string[]`」`src/docgen/models/shared/walk.ts:150`；spec §3 输入与输出表 | hit | 输入空间 = `OPERATORS` 65 条（D-1，`src/docgen/models/shared/operators.ts:752`）+ 19 份产物（D-2）+ 归属表；TC-001 / TC-002 各给自证用例 |
| 2 | 状态与转移核对 | 「未开工 \| — \| X0 产出两份扫描 + 四张自检」spec §7 状态表；「未完成 \| 任一批做不完 / 重建失败 / 无人签」spec §7 状态表 | hit | 8 个状态各有出口：度量就绪→TC-003（含 TC-031 四表失能）、门就绪→TC-024、形状就绪→TC-027、类型就绪→TC-032、重写就绪→TC-025、「未完成」→TC-020 / TC-023 / TC-021 |
| 3 | 失败面核对 | 「扫描枚举到 0 条 \| exit 1，报「判据失能」，不得报绿」spec §8 F-1；「base 重建失败 \| 该批判「未完成」」spec §8 F-6 | hit | F-1～F-9 各一条负例：TC-004、005、015、017、019、020、021、022、023（F-1 另有 TC-031 覆盖四表口径） |
| 4 | 判据来源核对 | 「`gate-record` 新增必填项与拒签路径」spec §2.1 范围；「`beforeRef` 的 sha = 该批 base = gate-record 同名子批」spec §6 门 10 | hit | 判据来源三类各有用例：脚本输出（D-11 / D-12 / D-13）、产物文件（D-2 / D-9）、登记表（D-14，TC-038 专测六字段与单一源）；spec §6.2 由 TC-039 覆盖（四项必备项一次收口） |
| 5 | 确定性核对 | 「`output/` 被 `.gitignore` 忽略，`git show` 取不到产物。base 侧一律**按提交重建**」spec §5.1 | hit | 所有产物侧用例断言 json 字段与退出码，不断言时间戳；负例夹具落 `tmp/`（P-2，`.gitignore:29`）；TC-030 用改前 / 改后逐键比对 |
| 6 | 回归资产核对 | 「回归：`check-expressiveness` 的五个计数（`UNMAPPED_STRUCTURE` / `OPERATOR_UNJUDGED` / `UNATTRIBUTED_SENTENCE` / `STALE_ATTRIBUTION` / `ATTRIBUTION_MISSING`）与 `coverage-matrix` 的 `consumed` 不得因下沉而误红或假绿」spec §5.2 | hit | 口径统一为**五个计数**：覆盖账 §5.2 行、TC-030 预期与判据、本行三处一致；基线格式取 D-11（`scripts/common/checks/check-expressiveness.mjs:130-131`）/ D-12（`scripts/common/tools/coverage-matrix.mjs:134`） |
| 7 | 判别力核对 | 「每条门必须有一个**反向夹具**（能人为触发红灯的最小输入）」spec §6.1 | hit | 门 1～12 的负例均给「最小输入 + 期望计数」；TC-008 / TC-009 各带「同形不该红」对照；TC-010 与 TC-037、TC-031 与 TC-003 成对，避免只证单向 |
| 8 | 盲点雷达核对 | 「`primitiveResolved` 只由 `kind==='judge' && group==='judge'` 的 carrier 推出；全 text → `null`（不判红）」spec §4.3 判定规则 | hit | 盲点补到六处：门 3 空类恒绿（TC-032）、门 4 分母 ×4（TC-033）、门 6 剔 compose（TC-034）、门 11 合分子（TC-035）、门 5 空串 `sayBy`（TC-037）、两套 semantic-map 入口（TC-026 + P-10） |
| 9 | 覆盖账核对 | 「A-1 \| 算子扫描自证 \| `node scripts/common/tools/operator-audit.mjs` 首行」spec §9 A-1；「F-9 \| 规模超预期（`logic-by-text` > 200）」spec §8 F-9 | hit | §3 覆盖账逐条映射：A-1～A-8 共 8 条、F-1～F-9 共 9 条、门 1～12 共 12 条、§6.2 一行（TC-021 / TC-028 / TC-039），均非空；用例编号 001～039 连续不跳号 |
| 10 | 出题分支覆盖核对 | 「\| 字段 \| 规则 \|」spec §4.3 判定规则；「\| 条件 \| 要求 \|」spec §4.1 一致性规则表 | hit | 分支覆盖非空：verdict 三值各有用例（`ok` 侧 TC-025、`logic-by-text` TC-016、`unattributed` TC-017）；§4.1 规则逐条有用例（TC-006、007、008/032、013、014/036、038）；四表四行各有用例（TC-003、TC-031）；semantic-map 入口正负各一（TC-026 / TC-018） |

**附录问题项**：全过、无问题。
