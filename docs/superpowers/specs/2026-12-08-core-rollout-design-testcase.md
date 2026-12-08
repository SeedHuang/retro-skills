# 可判层落地（core-rollout）—— 测试用例（testcase）

> **状态**：草案（待评审）
>
> **设计档**：**全量**；**N=3**（依据：本任务同时改 `src/docgen`、`scripts/`、`skills/`、`data/docgen/models` 多个位置 → 命中「全量①」；且改 `data/docgen/models/**` 并迁移 `output/**` → 命中「全量③」。锚：`skills/designing-testcase-first/references/tiers.md:10` 原文含 `① 同时动到 \`src/docgen\`、\`scripts\`、\`skills\`、\`data/docgen/models\` 里的多个位置` 与 `③ 改 \`data/docgen/models/**\` 或需要迁移 \`docs/**\` / \`output/**\``）
>
> **来源 PRD**：`docs/prd/20261208171501-core-rollout/index.md`（下文简称 **PRD**，行号均指该文件；定稿 2026-12-08 代签）
>
> **可选 research（只作补充，不作判据来源）**：`docs/research/20261206122747-json-schema-modeling-and-operators/index.md`（§1 的 19 条结论、§6 六项验证、§6.1 五条债）与同目录 `core-rollout-design.md`（六栏契约、检查器骨架、四门流程）
>
> **对应 spec**：`docs/superpowers/specs/2026-12-08-core-rollout-design.md`（与本文件同目录，命名 = spec 文件名去 `.md` 加 `-testcase.md`）；本文的用例集合、场景与条数不变，§7 的 P1 判据缺陷由 spec 承接，并只在「P1 验收口径」范围内回写本文件。
>
> **编写者**：senior-sdet。**独立性声明**：本文件由 senior-sdet 在全新上下文独立编写；未参与 PRD 写作、未参与研究稿写作、未参与本任务 spec 写作、未参与后续施工。**编写者 ≠ spec 作者 ≠ 施工者**三方不等成立；若后续 spec 或施工由本席承担，本文件即失效需另换编写者重写。
>
> **落点**：`docs/superpowers/specs/2026-12-08-core-rollout-design-testcase.md`（本席本次唯一写入文件）
>
> **适用范围**：仓库 `d:\Seed\retro-skills` 的跟踪树——`data/docgen/models/agents/jsons/`、`data/docgen/models/rules/jsons/`、`src/docgen/`、`scripts/common/checks/`、`output/agents|rules/`（生成物，gitignored）、`skills/{modeling-conventions,agent-modeling,rule-modeling}`、`docs/reports/`；**不含** `tmp/`（gitignored）作为交付物的部分、不含仓外技能安装副本
>
> **回答目标**：本期八批落地（B0、B0b、B1、B2、B3、B3b、B3c、B3d、B4、B5）与 PRD §5.2 的 V-1…V-22，能不能被逐条机械判出来；哪些判据在当前仓库形态下会「恒真」或「恒假」而失去判别力
>
> **未授权不查**：本席无命令权限（权限段「跑命令：不跑任何命令」），下文所有仓库读数均为 Read / Glob / Grep 的工具输出，**不是命令执行记录**；「复跑命令」列是交给审核方与施工方独立复算用的，不是本席的执行证据。本席未执行任何 git 写操作。

---

## 0 术语表（每个术语给中文解释）

| 术语 | 中文解释 |
|---|---|
| 可判层 | 让「一句话该装哪个字段、能不能被断言」变成可机械检查的层次：契约（装什么）+ 词表（允许哪些值）+ 检查器（谁来判）+ 失败码（判红叫什么） |
| 三原则 | ① 语义清晰（槽说得清装什么、能填什么、空值什么意思）② 意图可测（有正反例与失败码）③ 只存一份（同语义只有一个来源） |
| 契约卡 | 每个槽一张卡，固定六栏：语义 / 值域 / 必填空值 / 来源 / 失败码 / 正反例。本期共 9 份（agent 4 + rule 5） |
| 六栏 | 上面那六列的固定顺序；「缺栏 0」= 每张卡六列都有内容 |
| 归属三问 | 落槽前必答：它是内容 / 结构 / 显示？外部入参需要知道它吗？别处是否已存在（在则引用不复制）？ |
| 四码 | 归属检查器报的四个失败码：`STRUCT_FIELD_IN_DATA`（结构字段名进数据）/ `FORM_IMPL_IN_DATA`（标点、模板字面、布局枚举进数据）/ `CONTENT_NOT_ID`（内容不是 id/枚举/数字/引用）/ `DISPLAY_UNMARKED`（展示文本未标 `display`） |
| 旧六码 | `SLOT_UNREGISTERED` / `CONTENT_IN_CODE` / `RENDER_DRIFT` / `VALUE_NOT_IN_VOCAB` / `CONTRACT_MISSING` / `SOURCE_NOT_WHITELISTED`；与新四码**两套并存**，B1 要建别名表把两边对上 |
| 四个检查器 | `check-slots`（槽名与算子参数白名单）/ `check-contracts`（六栏齐 + 正反例可跑）/ `check-single-source`（三查：两处字节、内容在代码、跨席同义）/ `check-attribution`（归属四码）。落点 `scripts/common/checks/` |
| 门 G1–G4b | G1 语义清晰 / G2 意图可测 / G3 只存一份 / G4a 扫描 + G4b 冷读；四门同名同序，V 项按门挂账 |
| 回修上限 | 每门 2 轮，全链上限 = 门数 × 2；计数键 =（失败码, 席）；超限置 `escalated` 并阻断 |
| `pass_with_log` | G1 的一种结论：判据没拦但留下了新词清单，等人工入账；**不等于绿** |
| 词表入账 | 新增词必须在 `vocab-approvals.jsonl` 留记录（谁提议、谁批准、词 id、中文标签），未入账不得让 G1 变绿 |
| `TRIGGER_ID_UNREGISTERED` | 触发动作用了词表里没有的 id 的计数；本期目标从 11 降到 0 |
| `seat.dimension` | B2 新建/改名的字段：席的视角维度，值必须是 `shared.dimensions` 的键（不得自由文本） |
| `join` 枚举 | 连接符的语义枚举（`anyOf` 择一 / `list` 并列）；字形（`、`/`或`）由算子映射，模型不许写标点 |
| `doGap` | 一个把「布局」（空格数）写进数据的字段；B3b 把它归到算子后，产物少一个空格 |
| 零 diff | 迁移批（B2）的硬约束：数据字段大改，但重生成后的产物字节与改前完全一致 |
| 受控 diff | 改字节批（B3/B3b/B3c/B3d）的硬约束：差异必须被逐条列出并经评审账本签署 + 基线重签 |
| 基线重签 | 改字节后必须重新写 `_baseline.json` / `builders/baseline.json`，否则后续门会把「已批准的改动」判成漂移 |
| 冷读八问 | 只给契约 / 模型 / 算子的读者回答 8 个问题；答对 8/8 且**答题实例 id ≠ 判卷实例 id** 才算过 |
| 点名席 | V-9 换人复跑的对象席：按 §5.3 五条判据选出，不写死席名 |
| 判据失能 | 判据扫到 0 个对象、或对象被 gitignore 后恒空，仍报「通过」；此时「0」证明的是没扫到东西 |
| T0–T3 | 检查分级：T0 保存（三器，目标 <100ms）/ T1 提交前（含 single-source 单席，<500ms）/ T2 合并前（全量，<3s）/ T3 发布（全量 + 门禁 + 负例，<10s） |
| L1–L4 | `npm run check` 命令自己的成本档位；与 T0–T3 **不是同一套东西**，不得混用 |
| 负例对照 | 故意注入违规让检查器报红的一次演练；只在改检查器时跑 |
| `display` 标记 | 只给人看、不参与判定的文字（`seatPrefix` / `category` / `landingLabel`）显式标注，禁止任何判据读取它 |
| 反例不红 | 契约卡里写了「这是坏的」，但检查器没把它判红 —— 契约就成了摆设 |
| 断链 | SKILL.md 里指向的 `references/*.md` 文件不存在或路径解析不到 |
| 别名表 | 新四码与旧六码的对应表（B1 建），让 skill 里查一个码能查到两套命名 |
| 留出分 | 留 1–2 席不参与调参，用它检验白名单是不是样本内拟合 |

---

## 1 交付物声明（写入范围 / 越界处置 / 命令）

| # | 声明项 | 内容 |
|---|---|---|
| 1 | 本轮写入文件 | 只有 `docs/superpowers/specs/2026-12-08-core-rollout-design-testcase.md` 一个 |
| 2 | 未写入 | 未改 PRD、未改 research、未写 spec、未写 plan、未改 `data/`、`src/`、`scripts/`、`skills/`、`output/`、`progress.md`、`gate-record.md`；未新建夹具目录（夹具只在用例「步骤」里由执行方在 `tmp/` 下建） |
| 3 | 越界处置动作 | **0 项**。本轮无越界写入，故无越权清单（无改前 / 改后 sha256）、无待复原文件、无复算请求 |
| 4 | 命令执行 | 本席无命令权限，未执行任何命令。§2 的读数来自 Read / Glob / Grep；「复跑命令」列供审核方复算，不是本席执行记录 |
| 5 | git 写操作 | 不执行任何 git 写操作（不 commit / 不 checkout / 不 restore）。全部负例一律「复制到 `tmp/tc-core-rollout/` 后改副本」，不碰被跟踪件 |
| 6 | 与 PRD 的关系 | 只读不改。PRD 的已知缺陷（裸命令、缺文件、判据失能）**不擅自修改 PRD**，一律在相关 TC 的「前置」里标 `待确认 P1-n`，并在 §7 逐条列名，交 spec 处理 |
| 7 | 检测限度 | `tmp/`、`.session/`、`output/` 均被 `.gitignore` 覆盖（`:29`、`:12`、`:33`），本席对这些路径的「改动前后是否一致」无观测能力；相关判据在 §7 标为 P1-3 / P1-6 / P1-7 |

---

## 2 事实基线与依据锚

> 口径：「读数」列是 Read / Glob / Grep 的结果；「锚」列给 path:line + 原文子串；「复跑命令」列给审核方独立复算。行号以读取当时为准，施工后以命令定位为准。

| # | 事实 | 读数 / 原文摘句 | 锚（path:line + 原文） | 复跑命令（审核方） |
|---|---|---|---|---|
| 1 | 席数 15，B0b 后 14 | 15 个 `index.json`（含 `speaker`） | PRD:35 原文 `席数口径：当前 15 席（\`(Get-ChildItem data/docgen/models/agents/jsons -Directory).Count\` → 15）；B0b 退役 \`speaker\` 后 14 席` | `(Get-ChildItem data/docgen/models/agents/jsons -Directory).Count` → `15` |
| 2 | 产物 15 份，含 `speaker.md` | Glob `output/agents/*.md` → 15 条，末条 `speaker.md` | PRD:270 原文 `Test-Path output/agents/speaker.md` → `False`（V-22 期望） | `(Get-ChildItem output/agents -Filter *.md -File).Count` → `15`（B0b 后 `14`） |
| 3 | 共享词表 7 条，2 条整句 | `testcase-design` 是整句，`speaker-round` 是整句 | `data/docgen/models/agents/jsons/_shared.json:1748` 原文 `"testcase-design": "当需要为 PRD、spec 设计并编写测试用例（testcase.md），或为 rule 出理解度题，或专门找出被忽视的边界与失败场景",`；`:1749` 原文 `"speaker-round": "当议会评审轮需要按程序点名、收卡与判定本轮结束"` | `node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');console.log(Object.keys(s.triggerPhrases).length)"` → `7`（B0b 后 `6`） |
| 4 | `shared.perspectives` 键名 + 值带「视角」 | 11 个键，值均以「视角」结尾 | `_shared.json:1726` 原文 `"perspectives": {`；`:1728` 原文 `"cost-benefit": "成本与收益视角",`；`:1737` 原文 `"ops": "交付运维视角"` | `node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');const v=Object.values(s.perspectives);console.log(v.length, v.filter(x=>x.endsWith('视角')).length)"` → `11 11` |
| 5 | 调度标签 `speaker` 被 11 张 reviewer 卡引用 | 11 个 `reviewer-*/index.json` 各 1 处 | `_shared.json:1740` 原文 `"speaker": "议长"`；PRD:270 原文 `Grep 'shared.schedules.speaker' data/docgen/models/agents/jsons/reviewer-*/index.json` → `11 席仍在` | `(rg -l "shared\.schedules\.speaker" data/docgen/models/agents/jsons/reviewer-*/index.json).Count` → `11` |
| 6 | `SEAT_ORDER` 末项是 `'speaker'` | 数组末行为 `'speaker']` | `src/docgen/models/agents/source.ts:18` 原文 `  'speaker']`；PRD:208 原文 `\`src/docgen/models/agents/source.ts:15-18\`（\`SEAT_ORDER\` 去 \`'speaker'\`）` | `(rg -n "'speaker'" src/docgen/models/agents/source.ts).Count` → `1`（B0b 后 `0`） |
| 7 | 双向漂移检查已存在（B0b 的回归资产） | `missingSeats` / `extraSeats` 两向，抛 `MODEL_SEAT_DRIFT` | `source.ts:26` 原文 `const missingSeats = SEAT_ORDER.filter((s) => !MODEL_SEATS.includes(s))`；`:29` 原文 `throw new Error(\`MODEL_SEAT_DRIFT: SEAT_ORDER 缺 [${missingSeats.join(',')}] / jsons 多 [${extraSeats.join(',')}]\`)` | `(rg -n "MODEL_SEAT_DRIFT" src/docgen/models/agents/source.ts).Count` → `1` |
| 8 | `verify-models.ts` 默认名单同时含 `speaker` 与历史席 `detective-observer` | 名单 16 项，`speaker` 在末位 | `src/docgen/models/agents/verify-models.ts:20` 原文 `    : ['evidence-reader', 'reviewer-actuary', 'reviewer-ai', 'detective-observer', 'reviewer-audit', … 'senior-sdet', 'speaker']`；PRD:208 原文 `\`verify-models.ts:20\`` | `(rg -n "detective-observer" src/docgen/models/agents/verify-models.ts).Count` → `1`；`(rg -n "'speaker'" src/docgen/models/agents/verify-models.ts).Count` → `1` |
| 9 | 写死该席的另外三处 | 策略定义、权限表、基线清单各 1 行 | `src/docgen/builders/agents/policy/definitions/seats.ts:37` 原文 `  'speaker': {`；`src/docgen/builders/agents/policy/seat-policy.ts:8` 原文 `  'speaker':            { capabilities: ['read','write','exec'], …`；`src/docgen/builders/baseline.json:17` 原文 `  "output/agents/speaker.md"` | `(rg -n "'speaker'" src/docgen/builders).Count` → `3`（seats.ts 1 + seat-policy.ts 1 + baseline.json 1） |
| 10 | 测试里 `speaker` 共 7 个文件命中（PRD 只列 5 个） | `source.test.ts:30`、`boundary-interpreter.test.ts:36/92/97`、`args.test.ts:8`、`c5-matrix.test.ts:196`、`verify-negatives.test.ts:51`、`check-trigger-kind.test.ts:17/21/25`、`render-version.test.ts:27` | PRD:208 原文 `改 5 个写死该席的测试文件（\`source.test.ts\`、\`boundary-interpreter.test.ts\`、\`c5-matrix.test.ts\`、\`verify-negatives.test.ts\`、\`check-trigger-kind.test.ts\`）`；`src/docgen/models/shared/test/args.test.ts:8` 原文 `  seat: new Set(['speaker']),` | `(rg -l "'speaker'|schedule: 'speaker'" src --glob "*.test.ts").Count` → `7` |
| 11 | 四个检查器与 `check-skill-refs` 当前都不存在 | `scripts/common/checks/` 共 46 个文件（`-File` 非递归；递归 48 含 `fixtures/skill-criteria/` 2 份），无 `check-slots` / `check-contracts` / `check-single-source` / `check-attribution` / `check-skill-refs` | PRD:209 原文 `四个检查器（从 \`tmp/\` 原型提升 + 补齐）+ 一正一反 fixtures + 负例对照；\`check-skill-refs.mjs\` 从 \`tmp/mvp\` 复制入库`；`core-rollout-design.md:202` 原文 `check-slots        --carrier <c>   # 两层白名单：模型槽 + 算子参数` | `(rg --files scripts/common/checks -g "check-{slots,contracts,single-source,attribution,skill-refs}.mjs").Count` → `0` |
| 12 | `check-skill-refs` 的源在 `tmp/`（gitignored） | `tmp/mvp/check-skill-refs.mjs` 存在 | `.gitignore:29` 原文 `tmp/`；Glob `tmp/mvp/*` → 11 条含 `check-skill-refs.mjs` | `Test-Path tmp/mvp/check-skill-refs.mjs` → `True`；`git check-ignore -v tmp/mvp/check-skill-refs.mjs` → 命中 `.gitignore:29` |
| 13 | rule 模型 5 份、产物 1 份 | jsons 5 个 `index.json`；`output/rules/*.md` 1 个 | PRD:51 原文 `rule 卡 \| 模型 5 份、产物 1 份`；PRD:215 原文 `5 张卡产物齐、过门；框架句各 ≤ 1 处（V-20）` | `(Get-ChildItem data/docgen/models/rules/jsons -Directory).Count` → `5`；`(Get-ChildItem output/rules -Filter *.md -File).Count` → `1`（B4 后 `5`） |
| 14 | 框架句义务 2 处、定义 2 处（V-20 现状） | 4 行 | `src/docgen/models/rules/render/body.ts:31` 原文 `        text: ['义务（全部成立才合规；缺一件 = 不合格）：', …`；`:55` 原文 `    para('义务（全部成立才合规；缺一件 = 不合格）：'),`；`:37` 原文 `        return ['定义（读判据前先看）：', …`；`:58` 原文 `      ? [blank(), para('定义（读判据前先看）：'), …` | `(rg -n "义务（全部成立才合规；缺一件 = 不合格）" src/docgen/models/rules/render).Count` → `2`；同法 `定义（读判据前先看）` → `2` |
| 15 | 债 1/2/3 在算子模板字面量里 | 一行出句模板，一行落点说明 | `src/docgen/models/shared/operators.ts:1084` 原文 ``return `动作：对${a.objects.join('与')}做${a.scope}${a.verb}，逐条给出${a.emit.join('与')}，${a.subject}写回 ${landing}。```；`:1083` 原文 ``: land.kind === 'ledger' ? `${land.text ?? ''}（只记入评审账本，不写文件）` : String(land.text ?? '')`` | `(rg -n "，逐条\|写回 " src/docgen/models/shared/operators.ts).Count` → `1`（同行 1084） |
| 16 | `evidence-reader` 的 `scope` 与 `verb` 重复 | `verb` = 取证通读，`scope` = 取证 | `data/docgen/models/agents/jsons/evidence-reader/index.json:41` 原文 `      "verb": "取证通读",`；`:42` 原文 `      "scope": "取证",` | `(rg -n "\"scope\"" data/docgen/models/agents/jsons/evidence-reader/index.json).Count` → `1`（B3c 后 `0`） |
| 17 | `doGap` 现 3 席 6 处（index + baseline 各 1） | `reviewer-ui` / `reviewer-product` / `reviewer-interaction` | PRD:212 原文 `3 席 \`doGap\` 空格归一（布局归算子后少一个空格）`；PRD:266 原文 `Grep '"doGap"' data/docgen/models/agents/jsons` → `0 命中` | `(rg -n "\"doGap\"" data/docgen/models/agents/jsons).Count` → `6`（B3b 后 `0`） |
| 18 | `joiner`/`lastJoiner` 现 4 席，B0b 后 3 席 | `speaker` / `senior-sdet` / `reviewer-audit` / `evidence-reader` | PRD:320 原文 `剩余迁移项：\`joiner\` / \`lastJoiner\` 3 席（B0b 后；原 4 席含 \`speaker\`）` | `(rg -l "\"joiner\"|\"lastJoiner\"" data/docgen/models/agents/jsons/*/index.json).Count` → `4`（B0b 后 `3`） |
| 19 | `triggers[].perspective` 现 11 席（reviewer-audit 无） | 11 个 `reviewer-*/index.json` 各 2 处（键 + 引用字面） | `data/docgen/models/agents/jsons/reviewer-backend/index.json:18` 原文 `        "perspective": "backend",`；`:30` 原文 `            "perspective": "trigger.perspective"`；PRD:258 原文 `\`seat.dimension\` 11 席且这 11 席卡面视角词仍在` | `(rg -l "\"perspective\"" data/docgen/models/agents/jsons/*/index.json).Count` → `11` |
| 20 | 展示字段的「14/14/10」是**席数口径**，不是出现次数 | `seatPrefix` 现 198 次 / 30 文件（15 席 × index+baseline）；`landingLabel` 20 文件 = 10 席 | PRD:258 原文 `\`display\` 标记（\`seatPrefix\` 14 / \`category\` 14 / \`landingLabel\` 10）逐项相等` | `(rg -l "\"landingLabel\"" data/docgen/models/agents/jsons/*/index.json).Count` → `10`；`(rg -l "\"seatPrefix\"" data/docgen/models/agents/jsons/*/index.json).Count` → `15`（B0b 后 `14`） |
| 21 | V-8 的字节对照物存在 | `description` 与 `触发：` 两行 | `output/agents/senior-sdet.md:3` 原文 `description: 当需要为 PRD、spec 设计并编写测试用例（testcase.md），或为 rule 出理解度题，或专门找出被忽视的边界与失败场景；不用于：修改业务代码、写实现方案、或只读的议会评审（那走 reviewer-qa）`；`:10` 原文 `触发：当需要为 PRD、spec 设计并编写测试用例（testcase.md）…（那走 reviewer-qa）` | `(rg -n "^description: \|^触发：" output/agents/senior-sdet.md).Count` → `2` |
| 22 | 六栏的定义（契约卡的判据来源） | 六列名字固定 | `core-rollout-design.md:179` 原文 `| 2 | \`contracts\` | 契约卡：语义 / 值域 / 必填空值 / 来源 / 失败码 / 正反例 |` | `(rg -n "契约卡：语义 / 值域" docs/research/20261206122747-json-schema-modeling-and-operators/core-rollout-design.md).Count` → `1` |
| 23 | 生成与基线脚本已存在（判据可用） | 4 个 script | `package.json:28` 原文 `"agents:check": "node src/docgen/builders/cli.ts generate --kind agent --check",`；`:32` 原文 `"agents:baseline:check": "node src/docgen/models/agents/scripts/update-baseline.ts --check --all",`；`:37` 原文 `"rules:generate": "node src/docgen/builders/cli.ts generate --kind rule",` | `(rg -n "agents:baseline:check\|rules:generate" package.json).Count` → `2` |
| 24 | 总门禁的席集合是动态取数（B0b 不需改门禁） | `listSeats()` | `scripts/check-all.mjs:369` 原文 `const seats = listSeats().sort()` | `(rg -n "listSeats\(\)" scripts/check-all.mjs).Count` → `1` |
| 25 | `output/` 被 gitignore | 生成物不入库 | `.gitignore:31` 原文 `# ── 生成物（Q-1 = ignored）：docgen 只写 output/，CI 先生成再校验 ──────`；`:33` 原文 `output/` | `git check-ignore -v output/agents/senior-sdet.md` → 命中 `.gitignore:33` |
| 26 | `.session/` 被 gitignore | 评审账本不入库 | `.gitignore:12` 原文 `.session/` | `git check-ignore -v .session/x` → 命中 `.gitignore:12` |
| 27 | 三份 skill 的现状文件集 | modeling-conventions 3 份（SKILL + 2 references）；agent-modeling 5 份 references；rule-modeling 无 references 目录 | PRD:216 原文 `新增 \`modeling-conventions/references/conclusions.md\` / \`examples.md\`，修当前 3 条断链；\`check-skill-refs\` 入库` | `(Get-ChildItem skills/modeling-conventions -Recurse -File).Count` → `3` |
| 28 | 查无记录：`vocab-approvals.jsonl` 不存在 | 范围 = 全仓；方式 = Glob 模式 `**/vocab-approvals.jsonl`；结果 0 个文件 | PRD:262 原文 `每个新增词在 \`vocab-approvals.jsonl\` 有入账记录`（判据引用了不存在的文件） | `Get-ChildItem -Recurse -Filter vocab-approvals.jsonl` → 无输出 |
| 29 | 查无记录：`conclusions.md` / `examples.md` 不存在 | 范围 = `skills/`；方式 = Glob `skills/modeling-conventions/references/*`；结果 0 个上述文件 | PRD:264 原文 `\`modeling-conventions/references/\` 下 \`conclusions.md\`、\`examples.md\` 两个文件存在` | `(rg --files skills -g "conclusions.md" -g "examples.md").Count` → `0` |
| 30 | 查无记录：PRD 未点名那「3 条断链」 | 范围 = 三份 skill 目录；方式 = 检索相对链接 `](` 与 `conclusions.md|examples.md`；结果 0 / 0；改检索 `references/*.md` 引用得 10 行，其中 4 行是跨技能引用 `modeling-conventions` 的 `references/model-contract.md` | PRD:216 原文 `修当前 3 条断链`（未给位置）；候选 4 处：`skills/agent-modeling/SKILL.md:14` 原文 `算子 / 定义 / 索引 / 值形态的契约见 \`modeling-conventions\` 的 \`references/model-contract.md\``、`skills/rule-modeling/SKILL.md:14` 同形、`skills/rule-modeling/SKILL.md:50` 同形、`skills/agent-modeling/references/model-schema.md:66` 同形 | `(rg -n "modeling-conventions.*references/model-contract\.md" skills).Count` → `4` |
| 31 | 15 个门码 0 实现（B1 建器前的存量基线） | 15 码检索均为 0 文件 | PRD:59 原文 `研究稿 E-7 命令 → 输出首行 \`TRIGGER_SHARED_SINGLE_USE : 0 个文件\`` | 按 PRD:59 的命令逐码跑 → 15 个 `0 个文件`（B1 后新四码应 ≥1） |

---

## 3 需求条目（R1–R16）

> R 是「可被独立验收的需求单元」，来自 PRD §4 的批次与 §5.2 的 V 项；R → TC 的总表见 §5，每行指回 R。

| R | 需求 | PRD 依据锚 | 挂的 V |
|---|---|---|---|
| R1 | B0：契约卡 9 份（agent 4 + rule 5）、六栏无缺、正反例可跑；词表补词且入账（11 个未登记 id） | PRD:207 原文 `契约卡 9 份齐（按槽：agent 4 + rule 5）、六栏无缺、新增词均有入账记录；\`TRIGGER_ID_UNREGISTERED = 0\`` | V-1、V-2、V-14 |
| R2 | B0b：退役 `speaker` 席（删三件、删 `speaker-round`、改 5 类写死点），保留 `shared.schedules.speaker` 与 11 张 reviewer 卡 | PRD:208 原文 `席数 15→14；\`speaker\` 三件不存在；\`shared.schedules.speaker\` 仍在；11 张 reviewer 卡零 diff` | V-22 |
| R3 | B1：四检查器落盘 + 一正一反 fixtures + 负例对照，先 `--report` | PRD:209 原文 `fixtures 正常数据全绿、注入四类违规各自报码` | V-1、V-3、V-4、V-7、V-13a |
| R4 | B2：零 diff 迁移（`manner.kind` / `notFor` / `join` / `seat.dimension` / `display` / `scope` 删槽 + 算子字面量迁出） | PRD:210 原文 `重生成后产物零 diff；迁移清单逐项非空（V-12b）；\`npm run check\` exit 0` | V-4、V-6、V-12a、V-12b、V-13a |
| R5 | B3：内容债 4 落地（触发整句迁出代码进词表） | PRD:211 原文 `受控 diff 经 \`light-review-panel\` 账本签署 + 基线重签；债 4 字段级判据 V-17 过` | V-5、V-17 |
| R6 | B3b：3 席 `doGap` 归一（布局归算子） | PRD:212 原文 `\`doGap\` 清零判据 V-18 过` | V-18 |
| R7 | B3c：删 `evidence-reader` 与 `verb` 重复的 `scope` | PRD:213 原文 `该席 \`scope\` 字段 0、卡面重复词 0` | V-19 |
| R8 | B3d：`shared.dimensions` 值去「视角」后缀（11 张 reviewer 卡随之改） | PRD:214 原文 `\`shared.dimensions\` 值无「视角」；差异 ⊆ 11 张 reviewer 卡，每席仅后缀删除` | V-21 |
| R9 | B4：rule 同批改造（5 卡齐、框架句单源、四段逐字节） | PRD:215 原文 `5 张卡产物齐、过门；框架句各 ≤ 1 处（V-20）` | V-13b、V-15、V-20 |
| R10 | B5：三份 skill 回写（`conclusions.md` / `examples.md` + 修断链 + `check-skill-refs` 入库） | PRD:216 原文 `\`scs check skills\` 通过；\`node scripts/common/checks/check-skill-refs.mjs\` 断链 0；换人复跑一席过四门` | V-9、V-11、V-16 |
| R11 | V-8：端到端一张真卡（字节一致 + 扫描零违规 + 冷读 8/8，答题 id ≠ 判卷 id） | PRD:253 原文 `字节比对一致 + 扫描零违规 + 冷读八问 8/8（答题实例 id ≠ 判卷实例 id）` | V-8 |
| R12 | V-9：换人复跑点名席（按 §5.3 五条判据点名，不写死席名） | PRD:254 原文 `独立 subagent 只给 skill 与脚本，完成 §5.3 点名席的改造 → 四门（G1–G4b）全过` | V-9 |
| R13 | V-10 + 台账：七项指标可复算，AI 五处留痕 | PRD:255 原文 `按 … 的七项命令取数 → 七项均有值`；PRD:198 原文 `AI 出现五处（归位、拆原子与修饰、词裁决、契约语义与取舍、冷读），每处留 \`ai-log.jsonl\`` | V-10 |
| R14 | V-12c + 基线：改字节四批的受控 diff 有签署行且基线重签 | PRD:259 原文 `四批 diff 在 \`.session/reviews/<YYYY-MM-DD>-panel-<slug>/\` 的 \`light-review-panel\` 账本有签署行，且基线已重签；缺签署行即红` | V-12c |
| R15 | 反例必判红 / 防假绿（外部样例池、`scan_scope`、`seats_scanned`、同类集合） | PRD:199 原文 `反例必须判红：正反例取自外部样例池，不由写契约的同一 AI 生成；只跑通不算过`；PRD:197 原文 `跨席查须覆盖「变更席 + 其同类」两个集合，否则 G4a 不得判绿` | V-2、V-7 |
| R16 | 门禁收口与分级跑（`npm run check` exit 0、T0–T3 不挂热路径、开阻断看 ≥3 次真实改动且误报 0） | PRD:201 原文 `新器先 \`--report\` 只报不拦；**覆盖 ≥3 次真实改动且误报 = 0** 才开阻断`；PRD:200 原文 `禁止把 \`npm run check\` 挂到保存或提交热路径` | V-11 外挂门禁 |

---

## 4 用例

> 约定：类型列 **P = 正例**、**N = 负例**、**B = 边界**。判据栏一律「命令 + 期望输出」；V 系列判据以 PRD §5.2 为底，命令补 `node scripts/common/checks/` 前缀（§7 P1-1），并按 spec 定下的 P1 验收口径改写：退出码三档（`0` 无 required 失败 / `1` 有 required 失败 / `2` 入参非法）、默认阻断而 `--report` 只报不拦、副本一律用 `--root tmp/tc-core-rollout/<case>`（不把副本当位置参数）、判据输出统一 `CODE : n`。全部负例在 `tmp/tc-core-rollout/` 下跑副本，不动被跟踪件。

### 4.1 B0 —— 契约卡与词表入账（R1；出口 V-1、V-2、V-14）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-001 | R1 / B0 / V-1 | P | B0 已落地；契约卡落点由 spec 钉死（`contracts/` 下 agent 4 份 + rule 5 份） | 1) 数契约卡文件；2) 按载体分组数 | 合计 9 份，agent 4 + rule 5 | `(Get-ChildItem <contracts 根> -Recurse -Filter *.md -File).Count` → `9`；按 carrier 子目录分别 → `4` / `5`（依据 PRD:207 原文 `契约卡 9 份齐（按槽：agent 4 + rule 5）`） |
| TC-002 | R1 / B0 / V-1 | P | 同 TC-001；六栏列名以 `core-rollout-design.md:179` 为准 | 对 9 份卡逐份检索六栏关键词（语义 / 值域 / 必填空值 / 来源 / 失败码 / 正反例） | 9 份 × 6 栏 = 54 次命中，缺栏 0 | 对 9 份各跑 6 次 `(rg -c "<栏名>" <卡路径>).Count`，54 个结果全部 ≥ `1`；任一为 `0` 即「缺栏 ≥1」判红（PRD:246 原文 `缺栏 0`） |
| TC-003 | R1 / B0 / V-1 | N | `tmp/tc-core-rollout/` 可写（`tmp/` 已忽略） | 1) 把 `data/docgen/models/contracts/` 整目录复制为 `tmp/tc-core-rollout/tc003/`；2) 在副本某卡整列删掉「必填空值」栏；3) 对副本 root 跑 check-contracts | 报 `CONTRACT_MISSING` ≥1，副本判红而真件判绿 | `node scripts/common/checks/check-contracts.mjs --carrier agent --root tmp/tc-core-rollout/tc003` → exit `1` → `CONTRACT_MISSING : 1`；真件同命令（不带 `--root`）→ exit `0` → `CONTRACT_MISSING : 0`。**判别力要求**：若副本仍给 `CONTRACT_MISSING : 0`，说明检查器只数行数不数栏名，判据失效，直接判红（PRD:246） |
| TC-004 | R1 / B0 / V-2 | N | 同 TC-003；契约卡「正反例」栏只写 fixture 相对路径（spec §3.1） | 1) 把 `fixtures/contracts/agent/triggers/{good,bad}.json` 复制到 `tmp/tc-core-rollout/tc004/`；2) 把 `bad.json` 改成与 `good.json` 等价（语义上合法）；3) 对该 root 跑 check-contracts `--run` | `CONTRACT_EXAMPLE_FAIL ≥ 1`，判红（反例不红被抓到） | `node scripts/common/checks/check-contracts.mjs --carrier agent --run --root tmp/tc-core-rollout/tc004` → exit `1` → `CONTRACT_EXAMPLE_FAIL : 1`；真件同命令 → exit `0` → `CONTRACT_EXAMPLE_FAIL : 0`（PRD:247 原文 `exit 0 且 \`CONTRACT_EXAMPLE_FAIL = 0\``） |
| TC-005 | R1 / B0 / V-1 | B | 同 TC-003；§1.5 的教训已写进 PRD:88 原文 `契约已改为只声明 \`owner\` + \`required\`，不复制字面量` | 1) 在 9 份契约卡内检索标点/模板字面；2) 检索结构字段名 | 契约卡内 `不用于：` / `{items}` / `、或` / `separators` 均 0 命中 | `(rg -n "不用于：|\{items\}|、或|separators" <contracts 根>).Count` → `0`（与 PRD:88 的查无记录同口径） |
| TC-006 | R1 / B0 / V-1 | N | 同 TC-003 | 1) 复制为 `tmp/tc-core-rollout/契约抄字面量.md`；2) 在副本某槽「值域」栏写入 `、或`；3) 对副本跑 TC-005 的检索 | 命中 ≥1 → 判红（证明「契约与算子各写一遍必然漂」这条会被拦住） | `(rg -n "不用于：|\{items\}|、或" tmp/tc-core-rollout/契约抄字面量.md).Count` → `≥1` ≠ `0` → 判红；真件必须仍为 `0` |
| TC-007 | R1 / B0 / V-14 | P | B0 已落地；`vocab-approvals.jsonl` 路径由 spec 钉死为 `data/docgen/models/vocab-approvals.jsonl`（§2 第 28 行） | 1) 跑未登记 id 计数；2) 逐词查入账记录 | `TRIGGER_ID_UNREGISTERED : 0`；11 个原未登记 id 每个都有入账行 | `node scripts/common/checks/check-vocab.mjs --carrier agent` → exit `0` → `TRIGGER_ID_UNREGISTERED : 0`；对 11 个 id 逐一 `(rg -c "\"<id>\"" data/docgen/models/vocab-approvals.jsonl).Count` → 11 个全 ≥ `1`（PRD:262 原文 `\`TRIGGER_ID_UNREGISTERED = 0\`（11 个未登记 id 全部入册）；未入账的提议不得让 G1 变绿`） |
| TC-008 | R1 / B0 / V-14 | N | 同 TC-007；G1 可跑 | 1) 把 `data/docgen/models/agents/jsons/` 复制到 `tmp/tc-core-rollout/tc008/`，在副本里新增一个词表引用但**不**写 `vocab-approvals.jsonl`；2) 跑 `check-vocab --gate G1` | 结论行只能是 `G1 : pass_with_log` 并附新词清单，**不得**出 `G1 : pass` | `node scripts/common/checks/check-vocab.mjs --carrier agent --gate G1 --root tmp/tc-core-rollout/tc008` → exit `1` → 结论行 `G1 : pass_with_log` 且输出含新词清单；若为 `G1 : pass` → 判红（PRD:262 原文 `未入账的提议不得让 G1 变绿（G1 只能出 \`pass_with_log\` 并附新词清单）`） |
| TC-009 | R1 / B0 / V-14 | B | 同 TC-007 | 1) 逐条读 11 行入账记录；2) 检查是否用空标签 / 「待定」凑数 | 每行六要素非空：词 id / 中文标签 / 来源席 / 提议方 / 批准方 / 日期；中文标签不得为空或等于 id | `node -e "const L=require('fs').readFileSync('data/docgen/models/vocab-approvals.jsonl','utf8').trim().split('\n').map(JSON.parse);const bad=L.filter(x=>!x.id\|\|!x.label\|\|x.label===x.id\|\|!x.approvedBy\|\|!x.date);console.log(L.length,bad.length)"` → 首行 `<n> 0`；`bad.length > 0` 判红 |

### 4.2 B0b —— `speaker` 退役（R2；出口 V-22）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-010 | R2 / B0b / V-22 | P | B0b 已落地 | 依次跑 V-22 的五条命令 | 三件不存在、`speaker-round` 0、11 席标签仍在、席数 14 | `Test-Path data/docgen/models/agents/jsons/speaker/index.json` → `False`；`Test-Path output/agents/speaker.md` → `False`；`(rg -n "\"speaker-round\"" data/docgen/models/agents/jsons/_shared.json).Count` → `0`；`(rg -l "shared\.schedules\.speaker" data/docgen/models/agents/jsons/reviewer-*/index.json).Count` → `11`；`(Get-ChildItem data/docgen/models/agents/jsons -Directory).Count` → `14`（五条均照抄 PRD:270） |
| TC-011 | R2 / B0b / V-22 | N | `tmp/tc-core-rollout/` 可写；`SEAT_ORDER` 双向检查已存在（§2 第 7 行） | 1) 在副本工作区删掉 `jsons/speaker/`；2) **不改** `source.ts` 的 `SEAT_ORDER`；3) 跑生成或 verify | 抛 `MODEL_SEAT_DRIFT: SEAT_ORDER 缺 [] / jsons 多 [speaker]` 类错误（本次为反向：jsons 少） | `node src/docgen/builders/cli.ts gate --kind agent`（副本工作区）→ exit ≠ 0 且首行含 `MODEL_SEAT_DRIFT`。**判别力要求**：真件同命令 → exit `0`；若副本也 exit `0`，说明漂移检查被绕过，判红 |
| TC-012 | R2 / B0b / V-22 | N | 同 TC-011 | 1) 副本里把 `SEAT_ORDER` 的 `'speaker'` 删掉；2) **不删** `jsons/speaker/`；3) 跑生成 | 抛 `MODEL_SEAT_DRIFT`（`extraSeats` 侧命中） | `node src/docgen/builders/cli.ts gate --kind agent`（副本）→ exit ≠ 0 且含 `MODEL_SEAT_DRIFT`；真件 → exit `0`。说明：**只删一侧必红**，两个方向都要测，否则「删目录不删数组」会静默通过 |
| TC-013 | R2 / B0b / V-22 | N | 同 TC-011 | 1) 副本里删掉 `_shared.json` 的 `speaker-round` 键；2) 保留某 reviewer 卡里对它的引用；3) 跑 verify | 报 `TRIGGER_UNKNOWN` / 词表缺键，非 0 | `node src/docgen/builders/cli.ts gate --kind agent`（副本）→ 输出含 `TRIGGER_UNKNOWN`；或 `node scripts/common/checks/check-vocab.mjs --carrier agent --gate G1` → `TRIGGER_ID_UNREGISTERED : 1`；真件 → `0`（PRD:208 原文 `删 \`triggerPhrases.speaker-round\``） |
| TC-014 | R2 / B0b / V-22 | B | B0b 已落地并提交，工作树干净 | 1) 看 11 张 reviewer 卡是否被连带改动；2) 看调度标签是否还在 | 11 席 `index.json` 零 diff；`shared.schedules.speaker` 仍在（值 `议长`） | `git diff --stat <B0b 前一个 sha> HEAD -- data/docgen/models/agents/jsons/reviewer-*/index.json` → 空输出；`(rg -n "\"speaker\": \"议长\"" data/docgen/models/agents/jsons/_shared.json).Count` → `1`（PRD:208 原文 `保留 \`shared.schedules.speaker\` 标签，11 张 reviewer 卡不变`） |
| TC-015 | R2 / B0b / V-22 | B | **P1-10 已定口径**：出口白名单只有两形态——`schedule: 'speaker'`（调度标签）与标 `dummy` 的测试数据（spec §4 的 B0b 出口补充判据） | 1) 用 `rg -l` 取 `'speaker'` 的文件全集；2) 逐个文件核命中行是否落在白名单两形态内 | 白名单外命中文件数 = `0`；改前 11 个文件均有命中 | `(rg -l "'speaker'" src).Count` → 改前 `11` 个文件（4 个非测试 + 7 个测试）；改后只允许白名单文件命中，白名单外命中 = `0`（用 `rg -l` 取文件列表逐条核，不数行、不设条数上限）。**判定**：若施工按 PRD:208 只改 5 个测试文件，`args.test.ts:8`（`seat: new Set(['speaker'])`）与 `check-trigger-kind.test.ts:17/21/25`（席名实参）会残留 → 白名单外命中 ≠ `0` → 本 TC 判红 |
| TC-016 | R2 / B0b / V-22 | B | 同 TC-015；`verify-models.ts:20` 名单含历史席 `detective-observer`（§2 第 8 行）；`agents-frozen.json` 另有两处写死 `speaker` 产物路径 | 1) 改该行只删 `'speaker'`；2) 检查 `detective-observer` 是否被顺手删；3) 核 `src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json:71,143` 是否同批改 | 该行只减 1 项；`detective-observer` 保持原样（它不属于本批范围，删它=越界改行为）；`agents-frozen.json` 两处改后 0 命中 | `git diff -U0 <B0b 前 sha> -- src/docgen/models/agents/verify-models.ts` → 该行只有 1 处删除；`(rg -n "detective-observer" src/docgen/models/agents/verify-models.ts).Count` → 仍为 `1`；`(rg -n 'speaker' src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json).Count` → 改后 `0`（改前 `2`：`:71`、`:143`） |

### 4.3 B1 —— 四个检查器（R3、R15、R16）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-017 | R3 / B1 / V-7 | P | B1 已落地；四器落 `scripts/common/checks/`，各带 fixtures | 1) 数四器；2) 对 fixtures 正常数据跑四器 | 四器都在，正常数据全绿 | `Test-Path scripts/common/checks/check-slots.mjs` 等 4 条 → `True`；四器各跑 `--carrier agent` → exit `0` 且四组违规码全 `0`（PRD:209 原文 `fixtures 正常数据全绿、注入四类违规各自报码`） |
| TC-018 | R3 / B1 / V-3 | N | 同 TC-017 | 1) 把 fixtures 正常数据复制到 `tmp/tc-core-rollout/tc018/`，把某 trigger id 换成自由文本（如 `"随便写一句"`）；2) 对该 root 跑 check-slots | 报 `SLOT_UNREGISTERED` ≥1，exit ≠ 0 | `node scripts/common/checks/check-slots.mjs --carrier agent --root tmp/tc-core-rollout/tc018` → exit `1` → `SLOT_UNREGISTERED : 1`；真件 → exit `0` → `SLOT_UNREGISTERED : 0`（PRD:248） |
| TC-019 | R3 / B1 / V-4 | N | 同 TC-017 | 1) 副本 root `tmp/tc-core-rollout/tc019/` 里改一处算子的渲染字面，使数据与产物不再逐字节相等；2) 跑 check-single-source T1 | 报 `RENDER_DRIFT ≥ 1`，exit ≠ 0 | `node scripts/common/checks/check-single-source.mjs --carrier agent --tier T1 --root tmp/tc-core-rollout/tc019` → exit `1` → `RENDER_DRIFT : 1`；真件 → exit `0` → `RENDER_DRIFT : 0` + `scan_scope=<glob> seats_scanned=14`（PRD:249 原文 `两处同源 14/14（B0b 后）`） |
| TC-020 | R3 / B1 / V-13a | N | 同 TC-017 | 1) 副本 root `tmp/tc-core-rollout/tc020/` 的模型里加 `"template": …` 或 `"separators": …`；2) 跑 check-attribution | `STRUCT_FIELD_IN_DATA ≥ 1` | `node scripts/common/checks/check-attribution.mjs --carrier agent --root tmp/tc-core-rollout/tc020` → exit `1` → `STRUCT_FIELD_IN_DATA : 1`；真件 → `STRUCT_FIELD_IN_DATA : 0`（PRD:260 原文 `四码均为 0`） |
| TC-021 | R3 / B1 / V-13a | N | 同 TC-017 | 1) 副本 root `tmp/tc-core-rollout/tc021/` 的模型字段值写 `、或` 或 `{items}` 或布局枚举 `space`/`none`；2) 跑 check-attribution | `FORM_IMPL_IN_DATA ≥ 1` | 同形态命令 `--root tmp/tc-core-rollout/tc021` → exit `1` → `FORM_IMPL_IN_DATA : 1`；真件 → `FORM_IMPL_IN_DATA : 0`（PRD:163 原文 `字段值含标点、模板字面（\`；\`、\`、\`、\`或\`、\`{\`）或布局枚举（\`space\` / \`none\`）`） |
| TC-022 | R3 / B1 / V-13a | N | 同 TC-017；`scope` 删槽前的实例已记录（PRD:164 原文 `\`scope\` 写「成本与收益视角」`） | 1) 副本 root `tmp/tc-core-rollout/tc022/` 里给某动作加 `"scope": "成本与收益视角"`；2) 跑 check-attribution | `CONTENT_NOT_ID ≥ 1` | 同形态命令 `--root tmp/tc-core-rollout/tc022` → exit `1` → `CONTENT_NOT_ID : 1`；真件 → `CONTENT_NOT_ID : 0`。**注意**：B2 之后 `scope` 已删槽，本 TC 须改用 `manner` 或 `landing` 等仍在的字段复现同一形态，否则「字段不存在」会被误报为合规（见 §7 P1-9 口径提醒） |
| TC-023 | R3 / B1 / V-13a | N | 同 TC-017；三处展示字段位置已知（`seatPrefix` / `category` / `landingLabel`） | 1) 副本 root `tmp/tc-core-rollout/tc023-{prefix,category,label}/` 里分别把三种展示字段的 `display` 标记去掉（三次独立跑）；2) 每次跑 check-attribution | 三次各报 `DISPLAY_UNMARKED ≥ 1`，一个都不能漏 | 三次 `node scripts/common/checks/check-attribution.mjs --carrier agent --root tmp/tc-core-rollout/tc023-<n>` → 每次 exit `1` → `DISPLAY_UNMARKED : 1`；真件 → `DISPLAY_UNMARKED : 0`（PRD:165 原文 `\`category\` / \`seatPrefix\` / \`landingLabel\``）。**判别力要求**：只测一种形态不算过 —— 三处是三种不同的读取点 |
| TC-024 | R3 / B1 / V-7 | P | 同 TC-017 | 一次跑负例对照四红：自由文本 id / 反例不红 / 两处不一致 / 结构字段进数据 | 四器各自报对应码，四红齐 | 四器各跑一次注入副本 root（`tmp/tc-core-rollout/tc024-{1,2,3,4}`，不带 `--report`，按默认阻断模式）→ 各 exit `1` → 分别得 `SLOT_UNREGISTERED : 1`、`CONTRACT_EXAMPLE_FAIL : 1`、`RENDER_DRIFT : 1`、`STRUCT_FIELD_IN_DATA : 1`；缺任一项判红（PRD:252 原文 `注入四类：自由文本 id（slots）/ 反例不红（contracts）/ 两处不一致（single-source）/ 结构字段进数据（attribution）→ 四器各自报对应码`） |
| TC-025 | R16 / B1 / §3.5-8 | B | B1 已落地；六器默认阻断（有 required 失败 exit 1），`--report` 才只报不拦（spec §3.1 约定 1） | 1) 四器各跑一次带 `--report`、一次不带；2) 连续 3 次真实改动后的误报计数 | 不带 `--report` = 阻断（有失败 exit 1）；带 `--report` = exit 0 只报不拦；误报 `0` 且覆盖 ≥3 次真实改动后才允许把该器切到默认阻断 | 带 `--report` 跑四器 → exit `0` 且输出含违规存量行；同批不带 `--report` → 有失败即 exit `1`；误报计数留痕 `0`；`(rg -n "误报" docs/reports/2026-12-08-core-rollout/metrics.md).Count` → `≥1` 且值为 `0`（PRD:201 原文 `覆盖 ≥3 次真实改动且误报 = 0 才开阻断`）。**反向判据**：若首次跑就直接开阻断（不先跑 `--report` 攒 3 次真实改动）→ 判红 |
| TC-026 | R16 / §3.5-7 | B | 同 TC-025；T0–T3 只写**目标值**（PRD:200 原文 `以上为**目标值**，首轮实测后回填`；spec D-12 已去掉「实测值回填」要求） | 1) 核对 T0 跑哪三器；2) 核对 T0/T1 是否被挂进 `.git/hooks` 的保存或提交热路径；3) T0–T3 目标值只作 spec 说明 | T0 只含 `slots` / `contracts` / `attribution` 三器；`.git/hooks` 未挂 `npm run check`；不在 runbook 上判目标值 | `Test-Path .git/hooks/pre-commit` → 未挂时 `False`；`(Select-String -Path .git/hooks/* -Pattern 'npm run check' \| Measure-Object).Count` → `0`；T0–T3 目标值只作 spec 说明，不在 runbook 上判（PRD:200 原文 `以上为**目标值**，首轮实测后回填`） |
| TC-027 | R15 / §3.5-4 | B | 同 TC-025 | 1) 跑 T1 增量扫；2) 检查输出是否带 `scan_scope` 与 `seats_scanned`；3) 检查跨席查是否覆盖「变更席 + 同类」两集合 | 两字段都在；两集合都被扫；缺一个则 G4a 不得判绿 | T1 输出首段含 `scan_scope` 与 `seats_scanned`；把「同类集合」人为清空 → G4a 结论必须变红（PRD:197 原文 `T1 增量扫输出必带 \`scan_scope\` 与 \`seats_scanned\`；跨席查须覆盖「变更席 + 其同类」两个集合，否则 G4a 不得判绿`） |
| TC-028 | R3 / B1 / V-11 | B | B1 建别名表；**待确认 P1-1**：别名表落点 PRD 未给 | 1) 查别名表是否存在；2) 抽查新四码与旧六码各能查到对应项 | 10 个码都能在 skill 里查到含义与修法 | `(rg -n "STRUCT_FIELD_IN_DATA" skills).Count` → `≥1`；`(rg -n "SLOT_UNREGISTERED" skills).Count` → `≥1`；10 码逐一检索，全部 ≥ `1`（PRD:256 原文 `每个失败码在 skill 里能查到含义与修法（B1 建别名表后生效）`） |

### 4.4 B2 —— 零 diff 迁移（R4、R14）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-029 | R4 / B2 / V-12b | P | B2 已落地（B0b 之后） | 逐项跑 V-12b 的六组计数 | 六项全等于期望值 | `manner.kind=criteria` → `14`；`(rg -l "notFor" data/docgen/models/agents/jsons/*/index.json).Count` → `≥1`；`join` → `3`；`seat.dimension` → `11` 且 11 席卡面视角词仍在；`display`（席数口径）→ `seatPrefix 14` / `category 14` / `landingLabel 10`；`seat.dimension` 取值 ∈ `shared.dimensions`（自由文本 `0`）（PRD:258 原文逐项照抄） |
| TC-030 | R4 / B2 / V-12a | P | B2 已落地；**待确认 P1-6**：`git diff output/` 恒空（`output/` 被 gitignore），须改用「生成前后 sha256 快照比对」 | 1) B2 开工前对 `output/agents/*.md` 存 sha256 快照到 `tmp/tc-core-rollout/pre-b2.sha`；2) 落地后 `agents:generate`；3) 对 `output/agents` 重算 sha256 比对 | 14 份（B0b 后）sha256 全部相等 | `node src/docgen/builders/cli.ts generate --kind agent` 后 `Get-FileHash output/agents/*.md \| Select Path,Hash` 与快照逐行相等，差异 `0`（PRD:257 原文 `B2 批 \`git diff output/\` 为空`；本条为**替代判据**，理由见 §7 P1-6） |
| TC-031 | R4 / B2 / V-12b | N | 同 TC-029 | 1) 副本里完全不迁 `manner`（保持现状 0 席）；2) 照常重生成，产物仍零 diff；3) 跑 V-12b | 计数 `0 ≠ 14` → 判红 | `node -e "const fs=require('fs');const d='data/docgen/models/agents/jsons';const n=fs.readdirSync(d).filter(s=>fs.existsSync(d+'/'+s+'/index.json')&&JSON.stringify(fs.readFileSync(d+'/'+s+'/index.json','utf8')).includes('\"manner\"')).length;console.log(n)"` → 副本 `0` ≠ `14` → 判红；真件 `14`（PRD:258 原文 `清单缺项即红（防「什么都没迁也零 diff」）`） |
| TC-032 | R4 / B2 / V-12b | N | 同 TC-029 | 1) 副本里把某席 `seat.dimension` 写成自由文本（如 `成本与收益视角`）；2) 跑 V-12b 末项 | 自由文本计数 `≥1` → 判红 | `node -e`（遍历 14 席，检查 `seat.dimension` ∈ `shared.dimensions` 键集）→ 违规 `1`；真件 → `0`（PRD:258 原文 `\`seat.dimension\` 11 席且取值 ∈ \`shared.dimensions\`（Q-7a 后；自由文本 0）`） |
| TC-033 | R4 / B2 / V-12b | N | 同 TC-029 | 1) 副本里只改一半：把 `triggers[].perspective` 改名，但保留 `action.scope` 旧值；2) 跑键名并存检查 | 出现「同语义两处并存」→ 判红 | `(rg -n "\"perspective\"" data/docgen/models/agents/jsons/*/index.json).Count`（副本）→ `> 0` 即并存 → 判红；真件 → `0`（PRD:210 原文 `\`triggers[].perspective\` **改名**为 \`seat.dimension\`（同值，不并存）`） |
| TC-034 | R4 / B2 / V-12b | B | 同 TC-029；Q-13 已裁：键名 B2 改、值 B3d 改 | 1) 查键名；2) 查值 | 键已改 `dimensions`；值**仍带**「视角」（B2 不许顺手改值） | `node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');console.log('dimensions' in s, 'perspectives' in s, Object.values(s.dimensions).filter(v=>v.endsWith('视角')).length)"` → 首行 `true false 11`；若值为 `0` → 说明 B2 把 B3d 的活干了，判红（PRD:210 原文 `Q-7a \`shared.perspectives\` → \`shared.dimensions\`（键名改、值不动）`） |
| TC-035 | R4 / B2 / V-12b | B | 同 TC-029；Q-11 已裁：2 处空 `scope` 直删 | 1) 数 `"scope"` 席数；2) 数空 `scope`；3) 看 `speaker` 与 `senior-sdet` 的空槽是否随批删除 | `scope` 仅剩 `evidence-reader` 1 席（B3c 清零）；空 `scope` 0 席；两处删除零 diff | `(rg -l "\"scope\"" data/docgen/models/agents/jsons/*/index.json).Count` → `1`；`(rg -n "\"scope\": \"\"" data/docgen/models/agents/jsons/*/index.json).Count` → `0`；产物零 diff（同 TC-030 判据）（PRD:258 原文 `\`scope\` 字段 = 1 席（\`evidence-reader\`，B3c 清零）`） |
| TC-036 | R4 / B2 / V-12a | N | 同 TC-030；`，逐条` / `写回 ` 在 `operators.ts:1084`（§2 第 15 行） | 1) 副本里把模板字面量直接删掉、不以数据补回；2) 重生成；3) 比 sha256 | 产物少字，差异 `≥1` 份 → 判红 | sha256 比对差异 files `≥1`；真件 `0`。**判别力要求**：这是 B2 最大风险 —— 迁字面量必须「句序不变」（PRD:210 原文 `\`operators.ts\` 的读取点与债 1/2/3/5 的模板字面量一并迁出，句序不变`） |
| TC-037 | R4 / B2 / V-13a | B | 同 TC-029；展示字段三种位置已知；**待确认 P1-9**：期望值 14/14/10 未写口径 | 1) 标 `display` 后重生成；2) 比 sha256；3) 复核计数口径 | 产物零 diff；计数按**席数**口径 = 14/14/10，按**出现次数**口径会得 198 类大数 | sha256 差异 `0`；`(rg -l "\"landingLabel\"" data/docgen/models/agents/jsons/*/index.json).Count` → `10`；`(rg -l "\"seatPrefix\"" …).Count` → `14`。**口径判据**：若验收用了 `(rg -n "\"seatPrefix\"" …).Count`（出现次数）去对 `14`，必永远判红 → 该用法判红（依据 PRD:258 的 `seatPrefix 14` 与 §2 第 20 行） |
| TC-038 | R4 / B2 / V-12a | B | **P1-6**：`output/` 被 `.gitignore:33` 覆盖 | 1) 直接跑 V-12a 原命令 `git diff output/`；2) 在「什么都没改」的工作区上跑同一条；3) 判断它能否区分「改了」与「没改」 | 原命令在两种状态下都给空 → 判据失能 | `git diff output/` 在「B2 前后」与「完全没动」两种工作区都输出空 → 判据失效，判红，转 §7 P1-6；替代判据见 TC-030。**注意**：若 `git ls-files output/` 非空（历史上被 force-add 过），则原命令有效，改用原命令并记录该前提 |
| TC-039 | R14 / V-12c | B | `docs/reports/2026-12-08-core-rollout/signoff.md` 入库；B3b 与 B3c 共用同一份前后快照与签署块（spec S-26）；`.session/` 只留副本（`.gitignore:12`） | 1) 数签署块；2) 数 commit sha 行；3) 数基线重签记录；4) 核 B3c 未另起一块 | 签署块 `3` 条（`B3` / `B3b+B3c` / `B3d`）、commit sha `4` 条、基线重签 `4` 条；交付审计读得到 | `(Select-String -Path docs/reports/2026-12-08-core-rollout/signoff.md -Pattern '^\| B3' \| Measure-Object).Count` → `3`；同法 `'^\| sha'` → `4`；`Test-Path docs/reports/2026-12-08-core-rollout/signoff.md` → `True`（`.session/` 副本不作交付证据，见 §7 P1-3） |
| TC-040 | R14 / 基线 | P | 四批（B3/B3b/B3c/B3d）任一批落地后 | 1) 跑基线检查；2) 跑基线重签；3) 再跑基线检查 | 改后未重签 → 红；重签后 → 绿 | `node src/docgen/models/agents/scripts/update-baseline.ts --check --all` → 未重签时 exit ≠ 0；`--all`（写）后再 `--check` → exit `0`（PRD:212 原文 `受控 diff 经 \`light-review-panel\` 账本签署 + 基线重签`；脚本锚见 §2 第 23 行） |

### 4.5 B3 —— 内容债 4（R5；出口 V-5、V-17）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-041 | R5 / B3 / V-17 | P | B3 已落地；债 4 位置见研究稿 §6.1 第 4 行（`operators.ts:1429`） | 1) 跑内容在代码检查；2) 在该处检索整句 | `CONTENT_IN_CODE = 0`；代码内整句 0 命中 | `node scripts/common/checks/check-single-source.mjs --carrier agent` → `CONTENT_IN_CODE = 0`；`(rg -n "当需要通读长文并交出可核对的原文与行号" src/docgen/models/shared/operators.ts).Count` → `0`（PRD:265 原文 `对该席 \`CONTENT_IN_CODE = 0\`；对应内容已登记为词表 id（\`--report\` 列出新增 id ≥ 1）`） |
| TC-042 | R5 / B3 / V-17 | N | 同 TC-041 | 1) 只在代码里删掉整句、不登记词表、不改模型；2) 重生成；3) 看卡面 | 卡面缺句 → 与基线条目不符，判红 | `node src/docgen/builders/cli.ts gate --kind agent` → exit ≠ 0 或输出含 `baseline`/`文字漂移` 类码；`(rg -n "当需要通读长文" output/agents/evidence-reader.md).Count` → 副本 `0`（真件须 `1`）。依据 PRD:265 原文 `对应内容已登记为词表 id` |
| TC-043 | R5 / B3 / V-17 | B | 同 TC-041；债 4 只影响 1 席（研究稿 §6.1 第 4 行「影响席数 1」） | 1) 比对 B3 前后 `output/agents` 全部 sha256；2) 数差异席 | 差异席恰 `1`（`evidence-reader`），其余 13 席 0 差异 | sha256 比对差异 files = `1` 且路径为 `output/agents/evidence-reader.md`；其余 `13` 全相等（PRD:211 原文 `受控 diff`） |

### 4.6 B3b —— `doGap` 归零（R6；出口 V-18）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-044 | R6 / B3b / V-18 | P | B3b 已落地；改前 3 席 6 处（§2 第 17 行） | 1) 检索 `doGap`；2) 对「B3 完成后基线 sha」做 word-diff | `doGap` 0 命中；差异 ⊆ 3 席、每席 1 处空格 | `(rg -n "\"doGap\"" data/docgen/models/agents/jsons).Count` → `0`；对照 B3 后 sha256 清单（`b3b-sha256.txt`）+ `b3b-worddiff.txt`（`--no-index` 快照）→ 差异席 ⊆ {`reviewer-ui`,`reviewer-product`,`reviewer-interaction`}，每席恰 1 处空格（PRD:266 原文逐条） |
| TC-045 | R6 / B3b / V-18 | N | 同 TC-044 | 1) 只改 3 个 `index.json`，**不改** 3 个 `_baseline.json`；2) 检索 | 残留 `3` 处 ≠ `0` → 判红 | `(rg -n "\"doGap\"" data/docgen/models/agents/jsons).Count` → `3` ≠ `0` → 判红；真件 `0`。**说明**：V-18 的扫描面是 `data/docgen/models/agents/jsons`（含 `_baseline.json`），B3b 文本只说「3 席」不改基线 → 本 TC 专门抓这个差集 |
| TC-046 | R6 / B3b / V-18 | B | 同 TC-044 | 1) 在副本里顺手多改一个空格或改一个词；2) word-diff | 差异超出「每席 1 处空格」→ 判红 | 对照 B3 后 sha256 清单（`b3b-sha256.txt`）+ `b3b-worddiff.txt`（`--no-index` 快照）→ 出现非空格改动（新增/删除词）即判红；真件只允许 `[+ ]`/`[- ]` 单空格形态（PRD:266 原文 `每席 1 处空格`） |

### 4.7 B3c —— 重复 `scope` 删除（R7；出口 V-19）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-047 | R7 / B3c / V-19 | P | B3c 已落地；改前 `verb=取证通读`、`scope=取证`（§2 第 16 行）；B3b 与 B3c 共用同一份前后快照（spec S-26） | 1) 检索该席 `scope`；2) 检索卡面重复词；3) 看共用前后快照的词级报告差异集 | `scope` 0 命中；卡面无「取证取证」；允许差异集 = `doGap` 3 席 + `evidence-reader` 1 处，共 4 席 4 处 | `(rg -n "\"scope\"" data/docgen/models/agents/jsons/evidence-reader/index.json).Count` → `0`；`(rg -n "取证取证" output/agents/*.md).Count` → `0`；`docs/reports/2026-12-08-core-rollout/b3c-worddiff.txt` 差异席 `= 4`（`reviewer-ui` / `reviewer-product` / `reviewer-interaction` 各 1 处空格 + `evidence-reader` 1 处），其余 10 席 0 差异（PRD:267 原文逐条） |
| TC-048 | R7 / B3c / V-19 | N | 同 TC-047 | 1) 只删模型 `scope`、不重生成；2) 查卡面 | 卡面仍「取证取证」→ 判红 | `(rg -n "取证取证" output/agents/evidence-reader.md).Count` → `≥1` → 判红；重生成后 → `0`。依据 PRD:213 原文 `该席 \`scope\` 字段 0、卡面重复词 0` |

### 4.8 B3d —— 去「视角」后缀（R8；出口 V-21）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-049 | R8 / B3d / V-21 | P | B3d 已落地；改前 11 值均带「视角」（§2 第 4 行） | 1) 查字典值；2) 对 B3c 后基线 sha 比 diff；3) 核每席改动形态 | 值无「视角」；差异 ⊆ 11 张 reviewer 卡；每席仅后缀删除 | `node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');const v=Object.values(s.dimensions);console.log(v.length,v.filter(x=>x.includes('视角')).length)"` → `11 0`；对照 B3c 后 sha256 清单（`b3d-sha256.txt`）+ `b3d-worddiff.txt`（`--no-index` 快照）→ 差异席 `= 11` 且每个差异仅为 `[-视角-]`（PRD:269 原文逐条） |
| TC-050 | R8 / B3d / V-21 | N | 同 TC-049 | 1) 只改 `_shared.json`、不重生成；2) 查产物 | 11 张卡仍带「视角」→ 判红 | `(rg -n "视角" output/agents/*.md).Count` → `≥1` → 判红；重生成后 → `0`（真件 `0`）。依据 PRD:214 原文 `11 张 reviewer 卡随之改` |
| TC-051 | R8 / B3d / V-21 | B | 同 TC-049 | 1) 副本里把 `reviewer-audit` 或 `senior-sdet` 的卡也改一处；2) 数差异席 | 差异席 `12` ≠ `11` → 判红（越界改） | 差异席计数 → `12` → 判红；真件 `11`（PRD:214 原文 `差异 ⊆ 11 张 reviewer 卡`） |
| TC-052 | R8 / B3d / V-21 | B | 同 TC-049 | 1) 对去后缀后的 11 个值做集合去重；2) 检查是否出现重名（如两席都成「前端」） | 去重后仍 `11` 个互不相同 | `node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');const v=Object.values(s.dimensions);console.log(v.length,new Set(v).size)"` → `11 11`；若 `<11` → 判红（去后缀把两个维度撞成同名，语义唯一性被破坏） |

### 4.9 B4 —— rule 同批改造（R9；出口 V-13b、V-15、V-20）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-053 | R9 / B4 / V-15 | P | B4 已落地；改前产物 1 份（§2 第 13 行） | 1) 数产物；2) 跑三条 rule 检查器；3) 四段逐字节比 | 5 张产物齐；三条 exit 0；四段差异 0 | `(Get-ChildItem output/rules -Filter *.md -File).Count` → `5`；`check-slots`/`check-contracts`/`check-single-source` 各 `--carrier rule` → exit `0`；触发/义务/定义/落点四段逐字节相等（PRD:263 原文逐条） |
| TC-054 | R9 / B4 / V-20 | P | 同 TC-053；改前义务句 2 处、定义句 2 处（§2 第 14 行） | 1) 搜义务句；2) 搜定义句；3) 比产物 diff | 义务句 ≤1；定义句 ≤1；`output/rules` 无变化 | `(rg -n "义务（全部成立才合规；缺一件 = 不合格）" src/docgen/models/rules/render).Count` → `≤1`；`(rg -n "定义（读判据前先看）" src/docgen/models/rules/render).Count` → `≤1`；产物 sha256 差异 `0`（PRD:268 原文逐条） |
| TC-055 | R9 / B4 / V-20 | N | 同 TC-054 | 1) 副本里只收义务句、定义句保持 2 处；2) 跑 TC-054 两条命令 | 义务 `1`、定义 `2` → 判红 | 定义句计数 `2` ≠ `≤1` → 判红。**这是补强**：V-20 的机判方式只给义务句命令（见 §7 P1-4），只跑 V-20 原文会漏掉定义句残留 |
| TC-056 | R9 / B4 / V-20 | B | **P1-4**：V-20 机判方式只写了义务句，定义句只在括号里提「同为 2 处」 | 1) 逐字读 V-20 的 `机判方式`；2) 判断它能否拦住「定义句未收」 | 拦不住 → 判据不完整，转 spec 补命令 | 阅读 `PRD:268`：`Grep '义务…' → ≤1 处（现 2 处…；「定义（读判据前先看）」同为 2 处 `:37`、`:58`）` —— 定义句无独立命令 → 本项判「判据不完整」，转 §7 P1-4；补命令为 `(rg -n "定义（读判据前先看）" src/docgen/models/rules/render).Count → ≤1` |
| TC-057 | R9 / B4 / V-13b | N | 同 TC-053 | 1) rule 侧副本 root `tmp/tc-core-rollout/tc057/` 里把某展示字段的 `display` 标记去掉；2) 跑 `check-attribution --carrier rule` | `DISPLAY_UNMARKED ≥ 1` | `node scripts/common/checks/check-attribution.mjs --carrier rule --root tmp/tc-core-rollout/tc057` → exit `1` → `DISPLAY_UNMARKED : 1`；真件 → 四码全 `0`（PRD:261 原文 `\`check-attribution --carrier rule\` → 同上四码均为 0；自 B4 起生效`） |

### 4.10 B5 —— 三份 skill 回写（R10；出口 V-11、V-16）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-058 | R10 / B5 / V-16 | P | B5 已落地；改前两文件不存在（§2 第 29 行）；失败码含义单源在 `conclusions.md`（spec S-49） | 1) 查两文件；2) 查 SKILL.md 是否含可解析相对链接；3) 查 `model-contract.md` 的码表是否改为指向 `conclusions.md`；4) 跑断链检查 | 两文件存在；链接可解析；码表只剩指向、断链 0 | `Test-Path skills/modeling-conventions/references/conclusions.md` 与 `…/examples.md` → 均 `True`；`(rg -n "\(references/(conclusions\|examples)\.md\)" skills/modeling-conventions/SKILL.md).Count` → `2`；`(rg -n "conclusions\.md" skills/modeling-conventions/references/model-contract.md).Count` → `≥1` 且该文件不再重复定义码含义；`node scripts/common/checks/check-skill-refs.mjs` → exit `0` → `SKILL_REF_BROKEN : 0`（PRD:264 原文逐条） |
| TC-059 | R10 / B5 / V-16 | N | 同 TC-058 | 1) 把 `skills/` 复制到 `tmp/tc-core-rollout/tc059/`，把一处链接目标改成不存在的文件名；2) 对该 root 跑断链检查 | 断链 `≥1` → 判红 | `node scripts/common/checks/check-skill-refs.mjs --root tmp/tc-core-rollout/tc059` → exit `1` → `SKILL_REF_BROKEN : 1`；真件 → exit `0` → `SKILL_REF_BROKEN : 0` |
| TC-060 | R10 / B5 / V-16 | B | **P1-5**：V-16 要求「required 仅这两个文件，`agent-modeling`/`rule-modeling` 的 `examples.md` 为 warning」，分级当前无实现 | 1) 查检查器是否有 required / warning 两档；2) 把 3 个 `examples.md` 都不建时看报什么 | 缺 required → 红；缺 warning → 不红只提示 | `(rg -n "required\|warning" scripts/common/checks/check-skill-refs.mjs).Count` → `≥2` 且两档行为可区分（各造一例）；若只有一档 → 判红转 §7 P1-5 |
| TC-061 | R10 / B5 / V-16 | B | **P1-12 已定口径**：4 处候选目标实测不存在，属断链（spec D-9）；扫描面两类（`](` 相对链接 + 反引号路径） | 1) `--report` 跑改前存量；2) 4 条候选逐条列名；3) 逐条修到可解析后复跑 | 4 条逐条列名且修后 `SKILL_REF_BROKEN : 0`；与 PRD「3 条」的差异有解释 | `node scripts/common/checks/check-skill-refs.mjs --report` → 逐条输出 `文件:行`，须含 `agent-modeling/SKILL.md:14`、`rule-modeling/SKILL.md:14`、`rule-modeling/SKILL.md:50`、`agent-modeling/references/model-schema.md:66`；修后 `node scripts/common/checks/check-skill-refs.mjs` → exit `0` → `SKILL_REF_BROKEN : 0`；条数与 PRD 的 3 差异记入 `docs/reports/2026-12-08-core-rollout/b5-refs-report.txt` |
| TC-062 | R10 / B5 / V-16 | B | 源在 `tmp/mvp/check-skill-refs.mjs`，`tmp/` 被 gitignore（§2 第 12 行） | 1) 复制前记录源 sha256；2) 复制入库；3) 记录相对源的 diff 摘要 | 源 sha256 有记录；入库件允许按统一 CLI / 输出层改造，只要求 diff 摘要可复核，**不要求** sha256 相等 | `Get-FileHash tmp/mvp/check-skill-refs.mjs` 记入 `signoff.md`；`git diff --no-index tmp/mvp/check-skill-refs.mjs scripts/common/checks/check-skill-refs.mjs` → 差异摘要入库，判据只要求「有摘要且改动范围仅 CLI / 输出层」。**理由**：`tmp/` 一清理则「复制」不可复核；强行要求 sha256 相等会把统一 CLI 改造判成越界（PRD:209 原文 `从 \`tmp/mvp\` 复制入库（不移动，C-7 冻结）`） |
| TC-063 | R10 / B5 / V-11 | P | B5 已落地 | 跑技能自检 | 通过 | `scs check skills --root . --manifest skilldependencies/manifest.json` → exit `0`（PRD:256 原文 `\`scs check skills\` → 通过`） |

### 4.11 V-8 / V-9 / V-10 与收口（R11、R12、R13、R16）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-064 | R11 / V-8 | P | B1–B5 全部落地；对照物为 `output/agents/senior-sdet.md:3` 与 `:10`（§2 第 21 行）；比较口径由 spec 的 V-8 写死 | 1) 两行各去前缀后逐字比对；2) 跑扫描；3) 冷读八问 | 去前缀后逐字相等；扫描零违规；八问 8/8 | 比较口径：`:3` 去掉前缀 `description: `、`:10` 去掉前缀 `触发：` 之后**逐字相等**（不比对整行 `diff`，两侧前缀本就不同）；六器码全 `0`；冷读答案 `8/8` 且答题实例 id ≠ 判卷实例 id（PRD:253 原文逐条） |
| TC-065 | R11 / V-8 | N | 同 TC-064 | 1) 让试点席自己出题自己判卷（答题 id = 判卷 id）；2) 按同一比较口径复核两行；3) 统计得分 | 8/8 也判红（自证无效）；口径同一，不得一边去前缀一边比整行 | 记录两个实例 id，若相等 → 判红；两行比较必须用「去前缀后逐字相等」这一口径复核，若改用整行 `diff` → 判据失效判红。依据 PRD:253 原文 `（答题实例 id ≠ 判卷实例 id）` |
| TC-066 | R12 / V-9 | P | B2 开工前，用户已点名 1 席；判据为 §5.3 五条 | 对点名席逐条核五条判据 | 五条全满足；四门 G1–G4b 全过 | 逐条核：① 非 `senior-sdet` ② 非 `evidence-reader` ③ 算子是 `dispatchReview` ④ 同时有 `triggers[].perspective` 与 `action.scope`（B2 前口径）⑤ 无 `doGap`；再跑四门 → 全过（PRD:254 原文 + PRD:276-280 五条） |
| TC-067 | R12 / V-9 | N | 同 TC-066 | 1) 假设点名 `senior-sdet`；2) 假设点名 `evidence-reader`；3) 各核判据 | 两者均违反 1 条判据 → 判红 | `senior-sdet` 违反判据 1（PRD:276 原文 `排除 \`senior-sdet\``）；`evidence-reader` 违反判据 2（PRD:277 原文 `排除 \`evidence-reader\``）→ 任一被点名即判红 |
| TC-068 | R12 / V-9 | B | 同 TC-066；`reviewer-ui` 带 `doGap`（§2 第 17 行） | 1) 核 `reviewer-ui` 是否满足 1–4；2) 看它能否计入 V-9 主判定 | 满足 1–4 但带 `doGap` → 只作 B3b 附加复跑，不计入 V-9 | 逐条核 1–4 → 全满足；判据 5（无 `doGap`）→ 不满足 → 主判定不得用它（PRD:280 原文 `\`reviewer-ui\` 满足 1–4 但带 \`doGap\`，只作 B3b 附加复跑`；PRD:282 原文 `\`reviewer-ui\` 满足 1–4 但带 \`doGap\``） |
| TC-069 | R12 / V-9 | B | 同 TC-066；**P1-13**：判据 4 的字段在 B2 后会改名/删槽 | 1) 未点名时跑 V-9；2) B2 之后再用判据 4 的字面字段核一次 | 点名前 V-9 不得判绿；B2 后按字面字段核会「查无字段」 | 未点名 → V-9 结论必须为「未判」（不得以 MVP 的复制 subagent 顶替，PRD:284 原文 `点名前 V-9 不判绿`；PRD:254 原文 `MVP 的复制 subagent（§1.5）只证明单槽可复制，不替代本项`）；B2 后 `triggers[].perspective` 已改名 → 判据 4 须改写为 `seat.dimension`，转 §7 P1-13 |
| TC-070 | R13 / V-10 | P | 全程台账已建 | 按指标口径七项逐个取数 | 七项均有值 | 七项命令各跑一次 → 七项全有值（`席数 / token / 墙钟 / 一次通过率 / 回修轮次 / 全量检查次数 / 新增词数`，锚 `core-rollout-design.md:171` 原文 `\`席数 | token | 墙钟 | 一次通过率 | 回修轮次 | 全量检查次数 | 新增词数\``）（PRD:255 原文 `七项均有值`） |
| TC-071 | R13 / V-10 | N | 同 TC-070 | 1) 把某项改成空或 `n/a`；2) 重跑取数 | 空值 / 无理由 `n/a` → 判红 | `(rg -n "\|\s*(n/a\|-)\s*\|" <指标文件>).Count` → `0`；出现即判红（`n/a` 必须附理由，否则与「没取数」不可区分） |
| TC-072 | R13 / §3.5-5 | B | 同 TC-070；AI 五处定义见 PRD:198 | 1) 数 `ai-log.jsonl` 记录；2) 按五类分组 | 五类各 ≥1 条；无留痕的 AI 结论不算数 | 五类（归位 / 拆原子与修饰 / 词裁决 / 契约语义与取舍 / 冷读）各 `≥1`：`node -e`（按 `kind` 分组计数）→ 五类全 `≥1`（PRD:198 原文 `AI 出现五处（归位、拆原子与修饰、词裁决、契约语义与取舍、冷读），每处留 \`ai-log.jsonl\`；无留痕的 AI 结论不算数`） |
| TC-073 | R16 / 收口 | P | 任一批次落地后，工作树干净 | 跑总门禁 | exit 0 | `npm run check` → exit `0`（PRD:208 原文 `\`npm run check\` exit 0`；PRD:210 同）。**说明**：本席不预设末行文案，只判退出码 —— 上一版用例里写的具名末行属该任务特有，本任务 PRD 未给 |

---

## 5 覆盖总表（每条 TC 一行，每行指回 R）

| 批次 | R | TC 编号 | 类型 | 条数 |
|---|---|---|---|---|
| B0 | R1 | TC-001、TC-002、TC-003、TC-004、TC-005、TC-006、TC-007、TC-008、TC-009 | 3P / 4N / 2B | 9 |
| B0b | R2 | TC-010、TC-011、TC-012、TC-013、TC-014、TC-015、TC-016 | 1P / 3N / 3B | 7 |
| B1 | R3 | TC-017、TC-018、TC-019、TC-020、TC-021、TC-022、TC-023、TC-024、TC-028 | 2P / 6N / 1B | 9 |
| B1 | R15 | TC-027 | 0P / 0N / 1B | 1 |
| B1 | R16 | TC-025、TC-026 | 0P / 0N / 2B | 2 |
| B2 | R4 | TC-029、TC-030、TC-031、TC-032、TC-033、TC-034、TC-035、TC-036、TC-037、TC-038 | 2P / 4N / 4B | 10 |
| B2 / 基线 | R14 | TC-039、TC-040 | 1P / 0N / 1B | 2 |
| B3 | R5 | TC-041、TC-042、TC-043 | 1P / 1N / 1B | 3 |
| B3b | R6 | TC-044、TC-045、TC-046 | 1P / 1N / 1B | 3 |
| B3c | R7 | TC-047、TC-048 | 1P / 1N / 0B | 2 |
| B3d | R8 | TC-049、TC-050、TC-051、TC-052 | 1P / 1N / 2B | 4 |
| B4 | R9 | TC-053、TC-054、TC-055、TC-056、TC-057 | 2P / 2N / 1B | 5 |
| B5 | R10 | TC-058、TC-059、TC-060、TC-061、TC-062、TC-063 | 2P / 1N / 3B | 6 |
| 端到端 | R11 | TC-064、TC-065 | 1P / 1N / 0B | 2 |
| 换人复跑 | R12 | TC-066、TC-067、TC-068、TC-069 | 1P / 1N / 2B | 4 |
| 指标与留痕 | R13 | TC-070、TC-071、TC-072 | 1P / 1N / 1B | 3 |
| 收口 | R16 | TC-073 | 1P / 0N / 0B | 1 |
| **合计** | **R1–R16** | TC-001 至 TC-073（逐条列举，无区间） | **21P / 27N / 25B** | **73** |

**R 覆盖核对（16 个 R 全部有用例，逐行指回 R）**

| R | 需求一句话 | TC |
|---|---|---|
| R1 | B0 契约卡 9 份 + 六栏齐 + 词表入账 | TC-001…TC-009 |
| R2 | B0b `speaker` 退役且 `SEAT_ORDER` 不漂 | TC-010…TC-016 |
| R3 | B1 四检查器 + fixtures + 负例四红 | TC-017…TC-024、TC-028 |
| R4 | B2 零 diff 迁移 + 清单逐项 | TC-029…TC-038 |
| R5 | B3 内容债 4 | TC-041…TC-043 |
| R6 | B3b `doGap` 归零 | TC-044…TC-046 |
| R7 | B3c 重复 `scope` 删除 | TC-047、TC-048 |
| R8 | B3d 去「视角」后缀 | TC-049…TC-052 |
| R9 | B4 rule 同批 + 框架句单源 | TC-053…TC-057 |
| R10 | B5 三份 skill 回写 + 断链 0 | TC-058…TC-063 |
| R11 | V-8 端到端真卡 | TC-064、TC-065 |
| R12 | V-9 换人复跑点名席 | TC-066…TC-069 |
| R13 | V-10 指标七项 + AI 五处留痕 | TC-070…TC-072 |
| R14 | V-12c 受控 diff 签署 + 基线重签 | TC-039、TC-040 |
| R15 | 反例必判红 / 防假绿 | TC-027 |
| R16 | 门禁收口 + 分级跑 + 开阻断门槛 | TC-025、TC-026、TC-073 |

**差集核对（留痕写数字）**：R 共 **16** 个，TC 共 **73** 条；每个 R 至少 1 条 TC（差集 0）；每条 TC 至少挂 1 个 R（差集 0）。

---

## 6 V 覆盖核对（V-1 至 V-22 逐条）

| V | 判据摘要 | 正例 | 负例 / 边界 |
|---|---|---|---|
| V-1 | 契约覆盖 100%（缺栏 0） | TC-001、TC-002 | TC-003、TC-005、TC-006 |
| V-2 | 反例必须判红 | TC-024 | TC-004 |
| V-3 | 槽名与算子参数无违规 | TC-017 | TC-018 |
| V-4 | 两处同源 14/14 | TC-030（零 diff 的等价物） | TC-019、TC-036 |
| V-5 | 内容不在代码 | TC-041 | TC-042、TC-043 |
| V-6 | 跨席无同义副本 | TC-029（清单项） | TC-031、TC-032、TC-033 |
| V-7 | 负例对照四红 | TC-024 | TC-018、TC-019、TC-020 |
| V-8 | 端到端一张真卡 | TC-064 | TC-065 |
| V-9 | 换人复跑 | TC-066 | TC-067、TC-068、TC-069 |
| V-10 | 指标可复算 | TC-070 | TC-071、TC-072 |
| V-11 | skill 自检 | TC-063 | TC-028 |
| V-12a | B2 零 diff | TC-030 | TC-036、TC-038 |
| V-12b | 迁移清单逐项落实 | TC-029 | TC-031、TC-032、TC-033、TC-034、TC-035、TC-037 |
| V-12c | 四批可控（3 条签署块 + 4 条 commit sha + 基线重签） | TC-040 | TC-039 |
| V-13a | 归属违规 0（agent） | TC-017、TC-029 | TC-020、TC-021、TC-022、TC-023、TC-037 |
| V-13b | 归属违规 0（rule） | TC-053 | TC-057 |
| V-14 | 词表入账不可绕过 | TC-007 | TC-008、TC-009 |
| V-15 | rule 复跑同一套门 | TC-053 | TC-055 |
| V-16 | skill 引用可解析 | TC-058 | TC-059、TC-060、TC-061、TC-062 |
| V-17 | 债 4 落地 | TC-041 | TC-042、TC-043 |
| V-18 | `doGap` 清零 | TC-044 | TC-045、TC-046 |
| V-19 | 重复 `scope` 删除 | TC-047 | TC-048 |
| V-20 | rule 框架句单源 | TC-054 | TC-055、TC-056 |
| V-21 | Q-7b 去后缀 | TC-049 | TC-050、TC-051、TC-052 |
| V-22 | `speaker` 退役 | TC-010 | TC-011、TC-012、TC-013、TC-014、TC-015、TC-016 |

**未覆盖的 V**：无（V-1…V-22 共 22 个 V 号，其中 V-12 拆为 a/b/c、V-13 拆为 a/b，合计 25 个判据行，逐行有正例与负例/边界）。

**批次出口核对**：B0 = V-1、V-2、V-14（TC-001…TC-009）；B0b = V-22（TC-010…TC-016）；B1 = V-3、V-4、V-7、V-13a（TC-017…TC-028 中含 R15/R16 的 3 条）；B2 = V-4、V-6、V-12a、V-12b、V-13a（TC-029…TC-038）；B3 = V-5、V-17（TC-041…TC-043）；B3b = V-18（TC-044…TC-046）；B3c = V-19（TC-047、TC-048）；B3d = V-21（TC-049…TC-052）；B4 = V-13b、V-15、V-20（TC-053…TC-057）；B5 = V-11、V-16（TC-058…TC-063）；全程 = V-8、V-9、V-10、V-12c（TC-039、TC-040、TC-064…TC-072）；收口 = TC-073。

---

## 7 已知 P1 与待确认清单（只记录，不擅自改 PRD）

> 处理口径：本节只列「PRD 现存缺陷 + 本席证据 + 建议交给 spec 的处理方式」，不修改 PRD 一个字。

| # | 缺陷 | 证据锚 | 影响 | 交 spec 的处理 |
|---|---|---|---|---|
| P1-1 | V-1…V-17 全是**裸命令**（`check-contracts --carrier agent --report`），没有 `node` 前缀与落点路径 | PRD:246 原文 `\`check-contracts --carrier agent --report\` → 缺栏 0`；实际四器不存在（§2 第 11 行） | 判据不可直接执行，谁跑都「找不到命令」 | spec 的标准判据表统一写 `node scripts/common/checks/<name>.mjs --carrier <c>`，并把它写进运行手册 |
| P1-2 | `vocab-approvals.jsonl` 当前**不存在** | §2 第 28 行（范围全仓、Glob 模式 `**/vocab-approvals.jsonl`、结果 0 个文件）；PRD:262 已引用该文件 | V-14 的判据指向空文件，等于「查无对象」 | spec 已钉死路径 `data/docgen/models/vocab-approvals.jsonl` 与行格式六要素（见 TC-009） |
| P1-3 | V-12c 的证据落在 `.session/reviews/…`，而 `.session/` 被 gitignore | `.gitignore:12` 原文 `.session/`；PRD:259 原文 `四批 diff 在 \`.session/reviews/<YYYY-MM-DD>-panel-<slug>/\`` | 签署行不入库 → 交付审计读不到，「受控」不可交付 | spec 要求签署块落 `docs/reports/2026-12-08-core-rollout/signoff.md` 并入库，B3b 与 B3c 共用一块（3 条签署块 + 4 条 commit sha）；TC-039 专测此点 |
| P1-4 | V-20 只给义务句命令，定义句只在括号里提「同为 2 处」，无独立机判 | PRD:268 原文 `Grep '义务（全部成立才合规；缺一件 = 不合格）' … → ≤ 1 处（现 2 处：\`body.ts:31\`、\`:55\`；「定义（读判据前先看）」同为 2 处 \`:37\`、\`:58\`）` | 只收义务句、遗留定义句 → V-20 仍绿 | spec 补一条独立命令（TC-056 已给） |
| P1-5 | V-16 要求 required / warning 两级，`check-skill-refs` 分级未实现 | PRD:264 原文 `required 仅这两个文件，\`agent-modeling\` / \`rule-modeling\` 的 \`examples.md\` 为 warning` | 分级不实现时，「缺 warning」会被判成红或完全不报 | spec 把两级写进检查器接口（TC-060） |
| P1-6 | V-12a 的 `git diff output/` 在 `output/` 被 gitignore 且未跟踪时**恒空** | `.gitignore:31` 原文 `# ── 生成物（Q-1 = ignored）：docgen 只写 output/，CI 先生成再校验 ──────`、`:33` 原文 `output/`；PRD:257 原文 `B2 批 \`git diff output/\` 为空` | 判据失能：改没改都给空 → 零 diff 可被「什么都没改」冒充 | spec 改用「生成前后 sha256 快照比对」（TC-030），并把 `git ls-files output/` 是否为空写成前置 |
| P1-7 | V-18 / V-19 / V-21 的 `git diff --word-diff <sha> -- output/agents` 与 P1-6 同源；且基线 sha 依赖批次顺序 | PRD:266 原文 `对照「B3 完成后的基线 sha」跑 \`git diff --word-diff <sha> -- output/agents\``；PRD:267/269 同形 | 同上；另：若四批合并在一个提交里，差异不可切分，「每席仅后缀删除」判不出 | spec 规定四批必须**分四提交**并各自留 sha；比对改用快照 |
| P1-8 | V-18 的扫描面含 `_baseline.json`（现 6 处 / 3 席 × index+baseline），而 B3b 正文只说「3 席」 | §2 第 17 行（`(rg -n "\"doGap\"" data/docgen/models/agents/jsons).Count` → `6`）；PRD:212 原文 `3 席 \`doGap\` 空格归一` | 只改 index 会留 3 处，V-18 判红但 B3b 文本没要求改基线 | spec 明写「index + `_baseline.json` 同时清」（TC-045） |
| P1-9 | V-12b 的 `display` 期望值 `14/14/10` 未写口径（席数 vs 出现次数） | §2 第 20 行（`seatPrefix` 现 198 次 / 30 文件；`landingLabel` 10 席）；PRD:258 原文 `\`display\` 标记（\`seatPrefix\` 14 / \`category\` 14 / \`landingLabel\` 10）逐项相等` | 按出现次数对 `14` 会永远判红；按席数对才成立 | spec 写死「口径 = 去重到席（`rg -l` 计数）」（TC-037） |
| P1-10 | B0b 出口 `rg -n "'speaker'" src/` 与现状 11 个文件命中冲突，且原白名单里的 `shared.schedules.speaker`、通用 `seat.speaker` 不命中单引号检索 | §2 第 10 行；PRD:208 原文 `\`rg -n "'speaker'" src/\` 不再命中席名定义（仅允许 \`shared.schedules.speaker\`、\`schedule: 'speaker'\` 与通用 \`seat.speaker\` 示例）` | 出口判据不可达；施工可能为凑 0 去改无关 fixture | spec 把白名单收为两形态（`schedule: 'speaker'` + 标 `dummy` 的测试数据），改点用 `rg -l "'speaker'" src` 取全集，并补 `agents-frozen.json:71,143`（TC-015、TC-016） |
| P1-11 | B0b 改点清单只列 5 个测试文件，实测 7 个测试文件含 `speaker`（`src` 全量 11 个文件） | §2 第 10 行（多出 `args.test.ts:8`、`render-version.test.ts:27`） | 漏改会留下 `'speaker'` 命中或测试脆弱 | spec 以「命令取全集」代替手写清单：`rg -l "'speaker'" src`（并入 D-10） |
| P1-12 | B5「修当前 3 条断链」未点名位置；本席检索到 4 处跨技能引用候选 | §2 第 30 行（`agent-modeling/SKILL.md:14`、`rule-modeling/SKILL.md:14`、`:50`、`agent-modeling/references/model-schema.md:66`） | 「修 3 条」与实测 4 处对不上，验收会争 | spec 用 `check-skill-refs --report` 出改前存量并逐条列名（TC-061） |
| P1-13 | V-9 §5.3 判据 4 用 `triggers[].perspective` 与 `action.scope`，但这两个字段在 B2 里被改名 / 删槽；判据 3「算子是 `dispatchReview`」无机判命令 | PRD:279 原文 `**同时有 \`triggers[].perspective\` 与 \`action.scope\`**：复刻 \`respondent-dev\` 的「\`scope\` 双写」条件`；PRD:278 原文 `**算子是 \`dispatchReview\`**` | 若点名在 B2 之后做，判据 4 查无字段；判据 3 无法机械判 | spec 写明「点名必须在 B2 开工前完成」（PRD:284 已定），并把判据 4 改写成 `seat.dimension` 存在 + `scope` 曾存在的历史核对；判据 3 给命令（TC-069） |
| P1-14 | §3.5 第 7 条的 T0–T3 耗时是**目标值**，且当前无分级运行载体 | PRD:200 原文 `以上为**目标值**，首轮实测后回填`、`禁止把 \`npm run check\` 挂到保存或提交热路径` | 「<100ms」类判据在首轮无法判；`.git/hooks` 用 `git status` 也判不出挂没挂 | spec 把运行手册落 `docs/reports/2026-12-08-core-rollout/runbook.md`、只写目标值不要求回填，hooks 改用 `Test-Path .git/hooks/pre-commit` + `Select-String -Path .git/hooks/* -Pattern 'npm run check'`（TC-026） |

---

## 8 给开发的建议

> 建议项**不进验收**；每条给「建议 / 触发用例 / 采纳与否 / 理由」。

| # | 建议 | 触发用例 | 采纳与否 | 理由 |
|---|---|---|---|---|
| 1 | spec 的验收表把 25 个判据行（22 个 V 号，V-12 拆 a/b/c、V-13 拆 a/b）全部写成「`node scripts/common/checks/<name>.mjs` + 期望输出」，不留裸命令 | TC-017…TC-024、TC-029、TC-041、TC-053 | 建议采纳 | 四器当前不存在（§2 第 11 行），裸命令在任何一个干净工作区都跑不起来；判据不可执行 = 验收不可做 |
| 2 | 零 diff 与受控 diff 一律用「生成前后 sha256 快照」而非 `git diff output/` | TC-030、TC-036、TC-038、TC-044、TC-049 | 强烈建议采纳 | `output/` 被 `.gitignore:33` 覆盖，`git diff` 恒空，「零 diff」会退化成恒真判据（P1-6） |
| 3 | 四批改字节（B3/B3b/B3c/B3d）必须分四个提交并各留 sha | TC-043、TC-044、TC-047、TC-049 | 建议采纳 | 差异切分依赖有序 sha；合并提交后「每席仅 1 处」「⊆ 11 张卡」都判不出（P1-7） |
| 4 | B0b 先跑 `rg -l "'speaker'" src --glob "*.test.ts"` 取全集，再改 | TC-015、TC-016 | 建议采纳 | PRD 手写 5 个文件，实测 7 个（P1-11）；手写清单必漏 |
| 5 | `check-attribution` 的三处 `display` 负例要分别造，不要合成一个 fixture | TC-023 | 建议采纳 | 三种展示字段的读取点不同（`seatPrefix` 在节点、`landingLabel` 只 10 席），合成一个 fixture 会漏掉 `landingLabel` 这一支 |
| 6 | `doGap` 清理把 `_baseline.json` 一起改，并在 B3b 出口写明 | TC-044、TC-045 | 建议采纳 | V-18 扫描面含基线文件，只改 index 会留 3 处（P1-8） |
| 7 | B2 的 `，逐条` / `写回 ` 迁移要配一条「句序不变」的 sha 比对用例 | TC-036 | 建议采纳 | 这是 B2 唯一会让产物变字的路径；句序一变零 diff 立刻破，且不易定位 |
| 8 | `check-skill-refs` 复制入库前先记录源 sha256 | TC-062 | 建议采纳 | 源在 gitignored 的 `tmp/`，清理后「复制」不可复核（P1-12 同区） |
| 9 | V-9 点名席在 B2 开工前用五个判据跑成一张小表存档（席名 / 五条判定 / 谁点名 / 时间） | TC-066、TC-069 | 建议采纳 | 判据 4 引用的字段 B2 后会消失，事后无法复算（P1-13） |
| 10 | 指标七项里给「误报数」单独一行 | TC-025、TC-070 | 建议采纳 | 开阻断门槛是「≥3 次真实改动且误报 = 0」，误报不进指标就没法判门槛 |
| 11 | 把 11 个未登记 id 的处置拆成「补词 8 + 删引用 3」这种可核形式，不要只写「全部入册」 | TC-007、TC-009 | 待用户裁定 | PRD:324 原文给的是「补词 or 删引用」二选一，但没给每个 id 的归属；属口径变更，需用户定 |
| 12 | 冷读八问的答题实例与判卷实例都写进 `ai-log.jsonl` | TC-064、TC-065 | 建议采纳 | 只记得分不记实例 id，「自证」无法被检出 |

---

## 9 本席清单自核（10 项，逐行给原文摘句）

| # | 条目 | 原文摘句（依据锚） | 判定 |
|---|---|---|---|
| 1 | 输入空间核对 | PRD:7 原文 `\`data/docgen/models/agents/\`、\`data/docgen/models/rules/\`、\`src/docgen/\` 的渲染与校验、\`output/agents\|rules/\` 产物、\`skills/{modeling-conventions,agent-modeling,rule-modeling}\``（输入面五处，本文件 §4 按批逐处落到 TC） | hit |
| 2 | 状态与转移核对 | PRD:208 原文 `席数 15→14`；PRD:51 原文 `产物：\`(Get-ChildItem output/rules -Filter *.md -File).Count\` → 输出 \`1\``（15→14、1→5 两个状态转移，分别由 TC-010/TC-014 与 TC-053 判） | hit |
| 3 | 失败面核对 | PRD:195 原文 `回边按码走：失败码 → 阶段映射固定，不按阶段名称猜谁该修`；PRD:196 原文 `每门 2 轮，全链上限 = 门数 × 2（计数键 =（失败码, 席）），超限置 \`escalated\` 并阻断，防活锁`（失败面与上限都进 TC-025/TC-027 的判据） | hit |
| 4 | 判据来源核对 | PRD:246 原文 `\`check-contracts --carrier agent --report\` → 缺栏 0`；`core-rollout-design.md:179` 原文 `契约卡：语义 / 值域 / 必填空值 / 来源 / 失败码 / 正反例`（判据来自 PRD §5.2 + design 六栏，两个不同文件） | hit |
| 5 | 确定性核对 | PRD:59 原文 `\`TRIGGER_SHARED_SINGLE_USE : 0 个文件\``；`scripts/check-all.mjs:369` 原文 `const seats = listSeats().sort()`（门与席集合都是确定性取数，不依赖人工勾选） | hit |
| 6 | 回归资产核对 | `src/docgen/models/agents/source.ts:29` 原文 `throw new Error(\`MODEL_SEAT_DRIFT: SEAT_ORDER 缺 [${missingSeats.join(',')}] / jsons 多 [${extraSeats.join(',')}]\`)`；`package.json:32` 原文 `"agents:baseline:check": "node src/docgen/models/agents/scripts/update-baseline.ts --check --all",`（两条现成回归资产，TC-011/TC-012/TC-040 直接复用） | hit |
| 7 | 判别力核对 | `source.ts:26` 原文 `const missingSeats = SEAT_ORDER.filter((s) => !MODEL_SEATS.includes(s))`（双向过滤保证「只删一侧」必红；TC-011 与 TC-012 成对设计，单向检查会被漏） | hit |
| 8 | 盲点雷达核对 | `.gitignore:33` 原文 `output/`；`.gitignore:12` 原文 `.session/`；`.gitignore:29` 原文 `tmp/`（三条 gitignore 正是本任务「零 diff / 受控 diff / 夹具」三类证据的落点，被判据依赖的路径恰好不可观测 → 已列 P1-3、P1-6、P1-7） | hit |
| 9 | 覆盖账核对 | PRD:25 原文 `跨席扩验 14/14（B0b 后）`；PRD:258 原文 `清单缺项即红（防「什么都没迁也零 diff」）`（覆盖账按「席数 × 项数」记，TC-029 与 TC-031 一正一反把「零 diff 但没迁」这条假绿堵住） | hit |
| 10 | 出题分支覆盖核对 | PRD:231 原文 `V-13a、V-13b \| B1（建器）/ B2（\`CONTENT_NOT_ID\`、\`DISPLAY_UNMARKED\`）/ B3b（布局）/ B3c（重复 \`scope\`）/ B4（rule 侧）`（同一功能按批次与载体分五个分支出题：TC-020…TC-023 管 B1/B2、TC-044…TC-046 管 B3b、TC-047/048 管 B3c、TC-057 管 B4，五个分支都有 TC） | hit |

---

## 10 用例统计

| 类别 | 条数 | 用例编号 |
|---|---|---|
| 正例 P | **21** | TC-001、TC-002、TC-007、TC-010、TC-017、TC-024、TC-029、TC-030、TC-040、TC-041、TC-044、TC-047、TC-049、TC-053、TC-054、TC-058、TC-063、TC-064、TC-066、TC-070、TC-073 |
| 负例 N | **27** | TC-003、TC-004、TC-006、TC-008、TC-011、TC-012、TC-013、TC-018、TC-019、TC-020、TC-021、TC-022、TC-023、TC-031、TC-032、TC-033、TC-036、TC-042、TC-045、TC-048、TC-050、TC-055、TC-057、TC-059、TC-065、TC-067、TC-071 |
| 边界 B | **25** | TC-005、TC-009、TC-014、TC-015、TC-016、TC-025、TC-026、TC-027、TC-028、TC-034、TC-035、TC-037、TC-038、TC-039、TC-043、TC-046、TC-051、TC-052、TC-056、TC-060、TC-061、TC-062、TC-068、TC-069、TC-072 |
| 合计 | **73** | TC-001 至 TC-073，逐条列举、无区间 |
| 硬指标核对 | 负例 + 边界 = 27 + 25 = **52** ≥ 正例 **21** → **满足**「负例与边界条数 ≥ 正例条数」 | — |
| V 覆盖核对 | V-1…V-22 共 22 个 V 号（V-12 拆 a/b/c、V-13 拆 a/b，合计 **25 个判据行**），**逐行至少 1 条正例 + 1 条负例/边界**，明细见 §6 | — |
| R 覆盖核对 | R1–R16 共 **16** 个，每个 ≥1 条 TC，差集 **0**（§5） | — |
| 指定必覆盖项核对 | 契约卡缺失（TC-003）/ 反例不红（TC-004、TC-024）/ slots 自由文本（TC-018）/ single-source 两处不一致（TC-019）/ attribution 四码含 `DISPLAY_UNMARKED`（TC-020…TC-023）/ B0b `SEAT_ORDER` 漂移（TC-011、TC-012）/ B2 零 diff（TC-030、TC-031、TC-036、TC-038）/ B3d 去后缀（TC-049…TC-052）/ B4 框架句（TC-054…TC-056）/ B5 断链（TC-058、TC-059、TC-061）/ V-9 点名席（TC-066…TC-069） | **11 项全部有对应用例** |

---

## 11 附录

### 11.1 判据命令速查（V 系列照抄 PRD §5.2，前缀按 P1-1 补）

| 用途 | 命令 |
|---|---|
| V-1 | `node scripts/common/checks/check-contracts.mjs --carrier agent --report` → 缺栏 `0` |
| V-2 | `node scripts/common/checks/check-contracts.mjs --carrier agent --run` → exit `0` 且 `CONTRACT_EXAMPLE_FAIL : 0`；注入 fixture 副本（`--root tmp/tc-core-rollout/tc004`）→ exit `1` 且 `CONTRACT_EXAMPLE_FAIL : 1` |
| V-3 | `node scripts/common/checks/check-slots.mjs --carrier agent` → exit `0` 且 `SLOT_UNREGISTERED : 0` |
| V-4 | `node scripts/common/checks/check-single-source.mjs --carrier agent --tier T1` → exit `0` 且 `RENDER_DRIFT : 0` + `scan_scope=<glob> seats_scanned=14` |
| V-5 | 同上 → `CONTENT_IN_CODE : 0` |
| V-6 | 同上 → `SAME_TEXT_ACROSS_SEATS : 0` |
| V-7 | 四器各注入一例（默认阻断模式）→ exit `1` 且分别得 `SLOT_UNREGISTERED : 1` / `CONTRACT_EXAMPLE_FAIL : 1` / `RENDER_DRIFT : 1` / `STRUCT_FIELD_IN_DATA : 1` |
| V-8 | `:3` 去 `description: `、`:10` 去 `触发：` 后逐字相等 + 六器全 `0` + 冷读 `8/8`（答题 id ≠ 判卷 id） |
| V-9 | 按 §5.3 五条点名 → 四门 G1–G4b 全过 |
| V-10 | 七项指标命令各一次 → 七项均有值（锚 `core-rollout-design.md:171`） |
| V-11 | `scs check skills --root . --manifest skilldependencies/manifest.json` → exit `0` |
| V-12a | 生成前后 `output/agents/*.md` sha256 比对 → 差异 `0`（替代 `git diff output/`，见 P1-6） |
| V-12b | 六组计数：`manner.kind=criteria 14` / `notFor ≥1 席` / `join 3` / `seat.dimension 11` / `display 14·14·10（席数口径）` / 取值 ∈ `shared.dimensions` |
| V-12c | `docs/reports/2026-12-08-core-rollout/signoff.md` 3 条签署块（`^| B3` → `3`）+ 4 条 commit sha（`^| sha` → `4`）+ 基线重签 `4`（B3b 与 B3c 共用一块，见 spec S-26 / P1-3） |
| V-13a / V-13b | `node scripts/common/checks/check-attribution.mjs --carrier agent\|rule` → 四码全 `0` |
| V-14 | `node scripts/common/checks/check-vocab.mjs --carrier agent` → `TRIGGER_ID_UNREGISTERED : 0`、`VOCAB_NOT_APPROVED : 0`；`data/docgen/models/vocab-approvals.jsonl` 每词一行 |
| V-15 | 三条 `--carrier rule` 均 exit `0` + 四段逐字节相等 + 5 张产物 |
| V-16 | 两文件存在 + SKILL.md 相对链接可解析 + `node scripts/common/checks/check-skill-refs.mjs` → `SKILL_REF_BROKEN : 0`；负例注入 1 条 → exit `1` + `SKILL_REF_BROKEN : 1` |
| V-17 | `CONTENT_IN_CODE : 0` + `--report` 列出新增 id `≥1` |
| V-18 | `(rg -n "\"doGap\"" data/docgen/models/agents/jsons).Count` → `0` + word-diff ⊆ 3 席 × 1 空格 |
| V-19 | `(rg -n "\"scope\"" data/docgen/models/agents/jsons/evidence-reader/index.json).Count` → `0` + 卡面无「取证取证」 |
| V-20 | 义务句 `≤1` **且** 定义句 `≤1`（补命令，见 P1-4）+ 产物 sha256 差异 `0` |
| V-21 | `shared.dimensions` 值无「视角」+ word-diff ⊆ 11 张 reviewer 卡 |
| V-22 | 五条：两 `Test-Path` `False`、`speaker-round` `0`、`shared.schedules.speaker` `11`、席数 `14` |

### 11.2 术语与用例的对应（防止「术语表有、用例没用」）

| 术语 | 落到哪些用例 |
|---|---|
| 契约卡 / 六栏 | TC-001、TC-002、TC-003、TC-005、TC-006 |
| 归属三问 / 四码 / 旧六码 | TC-020、TC-021、TC-022、TC-023、TC-028、TC-057 |
| 四个检查器 / 负例对照 | TC-017、TC-018、TC-019、TC-024 |
| 门 G1–G4b / `pass_with_log` / 回修上限 | TC-008、TC-027、TC-066 |
| 词表入账 / `TRIGGER_ID_UNREGISTERED` | TC-007、TC-008、TC-009、TC-013 |
| `seat.dimension` / `join` 枚举 / `doGap` | TC-029、TC-033、TC-034、TC-044…TC-046 |
| 零 diff / 受控 diff / 基线重签 | TC-030、TC-036、TC-038、TC-039、TC-040 |
| 冷读八问 / 点名席 / 留出分 | TC-064、TC-065、TC-066…TC-069 |
| 判据失能 / `display` 标记 | TC-037、TC-038、TC-039、TC-056、TC-060 |
| T0–T3 / L1–L4 / 开阻断门槛 | TC-025、TC-026 |
| 断链 / 别名表 | TC-028、TC-058、TC-059、TC-061、TC-062 |

### 11.3 正文问题项

正文问题项：全过、无问题。已核项：五要素（覆盖 / 前置 / 步骤 / 预期 / 判据）73 条齐（TC-001…TC-073）；R 编号 16 个且每条 TC 都挂 R；覆盖总表每行指回 R（§5）；负例 + 边界 52 ≥ 正例 21；文件头含设计档「全量」、N=3、编写者 senior-sdet、三方不等独立性声明。已知缺陷不属「正文问题」而属 PRD 缺陷，已全部转入 §7（P1-1…P1-14），不在此重复。

### 11.4 附录问题项

附录问题项：全过、无问题。附录三节（11.1 命令速查、11.2 术语对应、11.3 正文问题项）均有实际内容：11.1 覆盖 25 个判据行（V-1…V-22，V-12 拆三条、V-13 拆两条）；11.2 的每个术语都能指到 ≥1 条 TC；无占位符、无「待补」。
