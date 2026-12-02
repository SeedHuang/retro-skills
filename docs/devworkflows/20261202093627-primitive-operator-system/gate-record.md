# gate-record：基础算子体系（Task 0～7）

> 实例路径：`docs/devworkflows/20261202093627-primitive-operator-system/gate-record.md`
> plan = `docs/superpowers/plans/2026-12-02-primitive-operator-system.md`（Task 0～Task 7）
> spec = `docs/superpowers/specs/2026-12-02-primitive-operator-system-design.md`
> 状态：Task 0～7 + 形状收敛 + X4 七批完成，**12 门 12 绿**；V-8 语义终审经第二审计**通过**（§18）；出口签字表 17 行已签署（① 用户签，②/③ 独立审计席签，见 §19）。

## 0 体系必填项（spec §6.2；只对新增任务目录生效）

| 项 | 值 |
|---|---|
| 批次号 | T0-boundary |
| 子批 | 80217e4e..fd8ca1f5 |
| 映射行数 | 18 |
| 申报人 | 主 agent |
| 语义签字人 | 审计 |
| 拒签记录 | 有 2 条（`reviewer-audit` / `senior-sdet`，§17.2）；§18 第二审计后通过，未终审已解除 |

## 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | Task 0～7 plan 开工基线：工作树干净、`npm run check` 末行 `check 全部通过` | `git status --short` 空输出；`npm run check` | 主 agent | 用户 | 过 |
| ② | Task 0：`boundaryText` 回滚；产物差异仅 9 席「边界」段；基线已重签 | `npm run agents:baseline:update` 首行 `update-baseline: 写入 18 席`；`tmp/hashes/task0r-before.txt` vs `task0r-after.txt` changed=9 | 主 agent | 审计 | 过 |
| ③@Task0 | Task 0：全量门 + 五计数复位 | `npm run check` 末行 `check 全部通过`；`node scripts/common/checks/check-expressiveness.mjs` 五计数全 0 | 主 agent | 审计 | 过 |
| ③@Task1 | Task 1：算子元数据 64/64 + 扫描器自证；产物零变化 | `node scripts/common/tools/operator-audit.mjs` 首行 `operators 64/64`；`tmp/hashes/task1-after.txt` vs `task0r-after.txt` changed=0 | 主 agent | 审计 | 过 |
| ③@Task2 | Task 2：归属下沉到算子级；五计数与 consumed 不误红 | `node scripts/common/tools/sentence-audit.mjs` 首行 `sentences 1320/1320 files 19/19`；`check-expressiveness` 五计数全 0；`coverage-matrix` 仍 `legacy 段 81 格 / unconsumed 0` | 主 agent | 审计 | 过 |
| ③@Task3 | Task 3：四张自检表可出数且 0 项即失能 | `node scripts/common/tools/system-selfcheck.mjs --table shape` 行 `shape 有算子的类 6 / 同类差异 6 / 空类未豁免 2`；另三表行见本文件 §4 | 主 agent | 审计 | 过 |
| ③@Task4 | Task 4：十二门可红；9 绿 3 红（红门见 §5.3，用户已裁定如实记账） | `node scripts/common/checks/check-operator-system.mjs`（`795d912f` 工作树重跑）末行 `gates 9/12`，红门 3/10/11 见 §5.3；`node --test …check-operator-system.test.mjs` 末行 `fail 0` | 主 agent | 审计 | 过 |
| ③@Task5 | Task 5：base 重建 + 三类行判据；门 10 转绿（真实 18 行 delete） | `node scripts/common/tools/semantic-map.mjs --check` 末行 `rows 18/18`；`node scripts/common/checks/check-operator-system.mjs` 末行 `gates 10/12` | 主 agent | 审计 | 过 |
| ③@Task6 | Task 6：新增任务目录五项必备项校验 + 拒签路径 | `node scripts/dev-workflow/checks/check-gate-record.mjs` 首行 `tasks 14 rows 78 bad 0`；`node --test scripts/dev-workflow/checks/check-gate-record-system.test.mjs` 末行 `# fail 0` | 主 agent | 审计 | 过 |
| ③@Task7 | Task 7：收口接入 check-all（绿项接入、红门暂不接入） | `npm run check` 末行 `check 全部通过`；`npm run typecheck` 无输出；`npm run index:check` 首行 `index ok（3 个家族 / 85 条）` | 主 agent | 审计 | 过 |
| ③@形状收敛 | 门 3 转绿：同类原语参数名统一，产物零变化 | `node scripts/common/checks/check-operator-system.mjs` 末行 `gates 11/12`；`node scripts/common/tools/system-selfcheck.mjs --table shape` 行 `shape 有算子的类 6 / 同类差异 0 / 空类未豁免 0` | 主 agent | 审计 | 过 |
| ③@门11-排版归属 | 门 11 第一批：排版文本按名词计，缺口 957 → 536（产物零变化） | `node scripts/common/tools/sentence-audit.mjs --check` 末行 `unattributed=453 logic-by-text=83`；`node scripts/common/checks/check-operator-system.mjs` 末行 `gates 11/12`；`git show --stat ea6cadcf` 仅 3 个脚本 + 台账（无 `src/docgen/` / `data/`）→ 产物按定义不变 | 主 agent | 审计 | 过 |
| ③@X4-权限段 | X4 批 1：`permissions` 段改由 3 条 scope 判定算子出句；删「职责」重复句；缺口 536 → 452 | `node scripts/common/tools/sentence-audit.mjs --check` 末行 `unattributed=369 logic-by-text=83`；`node scripts/common/checks/check-operator-system.mjs` 末行 `gates 11/12` | 主 agent | 审计 | 过 |
| ③@X4-禁止段 | X4 批 2：`ban` 段改由 `banStatement` 判定算子出句；缺口 452 → 344（产物零变化） | `node scripts/common/tools/sentence-audit.mjs --check` 末行 `unattributed=261 logic-by-text=83`；`node scripts/common/checks/check-operator-system.mjs` 末行 `gates 11/12` | 主 agent | 审计 | 过 |
| ③@X4-一定会段 | X4 批 3：`must` 段改由 3 条算子出句（时机/规则/落点）；缺口 344 → 191（产物零变化） | `node scripts/common/tools/sentence-audit.mjs --check` 末行 `unattributed=108 logic-by-text=83`；`node scripts/common/checks/check-operator-system.mjs` 末行 `gates 11/12` | 主 agent | 审计 | 过 |
| ③@X4-越界与规则 | X4 批 4：越界后处理与规则卡触发/义务改由 3 条陈述算子出句；缺口 191 → 126（产物零变化） | `node scripts/common/tools/sentence-audit.mjs --check` 末行 `unattributed=108 logic-by-text=18`；`node scripts/common/checks/check-operator-system.mjs` 末行 `gates 11/12` | 主 agent | 审计 | 过 |
| ③@X3-order | X3 申请 + X4 批 5：`order` 类首算子 `sequenceStatement`；`duty`/`conflict` 改由它出句；缺口 126 → 18（产物零变化） | `node scripts/common/tools/sentence-audit.mjs --check` 末行 `unattributed=0 logic-by-text=18`；`node scripts/common/checks/check-operator-system.mjs` 末行 `gates 11/12` | 主 agent | 审计 | 过 |
| ③@X4-席描述 | X4 批 6：席描述由 `seatRoleStatement` 出句；**12 门全绿**并把门窗/句审计接入 check-all | `node scripts/common/checks/check-operator-system.mjs` 末行 `gates 12/12`；`npm run check` 末行 `check 全部通过` | 主 agent | 审计 | 过 |

## 1 Task 0：回滚 `boundaryText`（对应 PRD Q1「删段」）

### 1.1 代码与数据改动

| 文件 | 改动 |
|---|---|
| `src/docgen/models/shared/operators.ts` | 删 `boundaryText` 登记项与 `PilotCtx.boundaryText`（算子 65 → 64） |
| `src/docgen/models/agents/render/sections.ts` | 删 `boundary()` 整个处理器与 `DEFAULT_BOUNDARY` import |
| `src/docgen/models/agents/render/index.ts` | 三个 `TYPE_SECTIONS` 去掉 `boundary` 段序（否则注册位悬空） |
| `src/docgen/builders/agents/components/patternRegistry.ts` | 删 `DEFAULT_BOUNDARY`（`boundaryBySeat` 派生保留） |
| `src/execution-matrix/check-agent.ts` | A6 只读形态改为只认「权限」，不再要求「边界」 |
| `data/docgen/models/agents/jsons/reviewer-{backend,frontend,interaction,ops,product,qa,reader,security,ui}/index.json` | 删 `sections.boundary`（9 席） |
| `data/docgen/models/agents/jsons/_shared.json` | 删 `vocab.sectionTitles.边界` |
| `src/docgen/models/shared/test/operators-{registry,orthogonality,demo}.test.ts` | 算子总数 65 → 64 |
| `src/docgen/models/agents/test/boundary-source.test.ts` | 删「边界正文 == DEFAULT_BOUNDARY」断言；无写席改判「卡面无边界节」 |
| `src/docgen/models/agents/test/c5-matrix.test.ts` | 删 `SECTIONS.boundary` 两条断言 |
| `src/execution-matrix/test/check-agent.test.ts` | A6 夹具改以「权限」为锚；围栏隔离反例改为围栏内伪 `## 权限` |

### 1.2 产物差异（哈希比对，`output/` 被 gitignore）

| 判据 | 实测 |
|---|---|
| 哈希文件份数 | `tmp/hashes/task0r-before.txt` 19 行 / `task0r-after.txt` 19 行 |
| 变化份数 | `changed=9`，恰为 `reviewer-{backend,frontend,interaction,ops,product,qa,reader,security,ui}.md` |
| 删段残留 | `Select-String -Path output/agents/*.md -Pattern '^## 边界$'` → 0 命中 |
| 边界句残留 | `你是只读评审角色` 在 `output/agents/*.md` → 0 命中 |
| 基线 | `npm run agents:baseline:update` → `update-baseline: 写入 18 席` |
| 索引 | `npm run index:write` → `index ok（3 个家族 / 85 条；已写入 …）` |
| 归属表 | `npm run attribution:write` → `attribution ok（23 份产物 / 1349 句；已写入 …）` |

### 1.3 基线变更说明

- 变更对象：9 席 agent 产物（`reviewer-*`）。
- 变更内容：删去 `## 边界` 段及其默认句（PRD Q1「删段」）；其余段逐字未动。
- 重签方式：`npm run agents:baseline:update`（18 席）；哈希前后对照见 §1.2。

## 2 Task 1：算子元数据与算子扫描（对应 X0）

### 2.1 元数据（`src/docgen/models/shared/operators.ts`）

| 维度 | 实测 | 命令 |
|---|---|---|
| 算子总数 | 64 | `node scripts/common/tools/operator-audit.mjs` 首行 `operators 64/64` |
| `group` 分布 | judge 38 / render 9 / value 6 / process 7 / compose 4 | 同上 JSON 的 `rows[].group` |
| `primitive` 分布 | compare 9 / exist 13 / set 8 / enum 4 / count 3 / scope 1；range / order 空（形状收敛后 compare +1、exist +2、enum −2） | 同上 JSON 的 `rows[].primitive` |
| text 承载物 | noun 6 / logic 16 | 同上 JSON 的 `rows[].carries` |
| `jobSplit` | `notForbiddenCommand` / `dispatchReview` / `respondentBrief` / `setSubset` / `quoteInLine` 五条 | 同上 JSON 的 `rows[].jobSplit` |

### 2.2 扫描器（`scripts/common/tools/operator-audit.mjs`）

| 判据 | 实测 |
|---|---|
| 自证 | 首行 `operators 64/64`（`scanned === total`） |
| 判据枚举 | `ok` / `primitive-entry-missing` / `primitive-multi-job` / `primitive-shape-drift` / `logic-no-judge` / `missing-meta` / `group-invalid` |
| 当前红项 | `verdicts ok=44 red=20`（16 条无取值入口 + 4 条同类形状偏差；豁免与形状收敛在 Task 4 处置） |
| 检索 | `--search 写权限` → `matched 1` |
| 单测 | `node --test scripts/common/tools/operator-audit.test.mjs` → `pass 9 / fail 0` |
| 产物零变化 | `tmp/hashes/task1-after.txt` 与 `task0r-after.txt` 逐条比对 changed=0 |

## 3 Task 2：归属下沉与产物扫描（对应 X0）

### 3.1 代码

| 文件 | 改动 |
|---|---|
| `src/docgen/models/shared/walk.ts` | `parts` 由 `string[]` 改为 `[{ text, origin, start, end }]` 并累计偏移；新增 `collectOpTexts`（同步作用域观察器，只记录 op 文本，不改渲染路径） |
| `scripts/common/tools/attribution.mjs` | 渲染期收集 op 文本 → 按字符区间回切句子，行内写 `span` 与 `carriers[]`；断句口径与 `splitSentences` 逐字一致 |
| `scripts/common/tools/sentence-audit.mjs` | 新增：逐句判 `unattributed` / `logic-by-text` / `primitiveUnresolved`；首行自证、`--check` 末行两计数、`>200` 按 F-9 报红 |
| `scripts/common/tools/sentence-audit.test.mjs` | 新增 5 条单测（多承载 / 无承载 / 逻辑由文字 / judge 缺 primitive / 缺归属文件） |

### 3.2 实测

| 判据 | 实测 |
|---|---|
| 产物扫描自证 | `sentences 1320/1320 files 19/19` |
| 归属表 | `attribution ok（23 份产物 / 1349 句 / 751 句有承载者）` |
| 五计数回归（spec §5.2） | `UNMAPPED_STRUCTURE=0 OPERATOR_UNJUDGED=0 UNATTRIBUTED_SENTENCE=0 STALE_ATTRIBUTION=0 ATTRIBUTION_MISSING=0`（与改前逐键相等） |
| `consumed` 回归 | `coverage-matrix ok（18 席 / 5 条 rule；legacy 段 81 格；加粗行 90；unconsumed 0）`（与改前相等） |
| 句侧缺口（X4 前的真实值） | `--check` 末行 `unattributed=598 logic-by-text=359`；`logic-by-text > 200` 触发 F-9「按段拆子批」退出码 1 |
| 单测 | `node --test scripts/common/tools/sentence-audit.test.mjs` → `pass 5 / fail 0` |

> 说明：531 句来自 5 个 legacy 段（duty / must / conflict / permissions / ban）无节点树，`carriers` 为空即按 spec §8 F-4 记 `unattributed`，不静默补源；`logic-by-text=359` 是 X4 重写前的真实存量，门 6 / 门 11 在 Task 4 会据此保持红（不得降判据）。

## 4 Task 3：四张自检表（对应 X0）

| 表（`--table`） | 实测行 | 判据 |
|---|---|---|
| `type-coverage` | `type-coverage 类 8 / 有语义无算子 0` | 八类分母齐；「有语义、无算子」= 0 |
| `shape` | `shape 有算子的类 6 / 同类差异 6 / 空类未豁免 2` | Task 3 当时形状未收敛；**形状收敛追批后**为 `同类差异 0 / 空类未豁免 0`（见 §9） |
| `orthogonal` | `orthogonal 同类两两 137 / 三维重复 0` | 同类两两有分母；三维重复 0（追批后 151 对） |
| `sayable` | `sayable L1 38 / 无陈述路径 0` | L1 分母 = 38；无陈述路径 0 |

- 落点：`output/registry/system-selfcheck.json`（逐表覆盖写）。
- 失能判据：空 root 下四表均 exit 1（`node --test scripts/common/tools/system-selfcheck.test.mjs` 的「空 root」用例，`pass 7 / fail 0`）。
- `semantic-map` 不属四表：`--table semantic-map` 报 `UnsupportedTable`（spec §3.1 末句「不设第二个入口」）。

## 5 Task 4：十二条门与反向夹具（对应 X1）

### 5.1 门命令与夹具

- 门窗：`scripts/common/checks/check-operator-system.mjs`（`--root` 可指夹具根）。
- 夹具：`scripts/common/checks/check-operator-system.test.mjs`，12 条反向夹具，测试名含门名与「→ 红」；另有两条正例（模板句「当…」不误伤、门 12 红时门 6 不判绿）。
- 单测结果：`node --test scripts/common/checks/check-operator-system.test.mjs` → `pass 14 / fail 0`。

### 5.2 门的实测（`node scripts/common/checks/check-operator-system.mjs`）

| # | 门 | 实测 | 状态 |
|---|---|---|---|
| 1 | `PRIMITIVE_ENTRY` | `0/38` | 绿（16 条无入口算子已按 spec §6 门 1 登记六字段豁免） |
| 2 | `PRIMITIVE_ONE_JOB` | `0/5` | 绿 |
| 3 | `PRIMITIVE_SHAPE` | `0/6` | 绿（形状收敛追批，见 §9） |
| 4 | `PRIMITIVE_COMPOSABLE` | `0/152` | 绿 |
| 5 | `PRIMITIVE_SAYABLE` | `0/38` | 绿 |
| 6 | `PRIMITIVE_CLASSIFIED` | `0/313` | 绿（分母 = 含 judge carrier 的句；compose 不入） |
| 7 | `TEXT_NO_LITERAL` | `0/22` | 绿 |
| 8 | `TEXT_CARRIES_REQUIRED` | `0/22` | 绿 |
| 9 | `LOGIC_HAS_JUDGE` | `0/22` | 绿 |
| 10 | `SEMANTIC_MAP_COMPLETE` | `0/18` | 绿（Task 5 建表后） |
| 11 | `LOGIC_NOT_BY_TEXT` | `0/1317` | 绿（X4 批 6 后 `unattributed=0 / logic-by-text=0`） |
| 12 | `GROUP_VALID` | `0/64` | 绿 |

末行：`gates 12/12`。

### 5.3 红门原因与处置（用户 2026-12-02 裁定：如实记账，不伪造绿）

本轮无红门。历史顺序：门 1（豁免后绿）→ 门 3（形状收敛追批后绿）→ 门 10（Task 5 真实映射后绿）→ 门 11（X4 六批后绿）。

**Task 4 时点（提交 `795d912f`）的红门与门数**：门 3 `PRIMITIVE_SHAPE 6/6 red=6`、门 10 `SEMANTIC_MAP_COMPLETE 1/0 red=1`、门 11 `LOGIC_NOT_BY_TEXT 957/1320 red=957`，末行 `gates 9/12`。复算方式：`git worktree add` 到 `795d912f`，依次跑 `agents:generate` / `rules:generate` / `attribution:write`，再跑门窗。

> 门 3 已由形状收敛追批转绿（§9）；门 10 已由 Task 5 的真实 18 行映射转绿（§6）。

> 门 1 的豁免：`data/docgen/registry/waivers.json` 现 18 条（16 条 `PRIMITIVE_ENTRY:<op>` + 2 条空类 `PRIMITIVE_SHAPE:range` / `:order`），`check-waivers ok（18 条豁免 / 0 过期）`。

## 6 Task 5：语义映射与 base 重建（对应 X2 前）

### 6.1 批次（真实，非占位）

| 键 | 值 |
|---|---|
| 批次号 | `T0-boundary` |
| base | `80217e4e`（Task 0 之前的提交；产物含 9 席「边界」段） |
| tip | `fd8ca1f5`（Task 0 提交；产物删段后） |
| gate-record | `docs/devworkflows/20261202093627-primitive-operator-system/gate-record.md` |
| 映射行数 | 18（9 席 × 「`## 边界` 标题 + 默认句」，全部 `delete`） |

### 6.2 取数与重建

| 判据 | 实测 |
|---|---|
| base 重建（spec §5.1） | `git worktree add` + `node_modules` junction + `generate --kind agent --force` / `--kind rule --force` 两条命令均成功 |
| 产物差 | `node scripts/common/tools/semantic-map.mjs --diff 80217e4e` → `diff changed=18 move=0 added=0 removed=18` |
| 映射校验 | `semantic-map.mjs --check` → `rows 18/18`（`beforeRef` 的 sha = 该批 base = gate-record 同名子批） |
| 门 10 | `check-operator-system.mjs` → `ok  SEMANTIC_MAP_COMPLETE 0/18`，末行 `gates 10/12` |
| 三类行判据 | `rewrite` / `delete` / `move` 各有判据与单测（`semantic-map.test.mjs` → `pass 6 / fail 0`）；本次真实差只有 `delete` 一类，未构造假 `rewrite` / `move` |
| 清理 | worktree 的 `node_modules` junction 先摘链再删目录（Windows 下 `git worktree remove` 遇 junction 会失败） |

## 7 Task 6：台账必填项与拒签路径（对应 X5）

| 判据 | 实现 / 实测 |
|---|---|
| 五项必备项 | `check-gate-record.mjs` 新增 `checkSystemItems`：批次号 / `base..tip` 链 / 映射行数 / 两署名 / 拒签记录 |
| 只对新增目录生效 | 时间戳 `< 20261202093627` 的历史 13 份不追溯；`>=` 的新目录全量校验 |
| 对账口径 | 批次号与映射行数都对 `semantic-map.json` 实算，不拿台账自报数当分母；子批首尾须等于该批 `base` / `tip` |
| 拒签路径 | 有拒签记录时必写「第二审计」与「未终审」，否则红（spec §8 F-7） |
| 单测 | `node --test scripts/dev-workflow/checks/check-gate-record-system.test.mjs` → `pass 8 / fail 0` |
| 本账 | `npm run gate:record` 首行 `tasks 14 rows 78 bad 0`，末行 `gate-record ok` |

## 8 Task 7：收口（对应 X5）

### 8.1 接入 `scripts/check-all.mjs`

| 命令 | 接入 | 理由 |
|---|---|---|
| `operator-audit` | 是 | 首行 `operators 76/76`，exit 0 |
| `system-selfcheck` 四表 | 是（四条 `--table`） | 四行均出数，exit 0 |
| `semantic-map --check` | 是 | 末行 `rows 21/21`，exit 0 |
| `check-operator-system` | **是**（X4 批 6 后） | `gates 12/12`，exit 0；首行 `ok  PRIMITIVE_ENTRY …` 作锚 |
| `sentence-audit --check` | **是**（X4 批 6 后） | `unattributed=0 logic-by-text=0`，exit 0；首行 `sentences …` 作锚 |

> 用户 2026-12-02 裁定「红门如实记账，不伪造绿」；X4 六批完成后两门转绿，按预留在 `check-all` 接入。

### 8.2 红绿各一次（工具级）

- 红：`scripts/common/tools/sentence-audit.test.mjs` 的「产物份数与归属表不等 → 报缺哪份」与「carriers 为空 → unattributed」两条夹具证明可红。
- 绿：正式账 `sentence-audit.mjs` 首行 `sentences 1317/1317 files 19/19`。
- 归属缺行/无承载的注入不需要改 `data/` 或 `output/`（夹具落 `tmp/`，spec 前置 P-2）。

### 8.3 冻结证据（本轮终值）

| 判据 | 值 | 命令 |
|---|---|---|
| 算子扫描 | `operators 76/76` | `node scripts/common/tools/operator-audit.mjs` |
| 产物扫描 | `sentences 1317/1317 files 19/19`；`--check` 末行 `unattributed=0 logic-by-text=0` | `node scripts/common/tools/sentence-audit.mjs` |
| 四表 | `type-coverage 类 8 / 有语义无算子 0`；`shape 有算子的类 7 / 同类差异 0 / 空类未豁免 0`；`orthogonal 同类两两 196 / 三维重复 0`；`sayable L1 48 / 无陈述路径 0` | `system-selfcheck.mjs --table …` |
| 十二门 | `gates 12/12`（无红门） | `node scripts/common/checks/check-operator-system.mjs` |
| 五个计数 | `UNMAPPED_STRUCTURE=0 OPERATOR_UNJUDGED=0 UNATTRIBUTED_SENTENCE=0 STALE_ATTRIBUTION=0 ATTRIBUTION_MISSING=0` | `node scripts/common/checks/check-expressiveness.mjs` |
| 映射 | `rows 21/21` | `node scripts/common/tools/semantic-map.mjs --check` |
| 归属 | `1346/1346 句有承载者` | `npm run attribution:write` |
| 全量 | `check 全部通过`；`typecheck` 无输出；`index ok（3 个家族 / 97 条）` | `npm run check` / `npm run typecheck` / `npm run index:check` |

## 9 追批：形状收敛（门 3 转绿）

> 依据 PRD §3.5「同类原语公共参数同名同类型」与 spec §6 门 3；判据是产物零变化（语义不变）。

### 9.1 改动

| 桶 | 原状 | 统一后 |
|---|---|---|
| `set` / array+record | `eachCarries.carries`（string）、`coversAll.required`（string[]）、`setSubset.allowed`（string[]） | 三者统一为 `values: string[]`（值集）；`eachCarries` 改判「每项都含 values 中所有字段」 |
| `count` / array+record | `distinctGte.by` 必填，与 `countGte` 形状不一致 | `by` 改为**可选分组**（PRD §3.2「计数 = 取值入口 + 阈值 + 可选分组」）；省略时按整项去重 |
| `compare` / record+record | `fieldTrue` 的必填集 `{of}` 与 `fieldsEq`/`fieldNeq` 的 `{of,left,right}` 不一 | `fieldTrue` 归 `exist`（存在/真值），compare 桶恢复一致 |
| `enum` / scalar+value | `matches`（`pattern`）、`workKind`（`kind`）、`reviewKind`（无参）三种形状 | `workKind` 归 `compare` 并改名 `kind`→`value`；`reviewKind` 归 `exist`；enum 桶只剩 `matches` 一种形状 |

同步改动：`verify/checks.ts` 的 setSubset 注入键 `allowed`→`values`；`operator-cases.json` 六条算子案例；`operators-semantics` / `operators-demo` 夹具；`workKind` 登记 `equivalentTo: 'eq'`（判定实现与 eq 逐字相同，正交门判据 6）。

### 9.2 验证

| 判据 | 实测 |
|---|---|
| 门 3 | `ok  PRIMITIVE_SHAPE 0/6`；`shape 有算子的类 6 / 同类差异 0 / 空类未豁免 0` |
| 十二门 | `gates 11/12`（仅剩门 11，待 X4） |
| 产物零变化 | 19 份产物哈希与 `tmp/hashes/task1-after.txt` 逐条比对 `changed=0` |
| 冻结夹具 | `npm run ops:freeze` → `ops:freeze ok（42 个判定算子）` |
| 基线 / 索引 | `npm run agents:baseline:update` → `写入 18 席`；`npm run index:write` → `index ok（3 个家族 / 85 条）` |
| 原语分布 | compare 9 / exist 13 / set 8 / enum 4 / count 3 / scope 1（合计 38） |
| 全量 | `npm run check` 末行 `check 全部通过`；`npm run typecheck` 无输出 |
| 归属 | `attribution ok（23 份产物 / 1349 句 / 896 句有承载者）` |

## 10 追批：门 11 第一批（排版归属，产物零变化）

### 10.1 改动

| 文件 | 改动 |
|---|---|
| `scripts/common/tools/attribution.mjs` | 有节点树的段：未被任何算子覆盖的句子挂 `layout:text` 载体；`rowsOf` 增加 `layout` 开关（legacy 段不加） |
| `scripts/common/tools/sentence-audit.mjs` | 排版句（表格行 / 分隔行 / 标题行 / ≤12 字短标签）按名词计；`layout:` 载体不参与「全 text」判定；`judgeRow` 抽为可注入 `ops` 的纯函数 |
| `scripts/common/checks/check-operator-system.mjs` | `isL1` 对未知 carrier 判空（`layout:text` 不是登记算子） |

### 10.2 效果（产物零变化）

| 判据 | 改前 | 改后 |
|---|---|---|
| `unattributed` | 598 | 453 |
| `logic-by-text` | 359 | 83 |
| 门 11 分子 | 957 | 536 |
| 有承载者的句子 | 751 | 896 |

### 10.3 剩余缺口与 X4 计划（未完成，不判交付）

| 缺口 | 句数 | 处置 |
|---|---|---|
| 5 个 legacy 段散文（`ban` 117 / `permissions` 102 / `must` 90 / `duty` 72 / `conflict` 72） | 453 | X4：把散文改成「判定算子（带 render）+ 名词标签」；按 PRD Q3 一段一提交，每段一条 `semantic-map` 批次 + 重签基线 |
| `escalationAftermath` | 56 | 条件分支改由判定算子陈述（`whenEq` / `whenEmpty` + 名词句框） |
| 席描述组合（`dispatchReview` + `seatDescription` 等） | 15 | 句框拆成名词标签 + 判定算子 |
| `ruleObligationsBlock` / `ruleTriggerLine` | 9 | 义务/触发改成判定算子陈述 |
| 其余（`sentence-audit` 判 `logic-by-text`） | 3 | 随段迁移一并处理 |

> 门 11 清零前 `check-operator-system` 与 `sentence-audit --check` 不接入 `check-all`（§8.1）；清零后按同两行接入即 12/12。

## 11 X4 批 1：`permissions` 段（产物变化：删 3 句「职责」）

### 11.1 改动

| 文件 | 改动 |
|---|---|
| `src/docgen/models/shared/operators.ts` | 新增 3 条 `scope` 类判定算子：`permissionTier` / `permissionWrite` / `permissionCommand`；`render` 逐字保持旧文案，`judge` 分别判档位授权、写落点白名单、命令前缀白名单 |
| `src/docgen/models/agents/render/sections.ts` | `permissions()` legacy 分支改为算子出句（`visit` 调用），删「职责：…」重复句（PRD §5 删重复优先） |
| `data/docgen/registry/operator-cases.json` | 3 条新算子各 3 例（`ops:freeze ok（45 个判定算子）`） |
| `data/docgen/registry/waivers.json` | 3 条 `PRIMITIVE_ENTRY:<op>`（无字段引用参数） |
| `src/docgen/models/shared/test/operators-{registry,orthogonality,demo}.test.ts` | 算子总数 64 → 67 |

### 11.2 验证

| 判据 | 实测 |
|---|---|
| 产物变化 | 19 份中 `changed=3`（`senior-sdet` / `reviewer-audit` / `detective-observer`）；`Select-String '职责：' output/agents/*.md` → 0 命中 |
| 门 11 | `unattributed` 453 → 369；`logic-by-text` 83 不变；分子 536 → 452 |
| 十二门 | `gates 11/12`（仅 `LOGIC_NOT_BY_TEXT` 红） |
| 门 2 | `ok  PRIMITIVE_ONE_JOB 0/6`（`permissionWrite` 四参数已给 `jobSplit`） |
| 门 6 | 分母 313 → 394（权限句已有 judge carrier） |
| 基线 / 索引 | `agents:baseline:update` → 写入 18 席；`index ok（3 个家族 / 88 条）` |
| 全量 | `npm run check` 末行 `check 全部通过` |
| 语义映射 | 批次 `X4-permissions`（跨提交后补，见 §11.3） |

### 11.3 语义映射批次

| 键 | 值 |
|---|---|
| 批次号 | `X4-permissions` |
| 子批 | `ea6cadcf..8639f402` |
| 映射行数 | 3（实算 `changed=3 added=0`，全部 `delete`） |
| 变更 | 3 句「职责：…」删除（已由清单/记录承载） |
| 台账声明 | 本文件 §0 仍以 `T0-boundary` 为主批次；`X4-permissions` 行数与 `semantic-map.json` 实算一致（校验 `rows 21/21`） |

### 11.4 剩余 X4 计划（未完成，不判交付）

| 段 | 句数 | 改法 |
|---|---|---|
| 席描述组合 | 18 | 已由 X4 批 6 清零（见 §16） |

## 16 X4 批 6：席描述与接入 check-all（产物零变化，12 门全绿）

### 16.1 改动

| 文件 | 改动 |
|---|---|
| `src/docgen/models/shared/operators.ts` | 新增 `seatRoleStatement`（`scope` 判定：职责陈述须声明触发面或排除面） |
| `src/docgen/infra/render.ts` | `pilotCtxOf` 的 `seatDescription` 改为经 `seatRoleStatement` 出句（文本不变） |
| `data/docgen/registry/operator-cases.json` | 3 例 |
| `data/docgen/registry/waivers.json` | `PRIMITIVE_ENTRY:seatRoleStatement` |
| `src/docgen/models/shared/test/operators-{registry,orthogonality,demo}.test.ts` | 算子总数 75 → 76 |
| `scripts/check-all.mjs` | 接入 `check-operator-system` 与 `sentence-audit --check`（两门已绿） |

### 16.2 验证

| 判据 | 实测 |
|---|---|
| 产物 | 19 份哈希与批 5 后逐条比对 `changed=0` |
| 门 11 | `unattributed=0`、`logic-by-text=0`；分子 18 → 0 |
| 十二门 | **`gates 12/12`** |
| 四表 | `shape 0/7`、`orthogonal 196 对 / 0 重复`、`sayable 48 / 0` |
| 归属 | `1346/1346 句有承载者` |
| 冻结 / 索引 | `ops:freeze ok（52 个判定算子）`；`index ok（3 个家族 / 97 条）` |
| 全量（含新接入两门） | `npm run check` 末行 `check 全部通过` |
| 语义映射 | 本批产物零变化，无需新增批次（仍 `rows 21/21`） |

> 至此 PRD 的 V-3（六项不变量）与 V-4（承载逻辑的纯文本句为 0）在本轮产物上全绿；语义终审（V-8）见 §17。

## 17 V-8 语义终审（2026-12-02）

### 17.1 终审对象与范围

| 项 | 值 |
|---|---|
| 对象 | `data/docgen/registry/semantic-map.json` 的 21 行（2 批，全部 `delete`） |
| 口径 | PRD §5：只核「被删句的逻辑在改后产物中是否仍有承载」；不要求字节不变 |
| 终审席 | 独立审计席（只读，与申报人不同人） |
| 核对锚 | `output/agents/*.md` 当前磁盘产物 + 本台账 §6.2 / §8.3 / §16 |

### 17.2 判定

| 批次 | 行数 | 结论 | 证据 |
|---|---|---|---|
| `T0-boundary` | 18 | **过** | 9 席 `## 权限` 段 `- 写文件：不得写任何文件` + `- 跑命令：不跑任何命令` + 工具白名单（`tools: Read, Glob, Grep`）共同承载「不得创建/修改/删除」；`reviewer-backend.md:12` 约束句承载「不裁决他人分歧、不中断评审」 |
| `X4-permissions` / `detective-observer` | 1 | **过**（附观察） | 快照比对由 `detective-observer.md:42` 承载；「不核签」为功能性承载（写白名单只许 `detective.md`），建议下轮补显式禁令 |
| `X4-permissions` / `reviewer-audit` | 1 | **拒签** | 被删句 `- 职责：你在 \`round-check.md\` 核转录是否逐字一致` 的「逐字」无承载：新判据 `reviewer-audit.md:46` 只写 `比对：gate-record 摘句行号`；`逐字/转录` 在 `skills/`、`rules/` 均 0 命中 |
| `X4-permissions` / `senior-sdet` | 1 | **拒签** | 被删句 `- 职责：不改别人的判定：spec 或实现有问题，写进「给开发的建议」，不代改、不参与议会裁决` 的「给开发的建议」无出口：输出格式五栏无该字段，全仓 0 命中；「不裁决」「不代改」有承载 |

### 17.3 终审结论（spec §8 F-7）

**拒签 2 条 → 判「未终审」，不得判交付。**

| 项 | 值 |
|---|---|
| 拒签条目 | ① `gen:ea6cadcf:output/agents/reviewer-audit.md:90`（逐字核对收窄为行号比对）<br>② `gen:ea6cadcf:output/agents/senior-sdet.md:72`（「给开发的建议」出口消失） |
| 后续路径 | 议长指定第二审计；补两处承载（或改判为 `rewrite` 行）后重审；仍无人签 → 维持「未终审」 |
| 当前禁止 | 不得把签字行结论改为「过」；不得按交付结项 |

### 17.4 复核待办（下一批 X4-终审修复）

| # | 缺口 | 最小修法 | 产物影响 | 状态 |
|---|---|---|---|---|
| 1 | `reviewer-audit` 核转录「逐字」 | 本席清单 #8 条目标题改为「转录逐字核对」，逐字比对由该条的抽检残余（sample 3）执行 | 变 1 行；映射行由 `delete` 改 `rewrite` | **已修（§18）** |
| 2 | `senior-sdet` 「给开发的建议」 | `outputFormat.requiredFields` 恢复 `advice` 栏（`required: true`） | 变 1 行；映射行由 `delete` 改 `rewrite` | **已修（§18）** |

## 18 X4 批 7：终审修复与第二审计（产物变化 2 行）

### 18.1 改动

| 文件 | 改动 |
|---|---|
| `data/docgen/models/agents/jsons/reviewer-audit/index.json` | 本席清单 #8 条目标题 `转录核对` → `转录逐字核对`（逐字比对由该条抽检残余执行） |
| `data/docgen/models/agents/jsons/senior-sdet/index.json` | `outputFormat.requiredFields` 增加 `advice`（`label: 给开发的建议`，`required: true`） |
| `data/docgen/registry/semantic-map.json` | `X4-permissions` 两行由 `delete` 改 `rewrite`（before = 原职责句，after = 新承载句；`beforeRef` 不变） |

### 18.2 验证

| 判据 | 实测 |
|---|---|
| 产物 | 19 份中 `changed=2`：`reviewer-audit.md:46` `转录逐字核对`、`senior-sdet.md:60` `\| 6 \| 给开发的建议 \|` |
| 映射 | `rows 21/21`（T0 18 + X4 3；两行改 rewrite 后仍全解析） |
| 十二门 | `gates 12/12`（门 11 仍 `0/1318`） |
| 归属 | `1347/1347 句有承载者` |
| 基线 / 索引 | `agents:baseline:update` 写入 18 席；`index 97 条` |
| 全量 | `npm run check` 末行 `check 全部通过` |

### 18.3 第二审计结论（spec §8 F-7）

| 项 | 内容 |
|---|---|
| 第二审计席 | 独立审计席（只读，与申报人不同人） |
| 结论 | **通过**（2 条拒签的 after 句均落在映射登记位置，模型同源可核；21 行、18/3 分批数未回归） |
| 观察项（不拒签） | 清单 #8 的判据列仍写「比对：gate-record 摘句行号」；「逐字」落在条目标题与模型 `audit.transcript`，正文读者需按该条抽检残余（sample 3）执行逐字比对 |
| 签字 | 语义签字人 = 审计；结论 = 过（本 §18 为终审记录） |




## 15 X3 申请 + X4 批 5：`order` 类与 `duty`/`conflict`（产物零变化）

### 15.1 X3 申请：`order`（时序）类首算子（PRD §3.6 规则 1）

| 项 | 内容 |
|---|---|
| 申请类型 | 在**既有**八类中启用空类 `order`（不新增类型，故不触发「新类型须过议会」） |
| 算子 | `sequenceStatement` |
| 类内已有谁 | 无（`order` 此前为空类，见 §5.2 门 3 的空类豁免） |
| 差异是什么 | 首个成员，无同类形状偏差；形状 = 取值入口（豁免）+ 步骤序列 |
| 归入依据 | PRD §3.2「时序：先后」；判据 = 各步骤按声明顺序出现（位置严格递增） |
| 多职责 | 两参数（文本 + 步骤序），不触发拆分 |
| 陈述路径 | `render` 返回陈述原文；`judge` 可判「陈述是否按序」 |
| 豁免 | `PRIMITIVE_ENTRY:sequenceStatement`（文本由段内派生，参数无字段引用）；同时删除原「order 空类」豁免 |

### 15.2 改动

| 文件 | 改动 |
|---|---|
| `src/docgen/models/shared/operators.ts` | 新增 `sequenceStatement`（`order` 类） |
| `src/docgen/models/agents/render/sections.ts` | `duty()` 三句与 `conflict()` 优先级/裁决句改由 `sequenceStatement` 出句（同一文本、同一换行） |
| `data/docgen/registry/operator-cases.json` | 3 例（顺序命中 / 乱序 / 空步序） |
| `data/docgen/registry/waivers.json` | +`PRIMITIVE_ENTRY:sequenceStatement`；−`PRIMITIVE_SHAPE:order`（类已非空） |
| `src/docgen/models/shared/test/operators-{registry,orthogonality,demo}.test.ts` | 算子总数 74 → 75 |

### 15.3 验证

| 判据 | 实测 |
|---|---|
| 产物 | 19 份哈希与批 4 后逐条比对 `changed=0`（先修正职责句换行，再生成） |
| 门 11 | `unattributed` 108 → **0**；`logic-by-text` 18 不变；分子 126 → 18 |
| 门 3 | `shape 有算子的类 7 / 同类差异 0 / 空类未豁免 0`（order 已入列，range 仍豁免） |
| 十二门 | `gates 11/12`（仅 `LOGIC_NOT_BY_TEXT` 红） |
| 归属表 | `1346/1346 句有承载者` |
| 冻结 / 索引 | `ops:freeze ok（51 个判定算子）`；`index ok（3 个家族 / 96 条）` |
| 全量 | `npm run check` 末行 `check 全部通过` |


## 14 X4 批 4：越界处置与规则卡（产物零变化）

### 14.1 改动

| 文件 | 改动 |
|---|---|
| `src/docgen/models/shared/op-text.ts` | 新增：段内出句的唯一入口（`visit` 渲染算子），agent 段与 rule 段共用 |
| `src/docgen/models/agents/render/sections.ts` | `escalation()` 的树分支与 legacy 分支都把后处理正文交给 `escalationStatement` |
| `src/docgen/models/rules/render/body.ts` | 规则卡触发/义务改由 `ruleTriggerStatement` / `ruleObligationStatement` 出句 |
| `src/docgen/models/shared/operators.ts` | 新增 3 条 `scope` 判定：越界口径覆盖、触发面命中、义务口径覆盖 |
| `data/docgen/registry/operator-cases.json` | 3 条新算子各 3 例 |
| `data/docgen/registry/waivers.json` | 3 条 `PRIMITIVE_ENTRY:<op>` |
| `src/docgen/models/shared/test/operators-{registry,orthogonality,demo}.test.ts` | 算子总数 71 → 74 |

### 14.2 验证

| 判据 | 实测 |
|---|---|
| 产物 | 19 份哈希与批 3 后逐条比对 `changed=0`（agent 与 rule 两侧都重生成） |
| 门 11 | `logic-by-text` 83 → 18；`unattributed` 108 不变；分子 191 → 126 |
| 十二门 | `gates 11/12`（仅 `LOGIC_NOT_BY_TEXT` 红） |
| 门 6 | 分母 538 → 621 |
| 冻结 / 索引 | `ops:freeze ok（50 个判定算子）`；`index ok（3 个家族 / 95 条）` |
| 全量 | `npm run check` 末行 `check 全部通过` |
| 语义映射 | 本批产物零变化，无需新增批次（仍 `rows 21/21`） |


## 13 X4 批 3：`must` 段（产物零变化）

### 13.1 改动

| 文件 | 改动 |
|---|---|
| `src/docgen/models/shared/operators.ts` | 新增 `mustTiming` / `landingNote`（取值组、名词）、`globalRuleStatement`（`scope` 判定；`judge` 解析 `checksJson` 后逐子判定求合取） |
| `src/docgen/models/agents/render/sections.ts` | `must()` legacy 分支改为三条算子出句；子判定以 JSON 串传参，避免 `walk` 把 `args.checks` 当 compose 节点递归渲染 |
| `scripts/common/tools/attribution.mjs` | 排版句（标题/表头/短标签）在 legacy 段也挂 `layout:text`（此前只对树段生效），散文仍记无承载 |
| `data/docgen/registry/operator-cases.json` | 3 条新算子案例 |
| `data/docgen/registry/waivers.json` | `PRIMITIVE_ENTRY:globalRuleStatement` |
| `src/docgen/models/shared/test/operators-{registry,orthogonality,demo}.test.ts` | 算子总数 68 → 71 |

### 13.2 验证

| 判据 | 实测 |
|---|---|
| 产物 | 19 份哈希与批 2 后逐条比对 `changed=0` |
| 门 11 | `unattributed` 261 → 108；`logic-by-text` 83 不变；分子 344 → 191 |
| 十二门 | `gates 11/12`（仅 `LOGIC_NOT_BY_TEXT` 红） |
| 门 6 | 分母 502 → 538（规则句已有 judge carrier） |
| 门 7/8/9 | 文本算子 22 → 24，三条门仍 0 红 |
| 冻结 / 索引 | `ops:freeze ok（47 个判定算子）`；`index ok（3 个家族 / 92 条）` |
| 全量 | `npm run check` 末行 `check 全部通过` |
| 语义映射 | 本批产物零变化，无需新增批次（仍 `rows 21/21`） |


## 12 X4 批 2：`ban` 段（产物零变化）

### 12.1 改动

| 文件 | 改动 |
|---|---|
| `src/docgen/models/shared/operators.ts` | 新增 `banStatement`（`scope` 类；`judge` 判「动作/路径是否落在禁写禁跑形态内」，`render` 逐字返回策略模板正文） |
| `src/docgen/models/agents/render/sections.ts` | `opText` 提为模块级；`ban()` legacy 分支改由 `banStatement` 出句 |
| `data/docgen/registry/operator-cases.json` | `banStatement` 3 例 |
| `data/docgen/registry/waivers.json` | `PRIMITIVE_ENTRY:banStatement` |
| `src/docgen/models/shared/test/operators-{registry,orthogonality,demo}.test.ts` | 算子总数 67 → 68 |

### 12.2 验证

| 判据 | 实测 |
|---|---|
| 产物 | 19 份哈希与 `tmp/hashes/x4p1-after.txt` 逐条比对 `changed=0` |
| 门 11 | `unattributed` 369 → 261；`logic-by-text` 83 不变；分子 452 → 344 |
| 十二门 | `gates 11/12`（仅 `LOGIC_NOT_BY_TEXT` 红） |
| 门 6 | 分母 394 → 502（禁止句已有 judge carrier） |
| 冻结 / 索引 | `ops:freeze ok（46 个判定算子）`；`index ok（3 个家族 / 89 条）` |
| 全量 | `npm run check` 末行 `check 全部通过` |
| 语义映射 | 本批产物零变化，无需新增批次（映射仍 `rows 21/21`） |

## 19 出口签字复核（2026-12-02，独立审计席）

| 项 | 值 |
|---|---|
| 审计席 / 范围 | 独立只读审计席（与申报人不同人，无 Shell / 无写权限）核出口签字表第 24–40 行的 17 行（② + ③×16） |
| 口径 | R1 可复算优先；历史值以本台账对应批次小节为准；不采信「已完成」类空话 |
| 过（15 行） | ②、③@Task0、③@Task1、③@Task2、③@Task3、③@Task5、③@Task6、③@Task7、③@形状收敛、③@X4-权限段、③@X4-禁止段、③@X4-一定会段、③@X4-越界与规则、③@X3-order、③@X4-席描述 |
| 补锚后过（2 行） | ③@Task4：§5.3 补 Task 4 时点红门 + 按 `795d912f` 重跑复现 `gates 9/12`；③@门11：「产物零变化」补 `git show --stat ea6cadcf`（只改 3 个脚本 + 台账） |
| 不过 | 0 |
| 观察（不拒签） | ①§8.1/§8.3 记终值（`76/76`、`97 条`），③@Task7 记时点值（`85 条`）；②`795d912f` 上 `node --test` 现为 `ℹ fail 0`；③§0「拒签记录」原写「无」，已改 |
| 签字 / 依据锚 | 签字人 = 审计，②/③ 17 行 = 过。补锚的 2 行经同一审计席第二批复核：`可签 17 行 / 不可签 0 行`（:29 认「当时值 + 正文小节」锚；:34 认「命令锚 + 源码可核推论」锚，附建议下批补该批哈希快照）。锚 = §5.3、§10.2、`tmp/hashes/*.txt`、`data/docgen/registry/semantic-map.json`（21 行 / 2 批） |
| 收尾（交付审计 P2） | N4～N10 六条已闭合（spec 4 / plan 2 / testcase 1）；死资产 `agent-template.md` 已删；impact-sheet 已归档 `docs/superpowers/reviews/2026-12-02-0936-primitive-operator-system/`；V-8 观察项不改 |
