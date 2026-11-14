# 设计：rule / agent 共用基建（infra）

> 状态：草案 v0.1（2026-11-13），供 ② 段 reviewer-audit 审阅
> 依据：PRD `docs/prd/20261113195604-rule-agent-shared-infra.md` v0.4（6 轮评审闭环，`:229-237` 见评审记录表）
> 适用范围：`tools/docgen/**`（`infra/`、`models/agents/**`、`models/rules/**`、`builders/cli.mjs` 及调用点）、`scripts/{check-all,check-skill-criteria,rule-baseline}.mjs`、`package.json`、`skills/assertion-quality/SKILL.md`、`skills/rule-writer/references/criteria-dsl.md`、`D:\Seed\skill-common-script`（仅 scs 读数据契约）
> 回答目标：把 agent 已跑通的「数据 → 类型 → 渲染 → 校验 → 基线 → 门禁」抽成 `infra/`，让 rule 作为第二个 kind 接入；给出可直接实现与可机判的接口、目录映射、A1–A10 落点
> 取数命令：本文件所有计数均附命令；未附命令的数字视为待核
> 分支：`feat/rule-agent-shared-infra`（PRD 头部 `:7` 写的是 `agent`，以用户 2026-11-13 指令与本仓库实际分支为准；见 §11-1）
> testcase：`docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design-testcase.md`（senior-sdet 独立编写，作者不是本文件作者）

## 0 术语

| 术语 | 含义 |
|---|---|
| kind | 一类文档模型（`agent` / `rule`；将来 `skill`），由 `models/<kind>/kind.mjs` 声明 |
| infra | 六个与领域无关的驱动模块，位于 `tools/docgen/infra/` |
| 类型（type） | kind 内的模型分类（agent 的 `ReviewerModel` 等；rule 的 `RuleModel`） |
| 段（section） | 类型渲染时的最小单元，`fn(M, shared, h) => Block[]` |
| 布局（layout） | 类型名 → 段名数组，决定段序 |
| entry | 模型文件形态：`nested` = `<id>/index.json`；`flat` = `<id>.json` |
| register | 发布清单（`rules.json`）：只读白名单，决定哪些模型有正式投影 |
| registered / dormant | 在 / 不在 `register` 清单中的模型 |
| Finding | 模型级问题 `{ code, message, file? }` |
| Drift | 产物/库存级问题 `{ code, path, message? }` |
| 冻结报告 | `docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/` 下的只读基准 |
| 模型基线 / 产物清单 | `_baseline.json` = **模型基线**（agent 18 份、rule 5 份，防模型静默改动）；`gate` 的 `baseline N/N` 行 = **产物清单**条目数（published 投影 + agent 卡）。两者不是同一物，A1 的「18 份基线」指前者 |

## 1 设计目标

1. **一套驱动**：加载、类型探测、渲染装配、校验、基线、产物比对只有一份实现（`infra/`），kind 只写自己的数据、类型、段、校验挂点。
2. **零领域词**：`infra/**` 不出现 `seat` / `rule` / `agent`；新增 kind 不改 `infra/**`（A6）。
3. **一个入口**：`builders/cli.mjs` 的 `generate / gate / diff / baseline` 均带 `--kind`；`gate` 同时覆盖所有已注册 kind（A7）。
4. **能力不降**：agent 18 席逐字节不变（A1）；rule 以 5 份样本的冻结值为准，义务条数、触发/落点、34 条判定、质量分与红点集合不降（A2–A5）。
5. **可扩展**：空 `skill` 插件（测试夹具）能跑通五个 infra 函数且不改 infra（A8）。

不做：F5 共享外壳、skill 的 CLI kind、rule 评分口径调整、四维评分（PRD §3）。

## 2 决策

| # | 决策 | 理由 |
|---|---|---|
| D1 | `infra` 落在 `tools/docgen/infra/` | 用户 2026-11-13 确认；与 PRD §4.1 模块表、§4.3 目录树一致 |
| D2 | kind 契约 = PRD §4.2 字段 + 六个**可选**字段：`dir`、`repoRoot`（自定位）、`expand(own,shared)`、`checks(ctx)`、`kindChecks(ctx)`、`baseline.snapshot(ctx)` | 入参与驱动方式不变；领域知识全部留在 kind 内，infra 不出现领域分支 |
| D3 | 入口探测：nested 条目 = **含 `index.json` 的目录**；flat 条目 = 排除 `_` 前缀、`register.file`、`*.testcase.json`、`*._baseline.json` 后的 `*.json`。两类条目**不得并存**；并存 → exit 2；`prefer` 决定先看哪一侧，为空则用 `fallback` | 排除基线/词表/代码目录被误认成模型；agent 只有 nested，rule M1 用 flat、M3 后 nested |
| D4 | `register.file` 相对 `dataDir`（即 `models/rules/jsons/rules.json`） | scs 只需一个 `--data` 目录即可同时拿到注册清单与模型；不新增 scs 参数 |
| D5 | 段函数必须返回 `Block[]`，**尾换行由段自己决定**（末尾 `blank()` 或调用方不加）；`infra/render` 不自动补 `\n` | 与上一轮 D1 同口径；5 份 rule 投影 + 18 席卡才能逐字节不变 |
| D6 | `verifyModel` = 加载/展开 → 类型探测 → `type.validate` → `baselineCheck` → `kind.checks` | 单一驱动；agent 的权限/分层/边界等领域校验搬进 `models/agents/verify/`，不再留在 infra |
| D7 | baseline：字段名由 kind 声明；agent 快照 = 展开后整模型（文件逐字节不变）、比较取 4 段；rule 快照 = `rule` / `testcase` / `projection` 三项摘要（用户 2026-11-13 确认） | 既守住 A1 的 18 份基线不变，又让 rule 首次获得同一机制 |
| D8 | `gate` 启动时预检 `scs` 可用（`scs --version`），不可用 → exit 2；`gate` 其余逻辑不调用 `scs` | 按 PRD §4.4 真值表保留「scs 不可用 → 2」（用户 2026-11-13 确认）；A5 评分仍由 `npm run check` 承接 |
| D9 | `gate --json` 输出全量 findings 与 rule 的 `cases[]`；`--json` 下 stdout 只有该 JSON | A4 要「同一结构逐条比对」，必须能从门禁直接取 `{rule,index,expect,got}` |
| D10 | A9 结构/预算、A10 共享片段移植进门禁，阈值沿用 `check-criteria-engine.ts:41` 的现值 | 退役 criteria-engine 不能丢这 5 类闸（PRD §8）；阈值另立会改变约束力 |
| D11 | A2–A5 冻结在 `docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/`，由 `check-frozen.mjs` 一次生成、只读比对 | PRD §5「冻结方式」；不做自证 |
| D12 | 新 rule 实现独立落 `models/rules/`；M4 才把旧链整体移进 `bak_rule_workflow/`；新代码不 import 备份目录 | PRD §2「旧流程处置」；rg 0 命中是 M4 出口 |
| D13 | 本轮**不搬** `builders/agents/{policy,templates,components}` 到 `models/agents/` | 无第二个消费者、纯路径搬迁会触碰 60+ 文件且不改任何 A 判据；与 PRD §4.3 的差异见 §11-2 |
| D14 | 空 `skill` 插件只作 `infra/test/fixtures/` 夹具，不进 `models/`、不注册 CLI | PRD §3「不实现 skill kind」；A6 要求挂载后 `infra/` 无改动 |

## 3 统一入参契约

### 3.1 `models/<kind>/kind.mjs`

```js
// 位置：tools/docgen/models/<kind>/kind.mjs；dir/repoRoot 由模块自算，不手填
export const kind = {
  name: 'rule',                                  // string，与目录名一致
  dir,                                           // string：本文件所在目录（绝对路径）
  repoRoot,                                      // string：仓根（绝对路径，= resolve(dir, '../../../..')）
  dataDir: 'jsons',                              // string：相对 dir
  shared: null,                                  // string | null；null = 无共享层
  expand: (own, shared) => own,                  // 可选；缺省 {...shared, ...own}
  types: [RuleModel],                            // { typeName, matches(m), fields, validate(m, ctx) }
  checks: [(ctx) => Finding[]],                  // 可选；每模型一次（testcase 判定、结构闸等）
  kindChecks: [(ctx) => Finding[]],              // 可选；每 kind 每轮一次（条数/总量、共享片段）
  sections: { body: renderBody },                // fn(M, shared, h) => Block[]（D5）
  layout: () => ['body'],                        // fn(typeName) => string[]
  baseline: {
    fields: ['rule', 'testcase', 'projection'],  // 冻结字段名（比较与报告用）
    snapshot: (ctx) => ({ /* 字段 → 值 */ }),     // 可选；缺省 = ctx.model（展开后整模型）
  },
  artifacts: { dir: 'rules', ext: '.md', register: { file: 'rules.json', mode: 'read' } },
  entry: { prefer: 'nested', fallback: 'flat' },
}
```

约束：

- `artifacts.dir` 相对 `repoRoot`；`register` 为 `null` 时 = 所有模型都发布（agent）；`mode:'read'` 时只读清单、不写回。
- `types[].validate(m, ctx)` 可返回 `string[]` 或 `Finding[]`，infra 统一归一化。
- `checks` / `kindChecks` 仅返回 findings，不写盘、不改模型。两处 `ctx` 形状不同，不得同名混用：

```text
checks.ctx     = { kind, id, dataDir, modelPath, model, shared, isPublished: boolean }
kindChecks.ctx = { kind, ids: string[], publishedIds: string[],
                   modelOf(id) => M, renderText(id) => string, rel(absPath) => string }
baseline.snapshot.ctx = { kind, id, model, modelPath, testcase, testcasePath, render() => { type, text, lines } }
```

- `rel` 输出仓内 POSIX 相对路径（`\` → `/`），A9/A10 报 path 用；`renderText` 与模块级 `renderText(kind,id)` 同名但只收 `id`。

### 3.2 infra 函数（签名固定；A8 的「五个函数」= loadModel / renderModel / validateModel / baselineCheck / gate）

```text
loadModel(kind, id)        → M                        // 展开后的模型（含 shared 合并）
renderModel(kind, id)      → { type, text, lines }    // lines = text.split('\n').length
verifyModel(kind, id)      → { type, findings }       // 主名：类型校验 + baseline + checks
validateModel(kind, id)    → Finding[]                // 别名 = verifyModel(...).findings
baselineCheck(kind, id)    → Finding[]                // 只比 baseline
gate(kinds?)               → Drift[]                  // kinds 缺省 = 所有已注册 kind
```

辅助导出（同样固定）：

```text
listIds(kind)              → string[]                 // 升序；读盘用
resolveEntry(kind, id)     → { mode, modelPath, dirPath }
publishedIds(kind)         → string[]                 // register 为 null 时 = listIds
renderText(kind, id)       → string                   // = renderModel(...).text
```

### 3.3 不变量（可机判）

| # | 不变量 | 检查 |
|---|---|---|
| I1 | `infra/**` 无领域词 | `rg -n -i "\b(seat|seats|rule|rules|agent|agents)\b" tools/docgen/infra` 0 行 |
| I2 | 新 kind 不改 infra | 加空 `skill` 夹具前后 `git status --porcelain tools/docgen/infra` 为空 |
| I3 | kind 不写盘 | `rg -n "writeFileSync|writeFile|rmSync|mkdirSync" tools/docgen/models` 仅出现在 `*/scripts/**`（生成脚本）与测试 |
| I4 | 尾换行归段 | `infra/render.mjs` 内无 `+ '\\n'` 拼接 |

## 4 infra 六模块

### 4.1 `infra/load.mjs`

| 导出 | 行为 |
|---|---|
| `dataRoot(kind)` | `resolve(kind.dir, kind.dataDir)` |
| `resolveEntry(kind, id)` | nested：`<dataRoot>/<id>/index.json`；flat：`<dataRoot>/<id>.json`；按 D3 选模式 |
| `listIds(kind)` | nested：`<dataRoot>/*/` 中**含 `index.json`** 且非 `_` 开头的目录；flat：`*.json` 且非 `_` 开头、非 `register.file`、非 `*.testcase.json`、非 `*._baseline.json`；升序 = `Array.prototype.sort()` 默认码元序（不 locale 比较） |
| `loadShared(kind)` | `kind.shared === null` → `{}`；文件缺失 → `MissingComponentData`（2） |
| `loadModel(kind, id)` | `own = JSON.parse(entry)`；`M = kind.expand ? kind.expand(own, shared) : {...shared, ...own}`；`id` 不存在 → `MissingComponentData`（2） |
| `readAux(kind, id, name)` | 读同目录辅助文件：nested `<id>/<name>.json`，flat `<id>.<name>.json`；缺失返回 `null`（由 kind 决定是否报错） |

模式冲突（同一 `dataDir` 下 nested 与 flat 都有）→ 抛 `InvalidInputPath`，message 带两侧样本路径，exit 2。

### 4.2 `infra/types.mjs`

```text
detect(kind, M) → { type: string|null, findings: Finding[] }
```

顺序（显式声明优先，特征只做缺省推断）：

1. `M.modelType` 存在：
   - 未注册 → `TYPE_UNKNOWN`（message = 该值）。
   - 已注册且 `matches` 命中 0 → **接受显式类型，不报错**（`speaker` 即此类：显式 `ReviewerModel`，产物只有 `artifact.progress`，0 命中）。
   - 已注册且命中 > 1 → `TYPE_CONFLICT`（message = 命中的类型名）。
   - 已注册且恰好命中 1 个**不同**类型名 → `TYPE_CONFLICT`（message = `<explicit>,<inferred>`）。
   - 命中 1 个同名类型 → 接受，无 finding。
2. 无 `modelType`：命中 0 → `MODEL_TYPE_UNKNOWN`；>1 → `MODEL_TYPE_CONFLICT`（message = 类型名列表）；1 → 该 `typeName`。

码值里不再拼冒号参数：`TYPE_UNKNOWN:<值>` 落成 `{ code:'TYPE_UNKNOWN', message:'<值>' }`，其余同理。

`validateModel(kind, id)`：`= verifyModel(kind, id).findings`。`verifyModel`：`loadModel` → `detect` → 有类型则 `type.validate(M, ctx)`；归一化：字符串 → `{ code:'ModelInvalid', message }`；最后追加 `baselineCheck` 与 `checks` 的 findings（顺序固定：类型 → baseline → checks）。

### 4.3 `infra/render.mjs`

```text
renderModel(kind, id):
  M = loadModel(kind, id)
  { type, findings } = detect(kind, M)  // type === null → 抛 findings[0].code（与 verify 同码）
  names = kind.layout(type)             // 未知类型名 → 抛 MissingComponentData
  blocks = names.flatMap(n => {
    fn = kind.sections[n]; if (!fn) 抛 MissingComponentData
    out = fn(M, shared, h); Array.isArray(out) || 抛 InvalidArgs（段必须返回 Block[]）
    return out
  })
  text = renderBlocks(blocks)           // 不补尾换行（D5）
  return { type, text, lines: text.split('\n').length }
```

`h` = 各 kind 的 `makeHelpers(M, shared)`（agent 沿用 `models/agents/render/sections.mjs`；rule 传 `{}`）。

`type === null` 时渲染直接失败，**不再沿用旧 `render/index.mjs:32` 的 `t || 'RespondentModel'` 静默兜底**。18 席都有可判类型（显式 `modelType` 或唯一命中；`speaker`/`senior-sdet` 均为显式 `ReviewerModel` + 0 特征命中），A1 不受影响；未知/冲突类型必须先被 `validateModel` 报红（见 §12-TD3、§12-P0-2）。

### 4.4 `infra/verify.mjs`

```text
verifyModel(kind, id) → { type, findings: Finding[] }
```

- `loadModel` 失败（JSON 损坏/缺文件）→ `{ code:'ModelVerify', message:'<id>: <reason>', file:'<artifacts.dir>/<id><ext>' }`，不抛栈。
- `detect` findings、`type.validate`、`baselineCheck`、`checks` 依次拼接。
- **短路**：`type === null` 时直接返回 `{ type:null, findings: detect findings }`，不再跑 `baselineCheck`/`checks`（避免 `snapshot → render` 在无类型时抛码）。
- `file` 注入规则：`verifyModel` 统一给**无 `file`** 的 finding 补 `<artifacts.dir>/<id><ext>`；`baselineCheck` 已带 `_baseline.json` 路径、`kindChecks` 已带被扫描文件路径，**均不覆盖**。
- `kindChecks` 不在此运行（它需要全局视图，由 `gate` 调用）。
- 码 → 退出码：finding 进入 CLI 时查 `exitCodes`；表外码统一按 `Mismatch`（1）输出，不得让 `exitCodeFor` 抛栈（§6.5 表）。

### 4.5 `infra/baseline.mjs`

| 导出 | 行为 |
|---|---|
| `baselinePath(kind, id)` | nested：`<dataRoot>/<id>/_baseline.json`；flat：`<dataRoot>/<id>._baseline.json` |
| `snapshot(kind, id)` | `kind.baseline.snapshot ? snapshot(ctx) : loadModel(kind,id)` |
| `baselineWrite(kind, id)` | 原子写 `JSON.stringify(snapshot, null, 2) + '\n'`；返回路径 |
| `baselineCheck(kind, id)` | 文件缺失或 `pick(snapshot, fields)` 与文件深比较不等 → `Finding{ code:'Mismatch', file: baselinePath, message:'基线漂移：<字段>' }` |

`pick` 按 `kind.baseline.fields` 取键；比较用 `JSON.stringify` 等价（保持现 `update-baseline.mjs:43-47` 口径）。基线缺失按 `Mismatch`（exit 1）处理，与现 `update-baseline --check` 一致。

agent 的 `baseline.fields = ['must','never','predicates','records']`，`snapshot` 缺省 = 展开后整模型 → 18 份 `_baseline.json` 逐字节不变（D7 / A1）。

rule 的 `snapshot`（`models/rules/kind.mjs`）：

```js
({ model, modelPath, testcase, testcasePath, render }) => {
  const cases = testcase?.cases ?? []
  const got = cases.map((c) => judge(model, c.input))          // 自身 judge，不依赖 checks 先跑
  return {
    rule: { sha256: sha256Hex(readFileSync(modelPath)) },      // 原文哈希，不复制正文
    testcase: {
      cases: cases.length,
      pass: got.filter((g) => g === 'pass').length,
      fail: got.filter((g) => g === 'fail').length,
      sha256: testcasePath ? sha256Hex(readFileSync(testcasePath)) : null,
    },
    projection: { sha256: sha256Hex(Buffer.from(render().text, 'utf8')) },
  }
}
```

`snapshot` 内的 `pass/fail` 由 `judge` 现算（raw testcase 只有 `{input, expect}`，不含 `got`）；因此 baseline 先于 `checks` 跑也能得到实际判定值。`baselineWrite` 与 `baselineCheck` 走同一 `snapshot`。

### 4.6 `infra/artifacts.mjs`

| 导出 | 行为 |
|---|---|
| `inventory(kind)` | `publishedIds(kind)` → `[{ id, name, path:<dir>/<id><ext>, bytes:<渲染文本> }]` |
| `publishedIds(kind)` | `register` 为 `null` → `listIds(kind)`；否则读 `<dataRoot>/<register.file>` 的 `rules[]`；文件缺失 → `InvalidInputPath`（2） |
| `compare(kind)` | 逐件：盘上缺失 → `DanglingBaselineEntry`（2）；字节不等 → `Mismatch`（1） |
| `unregistered(kind)` | `artifacts.dir` 下未出现在 inventory 的 `<ext>` 文件 → `UnregisteredHandwritten`（2） |
| `writeArtifact(kind, id)` | 原子写 `path`；调用面 = rule 的 `generate --kind rule --name <id> --apply` + agent 的 `generate --kind agent`（缺省正式写卡，不需要 `--apply`） |

### 4.7 `builders/cli.mjs`

唯一 CLI（迁自 `builders/agents/cli.mjs`）。kind 注册表：

```js
import { kind as agents } from '../models/agents/kind.mjs'
import { kind as rules } from '../models/rules/kind.mjs'
const KINDS = [agents, rules]        // 新增 kind 只在此加一行；infra 不动
```

## 5 目录与迁移映射

### 5.1 目标结构（本轮实际落点）

```text
tools/docgen/
├── infra/{load,types,render,verify,baseline,artifacts}.mjs
├── infra/test/{load,render,verify,baseline,artifacts}.test.mjs + fixtures/skill-kind/
├── models/
│   ├── agents/
│   │   ├── kind.mjs                  # 新增：契约声明
│   │   ├── source.mjs                # 保留：薄门面（listSeats/isSeat/modelWithShared/renderSeatText/…）
│   │   ├── verify-models.mjs         # 保留：单席 CLI + 兼容导出；领域校验体移 verify/checks.mjs
│   │   ├── verify/checks.mjs         # 新增：现 verify-models.mjs 的领域校验段
│   │   ├── types/ render/ test/      # 原地保留
│   │   └── jsons/…                   # 原地保留
│   └── rules/
│       ├── kind.mjs
│       ├── types/{index,schema}.mjs  # RuleModel 适配 + 18 算子/judge/check（迁自 builders/rules/schema.mjs）
│       ├── render/body.mjs           # renderBody → Block[]
│       ├── verify/checks.mjs         # testcase 结构/判定、结构闸、预算、共享片段
│       ├── jsons/                    # M3 后：<id>/{index,testcase,_baseline}.json + rules.json
│       └── vocab/                    # 原地保留（observable-terms.json）
└── builders/
    ├── cli.mjs                       # 唯一入口（迁自 builders/agents/cli.mjs）
    ├── agents/{components,policy,templates,test,fixtures,atomicWrite.mjs}  # 原地保留（D13：policy/templates 只在这里，不搬 models/）
    └── bak_rule_workflow/            # M4：旧链整体移入
```

### 5.2 迁移映射

| 现路径 | 去向 | 阶段 | 说明 |
|---|---|---|---|
| `models/agents/source.mjs` | 原地保留为门面，内部改调 `infra/load` + `render` | M0 | 外部 10 个代码文件的 import 不变（review-ledger 4、builders/agents 5、scripts 1）；`rg -l "models/agents/source\.mjs" tools scripts skills -g "*.mjs" -g "!**/test/**"` = 10 行。`listSeats()` 仍返回手写 `SEAT_ORDER`，模块加载期的「目录 ↔ 席序」双向断言保留（不用 `listIds` 的码元序替代） |
| `models/agents/verify-models.mjs` | 领域校验段 → `models/agents/verify/checks.mjs`；`expand/verify/anyError` 保留导出 | M0 | `verify()` 改为调 `infra/verify`，返回形态不变（18 席输出与现 `verify-models.mjs:247` 同键） |
| `models/agents/render/index.mjs` | 装配逻辑 → `infra/render`；文件保留为 `renderModel` 薄包装 | M0 | 段函数与 `TYPE_SECTIONS` 移入 `kind.layout` |
| `models/agents/scripts/update-baseline.mjs` | 逻辑 → `infra/baseline`；脚本保留 CLI 形态（`--all/--check/--root`） | M0 | `package.json:18-19` 与 `scripts/.../update-baseline.test.mjs` 不用改 |
| `builders/agents/components/{baseline,renderedAssets,compare}.mjs` | 渲染物清单/比对 → `infra/artifacts`；三个文件保留为薄包装 | M0 | `BASELINE_RULES` 派生式保留 |
| `builders/agents/cli.mjs` | 主体 → `builders/cli.mjs`；旧路径保留 re-export 一个版本 | M0 | `package.json:14-17`、`check-all.mjs:167`、各测试命令先不改 |
| `models/rules/<id>.json` + `<id>.testcase.json` + `rules.json` | `models/rules/jsons/<id>/{index,testcase}.json` + `jsons/rules.json` | M3 | 内容逐字节不变；M1 把 kind 的 `dataDir` 设为 `.` 读现有 flat 文件，M3 在**同一提交**内 `git mv` 全部数据并把 `dataDir` 改回 `jsons`（避免嵌套/平铺并存 → exit 2） |
| rule `_baseline.json`（新） | M1：`models/rules/<id>._baseline.json`（flat）；M3：`jsons/<id>/_baseline.json` | M1/M3 | M1 首建 5 份，避免「rule 缺基线恒红」；M3 随数据同提交 `git mv`（见 §12-TD12） |
| `builders/rules/schema.mjs` | 语义 → `models/rules/types/schema.mjs`（新文件，M1） | M1 | 旧文件 M4 移入 bak；新文件不得 import bak |
| `builders/rules/interpreters.mjs` | `renderBody` → `models/rules/render/body.mjs`（返回 Block[]） | M1 | 解释器注册表退役（只有一个投影） |
| `builders/rules/rules.mjs` | 加载/渲染 → `infra/load` + `models/rules/render` | M1 | 旧文件 M4 移入 bak |
| `builders/rules/build.mjs` | 编排 → `builders/cli.mjs generate/gate --kind rule` | M1 | 旧文件 M4 移入 bak |
| `builders/rules/*.md`（4 份 dormant 投影） | 随旧链 M4 移入 `bak_rule_workflow/`；冻结副本留在冻结报告 | M4 | `rules/evidence-before-conclusion.md` 保留为正式投影 |
| `builders/agents/test/rule-render.test.mjs` | 改 import 到 `models/rules/**` 与 `infra/**` | M1 | 断言 5/5 字节相等不变 |

### 5.3 M4 调用点清单（PRD `:52` 已列，spec 补全到行）

| 调用点 | 改法 |
|---|---|
| `tools/docgen/builders/agents/components/{baseline,renderedAssets}.mjs` | 改为从 `infra/artifacts` + `models/rules/kind.mjs` 取清单 |
| `tools/docgen/builders/agents/test/rule-render.test.mjs` | 见 §5.2 |
| `tools/docgen/render/render.test.mjs:6` | `renderRule` → `renderText(ruleKind, id)` |
| `scripts/check-skill-criteria.mjs:7`、`scripts/check-skill-criteria.test.mjs:9,360` | `schema.mjs` → `models/rules/types/schema.mjs`；`npm run check:criteria` → `gate --kind rule` |
| `scripts/rule-baseline.mjs:73` | `builders` 扫描目录 → `tools/docgen/bak_rule_workflow`（保持 manifest 形状） |
| `scripts/check-observable.test.mjs:366-373` | 删除 `check:criteria` 旗标断言，改断言 `gate --kind rule` 的 JSON 契约 |
| `package.json:12` | 删除 `check:criteria`；⑨ 段改调 `node tools/docgen/builders/cli.mjs gate --kind rule` |
| `scripts/check-all.mjs:549` | 同上；首行/末行契约改为 §6.4 的 gate 契约 |
| `skills/rule-writer/references/criteria-dsl.md:128-129` | `build.mjs` + `check:criteria` → `gate --kind rule` |
| `skills/assertion-quality/SKILL.md:48,54,60`、`references/cases.md:38` | `npm run check:criteria` → `node tools/docgen/builders/cli.mjs gate --kind rule` |

## 6 CLI / gate

### 6.1 子命令与旗标

| 子命令 | 旗标 | 行为 |
|---|---|---|
| `generate` | `--kind <k>` `--name <id>` `--check` `--preview` `--apply` `--force` | agent 缺省经 `writeArtifact` 写卡（不需 `--apply`）；rule 仅 `--apply` 写正式投影（registered） |
| `gate` | `--kind <k>` `--json` | 缺省全部 kind；见 §6.3 |
| `diff` | `--kind <k>` `--name <id>` | 渲染 vs 盘上，逐行 diff（沿用 `diffLines`） |
| `baseline` | `--kind <k>` `--name <id>`/`--all` `--write`/`--check` | 走 `infra/baseline` |
| `check-agents` | 无 | 兼容别名 = `gate --kind agent` |
| `dump` / `policy` | 不变 | 仅 agent |

严格白名单解析沿用 `cli.mjs:328-345`：未知旗标/缺值 → `InvalidArgs`（2），不静默忽略。

### 6.2 退出码（PRD §4.4 真值表落地）

| 情形 | 码 |
|---|---|
| 全部 kind 无漂移、无 finding | 0 |
| 任一漂移 / `Mismatch` / 校验 finding / 结构闸 / 预算 / 共享片段 | 1 |
| 参数错误、未知 kind、缺 `rules.json` / 数据目录、模式混用、词表缺失、**scs 不可用** | 2 |
| 同轮同时出现 1 与 2 | 2（环境错优先） |

实现：`gate` 开始先跑 `scs --version`（缺失/非 0 → `ScsUnavailable`，2）；预检失败时 `--json` 仍输出 `{"kinds":{},"exit":2}` 到 stdout，再收集所有 kind 的 `{drifts, envErrors}`；`envErrors.length ? 2 : drifts.length ? 1 : 0`。stderr 只打印首条（按 §6.3 的步骤序，环境错优先），码只出现一次；`missing[]` 输出为 `missing: a / b`，`SharedPhraseCopy` 输出为 `<path>：<phrase>`，均可用 `Select-String` 定点断言。机器判定统一走 `--json`，stderr 只作人读。

### 6.3 `gate` 行为

对每个 kind：

1. `verifyModel` 全模型（agent 18 / rule 5）→ findings。
2. `artifacts.compare`（published 投影逐字节）→ drifts。
3. `artifacts.unregistered` → drifts。
4. `kind.kindChecks(ctx)` → findings（rule：条数/总量预算 + 共享片段；agent：无）。
5. agent 额外保留 `baseline.json` 清单比对（现 `collectGate` 的 `BaselineDrift` 语义）。

stdout（非 `--json`）：

```text
agents 18/18
rules 5/5
baseline 19/19
```

`baseline N/N` 的 N = published 投影数（rule 1）+ 全量 agent 卡（18）= 19；不写死，按清单派生。该行是**产物清单**计数，与 `_baseline.json` 无关（术语见 §0）。A1 要求的 `agents 18/18` 原样保留。

### 6.4 `gate --json` 契约（A4 取数口）

```json
{
  "kinds": {
    "agent": { "ids": ["reviewer-audit"], "findings": [{ "code": "Mismatch", "path": "agents/x.md", "message": "..." }] },
    "rule": {
      "ids": ["evidence-before-conclusion"],
      "findings": [],
      "cases": [{ "rule": "evidence-before-conclusion", "index": 0, "expect": "pass", "got": "pass" }]
    }
  },
  "exit": 0
}
```

- `ids` = `listIds(kind)`（升序；agent 18、rule 5；不受 register 影响），不随漂移变化；`findings` 只装问题。JSON 示例中 `ids` 为缩略。
- `cases` 仅 rule 有，覆盖 5 份 testcase 的 34 条（A4 的同一结构）；`index` 0 起，比较前按 `(rule, index)` 升序排序。
- `--kind rule` 时 JSON 只含 `rule` 键；`--json` 时 stdout 只有该对象；错误仍在 stderr，退出码按 §6.2。
- PowerShell 5 下重定向用 `cmd /c "node ... --json > tmp\g.json"`（避免 UTF-16LE 写坏 `require`）。

### 6.5 A9 / A10 移植（`models/rules/verify/checks.mjs`）

A9 输入 = `renderText(kind, id)`（**数据侧渲染文本**，不是盘上投影）；盘上字节差异由 `artifacts.compare` 单独负责。范围 = registered 投影；dormant 不判。

| 项 | 规则 | 沿用来源 |
|---|---|---|
| 结构四件 | `触发`；`(义务\|必须\|禁止\|不得)`；`(例外\|除非\|只许\|不再\|不得)`；判定动作 | `check-criteria-engine.ts:78-86` |
| 单条字数 | 非空白字符 `100 ≤ n ≤ 500` | `:41` |
| 条数 | `publishedIds(kind).length`（当前 = `rules/*.md` 份数）`≤ 9`；以 ctx 的 `publishedIds` 为准，不读盘 | `:41`、`:183-193` |
| 总量 | 各份非空白字符之和 `≤ 26513`（**保留原值；因 500×9=4500 < 26513，当前不可达，按观测项处理，不作必绿门槛**） | `:41` |
| 码 | `RuleStructureIncomplete`（带 `missing[]`）/ `RuleOverBudget` / `RuleUnderBudget` / `RuleCountOverBudget` / `RuleTotalOverBudget` | 同名 |

判定动作正则原文（照抄，不重写）：

```text
/(path:line|退出码|\bexit\b|命令|计数\s*=|非空|为空|枚举[：:]|diff|运行 `|检查 `|读取 `|统计 `|列出文件名)/
```

A10：读 `models/rules/vocab/observable-terms.json` 的 `sharedPhrases`；扫描 `skills/**` 与 `tools/docgen/**` 下的**全部** `.md`（与 PRD A10 承接面逐字一致，不排除任何目录）。命中 → `SharedPhraseCopy`（1），带 `file` 与 `phrase`。当前两处面 0 命中（短语仅见于 `tools/execution-matrix/**` 与 `docs/**`，均在承接面外）。

错误码表（`builders/agents/components/exitCodes.mjs` → 迁入 `builders/cli/exitCodes.mjs`，保留旧路径 re-export；表外 finding 码一律按 `Mismatch`（1）输出）：

| 码 | 码值 |
|---|---|
| `ModelVerify` / `ModelInvalid` / `TYPE_UNKNOWN` / `TYPE_CONFLICT` / `MODEL_TYPE_UNKNOWN` / `MODEL_TYPE_CONFLICT` / `Testcase` / `TestcaseMismatch` / `MissingTestcase` / `RuleStructureIncomplete` / `RuleOverBudget` / `RuleUnderBudget` / `RuleCountOverBudget` / `RuleTotalOverBudget` / `SharedPhraseCopy` | 1（`ModelVerify` 在 CLI 层显示为 `Mismatch`） |
| `InvalidKind` / `ScsUnavailable` | 2 |

## 7 rule kind

### 7.1 数据

| 文件 | 内容 |
|---|---|
| `jsons/<id>/index.json` | 现 `<id>.json` 原文（`ALLOWED_KEYS` 不变） |
| `jsons/<id>/testcase.json` | 现 `<id>.testcase.json` 原文 |
| `_baseline.json` | `infra/baseline` 生成；M1 为 flat `models/rules/<id>._baseline.json`，M3 随数据迁入 `jsons/<id>/`（§12-TD12） |
| `jsons/rules.json` | 现 `models/rules/rules.json` 原文（registered 清单） |

### 7.2 类型

```js
// models/rules/types/index.mjs
export const RuleModel = {
  typeName: 'RuleModel',
  fields: ['id', 'impl', 'type', 'scope', 'title', 'when', 'assert', 'residual', 'refs', 'landing'],
  matches: (m) => typeof m?.id === 'string' && m?.impl === 'script' && Array.isArray(m?.assert),
  validate: (m) => schemaValidate(m),       // 复用 check()，不复制算子
}
```

### 7.3 渲染（Block[]）

```js
// models/rules/render/body.mjs
export function renderBody(rule) {
  const blocks = [
    h1(rule.title), blank(),
    notes(`触发：${renderTrigger(rule)}`), blank(),
    para('义务（全部成立才合规；缺一件 = 不合格）：'),
    ...rule.assert.map((a, i) => para(renderObligation(a, i))),
    blank(),
    ...(rule.refs?.length ? [para(`另见：${rule.refs.join('、')}`)] : []),
    para(`落点：${rule.landing}`),
    blank(),                                 // 尾换行由段决定（D5）
  ]
  return blocks
}
```

`renderTrigger` / `renderObligation` 随 `schema.mjs` 迁入 `models/rules/types/schema.mjs`（渲染原语与算子同处，现 `builders/rules/schema.mjs:124-187` 原样搬运）。5 份输出必须与冻结副本逐字节相等。

### 7.4 testcase 判定（`checks`）

- 解析 `readAux(kind, id, 'testcase')`；缺失 → `MissingTestcase`（1）。
- `checkTestcase(tc, id, ruleIds, errors)`（现签名不变）；错误 → `Testcase`（1）。
- 每条 case：`got = judge(rule, input)`；`got !== expect` → `TestcaseMismatch`（1），message 带 `{rule, index, expect, got}`。
- **全部 34 条的结果同时进 `gate --json` 的 `cases[]`**（不论 pass/fail），供 A4 比对。

### 7.5 投影发布

- `rules.json.rules` = registered；只有 registered 有正式投影 `rules/<id>.md`。
- dormant 4 条：模型保留、testcase 照判、无正式投影；M4 后旧投影随 `bak_rule_workflow/` 留档。
- `generate --kind rule --name <dormant> --check` 的基准**按顺序探测**（与阶段无关）：先 `tools/docgen/bak_rule_workflow/<id>.md`，再 `tools/docgen/builders/rules/<id>.md`；都没有 → `DanglingBaselineEntry`（2），message 同时包含两处候选路径。

## 8 A1–A10 落点与命令

冻结报告目录：`docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/`；`check-frozen.mjs` 提供 `--freeze`（仅 M0 一次；冻结件已存在时无 `--force` 即退出 2）与只读比对。旗标全集 = `--freeze`、`--force`、`--agents`、`--obligations`、`--lines`、`--cases <json>`、`--scores <json>`。

### 8.1 冻结值（含取数命令）

| 项 | 值 | 取数命令（仓根执行） |
|---|---|---|
| agent 卡 | 18 | `(Get-ChildItem agents -Filter *.md).Count` |
| agent 基线 | 18 | `(Get-ChildItem tools/docgen/models/agents/jsons -Directory).Count` |
| A1 冻结文件 | 36 | 上两项相加 |
| A2 义务总数 | 13（5/4/1/2/1） | 仅在 M0 冻结时执行（M1 起 flat 目录含基线，改用 `--obligations`）：`node -e "const fs=require('fs'),d='tools/docgen/models/rules';for(const f of fs.readdirSync(d).filter(n=>n.endsWith('.json')&&!n.endsWith('.testcase.json')&&!n.endsWith('._baseline.json')&&n!=='rules.json')){const r=JSON.parse(fs.readFileSync(d+'/'+f,'utf8'));console.log(r.id,r.assert.length)}"` |
| A4 样例总数 | 34（13/7/7/4/3） | `node -e "const fs=require('fs'),d='tools/docgen/models/rules';for(const f of fs.readdirSync(d).filter(n=>n.endsWith('.testcase.json'))){const t=JSON.parse(fs.readFileSync(d+'/'+f,'utf8'));console.log(f,t.cases.length)}"` |
| A5 分数 | 13 / 23（0.5652，不及格） | `docs/reports/baseline/2026-11-13-rule-baseline-after/baseline.json:4-19`（`score/max/rate/level/reds`） |
| A5 红点 | 10 条（见 `baseline.json:8-19`） | 同上 |
| gate 计数 | `baseline 19/19` = 1（published 投影）+ 18（agent 卡）；该行是产物清单计数，不是 `_baseline.json` 数 | 改造后 `node tools/docgen/builders/cli.mjs gate` |

`check-frozen.mjs` CLI 契约（A1–A5 的唯一判定口）：

| 旗标 | 退出 0 | 退出 1 | 退出 2 | 首行 |
|---|---|---|---|---|
| `--freeze` | 冻结件全部生成（已有件被覆盖当且仅当同时给 `--force`） | — | 冻结件已存在且无 `--force`；参数错 | `freeze ok` |
| `--agents` | 36/36 哈希相等 | 列出 `<path> frozen=<x> actual=<y>` | 缺冻结件 | `agents 36/36 bad 0` |
| `--obligations` | 5 份 `assert.length` = 编号行数且总和 13 | 列出 `<rule> asserts=<n> frozen=<m>` | 缺冻结件 | `obligations 13/13 bad 0` |
| `--lines` | 5 对触发/落点整行相等 | 列出 `<rule> trigger\|landing mismatch` | 缺冻结件 | `lines 10/10 bad 0` |
| `--cases <json>` | 34 条全等 | 列出 `<rule>[<index>] expect=<e> got=<g> frozen=<fg>` | 文件缺失/JSON 坏 | `cases 34/34 bad 0` |
| `--scores <json>` | 按 `ruleId` 对齐后 `score ≥ 冻结` 且红点集合 ⊆ 冻结 | 列出 `<rule> score=<n> frozen=<m>`、`new red <group>/<check>` 或 `new rule <id>` | 文件缺失/JSON 坏 | `scores 1/1 bad 0` |

只读旗标在失败时首行改为 `failed <N>`，后续逐行给点名；任何旗标都不改被跟踪件（`--freeze` 只写冻结报告目录）。

### 8.2 A1–A10

| # | 判据 | 落点 | 命令 / 断言 | 负例 |
|---|---|---|---|---|
| A1 | 18 卡 + 18 基线逐字节不变 | `check-frozen.mjs --freeze` 写 `agents-frozen.json`（36 条 sha256） | `node docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/check-frozen.mjs --agents`；`node tools/docgen/builders/cli.mjs gate` 输出 `agents 18/18` | 改任一卡 1 字节 → 退出 1 并点名 |
| A2 | 义务不丢 | `--freeze` 写 `rule-lines.json`（5 份 `assert.length` + 渲染编号行数） | `check-frozen.mjs --obligations`：每份 `assert.length` = 编号行数，且总和 = 13 | 删一条 assert 重渲染 → 条数 -1 |
| A3 | 触发/落点不丢 | `rule-lines.json` 存整行 | `check-frozen.mjs --lines`：`^> 触发：` 与 `^落点：` 整行精确相等（冻结值：输出结论前/答案 / 交付账；编辑代码后/edit-record；命令执行/command-record；含统计数字/answer；始终适用/check-observable 输出） | 改落点 1 字 → 红 |
| A4 | 判定不变 | `rule-cases.json`（34 条） | `cmd /c "node tools/docgen/builders/cli.mjs gate --kind rule --json > tmp\gate-rule.json"` → `check-frozen.mjs --cases tmp/gate-rule.json`；`index` 0 起、按 `(rule,index)` 升序、单 kind 只含 `rule` 键；逐条比 `{rule,index,expect,got}` | 任一 `got` 变化 → 红 |
| A5 | 质量不降 | `rule-scores.json`（`scripts/rule-baseline.mjs --check-only` 产出） | 在**已提交的 HEAD** 上执行（脚本前置要求被跟踪树干净；M4 复评在收口提交后跑或冷仓副本）：`node scripts/rule-baseline.mjs --check-only --out tmp/score-after` → `check-frozen.mjs --scores tmp/score-after/baseline.json`：`score ≥ 13` 且 `(rule,criterion)` 红点集合 ⊆ 冻结集合；`--check-only` 只写 `--out` 报告目录，不改被跟踪件 | 新增任一红点 → 红 |
| A6 | 单轮子（结构） | `infra/**` | `rg -n -i "\b(seat|seats|rule|rules|agent|agents)\b" tools/docgen/infra` 0 行；空 skill 夹具运行后 `git status --porcelain tools/docgen/infra` 为空 | infra 加 `kind.name === 'rule'` 分支 → 扫描命中 |
| A7 | 单轮子（入口） | `builders/cli.mjs` | `gate` 输出 `agents 18/18` + `rules 5/5` + `baseline 19/19`；§6.2 真值表逐格用冷仓副本断言（漂移 1、双 kind 漂移 1、环境错 2、双 kind 同现 1+2 → 2） | 双 kind 同时漂移返回 0 → 红 |
| A8 | 扩展点 | `infra/test/fixtures/skill-kind/` | `node --test tools/docgen/infra/test/extension.test.mjs`：五个函数全跑通；夹具不写 `models/` | 需要改 infra 才能加 kind → 红 |
| A9 | 结构闸 + 预算闸 | `models/rules/verify/checks.mjs` | `gate --kind rule` 对 **`renderText`** 的 registered 投影判四件 + 100–500 字 + 份数 ≤9；总量 ≤26513 保留实现但不可达（观测项）；dormant 不判 | 删「触发」→ `RuleStructureIncomplete` |
| A10 | 共享片段复制 | 同上（`kindChecks`） | `gate --kind rule` 扫 `skills/**` + `tools/docgen/**` 全部 `.md`（不排除目录）；命中 `不因来源豁免` → `SharedPhraseCopy` | 复制短语到 `skills/_probe/x.md` → 红 |

### 8.3 plan 必补用例（spec 已定、testcase 未覆盖）

以下 8 项是实现私定高发区，plan 必须补对应用例（不改变 A1–A10 判据）：

1. `listIds` 的 `_` 前缀、`register.file`、`*.testcase.json`、`*._baseline.json` 四类过滤；
2. `loadShared` 缺共享文件 → `MissingComponentData`（2）；
3. `readAux` 缺件 → `null`；
4. `baseline --kind rule --write` 与 `--check` 往返一致；
5. `diff --kind rule --name <id>`；
6. `generate --kind rule --name <registered> --apply` 写盘且不动其他投影；
7. agent `baseline.json` 清单漂移 → `BaselineDrift`（2）；
8. `gate --json` 的 `ids` 精确升序（agent 18 / rule 5）。

> A4/A5 的冻结文件在 M0（删链前）生成；M1–M4 只读比对。A5 的复评在 M4 用同一命令重跑。

## 9 里程碑（与 PRD §7 的对应）

| 里程碑 | 本轮内容 | 出口 |
|---|---|---|
| M0 | 冻结 A1–A5 证据；抽 `infra/` 六模块；agent kind 接入（`source/verify/render/update-baseline/cli` 变薄包装）；`infra/test/` 与空 skill 夹具落地 | A1 + `node scripts/check-all.mjs` 绿（首行 `# tests 802` / `# pass 800` / `# fail 0`，与本轮开工基线同值） |
| M1 | rule kind（`dataDir='.'` 读 flat、类型、Block 渲染、testcase 判定）；首建 5 份 flat `_baseline.json`；`gate --kind rule --json` 最小切片（单 kind）；旧 criteria-engine 不动，用于交叉验证 | A2–A5；5/5 投影与冻结副本字节相等 |
| M2 | `builders/cli.mjs` 全 kind 入口；`gate` 双 kind + §6.2 真值表（含 `scs` 预检）；A9/A10 移植；`package.json:12` 与 `check-all.mjs:549` 改接；文档引用改命令 | A6 + A7 + A9 + A10 + `npm run check` 绿 |
| M3 | scs 支持 nested（向后兼容，先发布再改仓内指向）→ **同一提交**内 `git mv` 数据/基线/`rules.json` 到 `jsons/` 并把 `dataDir` 改为 `'jsons'`；A8 用 M0 已落地的夹具做最终验证 | A8 + `npm run check` 绿 |
| M4 | 旧链移入 `tools/docgen/bak_rule_workflow/`；`scripts/rule-baseline.mjs` 的 builders 扫描改 bak；多 `-e` rg 0 命中 | A1–A10 全绿 + `npm run check` 绿 |

> 与 PRD §7 的差异：M1 不迁数据（避免旧 scs 读不到平铺数据导致 ⑨ 段红），nested 迁移与 scs 适配合并到 M3；顺序调整不改任何 A 判据（见 §11-3）。

## 10 风险与回滚

| 风险 | 处置 |
|---|---|
| 18 席逐字节回归 | M0 每步 `gate` + A1 sha 比对；`source.mjs` 只做转发不改语义 |
| 段返回类型漂移 | `infra/render` 对非数组直接 `InvalidArgs`；5/5 字节断言 |
| rule 数据迁移丢文件 / 出现并存态 | M3 前后 `git status` + 5 份 sha 比对；数据、基线、`rules.json`、`kind.dataDir` 在**同一提交**内用 `git mv` 完成，避免 nested 与 flat 并存触发 exit 2 |
| scs 未及时支持 nested | M3 前置：先在 `D:\Seed\skill-common-script` 发布兼容版本并 `scs --version` 记录；未发布则停在 M2 |
| 退役 criteria-engine 丢闸 | A9/A10 按 §6.5 逐条移植，阈值照抄；负例逐条覆盖 |
| 双入口期误用旧命令 | M2 起 `check:criteria` 删除；`rg -n "check:criteria" skills docs README.md` 0 命中 |
| 冻结值被覆盖 | `check-frozen.mjs --freeze` 已存在即退出 2；只读模式无写分支 |
| 回滚 | `git restore --source=<M0 SHA> --staged --worktree -- tools scripts package.json skills rules` → `git clean -fd -- tools/docgen/infra tools/docgen/models/rules` → `git status` 只剩冻结报告与 spec/testcase |

## 11 与 PRD 的差异（请 audit 重点看）

| # | 差异 | 理由 |
|---|---|---|
| 1 | 分支以 `feat/rule-agent-shared-infra` 为准（PRD `:7` 写 `agent`） | 用户 2026-11-13 指令；PRD 头部为笔误 |
| 2 | 不搬 `builders/agents/{policy,templates,components}` 到 `models/agents/`（PRD §4.3 树含 policy/templates） | 无第二个消费者；搬迁只产生 60+ 文件 import 改动、不改善任何 A 判据；D13 |
| 3 | M1 不迁 rule 数据到 nested，nested 迁移并入 M3 | 旧 scs 只认平铺；先迁数据会让 ⑨ 段在 M1 立刻红，违背「每步 check 绿」；D3/§9 |
| 4 | 渲染器在 `type === null` 时直接失败，不再兜底 `RespondentModel` | 旧兜底会把未知/冲突类型静默渲染成卡；18 席均有显式或唯一类型，A1 不受影响 |
| 5 | 契约补 6 个可选字段（`dir` / `repoRoot` / `expand` / `checks` / `kindChecks` / `baseline.snapshot`） | 让领域知识留在 kind、infra 零领域分支；不改变 §3.2 五个函数签名 |
| 6 | A9 的「总量 ≤26513」保留实现与阈值，但因 500×9=4500 < 26513 当前不可达，按观测项处理，不删判据 | 旧 criteria-engine 同样不可达；删掉会削弱 PRD A9 的条文，保留则语义一致 |
| 7 | dormant 4 条迁移后不再有常驻投影漂移闸（PRD A7 只要求 registered） | 它们是样本不是发布物；A2–A4 仍在 M1 冻结并逐条判 |

## 12 与 testcase 的对账决议（TD1–TD12）

> testcase `docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design-testcase.md` §3 登记了 12 条待裁决项。以下为 spec 作者的裁决与落点；testcase 正文不由此改动，受影响用例由 senior-sdet 出增量（同上一轮 `-testcase-diff.md` 做法）。

| TD | 议题 | 裁决 | 落点 | 影响用例 |
|---|---|---|---|---|
| TD1 | M1 flat 数据与 `dataDir='jsons'` 冲突 | M1 的 `kind.dataDir = '.'`（读 `models/rules/<id>.json`）；M3 同一提交内迁 nested 并改回 `'jsons'` | §5.2、§9-M1/M3 | TC-43/69（双路径假设成立）；TC-5/7/12/52 按阶段择路 |
| TD2 | `source.mjs` 外部 import 数错误 | 修正为 **10 个代码文件**（review-ledger 4、builders/agents 5、scripts 1；另有 1 个 `skills/**` 文档引用不计） | §5.2 | TC-58 的 N 记 10 |
| TD3 | 未知类型是否兜底 `RespondentModel` | **不保留兜底**；但「显式 `modelType` 已注册 + 特征 0 命中」接受显式类型（`speaker` 即此类），无显式且 0/多命中才失败 | §4.2、§4.3 | TC-54 需补「显式 0 命中 → 接受」分支 |
| TD4 | `gate --json` 的 `ids` 语义 | `ids` = `listIds(kind)` 全量模型 id（升序；agent 18 / rule 5），不受 publish 影响；漂移只在 `findings` | §6.4 | TC-11/50（按 5 个 id 断言）成立 |
| TD5 | 「baseline」一词三义 | `baseline N/N` = 产物清单条目数（published 投影 + agent 卡）；`_baseline.json` 才叫「模型基线」 | §0、§6.3、§8.1 | TC-02/23 不变；A1 的 18 份指模型基线 |
| TD6 | `maxTotal=26513` 在当前阈值下不可达 | **保留原值**：旧 criteria-engine 同样不可达，不是本轮新增缺口；A9 的「总量」项保留实现与观测，不作必绿门槛 | §6.5、§8.2-A9 | TC-38 已按观测写，不变 |
| TD7 | M2–M3 期间 `builders/rules/**` 的 A10 排除 | **不排除任何目录**：A10 承接面与 PRD 逐字一致（`skills/**` + `tools/docgen/**`）；当前两处面 0 命中 | §6.5、§8.2-A10 | TC-41（bak 排除）需改为「bak 内命中同样红或明确删除该用例」；TC-39/42 不变 |
| TD8 | dormant `--check` 基准随阶段变化 | 改为**固定探测顺序**：先 `bak_rule_workflow/<id>.md`，再 `builders/rules/<id>.md`；与阶段无关 | §7.5 | TC-51 按「删两处基准 → 2」重写，不再依赖阶段 |
| TD9 | A5 复评要求「被跟踪树干净」 | A5 只在**已提交 HEAD** 上跑（M0 冻结前提交；M4 收口提交后或冷仓副本）；`--check-only` 只写 `--out` 报告目录 | §8.2-A5 | TC-15 已按冷仓副本写，成立 |
| TD10 | `kindChecks` 的 `ctx` 未定义 | 补 `{ kind, ids, publishedIds, modelOf, renderText, rel }`；`checks.ctx` 用 `isPublished: boolean`（§3.1） | §3.1 | TC-33/37 走端到端，兼容 |
| TD11 | M3 迁移窗口可能出现 nested/flat 并存 | M3 迁移必须**单提交原子完成** | §5.2、§9-M3、§10 | TC-53 只测并存报错，兼容 |
| TD12 | rule 基线 M3 才建导致 M1 恒红 | 改为 **M1 首建 flat 基线**（`models/rules/<id>._baseline.json`），M3 随数据迁移 | §5.2、§7.1、§9-M1 | TC-48/49 需补 M1 flat 路径断言（M3 路径不变） |

### 12.1 testcase 待改清单（下一轮 senior-sdet 增量）

| # | 待改 | 来源 |
|---|---|---|
| 1 | 全量回扫 `spec:` 锚点（现多处指向旧行号） | audit P1-2 |
| 2 | TC-12 改阶段择路（M1 flat / M3 nested） | audit P1-3 |
| 3 | §3 的 TD2 旧值「≥12」统一为 10 个代码文件 | audit P1-10 |
| 4 | TC-43/48/49：`listIds` 排除 `*._baseline.json`；M1 flat 基线断言 | sdet P0-1、P0-4 |
| 5 | TC-28/70：gate 恢复 scs 预检后重写（假 scs 退出 9 → gate 2；只预检不评分） | audit P1-4、本轮 §6.2 |
| 6 | TC-41：bak 不再排除，bak 内命中共享短语应判红 | §12-TD7 |
| 7 | TC-51：改为固定探测顺序（bak → builders/rules，两处都缺 → 2） | §12-TD8 |
| 8 | TC-54：补「显式 `modelType` 已注册 + 0 命中 → 接受」分支 | §12-TD3 |
| 9 | TC-33/35/36/37：A9 输入是 `renderText`，改盘上投影只会得到 `Mismatch`；负例改为直调 `kindChecks` 或先改数据 | sdet P1-6 |
| 10 | 补 `check-frozen.mjs` 六旗标的首行/退出码断言（§8.1 契约表） | sdet P0-3 |

### 12.2 用户决策来源（2026-11-13）

- PRD v0.4 + 两份 6 轮评审记录先提交、不推送（`e2fd4cb`）。
- 共用基建物理位置 = `tools/docgen/infra/`。
- rule `_baseline.json` 冻结三项：rule 原文哈希 + testcase 判定摘要 + 投影哈希。
- PRD §4.4「scs 不可用 → 2」保留：gate 启动预检 `scs`，不可用即 2。
- 来源：本轮用户会话的 AskUserQuestion 选择（非文件推断）。

## 13 非目标

- 不合并 `AgentModel` 与 `RuleModel` 的领域字段；不做 F5 共享外壳。
- 不实现 skill 的 CLI kind、不建 `models/skills/jsons/`。
- 不改 rule 评分维度/满分口径；不激活 dormant rule。
- 不改 `docs/**` 历史归档；不动 `agents/*.md` 与 `rules/evidence-before-conclusion.md` 的现内容。
- 不做 `infra` 的 table/转义、动态段、并行渲染等未验证能力。

## 附录 A：rule `kind.mjs`

```js
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { RuleModel } from './types/index.mjs'
import { judge } from './types/schema.mjs'
import { renderBody } from './render/body.mjs'
import { checks, kindChecks } from './verify/checks.mjs'

const dir = dirname(fileURLToPath(import.meta.url))
const sha = (b) => createHash('sha256').update(b).digest('hex').toUpperCase()

export const kind = {
  name: 'rule',
  dir,
  repoRoot: resolve(dir, '../../../..'),
  dataDir: 'jsons',
  shared: null,
  types: [RuleModel],
  checks: [checks],
  kindChecks: [kindChecks],
  sections: { body: renderBody },
  layout: () => ['body'],
  baseline: {
    fields: ['rule', 'testcase', 'projection'],
    snapshot: ({ model, modelPath, testcase, testcasePath, render }) => {
      const cases = testcase?.cases ?? []
      const got = cases.map((c) => judge(model, c.input))
      return {
        rule: { sha256: sha(readFileSync(modelPath)) },
        testcase: {
          cases: cases.length,
          pass: got.filter((g) => g === 'pass').length,
          fail: got.filter((g) => g === 'fail').length,
          sha256: testcasePath ? sha(readFileSync(testcasePath)) : null,
        },
        projection: { sha256: sha(Buffer.from(render().text, 'utf8')) },
      }
    },
  },
  artifacts: { dir: 'rules', ext: '.md', register: { file: 'rules.json', mode: 'read' } },
  entry: { prefer: 'nested', fallback: 'flat' },
}
```

`snapshot` 的 `testcase.pass/fail` 取**实际判定结果**（`judge` 后的 `got`），不是 `expect`；`judge` 在 snapshot 内现算，因此不依赖 `checks` 先跑。

## 附录 B：空 skill 夹具（A8）

```text
tools/docgen/infra/test/fixtures/skill-kind/
├── kind.mjs                 # name:'demo'；dataDir:'jsons'；shared:null；一个类型、一个段
└── jsons/demo/{index.json,_baseline.json}
```

- `kind.mjs` 只用 `h1/para` 与 `renderBlocks`，不含 `seat/rule/agent` 字样（A6 扫描通过）。
- 测试 `extension.test.mjs`：依次调 `loadModel → renderModel → verifyModel`（同时断言 `validateModel` 别名返回同一 findings）`→ baselineCheck → gate([kind])`，全部返回；断言 `git status --porcelain tools/docgen/infra` 前后一致。

## 附录 C：M1 负例夹具（PRD §4.5 补，只进测试）

| 夹具 | 期望 |
|---|---|
| 无 label 义务 | `AssertLabelMissing` |
| 嵌套 `anyOf/allOf` | 合法（深度 ≤3）且渲染含「全部满足/以下任一」 |
| 数值算子 `countGte/gt` | 判定与渲染文案与算子表一致 |
| 空 `assert` | `Schema`（非空数组） |
| 义务文本含未转义竖线 | 渲染原样输出（无表格转义） |

## 附录 D：冻结报告文件

| 文件 | 形状 |
|---|---|
| `agents-frozen.json` | `[{ path, sha256 }]` 36 条 |
| `rule-lines.json` | `[{ rule, asserts, numbered, triggerLine, landingLine }]` 5 条 |
| `rule-cases.json` | `[{ rule, index, expect, got }]` 34 条 |
| `rule-scores.json` | `scripts/rule-baseline.mjs` 的 baseline.json 原样（1 条） |
| `projections/<id>.md` | 5 份迁移前投影副本（只读基准） |
| `check-frozen.mjs` | `--freeze` / `--force` / `--agents` / `--obligations` / `--lines` / `--cases` / `--scores` |
