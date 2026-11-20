# 交付审计表：rule 评测多模型支持（写前置设计阶段）

- 审计席：reviewer-audit（交付审计）
- 审计日期：2026-11-20
- 审计范围：`docs/superpowers/plans/2026-11-20-rule-eval-multi-model.md`（下称 plan）对 `docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md`（下称 spec）与 `docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design-testcase.md`（下称 testcase）的承接关系，及 `docs/superpowers/plans/current.json` 登记。代码未实现，属写前置设计阶段终局审计。
- 判据来源：任务指令六条（plan 承接 spec 条款 / 判据锚真实用例号 / 顺序依赖 / 互审一致性 / current.json 字段 / P0–P2 分级），按 parliament-ledger 交付审计表口径执行。
- 权限声明：本席只写本文件；未写 progress.md、未写 gate-record.md、未改任何脚本或三份主文件。越权清单：无（计数 0）。

## 一、审计轮次记录

### 第 1 轮（2026-11-20，终局轮）

| 项 | 内容 |
|---|---|
| 输入 | spec（154 行）、testcase（628 行，50 例）、plan（74 行，Step 0–5）、current.json（31 行，3 条计划登记）；只读抽查脚本现状 4 处 |
| 方法 | ① plan 逐子步骤 ↔ spec §3/§4.1–4.5/§5/§6 逐条对账；② plan 完成判据用例号 ↔ testcase §5 总表（50 行）逐个核对；③ 顺序依赖按「夹具先行 / 夹具验证先于真数据迁移 / 提交分组」复核；④ testcase §8 G1–G12 处理结果 ↔ spec 实际条款逐条比对；⑤ current.json 字段核对；⑥ 现状锚只读抽查 |
| 现状锚抽查（落点核对，5 处全中） | `.gitignore:28`（原文子串「tmp/」，testcase §0 引用属实）；`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json:3`（「"version": "v8"」，TC-MIG-01 的 v8 出处属实）；`scripts/rule-run.mjs:516`（白名单 `['record', 'judge', 'status']`，无 migrate，testcase §1 现状锚属实）；`scripts/rule-exec.mjs:1041`（白名单无 `status`，G3/TC-EXEC-12 现状锚属实）；`scripts/rule-run.mjs:505`（`requireFlags(flags, ['rule'])`，支撑 P1-03 判定） |
| 越界处置 | 无 |
| 本轮判定 | P0 清零；P1 三条；P2 四条。首轮不自行修 plan（按任务指令），全部问题标「待责任人处置」 |

### 第 2 轮（2026-11-20，复审）

| 项 | 内容 |
|---|---|
| 输入 | 计划作者申报处置 7 条（P1×3、P2×4）；plan 修订版（73 行，Step 0–5）、spec（未改）、testcase（§8 处理结果锚已校准）；第 1 轮审计表 |
| 方法 | ① 申报处置逐条与 plan / testcase 现文比对（不照单全收）；② P1-03 特别核对：4.3 前置重抓快照能否使 TC-MIG-03 判据成立（格式 / 排序 / 模型列来源三环节重放）；③ P2-03 五行处理结果锚逐一对照 spec 现行号；④ P2-02 四锚对照 spec 现行号；⑤ 复查修订有无引入新矛盾（顺序不变量 vs 4.3 前置只读快照：重抓系 Step 4.3 步骤内只读操作、不写盘，与「真数据目录只在 4.3 写一次」不冲突） |
| 锚点抽查（落点核对，8 组全中） | plan:6 改写后纪律句在文（「真数据目录只在 Step 4.3 被写一次…」）；plan:29「（F10，spec:126，TC-F10-01 绑本条）」↔ spec:126 F10 行相符；plan:20 三锚 ↔ spec:64 / 65 / 75 逐行相符；plan:41-44 四锚 ↔ spec:93 / 94 / 95 / 96-97 / 101 逐行相符；testcase:592 / 594 / 596 / 598 / 600 五处处理结果锚 ↔ spec:101 / 88+130 / 94 / 107+131 / 109+119 逐行相符；plan:51-53（migrate 收进 4.1、4.2 门 TC-MIG-01～08、4.3 前置重抓）三行均在文；plan:35 判据「TC-EXEC-01～14、TC-F10-01 全过」在文；plan:12 第二条命令已含 `--rule evidence-before-conclusion` |
| P1-03 特别核对 | 判据成立：TC-MIG-03 为排序后逐行字符串比对（testcase:382），要求数据源同格式；before 快照改由新代码在迁移前抓取——兼容读取不写盘（spec:67「读侧……行为与现在完全一致。写入一律新结构」），前后快照均为新五列格式（spec:78），模型列反推自 runIds（testcase:380 已写明可行性），迁移后字段自单值键原样搬入（spec:108）→ 逐行可比、same:true 可达；0.3 旧格式基线经 plan:12 重定位为「逐题状态语义对照物（对照 status 值，不对照整行格式）」，不再充当逐行比对对象，原矛盾解除；plan:12 第二条命令补 `--rule` 后可执行（rule-run.mjs:505 `requireFlags(flags, ['rule'])`，第 1 轮已核该行存在） |
| 越界处置 | 无（本轮本席只更新本审计表，未写其他文件） |
| 本轮判定 | 申报 7 条处置全部属实且有效：AUD-P1-01/02/03、AUD-P2-01/02/03/04 处置结论均更新为「已关闭（第 2 轮复审确认）」；未关闭计数 P0=0 / P1=0 / P2=0；未发现处置引入的新矛盾。轮际对账：A 节（A2/A4）与 B 节 plan 行保留第 1 轮原文措辞作历史留档，其「未关闭」状态由本轮记录及「五、结论」更新取代 |

## 二、A 节 过程闭环

| # | 项 | 判定 | 依据 |
|---|---|---|---|
| A1 | 终态对账 | hit | 四件交付物终态均已全文读入并逐条对账；plan 状态「进行中」（plan 文件为带复选框的未勾选清单）与 current.json:25「"status": "进行中"」一致。gate-record 核对：本次为写前置设计阶段、任务判据未含签字账转录项，记 na（原因：无 gate-record 输入，且本席禁写该件） |
| A2 | P0P1 清零 | P0 清零；P1 三条不清零 | P0：无（无指令自相矛盾致阻断、无引用不存在用例、无数据损坏顺序）。P1：AUD-P1-01/02/03，见问题清单 |
| A3 | 落点抽查 ≥3 | hit（5/5） | 见轮次记录「现状锚抽查」：.gitignore:28、execution/manifest.json:3、rule-run.mjs:516、rule-exec.mjs:1041、rule-run.mjs:505，全部行存在且原文与引用相符 |
| A4 | P2 三态齐 | hit | 四条 P2 均含 位置 / 问题 / 建议 / 处置结论（待责任人处置），无缺格 |
| A5 | 数字一致 | hit | testcase §5 总表 50 行，本席逐行复数：正 19 / 负 12 / 边界 19 = 50，与 testcase:547 计数行及 plan:3 头声明一致；G1–G12 = 12 条（testcase §8）；F1–F10 = 10 条（spec:117-126）；AC1–AC7 = 7 条（spec:130-136）；plan 完成判据绑定用例 49/50（缺 TC-F10-01，即 P1-02）；testcase §6 覆盖账 23 行无空行 |
| A6 | 升级项终裁 | 维持 P1，不升 P0 | AUD-P1-01 字面触及「plan 指令自相矛盾」（P0 类别），终裁不升级：正文步骤带序号且每步有完成判据，构成唯一可执行序；Step 0 自身清单（plan:10-12）无迁移指令，且 migrate 子命令 Step 4 才存在（plan:23），矛盾句不产生歧义操作、不导致数据损坏，未达「阻断实现」门槛。判据：P0 定义为「阻断实现」，本条只造成阅读误导 |

## 三、B 节 按完成判据逐交付物核对

| 交付物 | 完成判据核对 | 结果 | 证据 |
|---|---|---|---|
| spec（design.md） | 模块条款齐备可承接：§4.1 六条 / §4.2 八条（含 §4.2-7 status、§4.2-8 循环失败处置）/ §4.3 五条 / §4.4 一条 / §4.5 五条；F1–F10、AC1–AC7 编号连续无跳号；§0 术语 8 条中文解释非空；依据锚多源（spec 正文引 rule-run/rule-exec/rule-report/rule-clean/SKILL.md/manifest 等 ≥6 个文件） | pass（无打回项） | spec:73-111（模块条款）、spec:117-126（F 表）、spec:130-136（AC 表）、spec:8-15（术语表）、spec:19-26（背景依据锚） |
| testcase | 50 例齐且分型计数一致；每例判据带 spec 锚或现状锚；覆盖账无空行并显式写「全过、无问题」；§8 第 2 轮问题清零显式声明；§8 十二条修订与 spec 实条款实质一致（逐条比对见问题清单 P2-03 说明） | pass（带 P2-03：§8 处理结果锚漂移，实质一致） | testcase:547（计数）、testcase:577（覆盖账自检）、testcase:614（第 2 轮问题清零）、spec:63/74/78/83/88/89/94/101/107/109/119/131（十二条修订落款行，逐条核到原文） |
| plan | 步骤承接 spec 全部模块：§4.1→1.1–1.5（plan:18-22）、§4.2→2.1–2.6（plan:30-35）、§4.3/§4.4→3.1–3.4（plan:42-45）、§4.5→4.1（plan:52）、SKILL.md→5.1（plan:61）；完成判据绑定真实用例号 49/50；顺序安全：夹具先行（0.2，plan:11）→ 夹具全量验证（4.2，plan:53）→ 真数据迁移（4.3，plan:54）→ 分组提交（4.4，plan:55），两阶段提交 + git 兜底（plan:52/57） | pass with P1×3（须处置后再进实现；本轮不修 plan） | P1-01/02/03 见问题清单；P2-01/02/04 见问题清单 |
| current.json | 登记字段完整：id / title / status / plan / spec / testcse 六字段齐、status 取合法值「进行中」、三条路径均真实存在（本席已读三件） | pass | current.json:23-28（id/title/status/plan/spec/testcase 五行齐备） |

## 四、问题清单

| 问题编号 | 级别 | 位置 | 问题 | 建议 | 处置结论 |
|---|---|---|---|---|---|
| AUD-P1-01 | P1 | plan:6 | 计划头实施纪律句「Step 0 是不可回退顺序锚——先迁移存量，再改代码，避免「新代码 + 旧数据」与「旧代码 + 新数据」混态」与正文实际顺序矛盾：改代码在 Step 1–3（plan:16/28/40），真数据迁移在 Step 4.3（plan:54）。且该句声称要避免的「新代码 + 旧数据」混态恰是正文顺序在 Step 1–3 至 4.3 之间的实际状态；真正的保障是兼容读取（spec:67）＋夹具验证先行＋两阶段提交，纪律句未如实陈述。为何不升 P0：见 A6 终裁 | 改写为：「Step 0 的存量快照与夹具先于一切代码改动；真数据迁移在 Step 4.3，且必须在新代码经夹具全量验证（4.2）后执行；迁移前禁止对真数据跑 judge/record（兼容读取防读错，但写盘会原地升级 manifest）」 | 已关闭（第 2 轮复审确认：plan:6 改写为顺序不变量「真数据目录只在 Step 4.3 被写一次（migrate 提交阶段），此前所有改造与验证只落在 scripts 与 tmp 夹具——不存在混态窗口（Step 5.3 端到端演练也在夹具上做）」，与正文实际顺序 0.2 夹具 → Step 1–3 改 scripts → 4.2 夹具验证 → 4.3 真数据迁移逐段相符） |
| AUD-P1-02 | P1 | plan:36；testcase:544 | TC-F10-01（F10：拒收落账按模型圈定，spec:126）未被任何步骤完成判据锚定——Step 2 完成判据只写「TC-EXEC-01～14 全过」（plan:36），不含 §4.7 组；testcase §5 总表 50 例中仅此一例落空。F10 回归门失守：plan 无任何步骤要求实现该用例，AC7 全绿门（plan:62）只在测试已存在时才间接兜底 | Step 2 完成判据补「TC-F10-01 全过」（F10 属执行度 attempt 计数口径，归 Step 2） | 已关闭（第 2 轮复审确认：plan:29 已写「拒收落账口径不变、按模型圈定计数（F10，spec:126，TC-F10-01 绑本条）」、plan:35 Step 2 判据已改「TC-EXEC-01～14、TC-F10-01 全过」；spec:126 即 F10 行，50 例无落空） |
| AUD-P1-03 | P1 | plan:12；scripts/rule-run.mjs:505 | Step 0.3 基线与 TC-MIG-03 判据不匹配（双重缺陷）：（a）第二条命令 `node scripts/rule-run.mjs status` 缺 `--rule`，现状实现 `requireFlags(flags, ['rule'])` 必拦（rule-run.mjs:505），0.3 完成判据「两个基线文件存在」不可达成；（b）0.3 按「现状单值输出」（plan:12 原文）抓的是旧 4 列格式（rule-run.mjs:507 行格式无模型列），而 TC-MIG-03 判据是新旧快照排序后逐行字符串比对（testcase:382「same:JSON.stringify(x)===JSON.stringify(y)」）；实现后 status 新增模型列（spec:78 五列格式），旧格式基线与迁移后快照逐行必不相等 → same:false 误报 fail。0.3 又自述为「TC-MIG-03 的对照物」（plan:12），绑定关系自相冲突 | ① 0.3 第二条命令补 `--rule evidence-before-conclusion`；② 0.3 基线定位改为「逐题状态语义对照物」（对照 status 值而非整行），并在 Step 4.3 前置增加「用新代码对真数据重抓 TC-MIG-03 口径 before 快照」——迁移前旧单值 manifest 经兼容读取可正常输出且模型列反推自 runIds（testcase:380 已写明此可行性） | 已关闭（第 2 轮复审确认：plan:12 命令补 `--rule evidence-before-conclusion`、定位改「逐题状态语义对照物（对照 status 值，不对照整行格式）」、写明 4.3 前用新代码重抓；plan:53 前置落点真实；特别核对判据成立，推理见轮次记录第 2 轮「P1-03 特别核对」行） |
| AUD-P2-01 | P2 | plan:20、plan:33 | spec:64（statusCounts/understandingScore/executionScore 按模型派生，签名改单模型视图）、spec:65（skipped/nodes/stale 留顶层）、spec:75（record 落盘两级不动）未显式落为 Step 1/2 子步骤，仅靠完成判据 TC-S3-03/04、TC-RUN-05 间接兜底——门会拦，但步骤清单缺实现指引，实现者需自行从失败用例反查条款 | plan 1.3 补一句「分数按模型派生挂 models.<modelId>（spec:64）、顶层键保留（spec:65）、record 落盘不动（spec:75）」 | 已关闭（第 2 轮复审确认：plan:20 已补三处——statusCounts / understandingScore 按模型派生（spec:64）、skipped / nodes / stale 留顶层（spec:65）、record 落盘与 readRuns 不动（spec:75），三锚与 spec 原文逐行相符） |
| AUD-P2-02 | P2 | plan:42-45 | Step 3 四处 spec 锚漂移（按修订前行号书写，未随 spec:89 起 +1 漂移校准）：3.1 引 spec:92-93（§4.3-2 数据完整实为 spec:94）；3.2 引 spec:94（§4.3-3 token/性能过滤实为 spec:95）；3.3 引 spec:95-96（index.md 实为 spec:96、模板不改实为 spec:97）；3.4 引 spec:100（§4.4 裁键实为 spec:101）。四处内容描述均正确，仅行号漂移；实现者按锚查会读到相邻错误条款（如按 spec:108 查两阶段提交会读到 manifest 重写） | 四处锚 +1 校准为 93-94→94、94→95、95-96→96-97、100→101 | 已关闭（第 2 轮复审确认：plan:41-44 四处锚已校准——3.1 报告形态 spec:93 / 数据完整 spec:94、3.2 token/性能 spec:95、3.3 index.md 与模板 spec:96-97、3.4 裁键 spec:101，逐行与 spec 现文相符，不再读到位移条款） |
| AUD-P2-03 | P2 | testcase:592、594、596、598、600 | §8 五处「处理结果」spec 锚漂移（同 P2-02 根因：按修订前行号书写）：G2 引 spec:100（实 101）、G3 引 spec:129（实 130）、G4 引 spec:93（实 94）、G5 引 spec:106（实 107）、G6 引 spec:108（实 109）。与文件头「全部 `spec:N` 锚按当前 spec 行号重新校准」（testcase:4）声明不一致。§8 历史正文按「保留原文」约定可豁免，但处理结果行系修订后所写、应校准。实质一致性已逐条核过：G1–G12 十二条修订全部真实落款 spec 对应条款（spec:63/74/78/83/88/89/94/101/107/109/119/131），互审结论与 spec 现状对得上 | 五处处理结果行号 +1 校准 | 已关闭（第 2 轮复审确认：testcase:592 / 594 / 596 / 598 / 600 五处处理结果锚已校准——G2 spec:101、G3 spec:88+130、G4 spec:94、G5 spec:107+131、G6 spec:109 与 F3 spec:119，逐行与 spec 现行号相符；§8 历史原文引旧行号按「保留原文」约定豁免，testcase:587） |
| AUD-P2-04 | P2 | plan:23、plan:24 | Step 1.6 migrate 骨架「可与本步同提交」，但 Step 1 完成判据（plan:24）的 `node --test scripts/rule-run.test.mjs` 全绿不含 migrate 用例（TC-MIG-01～08 在 Step 4.2 才验）——骨架若带半成品行为不会被 Step 1 门拦，带病流入 Step 4 才暴露 | 1.6 注明「骨架提交须为纯子命令注册、无迁移行为」；或把 migrate 最小负例（未知参数 exit 2）纳入 Step 1 判据 | 已关闭（第 2 轮复审确认：plan 1.6 整条已删（Step 1 现为 1.1–1.5，plan:18-22），migrate 全部收进 Step 4.1（plan:51），由 4.2 TC-MIG-01～08 门（plan:52）先于 4.3 真数据迁移（plan:53）验证，「骨架带病流入」路径已消除） |

## 五、结论（第 2 轮复审后更新）

- **未关闭计数：P0 = 0 / P1 = 0 / P2 = 0**。第 1 轮全部打回项（P1×3、P2×4）经第 2 轮复审逐条确认关闭，问题清单处置结论均更新为「已关闭（第 2 轮复审确认）」。
- **P1 关闭依据**：①AUD-P1-01——plan:6 纪律句改写为顺序不变量「真数据目录只在 Step 4.3 被写一次（migrate 提交阶段），此前所有改造与验证只落在 scripts 与 tmp 夹具」，与正文实际顺序（0.2 夹具 → Step 1–3 改 scripts → 4.2 夹具验证 → 4.3 真数据迁移、5.3 演练在夹具）逐段相符；②AUD-P1-02——plan:29 已绑「（F10，spec:126，TC-F10-01 绑本条）」、plan:35 Step 2 判据补「TC-EXEC-01～14、TC-F10-01 全过」，spec:126 即 F10 行；③AUD-P1-03——plan:12 命令补 `--rule evidence-before-conclusion`、基线重定位为「逐题状态语义对照物」、写明 4.3 前用新代码重抓 before 快照，plan:53 前置落点真实，判据成立（推理见轮次记录第 2 轮「P1-03 特别核对」）。
- **P2 关闭依据**：①AUD-P2-01——plan:20 补 spec:64 / 65 / 75，三锚与 spec 原文逐行相符；②AUD-P2-02——plan:41-44 四处锚校准为 spec:93 / 94 / 95 / 96-97 / 101，逐行相符；③AUD-P2-03——testcase:592/594/596/598/600 五处处理结果锚校准为 spec:101 / 88+130 / 94 / 107+131 / 109+119，逐行相符（§8 历史原文引旧行号按「保留原文」约定豁免，testcase:587）；④AUD-P2-04——plan 1.6 整条删除（Step 1 现为 1.1–1.5，plan:18-22），migrate 全部收进 Step 4.1（plan:51）并由 4.2 TC-MIG-01～08 门（plan:52）先于真数据迁移（plan:53）验证。
- **P1-03 特别核对**：成立。before 快照改由新代码在迁移前抓取（兼容读取不写盘，spec:67）后，TC-MIG-03 排序逐行比对（testcase:382）的前后快照同为新五列格式（spec:78），模型列反推自 runIds（testcase:380）、迁移后字段原样搬入（spec:108），逐行可比可达 same:true；0.3 旧格式基线不再充当逐行比对对象（plan:12 重定位为语义对照物），原矛盾解除。
- **互审一致性**：testcase §8 G1–G12 十二条修订实质一致（第 1 轮已核）且处理结果锚已校准（第 2 轮逐行复核）。
- **current.json**：未改动，第 1 轮「登记字段完整、无问题」结论仍有效。
- **打回清单**：清零——plan / testcase / spec / current.json 均无未关闭项。
- **轮际对账**：第 1 轮 P0=0 / P1=3 / P2=4（全部「待责任人处置」）→ 第 2 轮复审 P0=0 / P1=0 / P2=0（全部「已关闭（第 2 轮复审确认）」）；未发现处置引入的新矛盾。
- 第 1 轮结论留档（时点值，已被上行取代）：P0 清零（步骤承接 spec 无致命漏项、用例号全部真实、顺序依赖成立）；P1 三条均为「实现会踩坑」级（纪律句矛盾 / TC-F10-01 无绑定 / 0.3 基线双重缺陷）；P2 四条为建议级（spec:64/65/75 未列步骤 / Step 3 四锚漂移 / §8 五锚漂移 / migrate 骨架无 Step 1 门）；首轮按任务指令不自行修 plan，仅出审计表。
