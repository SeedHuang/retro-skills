# gate-record：agent 卡「0 散文」收口（T0：prose-scan 七码扫描器 + 首次基线）

> 实例路径：`docs/devworkflows/20261204064716-agent-card-prose-elimination/gate-record.md`
> plan = `docs/superpowers/plans/2026-12-04-agent-card-prose-elimination.md`（T0～T6）
> spec = `docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-design.md`
> 状态：T0～T5 已完成（扫描器 / 政策层 / 五段迁移 / 切红清理）；T6 已完成（终验与回滚演练）。出口 ① / ② / ③@T0～T6 于 2026-12-04 签字：① 为用户授权，其余为审计代签（用户授权）。

## 0 体系必填项（spec §6.2；只对新增任务目录生效）

| 项 | 值 |
|---|---|
| 批次号 | T0-prose-scan |
| 子批 | 9218bbf9..ab215448 |
| 映射行数 | 0 |
| 申报人 | 主 agent |
| 语义签字人 | 审计 |
| 拒签记录 | 无 |

> T0 为零 diff 批（只加扫描器，产物 19 份哈希不变），故映射行数为 0：`data/docgen/registry/semantic-map.json` 的 `T0-prose-scan` 批次下无行，与实算一致。

## 0.1 上游签字（T3 前置）

> 授权出处：用户 2026-12-04 对话「好的，执行吧」+ AskUserQuestion 选择「视为已签，直接开工 T3」。
> 上游正文未同步（`docs/prd/20261203162000-agent-trigger-capability-model.md:490` 仍写「第 1–5 条待签，正文暂按现写法」），本任务按现写法执行。
> §11 第 7 条（`perspective` → `dimension`）另立批，不阻塞 T3；TC-044 现状（`dimension:` 0 席 / `perspective` 22 处）记偏差。

§11-1 已签 2026-12-04
§11-2 已签 2026-12-04
§11-3 已签 2026-12-04

## 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | 开工基线：工作树干净、`npm run typecheck` 0 错误、`npm run check` 末行通过 | `git status --short` 空输出；`npm run typecheck` 无输出；`npm run check` 末行 `check 全部通过` | 主 agent | 用户（2026-12-04 对话授权） | 通过 |
| ② | T0 为零 diff 批：只加扫描器与单测，不改 `data/`、`output/` | `git show --stat ab215448` 5 个文件无 `data/`、`output/` 变更；`node --test scripts/common/checks/prose-scan.test.mjs` 末行 `# fail 0` | 主 agent | 审计（用户授权代签） | 通过 |
| ③@T0 | T0：七码可出数且 `--report` 退出 0；14 条单测全过；产物零 diff | `node scripts/common/checks/prose-scan.mjs --report` 首行 `POLICY_PROSE=27 … DEAD_SECTION_TREE=9`；`node --test scripts/common/checks/prose-scan.test.mjs` 末行 `# fail 0` | 主 agent | 审计（用户授权代签） | 通过 |
| ③@T1 | T1：五组字段结构化 + 6 个固定句式算子；`POLICY_PROSE` 27→4；两句硬编码句归零 | `node scripts/common/checks/prose-scan.mjs --report` 首行 `POLICY_PROSE=4 TEXT_PASSTHROUGH=252`；`rg -c "本席未授任何命令\|兜底：凡" src/docgen/builders/agents/components/renderBoundary.ts` 无输出；`npm run check` 末行 `check 全部通过` | 主 agent | 审计（用户授权代签） | 通过 |
| ③@T2 | T2：permissions/ban 走节点树；两段 `LEGACY_SECTION=0`；`renderAuthority`/`renderBan` 退场 | `node scripts/common/checks/prose-scan.mjs --report` 首行 `TEXT_PASSTHROUGH=144 LEGACY_SECTION=54`；`node scripts/common/tools/coverage-matrix.mjs` 行 `permissions 0 18 …`、`ban 0 9 …`；`npm run check` 末行 `check 全部通过` | 主 agent | 审计（用户授权代签） | 通过 |
| ③@T3 | T3 Step 0 前置签字检查：`§11 第 1/2/3` 三条签字行均缺 → 停工（T4～T6 连带挂起） | `rg -n "§11 第 1" docs/devworkflows/20261204064716-agent-card-prose-elimination/gate-record.md` 无输出（exit 1）；未决已写 `docs/after/20261204105547-agent-card-prose-elimination-t3-blocked-open-items.md` | 主 agent | 审计（待签） | 停工（未签） |
| ③@T3b | T3 复工：用户授权补登 §11-1/2/3；duty/conflict 走节点树，两段 LEGACY=0，19 份产物零 diff | `node scripts/common/checks/prose-scan.mjs --report` 首行 `TEXT_PASSTHROUGH=36 LEGACY_SECTION=18 NO_CARRIER=23`；`tmp/hashes/t3-before.json` vs `-after.json` → `same files: 19`；`npm run check` 末行 `check 全部通过` | 主 agent | 审计（用户授权代签） | 通过 |
| ③@T4 | T4：must 走节点树，五段 LEGACY 全 0；`TEXT_PASSTHROUGH` 36→0；globalRules 每条带 criterion | `node scripts/common/checks/prose-scan.mjs --report` 首行 `TEXT_PASSTHROUGH=0 LEGACY_SECTION=0 SECTION_PROSE=0 NO_CARRIER=0`；`node -e` 核 `globalRules[*].criterion` 2/2；`npm run check` 末行 `check 全部通过` | 主 agent | 审计（用户授权代签） | 通过 |
| ③@T5 | T5：七码全 0；`SECTION_PROSE` 切红；`expressiveness --check` 阻断；删 `boundary.kind` + 9 棵死树；红/绿各一次 | `node scripts/common/checks/prose-scan.mjs --report` 首行七码全 `=0`；`node scripts/common/checks/prose-scan.mjs --check --facts tmp/facts-bad.json` 退出 1、复原后退出 0；`npm run check` 末行 `check 全部通过` | 主 agent | 审计（用户授权代签） | 通过 |
| ③@T6 | T6：19 份哈希无未声明 diff；T0/T1/T5 三批 revert 后 `check` 仍通过；幂等 / 穿越 / 性能达标 | `node tmp/compare-hashes.mjs tmp/hashes/t6-now.json tmp/hashes/t5-before.json` → `same=19 changed=0`；`tmp/t6-t0-out.txt`、`tmp/t6-t5c-out.txt`、`tmp/t6-t1b-out.txt` 末行均 `check 全部通过`；`Measure-Command` → `scan_secs=0.19 check_secs=217.4`（幂等见 §11.3） | 主 agent | 审计（用户授权代签） | 通过 |

## 1 T0 首次基线（`POLICY_PROSE` 即基线，spec A13）

命令：`node scripts/common/checks/prose-scan.mjs --report`（退出码 0）。首行原文：

```
prose-scan ok（POLICY_PROSE=27 TEXT_PASSTHROUGH=279 TEXT_PASSTHROUGH_TREE=0 NO_CARRIER=23 DERIVABLE_FIELD=0 SECTION_PROSE=20 LEGACY_SECTION=81 DEAD_SECTION_TREE=9；root=D:\Seed\retro-skills；facts=policy/definitions；products=19 models=18 policyFiles=8 attribution=1347 textOps=8 treeNodes=162；report）
```

| 码 | 基线 | 与 spec §6 对照 | 说明 |
|---|---|---|---|
| `POLICY_PROSE` | 27 | 基线 = 首次实测（不写死） | 分母 = `policy/definitions/*.ts` 8 文件；`policyFiles=8` 与 ok 行同现 |
| `TEXT_PASSTHROUGH`（渲染侧） | 279 | 279 → 0 | 与 PRD:425 记录值 `allStatementText 279` 一致 |
| `TEXT_PASSTHROUGH`（树侧） | 0 | 0 → 0 | 另列 `TEXT_PASSTHROUGH_TREE=0`，不跨单位相加 |
| `NO_CARRIER` | 23 | 23 → 0 | 与 spec §6 记录的 23 一致 |
| `DERIVABLE_FIELD` | 0 | 0 → 0 | 18 席 `boundary.kind` 与 `writesOf` 全一致 |
| `SECTION_PROSE` | 20 | 现状 > 0（warn）→ 0 | 五段方法体内 CJK 字面量，level=warn |
| `LEGACY_SECTION` | 81 | 五段（`ban` 9）→ 0 | 18 席 × 4 段 + policy 9 席 × `ban` = 81 |
| `DEAD_SECTION_TREE` | 9 | 9 → 0（warn） | 9 棵非 policy 席 `sections.escalation` |

## 2 判据口径与偏差记录（T0 定，后续批不得静默改）

| # | 项 | 处置与依据 |
|---|---|---|
| 1 | `--report` 有 red 仍退 0 | 对齐 plan T0 验收「`--report` 输出七码且退出 0」与既有 `check-expressiveness` report 口径（缺口只记账）；失能才退 1。`--check` 有 red 才退 1 |
| 2 | `--check` 阻断推迟到 T5 | `scan()` 的 findings 已由 `run()` 唯一合并点取用（`proseFindings` 返回、`--check` 时打到 stderr），但**不进阻断判定**；按 plan T5 Step 1 切换，避免迁移期把主干弄红 |
| 3 | `DEAD_SECTION_TREE` 只数「五段 + `escalation`」 | 未收窄时实测 22 格 = `outputs` 10 + `escalation` 9 + `never` 3；其中 13 格是「数据为空导致不渲染」，不属 T5 删除面（T5 只删 9 棵 `sections.escalation`），且 spec §6 / TC-032 的基线是 9。收窄后基线 9，与 TC-032 判据②相等 |
| 4 | 0 句失能只在「归属表存在且 0 行」时触发 | 归属表**缺失**由既有 `ATTRIBUTION_MISSING` 判（`check-expressiveness.mjs:154-156`），扫描器不重复抛错，避免盖掉原码 |
| 5 | `--facts` 缺任一顶层键 → 退出 2 | spec A12；空子树合法。夹具须给全 `writeScopes/seats/boundaryRules/commands/paths/artifacts` 6 键 |
| 6 | `--root` 含 `..` 段 / 非目录 → 退出 2；`--facts`、`--attribution` 必须落在 `--root` 内 | spec §11.8 防路径穿越；夹具放 `tmp/` 并把 `--root` 指向含 `tmp/` 的目录 |
| 7 | `TEXT_OPS` 冻结 8 个 id，运行时派生集合 ≠ 冻结清单 → 记一条 `TEXT_PASSTHROUGH`（`detail: TEXT_OPS_DRIFT`） | spec A11；空集直接退出 1（判据失能） |
| 8 | `writesOf` 落到 `src/docgen/models/agents/verify/writes.ts` | spec §11.1；四条件与 `checks.ts:510-511` 同式，不得以 `tier` 派生。T5 再删 `checks.ts` 与测试内的两份副本 |
| 9 | 树侧 / 渲染侧扫描对象来自仓库静态源 | `--root` 管产物与归属表；模型与 `sections.ts` 属仓内静态源（夹具缺文件时回落到仓库根） |

## 3 单测（14 条，`node --test scripts/common/checks/prose-scan.test.mjs` → `# pass 14 / # fail 0`）

| # | 用例 | 钉住的失效 |
|---|---|---|
| 1 | 空目录 → 退出 1 | 门恒绿（0 对象报 ok） |
| 2 | `--facts` 缺顶层键 → 退出 2 | 夹具假绿 |
| 3 | `--root` 路径穿越 → 退出 2 | 越界读 |
| 4 | `NO_CARRIER` 只认 `fallback === true` | 门恒红（合法排版句误伤） |
| 5 | 嵌套 `forms` 命中并给完整路径 | 漏检（`lastKey` 判不到数组索引） |
| 6 | `commands.verbs` 豁免、同组 `purpose` 仍扫 | 误伤 / 豁免过宽 |
| 7 | `TEXT_OPS` 派生 8 = 冻结清单；粗写法 10，差集 `{mustTiming, landingNote}` | 集合漂移被读成进展 |
| 8 | `TEXT_OPS` 空集 → 抛错 | 口径空集恒假 |
| 9 | 树侧 `args.text` 命中且路径可定位 | 树侧漏检 / 位置缺失 |
| 10 | `stripComments` 注释剥离、字符串保留、行号不变 | 注释误伤 |
| 11 | `SECTION_PROSE` 五段内命中、段外与注释不算 | 误伤 / 越界 |
| 12 | 整句阈值 24/25、句号、反引号 | 阈值边界写成 `>=` |
| 13 | 两次 `--report` 输出逐字节相同 | 非确定性 |
| 14 | 独立 CLI 与 `check-expressiveness` 四计数逐一相等 | 两套统计（TC-015） |

## 4 产物零 diff 与全量门

| 判据 | 实测 |
|---|---|
| 产物哈希 | 重生成前后 19 份全等：`tmp/hashes/t0-prose-scan-before.json` 与 `-after.json` 逐条 `Compare-Object` 空输出（`same files: 19`）；`git show --stat ab215448` 无 `data/`、`output/` 变更 |
| 生成器 | `npm run agents:generate` 末行 `baseline 19/19`；`npm run rules:generate` 末行 `baseline 19/19`（零 diff 批不重签基线） |
| `npm run typecheck` | 无输出（0 错误） |
| `npm run check` | 末行 `check 全部通过`（`scripts-layout ok（166 个文件）`、`expressiveness ok`） |
| `check-expressiveness` 合并入口 | `expressiveness ok（report）… POLICY_PROSE=27 TEXT_PASSTHROUGH=279 NO_CARRIER=23 DERIVABLE_FIELD=0`，与独立 CLI 四值逐一相等 |

## 5 既定约束核对

| 约束 | 出处 | 落地 |
|---|---|---|
| `POLICY_PROSE` 基线不写死 | spec A13 / PRD §10 第 1 条 | 基线 = 本文件 §1 的 27（实测） |
| `SECTION_PROSE` 只扫五段、迁移前 `warn` | spec A10 / §11.2 | `PROSE_SECTIONS` 五个方法；`level: 'warn'`；`stripComments()` 新写，不复用 `stripNonCode` |
| `TEXT_OPS` 冻结 8 个 id + drift 记账 | spec A11 | `FROZEN_TEXT_OPS` 逐 id；不等即 `TEXT_OPS_DRIFT` |
| 判据失能退出 1，`--report` 也不例外 | spec A8 | 0 产物 / 0 模型 / 0 句 / `TEXT_OPS` 空 |
| `--facts` 整份替换、缺键退出 2 | spec A12 | `readFactsFile()` |
| 每批一个 commit；台账与批同交付 | plan 全局约束 | 代码批 `ab215448`；本台账为同批文档提交（`tip` 只能在代码提交后回填，故分两次提交） |

## 6 T1 政策层结构化（改文案批）

### 6.1 改动面

| 文件 | 改动 |
|---|---|
| `src/docgen/builders/agents/policy/facts.ts`（新） | `POLICY_FACTS` 六组只读导出；`prose-scan.mjs` 改为 import 它（扫描器不再自拼事实） |
| `policy/definitions/writeScopes.ts` | `label`/`location` → ≤12 字标签；`hostRule` → `{ artifact, mode }`（`{host}` 占位机制退场） |
| `policy/definitions/seats.ts` | `clause` → `SeatClause` 枚举（`transcript-check` / `observe` / `no-verdict-edit` / `none`） |
| `policy/definitions/boundaryRules.ts` | 删 `write.form` / `fixedProhibitions[].form` / `detection.form`；`obligations` 只留 `actor`/`when` |
| `policy/definitions/commands.ts` | 10 个 `purpose` → ≤12 字短标签 |
| `policy/definitions/paths.ts` | 两处 `reason` → `reasonKind` 枚举（`transcript` / `single-source`） |
| `policy/definitions/artifacts.ts` | 两处 `note` → 短标签 |
| `src/docgen/models/shared/operators.ts` | 新增 6 个固定句式算子（judge + render，args 结构化、无 `args.text`）：`writeOwnerRule` / `fixedProhibition` / `detectionBlindText` / `writeForbid` / `writeFallback` / `detectionCmd`；`ACCEPTS_BY_OP` 补 6 条 |
| `policy/boundaryInterpreter.ts` | 固定禁令 / 禁写默认 / 检测盲区三句改由算子出（`opText`） |
| `components/renderBoundary.ts` | 禁止写 / 检测手段 / 签字账禁写 / `.gitignore` 兜底四句改由算子出；`hostRule` 结构化组装 |
| `components/validatePolicy.ts` | 写作用域不变量改判 `hostRule` 对象形态（`artifact` 非空 + `mode` ∈ 三值） |
| `data/docgen/registry/operator-cases.json` | 6 个新算子各 ≥3 例；`npm run ops:freeze` → `ops:freeze ok（58 个判定算子）` |

### 6.2 七码读数（本批目标 / 上批实际）

| 码 | 上批实际（T0） | 本批实际（T1） | 本批目标 | 结论 |
|---|---|---|---|---|
| `POLICY_PROSE` | 27 | **4** | 低于 27 且不回升 | 达标（余 4 = `escalation.forms`，见 §6.4 缺口①） |
| `TEXT_PASSTHROUGH`（渲染侧） | 279 | 252 | 下降 | 达标（27 句改为 judge 载体） |
| `TEXT_PASSTHROUGH`（树侧） | 0 | 0 | 0 | 不变 |
| `NO_CARRIER` | 23 | 23 | 不上升 | 不变 |
| `DERIVABLE_FIELD` | 0 | 0 | 0 | 不变 |
| `SECTION_PROSE` | 20 | 20 | 仍 `warn` | 不变（五段迁移属 T2～T4） |
| `LEGACY_SECTION` | 81 | 81 | 不变 | 不变 |
| `DEAD_SECTION_TREE` | 9 | 9 | 不变 | 不变 |

命令：`node scripts/common/checks/prose-scan.mjs --report`（首行原文见 §6.5）。

### 6.3 逐句 before/after（改文案批）

唯一变化的卡面句 = 「权限」段的写落点（7 席，各 1 行）：

| 席 | before | after |
|---|---|---|
| `reviewer-audit` | 落点：本轮评审账本目录，归档后为 `docs/superpowers/reviews/<本次>/` | 落点：评审账本目录 |
| `detective-observer` | 同上 | 同上 |
| `evidence-reader` | 同上 | 同上 |
| `respondent-architect` | 同上 | 同上 |
| `respondent-dev` | 同上 | 同上 |
| `reviewer-actuary` | 同上 | 同上 |
| `reviewer-ai` | 同上 | 同上 |

- 产物哈希：`tmp/hashes/t1-before.json` vs `t1-after.json` 逐条比对 → `changed seats: 7`；其余 12 份（含 rule 1 份）全等。
- `speaker`（`review.host`）与 `senior-sdet`（`spec.testcase`）的 `location` 原本即 ≤12 字、未被判散文，文本未变。
- 边界段 / 越权段 / 检测段文本逐字不变：`src/docgen/models/agents/test/fixtures/boundary-baseline.json`（9 席金样）无改动即通过（`boundary-copy-consistency.test.ts` 7 条全过）。
- 基线：`_baseline.json` 只比 `must/never/predicates/records` 四字段（`kind.ts:82`），本批未改模型数据 → 无重签（`generate` 末行 `baseline 19/19`）。

### 6.4 与 plan 的偏差（均已记，不得静默改）

| # | 项 | 处置与依据 |
|---|---|---|
| 1 | plan Step 5 列 5 个算子，spec §11.3 另点名 `detectionCmd({ hasCommand })` | 按 spec 落了 **6** 个；plan 列表漏第 6 个，以 spec 为准（Step 6 的两个句面正好对应 `detectionCmd` / `writeFallback`） |
| 2 | `hostRule` 的 `{ artifact, owner, mode }` | 收为 `{ artifact, mode }`：`mode` 三值已含 owner 语义（`host-transcript` / `main-agent` / `no-fill-others`），保参数 ≤3（门 2 `PRIMITIVE_ONE_JOB` 不漂移） |
| 3 | `escalation.forms` 未删 | plan Step 5 未给承接算子；强行删会丢四段义务句。本批保留，故 `POLICY_PROSE` 终值 4（=4 条 forms）。**去向：T2 或补算子时一并处置** |
| 4 | `--facts` 扫描器改读 `POLICY_FACTS` | 单一来源落地（spec §11.1）；`--facts` 仍是整份替换，语义不变 |
| 5 | A2 未裁决（text 算子不强制 `accepts`） | 本批新增均为 `kind==='judge'`，天然在 `accepts` 分母内；TC-020/021 的 text 分支仍记「待裁决」 |
| 6 | T1 的 7 行文案改写未进 `semantic-map.json` | 句仍在原位、载体仍是 `permissionWrite`（只把 `scope` 参数从长句换成短标签），不是「逻辑失承载」。本批以 §6.3 逐句对照记账；若审计要求机器可读，T2 补 7 行 `rewrite` 并新建批次（需 base 重建取行号） |
| 7 | §0 体系必填项仍登记 T0 批次 | T0 为零 diff 批（0 行）；T1 的改文案行未进语义映射（见上条），故不改批次号，避免「有批次无行」的假账 |

### 6.5 验收证据

```
$ node scripts/common/checks/prose-scan.mjs --report
prose-scan ok（POLICY_PROSE=4 TEXT_PASSTHROUGH=252 TEXT_PASSTHROUGH_TREE=0 NO_CARRIER=23 DERIVABLE_FIELD=0 SECTION_PROSE=20 LEGACY_SECTION=81 DEAD_SECTION_TREE=9；…）
$ rg -c "本席未授任何命令|兜底：凡" src/docgen/builders/agents/components/renderBoundary.ts
(无输出，exit 1)
$ npm run typecheck
(无输出)
$ npm run check
check 全部通过
```

- 算子体系：`operators 90/90`、`gates 12/12`、`PRIMITIVE_ENTRY 0/54`、`shape 同类差异 0`、`orthogonal 三维重复 0`。
- 句侧：`sentences 1318/1318 files 19/19`、`unattributed 0 / logic-by-text 0`。
- 索引：`npm run index:write` → `index ok（3 个家族 / 111 条）`（算子 84→90 后重生成）。
- 提交：`bd25b31c`（`refactor(policy): structure prose fields`）。

## 7 T2 permissions / ban 迁移（改文案批，用户裁决「文本可不同、语义一致」）

### 7.1 判定表（Step 1）

| 段 | 句块 | 结构字段（视图） | 算子 | 结论 |
|---|---|---|---|---|
| permissions | 身份行 | `seat.id` → roleKind / display | `permissionPart(role)` | 可派生 |
| permissions | 档位事实 | `seat.tier` + tier 工具表 | `permissionPart(tier-head/tier-body)` | 可派生（非写席不出） |
| permissions | 平台限制 | 固定陈述（与会话无关） | `permissionPart(platform-head/body)` | 固定句式 |
| permissions | 写文件行 | `permissions.write.allow` + 档位 Write + 作用域短标签 | `permissionWrite`（无 args 取视图） | 可派生 |
| permissions | 跑命令行 | `permissions.command.allow` 短名 | `permissionCommand`（无 args 取视图） | 可派生 |
| ban | 固定禁令 | `fixedProhibitions` + `permissionGroups.label` | `fixedProhibition`（无 args 取视图） | 可派生 |
| ban | 禁止写（所有者） | 写作用域 `{ artifact, mode }` + hostNoun | `writeOwnerRule`（无 args 取视图） | 可派生 |
| ban | 禁止写（签字账 / 数据源） | `PROTECTED_WRITE_PATHS` 的 `template` | `writeForbid({ mode })` | 可派生 |
| ban | 禁止写（默认拒绝） | `pathGroups` / `spec / plan` / 本席排除项 | `writeForbid({ mode: 'deny-by-default' })` | 可派生 |
| ban | 兜底 | `ignoredArtifacts(model).length > 0` | `writeFallback`（无 args 取视图） | 可派生 |
| ban | 禁止命令 | `forbiddenGroups` 指针 | `banPart(denied-groups / env-assign)` | 固定指针句 |
| ban | 命令默认拒绝 | `commandGroupsOfModel` → run 组白名单 | `banPart(allow-groups)` | 可派生 |

### 7.2 树落点与取数机制（Step 2）

- `sections.permissions`：写 **`_shared.json`** 一份（18 席同构），由 `expandOwn` 新增的 `sections` 合并下发（同键本席优先）。
- `sections.ban`：只写 **9 个 policy 席** 的 `index.json`（不给 default 席造死树，TC-027）。
- 零参算子 + 结构化视图：`PilotCtx` 新增 `permissionView()` / `banView()`，由段函数注入；
  `permissionViewOf()` / `banViewOf()`（`boundaryInterpreter.ts`）只产 id / 路径 / 短标签，**不产整句**；固定句式住算子。
- `**` 只由 `bold` 布局给；`bold` 空子树返回空串（避免 readOnly 席出现 `****`）。
- 新增 2 个算子：`permissionPart` / `banPart`（单枚举参）；并给 `permissionWrite` / `permissionCommand` /
  `writeOwnerRule` / `fixedProhibition` / `writeForbid` / `writeFallback` 加「无 args 时取视图」的回退（同一句式不复制）。

### 7.3 读数（本批目标 / 上批实际）

| 码 | 上批（T1） | 本批（T2） | 结论 |
|---|---|---|---|
| `LEGACY_SECTION` | 81 | **54** | permissions/ban 两段均为 0（余 duty/must/conflict 各 18，属 T3/T4） |
| `TEXT_PASSTHROUGH`（渲染侧） | 252 | **144** | 下降（两段改由 judge 载体） |
| `TEXT_PASSTHROUGH`（树侧） | 0 | 0 | 不变 |
| `SECTION_PROSE` | 20 | **17** | 仍 `warn`（两段方法体内已无 CJK 字面量，余 17 在 duty/must/conflict） |
| `POLICY_PROSE` / `NO_CARRIER` / `DERIVABLE_FIELD` / `DEAD_SECTION_TREE` | 4 / 23 / 0 / 9 | 4 / 23 / 0 / 9 | 不变 |

覆盖矩阵（`node scripts/common/tools/coverage-matrix.mjs`）：`permissions 0 18`、`ban 0 9`（legacy 0 / tree 18 / 9）。

### 7.4 逐句 before/after（代表样例，语义逐条对照）

| 段 | before | after |
|---|---|---|
| permissions 档位 | 档位事实：本卡实际权限 = producer 档：Read / … 整档授予。 | 档位事实：本卡实际权限 = producer 档（Read / … 整档授予）。 |
| permissions 命令 | 跑命令：只许跑 + 缩进子列表 9 行 | 跑命令：只许跑 scs time / scs ledger gate / …（同一清单，内联分隔） |
| ban 标题 | 禁止写（后接全角冒号） | 禁止写（加粗由 bold 布局给，冒号随句去掉） |
| ban 禁止写 | 5 行段落（所有者 / 签字账 / 数据源 / 默认拒绝 / 兜底） | 5 条 bullet，文字逐条不变 |
| ban 禁止命令 | 2 行段落 | 2 条 bullet（指针句 + env 形态句，文字不变） |
| ban 默认拒绝 | 1 行段落 | 1 条 bullet（文字不变，组序不变） |

语义对照：固定禁令 2 条、禁止写 5 条、禁止命令 2 条、默认拒绝 1 条、档位事实 3 行、权限 2 行——条数与内容一一对应，只有版式（段→bullet、子列表→内联）变化。

### 7.5 产物、基线与索引

| 判据 | 实测 |
|---|---|
| 产物哈希 | `tmp/hashes/t2-before.json` vs `t2-after.json` → `changed: 18 / total 19`（18 席权限段版式变；9 个 policy 席另加 ban 段；rule 1 份不变） |
| 归属表 | `npm run attribution:write` → `attribution ok（23 份产物 / 1329 句 / 1329 句有承载者）`（1347→1329：两段改 bullet 后句数减少） |
| 基线 | 9 个 policy 席 `_baseline.json` 重签（`update-baseline: 写入 1 席` ×9）；`--check --all` → `update-baseline: 18 席一致` |
| 重签 id | `reviewer-audit` / `detective-observer` / `speaker` / `respondent-architect` / `respondent-dev` / `evidence-reader` / `reviewer-actuary` / `reviewer-ai` / `senior-sdet` |
| 索引 | `npm run index:write` → `index ok（3 个家族 / 113 条）` |
| 全量 | `npm run typecheck` 无输出；`npm run check` 末行 `check 全部通过` |

### 7.6 偏差与裁决记录（不得静默改）

| # | 项 | 处置与依据 |
|---|---|---|
| 1 | 文本允许变化 | 用户 2026-12-04 裁决：「可以允许文字不同，但是语义要保持一致」——§7.4 逐条对照 |
| 2 | `sections.permissions` 落 `_shared.json` | 用户裁决「permissions 共享、ban 逐席」；`expandOwn` 新增 `sections` 合并（同键本席优先），避免 18 份同构树 |
| 3 | 新增 2 个零参/枚举算子 | plan 未点名，但段迁移必需（树里不能写 per-seat 值）；`permissionPart` / `banPart`，算子总数 90→92，`ops:freeze ok（60 个判定算子）` |
| 4 | `bold` 空子树返回空串 | 通用修正：readOnly 席的档位事实子树为空，旧实现会输出 `****` |
| 5 | 模板 `{{HOST_RULE}}。` → `{{HOST_RULE}}` | 「。」移进 `writeOwnerRule` 的 render，使树与模板两处共用同一句式且不重复标点；`boundary-baseline.json` 9 席金样逐字节不变可证 |
| 6 | A2 未裁决 | 本批新增均为 judge，仍在 `accepts` 分母内；TC-020/021 text 分支仍记「待裁决」 |

## 8 T3 duty / conflict 迁移（零 diff 批）

### 8.1 判定表（Step 1）

| 段 | 句块 | 结构字段（视图） | 算子 | 结论 |
|---|---|---|---|---|
| duty | 触发句 | `seat.description`（`h.seatDesc`） | `dutyTrigger` | 可派生 |
| duty | 动作句 | `duty.action` 六槽（objects/scope/verb/emit/landingSubject）+ 落点三态 + outputs 列表 | `capabilityAction` | 可派生 |
| duty | 约束句 | `permissions.action.allow` / `forbid` + `permissionGroups.label` | `dutyConstraint` | 可派生 |
| conflict | 优先级链 | `conflict.order` + `rankLabels` | `conflictPriority` | 可派生 |
| conflict | 裁决条目 | `decision.cases[].result` + `phrases[c]` + `mustCarry.record` | `conflictCase`（按 `index` 逐条引用） | 可派生 |

### 8.2 树与取数（Step 2）

- `sections.duty`：`_shared.json` 一份（18 席同构），`section` + 3 `para`，每个 `para` 只放一个算子节点（TC-030：实测 `duty paras: 3 bad: 0`）。
- `sections.conflict`：`section` + 3 个 `bullets`（优先级 + 每案一节点 `conflictCase{index:0/1}`）；`gap:'none'` 保持与原排版逐字节相同。
- 取数：`PilotCtx` 新增 `dutyView()` / `conflictView()`，由 `sections.ts` 的 `dutyViewOf()` / `conflictViewOf()` 注入（只产结构化值，不产整句）。
- 新增 5 个算子：`dutyTrigger` / `capabilityAction` / `dutyConstraint` / `conflictPriority` / `conflictCase`；算子总数 92→97，`ops:freeze ok（65 个判定算子）`。

### 8.3 读数（本批 / 上批）

| 码 | 上批（T2） | 本批（T3） | 结论 |
|---|---|---|---|
| `LEGACY_SECTION` | 54 | **18** | duty / conflict 两段均 0（余 `must` 18，属 T4） |
| `TEXT_PASSTHROUGH`（渲染侧） | 144 | **36** | 下降（`statementTextSequence` 载体被 5 个 judge 载体取代） |
| `TEXT_PASSTHROUGH`（树侧） | 0 | 0 | 不变 |
| `SECTION_PROSE` | 17 | **4** | 仍 `warn`（余 4 在 `must` 段方法体） |
| `NO_CARRIER` | 23 | 23 | 不上升（返工见 §8.6 第 2 条） |
| `POLICY_PROSE` / `DERIVABLE_FIELD` / `DEAD_SECTION_TREE` | 4 / 0 / 9 | 4 / 0 / 9 | 不变 |

覆盖矩阵：`duty 0 18`、`conflict 0 18`（legacy 0 / tree 18）。

### 8.4 产物与逐句对照（零 diff）

| 判据 | 实测 |
|---|---|
| 19 份哈希 | `tmp/hashes/t3-before.json` vs `t3-after.json` 逐条 `Compare-Object` → `same files: 19` |
| 逐句文本 | 与迁移前逐字相同（`gap:'none'` + 三个 `para` / 三条 bullet 保持原换行）；变化只在**载体**：`statementTextSequence` ×1 → `dutyTrigger` + `capabilityAction` + `dutyConstraint`；`statementTextSequence` ×1 → `conflictPriority` + `conflictCase`×2 |
| 归属表 | `attribution ok（23 份产物 / 1329 句 / 1329 句有承载者）` |
| 基线 | 零 diff 批：`_baseline.json` 未改（`update-baseline --check --all` 仍 `18 席一致`） |

### 8.5 上游签字（补登）

见 §0.1：用户 2026-12-04 对话授权「视为已签，直接开工 T3」，`§11-1/2/3 已签 2026-12-04` 三条逐条落账；上游正文未同步，按现写法执行。

### 8.6 偏差与返工记录（不得静默改）

| # | 项 | 处置与依据 |
|---|---|---|
| 1 | plan 名 `seatDescription` → 实际 `dutyTrigger` | `seatDescription` 已被 frontmatter 段占用（无「触发：」前缀）；复用会污染 `description:` 行，故新增 `dutyTrigger` 承载「触发：」句式 |
| 2 | `conflict` 由「单算子多行」改为「每案一节点（index 0/1）」 | 初版 `conflictCase` 一次返回多行；`bullets` 逐行加 `- ` 后多行 op 文本在归属表里无法逐句定位 → `NO_CARRIER` 23→59（+36 = 2 句 × 18 席）。改为每案一节点（18 席实测均 2 条裁决）后回到 23；未改 `attribution.mjs` |
| 3 | `- ` 前缀由 `bullets` 布局给 | 初版把 `- ` 写进算子 render，被 `markdown-generation` 的 `bullet-splice` 判红（`operators.ts:1113`）；已改回布局给 |
| 4 | 树落 `_shared.json` | 与 T2 同机制（`expandOwn` 合并 sections），避免 18 份同构树 |
| 5 | TC-044 未满足 | `dimension:` 键形态 0 席 / `perspective` 22 处；§11 第 7 条（改名）另立批，按用户裁决不阻塞 T3 |

### 8.7 验收证据

```
$ node scripts/common/checks/prose-scan.mjs --report
prose-scan ok（TEXT_PASSTHROUGH=36 LEGACY_SECTION=18 SECTION_PROSE=4 NO_CARRIER=23 …）
$ node scripts/common/tools/coverage-matrix.mjs
duty	0	18	72	0	0
conflict	0	18	72	0	0
$ npm run typecheck
(无输出)
$ npm run check
check 全部通过
```

## 9 T4 must 迁移（改文案批：去掉 1 个空行）

### 9.1 判定表（Step 1）

| 句块 | 结构字段（视图） | 算子 | 结论 |
|---|---|---|---|
| 时机行 | `timing` → `h.timingText` | `mustTimingLine` | 可派生 |
| 全局规则 | `globalRules[].text`（每席 2 条，来自共享） | `globalRuleLine{index:0/1}` | 可派生 |
| 判定落点 | `landingOf` 三态 | `landingLine` | 可派生 |
| 编号项 | `must[].targets[]` + `renderRule` | `mustItems` | 可派生 |

### 9.2 树与取数（Step 2–3）

- `sections.must` 写 `_shared.json`：`section` + 4 个 `quote` + 1 个 `bullets`；`gap:'none'` 与原排版一致。
- 取数：`PilotCtx.mustView()`（`mustViewOf` 注入，只产结构化值）。
- 新增 4 个算子：`mustTimingLine` / `globalRuleLine` / `landingLine` / `mustItems`；算子总数 97→101，`ops:freeze ok（69 个判定算子）`。
- `globalRules[*].criterion`：`answer-all-rows` / `evidence-recomputable`（`2/2`，`node -e` 实算）；`statementTextGlobalRule` 不再落树。

### 9.3 读数（本批 / 上批）

| 码 | 上批（T3） | 本批（T4） | 结论 |
|---|---|---|---|
| `LEGACY_SECTION` | 18 | **0** | 五段全部迁移完成 |
| `TEXT_PASSTHROUGH`（渲染侧 / 树侧） | 36 / 0 | **0 / 0** | 达标 |
| `SECTION_PROSE` | 4 | **0** | 五段方法体内 CJK 字面量归零 |
| `NO_CARRIER` | 23 | **0** | 见 §9.5 第 1 条（归属增强后全部有算子载体） |
| `POLICY_PROSE` / `DERIVABLE_FIELD` / `DEAD_SECTION_TREE` | 4 / 0 / 9 | 4 / 0 / 9 | 不变（POLICY 余 `escalation.forms`，死树待 T5） |

覆盖矩阵：`must 0 18`。

### 9.4 逐句对照（唯一变化：空行）

| 位置 | before | after |
|---|---|---|
| 「一定会」段 | `> 判定写回 X。` 与 `- 1｜…` 之间有一空行 | 无空行（`section gap:'none'` 直连 quote 与 bullets） |
| 其余 | — | 逐字不变（quote 4 行、编号项文本、尾部句号均一致） |

- 产物哈希：`tmp/hashes/t4-before.json` vs `t4-after.json` → `changed: 18`（每席少 1 个空行）。
- 载体：`mustTiming` / `statementTextGlobalRule` / `landingNote` → `mustTimingLine` / `globalRuleLine`×2 / `landingLine` / `mustItems`。

### 9.5 偏差与返工记录（不得静默改）

| # | 项 | 处置与依据 |
|---|---|---|
| 1 | 归属表 `carrierSpans` 增强 | 视图里先算嵌套算子、后出外层句，叶子顺序 ≠ 文本顺序；多行算子（bullets / quote 加前缀）整串匹配不到。改为「先 cursor、再从 0 找；多行按行回找」，`NO_CARRIER` 23→0（输出项 / 越界步骤等此前被 `layout:text` 兜底的句子都有了算子载体） |
| 2 | 暴露并修正 2 处悬空 `judgedBy` | `escalationSteps.judgedBy='escalation:steps'`、`escalationAftermath.judgedBy='escalation:aftermath'` 都不是已登记算子；归属增强后 6 句越界步骤被判 `logic-by-text`（`gates 11/12`）。改为 `sequenceStatement` / `escalationStatement` 后 `gates 12/12`、`logic-by-text=0` |
| 3 | `criterion` 新增 1 个 id | `answer-all-rows`（当前无 criterion 注册表，kebab id；`evidence-recomputable` 复用既有） |
| 4 | 少 1 个空行 | `section` 的 `gap` 只有 `blank/none`，无法只在一处插空行；按「语义一致」接受，逐句对照见 §9.4 |
| 5 | 基线 | `_baseline.json` 未改（比对的 4 字段未变），`update-baseline --check --all` → `18 席一致`；本批「基线变动份数 = 0」，与 plan 字面「= 改动席数」不符，按实际记账 |

### 9.6 验收证据

```
$ node scripts/common/checks/prose-scan.mjs --report
prose-scan ok（POLICY_PROSE=4 TEXT_PASSTHROUGH=0 NO_CARRIER=0 SECTION_PROSE=0 LEGACY_SECTION=0 DEAD_SECTION_TREE=9 …）
$ node -e "…globalRules[*].criterion…"
2/2
$ npm run typecheck
(无输出)
$ npm run check
check 全部通过
$ node scripts/common/checks/check-operator-system.mjs
gates 12/12
```

## 10 T5 收口（切红 + 清理）

### 10.1 步骤与结果（Step 1–6）

| 步 | 改动 | 结果 |
|---|---|---|
| 1 | `SECTION_PROSE` 的 finding `level` 改 `red`；`check-expressiveness.run()` 把散文 findings 并入 `findings`（唯一合并点）；`check-all` 的 `expressiveness` 改为 `--check` 调用 | `npm run check` 中 expressiveness `ok（check）`，七码任一非 0 即阻断 |
| 2 | 删 `boundary.kind`：`sections.ts` 的 ban / escalation 两处 gating 改 `writesOf(M)`；`checks.ts` 的局部 `const writes` 删除、改 `writesDetail()`（保留 footprint 四路明细）；`boundaryBad` 只留空字段（`BOUNDARY_*` 码退役）；18 份模型删 `boundary` 键 | `rg '"kind": "(policy\|default)"' data/.../jsons` 无输出；`rg "const writes = seatArts" src` 无输出（单源在 `verify/writes.ts`） |
| 3 | 删 9 棵非 policy 席 `sections.escalation`（reviewer-backend / frontend / interaction / ops / product / qa / reader / security / ui） | `DEAD_SECTION_TREE` 9 → **0** |
| 4 | `operator-audit.json`（`total / scanned / rows` 三键，最小化） | 由 `scripts/common/tools/operator-audit.mjs` 已产出（`check-all` 每次重写），本批只核字段 |
| 5 | 红/绿各一次 | 见 §10.3 |
| 6 | Commit | `feat(gate): block on prose findings at exit` |

### 10.2 七码终值与可核面

出处：`node scripts/common/checks/prose-scan.mjs --report` 首行原文：

```
POLICY_PROSE=0 TEXT_PASSTHROUGH=0 TEXT_PASSTHROUGH_TREE=0 NO_CARRIER=0
DERIVABLE_FIELD=0 SECTION_PROSE=0 LEGACY_SECTION=0 DEAD_SECTION_TREE=0
```

| 判据 | 实测 |
|---|---|
| `boundary.kind` 数据残留 | `rg -c '"kind": "(policy\|default)"' data/docgen/models/agents/jsons` → 无输出（0） |
| 代码残留 | 仅 `prose-scan.mjs` 的 `DERIVABLE_FIELD` 守卫读 `model.boundary?.kind`（TC-017 要求「加回来要红」，故意保留）；其余命中均为注释 / 测试名 |
| `boundaryText` / `DEFAULT_BOUNDARY` | `rg -c "boundaryText\|DEFAULT_BOUNDARY" src scripts output` → 无输出（0） |
| `writes` 单源 | `rg "const writes = seatArts" src` → 无输出；`verify/writes.ts` 导出 `writesOf` / `writesDetail` |
| `operator-audit.json` | 键 `total,scanned,rows` |

### 10.3 红 / 绿各一次（Step 5）

| 场景 | 命令 | 实测 |
|---|---|---|
| 红：注入一条长句 | `node scripts/common/checks/prose-scan.mjs --check --facts tmp/facts-bad.json`（`review.ledger.hostRule` 换成整句） | 首行 `POLICY_PROSE=1 …`；退出码 **1** |
| 绿：复原 | `node scripts/common/checks/prose-scan.mjs --check` | 七码全 0；退出码 **0** |
| 合并入口 | `node scripts/common/checks/check-expressiveness.mjs --check` | `ok（check）… POLICY_PROSE=0 …`；退出码 **0** |

### 10.4 偏差与口径（不得静默改）

| # | 项 | 处置与依据 |
|---|---|---|
| 1 | plan 写「3 处 gating」 | 实为 **2 处**：`permissions` 的 gating 已在 T2 随段迁移删除，只剩 `ban` / `escalation`；两处均改 `writesOf(M)` |
| 2 | plan 写「7 处测试断言」 | 实改 **5 个文件**（boundary-source / render-sections / command-single-source / boundary-write-policy / verify-negatives）；T2/T3 已提前改掉部分断言 |
| 3 | `escalation.forms` 未在 plan T5 列出 | 验收要求「七码全 0」，故本批补 `obligationLine` 算子（id + vars，结构化）替代 `forms`；`POLICY_PROSE` 4 → 0 |
| 4 | `boundaryBad` 字段保留为空 | 报告面（`checks.ts` 返回、verify-negatives）兼容；`BOUNDARY_KIND_UNKNOWN` / `BOUNDARY_TEXT_MISSING` / `BOUNDARY_TEXT_WHITESPACE` / `BOUNDARY_POLICY_NONWRITER` 四码退役 |
| 5 | `DERIVABLE_FIELD` 守卫保留 | TC-017 要求「字段加回来且与派生值不一致必须红」；故 `prose-scan.mjs` 仍读 `boundary.kind`，技术债以注释标明 |
| 6 | 产物零 diff | `tmp/hashes/t5-before.json` vs `t6-now.json`（T5 之后状态）→ `same=19 changed=0`（删字段 / 删死树 / forms→算子均不改产物文本） |

### 10.5 验收证据

```
$ node scripts/common/checks/prose-scan.mjs --report
prose-scan ok（POLICY_PROSE=0 TEXT_PASSTHROUGH=0 NO_CARRIER=0 DERIVABLE_FIELD=0 SECTION_PROSE=0 LEGACY_SECTION=0 DEAD_SECTION_TREE=0 …）
$ npm run typecheck
(无输出)
$ npm run check
check 全部通过
```

## 11 T6 终验与回滚演练

### 11.1 哈希（Step 1）

```
$ node tmp/compare-hashes.mjs tmp/hashes/t6-now.json tmp/hashes/t5-before.json
same=19 changed=0 total=19
$ node tmp/compare-hashes.mjs tmp/hashes/t6-now.json tmp/hashes/t0-prose-scan-before.json
same=1 changed=18 total=19
```

| 判据 | 实测 |
|---|---|
| 对 T5 前 | `same=19 changed=0`（T5 零 diff，同 §10.4 第 6 条） |
| 对 T0 起点 | `same=1 changed=18`：18 份 = T1 改 7 席 / T2 改 18 席 / T4 改 18 席（§6 / §7 / §9）；未变的 1 份是 `output/rules/evidence-before-conclusion.md` |
| 未声明 diff | 0 份 |

### 11.2 三批 revert 演练（Step 2）

载体：`git clone` 独立副本 + `node_modules` junction（worktree 的 `.git` 是文件，见 §11.5）；每批「revert → 重生成 + `index:write` → `check`」。

| 批 | 日志锚 | 结果 |
|---|---|---|
| ①T0 | `tmp/t6-t0-out.txt` | 末行 `check 全部通过`；`git show --name-only --format=%h ab215448` 含 `scripts/common/checks/prose-scan.mjs`，revert 即消失 |
| ②T5 | `tmp/t6-t5c-out.txt` | 末行 `check 全部通过`；`baseline 19/19`；`POLICY_PROSE=4 TEXT_PASSTHROUGH=0 NO_CARRIER=0`（回 T4 值） |
| ③T1 | `tmp/t6-t1b-out.txt` | 末行 `check 全部通过`；`baseline 19/19`；`POLICY_PROSE=27 TEXT_PASSTHROUGH=279 NO_CARRIER=23`（在 T0 基线内） |

### 11.3 未承接可判面（Step 3）

| 判据 | 命令 | 实测 |
|---|---|---|
| 路径穿越 | `node scripts/common/checks/prose-scan.mjs --root ..\..` | 首行 `prose-scan: --root 不得含路径穿越段（..\..）`；退出码 2 |
| 幂等 | 两次 `--report` 落 `tmp/t6-idem-a.txt` / `-b.txt` | `IDEMPOTENT=ok`（同哈希） |
| 增量 ≤ 10% | `Measure-Command` 各一次 | `scan_secs=0.19` / `check_secs=217.4` → 0.09% ≤ 10% |

### 11.4 七码逐批终值（Step 4）

| 码 | T0 | T1 | T2 | T3 | T4 | T5 | T6 |
|---|---|---|---|---|---|---|---|
| `POLICY_PROSE` | 27 | 4 | 4 | 4 | 4 | 0 | 0 |
| `TEXT_PASSTHROUGH`（渲染侧） | 279 | 252 | 144 | 36 | 0 | 0 | 0 |
| `TEXT_PASSTHROUGH`（树侧） | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `NO_CARRIER` | 23 | 23 | 23 | 23 | 0 | 0 | 0 |
| `DERIVABLE_FIELD` | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `SECTION_PROSE` | 20 | 20 | 17 | 4 | 0 | 0 | 0 |
| `LEGACY_SECTION` | 81 | 81 | 54 | 18 | 0 | 0 | 0 |
| `DEAD_SECTION_TREE` | 9 | 9 | 9 | 9 | 9 | 0 | 0 |

出处：§1 / §6 / §7 / §8.3 / §9.3 / §10.2；T6 为本批 `--report` 实测（全 0）。

### 11.5 偏差与口径（不得静默改）

| # | 项 | 处置与依据 |
|---|---|---|
| 1 | 演练用 clone | worktree 的 `.git` 是文件，`coldRepo keepGit=true` 断言失败；改 `git clone` + junction，演练后删目录 |
| 2 | 先重生成再 `check` | `tmp/t6-t5-err.txt` 首行 `INDEX_STALE`、`tmp/t6-t1-err.txt` 首行 `Mismatch: …reviewer-audit.md`；补生成后通过 |
| 3 | `t5-after.json` 未落盘 | 改用 `t6-now.json` vs `t5-before.json` → `same=19`；§10.4 第 6 条同步改锚 |
| 4 | 性能只记单次 | 写 §11.3 单次读数，不写未落盘的三次中位 |

### 11.6 验收证据

```
$ node scripts/common/checks/prose-scan.mjs --report
prose-scan ok（POLICY_PROSE=0 … DEAD_SECTION_TREE=0；…；report）
$ node scripts/check-all.mjs
check 全部通过
```
