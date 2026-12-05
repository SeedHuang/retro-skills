# gate-record：docs-placement → scs `doc` + testcase-first 流程（T0：scs 命令组 + 本仓放置配置）

> 实例路径：`docs/devworkflows/20261205113623-docs-placement-scs-and-testcase-first-flow/gate-record.md`
> plan = `docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md`（T0～T8）
> spec = `docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md`
> 状态：T0–T8 全部完成；收口清单已跑（V-1～V-15 全绿）；终验：用户 2026-12-05 签字通过（§17）。

## 0 体系必填项（spec §6.2；只对新增任务目录生效）

| 项 | 值 |
|---|---|
| 批次号 | T0-scs-doc |
| 子批 | 3c095767..f202c75f |
| 映射行数 | 0 |
| 申报人 | 主 agent |
| 语义签字人 | 审计 |
| 拒签记录 | 无 |

> 映射行数为 0：T0 只新增 scs 侧命令与本仓配置，不改 `output/` 产物文本，`semantic-map.json` 该批次下无行，与实算一致。

## 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | 开工基线：登记笔先行、工作树无他人改动、命名检查通过、六子命令齐全 | `git status --short` 空输出；`npm run doc:name` 末行 `命名检查通过（docs）`；`scs doc --help` 含六个子命令 | 主 agent | 用户（2026-12-05 交接词授权） | 过 |
| ② | B0 门禁（scs 仓，先 build 后 install）：五条命令全 0、`doc.test.ts` 5 passed、`--help` 六名齐全 | `npm run typecheck` 无输出；`npx vitest run src/commands/doc.test.ts` 末行 `Tests 5 passed (5)`；`scs doc --help` 退出 0 | 主 agent | 审计（用户 2026-12-05 交接词授权代签） | 过 |
| ③@T0 | T0 出口：本仓配置 7 条 rules + 7 条 skipRefPaths；夹具冒烟 init / name / new / tree / migrate 全 0 | `git ls-files doc-placement.json` 命中；`scs doc tree --dir docs/prd --require-index --root $f` 首行 `结构检查通过（docs/prd）` | 主 agent | 审计（用户 2026-12-05 交接词授权代签） | 过 |
| ③@T1 | T1 出口：17 项 `file-to-dir` + 1 跳过；根层 `.md` = 1；`tree` / `check:plans` 全 0；幂等 `tasks=0`；归档区仅 `A` + `current.json` 一条 `M` | `scs doc migrate --dir docs/prd` 首行 `[DRY-RUN] 迁移 17 项 / 跳过 1 项`；`npm run check:plans` 退出 0；`git diff --name-status 3c095767` 只两条 | 主 agent | 审计（用户 2026-12-05 交接词授权代签） | 过 |
| ③@T2 | T2 出口：三处路径全 `False`；`[doc-tree]` 已接且通过；`doc:name` 走 scs；全量门 `check 全部通过` | `Test-Path skills/docs-placement` → `False`；`npm run check` 第 5 行 `[doc-tree] 结构检查通过（docs）`；`npm run doc:name` 末行 `命名检查通过（docs）` | 主 agent | 审计（用户 2026-12-05 交接词授权代签） | 过 |
| ③@T3 | T3 出口：`docs/after` 与 `docs/superpowers/retro` 均已删；配置 / 策略 / README 同步；全量门通过 | `Test-Path docs/after, docs/superpowers/retro` → `False` / `False`；`npm run check` 末行 `check 全部通过` | 主 agent | 审计（用户 2026-12-05 交接词授权代签） | 过 |
| ③@T4 | T4 出口：五件齐、旧技能已删、两处依赖断言改口径、全仓 `prd-to-specs` 0 命中、体检 0 findings、全量门通过 | `scs check skills --root . --manifest skilldependencies/manifest.json` 首行 `0 findings`；`npm run check` 末行 `check 全部通过`；`rg -n "prd-to-specs" --glob '!docs/**'` → 0 | 主 agent | 审计（用户 2026-12-05 交接词授权代签） | 过 |
| ③@T5 | T5 出口：三件套齐、依赖已登记、不建 `writing-handoffs`、体检 0 findings、全量门通过 | `scs check skills --root . --manifest skilldependencies/manifest.json` 首行 `0 findings`；`npm run check` 末行 `check 全部通过`；`rg -n "writing-research" skilldependencies/manifest.json` 命中 | 主 agent | 审计（用户 2026-12-05 交接词授权代签） | 过 |
| ③@T6 | T6 出口：新技能可独立触发；旧 command 已删；仓内无该名残留 | `skills/designing-testcase-first/SKILL.md:3` 命中触发语；`%USERPROFILE%\.trae-cn\commands\write-spec-testcase-plan.md` → 不存在；`rg -n "write-spec-testcase-plan" --glob '!docs/**'` → 0 | 主 agent | 审计（用户 2026-12-05 交接词授权代签） | 过 |
| ③@T7 | T7 出口：D19 与 P3/P4 状态已迁入 pause PRD；索引已删；`docs/prd` 根层 0 个 `.md`；全量门通过 | `rg -n "rule / skill 文件生成恢复" docs/prd/20261112134234-rule-skill-generation-pause/index.md` 命中 `:23`；`Test-Path docs/prd/docgen-index.md` → `False`；`npm run check` 末行 `check 全部通过` | 主 agent | 审计（用户 2026-12-05 交接词授权代签） | 过 |
| ③@T8 | T8 出口：`writing-prd` 已含 demo 归档判据；技能体检 0 findings；全量门通过；V-1～V-15 全绿 | `rg -n "demo-code" skills/writing-prd/references/section-guide.md` 命中 `:66`；`scs check skills --root . --manifest skilldependencies/manifest.json` 首行 `0 findings`；`npm run check` 末行 `check 全部通过` | 主 agent | 审计（用户 2026-12-05 交接词授权代签） | 过 |

## 1 基线（T0 开工）

| 项 | 值 |
|---|---|
| 登记笔 | `3c09576764877e82e755ced8904fe338d21bd60b`（`chore(plan): register docs-placement-scs-flow`） |
| `$base` | `3c095767`（= 登记笔本身；后续实现改动与 V-12 / TC-E-13 均以此为基） |
| 本仓 T0 实现笔 | `f202c75f`（`feat(doc): add doc-placement.json for repo layout`） |
| 本仓 T1 实现笔 | `7e06a93e`（`docs(prd): migrate to directory + index layout`） |
| 本仓 T2 实现笔 | `7c718ecb`（`refactor(doc): replace docs-placement skill with scs doc + gate`） |
| 本仓 T3 实现笔 | `8686003b`（`fix(doc): align doc-tree gate with spec 11.2.4`）+ `1ae301eb`（`docs: remove after and retro directories`） |
| 本仓 T4 实现笔 | `b0de3004`（`feat(skills): add designing-testcase-first, drop prd-to-specs`） |
| 本仓 T5 实现笔 | `479487de`（`feat(skills): add writing-research`） |
| 本仓 T6 实现笔 | 无（目标在仓外，按 plan:118 只记账不提交） |
| 本仓 T7 实现笔 | `115d1c9e`（`docs(prd): move D19 and P3/P4 state, drop docgen-index`） |
| 本仓 T8 实现笔 | `4f7ece99`（`docs(skills): pin demo-code archive criteria in writing-prd`） |
| 本仓收口笔 | `a0c56212`（`docs(plan): mark docs-placement-scs-flow complete`） |
| scs 仓审查修复笔 | `64e0954`（`fix(cli): restore doc migrate guards and tighten dir stamp checks`） |
| 技能判据模型笔 | `1fceea5e`（`feat(skill-criteria): add criteria for designing-testcase-first and writing-research`） |
| scs 仓收尾修复笔 | `5662ee1`（`fix(cli): validate tree target dir and make apply atomic`） |
| scs 仓 T0 实现笔 | `603f08b`（`feat(cli): add scs doc command group`） |
| 开工时 `npm run doc:name` | `命名检查通过（docs）`（exit 0） |

> 登记笔与审计产物格式修正（`docs/reports/review/2026-12-05-docs-placement-scs-flow/delivery-audit.md` 的表格列数）同笔提交，二者都先于 `$base`，不参与任何 diff 判据。

## 2 B0 门禁读数（T0 Step 5，cwd = `d:\Seed\skill-common-script`，先 build 后 install）

| # | 命令 | 退出码 | 读数 |
|---|---|---|---|
| 1 | `npm run typecheck` | 0 | 无输出（0 错误） |
| 2 | `npx vitest run src/commands/doc.test.ts` | 0 | `Tests 5 passed (5)` |
| 3 | `npm run build` | 0 | `tsc -p tsconfig.build.json` 无输出 |
| 4 | `npm i -g .` | 0 | `up to date` |
| 5 | `scs doc --help` | 0 | `init` / `name` / `new` / `tree` / `rename` / `migrate` 六名齐全 |

## 3 夹具冒烟（T0 Step 6，TC-J-04；`--root` 指仓外临时目录）

| 命令 | 退出码 | 输出首行 |
|---|---|---|
| `scs doc init --root $f` | 0 | `已生成 doc-placement.json` |
| `scs doc name --check docs --root $f` | 0 | `命名检查通过（docs）` |
| `scs doc new --dir docs/prd --topic smoke --root $f` | 0 | `docs/prd/20261205143153-smoke/index.md` |
| `scs doc tree --dir docs/prd --require-index --root $f` | 0 | `结构检查通过（docs/prd）` |
| `scs doc migrate --dir docs/prd --json --root $f` | 0 | `{ "ok": true, "code": "OK", "data": { "tasks": [], "skipped": [] }` |

## 4 偏差与口径（不得静默改）

| # | 项 | 处置与依据 |
|---|---|---|
| 1 | gate-record 建档时点后移到 T0 收尾 | 新增任务目录（戳 ≥ `20261202093627`）的 §0「子批 base..tip」只能在实现笔落地后回填；先建空账会让 `[gate-record]` 段必红。本次按 `20261204064716` 台账先例「代码笔 + 台账笔分两次提交」处置 |
| 2 | T0 在本仓为两笔提交（配置笔 + 台账笔） | 同第 1 条：`tip` 需配置笔的 SHA，无法在同一笔内自指；全局约束「每批一个 commit」的解释按此例执行 |
| 3 | `doc.ts` 相对 DEMO §1 的差异 | 按 plan Step 2：`skipRefPaths`（仅改写生效、同名检测仍扫全仓）、`--json` 提示走 `data.note`、配置 fail-closed 校验（rules / `dir` 不含 `..` / stamp 与 layout 枚举 / `--config`·`--dir`·`--template` 必须落在 `--root` 内）、`migrate --apply` 目标已存在转 `skipped`（`why: 目标已存在`）且 exit 1 |
| 4 | 写盘失败口径 | `init` / `new` 写失败给 `无法写入：<rel>`，退出码 2；`ensureConfig` 无法写默认配置时退回内置默认并给 `data.note`（文本模式走 stderr） |
| 5 | `DEFAULT_CONFIG` 不含 `skipRefPaths` | 守 spec §9 A2：scs 默认值不得指向具体仓布局；该键只写在本仓 `doc-placement.json` |
| 6 | 本仓 `doc-placement.json` 的 7 条 `skipRefPaths` | `docs/after/**`、`docs/handoffs/**`、`docs/research/**`、`docs/reports/**`、`docs/devworkflows/**`、`docs/superpowers/**`、`src/observation-check/test/fixtures/**`（spec §11.2.3） |
| 7 | T1 追加第 8 条 `skipRefPaths`：`src/observation-check/test/golden/**` | `observation-r3.expected.md` 含旧 PRD 路径且会被回写，而其输入夹具 `observation-r3.json` 不是 `.md`（不回写）→ `golden.test.ts` 的 D05「render 全文 === expected」必红。与 spec §5 #29「回写把测试夹具改坏」同类，按夹具保护处理 |
| 8 | T1 连带改 `scripts/common/checks/check-observable.test.mjs:505/516` | 该测试用 `join(REPO,'docs','prd','20261026205821-agent-card-contract.md')` 逐段拼路径，字面检索扫不到；迁移后 ENOENT（`# fail 2`）。改指 `.../agent-card-contract/index.md`，断言内容不变 |
| 9 | T1 在本仓为两笔提交（迁移笔 + 台账笔） | 同第 1 条：台账要回填迁移笔 SHA |

## 5 T1 迁移读数

| 判据 | 实测 |
|---|---|
| dry-run（Step 2） | `[DRY-RUN] 迁移 17 项 / 跳过 1 项`，`tasks` 全为 `file-to-dir`（17），`skipped` = `docs/prd/docgen-index.md`（why：单份确定版 / 索引，不进迁移） |
| apply（Step 4） | `已迁移 17 项 / 跳过 1 项`，exit 0 |
| 幂等（V-13，Step 4b） | 重跑 dry-run：`tasks=0 skipped=1`，exit 0 |
| 根层 `.md`（Step 6） | `(Get-ChildItem docs/prd -File -Filter *.md).Count` → `1`（仅 `docgen-index.md`） |
| `tree`（Step 6） | `结构检查通过（docs/prd）`，exit 0 |
| `check:plans`（V-15，Step 6） | exit 0（`[docs-placement-scs-flow] deps: cycle 0 dangling 0`） |
| 归档区 diff（V-12，Step 6） | `git diff --name-status 3c095767 -- docs/after docs/superpowers docs/handoffs docs/research docs/reports docs/devworkflows` → 仅 `A …/gate-record.md` + `M docs/superpowers/plans/current.json` |
| `current.json` hunk | 只两行 `prd`：`20261123123324-rule-eval-flat-layout-rule-hash/index.md`、`20261203221650-agent-card-prose-elimination/index.md` |
| 全量门 | `npm run check` 末行 `check 全部通过`（exit 0） |

### 5.1 引用回写面（11 文件，Step 7；`git diff --cached --numstat -M -- docs/prd`）

| # | 文件 | ± 行数 |
|---|---|---|
| 1 | `docs/prd/20261019093443-docgen-agent-generation/index.md` | 3 / 3 |
| 2 | `docs/prd/20261024073606-dev-workflow-mainline/index.md` | 1 / 1 |
| 3 | `docs/prd/20261031202331-observable-criteria-rollout/index.md` | 2 / 2 |
| 4 | `docs/prd/20261105160504-devworkflow-signoff-dir/index.md` | 1 / 1 |
| 5 | `docs/prd/20261112134234-rule-skill-generation-pause/index.md` | 2 / 2 |
| 6 | `docs/prd/20261113195604-rule-agent-shared-infra/index.md` | 1 / 1 |
| 7 | `docs/prd/20261125130630-rule-eval-consistency-and-naming/index.md` | 1 / 1 |
| 8 | `docs/prd/20261125130630-rule-eval-performance-and-cost/index.md` | 1 / 1 |
| 9 | `docs/prd/20261203221650-agent-card-prose-elimination/index.md` | 1 / 1 |
| 10 | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md` | 2 / 2 |
| 11 | `docs/prd/docgen-index.md` | 1 / 1 |

> 其余 12 个 `R` 项均 0 / 0（只改名，无引用）。逐行看 diff：改动行只替换路径串（`…/<主题>.md` → `…/<主题>/index.md`），正文结论一字未改。

### 5.2 手改的 `.json` 数据面（Step 5，不在改写扫描面）

| 文件 | 行 | 改后 |
|---|---|---|
| `docs/superpowers/plans/current.json` | 35 | `docs/prd/20261123123324-rule-eval-flat-layout-rule-hash/index.md` |
| `docs/superpowers/plans/current.json` | 78 | `docs/prd/20261203221650-agent-card-prose-elimination/index.md` |
| `data/scope-sweep/keywords.json` | 111 | `docs/prd/20261026205821-agent-card-contract/index.md` |
| `data/scope-sweep/keywords.json` | 122 | 同上 |

## 6 T2 删残面 + 接 `[doc-tree]` 门

| 判据 | 实测 |
|---|---|
| 三处路径（TC-E-01） | `Test-Path skills/docs-placement, scripts/docs-placement, data/docgen/models/skills/docs-placement.json` → `False` / `False` / `False` |
| 残留引用（TC-E-02） | `rg -n "docs-placement" --glob '!docs/**' --glob '!output/**' --glob '!data/docgen/models/rules/**/eval/**'` → 1 命中，见偏差 11（本任务目录名，非残留依赖） |
| `package.json` 三条（TC-I-06） | `doc:name` = `scs doc name --check docs`；`doc:rename` = `scs doc rename`；`doc:migrate` = `scs doc migrate`；`npm run doc:name` → `命名检查通过（docs）`，exit 0 |
| `[doc-tree]` 门 | `npm run check` 第 5 行 `[doc-tree] 结构检查通过（docs）`；只在 `scripts/check-all.mjs` 出现 1 次 |
| 看板/清单 | `npm run inventory:cli` → `cli-inventory ok（31 条）`；`rg -n "docs-placement" scripts/common/tools/build-cli-inventory.mjs` → 0 |
| 夹具迁移 | `scripts/common/checks/fixtures/skill-criteria/sample-skill{,.testcase}.json`（4 判据 / 24 例）；`node --test …check-skill-criteria.test.mjs …m6-*.test.mjs` → `pass 28 / fail 0` |
| 全量门 | `npm run check` 末行 `check 全部通过`，exit 0 |

偏差（本批新增，接 §4 编号）：

| # | 项 | 处置与依据 |
|---|---|---|
| 10 | `data/test-discovery.json` 基线下调 | 删 3 个 `doc-*.test.mjs` 后全仓测试文件 193 → 190、用例 1757 → 1721；门禁要求「故意删除后同步更新基线」，故改 `testFiles: 190` / `cases: 1721` / `sampledAt: 2026-12-05` |
| 11 | TC-E-02 的 0 命中留 1 条误报 | 唯一命中是 `data/docgen/registry/semantic-map.json:27` 的 `gateRecord` 路径，内含本任务目录名 `20261205113623-docs-placement-scs-and-testcase-first-flow`（由 PRD 定名，不可改）。它不是对已删技能/脚本/模型的依赖；实际依赖面（`scripts/docs-placement` / `skills/docs-placement` / model / `doc-*.mjs` / 契约）已归零 |
| 12 | `writing-prd` 的指针改指「仓内文档放置约定 + `doc-placement.json`」，未写 `scs doc` | 该技能首屏声明「无外部依赖」，而 `scripts/common/checks/skill-copy.test.mjs:48` 禁止此类技能全文出现 `scs <verb>`；写 `scs doc` 会让该门红。T4 若要把口径改成 `scs doc`，必须同时把依赖声明改成 `需要 scs >= x.y.z`（已在本行留痕） |
| 13 | `m6-landing-target.mjs` 的特例换成通用小节判定 | 原分支 `target.startsWith('docs-placement /')` 删后无法命中；改为 `/\s\/\s/`（「A / B」小节形态）。该函数只被迁移工具与测试使用，现网 `landing` 已是对象，无产物影响；两个测试同步换 `sample / docs 命名`、`skill:sample-skill` |
| 14 | 夹具目录落位 `scripts/common/checks/fixtures/skill-criteria/` | 依 spec §11.3.4：`skill` 字段与 4 个 criterion id 前缀改 `sample-skill`、`landing.target` 改 `sample / …`，`check-skill-criteria.test.mjs` 的 `SRC` 改指夹具；`data/docgen/models/skills/` 只剩 `.gitkeep`，`check:skill-criteria` 报 `0 条 / 绿 0 / 红 0` 属预期 |
| 15 | 连带刷新 | `npm run agents:baseline:update`（`commands.ts:14` 的 verb 改 `scs doc name --check docs`，18 席 `_baseline.json` 同步）；`npm run index:write`（`output/registry/index.json`）；`output/` 不进 git |
| 16 | `[doc-tree]` 用单字符串 + `shell: true` | 与既有 `scs check skills`（`check-all.mjs:420`）同形，避免 Node 的 DEP0190 弃用告警污染门禁输出 |

## 7 T3 删 `docs/after` 与 `docs/superpowers/retro`

| 判据 | 实测 |
|---|---|
| 删除前计数 | `(Get-ChildItem docs/after -File).Count` → `22`；`docs/superpowers/retro` 顶层无文件（唯一 1 篇在子目录 `2026-10-18-1653-prd-doc-as-component/` 内） |
| 删除后路径（V-6） | `Test-Path docs/after, docs/superpowers/retro` → `False` / `False` |
| 夹具改指 | `src/observation-check/test/fixtures/20261026164718-agent-card-composition-exploration.md`（42031 B）；`baseline.test.ts:12` 的 `EXPLORATION` 改指该件，F04「PRD 指针在位」仍绿 |
| 配置清理 | `.dev-workflow.json:10` 与 `config.mjs:26-28` 的 `historyPrefixes`、`scope-sweep.mjs:27-32` 的 `HISTORY_PREFIXES` 各去 `docs/superpowers/retro/`、`docs/after/` |
| 策略清理 | `paths.ts:29-32` 删 `docs.after` / `docs.retro` 两个 ledger 项；`npm run agents:baseline:update` → `写入 18 席` |
| 文档清理 | `README.md:118` 改写为「待办落 handoffs 开放问题 + PRD §7」 |
| 门禁 | `npm run check` 第 5 行 `[doc-tree] 结构检查通过（docs/prd）`、末行 `check 全部通过`；`[测试] 全仓测试文件 190 个（基线 190）` |

偏差（本批新增）：

| # | 项 | 处置与依据 |
|---|---|---|
| 17 | T2 的 `[doc-tree]` 首版实现与 spec §11.2.4 不符 | 首版用 `--dir docs`（无 `--require-index` / `--json`）、失败只置 `failed` 不 `exit(1)`、无修复命令块。T3 批内按 spec 改正为 `scs doc tree --dir docs/prd --require-index --json` + 失败块（含两条修复命令）+ `process.exit(1)`，单列一笔 `fix(doc): align doc-tree gate with spec 11.2.4`（`8686003b`） |
| 18 | 探索稿以原名复制，未改名 | 保留 `20261026164718-agent-card-composition-exploration.md` 原名，便于与 git 历史对照；`skipRefPaths` 的 `src/observation-check/test/fixtures/**`（T1 已加）覆盖该目录，回写不会碰它 |
| 19 | 历史文档里的 `docs/after/`、`docs/superpowers/retro/` 引用未改 | 分布于 `docs/handoffs/**`、`docs/reports/**`、`docs/superpowers/reviews/**`、`docs/prd/docgen-index.md`：均属「历史记录不改」，且前四类在 `skipRefPaths` 内；`docgen-index.md` 由 T7 整篇删除 |
| 20 | `docs/superpowers/retro/` 是子目录形态 | `git rm -r docs/superpowers/retro` 删整目录（含 `2026-10-18-1653-prd-doc-as-component/retro-01-ledger-compression.md`），与 TC 现状事实 18 一致 |

## 8 T4 新建 `designing-testcase-first`，删 `prd-to-specs`

| 判据 | 实测 |
|---|---|
| 五件套（TC-F-01） | `skills/designing-testcase-first/{SKILL.md,references/tiers.md,references/spec-patch.md,assets/spec-template.md,assets/revision-log.md}` 五个 `Test-Path` 全 `True` |
| 旧技能（V-5 / TC-E-06） | `Test-Path skills/prd-to-specs` → `False`；`skilldependencies/prd-to-specs.json` 已删；`rg -n "prd-to-specs" skilldependencies` → 0 |
| 依赖登记 | 新建 `skilldependencies/designing-testcase-first.json`（`skill` 同名，`dependencies.skills: []`）；`manifest.json:3` 与 `dev-workflow.json:7` 改指新技能 |
| 两处断言（§5 #25） | `validate.test.mjs:47` 与 `dev-workflow-registry.test.ts:51` 的期望集合改为 `['designing-testcase-first','parliament']`（`.sort()` 后字面顺序） |
| 边界句（TC X-7） | `README.md:37`、`skills/writing-prd/SKILL.md:3/58`、`skills/spec-testcase-gate/SKILL.md:3`、`skills/dev-workflow/SKILL.md:3` 改指 `designing-testcase-first`；`docs/guide/skills/README.md` 的套系图 / 依赖表 / 第 2 节同步 |
| 残留（TC-E-02 同口径） | `rg -n "prd-to-specs" --glob '!docs/**' --glob '!output/**' --glob '!data/docgen/models/rules/**/eval/**'` → 0 |
| 体检（TC-E-07） | `scs check skills --root . --manifest skilldependencies/manifest.json` → `0 findings`，exit 0 |
| 全量门 | `npm run check` 末行 `check 全部通过`，exit 0；`[测试] 全仓测试文件 190 个（基线 190）` |

偏差（本批新增，接 §4 编号）：

| # | 项 | 处置与依据 |
|---|---|---|
| 21 | 探索稿夹具里的 `prd-to-specs` 改成 `designing-testcase-first` | plan:97 的验收要求全仓（除 docs / output / eval）0 命中，而 `src/observation-check/test/fixtures/20261026164718-agent-card-composition-exploration.md:509` 是 T3 逐字复制件（偏差 18），不改就留 1 条命中、验收不可达。夹具只被 `baseline.test.ts` 的 F04 读两处字符串（`coverage:` 片段与 PRD 指针），改后 F04 仍绿；原文在 git 历史可查 |
| 22 | description 由「走 superpowers 的 …」改为「superpowers 的 …」 | `check-skill-single-source.mjs:15` 的 `POINTER_RE` 把「走 superpowers」判成悬空技能指针（superpowers 不在本仓 `skills/`），会让 `npm run check` 红。四个 Do not use 短语与三个触发语不变，TC-F-03 的检索面不受影响 |
| 23 | 两处依赖断言的期望数组字面顺序 | `.sort()` 后 `designing-testcase-first` 排在 `parliament` 前，故 `validate.test.mjs:50` 与 `dev-workflow-registry.test.ts:55` 写 `['designing-testcase-first','parliament']`；与 spec §11.3.6 的集合口径一致，仅字面顺序不同 |
| 24 | 新依赖件 `dependencies.skills` 取空数组 | 按 plan:91 的显式形态落盘；本技能会调 `parliament`、引用 `spec-testcase-gate`，但依赖清单登记的是硬依赖，空数组过 `validate.test.mjs:33`「依赖都在套件内」。后续若改按硬调用登记，改该文件并重跑体检 |
| 25 | guide 套系图删掉 `PS -.->|共用建模六条| MC` | 该边原属 `prd-to-specs` → `modeling-conventions`；新技能不引用 `modeling-conventions`，保留会造出假关系。`PA -.->|spec 送审判据| SG` 保留（parliament 仍引用 spec-testcase-gate） |

## 9 T5 新建 `writing-research`

| 判据 | 实测 |
|---|---|
| 三件套（TC-G-01） | `skills/writing-research/{SKILL.md,assets/research-template.md,references/section-guide.md}` 三个 `Test-Path` 全 `True` |
| 登记与边界（TC-G-10 / E-14） | `skilldependencies/writing-research.json` 新建；`rg -n "writing-research" skilldependencies/manifest.json` 命中；`Test-Path skills/writing-handoffs` → `False` |
| 体检 | `scs check skills --root . --manifest skilldependencies/manifest.json` 首行 `0 findings`；`node scripts/common/checks/check-skill-single-source.mjs` 首行 `check-skill-single-source ok（58 个技能文件）` |
| 全量门 | `npm run check` 末行 `check 全部通过`，exit 0 |

偏差（本批新增，接 §4 编号）：

| # | 项 | 处置与依据 |
|---|---|---|
| 26 | description 两处由「走 superpowers 的 …」改为「superpowers 的 …」 | 同偏差 22：`check-skill-single-source.mjs:15` 把「走 superpowers」判成悬空技能指针。PRD:186 的三个触发语与四个边界短语保留，只去动词「走」 |
| 27 | 指南新增 `writing-research` 节与「研究」套系行（plan T5 Files 未列指南） | `dev-workflow-files.test.ts:218`（TC-E23）断言指南节标题集合 = `manifest.skills`，不补节必红；套系行按指南「维护本图」第 1 条同步。首跑 `npm run check` 因缺节红一次，补节后转绿 |

## 10 T6 删旧 command

| 判据 | 实测 |
|---|---|
| 触发面（Step 1） | `rg -n "先写 testcase 再写 spec" skills/designing-testcase-first/SKILL.md` → 命中 `:3`（description） |
| 删除（Step 2） | `DeleteFile` 删 `%USERPROFILE%\.trae-cn\commands\write-spec-testcase-plan.md`，输出 `Deleted 1 target(s): 1 recycled`；命令目录余 4 个 command |
| 删除后（Step 3） | `Test-Path "$env:USERPROFILE\.trae-cn\commands\write-spec-testcase-plan.md"` → `False` |
| 仓内残留（验收） | `rg -n "write-spec-testcase-plan" --glob '!docs/**' .` → 0 命中 |
| 仓内提交（Step 4） | 目标在仓外，按 plan:118「只记账」处理；`git status --short` 空输出 |

偏差（本批新增，接 §4 编号）：

| # | 项 | 处置与依据 |
|---|---|---|
| 28 | 删除进回收站，不是永久删除 | `DeleteFile` 的删除事件为「1 recycled」；需要彻底移除时由用户清空回收站。判据只要求路径不存在（已 `False`），回收站不构成仓内残留 |

## 11 T7 迁 D19 / P3 / P4，删 `docgen-index.md`

| 判据 | 实测 |
|---|---|
| 原文（Step 1） | 删除前读取 `docs/prd/docgen-index.md` 的 `:12` / `:13`（P3 / P4 状态行）与 `:45`（D19），原文迁入 pause PRD |
| pause PRD 自持（Step 2） | 第 5 行改为「单一源：P3 / P4 状态与 D19 决策行由本文自持（见 §0）」；新增 `## 0` 含 §0.1 状态行、§0.2 D19；该文件 `docgen-index` 0 命中 |
| 删除（Step 3） | `git rm docs/prd/docgen-index.md` → `rm 'docs/prd/docgen-index.md'`，exit 0 |
| 出口（Step 4） | `Test-Path docs/prd/docgen-index.md` → `False`；`(Get-ChildItem docs/prd -File -Filter *.md).Count` → `0`；`npm run check` 末行 `check 全部通过`（TC-D-01 转绿） |
| 验收（TC-E-09 / E-11） | `rg -n "rule / skill 文件生成恢复" docs/prd/20261112134234-rule-skill-generation-pause/index.md` 命中 `:23`；`rg -n "docgen-index" docs/prd/20261112134234-rule-skill-generation-pause/index.md` → 0；`docs/bak` 下 `*docgen-index*` → 0 条 |

偏差（本批新增，接 §4 编号）：

| # | 项 | 处置与依据 |
|---|---|---|
| 29 | pause PRD §7「两份 PRD 未创建」一行改写 | 原行用 Glob 结果列举文件名，含 `docgen-index.md`；TC-E-09 要求该文件 `docgen-index` 0 命中，故改成不带文件名的表述，并注明「索引已于 2026-12-05 删除，D19 与 P3/P4 状态迁入 §0」。结论（两份 PRD 未创建）不变 |
| 30 | 原索引的 D6 与 §4 评审规则只留文字引用 | 索引删除后 D6 / §4 无落点：D6 改为「D6，2026-10-18 主持人决定；原索引已删，D6 只留 git 历史」，§4 改为「按 PRD 评审规则」，不另建第二份索引 |
| 31 | pause PRD §6 的 `docs-placement` 引用改指「仓内文档放置约定」 | 该技能已于 T2 退役（`scs doc` 承接）；本次顺带改指，避免该文件继续引用已退役技能。原结论（被取代时原文保留）不变 |

## 12 T8 `writing-prd` demo 归档收口

| 判据 | 实测 |
|---|---|
| Step 1 核验 | `skills/writing-prd/SKILL.md:38` 已有「写 `demo-code.md` 并在 index 附录 A 引用」与「不在设计阶段落实现」；核验通过，未改 |
| Step 2 落判据 | `skills/writing-prd/references/section-guide.md` 新增「demo 归档（预先设计的代码 / 原型）」节：参考件声明 / 五块内容 / 附录 A 引用 / 无 demo 写「不适用」 |
| 验收（V-11） | `rg -n "demo-code.md" skills/writing-prd/SKILL.md` 命中 `:3/:38/:46/:61/:67`；`rg -n "demo-code" skills/writing-prd/references/section-guide.md` 命中 `:66`；`Test-Path docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` → `True` |
| 体检与全量门 | `scs check skills --root . --manifest skilldependencies/manifest.json` 首行 `0 findings`；`npm run check` 末行 `check 全部通过` |

偏差（本批新增，接 §4 编号）：

| # | 项 | 处置与依据 |
|---|---|---|
| 32 | T8 的 Files 列了 `SKILL.md`，实际未改 | plan Step 1 是「核验，缺则补」；`SKILL.md:38` 已含触发与「不落实现」，核验通过即不动，避免无意义改动。本批实现笔只改 `section-guide.md` |

## 13 收口清单（V-1～V-15）

| 判据 | 命令 / 读数 |
|---|---|
| V-1 | `scs doc tree --dir docs/prd --require-index` 首行 `结构检查通过（docs/prd）`，exit 0；`(Get-ChildItem docs/prd -File -Filter *.md).Count` → `0` |
| V-2 | `Test-Path skills/docs-placement, scripts/docs-placement, data/docgen/models/skills/docs-placement.json` → 三条 `False` |
| V-3 | `scs doc --help` 含 `init` / `name` / `new` / `tree` / `rename` / `migrate` 六条 |
| V-4 | `Test-Path skills/designing-testcase-first/SKILL.md` → `True`；`scs check skills …` 首行 `0 findings` |
| V-5 | `Test-Path skills/prd-to-specs` → `False` |
| V-6 | `Test-Path docs/after, docs/superpowers/retro` → `False` / `False` |
| V-7 | `npm run check` 末行 `check 全部通过`，exit 0 |
| V-8 | `npm run doc:name` 末行 `命名检查通过（docs）`，exit 0 |
| V-9 | `Test-Path docs/prd/docgen-index.md` → `False` |
| V-10 | §9「三件套」行：三件 `Test-Path` 全 `True` |
| V-11 | 见 §12 验收行：两处 `rg` 命中、`demo-code.md` 存在 |
| V-12 | §5「归档区 diff」行：仅 `A …/gate-record.md` + `M current.json` |
| V-13 | §5「幂等」行：重跑 dry-run `tasks=0 skipped=1` |
| V-14 | §6「看板/清单」行：`rg -n "scripts/docs-placement"` 0、生成器 0 |
| V-15 | `npm run check:plans` 首行 `current-plans: 10 份（进行中 3 / 已完成 7 / 受阻 0）/ checks 3 / fail 0 => ok`，exit 0；本任务条目 `已完成（跳过判据）` |

## 14 审查修复（TRAE-code-review，6 条）

> 来源：对本任务 T0–T8 的通用代码审查；6 条全部修复，代码在 scs 仓 `64e0954`，本仓只回填读数。

| # | 问题 | 修法 |
|---|---|---|
| 1 | `rewriteRefs` 只扫 `.md`，`.json` / `.mjs` 路径静默过期（旧 `doc-migrate-stamps` 扫 md/mjs/json） | 扫面恢复 `\.(md|mjs|json)$`；`rename` 沿用旧口径（只改 `.md`），改后提示仍含旧名的 `mjs/json/ts` 文件 |
| 2 | file→dir 迁移缺「需人工起名」守卫，中文文件名会被静默迁成带戳目录 | `dir-index` 分支加 `BAD_NAME_RE` + `KEBAB_RE` 判定，命中转 `skipped` |
| 3 | 目录戳判据放宽（两种格式 + 不校验 kebab），放行 #2 的产物 | `checkTree` 按 `rule.stamp` 用严格正则（14 位 / 日期），建议名先剥旧戳 |
| 4 | `file` 布局迁移缺同名文件守卫，按 basename 全仓替换会改错引用 | 迁移前查同名，命中转 `skipped`（`why: 同名文件`） |
| 5 | `--template` 不存在时静默写空正文、exit 0 | `newDoc` 前置 `existsSync`，缺失即 exit 2 `模板不存在` |
| 6 | `migrate --dir <子目录>` 被扩张成配置根目录 | 以 `--dir` 为扫描根；传入已是带戳目录时转 `skipped`（`已是带戳目录`） |

| 判据 | 实测 |
|---|---|
| 单测 | `npx vitest run src/commands/doc.test.ts` 末行 `Tests 11 passed (11)`（原 5 + 新增 6） |
| 类型 / 构建 / 安装 | `npm run typecheck` 无输出 exit 0；`npm run build` exit 0；`npm i -g .` → `up to date` |
| 本仓门 | `npm run doc:name` 末行 `命名检查通过（docs）`；`scs doc tree --dir docs/prd --require-index` 首行 `结构检查通过（docs/prd）`；`npm run check` 末行 `check 全部通过` |

偏差（本节新增，接 §4 编号）：

| # | 项 | 处置与依据 |
|---|---|---|
| 33 | 验证时在 scs 仓误跑 `scs doc tree`，自动生成 `doc-placement.json` | `ensureConfig` 对缺配置的根会自动写默认配置（Q-4 设计如此）；该文件已删除、未提交，`git status --short` 只剩两个改动文件 |
| 34 | `rename` 未扩到 `.json` / `.mjs` 自动回写 | 旧 `doc-rename.mjs` 的命中扫描本来就只扫 `.md`（`walkMdFiles`），本次只补「提醒」不改成自动改写，避免扩大改名的影响面 |

## 15 补技能判据模型（审查遗留 #1）

> `data/docgen/models/skills/` 此前只有 `.gitkeep`：T2 删掉 `docs-placement` 模型后，两个新技能没有判据模型，`check-skill-criteria` 对真技能是空扫。

| 判据 | 实测 |
|---|---|
| 模型与用例 | 新增 `designing-testcase-first{,.testcase}.json`（4 条）与 `writing-research{,.testcase}.json`（3 条），共 16 个 case，每条判据都有正例与反例 |
| 检查器 | `node scripts/common/checks/check-skill-criteria.mjs` 首行 `skill-criteria 7 条 / 绿 7 / 红 0`，末行 `skill-criteria ok` |
| 全量门 | `npm run check` 末行 `check 全部通过` |
| 判据口径 | 逐条对应技能 `SKILL.md` 的「验证」节：档位与 N 一致 / 按档产物齐 / 无 `-v2` 分支 / P0 退回重做；头部八栏非空 / 推断与未落地有标记 / 出处与引用可溯 |

## 16 收尾两项（`tree --dir` 子目录 + apply 原子性）

| 判据 | 实测 |
|---|---|
| 具体目录校验 | `checkTree` 对入参目录本身做戳 + 必需文件判定（`doc.ts` `tRel !== ''` 分支）；本仓 `scs doc tree --dir docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow` 首行 `结构检查通过（…）`，exit 0 |
| 原子性 | `migrateDocs` / `renameDoc` 改为「先改名、后回写」；回写抛错时把名字改回并记 `why`，不再留「引用已改、文件未动」 |
| 单测 | `npx vitest run src/commands/doc.test.ts src/registry.test.ts` → `Tests 22 passed (22)`（doc 12 + registry 10） |
| scs 全量 | `npm test` → `Test Files 12 passed (12)` / `Tests 177 passed (177)`，exit 0 |
| 本仓门 | `npm run doc:name` 末行 `命名检查通过（docs）`；`scs doc tree --dir docs/prd --require-index` 首行 `结构检查通过（docs/prd）`；`npm run check` 末行 `check 全部通过` |

偏差（本节新增，接 §4 编号）：

| # | 项 | 处置与依据 |
|---|---|---|
| 35 | T0 的 B0 门禁只跑 `doc.test.ts`，漏掉 `registry.test.ts`，留下 1 条红（`lists groups and group commands` 仍按旧五组断言） | 本次全量 `npm test` 抓到；已在 `registry.test.ts` 补 `doc` 组与六个子命令断言。B0 门禁口径改为「改动命令注册时至少跑全量 `npm test`」 |
| 36 | `tree --dir <具体文档目录>` 此前近乎空跑 | 本次补「目录自身」判定；根目录调用行为不变（`tRel === ''` 跳过该分支），`npm run check` 的 `[doc-tree]` 仍只挂 `docs/prd` |

## 17 终验签字

| 项 | 值 |
|---|---|
| 验收人 | 用户（本人，非代签） |
| 日期 | 2026-12-05 |
| 结论 | 通过 |
| 覆盖范围 | T0–T8 全部批次 + 审查修复 6 条（§14）+ 技能判据模型 7 条（§15）+ 收尾两项（§16） |
| 出口读数 | `npm run check` 末行 `check 全部通过`；`npm run doc:name` 末行 `命名检查通过（docs）`；`scs check skills --root . --manifest skilldependencies/manifest.json` 首行 `0 findings`；`npm test`（scs 仓）`Tests 177 passed (177)` |
| 遗留 | 无阻塞项；`docgen-index` 的 11 处历史引用按「不改历史结论」不动；未 push（用户未要求） |
