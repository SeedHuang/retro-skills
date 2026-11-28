# Task 13 落地偏差登记（retro-skills-layering）

- 登记批次：2026-11-28，Task 13（skills 清理与拷走测试）
- 用途：计划与用例原文不动（不改判据、不勾 checkbox），偏差统一记在本表；计划 Task 13 段尾留指针指向本文件。
- 适用范围：`d:\Seed\retro-skills` 工作树；计划 `docs/superpowers/plans/2026-11-27-retro-skills-layering.md`；用例 `docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md`。

## 1 计划文本与实际落点

| 计划原文 | 实际落点 | 判定依据 |
|---|---|---|
| `plans:675` `Create: scripts/contracts/skill-copy.test.mjs` | `scripts/common/checks/skill-copy.test.mjs` | `scripts/common/checks/check-scripts-layout.mjs:107` 的 L2：`scripts/` 一级目录只允许 `common` 或真实技能名，`contracts` 会判 `E_OWNER` |
| `plans:671` `→ src/agent-modeling/ 或 scripts/agent-modeling/` | `scripts/agent-modeling/lib/{verify,render,args}.mjs` | 同文件 `:118` 的 L3：owner 根层不得放文件，二级组只允许 `lib` / `checks` / `doc` / `eval`（白名单在 `:16`） |

## 2 用例口径偏离

| 用例 | 原假设 | 实际 | 处理 |
|---|---|---|---|
| `testcase:520` TC-039 | 「选择一个依赖 scs 的 skill（如 dev-workflow）」 | dev-workflow 的命令是 `node scripts/dev-workflow/checks/*`，依赖项目 CLI（`skills/dev-workflow/SKILL.md:64`），声明型为「需要 retro-skills 仓库」 | 字面判据只在 carrier-conventions 上成立；dev-workflow 按第三型记录，不改用例原文 |

依赖声明三型（机器判据在 `scripts/common/checks/skill-copy.test.mjs`）：

| 声明型 | 技能数 | 技能 |
|---|---|---|
| `无外部依赖` | 5 | docs-placement、dry-refactor-newadd、plain-language、prd-to-specs、spec-testcase-gate |
| `需要 scs >= 0.2.2` | 4 | carrier-conventions、parliament、rule-modeling、skill-inspector |
| `需要 retro-skills 仓库` | 4 | assertion-quality、dev-workflow、modeling-conventions、parliament-ledger |
| 两者兼有 | 1 | rule-eval |

## 3 Task 13 之外的加固项（不阻断交付）

| 项 | 现象 | 加固方向 |
|---|---|---|
| 命令路径形态窄 | 只认 `node src/…mjs` 与 `node scripts/…mjs`，`node ./scripts/x.mjs`、`cd <dir> && node ../../scripts/x.mjs` 之类不判 | 放宽为任意 `node <path>.mjs` |
| 目录软链接漏检 | 遍历用 `isDirectory()`，目录链接内的 `.mjs` 不计入「skills 内无项目脚本」判据 | 改用 `lstatSync` 并显式决定是否跟链 |

已在 Task 13 内就地修的 1 条：声明矛盾（首屏写 `无外部依赖`、命令却在第 41 行之后）——「有外部命令」的判定由首屏改为全文（`scripts/common/checks/skill-copy.test.mjs:47`）。

## 4 复核命令

```powershell
node --test scripts/common/checks/skill-copy.test.mjs
scs check skills
npm run check
```
