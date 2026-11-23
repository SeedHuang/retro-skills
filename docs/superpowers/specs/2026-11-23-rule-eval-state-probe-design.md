# rule-eval 状态探针与多 rule 编排（spec）

> 状态：定稿（第 2 轮互审后修订）｜日期：2026-11-23｜需求来源：当前对话（用户要求“命令绑定进 skill、系统化分辨状态、不遗漏；支持多 rule、分开计时与数据”）｜范围：新增 `scripts/rule-eval-status.mjs`、`scripts/rule-eval-session.mjs`，修改 `skills/rule-eval/SKILL.md`；**不改**现有 `rule-run` / `rule-exec` / `rule-clean` / `rule-report` 的证据格式
>
> 修订记录：第 1 轮吸收 B0–B20（14 态、聚合、lockId、--root、exit 2、mtime、n/a、配置清单、hash 口径、CLI 文法、模型来源、next 模板、checkQuestions 直调）；第 2 轮吸收 B21–B32（重复去重、marker next、evaluated-fail next、n/a 优先、会话锁 TTL、lockId 输出、参数形态统一、未知 rule 文案、manifest 字段路径）。

## 0 术语

| 术语 | 中文解释 |
|---|---|
| 状态探针 | 只读脚本，扫描一条或多条 rule 的配置、标记、证据、报告、锁，输出唯一状态与下一步命令 |
| 配置 | 评测输入：`questions.json`、`leaves.json`、`matrix.json`、`tasks.json`、`eval/cases.json`、`eval/answers.json` 等；`--all` 不删 |
| 证据 | 评测结果：理解度/执行度 `runs`、`submissions`、`replays`、两份 `manifest.json`、`round-meta.json` 等 |
| 标记 | `rule-hash.json`，记录上次评测时的规则正文 hash |
| 模型级状态 | 以 `(rule, modelId)` 为单位的证据完整度与判定结论 |
| rule 级状态 | 由配置、标记、锁、报告与各模型级状态聚合出的唯一状态 |
| 会话账本 | `session.json`，记录一次多 rule 评测中每条 rule × model 的起止时间、状态与报告路径 |
| rule 锁 | `tmp/rule-eval-locks/<rule>.lock`，阻止同一条 rule 被并发评测 |
| 完整（complete） | 满足 §5 硬判据、可直接出报告的证据状态 |
| 过期（stale） | 报告存在但早于证据，或证据只属于旧 `specVersion` |

## 1 背景与目标

### 1.1 现状（可核）

| 事实 | 依据锚 |
|---|---|
| 数据已按 rule id 分离 | [rule-run.mjs:37](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L37)「`export const understandingDir = (ruleId, root = REPO) => join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', ruleId, 'understanding')`」；[rule-exec.mjs:52](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L52)「`export const executionDir = (ruleId, root = REPO) => join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', ruleId, 'execution')`」 |
| 每 rule 有独立端到端时长 | [rule-exec.mjs:1512](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1512)「`const file = join(execDir, 'round-meta.json')`」 |
| 报告目录带 rule 名 | [rule-report.mjs:479](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L479)「`export const reportDirFor = (root, rule) => join(root, 'docs', 'reports', 'evaluation', 'rule', \`${stamp()}-${rule}-four-dim\`)`」 |
| 理解度 manifest 是 rule 级共享文件 | [rule-run.mjs:418](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L418)「`writeJson(manifestPath, manifest)`」 |
| 执行度 manifest 是 rule 级共享文件 | [rule-exec.mjs:955](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L955)「`writeJson(outPath, manifest)`」 |
| runId 只含题/任务 + 日期 + 序号 | [rule-run.mjs:97](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L97)「`runId: \`${questionId}-${date}-${String(seq).padStart(2, '0')}\``」；[rule-exec.mjs:367](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L367)「`runId: \`${taskId}-${date}-${String(seq).padStart(2, '0')}\``」 |
| 清单缓存按 rule 分索引 | [rule-exec.mjs:601](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L601)「`const indexFile = join(dir, \`${safeName(ruleId)}.key.json\`)`」 |
| SKILL 当前每条命令只接单 rule | [SKILL.md:45](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L45)「`node "$CLEAN" --rule <id> --if-rule-changed`」；[SKILL.md:52](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L52)「`node "$RUN" record --rule <id> ...`」 |
| 现有计划清单是全局单文件 | `docs/superpowers/plans/current.json`（单文件，多 rule 并发写会冲突） |

### 1.2 目标

1. **G1 状态唯一**：给定任意组合（配置缺失/有效、标记缺失/坏/匹配/不匹配、证据无/旧/部分/完整、锁空闲/活/僵死、报告缺失/过期/最新），探针输出且仅输出一个 rule 级状态。
2. **G2 命令内置**：用户只说“rule-eval <rule>”；SKILL 第 0 步先跑探针，按 `next` 执行，不再让用户记命令。
3. **G3 多 rule 分离**：`--rules` 一次检查多条 rule；每条 rule 的证据、报告、锁、计时互不串。
4. **G4 计时可归因**：单 rule 内部用 `round-meta.json` + `duration_ms`；多 rule 会话用 `session.json` 记录每条 rule × model 的起止。
5. **G5 并发可控**：同 rule 加锁；不同 rule 可并行；锁支持僵死检测。

### 1.3 非目标

1. 不自动执行清理、record、judge、report；探针只读，只给 `next`。
2. 不改现有证据文件格式与判定口径。
3. 不把同 rule 的多个 model 判定改成并行安全；锁粒度仍是 rule 级。
4. 不引入数据库或第三方依赖。
5. 不自动改 `current.json`；多 rule 登记冲突另行处理（见 §9-A6）。

## 2 输入与输出

| 入口 | 输入 | 输出 | 落点 |
|---|---|---|---|
| `rule-eval-status` | `--rule <id>` 或 `--rules a,b`；可选 `--json`、`--report-staleness mtime\|existence`、`--root <dir>` | rule 级/模型级状态、证据计数、报告状态、锁状态、`next` | stdout（只读） |
| `rule-eval-session begin` | `--rule`、`--model`、可选 `--session`、`--root` | 获取 rule 锁、写会话账本 start 条目 | `tmp/rule-eval-locks/<rule>.lock`、`docs/reports/evaluation/rule/<stamp>-batch/session.json` |
| `rule-eval-session end` | `--rule`、`--model`、`--status`、可选 `--report`、`--lock-id`、`--root` | 写 end/status、释放锁 | 同上 |
| `rule-eval-session list` | 可选 `--session`、`--root` | 会话账本摘要 | stdout |

### 2.1 `rule-eval-status` 契约

```bash
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion
node scripts/rule-eval-status.mjs --rules evidence-before-conclusion,import-guard --json
```

- 只读：不得创建、删除、改写任何文件（包括锁与会话账本）。
- 入参文法：`--rule` 与 `--rules` 互斥（同给退出码 2）；`--rules` 逗号分隔，允许逗号后空格并 `trim`，去重保序；空项 / 空列表退出码 2；rule id 大小写敏感。
- `--root` 默认仓库根，只给测试与外部仓库用；判据与 `rule-exec` 的 `--root` 同口径。
- `--report-staleness` 取 `mtime`（默认）或 `existence`；`existence` 只判报告目录/文件是否存在。
- 退出码：`0` 表示扫描完成（即使状态是 fresh/partial/fail）；`2` 表示入参错误（rule 不存在、`--rules` 为空、未知参数、`--rule` 与 `--rules` 同给）。
- exit 2 输出：人类模式打印错误到 stderr 并给 `next` 建配置提示；`--json` 模式输出 `{ "error": { "code": "...", "message": "..." }, "next": ["..."] }` 到 stdout，退出码仍为 2。
- 人类输出至少包含：`rule`、`state`、`models`、`marker`、`report`、`lock`、`next`。
- `models[]` 来源：两份 manifest 的模型键 ∪ `round-meta.models` ∪ 四个产物目录的模型子目录；无来源时为空数组。
- 枚举：`models[].understanding` / `execution` ∈ `none|partial|complete|stale`；`verdict` ∈ `pass|fail|unknown`；`lock.state` ∈ `free|live|stale`；`report.state` ∈ `missing|stale|current|n/a`。
- `report` 增加 `basis` 字段，写明用了 `mtime` 还是 `existence`。
- `--json` 输出结构：

```json
{
  "root": "<repo>",
  "generatedAt": "<ISO>",
  "rules": [
    {
      "rule": "evidence-before-conclusion",
      "state": "fresh",
      "marker": { "present": false, "sha256": null, "matches": false },
      "authored": { "ok": true, "missing": [] },
      "models": [
        {
          "model": "DeepSeek-V4.1-Flash",
          "specVersion": null,
          "understanding": "none",
          "execution": "none",
          "verdict": "unknown",
          "evidence": { "understandingRuns": 0, "executionRuns": 0, "submissions": 0, "replays": 0 }
        }
      ],
      "report": { "state": "missing", "path": null },
      "lock": { "state": "free", "pid": null },
      "next": ["node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed", "..."]
    }
  ]
}
```

### 2.2 `rule-eval-session` 契约

```bash
node scripts/rule-eval-session.mjs begin --rule <id> --model <model>
node scripts/rule-eval-session.mjs end   --rule <id> --model <model> --status pass [--report <path>]
node scripts/rule-eval-session.mjs list  [--session <stamp>]
```

- `begin`：同 rule 已有活锁 → 退出码 `2`；僵死锁 → 警告后替换；不同 rule 可同时获取。成功时 stdout 末行固定为 `lockId: <session>:<rule>:<model>`。
- `end`：写 `finishedAt`、`status`、`report`，删除该 rule 锁；`--lock-id` 缺省按 `(session, rule, model)` 推导；锁的 `lockId` 不匹配 → 退出码 `2`，不删锁。`--status` 只认 `pass|fail|partial|aborted`；非法值退出码 `2`。
- 锁归属是 `lockId`，不是 pid；pid 只用于僵死检测（见 §7）。
- 会话账本原子写：先写 `.tmp` 再 rename；`begin/end` 写账本前先获取 `tmp/rule-eval-locks/<session>.session.lock`，读改写后释放；不同 rule 的账本写入也串行。
- 会话 ID 缺省 `YYYYMMDDHHmmss`（本地时区，与 `doc-name.mjs` 的 `fmt14` 同口径）；会话目录前缀 = sessionId；同一会话内 `(rule, model)` 只允许一条未结束记录。
- 会话账本不可解析：`list` 输出 `session-invalid` 并退出码 `2`；`begin/end` 不猜、不覆盖，退出码 `2`。

## 3 状态模型

### 3.1 观测值

| 组 | 观测值 |
|---|---|
| 配置 | 必填：`rules/<id>.md`、`understanding/questions.json`、`understanding/leaves.json`、`understanding/matrix.json`、`execution/tasks.json`、`eval/cases.json`、`eval/answers.json`；`authored.missing[]` 用相对仓库根的 POSIX 路径 |
| 签名 | 直接调用 `checkQuestions(questions, matrix, ...)`（[question-check.mjs:170](file:///d:/Seed/retro-skills/tools/docgen/models/rules/verify/question-check.mjs#L170)「`export function checkQuestions(questions, matrix, { allowIncomplete = false, factRuns = {}, obligationCount = 6 } = {})`」），不经 CLI |
| 标记 | `rule-hash.json` 缺失/坏/`sha256` 与当前规则正文原始字节是否一致（口径同 `rule-clean`） |
| 证据 | 四个产物目录的模型子目录与文件数；两份 manifest；`round-meta`；`replay-slim`；`ab-*`；证据 mtime = 证据树内所有文件 mtime 的最大值 |
| 版本 | run/manifest 的 `specVersion` 与当前 `manifest.version` / `tasks.version` |
| 报告 | `<stamp>-<rule>-four-dim/` 是否存在、目录与报告文件 mtime 是否早于证据 mtime；`basis` 记录判定方式 |
| 锁 | `tmp/rule-eval-locks/<rule>.lock` 的 `lockId`、pid、startedAt、TTL |
| 会话账本 | `session.json` 是否有该 rule × model 的 start/end；`session-invalid` 只在 `list` 输出 |

### 3.2 状态全集（按优先级，命中即停）

| 优先级 | 状态 | 条件 | 级别 |
|---|---|---|---|
| 1 | `locked-live` | 同 rule 锁被活进程持有 | rule |
| 2 | `authored-missing` | 任一必填配置缺失/不可解析 | rule |
| 3 | `authored-invalid` | `checkQuestions` 未过（签名/gate/覆盖） | rule |
| 4 | `locked-stale` | 锁 pid 已死或超 TTL | rule |
| 5 | `marker-malformed` | `rule-hash.json` 存在但坏 | rule |
| 6 | `rule-changed` | 标记有效且 `sha256` ≠ 当前规则正文 | rule |
| 7 | `legacy-no-marker` | 标记缺失且存在证据 | rule |
| 8 | `fresh` | 标记缺失且无证据 | rule |
| 9 | `ready` | 标记匹配且无证据 | rule |
| 10 | `stale-version` | 全部当前模型证据都只属于旧 `specVersion` | model |
| 11 | `partial` | 当前 `specVersion` 证据不完整（含部分模型完整、部分不完整） | model |
| 12 | `evaluated-pass` | 证据完整且所有有数据条目 pass | model |
| 13 | `evaluated-fail` | 证据完整且存在非 pass | model |
| 14 | `unknown` | 不变量被破坏（如 manifest 引用不存在的 run） | model |

`locked-live` / `authored-missing` / `authored-invalid` / `locked-stale` / `marker-malformed` / `rule-changed` / `legacy-no-marker` / `fresh` / `ready` 是 rule 级状态；其余按 `(rule, model)` 计算。

“无证据”指四个产物目录没有模型子目录，且两份 manifest 不存在；`understanding/runs` 根层的 `contexts.json` / `fact-*.json` 不算证据。

### 3.3 rule 级聚合

1. 任一 rule 级状态命中 → 直接采用；
2. 证据存在时，按模型计算状态：
   - 任一 model `evaluated-fail` → `evaluated-fail`；
   - 否则任一 model 处于 `partial` / `stale-version` → `partial`；
   - 否则所有有数据的 model 都是 `evaluated-pass` → `evaluated-pass`；
   - 否则 `unknown`；
3. 证据不存在 → 由标记分支给出 `fresh` / `ready` / `legacy-no-marker` / `rule-changed`，**不再折成 `partial`**。

报告状态是独立字段，不参与上述聚合：

| 报告状态 | 条件 |
|---|---|
| `missing` | 无 `<stamp>-<rule>-four-dim/` |
| `stale` | 目录存在，但 mtime 早于证据 mtime，或某个完整 model 没有报告文件 |
| `current` | 目录存在且不早于证据 |
| `n/a` | 完全无证据；报告不构成过期判断 |

优先级：完全无证据时 `report.state` 一律 `n/a`，即使存在旧报告目录也不改判 `missing/stale/current`。

## 4 状态转移

| 当前状态 | 触发 | 动作 | 下一状态 |
|---|---|---|---|
| `fresh` | 初始化标记 | `rule-clean --if-rule-changed --yes` | `ready` |
| `ready` | 完成测量与 judge | record/judge | `evaluated-pass` 或 `evaluated-fail` |
| `rule-changed` | 清理并重测 | `rule-clean --if-rule-changed --yes` + 全量 | `ready` → `evaluated-*` |
| `legacy-no-marker` | 同上（先 dry-run） | 清理/迁移 + 全量 | `ready` → `evaluated-*` |
| `stale-version` | 升 `specVersion` 后重测 | 全量当前版本 | `ready` → `evaluated-*` |
| `partial` | 补缺失项 | 定点 record/replay/judge | `evaluated-*` |
| `evaluated-fail` | 修失败项 | 定点重跑 | `evaluated-pass` 或仍 `evaluated-fail` |
| `evaluated-pass` | 报告过期 | `rule-report` | `evaluated-pass` + `report=current` |
| `locked-live` | 锁释放 | 重新扫描 | 原状态 |
| `locked-stale` | 删僵死锁 | 删锁 | 原状态 |

## 5 “证据完整”的硬判据

### 5.1 理解度（rule, model, specVersion）

- `understanding/manifest.json` 存在且是 byModel 结构；
- `questions.json` 中所有非 `manifest.skipped` 的题，都有 `questions.<qid>.models[model]`；
- 条目 `status` 非空；
- 非 `out-of-spec` 条目 `runIds.length === 3`，且每个 run 文件存在；
- 这些 run 的 `specVersion` 等于当前 `manifest.version`；
- 若 manifest 引用的 run 文件不存在 → `unknown`（不变量破坏），不是 `partial`；若只是 `runIds` 不足 3 份且引用文件都存在 → `partial`。

### 5.2 执行度（rule, model, specVersion）

- `execution/manifest.json` 存在且是 byModel 结构；
- `tasks.json` 中每个任务都有 `tasks.<tid>.models[model]`；
- 非 `out-of-spec` 任务 `runs.length === 3`，每份 run 有 3 份复述、3 个稳定性 verdict；
- `firstPass` / `submissionCount` 已派生；
- 这些 run 的 `specVersion` 等于当前 `tasks.version`。

### 5.3 判定

- `pass`：所有有数据条目都 pass（`out-of-spec` 不计）；
- `fail`：任一非 pass；
- `partial`：证据不完整但引用完整；
- `unknown`：不变量破坏（如 manifest 引用不存在的 run）。

### 5.4 manifest 最小字段路径

理解度：

```
questions.<qid>.models[model] = { status, runIds[], statusEvidence{}, attempts, reasons[] }
```

执行度：

```
tasks.<tid>.models[model] = {
  status, runIds[],
  runs: [{ runId, replays: [R1,R2,R3], selfErrors[], replayErrors[], mismatches[], machine: { items }, consistent, passed }],
  stability: { variants[], verdicts[], valid, determinismOnly },
  firstPass, submissionCount, reasons[]
}
```

缺这些字段按 §5.1/§5.2 判 `partial`；引用的 run 文件不存在判 `unknown`。

## 6 计时模型

| 粒度 | 落点 | 用途 |
|---|---|---|
| 单份 run | `duration_ms` | 执行性能 p50/p99 |
| 单 rule × model 轮次 | `execution/round-meta.json` 的 `models[model].durationMs` | 单 rule 端到端 |
| 多 rule 会话 | `session.json` 的 `rules[]` | 每条 rule × model 的墙钟起止、并发重叠 |

`session.json` 结构：

```json
{
  "sessionId": "20261123153000",
  "startedAt": "<ISO>",
  "rules": [
    {
      "rule": "evidence-before-conclusion",
      "model": "DeepSeek-V4.1-Flash",
      "specVersion": "v14",
      "startedAt": "<ISO>",
      "finishedAt": "<ISO>",
      "status": "pass",
      "report": "docs/reports/evaluation/rule/<stamp>-<rule>-four-dim/"
    }
  ]
}
```

约束：

- 同一 `(sessionId, rule, model)` 只允许一条记录；
- `begin` 必须能匹配到未结束的 `begin` 由 `end` 关闭；
- 会话目录前缀 = sessionId（缺省 `YYYYMMDDHHmmss`，本地时区）；同一时刻不同会话不得共用目录；
- 账本损坏时 `rule-eval-session list` 输出 `session-invalid` 并退出码 2；`status` 不读会话账本。 
- `begin/end` 写账本前先获取 `tmp/rule-eval-locks/<session>.session.lock`，写临时文件后 rename，再释放；并发 `end` 不得丢记录。 

## 7 并发与锁

| 场景 | 预期 |
|---|---|
| 不同 rule 同时 `begin` | 都成功；数据目录、锁、报告互不影响 |
| 同 rule 同时 `begin` | 第二个退出码 `2`，提示锁持有者与 startedAt |
| 锁 pid 已死或超过 TTL | `status` 报 `locked-stale`；`begin` 警告并替换 |
| 同 rule 不同 model 并行 | **禁止**：两份 manifest 是 rule 级共享文件，读改写会互相覆盖 |
| 同 rule 同时出报告 | **禁止**：报告目录可能被并发写 |
| 不同 rule 共用 `tmp/checklist-cache` | 允许：缓存按规则正文 hash 命名，索引按 rule 名（[rule-exec.mjs:601](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L601)） |

锁文件：

```json
{ "lockId": "20261123153000:evidence-before-conclusion:DeepSeek-V4.1-Flash", "pid": 1234, "startedAt": "<ISO>", "model": "...", "session": "20261123153000" }
```

- 归属键是 `lockId`（`session:rule:model`），不是 pid；pid 只用于僵死判定。
- `end` 必须匹配 `lockId`；不匹配退出码 2，不删锁。
- 僵死判定：`process.kill(pid, 0)` 抛 `ESRCH`，或 `startedAt` 超过 TTL（缺省 120 分钟）。`EPERM` 视为活进程。
- 会话账本锁 `tmp/rule-eval-locks/<session>.session.lock` 同 TTL 120 分钟；pid 死或超时视为僵死，警告后替换。
- 同一 rule 不论 model 是否相同，只允许一把锁；不同 rule 可各持一把。

## 8 可观察的验收判据

| 编号 | 判据 | 验证方式 |
|---|---|---|
| AC1 | 配置齐、无标记、无证据 → `state=fresh`，`next` 首条是 `--if-rule-changed` | 夹具跑 `rule-eval-status --rule demo` |
| AC2 | 标记 hash 与当前规则不符 → `state=rule-changed` | 改规则正文后扫描 |
| AC3 | 无标记但有证据 → `state=legacy-no-marker` | 删标记保留 runs |
| AC4 | 标记匹配、无证据 → `state=ready` | 写匹配标记并清空证据 |
| AC5 | 一条 rule 两个 model：一个完整、一个缺 → `partial`，`models[]` 分别标注 | 夹具 |
| AC6 | 证据完整且 all pass → `evaluated-pass`，`next` 只含 status/report | 夹具 |
| AC7 | 证据完整但有 fail → `evaluated-fail`，`next[0]` 为 status，后续项含定点重跑 | 夹具 |
| AC8 | 全部当前模型证据只属旧 `specVersion` → `stale-version`；混合新旧 → `partial` | 改 tasks.version |
| AC9 | 配置缺失 / 未签名 → `authored-missing` / `authored-invalid` | 删 questions / 改 signer |
| AC10 | 标记 JSON 坏 → `marker-malformed`，不崩 | 写坏 JSON |
| AC11 | `--rules a,b` 两条 rule 输出互不串 | 两份夹具 |
| AC12 | status 只读：运行前后文件清单与 mtime 不变 | 树指纹前后比较 |
| AC13 | 同 rule 二次 `begin` → 退出码 2；不同 rule 同时 `begin` 均成功 | 锁夹具 |
| AC14 | 僵死锁（死 pid / 超 TTL）→ `locked-stale`；`begin` 替换 | 写旧锁 |
| AC15 | `begin/end` 写 `session.json` 的 start/end/status/report；`list` 可读 | 会话夹具 |
| AC16 | 报告缺失/过期/最新/无证据 → `missing` / `stale` / `current` / `n/a` | 改报告 mtime |
| AC17 | SKILL 第 0 步绑定 status；多 rule 段绑定 session | 对 SKILL.md 做字符串断言 |
| AC18 | 会话账本含每条 rule × model 的墙钟；`round-meta` 保持原样 | 夹具 |
| AC19 | 不同 rule 报告目录、锁文件、证据目录互不覆盖 | 两条 rule 夹具 |
| AC20 | 共享缓存按规则内容/rule 标识隔离；`checklist-cache` 键由规则正文 hash 派生、索引按 rule 名；同名 runId 不串账 | 检索共享缓存实现 |
| AC21 | `--root` 对 status/session 生效；夹具只写 `tmp/tc-*`（用真数据树指纹 + `git status` 间接证明） | 夹具 + 真数据指纹 |
| AC22 | `end` 的 `--status` 非法、`lockId` 不匹配 → 退出码 2，账本与锁不变 | 会话夹具 |
| AC23 | 同会话两条 rule 并发 `end` → 两条记录都保留 | 并发夹具 |
| AC24 | `session list` 遇坏账本 → `session-invalid` + 退出码 2 | 写坏 session.json |
| AC25 | `--rule` 与 `--rules` 同给 / `--rules` 空项 → 退出码 2；逗号空格 trim、去重保序 | CLI 夹具 |
| AC26 | 无证据且无 round-meta/manifest 模型来源 → `models=[]` | fresh 夹具 |

### 8.1 `next` 首条模板

| 状态 | `next[0]` |
|---|---|
| `authored-missing` / `authored-invalid` | `# 先补配置：<missing 相对路径列表>` |
| `locked-live` / `locked-stale` | `# 锁：<lockId>；等待或清理` |
| `marker-malformed` | `# 修/删 rule-hash.json：<path>` |
| `rule-changed` / `legacy-no-marker` | `node scripts/rule-clean.mjs --rule <id> --if-rule-changed` |
| `fresh` | `node scripts/rule-clean.mjs --rule <id> --if-rule-changed` |
| `ready` | `node scripts/rule-questions.mjs leaves --rule <id>` |
| `stale-version` / `partial` | `node scripts/rule-run.mjs status --rule <id>`（执行度缺失时用 `rule-exec status`） |
| `evaluated-fail` | `node scripts/rule-run.mjs status --rule <id>`；后续项含定点重跑命令 |
| `evaluated-pass` | `node scripts/rule-report.mjs --rule <id>` |
| `unknown` | `# 人工排查：<不变量>` |

`next` 的后续项可由实现补充；测试只对 `next[0]` 与 `missing[]` 做可解析断言，不要求全文逐字。

## 9 失败面与边界

| 情况 | 期望 |
|---|---|
| rule 数据目录不存在 | 退出码 2，`next` 提示先建配置 |
| `--rules` 为空 / 含空项 | 退出码 2；重复项去重保序，不报错 |
| JSON 文件不可解析 | 对应 rule 状态 `authored-invalid` 或 `unknown`，不崩溃 |
| 报告目录存在但为空 | `report=stale`（缺报告文件） |
| 锁文件坏 | `locked-stale`，`begin` 警告后替换 |
| 会话账本坏 | `session-invalid`，不猜 |
| 同会话重复 begin | 退出码 2 |
| end 找不到 begin | 退出码 2，不写 |
| 锁不属于当前 `lockId` | `end` 退出码 2，不删 |
| `end` 的 `--status` 非法 | 退出码 2，不写账本 |
| 同会话两条 rule 并发 `end` | 会话锁串行，两条记录都保留 |
| `--rule` 与 `--rules` 同给 | 退出码 2；`--rules` 内部空项同样退出 2 |
| 完全无证据且无模型来源 | `models=[]`，报告状态 `n/a` |
| 未知 rule（含大小写不符） | 退出码 2，stderr/结构化错误固定 `unknown rule: <id>` |
| Windows `process.kill(pid,0)` 返回 `EPERM` | 视为活锁（代码审查项，不做机械夹具） |
| 同 rule 同时出报告 | 代码审查项；由 rule 锁阻止，不做并发夹具 |
| 多 rule 并发写 `current.json` | 不在本 spec 自动处理；批处理应串行登记（见 A6） |
| mtime 因 git checkout 变化 | 报告 `stale` 可能误报；提供 `--report-staleness existence` 选项（见 A4） |

## 10 依赖与风险

| 编号 | 风险 | 处置 |
|---|---|---|
| R1 | 完整判据与 judge 口径漂移 | 完整性判据单源写在 status 脚本，测试锁定；judge 改动时同步 |
| R2 | mtime 判定在 git 操作后误报 | 提供 existence 模式；默认 mtime，报告输出判定依据 |
| R3 | PID 复用导致僵死锁误判 | TTL + pid + startedAt；TTL 内不替换活锁 |
| R4 | 多 rule 同时写会话账本 | 账本写入加单写者锁或原子合并 |
| R5 | 状态探针变慢 | 只读文件元数据；不递归读取所有 run 内容，只读 manifest 与目录计数 |
| R6 | 探针与 SKILL 命令漂移 | SKILL 只调用 `$STATUS` / `$SESSION`，不手抄状态表 |

## 11 显式假设

| 编号 | 假设 | 来源 |
|---|---|---|
| A1 | 新脚本命名 `scripts/rule-eval-status.mjs`、`scripts/rule-eval-session.mjs` | 与 skill 同名，便于 `$STATUS` / `$SESSION` |
| A2 | 会话账本落 `docs/reports/evaluation/rule/<stamp>-batch/session.json` | 与报告同区，便于审计 |
| A3 | rule 锁落 `tmp/rule-eval-locks/<rule>.lock`，TTL 120 分钟 | `tmp/` 已在 `.gitignore`（[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)「`tmp/`」） |
| A4 | 报告过期默认按证据树最大 mtime；`--report-staleness existence` 关闭 mtime 判定 | mtime 在 git checkout 后不可靠 |
| A5 | testcase 文件名用仓库既有 `<主题>-design-testcase.md`，不用裸 `testcase.md` | `npm run doc:name` 要求日期前缀 |
| A6 | 多 rule 的 `current.json` 登记由编排者串行执行；status 不改它 | 单文件清单，并发写会冲突 |
| A7 | 锁粒度是 rule 级，不是 model 级 | manifest 是 rule 级共享文件 |
| A8 | status 只读，不自动清理；清理仍由 `rule-clean --if-rule-changed` 执行 | 与现有 skill 第 0 步一致 |
| A9 | 锁归属用 `lockId = session:rule:model`；pid 只做僵死检测 | begin/end 是两次短进程 CLI，pid 不能跨进程归属 |
| A10 | 会话账本写串行锁为 `tmp/rule-eval-locks/<session>.session.lock` | 避免并发 end 丢记录 |
| A11 | `models[]` 来源 = manifest 模型键 ∪ round-meta ∪ 产物目录模型子目录；无来源为空数组 | 无证据时也要有稳定输出 |
| A12 | 无证据时 `report.state = n/a`，不判 missing/stale/current | 无证据不构成报告过期 |
| A13 | `next[0]` 按 §8.1 模板冻结；后续项不保证逐字 | 兼顾可测试与实现自由 |

## 12 依据锚汇总

| 主题 | 锚 |
|---|---|
| 按 rule 分目录 | [rule-run.mjs:37](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L37)、[rule-exec.mjs:52](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L52) |
| 按 rule 计时 | [rule-exec.mjs:1512](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1512) |
| 按 rule 报告 | [rule-report.mjs:479](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L479) |
| rule 级 manifest | [rule-run.mjs:418](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L418)、[rule-exec.mjs:955](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L955) |
| runId 形态 | [rule-run.mjs:97](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L97)、[rule-exec.mjs:367](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L367) |
| 清单缓存索引 | [rule-exec.mjs:601](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L601) |
| SKILL 单 rule 现状 | [SKILL.md:45](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L45)、[SKILL.md:52](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L52) |
| `tmp/` 已忽略 | [.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)「`tmp/`」 |
