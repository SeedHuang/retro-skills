# retro-skills 分层与共享库改造（Design Spec）测试用例

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `src/review-ledger/**` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> 被测 spec：`docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md`（下称 spec，`spec:N` 指该文件第 N 行）。
> 上游 PRD：`docs/prd/20261127192522-retro-skills-layering/index.md`（下称 PRD）。
> **编写者**：`senior-sdet`（实例标识 `senior-sdet/2026-11-27/retro-skills-layering`）。
> **独立性声明**：未参与 spec 编写、未参与实现、在独立上下文编写。本文件不继承 spec 作者的判断；未改 spec、未改 `src/`、`tools/`、`scripts/`、`skills/`、`package.json`，未写 `progress.md`，未写 `gate-record.md`。
> **写入范围声明**：本次只写本文件（`docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md`）；无其它写盘，无越界处置动作。
> **修订记录**：
> · `2026-11-27` **第 5 轮（spec 补 `./timing` 承接）**：① TC-005 导出键 17 → **18**，加入 `./timing` 并断言 `retro-skills-utils/timing` 可解析；② TC-006 子路径 16 → **18**，`timing` 导出名入断言；③ TC-101 前置改为「spec §4.1 的 `./timing` 已存在 + plan Task 3 Step 4b 已完成」，判据仍为「lib 含 `durationMsOf/unionMs/safe`、不含文件型 API」并补项目侧 import 校验；④ TC-027 / TC-099 / TC-100 复核与最新 spec / plan 一致（`scs doctor --skill`、AC-21、`scs time` 四形态）；⑤ 重挂 §3 / §4.1 / §4.2 / §4.3 锚点到第 5 轮 spec（AC-1..AC-21 = spec:460-480，F1..F12 = spec:434-445）；⑥ R-1 / R-2 标注为 spec 已登记待裁决（spec:581 / spec:582）。TC 总数不变（101）。
> · `2026-11-27` **第 4 轮（交付审计回修）**：关闭 P1-13（`node scripts/` 计数口径：52 处 / 15 文件 → **50 处 / 13 文件**，并写全取数命令）、P1-14（判据里的 bash 专有语法全部改为 PowerShell 5 等价命令 + 新增附录 C 对照表）；新增 TC-099（AC-21）、TC-100（`scs time` 四形态）、TC-101（`retro-skills-utils/timing` 只收纯函数）；TC-027 改为 `scs doctor --skill` 判 `requiresScs`（删 `minSkillVersion` 双支）；AC 账扩到 AC-21。
> · `2026-11-27` **第 3 轮（对齐第 3 轮 spec，562 行）**：修 N-1..N-7 / #6 / S-a 共 9 条——① AC-10 与 S7 改用统一门禁 `check-legacy-paths.mjs --phase=live|shim`（TC-044 / TC-094 重写，新增 TC-096 / TC-097）；② `data/quality/inventory.json` 成为盘点产出（TC-091 重写，新增 TC-098）；③ aas 改「realpath 指向 `output/` + 按 `nameTemplate` 映射后 sha256 一致」（TC-054 / TC-095 重写）；④ 清单增 `returnsType` / `sideEffects` 且必须等于 `CommandSpec`（TC-086 重写）；⑤ `void` 命令接 `--json` 固定输出 `{ok:true,code:"OK",data:null}`（TC-088 由「二选一」收紧为单支）；⑥ 术语统一「兼容层（薄 re-export）」（TC-016 / TC-092 改词）；⑦ AC-12 合法账最小集（六列齐 + ① 行证据非空）落到 TC-058；⑧ AS-14 落下 PowerShell 5 方言约定（§0.6）；⑨ 新增 TC-096–TC-098。
> · `2026-11-27` **第 2 轮（对齐第 2 轮 spec）**：重挂锚点、改写 TC-010/011/025/027/028/029/031/032/035/036/037/044/051/052/054/058/084/085、新增 TC-086–TC-095、§6 改三栏。
> · `2026-11-27` **第 1 轮**：初版 85 条 + §6 建议 16 主 3 附。
> 状态：定稿（每个 TC 五要素齐全；§4 覆盖账 AC-1..AC-21 / F1..F12 / S0..S8 无空格）｜最后更新：`2026-11-27`（第 4 轮）

**适用范围**：仓库 `retro-skills`（工作区 `d:\Seed\retro-skills`）及其三个外部对象 `d:\Seed\skill-common-script`（scs）、`d:\Seed\agent-assets-sync`（aas）、待建的 `d:\Seed\retro-skills-utils`（共享库）；时点 `2026-11-27`。本文件的事实结论只在该范围与这一时点成立。
**回答目标**：为 spec 编写可执行、可观测、可复跑的验收用例，回答「每条 AC / 每个失败面 / 每个迁移状态的进入与退出是否都有独立判据，以及 spec 里哪些点判不了」。
**取数隔离**：本席**不执行任何命令**；下列命令是给复跑者的判据，不是本轮已执行的结果。本轮只用 Read / Glob / Grep 三个只读工具取证。
**输出约定**：命令默认在仓库根执行；破坏性步骤只落 `tmp/tc-*` 夹具（`tmp/` 受 [.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)「`tmp/`」覆盖）。凡必须落真树才能证明「判别力」的探针用例（TC-043 / TC-045 / TC-091 / TC-097），一律写成「探针 → 断言红 → 立即删除 → `git status --porcelain` 复原」。

### 0.6 命令方言（按 spec:544 AS-14）

1. **默认 PowerShell 5**：`Get-ChildItem` / `Get-FileHash` / `Test-Path` / `Select-String` / `Compare-Object`；**不使用** bash 专有语法（`$(...)` 进程替换、`diff <(...)`、`comm`、`tr -d`、`&&` 串联多语句、`/dev/null` 重定向）。**审计 P1-14 已关闭：正文判据已全部改为 PS 等价形态，替换规则见附录 C。**
2. **`rg` 模式一律单引号**：`rg -c 'export \* from'`（spec:544「`rg` 作为跨平台二进制，模式用单引号」）。本文件正文里凡保留的双引号形态（如引用 spec 原文 spec:378）以单引号作为执行形态。
3. **退出码取法**：PowerShell 用 `$LASTEXITCODE`；本文件写 `exit=N` 时指该值。
4. **多命令串联**：分别执行并各自记 `$LASTEXITCODE`，不用 `&&`。
5. **`spec:N` 的读法**：引号内的原文子串是权威锚；行号以第 5 轮 spec 为准（`./timing` 使其整体后移：AC 表 = spec:460-480，F 表 = spec:434-445，允许清单 = spec:384-386）。§3 / §4.1 / §4.2 / §4.3 与 TC-005 / TC-006 / TC-027 / TC-099 / TC-100 / TC-101 已逐个重挂；其余 TC 若引号原文能唯一命中，按原文重定位即可，不改判据。

---

## 0 存量数据保护声明（先读这里）

1. 夹具落点只有 `tmp/tc-u-*`、`tmp/tc-lay-*`、`tmp/tc-empty`、`tmp/tc-fresh`、`tmp/tc-contract`；`tmp/` 已被 [.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)「`tmp/`」覆盖。
2. 真数据目录**只读不改**：`tools/docgen/models/**`、`data/**`（迁移后）、`output/**`（迁移后）、`docs/**` 历史记录。
3. 需要触真树的用例（TC-043 / TC-045 / TC-091 / TC-097 / TC-098）只允许新建**未 track** 的探针文件，且必须同轮删除并断言 `git status --porcelain` 与前置一致。
4. 本席无命令权限，无法读 git 历史；凡需要「迁移前基线」的判据（AC-3 / AC-10 / F9 / AC-20）一律写成两段式：TC-002 先把基线落 `tmp/tc-baseline/`，后续用例只与该基线比对。
5. 涉及 `~/.trae-cn/**` 的用例（TC-054 / TC-055 / TC-095）只断言**安装后的文件存在、sha256 与链接指向**，不删除用户已有安装。

---

## 1 当前实现基线（如实记录；断言仍以 spec 为准）

| # | 事实 | 依据锚（path:line + 原文子串） |
|---|---|---|
| 1 | 全仓检查入口与末行判据 | [package.json:5](file:///d:/Seed/retro-skills/package.json#L5)「`"check": "node scripts/check-all.mjs"`」；[check-all.mjs:670](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L670)「`console.log('check 全部通过')`」 |
| 2 | 仓库没有 `npm run generate` 聚合脚本；真实入口是 `agents:generate` / `rules:generate`（新 AC-14 已改用这两条） | [package.json:17](file:///d:/Seed/retro-skills/package.json#L17)「`"agents:generate": "node tools/docgen/builders/cli.mjs generate --kind agent"`」；[package.json:24](file:///d:/Seed/retro-skills/package.json#L24)「`"rules:generate": "node tools/docgen/builders/cli.mjs generate --kind rule"`」 |
| 3 | `src/`、`data/`、`output/`、`dist/` 四目录当前都不存在 | 本文件写作前 Glob `src/**/*`、`{output,data}/**/*` 均 0 命中；`dist/` 由 spec:277「`src/` 编译到 `dist/`」新建 |
| 4 | `tools/` 除 6 个引擎子目录外还有 `tools/quality`（**spec:294 已纳入迁移第 9 条，并要求产出 `data/quality/inventory.json`**） | Glob `tools/*/*` 命中 `D:\Seed\retro-skills\tools\quality\.inspector-annotations.json`；spec:294「`tools/quality/**`：先盘点；代码 → `src/quality`，注解/配置 → `data/quality`；盘点产出 `data/quality/inventory.json`」 |
| 5 | `scripts/` 已按归属分组（不是 spec §1.1 描述的「按技术形态分 5 组」） | Glob `scripts/**/*.mjs` 命中 `scripts/common/**`、`scripts/rule-eval/**`、`scripts/dev-workflow/**`、`scripts/docs-placement/**`、`scripts/agent-modeling/**` |
| 6 | `scripts/common/lib/repo-root.mjs` 已存在（根定位单源已落地） | [repo-root.mjs](file:///d:/Seed/retro-skills/scripts/common/lib/repo-root.mjs)；被 [scope-sweep.mjs:13](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/scope-sweep.mjs#L13)「`import { REPO } from '../../common/lib/repo-root.mjs'`」引用 |
| 7 | scope-sweep 默认配置/基线仍硬编码在 `tools/scope-sweep/` | [scope-sweep.mjs:16](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/scope-sweep.mjs#L16)「`export const DEFAULT_CONFIG = 'tools/scope-sweep/keywords.json';`」；[:17](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/scope-sweep.mjs#L17)「`export const DEFAULT_BASELINE = 'tools/scope-sweep/baseline.json';`」 |
| 8 | dev-workflow 检查仍在 import `tools/`（正是 F3/F7 的病灶） | [check-gate-record.mjs:12](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-gate-record.mjs#L12)「`import { splitRow, fenceMask } from '../../../tools/execution-matrix/markdown-rows.mjs'`」；[check-plan.mjs:14](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-plan.mjs#L14)「`import { splitRow, fenceMask } from '../../../tools/execution-matrix/markdown-rows.mjs'`」 |
| 9 | 角色表与阈值写死在代码里（F12 的现状形态） | [check-gate-record.mjs:21](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-gate-record.mjs#L21)「`export const LIMITS = Object.freeze({ fileBytes: 40 * 1024, row: 800, criteria: 300, evidence: 250, verdict: 120 })`」；[:34](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-gate-record.mjs#L34)「`'①': ['用户'], '②': ['审计'], '②→③': ['审计'], '③': ['审计'], '④': ['sdet'], '⑤': ['用户'],`」 |
| 10 | records 目录写死为 `docs/devworkflows` | [check-gate-record.mjs:15](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-gate-record.mjs#L15)「`export const RECORD_DIR = 'docs/devworkflows'`」 |
| 11 | 计划门三阈值写死 | [check-plan.mjs:16](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-plan.mjs#L16)「`const SPEC_MAX = 350`」；[:17](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-plan.mjs#L17)「`const TC_MAX = 80`」；[:18](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-plan.mjs#L18)「`const ROUNDS_MAX = 3`」 |
| 12 | `.dev-workflow.json` 当前不存在 | 本文件写作前 Glob `.dev-workflow.json` 0 命中 |
| 13 | `md-table` 是适配层（`sep: 'spaced'` + `RenderError → IntakeError`） | [md-table.mjs:3](file:///d:/Seed/retro-skills/scripts/common/lib/md-table.mjs#L3)「`import { table, toLines, RenderError } from '../../../tools/docgen/render/index.mjs'`」；[:14](file:///d:/Seed/retro-skills/scripts/common/lib/md-table.mjs#L14)「`return table({ headers, rows, align, sep: 'spaced' })`」 |
| 14 | 表格 `sep` 只影响分隔行；表头/数据行恒带空格 | [index.mjs:49](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L49)「`export function table({ headers, rows = [], align = [], sep = 'compact' } = {}) {`」；[:58](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L58)「`const rowLine = (cells) => ...`（用竖线包裹每个单元格）」 |
| 15 | `renderDocument` 有内容时末尾恰一个 `\n`，空数组返回 `''` | [index.mjs:97](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L97)「`export function renderDocument(blocks) {`」；[:99](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L99)「`return out === '' ? '' : \`${out.replace(/\n+$/, '')}\n\``」 |
| 16 | `escapeCell` 与 `splitRow` 同文件（互逆口径） | [markdown-rows.mjs:56](file:///d:/Seed/retro-skills/tools/execution-matrix/markdown-rows.mjs#L56)「`export function escapeCell(v) {`」；[:76](file:///d:/Seed/retro-skills/tools/execution-matrix/markdown-rows.mjs#L76)「`export function fenceMask(lines) {`」 |
| 17 | `readJson` 单源已存在（迁移对象） | [json.mjs:7](file:///d:/Seed/retro-skills/scripts/common/lib/json.mjs#L7)「`export const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))`」 |
| 18 | CLI 样板单源已存在（迁移对象） | [cli.mjs:8](file:///d:/Seed/retro-skills/scripts/common/lib/cli.mjs#L8)「`export function fail(exitCode, message, code) {`」；[:25](file:///d:/Seed/retro-skills/scripts/common/lib/cli.mjs#L25)「`export function parseFlags(argv, { booleanFlags = [], repeatable = [], onUnknown } = {}) {`」 |
| 19 | scs 当前**没有** `list` 命令，也没有 `--json` 信封 | [program.ts:20-24](file:///d:/Seed/skill-common-script/src/program.ts#L20-L24)「`registerTimeCommand(program); registerLedgerCommands(program); registerCheckCommands(program); registerEvalCommands(program); registerHelpCommand(program);`」 |
| 20 | scs 版本是 commander 的纯文本 `--version`，不是 `version --json` | [program.ts:18](file:///d:/Seed/skill-common-script/src/program.ts#L18)「`.version(version)`」 |
| 21 | scs `help` 的文本形态已含退出码三行 | [help.ts:3-8](file:///d:/Seed/skill-common-script/src/commands/help.ts#L3-L8)「`'退出码', '  0 = 通过（无不合格项）', '  1 = 有不合格项', '  2 = 用法或读取错误'`」 |
| 22 | scs 包无 `exports` / `sideEffects` 字段（共享库契约的新形态尚未出现） | [package.json:2-8](file:///d:/Seed/skill-common-script/package.json#L2-L8)「`"name": "skill-common-script", "version": "0.2.2", "description": "常用脚本 CLI 工具", "type": "module", "bin": {"scs": "dist/index.js"}`」 |
| 23 | aas 的同步源是 `rules` / `skills` / `agents` 三条（不是 `output/`） | [sync.config.json:15](file:///d:/Seed/agent-assets-sync/sync.config.json#L15)「`"srcDir": "rules"`」；[:24](file:///d:/Seed/agent-assets-sync/sync.config.json#L24)「`"srcDir": "skills"`」；[:35](file:///d:/Seed/agent-assets-sync/sync.config.json#L35)「`"srcDir": "agents"`」 |
| 24 | skill 目录里仍有 3 个项目工具脚本，且 `render.mjs` 跨仓依赖 `tools/` | [render.mjs:6](file:///d:/Seed/retro-skills/skills/agent-modeling/scripts/render.mjs#L6)「`import { renderModel } from '../../../tools/docgen/models/agents/render/index.mjs'`」 |
| 25 | skill 文档（`skills/**/*.md`）里 `node scripts/` 出现 50 处 / 13 个文件（F4 的基数） | 取数命令 `rg -c "node scripts/" skills -g "*.md"` → 输出末行「`Found 50 total occurrences across 13 files`」 |
| 26 | `agents/` 与 `rules/` 产物当前在仓库根，`output/` 未被 `.gitignore` 覆盖 | [.gitignore](file:///d:/Seed/retro-skills/.gitignore) 全文 29 行无 `output` 条目；Glob `{rules,agents}/*.md` 命中 1+18 个文件 |
| 27 | dev-workflow 技能文档把两条命令写死在正文（F7 的病灶） | [SKILL.md:60](file:///d:/Seed/retro-skills/skills/dev-workflow/SKILL.md#L60)「`` `node scripts/dev-workflow/checks/check-gate-record.mjs` ``」；[:62](file:///d:/Seed/retro-skills/skills/dev-workflow/SKILL.md#L62)「`` `node scripts/dev-workflow/checks/scope-sweep.mjs --check` ``」 |
| 28 | 出口判据字面串 | [SKILL.md:64](file:///d:/Seed/retro-skills/skills/dev-workflow/SKILL.md#L64)「`前者 `tasks N rows R bad 0` 且末行 `gate-record ok`；后者 exit 0（`sweep ok`）`」 |
| 29 | 共享库 `retro-skills-utils` 当前不存在 | Glob `d:\Seed\*/package.json` 命中 12 个包，无 `retro-skills-utils` |
| 30 | `data/cli-inventory.json` 当前不存在（spec:233 指定它做 skill-facing 清单载体，7 字段） | Glob `data/**/*` 0 命中；spec:233「字段 `{ command, type, group, help, json, returnsType, sideEffects }`。由 registry 生成，`returnsType` 必须等于 `CommandSpec.returns.type`」 |
| 31 | `data/golden/cli-contract/*.json` 与 `npm run test:contract` 当前都不存在（F9 新契约） | `package.json` 的 scripts 键（第 4–37 行）无 `test:contract`；Glob `data/**/*` 0 命中 |
| 32 | `$R/tsconfig.json` 与 `tsconfig.build.json` 当前不存在 | Glob `d:/Seed/retro-skills/tsconfig*.json` 0 命中；spec:277「`tsc -p tsconfig.build.json`，`outDir: dist`」 |
| 33 | scs 版本契约要求 4 字段，当前只能拿到 `version` | [program.ts:18](file:///d:/Seed/skill-common-script/src/program.ts#L18)「`.version(version)`」；spec:238「`{ "name": "scs", "version": "0.3.0", "node": ">=20", "minSkillVersion": "0.3.0" }`」 |
| 34 | 统一门禁 `check-legacy-paths.mjs` 当前不存在（spec:295 新增，AC-10 与 S7 共用） | Glob `d:/Seed/retro-skills/scripts/common/checks/check-legacy-paths.mjs` 0 命中；spec:295「新增门禁 `scripts/common/checks/check-legacy-paths.mjs`：`--phase=live` 判 `tools/` 活引用为 0…`--phase=shim` 判兼容层文件为 0 或仅在允许清单内。AC-10 与 S7 共用这一条」 |
| 35 | `data/quality/inventory.json` 当前不存在（spec:294 的盘点产出） | Glob `data/**/*` 0 命中；spec:294「盘点产出 `data/quality/inventory.json`」 |
| 36 | 当前 `tools/quality/` 下只有 1 个注解文件，盘点映射可穷举 | Glob `tools/quality/*` 命中 `D:\Seed\retro-skills\tools\quality\.inspector-annotations.json`（1 个） |

---

## 2 术语表（中文解释非空）

| 术语 | 中文解释 | 出处 |
|---|---|---|
| 共享库 | `retro-skills-utils`，只放无项目默认值的纯函数，供 retro-skills、scs 及其他项目引用 | spec:12 |
| 跨仓命令 | 多个项目会用、由 `scs` 提供的 CLI 命令 | spec:13 |
| 项目命令 | 只服务 retro-skills 自身功能的 CLI，例如 `scripts/rule-eval/eval/rule-exec.mjs` | spec:14 |
| 兼容层 | 迁移期保留的薄 re-export，旧路径仍可 import，但实现只有一份 | spec:15 |
| A+B 判据 | A = 项目自身运行需要（不依赖 skill），B = 其他项目或 skill 也需要；两条同时成立才进共享库 | spec:16 |
| 子路径导出 | `package.json` 的 `exports` 里一条具名映射（如 `./markdown/rows`），是公开契约，新增只加不语义改 | spec:352 |
| 信封（envelope） | 运行期 JSON 外壳：成功 `{ok,code,data,warnings}`，失败 `{ok:false,code,errors}` | spec:245、spec:249 |
| `USAGE` 信封 | 「`--json` + 用法错」专用的失败信封：`{ok:false,code:"USAGE",errors:[...]}`，exit 2 | spec:227 |
| `void` 命令 | `returns.type='void'` 的纯写盘命令，不要求 `--json`；`--help` 下必须零写盘；**接 `--json` 时固定输出 `{ok:true,code:"OK",data:null}`** | spec:228、spec:229、spec:207 |
| skill-facing 清单 | `data/cli-inventory.json`，7 字段（`command/type/group/help/json/returnsType/sideEffects`）；AC-6 / AC-8 / F11 的唯一口径 | spec:233 |
| `returnsType` / `sideEffects` 一致性 | 清单里的这两个字段必须分别等于该命令 `CommandSpec.returns.type` 与 `CommandSpec.sideEffects` | spec:233 |
| `minSkillVersion` | scs 声明的「兼容的最低 skill 版本」；旧 scs + 新 skill 时用它判红 | spec:238、spec:241、spec:467 |
| 构建产物（`dist/`） | `$R/src` 经 `tsc -p tsconfig.build.json` 编译出的 JS；`scripts/` 只能 `node dist/...` 或走包名 | spec:83、spec:277-278 |
| 契约冻结（golden） | 把 CLI 的命令/argv/退出码/首末行字面串固定成 `data/golden/cli-contract/*.json`，由 `npm run test:contract` 比对 | spec:432 |
| 允许清单（可观察） | §5 给每个状态写死的「哪些旧文件/旧产物此刻允许存在」+ 对应检查式 | spec:374-378 |
| 允许清单检查式 | 判定「暂时允许」是否越线的具体命令（S2 用 `rg -c 'export \* from'`；S7 用统一门禁 `--phase=shim`） | spec:376-378 |
| 统一门禁 `check-legacy-paths` | 一条脚本两个相位：`--phase=live` 判 `tools/` 活引用为 0（AC-10）；`--phase=shim` 判兼容层文件为 0 或仅在允许清单内（S7） | spec:295、spec:461、spec:378 |
| `nameTemplate` 映射 | aas 把源文件名按 `dstName` 模板改名后落盘（如 `x.md` → `rule-x.md`）；sha256 比对必须先做这层映射，不能假设同名 | spec:338、spec:466 |
| 盘点映射（quality） | `tools/quality/**` 的逐文件「原路径 → 新路径」表，落 `data/quality/inventory.json` | spec:294 |
| CommandSpec | 命令的结构化自描述对象（group/name/params/returns/exitCodes/examples/sideEffects） | spec:194-211 |
| 顶层副作用 | 模块被 import 时立刻发生的读盘、写盘、`process.exit`、环境变量读取等行为 | spec:149 |
| 兼容层（薄 re-export） | 迁移期旧路径文件只做转发（`export * from ...`），不含第二份函数体；本文件统一用这一个词（不再写「薄壳 / 旧文件壳」） | spec:15、spec:366、spec:383 |
| 迁移状态（S0–S8） | 由 §5 表定义的 9 个阶段，每个阶段都必须 `npm run check` 绿 | spec:360 |
| 进入/退出条件 | 状态表里「入口条件」「退出条件」两列，是把状态变成可判定关口的最小判据集 | spec:362-372 |
| 不变量 | 任一状态都必须成立的四条（lib 不 import 双仓 / check 绿 / skill-facing 入口可用 / 兼容层只 re-export） | spec:382-385 |
| fail-closed | 读不到、判不了时按「失败」处理，而不是默认放行 | 本文件用于 TC-060 |
| 探针（probe） | 为证明某检查确实覆盖面而临时落盘的文件，跑完即删 | 本文件 §0 第 3 条 |
| 逐字节不变 | 两个输出文件的 sha256 相同（不是「看起来一样」） | spec:452 |
| 空项目 | `tmp/tc-empty`：只有 `.dev-workflow.json` + 1 份合法 `gate-record.md` + 最小 `data/scope-sweep/`，没有任何 retro-skills 代码 | spec:461；本文件 TC-058 |

---

## 3 SDET 席卡核对（逐项原文摘句，10 行全答）

| # | 条目 | 判定 | 原文摘句（`spec:N` 或 path:line） |
|---|---|---|---|
| 1 | 输入空间核对 | hit | spec:453「`node -e "import('retro-skills-utils/markdown/blocks').then(m=>console.log(typeof m.h1))"`」；spec:261「skill 文档只写调用时机 + 一条命令 + `--help` 指针，不复制参数表」；spec:308「`"scope": { "config": "data/scope-sweep/keywords.json", "baseline": "data/scope-sweep/baseline.json" }`」；spec:207「`returns: { type: 'text' \| 'markdown' \| 'json' \| 'void'; … }`」 |
| 2 | 状态与转移核对 | hit | spec:365「S1 \| Lib 骨架 \| S0 完成 \| lib build/test 绿；本地引用可 import \| `tools/` 仍在 \| 删 lib 与依赖」；spec:371「S7 \| 清理 \| S6 完成 \| 删除兼容层；skills 无项目工具」；spec:376「S2 允许的兼容层文件：…检查式 `rg "export \\* from 'retro-skills-utils"` 命中且文件内无函数体」；spec:378「`node scripts/common/checks/check-legacy-paths.mjs --phase=shim` exit 0」 |
| 3 | 失败面核对 | hit | spec:434「F1 \| `dist` 缺失或过期 \| 未 build 就 import」；spec:435「F2 … `exports` 无 `require` 键；无 `.cjs` 产物；`package.json` 有 `type: module`」；spec:442「F9 … `data/golden/cli-contract/*.json` + `npm run test:contract`」；spec:445「F12 \| 角色/阈值写死在代码 \| 未读配置 \| 配置覆盖测试」 |
| 4 | 判据来源核对 | hit | spec:460「AC-1 \| lib 可构建、测试绿 \| `npm run build` / `npm test` 在 `retro-skills-utils`」；spec:465「AC-6 … 以 `data/cli-inventory.json` 的 `type=skill-facing` 集合为准，逐个执行」；spec:469「AC-10 \| `tools/` 旧活引用清零 \| `node scripts/common/checks/check-legacy-paths.mjs --phase=live` exit 0」 |
| 5 | 确定性核对 | hit | spec:468「AC-9 \| 全仓检查绿 \| `npm run check` 末行 `check 全部通过`」；spec:254「退出码：0 成功 / 1 判定红 / 2 用法或输入错；命令特有码写入 `exitCodes`」；spec:229「`--json` + 用法错：stdout 输出 `{ "ok": false, "code": "USAGE", "errors": [...] }`，exit 2」 |
| 6 | 回归资产核对 | hit | spec:462「AC-3 \| Markdown 输出逐字节不变 \| 迁移前后渲染同一 fixture，diff 为空」；spec:180「`RenderError` 的码保持稳定：`TABLE_HEADERS` / … / `CODE_FENCE`」；spec:442「`data/golden/cli-contract/*.json` + `npm run test:contract`」 |
| 7 | 判别力核对 | hit | spec:476「AC-17 … `rg "retro-skills\|skill-common-script"` 在 lib 源码 0 命中」与 spec:477「AC-18 … import 根入口不读盘、不 exit」构成同一维度的正反两支；spec:469「`--phase=live` exit 0」构成本文件探针用例（TC-043 / TC-045 / TC-091 / TC-097 / TC-098）的红侧 |
| 8 | 盲点雷达核对 | hit | spec:533「AS-1 \| `output/` 最终入 `.gitignore`，CI 生成并校验」（→ TC-056）；spec:340「目标 realpath 指向 `output/`；按 aas `nameTemplate` 映射后，源文件与安装目标 sha256 一致；只判 exit 0 不算通过」（→ TC-054 / TC-095）；spec:545「AS-13 \| `src/` 编译到 `dist/`；`scripts/` 通过 `dist` 引用」（→ TC-089 / TC-090）；spec:297「`--phase=live` / `--phase=shim`」（→ TC-044 / TC-094 / TC-096 / TC-097） |
| 9 | 覆盖账核对 | hit | 本文件 §4.1（AC-1..AC-21 共 21 条）、§4.2（F1..F12 共 12 条）、§4.3（S0..S8 共 9 条）逐条映射，无空格 |
| 10 | 出题分支覆盖核对 | hit | 本文件 §4.4：总 101 例（正例 70 / 负例 25 / 边界 6；类型 集成 69 / e2e 19 / 单元 7 / 人工 3 / 探针 3），负例 + 边界 31 |

---

## 4 覆盖账

### 4.1 AC-1..AC-20 → 用例

| AC | spec 原文（判据） | 用例 |
|---|---|---|
| AC-1 | spec:460「lib 可构建、测试绿」 | TC-003、TC-004 |
| AC-2 | spec:461「子路径导出可解析」（18 子路径，含 `./timing`） | TC-006（负侧 TC-007） |
| AC-3 | spec:462「Markdown 输出逐字节不变」 | TC-017 |
| AC-4 | spec:463「`fenceMask` / `readJson` / `writeFileAtomic` 只剩一份实现」 | TC-015 |
| AC-5 | spec:464「`scs list --json` / `scs help <group> <func> --json` 可解析」 | TC-021、TC-022、TC-023、TC-024 |
| AC-6 | spec:465「以 `data/cli-inventory.json` 的 `type=skill-facing` 集合为准，逐个执行」 | TC-030、TC-086 |
| AC-7 | spec:466「`returns.type=json` 的命令支持 `--json` 信封；`void` 命令不要求」 | TC-032、TC-033、TC-088 |
| AC-8 | spec:467「扫描 `skills/**/*.md`；文件数以扫描结果为准」 | TC-036、TC-037 |
| AC-9 | spec:468「全仓检查绿」 | TC-050 |
| AC-10 | spec:469「`node scripts/common/checks/check-legacy-paths.mjs --phase=live` exit 0」 | TC-044、TC-096、TC-038、TC-091 |
| AC-11 | spec:470「`src/` 无 `.json` 数据」 | TC-042 |
| AC-12 | spec:471「1 份 `gate-record.md`（六列齐、① 行证据非空）+ 最小 `data/scope-sweep/`」 | TC-058、TC-059 |
| AC-13 | spec:472「skill 拷走可运行或明确依赖 scs」 | TC-039 |
| AC-14 | spec:473「`npm run agents:generate` + `npm run rules:generate` + `npm run check`」 | TC-052 |
| AC-15 | spec:474「安装目标 realpath 指向 `output/`；按 `nameTemplate` 映射后源/目标 sha256 相同」 | TC-054、TC-095 |
| AC-16 | spec:475「skill 元数据声明 `requiresScs >= x.y.z`；`scs doctor --skill <name>` 比对，不满足 exit 1」 | TC-027 |
| AC-17 | spec:476「lib 不依赖 retro-skills / scs」 | TC-012 |
| AC-18 | spec:477「lib 无顶层副作用」 | TC-013 |
| AC-19 | spec:478「本地引用可切换 npm」 | TC-020 |
| AC-20 | spec:479「每个阶段可回滚」 | TC-074、TC-075、TC-076、TC-077、TC-078、TC-079 |
| AC-21 | spec:480「无 `skills/` fixture 中 skill-facing 项目命令可独立运行 \| 不建 `skills/`，逐个跑 `--help` 与一次真实执行，exit 0」 | TC-099 |

### 4.2 F1..F12 → 用例

| 失败面 | spec 原文（触发 / 检测） | 用例 |
|---|---|---|
| F1 | spec:434「`dist` 缺失或过期 \| 未 build 就 import」 | TC-008、TC-009、TC-090 |
| F2 | spec:435「`exports` 无 `require` 键；无 `.cjs` 产物；`package.json` 有 `type: module`」 | TC-010、TC-011 |
| F3 | spec:436「shim 与实现两份」 | TC-016 |
| F4 | spec:437「skill 仍写旧路径」 | TC-038 |
| F5 | spec:438「`output/` 被忽略后 fresh clone 失败」 | TC-053 |
| F6 | spec:439「改了 `output/` 未改 aas」 | TC-055 |
| F7 | spec:440「dev-workflow 默认值仍绑仓」 | TC-063、TC-064 |
| F8 | spec:441「lib 混入项目默认值」 | TC-014 |
| F9 | spec:442「`data/golden/cli-contract/*.json` + `npm run test:contract`」 | TC-084、TC-085 |
| F10 | spec:443「`scs version --json` 的 `version` / `minSkillVersion`」 | TC-028、TC-087 |
| F11 | spec:444「所有内部脚本都要求 help \| 清单审计」 | TC-029、TC-026、TC-086 |
| F12 | spec:445「角色/阈值写死在代码 \| 配置覆盖测试」 | TC-061、TC-062 |

### 4.3 S0..S8 进入/退出 → 用例

| 状态 | 进入条件（spec:371-379） | 退出条件 | 退出用例 | 允许清单检查式（spec:384-386） | 回滚用例 |
|---|---|---|---|---|---|
| S0 Legacy | 现状 | P0 决策冻结 | TC-066 前置 | 无（spec:371「无」） | 无（spec:371「无」） |
| S1 Lib 骨架 | S0 完成 | lib build/test 绿；本地引用可 import | TC-066 | `tools/` 仍在（spec:372）→ TC-066 步骤 3 | TC-074 |
| S2 第一批抽取 | S1 完成 | 6 模块有 lib 版；旧文件变兼容层（薄 re-export） | TC-067 | 4 个兼容层文件 + `rg -c 'export \* from'`（spec:384）→ TC-092 | TC-075 |
| S3 scs registry/help | S2 完成 | `scs list/help` + `--json` 稳定 | TC-068 | 旧命令保留（spec:374）→ TC-068 步骤 4 | TC-076 |
| S4 src/data 拆分 | S3 完成 | `tools/` 代码/数据分离；旧路径 re-export | TC-069 | `tools/` 兼容层（spec:375）→ TC-083 | TC-077 |
| S5 dev-workflow 解耦 | S4 完成 | 空项目 + 配置可跑检查 | TC-070 | 项目适配层与技能通用层并存（spec:376）→ TC-065 | TC-078 |
| S6 output/aas | S5 完成 | docgen 写 `output/`；aas 通过 | TC-071 | `git status --porcelain agents rules` 只允许删除行或空（spec:385）→ TC-093 | TC-079 |
| S7 清理 | S6 完成 | 删除兼容层；skills 无项目工具 | TC-072 | `check-legacy-paths --phase=shim` exit 0 且 `rg -l 'export \* from' tools scripts skills` 0 命中（spec:386）→ TC-094、TC-097 | spec:378「按阶段回滚」→ TC-074..TC-079 合取 |
| S8 Done | S7 完成 | 全部验收通过 | TC-073 | 无（spec:379「无」） | 无（spec:379「无」） |

### 4.4 出题分支统计

| 类型 | 正例 | 负例 | 边界 | 合计 |
|---|---|---|---|---|
| 单元 | 4 | 3 | 0 | 7 |
| 集成 | 52 | 12 | 5 | 69 |
| e2e | 12 | 7 | 0 | 19 |
| 人工 | 2 | 0 | 1 | 3 |
| 探针 | 0 | 3 | 0 | 3 |
| 合计 | 70 | 25 | 6 | 101 |

---

## 5 用例正文

> 每条五要素：**覆盖 / 前置 / 步骤 / 预期 / 判据**。判据一律给到「命令 + exit code + 首/末行 + 文件存在性 + JSON 字段」，不写主观描述。
> 夹具变量：`U=d:/Seed/retro-skills-utils`、`R=d:/Seed/retro-skills`、`S=d:/Seed/skill-common-script`、`A=d:/Seed/agent-assets-sync`。

### 5.1 基线与夹具（TC-001–TC-002）

#### TC-001（集成｜边界）全部夹具落 `tmp/tc-*`，真树零改动
- **覆盖**：spec:452「迁移前后渲染同一 fixture」的夹具约定；[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)「`tmp/`」。
- **前置**：`git status --porcelain` 输出为空。
- **步骤**：1) `git status --porcelain > tmp/tc-before.txt`；2) 建 `tmp/tc-u-lib`、`tmp/tc-lay-s1`、`tmp/tc-empty`、`tmp/tc-fresh`、`tmp/tc-contract` 五个目录并写入本文件用例所需夹具；3) `git status --porcelain > tmp/tc-after.txt`；4) `Compare-Object (Get-Content tmp/tc-before.txt) (Get-Content tmp/tc-after.txt)`。
- **预期**：步骤 4 返回 `$null`（无差异）；五个目录全部位于 `tmp/` 之下。
- **判据**：`Compare-Object (Get-Content tmp/tc-before.txt) (Get-Content tmp/tc-after.txt)` 输出为空；`git check-ignore tmp/tc-u-lib tmp/tc-empty` 输出两行且 $LASTEXITCODE 为 0。

#### TC-002（人工｜正例）迁移前基线冻结，供 AC-3 / AC-10 / F9 事后比对
- **覆盖**：spec:452「迁移前后渲染同一 fixture，diff 为空」；spec:459「排除 `docs/**`、`docs/bak/**`、`data/**` 后 0 命中」；spec:432「`data/golden/cli-contract/*.json` + `npm run test:contract`」。
- **前置**：S0（spec:338「现状」）。
- **步骤**：1) `node -e` 调 `tools/docgen/render/index.mjs` 渲染 §5.2 TC-017 的 fixture，`(Get-FileHash -Algorithm SHA256).Hash` 落 `tmp/tc-baseline/md.sha256`；2) `rg -c "tools/(docgen|execution-matrix|review-ledger|observation-check|eval-repro|scope-sweep)" --glob '!docs/**' > tmp/tc-baseline/legacy-refs.txt`；3) `node --test --test-reporter=tap '**/*.test.mjs' > tmp/tc-baseline/node-test.tap`；4) 三条命令的 `$LASTEXITCODE` 写 `tmp/tc-baseline/README.txt`（每行 `<步骤号> exit=<n>`）。
- **预期**：三份基线文件存在且非空；`tmp/tc-baseline/README.txt` 每行形如 `<步骤号> exit=<n>`。
- **判据**：`@('tmp/tc-baseline/md.sha256','tmp/tc-baseline/legacy-refs.txt','tmp/tc-baseline/node-test.tap','tmp/tc-baseline/README.txt') | ForEach-Object { Test-Path $_ }` 四项全 `True`；`(Get-Content tmp/tc-baseline/legacy-refs.txt).Count` ≥ 1。

### 5.2 共享库包契约（TC-003–TC-020）

#### TC-003（集成｜正例）AC-1 lib 可构建
- **覆盖**：AC-1；spec:450「`npm run build` / `npm test` 在 `retro-skills-utils`」；spec:33「`npm run build` 出 `dist`」。
- **前置**：`d:/Seed/retro-skills-utils` 已存在且含 `package.json`（TC-005 断言字段）。命令工作目录 `$U`。
- **步骤**：1) `Remove-Item -Recurse -Force dist`；2) `npm run build`；3) `@('dist/index.js','dist/markdown/rows.js','dist/cli/run.js') | ForEach-Object { Test-Path $_ }`；4) `npm run build`（第二次，幂等）。
- **预期**：步骤 2 `$LASTEXITCODE=0`、stderr 无 `error TS`；步骤 3 三项全 `True`；步骤 4 `$LASTEXITCODE=0` 且 `(Get-FileHash dist/markdown/rows.js -Algorithm SHA256).Hash` 与步骤 2 后一致。
- **判据**：`npm run build` 的 `$LASTEXITCODE=0`；步骤 3 三项全 `True`；两次 build 后 `(Get-FileHash dist/markdown/rows.js -Algorithm SHA256).Hash` 相同。

#### TC-004（集成｜正例）AC-1 lib 测试绿
- **覆盖**：AC-1；spec:450「`npm test` 在 `retro-skills-utils`」；spec:141「`"test": "vitest run"`」。
- **前置**：TC-003 通过（`dist` 已生成）。
- **步骤**：1) `npm test`；2) 记录末行。
- **预期**：exit 0；末行形如 `Tests  N passed (N)`；无 `failed`。
- **判据**：`npm test` exit 0；stdout 末行匹配 `^Tests\s+\d+ passed` 且不含 `failed`。

#### TC-005（单元｜正例）`package.json` 包契约字段齐（exports 18 子路径，含 `./timing`）
- **覆盖**：spec:113-145 的 `package.json` 契约；spec:137「`"./timing": { "types": "./dist/timing/index.d.ts", "import": "./dist/timing/index.js" }`」；spec:152「`sideEffects: false` + 命名导出」；spec:352「`exports` 子路径是公开契约：新增用新子路径」。
- **前置**：`$U/package.json` 存在；TC-003 通过（`dist/timing/index.js` 已生成）。
- **步骤**：1) `node -e` 读 `package.json`，打印 `name/version/type/sideEffects/files` 与 `Object.keys(exports)`；2) 逐一比对 §4.1 的 **18** 个子路径（含 `./timing`）；3) `node -e "import('retro-skills-utils/timing').then(m=>console.log(typeof m.durationMsOf))"` 断言 `./timing` 可解析。
- **预期**：`name==='retro-skills-utils'`；`type==='module'`；`sideEffects===false`；`files` 含 `dist`；exports 键集合 == `['.','./markdown','./markdown/rows','./markdown/table','./markdown/blocks','./markdown/inline','./markdown/errors','./fs/json','./fs/atomic-write','./text/normalize','./cli/args','./cli/spec','./cli/help','./cli/envelope','./cli/run','./diff','./timing','./package.json']`（18 个）；`./timing` 解析出 `function`。
- **判据**：`node -e "const p=require('./package.json');const e=Object.keys(p.exports);console.log(JSON.stringify({n:p.name,t:p.type,s:p.sideEffects,c:e.length,miss:['./markdown/rows','./cli/run','./diff','./timing'].filter(k=>!e.includes(k))}))"` 输出 `{"n":"retro-skills-utils","t":"module","s":false,"c":18,"miss":[]}`；步骤 3 stdout 首行 == `function`。

#### TC-006（集成｜正例）AC-2 子路径导出可解析（18 条逐一，含 `./timing`）
- **覆盖**：AC-2；spec:453「`node -e "import('retro-skills-utils/markdown/blocks').then(m=>console.log(typeof m.h1))"`」；spec:158-173 的 API 清单；spec:173「`timing` | `durationMsOf` / `unionMs` / `safe` | `scripts/rule-eval/lib/timing.mjs`」。
- **前置**：TC-003 通过；在 `$R` 或 `$U` 内（能解析到包）。
- **步骤**：1) 写 `tmp/tc-u-lib/probe.mjs`，对 18 个子路径逐一 `await import(...)` 并收集 `Object.keys(m)`；2) `node tmp/tc-u-lib/probe.mjs`；3) 用 API 清单逐个断言导出名存在。
- **预期**：18 条全部 resolved，无 `ERR_PACKAGE_PATH_NOT_EXPORTED` / `ERR_MODULE_NOT_FOUND`；`markdown/rows` 含 `splitRow,escapeCell,fenceMask,parseTableRows`；`markdown/blocks` 含 `h1,h2,h3,para,notes,bullets,ordered,blank,raw,renderBlocks,renderDocument,md`；`markdown/inline` 含 `text,bold,italic,inlineCode,link,code,hr`；`markdown/errors` 含 `RenderError`；`fs/json` 含 `readJson,readJsonIf,readJsonSafe,writeJson`；`fs/atomic-write` 含 `writeFileAtomic`；`text/normalize` 含 `stripBom,toLf,normalizeText`；`cli/args` 含 `fail,need,parseFlags,parseJsonFlag,isMainModule`；`cli/run` 含 `runCli`；`cli/help` 含 `renderHelp`；`diff` 含 `compareBuffers,diffSet`；**`timing` 含 `durationMsOf,unionMs,safe`**。
- **判据**：`node tmp/tc-u-lib/probe.mjs` 的 `$LASTEXITCODE=0`；末行 `subpaths ok 18/18`；缺失清单为空数组。

#### TC-007（单元｜负例）未声明的子路径必须解析失败
- **覆盖**：spec:352「`exports` 子路径是公开契约」的封闭性（防止绕过子路径直接摸 `dist`）。
- **前置**：TC-003 通过。
- **步骤**：1) `node -e "import('retro-skills-utils/dist/markdown/rows.js').catch(e=>{console.error(e.code);process.exit(9)})"`；2) `node -e "import('retro-skills-utils/markdown').then(m=>console.log(Object.keys(m).length))"`（正对照）。
- **预期**：步骤 1 stderr 恰为 `ERR_PACKAGE_PATH_NOT_EXPORTED`、exit 9；步骤 2 exit 0 且打印数字 ≥ 6。
- **判据**：步骤 1 exit 9 且 stderr 首行 `=== 'ERR_PACKAGE_PATH_NOT_EXPORTED'`；步骤 2 exit 0。

#### TC-008（集成｜负例）F1 `dist` 缺失时 import 必须失败，build 后恢复
- **覆盖**：F1；spec:424「未 build 就 import」；spec:149「不放 … 顶层副作用」（反向：不靠顶层副作用兜底）。
- **前置**：TC-003 通过。
- **步骤**：1) `Move-Item dist dist.bak`；2) `node -e "import('retro-skills-utils')"`；3) `npm run prepare`；4) 再执行步骤 2；5) `Remove-Item -Recurse -Force dist.bak`。
- **预期**：步骤 2 exit ≠ 0，stderr 含 `ERR_MODULE_NOT_FOUND` 或 `Cannot find module`；步骤 3 exit 0；步骤 4 exit 0。
- **判据**：步骤 2 exit 非 0 且 stderr 匹配 `/ERR_MODULE_NOT_FOUND|Cannot find module/`；步骤 4 exit 0 且 stdout 为空。

#### TC-009（集成｜正例）F1 `precheck`/`pretest` 先 build（过期 `dist` 自愈）
- **覆盖**：F1；spec:347「`dist/` 过期时，消费方 `precheck` / `pretest` 先 build」；spec:424「`npm run build` / `precheck`」。
- **前置**：消费方（`$R` 或 `$S`）已接 `retro-skills-utils`（TC-020 通过）。
- **步骤**：1) 记 `sha256 dist/markdown/rows.js` 为 `A`；2) 手工把 `$U/src/markdown/rows.ts` 追加一行注释 `// tc-009 probe`；3) 在消费方跑一次会 import lib 的入口（如 `npm run agents:check`）；4) 记 `sha256` 为 `B`；5) `git checkout -- src/markdown/rows.ts` 复原（由用户执行，本席不代跑）。
- **预期**：步骤 3 之前 `A` 对应的是旧产物；步骤 3 exit 0（未因过期产物失败）；步骤 4 `B !== A`（说明 precheck 真的重建了）。
- **判据**：步骤 3 `$LASTEXITCODE=0` 且 stdout 无 `ERR_MODULE_NOT_FOUND`；`$A -ne $B` 为 `True`；步骤 5 后 `git status --porcelain` 仅剩用户未提交改动。

#### TC-010（单元｜正例）F2 lib 只提供 ESM 形态（三条结构性判据一起成立）
- **覆盖**：F2；spec:427「`exports` 无 `require` 键；无 `.cjs` 产物；`package.json` 有 `type: module`」；spec:533「AS-3 共享库 ESM-only」。
- **前置**：TC-005 通过；`$U/dist` 已生成。
- **步骤**：1) `node -e "const p=require('./package.json');const e=p.exports;console.log(JSON.stringify({type:p.type,req:Object.entries(e).filter(([k,v])=>v&&typeof v==='object'&&'require' in v).map(([k])=>k),main:p.main}))"`；2) `(Get-ChildItem dist -Filter *.cjs -Recurse).Count`；3) `rg -c '^(module\.exports|exports\.)' $U/dist`；4) `rg -c '"require"\s*:' $U/package.json`。
- **预期**：`type==='module'`；`req` 为空数组；`main` 为 `undefined`；`.cjs` 计数 0；`dist` 内无 CJS 导出语法；`package.json` 内无 `"require":` 键。
- **判据**：步骤 1 输出 `{"type":"module","req":[],"main":undefined}`；步骤 2 输出 `0`；步骤 3、步骤 4 均无命中（`rg` exit 1）。

#### TC-011（单元｜负例）F2 声明面：ESM-only 必须写清，且 `require()` 结果必须确定
- **覆盖**：F2；spec:427 处置列「声明 ESM-only；文档写清」；spec:533「若需 CJS，`exports` 与构建目标需双格式」。
- **前置**：TC-010 通过；Node ≥ 22（spec:508「retro-skills `>=22`」）。
- **步骤**：1) `rg -c 'ESM-only|仅支持 ESM|ESM only' $U/README.md $U/package.json`；2) `node -e "const m=require('retro-skills-utils');console.log('keys='+Object.keys(m).length)"`（Node 22 可 require ESM）；3) 若步骤 2 抛错，记录 `e.code`。
- **预期**：步骤 1 命中 ≥ 1（声明存在）；步骤 2 结果二选一且都算合格：① 打印 `keys=<n>` 且 `n ≥ 1`（ESM 被真的加载出来）；② 抛错且 `e.code` 属 `ERR_REQUIRE_ESM` / `ERR_PACKAGE_PATH_NOT_EXPORTED`。**不合格支**：打印 `keys=0`（静默空对象，消费方拿不到任何导出却以为成功）。
- **判据**：步骤 1 计数 ≥ 1 **且**（步骤 2 stdout 匹配 `/^keys=[1-9]\d*$/` **或** 步骤 3 记录的错误码 ∈ 上述两个）。`keys=0` 或「无声明」任一出现即红。

#### TC-012（集成｜正例）AC-17 lib 不依赖 retro-skills / scs
- **覆盖**：AC-17；spec:466「`rg "retro-skills|skill-common-script"` 在 lib 源码 0 命中」；spec:99「共享库不得 import retro-skills 或 scs」。
- **前置**：`$U/src` 存在。
- **步骤**：1) `rg -n "retro-skills|skill-common-script" $U/src`；2) `rg -n "from '\.\./\.\./" $U/src`（跨出 lib 的相对 import）；3) 读 `$U/package.json` 的 `dependencies`。
- **预期**：步骤 1 命中 0；步骤 2 命中 0（除 `package.json` 自引用）；`dependencies` 为空或只含允许项。
- **判据**：`rg -c "retro-skills|skill-common-script" $U/src` exit 1（无匹配）；`node -e "const d=require('./package.json').dependencies||{};console.log(JSON.stringify(Object.keys(d).filter(k=>k!=='typescript')))"` 输出 `[]`。

#### TC-013（集成｜正例）AC-18 lib 无顶层副作用
- **覆盖**：AC-18；spec:467「import 根入口不读盘、不 exit」；spec:149「不放 `process.argv` / `process.exit` / 项目默认值 / 顶层副作用」。
- **前置**：TC-003 通过。
- **步骤**：1) 写 `tmp/tc-u-lib/noside.mjs`：先给 `fs.readFileSync/readdirSync/existsSync` 打计数桩，`process.exit` 替换为抛错；然后 `await import('retro-skills-utils')` 与 16 个子路径；2) `node tmp/tc-u-lib/noside.mjs`；3) 打印计数。
- **预期**：读数 `0`；`process.exit` 未被调用；stdout 末行 `side-effects: none`。
- **判据**：`node tmp/tc-u-lib/noside.mjs` exit 0；stdout 末行 `=== 'side-effects: none'`；counters 行形如 `reads=0 exits=0`。

#### TC-014（单元｜负例）F8 lib 混入项目默认值 / 入口副作用必须被检出
- **覆盖**：F8；spec:431「直接搬旧文件 → 防回潮测试」；spec:149「不放 … 项目默认值」；spec:150「不导出 `REPO` 常量」。
- **前置**：TC-013 通过（有判据可对照）。
- **步骤**：1) 在 `tmp/tc-u-lib/` 造三份反例模块：`a.ts` 含 `export const REPO = '/abs/path'`、`b.ts` 含 `process.exit(1)`、`c.ts` 含顶层 `readFileSync('/tmp/x')`；2) 用 TC-013 的探针脚本对这三份模块跑同一套计数；3) `rg -n "process\.(argv|exit)|export const REPO" $U/src`。
- **预期**：探针对三份反例分别给出 `reads>0` / `exits>0` / 命中 `REPO`；且步骤 3 在真 lib 上命中 0。
- **判据**：`rg -c "process\.(argv|exit)|export const REPO" $U/src` exit 1（0 命中）；探针在反例上的输出分别是 `reads>0`、`exits=1`、`hit REPO`（判别力证明）。

#### TC-015（集成｜正例）AC-4 三个热点函数各只剩一份实现
- **覆盖**：AC-4；spec:453「`fenceMask` / `readJson` / `writeFileAtomic` 只剩一份实现」；spec:481「`fenceMask` 仓内一份」。
- **前置**：S4 完成（`tools/` 已变薄壳）。
- **步骤**：1) `rg -n "export (function|const) fenceMask" $R --glob '!docs/**' --glob '!tmp/**'`；2) 同上查 `readJson`、`writeFileAtomic`；3) `rg -n "fenceMask" $R/tools $R/src --glob '!docs/**'`（看调用方指向）。
- **预期**：三组各自定义命中数 == 1，且命中路径在 `$U/src/**`；调用方只 import lib 或薄壳。
- **判据**：每条 `rg -c` 计数 == 1；`rg -n "export (function|const) fenceMask" ... | cut -d: -f1` 唯一值以 `retro-skills-utils/src` 结尾。

#### TC-016（集成｜负例）F3 兼容层只做 re-export，不含第二份实现
- **覆盖**：F3；spec:426「shim 与实现两份 → 只允许 re-export」；spec:364「旧文件变薄壳」；spec:383「兼容层只做 re-export，不含第二份实现」。
- **前置**：S2 完成。
- **步骤**：1) 对 `tools/docgen/render/index.mjs`、`tools/execution-matrix/markdown-rows.mjs`、`scripts/common/lib/json.mjs` 三个薄壳各跑：`rg -n "^(export \* from|export \{)" <file>`；2) 同文件 `rg -n "function |=> \{|const .* = function" <file>`；3) `(Get-Content <file>).Count`。
- **预期**：步骤 1 每个文件命中 ≥ 1；步骤 2 命中 0；步骤 3 行数 ≤ 10。
- **判据**：三个文件均满足 `re-export 命中 ≥1 && 函数体命中 ==0 && 行数 ≤10`；任一不满足即红。

#### TC-017（集成｜正例）AC-3 Markdown 输出逐字节不变
- **覆盖**：AC-3；spec:452「迁移前后渲染同一 fixture，diff 为空」；spec:177「`table` 的 `sep` 只影响分隔行」；spec:178「`renderDocument` 有内容时末尾恰一个 `\n`，空数组返回 `''`」。
- **前置**：TC-002 已产出 `tmp/tc-baseline/md.sha256`。
- **步骤**：1) 写 fixture `tmp/tc-u-lib/md-fixture.mjs`，固定 12 组输入：`table` 3 组（`sep=compact` / `sep=spaced` / 带 `align`）、`renderDocument` 3 组（空数组 / 单块 / 含尾空行）、`escapeCell`+`splitRow` 互逆 3 组（含 `|`、反斜杠、反引号、换行）、`md()` 链式 3 组；2) 迁移前用 `tools/docgen/render/index.mjs` 跑出 `tmp/tc-baseline/md-before.txt`；3) 迁移后用 `retro-skills-utils/markdown/blocks` 等跑出 `tmp/tc-u-lib/md-after.txt`；4) `cmp` 两文件。
- **预期**：`Compare-Object` 输出为空；两文件 `(Get-FileHash -Algorithm SHA256).Hash` 相同。
- **判据**：`Compare-Object (Get-Content tmp/tc-baseline/md-before.txt) (Get-Content tmp/tc-u-lib/md-after.txt)` 输出为空；`(Get-FileHash tmp/tc-baseline/md-before.txt -Algorithm SHA256).Hash -eq (Get-FileHash tmp/tc-u-lib/md-after.txt -Algorithm SHA256).Hash` 为 `True`。

#### TC-018（单元｜正例）Markdown 语义冻结：6 个错误码 + `sep` + 末尾换行 + 空数组
- **覆盖**：spec:180「`RenderError` 的码保持稳定：`TABLE_HEADERS` / `TABLE_ALIGN` / `TABLE_WIDTH` / `TABLE_RAW_PIPE` / `INLINE_LINK` / `CODE_FENCE`」；spec:181「`md()` 链式 API 保留；`table()` 返回块数组」。
- **前置**：TC-006 通过。
- **步骤**：1) 写 `tmp/tc-u-lib/errors.mjs`，六个触发输入各捕获 `e.code`、`e.name`、`e instanceof Error`；2) 断言 `renderDocument([]) === ''`、`renderDocument([{kind:'para',text:'x'}])` 末尾恰一个 `\n`；3) 断言 `table({sep:'compact'})` 分隔行无空格、`sep:'spaced'` 分隔行带空格，表头/数据行两态都带空格。
- **预期**：六个码逐一相等；`''` 与 `\n` 断言通过；分隔行形态符合 spec:176。
- **判据**：`node tmp/tc-u-lib/errors.mjs` exit 0，末行 `codes ok 6/6`；stdout 含 `renderDocument: ok`、`sep: ok`。

#### TC-019（集成｜正例）`md-table` 适配层语义不变（`sep:'spaced'` + `RenderError→IntakeError`）
- **覆盖**：spec:187「`scripts/common/lib/md-table.mjs` 保留适配：`sep: 'spaced'` + `RenderError → IntakeError`」；spec:188「`scripts/common/doc/md-table.mjs` CLI 不变」；[md-table.mjs:14](file:///d:/Seed/retro-skills/scripts/common/lib/md-table.mjs#L14)「`return table({ headers, rows, align, sep: 'spaced' })`」。
- **前置**：S2 完成。
- **步骤**：1) 用 `scripts/common/lib/md-table.mjs` 的 `renderTable(['a','b'],[['1','2']])`，取第 2 行（分隔行）断言带空格；2) 传 `rows` 列数不匹配触发错误，断言 `e.name`/`e instanceof IntakeError`；3) 跑 `node scripts/common/doc/md-table.mjs --help`。
- **预期**：分隔行形如 `| --- | --- |`；错误类型是 `IntakeError`（不是 `RenderError`）；CLI `--help` exit 0。
- **判据**：脚本末行 `md-table adapter ok`；步骤 3 `--help` exit 0 且 stdout 首行含 `md-table`。

#### TC-020（集成｜正例）AC-19 本地引用可切 npm，业务 import 不变
- **覆盖**：AC-19；spec:468「改依赖值为版本号后 import 不变」；spec:343「`"retro-skills-utils": "file:../retro-skills-utils"`」；spec:351「只改依赖值为版本号；业务 import 不变」。
- **前置**：TC-003 通过；消费方 `package.json` 已加 `file:` 依赖。
- **步骤**：1) `node -e "console.log(require('$R/package.json').dependencies?.['retro-skills-utils'])"`；2) `rg -c "from 'retro-skills-utils/(markdown|fs|cli|text|diff)" $R/src $R/scripts`；3) 在 `tmp/tc-fresh` 复制消费方 `package.json` 与一份 `src` 片段，把依赖值改成 `"0.1.0"`，重跑步骤 2 的 import 探针（不实际安装，只验证 import 语句与依赖值解耦）；4) `rg -n "\.\./retro-skills-utils" $R/src $R/scripts`。
- **预期**：步骤 1 输出 `file:../retro-skills-utils`；步骤 2 命中数 ≥ 1 且步骤 3 改动后 import 语句命中数与步骤 2 相同；步骤 4 命中 0。
- **判据**：步骤 1 stdout 首行 `=== 'file:../retro-skills-utils'`；步骤 2 与步骤 3 的计数相等；`rg -c "\.\./retro-skills-utils" $R/src $R/scripts` exit 1（0 命中）。

### 5.3 scs 命令自描述（TC-021–TC-029、TC-086–TC-087）

#### TC-021（集成｜正例）AC-5 `scs list --json` 可解析且字段齐
- **覆盖**：AC-5；spec:454「`scs list --json` … JSON.parse 成功，字段齐」；spec:217「`scs list --json`」；spec:245 信封样例。
- **前置**：scs 已实现 registry（S3）；`scs` 在 PATH 或 `node $S/dist/index.js` 可用。
- **步骤**：1) `scs list --json > tmp/tc-scs-list.json`；2) `node -e "JSON.parse(require('fs').readFileSync('tmp/tc-scs-list.json','utf8'))"`；3) 逐条校验 `data[*]` 的 8 个 CommandSpec 字段；4) `scs list --json` 再跑一次比对字节。
- **预期**：JSON.parse 成功；顶层含 `ok,code,data,warnings`；`ok===true`、`code==='OK'`；每个 `data[i]` 含 `group,name,description,params,returns,exitCodes,examples,sideEffects`；两次输出 sha256 相同。
- **判据**：`scs list --json` 的 `$LASTEXITCODE=0`；`node -e` 打印 `{"ok":true,"code":"OK","n":<N>,"miss":[]}`；两次运行的 `(Get-FileHash tmp/tc-list-a.json -Algorithm SHA256).Hash` 相同。

#### TC-022（集成｜正例）AC-5 `scs list <group>` 只列该 group
- **覆盖**：AC-5；spec:218「`scs list <group>`」；spec:539「AS-11 `commands` 的 group = `common` 或真实 skill 目录名」。
- **前置**：TC-021 通过。
- **步骤**：1) 从 TC-021 的 `data` 取一个真实 group 名 `G`；2) `scs list $G --json`；3) 校验每个元素 `group === G`；4) `scs list not-a-group --json`。
- **预期**：步骤 2 全部元素 `group===G` 且数量 ≤ 全量；步骤 4 exit 2，stderr 含 `未知` 与 `$G` 提示。
- **判据**：步骤 2 exit 0 且 `node -e` 打印 `groups: ['G']` 单元素；步骤 4 exit 2 且 stdout 为空。

#### TC-023（集成｜正例）AC-5 `scs help <group> <func> --json` 字段齐
- **覆盖**：AC-5；spec:454「`scs help <group> <func> --json` 可解析」；spec:219「`scs help <group> <func> --json`」；spec:194-211 CommandSpec。
- **前置**：TC-021 通过。
- **步骤**：1) 取 `data[0]` 的 `group/name` 组成 `G F`；2) `scs help $G $F --json`；3) 校验 `data` 恰为该条 CommandSpec；4) 校验 `params[*]` 每项含 `name,type,required,description` 且 `type ∈ {string,number,boolean,path,json}`。
- **预期**：`ok===true`；`data.group===G`、`data.name===F`；`exitCodes` 是非空对象且含键 `"0"`；`sideEffects ∈ {read, write}`。
- **判据**：`scs help $G $F --json` exit 0；`node -e` 打印 `{"g":"G","n":"F","params":<N>,"exit0":true,"badTypes":[]}`，`badTypes` 为空。

#### TC-024（集成｜正例）AC-5 `scs help <g> <f>` 文本形态含退出码三行
- **覆盖**：AC-5；spec:216「`scs help <group> <func>`」；spec:253「退出码：0 成功 / 1 判定红 / 2 用法或输入错」；[help.ts:3-8](file:///d:/Seed/skill-common-script/src/commands/help.ts#L3-L8) 现有三行文案。
- **前置**：TC-023 通过。
- **步骤**：1) `scs help $G $F`；2) 检查首行、退出码块、`--help` 形态；3) `scs help`（无参数）。
- **预期**：exit 0；首行含 `scs $G $F`；含 `0 =` / `1 =` / `2 =` 三行；无参数时打印全部命令清单且 exit 0。
- **判据**：`scs help $G $F` exit 0 且 stdout 匹配 `/^scs $G $F/m` 与 `/0 = .*\n.*1 = .*\n.*2 = /m`；`scs help` exit 0 且 stdout 行数 ≥ 20。

#### TC-025（集成｜负例）未知 group / func 必须走 `USAGE` 信封，不得静默成功
- **覆盖**：spec:227「`--json` + 用法错：stdout 输出 `{ "ok": false, "code": "USAGE", "errors": [...] }`，exit 2；stderr 只放诊断」；spec:221「`scs <group> <func> [args]`」；spec:253「2 = 用法或输入错」。
- **前置**：TC-023 通过。
- **步骤**：1) `scs help nope nope`；2) `scs nope nope`；3) `scs help $G nope --json`；4) `scs list nope --json`。
- **预期**：四条均 exit 2；步骤 3/4 的 stdout 是合法 JSON 且 `ok===false`、`code==='USAGE'`、`errors` 非空数组（每项含 `message`）；步骤 1/2（未带 `--json`）stdout 为空或仅一行 usage，诊断在 stderr。
- **判据**：四条 exit 均 2；`node -e` 对步骤 3/4 打印 `{"ok":false,"code":"USAGE","n":<N≥1>}`；步骤 1/2 的 stdout 无法 `JSON.parse`（`node -e "JSON.parse(...)"` 必抛）或长度为 0。

#### TC-026（集成｜边界）F11 + spec:235 零参数 / 非 TTY 不得进入交互选择
- **覆盖**：F11「自描述范围蔓延」的反面（零参数必须有确定性行为）；spec:254「非 TTY 或零参数时不得进入交互选择」。
- **前置**：scs 可执行。
- **步骤**：1) `scs < $null`（等价重定向：`Get-Content $null | scs`），用 `Start-Process -Wait -PassThru` 或作业计时，5 秒超时；2) `scs list < $null`；3) 记录 stdout 是否含 ANSI 交互提示（`? ` 选择器、`❯`）。
- **预期**：步骤 1 在 5 秒内返回，`$LASTEXITCODE` 为 0（打印用法）或 2（用法错）；步骤 2 为 0；两者 stdout 不含交互选择器特征串。
- **判据**：步骤 1 未超时（用 `[Diagnostics.Stopwatch]` 计时 < 5s 且进程已退出）；`rg -c '❯|\? .*\(Use arrow keys\)'` 无命中。

#### TC-027（集成｜正例）AC-16 版本契约：`scs doctor --skill <name>` 比对 `requiresScs`，不满足 exit 1
- **覆盖**：AC-16；spec:475「skill 元数据声明 `requiresScs >= x.y.z`；`scs doctor --skill <name>` 比对，不满足 exit 1」；spec:243「skill 在元数据里声明 `requiresScs >= x.y.z`；`scs doctor --skill <name>` 读取并比对，不满足 exit 1」；spec:538「AS-6 版本契约 = `scs version --json` + skill 声明最低版本」；plan Task 5 Step 3b「实现 `scs doctor --skill <name>`…不满足 exit 1（TC-027）」。
- **前置**：目标 skill 的元数据已声明 `requiresScs >= x.y.z`；TC-087 通过（`scs version --json` 4 字段可用）。
- **步骤**：1) 从 skill 元数据读出声明值 `REQ`；2) `scs version --json` 取 `version` 为 `CUR`；3) 造旧版替身 `tmp/tc-scs-old/`（复制 scs `dist` 与 `package.json`，把 `version` 改为 `<REQ` 的值 `<old>`）；4) 用替身跑 `node tmp/tc-scs-old/dist/index.js doctor --skill <name>`；5) 用真 scs 跑同一条命令。
- **预期**：步骤 2 满足 `CUR >= REQ`（否则当前安装本身就红）；步骤 4 `$LASTEXITCODE=1`，stderr 同时含 `<old>`、`REQ` 与字面 `requiresScs`；步骤 5 `$LASTEXITCODE=0` 且 stdout 无该报错串。
- **判据**：步骤 4 `$LASTEXITCODE=1` 且 stderr 匹配 `/requiresScs/` 并同时含 `$REQ` 与 `<old>`；步骤 5 `$LASTEXITCODE=0`。**不再判 `minSkillVersion` 方向的双支**（该字段只由 `scs version --json` 提供，判据归 TC-087 / TC-028）。

#### TC-028（集成｜负例）F10 双仓版本漂移可检出（`version` / `minSkillVersion` 两字段）
- **覆盖**：F10；spec:433「`scs version --json` 的 `version` / `minSkillVersion`」；spec:524「双仓版本漂移」风险行；spec:534「AS-6」。
- **前置**：scs 已实现 `version --json`（当前只有 commander 的 `--version`，见 [program.ts:18](file:///d:/Seed/skill-common-script/src/program.ts#L18)）。
- **步骤**：1) `scs version --json > tmp/tc-ver.json`；2) 比对 `data.version` 与 `$S/package.json.version`；3) 比对 `data.minSkillVersion` 与「skill 声明的最低版本集合的最小值」；4) 造不一致夹具：把 `tmp/tc-scs-old/package.json` 的 `version` 降一格，跑同一检查脚本；5) 恢复。
- **预期**：步骤 2 相等；步骤 3 当前 scs 的 `minSkillVersion` ≤ 所有 skill 声明值（不达标即红）；步骤 4 检查脚本 exit 1 并打印 `版本不一致`；步骤 5 恢复绿。
- **判据**：`node -e` 打印 `{"same":true,"minOk":true}`；步骤 4 exit 1 且 stdout 含 `版本不一致`；步骤 5 exit 0。

#### TC-029（人工｜边界）F11 清单审计：`data/cli-inventory.json` 是唯一口径
- **覆盖**：F11；spec:434「所有内部脚本都要求 help → 清单审计 → 只改 skill-facing」；spec:232「载体：`data/cli-inventory.json` … AC-6 / AC-8 / F11 都以它为准，不再用散文清单」。
- **前置**：TC-086 通过（清单存在且字段齐）。
- **步骤**：1) 从 `skills/**/*.md` 提取所有 `node <path>` / `scs <g> <f>` 形态，去重落 `tmp/tc-cmd-manifest.txt`；2) 取清单里 `type='skill-facing'` 的 `command` 集合落 `tmp/tc-inventory-sf.txt`；3) 求差（skill 用到但清单未登记 = 漏登记）；4) 从清单取 10 条 `type='build-only'`，确认它们**不在** `skill-facing` 集合内（即不被 AC-6 要求 `--help`）。
- **预期**：步骤 3 差集为空；步骤 4 的 10 条全部只在 `build-only` 里。
- **判据**：`Compare-Object (Get-Content tmp/tc-inventory-sf.txt) (Get-Content tmp/tc-cmd-manifest.txt)` 中「仅在 manifest」的项为空；`node -e` 打印 `{"missing":[],"buildOnlyInSf":[]}`，两个数组皆空。

#### TC-086（集成｜正例）`data/cli-inventory.json` 7 字段齐，且 `returnsType` / `sideEffects` 与 `CommandSpec` 一致
- **覆盖**：AC-6 的清单前提；spec:233「字段 `{ command, type, group, help, json, returnsType, sideEffects }`。由 registry 生成，`returnsType` 必须等于 `CommandSpec.returns.type`，`sideEffects` 必须等于 `CommandSpec.sideEffects`」；spec:457「以 `data/cli-inventory.json` 的 `type=skill-facing` 集合为准」；spec:545「AS-15」。
- **前置**：P3B-1 已产出该文件；S7 完成（文档已改）；`scs list --json` / `scs help <g> <f> --json` 可用（TC-021 / TC-023）。
- **步骤**：1) `Test-Path data/cli-inventory.json`；2) `node -e` 解析，校验是数组、每项 7 字段齐、`type ∈ {skill-facing, build-only}`、`help`/`json` 是 boolean、`returnsType ∈ {text,markdown,json,void}`、`sideEffects ∈ {read,write}`；3) 每项 `command` 抽路径 `Test-Path`；4) 对 `group` 能在 scs registry 找到的条目（跨仓命令），用 `scs help <g> <name> --json` 取 `returns.type` / `sideEffects` 比对；5) 统计 `skill-facing` 条数。
- **预期**：7 字段齐、无非法枚举值、`command` 全部指向真实文件；步骤 4 的比对全部相等（`mis=[]`）；`skill-facing` ≥ 1。
- **判据**：步骤 2 打印 `{"n":<N>,"sf":<M≥1>,"bad":[]}`；步骤 4 打印 `{"checked":<K>,"mis":[]}` 且 `mis` 为空；`bad` 为空、`miss` 为空。

#### TC-087（集成｜正例）`scs version --json` schema 固定为 4 字段
- **覆盖**：F10 / AC-16 的共同前置契约；spec:237「`{ "name": "scs", "version": "0.3.0", "node": ">=20", "minSkillVersion": "0.3.0" }`」；spec:240「`scs version --json` 输出上述字段」。
- **前置**：scs 已实现 `version` 子命令（SPEC 层面新契约）。
- **步骤**：1) `scs version --json > tmp/tc-ver-schema.json`；2) `JSON.parse`；3) 断言 `data` 恰含 `name,version,node,minSkillVersion` 四键；4) 断言 `name==='scs'`、`version` 与 `minSkillVersion` 匹配 semver、`node` 以 `>` 或 `>=` 起。
- **预期**：四键齐且类型正确；`name==='scs'`；两个版本串均为 `x.y.z` 形态。
- **判据**：`node -e` 打印 `{"keys":["name","version","node","minSkillVersion"],"name":"scs","semver":true,"nodeSpec":true}`；`JSON.parse` exit 0。

### 5.4 项目命令 `--help` / `--json`（TC-030–TC-035、TC-088）

#### TC-030（集成｜正例）AC-6 每个 skill-facing 项目命令 `--help` exit 0 且无副作用
- **覆盖**：AC-6；spec:457「以 `data/cli-inventory.json` 的 `type=skill-facing` 集合为准，逐个执行」；spec:260「每个 skill-facing 命令支持 `--help`（exit 0，无副作用）」；spec:259「使用 `retro-skills-utils/cli` 的 `runCli(spec, handler)`」。
- **前置**：TC-086 通过（`data/cli-inventory.json` 可用）；`git status --porcelain` 干净。
- **步骤**：1) 记 `git status --porcelain > tmp/tc-pre-help.txt`；2) 取清单 `type='skill-facing'` 的 `command` 集合逐条执行 `<cmd> --help`；3) 记后置状态；4) 断言每条 stdout 首行含该命令名、且含 `用法`/`usage` 段。
- **预期**：全部 exit 0；stderr 全空；前后 `git status --porcelain` 相同；stdout 行数 ≥ 3。
- **判据**：循环脚本末行 `help ok <N>/<N>`；`diff tmp/tc-pre-help.txt tmp/tc-post-help.txt` 无输出；任一命令 stderr 非空即红。

#### TC-031（集成｜负例）未知参数：无 `--json` 只打 usage；带 `--json` 输出 `USAGE` 信封
- **覆盖**：spec:227「`--json` + 用法错：stdout 输出 `{ "ok": false, "code": "USAGE", "errors": [...] }`，exit 2；stderr 只放诊断」；spec:253「2 = 用法或输入错」；spec:416「退出码：0 / 1 / 2；命令特有码在 `exitCodes`」；[check-plan.mjs:20](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-plan.mjs#L20)「`const USAGE_PREFIX = '[check-plan] 用法错：'`」。
- **前置**：TC-030 通过。
- **步骤**：1) 对清单前 3 条执行 `node <path> --bogus-flag`（不带 `--json`）；2) 同 3 条执行 `node <path> --bogus-flag --json`；3) 记录 exit / stdout / stderr 首行。
- **预期**：6 条全部 exit 2；不带 `--json` 的 3 条 stdout 长度 0、stderr 首行以 `[<命令名>] 用法错：` 起；带 `--json` 的 3 条 stdout 是合法 JSON 且 `ok===false`、`code==='USAGE'`、`errors` 非空。
- **判据**：6 条 `$LASTEXITCODE` 均 2；无 `--json` 的 stdout 长度 0（`(Out-String -InputObject $out).Length` 为 0）；有 `--json` 的 `node -e` 打印 `{"ok":false,"code":"USAGE","n":<N≥1>}`；stderr 首行匹配 `^\[[a-z0-9-]+\] 用法错：`。

#### TC-032（集成｜正例）AC-7 `returns.type=json` 的命令支持 `--json` 成功信封
- **覆盖**：AC-7；spec:456「`returns.type=json` 的命令支持 `--json` 信封 \| 输出含 `ok` / `code` / `data`；`void` 命令不要求」；spec:245「`{ "ok": true, "code": "OK", "data": {}, "warnings": [] }`」。
- **前置**：TC-030 通过；从清单取 `json===true` 的命令集合（即声明「返回数据」）。
- **步骤**：1) 对每条跑 `<cmd> --json`（用最小合法 fixture）；2) `JSON.parse` stdout；3) 校验四个键；4) 校验 `warnings` 是数组。
- **预期**：全部 exit 0；`ok===true`、`code==='OK'`、`data` 非 null、`warnings` 为数组（可空）。
- **判据**：循环末行 `json ok <N>/<N>`；`node -e` 逐条打印 `{"ok":true,"code":"OK","dataType":"object","warningsIsArray":true}`。

#### TC-033（集成｜负例）AC-7 判定红时信封为 `ok:false` + `CHECK_FAILED` + `errors[]`
- **覆盖**：AC-7；spec:456；spec:249「`{ "ok": false, "code": "CHECK_FAILED", "errors": [{ "path": "x", "message": "..." }] }`」；spec:253「1 = 判定红」。
- **前置**：TC-032 通过；准备一个必红的 fixture（如 `check-plan --coverage` 传缺失 `--prd`）。
- **步骤**：1) 跑必红用例 `--json`；2) `JSON.parse`；3) 校验 `ok/code/errors`；4) 校验 `errors[*]` 每项含 `path` 与 `message`。
- **预期**：exit 1；`ok===false`、`code==='CHECK_FAILED'`、`errors` 非空数组；每项 `path` 与 `message` 均为非空字符串。
- **判据**：exit 1；`node -e` 打印 `{"ok":false,"code":"CHECK_FAILED","n":<N>,"bad":[]}`，`bad` 为空、`n ≥ 1`。

#### TC-034（集成｜边界）stdout 只放数据：`--json` 时 stdout 恰一行
- **覆盖**：spec:252「stdout 只放数据；stderr 放诊断」；spec:456「输出含 `ok` / `code` / `data`」。
- **前置**：TC-032 通过。
- **步骤**：1) 对每个 `--json` 命令：`<cmd> --json 1>tmp/tc-out.txt 2>tmp/tc-err.txt`（PowerShell：`<cmd> --json *>tmp/tc-all.txt`，再分离 stdout/stderr）；2) `(Get-Content tmp/tc-out.txt).Count`；3) `node -e "JSON.parse(fs.readFileSync('tmp/tc-out.txt','utf8'))"`；4) `rg -n "^(ok|error|warning|正在|开始)" tmp/tc-err.txt`（诊断行应在 stderr）。
- **预期**：stdout 行数 == 1；`JSON.parse` 成功；诊断行只在 stderr。
- **判据**：`(Get-Content -Raw tmp/tc-out.txt).Trim().Split("`n").Count` == 1 且 `JSON.parse` 的 `$LASTEXITCODE=0`；stdout 中不出现进度行（`rg -c '^\[' tmp/tc-out.txt` 无命中）。

#### TC-035（集成｜负例）`--help` 优先于 `--json`，且 `--help` 必须零写盘
- **覆盖**：spec:226「`--help` 优先于 `--json`：同时出现时输出人读 help，exit 0，不写盘」；spec:228「`sideEffects = 'write'` 的命令在 `--help` 下必须零写盘」；spec:259「`--help`（exit 0，无副作用）」；spec:39「G7 行为不变」。
- **前置**：TC-030 通过；`output/`（或迁移前 `agents/`+`rules/`）已有产物。
- **步骤**：1) 记 `Get-ChildItem agents, rules, output -Recurse -Filter *.md | Get-FileHash -Algorithm SHA256 | Select-Object Hash > tmp/tc-pre-help-sha.txt`；2) 对清单全部命令跑 `--help`；3) 记后置 hash 并 `Compare-Object`；4) 对清单前 3 条跑 `<cmd> --help --json`，断言输出是人读 help（含 `用法`，且**不能**被 `JSON.parse` 解析成功）且 `$LASTEXITCODE=0`；5) 对 `sideEffects='write'` 的命令重复步骤 1–3。
- **预期**：步骤 3 无差异；步骤 4 三条 `$LASTEXITCODE=0`、stdout 含 `用法`、`JSON.parse` 必失败；步骤 5 与步骤 3 同。
- **判据**：`Compare-Object (Get-Content tmp/tc-pre-help-sha.txt) (Get-Content tmp/tc-post-help-sha.txt)` 输出为空；步骤 4 三条 `$LASTEXITCODE=0` 且 `node -e "JSON.parse(...)"` 三条均非 0；`git status --porcelain` 前后相同。

#### TC-088（集成｜边界）`void` 命令：不要求 `--json`，但接了必须输出 `{ok:true,code:"OK",data:null}`
- **覆盖**：AC-7 括号「`void` 命令不要求」；spec:229「`returns.type = 'void'` 的命令接受 `--json` 时输出 `{ "ok": true, "code": "OK", "data": null }`；不输出人读文本」；spec:228「纯写盘命令 `returns.type = 'void'`，不要求 `--json`；`sideEffects = 'write'` 的命令在 `--help` 下必须零写盘」。
- **前置**：TC-086 通过（清单可用，`returnsType` 可读）；TC-032 通过。
- **步骤**：1) 从清单取 `A = {command | json===true}` 与 `V = {command | returnsType==='void'}`；2) 断言 `A ∩ V = ∅` 且 `V` 内每条 `json===false`（清单内部自洽）；3) 对 `V` 逐条跑 `--json`，`JSON.parse` stdout；4) 断言 `ok===true`、`code==='OK'`、`data===null`、stdout 只有这一行 JSON（无人读文本）；5) 对同样条目跑 `--help`，比对 `git status --porcelain` 前后。
- **预期**：`A`/`V` 互斥且 `V` 全部 `json=false`；`V` 的 `--json` **唯一形态** `{ok:true,code:"OK",data:null}`；无额外文本；`--help` 零写盘。
- **判据**：步骤 2 `node -e` 打印 `{"overlap":0,"v":<M>,"vWithJson":0}`；步骤 3 逐条 `node -e` 打印 `{"ok":true,"code":"OK","data":null,"lines":1}`；步骤 5 `git status --porcelain` 前后相同。

### 5.5 skill 文档与可分发（TC-036–TC-041、TC-099）

#### TC-099（集成｜正例）AC-21 无 `skills/` 的 fixture 中，skill-facing 项目命令可独立运行
- **覆盖**：AC-21；spec:480「无 `skills/` fixture 中 skill-facing 项目命令可独立运行 \| 不建 `skills/`，逐个跑 `--help` 与一次真实执行，exit 0」；spec:263「skill 文档只写调用时机 + 一条命令 + `--help` 指针」。
- **前置**：S7 完成（技能已不承载项目工具）；TC-086 通过（`data/cli-inventory.json` 可用）。
- **步骤**：1) `git clone . tmp/tc-noskill`；2) `Remove-Item -Recurse -Force tmp/tc-noskill/skills -ErrorAction SilentlyContinue`，并确认 `Test-Path tmp/tc-noskill/skills` 为 `False`；3) 在 `tmp/tc-noskill` 内对清单 `type='skill-facing'` 每条跑 `<cmd> --help`；4) 每条再跑一次真实执行（只读子命令或最小合法 fixture），记 `$LASTEXITCODE`；5) 对失败项查 stderr 是否出现 `ENOENT` + `skills`。
- **预期**：步骤 3/4 全 `$LASTEXITCODE=0`；两批日志中都不出现 `ENOENT` 指向 `skills/` 的路径。
- **判据**：`Test-Path tmp/tc-noskill/skills` 为 `False`；步骤 3 循环末行 `help ok <N>/<N>`；步骤 4 循环末行 `run ok <N>/<N>`；`rg -c 'ENOENT.*skills' tmp/tc-noskill-help.log, tmp/tc-noskill-run.log` 无命中。

#### TC-036（集成｜正例）AC-8 skill 文档无复制参数表（动态扫描 `skills/**/*.md`）
- **覆盖**：AC-8；spec:457「扫描 `skills/**/*.md`；命中 `node scripts/` 或 `scs` 的文件不得含参数块；文件数以扫描结果为准」；spec:260「skill 文档只写调用时机 + 一条命令 + `--help` 指针，不复制参数表」。
- **前置**：S7 完成（skill 文档已改）。
- **步骤**：1) `(rg --files $R/skills -g '*.md').Count`，记文件数 `N`（写 `tmp/tc-md-scope.txt`）；2) `rg -l "node scripts/|\bscs\b" $R/skills -g '*.md'` 得「命中命令形态」的文件集 `H`；3) 对 `H` 每个文件跑参数块正则：`^\|\s*(参数|选项|flag|--[a-z])` 与 `^\s*--[a-z][a-z-]+ +<`；4) 残留命中逐条登记 `tmp/tc-param-exempt.txt`（含理由）。
- **预期**：`N` 被记录且不再与任何硬编码数字比对；`H` 内的参数块命中 0（或 ≤ 2 条已登记豁免）。
- **判据**：`Test-Path tmp/tc-md-scope.txt` 为 `True` 且 `(Get-Item tmp/tc-md-scope.txt).Length -gt 0`；对 `H` 逐个 `rg -c "^\|\s*(参数|选项|flag|--[a-z])"` 全部无命中；`(Get-Content tmp/tc-param-exempt.txt).Count` ≤ 2。

#### TC-037（人工｜正例）AC-8 抽查：文件数以扫描结果为准，逐项核对三要素
- **覆盖**：AC-8；spec:457「文件数以扫描结果为准」；spec:260「调用时机 + 一条命令 + `--help` 指针」。
- **前置**：TC-036 通过（`tmp/tc-md-scope.txt` 已记录 `N`）。
- **步骤**：1) 读 `N`；2) 抽样 `min(N, 15)` 个 `.md`（覆盖全部 SKILL.md + 2 份 references）；3) 逐个核对：① 有「何时调用」句；② 有恰好一条可复制命令；③ 有 `--help` 指针；4) 落表 `tmp/tc-skill-audit.md`。
- **预期**：抽样数 == `min(N,15)`；三列全勾；`N` 值与 spec 无冲突（spec 已不再写死 13）。
- **判据**：`tmp/tc-skill-audit.md` 数据行数 == 抽样数；`rg -c "\|\s*✗" tmp/tc-skill-audit.md` 命中 0。

#### TC-038（集成｜正例）F4 / AC-10 skill 内不再写旧路径
- **覆盖**：F4；spec:429「skill 仍写旧路径 → `rg` 旧路径」；AC-10 spec:461「`--phase=live` exit 0」；spec:491「skill 文档 50 处 `node scripts/`」（复算：`rg -c "node scripts/" skills -g "*.md"` → 50 处 / 13 文件）。
- **前置**：S7 完成。
- **步骤**：1) `rg -n "node scripts/" $R/skills`；2) `rg -n "tools/" $R/skills`；3) 对每条残留判断是否属 `--help` 指针而非路径复制。
- **预期**：步骤 1 命中 0（或全部替换为 `scs <group> <func>` / 项目命令新路径）；步骤 2 命中 0（`tools/` 全前缀，含 `quality`）。
- **判据**：`rg -c "node scripts/" $R/skills` exit 1（0 命中）；`rg -c "tools/" $R/skills` exit 1。

#### TC-039（e2e｜正例）AC-13 skill 拷走可运行或明确依赖 scs
- **覆盖**：AC-13；spec:462「空目录拷 skill；按 SKILL.md 执行」；spec:521「AC-13 拷走测试；依赖 scs 写清」。
- **前置**：选择一个依赖 scs 的 skill（如 `dev-workflow`）与一个纯文档 skill（如 `carrier-conventions`）。
- **步骤**：1) `New-Item -ItemType Directory -Force tmp/tc-skill/copy`；`Copy-Item -Recurse $R/skills/<skill> tmp/tc-skill/copy/`；2) 读 `tmp/tc-skill/copy/<skill>/SKILL.md` 首屏，断言有依赖声明行（`需要 scs >= x.y.z` 或 `无外部依赖`）；3) 按文档里的第一条命令执行；4) 记录 `$LASTEXITCODE`。
- **预期**：步骤 2 断言通过（两种措辞之一）；步骤 3 在依赖满足时 exit 0，在依赖缺失时按 TC-040 报错。
- **判据**：`rg -c "需要 scs >=|无外部依赖" tmp/tc-skill/copy/<skill>/SKILL.md` 计数 ≥ 1；步骤 3 exit 0。

#### TC-040（e2e｜负例）AC-13 拷走后缺 scs 必须明确报错，不得抛 ENOENT 堆栈
- **覆盖**：AC-13；spec:462「明确依赖 scs」；spec:521「依赖 scs 写清」。
- **前置**：TC-039 通过；`tmp/tc-skill/copy` 已就位。
- **步骤**：1) 先记 `$old = $env:PATH`，再 `$env:PATH = ($env:PATH -split ';' | Where-Object { $_ -notmatch 'npm|nodejs' }) -join ';'` 清掉 scs，按 SKILL.md 第一条命令执行；2) 记录 stderr 首行与 `$LASTEXITCODE`；3) `$env:PATH = $old` 恢复。
- **预期**：`$LASTEXITCODE=2`；stderr 首行含 `scs 未安装` 或 `需要 scs`；stderr 中不出现 `node:internal` 堆栈帧。
- **判据**：`$LASTEXITCODE=2`；stderr 首行匹配 `/scs (未安装|>=)/`；`rg -c 'node:internal/'` 无命中。

#### TC-041（集成｜负例）skill 不得 import 项目内部
- **覆盖**：spec:102「skill A 不得 import skill B 的私有脚本」；spec:87「技能资产 … 不 import 项目内部」；spec:442「不让 skill import 项目内部库」。
- **前置**：S7 完成。
- **步骤**：1) `rg -n "from '\.\./\.\./\.\./(tools|src|scripts)/" $R/skills`；2) `rg -n "from '.*skills/[a-z-]+/scripts/" $R/skills/<skill>/scripts`（跨 skill）；3) 对 `skills/agent-modeling/scripts/render.mjs` 单独确认已删或改为调用项目 CLI。
- **预期**：三条命中 0。
- **判据**：三条 `rg -c` 均 exit 1；`Test-Path $R/skills/agent-modeling/scripts/render.mjs` 为假 或 该文件内 `rg -c "tools/docgen"` 命中 0。

### 5.6 布局迁移（TC-042–TC-051、TC-089–TC-091、TC-098）

#### TC-042（集成｜正例）AC-11 `src/` 无 `.json` 数据文件
- **覆盖**：AC-11；spec:462「`Get-ChildItem src -Recurse -Filter *.json` 0 条」；spec:281「`src/` 内不得出现 `*.json` 数据文件；数据只在 `data/`」。
- **前置**：S4 完成；`$R/src` 存在。
- **步骤**：1) `(Get-ChildItem src -Recurse -Filter *.json -File).Count`（PowerShell 5 主写法，按 §0.6）；2) `(Get-ChildItem data -Recurse -Filter *.json -File).Count`（正对照）；3) 若 tsconfig 生成 `src/**/*.d.ts` 不算（`*.json` 与 `*.d.ts` 是不同扩展名，天然排除）。
- **预期**：步骤 1 计数为 0；步骤 2 计数 ≥ 1（数据确实搬到了 `data/`）。
- **判据**：步骤 1 stdout == `0`；步骤 2 stdout ≥ `1`。

#### TC-043（探针｜负例）AC-11 判别力：塞一个 `.json` 进 `src/` 必须变红
- **覆盖**：AC-11；spec:462；本文件 §0 第 3 条（探针纪律）与 §0.6（PowerShell 5 方言）。
- **前置**：TC-042 通过；`git status --porcelain` 干净。
- **步骤**：1) `Set-Content -Path src/zz-tc043-probe.json -Value '{}' -Encoding utf8NoBOM`；2) 重跑 TC-042 步骤 1；3) `npm run check`，记 `$LASTEXITCODE` 与相关行；4) `Remove-Item src/zz-tc043-probe.json`；5) `git status --porcelain`。
- **预期**：步骤 2 计数 = 1；步骤 3 `$LASTEXITCODE=1` 且输出出现该探针路径；步骤 5 输出为空。
- **判据**：步骤 2 stdout == `1`；步骤 3 exit 1 且输出含 `zz-tc043-probe.json`；步骤 5 stdout 为空。

#### TC-044（集成｜正例）AC-10 `tools/` 旧活引用清零（统一门禁 `--phase=live`）
- **覆盖**：AC-10；spec:461「`node scripts/common/checks/check-legacy-paths.mjs --phase=live` exit 0」；spec:295「`--phase=live` 判 `tools/` 活引用为 0（排除 `docs/`、`data/`、历史）；AC-10 与 S7 共用这一条，不再各写一套检索式」；spec:293「兼容期结束后删除」。
- **前置**：S7 完成（兼容层已删）。
- **步骤**：1) `node scripts/common/checks/check-legacy-paths.mjs --phase=live`；2) 记 stdout 首/末行与 `$LASTEXITCODE`；3) `rg -n 'tools/quality' src scripts skills package.json`（只扫代码区，验质量目录残留）。
- **预期**：步骤 1 `$LASTEXITCODE=0`，stdout 含扫描计数且 `scanned ≥ 1`（失能守卫防护）；步骤 3 命中 0。
- **判据**：步骤 1 `$LASTEXITCODE == 0` 且 stdout 匹配 `/scanned=\d+/` 且数值 ≥ 1，并含 `excluded=` 清单；步骤 3 `rg` exit 1。

#### TC-045（探针｜负例）AC-10 判别力：非排除区里塞旧路径，门禁必须变红
- **覆盖**：AC-10；spec:461；spec:295；本文件 §0 第 3 条与 §0.6。
- **前置**：TC-044 通过；`git status --porcelain` 干净。
- **步骤**：1) `Set-Content src/zz-tc045-probe.ts -Value '// tools/docgen/x.mjs' -Encoding utf8NoBOM`；2) 重跑 TC-044 步骤 1；3) `Remove-Item src/zz-tc045-probe.ts`；4) `git status --porcelain`；5) 重跑门禁确认恢复绿。
- **预期**：步骤 2 `$LASTEXITCODE=1` 且输出点名 `zz-tc045-probe.ts`；步骤 4 为空；步骤 5 `$LASTEXITCODE=0`。
- **判据**：步骤 2 exit 1 且输出含 `zz-tc045-probe.ts`；步骤 4 stdout 为空；步骤 5 exit 0。

#### TC-091（集成｜正例）AC-10 覆盖面：`tools/quality` 盘点产出 `data/quality/inventory.json` 且映射完整
- **覆盖**：AC-10；spec:294「`tools/quality/**`：先盘点；代码 → `src/quality`，注解/配置 → `data/quality`；盘点产出 `data/quality/inventory.json`」；spec:461。
- **前置**：S4 完成（盘点已落地）；基线 #36 记录源侧有 1 个文件。
- **步骤**：1) `Test-Path data/quality/inventory.json`；2) `node -e` 解析，断言是数组且每项含 `from` / `to`；3) 断言 `from` 集合 == 当前 `tools/quality` 下全部文件；4) 断言每个 `to` 的目标存在（`Test-Path`）；5) 重跑 TC-044 步骤 1。
- **预期**：文件存在；`from` 覆盖全部源文件（无 `gaps`）；`to` 全部落地（无 `missingTo`）；门禁 exit 0。
- **判据**：步骤 1 输出 `True`；步骤 2 `node -e` 打印 `{"n":<N>,"srcCount":<M>,"gaps":[],"missingTo":[]}` 且 `N===M`、两数组为空；步骤 5 exit 0。

#### TC-098（探针｜负例）AC-10 覆盖面：`tools/quality` 的旧引用必须被门禁抓到
- **覆盖**：AC-10；spec:294；spec:295；本文件 §0 第 3 条。
- **前置**：TC-091 通过；`git status --porcelain` 干净。
- **步骤**：1) `Set-Content src/zz-tc098-probe.ts -Value '// data/quality/inventory.json 由 tools/quality 迁来' -Encoding utf8NoBOM`；2) 重跑 TC-044 步骤 1；3) `Remove-Item src/zz-tc098-probe.ts`；4) `git status --porcelain`。
- **预期**：步骤 2 `$LASTEXITCODE=1` 且输出含 `zz-tc098-probe.ts`（证明 `tools/quality` 前缀在门禁扫描面内）；步骤 4 为空。
- **判据**：步骤 2 exit 1 且输出含 `zz-tc098-probe.ts` 与 `tools/quality`；步骤 4 stdout 为空。

#### TC-046（集成｜正例）`scripts/` 保持 `.mjs`，不出现 `.ts`
- **覆盖**：spec:86「开发期入口 `retro-skills/scripts` | mjs」；spec:276「`scripts/**/*.mjs` 排除」；spec:57「`scripts/` 保持 mjs」。
- **前置**：S4 完成。
- **步骤**：1) `rg --files $R/scripts -g '*.ts'`；2) `(rg --files $R/scripts -g '*.mjs').Count`；3) 与 TC-002 基线比较。
- **预期**：步骤 1 无命中；步骤 2 计数 ≥ 基线（只增不减，允许新增检查脚本）。
- **判据**：`(rg --files $R/scripts -g '*.ts').Count` == 0；步骤 2 计数 ≥ `(Get-Content tmp/tc-baseline/scripts-mjs-count.txt) -as [int]`。

#### TC-047（单元｜正例）tsconfig `include` 只覆盖 `src/**/*.ts`
- **覆盖**：spec:276「`tsconfig` 的 `include` 只覆盖 `src/**/*.ts`；`scripts/**/*.mjs` 排除」；spec:279「`data/` 不参与编译」。
- **前置**：`$R/tsconfig.json` 存在。
- **步骤**：1) `node -e` 读 `tsconfig.json`（允许 `extends`，需解析合并后的 `include`）；2) 断言 `include` 不含 `scripts`、`skills`、`data`、`output`、`dist`；3) 断言 `src` 在 `include` 中。
- **预期**：`include` 只含 `src/**/*.ts`（或等价），无五个排除项。
- **判据**：`node -e` 打印 `{"include":["src/**/*.ts"],"badKeys":[]}`；`badKeys` 为空。

#### TC-089（集成｜负例）`scripts/` 不得直接 import `src/**/*.ts`（只能 `dist` 或包名）
- **覆盖**：spec:278「`scripts/` 的 mjs 不得直接 import `src/**/*.ts`；只能 `node dist/...` 或 import `retro-skills-utils`。`precheck` / `pretest` 先 `npm run build`」；spec:541「AS-13 `src/` 编译到 `dist/`；`scripts/` 通过 `dist` 引用」；spec:99「跨层一律用包名或 `--root` 参数」。
- **前置**：S4 完成；`$R/dist` 已生成（TC-090）。
- **步骤**：1) `rg -n "from '.*src/.*\.ts'|require\(.*src/.*\.ts" $R/scripts`；2) 造反例 `tmp/tc-lay-ts/probe.mjs`：`import '../../../src/docgen/index.ts'`，`node tmp/tc-lay-ts/probe.mjs`；3) 记录 exit 与 stderr 首行；4) 删 `tmp/tc-lay-ts`。
- **预期**：步骤 1 命中 0；步骤 3 exit ≠ 0（Node 不认 `.ts`，即使 Node 22 有 strip-types 也需显式开关，本仓不启用）；stderr 含 `Unknown file extension` 或 `ERR_UNKNOWN_FILE_EXTENSION` 或 `Cannot find module`。
- **判据**：步骤 1 exit 1（0 命中）；步骤 3 exit ≠ 0 且 stderr 匹配 `/ERR_UNKNOWN_FILE_EXTENSION|Unknown file extension|Cannot find module/`。

#### TC-090（集成｜正例）`src/` 编译到 `dist/`，`scripts/` 经 `node dist/...` 引用
- **覆盖**：spec:277「`src/` 编译到 `dist/`（`tsc -p tsconfig.build.json`，`outDir: dist`）」；spec:83「项目构建产物 `retro-skills/dist` … `scripts/` mjs 通过 `node dist/...` 或包名引用」；F1；spec:541「AS-13」。
- **前置**：`$R/tsconfig.build.json` 存在；`$R/src` 非空。
- **步骤**：1) `node -e "const c=require('./tsconfig.build.json');console.log(JSON.stringify({outDir:c.compilerOptions?.outDir,include:c.include}))"`；2) `Remove-Item -Recurse -Force dist`；`npm run build`；3) `Test-Path dist/index.js`（或任一声明的入口）；4) `node dist/<入口>.js --help`；5) `rg -c "node dist/|from 'dist/" $R/scripts $R/package.json`。
- **预期**：`outDir==='dist'`；`include` 只含 `src/**/*.ts`；步骤 2 exit 0；步骤 3 入口存在；步骤 4 exit 0；步骤 5 计数 ≥ 1（确实经由 dist 引用）。
- **判据**：步骤 1 打印 `{"outDir":"dist","include":["src/**/*.ts"]}`；步骤 2 exit 0 且中无 `error TS`；步骤 4 exit 0；步骤 5 计数 ≥ 1。

#### TC-048（集成｜正例）跨层相对 import 必须清零
- **覆盖**：spec:281「相对 import 不跨 `src` / `scripts` / `skills` 边界；跨层一律用包名或 `--root` 参数」；spec:99-103 依赖方向 5 条。
- **前置**：S4 完成。
- **步骤**：1) `rg -n "from '\.\./(src|scripts|skills)/" $R/scripts $R/skills`；2) `rg -n "from '\.\./\.\./(scripts|skills)/" $R/src`；3) `rg -n "from '.*(data|output)/" $R/src $R/scripts`（数据/生成物不得 import）。
- **预期**：三条命中 0。
- **判据**：三条 `rg -c` 均 exit 1；负对照：`rg -c "from 'retro-skills-utils/" $R/src $R/scripts` 计数 ≥ 1（证明包名方式在用）。

#### TC-049（集成｜正例）`data/` 只被读写、不被 import；scope-sweep 配置已迁入
- **覆盖**：spec:84「项目数据 `retro-skills/data` … 不被 import，只被读写」；spec:290「`keywords.json` / `baseline.json` → `data/scope-sweep/`」；spec:306 `.dev-workflow.json` 的 `scope` 配置。
- **前置**：S5 完成。
- **步骤**：1) `@('$R/data/scope-sweep/keywords.json','$R/data/scope-sweep/baseline.json') | ForEach-Object { Test-Path $_ }`；2) `Test-Path $R/data/docgen/models`；3) `rg -n "from '.*data/" $R/src $R/scripts`；4) `node -e "const c=require('./.dev-workflow.json');console.log(c.scope.config,c.scope.baseline)"`。
- **预期**：步骤 1/2 全 `True`；步骤 3 无命中；步骤 4 打印两个 `data/scope-sweep/...` 路径。
- **判据**：两条 `Test-Path` 全 `True`；`rg -c "from '.*data/" $R/src $R/scripts` 无命中；步骤 4 stdout 首行 == `data/scope-sweep/keywords.json data/scope-sweep/baseline.json`。

#### TC-050（集成｜正例）AC-9 全仓检查绿
- **覆盖**：AC-9；spec:458「`npm run check` 末行 `check 全部通过`」；[check-all.mjs:670](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L670)「`console.log('check 全部通过')`」。
- **前置**：任一状态（S0–S8）都必须跑；本节用于 S4 判定。
- **步骤**：1) `npm run check *> tmp/tc-check.log`；2) 记 `$LASTEXITCODE` 与末行。
- **预期**：`$LASTEXITCODE=0`；末行恰为 `check 全部通过`；日志中无 `✗` / `FAIL` / `bad 1` 类行。
- **判据**：`$LASTEXITCODE=0`；`Get-Content -Tail 1 tmp/tc-check.log` == `check 全部通过`；`rg -c '^(FAIL|✗)' tmp/tc-check.log` 无命中。

#### TC-051（集成｜正例）`tools/` → `src/` + `data/` 的 9 条映射逐条落地（含 `quality`）
- **覆盖**：spec:285-293 的 9 条迁移映射；spec:292「迁移期 `tools/` 保留薄 re-export；兼容期结束后删除」；spec:293「`tools/quality/**`：先盘点；代码 → `src/quality`，注解/配置 → `data/quality`」。
- **前置**：S7 完成。
- **步骤**：1) 对前 8 条映射逐条 `Test-Path` 目标：`src/docgen`、`src/execution-matrix`、`src/review-ledger`、`src/observation-check`、`src/eval-repro`、`src/scope-sweep`、`data/docgen/models`、`data/scope-sweep`；2) 第 9 条（`quality`）断言 `(Test-Path $R/src/quality) -or (Test-Path $R/data/quality)` 且 `Get-ChildItem $R/data/quality, $R/src/quality -ErrorAction SilentlyContinue` 至少一侧有内容；3) `Test-Path $R/tools`（迁移期 vs 删除后）；4) `Test-Path $R/src/scope-sweep` 与 `Test-Path $R/data/scope-sweep` 分离。
- **预期**：8 个目标目录全 `True`；`quality` 至少一侧落地；`tools/` 为 `False`（S7 后）或只剩兼容层（S4–S6）；引擎在 `src/`、数据在 `data/`。
- **判据**：8 条 `Test-Path` 全 `True`；步骤 2 组合表达式为 `True`；`(Get-ChildItem $R/src/scope-sweep -Recurse -Filter *.json -File).Count` == 0；`(Get-ChildItem $R/data/scope-sweep -Recurse -Filter *.json -File).Count` ≥ 2。

### 5.7 `output/` 与 aas（TC-052–TC-057、TC-095）

#### TC-052（e2e｜正例）AC-14 `output/` fresh clone 可生成并检查
- **覆盖**：AC-14；spec:463「`npm run agents:generate` + `npm run rules:generate` + `npm run check`」；spec:332「docgen 生成目标改为 `output/agents` / `output/rules`」；spec:334「`npm run check` 前先生成；CI 先生成再校验」。
- **前置**：TC-051 通过；`output/` 不入仓（AS-1）时此用例是必过项。
- **步骤**：1) `Remove-Item -Recurse -Force tmp/tc-fresh -ErrorAction SilentlyContinue`；`git clone . tmp/tc-fresh`；2) `Set-Location tmp/tc-fresh`；`npm ci`；3) `npm run agents:generate`；`npm run rules:generate`；4) `@('output/agents','output/rules') | ForEach-Object { Test-Path $_ }`；5) `npm run check`。
- **预期**：步骤 3 两条 `$LASTEXITCODE=0`；步骤 4 两目录非空且 `.md` 数 = 模型数；步骤 5 末行 `check 全部通过`。
- **判据**：步骤 3 两条 `$LASTEXITCODE=0`；`(Get-ChildItem output/agents -Recurse -Filter *.md -File).Count` ≥ 1 且 `(Get-ChildItem output/rules -Recurse -Filter *.md -File).Count` ≥ 1；`Get-Content -Tail 1` == `check 全部通过`。

#### TC-053（e2e｜负例）F5 跳过生成时检查必须红（生成前置门）
- **覆盖**：F5；spec:428「`output/` 被忽略后 fresh clone 失败 → 生成前置门 + CI」；spec:335「若 `output/` 入 `.gitignore`：CI 必须校验生成物」。
- **前置**：TC-052 通过（证明正常路径绿）。
- **步骤**：1) 在 `tmp/tc-fresh` 里 `Remove-Item -Recurse -Force output`；2) `npm run check`；3) 记 exit 与首行；4) `npm run agents:generate` 后重跑，确认恢复绿。
- **预期**：步骤 2 exit 1；首行/stderr 明示 `output/` 缺失与应跑哪条生成命令；步骤 4 恢复 `check 全部通过`。
- **判据**：步骤 2 exit 1 且输出匹配 `/output.*(缺失|不存在)/` 并含生成命令名；步骤 4 末行 == `check 全部通过`。

#### TC-054（e2e｜正例）AC-15 `aas sync` exit 0，且按 `nameTemplate` 映射后源/目标 sha256 一致
- **覆盖**：AC-15；spec:466「`aas sync` exit 0；安装目标 realpath 指向 `output/`；按 `nameTemplate` 映射后源/目标 sha256 相同」；spec:335「`aas` 的 `sync.config.json` 源路径改为 `output/`」；spec:338「按 aas `nameTemplate` 映射后，源文件与安装目标 sha256 一致；只判 exit 0 不算通过」。
- **前置**：TC-052 已生成 `output/`；aas 可用（`node $A/src/main.mjs`）；已读 `$A/sync.config.json` 的 `nameTemplate`（`rules` 项为 `rule-{name}`，`agents` 项为 `{name}`）。
- **步骤**：1) `aas sync`；2) 记 `$LASTEXITCODE` 与末行；3) 对 `output/rules/*.md` 逐个按 `rule-{name}` 求目标路径，用 `Get-FileHash -Algorithm SHA256` 比对源与目标；4) 对 `output/agents/*.md` 按 `{name}` 求目标路径比对；5) `git status --porcelain`。
- **预期**：步骤 1 `$LASTEXITCODE=0`；步骤 3/4 每对 hash 相等，且配对数 == 源文件数（不许漏配）；步骤 5 干净。
- **判据**：`aas sync` exit 0；配对脚本末行 `aas-sha ok <N>/<N>`（两组各一行），`mismatch=0`、`unmapped=0`；步骤 5 stdout 为空。

#### TC-055（e2e｜负例）F6 aas 源路径错必须显式失败
- **覆盖**：F6；spec:429「改了 `output/` 未改 aas → `aas sync` 失败」；spec:333「`aas` 的 `sync.config.json` 源路径改为 `output/`」。
- **前置**：TC-054 通过。
- **步骤**：1) 备份 `$A/sync.config.json`；2) 把 `rules` 项的 `srcDir` 改为 `output/rules`，同时 `Move-Item output/rules output/rules.bak`；3) `aas sync`；4) 恢复目录与配置；5) 重跑 `aas sync`。
- **预期**：步骤 3 exit ≠ 0，stderr 含 `源目录不存在` 与 `output/rules`；步骤 5 exit 0。
- **判据**：步骤 3 exit ≠ 0 且 stderr 匹配 `/源目录.*不存在|ENOENT.*output\/rules/`；步骤 5 exit 0；步骤 4 后 `git status --porcelain` 干净。

#### TC-056（集成｜边界）AS-1 两分支必须各自成立（tracked 或 ignored + CI 校验）
- **覆盖**：spec:529「AS-1 `output/` 最终入 `.gitignore`，CI 生成并校验」；spec:335「若 `output/` 入 `.gitignore`：CI 必须校验生成物；否则保留 tracked」；spec:554「Q-1」；spec:337「旧 `agents/` / `rules/` 是否保留一个周期由 Q-1 决定」。
- **前置**：Q-1 已裁决（spec 当前默认 AS-1）。
- **步骤**：1) `rg -n "^output/?$" $R/.gitignore`；2) 分支 A（命中）：`(git ls-files output).Count` 应为 0，且 `npm run check` 内含生成步骤（`rg -n 'generate' $R/scripts/check-all.mjs` 有命中）；3) 分支 B（未命中）：`(git ls-files output).Count` ≥ 1，且 `git diff --exit-code output` 在生成后 `$LASTEXITCODE=0`。
- **预期**：恰好一支成立；两支同时不成立 = 红。
- **判据**：`(A: ls-files count==0 && check-all 含 generate) || (B: ls-files count>=1 && git diff --exit-code output == 0)`；另一支不得同时成立。

#### TC-057（集成｜负例）`output/` 不得被任何代码 import
- **覆盖**：spec:85「生成物 `retro-skills/output` … 不被 import」；spec:84「`data` 不被 import，只被读写」。
- **前置**：S6 完成。
- **步骤**：1) `rg -n "from '.*output/" $R/src $R/scripts $R/skills`；2) `rg -n "require\(.*output/" $R/src $R/scripts $R/skills`；3) `rg -n "readFileSync\(.*output/|import\(.*output/" $R/src $R/scripts`（读也算依赖，应改为参数）。
- **预期**：三条命中 0（若必须读，必须经参数传入路径，不得硬编码 `output/`）。
- **判据**：三条 `rg -c` 均 exit 1；例外仅允许 `scripts/check-all.mjs` 的生成前置门（需在 `tmp/tc-output-exempt.txt` 登记，行数 ≤ 1）。

#### TC-095（e2e｜正例）AC-15 续：每个安装目标的 realpath 必须落在 `output/` 内
- **覆盖**：AC-15；spec:466「安装目标 realpath 指向 `output/`」；spec:338「目标 realpath 指向 `output/`」；spec:532「AS-2 aas 继续负责安装 / junction」。
- **前置**：TC-054 通过（映射后 sha256 已一致）。
- **步骤**：1) 对每个安装目标跑 `node -e "const fs=require('fs');const p=process.argv[1];console.log(fs.lstatSync(p).isSymbolicLink(), fs.realpathSync(p))"`；2) 断言 realpath 以 `<repo>/output/` 开头（拷贝模式不满足「指向」，明确判红）；3) `node -e` 检查 `sync.config.json` 的 `linkTargets[*].srcDir` 是否全含 `output/`。
- **预期**：每个目标 realpath 都在 `output/` 内；`srcDir` 无残留 `rules` / `agents` 根目录写法。
- **判据**：步骤 1 逐条满足 `realpath.startsWith('<repo>/output/')`；步骤 3 输出 `0`（不含量 = 0）。

### 5.8 dev-workflow 解耦（TC-058–TC-065）

#### TC-058（e2e｜正例）AC-12 空项目 + `.dev-workflow.json` + 1 份合法账，可跑 `check-gate-record`
- **覆盖**：AC-12；spec:463「fixture 含 `.dev-workflow.json` + 1 份 `gate-record.md`（六列齐、① 行证据非空）+ 最小 `data/scope-sweep/`；跑 `check-gate-record` / `scope-sweep`」；spec:320「`check-gate-record` | `--root` / `--records-dir` / `--template` / `--roles` / `--limits`」。
- **前置**：无（这是空项目，不依赖 retro-skills 代码）。
- **步骤**：1) 建 `tmp/tc-empty`：`.dev-workflow.json`（`recordsDir: "records"`、`template` 指向技能内模板绝对路径）+ `records/20260101000000-tc/gate-record.md` + `data/scope-sweep/{keywords.json,baseline.json}` 最小集；2) 合法账按 spec:463 的最小集构造：**六列齐**（段 / 申报人 / 签字人 / 核了什么 / 结论 / 时间）+ **① 行证据列非空**（含 `path:line` 或命令锚）；3) `node <技能路径>/scripts/check-gate-record.mjs --root tmp/tc-empty`；4) 破坏一：删掉 `gate-record.md` 重跑；5) 破坏二：把 ① 行证据列清空重跑；6) 恢复后重跑确认绿。
- **预期**：步骤 3 exit 0，末行 `gate-record ok` 或 `tasks N rows R bad 0`（[SKILL.md:64](file:///d:/Seed/retro-skills/skills/dev-workflow/SKILL.md#L64) 的既有字面串）；步骤 4 exit 1 且报「缺 gate-record.md」；步骤 5 exit 1 且报「① 行证据为空」类判据；步骤 6 exit 0。
- **判据**：步骤 3 exit 0 且末行匹配 `/gate-record ok$|tasks \d+ rows \d+ bad 0/`；步骤 4 exit 1；步骤 5 exit 1 且 stderr 指向 ① 行；步骤 6 exit 0。

#### TC-059（e2e｜正例）AC-12 空项目 + 最小 `data/scope-sweep/`，可跑 `scope-sweep --check`
- **覆盖**：AC-12；spec:461「跑 `check-gate-record` / `scope-sweep`」；spec:319「`scope-sweep` | `--root` / `--config` / `--baseline` / `--impact`」。
- **前置**：TC-058 步骤 1 已建 `tmp/tc-empty` 的 `data/scope-sweep/`。
- **步骤**：1) 在 `tmp/tc-empty/data/scope-sweep/` 放 `keywords.json`（1 条口径）与 `baseline.json`（基线 0 命中）与一份 scope 内文件（不命中）；2) `node <技能路径>/scripts/scope-sweep.mjs --root tmp/tc-empty --config data/scope-sweep/keywords.json --baseline data/scope-sweep/baseline.json --check`；3) 制造超基线命中（往 scope 文件写关键词），重跑。
- **预期**：步骤 2 exit 0，末行 `sweep ok`；步骤 3 exit 1 且 stdout 显示 `命中 1 > 基线 0`。
- **判据**：步骤 2 exit 0 且末行 == `sweep ok`；步骤 3 exit 1 且 stdout 匹配 `/命中\s*\d+\s*>\s*基线\s*\d+/`。

#### TC-060（e2e｜负例）缺配置时必须 fail-closed，不得回落到仓内默认值
- **覆盖**：spec:430「F7 dev-workflow 默认值仍绑仓 \| 未传参」；spec:327「项目策略（records 目录、角色名、阈值、scope 配置）→ `.dev-workflow.json`」；本文件术语「fail-closed」。
- **前置**：TC-058 / TC-059 通过。
- **步骤**：1) `Move-Item tmp/tc-empty/.dev-workflow.json tmp/tc-empty/.dev-workflow.json.bak`；2) 在有配置能跑成功的同一命令上重跑（不传 `--root`、不传 `--records-dir`）；3) 恢复配置。
- **预期**：步骤 2 exit 2（用法错）；stderr 首行含 `找不到 .dev-workflow.json` 或 `必须给 --root`；不得静默回落到 `docs/devworkflows`。
- **判据**：步骤 2 exit 2；stderr 匹配 `/\.dev-workflow\.json|必须给 --root/`；stdout 不含 `docs/devworkflows`。

#### TC-061（e2e｜负例）F12 `limits` 走配置：改阈值必须生效
- **覆盖**：F12；spec:435「角色/阈值写死在代码 \| 未读配置 \| 配置覆盖测试」；spec:304「`"limits": { "fileBytes": 40960, "row": 800, "criteria": 300, "evidence": 250, "verdict": 120 }`」。
- **前置**：TC-058 通过。
- **步骤**：1) 在 `tmp/tc-empty/.dev-workflow.json` 把 `limits.row` 改为 `10`；2) 造一份「某行 20 字符宽」的 gate-record；3) 跑 `check-gate-record --root tmp/tc-empty`；4) 改回 `800` 重跑。
- **预期**：步骤 3 exit 1，stderr 含 `行` 与 `10`（上限值）；步骤 4 exit 0。
- **判据**：步骤 3 exit 1 且 stderr 匹配 `/行.{0,10}10|row.{0,10}10/`；步骤 4 末行 `gate-record ok`。

#### TC-062（e2e｜负例）F12 `roles` 走配置：改角色表必须改变自签判定
- **覆盖**：F12；spec:435；spec:303「`"roles": { "①": ["用户"], … "④": ["sdet"], "⑤": ["用户"] }`」；[check-gate-record.mjs:34](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-gate-record.mjs#L34) 现网写死的角色表。
- **前置**：TC-058 通过；准备一份「④ 行申报人 = 签字人 = `sdet`」的 fixture（自签）。
- **步骤**：1) 默认 `roles.④ = ["sdet"]` 下跑 → 应红（自签）；2) 把 `roles.④` 改为 `["sdet","开发"]` 并把签字人改为 `开发` → 应绿；3) 恢复。
- **预期**：步骤 1 exit 1 且报「自签 / 不得同一实例」；步骤 2 exit 0。
- **判据**：步骤 1 exit 1 且 stderr 匹配 `/自签|同一实例|R2/`；步骤 2 exit 0。

#### TC-063（集成｜正例）F7 默认值不绑仓：技能脚本里不再出现 `docs/devworkflows`
- **覆盖**：F7；spec:430「dev-workflow 默认值仍绑仓」；spec:326「通用检查逻辑 → `skills/dev-workflow/scripts/` 或 scs（按 B 判据）」；[check-gate-record.mjs:15](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-gate-record.mjs#L15)「`export const RECORD_DIR = 'docs/devworkflows'`」（迁移前形态）。
- **前置**：S5 完成。
- **步骤**：1) `rg -n "docs/devworkflows|docs/superpowers|tools/scope-sweep" $R/skills/dev-workflow`；2) `rg -n "recordsDir|reviewDirs|historyPrefixes" $R/.dev-workflow.json`；3) `rg -n "docs/devworkflows" $R/scripts`（项目侧薄包装允许出现）。
- **预期**：步骤 1 命中 0（技能内不绑仓）；步骤 2 命中 ≥ 3（配置承载）；步骤 3 允许命中（项目适配层）。
- **判据**：步骤 1 `rg -c` exit 1（0 命中）；步骤 2 计数 ≥ 3。

#### TC-064（e2e｜负例）F7 参数化生效：`--root` / `--records-dir` 覆盖默认
- **覆盖**：F7；spec:318 参数表；spec:321「`check-current-plans` | `--root` / `--manifest`」。
- **前置**：TC-060 通过。
- **步骤**：1) 在 `tmp/tc-empty` 用非默认 `recordsDir: "records"` 跑一次（TC-058）；2) 再用 `--records-dir records2` 并只在该目录放合法账；3) 断言扫描面确实切换。
- **预期**：步骤 2 exit 0 且输出里的任务数来自 `records2`；输出中不出现 `records/`（除非 `records2` 为空则应红）。
- **判据**：步骤 2 exit 0 且 stdout 含 `records2`；`rg -c "records/2026" <<< "$stdout"` == 0。

#### TC-065（集成｜正例）通用层归属：retro-skills 不保留第二份实现
- **覆盖**：spec:328「retro-skills 只留配置与薄包装，不保留第二份实现」；spec:326「通用检查逻辑 → `skills/dev-workflow/scripts/` 或 scs」；spec:383「不变量 4 兼容层只做 re-export」。
- **前置**：S5 完成。
- **步骤**：1) `rg -n "export function (splitRow|fenceMask|escapeCell)" $R/scripts $R/skills`；2) `rg -n "function checkGateRecord|function validateGateRecord" $R/scripts`；3) `(Get-Content <项目侧包装>).Count` 与 `(Get-Content <技能侧实现>).Count`。
- **预期**：步骤 1 命中 0（纯函数只在 lib）；步骤 2 命中 0（逻辑在技能侧）；步骤 3 项目侧 ≤ 20 行。
- **判据**：步骤 1/2 `rg -c` 均 exit 1；步骤 3 项目侧行数 ≤ 20。

### 5.9 迁移状态机与回滚（TC-066–TC-083、TC-092–TC-097）

> 每个状态用例都先断言「上一状态已满足」，再断言本状态退出条件；每个状态跑完必须补 TC-081（`npm run check` 绿）。

#### TC-066（集成｜正例）S0→S1：lib 骨架退出条件
- **覆盖**：spec:363「S1 | Lib 骨架 | S0 完成 | lib build/test 绿；本地引用可 import | `tools/` 仍在 | 删 lib 与依赖」；spec:362「S0 | Legacy | 现状」。
- **前置**：S0 已冻结（TC-002 基线完成）；P0 决策已冻结。
- **步骤**：1) `Set-Location $U`；`npm run build`；`npm test`；2) 在消费方 `node -e "import('retro-skills-utils').then(m=>console.log(typeof m))"`；3) `Test-Path $R/tools`（允许仍在）。
- **预期**：步骤 1 exit 0 ×2；步骤 2 打印 `object`；步骤 3 exit 0。
- **判据**：三条命令全 exit 0；步骤 2 stdout 首行 == `object`。

#### TC-067（集成｜正例）S1→S2：第一批 6 模块有 lib 版，旧文件变薄壳
- **覆盖**：spec:364「S2 | 第一批抽取 | S1 完成 | markdown/json/atomic/normalize/cli/diff 有 lib 版；旧文件变薄壳 | 两套 import 并存」；spec:158-171 API 清单；spec:374「S2 允许的旧文件壳」。
- **前置**：TC-066 通过。
- **步骤**：1) 逐一确认 6 组子路径可 import（`markdown/*`、`fs/json`、`fs/atomic-write`、`text/normalize`、`cli/*`、`diff`）；2) 对 5 个旧文件跑 TC-016 的薄壳判据；3) 统计「旧 import 仍在」的调用方数量（允许并存）。
- **预期**：6 组全可 import；5 个旧文件均为薄壳；并存计数 ≥ 0 且被登记。
- **判据**：`node tmp/tc-u-lib/probe-first-batch.mjs` 末行 `first-batch ok 6/6`；薄壳判据 5/5 通过。

#### TC-068（集成｜正例）S2→S3：`scs list/help` + `--json` 稳定（两次输出字节相同）
- **覆盖**：spec:365「S3 | scs registry/help | S2 完成 | `scs list/help` + `--json` 稳定 | 旧命令保留 | 回退 registry」。
- **前置**：TC-067 通过。
- **步骤**：1) `scs list --json > tmp/tc-s3-a.json`；2) 再跑一次到 `tmp/tc-s3-b.json`；3) `Compare-Object (Get-Content tmp/tc-s3-a.json) (Get-Content tmp/tc-s3-b.json)`；4) `scs help check observable --json`（旧命令仍可用）。
- **预期**：步骤 3 无差异；旧命令 `$LASTEXITCODE=0`。
- **判据**：`Compare-Object` 输出为空；步骤 4 `$LASTEXITCODE=0` 且 `ok===true`。

#### TC-069（集成｜正例）S3→S4：`tools/` 代码/数据分离，旧路径 re-export
- **覆盖**：spec:366「S4 | src/data 拆分 | S3 完成 | `tools/` 代码/数据分离；旧路径 re-export | `tools/` 兼容层 | 恢复 `tools/`」；spec:290-291。
- **前置**：TC-068 通过。
- **步骤**：1) `(Get-ChildItem $R/tools -Recurse -Filter *.json -File | Where-Object { $_.FullName -notmatch '\\jsons\\' }).Count`（数据应已迁走）；2) `Test-Path $R/data/docgen/models`；3) 旧路径 import 仍可用（任取 `tools/execution-matrix/markdown-rows.mjs` 跑一次 import）；4) 跑 TC-050。
- **预期**：步骤 1 计数为 0 或只剩薄壳豁免清单内的文件；步骤 2 存在；步骤 3 exit 0；步骤 4 绿。
- **判据**：步骤 1 ≤ 豁免清单行数；步骤 3 exit 0；步骤 4 末行 == `check 全部通过`。

#### TC-070（集成｜正例）S4→S5：空项目 + 配置可跑检查
- **覆盖**：spec:367「S5 | dev-workflow 解耦 | S4 完成 | 空项目 + 配置可跑检查 | 项目适配层与技能通用层并存 | 恢复旧默认值」。
- **前置**：TC-069 通过。
- **步骤**：1) 重跑 TC-058；2) 重跑 TC-059；3) 重跑 TC-050（项目侧仍绿）。
- **预期**：三条全绿（空项目与项目自身同时可跑）。
- **判据**：TC-058 / TC-059 / TC-050 的判据同时成立。

#### TC-071（集成｜正例）S5→S6：docgen 写 `output/`，aas 通过
- **覆盖**：spec:368「S6 | output/aas | S5 完成 | docgen 写 `output/`；aas 通过 | `agents/`/`rules/` 旧产物可保留一个周期 | 改回旧目标」；spec:332；spec:375「S6 允许的旧产物」。
- **前置**：TC-070 通过。
- **步骤**：1) `npm run agents:generate`；`npm run rules:generate`；2) `@('output/agents','output/rules') | ForEach-Object { Test-Path $_ }`；3) `aas sync`；4) 旧 `agents/`、`rules/` 若仍存在，按文件名逐个比对 `(Get-FileHash -Algorithm SHA256).Hash`（过渡期一致性）。
- **预期**：步骤 1 两条 `$LASTEXITCODE=0`；步骤 3 `$LASTEXITCODE=0`；步骤 4 若旧产物存在则 hash 全相同。
- **判据**：步骤 1/3 `$LASTEXITCODE=0`；`Compare-Object (Get-ChildItem output/agents -Filter *.md | Get-FileHash -Algorithm SHA256 | Select-Object -ExpandProperty Hash) (Get-ChildItem agents -Filter *.md | Get-FileHash -Algorithm SHA256 | Select-Object -ExpandProperty Hash)` 输出为空（旧产物存在时）。

#### TC-072（集成｜正例）S6→S7：删除兼容层，skills 无项目工具
- **覆盖**：spec:369「S7 | 清理 | S6 完成 | 删除兼容层；skills 无项目工具 | 旧 docs 历史路径保留 | 按阶段回滚」；spec:376「S7 兼容层删除触发」。
- **前置**：TC-071 通过。
- **步骤**：1) `Test-Path $R/tools`（应为假）；2) 重跑 TC-044（旧活引用仅 docs）；3) 重跑 TC-041（skill 不 import 项目内部）；4) 重跑 TC-050。
- **预期**：步骤 1 假（`tools/` 已删）；2/3 命中 0；4 绿。
- **判据**：`Test-Path $R/tools` exit 1；TC-044 / TC-041 / TC-050 判据成立。

#### TC-073（集成｜正例）S8 Done：AC-1..AC-20 汇总全绿
- **覆盖**：spec:370「S8 | Done | S7 完成 | 全部验收通过 | 无 | 无」；spec:469「AC-20」。
- **前置**：TC-003..TC-079 全部通过。
- **步骤**：1) 跑 `tmp/tc-ac-matrix.mjs`（把 §4.1 的 20 条 AC 映射到本文件对应用例的判据，逐条 exit code 汇总）；2) 输出未通过清单。
- **预期**：20 条 AC 全部 `PASS`；未通过清单为空。
- **判据**：脚本末行 `ac ok 20/20`；`ac fail` 行数 == 0。

#### TC-074（e2e｜正例）AC-20 回滚 S1：删 lib 与依赖后检查仍绿
- **覆盖**：AC-20；spec:363 回滚列「删 lib 与依赖」；spec:469「按 §5 回滚列执行，检查仍绿」。
- **前置**：S1 已达成；`git status --porcelain` 干净（回滚用工作区反向提交）。
- **步骤**：1) 在分支上 `git revert`（或按 plan 的回滚清单反向提交）移除 lib 骨架与消费方依赖；2) `npm run check`；3) `rg -c "retro-skills-utils" $R/package.json $S/package.json`。
- **预期**：步骤 2 末行 `check 全部通过`；步骤 3 命中 0。
- **判据**：步骤 2 exit 0 且末行匹配；步骤 3 `rg -c` exit 1。

#### TC-075（e2e｜正例）AC-20 回滚 S2：恢复旧 import 后检查仍绿
- **覆盖**：AC-20；spec:364 回滚列「恢复旧 import」。
- **前置**：S2 已达成（薄壳就位）。
- **步骤**：1) 反向提交把 5 个旧文件从薄壳恢复为原实现；2) `npm run check`；3) 重跑 TC-017（Markdown 逐字节）与 TC-015（单实现）—— 注意回滚后 TC-015 应**红**（预期内的判据变化）。
- **预期**：步骤 2 绿；步骤 3 中 TC-017 仍绿、TC-015 转红且被登记为「回滚期已知回退」。
- **判据**：步骤 2 末行 `check 全部通过`；`tmp/tc-rollback-known-red.txt` 含 `TC-015` 一行且仅有该行。

#### TC-076（e2e｜正例）AC-20 回滚 S3：回退 registry 后旧命令仍可用
- **覆盖**：AC-20；spec:365 回滚列「回退 registry」；spec:382「任一状态：skill-facing 命令仍有可用入口」。
- **前置**：S3 已达成。
- **步骤**：1) 反向提交移除 registry 与 `list`/`help --json`；2) 重跑 TC-024（文本 help）；3) `npm run check`。
- **预期**：步骤 2 exit 0（文本 help 仍在）；步骤 3 绿；`scs list --json` 此时应失败（预期内）。
- **判据**：步骤 2 exit 0 且 stdout 含退出码三行；步骤 3 末行匹配；`tmp/tc-rollback-known-red.txt` 追加 `TC-021`。

#### TC-077（e2e｜正例）AC-20 回滚 S4：恢复 `tools/` 后检查仍绿
- **覆盖**：AC-20；spec:366 回滚列「恢复 `tools/`」。
- **前置**：S4 已达成。
- **步骤**：1) 反向提交恢复 `tools/` 原目录与原 import；2) `npm run check`；3) 重跑 TC-050 与 TC-044（此时 TC-044 应红，属预期）。
- **预期**：步骤 2 绿；`tmp/tc-rollback-known-red.txt` 追加 `TC-044`。
- **判据**：步骤 2 末行 `check 全部通过`；登记文件含 `TC-044`。

#### TC-078（e2e｜正例）AC-20 回滚 S5：恢复旧默认值后检查仍绿
- **覆盖**：AC-20；spec:367 回滚列「恢复旧默认值」。
- **前置**：S5 已达成。
- **步骤**：1) 反向提交把 `recordsDir` / 角色表 / 阈值写回代码，删 `.dev-workflow.json`；2) `npm run check`；3) 重跑 TC-058（空项目用例，此时应红，属预期）。
- **预期**：步骤 2 绿；登记文件追加 `TC-058`。
- **判据**：步骤 2 末行匹配；登记文件含 `TC-058`。

#### TC-079（e2e｜正例）AC-20 回滚 S6：改回旧生成目标后检查仍绿
- **覆盖**：AC-20；spec:368 回滚列「改回旧目标」。
- **前置**：S6 已达成。
- **步骤**：1) 反向提交把生成目标改回 `agents/` `rules/`，aas `srcDir` 改回；2) `npm run agents:generate`；`npm run rules:generate`；3) `npm run check`；4) `aas sync`；5) 重跑 TC-052（fresh clone，此时应红，属预期）。
- **预期**：步骤 2/3/4 绿；登记文件追加 `TC-052`。
- **判据**：步骤 3 末行 `check 全部通过`；步骤 4 exit 0；登记文件含 `TC-052`。

#### TC-080（集成｜正例）不变量 1：任一状态 lib 都不 import retro-skills / scs
- **覆盖**：spec:380「任一状态：共享库不 import retro-skills / scs」；spec:466「AC-17」。
- **前置**：每个状态判定时复跑。
- **步骤**：1) 在每个 S1..S8 的出口跑 TC-012；2) 把结果追加 `tmp/tc-invariant1.log`，每行 `<state> <count>`。
- **预期**：所有行计数为 0。
- **判据**：`rg -c "[1-9]" tmp/tc-invariant1.log` 命中 0；行数 == 8。

#### TC-081（集成｜正例）不变量 2：任一状态 `npm run check` 绿
- **覆盖**：spec:381「任一状态：`npm run check` 绿」；spec:358「迁移状态机（每个状态都必须 `npm run check` 绿）」。
- **前置**：每个状态判定时复跑。
- **步骤**：1) 在每个 S0..S8 出口跑 `npm run check`；2) 记末行到 `tmp/tc-invariant2.log`。
- **预期**：9 行全为 `check 全部通过`。
- **判据**：`rg -c "^check 全部通过$" tmp/tc-invariant2.log` == 9；`rg -c -v "^check 全部通过$" tmp/tc-invariant2.log` == 0。

#### TC-082（集成｜正例）不变量 3：任一状态 skill-facing 命令仍有可用入口
- **覆盖**：spec:382「任一状态：skill-facing 命令仍有可用入口」；spec:543「AS-15 `data/cli-inventory.json` 是 skill-facing 命令清单载体」。
- **前置**：每个状态判定时复跑。
- **步骤**：1) 在每个状态跑 TC-030（清单内命令 `--help`）；2) 对依赖 scs 的 skill 跑 TC-024（文本 help）；3) 结果追加 `tmp/tc-invariant3.log`。
- **预期**：所有状态 100% 通过。
- **判据**：`rg -c "fail" tmp/tc-invariant3.log` == 0；行数 == 8。

#### TC-083（集成｜正例）不变量 4：兼容层只做 re-export（每状态）
- **覆盖**：spec:383「任一状态：兼容层只做 re-export，不含第二份实现」；spec:426「F3」。
- **前置**：S2..S6（存在兼容层）时复跑。
- **步骤**：1) 在每个状态对全部薄壳文件跑 TC-016 判据；2) 结果追加 `tmp/tc-invariant4.log`。
- **预期**：所有行通过；S7 后薄壳数为 0（此时判据 `na`，需显式写理由）。
- **判据**：`rg -c "fail" tmp/tc-invariant4.log` == 0；S7 行含 `na 兼容层已删除`。

#### TC-092（集成｜正例）S2 允许清单：4 个兼容层（薄 re-export）文件可观察且判定可复算
- **覆盖**：spec:376「S2 允许的兼容层文件：`tools/execution-matrix/markdown-rows.mjs`、`scripts/common/lib/json.mjs`、`scripts/common/lib/cli.mjs`、`tools/docgen/render/index.mjs`；检查式 `rg -c 'export \* from' ` 命中且文件内无函数体」；spec:366「S2 … 旧文件变兼容层（薄 re-export）」。
- **前置**：S2 达成（TC-066 通过）。
- **步骤**：1) 对 4 个文件逐个 `rg -c 'export \* from' <file>`（按 §0.6 用单引号）；2) 逐个 `rg -c '^(export )?(function|const) .*(=>|\{)' <file>`（函数体）；3) 逐个 `(Get-Content <file>).Count`（行数）；4) `rg -l 'export \* from' tools scripts` 取全部兼容层文件集合，断言恰为 spec:376 列的 4 个。
- **预期**：4 个文件 re-export 命中 ≥ 1、函数体命中 0、行数 ≤ 10；集合 == 4 元基准集（多一个即红，少一个即 S2 未达成）。
- **判据**：循环脚本末行 `s2-allowlist ok 4/4`；步骤 4 的集合与基准集对称差为空（用 `Compare-Object` 判，结果 `$null`）。

#### TC-093（集成｜正例）S6 允许清单：旧 `agents/` `rules/` 只允许删除行或空
- **覆盖**：spec:377「S6 允许的旧产物：`agents/` / `rules/` 与 `output/` 同名文件；检查式 `git status --porcelain agents rules` 只允许删除行或空」；spec:339「旧 `agents/` / `rules/` 是否保留一个周期由 Q-1 决定；保留时必须有指向新产物的说明与删除时点」。
- **前置**：S6 达成（TC-071 通过）；`git status --porcelain agents rules` 可读。
- **步骤**：1) `git status --porcelain agents rules > tmp/tc-s6-allow.txt`；2) 判定每行是否以 ` D` / `D ` 开头（删除）；3) 保留分支：仍有同名文件时，断言 `Get-FileHash` 逐对与 `output/` 相等、`rg -c 'output/' agents rules` ≥ 1（有指向说明）、且存在删除时点记录；4) 判定写 `tmp/tc-s6-verdict.txt`。
- **预期**：删除分支 = 文件只含删除行或为空；保留分支 = 三个条件同时成立。
- **判据**：删除分支 `(Select-String -Path tmp/tc-s6-allow.txt -Pattern '^\s*(D| D)\s' -NotMatch).Count` 为 0（即全部行都是删除行）；保留分支三条命令全通过；`tmp/tc-s6-verdict.txt` 首行 ∈ {`delete`, `retain`}。

#### TC-094（集成｜正例）S7 删除触发：`--phase=shim` 绿 且 `export * from` 0 命中
- **覆盖**：spec:378「S7 兼容层删除触发：S6 验收通过后，删除上述兼容层文件；检查式 `node scripts/common/checks/check-legacy-paths.mjs --phase=shim` exit 0，且 `rg -l "export \\* from 'retro-skills-utils" tools scripts skills` 0 命中」；spec:371「S7 … 删除兼容层；skills 无项目工具」；spec:546「AS-16 兼容层在 S7 清理阶段删除」。
- **前置**：S6 验收通过（TC-054、TC-095 均 exit 0）。
- **步骤**：1) `node scripts/common/checks/check-legacy-paths.mjs --phase=shim`；2) `rg -l 'export \* from' tools scripts skills`（按 §0.6 单引号）；3) 对 spec:376 的 4 个兼容层文件逐个 `Test-Path`（应全 `False`）；4) 把「S6 验收通过时间」与「删除提交时间」写 `tmp/tc-s7-order.txt`；5) 重跑 TC-044。
- **预期**：步骤 1 `$LASTEXITCODE=0`；步骤 2 命中 0；4 个文件全不存在；顺序证据显示删除晚于 S6 验收；TC-044 仍绿。
- **判据**：步骤 1 exit 0；步骤 2 `rg` exit 1（无匹配）；步骤 3 四条 `Test-Path` 全 `False`；`tmp/tc-s7-order.txt` 两行且删除时间 ≥ 验收时间；TC-044 判据成立。

#### TC-096（集成｜正例）统一门禁可用：`--phase=live` / `--phase=shim` 两相位都能跑且输出可判
- **覆盖**：spec:295「新增门禁 `scripts/common/checks/check-legacy-paths.mjs`：`--phase=live` 判 `tools/` 活引用为 0（排除 `docs/`、`data/`、历史）；`--phase=shim` 判兼容层文件为 0 或仅在允许清单内。AC-10 与 S7 共用这一条」；spec:461「AC-10 … `--phase=live` exit 0」。
- **前置**：S4 完成（门禁已落地）；`git status --porcelain` 干净。
- **步骤**：1) `node scripts/common/checks/check-legacy-paths.mjs --phase=live`；2) 同脚本 `--phase=shim`；3) 抄一次输出，断言两者都打印 `scanned=N`、`excluded=[...]`、`allowlist=[...]`；4) `node scripts/common/checks/check-legacy-paths.mjs --phase=bogus`（非法相位）。
- **预期**：步骤 1/2 都 exit 0 或按当前状态给出确定的 0/1（不允许「无输出 + exit 0」）；两者都带 `scanned ≥ 1`（防失能守卫）与 `excluded` / `allowlist` 清单；步骤 4 exit 2。
- **判据**：步骤 1/2 的 stdout 均匹配 `/scanned=[1-9]\d*/` 且含 `excluded=` 与 `allowlist=`；步骤 4 exit 2 且 stderr 含 `--phase`。

#### TC-097（集成｜负例）S7 二态正确：放回一个兼容层文件，`--phase=shim` 或 `export * from` 检索必须变红
- **覆盖**：spec:378；spec:295「`--phase=shim` 判兼容层文件为 0 或仅在允许清单内」；本文件 §0 第 3 条。
- **前置**：TC-094 通过（S7 已删兼容层）；`git status --porcelain` 干净。
- **步骤**：1) `Set-Content tools/zz-tc097-shim.mjs -Value "export * from 'retro-skills-utils'" -Encoding utf8NoBOM`；2) `node scripts/common/checks/check-legacy-paths.mjs --phase=shim`；3) `rg -l 'export \* from' tools scripts skills`；4) `Remove-Item tools/zz-tc097-shim.mjs`；5) 重跑步骤 2 确认恢复绿。
- **预期**：S7 的允许清单此时应为空集，故步骤 2 `$LASTEXITCODE=1`；步骤 3 命中该探针（两道判据至少一道红，最好两道都红）；步骤 5 exit 0。
- **判据**：步骤 2 exit 1 **或** 步骤 3 命中含 `zz-tc097-shim.mjs`（至少一道红）；步骤 5 exit 0；步骤 4 后 `git status --porcelain` 为空。

### 5.10 测试框架迁移（TC-084–TC-085）

#### TC-084（集成｜正例）F9 契约落在 `data/golden/cli-contract/*.json`，由 `npm run test:contract` 比对
- **覆盖**：F9；spec:432「`data/golden/cli-contract/*.json` + `npm run test:contract`」；spec:519「先写黑盒 CLI 契约测试」；spec:39「G7 除路径/命令串外，判据、退出码、输出字面串不变」。
- **前置**：TC-002 已产出 `tmp/tc-baseline/node-test.tap`；`npm run test:contract` 已存在。
- **步骤**：1) `(Get-ChildItem data/golden/cli-contract -Recurse -Filter *.json -File).Count`；2) `node -e` 逐文件校验字段 `{command, argv, exitCode, firstLine, lastLine}`；3) `npm run test:contract`；4) 与基线 TAP 的 CLI 级断言条数比对。
- **预期**：契约文件数 ≥ 1 且字段齐；`npm run test:contract` exit 0；末行 `contract ok <N>/<N>`，`N` == 契约文件数 == 基线 CLI 级断言条数。
- **判据**：`npm run test:contract` exit 0；`node -e` 打印 `{"files":<N>,"bad":[]}` 且 `bad` 为空；末行匹配 `/^contract ok (\d+)\/\1$/`。

#### TC-085（集成｜负例）F9 漂移必须被检出（判别力）
- **覆盖**：F9；spec:432「先冻结契约，再改实现」；spec:39「输出字面串不变」。
- **前置**：TC-084 通过。
- **步骤**：1) 备份 `data/golden/cli-contract/`；2) 手工把某个条目的 `lastLine` 改一个字（如 `check 全部通过` → `check 全部通过！`）；3) `npm run test:contract`；4) 恢复备份并重跑。
- **预期**：步骤 3 exit 1，输出点名该契约条目（文件名或 `command`）与「不一致」；步骤 4 恢复 `contract ok <N>/<N>` 且 exit 0。
- **判据**：步骤 3 exit 1 且输出同时含该条目文件名与 `mismatch|不一致`；步骤 4 exit 0 且末行匹配 `/^contract ok (\d+)\/\1$/`。

### 5.11 时间能力（TC-100–TC-101）

> spec §4.8（spec:356-360）：`scs time` 是唯一时钟入口；`timing.mjs` 只把纯函数进共享库。

#### TC-100（集成｜正例）`scs time` 保留 `HH:MM:SS`，且 `--datetime` / `--iso` / `--json` 契约成立
- **覆盖**：spec:360「`scs time` 保留 `HH:MM:SS`；新增 `--datetime`（`YYYY-MM-DD HH:MM:SS`）、`--iso`、`--json`（`{ iso, datetime, epoch }`）」；spec:362「其他项目不得新建第二份时钟；技能取时间一律走 `scs time`」。
- **前置**：scs 已实现 §4.8 的时间能力。
- **步骤**：1) `scs time`；2) `scs time --datetime`；3) `scs time --iso`；4) `scs time --json > tmp/tc-time.json`；5) `node -e` 校验 `data` 三字段与 `epoch` 和 `iso` 的一致性。
- **预期**：步骤 1 stdout 匹配 `^\d{2}:\d{2}:\d{2}$`；步骤 2 匹配 `^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$`；步骤 3 可被 `[datetimeoffset]::Parse` 解析；步骤 4 `ok===true`、`data` 恰含 `iso` / `datetime` / `epoch`，且 `epoch` 换算回来的时间与 `iso` 相差 < 2 秒。
- **判据**：四步 `$LASTEXITCODE=0`；步骤 1/2 两条正则匹配；`node -e` 打印 `{"keys":["iso","datetime","epoch"],"epochConsistent":true}`。

#### TC-101（集成｜正例）`retro-skills-utils/timing` 只收纯函数，时间戳函数留项目侧
- **覆盖**：spec:361「`timing.mjs` 的 `durationMsOf` / `unionMs` / `safe` 进 `retro-skills-utils/timing`；`stampStart` / `stampInterval` / `timingFileFor` 留 retro-skills」；spec:173「API 清单：`timing` → `durationMsOf` / `unionMs` / `safe`，来源 `scripts/rule-eval/lib/timing.mjs`」；spec:137「`"./timing"` 子路径」。
- **前置**：spec §4.1 的 `./timing` 已存在（TC-005 通过）；**plan Task 3 Step 4b（timing 纯函数迁移）已完成**；`$U/dist/timing/index.js` 已生成。
- **步骤**：1) `node -e "import('retro-skills-utils/timing').then(m=>console.log(Object.keys(m).sort().join(',')))"`；2) `rg -n 'stampStart|stampInterval|timingFileFor' $U/src`；3) 在 `$U` 跑 `npm test` 并筛出 timing 相关用例；4) 确认项目侧 `scripts/rule-eval/lib/timing.mjs` 仍保留文件型 API 且改为 import lib（`rg -n "from 'retro-skills-utils/timing'" scripts/rule-eval/lib/timing.mjs`）。
- **预期**：步骤 1 输出同时含 `durationMsOf`、`unionMs`、`safe`，且**不含** `stampStart` / `stampInterval` / `timingFileFor`；步骤 2 无命中；步骤 3 绿且 timing 用例数 ≥ 1；步骤 4 命中 ≥ 1 且项目侧仍含三个文件型函数名。
- **判据**：步骤 1 stdout 匹配 `/durationMsOf,.*safe,.*unionMs/` 且不含三个文件型名；`rg -c 'stampStart|stampInterval|timingFileFor' $U/src` 无命中；`npm test` 末行 `Tests  N passed` 且 timing 用例计数 ≥ 1；步骤 4 `rg -c` 计数 ≥ 1。

---

## 6 给开发的建议（只提建议，不改 spec 判定）

> 分五段：§6.1 第 1 轮问题处置（17 条已解决）、§6.2 仍未解决（**唯一**未解决清单，2 条）、§6.3 第 2 轮新增（7 条，已全部关闭）、§6.4 第 3 轮处置 + 累计账、§6.5 第 1 轮原表存档（只读）。
> 问题项**非空**（累计 30 = 已解决 28 + 仍未解决 2），故不进入「全过、无问题」分支。第 4 轮处置（审计 P1-13 / P1-14，均已关闭）见 §6.4 末表。

### 6.1 第 1 轮已解决（17 条，标 spec 位置）

| 上轮# | 原问题（摘要） | 解决位置 | 本轮判据变化 |
|---|---|---|---|
| 1 | AC-8 硬编码「13 个文件」 | spec:457 | TC-036 / TC-037 改为动态扫描 `skills/**/*.md`，`N` 由扫描结果决定 |
| 2 | AC-14 用了不存在的 `npm run generate` | spec:463 | TC-052 改用 `agents:generate` + `rules:generate` |
| 3 | AC-10 漏 `tools/quality` | spec:459、spec:293 | TC-044 改全前缀检索；新增 TC-091 |
| 4 | F2 依赖 `ERR_REQUIRE_ESM` | spec:425 | TC-010 三条结构性判据（`type: module` / 无 `require` 键 / 无 `.cjs`）；TC-011 改判声明面 + `keys=0` 不合格支 |
| 5 | `--json` × 用法错优先级未定 | spec:226-227 | TC-025 / TC-031 改判 `USAGE` 信封（stdout 合法 JSON、exit 2） |
| 7 | AC-6 的 skill-facing 清单无载体 | spec:232、spec:543 | 新增 TC-086；TC-029 / TC-030 改为以 `data/cli-inventory.json` 为准 |
| 8 | `scs version --json` 无 schema | spec:237、spec:240 | 新增 TC-087（`{name,version,node,minSkillVersion}`） |
| 9 | §1.1 现状描述过时（`scripts/` 已重组） | spec:24 | 无需改用例；本文件基线表 #5 已记录，spec §9 spec:498 补了锚 |
| 10 | `scripts` 如何 import `src` 未定 | spec:277-278、spec:541 | 新增 TC-089（禁止直接 import `.ts`）/ TC-090（经 `dist` 引用） |
| 11 | aas 只判 exit 0，不能证明装的是新产物 | spec:336 | TC-054 加 sha256 断言；新增 TC-095（目标指向 `output/`） |
| 12 | AS-7 兼容层无删除锚 | spec:544（AS-16）、spec:376 | 新增 TC-094；§4.3 补「允许清单检索式」列 |
| 13 | F9 契约无落点与条数 | spec:432 | TC-084 / TC-085 改判 `data/golden/cli-contract/*.json` + `npm run test:contract`，条数由文件数决定 |
| 14 | 状态表「允许的临时状态」无判据 | spec:372-376 | 新增 TC-092（S2）/ TC-093（S6）/ TC-094（S7） |
| 15 | 「空项目」与 `tasks 0` fail-closed 矛盾 | spec:461 | TC-058 的 fixture 改为含 1 份合法 `gate-record.md` |
| 16 | PowerShell / bash 混用 | spec:542（AS-14） | TC-042 保留 PowerShell + bash 双命令，其余统一 bash 并标 PS 等价写法 |
| S-b | `returns.type` 缺 `void` | spec:207 | 新增 TC-088（`void` / 不返回数据命令的边界） |
| S-c | `sideEffects` 自报无判据校验 | spec:228 | TC-035 加「`sideEffects='write'` 的命令在 `--help` 下零写盘」 |

### 6.2 仍未解决（2 条，唯一清单）

| # | 位置 | 问题 | 建议 |
|---|---|---|---|
| R-1 | spec:581（spec 已登记为待裁决项） | 清单的 `returnsType` / `sideEffects` 声明为「必须等于 `CommandSpec`」，但**项目命令的 CommandSpec 没有外部可比对源**：`scs registry` 只覆盖跨仓命令（spec:82），`data/cli-inventory.json` 自身就是唯一记录 → 对项目命令，「必须一致」退化为「清单自己说自己对」，不可验证。 | spec:581 已给 A/B/C 三选：A 加 `specSource` 回指比对；B 只对 scs 侧强校验；C 清单降级为提示。**我的主张：A**。TC-086 步骤 4 已按 B 实现（只对 scs 侧 `checked=K`），A 一旦裁决通过即升级为回指比对。 |
| R-2 | spec:582（spec 已登记为待裁决项） | 统一门禁只判「exit 0」，**没有规定输出格式**；若门禁扫到 0 个文件也 exit 0，AC-10 就永远是绿的（失能守卫，与本仓 `E_EMPTY` 教训同类）。 | spec:582 已给 A/B 两选：A 采纳加强版（`scanned=N` 且 `N≥1`，否则 exit 1，+ `excluded` / `allowlist`）；B 只判 exit 0。**我的主张：A**。TC-096 现按 A 写；若裁 B，TC-096 降级为只判 exit 0。 |

### 6.3 第 2 轮新增（7 条，已全部关闭）

| # | 位置 | 问题 | 建议 |
|---|---|---|---|
| N-1 | spec:376 vs spec:374 | S7 删除检索式只扫 `scripts` 与 `skills` 两个目录，**不扫 `tools/` 自身**；而 spec:374 允许的 4 个壳里有 2 个就在 `tools/` 下 → 壳没删也绿。 | 检索式改为扫全仓（排除 `docs/**`），或补一条「spec:374 的 4 个壳文件必须不存在」（TC-094 步骤 2 已按补丁写）。 |
| N-2 | spec:459 vs spec:376 | AC-10 用「全前缀 + 排除 docs/data」，S7 用「限定 `scripts`/`skills` 两目录」——同一违规在一条判据下红、另一条下绿。 | 两条统一为同一检索式，并把检索式提成单一来源（脚本常量），判据只调脚本。 |
| N-3 | spec:464 / spec:336 | AC-15 要求「同名文件 sha256 相同」，但 aas 的 `dstName` 是模板 `rule-{name}`（[sync.config.json:8](file:///d:/Seed/agent-assets-sync/sync.config.json#L8)）→「同名」不成立，比对必须带名字映射。 | 在 AC-15 写明映射（`output/rules/x.md` ↔ `~/.trae-cn/user_rules/rule-x.md`），或把 `dstName` 改为 `{name}`。 |
| N-4 | spec:461 | AC-12 要求「1 份**合法** `gate-record.md`」，但「合法」的最小集未定义（段表 6 行是否全要？R1 锚点几条？R2 怎么算非自签？）→ fixture 不可复现，两个人会做出两份不同夹具。 | 提供 `references/gate-record-minimal.md` 作为固定 fixture，并声明「合法 = 该文件原样」。 |
| N-5 | spec:293 | `tools/quality/**` 要求「先盘点」再分代码/配置，但**没有盘点产出物**；AC-10 又要求 `tools/` 0 命中 → 「盘点做过没有」不可判。 | 落 `data/quality/inventory.json`（原路径 → 新路径映射），并把「映射覆盖 `tools/quality` 全部文件」写成判据（TC-091 现已只能判「至少一侧落地」）。 |
| N-6 | spec:228 | 只写 `void` 命令「不要求 `--json`」，没写它们**带 `--json` 时该怎样**（拒绝 vs 空信封）。 | 二选一写死（建议 exit 2 + `USAGE`）；TC-088 暂按「二选一皆合格」写，spec 定死后收紧为单支。 |
| N-7 | spec:542（AS-14） | 「所有命令默认在 PowerShell 5 执行」与 spec:374 / spec:376 的 `rg` 转义串在 PowerShell 引号规则下不等价，照抄会得到另一条正则。 | 给 PowerShell 版检索式原文，或把检索式收进脚本常量、判据只调脚本。（第 3 轮已由 spec:544 AS-14 + 本文件 §0.6 以「单引号执行形态」收口） |

### 6.4 第 3 轮处置（9 条全部关闭）+ 累计账

| 上轮# | 本轮 spec 位置 | 处置 | 落到的 TC |
|---|---|---|---|
| N-1 | spec:378（检索式改为 `tools scripts skills` 三目录） | 已解决（spec §4.4 第 10 条 + §5 S7） | TC-094（步骤 2 覆盖 `tools`） |
| N-2 | spec:295（AC-10 与 S7 共用 `check-legacy-paths`） | 已解决（spec §4.4 第 10 条） | TC-044、TC-096 |
| N-3 | spec:338、spec:466（按 `nameTemplate` 映射） | 已解决（spec §4.6 第 5 条 / AC-15） | TC-054 |
| N-4 | spec:463（六列齐 + ① 行证据非空） | 已解决（AC-12） | TC-058（步骤 2/5） |
| N-5 | spec:294（盘点产出 `data/quality/inventory.json`） | 已解决（spec §4.4 第 9 条） | TC-091、TC-098 |
| N-6 | spec:229（`void` 接 `--json` 固定 `data:null`） | 已解决（spec §4.3 优先级第 4 条） | TC-088（收紧为单支） |
| N-7 | spec:544（AS-14：PowerShell 5 + `rg` 单引号） | 已解决（本文件 §0.6 定为执行形态；spec:378 原文仍是双引号，属书写差异非判据分歧） | TC-042、TC-010、TC-045、TC-091、TC-098 |
| #6 | spec:233（`returnsType`/`sideEffects` 必须等于 `CommandSpec`） | spec 层已解决；**验证面残留为 R-1** | TC-086 |
| S-a | spec:366/376/378（统一「兼容层（薄 re-export）」） | 已解决 | TC-016、TC-092 |

**累计账**

| 轮次 | 提出条数 | 已解决 | 仍未解决 |
|---|---|---|---|
| 第 1 轮（16 主 + 3 附） | 19 | 19 | 0 |
| 第 2 轮（新增 7；#6 / S-a 属第 1 轮结转，不重复计） | 7 | 7 | 0 |
| 第 3 轮（新增 R-1、R-2） | 2 | 0 | 2 |
| 第 4 轮（审计 P1-13、P1-14） | 2 | 2 | 0 |
| 合计 | 30 | 28 | 2 |

**第 4 轮处置（审计 2 条，全部关闭）**

| 审计# | 问题 | 处置 | 落到的位置 |
|---|---|---|---|
| P1-13 | 「52 处 / 15 文件」与复算不符 | **已解决（审计 P1-13）**：改为 `skills/**/*.md` 口径的 **50 处 / 13 文件**，并写全取数命令 `rg -c "node scripts/" skills -g "*.md"`；三处（基线表 #25、TC-038 覆盖、§6.5 存档第 7 行）统一 | 基线表 #25、TC-038、§6.5 |
| P1-14 | §0.6 禁 bash 专有语法，但判据里仍有 `rm -rf` / `test -f` / `mv` / `cmp` / `sha256sum` / `tr -d` / `mkdir -p` / `cp -r` / `PATH=` / `find \| wc -l` / `diff <(...)` 等 | **已解决（审计 P1-14）**：全部替换为 PowerShell 5 等价命令；并新增附录 C「bash → PowerShell 对照表」，正文不再混用 | §0.6、附录 C、TC-001/002/003/009/016/017/021/026/029/034/035/036/039/040/046/049/050/051/052/056/065/066/068/069/071/079/084/090 |

### 6.5 第 1 轮原表存档（只读；判定以 §6.1 / §6.2 / §6.4 为准）

| # | 位置 | 问题 | 建议 |
|---|---|---|---|
| 1 | spec:427 | AC-8 写「人工抽查 13 个文件」，但 `skills/*/SKILL.md` 实测 15 个（Glob 结果 15 行）。数字与口径都没有定义「文件」是 SKILL.md 还是含 references。 | 改成「抽查全部 `skills/*/SKILL.md`（当前 N 个，随目录数动态）」并给取数命令，避免硬编码数字过期。 |
| 2 | spec:433 | AC-14 写 `npm run generate`，但 [package.json:17](file:///d:/Seed/retro-skills/package.json#L17) / [:24](file:///d:/Seed/retro-skills/package.json#L24) 只有 `agents:generate` / `rules:generate`，没有 `generate`。 | 二选一：新增 `generate` 聚合脚本，或把 AC-14 的命令改成两条真实命令。否则该 AC 不可执行（TC-052 已按两支写）。 |
| 3 | spec:429 | AC-10 的检索式只列 6 个 `tools/` 子目录，但实测还有 `tools/quality`（`.inspector-annotations.json`）。 | 检索式改为 `tools/` 前缀整体匹配，或把 7 个子目录列全。否则旧引用可漏检（TC-044 已按整前缀写）。 |
| 4 | spec:395 / spec:498 | F2 判据写「Node 报 `ERR_REQUIRE_ESM`」，但 Node 22 起 `require()` 可加载 ESM，该错误不再必然出现；spec:473 又要求 Node `>=22`。 | 判据改为结构性判据（`exports` 无 `require` 键 + 无 `.cjs` 产物 + `engines.node` 下限），或显式声明「不支持 require」并给自定义错误码（TC-010/TC-011 已按两支写）。 |
| 5 | spec:233-235 | `--json` 与用法错同时出现时的优先级未定义（用法错该给文本 usage 还是 JSON 错误信封）。本仓姊妹 spec（scripts-ownership-regroup）已把该冲突裁定为「用法错优先文本 usage」。 | 在 §4.3 补一条优先级裁定，否则 TC-025 / TC-031 的 stdout 断言无法唯一（本文件按「stdout 必须不是合法信封」写）。 |
| 6 | spec:240 | 「`--json`（返回数据时）」没有定义哪些命令「返回数据」。 | 落一份 `data/commands.json`（skill-facing 命令清单 + 是否返回数据），让 AC-6/AC-7/F11 都可自动判定。 |
| 7 | spec:365 / spec:424 | AC-6 的「每个 skill-facing 项目命令」清单没有落成文件；spec §6.1 只说「命令清单 = skill 文档中的 `node scripts/...`」，复算 `rg -c "node scripts/" skills -g "*.md"` 为 50 处 / 13 文件（含 references），其中一部分是示例而非入口。 | 已由 spec:233 的 `data/cli-inventory.json` 关闭；本节为第 1 轮原文存档。 |
| 8 | spec:403 | F10 用 `scs version --json` 检测，但当前 scs 只有 commander 的 `.version()`（[program.ts:18](file:///d:/Seed/skill-common-script/src/program.ts#L18)），且 spec 未定义该子命令的字段。 | 在 §4.3 补 `scs version --json` 的 schema（至少 `version`、`minSkillVersion`、`builtAt`），并把「最低版本」的声明位置写清。 |
| 9 | spec:24 | §1.1 第 1 条说「`scripts/` 按技术形态分组」，但当前 `scripts/` 已按归属重组为 `scripts/common`、`scripts/rule-eval`、`scripts/dev-workflow`、`scripts/docs-placement`、`scripts/agent-modeling`（姊妹 spec 已实施）。 | 更新 §1.1 现状描述，并在 §4.4 的迁移映射里写清 `tools/review-ledger → src/review-ledger` 与既有 `scripts/rule-eval/**` 的引用关系，避免两批改动撞同一文件。 |
| 10 | spec:85 / spec:257 | `scripts/` 保持 `.mjs`、`src/` 是 TS，但没定义 `scripts` 如何 import `src`：TS 需先编译，产物路径（`dist/`？`tsx`？）未写。 | 补一条：`src` 的编译产物路径 + `scripts` 的加载方式（`node --experimental-strip-types`？`tsx`？`dist`？），否则 §3.1「开发期入口允许 import `src`」不可实现（TC-046 / TC-047 目前只判形态）。 |
| 11 | spec:311-312 | §4.6 只说 aas 源路径改 `output/`，未说 `agents/` `rules/` 旧目录是否双写；AC-15 只判 `aas sync` exit 0，不能证明装的是**新**产物。 | AC-15 加一条「安装目标文件与 `output/` 同名文件 sha256 相同」；并说明旧目录是否保留一个周期（TC-054 已按该加强版写）。 |
| 12 | spec:502 / spec:345 | AS-7 说兼容层「保留一个发布周期」，但没给可判定的删除时点（无版本号锚），导致 AC-20 的「删除兼容层」一步无法判定何时必须做。 | 改成「`scs version >= 0.3.0` 时移除」或「P7 合入后第 N 个发布」。 |
| 13 | spec:402 | F9 的「黑盒契约测试」没有指定冻结位置与条数，无法判定「契约是否真的冻结了」。 | 落到 `data/golden/cli-contract/*.json` 并写明条数与比对脚本（TC-084 暂定 18 条：6 命令 × 3 场景）。 |
| 14 | spec:336-346 | 状态表的「允许的临时状态」列多处没有可观察判据（如 S2「两套 import 并存」、S6「旧产物可保留一个周期」），无法判定该临时状态是否越线。 | 每格补一条命令或计数上限（如「旧 import 调用方 ≤ N 个」）。 |
| 15 | spec:431 | AC-12 的「空项目」没有定义最小集：是否需要 `package.json`？是否需要 `docs/` 存在？`check-gate-record` 的 `tasks 0` 是红（[check-gate-record.mjs:5](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-gate-record.mjs#L5)「`tasks 0` 与「任务目录缺 gate-record.md」都 fail-closed 判红」），空项目天然 `tasks 0` → 会红。 | 明确「空项目」必须含至少 1 份合法 `gate-record.md`，否则 AC-12 与 fail-closed 判据自相矛盾（TC-058 已按「含 1 份合法账」写）。 |
| 16 | spec:430 / spec:429 | AC-11 用 PowerShell（`Get-ChildItem`），AC-9/AC-10 用 bash（`rg`），同一份验收在两套 shell 下复跑口径不一。 | 统一判据语言（建议 bash），或每条 AC 附两套等价命令。 |

**附：本文件发现但未单列的次要问题**

| # | 位置 | 问题 | 建议 |
|---|---|---|---|
| S-a | spec:15 / spec:340 | 术语表定义「兼容层」，正文用「薄壳 / 薄 re-export」，三词混用。 | 统一为「兼容层（薄 re-export）」，判据文本只用一个词。 |
| S-b | spec:206 | `returns.type` 只有 `text|markdown|json`，但有的命令返回「无输出（纯写盘）」。 | 补 `void` 或明确「纯写盘命令不进 `--json` 要求」。 |
| S-c | spec:210 | `sideEffects: 'read' | 'write'` 由命令作者自报，无判据校验。 | 增加一条「`sideEffects: 'write'` 的命令在 `--help` 下必须零写盘」（TC-035 已按此写）。 |

---

## 7 统计与判定

| 项 | 值 |
|---|---|
| 用例总数 | 101（TC-001–TC-101；第 4 轮新增 TC-099–TC-101） |
| 正例 | 70 |
| 负例 | 25 |
| 边界 | 6 |
| 类型分布（集成 / e2e / 单元 / 人工 / 探针） | 69 / 19 / 7 / 3 / 3 |
| AC 覆盖 | AC-1..AC-21 共 21 条（含新增 AC-21），全部 ≥ 1 条用例，无空格 |
| 失败面覆盖 | F1..F12 共 12 条，全部 ≥ 1 条用例，无空格 |
| 状态覆盖 | S0..S8 共 9 条，进入 / 退出 / 允许清单检查式 / 回滚四列均有判据 |
| 发现问题 | 累计 30 = 已解决 28（第 1 轮 19 + 第 2 轮 7 + 审计 P1-13 / P1-14）+ 仍未解决 2（§6.2 的 R-1、R-2） |

**结论（正文）**：AC 覆盖 21/21、失败面 12/12、状态 9/9；问题项 **30 条**（已解决 28 / 仍未解决 2，非空，故本条不讲「全过、无问题」）。
**结论（附录）**：第 1 轮附表 3 条全部关闭（S-a 于第 3 轮解决、S-b / S-c 于第 2 轮解决）；未解决数为 0，但正文仍有 2 条，故本条亦不适用「全过」分支。

---

## 附录 A 复跑顺序（建议）

1. TC-001 → TC-002（基线冻结，必须在任何迁移前跑）。
2. TC-003..TC-020（共享库），失败则停在 S1；TC-086/TC-087/TC-088 在 P3B 后补跑。
3. TC-021..TC-029（scs），失败则停在 S2；TC-089/TC-090 随 S4 的 `dist` 落地一起跑。
4. TC-030..TC-041（项目命令 + skill 文档）。
5. TC-042..TC-051（布局迁移）；TC-091（盘点完整性）与 TC-098（quality 探针）随 S4 后跑；TC-044/TC-045 随统一门禁落地后跑。
6. TC-052..TC-057（output/aas）；TC-054 与 TC-095 同批跑（先 sha256 后 realpath）。
7. TC-058..TC-065（dev-workflow）。
8. TC-066..TC-083（状态机与回滚，按状态逐段跑）；TC-096（门禁两相位）在 S4 后跑；TC-092（S2）/ TC-093（S6）/ TC-094 + TC-097（S7）在对应状态出口跑。
9. TC-084..TC-085（契约冻结比对，最后跑）。

## 附录 B 引用的既有文件与行（供复跑者核对）

- [package.json:5](file:///d:/Seed/retro-skills/package.json#L5)「`"check": "node scripts/check-all.mjs"`」
- [check-all.mjs:670](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L670)「`console.log('check 全部通过')`」
- [check-gate-record.mjs:15](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-gate-record.mjs#L15)「`export const RECORD_DIR = 'docs/devworkflows'`」
- [check-gate-record.mjs:21](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-gate-record.mjs#L21)「`export const LIMITS = Object.freeze({ fileBytes: 40 * 1024, row: 800, criteria: 300, evidence: 250, verdict: 120 })`」
- [scope-sweep.mjs:16](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/scope-sweep.mjs#L16)「`export const DEFAULT_CONFIG = 'tools/scope-sweep/keywords.json';`」
- [check-plan.mjs:20](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-plan.mjs#L20)「`const USAGE_PREFIX = '[check-plan] 用法错：'`」
- [md-table.mjs:14](file:///d:/Seed/retro-skills/scripts/common/lib/md-table.mjs#L14)「`return table({ headers, rows, align, sep: 'spaced' })`」
- [index.mjs:99](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L99)「`return out === '' ? '' : \`${out.replace(/\n+$/, '')}\n\``」
- [markdown-rows.mjs:76](file:///d:/Seed/retro-skills/tools/execution-matrix/markdown-rows.mjs#L76)「`export function fenceMask(lines) {`」
- [json.mjs:7](file:///d:/Seed/retro-skills/scripts/common/lib/json.mjs#L7)「`export const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))`」
- [program.ts:18](file:///d:/Seed/skill-common-script/src/program.ts#L18)「`.version(version)`」
- [help.ts:3-8](file:///d:/Seed/skill-common-script/src/commands/help.ts#L3-L8)「`'退出码', '  0 = 通过（无不合格项）', …`」
- [sync.config.json:15](file:///d:/Seed/agent-assets-sync/sync.config.json#L15)「`"srcDir": "rules"`」
- [render.mjs:6](file:///d:/Seed/retro-skills/skills/agent-modeling/scripts/render.mjs#L6)「`import { renderModel } from '../../../tools/docgen/models/agents/render/index.mjs'`」
- [SKILL.md:64](file:///d:/Seed/retro-skills/skills/dev-workflow/SKILL.md#L64)「`前者 `tasks N rows R bad 0` 且末行 `gate-record ok`；后者 exit 0（`sweep ok`）`」
- [.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)「`tmp/`」

## 附录 C bash → PowerShell 5 对照表（审计 P1-14 的落实口径）

> 用途：本文件正文判据已按本表机械改写；若仍需看懂旧写法或与 bash CI 对照，查此表。`rg` 在两个 shell 下都用（跨平台二进制），模式一律单引号。

| # | bash 形态（已弃用） | PowerShell 5 等价（判据执行形态） | 语义要点 |
|---|---|---|---|
| 1 | `rm -rf <dir>` | `Remove-Item -Recurse -Force <dir>` | 加 `-ErrorAction SilentlyContinue` 表示「不存在也不报错」 |
| 2 | `mv <a> <b>` | `Move-Item <a> <b>` | 覆盖已有文件时加 `-Force` |
| 3 | `mkdir -p <dir>` | `New-Item -ItemType Directory -Force <dir>` | `-Force` 即「存在则跳过」 |
| 4 | `cp -r <src> <dst>` | `Copy-Item -Recurse <src> <dst>` | 目录语义用 `-Recurse` |
| 5 | `test -f <p>` / `test -d <p>` / `test -s <p>` | `Test-Path <p>` | 返回 `True`/`False`，不再用退出码；判据里写「为 `True` / 为 `False`」 |
| 6 | `cmp <a> <b>` | `Compare-Object (Get-Content <a>) (Get-Content <b>)` | 输出为空 = 相同 |
| 7 | `diff <a> <b>` | 同上 | 同上 |
| 8 | `diff <(sha256sum x/*) <(sha256sum y/*)` | `Compare-Object (Get-ChildItem x -Filter * \| Get-FileHash -Algorithm SHA256 \| Select-Object -ExpandProperty Hash) (…y…)` | 比较 hash 集合而非文件名 |
| 9 | `sha256sum <p>` | `(Get-FileHash <p> -Algorithm SHA256).Hash` | 返回大写 hex；跨机器比对前统一 `ToLower()` |
| 10 | `find <dir> -name '*.md' \| wc -l` | `(Get-ChildItem <dir> -Recurse -Filter *.md -File).Count` | 大目录可先 `-Path` 收窄 |
| 11 | `ls <dir>`（只为判存在） | `Test-Path <dir>` | 只为「有没有」时不要 `Get-ChildItem` |
| 12 | `rg --files <dir> -g '*.mjs' \| wc -l` | `(rg --files <dir> -g '*.mjs').Count` | `rg` 输出是数组，PowerShell 直接 `.Count` |
| 13 | `git ls-files out \| wc -l` | `(git ls-files out).Count` | 同上 |
| 14 | `wc -l <file>` | `(Get-Content <file>).Count` | 空文件返回 0 |
| 15 | `tr -d '\n' < f \| wc -c` | `(Get-Content -Raw f).Trim().Length` | 判「恰一行一行长度」 |
| 16 | `tail -n 1 <f>` | `Get-Content -Tail 1 <f>` | 末行判据 |
| 17 | `ls <f1> <f2>`（多文件存在性） | `@('<f1>','<f2>') \| ForEach-Object { Test-Path $_ }` | 逐项给 `True`/`False` |
| 18 | `comm -23 a b` | `Compare-Object (Get-Content a) (Get-Content b) \| Where-Object SideIndicator -eq '<='` | 只取「仅在 a」的差集 |
| 19 | `PATH=/usr/bin:/bin <cmd>` | 先 `$old=$env:PATH`；`$env:PATH=(...) -join ';'`；跑完 `$env:PATH=$old` | 恢复必须写在同一步骤内 |
| 20 | `cmd1 && cmd2` | 分成两步，各记 `$LASTEXITCODE` | 不改用 `;`（`;` 不短路） |
| 21 | `cmd < /dev/null` | `cmd < $null`（或 `Get-Content $null \| cmd`） | 非交互判据 |
| 22 | `timeout 5 cmd` | `[Diagnostics.Stopwatch]` 计时 + `Start-Process -Wait -PassThru`，断言 < 5s | PowerShell 5 无 `timeout` |
| 23 | `printf 'x' > f` | `Set-Content -Path f -Value 'x' -Encoding utf8NoBOM` | 探针文件必须无 BOM |
| 24 | `exit 0` / `$?` | `$LASTEXITCODE`（外部命令）/ `$?`（cmdlet） | 判据统一用 `$LASTEXITCODE=0` |
| 25 | `printf 'y' > f; rm -f f` | `Set-Content …`；`Remove-Item f` | 探针同轮删除并断言 `git status --porcelain` 为空 |
