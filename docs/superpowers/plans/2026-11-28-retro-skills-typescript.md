# retro-skills TypeScript 化 · 实现计划

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `src/review-ledger/**`、`src/execution-matrix/` 整链（除 `check-agent`）、`check-case-assert.ts`、`check-quotes.ts`、`assert-pure-move.ts`、`scaffold-seat.ts`、`specTestCaseGate.ts` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> **Spec:** `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md`
> **Testcase:** `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design-testcase.md`（40 条，TC-001…TC-040）
> **Rounds:** 3（互审已收敛：SDET 结论「无阻断分歧」）
> **依据**：spec 的 S1–S8 状态机与 AC-1…AC-15；本文只拆施工步骤
> **适用范围**：`d:\Seed\retro-skills` 的 `src/**`（177 个 `.mjs` / 1 个 `.ts`）、`tsconfig*.json`、`scripts/check-all.mjs` ① ② ④ 段、`scripts/**` 引用面、`package.json` 的 18 处 `node src/…mjs`、`skills`/`data` 的路径引用
> **回答目标**：把 spec 的 S1–S8 拆成可逐条执行、每步可判、可回滚的施工步骤；回答「先做什么、每步怎么验证、坏了怎么退」
> **不适用**：`scripts/**` 转 TS；任何 CLI 行为变更

## 全局约束

| 编号 | 约束 |
|---|---|
| G-1 | 每步结束必须 `npm run check` 末行 `check 全部通过`；不绿不进下一步 |
| G-2 | 单批 ≤60 个改动文件；批次与 spec §4 的 S1–S8 一一对应（**8 批**）；docgen 的 113 个在 T1a–T1c 内按子目录再切（models/agents、models/rules、builders/agents、builders 根、infra+render） |
| G-3 | 不转 `scripts/**`（`mjs ≥ 115`、`ts = 0`）；不改 CLI 参数/退出码/文案 |
| G-4 | 禁止 `@ts-nocheck` / `as any` 造绿；只加类型不改逻辑 |
| G-5 | 每批单独提交，回滚 = `git revert <该批>`；`output/`、`dist/` 被 gitignore，回滚后须单独复比生成物 |
| G-6 | 依赖镜像与网络：安装用 `--registry=https://registry.npmjs.org`；不新增 devDependency |
| G-7 | **批次闭环**：每批 = 被转文件 + **指向它们的说明符**（`scripts/**` 的 import / 裸路径、`package.json` 的 scripts、`skills`/`data` 的路径键）。importer 自身不转，但说明符必须同批改 `.ts`；S8 只做终态复查 |
| G-8 | **提交信息约定**：每批提交信息必须含状态名 `S<n>`（如 `refactor(S2): docgen/models 转 TS`），否则 TC-032 的批名判据无从核 |

## 依赖顺序

```text
T0 护栏（必须先做，其余全部依赖它）
  → T1a docgen/models → T1b docgen/builders → T1c docgen/infra
    → T2a exec-matrix + review-ledger → T2b observation-check → T2c eval-repro
      → T3 根级 + 引用面（scripts 39 import / 17 裸路径 + package.json 18 处 + skills 8 + data 7）
        → T4 收口与终态断言
```

---

## Task T0：护栏（对应 spec S1、AC-2/3/11/12/14）

**Files**
- Create: `data/ts-baseline.json`（7 键：`outputSha256` 19 条 + `tests` + `testFiles` + `sweepHits` + `asAnyCount` + `sampledAt` + `dataMjsAllowlist` 4 条）
- Create: `data/ts-migration-budget.json`（批次 → 允许剩余 `.mjs` 上限，S0 起步 177）
- Modify: `tsconfig.json`（`verbatimModuleSyntax`、`allowImportingTsExtensions`）
- Modify: `tsconfig.build.json`（`rewriteRelativeImportExtensions`，或降级 `emitDeclarationOnly`）
- Modify: `scripts/check-all.mjs`（① 接 `tsc --listFiles` + budget 守卫；② glob 双后缀 + 测试数 ≥80；④ `SRC_EXT` 加 `ts`）
- Modify: `scripts/common/checks/check-markdown-generation.mjs`（遍历扩展名加 `.ts`）
- Modify: `package.json`（`engines.node` → `>=22.18`）

**Steps**
- [ ] 1. 采样基线：写 `data/ts-baseline.json`，键齐全 = `sampledAt` / `tests` / `testFiles` / `asAnyCount` / `sweepHits` / `outputSha256`（19 条）/ `dataMjsAllowlist`（4 条），共 **7 键**
- [ ] 2. 写 `data/ts-migration-budget.json`：`current: "S1"` + `batches`，首批上限 177；**每批必须同时更新 `current` 与该批上限**（只改上限不改 current 会让守卫永远比 S1，AC-12 失效）
- [ ] 3. ① 段接 `tsc`：调用形态定死为 `spawnSync(process.execPath, [join(REPO,'node_modules','typescript','bin','tsc'), '--noEmit', '--listFiles'])`；三种情形判红（spawn error / status null / `src` 文件数为 0）
- [ ] 4. ① 段加 budget 守卫：`src/**/*.mjs` 计数 > 当期上限 → 红；budget 文件缺失 → 红
- [ ] 5. ② 段 glob 改 `['**/*.test.mjs','**/*.test.ts']`，**打印「`src/` 下的测试文件数」**（口径必须与 `data/ts-baseline.json` 的 `testFiles` 一致，即只数 `src/**`；不要打印全仓 glob 数，否则 scripts 侧的测试文件会让 AC-15 的增量判据恒偏），并加「该数 ≥ 80」断言
- [ ] 6. ④ 段 `SRC_EXT` 加 `ts`；`markdown-generation` 遍历加 `.ts`
- [ ] 7. `engines.node` → `>=22.18`；跑 `node src/index.ts` 验证直跑 `.ts` 可用
- [ ] 8. 验 A-9：`npm run build` 后检查 `dist/` 里相对说明符已重写为 `.js`（不通过则改 `emitDeclarationOnly` 并记录）

**完成判据**：注入 `const x: number = 'a'` → `npm run check` 红；删 budget → 红；删一个测试文件 → 红；写带 BOM 的 `.ts` → 红；恢复后全绿。
**验证命令**：`npm run check`；`npm run typecheck`；`node src/index.ts`
**风险 / 回滚**：① 段新增两段若误红，先 `git revert` 本批；`tsc` 耗时记入 plan 备注（spec R-2）

---

## Task T1a：docgen/models（spec S2）

**Files**：`src/docgen/models/**`（含 `agents/kind.mjs`、`rules/kind.mjs`、各 `render/*.mjs`、`test/*.test.mjs`）
**Steps**
- [ ] 1. 把该子树的 `.mjs` 与 `.test.mjs` 改名为 `.ts` / `.test.ts`，补类型（禁 `any` 兜底）
- [ ] 2. 同批改说明符：**该子树内互相引用**（入向，如 agents↔rules 之间），以及 **`scripts`/`builders` 指向本子树的入向引用**（builder→models 14 行、scripts→models 14 处/10 文件）；**[出向]** 指向 `infra` / 上级 `builders` 的说明符留到 T1c 改，不在本批动
- [ ] 3. 更新 budget（上限 + `current`）；`npm run check`
- [ ] 4. 按 G-8 提交该批（提交信息含 `S2`）

**完成判据**：`(Get-ChildItem src/docgen/models -Recurse -Filter *.mjs).Count` = 0；`check` 绿；`output` 19 份 sha256 不变。
**验证命令**：`npm run typecheck`；`npm run check`；sha256 复比脚本
**风险 / 回滚**：类型补不进去（如循环依赖）→ 拆更小批；`git revert` 该批

---

## Task T1b：docgen/builders（spec S3）

**Files**：`src/docgen/builders/**`（含 `cli.mjs` → `cli.ts`、`agents/test/**`、`support/card-fixtures.mjs`）
**Steps**
- [ ] 1. 同 T1a 的转名与补类型
- [ ] 2. 同批改正则/字面量里的 `.mjs`（如 `check-plan.test.ts` 的静态断言、`card-fixtures.mjs` 的复制清单）
- [ ] 3. `node src/docgen/builders/cli.ts generate --kind agent --check` 必须 exit 0
- [ ] 4. budget 更新 + `npm run check` + 提交

**完成判据**：该子树 `.mjs` = 0；直跑 `.ts` 可用（AC-6）；`check` 绿。
**验证命令**：`node src/docgen/builders/cli.ts generate --kind agent --check`；`npm run check`
**风险 / 回滚**：`spawnSync` 里裸路径字面量漏改 → ENOENT 即红；同批补

---

## Task T1c：docgen/infra + docgen/render（spec S4）

**Files**：`src/docgen/infra/**`（含 `artifacts.mjs`、`render.mjs`、`test/fixtures/**`）+ `src/docgen/render/**`（`render.test.mjs`、`view.test.mjs`，**不属于 models/builders/infra 三层，必须单列**，否则 `docgen` 113 个里剩 2 个漏转）
**Steps**
- [ ] 1. 转名补类型；`test/fixtures/skill-kind/kind.mjs` 同批转
- [ ] 2. 同批改 importer 说明符：`src` 内指向 `infra/` 的 **19 行**（models 11 行如 `models/agents/source.mjs:7`、builders 8 行如 `builders/cli.mjs:22`；`render/render.test.mjs:7` 在本批内一并改）。漏改会让 `check-all.mjs` 裸路径起 `builders/agents/cli.mjs` 的第一跳 ENOENT，「check 绿」不可达
- [ ] 3. 更新 budget（上限 + `current`）+ `npm run check` + 按 G-8 提交（信息含 `S4`）

**完成判据**：该子树 `.mjs` = 0；`check` 绿；生成物哈希不变。

---

## Task T2a：execution-matrix + review-ledger（spec S5）

**Files**：`src/execution-matrix/**`（14）+ `src/review-ledger/**`（15）
**Steps**
- [ ] 1. 转名补类型（两域各 ≤60 个改动文件，可合为一批）
- [ ] 2. 同批改 importer 说明符：**`scripts/check-all.mjs` 的 4 行（`:19,20,26,27`，只指向 execution-matrix）** + 域内测试对 `markdown-rows` 的引用。注意 `:32,33` 指向 observation-check，**不得提前改**（否则 T2b 还没转的文件被指成 `.ts`，本批 check 必红）
- [ ] 3. budget 更新（含 `current`）+ `npm run check` + 按 G-8 提交

**完成判据**：两子树 `.mjs` = 0；`check` 绿；`[execution-matrix]` 段输出与迁移前一致。

---

## Task T2b：observation-check（spec S6）

**Files**：`src/observation-check/**`（28，含 `card-exempt.mjs`、`checks.mjs`、多份 `.test.mjs`）
**Steps**
- [ ] 1. 转名补类型（28 个）
- [ ] 2. 同批改 importer 说明符：**`scripts/check-all.mjs` 的 2 行（`:32,33`，只指向 observation-check）** + 域内测试引用
- [ ] 3. `card-exempt.test.ts` 里的 `CARD_DIR` 字面量与 `baseline.test.ts` 的 A05 静态红线同批复核
- [ ] 4. budget 更新（含 `current`）+ `npm run check` + 按 G-8 提交

**完成判据**：该子树 `.mjs` = 0；`[observable]` 段输出与迁移前一致；`check` 绿。

---

## Task T2c：eval-repro（spec S7）

**Files**：`src/eval-repro/**`（6）
**Steps**
- [ ] 1. 转名补类型；budget 更新 + `npm run check` + 提交

**完成判据**：该子树 `.mjs` = 0；`check` 绿。

---

## Task T3：根级与引用面（spec S8、AC-9/AC-13）

**Files**
- Modify: `src/layout.mjs` → `src/layout.ts`
- Modify: `src/index.ts`（补齐各域导出）
- Modify: `scripts/**`：39 条 import（20 个文件）+ 17 行裸路径字面量
- Modify: `package.json`：**18 处 `node src/…mjs`**（`agents:check`、`baseline:check`、`measure:ledger` 等，漏改则这些 npm 命令全断）
- Modify: `skills/**/*.md`：8 处 `node src/…mjs` 命令
- Modify: `data/**`：11 处命中里的 **7 处真路径键**（另 4 处是用例数据，不得改，逐条登记）

**Steps**
- [ ] 1. `layout.mjs` → `layout.ts`；`index.ts` 补导出，`npm run typecheck`
- [ ] 2. 改 `scripts` 的 39 条 import 与 17 行裸路径；改 `package.json` 的 18 处 `node src/…mjs`；`rg` 两条断言均 0 命中
- [ ] 3. 改 `skills` 8 处命令、`data` 的 **7 处真路径键**（另 4 处：2 负数用例输入、2 答案键命令串，**不得改**，逐条登记）；`scope-sweep` 命中数 ≥ `data/ts-baseline.json` 的 `sweepHits`
- [ ] 4. budget 上限置 0 + `npm run check` + 提交

**完成判据**：AC-1 / AC-9 / AC-13 全绿；`check` 绿。
**验证命令**：`rg -n "from '[^']*\.\./src/[^']*\.mjs'" scripts`；`rg -n "['\"]src/[^'\"]*\.mjs['\"]" scripts`；`node scripts/dev-workflow/checks/scope-sweep.mjs --json`
**风险 / 回滚**：引用面漏改会让子进程 ENOENT；`git revert` 该批

---

## Task T4：收口（spec 终态）

**Files**
- Modify: `scripts/check-all.mjs`（终态断言常驻：`src/**/*.mjs` = 0）
- Modify: `data/ts-migration-budget.json`（终态上限 0 固化）
- Modify: `docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md` 或 PRD 指针（把「已落地」写回文档）
- Delete（可选）：`tsconfig.build.json` 若 A-9 判定无效

**Steps**
- [ ] 1. 终态断言写成常驻（不依赖 budget 文件）
- [ ] 2. 跑全量验收：`npm run check`、`npm run typecheck`、`npm run build`、`node src/docgen/builders/cli.ts generate --check`
- [ ] 3. 生成物 sha256 与基线复比、`scope-sweep` 命中数复比
- [ ] 4. 更新文档指针（旧 PRD P4-1 标「已由本计划承接并落地」）

**完成判据**：AC-1…AC-15 全绿；`# tests` ≥ 1584；`check` 末行 `check 全部通过`。
**风险 / 回滚**：收口批只动门禁与文档，回滚成本低

---

## 验证命令总表

| 用途 | 命令 |
|---|---|
| 全仓门禁 | `npm run check` |
| 类型检查 | `npm run typecheck` |
| 直跑 `.ts` | `node src/docgen/builders/cli.ts generate --kind agent --check` |
| 终态计数 | `(Get-ChildItem src -Recurse -Filter *.mjs -File).Count` |
| 引用面 | `rg -n "from '[^']*\.\./src/[^']*\.mjs'" scripts`；`rg -n "['\"]src/[^'\"]*\.mjs['\"]" scripts` |
| 生成物复比 | 对 `output/**/*.md` 求 sha256 与 `data/ts-baseline.json` 比对 |
| 范围守卫 | `node scripts/dev-workflow/checks/scope-sweep.mjs --json` |

---

## 附录 A：AC → Task 映射

| AC | 由哪个 Task 落地 | testcase 对应用例 |
|---|---|---|
| AC-1 `.mjs` = 0 | T0（预算守卫）→ T1a–T2c（逐批减）→ T4（终态断言） | TC-001、TC-003、TC-004 |
| AC-2 类型检查覆盖 | T0（tsconfig + ① 段） | TC-006、TC-007、TC-008 |
| AC-3 门禁负例 | T0 | TC-013、TC-014、TC-015 |
| AC-4 全仓绿/用例不降 | 全部批次 | TC-016、TC-017、TC-026 |
| AC-5 生成物零漂移 | T0（基线）、每批复比 | TC-018、TC-019 |
| AC-6 直跑 `.ts` | T1b | TC-020 |
| AC-7 无作弊绿 | T0（基线 `asAnyCount`）、每批复核 | TC-012 |
| AC-8 `scripts` 未转 | 全程 | TC-002 |
| AC-9 引用面 | T3 | TC-021、TC-022、TC-023 |
| AC-10 可回滚 | 每批提交 + T4 复查 | TC-029、TC-030 |
| AC-11 测试发现面 | T0 | TC-038 |
| AC-12 批次预算 | T0 | TC-037 |
| AC-13 skills/data 引用 | T3 | TC-025 |
| AC-14 无新工具链 | 全程（不装包） | TC-039 |
| AC-15 逐文件被查到 | 每批 | TC-040 |

---

## 附录 B：依赖闭包批次表（2026-11-28 执行期修正）

> **为什么改**：原 plan 的「批 = 一个子树」（T1a/T1b/T1c = models / builders / infra+render）在 TS 下不可执行。`.ts` 不能 import 仍是 `.mjs` 的兄弟模块，否则 tsc 报 `TS7016`（实跑：`node node_modules/typescript/bin/tsc --noEmit`，输出首行 `src/__probe_mjs_import.ts(1,28): error TS7016: Could not find a declaration file for module './docgen/infra/render.mjs'`），而 `docgen/models` 的出向闭包还要 24 个外部 `.mjs`（命令 `node tmp/closure.mjs`，输出首行 `docgen/models: self=44 出向闭包(额外)=24 合计=68`）。因此批次边界改由**依赖闭包**决定：每批只收「出向依赖已全部转完」的文件。
>
> **改后的不变项**：每批 ≤60 个改动文件（含 importer 侧说明符改动，按 `git show --name-only` 全量计）、每批 `npm run check` 末行 `check 全部通过`、每批一次提交且提交信息含 `S[1-8]`、`git revert` 该批即可回退。
>
> **改后的变动项**：§4 的 S2=models / S3=builders / S4=infra+render 子树状态作废，执行批改用标签 `S2a`…`S2l`（12 批，仍匹配 TC-032 的 `S[1-8]`）；`data/ts-migration-budget.json` 的 `current` 随批推进，键名与提交标签同形。S1（护栏）与 S8（收口）语义不变。

| 执行批 | 标签 | 被转文件 | 改动文件 | 子树构成 |
|---|---|---|---|---|
| L1 | S2a | 17 | 43 | src/docgen/builders/agents×17 |
| L2 | S2b | 16 | 45 | src/docgen/builders/agents×9、src/docgen/builders/cli×3、src/docgen/infra×2、src/docgen/infra/test×1、src/docgen/models/agents×1 |
| L3 | S2c | 14 | 46 | src/docgen/models/agents×7、src/docgen/builders/agents×3、src/docgen/infra/test×2、src/docgen/infra×1、src/docgen/models/rules×1 |
| L4 | S2d | 17 | 44 | src/eval-repro/agent-model-four-dim×5、src/docgen/models/rules×4、src/docgen/builders/agents×3、src/docgen/infra×2、src/docgen/infra/test×1、src/docgen/models/agents×1、src/docgen/render×1 |
| L5 | S2e | 19 | 42 | src/docgen/models/rules×8、src/execution-matrix×4、src/docgen/infra/test×2、src/docgen/models/agents×2、src/docgen/builders/agents×1、src/docgen/infra×1、src/eval-repro/agent-model-four-dim/token×1 |
| L6 | S2f | 15 | 46 | src/observation-check×5、src/execution-matrix×4、src/docgen/builders/agents×1、src/docgen/infra×1、src/docgen/infra/test×1、src/docgen/models/agents×1、src/docgen/models/rules×1、src/execution-matrix/shared-changes×1 |
| L7 | S2g | 16 | 44 | src/execution-matrix×3、src/observation-check×3、src/docgen/models/agents×2、src/docgen/models/rules×2、src/docgen/builders/agents×1、src/docgen/infra/test×1、src/docgen/render×1、src/review-ledger/lib×1、src/review-ledger/test×1、src/（根）×1 |
| L8 | S2h | 11 | 31 | src/observation-check×5、src/docgen/builders/agents×2、src/review-ledger/test×2、src/docgen/models/agents×1、src/review-ledger×1 |
| L9 | S2i | 11 | 46 | src/observation-check×7、src/docgen/models/agents×2、src/review-ledger/scripts×1、src/review-ledger/test×1 |
| L10 | S2j | 25 | 36 | src/docgen/models/agents×9、src/observation-check×7、src/docgen/builders/agents×6、src/review-ledger×2、src/review-ledger/test×1 |
| L11 | S2k | 11 | 16 | src/docgen/builders/agents×3、src/review-ledger/test×3、src/review-ledger/scripts×2、src/docgen/builders×1、src/execution-matrix×1、src/observation-check×1 |
| L12 | S2l | 5 | 5 | src/docgen/builders/agents×2、src/docgen/models/agents×2、src/execution-matrix×1 |

### B.1 逐批文件清单（被转文件；importer 侧按 `rg -l` 自查同名说明符）

**L1（S2a，17 个）**

- `src/docgen/builders/agents/check-case-assert.mjs`
- `src/docgen/builders/agents/components/compare.mjs`
- `src/docgen/builders/agents/components/ignoredPaths.mjs`
- `src/docgen/builders/agents/components/outputFormats.mjs`
- `src/docgen/builders/agents/components/specTestCaseGate.mjs`
- `src/docgen/builders/agents/policy/definitions/artifacts.mjs`
- `src/docgen/builders/agents/policy/definitions/boundaryRules.mjs`
- `src/docgen/builders/agents/policy/definitions/capabilities.mjs`
- `src/docgen/builders/agents/policy/definitions/commands.mjs`
- `src/docgen/builders/agents/policy/definitions/constraints.mjs`
- `src/docgen/builders/agents/policy/definitions/paths.mjs`
- `src/docgen/builders/agents/policy/definitions/seats.mjs`
- `src/docgen/builders/agents/policy/definitions/writeScopes.mjs`
- `src/docgen/builders/agents/policy/seat-policy.mjs`
- `src/docgen/builders/agents/test/gate-guards.test.mjs`
- `src/docgen/builders/agents/test/support/card-fixtures.mjs`
- `src/docgen/builders/agents/test/support/dev-workflow-checks.mjs`

**L2（S2b，16 个）**

- `src/docgen/builders/agents/ledger.mjs`
- `src/docgen/builders/agents/policy/boundaryInterpreter.mjs`
- `src/docgen/builders/agents/policy/definitions/tiers.mjs`
- `src/docgen/builders/agents/test/compare-env.test.mjs`
- `src/docgen/builders/agents/test/dev-workflow-files.test.mjs`
- `src/docgen/builders/agents/test/dev-workflow-rule.test.mjs`
- `src/docgen/builders/agents/test/diffset.test.mjs`
- `src/docgen/builders/agents/test/migrate.test.mjs`
- `src/docgen/builders/agents/test/support/card-fixtures.test.mjs`
- `src/docgen/builders/cli/args.mjs`
- `src/docgen/builders/cli/exitCodes.mjs`
- `src/docgen/builders/cli/test/cli.test.mjs`
- `src/docgen/infra/load.mjs`
- `src/docgen/infra/test/fixtures/skill-kind/kind.mjs`
- `src/docgen/infra/types.mjs`
- `src/docgen/models/agents/scripts/assert-pure-move.mjs`

**L3（S2c，14 个）**

- `src/docgen/builders/agents/components/exitCodes.mjs`
- `src/docgen/builders/agents/components/renderBoundary.mjs`
- `src/docgen/builders/agents/test/ledger.test.mjs`
- `src/docgen/infra/render.mjs`
- `src/docgen/infra/test/load.test.mjs`
- `src/docgen/infra/test/types.test.mjs`
- `src/docgen/models/agents/scripts/scaffold-seat.mjs`
- `src/docgen/models/agents/scripts/test/scaffold-seat.test.mjs`
- `src/docgen/models/agents/scripts/test/skill-verify.test.mjs`
- `src/docgen/models/agents/scripts/test/update-baseline.test.mjs`
- `src/docgen/models/agents/test/skill-root.test.mjs`
- `src/docgen/models/agents/types/base.mjs`
- `src/docgen/models/agents/verify/expand.mjs`
- `src/docgen/models/rules/verify/predicates.mjs`

**L4（S2d，17 个）**

- `src/docgen/builders/agents/components/dumpPolicy.mjs`
- `src/docgen/builders/agents/components/patternRegistry.mjs`
- `src/docgen/builders/agents/test/policy-layer.test.mjs`
- `src/docgen/infra/artifacts.mjs`
- `src/docgen/infra/baseline.mjs`
- `src/docgen/infra/test/render.test.mjs`
- `src/docgen/models/agents/types/derived.mjs`
- `src/docgen/models/rules/types/schema.mjs`
- `src/docgen/models/rules/verify/gate-check.mjs`
- `src/docgen/models/rules/verify/predicates.test.mjs`
- `src/docgen/models/rules/verify/question-check.mjs`
- `src/docgen/render/view.test.mjs`
- `src/eval-repro/agent-model-four-dim/build-aggregate-v2.mjs`
- `src/eval-repro/agent-model-four-dim/reproduce.mjs`
- `src/eval-repro/agent-model-four-dim/reproduce.test.mjs`
- `src/eval-repro/agent-model-four-dim/score-execution.mjs`
- `src/eval-repro/agent-model-four-dim/score-understanding.mjs`

**L5（S2e，19 个）**

- `src/docgen/builders/agents/components/validatePolicy.mjs`
- `src/docgen/infra/test/artifacts.test.mjs`
- `src/docgen/infra/test/baseline.test.mjs`
- `src/docgen/infra/verify.mjs`
- `src/docgen/models/agents/render/sections.mjs`
- `src/docgen/models/agents/verify/checks.mjs`
- `src/docgen/models/rules/render/body.mjs`
- `src/docgen/models/rules/test/command-mode.test.mjs`
- `src/docgen/models/rules/test/fact-claim.test.mjs`
- `src/docgen/models/rules/test/schema-budget.test.mjs`
- `src/docgen/models/rules/types/index.mjs`
- `src/docgen/models/rules/verify/checks.mjs`
- `src/docgen/models/rules/verify/gate-check.test.mjs`
- `src/docgen/models/rules/verify/question-check.test.mjs`
- `src/eval-repro/agent-model-four-dim/token/token-summary.mjs`
- `src/execution-matrix/buckets.mjs`
- `src/execution-matrix/check-pattern-table.mjs`
- `src/execution-matrix/rating.mjs`
- `src/execution-matrix/shared-items.mjs`

**L6（S2f，15 个）**

- `src/docgen/builders/agents/test/policy-layer-render.test.mjs`
- `src/docgen/infra/gate.mjs`
- `src/docgen/infra/test/verify.test.mjs`
- `src/docgen/models/agents/verify-models.mjs`
- `src/docgen/models/rules/kind.mjs`
- `src/execution-matrix/check-buckets.mjs`
- `src/execution-matrix/check-pattern-table.test.mjs`
- `src/execution-matrix/rate.mjs`
- `src/execution-matrix/rating.test.mjs`
- `src/execution-matrix/shared-changes/check-shared-changes.mjs`
- `src/observation-check/data.mjs`
- `src/observation-check/gate-scan.mjs`
- `src/observation-check/md-format.mjs`
- `src/observation-check/registered-ids.mjs`
- `src/observation-check/relocate.mjs`

**L7（S2g，16 个）**

- `src/docgen/builders/agents/components/renderedAssets.mjs`
- `src/docgen/infra/test/extension.test.mjs`
- `src/docgen/models/agents/render/index.mjs`
- `src/docgen/models/agents/types/index.mjs`
- `src/docgen/models/rules/test/checks.test.mjs`
- `src/docgen/models/rules/test/rules.test.mjs`
- `src/docgen/render/render.test.mjs`
- `src/execution-matrix/check-buckets.test.mjs`
- `src/execution-matrix/check-shared-changes.test.mjs`
- `src/execution-matrix/rate.test.mjs`
- `src/observation-check/evidence.mjs`
- `src/observation-check/gate-scan.test.mjs`
- `src/observation-check/render.mjs`
- `src/review-ledger/lib/parse.mjs`
- `src/review-ledger/test/measure.test.mjs`
- `src/layout.mjs`

**L8（S2h，11 个）**

- `src/docgen/builders/agents/check-quotes.mjs`
- `src/docgen/builders/agents/test/rule-render.test.mjs`
- `src/docgen/models/agents/kind.mjs`
- `src/observation-check/baseline.test.mjs`
- `src/observation-check/card-exempt.mjs`
- `src/observation-check/checks.mjs`
- `src/observation-check/fixtures.mjs`
- `src/observation-check/render.test.mjs`
- `src/review-ledger/query.mjs`
- `src/review-ledger/test/integration.test.mjs`
- `src/review-ledger/test/parse.test.mjs`

**L9（S2i，11 个）**

- `src/docgen/models/agents/scripts/update-baseline.mjs`
- `src/docgen/models/agents/source.mjs`
- `src/observation-check/artifact.mjs`
- `src/observation-check/card-exempt.test.mjs`
- `src/observation-check/checks.test.mjs`
- `src/observation-check/coverage.test.mjs`
- `src/observation-check/evidence.test.mjs`
- `src/observation-check/golden.test.mjs`
- `src/observation-check/relocate.test.mjs`
- `src/review-ledger/scripts/measure-token-efficiency.mjs`
- `src/review-ledger/test/query.test.mjs`

**L10（S2j，25 个）**

- `src/docgen/builders/agents/check-trigger-kind.mjs`
- `src/docgen/builders/agents/check-tristate-header.mjs`
- `src/docgen/builders/agents/components/baseline.mjs`
- `src/docgen/builders/agents/components/renderByName.mjs`
- `src/docgen/builders/agents/test/boundary-interpreter.test.mjs`
- `src/docgen/builders/agents/test/checkall.test.mjs`
- `src/docgen/models/agents/test/boundary-copy-consistency.test.mjs`
- `src/docgen/models/agents/test/boundary-write-policy.test.mjs`
- `src/docgen/models/agents/test/c5-matrix.test.mjs`
- `src/docgen/models/agents/test/command-single-source.test.mjs`
- `src/docgen/models/agents/test/kind.test.mjs`
- `src/docgen/models/agents/test/render-sections.test.mjs`
- `src/docgen/models/agents/test/source.test.mjs`
- `src/docgen/models/agents/test/types.test.mjs`
- `src/docgen/models/agents/test/verify-negatives.test.mjs`
- `src/observation-check/adversarial.test.mjs`
- `src/observation-check/artifact.test.mjs`
- `src/observation-check/cli.mjs`
- `src/observation-check/cli.test.mjs`
- `src/observation-check/gate-run.mjs`
- `src/observation-check/render-check.test.mjs`
- `src/observation-check/write.test.mjs`
- `src/review-ledger/fill.mjs`
- `src/review-ledger/test/three-source.test.mjs`
- `src/review-ledger/verify.mjs`

**L11（S2k，11 个）**

- `src/docgen/builders/agents/test/check-baseline.test.mjs`
- `src/docgen/builders/agents/test/cli-gate.test.mjs`
- `src/docgen/builders/agents/test/e2e-final.test.mjs`
- `src/docgen/builders/cli.mjs`
- `src/execution-matrix/check-agent.mjs`
- `src/observation-check/gate-run.test.mjs`
- `src/review-ledger/scripts/make-fixtures.mjs`
- `src/review-ledger/scripts/run-pilot.mjs`
- `src/review-ledger/test/fill.test.mjs`
- `src/review-ledger/test/fixtures.test.mjs`
- `src/review-ledger/test/verify.test.mjs`

**L12（S2l，5 个）**

- `src/docgen/builders/agents/cli.mjs`
- `src/docgen/builders/agents/test/dev-workflow-registry.test.mjs`
- `src/docgen/models/agents/test/boundary-parts.test.mjs`
- `src/docgen/models/agents/test/boundary-source.test.mjs`
- `src/execution-matrix/check-agent.test.mjs`
