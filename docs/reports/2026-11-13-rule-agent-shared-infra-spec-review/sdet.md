# spec 可测性评审 · senior-sdet

- 对象：`docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design.md`（v0.1，全文；重点 §3–§9、§12）
- 对照：PRD v0.4 `docs/prd/20261113195604-rule-agent-shared-infra.md`（§5 A1–A10、§7）；testcase `docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design-testcase.md`（只核「spec 断言是否有对应用例」，不评 testcase 优劣）
- 角色：senior-sdet（只审 spec 可测性；不签字给 testcase；不改任何其他文件）
- 结论：**需先修**（P0 = 6 / P1 = 14）→ 不可进 plan
- 适用范围：`tools/docgen/infra/**`、`tools/docgen/models/{agents,rules}/**`、`tools/docgen/builders/{cli.mjs,rules/**,agents/**}`、`scripts/{check-all,rule-baseline}.mjs`、`package.json`、`rules/*.md`、`agents/*.md`；不含代码实现与 testcase 质量
- 回答目标：判定 spec 的每条行为是否给了**可机判的输入 / 输出 / 错误码**，并找出阶段出口（M0–M4）与 A1–A10 命令中不可判定或实现私定的位置
- 计数与取数命令：P0/P1 条数由本文件行首计数——`(Select-String -Path docs/reports/2026-11-13-rule-agent-shared-infra-spec-review/sdet.md -Pattern '^\| P0-').Count`（P0）与 `-Pattern '^\| P1-'`（P1）；其余数字均随行给命令或文件锚
- 查无记录：无（每条结论均查到 spec 原文并尽量配代码锚；未查项 = 无）
- 术语（中文解释，全部非空）：
  - **实现私定**：spec 未规定、由实现者自由选择，从而同一 spec 可长出两种互不兼容行为的点。
  - **可机判**：判据只依赖退出码、文本行、JSON 字段、字节或 sha256，不依赖评审人主观判断。
  - **阶段出口**：M0–M4 每个里程碑结束时必须能以一条命令判 0/1/2 的验收点。
  - **P0**：阻断 plan（spec 自相矛盾或阶段出口不可判）；**P1**：应修（会引出实现私定或判别力不足）。

**锚点缩写**（下表 `缩写:行号` 均指下列文件）：
`spec` = `docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design.md`；
`tc` = `docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design-testcase.md`；
`exitCodes` = `tools/docgen/builders/agents/components/exitCodes.mjs`；
`source` = `tools/docgen/models/agents/source.mjs`；
`render` = `tools/docgen/models/agents/render/index.mjs`；
`schema` = `tools/docgen/builders/rules/schema.mjs`；
`engine` = `D:\Seed\skill-common-script\src\commands\check-criteria-engine.ts`；
`rb` = `scripts/rule-baseline.mjs`；
`pkg` = `package.json`；
`terms` = `tools/docgen/models/rules/vocab/observable-terms.json`；
`rulesJson` = `tools/docgen/models/rules/rules.json`；
`score` = `docs/reports/2026-11-13-rule-baseline-after/baseline.json`；
`cli` = `tools/docgen/builders/agents/cli.mjs`。

## P0（阻断 plan）

| # | 问题 | 依据锚 | 影响 / 最小修法 |
|---|---|---|---|
| P0-1 | **M1 的 `dataDir='.'` 与 `listIds` 过滤不闭合**：flat 模式只排除 `_` 前缀、`register.file`、`*.testcase.json`，未排除 M1 新建的 `<id>._baseline.json`，5 份基线会被当成 5 个模型 → `ids` 变 10、`rules 5/5` 必红；同时 `models/rules/` 下已有非数据目录 `vocab/`（M1 还会新增 `types/ render/ verify/ test/`），而 D3 只说「nested 与 flat 并存 → exit 2」，未定义「nested 侧非空」的谓词（目录存在 vs 目录含 `index.json`）——按前者 M1 直接 exit 2，按后者 `vocab` 可能被列成 id | `spec:43`（D3）、`spec:128-134`（`resolveEntry`/`listIds`）、`spec:263`、`spec:381`（flat 基线路径）、`spec:469`（M1 `dataDir='.'`）、`spec:239-245`（M1 新增目录）、`terms:1`（`vocab/` 确实存在）、`rulesJson:2` | M1 出口不可判。修：① `listIds` flat 显式排除 `*._baseline.json`；② 定义 nested 谓词为「目录含 `index.json`」，并把 `vocab/` 等非数据目录列入排除；③ 或采用 testcase TD1 的另一方案：M1 也在 `models/rules/jsons/` 放 flat 文件 |
| P0-2 | **M1 出口依赖 M2 才交付的工具**：M1 出口写「A2–A5」，而 A4 的判据是 `node tools/docgen/builders/cli.mjs gate --kind rule --json`；统一入口与 `gate --kind`/`--json` 在 M2 才建，现 `cli` 的 `gate` 根本不解析 `--kind`/`--json` | `spec:469`（M1 出口 A2–A5）、`spec:470`（M2 才建统一入口/gate）、`spec:454`（A4 命令）、`spec:332-350`（`--json` 契约）、`cli:355`（现 `gate` 无参数解析） | M1 阶段末无法执行 A4。修：把 A4 的必绿时点后移到 M2，或 M1 先提供 `gate --kind rule --json` 的最小实现并写进 M1 交付物 |
| P0-3 | **`check-frozen.mjs` 的 CLI 契约未定义**：只写「`--freeze` 与只读比对」，未给 `--agents/--obligations/--lines/--cases/--scores` 的退出码、stdout 首行、判错行格式；A1–A5 的正例期望与失败信号因此不唯一（仅 A1 负例提到「退出 1」） | `spec:432`、`spec:451-455`、`spec:598-603`（附录 D 只有旗标清单） | A1–A5 是 M0/M1/M4 出口，却不能被一条命令判定。修：在 §8 增一张 `check-frozen` 契约表（每个旗标：退出 0/1 条件 + stdout 首行 + 失败点名格式） |
| P0-4 | **rule 基线的 `testcase.pass/fail` 在指定 ctx 与顺序下不可计算**：附录 A 在传入的 raw testcase 上过滤 `c.got`，但 testcase 原文只有 `{input,expect}`，`got` 要 `judge` 后才产生；且 `verifyModel` 的固定顺序是「类型 → baseline → checks」，baseline 时 judge 尚未跑 → `pass/fail` 恒为 0，与附录 A 末句「取实际判定结果」自相矛盾 | `spec:91`（ctx 传 raw testcase）、`spec:148`、`spec:177`（顺序 baseline 先于 checks）、`spec:555-561`（过滤 `c.got`）、`spec:571`（称取实际判定）、`schema:119-121`（`judge` 才产出 pass/fail） | 实现只能二选一（自己 judge 或写 0），spec 未定；TC-48 的 `pass/fail` 断言会随选择翻红。修：在 `snapshot` 前由 infra 计算 `got` 并注入，或让 `snapshot` 显式接收 `judge` 结果，并写明 baseline 与 checks 的先后 |
| P0-5 | **错误码 → 退出码表不闭合**：§4.2/§4.3/§4.4/§7.4 会产生 `TYPE_UNKNOWN:<值>`、`TYPE_CONFLICT:<a>,<b>`、`MODEL_TYPE_UNKNOWN`、`MODEL_TYPE_CONFLICT`、`ModelInvalid`、`ModelVerify`、`Testcase` 等码，§6.5 只登记 8 个新码；`exitCodeFor` 对未登记码**直接抛异常** | `spec:144-148`、`spec:176`、`spec:420`、`spec:366-371`、`exitCodes:3-29` | 与 §4.4「不抛栈」和 §6.2 真值表冲突；`gate` 判环境错时必抛。修：§6.5 补齐全部新码（含带冒号参数的码拆成 `code`+`message`），或在 §6.2 明确「finding 统一按 1，不经 `exitCodeFor`」 |
| P0-6 | **M2 出口的 A6 夹具条款依赖 M3 才落地的夹具**：A6 要求「空 skill 夹具运行后 `git status --porcelain tools/docgen/infra` 为空」，但夹具在 M3 才加；且夹具本身位于 `infra/**` 下，若未先提交，`git status` 必非空（I2 同样未写「夹具已提交」前置） | `spec:470`（M2 出口 A6）、`spec:471`（M3 才加夹具）、`spec:456`（A6 夹具条款）、`spec:117`（I2）、`spec:582`（extension.test 断言前后一致） | M2 阶段末 A6 不可判。修：把夹具提前到 M2 并先提交，或把 A6 的夹具条款拆到 M3 出口 |

## P1（应修）

| # | 问题 | 依据锚 | 修法 |
|---|---|---|---|
| P1-1 | 五个 infra 函数的名称/返回形态三处不一致：§3.2 列 `validateModel → Finding[]`，§4.2 也叫 `validateModel`，§4.4 却定义 `verifyModel → {type, findings}`，A8 又只认「五个函数」 | `spec:95-100`、`spec:148`、`spec:173`、`spec:458`、`render:26-32` | 定一个主名（建议 `verifyModel`），`validateModel` 只作别名，并统一返回 `{type, findings}` |
| P1-2 | `listIds` 写「升序」但未给比较器；agent 现有手工序 `SEAT_ORDER` 与目录双向断言是独立能力，spec 未说门面保留哪套，A1 只比字节不比席序 | `spec:107`、`source:13-16`、`source:20-28`、`source:39-41` | 写明比较器（建议 `Array.prototype.sort()` 默认码元序），并写明 `source.listSeats()` 仍返回 `SEAT_ORDER`、双向断言保留（否则是未登记的能力回退） |
| P1-3 | `kindChecks.ctx` 只有字段名没有类型/语义：`published` 在 `checks.ctx` 里应是 boolean、在 `kindChecks.ctx` 里应是 id 数组（同名异义）；`modelOf(id)` 返回模型还是 `{path,model}`、`renderText` 是否与模块级 `renderText(kind,id)` 同名不同参，均未定 | `spec:89`、`spec:90`、`spec:516`（TD10 只补了字段名）、`tc:206`（TD10 原缺口） | 给出 TypeScript 形状（含 `published: boolean` 与 `published: string[]` 两处不同的命名，如 `isPublished` / `publishedIds`） |
| P1-4 | A4 的「同一结构逐条比对」口径不唯一：`index` 0 起还是 1 起、比较前是否排序、`--kind rule` 时 JSON 是否只含 `rule` 键、PowerShell 5 下 `>` 重定向默认 UTF-16LE（Node `require` 会读坏） | `spec:349`、`spec:454`、`spec:332-350`、`tc:127`（TC-11 用 `cmd /c` 规避）、`tc:129`（TC-13） | 在 §8.2-A4 写全：`index` 0 起、按 `(rule,index)` 排序后比、重定向用 `cmd /c`（或 `Set-Content -Encoding utf8`）、单 kind 时只输出该键 |
| P1-5 | §6.2「stderr 只打印首条」未定义同码内的顺序与格式，而 A9/A10 负例要求 stderr 点名特定码（`RuleStructureIncomplete` 的 `missing[]`、`SharedPhraseCopy` 的 `file`+`phrase`）；TC-35 的「追加 400 字」会先撞 `Mismatch`，实际首个码不可预期 | `spec:310`、`spec:352-364`、`spec:459`、`spec:460`、`tc:151`（TC-35） | 明确「同码内按 §6.3 步骤序取首条」，并把 `missing[]`/`phrase` 的行格式定义成可 grep 的定长形态；或规定 `--json` 为机器判定入口，stderr 只作人读 |
| P1-6 | A9 结构四件与旧引擎不一致：第三组 spec 写「例外、除非、只许、不再」，`engine` 实含 `不得`；且未写 A9 的输入是**渲染文本**还是**盘上投影**——若读盘，改数据/改投影两条负例分别只得到 `RuleStructureIncomplete` 或 `Mismatch` | `spec:358`、`engine:78-86`、`spec:459`、`spec:352` | 直接照抄 `engine:81-84` 的四条正则原文；写明 A9 读 `renderText(kind,id)`（数据侧），盘上差异由 `artifacts.compare` 单独负责 |
| P1-7 | A9「条数」单位未定义（registered 投影份数 vs 义务条数）；旧引擎按 `rules/*.md` 份数计；TD6 的「总量不可达」只在 §12 写，§6.5 表仍把「≤26513」列为判项 | `spec:360-361`、`engine:183-194`、`spec:512` | 写明「条数 = `rules/` 下 `.md` 份数」并标注 `RuleTotalOverBudget` 为「保留实现、不可达、不作必绿门槛」 |
| P1-8 | TD8 的「阶段 × 基准路径」只给了二维表，没有代码层切换点：实现无法知道当前处于 M1–M3 还是 M4+；M4 要改哪个常量/分支未写 | `spec:428`、`spec:514`、`spec:471-472`、`cli:67-76`（现有实现把基准写死在 `builders/rules`） | 规定实现按「先查 `bak_rule_workflow/<id>.md`，再查 `builders/rules/<id>.md`」的顺序择路（阶段无关），或写明 M4 提交里改哪个常量 |
| P1-9 | §6.4 说 `ids` = 「全量**已注册**模型 id」，但 agent 的 `register` 为 `null`、按 §4.6 等于 `listIds`（18）；「registered」在术语表里特指在 `rules.json` 中，措辞与定义冲突 | `spec:348`、`spec:22`、`spec:108`、`spec:208`、`rulesJson:2` | 改成「`ids` = `publishedIds(kind)`（升序）」 |
| P1-10 | `file` 注入规则三处冲突：§4.4 说每条 finding 的 `file = <artifacts.dir>/<id><ext>`；§4.5 的 `baselineCheck` 却给 `file: baselinePath`；`kindChecks` 的 A10 finding 的 `file` 是被扫描的 md 路径 | `spec:177`、`spec:187`、`spec:364`、`spec:90`、`tc:171`（TC-55 假设所有 finding 的 `file` 都是 `rules/<id>.md`） | 明确：`verifyModel` 统一注入 `file`；`baselineCheck` 例外并允许覆盖；`kindChecks` 的 finding 不被改写 |
| P1-11 | 渲染失败条件只写「无类型且无 `modelType` → 抛 `MODEL_TYPE_UNKNOWN`」：显式类型未注册/冲突时 `type=null` 但 `modelType` 存在，会走到 `layout(null)` → `MissingComponentData(2)`，与 detect 的 finding(1) 路径不同码；显式已注册但 `matches` 命中 0 的模型，§4.2 也不报 | `spec:155-156`、`spec:144-145`、`spec:306`、`render:29-32`（现有 `t || 'RespondentModel'` 兜底路径） | 改成「`type === null` 一律按 detect 的首个 finding 失败」；并补「显式已注册 + 命中 0 → TYPE_CONFLICT」 |
| P1-12 | `writeArtifact` 写「仅 `generate --kind <k> --name <id> --apply` 调用」，与 §6.1「agent 缺省写卡（无 `--apply`）」冲突；agent 正式写盘走哪个函数未定 | `spec:211`、`spec:292`、`cli:60-64`（现有 `--apply` 只授权 rule） | 改成「rule 仅 `--apply`；agent 缺省写卡也走 `writeArtifact`」 |
| P1-13 | 三个可核算数字的来源/口径不闭合：§5.2 的 `source.mjs` 计数命令 `rg -l ...` 产出 11 再「减 1 个文档引用」得 10，命令本身不直接产出 10（TD2/testcase 用 `-g "*.mjs"`）；§9-M0 的 `802/802` 无取数命令；A5 的 `rule-scores.json` §8.1 取自既有 `score` 文件、附录 D 又说由 `--check-only` 产出，且 `--scores` 的按 ruleId 比对/新增 rule 处理未定 | `spec:256`、`spec:508`、`spec:468`、`spec:443`、`spec:455`、`spec:601`、`tc:174`（TC-58） | 把命令改成能直接产出目标值（加 `-g "*.mjs"`）；`802` 附 `node scripts/check-all.mjs` 末行锚；统一 `rule-scores.json` 的单一来源并定义 `--scores` 的比对键 |
| P1-14 | **覆盖缺口（给 plan 补用例，不评 testcase 优劣）**：以下 spec 断言在 testcase §1 矩阵中无对应用例——`listIds` 的 `_` 前缀/`rules.json`/`*.testcase.json` 过滤、`loadShared` 缺共享文件 → `MissingComponentData(2)`、`readAux` 缺件 → `null`、`baseline --write`（rule）、`diff` 子命令、`generate --kind rule --apply`（registered 写盘）、§6.3 第 5 步 agent `baseline.json` 的 `BaselineDrift`、`gate --json` 的 `ids` 精确升序 | `spec:129-132`、`spec:211`、`spec:294`、`spec:320`、`spec:348`、`tc:34-108`（矩阵无对应行） | plan 落任务时补 8 条用例；这些点不影响 A1–A10 判据本身，但属于「实现私定」高发区 |

## 已核对无问题项（简短）

- A5 的「已提交 HEAD」前置可满足：`rb:57-58` 用 `--untracked-files=no`，`--out tmp/...` 不会把树判脏；`--check-only` 只写 out（`rb:3`、`rb:75-78`）。
- A6 的 `rg` 正则在 PowerShell 5 双引号下按字面传参，可执行；只因夹具时点问题见 P0-6（`spec:116`、`spec:456`）。
- A7 的 1+2→2 真值表与 §6.2 一致，可用冷仓副本逐格断言（`spec:307-310`、`spec:457`）。
- A10 的排除面与现 `--surface` 口径一致（`spec:364`、`spec:460`、`pkg:12`）；当前仓内 `.md` 无该短语命中（`terms:4` 为唯一登记源）。
- A2/A4 的冻结值 13（5/4/1/2/1）与 34（13/7/7/4/3）与取数命令自洽（`spec:441-442`）。
- A5 的 13/23/0.5652/不及格/10 红点与文件一致（`spec:443-444`、`score:4-19`）。
- `lines` 口径已闭合：`text.split('\n').length`，含末尾空串（`spec:97`、`spec:163`）。
- 「模型基线」与「产物清单」已分名（`spec:26`、`spec:330`），`baseline 19/19` 可派生。
- 未发现把主观词当通过条件的判据：全文检索 `合理|清晰|充分|适当|必要|尽量|基本|大致|足够|良好` 为 0 命中（`spec` 全文）。
- 冻结只写一次：`--freeze` 已存在即退出 2、只读模式无写分支（`spec:432`、`spec:486`）。

## 结论

- **需先修，不可进 plan**。P0-1/P0-2/P0-3/P0-6 使 M1/M2 出口不可判（`spec:469-470`、`spec:432`）；P0-4/P0-5 使基线字段与错误码在实现层二选一（`spec:555-561`、`spec:366-371`、`exitCodes:3-29`）。
- 修完 6 条 P0 后，P1 中至少 P1-1/P1-3/P1-4/P1-6 应同批修，否则实现仍留 4 个私定点（`spec:95-100`、`spec:90`、`spec:349`、`spec:358`）。
- 本报告只判 spec 自身是否闭合，不把「testcase 已写」当作 spec 可测的证明；PRD 阶段已闭合项不在本报告范围。

### 给开发的建议（不改 spec、不代他人裁决）

1. M1 先落 `listIds` 的单测再落数据（覆盖 `*._baseline.json` 与 `vocab/` 两类污染），用 `spec:129-134` 当唯一真源。
2. `baseline.snapshot` 先在单测里对 5 份 rule 断言 `pass+fail = 34`，再进 gate（对应 P0-4）。
3. `exitCodeFor` 加一条「表外码」断言，跑 `gate --kind rule` 全路径（对应 P0-5）。
4. A9 的结构四件直接复制 `engine:81-84` 的正则，不重写（对应 P1-6）。

## 附录 A：本席清单逐条

| # | 条目 | 原文摘句（含锚） | 判定 |
|---|---|---|---|
| 1 | SDET 席卡：输入空间核对 | 「`loadModel(kind, id) → M`」「`renderModel(kind, id) → { type, text, lines }`」`spec:96-97`；「5 条现有 rule，只作 fixtures 与回归基准」`spec:5` 引 PRD `:136`；实点 18 卡 + 18 基线 + 5 模型 + 5 testcase 齐备 | hit |
| 2 | SDET 席卡：状态与转移核对 | 「M0 冻结… M1 rule kind… M2 统一入口… M3 scs 支持 nested… M4 旧链移入」`spec:466-472`；「并存 → exit 2」`spec:43`；阶段转移由 §9 与 TC-63–67/69 承接 | hit |
| 3 | SDET 席卡：失败面核对 | 「`id` 不存在 → `MissingComponentData`（2）」`spec:131`；「段必须返回 `Block[]`」`spec:159`；「基线缺失按 `Mismatch`（exit 1）」`spec:189`；失败面清单见 `spec:130-134`、`spec:187`、`spec:209-210` | hit |
| 4 | SDET 席卡：判据来源核对 | 「阈值沿用 `check-criteria-engine.ts:41` 的现值」`spec:50`；四件正则原文见 `engine:78-86`；条数/总量见 `engine:183-194` | hit |
| 5 | SDET 席卡：确定性核对 | 「`envErrors.length ? 2 : drifts.length ? 1 : 0`」`spec:310`；「`--json` 时 stdout 只有该对象」`spec:350`；三行计数 `spec:324-330` | hit |
| 6 | SDET 席卡：回归资产核对 | 「`check-frozen.mjs` 一次生成、只读比对」`spec:432`；冻结件形状 `spec:598-603`；`--freeze` 已存在即退出 2 `spec:486` | hit |
| 7 | SDET 席卡：判别力核对 | 负例列：「改任一卡 1 字节 → 退出 1 并点名」「删一条 assert 重渲染 → 条数 -1」「改落点 1 字 → 红」「双 kind 同时漂移返回 0 → 红」`spec:451-457`；缺口见 P1-6/P1-14 | hit（P0-3/P1-6 已登记判别力不足） |
| 8 | SDET 席卡：盲点雷达核对 | 「dormant 4 条迁移后不再有常驻投影漂移闸」`spec:499`；TD1–TD12 对账 `spec:501-518`；本轮新发现 P0-1/P0-4 不在 TD 表内 | hit（盲点已列 P0-1/P0-4/P1-14） |
| 9 | SDET 席卡：覆盖账核对 | A1–A10 `spec:449-460`；I1–I4 `spec:114-119`；§11 七条 `spec:491-499`；覆盖缺口见 P1-14 | hit |

## 附录 B：越界声明

- 本席只**新建**本文件（`docs/reports/2026-11-13-rule-agent-shared-infra-spec-review/sdet.md`）；**未修改** PRD / spec / testcase / 代码 / 配置；**未运行**任何命令；未生成夹具。
- 越界处置动作 = **0**；可复原性判定 = **n/a**（无写入、无改前/改后 sha256、无复原命令）。
- 检测限度：本席未被授予命令执行能力，故未读取工作区运行态；所有结论只基于 Read/Grep/Glob 所得原文。
