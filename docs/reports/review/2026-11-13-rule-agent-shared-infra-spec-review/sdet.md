# spec 可测性评审 · senior-sdet

- 对象：`docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design.md`（v0.1，全文；重点 §3–§9、§12）
- 对照：PRD v0.4 `docs/prd/20261113195604-rule-agent-shared-infra.md`（§5 A1–A10、§7）；testcase `docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design-testcase.md`（只核「spec 断言是否有对应用例」，不评 testcase 优劣）
- 角色：senior-sdet（只审 spec 可测性；不签字给 testcase；不改任何其他文件）
- 结论：**需先修**（P0 = 6 / P1 = 14）→ 不可进 plan
- 适用范围：`tools/docgen/infra/**`、`tools/docgen/models/{agents,rules}/**`、`tools/docgen/builders/{cli.mjs,rules/**,agents/**}`、`scripts/{check-all,rule-baseline}.mjs`、`package.json`、`rules/*.md`、`agents/*.md`；不含代码实现与 testcase 质量
- 回答目标：判定 spec 的每条行为是否给了**可机判的输入 / 输出 / 错误码**，并找出阶段出口（M0–M4）与 A1–A10 命令中不可判定或实现私定的位置
- 计数与取数命令：P0/P1 条数由本文件行首计数——`(Select-String -Path docs/reports/review/2026-11-13-rule-agent-shared-infra-spec-review/sdet.md -Pattern '^\| P0-').Count`（P0）与 `-Pattern '^\| P1-'`（P1）；其余数字均随行给命令或文件锚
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
`score` = `tools/eval-repro/rule-four-dim/data/2026-11-13-rule-baseline-after/baseline.json`；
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

- 本席只**新建**本文件（`docs/reports/review/2026-11-13-rule-agent-shared-infra-spec-review/sdet.md`）；**未修改** PRD / spec / testcase / 代码 / 配置；**未运行**任何命令；未生成夹具。
- 越界处置动作 = **0**；可复原性判定 = **n/a**（无写入、无改前/改后 sha256、无复原命令）。
- 检测限度：本席未被授予命令执行能力，故未读取工作区运行态；所有结论只基于 Read/Grep/Glob 所得原文。

## 第 2 轮复核

- 对象：spec v2 `docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design.md`、testcase v3 `docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design-testcase.md`（HEAD `1e42ff7`）
- 范围：只判上一轮 P0-1…P0-6、P1-1…P1-14 是否闭合及修法是否引入新矛盾；行号一律以 v2 为准；不重开 PRD 已闭环项
- 结论：**需先修**（剩余 **P0 = 1 / P1 = 6**）
- 计数与取数命令：P0 = 1（`(Select-String -Path docs/reports/review/2026-11-13-rule-agent-shared-infra-spec-review/sdet.md -Pattern '^\| N1 ').Count`）、P1 = 6（同文件 `-Pattern '^\| N[2-7] '`）；其余数字随行给命令或文件锚
- 查无记录：无（每条均给 spec 或 testcase 原文行号）
- 术语沿用上一轮：**实现私定** = spec 未定而由实现自由选择；**可机判** = 只依赖退出码/行/字段/字节；**阶段出口** = 里程碑末一条命令可判 0/1/2。

### 仍未闭合（P0）

| # | 原编号 | 问题 | 依据锚 | 修法 |
|---|---|---|---|---|
| N1 | P1-9（升为 P0） | **`ids` 的取值自相矛盾**：§6.4 写 `ids = publishedIds(kind)`，但 `publishedIds` 对 rule 读 `rules.json` 只返回 1 个 registered；同一句又写「rule 5」，TD4 仍写「全量已注册模型 id」，TC-50 按 5 断言。按 `publishedIds` 实现会得 1，A4/TC-50 必红；按 5 实现又违反 §4.6 | `spec:374`、`spec:115`、`spec:234`、`spec:569`、`tc:166`（TC-50 期望 `5 5 34`） | 把 §6.4 改为「`ids = listIds(kind)`（升序；agent 18、rule 5；不受 register 影响）」，并同步 TD4 的措辞；`publishedIds` 只用于 `baseline 19/19` 与 `artifacts.inventory` |

### 仍未闭合（P1）

| # | 原编号 | 问题 | 依据锚 | 修法 |
|---|---|---|---|---|
| N2 | 新（P0-4 修法残留） | **rule 的无效类型会在 `verifyModel` 内抛栈**：`baselineCheck → snapshot → render()` 会调用 `renderModel`，而 `renderModel` 在 `type === null` 时抛 `findings[0].code`；§4.4 只兜 `loadModel` 失败，未兜 snapshot/render 抛码，`gate` 仍可能出栈而非 1/2 | `spec:168`、`spec:191`、`spec:202`、`spec:213`、`spec:638-640` | §4.4 增「`baselineCheck`/`snapshot` 抛出的码按 `ModelVerify` 归一化并转 finding」；或在 `baselineCheck` 前短路返回 detect findings |
| N3 | 新（P1-10 修法残留，testcase 侧） | **TC-55 的 `file` 断言与 v2 冲突**：spec 明确 `baselineCheck` 的 `Mismatch` 带 `_baseline.json` 路径且 `verifyModel` 不覆盖；TC-55 却断言所有带 `file` 的 finding 都等于 `rules/<id>.md`，按 spec 实现必假 | `spec:191`、`spec:202`、`tc:171` | testcase 改为「`ModelInvalid`/`ModelChanged` 的 file = `rules/<id>.md`；`Mismatch` 的 file = 对应 `_baseline.json` 路径」 |
| N4 | 新（P1-8 修法残留，testcase 侧） | **TC-51 ③ 超出 spec**：spec 只规定两处基准都缺 → `DanglingBaselineEntry`（2）；TC-51 追加「两处候选路径均被点名或 message 含两路径」，而 spec 未定义该 message 形状 | `spec:461`、`spec:336`、`tc:167` | 二选一：spec 写明 message 含两路径；或 TC-51 只断言码与退出 2 |
| N5 | 新（P0-3 修法残留） | **`--force` 悬空**：`check-frozen` 契约表以「无 `--force`」作为退出 2 条件，但 §8 开头与附录 D 的六旗标都没有 `--force`，实现无法知道是否要接受该旗标 | `spec:484`、`spec:465`、`spec:690` | 在 §8 与附录 D 补 `--force`（含行为：覆盖已存在冻结件），或删掉表中的 `--force` 条件 |
| N6 | 新（P0-1 修法残留） | **§8.1 A2 取数命令未同步排除 `*._baseline.json`**：命令仍按 `*.json && !*.testcase.json && !=rules.json` 过滤；M1 首建 5 份 flat 基线后重跑会读到基线对象并 `r.assert.length` 抛错（`listIds` 已排除，两处口径不一致） | `spec:474`、`spec:136`、`spec:289` | 命令加 `&& !n.endsWith('._baseline.json')`，并标注该命令仅 M0 冻结时执行 |
| N7 | 新（P0-5 修法残留） | **`--json` + `ScsUnavailable` 的 stdout 未定**：`gate` 在收集前预检 scs 并 exit 2，但 §6.4 承诺 `--json` 时 stdout 只有 JSON 且含 `exit` 字段；预检失败是否仍输出该 JSON 未写，机器取数方无法判断读哪个 | `spec:336`、`spec:376`、`spec:370` | 写明「预检失败也输出 `{kinds:{}, exit:2}`」或「`--json` 在 exit 2 时不保证 JSON」，并让 TC-28/27 按该口径断言 |

### 已闭合（逐条回执）

| 原编号 | 判定 | 依据锚（v2） |
|---|---|---|
| P0-1 | 闭合：nested 只认含 `index.json` 的目录；flat 排除 `_`、`register.file`、`*.testcase.json`、`*._baseline.json`；M1 的 `vocab/` 不再成 id | `spec:44`、`spec:136`、`spec:289`、`spec:528`、`tc:159`（TC-43） |
| P0-2 | 闭合：M1 明确交付 `gate --kind rule --json` 最小切片 | `spec:528`、`spec:500`（A4 命令） |
| P0-3 | 闭合：六旗标 0/1/2 + 首行 + `failed <N>` 已给（残留见 N5） | `spec:480-491`、`spec:497-506`、`tc:117`（TC-01） |
| P0-4 | 闭合：snapshot 内 `judge` 现算 `pass/fail`；附录 A 同步；TC-48 按 judge 写（残留见 N2） | `spec:211-227`、`spec:658`、`tc:164`（TC-48） |
| P0-5 | 闭合：错误码表含 `ModelInvalid/ModelVerify/Testcase/TYPE_*/MODEL_TYPE_*/ScsUnavailable`；表外码按 `Mismatch`（1），不再让 `exitCodeFor` 抛 | `spec:399-404`、`spec:193` |
| P0-6 | 闭合：夹具提前到 M0 落地；M2 跑 A6、M3 只做最终验证 | `spec:527`、`spec:529-530`、`spec:502`、`tc:135`（TC-19） |
| P1-1 | 闭合：`verifyModel` 为主名、`validateModel` 为别名，A8 五函数口径写明 | `spec:99-107`、`spec:669` |
| P1-2 | 闭合：升序 = `Array.prototype.sort()` 码元序；`listSeats` 保留 `SEAT_ORDER` 双向断言 | `spec:136`、`spec:113`、`spec:282` |
| P1-3 | 闭合：`checks.ctx.isPublished:boolean` 与 `kindChecks.ctx.publishedIds:string[]` 分开；`modelOf/renderText/rel` 给签名 | `spec:91-97`、`spec:575` |
| P1-4 | 闭合：`index` 0 起、按 `(rule,index)` 排序、单 kind 只含 `rule` 键、PS5 用 `cmd /c` 重定向 | `spec:375-377`、`spec:500`、`tc:127`（TC-11） |
| P1-5 | 闭合：stderr 首条按 §6.3 步骤序、环境错优先；`missing[]`/`SharedPhraseCopy` 行格式已定；机器判定走 `--json` | `spec:336`、`spec:348-356` |
| P1-6 | 闭合：A9 输入 = `renderText`；四件正则照抄（第三组含 `不得`）；判定动作正则原文照抄 | `spec:381`、`spec:385`、`spec:391-395`、`spec:505` |
| P1-7 | 闭合：条数 = `rules/*.md` 份数 ≤ 9；总量 26513 标为不可达观测项 | `spec:387-388`、`spec:571` |
| P1-8 | 闭合：dormant 基准固定「先 bak、再 builders/rules」，与阶段无关（残留见 N4） | `spec:461`、`spec:573`、`tc:167` |
| P1-9 | **未闭合 → N1（P0）**：`publishedIds` 与「rule 5」冲突 | `spec:374`、`spec:115`、`spec:234`、`tc:166` |
| P1-10 | 闭合：`verifyModel` 只给无 `file` 的 finding 注入；baseline/kindChecks 的 file 不覆盖（残留见 N3） | `spec:191`、`spec:202` |
| P1-11 | 闭合：`type === null` 抛 detect 首码；显式已注册 + 0 命中接受；0/多命中失败 | `spec:149-157`、`spec:168`、`spec:555`、`tc:170`（TC-54） |
| P1-12 | 闭合：`writeArtifact` 调用面 = rule `--apply` + agent 缺省写卡 | `spec:237`、`spec:318` |
| P1-13 | 闭合：10 文件命令加 `-g "*.mjs"`；M0 用 `# tests 802 / # pass 800 / # fail 0`；`--scores` 按 `ruleId` 对齐 | `spec:282`、`spec:527`、`spec:489`、`spec:501` |
| P1-14 | 闭合：§8.3 已列 8 条必补用例 | `spec:508-519` |

### testcase 侧核对（只判与 spec 的锚点一致性）

| TC | 判定 | 依据锚 |
|---|---|---|
| TC-28 | 一致：假 scs exit 9 → gate 2、`ScsUnavailable` 只一次、参数含 `--version` 不含评分子命令 | `spec:49`、`spec:336`、`tc:144` |
| TC-70 | 不一致（低）：`rg -c "scs --version"` 断言源码字面量，spec 只要求「预检 `scs --version`」的行为，未规定源码字符串 | `spec:49`、`tc:186` |
| TC-41 | 一致：A10 不排除任何目录，bak 内命中判红 | `spec:397`、`spec:572`、`tc:157` |
| TC-51 | 部分不一致（N4）：固定顺序与退出码一致；「两路径均点名」超出 spec | `spec:461`、`tc:167` |
| TC-54 | 一致：五分支与 §4.2 一一对应（显式未注册 / 显式异型 / 无显式 0 / 无显式多 / 显式 0 命中接受） | `spec:149-157`、`tc:170` |
| TC-48 | 一致：`pass/fail` 由 `judge(model,input)` 现算，raw testcase 只作输入 | `spec:213-227`、`spec:658`、`tc:164` |
| TC-55 | 不一致（N3）：`file` 断言未覆盖 `baselineCheck` 的 `_baseline.json` 路径 | `spec:191`、`spec:202`、`tc:171` |
| TC-11/13/27 | 一致：`cmd /c` 重定向、单 kind 只含 `rule`、`exit===2` 字段都可取 | `spec:375-377`、`tc:127`、`tc:129`、`tc:143` |
| TC-43/53 | 一致：flat 排除 `*._baseline.json`；并存报 `InvalidInputPath` | `spec:136`、`spec:141`、`tc:159`、`tc:169` |

### 第 2 轮结论

- **需先修**：N1 是 spec 单句内自相矛盾（`publishedIds` 得 1 对「rule 5」），A4/TC-50 的 `ids` 无法唯一判定（`spec:374`、`spec:115`、`spec:234`、`tc:166`）。
- N2 是失败面缺口（无效类型 rule 会在 snapshot→render 抛栈，`spec:168`、`spec:191`）；其余 N3–N7 为修法残留，均可在 plan 首批任务或 testcase 增量内修。
- P0-1…P0-6 的修法本身未引入新的判据放宽；P1-1…P1-8、P1-10…P1-14 闭合（P1-9 转 N1）。

#### 给 plan 的建议（不改他人判定）

1. 首个任务把 §6.4 的 `ids` 改成 `listIds`，并让 TC-50 与 TD4 同步（N1）。
2. 第二个任务补 `verifyModel` 对 `snapshot`/`render` 抛码的归一化用例（N2）。
3. testcase 增量先改 TC-55 与 TC-51（N3/N4）；TC-70 的字面量断言与 N7 同族，一并改。

### 本席清单（第 2 轮）

| # | 条目 | 原文摘句（含锚） | 判定 |
|---|---|---|---|
| 1 | SDET 席卡：输入空间核对 | 「`loadModel(kind, id) → M`」「`renderModel(kind, id) → { type, text, lines }`」`spec:102-103`；冻结值 18/18/36 `spec:471-473` | hit |
| 2 | SDET 席卡：状态与转移核对 | 「M0 冻结… M1 rule kind… M2 全 kind 入口… M3 同提交迁 nested… M4 旧链移入」`spec:523-531`；「并存 → exit 2」`spec:44` | hit |
| 3 | SDET 席卡：失败面核对 | 「模式冲突…→ 抛 `InvalidInputPath`」`spec:141`；「段必须返回 `Block[]`」`spec:172`；「基线缺失按 `Mismatch`」`spec:204` | hit（缺口见 N2） |
| 4 | SDET 席卡：判据来源核对 | 「阈值沿用 `check-criteria-engine.ts:41` 的现值」`spec:51`；四件正则 `engine:78-86` | hit |
| 5 | SDET 席卡：确定性核对 | 「`envErrors.length ? 2 : drifts.length ? 1 : 0`」`spec:336`；「`--json` 时 stdout 只有该对象」`spec:376` | hit（缺口见 N7） |
| 6 | SDET 席卡：回归资产核对 | 「`check-frozen.mjs` 一次生成、只读比对」`spec:465`；六旗标契约 `spec:480-491`；冻结件形状 `spec:681-690` | hit（缺口见 N5） |
| 7 | SDET 席卡：判别力核对 | 负例列：「改任一卡 1 字节 → 退出 1 并点名」「删一条 assert → 条数 -1」「改落点 1 字 → 红」`spec:497-506`；两处不一致见 N3/N4 | hit |
| 8 | SDET 席卡：盲点雷达核对 | 「不保留兜底；显式已注册 + 0 命中接受」`spec:181`、`spec:568`；TD1–TD12 与 §12.1 待改清单 `spec:560-592` | hit（新盲点 N2/N7） |
| 9 | SDET 席卡：覆盖账核对 | A1–A10 `spec:493-506`；I1–I4 `spec:119-126`；§8.3 必补 8 项 `spec:508-519` | hit |

### 越界声明（第 2 轮）

- 本席只**追加**本节到既有报告；未改上一轮正文，未改 spec/testcase/PRD/代码，未运行命令。
- 越界处置动作 = **0**；可复原性 = **n/a**（无写入、无改前/改后 sha256、无复原命令）。

## 第 3 轮复核

- 对象：spec v3 `docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design.md`、testcase v4 `docs/superpowers/specs/2026-11-13-rule-agent-shared-infra-design-testcase.md`（HEAD `20265d4`）
- 范围：只判第 2 轮 N1–N7 是否闭合，并检查修法是否引入阻断矛盾；行号以 v3 为准；不重开 PRD 已闭环项
- 结论：**可进 plan**（阻断项 = 0；非阻断建议 = 6）
- 计数与取数命令：阻断 = 0（`(Select-String -Path docs/reports/review/2026-11-13-rule-agent-shared-infra-spec-review/sdet.md -Pattern '^\| B[0-9] ').Count`）、非阻断 = 6（同文件 `-Pattern '^\| S[1-6] '`）
- 查无记录：无（N1–N7 每条均给 v3 原文行号）

### N1–N7 闭合回执

| # | 判定 | 依据锚（v3） | 结论 |
|---|---|---|---|
| N1 | 闭合 | §6.4 `ids = listIds(kind)`（agent 18 / rule 5 / 不受 register 影响）`spec:375`；TD4 同步 `spec:570`；TC-50 期望 `5 5 34` `tc:166` | 三处一致，A4 可唯一判定 |
| N2 | 闭合 | §4.4「`type === null` 直接返回 detect findings，不跑 baselineCheck/checks」`spec:191`；render 抛码定义 `spec:168`；baseline 仍以 file 标记 `spec:202` | `snapshot→render` 不再被无效类型触达，抛栈路径消失 |
| N3 | 闭合 | TC-55 改为 `ModelInvalid@rules/a.md,Mismatch@<dataRoot>/jsons/a._baseline.json,ModelChanged@rules/a.md` `tc:171`；spec 的注入/不覆盖规则 `spec:191`、基线路径 `spec:202` | 与 spec 一致 |
| N4 | 闭合 | §7.5「都没有 → DanglingBaselineEntry（2），message 同时包含两处候选路径」`spec:462`；TC-51 同口径 `tc:167` | 断言可机判 |
| N5 | 闭合 | §8 旗标全集含 `--force` `spec:466`；契约表 `--freeze` 行含 `--force` `spec:485`；附录 D `spec:691` | 无悬空旗标 |
| N6 | 闭合 | A2 取数命令加 `!n.endsWith('._baseline.json')` 且标「仅 M0 冻结时执行」`spec:475`；与 `listIds` 口径一致 `spec:136` | M1 后重跑不再抛 |
| N7 | 闭合 | §6.2「预检失败时 `--json` 仍输出 `{"kinds":{},"exit":2}`」`spec:337`；§6.4 stdout 只有 JSON `spec:376` | 机器取数口定义完整 |

### 顺带核对（TC-48 / TC-43 / TC-55）

- TC-48：`pass/fail` 由 `judge(model,input)` 现算；阶段判据用 `jsons/evidence-before-conclusion/index.json` 是否存在，不再只看 `jsons/` 目录（`tc:164`、`spec:213-227`、`spec:659`）。
- TC-43：flat 侧排除 `*._baseline.json`，阶段判据同样用 `index.json`（`tc:159`、`spec:136`、`spec:289`）。
- TC-55：`file` 断言已按「卡路径 / 基线路径」分开（`tc:171`、`spec:191-202`）。

### 非阻断建议（不影响「可进 plan」）

| # | 建议 | 依据锚 |
|---|---|---|
| S1 | `artifacts.compare/inventory` 对「published 且 `type === null`」的模型仍会经 `renderText → renderModel` 抛码；建议在 artifacts 侧捕获并归一为 `ModelVerify`（仅失败面，不影响 A1–A10 与阶段出口） | `spec:236`、`spec:168`、`spec:191` |
| S2 | TC-70 的 `rg -c "scs --version"` 断言源码字面量，spec 只定义「预检 `scs --version`」行为；建议改为断言「存在一次 version 预检、无 `check rules`」 | `tc:186`、`spec:49`、`spec:337` |
| S3 | N7 的契约已定但无用例：建议 TC-28 增加 `--json` + 假 scs 的 `{"kinds":{},"exit":2}` 断言 | `spec:337`、`tc:144` |
| S4 | `--force` 覆盖冻结件的行为无对应用例：建议 TC-63 增「`--force` 再 freeze → 0」分支 | `spec:485`、`tc:179` |
| S5 | 锚点漂移：TC-43 引 `spec:247-263`（现 §4.7/§5.1）、TC-50 引 `spec:457-461`（现 §7.4/§7.5）、TC-51 引 `spec:527`（M0 行），应分别指向 §5.2 `spec:289`、§6.4 `spec:375`、§7.5 `spec:462` | `tc:159`、`tc:166`、`tc:167` |
| S6 | 两处表述/来源建议合一：TC-55 的 `<dataRoot>/jsons/...` 与 spec 的 `dataRoot = resolve(kind.dir, dataDir)` 重复一层（正则仍能匹配）；A5 的 `rule-scores.json` 在 §8.1 与附录 D 的来源表述不同 | `tc:171`、`spec:200`、`spec:477`、`spec:689` |

### 第 3 轮结论

- **可进 plan**：N1–N7 全部闭合；逐条检查未见「判据被削弱 / 阶段出口不可判 / 与 PRD A1–A10 冲突」的阻断项（`spec:375`、`spec:191`、`tc:171`、`spec:462`、`spec:466`、`spec:475`、`spec:337`）。
- 修法未引入新的阻断矛盾：M0–M4 出口仍可一条命令判定（`spec:526-532`）；A1–A10 判据未被放宽（`spec:494-507`）。
- S1–S6 为失败面补强与 testcase 锚点/用例补强，可在 plan 或下一轮 testcase 增量内处理。

### 本席清单（第 3 轮）

| # | 条目 | 原文摘句（含锚） | 判定 |
|---|---|---|---|
| 1 | SDET 席卡：输入空间核对 | 「`loadModel(kind, id) → M`」「`renderModel(kind, id) → { type, text, lines }`」`spec:102-103`；冻结值 18/18/36 `spec:471-473` | hit |
| 2 | SDET 席卡：状态与转移核对 | 「M0 冻结… M1 rule kind… M2 全 kind 入口… M3 同提交迁 nested… M4 旧链移入」`spec:526-532`；「两类条目不得并存；并存 → exit 2」`spec:44` | hit |
| 3 | SDET 席卡：失败面核对 | 「模式冲突…→ 抛 `InvalidInputPath`」`spec:141`；「段必须返回 `Block[]`」`spec:172`；「基线缺失按 `Mismatch`」`spec:204`；type null 短路 `spec:191` | hit（S1 为非阻断补强） |
| 4 | SDET 席卡：判据来源核对 | 「阈值沿用 `check-criteria-engine.ts:41` 的现值」`spec:51`；四件正则原文 `spec:394-396`、`engine:78-86` | hit |
| 5 | SDET 席卡：确定性核对 | 「`envErrors.length ? 2 : drifts.length ? 1 : 0`」`spec:337`；「`--json` 时 stdout 只有该对象」`spec:376` | hit |
| 6 | SDET 席卡：回归资产核对 | 「`check-frozen.mjs` 一次生成、只读比对」`spec:465`；七旗标契约 `spec:481-491`；冻结件形状 `spec:684-691` | hit |
| 7 | SDET 席卡：判别力核对 | 负例列：「改任一卡 1 字节 → 退出 1 并点名」「删一条 assert → 条数 -1」「改落点 1 字 → 红」`spec:498-507` | hit |
| 8 | SDET 席卡：盲点雷达核对 | 「不保留兜底；显式已注册 + 0 命中接受」`spec:181`、`spec:569`；TD1–TD12 与 §12.1 `spec:561-593`；盲点仅剩 S1/S3/S4 | hit |
| 9 | SDET 席卡：覆盖账核对 | A1–A10 `spec:494-507`；I1–I4 `spec:119-126`；§8.3 必补 8 项 `spec:509-520` | hit |

### 越界声明（第 3 轮）

- 本席只**追加**本节；未改第 1/2 轮正文，未改 spec/testcase/PRD/代码，未运行命令。
- 越界处置动作 = **0**；可复原性 = **n/a**（无写入、无改前/改后 sha256、无复原命令）。
