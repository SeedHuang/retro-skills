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
| ④ | 故障注入 13 类全红并复原回绿：rule / agent 未注册算子、agent 未知键、整句 label、基线变更无说明、悬空定义、手改索引、技能复制判据、未知类型、未知节点、产物差集、豁免过期、豁免缺件；注入期间修复 8 处缺陷（渲染期 TypeError 埋 finding、基线比对先于校验、`--check` 不校验、根因码被压平、gate 不排序、错误码未登记、算子代号泄进产物、`boundary`/`never` 未登记键） | `npm run check` 末行 `check 全部通过`；`node scripts/common/checks/check-model-values.mjs` 首行 `check-model-values ok（23 个模型 / 定义 0 条 / 产物 19 件）`；台账 L33–L45 注入 / L51–L58 缺陷；`src/docgen/infra/gate.ts:40` | 主 agent | sdet | 待签 —— 注入证据见下方台账，待 sdet 复核 |
| ③@M1-M5 | M1–M5 六件落地：算子注册表（`shared/operators.ts`）、未知算子硬失败（rule `judge` 抛码 / agent `assertKnownOps`）、索引引擎（operator+model+cli 三家族 + 三方差集）、未知键与值形态（`check:model`）、定义四条门（`shared/definitions.ts`）、技能单一来源（`check:skills`）；每件输出不变 | `npm run index:check` 首行 `index ok（3 个家族 / 61 条）`；`npm run check:model` 首行 `check-model-values ok（23 个模型 / 定义 0 条）`；`npm run check` 末行 `check 全部通过`；M0 哈希 19/19 一致 | 主 agent | 审计（reviewer-audit） | 待签 —— 待审计核输出不变与判据对位 |
| ⑤ | 验收：13 类注入红档均为 exit 1 且首行点名错误码；复原后 `npm run check` 与 `npm run typecheck` 全绿；原记为依赖 M0–M5 的三类（悬空定义 / 手改索引 / 技能复制）已实现并纳入注入台账；17 个契约错误码统一 exit 1 | `npm run check` 末行 `check 全部通过`；`npm run typecheck` exit 0；`npm run index:check` 首行 `index ok（3 个家族 / 61 条）`；`src/docgen/builders/cli/exitCodes.ts:20-28` | 主 agent | 用户 | 待签 —— 待用户验收 |

## M0 基线冻结（Task 1）

| 项 | 内容 |
|---|---|
| 哈希文件 | `docs/devworkflows/20261130120000-model-render-unification/baseline-hashes.json`（19 条：18 agent + 1 rule） |
| 记录方式 | 对 `output/agents/*.md` 与 `output/rules/*.md` 逐份 `Get-FileHash -Algorithm SHA256` |
| 复验命令 | `npm run agents:baseline:check` / `npm run rules:baseline:check` / `npm run check` |
| 结果 | `npm run check` 末行 `check 全部通过`；`# tests 1489` / `# fail 0` |
| 用途 | M1–M5 各任务用它证明「结构改造不改变输出」；变更即需在下方台账写说明 |

## 故障注入台账（M6 / Task 8）

| 类 | 注入点（文件 + 键） | 观测命令 | 注入后（exit / 码） | 复原后 | 缺前置 |
|---|---|---|---|---|---|
| rule 未注册算子 | `data/docgen/models/rules/jsons/observable-criteria/index.json` 的 `assert[0].op` → `ghost` | `node src/docgen/builders/cli.ts generate --kind rule --check` | exit 1 / `UNKNOWN_OPERATOR: assert[0].op 未注册 → "ghost"` | exit 0（`baseline 19/19`） | — |
| agent 未注册算子 | `data/docgen/models/agents/jsons/senior-sdet/index.json` 的 `checkCriteria.sdet.input-space.observable[0].op` → `notAnOp` | `node src/docgen/builders/cli.ts generate --kind agent --check` | exit 1 / `UNKNOWN_OPERATOR: senior-sdet: unknownOp=...notAnOp` | exit 0（`baseline 19/19`） | — |
| agent 未知键 | `data/docgen/models/agents/jsons/senior-sdet/index.json` 顶层加 `"__mru_fault_key": 1` | `node src/docgen/builders/cli.ts generate --kind agent --check` | exit 1 / `UNKNOWN_KEY: senior-sdet: unknownKey=__mru_fault_key` | exit 0（`baseline 19/19`） | — |
| 整句 | `data/docgen/models/rules/jsons/observable-criteria/index.json` 的 `assert[0].label` 改为整句 | `node src/docgen/builders/cli.ts generate --kind rule --check` | exit 1 / `PROSE_VALUE: assert[0] label 是整句（20 字符）` | exit 0（`baseline 19/19`） | — |
| 基线变更无说明 | `data/docgen/models/rules/jsons/observable-criteria/_baseline.json` 的 `rule.sha256` 置零 | `node scripts/common/checks/check-baseline-note.mjs` | exit 1 / `BASELINE_NO_NOTE:observable-criteria` | exit 0（`baseline-note ok（23 份 baseline / 0 份有变更）`） | — |
| 悬空定义 | `data/docgen/models/rules/jsons/observable-criteria/index.json` 的 `assert[0].gloss[0].ref` → `common.ghost` | `node scripts/common/checks/check-model-values.mjs` | exit 1 / `DEF_DANGLING:common.ghost` | exit 0（`check-model-values ok（23 个模型 / 定义 0 条）`） | — |
| 手改索引 | `output/registry/index.json` 的 `"id": "eq"` → `"neq"` | `node scripts/common/tools/registry-index.mjs --check` | exit 1 / `INDEX_STALE:.../output/registry/index.json` | exit 0（`index ok（3 个家族 / 61 条）`） | — |
| 技能复制判据 | `skills/rule-modeling/SKILL.md` 末尾追加 gate.md 的 3 行判据表 | `node scripts/common/checks/check-skill-single-source.mjs` | exit 1 / `SKILL_COPY:spec-testcase-gate/references/gate.md` | exit 0（`check-skill-single-source ok（55 个技能文件）`） | — |
| 未知类型 | `data/docgen/models/agents/jsons/reviewer-audit/index.json` 的 `modelType` → `Bogus` | `node scripts/common/checks/check-model-values.mjs` | exit 1 / `UNKNOWN_TYPE:Bogus` | exit 0（`check-model-values ok（23 个模型 / 定义 0 条 / 产物 19 件）`） | — |
| 未知节点 | `data/docgen/models/rules/jsons/observable-criteria/index.json` 的 `when` 加 `"nope": 1` | `node scripts/common/checks/check-model-values.mjs` | exit 1 / `UNKNOWN_NODE:when.nope:nope` | exit 0（同上） | — |
| 产物差集 | `output/rules/ghost.md` 多一件（无对应模型） | `node scripts/common/checks/check-model-values.mjs` | exit 1 / `OUTPUT_MISMATCH:ghost` | exit 0（同上） | — |
| 豁免过期 | `data/docgen/registry/waivers.json` 加一条 `expiresAt: 2000-01-01` | `node scripts/common/checks/check-waivers.mjs` | exit 1 / `WAIVER_EXPIRED:UNKNOWN_KEY:a（2000-01-01）` | exit 0（`check-waivers ok（0 条豁免 / 0 过期）`） | — |
| 豁免缺件 | 同上，条目去掉 `owner` | `node scripts/common/checks/check-waivers.mjs` | exit 1 / `WAIVER_INCOMPLETE:X（缺 owner）` | exit 0（同上） | — |

## 注入期修复的缺陷

| 缺陷 | 现症 | 修法 | 落点 |
|---|---|---|---|
| 未知算子在渲染期抛 TypeError | `rules:gate` exit 2，finding 被埋 | 模型校验已红时跳过产物比对与领域检查 | `src/docgen/infra/gate.ts:41` |
| 基线比对先于校验 | `verifyModel` 渲染崩，`UNKNOWN_OPERATOR` 无法报出 | 校验 finding 非空时不跑基线比对 | `src/docgen/infra/verify.ts:84` |
| `--check` 不做模型校验 | `rules:check` / `agents:check` 对未知算子 exit 0 或 2 | `--check` 先跑 `runGate` / `collectAgentFindings` | `src/docgen/builders/cli.ts:117` |
| 根因码被压成泛化码 | `UNKNOWN_OPERATOR` 与 `UNKNOWN_KEY` 都被改写成 `ModelVerify` | 保留 finding 自带 code | `src/docgen/builders/cli.ts:338` |
| gate 只报首条 finding 不排序 | 注入未知算子时 `agents:gate` 报 `ModelVerify: ... actionBad=...`，根因码被泛化码挤到后面 | `pickReportedFinding`：根因码（`UNKNOWN_OPERATOR` / `UNKNOWN_KEY` / `PROSE_VALUE`）优先，无根因码才退回首条 | `src/docgen/builders/cli.ts:294` |
| 错误码未登记 | `exitCodeFor` 抛「未知错误码」→ exit 2 | 登记 `UNKNOWN_OPERATOR` / `UNKNOWN_KEY` / `PROSE_VALUE` / `ModelVerify` 为 exit 1 | `src/docgen/builders/cli/exitCodes.ts:20` |
| 未注册算子代号泄进产物 | `renderObs` 回退成 `o.op`，`notAnOp` 写进 preview | 未知算子渲染空串，代号只由校验层报 | `src/docgen/models/agents/render/sections.ts:382` |
| `boundary` / `never` 未登记键 | 18 席里 12 席 `boundary`、speaker `never` 会被误判未知键 | 补登记两键（形态由领域校验判） | `src/docgen/models/agents/types/base.ts:114` |
