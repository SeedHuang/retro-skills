# 提交留痕与一次通过判定（实现方案 / spec）

> 状态：定稿 v1（2026-11-17 与用户逐条收敛后签署）；作者：主 agent（glm-5.3-flash）
> 范围：执行侧评测的提交留痕数据结构、一次通过判定门、`firstPass` 派生、一致性守卫。
> 非目标：执行度五项计分（见 §7，另立实现）；理解力侧留痕（见 §6，明确不做）；既有机器项判据语义（零改动）。

## 0 背景与问题

2026-11-17 全量重考（复盘见 `docs/after/20261117195000-rule-eval-glm-full-reexam-retrospective.md`）暴露三类账外事实：

1. 执行者被机检打回的草稿在录入前丢弃，账上只剩幸存者——「一次通过」在现有账本上恒为真，指标失效（幸存者偏差）。
2. 返工过程只能靠会话记录考古还原，不可复核。
3. 机检时机后置（judge / `npm run check` 才暴露），每暴露一次即一轮「败因→返工→重判」串行循环。

本 spec 把「返工」从账外移进账内，并以此支撑一次通过判定门。

## 1 口径上下文（已与用户收敛）

- 四维更名：理解力→**理解度**；执行力→**执行度**；token 消耗→token 成本；执行性能不变。
- 两维刻度同构——「要求清单逐条落实的比例」，分母各自是要求清单：
  - **执行度** = 通过项 / 应做项 × 100%。分母 = 5 项机检件（①义务覆盖 ②事实为真 ③第三方可核查（复述）④稳定性 ⑤自证一致）；na 项剔出分母。
  - **理解度** = 过叶数 / 适用叶数 × 100%。分母 = 判据叶子（17 个，leaves.json）；叶过 ⇔ 覆盖该叶的每道适用题，3 份独立作答归一化后全部与签核键一致。题是叶子的探针（一叶可多题冗余）。
  - 两维放行线均 **100%**。
- 机制件一律是**前置门，不进分数**（坏了红牌不出分，完好时分数纯由考生侧表现决定）：执行侧 = 一次通过门、na 剔分母；理解侧 = 签核有效、零追问、attempts 预算内。粒度差异（5 项 vs 17 叶）只是刻度粗细，语义同构。
- 「真」的操作定义（用户口径）：**做到我说的全部 = 真 = 合格**；要求本身错 → 改要求（规则），升版本重考。
- **一次通过判定门**（本 spec 落地）：第 1 次提交即通过全部适用机检 = 合格；第 2 次及以后才通过 = **不合格**（最终答案质量不影响判定）。提交次数照记，仅作诊断归因，不折算分数。

## 2 数据结构

### 2.1 目录（与 runs 平行；runs 保持纯合格证据）

```text
tools/docgen/models/rules/jsons/<rule>/execution/
├── runs/<日期>-<specVersion>/<model>/<runId>.json           ← 现状不变，只放 accepted
└── submissions/<日期>-<specVersion>/<model>/                 ← 完整提交账（成功 + 被拒）
    ├── T01-E2-01.json    ← 第 1 次提交，rejected
    └── T01-E2-02.json    ← 第 2 次提交，accepted（linkedRunId 指向 run）
```

### 2.2 提交记录字段（rejected 与 accepted 共用同一结构）

```json
{
  "submissionId": "T01-E2-01",
  "taskId": "T01",
  "executorId": "T01-E2",
  "attempt": 1,
  "modelId": "glm-5.3-flash",
  "specVersion": "v5",
  "outcome": "rejected",
  "gate": "precheck",
  "reasons": ["o1 锚形态不含「命令：…；输出首行：…」"],
  "answer": { "…": "与 run.answer 同构，原样快照" },
  "submittedAt": "2026-11-17T10:42:59Z",
  "linkedRunId": null
}
```

| 字段 | 约束 | 理由 |
|---|---|---|
| `submissionId` | `<taskId>-<executorId>-<序号>`；唯一键 | 一份提交一条账，与 run 双链对账 |
| `attempt` | 整数 ≥1，per (taskId, executorId) 递增 | **一次通过的判定依据**：accepted 且 attempt===1 ⇔ 合格 |
| `modelId` / `specVersion` | 落盘目录层级与字段一致 | 沿用 runs 的轮次+模型分层 |
| `outcome` | `rejected` / `accepted` | accepted = 照常写 run；rejected = 终止于此 |
| `gate` | `precheck` / `record` | 机检（validateExecAnswer）或入账校验打回；原因**复用校验器原文输出**，不另写第二份判定逻辑 |
| `reasons` | rejected 必填非空；accepted 必为 `[]` | 被拒可复现可归因 |
| `answer` | **原样快照，rejected 不得改写** | 证据完整性：同一答案喂同一机检必须出同样的红 |
| `submittedAt` | ISO 8601 UTC | 对账与耗时归因 |
| `linkedRunId` | accepted 必填指向 runId；rejected 恒 `null` | 双向链：run ↔ 提交史 |

## 3 机制变更

1. **record 内嵌 precheck，不新增命令**：`rule-exec record` 先跑 validateExecAnswer → 过 = 写 run + accepted 提交账；不过 = 只写 rejected 提交账，退出码 1。执行者工作流不变；机检时机从 judge 前移到提交（顺路落地复盘改进项 A/B 的机制前提）。
2. **一致性守卫**（进 `npm run check` 只读段）：每个 run 必能对到一个 accepted submission 且 accepted 数 = run 数，`linkedRunId` ↔ `submissionId` 双向闭合；对不上即红——堵「绕过留痕直接入账」。
3. **`firstPass` 派生，不手填**：manifest 任务级新增 `firstPass: true | false | unknown` 与 `submissionCount`，由 submissions 派生（accepted 中存在 attempt>1 ⇔ false）。报告 §4 增列。
4. **不追溯**：机制上线前已入账的 run 无提交史 → `firstPass: "unknown"` 并注明；下一轮评测起必填。与 specVersion 版本逻辑同构。

## 4 理解力侧不加留痕（明确不做）

理解力无「机检打回重写」环节：作答原文即证据，零追问门在题面层已管住；其返工发生在「改题重考」层，由 specVersion 版本化管理。留痕只加执行侧。

## 5 验收判据（可观察形态）

- `node scripts/rule-exec.mjs record --…`（机检必不过的答案）→ 退出码 1，`submissions/` 出现 rejected 记录，`runs/` 不新增文件。
- 同一答案改至全过 → `submissions/` 出现 accepted 记录（attempt=2）+ run 入账，manifest `firstPass=false`、`submissionCount=2`。
- `node scripts/check-exec-submissions.mjs`（新守卫）→ `exec-submissions ok（N run / N accepted）`；人为删一条 accepted → 红。
- `npm run check` 全绿。

## 6 边界与非目标

- rejected 提交记录**不参与**执行度五项计分与机器项判定（那些只认入账 run）；它只支撑一次通过判定与归因。
- 不改机器项判据语义、不改规则文本、不动理解力机制。
- 提交账与 run 同受「轮次+模型」分层与 specVersion 预算约束；rejected 不计入 attempts 预算（预算管「作答重考」，留痕管「提交历史」，两者分账）。

## 7 待办衔接

- 执行度五项计分（含 na 剔分母、放行线 100%）→ 另立实现（本 spec §1 已定口径，机制未落）。
- 报告 §4 增 `firstPass` / `submissionCount` 列 → 随本 spec 实现一起落。
