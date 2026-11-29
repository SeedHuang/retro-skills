# scripts/ 按归属重组（skill 级 > common 级）—— 设计

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `check-quotes.ts`、`scripts/common/tools/search.mjs` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> 状态：草案（待 testcase 互审）
> 日期：2026-11-27
> 作者：主 agent（spec 作者，不写 testcase、不施工）
> 上游 PRD：`docs/prd/20261127114835-scripts-ownership-regroup/index.md`
> 全量映射：`docs/prd/20261127114835-scripts-ownership-regroup/mapping.md`
> 目标：把 `scripts/` 的一级分类从「技术形态」改为「归属」——skill 级优先，跨 skill 或仓库级才进 common；同步全部活引用，并加一道防回潮守卫。
> 本文不是 plan：只定「改成什么、判据怎么判、失败面在哪」；步骤拆分与命令顺序另起 plan。

---

## 1 背景与目标

### 1.1 背景

当前 `scripts/` 按技术形态分组：`checks/`、`doc/`、`eval/`、`lib/`、`tools/`。目录名不回答「这是谁的脚本」：

- `scripts/eval/` 的 26 个 `.mjs` 全部服务 `rule-eval`（`skills/rule-eval/SKILL.md:211-236`）；
- `scripts/lib/` 的 34 个 `.mjs` 里 27 个是 `rule-eval` 私有（`scripts/eval/rule-exec.mjs:10-41`），只有 `scan/json/cli/intake/md-table` 是公共（`scripts/tools/search.mjs:13`、`scripts/check-all.mjs:35`、`tools/observation-check/gate-run.mjs:11`）；
- `scripts/checks/` 混装 dev-workflow、agent-modeling、rule-eval、modeling-conventions、docs-placement 与仓库级守卫（`skills/dev-workflow/SKILL.md:60,62`、`scripts/checks/check-command-layer.mjs:1-2`、`scripts/checks/check-exec-submissions.mjs:2`、`skills/modeling-conventions/SKILL.md:27`、`scripts/checks/check-skill-criteria.mjs:2`、`scripts/check-all.mjs:650-656`）；
- `scripts/doc/` 混装 docs-placement 的 `doc-name/rename/migrate-stamps` 与 parliament-ledger 的 `md-table`（`skills/docs-placement/SKILL.md:3`、`skills/parliament-ledger/SKILL.md:21`）。

上一轮（2026-11-27，`docs/devworkflows/20261127094338-evidence-anchor-relocation/gate-record.md:14`）把脚本按用途移入 `checks/eval/doc/tools`，保留根层 `check-all.mjs`；本次**取代该一级分类口径**，保留「根层只留入口」与「测试随实现」两条。

### 1.2 目标

1. **归属可见**：目录名直接回答「这是谁的」——`scripts/<skill>/<功能组>/` 或 `scripts/common/<功能组>/`。
2. **common 只装公共**：`common/lib` 只放被多处 import 的库；`common/checks` 放跨 skill / 仓库级门禁；`common/doc` 放通用文档工具；`common/tools` 放零散工具。
3. **引用同步**：`package.json`、`check-all`、`skills/**`、`tools/**`、`skilldependencies/**`、测试夹具、命令串、生成物与指纹一次性对齐。
4. **防回潮**：新增布局守卫，禁止旧目录复活、禁止跨 skill 私有 import、禁止 common 反向依赖 skill、禁止继续用目录层级推仓库根。
5. **行为不变**：脚本的判据、CLI 参数、输出格式、退出码、数据口径不变。

### 1.3 成功的样子

- 任意一个 `scripts/**/*.mjs`，看路径就知道归属与功能组；
- 新增脚本时，只有一处合法落点；
- 搬动脚本时，有一张全量映射（PRD `mapping.md`）和一道守卫兜底；
- `npm run check` 全绿，且旧目录 / 跨层 import / 层级推根都会被抓红。

---

## 2 范围与非目标

### 2.1 范围

| 类别 | 具体 |
|---|---|
| 目录与文件 | `scripts/**` 全部 `.mjs`（含测试）；新增 `repo-root.mjs` 与 `check-scripts-layout.mjs` 及测试 |
| 调度入口 | `package.json` 的 `scripts`；`scripts/check-all.mjs` 的 import / runCheck / 内联 spawn |
| 活文档 | `skills/**` 的 SKILL / references / assets 中的命令与路径 |
| 工具侧 | `tools/**` 的 import、命令串、定义层 verbs |
| 依赖清单 | `skilldependencies/validate.test.mjs` 的 import 与注释 |
| 生成物 | `matrix-leaves.md` 的生成命令；agent 卡 / rule 投影的重新生成与基线核对 |
| 指纹 | `generator-fingerprint.mjs` 的输入列表；rule-eval 的 G0.5 重签 |

### 2.2 非目标

| 非目标 | 理由 |
|---|---|
| 不迁 `.session/` | 用户裁定 U-2；`.session/` 是过程账，不进 git，不参与本次布局 |
| 不改 `docs/**` 历史记录 | `docs-placement` 的「历史记录不改」；只改活引用 |
| 不改脚本行为 / CLI / 输出 / 退出码 / 数据口径 | 本次只搬迁与引用对齐；行为变化另起 spec |
| 不把项目脚本搬进 `skills/<skill>/scripts/` | 项目级工具需要稳定根路径与 `npm run` 统一寻址；技能资产边界另案 |
| 不引入 path alias / 构建 / 第三方依赖 | 保持 Node 原生 ESM、零外部依赖 |
| 不动 `bak_skill/` | 归档技能不参与日常路径 |
| 不重写 rule / agent 正文 | 只改命令串；指纹变化导致的必要重签见 §6.5 |
| 不新增产品功能 | 布局守卫是防回潮机制，不是产品功能 |

---

## 3 术语

| 术语 | 含义 |
|---|---|
| **归属（owner）** | 这个脚本的判据对象 / 产物属于谁：一个 skill 名，或 `common` |
| **功能组（group）** | 同一归属下的用途分组：`lib` / `checks` / `doc` / `tools` / `eval` |
| **skill 级** | 只服务一个 skill 的产物或流程的脚本目录，如 `scripts/rule-eval/` |
| **common 级** | 跨 skill 或仓库基础设施的脚本目录，如 `scripts/common/` |
| **活引用** | 会被执行、被 import、被复制进命令、或参与生成 / 校验的路径字符串；`docs/**` 历史记录不算 |
| **旧目录（legacy）** | 本次要清掉的 `scripts/{checks,doc,eval,lib,tools}` |
| **布局守卫** | 新增的 `check-scripts-layout.mjs`，把 §5 的命名与依赖方向变成可执行判据 |
| **仓库根（REPO）** | 含 `package.json` 的目录；本次由 `repo-root.mjs` 单源提供，不再靠相对层级推 |

---

## 4 目标布局

### 4.1 目录树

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
      md-table.mjs                      # CLI；渲染库在 common/lib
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

### 4.2 命名规则

| 规则 | 判据 |
|---|---|
| 一级目录 | 只能是 `common` 或已登记的 skill 名 |
| 根层文件 | 只允许 `check-all.mjs` |
| 二级目录 | `common` 用 `lib` / `checks` / `doc` / `tools`；skill 级用 `lib` / `checks` / `doc` / `eval`（按需） |
| 文件名 | 小写 kebab-case，`.mjs` 结尾；测试同名加 `.test.mjs` |
| 测试位置 | 与实现同目录，不另建 `test/` |

### 4.3 全量映射

逐文件旧路径 → 新路径见 PRD `mapping.md` §1。spec 不重复 99 行映射；plan 按批次引用该表。

---

## 5 归属判据与决策

### 5.1 四条规则

1. **按判据对象 / 产物归属判，不按「谁在 `npm run check` 里跑」判**：`check-all` 是调度器，不是归属依据。
2. **skill 级优先**：能归一个 skill 的产物 / 流程，就不放 common。
3. **依赖方向单向**：`common` 不得 import `scripts/<skill>`；`scripts/<skill>` 可以 import common；两个 skill 级目录不得互相 import。`tools/**/test/**` 的测试 import 不算归属依据。
4. **lib 与入口分开**：`common/lib` 只放被多处 import 的库；单 skill 的库放 `<skill>/lib`。

### 5.2 关键归属决策

| 对象 | 决策 | 理由 |
|---|---|---|
| `eval/*`（26） | `rule-eval/eval` | 调用方集中在 `skills/rule-eval/**` |
| `lib/*` 的 fact-check / handoff / slots / timing / session / deviations / run-id / report-dirs / stability / rule-eval-state / generator-fingerprint / rule-eval-session / proc-lock / paths / anchor-form / format-spec / obligations | `rule-eval/lib` | 只被 rule-eval 入口 import（`scripts/eval/rule-exec.mjs:10-41`） |
| `lib/*` 的 scan / json / cli / intake / md-table | `common/lib` | 跨 scripts / tools 多处 import |
| `check-plan` / `check-gate-record` / `check-current-plans` / `scope-sweep` | `dev-workflow/checks` | `skills/dev-workflow/**` 的命令与 gate-record 模板 |
| `check-command-layer` / `check-before-after` | `agent-modeling/checks` | 判据对象是 `agents/*.md` 卡面；`tools` 测试 import 不算归属依据 |
| `check-exec-submissions` / `check-machine-paths` / `rule-questions-gate` | `rule-eval/checks` | 判据对象是 rule-eval 的提交账 / 评测资产 / 题库 |
| `check-model-prose` | `common/checks` | 判据对象覆盖 rule / agent / skill 三类模型 |
| `check-skill-criteria` | `common/checks` | 面向所有 skill 的判据数据 |
| `skill-dir` / `check-skill-dir-single-source` | `common/checks` | 技能目录判据单源，被 check-all / tools 测试 / validate.test 消费 |
| `check-markdown-generation` | `common/checks` | docgen 生成侧，跨 rule / agent 生成 |
| `test-skip-allowlist` | `common/checks` | 仓库测试守卫 |
| `doc-name` / `doc-rename` / `doc-migrate-stamps` | `docs-placement/doc` | `skills/docs-placement/SKILL.md:3` |
| `md-table` CLI | `common/doc` | 通用表格 CLI；当前只被 ledger 调用，但语义不绑定 ledger |
| `search` | `common/tools` | 全仓关键词扫描 |
| `check-all` | 根层 | `package.json:5` 的入口 |

### 5.3 边界案例与处理

| 案例 | 处理 |
|---|---|
| `tools/docgen/builders/agents/test/policy-layer-render.test.mjs` import `check-command-layer` | 允许；守卫只检查生产 import；测试 import 不改归属 |
| `check-model-prose` 文档由 modeling-conventions 引用 | 仍归 common；文档引用 ≠ 归属 |
| `check-skill-criteria` 当前数据只有 docs-placement 一份 | 仍归 common；它面向所有 skill 的判据数据 |
| `md-table` 只被 parliament-ledger 调用 | 归 common/doc；若未来确认只有 ledger 用，可降为 `parliament-ledger/doc`（另案） |
| `rules-apply` 既渲染 rule 又被 rule-eval 调用 | 归 rule-eval/eval；当前调用方是 rule-eval 的 G0.5 链路（`skills/rule-eval/SKILL.md:60,95`） |

---

## 6 组件设计

### 6.1 `repo-root.mjs`（新增）

**位置**：`scripts/common/lib/repo-root.mjs`
**目的**：仓库根定位单源，消除「`scripts/<dir>/file.mjs` 上两级」的层级耦合。

**接口**：

| 导出 | 签名 | 说明 |
|---|---|---|
| `findRepoRoot` | `findRepoRoot(startUrl = import.meta.url): string` | 从 `startUrl` 所在目录向上找第一个含 `package.json` 的目录；找不到抛 `Error('找不到仓库根：从 <dir> 向上未发现 package.json')` |
| `REPO` | `string` | 模块加载时用 `findRepoRoot()` 算出的仓库根 |

**约束**：

1. 只允许 `repo-root.mjs` 用目录层级推根；其它脚本 / 测试一律 import `REPO`。
2. 允许的例外：`doc-name.mjs` / `doc-rename.mjs` 若需要「CLI 文件自身目录」求相对路径，可用 `HERE`，但不得用 `HERE/../..` 推仓库根。
3. 跨平台：`fileURLToPath` + `path.resolve`，不手拼盘符。

**验收**：`node --test scripts/common/lib/repo-root.test.mjs` 全绿；`rg -n "resolve\\(HERE, '\\.\\.', '\\.\\.'\\)|join\\(HERE, '\\.\\.', '\\.\\.'" scripts` 除 helper 外 0 命中。

### 6.2 `check-scripts-layout.mjs`（新增）

**位置**：`scripts/common/checks/check-scripts-layout.mjs`
**目的**：把 §4 / §5 的命名与依赖方向变成可执行判据，防止布局回潮。

**CLI**：

```text
node scripts/common/checks/check-scripts-layout.mjs [--root <dir>] [--json]
```

**输出契约**：

| 场景 | stdout 首行 | stderr | exit |
|---|---|---|---|
| 全过 | `scripts-layout ok（N 个文件）` | 空 | 0 |
| 有违规 | `scripts-layout fail（M 处）` | 每行 `[scripts-layout] <code> <path>: <message>` | 1 |
| 用法错 | `scripts-layout usage: ...` | 空 | 2 |
| 空扫描面 | `scripts-layout fail（1 处）` | `[scripts-layout] E_EMPTY ...` | 1 |

`--json` 输出 `{ ok, files, violations: [{ code, path, message }] }`；exit 码与文本模式一致（0/1/2）。`files` 是扫描到的 `.mjs` 数；`ok=false` 当且仅当 `violations` 非空或 `files===0`。**用法错优先文本 usage**：`--json --bogus` 仍打 `scripts-layout usage: ...`、exit 2、stderr 为空；`--json` 只影响成功 / 违规两种运行态。

**检查项**：

| ID | 检查 | 判据 / 违规码 |
|---|---|---|
| L1 | 旧目录不存在 | `scripts/{checks,doc,eval,lib,tools}` 任一存在 → `E_LEGACY` |
| L2 | 一级目录白名单 | 根层只允许 `check-all.mjs`；一级目录只允许 `common` 与 `listSkillDirs(join(root, 'skills'))` 返回的真实 skill 名；根层多文件 → `E_ROOT_FILE`；非真实 skill 名 → `E_OWNER` |
| L3 | 二级功能组白名单 | `common` 只允许 `lib/checks/doc/tools`；skill 级只允许 `lib/checks/doc/eval`；owner 根层不得散落 `.mjs`（必须落入某个功能组）；越界 → `E_GROUP` |
| L4 | 文件命名 | `.mjs` 文件名匹配 `^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.test)?\.mjs$`；不匹配 → `E_NAME` |
| L5 | 依赖方向 | `common` 不得 import `scripts/<skill>`（`E_DEP_COMMON_TO_SKILL`）；skill A 不得 import skill B（`E_DEP_SKILL_TO_SKILL`）；只解析静态 `import ... from` / `export ... from`，动态 `import()` 不在本版 |
| L6 | 根定位单源 | 除 `repo-root.mjs` 外，不得从 `HERE` 或 `dirname(fileURLToPath(import.meta.url))` 起用 `resolve/join` + 至少两个 `'..'` 推仓库根 → `E_ROOT_DERIVE`；数据目录回溯（起点是数据变量，不是 `HERE`/`import.meta.url`）不算 |

**扫描范围**：

- L1–L4 扫 `scripts/**/*.mjs`（含测试，用于路径与命名）；
- L5–L6 只扫非 `*.test.mjs` 的生产文件；
- L6 排除 `repo-root.mjs` 与 `check-scripts-layout.mjs` 自身（自豁免）；
- 空扫描面（`files===0`）→ `E_EMPTY`、exit 1（失能守卫不得报 ok）；
- 空扫描面优先：`files===0` 时只报 `E_EMPTY`，不再叠加 L2/L4 等违规（避免 0 文件仓出现多条噪声）；
- 守卫源码用常量拼旧目录名 / 根推导模式，不写 `scripts/<legacy>/` 字面量，避免自指与 AC-19 误判。

**登记表**：`OWNERS` 不另写名单，取 `common` + `listSkillDirs(join(root, 'skills'))` 的真实 skill 名（单源在 `skill-dir.mjs`；该函数参数是「装技能目录的父目录」，不是仓库根）；`GROUPS` 按 owner 类型（common / skill）定义。新增 skill 只要有 `scripts/<skill>/` 目录即自动进入白名单；新增功能组才需同批改守卫与测试。

**失败面**：

- 读不到文件 → `E_READ`，fail-closed；
- 未知一级目录 / 未知功能组 / 根层多文件 / 文件名不合规 → `E_OWNER` / `E_GROUP` / `E_ROOT_FILE` / `E_NAME`；
- 静态 import 解析不到目标 → 不判违规（可能指向 node_modules / tools），但若目标落在 `scripts/` 内则按 L5 判；
- 测试夹具：`tools/**/test/**` 的 import 不参与 L5（只扫 `scripts/**` 的生产文件）。

**验收**：正例 `scripts-layout ok（N 个文件）` exit 0；负例（临时根造旧目录 / 跨 skill import / common→skill import / 深层推根 / 空扫描面）均 exit 1；`node --test scripts/common/checks/check-scripts-layout.test.mjs` 全绿。

### 6.3 `check-all.mjs` 改动

| 位置 | 改动 |
|---|---|
| import | `./checks/skill-dir.mjs` → `./common/checks/skill-dir.mjs`；`./checks/rule-questions-gate.mjs` → `./rule-eval/checks/rule-questions-gate.mjs`；`./checks/test-skip-allowlist.mjs` → `./common/checks/test-skip-allowlist.mjs`；`./lib/scan.mjs` → `./common/lib/scan.mjs` |
| ① 语法检查 | 从只遍历 `skills/` 扩为 `skills/` + `scripts/`，仍排除 `*.test.mjs`；`skills/` 缺失时保留原失败语义；`scripts/` 缺失不在本版新增失败（由仓库根守卫另行保证） |
| ⑧ | `scripts/checks/check-gate-record.mjs` → `scripts/dev-workflow/checks/check-gate-record.mjs` |
| ⑨ | `scripts/checks/check-skill-criteria.mjs` → `scripts/common/checks/check-skill-criteria.mjs`（`check-all.mjs:558`） |
| ⑨ | `scripts/eval/rule-audit-lite.mjs` → `scripts/rule-eval/eval/rule-audit-lite.mjs`（`check-all.mjs:571`） |
| ⑩ | `scripts/checks/check-machine-paths.mjs` → `scripts/rule-eval/checks/check-machine-paths.mjs` |
| ⑪ | `scripts/eval/rule-questions.mjs` → `scripts/rule-eval/eval/rule-questions.mjs` |
| ⑫ | 新增 `runCheck('scripts-layout', 'common/checks/check-scripts-layout.mjs', /^scripts-layout ok/)`；其余 runCheck 路径按新布局更新；正则必须允许 `ok（N 个文件）` |

**约束**：`check-all` 的段序、输出契约、失败语义不变；只改路径与 ① 的扫描范围。① 段成功仍只打 `① 语法检查通过`（不加计数），AC-12 用语法探针证明覆盖面（见 §9）。

### 6.4 `package.json` 改动

| key | 新命令 |
|---|---|
| `doc:name` | `node scripts/docs-placement/doc/doc-name.mjs --check docs` |
| `doc:rename` | `node scripts/docs-placement/doc/doc-rename.mjs` |
| `doc:migrate` | `node scripts/docs-placement/doc/doc-migrate-stamps.mjs` |
| `doc:sweep` | `node scripts/dev-workflow/checks/scope-sweep.mjs` |
| `gate:record` | `node scripts/dev-workflow/checks/check-gate-record.mjs` |
| `check:plans` | `node scripts/dev-workflow/checks/check-current-plans.mjs` |
| `check:skill-criteria` | `node scripts/common/checks/check-skill-criteria.mjs` |
| `rules:apply` | `node scripts/rule-eval/eval/rules-apply.mjs` |
| `rules:score` | `node scripts/rule-eval/eval/rule-baseline.mjs --check-only --out tmp/score-after` |
| `rules:report` | `node scripts/rule-eval/eval/rule-report.mjs` |
| `rules:clean` | `node scripts/rule-eval/eval/rule-clean.mjs --rule evidence-before-conclusion --all --cache` |
| `rules:clean:apply` | `node scripts/rule-eval/eval/rule-clean.mjs --rule evidence-before-conclusion --all --cache --yes` |
| `check` | `node scripts/check-all.mjs`（不变） |

### 6.5 生成侧与指纹

| 对象 | 处置 |
|---|---|
| `generator-fingerprint.mjs:8-9` | 输入改成 `scripts/rule-eval/eval/rule-questions.mjs` / `rule-baseline.mjs`；文件本身迁到 `scripts/rule-eval/lib/` |
| `generatorSha256` | 搬动与 import 变化必然改指纹；**不掩盖**，按 `skills/rule-eval/SKILL.md:60,95` 的 G0.5 流程：`rule-clean --if-rule-changed --yes` → `rules:apply` → 重签答案键 → `--reopen`，并在 gate-record 记录 |
| `matrix-leaves.md:3` | 重新生成（`node scripts/rule-eval/eval/rule-questions.mjs matrix --rule evidence-before-conclusion`），或同批改字符串；以生成为准 |
| `agents/*.md` / `rules/*.md` | 当前无 `scripts/` 字符串；改 `commands.mjs` 后跑 `agents:check` / `rules:check`，以基线为准 |
| `deviations.json:7` | 历史 `reason` 文本含旧路径，**不改** |

### 6.6 引用同步规则

1. **只改活引用**：`package.json`、`scripts/**`、`skills/**`、`tools/**`、`skilldependencies/**`、生成物；`docs/**` 历史记录不改。
2. **命令串与 import 一起改**：脚本内输出的「下一步命令」也是活引用（`rule-eval-state.mjs:286-307`、`rule-cross.mjs:108-109`、`rule-exec.mjs:1599+`、`rule-eval-status.mjs:87,92`、`rule-questions.mjs:119,374`、`wrap-answer.mjs:195`）。
3. **单源守卫自指要改两处**：`check-skill-dir-single-source.mjs:17-18` 的允许路径 + 测试夹具。
4. **生成物重新生成而不是手改**：优先走生成器；手改只用于没有生成器的历史注记。
5. **旧路径清零判据**：在活目录检索旧路径（见 §9），命中为 0（例外：历史 `deviations.json` 与历史 docs）。

---

## 7 状态与转移

### 7.1 迁移状态

| 状态 | 目录形态 | `check-all` | 守卫 | 出口 |
|---|---|---|---|---|
| S0 基线 | 旧 `checks/doc/eval/lib/tools` | 旧路径全绿 | 未接入 | 开工前 `npm run check` 绿 |
| S1 批 1 后 | common + dev-workflow + agent-modeling 已搬；eval/doc/lib 其余仍在旧位 | 路径逐批更新；仍绿 | 未接入 | 批 1 收口命令全绿 |
| S2 批 2 后 | rule-eval（eval/lib/checks）已搬 | rule-eval 路径更新；仍绿 | 未接入 | 批 2 收口命令全绿，指纹已处理 |
| S3 批 3 后 | docs-placement 已搬；旧目录全清 | 全路径新位；① 覆盖面扩完 | 接入并通过 | `npm run check` + 各专项绿 |
| S4 完成 | 目标树 | 全绿 | 通过 | 交付审计 P0/P1 = 0 |

### 7.2 转移条件

| 转移 | 条件 |
|---|---|
| S0 → S1 | 批 1 的 `git mv` 完成；`package.json` / `check-all` / skills / tools 的批 1 引用改完；`npm run check` 末行 `check 全部通过` |
| S1 → S2 | 批 2 的 rule-eval 搬迁完成；`rules:*`、`check-all` ⑩/⑪、rule-eval 文档、指纹输入改完；`npm run rules:check` / `rules:baseline:check` 绿；指纹按 G0.5 处理 |
| S2 → S3 | 批 3 的 docs-placement 搬迁完成；`doc:*` 改完；旧目录全清；守卫接入 `check-all` 并通过 |
| S3 → S4 | 交付审计 P0/P1 清零；P2 有处置结论 |

### 7.3 回滚

- 每批一个独立 commit；回滚用 `git revert <batch-commit>`，不用 `git reset --hard`。
- 回滚后跑 `npm run check`，末行 `check 全部通过` 才算回滚成功。
- 指纹批次回滚后，`rule-eval-status` 可能报 `rule-changed`（指纹回退但答案键仍为新签）；必须显式记录处置结论（重开轮次或保留已重签账），不手改数据、不静默跳过。

---

## 8 失败面与边界

| 编号 | 失败面 | 期望行为 | 判据 |
|---|---|---|---|
| E-1 | 旧目录未清（`scripts/eval` 等仍存在） | 守卫 exit 1，`E_LEGACY` | `node scripts/common/checks/check-scripts-layout.mjs` 首行 `scripts-layout fail` |
| E-2 | 一级目录不在白名单 | 守卫 exit 1，`E_OWNER` | 同上 |
| E-3 | 功能组不在白名单 | 守卫 exit 1，`E_GROUP` | 同上 |
| E-4 | common import skill 私有 | 守卫 exit 1，`E_DEP_COMMON_TO_SKILL` | 同上 |
| E-5 | skill A import skill B | 守卫 exit 1，`E_DEP_SKILL_TO_SKILL` | 同上 |
| E-6 | 除 `repo-root.mjs` 外用 `'..','..'` 推根 | 守卫 exit 1，`E_ROOT_DERIVE` | 同上 |
| E-7 | `repo-root` 找不到 `package.json` | 抛错，调用方 exit 非 0 | `node --test scripts/common/lib/repo-root.test.mjs` |
| E-8 | 单源守卫自指未改（`check-skill-dir-single-source` 仍指向旧路径） | 守卫/单源检查红 | `node scripts/common/checks/check-skill-dir-single-source.mjs` |
| E-9 | 生成器指纹缺文件 | rule-eval 报 `生成器指纹缺文件` | `node scripts/rule-eval/eval/rule-eval-status.mjs --rule evidence-before-conclusion` |
| E-10 | 生成物漂移（agent 卡 / rule 投影 / matrix-leaves） | `agents:check` / `rules:check` / baseline check 红 | 对应命令 |
| E-11 | 历史 docs 仍含旧路径 | **不算失败**（按 docs-placement 保留） | 只在活目录检索旧路径 |
| E-12 | 测试相对路径未更新 | `node --test` 红 | 全量测试 |
| E-13 | `check-migration-contract.test.mjs` 过时 | **保留并改用 `repo-root`**；不允许「留着不跑」 | 该测试绿，且 `ROOT` 不再用 `'..','..'` 推根 |
| E-14 | 守卫空扫描面（0 个 `.mjs`） | 守卫 exit 1，`E_EMPTY` | 首行 `scripts-layout fail` |

**边界**：

- 守卫只扫 `scripts/**` 的 `.mjs`；不扫 `docs/**`、`skills/**`、`tools/**`。
- L1–L4 含测试；L5–L6 只扫非 `*.test.mjs`；L6 排除 `repo-root.mjs` 与守卫自身。
- 守卫的 L5 只解析静态 import / export；动态 `import()` 不在本版（假设 A-10）。
- L6 只认「从 `HERE` / `dirname(fileURLToPath(import.meta.url))` 起、至少两个 `'..'` 的求根」；数据目录回溯（`resolve(understanding, '..', ...)`）不算。
- 空扫描面（0 个文件）→ `E_EMPTY`、exit 1。
- Windows / POSIX 路径统一转 posix 再比较。

---

## 9 验收判据

> 每条都可观察、可复算；测试用例文件见 §10。行号以迁移前工作区为准，实施时以「文件 + 函数/常量名」为准。

| ID | 判据 | 命令 | 期望 |
|---|---|---|---|
| AC-01 | 全量映射覆盖 `scripts/**/*.mjs` | 人工对账 `mapping.md` + `Get-ChildItem scripts -Recurse -File -Filter *.mjs` | 每个文件恰有一个新路径；无未归属 |
| AC-02 | 旧目录清空 | `Test-Path scripts/checks` 等 | 全部 `False` |
| AC-03 | 目标目录齐 | `Test-Path scripts/common/lib/scan.mjs` 等 | 全部 `True` |
| AC-04 | 公共库测试绿 | `node --test scripts/common/lib/*.test.mjs` | `# fail 0` |
| AC-05 | 公共门禁测试绿 | `node --test scripts/common/checks/*.test.mjs` | `# fail 0` |
| AC-06 | dev-workflow 门禁绿 | `node scripts/dev-workflow/checks/check-gate-record.mjs` | 首行 `tasks N rows R bad 0`；末行 `gate-record ok` |
| AC-07 | agent-modeling 门禁绿 | `node scripts/agent-modeling/checks/check-command-layer.mjs`；`check-before-after.mjs` | `command-layer ok`；`before-after ok（0 处「先改后记」字样）` |
| AC-08 | rule-eval 门禁绿 | `node scripts/rule-eval/checks/check-machine-paths.mjs`；`check-exec-submissions.mjs` | `machine-paths ok（N 个文件）`；`exec-submissions ok（...）` |
| AC-09 | rule-eval 入口测试绿 | `node --test scripts/rule-eval/eval/*.test.mjs`；`node --test scripts/rule-eval/lib/*.test.mjs` | `# fail 0` |
| AC-10 | docs-placement 测试绿 | `npm run doc:name`；`node --test scripts/docs-placement/doc/*.test.mjs` | `命名检查通过（docs）`；`# fail 0` |
| AC-11 | 入口与调度同步 | `npm run check` | 末行 `check 全部通过` |
| AC-12 | ① 段覆盖 scripts | 在 `scripts/common/lib/zz-syntax-probe.mjs` 写入语法错 → `npm run check`；删除探针后复跑 | 前者 exit 1 且 stderr 含 `[语法] ... zz-syntax-probe.mjs`；后者末行 `check 全部通过` |
| AC-13 | 生成侧与基线 | `npm run agents:check`；`npm run agents:baseline:check`；`npm run rules:check`；`npm run rules:baseline:check` | 全部 exit 0 |
| AC-14 | 指纹处理 | `node scripts/rule-eval/eval/rule-eval-status.mjs --rule evidence-before-conclusion` | 不含 `生成器指纹缺文件`；`rule-changed` 按 G0.5 处理并留痕 |
| AC-15 | 守卫正例 | `node scripts/common/checks/check-scripts-layout.mjs` | 首行 `scripts-layout ok（N 个文件）`；exit 0 |
| AC-16 | 守卫负例 | 临时根造旧目录 / 跨 skill import / common→skill / 深层推根 | 均 exit 1，stderr 含对应 `E_*` |
| AC-17 | 根定位单源 | `rg -n -e "resolve\\(HERE, '\\.\\.', '\\.\\.'" -e "resolve\\(dirname\\(fileURLToPath\\(import\\.meta\\.url\\)\\), '\\.\\.', '\\.\\.'" -e "join\\(HERE, '\\.\\.', '\\.\\.'" -e "join\\(dirname\\(fileURLToPath\\(import\\.meta\\.url\\)\\), '\\.\\.', '\\.\\.'" scripts --glob '!**/*.test.mjs'` | 除 `repo-root.mjs` 外 0 命中（至少两个 `'..'`，不误抓 `check-all.mjs:37` 的单层 `'..'`）；守卫 L6 同口径 |
| AC-18 | 批 1 / 2 / 3 回滚 | `git revert <batch-commit>` 后 `npm run check` | 末行 `check 全部通过` |
| AC-19 | 旧路径活引用清零 | 在 `skills/`、`tools/`、`package.json`、`scripts/` 检索 `scripts/(checks|doc|eval|lib|tools)/`，排除 `docs/**`、`**/deviations.json`、`**/*.test.mjs` | 0 命中（负例测试夹具可含旧路径） |
| AC-20 | spec / testcase 绑定 | 人工核五条判据 | 文件存在、独立性声明、五要素与负例比例、spec 外链、开卷清单含两份 |

---

## 10 测试策略

**测什么 / 为什么**：

1. **布局守卫的判别力**：正例通过；旧目录、未知 owner / group、跨 skill import、common→skill import、深层推根、不可读文件、用法错逐项红。为什么：守卫是唯一的防回潮机制，必须证明它不是恒真。
2. **根定位的搬运免疫**：临时根下把模块放到不同深度，`findRepoRoot` 仍返回含 `package.json` 的目录；找不到时抛错。为什么：本次搬迁的核心风险是层级耦合。
3. **入口与调度**：`check-all` 的 import / runCheck / 内联路径全部可解析；① 段扫描 `scripts/`；`npm run check` 全绿。为什么：搬迁后最容易漏的是调度层。
4. **各 skill 的门禁回归**：dev-workflow / agent-modeling / rule-eval / docs-placement 的代表命令输出契约不变。为什么：只搬路径，不改判据。
5. **生成侧与基线**：`agents:check` / `rules:check` / baseline check；`matrix-leaves.md` 生成命令指向新路径；指纹变化被识别并按 G0.5 处理。为什么：生成物与指纹是隐藏引用。
6. **批次与回滚**：三批各自收口；回滚后仍绿。为什么：迁移必须可分段、可回退。
7. **历史边界**：`docs/**` 与 `deviations.json` 的旧路径不参与清零；活目录旧路径为 0。为什么：避免把历史记录误改。

**不测什么**：不改脚本行为，故不新增行为用例；不测 `bak_skill/`；不测 `.session/`。

**测试用例文件**：`docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md`

---

## 11 依据锚

| 结论 | 依据 |
|---|---|
| 现状按技术形态分组 | `docs/devworkflows/20261127094338-evidence-anchor-relocation/gate-record.md:14` |
| eval 全部服务 rule-eval | `skills/rule-eval/SKILL.md:211-236`、`:87`、`:229`、`:231` |
| lib 公私混装 | `scripts/eval/rule-exec.mjs:10-41`；`scripts/tools/search.mjs:13`；`scripts/check-all.mjs:35`；`tools/observation-check/gate-run.mjs:11` |
| checks 混装 | `skills/dev-workflow/SKILL.md:60,62`；`scripts/checks/check-command-layer.mjs:1-2`；`scripts/checks/check-exec-submissions.mjs:2`；`skills/modeling-conventions/SKILL.md:27`；`scripts/checks/check-skill-criteria.mjs:2`；`scripts/check-all.mjs:650-656` |
| doc 混装 | `skills/docs-placement/SKILL.md:3`；`skills/parliament-ledger/SKILL.md:21` |
| package.json 旧路径 | `package.json:6-11,13,25,28-31` |
| check-all 旧路径 / ① 范围 | `scripts/check-all.mjs:13-14,34-35,57,522,583,603,650-656` |
| check-all 两处硬编码 | `scripts/check-all.mjs:527,558,571` |
| 迁移契约测试 | `scripts/checks/check-migration-contract.test.mjs:13-14` |
| 数据目录回溯样例 | `scripts/eval/rule-run.mjs:32`；`scripts/eval/rule-exec.mjs:56` |
| 技能名单单源 | `scripts/checks/skill-dir.mjs:44` |
| rule-eval 文档中的 handoff / 库引用 | `skills/rule-eval/SKILL.md:65,79` |
| 指纹输入 | `scripts/lib/generator-fingerprint.mjs:8-9` |
| 根层级耦合 | `scripts/lib/paths.mjs:7-8`；`rg -n "fileURLToPath\(import\.meta\.url\)" scripts`（53 行命中） |
| 单源守卫自指 | `scripts/checks/check-current-plans.mjs:25`；`scripts/checks/check-skill-dir-single-source.mjs:17-18` |
| markdown 生成豁免表 | `scripts/checks/check-markdown-generation.mjs:26,36-39,45,48-49` |
| tools 引用 | `tools/observation-check/gate-run.mjs:11`；`tools/docgen/builders/agents/check-quotes.mjs:10`；`tools/docgen/builders/agents/test/dev-workflow-registry.test.mjs:10`；`tools/docgen/builders/agents/test/policy-layer-render.test.mjs:6`；`tools/docgen/builders/agents/policy/definitions/commands.mjs:10`；`tools/docgen/builders/agents/test/support/dev-workflow-checks.mjs:126-128`；`tools/docgen/builders/agents/test/dev-workflow-files.test.mjs:136,321,336-338` |
| skilldependencies 引用 | `skilldependencies/validate.test.mjs:8` |
| matrix-leaves 生成命令 | `tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/matrix-leaves.md:3` |
| 历史记录不改 | `skills/docs-placement/SKILL.md:29` |

---

## 12 依赖与风险

### 12.1 依赖

| 依赖 | 说明 |
|---|---|
| Node >= 22 | `package.json:38-40`；使用原生 ESM、`node --test` |
| 零外部依赖 | 不引入第三方包 |
| `tools/docgen` 生成器 | 生成 org / rule 投影；本次只改命令串与重新生成 |
| `scs` 公共 CLI | `check-all` ⑨ / observable 段使用；本次不动 |

### 12.2 风险

| 编号 | 风险 | 处置 |
|---|---|---|
| R-1 | 指纹变化导致 rule-eval 误判 | 按 G0.5 重签并留痕；不静默覆盖 |
| R-2 | 生成物 / 基线漂移 | 重新生成；`agents:check` / `rules:check` / baseline check 钉住 |
| R-3 | 历史 docs 旧路径仍在 | 明确「活引用 vs 历史记录」；只清零活目录 |
| R-4 | 单源守卫自指 | 同批改脚本与测试夹具 |
| R-5 | 测试相对路径 | 统一 `repo-root.mjs`；全量测试 |
| R-6 | ① 段扩到 scripts 暴露存量语法错误 | 先全量 `node --check`；有错先修 |
| R-7 | `check-migration-contract.test.mjs` 过时 | 保留并改用 `repo-root`；跑绿后不删覆盖 |

---

## 13 显式假设

| 编号 | 假设 | 状态 |
|---|---|---|
| A-1 | 项目级工具采用 `scripts/<skill>/<group>/`，不搬进 `skills/<skill>/scripts/` | 已与 PRD 一致 |
| A-2 | `check-all` 是调度器，不构成 common 归属依据 | 已与 PRD 一致 |
| A-3 | `tools/**/test/**` 的 import 不定义归属 | 本文决策，待用户确认 |
| A-4 | `md-table` CLI 归 `common/doc` | 本文决策，待用户确认 |
| A-5 | `check-command-layer` / `check-before-after` 归 `agent-modeling/checks` | 本文决策，待用户确认 |
| A-6 | `rules-apply` 归 `rule-eval/eval` | 本文决策，待用户确认 |
| A-7 | `.session/` 不纳入迁移 | 用户裁定 U-2 |
| A-8 | `docs/**` 历史记录不改 | `docs-placement` 规则 |
| A-9 | `repo-root` 向上找 `package.json`，不用固定层级 | 本文决策，待用户确认 |
| A-10 | 守卫只解析静态 import / export，动态 `import()` 不在本版 | 本文决策，待用户确认 |
| A-11 | `check-all` ① 段扩到 `scripts/`，排除 `*.test.mjs` | 本文决策，待用户确认 |
| A-12 | 布局守卫在批 3 接入（前两批旧目录未清，守卫无法恒绿） | 本文决策，待用户确认 |
| A-13 | `OWNERS` 取 `common` + `listSkillDirs` 真实 skill 名，不另写技能名单 | 本文决策，待用户确认 |
| A-14 | L5/L6 排除 `*.test.mjs`；L6 自豁免守卫自身；守卫源码不写旧路径字面量 | 本文决策，待用户确认 |
| A-15 | 空扫描面（0 文件）判红，`E_EMPTY` | 本文决策，待用户确认 |
| A-16 | `check-migration-contract.test.mjs` 保留并改用 `repo-root` | 本文决策，待用户确认 |
| A-17 | AC-12 用 `scripts/` 语法探针证明覆盖面，不要求 ① 输出计数 | 本文决策，待用户确认 |

---

## 14 与 PRD 的差异 / 决策记录

| 编号 | 差异 | 说明 |
|---|---|---|
| D-1 | PRD 的 F-15 守卫在批 3 接入 | PRD 未写批次；spec 明确顺序，避免中间态恒红 |
| D-2 | PRD 的 F-13 ① 段扩展在批 1 做 | 与批 1 的路径同步同批，早暴露语法错 |
| D-3 | `check-migration-contract.test.mjs` 保留并改用 `repo-root` | 它仍在防「旧脚本复活」；搬后 `ROOT` 改用 `repo-root`，不删除覆盖 |
| D-4 | `md-table` 归 common/doc | 与 PRD §4.3 一致；若用户推翻，改为 `parliament-ledger/doc` |
| D-5 | 守卫的 L6 只查文本模式 | 本版不做 AST；动态 import 与计算路径不查（假设 A-10） |
| D-6 | `OWNERS` 改为 `common` + `listSkillDirs` 动态集合 | 消除与 `skill-dir.mjs` 的双源（G10） |
| D-7 | AC-12 改为语法探针 | ① 段无计数，「扫描数大于迁移前」不可观察（G12） |
| D-8 | AC-17 改为 `HERE` / `import.meta.url` 锚定的宽式检索 | 窄模式漏检 `dirname(fileURLToPath(...))`（G3） |

---

## 15 附录：文件变更摘要

逐文件映射见 PRD `mapping.md` §1。按目标组汇总：

| 目标组 | 来源 | 文件数（含测试） |
|---|---|---|
| `scripts/common/lib` | `scripts/lib` 的 5 个公共库 + 2 个测试 + 新增 2 个 | 9 |
| `scripts/common/checks` | `scripts/checks` 的 12 个跨 skill / 仓库级文件 + 新增 2 个 | 14 |
| `scripts/common/doc` | `scripts/doc/md-table.mjs` + 测试 | 2 |
| `scripts/common/tools` | `scripts/tools/search.mjs` + 测试 | 2 |
| `scripts/dev-workflow/checks` | `scripts/checks` 的 4 个门禁 + 4 个测试 | 8 |
| `scripts/agent-modeling/checks` | `scripts/checks` 的 2 个门禁 | 2 |
| `scripts/rule-eval/checks` | `scripts/checks` 的 3 个门禁 + 3 个测试 | 6 |
| `scripts/rule-eval/eval` | `scripts/eval` 的 26 个文件 | 26 |
| `scripts/rule-eval/lib` | `scripts/lib` 的 27 个私有库 + 测试 | 27 |
| `scripts/docs-placement/doc` | `scripts/doc` 的 3 个工具 + 3 个测试 | 6 |
| 根层 | `scripts/check-all.mjs` | 1 |

> 计数口径：`Get-ChildItem scripts -Recurse -File -Filter *.mjs` 共 99 个；`check-all.mjs` 不动，其余 98 个搬迁；新增 5 个（`repo-root.mjs` + 测试、`check-scripts-layout.mjs` + 测试、`stamp-dir-name.mjs`——该文件为实现阶段因 L5 禁 skill 间 import 而新增，见 gate-record 偏差记录）。
