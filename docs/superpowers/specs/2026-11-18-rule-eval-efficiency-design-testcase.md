# 测试用例：rule 四维评测的提速与口径分离

> 归属 spec：`docs/superpowers/specs/2026-11-18-rule-eval-efficiency-design.md`（2026-11-18，第 2 轮互审后修订版）
> 编写者：senior-sdet 子代理｜**独立性声明**：编写者 ≠ spec 作者（主 agent）≠ 施工者
> 状态：终稿候选（每条用例五要素齐全；覆盖总表与 AC1–AC8 / F1–F7 一一对应；互审收口见 §8）
> 落点：与 spec 同目录；文件名 = spec 文件名去 `.md` 后 + `-testcase.md`
> 本轮范围：只写本文件；未修改 spec 与业务代码；未执行任何 shell 命令（只做只读检索与写入本文件）。

## 0 依据锚对照（后文用简称）

| 简称 | 文件:行 | 链接 |
|---|---|---|
| spec:49-59 | 2026-11-18-rule-eval-efficiency-design.md 第 49–59 行（§3.1，含路径解析与校验顺序） | [spec §3.1](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-18-rule-eval-efficiency-design.md#L49-L59) |
| spec:114-122 | 同文件第 114–122 行（§5 F1–F7） | [spec §5](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-18-rule-eval-efficiency-design.md#L114-L122) |
| spec:128-135 | 同文件第 128–135 行（§6 AC1–AC8） | [spec §6](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-18-rule-eval-efficiency-design.md#L128-L135) |
| spec:167 | A7：AC4 的 promptChars 差以提交 `f545773` 为基线 | [spec A7](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-18-rule-eval-efficiency-design.md#L167) |
| spec:169-174 | §10 测试夹具：S1 走临时 root + `demo`；S2 happy path 跑真实规则 | [spec §10](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-18-rule-eval-efficiency-design.md#L169-L174) |
| rule-exec.mjs:711-717 | scripts/rule-exec.mjs 的 `runReplay` 现状 | [rule-exec.mjs](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L711-L717) |
| rule-exec.mjs:617-639 | `parseFlags` / `need` / `jsonFlag` | [rule-exec.mjs](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L617-L639) |
| rule-report.mjs:474-485 | `performanceStats` 现状 | [rule-report.mjs](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L474-L485) |
| rule-report.mjs:208-210 | 报告性能行渲染 | [rule-report.mjs](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L208-L210) |
| wrap-answer.mjs:20-34 | `FORMAT_SPEC` 现状 | [wrap-answer.mjs](file:///d:/Seed/retro-skills/scripts/wrap-answer.mjs#L20-L34) |
| wrap-answer.mjs:143-149 | `promptCharsFor` | [wrap-answer.mjs](file:///d:/Seed/retro-skills/scripts/wrap-answer.mjs#L143-L149) |
| package.json:4-33 | 全部 npm scripts（无 `test`） | [package.json](file:///d:/Seed/retro-skills/package.json#L4-L33) |
| check-all.mjs:91 | 全仓测试的实际执行命令 | [check-all.mjs](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L91) |
| manifest.json:3 | 执行度 manifest 的 `version` | [manifest.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json#L3) |
| T01-run:5 | run 的 `specVersion` | [T01-20261118-01.json](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/runs/20261118/DeepSeek-V4.1-Flash/T01-20261118-01.json#L5) |
| report-template.md:76-78 | 报告 §6.1 由 AI 撰写 | [report-template.md](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L76-L78) |
| SKILL.md:41-58 | 现状只有单一评测顺序（无两档） | [SKILL.md](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L41-L58) |
| baseline.mjs:16-19 | baseline 按规则 id 定位到各自的 `_baseline.json` | [baseline.mjs](file:///d:/Seed/retro-skills/tools/docgen/infra/baseline.mjs#L16-L19) |
| cli.mjs:401-410 | docgen CLI 参数白名单（无 `--root`） | [cli.mjs](file:///d:/Seed/retro-skills/tools/docgen/builders/cli.mjs#L401-L410) |

**术语表（英文术语的中文解释，后文沿用）**

| 术语 | 中文解释 |
|---|---|
| spec | 技术设计文档，即本文件所测对象（不是测试规格） |
| items | `--items` 传入的 JSON 对象，键 `o1`–`o6`，对应六条义务的自证项 |
| replay | 复述：第三方只看规则与答案，独立重填六条自证项，结果落 `execution/replays/` |
| precheck | 提交前的机器校验（结构 / 单锚 / 锚可解析 / 事实一致），通过才落 accepted |
| accepted / rejected | precheck 通过 / 被拒；被拒也留痕在 `submissions/` |
| manifest | 评测清单 `execution/manifest.json`，汇总任务状态与轮次版本 |
| specVersion | 契约版本号（如 v5 / v6），run 与提交账都带 |
| legacy | 升级前旧契约留下的数据：无 `specVersion` 或版本号不等于当前轮 |
| baseline | 规则基线：渲染结果字段的快照，漂移即判 `Mismatch`；本仓每规则一份 |
| Mismatch | docgen 的比对码：渲染文本与盘上投影不一致（退出非零） |
| exit code | 进程退出码：0 通过 / 1 判定失败 / 2 用法或读取错误 |
| BOM | 字节顺序标记：UTF-8 文件开头的 U+FEFF 三个字节 |
| promptChars | 作答提示字符量 = 规则正文 + 题面 + `FORMAT_SPEC` 的字符数 |
| FORMAT_SPEC | 发给执行者的作答格式说明文本（只写解析形态） |
| p50 / p99 | 中位数耗时 / 99 分位耗时（毫秒） |
| fixture | 测试夹具：临时目录里构造的最小数据集 |
| demo | 用临时 root 跑的小样本演练，产出 k |
| k | 3 个新执行者的首提被 precheck 接受的份数，取值 0–3 |
| 幂等 | 重复执行不产生新的差异（第二次跑完 git 状态不变） |
| sha256 | 文件内容的 256 位哈希，用于判字节相等 |
| stdout / stderr | 标准输出（正常结果）/ 标准错误（错误与用法） |
| runChain | `rules-apply.mjs` 导出的执行器：接收注入的 run 函数，按 4 步顺序调用，失败即停 |
| stub | 替身：测试时注入的假执行函数，用来记录调用次数或主动抛错 |
| AC / F | 验收判据编号（§6）/ 失败面编号（§5） |

## 1 测试设计结论（判断与依据）

- 结论 1：S1 的核心不是「能读文件」，而是**互斥与缺参的校验顺序**。现有 `runReplay` 用 `need(flags, ['rule','task','run','replayer','items'])` 一次性判缺参（rule-exec.mjs:712、630-632）；spec 已把顺序固定为「先判互斥、再判缺参」（spec:54-57），并给出 F1/F2 固定串（spec:116-117）。故 TC-03/04/08 用同一组前置、分别打三种入参，直接断言固定串（spec:52-59、128）。
- 结论 2：S3 的口径必须用「legacy 0ms + 当前 2 份非零」的构造样本才能咬住，因为现有实现不读 manifest、把 0 也计入分母（rule-report.mjs:474-485），一旦样本含 0，p50 会被拉平到 0。故 TC-14 固定期望值 `n=2 / p50=100 / p99=300 / mean=200`（spec:130）。
- 结论 3：AC4 的真实入口是 `node --test`（spec:131 明确「不用不存在的 `npm test`」），实际调用形如 `check-all.mjs:91` 的 `spawnSync(process.execPath, ['--test','--test-reporter=tap','**/*.test.mjs'])`。故 TC-21 照该形态复现，并注明 PowerShell 下必须保留双引号。
- 结论 4：F5 已按本仓实际结构收口为「每规则一份 `_baseline.json`，只允许目标规则这份变化」（spec:120；baseline.mjs:16-19，仓内 5 份）。故 TC-12 直接对其它规则的两类文件取 sha256 断言字节不变，不再做「文件内条目」的间接推断。
- 结论 5：S1 的夹具仍按 §10 走临时 root + `demo`（spec:171）；S2 的 docgen 入口无 `--root`（cli.mjs:401-410），故 happy path 改为跑真实规则、失败即停改为 `runChain` 单测 + 抛错 stub（spec:172）。真实规则只用于 S2 happy path、AC7、AC8（spec:174）。
- 覆盖判断：本 spec 验收锚 = AC1–AC8（8 条）+ F1–F7（7 条），全部落到用例（见 §2 与 §3），另补 1 条 §4 状态转移用例（TC-28）。

## 2 覆盖总表

| 用例 ID | 覆盖的 spec 条目 | 层级 | 正/负 | 执行方式 | 优先级 |
|---|---|---|---|---|---|
| TC-01 | §3.1 / AC1 / S1 | 集成 | 正 | 手跑 CLI + 读产物 | P0 |
| TC-02 | §3.1 / R4 | 集成 | 边界 | BOM 文件 + CLI | P1 |
| TC-03 | F1 / AC1 / §3.1 | 集成 | 负 | CLI 双旗标 | P0 |
| TC-04 | F2 / AC1 / §3.1 | 集成 | 负 | CLI 缺旗标 | P0 |
| TC-05 | F3 / §3.1 | 集成 | 负 | CLI 不存在路径 | P0 |
| TC-06 | F3 / §3.1 | 集成 | 负 | CLI 非 JSON | P0 |
| TC-07 | §3.1 / A4 | 单测 | 正 | 两入口产物比对 | P1 |
| TC-08 | AC1（缺参）/ §3.1 | 集成 | 负 | CLI 缺 `--replayer` | P0 |
| TC-09 | AC2 / §3.2 / §10 | 集成 | 正 | 真实规则 `rules:apply` + 两个 check | P0 |
| TC-10 | AC2 / §4 / F5 | 集成 | 正 | 真实规则连跑两次 + git 比对 | P0 |
| TC-11 | F4 / §3.2（可测性）/ §10 | 单测 | 负 | `runChain` + 抛错 stub | P0 |
| TC-12 | F5 / R3 / A5 / §10 | 集成 | 负 | 真实规则 `git status` 白名单 | P0 |
| TC-13 | §3.2（缺参数固定串） | 集成 | 边界 | 无参运行 | P1 |
| TC-14 | AC3 / §3.3 / F6 | 单测 | 正 | `performanceStats` fixture | P0 |
| TC-15 | §3.3（缺 manifest 回退 + 固定串） | 单测 | 边界 | 删 manifest fixture | P1 |
| TC-16 | §3.3（缺 version 回退 + 固定串） | 单测 | 边界 | 去掉 version 键 | P1 |
| TC-17 | F6 / AC3 / §3.3 | 单测 | 正 | 报告渲染 §1 与 §5 | P0 |
| TC-18 | §3.3（全 0 未度量） | 单测 | 边界 | 全 0 fixture | P1 |
| TC-19 | AC4 / §3.4 | 单测 | 正 | `FORMAT_SPEC` 文本断言 | P0 |
| TC-20 | AC4 / §3.4 / A7 | 单测 | 正 | `promptCharsFor` 与 `f545773` 比对 | P0 |
| TC-21 | AC4 / AC6 | 集成 | 正 | `node --test`（check-all.mjs:91 形态） | P0 |
| TC-22 | F7 / R2 / §3.4 | 评审 | 负 | 越界词计数 + 人工签署 | P0 |
| TC-23 | AC5 / §3.5 | 文本 | 正 | `SKILL.md` 断言 | P0 |
| TC-24 | AC5 / §4 | 文本 | 负 | 两档段落禁用词 | P1 |
| TC-25 | AC6 | 集成 | 正 | `npm run check` | P0 |
| TC-26 | AC7 / S7 / A6 | 手工 | 正 | demo 记录写 plan 固定节 | P0 |
| TC-27 | AC8 / S6 / §4 | 手工 | 正 | 人工核对固定句 + sha256 | P0 |
| TC-28 | §3.5 / §4（不入账） | 集成 | 边界 | manifest + submissions 快照 | P1 |

## 3 用例详情

### TC-01 `--items-file` 正常路径能写出复述

- **覆盖**：spec §3.1（spec:49-59）、AC1（spec:128）、S1（spec:31）、§10（spec:171）
- **前置**：`replay` 已支持 `--items-file`（现状只有 `--items`，rule-exec.mjs:711-717）；按 §10 构造临时 root + 夹具规则 `demo`（最小 `index.json` / `questions.json` / `tasks.json`；`leaves.json` 不作前置），并在其中造任务 `T01` 与 run `T01-20261118-01`；items 文件形状与 rule-exec.test.mjs:40-48 的 `replayItems()` 相同（`o1`–`o6` 六键）。
- **步骤**：
  1. 在 `<tmp>` 下写 `items.json`，内容为 `{o1..o6}`。
  2. 把工作目录设为 `<tmp>`，运行 `node <repo>/scripts/rule-exec.mjs replay --rule demo --task T01 --run T01-20261118-01 --replayer R1 --items-file items.json --root <tmp>`（`--items-file` 用相对名）。
  3. 读取 `<tmp>/tools/docgen/models/rules/jsons/demo/execution/replays/T01-20261118-01-R1.json`。
- **预期**：exit 0；stdout 首行为 `replay T01-20261118-01 by R1`；复述文件生成，且其自证项（`items` 字段或顶层 `o1`–`o6`）与输入逐键相等；相对路径按当前工作目录（`<tmp>`）解析成功。
- **判据**：机器：退出码 = 0；stdout 匹配 `^replay T01-20261118-01 by R1$`；文件存在且解析后自证项 deepEqual 输入。依据：spec:52、spec:59、rule-exec.mjs:714-715。

### TC-02 `--items-file` 容忍 BOM（R4）

- **覆盖**：R4（spec:155）、spec §3.1 第 53 行「UTF-8，允许 BOM」、§10（spec:171）
- **前置**：同 TC-01（同一临时 root + 夹具规则 `demo`）；items 文件以 `EF BB BF` 开头。
- **步骤**：
  1. 生成带 BOM 的 `items-bom.json`（内容与 TC-01 相同）。
  2. 用 `--items-file items-bom.json` 跑 replay。
  3. 与 TC-01 产物比对。
- **预期**：exit 0；产物内容与 TC-01 逐键相等；首 3 字节确为 `EF BB BF`（证明测的是带 BOM 输入）。
- **判据**：机器：退出码 = 0；产物 deepEqual TC-01；输入文件头 3 字节断言。依据：spec:53、spec:155、rule-exec.mjs:27（`readJson` 剥离 BOM）。

### TC-03 F1：`--items` 与 `--items-file` 同时给

- **覆盖**：F1（spec:116）、AC1（spec:128）、spec §3.1 第 54–55 行
- **前置**：同一份 items 既有字面量也有文件；临时 root + 夹具规则 `demo`（§10）。
- **步骤**：
  1. 记录 `replays/` 文件数与真实工作区 `git status --porcelain`。
  2. 同时给 `--items '<json>'` 与 `--items-file items.json` 跑 replay。
- **预期**：exit 2；stderr 含固定串 `--items 与 --items-file 只能二选一`；`replays/` 无新增文件；真实工作区 `git status` 不变。
- **判据**：机器：退出码 = 2；stderr 精确包含 `--items 与 --items-file 只能二选一`（逐字匹配）；目录前后文件数相等。依据：spec:55、spec:116、rule-exec.mjs:739（exit 2 分支）。

### TC-04 F2：两个都不给

- **覆盖**：F2（spec:117）、AC1（spec:128）、spec §3.1 第 56 行
- **前置**：同 TC-03（临时 root + 夹具规则 `demo`），且不传任何 items。
- **步骤**：运行 `... replay --rule demo --task T01 --run T01-20261118-01 --replayer R1`。
- **预期**：exit 2；stderr 含固定串 `必须给 --items 或 --items-file`；无落盘。
- **判据**：机器：退出码 = 2；stderr 精确包含 `必须给 --items 或 --items-file`（逐字匹配）；`replays/` 无新增。依据：spec:56、spec:117。

### TC-05 F3：`--items-file` 读不到

- **覆盖**：F3（spec:118）、spec §3.1 第 58 行
- **前置**：临时 root + 夹具规则 `demo`（§10）。
- **步骤**：`--items-file no-such-file.json` 跑 replay。
- **预期**：exit 2；stderr 以 `--items-file 读取失败：` 开头，后接 cause `ENOENT`。
- **判据**：机器：退出码 = 2；stderr 前缀匹配 `^--items-file 读取失败：`；stderr 含 `ENOENT`；无落盘。依据：spec:58、spec:118。

### TC-06 F3：`--items-file` 不是 JSON

- **覆盖**：F3（spec:118）、spec §3.1 第 53、58 行（文件形状 = items 对象；cause = JSON 解析）
- **前置**：临时 root + 夹具规则 `demo`（§10）。
- **步骤**：写 `not json` 到 `bad.json`，用 `--items-file bad.json` 跑。
- **预期**：exit 2；stderr 使用同一前缀 `--items-file 读取失败：`，后接 cause `JSON`（JSON 解析失败）。
- **判据**：机器：退出码 = 2；前缀匹配；stderr 含 `JSON`；`replays/` 无新增。依据：spec:58、spec:118。

### TC-07 `--items-file` 与 `--items` 形状等价（A4）

- **覆盖**：spec §3.1 第 53 行、A4（spec:164）、§10（spec:171）
- **前置**：同一临时 root + 夹具规则 `demo`；同一份 items 内容；两次使用不同 replayer（R1 / R2）避免覆盖。
- **步骤**：分别以 `--items`、`--items-file` 跑 replay，比较两份产物 JSON。
- **预期**：除 `runId` / `replayerId` 外逐字段相等；字段集合相同（不多不少）。
- **判据**：机器：JSON diff 仅两字段不同；键集合相等。依据：spec:53、spec:164、rule-exec.mjs:713-714。

### TC-08 缺参报错不被 items 逻辑吞掉

- **覆盖**：AC1「缺参 exit 2」（spec:128）、spec §3.1 第 57 行（其余必填项沿用 `need()`）
- **前置**：临时 root + 夹具规则 `demo`（§10）。
- **步骤**：给 `--items-file`，但省略 `--replayer`。
- **预期**：exit 2；stderr 含 `--replayer` 缺失提示；不得出现 F2 的固定串 `必须给 --items 或 --items-file`（说明校验顺序正确）。
- **判据**：机器：退出码 = 2；stderr 含 `--replayer`；stderr 不含 `必须给 --items 或 --items-file`。依据：spec:57、spec:128、rule-exec.mjs:630-632。

### TC-09 AC2：真实规则 happy path + `rules:check` / `rules:baseline:check` 均无 Mismatch

- **覆盖**：AC2（spec:129）、spec §3.2（spec:61-71）、§10（spec:172）
- **前置**：工作区干净（`git status --porcelain` 为空）；目标规则取仓内真实规则 `evidence-before-conclusion`（§10 指定 S2 happy path 跑真实规则，spec:172）；**不使用 `--root`**（docgen 入口无此旗标，cli.mjs:401-410）。跑完如产生差异，本用例的期望是「无差异」——即仓内规则已同步。
- **步骤**：
  1. 运行 `npm run rules:apply -- evidence-before-conclusion`。
  2. 运行 `npm run rules:check`（package.json:22 的 `generate --kind rule --check`）。
  3. 运行 `npm run rules:baseline:check`（package.json:25 的 `baseline --kind rule --all --check`）。
- **预期**：第 1 步 exit 0，stdout 末行为 `rules:apply ok：evidence-before-conclusion`；第 2、3 步均 exit 0，标准输出与标准错误均无 `Mismatch`。
- **判据**：机器：三步退出码均 0；`Mismatch` 命中数 = 0；末行文本相等。依据：spec:70、spec:129、cli.mjs:81。

### TC-10 AC2：真实规则二次运行幂等

- **覆盖**：AC2（spec:129）、§4（spec:105）、F5（spec:120）、§10（spec:172）
- **前置**：TC-09 已通过；工作区干净，记基线 B0。
- **步骤**：
  1. 取 B0：`git status --porcelain` + `git diff` 全文。
  2. 第 1 次跑 `npm run rules:apply -- evidence-before-conclusion`，取快照 B1。
  3. 第 2 次跑同一命令，取快照 B2。
- **预期**：三次均 exit 0；B2 与 B1 逐字符相同（第二次不新增改动、不再产生新 diff）；B1 相对 B0 的变更路径 ⊆ TC-12 白名单（首次运行允许有改动）。
- **判据**：机器：`B2 === B1`（status 与 diff 两份文本）；退出码均 0；B1−B0 路径集合 ⊆ 白名单。依据：spec:129、spec:105、spec:120。

### TC-11 F4：`runChain` 单测——任一步抛错即停

- **覆盖**：F4（spec:119）、spec §3.2 可测性（spec:64）、§10（spec:172）
- **前置**：`scripts/rules-apply.mjs` 导出 `runChain(run)`（spec:64）；**不移动、不改写任何真实文件**。
- **步骤**：
  1. 构造按序记录的 stub：第 1 步返回成功，第 2 步抛错，第 3、4 步返回成功；每次调用记入数组。
  2. 调 `runChain(stub)`，捕获其抛错或返回值。
  3. 运行后取真实工作区 `git status --porcelain`。
- **预期**：`runChain` 抛错或返回非零；调用序列为 `[1, 2]`（第 3、4 步调用次数 = 0）；真实工作区 `git status --porcelain` 与运行前相同；无任何文件被改写（可选：对 `rules/*.md` 与 `jsons/*/_baseline.json` 取 sha256 前后相等）。
- **判据**：机器：stub 调用记录 = `['step1','step2']`（step3/step4 为 0）；抛错或返回非零；真实工作区 git status 不变。依据：spec:64、spec:119。

### TC-12 F5：只改目标规则，波及其他规则即缺陷

- **覆盖**：F5（spec:120）、R3（spec:154）、A5（spec:165）、§10（spec:172）
- **前置**：工作区干净，记基线 B0；仓内真实规则共 5 条，每规则一份 `jsons/<id>/_baseline.json`（baseline.mjs:16-19）；先对**其它规则**的 `_baseline.json` 与 `rules/<id>.md` 取 sha256。
- **步骤**：
  1. 跑 `npm run rules:apply -- evidence-before-conclusion`，取快照 B1（`git status --porcelain` 路径集合 + `git diff` 全文）。
  2. 重新对其它规则的 `_baseline.json` 与 `rules/<id>.md` 取 sha256。
  3. 若 `jsons/evidence-before-conclusion/_baseline.json` 有变更，逐键比对差异键的归属。
- **预期**：B1−B0 路径集合 ⊆ 白名单 `{rules/evidence-before-conclusion.md, jsons/evidence-before-conclusion/understanding/question.md, jsons/evidence-before-conclusion/understanding/matrix.json, jsons/evidence-before-conclusion/understanding/leaves.json, jsons/evidence-before-conclusion/_baseline.json}`；不出现 `rules/<其它 id>.md`；其它规则的 `_baseline.json` 与 `rules/*.md` sha256 全部不变；目标基线的差异键只属于目标规则的字段。
- **判据**：机器：路径集合断言 + 其它规则两类文件 sha256 全等 + 基线差异键归属断言；任一越界即判缺陷。依据：spec:120、spec:165、baseline.mjs:16-19。

### TC-13 `rules:apply` 缺参数：固定用法串且无副作用

- **覆盖**：spec §3.2 第 63 行「缺参时 exit 2，stderr 打印固定串，不产生任何文件改动」
- **前置**：工作区干净，先记 `git status --porcelain`。
- **步骤**：运行 `node scripts/rules-apply.mjs`（不带规则 id）。
- **预期**：exit 2；stderr 含固定串 `用法：npm run rules:apply -- <rule-id>`；无任何文件改动。
- **判据**：机器：退出码 = 2；stderr 精确包含 `用法：npm run rules:apply -- <rule-id>`（逐字匹配）；`git status --porcelain` 前后相等。依据：spec:63。

### TC-14 AC3：只统计当前 `specVersion`，p50 不被 0 拉平

- **覆盖**：AC3（spec:130）、spec §3.3（spec:73-79）、F6（spec:121）
- **前置**：沿 `rule-report.mjs` 既有测试的 fixture 形态（临时 root 下的 `tools/docgen/models/rules/jsons/demo/execution/`）；`manifest.json` 写 `version: "v5"`；`runs/` 三份：legacy 一份（无 `specVersion`，`duration_ms: 0`）、当前两份（`specVersion: "v5"`，`duration_ms` 分别 100 与 300）。
- **步骤**：import `performanceStats`，调 `performanceStats(root, 'demo')`。
- **预期**：返回 `{ n: 2, measured: true, p50: 100, p99: 300, mean: 200 }`；p50 不等于 0；`n = 2 < 3`，p99 取样本最大值 300。
- **判据**：机器：deepEqual 上述对象（写法参照 rule-report.test.mjs:214-217）；断言 `n < 3` 时 `p99 === Math.max(...样本)`。依据：spec:76、spec:78、spec:130、rule-report.mjs:474-485。

### TC-15 缺 `manifest.json` 时退回统计全部并注明「含 legacy 样本」

- **覆盖**：spec §3.3 第 75–77 行（缺 manifest 回退 + 固定串）
- **前置**：TC-14 的 fixture，删除 `execution/manifest.json`；报告渲染可用（同 TC-17）。
- **步骤**：
  1. 调 `performanceStats(root, 'demo')`。
  2. 渲染报告，取 §1 执行性能行与 §5 耗时行。
- **预期**：不抛错；`n = 3`（legacy 也在内）；报告两行都追加固定串 `含 legacy 样本`。
- **判据**：机器：函数返回而不 throw；`n === 3`；报告文本含 `含 legacy 样本`。依据：spec:77、spec:121。

### TC-16 `manifest.json` 缺 `version` 键时退回统计全部并注明「含 legacy 样本」

- **覆盖**：spec §3.3 第 75–77 行（缺 version 回退 + 固定串）
- **前置**：manifest 存在但删掉 `version` 键；报告渲染可用。
- **步骤**：
  1. 调 `performanceStats(root, 'demo')`。
  2. 渲染报告，取两处性能行。
- **预期**：不抛错；`n = 3`；报告含固定串 `含 legacy 样本`。
- **判据**：机器：`n === 3` 且无异常；报告文本含 `含 legacy 样本`。依据：spec:75-77、manifest.json:3。

### TC-17 F6：§1 与 §5 两行都写 `本轮 specVersion=<v>，n=<k>`

- **覆盖**：F6（spec:121）、AC3（spec:130）、spec §3.3 第 78–79 行
- **前置**：TC-14 的 fixture；能走报告渲染（调用方式参照 rule-report.test.mjs:92-101）。
- **步骤**：
  1. 渲染报告。
  2. 取 §1 的「执行性能」行。
  3. 取 §5 的耗时行。
- **预期**：**两行各自**都含固定形态 `本轮 specVersion=v5，n=2`（全角逗号；逐字匹配）；p50 显示为 100ms；不出现「p50 0ms」；因 `n=2 < 3`，两行还含固定串 `p99 仅供参考`。
- **判据**：机器：分别对 §1 行、§5 行断言包含 `本轮 specVersion=v5，n=2`；`/p50 0ms/` 全报告命中数 = 0；p50 数值 = 100；两行均含 `p99 仅供参考`。依据：spec:78-79、spec:121、rule-report.mjs:208-210。

### TC-18 全 0 样本标「未度量」

- **覆盖**：spec §3.3 第 76 行、F6 的相邻边界（回归基线）
- **前置**：三份 run 的 `duration_ms` 全为 0，`specVersion` 均为 `v5`。
- **步骤**：调 `performanceStats`，再渲染报告。
- **预期**：`measured === false`；报告该行显示「未度量」。
- **判据**：机器：`measured === false`；报告文本匹配 `未度量`。依据：spec:76、rule-report.mjs:210。

### TC-19 AC4：`FORMAT_SPEC` 含 S4 五条

- **覆盖**：AC4（spec:131）、spec §3.4（spec:83-89）、同源约束（spec:91）
- **前置**：import `FORMAT_SPEC`。
- **步骤**：对五条逐条断言：
  1. `numbersCommand` 行写明 `hasNumbers=false` 时留空。
  2. `anchor` 行写明只给一个出处，且列出禁字符 `→`、`（`、`「`。
  3. `commandOutputFirstLine` 行写明不得含空格。
  4. `anchorQuote` 行写明必须是原文逐字子串、不得加前缀或说明。
  5. `claimSubject` / `claimValue` 行写明须原样出现在 `target` 或 `anchorQuote` 中，并能落到锚或引用内容里。
- **预期**：五条各自至少命中一处对应措辞；缺任一条即 fail。
- **判据**：机器：5 组断言全 pass（措辞可用等价正则，例如 `留空` 与 `hasNumbers` 同行）。另按 spec:91 核对同源：断言文本中的禁字符集合与 `ANCHOR_RE` / `SINGLE_BAN`（rule-exec.mjs:24-25）一致。依据：spec:85-89、spec:91、wrap-answer.mjs:20-34。

### TC-20 AC4：`promptChars` 随格式说明增长（基线 `f545773`）

- **覆盖**：AC4（spec:131）、spec §3.4 第 83 行、A7（spec:167）
- **前置**：固定 rule 正文与 task 文本（同一 fixture）；基线提交固定为 **`f545773`**（A7，spec:167）：用 `git show f545773:scripts/wrap-answer.mjs` 取旧 `FORMAT_SPEC` 并算旧 `promptCharsFor`。
- **步骤**：
  1. 算当前 `promptCharsFor({ root, rule, task })`。
  2. 用基线提交 `f545773` 的版本算旧值。
  3. 做差。
- **预期**：新值 > 旧值；差值恰等于新旧 `FORMAT_SPEC` 的字符长度差；`tokenEstimate` 不减。
- **判据**：机器：`新 − 旧 = 新FORMAT_SPEC.length − 旧FORMAT_SPEC.length > 0`；实现公式为「规则正文 + 题面 + FORMAT_SPEC」拼接后取长度（wrap-answer.mjs:143-149）。依据：spec:83、spec:131、spec:167。

### TC-21 AC4：既有测试全过（真实入口）

- **覆盖**：AC4（spec:131）、AC6（spec:133）
- **前置**：依赖已安装（只需 Node ≥ 22，package.json:35-37）；cwd = 仓库根。
- **步骤**：
  1. 按 check-all.mjs:91 的真实形态运行：`node --test --test-reporter=tap "**/*.test.mjs"`。该命令在 check-all.mjs 里由 `spawnSync(process.execPath, ['--test','--test-reporter=tap','**/*.test.mjs'], { cwd: root })` 发出，**glob 由 Node 自己展开、不经 shell**；PowerShell 手跑时必须保留双引号，否则 `**` 会被 PowerShell 先行展开、行为与 CI 不一致。
  2. 单独跑 `node --test scripts/wrap-answer.test.mjs scripts/rule-exec.test.mjs scripts/rule-report.test.mjs`。
- **预期**：两次 exit 0；TAP 汇总行 `# fail 0`。
- **判据**：机器：退出码 0 + `# fail 0`。说明：本仓不存在 `npm test`（package.json:4-33），spec:131 已改成真实入口 `node --test`。依据：spec:131、check-all.mjs:91。

### TC-22 F7：格式说明只写解析形态，不写成内容提示

- **覆盖**：F7（spec:122）、R2（spec:153）、spec §3.4 第 83 行
- **前置**：拿到 S4 新增的 5 行文本；越界词清单以 spec:122 为准：`答案`、`应为`、`例如：值为`、`示例：`；形态约束词清单：`留空` / `不得` / `必须` / `逐字` / `只给一个` / `原样出现`。
- **步骤**：
  1. **机器计数**：在新增 5 行内逐词统计越界词出现次数（4 个越界词逐一计数）。
  2. **机器计数**：统计形态约束词命中数（6 个约束词）。
  3. **人工签署**：核对 `claimSubject` / `claimValue` 两条是否与 `rules/evidence-before-conclusion.md` 义务 7 的既有要求一致（subject 原样出现、value 在引用内容中）。
- **预期**：第 1 步 4 个越界词计数均为 0；第 2 步约束词至少各命中 1 次；第 3 步签署为「一致」。
- **判据**：评审：机器给出 4 个越界词计数 + 6 个约束词计数；人工给出签署结论。任一步不满足即判红。依据：spec:83、spec:122、spec:153、wrap-answer.mjs:20-34。

### TC-23 AC5：SKILL.md 同时含两档，且写明快速验证不入账

- **覆盖**：AC5（spec:132）、spec §3.5（spec:93-98）
- **前置**：当前 SKILL.md 只有单一评测顺序（SKILL.md:41-58）。
- **步骤**：读 `skills/rule-eval/SKILL.md`，做三组文本断言：
  1. 含「快速验证」与「全量验证」。
  2. 快速验证段写明「不写 manifest」或「不入账」，并写明入口是临时 `--root`（spec:96 只支持这一种，不用 dry-run）。
  3. 全量验证段写明「3 考官」「9 执行者」「27 复述」。
- **预期**：三组全命中。
- **判据**：文本：三组断言全 pass。依据：spec:95-98、spec:132、SKILL.md:41-58。

### TC-24 AC5：两档描述不互相矛盾

- **覆盖**：AC5（spec:132）、§4（spec:105-110）
- **前置**：TC-23 已过。
- **步骤**：抽出两档所在段落，扫禁用词：快速验证段不得出现「写 manifest」「计入 attempts」；全量验证段不得出现「可选」「视情况」。
- **预期**：禁用词命中数均为 0。
- **判据**：文本：禁用词计数 = 0。依据：spec:106、spec:110。

### TC-25 AC6：`npm run check` 退出 0

- **覆盖**：AC6（spec:133）
- **前置**：工作区无未提交的临时文件；`tmp/` 已清空（check-all.mjs 的 ⑤ 段要求）。
- **步骤**：运行 `npm run check`。
- **预期**：exit 0；五个检查段均无失败行。
- **判据**：机器：退出码 = 0。依据：spec:133、check-all.mjs:1-7。

### TC-26 AC7：demo 产出 k（0–3）并写入 plan 固定节

- **覆盖**：AC7（spec:134）、S7（spec:37）、A6（spec:166）、§10（spec:174）
- **前置**：demo 在临时 `--root` 下跑（真实规则只在本用例与 AC8 出现，spec:174）；3 个新执行者（互不共享上下文）；v5 数据目录先记 sha256 快照。
- **步骤**：
  1. 3 个执行者各首提一次（每个只交一次）。
  2. 在 `submissions/` 里统计 `attempt === 1` 且 `outcome === "accepted"` 的执行者份数。
  3. 把 k 写入 plan 的固定节 `## 实测（demo）`，行形态 `k=<值>`。
  4. 比对 v5 数据目录 sha256。
- **预期**：k ∈ {0, 1, 2, 3}；plan 中存在 `## 实测（demo）` 节且含一行匹配 `^k=[0-3]$`；v5 数据目录 sha256 不变（未污染）。
- **判据**：机器 + 人工：计数断言；plan 节名与行形态用正则断言；目录哈希相等。依据：spec:134、spec:166。

### TC-27 AC8：下一轮以 v6 出报告，§6.1 含固定句，v5 报告不改

- **覆盖**：AC8（spec:135）、S6（spec:36）、§4（spec:105）
- **前置**：v5 报告文件先记 sha256；下一轮 manifest 的 `version` 为 `v6`。
- **步骤**：
  1. 出新报告。
  2. 人工核对报告标的版本与 §6.1 是否含固定句「本轮起格式说明补全」。
  3. 比对 v5 报告 sha256。
- **预期**：报告标 `v6`；§6.1 含固定句「本轮起格式说明补全」（人工签署）；v5 报告 sha256 不变。
- **判据**：人工 + 机器：人工签署 §6.1 固定句；机器断言 `v6` 出现与 v5 报告 sha256 相等。依据：spec:105、spec:135、report-template.md:76-78。

### TC-28 §4 状态转移：快速验证只走临时 `--root`，不入账

- **覆盖**：spec §3.5（spec:95-97）、§4（spec:106、spec:110）
- **前置**：仓库 `execution/manifest.json` 与 `execution/submissions/` 先记 sha256 / 目录树快照；快速验证按 spec:96 **只支持临时 `--root`**（无 dry-run 旗标）。
- **步骤**：
  1. 用临时 root 跑一次快速验证（1 个考官答 1 题 + 1 个执行者跑 1 个任务）。
  2. 再取仓库侧同样两份快照。
  3. 在临时 root 的报告输出里查找该次快速验证的结果。
- **预期**：仓库 `manifest.json` sha256 不变；仓库 `submissions/` 无新增条目；仓库侧报告不含这次快速验证的分数；临时 root 内允许留痕。
- **判据**：机器：仓库侧两处 sha256 相等 + 目录无新增 + 报告无该次分数。依据：spec:96、spec:106、spec:110。

## 4 失败面 F1–F7 对照

| 失败面 | spec 行 | 对应用例 | 说明 |
|---|---|---|---|
| F1 `--items` 与 `--items-file` 同给 | spec:116 | TC-03 | 断言 exit 2 + 固定串 `--items 与 --items-file 只能二选一`，不落盘 |
| F2 两者都不给 | spec:117 | TC-04 | 断言 exit 2 + 固定串 `必须给 --items 或 --items-file` |
| F3 读不到 / 非 JSON | spec:118 | TC-05、TC-06 | 两条分别打 `ENOENT` 与 `JSON` cause，共用前缀 |
| F4 任一步失败即停 | spec:119 | TC-11 | `runChain` 单测 + 抛错 stub，验第 3/4 步未调用，不动真实文件 |
| F5 误改其他规则 | spec:120 | TC-10、TC-12 | 幂等（B2=B1）+ 路径白名单 + 他规则 `_baseline.json` / `rules/*.md` 字节不变 |
| F6 样本只剩当前轮 | spec:121 | TC-14、TC-15、TC-16、TC-17 | 数值夹具 + 两行都写 `本轮 specVersion=<v>，n=<k>` + 固定串 `含 legacy 样本` |
| F7 格式说明写成内容提示 | spec:122 | TC-22 | 越界词机器计数 + 约束词计数 + 人工签署 |

全部 F1–F7 均有对应用例，无「不测」项。补充：F4 的「不继续后续步骤」由 stub 的调用记录直接观察，不依赖日志文案，也不依赖文件系统副作用。

## 5 不测项与理由

- 不重跑 v5 评测、不改答案键（spec:44）：属于历史数据处置，不是本次代码改动的可观察行为；TC-27 只验「v5 报告不改」。
- 不测批次并发 3→6（spec:43）：需求已被取消，无实现面。
- 不测 T03「拒绝时出处指向哪一行」（spec:41）：spec 明确排除，需另立规则改动。
- 不测 `scs eval rule` 的 R1/R2/R3 附录口径：不属本次 S1–S7 改动面。
- 不评报告 §6 判断段的文字质量（AI 撰写，report-template.md:72-78）：无机器判据；只验 AC8 指定句是否存在。

## 6 给开发的建议

**全过、无问题。**

第 1 轮的 18 条建议与第 2 轮的 9 条分歧均已在 spec 处置（处置位置见 §8）；本轮未发现新的歧义、不可测点或缺失状态。

## 7 自检（本席清单）

### 7.1 本席清单（10 项）

| # | 条目 | 原文摘句 / 核对对象 | 判定 | 证据（文件:行） |
|---|---|---|---|---|
| 1 | 输入空间核对 | 「以及 `--items '<json>'` 或 `--items-file <path>` 二选一」 | hit | spec:51；rule-exec.mjs:712 |
| 2 | 状态与转移核对 | 「轮次 → v5（旧契约）→ 升版 → v6（新契约；跨轮分数不直接比较）」 | hit | spec:105；spec:106 |
| 3 | 失败面核对 | 「F1–F7」七行失败面表 | hit | spec:116-122 |
| 4 | 判据来源核对 | 「AC1–AC8」八行验收判据表 | hit | spec:128-135 |
| 5 | 确定性核对 | 「构造 legacy 0ms + 当前 2 份非零，p50 不被 0 拉平」 | hit | spec:130；rule-report.mjs:474-485 |
| 6 | 回归资产核对 | 「既有测试全过」+ 既有性能测试夹具 | hit | spec:131；rule-report.test.mjs:214-217 |
| 7 | 判别力核对 | 「其他规则的 `_baseline.json` 与 `rules/*.md` 必须字节不变」 | hit | spec:120；spec:154 |
| 8 | 盲点雷达核对 | R1 / R4 / R6 风险行 | hit | spec:150-157 |
| 9 | 覆盖账核对 | 覆盖总表 28 条 ↔ 8 条 AC + 7 条 F | hit | 本文件:71-102（§2 覆盖总表） |
| 10 | 出题分支覆盖核对 | 覆盖非空：覆盖总表 28 行（TC-01 至 TC-28） | hit | 本文件:71-102（§2 覆盖总表非空） |

### 7.2 一定会（5 行）

| # | 要求 | 结论 | 证据（文件:行） |
|---|---|---|---|
| 1 | 交付物正文｜依据充分（依据锚 ≥ 2，且来自 ≥ 2 个不同文件） | 通过：正文引用 spec 与 rule-exec.mjs / rule-report.mjs / wrap-answer.mjs / check-all.mjs / baseline.mjs 等多文件锚 | spec:51；rule-exec.mjs:712；rule-report.mjs:474-485；wrap-answer.mjs:20-34 |
| 2 | 交付物证据｜结论行各带依据锚 | 通过：每条用例「判据」行与 §1 结论行均带锚 | spec:130；rule-report.mjs:483 |
| 3 | 交付物正文｜术语有中文解释 | 通过：术语表 24 项，解释列非空 | 本文件:35-60（术语表）；spec:49-59 |
| 4 | 交付物正文｜无问题时写「全过、无问题」 | 全过、无问题（问题项为空，已写入 §6） | 本文件:407（§6）；spec:135 |
| 5 | 交付物附录｜无问题时写「全过、无问题」 | 全过、无问题（附录 §5 不测项为有意不测，非问题项；§6 已写该行） | 本文件:397-409（§5 + §6）；spec:122 |

### 7.3 越界记录

| 项 | 内容 |
|---|---|
| 越界处置动作 | 0 次 |
| 写入落点 | 仅本文件（spec 同目录） |
| 声明 | 未修改 spec、未写业务代码、未跑任何 shell 命令；只读检索（Read / Glob / Grep）与写本文件 |

## 8 互审收口

| 项 | 内容 |
|---|---|
| 实际轮数 | 2 |
| 终稿状态 | 28 条用例，覆盖 AC1–AC8 与 F1–F7；剩余分歧 0 |
| 剩余分歧 | 无 |

### 8.1 让步点（我方 3 条 / 对方 2 条）

**我方（SDET）让步点**

| # | 原主张 | 接受的理由与替代 |
|---|---|---|
| 1 | §10 要求 S2 全部走临时 root 夹具 | docgen 入口无 `--root`（cli.mjs:401-410）；接受 happy path 跑真实规则（spec:172），夹具只用于 S1 |
| 2 | 要求 `rules-apply` 增加 `--root` 后再端到端测失败即停 | 接受 `runChain` 单测 + 抛错 stub（spec:64），TC-11 不再注入真实文件故障 |
| 3 | 建议新增 dry-run 旗标承载快速验证 | 接受「只支持临时 `--root`」（spec:96），TC-28 只按这一路断言 |

**对方（主 agent）让步点**

| # | 让步点 | 落地位置 |
|---|---|---|
| 1 | 承认 AC8 的 §6.1 是 AI 手写段，改为「人工核对固定句 + v5 报告 sha256」 | spec:135 |
| 2 | 承认 S2 的 docgen 入口无 `--root`，失败即停改用 `runChain` 单测 + 抛错 stub | spec:64、spec:172 |

### 8.2 对方修改点（spec 已处置的 9 条）

| # | 分歧 | spec 处置位置 | 对应用例 |
|---|---|---|---|
| 1 | 夹具/`--root` 入口 | spec:169-174（§10，S1 夹具、S2 真实规则、runChain 单测） | TC-09、TC-10、TC-11、TC-12 |
| 2 | F5 判定粒度 | spec:120（每规则一份 `_baseline.json`，他规则字节不变） | TC-12 |
| 3 | `rules:apply` 缺参文案 | spec:63（固定串 `用法：npm run rules:apply -- <rule-id>`） | TC-13 |
| 4 | AC8 §6.1 不可脚本断言 | spec:135（改为人工核对固定句 + v5 报告 sha256） | TC-27 |
| 5 | AC7 落账位置 | spec:134（固定节 `## 实测（demo）`、行 `k=<值>`） | TC-26 |
| 6 | 快速验证入口 | spec:96（只支持临时 `--root`，无 dry-run） | TC-28、TC-23 |
| 7 | 夹具最小集缺 `leaves.json` | spec:171（`leaves.json` 由 matrix 生成，不作前置） | TC-01、TC-02、TC-03 ~ TC-08 |
| 8 | 两处文案未固定 | spec:77-78（固定串 `含 legacy 样本`、`p99 仅供参考`） | TC-15、TC-16、TC-17 |
| 9 | 双处报告文案漂移 | spec:79（同一格式化函数生成一次、两处引用同一变量） | TC-17 |

### 8.3 遗留依赖（不计分歧）

- plan **已创建**：`docs/superpowers/plans/2026-11-18-rule-eval-efficiency.md`；固定节 `## 实测（demo）` 与行形态 `k=<值>` 均已定义（见 plan 的 Task 7 Step 5，不引用行号以免后续漂移）。
- 仅保留一条依赖：**实测节待执行时回填**（TC-26 的计数与写入断言需在 demo 跑完后核对）。
