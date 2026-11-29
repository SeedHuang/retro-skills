# retro-skills 分层与共享库改造（Design Spec）

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `src/review-ledger/**` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> **状态**：待评审
> **日期**：2026-11-27
> **需求来源**：`docs/prd/20261127192522-retro-skills-layering/index.md`
> **适用范围**：`d:\Seed\retro-skills`、`d:\Seed\skill-common-script`（scs）、`d:\Seed\retro-skills-utils`（新建共享库）、`d:\Seed\agent-assets-sync`（aas）。
> **回答目标**：把 PRD 的分层目标落成可实现、可测试的设计：目录、包契约、命令契约、迁移状态、失败面与验收判据。
> **不适用**：具体代码实现与执行步骤（见 plan）；不重新设计 docgen 模型；不改 rule / agent 正文语义。

**术语**

- **共享库**：`retro-skills-utils`，只放无项目默认值的纯函数，供 retro-skills、scs 及其他项目引用。
- **跨仓命令**：多个项目会用、由 `scs` 提供的 CLI 命令。
- **项目命令**：只服务 retro-skills 自身功能的 CLI，例如 `scripts/rule-eval/eval/rule-exec.mjs`。
- **兼容层**：迁移期保留的薄 re-export，旧路径仍可 import，但实现只有一份。
- **A+B 判据**：A = 项目自身运行需要（不依赖 skill）；B = 其他项目或 skill 也需要；两条同时成立才进共享库。

---

## 1 背景与目标

### 1.1 问题

1. `scripts/` 已按归属重组为 `common` + 真实 skill 组（`scripts/common`、`scripts/rule-eval`、`scripts/dev-workflow`、`scripts/docs-placement`、`scripts/agent-modeling`）；但 `tools/` 仍混代码与数据，命令契约仍无单一源。PRD §1 第 1 条描述的「按技术形态分组」是重组前现状，本 spec 以当前布局为准。
2. `tools/` 混代码与数据：`tools/docgen/builders/**` 是代码，`tools/docgen/models/**/jsons/**` 是模型数据（PRD §1 第 2 条；`tools/docgen/models/rules/jsons/evidence-before-conclusion/_baseline.json` 实测存在）。
3. skill 与项目工具混住：`skills/agent-modeling/scripts/render.mjs` 依赖 `tools/docgen/models/agents/render/index.mjs`，拷走即断（PRD §1 第 3 条）。
4. 命令契约没有单一源：skill 文档直接写 `node scripts/...`，项目脚本普遍没有 `--help`（PRD §1.1；`rg -l -- "--help" scripts` 只命中 docs-placement 三个脚本）。

### 1.2 目标

| 编号 | 目标 | 可观察结果 |
|---|---|---|
| G1 | 建立 `retro-skills-utils` | `npm run build` 出 `dist`；子路径 import 可用；`sideEffects: false` |
| G2 | 建立命令自描述 | `scs help <group> <func>` / `--json`；项目命令 `--help` / `--json` |
| G3 | retro-skills 转 TS 并分层 | `src/` 只有代码，`data/` 只有数据，`output/` 只有生成物 |
| G4 | skills 只放可分发资产 | skill 目录不再有依赖仓内引擎的脚本 |
| G5 | dev-workflow 解耦 | 技能拷到空项目 + 配置后可运行检查 |
| G6 | agents / rules 产物化 | docgen 写 `output/`；aas 源路径同步 |
| G7 | 行为不变 | 除路径/命令串外，判据、退出码、输出字面串不变 |

### 1.3 非目标

见 PRD §2.2。本 spec 不重写：rule / agent 正文、docgen 模型、`.session/`、`bak_skill/`、历史 `docs/**` 结论、npm 发布。

---

## 2 范围

### 2.1 In scope

| 区域 | 内容 |
|---|---|
| 共享库 | `retro-skills-utils` 的包结构、导出、构建、测试、防回潮 |
| 跨仓 CLI | `scs` 的 registry、help/list/describe、`--json` 信封、版本契约 |
| 项目命令 | skill 文档实际调用的 `scripts/` / `src/` CLI 的 `--help` / `--json` |
| retro-skills 布局 | `tools/` → `src/` + `data/`；`output/`；`scripts/` 保持 mjs |
| dev-workflow | 参数化、`.dev-workflow.json`、检查脚本归属 |
| aas | `sync.config.json` 源路径与 `output/` 对齐 |
| skills | 移除项目工具、更新命令串、拷走测试 |

### 2.2 Out of scope

- 不实现业务功能；本次只出 spec / testcase / plan。
- 不发布 npm；开发期用 `file:../retro-skills-utils`。
- 不迁移 `.session/`、不改 `bak_skill/`。
- 不重新设计 rule / agent 模型与渲染语义。

### 2.3 交付边界

本 spec 的读者是 senior-sdet、reviewer-audit 与后续实现者。spec 只定「做什么、边界、判据」，不写逐行代码。

---

## 3 目标架构

### 3.1 分层

| 层 | 目录 | 内容 | 允许 import |
|---|---|---|---|
| 共享库 | `retro-skills-utils/src` | markdown、fs/json、atomic-write、text/normalize、cli/args、cli/spec、cli/help、cli/envelope、cli/run、diff | 只允许 Node 内置与 lib 自身 |
| 跨仓 CLI | `skill-common-script/src` | registry、`common` 与真实 skill group、现有命令 | 允许共享库；不允许 retro-skills |
| 项目功能 | `retro-skills/src` | docgen、execution-matrix、review-ledger、observation-check、eval-repro、scope-sweep 引擎 | 允许共享库；不允许 skill |
| 项目构建产物 | `retro-skills/dist` | `src/` 的编译产物；`scripts/` mjs 通过 `node dist/...` 或包名引用 | 不被编辑 |
| 项目数据 | `retro-skills/data` | 模型 JSON、evals、golden、vocab、scope-sweep 配置 | 不被 import，只被读写 |
| 生成物 | `retro-skills/output` | `agents/`、`rules/` | 不被 import |
| 开发期入口 | `retro-skills/scripts` | mjs：check-all、开发期检查、迁移脚本 | 允许共享库与 `src` |
| 技能资产 | `retro-skills/skills` | SKILL.md、references、assets、可分发脚本 | 允许调用 scs / 项目 CLI；不 import 项目内部 |
| 安装器 | `agent-assets-sync` | symlink / junction / 技能安装 | 不改运行期代码 |

### 3.2 两类命令

| 类型 | 入口 | 自描述 | 归属判据 |
|---|---|---|---|
| 跨仓命令 | `scs <group> <func>` | `scs help <group> <func>` / `--json` | B 成立：其他项目也会用 |
| 项目命令 | `node scripts/<owner>/<cmd>.mjs` 或 `npm run <name>` | `<cmd> --help` / `--json` | 只 A 成立：只服务本仓 |

### 3.3 依赖方向

1. 共享库不得 import retro-skills 或 scs。
2. scs 不得 import retro-skills。
3. 项目 CLI 不得 import skill；skill 可调用项目 CLI。
4. skill A 不得 import skill B 的私有脚本。
5. common 层不得反向 import 某个 skill 的私有库。

---

## 4 设计

### 4.1 共享库包契约

`retro-skills-utils/package.json` 至少包含：

```json
{
  "name": "retro-skills-utils",
  "version": "0.1.0",
  "type": "module",
  "sideEffects": false,
  "files": ["dist"],
  "exports": {
    ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" },
    "./markdown": { "types": "./dist/markdown/index.d.ts", "import": "./dist/markdown/index.js" },
    "./markdown/rows": { "types": "./dist/markdown/rows.d.ts", "import": "./dist/markdown/rows.js" },
    "./markdown/table": { "types": "./dist/markdown/table.d.ts", "import": "./dist/markdown/table.js" },
    "./markdown/blocks": { "types": "./dist/markdown/blocks.d.ts", "import": "./dist/markdown/blocks.js" },
    "./markdown/inline": { "types": "./dist/markdown/inline.d.ts", "import": "./dist/markdown/inline.js" },
    "./markdown/errors": { "types": "./dist/markdown/errors.d.ts", "import": "./dist/markdown/errors.js" },
    "./fs/json": { "types": "./dist/fs/json.d.ts", "import": "./dist/fs/json.js" },
    "./fs/atomic-write": { "types": "./dist/fs/atomic-write.d.ts", "import": "./dist/fs/atomic-write.js" },
    "./text/normalize": { "types": "./dist/text/normalize.d.ts", "import": "./dist/text/normalize.js" },
    "./cli/args": { "types": "./dist/cli/args.d.ts", "import": "./dist/cli/args.js" },
    "./cli/spec": { "types": "./dist/cli/spec.d.ts", "import": "./dist/cli/spec.js" },
    "./cli/help": { "types": "./dist/cli/help.d.ts", "import": "./dist/cli/help.js" },
    "./cli/envelope": { "types": "./dist/cli/envelope.d.ts", "import": "./dist/cli/envelope.js" },
    "./cli/run": { "types": "./dist/cli/run.d.ts", "import": "./dist/cli/run.js" },
    "./diff": { "types": "./dist/diff/index.d.ts", "import": "./dist/diff/index.js" },
    "./timing": { "types": "./dist/timing/index.d.ts", "import": "./dist/timing/index.js" },
    "./package.json": "./package.json"
  },
  "scripts": {
    "build": "tsc -p tsconfig.build.json",
    "test": "vitest run",
    "prepare": "npm run build"
  }
}
```

约束：

- 只放函数：不放 `process.argv` / `process.exit` / 项目默认值 / 顶层副作用。
- 不导出 `REPO` 常量；只导出 `findRepoRoot(startUrl?)`（若进 lib）。
- 新增能力用新子路径，不改旧子路径语义。
- `sideEffects: false` + 命名导出，保证打包器可 tree-shake；Node 端按子路径按需加载。

**API 清单（第一批）**

| 子路径 | 导出 | 来源 |
|---|---|---|
| `markdown/rows` | `splitRow` / `escapeCell` / `fenceMask` / `parseTableRows` | `tools/execution-matrix/markdown-rows.mjs` |
| `markdown/table` | `table` / `toLines` / `tableLines` / `renderTableLines` | `tools/docgen/render/index.mjs` |
| `markdown/blocks` | `h1` / `h2` / `h3` / `para` / `notes` / `bullets` / `ordered` / `blank` / `raw` / `renderBlocks` / `renderDocument` / `md` | 同上 |
| `markdown/inline` | `text` / `bold` / `italic` / `inlineCode` / `link` / `code` / `hr` | 同上 |
| `markdown/errors` | `RenderError` | 同上 |
| `fs/json` | `readJson` / `readJsonIf` / `readJsonSafe` / `writeJson` | `scripts/common/lib/json.mjs` |
| `fs/atomic-write` | `writeFileAtomic` | `tools/docgen/builders/agents/atomicWrite.mjs` |
| `text/normalize` | `stripBom` / `toLf` / `normalizeText` | `tools/review-ledger/lib/parse.mjs` 等 |
| `cli/args` | `fail` / `need` / `parseFlags` / `parseJsonFlag` / `isMainModule` | `scripts/common/lib/cli.mjs` |
| `cli/spec` | `CommandSpec` / `validateSpec` | 新增 |
| `cli/help` | `renderHelp(spec)` | 新增 |
| `cli/envelope` | `ok()` / `failEnvelope()` / `Envelope` 类型 | 新增 |
| `cli/run` | `runCli(spec, handler, argv?)` | 新增 |
| `diff` | `compareBuffers` / `diffSet` | `tools/docgen/builders/agents/components/compare.mjs` |
| `timing` | `durationMsOf` / `unionMs` / `safe` | `scripts/rule-eval/lib/timing.mjs` |

### 4.2 Markdown 组件库

保留现有语义：

- `table` 的 `sep` 只影响分隔行；表头与数据行恒带空格（`tools/docgen/render/index.mjs:49-80`）。
- `renderDocument` 有内容时末尾恰一个 `\n`，空数组返回 `''`（`tools/docgen/render/index.mjs:97-99`）。
- `escapeCell` 与 `splitRow` 互逆，必须同模块（`tools/execution-matrix/markdown-rows.mjs:56`）。
- `RenderError` 的码保持稳定：`TABLE_HEADERS` / `TABLE_ALIGN` / `TABLE_WIDTH` / `TABLE_RAW_PIPE` / `INLINE_LINK` / `CODE_FENCE`。
- `md()` 链式 API 保留；`table()` 返回块数组。

`md-table` 方向：

1. `retro-skills-utils/markdown` 提供核心。
2. `tools/docgen/render/index.mjs` 迁移期改为 re-export。
3. `scripts/common/lib/md-table.mjs` 保留适配：`sep: 'spaced'` + `RenderError → IntakeError`。
4. `scripts/common/doc/md-table.mjs` CLI 不变。

### 4.3 CLI 自描述

**`CommandSpec`**

```ts
export interface CommandSpec {
  group: string
  name: string
  description: string
  params: Array<{
    name: string
    type: 'string' | 'number' | 'boolean' | 'path' | 'json'
    required: boolean
    default?: unknown
    enum?: string[]
    description: string
  }>
  returns: { type: 'text' | 'markdown' | 'json' | 'void'; schema?: object; example?: string }
  exitCodes: Record<number, string>
  examples: string[]
  sideEffects: 'read' | 'write'
}
```

**入口**

```bash
scs list --json
scs list <group>
scs help <group> <func>
scs help <group> <func> --json
scs <group> <func> [args]
```

**优先级**

1. `--help` 优先于 `--json`：同时出现时输出人读 help，exit 0，不写盘。
2. `--json` + 用法错：stdout 输出 `{ "ok": false, "code": "USAGE", "errors": [...] }`，exit 2；stderr 只放诊断。
3. 纯写盘命令 `returns.type = 'void'`，不要求 `--json`；`sideEffects = 'write'` 的命令在 `--help` 下必须零写盘。
4. `returns.type = 'void'` 的命令接受 `--json` 时输出 `{ "ok": true, "code": "OK", "data": null }`；不输出人读文本。

**skill-facing 命令清单**

载体：`data/cli-inventory.json`，字段 `{ command, type: 'skill-facing' | 'build-only', group, help, json, returnsType, sideEffects }`。由 registry 生成，`returnsType` 必须等于 `CommandSpec.returns.type`，`sideEffects` 必须等于 `CommandSpec.sideEffects`；AC-6 / AC-8 / F11 都以它为准，不再用散文清单。

**版本**

```json
{ "name": "scs", "version": "0.3.0", "node": ">=20", "minSkillVersion": "0.3.0" }
```

`scs version --json` 输出上述字段；skill 在元数据里声明 `requiresScs >= x.y.z`；`scs doctor --skill <name>` 读取并比对，不满足 exit 1。

**运行期信封**

```json
{ "ok": true, "code": "OK", "data": {}, "warnings": [] }
```

```json
{ "ok": false, "code": "CHECK_FAILED", "errors": [{ "path": "x", "message": "..." }] }
```

- stdout 只放数据；stderr 放诊断。
- 退出码：0 成功 / 1 判定红 / 2 用法或输入错；命令特有码写入 `exitCodes`。
- 非 TTY 或零参数时不得进入交互选择。

**项目命令**

- 使用 `retro-skills-utils/cli` 的 `runCli(spec, handler)`。
- 每个 skill-facing 命令支持 `--help`（exit 0，无副作用）与 `--json`（返回数据时）。
- skill 文档只写调用时机 + 一条命令 + `--help` 指针，不复制参数表。

### 4.4 retro-skills 布局与 TS

```
retro-skills/
  src/            # 代码（TS）
  data/           # 模型 JSON / evals / golden / vocab / scope-sweep 配置
  output/         # 生成物：agents/、rules/
  scripts/        # 开发期 / CI 入口（mjs）
  skills/         # 可分发技能资产
  docs/
```

TS 约束：

- `tsconfig` 的 `include` 只覆盖 `src/**/*.ts`；`scripts/**/*.mjs` 排除。
- `src/` 编译到 `dist/`（`tsc -p tsconfig.build.json`，`outDir: dist`）。
- `scripts/` 的 mjs 不得直接 import `src/**/*.ts`；只能 `node dist/...` 或 import `retro-skills-utils`。`precheck` / `pretest` 先 `npm run build`。
- `data/` 不参与编译。
- `src/` 内不得出现 `*.json` 数据文件；数据只在 `data/`。
- 相对 import 不跨 `src` / `scripts` / `skills` 边界；跨层一律用包名或 `--root` 参数。

`tools/` 迁移：

1. `tools/docgen/builders|infra|render|models/*/render|verify` → `src/docgen/...`。
2. `tools/execution-matrix` → `src/execution-matrix`。
3. `tools/review-ledger` → `src/review-ledger`。
4. `tools/observation-check` → `src/observation-check`。
5. `tools/eval-repro` → `src/eval-repro`。
6. `tools/scope-sweep` 引擎 → `src/scope-sweep`；`keywords.json` / `baseline.json` → `data/scope-sweep/`。
7. `tools/docgen/models/**/jsons|evals|golden|vocab` → `data/docgen/models/...`。
8. 迁移期 `tools/` 保留薄 re-export；兼容期结束后删除。
9. `tools/quality/**`：先盘点；代码 → `src/quality`，注解/配置 → `data/quality`；盘点产出 `data/quality/inventory.json`。
10. 新增门禁 `scripts/common/checks/check-legacy-paths.mjs`：`--phase=live` 判 `tools/` 活引用为 0（排除 `docs/`、`data/`、历史）；`--phase=shim` 判兼容层文件为 0 或仅在允许清单内。AC-10 与 S7 共用这一条，不再各写一套检索式。

### 4.5 dev-workflow 解耦

**配置 `.dev-workflow.json`**

```json
{
  "recordsDir": "docs/devworkflows",
  "template": "skills/dev-workflow/references/gate-record-template.md",
  "roles": { "①": ["用户"], "②": ["审计"], "②→③": ["审计"], "③": ["审计"], "④": ["sdet"], "⑤": ["用户"] },
  "limits": { "fileBytes": 40960, "row": 800, "criteria": 300, "evidence": 250, "verdict": 120 },
  "planLimits": { "spec": 350, "testcase": 80, "rounds": 3 },
  "scope": { "config": "data/scope-sweep/keywords.json", "baseline": "data/scope-sweep/baseline.json" },
  "reviewDirs": [".session/reviews", "docs/superpowers/reviews"],
  "historyPrefixes": ["docs/handoffs/", "docs/superpowers/plans/", "docs/superpowers/reviews/", "docs/superpowers/retro/", "docs/after/", "docs/research/"],
  "checkCommand": "npm run check",
  "observableCommand": "npx scs check observable --check"
}
```

**参数化**

| 脚本 | 新增参数 |
|---|---|
| `check-gate-record` | `--root` / `--records-dir` / `--template` / `--roles` / `--limits` |
| `scope-sweep` | `--root` / `--config` / `--baseline` / `--impact` |
| `check-plan` | `--max-spec` / `--max-testcase` / `--max-rounds` |
| `check-current-plans` | `--root` / `--manifest` |

**归属**

- 通用纯函数（`splitRow` / `fenceMask` / markdown）→ 共享库。
- 通用检查逻辑 → `skills/dev-workflow/scripts/` 或 scs（按 B 判据）。
- 项目策略（records 目录、角色名、阈值、scope 配置）→ `.dev-workflow.json`。
- retro-skills 只留配置与薄包装，不保留第二份实现。

### 4.6 `output/` 与 aas

1. docgen 生成目标改为 `output/agents` / `output/rules`。
2. `aas` 的 `sync.config.json` 源路径改为 `output/`（或按 Q-1/Q-2 裁决）。
3. `npm run check` 前先生成；CI 先生成再校验。
4. 若 `output/` 入 `.gitignore`：CI 必须校验生成物；否则保留 tracked。
5. `aas sync` 后必须校验安装目标：目标 realpath 指向 `output/`；按 aas `nameTemplate` 映射后，源文件与安装目标 sha256 一致；只判 exit 0 不算通过。
6. 旧 `agents/` / `rules/` 是否保留一个周期由 Q-1 决定；保留时必须有指向新产物的说明与删除时点。

### 4.7 本地引用与 npm 切换

开发期：

- `retro-skills/package.json` / `skill-common-script/package.json`：
  `"retro-skills-utils": "file:../retro-skills-utils"`。
- 共享库 `prepare: npm run build`。
- 消费方按包名 import；不写相对路径。
- `dist/` 过期时，消费方 `precheck` / `pretest` 先 build。

发布后：

- 只改依赖值为版本号；业务 import 不变。
- `exports` 子路径是公开契约；新增用新子路径。

### 4.8 时间能力

- `scs time` 保留 `HH:MM:SS`；新增 `--datetime`（`YYYY-MM-DD HH:MM:SS`）、`--iso`、`--json`（`{ iso, datetime, epoch }`）。
- `timing.mjs` 的 `durationMsOf` / `unionMs` / `safe` 进 `retro-skills-utils/timing`；`stampStart` / `stampInterval` / `timingFileFor` 留 retro-skills。
- 其他项目不得新建第二份时钟；技能取时间一律走 `scs time`。

---

## 5 状态与转移

迁移状态机（每个状态都必须 `npm run check` 绿）：

| 状态 | 名称 | 入口条件 | 退出条件 | 允许的临时状态 | 回滚 |
|---|---|---|---|---|---|
| S0 | Legacy | 现状 | P0 决策冻结 | 无 | 无 |
| S1 | Lib 骨架 | S0 完成 | lib build/test 绿；本地引用可 import | `tools/` 仍在 | 删 lib 与依赖 |
| S2 | 第一批抽取 | S1 完成 | markdown/json/atomic/normalize/cli/diff 有 lib 版；旧文件变兼容层（薄 re-export） | 两套 import 并存 | 恢复旧 import |
| S3 | scs registry/help | S2 完成 | `scs list/help` + `--json` 稳定 | 旧命令保留 | 回退 registry |
| S4 | src/data 拆分 | S3 完成 | `tools/` 代码/数据分离；旧路径 re-export | `tools/` 兼容层 | 恢复 `tools/` |
| S5 | dev-workflow 解耦 | S4 完成 | 空项目 + 配置可跑检查 | 项目适配层与技能通用层并存 | 恢复旧默认值 |
| S6 | output/aas | S5 完成 | docgen 写 `output/`；aas 通过 | `agents/`/`rules/` 旧产物可保留一个周期 | 改回旧目标 |
| S7 | 清理 | S6 完成 | 删除兼容层；skills 无项目工具 | 旧 docs 历史路径保留 | 按阶段回滚 |
| S8 | Done | S7 完成 | 全部验收通过 | 无 | 无 |

**允许清单（可观察）**

- S2 允许的兼容层文件：`tools/execution-matrix/markdown-rows.mjs`、`scripts/common/lib/json.mjs`、`scripts/common/lib/cli.mjs`、`tools/docgen/render/index.mjs`；检查式 `rg "export \\* from 'retro-skills-utils"` 命中且文件内无函数体。
- S6 允许的旧产物：`agents/` / `rules/` 与 `output/` 同名文件；检查式 `git status --porcelain agents rules` 只允许删除行或空。
- S7 兼容层删除触发：S6 验收通过后，删除上述兼容层文件；检查式 `node scripts/common/checks/check-legacy-paths.mjs --phase=shim` exit 0，且 `rg -l "export \\* from 'retro-skills-utils" tools scripts skills` 0 命中。

**不变量**

1. 任一状态：共享库不 import retro-skills / scs。
2. 任一状态：`npm run check` 绿。
3. 任一状态：skill-facing 命令仍有可用入口。
4. 兼容层只做 re-export，不含第二份实现。

---

## 6 输入与输出

### 6.1 输入

| 输入 | 来源 | 用途 |
|---|---|---|
| PRD | `docs/prd/20261127192522-retro-skills-layering/index.md` | 目标、范围、判据 |
| 现有代码 | `scripts/` / `tools/` / `skills/` | 迁移对象 |
| 命令清单 | skill 文档中的 `node scripts/...` / `scs ...` | 自描述范围 |
| 配置 | `.dev-workflow.json`、`sync.config.json` | 项目策略 |
| 本地依赖 | `file:../retro-skills-utils` | 开发期接线 |

### 6.2 输出

| 输出 | 形态 | 验收 |
|---|---|---|
| 共享库 | `dist/` + `package.json` exports | 子路径 import 可用 |
| 跨仓 CLI | registry + help/list/describe | `--json` 稳定 |
| 项目命令 | `--help` / `--json` | exit 0；信封稳定 |
| 布局 | `src/` / `data/` / `output/` | 无数据在 `src/` |
| skill 文档 | 调用意图 + help 指针 | 无参数表复制 |
| 配置 | `.dev-workflow.json` | 空项目可跑 |

### 6.3 契约

- `CommandSpec`：§4.3。
- `--json` 信封：§4.3。
- `.dev-workflow.json`：§4.5。
- `package.json` exports：§4.1。
- 退出码：0 / 1 / 2；命令特有码在 `exitCodes`。

---

## 7 失败面与边界

| 编号 | 失败面 | 触发 | 检测 | 处置 |
|---|---|---|---|---|
| F1 | `dist` 缺失或过期 | 未 build 就 import | `npm run build` / `precheck` | 先 build；`prepare` 兜底 |
| F2 | 非 ESM 消费方不兼容 | 消费方用 require | `exports` 无 `require` 键；无 `.cjs` 产物；`package.json` 有 `type: module` | 声明 ESM-only；文档写清 |
| F3 | 兼容层漂移 | shim 与实现两份 | 布局守卫 / 差异测试 | 只允许 re-export |
| F4 | 命令串未替换 | skill 仍写旧路径 | `rg` 旧路径；`check-cli-help` | 一次性 sweep |
| F5 | `output/` 被忽略后 fresh clone 失败 | 未生成 | fresh clone smoke | 生成前置门 + CI |
| F6 | aas 源路径错 | 改了 `output/` 未改 aas | `aas sync` 失败 | 同步配置 |
| F7 | dev-workflow 默认值仍绑仓 | 未传参 | 空项目运行失败 | 配置 + 参数化 |
| F8 | lib 混入项目默认值 | 直接搬旧文件 | 防回潮测试 | 参数化 / 留项目 |
| F9 | 测试框架迁移丢行为 | node:test → vitest | `data/golden/cli-contract/*.json` + `npm run test:contract` | 先冻结契约，再改实现 |
| F10 | 版本漂移 | 双仓不同步 | `scs version --json` 的 `version` / `minSkillVersion` | 版本检查 |
| F11 | 自描述范围蔓延 | 所有内部脚本都要求 help | 清单审计 | 只改 skill-facing |
| F12 | 角色/阈值写死在代码 | 未读配置 | 配置覆盖测试 | 全部走 `.dev-workflow.json` |

**边界**

- 不改判据、退出码、输出字面串；只改路径、命令串、help/JSON。
- 不把领域逻辑（rule-eval、docgen policy、execution-matrix 评级）放进 lib。
- 不让 scs import retro-skills。
- 不让 skill import 项目内部库。

---

## 8 可观察的验收判据

| 编号 | 判据 | 验证方式 |
|---|---|---|
| AC-1 | lib 可构建、测试绿 | `npm run build` / `npm test` 在 `retro-skills-utils` |
| AC-2 | 子路径导出可解析 | `node -e "import('retro-skills-utils/markdown/blocks').then(m=>console.log(typeof m.h1))"` |
| AC-3 | Markdown 输出逐字节不变 | 迁移前后渲染同一 fixture，diff 为空 |
| AC-4 | `fenceMask` / `readJson` / `writeFileAtomic` 只剩一份实现 | `rg` 重复定义；调用方指向 lib |
| AC-5 | `scs list --json` / `scs help <group> <func> --json` 可解析 | JSON.parse 成功，字段齐 |
| AC-6 | 每个 skill-facing 项目命令 `--help` exit 0 | 以 `data/cli-inventory.json` 的 `type=skill-facing` 集合为准，逐个执行 |
| AC-7 | `returns.type=json` 的命令支持 `--json` 信封 | 输出含 `ok` / `code` / `data`；`void` 命令不要求 |
| AC-8 | skill 文档无复制参数表 | 扫描 `skills/**/*.md`；命中 `node scripts/` 或 `scs` 的文件不得含参数块；文件数以扫描结果为准 |
| AC-9 | 全仓检查绿 | `npm run check` 末行 `check 全部通过` |
| AC-10 | `tools/` 旧活引用清零 | `node scripts/common/checks/check-legacy-paths.mjs --phase=live` exit 0 |
| AC-11 | `src/` 无 `.json` 数据 | `Get-ChildItem src -Recurse -Filter *.json` 0 条 |
| AC-12 | dev-workflow 空项目可跑 | fixture 含 `.dev-workflow.json` + 1 份 `gate-record.md`（六列齐、① 行证据非空）+ 最小 `data/scope-sweep/`；跑 `check-gate-record` / `scope-sweep` |
| AC-13 | skill 拷走可运行或明确依赖 scs | 空目录拷 skill；按 SKILL.md 执行 |
| AC-14 | `output/` fresh clone 可生成并检查 | `npm run agents:generate` + `npm run rules:generate` + `npm run check` |
| AC-15 | aas 同步通过且装的是新产物 | `aas sync` exit 0；安装目标 realpath 指向 `output/`；按 `nameTemplate` 映射后源/目标 sha256 相同 |
| AC-16 | 版本契约生效 | skill 元数据声明 `requiresScs >= x.y.z`；`scs doctor --skill <name>` 比对，不满足 exit 1 |
| AC-17 | lib 不依赖 retro-skills / scs | `rg "retro-skills|skill-common-script"` 在 lib 源码 0 命中 |
| AC-18 | lib 无顶层副作用 | 防回潮测试：import 根入口不读盘、不 exit |
| AC-19 | 本地引用可切换 npm | 改依赖值为版本号后 import 不变 |
| AC-20 | 每个阶段可回滚 | 按 §5 回滚列执行，检查仍绿 |
| AC-21 | 无 `skills/` fixture 中 skill-facing 项目命令可独立运行 | 不建 `skills/`，逐个跑 `--help` 与一次真实执行，exit 0 |

---

## 9 依据锚

| 结论 | 依据 |
|---|---|
| `md-table` 是 `docgen/render` 适配层 | `scripts/common/lib/md-table.mjs:3` |
| `docgen/render` 表格核心 | `tools/docgen/render/index.mjs:49` |
| `renderDocument` 末尾换行 | `tools/docgen/render/index.mjs:97-99` |
| `splitRow` / `escapeCell` 互逆 | `tools/execution-matrix/markdown-rows.mjs:56` |
| `fenceMask` 仓内一份 | `tools/execution-matrix/markdown-rows.mjs:76` |
| scs `fenceMask` 两份 | `src/lib/markdown.ts:12`；`src/commands/check-rules.ts:49` |
| `readJson` 两边各一份 | `scripts/common/lib/json.mjs:7`；`src/commands/eval.ts:281` |
| `atomicWrite` 仓内多份 | `tools/docgen/builders/agents/atomicWrite.mjs:8`；`tools/docgen/infra/baseline.mjs:40`；`tools/observation-check/artifact.mjs:154` |
| scs 无 `sync` | `src/program.ts:5-11` |
| `agents/` 与 `rules/` 在 git | PRD §6 #3（`git ls-files` 输出） |
| `output/` 未忽略 | PRD §6 #4（`.gitignore` 检索 `output` 0 命中） |
| aas 源是 `rules/` + `skills/` | `docs/architecture-history.md:244` |
| skill 文档 50 处 `node scripts/` | PRD §6 #20 |
| scs 命令 41 处 | PRD §6 #21 |
| 项目脚本 `--help` 仅 3 个 | PRD §6 #22 |
| `tools/` 无 `--help` | PRD §6 #23 |
| dev-workflow 命令耦合 | `skills/dev-workflow/SKILL.md:60-62` |
| dev-workflow 脚本 import | `scripts/dev-workflow/checks/check-gate-record.mjs:12-13` |
| `scope-sweep` 默认根 | `scripts/dev-workflow/checks/scope-sweep.mjs:13` |
| scs 版本是纯文本 `--version` | `src/program.ts:18` |
| `tools/quality` 仍存在 | `tools/quality/.inspector-annotations.json`（Glob 实测） |
| 当前 `scripts/` 已按归属分组 | `scripts/common/**`、`scripts/rule-eval/**`、`scripts/dev-workflow/**`、`scripts/docs-placement/**`、`scripts/agent-modeling/**` |

---

## 10 依赖与风险

### 10.1 依赖

- Node.js：retro-skills `>=22`（`package.json` engines）；scs `>=20`。
- TypeScript + vitest（共享库与 scs）。
- npm `file:` 本地依赖。
- aas：安装与 junction。
- `scs` 全局命令。

### 10.2 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| 双仓版本漂移 | skill 运行失败 | `scs version --json` + 最低版本声明 |
| `output/` 不可评审 | 生成物 diff 丢失 | Q-1 先定 tracked / artifact |
| 兼容层长期化 | 两套入口 | 每阶段 exit 条件明确删除时点 |
| 测试重写漂移 | 行为变化未发现 | 先写黑盒 CLI 契约测试 |
| 范围蔓延 | 改造无限扩大 | 只改 skill-facing；build-only 明确排除 |
| 技能拷走断链 | 别的项目无法用 | AC-13 拷走测试；依赖 scs 写清 |

---

## 11 显式假设

| 编号 | 假设 | 若被推翻的影响 |
|---|---|---|
| AS-1 | `output/` 最终入 `.gitignore`，CI 生成并校验 | 若改 tracked，P6-4 与 fresh clone 判据需调整 |
| AS-2 | aas 继续负责安装 / junction，不被 scs 吞并 | 若合并，P6-2 与 D-3 依赖方向需重写 |
| AS-3 | 共享库 ESM-only | 若需 CJS，`exports` 与构建目标需双格式 |
| AS-4 | dev-workflow 通用检查随技能走；项目适配层留 retro-skills | 若进 scs，P5-4 与依赖方向需调整 |
| AS-5 | 仓库专用 skill 仍全局可见，只在文档标注 repo-only | 若用 aas `exclude`，需补可见性测试 |
| AS-6 | 版本契约 = `scs version --json` + skill 声明最低版本 | 若只写文档，AC-16 改为人工检查 |
| AS-7 | `tools/` 兼容层保留一个发布周期 | 若立即删除，P4 拆成更小批次 |
| AS-8 | 包名先用 `retro-skills-utils`（非 scoped） | 若 npm 名称冲突，改 `@seed/retro-skills-utils`，exports 不变 |
| AS-9 | 项目命令用 `retro-skills-utils/cli` 的 `runCli` | 若不用，需为每个脚本手写 `--help` |
| AS-10 | `--json` 信封固定为 `{ ok, code, data, warnings }` | 若改字段，所有 skill 解析需同步 |
| AS-11 | `commands` 的 group = `common` 或真实 skill 目录名 | 若允许别名，需补映射表 |
| AS-12 | 除路径/命令串/help/JSON 外，行为不变 | 若需改判据，另起 spec |
| AS-13 | `src/` 编译到 `dist/`；`scripts/` 通过 `dist` 引用 | 若用 `tsx` / strip-types，F1 与 P4 命令需改 |
| AS-14 | 所有命令默认在 PowerShell 5 执行；`rg` 作为跨平台二进制，模式用单引号；不使用 bash 专有语法 | 若 CI 用 bash，需补等价命令 |
| AS-15 | `data/cli-inventory.json` 是 skill-facing 命令清单载体 | 若不用，AC-6 / AC-8 / F11 退回人工 |
| AS-16 | 兼容层在 S7 清理阶段删除（S6 验收通过后） | 若按版本号，需补版本锚 |
| AS-17 | 旧 `agents/` / `rules/` 保留一个周期由 Q-1 决定 | 若立即删除，P6 回滚窗口变短 |
| AS-18 | `tools/quality` 先盘点再分代码/配置 | 若含代码，P4 映射需补 `src/quality` |

---

## 12 待用户裁决

| 编号 | 问题 | 默认假设 | 影响 |
|---|---|---|---|
| Q-1（已裁） | `output/` 是否入 git | 已裁 2026-11-27：ignored（写入 `.gitignore`）+ CI 校验 | 评审抓手、fresh clone |
| Q-2（已裁） | `scs sync` 与 aas | 已裁 2026-11-27：保持 aas sync，不并入 scs | 安装职责 |
| Q-4 | 是否 ESM-only | AS-3：ESM-only | 消费方兼容 |
| Q-5 | dev-workflow 检查归属 | AS-4：技能通用 + 项目适配 | 跨项目可用性 |
| Q-6 | 仓库专用技能是否隐藏 | AS-5：保持可见 + 文档标注 | 技能可见性 |
| Q-7 | 版本契约形式 | AS-6：`scs version --json` + 声明 | 运行期报错 |
| Q-8 | `tools/` 兼容期长度 | AS-16：S7 清理阶段删除 | 迁移成本 |

---

## 13 第 3 轮未决（交用户裁决）

> 互审用满 N=3 轮；R-1 / R-2 已由用户裁决（2026-11-27，均选 A），Q-1 / Q-2 也已裁。此表留痕，不再作为阻塞门。

| 编号 | 分歧点 | 主 agent 主张 | SDET 主张 | 裁决 |
|---|---|---|---|---|
| R-1 | `data/cli-inventory.json` 的 `returnsType` / `sideEffects` 如何验证一致性 | scs 侧由 registry 生成，可与 `CommandSpec` 比对 | 项目命令没有外部 `CommandSpec` 源，建议清单增加 `specSource` 字段指向定义处 | **已裁 2026-11-27：A 加 `specSource` 并回指比对** |
| R-2 | `check-legacy-paths` 的输出契约 | 只判 exit 0 | 必须打印 `scanned=N`（N≥1，否则 exit 1）+ `excluded` + `allowlist`，防「扫 0 个文件也绿」 | **已裁 2026-11-27：A 采纳加强版** |
| Q-1 | `output/` 是否入 git | AS-1：ignored + CI 校验 | 未表态；影响 testcase 的 tracked / ignored 分支 | **已裁 2026-11-27：ignored + CI 校验** |
| Q-2 | `scs sync` 与 aas | AS-2：保持 aas | — | **已裁 2026-11-27：保持 aas sync** |

**plan 处理方式**：R-1 / R-2 / Q-1 / Q-2 均已裁决，直接按 A/A/ignored/aas 写入 plan，不再作为分支或阻塞门。
