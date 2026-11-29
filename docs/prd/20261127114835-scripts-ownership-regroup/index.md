# scripts/ 按归属重组（skill 级 > common 级）PRD

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `check-quotes.ts`、`scripts/common/tools/search.mjs` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> 状态：草案（待评审）
> 日期：2026-11-27
> 代拟：主 agent（产品经理一职代拟，代拟者不签字）
> 范围：`scripts/**` 的目录形态与活引用；`package.json`、`scripts/check-all.mjs`、`tools/**`、`skills/**`、`skilldependencies/**` 中指向这些脚本的路径与命令串。
> 相关：`docs/prd/20261127114835-scripts-ownership-regroup/mapping.md`（全量映射）、`docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md`（签字账）。
> 本文不是 spec：只定「要发生什么、验收怎么判」；脚本实现、测试用例与逐条改动步骤另起 spec / plan。

---

## 0 裁决与事实基线

### 0.1 §0 四栏（问题 / 用户 / 依据 / 边界）

| 栏位 | 内容 | 依据 |
|---|---|---|
| 问题 | 当前 `scripts/` 按**技术形态**分组（checks / doc / eval / lib / tools），目录名不表达归属：单 skill 私有代码占了 common 位，`checks/` 混装多个 skill 与仓库级守卫，`lib/` 公私混装；新增脚本没有唯一去处，搬动只能全仓 grep 猜引用。 | `docs/devworkflows/20261127094338-evidence-anchor-relocation/gate-record.md:14`（上一轮「按用途移入 checks/eval/doc/tools」）；`scripts/eval/` 与 `scripts/checks/` 的引用分布见 §0.3 |
| 用户 | 本仓维护者（源仓库是唯一编辑点）；消费这些脚本的 skill 执行者：`dev-workflow`、`rule-eval`、`agent-modeling`、`modeling-conventions`、`docs-placement`、`parliament-ledger`；以及跑 `npm run check` 的审计 / CI。 | `skills/*/SKILL.md` 的命令引用；`scripts/check-all.mjs:650-656` |
| 依据 | 见 §0.3 事实基线；每条都能用 `path:line` 或命令输出复算。 | 本文 §0.3、`mapping.md:2` |
| 边界 | 只改路径、目录与引用；不改脚本行为、CLI 参数、输出格式、退出码与数据口径；不改 `docs/**` 历史记录；不迁 `.session/`；不动 `bak_skill/`；不引入新依赖 / path alias / 构建步骤。 | 用户裁定 U-2；`skills/docs-placement/SKILL.md:29`（历史记录不改） |

### 0.2 用户已裁（2026-11-27，原话逐字）

| 编号 | 原话 | 落到本文 |
|---|---|---|
| U-1 | 「我觉得现在这个分组有些问题，如果是多个skill一起使用，那么应该放在类似doc，lib，tools中，但是如果是某个skill专门用的，应该是skillname/功能组这种命名方式，skill级 > common级， common/功能组也是这种命名方式」 | §4 归属判据、§5 目标目录树、F-01 |
| U-2 | 「我建议你落地好prd，想清楚要改多少，怎么改，是最彻底的方案，另外不要考虑.session迁移的问题」 | 本文全篇；§2.2 非目标；F-16 分批；`.session/` 排除 |

### 0.3 事实基线（cwd = 仓根）

| # | 事实 | 取数 |
|---|---|---|
| 1 | `scripts/` 下 `.mjs` 共 **99** 个：根层 1、`checks` 28、`doc` 8、`eval` 26、`lib` 34、`tools` 2 | `Get-ChildItem scripts -Recurse -File -Filter *.mjs \| Group-Object { $_.DirectoryName.Replace((Get-Location).Path + '\','') } \| % { "{0}`t{1}" -f $_.Count, $_.Name }`（输出见附录 A） |
| 2 | `scripts/eval/` 的 skill 侧引用集中在 `rule-eval` | `skills/rule-eval/SKILL.md:211-236`（`node scripts/eval/rule-exec.mjs ...`）、`:229`（`rule-questions.mjs`）、`:231`（`rule-run.mjs`）、`:87`（`rule-report.mjs`） |
| 3 | `scripts/checks/` 混装：dev-workflow / agent-modeling / rule-eval / modeling-conventions / docs-placement / 仓库级 | `skills/dev-workflow/SKILL.md:60,62`；`scripts/checks/check-command-layer.mjs:1-2`；`scripts/checks/check-exec-submissions.mjs:2`；`skills/modeling-conventions/SKILL.md:27`；`scripts/checks/check-skill-criteria.mjs:2`；`scripts/check-all.mjs:650-656` |
| 4 | `scripts/lib/` 公私混装：`rule-exec.mjs` 一处 import 17 个 rule-eval 私有库；`scan.mjs` 被 scripts / tools 多处 import | `scripts/eval/rule-exec.mjs:10-41`；`scripts/tools/search.mjs:13`；`scripts/check-all.mjs:35`；`tools/observation-check/gate-run.mjs:11`；`tools/docgen/builders/agents/check-quotes.mjs:10` |
| 5 | `scripts/doc/` 混装：`doc-name/rename/migrate-stamps` 服务 docs-placement，`md-table` 服务 parliament-ledger | `skills/docs-placement/SKILL.md:3`；`skills/parliament-ledger/SKILL.md:21` |
| 6 | `package.json` 有 12 条脚本路径指向旧目录 | `package.json:6-11,13,25,28-31` |
| 7 | `check-all` 的 import / runCheck / 内联路径均指向旧目录；① 段语法检查只遍历 `skills/` | `scripts/check-all.mjs:13-14,34-35,522,583,603,650-656`；`scripts/check-all.mjs:57` |
| 8 | `generator-fingerprint` 把 `scripts/eval/rule-questions.mjs` 与 `scripts/eval/rule-baseline.mjs` 作为指纹输入 | `scripts/lib/generator-fingerprint.mjs:8-9` |
| 9 | `paths.mjs` 靠「`scripts/lib/` 上两级」推仓库根；同类层级推导散落在多个脚本与测试 | `scripts/lib/paths.mjs:7-8`；`rg -n "fileURLToPath\(import\.meta\.url\)" scripts`（53 行命中） |
| 10 | `check-current-plans` 硬编码 `scripts/checks/check-plan.mjs`；`check-skill-dir-single-source` 硬编码 `scripts/checks/skill-dir.mjs` | `scripts/checks/check-current-plans.mjs:25`；`scripts/checks/check-skill-dir-single-source.mjs:17-18` |
| 11 | `check-markdown-generation` 的豁免表逐条写旧路径 | `scripts/checks/check-markdown-generation.mjs:26,36-39,45,48-49` |
| 12 | `tools/` 有 4 处 import scripts 路径、多处命令串、1 处定义层 verbs 指向旧路径 | `tools/observation-check/gate-run.mjs:11`；`tools/docgen/builders/agents/check-quotes.mjs:10`；`tools/docgen/builders/agents/test/dev-workflow-registry.test.mjs:10`；`tools/docgen/builders/agents/test/policy-layer-render.test.mjs:6`；`tools/docgen/builders/agents/policy/definitions/commands.mjs:10`；`tools/docgen/builders/agents/test/support/dev-workflow-checks.mjs:126-128`；`tools/docgen/builders/agents/test/dev-workflow-files.test.mjs:136,321,336-338` |
| 13 | `skilldependencies/validate.test.mjs` import `scripts/checks/skill-dir.mjs` | `skilldependencies/validate.test.mjs:8` |
| 14 | `rules/` 与 `agents/` 当前无 `scripts/` 字符串 | 检索式 `scripts/`，范围 `rules/`、`agents/`，无命中（方式见附录 A） |
| 15 | 上一轮脚本分组（2026-11-27）把生产脚本与测试按用途移入 `checks/eval/doc/tools`，根层只留 `check-all.mjs` | `docs/devworkflows/20261127094338-evidence-anchor-relocation/gate-record.md:14` |

### 0.4 上一轮基线与本次关系

2026-11-27 的 `20261127094338-evidence-anchor-relocation` 任务在 ③@脚本分组 行写的是「按用途移入 checks/eval/doc/tools」。本次 PRD **取代该分组口径**：保留「根层只留 `check-all.mjs`」与「测试随实现」两条，但把一级分类从「技术形态」改为「归属」——skill 级优先，跨 skill 或仓库级才进 common。上一轮 gate-record 作为历史记录不改。

---

## 1 背景与问题

### 1.1 现状

`scripts/` 现在的五个功能组，是按「这段代码长什么样」分的：

- `checks/`：所有门禁；
- `eval/`：所有评测脚本；
- `doc/`：所有文档脚本；
- `lib/`：所有库；
- `tools/`：零散工具。

这种分法在脚本少时够用；脚本一多，目录名就不再回答「这是谁的」：

- `eval/` 里 26 个 `.mjs` 全部服务 `rule-eval`，却和「common 工具」平级；
- `lib/` 里 34 个 `.mjs` 有 27 个是 `rule-eval` 私有（`fact-check`、`handoff`、`slots`、`rule-eval-state` 等），只有 `scan/json/cli/intake/md-table` 是真公共；
- `checks/` 里同时住着 dev-workflow 的计划门、agent-modeling 的卡面守卫、rule-eval 的提交账、modeling-conventions 的模型文本守卫、docs-placement 的判据检查，以及仓库级的 `skill-dir`；
- `doc/` 里 `doc-name/rename/migrate` 是 docs-placement 的，`md-table` 是 parliament-ledger 的。

### 1.2 后果

1. **归属不可见**：新增一个脚本时，只能按「它像什么」猜目录；猜错后，下一个人要读源码才知道谁负责。
2. **common 被私有代码稀释**：`lib/` 和 `eval/` 让「common」失去意义，跨 skill 复用与单 skill 私有无法用目录区分。
3. **搬动成本高**：路径散落在 `package.json`、`check-all`、`skills/**`、`tools/**`、测试夹具、命令串、生成物与指纹里；没有一张全量映射，搬一次就要全仓 grep。
4. **耦合难防**：没有机制阻止 `common` 反向 import 某个 skill 的私有库，也没有机制阻止两个 skill 互相 import。

### 1.3 本次要解决的核心矛盾

**「脚本属于谁」必须由目录名直接回答**；不能继续由「它是什么技术形态」回答。

---

## 2 目标与非目标

### 2.1 目标

1. **skill 级 > common 级**：只服务一个 skill 的脚本进 `scripts/<skill>/<功能组>/`；跨 skill 或仓库级才进 `scripts/common/<功能组>/`。
2. **common 按功能组**：`common/lib`（被 import 的库）、`common/checks`（跨 skill / 仓库级门禁）、`common/doc`（通用文档工具）、`common/tools`（零散工具）。
3. **全量映射**：`mapping.md` 逐文件给出「旧路径 → 新路径」，覆盖 `scripts/**/*.mjs` 的每一个文件；不留「未归属」。
4. **活引用同步**：`package.json`、`check-all`、`skills/**`、`tools/**`、`skilldependencies/**`、测试夹具、命令串、生成物与指纹一次性对齐。
5. **防回潮**：新增布局守卫，禁止旧目录复活、禁止跨 skill 私有 import、禁止 common 反向依赖 skill、禁止继续用目录层级推仓库根。
6. **行为不变**：脚本的判据、CLI 参数、输出格式、退出码、数据口径都不变；本次只是搬迁与引用对齐。

### 2.2 非目标

| 非目标 | 假设 / 理由 |
|---|---|
| **不迁移 `.session/`** | U-2 原话「不要考虑.session迁移的问题」；`.session/` 是过程账，不进 git，不参与本次布局。 |
| **不改 `docs/**` 历史记录** | specs / plans / reports / handoffs / after / research / devworkflows 的历史行保留旧路径；按 `docs-placement`「历史记录不改」，历史由 git 承担。只改活引用。 |
| **不改脚本行为** | 不改判据、不改 CLI、不改输出、不改退出码、不改数据口径；否则另起 spec。 |
| **不把脚本搬进 `skills/<skill>/scripts/`** | 本次采用 `scripts/<skill>/<功能组>/`。理由：这些是项目级可执行工具，被 `package.json` / `check-all` 统一寻址；搬进技能目录会把项目工具变成技能资产，并改变分发边界。若未来要随技能分发，另案。 |
| **不引入 path alias / 构建 / 第三方依赖** | 保持 Node 原生 ESM、零外部依赖。 |
| **不动 `bak_skill/`** | 归档技能不参与日常路径。 |
| **不重写 rule / agent 正文** | 只改命令串与路径；不重签 rule 答案键（指纹变化导致的必要重签见 F-14）。 |
| **不新增功能** | 布局守卫是唯一新增脚本；它是防回潮机制，不是产品功能。 |

---

## 3 用户与场景

| 项 | 定义 |
|---|---|
| 主要用户 | 本仓维护者；消费脚本的 skill 执行者；审计 / CI |
| 触发 | 新增或修改脚本时判断放哪；搬迁 / 重命名脚本时；评审时发现路径漂移；`npm run check` 失败需要定位归属时 |
| 核心任务 | 用目录名直接判断「这是谁的脚本」；新增脚本有唯一去处；搬动时有一张全量映射可依 |
| 完成条件 | §6 的 F-01–F-16 全部满足，且 §10 的三批验收全绿 |
| 共享对象 | `package.json` 的 script 入口、`check-all` 的调度表、`skills/**` 的命令行、`tools/**` 的 import 与命令串、生成器指纹 |

---

## 4 归属判据

### 4.1 四条判定规则

1. **按判据对象 / 产物归属判，不按「谁在 `npm run check` 里跑」判**：`check-all` 是调度器，它跑某个脚本不构成 common 理由；否则所有门禁都会被拉进 common。
2. **skill 级优先**：能归一个 skill 的产物 / 流程，就不放 common；只有跨 skill 或仓库基础设施才进 common。
3. **依赖方向单向**：`common` 不得 import `scripts/<skill>`；`scripts/<skill>` 可以 import common；两个 skill 级目录不得互相 import。`tools/**/test/**` 的测试夹具 import 不算归属依据（测试可跨层）。
4. **lib 与入口分开**：`common/lib` 只放被多处 import 的库；单 skill 的库放 `<skill>/lib`，不因为「它是库」就塞 common。

### 4.2 现状归属总表

| 现状 | 归属 | 依据 |
|---|---|---|
| `scripts/eval/*`（26 个 `.mjs`） | **rule-eval / eval** | `skills/rule-eval/SKILL.md:211-236`、`:87`、`:229`、`:231` |
| `scripts/lib/*` 中的 fact-check、anchor-form、format-spec、handoff、obligations、slots、timing、session、deviations、run-id、report-dirs、stability、rule-eval-state、generator-fingerprint、rule-eval-session、proc-lock、paths | **rule-eval / lib** | `scripts/eval/rule-exec.mjs:10-41`；`scripts/lib/rule-eval-state.mjs:286` |
| `scripts/lib/*` 中的 scan、json、cli、intake、md-table | **common / lib** | `scripts/tools/search.mjs:13`；`scripts/check-all.mjs:35`；`tools/observation-check/gate-run.mjs:11`；`tools/docgen/builders/agents/check-quotes.mjs:10` |
| `scripts/checks/check-plan`、`check-gate-record`、`check-current-plans`、`scope-sweep` | **dev-workflow / checks** | `skills/dev-workflow/SKILL.md:60,62`；`skills/dev-workflow/references/stage-2b-plan-gate.md:19`；`stage-2-tech-design.md:38` |
| `scripts/checks/check-command-layer`、`check-before-after` | **agent-modeling / checks** | `scripts/checks/check-command-layer.mjs:1-2`；`scripts/checks/check-before-after.mjs:25-28` |
| `scripts/checks/check-exec-submissions`、`check-machine-paths`、`rule-questions-gate` | **rule-eval / checks** | `scripts/checks/check-exec-submissions.mjs:2`；`check-machine-paths.mjs:1-4`；`rule-questions-gate.mjs:1-3` |
| `scripts/checks/check-model-prose` | **common / checks** | `scripts/checks/check-model-prose.mjs:2`「适用 rule / agent / skill 模型」 |
| `scripts/checks/check-skill-criteria` | **common / checks** | `scripts/checks/check-skill-criteria.mjs:2`「数据：`tools/docgen/models/skills/<skill>.json`」 |
| `scripts/checks/skill-dir`、`check-skill-dir-single-source` | **common / checks** | `scripts/checks/skill-dir.mjs:4-5`；`tools/docgen/builders/agents/test/dev-workflow-registry.test.mjs:10` |
| `scripts/checks/check-markdown-generation` | **common / checks** | `scripts/checks/check-markdown-generation.mjs:1`「生成侧」；`scripts/eval/rule-report.mjs:659` |
| `scripts/checks/test-skip-allowlist` | **common / checks** | `scripts/check-all.mjs:34` |
| `scripts/doc/doc-name`、`doc-rename`、`doc-migrate-stamps` | **docs-placement / doc** | `skills/docs-placement/SKILL.md:3`；`package.json:6-8` |
| `scripts/doc/md-table` | **common / doc** | `skills/parliament-ledger/SKILL.md:21`；通用表格 CLI，不绑定 ledger 语义 |
| `scripts/tools/search.mjs` | **common / tools** | `scripts/tools/search.mjs:1-8`「给关键词扫全仓（只读）」 |
| `scripts/check-all.mjs` | **根层入口（不变）** | `package.json:5`；`scripts/check-all.mjs:1` |

### 4.3 边界案例

| 案例 | 结论 | 理由 |
|---|---|---|
| `check-command-layer` 被 `tools/docgen` 的测试 import | 仍归 agent-modeling / checks | 测试 import 不是生产依赖；规则 3 只约束生产代码。 |
| `check-model-prose` 文档由 modeling-conventions 引用 | 归 common / checks | 判据对象覆盖 rule / agent / skill 三类模型，不止一个 skill。 |
| `check-skill-criteria` 当前数据只有 docs-placement 一份 | 归 common / checks | 它是「skill 判据引擎」的检查器，面向所有 skill 的判据数据。 |
| `md-table` 当前只被 parliament-ledger 明文调用 | 归 common / doc | 通用 Markdown 表格 CLI；若将来只有 ledger 用，可再降为 `parliament-ledger/doc`。 |
| `rules-apply` 既渲染 rule 又被 rule-eval 调用 | 归 rule-eval / eval | 当前调用方是 rule-eval 的 G0.5 链路（`skills/rule-eval/SKILL.md:60,95`）；rule-modeling 走 `rules:baseline:update`。 |

---

## 5 目标目录树

```text
scripts/
  check-all.mjs                         # 仓库总入口（根位不变）

  common/
    lib/                                # 被多处 import 的库
      scan.mjs  json.mjs  cli.mjs  intake.mjs  md-table.mjs
      repo-root.mjs                     # 新增：仓库根定位单源
    checks/                             # 跨 skill / 仓库级门禁
      skill-dir.mjs
      check-skill-dir-single-source.mjs
      check-model-prose.mjs
      check-skill-criteria.mjs
      check-markdown-generation.mjs
      test-skip-allowlist.mjs
      check-scripts-layout.mjs          # 新增：布局守卫
    doc/                                # 通用文档工具
      md-table.mjs                      # CLI；库在 common/lib
    tools/
      search.mjs

  dev-workflow/
    checks/
      check-plan.mjs
      check-gate-record.mjs
      check-current-plans.mjs
      scope-sweep.mjs

  agent-modeling/
    checks/
      check-command-layer.mjs
      check-before-after.mjs

  rule-eval/
    eval/                               # 26 个入口 + 测试
    lib/                                # 27 个私有库 + 测试
    checks/
      check-exec-submissions.mjs
      check-machine-paths.mjs
      rule-questions-gate.mjs

  docs-placement/
    doc/
      doc-name.mjs  doc-rename.mjs  doc-migrate-stamps.mjs
```

命名规则：

- 一级目录 = skill 名或 `common`；
- 二级目录 = 功能组（`lib` / `checks` / `doc` / `tools` / `eval`）；
- 根层只允许 `check-all.mjs`；
- 测试与实现同目录、同名加 `.test.mjs`。

---

## 6 功能点与验收判据

> 每个 F 都必须能答「有 / 无 / 相等 / 不相等」。机判命令在迁移完成后运行；迁移中的中间态以 `node --test` 为准。

### F-01 归属判据与全量归属表

**做什么**：把 §4 四条规则写死；在 `mapping.md` 逐文件列出旧路径 → 新路径；每个文件恰有一个新路径。

**验收**：
1. `mapping.md` 覆盖 `scripts/**/*.mjs` 的全部文件；无「未归属」行。
2. §4.3 的边界案例都有结论，不留「待定」。
3. 新路径符合「一级 = skill 名或 common；二级 = 功能组；根层只 `check-all.mjs`」。

**机判**：F-15 守卫 `node scripts/common/checks/check-scripts-layout.mjs` 首行 `scripts-layout ok`、exit 0；`mapping.md` 行数与 §0.3-1 取数结果人工对账一致。

### F-02 仓库根定位单源

**做什么**：新增 `scripts/common/lib/repo-root.mjs`，导出 `REPO`（从 `import.meta.url` 向上找 `package.json`，不靠固定层级）；所有需要仓库根的脚本 / 测试改为 import 它。

**验收**：
1. `scripts/` 下除 `repo-root.mjs` 外，不再用 `resolve(HERE, '..', '..')` / `join(HERE, '..', '..')` 这类层级推导求根。
2. 移动任何脚本后，根解析结果不变。

**机判**：`rg -n "resolve\\(HERE, '\\.\\.', '\\.\\.'\\)|join\\(HERE, '\\.\\.', '\\.\\.'" scripts` → 0 命中（helper 与外层路径拼接除外）；`node --test scripts/common/lib/repo-root.test.mjs` → `# fail 0`。

### F-03 common/lib 归位

**做什么**：把 `scan / json / cli / intake / md-table` 及其测试移入 `scripts/common/lib/`；更新 `scripts/` 与 `tools/` 的 import。

**验收**：
1. `scripts/common/lib/{scan,json,cli,intake,md-table}.mjs` 存在；`scripts/lib/` 不存在。
2. `tools/observation-check/gate-run.mjs`、`tools/docgen/builders/agents/check-quotes.mjs` 的 `scan` import 可解析。

**机判**：`Test-Path scripts/common/lib/scan.mjs` → `True`；`Test-Path scripts/lib` → `False`；`node --test scripts/common/lib/*.test.mjs` → `# fail 0`。

### F-04 common/checks 归位

**做什么**：把 `skill-dir`、`check-skill-dir-single-source`、`check-model-prose`、`check-skill-criteria`、`check-markdown-generation`、`test-skip-allowlist`、`check-observable.test`、`check-migration-contract.test` 移入 `scripts/common/checks/`；新增布局守卫见 F-15。

**验收**：
1. `scripts/common/checks/` 下上述文件齐；`scripts/checks/` 不存在。
2. `npm run check` 输出含 `check-model-prose ok`、`skill-dir ok`、`skill-criteria ...`、`markdown-generation ok`。
3. `check-migration-contract.test.mjs` 在 spec 阶段明确「保留 / 改写 / 退役」之一，不留悬空。

**机判**：`node --test scripts/common/checks/*.test.mjs` → `# fail 0`；`npm run check` 末行 `check 全部通过`。

### F-05 common/doc 归位

**做什么**：把 `md-table.mjs` 及其测试移入 `scripts/common/doc/`；`common/lib/md-table.mjs` 作为渲染库保留。

**验收**：
1. `scripts/common/doc/md-table.mjs` 存在；`skills/parliament-ledger/SKILL.md:21` 指向新路径。
2. CLI 行为不变：同一输入产出的表格与迁移前逐字节相同。

**机判**：`node --test scripts/common/doc/md-table.test.mjs` → `# fail 0`；`node scripts/common/doc/md-table.mjs --json <fixture>` 输出与迁移前一致（testcase 覆盖）。

### F-06 common/tools 归位

**做什么**：把 `search.mjs` 及其测试移入 `scripts/common/tools/`。

**验收**：`scripts/common/tools/search.mjs` 存在；旧 `scripts/tools/` 不存在；CLI 参数与输出不变。

**机判**：`node --test scripts/common/tools/search.test.mjs` → `# fail 0`。

### F-07 dev-workflow/checks 归位

**做什么**：把 `check-plan`、`check-gate-record`、`check-current-plans`、`scope-sweep` 及其测试移入 `scripts/dev-workflow/checks/`；同步 `package.json`、`check-all` ⑧、`skills/dev-workflow/**`。

**验收**：
1. `node scripts/dev-workflow/checks/check-gate-record.mjs` 首行 `tasks N rows R bad 0`，末行 `gate-record ok（tasks N；R1/R2/R3/R6/R9 + 上限全过）`。
2. `node scripts/dev-workflow/checks/check-current-plans.mjs` 首行 `current-plans: ... / checks N / fail 0 => ok`。
3. `npm run doc:sweep` exit 0；`npm run check` ⑧ 段通过。

**机判**：上述命令 + `node --test scripts/dev-workflow/checks/*.test.mjs` → `# fail 0`。

### F-08 agent-modeling/checks 归位

**做什么**：把 `check-command-layer`、`check-before-after` 移入 `scripts/agent-modeling/checks/`；同步 `check-all` ⑫ 与 `tools/docgen` 测试 import。

**验收**：
1. `node scripts/agent-modeling/checks/check-command-layer.mjs` 首行 `command-layer ok`。
2. `node scripts/agent-modeling/checks/check-before-after.mjs` 首行 `before-after ok（0 处「先改后记」字样）`。
3. `node --test tools/docgen/builders/agents/test/policy-layer-render.test.mjs` → `# fail 0`。

**机判**：上述命令。

### F-09 rule-eval/checks 归位

**做什么**：把 `check-exec-submissions`、`check-machine-paths`、`rule-questions-gate` 及其测试移入 `scripts/rule-eval/checks/`；同步 `check-all` ⑩ / ⑪。

**验收**：
1. `node scripts/rule-eval/checks/check-machine-paths.mjs` 首行 `machine-paths ok（N 个文件）`。
2. `node scripts/rule-eval/checks/check-exec-submissions.mjs` 首行 `exec-submissions ok（N run / N accepted；legacy N）`。
3. `node --test scripts/rule-eval/checks/*.test.mjs` → `# fail 0`。

**机判**：上述命令 + `npm run check` ⑩ / ⑪ 段通过。

### F-10 rule-eval/eval 归位

**做什么**：把 `scripts/eval/` 的 26 个 `.mjs` 移入 `scripts/rule-eval/eval/`；同步 `package.json` 的 `rules:*`、`check-all` ⑪、`skills/rule-eval/**` 的命令串、`matrix-leaves.md` 的生成命令。

**验收**：
1. `scripts/rule-eval/eval/` 下 26 个文件齐；`scripts/eval/` 不存在。
2. `node --test scripts/rule-eval/eval/*.test.mjs` → `# fail 0`。
3. `package.json` 的 `rules:apply / rules:score / rules:report / rules:clean / rules:clean:apply` 全部指向新路径。
4. `skills/rule-eval/**` 中不再有 `scripts/eval/` 活引用。

**机判**：上述命令 + `rg -n "scripts/eval/" skills/rule-eval` → 0 命中。

### F-11 rule-eval/lib 归位

**做什么**：把 27 个 rule-eval 私有库及其测试移入 `scripts/rule-eval/lib/`；更新 `scripts/rule-eval/eval/**` 的 import。

**验收**：
1. `scripts/rule-eval/lib/` 下 27 个 `.mjs` 齐；`scripts/lib/` 不存在（与 F-03 合并验收）。
2. `node --test scripts/rule-eval/lib/*.test.mjs` → `# fail 0`。
3. `scripts/rule-eval/eval/**` 不再 import `../lib/` 旧相对路径（全部指向新 `../lib/` 或 common/lib）。

**机判**：上述命令 + `rg -n "scripts/lib/" scripts/rule-eval` → 0 命中。

### F-12 docs-placement/doc 归位

**做什么**：把 `doc-name`、`doc-rename`、`doc-migrate-stamps` 及其测试移入 `scripts/docs-placement/doc/`；同步 `package.json` 的 `doc:*`。

**验收**：
1. `npm run doc:name` 输出 `命名检查通过（docs）`。
2. `node --test scripts/docs-placement/doc/*.test.mjs` → `# fail 0`。

**机判**：上述命令。

### F-13 入口与调度同步

**做什么**：
- `package.json` 全部 script 路径指向新位置；
- `scripts/check-all.mjs` 的 import、runCheck、内联 spawn 路径全部更新；
- ① 段语法检查从「只扫 `skills/`」扩为「`skills/` + `scripts/`，排除 `*.test.mjs`」；
- `skills/**` 的活文档、`tools/**` 的 import / 命令串、`skilldependencies/validate.test.mjs` 同步。

**验收**：
1. `npm run check` exit 0，末行 `check 全部通过`。
2. `npm run doc:name`、`npm run doc:sweep`、`npm run gate:record`、`npm run check:plans`、`npm run check:skill-criteria` 均 exit 0。
3. `npm run check` 输出含各段首行：`check-model-prose ok`、`command-layer ok`、`before-after ok`、`skill-dir ok`、`markdown-generation ok`、`exec-submissions ok`、`machine-paths ok`、`gate-record ok`、`scripts-layout ok`。
4. ① 段输出 `① 语法检查通过`，且扫描文件数大于迁移前（新增 `scripts/` 覆盖）。

**机判**：上述命令。

### F-14 生成侧与基线同步

**做什么**：
- `tools/docgen/builders/agents/policy/definitions/commands.mjs:10` 的 verbs 指向新路径；
- `tools/docgen/builders/agents/test/support/dev-workflow-checks.mjs:126-128` 与 `dev-workflow-files.test.mjs:136,321,336-338` 的命令串更新；
- `scripts/rule-eval/lib/generator-fingerprint.mjs` 的两个输入路径更新（新位置 `scripts/rule-eval/eval/rule-questions.mjs` / `rule-baseline.mjs`）；
- `matrix-leaves.md` 的生成命令更新或重新生成；
- 处理 rule-eval 生成器指纹变化：按 `skills/rule-eval/SKILL.md:60,95` 的 G0.5 流程执行 `rule-clean --if-rule-changed --yes` → `rules:apply` → 重签答案键 → `--reopen`，并在本任务 gate-record 记录。

**验收**：
1. `npm run agents:check`、`npm run agents:baseline:check`、`npm run rules:check`、`npm run rules:baseline:check` 均 exit 0。
2. 生成物（`agents/*.md`、`rules/*.md`、`matrix-leaves.md`）与迁移前的差异只有路径字符串；无判据 / 数据差异。
3. `node scripts/rule-eval/eval/rule-eval-status.mjs --rule evidence-before-conclusion` 输出不含 `生成器指纹缺文件`；若报 `rule-changed`，按 G0.5 处理后复跑为 `ready` 或记录重签账。

**机判**：上述命令 + `git diff --stat` 核对生成物差异范围。

### F-15 防回潮守卫

**做什么**：新增 `scripts/common/checks/check-scripts-layout.mjs` 及其测试，检查：
1. 旧目录 `scripts/{checks,doc,eval,lib,tools}` 不存在；
2. 一级目录只能是 `common` 或已登记的 skill 名；根层只允许 `check-all.mjs`；
3. 文件名与所在功能组符合 §5 命名规则；
4. `common` 不得 import `scripts/<skill>`；两个 skill 级目录不得互相 import（`tools/**/test/**` 豁免）；
5. `scripts/` 下除 `repo-root.mjs` 外不得用 `'..', '..'` 层级推导求根。

**验收**：
1. `node scripts/common/checks/check-scripts-layout.mjs` 首行 `scripts-layout ok`、exit 0。
2. 负例：在临时根造 `scripts/eval/x.mjs` → exit 1；造 `common` import `rule-eval/lib/...` → exit 1；造 skill A import skill B → exit 1。
3. `npm run check` 输出含 `scripts-layout ok`。

**机判**：上述命令 + `node --test scripts/common/checks/check-scripts-layout.test.mjs` → `# fail 0`。

### F-16 分批验收与回滚

**做什么**：按 §10 分三批搬迁；每批一个 commit；每批收口跑验收；回滚用 `git revert <commit>`。

**验收**：
1. 批 1 / 批 2 / 批 3 各自 `npm run check` 末行 `check 全部通过`。
2. 批 2 额外 `npm run rules:check`、`npm run rules:baseline:check` exit 0；批 3 额外 `npm run agents:check`、`npm run agents:baseline:check` exit 0。
3. 回滚任一 batch commit 后，`npm run check` 仍绿（说明批次边界无隐藏依赖）。

**机判**：上述命令 + `git log --oneline -3` 核对批次。

---

## 7 流程图

```mermaid
flowchart TD
  F01[F-01 归属判据与全量归属表]
  F02[F-02 仓库根定位单源]
  F03[F-03 common/lib 归位]
  F04[F-04 common/checks 归位]
  F05[F-05 common/doc 归位]
  F06[F-06 common/tools 归位]
  F07[F-07 dev-workflow/checks 归位]
  F08[F-08 agent-modeling/checks 归位]
  F09[F-09 rule-eval/checks 归位]
  F10[F-10 rule-eval/eval 归位]
  F11[F-11 rule-eval/lib 归位]
  F12[F-12 docs-placement/doc 归位]
  F13[F-13 入口与调度同步]
  F14[F-14 生成侧与基线同步]
  F15[F-15 防回潮守卫]
  F16[F-16 分批验收与回滚]

  F01 --> F02
  F02 --> F03
  F02 --> F04
  F02 --> F05
  F02 --> F06
  F02 --> F07
  F02 --> F08
  F02 --> F09
  F02 --> F10
  F02 --> F11
  F02 --> F12
  F03 --> F13
  F04 --> F13
  F05 --> F13
  F06 --> F13
  F07 --> F13
  F08 --> F13
  F09 --> F13
  F10 --> F13
  F11 --> F13
  F12 --> F13
  F13 --> F14
  F13 --> F15
  F14 --> F16
  F15 --> F16
```

**双向核对**：图里 16 个节点 = §6 的 F-01–F-16；每个 F 在图中恰出现一次，图中无 §6 之外的节点。

---

## 8 全量迁移映射

逐文件「旧路径 → 新路径」见 [`mapping.md`](mapping.md)。其中：

- `mapping.md:1.1` 根层：`check-all.mjs` 不变；
- `mapping.md:1.2-1.11` 按目标功能组列出全部搬迁文件（含测试）；
- `mapping.md:2` 逐条列出 `package.json`、`check-all`、scripts 内部、tools、skills、skilldependencies、生成物与基线的引用点。

**改多少（摘要）**：

- 搬迁：98 个现有 `.mjs`（99 减 `check-all.mjs`）。
- 新增：4 个 `.mjs`（`repo-root.mjs` + 测试、`check-scripts-layout.mjs` + 测试）。
- 活引用：`package.json` 12 条、`check-all` 4 处 import + 6 条 runCheck + 3 处内联、`skills/**` 若干行、`tools/**` 7 处、`skilldependencies/**` 2 处、生成物 1 处（`matrix-leaves.md`）、指纹 1 处。

---

## 9 引用点改造清单

完整表见 [`mapping.md:2`](mapping.md)。本节只列改造原则：

1. **只改活引用**：`package.json`、`scripts/**`、`skills/**`、`tools/**`、`skilldependencies/**`、生成物；`docs/**` 历史记录不改。
2. **命令串与 import 一起改**：脚本内输出的「下一步命令」也是活引用（如 `rule-eval-state`、`rule-cross`、`rule-exec`），改路径时同批改。
3. **单源守卫自指要改两处**：`check-skill-dir-single-source` 的允许路径 + 它的测试夹具。
4. **指纹按生成器变更处理**：`generator-fingerprint` 的输入路径变化会改 `generatorSha256`；不掩盖，按 F-14 的 G0.5 流程重签并留痕。
5. **生成物重新生成而不是手改**：`matrix-leaves.md`、agent 卡、rule 投影优先走生成器；手改只用于没有生成器的历史注记。

---

## 10 批次、验收与回滚

### 10.1 批次

| 批次 | 内容 | 涉及 F | 收口命令 |
|---|---|---|---|
| 批 1 | 根定位单源 + common（lib / checks / doc / tools）+ dev-workflow / agent-modeling 搬迁 + 入口同步 | F-02–F-08、F-13（本批范围） | `npm run check`、`node --test scripts/common/**/*.test.mjs`、`node --test scripts/dev-workflow/**/*.test.mjs`、`node --test scripts/agent-modeling/**/*.test.mjs` |
| 批 2 | rule-eval（checks / eval / lib）搬迁 + 指纹 / 基线 / 命令串同步 | F-09–F-11、F-14 | `npm run check`、`npm run rules:check`、`npm run rules:baseline:check`、`node --test scripts/rule-eval/**/*.test.mjs` |
| 批 3 | docs-placement 搬迁 + 布局守卫 + ① 段覆盖面收口 | F-12、F-15、F-13（最终） | `npm run check`、`npm run doc:name`、`npm run agents:check`、`npm run agents:baseline:check` |

### 10.2 每批收口判据

1. `npm run check` exit 0，末行 `check 全部通过`。
2. 该批涉及的 `node --test` 全绿（`# fail 0`）。
3. `git status --porcelain` 只含本批预期文件；无临时产物留在仓内。
4. 若该批改了生成器输入或生成物，`npm run rules:check` / `npm run agents:check` 与对应 baseline check 必须 exit 0。

### 10.3 回滚

- 每批一个独立 commit；回滚用 `git revert <batch-commit>`，不用 `git reset --hard`。
- 回滚后跑 `npm run check`，末行 `check 全部通过` 才算回滚成功。
- 指纹批次（批 2）回滚后，按 rule-eval G0.5 重新打开轮次或保留已重签账，不手改数据。

---

## 11 风险与未决

### 11.1 风险

| 编号 | 风险 | 处置 |
|---|---|---|
| R-1 | 搬动 `rule-questions` / `rule-baseline` 会改 `generatorSha256`，rule-eval 误判「生成器已变」 | 作为已知变更按 G0.5 重签；把「指纹变化」写进批 2 的 gate-record，不静默覆盖 |
| R-2 | 生成物 / 基线漂移（agent 卡、rule 投影、matrix-leaves） | 优先重新生成；用 `agents:check` / `rules:check` / baseline check 钉住；差异只允许路径字符串 |
| R-3 | 历史 docs 里的旧路径仍在，`rg` 会命中 | 在验收里区分「活引用」与「历史记录」；守卫只检查活目录；历史记录按 docs-placement 保留 |
| R-4 | 单源守卫自指（`check-skill-dir-single-source`、`check-markdown-generation`、`generator-fingerprint`） | 按 mapping §2.3 逐条改；改完跑对应测试 |
| R-5 | 测试里的 `HERE/../..` 层级推导 | 统一改用 `repo-root.mjs`；搬完跑全量 `node --test '**/*.test.mjs'` |
| R-6 | ① 段扩到 `scripts/` 可能暴露存量语法错误 | 先跑一次 `node --check` 全量脚本；有错先修，不放宽 ① 段 |
| R-7 | `check-migration-contract.test.mjs` 可能已过时 | 在 spec 阶段决定保留 / 改写 / 退役；不允许「留着但不再跑」 |

### 11.2 待确认决策

| 编号 | 决策 | 推荐 | 状态 |
|---|---|---|---|
| D-1 | `check-command-layer` / `check-before-after` 归 agent-modeling 还是 common/checks | agent-modeling/checks（测试 import 不算归属依据） | 已决·代裁 |
| D-2 | `md-table` 归 common/doc 还是 parliament-ledger/doc | common/doc（通用表格 CLI） | 已决·代裁 |
| D-3 | `check-model-prose` / `check-skill-criteria` 归 common 还是对应 skill | common/checks（判据对象跨 skill） | 已决·代裁 |
| D-4 | ① 段是否扩到 `scripts/` | 扩（本次搬迁让脚本离开 skills/ 的语法检查覆盖，需补回） | 已决·代裁 |
| D-5 | `repo-root` 实现：向上找 `package.json` 还是固定层级 | 向上找 `package.json`（对搬动免疫） | 已决·代裁 |

> 以上「已决·代裁」= 本文按推荐先定，用户可逐条推翻；推翻后回改 §4 / §5 / §6 对应条。

---

## 12 不做的事（与 §2.2 同源，便于快速扫）

1. 不迁 `.session/`。
2. 不改 `docs/**` 历史记录。
3. 不改脚本行为、CLI、输出、退出码、数据口径。
4. 不把项目脚本搬进 `skills/<skill>/scripts/`。
5. 不引入 path alias / 构建 / 第三方依赖。
6. 不动 `bak_skill/`。
7. 不重写 rule / agent 正文（只改命令串）。
8. 不新增功能（布局守卫除外）。

---

## 附录 A 取数与检索口径

### A.1 scripts 文件数

```powershell
Get-ChildItem scripts -Recurse -File -Filter *.mjs |
  Group-Object { $_.DirectoryName.Replace((Get-Location).Path + '\','') } |
  ForEach-Object { "{0}`t{1}" -f $_.Count, $_.Name }
```

输出：

```text
1	scripts
28	scripts\checks
8	scripts\doc
26	scripts\eval
34	scripts\lib
2	scripts\tools
```

### A.2 活引用检索

| 目的 | 检索式 | 范围 |
|---|---|---|
| rule-eval 对 eval 的引用 | `scripts/eval/` | `skills/` |
| checks 混装 | `scripts/checks/` | `skills/`、`tools/`、`package.json` |
| lib 公私混装 | `from '.*lib/` | `scripts/` |
| tools 跨层 | `scripts/(lib\|doc\|checks)/` | `tools/` |
| rules / agents 是否含脚本路径 | `scripts/` | `rules/`、`agents/`（无命中） |

### A.3 迁移前门禁基线（用于回归对比）

| 命令 | 迁移前输出 |
|---|---|
| `node scripts/checks/check-gate-record.mjs` | `tasks 8 rows 42 bad 0` / `gate-record ok（tasks 8；R1/R2/R3/R6/R9 + 上限全过）` |
| `node scripts/checks/check-current-plans.mjs` | `current-plans: 6 份（进行中 3 / 已完成 3 / 受阻 0）/ checks 3 / fail 0 => ok` |
| `node scripts/checks/check-model-prose.mjs` | `check-model-prose ok：23 个模型` |
| `node scripts/checks/check-command-layer.mjs` | `command-layer ok` |
| `node scripts/checks/check-before-after.mjs` | `before-after ok（0 处「先改后记」字样）` |
| `node scripts/checks/check-exec-submissions.mjs` | `exec-submissions ok（9 run / 9 accepted；legacy 0）` |
| `node scripts/checks/check-machine-paths.mjs` | `machine-paths ok（391 个文件）` |
| `node scripts/checks/check-skill-criteria.mjs` | `skill-criteria 4 条 / 绿 4 / 红 0` / `skill-criteria ok` |
| `node scripts/checks/check-markdown-generation.mjs` | `markdown-generation ok（158 个文件 / 50 条豁免）` |
| `node scripts/checks/check-skill-dir-single-source.mjs` | `skill-dir ok` |
| `node scripts/doc/doc-name.mjs --check docs` | `命名检查通过（docs）` |

> 迁移后路径变化，但输出契约不变；验收用正则匹配首行 / 末行，不硬编码迁移前的文件数（如 `391`、`158` 会随新增文件变化）。
