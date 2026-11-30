# 出口签字账：模型与渲染统一（M6 句式层与收口）

> 实例路径：`docs/devworkflows/20261130120000-model-render-unification/gate-record.md`；格式源 `skills/dev-workflow/references/gate-record-template.md`。
> 承载改动：M6 句式节点与连接词枚举、字段去散文（`objective` / `landing` / `scope` / `refs`）、布局组件化、基线变更说明门、故障注入。
> spec = `docs/superpowers/specs/2026-11-30-model-render-unification-design.md`；plan = `docs/superpowers/plans/2026-11-30-model-render-unification-m6.md`。
> 状态：各段待签；本表按模板保留真实行，不预填结论。

## 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | 范围：rule / agent 模型值与句子承载形态统一，句式由 `Clause` 结构渲染；索引与注册机不在本轮（依赖 M0–M5）；不改角色字段语义；输出变化必须与基线重签、变更说明同批 | `docs/superpowers/specs/2026-11-30-model-render-unification-design.md`；`docs/superpowers/plans/2026-11-30-model-render-unification-m6.md` | 主 agent | 用户 | 待签 —— 范围已核，待用户确认 |
| ② | spec 与 testcase 同目录且在位；plan 覆盖 Task 1–8；testcase 含负例与 M0–M6 出口；M6 句式 schema 落 §13 | `docs/superpowers/specs/2026-11-30-model-render-unification-design-testcase.md`；`docs/superpowers/plans/2026-11-30-model-render-unification-m6.md` | 主 agent | 审计（reviewer-audit） | 待签 —— 待审计核绑定与覆盖对位 |
| ③ | Task 1–4 模块与迁移落地（clause 模块 / 校验 / rule 接入 / agent parts）；Task 5 批 1–4 字段结构化（objective / landing / scope / refs）；Task 6 布局改 `tableLines` 组件并收紧豁免；`npm run check` 全绿 | `npm run check` 末行 `check 全部通过`；`node scripts/common/checks/check-markdown-generation.mjs` 首行 `markdown-generation ok`；`src/docgen/models/agents/render/sections.ts:532` | 主 agent | 审计（reviewer-audit） | 待签 —— 待审计核字段映射与豁免收紧 |
| ④ | 故障注入五类全红并复原回绿：rule 未注册算子、agent 未注册算子、agent 未知键、整句 label、基线变更无说明；注入期间修复六处缺陷（渲染期 TypeError 埋 finding、错误码未登记、根因码被压平、未知算子代号泄进产物、`boundary`/`never` 未登记键） | `npm run check` 末行 `check 全部通过`；`node scripts/common/checks/check-baseline-note.mjs` 首行 `baseline-note ok`；`src/docgen/infra/gate.ts:41` | 主 agent | sdet | 待签 —— 注入证据见下方台账，待 sdet 复核 |
| ⑤ | 验收：五类注入红档均为 exit 1 且点名错误码；复原后 `npm run check` 与 `npm run typecheck` 全绿；未实现的三类（悬空定义 / 手改索引 / 技能复制）不带病放行，记为依赖 M0–M5 | `npm run check` 末行 `check 全部通过`；`npm run typecheck` exit 0；`src/docgen/builders/cli/exitCodes.ts:20` | 主 agent | 用户 | 待签 —— 待用户验收 |

## 故障注入台账（M6 / Task 8）

| 类 | 注入点（文件 + 键） | 观测命令 | 注入后（exit / 码） | 复原后 | 缺前置 |
|---|---|---|---|---|---|
| rule 未注册算子 | `data/docgen/models/rules/jsons/observable-criteria/index.json` 的 `assert[0].op` → `ghost` | `node src/docgen/builders/cli.ts generate --kind rule --check` | exit 1 / `UNKNOWN_OPERATOR: assert[0].op 未注册 → "ghost"` | exit 0（`baseline 19/19`） | — |
| agent 未注册算子 | `data/docgen/models/agents/jsons/senior-sdet/index.json` 的 `checkCriteria.sdet.input-space.observable[0].op` → `notAnOp` | `node src/docgen/builders/cli.ts generate --kind agent --check` | exit 1 / `UNKNOWN_OPERATOR: senior-sdet: unknownOp=...notAnOp` | exit 0（`baseline 19/19`） | — |
| agent 未知键 | `data/docgen/models/agents/jsons/senior-sdet/index.json` 顶层加 `"__mru_fault_key": 1` | `node src/docgen/builders/cli.ts generate --kind agent --check` | exit 1 / `UNKNOWN_KEY: senior-sdet: unknownKey=__mru_fault_key` | exit 0（`baseline 19/19`） | — |
| 整句 | `data/docgen/models/rules/jsons/observable-criteria/index.json` 的 `assert[0].label` 改为整句 | `node src/docgen/builders/cli.ts generate --kind rule --check` | exit 1 / `PROSE_VALUE: assert[0] label 是整句（20 字符）` | exit 0（`baseline 19/19`） | — |
| 基线变更无说明 | `data/docgen/models/rules/jsons/observable-criteria/_baseline.json` 的 `rule.sha256` 置零 | `node scripts/common/checks/check-baseline-note.mjs` | exit 1 / `BASELINE_NO_NOTE:observable-criteria` | exit 0（`baseline-note ok（23 份 baseline / 0 份有变更）`） | — |
| 悬空定义 | 未注入（无 `DEF_DANGLING` 检测器） | — | — | — | M4 定义四条门未落地 |
| 手改索引 | 未注入（无 `INDEX_STALE` / `INDEX_MISSING` 检测器） | — | — | — | M2 索引引擎未落地 |
| 技能复制判据 | 未注入（无 `SKILL_COPY` 检测器） | — | — | — | M5 复制检测未落地 |

## 注入期修复的缺陷

| 缺陷 | 现症 | 修法 | 落点 |
|---|---|---|---|
| 未知算子在渲染期抛 TypeError | `rules:gate` exit 2，finding 被埋 | 模型校验已红时跳过产物比对与领域检查 | `src/docgen/infra/gate.ts:41` |
| 基线比对先于校验 | `verifyModel` 渲染崩，`UNKNOWN_OPERATOR` 无法报出 | 校验 finding 非空时不跑基线比对 | `src/docgen/infra/verify.ts:84` |
| `--check` 不做模型校验 | `rules:check` / `agents:check` 对未知算子 exit 0 或 2 | `--check` 先跑 `runGate` / `collectAgentFindings` | `src/docgen/builders/cli.ts:117` |
| 根因码被压成泛化码 | `UNKNOWN_OPERATOR` 与 `UNKNOWN_KEY` 都被改写成 `ModelVerify` | 保留 finding 自带 code，并优先报具体码 | `src/docgen/builders/cli.ts:323` |
| 错误码未登记 | `exitCodeFor` 抛「未知错误码」→ exit 2 | 登记 `UNKNOWN_OPERATOR` / `UNKNOWN_KEY` / `PROSE_VALUE` / `ModelVerify` 为 exit 1 | `src/docgen/builders/cli/exitCodes.ts:20` |
| 未注册算子代号泄进产物 | `renderObs` 回退成 `o.op`，`notAnOp` 写进 preview | 未知算子渲染空串，代号只由校验层报 | `src/docgen/models/agents/render/sections.ts:382` |
| `boundary` / `never` 未登记键 | 18 席里 12 席 `boundary`、speaker `never` 会被误判未知键 | 补登记两键（形态由领域校验判） | `src/docgen/models/agents/types/base.ts:114` |
