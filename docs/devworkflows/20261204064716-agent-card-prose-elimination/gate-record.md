# gate-record：agent 卡「0 散文」收口（T0：prose-scan 七码扫描器 + 首次基线）

> 实例路径：`docs/devworkflows/20261204064716-agent-card-prose-elimination/gate-record.md`
> plan = `docs/superpowers/plans/2026-12-04-agent-card-prose-elimination.md`（T0～T6）
> spec = `docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-design.md`
> 状态：T0 已完成（扫描器 + 首次基线）；T1～T6 待执行。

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

## 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | 开工基线：工作树干净、`npm run typecheck` 0 错误、`npm run check` 末行通过 | `git status --short` 空输出；`npm run typecheck` 无输出；`npm run check` 末行 `check 全部通过` | 主 agent | 用户（待签） | 待签 |
| ② | T0 为零 diff 批：只加扫描器与单测，不改 `data/`、`output/` | `git show --stat ab215448` 5 个文件无 `data/`、`output/` 变更；`node --test scripts/common/checks/prose-scan.test.mjs` 末行 `# fail 0` | 主 agent | 审计（待签） | 待签 |
| ③@T0 | T0：七码可出数且 `--report` 退出 0；14 条单测全过；产物零 diff | `node scripts/common/checks/prose-scan.mjs --report` 首行 `POLICY_PROSE=27 … DEAD_SECTION_TREE=9`；`node --test scripts/common/checks/prose-scan.test.mjs` 末行 `# fail 0` | 主 agent | 审计（待签） | 待签 |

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
