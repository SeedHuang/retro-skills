# retro-skills 分层与共享库改造（PRD）

> **状态**：草案（待评审）
> **创建**：2026-11-27 19:25:22
> **来源**：本轮对话（用户与主 agent，2026-11-27）；用户明确「成本不是问题」，目标是「各司其职、方便扩展」。
> **适用范围**：`d:\Seed\retro-skills`、`d:\Seed\skill-common-script`（scs）、`d:\Seed\retro-skills-utils`（新建共享库）、`d:\Seed\agent-assets-sync`（aas）。
> **回答目标**：记录本次改造的全部决策、目标架构、工作分解、验收判据与待决事项，作为后续 spec / plan 的唯一需求入口。
> **不适用**：具体代码实现、测试用例、逐文件迁移映射（另起 spec / plan）；不改 rule / agent 正文语义；不迁移 `.session/`。
> **与在途 PRD 的关系**：本 PRD 取代 `docs/prd/20261127114835-scripts-ownership-regroup/index.md` 的目录口径（原方案把仓库专用脚本放 `scripts/<skill>/`）。原 PRD 保留为历史，不删改。

---

## 0 已裁结论

### 0.1 用户已裁（本轮对话）

| 编号 | 决定 | 备注 |
|---|---|---|
| U-1 | 成本不是问题；核心目标是各司其职、方便后续扩展 | 本轮对话原话 |
| U-2 | TS 项目；共享库支持 ESM，按需引入 | 用户建议 `retro-skills-utils` 用 TS |
| U-3 | 只有「项目自身运行需要（不依赖任何 skill）且其他项目或 skill 也需要」的 JS 才抽到 `retro-skills-utils` | A+B 判据，见 §4.1 |
| U-4 | 没有 skill 时，项目脚本必须仍能独立运行 | 项目脚本是 retro-skills 的一等能力，不是 skill 附属品 |
| U-5 | `tools/` 不符合语义，应转成 `src/` | 不能只改名，需拆代码 / 数据 |
| U-6 | 整个函数式 Markdown 渲染层都是通用库（Antd 式），不只表格 | `docgen/render` 全量下沉 |
| U-7 | `md-table` 与 `docgen/render` 不是二选一；现状 `md-table` 是 `docgen/render` 的适配层 | 方向见 §4.3 |
| U-8 | `dev-workflow` 是通用技能，不应绑定 retro-skills | 当前实现有耦合，需解耦 |
| U-9 | `timing.mjs` 不是取当前时间的工具；取时间统一走 `scs time` | 见 §4.5 |
| U-10 | 共享库先做骨架，按「已有第二消费方」逐步搬，不一次全抽 | 见 §5 分期 |
| U-11 | 抽取完成后由用户把 `retro-skills-utils` 发布为 npm 包；本项目开发期先用本地引用把功能调通 | 本地 `file:` 接线，见 §5 P1-5 |

### 0.2 本 PRD 确立的口径

| 编号 | 口径 |
|---|---|
| D-1 | 分层：`retro-skills-utils`（共享库） / `scs`（跨仓 CLI） / `retro-skills/src`（项目功能） / `retro-skills/data`（模型数据） / `retro-skills/output`（生成物） / `retro-skills/scripts`（开发期与 CI） / `retro-skills/skills`（可分发技能资产） |
| D-2 | 抽取判据 = A（项目自身需要） + B（其他项目或 skill 也需要），两条同时成立才进共享库 |
| D-3 | 依赖方向：lib 不依赖 retro-skills / scs；scs 不依赖 retro-skills；skill 可调项目 CLI，项目 CLI 不 import skill；skill A 不 import skill B |
| D-4 | 共享库只放函数：不放 CLI、不放项目默认值、不放顶层副作用；`sideEffects: false` + 子路径导出 |
| D-5 | 项目脚本必须独立：有 CLI / npm 入口，`--root` / `--dir` 参数化，不依赖 `skills/` 作为运行时输入 |
| D-6 | 迁移期保留薄 re-export 兼容层，行为、退出码、输出字面串不变；兼容层在下一阶段删除 |
| D-7 | 共享库开发期用 `file:../retro-skills-utils` 本地引用；用户发布 npm 后只改依赖版本号，不改业务 import；包名与子路径保持稳定 |

---

## 1 背景与问题

当前仓存在四类混住，导致「新增东西不知道放哪、搬动一次要全仓 grep」：

1. **`scripts/` 按技术形态分组**（checks / doc / eval / lib / tools），不表达归属；单 skill 私有代码与仓库级守卫混住。
2. **`tools/` 混代码与数据**：`tools/docgen/builders/**` 是代码，`tools/docgen/models/**/jsons/**` 是模型数据，`tools/scope-sweep/*.json` 是配置，`tools/**/test/**` 是测试。
3. **skill 与项目工具混住**：`skills/agent-modeling/scripts/` 下的 render / verify 依赖 `tools/docgen`，拷走即断；`dev-workflow` 的 SKILL.md 直接调 `scripts/dev-workflow/checks/**`。
4. **跨仓重复**：`fenceMask` 在 retro-skills 与 scs 各有多份实现；`readJson`、`atomicWrite`、`parseArgs` 在仓内多处复制。

结果：
- 新增脚本只能按「它像什么」猜目录；
- `common` 被单 skill 私有代码稀释；
- skill 被复制到别的项目后，命令串与相对路径断裂；
- 改一处口径要全仓搜索，回归风险高。

### 1.1 同类问题清单（本轮扫描）

不只 `scs`，项目脚本同样缺自描述。取数（cwd = 仓根）：

| 扫描项 | 命令 | 结果 |
|---|---|---|
| skill 文档里的 `node scripts/` | `rg -c "node scripts/" skills -g "*.md"` | 50 处，跨 13 个文件 |
| skill 文档里的 `scs` 命令 | `rg -c "scs [a-z]" skills -g "*.md"` | 41 处，跨 12 个文件 |
| `scripts/` 里有 `--help` 的文件 | `rg -l -- "--help" scripts` | 3 个：`doc-name.mjs` / `doc-migrate-stamps.mjs` / `doc-rename.mjs` |
| `tools/` 里有 `--help` 的文件 | `rg -l -- "--help" tools` | 0 个 |
| `scripts/` 里有 `--json` 的文件 | `rg -l -- "--json" scripts` | 16 个（含测试与检查器，未区分 skill-facing） |

结论：

1. **skill 文档在替代 CLI 做参数说明**：13 个文件里有 50 处 `node scripts/...`，其中 `rule-eval/SKILL.md` 单文件就有 27 处。
2. **多数项目脚本没有 `--help`**：`scripts/` 只有 docs-placement 的三个脚本有；`tools/` 下 0 个。
3. **有 `--json` 不等于有契约**：16 个命中里有测试与检查器，真正面向 skill 的命令未统一信封。
4. **scs 的 help 只覆盖参数**：没有每命令 `returns` / `exitCodes` / `--json`（见 §6 #17）。

这不是单个脚本的问题，是**命令契约没有单一源**的系统性问题。

---

## 2 目标与非目标

### 2.1 目标

1. **建立 `retro-skills-utils`**：TS + ESM + 子路径导出 + `sideEffects: false`，可按需引入；先承载 Markdown 组件库与已确认的通用工具。
2. **建立 `scs` 注册表与三级 help**：group / function / 参数与返回值说明；固定参数调用；机器可读 `--json`；非 TTY 不弹交互。
3. **retro-skills 转 TS**：`src/` 放项目功能，`data/` 放模型数据，`output/` 放生成物；`scripts/` 保留 mjs 作为开发期与 CI 入口。
4. **skills 只放可分发资产**：项目工具回到 `src/` 或 `scripts/`，不再伪装成技能私有脚本。
5. **dev-workflow 解耦**：通用流程留在技能，项目策略改配置，机械检查可独立运行。
6. **agents / rules 产物化**：由 docgen 生成到 `output/`，并决定是否入 git；同步改 aas 源路径。
7. **行为不变**：除显式约定的命令串与路径变化外，脚本判据、退出码、输出字面串保持不变。

### 2.2 非目标

| 非目标 | 理由 |
|---|---|
| 不改 rule / agent 正文语义 | 本次只改落点与调用方式 |
| 不重新设计 docgen 模型 | 模型与渲染逻辑另案 |
| 不迁移 `.session/` | 过程账不进 git，不参与本次布局 |
| 不动 `bak_skill/` | 归档技能不参与日常路径 |
| 不重写历史 `docs/**` 结论 | 历史由 git 承担，只同步活引用 |
| 本次不执行 npm 发布 | 发布由用户在抽取完成后自行执行；开发期先用本地 `file:` 引用调通 |
| 不一次性搬完所有脚本 | 按 A+B 判据逐步搬，见 §5 |

---

## 3 目标架构

```text
retro-skills-utils/            # 新建共享库（TS / ESM / 按需引入）
  src/markdown/
    rows.ts                    # splitRow / escapeCell / fenceMask / parseTableRows
    table.ts                   # table / toLines / tableLines / renderTableLines
    blocks.ts                  # h1 / h2 / h3 / para / notes / bullets / ordered / blank / raw
                               # renderBlocks / renderDocument / md()
    inline.ts                  # text / bold / italic / inlineCode / link / code / hr
    errors.ts                  # RenderError
  src/fs/
    json.ts                    # readJson / readJsonIf / readJsonSafe / writeJson
    atomic-write.ts            # writeFileAtomic
    scan.ts                    # walkFiles / grepFiles / readTextFile / toPosix（参数化后）
  src/text/
    normalize.ts               # stripBom / toLf / normalizeText
  src/cli/
    args.ts                    # fail / need / parseFlags / parseJsonFlag / isMainModule
  src/diff/
    compare.ts                 # compareBuffers / diffSet
  src/intake/                  # 结构化输入（待第二消费方确认）
  src/repo/root.ts             # findRepoRoot（只导出函数，不导出 REPO）

retro-skills/
  src/                         # 项目自身功能（TS）
    docgen/                    # builders / infra / render / models 的代码部分
    execution-matrix/
    review-ledger/
    observation-check/
    eval-repro/
    scope-sweep/               # 扫描引擎；配置仍在 data/
  data/                        # 模型数据与配置
    docgen/models/**/jsons/
    docgen/models/**/evals/
    docgen/models/**/golden/
    docgen/models/**/vocab/
    scope-sweep/keywords.json
    scope-sweep/baseline.json
  output/                      # 生成物：agents/、rules/
  scripts/                     # 开发期 / CI 入口（mjs）
  skills/                      # 只放可分发技能资产
  docs/                        # PRD / spec / plan / 账本

skill-common-script/           # scs（跨仓 CLI）
  src/registry.ts              # group / function / 参数 / 返回值 / 退出码 / 示例
  src/<group>/                 # common 或真实 skill 名
  src/commands/                # 现有命令：time / ledger / check / eval / help

agent-assets-sync/             # aas：安装与 symlink/junction
```

---

## 4 判定规则

### 4.1 共享库抽取判据（A+B）

| | 只服务 retro-skills | retro-skills + 其他项目或 skill |
|---|---|---|
| **无 skill 可独立运行** | 留 retro-skills | **进 `retro-skills-utils`** |
| **必须依赖 skill 才能跑** | 留 skill 内，或改造成独立 CLI | 先改造成独立 CLI，再进 lib |

- A = 项目自身运行需要（不依赖任何 skill）。
- B = 其他项目或 skill 也需要。
- 只有 A+B 同时成立才抽；只 A 留在 retro-skills；只 B 留在 skill 或 scs。

### 4.2 依赖方向

1. `retro-skills-utils` 不得 import retro-skills 或 scs。
2. `scs` 不得 import retro-skills。
3. `skills/<name>` 可以调用项目 CLI，但项目 CLI 不得 import skill。
4. skill A 不得 import skill B 的私有脚本。
5. common 层不得反向 import 某个 skill 的私有库。

### 4.3 `md-table` 与 `docgen/render` 的方向

现状：`md-table` 是 `docgen/render` 的薄适配层，不是独立实现。

- `tools/docgen/render/index.mjs` 是表格与块渲染的核心；
- `scripts/common/lib/md-table.mjs` 只做 `sep: 'spaced'` + `RenderError → IntakeError`；
- `scripts/common/doc/md-table.mjs` 是 CLI 外壳。

目标：

1. 把 `docgen/render` 的整套 Markdown 渲染能力下沉到 `retro-skills-utils/markdown`；
2. `docgen/render/index.mjs` 迁移期改为 re-export，之后删除；
3. `md-table` 适配层保留在 retro-skills，改为从 lib 取核心；
4. `md-table` CLI 保持不变。

### 4.4 项目脚本独立运行契约

每个留在 retro-skills 的项目脚本必须满足：

1. 有稳定入口：`npm run <name>` 或 `node <path>`；
2. 不依赖 `skills/` 目录作为运行时输入；
3. 路径由 `--root` / `--dir` / `--config` 传入，默认值只指向本仓；
4. 不装任何 skill、只 `npm install` 的仓库也能跑通。

### 4.5 时间能力

- 取当前时间统一走 `scs time`，不在共享库另造时钟。
- `timing.mjs` 不是时钟，是计时记录与时长计算：
  - 通用纯函数可进 lib：`durationMsOf`、`unionMs`、`safe`（文件名安全化）；
  - 文件型 API 留 retro-skills：`stampStart`、`stampInterval`、`timingFileFor`（绑定 rule-eval 目录）。
- 建议增强 `scs time`：`--datetime` / `--iso` / `--json`，覆盖 skill 需要的 `YYYY-MM-DD HH:MM:SS` 形态。

### 4.6 共享库硬边界

共享库只放函数：

- 不放 CLI、不放 `process.argv` / `process.exit`；
- 不放项目默认值（`docs/devworkflows`、`tools/scope-sweep`、`npm run check` 等）；
- 不放顶层副作用（不导出 `REPO` 常量、不在 import 时读盘）；
- 每条 API 必须有真实消费方；
- `sideEffects: false`，子路径导出，命名导出优先。

### 4.7 本地引用与 npm 切换

**开发期（本项目）**

1. `retro-skills/package.json` 与 `skill-common-script/package.json` 加：
   `"retro-skills-utils": "file:../retro-skills-utils"`。
2. 共享库 `package.json` 加 `"prepare": "npm run build"`，保证 `npm install` 后 `dist/` 存在。
3. 消费方一律按包名 import（如 `retro-skills-utils/markdown/blocks`），不写相对路径。
4. 若本地 `dist/` 可能过期：消费方在 `precheck` / `pretest` 先跑共享库 build，或在 README 写明执行顺序。

**发布后（用户执行）**

1. 只把依赖值从 `file:../retro-skills-utils` 改为版本号（如 `^0.1.0`）；业务 import 不变。
2. `exports` 的子路径是公开契约：新增能力用新子路径，不改旧路径语义。
3. CI 在发布前需同时 checkout 两个仓（或用 `file:` + build）；发布后改为从 npm 安装。

### 4.8 CLI 自描述契约

**原则**：CLI 的接口定义在代码里只有一份；help、`--json` 描述、skill 文档都从这份定义投影，不手写第二份。

每个可被 skill 调用的命令必须声明：

| 字段 | 内容 |
|---|---|
| `group` / `name` | 稳定标识；group = `common` 或真实 skill 名 |
| `description` | 一句话用途 |
| `params` | 名称 / 类型 / 必填 / 默认值 / 可选值 / 说明 |
| `returns` | 类型（text / markdown / json）、schema、示例 |
| `exitCodes` | 0 / 1 / 2 及命令特有码的含义 |
| `examples` | 最小可运行示例 |
| `sideEffects` | read / write；写操作必须显式标注 |

对外三个入口：

```bash
scs list --json                     # 发现：有哪些 group / function
scs help <group> <func>             # 人读：参数、返回、退出码、示例
scs help <group> <func> --json      # 机读：同一份 spec
```

运行期返回统一用 `--json` 信封：

```json
{ "ok": true, "code": "OK", "data": {}, "warnings": [] }
```

```json
{ "ok": false, "code": "CHECK_FAILED", "errors": [{ "path": "x", "message": "..." }] }
```

- stdout 只放数据；stderr 放诊断；
- 退出码表达粗粒度状态（0 成功 / 1 判定红 / 2 用法或输入错），细粒度看 `code`；
- skill 不得解析人读文本，必须读 `ok` / `code` / `data`。

**Skill 侧写法**：

- SKILL.md 只写「什么时候调用、调用哪个命令、前置条件、结果怎么用」；
- 参数表与返回值不抄进 SKILL.md，写「参数与返回值以 `scs help <group> <func>` 为准」；
- 需要确定性解析时，调用 `--json` 并按信封处理。

**门禁**：

- 每个注册命令必须有 `params` / `returns` / `exitCodes` / `examples`，缺一 `scs doctor` 红；
- `scs help --json` 与人读输出有快照测试；
- 可选：`scs check skills` 增加一条「SKILL.md 不得复制 CLI 参数表」的检查。

### 4.9 项目命令自描述

跨仓命令走 `scs` registry；项目命令（`scripts/` 或 `src/` 下的 CLI）也必须自描述，否则 skill 只能继续抄参数。

两类命令，同一套契约：

| 类型 | 入口 | 自描述方式 |
|---|---|---|
| 跨仓命令 | `scs <group> <func>` | `scs help <group> <func>` / `--json` |
| 项目命令 | `node scripts/<owner>/<cmd>.mjs` 或 `npm run <name>` | `<cmd> --help` / `--json` |

共享能力放 `retro-skills-utils/cli`：

- `CommandSpec`：params / returns / exitCodes / examples / sideEffects；
- `renderHelp(spec)`：人读 help；
- `envelope`：`{ ok, code, data, warnings }`；
- `runCli(spec, handler)`：统一处理 `--help`、`--json`、退出码。

这样项目命令不需要各自手写 usage；`--help` 与 `--json` 从 spec 生成。skill 只写：

```text
参数与返回值以 `node <cmd> --help` 为准；需要机读时加 `--json`。
```

**范围**：只改 skill 文档实际调用到的命令；内部构建工具与纯库函数不要求 `--help`。

---

## 5 工作分解

### P0 冻结口径与映射

| 任务 | 产出 | 验收 |
|---|---|---|
| P0-1 标记在途 PRD 被取代 | 本 PRD §10；原 PRD 状态不改历史 | 口径唯一 |
| P0-2 全量 inventory | 每个 `.mjs` / `.ts` 的「现位置 → 目标位置 → 归属层 → 是否进 lib」 | 无「待定」 |
| P0-3 冻结三个待决 | `output/` 是否入 git；`scs sync` 与 aas 的归属；lib 分发方式 | 有书面结论 |
| P0-4 迁移映射表 | 旧路径 → 新路径；旧命令 → 新命令 | 覆盖所有活引用 |

### P1 `retro-skills-utils` 骨架

| 任务 | 产出 | 验收 |
|---|---|---|
| P1-1 工程骨架 | `package.json`（`type: module`、`sideEffects: false`、`exports`、`files`）、`tsconfig`、`vitest` | `npm run build` 出 `dist`；`npm test` 绿 |
| P1-2 导出设计 | 子路径导出；`types` 在 `import` 前；`./package.json` 导出 | Node 与 TS 都能解析 |
| P1-3 防回潮 | 禁止项目字面量（`docs/`、`tools/`、`scripts/`、`.session` 等）；禁止顶层副作用 | 两条测试红/绿可演示 |
| P1-4 README | 安装、导入示例、版本策略 | 可独立读懂 |
| P1-5 本地引用接线 | `retro-skills/package.json` 加 `"retro-skills-utils": "file:../retro-skills-utils"`；`npm install` 后按子路径 import 跑通一个真实调用 | 本地引用调通；发布后只改版本号即可切换 |

### P2 抽取第一批（A+B 已满足或仓内已重复）

| 任务 | 内容 | 验收 |
|---|---|---|
| P2-1 Markdown 全套 | `markdown/rows`、`table`、`blocks`、`inline`、`errors` | 现有渲染输出逐字节不变 |
| P2-2 `fs/json` | `readJson` / `readJsonIf` / `readJsonSafe` / `writeJson` | 两边重复实现删除 |
| P2-3 `fs/atomic-write` | `writeFileAtomic` | 仓内三份实现收敛 |
| P2-4 `text/normalize` | `stripBom` / `toLf` / `normalizeText` | 多处 BOM/CRLF 归一收敛 |
| P2-5 `cli/args` | `fail` / `need` / `parseFlags` / `parseJsonFlag` / `isMainModule` | 本地 `parseArgs` 收敛或保留为薄封装 |
| P2-6 `diff` | `compareBuffers` / `diffSet` | 现有测试迁移 |
| P2-7 消费方切换 | retro-skills 改 import；保留薄 re-export | `npm run check` 绿 |

### P3 `scs` 注册表与 help

| 任务 | 内容 | 验收 |
|---|---|---|
| P3-1 `registry.ts` | 每个 function 声明 group / name / description / params / returns / exitCodes / examples | 单一源 |
| P3-2 三级查看 | `scs list` / `scs list <group>` / `scs help <group> <func>` / `--json` | 输出稳定，有快照测试 |
| P3-3 调用契约 | `scs <group> <function> [args]`；group = `common` 或真实 skill 名 | 与布局守卫同口径 |
| P3-4 非交互 | 只有 TTY 且零参数才允许交互选择；否则打印列表 | agent 环境不挂起 |
| P3-5 版本契约 | `scs version --json`；skill 声明所需最低版本 | 版本不匹配有明确报错 |
| P3-6 迁移跨仓命令 | 现有 `check` / `ledger` / `eval` / `time` 保持；按 group 归位 | 旧命令不破坏 |
| P3-7 自描述完整性 | 每个命令必须有 `params` / `returns` / `exitCodes` / `examples`；`scs doctor` 校验 | 缺字段即红 |
| P3-8 运行期 JSON 信封 | 所有 skill-facing 命令支持 `--json`：`{ ok, code, data, warnings }` | skill 不解析人读文本 |
| P3-9 Skill 文档契约 | SKILL.md 只写调用时机与结果用法；参数/返回值指向 `scs help` | 不再复制参数表 |

### P3B 项目命令自描述收口

| 任务 | 内容 | 验收 |
|---|---|---|
| P3B-1 清单 | 从 skill 文档提取所有被调用的项目命令；标注 `skill-facing` / `build-only` | 每个命令有分类 |
| P3B-2 共享 CLI | `retro-skills-utils/cli` 提供 `CommandSpec` / `renderHelp` / `envelope` / `runCli` | 单个试点命令跑通 |
| P3B-3 加 `--help` | 所有 skill-facing 项目命令支持 `--help`，exit 0，无副作用 | 逐个命令可查 |
| P3B-4 加 `--json` | 返回数据的命令支持 `--json` 信封 | 输出稳定 |
| P3B-5 改 skill 文档 | 删除参数表与长用法块；保留调用时机 + 一条命令 + help 指针 | 13 个文件全部替换 |
| P3B-6 门禁 | `check-cli-help`：skill 文档不得复制参数表；skill-facing 命令必须有 `--help` | 新违规红 |
| P3B-7 快照测试 | 每个命令的 `--help` 首行与 `--json` schema 快照 | 变更可见 |

### P4 retro-skills 转 TS 与 `src/` / `data/`

| 任务 | 内容 | 验收 |
|---|---|---|
| P4-1 tsconfig | `src/` 只收 TS；`scripts/` 保持 mjs 并排除 | 类型检查通过；**已由 `docs/prd/20261128164043-retro-skills-typescript/index.md` 承接并落地（2026-11-28，`src/` 178 个 `.ts` / 0 个 `.mjs`）** |
| P4-2 `tools/` 拆分 | 代码 → `src/`；数据 → `data/`；测试随代码 | 无数据落在 `src/` |
| P4-3 引用同步 | `package.json`、skills、内部 import、测试夹具、指纹 | 旧 `tools/` 活引用清零 |
| P4-4 兼容层 | `tools/` 保留薄 re-export 一个周期 | 迁移期不破坏 |
| P4-5 删除旧目录 | 兼容期结束后删除 | `npm run check` 绿 |

### P5 dev-workflow 解耦

| 任务 | 内容 | 验收 |
|---|---|---|
| P5-1 参数化 | `check-gate-record` 加 `--root` / `--records-dir` / `--template`；`scope-sweep` 加 `--root`；阈值与角色名改配置 | 参数可覆盖全部默认值 |
| P5-2 项目配置 | `.dev-workflow.json`：records 目录、角色名、limits、scope 配置、review 目录、check 命令 | 配置文件是唯一项目策略源 |
| P5-3 工具下沉 | `splitRow` / `fenceMask` / `markdown` 从 lib 取；删除仓内副本 | 无跨仓 import 断点 |
| P5-4 脚本归属 | 通用检查随技能走或进 scs；retro-skills 只留配置与薄包装 | 拷到空项目 + 配置可跑 |
| P5-5 命令串更新 | `SKILL.md` / `references/` 改新命令 | 无旧 `node scripts/dev-workflow/...` |

### P6 `output/` 与 agents / rules

| 任务 | 内容 | 验收 |
|---|---|---|
| P6-1 docgen 写 `output/` | 生成目标从 `agents/` / `rules/` 改为 `output/agents` / `output/rules` | 生成结果一致 |
| P6-2 aas 源同步 | `sync.config.json` 的源路径改 `output/`（或按待决策略） | `aas sync` 通过 |
| P6-3 生成前置门 | `npm run check` 前自动生成，或 CI 先生成 | fresh clone 可跑 |
| P6-4 git 策略 | 按 P0-3 决定 tracked / ignored；ignored 时补 CI 产物校验 | 评审抓手不丢 |

### P7 skills 清理

| 任务 | 内容 | 验收 |
|---|---|---|
| P7-1 移除项目工具 | `skills/agent-modeling/scripts/` 迁到 `src/agent-modeling` 或 `scripts/agent-modeling/` | skill 内不再有依赖仓内引擎的脚本 |
| P7-2 更新 SKILL.md | 命令改 `scs` 或项目 CLI；写明所需 scs 版本 | 无相对 `scripts/` 断链 |
| P7-3 分发检查 | 技能拷贝到空目录后仍能按文档运行（或明确依赖 scs） | 拷走测试通过 |
| P7-4 技能体检 | `scs check skills` | 0 findings |

### P8 验收

| 项 | 判据 |
|---|---|
| 全仓 | `npm run check` 末行 `check 全部通过`，exit 0 |
| 共享库 | `npm run build`、`npm test`、两条防回潮测试绿 |
| scs | `scs list` / `scs help <group> <func>` / `--json` 稳定 |
| 生成物 | fresh clone 生成后可跑；aas sync 通过 |
| 独立运行 | 不装 skill 的仓库可跑项目脚本 |
| 跨项目 | 另一个项目（scs 或新建空项目）能 import lib 并构建 |
| 旧引用 | `tools/`、`node scripts/...` 的活引用清零（历史 docs 除外） |

---

## 6 事实基线

> 取数环境：`d:\Seed\retro-skills`，2026-11-27。以下每条只给一个出处；命令输出为首行/首条。

| # | 事实 | 出处 / 取数 | 结果 |
|---|---|---|---|
| 1 | `tools/docgen` 被 `package.json` 大量引用 | `package.json:14-36` | `"agents:verify": "node tools/docgen/builders/cli.mjs gate"` 等 |
| 2 | docgen 直接写 `agents/` | `tools/docgen/builders/cli.mjs:31` | `const AGENTS_DIR = join(REPO_ROOT, 'agents');` |
| 3 | `agents/` 与 `rules/` 当前在 git 中 | `git ls-files agents \| Select-Object -First 3`；`git ls-files rules \| Select-Object -First 3` | `agents/detective-observer.md`；`rules/evidence-before-conclusion.md` |
| 4 | `.gitignore` 当前未忽略 `output/` | 范围 `.gitignore` 全文；方式逐行检索 `output` | 0 行命中 |
| 5 | aas 的同步源是 `rules/` 与 `skills/` | `docs/architecture-history.md:244` | `源 D:\Seed\retro-skills\rules ＋ D:\Seed\retro-skills\skills` |
| 6 | `md-table` 是 `docgen/render` 的适配层 | `scripts/common/lib/md-table.mjs:3` | `import { table, toLines, RenderError } from '../../../tools/docgen/render/index.mjs'` |
| 7 | `docgen/render` 含通用表格核心 | `tools/docgen/render/index.mjs:54` | `export function table({ headers, rows = [], align = [], sep = 'compact' } = {})` |
| 8 | `scs time` 输出 `HH:MM:SS` | `src/commands/time.ts:7` | `export function formatTime(date: Date = new Date()): string` |
| 9 | 技能已用 `scs time` 取时间 | `skills/parliament/assets/progress.md:5` | `时间一律到时分秒（HH:MM:SS），取数命令：scs time` |
| 10 | dev-workflow 命令与仓内路径耦合 | `skills/dev-workflow/SKILL.md:60-62` | `node scripts/dev-workflow/checks/check-gate-record.mjs` / `scope-sweep.mjs --check` |
| 11 | dev-workflow 脚本 import 仓内工具 | `scripts/dev-workflow/checks/check-gate-record.mjs:12-13` | `import { splitRow, fenceMask } from '../../../tools/execution-matrix/markdown-rows.mjs'` |
| 12 | `scope-sweep` 默认根 = 仓根 | `scripts/dev-workflow/checks/scope-sweep.mjs:13` | `import { REPO } from '../../common/lib/repo-root.mjs'` |
| 13 | `fenceMask` 在 retro-skills 有一份 | `tools/execution-matrix/markdown-rows.mjs:76` | `export function fenceMask(lines)` |
| 14 | `fenceMask` 在 scs 有两份 | `src/lib/markdown.ts:12`；`src/commands/check-rules.ts:49` | `export function fenceMask(...)`；`function fenceMask(...)` |
| 15 | `readJson` 两边各一份 | `scripts/common/lib/json.mjs:7`；`src/commands/eval.ts:281` | `export const readJson = (p) => ...`；`function readJson(file: string): unknown` |
| 16 | `atomicWrite` 仓内多份 | `tools/docgen/builders/agents/atomicWrite.mjs:8`；`tools/docgen/infra/baseline.mjs:40`；`tools/observation-check/artifact.mjs:154` | `export function writeFileAtomic`；`function atomicWrite`；`function atomicWritePair` |
| 17 | scs 当前没有 `sync` 命令 | `src/program.ts:5-11` | 注册表：`registerTimeCommand` / `registerLedgerCommands` / `registerCheckCommands` / `registerEvalCommands` / `registerHelpCommand` |
| 18 | 在途 scripts 重组 PRD 仍是草案 | `docs/prd/20261127114835-scripts-ownership-regroup/index.md:3` | `> 状态：草案（待评审）` |
| 19 | `tools/` 下同时存在代码与模型数据 | `tools/docgen/models/rules/jsons/evidence-before-conclusion/_baseline.json`（LS 实测存在） | 与 `tools/docgen/builders/**` 同层 |
| 20 | skill 文档大量直接写 `node scripts/...` | `rg -c "node scripts/" skills -g "*.md"` | 50 处 / 13 个文件 |
| 21 | skill 文档大量直接写 `scs` 命令 | `rg -c "scs [a-z]" skills -g "*.md"` | 41 处 / 12 个文件 |
| 22 | 项目脚本 `--help` 覆盖极低 | `rg -l -- "--help" scripts` | 3 个文件：`doc-name.mjs` / `doc-migrate-stamps.mjs` / `doc-rename.mjs` |
| 23 | `tools/` 下没有 `--help` | `rg -l -- "--help" tools` | 0 个文件 |
| 24 | `--json` 命中含测试与检查器 | `rg -l -- "--json" scripts` | 16 个文件（未区分 skill-facing） |

---

## 7 风险

| 风险 | 触发点 | 缓解 |
|---|---|---|
| 双仓版本漂移 | 共享库更新后 scs / retro-skills 未同步 | 精确版本 + lockfile + 版本检查 |
| `output/` 不可评审 | 生成物 ignored，PR 看不到 diff | P0-3 先定 tracked / artifact 策略 |
| 迁移期两套命令 | SKILL.md 未一次性替换 | 映射表 + 一次性 sweep + 兼容别名 |
| 测试重写漂移 | node:test → vitest | 先冻结黑盒 CLI 契约测试 |
| 技能复制后断链 | 技能依赖项目 `src/` 或 `scripts/` | 技能只依赖 scs 或自带资产；拷走测试 |
| aas / scs 边界不清 | 同步与安装职责混入运行期 CLI | 保持 aas 做安装；scs 只做运行期 |
| dev-workflow 配置膨胀 | 所有项目差异都塞进 `.dev-workflow.json` | 只配置目录 / 角色 / 阈值 / 命令，不配置流程 |
| 共享库变成第二个项目 | 把领域逻辑抽进 lib | A+B 判据 + 防回潮测试 |
| 自描述改造范围蔓延 | 把所有内部脚本都要求 `--help` | 只改 skill-facing；build-only 明确不要求 |

---

## 8 待决

| 编号 | 待决 | 选项 | 影响 |
|---|---|---|---|
| Q-1 | `output/` 是否入 git | tracked / ignored + CI artifact | 评审抓手、fresh clone |
| Q-2 | `scs sync` 与 aas | 保持 aas / 合并进 scs | 安装职责边界 |
| Q-3（已裁） | 共享库分发 | 开发期 `file:../retro-skills-utils`；抽取完成后用户发布 npm，再切版本号 | 已裁 2026-11-27；发布前 scs 也先用本地引用 |
| Q-4 | 是否 ESM-only | ESM-only / 双格式 | 消费方兼容 |
| Q-5 | dev-workflow 检查归属 | 技能自带 / scs / 项目 scripts | 通用技能能否跨项目 |
| Q-6 | 仓库专用技能是否隐藏 | aas `exclude` / 保持全局可见 | 技能可见性 |
| Q-7 | 版本契约形式 | `scs version --json` + skill 声明 / 仅文档 | 运行期报错清晰度 |
| Q-8 | `tools/` 兼容期长度 | 一个周期 / 立即删除 | 迁移成本与回归风险 |

---

## 9 验收

1. `npm run check` 末行 `check 全部通过`，exit 0。
2. `retro-skills-utils`：`npm run build`、`npm test`、防回潮测试全绿。
3. `scs list` / `scs help <group> <func>` / `--json` 输出稳定，有快照测试。
4. fresh clone：生成 `output/` 后可跑 `npm run check`；aas sync 通过。
5. 不装 skill 的仓库：项目脚本仍可独立运行。
6. 跨项目：另一个项目能 import lib 并构建。
7. 旧引用：`tools/`、`node scripts/...` 的活引用清零（历史 docs 除外）。
8. 技能：`scs check skills` 0 findings；拷到空目录后按文档可运行。
9. 每个 skill-facing 项目命令：`--help` exit 0、无副作用；返回数据的命令支持 `--json` 信封。
10. skill 文档：无复制参数表；每个被调命令都能指向 `--help` / `scs help`。

---

## 10 与现有文档的关系

- 本 PRD **取代** `docs/prd/20261127114835-scripts-ownership-regroup/index.md` 的目录口径；原 PRD 的「行为不变」「测试随实现」「根层只留入口」三条原则继续沿用。
- 原 PRD 与 `mapping.md`、`gate-record.md` 保留为历史，不删改。
- 本 PRD 通过评审后，下一步产物应为：
  1. `docs/superpowers/specs/<日期>-retro-skills-layering-design.md`（设计 + 映射表）；
  2. `docs/superpowers/specs/<日期>-retro-skills-layering-design-testcase.md`（testcase）；
  3. `docs/superpowers/plans/<日期>-retro-skills-layering.md`（执行步骤）；
  4. `docs/devworkflows/<时间戳>-retro-skills-layering/gate-record.md`（签字账）。
