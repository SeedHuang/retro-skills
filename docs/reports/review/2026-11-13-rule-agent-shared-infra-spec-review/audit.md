# spec + testcase 过程与证据审计 · reviewer-audit

- 对象：PRD `docs/prd/20261113195604-rule-agent-shared-infra.md` v0.4；spec `docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design.md` v0.1；testcase `docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design-testcase.md`
- 角色：reviewer-audit（过程与证据审计；只读，不裁决他人分歧）
- 结论：**需先修，不可进 plan**（本席 P0 3 / P1 11；同轮 `sdet.md` 的 6 条 P0 本席复核成立，未重复计数）
- 适用范围：② 段 spec + testcase 的过程要件、PRD A1–A10 对齐、§11 差异合法性、§12/TD 裁决一致性、数字与锚点可核性、负例冷仓与可判性
- 回答目标：回答「spec 是否仍满足 PRD 判据、差异是否只需实现深化、testcase 是否独立且可机判、数字是否有可复算出处」
- 取数命令：本报告所有计数均随行给命令或 `path:line`；未给命令的数字不进入结论
- 查无记录：无（A1–A10、TD1–TD12、73 条 TC 均查到对应锚；未查到 = 无）
- 环境事实（来源：**主 agent 实跑**，本席只读未复跑）：`npm run check` 退出 0；④ markdown 检查通过（581 个文件 / 2490 张表）；`check 全部通过`
- gate-record：当前 ② 无本任务 `gate-record.md`（见 P1-11）；上一任务记录在 `docs/devworkflows/20261113161413-rule-agent-render-alignment/gate-record.md:14`
- 检测限度：本席未运行任何命令；所有运行态数字以原文件读取 + 复算命令给出；`npm run check` 仅作主 agent 来源的环境事实引用

## 0 数字复算（先立账）

| 项 | 值 | 复算锚 |
|---|---|---|
| agent 卡 | 18 | `agents/*.md` Glob 命中 18；命令 `(Get-ChildItem agents -Filter *.md).Count` |
| agent 基线 | 18 | `tools/docgen/models/agents/jsons/*/_baseline.json` Glob 命中 18；命令 `(Get-ChildItem tools/docgen/models/agents/jsons -Directory).Count` |
| A1 冻结文件 | 36 | 18 + 18；`spec:438-440` |
| rule 模型 / testcase | 5 / 5 | `tools/docgen/models/rules/*.json` 去掉 `rules.json` 与 `*.testcase.json` 为 5；testcase 文件 5 |
| A2 义务 | 13 = 5/4/1/2/1 | `evidence-before-conclusion.json:8-30`（5）、`import-guard.json:8-13`（4）、`no-git-write.json:8-19`（1）、`no-unverified-number.json:8-11`（2）、`observable-criteria.json:8-17`（1）；命令见 `spec:441` |
| A4 样例 | 34 = 13/7/7/4/3 | 5 个 `*.testcase.json` 的 `"expect"` 计数分别为 13/7/7/4/3；命令见 `spec:442` |
| A5 分数 | 13 / 23，0.5652173913043478，不及格 | `tools/eval-repro/rule-four-dim/data/2026-11-13-rule-baseline-after/baseline.json:4-19` |
| A5 红点 | 10 | 同上 `:8-19` |
| gate `baseline 19/19` | 19 = 1 + 18 | `tools/docgen/models/rules/rules.json:2`（1 条 registered）+ 18 张 agent 卡；现实现 `tools/docgen/builders/agents/cli.mjs:143` 按两清单派生 |
| A9 阈值 | 100 / 500 / 9 / 26513 | `D:\Seed\skill-common-script\src\commands\check-criteria-engine.ts:41` |
| testcase 条数 | 73（正 34 / 负 29 / 边界 4 / 观测 6） | `(Select-String -Path docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design-testcase.md -Pattern '^\| TC-').Count` = 146（矩阵 73 + 明细 73） |
| `source.mjs` 外部代码引用 | 10 | `rg -l -e "models/agents/source\.mjs" -e "\.\./source\.mjs" tools scripts skills -g "*.mjs" -g "!**/test/**"`：review-ledger 4 + builders/agents 5 + scripts 1；`skills/**` 文档引用不计；`spec:256` |

> 上述数字与 `spec:438-445`、`tc:21-30` 一致；`A5` 文件、`rules.json`、`vocab/observable-terms.json`、`tools/quality/.inspector-annotations.json` 均在位。

## 1 PRD A1–A10 对齐

| # | 判据 | spec 落点 | 判定 | 说明 |
|---|---|---|---|---|
| A1 | 18 卡 + 18 基线逐字节不变 | `spec:451`、`spec:438-440` | hit | 数量 18/18/36 已复算；逐字节回归待实现后跑 |
| A2 | 义务不丢、13=5/4/1/2/1 | `spec:452`、`spec:441` | hit | 5 份模型 `assert.length` 实测 5/4/1/2/1 |
| A3 | 触发/落点整行精确 | `spec:453` | hit | 5 份投影实测 `> 触发：` 与 `落点：` 行与冻结值一致（`rules/evidence-before-conclusion.md:3,13` 等） |
| A4 | 34 条 `{rule,index,expect,got}` 不变 | `spec:454`、`spec:349` | hit | 34=13/7/7/4/3 已复算；`gate --json` 结构有定义 |
| A5 | 分数 ≥、红点集合 ⊆ | `spec:455`、`spec:443-444` | hit | `baseline.json:4-19` 实测 13/23/10 红点 |
| A6 | infra 领域词 0、挂载后不改 infra | `spec:456`、`spec:114-119` | hit | I1–I4 可机判；当前 infra 尚未实现，属设计落点 |
| A7 | 双 kind + 退出码真值表 | `spec:457`、`spec:303-310` | **partial** | 双 kind 与 1+2→2 闭合；但 `scs 不可用 → 2` 行被替换，见 P1-4 |
| A8 | 空 skill 夹具五函数、不改 infra | `spec:458`、`spec:573-582` | hit | 夹具契约与 extension 测试定义完整 |
| A9 | 结构四件 + 100–500 + ≤9 + ≤26513 | `spec:459`、`spec:352-364` | **partial** | 阈值原文一致；来源（盘上 vs 渲染）与总量不可达未写死，见 P1-6/P1-7 |
| A10 | 承接面 `skills/**` + `tools/docgen/**` | `spec:460`、`spec:364` | **partial** | 当前承接面 0 命中；但排除两目录，见 P1-5 |

## 2 §11 差异合法性

| # | 差异 | 判定 | 依据 |
|---|---|---|---|
| 1 | 分支以 `feat/rule-agent-shared-infra` 为准 | 合法（笔误，无功能变化） | `spec:493`；PRD 头部 `:7` 写 `agent` |
| 2 | 不搬 `builders/agents/{policy,templates,components}` | 合法（PRD §4.3 允许 agent 独有只在一边） | `spec:494`、`spec:54`；PRD `:118`；但 spec §5.1 树写法自相矛盾，见 P1-9 |
| 3 | M1 不迁 rule 数据，nested 并入 M3 | 合法（阶段顺序） | `spec:495`、`spec:469-471`；但与 M1 flat 基线冲突，见 P0-1 |
| 4 | `gate` 不调用 scs；`scs 不可用 → 2` 改由 `npm run check` 承接 | **非纯实现深化**：改了 PRD §4.4 真值表一格 | `spec:496`、`spec:303-310`；PRD `:133`；见 P1-4 |
| 5 | 契约补 6 个可选字段 | 合法（不改五函数签名） | `spec:497`、`spec:42-43` |
| 6 | A10 排除 `bak_rule_workflow/**` 与 `builders/rules/**` | **非纯实现深化**：缩窄 PRD A10 承接面 | `spec:498`、`spec:364`；PRD `:169`；见 P1-5 |
| 7 | dormant 4 条无常驻投影漂移闸 | 合法（PRD A7 仅要求 registered） | `spec:499`；PRD `:166`；A2–A4 仍冻结 |

> 结论：7 条中 5 条属实现深化或口径澄清；#4、#6 改变了 PRD 明写的退出码/承接面，不能仅凭 spec 追认。按 PRD `:50`，需用户书面确认，否则退回 ① 由用户重签。

## 3 TD1–TD12 裁决与 testcase §3.1 对账

| TD | spec §12 | testcase §3.1 | 判定 |
|---|---|---|---|
| TD1 | `spec:507` | `tc:218` | 一致；但引入 P0-1，且 TC-12 未按阶段择路（P1-3） |
| TD2 | `spec:508` | `tc:219` | 一致为 10 个代码文件；`tc:198` 仍写「≥12」旧值（P1-10） |
| TD3 | `spec:509` | `tc:220` | 一致「不兜底」；但「18 席均唯一命中」不实（P0-2） |
| TD4 | `spec:510` | `tc:221` | 一致：全量 registered id、rule 为 5 |
| TD5 | `spec:511` | `tc:222` | 一致：`baseline 19/19` = 产物清单 |
| TD6 | `spec:512` | `tc:223` | 一致保留原值；但总量不可达使 A9 该项空转（P1-7） |
| TD7 | `spec:513` | `tc:224` | 一致排除两目录；但与 PRD A10 承接面冲突（P1-5） |
| TD8 | `spec:514` | `tc:225` | 一致：M1–M3 / M4+ 两段基准 |
| TD9 | `spec:515` | `tc:226` | 一致：A5 在已提交 HEAD / 冷仓副本跑 |
| TD10 | `spec:516` | `tc:227` | 一致：`ctx` 形状已补 |
| TD11 | `spec:517` | `tc:228` | 一致：M3 单提交原子迁移 |
| TD12 | `spec:518` | `tc:229` | 一致：M1 首建 flat 基线；但未排除 `listIds` 污染（P0-1） |

## 4 P0（阻断 plan）

| # | 问题 | 证据（path:line 或命令） | 建议判据 |
|---|---|---|---|
| P0-1 | **M1 flat `_baseline.json` 与 `listIds` 过滤不闭合**：flat `listIds` 只排除 `_` 前缀、`register.file`、`*.testcase.json`，未排除 TD12 在 M1 首建的 `<id>._baseline.json`；5 份基线会被当成 5 个模型，`rules 5/5` 必红。TC-43 自己的计数命令同样未排除基线，M1 期望 `flat 5 5 true` 实际会数成 `flat 10 5 true` | `spec:129`（flat 过滤）、`spec:184`（flat 基线路径）、`spec:263`（M1 首建）、`spec:381`（§7.1）；`tc:159`（TC-43 计数）、`tc:164`（TC-48） | M1 出口 A2–A5 不可判。修：`listIds` 增加排除 `*._baseline.json`；TC-43 同步排除；或 M1 不把基线放在 `dataDir` 根 |
| P0-2 | **TD3「18 席均唯一命中」不实，且显式 `modelType` 0 命中分支未定义**：`speaker` 的 `modelType` 为 `ReviewerModel`，但 outputs 只有 `artifact.progress`，不满足 `ReviewerModel.matches`（要求 `artifact.issueCard`），即 matches 命中 0；现渲染靠 `modelType` 显式取类型（`render/index.mjs:18`）。spec §4.2 却写「已注册且命中类型名 ≠ modelType → TYPE_CONFLICT」；0 命中时若按字面判为 conflict/null，`speaker` 渲染/校验会红，A1 直接回归 | `spec:144`、`spec:168`；`tools/docgen/models/agents/jsons/speaker/index.json:5,21,304`；`tools/docgen/models/agents/types/derived.mjs:8-10`；`tools/docgen/models/agents/render/index.mjs:18,32`；`tc:170`（TC-54 未覆盖显式 0 命中） | 明确「显式 `modelType` 已注册且 matches 0 时接受显式类型」，或给 speaker 补 matches 规则；把「18 席均唯一命中」改为可核事实；TC-54 补该分支 |
| P0-3 | **M1 出口依赖 M2 才交付的入口**：M1 出口写「A2–A5」，A4 却要 `node tools/docgen/builders/cli.mjs gate --kind rule --json`；统一入口、`--kind`、`--json` 在 M2 才建，现 `cmdGate()` 不接收参数，无法执行 A4 | `spec:469`（M1 出口）、`spec:470`（M2 才建入口）、`spec:454`（A4 命令）、`spec:332-350`（JSON 契约）；`tools/docgen/builders/agents/cli.mjs:222-226`（现 `cmdGate` 无参数） | M1 阶段末无法判 A4。修：A4 必绿时点后移 M2，或 M1 先提供最小 `gate --kind rule --json` 并写进 M1 交付物 |

## 5 P1（应修）

| # | 问题 | 证据（path:line 或命令） | 建议判据 |
|---|---|---|---|
| P1-1 | `check-frozen.mjs` 的 CLI 契约未定义：只有 `--freeze/--agents/--obligations/--lines/--cases/--scores` 旗标清单，没有每个旗标的退出码、stdout 首行、失败点名格式；A1–A5 的验收信号不唯一 | `spec:432`、`spec:451-455`、`spec:598-603` | 增补契约表：每旗标 0/1 条件、stdout 首行、失败点名格式；testcase 的期望值应有单一来源 |
| P1-2 | **testcase 追溯锚系统性漂移**：抽查 ≥8 处与现行 spec 行号不符，且同一段 §12 锚正确，说明 spec 改稿后未回扫 | `tc:135` 引 `spec:547-556`，实际附录 B 在 `spec:573-582`；`tc:148` 引 `spec:555`，实际 `spec:581`；`tc:160` 引 `spec:377-387`，实际 RuleModel 在 `spec:386-393`；`tc:181` 引 `spec:463`，实际 M2 在 `spec:470`；`tc:186` 引 `spec:489`，实际 §11-4 在 `spec:496-497`；`tc:189` 引 `spec:492`，实际 §11-7 在 `spec:499` | 全部 `spec:` 锚重新定位；锚点必须指向支撑该断言的原文行，不能只指向章节附近 |
| P1-3 | TD1 说 TC-12 按阶段择路，但 TC-12 命令写死 M1 flat 路径；M3 数据迁入 `jsons/` 后该用例必找不到文件 | `spec:507`（TD1 点名 TC-12）、`tc:128`（固定 `tools/docgen/models/rules/no-git-write.testcase.json`）、`spec:262`（M3 路径） | TC-12 改为与 TC-05/06 同构的阶段择路，或明确只在 M1 执行并标注 |
| P1-4 | **A7 退出码表与 PRD 不一致**：PRD §4.4 明写「scs 不可用 → 2」；spec §6.2 删除该行，改「词表缺失 → 2」，§11-4 明确 gate 不调 scs；testcase TC-28/TC-70 也按「gate 无 scs 依赖」断言 | PRD `:133`；`spec:303-310`、`spec:496`；`tc:144`（TC-28）、`tc:186`（TC-70） | 恢复「scs 不可用 → 2」预检，或由用户书面确认改表；不能以实现细化直接替换 A7 真值表 |
| P1-5 | **A10 承接面被缩窄**：PRD A10 承接面 = `skills/**` + `tools/docgen/**`；spec 额外排除 `tools/docgen/bak_rule_workflow/**` 与 M4 前 `tools/docgen/builders/rules/**`，形成两个扫描盲区 | PRD `:169`；`spec:364`、`spec:498`；`tc:155`（TC-39）、`tc:157`（TC-41）；当前短语仅命中 `tools/execution-matrix/shared-changes/changes.md:14,19` 与 `docs/**`，承接面当前 0 命中 | 要么保留全承接面并在归档件上逐条登记豁免，要么由用户确认缩窄；排除面与排除时点写入 A10 判据 |
| P1-6 | **A9 判据来源未写死**：`kindChecks.ctx` 提供 `renderText`，但 §6.5 又称「范围 = registered 投影」；TC-34/35/36 改盘上投影取红，若实现按 `renderText` 判，则只会得到 `Mismatch`，负例假红。另 §6.5 第三组只写 `例外/除非/只许/不再`，旧引擎 `:83` 还含 `不得` | `spec:90`（ctx `renderText`）、`spec:352-364`；`engine:78-86`、`engine:83`；`tc:150-153`（TC-34/35/36） | 明确 A9 输入 = 盘上 registered 投影（与旧引擎一致）或 `renderText` 二选一；四件正则直接照抄 `engine:81-84`（含 `不得`） |
| P1-7 | **A9 总量闸空转**：`maxCount=9`、`maxChars=500`，总量上限 4500 < `maxTotal=26513`，`RuleTotalOverBudget` 永远不可达；TD6 明确「保留实现但不可达」，TC-38 也「不作通过门槛」——PRD A9 的「总量不超预算」成为不可观测项 | `engine:41`；`spec:512`（TD6）、`spec:360-361`；`tc:154`（TC-38） | 在 PRD/spec 层明确该项是「保留为不可达观测」还是调整统计范围/阈值；若保留，A9 表应删去它作为必绿判据，避免空判据 |
| P1-8 | **D7 的「用户 2026-11-13 确认」无来源锚**：PRD §9.3 仍把「rule `_baseline.json` 冻结字段取几项」列为开放问题；handoff 也只写「推断：三项全取」，未见用户指令原文 | `spec:48`；PRD `:210`；`docs/handoffs/2026-11-13-rule-agent-shared-infra-spec.md:61` | 补用户指令锚（session 记录/原话）或把该决策改回开放问题；不能以自述「用户确认」替代来源 |
| P1-9 | **spec §5.1 目标树与 D13/TC-71 矛盾**：树把 `types/render/policy/templates/test/` 写在 `models/agents/` 下并注「原地保留（D13）」，但 D13 与 TC-71 均要求 policy/templates 留在 `builders/agents/`，`models/agents/policy` 不存在 | `spec:237`、`spec:54`；`tc:187`（TC-71）；实际 `tools/docgen/models/agents/` 无 policy/templates，`tools/docgen/builders/agents/` 有 | 修正树：policy/templates 只列在 `builders/agents/`；或明确「原地保留」指 `builders/agents/`，避免 plan 误搬 |
| P1-10 | **testcase §3 的 TD2 旧值未随裁决更新**：§3 仍写「实测非测试文件 ≥12 个（31 行命中）」，§3.1 与 spec 已改为 10 个代码文件；两处数字冲突 | `tc:198`（≥12）、`tc:219`（N=10）、`spec:256`；实测 `rg` 命令 10 个 `.mjs` | 统一为 10，并保留「≥12 曾把文档引用计入」的说明；数字必须可复算 |
| P1-11 | **过程要件缺口**：② 尚未落 `docs/devworkflows/<任务>/gate-record.md`，当前 `docs/devworkflows` 下无本任务记录；testcase 独立性只有自述 + handoff 旁证，两份产物无申报人/签字人字段 | PRD `:176`（② 申报/签字）；`tc:5`（独立性声明）；`docs/handoffs/2026-11-13-rule-agent-shared-infra-spec.md:42`（senior-sdet 起草）；现有 gate-record 仅为上一任务 `docs/devworkflows/20261113161413-rule-agent-render-alignment/gate-record.md:14` | ②→③ 计划门前补本任务 gate-record，写申报人（主 agent / senior-sdet）与签字人（reviewer-audit）；本报告只作 ② 签字结论，不代写他人签名 |

## 6 已闭合项（为何不阻断）

- **PRD 第 6 轮闭环未重开**：`docs/reports/review/2026-11-13-rule-agent-shared-infra-prd-review/audit.md:40-43` 与 `sdet.md:46-49` 的结论为「可」，本轮只审 spec/testcase，不重开 PRD。
- **A1/A2/A3/A4/A5 数字**：18 卡 + 18 基线 = 36；13=5/4/1/2/1；34=13/7/7/4/3；13/23/0.565217…/不及格/10 红点，均有文件或命令锚（见 §0）。这些是「判据落点正确」，不是「实现已回归」；A1 逐字节仍需实现后跑。
- **A5 复评前置**：`scripts/rule-baseline.mjs:56-60` 要求 tracked 树干净且 annotations 存在，`--check-only` 只写 `--out`；`tools/quality/.inspector-annotations.json` 在位，testcase TC-15 用冷仓副本规避工作区脏，成立。
- **A10 当前状态**：`sharedPhrases` 唯一源 `tools/docgen/models/rules/vocab/observable-terms.json:4`；当前 `skills/**` 与 `tools/docgen/**` 0 命中，短语只在 `tools/execution-matrix/shared-changes/changes.md:14,19` 与 `docs/**`（承接面外），TC-42 的边界假设成立。
- **A9 阈值**：100/500/9/26513 与 `engine:41` 原文一致；current registered 投影只有 1 份，结构四件当前均满足（`rules/evidence-before-conclusion.md:3,5,9` 含触发/义务/例外，`:6` 含 path:line）。
- **TD 其余 8 条**：TD2（10 个代码文件）、TD4（ids 全量）、TD5（baseline 分名）、TD7（排除面）、TD8（阶段基准）、TD9（已提交 HEAD）、TD10（ctx）、TD11（原子迁移）均有 spec+testcase 对应；不计为新问题。
- **testcase 独立性与可判性**：`tc:5` 置顶声明作者不是 spec 作者；`docs/handoffs/...:42` 旁证「由 senior-sdet 起草」；全文检索 `人工|主观|酌情|目测|合理判断` 0 命中；73 条均为码/行/字段/字节/哈希断言（观测类 6 条已显式标注）。这是「声明成立」，不是身份学证明。
- **负例冷仓**：破坏性负例一律 `git clone --no-hardlinks . tmp/cold-*`，判后 `restore`/删副本；`tmp/fixtures` 运行态生成；真实仓零改动的前置写明（`tc:20` 冷仓定义、`tc:112` 负例统一口径）。
- **同轮 sdet.md 的 6 条 P0**：`P0-1`/`P0-2` 与本报告 P0-1/P0-3 同源；`P0-3`（check-frozen 契约）、`P0-4`（baseline pass/fail 顺序）、`P0-5`（错误码表）、`P0-6`（A6 夹具时点）本席复核证据成立，未重复展开；结论同为需先修。

## 7 结论

- **需先修，不可进 plan**。阻断项：P0-1（M1 flat 基线/listIds/TC-43）、P0-2（speaker 显式 0 命中与「18 席唯一命中」不实）、P0-3（M1 A4 依赖 M2 入口）；同轮 `sdet.md` 另有 6 条 P0，合计阻断不因本报告去重而减少。
- **差异处置**：§11 的 #4（gate 不调 scs、删 `scs 不可用 → 2`）与 #6（A10 排除两目录）不是纯实现深化，需用户书面确认；否则按 PRD `:50` 退回 ① 重签。其余 5 条可作为实现深化保留。
- **打回清单**：① 先修 P0-1/P0-2/P0-3；② 同批修 P1-1（check-frozen 契约）、P1-6（A9 来源/正则）、P1-4/P1-5（A7/A10 差异确认）、P1-7（TD6 空判据处置）；③ 全量回扫 testcase `spec:` 锚（P1-2）、补 TC-12 阶段择路（P1-3）、统一 TD2 数字（P1-10）、修 §5.1 树（P1-9）、补 D7 来源（P1-8）；④ ②→③ 计划门前补 gate-record（P1-11）。
- **可进 plan 的最低条件**：P0 清零；A7/A10 差异有用户书面结论；A9 来源与总量判据二选一写死；testcase 锚点回扫通过。

## 第 2 轮复核

- 复核对象：HEAD `1e42ff7` 的 spec v2 与 testcase v3；只读复核，未运行命令，未改其他文件。
- 结论：**需先修**（P0 仍为 0；未闭合 P1 = 3；P1-11 不阻断 ②）。
- 闭合项一行汇总：P0-1（`listIds` flat 排除 `*._baseline.json`，nested 只认含 `index.json` 的目录；`spec:44,136`；TC-43 计数已改，`tc:159`）、P0-2（显式 `modelType` 注册且 0 命中接受；`spec:153,181`；TC-54 第五分支，`tc:170`）、P0-3（M1 交付 `gate --kind rule --json` 最小切片；`spec:528`）、P1-1（六旗标契约表；`spec:480-489`）、P1-3（TC-12 阶段择路；`tc:128`）、P1-4（`scs 不可用 → 2` 恢复且 §12.2 记录用户决策；`spec:333,599`）、P1-5（A10 无目录排除；`spec:397,506`；`tc:155,157`）、P1-6（A9 输入 `renderText`、正则含 `不得`；`spec:381,385`）、P1-8（D7 来源落 §12.2；`spec:598-600`）、P1-9（§5.1 树已把 policy/templates 留在 builders；`spec:263,274`）、P1-10（TD2 统一为 10；`tc:198,219`）。
- 仍未闭合：
  | # | 问题 | 证据（path:line） |
  |---|---|---|
  | P1-2 | **testcase 追溯锚仍有多处指向旧行号/错误章节**：P1-2 未闭合，不能以「已回扫」结案 | `tc:119` 指 `spec:605`（实为 §13 非目标；A1 应为 `spec:497`）、`tc:137` 指 `spec:115`（实为 §3.2 `publishedIds`；I3 应为 `spec:125`）、`tc:138` 指 `spec:116`（实为 `renderText`；I4/D5 应为 `spec:126,46`）、`tc:148` 指 `spec:555`（实为 §11 行；附录 B 应为 `spec:660-670`）、`tc:162` 指 `spec:159`（实为码值说明；尾换行应为 `spec:175,46`）、`tc:163` 指 `spec:156`（实为 detect 同名分支；InvalidArgs 应为 `spec:172`）；同类尚有 `tc:141`、`tc:145` |
  | P1-7 | **A9 条数口径仍二义**：spec 写「`registered` 的份数（`rules/*.md` 数）」，但 `kindChecks.ctx` 传的是 `publishedIds`；TC-37 直调只给 `publishedIds` 10，按 `rules/*.md` 读盘会得到 1/0，不是 10 | `spec:387`、`spec:92-93`；`tc:153`（TC-37 直调）；总量已按观测写死（`spec:388`），本条仅余「条数」 |
  | P1-R1 | **P0-1 残留（修复引入的新假红口）**：TC-43 以 `fs.existsSync(d+"/jsons")` 判 M1/M3，而 D3 的 nested 谓词是「目录含 `index.json`」；若 M1 先建空 `jsons/`，TC-43 会误判 nested 并得到 `nested 0 0 false`。另 `spec:474` 的 A2 取数命令仍用旧 flat 过滤，M1 复用会数到 `._baseline.json`（冻结时点 M0 尚可） | `spec:44,136`；`tc:159`；`spec:474` |
- 不阻断 ②：P1-11 gate-record 仍缺（`docs/devworkflows/` 下无本任务记录；现有仅上一任务 `docs/devworkflows/20261113161413-rule-agent-render-alignment/gate-record.md:14`）。判定：**不阻断 ② 签字**，属 ②→③ 计划门前置，进入 plan 前补申报人/签字人记录。
- 文字残留（不阻断）：`spec:181` 仍写 `senior-sdet` 为「1 特征命中」；实测其 outputs 只有 `modelType`、无 `issueCard`，特征命中为 0。显式 0 命中已被接受，不影响 A1；建议改为 `0`。

## 第 3 轮复核

- 对象：HEAD `20265d4` 的 spec v3 与 testcase v4；只读复核，未运行命令。
- 结论：**可进 plan；② 段审计结论：可签**。阻断项 0；P1-2 剩余锚点与新增覆盖建议均为非阻断。
- 已闭合（逐条）：
  - **P1-7**：`spec:388` 已改为「`publishedIds(kind).length`；以 ctx 的 `publishedIds` 为准，不读盘」，与 `tc:153`（TC-37 直调 `publishedIds`）一致；总量仍按 `spec:389` 观测项。
  - **P1-R1**：`tc:159`（TC-43）与 `tc:164`（TC-48）均已用 `jsons/evidence-before-conclusion/index.json` 判阶段；`spec:475` 的 A2 取数命令已排除 `*._baseline.json`。
  - **P1-2 点名锚**：`tc:119→spec:497`、`tc:137→spec:125`、`tc:138→spec:126,46`、`tc:141→spec:235`、`tc:145→spec:236`、`tc:148→spec:661`、`tc:162→spec:46,175`、`tc:163→spec:172`，逐条核过，指向内容均能支撑断言。
- P1-2 同类仍错（**非阻断建议**；命令自足，不削弱判据、不影响阶段出口）：`tc:152`（TC-36）指 `spec:386`，单条字数在 `spec:387`；`tc:153`（TC-37）指 `spec:387`，条数在 `spec:388`；`tc:155`（TC-39）指 `spec:506`（A9），A10 在 `spec:507`；`tc:157`（TC-41）指 `spec:572`（TD6），A10 在 `spec:507`；`tc:167`（TC-51）指 `spec:527`（M0），§7.5 在 `spec:462`。
- 新增检查：
  - `ids = listIds(kind)`（`spec:375`）与 TD4（`spec:570`）、TC-50（`tc:166`，rule 5 个 id）一致；`ids` 含 dormant、`cases` 34 条，二者不冲突。
  - `verifyModel` 在 `type===null` 时短路（`spec:191`）与 `renderModel` 的 `type===null` 抛码（`spec:168`）一致；未引入与 A1 的冲突。
  - `--json` 预检失败输出 `{"kinds":{},"exit":2}`（`spec:337`）与 §6.2/§6.4 一致；未引入判据冲突。
- 非阻断建议（3 类）：① P1-2 上述 5 处锚点回扫；② 补 TC-55 的 `type===null` 短路用例；③ 补 `--json` 预检失败的 JSON 输出用例（TC-28 现为非 `--json`）。
- P1-11 gate-record：本任务 `docs/devworkflows/` 下仍无记录；判定 **不阻断 ②**，属 ②→③ 计划门前置，进 plan 前补申报人/签字人记录。
- 收敛判定：未发现「判据被削弱 / 阶段出口不可判 / 与 PRD A1–A10 冲突」；结论维持 **可进 plan，② 段审计结论：可签**。
