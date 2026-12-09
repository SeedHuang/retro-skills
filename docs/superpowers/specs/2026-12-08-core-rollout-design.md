# 可判层落地（core-rollout）—— 技术设计

> **设计档**：全量｜**N**：3（命中定级表全量①「同时动到 `src/docgen`、`scripts`、`skills`、`data/docgen/models` 里的多个位置」与全量③「改 `data/docgen/models/**` 或需要迁移 `docs/**` / `output/**`」，见 `skills/designing-testcase-first/references/tiers.md:10`）
> **来源 PRD**：`docs/prd/20261208171501-core-rollout/index.md`（已定稿 2026-12-08，下文简称 PRD）
> **来源研究稿**：`docs/research/20261206122747-json-schema-modeling-and-operators/index.md`（附 `core-rollout-design.md`、`skill-refactor-design.md`；只作推导与证据，不作判据来源）
> **Testcase**：`docs/superpowers/specs/2026-12-08-core-rollout-design-testcase.md`（与 spec 同目录，命名 = 本文件去 `.md` 加 `-testcase.md`）
> **状态**：草案｜**创建**：2026-12-08
> **退回重做记录**：无

## 1 结论与范围（结论先行）

本期按 PRD §3.1 的方案 A 落地「可判层」：先把每个槽写成六栏契约卡、把内容登记成词表 id，再把四个检查器（`slots` / `contracts` / `single-source` / `attribution`）与两个配套检查器（`vocab` / `skill-refs`）落 `scripts/common/checks/`，然后按 B0 → B0b → B1 → B2 → B3 / B3b / B3c / B3d → B4 → B5 的顺序改造 14 席（B0b 后）agent 模型与 5 张 rule 卡，最后把判据、清单与失败码回写三份 skill。

本 spec 的职责只有两件：把 PRD §4 的批次与 §5.2 的 V 项翻成**可执行的施工口径**（命令落点、数据形态、失败面、证据入库位置），以及把 testcase §7 列出的 14 条 P1 判据缺陷在 spec 层修掉。不做：改 PRD 一个字、改 testcase 的用例集合与场景（仅按本次评审授权改其 P1 验收口径）、改 `data/` `src/` `scripts/` `skills/` `output/` 任何一个字节、渲染引擎架构重写、skill 建模接入模型 JSON、LLM 自动改写文案。

**测什么 / 为什么**：测两件事——① 25 个验收判据行（22 个 V 号 V-1 … V-22，V-12 拆 a/b/c、V-13 拆 a/b 后共 25 行）在本仓当前形态下能否被机械复跑，且「改」与「没改」两态输出不同（这正是 PRD:257 `git diff output/` 与 PRD:266 的 `git diff --word-diff` 失能的地方，见 §4.2）；② 注入类负例（缺栏、反例不红、自由文本 id、两处不一致、结构字段进数据、展示字段未标 `display`、`MODEL_SEAT_DRIFT` 单侧漂移、越界改）会不会被判红。为什么必须这么测：本任务的门全部依赖检查器，而检查器在本任务里是**新写的**——不验「判据对注入判红」，等于用一把没校准的尺子量所有东西。

**测试用例文件**：`docs/superpowers/specs/2026-12-08-core-rollout-design-testcase.md`（73 条：21 正 / 27 负 / 25 边界）。本 spec 不内联用例，只给「每条 TC 对应的施工条款」（§2.1）与「判据命令」（§4）。

**基线口径（改前实测，命令见 §3.2）**：席 15 ／ `output/agents` 15 份 ／ `doGap` 6 处 ／ `scope` 15 席 ／ `joiner` / `lastJoiner` 4 席 ／ `manner` 0 ／ `shared.perspectives` 键 11、值带「视角」11 ／ `seatPrefix` 15 席、`category` 15 席、`landingLabel` 10 席 ／ rule 产物 1 份、义务句 2、定义句 2 ／ 六个检查器与 `vocab-approvals.jsonl`、`conclusions.md`、`examples.md` 均不存在。

## 2 R → testcase 承接表

> R 编号沿用 testcase §3（R1–R16），逐条列出承接的 TC（不写区间），技术落点全部指向本任务交付物。

| R 编号 | 需求一句话 | 承接的 testcase 用例 | 技术落点 |
|---|---|---|---|
| R1 | B0：契约卡 9 份（agent 4 + rule 5）、六栏无缺、正反例可跑；词表补词并入账 | TC-001, TC-002, TC-003, TC-004, TC-005, TC-006, TC-007, TC-008, TC-009 | `data/docgen/models/contracts/`（待建）、`data/docgen/models/vocab-approvals.jsonl`（待建）、`scripts/common/checks/check-contracts.mjs`（待建）、`scripts/common/checks/check-vocab.mjs`（待建） |
| R2 | B0b：退役 `speaker` 席，保留调度标签与 11 张 reviewer 卡 | TC-010, TC-011, TC-012, TC-013, TC-014, TC-015, TC-016 | `data/docgen/models/agents/jsons/`（删 `speaker/`）、`src/docgen/models/agents/source.ts`、`src/docgen/models/agents/verify-models.ts`、`src/docgen/builders/agents/policy/`、`src/docgen/builders/baseline.json`、`src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json:71,143` |
| R3 | B1：四检查器落盘 + 一正一反 fixtures + 负例对照，先 `--report` | TC-017, TC-018, TC-019, TC-020, TC-021, TC-022, TC-023, TC-024, TC-028 | `scripts/common/checks/check-{slots,contracts,single-source,attribution}.mjs`（待建）、`scripts/common/checks/fixtures/`（待建） |
| R4 | B2：零 diff 迁移（`manner` / `notFor` / `join` / `seat.dimension` / `display` / `scope` 删槽 + 算子字面量迁出） | TC-029, TC-030, TC-031, TC-032, TC-033, TC-034, TC-035, TC-036, TC-037, TC-038 | `data/docgen/models/agents/jsons/*/index.json`、`data/docgen/models/agents/jsons/_shared.json`、`src/docgen/models/shared/operators.ts`、`docs/reports/2026-12-08-core-rollout/`（待建） |
| R5 | B3：内容债 4 落地（触发整句迁出代码、登记为词表 id） | TC-041, TC-042, TC-043 | `src/docgen/models/shared/operators.ts`、`data/docgen/models/agents/jsons/_shared.json`、`data/docgen/models/vocab-approvals.jsonl` |
| R6 | B3b：3 席 `doGap` 归一（index 与 `_baseline.json` 同时清） | TC-044, TC-045, TC-046 | `data/docgen/models/agents/jsons/reviewer-{ui,product,interaction}/index.json` 与同席 `_baseline.json` |
| R7 | B3c：删 `evidence-reader` 与 `verb` 重复的 `scope` | TC-047, TC-048 | `data/docgen/models/agents/jsons/evidence-reader/index.json` |
| R8 | B3d：`shared.dimensions` 值去「视角」后缀（11 张 reviewer 卡随之改） | TC-049, TC-050, TC-051, TC-052 | `data/docgen/models/agents/jsons/_shared.json`、`output/agents/reviewer-*.md`（生成物） |
| R9 | B4：rule 同批改造（5 卡齐、框架句单源、四段逐字节） | TC-053, TC-054, TC-055, TC-056, TC-057 | `src/docgen/models/rules/render/body.ts`、`data/docgen/models/rules/jsons/`、`output/rules/`（生成物） |
| R10 | B5：三份 skill 回写（`conclusions.md` / `examples.md` + 修断链 + `check-skill-refs` 入库） | TC-058, TC-059, TC-060, TC-061, TC-062, TC-063 | `skills/modeling-conventions/references/`（待建两文件）、`skills/{agent-modeling,rule-modeling}/`、`scripts/common/checks/check-skill-refs.mjs`（待建） |
| R11 | V-8：端到端一张真卡（字节一致 + 扫描零违规 + 冷读 8/8） | TC-064, TC-065 | `output/agents/senior-sdet.md`（生成物）、`docs/reports/2026-12-08-core-rollout/v8-reading.md`（待建） |
| R12 | V-9：换人复跑点名席（按 PRD §5.3 五条判据，不写死席名） | TC-066, TC-067, TC-068, TC-069 | `docs/reports/2026-12-08-core-rollout/v9-seat.md`（待建） |
| R13 | V-10 + 台账：七项指标可复算、AI 五处留痕 | TC-070, TC-071, TC-072 | `docs/reports/2026-12-08-core-rollout/metrics.md`（待建）、`docs/reports/2026-12-08-core-rollout/ai-log.jsonl`（待建） |
| R14 | V-12c + 基线：改字节四批的受控 diff 有签署行且基线重签 | TC-039, TC-040 | `docs/reports/2026-12-08-core-rollout/signoff.md`（待建）、`src/docgen/models/agents/scripts/update-baseline.ts` |
| R15 | 反例必判红 / 防假绿（外部样例池、`scan_scope`、`seats_scanned`、同类集合） | TC-027 | `scripts/common/checks/fixtures/`（待建）、`docs/reports/2026-12-08-core-rollout/metrics.md` |
| R16 | 门禁收口与分级跑（`npm run check` exit 0、T0–T3 不挂热路径、开阻断门槛） | TC-025, TC-026, TC-073 | `scripts/common/checks/`（待建）、`docs/reports/2026-12-08-core-rollout/runbook.md`（运行手册，待建） |

**R 覆盖核对**：R16 个、TC 73 条；每个 R 的 TC 列均非空；TC 全集 − R 引用集 = ∅（逐条比对，无遗漏、无重复挂账）。

## 2.1 S 条款表（TC → 条款 → 落点）

<!--
门 1 判据见 `references/tiers.md`：每条 TC 被 ≥1 行 S 引用；每行 S 有条款 / TC / `落点:`；不引用不存在的 TC；单行 ≤3 条。
落点白名单见 `references/binding-check.md` 第 5 条；本表不给行号，避免漂。
-->

| S 编号 | 条款（施工要求，一条一句） | TC | 落点 |
|---|---|---|---|
| S-1 | 契约卡共 9 份，agent 4 份落 `agent/`、rule 5 份落 `rule/`，文件名等于槽名 | TC-001, TC-002 | 落点: `data/docgen/models/contracts/`（待建） |
| S-2 | 九张卡每张六栏（语义 / 值域 / 必填空值 / 来源 / 失败码 / 正反例）齐全，`check-contracts` 按栏名计数而非按行数计数 | TC-003 | 落点: `scripts/common/checks/check-contracts.mjs`（待建） |
| S-3 | 契约卡只声明 `owner` 与 `required`，卡内不得出现 `不用于：` / `{items}` / `、或` / `separators` | TC-005, TC-006 | 落点: `data/docgen/models/contracts/`（待建） |
| S-4 | `--run` 逐卡跑正反例，反例不红报 `CONTRACT_EXAMPLE_FAIL` 并 exit 1；正反例只以相对路径写进卡内，实体命名 `fixtures/contracts/<carrier>/<slot>/{good,bad}.json`，取自外部样例池 | TC-004 | 落点: `scripts/common/checks/fixtures/`（已建，新增 `contracts/` 子目录） |
| S-5 | `vocab-approvals.jsonl` 每行 `id` / `label` / `seat` / `proposedBy` / `approvedBy` / `date` 六项非空且 `label` 不等于 `id`，另带 `carrier` 区分 agent / rule，由 `check-vocab --gate G1` 校验 | TC-007, TC-009 | 落点: `data/docgen/models/vocab-approvals.jsonl`（待建）、`scripts/common/checks/check-vocab.mjs`（待建） |
| S-6 | `check-vocab --gate G1` 对未入账的新词引用只出 `G1 : pass_with_log` 并附新词清单，不得出 `G1 : pass` | TC-008 | 落点: `scripts/common/checks/check-vocab.mjs`（待建） |
| S-7 | `speaker` 三件（`jsons/speaker/`、同席 `_baseline.json`、`output/agents/speaker.md`）删除，`shared.schedules.speaker` 与 11 张 reviewer 卡不动 | TC-010, TC-014 | 落点: `data/docgen/models/agents/jsons/`、`src/docgen/builders/baseline.json` |
| S-8 | `SEAT_ORDER` 与 `jsons` 的漂移检查保持双向：只删一边必抛 `MODEL_SEAT_DRIFT` | TC-011, TC-012 | 落点: `src/docgen/models/agents/source.ts` |
| S-9 | 删 `_shared.json` 的 `speaker-round` 后，残留引用必须报 `TRIGGER_UNKNOWN`（`verify-models.ts`）或由 `check-vocab` 报 `TRIGGER_ID_UNREGISTERED ≥ 1` | TC-013 | 落点: `src/docgen/models/agents/verify-models.ts`、`scripts/common/checks/check-vocab.mjs`（待建） |
| S-10 | B0b 出口的 `'speaker'` 允许集只有两形态：`schedule: 'speaker'` 调度标签与注释标 `dummy` 的测试数据；改点清单以 `rg -l "'speaker'" src` 取文件全集（改前 11 个文件）而非手写 5 个，并补 `src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json` 两处 | TC-015, TC-016 | 落点: `src/`（`source.ts`、`verify-models.ts`、`builders/agents/policy/`、7 个测试文件）、`src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json:71,143` |
| S-11 | 六个检查器同落 `scripts/common/checks/`，开关按需分派：`check-contracts` 带 `--run`（跑正反例）；四器 + `check-vocab` 带 `--carrier`（`agent` / `rule`）；`check-vocab` 用 `--gate`；`check-skill-refs` 用 `--root`；`--report` 六器共用（只报不拦，exit 0），默认即阻断（有 required 失败 exit 1），入参非法 exit 2 | TC-017 | 落点: `scripts/common/checks/`（待建） |
| S-12 | 自由文本 trigger id 必须报 `SLOT_UNREGISTERED` 或 `VALUE_NOT_IN_VOCAB`，两处不一致必须报 `RENDER_DRIFT` | TC-018, TC-019 | 落点: `scripts/common/checks/check-slots.mjs`、`check-single-source.mjs`（待建） |
| S-13 | `attribution` 四码各有独立负例：结构字段名报 `STRUCT_FIELD_IN_DATA`、标点与布局枚举报 `FORM_IMPL_IN_DATA`、内容非 id 报 `CONTENT_NOT_ID` | TC-020, TC-021, TC-022 | 落点: `scripts/common/checks/check-attribution.mjs`、`fixtures/attribution/`（待建） |
| S-14 | `seatPrefix` / `category` / `landingLabel` 三处展示字段各造一份独立负例与独立 fixture，不得合成一份 | TC-023, TC-037 | 落点: `scripts/common/checks/check-attribution.mjs`、`fixtures/attribution/`（待建） |
| S-15 | 负例对照一次跑齐四红（slots / contracts / single-source / attribution），缺任一项即判红 | TC-024 | 落点: `scripts/common/checks/`（待建）、`docs/reports/2026-12-08-core-rollout/negative.md`（待建） |
| S-16 | 六器默认阻断（有 required 失败即 exit 1），只有显式 `--report` 才只报不拦（exit 0）；把某器从 `--report` 切到默认阻断的唯一条件是「覆盖 ≥3 次真实改动且误报 = 0」，误报数单独进指标 | TC-025 | 落点: `scripts/common/checks/`（待建）、`docs/reports/2026-12-08-core-rollout/metrics.md`（待建） |
| S-17 | T0 只跑 `slots` / `contracts` / `attribution` 三器，且不进 `.git/hooks`；运行手册只写 T0–T3 的目标值，不要求回填首轮实测值 | TC-026 | 落点: `docs/reports/2026-12-08-core-rollout/runbook.md`（运行手册，待建） |
| S-18 | T1 增量扫的输出必带 `scan_scope` 与 `seats_scanned`，跨席查覆盖「变更席 + 同类」两集合，缺一个则 G4a 不得判绿 | TC-027 | 落点: `scripts/common/checks/check-single-source.mjs`（待建） |
| S-19 | 新四码与旧六码的别名表写进 skill 的 references，10 个码都能被 `rg` 检索到含义与修法 | TC-028 | 落点: `skills/modeling-conventions/references/conclusions.md`（待建） |
| S-20 | B2 迁移六组计数逐项达标：`manner.kind=criteria` 14 席、`notFor` ≥1 席、`join` 3 席、`seat.dimension` 11 席、`display` 14·14·10、取值 ∈ `shared.dimensions` | TC-029, TC-031 | 落点: `data/docgen/models/agents/jsons/*/index.json` |
| S-21 | 零 diff 的唯一判据是生成前后逐文件 sha256 清单（落 `docs/reports/2026-12-08-core-rollout/`），不得用 `git diff output/` | TC-030, TC-038 | 落点: `docs/reports/2026-12-08-core-rollout/b2-sha256.txt`（待建） |
| S-22 | `seat.dimension` 取值必须 ∈ `shared.dimensions` 键集，自由文本计 1 即判红；`triggers[].perspective` 不得与新键并存 | TC-032, TC-033 | 落点: `data/docgen/models/agents/jsons/*/index.json`、`data/docgen/models/agents/jsons/_shared.json` |
| S-23 | B2 只改键名 `perspectives` → `dimensions`，值保持带「视角」不动（值留给 B3d） | TC-034 | 落点: `data/docgen/models/agents/jsons/_shared.json` |
| S-24 | `scope` 删槽后只剩 `evidence-reader` 1 席，空 `scope` 0 席，删空槽零 diff | TC-035 | 落点: `data/docgen/models/agents/jsons/*/index.json` |
| S-25 | 债 1/2/3/5 的模板字面量迁出 `operators.ts` 时句序不变，迁错必须被 sha256 清单判出差异 | TC-036 | 落点: `src/docgen/models/shared/operators.ts` |
| S-26 | B3 / B3b / B3c / B3d 分四次提交各留 sha，但签署块合并为 3 条（B3b 与 B3c 共用同一份前后快照与签署块），统一落 `docs/reports/2026-12-08-core-rollout/signoff.md` 并入库，`.session/` 只留副本 | TC-039 | 落点: `docs/reports/2026-12-08-core-rollout/signoff.md`（待建） |
| S-27 | 改字节后必须重签基线：`agents:baseline:check` 未重签时 exit ≠ 0，重签后 exit 0 | TC-040 | 落点: `src/docgen/models/agents/scripts/update-baseline.ts` |
| S-28 | 债 4 整句迁入词表 id 并在代码侧清零（`CONTENT_IN_CODE = 0` 且 `--report` 新增 id ≥ 1），差异席限 1 席 | TC-041, TC-043 | 落点: `src/docgen/models/shared/operators.ts`、`data/docgen/models/vocab-approvals.jsonl`（待建） |
| S-29 | 只删代码不登记词表时，卡面缺句必须被判红（基线不符或 `文字漂移` 类码） | TC-042 | 落点: `src/docgen/models/agents/scripts/update-baseline.ts` |
| S-30 | B3b 同时清 `index.json` 与 `_baseline.json` 里的 `doGap`（现 6 处），差异 ⊆ 3 席且每席 1 处空格 | TC-044, TC-045 | 落点: `data/docgen/models/agents/jsons/reviewer-{ui,product,interaction}/` |
| S-31 | 词级差异超出「每席 1 处空格」即判红，允许形态只有 `[+ ]` / `[- ]` 单空格 | TC-046 | 落点: `docs/reports/2026-12-08-core-rollout/b3b-worddiff.txt`（待建） |
| S-32 | 删 `evidence-reader` 的 `scope` 后必须重生成，卡面无「取证取证」，差异仅该 1 席 1 处 | TC-047, TC-048 | 落点: `data/docgen/models/agents/jsons/evidence-reader/index.json` |
| S-33 | `shared.dimensions` 的 11 个值去「视角」后缀，产物差异 ⊆ 11 张 reviewer 卡 | TC-049, TC-050 | 落点: `data/docgen/models/agents/jsons/_shared.json` |
| S-34 | 差异席超过 11 即判越界；去后缀后 11 个值仍互不相同（撞名判红） | TC-051, TC-052 | 落点: `data/docgen/models/agents/jsons/_shared.json`、`docs/reports/2026-12-08-core-rollout/b3d-worddiff.txt`（待建） |
| S-35 | rule 侧 5 张产物齐，`slots` / `contracts` / `single-source` 三条 `--carrier rule` 均 exit 0，四段（触发 / 义务 / 定义 / 落点）逐字节相等 | TC-053 | 落点: `data/docgen/models/rules/jsons/`、`src/docgen/models/rules/render/` |
| S-36 | rule 框架句各留 1 处：义务句 ≤1 且定义句 ≤1（两条独立命令），产物差异 0 | TC-054, TC-055, TC-056 | 落点: `src/docgen/models/rules/render/body.ts`、`docs/reports/2026-12-08-core-rollout/b4-sha256.txt`（待建） |
| S-37 | rule 侧 `--carrier rule` 的四码同样为 0，且 `DISPLAY_UNMARKED` 有独立负例 | TC-057 | 落点: `scripts/common/checks/check-attribution.mjs`（待建） |
| S-38 | 新增 `conclusions.md` 与 `examples.md`，且 `modeling-conventions/SKILL.md` 含指向二者的可解析相对链接 | TC-058, TC-059 | 落点: `skills/modeling-conventions/references/`（待建）、`skills/modeling-conventions/SKILL.md` |
| S-39 | `check-skill-refs` 分 `required` / `warning` 两级：缺 required → exit 1，缺 warning → exit 0 且输出 `warning:` 行 | TC-060 | 落点: `scripts/common/checks/check-skill-refs.mjs`（待建） |
| S-40 | B5 断链以 `check-skill-refs --report` 在三份 skill（`modeling-conventions` / `agent-modeling` / `rule-modeling`）内的实测全集为准；本次基线 4 处（`agent-modeling/SKILL.md:14`、`rule-modeling/SKILL.md:14`、`rule-modeling/SKILL.md:50`、`agent-modeling/references/model-schema.md:66`）逐条列名并修到可解析；排除标题含「反例」的段落与示例占位路径；实测 4 处与 PRD 的「3 条」差异写进报告 | TC-061 | 落点: `docs/reports/2026-12-08-core-rollout/b5-refs-report.txt`（待建） |
| S-41 | `check-skill-refs` 从 `tmp/mvp` 复制入库（不移动）：先记录源 sha256，复制后允许按统一 CLI / 输出层改造，只记录相对源的 diff 摘要，不要求入库件与源 sha256 相等 | TC-062 | 落点: `scripts/common/checks/check-skill-refs.mjs`（待建） |
| S-42 | `scs check skills --root . --manifest skilldependencies/manifest.json` 收口为 exit 0 | TC-063 | 落点: `skilldependencies/manifest.json`、`skills/` |
| S-43 | V-8 两行去前缀后逐字相等（`:3` 去 `description: `、`:10` 去 `触发：`）、六器全 0、冷读 8/8 且答题实例 id ≠ 判卷实例 id | TC-064, TC-065 | 落点: `docs/reports/2026-12-08-core-rollout/v8-reading.md`（待建） |
| S-44 | V-9 点名席按 PRD §5.3 五条跑成小表存档，且点名在 B2 开工前完成 | TC-066, TC-067 | 落点: `docs/reports/2026-12-08-core-rollout/v9-seat.md`（待建） |
| S-45 | `reviewer-ui` 因带 `doGap` 只作 B3b 附加复跑不进主判定；B2 后判据 4 改为按 `seat.dimension` 做历史核对 | TC-068, TC-069 | 落点: `docs/reports/2026-12-08-core-rollout/v9-seat.md`（待建） |
| S-46 | 指标七项逐项有值（含「误报数」单独一行），空值或 `n/a` 必须附理由 | TC-070, TC-071 | 落点: `docs/reports/2026-12-08-core-rollout/metrics.md`（待建） |
| S-47 | `ai-log.jsonl` 五类（归位 / 拆原子与修饰 / 词裁决 / 契约与取舍 / 冷读）各 ≥1 条，冷读记录含答题与判卷两个实例 id | TC-072 | 落点: `docs/reports/2026-12-08-core-rollout/ai-log.jsonl`（待建） |
| S-48 | 收口门 `npm run check` exit 0，不预设末行文案，只判退出码 | TC-073 | 落点: `scripts/check-all.mjs`、`skills/`（交付态） |
| S-49 | `skills/modeling-conventions/references/model-contract.md` 的 9 码表改为指向 `conclusions.md`（10 码别名表唯一源），删除重复含义，失败码含义只在 `conclusions.md` 定义一次 | TC-058, TC-059 | 落点: `skills/modeling-conventions/references/model-contract.md`、`skills/modeling-conventions/references/conclusions.md`（待建） |

**门 1 对表结果**：TC 73 条、S 49 行、差集 0（TC 全集 − S 引用集 = ∅；S 引用集 − TC 全集 = ∅；单行最多挂 3 条 TC；49 行均有条款内容与白名单内 `落点:`）。核对人：spec 起草者（独立于 testcase 作者与施工者），2026-12-08。

## 3 技术方案

### 3.1 接口

六个检查器统一 CLI 形态（B1 交付；`check-skill-refs` 由 `tmp/mvp` 复制入库后套同一形态）：

| 检查器 | 签名 | 失败码（stdout，形如 `<CODE> : <n>`） |
|---|---|---|
| `check-slots` | `node scripts/common/checks/check-slots.mjs --carrier agent\|rule [--report] [--gate G1\|G2\|G3\|G4a] [--root <dir>]` | `SLOT_UNREGISTERED`、`VALUE_NOT_IN_VOCAB`、`TRIGGER_UNKNOWN`、`SOURCE_NOT_WHITELISTED` |
| `check-contracts` | `... check-contracts.mjs --carrier agent\|rule [--report\|--run] [--root <dir>]` | `CONTRACT_MISSING`（缺栏 n）、`CONTRACT_EXAMPLE_FAIL` |
| `check-single-source` | `... check-single-source.mjs --carrier agent\|rule [--report] [--tier T1] [--root <dir>]` | `RENDER_DRIFT`、`CONTENT_IN_CODE`、`SAME_TEXT_ACROSS_SEATS` |
| `check-attribution` | `... check-attribution.mjs --carrier agent\|rule [--report] [--root <dir>]` | `STRUCT_FIELD_IN_DATA`、`FORM_IMPL_IN_DATA`、`CONTENT_NOT_ID`、`DISPLAY_UNMARKED` |
| `check-vocab` | `... check-vocab.mjs [--carrier agent\|rule] [--report] [--gate G1] [--root <dir>]` | `VOCAB_NOT_APPROVED`、`TRIGGER_ID_UNREGISTERED`（此码只由本器出），结论行 `G1 : pass\|pass_with_log\|fail` |
| `check-skill-refs` | `... check-skill-refs.mjs [--report] [--root <dir>]` | `SKILL_REF_BROKEN`（required 级，exit 1）、`SKILL_REF_WARN`（warning 级，exit 0） |

约定（六个检查器共用，施工按此写）：

1. **退出码**：`0` = 无 required 级失败；`1` = 有 required 级失败；`2` = 入参非法（`--carrier` 枚举外值、未知 `--gate`）。执行模式：默认 = **阻断**（有 required 失败即 exit 1）；`--report` = **只报不拦**（不论有无失败都 exit 0，仍打印全部码行）；`--run` = 跑正反例（反例不红按 required 失败计，exit 1）。
2. **输出契约**：每个失败码独占一行 `CODE : n`；末行 `scan_scope=<glob> seats_scanned=<n>`（`check-single-source` 的 T1 模式必须带，缺则 G4a 不得判绿）；`check-vocab --gate G1` 另出结论行 `G1 : pass|pass_with_log|fail`。
3. **判定来源单一**：失败码文本只在 `skills/modeling-conventions/references/conclusions.md` 定义一次，检查器内只引用码名，不复制含义（S-19）。
4. **`--root`** 指向夹具副本根（`tmp/tc-core-rollout/...`），默认仓库根；负例一律改副本，不动被跟踪件。
5. **`package.json` scripts 登记（B1 交付）**：`check:slots` / `check:contracts` / `check:single-source` / `check:attribution` / `check:vocab` / `check:skill-refs` 六条，各映射到上面的 `node scripts/common/checks/...` 完整路径，验收命令以 `node ...` 长形式为准、npm 别名只作便捷入口。
6. **`check-skill-refs` 扫描面**：只扫三份 skill（`skills/modeling-conventions`、`skills/agent-modeling`、`skills/rule-modeling`）下的 `**/*.md`；排除标题含「反例」的段落与示例占位路径；解析基准 = 技能根 → 文件目录 → 仓根，三者都不到即断链。两类对象——① markdown 相对链接，形如 `](` 后接仓库相对路径；② 反引号包裹且含 `/` 的路径（如 `` `references/model-contract.md` ``）。两类都解析到真实文件，解析不到即出码；`--report` 打印 `文件:行` 清单，默认（阻断）模式下 required 级解析失败 exit 1。

契约卡接口（B0 交付，9 份）：

| 载体 | 槽（文件名） | 六栏固定顺序 |
|---|---|---|
| `data/docgen/models/contracts/agent/` | `triggers.md`、`duty.md`、`capability.md`、`boundary.md`（4 份） | 语义 / 值域 / 必填空值 / 来源 / 失败码 / 正反例 |
| `data/docgen/models/contracts/rule/` | `triggers.md`、`obligation.md`、`definition.md`、`landing.md`、`body.md`（5 份） | 同上 |

卡内长这样：`owner` 与 `required` 两栏声明归属，值域只写枚举 / id / 数字 / 引用；标点、模板字面与布局枚举一律不写（S-3）。

**正反例载体（B0 交付，B1 `--run` 消费）**：卡内「正反例」栏只写 fixture 的**相对路径**，不内联 JSON；实体落 `scripts/common/checks/fixtures/contracts/<carrier>/<slot>/{good,bad}.json`（`carrier` ∈ `agent` / `rule`，`slot` = 槽名，如 `agent/triggers/bad.json`）。`--run` 读卡内相对路径解析实体；V-2 与 TC-004 的注入点是**fixture 副本**（`--root tmp/tc-core-rollout/...`），不改卡、不改被跟踪件（S-4）。

词表入账接口（B0 交付，B1 校验）：`data/docgen/models/vocab-approvals.jsonl`，一行一个 JSON 对象，`id` / `label` / `seat` / `proposedBy` / `approvedBy` / `date` 六项全非空，`label` 不得等于 `id`，另带 `carrier` 区分 `agent` / `rule`（S-5）。

### 3.2 数据

改造前的现状值全部来自本次实测（命令 + 首行输出，Windows PowerShell）：

| 项 | 现状（取数命令 → 输出） | 目标 | 批次 |
|---|---|---|---|
| 席数 | `(Get-ChildItem data/docgen/models/agents/jsons -Directory).Count` → `15` | `14` | B0b |
| 产物份数（agent） | `(Get-ChildItem output/agents -Filter *.md -File).Count` → `15` | `14` | B0b |
| `doGap` | `(Select-String -Path data/docgen/models/agents/jsons/*/index.json,data/docgen/models/agents/jsons/*/_baseline.json -Pattern '"doGap"' \| Measure-Object).Count` → `6` | `0` | B3b |
| `scope` 席数 | `(Select-String -Path data/docgen/models/agents/jsons/*/index.json -Pattern '"scope"' \| Select-Object -ExpandProperty Path -Unique).Count` → `15` | `1` → `0` | B2 / B3c |
| `joiner` / `lastJoiner` 席数 | `(Select-String -Path data/docgen/models/agents/jsons/*/index.json -Pattern '"joiner"\|"lastJoiner"' \| Select-Object -ExpandProperty Path -Unique).Count` → `4` | `3`（撤 `speaker` 后） | B2 |
| `manner` | `(Select-String -Path data/docgen/models/agents/jsons/*/index.json -Pattern '"manner"' \| Measure-Object).Count` → `0` | `14` 席 `manner.kind=criteria` | B2 |
| `shared.perspectives` | `node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');console.log('perspectives' in s,'dimensions' in s);const v=Object.values(s.perspectives\|\|{});console.log(v.length,v.filter(x=>x.endsWith('视角')).length)"` → `true false` / `11 11` | 键 `true false` → `false true`；值仍 `11 11` → B3d 后 `11 0` | B2 / B3d |
| 展示字段席数 | `landingLabel` → `10`；`seatPrefix` → `15`；`category` → `15`（`Select-String ... -Unique`） | `14 / 14 / 10` | B2 |
| rule 产物 | `(Get-ChildItem output/rules -Filter *.md -File).Count` → `1` | `5` | B4 |
| rule 框架句 | `(Select-String -Path src/docgen/models/rules/render/*.ts -Pattern '义务（全部成立才合规；缺一件 = 不合格）' \| Measure-Object).Count` → `2`；同法定义句 → `2` | 各 `1` | B4 |
| 契约卡 | `Test-Path data/docgen/models/contracts` → `False` | 9 份 | B0 |
| 词表入账 | `Test-Path data/docgen/models/vocab-approvals.jsonl` → `False` | 1 文件（11 行起） | B0 |
| 检查器 | `Test-Path scripts/common/checks/check-skill-refs.mjs` → `False`；`(Get-ChildItem scripts/common/checks -File).Count` → `46`，其中无 `check-{slots,contracts,single-source,attribution,vocab}` | 6 个 | B1 |
| skill 两文件 | `Test-Path skills/modeling-conventions/references/conclusions.md` → `False`；`.../examples.md` → `False` | 均 `True` | B5 |
| 跨技能契约引用 | `skills/agent-modeling/SKILL.md:14`、`skills/rule-modeling/SKILL.md:14`、`skills/rule-modeling/SKILL.md:50`、`skills/agent-modeling/references/model-schema.md:66`（4 处） | 逐条列名并修 | B5 |

**迁移方向**（只写方向，不写实现步骤）：`data/docgen/models/**` 是唯一源，`output/**` 一律由 `agents:generate` / `rules:generate` 重建，不入库（`.gitignore:33`）。字段形状按 PRD §3.3 的三问落槽：内容进 `triggers` / `duty` / `capability` / `boundary`，结构（连接符、模板、空格）留 `src/docgen/models/shared/operators.ts` 与 `src/docgen/models/rules/render/`，显示（`seatPrefix` / `category` / `landingLabel`）标 `display` 且不许任何判据读取。

**证据数据**（本任务把证据从被 gitignore 的路径挪到入库路径，这是与 PRD 的主要差异，见 §4.2）：

| 证据 | 落点 | 入库 |
|---|---|---|
| B2 / B3 / B3b / B3c / B3d / B4 逐文件 sha256 清单 | `docs/reports/2026-12-08-core-rollout/{b2,b3,b3b,b3c,b3d,b4}-sha256.txt` | 是 |
| 词级差异报告（`git diff --no-index --word-diff` 输出） | `docs/reports/2026-12-08-core-rollout/{b3,b3b,b3c,b3d,b4}-worddiff.txt` | 是 |
| 3 条签署块（B3b/B3c 共用）+ 4 条 commit sha（谁签、哪批、sha、基线重签结果） | `docs/reports/2026-12-08-core-rollout/signoff.md` | 是 |
| 指标台账、AI 五类留痕、负例对照结论、V-8 冷读、V-9 点名表、B5 断链存量 | `docs/reports/2026-12-08-core-rollout/{metrics.md,ai-log.jsonl,negative.md,v8-reading.md,v9-seat.md,b5-refs-report.txt}` | 是 |
| 生成物快照（比对用，可由对应 sha 重生成复原） | `tmp/snap/<batch>-before/` | 否（`.gitignore:29`） |
| `light-review-panel` 原始账本 | `.session/reviews/<YYYY-MM-DD>-panel-<slug>/` | 否（`.gitignore:12`），只作副本；结论同步进 `signoff.md` |

### 3.3 失败面

| 失败面 | 触发方式 | 处理 |
|---|---|---|
| 输入非法：`--carrier` 给枚举外值 | `check-*.mjs --carrier foo` | exit 2 + 首行 `CARRIER_INVALID: foo`；不落任何码计数，避免把「没跑」记成「0 违规」 |
| 依赖缺失：`output/` 不存在 | 干净克隆直接跑 `check-single-source` | exit 1 + 首行 `OUTPUT_MISSING`，提示先跑 `agents:generate` / `rules:generate`；不得静默判绿 |
| 依赖缺失：`tmp/mvp/check-skill-refs.mjs` 被清 | B5 复制前 `tmp/` 被清理 | 复制前把源 sha256 记进 `signoff.md`；源消失时以入库件 + 记录 sha 复核，禁止重建一份「看起来一样」的 |
| 判据失能：`output/` 被 gitignore | `git diff output/` 恒空（`.gitignore:33`） | 零 diff 与受控 diff 一律用 sha256 清单 + `git diff --no-index` 词级报告（§4.2 D-1/D-2）；`git ls-files output/` 非空时才回退到原命令并记录该前提 |
| 判据失能：扫描面漏 `_baseline.json` | `doGap` 只清 `index.json` | V-18 扫描面固定 `jsons/` 全量（含 `_baseline.json`），S-30 要求两处同清 |
| 判据失能：口径混用（席数 vs 出现次数） | 用 `rg -n` 出现次数去对 `14` | display 三项写死「去重到席」（`-Unique` / `rg -l`），命中口径以外的写法判红（§4.2 D-4） |
| 依赖缺失：新增词未入账 | 词表加 id 不写 `vocab-approvals.jsonl` | `check-vocab` 报 `VOCAB_NOT_APPROVED`，G1 只能出 `pass_with_log`；exit 1 于阻断模式 |
| 并发 / 幂等 | 两个批次同改 `_shared.json` | 批次串行，B3d 必须在 B2 之后；检查器全只读、不做写盘，可并行 |
| 回滚 | 任一批次出口判红 | 按批 `git revert`（PRD §4 回滚列）；改字节批另需恢复 `_baseline.json` 到上一 sha 版本再重签 |
| 越界改 | 为凑 `'speaker'` 0 命中或 `3 条断链` 去改无关文件 | B0b 白名单两形态写死（S-10）；B5 以 `--report` 存量列名为准，实测 4 处与 PRD 3 条的差异必须显式记录，不许改无关件凑数 |
| 自证 | 写契约的同一 AI 出正反例 | 正反例取 `fixtures/` 外部样例池；冷读答题实例 id ≠ 判卷实例 id（S-43） |

## 4 验收判据

每条给「命令 + 期望退出码 + 关键输出」。命令一律用 `node scripts/common/checks/...` 长形式（裸命令 `check-slots --carrier agent` 不可执行，PRD 原文形态见 §4.2 D-5）。退出码三档：`0` 无 required 失败、`1` 有 required 失败、`2` 入参非法；表中不带 `--report` 的命令按默认阻断模式判 exit 1，带 `--report` 的恒 exit 0（只报不拦）。判据输出一律 `CODE : n` 形态（`key : value` 空格冒号空格），T1 模式的计数行用 `seats_scanned=<n>`（`key=value`）。

| 编号 | 判据 | 命令 → 退出码 → 关键输出 |
|---|---|---|
| V-1 | 契约覆盖 100%（自 B1 起生效） | `node scripts/common/checks/check-contracts.mjs --carrier agent --report` → exit 0 → `CONTRACT_MISSING : 0`；`--carrier rule --report` 同；合计 9 卡 |
| V-2 | 反例必须判红 | `... check-contracts.mjs --carrier agent --run` → exit 0 → `CONTRACT_EXAMPLE_FAIL : 0`；注入 fixture 副本（`--root tmp/tc-core-rollout/v2`，把 `fixtures/contracts/agent/triggers/bad.json` 改成与 `good.json` 等价）→ exit 1 → `CONTRACT_EXAMPLE_FAIL : 1` |
| V-3 | 槽名与算子参数无违规 | `... check-slots.mjs --carrier agent` → exit 0 → `SLOT_UNREGISTERED : 0` |
| V-4 | 两处同源 14/14（B0b 后，T1 增量扫） | `... check-single-source.mjs --carrier agent --tier T1` → exit 0 → `RENDER_DRIFT : 0` + `scan_scope=<glob> seats_scanned=14` |
| V-5 | 内容不在代码 | `... check-single-source.mjs --carrier agent` → exit 0 → `CONTENT_IN_CODE : 0` |
| V-6 | 跨席无同义副本 | `... check-single-source.mjs --carrier agent` → exit 0 → `SAME_TEXT_ACROSS_SEATS : 0` |
| V-7 | 负例对照四红 | 四份注入副本各跑一次（不带 `--report`，按默认阻断模式）→ 均 exit 1 → `SLOT_UNREGISTERED : 1` / `CONTRACT_EXAMPLE_FAIL : 1` / `RENDER_DRIFT : 1` / `STRUCT_FIELD_IN_DATA : 1`；结论记 `docs/reports/2026-12-08-core-rollout/negative.md` |
| V-8 | 端到端一张真卡 | 比较口径写死：`output/agents/senior-sdet.md:3` 去掉前缀 `description: `、`:10` 去掉前缀 `触发：` 之后逐字相等（不比对整行 `diff`，两侧前缀本就不同）；六器全 0；冷读 8/8 且答题 id ≠ 判卷 id（记 `v8-reading.md`）→ 人工判：谁看 = 评审席，看什么 = 两个实例 id 与 8 条答案 |
| V-9 | 换人复跑 | 点名席按 PRD §5.3 五条逐条核 → 表落 `v9-seat.md`；四门 G1–G4b 全过 → 人工判：谁看 = 主 agent，看什么 = 五条判定 + 四门结论 + 点名时间（须早于 B2 开工） |
| V-10 | 指标可复算 | 七项命令各跑一次 → 七项均有值（席数 / token / 墙钟 / 一次通过率 / 回修轮次 / 全量检查次数 / 新增词数，外加误报数一行）→ `metrics.md` |
| V-11 | skill 自检 | `scs check skills --root . --manifest skilldependencies/manifest.json` → exit 0；10 个失败码在 skill 内各 `≥1` 命中 |
| V-12a | B2 零 diff | 生成前后各取一次 `Get-ChildItem output/agents -Filter *.md \| Get-FileHash \| Select Path,Hash`，写 `docs/reports/2026-12-08-core-rollout/b2-sha256.txt` 并逐行比对 → 人工判：谁看 = 施工者与评审席，看什么 = 两份清单 14 行逐行相等、差异 `0 / 14 席`（此判据无命令退出码，`exit 0` 不适用；替代 `git diff output/`，见 D-1） |
| V-12b | 迁移清单逐项落实 | 六组计数逐项跑：`manner.kind=criteria` → `14`；`notFor` → `≥1` 席；`join` → `3` 席；`seat.dimension` → `11` 席且这 11 席卡面视角词仍在；display 去重到席（`Select-String -Path data/docgen/models/agents/jsons/*/index.json -Pattern '"seatPrefix"' \| Select-Object -ExpandProperty Path -Unique` → `14`；`category` → `14`；`landingLabel` → `10`；等价写法 `rg -l` 计数）；`seat.dimension` 取值 ∈ `shared.dimensions` → 自由文本 `0`；`scope` → `1` 席（`evidence-reader`）；`reviewer-audit` 归位项在清单列名 → 缺项即红 |
| V-12c | B3 / B3b / B3c / B3d 可控（3 条签署块 + 4 条 commit sha） | `docs/reports/2026-12-08-core-rollout/signoff.md` 含 3 条签署块（`B3` / `B3b+B3c` / `B3d`，每块给批次 / sha / 评审轮次 / 签署人）+ 4 条 commit sha + 4 条基线重签记录 → 人工判 + `(Select-String -Path docs/reports/2026-12-08-core-rollout/signoff.md -Pattern '^\| B3' \| Measure-Object).Count` → `3` + 同法 `'^\| sha'` → `4`（`.session/` 副本不作为交付证据，见 D-3） |
| V-13a | 归属违规为 0（agent） | `... check-attribution.mjs --carrier agent` → exit 0 → 四码全 `0` |
| V-13b | 归属违规为 0（rule） | `... check-attribution.mjs --carrier rule` → exit 0 → 四码全 `0`（自 B4 起生效） |
| V-14 | 词表入账不可绕过 | `... check-vocab.mjs --carrier agent` → exit 0 → `TRIGGER_ID_UNREGISTERED : 0`、`VOCAB_NOT_APPROVED : 0`；`(Select-String -Path data/docgen/models/vocab-approvals.jsonl -Pattern '"id"' \| Measure-Object).Count` → `≥11`；未入账副本 → 默认阻断模式 exit 1 且结论行 `G1 : pass_with_log` + 新词清单 |
| V-15 | rule 复跑同一套门 | `... check-slots.mjs --carrier rule`、`check-contracts.mjs --carrier rule`、`check-single-source.mjs --carrier rule` 三条均 exit 0；四段（触发 / 义务 / 定义 / 落点）与渲染入口逐字节相等 → 差异 0；`(Get-ChildItem output/rules -Filter *.md -File).Count` → `5` |
| V-16 | skill 引用可解析 | `Test-Path skills/modeling-conventions/references/conclusions.md` 与 `.../examples.md` → 均 `True`；`(Select-String -Path skills/modeling-conventions/SKILL.md -Pattern '\(references/(conclusions\|examples)\.md\)' \| Measure-Object).Count` → `2`；`node scripts/common/checks/check-skill-refs.mjs` → exit 0 → `SKILL_REF_BROKEN : 0`；负例：往副本注入 1 条不存在目标的引用（`--root tmp/tc-core-rollout/v16`）→ exit 1 → `SKILL_REF_BROKEN : 1`；缺 `agent-modeling` / `rule-modeling` 的 `examples.md` 时 → exit 0 + `SKILL_REF_WARN : 2`（required / warning 分级，见 D-8）；B5 改前存量按 `--report` 逐条列名（实测 4 处候选，PRD 写 3 条，见 D-9） |
| V-17 | 债 4 落地 | `... check-single-source.mjs --carrier agent` → exit 0 → `CONTENT_IN_CODE : 0`；`--report` 新增 id → `≥1` |
| V-18 | `doGap` 清零 | `(Select-String -Path data/docgen/models/agents/jsons/*/index.json,data/docgen/models/agents/jsons/*/_baseline.json -Pattern '"doGap"' \| Measure-Object).Count` → `0`；对照 B3 批后 sha256 清单（`b3-sha256.txt`）比对，差异席 ⊆ `{reviewer-ui, reviewer-product, reviewer-interaction}` 且每席 1 处空格 → 词级报告 `b3b-worddiff.txt` 每席仅 `[+ ]` / `[- ]`（替代 `git diff --word-diff <sha> -- output/agents`，见 D-2） |
| V-19 | 重复 `scope` 删除 | `(Select-String -Path data/docgen/models/agents/jsons/evidence-reader/index.json -Pattern '"scope"' \| Measure-Object).Count` → `0`；`(Select-String -Path output/agents/evidence-reader.md -Pattern '取证取证' \| Measure-Object).Count` → `0`；共用 B3b 快照时差异集 = 4 席（`doGap` 3 + `evidence-reader` 1）；`evidence-reader` 自身仅 1 处（见 D-2） |
| V-20 | rule 框架句单源 | `(Select-String -Path src/docgen/models/rules/render/*.ts -Pattern '义务（全部成立才合规；缺一件 = 不合格）' \| Measure-Object).Count` → `≤ 1`（现 `2`）；`(Select-String -Path src/docgen/models/rules/render/*.ts -Pattern '定义（读判据前先看）' \| Measure-Object).Count` → `≤ 1`（现 `2`，独立命令，见 D-7）；`output/rules` 前后 sha256 清单差异 `0`（不用 `git diff output/rules`） |
| V-21 | Q-7b 去后缀 | `node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');const v=Object.values(s.dimensions);console.log(v.length,v.filter(x=>x.includes('视角')).length)"` → `11 0`；对照 B3c 后 sha256 清单，差异席 `= 11` 且每席仅后缀删除（`b3d-worddiff.txt`）；基线已重签 |
| V-22 | `speaker` 退役 | `Test-Path data/docgen/models/agents/jsons/speaker/index.json` → `False`；`Test-Path output/agents/speaker.md` → `False`；`(Select-String -Path data/docgen/models/agents/jsons/_shared.json -Pattern 'speaker-round' \| Measure-Object).Count` → `0`；`(rg -l "shared\.schedules\.speaker" data/docgen/models/agents/jsons/reviewer-*/index.json).Count` → `11`；`(Get-ChildItem data/docgen/models/agents/jsons -Directory).Count` → `14` |

**B0b 出口补充判据（PRD 批次出口，不另立 V 号）**：`rg -n "'speaker'" src` 的命中集必须 ⊆ 两形态白名单——`schedule: 'speaker'`（调度标签）与显式标 `dummy` 的测试数据；白名单外命中文件数 = 0（用 `rg -l` 取文件列表逐条核，不数行、不比总条数）。`shared.schedules.speaker`（JSON 双引号键）与通用 `seat.speaker` 不命中单引号检索，故不作白名单项，否则白名单永远空转。改点清单以 `rg -l "'speaker'" src` 取文件全集，不沿用手写 5 个文件：实测改前 11 个文件命中（`source.ts`、`verify-models.ts`、`builders/agents/policy/seats.ts`、`seat-policy.ts` 4 个非测试 + 7 个测试文件），故 PRD 的「不再命中」口径写成本条白名单判据（见 D-10）。另两条出口：① `rg -n 'speaker' src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json` → `0`（改前 2：`:71`、`:143`）——`src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json:71,143` 是 PRD 漏列的写死点，B0b 一并改；② `verify-models.ts:20` 名单里的历史席 `detective-observer` 不属于本批，`git diff -U0` 该行只许减 1 项。

### 4.1 check 使用点表

| 命令 | 节点 | 出处 |
|---|---|---|
| `npm run check:impact` → exit 0 | 提交 | MAP3（§3 映射表） |
| `node scripts/common/checks/check-contracts.mjs --carrier agent --report` → `CONTRACT_MISSING : 0` | 批出口 | PRD（V-1） |
| `node scripts/common/checks/check-contracts.mjs --carrier rule --report` → `CONTRACT_MISSING : 0` | 批出口 | PRD（V-1） |
| `node scripts/common/checks/check-contracts.mjs --carrier agent --run` → exit 0 | 批出口 | PRD（V-2） |
| `node scripts/common/checks/check-slots.mjs --carrier agent` → `SLOT_UNREGISTERED : 0` | 批出口 | PRD（V-3） |
| `node scripts/common/checks/check-vocab.mjs --carrier agent` → `TRIGGER_ID_UNREGISTERED : 0` | 批出口 | PRD（V-14） |
| `node scripts/common/checks/check-attribution.mjs --carrier agent` → 四码全 `0` | 批出口 | PRD（V-13a） |
| `node scripts/common/checks/check-attribution.mjs --carrier rule` → 四码全 `0` | 批出口 | PRD（V-13b） |
| `node scripts/common/checks/check-single-source.mjs --carrier agent --tier T1` → `RENDER_DRIFT : 0` + `scan_scope=<glob> seats_scanned=14` | 批出口 | PRD（V-4） |
| `node scripts/common/checks/check-single-source.mjs --carrier agent` → `CONTENT_IN_CODE : 0` | 批出口 | PRD（V-5） |
| `node scripts/common/checks/check-single-source.mjs --carrier agent` → `SAME_TEXT_ACROSS_SEATS : 0` | 批出口 | PRD（V-6） |
| 四份注入副本各跑一次 → 四红齐 | 批出口 | PRD（V-7） |
| `node src/docgen/builders/cli.ts gate --kind agent` → exit 0 | 批出口 | PRD（B0b 出口判据） |
| `node src/docgen/models/agents/scripts/update-baseline.ts --check --all` → exit 0 | 批出口 | PRD（V-12c 基线重签） |
| `node src/docgen/builders/cli.ts generate --kind agent` 前后 sha256 清单比对 → 差异 `0` | 批出口 | PRD（V-12a） |
| 六组计数（V-12b 清单）→ 逐项等于期望 | 批出口 | PRD（V-12b） |
| `node scripts/common/checks/check-skill-refs.mjs` → `SKILL_REF_BROKEN : 0` | 批出口 | PRD（V-16） |
| `scs check skills --root . --manifest skilldependencies/manifest.json` → exit 0 | 批出口 | PRD（V-11） |
| `(Get-ChildItem output/rules -Filter *.md -File).Count` → `5` | 批出口 | PRD（V-15） |
| `docs/reports/2026-12-08-core-rollout/signoff.md` 3 条签署块 + 4 条 commit sha 齐 | 送审 | PRD（V-12c） |
| 七项指标 + 误报数留痕进 `metrics.md` | 送审 | PRD（V-10） |
| `npm run check` → exit 0 | 送审 | MAP3（§3 映射表） |
| `npm run check` → exit 0 | 交付 | MAP3（§3 映射表） |
| V-8 两行去前缀后逐字比对 + 冷读 8/8（答题 id ≠ 判卷 id） | 交付 | PRD（V-8） |
| V-9 点名席四门全过 + `v9-seat.md` | 交付 | PRD（V-9） |

> **应有档**（只读，机推）：公式见唯一源（设计稿 §2），勿填写。

### 4.2 与 PRD 的差异（A 方案落地，不回改 PRD）

以下 15 条是 spec 对 PRD 判据的**执行口径修正**，PRD 原文一字不改；每条给出「PRD 原文 → 本 spec 判据 → 理由」。

| # | 位置 | PRD 原文 | 本 spec 判据 | 理由 |
|---|---|---|---|---|
| D-1 | V-12a | `B2 批 git diff output/ 为空` | 生成前后逐文件 sha256 清单比对（`b2-sha256.txt` 入库） | `output/` 被 `.gitignore:33` 覆盖且未跟踪，`git diff output/` 在「改过」与「没改」两态都恒空 → 判据失能 |
| D-2 | V-18 / V-19 / V-21 | `对照「B3 完成后的基线 sha」跑 git diff --word-diff <sha> -- output/agents` | 前快照放 `tmp/snap/<batch>-before/`，用 `git diff --no-index --word-diff` 产出词级报告落 `docs/reports/2026-12-08-core-rollout/<batch>-worddiff.txt`（入库）；sha256 清单判「哪些席变了」，词级报告判「变了什么」 | 同 D-1：git 不跟踪 `output/`，`git diff <sha> -- output/agents` 同样恒空；`--no-index` 不依赖索引，且报告入库后可复核 |
| D-3 | V-12c | `四批 diff 在 .session/reviews/<YYYY-MM-DD>-panel-<slug>/ 的账本有签署行` | 签署行落 `docs/reports/2026-12-08-core-rollout/signoff.md`（入库）；`.session/` 只留副本 | `.session/` 被 `.gitignore:12` 覆盖，交付审计读不到 → 「受控」不可交付 |
| D-4 | V-12b | `display 标记（seatPrefix 14 / category 14 / landingLabel 10）逐项相等`（未写口径） | 口径写死「去重到席」：`Select-String ... -Unique` 或 `rg -l` 计数；出现次数写法（`rg -n`）判红 | 实测 `seatPrefix` 15 席 / 198 次，按出现次数对 `14` 永远判红 |
| D-5 | V-1 … V-17 | 裸命令，如 `check-contracts --carrier agent --report` | 一律 `node scripts/common/checks/check-<name>.mjs --carrier <c> ...`，并在 B1 登记 `package.json` scripts 六条 | 裸命令在本仓无对应可执行文件，任何干净工作区都跑不起来 |
| D-6 | V-14 | `每个新增词在 vocab-approvals.jsonl 有入账记录` | 钉死路径 `data/docgen/models/vocab-approvals.jsonl`，并交付 `check-vocab.mjs`（B1） | 该文件当前不存在（`Test-Path` → `False`），判据指向空文件等于查无对象 |
| D-7 | V-20 | 只给义务句命令，定义句仅在括号里写「同为 2 处」 | 补第二条独立命令：`定义（读判据前先看）` → `≤1` | 只收义务句、遗留定义句时 V-20 仍会绿 → 判据不完整 |
| D-8 | V-16 | `required 仅这两个文件，agent-modeling / rule-modeling 的 examples.md 为 warning` | 把分级写进检查器接口：缺 required → exit 1 + `SKILL_REF_BROKEN`；缺 warning → exit 0 + `SKILL_REF_WARN` | 分级未实现时，「缺 warning」会被判红或完全不报，两头都错 |
| D-9 | B5 | `修当前 3 条断链`（未点名） | 以 `check-skill-refs --report` 出改前存量，4 处候选（`agent-modeling/SKILL.md:14`、`rule-modeling/SKILL.md:14`、`:50`、`agent-modeling/references/model-schema.md:66`）逐条列「文件:行」并逐条修到可解析；扫描面两类（`](` 相对链接 + 反引号路径），改后 `SKILL_REF_BROKEN : 0`；与 PRD 的 3 条差异在报告里显式记录 | 「3 条」与实测 4 处对不上，不列名会变成事后争账；4 处目标文件实测不存在，属断链而非「有效引用」，不能按「有效引用」删；也不许改无关件凑 3 |
| D-10 | B0b 出口 | `rg -n "'speaker'" src/ 不再命中席名定义（仅允许 …）` | 允许集只有两形态：`schedule: 'speaker'` 与显式标 `dummy` 的测试数据；改点清单以 `rg -l "'speaker'" src` 取文件全集（实测改前 11 个文件，PRD 手写 5 个），并补 `src/eval-repro/.../agents-frozen.json:71,143` 两处 PRD 漏列点 | 现 `'speaker'` 命中 11 个文件（4 个非测试 + 7 个测试），出口判据按 PRD 写法不可达；原白名单里的 `shared.schedules.speaker` 与通用 `seat.speaker` 根本不命中单引号检索，留着等于空转 |
| D-11 | V-9 §5.3 | 判据 3「算子是 `dispatchReview`」、判据 4「同时有 `triggers[].perspective` 与 `action.scope`」 | 判据 3 给机判命令（读模型算子名）；判据 4 在 B2 后改写为「`seat.dimension` 存在 + `scope` 曾存在的历史核对」；并写明点名必须早于 B2 开工 | 两个字段在 B2 被改名 / 删槽，点名若在 B2 后做则查无字段 |
| D-12 | §3.5 第 7 条 | T0–T3 耗时「以上为**目标值**，首轮实测后回填」 | 判据只判两件：运行手册（`docs/reports/2026-12-08-core-rollout/runbook.md`）写明 T0–T3 目标值（不要求实测值回填）、`.git/hooks` 未挂 `npm run check`——用可观测命令 `Test-Path .git/hooks/pre-commit` 与 `(Select-String -Path .git/hooks/* -Pattern 'npm run check' \| Measure-Object).Count` → `0` | 目标值在首轮无法判绿，先判「有没有回填」才可执行；`git status --porcelain .git/hooks` 只反映跟踪状态、读不到 hooks 内容，判不了「挂没挂」，故换成两条可观测命令 |
| D-13 | B0 | 契约卡 9 份、`vocab-approvals.jsonl` 均未给路径 | 契约卡落 `data/docgen/models/contracts/{agent,rule}/`，词表落 `data/docgen/models/vocab-approvals.jsonl` | TC-001 用 `<contracts 根>` 占位，不钉死则无法数份数 |
| D-14 | V-15 | 「与模型渲染入口逐字节相等，差异 0」 | 与 agent 侧同口径：sha256 清单 `b4-sha256.txt` + 四段词级报告 `b4-worddiff.txt`（`output/rules` 不入库） | `output/rules` 同被 `.gitignore:33` 覆盖，逐字节比对需要一个入库的差异载体 |
| D-15 | §4.1 结构解耦 / B2 的 `join` | PRD `index.md:76`/`:84`/`:169` 要求模型传 `join` 枚举（`anyOf`/`list`） | 连接语义改由结构承载：并列用 `action.objects`（固定 `、`），末位择一用 `occasionBrief` 的固定句式；`join`/`joiner`/`lastJoiner` 不再进数据；算子 args 不得含连接符/样式开关 | 用户 2026-12-09 裁定：参数能改变算子语义即不合格；`anyOf` 在 action 层零使用，`join` 实为 mode 参数 |

## 5 修订记录

| 编号 | 日期 | 级别 | 位置 | 原文问题 | 改法 | 复核判据 |
|---|---|---|---|---|---|---|
| 初稿 | 2026-12-08 | — | 全文 | 首版；按 PRD §4 批次与 §5.2 的 V 项起草，并把 testcase §7 的 P1-1…P1-14 在 spec 层修掉 | 本版说明：P1 与 §4.2 的 D 编号**不按编号对齐**——P1-8 落 §3.3「扫描面漏 `_baseline.json`」行与 S-30，P1-11 并入 D-10（B0b 改点取全集），D-13 / D-14 为本轮新增（PRD 未给路径 / V-15 比对载体） | `(Select-String -Path docs/superpowers/specs/2026-12-08-core-rollout-design.md -Pattern '^\| D-' \| Measure-Object).Count` → `14` |
| P1 | 2026-12-08 | P1 | §1、§2、§2.1、§3.1、§3.3、§4、§4.2 | 退出码/阻断口径三处互斥；V-4 缺 tier 且计数形态与输出契约不符；V-8 未定比较口径；B5 4 处断链被误当「有效引用」；V-22 第 4 条计数口径绕；契约正反例无载体；`TRIGGER_ID_UNREGISTERED` 双源；B0b 漏 `agents-frozen.json`；`'speaker'` 白名单含不命中项；S-11 开关集与 §3.1 不符；S-41 要求 sha256 相等；D-12 hooks 判据不可观测；判据行数 24/25；脚本目录 47/46；运行手册落 `docs/devworkflows/`；`conclusions.md` 双源；B3c 证据与 B3b 分家 | 逐条改：退出码三档统一（§3.1 约定 1 + S-11/S-16/V-2/V-7）、V-4 加 `--tier T1` 与 `seats_scanned=14`、V-8 写死去前缀后逐字相等、B5 保留 4 处候选并定扫描面（S-40/§3.1 约定 6）、V-22 第 4 条改 `rg -l`、§3.1 加 fixture 相对路径载体、`TRIGGER_ID_UNREGISTERED` 归 `check-vocab`、S-10/R2 补 `agents-frozen.json:71,143` + 出口 `rg`、白名单删两项改 `rg -l`、S-11 重写开关集、S-41 改 diff 摘要、D-12 改 `Test-Path` + `Select-String`、25 判据行、运行手册改 `docs/reports/.../runbook.md`、新增 S-49 单源 | `(Select-String -Path docs/superpowers/specs/2026-12-08-core-rollout-design.md -Pattern '^\| S-' \| Measure-Object).Count` → `49`；`'^\| V-'` → `25`；`'^\| R[0-9]'` → `16` |

补充：本文件为唯一 spec 文件，不另存 `-v2`；后续 P1/P2 在本表按编号连续追加，删行不留号；P0 走头部「退回重做记录」。
