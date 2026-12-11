# AGENTS.md

本文件是本仓库的项目级规则，只对 `d:\Seed\retro-skills` 生效。

## 默认不跑 check

没有被用户要求时，**不主动跑任何 check**，包括 `check:impact` 和 `npm run check`。这一档在技能里叫 **L0（定向验证）**：不跑 check、不写账本，用定向命令验证。

改完先做定向验证：跑受影响的测试文件、`node --check`、或对应单门。验证完写清验了什么，不要用「check 通过」代替。

只有三种情况跑：

| 情况 | 跑什么 |
|---|---|
| 用户明确要求 | 按用户说的跑 |
| 提交 / 批出口，用户没要求 | 不跑（L0） |
| 交付 / 送审 | `npm run check`，末行 `check 全部通过` 才放行 |

## 各改动面的定向验证（即 L0）

| 改动面 | 定向验证 |
|---|---|
| `docs/**` 正文、表格、锚点 | `npx scs search` 查引用面；删 `index.md` 或改目录时加 `scs doc tree --dir docs/prd --require-index --json` |
| 单个 `skills/**` 文档 | `npm run check:skills`，再对改动文件查表格列数 |
| `package.json` 加一条 script | 直接跑一次该 script |
| `src/**`、`data/**`、`scripts/**` | 跑对应测试文件；改动面确实大、又需要看清影响面时，才用 `npm run check:impact` |

## 节点定义

| 节点 | 什么时候 | 该跑的档 |
|---|---|---|
| 提交 | `git commit` 前 | L0–L3（默认 L0） |
| 批出口 | 一批任务做完 | L0–L3（默认 L0） |
| 送审 | 交评审前 | L4，同段写全量理由 |
| 交付 | 合并 / 发布前 | L4，同段写全量理由 |

档位含义：L0 定向验证（不跑 check）；L1 单域门；L2 `check:quick`；L3 `check:impact`；L4 全量。详见 [检查体系](docs/guide/checks/architecture.md)。

## 其他

- 生成物（`output/**`）不进 git，不要手改；改模型后重新生成。
- 42 个门、`check-impact` 的输出怎么读：见 [检查体系](docs/guide/checks/architecture.md)。
- 技能与规则见 [skills](docs/guide/skills/README.md)、[rules](docs/guide/rules/README.md)。
