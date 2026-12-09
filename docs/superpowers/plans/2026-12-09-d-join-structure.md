# D：连接语义改由结构承载（取代 B6 的 `join` 枚举）Implementation Plan

> 版本：第 2 版（小组评审第 1 轮 2 条 P0 + 8 条 P1 已修，见 `.session/reviews/2026-12-09-panel-d-join/submission.md`）。
> 决策来源：用户 2026-12-09 判断「不同连接符表示不同含义 → 不该用一个算子 + mode 参数」，授权按「结构承载语义」重做。
> 取代：`docs/superpowers/plans/2026-12-09-b6-join-engine.md`（沿用 `join` 枚举，已作废）。
> 基线：分支 `feat/core-rollout`，HEAD `55430b5b`。

**Goal:** 数据层不承载连接符，也不引入 mode 参数；「并列 / 择一」由结构（`objects` 数组 / 专有算子）区分，字形只在算子内。使 `FORM_IMPL_IN_DATA` 由 14 归零，且**不新增算子**。

**Architecture:** 动作层删 `join`（`objects` 固定 `、`）；短语层删 `joiner`/`lastJoiner`，把「前段并列 + 末位择一」固化进 `occasionBrief` 自己的句式（该算子身份即该结构），`sdetBrief`/`readingBrief` 固定 `、`；PRD 的 `join` 条款由 spec 新增 D-15 记偏离；契约卡、测试、检查器同批改。

**Tech Stack:** Node ESM + TypeScript（`src/docgen`）、PowerShell 5 + `rg`、`git diff --no-index --word-diff=plain`。

## Global Constraints

- 不改 PRD 正文；偏离用 spec 的 D 系列修正记录（本方案对应 **D-15**）。
- `output/` 被 gitignore：只用 ① 前后逐文件 sha256 清单；② 前快照对 `output/` 的 `--no-index --word-diff=plain`。禁止 `git diff output/`。
- 台账**只追加**：`gate-record.md` 追认表加一行 D；`negative.md:34-38` 与 `gate-record.md:34` 正文一字不动。
- **不新增算子、不新增 args 类型**：短语层三种结构各由现有算子身份承担；`triggerPhrases` 零使用，本批只登记遗留、不删（避免扩面）。
- **一个句式算子只表示一种语义**（用户 2026-12-09 裁定）：契约卡须标注每个渲染算子的语义类型（AND 列表 / OR 列表 / 单一对象）；测试须钉住「不存在任何入参能改变语义类型」（参数名黑名单：`join` / `joiner` / `lastJoiner` / `sep` / `separator` / `mode` / `style` / `glue`）。
- 引擎与数据同批；一个 commit。

## 为什么不沿用 `join`（事实支撑，按命令输出）

| 事实 | 读数 | 命令 |
|---|---|---|
| `duty.action.join` 的 `anyOf` 零使用 | 3 席全 `list` | `rg -n '"join"' data/docgen/models/agents/jsons --glob index.json` |
| 全仓 `anyOf` 与 action 无关 | 4 处真实命中 | `rg -n '"anyOf"' data/ src/` → `_shared.json:1638`、`operator-cases.json:2010`、`skills/designing-testcase-first.json:360`、`:543`（`model-check.ts:18` 用单引号，不在此式内） |
| 「或」作为连接仅 1 处 | `reviewer-audit:31` | `rg -n '(joiner|lastJoiner)' data/docgen/models/agents/jsons --glob index.json` |
| 「并列顿号」已由算子固定 | 12 处（operators 8 / sections 4） | `rg -n "join\('、'\)" src/docgen/models/shared/operators.ts src/docgen/models/agents/render/sections.ts` |
| 短语算子使用面 | `sdetBrief` 1 席、`readingBrief` 1 席、`occasionBrief` 1 席、`triggerPhrases` **0 席** | `rg -n '(occasionBrief|sdetBrief|readingBrief|triggerPhrases)' data/docgen/models/agents/jsons` |

即：真实需求是「一种并列结构 + 一处末位择一变体」，`join` 枚举是为零使用语义预留的 mode 参数。

## 设计原则（本方案判据）

> 语义由**结构**承载，不由连接词承载；算子不得用 mode/enum 参数在两种语义间切换。

- 并列列举 → `objects` 一层数组，算子固定 `、`
- 并列 + 末位择一 → 由 `occasionBrief` 这个算子身份承载（它的句式就是「当议会评审需要 A、B或C」），不设开关
- 择一动作（`alternatives`）→ 本次无数据，不落地；后续按独立算子新增

## Step 0：改前基线（必须先于任何改动）

```powershell
git status --short                                   # 只应有本文件与 B6 文件 untracked
npm run agents:generate -- --force
New-Item -ItemType Directory -Force tmp/d-before | Out-Null
Copy-Item -Recurse -Force output/agents/* tmp/d-before/
Get-FileHash tmp/d-before/*.md | ForEach-Object { "$($_.Hash)  $($_.Path | Split-Path -Leaf)" } > docs/reports/2026-12-08-core-rollout/d-sha256.before.txt
(Get-Content docs/reports/2026-12-08-core-rollout/d-sha256.before.txt | Measure-Object).Count   # 期望 14
rg -n '"(join|joiner|lastJoiner)"' data/docgen/models/agents/jsons --glob index.json | Measure-Object | Select-Object -ExpandProperty Count   # 期望 7（3 join + 3 joiner + 1 lastJoiner），作为改前基数
```

## Step 1：动作层——删 `join`，`objects` 固定 `、`

### 1a `src/docgen/models/shared/operators.ts:1079-1089`（`capabilityAction`）

```ts
const objs = a.objects
  .map((o) => (typeof o === 'string' ? o : `${o.text}（${o.examples.join('、')}）`))
  .join('、')
```
- `DutyView.action`（`:597-605`）保持无 `join`。
- 不引入 `JOIN_GLYPHS`/`joinGlyph`：一个结构一种字形，字面量只在此处出现。

### 1b `src/docgen/models/agents/render/sections.ts:120-132`（`DutyActionView`）

- `objects` 放宽为 `(string | { text: string; examples: string[] })[]`；**不加** `join`/`lastJoin`。

### 1c 数据：3 席删 `join` 键

| 席 | 位置 | 改前原文 |
|---|---|---|
| `senior-sdet` | `index.json:52` | `"join": "list"` |
| `evidence-reader` | `index.json:55` | `"join": "list"` |
| `reviewer-audit` | `index.json:66` | `"join": "list"` |

## Step 2：短语层——删参数，三种结构各归其算子

### 2a 算子改动（不新增算子）

| 算子 | 行 | 改动 |
|---|---|---|
| `sdetBrief` | `operators.ts:1459-1472` | args 删 `joiner`；渲染固定 `、`（原 `joiner` 值恒 `、`，文本不变） |
| `readingBrief` | `operators.ts:1427-1435` | 同上 |
| `occasionBrief` | `operators.ts:1438-1457` | args 删 `joiner`/`lastJoiner`；渲染改为 `phrases.slice(0,-1).join('、') + '或' + phrases.at(-1)`（长度 1 时原样）；`当议会评审需要` 句框保留 |
| `triggerPhrases` | `operators.ts:1385-1398` | **0 席使用**：本批不删，登记为遗留（见报告），避免扩面 |

### 2b 数据：4 处按真实 op 逐条改

| 席 | 位置与真实 op | 改前 | 改后 |
|---|---|---|---|
| `senior-sdet` | `:20` `"op": "sdetBrief"`，`:23` `joiner` | `{"path":"seat.triggers","joiner":"、"}` | 删 `joiner` |
| `evidence-reader` | `:23` `"op": "readingBrief"`，`:26` `joiner` | 同上 | 删 `joiner` |
| `reviewer-audit` | `:27` `"op": "occasionBrief"`，`:30-31` | `{"path":"seat.triggers","joiner":"、","lastJoiner":"或"}` | 删 `joiner`/`lastJoiner`，`op` 不变（句框与末位「或」由算子承担） |

### 2c 注册

不新增算子，故不新增 `operator-cases.json` 案例、不需重冻结。只做一致性确认：
```powershell
npm run ops:freeze            # 脚本无 --check 参数（scripts/common/tools/ops-freeze.mjs:33-36 恒重写）
git status --short data/docgen/registry/operator-cases.json   # 期望无输出；有输出说明有意外改动，停
```

## Step 3：动作层 10 处 objects 拆数组

| 组 | 改前 | 改后 | 命中数 |
|---|---|---|---|
| G1 | `"spec、plan、技术方案"` | `["spec","plan","技术方案"]` | 4 |
| G2 | `"PRD、spec、plan"` | `["PRD","spec","plan"]` | 3 |
| G3 | `"rule、skill、agents、含 AI 指令的文档"` | 4 元素数组 | 1 |
| G4 | `"描述性、记录型、任意文档"` | 3 元素数组 | 1 |
| G5 | `"长文（对话记录、评审账、规范原文）"` | `[{"text":"长文","examples":["对话记录","评审账","规范原文"]}]` | 1 |

批后判据（两条，均给基数对比）：
```powershell
node scripts/common/checks/check-attribution.mjs --carrier agent      # FORM_IMPL_IN_DATA : 0 / FORM_IMPL_RESIDUAL : 0，exit 0
rg -n '"(join|joiner|lastJoiner)"' data/docgen/models/agents/jsons --glob index.json | Measure-Object | Select-Object -ExpandProperty Count   # 期望 0（改前基数 7）
```

## Step 4：契约与 spec 偏离

- `data/docgen/models/contracts/agent/duty.md:13`：删「`action.join` 只取 `anyOf` 或 `list`」，改为「`action.objects` 为对象 id 数组，并列列举（AND），字形由算子固定为 `、`」。
- 同卡新增「渲染算子语义类型」表（本批只登记本批涉及的四个）：

| 算子 | 语义类型 | 固定字形 |
|---|---|---|
| `capabilityAction`（objects） | AND 列表 | `、` |
| `sdetBrief` | AND 列表 | `、` |
| `readingBrief` | AND 列表 | `、` |
| `occasionBrief` | OR 列表（三选一） | 前段 `、`、末位 `或` |
- spec `docs/superpowers/specs/2026-12-08-core-rollout-design.md` 修正表新增 **D-15**：
  「PRD `index.md:76`/`:84`/`:169` 的 `join` 枚举条款由结构承载取代：并列用 `objects`（固定 `、`），末位择一用 `occasionBrief` 的句式（该算子身份即该结构）；`join`/`joiner`/`lastJoiner` 不再进数据。择一动作 `alternatives` 待真实用例再新增算子。」
- 台账：`gate-record.md` 追认表加一行「D：join 枚举改结构承载（D-15）」+ 用户批准行（见下方「批准」）；`negative.md:34-38` 与 `gate-record.md:34` 正文不动。

## Step 5：测试与检查器

- `src/docgen/models/agents/test/b2-migration.test.ts:19-23`（V-12b-2 `join 恰 3 席`）：改为「14 席无 `join` 键（0 席）」，并把断言从 `assert.equal(got.length, 3)` 改为 `assert.equal(got.length, 0)`——**不改会让 Step 1c 之后必红**。
- `scripts/common/checks/check-attribution.mjs`：删 `FORM_IMPL_BASELINE` 常量（`baselineOf` 直接 0）；`:23-31` 注释整块改「B6 前残余 14，D 后归零」；`FORM_SLOTS` 的 `joiner`/`lastJoiner` 保留（防回归）。
- `check-attribution.test.mjs`：删「真件 14/14」「构成 10+4」；同步删 `FORM_IMPL_BASELINE` import（`:10`）与使用点（`:76`）；加「真件 `FORM_IMPL_RESIDUAL : 0`」；保留注入 1 处 → `1` → exit 1。
- 新增 `src/docgen/models/agents/test/d-join-structure.test.ts`：① 14 席无 `join`/`joiner`/`lastJoiner` 键；② objects 元素与 examples 内 0 个 `、`；③ `occasionBrief` 的 args 恰为 `{path}`（无开关）；④ `sections.ts` 的 `DutyActionView` 无 `join` 字段；⑤ **语义不可被入参改变**：扫 `operators.ts` 全部 `args` 声明，断言不存在 `join`/`joiner`/`lastJoiner`/`sep`/`separator`/`mode`/`style`/`glue` 任一参数名（只允许 `path`/`id`/`ref` 类引用参数与业务语义参数）。

## Step 6：生成、比对、提交

1. `npm run agents:generate -- --force`。
2. 后段清单写 `d-sha256.after.txt`（14 行），与前段逐行比：期望 **12 席同、2 席异**（`senior-sdet`、`reviewer-audit`，均 `与`→`、`）。
3. 词级 diff（左右操作数写全）：
   ```powershell
   git diff --no-index --word-diff=plain tmp/d-before/senior-sdet.md output/agents/senior-sdet.md > docs/reports/2026-12-08-core-rollout/d-worddiff.txt
   git diff --no-index --word-diff=plain tmp/d-before/reviewer-audit.md output/agents/reviewer-audit.md >> docs/reports/2026-12-08-core-rollout/d-worddiff.txt
   ```
   期望：仅 `[-与-]{+、+}`，无句框差异。
4. `npm run attribution:write`、`npm run index:write`。
5. `node src/docgen/models/agents/scripts/update-baseline.ts --all` → `--check --all` exit 0；`git status --short data/docgen/models/agents/jsons/*/_baseline.json` 出重签名单写 `d-baseline-resign.txt`（期望 12 席）。
6. 全量门：`npm run check` exit 0；`scs check skills` exit 0（`tmp\bin` 前置 PATH）。
7. 一个 commit：`refactor(docgen): carry join semantics in structure, not a mode flag (D)`。

## 批准（已获，2026-12-09）

用户 2026-12-09 明确「按这个方案来，先执行 A 清理，再规划 B 的乐高地基」，视为批准下列 2 席文本变化：

2 席产物文本变化：`senior-sdet`（`PRD与spec与rule 理解度题` → `PRD、spec、rule 理解度题`）、`reviewer-audit`（`评审过程与交付物` → `评审过程、交付物`）。
依据：这两席的 `join: "list"` 原文（`senior-sdet:52`、`reviewer-audit:66`）声明的是「并列」，而现渲染用 `与`，属错渲染；`、` 与卡面真值一致。
批准落点：本文件本行 + `gate-record.md` 追认表 D 行（注明「2 席受控 diff 已批准，2026-12-09 用户」）。

## 验收

| 判据 | 期望 | 命令 |
|---|---|---|
| 残余归零 | `FORM_IMPL_IN_DATA : 0` / `FORM_IMPL_RESIDUAL : 0`、exit 0 | `node scripts/common/checks/check-attribution.mjs --carrier agent` |
| 数据无连接符/无开关 | 0 命中（改前 7） | `rg -n '"(join|joiner|lastJoiner)"' data/docgen/models/agents/jsons --glob index.json` |
| 产物受控 | 前/后各 14 行；12 同 2 异；2 席仅 `与`→`、` | `d-sha256.before.txt` + `d-sha256.after.txt` + `d-worddiff.txt` |
| 契约同步 | `duty.md` 无 `join` | `rg -n "join" data/docgen/models/contracts/agent/duty.md` → 0 |
| 注册无漂移 | 无输出 | `git status --short data/docgen/registry/operator-cases.json` |
| baseline | `--check --all` exit 0，名单落盘 | `update-baseline.ts --check --all` |
| 回归 / 自检 | `# fail 0`；`0 findings` | `npm run check`；`scs check skills` |

## 风险与回滚

- 2 席文本变化：`与` 是错渲染（依据见「批准」节），属修正；仍需用户批准并留痕。
- `occasionBrief` 的末位「或」由算子写死：若将来出现第二个「末位择一」场景，应抽成新算子，而不是给它加开关（写入 D-15 的后续）。
- `triggerPhrases` 零使用：本批只登记遗留，不删；若后续确认无消费者，单独批次删。
- 回滚：单 commit `git revert`。

## 后续（不在本批）

### B：算子乐高地基（用户 2026-12-09 指定方向）

目标：算子像乐高，句框与列举可自由拼装，语义由类型而非参数保证。三步，须单独立项（带自己的 spec 与判据）：

1. **组合能力**：`args` 支持「算子节点」类型（如 `{ op: 'phraseList', args: {...} }`），并定义求值顺序与循环检测。
2. **语义类型系统**：每个算子声明输入 / 输出语义类型（AND 列表 / OR 列表 / 文本 / 对象集合），组合时静态校验，不匹配即红。
3. **迁移**：把 `occasionBrief` 拆成 `occasionFrame` + `phraseChoice`，`sdetBrief`/`readingBrief` 拆成各自句框 + `phraseList`；每个新算子只干一件事。

触发条件（满足任一即立项）：句式算子超过 25 个；或同一个句框出现 3 种以上列举方式。
与 A 的关系：A 先删掉「参数改语义」的坏味道，B 才有干净起点；A 是 B 的前置清理，不是替代。

### 择一动作 `alternatives`

新增独立算子 `actionAny`。二次成本：改 `DutyActionView` + `duty.md:13` 值域 + D-15 续记 + 注册三件（`operator-cases.json`、`ops:freeze`、`index:write`）。
