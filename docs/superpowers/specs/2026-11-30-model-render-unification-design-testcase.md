# 模型与渲染统一 —— 测试设计（testcase）

> **编写者：senior-sdet（独立于 spec 作者）**
> **独立性声明**：本席未参与 `2026-11-30-model-render-unification-design.md` 的撰写，未参与其上游研究记录 v5 的结论形成，未参与任何实现；本文件只写判据、命令与注入步骤，不改 spec、不改业务代码、不写 `progress.md`、不写 `docs/devworkflows/**/gate-record.md`、不写 `data/`。
> **上游 spec**：`docs/superpowers/specs/2026-11-30-model-render-unification-design.md`（下称 spec，引用形态 `spec:行号`；本文件对齐第 3 轮修订版，含 §3.4 数据格式与注册源、§3.4 退出码口径）
> **上游研究**：`docs/research/20261130114814-model-semantics-consistency/index.md`（下称研究，只用于 spec 未展开处的夹具形态）
> **适用范围**：仓库 `d:\Seed\retro-skills`；`data/docgen/models/{rules,agents}/jsons/**`、`data/docgen/{definitions,terms,registry}/**`、`src/docgen/**`、`scripts/**`、`skills/{modeling-conventions,rule-modeling,agent-modeling}/**`、`output/registry/index.json`、`docs/devworkflows/<任务>/baseline-hashes.json`、`npm run check` 及其子命令体系。分支以本轮 plan 为准（spec:274「每个里程碑一个分支」）。
> **回答目标**：spec 的 16 个失败面（§5）、§5 的 18 行错误码表、4 条边界（§5）、A1–A10（§6）、M0–M6（§11），是否都有「可照抄命令 + 明确退出码或错误码」的用例；且每个新增检查在实现前能红、实现后能绿（A9）。
> **不适用**：skill 作为第三类产物（spec:49）、角色字段合并（spec:50）、评分口径（spec:51）、P0 之外新算子（spec:52）、`docs/after/` 待办、`output/**` 的渲染实现本身——这些是非目标，本文件不为其设计用例。
> **用例总数**：113 条（正例 42 / 负例 57 / 边界 14）。载体为 `### MRU-TC-NN` 标题，类型写在标题的【】内。
> **版本**：第 4 版（2026-11-30）。改动：第 3 版重挂 spec 锚、新增 TC-111；第 4 版补 M6 句式 schema（spec §13）与 TC-112/113 类型契约，覆盖总表同步。编号不复用；删一条即留空号。

---

## 0 约定

### 0.1 命令约定（全文统一）

1. **cwd**：每条用例第一步都是 `cd d:\Seed\retro-skills`（PowerShell 5）。
2. **不支持的语法**：不用 `&&`；多命令用 `;`；退出码断言统一写 `命令; "exit=$LASTEXITCODE"`，预期行即 `exit=0` / `exit=1`。
3. **生成前置**：`output/` 不进 git（`.gitignore:33`），`npm run check` 有生成前置门（`scripts/check-all.mjs:49`）。所有以 `npm run check` 为判据的用例，前置都含 `npm run agents:generate; npm run rules:generate`。
4. **外部依赖**：`npm run check` 的 ③⑦ 段依赖全局 `scs`（`scripts/check-all.mjs:335`、`:602`）。缺 `scs` 时 `check` 必红，不属被测量对象；前置统一要求 `scs --version; "exit=$LASTEXITCODE"` 为 `exit=0`。
5. **检索工具**：统一用 `Select-String`（不假定 `rg` 存在）；计数形态 `(Select-String -Path <路径> -Pattern <式>).Count`，判据即 `0` 或 `1`。
6. **注入-复原协议**（每条例例都按这五段走）：① `git status --porcelain` 必须为空 → ② 按用例写明「文件 + 键 + 值」注入 → ③ 跑命令记 `exit` 与 stderr → ④ `git restore -- <file>` 复原（**由用户执行；本席无命令权限，不代跑**）→ ⑤ 复跑原命令回绿且 `git status --porcelain` 恢复为空。任一环缺失，用例判「不可执行」= 红。
7. **路径一律用 spec 固定值**（见 §0.8），本文件不使用自定义路径变量；只有 `docs/devworkflows/<任务>/` 的 `<任务>` 段由本轮 plan 给出（spec:295 只固定到「任务目录」这一层）。

### 0.2 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 未知键 | 模型里出现注册契约未登记的键名；判据是「键名不在白名单」，与值是什么无关 |
| 未知算子 | 条件或可观察项引用了算子注册表里没有的 `op`/`kind` 代号 |
| 未知节点 | 条件树里出现未登记的节点键（如 `anyOf` 之外的组合键）或未登记的节点判别值 |
| 未知类型 / 布局 | `modelType` / `type` 不在已注册类型表里；或布局数组指向未注册的段名 |
| 值形态 | 字段允许的值种类白名单：纯名词、枚举、数字、正则/命令、定义引用、布局字段 |
| 整句 / 散文 | 一个字段值里出现完整句子（含谓语、判断、连接词或句末标点），而不是名词短语 |
| 句子模板 | 带占位符的整句，如 `判定取值：{enum}；…`；本轮要求退役 |
| 连接词 | 把主语与宾语接起来的受控词（枚举成员），模型只引用 id，不写自由字符串 |
| 定义结构体 | 定义不再是脚注一句话，而是带完整 id、术语、`body` 节点数组、owner 的结构化条目 |
| 定义条目 | `data/docgen/definitions/<namespace>/<id>.json`，字段 `id`、`term`、`body`、`owner`；`body` 是节点数组不是字符串 |
| 完整 id | 含命名空间前缀的定义 id（如 `common.goodperson`）；只有完整 id 相同才算重复 |
| 单源存储 | 同一完整 id 的定义正文只存一处；其它地方只存 id |
| inline 渲染 | 渲染时把定义正文展开进每篇产物的「定义」区，链接只做人的导航 |
| 悬空引用 | 模型引用的定义 id 在定义源里不存在 |
| 孤儿定义 | 定义源里有该完整 id，但没有任何模型/产物引用它 |
| 重复 id | 两个定义条目用了同一个完整 id |
| 定义索引过期 | 定义源的条目已变，索引/引用快照仍是旧的（内容指纹不一致） |
| 术语登记源 | `data/docgen/terms/<namespace>.json`，字段 id、term、kind、owner、definitionPath、usedBy、status、fingerprint |
| 术语状态 | `status` 只许 `declared`、`referenced`、`orphan`、`stale`；`orphan` 只告警（定义孤儿仍按 A6 判红） |
| 豁免登记 | `data/docgen/registry/waivers.json`，字段 id、rule、file、reason、owner、expiresAt |
| 索引家族 | 索引里按注册面分组的条目：operator、model、node、layout、definition、cli、skill（spec:101） |
| 家族源 | 每个家族声明的 `source` 与其条目字段（spec:132-140 表） |
| 空家族 | 某家族扫描结果为 0 条；判红；`families.skill.enabled = false` 的家族不算空家族（spec:140） |
| 双向对账 | 既比「模型→产物」（重渲染一致），也比「产物→模型」（盘上产物都有注册来源） |
| 复制判据 | 第二个技能正文里出现与共享 reference 逐段相同的判据正文，或内嵌算子/类型清单 |
| 悬空指针 | 技能正文里「按 X 执行」指向的技能或 reference 不存在 |
| 术语登记 | 每个词一个 id、一个定义、一个 owner；技能只许用词，不许重新定义 |
| 哈希落点 | M0 产物哈希留档位置：`docs/devworkflows/<任务>/baseline-hashes.json`，条目字段 kind、id、sha256、command |
| 错误码 | §5 错误码表登记的 18 个码之一，形如 `UNKNOWN_KEY:<path>` |
| 退出码口径 | 业务错误码 → 1；系统错误（ENOENT、TypeError 等）→ 2；未映射码 → 2；任何业务失败不得吞成 0（spec:148-153） |
| 同一校验器 | `check:model` 与 `agents:check` / `rules:check` 共用校验器：同一失败面必须两边都红，不是任一红（spec:153） |
| 基线 | 生成物的已签版本快照（`_baseline.json` 与 `output/**`），重签即改基线 |
| 变更说明 | 重签基线时必须同批提交的改动原因；没有它即「基线漂移无说明」 |
| 短名词上限 | 12 字符；超限即视为复合概念，必须定义或改名（spec:216） |
| 先红后绿 | 检查实现前，负例按预期失败（红）；实现后同一负例通过（绿）；这是 A9 的唯一证据 |
| 稳定排序 | 索引输出按家族与 id 排序、LF 换行、无 BOM、无时间戳，使两次生成字节相同 |

### 0.3 依据锚（本文件引用到的事实与数字）

> 本表每行均为**已查到结果**，故「查无记录」义务对本表各行记**不适用**（末行是本文件唯一一条查无记录）。用户未要求不查，故「未授权不查」义务对本文件记**不适用**。本席无命令权限，复算命令只给出、未由本席执行。

| # | 事实 | 依据锚（唯一） | 适用范围 | 复算命令 |
|---|---|---|---|---|
| 1 | `check` 入口是 `scripts/check-all.mjs` | `package.json:6`，原文 `"check": "node scripts/check-all.mjs",` | 仓库根 `package.json` 的 scripts 段 | `Select-String -Path package.json -Pattern 'check-all'` |
| 2 | 缺 `output/` 时 check 直接判红并给生成命令 | `scripts/check-all.mjs:49`，原文 `[生成前置门] ${rel} 缺失或不存在：先跑` | `scripts/check-all.mjs` 生成前置段 | `Select-String -Path scripts/check-all.mjs -Pattern '生成前置门'` |
| 3 | rule 已拒绝未登记字段 | `src/docgen/models/rules/types/schema.ts:504`，原文 `未登记字段 ${k}（描述性字段不允许，判据只许写在 when/assert）` | `src/docgen/models/rules/types/` 校验 | `Select-String -Path src/docgen/models/rules/types/schema.ts -Pattern '未登记字段'` |
| 4 | agent 注册时只留 `typeName` + `matches`，丢其它元数据 | `src/docgen/models/agents/kind.ts:59`，原文 `const types = [ReviewerModel, AuditorModel, RespondentModel].map((C) => ({` | `src/docgen/models/agents/kind.ts` 类型面 | `Select-String -Path src/docgen/models/agents/kind.ts -Pattern 'typeName: C.typeName'` |
| 5 | agent 未知算子会漏英文代号 | `src/docgen/models/agents/render/sections.ts:375`，原文 `const renderObs = (o: Observable): string => (OP[o.op] ? OP[o.op](o) : o.op)` | agent 渲染器 | `Select-String -Path src/docgen/models/agents/render/sections.ts -Pattern ': o.op'` |
| 6 | 句式模板两份（模型一份、渲染器一份） | `data/docgen/models/agents/jsons/_shared.json:34`，原文 `"noteTemplate": "判定取值：{enum}；` | agent 共享模型层 | `Select-String -Path data/docgen/models/agents/jsons/_shared.json -Pattern 'noteTemplate'` |
| 7 | 渲染器另写一份同一句子 | `src/docgen/models/agents/render/sections.ts:515`，原文 `const note = '判定取值：` | agent 渲染器 checklist 段 | `Select-String -Path src/docgen/models/agents/render/sections.ts -Pattern '判定取值'` |
| 8 | 定义当前只是产物里的脚注条目 | `src/docgen/models/rules/render/body.ts:41`，原文 `para('定义（读判据前先看）：')` | rule 渲染 body 段 | `Select-String -Path src/docgen/models/rules/render/body.ts -Pattern '定义（读判据前先看）'` |
| 9 | 段返回非数组即 `InvalidArgs`（不做兜底） | `src/docgen/infra/render.ts:45`，原文 `if (!Array.isArray(out)) throw fail('InvalidArgs', '${kind.name}: 段 ${name} 必须返回 Block[]', 2)` | `src/docgen/infra/render.ts` 段装配 | `Select-String -Path src/docgen/infra/render.ts -Pattern 'InvalidArgs'` |
| 10 | CLI 清单是手写策展表 | `scripts/common/tools/build-cli-inventory.mjs:10`，原文 `const PROJECT_COMMANDS = [` | `scripts/common/tools/build-cli-inventory.mjs` | `Select-String -Path scripts/common/tools/build-cli-inventory.mjs -Pattern 'PROJECT_COMMANDS'` |
| 11 | `output/` 被 gitignore | `.gitignore:33`，原文 `output/` | 仓库根 `.gitignore` | `Select-String -Path .gitignore -Pattern '^output/$'` |
| 12 | `generate --check` 只做字节比对，不跑模型语义 | `src/docgen/builders/cli.ts:194`，原文 `} else if (check) {` | `src/docgen/builders/cli.ts` 生成循环 | `Select-String -Path src/docgen/builders/cli.ts -Pattern 'else if \(check\)'` |
| 13 | 模型语义校验的唯一入口是 `collectModelFindings` | `src/docgen/builders/cli.ts:273`，原文 `const findings = collectModelFindings()` | `src/docgen/builders/cli.ts` gate 前置 | `Select-String -Path src/docgen/builders/cli.ts -Pattern 'collectModelFindings\(\)'` |
| 14 | 未登记错误码在入口处兜底为退出码 2 | `src/docgen/builders/cli.ts:524`，原文 `exit = 2; // I2 fix：未映射错误码（系统错误 ENOENT/TypeError 等）兜底归环境档，不崩溃` | `src/docgen/builders/cli.ts` 错误出口 | `Select-String -Path src/docgen/builders/cli.ts -Pattern '兜底归环境档'` |
| 15 | 席位目录与 `SEAT_ORDER` 双向不等即模块加载期抛错（防漏扫/多扫） | `src/docgen/models/agents/source.ts:29`，原文 `throw new Error('MODEL_SEAT_DRIFT: SEAT_ORDER 缺` | `src/docgen/models/agents/source.ts` 席名适配层 | `Select-String -Path src/docgen/models/agents/source.ts -Pattern 'MODEL_SEAT_DRIFT'` |
| 16 | spec 已固定定义源路径与命名空间 | `spec:68`，原文 `data/docgen/definitions/<namespace>/<id>.json`；命名空间为 `common`、`rule`、`agent` | spec §3.2 输出节 | 打开 spec 第 68 行核对 |
| 17 | spec 已固定定义条目的四个字段与 `body` 形态 | `spec:115`，原文 `{ "id": "common.goodperson", "term": "好学生", "body": [ { "op": "gte", "field": "语文", "value": 90 } ], "owner": "rule-modeling" }` | spec §3.4 定义条目 | 打开 spec 第 115 行核对 |
| 18 | spec 已固定「只有完整 id 相同才算重复」 | `spec:118`，原文 `跨命名空间同名局部名不算重复，只有完整 id 相同才是 'DEF_DUPLICATE'` | spec §3.4 定义条目 | 打开 spec 第 118 行核对 |
| 19 | spec 已固定术语登记源路径与八字段 | `spec:69`，原文 `data/docgen/terms/<namespace>.json` | spec §3.2 输出节 | 打开 spec 第 69 行核对 |
| 20 | spec 已固定术语 `status` 四值域与孤儿只告警 | `spec:127`，原文 `status` 取值域：`declared`、`referenced`、`orphan`、`stale`（下一行 `spec:128` 为 `orphan` 只告警） | spec §3.4 术语条目 | 打开 spec 第 127-128 行核对 |
| 21 | spec 已给七个索引家族的 source 与 entrySchema | `spec:132`，原文 `entrySchema`（家族表三列：家族 / source / entrySchema，表体 spec:132-140） | spec §3.4 索引家族源与条目 | 打开 spec 第 132-140 行核对 |
| 22 | spec 已固定 `families.skill.enabled = false` | `spec:140`，原文 `families.skill.enabled = false` | spec §3.4 索引家族表末行 | 打开 spec 第 140 行核对 |
| 23 | spec 已固定基线哈希条目 schema | `spec:145`，原文 `{ "kind": "agent", "id": "reviewer-audit", "sha256": "...", "command": "npm run agents:baseline:check" }` | spec §3.4 基线哈希 | 打开 spec 第 145 行核对 |
| 24 | spec 已固定退出码口径 | `spec:150`，原文 `上表所有业务错误码 → exit 1。`（系统错误与未映射码见 `spec:151-152`） | spec §3.4 退出码口径 | 打开 spec 第 148-153 行核对 |
| 25 | spec 已固定「同一失败面必须两边都红」 | `spec:153`，原文 `check:model` 与 `agents:check` / `rules:check` 使用同一校验器：同一失败面必须两边都红，不是任一红。 | spec §3.4 退出码口径末行 | 打开 spec 第 153 行核对 |
| 26 | spec 已固定短名词 12 字符上限 | `spec:216`，原文 `短名词长度上限 12 字符；超限即视为复合概念，必须定义或改名。` | spec §5 边界第 4 条 | 打开 spec 第 216 行核对 |
| 27 | spec 已固定 M0 哈希落点 | `spec:295`，原文 `docs/devworkflows/<任务>/baseline-hashes.json` | spec §11 M0 行 | 打开 spec 第 295 行核对 |
| 28 | spec 已固定 18 行错误码表 | `spec:192`，原文 `UNKNOWN_KEY:<path>`（表体在 spec:192-209） | spec §5 错误码与观察命令表 | 打开 spec 第 188-209 行核对 |
| 29 | **查无记录**：`package.json` 的 scripts 段里没有 `check:model` / `check:skills` / `index:` 三类命令 | `package.json:5`，原文 `"scripts": {` | 仓库根 `package.json` scripts 段（`:5-43`） | `Select-String -Path package.json -Pattern 'check:model或check:skills或index:'` → 结果 0 条（本席按 `:5-43` 逐行核对，未跑命令） |

### 0.4 覆盖总表（每行指回 spec 节号、错误码或 A 编号）

| 覆盖对象 | spec 出处 | 用例 | 类型 |
|---|---|---|---|
| 未知键 | spec:171 | TC-07、08、09、10 | 负 |
| 未知算子 | spec:172 | TC-11、12、13 | 负 |
| 未知节点 / 类型 | spec:173 | TC-15、16、17 | 负 |
| 值里有整句 | spec:174 | TC-21、22、24 | 负 |
| 悬空定义引用 | spec:175 | TC-32 | 负 |
| 孤儿定义 | spec:176 | TC-33、39 | 负 / 边 |
| 重复定义 id | spec:177 | TC-34、36 | 负 |
| 定义索引过期 | spec:178 | TC-35 | 负 |
| 索引缺失 | spec:179 | TC-44 | 负 |
| 索引过期 | spec:180 | TC-46 | 负 |
| 索引家族 0 条 | spec:181 | TC-47、52 | 负 / 边 |
| 模型与产物不一致 | spec:182 | TC-53、54、55、56 | 负 |
| 技能复制判据 | spec:183 | TC-59 | 负 |
| 技能悬空指针 | spec:184 | TC-61 | 负 |
| 术语未登记 | spec:185 | TC-63、64 | 负 / 边 |
| 基线漂移无说明 | spec:186 | TC-73、75 | 负 / 边 |
| 边界：未知项一律红 | spec:213 | TC-18 | 边 |
| 边界：扫描 0 个文件 = 红 | spec:214 | TC-19、47 | 边 / 负 |
| 边界：豁免三要素 + 期限 | spec:215 | TC-68、69、70、71、72 | 负 / 正 |
| 边界：短名词 12 字符 | spec:216 | TC-30 | 边 |
| 码 `UNKNOWN_KEY:<path>` | spec:192 | TC-94 | 负 |
| 码 `UNKNOWN_OPERATOR:<path>:<op>` | spec:193 | TC-95 | 负 |
| 码 `UNKNOWN_TYPE:<type>` | spec:194 | TC-15、102 | 负 |
| 码 `UNKNOWN_NODE:<path>:<kind>` | spec:195 | TC-16、102 | 负 |
| 码 `MissingComponentData:<section>` | spec:196 | TC-17、102 | 负 |
| 码 `PROSE_VALUE:<path>` | spec:197 | TC-96 | 负 |
| 码 `DEF_DANGLING:<id>` | spec:198 | TC-97 | 负 |
| 码 `DEF_ORPHAN:<id>` | spec:199 | TC-33、102 | 负 |
| 码 `DEF_DUPLICATE:<id>` | spec:200 | TC-34、102 | 负 |
| 码 `DEF_INDEX_STALE:<id>` | spec:201 | TC-35、102 | 负 |
| 码 `INDEX_MISSING` | spec:202 | TC-98 | 负 |
| 码 `INDEX_STALE` | spec:203 | TC-98 | 负 |
| 码 `INDEX_EMPTY_FAMILY:<family>` | spec:204 | TC-98 | 负 |
| 码 `OUTPUT_MISMATCH:<id>` | spec:205 | TC-53、102 | 负 |
| 码 `SKILL_COPY:<file>` | spec:206 | TC-99 | 负 |
| 码 `SKILL_POINTER:<name>` | spec:207 | TC-61、102 | 负 |
| 码 `TERM_UNREGISTERED:<term>` | spec:208 | TC-100 | 负 |
| 码 `BASELINE_NO_NOTE:<id>` | spec:209 | TC-101 | 负 |
| 错误码表 18 行全覆盖 | spec:188-209 | TC-103 | 正 |
| 退出码口径（业务 1 / 系统 2 / 未映射 2） | spec:148-153 | TC-111 | 边 |
| 同一失败面两边都红 | spec:153 | TC-07、10、11、12 | 负 |
| 命令 `npm run check:model` | spec:73 | TC-90、93、102 | 正 / 边 |
| 命令 `npm run check:skills` | spec:74 | TC-91、93、102 | 正 / 边 |
| `npm run check` 含三段 | spec:75 | TC-92、50 | 正 / 负 |
| 定义条目四字段与 `body` 形态 | spec:115 | TC-107 | 正 |
| 完整 id 重复判定 | spec:118 | TC-34、40 | 负 / 正 |
| 术语 `status` 四值域 | spec:127 | TC-64、65、108 | 边 / 正 |
| 术语孤儿只告警 | spec:128 | TC-64 | 边 |
| 索引家族 source / entrySchema | spec:132-140 | TC-51、110 | 正 / 边 |
| `families.skill.enabled=false` | spec:140 | TC-110 | 边 |
| 基线哈希条目 schema | spec:145 | TC-02、104 | 正 |
| A1 总门禁通过 | spec:222 | TC-03 | 正 |
| A2 索引一致 | spec:223 | TC-42、43、44、45、50 | 正 / 负 |
| A3 未知算子被挡 | spec:224 | TC-11、12、13、95 | 负 |
| A4 agent 未知键被挡 | spec:225 | TC-07、09、10、94 | 负 |
| A5 整句被挡 | spec:226 | TC-21、24、96 | 负 |
| A6 定义四条门 | spec:227 | TC-32、33、34、35、97 | 负 |
| A7 输出不变 | spec:228 | TC-04、57、73、74、75、106 | 正 / 负 / 边 |
| A8 故障注入 | spec:229 | TC-76、77、78、79、80、81、82、105 | 负 / 正 |
| A9 检查有负例 | spec:230 | §0.7 台账 + TC-07…TC-102 的「先红」行 | — |
| A10 文档命名 | spec:231 | TC-05、06 | 正 / 负 |
| §4 模型状态守卫 | spec:159 | TC-07、15、18、20 | 负 / 边 / 正 |
| §4 索引状态守卫 | spec:160 | TC-42、46、47 | 正 / 负 |
| §4 定义状态守卫 | spec:161 | TC-33、39、40 | 负 / 边 / 正 |
| §4 技能脚本状态守卫 | spec:162 | TC-66、67 | 负 / 边 |
| §4 基线状态守卫 | spec:163 | TC-73、75 | 负 / 边 |
| §10.1 定义命名空间与源路径 | spec:281 | TC-40、107 | 正 |
| §10.2 连接词受控枚举 | spec:282 | TC-25、26 | 负 / 正 |
| §10.3 索引不进 git | spec:283 | TC-49 | 边 |
| §10.4 技能脚本 = 薄适配器 | spec:284 | TC-66、67 | 负 / 边 |
| §10.5 label-only → manual 四件 | spec:285 | TC-27、28、29 | 负 / 正 |
| §10.6 重签附变更说明 | spec:286 | TC-73、74 | 负 / 正 |
| §10.8 豁免登记落点 | spec:288 | TC-72、109 | 正 |
| §10.9 skill 家族 enabled:false | spec:289 | TC-110 | 边 |
| §9.2 新鲜度比条目不比源 sha | spec:273 | TC-48 | 边 |
| §9.2 提算子加 ctx 输出不变 | spec:271 | TC-04、57 | 正 |
| §9.2 先迁移脚本再删驱动 | spec:272 | TC-67 | 边 |
| M0 出口（含哈希落点） | spec:295 | TC-02、83、104 | 正 |
| M1 出口 | spec:296 | TC-84 | 正 |
| M2 出口 | spec:297 | TC-85 | 正 |
| M3 出口 | spec:298 | TC-86 | 正 |
| M4 出口 | spec:299 | TC-87 | 正 |
| M5 出口 | spec:300 | TC-88 | 正 |
| M6 出口（六类清单） | spec:301 | TC-89、105 | 正 |
| §3.3 接口类型契约 | spec:79-108 | TC-112、TC-113 | 正 / 负 |
| §13 句式节点与连接词枚举 | spec §13 | TC-25、TC-26、TC-112、TC-113 | 负 / 正 |

### 0.5 类型与计数（可机械复算）

- 总数：`(Select-String -Path 'docs/superpowers/specs/2026-11-30-model-render-unification-design-testcase.md' -Pattern '^### MRU-TC-\d+').Count` → **113**
- 正例：把上式 `-Pattern` 换成 `'^### MRU-TC-\d+【正例】'` → **42**
- 负例：换成 `'^### MRU-TC-\d+【负例】'` → **57**
- 边界：换成 `'^### MRU-TC-\d+【边界】'` → **14**
- 不等式：负例 + 边界 = 71 ≥ 正例 42（满足「负例与边界不少于正例」）。

### 0.6 单条用例的必填五要素

每条用例固定五栏：**覆盖**（spec 行号 + 失败面/码/A 编号）、**前置**（可判真假的状态）、**步骤**（可照抄命令，含注入与复原）、**预期**（退出码或错误码）、**判据**（什么情况判红）。缺任一栏 = 该用例不合格。

### 0.7 A9 先红后绿台账（实现前必跑一次，留档进 `gate-record.md`）

| 检查项 | 实现前（预期） | 实现后（预期） | 对应用例 |
|---|---|---|---|
| agent 未知键 | `npm run agents:check` → `exit=0`（键被忽略） | `exit=1` 且报 `UNKNOWN_KEY:<path>` | TC-07、94 |
| rule 未知算子报码 | `npm run rules:check` → `exit=1` 但 stderr 无 `UNKNOWN_OPERATOR` | `exit=1` 且含 `UNKNOWN_OPERATOR:<path>:<op>` | TC-11、95 |
| agent 未知算子 | `npm run agents:check` → `exit=1` 但 stderr 无 `UNKNOWN_OPERATOR` | `exit=1` 且含 `UNKNOWN_OPERATOR` | TC-12、95 |
| 整句值形态 | `npm run check` → `exit=0`（散文未被判） | `exit=1` 且含 `PROSE_VALUE:<path>` | TC-21、96 |
| 定义四条门 | `npm run check` → `exit=0`（无定义门） | `exit=1` 且含 `DEF_*` 码 | TC-32、33、34、35、97 |
| 索引缺失/过期/空家族 | `npm run index:check` → 命令不存在（`exit=1`，stderr 非判据） | `exit=1` 且含 `INDEX_MISSING` / `INDEX_STALE` / `INDEX_EMPTY_FAMILY` | TC-44、46、47、98 |
| 复制判据 | `npm run check` → `exit=0` | `exit=1` 且含 `SKILL_COPY:<file>` | TC-59、99 |
| 悬空指针 | `npm run check` → `exit=0` | `exit=1` 且含 `SKILL_POINTER:<name>` | TC-61 |
| 术语未登记 | `npm run check` → `exit=0` | `exit=1` 且含 `TERM_UNREGISTERED:<term>` | TC-63、100 |
| 基线漂移无说明 | `npm run check` → `exit=0`（无该门） | `exit=1` 且含 `BASELINE_NO_NOTE:<id>` | TC-73、101 |

> 判据：实现前「预期」列为红的行，必须在动手前真实跑出红；拿不出红的行 → 该检查设计不成立（spec:230、研究 §4.6.4「写不出负例就停」）。

### 0.8 spec 固定路径、数据格式与命令（本文件唯一取值处）

| 对象 | 固定值 | 依据 |
|---|---|---|
| 定义条目 | `data/docgen/definitions/<namespace>/<id>.json`，字段 `id`、`term`、`body`（节点数组）、`owner`；文件名 = 完整 id 去命名空间前缀 | spec:68、spec:115、spec:124 |
| 术语登记 | `data/docgen/terms/<namespace>.json`，八字段；`status` ∈ `declared`/`referenced`/`orphan`/`stale` | spec:69、spec:127 |
| 豁免登记 | `data/docgen/registry/waivers.json`，六字段 | spec:70 |
| 索引产物 | `output/registry/index.json`；`families.skill.enabled = false` | spec:67、spec:140 |
| 索引家族源 | operator / model / node / layout / definition / cli / skill 七行按 spec:132-140 表 | spec:132 |
| M0 哈希留档 | `docs/devworkflows/<任务>/baseline-hashes.json`，条目字段 `kind`、`id`、`sha256`、`command` | spec:295、spec:145 |
| 检查命令 | `npm run check:model`、`npm run check:skills`、`npm run index:check`、`npm run index:write`、`npm run check` | spec:72-75 |
| 退出码 | 业务错误码 → 1；系统错误 → 2；未映射 → 2；业务失败不得为 0 | spec:150-152 |

> 本表以外的路径/形态一律不认；用例里出现非本表取值即判该用例不合格（防漂移）。

---

## 1 基线与总门禁（M0 / A1 / A7 / A10）

### MRU-TC-01【正例】前置：工作树干净且生成物齐
- **覆盖**：spec:295（M0 出口的「check 绿」前提）；spec:262（依赖现有门禁）
- **前置**：仓库已 clone；`node -v` ≥ 22.18（`package.json:48`）；`scs --version` 可执行
- **步骤**：① `git status --porcelain` ② `npm run agents:generate; npm run rules:generate` ③ `npm run check; "exit=$LASTEXITCODE"`
- **预期**：① stdout 为空 ② 两命令 `exit=0` ③ `exit=0`，stdout 末行 `check 全部通过`
- **判据**：① 有任意一行即红（工作区不干净，注入-复原协议不成立）；② 或 ③ 非 0 即红

### MRU-TC-02【正例】M0 冻结：产物哈希留档到 spec 固定落点与字段
- **覆盖**：spec:295（哈希留档落点）；spec:145（条目 schema：kind、id、sha256、command）；A7（spec:228）
- **前置**：TC-01 通过；`docs/devworkflows/<任务>/` 已存在（不存在则先建目录，属 M0 动作）
- **步骤**：① `Get-FileHash output/agents/*.md,output/rules/*.md -Algorithm SHA256 | Sort-Object Path | ConvertTo-Json | Out-File -Encoding utf8 "docs/devworkflows/<任务>/baseline-hashes.json"` ② 立刻重复到 `tmp/hashes-2.json` ③ `Compare-Object (Get-Content "docs/devworkflows/<任务>/baseline-hashes.json") (Get-Content tmp/hashes-2.json)` ④ 抽一条核对含 `kind`、`id`、`sha256`、`command` 四字段
- **预期**：③ 无输出；④ 四字段齐；条目数 = `output/agents` 的 `.md` 数 + `output/rules` 的 `.md` 数
- **判据**：③ 有差异即红；④ 缺字段即红；条目数为 0 即红（spec:214 同口径）；落点不是本表路径即红

### MRU-TC-03【正例】A1：总门禁退出 0
- **覆盖**：A1（spec:222）
- **前置**：TC-01 通过
- **步骤**：`npm run check; "exit=$LASTEXITCODE"`
- **预期**：`exit=0`；stdout 末行 `check 全部通过`
- **判据**：非 0 即红；M2 落地后 stdout 必须出现索引段一行（spec:75「包含以上全部」），缺该行也判红

### MRU-TC-04【正例】A7：M0–M5 生成物与基线逐字节相同（点名两条命令）
- **覆盖**：A7（spec:228）；§9.2 风险「提算子加 ctx 后签名变化 → 输出不变」（spec:271）
- **前置**：TC-02 的 `docs/devworkflows/<任务>/baseline-hashes.json` 存在；当前里程碑 ∈ {M0…M5}
- **步骤**：① `npm run agents:baseline:check; "exit=$LASTEXITCODE"` ② `npm run rules:baseline:check; "exit=$LASTEXITCODE"` ③ 重算 `Get-FileHash` 与哈希文件逐行比对
- **预期**：①② `exit=0`；③ 逐行相同
- **判据**：任一不同即红。M6 例外：M6 允许变化，但必须同时满足 TC-74（重签 + 变更说明同批）与 TC-106（`baseline:update` 口径）

### MRU-TC-05【正例】A10：文档命名检查退出 0
- **覆盖**：A10（spec:231）
- **前置**：TC-01 通过
- **步骤**：`npm run doc:name; "exit=$LASTEXITCODE"`
- **预期**：`exit=0`
- **判据**：非 0 即红；只判退出码，不判文案

### MRU-TC-06【负例】A10 反向：specs 下新建无日期前缀文件即红
- **覆盖**：A10（spec:231，反向取证）
- **前置**：TC-05 为绿
- **步骤**：① 新建 `docs/superpowers/specs/mru-unnamed.md`（内容任意一行）② `npm run doc:name; "exit=$LASTEXITCODE"` ③ 删除该文件后复跑
- **预期**：② `exit=1`，stdout/stderr 点名 `docs/superpowers/specs/mru-unnamed.md`；③ `exit=0`
- **判据**：② 为 0 即红（判据在 `scripts/docs-placement/doc/doc-name.mjs:33` 的 `DATE_FILE_RE`）；③ 未回绿即红

---

## 2 注册契约与未知项（§5 前 3 面 / 边界 B-01、B-02；A3、A4）

### MRU-TC-07【负例】未知键：agent 模型顶层多写一个键（两边都必须红）
- **覆盖**：spec:171（未知键）；A4（spec:225）；spec:153（同一校验器，两边都红）；§4:159 守卫
- **前置**：TC-01 通过；M3 已落地
- **步骤**：① 在 `data/docgen/models/agents/jsons/senior-sdet/index.json` 顶层加 `"__mru_fault_key": 1` ② `npm run agents:check; "exit=$LASTEXITCODE"` ③ `npm run check:model; "exit=$LASTEXITCODE"` ④ 复原后复跑 ②③
- **预期**：② `exit=1`；③ `exit=1` 且 stderr 含 `UNKNOWN_KEY:` 与 `__mru_fault_key`；④ 两命令均 `exit=0`
- **判据**：② 见 `exit=0` 即红（键被忽略）；② 为 2 也红（业务码必须落 1，spec:150）；③ 未报 `UNKNOWN_KEY` 即红；③ 为 0 也红（spec:153 要求两边都红）；④ 未回绿即红

### MRU-TC-08【负例】未知键：rule 模型顶层多写一个键（现状已红，作回归锚）
- **覆盖**：spec:171；§1.2 目标 3「键策略两边一致」（spec:28）
- **前置**：TC-01 通过
- **步骤**：① 在 `data/docgen/models/rules/jsons/evidence-before-conclusion/index.json` 顶层加 `"__mru_fault_key": 1` ② `npm run rules:check; "exit=$LASTEXITCODE"` ③ 复原后复跑
- **预期**：② `exit=1`，stderr 含 `未登记字段 __mru_fault_key` 或 `UNKNOWN_KEY`；③ `exit=0`
- **判据**：② 为 0 即红；这是既有行为（`src/docgen/models/rules/types/schema.ts:504`），本轮不得回退成放行；③ 未回绿即红

### MRU-TC-09【负例】未知键：嵌套位置（条目内部）同样被拒
- **覆盖**：A4（spec:225）；spec:171
- **前置**：TC-01 通过；M3 已落地
- **步骤**：① 在 `senior-sdet/index.json` 的 `checklist.items[0]` 内加 `"__mru_fault_nested": 1` ② `npm run agents:check` ③ 复原后复跑
- **预期**：② `exit=1`，stderr 同时点名 `checklist.items[0]` 与 `__mru_fault_nested`；③ `exit=0`
- **判据**：② 为 0 即红（只挡顶层的实现不算通过）；② 未点名路径也红（无法定位就不可修）

### MRU-TC-10【负例】键策略两边一致：同一语义位置两边各注入未登记键，两个命令都红
- **覆盖**：spec:28（目标 3）；A4（spec:225）；spec:171；spec:153（两边都红）
- **前置**：TC-01 通过；M3 已落地
- **步骤**：① agent 侧在 `checkCriteria.<任一id>` 内加 `"__mru_pair": 1` ② rule 侧在 `assert[0].gloss[0]` 内加 `"__mru_pair": 1` ③ 先跑 `npm run agents:check` 再跑 `npm run rules:check`，再各跑一次 `npm run check:model` ④ 复原后复跑
- **预期**：③ 四条命令均 `exit=1`，各自 stderr 含 `__mru_pair`；④ 均 `exit=0`
- **判据**：任一命令 `exit=0` 即红（违反 spec:28 与 spec:153）；复原未回绿即红

### MRU-TC-11【负例】A3：rule 未注册算子被挡且报 `UNKNOWN_OPERATOR`
- **覆盖**：A3（spec:224）；spec:172；码 `UNKNOWN_OPERATOR:<path>:<op>`（spec:193）；spec:153
- **前置**：TC-01 通过；M1 已落地
- **步骤**：① 把 `evidence-before-conclusion/index.json` 的 `when.op` 由 `eq` 改为 `notAnOp` ② `npm run rules:check; "exit=$LASTEXITCODE"` ③ `npm run check:model; "exit=$LASTEXITCODE"` ④ 复原后复跑
- **预期**：② `exit=1` 且 stderr 含 `UNKNOWN_OPERATOR`；③ `exit=1` 且含 `UNKNOWN_OPERATOR:` 与 `notAnOp`；④ 均 `exit=0`
- **判据**：② 为 0 即红；② 为 2 即红（A3 明写 exit 1）；② 不含 `UNKNOWN_OPERATOR` 即红；③ 为 0 也红（spec:153）；④ 未回绿即红

### MRU-TC-12【负例】A3：agent 未注册算子被挡且报 `UNKNOWN_OPERATOR`
- **覆盖**：A3（spec:224）；spec:172；码 `UNKNOWN_OPERATOR:<path>:<op>`（spec:193）；spec:153
- **前置**：TC-01 通过；M1 已落地
- **步骤**：① 把 `senior-sdet/index.json` 任一 `checkCriteria.<id>.observable[0].op` 改为 `notAnOp` ② `npm run agents:check` ③ `npm run check:model` ④ 复原后复跑
- **预期**：② `exit=1`；③ `exit=1` 且 stderr 含 `UNKNOWN_OPERATOR:` 与 `notAnOp`；④ 均 `exit=0`
- **判据**：② 为 0 或为 2 即红；stderr 不含 `UNKNOWN_OPERATOR` 即红（现状 `OP[o.op] ? … : o.op` 静默漏出，`src/docgen/models/agents/render/sections.ts:375`）；③ 为 0 也红（spec:153）

### MRU-TC-13【负例】渲染期不得把未注册算子代号写进产物
- **覆盖**：spec:172（阻断面）；研究 §3.8.1 A5「没有静默兜底」
- **前置**：TC-12 的注入仍在
- **步骤**：① `npm run agents:preview; "exit=$LASTEXITCODE"` ② `(Select-String -Path output/agents/*.md -Pattern 'notAnOp').Count` ③ 复原后 `npm run agents:preview` 并复算 ②
- **预期**：① `exit≠0`（渲染前即失败，不留半成品）；② `0`；③ `exit=0` 且 ② 仍为 `0`
- **判据**：① 为 0 即红；② 大于 0 即红

### MRU-TC-14【正例】静默兜底清零
- **覆盖**：研究 §3.8.1 A5（由 spec:172 的「检测/阻断」要求派生）；§9.2 风险（spec:271）
- **前置**：M1 已落地
- **步骤**：① 在 `src` 下检索 `: o.op` ② 检索 `? OPS[` ③ 检索 `?? o.op`
- **预期**：三个 `Count` 均为 `0`
- **判据**：任一 `Count > 0` 即红（存在兜底就有泄漏路径）

### MRU-TC-15【负例】未知类型：`modelType` 写未注册类型名即停
- **覆盖**：spec:173（未知节点/类型）；§4:159 守卫；码 `UNKNOWN_TYPE:<type>`（spec:194）
- **前置**：TC-01 通过；M1/M3 已落地
- **步骤**：① 在 `senior-sdet/index.json` 顶层把 `modelType` 改为 `"ghostType"` ② `npm run check:model` ③ `npm run agents:gate` ④ 复原后复跑
- **预期**：② ③ `exit≠0`，stderr 含 `UNKNOWN_TYPE:` 与 `ghostType`；④ 均 `exit=0`
- **判据**：② 或 ③ 为 0 即红；② 报的码不是 `UNKNOWN_TYPE` 即红（旧实现只有 `TYPE_UNKNOWN`，须按 spec:194 对齐）

### MRU-TC-16【负例】未知节点：条件树里出现未登记节点键
- **覆盖**：spec:173；§4:159；码 `UNKNOWN_NODE:<path>:<kind>`（spec:195）
- **前置**：TC-01 通过；M3 已落地
- **步骤**：① 在 `evidence-before-conclusion/index.json` 的 `assert[0].allOf[0]` 内加 `"mostlyOf": [{ "field": "anchor", "op": "nonEmpty" }]` ② `npm run check:model` ③ 复原后复跑
- **预期**：② `exit=1`，stderr 含 `UNKNOWN_NODE:` 与 `mostlyOf`；③ `exit=0`
- **判据**：② 为 0 即红；② 未点名 `mostlyOf` 也红

### MRU-TC-17【负例】未知布局：布局指向未注册段即 `MissingComponentData`（检查期与生成期都报）
- **覆盖**：spec:173；码 `MissingComponentData:<section>`（spec:196）；`src/docgen/models/agents/kind.ts:47-53` 的既有守卫
- **前置**：M1 已落地
- **步骤**：① 在 `src/docgen/models/agents/test/kind.test.ts` 加一条负例断言：`kind.layout('ghost')` 抛错且 `code === 'MissingComponentData'`、`exitCode === 2` ② `node --test src/docgen/models/agents/test/kind.test.ts; "exit=$LASTEXITCODE"` ③ 在分支上把某类型布局加一段 `ghostSection`，跑 `npm run check:model` 与 `npm run agents:preview` ④ 复原
- **预期**：② `exit=0`（断言成立）；③ 两命令 `exit≠0` 且 stderr 含 `MissingComponentData` 与段名；④ 复原后 `npm run check:model` `exit=0`
- **判据**：② 非 0 即红，且断言必须同时校验 `code` 与 `exitCode`；③ 任一命令为 0 即红（spec:196 要求「生成阶段同样报」）

### MRU-TC-18【边界】没有「新东西先放行」的默认（B-01）
- **覆盖**：spec:213（未知项一律红，不设放行默认）
- **前置**：TC-07 的注入仍在
- **步骤**：① `npm run agents:check -- --force; "exit=$LASTEXITCODE"` ② `$env:CHECK_BYPASS='1'; npm run check; "exit=$LASTEXITCODE"` ③ 清空该变量后复原注入并复跑
- **预期**：① `exit=1`；② `exit=1`（旁路只跳 ⑥ 段，见 `scripts/check-all.mjs:58-61`）；③ `exit=0`
- **判据**：① 或 ② 为 0 即红（违反 spec:213）；② 若输出 `BYPASS:` 行仍为 0 也红

### MRU-TC-19【边界】扫描面漏扫/为空一律红（B-02）
- **覆盖**：spec:214（扫描 0 个文件 = 红）；spec:173
- **前置**：TC-01 通过
- **步骤**：① 新建目录 `data/docgen/models/agents/jsons/mru-ghost/` 并写入最小 `index.json`（内容 `{ "id": "mru-ghost" }`）② `npm run agents:check; "exit=$LASTEXITCODE"` ③ 删除该目录后复跑
- **预期**：② `exit≠0`，stderr 含 `MODEL_SEAT_DRIFT`（`src/docgen/models/agents/source.ts:29`）；③ `exit=0`
- **判据**：② 为 0 即红（未登记模型被静默忽略 = 漏扫）；③ 未回绿即红。索引侧的空家族另由 TC-98 取证，二者都必须红

### MRU-TC-20【正例】干净模型：无未知项时全绿
- **覆盖**：spec:171、172、173 的正向对照；A1（spec:222）
- **前置**：所有注入已复原；`git status --porcelain` 为空
- **步骤**：`npm run check:model; npm run agents:check; npm run rules:check; "exit=$LASTEXITCODE"`
- **预期**：三条命令均 `exit=0`
- **判据**：任一非 0 即红（否则前面所有负例的「红」无法证明是注入造成的）

---

## 3 值形态与散文（§5「整句」；A5；§10.2 / §10.5）

### MRU-TC-21【负例】A5：字段写整句即红
- **覆盖**：A5（spec:226）；spec:174；spec:28（散文按值形态判）
- **前置**：TC-01 通过；M3 已落地
- **步骤**：① 把 `senior-sdet/index.json` 的 `seat.display` 改为 `"这是一个完整的句子，用来测试值形态检查。"` ② `npm run check:model; "exit=$LASTEXITCODE"` ③ 复原后复跑
- **预期**：② `exit=1`，stderr 含 `PROSE_VALUE:` 与 `seat.display`；③ `exit=0`
- **判据**：② 为 0 即红；② 未点名字段路径也红

### MRU-TC-22【负例】按键名判不算过：新键名里塞整句同样红
- **覆盖**：spec:28「散文检查不按「键名」判，按「值形态」判」
- **前置**：TC-01 通过；M3 已落地
- **步骤**：① 在 `senior-sdet/index.json` 顶层加 `"__mru_prose_key": "先检查再阻断，最后复验才算完成。"` ② `npm run check:model` ③ 复原后复跑
- **预期**：② `exit=1`，stderr 同时或分别给出 `UNKNOWN_KEY` 与 `PROSE_VALUE` 两类问题；③ `exit=0`
- **判据**：② 为 0 即红；若只有 `UNKNOWN_KEY` 而无 `PROSE_VALUE`，本用例仍判红（按名字白名单放过了值）

### MRU-TC-23【正例】值形态白名单五类都放行
- **覆盖**：spec:28；spec:174（反向对照）
- **前置**：TC-01 通过；M3 已落地
- **步骤**：① 在一个模型里分别写入：纯名词（`"reviewer-audit"`）、枚举（`"miss"`）、数字（`12`）、正则（`"^[a-z-]+$"`）、定义引用（`["common.goodperson"]`）② `npm run check:model` ③ 复原
- **预期**：② `exit=0`
- **判据**：② 非 0 即红（白名单把合法形态也拦了 = 假阳）；复原后必须复跑一次仍为 0

### MRU-TC-24【负例】句子模板（带占位符）即红
- **覆盖**：A5（spec:226）；spec:174；§1.1 依据「模型有句式模板，渲染器另写一份」（spec:20）
- **前置**：TC-01 通过；M3 已落地
- **步骤**：① 把 `_shared.json:34` 的 `noteTemplate` 整串挪到任一 rule 模型的 `title`（保留 `{enum}` 占位符）② `npm run check:model` ③ 复原后复跑
- **预期**：② `exit=1`，stderr 含 `PROSE_VALUE` 或「模板」字样；③ `exit=0`
- **判据**：② 为 0 即红（带占位符的整句被当成合法文案）

### MRU-TC-25【负例】连接词未登记 id 即红
- **覆盖**：spec:282（假设 2）；spec:174
- **前置**：TC-01 通过；M3 已落地
- **步骤**：① 在任一 agent 模型的句式位置引用 `"andAlsoGhost"` 作为连接词 id ② `npm run check:model` ③ 复原后复跑
- **预期**：② `exit=1`，stderr 含 `andAlsoGhost`；③ `exit=0`
- **判据**：② 为 0 即红（自由字符串连接词被接受）；若报错未点名 id 也红

### MRU-TC-26【正例】连接词枚举内 id 放行
- **覆盖**：spec:282；spec:174
- **前置**：TC-25 的注入已复原
- **步骤**：① 取连接词枚举任一成员 id，在模型句式位置引用 ② `npm run check:model` ③ 复原
- **预期**：② `exit=0`
- **判据**：② 非 0 即红（枚举本身不可用）

### MRU-TC-27【负例】manual 算子四件缺任一即红（四个子注入）
- **覆盖**：spec:285（假设 5：必须给 `prompt` / `passWhen` / `failWhen` / `evidence`）
- **前置**：TC-01 通过；M1 已落地
- **步骤**：① 取一个 `mode: manual` 的算子声明，依次删去 `prompt`、`passWhen`、`failWhen`、`evidence`（每次只删一件）② 每删一件跑 `npm run check:model` ③ 复原后复跑
- **预期**：② 四次均 `exit=1`，stderr 点名缺的那件；③ `exit=0`
- **判据**：任一次为 0 即红；四次必须都跑到，缺跑一次也算不合格

### MRU-TC-28【正例】manual 算子四件齐即绿
- **覆盖**：spec:285；spec:172（正向对照）
- **前置**：TC-27 的注入已复原
- **步骤**：`npm run check:model; "exit=$LASTEXITCODE"`
- **预期**：`exit=0`
- **判据**：非 0 即红（四件齐仍被拦 = 假阳）

### MRU-TC-29【负例】`label-only` 形态仍存在即红
- **覆盖**：spec:285；spec:313（不接受项「未知项被静默放行」）
- **前置**：TC-01 通过；M1 已落地
- **步骤**：① 在算子声明里写一个只有 `label`、无 `mode` 的算子 ② `npm run check:model` ③ 复原后复跑
- **预期**：② `exit=1`，stderr 含「mode」或缺件名；③ `exit=0`
- **判据**：② 为 0 即红（`label-only` 残留）

### MRU-TC-30【边界】短名词 12 字符硬上限（spec 已固化，不再按实现值浮动）
- **覆盖**：spec:216（「短名词长度上限 12 字符；超限即视为复合概念」）；spec:28
- **前置**：TC-01 通过；M3 已落地
- **步骤**：① 把 `title` 写成恰好 12 个汉字的名词短语（无标点），跑 `npm run check:model` ② 改成 13 个汉字，跑 `npm run check:model` ③ 复原
- **预期**：① `exit=0`（12 字符是上限内的合法值）② `exit=1`，stderr 含「长度」与上限值 `12` ③ `exit=0`
- **判据**：① 非 0 即红（上限被实现得更严 = 假阳）；② 为 0 即红（上限失效）；② 报的上限值不是 12 也红（spec:216 固定）

---

## 4 定义结构体与四条门（§5 中 4 面；A6；§4:161 / §10.1）

### MRU-TC-31【正例】定义是结构体：单源、模型只存 id、产物 inline
- **覆盖**：spec:29；spec:68（定义源路径）；spec:115（条目四字段与 `body` 形态）
- **前置**：M4 已落地；`data/docgen/definitions/` 下至少一条定义被引用
- **步骤**：① 在 `data/docgen/definitions/` 检索该完整 id 的正文出现次数 ② 核对模型侧只出现 id 字符串 ③ 在 `output/rules/*.md` 或 `output/agents/*.md` 的「定义」区检索该定义正文
- **预期**：① 正文只出现在 `data/docgen/definitions/<namespace>/<id>.json` 一处 ② 模型侧无正文、只有 id ③ 产物「定义」区逐字包含正文
- **判据**：任一条不成立即红；② 出现正文 = 复制；③ 缺正文 = 没做 inline；定义出现在 `data/docgen/definitions/` 以外也红

### MRU-TC-32【负例】A6 悬空：引用不存在的定义 id → 门禁 exit 1
- **覆盖**：A6（spec:227）；spec:175；码 `DEF_DANGLING:<id>`（spec:198）
- **前置**：M4 已落地；TC-01 通过
- **步骤**：① 在 `evidence-before-conclusion/index.json` 的定义引用数组里加 `"common.ghost"` ② `npm run check:model; "exit=$LASTEXITCODE"` ③ 复原后复跑
- **预期**：② `exit=1`，stderr 含 `DEF_DANGLING:` 与 `common.ghost`；③ `exit=0`
- **判据**：② 为 0 即红；② 未点名 id 也红；② 报别的码（笼统「悬空」无码）也红

### MRU-TC-33【负例】A6 孤儿：定义存在但无人引用 → 门禁 exit 1
- **覆盖**：A6（spec:227）；spec:176；码 `DEF_ORPHAN:<id>`（spec:199）；§4:161 守卫；spec:128（定义孤儿仍红，术语孤儿只告警）
- **前置**：M4 已落地；已有一条被引用的定义
- **步骤**：① 记下该完整 id ② 从所有模型里删去对该 id 的引用（`data/docgen/definitions/` 不动）③ `npm run check:model` ④ 复原后复跑
- **预期**：③ `exit=1`，stderr 含 `DEF_ORPHAN:` 与该完整 id；④ `exit=0`
- **判据**：③ 为 0 即红（无消费者的定义被当作正常）；④ 未回绿即红

### MRU-TC-34【负例】A6 重复 id：两个条目用同一**完整 id** → 门禁 exit 1
- **覆盖**：A6（spec:227）；spec:177；spec:118（只有完整 id 相同才算重复）；码 `DEF_DUPLICATE:<id>`（spec:200）
- **前置**：M4 已落地；`data/docgen/definitions/common/` 可写
- **步骤**：① 复制 `data/docgen/definitions/common/x.json` 为 `common/x-copy.json`，但内容里 `"id"` 仍为 `common.x`（文件名与 id 不一致且 id 重复）② `npm run check:model` ③ 复原后复跑
- **预期**：② `exit=1`，stderr 含 `DEF_DUPLICATE:` 与 `common.x`，并同时给出两处文件路径；③ `exit=0`
- **判据**：② 为 0 即红；只报一处路径即红（重复必须两处都点名）；若把 `common.x` 与 `rule.x` 判成重复，本用例在 TC-40 处会暴露（两个用例必须一绿一红）

### MRU-TC-35【负例】A6 过期：定义正文已改、索引/引用快照未重算 → 门禁 exit 1
- **覆盖**：A6（spec:227）；spec:178；码 `DEF_INDEX_STALE:<id>`（spec:201）
- **前置**：M4 已落地；该次改动不跑 `index:write`
- **步骤**：① 改 `data/docgen/definitions/<namespace>/<id>.json` 中一条定义的 `body`（加一个节点）② 不跑 `index:write`，直接 `npm run check:model` ③ 跑 `npm run index:write; npm run check:model` ④ 复原
- **预期**：② `exit=1`，stderr 含 `DEF_INDEX_STALE:` 与定义 id；③ `exit=0`
- **判据**：② 为 0 即红（定义门没比内容指纹）；③ 未回绿即红

### MRU-TC-36【负例】单源违规：同一正文出现在两个不同完整 id 下
- **覆盖**：spec:29（单源存储）；spec:119（`body` 是节点数组）；spec:177 的邻近失败面
- **前置**：M4 已落地
- **步骤**：① 把一条定义的 `body` 原样复制进 `data/docgen/definitions/` 另一个完整 id 的文件里（id 不同、`body` 相同）② `npm run check:model` ③ 复原
- **预期**：② `exit=1`，stderr 含两处路径与「重复正文/指纹相同」字样
- **判据**：② 为 0 即红（同文不同 id 的复制被放过，等于允许复制定义）

### MRU-TC-37【负例】定义循环依赖即红
- **覆盖**：研究 §3.4「终止：循环检测 + 深度上限」；spec:119（`body` 可引用定义节点）
- **前置**：M4 已落地
- **步骤**：① 在 `data/docgen/definitions/` 写 A→B、B→A 两条依赖 ② `npm run check:model` ③ 复原
- **预期**：② `exit=1`，stderr 含循环路径（`A → B → A`）
- **判据**：② 为 0 即红；② 只报「超时/栈溢出」也红（必须是可读的循环报错）

### MRU-TC-38【边界】定义嵌套深度超上限即红
- **覆盖**：研究 §3.4「深度上限」；spec:119
- **前置**：M4 已落地
- **步骤**：① 构造 A1→A2→…→A11 的链（上限按实现登记值，先读上限）② 若上限为 10，则 11 层必须红 ③ 复原
- **预期**：② `exit=1`，stderr 含深度值与上限
- **判据**：② 为 0 即红；上限值必须能从 stderr 或登记项读到，读不到也红（不可观察 = 不可测）

### MRU-TC-39【边界】提升时机：没有第二个消费者就放进共享命名空间 = 孤儿
- **覆盖**：spec:281（假设 1：owner 是第一个定义者；脚本按引用数提示提升）；spec:176
- **前置**：M4 已落地；`data/docgen/definitions/common/` 下该完整 id 无消费者
- **步骤**：① 在 `data/docgen/definitions/common/` 加一条新定义、不给任何模型引用 ② `npm run check:model` ③ 复原
- **预期**：② `exit=1`，stderr 含 `DEF_ORPHAN:` 与该完整 id
- **判据**：② 为 0 即红（提前提升被放过）

### MRU-TC-40【正例】命名空间分域：`common.x` / `rule.x` / `agent.x` 三个完整 id 并存不冲突
- **覆盖**：spec:281（假设 1）；spec:118（跨命名空间同名局部名不算重复）
- **前置**：M4 已落地；三个命名空间目录均可写
- **步骤**：① 在 `data/docgen/definitions/{common,rule,agent}/x.json` 各写一条定义，`id` 分别为 `common.x`、`rule.x`、`agent.x`（`body` 各不相同）② `npm run check:model` ③ 复原
- **预期**：② `exit=0`
- **判据**：② 非 0 即红（把跨域同名当重复 = 与 spec:118 冲突）；若报 `DEF_DUPLICATE` 即红

### MRU-TC-41【正例】产物定义区无悬空导航链接
- **覆盖**：spec:29（「链接只做人的导航」）；spec:175 的反向
- **前置**：TC-01 通过；output 已生成
- **步骤**：① 提取 `output/rules/*.md`、`output/agents/*.md` 中定义区的所有链接目标 ② 逐个 `Test-Path`
- **预期**：② 全部 `True`
- **判据**：任一 `False` 即红

---

## 5 索引引擎与新鲜度（§5 后 3 面；A2；§4:160；§9.2）

### MRU-TC-42【正例】`index:write` 幂等：两次生成字节相同
- **覆盖**：A2（spec:223）；spec:283（索引不进 git、随时生成）；研究 §3.8「稳定排序」
- **前置**：M2 已落地；`output/` 已存在
- **步骤**：① `npm run index:write; "exit=$LASTEXITCODE"` ② `Copy-Item output/registry/index.json tmp/index-1.json` ③ 再跑一次 `index:write` ④ `Compare-Object (Get-Content tmp/index-1.json) (Get-Content output/registry/index.json)`
- **预期**：① ③ `exit=0`；④ 无输出
- **判据**：④ 有差异即红（含时间戳、顺序不稳、CRLF 都会红）

### MRU-TC-43【正例】`index:check` 在干净树上退出 0
- **覆盖**：A2（spec:223）；spec:283
- **前置**：TC-42 刚跑过 `index:write`
- **步骤**：`npm run index:check; "exit=$LASTEXITCODE"`
- **预期**：`exit=0`
- **判据**：非 0 即红

### MRU-TC-44【负例】索引缺失：删掉索引文件 → `index:check` exit 1
- **覆盖**：spec:179；A2（spec:223）；码 `INDEX_MISSING`（spec:202）
- **前置**：TC-43 为绿
- **步骤**：① `Remove-Item output/registry/index.json` ② `npm run index:check; "exit=$LASTEXITCODE"` ③ `npm run index:write` 后复跑 ②
- **预期**：② `exit=1`，stderr 含 `INDEX_MISSING` 与路径 `output/registry/index.json`；③ `exit=0`
- **判据**：② 为 0 即红（缺文件被当成空索引通过）

### MRU-TC-45【负例】索引过期：手改一条条目 → `index:check` exit 1 且点出 id
- **覆盖**：spec:180；A2（spec:223「手改或删索引 → exit 1」）；码 `INDEX_STALE`（spec:203）
- **前置**：TC-43 为绿
- **步骤**：① 在 `output/registry/index.json` 里改任一算子的中文说法或参数值 ② `npm run index:check; "exit=$LASTEXITCODE"` ③ `npm run index:write` 后复跑
- **预期**：② `exit=1`，stderr 含 `INDEX_STALE` 与被改条目的 id；③ `exit=0`
- **判据**：② 为 0 即红；② 不点名 id 也红

### MRU-TC-46【负例】源已变、索引未重写 → `index:check` exit 1
- **覆盖**：spec:180；spec:283；码 `INDEX_STALE`（spec:203）
- **前置**：TC-43 为绿；M2 已落地
- **步骤**：① 按 spec:134 在 operator 家族的 `source` 文件里给一个算子加新参数（或改 label）② 不跑 `index:write`，直接 `npm run index:check` ③ `npm run index:write` 后复跑 ④ 复原
- **预期**：② `exit=1`，stderr 含 `INDEX_STALE` 并点名该算子 id；③ `exit=0`；④ 复原后 `index:write; index:check` 仍 `exit=0`
- **判据**：② 为 0 即红（索引没跟着源走）

### MRU-TC-47【负例】索引家族 0 条 → `index:check` exit 1
- **覆盖**：spec:181；spec:214；A2（spec:223）；码 `INDEX_EMPTY_FAMILY:<family>`（spec:204）
- **前置**：M2 已落地；可临时改一个家族的扫描根
- **步骤**：① 把某家族（如 `operator`）的 `source` 指向一个空文件集合（或在分支上注释其 `entries()` 的扫描）② `npm run index:check; "exit=$LASTEXITCODE"` ③ 复原后复跑
- **预期**：② `exit=1`，stderr 含 `INDEX_EMPTY_FAMILY:` 与该家族 id；③ `exit=0`
- **判据**：② 为 0 即红；② 未点名家族 id 也红

### MRU-TC-48【边界】只改注释不触发重写（新鲜度比条目，不比源 sha）
- **覆盖**：spec:273（风险缓解：新鲜度比重新生成的条目，不比源 sha）
- **前置**：TC-43 为绿
- **步骤**：① 在 `src/docgen/models/shared/operators.ts`（spec:134 指明的 operator 源）加一行注释 ② `npm run index:check; "exit=$LASTEXITCODE"` ③ 复原
- **预期**：② `exit=0`
- **判据**：② 非 0 即红（按源文件 sha 判新鲜，spec:273 明令不许）

### MRU-TC-49【边界】索引不进 git：已忽略，且强制入库必须被拦
- **覆盖**：spec:283（假设 3）；spec:310（不接受项「索引提交进 git 但没有新鲜度门」）
- **前置**：TC-43 为绿
- **步骤**：① `git check-ignore -v output/registry/index.json; "exit=$LASTEXITCODE"` ② `git add -f output/registry/index.json` ③ `npm run check; "exit=$LASTEXITCODE"` ④ `git rm --cached output/registry/index.json`（用户执行）
- **预期**：① `exit=0` 且输出含 `.gitignore:33`；③ `exit=1`
- **判据**：① 非 0 即红（未被忽略）；③ 为 0 即红（索引可被提交而门禁不响）

### MRU-TC-50【负例】`npm run check` 覆盖索引段：索引坏 → check 红
- **覆盖**：spec:75（`npm run check` 包含以上全部）；A1（spec:222）
- **前置**：TC-43 为绿
- **步骤**：① 手改 `output/registry/index.json` 一条 ② `npm run check; "exit=$LASTEXITCODE"` ③ `npm run index:write` 后复跑
- **预期**：② `exit=1` 且 stdout 出现索引段失败行（含 `INDEX_STALE`）；③ `exit=0`
- **判据**：② 为 0 即红；② stdout 无索引段行也红

### MRU-TC-51【正例】索引七家族都有条目或显式 disabled
- **覆盖**：spec:101（`IndexFamily.id` 七值）；spec:132-140（七家族 source 与 entrySchema）；spec:140（skill 未启用）
- **前置**：TC-42 已产出索引
- **步骤**：① 对 `"operator"`、`"model"`、`"node"`、`"layout"`、`"definition"`、`"cli"` 逐个跑 `(Select-String -Path output/registry/index.json -Pattern '"<家族名>"').Count` ② 对 `skill` 核对 `families.skill.enabled` 为 `false`
- **预期**：① 六个 `Count` 均 ≥ 1 ② `skill` 有显式 disabled 标记（由 TC-110 具体取证）
- **判据**：① 任一为 0 即红（家族缺失）；② 无标记也红；`skill` 无条目但有 disabled 标记按 spec:140 判绿

### MRU-TC-52【边界】「家族缺失」与「家族 0 条」必须可区分
- **覆盖**：spec:181；spec:101；研究 §3.8 B3（差集三类）
- **前置**：M2 已落地；在分支上做两次注入（不合并）
- **步骤**：① 注入 A：把某家族从适配器清单里整条移除 ② `npm run index:check` 记 stderr ③ 注入 B：家族保留、扫描根指向空集合 ④ `npm run index:check` 记 stderr ⑤ 各自复原
- **预期**：② 与 ④ 均 `exit=1`，两段文案不同（一个说「清单缺家族」，一个含 `INDEX_EMPTY_FAMILY`）
- **判据**：任一为 0 即红；两段文案相同也红（不可区分即不可修）

---

## 6 模型与产物双向对账（§5「模型与产物不一致」）

### MRU-TC-53【负例】手改产物一个字符 → 门禁 exit 1
- **覆盖**：spec:182；A7（spec:228）；码 `OUTPUT_MISMATCH:<id>`（spec:205）
- **前置**：TC-01 通过
- **步骤**：① 在 `output/agents/senior-sdet.md` 末尾加一个空格 ② `npm run check:model; "exit=$LASTEXITCODE"` ③ `npm run agents:generate` 后复跑
- **预期**：② `exit=1`，stderr 含 `OUTPUT_MISMATCH:` 与 `senior-sdet`；③ `exit=0`
- **判据**：② 为 0 即红

### MRU-TC-54【负例】删产物 → 门禁 exit 1（点名缺失路径）
- **覆盖**：spec:182；A7（spec:228）
- **前置**：TC-01 通过
- **步骤**：① `Remove-Item output/rules/evidence-before-conclusion.md` ② `npm run rules:check; "exit=$LASTEXITCODE"` ③ `npm run rules:generate` 后复跑
- **预期**：② `exit≠0`，stderr 含该路径；③ `exit=0`
- **判据**：② 为 0 即红；退出码只锁非 0（缺基线落 `DanglingBaselineEntry` → 2，见 `src/docgen/builders/cli/exitCodes.ts:20`）

### MRU-TC-55【负例】盘上多一个未注册手写产物 → 门禁 exit 1
- **覆盖**：spec:182；A7（spec:228）
- **前置**：TC-01 通过
- **步骤**：① 新建 `output/agents/mru-handwritten.md`（一行文本）② `npm run agents:check; "exit=$LASTEXITCODE"` ③ 删除后复跑
- **预期**：② `exit≠0`，stderr 含 `mru-handwritten`；③ `exit=0`
- **判据**：② 为 0 即红（只做单向对账）

### MRU-TC-56【负例】改模型但不重生成 → 门禁 exit 1
- **覆盖**：spec:182；§4:159 守卫
- **前置**：TC-01 通过
- **步骤**：① 在 `senior-sdet/index.json` 把某个 `checklist.items[0].seatPrefix` 改一个词 ② 不生成，直接 `npm run check` ③ `npm run agents:generate; npm run check`
- **预期**：② `exit=1`；③ `exit=0`
- **判据**：② 为 0 即红；③ 未回绿即红

### MRU-TC-57【正例】重生成后全绿且字节与基线一致
- **覆盖**：A7（spec:228）；spec:182 的正向对照
- **前置**：TC-56 已复原并重生成
- **步骤**：`npm run agents:check; npm run rules:check; npm run agents:baseline:check; npm run rules:baseline:check; "exit=$LASTEXITCODE"`
- **预期**：四条均 `exit=0`
- **判据**：任一非 0 即红

### MRU-TC-58【正例】双向差集为空
- **覆盖**：spec:182（双向对账）
- **前置**：TC-01 通过
- **步骤**：① `npm run agents:preview; npm run rules:preview`（预览写 `tmp/preview/`，`src/docgen/builders/cli.ts:160-169`）② `tmp/preview/{agents,rules}/*.md` 与 `output/{agents,rules}/*.md` 逐个 `Compare-Object` ③ 列出 `output/` 中无模型来源的文件
- **预期**：② 无差异 ③ 集合为空
- **判据**：任一非空即红；两个方向都要算，只算一个方向判本用例不通过

---

## 7 技能沉淀与防漂移（§5「复制判据/悬空指针/术语未登记」；§10.4）

### MRU-TC-59【负例】复制判据：把一段判据搬到第二个技能 → 门禁 exit 1
- **覆盖**：spec:183；spec:31；spec:312（不接受项「技能里继续复制判据」）；码 `SKILL_COPY:<file>`（spec:206）
- **前置**：TC-01 通过；M5 已落地
- **步骤**：① 从 `skills/modeling-conventions/references/modeling.md` 取一整段判据（≥ 120 字）② 原文粘进 `skills/rule-modeling/SKILL.md` 末尾 ③ `npm run check:skills; "exit=$LASTEXITCODE"` ④ 复原后复跑
- **预期**：③ `exit=1`，stderr 含 `SKILL_COPY:` 与 `skills/rule-modeling/SKILL.md`；④ `exit=0`
- **判据**：③ 为 0 即红；③ 只报「重复行」不报码仍可接受（可观察即可），但必须点名文件

### MRU-TC-60【正例】只写指针（按 X 执行）不复制正文 → 绿
- **覆盖**：spec:31；spec:284（假设 4 / 薄适配器边界）
- **前置**：TC-59 的注入已复原
- **步骤**：① 在某技能正文写一行「按 `skills/modeling-conventions/references/modeling.md` 执行」② `npm run check:skills` ③ 复原
- **预期**：② `exit=0`
- **判据**：② 非 0 即红（指针被误判成复制 = 假阳）

### MRU-TC-61【负例】悬空指针：指向不存在的 reference → 门禁 exit 1
- **覆盖**：spec:184；spec:300（M5 出口）；码 `SKILL_POINTER:<name>`（spec:207）
- **前置**：TC-01 通过；M5 已落地
- **步骤**：① 在 `skills/agent-modeling/SKILL.md` 加一行「按 `references/mru-ghost.md` 执行」② `npm run check:skills` ③ 复原后复跑
- **预期**：② `exit=1`，stderr 含 `SKILL_POINTER:` 与 `references/mru-ghost.md`；③ `exit=0`
- **判据**：② 为 0 即红；② 未点名指针文本也红

### MRU-TC-62【正例】技能内所有指针可解析
- **覆盖**：spec:184 的正向；研究 §3.9.2 第 3 条
- **前置**：TC-61 已复原
- **步骤**：① 用检索取出三个建模技能里所有「按 … 执行」的目标 ② 逐个 `Test-Path`
- **预期**：② 全部 `True`；`npm run check:skills` `exit=0`
- **判据**：任一 `False` 或 check 非 0 即红

### MRU-TC-63【负例】术语未登记：技能里新造词并解释 → 门禁 exit 1
- **覆盖**：spec:185；spec:31；码 `TERM_UNREGISTERED:<term>`（spec:208）
- **前置**：TC-01 通过；`data/docgen/terms/` 已存在；M5 已落地
- **步骤**：① 在 `skills/modeling-conventions/SKILL.md` 写「幽灵词：指代不存在的判据。」（新造词 + 就地定义）② `npm run check:skills` ③ 复原
- **预期**：② `exit=1`，stderr 含 `TERM_UNREGISTERED:` 与 `幽灵词`
- **判据**：② 为 0 即红（技能可自由造词）

### MRU-TC-64【边界】术语 `status: "orphan"` 只告警，不判红
- **覆盖**：spec:127（status 四值域含 `orphan`）；spec:128（`orphan` 只告警；定义孤儿仍按 A6 判红）
- **前置**：M5 已落地；`data/docgen/terms/common.json` 可写
- **步骤**：① 在 `data/docgen/terms/common.json` 加一条 `status: "orphan"` 且 `usedBy` 为空的词 ② `npm run check:skills; "exit=$LASTEXITCODE"` ③ 核对 stdout 有该 id 的告警行 ④ 复原
- **预期**：② `exit=0`（只告警不阻断）③ stdout 含该 id 与「orphan/孤儿」字样 ④ `exit=0`
- **判据**：② 非 0 即红（把术语孤儿当阻断，违反 spec:128）；③ 无告警行也红（漏报）；③ 若实现改用 `status: "declared"` 代替也可，但必须仍产生告警

### MRU-TC-65【正例】已登记词（`status: "referenced"`）只引用不重定义 → 绿
- **覆盖**：spec:127（`referenced` 为合法状态）；spec:185 的反向对照
- **前置**：TC-63/64 已复原
- **步骤**：① 取 `data/docgen/terms/` 中任一 `status: "referenced"` 的词，在技能正文以「按 <词> 执行」引用一次、不写定义正文 ② `npm run check:skills` ③ 复原
- **预期**：② `exit=0`
- **判据**：② 非 0 即红（登记表与技能引用不连通 = 假阳）

### MRU-TC-66【负例】技能脚本越界：脚本里出现渲染/判定实现 → 门禁 exit 1
- **覆盖**：spec:284（假设 4）；研究 §3.9.5「引擎只能有一份，在 `src/docgen/`」
- **前置**：TC-01 通过；M5 已落地
- **步骤**：① 在 `skills/agent-modeling/` 下任一脚本内加一个自实现的渲染函数（≥ 20 行、可被调用）② `npm run check:skills` ③ 复原
- **预期**：② `exit=1`，stderr 点名该文件与「引擎/重复实现」字样
- **判据**：② 为 0 即红（技能可自带引擎）

### MRU-TC-67【边界】迁移顺序错：先删重复驱动 → 技能输出与基线不一致 → 停
- **覆盖**：spec:272（风险缓解：先迁移脚本，再删驱动）；spec:162 守卫「输出与基线不一致 → 停」
- **前置**：M5/M6 已落地；有技能脚本基线
- **步骤**：① 在分支上先删除 `skills/agent-modeling/lib/render.mjs` 的驱动依赖，但**不**先把调用改到统一 CLI ② 跑技能自检命令（`npm run check` 或该技能登记的自检命令）③ 记退出码 ④ 复原
- **预期**：② `exit≠0`，stderr 指出输出与基线不一致或缺依赖；不得静默成功
- **判据**：② 为 0 即红（顺序错的路径没被拦住，技能会在无人察觉时坏掉）

---

## 8 豁免（§5 边界「豁免必须带 reason、owner、期限；过期即红」）

### MRU-TC-68【负例】豁免缺 reason → 红
- **覆盖**：spec:215；spec:313（不接受项「未知项被静默放行」）；落点 spec:70
- **前置**：TC-01 通过；M3 已落地；`data/docgen/registry/waivers.json` 可写
- **步骤**：① 加一条只含 owner 与 expiresAt、无 reason 的豁免 ② `npm run check` ③ 复原
- **预期**：② `exit=1`，stderr 含「reason」与豁免 id
- **判据**：② 为 0 即红

### MRU-TC-69【负例】豁免缺 owner → 红
- **覆盖**：spec:215；落点 spec:70
- **前置**：同 TC-68
- **步骤**：① 加一条只含 reason 与 expiresAt 的豁免 ② `npm run check` ③ 复原
- **预期**：② `exit=1`，stderr 含「owner」
- **判据**：② 为 0 即红

### MRU-TC-70【负例】豁免缺期限 → 红
- **覆盖**：spec:215；落点 spec:70
- **前置**：同 TC-68
- **步骤**：① 加一条只含 reason 与 owner 的豁免 ② `npm run check` ③ 复原
- **预期**：② `exit=1`，stderr 含「期限/expiresAt」
- **判据**：② 为 0 即红（无期限 = 永久豁免）

### MRU-TC-71【负例】豁免已过期 → 红
- **覆盖**：spec:215「过期即红」；spec:288（假设 8）
- **前置**：同 TC-68
- **步骤**：① 加一条三要素齐全但 expiresAt 早于今天的豁免（今天取系统日期）② `npm run check` ③ 复原
- **预期**：② `exit=1`，stderr 含该豁免 id 与「过期」
- **判据**：② 为 0 即红

### MRU-TC-72【正例】豁免三要素齐且未过期 → 绿
- **覆盖**：spec:215（正向对照）；spec:288
- **前置**：TC-68…71 已复原
- **步骤**：① 加一条三要素齐全且 expiresAt 在未来的豁免 ② `npm run check` ③ 复原
- **预期**：② `exit=0`
- **判据**：② 非 0 即红（合法豁免也被拦 = 假阳）

---

## 9 基线重签与变更说明（§5「基线漂移无说明」；§4:163）

### MRU-TC-73【负例】重签但无变更说明 → 红
- **覆盖**：spec:186；spec:286（假设 6）；spec:311（不接受项「重签基线没有变更说明」）；码 `BASELINE_NO_NOTE:<id>`（spec:209）
- **前置**：TC-01 通过；M6 已落地
- **步骤**：① 改一处会改变输出的模型文本 ② `npm run agents:baseline:update` 与 `npm run agents:generate` ③ 不写变更说明，跑 `npm run check; "exit=$LASTEXITCODE"` ④ 复原
- **预期**：③ `exit=1`，stderr 含 `BASELINE_NO_NOTE:` 与受影响基线 id
- **判据**：③ 为 0 即红（漂移被重签掩盖）；观察命令按 spec:209 即 `npm run check`，改用别的命令观察判本用例不合格

### MRU-TC-74【正例】重签 + 变更说明同批 → 绿
- **覆盖**：spec:286；spec:54（M6 的文字变化与基线重签、变更说明同批）；A7（spec:228 的 M6 例外）
- **前置**：TC-73 已复原
- **步骤**：① 改文本 → ② 重签基线 → ③ 写变更说明（含改了什么、为什么、影响哪些产物）→ ④ `npm run check`
- **预期**：④ `exit=0`，且 `git status --porcelain` 显示模型、基线、变更说明三类文件在同一批改动里
- **判据**：④ 非 0 即红；变更说明与基线分两次提交也红

### MRU-TC-75【边界】M0–M5 期间任何重签即红
- **覆盖**：A7（spec:228「M0–M5 …逐字节相同」）；spec:163
- **前置**：当前里程碑 ∈ {M0…M5}；TC-02 哈希已留档
- **步骤**：① 跑一次 `npm run agents:baseline:update`（不伴随任何模型改动）② 重算哈希与 `docs/devworkflows/<任务>/baseline-hashes.json` 比对 ③ 复原
- **预期**：② 哈希必须不变；若基线文件被改写，`npm run agents:baseline:check` 必须 `exit≠0`
- **判据**：② 哈希变化而无 M6 授权即红；基线文件 mtime 变了但内容相同不判红（比内容不比时间）

---

## 10 故障注入六类（A8 / M6；清单见 spec:229 与 spec:301）

### MRU-TC-76【负例】注入 1：模型里写未注册算子
- **覆盖**：A8（spec:229）；spec:172；A3（spec:224）
- **前置**：TC-01 通过；M1 已落地
- **步骤**：① 注入 `observable.op = "notAnOp"`（同 TC-12）② `npm run agents:check; "exit=$LASTEXITCODE"` ③ 复原
- **预期**：② `exit=1` 且 stderr 含 `UNKNOWN_OPERATOR`
- **判据**：② 为 0 即红；② 不含该码即红

### MRU-TC-77【负例】注入 2：agent 模型多写一个未知键
- **覆盖**：A8（spec:229）；A4（spec:225）
- **前置**：M3 已落地
- **步骤**：① 注入顶层 `"__mru_fault_key": 1`（同 TC-07）② `npm run check:model` ③ 复原
- **预期**：② `exit=1` 且含 `UNKNOWN_KEY:` 与该键名
- **判据**：② 为 0 即红

### MRU-TC-78【负例】注入 3：字段里写整句
- **覆盖**：A8（spec:229）；A5（spec:226）
- **前置**：M3 已落地
- **步骤**：① 注入 `seat.display` 整句（同 TC-21）② `npm run check:model` ③ 复原
- **预期**：② `exit=1` 且含 `PROSE_VALUE:`
- **判据**：② 为 0 即红

### MRU-TC-79【负例】注入 4：引用不存在的定义
- **覆盖**：A8（spec:229）；A6（spec:227）
- **前置**：M4 已落地
- **步骤**：① 注入定义引用 `"common.ghost"`（同 TC-32）② `npm run check:model` ③ 复原
- **预期**：② `exit=1` 且含 `DEF_DANGLING:`
- **判据**：② 为 0 即红

### MRU-TC-80【负例】注入 5：手改索引一条
- **覆盖**：A8（spec:229）；A2（spec:223）
- **前置**：M2 已落地；TC-42 刚跑过
- **步骤**：① 手改 `output/registry/index.json` 一条 ② `npm run index:check` ③ `npm run index:write` 复原
- **预期**：② `exit=1` 且含 `INDEX_STALE` 与被改 id
- **判据**：② 为 0 即红；② 不点 id 即红

### MRU-TC-81【负例】注入 6：把一段判据复制到第二个技能
- **覆盖**：A8（spec:229）；spec:183
- **前置**：M5 已落地
- **步骤**：① 复制建模判据段进 `skills/rule-modeling/SKILL.md`（同 TC-59）② `npm run check:skills` ③ 复原
- **预期**：② `exit=1` 且含 `SKILL_COPY:`
- **判据**：② 为 0 即红

### MRU-TC-82【正例】撤销全部六类注入 → 全绿且哈希复原
- **覆盖**：A8（spec:229「撤销注入后全部绿」）
- **前置**：TC-76…81 已全部复原；`git status --porcelain` 为空
- **步骤**：① `npm run check:model; npm run check:skills; npm run index:check; npm run check; "exit=$LASTEXITCODE"` ② 重算 `output/**` 哈希与 `docs/devworkflows/<任务>/baseline-hashes.json` 比对（M6 之前）
- **预期**：① 四条均 `exit=0`；② 逐行相同
- **判据**：任一非 0 或哈希有差异即红（撤不干净 = 闭环不成立）

---

## 11 里程碑出口（§11 M0–M6）

### MRU-TC-83【正例】M0 出口：门禁绿 + 哈希留档
- **覆盖**：spec:295
- **前置**：M0 分支
- **步骤**：`npm run check; "exit=$LASTEXITCODE"`，并确认 `docs/devworkflows/<任务>/baseline-hashes.json` 已生成、非空
- **预期**：`exit=0`；哈希文件存在且条目数 > 0
- **判据**：非 0 或哈希文件缺失/为空即红

### MRU-TC-84【正例】M1 出口：未知算子让两个检查 exit 1
- **覆盖**：spec:296
- **前置**：M1 分支
- **步骤**：依次执行 TC-11 与 TC-12 的注入与复原，各记一次退出码
- **预期**：`rules:check` 与 `agents:check` 各出现一次 `exit=1`（且均含 `UNKNOWN_OPERATOR`）
- **判据**：任一命令仍为 0 即红；两次注入未复原即红

### MRU-TC-85【正例】M2 出口：`index:check` 抓缺失、过期、空家族
- **覆盖**：spec:297
- **前置**：M2 分支
- **步骤**：依次执行 TC-44（缺失）、TC-45（手改/过期）、TC-47（空家族）
- **预期**：三次均 `exit=1`，stderr 分别含 `INDEX_MISSING`、`INDEX_STALE`、`INDEX_EMPTY_FAMILY`
- **判据**：任一为 0 即红；三个码不可区分也红

### MRU-TC-86【正例】M3 出口：agent 未知键、整句都红
- **覆盖**：spec:298
- **前置**：M3 分支
- **步骤**：依次执行 TC-07（未知键）与 TC-21（整句）
- **预期**：两次均 `exit=1`，分别含 `UNKNOWN_KEY:` 与 `PROSE_VALUE:`
- **判据**：任一为 0 即红

### MRU-TC-87【正例】M4 出口：定义四条门四类负例分别红
- **覆盖**：spec:299；A6（spec:227）
- **前置**：M4 分支
- **步骤**：依次执行 TC-32（悬空）、TC-33（孤儿）、TC-34（重复）、TC-35（过期）
- **预期**：四次均 `exit=1`，stderr 分别含 `DEF_DANGLING`、`DEF_ORPHAN`、`DEF_DUPLICATE`、`DEF_INDEX_STALE`
- **判据**：任一为 0 即红；四类码相同也红

### MRU-TC-88【正例】M5 出口：复制判据、悬空指针都红
- **覆盖**：spec:300
- **前置**：M5 分支
- **步骤**：依次执行 TC-59（复制）与 TC-61（悬空指针）
- **预期**：两次均 `exit=1`，分别含 `SKILL_COPY:` 与 `SKILL_POINTER:`
- **判据**：任一为 0 即红

### MRU-TC-89【正例】M6 出口：六类注入全红、撤销全绿、重签带说明
- **覆盖**：spec:301；A8（spec:229）；A7（spec:228 的 M6 例外）
- **前置**：M6 分支；M0 哈希留档仍在
- **步骤**：① 依次跑 TC-76…TC-81，各记 `exit` ② 跑 TC-82 ③ 跑 TC-74
- **预期**：① 六次均 `exit=1`；② 全绿；③ 全绿且变更说明与基线同批
- **判据**：任一条不成立即红；M6 输出变化若未附变更说明，按 TC-73 单独判红

---

## 12 错误码与新命令（§3.2 命令、§5 错误码表、§3.4 退出码口径）

### MRU-TC-90【正例】`check:model` 存在且干净树 exit 0
- **覆盖**：spec:73（五类：未知键、未知算子、未知类型与节点、值形态、定义四条门）；A1（spec:222）
- **前置**：TC-01 通过；`package.json` scripts 段已登记 `check:model`
- **步骤**：`npm run check:model; "exit=$LASTEXITCODE"`
- **预期**：`exit=0`；命令存在（不是 `Missing script`）
- **判据**：非 0 即红；报 `Missing script: check:model` 即红（spec:73 未落地）

### MRU-TC-91【正例】`check:skills` 存在且干净树 exit 0
- **覆盖**：spec:74（三类：复制检测、悬空指针、术语登记）
- **前置**：TC-01 通过；`package.json` scripts 段已登记 `check:skills`
- **步骤**：`npm run check:skills; "exit=$LASTEXITCODE"`
- **预期**：`exit=0`；命令存在
- **判据**：非 0 即红；报 `Missing script` 即红

### MRU-TC-92【正例】`npm run check` 包含 check:model、check:skills、索引三段
- **覆盖**：spec:75；A1（spec:222）
- **前置**：TC-03 为绿
- **步骤**：① `npm run check; "exit=$LASTEXITCODE"` ② 在 stdout 检索 `check:model`、`check:skills`、索引段标识
- **预期**：① `exit=0` ② 三段标识各至少出现 1 次
- **判据**：② 缺任一段即红（总入口没接上，A1 的绿不能代表新检查绿）

### MRU-TC-93【边界】三条命令互不替代：一红不牵连另一绿
- **覆盖**：spec:73-75（模型面与技能面分工）；A9（spec:230）
- **前置**：M3+M5 已落地
- **步骤**：① 注入未知键（TC-07）→ 跑 `check:model` 与 `check:skills` ② 复原 ③ 注入复制判据（TC-59）→ 跑 `check:model` 与 `check:skills` ④ 复原
- **预期**：① `check:model` `exit=1`、`check:skills` `exit=0`；③ 反之
- **判据**：出现「交叉红」即红（说明两类检查被混在一条命令里，定位能力丢失）

### MRU-TC-94【负例】码 `UNKNOWN_KEY:<path>` 的形态与来源
- **覆盖**：码 `UNKNOWN_KEY:<path>`（spec:192）；A4（spec:225）
- **前置**：M3 已落地；TC-01 通过
- **步骤**：① 注入 TC-07 的顶层未知键 ② `npm run check:model` ③ 复原
- **预期**：② `exit=1`，stderr 首行以 `UNKNOWN_KEY:` 开头，冒号后是该键所在路径（含 `senior-sdet` 与键名）
- **判据**：② 码名不符（只有中文「未登记字段」无 `UNKNOWN_KEY`）即红；② 冒号后无路径也红

### MRU-TC-95【负例】码 `UNKNOWN_OPERATOR:<path>:<op>` 的形态与来源（两边都红）
- **覆盖**：码 `UNKNOWN_OPERATOR:<path>:<op>`（spec:193）；A3（spec:224）；spec:153
- **前置**：M1 已落地
- **步骤**：① 注入 TC-12 的 agent 未知算子 ② `npm run check:model` ③ `npm run agents:check` ④ 复原
- **预期**：② `exit=1`，stderr 含 `UNKNOWN_OPERATOR:` 且冒号后既有路径又有 `notAnOp`；③ `exit=1` 且含 `UNKNOWN_OPERATOR`
- **判据**：② 缺路径段或缺算子名即红；③ 为 0 即红（spec:153 要求两边都红）

### MRU-TC-96【负例】码 `PROSE_VALUE:<path>` 的形态与来源
- **覆盖**：码 `PROSE_VALUE:<path>`（spec:197）；A5（spec:226）
- **前置**：M3 已落地
- **步骤**：① 注入 TC-21 的整句 ② `npm run check:model` ③ 复原
- **预期**：② `exit=1`，stderr 含 `PROSE_VALUE:` 与 `seat.display`
- **判据**：② 码名不符或未点名字段即红

### MRU-TC-97【负例】码 `DEF_DANGLING:<id>` 的形态与来源
- **覆盖**：码 `DEF_DANGLING:<id>`（spec:198）；A6（spec:227）
- **前置**：M4 已落地
- **步骤**：① 注入 TC-32 的悬空引用 `common.ghost` ② `npm run check:model` ③ 复原
- **预期**：② `exit=1`，stderr 含 `DEF_DANGLING:` 与 `common.ghost`
- **判据**：② 码名不符或未点名 id 即红

### MRU-TC-98【负例】码 `INDEX_MISSING` / `INDEX_STALE` / `INDEX_EMPTY_FAMILY` 三码可区分
- **覆盖**：spec:202、203、204；A2（spec:223）
- **前置**：M2 已落地
- **步骤**：① 删索引 → `npm run index:check` ② `index:write` 后手改一条 → `npm run index:check` ③ `index:write` 后把某家族扫描根指空 → `npm run index:check` ④ 全部复原
- **预期**：三次均 `exit=1`，stderr 分别含 `INDEX_MISSING`、`INDEX_STALE`、`INDEX_EMPTY_FAMILY:`
- **判据**：任一为 0 即红；三码任一混淆即红

### MRU-TC-99【负例】码 `SKILL_COPY:<file>` 的形态与来源
- **覆盖**：码 `SKILL_COPY:<file>`（spec:206）；spec:183
- **前置**：M5 已落地
- **步骤**：① 注入 TC-59 的复制段 ② `npm run check:skills` ③ 复原
- **预期**：② `exit=1`，stderr 含 `SKILL_COPY:` 与 `skills/rule-modeling/SKILL.md`
- **判据**：② 码名不符或未点名文件即红

### MRU-TC-100【负例】码 `TERM_UNREGISTERED:<term>` 的形态与来源
- **覆盖**：码 `TERM_UNREGISTERED:<term>`（spec:208）；spec:185
- **前置**：M5 已落地
- **步骤**：① 注入 TC-63 的新造词 ② `npm run check:skills` ③ 复原
- **预期**：② `exit=1`，stderr 含 `TERM_UNREGISTERED:` 与 `幽灵词`
- **判据**：② 码名不符或未点名词即红

### MRU-TC-101【负例】码 `BASELINE_NO_NOTE:<id>` 的形态与来源
- **覆盖**：码 `BASELINE_NO_NOTE:<id>`（spec:209）；spec:186
- **前置**：M6 已落地
- **步骤**：① 注入 TC-73 的「重签无说明」 ② `npm run check` ③ 复原
- **预期**：② `exit=1`，stderr 含 `BASELINE_NO_NOTE:` 与受影响基线 id
- **判据**：② 码名不符或未点名 id 即红；观察命令不是 `npm run check` 即红（spec:209）

### MRU-TC-102【负例】其余 8 个码各注入一次（逐码可观察）
- **覆盖**：`UNKNOWN_TYPE`（spec:194）、`UNKNOWN_NODE`（spec:195）、`MissingComponentData`（spec:196）、`DEF_ORPHAN`（spec:199）、`DEF_DUPLICATE`（spec:200）、`DEF_INDEX_STALE`（spec:201）、`OUTPUT_MISMATCH`（spec:205）、`SKILL_POINTER`（spec:207）
- **前置**：M1–M5 均已落地；`git status --porcelain` 为空
- **步骤**：依次执行 TC-15、TC-16、TC-17、TC-33、TC-34、TC-35、TC-53、TC-61 的注入与复原，每次记录 stderr 中的码
- **预期**：八次均 `exit≠0`，八段 stderr 分别含上述八个码（顺序不限）
- **判据**：任一次为 0 即红；任一码缺失或写成别的码即红

### MRU-TC-103【正例】错误码表 18 行全覆盖（清单核对）
- **覆盖**：spec:188-209（错误码与观察命令表 18 行）；A9（spec:230）
- **前置**：本文件 §0.4 已列 18 个码与用例映射
- **步骤**：① 从 spec:192-209 抄出 18 个码 ② 在 §0.4 逐码找至少一个用例号 ③ 核对该用例确实断言该码
- **预期**：18 个码各命中 ≥ 1 条用例；`(18 个码 - 已覆盖码).Count` = 0
- **判据**：缺任一码即红，并须点名缺的码；映射到用例但该用例未断言该码也红

### MRU-TC-104【正例】M0 哈希落点与条目字段固定
- **覆盖**：spec:295（落点）；spec:145（条目字段 kind、id、sha256、command）
- **前置**：M0 动作已执行（TC-02）
- **步骤**：① `Test-Path "docs/devworkflows/<任务>/baseline-hashes.json"` ② `Test-Path output/m0-hashes.json`、`Test-Path tmp/m0-hashes.json` ③ 逐条核对四字段齐，且 `command` 为 `npm run agents:baseline:check` 或 `npm run rules:baseline:check`
- **预期**：① `True` ② 两个旧落点均 `False` ③ 四字段齐、`command` 取值命中两条基线命令之一
- **判据**：① 为 `False` 即红；② 任一为 `True` 即红（落点漂移）；③ 缺字段或 `command` 非法即红

### MRU-TC-105【正例】M6 六类注入与 spec:301 清单逐项对应
- **覆盖**：spec:301（六类枚举）；A8（spec:229）
- **前置**：TC-76…TC-81 已定义
- **步骤**：把 spec:301 括号内六项与用例逐项对齐：未注册算子→TC-76、未知键→TC-77、整句→TC-78、悬空定义→TC-79、手改索引→TC-80、技能复制→TC-81
- **预期**：六项各对应一条用例，无缺项、无多项
- **判据**：缺任一项即红；spec:229 与 spec:301 两处枚举不一致也红（同一设计两处清单漂移）

### MRU-TC-106【正例】A7 两条基线命令点名，M6 用 `baseline:update`
- **覆盖**：A7（spec:228，含 `npm run agents:baseline:check` 与 `npm run rules:baseline:check`、M6 的 `baseline:update`）
- **前置**：`package.json` 已含三条命令（`:27`、`:34`、`:41`）
- **步骤**：① `npm run agents:baseline:check; "exit=$LASTEXITCODE"` ② `npm run rules:baseline:check; "exit=$LASTEXITCODE"` ③ 在 M6 分支 `npm run baseline:update; "exit=$LASTEXITCODE"`（随后按 TC-73 复原）
- **预期**：①② `exit=0`；③ `exit=0` 且输出指出被改写的基线文件
- **判据**：任一条 `Missing script` 即红；③ 无输出（静默改写）也红

### MRU-TC-107【正例】定义源落点、文件名规则与 `body` 形态
- **覆盖**：spec:68（路径与命名空间）；spec:115（四字段）；spec:124（文件名 = 局部名，如 `definitions/common/goodperson.json`）；spec:119（`body` 是节点数组）
- **前置**：M4 已落地
- **步骤**：① `Get-ChildItem -Recurse -File data/docgen/definitions` ② 核对父目录 ∈ {`common`,`rule`,`agent`}，文件名 = 完整 id 去掉命名空间前缀 + `.json` ③ 逐条核对 `id` 含命名空间前缀、`body` 为数组且元素为对象、`term` 与 `owner` 非空 ④ `Select-String` 定义正文特征串，确认目录外命中 0 条
- **预期**：②③ 全部命中 ④ 目录外命中 0 条
- **判据**：② 出现非三命名空间目录、或文件名与 id 不匹配即红；③ `body` 为字符串即红（spec:119）；④ 命中 > 0 即红

### MRU-TC-108【正例】术语登记源八字段齐、`status` 取四值域之一
- **覆盖**：spec:69（路径与八字段）；spec:127（status 四值域）
- **前置**：M5 已落地
- **步骤**：① 读 `data/docgen/terms/` 下每个文件 ② 逐条核对八个字段存在且非空（`usedBy` 允许空数组） ③ 核对每条 `status` ∈ {`declared`,`referenced`,`orphan`,`stale`}
- **预期**：② 八字段齐 ③ 全部命中四值域；文件数 = 使用的命名空间数
- **判据**：缺字段即红（点名文件与字段）；`status` 出现域外值即红；出现巨型 `terms.json` 单文件即红（spec:53、spec:69）

### MRU-TC-109【正例】豁免登记源六字段齐且指向真实对象
- **覆盖**：spec:70（id、rule、file、reason、owner、expiresAt）；spec:288
- **前置**：TC-68 已写过后复原
- **步骤**：① 读 `data/docgen/registry/waivers.json` ② 逐条核对六字段存在 ③ 抽一条核对 `rule` 与 `file` 指向真实对象（`Test-Path` / rule id 可解析）
- **预期**：② 六字段齐 ③ `True`
- **判据**：缺字段即红；③ 为 `False` 即红（死豁免）

### MRU-TC-110【边界】`families.skill.enabled = false` 不算空家族
- **覆盖**：spec:140（`families.skill.enabled = false`）；spec:289（假设 9）；spec:181
- **前置**：M2 已落地；TC-42 已产出索引
- **步骤**：① 在 `output/registry/index.json` 检索 `families.skill.enabled` ② 核对其值为 `false` ③ `npm run index:check`
- **预期**：② 字段路径与值均命中 ③ `exit=0`（不被判空家族）
- **判据**：② 无该字段路径或值非 `false` 即红（会与 spec:214 的空家族判据冲突）；③ 非 0 即红

### MRU-TC-111【边界】退出码口径：业务 1、系统 2、未映射 2、不许吞成 0
- **覆盖**：spec:150（业务码 → 1）；spec:151（系统错误 → 2）；spec:152（未映射 → 2；不得吞成 0）
- **前置**：M1–M3 已落地；`git status --porcelain` 为空
- **步骤**：① 注入 TC-07 的未知键 → `npm run check:model` 记退出码（业务码档）② 复原 ③ 把 `data/docgen/models/rules/jsons/evidence-before-conclusion/index.json` 改成非法 JSON（触发解析异常）→ `npm run check:model` 记退出码 ④ 复原 ⑤ 人为注册一个未映射码的检查路径（分支上）→ 记退出码
- **预期**：① `exit=1` ③ `exit=2`（系统错误档）⑤ `exit=2`（未映射档）；三次均 `exit≠0`
- **判据**：① 为 2 或 0 即红（业务码必须 1）；③ 为 1 即红（系统错误归 2）；⑤ 为 0 即红（不得吞成 0）；任一次为 0 一律红

### MRU-TC-112【正例】类型契约：Operator / Input / Verdict / Clause 编译通过

- **覆盖**：spec:79-108（§3.3 接口）；spec §13.1、§13.2
- **前置**：类型文件存在；`git status --porcelain` 为空
- **步骤**：① 在 `src/docgen/models/shared/test/contract.test.ts` 写 `satisfies` 断言：`Operator`、`Input`、`Verdict`、`Clause`、`ConnectorId` ② `npm run typecheck; "exit=$LASTEXITCODE"` ③ 记录输出
- **预期**：② `exit=0`
- **判据**：非 0 即红；任一类型缺字段、改名或联合少成员即红

### MRU-TC-113【负例】类型漂移：改字段名或删连接词即 tsc 失败

- **覆盖**：spec:79-108（§3.3 接口）；spec §13.1
- **前置**：TC-112 通过；备份类型文件
- **步骤**：① 在临时副本把 `Operator.params` 改名 `args`，或从 `ConnectorId` 删除 `unless` ② `npm run typecheck; "exit=$LASTEXITCODE"` ③ 复原 ④ 复跑
- **预期**：② `exit=1`；④ `exit=0`
- **判据**：② 为 0 即红（类型契约没抓住漂移）；④ 非 0 即红

---

## 13 给开发的建议（R-1…R-9 已闭合，余下为接线落点）

### 13.1 R-1…R-9 与 G-3、G-9 核对结果

| 编号 | 上轮缺口 | 本轮状态 | 依据锚（唯一） |
|---|---|---|---|
| R-1 | 错误码 → 退出码映射未给 | **已闭合**：业务 1 / 系统 2 / 未映射 2 / 不得吞成 0 | `spec:150`，原文 `上表所有业务错误码 → exit 1。` |
| R-2 | 定义条目 JSON 字段未给 | **已闭合**：四字段 + `body` 节点数组 | `spec:115`，原文 `{ "id": "common.goodperson", "term": "好学生", "body": [ { "op": "gte", "field": "语文", "value": 90 } ], "owner": "rule-modeling" }` |
| R-3（承接 G-3） | 术语 `status` 取值域、孤儿判红/告警未给 | **已闭合**：四值域；`orphan` 只告警 | `spec:127`，原文 `status` 取值域：`declared`、`referenced`、`orphan`、`stale` |
| R-4（承接 G-9） | 索引各家族 source / entrySchema 未给 | **已闭合**：七行家族表（含 skill 未启用） | `spec:132`，原文 `entrySchema`（家族表三列：家族 / source / entrySchema） |
| R-5 | 跨命名空间同名 id 是否算重复未给 | **已闭合**：只有完整 id 相同才算重复 | `spec:118`，原文 `跨命名空间同名局部名不算重复，只有完整 id 相同才是 'DEF_DUPLICATE'` |
| R-6 | 两套观察命令的关系未给 | **已闭合**：同一失败面必须两边都红 | `spec:153`，原文 `同一失败面必须两边都红，不是任一红` |
| R-7 | 未知布局 / 基线漂移观察命令未点名 | **已闭合**：`check:model`（生成阶段同样报）与 `npm run check` | `spec:196`，原文 `npm run check:model`；生成阶段同样报 |
| R-8 | `enabled:false` 层级与哈希 schema / 入库未给 | **已闭合**：`families.skill.enabled` + 四字段条目 | `spec:140`，原文 `families.skill.enabled = false` |
| R-9 | 短名词长度上限未固化 | **已闭合**：12 字符硬上限 | `spec:216`，原文 `短名词长度上限 12 字符；超限即视为复合概念，必须定义或改名。` |

### 13.2 接线落点建议（不改判定，只提实现位置）

1. 17 个新码必须先登记进 `src/docgen/builders/cli/exitCodes.ts`（`MissingComponentData` 沿用 exit 2）；否则 `exitCodeFor` 抛「未知错误码」并被入口兜底成 2（`src/docgen/builders/cli.ts:524`），与 spec:150「业务码 → 1（`MissingComponentData` 除外）」冲突，TC-07/11/12/111 会红在这里。
2. `check:model` 与 `agents:check` / `rules:check` 必须共用同一校验器并共用入口（spec:153）；现状 `generate --check` 只比字节（`src/docgen/builders/cli.ts:194`）、语义校验只在 gate 前置（`:273`），TC-07/11/12 的「两边都红」需要把 `collectModelFindings` 接进 generate 路径。
3. 嵌套未知键要单独挡：顶层已有白名单（`src/docgen/models/rules/types/schema.ts:504`），嵌套节点无；TC-09/TC-16 会红。
4. `--preview` 应先校验后写盘：当前直接写 `tmp/preview/`（`src/docgen/builders/cli.ts:160-169`），TC-13 的「不留半成品」需要写入前校验。
5. `index:check` 的差集三类要分文案（used-not-registered / registered-not-discovered / unused），否则 TC-45/TC-52 无法判「点出改动 id」。
6. `families.skill.enabled` 必须落在 spec:140 给出的路径上，且 `index:check` 跳过其空家族判定（TC-110）。
7. 术语 `status: "orphan"` 只告警：告警必须走 stdout 且带 id（TC-64），不得升级成退出码 1（违反 spec:128）。
8. 短名词上限按 12 字符硬编码并可在 stderr 回读（TC-30 ② 要求报出上限值）。

---

## 14 问题项（本轮）

### 14.1 正文问题项

全过、无问题。

（复核口径：R-1…R-9 与 G-3、G-9 逐条比对 spec 原文，均能落到一条可观察判据；见 §13.1 与 §16。）

### 14.2 附录问题项

全过、无问题。

（同一批复核：问题项为空，故本节与 §14.1 均写「全过、无问题」；上一轮的「非空不写该行」写法本轮作废。）

### 14.3 上轮编号去向

- G 编号 10 条全部闭合：G-1、G-2、G-4、G-5、G-6、G-7、G-8、G-10 于第 2 轮闭合；G-3、G-9 于本轮并入 R-3、R-4 后闭合。
- R 编号 9 条全部闭合：R-1…R-9（逐条依据见 §13.1）。
- 无遗留分歧项。

---

## 15 附录

### 15.1 证据锚汇总（结论 → 依据）

| 结论 | 依据锚（唯一） |
|---|---|
| 本文件 111 条用例、正 41 / 负 56 / 边 14 | 本文件 §0.5，四条 `Select-String` 复算命令已在该节写明 |
| 负例 + 边界（70）不少于正例（41） | 本文件 §0.5 第 5 行，算式 `56 + 14 = 70 ≥ 41` |
| 每个失败面至少一条负例 | 本文件 §0.4 逐行对应 spec:171-186 |
| 错误码表 18 行全覆盖 | 本文件 §0.4 的 18 行码表；TC-103 负责清单核对 |
| 退出码口径有对应用例 | `spec:150`，原文 `上表所有业务错误码 → exit 1。`；用例 TC-111 |
| A1–A10 全覆盖 | 本文件 §0.4 的 A1…A10 十行 |
| M0–M6 全覆盖 | 本文件 §0.4 的 M0…M6 七行；用例 TC-83…TC-89 |
| `output/` 不进 git 是本设计的索引落点前提 | `.gitignore:33` |
| 未登记错误码会兜底为 2，故新码必须显式登记 | `src/docgen/builders/cli.ts:524` |
| `agents:check` 现状不跑模型语义 | `src/docgen/builders/cli.ts:194` |
| 模型语义校验现只在 gate 前置 | `src/docgen/builders/cli.ts:273` |
| 席名漏扫有既有 fail-closed 守卫 | `src/docgen/models/agents/source.ts:29` |
| 三条新命令尚未登记进 `package.json` | `package.json:5`，scripts 段 `:5-43` 无 `check:model` / `check:skills` / `index:` |

### 15.2 越界与权限声明

- 本席写入 = 仅本文件（spec 同目录）；未写 `progress.md`、未写 `docs/devworkflows/**/gate-record.md`、未写 `data/`、未改 spec、未改业务代码。
- 本席未运行任何命令（无命令授权）；所有退出码均为「预期」，实际值由执行者在注入-复原协议下取得。
- 越界处置动作计数 = 0；如后续出现越界，按「越权者写进本人产物 + 另席复算」处理，本席不自证。
- 本席未代填任何他人签名；本文件所见署名仅 `senior-sdet`。

### 15.3 执行顺序建议（减少注入冲突）

1. 先跑 §1（TC-01…06）建立绿基线 → 2. §12 的 TC-90/91/92（确认三条命令存在）→ 3. §2（TC-07…20）→ 4. §3（TC-21…30）→ 5. §4（TC-31…41，需 M4）→ 6. §5（TC-42…52，需 M2）→ 7. §6（TC-53…58）→ 8. §7（TC-59…67，需 M5）→ 9. §8（TC-68…72）→ 10. §9（TC-73…75，需 M6）→ 11. §10（TC-76…82）→ 12. §11（TC-83…89）→ 13. §12 其余码用例（TC-93…111）。
每完成一节，`git status --porcelain` 必须回到空；否则后面所有「红」都无法归因。

---

## 16 互审结论

**互审结论：一致**（2026-11-30 第 3 轮，R-1…R-9 与 G-3、G-9 全部闭合，问题项清零）。

### 16.1 一致点（可核对）

| 议题 | 一致结论 | 依据锚（唯一） |
|---|---|---|
| 退出码 | 业务码 1 / 系统 2 / 未映射 2 / 不吞成 0 | `spec:150` |
| 定义条目 | 四字段 + `body` 节点数组 + 文件名取局部名 | `spec:115` |
| 术语状态 | 四值域；`orphan` 只告警 | `spec:127` |
| 索引家族 | 七行 family/source/entrySchema；skill 未启用 | `spec:132` |
| 重复定义 | 只有完整 id 相同才算 | `spec:118` |
| 命令关系 | 同一失败面两边都红 | `spec:153` |
| 观察命令 | 未知布局 `check:model`；基线漂移 `npm run check` | `spec:196` |
| 哈希 | 落点 + 四字段条目 | `spec:295` |
| 名词上限 | 12 字符 | `spec:216` |

### 16.2 让步点

- **本席让步 1**：上轮主张「退出码须在 18 行码表逐行标注」。现接受 spec:148-153 的集中口径（业务 1 / 系统 2 / 未映射 2）为等价判据，改由 TC-111 一次性验证。
- **本席让步 2**：上轮主张「`baseline-hashes.json` 是否入库须单列一句」。现接受 spec:295 的落点 + 仓库 `docs/` 既有入库惯例作为闭合依据，不再要求单列；TC-104 只锁落点与四字段。
- **本席让步 3**：上轮主张「跨命名空间同名在夹具上不可判」。现接受 spec:118 的完整 id 口径，TC-34/TC-40 改用 `common.x` / `rule.x` / `agent.x` 一组夹具一红一绿。
- **本席让步 4**：上轮曾按「较严」要求两条命令都红（属我方推测）。spec:153 已明文，该主张与 spec 一致，记为一致点而非让步。
- **对方让步点**：本席不代对方签署或转述其内部立场（无书面确认不作锚）；仅记录 spec 第 3 轮对本席 9 条问题的逐条加文（§3.4 与 §5 边界），以 `spec:110-153`、`spec:216` 为锚。

### 16.3 口径声明

- 本节「一致」只表示：本席对 spec 的 9 条问题均已有可执行判据，testcase 与 spec 无冲突。
- 本节不代表替任何他人签字；签署仍由申报人按 `gate-record.md` 流程完成。
