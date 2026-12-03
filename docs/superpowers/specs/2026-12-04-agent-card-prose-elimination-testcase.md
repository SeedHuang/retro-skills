# agent 卡「0 散文」收口 —— 测试用例（testcase）

> **编写者：senior-sdet**
>
> **独立性声明**：本文件由 senior-sdet 依据 PRD 原文（`docs/prd/20261203221650-agent-card-prose-elimination.md`）在独立会话中编写；本席未参与该 PRD 的编写、未参与 R1–R9 任一条的实现、未修改任何被测算代码。若后续由同一实例实施 R1–R9 任一条，则「编写者 ≠ 施工者」不成立，须换席复核后才可作验收依据。
>
> **需求源（唯一）**：`docs/prd/20261203221650-agent-card-prose-elimination.md`（下文简称 PRD，行号均指该文件）。
> **上游背景（只读）**：`docs/prd/20261203162000-agent-trigger-capability-model.md` §6.4 / §6.10 / §11（下文简称上游 PRD）。
> **落点**：本文件为本次唯一写入产物。
> **状态**：已按第 1 轮受审意见处置（P0 6 条 + P1 7 条 + P2 3 条，逐条见 §9），已闭合（2026-12-04）。2026-12-04 增补 §11（对 spec 的评审批次：S-01～S-14），本节只记意见、不改 spec。用例本身未被执行（本席无命令执行权限，见 §1）。

---

## 0 术语表（每个术语都给中文解释）

| 术语 | 中文解释 |
|---|---|
| 散文 | 由人写好的整句自然语言，被当成数据存进字段或由段函数字符串拼接产出，机器无法判定其真假 |
| 门恒绿 | 门在任何输入下都报通过（findings 恒 0）。本 PRD 的两个已知成因：树侧扫不到节点、归属表用 `layout:text` 兜底把任何句子都算成「有承载者」 |
| 门恒红 | 门在任何输入下都报失败（例如不区分是否带 `fallback` 就把所有 `layout:text` 判成「无承载者」），输出变成噪声，人开始忽略它 |
| 树侧 | 直接扫模型 JSON 的 `sections.<段>` 节点树，静态读取，不经过渲染 |
| 渲染侧归属表 | `output/registry/attribution.json`：渲染后把每段文本按字符区间回切成句子，并记录每句由哪个算子产出；归属粒度是算子 |
| carrier（承载者） | 「这一句是哪个算子产出的」这条记录；一句可以有多个承载者 |
| fallback（兜底） | 归属表给「该段有节点树、但这句没被任何算子覆盖」补的 `layout:text` 标记。粒度过粗，会把清单条目这类散文一并记成排版 |
| lastKey | 字段路径的最后一段。例如 `boundaryRules.escalation.forms[2]` 的 lastKey 是 `2`，拿它判白名单必然漏掉嵌套 `forms.*` |
| TEXT_OPS | 「允许产出逻辑句」的透传算子集合，按算子声明 `textReason === 'logic-carrier'` 过滤；`noun-only` 的算子不进集合 |
| writes(m) | 由四个条件推出的「该席到底有没有写落点」：`seat.artifacts` 非空 / `permissions.write.allow` 非空 / `defaultLanding` 为真 / `duty.action.landingMode === 'file'` |
| 死树 | 模型里有 `sections.<段>` 节点树，但该席的段函数永不渲染它（条件判断直接 `return []`） |
| 判据失能 | 门扫到 0 个对象（0 份产物 / 0 个句子 / 0 个字段）。此时「findings = 0」证明的是没扫到东西，不是合格 |
| 零 diff 批 | 只改结构、不改文案的批次：产物哈希必须前后一致 |
| 夹具（fixture） | 为触发某条判据而临时构造的最小输入，需用 `--root` 指向临时目录，不污染仓库 |
| 重签基线 | 改了产物文案的批次按席重写 `_baseline.json`；只改结构、零 diff 的批次不得重签 |
| 判别力 | 一条判据能不能把「合格」和「不合格」分开。两条判据对同一输入给出同样结论，就说明其中一条没有判别力 |

---

## 1 交付物声明（写入范围 / 越界处置 / 命令）

| # | 声明项 | 内容 |
|---|---|---|
| 1 | 本轮写入文件 | 只有 `docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-testcase.md` 一个 |
| 2 | 未写入 | 未改 PRD、未写 spec、未写 plan、未改 `src/`、`scripts/`、`data/`、`output/`、`progress.md`、`gate-record.md` |
| 3 | 越界处置动作 | **0 项**。本轮无越界写入，故无越权清单、无待复原文件、无复算请求 |
| 4 | 命令执行 | 本席权限为「不跑任何命令」（`d:\Seed\retro-skills\output\agents\senior-sdet.md:73` 原文 `跑命令：不跑任何命令`）。本文件所有「判据」栏给出的是**供施工方/审核方执行的命令**，不是本席的执行记录 |
| 5 | 事实来源 | 本文件出现的仓库事实，均来自 Read / Glob / Grep 工具读取结果，见 §2 计数基线与 §8 附录 A；不含任何由 shell 产生的输出 |
| 6 | 未 commit | 本席不执行 git 写操作 |

---

## 2 计数基线（每条给读数方式与复跑命令）

> 口径说明：本席无命令权限，「读数方式」列写的是本席实际使用的工具与命中位置，「复跑命令」列写给审核方独立复算。两列的差异本身是审计线索，不是矛盾。

| # | 事实 | 值 | 读数方式（本席） | 复跑命令（审核方） | 锚 |
|---|---|---|---|---|---|
| 1 | 产物份数 | 18 份 agent + 1 份 rule = 19 | Glob `output/agents/*.md` 返回 18 条；Glob `output/rules/*.md` 返回 1 条；清单见 §8 附录 A | `(Get-ChildItem output/agents -Filter *.md).Count` 与 `(Get-ChildItem output/rules -Filter *.md).Count` | `output/agents/senior-sdet.md`、`output/rules/evidence-before-conclusion.md`（路径见附录 A） |
| 2 | `boundary.kind` 分布 | policy 9 席 / default 9 席 | Grep 多行式 `"boundary": \{\s*"kind": "(policy|default)"`，范围 `data/docgen/models/agents/jsons/*/index.json` | `rg -U -c '"boundary": \{\s*"kind": "policy"' data/docgen/models/agents/jsons/*/index.json` | `data/docgen/models/agents/jsons/senior-sdet/index.json:660-661`（`"boundary": {` / `"kind": "policy"`）；`data/docgen/models/agents/jsons/reviewer-qa/index.json:666-667`（`"kind": "default"`） |
| 3 | `sections` 现有键数 | 6（无 `duty`/`must`/`conflict`/`permissions`/`ban`） | Read `senior-sdet/index.json` 的 `sections` 对象键 | `node -e "const m=require('./data/docgen/models/agents/jsons/senior-sdet/index.json');console.log(Object.keys(m.sections).join(','))"` → 期望首行 `frontmatter,checklist,never,outputs,outputFormat,escalation` | PRD:19 原文 `18 席的 sections 只有 6 个键`；`senior-sdet/index.json:663` 起 |
| 4 | 死树数量 | 9（9 席 default 都有 `sections.escalation`，但段函数只对 policy 席渲染） | 交集：`boundary.kind=default` 的 9 席 × 每席 `sections.escalation` 存在 | `rg -U -l '"boundary": \{\s*"kind": "default"' data/docgen/models/agents/jsons/*/index.json` 与 `rg -l '"escalation": \{\s*"layout": "section"' data/docgen/models/agents/jsons/*/index.json` 取交集 | `src/docgen/models/agents/render/sections.ts:629` 原文 `if (M.boundary?.kind !== 'policy') return [];`；`reviewer-qa/index.json:768-771` |
| 5 | 算子 `textReason` 分布 | 32 处 `textReason`，其中 8 处 `noun-only` | Grep `textReason: '([^']*)'`，范围 `src/docgen/models/shared/operators.ts` | `rg -c "textReason: 'noun-only'" src/docgen/models/shared/operators.ts` | `operators.ts:757`（`mustTiming`）、`:765`（`landingNote`）、`:914`、`:930`、`:956`、`:1083`（`ruleTitle`）、`:1107`（`ruleGlossBlock`）、`:1115` |
| 6 | 归属表规模 | 1347 句，其中 279 句只由 `statementText*` 承载 | **非本席实测**，取 PRD:425-426 的记录值 | PRD:424 给出的 `node -e` 命令 | PRD:425 原文 `rows 1347 allStatementText 279` |
| 7 | 基线脚本默认参数 | `agents:baseline:update` 等价 `--all`（不加 `--` 传参就是 18 席全签） | Read `package.json` | `rg -n 'agents:baseline:update' package.json` | `package.json:34` 原文 `"agents:baseline:update": "node src/docgen/models/agents/scripts/update-baseline.ts --all",` |
| 8 | `check` 通过判据 | 末行 `check 全部通过` | Read `scripts/check-all.mjs` | `npm run check` 看末行 | `scripts/check-all.mjs:809` 原文 `console.log('check 全部通过')` |
| 9 | `globalRules` 是否带 `criterion` | `globalRules[*]` 内 **0** 条（只有 `text` 整句 + `checks.allOf`）；**全文** `"criterion"` 有 12 处，与 `globalRules` 无关，不能当基线（分布见第 13 条） | Read `_shared.json` 的 `globalRules`（`:153-180`）+ 全文 Grep `"criterion"` | `node -e "const m=require('./data/docgen/models/agents/jsons/_shared.json');const g=m.globalRules;console.log(g.length, g.filter(x=>'criterion' in x).length)"` → 期望 `2 0` | `data/docgen/models/agents/jsons/_shared.json:156` 原文 `"text": "每行必答，缺答 = 不合格；答过也要写明结论。",`；`:180` 同形 |
| 10 | 既有散文门范围 | 已有 `check-model-prose`，但只扫模型 JSON 的 `meaning/explain/...` 与说明字段夹带判据词，不扫政策 TS 层 | Read `check-model-prose.mjs` | `rg -n "FORBIDDEN_KEYS\|PROSE_KEYS" scripts/common/checks/check-model-prose.mjs` | `scripts/common/checks/check-model-prose.mjs:13` 原文 `export const FORBIDDEN_KEYS = new Set(['meaning', 'explain', 'rationale', 'why', 'remark', 'remarks'])` |
| 11 | `TEXT_OPS` 集合大小（`args.text` ∧ `textReason==='logic-carrier'`） | 正式集合 **8**；粗写法（只看 `'text' in args`）**10**，多出的恰是 `mustTiming` / `landingNote` | Read `operators.ts` 逐条核对：`logic-carrier` 24 处、其中带 `args.text` 8 处；`noun-only` 8 处、其中带 `args.text` 2 处 | `rg -n "args: \{ text:" src/docgen/models/shared/operators.ts`（得 10 行）与 `rg -c "textReason: 'logic-carrier'" src/docgen/models/shared/operators.ts`（得 24） | `src/docgen/models/shared/operators.ts:846` 原文 `args: { text: { type: 'string' }, modes: { type: 'string[]' } },`（`:847` 为 `textReason: 'logic-carrier'`）；`:756` 原文 `args: { text: { type: 'string', required: true } },`（`mustTiming`，`:757` 为 `textReason: 'noun-only'`） |
| 12 | `"dimension"` 现状（`**/index.json`） | 裸串 24 处 / 12 个文件（每席 2 处：`observable.coversAll.values` 与 `cardField[].id`）；键形态 `"dimension":` **0** 处 | Grep 两次：`"dimension"` 与 `"dimension":`，范围 `data/docgen/models/agents/jsons/**/index.json` | `rg -c '"dimension"' data/docgen/models/agents/jsons/*/index.json`（24 处 / 12 文件）与 `rg -n '"dimension":' data/docgen/models/agents/jsons/*/index.json`（0 处） | `data/docgen/models/agents/jsons/reviewer-audit/index.json:133` 原文 `"dimension",`（在 `coversAll.values` 内）；`:177` 原文 `"id": "dimension"`（问题卡字段） |
| 13 | `_shared.json` 的 `criterion` 分布 | 全文 12 处：`rules.must[*].criterion` 9 处 + `"field": "criterion"` 1 处 + `"id": "criterion"` 2 处；`globalRules[*]` 内 0 处 | Grep `"criterion"`，逐处看所属段 | `rg -n '"criterion"' data/docgen/models/agents/jsons/_shared.json`（12 行） | `_shared.json:562` 原文 `"criterion": "impartial-long-term",`（`rules.must[*]`）；`:113` 原文 `"field": "criterion"`；`:1004` 原文 `"id": "criterion"` |

---

## 3 覆盖总表（R1–R9 逐条对齐）

### 3.1 R 编号与来源

| R | 内容 | 来源 PRD 行 |
|---|---|---|
| R1 | 政策层零散文（S1 / `POLICY_PROSE`，字段白名单含 `forms.*`，`commands.verbs` 豁免） | PRD:80、:118-123 |
| R2 | 结构派生（S2：`TEXT_PASSTHROUGH` 树侧 + 渲染侧两路；`NO_CARRIER` 只认带 `fallback:true` 的 `layout:text`） | PRD:81、:123-125、:273-325 |
| R3 | 单一源（S3：`boundary.kind` 存在且 ≠ `writes(m)` → 红；不以 `tier` 判） | PRD:82、:134-139、:370-372 |
| R4 | 零 any 与新算子契约（S4；新算子禁 `args.text`、须声明 `accepts`） | PRD:83、:224-245 |
| R5 | 唯一出口（S5：段函数内不得出现中文句面） | PRD:84、:118 |
| R6 | 五段迁移（`duty`/`conflict`/`permissions`/`ban`/`must` 的 v2 要求） | PRD:108-116、:342-353 |
| R7 | 数据清理（删 `boundary.kind`、9 棵死树、`boundaryText`/`DEFAULT_BOUNDARY` 无残留） | PRD:134-139 |
| R8 | 批内验证与回滚（19 份哈希、扫描计数、基线 `--seat`、`npm run check`、`git revert`） | PRD:326-337 |
| R9 | 上游接口（先签上游 PRD §11 第 1/2/3 条再迁 `duty`） | PRD:51、:88-94 |

### 3.2 逐条覆盖与不覆盖

| R | 覆盖 TC | 覆盖了什么（一句话） | 不覆盖什么 | 不覆盖理由 |
|---|---|---|---|---|
| R1 | TC-001（正）、TC-002（负）、TC-003（负）、TC-004（负）、TC-005（边界）、TC-006（边界）、TC-007（负） | 白名单命中与豁免、阈值三面、嵌套 `forms.*`、`POLICY_FACTS` 覆盖完整性 | `_shared.json` 内的整句（`globalRules[].text`）；rule 卡政策层 | 前者归 R6/TC-031 判；后者 PRD:73 列为非目标 |
| R2 | TC-008（正）、TC-009（负）、TC-010（负）、TC-011（负）、TC-012（正）、TC-013（边界）、TC-014（负）、TC-015（负） | 两路扫描、279 句基线与下降、`fallback` 过滤、`TEXT_OPS` 只收 `logic-carrier` | 279 句逐句人工判读；LLM 自动改写 | 前者只做到计数与判例（PRD:353 明确四计数只作旁证）；后者 PRD:74 非目标 |
| R3 | TC-016（正）、TC-017（负）、TC-018（负）、TC-019（边界） | `writes(m)` 四条件派生、`kind` 不一致报红、`tier` 不作判据、四条件不可简化 | 18 席以外的席位模型扩展 | 仓库现状只有 18 席（§2 第 1 条），扩展席无样本 |
| R4 | TC-020（负）、TC-021（负）、TC-022（负）、TC-023（边界） | 缺 `accepts` 报红、`args.text` 禁用、`as unknown as` 清零、`type-boundary --zero` | 既有 24 个 `logic-carrier` 算子的逐个入参回归 | PRD:226 只约束「新增算子」；既有算子的入参契约属 P5 入参契约 PRD 范围 |
| R5 | TC-024（正）、TC-025（负）、TC-026（边界） | 段函数中文句面归零、句面回归必报、注释与键名不误伤 | rule 卡段函数 | PRD:73 非目标 |
| R6 | TC-027（正）、TC-028（负）、TC-029（负）、TC-030（负）、TC-031（边界）、TC-032（边界） | 五段树齐、`LEGACY_SECTION`、`renderAuthority`/`renderBan` 退场、`duty` 禁整句 `para`、`globalRules` 需 `criterion`、死树计数 | 逐句 before/after 文案对照；P3 六槽文案正确性 | 前者 PRD:333 要求记进 gate-record，不属本文件；后者依赖 R9 签字，签字后另出用例 |
| R7 | TC-033（正）、TC-034（负）、TC-035（边界） | `boundary.kind`/`boundaryText`/`DEFAULT_BOUNDARY` 残留归零、联动点漏改必红、`.mjs` 不得有第三份 `writes` | 已发布产物对外分发 | PRD:4.2 非目标（不改产物文案） |
| R8 | TC-036（正）、TC-037（负）、TC-038（负）、TC-039（正）、TC-040（边界） | 19 份哈希、只取 18 份不合格、`--all` 误签、`git revert` 回落、判据失能必红 | 非 PowerShell 的哈希写法；多批并行冲突 | 仓库脚本与 PRD:330 都按 PowerShell 写；并行冲突无当前样本 |
| R9 | TC-041（负）、TC-042（边界）、TC-043（负）、TC-044（正） | 未签先迁阻断、「6/7 已签 ≠ 1/2/3 已签」、悬空 `manner`、`dimension` 落地 | 上游 §11 第 4/5 条（`DESCRIPTION_SINGLE_SOURCE` / `CAPABILITY_CHECKLIST_DUP`） | 属上游 PRD 自己的门，不在本 PRD 范围（PRD:4 范围段未列） |

### 3.3 用例统计

| 类型 | 条数 | 编号 |
|---|---|---|
| 正例 | 10 | TC-001、TC-008、TC-012、TC-016、TC-024、TC-027、TC-033、TC-036、TC-039、TC-044 |
| 负例 | 23 | TC-002、TC-003、TC-004、TC-007、TC-009、TC-010、TC-011、TC-014、TC-015、TC-017、TC-018、TC-020、TC-021、TC-022、TC-025、TC-028、TC-029、TC-030、TC-034、TC-037、TC-038、TC-041、TC-043 |
| 边界 | 11 | TC-005、TC-006、TC-013、TC-019、TC-023、TC-026、TC-031、TC-032、TC-035、TC-040、TC-042 |
| 合计 | 44 | 负例 + 边界 = 34 ≥ 正例 10（满足「负例与边界条数 ≥ 正例」） |

---

## 4 测试用例

### TC-001 政策层零散文全量归零（P5 后）
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 所属 | R1 |
| 覆盖 | PRD:80 S1 的字段白名单判据在 P1–P4 完成后对政策层全量成立；`POLICY_PROSE` 计数归 0 |
| 前置 | P1（写作用域/命令/路径）、P2（边界规则）、结构性字段已结构化；`policyFacts.ts` 已导出归一视图（PRD:149 原文 `新增 policyFacts.ts 导出归一视图供门扫描`）；T0 首次 `--report` 实测读数记入 gate-record，作为「只降不升」的起点 |
| 步骤 | 1) 执行 `node scripts/common/checks/prose-scan.mjs --report`；2) 记录 ok 行；3) 检查 stderr 是否还有 `POLICY_PROSE:` 行 |
| 预期 | ok 行含 `POLICY_PROSE=0`；stderr 无 `POLICY_PROSE:` 行；若 ok 行还带「扫描文件数」（本席建议字段，PRD 未定义，见判据栏用法），其值须与判据栏的分母相等 |
| 判据 | ①输出正则匹配 `POLICY_PROSE=0`；②「扫描文件数」必须等于**写死的分母**，口径 A（只扫 `policy/definitions/*.ts`）= **8**（Glob 实测：`writeScopes.ts` / `seats.ts` / `boundaryRules.ts` / `commands.ts` / `paths.ts` / `artifacts.ts` / `tiers.ts` / `capabilities.ts`；口径由 SPEC:71 原文 `分母 = policy/definitions/*.ts 8 文件（不含 renderBoundary.ts / boundaryInterpreter.ts）` 定死），不得用阈值；③实扫数 < 分母即判「假绿」；若施工方确有不需扫描的文件，须在 ok 行逐个列出文件名与跳过理由，不得用 `>=` 放过 |
| 给开发的建议 | ok 行必须自带「扫描文件数 / 扫描字段数 / 跳过字段数」。只打 `POLICY_PROSE=0` 无法区分「全干净」与「没扫」；`check-expressiveness.mjs:124` 已有「扫描 0 个产物即抛错」的先例，照抄即可 |

### TC-002 政策层注入一条长句必报红
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R1 |
| 覆盖 | PRD:80 反例第一项 `hostRule`；PRD:122 `POLICY_PROSE` 红 |
| 前置 | **需 spec 定义 `--root` 夹具入口（PRD 未写，见 §7 P-1）；入口未定义前本用例判「不可执行」，不得判通过。** 同形既有入口见 `scripts/common/checks/check-expressiveness.mjs:147-151`（`:147` 原文 `const ri = argv.indexOf('--root')`）；临时目录内放一份 `writeScopes` 夹具，`hostRule` 取 `src/docgen/builders/agents/policy/definitions/writeScopes.ts:11` 那一行原文（以「不得写」开头、内含 `progress.md` 与 `{host}` 占位，长度 > 24 且含括号说明） |
| 步骤 | 1) `node scripts/common/checks/prose-scan.mjs --report --root <临时目录>`；2) 看 finding 条数与字段路径 |
| 预期 | 恰 1 条 `POLICY_PROSE:writeScopes.<席>.hostRule`（路径前缀按实际归一视图），计数 `POLICY_PROSE=1` |
| 判据 | 输出含 `POLICY_PROSE=` 为 1；finding 行文本含 `hostRule`。若施工方未提供 `--root`，本用例判「不可执行」（记 §7 P-1），**不得判通过** |
| 给开发的建议 | 扫描器从第一天就要可注入：`--root` + `--facts <json>`。否则所有负例只能靠手改仓库，等于没有回归资产 |

### TC-003 无字段白名单的全文件扫描会误伤 `commands.verbs`
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R1 |
| 覆盖 | PRD:374 原文 `全文件扫描会把 5 条命令字面（如 scs ledger numbers <评审目录>）误判成散文`；PRD:313 `commands.verbs` 显式豁免 |
| 前置 | **需 spec 定义 `--root` 夹具入口（见 §7 P-1）**。取 `src/docgen/builders/agents/policy/definitions/commands.ts:13-98` 的 `verbs` 字面量（PRD:43 原文 `每个命令组的 purpose 一句`，同文件 `verbs` 为命令字面） |
| 步骤 | 1) 用「无白名单版」判据（只按 `len>24 / [。；，] / 反引号` 扫全部字符串）跑一遍夹具，记录命中数；2) 再用带白名单版跑同一夹具 |
| 预期 | 无白名单版命中数 > 0（含命令字面误伤）；带白名单版 `POLICY_PROSE=0` |
| 判据 | 带白名单版输出 `POLICY_PROSE=0`；且 stderr 无任何以 `commands.verbs` 结尾的 finding。若带白名单版也命中，则说明豁免未生效，判红 |
| 给开发的建议 | 把「豁免」写成显式字段路径集合而不是字符串包含判断，见 TC-004 |

### TC-004 豁免写成子串判断会漏掉近似命名的新字段
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R1 |
| 覆盖 | PRD:313 原文 `if (path.includes('verbs')) return`；PRD:374 要求「显式豁免」 |
| 前置 | **需 spec 定义 `--root` 夹具入口（见 §7 P-1）**。夹具里放两个字段：`commands.verbs` 取值为 `['scs ledger numbers <评审目录>']`（应豁免）与 `boundary.flows.forbiddenVerbs` 取值为一句 30 字以上、含句号且含反引号的中文整句（应报红） |
| 步骤 | 1) 跑 `node scripts/common/checks/prose-scan.mjs --report --root <临时目录>`；2) 搜 finding 里是否出现 `forbiddenVerbs` |
| 预期 | `commands.verbs` 不报；`forbiddenVerbs` 报 1 条 |
| 判据 | 输出含 `POLICY_PROSE=` 恰为 1，且 finding 路径以 `forbiddenVerbs` 结尾。若输出为 0（被 `includes('verbs')` 一并豁免），判红——判据比 PRD 写法更宽，属缺陷 |
| 给开发的建议 | 豁免表用「完整字段路径后缀」匹配（`path.slice(-2).join('.') === 'commands.verbs'`），不要用 `includes`。相邻命名（`forbiddenVerbs`、`agentForbiddenVerbs`，后者见 PRD:200）必然踩坑 |

### TC-005 长度与标点阈值三面边界
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 所属 | R1 |
| 覆盖 | PRD:311 原文判据三条：字符数大于 24、含中文标点（句号 / 分号 / 逗号任一）、含反引号；三者命中任一即红 |
| 前置 | 夹具准备 4 个取值：24 个汉字（应绿）、25 个汉字（应红）、20 字且含 `。`（应红）、12 字短标签如 `测试设计`（应绿）；再各加一个 20 字含反引号的取值（应红） |
| 步骤 | 1) 逐个取值跑扫描；2) 记录每条的命中与否 |
| 预期 | 24 字绿、25 字红、20 字含句号红、12 字短标签绿、20 字含反引号红；总命中 3 |
| 判据 | `POLICY_PROSE=` 恰为 3，且 finding 路径分别指向 25 字、含句号、含反引号三个字段。条数不等于 3 即判红（多 1 条说明阈值边界写成了 `>=`，少 1 条说明反引号分支没实现） |
| 给开发的建议 | `len > 24` 用字符数（`[...s].length`）而不是 `s.length`，后者对 emoji/代理对会多算；阈值和标点集写进常量并在 ok 行回显，便于审阅时核对 |

### TC-006 嵌套 `forms.*` 必须被扫到（`lastKey` 判不到）
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 所属 | R1 |
| 覆盖 | PRD:309 原文 `路径前缀匹配（不能用 lastKey，嵌套 forms.* 会漏）`；PRD:42 原文 `escalation.forms 四条` |
| 前置 | **需 spec 定义 `--root` 夹具入口（见 §7 P-1）**。夹具三处：`boundaryRules.escalation.forms[2]` 一条含 `。` 的长句（应红）；`boundaryRules.write.form` 一条长句（`lastKey === 'form'`，在白名单内，应红）；`boundaryRules.fixedProhibitions[0].say: 'not-do'` 这类短枚举值（应绿） |
| 步骤 | 1) 跑扫描；2) 单测断言：把路径 `['boundaryRules','escalation','forms','2']` 与 `['boundaryRules','write','form']` 分别喂给同一个路径判定函数；3) 记录两次返回值 |
| 预期 | 两处长句都报（共 2 条）；枚举值不报；`lastKey` 形态的写法对 `forms[2]` 返回假（lastKey 为 `2`） |
| 判据 | 正式版输出 `POLICY_PROSE=` 恰为 2，finding 分别含 `forms` 与 `write.form`；单测断言同上（**不另写第二实现**——对同一判定函数注入路径参数即可，单一实现的要求同 TC-015） |
| 给开发的建议 | 判据写成「路径中任一段等于白名单键」或「以 `forms` 段落出现」，并给 `forms` 一个正例夹具。`lastKey` 的坑在 `array` 索引上必然复现 |

### TC-007 `POLICY_FACTS` 未覆盖的新字段是盲区
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R1 |
| 覆盖 | PRD:148 原文 `新增 policyFacts.ts 导出归一视图供门扫描`——门只能扫到被导出的字段 |
| 前置 | **需 spec 定义 `--root` / `--facts` 夹具入口（见 §7 P-1）**。在 `policy/definitions/` 新增（夹具内）一个字段 `foo.reason: '这条是整句，含句号。'`，不修改 `policyFacts.ts` 的导出清单 |
| 步骤 | 1) 跑 `node scripts/common/checks/prose-scan.mjs --report`；2) 检查 finding 里是否出现 `foo.reason`；3) 再把该字段加入导出清单后复跑 |
| 预期 | 未加入导出时 0 命中（盲区）；加入导出后 1 命中 |
| 判据 | 第二步必须命中。若第二步（未导出）值为 0 而第三步为 1，说明「导出清单」是唯一扫描入口，必须另加一条护栏：`policyFacts` 的字段集合与 `definitions/*.ts` 的导出字段集合逐字段比对，缺一报 `POLICY_FACTS_INCOMPLETE`。判据落地形式：`node -e` 比对两者字段数，差值 ≠ 0 即红 |
| 给开发的建议 | 别让「归一视图」成为新的第二真相。用类型约束反推（`satisfies Record<keyof Facts, ...>`），让漏导出在 `npm run typecheck` 阶段就红，而不是等到门扫不到才由人发现 |

### TC-008 渲染侧 `TEXT_PASSTHROUGH` 从 279 下降到 0
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 所属 | R2 |
| 覆盖 | PRD:124 原文 `树侧 args.text + 渲染侧 attribution.json 两路，实测 279 句`；PRD:353 要求本批计数下降 |
| 前置 | `output/registry/attribution.json` 存在（仓库已有该文件）；结构改造前先记基线计数 |
| 步骤 | 1) 改前跑 PRD:424 的 `node -e` 统计 `allStatementText`；2) 结构改造后跑 `npm run agents:generate` 与归属表重建；3) 复跑同一统计；4) 跑 `node scripts/common/checks/prose-scan.mjs --report` |
| 预期 | 改动后 `allStatementText` 严格小于改动前；P5 收口后为 0；扫描器 `TEXT_PASSTHROUGH=0` |
| 判据 | 两次统计值单调下降且终值为 0；`POLICY_PROSE`/`NO_CARRIER` 都不能以「换了个载体」为由上升（三计数逐批记录，锚 PRD:353 原句 `四计数只作旁证，不作验收依据`）。基线值以 PRD:426 原文 `statementTextSequence 108 / statementTextGlobalRule 36 / statementTextPermissionTier 27 / statementTextBan 108` 为对照 |
| 给开发的建议 | 每个结构化批次都打一张「四算子前后对照」小表（PRD:426 已有的分组方式）；只打总数会掩盖「拆了一个又加了一个」的零和 |

### TC-009 只扫树侧会得到 0 并误判合格
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R2 |
| 覆盖 | PRD:279 原文 `279 句的基线来自渲染期，树侧单独扫恒为 0`；PRD:132 要求两路分开 |
| 前置 | 改动前仓库状态（`sections` 只有 6 个键，PRD:19），即五段全靠段函数拼句；**本用例不依赖任何自定 ok 行字段（见判据）** |
| 步骤 | 1) 只跑树侧扫描（`walkNodes` 那一路）；2) 记录**扫描对象数**（不是 findings 数）；3) 同时跑渲染侧统计（归属表句数） |
| 预期 | 树侧扫描对象 0；渲染侧 279 句（PRD:425 原文 `rows 1347 allStatementText 279`） |
| 判据 | 两者同时成立时，**任何验收结论都不得引用树侧 0 条**。可观察判据：扫描器在「树侧扫描对象 = 0」时必须抛错并以非 0 退出，而不是打印 `TEXT_PASSTHROUGH=0` 后退出 0——口径照 `check-expressiveness.mjs:124` 原文 `expressiveness: 扫描 0 个产物（判据失能，root=${root}）` 与 `:130` 原文 `expressiveness: 扫描 0 句（判据失能，归属表没有可核对对象）`。**本席原文写的 `TREE_SIDE=` / `RENDER_SIDE=` / `JUDGE_DISABLED` 与「分侧开关」均无出处（PRD 只有四条判据，`check-expressiveness.mjs:140` 的 ok 行也只有四类计数），已删除；本用例只认「0 对象即抛错」这一条可观察面** |
| 给开发的建议 | 「0」必须有语义：0 findings 与 0 扫描对象是两件事。建议直接复用 `check-expressiveness.mjs:129-131` 的写法，把「扫描 0 句」当异常抛出 |

### TC-010 树侧出现 `args.text` 字符串必报
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R2 |
| 覆盖 | PRD:287-292 的树侧判据；PRD:390 证据 `statementTextBan({ text: renderBan(...) })` |
| 前置 | **需 spec 定义 `--root` 夹具入口（见 §7 P-1）**。夹具席的 `sections.ban` 里放 `{ layout: 'para', children: [{ op: 'statementTextBan', args: { text: '<三句拼接>' } }] }`（同 `sections.ts:624` 现状） |
| 步骤 | 1) `--root <夹具目录>` 跑树侧扫描；2) 看 finding 是否带 `:statementTextBan` |
| 预期 | 恰 1 条 `TEXT_PASSTHROUGH:<席>:statementTextBan` |
| 判据 | 输出匹配 `TEXT_PASSTHROUGH:` 且尾段为算子 id；条数 1。若为 0 说明 `TEXT_OPS` 集合没算上该算子 |
| 给开发的建议 | finding 里带 node 路径（`sections.ban.children[0].args.text`），只给算子 id 会让施工方找不到位置 |

### TC-011 `NO_CARRIER` 不滤 `fallback` 会变成门恒红
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R2 |
| 覆盖 | PRD:132 原文 `原判「carriers 为空」会被归属表的 layout:text 兜底恒绿（attribution.mjs:64），故改判「全为带 fallback 的 layout:text」`；PRD:302 `不带 fallback 的 layout:text 是合法排版句（标题 / 表头 / 短标签），不能判红` |
| 前置 | 现成归属表 `output/registry/attribution.json`；`scripts/common/tools/attribution.mjs:63` 的合法排版句分支与 `:64` 的 fallback 分支都存在 |
| 步骤 | 1) 数归属表里 `carriers` 全为 `{op:'layout:text', fallback:true}` 的行数；2) 数正式判据 `NO_CARRIER` 的 finding 条数；3) 比对两数 |
| 预期 | 两数相等（同一口径的两处读数）；不滤 fallback 的写法条数必然更大（会把无 `fallback` 的合法排版句算入） |
| 判据 | ①`NO_CARRIER` 条数 = 归属表中 `fallback: true` 行数（逐条相等，不是「远大于 0」）；②不滤 fallback 的计数 > ①的数（差集即被忽略的合法排版句数）。**不要用「与 `isLayoutSentence` 交集为空」当判据**：`attribution.mjs:63-64` 是 `if / else if`，排版句先被 `:63` 认领，永远走不到 `:64` 的 fallback 分支，交集按构造恒空，无判别力 |
| 给开发的建议 | 两个分支在归属表里字段不同（一个无 `fallback`，一个 `fallback: true`），判据必须读字段而不是读 `op`。`NO_CARRIER_FALLBACK=` 与 `NO_CARRIER_NOFALLBACK_IGNORED=` 可作为 ok 行字段，但**属本席建议字段、PRD 未定义，不作判据**（判据只认上面两个计数） |

### TC-012 `NO_CARRIER` 只对 `fallback: true` 判红
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 所属 | R2 |
| 覆盖 | PRD:303-307 的判据实现；PRD:123 门表原文 |
| 前置 | 构造两行归属数据：行 A `carriers: [{op:'layout:text', fallback:true}]`；行 B `carriers: [{op:'layout:text'}]`（无 fallback） |
| 步骤 | 1) 对两行分别跑判据函数；2) 记录命中 |
| 预期 | A 命中 1，B 不命中 |
| 判据 | 判据函数返回的 findings 长度 = 1，且指向行 A 的 sentence；单元测试可直接断言（`check-expressiveness.test.mjs` 已是同类测试文件的落点） |
| 给开发的建议 | 用表驱动三行（true / false / 缺失字段）覆盖，`fallback` 缺失要按 `false` 处理并在注释里写明，避免 `undefined` 语义漂移 |

### TC-013 混合承载者与空承载者都不进 `NO_CARRIER`
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 所属 | R2 |
| 覆盖 | PRD:296 与 PRD:304 两处都有 `row.carriers.length &&` 守卫 |
| 前置 | 三行数据：行 C `carriers` 含 `[{op:'layout:text', fallback:true}, {op:'permissionWrite'}]`（混合）；行 D `carriers: []`（legacy 段，无树，`attribution.mjs:5` 原文 `段内没有节点树（legacy 段）时 carriers 为空`）；行 E 全为 `fallback:true` |
| 步骤 | 1) 三行分别跑 `NO_CARRIER` 与 `TEXT_PASSTHROUGH` 两条判据；2) 记录命中矩阵 |
| 预期 | C 两条都不命中；D 两条都不命中但必须由 `LEGACY_SECTION` 命中（R6/TC-028）；E 仅 `NO_CARRIER` 命中 |
| 判据 | 命中矩阵恰为「C: 0/0，D: 0/0，E: 1/0」。若 D 两路都为 0 且 `LEGACY_SECTION` 也为 0，判红——空 carriers 会从门里整体漏掉 |
| 给开发的建议 | `carriers: []` 是最容易被当成「没问题」的形态。建议 ok 行单独打 `EMPTY_CARRIER=<n>`，并把它与死树/`legacy` 计数的关系写进注释 |

### TC-014 `TEXT_OPS` 误收 `noun-only` 算子会把 279 撑大
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R2 |
| 覆盖 | PRD:280 原文 `只收「逻辑承载 + text 透传」的算子：noun-only 的 args.text（如 landingNote）是标签，不是散文，计入会把 279 撑大` |
| 前置 | `src/docgen/models/shared/operators.ts` 现状：`textReason: 'logic-carrier'` 24 处，其中 `args` 带 `text` 键的只有 8 个（`statementTextEscalation` / `statementTextObligation` / `statementTextSequence` / `statementTextSeatRole` / `statementTextGlobalRule` / `statementTextPermissionTier` / `statementTextBan` / `statementTextRuleTrigger`）；`textReason: 'noun-only'` 8 处，其中带 `args.text` 的只有 2 个（`mustTiming` `:752-758`、`landingNote` `:760-766`），其余 6 个 `args` 为空对象（§2 第 11 条） |
| 步骤 | 1) 用粗写法 `'text' in s.args`（不看 `textReason`）建集合，数其大小；2) 用正式写法 `'text' in s.args && s.textReason === 'logic-carrier'` 建集合，数其大小；3) 求差集 |
| 预期 | 正式集合 = **8**；粗写法集合 = **10**；差集恰为 `{mustTiming, landingNote}` |
| 判据 | ①正式集合大小 = **8**（**不是 24**：24 是 `logic-carrier` 的条数，含 `args: {}` 的 16 个）；②粗写法 − 正式 = 2，且差集元素逐字等于 `{mustTiming, landingNote}`；③`ruleTitle` / `ruleGlossBlock` 等 `args` 为空的算子两个集合都不含（按名字判断会误伤）。复跑：`rg -n "args: \{ text:" src/docgen/models/shared/operators.ts` 应得 **10** 行、`rg -c "textReason: 'logic-carrier'" src/docgen/models/shared/operators.ts` 应得 **24**。差集多出别的 id 即判红（说明 `noun-only` 判定漏算子） |
| 给开发的建议 | 不要按 `args.text` 存在性判「是不是散文」，按 `textReason` 判「算不算逻辑承载」。命名上把两个集合分开（`TEXT_OPS` / `LABEL_OPS`），并在 ok 行打两个数字。把 8 / 10 / 差集三个数写成单测断言（对同一 `OPERATORS` 表做两种过滤，不另写第二实现），改一个算子就会红 |

### TC-015 两个入口（独立 `--report` 与 `check` 内合并）计数必须一致
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R2 |
| 覆盖 | PRD:324 原文 `落点：check-expressiveness.mjs 的 findings 合并；--check 模式阻断`；PRD:331 原文 `node scripts/common/checks/prose-scan.mjs --report` |
| 前置 | 两个入口都已实现 |
| 步骤 | 1) `node scripts/common/checks/prose-scan.mjs --report`；2) `node scripts/common/checks/check-expressiveness.mjs --report`；3) 比对四计数 |
| 预期 | 两个入口的 `POLICY_PROSE` / `NO_CARRIER` / `TEXT_PASSTHROUGH` / `DERIVABLE_FIELD` 四值逐一相等 |
| 判据 | 四项逐一相等的布尔与为真；任一不等即判红（说明存在两套统计，违反 PRD:130 原文 `不另建第二套统计` 的同精神）。`npm run check` 里 `expressiveness` 一行仍须匹配 `^expressiveness ok`（`scripts/check-all.mjs:779`） |
| 给开发的建议 | 单一实现、两个壳：`prose-scan.mjs` 只导出 `scanProseScan(root)`，CLI 只负责打印；`check-expressiveness.mjs` 调同一个函数。禁止各写一遍过滤逻辑 |

### TC-016 删 `boundary.kind` 后派生结果与 18 席现状全一致
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 所属 | R3 |
| 覆盖 | PRD:136 原文 `删 boundary.kind，派生式为 writes(m) 四条件`；PRD:376 原文 `18 席 kind 与 writes 全一致` |
| 前置 | `writes` 已从 `src/docgen/models/agents/verify/checks.ts:510-511` 提到共享导出 |
| 步骤 | 1) 记录删除前 18 席的 `boundary.kind`（§2 第 2 条：9 policy / 9 default）；2) 删除 `kind`；3) 用 `writes(m)` 重新算 18 席的派生值并逐席比对 |
| 预期 | 18/18 一致；`DERIVABLE_FIELD=0`（字段已不存在） |
| 判据 | 逐席比对表 18 行全等；`node scripts/common/checks/prose-scan.mjs --report` 输出 `DERIVABLE_FIELD=0`；`npm run check` 末行 `check 全部通过`（`scripts/check-all.mjs:809`） |
| 给开发的建议 | 删除前先产出这张 18 行对照表并存进 gate-record。表是「派生式正确」的唯一证据，删完就再也造不出来了 |

### TC-017 `kind` 与 `writes(m)` 不一致必须报红
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R3 |
| 覆盖 | PRD:319-321 的判据实现；PRD:82 反例 `kind: "default"` 但 `writes(m)` 为真 |
| 前置 | **需 spec 定义 `--root` 夹具入口（见 §7 P-1）**。夹具：取 `data/docgen/models/agents/jsons/reviewer-ui/index.json`（`kind: "default"`，§2 第 2 条），把 `permissions.write.allow` 改成非空 |
| 步骤 | 1) `--root <夹具目录>` 跑扫描；2) 看 `DERIVABLE_FIELD` 条数 |
| 预期 | 1 条 `DERIVABLE_FIELD:reviewer-ui:boundary.kind` |
| 判据 | 输出含 `DERIVABLE_FIELD:` 且席名 = `reviewer-ui`，条数 1。若 0 条，说明判据用的是「字段存在即报」或「字段不存在即报」，两者都不对 |
| 给开发的建议 | 判据语义是「存在且不等于派生值」，不是「存在即违规」。删除完成后该判据要能一直绿着，而不是随字段一起删掉（否则以后有人加回来没人管） |

### TC-018 用 `tier` 当派生判据会给出错误答案
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R3 |
| 覆盖 | PRD:82 原文 `不以 tier 作判据（tier 只反映工具授予）`；PRD:443 原文 `tier 与写落点无因果，不作判据` |
| 前置 | **需 spec 定义 `--root` 夹具入口（见 §7 P-1）**。选一席 `kind: "default"` 的 readOnly 席（如 `reviewer-qa`，§2 第 2 条），夹具内只改 `seat.tier` 为 `sdet`（模拟工具授予变化），不动任何写落点字段 |
| 步骤 | 1) 用 `writes(m)` 版判据跑夹具；2) 单测断言：把同一 `writes(m)` 函数的输入换成「只看 `tier` 是否含 Write」的实现，对同一夹具求出错误结论；3) 比对 |
| 预期 | `writes` 版：`writes=false` → 派生 `default` → 与 `kind` 一致 → 不报。`tier` 版：`tier=sdet` 含 Write → 派生 `policy` → 与 `kind=default` 不一致 → 报 1 条（错误结论） |
| 判据 | 正式版输出 `DERIVABLE_FIELD=0`；且静态判据：`rg -n "tier" scripts/common/checks/prose-scan.mjs` 命中数 = 0（判据源码里不得出现 `tier`）。`tier` 版的反证写成单测（同一夹具、两个派生式），**不另建第二份扫描实现**。任一不满足判红 |
| 给开发的建议 | 把「不得以 `tier` 派生」写进代码注释并留一条断言（源码不得出现 `tier` 子串），否则半年后有人图省事就换回去了 |

### TC-019 `writes(m)` 四条件不可简化（`senior-sdet` 一席反证）
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 所属 | R3 |
| 覆盖 | PRD:376 原文 `write.allow 单条不一致（1 席），说明四条件不可简化`；PRD:443 原文 `senior-sdet：writeAllow=0、landingMode="file"、kind="policy"` |
| 前置 | `data/docgen/models/agents/jsons/senior-sdet/index.json:660-661`（`kind: "policy"`） |
| 步骤 | 1) 只用 `permissions.write.allow` 判该席是否为 policy；2) 用四条件判；3) 比对结论 |
| 预期 | 单条版判 `default`（与 `kind` 冲突，误报 1 条）；四条件版判 `policy`（一致，0 条） |
| 判据 | 四条件版对该席 `DERIVABLE_FIELD` 不报；单条版报 1 条。两版差异存在本身即证明「必须四条件」。判据落地：对 18 席逐条件打表，四列全为假才判 `default`（对齐 `checks.ts:510-511` 原文 `seatArts.length > 0 \|\| writeAllow.length > 0 \|\| Boolean(exp.defaultLanding) \|\| exp.duty?.action?.landingMode === 'file'`） |
| 给开发的建议 | 把这席作为固定反例写进单元测试，名字就叫「单条 allow 不可作派生式」；否则重构时最容易被「简化」掉 |

### TC-020 新算子缺 `accepts` 必须报红
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R4 |
| 覆盖 | PRD:226 原文 `新增算子一律遵守 P5：声明 accepts、零 any、禁止 args.text`；`operators.ts:110` 原文 `if (forms.length === 0) throw new InputTypeError(point, field, '缺 accepts 声明')` |
| 前置 | 取 PRD:228-241 表中任一「新增」算子，并记录它的 `kind`：`'judge'`（判定，`group==='judge'`）还是 `'text'`（出句）——两者的门完全不同，见判据栏 |
| 步骤 | 1) 删除该算子的 `accepts` 声明；2) `node scripts/common/checks/check-input-contract.mjs`；3) `npm run check` 看 `input-contract` 行；4) judge 形态再跑一次触发运行时守卫（渲染或 `npm test`） |
| 预期 | judge 形态：stderr 出现 `INPUT_CONTRACT_UNRESOLVED:operator:<id>（缺 accepts 声明）`，`npm run check` 退出码非 0；**text 形态：两处都不红**（不在静态分母内，也没有 judge 可走运行时守卫） |
| 判据 | ①静态面分母：`scripts/common/checks/check-input-contract.mjs:187` 原文 `const l1 = Object.entries(ops).filter(([, o]) => o?.kind === 'judge' && o?.group === 'judge' && !o?.compose)`——只含 L1 判定算子。可执行判据只对 judge 形态成立：stderr 含 `INPUT_CONTRACT_UNRESOLVED:operator:<id>`（`:219` 原文 `INPUT_CONTRACT_UNRESOLVED:operator:${id}（缺 accepts 声明）`，该码自带「缺 accepts 声明」后缀），且 `input-contract` 行不再匹配 `unresolved 0$`（`scripts/check-all.mjs:771`）。②运行时面：`guardValue` 只在有 judge 且有 `ctx.input` 时触发（`src/docgen/models/shared/walk.ts:183` 原文 `} else if (typeof spec.judge === 'function' && ctx.input) {`），调用点见 `walk.ts:187`（agent）与 `src/docgen/models/rules/types/schema.ts:234`（rule）；抛出的 `InputTypeError` 在 `walk.ts:189-192` 被转成 `INPUT_TYPE_MISMATCH:<point>:<field>`，**故运行时输出不含「缺 accepts 声明」字样，不得据此判**。③text 形态缺 `accepts` 无任何静态门 → 标「待 spec 定义静态门（不可执行）」（§7 P-8） |
| 给开发的建议 | 运行时守卫（`guardValue`）只在有 judge 且有 `ctx.input` 时触发（见判据②的原文），静态门必须独立判「声明存在」，否则没被调用到的算子永远漏检。同时把 `scanAccepts` 的分母从 L1 扩到全部 `OPERATORS`（`:187` 那行加一条 text 分支），否则 text 算子永远在分母外 |

### TC-021 新算子带 `args.text` 必须报红
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R4 |
| 覆盖 | PRD:149 原文 `出句算子（shared/operators.ts）：固定句式 + 结构化 args，不许 args.text 自由文本`；PRD:226 |
| 前置 | 取 PRD:228-241 表中一个新增算子，把它的 `args` 改成 `{ text: { type: 'string' } }`；分两种形态：judge 算子 / text 出句算子 |
| 步骤 | 1) `node scripts/common/checks/check-statement.mjs`；2) `npm run check` 看 `statement` 行（judge 形态应红）并把 `type-boundary` / `model-values` 两行的「不红」记为排除项；3) text 形态再跑一遍，确认三行都不红 |
| 预期 | judge 形态：`check-statement` 首行 `holds` 从 0 变 1，stderr 出现 `JUDGE_HOLDS_TEXT:<新算子 id>`，退出码非 0；text 出句形态：**无门可红**（`holds` 只数 judge，`model-values` 只扫模型值，`type-boundary` 只数 `as`/`any`） |
| 判据 | `scripts/common/checks/check-statement.mjs:83` 原文 `if (o.args && Object.prototype.hasOwnProperty.call(o.args, 'text')) holds.push(id)`——分母是 `entries.filter(([, o]) => o?.kind === 'judge')`（`:73`），故只有 judge 算子带 `args.text` 才进 `JUDGE_HOLDS_TEXT`。可执行判据：judge 形态下 `holds` = 1 且 stderr 含 `JUDGE_HOLDS_TEXT:<新算子 id>`，`check-statement.mjs:123` 原文 `return r.findings.length === 0 ? 0 : 1` 使其退出码非 0，`npm run check` 随之红；退回后 `holds` 回 0、末行恢复 `check 全部通过`（`scripts/check-all.mjs:809`）。**`model-values`（`scripts/check-all.mjs:769`）与 `type-boundary`（`:773`）都不看算子 `args` 键名，不得当判据**。text 出句形态无静态门 → 标「待 spec 定义（不可执行）」（§7 P-8） |
| 给开发的建议 | 新增算子的登记流程（`operator-cases.json` ≥ 3 例 + `ops:freeze` + `index:write`，PRD:243）本身就该拒绝 `args.text`：把拒绝写进 `ops:freeze` 的校验，比事后靠门扫更快。但注意它现在也只覆盖判定算子——`scripts/common/tools/ops-freeze.mjs:21` 原文 `if (spec.kind !== 'judge') continue`，text 算子不会进冻结集 |

### TC-022 `as unknown as` 与 `any` 清零
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R4 |
| 覆盖 | PRD:83 原文 `不得出现 any / as unknown as` |
| 前置 | 改动落点在 `src/docgen/models/shared/operators.ts` 与 `src/docgen/builders/agents/policy/` |
| 步骤 | 1) `rg -n "as unknown as" src/docgen/models/shared/operators.ts src/docgen/builders/agents/policy/`；2) `rg -n ": any\b|as any" 同两处`；3) `npm run typecheck` |
| 预期 | 两条 `rg` 命中数均为 0；`typecheck` 退出码 0 |
| 判据 | 命中数 = 0 且 `typecheck` 通过。任一命中即判红（这类断言会把 `accepts` 契约绕过） |
| 给开发的建议 | 类型断言要带注释说明为何安全；无法说明的，说明该处还没建模，应该回到「结构字段 → 出句算子」两步，而不是断言绕过 |

### TC-023 `type-boundary --zero` 保持零基线
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 所属 | R4 |
| 覆盖 | PRD:83 S4 的可观察形态；既有门 `scripts/check-all.mjs:773` 的 `--zero` 用法 |
| 前置 | 无（当前基线已存在） |
| 步骤 | 1) `node scripts/common/checks/check-type-boundary.mjs --zero`；2) 比对输出 |
| 预期 | 输出匹配 `type-boundary-zero record 0/0 as 0/0 models 0/0 infra 0/0 builders 0/0`（`scripts/check-all.mjs:773` 的正则原文） |
| 判据 | 输出与上述正则完全匹配。若某列从 0 变成非 0，判红——即使是「只加了一处」也说明新代码引入了类型逃逸 |
| 给开发的建议 | 这个门已有零基线，别为「先跑通」临时放宽正则；放宽等于把这条判据删掉 |

### TC-024 段函数内中文句面归零
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 所属 | R5 |
| 覆盖 | PRD:84 原文 `段函数内不得出现中文句面`；PRD:126 `SECTION_PROSE` 红。**注意：PRD §6.10 只给四条判据（TEXT_PASSTHROUGH / NO_CARRIER / POLICY_PROSE / DERIVABLE_FIELD，PRD:275 原文 `一个文件四条判据`），`SECTION_PROSE` 只有码名与级别，没有扫描落点** |
| 前置 | P2–P4 段迁移完成；`renderBoundary.ts:168/183` 两句已改算子（PRD:106、:222）；**`SECTION_PROSE` 的扫描器待 spec 定义（§7 P-7），本用例改判可观察面** |
| 步骤 | 1) 取基线：`rg -n "[一-龥]{2,}[：。；]" src/docgen/models/agents/render/sections.ts`，逐行标「注释 / 字符串」；2) 用 `stripNonCode`（去注释 + 去字符串，既有实现见 `scripts/common/checks/check-statement.mjs:24` 原文 `export function stripNonCode(src)`）把注释剥掉后复扫；3) 迁移后复跑同一命令 |
| 预期 | 去注释后，字符串字面量里的中文句面计数 = 0；基线（迁移前）只作对照，不写死数字 |
| 判据 | 可执行判据（不依赖未定义的门）：去注释后复扫命中数 = 0，且 `动作：`、`时机：`、`出现即违反。` 三个句面（照 PRD:222 原文列举）在去注释后的结果里命中 0。**`SECTION_PROSE=0` 这一行在 spec 定义扫描落点前不得当判据**——PRD:275 写明四条判据，其中没有它，写出来也无处可读 |
| 给开发的建议 | 判据要能区分「字符串里的中文」与「注释里的中文」。注释必须豁免，否则一条解释性注释就会把门弄红，人被逼着删注释。落地顺序：先在 §6.10 补第 5 条（扫描对象 / 落点 / ok 行字段），再谈门；在此之前只用上面的 `rg` 判据 |

### TC-025 句面回归必须被拦（拿现状当反例）
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R5 |
| 覆盖 | PRD:388 证据原文 `sections.ts:484` 的 `动作：对${a.objects.join('与')}做${a.scope}${a.verb}` |
| 前置 | 迁移后该行已变成算子调用；`SECTION_PROSE` 扫描落点待 spec 定义（§7 P-7） |
| 步骤 | 1) 夹具内把该行临时改回模板字符串；2) 用 TC-024 的 `rg` 判据（去注释后扫中文句面）；3) 恢复 |
| 预期 | 去注释后的结果里出现该行（含 `动作：对`）；恢复后该行消失 |
| 判据 | 去注释后 `rg -n "[一-龥]{2,}[：。；]" src/docgen/models/agents/render/sections.ts` 的结果含该行文本 + 行号；恢复后该行不再命中。若夹具下仍为 0，说明判据扫的是产物而不是源码，判红。`SECTION_PROSE` 门形态待 spec 定义，暂不作判据 |
| 给开发的建议 | 扫源码而不是扫产物：产物里中文永远存在（产物就是中文卡面），扫产物必然恒绿 |

### TC-026 注释与键名不误伤
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 所属 | R5 |
| 覆盖 | PRD:126 `SECTION_PROSE` 的误报面（扫描器待 spec 定义，见 §7 P-7） |
| 前置 | `sections.ts` 里存在大量含中文的注释（如 `// 三段化（2026-11-13）：policy 席的身份 / 档位 / 平台限制归「权限」段首`，见 `sections.ts:602`）；去注释工具已存在：`scripts/common/checks/check-statement.mjs:24` 原文 `export function stripNonCode(src)` |
| 步骤 | 1) 用 TC-024 的 `rg` 判据原样扫一遍；2) 用 `stripNonCode` 剥掉注释与字符串后复扫；3) 比较两次数 |
| 预期 | 未剥时命中里含注释行；剥后注释子集命中 0，只留字符串子集 |
| 判据 | 两次结果的差集必须全部落在注释行上（逐行核对行号）；字符串子集命中随夹具变化。若剥注释后仍命中注释文字，判红（会逼人删注释，属误报）。**不要求 `SECTION_PROSE=` 这一字段**（未定义，见 TC-024 判据） |
| 给开发的建议 | 用 AST 取 `StringLiteral` / `TemplateExpression`；退路直接复用 `check-statement.mjs` 的 `stripNonCode`（已剥注释与字符串），不要新写一份行正则。行正则一定会把注释和文档字符串算进去 |

### TC-027 五段节点树齐备（policy 9 席 × 5 段 + default 9 席 × 4 段 = 81 格）
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 所属 | R6 |
| 覆盖 | PRD:108-116 五段 v2 要求；PRD:128 `LEGACY_SECTION` 的对照面 |
| 前置 | P2（`permissions`/`ban`）、P3（`duty`/`conflict`）、P4（`must`）全部落地；`coverage-matrix.mjs` 可跑 |
| 步骤 | 1) `node scripts/common/tools/coverage-matrix.mjs`；2) 读 `duty`/`must`/`conflict`/`permissions`/`ban` 五行；3) 再读 `output/registry/coverage-matrix.json` 逐格核 `rendered` |
| 预期 | `duty`/`must`/`conflict`/`permissions` 四行 `legacy 席 = 0`、`tree 席 = 18`；`ban` 行 `legacy 席 = 0`、`tree 席 = **9**` |
| 判据 | 分母口径：`coverage-matrix.mjs:104` 原文 `if (c.rendered) t[c.mode] += 1` —— 只统计**有产出**的格；非 policy 席的 `ban` 格 `rendered=false`（`sections.ts:618` 原文 `if (M.boundary?.kind !== 'policy') return [];`）不进分母。故 `ban` 的 `tree 席` 上限 = policy **9** 席，不是 18；五段合计 = 9 席 × 5 段 + 9 席 × 4 段 = **81** 格（18 席里 default 9 席本就不出 `ban`/`escalation`）。判据：四行 `tree=18`、`ban` 行 `tree=9`、五行 `legacy=0`、五行 `unconsumed=0`；任一格不符即判红 |
| 给开发的建议 | 表头原文见 `coverage-matrix.mjs:116` 原文 `段\tlegacy 席\ttree 席\t句数\t加粗行\tunconsumed`。这张矩阵是「迁移覆盖」的唯一账本，不要另写一份统计（PRD:130）。另两条：①在表注写清每段的可渲染席数（`ban`/`escalation` = 9，其余 = 18），否则每个人都会把 9 读成缺口；②**不要**给 default 9 席也建 `sections.ban` 树——那些格 `rendered=false`，会新增 9 棵死树（等同把死树从 `escalation` 搬到 `ban`） |

### TC-028 删了树但有产出 → `LEGACY_SECTION` 红
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R6 |
| 覆盖 | PRD:128 原文 `LEGACY_SECTION：sections.<段> 缺失且该段有产出 / 红（Task 7 v2 切）` |
| 前置 | **需 spec 定义 `--root` 夹具入口（见 §7 P-1）**。夹具席必须是 **policy 席**（如 `senior-sdet`，`boundary.kind: "policy"` 见 `senior-sdet/index.json:661`），因为 `ban` 只对 policy 席出段。先跑 `coverage-matrix` 断言该席 `ban` 格 `rendered=true`——否则「该段有产出」不成立，`LEGACY_SECTION` 本就不该报。夹具动作：删掉该席的 `sections.ban`（迁移后存在的树），其余不动 |
| 步骤 | 1) 先确认该席 `ban` 格 `rendered=true`；2) `--root <夹具目录>` 跑扫描；3) 看 `LEGACY_SECTION` 条数 |
| 预期 | 1 条 `LEGACY_SECTION:senior-sdet:ban`；`npm run check` 红 |
| 判据 | 输出含 `LEGACY_SECTION:<该 policy 席>:ban`；`npm run check` 退出码非 0。若条数 0，先排查前置而不是直接判门缺陷：**用 default 席（如 `reviewer-qa`）当夹具时 `ban` 格 `rendered=false`，删树不产生「有产出」，本就不该命中**（`sections.ts:618`）；PRD:128 原文 `LEGACY_SECTION：sections.<段> 缺失且该段有产出 / 红（Task 7 v2 切）` |
| 给开发的建议 | `LEGACY_SECTION` 与 `DEAD_SECTION_TREE` 是一对反向判据（缺树 vs 多树），必须同时上线；只上一个，缺口就换个方向留着 |

### TC-029 `permissions` 仍整句调 `renderAuthority` 必报
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R6 |
| 覆盖 | PRD:114 原文 `permissions ... 禁止 renderAuthority 整句`；PRD:389 证据 `sections.ts:605` 原文 `text: renderAuthority(M.seat.id, M),` |
| 前置 | 夹具内恢复该调用 |
| 步骤 | 1) 跑树侧扫描；2) 跑 `SECTION_PROSE`（扫描落点待 spec 定义，见 §7 P-7；未定义时本步记「不可执行」）；3) 看是否有一条命中落在 `permissions` 段 |
| 预期 | `TEXT_PASSTHROUGH:<席>:statementTextPermissionTier` 命中 1 条 |
| 判据 | 输出含 `statementTextPermissionTier` 的 finding，条数 ≥ 1，且段名 = `permissions`。渲染侧同句也应进 `TEXT_PASSTHROUGH`（PRD:426 记录该算子 27 句） |
| 给开发的建议 | 迁移完成的判据不是「产物没变」，是「承载者换了」。同句移到算子属于原地不动，必须被 `TEXT_PASSTHROUGH` 抓住 |

### TC-030 `duty` 整句塞 `para` 必报
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R6 |
| 覆盖 | PRD:112 原文 `duty ... 按 capabilities[] 六槽出句；不得整句塞 para` |
| 前置 | 夹具：`sections.duty` 下放一个 `{layout:'para', children:[{layout:'text', props:{text:'<三行职责整段>'}}]}` |
| 步骤 | 1) 跑扫描；2) 检查 `duty` 段是否有 `TEXT_PASSTHROUGH` 或「无算子承载」命中 |
| 预期 | 命中 1 条，定位到 `sections.duty` 下的整段文本节点 |
| 判据 | 输出条数 1 且路径含 `sections.duty`；当前 PRD 只写了「不得塞 para」，未给码名——判据落地需明确码名（建议 `TEXT_PASSTHROUGH` 或新增 `BATCH_PARA`），缺码名则本用例判「判据不完整」（记 §7 P-2 同类问题）。可观察替代判据：`sections.duty` 节点树内不得出现 `layout:'text'` 且 `props.text` 长度 > 24 的节点 |
| 给开发的建议 | 「不得塞 para」需要一个可执行定义：把上限写成「任一文本节点 props.text 不得含 `。`」，并给出正例（短标签）与反例（三行段落）各一 |

### TC-031 `globalRules` 每条须带 `criterion`
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 所属 | R6 |
| 覆盖 | PRD:116 原文 `must ... globalRules 每条须带 criterion，句子由算子出` |
| 前置 | 现状：`_shared.json:153-180` 的两条 `globalRules` 只有 `text` 整句 + `checks.allOf`，`criterion` 键 0 个（§2 第 9 条）。**注意**：`_shared.json` 全文 `"criterion"` 有 12 处（`rules.must[*].criterion` 9 处 + `"field": "criterion"` + `"id": "criterion"` 2 处，见 §2 第 13 条），它们都不在 `globalRules` 内，**不能**当本用例基线 |
| 步骤 | 1) 迁移前数 `globalRules[*].criterion` 键数；2) 迁移后复跑；3) 看 `must` 段是否仍有整句 |
| 预期 | 迁移前 0；迁移后等于 `globalRules` 长度（当前 2 条，锚 `_shared.json:155` 与 `:179` 的 `"id"`）；另可旁证 `must` 段 `TEXT_PASSTHROUGH=0`（该字段 PRD:124 已定义） |
| 判据 | `globalRules[*].criterion` 键数 = `globalRules` 长度（当前迁移后应为 `2 = 2`）；不相等即判红。命令限定在 `globalRules` 段：`node -e "const m=require('./data/docgen/models/agents/jsons/_shared.json');const g=m.globalRules;console.log(g.length, g.filter(x=>'criterion' in x).length)"` → 期望 `2 2`。**不得**用 `rg -c '"criterion"' _shared.json`（= 12）当判据——那 12 处只有 0 处在 `globalRules` 内，用它判必然误红 |
| 给开发的建议 | `criterion` 要能指向已有判据（`judgedBy` 引用），不能是自由中文。否则只是把整句从 `text` 搬到 `criterion`，换个字段继续存散文 |

### TC-032 死树计数与 `consumed` 口径对齐（9 棵）
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 所属 | R6 |
| 覆盖 | PRD:127 原文 `DEAD_SECTION_TREE：有 sections.<段> 但该席永不渲染该段 / warning`；PRD:49 原文 `渲染不到的树 ... 9 棵死树` |
| 前置 | 现状 9 席 `default` 均有 `sections.escalation`（§2 第 4 条）；`sections.ts:629` 原文 `if (M.boundary?.kind !== 'policy') return [];`；`coverage-matrix.mjs:79` 原文 `return { section, ...stats, consumed: stats.rendered ? consumedOf(agentKind, M, shared, section) : '—' }` |
| 步骤 | 1) 跑 `coverage-matrix` 并读 `output/registry/coverage-matrix.json`；2) 统计 `section === 'escalation'` 且 `rendered === false` 的格数；3) 跑 `DEAD_SECTION_TREE` 计数 |
| 预期 | 两者都等于 9；删除死树或改用 `writesOf(M)` 门控后，两者同步降到 0 |
| 判据 | ①`sections.escalation` 存在且 `rendered=false` 的格数 = 9（迁移前）/ 0（迁移后）；②该数 = `DEAD_SECTION_TREE` 条数。两数不等即判红（说明存在第二套统计，违反 PRD:130）。**不要用 `consumed='no'` 当判据**：未渲染格记 `—`（`coverage-matrix.mjs:79`），现状 `"consumed": "no"` 为 0，用它判 9 必然红 |
| 给开发的建议 | 死树是 warning 不是红，所以它不会自己消失。给一条「本批必须下降」的批内判据，否则 warning 永远 9。判据取 `rendered=false` 而不是 `consumed`：前者是「本就不出段」，后者是「出了段却没读树」，两件事不能混 |

### TC-033 残留字段与常量归零
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 所属 | R7 |
| 覆盖 | PRD:139 原文 `确认 boundaryText、DEFAULT_BOUNDARY 无残留（均已 0 命中）`；PRD:136 `删 boundary.kind` |
| 前置 | P5 收口完成 |
| 步骤 | 1) `rg -n "boundary\?\.kind\|boundary\.kind" src scripts`；2) `rg -n '"kind": "(policy\|default)"' data/docgen/models/agents/jsons/*/index.json`；3) `rg -n "boundaryText\|DEFAULT_BOUNDARY" src scripts output` |
| 预期 | 三条均为 0 命中 |
| 判据 | 三条命令命中数全为 0。任一非 0 即判红，且须区分「注释里提到」与「代码里使用」——注释里说明历史可保留，但要在 finding 里标明 |
| 给开发的建议 | 删除类判据要连 `_baseline.json` 一起扫：基线文件是同形展开（`kind.ts:84` 原文 `snapshot: ... expandOwn(...)`），只改 `index.json` 会让基线里留着旧字段 |

### TC-034 只改 gating 不改 7 处断言 → 检查红
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R7 |
| 覆盖 | PRD:137 原文 `联动点清单（删除前必须同批改）：3 处 gating（sections.ts:603 / :618 / :629 改 writesOf(M)）+ 7 处测试断言` |
| 前置 | 夹具：只改 3 处 gating，保留 `boundary-source.test.ts:52/67/75/82`、`render-sections.test.ts:65`、`command-single-source.test.ts:17`、`boundary-write-policy.test.ts:21` 原断言 |
| 步骤 | 1) `npm test`（或对应测试入口）；2) 看失败用例名 |
| 预期 | 至少 1 个测试失败，失败用例落在上述 7 处断言所在文件 |
| 判据 | 退出码非 0，且失败输出含上述四个文件名之一。若全绿，说明断言是「跟着实现改」的镜像断言（无判别力），判红 |
| 给开发的建议 | 这 7 处断言应该在改实现**之前**先红一次（红-绿顺序），并把红的输出贴进 gate-record。先改实现再改断言，等于把测试变成抄写 |

### TC-035 `.mjs` 里不得出现第三份 `writes`
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 所属 | R7 |
| 覆盖 | PRD:137 原文 `writes 从 checks.ts 提到共享导出，禁止在 .mjs 写第三份` |
| 前置 | `writes` 已提为共享导出 |
| 步骤 | 1) `rg -n "defaultLanding\|landingMode" scripts/`；2) 检查是否有本地重写的四条件判断 |
| 预期 | `scripts/` 下 0 处自行判断写落点（只允许 import） |
| 判据 | `rg` 命中 0；`prose-scan.mjs` 中 `writesOf` 必须是 import 而非本地定义（`rg -n "function writesOf\|const writesOf =" scripts/` 命中 0） |
| 给开发的建议 | `.mjs` 与 `.ts` 跨语言复用只能靠 import + ts 加载器（仓库已在用，见 `check-expressiveness.mjs:12` 从 `.ts` 导入）。为此写第二份实现，是最容易漂移的地方 |

### TC-036 批前取证 19 份 + 零 diff + `check` 末行
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 所属 | R8 |
| 覆盖 | PRD:330 原文 `19 份齐全（18 agent + 1 rule）`；PRD:333 `零 diff 批必须为空`；PRD:335 `末行 check 全部通过` |
| 前置 | 本批为零 diff 类型批（只改结构不改文案） |
| 步骤 | 1) `Get-ChildItem output/agents,output/rules -Filter *.md \| Get-FileHash` 写 `tmp/hashes/<批>-before.json`；2) `npm run agents:generate`；3) 再取哈希写 `-after.json`；4) `Compare-Object`；5) `npm run agents:baseline:update -- --seat <席>`；6) `npm run check` |
| 预期 | before 文件键数 19；`Compare-Object` 输出空；`check` 末行 `check 全部通过` |
| 判据 | before/after 两份 JSON 各自键数 = 19；`Compare-Object` 无输出行；`npm run check` 末行精确等于 `check 全部通过`（`scripts/check-all.mjs:809`）。三者缺一即判不合格 |
| 给开发的建议 | 哈希清单要连产物路径一起存（不能只存哈希），否则回滚时无法核对「少了一份」。19 份里 rule 那份只作对照不参与改动（PRD:4 原文 `后者只作哈希比对，不改内容`） |

### TC-037 只取 18 份（漏 rule）判不合格
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R8 |
| 覆盖 | PRD:330 原文 `19 份齐全（18 agent + 1 rule）` |
| 前置 | 施工方只取 `output/agents` |
| 步骤 | 1) 按只取 agents 的写法生成 before.json；2) 统计键数；3) 与 §2 第 1 条比对 |
| 预期 | 键数 18，少于 19 |
| 判据 | before.json 键数必须 = 19；= 18 判不合格（`output/rules/evidence-before-conclusion.md` 这一份被漏掉）。同时报出缺失路径 |
| 给开发的建议 | 19 这个数字要写进脚本常量并从目录实数校验，别写在文档里靠人记。写成常量后，`18` 才会当场报错 |

### TC-038 跑默认 `--all` 会把 18 席基线全重签
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R8 |
| 覆盖 | PRD:334 原文 `npm run agents:baseline:update --seat <席> / 只重签本批改动席`；§2 第 7 条 |
| 前置 | 本批只改 1 席 |
| 步骤 | 1) 先取 18 份 `_baseline.json` 哈希；2) 按 PRD 字面执行 `npm run agents:baseline:update --seat <席>`；3) 再取哈希比对 |
| 预期 | 按 PRD 字面写法会落到 `package.json:34` 的 `--all`，18 份基线全部变动 |
| 判据 | 变动份数必须 = 1；= 18 判不合格。正确写法是 `npm run agents:baseline:update -- --seat <席>`（`--` 后的参数才透传给脚本；脚本自述见 `update-baseline.ts:34` 原文 `用法：--seat <名> \| --all [--check] [--root <仓根>]`） |
| 给开发的建议 | 把 `package.json:34` 的默认值从 `--all` 改成无参（无参即报用法错误，`update-baseline.ts:34` 已是该行为），从根上消除误签。这条不改，每批都会有人手滑 |

### TC-039 `git revert` 后产物与基线一起回落
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 所属 | R8 |
| 覆盖 | PRD:336 原文 `git revert <本批 commit> / 产物与基线一起回退` |
| 前置 | 本批已提交，commit 号已知；TC-036 的 before.json 在 |
| 步骤 | 1) `git revert <sha> --no-edit`（由用户执行）；2) 重新取 19 份产物哈希；3) 与 before.json 逐份比对；4) 取 18 份 `_baseline.json` 哈希比对 |
| 预期 | 19 份产物逐份一致；18 份基线逐份一致 |
| 判据 | 逐份比对差异数 = 0。若产物一致但基线不一致，说明该批把基线改动放在别的 commit 里（未一起回退），判不合格 |
| 给开发的建议 | 「产物 + 基线 + 门」三样必须同 commit。分三个 commit 提交时，`git revert` 只回一半，回滚判据就形同虚设 |

### TC-040 扫到 0 个对象必须报错，不得静默绿灯
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 所属 | R8 |
| 覆盖 | 判据失能面；对齐 `check-expressiveness.mjs:124` 原文 `expressiveness: 扫描 0 个产物（判据失能，root=${root}）` 与 `:130` 原文 `expressiveness: 扫描 0 句（判据失能，归属表没有可核对对象）` |
| 前置 | **需 spec 定义 `--root` 夹具入口（见 §7 P-1）**。造一个空 `--root` 目录（无产物、无归属表） |
| 步骤 | 1) `node scripts/common/checks/prose-scan.mjs --report --root <空目录>`；2) 看退出码与 stderr |
| 预期 | 退出码非 0；stderr 含「判据失能」或「扫描 0」 |
| 判据 | 退出码非 0 且 stderr 含 `0` 与 `判据失能`/`扫描 0` 之一。若退出码 0 且打印 `POLICY_PROSE=0`，判红——这正是「门恒绿」的生成方式 |
| 给开发的建议 | 把「扫描对象数」作为 ok 行第一个数字，0 时直接抛。`check-expressiveness.mjs:124`/`:130` 已有两条先例，照抄同形态即可 |

### TC-041 未签上游 §11 第 1/2 条就迁 `duty` → 阻断
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R9 |
| 覆盖 | PRD:51 原文 `上游 PRD §11 第 1/2/3 条未签`；PRD:91 原文 `签上游 PRD §11 第 1/2/3 条 → 政策层结构化（S1） → 段迁移（Task 2–6 v2） → 门切阻断（Task 7 v2）` |
| 前置 | 上游 PRD:490 原文 `第 1–5 条待签，正文暂按现写法` |
| 步骤 | 1) 查上游 PRD §11 第 1、2、3 条的签字状态；2) 查 `gate-record` 是否有对应签字行；3) 尝试进入 P3（`duty`/`conflict` 迁移） |
| 预期 | 第 1/2/3 条仍为待签，签字行缺失；P3 必须被阻断 |
| 判据 | 上游 PRD:490 原文仍含「第 1–5 条待签」→ P3 不得开工。落成判据：`gate-record` 中必须存在含「§11 第 1」「§11 第 2」的签字行；缺行即判流程违规。若强行开工，产物哈希必变（PRD:349 原文 `18 席文案变`）且返工（PRD:51 原文 `现在迁 duty 必返工`） |
| 给开发的建议 | 把「签字行存在」写成 P3 的前置脚本检查（一行 `rg` 就够），别靠会议记忆。文档里的顺序锁在代码里没有对应物，等于没有锁 |

### TC-042 「第 6、7 条已签」不等于「第 1/2/3 条已签」
| 项 | 内容 |
|---|---|
| 类型 | 边界 |
| 所属 | R9 |
| 覆盖 | 上游 PRD:490 原文 `签字状态：**第 6、7 条已签字（2026-12-03）…第 1–5 条待签，正文暂按现写法。**`（同一行同时给出两个集合）；与 PRD:51 要求的第 1/2/3 条是不同集合 |
| 前置 | 上游 PRD §11 现状 |
| 步骤 | 1) 在上游 PRD §11 定位「第 6、7 条已签」与「第 1–5 条待签」两处；2) 判断能否据此开工 P3 |
| 预期 | 不能。已签的是第 6/7 条（词源与命名）；P3 需要的是第 1/2/3 条（`for` 槽、`capabilities` 替换节奏、`duty` 自定义禁写），而它们落在「第 1–5 条待签」区间内 |
| 判据 | 判定依据必须引用「第 **1/2/3** 条」的签字状态，不得引用第 6/7 条（第 6/7 条只作边界说明，不属 P3 的门）。可观察判据：`gate-record` 的签字行必须逐条列编号（`§11-1 已签` / `§11-2 已签` / `§11-3 已签`）；只写「§11 已签」而无编号的，判不合格（无法区分签了哪条） |
| 给开发的建议 | 签字行格式固定为 `§11-<n> 已签 <日期>`，一条一行。合并成「已签」是不可核的表述 |

### TC-043 `manner` / `degree` 悬空词必须报红
| 项 | 内容 |
|---|---|
| 类型 | 负例 |
| 所属 | R9 |
| 覆盖 | 上游 PRD:136 原文 `manner / degree 必须是可解析引用，不得写「按程序」这类悬空词`；上游 PRD:142 非法示例 `按程序` |
| 前置 | 夹具：`capabilities[0].manner = '按程序'`（无 `ref:` 前缀、非结构化数组） |
| 步骤 | 1) 跑上游对应门（`capabilities` 校验）；2) 看是否报红；3) 再看 `duty` 出句是否把「按程序」原样印出 |
| 预期 | 校验红；产物中不出现「按程序」字样 |
| 判据 | 校验退出码非 0；且 `rg -n "按程序" output/agents/` 命中 0。后者是最终判据——悬空词最坏的结果是原样印到卡面上 |
| 给开发的建议 | 校验要同时卡「形态」（`ref:template:*` / `ref:criteria:*` / 步骤数组）与「产物」（悬空词不得出现在输出）。只卡形态，出句算子仍可能把它印出去 |

### TC-044 `dimension` 落地且 `perspective` 归零
| 项 | 内容 |
|---|---|
| 类型 | 正例 |
| 所属 | R9 |
| 覆盖 | 上游 PRD:406-410 的字段迁移表；上游 PRD:431 反例 `DIMENSION_TAUTOLOGY`；PRD:88-94 的「上游先定稿」前提 |
| 前置 | 上游 §11 第 7 条已签（上游 PRD:490） |
| 步骤 | 1) `rg -n '"perspective"' data/docgen/models/agents/jsons/*/index.json`；2) `rg -n '"dimension":' data/docgen/models/agents/jsons/*/index.json`；3) `rg -n "视角" output/agents/`；4) 抽查 3 席产物句面 |
| 预期 | 键形态 `"dimension":` 落在 11 席（上游 PRD:436 原文 `11 席的 description 与职责触发句全变`）；产物「视角」0 命中；句面形如「从 <维度> 维度」而非「<角色>视角」 |
| 判据 | ①`"dimension":`（**带冒号，键形态**）命中 **11** 个文件；②「视角」在 `output/agents/` 命中 0；③`"perspective"` 归零只在「问题卡字段同批改名」前提下成立——上游 PRD:406 只改 `triggers[].perspective` 与 `perspectives` 词表，若卡面字段名不动则本条判「待上游 §11 第 7 条细化」，不得按 0 判红。**排除项**：裸串 `"dimension"` 现状 24 处 / 12 个文件（每席 2 处：`observable.coversAll.values`、`cardField[].id`），`reviewer-audit/index.json:133` 的 `"dimension",` 与 `:177` 的 `"id": "dimension"` 属问题卡字段，**不计入**——用裸串会把 12 当席数而误判（§2 第 12 条） |
| 给开发的建议 | 这是文案 + 字段重命名批（上游 PRD:437 原文 `属文案 + 字段重命名批`），不能混进零 diff 批。批类型判错，TC-036 的「零 diff」判据就必然失败 |

---

## 5 本席必答自检（针对本交付物）

> 每行必答；证据栏给文件:行号。

| # | 义务 | 结论 | 证据（文件:行号 + 原文摘句） |
|---|---|---|---|
| 1 | 交付物正文：依据充分、来源多源（依据锚 ≥ 2，来自 ≥ 2 个不同文件） | 成立。正文引用来自 PRD、上游 PRD、`sections.ts`、`attribution.mjs`、`check-expressiveness.mjs`、`checks.ts`、`operators.ts`、`package.json`、`check-all.mjs`、`_shared.json`、各 `index.json`，共 11 个文件以上；§11 另引入 spec 文件、`coverage-matrix.mjs`、`boundary-source.test.ts`，来源文件数增至 14 个以上 | `docs/prd/20261203221650-agent-card-prose-elimination.md:132` 原文 `故改判「全为**带 fallback** 的 layout:text」`；`scripts/common/tools/attribution.mjs:64` 原文 `else if (carriers.length === 0 && layout) carriers.push({ op: 'layout:text', span: [start, end], fallback: true })` |
| 2 | 交付物证据：结论行各带依据锚 | 成立。44 条用例的判据栏均给命令或路径:行；§2 十三条基线各带锚；§3.2 每行带 TC 编号；§11 的 14 条 S 每条都带「spec:行号 + 代码 path:line」双锚 | `src/docgen/models/agents/verify/checks.ts:510` 原文 `const writes = seatArts.length > 0 \|\| writeAllow.length > 0 \|\| Boolean(exp.defaultLanding) \|\|`；`scripts/common/checks/check-expressiveness.mjs:109` 原文 `for (const s of sentences) if (!attributed.has(s)) findings.push(\`UNATTRIBUTED_SENTENCE:${file}:${s}\`)` |
| 3 | 交付物正文：术语有中文解释（非空） | 成立。§0 术语表 15 条，每条给中文解释；§11 另补 7 条本轮新增术语（段函数体、口径空集恒假、冻结清单、consumed、legacy 列、footprint 明细等） | 本文件 §0（`门恒绿`、`carriers`、`lastKey`、`writes(m)`、`死树`、`判据失能` 等）；本文件 §11.1 |
| 4 | 交付物正文：问题项为空时须写「全过、无问题」 | 正文问题项**非空**：§7 有 P-1～P-9（9 条），§11 有 S-01～S-14（14 条），合计 **23 条**，故不适用该写法；已逐条给出问题、不可测/歧义成因与建议改法 | §7 P-1（夹具入口缺口）～P-9（矩阵分母易读成 18）；§11 S-01（段函数体边界）～S-14（分批收口缺本批目标计数） |
| 5 | 交付物附录：问题项为空时须写「全过、无问题」 | **全过、无问题**。附录只承载产物清单与计数口径，未发现需处置的问题 | §8 附录 A（19 份产物清单）、附录 B（未覆盖与移交清单） |

---

## 6 本席清单核对（10 条，逐条给原文摘句）

| # | 条目 | 判定 | 原文摘句（文件:行号） |
|---|---|---|---|
| 1 | 输入空间核对 | hit | `docs/prd/20261203221650-agent-card-prose-elimination.md:310` 原文 `const PROSE_FIELDS = new Set(['label', 'location', 'hostRule', 'clause', 'purpose', 'reason', 'note', 'form'])`；输入空间 = 该白名单 + `forms.*` + `commands.verbs` 豁免（PRD:313 原文 `if (path.includes('verbs')) return`） |
| 2 | 状态与转移核对 | hit | `docs/prd/20261203221650-agent-card-prose-elimination.md:91` 原文 `签上游 PRD §11 第 1/2/3 条  →  政策层结构化（S1）  →  段迁移（Task 2–6 v2）  →  门切阻断（Task 7 v2）`；门状态机另见 PRD:128 原文 `LEGACY_SECTION ... 红（Task 7 v2 切）` |
| 3 | 失败面核对 | hit | `docs/prd/20261203221650-agent-card-prose-elimination.md:132` 原文 `原判「carriers 为空」会被归属表的 layout:text 兜底恒绿`；`docs/prd/20261203221650-agent-card-prose-elimination.md:279` 原文 `树侧单独扫恒为 0` |
| 4 | 判据来源核对 | hit | `docs/prd/20261203221650-agent-card-prose-elimination.md:311` 原文前半 `const isProse = (s: string) => [...s].length > 24`（后半为「含中文标点」与「含反引号」两项，见 TC-005）；`docs/prd/20261203221650-agent-card-prose-elimination.md:319` 原文 `if (has(model.boundary, 'kind') && model.boundary.kind !== (writesOf(model) ? 'policy' : 'default'))` |
| 5 | 确定性核对 | hit | `docs/prd/20261203221650-agent-card-prose-elimination.md:353` 原文 `四计数只作旁证，不作验收依据（§12）`；`scripts/common/checks/check-expressiveness.mjs:124` 原文 `expressiveness: 扫描 0 个产物（判据失能，root=${root}）` |
| 6 | 回归资产核对 | hit | `docs/prd/20261203221650-agent-card-prose-elimination.md:330` 原文 `19 份齐全（18 agent + 1 rule）`；`docs/prd/20261203221650-agent-card-prose-elimination.md:335` 原文 `末行 check 全部通过`；`scripts/check-all.mjs:809` 原文 `console.log('check 全部通过')` |
| 7 | 判别力核对 | hit | `docs/prd/20261203221650-agent-card-prose-elimination.md:296` 原文 `if (row.carriers.length && row.carriers.every((c) => TEXT_OPS.has(c.op)))` 与 `:304` 原文 `if (row.carriers.length && row.carriers.every((c) => c.op === 'layout:text' && c.fallback === true))` —— 两条判据对不同输入给出不同结论，具备判别力；TC-012/TC-013 专门验证这一点 |
| 8 | 盲点雷达核对 | hit | `docs/prd/20261203221650-agent-card-prose-elimination.md:245` 原文 `permissionTier（现 { tier, tools }）、mustTiming（现 args.text）...不是新增，是改造或取代`；`docs/prd/20261203221650-agent-card-prose-elimination.md:137` 原文 `3 处 gating（sections.ts:603 / :618 / :629 改 writesOf(M)）+ 7 处测试断言` |
| 9 | 覆盖账核对 | hit | 本文件 §3.2 逐条给 R1–R9 的覆盖 TC 与不覆盖理由；§3.3 统计正 10 / 负 23 / 边界 11；负 + 边界 34 ≥ 正 10 |
| 10 | 出题分支覆盖核对（覆盖非空） | hit | PRD 六个分片 P0–P5（`docs/prd/20261203221650-agent-card-prose-elimination.md:346-351`）均有 TC：P0→R1/R2/R3（TC-001～TC-023）、P1→TC-001～TC-007、P2→TC-027～TC-029、P3→TC-030/TC-041、P4→TC-031、P5→TC-033～TC-035 |

---

## 7 评审发现（问题项 P-1～P-9）

> 本节是本席对被测 PRD 的观察，只记录，不裁决，不改 PRD。

| # | 问题 | 影响 | 依据锚 | 给开发的建议 |
|---|---|---|---|---|
| P-1 | 可测性缺口：`prose-scan.mjs` 的夹具注入入口（`--root` / `--facts`）在 PRD 与仓库都未定义（该脚本尚未存在）；`policyFacts.ts` 也不存在 | 本文件 **10 条**夹具类用例（TC-002、TC-003、TC-004、TC-006、TC-007、TC-010、TC-017、TC-018、TC-028、TC-040）在入口定义前只能判「不可执行」，回归资产等于没有 | PRD:275 原文 `新增 scripts/common/checks/prose-scan.mjs，一个文件四条判据`（`:275-322` 全文无 `--root` / `--facts` 字样）；既有可注入先例 `scripts/common/checks/check-expressiveness.mjs:147` 原文 `const ri = argv.indexOf('--root')`、`scripts/common/checks/check-input-contract.mjs:203` 原文 `const ri = argv.indexOf('--root')` | 第一天就把 `--root` 与 `--facts <json>` 做进 spec 的 CLI 段与脚本；上述 10 条用例的「前置」已逐条标注该依赖，入口未定义前一律判「不可执行」，不得判通过 |
| P-2 | 口径分叉：§6.11 只登记独立 `--report`，§6.10 又要求 findings 并入 `check-expressiveness` 并 `--check` 阻断，未要求两入口计数一致 | 可能出现「独立跑绿、`npm run check` 红」或反之，验收时无法判断信哪个 | PRD:331 原文 `node scripts/common/checks/prose-scan.mjs --report`；PRD:324 原文 `落点：check-expressiveness.mjs 的 findings 合并；--check 模式阻断` | 单一实现两个壳，见 TC-015 |
| P-3 | 豁免过宽：`path.includes('verbs')` 会把 `forbiddenVerbs`、`agentForbiddenVerbs` 等近似命名一并豁免 | 新字段里的整句直接漏检，且看不出来 | PRD:313 原文 `if (path.includes('verbs')) return`；近似命名实例 PRD:200 原文 `agentForbiddenVerbs?: string[]` | 改成完整路径后缀匹配，见 TC-004 |
| P-4 | 命令写法与脚本不一致：PRD 写 `npm run agents:baseline:update --seat <席>`，但 `package.json` 的是 `--all`，且 npm 需 `-- --seat` 才能透传 | 照文档执行会重签 18 席基线，违反「只重签本批改动席」 | PRD:334 原文 `npm run agents:baseline:update --seat <席>`；`package.json:34` 原文 `"agents:baseline:update": "node src/docgen/models/agents/scripts/update-baseline.ts --all",`；`update-baseline.ts:34` 原文 `用法：--seat <名> \| --all [--check] [--root <仓根>]` | 改 `package.json` 默认值 + 文档补 `--`，见 TC-038 |
| P-5 | 判据失能未定义：PRD:279 已承认「树侧单独扫恒为 0」，但 §6.4 门表没写「扫到 0 个对象时是绿还是红」 | 门恒绿最可能的成因就是这一条没定 | PRD:279 原文 `279 句的基线来自渲染期，树侧单独扫恒为 0`；反面对照 `check-expressiveness.mjs:130` 原文 `扫描 0 句（判据失能...）` | 0 对象一律抛错，见 TC-009/TC-040 |
| P-6 | 与既有散文门的关系未写明：仓库已有 `check-model-prose`（扫模型 JSON 的说明键），`POLICY_PROSE` 只扫政策 TS 层，两者覆盖面不重叠，但 PRD 未说明分工 | 读者容易以为「已经有散文门」，验收时用错门 | `scripts/common/checks/check-model-prose.mjs:13` 原文 `export const FORBIDDEN_KEYS = new Set(['meaning', 'explain', 'rationale', 'why', 'remark', 'remarks'])`；PRD:122 原文 `POLICY_PROSE \| S1：政策层字段含整句 \| 红` | 在 PRD 或 spec 里写一张「门 × 扫描层」对照表 |
| P-7 | `SECTION_PROSE` 只有门名没有扫描落点：§6.4 门表标「红」，§6.10 的四条判据里没有它，且 §6.10 还限定「全部读结构化数据、不解析 Markdown」（源码扫描与之相冲） | TC-024 / TC-025 / TC-026 与 TC-029 步骤 2 无法执行；段函数里的中文句面在 spec 补落点前无门可拦 | PRD:126 原文 `\| SECTION_PROSE \| S5：段函数内有中文句面 \| 红 \|`（只有码名与级别）；PRD:275 原文 `新增 scripts/common/checks/prose-scan.mjs，一个文件四条判据`（四条 = TEXT_PASSTHROUGH / NO_CARRIER / POLICY_PROSE / DERIVABLE_FIELD） | 在 §6.10 补第 5 条：扫描对象（`src/docgen/models/agents/render/*.ts` 的字符串字面量，去注释）、落点（并入 prose-scan 还是独立脚本）、ok 行字段名；在此之前这三条用例只认 TC-024 的 `rg` 可观察面 |
| P-8 | 新算子「禁 `args.text`」缺静态门：`check-input-contract` 的 `accepts` 分母只含 L1 判定算子；`check-statement` 的 `holds` 只数 `kind==='judge'`；`ops:freeze` 只冻结 judge 案例 | 新增的 **text 出句算子**带 `args.text` 时无门可红，R4 对 text 算子不可执行；text 算子缺 `accepts` 同样无静态门 | `scripts/common/checks/check-input-contract.mjs:187` 原文 `const l1 = Object.entries(ops).filter(([, o]) => o?.kind === 'judge' && o?.group === 'judge' && !o?.compose)`；`scripts/common/checks/check-statement.mjs:83` 原文 `if (o.args && Object.prototype.hasOwnProperty.call(o.args, 'text')) holds.push(id)`（分母见 `:73`）；`scripts/common/tools/ops-freeze.mjs:21` 原文 `if (spec.kind !== 'judge') continue` | 补一条冻结判据：「`OPERATORS` 中 `kind==='text'` 且 `args` 含 `text` 的算子集合 = 既有 10 个（逐 id 列出，其中 `logic-carrier` 8 个）」；TC-020 / TC-021 的 text 形态已标「待门」 |
| P-9 | 覆盖矩阵口径易被读成「18 席 × 5 段」：`ban` / `escalation` 只对 policy 席出段，矩阵只统计 `rendered` 格 | 按 18 判会得「`ban` 缺 9 席」的假缺口；反过来给 default 席建 `ban` 树会新增 9 棵死树 | `scripts/common/tools/coverage-matrix.mjs:104` 原文 `if (c.rendered) t[c.mode] += 1`；`src/docgen/models/agents/render/sections.ts:618` 原文 `if (M.boundary?.kind !== 'policy') return [];` | 在矩阵表注写清每段的「可渲染席数」分母（`ban` / `escalation` = 9，其余 = 18）；TC-027 与 TC-032 已按此改写 |

---

## 8 附录

### 附录 A 产物清单（19 份，§2 第 1 条的取数依据）

agent（18）：
`output/agents/detective-observer.md`、`output/agents/evidence-reader.md`、`output/agents/respondent-architect.md`、`output/agents/respondent-dev.md`、`output/agents/reviewer-actuary.md`、`output/agents/reviewer-ai.md`、`output/agents/reviewer-audit.md`、`output/agents/reviewer-backend.md`、`output/agents/reviewer-frontend.md`、`output/agents/reviewer-interaction.md`、`output/agents/reviewer-ops.md`、`output/agents/reviewer-product.md`、`output/agents/reviewer-qa.md`、`output/agents/reviewer-reader.md`、`output/agents/reviewer-security.md`、`output/agents/reviewer-ui.md`、`output/agents/senior-sdet.md`、`output/agents/speaker.md`

rule（1）：
`output/rules/evidence-before-conclusion.md`

### 附录 B 未覆盖项与移交清单

| # | 未覆盖项 | 移交去向 | 理由 |
|---|---|---|---|
| 1 | 279 句逐句人工判读 | P5 收口批的 gate-record | PRD:353 要求四计数只作旁证，逐句判读不是门能做的 |
| 2 | 逐句 before/after 文案对照 | gate-record（PRD:333 原文 `须附「逐句 before/after + 每个 carrier 前后变化」并逐行记入 gate-record`） | 属签字账，不由测试用例承载 |
| 3 | 上游 §11 第 4/5 条（`DESCRIPTION_SINGLE_SOURCE` / `CAPABILITY_CHECKLIST_DUP`） | 上游 PRD 自己的门 | 不在本 PRD 范围（PRD:4） |
| 4 | rule 卡与 skill 正文的散文 | 另立项（PRD:73 原文 `不在本期处理 rule 卡与 skill 正文（各自另立项）`） | 非目标 |
| 5 | 非 PowerShell 环境的哈希取证 | 施工方按平台补一份等价脚本 | 仓库与 PRD:330 现写法都用 PowerShell |

**附录问题项：全过、无问题。**

---

## 9 审核意见与处置

> 本节由本席（senior-sdet）记录对第 1 轮受审意见的**处置**；审核人 / 复核人两列留空，本席不代填任何人的签字。
> 受审意见原文：`.session/reviews/2026-12-04-064716-agent-card-prose-elimination-design/round-check.md`（签字以该文件为准）。

| # | 审核人 | 审核日期 | 意见 | 处置（采纳/不采纳 + 判据） | 复核人 |
|---|---|---|---|---|---|
| 1 | （见 round-check.md 的 P0-1） | 2026-12-04 | P0-1｜TC-027 期望 `ban` 的 `tree 席 = 18` 错（`ban` 只对 policy 9 席出段；矩阵只统计 `rendered` 格） | 采纳。TC-027 改为「policy 9 席 × 5 段 + default 9 席 × 4 段 = 81 格」，`ban` 行 `tree=9`、其余四行 `tree=18`，并写明分母来自 `coverage-matrix.mjs:104` 原文 `if (c.rendered) t[c.mode] += 1` 与 `sections.ts:618`；另加「default 席建 `ban` 树会 +9 死树」的判据。行号 `:114`→`:116` 同批修正 | 待复评 |
| 2 | （见 round-check.md 的 P0-2） | 2026-12-04 | P0-2｜TC-028 夹具席 `reviewer-qa` 是 default 席，`ban` 本就不产出，删树不构成「缺失且该段有产出」 | 采纳。夹具席换成 policy 席 `senior-sdet`（`senior-sdet/index.json:661` 原文 `"kind": "policy"`），并在前置与步骤各加一条「先断言该席 `ban` 格 `rendered=true`」；判据里写明「用 default 席当夹具本就不该命中，是夹具选错而非门缺陷」 | 待复评 |
| 3 | （见 round-check.md 的 P0-3） | 2026-12-04 | P0-3｜TC-014 断言「集合大小 = `rg -c logic-carrier` = 24」与「粗写法多 8 个」都与代码不符 | 采纳。改为：正式集合 = **8**、粗写法 = **10**、差集恰为 `{mustTiming, landingNote}`；并写明 24 是 `logic-carrier` 条数（含 16 个 `args: {}`），§2 新增第 11 条记录该事实与复跑命令（`rg -n "args: \{ text:"` → 10 行；`rg -c "textReason: 'logic-carrier'"` → 24） | 待复评 |
| 4 | （见 round-check.md 的 P0-4） | 2026-12-04 | P0-4｜TC-031 与 §2 第 9 条把 `criterion` 基线写成 0，实际 `_shared.json` 有 12 处 | 采纳。§2 第 9 条改为「`globalRules[*]` 内 0 条；全文 12 处与 `globalRules` 无关」，并新增第 13 条给出 12 处的分布（`rules.must[*]` 9 + `"field": "criterion"` 1 + `"id": "criterion"` 2）；TC-031 判据改为「`globalRules[*].criterion` 键数 = `globalRules` 长度」，命令限定 `globalRules` 段，并显式写「不得用 `rg -c '"criterion"'`（=12）」 | 待复评 |
| 5 | （见 round-check.md 的 P0-5） | 2026-12-04 | P0-5｜TC-032 用 `consumed='no'` 判 9，实际未渲染格记 `—`，该值为 0 | 采纳。判据改为「`section==='escalation'` 且 `rendered=false` 的格数 = 9」，并写明「不要用 `consumed='no'`」及原因（`coverage-matrix.mjs:79` 原文 `consumed: stats.rendered ? ... : '—'`） | 待复评 |
| 6 | （见 round-check.md 的 P0-6） | 2026-12-04 | P0-6｜TC-044 裸 `"dimension"` 计到 12（含 `reviewer-audit` 的问题卡字段） | 采纳。判据改为键形态 `"dimension":`（带冒号）命中 11 个文件，并注明裸串 24 处 / 12 文件属问题卡字段（`reviewer-audit/index.json:133`、`:177`）不计入；§2 新增第 12 条记录该读数 | 待复评 |
| 7 | （见 round-check.md 的 P1-1） | 2026-12-04 | P1-1｜TC-020：`check-input-contract.mjs:187` 的分母只含 L1 judge，text 算子缺 `accepts` 不会红 | 采纳。TC-020 重写为双形态：judge 形态用 `INPUT_CONTRACT_UNRESOLVED:operator:<id>`（`:219`）可执行判据；并给运行时真实调用点 `walk.ts:187` / `rules/types/schema.ts:234`，同时纠正「运行时输出含『缺 accepts 声明』」这一错误预期（`walk.ts:189-192` 把它转成 `INPUT_TYPE_MISMATCH:`）。**text 形态标「待 spec 定义静态门（不可执行）」→ §7 P-8** | 待复评 |
| 8 | （见 round-check.md 的 P1-2） | 2026-12-04 | P1-2｜TC-024/025/026 与 TC-029 步骤 2 依赖 `SECTION_PROSE`，而 §6.10 只有四条判据、无该门扫描落点 | 部分采纳：门形态**标「待 spec 定义扫描落点」→ §7 P-7**；三条用例改判已有可观察面（去注释后 `rg -n "[一-龥]{2,}[：。；]" sections.ts` 计数 = 0，去注释复用既有 `check-statement.mjs:24 stripNonCode`），TC-029 步骤 2 标「未定义时记不可执行」。原文中「`SECTION_PROSE=0` 即判据」的写法已删 | 待复评 |
| 9 | （见 round-check.md 的 P1-3） | 2026-12-04 | P1-3｜TC-021：`model-values` / `type-boundary` 管不到 `args.text` | 采纳。删掉对两门的指望，改判 `check-statement.mjs:83` 的 `JUDGE_HOLDS_TEXT` 拒绝路径（`:123` 非 0 退出），并指出 `ops:freeze` 也不覆盖（`ops-freeze.mjs:21` 原文 `if (spec.kind !== 'judge') continue`）；**text 出句形态标「待门」→ §7 P-8** | 待复评 |
| 10 | （见 round-check.md 的 P1-4） | 2026-12-04 | P1-4｜TC-002/003/004/006/007/010/017/018/028/040 依赖 `--root` / `--facts`，PRD 未写 | 采纳。10 条用例的「前置」逐条写明「需 spec 定义 `--root` 夹具入口（见 §7 P-1），未定义前判不可执行，不得判通过」；§7 P-1 由 8 条更新为这 10 条，**未删任何用例** | 待复评 |
| 11 | （见 round-check.md 的 P1-5） | 2026-12-04 | P1-5｜TC-009 的 `TREE_SIDE` / `RENDER_SIDE` / `JUDGE_DISABLED` 与分侧开关都不存在 | 采纳。三个自定字段与分侧开关全部删除（并在正文显式声明「无出处，已删」）；只保留「扫描对象 = 0 即抛错」（对齐 `check-expressiveness.mjs:124` / `:130`）这一条可观察面 | 待复评 |
| 12 | （见 round-check.md 的 P1-6） | 2026-12-04 | P1-6｜TC-011「与 `isLayoutSentence` 交集必须为空」恒真、无判别力 | 采纳。改为「`NO_CARRIER` 条数 = 归属表 `fallback:true` 行数」，并要求「不滤 fallback 的计数 > 该数」；删除交集判据并写明 `attribution.mjs:63-64` 是 `if / else if`（交集恒空的成因） | 待复评 |
| 13 | （交接口径单列，round-check 未列） | 2026-12-04 | P1-7｜TC-042 标题「6、7 已签 ≠ 1/2 已签」与 R9 的 1/2/3 集合不一致 | 采纳。标题与判据统一为「1/2/3」；第 6/7 条只作边界说明（不属 P3 的门），预期栏补「第 1–5 条待签区间含 1/2/3」，§3.2 的 R9 行同步改为「6/7 已签 ≠ 1/2/3 已签」 | 待复评 |
| 14 | （见 round-check.md 的 P2-1~P2-4） | 2026-12-04 | P2｜对照实验不可复跑；自定输出字段未定义；两处行号偏差；TC-001 分母零余量 | 已处置（不强制，逐条记结论）：①对照实验改为「对同一函数注入参数的单测断言」——TC-006 改单测、TC-018 改单测、TC-011 删对照、TC-014 改集合运算；②自定字段 `TREE_SIDE`/`RENDER_SIDE` 删除、`NO_CARRIER_FALLBACK`/`扫描文件数` 标注「本席建议字段，不作判据」、`SECTION_PROSE` 标待定义；③行号 `coverage-matrix.mjs:114`→`:116`、`check-expressiveness.mjs:148-152`→`:147-151`；④TC-001 分母写明二选一：口径 A（`policy/definitions/*.ts`）= 8 或口径 B（PRD:442 原文 `policy 定义层 8 文件 + renderBoundary.ts + boundaryInterpreter.ts`）= 10，禁用 `>=` 阈值 | 待复评 |
| 15 | （见 round-check.md 第 2 轮） | 2026-12-04 | 第 2 轮复评｜来源：`.session/reviews/2026-12-04-064716-agent-card-prose-elimination-design/round-check.md` 第 2 轮；结论：审计 **PASS**（P0 6/6、P1 主体闭合，新 P0/P1 = 0） | 采纳（复核席结论）。本席确认**已闭合**。遗留 P2 3 条（不阻断，不撤本行结论）：①夹具类用例逐条「不可执行」标注待补；②§2 第 9 条的 `_shared.json` 行号范围；③TC-009 的「计数类别数」表述。三条均属标注精度，不影响判据可执行性，随 spec 定义一并补 | （按 round-check.md 第 2 轮签字为准；本席不代填复核人） |

**处置汇总**

| 项 | 条数 | 状态 |
|---|---|---|
| P0（必改） | 6 | **全部关闭**（TC-027、TC-028、TC-014、TC-031+§2 第 9 条、TC-032、TC-044） |
| P1（必改） | 7 | **全部关闭**（TC-020、TC-024/025/026+TC-029 步骤 2、TC-021、10 条夹具用例前置 + §7 P-1、TC-009、TC-011、TC-042） |
| P2（可改） | 3 项（对应 round-check 的 P2-1~P2-4） | 已逐条处置，见上表第 14 行 |
| 仍标「待 spec 定义 / 待门」（不可执行，非缺陷） | 2 处 | ①`SECTION_PROSE` 扫描落点（TC-024/025/026、TC-029 步骤 2 → §7 P-7）；②text 出句算子的 `accepts` 静态门与 `args.text` 静态门（TC-020/021 的 text 形态 → §7 P-8）；另 `--root`/`--facts` 夹具入口（10 条用例 → §7 P-1）在 spec 定义前一律判「不可执行」 |
| 改动范围 | — | 只改本文件（§2 新增第 11–13 条、TC-001/002/003/004/006/007/009/010/011/014/017/018/020/021/024/025/026/027/028/029/031/032/040/042/044、§3.2 R9 行、§5 第 2/4 行、§7 P-1 与新增 P-7~P-9、§9）；未改 PRD、未改 `round-check.md`、未 commit |

**签署**：已闭合（2026-12-04）。（senior-sdet，2026-12-04；不对本轮意见作终裁，复评结论由复核席另签）

**本席待确认事项（供审核人判断，不作结论）**：
1. P-1 若不在 P0 阶段解决，本文 10 条用例将长期停留在「不可执行」状态——是否接受？
2. P-4 是否随 P1 一起改 `package.json`，还是单独一批？
3. P-6 的门 × 层对照表放 PRD 还是放 spec？
4. P-7 的 `SECTION_PROSE` 落点写进 §6.10 第 5 条，还是另立「源码级门」清单？
5. P-9 的 `ban` / `escalation` 分母（9）写进矩阵表注还是写进 PRD §6.3？

---

## 11 给开发的建议（spec 评审批次）

> **本节性质**：对本批 spec（`docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-design.md`，下称 SPEC，行号均指该文件）的**观察与建议**。本席只评审、只记录，不裁决他人分歧、不改 SPEC。编号用 `S-` 前缀，与 §7 的 `P-`（对 PRD 的观察）区分。
> **编号说明**：本节用 `11` 是沿用 SPEC 的节序（SPEC §10 = 需求承接表、§11 = 技术方案设计），本文件**不设 §10**，以免与 SPEC 节号串号。
> **判级口径**：P0 = 按 SPEC 字面实现会导致「门恒红 / 门恒绿 / 门与 TC 结论互斥」，验收无法闭合；P1 = 判据面缺失或口径二义，用例可写但结论不稳；P2 = 信息丢失或可维护性缺口，不影响本轮验收。
> **本节写入范围**：仅本文件。未改 SPEC、未改 PRD、未改 `src/`、`scripts/`、`data/`、`output/`。

### 11.1 本节新增术语（每个术语都给中文解释）

| 术语 | 中文解释 |
|---|---|
| 段函数 | `sections.ts` 里 `export const sections = { ... }` 对象下的一个成员（如 `duty` / `ban`），每个成员负责渲染产物里的一段；其函数体即「段函数体」 |
| 段函数体 | 段函数 `{ ... }` 内部的语句范围。**是否包含同文件的辅助函数**（`landingOf`、`checklistTableOf`、`outputFormatBodyOf`、`escalationStepsOf`）SPEC 未定义，这正是 S-01 要点的边界 |
| 口径空集恒假 | 判据写成 `carriers.length > 0 && carriers.every(f)` 时，集合 `f` 的判据对象（这里是 `TEXT_OPS`）若为空，`every` 对任何非空 `carriers` 都返回假 → findings 恒 0 → 门恒绿。这是「判据失能」的一种隐蔽形态，不是空数组的 `every` 恒真 |
| 冻结清单 | 由 SPEC 逐 id 写死的集合快照（如 `TEXT_OPS` 的 8 个算子），用于与运行时动态派生的集合比对，防止集合静默收缩（恒绿）或扩张（漏检） |
| consumed | `coverage-matrix.mjs` 的判据列：树存在且**渲染期真的读了这棵树**记 `yes`，没读记 `no`，该格本就不出段记 `—` |
| legacy 列 | `coverage-matrix.mjs` 汇总表的一列：统计「该段有产出但没有节点树」的席数，取数式为 `mode==='legacy' && rendered` |
| footprint 明细 | `checks.ts` 在 `WRITE_TIER_MISMATCH` 消息里拼的四路来源标记（`art=` / `write=` / `landing` / `file`），用于说明「writes 为真」是由哪一条条件推出的 |

### 11.2 意见总表（S-01～S-21）

| 编号 | 级别 | SPEC 行号 | 问题 | 为什么不可测 / 有歧义 | 建议改法 |
|---|---|---|---|---|---|
| S-01 | P0 | SPEC:183、SPEC:75、SPEC:110 | `SECTION_PROSE` 判红条件写「段函数体内 CJK 字符串字面量（含模板串）出现 ≥1 处」，但没定义两件事：①「段函数」的边界（只算 `sections` 对象的 12 个成员？还是含同文件辅助函数）；②哪些 CJK 字面量必须归零（段标题、分隔符、单位词、句前缀算不算） | 现状 `sections.ts` 的 CJK 字面量大量是**结构与标点而非散文**：`sections.ts:489` 原文 `return [h2('职责'), raw(body.split('\n')), blank()]`、`:478` 原文 `).join('、')`、`:475` 原文 `.join(a.landingJoiner \|\| '与 ')`、`:499` 原文 `const blocks = [h2('一定会'), notes(opText('mustTiming', ...))]`、`:531` 原文 `return [h2('禁止'), bullets(neverItemsOf(M, h)), blank()]`、`:550` 原文 `return ['## 冲突裁决', ...body.split('\n'), '']`。按字面「≥1 处即红、目标 0」，`'职责'`/`'、'`/`'与 '` 都判红 → 门恒红、目标不可达；若反过来只扫 `sections` 对象体、不扫辅助函数，则 `sections.ts:437` 原文 `return ['必填字段：', '', ...outputFormatFieldLines(o), '', '校验：', ...]` 这类句面可整体搬进 helper → 漏检。两种读法结论相反，TC-024/025/026 的判据无法闭合 | 在 SPEC §11.2 给三张清单并在 ok 行回显：①扫描范围 = 显式函数名列表（含 / 不含 helper，二选一写死）；②豁免清单 = 段标题、分隔符、单位词、句前缀（逐字面列全，不止举例）；③判据改成「命中集合 − 豁免清单 = 空」，并各给 1 条正例（`'职责'` 不判红）与 1 条反例（`修正：对…` 判红）。SPEC:75 的「现状 > 0」也要给出具体数与复跑命令，否则迁移前后无法对照 |
| S-02 | P0 | SPEC:165、SPEC:173、SPEC:216 | `--facts` 只写了一句 `facts?: string // 注入 POLICY_FACTS JSON，供负例夹具`，未定义：JSON 形状（完整 `POLICY_FACTS` 根对象？还是按路径的覆盖补丁）、合并语义（整替 / 深合并 / 数组合并规则）、取值来源（仓内文件路径 / 内联 JSON 字符串）、与 `--root` 的优先级 | SPEC:216 又要求「`--root`/`--facts` 解析后必须落在 `root` 内（防路径穿越），越界退出 2」——若 `--facts` 取内联 JSON 则无路径可校验；若强制落在 `root` 内，则跨目录共享夹具被拒。两处口径互相排斥。夹具形状一变，`POLICY_PROSE` 的 6 条负例（TC-002/003/004/005/006/007）的计数期望（1 条 / 3 条 / 2 条）全部无法构造，只能继续挂「不可执行」（同 §7 P-1） | 二选一并写死：口径 A（推荐）`--facts <root 内相对路径>` 指向 JSON 文件，文件内容 = **完整** `POLICY_FACTS` 根对象、整替不合并；口径 B `--facts '<内联 json>'`，同时把 SPEC:216 的越界校验限定为「仅 `--root`」。无论哪种，ok 行都要回显 `facts 来源` 与 `facts 键数`，让「注入了但没生效」当场可见 |
| S-03 | P0 | SPEC:180、SPEC:190、SPEC:211 | `TEXT_OPS` 的成员资格来源没写清：PRD:281-285 的参考实现是**运行时从 `OPERATORS` 动态派生**（`'text' in s.args && s.textReason === 'logic-carrier'`），SPEC:180 只补了「当前 8 个」；SPEC:190 的「只降不升」既没有比对机制、没有上一批计数存盘，也没有夹具 | 双向失效：①成员资格动态派生时，把任一算子改造成不含 `args.text`，`TEXT_OPS` 自动收缩；当它收缩到空集，SPEC:180 的 `carriers.every(c => TEXT_OPS.has(c.op))` 对任何非空 `carriers` **恒假** → 树侧 `TEXT_OPS.has(op)` 也恒假 → 双面同时 0，四码一起「归零」，而**没有任何迁移发生**（口径空集恒假，见 §11.1）；②成员资格冻结成 8 个 id 常量时，新增带 `args.text` 的算子不进集合 → 漏检；③「只降不升」只能靠人比对 SPEC:211 手抄进 gate-record 的行，无法机械判红 | SPEC 写死三条：①`TEXT_OPS` 由 `operators.ts` 派生，**同时**给冻结 id 清单（8 个逐 id 列出），两者不等即退出 1 报 `TEXT_OPS_DRIFT`；②`TEXT_OPS.size === 0` 或扫描到 0 个候选算子时按**判据失能**抛错（形态对齐 `check-expressiveness.mjs:124` 原文 `expressiveness: 扫描 0 个产物（判据失能，root=${root}）`），不得报 0；③四计数 + 7 码计数写入机器可读文件（见 S-14），`--check` 时与上一批比对，任一码上升即红。否则 SPEC:190 的「只降不升」应整句删掉 |
| S-04 | P0 | SPEC:179 | `POLICY_PROSE` 的豁免写成「路径含 `verbs` 跳过」，与 PRD:313 同形（`path.includes('verbs')`），但 TC-004 的判据要求 `forbiddenVerbs` **必须报红**（TC-004 原文「若输出为 0（被 `includes('verbs')` 一并豁免），判红——判据比 PRD 写法更宽，属缺陷」） | 同一份实现对两个文件给出相反结论：按 SPEC:179 字面实现，`boundary.flows.forbiddenVerbs` 路径同样含 `verbs` 子串 → 被跳过 → `POLICY_PROSE=0`；而 TC-004 判「0 即红」。验收时结论取决于信 SPEC 还是信 TC，属「门与用例互斥」 | 改成完整后缀匹配（`path.slice(-2).join('.') === 'commands.verbs'`）使 SPEC 与 TC-004 一致；或反向处置：SPEC 明写「本轮沿用 `includes` 豁免，`forbiddenVerbs` / `agentForbiddenVerbs` 已知漏检、不修」，并同步把 TC-004 从「判红」降级为「已知缺陷记录（不计入验收）」。二者只能选一个，不能各留一半 |
| S-05 | P1 | SPEC:110、PRD:222 | A3 把 `SECTION_PROSE` 的扫描面限定在 `sections.ts`（「不含 rule 侧段函数」），但 PRD:222 明文要求 `renderBoundary.ts:168/183` 两句改成 `detectionCmd({hasCommand})` 与 `writeFallback({exceptions})`。SPEC 现有 7 个码里没有任何一个覆盖这两个文件的中文句面 | 这两句属 PRD 遗漏清单第 6 条「渲染层硬编码句」。它们改不改，都不影响 `POLICY_PROSE`（扫的是 `POLICY_FACTS` 对象树，读不到 `.ts` 里的字符串字面量）、也不进 `SECTION_PROSE` 的扫描面 → 「改了」与「没改」在门上完全不可区分，P2 批可静默漏做 | 把 `SECTION_PROSE` 的扫描文件清单写成 `sections.ts` + `renderBoundary.ts` + `boundaryInterpreter.ts`（与 SPEC:216 的 10 文件口径一致）；或另给一条码。若坚持只扫 `sections.ts`，SPEC 必须写明「`renderBoundary.ts` 两句由哪条判据守住」，而不是留空 |
| S-06 | P1 | SPEC:184、SPEC:185、`coverage-matrix.mjs:39`、`:79`、`:104` | `LEGACY_SECTION` 取数面写「coverage-matrix 口径」，但矩阵里有两个不同概念：`legacy` 列 = `mode==='legacy' && rendered`（`coverage-matrix.mjs:39` 原文 `mode: tree ? 'tree' : 'legacy',` + `:104` 原文 `if (c.rendered) t[c.mode] += 1`）；`consumed` 列 = 树存在且渲染期真读了树（`:79` 原文 `consumed: stats.rendered ? consumedOf(agentKind, M, shared, section) : '—'`）。SPEC 的 `LEGACY_SECTION` 只等于前者，「树在但段函数没读」（`consumed==='no'`）**没有任何码覆盖**，而 TC-027 却把 `unconsumed=0` 写进判据 | ①承接不上：TC-027 的五条判据里有 1 条（`unconsumed=0`）在 SPEC 里找不到对应码，属「用例断言了 SPEC 未定义的判据面」；②漏检：若树接了但分流写错（树在、未消费），`LEGACY_SECTION`（树缺失才报）与 `DEAD_SECTION_TREE`（`rendered===false` 才报）都不红，缺口静默保留；③`rendered=false` 的格不入分母（`:104` 的 `if (c.rendered)`），若 SPEC 的「段有产出」不逐字等于 `rendered===true`，default 9 席的 `ban` 格会被误报 | SPEC 明写三个定义，逐字可译成代码：①`LEGACY_SECTION` = `rendered===true && mode==='legacy'`；②`DEAD_SECTION_TREE` = `sections.<段>` 树存在 `&& rendered===false`；③`consumed==='no'` 要么新增第 8 码（如 `UNCONSUMED_SECTION`，红 / warn 二选一写死），要么 SPEC 明写「不设门、只作矩阵列」，并把 TC-027 里该条判据删掉或标为「非门判据」 |
| S-07 | P1 | SPEC:142、SPEC:196、`checks.ts:510-511`、`boundary-source.test.ts:40-44` | SPEC 只说 `writesOf` 提取到 `verify/writes.ts` 后「供 `checks.ts`、`sections.ts`、扫描器共用」，**没写 `checks.ts` 的局部 `const writes` 是否删除**。而 `src` 内现状已有两份同式定义 | ①`checks.ts:510-511` 原文 `const writes = seatArts.length > 0 \|\| writeAllow.length > 0 \|\| Boolean(exp.defaultLanding) \|\|` / `exp.duty?.action?.landingMode === 'file'` 是函数内局部量，不会被提取动作自动消除；②`boundary-source.test.ts:40-44` 原文 `const writes = (m: SeatModelJson) => (m.seat.artifacts \|\| []).length > 0 \|\| ...` 是测试内第三份；③TC-035 的判据只扫 `scripts/`（`rg -n "function writesOf\|const writesOf =" scripts/`），对 `src` 内两处副本完全无判别力 → 「单源」只在新文件里单源，旧副本照旧运行，`DERIVABLE_FIELD` 与 `WRITE_TIER_MISMATCH` 可能基于两份不同公式漂移 | SPEC §11.4 第 2 条补一句「`checks.ts` 删除局部 `const writes`，改为 `import { writesOf }`；`boundary-source.test.ts` 的本地 `writes` 同步删除、断言改调 `writesOf`」；并给可执行判据：`rg -n "landingMode === 'file'" src/docgen/models/agents/` 命中仅 `verify/writes.ts` 一处。TC-035 的扫描根从 `scripts/` 扩到 `scripts/ + src/docgen/models/agents/` |
| S-08 | P1 | SPEC:109（A2）、PRD:83、PRD:226 | A2 把 S4 的 `accepts` 收窄到「只对 `kind==='judge'` 强制」，而 PRD:83 原文 `新算子声明 accepts；不得出现 any / as unknown as`、PRD:226 原文 `新增算子一律遵守 P5：声明 accepts、零 any、禁止 args.text` 都是「一律」。A2 另称 text 算子改由「`args` 每个键必须有 `type`」+「禁 `args.text`」两条管，但后者对 text 算子**没有静态门** | ①裁决未定即结论不定：A2 未采纳时，TC-020 的 text 形态是「缺陷」；A2 被采纳时，同一形态变成「按设计不适用（na）」。两条互斥结论挂在同一条用例上 → TC-020/021 不能作验收依据；②A2 的「由两条管」缺执行体：`check-statement.mjs:83` 的分母是 judge（`:73` 原文 `entries.filter(([, o]) => o?.kind === 'judge')`），`ops-freeze.mjs:21` 原文 `if (spec.kind !== 'judge') continue` — 对 text 算子两条都不生效；③R4 覆盖账虚高：§3.2 记的是「缺 `accepts` 报红、`args.text` 禁用」，实际对 text 类只有「不可执行」 | SPEC §9 给 A2 标「阻断 R4 验收」并写裁决入口；同时补两条**不依赖 A2 结论**的落地判据：①「新算子（含 text 类）`args` 每键有 `type`」写明由哪个门执行（`check-doc-nodes` 的文件:行）；②「`OPERATORS` 中 `kind==='text'` 且 `args` 含 `text` 的集合 = 冻结 id 清单（逐 id 列出，其中 `logic-carrier` 8 个）」写成冻结判据，与 TC-021 的 §7 P-8 对齐。否则「禁 `args.text`」在 SPEC 里仍是一句没有执行体的要求 |
| S-09 | P1 | SPEC:150-152、SPEC:211、SPEC:224 | 码数是 **7** 不是 6：`ProseCode` 联合类型列了 7 个码（`POLICY_PROSE` / `TEXT_PASSTHROUGH` / `NO_CARRIER` / `DERIVABLE_FIELD` / `SECTION_PROSE` / `LEGACY_SECTION` / `DEAD_SECTION_TREE`），`counts: Record<ProseCode, number>` 因此也是 7 键；但 SPEC:211 写「计数行（六码各一）」、SPEC:224 写「六码各有正例、负例、边界」 | ①按「六码」实现计数行必然漏 1 码，且漏哪一码不可知，ok 行键数无法与 `Record<ProseCode, number>` 对齐；②SPEC:224 的「各有正例、负例、边界」与实际 TC 映射不符：`LEGACY_SECTION` 只有 TC-028（负例）、`DEAD_SECTION_TREE` 只有 TC-032（边界），两条码**没有正例**，§12 属虚高承诺 | SPEC 统一为「7 码」，并按码列一张「正例 / 负例 / 边界」三列对照 TC 编号；缺的补齐：`LEGACY_SECTION` 补正例（五段树齐后 legacy=0）与边界（default 席 `ban` 格 `rendered=false` 不入分母）；`DEAD_SECTION_TREE` 补正例（9 棵死树被识别为 warn 且不阻断）与负例（树存在且 `rendered=true` 不报）。SPEC:211 的「六码」同步改 7 |
| S-10 | P1 | SPEC:77、PRD:138 | SPEC:77 把 `DEAD_SECTION_TREE` 的基线→目标写成「9 → 9（warning，不阻断）」，即**恒等目标**；PRD:138 却给「删非 policy 席的 9 棵 `sections.escalation` 死树」**或**「门里以 `DEAD_SECTION_TREE` 告警」二选一 | ①选「删树」→ 该数变 0，按 SPEC:77 的「目标 9」反成偏离目标；②选「告警」→ 该数恒 9，判据对任何输入都给同一结论，没有判别力；③SPEC §5 失败面表与 §6 表都没写「本批目标值」，warning 不阻断等于永不收口（TC-032 已指出此点） | 改成「只降不升，0 为合法终点」，并写明两种**都合法**的终态（删树→0；保留→9 且 warn 不入阻断）；ok 行打 `DEAD_SECTION_TREE=<n>` 与本批目标值，使「有意保留」与「漏做」可区分 |
| S-11 | P1 | SPEC:173 | 同一句里同时写了「`--report`（恒 0 退出，仅打印计数）」与「扫描 0 个产物 → 退出 1 并在 stderr 打 `PROSE_SCAN_EMPTY`」，两句对「`--report` 下 0 产物」的退出码给出相反答案 | TC-040 的判据是「退出码非 0」，它只在「0 产物 → 退出 1」这一读法下通过；若实现按「`--report` 恒 0」，同一用例判红而实现自认合规。这正是门恒绿的另一种生成方式：把失能当报告打印出去 | 写成显式退出码表：`--report` 下「有产物但 0 句 / 0 字段」= 1；「0 产物」= 1；只有「扫到对象且无 red finding」才 0；`--check` 同表但加「有 red → 1」；用法错误 = 2。并把 `PROSE_SCAN_EMPTY` 的 stderr 原文整句写进 SPEC，使 TC-040 的判据可从「含『判据失能』或『扫描 0』」收紧到精确串 |
| S-12 | P1 | SPEC:173、`check-expressiveness.mjs:129-130` | 失能守卫只覆盖「扫描 0 个产物」，没覆盖「渲染侧 0 句」（归属表缺失、陈旧或全空）。而同仓已有先例：`check-expressiveness.mjs:129-130` 原文 `if (l3.total === 0 && !l3.findings.some((f) => f.startsWith('ATTRIBUTION_MISSING'))) { throw new Error('expressiveness: 扫描 0 句（判据失能，归属表没有可核对对象）') }` | 迁移期会重建归属表（TC-008 步骤 2）。若重建失败或产出 0 行，`TEXT_PASSTHROUGH` 渲染侧与 `NO_CARRIER` 两码同时自动 0，而产物仍在 → 「0 个产物」守卫不触发 → 两个红码恒绿。TC-040 只造了空 root（无产物、无归属表），覆盖不到「产物在、归属表空」这一形态 | SPEC:173 的失能清单补成三条并各给独立 stderr 码：0 产物（`PROSE_SCAN_EMPTY`）/ 0 句（`PROSE_SCAN_NO_SENTENCE`）/ 0 字段（`PROSE_SCAN_NO_FACT`）；并写明 `--facts` 注入空对象时按失能处理（抛错），不得报 0 |
| S-13 | P2 | SPEC:142、SPEC:196、`checks.ts:513` | `writes` 在 `checks.ts` 里不只产布尔，还参与 `WRITE_TIER_MISMATCH` 的 footprint 拼装（`checks.ts:513` 原文 `footprint=${[seatArts.length ? \`art=${seatArts.length}\` : '', writeAllow.length ? \`write=${writeAllow.length}\` : '', exp.defaultLanding ? 'landing' : '', exp.duty?.action?.landingMode === 'file' ? 'file' : ''].filter(Boolean).join('+')}`）。SPEC 只要求 `writesOf(model)` 导出，未要求保留四路来源明细 | 单源化后若 `writesOf` 只返回 `boolean`，`WRITE_TIER_MISMATCH` 的消息会退化成「tier 与写落点不符」而说不出是哪一条条件触发 → 排障信息丢失，且现有告警文案会变（属未声明的输出变更，无法用产物哈希比对发现） | `writesOf` 返回 `{ policy: boolean; footprint: string }`（或另导出 `writesFootprint(model)`），SPEC 写明「`WRITE_TIER_MISMATCH` 的 footprint 文案零变更」；`DERIVABLE_FIELD` 只取 `policy` 字段 |
| S-14 | P2 | SPEC:190、SPEC:211、SPEC:71-77 | §6 表给的是「基线 → 目标（终态 0）」，SPEC:190 又允许按批下降，SPEC:211 只要求「每批把计数写入 gate-record」（人抄）。SPEC 没有定义「本批目标计数」，也没有把上一批计数存成机器可读文件 | 分批收口时每批的验收判据退化为「比上次小一点」，而「上次」是 gate-record 里的手抄数字，抄错 / 漏抄即无从判定（TC-008 因此只能写「严格小于」，写不出具体数）；SPEC:220 又要求 `npm run check` 增量 ≤ 10%，但计数比对本就没有落点 | 定义 `_prose-baseline.json`（7 码计数 + 四计数 + `TEXT_OPS` 冻结清单哈希），`--report` 读它、`--check` 比对；每批由脚本写回，不由人抄。SPEC:211 相应改为「计数写入 `_prose-baseline.json`，gate-record 只引用不转录」 |

| S-15 | P0（第 2 轮：S-01 未闭合） | SPEC:197、SPEC:75、SPEC:187、SPEC:117 | 「段函数体」边界已定义，但「结构字面量是否算红」仍未写；且「迁移前 warn」在代码里没有对应物 | 判红条件仍是 SPEC:197 原文「以 `sections` 对象内 2 空格缩进的方法为「段函数体」，区间内 CJK 字符串字面量（含模板串）出现 ≥1 处」——无豁免清单，`h2('职责')`、`join('、')`、`'与 '` 一律算红；同时 SPEC:75 原文「现状 > 0（迁移前 warn）→ 0」与 SPEC:187 原文「**不改变 finding 自身的 level**，`DEAD_SECTION_TREE` 恒为 `warn`」并存 → SECTION_PROSE 的 finding 默认 red，`--check` 在迁移前即阻断（未迁移即红、目标 0 不可达） | 二选一写死：①判据改「命中集合 − 豁免清单（段标题 / 分隔符 / 单位词 / 句前缀逐字列全）= 空」，各给 1 正例（`'职责'` 不红）与 1 反例（`修正：对…` 红）；②明写「结构字面量也算红，随段体一并算子化」，并把 SECTION_PROSE 的 finding level 写成 `warn`，使 SPEC:75 的「迁移前 warn」有唯一落点。另 SPEC:75 的「现状 > 0」需给具体数与复跑命令 |
| S-16 | —（第 2 轮复核闭合，原 P0 为 S-02） | SPEC:187 | **S-02 闭合**：JSON 形状、整份替换、必须落 `--root` 内三点齐写 | SPEC:187 原文「JSON 形状与 `POLICY_FACTS` 同形（`{ writeScopes, seats, boundaryRules, commands, paths, artifacts }`），**整份替换、不做深合并**；文件与 `--attribution` 一样必须落在 `--root` 内（夹具放 `tmp/` 并把 `--root` 指向含 `tmp/` 的目录）」——6 条夹具用例（TC-002/003/004/005/006/007）可按「完整 6 键对象 + 放 `tmp/` + `--root` 指向含 `tmp/` 的目录」构造，不必再挂「入口未定义」 | 余项降 P1：缺键 / 空值未定义，见 S-19 |
| S-17 | P1（第 2 轮：S-03 降级后的余项） | SPEC:194、SPEC:227、SPEC:115 | **S-03 部分闭合**：空集失能、只降不升的判据落点都已写；缺「冻结 id 清单 + drift 门」 | 空集面已堵：SPEC:194 原文「运行时派生，但**空集即判据失能**，见 A8」+ SPEC:115 原文「**判据失能一律退出 1**（0 产物 / 0 句 / 0 树对象 / `TEXT_OPS` 为空），`--report` 也不例外」。只降不升已有落点：SPEC:227 原文「把「本批目标计数 / 上批实际」两列写入 `docs/devworkflows/<任务>/gate-record.md`，用于判「只降不升」」。但 `TEXT_OPS` 只剩「当前 8 个」这一句括注，无逐 id 清单、无 `TEXT_OPS_DRIFT`：集合 8→7 静默收缩时 findings 下降，恰好落在「只降不升」的合法方向 → 判据把「集合缩水」读成「迁移进展」 | SPEC §11.2 补冻结清单（8 个 id 逐字列出）+ 「运行时派生集合 ≠ 冻结清单即退出 1 报 `TEXT_OPS_DRIFT`」；否则「只降不升」不能区分「真迁移」与「集合缩水」 |
| S-18 | —（第 2 轮复核闭合，原 P0 为 S-04） | SPEC:193 | **S-04 闭合**：豁免已收窄到 `commands.verbs` | SPEC:193 原文「**仅** `commands` 下的 `verbs` 数组元素跳过（`forbiddenVerbs` 等不豁免）」——与 TC-004「`forbiddenVerbs` 必须报红」一致，门与用例不再互斥 | 无。TC-004 的「反向处置则降级」假设作废，见 §11.4 第 2 轮撤销行 |
| S-19 | P1（新） | SPEC:187、SPEC:115 | `--facts` 整份替换后，「夹具缺键 / 子树为空」如何处理未定义 | 整替不深合并 ⇒ 夹具须给全 6 键；少给一键时该子树大概率静默不扫 → `POLICY_PROSE=0`，而失能清单（SPEC:115）只列「0 产物 / 0 句 / 0 树对象 / `TEXT_OPS` 为空」，**不含**「事实对象缺键」→ 夹具自报假绿，TC-002/003/005/006 的计数期望（1 / 3 / 2 / 2）会被测成 0 | SPEC 补一句：读入 `--facts` 后校验 6 个顶层键齐备且非空，缺一即按判据失能退出 1（stderr 用 `PROSE_SCAN_NO_FACT` 或与 A8 同码）；ok 行回显 `facts 键数 = 6` |
| S-20 | —（第 3 轮复评：**通过**，限本轮三项） | SPEC:199、SPEC:75、SPEC:117（A10）、SPEC:118（A11）、SPEC:119（A12）、`sections.ts:499`、`_shared.json:299-305` | 第 3 轮只核第 2 轮三条：①**S-01 闭合**——只扫五段（SPEC:199 原文「只扫五段方法（duty/must/conflict/permissions/ban）」；SPEC:117 原文「只取五段」）+ 迁移前 warn（SPEC:199 原文「迁移完成前 level='warn'，S5 切 red」；SPEC:75 原文「迁移前为 warn」），与 SPEC:189「`level` 不改变 finding 自身 level」不冲突；结构字面量算红的后果**可控**：段标题有数据出口（`layouts.ts:34` 原文 `ctx.vocab('sectionTitles', String(p.title))`），连接词有数据出口（`sections.ts:124` 原文 `landingJoiner?: string`）。②**S-03 余项闭合**——冻结清单 + 漂移门已写（SPEC:118 原文「TEXT_OPS 冻结 8 个 id」+「运行时派生集合 ≠ 冻结清单 → 记为一条 TEXT_PASSTHROUGH（detail: TEXT_OPS_DRIFT）」）。③**S-19 闭合**——缺键与空子树都已定义（SPEC:119 原文 `缺任一顶层键 → 非法（退出 2）；空子树合法（= 0 条）`），与 SPEC:187 用法错误 = 2 一致 | 余项（P1/P2，不阻断，未构成 P0）：①`sectionTitles` 词表只有 5 键（`_shared.json:299-305`：本席清单/禁止/产出/输出格式/越界处置），五段的 `职责`/`一定会`/`冲突裁决`/`权限`/`禁止事项` 需补键，否则「标题改由数据给」缺一半出口；②`must` 段句面字面量有 4 处（`sections.ts:499` 原文 `` `时机：${h.timingText}。` ``、`:508` 与 `:509` 的 `判定…写盘。`、`:516` 的 `${n}｜…`），承接者是 `mustTiming` / `landingNote`（`noun-only`，不在 SPEC:206 的「8 个 `TEXT_OPS` 按批改造」清单内），SPEC 未列承接算子 → S5 切红后这 4 处无点名去向；③SPEC:118 只给判定式 `statementText*` 中声明 `args.text` 者，未逐字列 8 个 id（TC-014 已列，可整段抄入）；④A12「空子树合法」使「facts 全空」不触发 A8 失能清单（SPEC:115 只列 0 产物 / 0 句 / 0 树对象 / `TEXT_OPS` 为空）→ 全空 facts 仍报 `POLICY_PROSE=0`，S-12 余项保留 P1 | ①把 8 个 id 从 TC-014 逐字抄进 SPEC §11.2；②`_shared.json` 的 `sectionTitles` 补齐五段标题键（含 `冲突裁决`/`权限`/`禁止事项`），并把补键写进零 diff 批的前置；③五段迁移清单逐段列「本段剩余的句面字面量 → 承接算子」，先补 `mustTiming` / `landingNote` 的改造归属，再谈 S5 切红；④A8 失能清单补「`POLICY_FACTS` 有效字段数 = 0」，并与 A12「空子树（夹具）合法」措辞区分。**新 P0：无。结论：通过（限本轮三项；S-05～S-14 等 P1/P2 未在本轮复核范围内）** |
| S-21 | —（通过，限本轮两问） | SPEC:71、SPEC:120、SPEC:209 | 本轮用户裁决：`POLICY_PROSE` 基线由写死 51/56 改为「首次 `--report` 实测」——SPEC:71 原文「**基线 = 首次 `--report` 实测**（记入 T0 与 `gate-record`）→ 0；不写死推导值（原 51/56 是两套分母的粗扫读数，作废）」；A13 见 SPEC:120；§11.3 的 `renderBoundary` 两句见 SPEC:209（验收式 `rg -c "本席未授任何命令\|兜底：凡" … = 0`，不含任何基线数）。只核两问：①TC-001「P5 后归零」判据是否仍成立、是否需把「首次实测」写进 TC-001 前置；②TC-002～007 夹具是否受影响 | ①**仍成立**：TC-001 判据 ① 是终态绝对值 `POLICY_PROSE=0`，与起点基线取值无关；R1 承接的是「零散文」终态（§3.2 R1 行），基线只作「只降不升」的比对起点，不改 R1 承接。且分母二义已被本轮裁掉：SPEC:71 原文「分母 = `policy/definitions/*.ts` 8 文件（不含 `renderBoundary.ts`/`boundaryInterpreter.ts`）」= TC-001 口径 A 的 8 个文件（Glob `src/docgen/builders/agents/policy/definitions/*.ts` 返回 8 条：`commands`/`artifacts`/`tiers`/`paths`/`boundaryRules`/`seats`/`writeScopes`/`capabilities`）。余项：TC-001 现无「T0 实测基线」前置，本用例自身不需要它，但 SPEC:120 原文「之后每批记「本批目标 / 上批实际」」需有一个可核的首个数。②**不受影响**：TC-002/003/004/005/006/007 的期望全是夹具内绝对条数（1、0 与 >0、1、3、2、0→1），取数面是 `--facts` 注入的 6 键对象（SPEC:187），不读仓库基线；故基线口径改动不触及任一条 | ①**结论：通过**（不阻断）。建议一行：TC-001「前置」栏补「T0 已跑 `node scripts/common/checks/prose-scan.mjs --report` 并记入 `gate-record`：`POLICY_PROSE=<实测>`」，使 P5 的「归零」相对起点可核；同时把判据 ② 的「二选一」按 SPEC:71 收敛为口径 A = 8。②**结论：通过**（不需改夹具）；仅提醒夹具仍须按 SPEC:187 给全 6 键，否则撞 S-19/S-20 的缺键失能。**已落实（2026-12-04）**：TC-001「前置」已补 T0 首次 `--report` 实测读数记入 gate-record；TC-001「判据」②已按 SPEC:71 收敛为口径 A = `policy/definitions/*.ts` 共 8 个文件，口径 B（10 文件）已删 |

**第 2 轮复评结论：打回。** 理由：S-01 残余仍为 P0（SECTION_PROSE 无豁免清单 + 「迁移前 warn」无代码落点 → `--check` 恒红风险未消除）。下一轮只复核 S-15、S-17、S-19 三条；S-16、S-18 已闭合，不再议。

### 11.3 汇总

> 第 2 轮复评后的现状（按编号统计，S-01～S-19）。

| 项 | 条数 | 编号 |
|---|---|---|
| P0 未闭合 | 2 | S-01、S-15（同一问题：S-01 残余） |
| P1 未闭合 | 10 | S-05、S-06、S-07、S-08、S-09、S-10、S-11、S-12、S-17、S-19 |
| P2 | 2 | S-13、S-14 |
| 第 2 轮复核闭合（原 P0 关闭） | 2 | S-16（对 S-02）、S-18（对 S-04） |
| 编号合计 | 19 | S-01～S-19；其中 S-02、S-04 关闭，S-03 降级并入 S-17 |

### 11.4 对已写用例的影响（哪些 TC 的判据要跟着动）

| TC | 受影响原因 | 处置（本席不改判据，仅登记） |
|---|---|---|
| TC-024 / TC-025 / TC-026 | S-01 的「段函数体」边界与豁免清单未定；S-05 的扫描文件范围未定 | 维持「不可执行」标注；SPEC 定完三张清单后才能把 `rg` 判据换成门判据 |
| TC-002 / TC-003 / TC-004 / TC-005 / TC-006 / TC-007 | **第 2 轮已部分解除**：S-02 的 `--facts` 形状已写清（SPEC:187）、S-04 的 `verbs` 豁免已收窄（SPEC:193）；未解除的是 S-19（缺键未校验） | 6 条可解除「入口未定义」标注，恢复可执行；但夹具须按 SPEC:187 给全 6 键，S-19 未闭合前每条须另跑一次「故意少给一键」的对照，若仍报 0 判红 |
| TC-008 / TC-014 / TC-029 | S-03 的 `TEXT_OPS` 冻结清单缺失 → 计数可比性不成立；S-14 的本批目标计数缺失 | TC-008 的「严格小于」暂作唯一可用判据；集合类断言（8 / 10 / 差集）需等冻结清单写进 SPEC 后才可复算 |
| TC-016 / TC-017 / TC-018 / TC-019 / TC-035 | S-07 的 `src` 内两份副本无判据；S-13 的 footprint 明细 | TC-035 的扫描根需扩到 `src/docgen/models/agents/`，否则「单源」不可验 |
| TC-020 / TC-021 | S-08 的 A2 未裁决 | text 形态维持「不可执行」，并在判据栏注明「预期随 A2 裁决翻转，裁决前不得作为验收依据」 |
| TC-027 | S-06 的 `unconsumed=0` 无对应码 | 该条判据标为「非门判据（矩阵列）」，等 SPEC 决定是否新增第 8 码 |
| TC-032 | S-10 的「9 → 9」恒等目标 | 判据维持「= 9（迁移前）/ 0（删树后）」，并在判据栏注明「0 与 9 均为合法终态，取决于是否删树」 |
| TC-040 | S-11 的 `--report` 退出码二义；S-12 的「0 句」形态未覆盖 | 判据保留「退出码非 0」，但需在 SPEC 定表后收紧到精确 stderr 串；另需补一条「产物在、归属表空」的边界用例（待 SPEC 定义 `PROSE_SCAN_NO_SENTENCE` 后新增）。注：退出码表已见 SPEC:180-185（`--report` 判据失能 = 1），S-11 的「`--report` 恒 0」二义已消失，只剩「四种失能共用 `PROSE_SCAN_EMPTY` 一码」这半个余项 |
| TC-004（第 2 轮撤销） | S-04 已闭合（SPEC:193 原文「**仅** `commands` 下的 `verbs` 数组元素跳过（`forbiddenVerbs` 等不豁免）」） | 上表第 2 行「若 SPEC 采用反向处置…本用例改记已知缺陷」一句**作废**；TC-004 判红口径维持原样，不降级 |

### 11.5 本节问题项声明

本节问题项**非空**（S-01～S-21 共 21 条：P0 未闭合 2 条、P1 未闭合 10 条、P2 2 条、复核闭合 2 条、复核记录 2 条（S-20、S-21）；S-02/S-04 关闭、S-03 并入 S-17、S-21 结论通过），故**不写**「全过、无问题」。本节不改 SPEC、不改 PRD；所有条目只记录与本席建议，采纳与否由 SPEC 作者与用户裁决（冲突裁决优先级：用户 > 规则 > 本席）。
