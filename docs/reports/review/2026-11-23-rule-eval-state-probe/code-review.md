# rule-eval 状态探针与多 rule 编排 · 代码审查记录

> 日期：2026-11-23｜对象：`scripts/lib/rule-eval-state.mjs`、`scripts/rule-eval-status.mjs`、`scripts/lib/rule-eval-session.mjs`、`scripts/rule-eval-session.mjs`、`skills/rule-eval/SKILL.md`
>
> 范围：spec §9 与 testcase TC-SES-18 中标注「代码审查项、不做机械夹具」的三项。

## 1 `EPERM` 视为活锁

| 检查点 | 实现位置 | 做法 |
|---|---|---|
| 状态探针的锁判定 | `scripts/lib/rule-eval-state.mjs:268` | `pidAlive` 内 `try { process.kill(pid, 0) } catch (e) { return e.code === 'EPERM' }` |
| 会话库的锁判定 | `scripts/lib/rule-eval-session.mjs:38` | 同一写法；`acquireRuleLock` 与 `acquireSessionLock` 都复用 `lockIsLive` |
| TTL 叠加 | 两份实现均按 `startedAt` 超过 120 分钟判过期 | 活 pid + 超 TTL → `locked-stale`（status）/ 警告后替换（begin） |

结论：Windows 下 `kill(pid, 0)` 抛 `EPERM` 时按活进程处理，不会误判为 `locked-stale`；没有为测试单独开代码分支。

## 2 同 rule 同时出报告

rule 锁粒度是 rule 级：同 rule 不同 model 也互斥。`begin` 先 `acquireRuleLock`，拿不到即退出码 2（`scripts/lib/rule-eval-session.mjs:147`）；`end` 校验 `lockId` 后才释放（`scripts/lib/rule-eval-session.mjs:182`）。报告命令只出现在 `evaluated-pass` 的 `next` 里，执行者按 SKILL 流程先 `begin`，因此同 rule 的第二条命令拿不到锁。

不做并发夹具的理由：报告目录的写入时序无法在不注入故障的前提下稳定复现；锁的互斥性已由 TC-SES-04（同 rule 二次 begin → 2）、TC-SES-05（不同 rule 均成功）与 TC-ISO-01（报告/锁/证据互不覆盖）覆盖。

## 3 无故障注入后门

检索式：`故障注入|FAULT_INJECT|INJECT_|TEST_ONLY|__TEST|NODE_ENV`，范围 `scripts/**/rule-eval*.mjs`，结果：0 命中。

新增四个文件都没有读取测试环境变量、没有开关分支、没有为通过用例伪造锁或账本状态的代码；僵死锁替换只按 pid / TTL / 可解析性判定。

## 4 其他审查项

| 项 | 结论 |
|---|---|
| 状态探针只读 | `rule-eval-status` 只调用 `loadRuleState`（仅 `readFileSync` / `readdirSync` / `statSync`）与 `classifyRule`；TC「status 只读」用树指纹前后对比锁住 |
| 会话账本原子写 | 先写 `<file>.<pid>.<time>.tmp` 再 `renameSync`；并发写由 `<session>.session.lock` 串行（TC「并发 end」） |
| 返回值与枚举 | `models[].understanding/execution` ∈ `none|partial|complete|stale`；`verdict` ∈ `pass|fail|unknown`；`lock.state` ∈ `free|live|stale`；`report.state` ∈ `missing|stale|current|n/a`，由 TC-CLI-08 锁住 |
| 不改现有口径 | `rule-run` / `rule-exec` / `rule-clean` / `rule-report` 无改动；完整性判据单源在 `scripts/lib/rule-eval-state.mjs` 的 `completenessKind` |
