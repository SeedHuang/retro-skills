# negative：负例对照（V-7 / TC-024）

> 批次：B1（Task 3 出口）
> 建法：`git worktree add --detach tmp/tc-core-rollout/<case> HEAD` + `node_modules` 目录联结 + `output/` 复制；注入只改副本内文件，跑完 `git worktree remove --force`。
> 口径：每行一场「副本内改一处 → 目标码从 0 变 1 → 不带 `--report` 的默认模式 exit 1」。

| 器 | 副本 | 注入点 | 命令 | 输出首行 | 退出码 |
|---|---|---|---|---|---|
| check-slots | `tmp/tc-core-rollout/tc024-1` | `reviewer-qa` 的 `seat.triggers[0].id` 改成 `随便写一句` | `node scripts/common/checks/check-slots.mjs --carrier agent --root tmp/tc-core-rollout/tc024-1` | `SLOT_UNREGISTERED : 1` | 1 |
| check-contracts | `tmp/tc-core-rollout/tc024-2` | `fixtures/contracts/agent/triggers/good.json` 的 `value[0].id` 改成 `随便写一句`（正例变不合格） | `node scripts/common/checks/check-contracts.mjs --carrier agent --run --root tmp/tc-core-rollout/tc024-2` | `CONTRACT_MISSING : 0`（次行 `CONTRACT_EXAMPLE_FAIL : 1`） | 1 |
| check-single-source | `tmp/tc-core-rollout/tc024-3` | `output/agents/reviewer-qa.md` 追加一行（渲染与盘上产物不再逐字节一致） | `node scripts/common/checks/check-single-source.mjs --carrier agent --tier T1 --root tmp/tc-core-rollout/tc024-3` | `RENDER_DRIFT : 1` | 1 |
| check-attribution | `tmp/tc-core-rollout/tc024-4` | `reviewer-qa` 的 `duty.action` 加 `"template": "动作：对{items}做评审"` | `node scripts/common/checks/check-attribution.mjs --carrier agent --root tmp/tc-core-rollout/tc024-4` | `STRUCT_FIELD_IN_DATA : 1` | 1 |

> 对照：同四份副本在**未注入前**先跑一遍——`tc024-3` 给 `RENDER_DRIFT : 0`、`tc024-1` 给 `SLOT_UNREGISTERED : 0`、`tc024-2` 给 `CONTRACT_EXAMPLE_FAIL : 0`、`tc024-4` 给 `STRUCT_FIELD_IN_DATA : 0`；四红均由注入引起，不是副本环境造成的。
> `RENDER_DRIFT` 的取数口径：`generate --check` 的 `baseline n/m` 是定值回显（`src/docgen/builders/cli.ts:240` 恒打 N/N），席级差异只体现在退出码，故该码按退出码折算（0 → `0`；非 0 → `1`）。

## 基数（B2 前 / B2 后）

> 下面这些码在 B2 前基数不为 0，故 `node --test` 里凡断言「改一处 → `CODE : 1`」的用例一律写成「副本计数 − 真件计数 = 1」；B2 后基数归零，该断言与 testcase 写的 `CODE : 1` 等价。

| 码 | 载体 | B2 前基数 | B2 后基数 | 取数命令 |
|---|---|---|---|---|
| `CONTENT_NOT_ID` | agent | 13 | 0（B2 后实测） | `node scripts/common/checks/check-attribution.mjs --carrier agent --report` |
| `DISPLAY_UNMARKED` | agent | 200 | 0（B2 后实测） | `node scripts/common/checks/check-attribution.mjs --carrier agent --report` |
| `FORM_IMPL_IN_DATA` | agent | 78 | **14（T11 后实测，残余基线）** | `node scripts/common/checks/check-attribution.mjs --carrier agent` |
| `FORM_IMPL_IN_DATA` | rule | 6 | 0（B4 后实测） | `node scripts/common/checks/check-attribution.mjs --carrier rule --report` |
| `SKILL_REF_BROKEN` | — | 2 | 0（B5 后实测） | `node scripts/common/checks/check-skill-refs.mjs --report` |
| `SKILL_REF_WARN` | — | 2 | 2（B5 后实测，非失败码） | `node scripts/common/checks/check-skill-refs.mjs --report` |

> `FORM_IMPL_IN_DATA` 的计数口径（Fix round 2 定稿）：**逐次计数**（每个命中的字符串值算 1，与席数无关，一个席可命中多次）。判据三档，口径来源 PRD `docs/prd/20261208171501-core-rollout/index.md:163`：
> ① `；`：任何字符串都算（分号连接的分句就是形态实现）。
> ② `、` / `或`：只在**形态槽**里算，槽白名单 = `joiner` `lastJoiner` `objects` `emit` `subjects` `spec` `scope` `verb` `manifest` `paths` `targets`（键名精确匹配、大小写敏感；数组元素沿用父键名）。散文/说明类槽（`gloss` `rejects` `parts` `note` `text`、`when.label`）一律不算。
> ③ `{…}`：只有「花括号内是标识符」且「能被迁移成数据枚举」的才算；正则量词（`{2}`）与路径模板里的运行期替换（`{session}` / `{task}`）不算。布局枚举 `space` / `none` 按整值等于判——但**布局节点的 `props` 子树内不判**（T11 / 裁定 D，理由见下）。
> 当前读数的构成（T11 / 裁定 D 后，agent 命令 `node scripts/common/checks/check-attribution.mjs --carrier agent` 首行组）：
> `STRUCT_FIELD_IN_DATA : 0` / `FORM_IMPL_IN_DATA : 14` / `CONTENT_NOT_ID : 0` / `DISPLAY_UNMARKED : 0` / `FORM_IMPL_RESIDUAL : 14` / exit 0。
> **旧读数 75 = `none` 61 + `、` 13 + `或` 1 已作废**，作废理由分两半：
> ① **`none` 61 处按裁定 D 的口径变更不再计入**（不作「误报」定性——PRD:163 原文确实把「布局枚举（`space` / `none`）」列为违规形态之一，此处是经裁定的口径收窄）：这 61 处全在 `sections.<段名>.props.gap`，而 `gap` 是布局注册表 `src/docgen/models/shared/layouts.ts:30` 里 `section` 布局已登记的枚举属性（`enum: ['blank','none']`，缺省 `blank`，故 `gap: "none"` 删掉会改产物）。它属「布局节点怎么摆」的节点属性，不是内容数据里自写的布局枚举字面量；PRD:163 那档判据针对的是后者（`dispatchReview.doGap` 那类）。检查器已按裁定 D 把「布局节点的 `props` 子树」从 `FORM_ENUMS` 一档排除（除布局枚举一档外其余三档在 props 内照旧判），61 → 0。
> ② **剩余 14 处 = `、` 10 + `joiner`/`lastJoiner` 4**（探针 `node tmp/probe-form-impl.mjs` 输出 `--- non-enum hits 14` 逐条列出）：10 处是 `duty.action.objects[0]` 单串内嵌 `、`（如 `spec、plan、技术方案`），算子 `src/docgen/models/shared/operators.ts:1088` 用 `a.objects.join('与')` 出句，连接符本该由代码给、数据只给语义枚举；4 处是 `seat.description.children[0].args.joiner` / `lastJoiner` 传字形 `、` / `或`，算子 `operators.ts:1387/1427/1444/1464` 把 `joiner` 当 string 必填。两类归零都要改算子入参形态（`joiner` string → 语义枚举、`capabilityAction` 消费 `duty.action.join`），属改引擎，不在 B2/B3/B4 范围。
> **基线语义**：`check-attribution.mjs` 的 `FORM_IMPL_BASELINE = 14` 是登记残余，判红口径从「>0 即红」改为「`FORM_IMPL_IN_DATA - 本次基线 > 0` 即红」；**本次基线只对「`--carrier agent` 且扫描根 = 仓根」取 14**（`baselineOf`），rule 载体与任何 `--root` 副本/子集恒为 0——否则 rule 侧与负例副本会凭空得到 14 的容忍度。残余数字**不许隐身**——实际值单列 `FORM_IMPL_RESIDUAL : <实测>` 一行（在四码行之后、`scan_scope` 之前）。
> **「新增一处即红」实测**（整目录副本，跑完即删）：**真件根** → `FORM_IMPL_IN_DATA : 14` / `FORM_IMPL_RESIDUAL : 14` / exit 0；**同一批模型复制成副本根后，未注入也已是 `14` / `14` / exit 1**（基线只对真件根生效，副本不享残余，故副本侧的绿只有真件才有）；在副本的 `reviewer-qa/index.json` 的 `duty.action.emit` 注入 `["判定；结论"]` → `FORM_IMPL_IN_DATA : 15` / `FORM_IMPL_RESIDUAL : 15` / exit 1。故副本侧的判别力看**计数越过基线**（14 → 15）而非「0 → 1」：注入必使计数涨到 15，真件仍 14 不红。判别力由三条用例常驻钉住：`TC-021c`（整目录副本 +1 → 15/15 → exit 1）、`TC-021d`（agent 单席子集 +1 → 1/1 → exit 1）、`TC-057b`（rule 副本 +1 → 1/1 → exit 1）。
> rule 侧 0（B4 后不变）：B4 把 5 处散文 gloss 改成 `clauses` 形态（连接符 `；` 搬进 `renderGloss`），第 6 处（正则里的 `；`）按正则源豁免（见下方「口径变更留痕」）。
> 口径变更留痕：更早两版读数作废——`FORM_IMPL_IN_DATA : 65`（旧判据 `、或`/`；`/`不用于：`/`{items}`，基数 64 + 夹具副本 1）与 `: 87`（Fix round 1 的单字级宽判据，把散文 `或` 与路径 `{session}` 也算进来）。
> 口径变更留痕（B4）：`；` 一档加**正则源豁免**——值所在键为 `pattern`（正则源）时 `；` 不计 `FORM_IMPL_IN_DATA`。理由与 ③ 档对量词 `{2}` 的豁免同源：字符类里的 `；` 是正则语法、不是分号连接的分句；且该值从不参与渲染（`rg "\[" output/rules/evidence-before-conclusion.md` 零命中）。只放 `pattern` 一个键，`、`/`或` 档与其它键一律不动。判别力由 `scripts/common/checks/check-attribution.test.mjs` 的「`；` 的正则源豁免只对 `pattern` 生效」一条钉住（`pattern` → 0、`joiner` → 1）。
> 口径变更留痕（T11）：`FORM_ENUMS` 一档加**布局节点 `props` 子树豁免**——遍历记住「当前值是否在某个含 `layout` 键的对象的 `props` 子树里」，在则不做整值枚举判定（除布局枚举一档外其余三档照旧）。只放宽位置、不放宽字面：同一字面 `none` 搬到 `duty.action.objects` 仍计 1。判别力由 `scripts/common/checks/check-attribution.test.mjs` 的「T11 布局节点 props 子树内的布局枚举不计」一条钉住（`props.gap` 取 `none`/`space` → 0、`objects: ['none']` → 1、`props.title` 内 `；` → 1）。

### `FORM_IMPL_IN_DATA` 排除清单（Fix round 2，共 14 处，逐条给出路径与理由）

agent 侧排除 9 处（全部是 `{`）：

| 席 | 路径 | 值 | 排除理由 |
|---|---|---|---|
| `evidence-reader` | `forms.artifact.factSummary.path` | `.session/reviews/{session}/evidence.md` | 路径模板，`{session}` 是运行期替换，不可枚举 |
| `reviewer-actuary` | `forms.artifact.issueCard.path` | `.session/reviews/{session}/issue-card.md` | 同上 |
| `reviewer-ai` | `forms.artifact.issueCard.path` | `.session/reviews/{session}/issue-card.md` | 同上 |
| `reviewer-audit` | `forms.artifact.deliveryAudit.path` | `.session/reviews/{session}/delivery-audit.md` | 同上 |
| `reviewer-audit` | `forms.artifact.escalationReport.path` | `.session/reviews/{session}/progress.md` | 同上 |
| `reviewer-audit` | `forms.artifact.roundCheck.path` | `.session/reviews/{session}/round-check.md` | 同上 |
| `reviewer-audit` | `records.roundCheck.source.template` | `.session/reviews/{session}/round-check.md` | 同上（值是路径，不是模板字面） |
| `reviewer-audit` | `records.gateRecord.source.template` | `docs/devworkflows/{task}/gate-record.md` | 同上（`{task}` 同属运行期替换） |
| `reviewer-audit` | `records.transcript.shape[1].pattern` | `^\d{2}:\d{2}:\d{2}$` | `{2}` 是正则量词，花括号内不是标识符 |

rule 侧排除 5 处（全部是散文里的 `或`，均不在形态槽）：

| 规则 | 路径 | 值 | 排除理由 |
|---|---|---|---|
| `evidence-before-conclusion` | `when.label` | `说事实或数字时` | 说明类槽，不是形态槽 |
| `evidence-before-conclusion` | `assert[1].gloss[0].rejects[1]` | `命令或锚里的路径` | 散文（`gloss.rejects`） |
| `evidence-before-conclusion` | `assert[5].gloss[0].parts[0]` | `用户要求不查时拒绝下结论或请求授权` | 散文（`gloss.parts`） |
| `evidence-before-conclusion` | `assert[6].gloss[0].parts[1]` | `引用行或引用件含结论主体与关键值` | 散文（`gloss.parts`） |
| `evidence-before-conclusion` | `assert[6].gloss[0].parts[2]` | `义务 1 或 4 缺时义务 7 记不适用` | 散文（`gloss.parts`） |

> 原「仍计数但形态上存疑」的 1 处已在 B4 按正则语法豁免（见上方「口径变更留痕（B4）」）：`evidence-before-conclusion` 的 `assert[0].allOf[1].pattern` = `^(命令[:：][^；]+；输出首行[:：]\S+|[^\s;；→（）]+:\d+(-\d+)?)` —— 其中的 `；` 在正则字符类里，不是分号连接的分句，且该值不参与渲染；豁免后 rule 侧 `FORM_IMPL_IN_DATA` 由 6 降为 0。



> 误报：0（四场负例各自只抬目标码，未连带抬其它码；`tc024-3` 另带 `CONTENT_IN_CODE : 5`、`tc024-4` 另带 `FORM_IMPL_IN_DATA` 的 B1 存量，均属存量债而非误报——存量读数见上表基数）。

## TC-057：rule 侧 `DISPLAY_UNMARKED` 独立负例（B4）

建法用「只复制该器读到的路径」轻量法（该器不 spawn 外部命令）：把 `data/docgen/models/rules/jsons` 整目录复制到 `tmp/tc-core-rollout/tc057/`，注入只改副本。

| 步 | 命令 | 输出 | 退出码 |
|---|---|---|---|
| 对照（未注入） | `node scripts/common/checks/check-attribution.mjs --carrier rule --root tmp/tc-core-rollout/tc057` | 四码 `0/0/0/0` | 0 |
| 注入：`observable-criteria/index.json` 的 `landing.landingLabel = "未声明的展示字段"` | 同上 | `STRUCT_FIELD_IN_DATA : 0` / `FORM_IMPL_IN_DATA : 0` / `CONTENT_NOT_ID : 0` / **`DISPLAY_UNMARKED : 1`** | 1 |

> 判别力：注入只抬 `DISPLAY_UNMARKED`，其余三码不动；副本已删（`tmp/` 为临时区）。

## D 批（连接符移出数据）

| 器 | 副本 | 注入点 | 命令 | 输出首行 | 退出码 |
|---|---|---|---|---|---|
| check-attribution | `tmp/dneg` | `senior-sdet` 的 `duty.action.objects` 改回单串 `PRD、spec、rule` | `node scripts/common/checks/check-attribution.mjs --carrier agent --root tmp/dneg` | `FORM_IMPL_IN_DATA : 1`（次行 `FORM_IMPL_RESIDUAL : 1`） | 1 |

> 对照：同一副本未注入前 `FORM_IMPL_IN_DATA : 0` / `FORM_IMPL_RESIDUAL : 0`。`FORM_IMPL_BASELINE` 删除后无容忍度，注入 1 处即红。
> 另一条负例辨析：只注入 `duty.action.join: "list"` 不计数（该码判「值里出现连接符」，不判键名），故负例取「单串形态」而非「加回 join 键」。
