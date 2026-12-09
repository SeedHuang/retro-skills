# 条件清单冻结（第三批：P4 带测试 checker / P2′ revert 实测）

> task-id：`20261207190500-npm-check-usage-audit`（同前，无 PRD）
> 冻结时点：以本文件首次提交时间为准，须早于任何取数
> 写条件方：执行者（主 agent）；采集方：独立只读代理（≠ 执行者）；判定人：`reviewer-reader`；核算人：`reviewer-actuary`
> 判据表版本：`probing-with-mvp v2`
> 本批只加两条：P4 补 P3 的机制漏洞，P2′ 把 P2 从结构判定升级为实测。**不改** `conditions.lock.2.md` 的任何已冻结判据。

## 结论头

- **结论**：①「新增 checker → 单窗 L4」是否有机制兜底；②`revert` 是否需要新增参数。
- **量词**：∃ 单点（各一次；确定性操作，重复不增加信息）。
- **适用域**：本仓 `master`、单机、git 工作树可用；P2′ 只在临时分支 `probe/revert-test` 上操作。
- **外推上限**：不外推到跨机器 / CI；不外推到其它 checker 类型。

## 条件（两条，冻结后不得增删）

| C | 判据（阈值 + 来源） | 取数方式 | 否证（什么输入能推翻） | 归属 |
|---|---|---|---|---|
| P4 | 同时存在 `fp-probe.check.mjs` 与其测试 `fp-probe.test.mjs`（测试源码文本含 `fp-probe.check.mjs`）时，`check-impact --plan` 的输出**不含**「升级全量」→ 漏洞成立；**含** → 漏洞不成立 | `node scripts/common/tools/check-impact.mjs --plan` 两次；探针文件放 `scripts/common/checks/` | 若两次结论不一致 → 记 `无`，四态未定 | 失败面 |
| P2′ | `git revert` 一笔 docs-only 提交后，指纹 `F_post` == 该提交前的 `F_pre` → 无需新参数；不等 → 须新增「回滚标记」类参数 | 临时分支上：取 `F_pre` → 建文并提交 A → 取 `F_A` → `git revert --no-edit A` → 取 `F_post` | 若 revert 冲突或无法完成 → 记 `无`，四态未定 | 边界 |

## 固定项与环境

- 同机、同 HEAD（冻结提交）、无并发任务。
- P4 的探针两个文件用完即删，删后复跑 `--plan` 须回到「没有检测到改动文件」。
- P2′ 全程不碰 `master`；结束时切回 `master` 并删临时分支；`git status` 须干净。
- 失败是否计入：计入（探针未删净 / 分支未清理 → 该轮作废重跑）。

## 判定口径（冻结，后不得改）

- P4 与 P2′ 各自判「成立 / 不成立 / 无」。
- 两条都能取到数且各自成立 → 本批结论**可达**（含义：机制漏洞被证实存在 / revert 无需新参数）。
- 任一取不到数 → **未定**，带票据。
- 本批结论不改变 `lock.2` 的四态，只回写 §8 的证据强度。
