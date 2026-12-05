# 文档生命周期与 spec 前置流程重构：技术设计（spec）

> **状态**：待审（3 轮评审已走完：第 1 轮 P0 4 / P1 14 / P2 12；第 2 轮 P0 1 / P1 9 / P2 22；第 3 轮 P0 0 / P1 3 / P2 22；**P0 / P1 已清零**，余项 P2 见 §13 第 4 行）。
> **定级**：**全量档，N=3**（PRD §3.3 / Q-14；与 testcase 头部一致）。命中触发②（改 `doc-placement.json` 这类公共契约）与③（需迁移 `docs/**`），且①同时动到 `scripts/`、`skills/`、`data/docgen/`、`src/docgen/` 多处。
> **输入（双重）**：
> - `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md`（下称 **PRD**，行号指该文件）；
> - `docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-testcase.md`（下称 **TC**，105 条）；
> - `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md`（下称 **DEMO**，参考件，不是实现）。
> **跨仓**：`d:\Seed\skill-common-script`（`scs` CLI，下称 **scs 仓**）。
> **不写代码声明**：本文只定义怎么做、失败面、验收与回滚；不创建实现文件、不执行迁移、不跑评审（PRD:246 / Q-16）。

---

## 0 术语（每个术语给中文解释）

| 术语 | 中文解释 |
|---|---|
| `scs doc` | 取代 `docs-placement` 技能的文档放置命令组，六个子命令：`init` / `name` / `new` / `tree` / `rename` / `migrate` |
| 配置驱动 | 命令行为全部由 `<root>/doc-placement.json` 的 `rules` 决定；`scs` 内置默认只含通用 `docs/*` 布局（守 scs R11） |
| finding | 一条不合格项，字段 `rel` / `kind` / `expect` / `suggest?`，全部挂在 `--json` 的 `data.findings[]` 下 |
| finding 种类 | `missing`（目录不存在）/ `dir-stamp`（目录缺时间戳戳）/ `dir-missing-file`（目录缺必需文件）/ `loose`（`dir-index`/`dir-fixed` 目录下的散文件）/ `stamp`（单文件缺戳）/ `generic`（文件名含中文 / 空格 / 下划线）/ `require-index`（该目录布局不是 `dir-index`） |
| task | `migrate` 的一项待办，字段 `from` / `to` / `kind`，`kind ∈ {dir, file, file-to-dir}` |
| skipped | `migrate` 的跳过项，字段 `rel` / `why`；`why` 的合法字面见 §11.2.5 |
| dry-run | `rename` / `migrate` 的默认模式：只打印计划，不改盘 |
| `skipRefFiles` | 回写引用时按**文件名** glob 跳过的清单（默认 `*-transcript.md` / `userconversation.md` / `*.log`） |
| `skipRefPaths` | **本文新增**：回写引用时按**相对路径** glob 跳过的清单；缺省为空数组（不进 scs 默认值，见 A2） |
| `doc-placement.json` | 本仓的放置配置，落在仓根；与 `docs/` 平级（TC K-6） |
| JSON 包络 | `--json` 时 stdout 输出的**多行** JSON，复用 scs 既有 `jsonEnvelope`；结果一律在 `data` 下（TC K-3） |
| 契约假设 K-1…K-11 | TC §2.1 已裁定的接口项（K-3 已裁为「对齐 `jsonEnvelope`」），本文全部承接，不另立名字 |
| 批次 B0…B8 | PRD §4 的落地顺序；每批一次提交、可单批回滚 |
| 三档（全量 / 标准 / 轻量） | `designing-testcase-first` 的风险分档，默认 N 分别 3 / 2 / 1 |
| 归档区 | 本仓的 `docs/superpowers/**`、`docs/handoffs/**`、`docs/research/**`、`docs/reports/**`、`docs/devworkflows/**`、`docs/after/**`；引用回写默认跳过它们（A2） |
| 门空转 | 判据在输入为 0 时仍报通过（本例：`check-skill-criteria` 在 0 个 model 时打印 `0 条` 并 ok），见 §8 风险 3 |

---

## 1 背景与目标

**背景**：文档放置能力现在由技能 + 私有脚本提供，命名判据分散在 `skills/docs-placement/SKILL.md:44` 与 `scripts/docs-placement/doc/doc-name.mjs:45`；`docs/prd` 同时允许单文件与目录两种形态，根层实有 18 个 `.md`（17 个单文件 PRD + `docgen-index.md`）；`doc:name` 落在将被删除的脚本上（`package.json:22`）。spec 前置流程由一条 command 承载，硬编码 N=3 与固定顺序。

**目标**（逐条对应 PRD §2）：

1. `docs/prd` 只允许 `docs/prd/<YYYYMMDDHHmmss>-<主题>/index.md`；根层 0 个散文件（`docgen-index.md` 删除后成立）。
2. 删除 `skills/docs-placement/`、`scripts/docs-placement/`、`data/docgen/models/skills/docs-placement*.json`；能力改由 `scs doc` 提供。
3. 删除 `skills/prd-to-specs/`；新增 `designing-testcase-first`（三档）。
4. 新增 `writing-research`；handoffs 不新建技能，直接用 superpowers `writing-session-handoff`。
5. 删除 `docs/after/` 与 `docs/superpowers/retro/`，同步清 README、`.dev-workflow.json`、技能引用与**引用它们的测试夹具**。
6. PRD 目录可含 `demo-code.md` 参考件（本次已落）；`writing-prd` 核验归档步骤。

一句话：**把「文档放哪、叫什么」收编为一条可机判的 CLI，把「先 testcase 再 spec」收编为一条三档技能**；两件事都以「可复跑命令」为唯一判据，不以散文为准。

## 2 范围与非目标

**范围内**

| 面 | 具体对象 |
|---|---|
| scs 仓（新代码） | `src/commands/doc.ts`、`src/commands/doc.test.ts`、`src/commands/program.ts`、`src/registry.ts`、`src/commands/json-envelope.ts`（只调用，不改） |
| 本仓配置 | `doc-placement.json`（新建，含 `skipRefPaths`）、`package.json` 的 `doc:name` / `doc:rename` / `doc:migrate` |
| 本仓删除 | `skills/docs-placement/`、`scripts/docs-placement/`、`data/docgen/models/skills/docs-placement{,.testcase}.json`、`skills/prd-to-specs/`、`docs/after/`、`docs/superpowers/retro/`、`docs/prd/docgen-index.md`、`data/golden/cli-contract/doc-{name,migrate-stamps}.json` |
| 本仓改指 | `data/cli-inventory.json`（数据）**与** `scripts/common/tools/build-cli-inventory.mjs`（生成器）、`scripts/common/lib/cli-specs.mjs`、`scripts/common/tools/m6-landing-target.mjs`（+ 两个测试）、`scripts/common/lib/stamp-dir-name.mjs`（注释）、`scripts/dev-workflow/checks/scope-sweep.mjs:27-34`（`HISTORY_PREFIXES` 去两项）、`src/docgen/builders/agents/policy/definitions/commands.ts:14`、`src/docgen/builders/agents/policy/definitions/paths.ts:30/33`（`ledger` 去 `docs/after/` 与 `docs/superpowers/retro/`） |
| 本仓新增 | `skills/designing-testcase-first/`（五件）、`skills/writing-research/`（三件）、`skilldependencies/{designing-testcase-first,writing-research}.json` |
| 本仓接线 | `scripts/check-all.mjs`（新增 `[doc-tree]` 门）、`skilldependencies/manifest.json`、`skilldependencies/dev-workflow.json`、`README.md`、`.dev-workflow.json`、`docs/guide/skills/README.md`、三处技能边界句 |
| 受删改连带影响的测试夹具 | `src/observation-check/test/baseline.test.ts:12`（读 `docs/after/...`）、`skilldependencies/test/validate.test.mjs:47-50`、`src/docgen/builders/agents/test/dev-workflow-registry.test.ts:51-57`、`scripts/common/checks/check-skill-criteria.test.mjs:28-36` |

**非目标**

- 不改 `docs/superpowers/specs`、`plans`、`handoffs` 的既有 md 内容（PRD:76；TC-E-13）；引用回写跳过归档区（A2）。唯一例外是 `docs/superpowers/plans/current.json` 的 `prd` 字段（A15）。
- 不新建 `writing-handoffs`（PRD Q-8）、不新增 spec / plan 写作技能（PRD:76）。
- 不改 scs 既有 `jsonEnvelope` 与 `check` / `ledger` / `list` 的行为（A11）。
- 不在本 spec 内写业务代码、不执行迁移、不跑评审。
- 不把 `docs/prd` 的历史 PRD 正文重写（只允许 B1 的路径串替换，逐文件复核，见 §11.3.3）。
- 不更新 `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` 的答案键（已过期快照，A16）。

## 3 输入与输出

| 阶段 | 输入 | 输出（可验收） |
|---|---|---|
| B0 | DEMO 第 1–4 节代码 + PRD:104-118 配置 | scs 仓新增 `doc` 命令组；本仓 `doc-placement.json`；`npm run typecheck` / `npx vitest run src/commands/doc.test.ts` / `npm run build` / `scs doc --help` 四条全过 |
| B1 | 17 个单文件 PRD + `doc-placement.json` | `docs/prd/<戳>-<主题>/index.md` × 17；根层只剩 `docgen-index.md`（B7 删）；`tree --require-index` exit 0；`current.json` 两处 `prd` 改指 |
| B2 | B1 完成 | 技能 / 脚本 / 两份 model / golden 契约 / 生成器条目 / m6 分支删除；三个 `doc:*` script 改指 `scs`；`[doc-tree]` 门接入；agent policy 命令串改指 `scs doc name` |
| B3 | — | `docs/after/`、`docs/superpowers/retro/` 删除；`.dev-workflow.json` 的 `historyPrefixes` 去两项；README 同步；`baseline.test.ts` 夹具改指 |
| B4 | — | `designing-testcase-first` 五件落盘；`prd-to-specs` 及其依赖删除；两处「依赖恰为 parliament + prd-to-specs」断言改口径；三处边界句改指 |
| B5 | — | `writing-research` 三件落盘 + 依赖登记 |
| B6 | — | `C:\Users\<用户>\.trae-cn\commands\write-spec-testcase-plan.md` 删除 |
| B7 | — | D19 + P3/P4 状态迁入 pause PRD；`docs/prd/docgen-index.md` 删除 |
| B8 | — | `writing-prd` 的 demo 归档步骤核验 + `references/section-guide.md` 补判据 |

## 4 状态与转移

### 4.1 批次（B0 → B8）

```text
B0 scs doc 可用 ──→ B1 docs/prd 迁移 ──→ B2 删技能/脚本 + 门禁 ──→ B3 删 after/retro
   ──→ B4 designing-testcase-first ──→ B5 writing-research ──→ B6 删旧 command
   ──→ B7 迁 D19 + 删 docgen-index ──→ B8 writing-prd 收口
```

- **硬顺序**：B1 先于 B2。PRD:295 原文 `顺序固定为 B1 迁移 → B2 门禁；门禁上线前 doc tree 必须 exit 0`。
- **不可逆点**：B2 起 `doc:name` 落点换成 `scs`，此后必须 `npm run build` + `npm i -g .` 才能跑全量 check（§8）。
- 每批一次提交；回滚以批为粒度（§11.6）。

### 4.2 `scs doc` 的配置状态

| 状态 | 触发 | 转移 |
|---|---|---|
| S0 无配置 | `<root>/doc-placement.json` 不存在 | 写默认配置（7 条 rules）→ S1；**文本模式** stderr 打 `[doc] 未找到配置，已生成默认：<rel>` |
| S0′ 无配置且不可写 | 写盘抛错 | 用内置默认继续 → S1（不中断）；stderr 打 `[doc] 未找到配置且无法写入，使用内置默认：<rel>` |
| S1 有配置 | 文件存在且 `rules` 是数组 | 正常执行 |
| S2 显式配置缺失 | `--config <p>` 且文件不存在 | exit 2（`配置不存在：<abs>`），**不生成任何默认配置** |
| S3 配置结构错 | `rules` 非数组 / 某条 rule 非法 | exit 2（`配置缺 rules 数组：<abs>` / `配置规则不合法：<第N条>`） |

> `--json` 模式下 S0/S0′ 的提示**不进 stderr**，改放 `data.note`（字符串），保证 `2>&1 | ConvertFrom-Json` 不被污染（§11.2.2）。

### 4.3 `migrate` / `rename` 的执行状态

```text
dry-run（默认）─打印 tasks/skipped 与命中清单─→ 人工复核 ─--apply─→ 改盘 ─→ 复跑 dry-run 应得 0 项
```

- 幂等：`--apply` 后再跑 dry-run 必须 `tasks.length = 0`（已合规文件 `judgeFile` 返回 `null`，已带戳目录被 `STAMP_DIR_RE` 跳过）。
- 半途失败（改名中断）：不回滚已改项，直接重跑 `--apply` 补齐（每项自身幂等）；已改名的项不再产生 task。
- 目标已存在：`--apply` 时 `to` 已存在 → 该 task 转 `skipped`（`why: '目标已存在'`），整体 exit 1（`migrate` 唯一的 1 档触发面）。

### 4.4 三档定级与纠偏

- 档位只升不降（PRD:130 原文 `中途发现隐藏复杂度只能升级、不能降级；拿不准时按上一档（标准 → 全量）`）。
- 纠偏：P0 退回 brainstorming 重做；P1/P2 原地补丁 + 修订记录；**同一 spec 文件**，不建 `-v2`（PRD:138）。

## 5 失败面与边界

| # | 失败面 | 触发 | 表现 | 处置 / 判据 |
|---|---|---|---|---|
| 1 | 配置缺失被打成硬错 | fresh clone / 夹具仓 | 所有子命令直接 exit 2 | 走 S0/S0′：自动生成或用内置默认，退出码由业务结论决定（TC-C-01 / C-04） |
| 2 | 显式配置路径错 | `--config` 指到不存在文件 | 静默回落默认 | exit 2 且**不写盘**（TC-C-02） |
| 3 | 配置被写坏 | `rules` 非数组 / rule 非法 | 运行时读到 `undefined` 到处炸 | 启动即校验，exit 2（TC-C-03） |
| 4 | 目录不存在被当用法错 | `tree --dir docs/xyz` | 与「用法错」混成 exit 2 | 固定 exit **1** + `kind=missing`（TC-A-18） |
| 5 | 用法错 | 缺 `--dir` / 缺 `--name` | 无提示或错码 | exit 2 + 用法串（TC-A-09 / A-27） |
| 6 | 目标已存在 | 同日同名 `new` | 覆盖已有文件 | exit 1，不写盘（TC-A-13） |
| 7 | 改名撞车 | 新路径已存在 / 旧路径不存在 | 覆盖或空跑 | 均 exit 2，不写盘（TC-A-21 / A-22） |
| 8 | 同名 basename 改错引用 | 仓内存在两份同名文件 | 按 basename 全文替换 → 改错 | 命中同名即 exit 1 拒绝执行（TC-A-23；DEMO:284-289）；同名检测**不**跳 `skipRefPaths`（否则漏判） |
| 9 | 中文 / 空格 / 下划线的文件名 | 带戳目录内的 `中文.md` | `generic` 被戳目录豁免吞掉 | `generic` 判定**先于**带戳目录豁免（DEMO:168 在 :172 之前；TC-A-07） |
| 10 | 中文目录名 | `docs/prd/中文目录/` | 自动拼出 `<戳>-中文目录/` 假合规 | `migrate` 进 `skipped`，`why` 固定 `需人工起名：含中文 / 空格 / 下划线`，不改名（TC-A-36；A4） |
| 11 | 散文件 | `docs/prd/loose.md` | 被 `index.md` 豁免掩盖 | `kind=loose`（TC-A-29） |
| 12 | 单文件缺戳 | `docs/handoffs/next-task.md` | 只报目录层 | `kind=stamp` + `suggest`（TC-A-30） |
| 13 | 目录缺必需文件 | `dir-fixed` 缺 `gate-record.md` | 只查 `index.md` | 按 `rule.index ?? rule.file` 判定（TC-A-31） |
| 14 | 回写引用改到对话件 | `userconversation.md` / `*-transcript.md` | 对话记录被动 | `skipRefFiles` 按 basename 跳过（TC-A-34） |
| 15 | 回写引用改到归档区 | `docs/superpowers/specs/**` 含旧路径 | 历史 spec 被改 → TC-E-13 红 | 本仓 `skipRefPaths` 跳过归档区（A2） |
| 16 | 迁移污染真实仓 | 判据夹具落在 `d:\Seed\retro-skills` | 仓库被写脏 | 一律 `$f = $env:TEMP\doc-<guid>` + `--root $f`（TC §3 约定 2） |
| 17 | 「只限 prd」破功 | `migrate --dir docs/superpowers/specs` 把单文件转目录 | specs 变成目录 | `dir-index` 只对 prd/research 生效；specs/plans/handoffs 是 `file` 布局，只补戳（TC-D-05） |
| 18 | 门禁先上、存量未迁 | B2 早于 B1 | `npm run check` 全红 | 顺序锁死 B1 → B2（PRD:295） |
| 19 | 修订缺 `index.md` 的历史 PRD 目录 | `docs/prd/20261105182104-rule-refactor/` 根层只有 `README.md` | B1 出口 `tree` 必红 | B1 首步 `git mv README.md index.md`（A5） |
| 20 | `docgen-index.md` 挡住 B1 出口 | 根层还有 1 个散文件 | `tree` 报 `loose` | `SINGLETON_RE` 放行 `*-index.md`（DEMO:67），B7 再删 |
| 21 | Windows 只读夹具 | `icacls` 拒绝写 | 异常栈冒出 | stderr 只给 `无法写入` 提示、退出码取业务结论；夹具执行后必须还原（TC-C-04） |
| 22 | 符号链接环 | `walkFiles` 跟随链接 | 无限递归 / 扫到仓外 | `e.isSymbolicLink()` 一律跳过（DEMO:100 / :200） |
| 23 | 判据门空转 | 删两份 model 后 `check-skill-criteria` 0 条 | 低覆盖但绿灯 | 登记为已知空转（§8 风险 3），不造假数据 |
| 24 | 删 `docs/after` 打爆既有测试 | `src/observation-check/test/baseline.test.ts:12` 直接读 `docs/after/20261026164718-agent-card-composition-exploration.md` | `npm run check` 的 ② 测试段红 | B3 同批把该常量改指测试自带夹具（`src/observation-check/test/fixtures/`，内容复制自原文） |
| 25 | 删 `prd-to-specs` 打爆依赖断言 | `skilldependencies/test/validate.test.mjs:47-50`、`src/docgen/builders/agents/test/dev-workflow-registry.test.ts:51-57` 断言依赖集合**恰为** `['parliament','prd-to-specs']` | B4 出口（若跑 `node --test`）红 | B4 同批把期望改为 `['parliament','designing-testcase-first']`，并同步 `skilldependencies/dev-workflow.json:7` |
| 26 | 删脚本后生成器又写回去 | `scripts/common/tools/build-cli-inventory.mjs` 仍列 3 条 `scripts/docs-placement/**` 条目 | `npm run inventory:cli` 把《旧命令》写回 `data/cli-inventory.json` | B2 同批删这 3 条（V-14） |
| 27 | 迁移断掉活跃计划清单与扫描白名单 | `docs/superpowers/plans/current.json` 有 2 处 `prd`、`data/scope-sweep/keywords.json` 有 2 处 `scope` 指向单文件 PRD（`docs/prd/20261026205821-agent-card-contract.md`） | `npm run check` **不覆盖** `check-current-plans`（`check-all.mjs` 内 0 处引用）；由 `npm run check:plans` 抓，且「已完成」条目在 `check-current-plans.mjs:139` 被提前跳过 → 实际只有 `rule-eval-flat-layout`（进行中）1 条会红；`keywords.json` 属数据白名单，断链不判红但会让 I10/I11 两条扫描失去目标 | B1 同批把这两处的 4 个路径串改指（`.json` 不在 `rewriteRefs` 扫描面；A15）；V-15 用 `npm run check:plans` 判 |
| 28 | 删 after / retro 后 agent 卡仍写旧路径 | `src/docgen/builders/agents/policy/definitions/paths.ts:30/33` 的 `ledger` 写死 `docs/after/` 与 `docs/superpowers/retro/` | 产物卡面出现已删目录 → 语义错但门不红（无存在性校验） | B3 同批删这两个 ledger 项 + `npm run agents:baseline:update`（§11.3.5） |
| 29 | 回写把测试夹具改坏 | B3 新建的 `src/observation-check/test/fixtures/*.md` 内含旧 PRD 路径 | 下一次 `migrate --apply` 改写夹具正文 → 该测试转红 | `skipRefPaths` 增 `src/observation-check/test/fixtures/**`（§11.2.3） |

## 6 可观察验收判据

| 编号 | 判据 | 机判（命令 + 期望） |
|---|---|---|
| V-1 | `docs/prd` 无散文件、目录必有 `index.md` | `scs doc tree --dir docs/prd --require-index` → exit 0；`(Get-ChildItem docs/prd -File -Filter *.md).Count` → 0（B7 后） |
| V-2 | docs-placement 三处已删 | `Test-Path skills/docs-placement, scripts/docs-placement, data/docgen/models/skills/docs-placement.json` 三条 `False` |
| V-3 | 六个子命令齐全 | `scs doc --help` 含 `init` / `name` / `new` / `tree` / `rename` / `migrate` |
| V-4 | 新技能存在且可体检 | `Test-Path skills/designing-testcase-first/SKILL.md` → `True`；`scs check skills --root . --manifest skilldependencies/manifest.json` → `0 findings` |
| V-5 | prd-to-specs 已删 | `Test-Path skills/prd-to-specs` → `False` |
| V-6 | after / retro 已删 | `Test-Path docs/after, docs/superpowers/retro` 两条 `False` |
| V-7 | 仓库自检通过 | `npm run check` 末行 `check 全部通过` |
| V-8 | 命名检查通过 | `npm run doc:name` 输出含 `命名检查通过` |
| V-9 | docgen-index 已删 | `Test-Path docs/prd/docgen-index.md` → `False` |
| V-10 | writing-research 已建 | 三件 `Test-Path` 全 `True` |
| V-11 | writing-prd 支持 demo 归档 | `rg -n "demo-code.md" skills/writing-prd/SKILL.md` 命中；`Test-Path docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` → `True` |
| V-12（本节新增） | 归档区既有 md 内容零变更 | **判读时点 = B1 完成后、B3 之前**（B3 之后由 V-6 取代，不再判本条）。以 B0 前 `$base = git rev-parse HEAD` 为基（该 SHA 与 TC-E-13 用同一个，记入 `gate-record.md`；未跟踪新增先 `git add -N` 才能被 `git diff` 看见）：`git diff --name-status $base -- docs/after docs/superpowers docs/handoffs docs/research docs/reports docs/devworkflows` 只允许 (a) 全 `A` 状态的新增文件、(b) `docs/superpowers/plans/current.json` 一条 `M`（`git diff $base -- docs/superpowers/plans/current.json` 逐 hunk 只含 `prd` 两个字段）、(c) `docs/devworkflows/<本次任务>/gate-record.md` 新增；**不得**出现其它既存文件的 `M` / `D` / `R` |
| V-13（本节新增） | `migrate` 幂等 | `scs doc migrate --dir docs/prd --apply` 后重跑 dry-run → `data.tasks` 计数 0 |
| V-14（本节新增） | 旧命令零残留（含生成器） | `rg -n "scripts/docs-placement" --glob '!docs/**' --glob '!output/**'` → 0；`rg -n "docs-placement" scripts/common/tools/build-cli-inventory.mjs` → 0 |
| V-15（本节新增） | 活跃计划清单不断链 | `npm run check:plans` → exit 0（B1 后；该脚本含 deps / map / coverage 三段，判据只取退出码） |

V-12 / V-13 / V-14 / V-15 未被 TC 承接，由 plan 的验收命令覆盖（A12）。

## 7 依据锚

| # | 结论 | 锚（path:line + 原文子串） |
|---|---|---|
| 1 | 门禁对象是 `docs/prd` 的结构，不是软告警 | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md:88` 原文 `硬门禁：\`scs doc tree --dir docs/prd --require-index\` 接进 \`npm run check\`。` |
| 2 | 缺配置两条分支已定 | 同文件 `:120` 原文 `缺配置时：显式 \`--config\` 不存在 → exit 2；默认位置缺失 → 自动写默认配置再执行。` |
| 3 | 本仓配置 7 条 rules（含 `docs/research` 为 dir-index） | 同文件 `:110` 原文 `{ "dir": "docs/research", "stamp": "datetime14", "layout": "dir-index", "index": "index.md" },` |
| 4 | 三档触发与 N 值 | 同文件 `:126-128`；`:126` 原文 `① 同时动到 \`src/docgen\`、\`scripts\`、\`skills\`、\`data/docgen/models\` 里的多个位置` |
| 5 | 档位只升不降 | 同文件 `:130` 原文 `中途发现隐藏复杂度只能升级、不能降级；拿不准时按上一档（标准 → 全量）。` |
| 6 | 纠偏不建 `-v2` | 同文件 `:138` 原文 `纠偏：P0（方向/范围错）退回 brainstorming 重做；P1/P2 原地补丁并写「修订记录」；始终同一 spec 文件。` |
| 7 | B1 先于 B2 的硬顺序 | 同文件 `:295` 原文 `顺序固定为 B1 迁移 → B2 门禁；门禁上线前 \`doc tree\` 必须 exit 0` |
| 8 | 迁移误改引用是已识别风险 | 同文件 `:294` 原文 `先 dry-run 看清单；\`skipRefFiles\` 保护 \`*-transcript.md\` / \`userconversation.md\` / \`*.log\`；改后 git diff 复核` |
| 9 | `after` / `retro` 直接删除 | 同文件 `:17` 原文 `\| Q-2 \| \`docs/after\` 与 \`docs/superpowers/retro\` \| 直接删除 \|` |
| 10 | demo 只作参考、B0/B5 才落盘 | 同文件 `:246` 原文 `规则：参考件不是实现；B0 / B5 才落盘；本 PRD 附录 A 引用。` |
| 11 | `--json` 复用既有信封（多行、字符串 code、结果在 data） | 命令锚：`Get-Content d:\Seed\skill-common-script\src\commands\json-envelope.ts` 第 4 行 `return JSON.stringify({ ok: true, code: 'OK', data, warnings: [] }, null, 2);`；第 7 行 `{ ok: false, code: code === 2 ? 'USAGE' : 'CHECK_FAILED', data, errors: errors.map((message) => ({ message })) },` |
| 12 | `generic` 先于带戳目录豁免 | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md:168` 原文 `if (BAD_NAME_RE.test(name)) return { rel, kind: 'generic', expect: '禁中文 / 空格 / 下划线' };`（`:172` 才是 `if (hasStampedAncestor(rel)) return null;`） |
| 13 | `migrate` 三类任务 | `demo-code.md:339` 原文 `tasks.push({ from: \`${rule.dir}/${e.name}/\`, to: \`${rule.dir}/${prefix}-${e.name}/\`, kind: 'dir' });`；`:350` 原文 `kind: 'file-to-dir'`；`:359` 原文 `kind: 'file'` |
| 14 | 回写引用按 basename 跳过 | `demo-code.md:257` 原文 `if (skip.some((re) => re.test(basename(f)))) continue;` |
| 15 | 生成前置门的位置与出口 | `scripts/check-all.mjs:45` 原文 `// 生成前置门（Task 12 / TC-053）：\`output/\` 不进 git（Q-1 = ignored），fresh clone 必须先生成。`；`:58` 原文 `console.log('check 未通过')` |
| 16 | ① 语法检查紧随其后 | `scripts/check-all.mjs:70` 原文 `// ① 语法检查：node --check 逐个（只查语法，不执行）` |
| 17 | 全量 check 末行文案 | `scripts/check-all.mjs:876` 原文 `console.log(skipTests ? 'check 部分通过（测试段已跳过：本次未执行任何用例）' : 'check 全部通过')` |
| 18 | `doc:name` 现落在将删脚本上 | `package.json:22` 原文 `"doc:name": "node scripts/docs-placement/doc/doc-name.mjs --check docs",`（`:23-24` 为 `doc:rename` / `doc:migrate`） |
| 19 | `docs/prd` 根层 18 个 `.md`（17 PRD + `docgen-index.md`） | 取数：`(Get-ChildItem docs/prd -File -Filter *.md).Count` → `18`；`(Get-ChildItem docs/prd -File -Filter *.md \| Where-Object { $_.Name -ne 'docgen-index.md' }).Count` → `17` |
| 20 | `docs/after` 22 篇随目录删除 | 取数：`(Get-ChildItem docs/after -Recurse -File -Filter *.md).Count` → `22` |
| 21 | `docs/superpowers/retro` 仍有 1 个文件 | 取数：`(Get-ChildItem docs/superpowers/retro -Recurse -File).Count` → `1`；路径 `docs/superpowers/retro/2026-10-18-1653-prd-doc-as-component/retro-01-ledger-compression.md` |
| 22 | `skills/prd-to-specs` 有 7 个文件 | 取数：`(Get-ChildItem skills/prd-to-specs -Recurse -File).Count` → `7` |
| 23 | 迁移会顺带命中 144 个引用文件，其中 133 个在归档区（→ 被跳过）、11 个在 `docs/prd` | 取数（PowerShell 5.1 可直接跑）：`$ps = Get-ChildItem docs/prd -File -Filter *.md \| Where-Object { $_.Name -ne 'docgen-index.md' } \| ForEach-Object { 'docs/prd/' + $_.Name }; $fs = @(); foreach ($p in $ps) { $fs += (rg -l --fixed-strings $p docs skills scripts README.md 2>$null) }; ($fs \| Sort-Object -Unique).Count` → `144`；再加 `\| Where-Object { $_ -match 'docs.superpowers\|docs.handoffs\|docs.research\|docs.reports\|docs.devworkflows\|docs.after' }` → `133` |
| 24 | `rule-refactor` 目录缺 `index.md` | 取数：`Test-Path docs/prd/20261105182104-rule-refactor/index.md` → `False`；同目录 `README.md` 存在（1387 字节） |
| 25 | `docgen-index.md` 被单例正则豁免 | `demo-code.md:67` 原文 `const SINGLETON_RE = /^(README\|index\|overview)\.md$\|^[a-z0-9-]+-index\.md$/;`（`:66` 是 `KEBAB_RE`） |
| 26 | `check-skill-criteria` 的数据源就是两份 model | `scripts/common/checks/check-skill-criteria.mjs:2` 原文 `// 数据：data/docgen/models/skills/<skill>.json + <skill>.testcase.json` |
| 27 | 该门在 0 条时仍算通过 | `scripts/check-all.mjs:733` 原文 `/^skill-criteria \d+ 条 \/ 绿 \d+ \/ 红 \d+$/`（`0 条` 可匹配） |
| 28 | agent 命令字面引用将删脚本 | `src/docgen/builders/agents/policy/definitions/commands.ts:14` 原文 `verbs: ['npm run check', 'node scripts/check-all.mjs', 'node scripts/docs-placement/doc/doc-name.mjs --check', 'node scripts/common/checks/skill-dir.mjs'],` |
| 29 | 改 policy 命令会动 agent 基线 | `package.json:35` 原文 `"agents:baseline:check": "node src/docgen/models/agents/scripts/update-baseline.ts --check --all",` |
| 30 | `historyPrefixes` 仍含 after / retro | `.dev-workflow.json:10` 原文 `"historyPrefixes": ["docs/handoffs/", "docs/superpowers/plans/", "docs/superpowers/reviews/", "docs/superpowers/retro/", "docs/after/", "docs/research/"],` |
| 31 | 依赖清单与指南仍列两个将删技能 | `skilldependencies/manifest.json:3` 原文含 `"prd-to-specs"` 与 `"docs-placement"`；`README.md:37` 原文 `\| 已有定稿 PRD，要拆成可独立开发的 spec 与路线图 \| \`prd-to-specs\` \|` |
| 32 | `writing-prd` 已含 demo 归档三步 | `skills/writing-prd/SKILL.md:38` 原文 `若需求含**预先设计的 demo 代码 / 原型**：在 PRD 目录写 \`demo-code.md\`，并在 \`index.md\` 的「附录 A 预先设计的 demo 代码与模板（参考）」引用。` |
| 33 | 测试夹具直接读将被删的 `docs/after` 文件 | `src/observation-check/test/baseline.test.ts:12` 原文 `const EXPLORATION = join(ROOT, 'docs/after/20261026164718-agent-card-composition-exploration.md');` |
| 34 | 依赖集合断言写死 `prd-to-specs` | `skilldependencies/test/validate.test.mjs:50` 原文 `assert.deepEqual(got, ['parliament', 'prd-to-specs'])`；`src/docgen/builders/agents/test/dev-workflow-registry.test.ts:55` 原文 `const exp = ['parliament', 'prd-to-specs'];`（`:54` 是 `assert.equal(dep.skill, 'dev-workflow');`） |
| 35 | 活跃计划清单会校验引用文件存在 | `scripts/dev-workflow/checks/check-current-plans.mjs:159-161` 原文 `for (const f of ['prd', 'spec', 'testcase'])` / `清单过期：${f} 不存在或不是文件`；`:139` 原文 `if (p.status === '已完成') {`（已完成的条目不校验引用） |
| 36 | `current.json` 有两处 `prd` 指单文件 PRD，其中仅 1 处会红 | 取数：`(Get-Content docs/superpowers/plans/current.json -Raw \| ConvertFrom-Json).plans \| Where-Object { $_.prd -match '^docs/prd/[^/]+\.md$' } \| ForEach-Object { "$($_.id)\|$($_.status)" }` → `rule-eval-flat-layout\|进行中`、`agent-card-prose-elimination\|已完成` |
| 37 | CLI 清单生成器仍列旧脚本 | `scripts/common/tools/build-cli-inventory.mjs` 第 21–23 行原文 `['scripts/docs-placement/doc/doc-name.mjs', 'docs-placement', { help: true, json: true, returnsType: 'json', sideEffects: 'read' }],`（同段另两条为 `doc-rename.mjs` / `doc-migrate-stamps.mjs`） |
| 38 | `docs/research` 现状 9 个目录且全部已有 `index.md` | 取数：`(Get-ChildItem docs/research -Directory).Count` → `9`；`(Get-ChildItem docs/research -Directory \| Where-Object { Test-Path (Join-Path $_.FullName 'index.md') }).Count` → `9` |
| 39 | agent 卡把 `docs/after/` 与 `retro` 当账本路径写死 | `src/docgen/builders/agents/policy/definitions/paths.ts:30` 原文 `{ id: 'docs.after', text: 'docs/after/' },`；`:33` 原文 `{ id: 'docs.retro', text: 'docs/superpowers/retro/' },` |
| 40 | `scope-sweep` 的历史前缀常量含 after / retro | `scripts/dev-workflow/checks/scope-sweep.mjs:31-32` 原文 `'docs/superpowers/retro/',` / `'docs/after/',` |
| 41 | `check-all.mjs` 不跑活跃计划清单 | 取数：`rg -n "check-current-plans\|check:plans\|plans/current" scripts/check-all.mjs` → 0 命中；`package.json:27` 是独立 `check:plans` 脚本 |
| 42 | dev-workflow 的配置副本也含 after / retro | `scripts/dev-workflow/lib/config.mjs:28` 原文 `'docs/superpowers/retro/', 'docs/after/', 'docs/research/',` |
| 43 | scope-sweep 的数据白名单指向将被迁移的单文件 PRD | `data/scope-sweep/keywords.json:111` 与 `:122` 原文 `"docs/prd/20261026205821-agent-card-contract.md",` |
| 44 | `writing-prd` 边界表两行都要改指 | `skills/writing-prd/SKILL.md:57` 原文 `\| 文档放哪个目录、存量改名 \| docs-placement \|`；`:58` 原文 `\| 定稿 PRD 拆成 spec + testcase \| prd-to-specs \|` |

## 8 依赖与风险

| 项 | 内容 | 处置 |
|---|---|---|
| 依赖 1 | scs 仓可 `npm run build` 且能被 `npm i -g .` 安装（`npm run check` 走 PATH 上的 `scs`） | B0 出口先验四门；CI / 本机固定 `scs` 版本（PRD:296） |
| 依赖 2 | `commander@^15`（scs 既有依赖） | 不新增依赖；`doc` 组沿用 `.command().option().action()` 风格 |
| 依赖 3 | agent 基线 `data/docgen/models/agents/jsons/<seat>/_baseline.json` | 改 `commands.ts:14` 后必须 `npm run agents:baseline:update`，逐字复核产物 diff 只涉及命令串 |
| 依赖 4 | `data/golden/cli-contract/doc-{name,migrate-stamps}.json` 是旧脚本契约快照 | 与脚本同批删除；scs 侧由 `src/registry.ts` META 作单源 |
| 依赖 5 | `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json:94` 的答案键列了旧技能名（且「15 个」与现场 16 个 skill 目录已不符） | **冻结不改**（eval 基准可比性）；TC-E-02 的「全仓 0 命中」需收窄到非 `eval/**`，由 SDET 本轮修（A16） |
| 风险 1 | 迁移改写 133 个归档文件的引用 → 与 TC-E-13 冲突 | 本仓 `skipRefPaths` 跳过归档区；`docs/prd` 内 11 个文件允许改，逐文件 `git diff` 复核（§11.3.3） |
| 风险 2 | `docs/prd/20261105182104-rule-refactor/` 无 `index.md` → B1 出口必红 | B1 首步 `git mv README.md index.md`；该 README 无外部引用（`rg --fixed-strings "20261105182104-rule-refactor/README.md"` → 0 命中） |
| 风险 3 | `check-skill-criteria` 删数据后空转（0 条） | 接受空转并在 gate-record 记；判据语义迁进 `check-skill-criteria.test.mjs` 自带夹具，回归仍覆盖 |
| 风险 4 | Windows 权限夹具（TC-C-04）不稳定 | 用 `icacls /deny` + `/remove:d` 还原；判据只要求「不崩 + `无法写入` + 退出码 ∈ {0,1}」 |
| 风险 5 | `migrate --apply` 半途失败 | 每项自身幂等，重跑 `--apply` 补齐；不允许「先删后建」 |
| 风险 6 | 门禁上线后存量再次漂移 | 门接进 `npm run check`；`doc:name` 只用于纯文档分级（PRD:270） |
| 风险 7 | `docs/research` 形态二义（TC X-1） | 定为 `dir-index`（PRD:110），研究稿落 `<戳>-<主题>/index.md`（A1） |
| 风险 8 | 删目录/删技能连带打爆既有测试（4 处夹具） | §2 表格末行已列；B3 / B4 出口必须跑 `npm run check`（不是只跑 `scs check skills`），否则红点漏检 |

## 9 显式假设（未确认项集中登记）

| # | 假设 | 依据 / 若不成立 |
|---|---|---|
| A1 | `docs/research` 保持 `dir-index` + `index.md`；研究稿即该 `index.md` | PRD:110；现状 9 个研究目录**全部**已有 `index.md`（§7 第 38 行）。若改为单文件，G 组与 TC-A-37 需同批改 |
| A2 | **`skipRefPaths` 只写在本仓 `doc-placement.json`**（归档区六类），不进 scs `DEFAULT_CONFIG` | 守 scs R11（默认值不得指向具体仓布局）。若写进 scs 默认，`scs` 变成只服务本仓 |
| A3 | `[doc-tree]` 门只挂 `docs/prd`，插在生成前置门之后、`⑥ 段总旁路` 之前（旁路不能跳过它） | PRD:88 只写 prd；TC X-9 |
| A4 | `migrate` 跳过中文 / 空格 / 下划线目录的 `why` 固定为 `需人工起名：含中文 / 空格 / 下划线` | TC X-10 要求稳定文案；DEMO:334 |
| A5 | B1 先 `git mv docs/prd/20261105182104-rule-refactor/README.md → index.md` | 该目录根层无 `index.md`（§7 第 24 行）；目录下 `prd/index.md` 保留不动 |
| A6 | TC-D-01 的「根层 0 个 `.md`」在 **B7 之后**才成立；B1 出口只用 `tree exit 0`。TC §4.3 把 D-01 归 B1 需同步改归 B7 | B1 后根层仍有 `docgen-index.md`，被 `SINGLETON_RE` 豁免（§7 第 25 行）。该 TC 内部归属由 SDET 本轮修（它已自记 P2-7） |
| A7 | B8 = 核验 `writing-prd` 已有步骤 + 补 `references/section-guide.md` 判据 | `skills/writing-prd/SKILL.md:38` 已含该步（§7 第 32 行）；TC X-6 |
| A8 | 两份 model（`.json` / `.testcase.json`）与技能同批删除 | TC K-9 / E-03；`check-skill-criteria.test.mjs` 夹具改为自带 fixtures（§11.3.4） |
| A9 | `package.json` 三个 `doc:*` script 同批改指 `scs`（`doc:name` / `doc:rename` / `doc:migrate`） | `package.json:22-24`；只改 `doc:name` 会留两条死命令（TC §8 第 2 条） |
| A10 | `docs/after` 的 22 篇随目录删除，只留 git 历史 | PRD:17「直接删除」+ TC X-2 |
| A11 | 不改 scs 既有 `jsonEnvelope` 与 `check` / `ledger` / `list` | 用户已裁 U-1 选 ①（TC K-3） |
| A12 | 新增配置键与新增校验（`skipRefPaths`、rule 合法性、`--config` 越界、`migrate` 的 `目标已存在`）归「未被 TC 承接的可判面」 | 由 plan 的验收命令覆盖；若要求进 TC，另开一轮 SDET 补例 |
| A13 | `docs/prd/docgen-index.md` 走删除、不走迁移 | `SINGLETON_RE` 已豁免；PRD:25 Q-10 |
| A14 | B0 落盘 `doc-placement.json` = DEMO 第 5 节 + `skipRefPaths` 一个键 | DEMO 是参考件，不回改；差异在本节登记 |
| A15 | B1 同批手改 `.json` 数据面的 4 个路径串：`docs/superpowers/plans/current.json` 两处 `prd`（`rule-eval-flat-layout` 进行中、`agent-card-prose-elimination` 已完成）+ `data/scope-sweep/keywords.json:111/122` 的 `scope` 项 | 两处 `prd` 都是过期路径；只有进行中那条会让 `npm run check:plans` 红（`check-current-plans.mjs:139`）。`npm run check` 不含该脚本（§7 第 41 行），故 V-15 单独判。`keywords.json` 断链不判红，但白名单会指向不存在的文件 |
| A16 | eval 答案键冻结；TC-E-02 已收窄为排除 `data/docgen/models/rules/**/eval/**` | 该答案键已是过期快照（声称 15 个 skill 目录，现场 16 个：`(Get-ChildItem skills -Directory).Count`）；改它会破坏 eval 可比性。**已由 SDET 本轮改 TC-E-02（testcase:220）** |
| A17 | TC-E-09 / E-10 的目标路径已改为 B1 后的 `docs/prd/20261112134234-rule-skill-generation-pause/index.md` | **已由 SDET 本轮改（testcase:227-228）**，并在前置注明「B1 前为同名单文件」 |
| A18 | TC-E-13 需允许 `docs/superpowers/plans/current.json` 的一条 `M`（仅 `prd` 字段） | E-13 现写「只显示本次新增文件（`A` 状态）」，与 A15 正面冲突；**由 SDET 本轮改（具名：TC-E-13 判据行 + 前置）**，否则 Q-11 唯一用例恒红 |
| A19 | `skipRefPaths` 增 `src/observation-check/test/fixtures/**` | B3 新建的夹具 md 内含旧 PRD 路径；不加会被后续 `migrate --apply` 改写，导致该测试转红（§5 #29） |

## 10 需求承接表（Q → TC）

| Q | 需求（PRD 一句话） | 承接 TC | 本 spec 落地节 |
|---|---|---|---|
| Q-1 | `docs/prd` 统一目录 + `index.md` | TC-A-06 / A-11 / A-15 / A-16 / A-17 / A-18 / A-24 / A-25 / A-26 / A-29 / A-31 / A-32 / D-01 / D-02 / D-03 / D-04 / D-05 / I-05 | §11.3.1、§11.3.2、§4.1 |
| Q-2 | 删 `docs/after` 与 `retro` | TC-E-04 / E-05 / E-15 | §11.3.5 |
| Q-3 | docs-placement → `scs doc` | TC-A-01…A-37（A 组全覆盖，逐行以 TC §4.1 为准）/ C-01 / C-05 / E-01 / E-02 / E-03 | §11.1、§11.2、§11.3.4 |
| Q-4 | 配置驱动 + 缺配置自动生成 | TC-A-02 / A-03 / A-04 / A-05 / A-28 / A-37 / C-01 / C-02 / C-03 / C-04 / C-05 | §11.2.3、§4.2 |
| Q-5 | specs/plans 跟 superpowers；删 `prd-to-specs` | TC-D-05 / E-06 / E-07 / F-01 | §11.3.6、§5 #17 |
| Q-6 | 新增 `designing-testcase-first` 三档 | TC-F-01 / F-02 / F-03 | §11.3.6 |
| Q-7 | spec 纠偏（P0 重做 / P1-P2 补丁） | TC-F-12 / F-13 / F-14 | §4.4 |
| Q-8 | 新增 `writing-research`；不建 `writing-handoffs` | TC-E-14 / G-01 / G-10 | §11.3.7 |
| Q-9 | 删旧 command | TC-E-12 | §11.3.8 |
| Q-10 | 删 `docgen-index.md`（先迁 D19 + P3/P4） | TC-E-08 / E-09 / E-10 / E-11 / E-16 | §11.3.9 |
| Q-11 | 已完成 handoff 不设完成态 | TC-E-13 | §11.3.11 |
| Q-12 | `writing-research` 模板与判据 | TC-G-01…G-10 / A-37 | §11.3.7 |
| Q-13 | scs 代码接受标准（四门） | TC-C-05 / J-01 / J-02 / J-03 / J-04 | §3 的 B0 行 + §11.5 |
| Q-14 | 三档阈值校准、只升不降 | TC-F-04 / F-05 / F-06 / F-07 / F-08 / F-15 | §4.4 |
| Q-15 | demo 代码归档 | TC-H-01 / H-02 / H-03 / H-05 / H-07 | §11.3.10 |
| Q-16 | 设计期不落实现 | TC-H-04 / H-06 | §2、§11.3.10 |
| Q-17 | `designing-testcase-first` 接口与判据 | TC-F-01 / F-03 / F-09 / F-10 / F-11 | §11.3.6 |
| Q-18 | 验证分级 | TC-I-01 / I-02 / I-03 / I-04 / I-05 / I-06 | §11.9 |

**未被 TC 承接的可判面（去向）**：V-12 / V-13 / V-14 / V-15、`skipRefPaths`、rule 合法性校验、`--config` 越界校验、`migrate` 的 `目标已存在` → 由 plan 的验收命令覆盖（A12）。**不做 / 延后**：eval 答案键更新（A16）；`check-skill-criteria` 换数据源（§8 风险 3）。

## 11 技术方案设计

### 11.1 架构与模块划分

| 模块 | 位置 | 职责 | 变更 |
|---|---|---|---|
| 命令实现 | scs 仓 `src/commands/doc.ts` | 纯函数 `judgeFile` / `checkTree` / `newDoc` / `renameDoc` / `migrateDocs` / `initConfig` / `ensureConfig` + CLI 注册 | 新建（DEMO §1 为基线 + §11.3 的差异） |
| 命令注册 | scs 仓 `src/commands/program.ts` | 在 `registerCheckCommands` 之后注册 `registerDocCommands` | 改 4 行（DEMO §3） |
| 命令 META | scs 仓 `src/registry.ts` | 六条 `doc *` META（`returns` / `exitCodes` / `examples` / `sideEffects`） | 新增（DEMO §4） |
| 输出信封 | scs 仓 `src/commands/json-envelope.ts` | `--json` 唯一出口 | **不改**（A11） |
| 本仓配置 | `doc-placement.json` | 7 条 rules + `skipRefPaths` | 新建 |
| 门禁 | `scripts/check-all.mjs` | 新增 `[doc-tree]` 段 | 改 |
| CLI 清单 | `scripts/common/tools/build-cli-inventory.mjs`（生成器）+ `data/cli-inventory.json`（数据）+ `scripts/common/lib/cli-specs.mjs` | 删三条 `docs-placement` 条目 | 改 |
| agent 命令字面 | `src/docgen/builders/agents/policy/definitions/commands.ts:14` | `node scripts/docs-placement/doc/doc-name.mjs --check` → `scs doc name --check docs` | 改 |
| 新技能 | `skills/designing-testcase-first/`（5 件）、`skills/writing-research/`（3 件） | 见 §11.3.6 / §11.3.7 | 新建 |

### 11.2 接口契约

#### 11.2.1 六个子命令

| 命令 | 入参 | 退出码 | 成功前台文案（判据只认这些词） | `--json` 的 `data` | 副作用 |
|---|---|---|---|---|---|
| `init` | `--root` `--force` `--json` | 0 / 1（已存在）/ 2 | `已生成 <rel>` | `{ path }` | 写 `<root>/doc-placement.json` |
| `name` | `[dirs...]` `--check` `--suggest` `--dir` `--name` `--birthtime` `--root` `--config` `--json` | 0 / 1 / 2 | `命名检查通过（<dirs>）`；失败 `[命名] <rel>  期望：<expect>  建议：<suggest>`（stderr） | `{ violations, findings[] }`；suggest 时 `{ name }` | 无（只读）；S0 时例外写配置 |
| `new` | `--dir`（必填）`--topic`（必填）`--template` `--root` `--config` `--json` | 0 / 1（目标已存在）/ 2 | `<rel>` | `{ path }` | 建目录 + 文件 |
| `tree` | `--dir`（必填）`--require-index` `--root` `--config` `--json` | 0 / 1 / 2 | `结构检查通过（<dir>）`；失败 `[结构] <rel>  期望：<expect>`（stderr） | `{ violations, findings[] }` | 无（只读） |
| `rename` | `<old> <new>` `--apply` `--root` `--config` `--json` | 0（含 dry-run）/ 1（同名冲突）/ 2 | `[DRY-RUN] <old> → <new>：命中 N 处 / 跳过 M 处`；`已改名 <old> → <new>（改写 N 处）` | `{ hits[] }` | `--apply` 时改名 + 回写引用 |
| `migrate` | `--dir`（可重复，至少 1 个）`--apply` `--root` `--config` `--json` | 0（含 dry-run）/ 1（目标已存在）/ 2 | `[DRY-RUN] 迁移 N 项 / 跳过 M 项`；`已迁移 N 项 / 跳过 M 项` | `{ tasks[], skipped[] }` | `--apply` 时改名 + 回写引用 |

**退出码语义**（TC K-2）：`0` 通过 / 成功（dry-run 也算）；`1` 有不合格项或冲突或目标已存在；`2` 用法 / 输入 / 配置错。三档互斥，`tree --dir <不存在>` 固定 `1`（`kind=missing`，K-4）。

#### 11.2.2 `--json` 包络

- 直接调 `jsonEnvelope(code, data, errors)`：**多行**（`null, 2`），成功 `{ ok: true, code: 'OK', data, warnings: [] }`，失败 `{ ok: false, code: 'USAGE' | 'CHECK_FAILED', data, errors: [{ message }] }`。
- 业务结果**一律在 `data` 下**：`findings[]` / `tasks[]` / `skipped[]` / `path` / `name` / `violations` / `hits[]` / `note`。
- 失败（code 2）时 `data` 形如 `{ out: [], err: [...] }`（无业务结果），`errors` 与 `err` 同源。
- **`--json` 模式不往 stderr 打任何自由文本**（含 S0 的「已生成默认」提示，改放 `data.note`），保证 `2>&1 | ConvertFrom-Json` 可用；文本模式的提示一律走 stderr。
- **禁止**再套一层 `ConvertTo-Json`；中文字面断言对原始 `$raw` 匹配（TC §3 约定 3）。
- 文本模式不打印任何 JSON。

#### 11.2.3 配置模型 `doc-placement.json`

```json
{
  "rules": [
    { "dir": "docs/prd", "stamp": "datetime14", "layout": "dir-index", "index": "index.md" },
    { "dir": "docs/research", "stamp": "datetime14", "layout": "dir-index", "index": "index.md" },
    { "dir": "docs/handoffs", "stamp": "date", "layout": "file" },
    { "dir": "docs/superpowers/specs", "stamp": "date", "layout": "file" },
    { "dir": "docs/superpowers/plans", "stamp": "date", "layout": "file" },
    { "dir": "docs/devworkflows", "stamp": "datetime14", "layout": "dir-fixed", "file": "gate-record.md" },
    { "dir": "docs/reports", "stamp": "free", "layout": "free" }
  ],
  "skipRefPaths": [
    "docs/after/**",
    "docs/handoffs/**",
    "docs/research/**",
    "docs/reports/**",
    "docs/devworkflows/**",
    "docs/superpowers/**",
    "src/observation-check/test/fixtures/**"
  ]
}
```

| 键 | 必填 | 取值 | 语义 |
|---|---|---|---|
| `rules[].dir` | 是 | 相对 `<root>` 的 POSIX 路径 | 规则作用域；最长前缀胜出（`findRule`） |
| `rules[].stamp` | 是 | `datetime14` / `date` / `free` | 时间戳种类 |
| `rules[].layout` | 是 | `dir-index` / `dir-fixed` / `file` / `free` | 布局种类 |
| `rules[].index` / `.file` | 按布局 | 文件名 | `dir-index` 的必需文件 / `dir-fixed` 的固定文件 |
| `skipDirs` | 否 | 目录名列表 | 遍历时整棵跳过（默认 `node_modules` / `.git` / `.session` / `tmp` / `dist` / `output`） |
| `skipRefFiles` | 否 | 文件名 glob 列表 | **改写**时跳过（默认 `*-transcript.md` / `userconversation.md` / `*.log`） |
| `skipRefPaths` | 否 | 相对路径 glob 列表（`**` 递归） | **改写**时跳过整棵子树；本仓才写，scs 默认空（A2） |

校验（fail-closed，S3）：`rules` 必须是数组；每条 `dir` 非空且不含 `..`；`stamp` / `layout` 必须是上表枚举值；`--config` 解析后必须落在 `--root` 内。非法一律 exit 2，不加载部分规则。

> `skipRefFiles` / `skipRefPaths` **只作用于改写**。`rename` 的同名 basename 检测必须扫全仓（含归档区），否则「仓内有同名文件」会漏判（TC-A-23 的夹具就在 `docs/after/`）。

#### 11.2.4 门禁 `[doc-tree]`

- 位置：`scripts/check-all.mjs` 生成前置门之后（`:61` 后）、`⑥ 段总旁路` 之前（§7 第 15/16 行）。
- 行为：`spawnSync('scs doc tree --dir docs/prd --require-index --json', { cwd: root })`；exit 0 继续，非 0 打失败块并 `process.exit(1)`。
- 失败文案（必须含可复制修复命令）：

```text
[doc-tree] docs/prd 结构不合格（N 项）：
  - docs/prd/loose.md  期望：docs/prd/<时间戳-主题>/index.md
修复：scs doc migrate --dir docs/prd        # 先看 dry-run 清单，确认后再 --apply
      scs doc new --dir docs/prd --topic <kebab-case-英文短名>
check 未通过
```

- 只挂 `docs/prd`（A3）；`docs/research` / `docs/devworkflows` 由 `doc:name` 覆盖，不进硬门。

#### 11.2.5 文案字面表（判据依赖的稳定串）

| 类别 | 字面 | 出现位置 |
|---|---|---|
| 成功 | `命名检查通过（` / `结构检查通过（` / `已生成 ` / `已改名 ` / `已迁移 ` / `[DRY-RUN] ` | stdout |
| 提示（非错误） | `[doc] 未找到配置，已生成默认：` / `[doc] 未找到配置且无法写入，使用内置默认：` — 文本模式走 stderr；`--json` 模式改放 `data.note` | 见 §4.2 |
| 失败（stderr） | `[命名] ` / `[结构] ` / `配置已存在：` / `配置不存在：` / `配置缺 rules 数组：` / `配置规则不合法：` / `目录不在配置里：` / `目标已存在：` / `旧路径不存在：` / `新路径已存在：` / `同名文件` / `主题名必须是 kebab-case 英文短名：` / `无法写入` | stderr |
| `skipped.why`（四种 + 一种） | `不在配置里` / `目录不存在` / `需人工起名：含中文 / 空格 / 下划线` / `单份确定版 / 索引，不进迁移` / `目标已存在` | `data.skipped[].why` |
| `findings[].expect` | `目录存在` / `目录内必须有 <need>` / `<rule.dir>/<时间戳-主题>/<index>` / `YYYYMMDDHHmmss-<主题>.md` / `YYYY-MM-DD-<主题>.md` / `禁中文 / 空格 / 下划线` / `该目录的 layout 必须是 dir-index` | `data.findings[].expect` |

### 11.3 数据模型与迁移

#### 11.3.1 迁移清单（17 条 `file-to-dir`）

| 原文件（`docs/prd/`） | 目标 |
|---|---|
| `20261018214426-docgen-rule-whole-file.md` | `20261018214426-docgen-rule-whole-file/index.md` |
| `20261019093443-docgen-agent-generation.md` | `20261019093443-docgen-agent-generation/index.md` |
| `20261026205821-agent-card-contract.md` | `20261026205821-agent-card-contract/index.md` |
| `20261111145723-agent-model-pipeline.md` | `20261111145723-agent-model-pipeline/index.md` |
| `20261112134234-rule-skill-generation-pause.md` | `20261112134234-rule-skill-generation-pause/index.md` |
| `20261113124838-ledger-script-fill.md` | `20261113124838-ledger-script-fill/index.md` |
| `20261113160000-rule-agent-render-alignment.md` | `20261113160000-rule-agent-render-alignment/index.md` |
| `20261113195604-rule-agent-shared-infra.md` | `20261113195604-rule-agent-shared-infra/index.md` |
| `20261123123324-rule-eval-flat-layout-rule-hash.md` | `20261123123324-rule-eval-flat-layout-rule-hash/index.md` |
| `20261123202000-rule-eval-elements-only-and-clean-guard.md` | `20261123202000-rule-eval-elements-only-and-clean-guard/index.md` |
| `20261124141524-rule-eval-process-autonomy.md` | `20261124141524-rule-eval-process-autonomy/index.md` |
| `20261125130630-rule-eval-consistency-and-naming.md` | `20261125130630-rule-eval-consistency-and-naming/index.md` |
| `20261125130630-rule-eval-performance-and-cost.md` | `20261125130630-rule-eval-performance-and-cost/index.md` |
| `20261202185404-operator-input-type-contract.md` | `20261202185404-operator-input-type-contract/index.md` |
| `20261203162000-agent-trigger-capability-model.md` | `20261203162000-agent-trigger-capability-model/index.md` |
| `20261203221650-agent-card-prose-elimination.md` | `20261203221650-agent-card-prose-elimination/index.md` |
| `20261204153013-retro-skills-redundancy-slimming.md` | `20261204153013-retro-skills-redundancy-slimming/index.md` |

不进迁移：`docgen-index.md`（`SINGLETON_RE` 豁免，B7 删除，A13）。

#### 11.3.2 B1 执行步骤

1. `git mv docs/prd/20261105182104-rule-refactor/README.md docs/prd/20261105182104-rule-refactor/index.md`（A5）。
2. `scs doc migrate --dir docs/prd`（dry-run）→ 输出落到 `tmp/migrate-plan.txt`（`.gitignore` 覆盖，不受控）。
3. 人工复核清单：`tasks` = 17 条（全部 `kind=file-to-dir`）；`skipped` = 1 条（`docgen-index.md`，`why` = `单份确定版 / 索引，不进迁移`）。
4. `scs doc migrate --dir docs/prd --apply`。
5. 手改 `.json` 数据面的 4 个路径串（A15：`current.json` 两处 `prd`、`data/scope-sweep/keywords.json:111/122` 的 `scope`；只有进行中那条 `prd` 会让 `check:plans` 红，但四处都改）。
6. `scs doc tree --dir docs/prd --require-index` → exit 0；`npm run check:plans` → exit 0（V-15）；`git diff --name-status $base -- docs` 只允许 §6 V-12 列出的三类变化（V-12）；逐文件看引用替换只改路径串。

#### 11.3.3 引用回写范围（`rewriteRefs`）

- 遍历 `<root>/**/*.md`，跳过 `skipDirs`、`skipRefFiles`（按 basename）、`skipRefPaths`（按相对路径）。
- 替换规则：`file-to-dir` / `dir` 用**整段路径串**替换（`docs/prd/x.md` → `docs/prd/x/index.md`）；`file` 用 basename 替换。
- 本仓实跑预期：144 个引用文件里 133 个在归档区被跳过，11 个在 `docs/prd` 内被改写（§7 第 23 行）。这 11 个含本 PRD 与 pause PRD：**只允许路径串变化，正文结论不得变**，逐文件 `git diff` 复核并写进 gate-record。
- 归档区不改写 → 历史 spec / plan / handoff 保持字节不变（满足 TC-E-13）；`.json`（`current.json`）不在扫描面，由 B1 第 5 步手改（A15）。

#### 11.3.4 B2：删 docs-placement 的全部残面

| 删除 | 同步修改 |
|---|---|
| `skills/docs-placement/`、`scripts/docs-placement/`（6 个文件）、`data/docgen/models/skills/docs-placement{,.testcase}.json`、`skilldependencies/docs-placement.json`、`data/golden/cli-contract/doc-{name,migrate-stamps}.json` | `package.json:22-24`；`scripts/check-all.mjs:600/606/615`（注释与提示文案）；`data/cli-inventory.json:107-135`；**`scripts/common/tools/build-cli-inventory.mjs` 三条条目**；`scripts/common/lib/cli-specs.mjs:168-210`；`src/docgen/builders/agents/policy/definitions/commands.ts:14`；`scripts/common/lib/stamp-dir-name.mjs:1-2`（注释）；`scripts/dev-workflow/checks/scope-sweep.mjs:24/82`（注释）；`scripts/common/tools/m6-landing-target.mjs:15`（`'docs-placement /'` 前缀分支）+ `m6-landing-target.test.mjs:8` + `m6-scope.test.mjs:8`；`skilldependencies/manifest.json:3`；`README.md:40/118`；`docs/guide/skills/README.md`（docs-placement 段） |

- 新增 `[doc-tree]` 门（§11.2.4）。**顺序**：先改生成器 `build-cli-inventory.mjs`（删 3 条），再跑 `npm run inventory:cli` 重生成 `data/cli-inventory.json`（否则下次生成会把旧命令写回）；改 `commands.ts` / `paths.ts` 后跑 `npm run agents:baseline:update`（依赖 3）。
- **`check-skill-criteria` 的夹具处理**（A8）：两份 model 删除后，测试不再引用它们。做法：把原两份 JSON 复制到 `scripts/common/checks/fixtures/skill-criteria/` 并改名（`sample-skill.json` / `sample-skill.testcase.json`，`skill` 字段与 criterion id 前缀同步改），`SRC` 常量改指该目录。**该测试按文件名硬编码读写，必须做全量替换**：以 `rg -n "docs-placement" scripts/common/checks/check-skill-criteria.test.mjs` 清点（现场 20 处以上，含 `:28-29` 的 `for (const f of [...])`、`:33-36` 的 `json(join(dir, ...))`、`:48-50` 的 `existsSync`、`:112-113`、`:226` 的 stderr 正则、`:247`、`:257`、`:294-295`、`:308` 等）逐处改为夹具名，做到 0 残留。既有 `SKILL_CRITERIA_DIR` 环境变量已支持注入，不改判据引擎。生产门在 0 个 model 时打印 `skill-criteria 0 条 / 绿 0 / 红 0`（§7 第 27 行）。
- 出口：`npm run check`（不是只跑 `scs check skills`）。

#### 11.3.5 B3：删 after / retro（含测试夹具）

| 动作 | 对象 |
|---|---|
| 删除 | `docs/after/`（22 篇）、`docs/superpowers/retro/`（1 个文件） |
| 改配置 | `.dev-workflow.json:10` 的 `historyPrefixes` 与 `scripts/dev-workflow/lib/config.mjs:28` 的 `DEFAULTS.historyPrefixes` 副本，都去 `docs/superpowers/retro/` 与 `docs/after/`；`scripts/dev-workflow/checks/scope-sweep.mjs:31-32` 的 `HISTORY_PREFIXES` 去同样两项 |
| 改文档 | `README.md` 的 after 段（`:118`） |
| 改 agent 策略 | `src/docgen/builders/agents/policy/definitions/paths.ts:30/33` 的 `ledger` 删 `docs.after` 与 `docs.retro` 两项；随后 `npm run agents:baseline:update`（依赖 3） |
| 改测试夹具 | `src/observation-check/test/baseline.test.ts:12` 的 `EXPLORATION` 改指 `src/observation-check/test/fixtures/` 下复制件（内容与原文一致，只换路径）；该目录已列进 `skipRefPaths`（A19） |
| 出口 | `npm run check`（含 ② 测试段） |

#### 11.3.6 B4：`designing-testcase-first`

- 五件：`SKILL.md` + `references/tiers.md` + `references/spec-patch.md` + `assets/spec-template.md` + `assets/revision-log.md`。
- `SKILL.md` 接口：`name` = `designing-testcase-first`；`description` 逐字取 PRD:143（只写触发与边界，不总结流程）；正文只留指针（档位 → `references/tiers.md`；纠偏 → `references/spec-patch.md`；模板 → `assets/`）。
- `references/tiers.md`：五行触发逐条对 PRD:126，并写「默认档 = 标准」「只升不降」「拿不准按上一档」。
- 删 `skills/prd-to-specs/`（7 个文件）+ `skilldependencies/prd-to-specs.json`；改 `skilldependencies/manifest.json:3`、`skilldependencies/dev-workflow.json:7`、`README.md:37`、`skills/writing-prd/SKILL.md:3/57/58`、`skills/spec-testcase-gate/SKILL.md:3`、`skills/dev-workflow/SKILL.md:3`、`docs/guide/skills/README.md`（prd-to-specs 段）。
- **两处依赖断言同批改口径**：`skilldependencies/test/validate.test.mjs:50` 与 `src/docgen/builders/agents/test/dev-workflow-registry.test.ts:55` 的期望集合 `['parliament','prd-to-specs']` → `['parliament','designing-testcase-first']`（§5 #25）。
- 统一替换句（TC X-7）：边界表里 `prd-to-specs` → `designing-testcase-first`；`docs-placement` → `scs doc`。
- 出口：`scs check skills` **与** `npm run check`（覆盖测试断言）。

#### 11.3.7 B5：`writing-research`

- 三件：`SKILL.md` + `assets/research-template.md` + `references/section-guide.md`；`SKILL.md` 只留两条指针，不内联模板骨架。
- 模板 = 头部八栏 + §1 结论 + §2 问题与背景 + §3 证据与对比 + §4 方案与取舍 + §5 未决与假设 + 附录 A 证据账（PRD:175-181）。
- 依赖登记：`skilldependencies/writing-research.json` + `manifest.json`。
- 不建 `writing-handoffs`（TC-E-14）；出口 `scs check skills` 0 findings。

#### 11.3.8 B6：删旧 command

- 删 `C:\Users\<用户>\.trae-cn\commands\write-spec-testcase-plan.md`；新技能 description 能被「先写 testcase 再写 spec」独立触发（TC-E-12）。

#### 11.3.9 B7：D19 + P3/P4 迁移与 docgen-index 删除

- `D19` 原文（`docs/prd/docgen-index.md:45`）+ P3/P4 状态行（`:12` / `:13`）迁入 pause PRD 的 `index.md`（B1 后路径，A17）。
- pause PRD 第 5 行的「单一源：`docs/prd/docgen-index.md`」改写为本文件自持。
- 删 `docs/prd/docgen-index.md`；出口 `npm run check`（TC-E-16）。

#### 11.3.10 B8：`writing-prd` 与 demo 归档

- 核验 `skills/writing-prd/SKILL.md:38` 已有步骤；补 `references/section-guide.md` 的 demo 归档判据（A7）。
- 设计期边界：B0 / B5 前不得创建实现文件；本 spec 与 TC 不落任何实现（TC-H-04 / H-06）。

#### 11.3.11 Q-11：handoff 口径

- 已完成 handoff 不设完成态、不改旧文件；新 handoff 用 superpowers `writing-session-handoff`，落 `docs/handoffs/YYYY-MM-DD-<下一任务slug>.md`，以「继任自」携带来源。
- 不新建 `writing-handoffs`（TC-E-14）。

#### 11.3.12 批次 ↔ TC 的对应

批次出口与 TC 的映射直接采用 TC §4.3，本 spec 不另列（避免两处维护）。补充三条：B1 出口额外要求 V-12（归档区既有 md 零变更）与 V-15（`current.json` 不断链）；TC-D-01 转绿时点为 B7 后（A6）；TC-E-09 / E-10 的目标路径在 B1 后改为目录形态（A17）。

### 11.4 并发与幂等

- 全部命令**单进程、无并发写**；不读写网络；不加锁（仓内单用户）。
- `init`：`--force` 覆盖、无 `--force` 遇存在即 exit 1；两次结果一致。
- `new`：同主题同秒 → 目标已存在 exit 1；不产生半成品（先 `mkdirSync` 再写，失败留空目录，可重跑）。
- `migrate`：dry-run 不写盘；`--apply` 后重跑 dry-run 得 0 项（V-13）；半途失败重跑补齐（§4.3）。
- `rename`：dry-run 只统计命中；`--apply` 先回写再 `renameSync`（顺序不可倒：先改名会让引用扫描漏文件）。
- `tree` / `name`：纯读，唯一例外是 S0 自动写默认配置。

### 11.5 技术选型与依赖

| 项 | 选择 | 理由 |
|---|---|---|
| CLI 框架 | `commander@^15`（既有） | 与 `check` / `ledger` / `eval` 同构，`--help` 自动列子命令 |
| 测试框架 | `vitest`（scs 仓既有） | `doc.test.ts` 5 条（DEMO §2），不用 `node --test` |
| 输出 | 复用 `jsonEnvelope` | 用户已裁 U-1 ①；不改共享件（A11） |
| 文件遍历 | Node `fs.readdirSync(withFileTypes)` + 自写 `walkFiles` | 不引 `glob` / `fast-glob`；只跳 symlink |
| 配置格式 | JSON（无注释、2 空格） | 与 `cli-inventory.json` / `skilldependencies` 一致 |
| 新增依赖 | **0** | 守住「零外部依赖」的检查脚本风格 |

### 11.6 观测与回滚

- 观测：每批在 `docs/devworkflows/<任务目录>/gate-record.md` 记「命令 + 退出码 + 计数」（B0 四门、B1 迁移 17 项 / 跳过 1 项 / `current.json` 两处、B2 门禁首跑、B4/B5 `scs check skills` 0 findings）。
- `npm run check` 里 `[doc-tree]` 每次打印一行结论；失败打印 finding 明细 + 两条修复命令。
- 回滚：按批 `git revert <commit>`；B1 例外——`git checkout -- docs/prd` 不能回收新建目录，需 `git checkout -- docs/prd; git clean -fd docs/prd`（PRD:257 只写了前者，此处补全）。
- B2 起若 `scs` 未安装，`npm run check` 的 `[doc-tree]` 与 `scs check skills` 会同时红 → 先 `npm run build` + `npm i -g .`。

### 11.7 安全与权限

- 写操作只在 `<root>` 子树内；`--dir` / `--config` / `--template` 解析后必须在 `<root>` 内，含 `..` 或绝对路径越界 → exit 2。
- 不跟随符号链接（防扫到仓外 / 递归环）；不写 `.git`；不读凭据类文件。
- `skipRefFiles` + `skipRefPaths` 双保险作用于**改写**：对话件（`userconversation.md` / `*-transcript.md`）与归档区不被改写；同名检测仍扫全仓（§11.2.3 注）。
- 设计期不落实现（PRD Q-16）：B0 / B5 前 scs 仓与 `skills/` 不得出现本次实现文件。

### 11.8 性能预算

- 单条 `doc` 子命令：遍历 `docs/` 全量 md（数量以 `(Get-ChildItem docs -Recurse -File -Filter *.md).Count` 为准）一遍，时间复杂度 O(文件数)；目标 p95 < 2 s。
- `npm run check` 增量：`[doc-tree]` 只扫 `docs/prd`，增量 < 1 s。
- `migrate --apply`：17 次改名 + 至多 11 次回写，单次提交内完成。

### 11.9 验证分级（Q-18）

| 改动类型 | 必跑 | 不跑 | 判据 |
|---|---|---|---|
| 纯文档（PRD / research / handoff 文本） | `npm run doc:name` | 全量 `npm run check` | 输出含 `命名检查通过`（TC-I-01） |
| 纯文档但动了 `docs/prd` 目录结构 | `npm run doc:name` + `scs doc tree --dir docs/prd --require-index` | — | 两条都 exit 0（TC-I-05） |
| 技能正文 / 脚本 / 代码 | `npm run check:quick`（或 `scs check skills`） | 全量 `npm run check` | exit 0，无 findings（TC-I-02） |
| 提交 / 交付前 | `npm run check` | — | 末行 `check 全部通过`（TC-I-03） |
| 批次出口含删除面 / 测试夹具改动（B2 / B3 / B4 / B7） | `npm run check` | — | §5 #24–#25 的连带红点只能被全量 check 抓出 |

分级口径出处：PRD:270 `\| 纯文档（PRD / research / handoff 文本） \| \`npm run doc:name\` \| 全量 \`npm run check\` \|`。

## 12 测试（只写测什么 / 为什么）

测什么：六个子命令的正例 / 负例 / 边界（含 finding 七种 `kind`、task 三种 `kind`、skipped 五种 `why`）；`--json` 包络与退出码三档；`docs/prd` 迁移的 dry-run / apply / 幂等 / 引用回写跳过面（对话件 + 归档区）；删除面（技能 / 脚本 / 两份 model / after / retro / docgen-index）与**其连带测试夹具**；两个新技能的形态与触发；三档定级与纠偏；验证分级与命令落点；B0 四条门禁。

为什么：本次改的是「公共契约 + 数据迁移 + 删除面」，失败模式几乎都在**判定口径**（exit code 分叉、finding 种类错、回写越界、夹具指向被删文件），而不是功能缺失——只有可复跑的负例才能拦住。

测试用例文件：`docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-testcase.md`（105 条；P43 / N30 / B32）。用例不内联本文。

## 13 评审修订记录

> 形态按 `designing-testcase-first` 的 `assets/revision-log.md`；同一文件原地补丁，不建 `-v2`。

| 轮 | 日期 | 来源 | 级别 | 改哪 | 为什么 |
|---|---|---|---|---|---|
| 1 | 2026-12-05 | 主 agent 初稿 | — | 全文 | 按 PRD + TC 落设计 |
| 2 | 2026-12-05 | reviewer-audit 第 1 轮 + senior-sdet 第 1 轮 | P0×4 / P1×14 / P2×12 | §2 范围表加「受删改连带影响的测试夹具」；§3 B1–B4 出口补项；§5 新增 #24–#27；§6 重写 V-12、V-14 加生成器、新增 V-15；§7 修 #25 行号、#23 补取数式、新增 #33–#38；§8 改依赖 5 口径、新增风险 8；§9 修 A1、新增 A15–A17；§10 修 §11.3.x 指针、Q-18 指 §11.9；§11.2.2 note 改走 `data.note`；§11.2.3 加「跳过只作用于改写」注；§11.2.5 新增文案字面表；§11.3.2 修 skipped=1 并加第 5/6 步；§11.3.4 加生成器与 m6 分支；§11.3.5 加 `baseline.test.ts` 夹具；§11.3.6 加两处依赖断言；§11.3.9 改路径口径；新增 §11.9 | 审计指出承接表错位、Q-18 无正文、B7 路径与 B1 冲突、锚 25 行号错；SDET 指出删 after / 删 prd-to-specs 会打爆既有测试、`current.json` 断链、`--json` 时 note 污染 stderr、`skipRefPaths` 未覆盖 rename 扫描 |
| 3 | 2026-12-05 | reviewer-audit 第 2 轮（P0 1 / P1 5 / P2 12）+ senior-sdet 第 2 轮（P0 0 / P1 4 / P2 10） | P0×1 / P1×9 / P2×22 | §2 改指列加 `paths.ts:30/33` 与 `scope-sweep.mjs:27-34`；§5 重写 #27（`npm run check` 不覆盖、仅 1 条红），新增 #28（agent 卡旧路径）与 #29（夹具被回写改坏）；§6 V-12 改 `--name-status` 并绑同一 `$base`、V-15 改 `npm run check:plans`；§7 #34 行号 :54→:55、#35 补 `:139`、#36 补 status、新增 #39–#41；§9 重写 A15、A16/A17 落成「SDET 已改 TC 具名行号」、新增 A18（TC-E-13 允许 `current.json` 的 `M`）与 A19（夹具目录进 skipRefPaths）；§11.2.3 加 `src/observation-check/test/fixtures/**`；§11.3.2 第 5/6 步；§11.3.4 补 `check-skill-criteria.test.mjs` 清单；§11.3.5 加 `paths.ts` 与 `scope-sweep` 与基线更新；§11.3.6 行号修正；§10 Q-13 落点 | 审计指出 E-13 与 A15 正面冲突（唯一 P0）、V-12 判不出 A 状态、#27 因果链不实、锚 #34 行号错；SDET 指出夹具会自伤、`paths.ts` 未处置、`check-skill-criteria.test.mjs` 漏三处、`current.json` 两处只有 1 处会红 |
| 4 | 2026-12-05 | reviewer-audit 第 3 轮（P0 0 / P1 2 / P2 11）+ senior-sdet 第 3 轮（P0 0 / P1 1 / P2 11） | P1×3 / P2×12 | TC 侧：SDET 已把 TC-E-13 改 `--name-status` + 允许 `current.json` 一条 `M`（testcase:231）；spec 侧：§6 V-12 标注判读时点（B1 后 / B3 前）、路径集补 `docs/after`、禁止 `M`/`D`/`R`；§5 #27 扩到 `keywords.json` 4 个路径；§9 A15 扩到 4 处；§11.3.2 第 5 步扩到 4 处；§11.3.4 把「五处」改成「按 `rg` 全量清点 + 生成器先改后跑」；§11.3.5 补 `config.mjs:28`；§11.3.6 改 `:3/57/58`；§7 补回 #41、新增 #42–#44；§11.2.5 把「已生成默认」从失败行拆成提示行；§10 Q-3 改口径 | 审计指出 TC-E-13 未落地（现已由 SDET 改）与 `check-skill-criteria.test.mjs` 硬编码面被低估；SDET 指出 V-12 未允许 `D`、判读时点缺失、`keywords.json` 与 `config.mjs` 未登记、`writing-prd:57` 漏写 |
