# 复述瘦身（replay slimming）执行计划

> 关联：spec `docs/superpowers/specs/2026-11-19-replay-slimming-design.md`；testcase `docs/superpowers/specs/2026-11-19-replay-slimming-testcase.md`
> 状态：Step 0–9 已执行；后续用户裁定 spec §13 度量口径（质量门 C≤300 + 成本门 C/R≤50%，整份输入比只作观察）。A/B 162/162；T03 锚迁移后 judge 不变 → **采用 slim（full 保留回退）**；证据见 `docs/reports/review/2026-11-19-replay-slimming/ab-report.md`
> 范围：只改复述输入与 A/B 验证，不改规则正文与 `validateReplay`

## 0 前置裁决（已完成，2026-11-19 用户裁定均取 B）

- [x] R1-a 缓存键：A 仅规则内容 / **B 规则 + 生成器版本（推荐）** → 取 B
- [x] R1-b 缓存落点：A `execution/checklist-cache/` / **B `tmp/checklist-cache/`（推荐）** → 取 B
- [x] R2 回退记录：A 脚本写 §6.3 / **B 脚本写 §5 数据行 + §6.3 引用（推荐）** → 取 B

完成判据：三项在 spec §12 标记裁定结果；同步修订 spec §10 S3 与 §11 N3/N11 为裁决结果（三处措辞一致）；TC-30 第 4 检项纳入本步验收；未裁定不得进入 Step 1。

## 1 清单生成器

- [x] 在 `scripts/rule-exec.mjs` 增加 `checklist --rule <id> [--out <file>]`；生成源 = `assert[].label` + `allOf[].name` + `gloss[].parts/accepts/rejects` + `validateSelfCheck` 的 `na` 条件（o1 的「只给一个出处 / 三选一」在 allOf，o5 的「未被要求不查→na」在 validateSelfCheck）。
- [x] 输出固定：UTF-8 无 BOM、LF、末尾单换行。
- [x] 缺 o1–o6 或缺 `na` 条件时 exit 1，stderr 点名缺项。
- [x] 逐条列出 o1–o6 的条件来源：o1/allOf、o2/gloss、o3/gloss、o4/unless、o5/unless+validateSelfCheck、o6/unless+gloss。

完成判据：`node scripts/rule-exec.mjs checklist --rule evidence-before-conclusion` 输出非空、含 o1–o6、非空白字符 ≤300。
验证：`node -e "const s=require('child_process').execSync('node scripts/rule-exec.mjs checklist --rule evidence-before-conclusion').toString();console.log(s.replace(/\s/g,'').length)"`。

## 2 复述目录与 A/B 隔离

- [x] `replay` / `judge` 增加 `--replays-dir`（`record` 只写 run、不读复述，无需该参数）；相对值以 `executionDir` 为基准，绝对路径与 `..` 越界 exit 2。
- [x] `judge` 增加 `--manifest-out` 与 `--no-write-runs`，A/B 不动基线 manifest 与 `runs/*.json`。
- [x] A/B 用 `--no-write-runs` 抑制 run 写回；单测对 run 文件做写入前后 hash 断言（不另设命令门禁）。

完成判据：A/B 跑完后 `git status --porcelain` 对基线 run 与 manifest 无改动。

## 3 复述输入构造与 dump

- [x] 复述输入构造器支持 `--mode full|slim`。
- [x] `--dump-input <file>` 写出实际输入；命中 `selfCheck` 字面即 exit 1，不写 dump（fail-closed）。

完成判据：slim 输入 dump 不含 `selfCheck`；full 输入 dump 含整条规则。

## 4 清单与缓存

- [x] 按 §0 裁决实现缓存键与落点。
- [x] 规则内容或生成器版本变化 → 缓存失效。
- [x] 回退：清单缺项/生成失败 → 用整条规则，并写 `execution/replay-slim.json`，字段 = `{ used, checklistSha, fallback: [{ version, reason, at }] }`；正常轮 `fallback=[]`。

完成判据：同版本重复生成 sha256 相同；改一字节规则后缓存失效。

## 5 27 份 slim 复述

- [x] 对 v8 的 27 个 `(runId, replayerId)` 用 slim 输入重跑，落 `replays-slim/`。
- [x] 每份通过 `validateReplay`；测试侧键集白名单 = `runId/taskId/replayerId/items`，并断言 `taskId === run.taskId`、`replayerId ∈ {R1,R2,R3}`。

完成判据：27 份文件全部生成且通过校验。

## 6 A/B 逐 item 比对

- [x] 比对 27 × 6 = 162 个点：status 相等；satisfied 的 where 相等；na 的 why 非空。
- [x] 任一点差异 → 记录 `(runId, replayerId, itemId)`，整版不采用。

完成判据：162/162 一致；或输出差异清单与原因。

## 6b 三任务 judge 不变（spec §6-2）

- [x] 用 `--replays-dir replays-slim --manifest-out tmp/replay-slim-manifest.json --no-write-runs` 对 T01/T02/T03 跑 judge。
- [x] 逐项比对基线：`mismatches` 仍为 0、`consistent` 仍为 true、`thirdPartyVerifiable` 仍通过；stability 三变体不变。

完成判据：三项全部不变；任一变化 → 按 `(runId, replayerId, itemId)` 查因，slim 不采用。

## 7 token 度量（口径见 spec §13）

- [x] 记录 R（规则）、C（清单）、`Δ = R − C` 的非空白字符数（`text.replace(/\s+/g,'').length`）。
- [x] 成本门：`C / R ≤ 50%`；质量门：C ≤ 300 且覆盖 o1–o6 + 三类 na。
- [x] 观察项：A（答案 + 输出要求）、整份输入比 `(C + A) / (R + A)`、27 份合计字符与估算 token（chars/4），只报告不判红。

完成判据：`C ≤ 300 && C / R ≤ 0.5`；Δ 与整份输入比已记录。

## 8 报告与门槛

- [x] 按 §0 R2 裁决，把 R/C/Δ、C/R、整份输入比与回退条目写进报告数据段。
- [x] 若 A/B 全过且 C ≤ 300 与 C/R 达标，记录“采用”；否则记录“不采用”，保留 full 模式。

完成判据：报告数据段出现 `复述瘦身` 行；结论与 A/B 结果一致。

## 9 全仓验证

- [x] `npm run check` 末行 `check 全部通过`。
- [x] `npm run doc:name` 输出 `命名检查通过（docs）`。

## 10 风险与回滚

| 风险 | 回滚 |
|---|---|
| slim 判定与 full 不一致 | 保留 full 模式，slim 仅作观察；不合并 |
| 清单漂移 | 重新生成；缓存按 sha 失效 |
| token 未达标 | 停止；按精算席建议只保留 full |
| 改坏既有复述 | `--replays-dir` 隔离，基线目录只读 |

回滚点：Step 2 之后任何一步失败，删除 `replays-slim/` 与缓存即可恢复原状；不触碰基线。
