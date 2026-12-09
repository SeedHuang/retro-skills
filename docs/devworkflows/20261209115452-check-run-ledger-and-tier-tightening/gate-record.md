# gate-record：check-run-ledger-and-tier-tightening

> 实例路径：`docs/devworkflows/20261209115452-check-run-ledger-and-tier-tightening/gate-record.md`
> spec = `docs/superpowers/specs/2026-12-09-check-run-ledger-and-tier-tightening-design.md`；PRD = `docs/prd/20261209115452-check-run-ledger-and-tier-tightening/index.md`；plan = `docs/superpowers/plans/2026-12-09-check-run-ledger-and-tier-tightening.md`
> 口径：原 `dev-workflow` 技能已于 2026-12-08 归档到仓外，本文件当前无自动消费者；六列由人工在每批出口填写。

## 0 体系必填项

| 项 | 值 |
|---|---|
| 批次号 | B0 |
| 子批 | （开工后填首末提交 sha） |
| 映射行数 | 0 |
| 申报人 | 主 agent（实现者） |
| 语义签字人 | （待签） |
| 拒签记录 | 无 |
| b_baseline | 625413bb |

## 1 批次表（六列齐）

| 批次 | 内容 | 出口判据 | 结果 | 回滚 | 备注 |
|---|---|---|---|---|---|
| B0 | PRD 定稿 + spec/testcase/plan 过评审 | PRD 状态「已定稿」；门 1 差集 0；spec P0/P1=0；plan 附录 A 认领 48/48 | 待填 | 回退本目录提交 | 口径冻结 |
| B1 | 账本写方、报告、两处接线、L1 壳 | `npm run check:impact` 后 `.session/log/check/runs.jsonl` 有 start/gate/end；`npm run check:runs` 首行含 `check-runs` | 待填 | 删 3 个新文件，还原接线、`package.json` 与两处测试 | 先删 `.session/log` 再还原 `check-all.mjs` |
| B2 | C2c、取数节、5 处降档、2 处证据、指南 | `scs check skills` 的 findings 为空；5 处命中含「提交节点」与「MAP3」；审查 P0/P1=0 | 待填 | 还原 8 个文件；凭证行按 C9 标失效 | 只改正文，不动 checker |
| B3 | 数据回收 | `npm run check:runs --since 7d` 有 `byTier` / `findings` / `slowGates` 三段，顶层样本 ≥20 | 待填 | 不适用（只读） | V-14/V-15 样本不足记「未定」 |
| B4 | 按数据决定下一刀 | 另立 PRD，本文件只登记结论 | 待填 | 不适用 | 砍门 / 提并发都要另立 |

## 2 使用点审查记录

| 范围 | 使用点 N | 审核 P0/P1/P2 | 核对不一致 k | 放行 | 凭证 |
|---|---|---|---|---|---|
| B2 改动的 5 处降档 + 2 处交付 | 待填 | 待填 | 待填 | 待填 | `docs/reports/check-keys.jsonl` 追加行号待填 |

> 审查按 `skills/reviewing-check-usage/SKILL.md` 自演；汇总行原文贴在本表下一行，不另存。

## 3 出口验收（2026-12-09 追加）

> 追加口径：§1 原有六行与其「结果 = 待填」原样保留，不改写、不重建；本批出口结论集中记在本节，列仍为六列 批次 / 内容 / 出口判据 / 结果 / 回滚 / 备注。
> **gate-record 当前无自动消费者**：原 `dev-workflow` 技能已于 2026-12-08 归档到仓外，本文件六列由人工在每批出口填写，无任何自动化通道读它。
> 逐条证据（命令 + 输出首行 + 判定）：`docs/reports/20261209115452-check-run-ledger-and-tier-tightening/delivery-audit.md`；本计划 Tasks 1–5 的实现提交共 8 个（`e0fef0a9`…`cd80cc02`，`git log --oneline` 可核），本节所在提交紧随其后。

| 批次 | 内容 | 出口判据 | 结果 | 回滚 | 备注 |
|---|---|---|---|---|---|
| B1 | 账本写方、报告、两处接线、L1 壳 | `npm run check` 末行 `check 全部通过`；`.session/log/check/runs.jsonl` 有 start / gate / end；`npm run check:runs` 首行含 `check-runs` | 过：exit 0；样本四类各 ≥1（L4 7 / L3 23 / L1 3 / gate 1050）；报告首行 `check-runs 报告｜窗口 2026-12-09T05:24:31.508Z .. 2026-12-09T06:16:12.375Z｜样本 52 次（顶层 33，子运行 19，中断 2）` | 删 3 个新文件，还原接线、`package.json` 与两处测试；先删 `.session/log` 再还原 `check-all.mjs` | 证据 V-1 / V-2 / V-3 / V-11 / V-12 |
| B2 | C2c 全量闸、取数节、5 处降档、2 处交付证据、指南 | `scs check skills` 的 `findings` 为空；5 处命中含「提交节点」与 `MAP3`；交付 2 处含「交付节点」与证据 | 过：`{"findings":[]}`；`npm run check:impact` 命中 total=5（5 文件）；C2c total=1；交付 2 处命中含「交付节点」与「末行 `check 全部通过`」/`exit 0` | 还原 8 个文件；凭证行按 C9 标失效 | 证据 V-6…V-10；使用点审查记录（§2）仍为「待填」，本批未出审查结论 |
| B3 | 数据回收 | `npm run check:runs --since all` 有 `byTier` / `findings` / `slowGates` 三段，顶层样本 ≥20 | 过：顶层 33（≥20）；`byTier` 3 行（L1 / L3 / L4，`sub` 单列进 `runs.subRuns`）；`slowGates` 5 行；命中 48/52 | 不适用（只读） | V-14 / V-15 样本已足（L3 23 / L4 7），判过，未记「未定」 |
| B4 | 按数据决定下一刀 | 另立 PRD，本文件只登记结论 | 未做（超出本批范围，须另立 PRD） | 不适用 | 数据入口已就绪：`npm run check:runs` |
