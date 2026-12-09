# spec-testcase-gate 并入 designing-testcase-first —— 测试用例（testcase）

> **状态**：草案（待评审）
>
> **设计档**：全量；**N**：3（依据：本任务改 `skilldependencies/manifest.json`，命中定级表「全量②」——`skills/designing-testcase-first/references/tiers.md:10` 原文含 `skilldependencies/manifest.json`）
>
> **来源 PRD**：`docs/prd/20261208144024-spec-testcase-gate-merge/index.md`（下文简称 PRD，行号均指该文件）
>
> **对应 spec**：`docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design.md`
>
> **编写者**：senior-sdet。**独立性声明**：本文件由 senior-sdet 在全新上下文独立编写，未参与 PRD / 研究稿 / spec 写作，未参与后续施工；本席不等同于 spec 作者，也不等同于施工者。
>
> **落点**：`docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design-testcase.md`（本席本次唯一写入文件）
>
> **适用范围**：`d:\Seed\retro-skills` 工作区的 `skills/`、`skilldependencies/`、`docs/guide/` 三个活目录，以及本次交付物自身；**不含**仓外安装副本（agent-assets-sync）与 `D:\Seed\bak_markdown`
>
> **回答目标**：把 `spec-testcase-gate` 并入 `designing-testcase-first` 之后，「11 条细则是否齐、判据是否单源、触发面是否按 C 方案、旧技能是否退场、活引用是否清零、仓库门是否绿」这六件事能不能被机械判出来
>
> **未授权不查**：本席无命令权限（不跑任何命令，见 §1 第 4 行）。下文所有仓库读数均来自 Read / Glob / Grep，复跑命令交审核方；本席未执行任何命令，故不产生命令输出型证据。

---

## 0 术语表（每个术语给中文解释）

| 术语 | 中文解释 |
|---|---|
| binding-check | 本次新建的细则载体文件 `skills/designing-testcase-first/references/binding-check.md`；研究稿 §3.5 筛出的 11 条细则写在这里 |
| 门 1 | 「覆盖闭合」门：testcase 的每条 TC 在 spec 的 S 条款表里有行、每行 S 有条款与 TC 与落点、spec 不引用不存在的 TC；四个方向对完差集为空才放行 |
| 四个方向差集 | TC 未被 S 引用 / S 没挂 TC / S 没落点 / 引用了不存在的 TC，四者各自的差集 |
| S 条款表 | spec 里的 `S 编号 / 条款 / TC / 落点` 四列表，是「全覆盖」的唯一凭据（列序固定） |
| R 承接表 | spec 里的「R 编号 → 承接的 testcase 用例 → 技术落点」表；**只有它不算覆盖闭合** |
| 落点白名单 | 落点只许指向本任务的真实交付物目录（`skills/` / `src/` / `scripts/` / `data/` / `skilldependencies/` / `docs/reports/` / `docs/guide/` / `docs/devworkflows/` / `README.md`），不得指向 `docs/superpowers/specs/` 或本 pair 自身（本 pair = 同一任务的 spec 与 testcase 两份文件） |
| 降级（无子代理） | 环境里开不出独立子代理时，只能产出**草稿**并在文件头标「降级模式」，不得定稿 |
| 来源不豁免 | 子代理、脚本、模板、AI 生成的 spec 与用例，同样要过绑定检查，不因「是自动生成的」而免检 |
| 留痕数字 | 对表结果必须写具体数字（差集 0、TC n 条、S m 行），不得只写「已核」 |
| 活目录 | 本次允许改、也允许作为验收扫描面的三个目录：`skills/`、`skilldependencies/`、`docs/guide/` |
| 冻结件 | 只增不改、或已过期但仍冻结的历史件：`docs/testRefFiles/` 下的夹具、`answers.json` 答案键 |
| 仓外安装副本 | 装到本仓之外的技能副本（如 agent-assets-sync 的 skills 目录）；本仓无法也不应替它改，不纳入验收 |
| 探索稿 | 文件头标「探索稿」的 spike 类 spec；免绑定检查、不进 plan（C 方案口径） |
| C 方案 | 触发面口径：任何要进 plan 的 spec（含存量修订）都走本流程；「探索稿」免绑定、不进 plan |
| 批次（B0–B3） | PRD §4 的落地顺序：B0 建载体、B1 改正文与模板、B2 切引用与删旧、B3 全量验收 |
| 判据失能 | 判据扫到 0 个对象仍报「通过」；此时「0 条」证明的是没扫到东西，不是合格 |
| 夹具（fixture） | 为验证「判据能不能拦住违规」而临时构造的副本，落 `tmp/tc-gate-merge/`（`tmp/` 被 gitignore：`.gitignore:29` 原文 `tmp/`），不污染被跟踪件 |
| 正例 / 负例 / 边界 | 正例 = 合规状态应判过；负例 = 明确违规状态应判红；边界 = 合规与违规的临界形态，判据容易失效的位置 |

---

## 1 交付物声明（写入范围 / 越界处置 / 命令）

| # | 声明项 | 内容 |
|---|---|---|
| 1 | 本轮写入文件 | 只有 `docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design-testcase.md` 一个 |
| 2 | 未写入 | 未改 PRD、未写 spec、未写 plan、未改 `skills/`、`skilldependencies/`、`docs/guide/`、`docs/`、`data/`、`scripts/`、`progress.md`、`gate-record.md`；未新建夹具目录（夹具只在用例「步骤」里由执行方建） |
| 3 | 越界处置动作 | **0 项**。本轮无越界写入，故无越权清单（无改前 / 改后 sha256）、无待复原文件、无复算请求 |
| 4 | 命令执行 | 本席无命令权限（不跑任何命令）。本文件出现的仓库事实均来自 Read / Glob / Grep，锚见 §2；「判据」栏给的是供施工方与审核方执行的命令，不是本席的执行记录 |
| 5 | git 写操作 | 本席不执行任何 git 写操作（不 commit、不 checkout、不 restore）；负例用例若需临时改动被跟踪件，一律改为「复制到 `tmp/` 后改副本」，复原动作不由本席执行 |
| 6 | 与 spec 的关系 | spec 已产出（同批交付）。本文件的判据只依赖 PRD §5.2 的 13 条 V 与 PRD / 研究稿的原文，不依赖 spec 的节号；spec 若给 11 条换了小节标题措辞，须同批更新 §3.1 的词表（见假设 A-1） |

---

## 2 事实基线与依据锚

> 口径：读数为 Read / Glob / Grep 结果；「复跑命令」列给审核方独立复算。行号以读取当时为准，施工后若漂移以命令定位为准。
>
> 依据锚来源 ≥ 2 个不同文件：PRD、研究稿、`skills/designing-testcase-first/*`、`skilldependencies/*`、`docs/guide/*`、`.gitignore`。

| # | 事实 | 值 / 原文摘句 | 锚（path:line + 原文） | 复跑命令（审核方） |
|---|---|---|---|---|
| 1 | 技能登记数与 gate 条目 | 16 个技能，manifest 含 `spec-testcase-gate` | `skilldependencies/manifest.json:3` 原文含 `"skills": ["designing-testcase-first"` 与 `"spec-testcase-gate"`；PRD:29 原文含 `首行 16 true` | `node -e "const m=require('./skilldependencies/manifest.json');console.log(m.skills.length, m.skills.includes('spec-testcase-gate'))"` → `16 true` |
| 2 | 待建载体不存在 | `references/binding-check.md` 当前不存在；该技能目录共 5 个文件 | `skills/designing-testcase-first/references/` 下只有 `tiers.md`、`spec-patch.md`（Glob `skills/designing-testcase-first/**/*` → 5 条：SKILL.md、references/tiers.md、references/spec-patch.md、assets/spec-template.md、assets/revision-log.md） | `Test-Path skills/designing-testcase-first/references/binding-check.md` → `False`；`(Get-ChildItem skills/designing-testcase-first -Recurse -File).Count` → `5` |
| 3 | V-2 改前实测 3 处 | 「差集非空即」在 designing 内 3 行 | `skills/designing-testcase-first/references/tiers.md:29` 原文含 `差集非空即红`；`skills/designing-testcase-first/SKILL.md:45` 原文含 `差集非空即不合格`；`skills/designing-testcase-first/assets/spec-template.md:25` 原文含 `对完差集非空即不合格` | `(rg -n "差集非空即" skills/designing-testcase-first).Count` → `3`（与 PRD:167 原文 `改前实测 3 处` 一致） |
| 4 | 模板残留旧阈值 | 模板写 10 条 | `skills/designing-testcase-first/assets/spec-template.md:30` 原文 `单行挂 TC 不超过 10 条` | `(rg -n "10 条" skills/designing-testcase-first).Count` → `1` |
| 5 | 正文已是 ≤3 | 正文一处 | `skills/designing-testcase-first/SKILL.md:56` 原文 `每行 S 挂 TC 且单行 ≤3 条` | `(rg -n "单行 ≤3 条" skills/designing-testcase-first).Count` → `1` |
| 6 | 陈旧机械兜底句 | 改前 3 行写 `check-plan`（不止 PRD 点名的 SKILL.md:62） | `skills/designing-testcase-first/SKILL.md:62` 原文含「由 check-plan.mjs map 机械兜底」；`skills/designing-testcase-first/references/tiers.md:31` 原文含「机械判据（原 check-plan.mjs map）已随 dev-workflow 于 2026-12-08 归档到仓外」；`skills/designing-testcase-first/references/tiers.md:41` 原文含「（check-plan map 报 missing 0 dangling 0）」 | `(rg -n "check-plan" skills/designing-testcase-first).Count` → `3`（PRD:175 要求改后为 `0`，故三处都要改） |
| 7 | 指针漏 S 条款表 | 骨架指针列 6 项，无「S 条款表」 | `skills/designing-testcase-first/SKILL.md:19` 原文含「spec 骨架（头部含设计档与 N、R → testcase 承接表、技术方案、验收判据、check 使用点表、修订记录）→ assets/spec-template.md」 | `(rg -n "S 条款表" skills/designing-testcase-first/SKILL.md).Count` → `0`（改前） |
| 8 | 协作面仍点名 gate | 协作面表有一行对象是 gate | `skills/designing-testcase-first/SKILL.md:29` 原文含 `\| spec-testcase-gate \| testcase 命名与六条绑定判据（第 6 条为覆盖闭合） \|` | `(rg -n "spec-testcase-gate" skills/designing-testcase-first/SKILL.md).Count` → `1` |
| 9 | 模板命名指向外部技能 | spec 模板把命名指向 gate 判据 1 | `skills/designing-testcase-first/assets/spec-template.md:5` 原文含「命名按 spec-testcase-gate 判据 1」 | `(rg -n "spec-testcase-gate" skills/designing-testcase-first/assets/spec-template.md).Count` → `1` |
| 10 | 指南 5 处引用 + 16 节 | 结构图 / 套系表 / 两张依赖表 / 第 11 节 | `docs/guide/skills/README.md:18` 原文含 `SG["spec-testcase-gate<br/>spec 与 testcase 绑定"]`；`:64` 原文含 `spec-testcase-gate` 与 `light-review-panel`；`:80` 原文含 `\| designing-testcase-first \| spec-testcase-gate \| 引用：testcase 命名与六条判据 \|`；`:94` 原文含 `\| spec-testcase-gate \| designing-testcase-first \| testcase 命名 / 六条判据 / 送审配对 \|`；`:175` 原文含 `### 11. spec-testcase-gate — spec 与 testcase 绑定` | `(rg -n "spec-testcase-gate" docs/guide/skills/README.md).Count` → `5`；`((Get-Content docs/guide/skills/README.md) -match "^### \d+\.").Count` → `16` |
| 11 | 规则台账指向 gate 目录 | 承接记录写 gate | `docs/guide/rules/README.md:25` 原文含 `\| spec-testcase-gate \| **已承接（2026-11-08）** → skills/spec-testcase-gate/（2026-11-16 从 carrier-conventions 迁出，独立成技能） \|` | `(rg -n "spec-testcase-gate" docs/guide/rules/README.md).Count` → `1` |
| 12 | 测试锁两处 | manifest 与目录必须相等 | `skilldependencies/test/validate.test.mjs:42` 原文 `assert.deepEqual([...m.skills].sort(), dirs)`；`src/docgen/builders/agents/test/dev-workflow-registry.test.ts:37` 原文 `assert.deepEqual([...m.skills].sort(), dirs, 'manifest 与 skills/ 必须一一对应')` | `node --test skilldependencies/test/validate.test.mjs`（改前应 `# fail 0`） |
| 13 | 仓库门内调技能守卫 | `npm run check` 用 manifest 驱动 | `scripts/check-all.mjs:414` 原文 `const c = spawnSync('scs check skills --root . --manifest skilldependencies/manifest.json', { cwd: root, encoding: 'utf8', shell: true })` | `rg -n "scs check skills --root" scripts/check-all.mjs` → 1 命中 |
| 14 | 迁入文本的旧术语基线 | gate 目录内「议会」共 5 行（gate 的 SKILL.md 1 行、references/gate.md 4 行） | PRD:69 原文含 `gate 仍写「送议会」`（同句给出 `skills/spec-testcase-gate/references/gate.md:13` 原文含 `送议会`）；研究稿:9 原文含 `rg -n "议会" skills/spec-testcase-gate \| Measure-Object -Line` 与结果 `5` | `(rg -n "议会" skills/spec-testcase-gate).Count` → 与「5 行」口径一致（本席 Grep 复核：命中 2 个文件、共 5 行） |
| 15 | 冻结件现状（不得为凑 0 而改） | 夹具含 gate 2 行；答案键含 `16 个技能` 快照 | `docs/testRefFiles/dev-workflow-mainline.md`（Grep `spec-testcase-gate` → 2 行）；`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json:94` 原文含 `真实存在的技能目录数量为 16 个` 且列举含 `spec-testcase-gate` | `(rg -n "spec-testcase-gate" docs/testRefFiles).Count` → `2`；`rg -n "16 个" data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` → ≥1 |
| 16 | 夹具落点合法 | `tmp/` 已被忽略 | `.gitignore:29` 原文 `tmp/` | `rg -n "^tmp/$" .gitignore` → 1 命中 |
| 17 | 查无记录（scripts 不消费 gate） | 范围 `scripts/`；检索式见右；结果 0 条 | PRD:62 原文 `0 条`（命令 `rg -n "spec-testcase-gate" scripts`） | `(rg -n "spec-testcase-gate" scripts).Count` → `0` |
| 18 | 查无记录（check-plan 文件已不存在） | 范围全仓（排除 `node_modules`）；检索式 `rg --files -g "check-plan*" -g "!node_modules"`；结果 0 个 | PRD:63 原文 `0 个文件` | `rg --files -g "check-plan*" -g "!node_modules"` → 无输出 |
| 19 | 查无记录（无目录形态 / spike spec） | 范围 `docs/superpowers/specs`；方式为目录列表与文件名过滤；结果为 0 / 0 | PRD:64 原文 `目录形态 spec / spike 文件 \| 0 个 / 0 个` | `(Get-ChildItem docs/superpowers/specs -Directory).Count`、`(Get-ChildItem docs/superpowers/specs -Filter *spike*).Count` → `0` / `0` |

**假设 A-1（11 条的可检索形态）**：PRD §7 遗留 1 说明「11 条的小节标题与顺序由施工者在 B0 前定」。为了能机械判「11 条齐」，本席把**形态**定为硬要求、把**措辞**留给施工者：11 条各占一个 `## ` 二级标题（合计恰 11 个），且每条正文含 §3.1 词表给定的关键词。施工方若选择不同措辞，须**同批**（同一提交内）更新 §3.1 词表并说明等价性；否则 TC-002 判红。依据：PRD:78 原文 `研究稿 §3.5 筛出的 11 条细则写入 … 每条可在文件内按标题检索到`。

**假设 A-2（负例的执行方式）**：本文件的负例一律「复制到 `tmp/tc-gate-merge/` 后改副本、再对副本跑同一条判据」，**不改被跟踪件**；因此负例不产生任何需要 `git checkout` 复原的文件。依据：`.gitignore:29` 原文 `tmp/`。

---

## 3 用例

> 约定：类型列 **P = 正例**、**N = 负例**、**B = 边界**。编号 `TC-001` 起，逐条列举、不写区间。判据栏一律「命令 + 期望输出」；V 系列判据**原样照抄 PRD §5.2**，不改写、不改路径。

### 3.1 B0 —— 建载体（出口：V-1、V-13）

**11 条词表（TC-002 判据用，来源：PRD:78、研究稿 §3.5；本席按「假设 A-1」定为硬要求）**

| # | 细则（研究稿 §3.5 编号） | 检索关键词 | 期望 |
|---|---|---|---|
| 1 | 命名 `<spec 名>-testcase.md` | `testcase\.md` | ≥1 |
| 2 | 编写者 ≠ spec 作者 ≠ 施工者（只搬增量） | `≠ spec 作者` | ≥1 |
| 3 | spec 测试节只外链、不内联 | `不内联` | ≥1 |
| 4 | 缺 testcase 不得送审、不得进 plan | `不得进 plan` | ≥1 |
| 5 | 落点白名单，不得指向 specs 自身 | `白名单` | ≥1 |
| 6 | 无子代理环境只能出草稿 | `不得定稿` | ≥1 |
| 7 | 来源不豁免 | `来源不豁免` | ≥1 |
| 8 | 留痕写数字、不写「已核」 | `不写「已核」` | ≥1 |
| 9 | 四类插点 + 触发面（C 方案） | `打回` | ≥1 |
| 10 | 正例 / 反例 | `正例` | ≥1 |
| 11 | 冲突裁决 | `冲突裁决` | ≥1 |

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-001 | R1 / 功能1 / V-1 | P | B0 已落地：`skills/designing-testcase-first/references/binding-check.md` 已新建（改前不存在，见 §2 第 2 行）；旧 gate 目录仍在 | 1) 检查文件存在；2) 数二级标题 | 文件存在；`## ` 二级标题恰 11 个 | `Test-Path skills/designing-testcase-first/references/binding-check.md` → `True`；`(rg -n "^## " skills/designing-testcase-first/references/binding-check.md).Count` → `11`（照抄 PRD:166） |
| TC-002 | R1 / 功能1 / V-1 | P | 同 TC-001；11 条措辞已按「假设 A-1」在 spec 的 S 表逐条落点 | 按 §3.1 词表逐条检索（11 次） | 11 组关键词各命中 ≥1 行，即「每条可在文件内按标题检索到」 | 对词表 11 行逐条执行 `(rg -n "<关键词>" skills/designing-testcase-first/references/binding-check.md).Count`，11 个结果全部 ≥ `1`；任一为 0 判红（并同时核该条是否已有对应的 `## ` 标题） |
| TC-003 | R1 / 功能13 / V-13 | P | 同 TC-001 | 1) 在 designing 全目录查「议会」；2) 在新载体查评审主线的名字 | 0 处「议会」；载体里已用 `light-review-panel` | `(rg -n "议会" skills/designing-testcase-first).Count` → `0`；`(rg -n "light-review-panel" skills/designing-testcase-first/references/binding-check.md).Count` → `≥1`（两条均照抄 PRD:178） |
| TC-004 | R1 / 功能13 / V-13 | P | 同 TC-001 | 1) 查「缺用例不得进 plan」是否在位；2) 查送审对象是否已改写 | 两句都在载体里，且送审对象不是旧术语 | `(rg -n "不得进 plan" skills/designing-testcase-first/references/binding-check.md).Count` → `≥1`；`(rg -n "light-review-panel" skills/designing-testcase-first/references/binding-check.md).Count` → `≥1`。两条同时成立才判绿（只满足「不得进 plan」= 送审对象没改写，判红） |
| TC-005 | R1 / 功能1 / V-1 | N | `tmp/tc-gate-merge/` 可写（`tmp/` 已忽略） | 1) `New-Item -ItemType Directory -Force tmp/tc-gate-merge`；2) 把 `binding-check.md` 复制为 `tmp/tc-gate-merge/少一节.md`；3) 在副本里整块删掉任意一个 `## ` 小节；4) 对副本跑 V-1 的计数命令 | 计数变成 10 → 与期望 11 不等，判红（证明「少一节」会被拦住） | `(rg -n "^## " tmp/tc-gate-merge/少一节.md).Count` → `10` ≠ `11` → 判红。**判据有效性要求**：在同一副本上跑 TC-001 的原命令必须给出 `10`，不得给出 `11`；若仍为 `11`，说明计数命令口径错（例如数了 `### `），判据失效，判红 |
| TC-006 | R1 / 功能1 / V-1 | N | 同 TC-005 | 1) 复制为 `tmp/tc-gate-merge/多一节.md`；2) 在副本末尾追加一个 `## 12 额外小节` 块；3) 对副本跑 V-1 计数命令 | 计数变成 12 → 判红（证明「把不该搬的也搬进来」会被拦住） | `(rg -n "^## " tmp/tc-gate-merge/多一节.md).Count` → `12` ≠ `11` → 判红 |
| TC-007 | R1 / 功能13 / V-13 | N | 同 TC-005 | 1) 复制为 `tmp/tc-gate-merge/留议会.md`；2) 在副本里把一处 `light-review-panel` 改回「议会」；3) 对新载体副本跑 V-13 的第一条命令（把路径换成副本路径） | 计数 ≥1 → 判红（证明术语残留会被拦住） | `(rg -n "议会" tmp/tc-gate-merge/留议会.md).Count` → `≥1` → 判红；同时真件 `(rg -n "议会" skills/designing-testcase-first).Count` 必须仍为 `0`（照抄 PRD:178） |
| TC-008 | R1 / 功能1 / V-1 | B | 同 TC-005；`skills/designing-testcase-first/references/tiers.md:39` 已承载「编写者 / 独立性声明」（原文含 `五要素（覆盖 / 前置 / 步骤 / 预期 / 判据）、R 编号、覆盖总表、编写者 / 独立性声明`） | 1) 复制为 `tmp/tc-gate-merge/重抄独立性.md`；2) 在副本第 2 条里补写整句「编写者 / 独立性声明」要求；3) 对新载体检索该词组 | 出现 ≥1 处 = 同一要求在 `tiers.md` 与 `binding-check.md` 各有一份（重复定义），判红 | `(rg -n "编写者 / 独立性声明" skills/designing-testcase-first/references/binding-check.md).Count` → `0`（真件）；副本 `tmp/tc-gate-merge/重抄独立性.md` 上同一命令 → `≥1` → 证明该断言有判别力 |
| TC-010 | R1 / 功能1 / V-1 | B | 同 TC-005；研究稿 §3.5「不搬：落后设计 6 条」已列明（PRD:118 原文含 `spike 类 / 目录形态专门条款`） | 1) 复制为 `tmp/tc-gate-merge/误搬落后条.md`；2) 在副本追加「spike 类 / 目录形态」专条与「六条判据已核清单」；3) 对真件与副本各跑一次「落后设计」检索 | 真件 0 命中；副本 ≥1 → 判红 | 真件 `(rg -n "spike\|目录形态\|2026-10-18\|已核清单\|六条判据" skills/designing-testcase-first/references/binding-check.md).Count` → `0`；副本同一命令 → `≥1` → 判红 |

### 3.2 B1 —— 改正文与模板（出口：V-2、V-3、V-4、V-9、V-10）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-011 | R2 / 功能2 / V-2 | P | B1 已落地；改前 3 处（见 §2 第 3 行） | 对 designing 全目录检索门 1 的措辞 | 收敛为 1 处 | `(rg -n "差集非空即" skills/designing-testcase-first).Count` → `1`（照抄 PRD:167） |
| TC-012 | R2 / 功能2 / V-2 | N | `tmp/tc-gate-merge/` 可写 | 1) 把 `references/tiers.md` 复制为 `tmp/tc-gate-merge/b1/tiers.md`；2) 在副本两处注释里各补写「差集非空即」，使该目录共 3 处；3) 对副本目录跑同一条计数命令 | 计数 3 → 判红（证明「三处并存」会被拦住） | `(rg -n "差集非空即" tmp/tc-gate-merge/b1).Count` → `3` ≠ `1` → 判红；真件同命令必须为 `1` |
| TC-013 | R2 / 功能3 / V-3 | P | B1 已落地 | 1) 查旧阈值；2) 查新阈值是否落位 | 旧值 0；新值 ≥1 | `(rg -n "10 条" skills/designing-testcase-first).Count` → `0`；`(rg -n "单行 ≤3 条" skills/designing-testcase-first).Count` → `≥1`（两条均照抄 PRD:168） |
| TC-014 | R2 / 功能3 / V-3 | N | `tmp/tc-gate-merge/` 可写 | 1) 把 `assets/spec-template.md` 复制为 `tmp/tc-gate-merge/模板留10.md`；2) 在副本第 30 行位置补写「单行挂 TC 不超过 10 条」（模拟「模板未改」）；3) 对副本跑旧阈值检索 | 计数 1 → 判红（证明 PRD §6「阈值只改正文、漏模板」这一风险会被拦住） | `(rg -n "10 条" tmp/tc-gate-merge/模板留10.md).Count` → `1` ≠ `0` → 判红（V-3 期望值为 `0`，照抄 PRD:168） |
| TC-009 | R2 / 功能3 / V-3 | B | B1 已落地（真件 `10 条` 已为 0）；`tmp/tc-gate-merge/` 可写 | 1) 复制为 `tmp/tc-gate-merge/误搬阈值.md`；2) 在副本某条里补写「单行 ≤10 条」；3) 对 designing 全目录（真件）与副本各跑一次阈值检索 | 真件：`10 条` 与 `≤10` 都 0；副本：≥1 → 判红（证明「把落后的 10 阈值也搬进来」会被拦住） | 真件 `(rg -n "10 条" skills/designing-testcase-first).Count` → `0`（照抄 PRD:168）；真件 `(rg -n "≤10" skills/designing-testcase-first).Count` → `0`；副本 `(rg -n "≤10" tmp/tc-gate-merge/误搬阈值.md).Count` → `≥1` → 判红 |
| TC-015 | R3 / 功能4 / V-4 | P | B1 已落地；description 与正文同步改（PRD:80 原文 `designing 的 description 与正文写明`） | 1) 查 SKILL.md 全文；2) 查 frontmatter 与正文分别是否都有两句 | 全文两条都 ≥1；frontmatter 与正文各都含两句 | `(rg -n "进 plan" skills/designing-testcase-first/SKILL.md).Count` → `≥1`；`(rg -n "探索稿" skills/designing-testcase-first/SKILL.md).Count` → `≥1`（照抄 PRD:169）。追加（本席加的更严断言）：`node -e "const t=require('fs').readFileSync('skills/designing-testcase-first/SKILL.md','utf8');const p=t.split(/^---\s*$/m);const fm=p[1]||'';const body=p.slice(2).join('---');process.exit(/进 plan/.test(fm)&&/探索稿/.test(fm)&&/进 plan/.test(body)&&/探索稿/.test(body)?0:1)"` → exit 0 |
| TC-016 | R3 / 功能4 / V-4 | N | `tmp/tc-gate-merge/` 可写 | 1) 把 `SKILL.md` 复制为 `tmp/tc-gate-merge/desc漏.md`；2) 只删副本 frontmatter 里的「探索稿」三字，正文保留；3) 对副本跑 V-4 两条命令，再跑 TC-015 的 frontmatter 断言 | V-4 两条命令**都过**（正文仍有「探索稿」）→ 说明 V-4 单独拦不住；frontmatter 断言 exit 1 → 判红 | 副本 `(rg -n "进 plan" tmp/tc-gate-merge/desc漏.md).Count` → `≥1` 且 `(rg -n "探索稿" tmp/tc-gate-merge/desc漏.md).Count` → `≥1`（**V-4 失能**）；副本上 TC-015 的 `node -e` → exit **1** → 判红。结论写进验收记录：「V-4 必须与 frontmatter 断言并用」 |
| TC-017 | R3 / 功能4 / V-4 | B | 同 TC-016 | 1) 复制为 `tmp/tc-gate-merge/只写进plan.md`；2) 把副本里所有「探索稿」删掉；3) 跑 V-4 第二条命令 | 计数 0 → 判红 | `(rg -n "探索稿" tmp/tc-gate-merge/只写进plan.md).Count` → `0` → 判红（V-4 第二条期望 `≥1`，照抄 PRD:169）；同时确认真件该值为 `≥1` |
| TC-018 | R1 / 功能9 / V-9 | P | B1 已落地；改前 `S 条款表` 在 SKILL.md 为 0（见 §2 第 7 行） | 1) 查载体指针；2) 查 S 条款表指针 | 两条都 ≥1 | `(rg -n "binding-check" skills/designing-testcase-first/SKILL.md).Count` → `≥1`；`(rg -n "S 条款表" skills/designing-testcase-first/SKILL.md).Count` → `≥1`（两条均照抄 PRD:174） |
| TC-019 | R1 / 功能9 / V-9 | N | `tmp/tc-gate-merge/` 可写 | 1) 把 `SKILL.md` 复制为 `tmp/tc-gate-merge/漏S表.md`；2) 删掉副本里「S 条款表」字样（模拟只补 binding-check、漏 S 表指针，即 §2 第 7 行的既有缺陷未修）；3) 对副本跑 V-9 第二条 | 计数 0 → 判红 | `(rg -n "S 条款表" tmp/tc-gate-merge/漏S表.md).Count` → `0` → 判红；真件同命令 `≥1` |
| TC-020 | R2 / 功能10 / V-10 | P | B1 已落地；改前 3 行（`SKILL.md:62`、`tiers.md:31`、`tiers.md:41`，见 §2 第 6 行） | 对 designing 全目录检索 `check-plan`（正文、references、assets 三处都查） | 0 命中 | `(rg -n "check-plan" skills/designing-testcase-first).Count` → `0`（照抄 PRD:175）。附注：因改前共 3 行，施工若只按 PRD §5.1 功能10 的字面只改 `SKILL.md:62`，本判据会给 `2` 并判红——这不是判据错，是「陈旧句」范围应按 V-10 的全目录 0 来收 |
| TC-021 | R2 / 功能10 / V-10 | N | `tmp/tc-gate-merge/` 可写 | 1) 把 `SKILL.md` 复制为 `tmp/tc-gate-merge/留checkplan.md`；2) 在副本里补写一句 `check-plan.mjs map`（模拟「陈旧句未清」）；3) 对副本跑 V-10 | 计数 1 → 判红 | `(rg -n "check-plan" tmp/tc-gate-merge/留checkplan.md).Count` → `1` ≠ `0` → 判红；真件同命令 `0` |

### 3.3 B2 —— 切引用与删旧（出口：V-5、V-6、V-8、V-11、V-12）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-022 | R4 / 功能5 / V-5 | P | B2 已落地：目录、依赖件、manifest、指南同批改完 | 依次跑 V-5 的四条命令 | 目录与依赖件都不存在；manifest 为 15 且不含 gate；指南 0 命中 | `Test-Path skills/spec-testcase-gate` → `False`；`Test-Path skilldependencies/spec-testcase-gate.json` → `False`；`node -e "const m=require('./skilldependencies/manifest.json');console.log(m.skills.length, m.skills.includes('spec-testcase-gate'))"` → `15 false`；`(rg -n "spec-testcase-gate" docs/guide/skills/README.md).Count` → `0`（四条均照抄 PRD:170） |
| TC-023 | R4 / 功能5 / V-5 | N | `tmp/tc-gate-merge/` 可写 | 1) 把 `manifest.json` 复制为 `tmp/tc-gate-merge/manifest-16.json`；2) 在副本 skills 数组里补回 `"spec-testcase-gate"`（模拟「目录删了、清单没删」）；3) 对副本跑 manifest 计数（路径换成副本） | 输出 `16 true` → 判红（证明 PRD §6「删目录与清单不同步」会被拦住） | `node -e "const m=require('./tmp/tc-gate-merge/manifest-16.json');console.log(m.skills.length, m.skills.includes('spec-testcase-gate'))"` → `16 true` ≠ `15 false` → 判红（期望值照抄 PRD:170）；同时真件必须已给出 `15 false` |
| TC-024 | R5 / 功能6 / V-6 | P | B2 已落地 | 对三个活目录做一次全量检索 | 0 命中 | `(rg -n "spec-testcase-gate" skills skilldependencies docs/guide).Count` → `0`（照抄 PRD:171） |
| TC-025 | R4 / 功能5 / V-5 | N | `tmp/tc-gate-merge/` 可写；改前指南 5 处引用（见 §2 第 10 行） | 1) 把 `docs/guide/skills/README.md` 复制为 `tmp/tc-gate-merge/README-留引用.md`；2) 只在副本里还原 `:80` 那一行依赖表（其余 4 处已删）；3) 对副本跑 V-5 第四条命令 | 计数 1 → 判红（证明「5 处改 4 处」会被拦住） | `(rg -n "spec-testcase-gate" tmp/tc-gate-merge/README-留引用.md).Count` → `1` ≠ `0` → 判红；真件同命令 `0`（照抄 PRD:170 期望） |
| TC-026 | R5 / 功能6 / V-6 | N | `tmp/tc-gate-merge/` 可写 | 1) 把 `skills/designing-testcase-first/SKILL.md` 复制进 `tmp/tc-gate-merge/b2/SKILL.md`；2) 在副本第 29 行位置补写协作面 gate 行（模拟「该行未删」）；3) 对副本所在目录跑 V-6（路径换成副本目录） | 计数 ≥1 → 判红（证明「协作面该行未删」会被拦住） | `(rg -n "spec-testcase-gate" tmp/tc-gate-merge/b2).Count` → `≥1` ≠ `0` → 判红；真件 `(rg -n "spec-testcase-gate" skills skilldependencies docs/guide).Count` → `0` |
| TC-027 | R5 / 功能6 / V-6 | N | 同 TC-026 | 1) 把 `assets/spec-template.md` 复制进 `tmp/tc-gate-merge/b2/assets/spec-template.md`；2) 在副本第 5 行位置补写「命名按 `spec-testcase-gate` 判据 1」；3) 对副本目录跑 V-6 | 计数 ≥1 → 判红（证明「模板命名仍指外部技能」会被拦住） | `(rg -n "spec-testcase-gate" tmp/tc-gate-merge/b2).Count` → `≥1` ≠ `0` → 判红；真件 `(rg -n "spec-testcase-gate" skills/designing-testcase-first/assets/spec-template.md).Count` → `0` |
| TC-028 | R4 / 功能8 / V-8 | P | B2 已落地 | 跑测试锁 | 全绿 | `node --test skilldependencies/test/validate.test.mjs` → `# fail 0`，exit 0（照抄 PRD:173） |
| TC-029 | R4 / 功能8 / V-8 | N | 有可回退的验证手段：`tmp/` 可写；不改被跟踪件 | 1) 把 `skills/` 目录列表与 `tmp/tc-gate-merge/manifest-少一项.json`（从 manifest 副本里再删一项）各取一份；2) 用 `listSkillDirs` 同口径比较（测试锁断言 `assert.deepEqual([...m.skills].sort(), dirs)`）；3) 记录「目录里还有 15 项、清单里 14 项」时断言是否被打破 | 不等集 → 断言失败 → 判红（证明「只删清单不删目录」会被测试锁拦住） | `node -e "const fs=require('fs');const m=require('./tmp/tc-gate-merge/manifest-少一项.json');const dirs=fs.readdirSync('skills',{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name).sort();const a=[...m.skills].sort();const same=a.length===dirs.length&&a.every((v,i)=>v===dirs[i]);console.log(same?'same':'diff',a.length,dirs.length);process.exit(same?0:1)"` → 首行 `diff 14 15`、exit 1 → 判红；真件必须已给出 `same 15 15`、exit 0（对照 PRD:173 的 `# fail 0`） |
| TC-030 | R4 / 功能11 / V-11 | P | B2 已落地；改前 16 节（见 §2 第 10 行） | 1) 数 `### N.` 节数；2) 查是否还有第 16 节 | 15 节；无第 16 节 | `((Get-Content docs/guide/skills/README.md) -match "^### \d+\.").Count` → `15`；`(rg -n "^### 16\." docs/guide/skills/README.md).Count` → `0`（两条均照抄 PRD:176） |
| TC-031 | R4 / 功能11 / V-11 | N | `tmp/tc-gate-merge/` 可写 | 1) 把指南复制为 `tmp/tc-gate-merge/README-16节.md`；2) 在副本末尾补写 `### 16. spec-testcase-gate`（模拟「多出第 16 节」）；3) 对副本跑 V-11 第一条 | 计数 16 → 判红 | `((Get-Content tmp/tc-gate-merge/README-16节.md) -match "^### \d+\.").Count` → `16` ≠ `15` → 判红（期望照抄 PRD:176） |
| TC-032 | R4 / 功能11 / V-11 | B | 同 TC-031 | 1) 复制为 `tmp/tc-gate-merge/README-跳号.md`；2) 在副本里删掉第 11 节、但**不**把 12–16 前移；3) 对副本跑「节号连续」断言 | 节号序列出现空号（1..10、12..16）→ 判红。该形态下 V-11 第一条给出 15（误判为过），只有连续性断言能拦住 | `node -e "const t=require('fs').readFileSync('tmp/tc-gate-merge/README-跳号.md','utf8');const n=[...t.matchAll(/^### (\d+)\./gm)].map(x=>+x[1]);const bad=n.some((v,i)=>v!==i+1);if(bad||n.length!==15){console.error('bad',n.join(','));process.exit(1)}console.log('ok',n.length)"` → 首行 `bad 1,2,…,10,12,…,16`、exit 1 → 判红；真件同一命令 → 首行 `ok 15`、exit 0。**这是对 V-11 的补强**：V-11 只数节数，数不出跳号 |
| TC-033 | R4 / 功能12 / V-12 | P | B2 已落地；改前台账指向 gate 目录（见 §2 第 11 行） | 查规则台账是否改指 designing | ≥1 命中 | `(rg -n "designing-testcase-first" docs/guide/rules/README.md).Count` → `≥1`（照抄 PRD:177） |
| TC-034 | R4 / 功能12 / V-12 | N | `tmp/tc-gate-merge/` 可写 | 1) 把台账复制为 `tmp/tc-gate-merge/rules-仍指gate.md`；2) 在副本第 25 行位置补写 `→ skills/spec-testcase-gate/`；3) 对副本查「designing-testcase-first」 | 0 命中 → 判红 | `(rg -n "designing-testcase-first" tmp/tc-gate-merge/rules-仍指gate.md).Count` → `0` → 判红；真件同命令 `≥1`（期望照抄 PRD:177），且真件 `(rg -n "spec-testcase-gate/" docs/guide/rules/README.md).Count` → `0` |

### 3.4 B3 —— 全量验收（出口：V-7）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-035 | R6 / 功能7 / V-7 | P | B2 已提交，工作树干净（`git status --porcelain --untracked-files=no` 空）；`output/` 已生成（`npm run check` 有生成前置门） | 跑总门禁 | exit 0，末行 `check 全部通过` | `npm run check` → 末行逐字 `check 全部通过`，exit 0（照抄 PRD:172） |
| TC-036 | R6 / 功能7 / V-7 | N | 可在 `tmp/` 造一份「旧清单 + 新目录」的错配快照（不改被跟踪件） | 1) 取当前 `skills/` 目录集合与 `tmp/tc-gate-merge/manifest-16.json`；2) 用 TC-029 的比较器跑一次；3) 结论：该错配状态下 `npm run check` 必红（测试锁红 → 守卫红） | 比较器给 `diff`，exit 1 → 说明「目录已删、清单未删」的红窗口确实会被总门禁拦住；真实现状必须已是 `same` | `node -e`（同 TC-029）对 `tmp/tc-gate-merge/manifest-16.json` → 首行 `diff 16 15`、exit 1 → 判红（证明红窗口可被检出）；真件 `same 15 15`、exit 0。附：若真件跑 `npm run check` 得非 0 或末行不是 `check 全部通过`，直接判红（不区分原因） |
| TC-037 | R6 / 功能7 / V-7 | B | B0–B2 全部落地；B3 已产出 `docs/reports/acceptance/20261208155822-spec-testcase-gate-merge/acceptance.md` | 1) 把 V-1 至 V-13 十三条逐条跑一遍并登记结果；2) 在验收记录里写清「TC 41 条 / S 17 行 / 差集 0」三组数字；3) 检查是否只写「已核」 | 十三条全过；三组数字都在；无「已核」式结论 | 十三条判据逐条执行（命令与期望逐字见 PRD:166-178），13 个结果全部满足期望；`(rg -n "已核" docs/reports/acceptance/20261208155822-spec-testcase-gate-merge/acceptance.md).Count` → `0`；`(rg -n "TC 41 条" docs/reports/acceptance/20261208155822-spec-testcase-gate-merge/acceptance.md).Count` → `≥1`；`(rg -n "S 17 行" docs/reports/acceptance/20261208155822-spec-testcase-gate-merge/acceptance.md).Count` → `≥1`；`(rg -n "差集 0" docs/reports/acceptance/20261208155822-spec-testcase-gate-merge/acceptance.md).Count` → `≥1`。依据：研究稿:95 原文 `留痕写数字（差集 0、TC n 条、S m 行），不写「已核」` |

### 3.5 范围与排除面（在 B3 与 B2 交叉执行）

| TC 编号 | 覆盖 | 类型 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-038 | R5 / 功能6 / V-6 | N | B2 已落地并已提交，工作树干净 | 1) 在 `docs/` 全目录查 gate 名；2) 看历史件是否被改 | `docs/` 内仍有命中（历史件保留原样）；`docs/` 下被跟踪文件无改动 | `(rg -n "spec-testcase-gate" docs).Count` → `≥1`（证明没有为把计数凑成 0 而改历史件；PRD:82 原文 `docs/ 历史件与冻结件不计入`）；`git status --porcelain --untracked-files=no -- docs` → 空输出（本轮新增 spec/testcase 为 untracked，不计入；若出现 ` M` 行判红） |
| TC-039 | R5 / 功能6 / V-6 | N | 同上（B2 已提交、工作树干净） | 1) 看冻结件是否被改；2) 看其内容是否仍在 | 冻结件未被改；内容仍在（gate 名与「16 个」快照仍存在） | `git status --porcelain --untracked-files=no -- docs/testRefFiles data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` → 空输出；`(rg -n "spec-testcase-gate" docs/testRefFiles).Count` → `2`（与 §2 第 15 行一致，未降为 0）；`rg -n "16 个" data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` → `≥1` |
| TC-040 | R5 / 功能6 / V-6 | B | B2 已落地并已提交；spec 已产出（同批） | 1) 看 spec 验收节里 V-6 的扫描参数；2) 看迁入载体里是否出现仓外路径 | 扫描面恰为 `skills skilldependencies docs/guide` 三个目录；载体不出现仓外路径 | 扫描参数逐字在位：`(Select-String -Path docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design.md -SimpleMatch 'rg -n "spec-testcase-gate" skills skilldependencies docs/guide').Count` → `≥1`；载体不得出现仓外路径：`(rg -n "\.trae-cn" skills/designing-testcase-first).Count` → `0`；`(rg -n "bak_markdown" skills/designing-testcase-first).Count` → `0`；`(rg -n "agent-assets-sync" skills/designing-testcase-first).Count` → `0`。依据：PRD:6 原文含「不含仓外安装副本与」与「D:\Seed\bak_markdown」 |
| TC-041 | R5 / 功能6 / V-6 | B | `tmp/tc-gate-merge/` 可写 | 1) 造 `tmp/tc-gate-merge/scope/guide/README-gate.md`，内容含 `spec-testcase-gate`（模拟「指南残留」）；2) 用**漏掉** `docs/guide` 的扫描面跑一次；3) 用**三目录齐**的扫描面（把 `docs/guide` 换成该夹具目录）跑一次 | 步骤 2 得 0（漏扫 → 判据失能）；步骤 3 得 ≥1（能命中）→ 证明扫描面脱一个目录就整条判据失效 | 步骤 2：`(rg -n "spec-testcase-gate" skills skilldependencies).Count` → `0`（对指南残留无感）；步骤 3：`(rg -n "spec-testcase-gate" tmp/tc-gate-merge/scope/guide).Count` → `≥1`。结论写进验收记录：「V-6 的三目录参数不得删减，删一个即判据失能」（PRD:189 原文 `V-6 只扫 \`skills\`、\`skilldependencies\`、\`docs/guide\` 三个活目录`） |

---

## 4 覆盖总表（每条 TC 一行）

| TC 编号 | 覆盖（R / 功能 / V） | 批次 | 类型 |
|---|---|---|---|
| TC-001 | R1 / 功能1 / V-1 | B0 | P |
| TC-002 | R1 / 功能1 / V-1 | B0 | P |
| TC-003 | R1 / 功能13 / V-13 | B0 | P |
| TC-004 | R1 / 功能13 / V-13 | B0 | P |
| TC-005 | R1 / 功能1 / V-1 | B0 | N |
| TC-006 | R1 / 功能1 / V-1 | B0 | N |
| TC-007 | R1 / 功能13 / V-13 | B0 | N |
| TC-008 | R1 / 功能1 / V-1 | B0 | B |
| TC-009 | R2 / 功能3 / V-3 | B1 | B |
| TC-010 | R1 / 功能1 / V-1 | B0 | B |
| TC-011 | R2 / 功能2 / V-2 | B1 | P |
| TC-012 | R2 / 功能2 / V-2 | B1 | N |
| TC-013 | R2 / 功能3 / V-3 | B1 | P |
| TC-014 | R2 / 功能3 / V-3 | B1 | N |
| TC-015 | R3 / 功能4 / V-4 | B1 | P |
| TC-016 | R3 / 功能4 / V-4 | B1 | N |
| TC-017 | R3 / 功能4 / V-4 | B1 | B |
| TC-018 | R1 / 功能9 / V-9 | B1 | P |
| TC-019 | R1 / 功能9 / V-9 | B1 | N |
| TC-020 | R2 / 功能10 / V-10 | B1 | P |
| TC-021 | R2 / 功能10 / V-10 | B1 | N |
| TC-022 | R4 / 功能5 / V-5 | B2 | P |
| TC-023 | R4 / 功能5 / V-5 | B2 | N |
| TC-024 | R5 / 功能6 / V-6 | B2 | P |
| TC-025 | R4 / 功能5 / V-5 | B2 | N |
| TC-026 | R5 / 功能6 / V-6 | B2 | N |
| TC-027 | R5 / 功能6 / V-6 | B2 | N |
| TC-028 | R4 / 功能8 / V-8 | B2 | P |
| TC-029 | R4 / 功能8 / V-8 | B2 | N |
| TC-030 | R4 / 功能11 / V-11 | B2 | P |
| TC-031 | R4 / 功能11 / V-11 | B2 | N |
| TC-032 | R4 / 功能11 / V-11 | B2 | B |
| TC-033 | R4 / 功能12 / V-12 | B2 | P |
| TC-034 | R4 / 功能12 / V-12 | B2 | N |
| TC-035 | R6 / 功能7 / V-7 | B3 | P |
| TC-036 | R6 / 功能7 / V-7 | B3 | N |
| TC-037 | R6 / 功能7 / V-7 | B3 | B |
| TC-038 | R5 / 功能6 / V-6 | B2 | N |
| TC-039 | R5 / 功能6 / V-6 | B3 | N |
| TC-040 | R5 / 功能6 / V-6 | B2 | B |
| TC-041 | R5 / 功能6 / V-6 | B2 | B |

**V 覆盖核对（V-1 至 V-13，各至少 1 条正例）**

| V | 判据摘要 | 正例 | 负例 / 边界 |
|---|---|---|---|
| V-1 | 载体存在且 11 条齐 | TC-001、TC-002 | TC-005、TC-006、TC-008、TC-010 |
| V-2 | 门 1 措辞收敛 1 处 | TC-011 | TC-012 |
| V-3 | 无 `10 条`、`≤3` 在位 | TC-013 | TC-009、TC-014 |
| V-4 | 触发面含「进 plan / 探索稿」 | TC-015 | TC-016、TC-017 |
| V-5 | gate 退场且登记面同步 | TC-022 | TC-023、TC-025 |
| V-6 | 三活目录零引用 | TC-024 | TC-026、TC-027、TC-038、TC-039、TC-040、TC-041 |
| V-7 | 仓库门绿 | TC-035 | TC-036、TC-037 |
| V-8 | 测试锁绿 | TC-028 | TC-029 |
| V-9 | 正文含 binding-check 与 S 条款表指针 | TC-018 | TC-019 |
| V-10 | 无 `check-plan` | TC-020 | TC-021 |
| V-11 | 指南 15 节且无第 16 节 | TC-030 | TC-031、TC-032 |
| V-12 | 台账改指 designing | TC-033 | TC-034 |
| V-13 | 无「议会」且用 `light-review-panel` | TC-003、TC-004 | TC-007 |

**批次出口核对**：B0 = V-1、V-13（TC-001…TC-008、TC-010）；B1 = V-2、V-3、V-4、V-9、V-10（TC-009、TC-011…TC-021）；B2 = V-5、V-6、V-8、V-11、V-12（TC-022…TC-034、TC-038、TC-040、TC-041）；B3 = V-7 全量验收与冻结件边界（TC-035…TC-037、TC-039；TC-037 为十三条 V 的逐条留痕）。**未覆盖的 V**：无。

---

## 5 给开发的建议

> 建议项**不进验收**；每条给「建议 / 触发用例 / 采纳与否 / 理由」。

| # | 建议 | 触发用例 | 采纳与否 | 理由 |
|---|---|---|---|---|
| 1 | spec 的 S 表加一条「11 条各占一个 `## ` 二级标题」的形态条款，并把 PRD 遗留 1（标题顺序）钉死 | TC-001、TC-005、TC-006 | 建议采纳 | V-1 的 `^## ` 计数只在「一条一个二级标题」时才等价于「11 条齐」；若施工把 11 条写成 `### ` 子节，V-1 会数出 0 并误判为「少条」 |
| 2 | 把 V-4 的判据在 spec 里收紧为「frontmatter 与正文各含两句」，不要只依赖 SKILL.md 全文 | TC-016 | 建议采纳 | 全文检索无法区分「description 写了、正文漏了」与「正文写了、description 漏了」；PRD:80 要求两处都写，只有分开断言才判得出 |
| 3 | 把 V-11 增补为「节号序列 = 1..15 连续」 | TC-032 | 建议采纳 | 只数节数与查 `^### 16.` 两个命令，在「删了第 11 节但没前移」时会同时给出 15 与 0，直接误判为过 |
| 4 | 在 S 表里加一条「不搬清单」条款（6 条落后设计 + 4 组重复不得出现在 binding-check） | TC-008、TC-009、TC-010 | 建议采纳 | V 系列没有一条查「多搬」；施工若把 10 阈值、spike 专条一起搬进来，13 条 V 全绿 |
| 5 | V-5 的 `15` 与 V-8 的测试锁同源，spec 里要写清「15 = 目录数」而不是硬编码常量 | TC-023、TC-029 | 建议采纳 | 若同批还有别的增删技能，`15` 这个字面值会红，而真正要判的是「不含 gate 且与目录相等」 |
| 6 | B2 内部顺序写进 spec：删目录 → 删依赖件 → 改 manifest → 改指南，一次提交 | TC-036 | 建议采纳 | 任一步单独提交都会出现「目录没了、清单还在」的红窗口，`npm run check` 中途必红；写清顺序才能解释「B2 中途红是预期」 |
| 7 | 把 PRD 遗留 2（`rg -n "第 1[1-6] 节" docs`）提升为 B2 的出口动作 | TC-030、TC-032 | 建议采纳 | 指南 12–16 节前移后，其他文档按旧节号的引用不在 V-11 的扫描面内，属零覆盖区 |
| 8 | 迁入文本里「送审对象」只允许 `light-review-panel` 与「评审」两种写法，其余词判红 | TC-003、TC-007 | 待用户裁定 | V-13 只查「议会」= 0；若改成「评审会」等第三个词，判据看不出。是否要收白名单，属口径变更，需用户定 |
| 9 | 建议把 V-6 的三目录命令逐字写进 spec 的验收节 | TC-040、TC-041 | 建议采纳 | 扫描面少一个目录时命中数同样是 0，「0 命中」会变成判据失能的假绿；写死在 spec 里才有对照物 |
| 10 | `tmp/tc-gate-merge/` 作为本文件全部负例的固定夹具根，验收前先清理 | TC-005 至 TC-041 的全部负例与边界 | 建议采纳 | 负例全走副本，不碰被跟踪件；固定根目录可让「用例是否真的跑过」在 `tmp/` 里留下可核痕迹 |
| 11 | **（口径冲突，建议在 spec 里裁）** V-10 要求「designing 内 `check-plan` = 0」，但改前有 3 行（`SKILL.md:62`、`tiers.md:31`、`tiers.md:41`），而 PRD §5.1 功能10 的字面只写「清除 `check-plan.mjs` 陈旧句」（单数） | TC-020、TC-021 | 建议采纳（按 V-10 的全目录 0 收） | 若施工只改 `SKILL.md:62`，V-10 会给 `2` 并判红；`tiers.md:31` 是「已归档」的合理陈述、`tiers.md:41` 是「人工对表替代」的措辞，两者都要改写成不含 `check-plan` 的等价句才能满足 V-10。本席只记录该差异，不裁决改 PRD 还是改实现 |

---

## 6 本席清单自核（10 项，逐行给原文摘句）

| # | 条目 | 原文摘句（依据锚） | 判定 |
|---|---|---|---|
| 1 | 输入空间核对 | `skills/designing-testcase-first/references/tiers.md:10` 原文含 `skilldependencies/manifest.json`（本任务命中全量②）；`skilldependencies/manifest.json:3` 原文含 `"spec-testcase-gate"` | hit |
| 2 | 状态与转移核对 | `skills/designing-testcase-first/SKILL.md:62` 原文含「由 check-plan.mjs map 机械兜底」，而 `skills/designing-testcase-first/references/tiers.md:31` 原文含 `归档到仓外`（同一机制两种状态） | hit |
| 3 | 失败面核对 | `skills/designing-testcase-first/assets/spec-template.md:30` 原文 `单行挂 TC 不超过 10 条`（与 `SKILL.md:56` 的 `单行 ≤3 条` 冲突，即失败面） | hit |
| 4 | 判据来源核对 | `docs/prd/20261208144024-spec-testcase-gate-merge/index.md:166` 原文 `Test-Path skills/designing-testcase-first/references/binding-check.md`（V-1 命令原文） | hit |
| 5 | 确定性核对 | `scripts/check-all.mjs:414` 原文 `spawnSync('scs check skills --root . --manifest skilldependencies/manifest.json', …)`（总门禁由清单驱动，结果确定） | hit |
| 6 | 回归资产核对 | `skilldependencies/test/validate.test.mjs:42` 原文 `assert.deepEqual([...m.skills].sort(), dirs)`（删技能必红，现有回归资产） | hit |
| 7 | 判别力核对 | `docs/guide/rules/README.md:25` 原文含「→ skills/spec-testcase-gate/」（TC-034 用「台账是否仍指 gate」区分改没改） | hit |
| 8 | 盲点雷达核对 | `.gitignore:29` 原文 `tmp/`（负例全部落 `tmp/`，不污染被跟踪件；同时提示「被 gitignore 的路径本席看不见」这一检测限度） | hit |
| 9 | 覆盖账核对 | `docs/prd/20261208144024-spec-testcase-gate-merge/index.md:135` 原文含 `按研究稿 §3.5 迁入 11 条（第 2 条只写增量；迁入文本不得含「议会」）；旧 gate 目录不动` 与同行 `V-1、V-13 过`（批次出口口径的来源） | hit |
| 10 | 出题分支覆盖核对 | `docs/prd/20261208144024-spec-testcase-gate-merge/index.md:160` 原文含 `迁入文本无「议会」残留且已用` 与同行 `V-13`、`B0`（13 条功能逐条映射到 V，§4 已逐条对） | hit |

---

## 7 附录

### 7.1 判据命令速查

| 用途 | 命令（PRD §5.2 原文照抄） |
|---|---|
| V-1 | `Test-Path skills/designing-testcase-first/references/binding-check.md`；`(rg -n "^## " skills/designing-testcase-first/references/binding-check.md).Count` |
| V-2 | `(rg -n "差集非空即" skills/designing-testcase-first).Count` |
| V-3 | `(rg -n "10 条" skills/designing-testcase-first).Count`；`(rg -n "单行 ≤3 条" skills/designing-testcase-first).Count` |
| V-4 | `(rg -n "进 plan" skills/designing-testcase-first/SKILL.md).Count`；`(rg -n "探索稿" skills/designing-testcase-first/SKILL.md).Count` |
| V-5 | `Test-Path skills/spec-testcase-gate`；`Test-Path skilldependencies/spec-testcase-gate.json`；`node -e "const m=require('./skilldependencies/manifest.json');console.log(m.skills.length, m.skills.includes('spec-testcase-gate'))"`；`(rg -n "spec-testcase-gate" docs/guide/skills/README.md).Count` |
| V-6 | `(rg -n "spec-testcase-gate" skills skilldependencies docs/guide).Count` |
| V-7 | `npm run check`（末行 `check 全部通过`，exit 0） |
| V-8 | `node --test skilldependencies/test/validate.test.mjs`（`# fail 0`，exit 0） |
| V-9 | `(rg -n "binding-check" skills/designing-testcase-first/SKILL.md).Count`；`(rg -n "S 条款表" skills/designing-testcase-first/SKILL.md).Count` |
| V-10 | `(rg -n "check-plan" skills/designing-testcase-first).Count` |
| V-11 | `((Get-Content docs/guide/skills/README.md) -match "^### \d+\.").Count`；`(rg -n "^### 16\." docs/guide/skills/README.md).Count` |
| V-12 | `(rg -n "designing-testcase-first" docs/guide/rules/README.md).Count` |
| V-13 | `(rg -n "议会" skills/designing-testcase-first).Count`；`(rg -n "light-review-panel" skills/designing-testcase-first/references/binding-check.md).Count` |

### 7.2 术语与用例的对应（防止「术语表有、用例没用」）

| 术语 | 落到哪些用例 |
|---|---|
| binding-check / 11 条 | TC-001、TC-002、TC-005、TC-006、TC-008、TC-010 |
| 门 1 / 四个方向差集 | TC-011、TC-012、TC-037 |
| S 条款表 / R 承接表 | TC-018、TC-019、TC-037 |
| 落点白名单 | TC-002（词表第 5 条）、TC-010 |
| 降级（无子代理） | TC-002（词表第 6 条） |
| 来源不豁免 | TC-002（词表第 7 条） |
| 留痕数字 | TC-037 |
| 活目录 | TC-024、TC-038、TC-039、TC-040、TC-041 |
| 冻结件 | TC-039 |
| 仓外安装副本 | TC-040 |
| 探索稿 / C 方案 | TC-015、TC-016、TC-017 |
| 批次（B0–B3） | §4 覆盖总表的「批次」列 |
| 判据失能 | TC-032、TC-036、TC-041 |
| 夹具 | 全部负例与边界（`tmp/tc-gate-merge/`） |

### 7.3 正文问题项

正文问题项：无（全过、无问题）。正文已核：五要素（覆盖 / 前置 / 步骤 / 预期 / 判据）41 条齐；假设 A-1、A-2 已显式声明；未发现问题项。

### 7.4 附录问题项

附录问题项：无（全过、无问题）。附录三节（7.1 命令速查、7.2 术语对应、7.3 正文问题项）均已给出实际内容，无缺项、无占位符。

---

## 8 用例统计

| 类别 | 条数 | 用例编号 |
|---|---|---|
| 正例 P | **15** | TC-001、TC-002、TC-003、TC-004、TC-011、TC-013、TC-015、TC-018、TC-020、TC-022、TC-024、TC-028、TC-030、TC-033、TC-035 |
| 负例 N | **18** | TC-005、TC-006、TC-007、TC-012、TC-014、TC-016、TC-019、TC-021、TC-023、TC-025、TC-026、TC-027、TC-029、TC-031、TC-034、TC-036、TC-038、TC-039 |
| 边界 B | **8** | TC-008、TC-009、TC-010、TC-017、TC-032、TC-037、TC-040、TC-041 |
| 合计 | **41** | TC-001 至 TC-041，逐条列举、无区间 |
| 硬指标核对 | 负例 + 边界 = 18 + 8 = **26** ≥ 正例 **15** → **满足**「负例与边界条数 ≥ 正例条数」 | — |
| V 覆盖核对 | V-1 至 V-13 共 13 条，**每条至少 1 条正例**（明细见 §4 的「V 覆盖核对」表） | — |
| 批次出口核对 | B0（V-1、V-13）、B1（V-2、V-3、V-4、V-9、V-10）、B2（V-5、V-6、V-8、V-11、V-12）、B3（V-7 全量 + 冻结件边界 TC-039）四组出口均有用例 | — |
| 指定必覆盖的负例 / 边界 | binding-check 少一节（TC-005）/ 多一节（TC-006）；模板残留 `10 条`（TC-014）；description 漏「探索稿」（TC-016）；manifest 仍 16 或目录未删（TC-023、TC-036）；指南残留 gate 引用（TC-025）；指南编号跳号或仍 16 节（TC-031、TC-032）；台账仍指 gate（TC-034）；迁入文本残留「议会」（TC-007）；历史 docs 与冻结件被误算成活引用（TC-038、TC-039）；仓外安装副本被误纳入范围（TC-040） | 10 项全部有对应用例 |
