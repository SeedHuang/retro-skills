# 基础算子体系：设计（spec）

> 状态：草稿（待 SDET 互审）｜日期：2026-12-02
> PRD：`docs/prd/20261202093627-logic-vs-noun/index.md`（需求层已冻结；本 spec 承接其 §10 十条）
> 上游 spec：`docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design.md`（L1/L2/L3 覆盖门）
> 分层：PRD 定「为什么 / 体系原则」；本 spec 定「怎么判 / 怎么存 / 怎么取数」。

## 1 背景与目标

### 1.1 背景

PRD 已裁定：给 AI 看的内容按承载物二分，逻辑必须由算子承载并能被核，纯文字只承载名词。现状 23 个文本算子中 17 个在输出逻辑，八类基础原语里区间 / 时序 / 通用范围三类为空，且同类原语形状不统一。

PRD 把实现细节全部留给本 spec（其 §10 十条）。本 spec 逐条给出可执行判据、数据结构与取数方式，使「体系是否成立」可被机器核。

### 1.2 目标

| # | 目标 | 可观察形态 |
|---|---|---|
| T-1 | 两侧扫描可自证 | 扫描器自报 `total` 与 `scanned`，二者相等；产物侧 `files` 等于磁盘份数 |
| T-2 | 一句可有多个承载者 | 产物句的归属是 `carriers: [{op, span}]`，不是单值 |
| T-3 | 体系十二条门可红可绿 | 每条门有判据、分母与一个反向夹具 |
| T-4 | 语义映射三类齐备 | `rewrite` / `delete` / `move` 各有判据；基准提交可复算 |
| T-5 | 基础原语统计不靠人填 | `primitive` 由算子元数据给出，扫描器推导，不由人工写入产物 |
| T-6 | 终审有责任人与拒签出口 | 两署名不等；拒签有第二审计路径；无人签判「未终审」 |

## 2 范围与非目标

### 2.1 范围

- 新增两条扫描脚本、一条自检脚本；
- 扩展算子元数据（`group` / `primitive` / `carries` / `judgedBy` / `jobSplit` 等）；
- 归属表下沉到算子级（`walk.parts` 带 origin，按字符区间回切句子）；
- 语义映射表结构与取数；
- 十二条门的判据、分母与夹具；
- `gate-record` 新增必填项与拒签路径；
- 按 PRD 决策 Q1 回滚 `boundaryText`。

### 2.2 非目标

- 不改 L1 / L2 / L3 的定义（只加维度）；**唯一例外**：L2 的 text 判据新增枚举值 `'logic-carrier'`，属判据扩展，不替换原定义。
- 不做语义理解：机器只判「有没有判据 / 覆盖是否完整」；
- 不重写 17 个文本算子本身（那是 PRD X4 的执行工作，本 spec 只给判据与流程）；
- 不改 `output/` 的 gitignore 状态。

## 3 输入与输出

| 对象 | 输入 | 输出 |
|---|---|---|
| 算子扫描 | `OPERATORS`（`src/docgen/models/shared/operators.ts`） | `output/registry/operator-audit.json` |
| 产物扫描 | 归属表 + 磁盘产物 | `output/registry/sentence-audit.json` |
| 自检 | 上述两份 + 算子表 | `output/registry/system-selfcheck.json` |
| 语义映射 | 批次提交区间 + 重建产物 | `data/docgen/registry/semantic-map.json`（入库） |

### 3.1 四张自检表

| 表名（`--table`） | 每行字段 | 判据 | 分母 |
|---|---|---|---|
| `type-coverage` | 类型 / 算子数 / 该类语义句数 | 「有语义、无算子」= 0 | 八类 |
| `shape` | 类型 / 公共参数集 / 偏差 | 同类内差异 = 0 | 有算子的类 |
| `orthogonal` | 两算子 / domain / form / context | 三维指纹重复 = 0 | 同类两两 |
| `sayable` | 算子 / render / sayBy | 无陈述路径 = 0 | L1 算子 |

每张表输出一行计数；任一表扫描 0 项即判据失能，exit 1。`semantic-map.json` 不属自检四表，其完整性由门 10 与 §5 取数负责；唯一取数入口是 `node scripts/common/tools/semantic-map.mjs --check`（末行 `rows <n>/<n>`），不设第二个入口。

## 4 数据结构

### 4.1 算子元数据（`operators.ts` 的每条登记项）

```ts
type OpKind = 'judge' | 'text'
type OpGroup = 'value' | 'judge' | 'compose' | 'process' | 'render'
type PrimitiveType = 'compare' | 'range' | 'set' | 'exist' | 'count' | 'enum' | 'order' | 'scope'

interface OperatorMeta {
  id: string
  kind: OpKind
  group: OpGroup
  /** 仅 judge 且 group==='judge' */
  primitive?: PrimitiveType
  /** 取值入口：字段引用参数名，如 'of'；无入口的算子必须登记豁免 */
  entry?: string
  /** 仅 text */
  carries?: 'noun' | 'logic'
  carriesWhat?: string
  nounSource?: string
  judgedBy?: string[]
  textReason?: 'no-input' | 'no-truth-source' | 'noun-only' | 'logic-carrier'
  /** 参数 > 3 时的拆分声明 */
  /** 陈述路径：该判定被说成话时所用的算子 id（门 5 用） */
  sayBy?: string
  jobSplit?: { reason: string; subOps: string[] }
}
```

一致性规则（门 8 / 9 / 11 / 12 的判据来源）：

| 条件 | 要求 |
|---|---|
| `kind==='judge' && group==='judge'` | `primitive` 必填、`entry` 必填或登记豁免 |
| `kind==='judge' && group==='compose'` | `primitive` 必须为空 |
| `kind==='text'` | `group ∈ {value, process, render}`、`carries` + `carriesWhat` 必填 |
| `carries==='logic'` | `judgedBy` 非空、`textReason==='logic-carrier'` |
| 枚举四值 | `'no-input'` / `'no-truth-source'` 保留（历史值，门 8/9 不认，出现即记 `missing-meta`）；`'noun-only'` 供名词类；`'logic-carrier'` 供逻辑类；旧值 `'formatting-only'` 按类迁移：名词类 → `'noun-only'`，逻辑类 → `'logic-carrier'` |
| `carries==='noun'` | `nounSource` 非空、`textReason==='noun-only'` |
| 参数数 > 3 | `jobSplit.subOps` 非空，且每个 id 存在于 `OPERATORS`、其自身参数 ≤ 3 |

### 4.2 `operator-audit.json`

```json
{ "total": 65, "scanned": 65,
  "rows": [ { "id": "gt", "kind": "judge", "group": "judge", "primitive": "compare",
              "entry": null, "args": ["value"], "verdict": "primitive-entry-missing",
              "evidence": "args: { value: number }" } ] }
```

`verdict` 枚举：`ok` / `primitive-entry-missing` / `primitive-multi-job` / `primitive-shape-drift` / `logic-no-judge` / `missing-meta` / `group-invalid`。

### 4.3 `sentence-audit.json`

```json
{ "files": 19, "total": 1367, "scanned": 1367,
  "rows": [ { "file": "output/agents/reviewer-qa.md", "line": 75,
              "sentence": "你是只读评审角色：…",
              "carriers": [ { "op": "boundaryText", "span": [0, 45] } ],
              "carries": "logic", "primitiveResolved": null, "primitiveUnresolved": [],
              "verdict": "logic-by-text" } ] }
```

判定规则：

| 字段 | 规则 |
|---|---|
| `carriers` | 来自归属表的字符区间；`span` 为该句在整段渲染文本中的 `[start, end)` |
| `primitiveResolved` | 只由 `kind==='judge' && group==='judge'` 的 carrier 推出；全 text → `null`（不判红） |
| `primitiveUnresolved` | 逐个 judge carrier 缺 `primitive` 的项 `[{op, span, why}]` |
| `carriers` 为空 | 记 `unattributed`（P0），不适用「全 text 不判红」豁免（由 A-5 的 `unattributed=0` 判红） |
| `verdict` | `unattributed` / `logic-by-text`（全 text 且 `carries==='logic'`）/ `ok` |

### 4.4 `semantic-map.json`（入库）

```json
{ "batches": [ { "id": "X4-boundary", "date": "2026-12-02",
                 "gateRecord": "docs/devworkflows/20261202082906-task8-section-migration/gate-record.md",
                 "base": "<sha>", "tip": "<sha>" } ],
  "rows": [
    { "kind": "rewrite", "file": "output/agents/reviewer-qa.md",
      "before": "…", "beforeRef": "gen:<base-sha>:output/agents/reviewer-qa.md:75",
      "after": "…", "logic": ["不得写文件"], "carriers": ["permission:write"], "batch": "X4-boundary" },
    { "kind": "delete", "file": "output/agents/reviewer-qa.md",
      "before": "…", "beforeRef": "gen:<base-sha>:output/agents/reviewer-qa.md:75",
      "after": null, "afterAbsentReason": "三条禁令已由权限段与职责段承载",
      "logic": ["不得写文件"], "carriers": ["permission:write"], "batch": "X4-boundary" },
    { "kind": "move", "fromFile": "output/agents/reviewer-qa.md", "toFile": "output/agents/reviewer-ui.md",
      "before": "…", "beforeRef": "gen:<base-sha>:output/agents/reviewer-qa.md:75", "after": "…",
      "logic": ["…"], "carriers": ["…"], "batch": "X4-boundary" }
  ] }
```

## 5 取数与重建

### 5.1 base 侧产物（关键决定）

`output/` 被 `.gitignore` 忽略，`git show` 取不到产物。base 侧一律**按提交重建**：

1. `git worktree add ../.tmp-base-<sha> <base>`；
2. 在 worktree 内用 junction 复用依赖：`New-Item -ItemType Junction -Path ../.tmp-base-<sha>/node_modules -Target <repo>/node_modules`；
3. 在 worktree 内跑 `node src/docgen/builders/cli.ts generate --kind agent --force` 与 `--kind rule --force`；
4. 重建失败（缺依赖 / 生成报错）→ 该批判「未完成」，不得按空集处理。

tip 侧取当前磁盘产物。两侧逐文件 `splitSentences` 切句，以 `(file, sentence)` 多重集计数作差并求和；`move` 按收发两句计。

### 5.2 算子级归属

- `walk` 的 `parts` 由 `string[]` 改为 `[{ text, origin }]`，并累计字符偏移；
- 归属表构建时按 span 回切句子，写入 `carriers`；
- 回归：`check-expressiveness` 的五个计数（`UNMAPPED_STRUCTURE` / `OPERATOR_UNJUDGED` / `UNATTRIBUTED_SENTENCE` / `STALE_ATTRIBUTION` / `ATTRIBUTION_MISSING`）与 `coverage-matrix` 的 `consumed` 不得因下沉而误红或假绿。

## 6 十二条门

| # | 门 | 判据 | 分母 |
|---|---|---|---|
| 1 | `PRIMITIVE_ENTRY` | `primitive-entry-missing` = 0；无入口者必须登记在 `data/docgen/registry/waivers.json`（沿用六字段 `id / rule / file / reason / owner / expiresAt`，过期即红） | judge 且 group=judge 的算子 |
| 2 | `PRIMITIVE_ONE_JOB` | `primitive-multi-job` = 0（参数 > 3 且 `jobSplit` 不合格即红） | 参数 > 3 的算子 |
| 3 | `PRIMITIVE_SHAPE` | `primitive-shape-drift` = 0（同类公共参数集一致）；**空类按判据失能报红**，除非该类已在 `data/docgen/registry/waivers.json` 登记「该类尚无算子」 | 有算子的原语类 |
| 4 | `PRIMITIVE_COMPOSABLE` | 每个 L1 分别与四种组合拼接后形状失败 = 0；形态：`allOf` / `anyOf` / `oneOf` 的 `args.of` 是算子列表，`not` 的 `args.of` 是单个算子节点 | L1 算子数 × 4 |
| 5 | `PRIMITIVE_SAYABLE` | 无陈述路径（`render` 与 `sayBy` 都为空）的 L1 = 0 | L1 算子数 |
| 6 | `PRIMITIVE_CLASSIFIED` | `primitiveUnresolved` 非空的句 = 0 | 含 judge carrier 的句（compose 不参与，其 primitive 恒为空） |
| 7 | `TEXT_NO_LITERAL` | text 的 `render` 与其注入 helper 的源码不含判定词（**按完整词匹配**：不得 / 必须 / 出现即违反 / 全部成立 / 否则；「若 / 当」只认词边界，避免误伤模板句）= 0 | text 算子数 |
| 8 | `TEXT_CARRIES_REQUIRED` | `missing-meta` = 0；名词类还须 `nounSource` 与 `textReason==='noun-only'` | text 算子数 |
| 9 | `LOGIC_HAS_JUDGE` | text 侧三向一致：`carries==='logic'` ⇔ `judgedBy` 非空 ⇔ `textReason==='logic-carrier'`；名词侧 `textReason==='noun-only'`；违规 = 0 | text 算子数 |
| 10 | `SEMANTIC_MAP_COMPLETE` | 三类行判据全过，`beforeRef` 的 sha = 该批 base = gate-record 同名子批；`beforeRef` 缺失或解析失败即红 | 被改句数 |
| 11 | `LOGIC_NOT_BY_TEXT` | `unattributed + logic-by-text = 0`（无句子级豁免；两类各计入同一分母） | 产物句 |
| 12 | `GROUP_VALID` | `group-invalid` = 0；门 6 以本门先绿为前提 | 全部算子 |

### 6.1 门的夹具要求

每条门必须有一个**反向夹具**（能人为触发红灯的最小输入），写在 `src/docgen/models/shared/test/` 或对应 checks 的 `*.test.mjs`，且测试名形如 `门名：<场景> → 红`。

## 6.2 gate-record 必备项（写在正文，不改六列表头）

| 必备项 | 判据 |
|---|---|
| 本任务批次号 | 与本批 `semantic-map.batches[].id` 相等 |
| `base..tip` | 子批各一行，且 `子批[i].base === 子批[i-1].tip` |
| 映射行数 | 等于该批被改句数（`(file, sentence)` 多重集差） |
| 申报人 / 语义签字人 | 两人不同名，且都在册；语义签字人 = 既有第 5 列「签字人」，不新增列 |
| 拒签记录 | 有拒签时写明第二审计与「未终审」结论 |

新必填项只对**新增任务目录**生效；历史 13 份台账不追溯（grandfather），由 `check-gate-record` 按目录时间戳区分。

## 7 状态与转移

| 状态 | 进入条件 | 离开条件 |
|---|---|---|
| 未开工 | — | X0 产出两份扫描 + 四张自检 |
| 度量就绪 | `scanned === total` 且 `files` 对账通过 | X1 十二条门可红可绿 |
| 门就绪 | 每门有反向夹具 | X2 形状类门（1/2/3/4/5/12）转绿 |
| 形状就绪 | 形状类门全绿、产物哈希不变 | X3 类型覆盖无空缺 |
| 类型就绪 | 空类型 = 0 | X4 两类计数归零 |
| 重写就绪 | `unattributed=0`、`logic-by-text=0` | X5 映射齐、审计签字 |
| 可交付 | 映射完整 + 审计签字 | — |
| 未完成 | 任一批做不完 / 重建失败 / 无人签 | 由后续批次补齐后重新进入 |

## 8 失败面与边界

| # | 失败面 | 期望行为 |
|---|---|---|
| F-1 | 扫描枚举到 0 条 | exit 1，报「判据失能」，不得报绿 |
| F-2 | 产物文件数 ≠ 磁盘份数 | exit 1，报缺哪份 |
| F-3 | `primitiveUnresolved` 非空 | 门 6 红，指出 op 与 span |
| F-4 | 一句的 carrier 为空 | 记 `unattributed`，由门 11 / A-5 判红（不适用「全 text」豁免） |
| F-5 | 搬运类句子（旧文件消失、新文件出现） | 记 `move`，按两句计；未登记则映射不全 |
| F-6 | base 重建失败 | 该批判「未完成」，不得按空集或 0 句通过 |
| F-7 | 审计拒签 / 缺席 | 议长指定第二审计；仍无人签 → 判「未终审」，不得判交付 |
| F-8 | 参数 > 3 且只给散文说明 | 门 2 红；不接受散文豁免 |
| F-9 | 规模超预期（`logic-by-text` > 200） | 按段拆子批；做不完判「未完成」，不降判据 |

## 9 可观察的验收判据

| # | 判据 | 命令 / 观察 |
|---|---|---|
| A-1 | 算子扫描自证 | `node scripts/common/tools/operator-audit.mjs` 首行 `operators <scanned>/<total>`，两数相等 |
| A-2 | 产物扫描自证 | `node scripts/common/tools/sentence-audit.mjs` 首行 `sentences <scanned>/<total> files <n>/<m>`，两对数相等 |
| A-3 | 自检四表出数 | 依次跑 `node scripts/common/tools/system-selfcheck.mjs --table type-coverage` / `shape` / `orthogonal` / `sayable`，各输出一行计数，四行都得在 |
| A-4 | 门 1～12 可红 | 对应反向夹具单测全过，且测试名含门名 |
| A-5 | 产物侧归零 | `sentence-audit.mjs --check` 末行 `unattributed=0 logic-by-text=0` |
| A-6 | 映射完整 | `semantic-map` 三类行判据全过；`beforeRef` 可解析 |
| A-7 | 全量 | `npm run check` 末行 `check 全部通过`；`npm run typecheck` 无输出 |
| A-8 | 终审 | `check-gate-record` 报两署名不等；未签判「未终审」 |

## 10 依据锚

| 结论 | 锚 |
|---|---|
| 六段仍是代码硬拼 | `src/docgen/models/agents/render/sections.ts:487` / `:507` / `:538` / `:585` / `:605` / `:627` |
| 归属只到段级 | `scripts/common/tools/attribution.mjs:3` |
| `output/` 被忽略 | `.gitignore:33` |
| 判定算子 42 / 文本 23 / 合计 65 | `output/registry/index.json` 的 `families.operator.entries` |
| `gt` 无取值入口 | `src/docgen/models/shared/operators.ts:120` |
| `notForbiddenCommand` 六参数 | `src/docgen/models/shared/operators.ts`（`args: allow/forbid/mode/conflict/default/precedence`） |
| 写权限判定已存在 | `src/docgen/models/agents/test/boundary-copy-consistency.test.ts:27` |

## 11 依赖与风险

| 依赖 / 风险 | 影响 | 处置 |
|---|---|---|
| `walk.parts` 改结构 | 所有消费 `parts` 的调用方 | 全体改签名；`Select-String -Path src,scripts -Pattern '\.parts'` 逐一核；回归 L3 与 matrix |
| worktree 重建依赖 `node_modules` | 重跑失败 | junction 复用；失败判「未完成」 |
| 门 7 的判定词表 | 可能误伤模板句（「当…时」） | 词表外置为常量并按完整词匹配；误报统一登记 `waivers.json`（六字段，过期即红） |
| `primitive` 赋值工作量 | 42 个判定算子逐个归位（38 补值 + 4 条 compose 置空） | X0 一次性赋值，扫描器产出后人工复核一次 |
| 回滚 `boundaryText` | 9 席产物变短、需重签 | 单批提交，before/after 哈希比对 |

## 12 显式假设

| # | 假设 | 若不成立 |
|---|---|---|
| A1 | `output/` 保持 gitignored，本 spec 不改它 | 需改 §5.1 取数方式 |
| A2 | `node_modules` 可通过 junction 在 worktree 复用 | 改为 `npm ci`（成本上升） |
| A3 | 八类原语名与 PRD §3.2 一致 | 以 PRD 为准改本 spec |
| A4 | 语义终审由审计席承担 | 由议长另指定，路径不变 |
| A5 | 现有 42 个判定算子可在 X0 内完成 `primitive` 处理（38 补值 + 4 置空） | 拆成两批，门 6 延后 |
