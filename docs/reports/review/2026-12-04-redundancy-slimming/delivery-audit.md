# 交付审计表（reviewer-audit）

> 审计对象：`docs/superpowers/plans/2026-12-04-retro-skills-redundancy-slimming.md`（下称 `plan:N` = 该文件第 N 行）
> 承接：spec `docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md`（下称 `spec:N`） / testcase `docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-testcase.md`（下称 `TC:N`） / PRD `docs/prd/20261204153013-retro-skills-redundancy-slimming.md`（下称 `PRD:N`）
> 轮次：1
> 结论：打回

> 本席声明（越界处置）：本轮写入仅本文件一个；未改 plan / spec / testcase / PRD，未跑 `npm run check`，未 commit / checkout / restore，未建分支。越界处置动作 0 项，无越权清单、无待复原文件。

## 0 术语表（每条给中文解释）

| 术语 | 中文解释 |
|---|---|
| 承接链 | 需求（R）→ 验收用例（TC）→ 施工任务（plan Task）三段能否逐条对上；任一段缺失即断链 |
| PFX | testcase 里定义的一条提交信息正则，要求「批次号 + 冒号 + 任意动宾 + 数字 + 个文件」，用来判「每批提交都写明文件数」 |
| DEL | PFX 的子集，动宾限定为「删除」，只用于删除批次 |
| barrel | `index.ts` 里 `export * from './x'` 这类汇总再导出；引用索引必须穿透它，否则被再导出的符号会被误当死代码 |
| dynamicNote | 扫描器给每条候选附加的「误报可能性」说明字段；规范要求非动态说明符时必须为空串 |
| argError | plan 为扫描器造的用法错对象（带 `exitCode = 2`）；它只负责造对象，不负责退出 |
| 退出通道 | 出错时走哪条路退出：抛 `fail(2, msg)`（可带码）/ `console.error + process.exit(2)` / 未捕获异常（Node 默认 exit 1） |
| 脏树 | `git status --porcelain --untracked-files=no` 有输出，即存在未提交的被跟踪改动 |
| 判据失能 | 判据扫到 0 个对象或永远不可能命中，却仍报「通过」 |
| 占位符 | 步骤里留待执行者自行填空、或根本不给出可执行内容的动作（如 `<10 个以内文件>`、只有「按需处理」一句） |
| kept / registered / stale | 扫描输出的三个互斥分区：保留项 / 已登记待删或待确认项 / 登记表里本轮未命中项 |

## 1 承接对照

| R | 承接种（plan Task） | TC 用例 | 状态 |
|---|---|---|---|
| R1 | Task 1（md-table）、Task 2（session）、Task 3（status） | TC-R1-01 … TC-R1-12 | 闭环 |
| R2 | Task 7 Step 2（核验附录 A；spec 已有附录 A） | TC-R2-01 … TC-R2-04 | 闭环（验证算式有错，见 P1-3） |
| R3 | Task 4（扫描器）+ Task 5（数据源） | TC-R3-01 … TC-R3-11 | 断裂（无 stdout 人读清单，见 P0-3） |
| R4 | Task 5（人工复核 + baseline） | TC-R4-01 … TC-R4-04 | 部分（缺 confirm 与验证命令，见 P1-10） |
| R5 | Task 6 Step 5（分批删除） | TC-R5-01 … TC-R5-05 | 部分（只删文件、不删符号，见 P1-13） |
| R6 | Task 6 Step 1–4、Step 6 | TC-R6-01 … TC-R6-06 | 部分（前置冲突见 P0-5，缺 3 条验收见 P1-11） |
| R7 | Task 7 Step 1、Step 3 | TC-R7-01 … TC-R7-04 | 部分（正则失能见 P1-1，无编辑步骤见 P1-2） |
| R8 | Task 8（仅观察期；无转正 Task） | TC-R8-01 … TC-R8-05 | 断裂（转正段无落点，见 P0-2） |
| R9 | Task 0（B0 留档）+ Task 9 Step 6 | TC-R9-01 … TC-R9-04 | 部分（缺 3 条验收见 P1-9，消费方写错见 P2-5） |
| R10 | Task 6 Step 5 + Global Constraints | TC-R10-01 … TC-R10-04 | 断裂（提交信息格式冲突，见 P0-1） |

## 2 核对项

| # | 核对项 | 方法 | 结果 | 证据锚 |
|---|---|---|---|---|
| 1 | 承接链完整性（R→TC→Task） | 逐 R 回查 plan 是否有 Task、TC 是否有用例 | miss | R3/R8/R10 断裂，见 §1 与 P0-1/P0-2/P0-3 |
| 2 | 每个 Task 六件齐（Files / Interfaces / 可勾选步骤 / 验证命令 / 完成判据 / 回滚） | 逐 Task 扫九节 | hit | plan:30-77（Task 0）、plan:79-174（Task 1）、plan:176-250（Task 2）、plan:252-348（Task 3）、plan:350-610（Task 4）、plan:612-656（Task 5）、plan:658-722（Task 6）、plan:724-763（Task 7）、plan:765-810（Task 8）、plan:812-875（Task 9），六件均在 |
| 3 | 占位符扫描（TBD / TODO / 按需处理 / 无代码空动作） | Grep 三词 + 逐 Step 读 | hit（无 TBD/TODO） | 三词零命中；但 Task 6 Step 5 的删除清单是占位符，见 P2-6 |
| 4 | `parseFlags` 语义与 spec §5.1 一致（`throw onError` 原样抛、bool 不吞值、equals 形态、位置参数走未知参数） | 逐行读 plan 代码块与 spec 表 | hit | plan:117-140；`throw onError(...)` 见 plan:121/132/137；`bool` 分支 `continue` 不消费 token 见 plan:133-136；`equals` 见 plan:126-130；位置参数落入 `spec[a]` 未命中 → 未知参数，见 plan:131-132；对照 spec:110-114 |
| 5 | md-table 迁移行为等价 | 比 plan 的替换代码与原实现 | hit | plan:150-156 与 `scripts/common/doc/md-table.mjs:14-29` 同文案同通道：`未知参数：`（:25）、`${flag} 缺值`（:18）、`必须给 --json <文件>`（:27）；`main` 已 try/catch，退出码不变（:44-47） |
| 6 | session 迁移行为等价（子命令先剥离） | 读现役 main 与 plan 替换代码 | hit | `scripts/rule-eval/eval/rule-eval-session.mjs:41` 原文 `const o = parseArgs(argv.slice(1))`，plan:215-231 的 `parseArgs` 只收旗标段，与 spec:113「旗标段边界」一致 |
| 7 | status 迁移保留 `equals` 与四码（`bad_arg` / `conflict` / `empty_rules` / `bad_staleness`） | 逐字比 plan 替换码与原实现 | hit（附 P2-7） | plan:300-329 与 `scripts/rule-eval/eval/rule-eval-status.mjs:32/39/43/45/48/50/36` 逐字相同（含 `missing_rule`）；错误优先级变化见 P2-7 |
| 8 | 扫描器 JSON 字段与 spec §5.3 一致（`scannedFiles/candidates/kept/registered/stale`、`file` 相对 `--root`、排序） | 读 plan 的 `main` 与 `scan` | miss | 字段齐（plan:568）；`file` 用 `relative(root, abs)`（plan:528）成立；但 `kept` 未排序（plan:565 vs spec:164），见 P1-4 |
| 9 | 扫描器退出码 0 / 1 / 2 | 读 plan 的 main 分支 | miss | 0/1 分支齐（plan:574-578）；用法错与 `--out` 不可写走未捕获异常 → exit 1，见 P0-4；无超时分支，见 P1-8 |
| 10 | 扫描器输出形态（机器 JSON + 人读清单） | 比对 spec §4.2 与 plan 的 console 调用 | miss | plan:572 只有一行汇总；spec:96 要求「stdout 人读清单（按目录分组）」，见 P0-3 |
| 11 | 扫描器只读与幂等 | 查写盘点与排序 | hit | 唯一写盘为 `writeFileSync(o.out, ...)`（plan:571）；`candidates` 排序固定（plan:563），无时间戳入输出 |
| 12 | barrel 与动态说明符处理 | 读 `collectExports` / `collectTsRefs` | miss | `export *` 产不出 names（plan:424-426、plan:445-448）→ 见 P1-6；`DYNAMIC_RE` 带 `g` 未重置（plan:462/469）→ 见 P1-7 |
| 13 | Task 6 / Task 7 与当前工作树是否冲突或重复改 | 读工作树实体 + 比对 plan 顺序 | miss | `rules/` 已不存在（Glob `rules/**` 零命中）；`scripts/rule-eval/eval/rule-baseline.mjs:60` 已含 `'--rules-dir'`；`docs/architecture.md:24` 已是 `  output/rules/       ──同步──►`；`skills/rule-modeling/SKILL.md:3` 已写 `output/rules/<id>.md`；plan:693-700 仍要求干净树，见 P0-5 |
| 14 | 全局约束逐条（不新增依赖 / 文案零变化 / 每批 ≤10 / 提交信息含 B<n> 与文件数 / 归档不删） | 逐条对 plan 文本 | miss（1 条违约） | 不新增依赖：plan:20（`typescript` 在 `package.json:59` 已核）；文案零变化：plan:19；每批 ≤10：plan:702-709；归档不删：plan:24；**提交信息含文件数违**：plan:73/170/246/344/606/652/806 均无「个文件」，见 P0-1 |
| 15 | 待裁定项 T-1 / T-2 / T-3 未写成定论、未混进验收 | 全文检索 N 数值、stale 验收、观察期 schema | hit | plan:26 原文「T-1 影响 Task 4/8 的 N 口径，执行前若未裁定，按 spec 假设 A-4 的「增量口径」记录但不写死 N」；Task 9 Step 2 只写 `scripts-layout ok（N 个文件）`（plan:837）不给数值；无 stale 验收步骤；无观察期 schema 断言 |
| 16 | 新文件落点是否过布局守卫（命名 / 功能组 / 依赖方向） | 读 `check-scripts-layout.mjs` 的 L3/L4/L5 | hit | `scripts/common/lib/cli-args.mjs`、`scripts/common/checks/check-unused-exports.mjs` 落在 `COMMON_GROUPS`（`scripts/common/checks/check-scripts-layout.mjs:15` 原文 `const COMMON_GROUPS = new Set(['lib', 'checks', 'doc', 'tools'])`），文件名符合 `NAME_RE`（:17）；扫描器只 import 裸包与同属 common 的模块，不触发 `E_DEP_COMMON_TO_SKILL`（:156） |
| 17 | 新接线是否与既有门禁段冲突（段号 / tmp 收尾 / 退出码） | 读 `check-all.mjs` | miss（段号重名） | plan:780 段标注 `②.7`，而 `scripts/check-all.mjs:322` 已有 `// ②.7 S-C 卡面形状守卫`，见 P2-1；写盘落仓库根 `tmp/`（`scripts/check-all.mjs:556` 收尾检查只看 `.session/tmp`），不冲突 |

### 2.1 抽核清单（锚实读，非臆造）

| # | 锚 | 原文摘句 | 结论 |
|---|---|---|---|
| 1 | `scripts/common/doc/md-table.mjs:18` | `if (v === undefined \|\| v === '' \|\| v.startsWith('--')) throw fail(2, ${flag} 缺值)` | 与 plan:119-123 的 `valueOf` 逐字同判 |
| 2 | `scripts/common/doc/md-table.mjs:25` | `else throw fail(2, 未知参数：${a})` | 与 plan:132 同文案 |
| 3 | `scripts/rule-eval/eval/rule-eval-session.mjs:41` | `const o = parseArgs(argv.slice(1))` | 子命令先剥离，plan:215 接法不破坏 spec:113 |
| 4 | `scripts/rule-eval/eval/rule-eval-status.mjs:32` | `if (!/^[A-Za-z0-9._-]{1,64}$/.test(v)) throw fail(2, --current-model 非法：需匹配 [A-Za-z0-9._-]{1,64}（收到 ${JSON.stringify(v)}）, 'bad_arg')` | 与 plan:313-315 逐字同 |
| 5 | `scripts/rule-eval/eval/rule-eval-status.mjs:36` | `else if (a.startsWith('--report-staleness=')) o.staleness = a.slice('--report-staleness='.length)` | equals 形态存在；plan:126-129 的 `slice(eqFlag.length + 1)` 等价 |
| 6 | `scripts/rule-eval/eval/rule-baseline.mjs:55-56` | 原文 `const dirty = execFileSync('git', ['--no-optional-locks', 'status', '--porcelain', '--untracked-files=no'], { cwd: REPO, encoding: 'utf8' }).trim()` / `if (dirty) { console.error(DirtyWorkTree: ${dirty.split(/\r?\n/)[0]}); process.exit(2) }` | 脏树即 exit 2，plan:697-700 的「先提交、再跑」必须成立 |
| 7 | `scripts/rule-eval/eval/rule-baseline.mjs:60` | 原文含 `'--rules-dir', rulesDir(REPO)` | 工作树已改（未提交），plan:664 的「若已有则只核验」成立 |
| 8 | `scripts/check-all.mjs:322` | `// ②.7 S-C 卡面形状守卫（spec §11.2 #7 #8 / §11.3 / §11.5）：三态只在「本席清单」表头声明 + trigger.kind 四型。` | 段号 ②.7 已被占用 |
| 9 | `scripts/check-all.mjs:810` | `console.log('check 全部通过')` | plan:25 的判据锚真实 |
| 10 | `docs/architecture.md:24` | `  output/rules/       ──同步──►  ~\.trae-cn\user_rules\` | R7 的 B3 改动已在工作树 |
| 11 | `skills/rule-modeling/SKILL.md:3` | 原文含 `渲染成 output/rules/<id>.md 并过 gate` | 同上 |
| 12 | `.gitignore:29` / `.gitignore:33` | `tmp/` / `output/` | plan:34、Task 8 扫描产物落 `tmp/` 不污染仓库 |
| 13 | `package.json:42` / `:58` / `:59` | `"rules:score": "node scripts/rule-eval/eval/rule-baseline.mjs --check-only --out tmp/score-after",` / `"@types/node": "^26.6.11",` / `"typescript": "^7.0.2"` | plan:20「不新增依赖」成立；V-7 的入口命令真实 |
| 14 | Glob `rules/**`（仓库根） | 0 条命中 | 根 `rules/` 已在工作树删除（未提交） |
| 15 | `scripts/check-all.mjs:556` | `const tmpDir = join(SESSION_DIR, 'tmp')` | ⑤ 段查的是 `.session/tmp`，扫描器写仓库根 `tmp/` 不冲突 |

## 3 打回清单

| # | 级别 | 问题 | 依据（plan 行 / 原文） | 建议改法 |
|---|---|---|---|---|
| P0-1 | P0 | R10 承接断裂：TC-R10-01 要求该范围内**每一条**提交都匹配 PFX，而 plan 只有 B3 两处带「个文件」，其余 7 处提交信息均不含文件数，执行完必判红 | TC:281 判据「逐行匹配 `/^B[0-6](\.\d+)?: .*\d+ 个文件/`；任一行不匹配判红」、PFX 定义 TC:198；plan:73 `B0: 冻结基线（HEAD + 三目录计数）`、plan:170 `B4: 抽出 parseFlags 并迁移 md-table（文案零变化）`、plan:246、plan:344、plan:606 `B1: 新增只读未使用导出扫描器（观察期不判红）`、plan:652 `B2: 登记 baseline（删/留/需确认，逐条带理由）`、plan:806 `B6: 接线未使用导出扫描（观察期，不判红）`、plan:759 的「（2 文件）」也不匹配 `\d+ 个文件` | 把每个 Task 的提交信息统一成 `B<n>: <动宾> <k> 个文件 …`（B0/B1/B2/B4/B6 都补文件数），或先在 TC 修订同一格式（不可由 plan 单方降级判据） |
| P0-2 | P0 | R8 转正段无落点：plan 只写观察期，`--strict` 实现后没有任何步骤验证 exit 0 / 1 与 `file:symbol 新增` 输出；TC-R8-02/03/04 无对应 Task | plan:7 原文「门禁接线分观察期与转正两段」但 plan:765-810 只有观察期；plan:574-577 的 strict 分支无验证步骤；TC:255（A/B 夹具 0/1）、TC:256（C 夹具 0）、TC:257（三类证据） | 增 Task 8.5：接线 `--strict`，用 TC §3.8 的 A/B/C 夹具断言 0/1/0，并按 TC-R8-04 落三类证据之一；若本批不做，须在 plan 明写「转正不在本批，TC-R8-02/03/04 记 blocked」并交用户裁定 |
| P0-3 | P0 | 扫描器没有 stdout 人读清单（按目录分组），只有一行汇总与一条失能提示；spec §4.2 与 TC-R3-01/03 都把它当硬判据 | plan:572 唯一的人读输出为 console.log([unused-exports] scanned=…)；spec:96 原文「输出：`tmp/unused-exports.json`（机器）+ stdout 人读清单（按目录分组）」；TC:173 判据「stdout 有以 `src/` 开头的分组行（`Select-String -Pattern '^src/'` 命中）」；TC:175 判据「stdout 人读清单含 `foo` 行」 | 在 `main` 里按 `file` 的目录前缀分组打印候选（如 `src/…:symbol`），保留现有汇总行；不得改 TC 降级 |
| P0-4 | P0 | 扫描器用法错退出码不是 2：`parseArgs` 抛出的 `argError` 在 `main` 里无 try/catch，异常未捕获 → Node 以 exit 1 结束并带栈；`--out` 不可写同样落 exit 1 | plan:542-545 原文 `const o = parseArgs(argv)` / `if (!existsSync(o.root))`，`parseArgs` 调用在 try 之外；plan:388-392 的 `argError` 只造对象不退出；spec:133 退出码表原文「2 \| 用法错 / `--root` 不存在 / baseline 解析失败 / `--out` 不可写」 | `main` 整体包 try/catch：捕获后按 `e.exitCode ?? 2` 输出 `InvalidInput: <msg>` 并 return 2；写盘失败归同一分支 |
| P0-5 | P0 | Task 6 的「干净树」前置与当前工作树冲突：`rules/` 已删、`rule-baseline.mjs` 已补 `--rules-dir`、两处路径已改（均未提交），而 plan 把这些提交排在 Task 7 → Task 6 Step 4 的 `rules:score` 必报 `DirtyWorkTree:`，V-7 必红 | plan:693-700 原文「先提交本批，再跑」「`git status --porcelain --untracked-files=no`」Expected 空输出；工作树实读：Glob `rules/**` 零命中、`scripts/rule-eval/eval/rule-baseline.mjs:60` 含 `'--rules-dir'`、`docs/architecture.md:24` 与 `skills/rule-modeling/SKILL.md:3` 已改；`scripts/rule-eval/eval/rule-baseline.mjs:56` 脏树即 exit 2；spec:355（A-7）已记「实施时按 B3 批次提交收口，不重复改」 | 把 Task 7 的路径提交前移为 Task 6.0（先提交 4 个既有改动文件），或 Task 6 Step 1 明确列出「须先提交的 4 个文件」再核 `--untracked-files=no`；Task 7 改为纯核验 |
| P1-1 | P1 | Task 7 Step 1 第三条 `rg` 永远不可能命中，属判据失能：该式要求 `/rules/` 前有非 `t` 字符，行首裸写 `rules/<id>.md` 没有前导 `/`，故「旧写法零命中」在任何实现下都成立 | plan:743 原文 `rg -n "(^\|[^t])/rules/<id>\.md" skills/rule-modeling/SKILL.md`；TC:223 已改为 `rg -n "(^\|[^/[:alnum:]_-])rules/<id>\.md"` + 独立 `rg -n "^rules/<id>\.md"` 两条 | 照抄 TC-R7-01 的双条判据（含独立行首断言），不要退回旧正则 |
| P1-2 | P1 | Task 7 没有「改」的步骤：Step 1/2 全是 `rg` 核验，Step 3 直接 `git add`；从干净树执行时没有编辑指令，只覆盖「工作树已改」这一个分支 | plan:737-760（Step 1 核验、Step 2 核验、Step 3 提交，无编辑动作）；spec:233 原文「路径串 \| `rules/<id>.md`（2 处） \| `output/rules/<id>.md`」 | 增一步：把两处 `rules/<id>.md` 替换为 `output/rules/<id>.md`（只改字符串），再做零命中核验 |
| P1-3 | P1 | Task 7 Step 2 的算式错：迁移完成后 `^function parseArgs` 应为 11 行（14 − 3），plan 写「与 14 行相减后一致」 | plan:753 原文「表内 11 行与 `rg -n "^function parseArgs" scripts` 的 14 行相减后一致（3 份已迁）」；TC:162 判据「`rg -n "^function parseArgs" scripts` 行数 = 11」 | 改为「= 11 行，且三份已迁文件零命中」 |
| P1-4 | P1 | `kept` 未按 `(file, symbol)` 字典序输出，与 spec 的排序义务不符（`candidates` 排了，`kept` 直接继承 baseline 顺序） | plan:565 原文 `const kept = baseline.filter((b) => b.decision === 'keep' && hit(b))`；spec:164 原文「排序：`candidates` 与 `kept` 均按 `(file, symbol)` 字典序」 | 输出前对 `kept` 套用同一比较器（`registered`/`stale` 建议一并排） |
| P1-5 | P1 | `dynamicNote` 用「全仓只要有一处非字面量 import」的全局布尔填充**每一条**候选，违反「非动态说明符时必须是空串」 | plan:532 原文 `const note = dynamic ? '存在非字面量动态 import，可能误报' : ''`、plan:562 `dynamicNote: s.note`；TC:116 契约原文「非动态说明符时必须是空串，动态说明符时必须非空」；spec:218（F-8） | 按候选粒度判：只有确实来自动态说明符链路的符号才给非空说明，其余保持空串 |
| P1-6 | P1 | barrel 未穿透：`export * from './x'` 在导出收集与引用收集两侧都产不出 `names`，被再导出的符号会被误判成候选；spec 术语表明确要求「引用索引要穿透它」 | plan:424-426（命名导出才收）、plan:445-448（`exportClause` 为空即不收名字）；spec:40 原文「barrel \| `index.ts` 里 `export * from './x'` 这类汇总再导出，引用索引要穿透它」；PRD:144 | 对 `export * from` 记「目标模块整模块被引用」（进 `wild` 集合），或按 barrel 递归展开 |
| P1-7 | P1 | `DYNAMIC_RE` 带 `g` 且跨文件复用：`RegExp.test` 会推进 `lastIndex`，第二个文件起可能漏判动态 import，导致 `dynamicNote` 变空而失守 F-8 | plan:462 原文 `const DYNAMIC_RE = /import\(\s*(?!['"])/g`、plan:469 原文 `dynamic: DYNAMIC_RE.test(text)`（未重置 `lastIndex`） | 每次使用前 `DYNAMIC_RE.lastIndex = 0`，或去掉 `g` |
| P1-8 | P1 | 扫描器没有 60s 超时与 `Timeout:` 前缀：spec 把它写进了退出码表与性能预算，plan 无任何计时分支 | plan:542-579（无计时/无超时分支）；spec:134 原文「2（`Timeout:` 前缀） \| 单次扫描超过 60s」；spec:137、spec:246 | 增超时分支：超时以 exit 2 退出且 stderr 首词为 `Timeout:` |
| P1-9 | P1 | R9 弱承接：plan 没有 TC-R9-02（definitions 三份 `.gitkeep`）、TC-R9-03（四类目录禁删）、TC-R9-04（`git ls-files output tmp .session dist` 零输出）的执行步骤 | plan:814-875（Task 9 只 Step 6 比三目录计数）；TC:273、TC:274、TC:275 | Task 9 增三条判据（`.gitkeep` 计数 = 3 / 删除行零命中 / 四目录无被跟踪文件） |
| P1-10 | P1 | R4 弱承接：plan 不要求 baseline 含 `confirm` 项（TC-R4-04 的前置），也没有 TC-R4-02/04 的验证命令；Task 5 只保证「至少一条 keep」 | plan:624-656（Step 3 只要求 `kept` 计数 ≥ 1）；TC:190（需要 1 条 keep）、TC:192（需要 1 条 confirm）、TC:189（三态 + reason 非空） | Task 5 增一步：三类 `decision` 各至少 1 条，并附 TC-R4-01/02/04 的 `node -e` 判据 |
| P1-11 | P1 | R6 验收只到 V-7，缺 TC-R6-04/05/06（不传 `--rules-dir` 的失效形态、冷克隆无 `output/rules`、`--rules-dir` 指到不存在目录不得静默通过） | plan:693-721（只有 Step 4 的 V-7 与 Step 6 的目录检查）；TC:215、TC:216、TC:217 | Task 9 增这三条命令与判定（含 `DirtyWorkTree:` 记 blocked 的口径） |
| P1-12 | P1 | Task 9 Step 6 的 `node -e` 在 PowerShell 下不可照抄：内层 `\"` 不是 PowerShell 的转义，双引号会提前截断参数 | plan:870 原文含 `execSync('powershell -NoProfile -Command \"(Get-ChildItem '+d+' -Filter *.md).Count\"'` | 改用 TC-R9-01 已给的单行 `node -e`（纯 `readdirSync` + `.endsWith('.md')`），或落成 `.mjs` 脚本 |
| P1-13 | P1 | R5 只承接「删文件」，未承接「删未使用导出（符号级）」：Task 6 Step 5 只有 `git rm <文件>`，baseline 里 `(file,symbol)` 的符号级 `delete` 无步骤 | plan:702-709（每批只有 `git rm` + `npm run check` + commit）；PRD:190 原文「按清单删未使用导出与文件（每批 ≤10 个）」；spec:197 | 增一步「按 baseline 的符号级 delete 删 export 声明」，判据用逐批 `npm run check` + 定向测试 |
| P2-1 | P2 | Task 8 的段号 `②.7` 与既有段重名，接线后 `check-all.mjs` 会出现两个 ②.7 | plan:780 原文 `// ②.7 未使用导出（观察期：只打印，不判红；转正后再加 --strict）`；`scripts/check-all.mjs:322` 原文 `// ②.7 S-C 卡面形状守卫…` | 改为 ②.8（或 ②.51 之类未占用号） |
| P2-2 | P2 | Task 1 Step 2 标题「先写失败断言」与预期自相矛盾：预期自己承认「现有实现可过」 | plan:92 标题、plan:109 原文「FAIL（`--json 缺值` 现有实现可过，此步用于确认测试真的执行；若已过则跳到 Step 3 并保留断言）」 | 标题改为「先加断言并确认测试确实执行」 |
| P2-3 | P2 | 引用索引未覆盖 `skills/`：PRD 要求对 `src/ + scripts/ + skills/` 建引用索引，plan 只扫 `src` 与 `scripts` | plan:511-524（只有 `walk(join(root,'src'))` 与 `walk(join(root,'scripts'))`）；PRD:144；spec:356（A-8 只免 `scripts` 建 AST，未免 `skills`） | 补 `skills/` 文本索引，或在 plan 写明「本批不扫 skills」并列出理由 |
| P2-4 | P2 | 缺 TC-R3-11 的依赖核对步骤：全局约束写了「不新增依赖」，但终验没有对应命令 | plan:20（约束）；TC:183（判据：键集合 = `@seedhuang/retro-skills-utils` / `@types/node,typescript`，全文不含 `knip`）；plan:814-875 无此步 | Task 9 增一条 `package.json` 键集合断言 |
| P2-5 | P2 | Task 0 把留档物的消费方写成「Task 9 的 V-6」，但 V-6 是目录级删除判定、不读 `counts`；真正读它的是 TC-R9-01 | plan:37 原文「供 Task 9 的 V-6 与 testcase TC-R9-01 读取」；spec:292（V-6 原文只涉 `git status --porcelain` 与 PRD §1.4） | 改为「供 TC-R9-01（R9 归档未减少）读取」 |
| P2-6 | P2 | Task 6 Step 5 的删除动作是占位符，只有 `<10 个以内文件>`，没有一条可照抄的批次命令示例 | plan:706-709 原文 `git rm <10 个以内文件>` | 给一条具体示例（列出 3–5 个文件名的 `git rm` 行 + 提交行），其余批次按同形态复制 |
| P2-7 | P2 | status 迁移改变错误优先级：`--current-model` 的合法性校验从循环内移到循环后，`--current-model 非法 --bogus` 会先报「未知参数」而不是 `--current-model 非法`（文案与码都不变，但先报哪条变了） | plan:310-315（校验在 `parseFlags` 之后）；`scripts/rule-eval/eval/rule-eval-status.mjs:30-34`（校验在循环内、遇 `--bogus` 之前） | 在 plan 注明「错误优先级不保证逐条一致」，或把该校验挪回逐旗标处理路径 |

## 4 计数与签署

P0 = 5；P1 = 13；P2 = 7

reviewer-audit / 2026-12-04

---

## 附录 A 过程闭环（A 节）

| # | 核对项 | 核对内容 | 结果 | 证据 |
|---|---|---|---|---|
| A1 | 终态对账 | 核对前轮承诺是否在本轮清单 | na（plan 属首轮，无前轮承诺可对账） | 本文件为 plan 首审；`round-check.md` 只含 testcase（§1–§7）与 spec（§8–§9）的轮次 |
| A2 | P0P1 清零 | 复算 P0 / P1 是否已清 | miss | P0 = 5（§3 P0-1…P0-5）、P1 = 13（§3 P1-1…P1-13） |
| A3 | 落点抽查 ≥3 | 抽 3 个锚回读原文 | hit | plan:780 的 `②.7` 与 `scripts/check-all.mjs:322` 原文重名；plan:572 只有一行汇总，对不上 spec:96「stdout 人读清单（按目录分组）」；plan:743 的正则与 TC:223 已修正版不同且恒零命中 |
| A4 | P2 三态齐 | 7 条 P2 是否都给了级别 / 依据 / 可执行改法 | hit | §3 P2-1…P2-7 均含三项 |
| A5 | 数字一致 | 求和 = 打回清单行数 | hit | 5 + 13 + 7 = 25 = §3 行数 25 |
| A6 | 升级项终裁 | 是否有需用户终裁的升级项 | na（本席无裁决权；T-1/T-2/T-3 仍留在 TC §5.2 与 spec 附录 B，本轮未升级） | TC:317-319；spec:392-395 |

## 附录 B 按完成判据逐交付物核对（B 节）

| 交付物 | 完成判据核对 | 结果 | 证据 |
|---|---|---|---|
| Task 0 B0 基线冻结 | 留档路径 / schema / 三目录计数口径与 TC-R9-01 一致；仅消费方写错 | hit（附 P2-5） | plan:33-37、plan:52-59；TC:262-268 |
| Task 1 抽出 parseFlags | 文案与退出码逐字不变；测试可从无到有 | hit | plan:117-140、plan:150-156；`scripts/common/doc/md-table.mjs:18/25/27` |
| Task 2 session 迁移 | 子命令先剥离，缺值文案不变 | hit | plan:215-231；`scripts/rule-eval/eval/rule-eval-session.mjs:40-41` |
| Task 3 status 迁移 | equals 与四码保留 | hit（附 P2-7） | plan:300-329；`scripts/rule-eval/eval/rule-eval-status.mjs:36/39/43/45/48/50` |
| Task 4 扫描器 | JSON 字段齐、只读、幂等成立；但人读清单缺失、退出码 2 失守、排序与 dynamicNote 违约、无超时、barrel 与 `/g` 两处实现缺陷 | miss | plan:372-581；spec:96、spec:133-137、spec:164、spec:218；TC:116、TC:173 |
| Task 5 人工复核 | 能产出 baseline，但缺 confirm 与命中验证命令 | miss | plan:624-656；TC:189-192 |
| Task 6 删除批次 | 分批与回滚成立；但干净树前置与工作树冲突、符号级删除无步骤 | miss | plan:671-721；`scripts/rule-eval/eval/rule-baseline.mjs:55-56`；PRD:190 |
| Task 7 引用对齐 | 提交动作齐；但正则失能、无编辑步骤、算式错 | miss | plan:737-760；TC:162、TC:223 |
| Task 8 门禁接线 | 观察期段可落地；但转正段无落点、段号重名 | miss | plan:776-810；`scripts/check-all.mjs:322`；TC:255-257 |
| Task 9 终验 | V-1…V-7 命令齐；但缺 R4/R6/R9 的 6 条验收，且 Step 6 的 `node -e` 不可照抄 | miss | plan:814-875；TC:190-192、TC:215-217、TC:272-275 |

## 附录 C 本席清单自核与交付物自检

| # | 条目 | 核对 | 结果 | 证据 |
|---|---|---|---|---|
| 1 | 审计席卡：卡片合规核对 | 核对问题卡字段覆盖 / 建议解法 / 原文引句 | na（本审计对象是 plan 文档，本轮无问题卡实例） | §3 打回清单是审计条目，不是问题卡 |
| 2 | 审计席卡：级别匹配核对 | 核对冲突证据 ≥2 与触发序列 | na（无冲突证据卡） | 同上 |
| 3 | 审计席卡：答辩合规核对 | 核对答辩判定 / 修法落点 | na（无答辩环节） | 同上 |
| 4 | 审计席卡：计数一致核对 | 复算求和 = 卡片数 | hit | §4「5 + 13 + 7 = 25」与 §3 的 25 行一致（附录 A5 同结论） |
| 5 | 审计席卡：轮际对账核对 | 核对承诺是否全在本轮清单 | na（plan 首轮，无前轮承诺） | 附录 A1 |
| 6 | 审计席卡：落点真实核对 | 抽查锚点行存在 | hit | §2.1 十五组锚全部实读；3 组用于 A3 |
| 7 | 审计席卡：证据复算核对 | 重放记录输出与实际输出首行 | na（本席未执行命令，本轮为静态文档审计与源码抽核） | 本文件「本席声明」段 |
| 8 | 审计席卡：转录逐字核对 | 比对 gate-record 摘句行号 | na（本审计不涉及 gate-record 转录） | 同上 |
| 9 | 交付物自检：正文依据锚 | 依据锚 ≥2 项、来自 ≥2 个文件 | hit | §3 依据列同时引 plan / TC / spec / PRD / `scripts/` 源码，≥5 个来源 |
| 10 | 交付物自检：结论行带锚 | 每条结论均带锚 | hit | §3 25 行每条含 `plan:N` 或 `TC:N` / `spec:N` / 源码行号 |
| 11 | 交付物自检：术语中文解释 | 术语表解释列非空 | hit | §0 共 11 行，解释列均非空 |
| 12 | 交付物自检：正文问题项 | 问题项为空时才写「全过、无问题」 | na（正文问题项非空：P0 5 / P1 13 / P2 7，该句不适用） | §3 共 25 条 |
| 13 | 交付物自检：附录问题项 | 同上 | na（本文件无附录问题项这一节） | 附录 A/B/C 均为核对表，不含问题项 |

---

## 5 第 2 轮核对（reviewer-audit）

> 轮次：2
> 结论：打回

> 锚简写同前：`plan:N` = `docs/superpowers/plans/2026-12-04-retro-skills-redundancy-slimming.md:第 N 行`（第 2 轮重写稿，共 1035 行）；`TC:N`、`spec:N` 同前。
> 本席声明：本轮只读 plan / spec / TC / 源码，只写本文件；未跑 `npm run check`、未 commit、未改 plan 与 TC；越界处置动作 0 项。

### 5.1 第 1 轮问题关闭情况

| 编号 | 级别 | 关闭？ | 证据（plan 行 + 原文摘句） |
|---|---|---|---|
| P0-1 | P0 | 是 | plan:24 原文「**提交信息统一格式**：`B<n>[.<m>]: <动宾> <k> 个文件`（正则 `/^B[0-6](\.\d+)?: .*\d+ 个文件/`，与 TC-R10-01 同口径）」；11 条 `git commit` 中 10 条匹配（逐条见 5.2 第 1 行），仅 plan:861 是模板占位（另记 P2，见 5.3-7） |
| P0-2 | P0 | 是 | plan:936 原文「**转正不在本批**；TC-R8-02/03/04 记 blocked，原因 = 转正条件（3 次带新增导出的改动 + 10 次 check + 2 周）未满足；由用户裁定是否提前转正」；`--strict` 机制自测见 plan:913-932 |
| P0-3 | P0 | 是 | plan:626-635 原文「`const groups = new Map()`…`for (const g of [...groups.keys()].sort()) { console.log(g)`…`console.log(\`  ${c.file}:${c.symbol}\`)`」 |
| P0-4 | P0 | 是 | plan:646-653 原文「`try { process.exitCode = run(process.argv.slice(2)) } catch (e) { console.error(e.message); process.exitCode = e.exitCode ?? 2 }`」；`argError` 带 `exitCode = 2`（plan:390-394），`--out` 写失败无 `exitCode` → 落 2 |
| P0-5 | P0 | 是 | Task 6（引用对齐）已前移到 Task 7（规则库迁移）之前；plan:805-816 原文「`git add -A rules/.gitkeep scripts/rule-eval/eval/rule-baseline.mjs`」「`git commit -m "B3.1: 删除根 rules 并修正评分链 2 个文件"`」→ 然后 `git status --porcelain --untracked-files=no` |
| P1-1 | P1 | 是 | plan:755-756 原文 `rg -n "^rules/<id>\.md" skills/rule-modeling/SKILL.md` 与 `rg -n "(^\|[^/[:alnum:]_-])rules/<id>\.md" …`；plan:760 Expected「前两条零命中」 |
| P1-2 | P1 | 是 | plan:749 原文「把 `skills/rule-modeling/SKILL.md:3` 的 `渲染成 rules/<id>.md 并过 gate` 改为 `渲染成 output/rules/<id>.md 并过 gate`；把第 27 步的 … 改为 …」 |
| P1-3 | P1 | 是（算式已消失） | plan:751-760 已无「14 行相减」，改为四条 `rg` + 正负计数；但该步整体不再核 R2，连带断链见 5.3-3 |
| P1-4 | P1 | 是 | plan:613 原文「`const kept = baseline.filter((b) => b.decision === 'keep' && hit(b)).sort(byPath)`」（`registered`/`stale` 同样 `.sort(byPath)`，plan:614-615） |
| P1-5 | P1 | 部分 | plan:606 原文「`const noteOf = (x) => (s.dynamicFiles.has(x.abs) ? '疑似由动态说明符引用，需人工确认' : '')`」已改为按文件粒度；但 `dynamicFiles` 由「含非字面量 import 的文件里所有相对字符串字面量」反推（plan:518-525、536-543、547-554），降级见 5.3-6 |
| P1-6 | P1 | 部分 | plan:450-452 原文「`} else { names.push('*') }`」→ `wild.add(target)`（plan:511）：假候选消失，但整文件白名单化，见 5.3-4 |
| P1-7 | P1 | 是 | plan:468 原文「`const DYNAMIC_RE = /import\(\s*(?!['"])/`」（已去 `g`，`test` 不再推进 `lastIndex`） |
| P1-8 | P1 | 是 | plan:386「`const BUDGET_MS = 60_000`」+ plan:618-622「`const e = new Error(\`Timeout: 扫描超过 ${BUDGET_MS}ms\`)`…`e.exitCode = 2`…`throw e`」 |
| P1-9 | P1 | 是 | plan:1001-1016（Step 5：三目录 `*.md` 计数、`.gitkeep` 计数 = 3、`git ls-files output tmp .session dist` 零输出；Step 6：删除行核验） |
| P1-10 | P1 | 部分 | plan:705-723 已硬化三态与 `reason`（plan:721 原文「`if(!(s.has('keep')&&s.has('delete')&&s.has('confirm')))process.exit(1)`」）；仍缺 TC-R4-02/04 的机判命令，见 5.3-1 |
| P1-11 | P1 | 部分 | plan:987-999 只给 TC-R6-04 的一条 `scs check rules` 命令且未落盘；TC-R6-05/06 无任何命令，见 5.3-2 |
| P1-12 | P1 | 是 | plan:1004 原文「`node -e "const fs=require('fs');…readdirSync(d).filter(f=>f.endsWith('.md'))…"`」（纯单引号，无内层 `\"`） |
| P1-13 | P1 | 是 | plan:847 原文「文件整体无其它读者 → 删文件；仅某个导出声明的 → 删该 export（保留其余代码）」+ plan:857「符号级删除只去掉 `export` 关键字并跑定向测试」 |
| P2-1 | P2 | 是 | plan:888 原文「插入观察期段（段号用 ②.8，避开已被占用的 ②.7）」+ plan:891 注释 `// ②.8 未使用导出（观察期…）` |
| P2-2 | P2 | 是 | plan:92 原文「**Step 1: 补断言并确认测试确实执行**」；plan:109 原文「`# fail 0`（该断言对现实现即成立，作为迁移后的守卫）」 |
| P2-3 | P2 | 是 | plan:557-569 原文「`// skills/ 文本索引：Markdown 里以字符串出现的 src 路径视为引用（PRD:144）`」（整文件 `wild` 的副作用见 5.3-4） |
| P2-4 | P2 | 是 | plan:1018-1023（Step 7 依赖断言：键集合 = `@seedhuang/retro-skills-utils,@types/node,typescript` 且不含 `knip`） |
| P2-5 | P2 | 是 | plan:38 原文「**供 TC-R9-01（R9 归档未减少）读取**」 |
| P2-6 | P2 | 部分 | plan:848-849 的示例文件 `src/docgen/example-a.ts` / `example-b.ts` 在仓内不存在（Glob `src/docgen/example-*.ts` 零命中）；plan:861 仍为 `B3.2: 删除 <k> 个文件（批 <n>）`，见 5.3-7 |
| P2-7 | P2 | 是 | plan:330 原文「已知口径差：`--current-model` 的合法性校验由「循环内」移到「解析后」…文案与码不变，仅错误优先级不保证逐条一致；不写断言锁定该顺序」 |

### 5.2 关键验算

| 项 | 验算过程 | 结果 |
|---|---|---|
| 提交信息逐条匹配 `/^B[0-6](\.\d+)?: .*\d+ 个文件/` | 11 条 `git commit` 逐条过式：plan:73 `B0: 冻结基线（HEAD 与三目录计数） 1 个文件` 匹配；plan:170 `B4: … 3 个文件` 匹配；plan:246 `B4.1: … 2 个文件` 匹配；plan:344 `B4.2: … 2 个文件` 匹配；plan:678 `B1: … 2 个文件` 匹配；plan:729 `B2: … 2 个文件` 匹配；plan:774 `B3: … 2 个文件` 匹配；plan:809 `B3.1: … 2 个文件` 匹配；plan:851 `B3.2: 删除 2 个文件（批 1）` 匹配；plan:861 `B3.2: 删除 <k> 个文件（批 <n>）` **不匹配**（占位符非数字）；plan:942 `B6: … 1 个文件` 匹配 | 10/11 匹配；残留为模板占位（P2，见 5.3-7） |
| 扫描器把用法错 / IO 错压到 exit 2 | `run` 内 `parseArgs`（plan:590）、`--root` 不存在（plan:591-595，带 `exitCode = 2`）、baseline 解析失败（plan:597-602，赋 `exitCode = 2`）、超时（plan:618-622，赋 2）全部 `throw`；外层 plan:646-652 `catch` 取 `e.exitCode ?? 2`。`--out` 写失败抛 `EACCES` 等原生错（`e.exitCode` 为 undefined）→ 落 2 | 通过（`--bogus` → 2、`--out` 不可写 → 2） |
| stdout 按目录分组且候选行含 `file:symbol` | plan:628 组键 = c.file.split('/')[0] + '/'；扫描面只有 `root/src`，故组名恒为 `src/`；plan:632-635 先 `console.log(g)` 再 console.log('  ' + c.file + ':' + c.symbol)。夹具 `<fixture>/zero/src/probe.ts` → `src/` + `  src/probe.ts:foo` | 通过（`^src/` 与 `foo` 均可命中；单组退化但不违 spec） |
| Task 6 先提交、Task 7 后提交，再跑 `rules:score` 时树是否干净 | Task 6 提交 `skills/rule-modeling/SKILL.md` + `docs/architecture.md`（plan:773-774）；Task 7 提交 `rules/.gitkeep` 删除 + `rule-baseline.mjs`（plan:808-809）；其余在 Task 0-5 各自提交。`tmp/b0-check.log` 被 `.gitignore:29` 忽略 → `--untracked-files=no` 视为空 | 通过（前提：Task 0-5 按各自 Step 提交，无额外被跟踪改动） |
| 夹具 A/B/C 与 `--strict` 契约是否与代码一致 | A：export 集 {alpha(a1), beta(a2)}，baseline 1 条 keep(alpha) → `candidates` = {beta} = 1，`1 > 1` 假 → exit 0；B：{alpha, beta, gamma}，baseline 同 A → `candidates` = 2，`2 > 1` 真 → exit 1，stderr 逐行 `file:symbol 新增` → `src/a3.ts:gamma 新增`；C：三条全 keep 且全命中 → `candidates` = 0、`kept` = 3，`0 > 3` 假 → exit 0（plan:932 期望序列 `0 / 1 / 0`、`A=1`、`C=0/kept=3`） | 通过（0 / 1 / 0 与代码一致） |
| 转正记 blocked 是否满足「不得把未做写成已做」 | plan:886 原文「`--strict` 机制用夹具验证」；plan:936 原文「**转正不在本批**；TC-R8-02/03/04 记 blocked」；plan:1032 自检同样写「转正记 blocked」 | 通过（机制自测 ≠ 转正，且 blocked 明写） |
| check-all 接线后首行口径是否与验收预期一致 | plan:900 只打首行 `console.log((r.stdout \|\| '').split(/\r?\n/)[0])`；而扫描器首行是组名 `src/`（plan:632-633 先于汇总行 plan:636）；plan:911 却 Expected「输出含 `[unused-exports] scanned=` 行（TC-R8-01）」 | 不一致（见 5.3-5） |
| `wild` 整文件化的实际命中面 | `export *` 在 `src/` 仅 1 处：`src/docgen/builders/agents/cli.ts:2` 原文 `export * from '../cli.ts'` → `wild.add(src/docgen/cli.ts)`；skills 内 `src/....ts` 路径串按检索式 `src/[A-Za-z0-9._/-]+\.ts` 命中 ≥20 行（含 `src/docgen/models/shared/operators.ts`、`definitions.ts`、`layouts.ts`、`registry/manifest.ts`、`infra/render.ts`）→ 这些文件整体进 `wild`（plan:567） | 命中面 ≥21 个文件（见 5.3-4，P1） |
| `skip` 正则是否误伤 | plan:605 原文「`const skip = (rel) => rel === 'src/index.ts' \|\| /(^\|/)test\//.test(rel) \|\| rel.endsWith('.test.ts')`」：`contest/`、`test-utils/` 均不满足「`test/` 前是行首或 `/`」；仅 `src/.../test/` 与 `*.test.ts` 被跳 | 无误伤（不记问题） |

### 5.3 新引入问题

| # | 级别 | 问题 | 依据 | 建议 |
|---|---|---|---|---|
| 1 | P1 | R4 的验收命令仍缺：三态已硬化，但 TC-R4-02（keep 项不进 `candidates`、进 `kept` 恰 1 次）与 TC-R4-04（`confirm` 项不得进删除集合）没有机判命令；TC-R4-04 的判据要读 `tmp/deleted.txt`，而 plan 全程不生成该文件 | plan:716-723（只核三态与 `reason`，`kept ≥ 1` 靠人眼看汇总行）；TC:190、TC:192；plan 全文无 `deleted.txt` | Task 10 增：`git log --diff-filter=D --name-only <B0..HEAD> > tmp/deleted.txt` 与 TC-R4-02/04 的两条 `node -e` |
| 2 | P1 | R6 的三种失效形态仍缺：`scs check rules` 命令未把 JSON 落盘（因而甲支「`files.length === 0`」无从解析），且 TC-R6-05（冷克隆无 `output/rules`）与 TC-R6-06（`--rules-dir` 指到不存在目录）完全没有命令 | plan:995-999（原文「另两条（TC-R6-04 / TC-R6-05）」但只给一条命令，Expected 要求 `files.length === 0`）；TC:215、TC:216、TC:217 | 补 `> tmp/scs-default.json` 与 `node -e` 解析；补 `node scripts/rule-eval/eval/rule-baseline.mjs --check-only --out tmp/probe`（exit 必须 = 2、不落 `baseline.json`）与冷克隆分支 |
| 3 | P0 | **R2 承接断裂（回归）**：第 1 轮 R2 由「Task 7 Step 2 核验附录 A」承接，重写后该步变成纯路径串核验，全文再无「附录 A」核验、也无 `^function parseArgs` = 11 的计数；而自检仍宣称「R2→Task 6 Step 2」，与 Task 6 Step 2 实际内容不符 | plan:751-760（四条 `rg` 全是路径串，无附录 A、无 11 计数）；plan:1032 原文「R2→Task 6 Step 2 与 spec 附录 A」；TC:162（TC-R2-01 要求 `^function parseArgs` = 11）、TC:163（TC-R2-02 要求附录 A 命中且 11 路径逐个命中） | 新增 Task（或在 Task 6 内加 Step）：「`rg -n "^function parseArgs" scripts` = 11 行且三份已迁文件零命中」+「`rg -n "附录 A" <spec 路径>` 命中且 11 路径逐个命中」；同时修正 plan:1032 的自检映射 |
| 4 | P1 | `wild` 整文件化会让真实死代码**永不进候选**（假阴性）：`export *` 直接把目标文件整个加入 `wild`；skills 里出现的 `src/....ts` 路径串也把整个文件加入 `wild`。当前命中面 ≥21 个文件，含 `operators.ts` / `definitions.ts` / `layouts.ts` 等大文件，这些文件内的真死导出将永久不出现在 `candidates` | plan:450-452 原文「`} else { names.push('*') }`」；plan:511 原文「`if (names.includes('*')) { wild.add(target); return }`」；plan:566-567 原文「`if (existsSync(t)) wild.add(t)`」；`src/docgen/builders/agents/cli.ts:2` 原文 `export * from '../cli.ts'`；TC-R3-04（活符号不得进候选）只防假阳性，防不住本条 | 改成「符号级」：`export *` 记一条 barrel 边 `barrelEdge.set(barrel, target)`，仅当 barrel 自身被引用时才把 target 的整体视为引用；skills 路径串同理改为「只豁免被点名的符号（若 md 里写了 `file#symbol`）或只降级为 `keep` 建议，不进 `wild`」 |
| 5 | P1 | 观察期接线的验收判据与实现矛盾：`check-all` 只打扫描器首行（首行是组名 `src/`），验收却要求 `npm run check` 输出含 `[unused-exports] scanned=` 行；照 plan 执行会判不出通过，进而误改代码 | plan:900 原文「`console.log((r.stdout \|\| '').split(/\r?\n/)[0])`」；plan:632-636（组名先于汇总行）；plan:911 Expected 原文「输出含 `[unused-exports] scanned=` 行（TC-R8-01）」；TC:254（S 取扫描器首行原样） | 二选一：把 Expected 改为「输出含扫描器首行（`src/`）」；或把接线改成打印最后一行/整段输出（并同步 TC-R8-01 的 S 取法，属 TC 侧改动，需走修订） |
| 6 | P2 | `dynamicFiles` 的反推过宽（P1-5 降级）：含非字面量 `import()` 的文件里，**任意**相对字符串字面量都会被反推成动态目标；若该文件同时有静态 import 或错误消息里的相对路径，无关文件会被标上 `dynamicNote`，违反「非动态说明符时必须为空串」 | plan:518-525 原文「`while ((m = STRING_RE.exec(text))) { const t = resolveSpec(abs, m[1]); if (t) dynamicFiles.add(t) }`」；TC:116 契约「非动态说明符时必须是空串」；降级理由：仓内非字面量 `import()` 仅 3 处且都在测试文件的模板字符串里（`src/observation-check/test/evidence.test.ts:262`、`:277`、`gate-run.test.ts:37`），AST 层不触发 `dynamic`，当前不会误标 | 只反推「被 `import(标识符)` 用到的那个标识符的字面量赋值」（形如 `const p = '...'`），不要扫全文所有字符串 |
| 7 | P2 | 占位符残留（P2-6 未全闭）：Task 8 的「可照抄示例」用了仓内不存在的文件名；其余批次模板仍写 `<k>` / `<n>`，照抄即违反本计划自己定的提交格式正则 | plan:848-849 原文「`git rm src/docgen/example-a.ts`」「`git rm src/docgen/example-b.ts`」；plan:861 原文「`git commit -m "B3.2: 删除 <k> 个文件（批 <n>）"`」；Glob `src/docgen/example-*.ts` 零命中 | 示例改用 Task 8 Step 1 实取的第一批真实路径（占位可用 `src/<path>.ts` 形式并注明「取自 Step 1 输出」）；模板行改为「`B3.2: 删除 <k> 个文件（批 <n>）` —— `<k>` 必须是数字」 |
| 8 | P2 | Task 6 Step 1 的「改前文本」在现文件里零命中：`docs/architecture.md:24` 现在是 `  output/rules/       ──同步──►  ~\.trae-cn\user_rules\`，plan 要求改的 `  rules/（retro-skills）──同步──►` 全仓无此串；该步对现工作树是空操作 | plan:749 原文「把 `docs/architecture.md:24` 的 `  rules/（retro-skills）──同步──►  ~\.trae-cn\user_rules\` 改为 …」；`docs/architecture.md:24` 原文 `  output/rules/       ──同步──►  ~\.trae-cn\user_rules\`；检索 `rules/（retro-skills）` 零命中 | 改为「核验该行已是目标写法；若仍是旧写法才替换」，避免执行者以为漏改 |
| 9 | P2 | Task 10 Step 6 只扫最近 20 条提交（`git log -20`），与 TC-R9-03「范围 = B0 冻结提交..当前 HEAD 全量」不一致，批次多时会漏检 | plan:1014 原文「`git log --diff-filter=D --name-only -20`」；TC:274 判据要求对「`git status --porcelain` 与 `git log --diff-filter=D --name-only <范围>`」执行检索 | 改为 `<B0..HEAD>` 范围表达式，并把「零命中」写成可机判的检索命令 |
| 10 | P2 | Task 10 完成判据要求「批次提交信息全部匹配」正则，但 Step 里没有对应命令，属于「写了判据没给验证」 | plan:1025 原文「批次提交信息全部匹配 `/^B[0-6](\.\d+)?: .*\d+ 个文件/`」；Task 10 各 Step 无 `git log --format=%s` | 增一条：`git log --format=%s <B0..HEAD>` 后用该正则筛，任一行不匹配即判红（与 TC-R10-01 同口径） |
| 11 | P2 | Task 5 允许「凑三态」时造 1 条 `confirm` 样本：该符号若本轮未被扫描命中，会落进 `stale`，使 baseline 出现无对应候选的登记项，与「人工复核产物」语义漂移 | plan:714 原文「若真实候选不足以凑三态，最小化造 1 条 `confirm` 并在 `baseline-review.md` 写「样本用途」」；spec:162「`stale` = baseline 中本轮未命中的条目」 | 改为「若真实候选无 confirm，则在 `docs/reports/review/.../baseline-review.md` 记明「本批无 confirm 样本」，并在 plan 里标注 TC-R4-04 记 blocked」，不往 baseline 造假条目 |

### 5.4 计数与签署

P0 = 1；P1 = 4；P2 = 6

reviewer-audit / 2026-12-04

---

## 6 第 3 轮核对（reviewer-audit）

> 轮次：3
> 结论：打回

> 锚简写同前：`plan:N` = `docs/superpowers/plans/2026-12-04-retro-skills-redundancy-slimming.md:第 N 行`（第 3 轮稿，共 1074 行）；`TC:N`、`spec:N` 同前；`src/...` 为仓库内实读。
> 本席声明：本轮只读 plan / spec / TC / 源码，只写本文件；未跑 `npm run check`、未 commit、未改任何文档；越界处置动作 0 项。

### 6.1 第 2 轮问题关闭情况

| 编号 | 级别 | 关闭？ | 证据（plan 行 + 原文摘句） |
|---|---|---|---|
| R2 承接（第 2 轮 P0） | P0 | 是 | plan:772-780 新增「**Step 3: 核验 11 份不迁清单（R2 承接）**」，原文「`rg -n "^function parseArgs" scripts`」「`rg -n "附录 A" docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md`」+ Expected「第一条 **11 行**（14 − 3 份已迁）」；该步的预期命中数与实读不符另记 P1（6.2-g） |
| R4 命令（第 2 轮 P1-1） | P1 | 是（弱） | plan:727 新增 `noise-ok` 断言（keep 项不在 `candidates`、在 `kept`）；plan:728-731 空 baseline 对照；plan:860 原文「`node -e "…b.filter(y=>y.decision==='delete')…" > tmp/deleted.txt`」→ `tmp/deleted.txt` 已落地（TC-R4-04 的比对缺一条命令，记 P2-9） |
| R6 命令（第 2 轮 P1-2） | P1 | 部分 | plan:1021-1028 已给 TC-R6-05/06 两条命令（`Move-Item output/rules tmp/rules-bak` + `scs check rules --rules-dir tmp/no-such-dir`）；但 TC-R6-06 的判据仍写「非 0」且测的是裸 `scs` 而非 `rule-baseline.mjs`，见 6.2-f（P1） |
| wild 整文件化（第 2 轮 P1-4） | P1 | 是 | plan:509/515 引入 `importedFiles`，plan:523-525 原文「`for (const b of r.barrels) { const t = resolveSpec(abs, b); if (t) barrelEdges.push([abs, t]) }`」，plan:572 原文「`for (const [b, t] of barrelEdges) if (importedFiles.has(b)) wild.add(t)`」；skills 索引整段删除（plan:574-575 原文「skills/ 的 Markdown 里出现 `src/....ts` 不计入引用：整文件标记会把该文件的真死导出永久藏起来」） |
| 观察期输出断言（第 2 轮 P1-5） | P1 | 是 | plan:921 原文「`for (const line of (r.stdout \|\| '').split(/\r?\n/).filter(Boolean)) console.log(line)`」→ 分组行与汇总行都进 `npm run check`；plan:932 Expected「输出含 `[unused-exports] scanned=` 行」与代码自洽 |
| dynamicFiles 反推（第 2 轮 P2-6） | P2 | 否 | plan:527-534 与第 2 轮逐字相同（`while ((m = STRING_RE.exec(text))) { … dynamicFiles.add(t) }`），未改为「只反推 `import(标识符)` 的字面量赋值」→ 仍记 P2-1 |
| 占位符（第 2 轮 P2-7） | P2 | 否（部分改善） | plan:867-872 已改为一处可执行示例（`$batch` 循环 + `$k` 计数）；但 plan:882 仍为 `B3.2: 删除 <k> 个文件（批 <n>）`，且 plan:1072 自检仍写「Task 8 Step 2 给了可照抄的具体示例（`git rm src/docgen/example-a.ts` 等）」——正文已无 `example-a.ts` → 自检与正文不符，见 P2-2 |
| Task 6 改前文本（第 2 轮 P2-8） | P2 | 否 | plan:759 仍要求把 `  rules/（retro-skills）──同步──►  ~\.trae-cn\user_rules\` 改为 …；该串在 `docs/architecture.md` 零命中（现第 24 行为 `  output/rules/       ──同步──►  ~\.trae-cn\user_rules\`）→ 仍记 P2-3 |
| git log -20（第 2 轮 P2-9） | P2 | 是 | plan:1043-1044 原文「`$b0 = (Get-Content docs/reports/baseline/2026-12-04-redundancy-slimming-baseline.json \| ConvertFrom-Json).headSha`」「`git log --diff-filter=D --name-only "$b0..HEAD"`」 |
| 提交格式终验（第 2 轮 P2-10） | P2 | 是 | plan:1055-1062 新增 Step 8：`$bad = git log --format=%s "$b0..HEAD"` 后按 PFX 过滤，Expected「`$bad` 无输出」 |
| 造 confirm 样本（第 2 轮 P2-11） | P2 | 否 | plan:719 原文「若真实候选不足以凑三态，最小化造 1 条 `confirm` 并在 `baseline-review.md` 写「样本用途」，不得改扫描器迁就」未改 → 仍记 P2-4 |

### 6.2 关键验算

| 项 | 验算过程 | 结果 |
|---|---|---|
| a. `barrels` 分支是否已不再「无条件」整文件入 `wild` | `collectTsRefs` 对 `export *` 走 `barrels.push(spec.text)` 后 `return`（plan:451-453），不再进 `refs`；`scan` 把边记进 `barrelEdges`（plan:523-525、545-547），末尾 `if (importedFiles.has(b)) wild.add(t)`（plan:572）；`importedFiles` 只由 `addRef` 的 `importedFiles.add(target)`（plan:515）填充，而 barrel 分支提前 return → barrel 自身不会因此进入 `importedFiles` | 成立（已条件化；单趟、非迭代） |
| b. 当前仓内是否还有「藏死」的具体路径 | 仓内 `export *` 仅 1 处：`src/docgen/builders/agents/cli.ts:2` 原文 `export * from '../cli.ts'` → 目标 `src/docgen/builders/cli.ts`（该文件实读存在）。藏死需 barrel 文件自身被 import：检索 `from ['"].*agents/cli\.ts['"]` 零命中；`src/` 内 `agents/cli` 的 14 处命中全是 spawnSync 的字符串实参（如 `src/docgen/builders/agents/test/e2e-final.test.ts:8` 原文 `const CLI = 'src/docgen/builders/agents/cli.ts';`）→ `importedFiles` 不含该 barrel | 无藏死路径（本条 P1 闭合；潜在面见 P2-7） |
| c. 链式 barrel 是否被穿透 | 计划对 `barrelEdges` 只做**单趟**遍历（plan:572 无 `while`/重复标记），且 barrel 目标不进 `importedFiles`（见 a）→ `A export * from B`、`B export * from C` 时，只有 B 可能被 wild，C 永远不会；仓内 `export *` 共 1 处（`scripts/` 内 `^export \* from` 零命中），当前无链 | 单层成立、多层不穿透（方向为假阳性，安全）；当前无实例 → P2-6 |
| d. skills 索引移除后 spec「引用索引要穿透 barrel」是否仍成立 | spec:40 原文「barrel \| `index.ts` 里 `export * from './x'` 这类汇总再导出，引用索引要穿透它」——只要求穿透 barrel，未要求扫 `skills/`；plan 用 `barrelEdges` 实现了「barrel 被引用 → 目标视为被引用」的穿透 | 与 spec 术语一致（成立）；与 PRD:144「对全仓（`src/` + `scripts/` + `skills/`）建引用索引」有口径差 → P2-5 |
| e. Task 9 是否同时产出两条输出，并与 TC-R8-01 的 S 取法自洽 | 扫描器：plan:637-640 先打组名 `src/` 与 `  file:symbol`，plan:641 再打 `[unused-exports] scanned=…`；接线：plan:921 逐行透传 → 两条都在 `npm run check` 里。TC:254 原文「记 `node scripts/common/checks/check-unused-exports.mjs` 的 stdout 首行 S；… 输出中 `Select-String -SimpleMatch S` 命中」→ S = `src/` 行，必在透传范围内 | 自洽（无矛盾） |
| f. TC-R6-06 判据是否守住「不得非零即过」 | plan:1026 命令为裸 `scs check rules … --rules-dir tmp/no-such-dir …; $LASTEXITCODE`，plan:1028 Expected 只有「`--rules-dir` 指向不存在目录时非 0（TC-R6-06）」；而 TC:217 判据原文要求「exit code = 2（不是任意非零）；stderr 命中上述二字样之一；`Test-Path tmp/probe/baseline.json` = False」，被测对象是 `node scripts/rule-eval/eval/rule-baseline.mjs --check-only --out tmp/probe` 且在「该树无 output/rules」窗口内。plan 的命令在 `Move-Item` 还原**之后**执行，`output/rules` 已存在，且根本没测 `rule-baseline.mjs` | 不成立（P1-1） |
| g. Task 6 Step 3 的「附录 A 命中 1 处」是否成立 | 实读 spec 中 `附录 A` 命中 **3 处**：spec:70 原文「不迁，写理由入附录 A」、spec:302 原文「全接；留档见附录 A」、spec:372 原文「## 附录 A 11 份「不迁」清单」；plan:780 Expected 写「第三条命中 1 处」 | 不成立（P1-2，一行修法） |
| h. Task 10 的 R6-05「移动 output/rules」是否可还原、是否污染 git | `output/rules/evidence-before-conclusion.md` 实读存在（Glob 1 条），`Move-Item output/rules tmp/rules-bak` 有对象可移；还原为 plan:1025 `Move-Item tmp/rules-bak output/rules` + plan:1028「执行完确认 `output/rules` 已还原」；`output/` 已在 `.gitignore:33` 忽略，`git status` 默认不显示被忽略文件，`--untracked-files=no` 更不受影响；窗口内 `rules:score` 走 `rule-baseline.mjs:58/:61` 的 `process.exit(2)`，早于 `:70` 的 `mkdirSync`/`:71` 写盘 → 不落半成品 | 可还原、不污染；唯一风险：两步之间中断会缺 `output/rules`（`scripts/check-all.mjs:48` 生成前置门会红），可用 `npm run rules:generate` 重建 → 记 P2-8（建议写进 Expected 的兜底句） |

### 6.3 提交信息全量比对

| plan 行 | commit 文本 | 匹配 PFX？ |
|---|---|---|
| plan:73 | `B0: 冻结基线（HEAD 与三目录计数） 1 个文件` | 匹配 |
| plan:170 | `B4: 抽出 parseFlags 并迁移 md-table 3 个文件` | 匹配 |
| plan:246 | `B4.1: 迁移 rule-eval-session 2 个文件` | 匹配 |
| plan:344 | `B4.2: 迁移 rule-eval-status 2 个文件` | 匹配 |
| plan:683 | `B1: 新增只读未使用导出扫描器 2 个文件` | 匹配 |
| plan:739 | `B2: 登记 baseline 三态 2 个文件` | 匹配 |
| plan:794 | `B3: 对齐 rules 路径引用 2 个文件` | 匹配 |
| plan:829 | `B3.1: 删除根 rules 并修正评分链 2 个文件` | 匹配 |
| plan:872 | `B3.2: 删除 $k 个文件（批 1）` | 字面不匹配（`$k` 非数字）；PowerShell 执行时插值为数字后匹配 → 记「运行期匹配」 |
| plan:882 | `B3.2: 删除 <k> 个文件（批 <n>）` | **不匹配**（仍是 `<k>` / `<n>` 占位符；照抄即违反本计划 Global Constraints 与 TC-R10-01）→ P2-2 |
| plan:963 | `B6: 接线未使用导出扫描 1 个文件` | 匹配 |

小结：11 条中 9 条字面匹配、1 条运行期匹配（plan:872）、1 条不匹配（plan:882）。

### 6.4 计数与签署

P0 = 0；P1 = 2；P2 = 10

未闭合项（P1，均为一处改法）：

1. P1-1（TC-R6-06 判据）——把 plan:1022-1028 改为：在 `Move-Item output/rules tmp/rules-bak` 之后追加 `node scripts/rule-eval/eval/rule-baseline.mjs --check-only --out tmp/probe; $LASTEXITCODE`，Expected 写「exit **= 2**；stderr 命中 `InvalidInputPath` 或 `scs check rules 退出码`；`Test-Path tmp/probe/baseline.json` = False」，再 `Move-Item` 还原。
2. P1-2（附录 A 命数）——plan:780 的「第三条命中 1 处」改为「命中 ≥1 处且含 `## 附录 A` 标题行」，主判据（11 路径逐个命中）保留。

P2 清单（不阻塞）：P2-1 `dynamicFiles` 反推过宽（plan:527-534）；P2-2 模板占位与自检不符（plan:882、plan:1072）；P2-3 Task 6 改前文本零命中（plan:759）；P2-4 造 `confirm` 样本（plan:719）；P2-5 PRD:144 的 `skills/` 索引口径差（两方主张：PRD 要求全仓含 `skills/`；plan 主张整文件 wild 会藏死，故只扫 `src/` + `scripts/`，理由是「md 里的路径不是代码读者」）；P2-6 链式 barrel 不穿透（plan:572 单趟，建议改 `while` 迭代到不动点）；P2-7 barrel 被 import 时目标整文件入 `wild`（建议按名传播：把 barrel 的名集合映射回目标，而非 `wild.add(t)`）；P2-8 R6-05 中断兜底未写（plan:1028）；P2-9 TC-R4-04 缺 `tmp/deleted.txt` 与 `confirm` 集合的对照命令（plan:860-863）；P2-10 自检把 R2 映射到「Task 6 Step 2」（实为 Step 3，plan:1071）。

reviewer-audit / 2026-12-04

---

## 7 第 4 轮核对（reviewer-audit）

> 轮次：4
> 结论：通过

> 锚简写同前：`plan:N` = `docs/superpowers/plans/2026-12-04-retro-skills-redundancy-slimming.md:第 N 行`（第 4 轮稿，共 1086 行）；`TC:N`、`spec:N` 同前。
> 本席声明：本轮只读 plan / spec / TC / 源码，只写本文件；未跑任何命令、未 commit、未改 plan 与 TC；越界处置动作 0 项。

### 7.1 第 3 轮问题关闭情况

| 编号 | 级别 | 关闭？ | 证据（plan 行 + 原文摘句） |
|---|---|---|---|
| P1-1 TC-R6-06 判据 | P1 | 是 | plan:1032 原文「TC-R6-05 / TC-R6-06 两条（必须在同一个「无 `output/rules`」窗口内执行）」；窗口 plan:1034 `Move-Item output/rules tmp/rules-bak` → plan:1036 原文「`node scripts/rule-eval/eval/rule-baseline.mjs --check-only --out tmp/probe; $LASTEXITCODE`」→ plan:1037 `Test-Path tmp/probe/baseline.json` → plan:1038 还原；判据 plan:1040 原文「第 3 条 exit **2** 且 stderr 命中 `scs check rules 退出码` 或 `InvalidInputPath`（TC-R6-06）；第 4 条 `False`（不落 `baseline.json`）」 |
| P1-2 附录 A 命数 | P1 | 是 | plan:788 原文「`rg -n "^## 附录 A" docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md`」；plan:790 原文「第三条命中 **1 处**（附录 A 标题行），且表内 11 个路径逐个能在第一条输出里找到」；实读该检索式在 spec 命中 1 行（spec:372 `## 附录 A 11 份「不迁」清单`） |
| P2-6 链式 barrel 不穿透 | P2 | 是 | plan:570-582 原文「链式 barrel 用不动点迭代，避免「barrel → barrel → 模块」漏穿透」+ `let changed = true` / `while (changed) { changed = false; … }`；plan:578 有 `importedFiles.add(t)` |
| P2-8 R6-05 中断兜底 | P2 | 是 | plan:1040 原文「若中途中断，先执行 `Move-Item tmp/rules-bak output/rules` 恢复，或 `npm run rules:generate` 重建」 |
| P2-2 模板占位与自检不符 | P2 | 部分 | plan:882、plan:893 已改 `git commit -m "B3.2: 删除 $k 个文件（批 1/2）"`（无 `<k>`/`<n>`）；但自检 plan:1084 仍写「Task 8 Step 2 给了可照抄的具体示例（`git rm src/docgen/example-a.ts` 等）」，正文已无该文件 → 转入 7.4 #10 |

其余第 3 轮 P2（#1/#3/#4/#5/#7/#9，即 dynamicFiles、Task 6 改前文本、造 confirm 样本、PRD:144 skills 口径差、TC-R4-04 对照命令、自检 R2 映射）本轮未改，原样转入 7.4，不升格。

### 7.2 关键验算

| 项 | 验算过程 | 结果 |
|---|---|---|
| a. `while (changed)` 是否可能死循环 | `changed` 只在 `if (importedFiles.has(b) && !wild.has(t))` 成立时置 true（plan:576-580），且同分支内 `wild.add(t)`；`wild` 只增不减、元素取自有限集合（被扫文件数 + 解析到的目标数）。每轮 true 都使 `wild` 至少 +1，故轮数 ≤ 目标文件数 + 1 | 收敛，不死循环 |
| b. `importedFiles.add(t)` 是否会连锁标活死模块 | 连锁需 `importedFiles.has(b)` 为真；`importedFiles` 由两处填充：`addRef` 的 `importedFiles.add(target)`（plan:515，**不看引用来源文件死活**）与不动点的 `importedFiles.add(t)`（plan:578，要求 b 已可达）。故具体条件是：**某个自身已死的文件 D 里存在 `import … from './B.ts'`（或 `export … from`），B 为 `export *` barrel，且 B 的目标 C 含真死导出** → C 整文件进 `wild`，C 的死导出永不进候选。当前仓内不成立：`export *` 仅 `src/docgen/builders/agents/cli.ts:2` 一处，该 barrel 未被任何文件 import（第 3 轮检索 `from ['"].*agents/cli\.ts['"]` 0 条），故不动点无输入 | 机制存在、当前无实例 → 7.4 #2（P2） |
| c. 附录 A 判据是否只剩 1 处命中 | 检索式 `^## 附录 A`，范围 `docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md`，结果 1 行（spec:372）；旧的非锚定式会命中 3 行（spec:70、:302、:372），plan:788 已加 `^## ` 锚 | 成立 |
| d. TC-R6-06 是否落进「无 `output/rules`」窗口且换对被测对象 | 命令块顺序 plan:1034→1038 均在同一 `output/rules` 缺席区间内；plan:1036 的被测对象是 `scripts/rule-eval/eval/rule-baseline.mjs`（TC:217 要求的对象），不再是裸 `scs`；窗口内 `ANNOTATIONS` 仍存在（只移动了 `output/rules`），故失败点应是 `rule-baseline.mjs:61`（原文 `if (r.status !== 0) { console.error(scs check rules 退出码 ${r.status}); process.exit(2) }`），在 `:70` 写盘之前 → `tmp/probe/baseline.json` 不落。若 scs 对不存在的 `--rules-dir` 返回 0，该步会打印 `baseline 0 条` 并与 Expected 冲突——届时暴露的是 spec F-10（spec:220）的假设，不是本 plan 的缺陷 | 成立（判据 exit = 2 + 二字样 + False 齐） |
| e. 提交信息是否全部匹配 PFX | 见 7.3：11 条中 9 条字面匹配，2 条含 `$k` 需按插值后判断（plan:882、plan:893），插值后均匹配 | 11/11（插值后） |
| f. 批次数与 `$k` 取值是否自洽 | plan:878 `$batch = Get-Content tmp/deleted.txt` + `Select-Object -First 5`，plan:881 `$k = ($batch \| Measure-Object).Count`；plan:892 的 `$k` 复用同一 `$batch`（Step 3 未重取 `$batch`）→ 若照抄运行，第二批的文件数会沿用第一批的 5 | 自洽性缺口 → 7.4 #1（P2） |

### 7.3 提交信息复核

| plan 行 | commit 文本 | 匹配 PFX？ |
|---|---|---|
| plan:73 | `B0: 冻结基线（HEAD 与三目录计数） 1 个文件` | 匹配 |
| plan:170 | `B4: 抽出 parseFlags 并迁移 md-table 3 个文件` | 匹配 |
| plan:246 | `B4.1: 迁移 rule-eval-session 2 个文件` | 匹配 |
| plan:344 | `B4.2: 迁移 rule-eval-status 2 个文件` | 匹配 |
| plan:693 | `B1: 新增只读未使用导出扫描器 2 个文件` | 匹配 |
| plan:749 | `B2: 登记 baseline 三态 2 个文件` | 匹配 |
| plan:804 | `B3: 对齐 rules 路径引用 2 个文件` | 匹配 |
| plan:839 | `B3.1: 删除根 rules 并修正评分链 2 个文件` | 匹配 |
| plan:882 | `B3.2: 删除 $k 个文件（批 1）` | 插值后匹配（`$k` 在 plan:881 由 `($batch \| Measure-Object).Count` 赋值为数字） |
| plan:893 | `B3.2: 删除 $k 个文件（批 2）` | 插值后匹配（前提：本批重算 `$batch`，见 7.4 #1） |
| plan:974 | `B6: 接线未使用导出扫描 1 个文件` | 匹配 |

小结：11 条全部匹配（其中 2 条依赖 PowerShell 插值；无 `<k>` / `<n>` 之类字面占位符残留）。

### 7.4 不阻塞项（P2 汇总）

| # | 项 | 影响 | 建议 |
|---|---|---|---|
| 1 | Task 8 Step 3 复用 Step 2 的 `$batch`，`$k` 可能沿用上批计数（plan:892-893） | 第二批提交里的文件数可能与 `git show --name-only` 不符，TC-R10-04 会红（PFX 仍能过） | 每批重取 `$batch`（`Select-Object -Skip 5 -First 5`）后再算 `$k`，或改用 `$k = (git show --name-only --format= HEAD).Count` |
| 2 | `importedFiles` 不区分「被某个文件 import 过」与「从入口可达」；死文件里的 import 会把 barrel 目标连锁标活（plan:515 + plan:578） | 仅在「死文件 import 了 barrel，且 barrel 的 `export *` 目标含死导出」时吞掉候选；当前仓内无实例 | 改为从入口（`src/index.ts` + `scripts/**` 直接执行的文件）做可达闭包，再判断 `importedFiles` |
| 3 | `dynamicFiles` 仍按「同文件内任意相对字符串」反推（plan:527-534 未改） | 若将来出现「非字面量 `import()` + 同文件相对路径字符串」，会给出无关的 `dynamicNote`（TC:116 要求非动态时为空串）；当前仓内无非字面量 `import()` 触发 | 只反推 `import(标识符)` 所指标识符的字面量赋值 |
| 4 | Task 6 Step 1 的「改前文本」`  rules/（retro-skills）──同步──►` 在 `docs/architecture.md` 零命中（plan:769） | 该步对现工作树是空操作；执行者可能误以为漏改 | 改为「核验已是目标写法，否则再替换」 |
| 5 | Task 5 允许「造 1 条 `confirm` 样本」（plan:729） | 该条会落 `stale`，使登记表出现无对应候选的行，与「人工复核产物」语义有漂移 | 改为在 `baseline-review.md` 记「本批无 confirm 样本」，并把 TC-R4-04 标 blocked |
| 6 | PRD:144 要求 `skills/` 进入引用索引，plan 明确不扫（plan:584-585） | 属口径分歧：PRD 主张全仓含 `skills/`；plan 主张 md 里的路径不是代码读者、整文件 wild 会藏死，故只扫 `src/` + `scripts/` | 交用户裁决：维持 plan 主张则建议在 PRD 侧补一句口径说明 |
| 7 | TC-R4-04 仍无双集合对照命令：`tmp/deleted.txt` 已有（plan:870），但「`confirm` 集 ∩ 实际删除集」未判 | 确认项若被误删，只有终验的删除行清单能间接发现 | 补一条 `node -e` 求交集为空 |
| 8 | TC-R6-04 的 JSON 未落盘（plan:1029 直接打 stdout），`files.length` 靠目视 | 与 TC:215 要求的 `node -e` 读 `tmp/scs-default.json` 有口径差 | 命令加 `> tmp/scs-default.json`，再用断言读 |
| 9 | 自检映射仍写「R2→Task 6 Step 2」（plan:1083），实为 Step 3 | 自检与正文错位一行 | 改为 Step 3 |
| 10 | 自检仍写「Task 8 Step 2 给了可照抄的具体示例（`git rm src/docgen/example-a.ts` 等）」（plan:1084），正文已改为 `$batch` 循环 | 自检与正文不符，读者会去找不存在的 `example-a.ts` | 改为「Step 2 给了 `$batch` 循环形态」 |

### 7.5 计数与签署

P0 = 0；P1 = 0；P2 = 10

reviewer-audit / 2026-12-04

**plan 通过第 4 轮交付审计，可交付执行。**（10 条不阻塞项见 7.4，建议随执行顺手修，不改变本签署。）
