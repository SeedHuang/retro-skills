# 文档生命周期与 spec 前置流程重构 —— 测试用例（testcase）

> **编写者：senior-sdet（全新上下文）**
>
> **编写时间**：2026-12-05（第 1 轮）；2026-12-05（第 2 轮，处置 P0 5 / P1 10 / P2 11）；2026-12-05（第 3 轮，处置 P0 2 / P1 5 / P2 13）；2026-12-05（第 4 轮·授权收口，处置 U-1…U-5 与第 3 轮遗留 P2）
>
> **独立性声明：与 spec 作者、后续施工者不是同一实例。** 本席只读 PRD 与参考件、只写本文件；未写 spec、未写 plan、未改任何业务代码、未改 PRD 与 DEMO 任何结论。文内「判据」栏是**供施工方 / 审核方执行的命令与断言**，不是本席的执行记录（本席无权跑命令，见 §1 第 4 行）。
>
> **需求源（唯一权威）**：`docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md`（下文简称 PRD，行号指该文件）。
>
> **参考件（非实现）**：`docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md`（下文简称 DEMO）。
>
> **落点**：`docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-testcase.md`（本文件为本次唯一写入产物）。
>
> **状态**：第 4 轮（授权收口轮，用户已裁 U-1 选 ①；待复审）。用例未被执行，标记为「未执行」。
>
> **定级（按 PRD §3.3 / Q-14）**：**全量档，N=3**。命中触发②（改 `doc-placement.json` 这类公共契约）与③（需要迁移 `docs/**`），且①同时动到 `scripts` / `skills` / `data/docgen/models` 多处。

---

## 0 术语表（每个术语都给中文解释）

| 术语 | 中文解释 |
|---|---|
| `scs doc` | 跨仓 CLI `skill-common-script` 新增的文档放置命令组，取代原 `docs-placement` 技能，含 `init` / `name` / `new` / `tree` / `rename` / `migrate` 六个子命令 |
| 配置驱动 | 命令行为由 `doc-placement.json` 的 `rules` 决定；scs 自身不写死任何具体仓的目录布局（守住 scs R11） |
| `rules` | 配置里的规则数组，每条形如 `{ dir, stamp, layout, index?, file? }`，`dir` 是相对仓根的目录 |
| `stamp`（配置值） | 时间戳种类：`datetime14`（14 位 `YYYYMMDDHHmmss`）/ `date`（`YYYY-MM-DD`）/ `free`（不要求戳） |
| `layout` | 布局种类：`dir-index`（目录 + 必需 index 文件）/ `dir-fixed`（目录 + 固定文件名）/ `file`（单文件）/ `free`（自由） |
| 目录+index | `docs/prd/<YYYYMMDDHHmmss>-<主题>/index.md` 形态；本次是 `docs/prd` 唯一允许的形态 |
| 散文件 | 直接躺在 `docs/prd/` 根层、不属任何时间戳目录的 `.md` 文件 |
| 单文件转目录 | `migrate` 的动作之一（任务 kind = `file-to-dir`）：`<戳>-x.md` → `<戳>-x/index.md`（全文搬移，不改内容） |
| 目录补戳 | `migrate` 的任务 kind = `dir`：`<无戳目录>/` → `<戳>-<原目录名>/` |
| 文件补戳 | `migrate` 的任务 kind = `file`：`file` 布局下 `<无戳文件>.md` → `<戳>-<原文件名>.md` |
| finding | 一条「不合格项」，字段 `rel`（相对路径）/ `kind`（种类）/ `expect`（期望形态）/ 可选 `suggest`（建议名） |
| `dir-stamp` | finding 种类：目录名没有时间戳前缀 |
| `dir-missing-file` | finding 种类：目录已带戳但缺必需文件（`dir-index` 缺 `index.md`；`dir-fixed` 缺 `gate-record.md`） |
| `loose` | finding 种类：`dir-index` / `dir-fixed` 目录下出现不该有的散文件 |
| `stamp`（finding） | finding 种类：`file` 布局的文件名缺时间戳前缀或形态不对 |
| `generic` | finding 种类：**文件名**含中文 / 空格 / 下划线（注意：只看文件名，不看目录名） |
| `missing` | finding 种类：被检查目录不存在 |
| `require-index` | `tree` 的开关：要求该目录的 `layout` 必须是 `dir-index`，否则加一条 finding |
| dry-run | `rename` / `migrate` 的默认模式：只打印计划与命中，不改盘不写盘 |
| `skipRefFiles` | 回写引用时跳过的文件 glob（默认 `*-transcript.md` / `userconversation.md` / `*.log`），防止改写对话记录 |
| kebab-case | 全小写、单词用 `-` 连接的主题短名（如 `docs-placement-scs-flow`）；中文不算 |
| 三档（全量 / 标准 / 轻量） | `designing-testcase-first` 的风险分档；依次放宽产物与轮数，默认 N 分别为 3 / 2 / 1 |
| P0 / P1 / P2 | 评审问题级别：P0 = 方向 / 范围错（退回重做）；P1 / P2 = 可原地修补的问题 |
| 纠偏 | 对已写 spec 的返工动作：P0 退回 brainstorming 重做；P1 / P2 原地补丁 + 修订记录 |
| 修订记录 | `assets/revision-log.md` 承载的补丁账，逐条写「改哪、为什么、谁提的」 |
| R→testcase 承接表 | spec 里的对照表：每条需求编号落到哪条用例，防需求漏接 |
| 头部八栏 | `writing-research` 模板的八行头：状态 / 创建 / 来源 / 落点 / 适用范围 / 回答目标 / 数字取数命令 / 查无记录 |
| 数字取数命令 | 研究稿里出现统计数字时，必须给出取数命令 + 输出首行；无统计数字时写「不适用」 |
| 查无记录 | 做过检索且 0 条时，必须写「范围 + 方式 + 结果」；没做检索时写「不适用」 |
| 未落地 | 研究稿的可执行结论还没写进 rules / skills / specs 时的状态词；研究稿本身不是规范 |
| `demo-code.md` | PRD 目录下的参考件，装「预先设计的 demo 代码」；不是实现，B0 / B5 才复制落盘 |
| D19 / P3 / P4 | `docgen-index.md` 里的共享决策编号与两个暂停的 PRD 编号；删除索引前必须迁进 pause PRD |
| pause PRD | `docs/prd/20261112134234-rule-skill-generation-pause.md`，D19 与 P3 / P4 状态的迁入目标 |
| 验证分级 | PRD §4 的执行约束：纯文档跑 `doc:name`；技能 / 代码跑 `check:quick`；提交前跑全量 `check` |
| 夹具仓 | 为触发某条判据而在仓外临时目录（`tmp/` 或系统临时目录）搭的最小目录树，不污染被跟踪件 |
| 契约假设 | PRD 未定义、但判据必须能判定的接口项（退出码、输出包络、命令落点），集中登记在 §2.1 |
| JSON 包络 | `--json` 时 stdout 输出的单行 JSON；字段名见契约假设 K-3 |

---

## 1 交付物声明（写入范围 / 越界处置 / 命令）

| # | 声明项 | 内容 |
|---|---|---|
| 1 | 本轮写入文件 | 只有 `docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-testcase.md` 一个 |
| 2 | 未写入 | 未改 PRD / DEMO、未写 spec、未写 plan、未改 `skills/`、`scripts/`、`src/`、`data/`、`package.json`、`output/`、`progress.md`、`gate-record.md`；未创建 `.session/` 下文件 |
| 3 | 越界处置动作 | **0 项**（本轮无越界写入，故无越权清单、无改前 / 改后 sha256、无复原命令、无复算请求） |
| 4 | 命令执行 | 本席无命令权限（不跑任何命令）。文内仓库事实全部来自 Read / Glob / Grep 的读取结果（锚见 §2），不含任何 shell 输出 |
| 5 | 与工作树的关系 | 本文件**不假设**任何批次已落地；用例按「最终应有行为」写，每条自带前置条件（例如 V-1 的用例只有在 B1 完成后才应转绿） |
| 6 | git 写操作 | 本席不执行任何 git 写操作（不 commit / checkout / restore） |
| 7 | 越界检测限度 | 本席未授命令，无法读 tracked 工作区、无法自查 gitignored 路径；被 gitignore 的路径与「写后还原」本席看不见 |
| 8 | 本轮修订范围 | 本轮（第 4 轮·授权收口）只动本文件：K-3 改为对齐既有 `jsonEnvelope`、K-11 补「均在 `data` 下」；§3 约定 3 / 4 换成 `$raw` + `$j.data.*`；改 TC-A-06 / A-07 / A-08 / A-11 / A-16 / A-17 / A-18 / A-19 / A-20 / A-21 / A-22 / A-23 / A-24 / A-26 / A-28 / A-29 / A-30 / A-31 / A-32 / A-33 / A-34 / A-35 / A-36 / A-37 / C-05 / D-02 / D-05 / E-13 / I-06；改 §2 事实 18、§6 分支覆盖行、§7 全表与自查结论 |

---

## 2 事实基线与依据锚

> 口径：行号以本席读取当时为准；若施工后漂移，**以命令定位为准，不以行号为准**。

| # | 事实 | 原文摘句 / 值 | 锚（path:line + 原文） | 复跑命令（审核方） |
|---|---|---|---|---|
| 1 | 门禁要接进 `npm run check` | 硬门禁是 `doc tree`，不是软告警 | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md:88` 原文 `硬门禁：`scs doc tree --dir docs/prd --require-index` 接进 `npm run check`。` | `rg -n "require-index" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md` |
| 2 | 缺配置的两条分支已定 | 显式 `--config` → exit 2；默认位置缺失 → 自动生成 | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md:120` 原文 `缺配置时：显式 `--config` 不存在 → exit 2；默认位置缺失 → 自动写默认配置再执行。` | `rg -n "自动写默认配置" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md` |
| 3 | 六个子命令是验收面 | V-3 原文点名六个子命令齐全 | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md:280` 原文（V-3 行的判据栏）`scs doc --help` 含 `init`、`name`、`new`、`tree`、`rename`、`migrate` | `rg -n "scs doc --help" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md` |
| 4 | 默认配置内容（本仓与 DEMO 同值） | 7 条 rules | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md:47-55` 原文 `{ dir: 'docs/prd', stamp: 'datetime14', layout: 'dir-index', index: 'index.md' },` 与 `{ dir: 'docs/reports', stamp: 'free', layout: 'free' },` | `rg -n "docs/reports" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` |
| 5 | 缺配置自动生成 + 生成失败回退 | 注释与实现一致 | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md:124` 原文 `// 缺配置时：显式 --config 不存在 → 报错；默认位置不存在 → 自动生成默认配置再继续。`；`:137` 原文 `return { config: DEFAULT_CONFIG, note: `未找到配置且无法写入，使用内置默认：${toPosix(relative(root, abs))}` };` | `rg -n "无法写入" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` |
| 6 | 文件名判据的硬正则 | 只看文件名，不看目录名 | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md:62-65` 原文 `const STAMP_FILE_RE = /^\d{14}-[a-z0-9][a-z0-9-]*\.md$/;` 与 `const BAD_NAME_RE = /[\u3400-\u9fff\s_]/;` | `rg -n "BAD_NAME_RE =" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` |
| 7 | `generic` 判定先于戳目录豁免 | 中文名文件在带戳目录内仍报 `generic` | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md:168` 原文 `if (BAD_NAME_RE.test(name)) return { rel, kind: 'generic', expect: '禁中文 / 空格 / 下划线' };`；`:172` 原文 `if (hasStampedAncestor(rel)) return null;`（在 generic 之后） | `rg -n "kind: 'generic'" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` |
| 8 | `new` 的拒绝面 | 中文主题 → exit 2；目录不在配置 → exit 2 | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md:227-231` 原文 `if (!KEBAB_RE.test(topic) \|\| BAD_NAME_RE.test(topic)) {` 与 `if (!rule) return { code: 2, out: [], err: [`目录不在配置里：${dir}`] };` | `rg -n "目录不在配置里" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` |
| 9 | `rename` 的同名冲突面 | 同名即拒绝（按 basename 回写会改错） | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md:288` 原文 `return { code: 1, out: [], err: [`仓库内有 ${same.length} 个同名文件，按文件名匹配会改错引用：${same.join(', ')}`] };` | `rg -n "按文件名匹配会改错引用" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` |
| 10 | `tree` / `checkTree` 的 finding 面 | `missing` / `dir-stamp` / `dir-missing-file` / `require-index` | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md:214` 原文 `findings.push({ rel: `${childRel}/${need}`, kind: 'dir-missing-file', expect: `目录内必须有 ${need}` });`；`:525` 原文 `findings.push({ rel: o.dir, kind: 'require-index', expect: '该目录的 layout 必须是 dir-index' });` | `rg -n "dir-missing-file\|require-index" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` |
| 11 | `loose` / `stamp` 两类 finding 的实现 | 散文件与缺戳单文件 | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md:174` 原文 `return { rel, kind: 'loose', expect: `${rule.dir}/<时间戳-主题>/${rule.index ?? rule.file ?? 'index.md'}` };`；`:179-183` 原文 `kind: 'stamp',` 与 `suggest: suggestName(rule, name, stampOf(abs)),` | `rg -n "kind: 'loose'\|kind: 'stamp'" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` |
| 12 | `migrate` 的三类任务与跳过原因 | `dir` / `file` / `file-to-dir`；跳过含「不在配置里」「需人工起名」「不进迁移」 | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md:339` 原文 `tasks.push({ from: `${rule.dir}/${e.name}/`, to: `${rule.dir}/${prefix}-${e.name}/`, kind: 'dir' });`；`:334` 原文 `skipped.push({ rel: `${rule.dir}/${e.name}/`, why: '需人工起名：含中文 / 空格 / 下划线' });`；`:345` 原文 `skipped.push({ rel: `${rule.dir}/${e.name}`, why: '单份确定版 / 索引，不进迁移' });` | `rg -n "kind: 'dir'\|需人工起名\|不进迁移" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` |
| 13 | 回写引用会跳过 `skipRefFiles` | 目录迁移按整段路径替换，跳过对话 / 转录件 | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md:254` 原文 `const skip = (config.skipRefFiles ?? DEFAULT_CONFIG.skipRefFiles ?? []).map(globToRe);`；`:257` 原文 `if (skip.some((re) => re.test(basename(f)))) continue;` | `rg -n "skipRefFiles" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` |
| 14 | 退出码语义（registry META） | 0 / 1 / 2 三分 | `docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md:662` 原文 `exitCodes: { 0: '成功', 1: '配置已存在', 2: '用法或写入错' },`；`:686` 原文 `exitCodes: { 0: '成功（dry-run 也算）', 1: '有同名冲突', 2: '用法或输入错' },` | `rg -n "dry-run 也算" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` |
| 15 | 现状：`doc:name` 落在将被删除的脚本上 | 纯文档分级目前无 scs 落点 | `package.json:22` 原文 `"doc:name": "node scripts/docs-placement/doc/doc-name.mjs --check docs",` | `rg -n '"doc:name"' package.json` |
| 16 | 现状：`docs/prd` 根层有 18 个散文件（含 `docgen-index.md`） | 迁移前基线（第 2 轮修正：17 → 18） | Glob `docs/prd/*.md` → 18 条；例：`docs/prd/20261203221650-agent-card-prose-elimination.md`、`docs/prd/docgen-index.md` | `(Get-ChildItem docs/prd -File -Filter *.md).Count` → 18 |
| 17 | 现状：三处待删对象都还在 | V-2 当前必为「未达成」 | `skills/docs-placement/SKILL.md`；`scripts/docs-placement/doc/doc-name.mjs`；`data/docgen/models/skills/docs-placement.json`（Glob 均命中） | `Test-Path skills/docs-placement, scripts/docs-placement, data/docgen/models/skills/docs-placement.json` |
| 18 | 现状：`docs/superpowers/retro` **仍有 1 个文件**（在子目录内，故顶层 Glob 看不到） | V-6 的「目录已删」在 B3 前**不成立**；B3 删除后仅留 git 历史 | `docs/superpowers/retro/2026-10-18-1653-prd-doc-as-component/retro-01-ledger-compression.md`（文件存在，路径即锚） | `(Get-ChildItem docs/superpowers/retro -Recurse -File).Count` → 1；`Test-Path docs/superpowers/retro` → True |
| 19 | 现状：`docs/after` 有 22 篇 | 删除会带走 22 个被跟踪件 | Glob `docs/after/*` → 22 条（例 `docs/after/20261017210609-pending-work-overview.md`） | `(Get-ChildItem docs/after -Filter *.md).Count` → 22 |
| 20 | 现状：`historyPrefixes` 仍含 after / retro | Q-2 落地必须改这行 | `.dev-workflow.json:10` 原文 `"historyPrefixes": ["docs/handoffs/", "docs/superpowers/plans/", "docs/superpowers/reviews/", "docs/superpowers/retro/", "docs/after/", "docs/research/"],` | `rg -n "historyPrefixes" .dev-workflow.json` |
| 21 | 现状：pause PRD 把 docgen-index 当单一源 | B7 不改这行就会留死链 | `docs/prd/20261112134234-rule-skill-generation-pause.md:5` 原文 `> 单一源：P3 / P4 状态与决策行在 `docs/prd/docgen-index.md` 的 §1 表与 D19；本文只展开执行边界，不另立状态、不重复维护` | `rg -n "单一源" docs/prd/20261112134234-rule-skill-generation-pause.md` |
| 22 | D19 的原文位置 | 迁移必须搬这段（第 2 轮改为连续子串，无省略号） | `docs/prd/docgen-index.md:45` 原文 `**rule / skill 文件生成恢复（2026-11-13 用户批准）**：P3、P4 启动范围限于` | `rg -n "rule / skill 文件生成恢复" docs/prd/docgen-index.md` |
| 23 | P3 / P4 的状态原文 | 迁移必须搬这两行状态 | `docs/prd/docgen-index.md:12` 原文 `暂停（2026-11-12 用户决定：先暂停 rule / skill 文件生成，见 D19）`；`:13` 同句（P4 行） | `rg -n "先暂停 rule / skill 文件生成" docs/prd/docgen-index.md` |
| 24 | 现状：`manifest.json` 仍列 `prd-to-specs` / `docs-placement` | B4 / B2 必改 | `skilldependencies/manifest.json:3` 原文 `"skills": ["parliament", "parliament-ledger", "prd-to-specs", "dev-workflow", "dry-refactor-newadd", "rule-modeling", "rule-eval", "skill-inspector", "carrier-conventions", "assertion-quality", "plain-language", "docs-placement", "agent-modeling", "modeling-conventions", "spec-testcase-gate", "writing-prd"]` | `rg -n "prd-to-specs\|docs-placement" skilldependencies/manifest.json` |
| 25 | 现状：`writing-prd` 的边界表仍指向两个将删技能 | B4 / B8 同批改 | `skills/writing-prd/SKILL.md:58` 原文 `\| 定稿 PRD 拆成 spec + testcase \| prd-to-specs \|` | `rg -n "prd-to-specs" skills/writing-prd/SKILL.md` |
| 26 | 现状：`writing-prd` 已含 demo 归档三步 | Q-15 / B8 可能是「核验已有」而非「新增」 | `skills/writing-prd/SKILL.md:38` 原文 `若需求含**预先设计的 demo 代码 / 原型**：在 PRD 目录写 `demo-code.md`，并在 `index.md` 的「附录 A 预先设计的 demo 代码与模板（参考）」引用。` | `rg -n "demo-code.md" skills/writing-prd/SKILL.md` |
| 27 | 现状：全量 check 的末行文案 | V-7 的机判串 | `scripts/check-all.mjs:876` 原文 `  console.log(skipTests ? 'check 部分通过（测试段已跳过：本次未执行任何用例）' : 'check 全部通过')` | `rg -n "check 全部通过" scripts/check-all.mjs` |
| 28 | 现状：`check-all.mjs` 未调用 `doc:name` / `doc tree`，且 `docs-placement` 仅 3 行命中 | B1→B2 门禁是新接（第 2 轮修正：4 → 3） | `scripts/check-all.mjs:600` 原文 `// 为什么要有它：docs-placement（原 docs-convention）定了两条硬规矩——「.session 一级只许有目的的文件夹」与`；`:606`；`:615`（三行均为注释 / 提示文案） | `rg -n "docs-placement" scripts/check-all.mjs` → 3 行；`rg -n "doc-name\|doc:name" scripts/check-all.mjs` → 0 |
| 29 | 现状：`docs-placement` 的 model 有两份 | PRD 只点名一份 | `data/docgen/models/skills/docs-placement.json` 与 `data/docgen/models/skills/docs-placement.testcase.json`（Glob 均命中） | `Get-ChildItem data/docgen/models/skills -Filter 'docs-placement*'` |
| 30 | 现状：`skills/prd-to-specs/` 有 7 个文件 | 删除面大于一个文件 | Glob `skills/prd-to-specs/**` → `SKILL.md`、`assets/spec-template.md`、`assets/testcase-template.md`、`assets/plan-template.md`、`assets/roadmap-template.md`、`references/conventions.md`、`references/quality-gates.md` | `(Get-ChildItem skills/prd-to-specs -Recurse -File).Count` → 7 |

---

## 2.1 契约假设（本 testcase 强制要求实现的接口）

> **性质**：PRD 未定义这些点，但判据要能判定就必须有确定名字。本席在此把它们定为硬要求；spec 若改名 / 改语义，本文件同批替换（同一次提交改完，不留「以定名为准」的活口）。

| # | 假设 | 取值 / 判据 | 依据（PRD 只说了什么） |
|---|---|---|---|
| K-1 | `package.json` 的 `doc:name` 新落点 | 值必须为调用 `scs doc name --check docs`（或经 `scs` 包装的同义命令），且不再引用 `scripts/docs-placement/**` | PRD:88 只把 `doc tree` 接进 check；PRD:270 仍要求 `npm run doc:name` 输出「命名检查通过」，而原落点（`package.json:22`）随 B2 删除 |
| K-2 | 退出码语义 | `0` = 通过 / 成功（dry-run 也算成功）；`1` = 有不合格项 / 冲突 / 目标已存在；`2` = 用法、输入、配置错 | DEMO:660-695 的 registry META；PRD:120 只固定了「显式 `--config` 不存在 → exit 2」一条 |
| K-3 | `--json` 输出包络 | 复用 scs 既有 `jsonEnvelope`（已裁：选此方案）：**多行** JSON（`JSON.stringify(..., null, 2)`）；成功 `{ ok: true, code: 'OK', data, warnings: [] }`，失败 `{ ok: false, code: 'USAGE' \| 'CHECK_FAILED', data, errors: [{ message }] }`；**结果一律在 `data` 下**：`data.findings[]` / `data.tasks[]` / `data.skipped[]` / `data.path` / `data.name` | 既有实现 `d:\Seed\skill-common-script\src\commands\json-envelope.ts:4` 原文 `return JSON.stringify({ ok: true, code: 'OK', data, warnings: [] }, null, 2);`；`:7` 原文 `{ ok: false, code: code === 2 ? 'USAGE' : 'CHECK_FAILED', data, errors: errors.map((message) => ({ message })) },`；DEMO:397 只写了调用，未定字段名 |
| K-4 | `tree --dir <不存在>` 的退出码 | `1`（finding `kind=missing`），不是 `2` | DEMO:189-191 原文 `return [{ rel: toPosix(targetRel), kind: 'missing', expect: '目录存在' }];` |
| K-5 | `migrate --dir <不在配置里>` 的行为 | 计入 `skipped`、`code=0`（不报错） | DEMO:320-322 原文 `skipped.push({ rel: dir, why: '不在配置里' }); continue;` |
| K-6 | 配置落点 | `doc-placement.json` 在 `--root` 根（仓根），不在 `docs/` 下 | DEMO:61 原文 `const CONFIG_NAME = 'doc-placement.json';`；PRD:104 只写「配置 `doc-placement.json`（本仓）」 |
| K-7 | `docs/research` 的布局 | 按 PRD:110 配置取 `dir-index` + `index.md`；若 spec 改成单文件，本文件 G 组与 A-33 同步改 | PRD:110 给了 `docs/research` 为 `dir-index`，但 PRD §3.4 的研究稿形态是单篇 |
| K-8 | 门禁接线点 | 接在 `scripts/check-all.mjs` 的生成前置门之后、测试段之前；失败时 stderr 必须给可复制的修复命令 | PRD:88 只说「接进 `npm run check`」，未给位置 |
| K-9 | `docs-placement.testcase.json` 的去留 | 与 `docs-placement.json` 同批删除（同属该技能的 model 面） | PRD:279 只点名 `docs-placement.json`；本仓实有第二份（§2 事实 29） |
| K-10 | `rename` 的引用匹配口径 | 按 basename 全文替换；因此「同名文件存在即拒绝」是硬条件 | DEMO:279-289 |
| K-11 | finding / task 的字段名 | 均挂在 `data` 下：finding 用 `rel` / `kind` / `expect` / `suggest`；task 用 `from` / `to` / `kind`；skipped 用 `rel` / `why` | DEMO:39-44 的 `Finding` 接口与 `MigrateTask`；PRD 未定义任何字段名 |

---

## 3 用例

约定：

1. 类型列 **P = 正例**、**N = 负例**、**B = 边界**；编号 `TC-<组>-<序号>`；「覆盖」列给 Q / V / B 编号。
2. 所有夹具仓落在仓外临时目录：`$f = Join-Path $env:TEMP ("doc-" + [guid]::NewGuid())`，并 `New-Item -ItemType Directory $f`；**任何用例都不得往真实仓 `d:\Seed\retro-skills` 里造夹具**，因此夹具类判据一律带 `--root $f`。
3. 需要断言 finding / task 细节时统一用 `--json`，且对齐 scs 既有 `jsonEnvelope`（**多行** JSON）。统一取数式（下文 `$raw` / `$j` 均由此产生）：
   `$raw = (scs <子命令> ... --json 2>&1 | Out-String).TrimEnd(); $j = $raw | ConvertFrom-Json`。
   形态见 K-3；**结果一律取 `$j.data.*`**。**禁止**再叠一层 `ConvertTo-Json`（PowerShell 5.1 会把中文转成 `\uXXXX`，造成字面匹配假红）；中文字面断言一律对 `$raw` 匹配。
4. 带 `--json` 的用例必须**同时**断言三类事实：① `$LASTEXITCODE`；② `$j.code` 是字符串且与退出码对应（`0`↔`OK`、`1`↔`CHECK_FAILED`、`2`↔`USAGE`）；③ `$j.data.*` 上的目标字段（`findings[].kind` / `findings[].expect` / `tasks[].kind` / `skipped[].why`）。缺任一类即判该用例不可判定。
5. 纯文本模式的文案不作为判据（只断言「含 / 不含某关键词」）；需要精确文案时改用 `--json`。
6. 所有 sha256 前后比对都限定在 `$f`（夹具仓）范围内，不扫描 `output/`、`node_modules/` 等无关目录。
7. 本文件不产生过程记录：评审过程记录只许落 `.session/reviews/<那次>/` 或 `docs/reports/**`，**不追加到本文件、不写进 PRD**。

### 3.1 A 组 —— `scs doc` 六个子命令（Q-3 / Q-4 / Q-13 / V-3 / B0）

| 编号 | 型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-A-01 | P | Q-3 / V-3 / B0 | B0 已 `npm run build` 并 `npm i -g .` | `$h = (scs doc --help 2>&1 \| Out-String)` | 输出含六个子命令名 | `@('init','name','new','tree','rename','migrate') \| ForEach-Object { [bool]($h -match "\b$_\b") }` → 6 个 `True`；`$LASTEXITCODE` → 0 |
| TC-A-02 | P | Q-4 / B0 | 夹具仓 `$f` 为空，无 `doc-placement.json` | `scs doc init --root $f` | 生成 `<root>/doc-placement.json`，`rules` 7 条，退出码 0 | `((Get-Content "$f\doc-placement.json" -Raw \| ConvertFrom-Json).rules \| Measure-Object).Count` → 7；`$LASTEXITCODE` → 0 |
| TC-A-03 | N | Q-4 | G-0 已跑过一次 `init`；记录该文件 sha256 | 再跑 `scs doc init --root $f`（不带 `--force`） | 退出码 1，stderr 含 `配置已存在`，文件 sha256 不变 | `$LASTEXITCODE` → 1；`(Get-FileHash "$f\doc-placement.json").Hash` 前后相同 |
| TC-A-04 | B | Q-4 | 同上，且配置已被手改 | `scs doc init --root $f --force` | 退出码 0，文件被覆盖回默认 7 条 | `$LASTEXITCODE` → 0；`rules` 计数 → 7；手改痕迹消失 |
| TC-A-05 | P | Q-3 / Q-4 | `$f` 造 `docs/prd/20260101000000-ok/index.md` | `scs doc name --check docs --root $f` | 退出码 0，stdout 含 `命名检查通过` | `$LASTEXITCODE` → 0；stdout `-match '命名检查通过'` |
| TC-A-06 | N | Q-1 / Q-3 / K-3 | `$f` 已 `init`；造 `docs/prd/bad-topic/index.md`（目录无 14 位戳）与 `docs/prd/20260101000000-no-index/`（空目录） | `$raw = (scs doc name --check docs --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json` | 退出码 1；`data.findings[].kind` 同时含 `dir-stamp` 与 `dir-missing-file`（每类 ≥ 1 条） | `$LASTEXITCODE` → 1；`$j.code` → `'CHECK_FAILED'`；`($j.data.findings.kind -contains 'dir-stamp') -and ($j.data.findings.kind -contains 'dir-missing-file')` → True |
| TC-A-07 | B | Q-3 / K-3 | `$f` 已 `init`；造**合规带戳目录且目录内已有 `index.md`**：`docs/prd/20260101000000-topic/index.md` + 同目录下 `中文.md`、`a b.md`、`a_b.md` 三份违规**文件名** | 按 §3 约定 3 取数（`$raw` / `$j`） | 三条都因**文件名**判 `generic`（`judgeFile` 的 `generic` 判定在带戳目录豁免之前）；因目录内已补 `index.md`，**不应**再出现 `dir-missing-file` 噪音 | `($j.data.findings \| Where-Object { $_.kind -eq 'generic' } \| Measure-Object).Count` → 3；`$raw -match '中文\.md'` 且 `$raw -match 'a b\.md'` 且 `$raw -match 'a_b\.md'` → 三条全 True；`$j.data.findings.kind -notcontains 'dir-missing-file'` → True |
| TC-A-08 | P | Q-3 / K-3 | `$f` 已 `scs doc init --root $f` | `$raw = (scs doc name --suggest --dir docs/prd --name my-topic --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json` | `data.name` 匹配 `^\d{14}-my-topic\.md$` | `$j.data.name -match '^\d{14}-my-topic\.md$'` → True；`$LASTEXITCODE` → 0；`$j.code` → `'OK'` |
| TC-A-09 | N | Q-3 | 同上 | `scs doc name --suggest --dir docs/prd --root $f`（缺 `--name`） | 退出码 2，stderr 含用法串 | `$LASTEXITCODE` → 2；stderr `-match 'suggest'` 且 `-match '--name'` |
| TC-A-10 | N | Q-3 / K-2 | 同上 | `scs doc name --suggest --dir docs/nope --name x --root $f` | 退出码 2，stderr 含 `目录不在配置里` | `$LASTEXITCODE` → 2；stderr `-match '不在配置里'` |
| TC-A-11 | P | Q-1 / Q-3 / B0 | `$f` 已 `init` | `$raw = (scs doc new --dir docs/prd --topic my-topic --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json` | 建出 `docs/prd/<14位>-my-topic/index.md`，退出码 0，`data.path` 给出相对路径 | `$j.data.path -match '^docs/prd/\d{14}-my-topic/index\.md$'` → True；`Test-Path (Join-Path $f $j.data.path)` → True；`$j.code` → `'OK'` |
| TC-A-12 | N | Q-3 | 同上，先记 `(Get-ChildItem "$f\docs\prd" -Directory).Count` | `scs doc new --dir docs/prd --topic 中文主题 --root $f` | 退出码 2，不落任何文件 / 目录 | `$LASTEXITCODE` → 2；`(Get-ChildItem "$f\docs\prd" -Directory).Count` 与执行前相同 |
| TC-A-13 | B | Q-3 / K-2 | 用 `file` + `date` 布局做确定性夹具：先建 `"$f\docs\handoffs\$(Get-Date -Format yyyy-MM-dd)-dup.md"` 并写入固定内容 | `scs doc new --dir docs/handoffs --topic dup --root $f` | 退出码 1（目标已存在，同日必然撞名，不依赖同秒）；已有文件 sha256 不变 | `$LASTEXITCODE` → 1；stderr `-match '已存在'`；该文件 `(Get-FileHash).Hash` 前后相同 |
| TC-A-14 | B | Q-3 | `$f` 有默认配置（`docs/handoffs` 为 `file` + `date`） | `scs doc new --dir docs/handoffs --topic next-task --root $f` | 建出单文件 `docs/handoffs/YYYY-MM-DD-next-task.md`（不建目录） | 命中 `^docs/handoffs/\d{4}-\d{2}-\d{2}-next-task\.md$`；同名目录不存在 |
| TC-A-15 | P | Q-1 / V-1 | `$f` 的 `docs/prd` 全为「带戳目录 + index.md」 | `scs doc tree --dir docs/prd --require-index --root $f` | 退出码 0，stdout 含 `结构检查通过` | `$LASTEXITCODE` → 0；stdout `-match '结构检查通过'` |
| TC-A-16 | N | Q-1 / V-1 / K-3 | `$f` 已 `init`；造 `docs/prd/20260101000000-no-index/`（空目录） | 同 A-06 取数（`$raw` / `$j`） | 退出码 1；该目录有 `kind=dir-missing-file`，`expect` 含 `index.md` | `$LASTEXITCODE` → 1；`$j.code` → `'CHECK_FAILED'`；`($j.data.findings \| Where-Object { $_.kind -eq 'dir-missing-file' -and $_.rel -match 'no-index' } \| Measure-Object).Count` → 1；`$raw -match 'index\.md'` → True |
| TC-A-17 | B | Q-1 / K-2 / K-3 | `$f` 已 `init`；`docs/handoffs`（`layout=file`）结构正常 | `$raw = (scs doc tree --dir docs/handoffs --require-index --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json` | 退出码 1；含 `kind=require-index`，`expect` 说明该目录 layout 必须是 dir-index | `$LASTEXITCODE` → 1；`$j.code` → `'CHECK_FAILED'`；`$j.data.findings.kind -contains 'require-index'` → True；`$raw -match '该目录的 layout 必须是 dir-index'` → True |
| TC-A-18 | B | Q-1 / Q-3 / V-1 / K-4 | `$f` 已 `init`；`$f` 下无 `docs/xyz` | `$raw = (scs doc tree --dir docs/xyz --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json` | 退出码 **1**（不是 2）；含 `kind=missing`，`expect` 为「目录存在」 | `$LASTEXITCODE` → 1；`$j.code` → `'CHECK_FAILED'`；`$j.data.findings.kind -contains 'missing'` → True；`$raw -match '目录存在'` → True |
| TC-A-19 | P | Q-3 / K-2 | `$f` 已 `init`；**`docs/prd/20260101000000-old-name.md` 必须存在**；另在 `$f` 下 3 个 md 里各写一处 `old-name.md` | `$out = (scs doc rename docs/prd/20260101000000-old-name.md docs/prd/20260101000000-new-name.md --root $f 2>&1 \| Out-String).TrimEnd()`（不带 `--apply`） | 退出码 0；输出标 `[DRY-RUN]`，命中 3 处并逐行列出 `文件:行号`；**`$f` 下盘上一切 sha256 不变** | `$f` 下所有 md 的 sha256 清单与执行前一致；`$out -match 'DRY-RUN'` 且 `$out -match '3'` |
| TC-A-20 | P | Q-3 | 同 A-19（**`docs/prd/20260101000000-old-name.md` 必须存在**），另在 `docs/prd/x/userconversation.md` 内也写 `old-name.md` | 加 `--apply` 重跑 | 文件改名；3 处引用被改写；`userconversation.md` 未被改写 | `Test-Path` 新路径 True / 旧路径 False；`userconversation.md` 的 sha256 不变 |
| TC-A-21 | N | Q-3 / K-2 | `$f` 已 `init`；新路径已存在 | `$e = (scs doc rename docs/prd/20260101000000-a.md docs/prd/20260101000000-b.md --apply --root $f 2>&1 \| Out-String)` | 退出码 2，两文件都不动 | `$LASTEXITCODE` → 2；`$e -match '新路径已存在'` → True；两文件 sha256 不变 |
| TC-A-22 | N | Q-3 / K-2 | `$f` 已 `init`；旧路径不存在 | `$e = (scs doc rename docs/prd/nope.md docs/prd/x.md --root $f 2>&1 \| Out-String)` | 退出码 2 | `$LASTEXITCODE` → 2；`$e -match '旧路径不存在'` → True |
| TC-A-23 | B | Q-3 / K-2 / K-3 | `$f` 已 `init`；造**同名 basename** 的两份：`docs/prd/20260101000000-dup.md` 与 `docs/after/20260101000000-dup.md`（后者不在改名路径上，只用来触发同名检测） | `$raw = (scs doc rename docs/prd/20260101000000-dup.md docs/prd/20260101000000-dup2.md --apply --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json` | 退出码 1，拒绝执行（按 basename 匹配会改错引用），两文件都不改名 | `$LASTEXITCODE` → 1；`$j.code` → `'CHECK_FAILED'`；`$raw -match '同名文件'` → True；两个 `Test-Path` 仍 True |
| TC-A-24 | P | Q-1 / B1 / K-3 | `$f` 已 `scs doc init --root $f`；`docs/prd` 下有 2 个单文件 PRD（`20260101000000-a.md`、`20260101000000-b.md`） | `$raw = (scs doc migrate --dir docs/prd --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json`（不带 `--apply`） | 退出码 0；`data.tasks` 2 条且每条 `kind=file-to-dir`；**盘上不变** | `$LASTEXITCODE` → 0；`$j.code` → `'OK'`；`($j.data.tasks \| Measure-Object).Count` → 2；`$j.data.tasks.kind -contains 'file-to-dir'` → True；`$f` 下目录树 sha256 清单不变 |
| TC-A-25 | P | Q-1 / B1 | 同 A-24（已 `init`；两个单文件 PRD 的正文**不含**自身路径串） | `scs doc migrate --dir docs/prd --apply --root $f` | 两文件变 `docs/prd/<戳>-<主题>/index.md`，内容与原文件逐字节相同（夹具正文无旧路径串，`rewriteRefs` 无命中；若夹具含旧串，只允许旧串被改写，见 A-34 口径） | 新 `index.md` 两条 True、原 `.md` 两条 False；内容 hash 与原文件一致 |
| TC-A-26 | B | Q-1 / B1 / K-3 | `$f` 已 `init`；`docs/prd` 下有 `README.md`、`index.md`、`x-index.md` | `$raw = (scs doc migrate --dir docs/prd --apply --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json` | 三条进 `data.skipped`，`why` 含「不进迁移」；三文件仍在原位 | `$LASTEXITCODE` → 0；`$j.code` → `'OK'`；`($j.data.skipped \| Measure-Object).Count` → 3；`$raw -match '不进迁移'` → True；三文件 `Test-Path` 仍 True |
| TC-A-27 | N | Q-3 / K-2 | 任意夹具仓 | `scs doc migrate --root $f`（无 `--dir`） | 退出码 2，stderr 含用法 | `$LASTEXITCODE` → 2；stderr `-match '--dir'` |
| TC-A-28 | B | Q-4 / K-5 / K-3 | `$f` 已 `init`（配置只有 `docs/prd`）；另建 `$f\docs\after\a.md` | `$raw = (scs doc migrate --dir docs/after --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json` | 退出码 0；`data.skipped[].why` 为「不在配置里」；`$f\docs\after` 内文件数不变 | `$LASTEXITCODE` → 0；`$j.code` → `'OK'`；`$j.data.skipped.why -contains '不在配置里'` → True；`(Get-ChildItem "$f\docs\after").Count` 不变 |
| TC-A-29 | N | Q-1 / Q-3 / K-3 | `$f` 已 `init`；造 `docs/prd/loose.md`（`dir-index` 目录下的散文件） | `$raw = (scs doc name --check docs --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json` | 退出码 1；含 `kind=loose`，`expect` 指向 `<时间戳-主题>/index.md` 形态 | `$LASTEXITCODE` → 1；`$j.code` → `'CHECK_FAILED'`；`$j.data.findings.kind -contains 'loose'` → True；`$raw -match 'index\.md'` → True |
| TC-A-30 | N | Q-3 / K-3 | `$f` 已 `init`；造 `docs/handoffs/next-task.md`（`file` + `date` 布局，文件名缺 `YYYY-MM-DD-` 前缀） | 同 A-29 取数（`$raw` / `$j`） | 退出码 1；含 `kind=stamp`，该条带 `suggest` | `$LASTEXITCODE` → 1；`$j.code` → `'CHECK_FAILED'`；`$j.data.findings.kind -contains 'stamp'` → True；`($j.data.findings \| Where-Object { $_.kind -eq 'stamp' }).suggest -match '^\d{4}-\d{2}-\d{2}-next-task\.md$'` → True |
| TC-A-31 | N | Q-1 / Q-3 / K-3 | `$f` 已 `init`；造 `docs/devworkflows/20260101000000-x/`（`dir-fixed` 目录，缺固定文件） | 同 A-29 取数（`$raw` / `$j`） | 退出码 1；含 `kind=dir-missing-file`，`expect` 为「目录内必须有 gate-record.md」 | `$LASTEXITCODE` → 1；`$j.code` → `'CHECK_FAILED'`；`$j.data.findings.kind -contains 'dir-missing-file'` → True；`$raw -match '目录内必须有 gate-record\.md'` → True |
| TC-A-32 | P | Q-1 / Q-3 / B1 / K-3 | `$f` 已 `init`；造无戳目录 `docs/prd/topic-x/index.md`（名字不含中文 / 空格 / 下划线，正文不含旧路径串） | ① `$raw = (scs doc migrate --dir docs/prd --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json`；② `scs doc migrate --dir docs/prd --apply --root $f` | dry-run：`data.tasks` 含 `kind=dir`，`from` 为 `docs/prd/topic-x/`、`to` 为 `docs/prd/<14位>-topic-x/`；apply 后目录改名、`index.md` 正文不变（正文无旧串，`rewriteRefs` 无命中） | ① `$LASTEXITCODE` → 0；`$j.code` → `'OK'`；`$j.data.tasks.kind -contains 'dir'` → True；`$raw -match 'docs/prd/topic-x/'` → True；② 旧目录 False、新目录 True；`index.md` 内容 hash 与执行前相同 |
| TC-A-33 | P | Q-3 / Q-5 / K-2 / K-3 | `$f` 已 `init`；造 `docs/superpowers/specs/foo.md`（`file` + `date` 布局，缺日期戳；正文不含自身路径串） | `$raw = (scs doc migrate --dir docs/superpowers/specs --apply --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json` | 生成 `docs/superpowers/specs/YYYY-MM-DD-foo.md`，原文件消失，内容不变；`data.tasks` 1 条且 `kind=file` | 旧文件 False、新文件 True；内容 hash 相同；`$j.code` → `'OK'`；`$j.data.tasks.kind -contains 'file'` → True |
| TC-A-34 | B | Q-3 / K-11 / §2 事实 13 | **自带完整夹具**（不复用 A-32 已 apply 的状态）：`$f` 已 `init`；造 `docs/prd/topic-x/` 内含 `index.md`、`notes.md`、`userconversation.md`、`x-transcript.md`，后三者各含旧路径串 `docs/prd/topic-x/` | `scs doc migrate --dir docs/prd --apply --root $f`；随后 `$new = (Get-ChildItem "$f\docs\prd" -Directory -Filter '*-topic-x').Name` | `notes.md` 内旧串被替换成 `docs/prd/<新戳>-topic-x/`；两个 skip 文件内容**未被改写**（旧串仍在）且 sha256 不变 | `Select-String "$f\docs\prd\$new\notes.md" -Pattern "docs/prd/$new/"` 命中；同文件 `-Pattern 'docs/prd/topic-x/'` → 0 命中；两个 skip 文件 `-Pattern 'docs/prd/topic-x/'` 仍命中（证明未改写）+ `(Get-FileHash).Hash` 前后相同 |
| TC-A-35 | P | Q-3 / K-3 / K-11 | `$f` 已 `init`；造 A-16 的缺 index 目录 | ① `$raw = (scs doc tree --dir docs/prd --root $f --json 2>&1 \| Out-String).TrimEnd(); $c1 = $LASTEXITCODE; $j = $raw \| ConvertFrom-Json`；② `$txt = (scs doc tree --dir docs/prd --root $f 2>&1 \| Out-String).TrimEnd(); $c2 = $LASTEXITCODE` | `--json` 可 `ConvertFrom-Json`（多行 `null, 2`）；`code` 是字符串且与 `$c1` 对应；`data.findings[].kind` / `.expect` 存在；文本模式无 JSON 结构 | `$j -ne $null`；`$j.code -in @('OK','USAGE','CHECK_FAILED')` → True；`(($c1 -eq 0 -and $j.code -eq 'OK') -or ($c1 -eq 1 -and $j.code -eq 'CHECK_FAILED') -or ($c1 -eq 2 -and $j.code -eq 'USAGE'))` → True；`$j.data.findings[0].kind -ne $null -and $j.data.findings[0].expect -ne $null` → True；`$txt -notmatch '^\s*\{'` → True；`$c2 -eq $c1` |
| TC-A-36 | B | Q-3 / K-3 / §2 事实 12 | `$f` 已 `init`；造中文目录 `docs/prd/中文目录/index.md` 与含空格目录 `docs/prd/a b/index.md` | `$raw = (scs doc migrate --dir docs/prd --apply --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json` | 两个目录都进 `data.skipped`，`why` 含「需人工起名」，目录名一律不改（不自动拼戳） | `$LASTEXITCODE` → 0；`$j.code` → `'OK'`；`($j.data.skipped \| Measure-Object).Count` → 2；`$raw -match '需人工起名'` → True；两个目录 `Test-Path` 仍 True |
| TC-A-37 | B | Q-4 / Q-12 / B1 / K-3 | `$f` 已 `init`（`docs/research` 按 PRD:110 为 `dir-index` + `datetime14`） | ① 造 `docs/research/20260101000000-topic/index.md`，跑 `scs doc tree --dir docs/research --require-index --root $f` 并即时取 `$c1 = $LASTEXITCODE`；② 再造 `docs/research/plain.md`，跑 `$raw = (scs doc name --check docs --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json` | ① 通过（exit 0）：research 按「目录 + index」收；② `plain.md` 报 `loose`：单篇研究稿直接落 `docs/research/*.md` 会红 | ① `$c1` → 0；② `$LASTEXITCODE` → 1 且 `$j.code` → `'CHECK_FAILED'`；`$j.data.findings.kind -contains 'loose'` → True |

### 3.2 C 组 —— 配置驱动与 R11（Q-4 / B2）

| 编号 | 型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-C-01 | P | Q-4 | `$f` **无** `doc-placement.json` | `scs doc tree --dir docs/prd --root $f` | 自动写出默认配置，stderr 有 `[doc] 未找到配置，已生成默认：` 一行，随后命令照常执行并给结构结论 | 文件出现；stderr `-match '已生成默认'`；`$LASTEXITCODE` ∈ {0,1}，**不是 2** |
| TC-C-02 | N | Q-4 / B2 | 任意夹具仓 | `scs doc tree --dir docs/prd --config "$f\missing.json" --root $f` | 退出码 2，stderr 含 `配置不存在`；**不生成任何默认配置** | `$LASTEXITCODE` → 2；`Test-Path "$f\doc-placement.json"` → False |
| TC-C-03 | B | Q-4 | 配置写成 `{"rules": "not-an-array"}` | `scs doc name --check docs --root $f` | 退出码 2，stderr 含 `配置缺 rules 数组` | `$LASTEXITCODE` → 2；stderr `-match 'rules'` |
| TC-C-04 | B | Q-4 | **单一夹具**：`$f` 根目录对当前用户不可写（Windows：`icacls "$f" /deny "$env:USERNAME:(W)"`；Linux/macOS：`chmod a-w "$f"`）；该夹具依赖环境，**执行完必须还原** | ① 跑 `scs doc name --check docs --root $f`；② 还原权限（`icacls "$f" /remove:d "$env:USERNAME"` 或 `chmod +w "$f"`）；③ 写探针 `Set-Content "$f\probe.txt" 'x'` | 命令**不崩**：stderr 提示无法写入、使用内置默认；退出码反映检查结论（0 或 1），**不是 2、无异常栈**；还原后可写 | 无未捕获异常（stderr 不含 `at Object.<anonymous>`）；stderr 含 `无法写入`；`$LASTEXITCODE` ∈ {0,1}；`Test-Path "$f\probe.txt"` → True（证明已还原） |
| TC-C-05 | N | Q-4 / Q-13 | B0 完成；命令 cwd = scs 仓根（`src/commands/doc.ts` 为其仓内相对路径） | ① 读 scs 源码的 `DEFAULT_CONFIG`；② 读本仓 `doc-placement.json` 的 7 条规则键位 | 默认配置的 `rules[].dir` 全部以 `docs/` 开头，不含本仓专有路径（`src/`、`scripts/`、`skills/`、`data/`、`output/`）；本仓 7 条规则与 PRD:104-118 逐键一致 | `rg -n "src/\|scripts/\|skills/\|data/docgen" src/commands/doc.ts` → 0 命中；`$c = (Get-Content doc-placement.json -Raw \| ConvertFrom-Json).rules; "{0}\|{1}\|{2}\|{3}" -f $c.Count, $c[0].dir, $c[0].layout, $c[6].layout` → `7\|docs/prd\|dir-index\|free` |

### 3.3 D 组 —— `docs/prd` 目录+index 硬门禁（Q-1 / V-1 / B1）

| 编号 | 型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-D-01 | P | Q-1 / V-1 / B7 | B1 已 apply **且 B7 已删 `docgen-index.md`**（真实仓；B1 后根层仍留 1 个被 `SINGLETON_RE` 豁免的单例文件，故本条的「根层 0 个 `.md`」只在 B7 后成立） | 跑门禁 + 独立数一遍根层 | `docs/prd` 根层 0 个 `.md` 散文件；`tree --require-index` exit 0 | `(Get-ChildItem docs/prd -File -Filter *.md).Count` → 0；`scs doc tree --dir docs/prd --require-index` → `$LASTEXITCODE` 0 |
| TC-D-02 | N | Q-1 / V-1 / K-8 | 门禁已接进 `npm run check`；夹具仓 `$f` 已 `init` 且结构合规 | 被判命令固定为 `scs doc tree --dir docs/prd --require-index --root $f`：① 跑一次并**即时**取 `$e1 = $LASTEXITCODE`；② 往 `$f\docs\prd\` 放一个散文件后跑 `$raw = (scs doc tree --dir docs/prd --require-index --root $f --json 2>&1 \| Out-String).TrimEnd(); $e2 = $LASTEXITCODE; $j = $raw \| ConvertFrom-Json`；③ 移走散文件再跑并即时取 `$e3 = $LASTEXITCODE` | 放散文件时 ≠0（finding `loose`）；移走后 0；`npm run check` 是否红只作旁证（门禁已接的前提），**不作为本条判据** | `$e1 -eq 0` → True；`$e2 -ne 0` → True 且 `$j.data.findings.kind -contains 'loose'` → True；`$e3 -eq 0` → True；三个值分别捕获、互不覆盖 |
| TC-D-03 | B | Q-1 / B1 | 看提交历史 | 比对 B1（迁移）与门禁启用提交的先后 | 迁移提交早于门禁启用提交；门禁启用那一刻 `doc tree` 已是 exit 0（存量不因先启门禁而变红） | `git log --oneline -- docs/prd` 与门禁接入提交的拓扑顺序；门禁启用提交的父提交上 `scs doc tree` exit 0 |
| TC-D-04 | B | Q-1 / K-8 | 夹具仓 `$f`（临时目录，不污染真实仓） | 在 `$f\docs\prd\20260101000000-topic\` 造 `index.md`、`userconversation.md`、`x-transcript.md` 三份，再跑 `scs doc tree --dir docs/prd --require-index --root $f` | 不判违规（`dir-index` 只要求 `index.md` 存在；对话 / 转录件在 `skipRefFiles` 内） | `$LASTEXITCODE` → 0；`findings` 计数为 0 |
| TC-D-05 | B | Q-1 / Q-5 / B1 / K-3 | `$f` 已 `init`；造 `docs/superpowers/specs/2026-01-01-demo.md`（单文件，`file` + `date` 布局）与 `docs/handoffs/2026-01-01-x.md` | `$raw = (scs doc migrate --dir docs/superpowers/specs --dir docs/handoffs --apply --root $f --json 2>&1 \| Out-String).TrimEnd(); $j = $raw \| ConvertFrom-Json` | 「只限 prd」成立：两者只做**单文件补戳**、**不转成目录**；已合规的两份文件生成 0 任务 | `$LASTEXITCODE` → 0；`$j.code` → `'OK'`；`($j.data.tasks \| Measure-Object).Count` → 0；`Test-Path "$f\docs\superpowers\specs\2026-01-01-demo"` → False |

### 3.4 E 组 —— 删除面与 D19 迁移（Q-2 / Q-3 / Q-5 / Q-9 / Q-10 / Q-11 / V-2 / V-5 / V-6 / V-9 / B2 / B3 / B6 / B7）

| 编号 | 型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-E-01 | P | Q-3 / V-2 / B2 | B2 完成 | 三处路径存在性 | 全部 `False` | `Test-Path skills/docs-placement, scripts/docs-placement, data/docgen/models/skills/docs-placement.json` → 三个 False |
| TC-E-02 | N | Q-3 / B2 | 同上；**豁免 eval 答案键快照**：`data/docgen/models/rules/**/eval/**` 是过期基准快照（spec A16 冻结：答案键称「15 个」技能目录、现场 16 个，见 `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json:94`），**不是残留依赖**，故不进本条 0 命中的范围 | 全仓搜残留引用（排除 `docs/**`、`output/**`、`data/docgen/models/rules/**/eval/**`） | 0 命中；`package.json` 的 `doc:rename` / `doc:migrate` 不再指向 `scripts/docs-placement` | `rg -n "docs-placement" --glob '!docs/**' --glob '!output/**' --glob '!data/docgen/models/rules/**/eval/**'` → 0（`rg` 默认遵守 `.gitignore`，`.session/` / `.superpowers/` / `tmp/` / `output/` 天然不扫）；`rg -n "scripts/docs-placement" package.json` → 0 |
| TC-E-03 | B | Q-3 / K-9 | B2 完成 | 查第二份 model | `docs-placement.testcase.json` 与主 model 同批删除；若保留，spec 必须写明理由 | `Test-Path data/docgen/models/skills/docs-placement.testcase.json` → False，或 spec 内有保留理由行 |
| TC-E-04 | P | Q-2 / V-6 / B3 | B3 完成 | 两目录存在性 + 配置清理 | `docs/after`、`docs/superpowers/retro` 均 `False`；`.dev-workflow.json` 的 `historyPrefixes` 不再含这两项 | 两个 `Test-Path` → False；`rg -n "docs/after/\|superpowers/retro/" .dev-workflow.json` → 0 |
| TC-E-05 | N | Q-2 / B3 | B3 完成（删除前 `docs/after` 有 22 篇，见 §2 事实 19） | 核删除结果与残留引用（**不额外要求提交信息措辞**） | `docs/after` 目录与其中文件全部不存在；`docs/superpowers/retro` 不存在；非 docs 路径 0 处引用 `docs/after/` | `(Get-ChildItem docs/after -ErrorAction SilentlyContinue).Count` → 0 / 路径不存在；`rg -n "docs/after" --glob '!docs/**'` → 0 |
| TC-E-06 | P | Q-5 / V-5 / B4 | B4 完成 | 目录 + 三处依赖清单（`manifest.json` / `prd-to-specs.json` / `dev-workflow.json`） | `skills/prd-to-specs` 不存在；`manifest.json` 无该条；`skilldependencies/prd-to-specs.json` 不存在；`skilldependencies/dev-workflow.json` 无 `prd-to-specs` 残留 | `Test-Path skills/prd-to-specs` → False；`rg -n "prd-to-specs" skilldependencies/manifest.json` → 0；`Test-Path skilldependencies/prd-to-specs.json` → False；`rg -n "prd-to-specs" skilldependencies/dev-workflow.json` → 0 |
| TC-E-07 | N | Q-5 / V-4 / B4 | B4 完成 | 跑技能体检 | 0 findings（断依赖会在这里报出来，例如 `validate.test.mjs` 仍指向旧技能） | `scs check skills --root . --manifest skilldependencies/manifest.json` → 输出含 `0 findings`，`$LASTEXITCODE` 0 |
| TC-E-08 | P | Q-10 / V-9 / B7 | B7 完成 | 文件存在性 | `docs/prd/docgen-index.md` 为 `False` | `Test-Path docs/prd/docgen-index.md` → False |
| TC-E-09 | P | Q-10 / B7 | B7 完成（目标路径为 **B1 后路径** `docs/prd/20261112134234-rule-skill-generation-pause/index.md`；B1 前是同名单文件 `…-pause.md`，B1 会把它转成该目录） | 内容迁移核对 | pause PRD 内含 D19 原文与 P3 / P4 状态（「暂停」）；不再把 docgen-index 当单一源 | `rg -n "rule / skill 文件生成恢复" docs/prd/20261112134234-rule-skill-generation-pause/index.md` → 命中；`rg -n "先暂停 rule / skill 文件生成" docs/prd/20261112134234-rule-skill-generation-pause/index.md` → 命中；`rg -n "docgen-index" docs/prd/20261112134234-rule-skill-generation-pause/index.md` → 0 |
| TC-E-10 | N | Q-10 / B7 | 迁移**未做**（负例夹具）；目标为 **B1 后路径** `docs/prd/20261112134234-rule-skill-generation-pause/index.md`（若 B1 尚未做，则取同名单文件 `…-pause.md`，判据同义） | 直接删 `docgen-index.md`，看 pause PRD | pause PRD 第 5 行仍写「单一源：`docs/prd/docgen-index.md`」，形成死链 → 判红，必须先把 D19 + P3/P4 搬进 pause PRD 再删 | `rg -n "docgen-index" docs/prd/20261112134234-rule-skill-generation-pause/index.md` 有命中 → 不合格 |
| TC-E-11 | B | Q-10 / B7 | B7 完成 | 查备份目录 | `docs/bak` 下无 `docgen-index` 副本（D1–D18 / N1–N8 只留 git 历史） | `Get-ChildItem docs/bak -Recurse -Filter '*docgen-index*'` → 0 条 |
| TC-E-12 | P | Q-9 / B6 | B6 完成 | 旧 command 与新技能触发面 | `$env:USERPROFILE\.trae-cn\commands\write-spec-testcase-plan.md` 不存在；新技能 description 能被「先写 testcase 再写 spec」独立触发 | `Test-Path "$env:USERPROFILE\.trae-cn\commands\write-spec-testcase-plan.md"` → False；`rg -n "先写 testcase 再写 spec" skills/designing-testcase-first/SKILL.md` → 命中 |
| TC-E-13 | B | Q-11 | B0 开工前先记录基线：`$base = git rev-parse HEAD`。**该 `$base` 定义 = B0 开工前 HEAD，与 spec §6 V-12 用的是同一个 SHA**，把该 SHA 写进该任务 `docs/devworkflows/<任务目录>/gate-record.md`；判据执行前若本次新增文件仍是未跟踪状态（`git diff` 不列 untracked），先 `git add -N <路径>` 使其以 `A` 出现 | 用记下的 `$base` 核对历史零改写 | `docs/superpowers/specs`、`plans`、`handoffs` 的**内容**无改动（只允许新增本次文件，另加下面那一条受控例外）；已完成 handoff 未被加「完成态」 | `git diff --name-status $base -- docs/superpowers/specs docs/superpowers/plans docs/handoffs` → 除受控例外外，列出的只能是本次新增文件（状态 `A`），**任何既存文件不得出现 `M` / `D` / `R`**。**受控例外（唯一，依据 spec A15）**：`docs/superpowers/plans/current.json` 允许一条 `M`，且 `git diff $base -- docs/superpowers/plans/current.json` 逐 hunk 只含 `prd` 两个字段变化（`rule-eval-flat-layout` 进行中、`agent-card-prose-elimination` 已完成）；`rg -n "status: done" docs/handoffs` → 0 新增 |
| TC-E-14 | B | Q-8 / B5 | B5 完成 | 防重复建技能 | `skills/writing-handoffs/` **不存在**；`manifest.json` 无 `writing-handoffs` | `Test-Path skills/writing-handoffs` → False；`rg -n "writing-handoffs" skilldependencies/manifest.json` → 0 |
| TC-E-15 | P | Q-2 / B3 / V-7 | B3 完成（after / retro 已删、配置已改） | 跑 B3 出口门禁 | 全量 check 通过 | `(npm run check) \| Select-Object -Last 1` → 含 `check 全部通过`；`$LASTEXITCODE` → 0 |
| TC-E-16 | P | Q-10 / B7 / V-7 | B7 完成（docgen-index 已删、D19 已迁） | 跑 B7 出口门禁 | 全量 check 通过（不含因 pause PRD 死链导致的失败） | `(npm run check) \| Select-Object -Last 1` → 含 `check 全部通过`；`$LASTEXITCODE` → 0 |

### 3.5 F 组 —— `designing-testcase-first` 三档与纠偏（Q-6 / Q-7 / Q-14 / Q-17 / V-4 / B4）

| 编号 | 型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-F-01 | P | Q-6 / Q-17 / B4 | B4 完成 | 查五件套 | `SKILL.md` + `references/tiers.md` + `references/spec-patch.md` + `assets/spec-template.md` + `assets/revision-log.md` 全在 | 五个 `Test-Path` 全 True |
| TC-F-02 | N | Q-6 / V-4 / B4 | B4 完成 | 看 description 是否只写触发 | description 只写「何时用 / 不用」，不总结流程步骤；体检 0 findings | `scs check skills --root . --manifest skilldependencies/manifest.json` → `0 findings`；description 内不出现「第 1 步」「然后」「共 N 步」 |
| TC-F-03 | P | Q-6 / Q-17 | B4 完成 | 逐词核 description 的触发与边界 | 含三个触发语（「按测试左移做设计」「先写 testcase 再写 spec」「走三档设计流程」）与四个 `Do not use`（writing-prd / superpowers brainstorming+writing-plans / parliament / 代码实现） | 每个短语 `rg -n` 均命中（合计 ≥ 7 处命中） |
| TC-F-04 | B | Q-14 | B4 完成 | 用 5 个样态分别定级（表驱动）：① 同时改 `src/docgen` + `scripts` + `skills` + `data/docgen/models`；② 改 `schema.ts` / `cli-inventory.json` / `manifest.json` / `doc-placement.json`；③ 改 `data/docgen/models/**` 或需迁 `docs/**`、`output/**`；④ 改 agent 权限 / 安全 / 并发；⑤ 用户显式要求 | 五个样态全部定级为「全量」，默认 N=3 | `references/tiers.md` 的五行触发与 PRD:126 逐条对应；每个样态都能指到具体触发编号 |
| TC-F-05 | B | Q-14 | B4 完成 | 造「单模块、有可测行为、不动公共契约与数据模型」的样态 | 定级为「标准」，N=2（默认档） | `tiers.md` 含「默认档」；样态判定落在标准行 |
| TC-F-06 | B | Q-14 | B4 完成 | 造「单文件 / 单文档 / 单技能正文，无接口无数据无测试变更」的样态 | 定级为「轻量」，N=1 | `tiers.md` 含「单文件 / 单文档 / 单技能正文」；输出 N=1 |
| TC-F-07 | B | Q-14 | B4 完成 | 造一个「说不清是标准还是全量」的样态 | 按上一档取「全量」（标准 → 全量），不得取标准 | `tiers.md` 含「拿不准按上一档」；判定结果 = 全量 |
| TC-F-08 | N | Q-14 | 已在全量档执行到一半 | 中途发现隐藏复杂度后，试图把档位从全量改为标准 | 降级请求被拒；档位只升不降，已产生的产物按全量判据放行 | `tiers.md` 含「只能升级、不能降级」；被拒的降级有记录（落该次评审账 `.session/reviews/<那次>/`） |
| TC-F-09 | P | Q-17 | 全量档一次完整跑完 | 查四产物 | testcase + spec + plan + delivery-audit 全在；testcase P0/P1=0、spec P0/P1=0、plan 审计 P0/P1=0 | 四份文件存在；三处 P0/P1 计数均为 0；缺 delivery-audit 即不放行 |
| TC-F-10 | N | Q-17 | 标准档 | 只做 plan，不写「审计 1 轮」记录 | 不放行（标准档要求 N=2 且审计 1 轮） | plan 旁无审计记录（`.session/reviews/<那次>/` 或 `docs/reports/**`）→ 判不放行 |
| TC-F-11 | B | Q-17 | 轻量档 | 产物里存在 1 条 P1 | 仍可放行：无 P0 即可，但 P1 必须逐条记录 | 放行结论存在；P1 逐条有记录行；无 P0 |
| TC-F-12 | P | Q-7 | spec 被评出 1 条 P0 | 执行纠偏 | 退回 brainstorming 重做；仍是**同一文件**（不新建 `-v2`、不改名） | `git status` 无新 `*-v2*.md`；spec 头部有「退回重做」记录 |
| TC-F-13 | P | Q-7 | spec 被评出 P1 / P2 | 执行原地补丁 | 在原文件打补丁，逐条写进「修订记录」节（形态同 `assets/revision-log.md`） | `rg -n "修订记录" <spec>` 命中；每条 P1/P2 都有对应行 |
| TC-F-14 | N | Q-7 | 任一纠偏场景 | 用「新建 `*-v2.md` 并存两份」代替原地补丁 | 判不合格（同一 spec 文件是硬约束） | 出现 `*-v2.md` 或旧文件被另存 → 失败 |
| TC-F-15 | B | Q-14 | 一次实际定级（例：本文件为全量） | 查定级写了哪几处、N 值是否与档位匹配 | testcase 头部与 spec 头部**都**有档位与 N 值，且两处一致：全量 → N=3、标准 → N=2、轻量 → N=1（不得出现「全量 + N=2」这类错配） | 两文件头部都能 `rg -n "全量\|标准\|轻量"` 命中；两处档位文本相同，且 N 值与档位对应 |

### 3.6 G 组 —— `writing-research`（Q-8 / Q-12 / V-10 / B5）

| 编号 | 型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-G-01 | P | Q-12 / V-10 / B5 | B5 完成 | 三件存在性 | `skills/writing-research/SKILL.md`、`assets/research-template.md`、`references/section-guide.md` 全 True | 三个 `Test-Path` 全 True |
| TC-G-02 | P | Q-12 | 用模板产出一份研究稿 | 核头部八栏 | 状态 / 创建 / 来源 / 落点 / 适用范围 / 回答目标 / 数字取数命令 / 查无记录 八栏逐栏非空 | 八栏逐行 grep 均非空；缺一栏即失败 |
| TC-G-03 | B | Q-12 | 研究稿既无统计数字、也没做检索 | 看两栏怎写 | 数字栏写 `不适用（本课题无统计数字）`；查无记录栏写 `不适用（未做检索）` — 允许「不适用」，但不允许留空 | 两栏都命中 `不适用` 且括号内理由非空 |
| TC-G-04 | N | Q-12 | 同 TC-G-03 场景 | 数字栏留空 / 只写「无」/ 只写「—」 | 不合格 | 数字栏为空或非「不适用（…）」形态 → 失败 |
| TC-G-05 | N | Q-12 | 研究稿做了检索且 0 条 | 查无记录栏只写「没找到」 | 不合格：必须给「范围 + 方式 + 结果」三件 | 该栏需同时含检索范围、检索式 / 命令、`0 条`；缺一即失败 |
| TC-G-06 | P | Q-12 | 用模板产出一份研究稿 | 核节序与结论先行 | 头部八栏 + §1 结论 + §2 问题与背景 + §3 证据与对比 + §4 方案与取舍 + §5 未决与假设 + 附录 A 证据账；结论在前；推断标「推断」 | 节标题齐全且顺序一致；§1 出现在 §2 之前；推断句带「推断」 |
| TC-G-07 | N | Q-12 | 同上 | 把结论挪到 §2 之后、先用两页铺背景 | 不合格（结论先行是硬规则） | §1 标题下无结论、结论散在 §2 之后 → 失败 |
| TC-G-08 | B | Q-12 | 研究稿结论尚未落到 rules / skills / specs | 看状态栏与结论表述 | 状态不得写「已生效规范」；可执行结论必须标 `未落地` | 状态栏 ≠「已生效规范」；未落地结论带 `未落地` 字样 |
| TC-G-09 | P | Q-12 | B5 完成 | 看 `SKILL.md` 是否只留指针 | 只指模板与判据（模板 → `assets/research-template.md`；判据 → `references/section-guide.md`），不内联模板骨架 | `SKILL.md` 内无「## 头部八栏」这类模板骨架标题；两条指针都在 |
| TC-G-10 | P | Q-8 / Q-12 / B5 | B5 完成 | 依赖登记与体检 | `skilldependencies/writing-research.json` 存在；`manifest.json` 增加 `writing-research`；体检 0 findings | 文件存在；`rg -n "writing-research" skilldependencies/manifest.json` 命中；`scs check skills` → `0 findings` |

### 3.7 H 组 —— `writing-prd` 的 demo 归档与设计期边界（Q-15 / Q-16 / V-11 / B8）

| 编号 | 型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-H-01 | P | Q-15 / V-11 / B8 | B8 完成 | 两处核对 | `skills/writing-prd/SKILL.md` 有「写 `demo-code.md` 并在 index 附录 A 引用」的步骤；本 PRD 的 `demo-code.md` 存在 | `rg -n "demo-code.md" skills/writing-prd/SKILL.md` 命中；`Test-Path docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md` → True |
| TC-H-02 | P | Q-15 | 同上 | 核 demo-code.md 的五份内容 | 含 `doc.ts`、`doc.test.ts`、`program.ts`、`registry.ts` 与本仓 `doc-placement.json` 五块，且头部声明「参考件，不是实现」 | 五个标题齐全；首段含「参考件」与「不是实现」 |
| TC-H-03 | P | Q-15 | 同上 | 核 `index.md` 附录 A 的链接 | 附录 A 指向 `demo-code.md`（相对链接可点） | `rg -n "\[demo-code.md\]\(demo-code.md\)" docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md` 命中 |
| TC-H-04 | N | Q-16 | 设计阶段（B0 / B5 开工前） | 查是否出现实现文件 | `skills/writing-research/` 下无正文；scs 仓无本次新增的 `src/commands/doc.ts` 未提交改动 | `Test-Path skills/writing-research/SKILL.md` → False（开工前）；scs 仓 `git status` 无 `doc.ts` |
| TC-H-05 | B | Q-15 | 一份**没有** demo 代码的新 PRD | 核附录 A | 附录 A 写「不适用」，不得留空、不得删节（节结构固定） | 附录 A 标题存在且正文含 `不适用` |
| TC-H-06 | N | Q-16 | B0 开工前 | 把 `demo-code.md` 的代码直接复制进 `d:\Seed\skill-common-script` 并作为实现提交 | 违反设计期边界，须回滚（demo 只作参考，B0 才落盘） | 提交时间早于 B0 起点 → 判越界；回滚动作在评审账里有记录 |
| TC-H-07 | P | Q-15 / B8 / V-4 | B8 完成 | 跑 B8 出口体检 | 0 findings（新技能形态、`writing-prd` 单一来源、依赖清单都过） | `scs check skills --root . --manifest skilldependencies/manifest.json` → `0 findings`，`$LASTEXITCODE` 0 |

### 3.8 I 组 —— 验证分级与命令落点（Q-18 / K-1）

| 编号 | 型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-I-01 | P | Q-18 / V-8 | 改动类型 = 纯文档（PRD / research / handoff 文本） | 只跑 `npm run doc:name` | 输出含「命名检查通过」；不要求跑全量 | `npm run doc:name` 的 stdout `-match '命名检查通过'` |
| TC-I-02 | P | Q-18 | 改动类型 = 技能 / 脚本 / 代码 | 跑 `npm run check:quick`（或 `scs check skills`） | 通过；不要求全量 | `$LASTEXITCODE` → 0；输出无 findings |
| TC-I-03 | P | Q-18 / V-7 | 提交 / 交付前 | 跑 `npm run check` | 末行 `check 全部通过` | `(npm run check) \| Select-Object -Last 1` → 含 `check 全部通过` |
| TC-I-04 | N | Q-18 | 改动含技能正文（非纯文档） | 只跑 `doc:name` 就提交 | 不合格（技能改动必须 `check:quick`） | 提交前无 `check:quick` / `scs check skills` 的运行记录（记录落该任务 `docs/devworkflows/<任务目录>/gate-record.md`）→ 失败 |
| TC-I-05 | B | Q-18 / Q-1 | 改动是「纯文档」但动了 `docs/prd` 目录结构（新增 / 迁移目录） | 只跑 `doc:name` | 不够：结构变更还必须 `scs doc tree --dir docs/prd --require-index` exit 0 | 两条都跑且都通过；只跑一条 → 失败 |
| TC-I-06 | P | Q-18 / K-1 | B2 完成（`scripts/docs-placement/` 已删） | 读 `package.json` 的 `doc:name`，再实跑 `npm run doc:name` | 该命令的语义是「用 scs 做 name 校验、目标 `docs`」：可直接调 `scs doc name --check docs`，也可经 `scs` 包装的同义命令；不得再引用已删脚本；实跑通过 | `rg -n '"doc:name"' package.json` 命中的行：含 `doc name`（或 `scs` 包装入口）且含 `--check docs`，且不含 `scripts/docs-placement`；`npm run doc:name` exit 0 且输出含「命名检查通过」 |

### 3.9 J 组 —— B0 四条门禁（Q-13）

| 编号 | 型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-J-01 | P | Q-13 / B0 | scs 仓已实现 `doc` 命令 | 依次跑 `npm run typecheck`、`npx vitest run src/commands/doc.test.ts`、`npm run build`、`scs doc --help` | 四条全过；`doc.test.ts` 的 5 条用例（init / new dir-index / tree 抓缺 index / migrate 单文件转目录 / new 拒绝中文）全绿（该文件用 vitest，不用 `node --test`） | 四条命令 `$LASTEXITCODE` 全 0；vitest 输出含 `5 passed`（或 `Tests  5 passed`） |
| TC-J-02 | N | Q-13 / B0 | 同上 | 跳过测试，只用 `--help` 通过就宣布 B0 完成 | 不算完成（四条少一条即不验收） | 交付账（`gate-record.md`）里缺测试证据 → 失败 |
| TC-J-03 | B | Q-13 / K-3 / K-11 | 同上 | 查 `src/registry.ts` 的 META | 六条 META 齐，各含 `returns` / `exitCodes` / `examples` / `sideEffects` | 六个 key 全在；缺任一条 → 与 `--help` 不一致，判红 |
| TC-J-04 | P | Q-13 / B0 | 夹具仓 `$f` + 已 build | B0 出口冒烟：`scs doc init --root $f`、`scs doc name --check docs --root $f`、`scs doc new --dir docs/prd --topic smoke --root $f`、`scs doc tree --dir docs/prd --require-index --root $f` 四条连跑 | 四条都可跑且不崩（`init` / `new` 为 0；`name` / `tree` 为 0 或 1），无异常栈 | 四个 `$LASTEXITCODE` ∈ {0,1}；stderr 不含 `at Object.<anonymous>`；`new` 出的目录含 `index.md` |

---

## 4 覆盖总表

### 4.1 Q-1 … Q-18

| 需求 | 用例 |
|---|---|
| Q-1 | TC-A-06 / TC-A-11 / TC-A-15 / TC-A-16 / TC-A-17 / TC-A-18 / TC-A-24 / TC-A-25 / TC-A-26 / TC-A-29 / TC-A-31 / TC-A-32 / TC-D-01 / TC-D-02 / TC-D-03 / TC-D-04 / TC-D-05 / TC-I-05 |
| Q-2 | TC-E-04 / TC-E-05 / TC-E-15 |
| Q-3 | TC-A-01 / TC-A-05 / TC-A-06 / TC-A-07 / TC-A-08 / TC-A-09 / TC-A-10 / TC-A-11 / TC-A-12 / TC-A-13 / TC-A-14 / TC-A-15 / TC-A-16 / TC-A-17 / TC-A-18 / TC-A-19 / TC-A-20 / TC-A-21 / TC-A-22 / TC-A-23 / TC-A-27 / TC-A-29 / TC-A-30 / TC-A-31 / TC-A-32 / TC-A-33 / TC-A-34 / TC-A-35 / TC-A-36 / TC-C-01 / TC-C-05 / TC-E-01 / TC-E-02 / TC-E-03 |
| Q-4 | TC-A-02 / TC-A-03 / TC-A-04 / TC-A-05 / TC-A-28 / TC-A-37 / TC-C-01 / TC-C-02 / TC-C-03 / TC-C-04 / TC-C-05 |
| Q-5 | TC-D-05 / TC-E-06 / TC-E-07 / TC-F-01 |
| Q-6 | TC-F-01 / TC-F-02 / TC-F-03 |
| Q-7 | TC-F-12 / TC-F-13 / TC-F-14 |
| Q-8 | TC-E-14 / TC-G-01 / TC-G-10 |
| Q-9 | TC-E-12 |
| Q-10 | TC-E-08 / TC-E-09 / TC-E-10 / TC-E-11 / TC-E-16 |
| Q-11 | TC-E-13 |
| Q-12 | TC-G-01 / TC-G-02 / TC-G-03 / TC-G-04 / TC-G-05 / TC-G-06 / TC-G-07 / TC-G-08 / TC-G-09 / TC-G-10 / TC-A-37 |
| Q-13 | TC-C-05 / TC-J-01 / TC-J-02 / TC-J-03 / TC-J-04 |
| Q-14 | TC-F-04 / TC-F-05 / TC-F-06 / TC-F-07 / TC-F-08 / TC-F-15 |
| Q-15 | TC-H-01 / TC-H-02 / TC-H-03 / TC-H-05 / TC-H-07 |
| Q-16 | TC-H-04 / TC-H-06 |
| Q-17 | TC-F-01 / TC-F-03 / TC-F-09 / TC-F-10 / TC-F-11 |
| Q-18 | TC-I-01 / TC-I-02 / TC-I-03 / TC-I-04 / TC-I-05 / TC-I-06 |

### 4.2 V-1 … V-11（PRD §5）

| 判据 | 用例 | 对应机判 |
|---|---|---|
| V-1 | TC-D-01、TC-D-02、TC-A-15、TC-A-16、TC-A-18 | `scs doc tree --dir docs/prd --require-index` → exit 0 |
| V-2 | TC-E-01 | 三处 `Test-Path` 全 False |
| V-3 | TC-A-01 | `scs doc --help` 含六名 |
| V-4 | TC-F-01、TC-F-02、TC-E-07、TC-H-07 | 目录结构 + `scs check skills` 0 findings |
| V-5 | TC-E-06 | `Test-Path skills/prd-to-specs` → False |
| V-6 | TC-E-04 | 两目录 `Test-Path` 全 False |
| V-7 | TC-I-03、TC-E-15、TC-E-16 | `npm run check` 末行 `check 全部通过` |
| V-8 | TC-I-01 | `npm run doc:name` 输出含「命名检查通过」 |
| V-9 | TC-E-08 | `Test-Path docs/prd/docgen-index.md` → False |
| V-10 | TC-G-01 | 三件文件全 True |
| V-11 | TC-H-01、TC-H-02、TC-H-03 | writing-prd 含归档步骤 + demo-code.md 存在 + 附录 A 引用 |

### 4.3 B0 … B8（PRD §4）

| 批次 | 出口判据 | 用例 |
|---|---|---|
| B0 | `scs doc init/name/new/tree` 可跑 + build 通过 + 四条门禁 | TC-A-01、TC-A-02、TC-A-11、TC-C-01、TC-C-05、TC-J-01、TC-J-02、TC-J-03、TC-J-04 |
| B1 | `scs doc tree --dir docs/prd --require-index` exit 0 | TC-A-24、TC-A-25、TC-A-26、TC-A-32、TC-A-34、TC-A-36、TC-A-37、TC-D-02、TC-D-03、TC-D-05 |
| B2 | `npm run check` 通过（删技能 / 脚本 / model，改 package.json、check-all、inventory） | TC-E-01、TC-E-02、TC-E-03、TC-C-05、TC-I-03、TC-I-06 |
| B3 | `npm run check` 通过（删 after / retro，改 `.dev-workflow.json`、README） | TC-E-04、TC-E-05、TC-E-15 |
| B4 | `scs check skills` 0 findings（新技能 + 删 prd-to-specs + 改依赖与指南） | TC-F-01、TC-F-02、TC-F-03、TC-F-04、TC-F-05、TC-F-06、TC-F-07、TC-F-08、TC-F-09、TC-F-10、TC-F-11、TC-F-12、TC-F-13、TC-F-14、TC-F-15、TC-E-06、TC-E-07 |
| B5 | `scs check skills` 0 findings（新建 writing-research） | TC-G-01、TC-G-02、TC-G-03、TC-G-04、TC-G-05、TC-G-06、TC-G-07、TC-G-08、TC-G-09、TC-G-10、TC-E-14 |
| B6 | 文件不存在；新技能可独立触发 | TC-E-12 |
| B7 | `Test-Path docs/prd/docgen-index.md` → False；`npm run check` 通过 | TC-E-08、TC-E-09、TC-E-10、TC-E-11、TC-E-16、TC-D-01（「根层 0 个 `.md`」在 B7 后才成立，故归此批） |
| B8 | `scs check skills` 0 findings；`writing-prd/SKILL.md` 含归档步骤 | TC-H-01、TC-H-02、TC-H-03、TC-H-05、TC-H-07 |

---

## 5 待确认（PRD 歧义，本席不改结论，只登记）

| # | 歧义 | 冲突点（两边原文） | 影响用例 | 建议处置 |
|---|---|---|---|---|
| X-1 | `docs/research` 到底是目录+index 还是单文件 | PRD:110 配置为 `dir-index` + `index.md`；PRD:173-182 的研究稿形态是单篇（头部八栏 + 五节 + 附录） | TC-C-05、TC-A-33、TC-A-37、G 组 | spec 必须二选一并同步改配置与本文件；不选则 G 组与 A-33 判据无落点。A-33 只判 `file` 布局的 specs，**不再引用 K-7**；A-37 用于固化「当前按 dir-index 收」的行为，配置一改即红 |
| X-2 | Q-2「直接删除 `docs/after`」与「不改写已归档历史」的边界 | PRD:17 裁「直接删除」；PRD:76 非目标只列 specs / plans / handoffs，未列 after | TC-E-04、TC-E-05、TC-E-13 | 请用户在 spec 里确认：after 的 22 篇（§2 事实 19）随目录删除，仅留 git 历史 |
| X-3 | `npm run doc:name` 的新落点 | PRD:270 要求该命令继续可用；PRD:66 要删 `scripts/docs-placement/`，而 `package.json:22` 正指向它 | TC-I-01、TC-I-06、TC-C-05 | spec 给出新命令原文（K-1） |
| X-4 | 门禁接线位置 | PRD:88 只说「接进 `npm run check`」；`check-all.mjs` 未调用 `doc:name` / 树校验（§2 事实 28） | TC-D-02、TC-I-05 | spec 给固定插入点与失败文案（K-8） |
| X-5 | `docs-placement.testcase.json` 去留 | PRD:279 只点名 `docs-placement.json`；本仓实有两份 model（§2 事实 29） | TC-E-03 | spec 明确两份同删（K-9） |
| X-6 | B8 是「新增」还是「核验已有」 | PRD:247 写需「增加一步」；`skills/writing-prd/SKILL.md:38` 已有该步（§2 事实 26） | TC-H-01 | spec 说明当前已含，B8 只需核验 + 补 section-guide 判据 |
| X-7 | `writing-prd` / `spec-testcase-gate` / `dev-workflow` 的边界句改写口径 | PRD:232 点名三处 SKILL.md 的 `:3`；三处都写「走 prd-to-specs / docs-placement」 | TC-E-02、TC-F-03 | spec 给统一替换句（改指向 `designing-testcase-first` / `scs doc`） |
| X-8 | `docs/prd` 迁移范围是否含 18 个存量单文件 | PRD:87 只给一个例子，未列完整清单（§2 事实 16） | TC-A-24、TC-A-25、TC-D-01 | spec 附迁移清单（18 条；`docgen-index.md` 走删除不是迁移） |
| X-9 | `scs doc tree --require-index` 是否也应覆盖 `docs/devworkflows`（`dir-fixed`） | PRD:88 只写 `--dir docs/prd`；V-1 也只判 prd | TC-A-17、TC-A-31 | spec 明确门禁只挂 prd，避免误红 |
| X-10 | `migrate` 遇「目录名含中文 / 空格 / 下划线」的目录时，`skipped.why` 的稳定文案 | DEMO:334 写 `需人工起名：含中文 / 空格 / 下划线`；PRD 未提此分支 | TC-A-36 | spec 固定该文案，或把本用例判据降为「只判目录未被改名」 |

---

## 6 计数与自检

> 取数命令（审核方复跑）：`(Select-String -Path docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-testcase.md -Pattern '^\| TC-[A-J]-\d+ \| ([PNB]) \|' -AllMatches).Matches | ForEach-Object { $_.Groups[1].Value } | Group-Object -NoElement`

| 项 | 值 | 分组明细 | 复核方式 |
|---|---|---|---|
| 用例总数 | **105** | A 37 / C 5 / D 5 / E 16 / F 15 / G 10 / H 7 / I 6 / J 4 | 上面取数命令的 `Count` 合计 → 105 |
| 正例（P） | **43** | A 13 / C 1 / D 1 / E 8 / F 5 / G 5 / H 4 / I 4 / J 2 | 取数命令按 `P` 分组 → 43 |
| 负例（N） | **30** | A 12 / C 2 / D 1 / E 4 / F 4 / G 3 / H 2 / I 1 / J 1 | 取数命令按 `N` 分组 → 30 |
| 边界（B） | **32** | A 12 / C 2 / D 3 / E 4 / F 6 / G 2 / H 1 / I 1 / J 1 | 取数命令按 `B` 分组 → 32 |
| 负例 + 边界 ≥ 正例 | 62 ≥ 43（成立） | — | PRD:158 的硬要求 |
| 五要素齐全 | 105/105 | 每行都有 覆盖 / 前置 / 步骤 / 预期 / 判据 | 抽查每行 7 列 |
| 每条带需求编号 | 105/105 | 「覆盖」列首项均为 Q-xx（部分行含 V / B / K 编号） | 逐行核 |
| 覆盖 Q-1…Q-18 | 18/18 | §4.1 | 每行非空 |
| 覆盖 V-1…V-11 | 11/11 | §4.2 | 每行非空 |
| 覆盖 B0…B8 | 9/9 | §4.3 | 每行非空 |
| 新增 finding / task 分支覆盖 | loose / stamp / dir-fixed / dir / file / file-to-dir / skipped×3 全有 | K-3 包络（`code` 字符串 + `data`）+ K-11 字段名 | 见 TC-A-29 / A-30 / A-31 / A-32 / A-33 / A-34 / A-36 / A-24 |

---

## 7 本席清单自查（每条给 PRD / DEMO 原文摘句，均为连续子串、无省略号）

| # | 条目 | 原文摘句（依据） | 判定 |
|---|---|---|---|
| 1 | 输入空间核对 | 输入面 = 六子命令 + 配置规则：`index.md:96` 原文 `\| `scs doc init` \| 生成默认 `doc-placement.json` \|`；`index.md:110` 原文 `{ "dir": "docs/prd", "stamp": "datetime14", "layout": "dir-index", "index": "index.md" },` | hit（依据本轮换为 PRD:96 + PRD:110） |
| 2 | 状态与转移核对 | 批次 / 档位两套转移都有判据：`index.md:150` 原文 `testcase P0/P1=0；spec P0/P1=0；plan 审计 P0/P1=0`；`index.md:130` 原文 `中途发现隐藏复杂度只能升级、不能降级；拿不准时按上一档（标准 → 全量）` | hit（依据本轮换为 PRD:150 + PRD:130） |
| 3 | 失败面核对 | 失败面逐条列：`index.md:120` 原文 `显式 `--config` 不存在 → exit 2`；`demo-code.md:288` 原文 `仓库内有 ${same.length} 个同名文件，按文件名匹配会改错引用` | hit |
| 4 | 判据来源核对 | 每条判据可追到 PRD §5 或 DEMO 实现：`index.md:280` 原文 `scs doc --help` 含 `init`、`name`、`new`、`tree`、`rename`、`migrate`；`demo-code.md:397` 原文 `console.log(jsonEnvelope(result.code, result.result ?? { out: result.out, err: result.err }, result.err));`（K-3 的 `--json` 契约即由此对齐） | hit（依据本轮补入 jsonEnvelope 调用点） |
| 5 | 确定性核对 | 同输入同结论，时间戳只由文件系统时刻决定：`demo-code.md:81` 原文 `const st = statSync(abs);`；`demo-code.md:82` 原文 `return st.birthtimeMs > 0 ? new Date(st.birthtimeMs) : new Date(st.ctimeMs);`（TC-A-13 另用天级戳，不依赖同秒） | hit（依据本轮换为 DEMO:81-82） |
| 6 | 回归资产核对 | 复用既有测试面：`demo-code.md:609` 原文 `it('new 按 dir-index 建目录 + index.md', () => {`；`demo-code.md:633` 原文 `it('new 拒绝中文主题名', () => {`（5 条 vitest 用例进 TC-J-01） | hit |
| 7 | 判别力核对 | 每条判据都能区分过 / 不过：`index.md:283` 原文 `Test-Path docs/after`、`Test-Path docs/superpowers/retro` 均为 `False`；`demo-code.md:174` 原文 `return { rel, kind: 'loose', expect: `${rule.dir}/<时间戳-主题>/${rule.index ?? rule.file ?? 'index.md'}` };`（TC-A-29 判 loose 而非「结果合理」） | hit（PRD:283 是 V-6 的**目标态**，非现状——现状见事实 18） |
| 8 | 盲点雷达核对 | 已登记 10 条待确认，覆盖 PRD 未定点：`index.md:232` 原文 `skilldependencies/{manifest.json,dev-workflow.json,prd-to-specs.json}`；`.dev-workflow.json:10` 原文 `"docs/superpowers/retro/", "docs/after/"` | hit（本轮同步事实 18：retro 仍有 1 个文件） |
| 9 | 覆盖账核对 | §4.1 / §4.2 / §4.3 三张表逐行指回用例编号，Q-1…Q-18（18 行）、V-1…V-11（11 行）、B0…B8（9 行）无空行 | hit |
| 10 | 出题分支覆盖核对 | 三档与纠偏都有正反例：`index.md:136` 原文 `轻量：testcase（SDET 核）→ 审 1 轮 → 技能补 spec → writing-plans（极小任务可内联）`；`index.md:138` 原文 `纠偏：P0（方向/范围错）退回 brainstorming 重做；P1/P2 原地补丁并写「修订记录」；始终同一 spec 文件`（TC-F-04…TC-F-14） | hit |

**自查结论**

- 交付物正文问题项：空 → **全过、无问题**。
- 交付物附录（§7 本席清单）问题项：空。10 行逐行依据均为「路径:行号 + 连续子串」并已对原文复对；其中**第 1 / 2 / 5 行的依据在本轮被替换**（原依据与结论不完全对应），第 4 行补入 `jsonEnvelope` 实现作 K-3 来源，第 7 / 8 行加了限定说明。故此处**不写「10 行全 hit」**，只声明「逐行依据可核、无空行」。
- 越界处置动作：0 项（§1 第 3 行已声明；无越权清单、无复算请求）。

---

## 8 给开发的建议（施工方读这一段就够）

1. **先 `dry-run` 再 `apply`**：B1 的 `scs doc migrate --dir docs/prd` 先跑 dry-run，把清单存到 `tmp/migrate-plan.txt`（该目录被 `.gitignore:29` 覆盖、不属于受控文档），逐条 `git diff` 复核后再 `--apply`；`skipRefFiles` 只保护对话 / 转录件，脚本类引用不在保护内（PRD:294 风险行的本意）。
2. **`package.json` 三个 script 与 scs 同批改**：`doc:name` / `doc:rename` / `doc:migrate` 现在都指向 `scripts/docs-placement/**`（`package.json:22-24`），B2 删目录时必须同批改指 `scs doc ...`，否则 Q-18 的「纯文档 `doc:name`」分级当场失去落点。
3. **门禁插入位置要固定且报错可复制**：建议接在 `scripts/check-all.mjs` 的生成前置门之后、测试段之前，失败时 stderr 直接给 `scs doc migrate --dir docs/prd` 与 `scs doc new --dir docs/prd --topic <kebab>` 两条修复命令。
4. **退出码不要混用 1 和 2**：CI 依赖 0 / 1 / 2 三分（K-2）。特别是「目录不存在」这类输入错在 `tree` 里是 `1`（finding `missing`），而「用法错」是 `2`——两者混了会让 TC-A-18 与 TC-A-27 互相打架。
5. **`generic` 只在文件名上判**：DEMO 的判定顺序是「先 `BAD_NAME_RE` 再带戳目录豁免」，所以带戳目录里的中文文件名仍会报 `generic`，而中文**目录名**不会被 `name`/`tree` 抓（只在 `migrate` 里进 `skipped` 需人工起名）。写夹具时别把违规名放错层（TC-A-07 / A-36）。
6. **`migrate` 的幂等性要实测**：`docs/handoffs` 是 `file` + `date` 布局，多数现状文件已合规（`judgeFile` 返回 null 时不生成任务），批量脚本要确认「跑第二遍 0 项」，否则会把已合规文件改成双戳（TC-A-33 / D-05）。
7. **`rename` 的同名冲突检测不能省**：回写按 basename 全文替换，仓内只要有同名文件就会改错（DEMO:288）。这不是防御性代码，是正确性前置（TC-A-23）。
8. **`migrate` 回写引用要覆盖「目录改名」这条路径**：`rewriteRefs` 在 `dir` / `file-to-dir` 两类任务里都按整段路径替换，务必验证 `userconversation.md` 与 `*-transcript.md` 未被改写（TC-A-34）；这条漏了会让对话记录被动过而没人发现。
9. **`DEFAULT_CONFIG` 的纪律要写进注释**：默认配置只许出现通用 `docs/*` 布局，本仓专有差异一律进 `doc-placement.json`（守 scs R11，TC-C-05）；这条一旦破，scs 变成「只服务本仓」的工具。
10. **三档定级不要写成形容词**：`references/tiers.md` 必须能逐条比对 PRD:126-128 的可指认触发（改哪个文件算触发②、改 `data/docgen/models/**` 算触发③），且档位与 N 值必须绑定（全量 3 / 标准 2 / 轻量 1，TC-F-04 / F-15）。

### spec 评审意见（第 1 轮）

> **评审对象**：`docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md`（第 1 轮初稿，485 行，下称「被审 spec」）。
> **评审方**：senior-sdet（本 testcase 编写者，与 spec 作者非同一实例）。**只提意见，不代写 spec、不改 spec**。
> **口径**：每条给「问题 / 证据（文件:行号）/ 建议」三件；级别只表本席判断，不裁决他人分歧。
> **结论**：**需修**（P0 3 / P1 9 / P2 7 = 19 条）。P0-1、P0-2 是「按本 spec 施工则批次出口必红」的范围漏，补同步行即可消除；P0-3 是本文与 TC 的口径冲突，需用户裁定。

#### 本段术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 硬断言 | 测试里把某个字符串或某个集合写成「必须恰好等于」的判定；被断言的实物一删一改，用例就红 |
| 绑定漏项 | spec 的「删除面 / 同步面」清单里少了一个必须同批改的文件，导致该批出口判据不可能通过 |
| 基线（评价基准） | 比较用的那个提交点；不写清是哪个提交，「0 变更」这类判据就无法复现 |
| 死链 | 文件还在、被引用的目标已不存在或已改名，点进去是空 |
| 生成器回滚 | 改了生成物没改生成脚本，下次重新生成会把改动写回去 |
| 判据可达 | 用例的判据在实现完成后确实可能变绿；永远红的判据等于不可判定 |
| 冻结件 | 明确决定「本轮不改」的文件（本例：eval 答案键快照） |
| 承接表 | spec 里把每条需求映射到用例编号的表，用来证明「需求没有漏接」 |

#### P0（阻断：按本 spec 施工，批次出口判据不可能转绿）

**P0-1｜B3 删 `docs/after/` 会击穿一个现存测试，B3 出口必红**
- 问题：B3 的删除面只写了两处同步（`.dev-workflow.json`、README），但仓内有一个测试**直接读取**将被删除的文件：`src/observation-check/test/baseline.test.ts` 把 `docs/after/20261026164718-agent-card-composition-exploration.md` 写成常量，并在 F04 里断言其内容含某个 PRD 指针。`npm run check` 的 ② 段 glob 含 `**/*.test.ts`，目录一删该用例即 ENOENT，`check 全部通过` 不成立 → B3 出口（TC-E-15）与 V-7 同时不可达。
- 证据：被审 spec:409（B3 行只列 `.dev-workflow.json:10`、`README.md` 的 after 段）；`scripts/check-all.mjs:194`（`--test … '**/*.test.ts'`）；`src/observation-check/test/baseline.test.ts:12`（`EXPLORATION` 指向 `docs/after/...`）、同文件 `:48-51`（F04 断言）。
- 建议：B3 同步面补一行「删 `baseline.test.ts` 的 F04 用例与 `EXPLORATION` 常量（只删用例、保留文件，避免动 `data/ts-baseline.json` 的 src 测试文件计数）」；B3 出口补「② 段 `# tests` 数与 `data/ts-baseline.json` 一致」。补充：A2 把 `docs/after/**` 列入跳过区，恰好让 B1 不动这个文件（`:51` 的旧路径断言在 B1 仍成立），但 B3 必红——两批要分开写。

**P0-2｜B4 删 `prd-to-specs` 会击穿两处「依赖集合恰为 …」的硬断言，B4 出口必红**
- 问题：§11.3.5 的同步面列了 manifest / `dev-workflow.json` / README / 三处边界句 / guide，但仓内有两处测试把 dev-workflow 的依赖集合写成**恰好等于** `['parliament','prd-to-specs']`。删技能不改这两处 → `node --test` 段必红；而 B4 出口判据写的是「`scs check skills` 0 findings」，那条命令**不跑** `node --test`，红点会被出口判据漏掉。
- 证据：被审 spec:418（B4 同步面清单）；`skilldependencies/test/validate.test.mjs:47-50`（`assert.deepEqual(got, ['parliament','prd-to-specs'])`）；`src/docgen/builders/agents/test/dev-workflow-registry.test.ts:51-57`（同一断言 + 正反例）；`skilldependencies/dev-workflow.json:7`（`{ "name": "prd-to-specs" }`）。
- 建议：两处断言改为新依赖集合（如 `['parliament','designing-testcase-first']`），与 `dev-workflow.json` 同批改；B4 出口判据补 `npm run check`（或至少 `node --test skilldependencies src/docgen`），不能只跑 `scs check skills`。

**P0-3｜TC-E-02 与 spec「eval 答案键冻结」正面冲突，该用例永久为红（需用户裁定）**
- 问题：TC-E-02 要求 `rg "docs-placement"` 在「非 `docs/**`、非 `output/**`」范围内 0 命中；而被审 spec 已裁「eval 答案键冻结不改」，那份答案键的结论句里就写着 `docs-placement`，且不在 `docs/` 下。两条同时成立是不可能的——不是文案问题，是两个交付物口径冲突。
- 证据：`testcase:220`（TC-E-02 判据与 glob）；被审 spec:218（依赖 5「冻结不改（eval 基准可比性）」）；`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json:94`（结论串含 `docs-placement` 与 `prd-to-specs`）。
- 建议：两条路二选一，请用户签字定：① **收窄 TC-E-02**（pattern 改为 `scripts/docs-placement|skills/docs-placement|data/docgen/models/skills/docs-placement|doc-(name|rename|migrate-stamps)\.mjs`，并显式豁免 `data/docgen/models/rules/**/eval/**` 与 `scripts/common/tools/m6-*`）；② 解冻 answers.json 并在 gate-record 记「快照时点变更」。本席倾向 ①（保住 eval 基准可比性），但不代裁；若选 ①，由本席下一轮改 TC-E-02 的判据行。

#### P1（必须修：判据不可达 / 自相矛盾 / 删除面不足）

**P1-1｜V-12 有三个不可判点，且与 §11.6 自相矛盾**
- 问题：① 未定义基线——`git diff --stat` 跟哪个提交比？TC-E-13 用了显式 `$base`，V-12 没有；② 与 §11.6 冲突——每批都要在 `docs/devworkflows/<任务目录>/gate-record.md` 记账，V-12 却要求 `docs/devworkflows/**` 0 变更，按 spec 施工 V-12 必红；③ 与本 spec 自身冲突——本 spec 是 `docs/superpowers/specs/**` 下的新增文件，diff 里必然出现新增。
- 证据：被审 spec:167（V-12 行）；被审 spec:460（§11.6 观测：每批写 gate-record）；`testcase:231`（TC-E-13 的判据是「只显示本次新增（`A` 状态）」，允许新增）。
- 建议：V-12 改写为「对 `$base`（B0 起点）的 `git diff --name-status` 中，六类目录只允许 `A`，不允许 `M`/`D`；`docs/devworkflows/**/gate-record.md` 单点豁免」，或直接删 V-12（该面已由 TC-E-13 覆盖，重复维护只会漂移）。

**P1-2｜V-14 与 spec 自己的同步清单冲突：生成器 `build-cli-inventory.mjs` 漏项**
- 问题：V-14 要求 `rg "scripts/docs-placement"`（非 docs/output）0 命中，但 B2 同步清单里没有 `scripts/common/tools/build-cli-inventory.mjs`，而它 `:21-23` 三条正是 `scripts/docs-placement/doc/*.mjs`，并且是 `data/cli-inventory.json` 的**生成器**。只改 data 不改生成器：V-14 必红；下次跑 `npm run inventory:cli` 会把三条写回去，`cli-help` 门再红一次。
- 证据：被审 spec:169（V-14）；`scripts/common/tools/build-cli-inventory.mjs:21-23`；`package.json:12`（`inventory:cli`）；`scripts/check-all.mjs:869`（`cli-help` 门在 check 内）。
- 建议：B2 同步清单加 `scripts/common/tools/build-cli-inventory.mjs:21-23`，并写明顺序「先改生成器 → 再跑 `npm run inventory:cli` 生成 data 侧 → 再跑 `check:cli-help`」。

**P1-3｜B3 漏了 agent 禁写清单 `paths.ts`，改它必须同批重生成 agent 产物**
- 问题：被删的两个目录同时也写在 agent 策略的禁写路径组里（`docs.after`、`docs.retro`）。spec 只对 `commands.ts:14` 写了「改后必须 `agents:baseline:update`」，对 `paths.ts` 没有落点：不改 → agent 卡继续渲染已删目录；改 → 必须同批生成，否则 baseline 对照门红。
- 证据：`src/docgen/builders/agents/policy/definitions/paths.ts:30`（`docs.after`）、同文件 `:33`（`docs.retro`）；被审 spec:216（依赖 3 只提 commands.ts）；`scripts/check-all.mjs:326-338`（docgen gate 的 baseline 对照）。
- 建议：B3（或 B2）补一行「更新 `paths.ts` 的 ledger 组 + `npm run agents:generate` + `npm run agents:baseline:update`，逐字复核产物 diff 只涉及这两项」；若决定保留这两项（历史账本仍被引用），则在 §9 登记「保留理由」，避免审核方判成漏项。

**P1-4｜`skipRefPaths` 的生效范围未定，可能让 TC-A-23 变成不可达判据**
- 问题：TC-A-23 故意把同名 basename 放在 `docs/after/` 里来触发 rename 的同名冲突拒绝；新增的 `skipRefPaths` 又把 `docs/after/**` 列入跳过区。spec 只写了「回写引用时跳过」，没写它是否作用于 `rename` 的**同名 basename 扫描**。若实现把跳过区塞进通用遍历，同名文件被跳过 → 冲突检测永不触发 → TC-A-23 永远绿得莫名其妙。
- 证据：被审 spec:342（`skipRefPaths` 语义只写「回写引用时跳过整棵子树」）；`testcase:179`（TC-A-23 用 `docs/after/…dup.md` 造同名）；`demo-code.md:284-289`（同名校验是独立扫描，与回写无关）。
- 建议：在 §11.2.3 / §11.3.3 钉一句口径——`skipRefFiles` / `skipRefPaths` **只作用于「回写引用」这一步**；`rename` 的同名扫描与 `migrate` 的缺戳扫描一律全仓扫、不受跳过清单影响。若实现做不到，则改 TC-A-23 的同名文件位置（这要改我的文件，另行协商）。

**P1-5｜失败 / 跳过文案未固定，8 条已写用例的字面断言在 spec 里没有锚**
- 问题：§11.2.1 只固定了「成功前台文案」，错误与跳过文案一律没定字面；§12 又写「skipped 四种 `why`」，但 §11.2 从头到尾没列这四种。已写用例是按字面判的（`配置已存在` / `已存在` / `旧路径不存在` / `新路径已存在` / `不在配置里` / `不进迁移` / `需人工起名`），spec 不钉死就等于让用例靠 DEMO 而非 spec 判。
- 证据：被审 spec:293-298（文案列只覆盖成功句）；被审 spec:480（「skipped 四种 `why`」）；`testcase:159`、`:166`、`:169`、`:177`、`:178`、`:182`、`:184`（七处字面断言）；`demo-code.md:320`、`:325`、`:334`、`:344`（四种 `why` 的原始字面）。
- 建议：§11.2.1 增一列「失败 / 跳过文案（判据只认这些词）」，逐条钉死 6 条错误串 + 四种 skipped `why`，与 DEMO 逐字一致（`不在配置里` / `目录不存在` / `需人工起名：含中文 / 空格 / 下划线` / `单份确定版 / 索引，不进迁移`）。

**P1-6｜`--json` 模式下的 stderr note 会让 TC 的取数式直接炸**
- 问题：TC §3 约定 3 的取数式是 `2>&1 | Out-String` 再 `ConvertFrom-Json`；spec §11.2.2 又规定「note 行仍走 stderr」。两者叠加：任何走到 S0（默认配置缺失→自动生成）的命令在 `--json` 下都会把 `[doc] 未找到配置…` 混进 `$raw`，`ConvertFrom-Json` 解析失败 → 该用例不可判定（现有夹具恰好都先 `init` 过才没暴露）。
- 证据：`testcase:146`（取数式）；被审 spec:308（「note 行仍走 stderr」）；`demo-code.md:452`（`console.error(`[doc] ${note}`)`，与 `--json` 共用同一 action）。
- 建议：定死一条——`--json` 模式下 stderr 必须为空，note 改放 `data.warnings[]`（K-3 成功分支本就带 `warnings: []`，同源）；只有文本模式才打 stderr。这样约定 3 与约定 4 才不互相拆台。

**P1-7｜`check-skill-criteria.test.mjs` 的改动面被低估一个量级**
- 问题：§11.3.4 的处置写「`SRC` 改指 fixtures + 两个文件改名 + `skill` 字段与 criterion 前缀同步改」。实测该文件对 `docs-placement.json` / `.testcase.json` 有约 30 处硬编码：文件名（`tempSkills` 里 6 处）、`skill-criteria 4 条 / 绿 4 / 红 0` 的计数断言、三个 criterion id（含 `docs-placement-bak-readonly`）、一条 stderr 正则里的 `docs-placement\.testcase\.json`。这与 P0-3 叠加——要 TC-E-02 转绿就必须把它改净。
- 证据：被审 spec:411（夹具处置段）；`scripts/common/checks/check-skill-criteria.test.mjs:28`（两文件拷贝）、`:51`（`doc.skill` 断言）、`:57`（计数断言）、`:226`（stderr 正则）、`:308`（两个 criterion id）；`scripts/check-all.mjs:726`（该判据门仍在 check 内）。
- 建议：这条改成「整文件按 fixtures 重写」，并列出要动的位置清单（2 个文件名、4 条计数断言、3 个 criterion id、1 条 stderr 正则）；B2 验收补一条「单跑该测试文件通过」。

**P1-8｜A12 把三面整批推给 plan，全量档下等于没有落点**
- 问题：A12 把 `skipRefPaths`、rule 合法性校验、`--config` 越界校验统一登记为「未被 TC 承接、由 plan 的验收命令覆盖」。全量档的放行判据是 testcase 与 spec 双向可达（PRD:150）；把新增公共契约校验整批推给 plan，等于它既不进 testcase、也不进 spec §6 验收表。
- 证据：被审 spec:242（A12）；被审 spec:269（§10 末段同一句「由 plan 的验收命令覆盖」）；`docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md:150`（全量档放行判据：testcase P0/P1=0 且 spec P0/P1=0）。
- 建议：三选一写进 §9：① 不进 TC，但必须进 spec §6 验收表（V-15/V-16/V-17 三条命令 + 期望）；② 由本席下一轮补 TC-C-06（`rules` 内某条非法）/ C-07（`--config` 越界）/ A-38（`skipRefPaths` 生效与不生效两侧）；③ 明确「本轮不做」并从 §2 范围内删掉对应句。本席建议 ②。

**P1-9｜§10 承接表的条数写错，审核方无法对账**
- 问题：Q-3 行写「TC-A-01…A-36（A 组 33 条）」。TC 实际 A 组 37 条（A-01…A-37），且 Q-3 实际承接的 A 组是 29 条、不是 33 条。承接表是「每条需求有落点」的唯一证据，计数错会让复核直接失真。
- 证据：被审 spec:252（Q-3 行）；`testcase:385`（A 组 37 条）；`testcase:313`（Q-3 行实际 29 条 A + C-01/C-05/E-01/E-02/E-03）。
- 建议：改为「A 组 37 条中与 Q-3 相关的 29 条，另加 C-01/C-05/E-01/E-02/E-03」，或不写条数、只写区间与例外。

#### P2（建议修：不影响出口，但会让锚 / 数字 / 判据漂移）

**P2-1｜§7 第 25 条锚错行**：spec 写 `demo-code.md:66` 原文是 `SINGLETON_RE`，但 `:66` 实际是 `KEBAB_RE`，`SINGLETON_RE` 在 `demo-code.md:67`。依据：被审 spec:201、`demo-code.md:67`。建议改为 `:67`，否则复跑锚取到的是另一行。

**P2-2｜§7 的八个数字只有「取数」文字、没有命令 + 输出首行**：`18 / 17 / 22 / 1 / 7 / 144 / 133 / 11` 全部出现在 §7 第 19–23 条，但只写了取数式、没贴可复跑的输出首行。依据：被审 spec:195-199。建议每条补「命令 + 输出首行」，其中 `144 / 133 / 11` 是 `skipRefPaths` 决策的唯一量化依据，最该补。

**P2-3｜回写只覆盖 `.md`，非 md 引用会留旧路径（spec 未登记）**：`rewriteRefs` 只扫 `.md`，仓内非 md 文件也引用旧路径——`data/scope-sweep/keywords.json:111,122`、`docs/superpowers/plans/current.json`、`src/observation-check/test/baseline.test.ts:51`。前两处无机器门但会误导人，第三处是硬断言（并入 P0-1 处置）。依据：被审 spec:398、`demo-code.md:256`（`include: /\.md$/`）。建议在 §11.3.3 显式登记「非 md 引用不回写 + 清单 + 理由」。

**P2-4｜`skipRefPaths` 的六类比 TC 需要的三类宽**：TC-E-13 只约束 `specs / plans / handoffs` 三类；spec 扩到六类（+research / reports / devworkflows / after）。多出的四类没有 TC 要求，代价是这些目录里的 prd 链接一律留死链（133 处里有一部分属此）。依据：被审 spec:323-330、`testcase:231`。建议收敛到三类 + `docs/after/**`（反正要删），`docs/research` / `reports` / `devworkflows` 放开改写——它们不是「已归档历史结论」。

**P2-5｜`--dir` 指向文件（非目录）的表现未登记**：`migrate` 传文件路径落 `skipped`（`why=目录不存在`），`tree` 传文件路径落 `missing` finding，两者退出码不同。§5 #4 只覆盖「目录不存在」。依据：被审 spec:131、`demo-code.md:324-326`、`demo-code.md:189-190`。建议 §5 增一行，避免退出码争议。

**P2-6｜`config.mjs` 的默认 `historyPrefixes` 未提**：spec 只改 `.dev-workflow.json:10`，但 `scripts/dev-workflow/lib/config.mjs:28` 的默认值仍含 `docs/superpowers/retro/`、`docs/after/`，下次有人不读配置文件就会把已删目录当历史区。依据：被审 spec:409、`scripts/dev-workflow/lib/config.mjs:28`。建议 B3 同批改默认值，或注明「默认值有意保留」。

**P2-7｜本席 testcase 自身待改三处（非 spec 责任，一并登记以免下轮再吵）**：① §4.3 的 B1 出口行把 TC-D-01 列进去了，而 D-01 的「根层 0 个 `.md`」要到 B7 才成立（spec A6 已指出，判断正确）；② §5 的 X-8 写「18 条」，应为「17 条 + `docgen-index.md` 走删除」，spec §11.3.1 的 17 条我逐条核过与实物一致；③ TC-E-02 的 pattern 过宽（见 P0-3）。依据：`testcase:351`（B1 行）、被审 spec:236（A6）、`testcase:373`（X-8）。

#### 已核为「一致 / 成立」的项（不放行前先销账）

| 项 | 核法 | 结论 |
|---|---|---|
| 三档定级两处一致 | `testcase:17` 与 被审 spec:4 都写「全量档，N=3」 | 一致，TC-F-15 可绿 |
| 迁移清单 17 条与实物一致 | 以 `docs/prd` 的 18 个 `.md` 逐一比对（17 个 PRD + `docgen-index.md`），被审 spec:366-384 的 17 条全部命中，无多无少 | 一致 |
| A5「`20261105182104-rule-refactor/README.md` 无外部引用」 | 全仓检索该字符串，仅命中 spec 自身三行（`:220` / `:235` / `:390`） | 成立 |
| A6「D-01 在 B7 后转绿」 | 与本席 TC 的时点意图一致（`docgen-index.md` 被 `SINGLETON_RE` 豁免，B1 出口不会因它红） | 成立，但本席 TC §4.3 需同步（P2-7①） |
| A2「不把归档区写进 scs 默认值」 | 守 R11 的口径与 PRD:120、`demo-code.md:47-59` 一致 | 成立 |
| 退出码三档（0/1/2 互斥） | 被审 spec:300 与 K-2、`demo-code.md:662` / `:686` 逐条对应 | 一致 |
| 失败面 finding 七种、task 三种 | spec §5 #9-#13 + §11.2.3 与 TC-A-06/07/17/18/29/30/31/32/33 全覆盖 | 无缺口 |

#### 本段自查（按本席席卡「一定会」逐条）

| # | 条目 | 判定 | 依据（文件:行号） |
|---|---|---|---|
| 1 | 依据锚 ≥ 2 且来自 ≥ 2 个不同文件 | hit | 19 条意见每条都给「被审 spec 行 + 仓内文件行」，例如 P0-1 用 `spec:409` 与 `src/observation-check/test/baseline.test.ts:12`；P0-2 用 `spec:418` 与 `skilldependencies/test/validate.test.mjs:47-50` |
| 2 | 结论行各带依据锚 | hit | 同上，每条「问题」段末尾都带 `spec:行号` 与至少一个仓内 `文件:行号` |
| 3 | 术语有中文解释 | hit | 本段「术语」表 8 条，逐条给中文解释且非空 |
| 4 | 问题项为空时显式写「全过、无问题」 | na | 问题项非空（19 条），该行不适用；故**不写**「全过、无问题」 |
| 5 | 附录问题项为空时显式写「全过、无问题」 | na | 同上，问题项非空，不适用 |
| 6 | 越界处置动作 | 0 项 | 本轮只在本文件 §8 末尾追加本节，未改 §1–§7 任何结论、未改 PRD / DEMO / spec；越权清单为空、无复算请求 |

**计数**：P0 = 3，P1 = 9，P2 = 7，合计 19。

**结论**：**需修**。放行前置三条：① P0-1、P0-2 在 B3 / B4 的同步面各补一行（补完即可原地转绿，无需退回重做）；② P0-3 由用户在「收窄 TC-E-02」与「解冻 answers.json」之间签字；③ P1-4、P1-5、P1-6 三条属「判据可达性」，建议与 P0 同批修，否则本 testcase 的 A-23、A-03/A-13/A-21/A-22/A-26/A-28、全部 `--json` 用例都会退化成靠 DEMO 判而非靠 spec 判。

---

### spec 评审意见（第 2 轮）

> **评审对象**：`docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md`（第 2 轮补丁版，下称「被审 spec」）。
> **评审方**：senior-sdet（与 spec 作者非同一实例）。**只提意见、不改 spec**。
> **本轮两件事**：① 逐条核第 1 轮 P0 3 / P1 9 / P2 7 的处置；② 修本 testcase 三处口径（见 §A，本轮唯一写回）。
> **口径**：每条给「状态 / 证据（文件:行号）/ 结论」，级别只表本席判断，不裁决他人分歧。
> **结论**：**需修**（P0 0 / P1 4 / P2 10，合计 14 条）；**不退回重做**——第 1 轮 3 条 P0 全部销账，余项都是一到三行补丁。

#### A 本 testcase 本轮改的三处口径（唯一写回，均在 §3 / §4.3）

| # | 改哪（本文件行） | 改前 | 改后 | 依据 |
|---|---|---|---|---|
| A-1 | TC-E-02（`:220`） | 「全仓 0 命中」只排 `docs/**` 与 `output/**` → 与 spec 的「eval 答案键冻结」正面冲突，该用例永久为红 | 判据与前置显式排除 `data/docgen/models/rules/**/eval/**`，并写明理由：**答案键是过期基准快照，不是残留依赖** | `design:235`（依赖 5「冻结不改（eval 基准可比性）…「15 个」与现场 16 个不符」）、`design:264`（A16）；快照原文 `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json:94`（结论串含 `docs-placement`、`prd-to-specs`） |
| A-2 | TC-E-09 / TC-E-10（`:227` / `:228`） | 目标路径写单文件 `docs/prd/20261112134234-rule-skill-generation-pause.md` → B1 迁移后该文件不存在，两条判据必红 | 改为 **B1 后路径** `docs/prd/20261112134234-rule-skill-generation-pause/index.md`，并在「前置」标注「B1 后路径；B1 前为同名单文件」 | `design:265`（A17）、`design:405`（§11.3.1 该文件的迁移目标行 `…-pause/index.md`） |
| A-3 | §4.3 B1 行 / B7 行（`:351` / `:357`）；联动 TC-D-01 的「覆盖」与「前置」（`:209`） | B1 出口行里含 TC-D-01，但 D-01 判的是「根层 0 个 `.md`」，B1 后根层仍留被 `SINGLETON_RE` 豁免的 `docgen-index.md` → 判据在 B1 不可达 | TC-D-01 从 B1 行移除、加入 B7 行（B7 行原先无 D-01，**不重复**）；TC-D-01 的覆盖列 `B1`→`B7`、前置加「B7 已删 `docgen-index.md`」 | `design:153`（§5 #20「`SINGLETON_RE` 放行 `*-index.md`…B7 再删」）、`design:254`（A6）、`demo-code.md:67`（`SINGLETON_RE` 原文） |

**范围声明**：本轮只动 §3 的 4 个用例行（TC-E-02 / TC-E-09 / TC-E-10 / TC-D-01）的判据文字与 §4.3 的两行归属（B1 / B7），**未增删用例行**（§6 所记 105 条不变，取数命令见 `testcase:381`），故 §6 未改；§1–§2.1、§5–§7 未动。

#### B 本段术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 销账 | 把上一轮提的问题逐条标成「已修 / 未修 / 部分修」，未销的不能算过 |
| 判据可达 | 用例或验收命令在实现完成后确实可能变绿；永远红或永远绿的判据等于没判 |
| 删除面不足 | 该删的东西删了，但仓里还有别处写着它、或还依赖它，导致口径不一致或测试红 |
| 自伤补丁 | 修一个问题的动作本身引入新红点（本例：新夹具落在会被回写扫描的路径上） |
| 承接条数 | spec 的「需求 → 用例」表里每行实际列了多少条用例，必须与 testcase 的覆盖表逐条对得上 |
| 认输判据 | 本席放弃某条意见时必须写明「什么证据出现我就承认自己错了」 |

#### C 第 1 轮 19 条的核销（状态 + 证据）

| # | 第 1 轮编号 | 状态 | 证据（spec / 仓内文件:行号） | 备注 |
|---|---|---|---|---|
| 1 | P0-1 | 已修 | `design:157`（§5 #24：B3 同批把 `EXPLORATION` 改指 `src/observation-check/test/fixtures/`，内容复制自原文）、`design:454`（§11.3.5 同句）、`src/observation-check/test/baseline.test.ts:12`（常量指向 `docs/after/…`）、`:48-51`（F04 读该文件并断言含旧单文件路径） | 修法成立（复制保内容不变）；但抛出 D-P1-4 |
| 2 | P0-2 | 已修 | `design:158`（§5 #25）、`design:463`（§11.3.6 改期望集合）、`skilldependencies/test/validate.test.mjs:50`、`src/docgen/builders/agents/test/dev-workflow-registry.test.ts:55`、`skilldependencies/dev-workflow.json:7` | 两个文件 + 行号逐一核对，无遗漏 |
| 3 | P0-3 | 已修 | `design:73`（非目标：不更新 `…/eval/answers.json` 的答案键）、`design:235`（依赖 5 冻结并指出「15 个」不符）、`design:264`（A16）；TC 侧见本段 A-1 | 两侧口径已闭合 |
| 4 | P1-1 | 部分修 → D-P1-1 | `design:177`（V-12 仍用 `git diff --stat`）、`design:520`（§11.6 每批写 gate-record） | `--stat` 不输出 A/M 状态 |
| 5 | P1-2 | 已修 | `design:179`（V-14 增「生成器」第二条 rg）、`design:159`（§5 #26）、`design:441`（§11.3.4 同步面含生成器与 m6 分支）、`scripts/common/tools/build-cli-inventory.mjs:21-23` | 仅余顺序未写（D-P2-3） |
| 6 | P1-3 | **未修 → D-P1-2** | 被审 spec 无 `paths.ts`（本轮 Grep `paths\.ts` 于 spec → 0 命中）；`src/docgen/builders/agents/policy/definitions/paths.ts:30`（`docs.after`）、`:33`（`docs.retro`） | 删除面仍缺一处 |
| 7 | P1-4 | 已修 | `design:368`（§11.2.3 注「只作用于改写；同名检测必须扫全仓」）、`design:141`（§5 #8）、`design:529`（§11.7）、`demo-code.md:284-286`（同名扫描是独立全仓 walk） | 口径闭合，TC-A-23 可达 |
| 8 | P1-5 | 已修 | `design:390-393`（§11.2.5 文案字面表）；对得上 `demo-code.md:116`（`配置缺 rules 数组：`）、`:128`（`配置不存在：`）、`:137`（`无法写入`）、`:228`、`:231`、`:238`、`:245`、`:270`、`:271`、`:288`、`:389`（`配置已存在：`）；四种 `why` 与 `:320` / `:325` / `:334` / `:344` 逐字一致 | `配置规则不合法：` 在 DEMO 无实现（DEMO 只校验 `rules` 是否数组），属 spec 新增的 fail-closed 行为，非错；归类问题见 D-P2-4 |
| 9 | P1-6 | 已修 | `design:113`（§4.2 表下注：`--json` 时提示改放 `data.note`）、`design:328`（§11.2.2 第 4 条）；`design:198`（§7 #11 引 `json-envelope.ts` 第 4 / 7 行原文——code≠0 时 `data` 仍随信封返回） | 与 TC §3 约定 3 的 `$j.data.*` 断言兼容 |
| 10 | P1-7 | 部分修 → D-P1-3 | `design:444` 仍只写「SRC 改指 fixtures + 两文件改名 + `skill` 字段与 criterion 前缀同步改」；实测另有 `scripts/common/checks/check-skill-criteria.test.mjs:48-49`、`:226`、`:308`、`:57` / `:210` / `:240` / `:316` | 处置清单仍缺落点 |
| 11 | P1-8 | 部分修 → D-P2-2 | `design:177-180`（V-12…V-15 已进 §6）、`design:260`（A12）、`design:290`（§10 末段）、`design:366`（fail-closed 校验） | `rules` 单条非法 / `--config` 越界仍无机判行 |
| 12 | P1-9 | 部分修 → D-P2-1 | `design:273`（Q-3 行写「TC-A-01…A-37（A 组 37 条）」）、`testcase:313`（Q-3 承接为 29 条 A + C-01/C-05/E-01/E-02/E-03） | 计数仍不符 |
| 13 | P2-1 | 已修 | `design:212` 改指 `demo-code.md:67`；`demo-code.md:67` 原文 `const SINGLETON_RE = /^(README\|index\|overview)\.md$\|^[a-z0-9-]+-index\.md$/;` | 行号已对 |
| 14 | P2-2 | 部分修 → D-P2-10 | `design:206-210` 已给取数命令与值，仍无「命令 + 输出首行」 | 可接受，建议补首行 |
| 15 | P2-3 | 部分修 → D-P2-6 | `design:435` 只登记 `.json` 中的 `current.json`；`data/scope-sweep/keywords.json:111`、`:122` 仍写 `docs/prd/20261026205821-agent-card-contract.md` | 非 md 引用清单不全 |
| 16 | P2-4 | 未采纳（本席不坚持） | `design:345-352`（`skipRefPaths` 维持六类）、`design:236`（风险 1） | **认输判据**：若出现「B1 后 `docs/research` / `reports` / `devworkflows` 里的旧路径必须被回写才不影响判据」的证据，则六类过窄；本轮无此证据，本席撤回该条 |
| 17 | P2-5 | 未修 → D-P2-8 | 被审 spec §5（`design:130-161`）无「`--dir` 指向文件」行；`demo-code.md:324-326`（走 `skipped`，`why=目录不存在`）与 `demo-code.md:189-190`（`missing` finding）行为不同 | 退出码争议面仍开着 |
| 18 | P2-6 | 未修 → D-P2-7 | `design:452` 只改 `.dev-workflow.json:10`；`scripts/dev-workflow/lib/config.mjs:26-29` 默认值仍含 `docs/superpowers/retro/` 与 `docs/after/` | 默认值与配置文件不同步 |
| 19 | P2-7 | 已修 | 本段 §A（3 处，含「B7 行原先无 D-01，不重复」） | 已完成 |

#### D 本轮新发现与残余（P0 0 / P1 4 / P2 10）

**D-P1-1｜V-12 的判定命令判不出「A 状态」，基线也未与 TC-E-13 绑定**（第 1 轮 P1-1 残余）
- 问题：`design:177` 用 `git diff --stat $base -- docs/superpowers docs/handoffs docs/research docs/reports docs/devworkflows`，但 `--stat` 只给改动行数、不给 `A/M/D` 状态，无法验证它自己写的「(a) 新增文件（全部 `A` 状态）」。另「`$base` = B0 前 `git rev-parse HEAD`」没有和 `testcase:231` 的「B0 开工前先记录 `$base` 并写进 gate-record」绑成同一个提交，两处若分别取，diff 面不同。
- 建议：命令换 `git diff --name-status $base -- <六目录>`；写明「与 TC-E-13 用同一个 `$base`，出处 gate-record」。

**D-P1-2｜`paths.ts` 仍未处置（第 1 轮 P1-3 未销）**
- 问题：B3 删 `docs/after/` 与 `docs/superpowers/retro/`，但 agent 策略的禁写路径组仍写着这两个目录；被审 spec 的同步面（`design:61`）只列 `commands.ts:14`。
- 证据：`src/docgen/builders/agents/policy/definitions/paths.ts:30`（`{ id: 'docs.after', text: 'docs/after/' }`）、`:33`（`docs.retro`）；本轮 Grep `paths\.ts` 于被审 spec → 0 命中。
- 建议：B3 补一行「改 `paths.ts` ledger 组 + `npm run agents:generate` + `npm run agents:baseline:update`，逐字复核产物 diff」；或登记「有意保留」及理由，避免审核方判成漏项。
- 影响面：不改不会红（渲染与基线自洽），但 agent 卡会继续把已删目录描述成禁写路径 → 属删除面不足，故保持 P1。

**D-P1-3｜`check-skill-criteria.test.mjs` 的处置清单仍缺 3 类落点（第 1 轮 P1-7 未销）**
- 问题：`design:444` 只写「`SRC` 改指 fixtures + 两文件改名 + `skill` 字段与 criterion 前缀同步改」；按此改完仍会红在未列出的硬编码上。
- 证据：`scripts/common/checks/check-skill-criteria.test.mjs:48-49`（`existsSync` 两个旧文件名）、`:226`（stderr 正则 `/^\[skill-criteria\] .*docs-placement\.testcase\.json/`）、`:308`（两个 criterion id）、`:57` / `:210` / `:240` / `:316`（`skill-criteria 4 条` 计数断言）；`SKILL_CRITERIA_DIR` 注入确已存在（`scripts/common/checks/check-skill-criteria.mjs:10-11`）。
- 建议：把那句改成「整文件按 fixtures 重写」并列出必改点（2 个文件名、1 条 stderr 正则、3 个 criterion id、4 条计数断言）；B2 出口补「单跑该测试文件通过」。

**D-P1-4｜P0-1 的新夹具落在 `src/**`，会被 `rewriteRefs` 改写（自伤补丁）**
- 问题：`design:454` 让 `EXPLORATION` 改指 `src/observation-check/test/fixtures/` 的复制件；而回写扫描面是 `<root>/**/*.md`（`design:432`；`demo-code.md:256` 的 `include: /\.md$/`），`skipRefPaths` 只盖六类归档区（`design:345-352`），`src/**` 不在内。该复制件正文必须含 `docs/prd/20261026205821-agent-card-contract.md`（`baseline.test.ts:51` 的断言），任何后续 `scs doc migrate|rename --apply` 都会把它替换成 `…/index.md`，F04 随即转红；而门禁失败文案本身就在教人跑 `scs doc migrate`（`design:379`）。
- 建议（三选一，本席建议 ①）：① `skipRefPaths` 加 `src/observation-check/test/fixtures/**`；② 夹具落到已被跳过的归档区路径；③ F04 断言改为只认 `agent-card-contract` 片段，不绑整条路径。

| # | 级别 | 残余 / 新增问题 | 证据 | 建议 |
|---|---|---|---|---|
| D-P2-1 | P2 | §10 承接表 Q-3 行仍写「A 组 37 条」，实际承接 29 条 A | `design:273`；`testcase:313` | 改成「A 组 37 条中与 Q-3 相关的 29 条，另加 C-01/C-05/E-01/E-02/E-03」 |
| D-P2-2 | P2 | `rules` 单条非法（S3）与 `--config` 越界（含 `..`）仍无 §6 机判行 | `design:366`（fail-closed 校验）、`design:260`（A12）、`design:290` | §6 补 V-16 / V-17，或在 §2 明确「本轮不做」 |
| D-P2-3 | P2 | 「先改生成器 → 再 `inventory:cli` → 再 `cli-help`」的顺序未写，只并列了两个同步对象 | `design:441`、`design:179`、`scripts/common/tools/build-cli-inventory.mjs:21-23` | §11.3.4 补一行顺序 |
| D-P2-4 | P2 | `已生成默认` 被列在「失败（stderr）」类，实际是 note：文本模式 stderr、`--json` 时 `data.note` | `design:391` vs `design:113` / `design:328` | 该行移到「note」类并注明两种模式 |
| D-P2-5 | P2 | 「`current.json` 两处 `prd` → B2 全量 check 红」表述过强：`agent-card-prose-elimination` 是「已完成」，`check-current-plans.mjs` 对已完成计划在缺失校验前就 `continue`，真正会红的是 1 处 | `design:160`；`docs/superpowers/plans/current.json:35`、`:78`；`scripts/dev-workflow/checks/check-current-plans.mjs:139-143`、`:159-161` | 写成「1 处必红 + 1 处顺带清理」 |
| D-P2-6 | P2 | 非 md 引用不回写的清单只登记了 `current.json`，漏 `data/scope-sweep/keywords.json` | `design:435`；`data/scope-sweep/keywords.json:111`、`:122` | 清单补该文件，或明确「本轮不修 + 留旧路径」 |
| D-P2-7 | P2 | `scripts/dev-workflow/lib/config.mjs` 的默认 `historyPrefixes` 未处置（不读配置文件时仍把已删目录当历史区） | `scripts/dev-workflow/lib/config.mjs:26-29`；`design:452` | B3 同批改默认值，或注明「默认有意保留」 |
| D-P2-8 | P2 | `--dir` 指向文件（非目录）的表现未登记：`migrate` 落 `skipped(why=目录不存在)`，`tree` 落 `missing` finding，退出码不同 | `demo-code.md:324-326`、`demo-code.md:189-190`；被审 spec §5 `design:130-161` 无对应行 | §5 增一行 |
| D-P2-9 | P2 | `skills/writing-prd/SKILL.md` 的边界表行号写 `:58`，实际 `:57` | `design:462`；`skills/writing-prd/SKILL.md:57`（`\| 文档放哪个目录、存量改名 \| docs-placement \|`） | 改 `:57` |
| D-P2-10 | P2 | §7 的数字仍只有取数命令与值、无「命令 + 输出首行」 | `design:206-210` | 逐条补首行，至少补 144 / 133 / 11 三条 |

#### E 本轮已核为「成立」的项

| 项 | 核法 | 结论 |
|---|---|---|
| 迁移清单 17 条与实物一致 | 本席 Glob `docs/prd/*.md` → 18 个（17 个 PRD + `docgen-index.md`）；`design:405-417` 的 17 条逐个比对，无多无少 | 一致 |
| A5：`rule-refactor` 根层有 `README.md`、无 `index.md` | 本席 Glob `docs/prd/**` 输出：该目录根只有 `README.md`，`index.md` 在 `prd/` 子目录 | 成立（`design:253`） |
| 带戳目录内的嵌套 md 不会被判 `loose` | `demo-code.md:172`（`hasStampedAncestor` 返回 null）、`:173-174`（`loose` 只在「无戳祖先 + dir-index/dir-fixed」时成立） | 成立 → 本 PRD 的 `demo-code.md`、`scripts-ownership-regroup/mapping.md` 不破 B1 出口 |
| `migrate` 三类 task 的原文 | `demo-code.md:339` / `:350` / `:359`；`design:200` | 一致 |
| 四种 `skipped.why` 原文 | `demo-code.md:320` / `:325` / `:334` / `:344`；`design:392` | 一致 |
| 两处依赖断言的行号 | `skilldependencies/test/validate.test.mjs:50`、`src/docgen/builders/agents/test/dev-workflow-registry.test.ts:55`；`design:158` | 一致 |
| CLI 清单生成器三条旧条目 | `scripts/common/tools/build-cli-inventory.mjs:21-23`；`design:224` | 一致 |
| `current.json` 两处单文件 `prd` | `docs/superpowers/plans/current.json:35`、`:78` | 一致（但只有 1 处会红，见 D-P2-5） |
| `--json` 信封对 code=1 仍带 `data` | `design:198`（§7 #11 引 `json-envelope.ts` 第 7 行原文：`{ ok: false, code: code === 2 ? 'USAGE' : 'CHECK_FAILED', data, errors: … }`） | 成立 → 全部 `--json` 负例用例可判 |

#### F 本段自查（按本席席卡「一定会」+ 禁止）

| # | 条目 | 判定 | 依据（文件:行号） |
|---|---|---|---|
| 1 | 依据锚 ≥ 2 项，且来自 ≥ 2 个不同文件 | hit | 每条结论都成对给「被审 spec 行 + 仓内文件行」，如 D-P1-2 用 `design:61` 与 `paths.ts:30`；D-P1-3 用 `design:444` 与 `check-skill-criteria.test.mjs:226` |
| 2 | 结论行各带依据锚 | hit | C 表 19 行、D 表 14 行逐行带 `文件:行号` |
| 3 | 术语有中文解释且非空 | hit | §B 六条，逐条给中文解释 |
| 4 | 问题项为空时显式写「全过、无问题」 | na | 问题项非空（P0 0 / P1 4 / P2 10），该行不适用，故**不写**「全过、无问题」 |
| 5 | 附录问题项为空时显式写「全过、无问题」 | na | 同上，问题项非空，不适用 |
| 6 | 越界处置动作 | 0 项 | 本轮只改本文件 §3 的 4 个用例行（TC-E-02 / E-09 / E-10 / D-01）与 §4.3 两行（B1 / B7），及在 §8 末尾追加本节；未改 §1–§2.1、§5–§7、未改 PRD / DEMO / spec、未改任何业务代码；无越权清单、无 sha256 比对、无复算请求 |

**计数**：P0 = 0，P1 = 4（D-P1-1…D-P1-4），P2 = 10（D-P2-1…D-P2-10），合计 14。计数面 = 本段 C 表状态列与 D 表的行集，逐行可数。

**结论**：**需修**（不退回重做）。放行前置三条：① D-P1-2 与 D-P1-4 优先（前者是删除面不足、后者会让 P0-1 的修法在未来某次 `migrate` 后重新变红）；② D-P1-1、D-P1-3 各一到三行即可销账；③ D-P2-1…D-P2-10 可与 plan 同批收敛，不阻断 B0 开工。

---

### spec 复核（第 3 轮）

> **评审对象**：`docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md`（第 3 轮补丁版，下称「被审 spec」）。
> **评审方**：senior-sdet（与 spec 作者非同一实例）。**只提意见、不改 spec**。
> **本轮两件事**：① 修本文件 TC-E-13 的判据口径（见 §A，本轮唯一写回）；② 核第 2 轮 14 条（P0 0 / P1 4 / P2 10）的处置，给第 3 轮计数与放行结论。
> **计数口径**：只数「本席本轮仍成立的问题」；已销账的不计，同一问题不重复计。
> **结论**：**需修**（P0 0 / P1 1 / P2 11，合计 12）；**不退回重做**——第 2 轮 4 条 P1 已全部销账，余项皆为一到三行补丁，且**不阻断 B0 开工**。

#### A 本 testcase 本轮改动（唯一写回）

| # | 改哪（本文件行） | 改前 | 改后 | 依据 |
|---|---|---|---|---|
| A-1 | TC-E-13 的「前置」与「判据」两列（`testcase:231`，同一行，未增删用例） | 判据写 `git diff $base -- <三条路径>` 只显示本次新增文件（`A` 状态）——与 spec A15「B1 同批改 `current.json` 两处 `prd`」正面冲突，Q-11 的唯一用例会恒红 | 判据换成可机判的 `git diff --name-status $base -- <三条路径>`，并加**唯一受控例外**：`docs/superpowers/plans/current.json` 允许一条 `M`，且 `git diff $base -- docs/superpowers/plans/current.json` 逐 hunk 只含 `prd` 两个字段；其余既存文件禁 `M` / `D` / `R`。前置写明 `$base` = B0 开工前 HEAD、**与 spec §6 V-12 同一个 SHA**、记入 `gate-record.md`；并补「未跟踪新增文件先 `git add -N`」 | `design:268`（A15：两处 `prd`，`rule-eval-flat-layout` 进行中 / `agent-card-prose-elimination` 已完成）、`design:271`（A18 具名要求本席改 TC-E-13 判据行 + 前置）、`design:179`（V-12 已绑同一 `$base`）、`docs/superpowers/plans/current.json:35`、`:78`（两处单文件 `prd` 现状）、`design:160`（§5 #27：只有进行中那条会让 `check:plans` 红，但两处都改） |

**范围声明**：本轮只改 `testcase:231` 一行的两列文字，并在 §8 末尾追加本节；未增删用例行，§1–§7 与 §2.1 未动，E-02 / E-09 / E-10 / D-01 上一轮的改动未动。

#### B 本段术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 受控例外 | 判据里显式允许的、**唯一**一类偏差；不写死范围，例外就会被当成漏洞无限放大 |
| 判据时点 | 这条判据在哪个批次出口生效；不写清时点，别人在更晚的批次复用它就会拿到误红 |
| 未跟踪文件 | 已创建但还没进 git 索引的文件；`git diff` 默认看不见它们，判据会得到空集 |
| 销账 | 把上一轮提的问题逐条标成「已修 / 未修 / 部分修」，未销的不能算过 |
| 认输判据 | 本席撤回某条意见时必须写明「出现什么证据我就承认自己错」 |
| 计数漂移 | 同一批问题在两个位置写了两个不同的条数，导致对账失败 |

#### C 第 2 轮 14 条的核销（状态 + 证据）

| # | 第 2 轮编号 | 状态 | 证据（spec / 仓内文件:行号） | 备注 |
|---|---|---|---|---|
| 1 | D-P1-1 | 已修 | `design:179`（V-12 改 `git diff --name-status $base`，并写「该 SHA 与 TC-E-13 用同一个，记入 `gate-record.md`」）、`design:436`（§11.3.2 第 6 步复跑该判据） | 基线已绑同一 SHA；两处新口径缺口见 P3-1、P3-11 |
| 2 | D-P1-2 | 已修 | `design:61`（§2 改指列含 `paths.ts:30/33`）、`design:462`（§11.3.5 删两项 + `npm run agents:baseline:update`）、`src/docgen/builders/agents/policy/definitions/paths.ts:30`（`docs.after`）、`:33`（`docs.retro`） | 删除面已补齐 |
| 3 | D-P1-3 | 已修 | `design:452`（五处落点：`SRC`、`:48-49`、`:226` 正则、`:308` criterion id、4 条计数断言）、`design:453`（出口改 `npm run check`）、`scripts/common/checks/check-skill-criteria.test.mjs:226` | 清单可照着改 |
| 4 | D-P1-4 | 已修 | `design:272`（A19）、`design:359`（§11.2.3 的 `skipRefPaths` 含 `src/observation-check/test/fixtures/**`）、`design:162`（§5 #29）、`design:463`（§11.3.5 夹具改指该目录） | 自伤补丁已闭合 |
| 5 | D-P2-1 | 未修 → P3-2 | `design:280` 仍写「TC-A-01…A-37（A 组 37 条）」；`testcase:313`（Q-3 侧实际为 29 条 A + C-01/C-05/E-01/E-02/E-03） | 承接条数仍对不上 |
| 6 | D-P2-2 | 未修 → P3-3 | `design:366`（fail-closed 校验）、`design:165-183`（§6 只有 V-1…V-15，无 V-16 / V-17）、`design:265`（A12 仍整批推给 plan） | 两条新增校验仍无机判行 |
| 7 | D-P2-3 | 未修 → P3-4 | `design:449`、`design:451`（同步对象并列，无「先改生成器 → `inventory:cli` → `cli-help`」顺序） | 顺序未写 |
| 8 | D-P2-4 | 未修 → P3-5 | `design:399` 仍把 `已生成默认` 列在「失败（stderr）」行；`design:335` 明说该提示在 `--json` 时走 `data.note` | 分类自相矛盾 |
| 9 | D-P2-5 | 已修 | `design:160`（「实际只有 `rule-eval-flat-layout`（进行中）1 条会红」）、`scripts/dev-workflow/checks/check-current-plans.mjs:139` | 因果已收紧 |
| 10 | D-P2-6 | 未修 → P3-6 | `design:443` 只登记 `current.json`；`data/scope-sweep/keywords.json:111`、`:122` 仍写 `docs/prd/20261026205821-agent-card-contract.md` | 非 md 引用清单仍不全 |
| 11 | D-P2-7 | 未修 → P3-7 | `design:460` 只改 `.dev-workflow.json:10` 与 `scope-sweep.mjs:31-32`；本席对被审 spec 跑 `rg -n "config\.mjs"` → 0 命中 | 默认值未处置 |
| 12 | D-P2-8 | 未修 → P3-8 | `design:132-163`（§5 表 24 行）无「`--dir` 指向文件」行 | 退出码争议面仍开 |
| 13 | D-P2-9 | 未修 → P3-9 | `design:471` 仍写 `skills/writing-prd/SKILL.md:3/58`；实际 `skills/writing-prd/SKILL.md:57` 原文 `\| 文档放哪个目录、存量改名 \| docs-placement \|` | 行号差 1 |
| 14 | D-P2-10 | 未修 → P3-10 | `design:208-212`（§7 #19–#23）仍只有取数命令与值，无「命令 + 输出首行」 | 至少 144 / 133 / 11 三条该补 |

#### D 第 3 轮新发现与残余（P0 0 / P1 1 / P2 11）

**P3-1（P1）｜V-12 只列新增与一条 `M`，未列 `D`：B3 删 `docs/superpowers/retro/**` 后在同一口径下必红**
- 问题：V-12 的 diff 面含 `docs/superpowers`，而 Q-2 要**直接删除** `docs/superpowers/retro/` 下的文件；删除会以 `D` 出现在同一 diff 里，V-12 却只允许 (a) 全 `A` 新增、(b) `current.json` 一条 `M`、(c) gate-record 新增，`D` 无处落。§6 表内也没标这条判据的**判据时点**（只有 §11.3.12 说它属 B1 出口）；后来人把它当「归档区零变更」常驻判据再跑一次，B3 之后即误红——判据与 PRD 的「直接删除」自相矛盾。
- 证据：`design:179`（V-12 三类允许变化，无 `D`）、`design:198`（Q-2 原文口径「直接删除」）、`design:505`（§11.3.12：V-12 属 B1 出口）、`docs/superpowers/retro/2026-10-18-1653-prd-doc-as-component/retro-01-ledger-compression.md`（该文件现存，B3 后必为 `D`）
- 建议：V-12 补一条「(d) `docs/superpowers/retro/**` 的 `D` 不算违规（随 Q-2 直接删除）」，并在该行正面写「判据时点 = B1 出口，B3 起不适用」。

**P3-2（P2）｜§10 Q-3 承接条数仍写 37**：`design:280` 与 `testcase:313` 不符。建议改「A 组 37 条中与 Q-3 相关的 29 条，另加 C-01 / C-05 / E-01 / E-02 / E-03」。

**P3-3（P2）｜`rules` 单条非法与 `--config` 越界仍无 §6 机判行**：`design:366` 已写 fail-closed 校验，`design:265`（A12）仍整批推给 plan；全量档放行要求双向可达（`index.md:150` 原文 `testcase P0/P1=0；spec P0/P1=0；plan 审计 P0/P1=0`），推给 plan 等于两条新校验既不进 TC 也不进 §6。建议补 V-16 / V-17 或明写「本轮不做」。

**P3-4（P2）｜生成器 → `inventory:cli` → `cli-help` 的顺序仍未写**：`design:449` 只并列同步对象。建议 §11.3.4 补一行顺序，否则先跑生成会把三条旧条目写回 `data/cli-inventory.json`。

**P3-5（P2）｜`已生成默认` 仍被列为「失败（stderr）」**：`design:399` 与 `design:335` 冲突。建议移到「note」类并注明「文本模式 stderr / `--json` 走 `data.note`」。

**P3-6（P2）｜非 md 引用清单仍缺 `data/scope-sweep/keywords.json`**：`design:443` 只登记 `current.json`；`data/scope-sweep/keywords.json:111`、`:122` 仍是单文件旧路径。建议补进清单或明写「本轮保留旧路径」。

**P3-7（P2）｜`scripts/dev-workflow/lib/config.mjs` 的默认 `historyPrefixes` 未处置**：本席对被审 spec 跑 `rg -n "config\.mjs"` → 0 命中；`design:460` 只改配置文件与 `scope-sweep.mjs`。不读配置文件时默认值仍把已删目录当历史区。

**P3-8（P2）｜`--dir` 指向文件（非目录）的行为未登记**：`design:132-163` 的 §5 表无该行；`migrate` 落 `skipped(why=目录不存在)`、`tree` 落 `missing` finding，退出码不同。建议 §5 增一行。

**P3-9（P2）｜`skills/writing-prd/SKILL.md` 的行号仍写 `:58`**：`design:471`；实际该边界行在 `skills/writing-prd/SKILL.md:57`（`:58` 是 `prd-to-specs` 行）。

**P3-10（P2）｜§7 的八个数字仍无「命令 + 输出首行」**：`design:208-212`。至少补 144 / 133 / 11 三条（`skipRefPaths` 决策的唯一量化依据）。

**P3-11（P2）｜V-12 未写未跟踪新增文件的处理**：`git diff $base` 不列 untracked 文件；`design:436` 把 V-12 放在 B1 的复跑之后，若本批尚未提交/未 `git add`，diff 里一个新文件都没有，「全部 `A` 状态」既不能证实也不能证伪（判据不可判）。建议补一句「判前 `git add -N <本次新增文件>`，或先提交本批再一次判」（本席已在 `testcase:231` 用 `git add -N` 兜住）。

**P3-12（P2）｜修订记录的 P2 计数与头部不一致（计数漂移）**：头部（`design:3`）写「第 2 轮 P0 1 / P1 9 / P2 22」，§13 第 3 行（`design:575`）把同一轮标为「P0×1 / P1×9 / P2×12」，两处 P2 差 10；该行「来源」列自己写着「P2 12 + P2 10」，恰是两组之和。建议统一为 22，或明写「去重后 12，重复项见 §13 备注」。

#### E 计数与结论

| 项 | 值 | 计数面（可逐行数） |
|---|---|---|
| P0 | **0** | §D 无 P0 项 |
| P1 | **1** | P3-1 |
| P2 | **11** | P3-2 … P3-12（连号，11 条） |
| 合计 | **12** | §C 的 5 条「已修」不计入；未修的 9 条映射到 P3-2…P3-10，新增 P3-11 / P3-12 |

**结论**：**需修**（不退回重做；不阻断 B0 开工）。放行前置三条：① P3-1 必须在 B3 开工**前**修（一行，否则 V-12 与 Q-2 对撞）；② P3-5 / P3-9 / P3-12 属「判据措辞 / 数字漂移」，建议与 B1 同批；③ 其余 P2 可与 plan 同批收敛。

**用例总数**：仍为 **105** 条（A 37 / C 5 / D 5 / E 16 / F 15 / G 10 / H 7 / I 6 / J 4）。本轮只改 TC-E-13 同一行的两列文字，未增删任何用例行；与 §6 所记一致，取数命令见 `testcase:381`。

#### F 本段自查（按本席席卡「一定会」+「禁止」）

| # | 条目 | 判定 | 依据（文件:行号） |
|---|---|---|---|
| 1 | 依据锚 ≥ 2 项，且来自 ≥ 2 个不同文件 | hit | 每条结论成对给「被审 spec 行 + 仓内文件行」：P3-1 用 `design:179` 与 `docs/superpowers/retro/2026-10-18-1653-prd-doc-as-component/retro-01-ledger-compression.md`；P3-9 用 `design:471` 与 `skills/writing-prd/SKILL.md:57`；A-1 用 `design:268` 与 `docs/superpowers/plans/current.json:35` |
| 2 | 结论行各带依据锚 | hit | §C 14 行、§D 12 条逐条带 `文件:行号`；§E 结论段的三条前置各自回指 P3-x 编号 |
| 3 | 术语有中文解释且非空 | hit | §B 六条，逐条给中文解释，无空栏 |
| 4 | 问题项为空时显式写「全过、无问题」 | na | 问题项非空（P0 0 / P1 1 / P2 11），该行不适用，故**不写**「全过、无问题」 |
| 5 | 附录问题项为空时显式写「全过、无问题」 | na | 同上，问题项非空，不适用 |
| 6 | 越界处置动作 | 0 项 | 本轮只改 `testcase:231` 一行两列并在 §8 末尾追加本节；未改 spec、未改 PRD / DEMO、未改 §1–§7 与 §2.1、未改业务代码；无越权清单、无 sha256 比对、无复算请求 |
