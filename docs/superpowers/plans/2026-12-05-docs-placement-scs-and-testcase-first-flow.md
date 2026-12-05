# 文档生命周期与 spec 前置流程重构：实施计划

> **For agentic workers:** 按 T0 → T8 顺序执行，每步用 `- [ ]` 跟踪；**每批一个 commit，不跨批**；不 push、不建远程分支。
> **Goal:** 把「文档放哪、叫什么」收编为跨仓 CLI `scs doc`，把 `docs/prd` 统一为「目录 + index.md」，并用三档 `designing-testcase-first` + `writing-research` 取代旧的 spec 前置 command。
> **Spec:** `docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md`
> **Testcase:** `docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-testcase.md`（105 条：P43 / N30 / B32）
> **PRD:** `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md`
> **台账：** `docs/devworkflows/20261205113623-docs-placement-scs-and-testcase-first-flow/gate-record.md`（T0 建）

## 全局约束

- 每批一个 commit；**B1 必须先于 B2**（门禁上线前 `scs doc tree` 已 exit 0）。唯一例外：T0 的「登记本任务」单独一笔小提交（只动 `current.json` + `gate-record.md`），它先于 `$base`，不参与任何 diff 判据。
- 验证分级：纯文档 `npm run doc:name`；技能 / 脚本 / 代码 `npm run check:quick`（或 `scs check skills`）；**批次出口与提交前一律 `npm run check`**（B2 / B3 / B4 / B7 必须，因为连带测试夹具会红）。
- 跨仓：`scs` 代码在 `d:\Seed\skill-common-script`；改完必须 `npm run build` + `npm i -g .`，否则本仓 `[doc-tree]` 与 `scs check skills` 都会红。
- 基线：先在 T0 Step 1 提交「登记本任务」这一笔（只动 `current.json` + 建 `gate-record.md`），**然后**记 `$base = git rev-parse HEAD`（B0 开工前）；此后 TC-E-13 与 spec V-12 都以该 SHA 为基，登记笔不进 diff。
- `.json` 数据面不在 `rewriteRefs` 扫描面：B1 收尾**手改** 4 个路径串（`docs/superpowers/plans/current.json` 两处 `prd`；`data/scope-sweep/keywords.json:111/122`）。
- 夹具一律落仓外临时目录（`$f = Join-Path $env:TEMP ("doc-" + [guid]::NewGuid())`），判据必须带 `--root $f`，**不得**在真实仓造夹具。
- 设计期边界：B0 之前不创建任何实现文件；B4 / B5 之前不建 `skills/designing-testcase-first/` 与 `skills/writing-research/`。
- 不 commit 别人的会话痕迹；不写 `.session/` 以外的过程文件；`docs/superpowers/**` 既有 md **零内容变更**（唯一例外：`plans/current.json` 的 `prd` 字段）。
- 幂等判据：`migrate --apply` 后重跑 dry-run 必须 0 项；`new` / `init` 重跑不得产生第二份产物。
- 回滚以批为粒度 `git revert`；B1 额外需要 `git clean -fd docs/prd`（`git checkout` 收不回新建目录）。

## T0 scs 侧 `doc` 命令组（跨仓）

**Files（scs 仓，先 `cd d:\Seed\skill-common-script`）:** `src/commands/doc.ts`（新）、`src/commands/doc.test.ts`（新）、`src/program.ts`、`src/registry.ts`
**Files（本仓）:** `doc-placement.json`（新）、`docs/superpowers/plans/current.json`、`docs/devworkflows/20261205113623-docs-placement-scs-and-testcase-first-flow/gate-record.md`（新）

- [ ] Step 1 先登记：建 `docs/devworkflows/20261205113623-docs-placement-scs-and-testcase-first-flow/`，`current.json` 增 `{ id: 'docs-placement-scs-flow', status: '进行中', plan: 'docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md' }`；提交 `chore(plan): register docs-placement-scs-flow`；**再**记 `$base = git rev-parse HEAD` 写入 `gate-record`（此后所有实现改动都以该 SHA 为基，登记笔不进 V-12 / TC-E-13 的 diff）。
- [ ] Step 2 搬代码：按 DEMO §1 落 `doc.ts`，并按 spec §11.2 补三处差异——(a) `skipRefPaths` 支持（只作用于改写，同名检测仍扫全仓）；(b) `--json` 时 note 走 `data.note`、不进 stderr；(c) 配置合法性校验（`rules` 数组 / `dir` 不含 `..` / `stamp` 与 `layout` 枚举 / `--config` 与 `--dir` 必须落在 `--root` 内）+ `migrate --apply` 时 `to` 已存在 → 转 `skipped`（`why: '目标已存在'`）且 exit 1。
- [ ] Step 3 注册命令：`program.ts` 在 `registerCheckCommands` 之后加 `registerDocCommands`；`registry.ts` 加六条 META（DEMO §4 的 `returns` / `exitCodes` / `examples` / `sideEffects`）。
- [ ] Step 4 落本仓配置 `doc-placement.json` = DEMO 第 5 节 + `skipRefPaths` 七项（含 `src/observation-check/test/fixtures/**`）。
- [ ] Step 5 跑 B0 门禁（顺序固定：**先 build、后 install**）：`npm run typecheck` → `npx vitest run src/commands/doc.test.ts` → `npm run build` → `npm i -g .` → `scs doc --help`（五条命令、四条门禁）；五条全 0，且 `--help` 含 `init` / `name` / `new` / `tree` / `rename` / `migrate`。
- [ ] Step 6 夹具冒烟（TC-J-04）：`$f` 上连跑 `init` / `name --check docs` / `new --dir docs/prd --topic smoke` / `tree --dir docs/prd --require-index`，退出码 ∈ {0,1} 且无异常栈。
- [ ] Step 7 记账 + Commit：`feat(cli): add scs doc command group`

**验收（可跑）：** 四门 `$LASTEXITCODE` 全 0；`npx vitest run src/commands/doc.test.ts` 输出 `5 passed`；`scs doc --help` 六名齐全；`Test-Path doc-placement.json` → `True` 且 `rules` 7 条、`skipRefPaths` 7 条。

## T1 `docs/prd` 迁移（17 项）

**Files:** `docs/prd/**`（17 个单文件 → 目录 + `index.md`）、`docs/prd/20261105182104-rule-refactor/`（`README.md` → `index.md`）、`docs/superpowers/plans/current.json`、`data/scope-sweep/keywords.json`

- [ ] Step 1 前置补缺：`git mv docs/prd/20261105182104-rule-refactor/README.md docs/prd/20261105182104-rule-refactor/index.md`（该目录根层原无 `index.md`）。
- [ ] Step 2 dry-run：`scs doc migrate --dir docs/prd` → 输出存 `tmp/migrate-plan.txt`；核对 **17 条 `kind=file-to-dir`** + **1 条 skipped**（`docgen-index.md`，`why` 含「不进迁移」）。
- [ ] Step 3 复核引用回写面：命中清单必须**只**出现 `docs/prd/**` 内的 11 个文件；`docs/superpowers/**`、`docs/handoffs/**`、`docs/research/**`、`docs/reports/**`、`docs/devworkflows/**`、`docs/after/**`、`src/observation-check/test/fixtures/**` 一律不出现。
- [ ] Step 4 apply：`scs doc migrate --dir docs/prd --apply`。
- [ ] Step 4b 幂等复验（V-13）：再跑一次 `scs doc migrate --dir docs/prd`（dry-run）→ `tasks` 计数 0；读数写进 `gate-record`。
- [ ] Step 5 手改 `.json` 四处（spec A15）：`current.json` 的 `rule-eval-flat-layout.prd` 与 `agent-card-prose-elimination.prd`；`data/scope-sweep/keywords.json:111` 与 `:122`。
- [ ] Step 6 出口三判：`scs doc tree --dir docs/prd --require-index` → exit 0；`npm run check:plans` → exit 0；`git diff --name-status $base -- docs/after docs/superpowers docs/handoffs docs/research docs/reports docs/devworkflows` 只允许 `A` + `plans/current.json` 一条 `M`。
- [ ] Step 7 逐文件看引用替换：`git diff $base --numstat -- docs/prd` 中，既有文件的增删行数应只等于被替换的路径串行数（本仓预期 11 个文件）；正文结论不得变。把 11 个文件清单写进 `gate-record`。
- [ ] Step 8 Commit：`docs(prd): migrate to directory + index layout`

**验收（可跑）：** `(Get-ChildItem docs/prd -File -Filter *.md).Count` → `1`（仅 `docgen-index.md`）；上述三条出口全 0；`git diff` 中归档区无 `M`。

## T2 删 docs-placement 全部残面 + 接门

**Files:** `skills/docs-placement/**`、`scripts/docs-placement/**`、`data/docgen/models/skills/docs-placement{,.testcase}.json`、`skilldependencies/docs-placement.json`、`data/golden/cli-contract/doc-{name,migrate-stamps}.json`、`package.json`、`scripts/check-all.mjs`、`data/cli-inventory.json`、`scripts/common/tools/build-cli-inventory.mjs`、`scripts/common/lib/cli-specs.mjs`、`scripts/common/tools/m6-landing-target.mjs`（+2 测试）、`src/docgen/builders/agents/policy/definitions/commands.ts`、`scripts/common/checks/check-skill-criteria.test.mjs`

- [ ] Step 1 **先迁夹具、后删数据**：把两份 model 复制到 `scripts/common/checks/fixtures/skill-criteria/` 并改名 `sample-skill.json` / `sample-skill.testcase.json`；在复制件内把 `skill` 字段改 `sample-skill`、所有 criterion id 前缀 `docs-placement-` 改 `sample-skill-`；把 `check-skill-criteria.test.mjs:12` 的 `SRC` 常量改指 `fixtures/skill-criteria`；再按 `rg -n "docs-placement" scripts/common/checks/check-skill-criteria.test.mjs` 逐处清掉剩余字面（现场 20+ 处，含 `:28-29` / `:33-36` / `:48-50` / `:112-113` / `:226` / `:247` / `:257` / `:294-308`），做到 0 残留。
- [ ] Step 2 删目录与数据：`skills/docs-placement/`、`scripts/docs-placement/`（6 文件）、两份 model、`skilldependencies/docs-placement.json`、两份 golden 契约。
- [ ] Step 3 改 `package.json` 三个 script：`doc:name` = `scs doc name --check docs`；`doc:rename` = `scs doc rename`；`doc:migrate` = `scs doc migrate`。
- [ ] Step 4 改清单：先删 `build-cli-inventory.mjs` 三条 `docs-placement` 条目，再跑 `npm run inventory:cli` 重生成 `data/cli-inventory.json`；改 `cli-specs.mjs:168-210` 三条契约。
- [ ] Step 5 改 agent 命令串：`commands.ts:14` 的 `node scripts/docs-placement/doc/doc-name.mjs --check` → `scs doc name --check docs`；随后 `npm run agents:baseline:update` 并逐字看产物 diff 只含该命令串。
- [ ] Step 6 改零散引用：`check-all.mjs:600/606/615`（注释 / 提示文案）、`stamp-dir-name.mjs:1-2`、`scope-sweep.mjs:24/82`、`m6-landing-target.mjs:15` + `m6-landing-target.test.mjs:8` + `m6-scope.test.mjs:8`、`manifest.json:3`、`README.md:40/118`、`docs/guide/skills/README.md`（以 `rg -n "docs-placement\|prd-to-specs" docs/guide/skills/README.md` 清点，现场 22 处，逐处改指）。
- [ ] Step 7 接门：在 `check-all.mjs` 生成前置门之后（`:61` 后）、`⑥ 段总旁路` 之前插入 `[doc-tree]` 段（spec §11.2.4 文案）；调用形态与既有 `scs check skills` 同形（`spawnSync('scs doc tree --dir docs/prd --require-index --json', { cwd: root, encoding: 'utf8', shell: true })`）；只挂 `docs/prd`。
- [ ] Step 8 出口：`npm run check` → 末行 `check 全部通过`；`rg -n "scripts/docs-placement" --glob '!docs/**' --glob '!output/**'` → 0；`npm run doc:name` 输出含 `命名检查通过`。
- [ ] Step 9 Commit：`refactor(doc): replace docs-placement skill with scs doc + gate`

**验收（可跑）：** 三处 `Test-Path` 全 `False`；`[doc-tree]` 在 `npm run check` 输出里出现一次且不阻断；`rg -n "docs-placement" scripts/common/tools/build-cli-inventory.mjs` → 0；`scs check skills --root . --manifest skilldependencies/manifest.json` → `0 findings`。

## T3 删 `docs/after` 与 `docs/superpowers/retro`

**Files:** `docs/after/**`（22 篇）、`docs/superpowers/retro/**`（1 文件）、`.dev-workflow.json`、`scripts/dev-workflow/lib/config.mjs`、`scripts/dev-workflow/checks/scope-sweep.mjs`、`README.md`、`src/docgen/builders/agents/policy/definitions/paths.ts`、`src/observation-check/test/baseline.test.ts`

- [ ] Step 1 建夹具目录（不存在则 `New-Item -ItemType Directory src/observation-check/test/fixtures`）并把 `docs/after/20261026164718-agent-card-composition-exploration.md` 复制进去；`baseline.test.ts:12` 的 `EXPLORATION` 改指该复制件（`skipRefPaths` 已覆盖该目录）。
- [ ] Step 2 删目录：`git rm -r docs/after docs/superpowers/retro`。
- [ ] Step 3 改配置副本：`.dev-workflow.json:10` 与 `scripts/dev-workflow/lib/config.mjs:28` 去 `docs/superpowers/retro/`、`docs/after/`；`scope-sweep.mjs:31-32` 的 `HISTORY_PREFIXES` 去同两项。
- [ ] Step 4 改 agent 策略：`paths.ts:30/33` 删 `docs.after` 与 `docs.retro` 两个 ledger 项；`npm run agents:baseline:update`。
- [ ] Step 5 改文档：`README.md:118` 的 after 段改写为「handoffs 的开放问题 + PRD §7」。
- [ ] Step 6 出口：`npm run check` → `check 全部通过`；`Test-Path docs/after, docs/superpowers/retro` 两条 `False`。
- [ ] Step 7 Commit：`docs: remove after and retro directories`

**验收（可跑）：** `(Get-ChildItem docs/after -ErrorAction SilentlyContinue).Count` → 0 / 路径不存在；`rg -n "docs/after/\|superpowers/retro/" .dev-workflow.json scripts/dev-workflow/lib/config.mjs` → 0；`baseline.test.ts` 所属测试段全绿。

## T4 新建 `designing-testcase-first`，删 `prd-to-specs`

**Files:** `skills/designing-testcase-first/**`（5 件，新）、`skills/prd-to-specs/**`（删）、`skilldependencies/designing-testcase-first.json`（新）、`skilldependencies/{manifest,dev-workflow,prd-to-specs}.json`、`skilldependencies/test/validate.test.mjs`、`src/docgen/builders/agents/test/dev-workflow-registry.test.ts`、`README.md`、`skills/writing-prd/SKILL.md`、`skills/spec-testcase-gate/SKILL.md`、`skills/dev-workflow/SKILL.md`、`docs/guide/skills/README.md`

- [ ] Step 1 落 `SKILL.md`：`name` = `designing-testcase-first`；`description` 逐字取 PRD:143；正文只留指针（`references/tiers.md` / `references/spec-patch.md` / `assets/`），不内联流程步骤。
- [ ] Step 2 落 `references/tiers.md`：三档五行触发逐条对 PRD:126，写明「默认档 = 标准」「只升不降」「拿不准按上一档」，N = 3 / 2 / 1 与档位绑定。
- [ ] Step 3 落 `references/spec-patch.md`（P0 退回 brainstorming / P1-P2 原地补丁 + 修订记录 / 同文件不建 `-v2`）与 `assets/spec-template.md`、`assets/revision-log.md`。
- [ ] Step 4 删旧技能并改依赖清单：`git rm -r skills/prd-to-specs`（7 文件）、删 `skilldependencies/prd-to-specs.json`；**新增** `skilldependencies/designing-testcase-first.json`（照 `prd-to-specs.json` 同形：`{ schemaVersion: 1, skill: 'designing-testcase-first', dependencies: { skills: [] } }`；`validate.test.mjs:13-17` 要求 manifest 与文件集一一对应）；改 `manifest.json:3`（`prd-to-specs` → `designing-testcase-first`）、`dev-workflow.json:7`（依赖项改指）。
- [ ] Step 5 改两处依赖断言与其注释 / 测试名：`skilldependencies/test/validate.test.mjs:45/:47/:50`（注释 + `test('dev-workflow：依赖集合恰为 parliament + designing-testcase-first'` + 期望集合）与 `src/docgen/builders/agents/test/dev-workflow-registry.test.ts:51/:55` 同步改，期望集合一律 `['parliament','designing-testcase-first']`。
- [ ] Step 6 改边界句（TC X-7）：`README.md:37`、`writing-prd/SKILL.md:3/57/58`、`spec-testcase-gate/SKILL.md:3`、`dev-workflow/SKILL.md:3`、`docs/guide/skills/README.md`（以 `rg -n "prd-to-specs\|docs-placement" docs/guide/skills/README.md` 清点，现场 22 处）一律改指 `designing-testcase-first` / `scs doc`。
- [ ] Step 7 出口：`scs check skills --root . --manifest skilldependencies/manifest.json` → `0 findings`；`npm run check` → 通过。
- [ ] Step 8 Commit：`feat(skills): add designing-testcase-first, drop prd-to-specs`

**验收（可跑）：** 五件 `Test-Path` 全 `True`；`Test-Path skills/prd-to-specs` → `False`；`rg -n "prd-to-specs" --glob '!docs/**' --glob '!output/**' --glob '!data/docgen/models/rules/**/eval/**'` → 0（`eval/**` 是冻结答案键，含 `answers.json:94` 的历史串，不属残留；与 TC-E-02 同口径）；`npm run check` 末行 `check 全部通过`。

## T5 新建 `writing-research`

**Files:** `skills/writing-research/**`（3 件，新）、`skilldependencies/writing-research.json`（新）、`skilldependencies/manifest.json`

- [ ] Step 1 落 `SKILL.md`：`name` = `writing-research`；`description` 逐字取 PRD:186；正文只留两条指针（模板 → `assets/research-template.md`；判据 → `references/section-guide.md`）。
- [ ] Step 2 落模板：头部八栏（两栏允许「不适用（…）」）+ §1 结论 + §2 问题与背景 + §3 证据与对比 + §4 方案与取舍 + §5 未决与假设 + 附录 A 证据账。
- [ ] Step 3 落 `references/section-guide.md`：七节逐节判据 + 常见漏项（PRD:191-199 的表）。
- [ ] Step 4 登记依赖：`skilldependencies/writing-research.json` + `manifest.json` 增 `writing-research`；**不建** `writing-handoffs`。
- [ ] Step 5 出口：`scs check skills` → `0 findings`；Commit：`feat(skills): add writing-research`

**验收（可跑）：** 三件 `Test-Path` 全 `True`；`rg -n "writing-research" skilldependencies/manifest.json` 命中；`Test-Path skills/writing-handoffs` → `False`。

## T6 删旧 command

**Files:** `C:\Users\<用户>\.trae-cn\commands\write-spec-testcase-plan.md`

- [ ] Step 1 先确认新技能可独立触发（`rg -n "先写 testcase 再写 spec" skills/designing-testcase-first/SKILL.md` 命中）。
- [ ] Step 2 删该 command 文件。
- [ ] Step 3 出口：`Test-Path "$env:USERPROFILE\.trae-cn\commands\write-spec-testcase-plan.md"` → `False`。
- [ ] Step 4 Commit（若该目录在仓内才提交；在仓外则只记账）：`chore: drop write-spec-testcase-plan command`

**验收（可跑）：** 上述 `Test-Path` → `False`；`rg -n "write-spec-testcase-plan" --glob '!docs/**'` → 0。

## T7 迁 D19 / P3 / P4，删 `docgen-index.md`

**Files:** `docs/prd/20261112134234-rule-skill-generation-pause/index.md`、`docs/prd/docgen-index.md`（删）

- [ ] Step 1 取原文：`docgen-index.md:45`（D19）与 `:12` / `:13`（P3 / P4 状态行）。
- [ ] Step 2 迁入 pause PRD 的 `index.md`，并把该文件第 5 行的「单一源：`docs/prd/docgen-index.md`」改为本文件自持。
- [ ] Step 3 `git rm docs/prd/docgen-index.md`。
- [ ] Step 4 出口：`Test-Path docs/prd/docgen-index.md` → `False`；`(Get-ChildItem docs/prd -File -Filter *.md).Count` → `0`；`npm run check` → `check 全部通过`；TC-D-01 此时转绿。
- [ ] Step 5 Commit：`docs(prd): move D19 and P3/P4 state, drop docgen-index`

**验收（可跑）：** `rg -n "rule / skill 文件生成恢复" docs/prd/20261112134234-rule-skill-generation-pause/index.md` 命中；`rg -n "docgen-index" 同文件` → 0；`Get-ChildItem docs/bak -Recurse -Filter '*docgen-index*'` → 0。

## T8 收口 `writing-prd` 的 demo 归档

**Files:** `skills/writing-prd/SKILL.md`、`skills/writing-prd/references/section-guide.md`

- [ ] Step 1 核验 `SKILL.md:38` 已含「写 `demo-code.md` 并在 index 附录 A 引用」；缺则补。
- [ ] Step 2 `references/section-guide.md` 增「demo 归档」节判据：参考件声明 / 五块内容 / 附录 A 引用 / 无 demo 时写「不适用」。
- [ ] Step 3 出口：`scs check skills` → `0 findings`；Commit：`docs(skills): pin demo-code archive criteria in writing-prd`

**验收（可跑）：** `rg -n "demo-code.md" skills/writing-prd/SKILL.md` 与 `rg -n "demo-code" skills/writing-prd/references/section-guide.md` 均命中；`Test-Path docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` → `True`。

## 收口清单（全部完成后跑一遍）

- [ ] `npm run check` → 末行 `check 全部通过`（V-7）
- [ ] `npm run doc:name` → 含 `命名检查通过`（V-8）
- [ ] `scs doc tree --dir docs/prd --require-index` → exit 0（V-1）
- [ ] `scs check skills --root . --manifest skilldependencies/manifest.json` → `0 findings`（V-4）
- [ ] 十一条 V 判据逐条打勾（spec §6），V-12 / V-13 / V-14 / V-15 四条新增判据记进 `gate-record`
- [ ] `current.json` 本任务条目改 `已完成`（或按 Q-11 直接删条目、历史留在计划文件）

## 风险与回滚

| 批次 | 主要风险 | 回滚 |
|---|---|---|
| T0 | scs 类型 / commander 形态不符 | 回退 scs 仓 commit；本仓只删 `doc-placement.json` |
| T1 | 引用回写写到归档区 / 正文被改 | `git checkout -- docs/prd; git clean -fd docs/prd`；手工恢复两处 `.json` |
| T2 | 门禁先红 / 生成器把旧命令写回 | 回退该 commit；先删生成器条目再重生成 |
| T3 | `baseline.test.ts` 夹具路径 | 回退该 commit；夹具目录已进 `skipRefPaths` |
| T4 | 依赖断言 / 指南漏改 | 回退该 commit；`scs check skills` 会点名缺件 |
| T5 | 模板缺栏 | 回退该 commit；只影响新技能 |
| T6 | 旧 command 已删但新技能触发不到 | 从回收站 / git 恢复 command，先补 description |
| T7 | pause PRD 死链 | 从 git 恢复 `docgen-index.md`，先把 D19 搬完再删 |
| T8 | 无 | 回退该 commit |
