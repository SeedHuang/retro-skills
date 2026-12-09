# retro-skills 分层与共享库改造 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `subagent-driven-development`（推荐）或 `executing-plans` 逐任务执行。步骤用 `- [ ]` 勾选跟踪。
> **执行边界**：本轮只产出 spec / testcase / plan，不写业务代码、不 commit、不 push、不建分支。执行阶段是否提交由用户决定。

**Goal:** 把 retro-skills 的脚本、共享能力、生成物与命令契约拆成「共享库 / 跨仓 CLI / 项目功能 / 数据 / 生成物 / 开发期入口 / 技能资产」七层，并保证行为不变。

**Architecture:** 先建 `retro-skills-utils`（TS/ESM/子路径导出），把 Markdown、JSON、原子写、文本归一、CLI 契约与 diff 抽成纯函数；再让 scs 与 retro-skills 都消费它。随后把 `tools/` 拆成 `src/` + `data/`，生成物落 `output/`，dev-workflow 改配置驱动，skills 只留可分发资产。

**Tech Stack:** Node.js >= 22、TypeScript、ESM、vitest、Commander（scs）、npm `file:` 本地依赖、PowerShell 5。

**Spec:** `docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md`
**Testcase:** `docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md`

## Global Constraints

- 行为不变：除路径、命令串、`--help` / `--json` 外，判据、退出码、输出字面串不变。
- 共享库只放函数：不放 CLI、不放项目默认值、不放顶层副作用；`sideEffects: false`。
- 依赖方向：lib 不依赖 retro-skills / scs；scs 不依赖 retro-skills；项目 CLI 不 import skill；skill A 不 import skill B。
- 开发期用 `"retro-skills-utils": "file:../retro-skills-utils"`；发布后只改版本号。
- ESM-only；`src/` 编译到 `dist/`；`scripts/` 只能 `node dist/...` 或 import lib。
- 命令默认在 PowerShell 5 执行；`rg` 模式用单引号。
- 不改 `.session/`、`bak_skill/`、历史 `docs/**` 结论。
- 兼容层只做 `export * from ...`，不含第二份实现。
- 每个任务结束必须 `npm run check` 绿（涉及 retro-skills 时）。

---

## 0 决策门与全量清单

### Task 0: 冻结 Q-1 / R-1 / R-2 并产出 inventory

**Files:**
- Create: `docs/reports/acceptance/20261128125452-retro-skills-layering/inventory.md`
- Create: `docs/reports/acceptance/20261128125452-retro-skills-layering/mapping.md`
- Read: `docs/prd/20261127192522-retro-skills-layering/index.md`
- Read: `docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md` §13

**Interfaces:**
- Produces: 三个裁决结论；全量「现位置 → 目标位置 → 归属层 → 是否进 lib」清单；旧命令 → 新命令映射。

- [ ] **Step 1: 收齐输入**

Run: `Get-Content docs\superpowers\specs\2026-11-27-retro-skills-layering-design.md -TotalCount 40`
Expected: 头部含 spec 状态、范围、术语。

- [ ] **Step 2: 列全量脚本**

Run: `Get-ChildItem scripts,tools,skills -Recurse -Include *.mjs,*.ts | Select-Object -ExpandProperty FullName`
Expected: 输出全部脚本路径；无遗漏 `tools/quality/**`。

- [ ] **Step 3: 分类**

对每个文件填四列：`现位置 | 目标位置 | 归属层 | 是否进 lib`。归属层只能是 `lib / scs / src / data / output / scripts / skills`；「是否进 lib」只能是 `是 / 否`，不允许「待定」。

- [ ] **Step 4: 把 Q-1 / R-1 / R-2 报给用户裁决**

把下列选项与影响逐条报给用户；**由用户裁决**，执行者不得自行选择。未裁决前 Task 0 状态为 blocked，不得进入 Task 1。

```text
Q-1：已裁（用户，2026-11-27）→ ignored + CI 校验
Q-2：已裁（用户，2026-11-27）→ 保持 aas sync
R-1（cli-inventory 一致性）：A 加 specSource / B 只校验 scs 侧 / C 清单降级
R-2（check-legacy-paths 输出）：A scanned>=1 否则 exit 1 / B 只判 exit 0
```

用户裁决后，把 `裁决 = A/B/C + 裁决人=用户 + 时间` 写入 `inventory.md` 顶部。

- [ ] **Step 5: 写映射表**

`mapping.md` 逐文件给「旧路径 → 新路径」，并单列「旧命令 → 新命令」；覆盖 `package.json`、skills、tools、测试夹具、生成器指纹。

- [ ] **Step 6: 验收**

Run: `rg -n "待定|TBD|待补" docs/reports/acceptance/20261128125452-retro-skills-layering`
Expected: 0 命中。

**完成判据**：R-1/R-2 均含 `裁决人=用户` 与时间；Q-1/Q-2 已裁记录在位；无 agent 自选项；inventory 每行四列齐；mapping 覆盖所有活引用。
**风险 / 回滚**：只写 docs，无代码风险；裁决被推翻时改 inventory 与 mapping，不影响代码。

---

## 1 共享库骨架

### Task 1: `retro-skills-utils` 工程骨架

**Files:**
- Create: `retro-skills-utils/package.json`
- Create: `retro-skills-utils/tsconfig.json`
- Create: `retro-skills-utils/tsconfig.build.json`
- Create: `retro-skills-utils/src/index.ts`
- Create: `retro-skills-utils/test/exports.test.ts`
- Create: `retro-skills-utils/README.md`

**Interfaces:**
- Produces: 包名 `retro-skills-utils`；子路径 `./markdown`、`./markdown/rows`、`./markdown/table`、`./markdown/blocks`、`./markdown/inline`、`./markdown/errors`、`./fs/json`、`./fs/atomic-write`、`./text/normalize`、`./cli/args`、`./cli/spec`、`./cli/help`、`./cli/envelope`、`./cli/run`、`./diff`。

- [ ] **Step 1: 写失败测试**

`test/exports.test.ts`：

```ts
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

describe('package exports', () => {
  it('declares every public subpath', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    for (const key of ['./markdown', './markdown/rows', './fs/json', './cli/run']) {
      expect(pkg.exports[key]).toBeTruthy()
    }
    expect(pkg.sideEffects).toBe(false)
    expect(pkg.type).toBe('module')
  })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npm test -- --run test/exports.test.ts`
Expected: FAIL，提示 `package.json` 不存在或 exports 缺失。

- [ ] **Step 3: 建 package.json / tsconfig**

`package.json` 至少含：`type: module`、`sideEffects: false`、`files: ["dist"]`、`exports`（types 在前）、`scripts.build/test/prepare`。
`tsconfig.build.json`：`module: NodeNext`、`moduleResolution: NodeNext`、`target: ES2022`、`rootDir: src`、`outDir: dist`、`declaration: true`、`declarationMap: true`、`sourceMap: true`、`exclude: ["**/*.test.ts"]`。

- [ ] **Step 3b: 接线本地依赖**

Modify `retro-skills/package.json`、`skill-common-script/package.json` 加：

```json
"dependencies": { "retro-skills-utils": "file:../retro-skills-utils" }
```

在两个仓各跑 `npm install`，然后：

Run: `node -e "import('retro-skills-utils').then(()=>console.log('ok'))"`
Expected: 输出 `ok`（TC-020）。

- [ ] **Step 4: 建 `src/index.ts` 与最小导出**

只导出空对象或版本常量，保证 build 能过；具体模块在后续任务添加。

- [ ] **Step 5: 跑构建与测试**

Run: `npm run build; npm test`
Expected: build exit 0，`dist/index.js` 存在；测试 PASS。

- [ ] **Step 6: 验收**

Run: `node -e "import('./dist/index.js').then(m=>console.log('ok'))"`
Expected: 输出 `ok`。

**完成判据**：build/test 绿；`sideEffects: false`；`exports` 子路径可解析（TC-003、TC-004）；AC-17/18 验证：lib 源码 `rg "retro-skills|skill-common-script"` 0 命中，import 根入口不读盘、不 exit（TC-012 / TC-013 / TC-014）。
**风险 / 回滚**：若包名冲突，改 `@seed/retro-skills-utils`；exports 不变。回滚 = 删除目录。

### Task 2: Markdown 组件库

**Files:**
- Create: `retro-skills-utils/src/markdown/rows.ts`
- Create: `retro-skills-utils/src/markdown/table.ts`
- Create: `retro-skills-utils/src/markdown/blocks.ts`
- Create: `retro-skills-utils/src/markdown/inline.ts`
- Create: `retro-skills-utils/src/markdown/errors.ts`
- Create: `retro-skills-utils/test/markdown.test.ts`
- Create: `retro-skills-utils/test/fixtures/markdown-baseline.json`
- Modify: `tools/docgen/render/index.mjs`
- Modify: `scripts/common/lib/md-table.mjs`

**Interfaces:**
- Produces: `splitRow` / `escapeCell` / `fenceMask` / `parseTableRows`；`table` / `toLines` / `tableLines` / `renderTableLines`；`h1` / `h2` / `h3` / `para` / `notes` / `bullets` / `ordered` / `blank` / `raw` / `renderBlocks` / `renderDocument` / `md`；`text` / `bold` / `italic` / `inlineCode` / `link` / `code` / `hr`；`RenderError`。

- [ ] **Step 1: 冻结基线**

用现有 `tools/docgen/render/index.mjs` 渲染一组 fixture（标题、段落、列表、表格、raw、`md()`），把输出写入 `test/fixtures/markdown-baseline.json`。

- [ ] **Step 2: 写失败测试**

```ts
import { expect, it } from 'vitest'
import { h1, para, tableLines, renderDocument } from '../src/markdown/blocks.js'

it('renders the same bytes as the legacy renderer', () => {
  const out = renderDocument([h1('标题'), para('正文')])
  expect(out).toBe('# 标题\n\n正文\n')
})
```

- [ ] **Step 3: 跑测试确认失败**

Run: `npm test -- --run test/markdown.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 4: 迁移实现**

逐文件迁移；`escapeCell` 与 `splitRow` 必须同文件；`renderDocument` 保持「有内容末尾恰一个 `\n`」；`RenderError` 码不变。

- [ ] **Step 5: 兼容层**

`tools/docgen/render/index.mjs` 改为 `export * from 'retro-skills-utils/markdown'`。
`scripts/common/lib/md-table.mjs` 改为从 lib 取 `table` / `toLines` / `RenderError`，保留 `sep: 'spaced'` + `IntakeError` 映射。

- [ ] **Step 6: 验收**

Run: `npm test; npm run check`
Expected: 全部 PASS；渲染 fixture 与基线 sha256 相同（TC-017）。

**完成判据**：Markdown 输出逐字节不变；`md-table` 语义不变；`docgen/render` 只 re-export。
**风险 / 回滚**：若字节差异，先对比 `renderDocument` 尾换行与 `table` 的 `sep`；回滚 = 恢复旧文件，lib 保留但未消费。

### Task 3: `fs/json`、`fs/atomic-write`、`text/normalize`、`diff`

**Files:**
- Create: `retro-skills-utils/src/fs/json.ts`
- Create: `retro-skills-utils/src/fs/atomic-write.ts`
- Create: `retro-skills-utils/src/text/normalize.ts`
- Create: `retro-skills-utils/src/diff/index.ts`
- Create: `retro-skills-utils/src/timing/index.ts`
- Create: `retro-skills-utils/test/fs.test.ts`
- Create: `retro-skills-utils/test/diff.test.ts`
- Create: `retro-skills-utils/test/timing.test.ts`
- Modify: `scripts/common/lib/json.mjs`
- Modify: `tools/docgen/builders/agents/atomicWrite.mjs`
- Modify: `tools/docgen/infra/baseline.mjs`
- Modify: `tools/observation-check/artifact.mjs`
- Modify: `tools/review-ledger/lib/parse.mjs`
- Modify: `scripts/rule-eval/lib/timing.mjs`

**Interfaces:**
- Produces: `readJson` / `readJsonIf` / `readJsonSafe` / `writeJson`；`writeFileAtomic`；`stripBom` / `toLf` / `normalizeText`；`compareBuffers` / `diffSet`；`durationMsOf` / `unionMs` / `safe`。

- [ ] **Step 1: 写失败测试**

覆盖：BOM 读取、坏 JSON、`writeFileAtomic` 原子替换、`diffSet` 的 ignorable 行、`normalizeText` 的 CRLF。

- [ ] **Step 2: 跑测试确认失败**

Run: `npm test -- --run test/fs.test.ts test/diff.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 迁移实现**

`writeFileAtomic` 以 `tools/docgen/builders/agents/atomicWrite.mjs` 为基准；`diff` 以 `compare.mjs` 为基准；`normalizeText` 以 `review-ledger/lib/parse.mjs` 为基准。不要带项目默认值。

- [ ] **Step 4: 消费方切换**

旧文件改为薄 re-export；`baseline.mjs` 的本地 `atomicWrite` 删除，改 import；`artifact.mjs` 的 `atomicWritePair` 改为调用 `writeFileAtomic`。

- [ ] **Step 4b: 迁移 timing 纯函数**

`scripts/rule-eval/lib/timing.mjs` 只保留 `stampStart` / `stampInterval` / `timingFileFor` / `timingFile` 等文件型 API；`durationMsOf` / `unionMs` / `safe` 改为 import `retro-skills-utils/timing`。lib 的 `./timing` 子路径必须出现在 `package.json` exports（TC-101）。

- [ ] **Step 5: 验收**

Run: `npm test; npm run check`
Expected: PASS；`rg -n "function atomicWrite|const readJson" scripts tools` 只剩兼容层，无第二份实现（TC-015）；`rg "stampStart|stampInterval|timingFileFor" retro-skills-utils` 0 命中（TC-101）。

**完成判据**：三处重复实现收敛；旧路径仍可 import。
**风险 / 回滚**：原子写在 Windows 上 rename 失败时，先确认同盘临时文件；回滚 = 恢复旧实现。

### Task 4: CLI 契约能力

**Files:**
- Create: `retro-skills-utils/src/cli/spec.ts`
- Create: `retro-skills-utils/src/cli/help.ts`
- Create: `retro-skills-utils/src/cli/envelope.ts`
- Create: `retro-skills-utils/src/cli/run.ts`
- Create: `retro-skills-utils/src/cli/args.ts`
- Create: `retro-skills-utils/test/cli.test.ts`
- Modify: `scripts/common/lib/cli.mjs`

**Interfaces:**
- Produces: `CommandSpec`、`validateSpec`、`renderHelp`、`ok` / `failEnvelope` / `Envelope`、`runCli(spec, handler, argv?)`、`fail` / `need` / `parseFlags` / `parseJsonFlag` / `isMainModule`。

- [ ] **Step 1: 写失败测试**

```ts
import { expect, it } from 'vitest'
import { runCli } from '../src/cli/run.js'

it('--help wins over --json and exits 0', async () => {
  const code = await runCli({ ...minimalSpec, name: 'demo' }, async () => 0, ['--help', '--json'])
  expect(code).toBe(0)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npm test -- --run test/cli.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 实现**

- `--help` 优先，exit 0，不写盘。
- `--json` + 用法错：stdout `{ok:false,code:'USAGE',errors:[...]}`，exit 2。
- `returns.type = 'void'` + `--json`：`{ok:true,code:'OK',data:null}`。
- `sideEffects = 'write'` 的命令在 `--help` 下不得写盘。

- [ ] **Step 4: 兼容层**

`scripts/common/lib/cli.mjs` 改为从 lib re-export；旧调用方不变。

- [ ] **Step 5: 验收**

Run: `npm test; npm run check`
Expected: PASS；`node -e "import('retro-skills-utils/cli/run')"` 可解析。

**完成判据**：`CommandSpec` 字段齐；help/json 优先级固定；无顶层副作用（TC-035、TC-088）。
**风险 / 回滚**：若 `runCli` 的 argv 解析与现有脚本冲突，先只让新命令使用，旧脚本保留 `parseFlags`。

### Task 4b: 冻结 CLI 契约

**Files:**
- Create: `data/golden/cli-contract/*.json`
- Create: `scripts/contracts/run-contract-tests.mjs`
- Modify: `package.json`（新增 `test:contract`）

**Interfaces:**
- Produces: 每个 skill-facing 命令 3 个场景（成功 / 判定红 / 用法错）的契约快照；`npm run test:contract` 比对 exit code、stdout 首末行、JSON 字段。

- [ ] **Step 1: 写失败测试**

`scripts/contracts/run-contract-tests.mjs` 读 `data/golden/cli-contract/*.json`，逐个跑命令并比对；缺快照即失败。

- [ ] **Step 2: 跑测试确认失败**

Run: `npm run test:contract`
Expected: FAIL，`data/golden/cli-contract/` 不存在或命令未实现。

- [ ] **Step 3: 冻结快照**

每个命令 3 个场景，字段 `{ command, args, exitCode, stdoutFirstLine, stdoutLastLine, jsonKeys? }`。

- [ ] **Step 4: 验收**

Run: `npm run test:contract`
Expected: PASS；命令行为变化时快照 diff 可见（TC-084、TC-085）。

**完成判据**：契约快照覆盖全部 skill-facing 命令；`npm run test:contract` 可红可绿。
**风险 / 回滚**：快照只读；改契约需同步改快照并复核。

---

## 2 跨仓 CLI（scs）

### Task 5: scs registry 与三级 help

**Files:**
- Create: `skill-common-script/src/registry.ts`
- Create: `skill-common-script/src/commands/list.ts`
- Create: `skill-common-script/src/commands/describe.ts`
- Modify: `skill-common-script/src/commands/help.ts`
- Modify: `skill-common-script/src/program.ts`
- Create: `skill-common-script/src/registry.test.ts`

**Interfaces:**
- Produces: `scs list` / `scs list --json` / `scs list <group>` / `scs help <group> <func>` / `scs help <group> <func> --json` / `scs version --json`；registry 每项含 `params` / `returns` / `exitCodes` / `examples` / `sideEffects`。

- [ ] **Step 1: 写失败测试**

断言：`scs list --json` 可 JSON.parse；每个命令有 `params/returns/exitCodes/examples`；缺失时 `scs doctor` exit 1。

- [ ] **Step 2: 跑测试确认失败**

Run: `npm test -- --run src/registry.test.ts`
Expected: FAIL。

- [ ] **Step 3: 实现 registry 与命令**

`group` 只能是 `common` 或真实 skill 目录名；非 TTY 或零参数不得交互；`scs version --json` 输出 `{name,version,node,minSkillVersion}`。

- [ ] **Step 3b: 版本契约**

实现 `scs doctor --skill <name>`：读 skill 元数据 `requiresScs`，与 `scs version --json` 比对，不满足 exit 1（TC-027）。

- [ ] **Step 4: 验收**

Run: `npm run build; npm test; scs list --json; scs help check observable --json`
Expected: 输出可解析；字段齐（TC-021..TC-027）。

**完成判据**：`scs doctor` 对缺字段判红；help/list 有快照测试。
**风险 / 回滚**：registry 与现有 commander 注册重复时，保留旧注册为薄适配；回滚 = 恢复 `program.ts`。

### Task 6: scs 现有命令按 group 归位

**Files:**
- Modify: `skill-common-script/src/commands/check.ts`
- Modify: `skill-common-script/src/commands/ledger.ts`
- Modify: `skill-common-script/src/commands/eval.ts`
- Modify: `skill-common-script/src/commands/time.ts`
- Create: `skill-common-script/src/commands/time.test.ts`

**Interfaces:**
- Produces: 旧命令仍可用；新增 `--json` 信封；`scs time --datetime` / `--iso` / `--json`。

- [ ] **Step 1: 写失败测试**

`scs time --json` 输出含 `iso` / `datetime` / `epoch`；旧 `scs time` 仍输出 `HH:MM:SS`。

- [ ] **Step 2: 跑测试确认失败**

Run: `npm test -- --run src/commands/time.test.ts`
Expected: FAIL。

- [ ] **Step 3: 实现**

保留旧命令名；新增 group 别名；所有 skill-facing 命令支持 `--json`。

- [ ] **Step 4: 验收**

Run: `npm test; scs time; scs time --json`
Expected: 旧输出不变；JSON 可解析（TC-083、TC-087）。

**完成判据**：旧命令不破坏；`--json` 信封稳定。
**风险 / 回滚**：别名冲突时只保留旧名，新 group 名延期。

---

## 3 项目命令自描述

### Task 7: `data/cli-inventory.json` 与 `check-cli-help`

**Files:**
- Create: `data/cli-inventory.json`（由 registry 生成）
- Create: `scripts/common/checks/check-cli-help.mjs`
- Create: `scripts/common/checks/check-cli-help.test.mjs`
- Create: `scripts/common/checks/check-legacy-paths.mjs`
- Create: `scripts/common/checks/check-legacy-paths.test.mjs`
- Create: `scripts/common/tools/build-cli-inventory.mjs`

**Interfaces:**
- Produces: inventory 字段 `{ command, type, group, help, json, returnsType, sideEffects, specSource? }`；`check-cli-help` 判 skill-facing 命令是否有 `--help`；`check-legacy-paths --phase=live|shim`。

- [ ] **Step 1: 写失败测试**

构造缺 `--help` 的命令 → `check-cli-help` exit 1；构造 `tools/` 活引用 → `--phase=live` exit 1；构造扫描 0 文件 → 按 R-2 裁决 exit 1 或 0。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/common/checks/check-cli-help.test.mjs`
Expected: FAIL。

- [ ] **Step 3: 实现**

`check-cli-help` 从 inventory 读 skill-facing 集合；`check-legacy-paths` 输出 `scanned=N`、`excluded`、`allowlist`（按 R-2 裁决）。

- [ ] **Step 3b: 新增 inventory 生成器**

Create `scripts/common/tools/build-cli-inventory.mjs`：扫 scs registry + 项目命令 spec 文件（按 R-1 裁决决定是否写 `specSource`），输出 `data/cli-inventory.json`；在 `npm run check` 前先跑。

- [ ] **Step 4: 暂不接入 check-all**

先创建门禁；接入放到 Task 8 完成 `--help` 之后，避免 Task 7 收尾时 `check-cli-help` 对现存命令必红。

- [ ] **Step 5: 验收**

Run: `node scripts/common/checks/check-cli-help.mjs --warn-only; node scripts/common/checks/check-legacy-paths.mjs --phase=live`
Expected: warn-only 不判红；legacy live exit 0。Task 8 完成后改为 fail。

**完成判据**：inventory 是唯一清单；门禁能红能绿。
**风险 / 回滚**：清单与 registry 不同源时，按 R-1 裁决加 `specSource` 或只校验 scs 侧。

### Task 8: 给 skill-facing 项目命令加 `--help` / `--json`

**Files:**
- Modify: `scripts/rule-eval/eval/rule-exec.mjs`
- Modify: `scripts/rule-eval/eval/rule-questions.mjs`
- Modify: `scripts/rule-eval/eval/rule-run.mjs`
- Modify: `scripts/rule-eval/eval/rule-report.mjs`
- Modify: `scripts/rule-eval/eval/rule-report-index.mjs`
- Modify: `scripts/dev-workflow/checks/check-gate-record.mjs`
- Modify: `scripts/dev-workflow/checks/scope-sweep.mjs`
- Modify: `scripts/dev-workflow/checks/check-plan.mjs`
- Modify: `scripts/common/doc/md-table.mjs`
- Modify: `skills/agent-modeling/scripts/verify.mjs`
- Modify: `skills/agent-modeling/scripts/render.mjs`
- Create: `scripts/contracts/cli-help.test.mjs`
- Create: `scripts/contracts/no-skills.test.mjs`

**Interfaces:**
- Consumes: `runCli` / `CommandSpec`。
- Produces: 每个命令 `--help` exit 0；`returns.type=json` 的命令 `--json` 输出信封。

- [ ] **Step 1: 写失败测试**

对每个命令跑 `--help`，断言 exit 0 且 stdout 含 `用法` / `参数` / `退出码`；写文件命令跑 `--help` 后目标文件不变。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/contracts/cli-help.test.mjs`
Expected: FAIL，多数命令无 `--help`。

- [ ] **Step 3: 逐个接入**

先 pilot `rule-exec`：加 spec，保留旧输出；再批量接入其余命令。`--json` 只加在 `returns.type=json` 的命令。

- [ ] **Step 3b: 接入门禁**

在 `scripts/check-all.mjs` 增加 `check-cli-help`；失败首行 `check-cli-help fail`。此时所有 skill-facing 命令已有 `--help`，收尾可绿。

- [ ] **Step 3c: 无 skills 独立运行验收**

Create `scripts/contracts/no-skills.test.mjs`：删 `skills/` 的 fixture 中，逐个 `type=skill-facing` 命令跑 `--help` 与一次真实执行，exit 0（TC-099）。

- [ ] **Step 4: 验收**

Run: `node --test scripts/contracts/cli-help.test.mjs; npm run check`
Expected: PASS；`--help` 无副作用（TC-030、TC-032、TC-088）。

**完成判据**：skill-facing 命令全部有 `--help`；`--json` 信封稳定。
**风险 / 回滚**：旧输出依赖字面串的命令，保留人读输出；`--json` 为新增分支。

### Task 9: 改写 skill 文档

**Files:**
- Modify: `skills/rule-eval/SKILL.md`
- Modify: `skills/dev-workflow/SKILL.md`
- Modify: `skills/modeling-conventions/SKILL.md`
- Modify: `skills/parliament-ledger/SKILL.md`
- Modify: `skills/agent-modeling/SKILL.md`
- Modify: `skills/rule-eval/references/lessons.md`
- Modify: `skills/dev-workflow/references/*.md`（含命令串的段落）
- Modify: `skills/rule-modeling/SKILL.md`
- Modify: `skills/assertion-quality/SKILL.md`
- Modify: `skills/carrier-conventions/SKILL.md`

**Interfaces:**
- Produces: 每个 skill 文档只保留「何时调用 + 一条命令 + `--help` 指针」；参数表删除。

- [ ] **Step 1: 生成待改清单**

Run: `rg -n "node scripts/" skills -g "*.md"`
Expected: 输出全部命中；逐条决定「保留一条命令」还是「删除」。

- [ ] **Step 2: 改文档**

把参数表替换为：

```text
参数、返回值与退出码以 `node <cmd> --help` 为准；需要机读时加 `--json`。
```

- [ ] **Step 3: 验收**

Run: `node scripts/common/checks/check-cli-help.mjs; rg -n "^\\|.*--[a-z]" skills -g "*.md"`
Expected: 门禁 exit 0；无复制参数表（TC-036、TC-037）。

**完成判据**：skill 文档无参数表；命令仍可执行。
**风险 / 回滚**：若某段是「示例」而非参数表，保留示例但加 `--help` 指针；回滚 = git 恢复该文件。

---

## 4 retro-skills 布局

### Task 10: TS 构建与 `src/` / `data/` 拆分

**Files:**
- Create: `tsconfig.json`
- Create: `tsconfig.build.json`
- Create: `src/`（docgen、execution-matrix、review-ledger、observation-check、eval-repro、scope-sweep）
- Create: `data/`（docgen models、scope-sweep 配置）
- Modify: `package.json`（`agents:generate` / `rules:generate` 指向 `dist/*.js`）
- Modify: `scripts/check-all.mjs`
- Modify: 所有 `tools/` import

**Interfaces:**
- Produces: `src/` → `dist/`；`data/` 只读数据；`scripts/` 通过 `dist` 引用。

- [ ] **Step 1: 写失败测试**

`node dist/docgen/builders/cli.js --help` 可运行；`Get-ChildItem src -Recurse -Filter *.json` 为 0。

- [ ] **Step 2: 跑测试确认失败**

Run: `npm run build`
Expected: FAIL，`src/` 不存在或 tsconfig 缺失。

- [ ] **Step 3: 建 tsconfig 与目录**

`include: ["src/**/*.ts"]`；`exclude: ["scripts/**", "data/**", "**/*.test.ts"]`；`outDir: dist`。

- [ ] **Step 4: 分批搬迁**

按 mapping.md 搬代码与数据；每批后跑 `npm run check`。`tools/` 保留兼容层。

- [ ] **Step 5: 验收**

Run: `npm run build; npm run check; node scripts/common/checks/check-legacy-paths.mjs --phase=live`
Expected: build/check 绿；live 门禁 exit 0（TC-042、TC-044、TC-090）。

**完成判据**：`src/` 无数据；`tools/` 只剩兼容层；旧活引用清零。
**风险 / 回滚**：按批回滚；兼容层未删前可恢复旧 import。

### Task 11: dev-workflow 参数化与配置

**Files:**
- Create: `.dev-workflow.json`
- Modify: `scripts/dev-workflow/checks/check-gate-record.mjs`
- Modify: `scripts/dev-workflow/checks/scope-sweep.mjs`
- Modify: `scripts/dev-workflow/checks/check-plan.mjs`
- Modify: `scripts/dev-workflow/checks/check-current-plans.mjs`
- Modify: `skills/dev-workflow/SKILL.md`

**Interfaces:**
- Consumes: `.dev-workflow.json` 的 `recordsDir` / `roles` / `limits` / `planLimits` / `scope` / `reviewDirs` / `checkCommand`。
- Produces: 空项目 + 配置可跑检查；无配置时用本仓默认。

- [ ] **Step 1: 写失败测试**

空项目 fixture（含 1 份六列齐、① 证据非空的 `gate-record.md`）跑 `check-gate-record --root <fixture> --config <fixture>/.dev-workflow.json`，exit 0；删配置后按本仓默认跑。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/dev-workflow/checks/check-gate-record.test.mjs`
Expected: FAIL，参数未实现。

- [ ] **Step 3: 实现参数化**

所有默认值从配置读；命令行参数覆盖配置；`--config` 缺失时用本仓 `.dev-workflow.json`。

- [ ] **Step 4: 验收**

Run: `node scripts/dev-workflow/checks/check-gate-record.mjs --root tmp/tc-empty; node scripts/dev-workflow/checks/scope-sweep.mjs --root tmp/tc-empty --check`
Expected: exit 0；默认值不绑仓（TC-058..TC-065）。

**完成判据**：空项目可跑；角色/阈值/目录全部可配置。
**风险 / 回滚**：配置字段过多时只保留目录/角色/阈值/命令；回滚 = 恢复写死默认值。

---

## 5 生成物与技能清理

### Task 12: `output/` 与 aas

**Files:**
- Modify: `tools/docgen/builders/cli.mjs`（或迁移后的 `src/docgen/builders/cli.mjs`）
- Modify: `agent-assets-sync/sync.config.json`
- Modify: `.gitignore`（按 Q-1）
- Modify: `package.json`（生成前置）

**Interfaces:**
- Produces: docgen 写 `output/agents` / `output/rules`；aas 源指向 `output/`；安装目标 realpath 与 sha256 校验。

- [ ] **Step 1: 写失败测试**

fresh clone fixture 跑 `npm run agents:generate; npm run rules:generate`，`output/` 有产物；`aas sync` 后安装目标 realpath 指向 `output/`。

- [ ] **Step 2: 跑测试确认失败**

Run: `npm run agents:generate`
Expected: FAIL 或仍写 `agents/`。

- [ ] **Step 3: 改生成目标与 aas**

- docgen 输出目录改 `output/`；
- aas `srcDir` 改 `output/`（Q-1=ignored；Q-2=保持 aas）；`.gitignore` 加 `output/`；
- `aas sync` 增加 sha256 校验。

- [ ] **Step 4: 验收**

Run: `npm run agents:generate; npm run rules:generate; npm run check; aas sync`
Expected: 全部 exit 0；安装目标 hash 一致（TC-052..TC-057、TC-095）。

**完成判据**：fresh clone 可生成并检查；aas 装的是新产物。
**风险 / 回滚**：若 `output/` ignored，CI 必须生成；回滚 = 改回旧目标并恢复 aas 配置。

### Task 13: skills 清理与拷走测试

**Files:**
- Move: `skills/agent-modeling/scripts/*` → `src/agent-modeling/` 或 `scripts/agent-modeling/`
- Modify: `skills/agent-modeling/SKILL.md`
- Modify: `skills/agent-modeling/references/*.md`
- Modify: `skills/parliament-ledger/SKILL.md`
- Create: `scripts/contracts/skill-copy.test.mjs`

**Interfaces:**
- Produces: skill 目录无可分发项目工具；SKILL.md 命令指向 scs / 项目 CLI；拷走测试通过。

- [ ] **Step 1: 写失败测试**

空目录拷 `skills/agent-modeling`，按 SKILL.md 执行；预期当前失败（依赖 `tools/docgen`）。

- [ ] **Step 2: 搬脚本**

`verify.mjs` / `render.mjs` / `args.mjs` 搬到 `scripts/agent-modeling/` 或 `src/agent-modeling/`；skill 文档改指向新入口。

- [ ] **Step 3: 验收**

Run: `scs check skills; node --test scripts/contracts/skill-copy.test.mjs`
Expected: 0 findings；拷走测试通过（TC-039、TC-049）。

**完成判据**：skills 只留可分发资产；拷走可运行或明确依赖 scs。
**风险 / 回滚**：若技能必须自带脚本，改为参数化引擎路径；回滚 = 恢复脚本位置。

> **落地注（2026-11-28 批次，原文不改、判据不改、checkbox 不勾）**：本段的文件落点与 `testcase:520` 的样例技能与实际不符，偏差与判定依据统一登记在 [`docs/reports/acceptance/20261128125452-retro-skills-layering/task13-deviations.md`](../../reports/acceptance/20261128125452-retro-skills-layering/task13-deviations.md)；执行结果以该表 + `scripts/common/checks/skill-copy.test.mjs` 为准。

### Task 13.5: 分阶段回滚演练

**Files:**
- Create: `docs/reports/acceptance/20261128125452-retro-skills-layering/rollback-drill.md`

**Interfaces:**
- Produces: S1–S7 每个阶段按 §5 回滚列执行一次的记录；对应 TC-074..TC-079。

- [ ] **Step 1: 逐阶段回滚**

对 S1、S2、S3、S4、S5、S6、S7 各做一次反向操作，恢复后跑 `npm run check`。

- [ ] **Step 2: 记录**

`rollback-drill.md` 每行：`阶段 | 回滚动作 | 恢复命令 | check 结果 | 残留`。

- [ ] **Step 3: 验收**

Run: `npm run check`
Expected: 全部阶段回滚后仍绿；`git status --porcelain` 无残留（TC-074..TC-079）。

**完成判据**：AC-20 有实测记录，不是只在风险表写一句。
**风险 / 回滚**：演练只动临时文件与兼容层；每步可正向恢复。

### Task 14: 删除兼容层与最终验收

**Files:**
- Delete: `tools/execution-matrix/markdown-rows.mjs`（若已是兼容层）
- Delete: `tools/docgen/render/index.mjs`（兼容层）
- Delete: `scripts/common/lib/{json,cli,md-table}.mjs` 中的兼容层（若已无调用）
- Modify: `package.json`（依赖版本从 `file:` 切到发布版本）

- [ ] **Step 1: 跑 shim 门禁**

Run: `node scripts/common/checks/check-legacy-paths.mjs --phase=shim`
Expected: exit 0；兼容层清单为空或仅允许项。

- [ ] **Step 2: 删除兼容层**

按 S7 清单删除；每删一个跑 `npm run check`。

- [ ] **Step 3: 切换 npm 版本**

用户发布后，把 `file:../retro-skills-utils` 改为 `^0.1.0`；import 不变。

- [ ] **Step 4: 最终验收**

Run: `npm run check; npm test; scs list --json; aas sync`
Expected: 全部 green；AC-1..AC-21 有证据（TC-001..TC-101）。

**完成判据**：兼容层为 0；`npm run check` 绿；aas 通过；版本切换不改代码。
**风险 / 回滚**：删除前逐个确认无调用；回滚 = git 恢复该文件。

---

## 依赖顺序

```text
Task 0（决策/inventory）
  → Task 1（lib 骨架）
    → Task 2（markdown）
    → Task 3（fs/text/diff）
    → Task 4（cli）
      → Task 5（scs registry）
      → Task 6（scs 命令归位）
      → Task 7（inventory/门禁）
        → Task 8（项目命令 help/json）
          → Task 9（skill 文档）
            → Task 10（src/data）
              → Task 11（dev-workflow）
                → Task 12（output/aas）
                  → Task 13（skills 清理）
                    → Task 14（删兼容层/最终验收）
```

## 风险与回滚总表

| 风险 | 触发 | 回滚 |
|---|---|---|
| 共享库破坏输出 | Markdown 字节差异 | 恢复旧文件；lib 保留未消费 |
| 兼容层漂移 | 旧路径仍有实现 | `check-legacy-paths --phase=shim` 判红 |
| 命令串未替换 | skill 仍写旧路径 | `check-cli-help` 判红；按 mapping 回改 |
| `output/` fresh clone 失败 | 未生成 | 生成前置门；回滚生成目标 |
| aas 装旧产物 | 源路径未改 | 恢复 `agents/`/`rules/` 源；重跑 sync |
| dev-workflow 默认值绑仓 | 未读配置 | 恢复写死默认值，逐项参数化 |
| 版本漂移 | 双仓不同步 | 锁版本；`scs version --json` 检查 |
| 范围蔓延 | 所有脚本都加 help | inventory 只列 skill-facing |

## 待裁决（执行前必须关闭）

- Q-1：已裁（用户，2026-11-27）→ `output/` 入 `.gitignore` + CI 校验。
- Q-2：已裁（用户，2026-11-27）→ 保持 aas sync，不并入 scs。
- R-1：已裁（用户，2026-11-27）→ A 加 `specSource` 并回指比对。
- R-2：已裁（用户，2026-11-27）→ A `scanned >= 1` 否则 exit 1。
