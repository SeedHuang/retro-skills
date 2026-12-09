# retro-skills TypeScript 化（PRD）

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `src/review-ledger/**` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> **状态**：草案（待评审）
> **创建**：2026-11-28 16:40:43
> **来源**：本轮对话（用户与主 agent，2026-11-28）。用户问「之前说要把项目改造成 TypeScript，发现并没有」；核查结论是：旧 PRD 的 P4-1 写了「`src/` 只收 TS」，但落地只做了目录搬迁 + 空 tsc 骨架。用户据此要求另写本 PRD 承接该项。
> **适用范围**：`d:\Seed\retro-skills` 的 `src/`（177 个 `.mjs` / 1 个 `.ts`）、`scripts/`（115 个 `.mjs`，不转）、`tsconfig.json` / `tsconfig.build.json`、`scripts/check-all.mjs` 的 ① 段。
> **回答目标**：把「`src/` 全量转 TS」这件事的需求、判定规则、分期与验收固定下来，作为后续 spec / plan 的唯一需求入口。
> **不适用**：`scripts/` 转 TS（旧 PRD P4-1 明确保持 `.mjs`）；`skills/` / `data/` / `output/` 的内容变化；`retro-skills-utils` / `scs` 的 TS 化（两者已是 TS）；行为语义、退出码与产物字节的任何变更。
> **与在途 PRD 的关系**：本 PRD **取代** `docs/prd/20261127192522-retro-skills-layering/index.md` 的 **P4-1**（`src/` 只收 TS）；该 PRD 的 P0–P3、P5–P8 视为已结案，原文保留为历史，不删改。

---

## 0 已裁结论

### 0.1 用户已裁（本轮对话）

| 编号 | 决定 | 备注 |
|---|---|---|
| U-1 | 新 PRD 只覆盖「转 TS」，不重写旧 PRD 的其余部分 | 旧 PRD 其它 P 项已结案 |
| U-2 | 采用**分期全量转**：最终态 `src/` 全为 `.ts`，分期推进 | 不是「一次全转」，也不是「只开 checkJs」 |
| U-3 | `scripts/` 保持 `.mjs` 不转 | 沿用旧 PRD P4-1 |
| U-4 | 类型检查必须进门禁，不能只是手动跑的命令 | 本轮暴露「`typecheck` 绿但只查 1 个文件」 |

### 0.2 本 PRD 确立的口径

| 编号 | 口径 |
|---|---|
| D-1 | 终态：`src/**` 下 `.mjs` 数量 = 0；`.ts` 覆盖现有 177 个模块。`scripts/`、`skills/`、`data/`、`output/` 不动 |
| D-2 | 迁移不改行为：退出码、stdout/stderr 字面串、生成物字节与迁移前一致；由现有 1584 条测试 + 生成物哈希守住 |
| D-3 | 每期独立可回滚：一批转完跑全绿 → 单独提交；回滚 = `git revert` 该批 |
| D-4 | 类型质量线：`strict: true` 已开；新增 `any` 兜底数 = 0（确需处逐条登记理由） |
| D-5 | 类型定义就地放：每个一级目录一个 `types.ts`；跨域共用类型从 `src/index.ts` 导出，不建全局 types 目录 |
| D-6 | 分期期间 `src/` 的 `.mjs` 只减不增：由门禁断言（本期数量 ≤ 上期） |
| D-7 | `src/index.ts` 是公开导出面：每转完一个域，把该域对外符号补进 `index.ts`，供 `scripts/` 与测试按名 import |

---

## 1 背景与问题

### 1.1 事实基线（2026-11-28 核查）

| 事实 | 取数命令 | 结果 |
|---|---|---|
| `src/` 几乎全是 `.mjs` | `Get-ChildItem src -Recurse -Filter *.ts / *.mjs` | `.ts` = 1（`src/index.ts`）、`.mjs` = 177 |
| 各域规模 | 同上按一级目录分组 | docgen 113 / observation-check 28 / review-ledger 15 / execution-matrix 14 / eval-repro 6 / 根级 `layout.mjs` 1 |
| 类型检查只覆盖 1 个文件 | `tsconfig.json` 的 `include` | `["src/**/*.ts"]`，无 `allowJs` / `checkJs` |
| `typecheck` 绿但无意义 | `npm run typecheck` | exit 0，实际只检查 `src/index.ts` |
| 构建产物只有 barrel | `Get-ChildItem dist -Recurse -File` | `index.js` / `index.d.ts`（+map），无 `dist/docgen/**` |
| 生成命令不走 `dist` | `package.json` scripts | `agents:generate` = `node src/docgen/builders/cli.mjs generate --kind agent` |
| `check` 不跑类型检查 | `rg -n 'build\|typecheck\|tsc' scripts/check-all.mjs` | 8 处全为 `src/docgen/...` 路径字符串，无 `tsc` 调用 |
| `scripts/` 对 `src/` 的依赖面 | `rg -c "from '[^']*\.\./src/" scripts -g '*.mjs'` | 20 个文件 import `src/` |

### 1.2 问题

1. **承诺与落地不一致**：旧 PRD P4-1 要求「`src/` 只收 TS」，实际只搬了目录、没转语言，文档与代码互相矛盾。
2. **类型检查形同虚设**：`include` 只含 `src/**/*.ts`，而只有 1 个 `.ts`，等于 176 个文件从未被检查过；`typecheck` 的绿是「没东西可查」的绿。
3. **`dist` 链路半途而废**：spec AS-13 要求「`src/` 编译到 `dist/`，`scripts/` 通过 `dist` 引用」，实际 `dist` 只有 barrel，运行时仍直跑 `src/**/*.mjs`。
4. **门禁缺口**：类型检查不在 `npm run check` 里，所以上面三条可以长期无人发现。

---

## 2 目标与非目标

### 2.1 目标

| 编号 | 目标 | 判据 |
|---|---|---|
| G-1 | `src/` 全量 `.ts` | `src/**/*.mjs` 计数 = 0 |
| G-2 | 类型检查真实覆盖 | `tsc --noEmit` 的 `include` 覆盖 `src/` 全部文件，且无 `allowJs` 兜底 |
| G-3 | 类型检查进 `npm run check` | ① 段 fail-closed，缺 tsc 失败即整体红 |
| G-4 | 行为零漂移 | 1584 条测试不变、`output/**` 生成物哈希与迁移前逐字节相同 |
| G-5 | 分期可回滚 | 每期一次提交，`git revert` 后 check 绿 |

### 2.2 非目标

- 不把 `scripts/` 转 `.ts`（仍 115 个 `.mjs`）。
- 不改任何 CLI 的参数、退出码、输出文案。
- 不改 `skills/`、`data/`、`output/` 的内容或布局。
- 不引入新的构建工具链（不引入 `tsup` / `esbuild` / `swc`）。
- 不追求「类型完备」：只要求 `strict` 下无错、无新增 `any` 兜底。

---

## 3 目标架构与运行方式

### 3.1 终态目录

```text
retro-skills/
  src/                 # 全部 .ts（含 layout.ts、index.ts、各域 types.ts）
  scripts/             # 仍为 .mjs；import src 的部分改指 .ts（见 §3.2）
  data/  output/  skills/   # 不动
  tsconfig.json        # include: ["src/**/*.ts"]；strict；noEmit
  tsconfig.build.json  # 可选产物（发布/调试用）
```

### 3.2 运行方式（本 PRD 的默认决定）

采用 **Node 原生 type stripping 直跑 `.ts`**：`node src/docgen/builders/cli.ts`、`scripts/*.mjs` 里 `import '../../src/layout.ts'`。

- 前置：`engines.node` 由 `>=22` 抬到 `>=22.18`（type stripping 默认开启的版本线）。
- 约束：不得使用 `enum` / `namespace` / 参数属性等「需转译」语法；类型导入用 `import type`。
- `npm run build` 保留为**可选产物**（打 tarball / 排查用），不再作为运行入口。
- **回退方案**：若用户不接受抬 `engines`，改为「`src/` → `dist/`，`scripts/` 与 `package.json` 全部改指 `dist/**/*.js`」——成本是 20 个 `scripts/` 文件 + 相关测试的 import 改写，且 `check` 前必须 build。本 PRD 默认不走这条，待 §8 R-1 确认。

---

## 4 判定规则

| 编号 | 规则 | 可判形式 |
|---|---|---|
| R-1 | 「一个文件转完」= `.mjs` 改为 `.ts` 且 `tsc --noEmit` 绿、其测试绿 | 该文件不再出现在 `Get-ChildItem src -Filter *.mjs` |
| R-2 | 「一批转完」= 该批 `.mjs` 计数归零 + `npm run check` 末行 `check 全部通过` | 批次清单与计数写进 spec |
| R-3 | 不得用 `// @ts-nocheck` / `as any` 制造绿色 | `rg -c '@ts-nocheck' src` = 0；新增 `any` 逐条登记 |
| R-4 | 类型不许改变运行时行为：只允许加类型，不允许顺手改逻辑 | 该批 diff 中除类型标注/导入外无非类型改动（人工核） |
| R-5 | 门禁必须比人先发现问题：任何一批若只跑了 `typecheck` 没跑 `check`，视为未完成 | 批次记录含两者输出 |

---

## 5 工作分解

### T0 护栏（先行，必须先做）

| 项 | 内容 |
|---|---|
| Files | `package.json`（`engines.node`、可能新增 `tsc:check` 脚本）、`scripts/check-all.mjs`（① 段接 `tsc --noEmit` + `src/**/*.mjs` 计数守卫）、`tsconfig.json` |
| 验收 | `npm run check` 在 **删掉一个 `.ts` 的类型错误** 时变红（负例实证）；`src` 的 `.mjs` 计数被打印并可断言「只减不增」 |
| 回滚 | 撤掉 ① 段新增两行 |

### T1 docgen（113 个文件，最大一批，按子域再切 3 批）

| 子批 | 范围 | 验收 |
|---|---|---|
| T1a | `src/docgen/models/**`（模型与渲染，纯函数为主） | 该子批 `.mjs` = 0；`check` 绿；生成物哈希不变 |
| T1b | `src/docgen/builders/**`（含 `cli.ts` 入口） | 同上 + `node src/docgen/builders/cli.ts generate --kind agent --check` exit 0 |
| T1c | `src/docgen/infra/**` | 同上 |

### T2 其余四域

| 子批 | 范围 | 验收 |
|---|---|---|
| T2a | `src/execution-matrix/**`（14）+ `src/review-ledger/**`（15） | 两目录 `.mjs` = 0；对应测试全绿 |
| T2b | `src/observation-check/**`（28） | 同上；`[observable]` 段输出与迁移前一致 |
| T2c | `src/eval-repro/**`（6） | 同上 |

### T3 根级与导出面

| 项 | 内容 |
|---|---|
| Files | `src/layout.mjs` → `layout.ts`；`src/index.ts` 补齐各域导出 |
| 验收 | `src/**/*.mjs` = 0；`scripts/` 20 个引用点全部改为 `.ts` 且 `check` 绿 |

### T4 收口

| 项 | 内容 |
|---|---|
| 内容 | 终态断言（`.mjs` = 0）写成常驻门禁；`tsconfig.build.json` 与 `dist` 的定位定稿（保留为可选产物 / 删除）；同步旧 PRD P4-1 的指针 |
| 验收 | `npm run check` 绿；`Get-ChildItem src -Recurse -Filter *.mjs` = 0；`npm run typecheck` 覆盖全部文件 |

---

## 6 事实基线（写 spec 时复核用）

| 指标 | 现值 | 取数命令 |
|---|---|---|
| `src/**/*.mjs` | 177 | `(Get-ChildItem src -Recurse -Filter *.mjs -File).Count` |
| `src/**/*.ts` | 1 | `(Get-ChildItem src -Recurse -Filter *.ts -File).Count` |
| `scripts/**/*.mjs` | 115 | `(Get-ChildItem scripts -Recurse -Filter *.mjs -File).Count` |
| 依赖 `src/` 的 scripts 文件 | 20 | `rg -c "from '[^']*\.\./src/" scripts -g '*.mjs'` |
| 测试总数 | 1584 | `npm run check` 的 `# tests` 行 |
| 生成物 | `output/agents` 18 个 `.md`、`output/rules` 1 个 `.md` | `Get-ChildItem output -Recurse -Filter *.md` |

---

## 7 风险

| 编号 | 风险 | 触发信号 | 处置 |
|---|---|---|---|
| F-1 | `import type` 漏写导致运行时多出导入 | 某个 `.ts` 在 type stripping 下报「找不到导出」 | 用 `verbatimModuleSyntax` 强制类型导入显式化 |
| F-2 | 逐文件遗落类型错误 | 某批 `typecheck` 红 | 该批内先修类型再转下一批；不许 `@ts-nocheck` |
| F-3 | 迁移顺手改了逻辑 | 生成物哈希变化 | `AC-4` 哈希比对，变化即回滚该批 |
| F-4 | `engines` 抬高挡住使用者 | 旧 Node 上 `node src/...ts` 报错 | §8 R-1 决策：改走 `dist` 方案 |
| F-5 | 177 个文件一次性推进失控 | 单批 diff 过大无法审 | 按 §5 分批，每批 ≤30 文件（docgen 再切三批） |

---

## 8 待决

| 编号 | 待决 | 选项 | 建议 |
|---|---|---|---|
| R-1 | 运行方式 | A 直跑 `.ts`（默认，需 `engines >= 22.18`）／B 编译到 `dist/` 再跑 | A：少一次构建、少一层路径映射；若你不接受抬 `engines` 则选 B |
| R-2 | `dist` 的最终定位 | 保留为可选产物／彻底删除（`build` 只为发布） | 保留，但不再被任何运行入口引用 |
| R-3 | 是否顺带给 `scripts/` 加 JSDoc 类型（受 `checkJs` 检查） | 加／不加 | 不加，避免与「scripts 不转」的口径打架 |

---

## 9 验收

| 编号 | 判据 | 命令 |
|---|---|---|
| AC-1 | `src` 下无 `.mjs` | `(Get-ChildItem src -Recurse -Filter *.mjs -File).Count` = 0 |
| AC-2 | 类型检查覆盖全部 `src` 且无错 | `npm run typecheck` exit 0；`tsconfig` 无 `allowJs` |
| AC-3 | 全仓绿且用例数不降 | `npm run check` → `# tests` ≥ 1584、`# fail 0`、末行 `check 全部通过` |
| AC-4 | 生成物字节不变 | `output/agents/*.md` 与 `output/rules/*.md` 的 sha256 与迁移前基线一致 |
| AC-5 | 直跑 `.ts` 可用（若 R-1 选 A） | `node src/docgen/builders/cli.ts generate --kind agent --check` exit 0 |
| AC-6 | 无作弊绿 | `rg -c '@ts-nocheck' src` = 0；新增 `any` 有登记 |
| AC-7 | `scripts/` 未被顺手转 | `(Get-ChildItem scripts -Recurse -Filter *.mjs -File).Count` = 115 |
| AC-8 | 每期可回滚 | 每期一次提交；`git revert` 后 AC-3 仍成立 |

---

## 10 与现有文档的关系

| 文档 | 关系 |
|---|---|
| `docs/prd/20261127192522-retro-skills-layering/index.md` | 本 PRD **取代其 P4-1**；其余 P 项视为已结案，原文不删改 |
| `docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md` | AS-13 与 §6.1 的 dist 口径需按本 PRD §3.2 的决策（R-1）增补说明 |
| `docs/superpowers/plans/2026-11-27-retro-skills-layering.md` | Task 10 已完成的部分（目录拆分）有效；「转 TS」的剩余工作按本 PRD §5 另起计划 |
| `docs/reports/acceptance/20261128125452-retro-skills-layering/task14-acceptance.md` | 与 TS 无关，不受影响 |
