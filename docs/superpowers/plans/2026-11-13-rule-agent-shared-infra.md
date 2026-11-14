# rule / agent 共用基建 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 agent 已跑通的「数据 → 类型 → 渲染 → 校验 → 基线 → 门禁」抽成 `tools/docgen/infra/`，让 rule 作为第二个 kind 接入；agent 18 席逐字节不变，rule 以冻结样本保证能力不降。

**Architecture:** 先冻结 A1–A5 证据，再按 `load → types → render → verify/baseline/artifacts` 顺序落六个 infra 模块（每个模块先写失败测试）。agent 侧只做「搬到 infra + kind 声明 + 薄门面」，18 席卡与 18 份基线不动。随后 rule kind 用 flat 数据接入（`dataDir='.'`），M2 收统一入口与 A9/A10，M3 先改 scs 再原子迁 nested，M4 把旧链整体移入 `bak_rule_workflow/`。

**Tech Stack:** Node 24 ESM、`node:test`、PowerShell 5.1（Windows）、`scs` 0.1.0。

**Spec:** `docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design.md`（v3，③ 轮互审「可进 plan」）
**Testcase:** `docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design-testcase.md`（75 条）
**Gate record:** `docs/devworkflows/20261113211416-rule-agent-shared-infra/gate-record.md`（① ② 已过）

## Global Constraints

- 分支 `feat/rule-agent-shared-infra`；只在 `feat/` 分支开发，验证通过后再合并 master。
- **A1 硬约束**：18 份 `agents/*.md` + 18 份 `jsons/*/_baseline.json` 逐字节不变；每任务后跑 `check-frozen --agents`，`bad` 必须为 0。
- **rule 冻结值**：义务 13（5/4/1/2/1）、样例 34（13/7/7/4/3）、触发/落点 5 对整行、A5 13/23 + 10 红点；不得用「重渲染再冻结」自证。
- 每任务结束必须：`node tools/docgen/builders/cli.mjs gate` 退出 0 + `node scripts/check-all.mjs` 末行 `check 全部通过`；失败即回滚本任务。
- `infra/**` 领域词 0 命中；新增 kind 不改 `infra/**`（A6）。
- 夹具一律落 `tmp/`（gitignored）；不得在仓内留下未登记产物。
- 旧 `tools/docgen/builders/rules/**` 在 M4 前保持可用、不删不改语义；新代码不得 import `bak_rule_workflow/**`。
- 提交信息前缀 `feat:` / `fix:` / `test:` / `docs:`；每任务一次提交，不推送。
- 不进 plan 的新设计：任何判据分歧回 spec §12 先裁决，本文件不新造判据。

---

## File Structure

| 文件 | 责任 | 动作 |
|---|---|---|
| `docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/check-frozen.mjs` | 冻结/比对 A1–A5，契约见 spec §8.1 | 新建 |
| `docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/check-frozen.test.mjs` | 纯比对函数单测 | 新建 |
| `docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/{agents-frozen,rule-lines,rule-cases,rule-scores}.json` + `projections/` | 冻结证据 | 运行产物 |
| `tools/docgen/infra/load.mjs` | 入口探测、id 列表、shared 展开、辅助文件 | 新建 |
| `tools/docgen/infra/types.mjs` | 类型注册与探测 | 新建 |
| `tools/docgen/infra/render.mjs` | 段装配 → `Block[]` → 文本 | 新建 |
| `tools/docgen/infra/verify.mjs` | 类型 + baseline + checks 聚合 | 新建 |
| `tools/docgen/infra/baseline.mjs` | 模型基线生成/比对 | 新建 |
| `tools/docgen/infra/artifacts.mjs` | 产物清单、逐字节、未登记扫描 | 新建 |
| `tools/docgen/infra/test/*.test.mjs` + `fixtures/skill-kind/` | 六模块单测 + 空 skill 夹具 | 新建 |
| `tools/docgen/models/agents/kind.mjs` | agent 契约声明 | 新建 |
| `tools/docgen/models/agents/verify/checks.mjs` | 现 `verify-models.mjs` 的领域校验体 | 新建 |
| `tools/docgen/models/agents/{source,verify-models}.mjs`、`render/index.mjs`、`scripts/update-baseline.mjs` | 改薄门面，导出形态不变 | 修改 |
| `tools/docgen/builders/cli.mjs` | 唯一 CLI（迁自 `builders/agents/cli.mjs`） | 新建 |
| `tools/docgen/builders/cli/{exitCodes,args}.mjs` | 退出码表与严格参数解析 | 新建 |
| `tools/docgen/builders/agents/cli.mjs` | 保留 re-export（一个版本） | 修改 |
| `tools/docgen/models/rules/kind.mjs` | rule 契约声明 | 新建 |
| `tools/docgen/models/rules/types/{index,schema}.mjs` | `RuleModel` + 18 算子/judge/check | 新建 |
| `tools/docgen/models/rules/render/body.mjs` | `renderBody` 返回 `Block[]` | 新建 |
| `tools/docgen/models/rules/verify/checks.mjs` | testcase 判定、A9 结构/预算、A10 共享片段 | 新建 |
| `tools/docgen/models/rules/test/*.test.mjs` | rule kind 单测与负例 | 新建 |
| `package.json`、`scripts/check-all.mjs` | ⑨ 段改接统一 gate，删 `check:criteria` | 修改 |
| `scripts/{check-skill-criteria,rule-baseline}.mjs`、`scripts/check-observable.test.mjs` | M4 改 import/扫描目录（清单见 spec §5.3） | 修改 |
| `skills/assertion-quality/SKILL.md`、`skills/rule-writer/references/criteria-dsl.md` | 命令改 `gate --kind rule` | 修改 |
| `tools/docgen/bak_rule_workflow/` | M4 旧链归档 | 移动 |

---

## Task 0: 开工门（分支与基线）

**Files:**
- Read: `docs/devworkflows/20261113211416-rule-agent-shared-infra/gate-record.md`

**Interfaces:**
- Consumes: 无
- Produces: 可执行后续任务的干净基线

- [ ] **Step 1: 确认分支**

Run: `git rev-parse --abbrev-ref HEAD`

Expected: `feat/rule-agent-shared-infra`；不是则停止。

- [ ] **Step 2: 确认工作树**

Run: `git status --porcelain`

Expected: 空（本 plan 与 testcase 已提交；未提交的只在 `tmp/`）。

- [ ] **Step 3: 记录开工基线**

Run: `git rev-parse HEAD`；`node scripts/check-all.mjs | Select-Object -Last 3`

Expected: 末两行含 `criteria-engine ok`、`check 全部通过`；`# tests 802` / `# pass 800` / `# fail 0`。把 HEAD 写入本任务提交说明。

---

## Task 1: M0 冻结 A1–A5

**Files:**
- Create: `docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/check-frozen.mjs`
- Create: `docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/check-frozen.test.mjs`
- Run: `docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/{agents-frozen,rule-lines,rule-cases,rule-scores}.json`、`projections/*.md`

**Interfaces:**
- Consumes: `agents/*.md`、`jsons/*/_baseline.json`、`models/rules/*.json`、`builders/rules/schema.mjs` 的 `judge`、`scripts/rule-baseline.mjs`
- Produces:
  - `compareAgents(frozen, actual) -> string[]`
  - `compareObligations(frozen, actual) -> string[]`
  - `compareLines(frozen, actual) -> string[]`
  - `compareCases(frozen, actual) -> string[]`
  - `compareScores(frozen, actual) -> string[]`
  - CLI 契约见 spec §8.1：`--freeze/--force/--agents/--obligations/--lines/--cases/--scores`，首行与 0/1/2 按表。

- [ ] **Step 1: 写失败测试**

Create `check-frozen.test.mjs`：覆盖 5 个 `compare*` 的「全等 → []」与「差一项 → 点名」；`--scores` 的 `score` 降 1 与新增红点两种失败。

- [ ] **Step 2: 跑测试确认红**

Run: `node --test docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/check-frozen.test.mjs`

Expected: 失败（函数未实现）。

- [ ] **Step 3: 实现 `--freeze`**

- 36 文件 sha256 → `agents-frozen.json`（`[{path,sha256}]`）。
- 5 份 `assert.length` + 渲染编号行数 + `^> 触发：`/`^落点：` 整行 → `rule-lines.json`。
- 用旧 `builders/rules/schema.mjs` 的 `judge` 跑 5 份 testcase → `rule-cases.json`（34 条 `{rule,index,expect,got}`）。
- 复制 5 份迁移前投影 → `projections/<id>.md`。
- 跑 `node scripts/rule-baseline.mjs --check-only --out docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline` 得 `baseline.json`，复制为 `rule-scores.json`。
- 已有冻结件且无 `--force` → exit 2。

- [ ] **Step 4: 冻结并核对**

Run:
`node docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/check-frozen.mjs --freeze`
`node docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/check-frozen.mjs --agents`
`node docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/check-frozen.mjs --obligations`
`node docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/check-frozen.mjs --lines`
`node docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/check-frozen.mjs --cases docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/rule-cases.json`

Expected 首行依次：`freeze ok`、`agents 36/36 bad 0`、`obligations 13/13 bad 0`、`lines 10/10 bad 0`、`cases 34/34 bad 0`。

- [ ] **Step 5: 提交**

`git add docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline && git commit -m "test: 冻结 rule/agent 共用基建 A1–A5 证据"`

覆盖：TC-01–17、TC-63。

---

## Task 2: `infra/load.mjs`

**Files:**
- Create: `tools/docgen/infra/load.mjs`、`tools/docgen/infra/test/load.test.mjs`

**Interfaces:**
- Produces: `dataRoot/resolveEntry/listIds/loadShared/loadModel/readAux`（签名见 spec §4.1）
- Consumes: `kind.dir`、`kind.dataDir`、`kind.shared`、`kind.expand`、`kind.entry`

- [ ] **Step 1: 写失败测试**

覆盖：nested 只认含 `index.json` 的目录；flat 排除 `_` 前缀 / `register.file` / `*.testcase.json` / `*._baseline.json`；nested+flat 并存 → `InvalidInputPath`；缺 id → `MissingComponentData`；`shared:null` 不合并；`readAux` 缺件返回 `null`。

- [ ] **Step 2: 跑测试确认红**

Run: `node --test tools/docgen/infra/test/load.test.mjs`

- [ ] **Step 3: 实现**

按 spec §4.1；排序用 `Array.prototype.sort()` 默认码元序。

- [ ] **Step 4: 跑测试与全量检查**

Run: `node --test tools/docgen/infra/test/load.test.mjs`；`node scripts/check-all.mjs | Select-Object -Last 3`

Expected: `# fail 0`；`check 全部通过`。

- [ ] **Step 5: 提交** `feat(infra): load 入口探测与展开`

覆盖：TC-53、TC-74（load 侧）。

---

## Task 3: `infra/types.mjs`

**Files:** Create `tools/docgen/infra/types.mjs`、`tools/docgen/infra/test/types.test.mjs`

**Interfaces:**
- `detect(kind, M) -> { type, findings }`；`validateModel(kind, id) -> Finding[]`
- 显式 `modelType` 分支 5 种（spec §4.2）

- [ ] **Step 1: 写失败测试**：5 分支 + 字符串 finding 归一化为 `ModelInvalid`。
- [ ] **Step 2: 跑测试确认红**：`node --test tools/docgen/infra/test/types.test.mjs`
- [ ] **Step 3: 实现**：码值不拼冒号；`TYPE_CONFLICT` message 含类型名。
- [ ] **Step 4: 验证**：测试 `# fail 0`；`check-all` 绿。
- [ ] **Step 5: 提交** `feat(infra): 类型探测与校验分发`

覆盖：TC-54。

---

## Task 4: `infra/render.mjs`

**Files:** Create `tools/docgen/infra/render.mjs`、`tools/docgen/infra/test/render.test.mjs`

**Interfaces:**
- `renderModel(kind, id) -> { type, text, lines }`；`renderText(kind, id) -> string`
- 段返回非数组 → `InvalidArgs`；`type===null` → 抛 detect 首码；不补尾换行。

- [ ] **Step 1: 写失败测试**：段返回字符串 → `InvalidArgs`；尾换行只 1 个；段序 = `layout`；`lines = text.split('\n').length`。
- [ ] **Step 2: 跑测试确认红**。
- [ ] **Step 3: 实现**：`renderBlocks` 后不拼 `\n`；位置参数 `h` 透传。
- [ ] **Step 4: 验证**：测试绿；`check-all` 绿。
- [ ] **Step 5: 提交** `feat(infra): 渲染装配驱动`

覆盖：TC-45–47。

---

## Task 5: `infra/verify.mjs` / `baseline.mjs` / `artifacts.mjs`

**Files:** Create 三个模块 + `test/{verify,baseline,artifacts}.test.mjs`

**Interfaces:**
- `verifyModel`：`type===null` 短路；file 注入只补无 file 的 finding；表外码按 `Mismatch`。
- `baselinePath/snapshot/baselineWrite/baselineCheck`：缺失或不等 → `Mismatch`（1）。
- `inventory/publishedIds/compare/unregistered/writeArtifact`：缺 register → `InvalidInputPath`（2）。

- [ ] **Step 1: 写失败测试**：TC-55/TC-56 的场景；`snapshot` 可用 `kind.baseline.snapshot`；`writeArtifact` 覆盖 agent 缺省写卡。
- [ ] **Step 2: 跑测试确认红**。
- [ ] **Step 3: 实现**。
- [ ] **Step 4: 验证**：三个测试文件 `# fail 0`；`check-all` 绿。
- [ ] **Step 5: 提交** `feat(infra): 校验、基线与产物驱动`

覆盖：TC-48/49、TC-55、TC-56。

---

## Task 6: agent kind 接入（A1 必须全绿）

**Files:**
- Create: `tools/docgen/models/agents/kind.mjs`、`models/agents/verify/checks.mjs`
- Modify: `models/agents/{source,verify-models}.mjs`、`models/agents/render/index.mjs`、`models/agents/scripts/update-baseline.mjs`、`builders/agents/components/{baseline,renderedAssets,compare}.mjs`

**Interfaces:**
- `kind = { name:'agent', dataDir:'jsons', shared:'_shared.json', expand, types, sections, layout, baseline:{fields:['must','never','predicates','records']}, artifacts:{dir:'agents',ext:'.md',register:null}, entry:{prefer:'nested',fallback:'flat'} }`
- `source.listSeats()` 仍返回 `SEAT_ORDER`，双向断言保留；`verify()` 返回键集合不变。

- [ ] **Step 1: 写回归测试**：18 席渲染 == 盘上；`verify()` 键集合与现 `verify-models.mjs` 一致。
- [ ] **Step 2: 搬领域校验**：`verify-models.mjs` 的权限/分层/边界/path/trigger 段整体移入 `verify/checks.mjs`，导出 `checks(ctx)`。
- [ ] **Step 3: 改薄门面**：`source/render/update-baseline` 内部改调 infra；CLI 旧路径保留。
- [ ] **Step 4: 验证**
Run: `node docs/reports/evaluation/rule/20261113212704-rule-four-dim-baseline/check-frozen.mjs --agents`；`node tools/docgen/models/agents/scripts/update-baseline.mjs --check --all`；`node tools/docgen/builders/cli.mjs gate`（旧入口）；`node scripts/check-all.mjs | Select-Object -Last 3`
Expected: `agents 36/36 bad 0`、`update-baseline: 18 席一致`、`agents 18/18` / `baseline 19/19`、`check 全部通过`。
- [ ] **Step 5: 提交** `feat(agents): 接入 infra 驱动`

覆盖：TC-01–04、TC-58–60。

---

## Task 7: 统一入口 `builders/cli.mjs`（agent 先行）

**Files:**
- Create: `tools/docgen/builders/cli.mjs`、`tools/docgen/builders/cli/{exitCodes,args}.mjs`
- Modify: `tools/docgen/builders/agents/cli.mjs`（re-export）、`package.json:14-19`

**Interfaces:**
- 子命令 `generate/gate/diff/baseline/check-agents/dump/policy` 旗标见 spec §6.1；严格白名单 → `InvalidArgs`（2）。
- 本任务 gate 仍走旧 rule 组件，输出 `agents 18/18` + `baseline 19/19`。

- [ ] **Step 1: 写测试**：未知旗标/缺值 → 2；`check-agents` 别名；`baseline --write/--check` 往返。
- [ ] **Step 2: 迁实现**：CLI 主体搬入 `builders/cli.mjs`；`DirtyWorkTree` 白名单保持。
- [ ] **Step 3: 验证**：现有 `builders/agents/test/*.test.mjs` 全绿；`gate` 两行计数；`check-all` 绿。
- [ ] **Step 4: 提交** `feat(cli): 收敛唯一 docgen 入口`

覆盖：TC-02、TC-23、TC-57。

---

## Task 8: 空 skill 夹具与扩展点测试（A8 前置）

**Files:** Create `tools/docgen/infra/test/fixtures/skill-kind/{kind.mjs,jsons/demo/{index.json,_baseline.json}}`、`tools/docgen/infra/test/extension.test.mjs`

- [ ] **Step 1: 写测试**：依次调 `loadModel/renderModel/verifyModel(=validateModel)/baselineCheck/gate([kind])`；`git status --porcelain tools/docgen/infra` 前后一致。
- [ ] **Step 2: 建夹具**：`kind.mjs` 只用 `h1/para/renderBlocks`，不含 `seat/rule/agent`。
- [ ] **Step 3: 验证**：`node --test tools/docgen/infra/test/extension.test.mjs` → `# fail 0`；`rg -n -i "\b(seat|rule|agent)\b" tools/docgen/infra` 0 行。
- [ ] **Step 4: 提交** `test(infra): 空 skill 扩展点`

覆盖：TC-19、TC-30–32。

---

## Task 9: M1 rule kind（flat 读）

**Files:** Create `models/rules/{kind.mjs,types/index.mjs,types/schema.mjs,render/body.mjs,verify/checks.mjs,test/*.test.mjs}`；Modify `builders/cli.mjs`（`gate --kind rule --json` 最小切片）

**Interfaces:**
- `kind.dataDir='.'`（M3 才改 `'jsons'`）；`entry={prefer:'nested',fallback:'flat'}`；`shared:null`。
- `baseline.snapshot` 用 `judge` 现算 pass/fail；`artifacts.register={file:'rules.json',mode:'read'}`。
- `gate --kind rule --json` 输出 `{kinds:{rule:{ids,cases,findings}},exit}`。

- [ ] **Step 1: 写失败测试**：5/5 渲染与 `projections/` 逐字节；13 条编号义务；34 条 cases；`type===null` 短路。
- [ ] **Step 2: 搬语义**：`builders/rules/schema.mjs` → `models/rules/types/schema.mjs`（新文件，不 import bak）；`renderBody` 改返回 `Block[]`（末尾 `blank()`）。
- [ ] **Step 3: 实现 checks**：testcase 结构/判定；A9 单条结构四件 + 100–500（registered only）。
- [ ] **Step 4: 首建 flat 基线**

Run: `node tools/docgen/builders/cli.mjs baseline --kind rule --all --write`

Expected: 生成 `models/rules/<id>._baseline.json` 5 份；`baseline --kind rule --all --check` 退出 0。
- [ ] **Step 5: 验证 A2–A5**

Run: `check-frozen --obligations`、`--lines`、`cmd /c "node tools/docgen/builders/cli.mjs gate --kind rule --json > tmp\g.json"` → `check-frozen --cases tmp/g.json`；`check-frozen --scores`。

Expected: `obligations 13/13 bad 0`、`lines 10/10 bad 0`、`cases 34/34 bad 0`、`scores 1/1 bad 0`；旧 criteria-engine 与 `npm run check` 仍绿。
- [ ] **Step 6: 提交** `feat(rule): 接入共用基建（flat）`

覆盖：TC-05–17、TC-43–52、TC-64。

---

## Task 10: M2 统一 gate 双 kind + A9/A10 + 退役 criteria-engine

**Files:** Modify `builders/cli.mjs`、`models/rules/verify/checks.mjs`、`package.json:12`、`scripts/check-all.mjs:549`、`scripts/check-observable.test.mjs:366-373`、`skills/assertion-quality/SKILL.md`、`skills/rule-writer/references/criteria-dsl.md`

- [ ] **Step 1: 写测试**：退出码矩阵（0/1/2、双 kind 同现 → 2）；`gate --json` 的 `ids` 为全量、`cases` 34；`scs --version` 预检失败 → 2 且 JSON 为 `{"kinds":{},"exit":2}`。
- [ ] **Step 2: gate 双 kind**：`verifyModel` 全模型 + artifacts 比对 + kindChecks（A9 条数/总量 + A10 共享片段，不排除目录）。
- [ ] **Step 3: 退役 criteria-engine**：删 `check:criteria`；⑨ 段改 `node tools/docgen/builders/cli.mjs gate --kind rule`；文档命令同步。
- [ ] **Step 4: 验证**

Run: `node tools/docgen/builders/cli.mjs gate`；`node scripts/check-all.mjs | Select-Object -Last 3`；`rg -n "check:criteria" package.json scripts skills docs README.md`；`rg -n -i "\b(seat|rule|agent)\b" tools/docgen/infra`

Expected: 三行计数；`check 全部通过`；rg 0 行；rg 0 行。
- [ ] **Step 5: 提交** `feat(gate): 双 kind 门禁与 A9/A10 承接`

覆盖：TC-18–42、TC-65、TC-70、TC-75。

---

## Task 11: M3 scs nested + 原子迁移 + A8 验证

**Files:** 外部 `D:\Seed\skill-common-script`（nested 读取，向后兼容）；仓内 `models/rules/kind.mjs`、`models/rules/jsons/**`、`package.json`/`scripts/check-all.mjs` 的 `--data` 指向

- [ ] **Step 1: 改 scs**：`--data` 下若有 `<id>/index.json` 则读 nested，否则回退 flat；发布后记录 `scs --version`。
- [ ] **Step 2: 原子迁移（单提交）**

在同一提交内：`git mv models/rules/<id>.json jsons/<id>/index.json`、`<id>.testcase.json → jsons/<id>/testcase.json`、`<id>._baseline.json → jsons/<id>/_baseline.json`、`rules.json → jsons/rules.json`；`kind.dataDir='jsons'`。
- [ ] **Step 3: 验证**

Run: `node tools/docgen/builders/cli.mjs gate`；`node --test tools/docgen/infra/test/extension.test.mjs`；`node scripts/check-all.mjs | Select-Object -Last 3`；`Test-Path tools/docgen/models/rules/jsons/evidence-before-conclusion/index.json`

Expected: `gate` 0；`# fail 0`；`check 全部通过`；`True`。
- [ ] **Step 4: 提交** `feat(rule): 迁 nested 数据并适配 scs`

覆盖：TC-66、TC-69。

---

## Task 12: M4 收口（旧链入 bak + 最终验收）

**Files:** 移动 `builders/rules/{schema.mjs,interpreters.mjs,rules.mjs,build.mjs,schema.test.mjs,build-dirs.test.mjs,*.md}` → `tools/docgen/bak_rule_workflow/`；改 spec §5.3 全部调用点

- [ ] **Step 1: 移旧链**

Run: `git mv tools/docgen/builders/rules tools/docgen/bak_rule_workflow`

- [ ] **Step 2: 改调用点**：`components/{baseline,renderedAssets}.mjs`、`render.test.mjs`、`check-skill-criteria.mjs(+test)`、`rule-baseline.mjs:73`、`check-observable.test.mjs`、`package.json`、`check-all.mjs`、两份 skills 文档（逐项见 spec §5.3）。
- [ ] **Step 3: 0 引用检查**

Run: `rg -n -e "builders[\\/]rules[\\/]schema" -e "builders[\\/]rules[\\/]interpreters" -e "builders[\\/]rules[\\/]rules\.mjs" -e "builders[\\/]rules[\\/]build\.mjs" -e "check:criteria" tools scripts skills package.json -g "!tools/docgen/bak_rule_workflow/**"`

Expected: 0 行。
- [ ] **Step 4: 全量验收 A1–A10**

Run: `check-frozen --agents`、`--obligations`、`--lines`、`--cases`、`--scores`；`node tools/docgen/builders/cli.mjs gate`；`node scripts/check-all.mjs | Select-Object -Last 3`

Expected: 五项 `bad 0`；`agents 18/18` / `rules 5/5` / `baseline 19/19`；`check 全部通过`。
- [ ] **Step 5: 签字与提交**

在 `gate-record.md` 追加 `②→③` 计划门行与 `③` 实现行（申报人 主 agent，签字人 reviewer-audit）后提交：`feat(rule): 收口旧链并完成共用基建`

覆盖：TC-61–63、TC-67、TC-73。

---

## Rollback

- 每任务失败：`git restore --source=<本任务开工 HEAD> --staged --worktree -- tools scripts package.json skills rules`，再 `git clean -fd -- tools/docgen/infra tools/docgen/models/rules`；`tmp/` 不处理。
- 任何 `Mismatch` / A1 `bad != 0`：立即回滚本任务，不得继续下一个。
- M4 后如需回退：`git revert <M4 提交>`；`bak_rule_workflow` 保留，不删除。
