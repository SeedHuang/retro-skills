# PRD 评审 · senior-sdet（第 1 轮）

- 对象：`docs/prd/20261113195604-rule-agent-shared-infra.md` v0.1
- 角色：senior-sdet（可测性评审）
- 结论：**需先修**（4 P0 / 4 P1）

## P0（阻断）

| # | 问题 | 建议判据 | 证据 |
|---|---|---|---|
| S1 | A1 可能自证：重新生成 `_baseline` 即可通过 | 冻结迁移前 18 卡 + 18 基线 sha256，逐字节比较 | `builders/agents/cli.mjs:159-174` |
| S2 | A6「不改 infra」是过程要求，不能直接机判 | 挂空 skill kind 后 `infra/**` `git diff` 为空；`infra` 内 `seat\|rule` 0 命中 | `models/agents/source.mjs:15-51` |
| S3 | A7 缺退出码真值表 | 定 0/1/2 优先级；单/双 kind 漂移 → 1，未知 kind → 2 | — |
| S4 | §4.2 契约有歧义：`layout` 函数还是数组、`register` 读还是写、`shared:null`、nested/flat 入口 | `layout(typeName)→[]`；`register:{file,mode}`；`entry` 探测顺序 | `builders/rules/interpreters.mjs:10-24` |

## P1（应修）

| # | 问题 | 建议判据 | 证据 |
|---|---|---|---|
| S5 | A2「每条 label 存在」对无 label 义务恒假 | 顶层义务行数 = `assert.length`；删一条 assert 必红 | `builders/rules/schema.mjs:173` |
| S6 | A3 子串匹配会误通过 | 触发/落点整行精确相等 | — |
| S7 | A4 未冻结迁移前结果，仍是自证 | 冻结 34 条 `{rule,index,expect,got}` | — |
| S8 | A5「红点不新增」按计数会漏 | 按 `(rule,criterion)` 集合包含判定 | — |

## 负例预算

约 15 正 / 15 负：未注册 kind、infra 变异、契约四字段、吞 assert、退出码矩阵、旧入口双轨、baseline 缺失/穿越、幂等。

## 第 2 轮复核（v0.2）

- 未闭合项：无。S1–S8 分别落在 `docs/prd/20261113195604-rule-agent-shared-infra.md:140`、`:145`、`:127-132`、`:83-89`、`:141-144`。
- 残留建议（交 spec，不阻断）：A6 的 `git diff` 漏未跟踪文件 → 改 `git status --porcelain infra/`；A8 未覆盖 baseline 与 gate。
- 结论：**可进 spec**。
- 复核：senior-sdet｜2026-11-13

## 第 3–5 轮（v0.3 → v0.4）

| 轮 | 结论 | 要点 |
|---|---|---|
| 3 | 仍需修 | A4 的 34 条 `got` 需在 M0 删链前冻结且要写取数命令；A5 打分范围（1 条 / 5 条）与 scs 子命令未定；§4.5 缺负例（无 label、嵌套组合、数值算子、空 assert） |
| 4 | 仍需修 | A9 对 `import-guard` 必失败（无「例外/不得」）；A10 扫 `tools/**` 会误命中 `tools/execution-matrix/...`；A4 迁移后重算命令仍缺 |
| 5 | **可进 spec** | A4 `:163`、A9 `:168`、A10 `:169` 已闭合；A9 阈值交 spec 落实（不阻断） |

- 终核：senior-sdet｜2026-11-13

## 第 6 轮（M4 收口方式增量）

- 结论：**可**（A10 承接面已含 `tools/docgen/**`；M4 rg 改多 `-e` 且无转义管道）。
- 复核：senior-sdet｜2026-11-13
