# 分阶段回滚演练（retro-skills-layering / Task 13.5）

- 执行批次：2026-11-28；基线提交 `32eee530`（Task 13 已提交），分支 `feat/rule-agent-shared-infra`
- 口径：方案 1（用户批准）——S4/S5/S6 各做一次真反向 + `npm run check` + `git checkout` 恢复；S1–S3 因分阶段时点已不可回溯，改用 `git worktree` 回放重构前提交作为替代证据；S7 的回滚对象在 Task 14 才删除，本表先落盘、待 Task 14 执行后回填。
- 与 TC-074..079 的偏离：六个用例都要求「在该阶段完成时点做反向提交」，而 Task 0–12 已被压进同一个提交 `741e5aa4`，逐阶段 `revert` 无对象；因此本表是**事件后演练**，不是阶段边界演练。

## 1 实测记录

| 阶段 | 回滚动作 | 恢复命令 | check 结果 | 残留 |
|---|---|---|---|---|
| S4 恢复 `tools/` | `git restore --source=d049a74f --worktree -- tools`（655 文件） | `Remove-Item tools -Recurse -Force` | **红**：`# tests 2262` / `# fail 40` / `check 未通过` | 无（`git status --porcelain` 空） |
| S5 恢复旧默认值 | 删 `.dev-workflow.json`（回到只读 `DEFAULTS`；其值与配置逐项相同） | `git checkout -- .dev-workflow.json` | **绿**：`# tests 1582` / `# fail 0` / `check 全部通过` | 无 |
| S6 改回旧生成目标 | `src/layout.mjs` 四个路径函数改回 `<root>/agents`、`<root>/rules`，`src/docgen/models/rules/kind.mjs` 的 `artifacts.dir` 改回 `rules`，再跑两条 `generate --force` | `git checkout -- src/layout.mjs src/docgen/models/rules/kind.mjs` + 删 `agents/`、`rules/evidence-before-conclusion.md` | **红**：`# tests 1582` / `# fail 28` / `check 未通过` | 无 |
| S1–S3（不可回溯） | 替代证据：`git worktree add D:\Seed\rs-pre d049a74f` 后直接 `npm run check` | `git worktree remove --force` | **红**：`# tests 1565` / `# fail 210` | 无（worktree 已移除，`git worktree list` 只剩主仓） |
| S1–S3 替代证据（补生成物后） | 同一 worktree 里 `node tools/docgen/builders/cli.mjs generate --kind agent --force` + `--kind rule` | 同上 | **红**：`# tests 1565` / `# fail 1`，唯一失败 `coldRepo keepGit=true 复制 .git` | 无 |
| S7 删兼容层 | 删除 5 个 re-export 文件（`src/docgen/render/index.mjs`、`src/execution-matrix/markdown-rows.mjs`、`scripts/common/lib/json.mjs`、`scripts/common/lib/cli.mjs`、`src/docgen/builders/agents/atomicWrite.mjs`）+ `check-legacy-paths.mjs` 的 `SHIMS` 清空 + 57 个文件的 import 改到包路径 | `git checkout -- <5 个文件>` + 还原 `SHIMS` 数组 | **绿**：`# tests 1582` / `# fail 0` / `check 全部通过`；`scripts-layout ok（115 个文件）`（较删前 117 少 2，即 `scripts/common/lib/{json,cli}.mjs`） | 无 |

## 2 演练的三个发现

1. **只回滚生产代码、不回滚「该阶段之后的测试与门禁」，check 必红。**
   - S4：恢复 `tools/` 会把 655 个文件连同**当年的测试**一起带回，`node --test '**/*.test.mjs'` 的回读从 1582 涨到 2262，其中 40 条断言的是旧布局（如 `tools/docgen/builders/agents/cli.mjs`、`agents/` 卡面）。
   - S6：改回旧目标后，凡是以 `output/**` 为判据的夹具与断言都会红（`EXEMPT_CARDS` 形态、rule-eval 的投影路径与 marker、gate 的 baseline 计数）。
   - 含义：回滚 = 「该阶段生产改动 + 其后所有测试/门禁改写」两套一起回滚；单侧回滚不构成可用的回退状态。
2. **S6 的反向动作清单已过期。** TC-079 说「改生成目标」，实际 agent 侧的落点已从 `kind.artifacts.dir` 换到 `src/layout.mjs`（Task 12 引入的单源）：只改 `kind.mjs` 时 18 张卡仍写进 `output/agents`。同时暴露一处**消息与写入不同源**：rules 侧仍按 `kind.artifacts.dir` 落盘，而控制台文案取自 `layout.ruleDocPath`，两者一致只是当前配置恰好相同。
3. **重构前的树本身不含生成物。** `d049a74f` 的 `rules/` 只有 `.gitkeep`、`agents/` 跟踪 0 个文件——所以「回到重构前提交直接跑 check」得 210 条红，不能当作不可回滚；补跑当年两条 `generate` 后只剩 1 条红，且该条是 worktree 机制导致的环境差异（worktree 里 `.git` 是文件，`existsSync(copy/.git/HEAD)` 自然为假），不是代码回归。

## 3 未执行项（登记，不假装做过）

| 项 | 原因 |
|---|---|
| TC-079 步骤 4 的 `aas sync` | 会改动 `~/.trae-cn` 的 18 条链接；本轮只做仓库侧回滚，未动安装 |
| TC-078 的「重跑 TC-058 应红」 | TC-058 断言的是空项目 `tmp/tc-empty` 自带的配置，与本仓删 `.dev-workflow.json` 无关，本仓场景下该判据不适用 |
| S3 的 scs registry 回退 | 跨仓改动 + 需重装全局 `scs`；本轮归入 S1–S3 的替代证据，未单独演练 |

## 4 复核命令

```powershell
git status --porcelain
node scripts/common/checks/check-legacy-paths.mjs --phase=shim
npm run check
```
