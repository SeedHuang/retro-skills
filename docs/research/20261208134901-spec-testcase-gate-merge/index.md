# 研究稿：spec-testcase-gate 与 designing-testcase-first 的合作面与合并影响

> **状态**：草稿（可执行结论均未落地）
> **创建**：2026-12-08 13:49:01
> **来源**：用户原话「我有个问题，spec-testcase-gate 和 `designing-testcase-first` 是不是可以合并，spec-test-gate 实际上就是 designing-testcase-first 的一部分」；后续「还有其他地方用 spec-testcase-gate 吗」「出一份研究报告」「designing 是更先进的部分，gate 中落后的设计不需要搬」「按 3 条上限更新结论和流程图」「按 C 方案更新结论和流程图」。
> **落点**：`docs/research/20261208134901-spec-testcase-gate-merge/index.md`
> **适用范围**：`d:\Seed\retro-skills` 工作区（全仓，排除 `node_modules`；不含仓外归档 `D:\Seed\bak_markdown`）
> **回答目标**：`spec-testcase-gate` 与 `designing-testcase-first` 现在如何分工与协作、现状怎么流转、哪些内容该并入、哪些应随归档丢弃、合并会牵动哪些面
> **数字取数命令**：`node -e "const m=require('./skilldependencies/manifest.json');console.log(m.skills.length, m.skills.includes('spec-testcase-gate'))"` → 首行 `16 true`；`rg -i -c "spec-testcase-gate" -g "!node_modules" -g "!docs/research/20261208134901-*" | Measure-Object -Line` → `98`（不含本稿）；`rg -n "议会" skills/spec-testcase-gate | Measure-Object -Line` → `5`
> **查无记录**：范围 `scripts/`；检索式 `rg -n "spec-testcase-gate" scripts`；结果 0 条。范围全仓（排除 `node_modules`）；检索式 `rg --files -g "check-plan*" -g "!node_modules"`；结果 0 条。

## 1 结论

1. **两者是「主流程 + 独立判据卡」的引用关系，不是调用关系**：`designing-testcase-first` 在协作面与 spec 模板里点名 gate，gate 反向划界「写 spec 内容走 designing」，两边都不调用对方内部文件（E-1、E-2、E-3、E-4）。
2. **gate 的内容按可搬性分三层**：11 条是 designing 缺或更弱的细则（命名、三方不等增量、外链、缺用例不得进 plan、落点白名单、降级、来源不豁免、留痕数字、触发时机、正反例、冲突裁决）；4 组与 designing 重复；其余属落后设计，不搬（E-31 至 E-50）。
3. **落后设计有明确判据**：阈值更宽且无出处（`>10`）、前提已变（指回 spec 节号、送议会）、历史包袱（2026-10-18 存量例外）、多造一套表单（六条编号 + 已核清单）、无实例的形态专条（spike / 目录形态）（E-33、E-35、E-36、E-37、E-44、E-46、E-49、E-50）。
4. **单行 TC 上限已裁为 `≤3`**：designing 正文现为 `≤3`；模板的 `≤10` 与 gate 两处（判据表 `≤10`、核对表 `>10 拆开`）都是待回收的旧值（用户 2026-12-08 裁定；E-16a、E-47、E-36、E-37）。
5. **活消费者只有 `designing-testcase-first` 一个技能**；其余命中是登记面、文档指南、冻结快照与历史记录（E-3、E-4、E-20、E-23、E-25、E-26、E-30）。
6. **合并可行，但不是「删一个目录」**：`skilldependencies/manifest.json` 与 `skills/` 目录有测试锁一一对应，删目录不同批改清单必红；技能指南还会连带 12–16 节的编号前移（E-23）。
7. **按仓内定级表，合并动作本身命中全量②**（改 `skilldependencies/manifest.json`），应走全量档 N=3，而不是轻量单技能正文（E-6）。
8. **触发面按 C 方案收口（用户 2026-12-08 裁）**：任何要进 plan 的 spec（含存量 spec 修订）都归 designing，按定级表落档，小改多半落轻量档（E-1、E-2、E-13、E-53）；文件头标「探索稿」的 spike / 探索稿不做绑定检查、不进 plan。不新造第四条流程，也不为 0 实例的形态专条付成本（E-49）。
9. 用户点名要的「改造后流程 + 改动清单」不是本稿结论，见附录 B，全部标「未落地」。

## 2 问题与背景

触发顺序：先问「两个技能能不能合并」，再问「除了自己还有谁在用 gate」，最后要求把合作关系、现状流程、改造后流程与改动面写成研究稿。用户随后确认合并方向：`designing-testcase-first` 是更先进的一方，只搬 gate 中 designing 缺的、仍成立的部分，落后的设计不搬；本稿按此方向逐条筛选。后续两项裁定：单行 TC 上限按 `≤3`；触发面按 C 方案（进 plan 的 spec 都覆盖，探索稿豁免）。

已有事实基线：本仓 `skills/` 注册 16 个技能，manifest 同时列出 `designing-testcase-first` 与 `spec-testcase-gate`（E-29）；全仓 98 个文件命中 `spec-testcase-gate`（不含本稿），其中绝大多数在 `docs/` 的历史件里（E-30）。2026-12-08 起评审主线由 `light-review-panel` 承接，`dev-workflow` 已整体归档（E-17b、E-9）。因此「合并」不是纯文本动作，而是同时动到技能正文、依赖登记、技能指南与测试锁的一次结构变更——这正是现在值得研究的原因。

## 3 证据与对比

### 3.1 现状分工与引用面

| 项 | 事实 | 出处 |
|---|---|---|
| E-1 gate 的自我定位 | 「Do not use for 写 spec 内容本身（走 designing-testcase-first）」 | `skills/spec-testcase-gate/SKILL.md:3` 原文含 `写 spec 内容本身（走 designing-testcase-first）` |
| E-2 designing 的自我定位 | 「把一个已定稿 PRD 落成 testcase → spec → plan 的前置设计」 | `skills/designing-testcase-first/SKILL.md:3` 原文含 `已定稿 PRD 落成「testcase → spec → plan」的前置设计` |
| E-3 designing 引用 gate | 协作面表单独列一行，判据归对方 | `skills/designing-testcase-first/SKILL.md:29` 原文含 `testcase 命名与六条绑定判据` |
| E-4 spec 模板引用 gate | 命名规则不写在本技能，指向 gate 判据 1 | `skills/designing-testcase-first/assets/spec-template.md:5` 原文含 "命名按 \`spec-testcase-gate\` 判据 1" |
| E-5 designing 内部指针清单 | 5 条指针里没有 gate 的判据正文，只有 tiers / spec-patch / 两个模板 | `skills/designing-testcase-first/SKILL.md:16-20` 原文含 `三档定义、定级规则、N 值与每档放行判据` |

### 3.2 现状工作流程（designing 主线 + gate 的插点）

| 步 | 动作 | 谁做 | 出处 |
|---|---|---|---|
| 1 | 上游 PRD 定稿后才进本技能 | `writing-prd` → 本技能 | E-2、`skills/designing-testcase-first/SKILL.md:30` 原文含 `上游：PRD 定稿后才进本技能` |
| 2 | 定级（全量 / 标准 / 轻量）并定 N（3/2/1），档位与 N 同时写进 testcase 与 spec 头部 | 主 agent | E-6、E-7 |
| 3 | 由 `senior-sdet` 在全新上下文写 testcase（五要素、负例 + 边界 ≥ 正例、覆盖总表、独立性声明） | 独立编写者 | E-11（判据 2、3）、`skills/designing-testcase-first/references/tiers.md:39` 原文含 `五要素（覆盖 / 前置 / 步骤 / 预期 / 判据）` |
| 4 | 出 spec：全量走 `brainstorming` 再追加技术方案与承接表，标准 / 轻量本技能写最小 spec | 本技能 + 上游技能 | `skills/designing-testcase-first/SKILL.md:27` 原文含 `全量档出 spec / plan 时调用` |
| 5 | 填 S 条款表（S 编号 / 条款 / TC / 落点）与 R 承接表 | 本技能 | `skills/designing-testcase-first/assets/spec-template.md:34` 原文 `\| S 编号 \| 条款（施工要求，一条一句） \| TC \| 落点 \|` |
| 6 | 门 1 覆盖闭合逐条对表（三档共用），对表结果与核对人写进送审说明 | 本技能 | E-8 |
| 7 | spec + testcase 作为一件交付物送 `light-review-panel`；gate 判据 5 要求在送审前成对 | 评审 | E-11（判据 5）、E-17b |
| 8 | 纠偏：P0 退回 `brainstorming` 重做；P1/P2 原地补丁；始终同一份文件，不建 `-v2` | 本技能 | E-10 |
| 9 | plan 侧认领闭合：TC 全集 − plan 附录 A 认领集 = ∅，人工对表 | `writing-plans` + 对表人 | E-9 |
| 10 | gate 的独立触发：写 / 改 spec 时、送审前、进 plan 前、评审发现无 testcase 时打回 | 任何人写 spec | E-13 |

### 3.3 判据重叠对照（gate 六条 vs designing 已有条款）

| gate 判据 | designing 侧对应 | 结论 |
|---|---|---|
| 1 文件存在与命名 | 仅 `spec-template.md:5` 一句指向 | 无本地副本，gate 是唯一出处（E-4、E-11） |
| 2 编写者独立 | `tiers.md:39` 要求「编写者 / 独立性声明」；`SKILL.md:26` 指定 `senior-sdet` | 部分重叠：「独立性声明」已有，三方不等为增量，按增量搬（E-7、E-11） |
| 3 用例合格 | `tiers.md:39` 五要素 + 负例比例 + 覆盖总表 | 已重叠，且覆盖面判据措辞不同：gate 写「指回 spec 节号或 R 编号」，tiers 写「指回 R」 |
| 4 spec 外链 | designing 无对应条款 | gate 独有（E-11） |
| 5 一起送审 | `SKILL.md:28` 送 `light-review-panel` | 已重叠但对象名不一致（E-17a、E-17b） |
| 6 覆盖闭合 | `SKILL.md:50-62` 门 1 五条 + `tiers.md:29` 门 1 段 | 同一判据 4 份写法（E-8、E-11、E-12、E-52） |

判据 6 的核对项在 gate 侧被展开成 9 行（漏设计 / 凭空 / 写实 / 超载 / 落点 / 指向 / 幽灵 / 单边 / 交付期落地），带落点白名单与「TC 标题层级 2–6 个井号都认」（E-12）；designing 侧只有五条加一句区间禁令（E-52）。**核对颗粒度不一致**。

### 3.4 已发生的漂移

| # | 漂移 | 事实 A | 事实 B |
|---|---|---|---|
| E-16a | 单行 TC 上限 | designing 正文写「每行 S 挂 TC 且单行 ≤3 条」——`skills/designing-testcase-first/SKILL.md:56` | designing 模板写「单行挂 TC 不超过 10 条」——`skills/designing-testcase-first/assets/spec-template.md:30`（gate 两处同为 10：`gate.md:14`、`:23`） |
| E-17a | 送审对象 | gate 写「作为一件交付物送议会；缺 testcase 不得送议会」——`skills/spec-testcase-gate/references/gate.md:13` | designing 写「spec 与 testcase 作为一件交付物送审」并指向 `light-review-panel`——`skills/designing-testcase-first/SKILL.md:28` |
| E-17b | 术语已切换 | 指南写明「2026-12-08 起由 light-review-panel 承接」——`docs/guide/skills/README.md:64` 原文含 `light-review-panel` | gate 全目录仍有 5 行「议会」（见头部取数命令） |
| E-18 | 机械兜底已不存在 | designing 写「由 check-plan.mjs map 机械兜底」——`skills/designing-testcase-first/SKILL.md:62` 原文含 `check-plan.mjs` | tiers 写「已随 dev-workflow 于 2026-12-08 归档到仓外」——`skills/designing-testcase-first/references/tiers.md:31` 原文含 `归档到仓外`；实查 `check-plan*` 0 个文件 |
| E-19 | 骨架指针漏 S 表 | 指针列「头部含设计档与 N、R → testcase 承接表、技术方案、验收判据、check 使用点表、修订记录」——`skills/designing-testcase-first/SKILL.md:19` 原文含 `check 使用点表、修订记录` | 模板实有「2.1 S 条款表」——`skills/designing-testcase-first/assets/spec-template.md:21` |

E-18 与 `check-plan*` 0 命中互相印证：`SKILL.md:62` 是一句指向已归档件的陈述。漂移的共同成因是同一判据有多份手抄副本（推断）。单行 TC 上限已于 2026-12-08 由用户裁定统一为 `≤3`；模板与 gate 的 `10` 作为待回收旧值（E-16a、E-47、E-36）。

### 3.5 搬 / 不搬筛选

**搬（11 条，designing 缺或更弱）**

| # | 内容 | 出处 |
|---|---|---|
| 1 | 命名 `<spec 名>-testcase.md` | E-31 |
| 2 | 编写者 ≠ spec 作者 ≠ 施工者（只搬增量；「编写者 / 独立性声明」仍留 `tiers.md:39`） | E-32 |
| 3 | spec 测试节只外链用例文件，不内联 | E-34 |
| 4 | 缺 testcase 不得送审、不得进 plan（送审对象改写为 `light-review-panel`） | E-35 |
| 5 | 落点白名单，不得指向 specs 自身 | E-38 |
| 6 | 无子代理环境只能出草稿，不得定稿 | E-40 |
| 7 | 来源不豁免（子代理 / 脚本 / 模板 / AI 生成同样要过） | E-42 |
| 8 | 留痕写数字（差集 0、TC n 条、S m 行），不写「已核」 | E-39 |
| 9 | 四类插点（写改 spec、送审前、进 plan 前、评审打回），随触发面覆盖要进 plan 的 spec（含存量修订） | E-45 |
| 10 | 正例 / 反例（「议会」表述改写） | E-41 |
| 11 | 冲突裁决（先 spec 后补测试 / 快速交付 / 作者顺手写） | E-43 |

**不搬：与 designing 重复（4 组）**

| 内容 | 出处 |
|---|---|
| 判据 1 的「文件存在」——每档产物已列 testcase | E-7 |
| 判据 3 的五要素、负例与边界 ≥ 正例、覆盖总表 | E-48 |
| 判据 6 的四方向差集、条款非空、单边、交付期去掉「待建」 | E-8 |
| 判据 6 的列序固定 | E-51 |

**不搬：落后设计（6 条）**

| 内容 | 为什么落后 | 出处 |
|---|---|---|
| 单行 `10 条` 阈值 | 无出处；designing 正文已是 `≤3`，搬 10 等于放宽，且模板已写 10 需回收（2026-12-08 已裁取 `≤3`） | E-36、E-37、E-16a、E-47 |
| 覆盖总表「指回 spec 节号」 | testcase 先写、spec 后写，写用例时节号还不存在 | E-33、E-2 |
| 「六条判据」独立编号 + 「六条判据已核清单」 | designing 已有产物判据、门 1、送审说明，再引入即多一套表单 | E-50 |
| 2026-10-18 存量例外 | gate 生效当天的历史豁免；designing 没有存量包袱 | E-44 |
| 「送议会」「议会开卷清单」 | 议会已于 2026-12-08 停用，由 `light-review-panel` 承接 | E-35、E-17b |
| spike 类 / 目录形态专门条款 | 当前 specs 目录既无目录形态也无 spike 文件，先按文件形态写 | E-46、E-49 |

### 3.6 消费面与登记面

| 面 | 命中 | 性质 | 出处 |
|---|---|---|---|
| E-20 登记面 | `manifest.json` 的 skills 数组 + 同名依赖件 | 删技能必须同批删两处 | `skilldependencies/manifest.json:3`、`skilldependencies/spec-testcase-gate.json:3` |
| E-21 测试锁 | 两处断言 manifest 与 `skills/` 目录集合相等 | 代码不用改，但不同批必红 | `skilldependencies/test/validate.test.mjs:42` 原文 `assert.deepEqual([...m.skills].sort(), dirs)`；`src/docgen/builders/agents/test/dev-workflow-registry.test.ts:37` 原文 `manifest 与 skills/ 必须一一对应` |
| E-22 机械门 | `npm run check` 内调 `scs check skills --manifest ...` | 由 manifest 驱动，无需改代码 | `scripts/check-all.mjs:414` 原文 `scs check skills --root . --manifest skilldependencies/manifest.json` |
| E-23 技能指南 | 结构图、套系表、两张依赖表、第 11 节共 5 处引用；12–16 节按序号排列 | 删节会触发编号前移 | `docs/guide/skills/README.md:18`、`:64`、`:80`、`:94`、`:175` 原文 `### 11. spec-testcase-gate — spec 与 testcase 绑定` |
| E-24 规则承接台账 | 记录规则 `spec-testcase-gate` 已承接为独立技能 | 属活文档，需改指 | `docs/guide/rules/README.md:25` 原文 `已承接（2026-11-08）→ skills/spec-testcase-gate/` |
| E-25 冻结夹具 | `dev-workflow-mainline.md` 的归档快照，目录纪律为只增不改 | 不改 | `docs/testRefFiles/README.md:15` 原文 `本目录的文件只增不改` |
| E-26 冻结答案键 | rule-eval 答案键已过期仍冻结 | 不改 | `docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md:73` 原文 `不更新 data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json 的答案键（已过期快照，A16）` |
| E-27 无脚本消费 | `scripts/` 0 命中 | 合并无脚本连带 | 见头部「查无记录」 |
| E-30 历史文档 | 98 个文件命中，绝大多数在 `docs/` 的 spec / plan / handoff / report / PRD | 追溯记录，不改 | 见头部「数字取数命令」 |

### 3.7 合并的可行性证据

- 两边都是纯文档技能，声明「无外部依赖，不调用脚本、不调用仓库命令」（E-1、E-2 所在 SKILL.md 的「依赖」节，原文含 `纯文档技能`）。
- gate 的判据正文只有两个文件（`SKILL.md` 与 `references/gate.md`），迁移面小；难点全在登记面与指南（E-20 至 E-24）。
- 合并的定级后果：改 manifest 命中「改公共契约」的全量触发（E-6）。

## 4 经验与踩坑

| # | 坑 / 失败模式 | 怎么被发现 | 代价 | 经验结论 |
|---|---|---|---|---|
| 1 | 同一判据手抄多份（门 1 在 4 处各写一遍） | 本次逐文件对照：`SKILL.md:50-62`、`tiers.md:29`、gate `SKILL.md:23`、`gate.md:14` 表述不一致 | 阅读者要自己判断哪份为准；改一处必然漏其他 | 判据只留一个正文源，其余位置只放链接与差集结论（E-8、E-11、E-12） |
| 2 | 阈值类判据没有单一出处会静默分叉 | 对照 `SKILL.md:56` 的 `≤3` 与模板 `spec-template.md:30` 的 `≤10`，同一技能内部即不一致；gate 两处（`≤10` 与 `>10 拆开`）同值 | 同一个 spec 按正文与模板两处判据会得到「过 / 不过」两种结论 | 阈值必须带出处与判定命令，不能只写数字（E-16a、E-47、E-36、E-37） |
| 3 | 流程载体退役后，引用它的文本不会自动失效 | `SKILL.md:62` 仍写 `check-plan.mjs`，`tiers.md:31` 已宣告归档，实查 0 个文件 | 后续执行者按不存在的机制做对表，等于无门 | 退役件必须同批清引用；「机械兜底」要写成可跑命令或人工签字二选一（E-18、E-9、E-27） |
| 4 | 删技能被误当成删目录 | 两处测试把 manifest 与 `skills/` 目录锁成相等；指南按序号列节 | 只删目录 → `npm run check` 红；只删清单 → 测试红；指南留下空号 | 技能是「目录 + 依赖件 + manifest 条目 + 指南一节」四件套，删就四件一起动（E-20、E-21、E-22、E-23） |
| 5 | 冻结快照会被当成活引用 | 答案键里仍写「16 个技能」；夹具仍写 gate 规则名 | 若按「全仓 0 命中」做验收会误判 | 冻结件在验收口径里要显式排除，且排除范围要写进判据（E-25、E-26、E-30） |

## 5 结论的边界与未验证

| 类型 | 内容 | 依据 / 可证伪条件 | 何时复核 |
|---|---|---|---|
| 边界 | 结论只覆盖本仓 `d:\Seed\retro-skills` 工作区；仓外安装副本（如 agent-assets-sync 的 skills 目录）未查 | 检索范围见头部 | 合并落地前 |
| 边界 | gate 的适用范围是 `docs/superpowers/specs/` 下的 spec（含 spike 与目录形态）；本稿未统计其他目录下的 spec 使用情况 | `skills/spec-testcase-gate/references/gate.md:3` 原文 `范围：docs/superpowers/specs/ 下的 spec，含 spike 类与目录形态` | 合并方案定稿前 |
| 边界 | 「判据 6 四份写法」只统计技能正文与 references；未统计历史 spec 中的转抄 | E-8、E-11、E-12、E-52 | 合并施工时 |
| 假设 | 合并后若在 designing 的 references 内只留一份门 1 定义，漂移会停止 | 可证伪：合并后再出现第二处门 1 阈值定义即为假 | 合并后首个 spec 送审时 |
| 假设 | 搬入的 11 条细则与现有门 1、tiers 的独立性声明不产生新的重复定义 | 可证伪：合并后出现第二条门 1、第二处阈值定义，或 `binding-check.md` 重抄「编写者 / 独立性声明」即为假 | 合并后首个 spec 送审时 |
| 边界 | 触发面按 C 方案：任何要进 plan 的 spec（含存量修订）都走本流程；文件头标「探索稿」的 spike 不做绑定检查、不进 plan | 用户 2026-12-08 裁定（见头部来源）；轻量档定义 E-53 | PRD 起草时 |
| 未验证 | 本仓当前 spike 与目录形态 spec 均为 0 个实例；未来是否出现、是否需要恢复专门条款 | E-49；出现 1 个即需恢复该条 | 下次新增 spec 时 |
| 边界 | 单行 TC 上限已裁为 `≤3`（用户 2026-12-08）；模板与 gate 的 `10` 为待回收旧值 | E-16a、E-47、E-36 | 合并施工时 |
| 边界 | 本稿只评估「gate 并入 designing」这一方案的影响面，不做「保留独立技能」「只搬部分条款」的选型对照；选型归 PRD / spec | 用户 2026-12-08 口径（见头部来源） | PRD 起草时 |

## 附录 A 证据账

| 编号 | 证据 | 出处 |
|---|---|---|
| E-1 | gate 划界：写 spec 内容走 designing | `skills/spec-testcase-gate/SKILL.md:3` 原文含 `写 spec 内容本身（走 designing-testcase-first）` |
| E-2 | designing 定位为已定稿 PRD 的三档前置设计 | `skills/designing-testcase-first/SKILL.md:3` 原文含 `已定稿 PRD 落成「testcase → spec → plan」的前置设计` |
| E-3 | designing 协作面引用 gate | `skills/designing-testcase-first/SKILL.md:29` 原文含 `testcase 命名与六条绑定判据` |
| E-4 | spec 模板把命名指向 gate 判据 1 | `skills/designing-testcase-first/assets/spec-template.md:5` 原文含 "命名按 \`spec-testcase-gate\` 判据 1" |
| E-5 | designing 指针清单不含 gate 判据正文 | `skills/designing-testcase-first/SKILL.md:16-20` |
| E-6 | 改 manifest 命中全量② | `skills/designing-testcase-first/references/tiers.md:10` 原文含 `skilldependencies/manifest.json` |
| E-7 | 每档产物与放行判据 | `skills/designing-testcase-first/references/tiers.md:25-27` |
| E-8 | 门 1 三档共用 | `skills/designing-testcase-first/references/tiers.md:29` 原文含 `四个方向对完，差集非空即红` |
| E-9 | plan 认领闭合改为人工对表，check-plan 已归档 | `skills/designing-testcase-first/references/tiers.md:31` 原文含 `归档到仓外` |
| E-10 | 纠偏分级与同一文件约束 | `skills/designing-testcase-first/references/spec-patch.md:16-19` |
| E-11 | gate 六条判据 | `skills/spec-testcase-gate/SKILL.md:14-23` |
| E-12 | 判据 6 的 9 行核对项（表体） | `skills/spec-testcase-gate/references/gate.md:18-28` |
| E-13 | gate 触发时机 | `skills/spec-testcase-gate/references/gate.md:55-60` 原文含 `把 spec 送议会之前` |
| E-16a | designing 单行 TC 上限 ≤3 | `skills/designing-testcase-first/SKILL.md:56` 原文含 `单行 ≤3 条` |
| E-17a | gate 送审对象写「议会」 | `skills/spec-testcase-gate/references/gate.md:13` 原文含 `送议会` |
| E-17b | 评审主线已由 light-review-panel 承接 | `docs/guide/skills/README.md:64` 原文含 `light-review-panel` |
| E-18 | designing 仍写 check-plan.mjs 机械兜底 | `skills/designing-testcase-first/SKILL.md:62` 原文含 `check-plan.mjs` |
| E-19 | 骨架指针漏 S 条款表 | `skills/designing-testcase-first/SKILL.md:19` 原文含 `R → testcase 承接表、技术方案、验收判据、check 使用点表、修订记录` |
| E-20 | 登记面两件 | `skilldependencies/manifest.json:3`、`skilldependencies/spec-testcase-gate.json:3` |
| E-21 | 测试锁 manifest ↔ 目录 | `skilldependencies/test/validate.test.mjs:42` 原文 `assert.deepEqual([...m.skills].sort(), dirs)` |
| E-22 | check 内调 scs 技能守卫 | `scripts/check-all.mjs:414` 原文 `scs check skills --root . --manifest skilldependencies/manifest.json` |
| E-23 | 技能指南 5 处引用与第 11 节 | `docs/guide/skills/README.md:18`、`:64`、`:80`、`:94`、`:175` 原文含 `spec 与 testcase 绑定` |
| E-24 | 规则承接台账 | `docs/guide/rules/README.md:25` 原文含 `已承接（2026-11-08）` |
| E-25 | 夹具目录只增不改 | `docs/testRefFiles/README.md:15` 原文含 `只增不改` |
| E-26 | 答案键冻结先例 | `docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md:73` |
| E-27 | scripts 无命中 | 命令 `rg -n "spec-testcase-gate" scripts`，0 条 |
| E-28 | check-plan 文件不存在 | 命令 `rg --files -g "check-plan*" -g "!node_modules"`，0 条 |
| E-29 | manifest 技能总数 16 且含 gate | 命令 `node -e "...console.log(m.skills.length, ...)"`，首行 `16 true` |
| E-30 | 全仓命中 98 个文件（不含本稿） | 命令 `rg -i -c "spec-testcase-gate" -g "!node_modules" -g "!docs/research/20261208134901-*" \| Measure-Object -Line`，输出 `98` |
| E-31 | 命名规则：`<spec 名>-testcase.md`，目录形态用 `testcase.md` | `skills/spec-testcase-gate/references/gate.md:9` 原文含 `文件名 = spec 去掉` |
| E-32 | 三方不等：编写者 ≠ spec 作者 ≠ 施工者 | `skills/spec-testcase-gate/references/gate.md:10` 原文含 `编写者 ≠ spec 作者 ≠ 施工者` |
| E-33 | 覆盖总表可指回「spec 节号或 R 编号」 | `skills/spec-testcase-gate/references/gate.md:11` 原文含 `指回 spec 节号或 R 编号` |
| E-34 | spec 测试节只外链、不内联用例 | `skills/spec-testcase-gate/references/gate.md:12` 原文含 `不内联用例` |
| E-35 | 缺 testcase 不得送议会、不得进 plan | `skills/spec-testcase-gate/references/gate.md:13` 原文含 `缺 testcase 不得送议会、不得进 plan` |
| E-36 | 判据 6 形式项含「单行 ≤10 条 TC」 | `skills/spec-testcase-gate/references/gate.md:14` 原文含 `单行 ≤10 条 TC` |
| E-37 | 超载判据：单行 > 10 应拆开 | `skills/spec-testcase-gate/references/gate.md:23` 原文含 `单行引用 TC 数 > 10 应拆开` |
| E-38 | 落点白名单与「不得指向 specs 自身」 | `skills/spec-testcase-gate/references/gate.md:25` 原文含 `或本 pair 自身` |
| E-39 | 对表结果写数字、不写「已核」 | `skills/spec-testcase-gate/references/gate.md:30` 原文含 `不写「已核」` |
| E-40 | 无子代理只能出草稿、不得定稿 | `skills/spec-testcase-gate/references/gate.md:34` 原文含 `不得定稿` |
| E-41 | 正例 / 反例 | `skills/spec-testcase-gate/references/gate.md:38-41` |
| E-42 | 来源不豁免 | `skills/spec-testcase-gate/references/gate.md:45` 原文含 `来源不豁免` |
| E-43 | 冲突裁决：以本节为准 | `skills/spec-testcase-gate/references/gate.md:47-49` |
| E-44 | 例外：2026-10-18 前存量不追溯 | `skills/spec-testcase-gate/references/gate.md:53` 原文含 `2026-10-18 之前已定稿的存量 spec 不追溯` |
| E-45 | 四类触发时机 | `skills/spec-testcase-gate/references/gate.md:55-60` |
| E-46 | gate 范围含 spike 类与目录形态 | `skills/spec-testcase-gate/references/gate.md:3` 原文含 `含 spike 类与目录形态` |
| E-47 | designing 模板写「单行挂 TC 不超过 10 条」 | `skills/designing-testcase-first/assets/spec-template.md:30` 原文含 `单行挂 TC 不超过 10 条` |
| E-48 | tiers 的 testcase 必备项：五要素 / 负例比例 / 覆盖总表 | `skills/designing-testcase-first/references/tiers.md:39` |
| E-49 | 当前无目录形态 spec、无 spike 文件 | 命令 `Get-ChildItem docs/superpowers/specs -Directory` 与 `-Filter *spike*`，均为 0 条 |
| E-50 | 「六条判据」独立编号与「六条判据已核清单」 | `skills/spec-testcase-gate/SKILL.md:14-23`、`:29` 原文含 `六条判据已核清单` |
| E-51 | S 表列序已固定 | `skills/designing-testcase-first/assets/spec-template.md:34` 原文 `\| S 编号 \| 条款（施工要求，一条一句） \| TC \| 落点 \|` |
| E-52 | designing 门 1 五条 | `skills/designing-testcase-first/SKILL.md:54-58` 原文含 `单行 ≤3 条` |
| E-53 | 轻量档定义：单文件 / 单文档 / 单技能正文，无接口、无数据、无测试变更 | `skills/designing-testcase-first/references/tiers.md:12` 原文含 `单文件 / 单文档 / 单技能正文` |

> E-14、E-15、E-16b 与 E-40、E-44、E-37 同源（同一行原文），已合并，不重复列。

## 附录 B 拟议改造（未落地，非本稿结论）

> 本节是用户点名要的「改造后流程 + 改动清单」，属落地方案，归 PRD / spec；此处只做影响面清单化，全部标「未落地」。

### B.1 拟议流程（未落地）

> 合并方向按用户 2026-12-08 口径：**`spec-testcase-gate` 并入 `designing-testcase-first`**，不反向拆出新技能。本附录只评估该方案的改动面，不做「保留独立技能 / 只搬部分条款」的选型对照（见 §5）。

```mermaid
flowchart TD
    A["PRD 定稿<br/>writing-prd（上游）"] --> B["定级：全量 / 标准 / 轻量<br/>N = 3 / 2 / 1，写入 testcase 与 spec 头部"]
    B --> C["senior-sdet 全新上下文写 testcase<br/>五要素 / 负例与边界 ≥ 正例 / 覆盖总表 / 独立性声明"]
    C --> D["出 spec<br/>头部（设计档 · N · 来源 PRD · Testcase）<br/>R 承接表 · S 条款表 · 技术方案 · 验收判据 · check 使用点表"]
    D --> E{"绑定核对<br/>只并入 11 条细则，不再叫「六条判据」"}
    E --> E1["迁入细则（原 gate）<br/>命名 · 三方不等 · 外链 · 缺用例不得进 plan<br/>落点白名单 · 降级 · 来源不豁免 · 留痕数字<br/>正反例 · 冲突裁决 · 四类触发"]
    E1 --> F["送 light-review-panel<br/>spec + testcase 作为一件交付物"]
    F --> G{"评审结论"}
    G -->|P0| H["退回 brainstorming 重做<br/>同一份 spec，头部记退回重做"]
    H --> D
    G -->|P1 / P2| I["原地补丁 + 修订记录<br/>不新建 -v2"]
    I --> F
    G -->|通过| J["plan：TC 全集被 Task 认领<br/>附录 A 第二列 = 验收命令"]
    J --> K["放行 / 交付"]

    T["触发面（C 方案，已裁）<br/>任何要进 plan 的 spec（含存量修订）都走本流程<br/>「探索稿」免绑定、不进 plan"] -.-> E
    R["已裁：S 表单行 ≤3 条 TC（2026-12-08）"] -.-> D
    X["已筛除：与 designing 重复<br/>文件存在 · 五要素与负例比例<br/>四方向差集 · 列序固定"] -.->|不搬| E
    Y["已筛除：落后设计<br/>单行 >10 阈值 · 指回 spec 节号<br/>六条编号与已核清单 · 2026-10-18 例外<br/>议会表述 · spike 与目录形态专条"] -.->|不搬| E

    classDef upstream fill:#F5F5F5,stroke:#9E9E9E,color:#424242
    classDef designing fill:#E8F5E9,stroke:#2E7D32,color:#1B5E20
    classDef gate fill:#E3F2FD,stroke:#1565C0,color:#0D47A1
    classDef changed fill:#FFF3E0,stroke:#EF6C00,color:#E65100
    classDef dropped fill:#FFEBEE,stroke:#C62828,color:#B71C1C
    classDef decided fill:#EDE7F6,stroke:#5E35B1,color:#311B92
    class A upstream
    class B,C,D,H,I,J designing
    class E1 gate
    class E,F changed
    class X,Y dropped
    class R,T decided
```

图例：灰 = 上游；绿 = 原 `designing-testcase-first`；蓝 = 原 `spec-testcase-gate` 迁入；橙 = 合并时改写（术语、触发面）；紫 = 用户已裁口径；红 = 已筛除、不进流程。

**来源归属**

| 节点 / 内容 | 来自 | 合并动作 |
|---|---|---|
| PRD 定稿、定级与 N、每档产物与放行判据 | 原 designing（`references/tiers.md`） | 原样保留 |
| testcase 五要素、负例与边界 ≥ 正例、覆盖总表 | 原 designing（`tiers.md:39`） | 原样保留 |
| S 条款表、技术方案、验收判据、check 使用点表、修订记录 | 原 designing（`assets/spec-template.md`） | 原样保留 |
| 命名、三方不等（按增量）、外链、缺用例不得进 plan、落点白名单、降级、来源不豁免、留痕数字、正反例、冲突裁决（10 条） | 原 gate | 按 §3.5 的 11 条迁入；第 2 条只写增量，不重抄独立性声明；第 11 条触发插点单列下一行 |
| 四类触发插点 + 触发面 | 原 gate（`gate.md:55-60`）+ 用户 2026-12-08 C 方案裁定 | 任何要进 plan 的 spec 都走本流程；「探索稿」免绑定、不进 plan（见 §5） |
| 单行 TC 上限 | 用户 2026-12-08 裁定 `≤3`（E-16a） | 模板 `:30` 的 `10` 改 `3`；gate 的 `10` 不迁 |
| 「六条判据」编号 + 「六条判据已核清单」 | 原 gate（`SKILL.md:14-23`、`:29`） | 不搬（见 §3.5 落后清单） |
| `>10` 阈值、指回 spec 节号、2026-10-18 例外、议会表述、spike / 目录专条 | 原 gate | 不搬（见 §3.5 落后清单） |
| P0 退回重做、P1/P2 原地补丁、不建 `-v2` | 原 designing（`references/spec-patch.md`） | 原样保留 |
| plan 认领闭合（TC 全集 − 附录 A 认领 = ∅） | 原 designing（`tiers.md:31`） | 原样保留，修掉 `check-plan.mjs` 陈述 |

**流程规则**

1. 单一判据源：三档与产物判据留 `references/tiers.md`；11 条细则迁入 `references/binding-check.md`（新文件）；门 1 只在 `tiers.md` 定义一次，designing 正文只写「判据见 tiers」并给差集结论（依据 E-8、E-16a、E-36）。
2. 主流程不变：PRD 定稿 → 定级 N → `senior-sdet` 写 testcase → spec（含 S 表）→ 绑定核对（11 条 + 门 1 逐条对表）→ 送 `light-review-panel` → P0/P1 纠偏 → plan 认领闭合 → 放行（依据 E-7、E-10、E-11、E-12）。
3. 触发面按 C 方案：任何要进 plan 的 spec（含存量修订）都走本流程，按定级表落档；「探索稿」免绑定、不进 plan；不新造第四条流程（依据 E-13、E-45、E-53、E-49）。
4. 阈值已裁：统一 `≤3`（用户 2026-12-08）；模板 `:30` 的 `≤10` 改 3，gate 的 `10` 不迁（依据 E-16a、E-47、E-36）。
5. 术语：迁入文本中的「议会」统一改写为 `light-review-panel`（依据 E-17a、E-17b）。

### B.2 影响面清单（未落地）

| # | 位置 | 动作 | 成本归属 | 依据 |
|---|---|---|---|---|
| 1 | `skills/spec-testcase-gate/SKILL.md`、`skills/spec-testcase-gate/references/gate.md` | 只迁 §3.5 的 11 条细则到 `skills/designing-testcase-first/references/binding-check.md`（新文件，先建后删）；第 2 条按增量迁入（只写三方不等，不重抄独立性声明）；迁入行里的「议会」改写为 `light-review-panel`（`SKILL.md:22`、`gate.md:13`、`:38`、`:41`、`:58`）；六条编号与已核清单、`10` 阈值、指回 spec 节号、2026-10-18 例外、spike / 目录专条均不迁；未迁行随原目录删除 | 合并独有 | E-31 至 E-50、E-17a |
| 2 | `skills/spec-testcase-gate/` | 整目录删除；`skills/` 注册数 16 → 15 | 归档共用 | E-29 |
| 3 | `skills/designing-testcase-first/SKILL.md:29` | 删协作面该行，改为内部引用 | 合并独有 | E-3 |
| 4 | `skills/designing-testcase-first/SKILL.md:16-20` | 指针清单加「绑定检查 → references/binding-check.md」 | 合并独有 | E-5 |
| 5 | `skills/designing-testcase-first/SKILL.md:44-62`、`assets/spec-template.md:30` | 与 gate 判据 6 去重，门 1 只留一处定义与链接；模板 `:30` 的 `≤10` 改为 `3`，与正文一致（2026-12-08 已裁） | 既有缺陷 | E-8、E-16a、E-47 |
| 6 | `skills/designing-testcase-first/SKILL.md:62` | 修 `check-plan.mjs` 陈旧句（已归档，改人工对表） | 既有缺陷 | E-18、E-9、E-28 |
| 7 | `skills/designing-testcase-first/SKILL.md:19` | 指针补 S 条款表 | 既有缺陷 | E-19 |
| 8 | `skills/designing-testcase-first/assets/spec-template.md:5` | 命名规则改为本地定义，不再指向外部技能 | 合并独有 | E-4 |
| 9 | `skilldependencies/manifest.json:3` | 删 `"spec-testcase-gate"` | 归档共用 | E-20 |
| 10 | `skilldependencies/spec-testcase-gate.json` | 删文件 | 归档共用 | E-20 |
| 11 | `docs/guide/skills/README.md:18`、`:64`、`:80`、`:94`、`:175` | 图、套系表、两张依赖表、第 11 节删改；12–16 节标题编号前移 | 归档共用 | E-23 |
| 12 | `docs/guide/rules/README.md:25` | 承接记录改指 `designing-testcase-first` | 归档共用 | E-24 |
| 13 | `skills/designing-testcase-first/SKILL.md` 正文与首屏 | 加触发面与四类插点：任何要进 plan 的 spec（含存量修订）都走本流程，「探索稿」免绑定、不进 plan；正文与 description 同步（C 方案，2026-12-08 已裁） | 合并独有 | E-13、E-45、E-53 |

**约束项（不改，但必须与改动同批成立）**

| # | 位置 | 要求 | 依据 |
|---|---|---|---|
| 14 | `skilldependencies/test/validate.test.mjs:42`、`src/docgen/builders/agents/test/dev-workflow-registry.test.ts:37`、`scripts/check-all.mjs:414` | 代码不改；必须与第 9、10 项同批，否则测试与 `npm run check` 红 | E-21、E-22 |
| 15 | `docs/testRefFiles/dev-workflow-mainline.md`、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` | 不改（冻结件） | E-25、E-26 |
| 16 | `docs/` 下 98 个命中文件 | 不改（历史追溯记录） | E-30 |

**成本小结**：动手 13 项 = 合并独有 5 项（1、3、4、8、13）+ 归档共用 5 项（2、9、10、11、12）+ 既有缺陷 3 项（5、6、7）；另有 3 项约束不改。无论合并还是纯归档，登记面 5 项都要付；合并相对纯归档的增量是 5 项。

**定级**：改 `manifest.json` 命中全量②，按 N=3 走（E-6）。

**未兑现项**：无（原「不覆盖非三档 spec」已按 C 方案收口：进 plan 的 spec 覆盖，探索稿豁免）。
