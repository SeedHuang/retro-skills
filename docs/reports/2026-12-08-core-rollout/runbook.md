# 运行手册（分级跑）

> 目标值来自 PRD §3.5；首轮不要求回填实测值（spec D-12）。`git hooks` 不挂 `npm run check`。

| 档 | 跑什么 | 目标耗时 |
|---|---|---|
| T0（保存） | `check-slots` / `check-contracts` / `check-attribution` 三器，`--carrier agent` | < 100ms |
| T1（提交前） | T0 + `check-single-source --tier T1` | < 500ms |
| T2（合并前） | 六器全量（agent + rule 两个载体） | < 3s |
| T3（发布） | T2 + `npm run check` + 负例对照四红 | < 10s |

T0 只跑三器，且**不进** `.git/hooks`（保存与提交热路径禁止挂 `npm run check`）。

## 环境与施工坑

下面五条都是本轮 core-rollout 实测踩过的；换机 / 换批次复跑前先看这一节。

### 1 `scs` 在 nvm4w 软链下静默失效（会让 `npm run check` 假红）

全局 `scs` 的 `dist/index.js:42` 用 `import.meta.url === pathToFileURL(process.argv[1]).href` 判断「是否被直接调用」。在 nvm4w 的软链安装形态下该等式恒假 → `scs` **无任何输出且 exit 0**。后果是 `scripts/check-all.mjs:74` 的 `[doc-tree]` 门解析不到 JSON，报「docs/prd 结构不合格（0 项）」并 exit 1——`docs/prd` 本身没问题，是 CLI 没跑起来。

绕法（本仓实测）：

```powershell
$env:PATH = "d:\Seed\retro-skills\tmp\bin;" + $env:PATH
```

`tmp/bin/scs.cmd` 走 `node --preserve-symlinks-main <全局 dist/index.js> %*`（跳过 `invokedDirectly` 那条判据）。临时单次也可直接 `node --preserve-symlinks-main "D:\devtools\nvm4w\nodejs\node_modules\skill-common-script\dist\index.js" <子命令>`。

### 2 债：`check-all.mjs` 应把「scs 无输出」判 `SCS_UNAVAILABLE`

现状把「CLI 起不来」误判成「docs/prd 结构不合格 0 项」，两者处置完全不同（一个是装依赖 / 改 PATH，一个是改文档布局）。应判成依赖缺失码 `SCS_UNAVAILABLE` 并指向安装动作；本条按 spec §3.3「依赖缺失不得静默判绿」登记为债，本轮不改。

### 3 `output/` 不进 git：生成与两个 write 的顺序不能少

`output/` 被 `.gitignore:33` 覆盖，不在仓里，故：

- `npm run agents:generate` / `rules:generate` 前若工作区脏或 `src/` 有改动，必须加 `--force`（否则生成器判「源变了」直接拒跑）；
- 生成后必须跑 `npm run attribution:write` 与 `npm run index:write`，否则 `npm run check` 会先红在 `UNATTRIBUTED_SENTENCE` / `STALE_ATTRIBUTION`（`output/registry/attribution.json` 陈旧）与 `INDEX_STALE:output/registry/index.json`；
- 判 `output/` 的改动用 sha256 清单或 `git diff --no-index --word-diff=plain`，不用 `git diff output/`（恒空）。

### 4 `npm run check` 的测试 glob 会连 `tmp/` 下的副本一起跑

`node --test` 的 glob 是 `**/*.test.mjs` / `**/*.test.ts`，`tmp/` 不在默认跳过名单里；负例副本（整仓 worktree / 目录复制）里带着自己的 `*.test.mjs`，跑全量门会连带跑一遍并污染计数。**负例副本必须先 `git worktree remove --force tmp/tc-core-rollout/<case>` 删净，再跑全量门。**

### 5 基线重签

```powershell
node src/docgen/models/agents/scripts/update-baseline.ts --check --all
```

`--check` 在未重签时 exit ≠ 0；`--all` 跑完重签后再 `--check` 应 exit 0。改席模型或共享词表后必须重签，否则 `npm run check` 的 docgen gate 会红。
