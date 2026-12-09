# `npm run check` 运行账本与档位收紧 —— 测试用例（testcase）

> **设计档 / N**：**设计档：全量｜N：3**。定级依据：本任务同时改 `scripts/**`（账本、报告、wrapper、两处接线）、`skills/**`（1 个技能正文 + 5 处载体 + 2 处交付节点）、`package.json` 与 `docs/guide/**`，命中「同时动到 src/scripts/skills/data 多个位置」的全量档；见 `skills/designing-testcase-first/references/tiers.md` 的全量条目。
>
> **需求源（唯一）**：`docs/prd/20261209115452-check-run-ledger-and-tier-tightening/index.md`（下文简称 PRD；`PRD:行号` 指该文件行号）。
>
> **参考件（第二来源，不是实现）**：`docs/prd/20261209115452-check-run-ledger-and-tier-tightening/demo-code.md`（下文简称 demo；`demo:行号` 指该文件行号）。
>
> **编写者**：`senior-sdet`（测试设计席）。
>
> **独立性声明**：本文件由 `senior-sdet` 在独立上下文中编写；编写者 ≠ spec 作者 ≠ 施工者。本席未参与本 PRD 的起草与裁定，未参与 B0–B4 任一批次实施，未修改 `scripts/**`、`skills/**`、`package.json`、`docs/prd/**`、`docs/guide/**` 下任何文件。本席不代签任何人：全文出现的 `senior-sdet` 仅指本文件的编写者。
>
> **适用范围（读数与判据都只在此范围内成立）**：仓库 `d:\Seed\retro-skills`、分支 `master`、目录 `docs/superpowers/specs`（本文件所在目录）；被测面 = PRD §5.1 的九个功能。时间点 = 2026-12-09 编写时；施工后行号可能漂移，锚点以「原文子串」为准复核。
>
> **回答目标**：本文件回答「PRD §5.1 的九个功能与 §5.2 的十一条验收判据，各自用什么可机判的用例证明成立；以及在关开关、目标文件已存在、空账本、中断、升级全量、域门失败、封闭清单未放行、C2c 三类判红、降档行缺出处、技能正文缺段这十类反例下，系统应当给出什么唯一结果」。
>
> **落点**：本文件是本次唯一写入产物（`docs/superpowers/specs/2026-12-09-check-run-ledger-and-tier-tightening-design-testcase.md`）。
>
> **执行说明（未授权不查）**：本席权限为「不跑任何命令」，全文「步骤」「判据」栏是**给施工方 / 审计方执行**的指令，不是本席的执行记录。凡带「实施后」标记的命令或期望值，指 B1 / B2 批次落地后才存在或才应成立。本席未获授权执行也不执行任何命令，故本文件不含本席自己的命令输出。
>
> **状态**：v1，待复核。

---

## 0 术语表（每个术语都给中文解释）

| 术语 | 中文解释 | 锚（含原文子串） |
|---|---|---|
| 账本 / 运行账本 | 一次 check 运行在本地追加写出的 JSONL 记录文件，用来事后回答「跑了哪档、多久、多大输出、有没有命中」，不进 git | `PRD:121` 原文 ``落点 `.session/log/check/runs.jsonl`，一次运行写三类行`` |
| 三类行 | 账本里的三种事件：`start`（开跑）、`gate`（单个子门耗时）、`end`（收尾，结束时间的唯一载体） | `PRD:125` 原文 `` `start` / `gate` / `end`；有 start 无 end 即被中断或崩溃 `` |
| 顶层运行 / 子运行 | 顶层 = 用户直接敲的那条命令产生的记录；子运行 = 它派生出的子进程（如 impact 升级全量后 spawn 的 check-all）产生的记录，用 `parent` 字段区分 | `PRD:228` 原文 ``用 `tier` 与 `parent` 区分顶层与子运行；报告按档位分列，不把子运行计入顶层墙钟`` |
| 升级全量 | impact 判出「改动命中全局输入 / 无法归类 / src-scripts 无测试依赖」后改为跑全量的分支 | `check-impact.mjs:171` 原文 ``runFull(`改动了 ${codeChanged.length} 个 src/scripts 文件，但没有任何测试依赖它们（疑似发现面缺口）`)`` |
| 开关（`CHECK_RUN_LOG`） | 关掉账本写的环境变量；`=0` 即关闭，默认不设任何环境变量 | `PRD:137` 原文 ``开关：`CHECK_RUN_LOG=0` 关闭；`CHECK_RUN_LOG_FILE` 改路径。默认不设任何环境变量。`` |
| 报告 / `check:runs` | 读账本出汇总的命令，给按档位次数 / 中位 / p90 / 输出字节 / 命中率 / 最慢子门 | `PRD:141` 原文 ``支持 `--since` 取窗、`--json` 给机器读`` |
| 档位（L1–L4） | check 的测试范围：L1 域名门、L2 跳非测试段、L3 影响面、L4 全量 | `skills/reviewing-check-usage/SKILL.md:35` 原文 ``L1 域门 `npm run check:<域>`（只跑该域 checker，秒级）；…L4 `npm run check`（全量，分钟级）`` |
| 节点 | 「什么时候必须出示 check 证据」的时间点，四值闭集：提交 / 批出口 / 送审 / 交付 | `skills/reviewing-check-usage/SKILL.md:56` 原文 ``节点 ∈ {提交, 批出口, 送审, 交付}；提交 L2–L4 / 批出口 L3–L4 / 送审与交付 = L4`` |
| 使用点 | 一行对执行者构成指令的 check 命令；本 PRD 改成「执行性指令行即入集」，并给封闭豁免清单 | `PRD:146` 原文 ``使用点定义去掉「须带节点词与证据形态」，改为「执行性指令行即入集」`` |
| C2c 全量闸 | 新增判据：L4 只许出现在送审 / 交付，提交与批出口出现 L4 判 P1；送审 / 交付的 L4 行须带「全量理由」；同一 diff 内 L4 ≤1 条 | `PRD:145` 原文 ``新增 C2c 全量闸：L4 只在送审 / 交付允许`` |
| 高配理由口子 | 现行 C2a 允许「档位高于应有档，只要同段写理由就过」，C2c 只堵其中的 L4 分支 | `skills/reviewing-check-usage/SKILL.md:51` 原文 ``高于应有档（高配）须同段写理由，否则 P1`` |
| 全量理由 | 送审 / 交付节点用 L4 时必须同段写的可核事实，三种：跨三域改动 / 改了门禁自身 / 发布前 | `PRD:145` 原文 ``送审 / 交付的 L4 行须带「全量理由：可核事实」`` |
| 封闭清单（`SESSION_ALLOWED`） | `.session/` 一级只许出现的一组固定名字；不在名单里的目录名会让 ⑤ 段判红 | `check-all.mjs:594` 原文 `const SESSION_ALLOWED = new Set(['README.md', 'reviews', 'rule-checks', 'tmp', 'temp', 'myconversationwithai'])` |
| 根因反证 / 判别力 | 用一个故意做坏的夹具证明「判据真的会红」，而不是只看通过态 | `check-all.mjs:602` 原文 ``console.error(`[session] .session/${name}/ 不在封闭清单里（见本仓 scripts/check-all.mjs 的 SESSION_ALLOWED）`)`` |
| 取数节 / `scs search` | 技能正文里新加的一节，教读者用检索命令取清单、数行、落盘、分页，基线不写死数字 | `PRD:148` 原文 ``新增「取数」节，用 `scs search` 取清单、数行、落盘、分页。`` |
| 降档行 | 把 `npm run check` 改成 `npm run check:impact` 的那 5 行载体正文，须同时带替代命令、节点词、出处具体值 | `PRD:149` 原文 ``5 处提交节点改 `npm run check:impact` 并补节点词与出处`` |
| 证据形态 | 使用点可判所需的两种收尾之一：`exit`（退出码 0）或 `末行`（末行文本） | `skills/reviewing-check-usage/SKILL.md:91` 原文 `证据形态二值`（同句续写：exit 或 末行） |
| L1 wrapper | 把每个 `check:<域>` 域名门包一层、统一打开始 / 结束时间的壳；壳不得改变域门自身的退出码 | `PRD:245` 原文 ``统一走 wrapper``（整格原文为 Q-8 那一行的裁定文本） |
| 出题分支（本条不适用） | 本任务不是「给 rule 出理解度题」，故不存在理解度题的四选项分支；相应核查记为不适用，理由见 §9 第 10 行 | `PRD:8` 原文 ``**回答目标**：check 的运行成本怎么零参数记录下来，档位怎么收紧才能同时满足快 / 好 / 省`` |

---

## 1 交付物声明与越界处置

| # | 声明项 | 内容 |
|---|---|---|
| 1 | 本轮写入文件 | 只有 `docs/superpowers/specs/2026-12-09-check-run-ledger-and-tier-tightening-design-testcase.md` 一个 |
| 2 | 未写入 | 未改 PRD（`docs/prd/20261209115452-check-run-ledger-and-tier-tightening/index.md`）、未改 demo（同目录 `demo-code.md`）、未写 spec / plan、未改 `scripts/**`、`skills/**`、`package.json`、`docs/guide/**`、`docs/reports/**`、`data/**`、`output/**`；未写 `progress.md`；未写 `docs/devworkflows/**/gate-record.md` |
| 3 | 越界处置动作 | **0 项**：本轮无越界写入，故无越权清单、无改前 / 改后 sha256、无待复原文件、无复算请求、无「不可复原 + 缺失基线」 |
| 4 | 命令执行 | 0 条。本席无命令授权；全文命令均为给施工方 / 审计方的执行指令 |
| 5 | 判据来源 | §2 事实基线逐条给 `path:line` 锚与原文子串，锚跨 7 个文件（PRD、demo、`check-all.mjs`、`check-impact.mjs`、`package.json`、`SKILL.md`、`check-skill-single-source.mjs`） |
| 6 | 不裁决 | §8 只记录 7 项观察（含 demo 报告过滤口径与 PRD 表述的张力），不裁决、不改 PRD、不代签 |

---

## 2 事实基线（每条给锚与复跑命令；锚跨 ≥2 个文件）

| # | 事实 | 锚（`path:line` + 原文子串） | 复跑命令（审计方执行） |
|---|---|---|---|
| 1 | 账本默认落点与三类行 | `PRD:121` 原文 ``落点 `.session/log/check/runs.jsonl`，一次运行写三类行`` | `npx scs search "runs.jsonl" --path docs/prd/20261209115452-check-run-ledger-and-tier-tightening/index.md --json --limit 5` |
| 2 | 开关与改路径 | `PRD:137` 原文 ``开关：`CHECK_RUN_LOG=0` 关闭；`CHECK_RUN_LOG_FILE` 改路径`` | 同上，pattern 换 `CHECK_RUN_LOG` |
| 3 | 报告字段与开关 | `PRD:141` 原文 ``按 `id` 配对 start 与 end``；``支持 `--since` 取窗、`--json` 给机器读`` | `npx scs search "check-runs-report" --path docs/prd/20261209115452-check-run-ledger-and-tier-tightening/index.md --json --limit 5` |
| 4 | 现状 `SESSION_ALLOWED` 无 `log` | `check-all.mjs:594` 原文 `const SESSION_ALLOWED = new Set(['README.md', 'reviews', 'rule-checks', 'tmp', 'temp', 'myconversationwithai'])` | `npx scs search "SESSION_ALLOWED = new Set" --path scripts/check-all.mjs --json --limit 5` |
| 5 | 未放行即判红的文案 | `check-all.mjs:602` 原文 ``console.error(`[session] .session/${name}/ 不在封闭清单里（见本仓 scripts/check-all.mjs 的 SESSION_ALLOWED）`)`` | `npx scs search "不在封闭清单里" --path scripts/check-all.mjs --json --limit 5` |
| 6 | ⑤ 段通过与跳过的两种输出 | `check-all.mjs:625` 原文 `⑤ .session 结构检查通过（一级只含封闭清单档位；tmp/ 为空）`；`check-all.mjs:627` 原文 `⑤ .session 结构检查跳过（无该目录：干净环境 / CI）` | `npx scs search "⑤ .session 结构检查" --path scripts/check-all.mjs --json --limit 5` |
| 7 | C2c 目前在技能正文里不存在 | 查无记录：范围 = 仓库 `d:\Seed\retro-skills`；方式 = 检索式 `C2c`；结果 = 命中 2 个文件（`docs/prd/.../index.md`、`docs/prd/.../demo-code.md`），`skills/**` 下 0 条 | `npx scs search "C2c" --path skills --json --limit 5` → 施工前 `total=0`、施工后 ≥1 |
| 8 | 现行高配理由口子（C2c 只堵 L4） | `skills/reviewing-check-usage/SKILL.md:51` 原文 `高于应有档（高配）须同段写理由，否则 P1` | `npx scs search "高于应有档（高配）须同段写理由" --path skills/reviewing-check-usage/SKILL.md --json --limit 5` |
| 9 | 节点四值与区间 | `skills/reviewing-check-usage/SKILL.md:56` 原文 `提交 L2–L4 / 批出口 L3–L4 / 送审与交付 = L4` | `npx scs search "送审与交付 = L4" --path skills/reviewing-check-usage/SKILL.md --json --limit 5` |
| 10 | 正文现状仍写死「31 行」 | `skills/reviewing-check-usage/SKILL.md:16` 原文 `存量 31 行不回填；只审本次 diff 碰到的使用点。` | `npx scs search "存量 31 行" --path skills/reviewing-check-usage/SKILL.md --json --limit 5` → 施工前 1、施工后 0 |
| 11 | 现行取点方式含三个 check 命令名（以竖线分隔的单个正则） | `skills/reviewing-check-usage/SKILL.md:17` 原文 `取点正则`（同一行紧随其后列出 `npm run check` / `npm run check:quick` / `npm run check:impact` / `check-all\.mjs` 四个词） | `npx scs search "取点正则" --path skills/reviewing-check-usage/SKILL.md --json --limit 5` |
| 12 | L1 域名门的真实入口 | `package.json:27` 原文 `"check:skills": "node scripts/common/checks/check-skill-single-source.mjs",` | `npx scs search "check:skills" --path package.json --json --limit 5` |
| 13 | 域名门失败即 exit 1 | `scripts/common/checks/check-skill-single-source.mjs:158` 原文 `if (findings.length > 0) {`（同函数 `:161` `return 1`） | `npx scs search "check-skill-single-source 未通过" --path scripts/common/checks/check-skill-single-source.mjs --json --limit 5` |
| 14 | 全量 / 跳测试的末行文案 | `check-all.mjs:867` 原文 ``console.log(skipTests ? 'check 部分通过（测试段已跳过：本次未执行任何用例）' : 'check 全部通过')`` | `npx scs search "check 部分通过（测试段已跳过" --path scripts/check-all.mjs --json --limit 5` |
| 15 | impact 自报档名写 L2（与正文把该命令叫 L3 不一致） | `check-impact.mjs:233` 原文 ``const laneName = quick ? 'L1：仅改动文件语法 + 受影响测试' : 'L2：非测试段全跑 + 受影响测试'`` | `npx scs search "laneName = quick" --path scripts/common/tools/check-impact.mjs --json --limit 5` |
| 16 | 无改动时的早退文案 | `check-impact.mjs:130` 原文 `console.log('impact 未执行（没有检测到改动文件；要验证请跑 npm run check）')` | `npx scs search "impact 未执行（没有检测到改动文件" --path scripts/common/tools/check-impact.mjs --json --limit 5` |
| 17 | 升级全量是 spawn 子进程 | `check-impact.mjs:120` 原文 ``const r = spawnSync(process.execPath, [join(REPO, 'scripts', 'check-all.mjs')], { cwd: REPO, stdio: 'inherit' })`` | `npx scs search "runFull" --path scripts/common/tools/check-impact.mjs --json --limit 5` |
| 18 | 顶层墙钟按 `parent` 判定（D-1 已修） | `demo-code.md:234` 原文 `const top = runs.filter((r) => !r.parent)` | `npx scs search "!r.parent" --path docs/prd/20261209115452-check-run-ledger-and-tier-tightening/demo-code.md --json --limit 5` |
| 19 | end 行在 exit 钩子里同步写 | `demo-code.md:136` 原文 `process.on('exit', (code) => {` | 同文件 pattern `process.on('exit'` |
| 20 | `--since` 非法值的文案与退出码 | `demo-code.md:195` 原文 ``console.error(`--since 只接受 <n>d / <n>h / <n>m / all，收到：${sinceArg}`)``；同函数 `:196` `process.exit(2)` | `npx scs search "--since 只接受" --path docs/prd/20261209115452-check-run-ledger-and-tier-tightening/demo-code.md --json --limit 5` |
| 21 | 报告无样本时的首行 | `demo-code.md:290` 原文 ``console.log(`check-runs：无记录（${file}）；先跑一次 npm run check 或 npm run check:impact`)`` | 同文件 pattern `check-runs：无记录` |
| 22 | 报告有样本时的首行格式 | `demo-code.md:293` 原文 ``console.log(`check-runs 报告｜窗口 ...｜样本 ${report.runs.total} 次（顶层 ${report.runs.topLevel}，子运行 ${report.runs.subRuns}，中断 ${report.runs.interrupted}）`)`` | 同文件 pattern `check-runs 报告` |
| 23 | ④ 段表格列数判红 | `check-all.mjs:481` 原文 ``mdFindings.push({ file: rel, line: j + 1, check: `表格列数不一致（表头 ${head.length} 列，该行 ${n} 列）` })``；输出格式 `check-all.mjs:556` 原文 ``console.error(`[markdown] ${f.file}:${f.line} ${f.check}`)`` | `npx scs search "表格列数不一致" --path scripts/check-all.mjs --json --limit 5` |
| 24 | `--out` 三条硬约束 | `PRD:36` 原文 ``# C-1 全仓行数（明细落仓外；--out 不得落在 --root 内，且不覆盖已有文件）``；`PRD:38` 原文 ``# C-2 全仓文件数（--files-only 须与 --json 同用，且与 --out 互斥）`` | `npx scs search "--out 不得落在 --root 内" --path docs/prd/20261209115452-check-run-ledger-and-tier-tightening/index.md --json --limit 5` |
| 25 | 基线不写死数字的裁定 | `PRD:97` 原文 `技能正文不再写死数字`（同一格续写：基线取 §取数 命令的 total） | `npx scs search "不再写死数字" --path docs/prd/20261209115452-check-run-ledger-and-tier-tightening/index.md --json --limit 5` |
| 26 | 5 处降档行的目标形态（含节点词、出处） | `demo-code.md:319` 原文 `出处：MAP3 §3 映射表`（该行位于 `skills/modeling-conventions/SKILL.md:26` 的替换列，同行含 `（提交节点）` 与 `npm run check:impact`） | `npx scs search "出处：MAP3" --path docs/prd/20261209115452-check-run-ledger-and-tier-tightening/demo-code.md --json --limit 20` |
| 27 | `.session/` 现状只有 `README.md`（`log` 目录尚未存在） | 查无记录：范围 = `d:\Seed\retro-skills\.session`；方式 = 目录列目录（Glob `.session/*`）；结果 = 仅 `README.md` 1 项，无 `log` | `Get-ChildItem .session -Force -Name` → 施工前仅 `README.md` 1 项 |

---

## 3 R 编号表（PRD §5.1 九个功能 → R1…R9）

| 编号 | PRD 功能（一句话） | PRD 节号 | 对应验收 |
|---|---|---|---|
| R1 | 三个档位（含 L1）跑完 check 都默认往 `.session/log/check/runs.jsonl` 追加 start / gate / end 三类行，不靠命令行参数 | §5.1 第 1 行；§3.1「账本」段 | V-1、V-2 |
| R2 | 一条 `npm run check:runs` 给出按档位次数 / 中位 / p90 / 输出字节 / 命中率 / 最慢子门，支持 `--since` 取窗与 `--json` | §5.1 第 2 行；§3.1「报告」段 | V-3、V-4 |
| R3 | impact 把本次影响面（改动数 / 受影响测试数 / 测试总数）写进同一次运行的 end 行 | §5.1 第 3 行；§3.1 字段表 `changed` / `affected` / `tests` 行 | V-5 |
| R4 | `.session/` 封闭清单放行 `log`，账本落盘后 ⑤ 段不判红 | §5.1 第 4 行；§3.1「账本」接线段 | V-2 |
| R5 | 技能正文新增 C2c 全量闸（提交 / 批出口判 P1、送审 / 交付须带全量理由、同 diff 内 L4 ≤1 条） | §5.1 第 5 行；§3.1「档位收紧」第 1 条 | V-6 |
| R6 | 技能正文新增「取数」节，用 `scs search` 取清单 / 数行 / 落盘 / 分页，基线不写死数字 | §5.1 第 6 行；§3.1「档位收紧」第 3、4 条 | V-7 |
| R7 | 5 处提交节点使用点降为 `npm run check:impact` 并补节点词与出处；送审 / 交付仍为 L4 且证据可判 | §5.1 第 7 行；§3.1「档位收紧」第 5 条 | V-8、V-9 |
| R8 | 改完技能正文后技能形态不破（frontmatter / 表格列数 / 围栏 / 技能自查 0 findings） | §5.1 第 8 行；§4 B2 出口判据 | V-10 |
| R9 | L1 域名门（`check:<域>`）统一走 wrapper 入账，wrapper 不改变域门自身的退出码与首行 | §5.1 第 9 行；§3.1 接线段 `package.json` 行 | V-11 |

---

## 4 覆盖总表（每行指回 R；R1…R9 每条至少 1 条 TC）

| TC | 覆盖 R | 类型 | 一句话意图 |
|---|---|---|---|
| TC-001 | R1 | 正例 | 不设任何环境变量，L3 跑完账本自动多出一对 start / end |
| TC-002 | R1 | 正例 | L4 顶层运行写 `tier:"L4"` |
| TC-003 | R1 | 正例 | 三类行齐：start / gate / end 都出现，gate 含 `tests` |
| TC-004 | R1 | 负例 | `CHECK_RUN_LOG=0` 关闭后账本行数一字不增，命令结论不变 |
| TC-005 | R1 | 边界 | `CHECK_RUN_LOG_FILE` 改落点后写进新文件，默认落点不增行 |
| TC-006 | R1 | 边界 | 只有 start 没有 end（中断）被报告计为 `interrupted`，不计入档位样本 |
| TC-007 | R1 | 边界 | 同一次运行 start 与 end 的 `id` 相同、`durMs > 0`、`atMs(end) ≥ atMs(start)` |
| TC-008 | R1 | 边界 | 账本落点不可写时记账静默失败，check 结论与退出码不被改变 |
| TC-009 | R2 | 正例 | 有样本时首行是 `check-runs 报告`，exit 0 |
| TC-010 | R2 | 正例 | `--json` 三段齐：`byTier` / `findings` / `slowGates` |
| TC-011 | R2 | 正例 | `slowGates` 里有 `gate` 为 `tests` 且耗时 > 0 的行（子门耗时可见） |
| TC-012 | R2 | 负例 | 空账本文件不报错：首行 `check-runs：无记录`，exit 0 |
| TC-013 | R2 | 边界 | 账本目录整体不存在时同样走无记录分支，输出无异常栈 |
| TC-014 | R2 | 负例 | `--since 7x` 非法 → exit 2 且首行给合法值枚举 |
| TC-015 | R2 | 边界 | `--since 24h` 只取窗内样本：3 天前的手造行被排除 |
| TC-016 | R2 | 边界 | `--top 1` 只出一门，长度 = 1 |
| TC-017 | R2 | 边界 | 账本里混入坏行（非 JSON）时跳过坏行、exit 0、其余样本仍算 |
| TC-018 | R2 | 边界 | 单行账本 ≤ 1024 字节（防「无限增长」变成「单行膨胀」） |
| TC-019 | R3 | 正例 | impact 的 end 行同时含 `changed` / `affected` / `tests` |
| TC-020 | R3 | 负例 | 升级全量产生父子两次运行，且子运行不计入顶层墙钟 |
| TC-021 | R3 | 边界 | 无改动文件时只 1 对 start / end，输出 `impact 未执行`，exit 0 |
| TC-022 | R3 | 负例 | 子运行（全量段）失败时父运行 exit 同步非 0，父子 `exit` 一致 |
| TC-023 | R4 | 正例 | 放行 `log` 后 ⑤ 段通过且输出无 `[session]` |
| TC-024 | R4 | 负例 | 未放行的一级目录形态下 ⑤ 段判红，exit 1，错误行原文可核 |
| TC-025 | R4 | 边界 | 账本目录被清空 / 删除后 ⑤ 段不是判红而是跳过 |
| TC-026 | R5 | 正例 | C2c 段在技能正文位，检索命中 1 次且含 L4 |
| TC-027 | R5 | 负例 | 提交节点写 L4 → P1（C2c 第一类判红） |
| TC-028 | R5 | 负例 | 送审节点 L4 缺「全量理由」→ P1（第二类判红） |
| TC-029 | R5 | 负例 | 同 diff 两条 L4 → P1 且修改意见指向「合并到节点最强的一条」（第三类判红） |
| TC-030 | R5 | 正例 | 送审 L4 带 `全量理由：跨三域改动` → 放行 是，P1 0 |
| TC-031 | R5 | 负例 | 技能正文缺 C2c 段时检索 total = 0（判据判别力反证） |
| TC-032 | R5 | 边界 | C2c 只管 L4：提交节点写 L3 走 C2a，不判 C2c |
| TC-033 | R6 | 正例 | 取数节在位：`scs search` 在正文出现 ≥2 次 |
| TC-034 | R6 | 正例 | `--out` 落仓外临时目录成功，行数 > 0 |
| TC-035 | R6 | 负例 | `--out` 目标已存在 → 非零退出且原文件字节不变 |
| TC-036 | R6 | 负例 | `--out` 落在 `--root` 内 → 拒绝且不生成半成品 |
| TC-037 | R6 | 负例 | `--files-only` 与 `--out` 互斥 → 非零退出且不生成文件 |
| TC-038 | R6 | 边界 | 基线取 `total`：正文若再写死「存量 31 行」即判红 |
| TC-039 | R7 | 正例 | 三处技能里 `npm run check:impact` 命中 ≥5（5 处降档到位） |
| TC-040 | R7 | 正例 | 5 处降档行各带「提交节点」与「出处：MAP3」，各 ≥5 |
| TC-041 | R7 | 负例 | 任一处降档行缺出处即 C1 判 P1（含检索判别力反证） |
| TC-042 | R7 | 正例 | 交付节点仍为 L4，且命中行带 `末行` 或 `exit 0` |
| TC-043 | R7 | 负例 | 命中行只写「确保通过」→ C5 判 P2（缺证据形态） |
| TC-044 | R8 | 正例 | `scs check skills` 的 `findings` 为空数组 |
| TC-045 | R8 | 负例 | C2c 段表格列数不齐 → ④ 段判红并打印该文件行号 |
| TC-046 | R9 | 正例 | `npm run check:skills` 后账本出现 `tier:"L1"` |
| TC-047 | R9 | 负例 | L1 wrapper 透传非零退出码：域门红 → wrapper exit 与账本 `exit` 都非 0 |
| TC-048 | R9 | 边界 | wrapper 不改域门 stdout 首行（仍为域名门自己的 ok 行） |

---

## 5 用例明细（每条五要素：覆盖 / 前置 / 步骤 / 预期 / 判据）

### 5.1 组 A：账本默认写入（R1）

#### TC-001 零参数落盘（L3）

- **覆盖**：R1｜V-1
- **前置**：`output/` 四件已生成（缺则先 `npm run agents:generate`、`npm run rules:generate`、`npm run index:write`、`npm run attribution:write`，依据 `check-all.mjs:47-L52`）；记录账本跑前行数到变量：
  `$before = (Get-Content .session\log\check\runs.jsonl -ErrorAction SilentlyContinue | Measure-Object -Line).Lines`
- **步骤**：
  1. 确认无任何 `CHECK_RUN_LOG*` 环境变量：`Remove-Item Env:CHECK_RUN_LOG -ErrorAction SilentlyContinue; Remove-Item Env:CHECK_RUN_LOG_FILE -ErrorAction SilentlyContinue`
  2. 跑一次最便宜的 L3：`npm run check:impact -- --files docs/guide/checks/README.md`
  3. 看落点：`Test-Path .session\log\check\runs.jsonl`
  4. 取本次新增行：`Get-Content .session\log\check\runs.jsonl | Select-Object -Skip $before`
- **预期**：步骤 2 退出码 0；步骤 3 输出 `True`；步骤 4 至少 2 行，允许出现 `"tier":"sub"` 的子运行行（impact 的非测试段会派生 check-all）；判据只数 `"tier":"L3"` 的 start 与其同 `"id"` 的 end 各至少 1 行
- **判据**：三条全中判通过；`Test-Path` 为 `False`，或 L3 的 start 与 end 的 `id` 不同，判失败

#### TC-002 L4 顶层写 `tier:"L4"`

- **覆盖**：R1｜V-2
- **前置**：同 TC-001 的生成前置；`$before` 同上
- **步骤**：
  1. `npm run check`
  2. `Get-Content .session\log\check\runs.jsonl | Select-Object -Skip $before | Select-String -Pattern '"kind":"end","tier":"L4"','"tier":"L4","cmd":"check"'`
- **预期**：步骤 1 末行 `check 全部通过`、退出码 0；步骤 2 至少 1 行命中（end 行里 `tier` 为 `L4`）
- **判据**：末行与命中同时成立判通过；末行为 `check 未通过` 或 0 行命中判失败

#### TC-003 三类行齐（含 `gate:"tests"`）

- **覆盖**：R1｜V-2、V-4
- **前置**：已跑过一次成功的 `npm run check`（TC-002 即满足），账本里存在 `tests` 子门记录
- **步骤**：
  1. `Select-String -Path .session\log\check\runs.jsonl -Pattern '"kind":"start"' | Measure-Object | Select-Object -ExpandProperty Count`
  2. `Select-String -Path .session\log\check\runs.jsonl -Pattern '"kind":"gate"' | Measure-Object | Select-Object -ExpandProperty Count`
  3. `Select-String -Path .session\log\check\runs.jsonl -Pattern '"kind":"end"' | Measure-Object | Select-Object -ExpandProperty Count`
  4. `Select-String -Path .session\log\check\runs.jsonl -Pattern '"gate":"tests"' | Measure-Object | Select-Object -ExpandProperty Count`
  5. `$g = (Get-Content .session\log\check\runs.jsonl | Where-Object { $_ -match '"gate":"tests"' } | Select-Object -First 1 | ConvertFrom-Json).id; (Select-String -Path .session\log\check\runs.jsonl -Pattern ('"id":"' + $g + '"') | Measure-Object).Count`
- **预期**：步骤 1 ≥1；步骤 2 ≥2；步骤 3 ≥1；步骤 4 ≥1；步骤 5 ≥3（同一个 `id` 至少出现 start、gate、end 三行）
- **判据**：五个下界全满足判通过；步骤 4 为 0（测试段没计时）或步骤 5 < 3（三类行不属于同一次运行）判失败

#### TC-004 `CHECK_RUN_LOG=0` 关闭

- **覆盖**：R1（反例：开关必须真的关得掉）
- **前置**：账本已存在；`$before = (Get-Content .session\log\check\runs.jsonl | Measure-Object -Line).Lines`
- **步骤**：
  1. `$env:CHECK_RUN_LOG = '0'`
  2. `npm run check:impact -- --files docs/guide/checks/README.md`
  3. `$after = (Get-Content .session\log\check\runs.jsonl | Measure-Object -Line).Lines`
  4. `Remove-Item Env:CHECK_RUN_LOG`
  5. 输出 `$before` 与 `$after`
- **预期**：步骤 2 退出码 0，末行以 `impact 通过（` 开头；步骤 5 两个数相等（`$after - $before = 0`）
- **判据**：末行前缀与「行数差 0」同时成立判通过；行数差 > 0 判失败（开关失效）；步骤 2 退出码 ≠ 0 也判失败（关闭账本不得改结论）

#### TC-005 `CHECK_RUN_LOG_FILE` 改落点

- **覆盖**：R1
- **前置**：`New-Item -ItemType Directory -Force $env:TEMP\tc-ledger-t5 | Out-Null`；`$beforeDefault = (Get-Content .session\log\check\runs.jsonl | Measure-Object -Line).Lines`
- **步骤**：
  1. `$env:CHECK_RUN_LOG_FILE = "$env:TEMP\tc-ledger-t5\runs.jsonl"`
  2. `npm run check:impact -- --files docs/guide/checks/README.md`
  3. `(Get-Content $env:TEMP\tc-ledger-t5\runs.jsonl | Measure-Object -Line).Lines`
  4. `$afterDefault = (Get-Content .session\log\check\runs.jsonl | Measure-Object -Line).Lines`
  5. `Remove-Item Env:CHECK_RUN_LOG_FILE`
- **预期**：步骤 3 ≥2；步骤 4 与 `$beforeDefault` 相等
- **判据**：步骤 3 ≥2 且默认落点行数不变判通过；步骤 3 报文件不存在，或默认落点被写判失败

#### TC-006 只有 start 没有 end（中断）

- **覆盖**：R1｜（PRD §6 风险「升级全量被算两次」的对偶面：一次不完整的运行）
- **前置**：`New-Item -ItemType Directory -Force $env:TEMP\tc-ledger-t6 | Out-Null; Copy-Item .session\log\check\runs.jsonl $env:TEMP\tc-ledger-t6\runs.bak.jsonl -Force`
- **步骤**：
  1. 清空账本：`Set-Content -Path .session\log\check\runs.jsonl -Value '' -NoNewline`
  2. 手工追加一条中断运行（无 end）：`Add-Content -Path .session\log\check\runs.jsonl -Value '{"v":1,"id":"c-fixture-t6","kind":"start","tier":"L3","cmd":"check:impact","at":"2026-12-09T00:00:00.000Z","atMs":1796323200000,"branch":"master","pid":1,"parent":null,"root":"d:/Seed/retro-skills"}'`
  3. `npm run check:runs -- --json`
  4. 在输出里取 `runs.total`、`runs.interrupted`、`byTier` 长度
  5. 还原：`Copy-Item $env:TEMP\tc-ledger-t6\runs.bak.jsonl .session\log\check\runs.jsonl -Force`
- **预期**：步骤 3 退出码 0；步骤 4 为 `runs.total = 0`、`runs.interrupted = 1`、`byTier` 为空数组 `[]`
- **判据**：三个值全中判通过；`interrupted = 0`（说明只认 end 配不出孤儿 start）或 `byTier` 非空（说明把中断算成了样本）判失败

#### TC-007 同一次运行的 id 与耗时自洽

- **覆盖**：R1
- **前置**：TC-001 或 TC-002 已产出一条完整运行
- **步骤**：
  1. 取最后一条 end 行的 id：`$id = (Get-Content .session\log\check\runs.jsonl | Select-String -Pattern '"kind":"end"' | Select-Object -Last 1).Line | ConvertFrom-Json | Select-Object -ExpandProperty id`
  2. 取该 id 的 start 行：`Get-Content .session\log\check\runs.jsonl | Select-String -SimpleMatch $id | Where-Object { $_.Line -match '"kind":"start"' }`
  3. 取该 id 的 end 行并打印 `durMs`、`atMs`：`Get-Content .session\log\check\runs.jsonl | Select-String -SimpleMatch $id | Where-Object { $_.Line -match '"kind":"end"' }`
- **预期**：步骤 2 恰 1 行；步骤 3 恰 1 行且 `durMs` 为 > 0 的整数、`"atMs"` 值 ≥ start 行的 `"atMs"`
- **判据**：三条全中判通过；start 行 0 行或 2 行以上（同一 id 重复写 start）、`durMs` ≤ 0、时间倒序，任一成立判失败

#### TC-008 落点不可写时记账静默失败、结论不变

- **覆盖**：R1
- **前置**：造一个「路径是目录」的落点：`New-Item -ItemType Directory -Force "$env:TEMP\tc-ledger-t8\runs.jsonl" | Out-Null`
- **步骤**：
  1. `$env:CHECK_RUN_LOG_FILE = "$env:TEMP\tc-ledger-t8\runs.jsonl"`
  2. `npm run check:impact -- --files docs/guide/checks/README.md 2>&1 | Tee-Object -Variable out`
  3. 检查 `$out` 里是否出现未捕获异常标记：`$out | Select-String -Pattern 'EISDIR','UnhandledPromiseRejection'`
  4. `Remove-Item Env:CHECK_RUN_LOG_FILE`
- **预期**：步骤 2 退出码 0，末行以 `impact 通过（` 开头；步骤 3 命中 0 行
- **判据**：退出码 0 且步骤 3 为 0 行判通过；退出码 ≠ 0（记账故障污染 check 结论）或出现 `EISDIR` 栈判失败

### 5.2 组 B：汇总报告（R2）

#### TC-009 有样本时首行格式

- **覆盖**：R2｜V-3
- **前置**：账本里至少 1 条完整运行（TC-001 满足）。本 TC 的命令属「实施后」（`check:runs` 由 B1 加进 `package.json`）
- **步骤**：
  1. `npm run check:runs 2>&1 | Tee-Object -Variable out`
  2. `$out[0]`
  3. `$LASTEXITCODE`
- **预期**：步骤 2 以 `check-runs 报告｜窗口` 开头；步骤 3 为 `0`
- **判据**：首行前缀与退出码同时成立判通过；首行为 `check-runs：无记录...`（说明配对逻辑把有样本判成无样本）或退出码 ≠ 0 判失败

#### TC-010 `--json` 三段齐

- **覆盖**：R2｜V-3
- **前置**：同 TC-009
- **步骤**：
  1. `npm run check:runs -- --json 2>&1 | Set-Content $env:TEMP\tc-report.json`
  2. `Get-Content $env:TEMP\tc-report.json -Raw | ConvertFrom-Json | Select-Object -ExpandProperty byTier | Measure-Object | Select-Object -ExpandProperty Count`
  3. `(Get-Content $env:TEMP\tc-report.json -Raw | ConvertFrom-Json).findings | Select-Object runsWithFindings,hitRate,total`
  4. `(Get-Content $env:TEMP\tc-report.json -Raw | ConvertFrom-Json).slowGates | Measure-Object | Select-Object -ExpandProperty Count`
  5. `$c = (Get-Content $env:TEMP\tc-report.json -Raw | ConvertFrom-Json).cost; $c | Select-Object wallMs,outBytes,medOutBytes`
- **预期**：步骤 2 ≥1；步骤 3 三个字段都存在（值可为 0）；步骤 4 ≥1；步骤 5 三个字段都存在且为非负整数；整份 JSON 可被 `ConvertFrom-Json` 解析
- **判据**：五项全成立判通过；缺任一段（`byTier` / `cost` / `findings` / `slowGates`）或 JSON 解析失败判失败

#### TC-011 子门耗时可见且 `medMs` 是中位数（`gate:"tests"`）

- **覆盖**：R2｜V-4、V-13、V-16
- **前置**：TC-003 已满足（账本含 `"gate":"tests"`）；备份账本：`Copy-Item .session\log\check\runs.jsonl $env:TEMP\tc-ledger-t11.bak -Force`
- **步骤**：
  1. 追加 3 条同门样本（`durMs` 为 1000 / 1000 / 9000）：`1..3 | ForEach-Object { $d = if ($_ -eq 3) { 9000 } else { 1000 }; Add-Content .session\log\check\runs.jsonl ('{"v":1,"id":"t11","kind":"gate","gate":"t11-probe","atMs":1,"durMs":' + $d + ',"exit":0,"outBytes":0}') }`
  2. `npm run check:runs -- --top 50 --json 2>&1 | Set-Content $env:TEMP\tc-report-t11.json`
  3. `$all = (Get-Content $env:TEMP\tc-report-t11.json -Raw | ConvertFrom-Json).slowGates`；`$g = $all | Where-Object { $_.gate -eq 'tests' }`；`$p = $all | Where-Object { $_.gate -eq 't11-probe' }`
  4. `$g | Select-Object gate,n,medMs,totalMs`；`$p | Select-Object gate,n,medMs,totalMs`；`$all.Count`
  5. 还原：`Copy-Item $env:TEMP\tc-ledger-t11.bak .session\log\check\runs.jsonl -Force`
- **预期**：步骤 4 的 `$all.Count` ≥4，且含 `tests` 与至少 3 个 `runCheck` 门名；`tests` 恰 1 个对象，`n` ≥1、`medMs` > 0、`totalMs` > 0；`t11-probe` 恰 1 个对象，`n` = 3、`medMs` = 1000、`totalMs` = 11000
- **判据**：`$all.Count` ≥4，且 `$all.gate` 去掉 `tests` 与 `t11-probe` 后仍 ≥3，且两个对象数值全中，判通过；`$all.Count` <4、去重后 <3、`t11-probe` 的 `medMs` 为 3667（用了均值）或 `tests` 缺行，判失败

#### TC-012 空账本报告

- **覆盖**：R2｜V-3（反例）
- **前置**：`New-Item -ItemType Directory -Force $env:TEMP\tc-ledger-t12 | Out-Null; Copy-Item .session\log\check\runs.jsonl $env:TEMP\tc-ledger-t12\runs.bak.jsonl -Force`
- **步骤**：
  1. `Set-Content -Path .session\log\check\runs.jsonl -Value '' -NoNewline`
  2. `npm run check:runs 2>&1 | Tee-Object -Variable out`
  3. `$out[0]`；`$LASTEXITCODE`
  4. `npm run check:runs -- --json 2>&1 | Set-Content $env:TEMP\tc-report-t12.json`
  5. `(Get-Content $env:TEMP\tc-report-t12.json -Raw | ConvertFrom-Json).runs.total`
  6. 还原：`Copy-Item $env:TEMP\tc-ledger-t12\runs.bak.jsonl .session\log\check\runs.jsonl -Force`
- **预期**：步骤 3 首行为 `check-runs：无记录（`，退出码 `0`；步骤 5 为 `0`
- **判据**：首行前缀、退出码、`runs.total=0` 三者同时成立判通过；抛异常 / 退出码 ≠ 0 / 首行打成 `check-runs 报告` 判失败

#### TC-013 账本目录整体不存在

- **覆盖**：R2
- **前置**：备份整目录：`Copy-Item .session\log\check $env:TEMP\tc-ledger-t13 -Recurse -Force`
- **步骤**：
  1. `Remove-Item .session\log\check -Recurse -Force`
  2. `npm run check:runs 2>&1 | Tee-Object -Variable out`
  3. `$out -match 'Error:'`；`$LASTEXITCODE`
  4. 还原：`Copy-Item $env:TEMP\tc-ledger-t13 .session\log\check -Recurse -Force`
- **预期**：步骤 2 首行为 `check-runs：无记录（`；步骤 3 的 `Error:` 命中 0 行、退出码 `0`
- **判据**：首行前缀 + 无 `Error:` + 退出码 0 判通过；出现异常栈判失败

#### TC-014 `--since` 非法值

- **覆盖**：R2（反例：输入非法必须给可读枚举）
- **前置**：账本存在（内容不强求）
- **步骤**：
  1. `npm run check:runs -- --since 7x 2>&1 | Tee-Object -Variable out`
  2. `$out[0]`；`$LASTEXITCODE`
- **预期**：步骤 2 首行等于 `--since 只接受 <n>d / <n>h / <n>m / all，收到：7x`；退出码 `2`
- **判据**：首行逐字相符且退出码为 2 判通过；打成报告 / 退出码 0 / 退出码 1 判失败

#### TC-015 `--since 24h` 取窗

- **覆盖**：R2
- **前置**：`New-Item -ItemType Directory -Force $env:TEMP\tc-ledger-t15 | Out-Null; Copy-Item .session\log\check\runs.jsonl $env:TEMP\tc-ledger-t15\runs.bak.jsonl -Force`
- **步骤**：
  1. 追加 3 天前的一对行（`atMs` 用固定旧值）：`Add-Content .session\log\check\runs.jsonl -Value '{"v":1,"id":"c-fixture-t15","kind":"start","tier":"L2","cmd":"check:quick","at":"2026-12-06T00:00:00.000Z","atMs":1796515200000,"branch":"master","pid":2,"parent":null,"root":"d:/Seed/retro-skills"}'`
  2. `Add-Content .session\log\check\runs.jsonl -Value '{"v":1,"id":"c-fixture-t15","kind":"end","tier":"L2","cmd":"check:quick","at":"2026-12-06T00:00:09.000Z","atMs":1796515209000,"durMs":9000,"exit":0,"outBytes":10,"errBytes":0,"findings":0}'`
  3. `$all = (npm run check:runs -- --since all --json | ConvertFrom-Json).runs.total`
  4. `$d24 = (npm run check:runs -- --since 24h --json | ConvertFrom-Json).runs.total`
  5. 还原：`Copy-Item $env:TEMP\tc-ledger-t15\runs.bak.jsonl .session\log\check\runs.jsonl -Force`
- **预期**：`$all - $d24 = 1`（旧样本被 `24h` 窗口排除）
- **判据**：差值为 1 判通过；差值为 0（窗口没生效）或 ≥2（窗口边界算错）判失败

#### TC-016 `--top 1`

- **覆盖**：R2
- **前置**：账本里子门记录 ≥2 种（TC-003 满足）
- **步骤**：
  1. `npm run check:runs -- --top 1 --json | Set-Content $env:TEMP\tc-report-t16.json`
  2. `(Get-Content $env:TEMP\tc-report-t16.json -Raw | ConvertFrom-Json).slowGates | Measure-Object | Select-Object -ExpandProperty Count`
  3. `npm run check:runs -- --top 1`
- **预期**：步骤 2 等于 `1`；步骤 3 的最后一行以 `最慢门 Top1：` 开头
- **判据**：计数为 1 且末行前缀成立判通过；计数 > 1 判失败

#### TC-017 坏行不崩

- **覆盖**：R2
- **前置**：`Copy-Item .session\log\check\runs.jsonl $env:TEMP\tc-ledger-t17.bak.jsonl -Force`；`$beforeTotal = (npm run check:runs -- --json | ConvertFrom-Json).runs.total`
- **步骤**：
  1. `Add-Content .session\log\check\runs.jsonl -Value 'not-json{{{'`
  2. `npm run check:runs -- --json 2>&1 | Set-Content $env:TEMP\tc-report-t17.json`
  3. `(Get-Content $env:TEMP\tc-report-t17.json -Raw | ConvertFrom-Json).runs.total`；`$LASTEXITCODE`
  4. 还原：`Copy-Item $env:TEMP\tc-ledger-t17.bak.jsonl .session\log\check\runs.jsonl -Force`
- **预期**：步骤 3 的 `runs.total` 与 `$beforeTotal` 相等，退出码 `0`
- **判据**：total 不变且退出码 0 判通过；JSON 解析失败 / 退出码 ≠ 0 / total 变化判失败

#### TC-018 单行字节上限

- **覆盖**：R2（对应 PRD §6「账本无限增长」风险的另一半：单行膨胀）
- **前置**：账本存在
- **步骤**：
  1. `Get-Content .session\log\check\runs.jsonl | ForEach-Object { $_.Length } | Measure-Object -Maximum | Select-Object -ExpandProperty Maximum`
- **预期**：最大值 ≤ `1024`
- **判据**：≤1024 判通过；>1024 判失败（说明把大字段如整段 stdout 写进了行）

### 5.3 组 C：impact 影响面（R3）

#### TC-019 end 行带影响面三字段

- **覆盖**：R3｜V-5
- **前置**：`$before = (Get-Content .session\log\check\runs.jsonl | Measure-Object -Line).Lines`
- **步骤**：
  1. `npm run check:impact -- --files skills/reviewing-check-usage/SKILL.md`
  2. `Get-Content .session\log\check\runs.jsonl | Select-Object -Skip $before | Select-String -Pattern '"kind":"end"' | Select-Object -Last 1 | ForEach-Object { $_.Line | ConvertFrom-Json } | Select-Object changed,affected,tests`
- **预期**：步骤 1 退出码 0；步骤 2 三个字段都存在，`changed.Count` = 1、`affected` 为 ≥0 的整数、`tests` 为 >0 的整数
- **判据**：字段齐且三值满足判通过；任一字段缺失（`changed` / `affected` / `tests`）判失败

#### TC-020 升级全量的父子两次运行

- **覆盖**：R3（反例：一次 impact 出两行 end）
- **前置**：账本存在；`$topBefore = (npm run check:runs -- --json | ConvertFrom-Json).runs.topLevel`；`$wallBefore = (npm run check:runs -- --json | ConvertFrom-Json).cost.wallMs`
- **步骤**：
  1. 触发升级：`npm run check:impact -- --files package.json`
  2. 取最近两行 end 与其同 `id` 的 start：`$rows = Get-Content .session\log\check\runs.jsonl | ForEach-Object { $_ | ConvertFrom-Json }; $ends = $rows | Where-Object { $_.kind -eq 'end' } | Select-Object -Last 2; $ends | ForEach-Object { $e = $_; $s = $rows | Where-Object { $_.kind -eq 'start' -and $_.id -eq $e.id }; [pscustomobject]@{ tier = $e.tier; parent = $s.parent; id = $e.id; exit = $e.exit; durMs = $e.durMs } }`
  3. `$topAfter = (npm run check:runs -- --json | ConvertFrom-Json).runs.topLevel`；`$wallAfter = (npm run check:runs -- --json | ConvertFrom-Json).cost.wallMs`
  4. 比较：`$topAfter - $topBefore`、`$wallAfter - $wallBefore`
- **预期**：步骤 2 两行的 `tier` 一个是 `L3`、一个是 `L4`；`L3` 行的 `parent` 为空（取自同 `id` 的 start 行），`L4` 行的 `parent` 为 `impact`；两个 `id` 不同，两行 `exit` 都是 0；步骤 4 的第一个数等于 `1`（顶层只算父运行），第二个数等于父运行那行的 `durMs`
- **判据**：档位 / `parent` / id 三组关系 + 顶层增量为 1 + 墙钟增量 = 父 `durMs`，全部成立判通过；顶层增量为 `2` 或墙钟增量 ≥ 父 + 子之和判失败（子运行被算进顶层）

#### TC-021 无改动文件

- **覆盖**：R3｜（`check-impact.mjs:130` 的早退分支）
- **前置**：工作区无未提交改动（`git status --porcelain` 输出为空）；`$before = (Get-Content .session\log\check\runs.jsonl | Measure-Object -Line).Lines`
- **步骤**：
  1. `npm run check:impact 2>&1 | Tee-Object -Variable out`
  2. `$out[0]`；`$LASTEXITCODE`
  3. `Get-Content .session\log\check\runs.jsonl | Select-Object -Skip $before | Measure-Object -Line | Select-Object -ExpandProperty Lines`
- **预期**：步骤 2 首行等于 `impact 未执行（没有检测到改动文件；要验证请跑 npm run check）`、退出码 `0`；步骤 3 为 `2`（恰 1 对 start / end）
- **判据**：首行逐字相符 + 退出码 0 + 新增 2 行判通过；首行含「通过」字样、或新增行数 ≠ 2 判失败

#### TC-022 子运行失败时父运行同步非 0

- **覆盖**：R3
- **前置**：备份目标技能正文：`New-Item -ItemType Directory -Force $env:TEMP\tc-bak-t22 | Out-Null; Copy-Item skills\reviewing-check-usage\SKILL.md $env:TEMP\tc-bak-t22\SKILL.md -Force`；`$before = (Get-Content .session\log\check\runs.jsonl | Measure-Object -Line).Lines`
- **步骤**：
  1. 注入一条悬空指针（必红）：`Add-Content skills\reviewing-check-usage\SKILL.md -Value '按 not-a-skill 执行'`
  2. `npm run check:impact -- --files package.json; $code = $LASTEXITCODE`
  3. `Get-Content .session\log\check\runs.jsonl | Select-Object -Skip $before | Select-String -Pattern '"kind":"end"' | ForEach-Object { $_.Line | ConvertFrom-Json } | Select-Object tier,exit`
  4. 还原：`Copy-Item $env:TEMP\tc-bak-t22\SKILL.md skills\reviewing-check-usage\SKILL.md -Force`；`git status --porcelain` 必须为空
- **预期**：`$code` = `1`；步骤 3 的父行 `tier` = `L3`、`exit` = `1`，子行 `tier` = `L4`、`exit` = `1`（子运行走全量段）
- **判据**：`$code` 与父子两行 `exit` 全为 1、且两行 `tier` 分别为 `L3` 与 `L4`，判通过；父 `exit` = 0（失败被吞）或子行 `tier` 不是 `L4` 判失败

### 5.4 组 D：会话目录放行（R4）

#### TC-023 放行 `log` 后 ⑤ 段通过

- **覆盖**：R4｜V-2
- **前置**：账本已产出一对 start / end（TC-001 满足），即 `.session/log/check/runs.jsonl` 存在
- **步骤**：
  1. `npx scs search "SESSION_ALLOWED = new Set" --path scripts/check-all.mjs --json --limit 5`
  2. `npm run check -- --skip-tests 2>&1 | Tee-Object -Variable out`
  3. `$out | Select-String -Pattern '⑤ .session 结构检查','\[session\]'`
- **预期**：步骤 1 命中行里含 `'log'`；步骤 3 恰 1 行且等于 `⑤ .session 结构检查通过（一级只含封闭清单档位；tmp/ 为空）`，`[session]` 命中 0 行
- **判据**：名单含 `log` + ⑤ 通过行存在 + 无 `[session]` 判通过；出现 `[session]` 行判失败（账本目录被 ⑤ 判红）

#### TC-024 未放行目录形态下 ⑤ 段判红（反例）

- **覆盖**：R4（反例：证明 ⑤ 段确实按白名单判红，而不是恒通过）
- **前置**：`.session/` 现状只有 `README.md`（§2 第 27 条）
- **步骤**：
  1. `New-Item -ItemType Directory -Force .session\log-probe | Out-Null`
  2. `npm run check -- --skip-tests 2>&1 | Tee-Object -Variable out`
  3. `$out | Select-String -Pattern '\[session\]'`；`$LASTEXITCODE`
  4. 清理：`Remove-Item .session\log-probe -Recurse -Force`
  5. 复跑：`npm run check -- --skip-tests 2>&1 | Select-String -Pattern '\[session\]'`
- **预期**：步骤 2 退出码 `1`；步骤 3 恰 1 行等于 `[session] .session/log-probe/ 不在封闭清单里（见本仓 scripts/check-all.mjs 的 SESSION_ALLOWED）`；步骤 5 命中 0 行
- **判据**：错误行逐字相符 + 退出码 1 + 清理后归零，三者成立判通过；步骤 3 为 0 行（说明 ⑤ 段对白名单失效）判失败

#### TC-025 账本目录被删后 ⑤ 段是跳过不是判红

- **覆盖**：R4
- **前置**：`Copy-Item .session\log\check $env:TEMP\tc-ledger-t25 -Recurse -Force`
- **步骤**：
  1. `Remove-Item .session\log\check -Recurse -Force`
  2. `npm run check -- --skip-tests 2>&1 | Select-String -Pattern '⑤ .session 结构检查','\[session\]'`
  3. 还原：`Copy-Item $env:TEMP\tc-ledger-t25 .session\log\check -Recurse -Force`
- **预期**：步骤 2 恰 1 行等于 `⑤ .session 结构检查通过（一级只含封闭清单档位；tmp/ 为空）`（`.session/` 本身仍存在，故不走「无该目录」分支），`[session]` 0 行
- **判据**：恰 1 行且无 `[session]` 判通过；出现 `[session]` 或两行都不出判失败

### 5.5 组 E：C2c 全量闸（R5）

#### TC-026 C2c 段在位

- **覆盖**：R5｜V-6
- **前置**：B2 批次已完成（技能正文已加 C2c 段）
- **步骤**：
  1. `npx scs search "C2c 全量闸" --path skills/reviewing-check-usage/SKILL.md --json --limit 5`
  2. `npx scs search "同一 diff 内 L4" --path skills/reviewing-check-usage/SKILL.md --json --limit 5`
- **预期**：步骤 1 `total` = `1`；步骤 2 `total` ≥ `1`
- **判据**：两个 total 下界成立判通过；步骤 1 为 0 判失败（技能正文缺 C2c）

#### TC-027 提交节点写 L4 → P1（第一类判红）

- **覆盖**：R5｜（对应 `PRD:242` Q-4 裁定）
- **前置**：`New-Item -ItemType Directory -Force $env:TEMP\tc-c2c | Out-Null`；夹具文件写入 `$env:TEMP\tc-c2c\commit-l4.md`，正文 1 行为：``5. 提交前跑 `npm run check`，末行 `check 全部通过`。（提交节点；出处：MAP3 §3 映射表）``
- **步骤**：
  1. 按 `skills/reviewing-check-usage/SKILL.md` 的 C3 + C2c 对夹具逐条判读
  2. 写汇总行与问题卡（6 列）
- **预期**：汇总行等于 `check-usage 审查：范围 $env:TEMP\tc-c2c\commit-l4.md；使用点 1；审核 P0 0 / P1 1 / P2 0；核对不一致 0；放行 否`；问题卡恰 1 行，其「判据」列为 `C2c`、「严重度」列为 `P1`、「修改意见」列含 `npm run check:impact` 与 `提交节点`
- **判据**：汇总行的 `P1 1` 与 `放行 否`、问题卡的判据列 = C2c，三者成立判通过；判成 P2 / 放行 是 / 判据列写成 C2a 判失败

#### TC-028 送审节点 L4 缺「全量理由」→ P1（第二类判红）

- **覆盖**：R5
- **前置**：夹具 `$env:TEMP\tc-c2c\review-l4-no-reason.md`，正文 1 行为：``送审前跑 `npm run check`（送审节点），末行 `check 全部通过`，exit 0。（出处：MAP3 §3 映射表）``
- **步骤**：
  1. 按 C2c 判读该夹具
  2. 写汇总行与问题卡
- **预期**：汇总行含 `P1 1` 与 `放行 否`；问题卡「判据」列 = `C2c`、「问题」列含 `全量理由`
- **判据**：两处同时成立判通过；判成放行 是（理由口子被当豁免）判失败

#### TC-029 同 diff 两条 L4 → P1（第三类判红）

- **覆盖**：R5
- **前置**：夹具 `$env:TEMP\tc-c2c\two-l4.md`，正文 2 行：第一行 ``交付前跑 `npm run check`（交付节点），末行 `check 全部通过`。（出处：MAP3 §3 映射表）；全量理由：发布前``；第二行 ``送审前跑 `npm run check`（送审节点），exit 0。（出处：MAP3 §3 映射表）；全量理由：跨三域改动``
- **步骤**：
  1. 按 C2c 第三条判读（同 diff 内 L4 ≤1 条）
  2. 写汇总行与问题卡
- **预期**：汇总行含 `使用点 2`、`P1 1`、`放行 否`；问题卡恰 1 行，「修改意见」列含 `保留节点最强的一条`
- **判据**：`P1 1`（不是 2，两条合并为一条判红）+ 修改意见含合并要求，两者成立判通过；判成 P1 2 或 放行 是 判失败

#### TC-030 送审 L4 带全量理由 → 放行

- **覆盖**：R5
- **前置**：夹具 `$env:TEMP\tc-c2c\review-l4-with-reason.md`，正文 1 行为：``送审前跑 `npm run check`（送审节点），末行 `check 全部通过`，exit 0；全量理由：跨三域改动（skills + scripts + data）。（出处：MAP3 §3 映射表）``
- **步骤**：
  1. 按 C1 / C3 / C5 / C2c 判读
  2. 写汇总行
- **预期**：汇总行等于 `check-usage 审查：范围 $env:TEMP\tc-c2c\review-l4-with-reason.md；使用点 1；审核 P0 0 / P1 0 / P2 0；核对不一致 0；放行 是`
- **判据**：`P1 0` 与 `放行 是` 成立判通过；判 P1（把有理由的 L4 也判红）判失败

#### TC-031 技能正文缺 C2c 段（判别力反证）

- **覆盖**：R5（反例：证明「C2c 在位」不是恒真）
- **前置**：`New-Item -ItemType Directory -Force $env:TEMP\tc-c2c | Out-Null; Copy-Item skills\reviewing-check-usage\SKILL.md $env:TEMP\tc-c2c\SKILL-no-c2c.md -Force`
- **步骤**：
  1. 在副本里删掉 C2c 整段（从 `### C2c 全量闸` 到该段末行）
  2. `npx scs search "C2c 全量闸" --path $env:TEMP\tc-c2c\SKILL-no-c2c.md --json --limit 5`
  3. `npx scs search "C2c 全量闸" --path skills/reviewing-check-usage/SKILL.md --json --limit 5`
  4. 清理：`Remove-Item $env:TEMP\tc-c2c\SKILL-no-c2c.md -Force`
- **预期**：步骤 2 `total` = `0`；步骤 3 `total` = `1`
- **判据**：两步 total 为 0 / 1 判通过；步骤 2 非 0（检索不到缺失）判失败（判据无判别力）

#### TC-032 C2c 只管 L4（提交节点 L3 走 C2a）

- **覆盖**：R5（与 `skills/reviewing-check-usage/SKILL.md:51` 的 C2a 分工）
- **前置**：夹具 `$env:TEMP\tc-c2c\commit-l3.md`，正文 1 行为：``5. 提交前跑 `npm run check:impact`（提交节点），exit 0。（出处：MAP3 §3 映射表）``
- **步骤**：
  1. 按 C2a + C3 + C2c 判读（下界 = max(路径映射档, 提交节点下限 L2) = L3，实际 L3）
  2. 写汇总行
- **预期**：汇总行含 `P1 0`、`放行 是`；问题卡为空
- **判据**：`P1 0` 且问题卡为空判通过；判成 P1（把 L3 也套 C2c）判失败

### 5.6 组 F：取数节（R6）

#### TC-033 取数命令在位

- **覆盖**：R6｜V-7
- **前置**：B2 批次已完成（取数节已进正文）
- **步骤**：
  1. `npx scs search "scs search" --path skills/reviewing-check-usage/SKILL.md --json --limit 20`
  2. `npx scs search "--out" --path skills/reviewing-check-usage/SKILL.md --json --limit 20`
- **预期**：步骤 1 `total` ≥ `2`；步骤 2 `total` ≥ `1`
- **判据**：两个下界成立判通过；步骤 1 为 0 判失败（取数节缺失）

#### TC-034 `--out` 落盘（仓外）

- **覆盖**：R6
- **前置**：`New-Item -ItemType Directory -Force $env:TEMP\tc-search | Out-Null`；`Remove-Item $env:TEMP\tc-search\hits.ndjson -ErrorAction SilentlyContinue`
- **步骤**：
  1. `npx scs search "npm run check|check-all\.mjs" --root . --exclude "docs/prd/20261209115452-check-run-ledger-and-tier-tightening/**" --out $env:TEMP\tc-search\hits.ndjson`
  2. `(Get-Content $env:TEMP\tc-search\hits.ndjson | Measure-Object -Line).Lines`
  3. `$LASTEXITCODE`
  4. `npx scs search "不覆盖" --path skills/reviewing-check-usage/SKILL.md --json --limit 5`
  5. `npx scs search "--files-only" --path skills/reviewing-check-usage/SKILL.md --json --limit 5`
- **预期**：步骤 1 退出码 `0`；步骤 2 为 > 0 的整数；步骤 4、5 的 `total` 各 ≥1（正文写明约束）
- **判据**：退出码 0 且行数 > 0 且正文两条约束各命中 ≥1 判通过；文件不存在、退出码 ≠ 0 或正文缺任一条约束判失败

#### TC-035 `--out` 目标已存在（反例）

- **覆盖**：R6｜`PRD:36` 原文 ``--out 不得落在 --root 内，且不覆盖已有文件``
- **前置**：`New-Item -ItemType Directory -Force $env:TEMP\tc-search | Out-Null`；预置哨兵文件：`Set-Content -Path $env:TEMP\tc-search\exists.ndjson -Value 'SENTINEL-LINE' -NoNewline`
- **步骤**：
  1. `npx scs search "npm run check|check-all\.mjs" --root . --exclude "docs/prd/20261209115452-check-run-ledger-and-tier-tightening/**" --out $env:TEMP\tc-search\exists.ndjson`
  2. `$LASTEXITCODE`
  3. `Get-Content $env:TEMP\tc-search\exists.ndjson -Raw`
- **预期**：步骤 2 为 `1`（非零）；步骤 3 等于 `SENTINEL-LINE`（未被覆盖）
- **判据**：非零退出 + 原文未变 判通过；退出码 0 或文件被改写判失败

#### TC-036 `--out` 落在 `--root` 内（反例）

- **覆盖**：R6
- **前置**：`Remove-Item tmp\tc-hits.ndjson -ErrorAction SilentlyContinue`（`tmp/` 属 `DEFAULT_SKIP_DIRS` 的跳过目录，见 `scripts/common/lib/scan.mjs:7`）
- **步骤**：
  1. `npx scs search "npm run check" --root . --out tmp\tc-hits.ndjson`
  2. `$LASTEXITCODE`；`Test-Path tmp\tc-hits.ndjson`
- **预期**：步骤 2 的退出码非 `0`，`Test-Path` 为 `False`
- **判据**：非零退出 + 不生成文件 判通过；生成文件或退出码 0 判失败

#### TC-037 `--files-only` 与 `--out` 互斥（反例）

- **覆盖**：R6｜`PRD:38` 原文 ``--files-only 须与 --json 同用，且与 --out 互斥``
- **前置**：`Remove-Item $env:TEMP\tc-search\mutex.ndjson -ErrorAction SilentlyContinue`
- **步骤**：
  1. `npx scs search "npm run check|check-all\.mjs" --root . --json --files-only --limit 1 --out $env:TEMP\tc-search\mutex.ndjson`
  2. `$LASTEXITCODE`；`Test-Path $env:TEMP\tc-search\mutex.ndjson`
- **预期**：退出码非 `0`；`Test-Path` 为 `False`
- **判据**：两者成立判通过；写出文件或退出码 0 判失败

#### TC-038 基线不写死数字

- **覆盖**：R6｜`PRD:97` 原文 ``技能正文不再写死数字，基线取 §取数 命令的 `total```
- **前置**：B2 批次已完成
- **步骤**：
  1. `npx scs search "存量 31 行" --path skills/reviewing-check-usage/SKILL.md --json --limit 5`
  2. `npx scs search "npm run check|check-all\.mjs" --path skills docs/guide README.md --json --limit 1`
  3. 取步骤 2 的 `total` 与正文中的数字比对（人工读正文「范围」节）
- **预期**：步骤 1 `total` = `0`；步骤 2 返回的 `total` 为数字；正文不出现任何与步骤 2 的 `total` 绑定的固定数字
- **判据**：步骤 1 为 0 且正文无写死基线数判通过；步骤 1 ≥1 判失败

### 5.7 组 G：5 处降档与 2 处交付留 L4（R7）

#### TC-039 5 处降为 impact

- **覆盖**：R7｜V-8
- **前置**：B2 批次已完成（5 处载体已改）
- **步骤**：
  1. `npx scs search "npm run check:impact" --path skills/modeling-conventions skills/rule-modeling skills/carrier-conventions --json --limit 50`
  2. 记录 `total` 与命中文件清单
- **预期**：步骤 1 `total` ≥ `5`，命中文件清单含 3 个不同文件（`modeling-conventions` / `rule-modeling` / `carrier-conventions`）
- **判据**：`total` ≥5 且文件数 = 3 判通过；`total` <5 判失败

#### TC-040 每处降档行带节点词与出处

- **覆盖**：R7｜V-8
- **前置**：B2 批次已完成
- **步骤**：
  1. `$hits = (npx scs search "npm run check:impact" --path skills/modeling-conventions skills/rule-modeling skills/carrier-conventions --json --limit 50 | ConvertFrom-Json).data.matches`
  2. `$hits | ForEach-Object { [pscustomobject]@{ path = $_.path; both = (($_.text -match '提交节点') -and ($_.text -match '出处：MAP3')) } }`
  3. `($hits | Where-Object { $_.text -notmatch '提交节点' -or $_.text -notmatch '出处：MAP3' }).Count`
- **预期**：步骤 1 的 `$hits.Count` ≥ `5`；步骤 2 每条 `both` 都为 `True`；步骤 3 等于 `0`
- **判据**：命中行数 ≥5 且违规行 0 判通过；任一行不同时含两件判失败（不能靠两组独立检索各 ≥5 蒙过）

#### TC-041 一处缺出处即判 P1（含判别力反证）

- **覆盖**：R7（反例：C1 缺出处）
- **前置**：`Copy-Item skills\rule-modeling\SKILL.md $env:TEMP\tc-c2c\rule-modeling-no-src.md -Force`
- **步骤**：
  1. 在副本里把 `出处：MAP3 §3 映射表` 全部删掉（保留 `npm run check:impact` 与 `提交节点`）
  2. `npx scs search "出处：MAP3" --path $env:TEMP\tc-c2c\rule-modeling-no-src.md --json --limit 50`
  3. 按 C1 判读该副本的降档行
  4. 清理：`Remove-Item $env:TEMP\tc-c2c\rule-modeling-no-src.md -Force`
- **预期**：步骤 2 `total` = `0`；步骤 3 的结论为 `P1` 且问题卡「判据」列 = `C1`
- **判据**：total 为 0 且判 P1 判通过；判 P2 / 放行 是 判失败

#### TC-042 交付节点仍 L4 且证据可判

- **覆盖**：R7｜V-9
- **前置**：B2 批次已完成（两处交付节点已补证据形态）
- **步骤**：
  1. `npx scs search "npm run check" --path skills/agent-modeling --json --limit 20`
  2. 逐条命中行核对：是否含 `交付节点`，且是否含 `末行` 或 `exit 0`
- **预期**：步骤 1 `total` ≥ `2`；每条命中行都同时满足「含交付节点」与「含 末行 或 exit 0」
- **判据**：全部命中行满足判通过；任一行缺 `交付节点`（C3 判错区间）或缺证据形态（C5 判 P2）判失败

#### TC-043 只写「确保通过」→ C5 判 P2

- **覆盖**：R7（反例：证据形态缺失）
- **前置**：夹具 `$env:TEMP\tc-c2c\deliver-vague.md`，正文 1 行为：``交付前跑 `npm run check`（交付节点），确保通过。（出处：MAP3 §3 映射表）``
- **步骤**：
  1. 按 C5 判读
  2. 写汇总行与问题卡
- **预期**：汇总行含 `P2 1` 且 `放行 是`（P2 只记数不阻断）；问题卡「判据」列为 `C5`、「修改意见」列给出可替换的完整行（含 `exit 0` 或 `末行`）
- **判据**：`P2 1` + 放行 是 + 修改意见可替换，三者成立判通过；判 P1 或修改意见写成散文判失败

### 5.8 组 H：技能形态（R8）

#### TC-044 技能形态不破

- **覆盖**：R8｜V-10
- **前置**：B2 批次已完成。本 TC 命令属「实施后」（`scs check skills` 的 manifest 口径按 `skilldependencies/manifest.json`）
- **步骤**：
  1. `npx scs check skills --root . --manifest skilldependencies/manifest.json --json 2>&1 | Set-Content $env:TEMP\tc-skills.json`
  2. `(Get-Content $env:TEMP\tc-skills.json -Raw | ConvertFrom-Json).findings | Measure-Object | Select-Object -ExpandProperty Count`
  3. `$LASTEXITCODE`
- **预期**：步骤 2 为 `0`；步骤 3 为 `0`
- **判据**：findings 计数 0 且退出码 0 判通过；计数 >0 判失败（须把每条 finding 原文附在失败记录里）

#### TC-045 C2c 段表格列数不齐 → ④ 段判红

- **覆盖**：R8（反例：技能正文改坏后必须被机械检查兜住）
- **前置**：`New-Item -ItemType Directory -Force $env:TEMP\tc-bak-t45 | Out-Null; Copy-Item skills\reviewing-check-usage\SKILL.md $env:TEMP\tc-bak-t45\SKILL.md -Force`；`output/` 四件已生成
- **步骤**：
  1. 在 `skills\reviewing-check-usage\SKILL.md` 的 C2c 段内，把某张表的数据行删掉一列（保持表头列数不变）
  2. `npm run check 2>&1 | Tee-Object -Variable out`；`$LASTEXITCODE`
  3. `$out | Select-String -Pattern '\[markdown\] skills\\reviewing-check-usage\\SKILL.md'`
  4. 还原：`Copy-Item $env:TEMP\tc-bak-t45\SKILL.md skills\reviewing-check-usage\SKILL.md -Force`；`git status --porcelain` 必须为空
- **预期**：步骤 2 退出码 `1`、末行 `check 未通过`；步骤 3 恰 1 行，格式为 `[markdown] skills/reviewing-check-usage/SKILL.md:<行号> 表格列数不一致（表头 N 列，该行 N-1 列）`
- **判据**：退出码 1 + 该格式行出现 1 条 + 还原后 `git status` 为空，三者成立判通过；④ 段没报（说明 C2c 段落在检查面外）判失败

### 5.9 组 I：L1 域门入账（R9）

#### TC-046 `check:skills` 写 `tier:"L1"`

- **覆盖**：R9｜V-11
- **前置**：账本存在；`$before = (Get-Content .session\log\check\runs.jsonl | Measure-Object -Line).Lines`
- **步骤**：
  1. `npm run check:skills; $LASTEXITCODE`
  2. `Get-Content .session\log\check\runs.jsonl | Select-Object -Skip $before`
- **预期**：步骤 1 退出码 `0`；步骤 2 至少 2 行，其中恰 1 行 `"kind":"start"` 且 `"tier":"L1"`、恰 1 行 `"kind":"end"` 且同 `id`、`"exit":0`
- **判据**：退出码 0 + start 行与 end 行各 1 行 + tier 为 L1 + end 行 exit 0，四者成立判通过；0 行（L1 没入账）判失败

#### TC-047 L1 wrapper 透传非零退出码（反例）

- **覆盖**：R9
- **前置**：`New-Item -ItemType Directory -Force $env:TEMP\tc-bak-t47 | Out-Null; Copy-Item skills\reviewing-check-usage\SKILL.md $env:TEMP\tc-bak-t47\SKILL.md -Force`；`$before = (Get-Content .session\log\check\runs.jsonl | Measure-Object -Line).Lines`
- **步骤**：
  1. 注入必红行：`Add-Content skills\reviewing-check-usage\SKILL.md -Value '按 not-a-skill 执行'`
  2. `npm run check:skills 2>&1 | Tee-Object -Variable out`；`$code = $LASTEXITCODE`
  3. `$out | Select-String -Pattern 'SKILL_POINTER:'`
  4. `Get-Content .session\log\check\runs.jsonl | Select-Object -Skip $before | Select-String -Pattern '"kind":"end"' | ForEach-Object { $_.Line | ConvertFrom-Json } | Select-Object tier,exit`
  5. 还原：`Copy-Item $env:TEMP\tc-bak-t47\SKILL.md skills\reviewing-check-usage\SKILL.md -Force`；`git status --porcelain` 必须为空
- **预期**：`$code` = `1`；步骤 3 至少 1 行含 `SKILL_POINTER:not-a-skill`；步骤 4 的 end 行 `tier` = `L1`、`exit` = `1`
- **判据**：`$code`、账本 `exit`、错误码三者全为「红」判通过；`$code` = 0（wrapper 吞掉失败）或账本 `exit` = 0（记账把失败记成成功）判失败

#### TC-048 wrapper 不改域门首行（边界）

- **覆盖**：R9
- **前置**：`output/` 四件已生成；工作区干净
- **步骤**：
  1. `npm run check:skills 2>&1 | Tee-Object -Variable out`
  2. `$out[0]`
  3. `$out | Select-String -Pattern 'check-skill-single-source ok（' | Measure-Object | Select-Object -ExpandProperty Count`
- **预期**：步骤 2 以 `check-skill-single-source ok（` 开头；步骤 3 计数为 `1`
- **判据**：首行前缀 + 计数 1 判通过；首行被 wrapper 自己的横幅占掉判失败（透传被破坏）

---

## 6 反例清单逐条对应（任务书与 PRD 要求的十类反例）

| # | 反例 | 覆盖 TC | 预期结论（唯一） |
|---|---|---|---|
| 1 | 关账本开关 `CHECK_RUN_LOG=0` | TC-004 | 账本行数差 0，命令退出码 0 |
| 2 | `--out` 目标已存在 | TC-035 | 非零退出，哨兵内容 `SENTINEL-LINE` 未被覆盖 |
| 3 | 空账本报告 | TC-012 | 首行 `check-runs：无记录（`，exit 0，`runs.total=0` |
| 4 | 只有 start 没有 end（中断） | TC-006 | `runs.interrupted=1`、`runs.total=0`、`byTier=[]` |
| 5 | impact 升级全量产生父子两次运行 | TC-020 | 两行 end 档位 L3 / L4、`parent` 为 `null` / `impact`，顶层增量 = 1 |
| 6 | L1 wrapper 透传非零退出码 | TC-047 | `$LASTEXITCODE=1` 且账本 `exit=1`、`tier=L1` |
| 7 | `.session/log` 未进封闭清单时 ⑤ 段判红 | TC-024（等价形态 `log-probe`）+ TC-023（放行后通过） | 退出码 1 + 错误行原文；放行后 0 行 `[session]` |
| 8 | C2c 判红之一：提交节点 L4 | TC-027 | `P1 1`、`放行 否`、判据列 `C2c` |
| 9 | C2c 判红之二：送审无全量理由 | TC-028 | `P1 1`、问题列含 `全量理由` |
| 10 | C2c 判红之三：同 diff 两条 L4 | TC-029 | `使用点 2` 但 `P1 1`，修改意见含「保留节点最强的一条」 |
| 11 | 5 处降档行缺出处 | TC-041 | 副本检索 `出处：MAP3` 为 0，判 P1（判据列 C1） |
| 12 | 技能正文缺 C2c | TC-031 + TC-026 | 副本 total=0，正本 total=1 |

---

## 7 覆盖账（数字与核对）

| # | 账目 | 值 | 取数方式（审计方复跑） |
|---|---|---|---|
| 1 | TC 总数 | 48 | `(Select-String -Path docs\superpowers\specs\2026-12-09-check-run-ledger-and-tier-tightening-design-testcase.md -Pattern '^#### TC-').Count` |
| 2 | 正例数 | 17（TC-001/002/003/009/010/011/019/023/026/030/033/034/039/040/042/044/046） | 按 §4 覆盖总表「类型」列逐行计数，正例行即本列列出的 17 个 TC |
| 3 | 负例数 | 17（TC-004/012/014/020/022/024/027/028/029/031/035/036/037/041/043/045/047） | 同上，按「负例」逐行计数 |
| 4 | 边界数 | 14（TC-005/006/007/008/013/015/016/017/018/021/025/032/038/048） | 同上，按「边界」逐行计数 |
| 5 | 负例 + 边界 vs 正例 | 31 ≥ 17 | 第 2、3、4 行相加比较 |
| 6 | R 覆盖 | R1…R9 各 ≥1（R1 8 条、R2 10 条、R3 4 条、R4 3 条、R5 7 条、R6 6 条、R7 5 条、R8 2 条、R9 3 条） | 按 §4 覆盖总表「覆盖 R」列逐行分组计数（每组的 TC 清单即该列内容） |
| 7 | 未指 R 的 TC | 0 | 第 6 行的分组计数之和 = 48 即证明无遗漏 |
| 8 | 五要素齐 | 48 / 48（每条都有「覆盖 / 前置 / 步骤 / 预期 / 判据」五个字段） | `(Select-String ... -Pattern '^- \*\*判据\*\*：').Count` 应为 48 |

---

## 8 盲点雷达（观察项，不裁决、不改 PRD）

| # | 观察 | 锚 | 对施工的含义（只说影响，不下结论） |
|---|---|---|---|
| 1 | 顶层墙钟按 `parent` 判定（D-1 已收敛：`top` 取 `!r.parent`） | `demo-code.md:234` 原文 `const top = runs.filter((r) => !r.parent)`；`PRD:228` 原文 ``不把子运行计入顶层墙钟`` | TC-020 作为回归兜住：顶层增量 = 1、墙钟增量 = 父 `durMs`；施工时沿用 `parent` 判定 |
| 2 | impact 自报档名写 `L2`，技能正文把同一条命令叫 `L3`，账本 tier 又记 `L3` | `check-impact.mjs:233` 原文 ``'L2：非测试段全跑 + 受影响测试'``；`skills/reviewing-check-usage/SKILL.md:35` 四档命名 | TC-004/021 的判据只断言前缀 `impact 通过（` 与首行逐字，避免被档名漂移带偏；建议 spec 定死一处命名 |
| 3 | 聚合耗时字段已定：`medMs` 为中位数（D-2 已收敛） | `PRD:212` 原文 ``含 `gate` 为 `tests` 且 `medMs` > 0 的行``；`demo-code.md:252` 原文 ``medMs: median(arr.map((g) => g.durMs))`` | TC-011 用 3 样本（1000 / 1000 / 9000）断言 `medMs` = 1000，不是均值 3667 |
| 4 | `findings` 在「本轮没重写 `output/registry/findings.jsonl`」时记 `null`，报告命中率分母仍含该行 | `demo-code.md:103` 原文 `if (statSync(p).mtimeMs < startedMs) return null` | TC-010 只断言字段存在、不断言 `hitRate` 精确值；`null` 与 `0` 的语义需在 spec 写明 |
| 5 | ⑤ 段只查 `.session/` 一级名字，账本的三级路径不受其约束 | `check-all.mjs:600` 原文 `if (!SESSION_ALLOWED.has(name) && !name.startsWith('sdd-')) {` | 放行 `log` 后账本内任何内容都不会被 ⑤ 拦；这是有意的放行，但意味着账本不能当「结构守卫」用 |
| 6 | end 行在 `process.on('exit')` 里同步写，Ctrl+C / 强杀是否触发该钩子需实测 | `demo-code.md:136` 原文 `process.on('exit', (code) => {` | TC-006 从报告侧兜住「start 无 end」；运行侧中断复现留给 B3 的样本积累 |
| 7 | `--since` 只接受 `d/h/m` 三个单位，spec 已定 `<n>d / <n>h / <n>m / all` | `demo-code.md:193` 原文 `const m = /^(\d+)([dhm])$/.exec(sinceArg)` | TC-014 以该文案为判据；spec 若改单位枚举，该 TC 文案须同步 |

---

## 9 本席自查表

### 9.1 本席清单（每条给原文摘句，非空即命中）

| # | 核对项 | 原文摘句（非空） | 判定 |
|---|---|---|---|
| 1 | 输入空间核对 | `PRD:103` 原文 ``**G-1 零参数记账**：任一档（含 L1）跑完 check，`.session/log/check/runs.jsonl` 自动多出一对 start 与 end``；`PRD:137` 原文 ``开关：`CHECK_RUN_LOG=0` 关闭；`CHECK_RUN_LOG_FILE` 改路径`` | hit：输入空间含档位、开关、落点三组轴，TC-001…TC-008 逐轴覆盖 |
| 2 | 状态与转移核对 | `PRD:125` 原文 `` `start` / `gate` / `end`；有 start 无 end 即被中断或崩溃 `` | hit：start/gate/end 三态与「无 end」异常态由 TC-003、TC-006 覆盖 |
| 3 | 失败面核对 | `PRD:225` 原文「账本首次落盘后，npm run check 出现 [session] .session/log/ 不在封闭清单里」 | hit：失败面 7 条风险至少 4 条有 TC（TC-024、TC-020、TC-008、TC-018） |
| 4 | 判据来源核对 | `PRD:209` 原文「不设任何环境变量时账本自动写」（同一格给机判方式：npm run check:impact 后 Test-Path .session/log/check/runs.jsonl → True） | hit：每条 TC 的「覆盖」栏都指回 R 与 V 编号，机判方式来自 V 表与 §2 锚 |
| 5 | 确定性核对 | `PRD:135` 原文 ``end 行在 `process.on('exit')` 里同步写一行``；`demo-code.md:290` 原文 ``check-runs：无记录（${file}）；先跑一次 npm run check 或 npm run check:impact`` | hit：所有「预期」给的是退出码 / 行数 / 字段值 / 逐字文案，无「符合预期」「正常工作」 |
| 6 | 回归资产核对 | `PRD:182` 原文 `` `.session/log/check/runs.jsonl` 出现 start / end / gate 三类行 `` | hit：TC-001…TC-003、TC-046…TC-048 可直接作为 B1 的回归用例；TC-026…TC-043 作为 B2 的 |
| 7 | 判别力核对 | `check-all.mjs:602` 原文 ``console.error(`[session] .session/${name}/ 不在封闭清单里（见本仓 scripts/check-all.mjs 的 SESSION_ALLOWED）`)`` | hit：每类判据都配了「做坏夹具必红」的反证（TC-024、TC-031、TC-041、TC-045、TC-047） |
| 8 | 盲点雷达核对 | `PRD:228` 原文 ``用 `tier` 与 `parent` 区分顶层与子运行；报告按档位分列，不把子运行计入顶层墙钟`` | hit：§8 记 7 项观察，其中第 1 条已由 D-1 收敛（`top` 取 `!r.parent`），TC-020 作为回归兜住 |
| 9 | 覆盖账核对 | §7 第 1 行取数式（见该表「取数方式」列） | hit：48 = 17 正例 + 17 负例 + 14 边界；R1…R9 各 ≥1；未指 R 的 TC = 0 |
| 10 | 出题分支覆盖核对 | `PRD:8` 原文 ``**回答目标**：check 的运行成本怎么零参数记录下来，档位怎么收紧才能同时满足快 / 好 / 省`` | na：本任务不是「给 rule 出理解度题」，故无选项分支可覆盖；理由 = PRD 全文无理解度题产出物，故该核对不适用于本交付物 |

### 9.2 一定会（逐行必答）

| # | 条目 | 结论 | 依据锚 |
|---|---|---|---|
| 1 | 正文依据充分、来源多源（依据锚 ≥2 项、来自 ≥2 文件） | hit：§2 共 27 条锚，来自 7 个文件（`index.md` / `demo-code.md` / `check-all.mjs` / `check-impact.mjs` / `package.json` / `reviewing-check-usage/SKILL.md` / `check-skill-single-source.mjs`） | `index.md:121`；`check-all.mjs:594` |
| 2 | 结论行各带依据锚 | hit：§2 每行有 `path:line` + 原文子串；§6 每行指回 TC；§8 每行带锚 | `demo-code.md:234`；`index.md:228` |
| 3 | 术语有中文解释 | hit：§0 共 19 条术语，每条「中文解释」列非空 | `skills/reviewing-check-usage/SKILL.md:56` |
| 4 | 正文问题项为空时须显式写「全过、无问题」 | 问题项非空（§8 有 7 项观察），故不写该行；本行不适用（na），理由 = 问题项非空 | §8 第 1–7 行 |
| 5 | 附录问题项为空时须显式写「全过、无问题」 | hit：§10 附录无未决夹具、无缺失基线，附录末行已显式写「全过、无问题」 | §10 末行 |

---

## 10 附录

### 10.1 夹具与清理（全部落在仓外 `$env:TEMP` 或 `.session` 内）

| 夹具 | 用途 | 建立命令 | 清理命令 |
|---|---|---|---|
| A 账本备份 | TC-006/012/015/017/025 改账本前后还原 | `New-Item -ItemType Directory -Force $env:TEMP\tc-ledger; Copy-Item .session\log\check\runs.jsonl $env:TEMP\tc-ledger\runs.bak.jsonl -Force` | `Copy-Item $env:TEMP\tc-ledger\runs.bak.jsonl .session\log\check\runs.jsonl -Force` |
| B 技能正文备份 | TC-022/045/047 改载体前后还原 | `New-Item -ItemType Directory -Force $env:TEMP\tc-bak-t22; Copy-Item skills\reviewing-check-usage\SKILL.md $env:TEMP\tc-bak-t22\SKILL.md -Force` | `Copy-Item $env:TEMP\tc-bak-t22\SKILL.md skills\reviewing-check-usage\SKILL.md -Force; git status --porcelain`（须为空） |
| C C2c 判读夹具 | TC-027…TC-032/TC-043 的 4 个小 md | `New-Item -ItemType Directory -Force $env:TEMP\tc-c2c`，再按各 TC「前置」里的 `Set-Content` 写文件 | `Remove-Item $env:TEMP\tc-c2c -Recurse -Force` |
| D 检索落盘目录 | TC-034…TC-037 | `New-Item -ItemType Directory -Force $env:TEMP\tc-search` | `Remove-Item $env:TEMP\tc-search -Recurse -Force` |
| E 未放行目录 | TC-024 | `New-Item -ItemType Directory -Force .session\log-probe` | `Remove-Item .session\log-probe -Recurse -Force`（⑤ 段要求 `tmp/` 收尾为空，此夹具不在 `tmp/` 下，但仍须删净） |

### 10.2 执行约定

1. 所有改载体 / 改账本的步骤都必须先做备份（夹具 A / B），步骤末尾必须还原，并以 `git status --porcelain` 输出为空作为还原判据。
2. 环境变量只在当前 PowerShell 会话内设置，步骤末尾必须 `Remove-Item Env:<名>`；不得写进任何配置文件（本席禁令含任何形式的环境变量赋值，此约定约束执行方也不留残留）。
3. 带「实施后」标记的命令（`npm run check:runs`、`scs check skills --manifest`、C2c / 取数节相关检索的期望值）在 B1 / B2 落地后才应满足；施工前跑这些用例判「未就绪」，不判「失败」。
4. 本文件不含实现代码：所有夹具是数据行或命令，不写任何 `.mjs` 实现片段。

附录自检：5 个夹具都有建立与清理命令，无未决夹具、无缺失基线、无越权产物 → **全过、无问题**。
