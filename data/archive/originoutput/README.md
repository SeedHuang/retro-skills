# originoutput：v2 端到端演练的冻结基准

> 冻结时点：2026-12-10；来源：仓库 `output/`（该目录在 `.gitignore:33`，不进版本控制，随时会被 `generate` 覆盖）。
> 清单：`sha256.json`（15 条，逐文件 sha256）。

## 这是什么

`output/` 在冻结时点的 15 份 md 的副本：`agents/` 14 席、`rules/` 1 条（`evidence-before-conclusion`）。

**它有两个身份**：

1. **需求输入**：演练时把每份文件的内容当作「用户想要的东西」，从流程起点（需求 → 选 carrier → 选骨架 → 按术拆解 → 道验 → 模型 JSON → 判据 → 渲染）重走一遍。
2. **对照基准**：新 `output/` 与它比对，判断这次重建是「语义等价 / 更好」还是「语义变差」。

## 两级判据

| 级别 | 判什么 | 谁判 | 判据 |
|---|---|---|---|
| L1 结构 | 义务条数、触发 / 落点行、节序、判例 `got`、文件清单 | script | 可复跑命令，红即返工；字节差异只记录，不判红 |
| L2 语义 | 同一件事是否说得一样清楚、或更清楚；有没有丢条件、丢落点、改变强度 | AI 双读（originoutput vs 新 output） | 分三档：等价 / 更好 / 变差。**变差即改算子渲染**，不改产物手写 |

语义不要求逐字一致：算子化改写句序、合并同义句都算等价；但「必须」变「应当」、「全部成立」变「尽量」这类强度变化算变差。

## 约束

- 本目录**不手改**：它是基准，改了就没有对照。
- 冻结件已入库（`data/` 不被忽略）；`output/` 仍不入库。
- 重跑流程后不覆盖本目录；新产物落 `output/`，对照在本目录与 `output/` 之间做。
- 一条 rule / 一席 agent 一闭环：先 L1 全绿，再 L2 双读，再进下一件。

## 复跑

```text
Get-FileHash data/archive/originoutput/**/*.md -Algorithm SHA256   # 与 sha256.json 比对
node scripts/common/checks/check-operator-system.mjs               # 判据侧
npm run check                                                      # 总闸
```
