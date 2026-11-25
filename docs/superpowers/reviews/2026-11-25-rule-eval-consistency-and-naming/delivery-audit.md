# 交付审计表

> 声明：本审计表必由审计专员本人实例完成；主持人代填即违规；证据栏空 = 不通过，不是待补。
> 本表由 reviewer-audit 本人实例撰写；审计对象 = spec / testcase / plan 三件（`docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design.md`、`…-design-testcase.md`、`docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md`）。
> 本轮只写本文件；未改 spec / testcase / plan / 业务代码，未 commit / push。

## 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 依据锚 | 结论所依赖的「文件:行 + 该行原文子串」，供复核者逐字比对。 |
| 落点 | 计划里标注要修改的具体文件与行号。 |
| 三处一致 | testcase、spec、plan 对同一命令名 / 固定串 / 字段名 / 目录形态 / 退出码的表述一致。 |
| 查无记录 | 给定范围 + 检索方式 + 结果（可为 0 条），用于证明「未找到」。 |
| P0 / P1 / P2 | P0 阻断交付；P1 必须修后才能进入实现；P2 记录即可。 |

## A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A1 | 终态对账 | 本轮承诺全部落在本轮核对单，承诺数 = 核对项数 | 对账 | na | 本会话为首次交付审计轮，无 `round-check.md`、无轮间承诺可对账 | 仅当存在前序轮核对单时适用；本轮不适用 | 查无记录：范围 `docs/superpowers/reviews/2026-11-25-rule-eval-consistency-and-naming/`，方式 `Glob docs/superpowers/reviews/2026-11-25-rule-eval-consistency-and-naming/*`，结果 0 条 |
| A2 | P0/P1 清零 | P0 = 0 且 P1 = 0 | 计数 | miss | P0 = 0，但 P1 = 7（见问题表 P1-1～P1-7），未清零 | 适用（终局审计） | 本文件「问题表」P1-1 `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:159` `在 `main` 的 `if (v === 'migrate')` 旁增加` |
| A3 | 落点抽查 ≥3 | 抽查 ≥3 个 plan 标注行号，现状文件该行存在且语义相符 | 抽查 | hit | 抽查 8 处均命中（见证据列，均带原文子串） | 适用 | `scripts/rule-run.mjs:88` `const seq = runs.filter((r) => r.run.runId.startsWith(`${questionId}-${date}-`)).length + 1`；`scripts/rule-exec.mjs:405` `const file = join(subDir, `${specVersion}--${submissionId}.json`)`；`scripts/rule-report.mjs:539` `export const reportDirFor = (root, rule, startedAt = new Date())`；`scripts/lib/rule-eval-state.mjs:251` `if (completeModels.some((model) => !normalized.some((f) => reportFilePattern(model).test(f)))) {`；`scripts/check-all.mjs:315` `if (n === 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {`；`scripts/rule-clean.mjs:240` `for (const f of listFiles(mp)) deletedRunIds.add(f.replace(/\.json$/, ''))`；`skills/rule-eval/SKILL.md:277` `复述方只看清单（清单生成失败时回退整条规则）+ 执行答案`；`scripts/rule-run.test.mjs:573` `assert.equal(/\/runs\/\d{8}/.test(rel), false, '不得出现日期目录')` |
| A4 | P2 三态齐 | 每条 P2 均含「现象 / 影响 / 修法」三态 | 核对 | hit | P2-1～P2-10 十条均三态齐（见问题表四列：文件:行+原文 / 影响 / 修法） | 适用 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:390` `Test: `scripts/check-all.mjs` 自身由 `npm run check` 验证；新增用例并入 `scripts/rule-run.test.mjs`? 否——` |
| A5 | 数字一致 | 交付物声明的计数可复跑一致 | 复算 | miss | testcase 声明的「覆盖总表 65」其取数式实跑得 39（P1-7）；19/18/28 三式与逐条行数一致；plan 附录 65 行与 testcase 逐条 65 行一致 | 适用 | `docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design-testcase.md:80` `rg -c '^\| TC-[A-Z]+-[0-9]{2} \| (AC\|FR)-' … # 覆盖总表 65`；本席等价式复跑：同模式 39 行、`正例 19`、`负例 18`、`边界 28` |
| A6 | 升级项终裁 | 有升级项则逐条终裁；无则记 na | 裁决 | na | 本轮无升级项（无用户/议长升级裁决请求） | 仅当存在升级项时适用；本轮不适用 | 查无记录：范围 `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md` 全篇，方式 Grep `升级\|升级项`，结果 0 条 |
| A7 | 可执行核对（用户指定 4 条命令） | 实跑并贴首行 | 命令 | na | 本实例工具集不含命令执行工具（无 RunCommand / Bash），4 条命令未执行；按「未跑不得写通过」原则不判通过，交有执行能力的席位复算 | 用户指令要求实跑；本席环境不提供执行能力，故不适用本席 | 未执行：`node scripts/check-plan.mjs deps --plan docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md`、`… map …`、`… size …`、`npm run doc:name`；替代核对见 A3/A5（静态锚点与计数） |
| A8 | 转录 / gate-record | gate-record 摘句行号逐字一致；gate-record 行存在 | 比对 | na | 本轮不是 dev-workflow 签字轮：`docs/devworkflows/` 下 7 份 gate-record 均属 2026-11-05～11-13 其他任务，本轮 2026-11-25 交付无 gate-record，无摘句可转录比对 | 仅当本轮有 gate-record 时适用；本轮不适用 | 查无记录：范围 `docs/devworkflows/**/gate-record.md` 与本轮三件交付物，方式 `Glob docs/devworkflows/**/gate-record.md`（7 条，无 2026-11-25）+ Grep `gate-record` 于 `docs/` 的 `2026-11-25-rule-eval-consistency-and-naming*`，结果 0 条 |

## B 节 按完成判据逐交付物核对

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | spec 交付物 | 术语有中文解释、依据锚 ≥2 且跨 ≥2 文件、锚点原文存在、AC 可观察 | 核对 | hit | 术语 6 条带中文；E-01～E-16 依据锚跨 8 个文件；抽查 8 处原文子串均存在；AC-01～AC-12 均给「判定方式」 | 适用 | `docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design.md:10` `**runId**：一次作答（理解度题 / 执行度任务）的落盘编号`；`:62` `[rule-exec.mjs:411]` 段 `const seq = runs.filter((r) => r.run.runId.startsWith(`${taskId}-${date}-`)).length + 1`；`:282` AC-01 判定 `目录列名匹配 `^C01-\d{2,}\.json$``（另见 P2-7 未回填自查） |
| B2 | testcase 交付物 | FR-01～FR-10 均有 AC；AC-01～AC-12 全覆盖；用例有可机检判据；负例+边界 ≥ 正例 | 核对 | hit | AC 覆盖账 12 行全「无缺口」；逐条 65 条；正例 19 / 负例 18 / 边界 28（负例+边界 46 > 19）；每条含退出码或正则判据 | 适用 | `docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design-testcase.md:172` `\| 验收 AC-12 \| TC-DISP-01、TC-DISP-02 \| 无 \|`；`:263` TC-RUN-01 判据 `readdirSync(runs/M1).sort()` 深等于 `['C01-01.json','C01-02.json']`；计数证据见 A5（含 P1-7 取数式缺陷） |
| B3 | plan 交付物 | 每 Task 有 Files / Interfaces / 可运行验证命令 / 完成判据 / 风险与回滚；无 TBD 与跨 Task 类型不一致 | 核对 | miss | 8 个 Task 五要素齐、验证命令齐、Task 依赖单调（1→2→3→4→5→6→8）；但存在 7 处 P1 缺口（子命令白名单、占位跳号、偏差写入、固定串、reportDirFor 调用点、SKILL 旧落点、取数式）与 P2 占位表述 | 适用 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:122` `**完成判据：**`TC-RUN-01`～`TC-RUN-06`、`TC-RUN-13`、`TC-RUN-14` 全绿`（对照 P1-2/P1-3 无实现步）；`…:456` `复述默认读整条规则；`replay-input --mode slim` 才用义务清单`（对照 P1-4） |
| B4 | 三件交叉一致 | 命令名 / 固定串 / 字段名 / 目录形态 / 退出码三处一致 | 比对 | miss | 命令名 `migrate-run-ids`、`migrate-submissions` 三处一致；固定串 `清理前置失败：…`、三条 `证据软点：…`、`infer` / `rounds` / `reportDir` 一致；但「复述默认读整条规则」固定串在 plan 与 AC-08 不一致（P1-4），SKILL 旧目录/旧 submissions 形态未纳入 plan（P1-6） | 适用 | `docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design.md:289` `「复述默认读整条规则；`--mode slim` 才用义务清单」`；`docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:451` `**Step 3: 改 SKILL.md 复述段**`；`skills/rule-eval/SKILL.md:286` `submissions/<模型>/<specVersion>--<submissionId>.json` |
| B5 | 范围纪律 | 不改判分语义、不迁移历史报告、不 commit/push（本轮） | 核对 | miss | 判分语义未动、历史报告只识别不改名（Global Constraints 明确）；但 plan 8 个 Task 各带 `git commit` 步骤，与「本轮不 commit/push」张力（P2-3），且 Task 2 回滚指向 `git checkout --` 数据目录 | 适用 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:17` `不改判分语义：一次通过门、执行度五项、理解度叶子口径、SLOW 门一律不动。`；`:117` `git commit -m "feat(rule-eval): runId 去日期并改全局 max+1 序号"`；`:174` `失败即 `git checkout -- tools/docgen/models/rules/jsons`` |

## 问题表

> 等级：P0 阻断交付 / P1 必须修 / P2 记录即可。每条给「文件:行 + 原文子串」证据与修法。

| ID | 等级 | 现象（文件:行 + 原文） | 影响 | 修法 |
|---|---|---|---|---|
| P1-1 | P1 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:159` `在 `main` 的 `if (v === 'migrate')` 旁增加`；实际 `scripts/rule-run.mjs:993` 为 `if (!['record', 'judge', 'status', 'migrate'].includes(sub)) throw fail(2, `未知子命令：${sub}（record / judge / status / migrate）`)`，`scripts/rule-exec.mjs:2112` 同型白名单 | 按计划实现后两个新子命令在入口即 exit 2「未知子命令」，Task 2/3 的 Step 5 跑测试必然红；且 plan 写的变量名 `v` 与现状 `sub` 不符，落点不精确 | Task 2 / Task 3 的 Files 增列 `scripts/rule-run.mjs:993`、`scripts/rule-exec.mjs:2112`；Step 4 明写「同时把子命令加入白名单数组与其错误文案」；把 `v` 改为 `sub` |
| P1-2 | P1 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:75-82` 的 `nextRunSeq` 只做 `max+1`，无空位跳让；现状 `scripts/rule-run.mjs:57-61` `listJsonFiles(dir).filter((p) => basename(p).startsWith(`${questionId}-`)).map((p) => ({ file: p, run: readJson(p) })).sort((a, b) => … \|\| a.run.runId.localeCompare(b.run.runId))`（`scripts/rule-exec.mjs:183-189` 同型） | 哨兵 `C01-03.json`（`{"sentinel":"keep"}`）会被当 run 读入；缺 `runId` 时 comparator 抛 TypeError，TC-RUN-04（占位跳号）既不能通过也可能直接崩；与 spec FR-01 规则 5「不得覆盖占位文件」冲突 | Task 1 Files 增列 `readRuns` / `readTaskRuns` 的过滤（只收「有 `runId` 且 id 合法」的条目；comparator 用 `String(a.run.runId ?? '')`），Step 4/5 生成 runId 时 `while (existsSync(join(dir, `${rid}.json`))) rid = 下一个` |
| P1-3 | P1 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:110` `覆盖：…`TC-RUN-14`（非法 id 写 deviations）。`；`:36` 的 Produces 只有 `parseRunId` / `nextRunSeq` / `formatRunId`；spec `docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design.md:94` 要求 `{ kind: "run-id-unparseable", file, at }` 写 `understanding/deviations.jsonl`、`execution/deviations.jsonl` | TC-RUN-14 无实现落点，完成判据 `plan:122` 必红；spec 规则 3 的偏差账要求悬空 | Task 1 增一步：在 `recordRun` / `recordExecRun` 扫描现存文件名时，对解析失败项调 `appendDeviation`（现状 `scripts/rule-run.mjs:12` 已导入该函数），并把 `scripts/lib/deviations.mjs` 列入 Files |
| P1-4 | P1 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:456` `复述默认读整条规则；`replay-input --mode slim` 才用义务清单；清单生成失败自动回退整条规则。`；spec `docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design.md:289` 固定串为 `「复述默认读整条规则；`--mode slim` 才用义务清单」` | plan 给的字面不含 AC-08 固定串（多出 `replay-input ` 前缀、反引号位置不同），按 AC-08 / TC-TXT-02 的 Grep 断言会 miss，改完仍判不通过 | Step 3 逐字改用 AC-08 原文（不含 `replay-input `），或同步改 AC-08 与 testcase `:333` TC-TXT-02 三处；二者择一，不得只改一处 |
| P1-5 | P1 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:333` 只列 `scripts/rule-report.mjs:539` 与 `initRun`/`reopenRun`；`:355-357` 新签名为 `(root, rule, startedAt = new Date(), version)`；现状调用点另有 `scripts/rule-report.mjs:550` `return reportPathFor(reportDirFor(root, rule), primaryModel(root, rule))` 与 `:991` `return reportDirFor(root, rule, now)` | `version` 无缺省，未改的调用点会 join 出 `…/rule/<rule>/undefined/<stamp>/`，报告落点与 AC-11 路径正则不符；`defaultReportPath` / `resolveReportDir` 两条链路静默失效 | Task 6 Files 列全 4 个调用点（:550/:991/:1036/:1089），并规定 `version` 缺省回退（如取 `tasks.json.version`，取不到则 exit 2，禁止写 `undefined`） |
| P1-6 | P1 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:431` Files 只列 `skills/rule-eval/SKILL.md:79`、`:252`、`:277`、`:82`；现状仍有三处旧口径：`skills/rule-eval/SKILL.md:61` `它建 `<stamp(startedAt)>-<id>-four-dim/``、`:242` `四维报告：`<stamp>-<rule>-four-dim/rule-four-dim-report-<模型>.md``、`:286` `submissions/<模型>/<specVersion>--<submissionId>.json`、`:288` `docs/reports/evaluation/rule/<YYYYMMDDHHmmss>-<rule>-four-dim/` | FR-02 去版本前缀、FR-10 三层目录落地后，技能正文仍教旧路径，下一轮执行者会按正文写到旧位置，工具与文档互相打脸；且没有 AC 能抓到 | Task 8 Files 补 `:61`、`:242`、`:286`、`:288`；完成判据加一条：`Grep 'specVersion}--' skills/rule-eval/SKILL.md` 0 命中、`Grep '-four-dim/' skills/rule-eval/SKILL.md` 仅剩 legacy 说明 |
| P1-7 | P1 | `docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design-testcase.md:80` `rg -c '^\| TC-[A-Z]+-[0-9]{2} \| (AC\|FR)-' … # 覆盖总表 65`；本席等价式复跑：同模式得 **39** 行（其余 26 行第二列为 `验收 AC-…`，不匹配该式）；`docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:496` 又引 `现为 65/80` | 取数命令与声明数字不符，属不可复现的事实断言；评审与后续轮若照抄该命令会得 39 并误判覆盖缺口 | 把该行命令改为不限定第二列（`rg -c '^\| TC-[A-Z]+-[0-9]{2} \| ' …`，实测 65），或改数字为 39 并改注释口径；plan `:496` 同步 |
| P2-1 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:390` `新增用例并入 `scripts/rule-run.test.mjs`? 否——BOM 属检查器行为，写 `scripts/check-all.test.mjs`（若无则新建）` | Files 行含自问句与条件式「若无则新建」，属未定式表述；实测 `scripts/check-all.test.mjs` 不存在（Glob 0 条），但未进 Create 行 | 改为 `Create: scripts/check-all.test.mjs`，删去自问句；保留「BOM 属检查器行为」作一句理由 |
| P2-2 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:92` `// ...`、`:103` `// ...`、`:363-368` `export function reportRoundDirs(root, rule) { // 新：… // 旧：… }` | 代码块是占位而非最小可运行实现，执行者需自行补全；`reportRoundDirs` 无任何可执行语句，不算「实现」 | 占位块统一标「伪代码」；`reportRoundDirs` 给最小骨架（返回 `[{path, roundId, version, layout}]`，两分支 `listDirs` 过滤） |
| P2-3 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:117-120` 等 8 处 `git commit -m …`；`:174` `失败即 `git checkout -- tools/docgen/models/rules/jsons`` | 与「本轮不 commit/push」约束张力；回滚靠 `git checkout` 与 `:151` 「先写副本校验，再 rename」的自恢复策略不一致，数据目录若含未跟踪文件无法复原 | 明确「commit 归执行轮、由用户授权」；回滚改为复用既有两阶段迁移（`scripts/rule-run.mjs:627` 的「计划→校验→提交」），删掉 `git checkout --` 兜底 |
| P2-4 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:292` 只改 `scripts/rule-eval-status.mjs:103-127`（`toRuleOut` 的 JSON 输出）；人类可读输出 `scripts/rule-eval-status.mjs:141` `lines.push(`report: ${r.report.state} (basis=${r.report.basis}, path=${r.report.path ?? '-'})`)` 未含 `infer` | TC-STALE-04 判据 `/infer[:=]\s*"?model"?/` 未限定 `--json`，跑非 JSON 输出会 miss；测试与实现口径不一致 | Files 增列 `:141`，或把 TC-STALE-04 判据明确为「`--json` 下断言」 |
| P2-5 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:311-314` `evidence.models.filter((m) => m.model === currentModel)`；`scripts/lib/rule-eval-state.mjs:188` 的 `models` 只由 `modelNames(base, uMan, eMan, roundMeta)` 生成 | `--current-model` 给了一个无任何证据的模型时，`modelsToCheck` 为空 → `some()` 恒 false → 误判 `current`；AC-07 只覆盖正例 | 增一行：`currentModel && !evidence.models.some((m) => m.model === currentModel)` → 返回 `stale`/`missing`，并让 TC-STALE-02 夹具写明 M 有证据但无报告 |
| P2-6 | P2 | `skills/rule-eval/SKILL.md:244` `模型数 ≥3：`node scripts/rule-report-index.mjs --dir <该文件夹>` 生成 `index.md`；不足 3 个跳过`；`scripts/rule-report-index.mjs:33` `models=${list.length} < ${o.minModels}，跳过 index.md` | FR-10 新 version 级 `index.md`（`--finish` 自动、按 roundId 去重）与既有 folder 级 index（≥3 模型、独立命令）两套口径并存，spec/plan 均未说去留，读者无法判断哪个是准 | Task 6 增一句「既有 `rule-report-index.mjs` 维持 folder 级模型表；version 级 index 另名或用独立小节」，并在 SKILL `:244` 标明两者层级 |
| P2-7 | P2 | `docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design.md:334-338` 五行自查仍为 `待 SDET 产出后核` / `送审时核` | testcase 已产出（独立编写者、五要素、覆盖账齐），spec 自查表未回填终态，交付物自相矛盾 | 把第 1/2/3/5 行改为「已核」并写核对结论（指向 testcase 的 `:3-7`、`:157-172`） |
| P2-8 | P2 | `docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design-testcase.md:343` TC-NOTE-02 判据「脚本按段切分后两者不同段；同段即 fail」依赖旧并列串定位；`docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:461-463` 改成「统一为二分句」后旧串 0 命中 | 旧串被整句替换后「不同段」断言无对象，用例可能既非 pass 也非 fail（空断言），AC-09 的可机检性被削弱 | 判据改为二选一：「旧并列串 0 命中 即 pass」或「保留两段并断言分段」；在 testcase 与 plan Step 4 同步 |
| P2-9 | P2 | `skills/rule-eval/SKILL.md:277` 整行含 4 个分句（`…+ 执行答案，不看自证；一致只证「表达可被独立读回」…回退路径的复述仍计入…`）；`docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:455-457` 只给 3 句替换块 | 若按整行替换，会丢「一致只证…」「回退路径…」两句证据强度与观察项要求，等于顺手删规范 | Step 3 明确「只替换首句」，或替换块补回被删两句 |
| P2-10 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:181` `Modify: `scripts/rule-clean.mjs:129-155`（版本维度）`；该区间实为 `collectModelTargets` / `collectDerivedTargets`，且 `scripts/rule-clean.mjs` 全文 Grep `version\|specVersion` 0 命中；`:187` 却 Produces `cleanByVersion(dataRoot, version)` | 落点与产出名不匹配，执行者按行号改不到「版本维度」；`cleanByVersion` 无归属文件 | Files 写清「新增 `cleanByVersion` 于 `rule-clean.mjs`（新函数，非 129-155 改造）」；或改为在 `rule-report.mjs` 内实现版本清理 |

## 结论

- 通过：否。
- 有条件通过（候选项 + 触发信号列明）：不采用为本轮结论——P1 同时命中实现落点、AC 字面、覆盖数字三类，触发信号已全亮。
- **不通过（打回清单）：P0 = 0，P1 = 7，P2 = 10。**
  - 打回最小修法（按节号）：
    1. plan Task 2 / Task 3（`plan:157-171`、`plan:205-230`）：补子命令白名单落点（`rule-run.mjs:993`、`rule-exec.mjs:2112`），改 `v`→`sub`。
    2. plan Task 1（`plan:26-123`）：补「占位/碰撞跳位」与 `readRuns`/`readTaskRuns` 过滤，补 `run-id-unparseable` 偏差写入（`spec:94`）。
    3. plan Task 8 Step 3（`plan:451-459`）：固定串改为 AC-08 原文（`spec:289`）；Files 补 SKILL `:61/:242/:286/:288`。
    4. plan Task 6（`plan:333-357`）：列全 `reportDirFor` 四个调用点，`version` 禁止缺省为 `undefined`。
    5. testcase §2.4（`testcase:80`）与 plan 附录注（`plan:496`）：修正取数式或数字，使 65 可复跑。
  - P2 十条可在实现前批量顺改，不单列阻断。

## P0/P1 清零条件

| 条件 | 判据 | 当前 |
|---|---|---|
| C1 | P0 = 0 | 已满足（0） |
| C2 | P1-1～P1-7 全部关闭，且每条关闭证据为「改后文件:行 + 原文子串」 | 未满足（0/7） |
| C3 | 关闭后重跑 `check-plan map`（若无执行能力则由执行席复算）得 testcase 用例数 = plan 附录行数 | 未复核（本席无执行工具，见 A7） |
| C4 | `testcase:80` 取数式实跑数字 = 声明数字 | 未满足（39 ≠ 65） |

## 本表自检

| # | 校验项 | 判据 | 结果 | 证据 |
|---|---|---|---|---|
| 1 | 卡片必填字段 | 项 / 核对内容 / 判据 / 类型 / 结果 / 理由 / 适用性 / 证据 八列全在 | hit | 本文件 A 节表头（L19）与 B 节表头（L32）均为 8 列 |
| 2 | 求和 = 卡片数 | P0 + P1 + P2 = 问题表数据行数 | hit | 0 + 7 + 10 = 17；问题表数据行 17（P1-1～P1-7、P2-1～P2-10） |
| 3 | 锚点计数 | 依据锚 ≥ 3 且跨 ≥ 2 文件 | hit | 8 个文件：`scripts/rule-run.mjs`、`scripts/rule-exec.mjs`、`scripts/rule-report.mjs`、`scripts/lib/rule-eval-state.mjs`、`scripts/check-all.mjs`、`scripts/rule-clean.mjs`、`skills/rule-eval/SKILL.md`、`skills/rule-eval/references/lessons.md` |
| 4 | gate-record 行 | gate-record 行存在（或说明不适用） | na | 见 A8：本轮无 gate-record，已写明不适用理由与查无记录三元组 |
| 5 | 无问题时声明 | 问题项为空时须显式写「全过、无问题」 | na | 问题项非空（17 条），故不适用该声明 |

## 越权声明

- 越界处置动作：0。文件写入仅限本文件（`docs/superpowers/reviews/2026-11-25-rule-eval-consistency-and-naming/delivery-audit.md`，新建）。
- 未修改 spec / testcase / plan / 业务代码；未执行任何写仓库数据的命令；未 commit / push / 建分支。
- 未执行命令说明：本实例工具集无命令执行能力（无 RunCommand / Bash），用户指定的 4 条核对命令均未运行，已在 A7 记 `na` + 理由，不写「通过」。
- 依「冲突裁决：用户 > 规则 > 本席」：用户要求实跑命令优先于本席命令白名单，但环境不提供执行工具，属能力缺失而非权限拒绝；由此产生的复算缺口交独立席位完成，本席不自证。
- 无越权即无 sha256 清单；本表所引证据均为只读核对结果。

---

## 复审（第 2 次）

> 声明：本节只追加，不改写首轮问题表与首轮结论。
> 取证方式：本席无命令执行工具，用户转述的 `check-plan` / `npm run doc:name` 输出仅作参考、**未采信**；下列每条判定均由本席对改后文件重新 Read/Grep 得出。
> 范围：`d:\Seed\retro-skills` 工作区，2026-11-25 改后的 plan / testcase / spec 与现状脚本。

### R1 P1 逐条核销

| ID | 状态 | 改后证据（文件:行 + 原文） | 关闭判据 |
|---|---|---|---|
| P1-1 | closed | `docs/superpowers/plans/2026-11-25-rule-eval-consistency-and-naming.md:143` `- Modify: `scripts/rule-run.mjs:993`（子命令白名单数组…`；`:175` `在 `main` 中把 `sub` 加入白名单数组与错误文案：`；`:207` `- Modify: `scripts/rule-exec.mjs:2112`（子命令白名单数组与错误文案）`；`:234` `同时把 `migrate-submissions` 加入 `rule-exec.mjs:2112` 的白名单数组与错误文案`；现状 `scripts/rule-run.mjs:993` `if (!['record', 'judge', 'status', 'migrate'].includes(sub)) throw fail(2, …)`；`scripts/rule-exec.mjs:2112` 同型白名单均存在 | 两命令的入口落点与 `sub` 变量已补，执行不再撞「未知子命令」 |
| P1-2 | closed | `plan:31-32` 两行 Files：「Modify: scripts/rule-run.mjs:57-107（readRuns 过滤 + record 生成段）」「Modify: scripts/rule-exec.mjs:183-189、:354-413」；`plan:89`「先把 readRuns 的过滤改成『只收有 runId 且 parseRunId 可解析的条目』，comparator 用 String(a.run.runId ?? '') 防哨兵文件抛错」；`plan:96`「while (existsSync(join(runDir, runId.json))) {」 | 哨兵过滤 + comparator 防抛 + 占位跳让三件齐 |
| P1-3 | closed | `plan:33` `- Modify: `scripts/lib/deviations.mjs`（复用 `appendDeviation`，不新增导出）`；`:100` `// 对 id 非法 / 不可解析的现存文件名记偏差（spec FR-01 规则 3）`；`:103` `if (!parseRunId(rid)) appendDeviation(understandingDir, { kind: 'run-id-unparseable', file: rid, at: … })`；`:111` `（占位跳位 + 非法 id 偏差写 `execution/deviations.jsonl`）` | 理解度/执行度两本偏差账均有落点与实现步 |
| P1-4 | closed | `plan:518`「首句改为与 AC-08 完全一致的字面（不含 replay-input 前缀）：」；`plan:521`「复述默认读整条规则；--mode slim 才用义务清单；清单生成失败自动回退整条规则。」（含 AC-08 固定串，`docs/superpowers/specs/…-design.md:289`「复述默认读整条规则；--mode slim 才用义务清单」） | 字面已逐字对齐，Grep 固定串可命中 |
| P1-5 | closed | `plan:372-373` `- Modify: `scripts/rule-report.mjs:539`（`reportDirFor`）`、`- Modify: `scripts/rule-report.mjs:550`（`defaultReportPath`）、`:991`（`resolveReportDir`）、`:1036`、`:1089`（`initRun` / `reopenRun` 调用点）`；`:395-397` `if (!version) throw failReport(2, '缺 specVersion：给 --spec-version，或在 execution/tasks.json 写 version')`；现状 5 处 `reportDirFor` 全部在本文件（Grep 5 行，含定义与 4 调用点） | 四个调用点列全，`undefined` 路径段被 exit 2 挡住 |
| P1-6 | closed（验据有瑕，见 P2-R1） | `plan:497`「Modify: skills/rule-eval/SKILL.md:61、:242、:286、:288（旧报告目录 / specVersion-- 路径描述，随 FR-02/FR-10 同步）」；`:524` 逐行列出四处改法；现状 `skills/rule-eval/SKILL.md:61`「它建 <stamp(startedAt)>-<id>-four-dim/」、`:242`「四维报告：<stamp>-<rule>-four-dim/rule-four-dim-report-<模型>.md」、`:286`「submissions/<模型>/<specVersion>--<submissionId>.json」、`:288`「docs/reports/evaluation/rule/<YYYYMMDDHHmmss>-<rule>-four-dim/」均存在 | 四处旧落点已进 Files 与 Step，残留验据缺陷降级 P2 |
| P1-7 | closed | `docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design-testcase.md:80` `rg -c '^\| TC-[A-Z]+-[0-9]{2} \| [^|]+ \| (正例|负例|边界) \|' … # 覆盖总表 65`；本席同式复跑 = 65（见 R4），数字与命令一致 | 取数式可复现，65 为真 |

### R2 首轮 P2 逐条处置

| ID | 处置 | 改后证据（文件:行 + 原文） |
|---|---|---|
| P2-1 | closed | `plan:454` `- Create: `scripts/check-all.test.mjs`（BOM 属检查器行为，用例放这里；`scripts/check-all.mjs` 自身仍由 `npm run check` 验证）`（自问句已删） |
| P2-2 | closed | `plan:162` `// 伪代码骨架（执行轮补全实现；四步顺序不可调换）`；`plan:412-431` `export function reportRoundDirs(root, rule) {` 已给可执行骨架 |
| P2-3 | closed | `plan:23` `本 plan 的 `git commit` 步骤归**执行轮**，由用户授权后执行；本设计轮不 commit、不 push、不建分支。`；`plan:200` 回滚改为 `复用既有两阶段迁移（`scripts/rule-run.mjs:627` 的「计划 → 校验 → 提交」）`，`git checkout` 已删 |
| P2-4 | closed | `plan:326` `- Modify: `scripts/rule-eval-status.mjs:103-127`（`toRuleOut` JSON 输出 `report.infer`）、`:141`（人类可读行追加 `infer=`，或把 TC-STALE-04 判据限定为 `--json`）` |
| P2-5 | closed | `plan:345-347` `// currentModel 在证据里完全不存在 → 直接 stale/missing，避免空集合 some() 恒 false 误判 current` + `return { state: 'missing', path: null, basis: mode, infer: 'model' }` |
| P2-6 | closed | `plan:404` `既有 `rule-report-index.mjs`（`skills/rule-eval/SKILL.md:244`，≥3 模型 folder 级模型表）与新的 version 级 index 分属两层：保留前者作 folder 级模型表，新 index 用独立小节标题「轮次索引」` |
| P2-7 | closed | `docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design.md:334` `已核：文件存在且命名符合（testcase 头 `:1-5`）`；`:336` `已核：testcase `:157-172` 覆盖账；共 65 条（正 19 / 负 18 / 边界 28）`（数字经 R4 复算一致） |
| P2-8 | closed | `testcase:343` `旧并列串 0 命中即 pass；若仍命中，则须按空行切段后两者不同段，同段即 fail` |
| P2-9 | closed | `plan:518` `**只替换首句**，保留原行后续「一致只证…」与「回退路径…」两句` |
| P2-10 | closed | `plan:208` `- Modify: `scripts/rule-clean.mjs`（**新增** `cleanByVersion(dataRoot, version)`；不是改造 `:129-155` 的 `collectModelTargets`）`；`:254` 同口径复述 |

### R3 复审新增（P2，记录不阻塞）

| ID | 等级 | 现象（文件:行 + 原文） | 影响 | 修法 |
|---|---|---|---|---|
| P2-R1 | P2 | `plan:554` 完成判据 `Grep 'specVersion}--' skills/rule-eval/SKILL.md` 0 命中`；而现状残留串是尖括号形式 `skills/rule-eval/SKILL.md:286` `submissions/<模型>/<specVersion>--<submissionId>.json`；本席分式复核：`specVersion}--` 在该文件 0 命中，`specVersion>--` 1 命中 | 该判据改造前后都恒为 0 命中，属空判据，抓不到 `:286` 漏改（P1-6 的防线失效） | 判据改为 `Grep 'specVersion>--' skills/rule-eval/SKILL.md` 0 命中，或直接 grep `<specVersion>--` |
| P2-R2 | P2 | `plan:96`「while (existsSync(join(runDir, runId.json)))」、`plan:101`「for (const p of listJsonFiles(runDir))」、`plan:103`「appendDeviation(understandingDir, …)」；现状 `scripts/rule-run.mjs:139`「const roundDir = join(runsDir(understanding), safeName(run.modelId))」，且 `understandingDir` 是函数 `scripts/rule-run.mjs:44`「export const understandingDir = (ruleId, root = REPO) => join(root, 'tools', …)」；Grep `runDir` 于 `scripts/rule-run.mjs` = 0 命中 | 代码块照抄会 ReferenceError（`runDir` 未定义）、或把函数当目录传入（偏差写错位置）；且 while/deviation 段需放在 `const roundDir` 之后 | Step 4 代码把 `runDir` 改为 `roundDir`、`understandingDir` 改为局部 `understanding`，并注明该段位于 `const roundDir = …` 之后 |
| P2-R3 | P2 | `plan:279`「Produces: readReplaySlim(execDir, roundId)、writeReplaySlim(execDir, roundId, value)」；现状既有单参用例 `scripts/rule-exec.test.mjs:1461`「writeReplaySlim(dir, { used: true, checklistSha: 'abc', fallback: [] })」、`:1555`「const state = readReplaySlim(dir)」未列入 Task 4 改造清单 | 签名变更后既有用例会写错形状，Step 5「跑测试 PASS」需先改这三处，否则失败原因会误导向新实现 | Task 4 Step 1 明写「同步把 `rule-exec.test.mjs:1460-1465`、`:1555` 的单参调用改为带 `roundId`」 |

### R4 独立复算（本席 Grep，不采信转述）

| 项 | 声明值 | 本席复核 | 证据 |
|---|---|---|---|
| testcase 覆盖总表（新取数式） | 65 | 65 | `testcase:80` 模式 `^\| TC-[A-Z]+-[0-9]{2} \| [^|]+ \| (正例|负例|边界) \|` 计数 = 65 |
| 正 / 负 / 边界 | 19 / 18 / 28 | 19 / 18 / 28 | `testcase:82-84` 三式分别计数 19、18、28 |
| plan 附录 A 行数 | 65 | 65 | `plan:563` 表头下 `^\| TC-[A-Z]+-\d{2} \| Task` 计数 = 65 |
| plan 附录 ID 集合 = testcase ID 集合 | 一致 | 一致 | 分族计数：testcase `TC-RUN` 30 = 2×15、`TC-(SLIM|STALE)` 32 = 2×16、`TC-(SUB|BOM)` 26 = 2×13、其余 42 = 2×21；plan 对应 15 / 16 / 13 / 21，总数 65 = 65 |
| Task 2/3 白名单落点 | 与现状相符 | 相符 | `scripts/rule-run.mjs:993` `if (!['record', 'judge', 'status', 'migrate'].includes(sub))`；`scripts/rule-exec.mjs:2112` `if (!['tasks', 'record', … 'migrate-timing'].includes(sub))` |
| Task 6 四个调用点 | 存在 | 存在 | `scripts/rule-report.mjs:550` `return reportPathFor(reportDirFor(root, rule), primaryModel(root, rule))`；`:991` `return reportDirFor(root, rule, now)`；`:1036` 与 `:1089` 均 `const reportDir = reportDirFor(root, rule, now)` |
| Task 8 Files 含四处旧落点 | 含 | 含 | `plan:497` 四行；现状 `skills/rule-eval/SKILL.md:61` / `:242` / `:286` / `:288` 四行原文均存在 |
| spec §9 回填 | 已核 | 已核 | `…-design.md:334-338` 五行状态均非「待核」 |

### R5 复审计数

| 等级 | 首轮 | 本轮关闭 | 本轮新增 | 复审未关闭 |
|---|---|---|---|---|
| P0 | 0 | — | 0 | **0** |
| P1 | 7 | 7（P1-1～P1-7） | 0 | **0** |
| P2 | 10 | 10（P2-1～P2-10） | 3（P2-R1～R3） | **3（记录，不阻塞）** |

### R6 结论

- **通过**：P0 = 0，P1 = 0；3 条 P2 为记录项，可在执行轮顺改，不构成打回。
- 执行轮需带上的 3 条顺改：P2-R1 修 `plan:554` 的验据串；P2-R2 修 `plan:96-103` 的变量名与段落位置；P2-R3 在 Task 4 Step 1 列明既有单参用例。

### R7 越权声明

- 越界处置动作：0。本轮仅追加本文件；未改 spec / testcase / plan / 代码；未 commit / push。
- 未执行任何命令（本实例无命令执行能力）；用户转述的命令输出未作为本表证据，仅作对照。
- 排版说明：复审节新增表格已规避嵌套反引号；首轮表格 `delivery-audit.md:34` / `:38` / `:51` / `:55` 仍含连续双反引号，按本轮指令「不改写首轮问题表」未动。本文件在 `docs/` 下、会被 ④ 段 markdown 检查扫到（`scripts/lib/scan.mjs:7` `export const DEFAULT_SKIP_DIRS = new Set(['.git', '.superpowers', '.session', 'lessons', '.trae', 'node_modules', 'tmp'])`，不含 `docs`）。若 `npm run check` ④ 段报本文件「表格列数不一致」，修法是把这 4 行的嵌套反引号改为「」引用——纯排版，不改任何判定。
