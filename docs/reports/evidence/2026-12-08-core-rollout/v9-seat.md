# V-9 点名席判定表 + 四门复跑（`reviewer-ai`）

> 判据源：PRD §5.3 五条（`docs/prd/20261208171501-core-rollout/index.md:272`「### 5.3 V-9 选席判据（2026-12-08 回填）」…`:284`「点名规则：B2 开工前由用户点名 1 席；点名前 V-9 不判绿」）；口径修正 spec D-11（`docs/superpowers/specs/2026-12-08-core-rollout-design.md:278`）。
> 谁看 = 评审席；看什么 = 谁点名、点名时间、逐席五列、点名结论、四门 G1–G4b 的 exit 与首行码。

- **适用范围**：仓库 `d:\Seed\retro-skills`，分支 `feat/core-rollout`（HEAD `27fb47ed`）；对象件 = `data/docgen/models/agents/jsons/<14 席>/index.json` 的**历史快照 `58bcd31e`**，以及现行 `data/docgen/models/agents/jsons/**` 与 `output/agents/*.md`。
- **回答目标**：V-9（TC-066 / TC-067 / TC-068 / TC-069）要回答——① 五条判据逐席机判结果是什么；② 点名席是哪一席、凭什么；③ 点名是否早于 B2 开工；④ 四门 G1–G4b 是否全过。

## 0 三件必须先说明（计划偏差与复算基准）

**① 本表是事后补建，不是 B2 开工前点名的。** 计划 Task 12 的 Step 1–4 要求点名表早于 Task 4（B2）提交，实际施工已过 B2（`185b3835` / `eedac346`）、B3、B3b、B3c、B3d、B4、B5、V-8 之后才做本表；现场已无法重放点名——`triggers[].perspective` 已改名 `seat.dimension`、`doGap` 已清零（`rg '"doGap"' data/docgen/models/agents/jsons` 0 命中）、seat 级 `action.scope` 已删槽。故按裁定 F，改用 **B2 的父 commit `58bcd31e`** 的历史快照复算五条判据。复算基准 commit 的取法：

```powershell
git rev-parse 185b3835^
```
```
58bcd31e29cbaa91ba45be0f3998fe1e7f73d0f9
```

**② 「点名时间早于 B2 首个 commit」这条流程判据不成立（实际晚于）。** 逐条时间线（`git log -1 --format="%h %ad %s" --date=format:"%Y-%m-%d %H:%M" <sha>`）：

| commit | 时间 | 说明 |
|---|---|---|
| `58bcd31e` | 2026-12-08 21:06 | B2 开工前的最后快照 = **复算基准** |
| `185b3835` | 2026-12-08 21:30 | **B2 首个 commit**（`refactor(models): zero-diff migration of six slot groups (B2)`） |
| `eedac346` | 2026-12-08 21:43 | B2 第二个 commit（`fix(models): register manner.qualifier and restore minimal diff (B2)`） |
| 本表 | 2026-12-09 07:49 | 点名时间，**晚于 B2 首个 commit `185b3835` 约 10 小时** |

→ 流程判据（spec S-44「点名在 B2 开工前完成」、PRD:284「B2 开工前由用户点名 1 席」）**不满足**，本表不得写成满足。判据 1–5 的**语义**仍可复算（历史快照在），但「点名早于 B2」这一时序要求已不可挽回地失守，按 TC-069 记偏差并转 spec §7 P1-13 同类处置。附带更正：计划与派发写的「B2 首个 commit `eedac346`」与事实不符——`eedac346` 是 B2 的**第二个** commit，首个是 `185b3835`（两者同属 B2 批，`58bcd31e` 是 `185b3835` 的父）。

**③ 用户未点名，由主 agent 依判据机选。** 计划 Step 2 写「按候选表和用户点名填表」，本轮**无用户点名**（PRD:326「用户点名；执行方记录」这一行因此无法按原样满足）。按裁定 G：由实现方依五条判据机选一个「五列全 `true`」的席作点名席，优先评审类、卡面信息量大的席；`reviewer-ui` 因判据⑤不满足只作 B3b 附加复跑、不进主判定。下表「谁点名」列即记此事。

## 1 Step 1：逐席跑五条判据（命令取数，不手选）

判据五列与 PRD §5.3 逐条对应：① 非 `senior-sdet`（V-8 试点）② 非 `evidence-reader`（B3c 对象）③ 算子是 `dispatchReview` ④ 同时有 `triggers[].perspective` 与 `action.scope`（B2 前口径）⑤ 无 `doGap`。

**取数命令**（`tmp/` 被 `.gitignore:29` 覆盖、不入库；复跑时按下方内容落盘为 `tmp/v9-probe.mjs` 再跑）：

```js
// tmp/v9-probe.mjs —— 历史快照 58bcd31e 逐席机判五条判据
import { execSync } from 'node:child_process'

const REF = '58bcd31e'
const DIR = 'data/docgen/models/agents/jsons/'
const seats = execSync(`git ls-tree --name-only ${REF} ${DIR}`, { encoding: 'utf8' })
  .trim().split(/\r?\n/).filter((p) => !p.endsWith('_shared.json'))
  .map((p) => p.split('/').filter(Boolean).pop()).sort()

const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k)
for (const s of seats) {
  const text = execSync(`git show ${REF}:${DIR}${s}/index.json`, { encoding: 'utf8' })
  const m = JSON.parse(text)
  const persp = ((m.seat && m.seat.triggers) || []).some((t) => has(t, 'perspective'))
  const scope = has(m.duty && m.duty.action, 'scope')
  const c3 = JSON.stringify((m.seat && m.seat.description) || {}).includes('dispatchReview')
  console.log([
    s, s !== 'senior-sdet', s !== 'evidence-reader', c3, persp && scope, !text.includes('"doGap"'),
  ].join('\t'))
}
```

```powershell
node tmp/v9-probe.mjs
```
```
seat	c1_not_senior_sdet	c2_not_evidence_reader	c3_dispatchReview	c4_perspective_and_scope	c5_no_doGap
evidence-reader	true	false	false	false	true
reviewer-actuary	true	true	true	true	true
reviewer-ai	true	true	true	true	true
reviewer-audit	true	true	false	false	true
reviewer-backend	true	true	true	true	true
reviewer-frontend	true	true	true	true	true
reviewer-interaction	true	true	true	true	false
reviewer-ops	true	true	true	true	true
reviewer-product	true	true	true	true	false
reviewer-qa	true	true	true	true	true
reviewer-reader	true	true	true	true	true
reviewer-security	true	true	true	true	true
reviewer-ui	true	true	true	true	false
senior-sdet	false	true	false	false	true
```

逐点复核可用（每席一条，原始证据）：

```powershell
git show 58bcd31e:data/docgen/models/agents/jsons/reviewer-ai/index.json
```

### 1.1 逐席五列判定表（14 席全列）

| 席 | ①非 `senior-sdet` | ②非 `evidence-reader` | ③算子是 `dispatchReview` | ④同时有 `triggers[].perspective` 与 `action.scope` | ⑤无 `doGap` | 结论 |
|---|---|---|---|---|---|---|
| `evidence-reader` | true | **false** | — | — | — | **违反判据②**（B3c 对象，PRD:277）→ 违规，不得点名 |
| `reviewer-actuary` | true | true | true | true | true | 点名可用（候选，未选） |
| `reviewer-ai` | true | true | true | true | true | **点名席**（机选，见 §2） |
| `reviewer-audit` | true | true | **false** | **false** | true | 违反判据③④（`description` 无 `dispatchReview`；`triggers[]` 无 `perspective`）→ 不得点名 |
| `reviewer-backend` | true | true | true | true | true | 点名可用（候选，未选） |
| `reviewer-frontend` | true | true | true | true | true | 点名可用（候选，未选） |
| `reviewer-interaction` | true | true | true | true | **false** | 违反判据⑤（带 `doGap`）→ 只作 B3b 附加复跑候选，不进主判定 |
| `reviewer-ops` | true | true | true | true | true | 点名可用（候选，未选） |
| `reviewer-product` | true | true | true | true | **false** | 违反判据⑤（带 `doGap`）→ 只作 B3b 附加复跑候选，不进主判定 |
| `reviewer-qa` | true | true | true | true | true | 点名可用（候选，未选） |
| `reviewer-reader` | true | true | true | true | true | 点名可用（候选，未选） |
| `reviewer-security` | true | true | true | true | true | 点名可用（候选，未选） |
| `reviewer-ui` | true | true | true | true | **false** | 只作 B3b 附加复跑，**不进主判定**（TC-068 / PRD:280） |
| `senior-sdet` | **false** | true | — | — | — | **违反判据①**（V-8 试点 `senior-sdet`，PRD:276）→ 违规，不得点名 |

「`—`」说明（不适用）：`senior-sdet` 与 `evidence-reader` 已分别在判据①/②判红，按计划 Step 2 表头模板后续列不再核，故写 `—`；二者实测值留痕（供复核，不改变结论）：`senior-sdet` ③false ④false ⑤true；`evidence-reader` ③false ④false ⑤true。

**五列统计**（取自上方机判输出）：14 席中五列全 `true` = **8 席**（`reviewer-actuary`、`reviewer-ai`、`reviewer-backend`、`reviewer-frontend`、`reviewer-ops`、`reviewer-qa`、`reviewer-reader`、`reviewer-security`）；判据① false 1 席（`senior-sdet`）；判据② false 1 席（`evidence-reader`）；判据③ false 3 席（`evidence-reader`、`reviewer-audit`、`senior-sdet`）；判据④ false 3 席（同上）；判据⑤ false 3 席（`reviewer-interaction`、`reviewer-product`、`reviewer-ui`，即 `doGap` 三席）。

> 与 PRD:282 的对照：「当前候选（满足 1–5）：`reviewer-backend`、`reviewer-frontend`、`reviewer-qa` 等」——实测候选 8 席，PRD 的「等」已涵盖多出的 5 席，无冲突。PRD:280 只点名 `reviewer-ui` 带 `doGap`，实测带 `doGap` 的是**三席**（另两席 `reviewer-interaction` / `reviewer-product`），差异记于本表与应交报告；不影响 `reviewer-ui` 的处置（仍只作 B3b 附加复跑）。

## 2 点名席与理由（谁点名 = 主 agent 依判据机选）

**点名席 = `reviewer-ai`。**

- **点名方式**：用户未点名 → 主 agent 依判据机选（裁定 G）。机选规则 = 「五列全 `true`」+ 优先评审类 + 卡面信息量大；不满足的席一律排除（见 §1.1 结论列）。
- **理由一（判据侧）**：`reviewer-ai` 五条全过——① 非 `senior-sdet` ② 非 `evidence-reader` ③ `seat.description.children[0].op = "dispatchReview"`（与多数 reviewer 席同族）④ 历史快照 `58bcd31e` 同时有 `seat.triggers[0].perspective = "ai-engineering"` 与 `duty.action.scope`（复刻 `respondent-dev` 的「`scope` 双写」条件，PRD:279）⑤ 无 `doGap`（不混入 B3b 改字节）。
- **理由二（信息量侧）**：候选 8 席里卡面最大者是 `reviewer-ai`——`output/agents/reviewer-ai.md` = 6027 B / 117 行，候选集内第 1（次席 `reviewer-actuary` 5677 B / 114 行）；且它命中 4 类触发对象（`rule`、`skill`、`agents`、`ai-doc`），覆盖面最宽。
- **为什么不用 `reviewer-actuary` / `reviewer-backend` / `reviewer-frontend` / `reviewer-ops` / `reviewer-qa` / `reviewer-reader` / `reviewer-security`**：同样五列全过，仅在「卡面信息量」这一加权项上低于 `reviewer-ai`；它们保留作备选，若点名席复跑中途不可用可顺位替换。
- **为什么不进主判定的四席**：`reviewer-ui` / `reviewer-interaction` / `reviewer-product`（判据⑤ false）与 `reviewer-audit`（判据③④ false）均已判红或降级；`senior-sdet`（判据①）、`evidence-reader`（判据②）属违规席（TC-067 的两种负例：假设点名它们即判红）。

## 3 点名前 V-9 不判绿

未点名时，V-9 的结论必须是「**未判**」，不得判绿、不得挂起为「部分通过」。两类替代都无效：

- 不得以 MVP 的复制 subagent 顶替（PRD:254 原文 `MVP 的复制 subagent（§1.5）只证明单槽可复制，不替代本项`）——复制 subagent 证的是「同一槽位能复制出一份」，证不了「换一个席、只给 skill 与脚本，仍能完成改造并过四门」。
- 不得以「候选表非空」顶替点名（PRD:284 原文 `点名前 V-9 不判绿`）——候选表只说明「有席可选」，不说明「已选、已复跑」。

本表的落点因此是：**判据五列已复算（§1.1），点名已定（§2），但流程判据「点名早于 B2」不成立（§0②）**；四门（§4）在本轮 HEAD 上全过，属「点名席 `reviewer-ai` 在当前树上的四门复跑」，不等于「换人复跑」的完整达标——TC-069 的「未点名 → 未判」与本文档并存，两件事分别留痕。

## 4 Step 5：B5 之后复跑四门（G1–G4b）并回填

四条命令均只读、不写盘；退出码与首行码照录实测（分支 `feat/core-rollout`，HEAD `27fb47ed`）。

| 门 | 命令 | 退出码 | 结论（首行码照录） |
|---|---|---|---|
| G1 | `node scripts/common/checks/check-vocab.mjs --carrier agent --gate G1` | 0 | **pass**：`VOCAB_NOT_APPROVED : 0` / `TRIGGER_ID_UNREGISTERED : 0` / `G1 : pass`，`scan_scope=data/docgen/models/vocab-approvals.jsonl seats_scanned=14` |
| G2 | `node scripts/common/checks/check-contracts.mjs --carrier agent --run` | 0 | `CONTRACT_MISSING : 0` / `CONTRACT_EXAMPLE_FAIL : 0`，`scan_scope=data/docgen/models/contracts/agent/** seats_scanned=4` → 载体判据全 0 |
| G3 | `node scripts/common/checks/check-single-source.mjs --carrier agent --tier T1` | 0 | `RENDER_DRIFT : 0`（另 `CONTENT_IN_CODE : 0` / `SAME_TEXT_ACROSS_SEATS : 0`），`scan_scope=data/docgen/models/agents/jsons/*/index.json seats_scanned=14` → `RENDER_DRIFT : 0` + `scan_scope` / `seats_scanned` 两字段齐 |
| G4a | `node scripts/common/checks/check-attribution.mjs --carrier agent` | 0 | **三码 0 + 1 码登记残余 14**：`STRUCT_FIELD_IN_DATA : 0` / `CONTENT_NOT_ID : 0` / `DISPLAY_UNMARKED : 0` / `FORM_IMPL_IN_DATA : 14`；`FORM_IMPL_RESIDUAL : 14` 为登记残余（裁定 D），**不写成「四码全 0」**，`seats_scanned=14` |
| G4b | 以 `docs/reports/evidence/2026-12-08-core-rollout/v8-reading.md` 结论为准（本 Task 不另跑冷读） | — | **G4b 以 V-8 为准：两实例不同 → 成立；8/8 未达**。答题实例 `answer-20261209003127` ≠ 判卷实例 `judge-5e8835acf53c`（未自证自判）；冷读实际 **7/8**（裁定 E：第 8 问「词表 id」在卡面无对应字段，按严格口径 0 分） |

实测原始输出（逐门首行起照录）：

```
G1  > VOCAB_NOT_APPROVED : 0 / TRIGGER_ID_UNREGISTERED : 0 / G1 : pass / scan_scope=data/docgen/models/vocab-approvals.jsonl seats_scanned=14
G2  > CONTRACT_MISSING : 0 / CONTRACT_EXAMPLE_FAIL : 0 / scan_scope=data/docgen/models/contracts/agent/** seats_scanned=4
G3  > RENDER_DRIFT : 0 / CONTENT_IN_CODE : 0 / SAME_TEXT_ACROSS_SEATS : 0 / scan_scope=data/docgen/models/agents/jsons/*/index.json seats_scanned=14
G4a > STRUCT_FIELD_IN_DATA : 0 / FORM_IMPL_IN_DATA : 14 / CONTENT_NOT_ID : 0 / DISPLAY_UNMARKED : 0 / FORM_IMPL_RESIDUAL : 14 / scan_scope=data/docgen/models/agents/jsons/** seats_scanned=14
```

**红门**：无。`FORM_IMPL_IN_DATA : 14` 不是本轮新红的门——它是 `FORM_IMPL_BASELINE = 14` 的登记残余（裁定 D，构成 = 10 处 `duty.action.objects[0]` 内嵌 `、` + 4 处 `joiner`/`lastJoiner` 传字形），exit 仍为 0；超出基线才判红。

## 5 Step 6：判据 3 的机判命令 + 判据 4 在 B2 后的历史核对口径

**判据 3（算子是 `dispatchReview`）的机判命令**——就是 §1 取数脚本的**第 4 列输出**（即表头 `c3_dispatchReview`，输出表中第 4 列 / §1.1 表第「③」列）：

```js
const c3 = JSON.stringify((m.seat && m.seat.description) || {}).includes('dispatchReview')
```

口径：读 `seat.description` 的算子名（B2 未动该结构，现行树同样可跑）；命中条件为算子串 `dispatchReview`。实测命中 11 席、不命中 3 席（`senior-sdet`、`evidence-reader`、`reviewer-audit`）。

**判据 4 在 B2 后的历史核对口径**（spec D-11）：B2 把 `triggers[].perspective` 改名 `seat.dimension`、并删掉 seat 级 `action.scope`，故 B2 后无法按字面字段核。改写为「**`seat.dimension` 存在 + `scope` 曾存在**」，历史值取 `58bcd31e`：

```powershell
# 现行树：视角字段已改名 seat.dimension（seat 级），trigger 级 perspective 已无
git grep -n dimension -- data/docgen/models/agents/jsons/reviewer-ai/index.json
# 现行树：14 席 index.json 内 seat 级 action.scope 已删槽（0 命中 → exit 1）
git grep -n scope -- data/docgen/models/agents/jsons/*/index.json
# 历史值（B2 前的最后快照）：perspective + scope 双写仍在
git show 58bcd31e:data/docgen/models/agents/jsons/reviewer-ai/index.json
```

实测（照录）：

```
$ git grep -n dimension -- .../reviewer-ai/index.json
index.json:29:            "dimension": "seat.dimension"
index.json:38:    "dimension": "ai-engineering"
index.json:466:        "id": "dimension",
index.json:633:          "id": "dimension",

$ git grep -n scope -- data/docgen/models/agents/jsons/*/index.json
（无输出）index_scope_exit=1
```

→ 现行 `reviewer-ai/index.json` 有 seat 级 `"dimension": "ai-engineering"` 与算子入参 `"dimension": "seat.dimension"`；14 席 `index.json` 内 `scope` **0 命中**（`git grep -c scope -- data/docgen/models/agents/jsons` 只在 `_shared.json:3` 与各席 `_baseline.json:2` 有命中，且是 `out-of-scope-self-disposal` 谓词名与 `_shared.json:270 "scope": "row"`，均与 seat 级 `duty.action.scope` 无关）。历史快照 `58bcd31e` 的 `reviewer-ai` 同时含 `"perspective": "ai-engineering"`（`seat.triggers[0]`）与 `"scope"`（`duty.action`）——判据 4 的历史值为 **true**，与 §1.1 第 4 列一致。

## 6 结论与遗留

- **点名席**：`reviewer-ai`（五列全 `true`；候选 8 席中卡面信息量最大 6027 B / 117 行）。
- **点名方式与时间**：用户未点名 → 主 agent 依判据机选；时间 2026-12-09 07:49（**晚于** B2 首个 commit `185b3835`，流程判据不成立，见 §0②）。
- **四门**：G1 / G2 / G3 / G4a 均 exit 0（G4a = 三码 0 + 1 码登记残余 14）；G4b 以 V-8 为准（两实例不同 → 成立；8/8 未达）。**无红门**。
- **遗留（交评审席裁决，本表不下结论）**：① 流程判据「点名早于 B2」失守，是否需要计划层面重排（spec §7 P1-13 同类问题）；② PRD:280 只写 `reviewer-ui` 带 `doGap`，实测三席带 `doGap`（另 `reviewer-interaction` / `reviewer-product`），差异是否需回填 PRD；③ 「换人复跑」本义（独立 subagent 只给 skill 与脚本、从零改造）本轮未实跑，本文档只完成「点名 + 四门」两件。
