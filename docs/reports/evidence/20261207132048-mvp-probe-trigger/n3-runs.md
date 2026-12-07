# N=3 复核记录：V-1～V-11 / G-1～G-7（逐条三次）

> 执行者：主 agent（跑数 + 落表）；复核人：`reviewer-audit`（独立跑三次后签署，见文末）
> 命令：`node tmp/vg-probe.mjs`（V/G 一次输出一行；G-4 另跑 `npm run check` 三次）
> 三次运行：分别 `Out-File` 到 `tmp/n3-1.txt` / `n3-2.txt` / `n3-3.txt`，`Compare-Object` 差集均为 0

| 判据 | 第 1 次 | 第 2 次 | 第 3 次 | 三次一致 |
|---|---|---|---|---|
| V-1 召回 | 分母 20 分子 20 | 分母 20 分子 20 | 分母 20 分子 20 | 是 |
| V-2 误报 | 分母 10 分子 0 | 分母 10 分子 0 | 分母 10 分子 0 | 是 |
| V-3 description | 63 yes tail | 63 yes tail | 63 yes tail | 是 |
| V-4a 体检 | 0 findings（加 --json 看明细） | 0 findings（加 --json 看明细） | 0 findings（加 --json 看明细） | 是 |
| V-4b 首屏字数 | 118 | 118 | 118 | 是 |
| V-4c 首屏位置 | 一秒自检@12 四步@14 首个##@16 | 同左 | 同左 | 是 |
| V-5 四节点指针 | 1/1/1/1 | 1/1/1/1 | 1/1/1/1 | 是 |
| V-8 命名 | true probing-with-mvp | true probing-with-mvp | true probing-with-mvp | 是 |
| V-11 样本表形态 | 正例 20 反例 10 去重 20 判定非空 30 打标人 senior-sdet | 同左 | 同左 | 是 |
| G-1 依赖件 | probing-with-mvp 0 | probing-with-mvp 0 | probing-with-mvp 0 | 是 |
| G-2 manifest | 1 | 1 | 1 | 是 |
| G-3 指南节 | 1 | 1 | 1 | 是 |
| G-4 全量门 | check 全部通过 | check 全部通过 | check 全部通过 | 是 |
| G-5 禁改面 | src/scripts: check-plan.mjs, check-plan.test.mjs；三目录: (空) | 同左 | 同左 | 是 |
| G-6 tmp/mvp | 11 件 runs.log=false | 11 件 runs.log=false | 11 件 runs.log=false | 是 |
| G-7 ② 先后 | ancestor-ok | ancestor-ok | ancestor-ok | 是 |

## 说明

- G-5 的两行在 `scripts/` 内：`check-plan.mjs` 属白名单三文件，`check-plan.test.mjs` 属 spec G-5 修订后的「变更陪改件」（P0-13，仅改测试夹具表头字面）；`src/` 无改动。
- V-6 甲 / V-7 / V-9 / V-10 的 N=3 记录在结论件与复核算术里（`index.md` 块 3/4/5、`delivery-audit.md`「审计轮次」），本表不重复。
- V-11 的「判定非空 30」= 30 条行的 `系统判定` 列都已回填（S0 冻结态由 `git show 4944fc5b:…` 复现为 0 命中）。

## 复核人签署

- 复核方一：`reviewer-audit`（人工判据 V-6 甲 / V-7 / V-9 / V-10，读三遍判；命令类不签，因其无执行工具——见 spec P0-14）
- 复核方二：**独立复核代理**（只读、可执行命令；≠ 执行者 / 判定人 / 采集方 / 核算人）
- 独立三次运行：`node tmp/vg-probe.mjs` 三次，15 行输出**逐字一致**
- 逐项比对：15 / 15 与上表第 1 次相同（0 项差异）
- G-4 独立复核末行：`check 全部通过`
- 抽验复跑：V-4a `0 findings（加 --json 看明细）`、V-5 四份各 `1`，与上表相同
- 结论：**可采信**
- 签署时点：2026-12-07
