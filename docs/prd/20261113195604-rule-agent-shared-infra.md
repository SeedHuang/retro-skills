# rule / agent 共用基建（PRD）

> 状态：草案 v0.4（2026-11-13，吸收 sdet/审计 5 轮意见；旧 rule 生产链可废弃，只保产出意图）
> 类型：**技术改造**（F1–F6 功能点集合不变）→ 按 dev-workflow 例外二免议会 #1 / #2；② 由审计签，同批附 sdet 与审计结论，落 `docs/reports/review/2026-11-13-rule-agent-shared-infra-prd-review/`
> 来源：用户 2026-11-13 指令（新分支开发、三角色小评审、抽基建而非镜像目录；允许 rule 产物变化但能力不降；**旧 rule 生产流程可摒弃，5 份现有产出作为开发样本与回归基准**）
> 关联：上一轮 `docs/prd/20261113160000-rule-agent-render-alignment.md`（只拉齐块渲染）；本轮拉齐「模型流水线」本身
> 分支：`agent`（验证通过后合并 master）

## 0 谁、什么场景、什么价值

| 项 | 内容 |
|---|---|
| 问题 | 同一仓内两套研发流水线：agent 有「数据 → 类型 → 渲染 → 校验 → 基线 → 门禁」，rule 另有一套（`builders/rules/` 同时装语义、渲染、数据访问、编排、产物）。新增一条 rule 要改第二套代码；将来 skill 无法复用 |
| 用户 | 维护 `rules/`、`agents/`、未来 `skills/` 的维护者；做 testcase 的 senior-sdet；做过程审计的 reviewer-audit |
| 依据 | 现状证据见 §10；用户 2026-11-13 指令：抽 agent 已有能力作基建、入参一致、目录同构、允许 rule 产物变化但不许能力变弱 |
| 边界 | 非目标见 §3；本轮只做 F1–F4 的实现结构合并与 F6 证明，不新增功能点 |
| 场景 | 新增/修改一条 rule；新增一席 agent；将来新增一个 skill；判断三者是否同一套方案 |
| 价值 | ① 一套流水线、一个入口、一套基线；② 新增 kind 只写插件，不改基建；③ rule 作为 skill 的最小验证场景 |

## 0.1 交付流程（沿用 F 节点）

```text
[F1 共享渲染/流水线] → [F2 类型与校验] → [F3 CLI / gate] → [F4 基线]
                                   └→ [F6 质量不降]
[F5 共享外壳] 仍不做（见上一轮 PRD §9.2）
```

## 1 背景：两套流水线的六处重复

| # | 环节 | agent 现状 | rule 现状 | 重复后果 |
|---|---|---|---|---|
| 1 | 加载 | `models/agents/source.mjs:13-51`（`SEAT_ORDER` + `jsons/<seat>/index.json`） | `builders/rules/rules.mjs:17-41`（平铺 `<id>.json` + `rules.json`） | 两份读盘与命名规则 |
| 2 | 类型 | `models/agents/types/index.mjs:6-15` + `verify-models.mjs:95-139` | `builders/rules/schema.mjs`（`check/judge`） | 两套类型/校验入口 |
| 3 | 渲染 | `models/agents/render/index.mjs:8-41`（段注册 + `renderBlocks`） | `builders/rules/interpreters.mjs:10-38`（`renderBody`） | 两套模板装配 |
| 4 | 基线 | `jsons/<seat>/_baseline.json` + `scripts/update-baseline.mjs:30-53` | 无（靠 testcase + 投影字节） | 基线语义不一致 |
| 5 | 门禁 | `builders/agents/cli.mjs:159-170`（gate / diff / baseline） | `builders/rules/build.mjs:25-60` + `scs check criteria-engine` | 两个入口、两套退出码 |
| 6 | 目录 | `models/agents/` 分层清晰；`builders/agents/` 只做编排 | `builders/rules/` 三合一（模型层 + 编排 + 产物） | 结构上看不出是同一方案 |

## 2 目标（沿用 F1–F6）

| # | 功能点（不变） | 本轮做什么 | 与上一轮判据的关系 |
|---|---|---|---|
| F1 | 共享渲染 | 从 agent 抽出**渲染驱动**（段注册 → `Block[]` → 文本），rule 与 agent 共用；差异段实现各自目录 | 上一轮只抽块 IR；本轮抽驱动 |
| F2 | 类型与校验 | 抽出**类型驱动**（`matches` / `validate` / `fields` 注册表），`RuleModel` 作为第二个类型接入；rule 校验按新模型重写，**旧 `schema/interpreters/build` 不再是约束** | 上一轮只加门面；本轮进门面表并重写 |
| F3 | CLI / gate | 收敛为**一个入口**：`generate / gate / diff / baseline --kind agent\|rule`（skill 只留测试用空插件，不开 CLI kind）；**退役 `scs check criteria-engine` 这条 rule 专用门禁**，由统一 gate 承接 | 上一轮补缺口；本轮合并入口 |
| F4 | 基线 | 抽出**基线驱动**（冻结字段由类型声明）；rule 首次纳入同一套基线机制 | 上一轮只补证据；本轮机制合并 |
| F5 | 共享外壳 | 仍不做 | 不变 |
| F6 | 质量不降 | agent 18 席逐字节不变；rule 按 §5 冻结基线不降 | 不变 |

> **技改范围声明**：F3/F4 的判据由「补缺口 / 补证据」深化为「机制合并 + 旧门禁退役」，属实现深化，不新增用户可见功能；规则产出的约束力由 §5 守住。若审计判定超出例外二，则本 PRD 退回 ① 由用户重签，不得事后追认。
>
> **旧流程处置（收口时移入 bak）**：M4 收口时把旧生产链整体移到 `tools/docgen/bak_rule_workflow/`（`schema.mjs`、`interpreters.mjs`、`rules.mjs`、`build.mjs` 及其专用测试 `schema.test.mjs`、`build-dirs.test.mjs`），**保留可查、不删除**。同批必须改的调用点：`tools/docgen/builders/agents/components/{baseline,renderedAssets}.mjs`、`tools/docgen/builders/agents/test/rule-render.test.mjs`、`tools/docgen/render/render.test.mjs`、`scripts/{check-skill-criteria,rule-baseline,check-observable.test}.mjs`、`package.json:12`、`scripts/check-all.mjs:549`、`skills/rule-writer/references/criteria-dsl.md:128`。移动前必须以 A1–A10 全绿为前提；移动后按 §7 M4 的多 `-e` 命令检查新代码引用为 0。5 份现有产出作为开发样本与回归基准保留。

## 3 非目标

- 不合并 `AgentModel` 与 `RuleModel` 的领域字段；只合并流水线，不合并模型。
- **不要求旧实现逐字节等价**：旧 rule 生产链可删除，只要求 5 份样本的意图、执行力、约束力不降（§5 A2–A5）。
- 不改 rule 评分口径；不激活 `rules.json` 之外的 4 条 dormant rule。
- 不实现 skill kind（无 CLI 入口、无数据目录），只用空插件验证扩展点。
- 不做四维评分。
- 不允许 agent 产物变化（18 席卡逐字节）；rule 产物允许变化，但受 §5 约束。
- 不改 `docs/**` 历史归档。

## 4 基建边界与统一入参（本轮核心）

### 4.1 基建模块（从 agent 抽，两个 kind 共用）

| 模块 | 抽自 | 职责 |
|---|---|---|
| `infra/load.mjs` | `models/agents/source.mjs` | 按 kind 列 id、读 `<id>/index.json`、读 `_shared.json`、展开继承 |
| `infra/types.mjs` | `models/agents/types/index.mjs` | 类型注册与探测；`validate` 分发 |
| `infra/render.mjs` | `models/agents/render/index.mjs` | 段注册表 → `Block[]` → `renderBlocks`；返回 `{type,text,lines}` |
| `infra/verify.mjs` | `models/agents/verify-models.mjs` | `expand → detectType → validate → findings` 驱动 |
| `infra/baseline.mjs` | `models/agents/scripts/update-baseline.mjs` | 基线生成/比对；冻结字段由类型声明 |
| `infra/artifacts.mjs` | `components/{renderedAssets,baseline,compare}.mjs` | 产物清单、逐字节比对、漂移码 |
| `builders/cli.mjs` | `builders/agents/cli.mjs` | 唯一 CLI，按 `--kind` 分派 |

### 4.2 统一入参契约（第 1 轮评审后定死）

```js
// tools/docgen/models/<kind>/kind.mjs
export const kind = {
  name: 'rule',                                  // 字符串，与目录名一致
  dataDir: 'jsons',                              // 相对本 kind 目录
  shared: '_shared.json',                        // string | null；null = 无共享层，load 不合并
  types: [RuleModel],                            // 类型类：static typeName / matches(m) / validate(m) / fields
  sections: { body: renderBody },                // fn(M, shared, h) => Block[]（必须返回块，不返回 string）
  layout: (typeName) => ['body'],                // 函数：类型名 → 段序数组
  baseline: { fields: ['rule', 'testcase'] },    // 冻结字段名，由 infra 落 `<id>/_baseline.json`
  artifacts: { dir: 'rules', ext: '.md', register: { file: 'rules.json', mode: 'read' } },
  entry: { prefer: 'nested', fallback: 'flat' }, // scs 兼容：先找 `<id>/index.json`，再退回 `<id>.json`
}
```

基建侧签名固定，两个 kind 调用方式完全相同：

```js
loadModel(kind, id) → M
renderModel(kind, id) → { type, text, lines }
validateModel(kind, id) → Finding[]
baselineCheck(kind, id) → Finding[]
gate(kinds?) → Drift[]   // Drift = { code, path }
```

**可机判约束**：`infra/**` 内出现 `seat` / `rule` / `agent` 等领域词 = 0 命中；新增 kind 不改 `infra/**`。

### 4.3 目标目录结构（同名同层，允许增删文件）

```text
tools/docgen/
├── infra/                     # 唯一基建
├── models/
│   ├── agents/
│   │   ├── kind.mjs
│   │   ├── jsons/<seat>/{index,_baseline}.json + _shared.json
│   │   ├── types/ render/ verify/
│   │   ├── policy/ templates/     # agent 独有（允许只在一边存在）
│   │   └── test/
│   └── rules/
│       ├── kind.mjs
│       ├── jsons/<id>/{index,testcase,_baseline}.json
│       ├── types/ render/ verify/ # rule 独有实现（18 算子、§4.1）
│       └── test/
└── builders/cli.mjs
```

### 4.4 退出码真值表（第 1 轮评审补充）

| 情形 | 退出码 |
|---|---|
| 全部 kind 无漂移 | 0 |
| 任一 kind 漂移 / Mismatch / 校验 finding | 1 |
| 参数错误、未知 kind、缺 `rules.json` / 数据目录、scs 不可用 | 2 |
| 多 kind 同时出现 1 与 2 | 2（环境错优先） |

### 4.5 开发样本（5 条现有 rule，只作 fixtures 与回归基准）

| 样本 | 现有产出 | 用途 |
|---|---|---|
| `import-guard` | `builders/rules/import-guard.md` | 验证「真实验证 + import 不丢」类义务 |
| `evidence-before-conclusion` | `builders/rules/evidence-before-conclusion.md` + `rules/evidence-before-conclusion.md` | 唯一 registered 样本；验证触发/落点/锚义务 |
| `no-git-write` | `builders/rules/no-git-write.md` | 验证禁止清单类义务 |
| `no-unverified-number` | `builders/rules/no-unverified-number.md` | 验证「取数命令 + 命令形态」类义务 |
| `observable-criteria` | `builders/rules/observable-criteria.md` | 验证「运行命令取退出码」类义务 |

样本的 `testcase` 一并作为行为基准（A4）；样本不新增、不删除，迁移后供新规则的作者当模板参考。

**M1 另需补的负例夹具**（不成规则、只进测试）：无 label 义务、嵌套 `anyOf/allOf`、数值算子（`countGte/gt`）、空 `assert`、含未转义 `|` 的义务文本。

## 5 验收（rule 允许变，但能力不降；全部可机判）

**冻结方式**：M0 开工前（**删除旧链之前**），把迁移前状态写入 `docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/`，后续一律与冻结值比对，不做自证。

- A4 取数：用旧 `judge` 对 5 份 testcase 逐条重算，落 `rule-cases.json`（`{rule,index,expect,got}`）。
- A5 取数：`scs check rules --root . --terms tools/docgen/models/rules/vocab/observable-terms.json --annotations tools/quality/.inspector-annotations.json --json`，落 `rule-scores.json`；范围仅 registered 投影（当前 1 条），4 条 dormant 标 N/A。
- A1 取数：`sha256` 36 个文件（`agents/*.md` + `jsons/*/_baseline.json`），落 `agents-frozen.json`。

| # | 判据 | 可执行检查 | 负例 |
|---|---|---|---|
| A1 | agent 18 席与 18 份基线逐字节不变 | 冻结 36 个文件 sha256（`agents/*.md` + `jsons/*/_baseline.json`），迁移后逐项比对；`gate` 输出 `agents 18/18` | 改任一卡 1 字节 → 红 |
| A2 | rule 义务不丢 | 渲染出的义务条数 = 冻结值（迁移前每条规则实际渲染的编号义务数）；每条以编号开头 | 删一条义务数据后重渲染，条数 -1 |
| A3 | rule 触发与落点不丢 | 触发行与落点行**整行精确相等**（不做子串匹配） | 改落点 1 字 → 红 |
| A4 | rule 判定不变 | 冻结 34 条 `{rule, index, expect, got}`；迁移后由新 gate 的 `--kind rule --json` 重算同一结构并逐条比对 | 任一 `got` 变化 → 红 |
| A5 | rule 质量不降 | 冻结 per-rule 分数与 `(rule, criterion)` 红点集合；迁移后分数 ≥、红点集合 ⊆ 冻结集合 | 新增任一红点 → 红 |
| A6 | 单轮子（结构） | `infra/**` 领域词 0 命中；挂载空 skill 插件后 `git status --porcelain infra/` 为空（含未跟踪文件） | 在 infra 里加 `if (kind==='rule')` → 红 |
| A7 | 单轮子（入口） | `gate` 同时覆盖两个 kind；含 registered 投影漂移检查（渲染 vs 盘上字节，承接 `RuleProjectionDrift`）；退出码按 §4.4 真值表逐格断言 | 双 kind 同时漂移却返回 0 → 红 |
| A8 | 扩展点 | 空 skill 插件（types/sections 最小实现）能跑通 `loadModel/renderModel/validateModel/baselineCheck/gate` 五函数且不改 infra | 新增 kind 需要改 infra → 红 |
| A9 | 结构闸 + 预算闸（承接 criteria-engine） | **范围 = registered 投影（与 A5 同，当前 1 条）**，须含「触发 / 义务 / 例外或禁止 / 判定动作」四件；非空白字符在 min–max、条数与总量不超预算（沿用 `RuleStructureIncomplete` / `RuleOverBudget` / `RuleUnderBudget` / `RuleCountOverBudget` / `RuleTotalOverBudget` 语义）；dormant 样本不判结构闸 | 删「触发」或超预算 → 红 |
| A10 | 共享片段复制（承接 criteria-engine） | 承接面 = `skills/**` 与 `tools/docgen/**`（与 `package.json:12` 的 `--surface` 一致），不得出现 `sharedPhrases` 中的片段（沿用 `SharedPhraseCopy`） | 复制一条共享短语到承接面 → 红 |

## 6 权责（三角色，禁止自签）

| 段 | 产物 | 申报人 | 签字人 |
|---|---|---|---|
| ① | PRD | 主 agent | 用户（本轮指令「技改、不用大 review」） |
| ② | spec + testcase | 主 agent（spec）、senior-sdet（testcase） | reviewer-audit |
| ②→③ | plan | 主 agent | reviewer-audit |
| ③ | 实现 | 主 agent | reviewer-audit |
| ④ | 质量 | 主 agent | senior-sdet |
| ⑤ | 交付 | 主 agent | 用户 |

## 7 里程碑

| 里程碑 | 内容 | 出口 |
|---|---|---|
| M0 | 冻结基线 + 抽 `infra/`，agent 改调 | A1 + `npm run check` 绿 |
| M1 | rule 接入（kind + 数据 + 类型 + 渲染 + 校验） | A2–A5 |
| M2 | 统一 gate / CLI / 基线；退役 criteria-engine 的 rule 专用用法 | A6 + A7 + A9 + A10 |
| M3 | scs 适配 + skill 空插件验证 | A8 + `npm run check` 绿 |
| M4 | **收口把旧生产链移入 `tools/docgen/bak_rule_workflow/`**（不删除）；`package.json:12`、`check-all.mjs:549` 改接统一 gate | A1–A10 全绿 + 移后 `npm run check` 绿 + `rg -n -e "builders[\\/]rules[\\/]schema" -e "builders[\\/]rules[\\/]interpreters" -e "builders[\\/]rules[\\/]rules\.mjs" -e "builders[\\/]rules[\\/]build\.mjs" -e "check:criteria" tools scripts skills package.json` 对新代码 0 命中（备份目录自身除外） |

## 8 风险与回滚

| 风险 | 处置 |
|---|---|
| 抽 infra 改动 18 席流水线 | 每步 `gate` + A1 冻结 sha 比对；失败即回滚该步 |
| rule 产物变化导致约束力下降 | A2–A5 逐条断言；不通过不合并 |
| `scs` 平铺数据契约 | 优先 `<id>/index.json`、回退平铺；改 `D:\Seed\skill-common-script`，向后兼容 |
| scs 发布顺序 | 先发 scs（旧版仍可读平铺），再改仓内 `--data` 指向；`npm run check` 依赖全局 scs（`check-all.mjs:549-552`），版本不一致即红 |
| 投影换落点的两个消费者 | `package.json:12` 与 `check-all.mjs:549` 必须同批改；漏改即 ⑨ 段红 |
| 双轨期误用旧入口 | M2 起旧入口只保留 `--kind rule` 适配；M4 移入 `bak_rule_workflow` 后新代码引用须为 0，A1–A10 必须全绿 |
| 退役 criteria-engine 造成门禁变弱 | 替换门禁必须覆盖它的 5 类闸：testcase 判定、投影漂移、结构四件、分层预算、共享片段复制（`check-criteria-engine.ts:78-86`、`:182-194`、`:218-220`、`:223-234`）；对应 A2–A5 + A7 + A9 + A10；`package.json:12` 与 `check-all.mjs:549` 同批改，漏改即 ⑨ 段红 |
| 文档仍引用退役命令 | `skills/assertion-quality/SKILL.md:60` 等引用 `npm run check:criteria` 的文档，M2 同批改为新 gate 命令，并用 `rg "check:criteria" skills docs README.md` 证明 0 命中 |
| 冻结基线被重生成覆盖 | 冻结值只写不覆盖；比对命令只读 |

## 9 开放问题（随 spec 收口）

1. `scs` 嵌套读取的探测顺序与错误码（`entry.prefer/fallback` 的具体实现）。
2. 5 份内部投影是否取消、改为实时渲染比对。
3. rule `_baseline.json` 冻结字段取几项：`rule` 原文 / `testcase` 判定摘要 / 投影 sha。
4. `infra` 物理位置：`tools/docgen/infra/`（默认）还是 `tools/docgen/models/_infra/`。

## 10 现状证据（可核锚）

- agent 加载/席序：`tools/docgen/models/agents/source.mjs:13-51`
- agent 类型：`tools/docgen/models/agents/types/index.mjs:6-15`、`types/derived.mjs:6-33`
- agent 校验：`tools/docgen/models/agents/verify-models.mjs:95-139`
- agent 渲染：`tools/docgen/models/agents/render/index.mjs:8-41`
- agent 基线：`tools/docgen/models/agents/scripts/update-baseline.mjs:30-53`
- rule 加载/编排：`tools/docgen/builders/rules/rules.mjs:17-41`、`build.mjs:25-60`
- rule 语义：`tools/docgen/builders/rules/schema.mjs:20-56`（18 算子）、`:345-353`（testcase）
- rule 渲染：`tools/docgen/builders/rules/interpreters.mjs:10-38`
- rule 投影：`tools/docgen/builders/rules/*.md`（5 份）+ `rules/evidence-before-conclusion.md`
- 门禁：`tools/docgen/builders/agents/cli.mjs:159-170`、`scripts/check-all.mjs:549`
- scs 平铺契约：`D:\Seed\skill-common-script\src\commands\check-criteria-engine.ts:52`、`:132`

## 11 评审记录

| 轮 | 角色 | 结论 | 落点 |
|---|---|---|---|
| 1 | senior-sdet | 需先修（4 P0 / 4 P1） | `docs/reports/review/2026-11-13-rule-agent-shared-infra-prd-review/sdet.md` |
| 1 | reviewer-audit | 需先修（2 P0 / 5 P1） | `docs/reports/review/2026-11-13-rule-agent-shared-infra-prd-review/audit.md` |
| 2 | senior-sdet | 可进 spec（S1–S8 全闭合；A6 改 `git status`、A8 补 baseline/gate 已吸收） | 同目录 `sdet.md`（第 2 轮） |
| 2 | reviewer-audit | 可进 spec（A1–A7 全闭合） | 同目录 `audit.md`（第 2 轮） |
| 3 | senior-sdet / reviewer-audit | 仍需修（A4/A5 取数命令、§4.5 负例、§8 门禁承接清单） | 同目录（第 3 轮） |
| 4 | senior-sdet / reviewer-audit | 仍需修（A9 范围、A10 承接面、A7 投影漂移） | 同目录（第 4 轮） |
| 5 | senior-sdet / reviewer-audit | **可进 spec**（A4/A7/A9/A10 全闭合） | 同目录（第 5 轮） |
| 6 | senior-sdet / reviewer-audit | **可**（M4 收口改「移入 bak」；A10 承接面、调用点清单、rg 正则均闭合） | 同目录（第 6 轮） |
