# 交付审计：check 运行账本与档位收紧（B1–B3）

> 批次：B1 账本写方 / 报告 / 接线 / L1 壳；B2 C2c、取数节、5 处降档、2 处交付证据；B3 数据回收
> spec = `docs/superpowers/specs/2026-12-09-check-run-ledger-and-tier-tightening-design.md`（验收判据 §4 V-1…V-16）
> plan = `docs/superpowers/plans/2026-12-09-check-run-ledger-and-tier-tightening.md`（Task 6）
> gate-record = `docs/devworkflows/20261209115452-check-run-ledger-and-tier-tightening/gate-record.md`
> 签名：不适用（本机制 2026-12-10 上线前批次，交付时未要求文件内签名行）
> **口径**：`gate-record` 当前**无自动消费者**——原 `dev-workflow` 技能已于 2026-12-08 归档到仓外，六列由人工在每批出口填写；本文件的结论不写入任何自动化通道。
> 环境：Windows / PowerShell 5，Node v24.22.2，仓 `d:\Seed\retro-skills`，分支 `master`，时点 2026-12-09（UTC 06:05–06:16 采集，账本样本截止 06:16:12.375Z）。

## 0 全量门禁（先决）

| 验收项 | 命令或 path:line | 结论 |
|---|---|---|
| 全量门禁 | `npm run check` | 末行 `check 全部通过`，exit 0；② 段 `# tests 1620` / `# fail 0` / `# skipped 0` |

## 1 逐条验收（V-1…V-16）

| 验收项 | 命令或 path:line | 结论 |
|---|---|---|
| V-1 四档默认记账，零参数 | `npm run check`；`node scripts/common/tools/check-impact.mjs --files package.json`（升级到全量，父 L3 + 子 L4）；`npm run check:skills`（L1）；计数 `Select-String -Path .session/log/check/runs.jsonl -Pattern '"tier":"L4"','"tier":"L3"','"tier":"L1"','"kind":"gate"'` | 四类各 ≥1 行：首行 `"tier":"L4" => 14`，其后 `"tier":"L3" => 47`、`"tier":"L1" => 6`、`"kind":"gate" => 1050`。批次内（06:05Z 起至 06:16:12.375Z）end 行 14 条：L4×3、L3×6、L1×1、sub×4 —— **过** |
| V-2 L4 / L3 / gate 各有记录且 ⑤ 段不红 | 同上三次运行；`(Select-String -Path .session/log/check/runs.jsonl -Pattern '"kind":"end"').Line \| ForEach-Object { $_ \| ConvertFrom-Json } \| Where-Object { $_.at -ge '2026-12-09T06:05' }` | 首行 `2026-12-09T06:06:51.206Z L4 check dur=80193 exit=0 changed= affected=`；四类行各 ≥1；三份运行输出里 `[session]` 行数均为 0（`Get-Content … \| Select-String '\[session\]' \| Measure-Object` → `0`），全量输出含 `⑤ .session 结构检查通过（一级只含封闭清单档位；tmp/ 为空）` —— **过** |
| V-3 报告可读 | `npm run check:runs --since all`（npm 吞掉 `--since`，实跑 `… check-runs-report.mjs all`）；`node scripts/common/tools/check-runs-report.mjs --since all` | 两形态均 exit 0，报告首行同为 `check-runs 报告｜窗口 2026-12-09T05:24:31.508Z .. 2026-12-09T06:16:12.375Z｜样本 52 次（顶层 33，子运行 19，中断 2）` —— **过** |
| V-4 子门耗时可见 | `node scripts/common/tools/check-runs-report.mjs --since all --top 5 --json` | 首行为 `{`；`slowGates` 首项 `{"gate":"tests","n":10,"medMs":67005,"totalMs":487381,"bad":0}`，`medMs` 67005 > 0 —— **过** |
| V-5 impact 影响面入账 | `node scripts/common/tools/check-impact.mjs --files src/docgen/models/agents/source.ts` | 首行 `[impact] 改动 1 个文件（src/scripts 1 个）`，末行 `impact 通过（L2：非测试段全跑 + 受影响测试 28 个测试文件；交付请以 npm run check 全量为准）`；同 `id` end 行 `2026-12-09T06:12:16.372Z L3 check:impact dur=13177 exit=0 changed=1 affected=28`（`tests` 亦为 201）—— **过** |
| V-6 C2c 在位 | `npx scs search "C2c 全量闸" --path skills/reviewing-check-usage/SKILL.md --json --limit 5` | `total= 1`，命中 `skills/reviewing-check-usage/SKILL.md:77`（该行原文 `### C2c 全量闸`）—— **过** |
| V-7 取数命令在位 | `npx scs search "scs search" --path skills/reviewing-check-usage/SKILL.md --json --limit 20` | `total= 8`（≥2）—— **过** |
| V-8 5 处降为 L3 | `npx scs search "npm run check:impact" --path skills/modeling-conventions skills/rule-modeling skills/carrier-conventions --json --limit 50` | `total= 5`，落点 `skills/carrier-conventions/references/skill-structure.md:20`、`skills/modeling-conventions/SKILL.md:26`、`skills/modeling-conventions/references/modeling.md:20`、`skills/rule-modeling/SKILL.md:30`、`skills/rule-modeling/SKILL.md:43` —— **过** |
| V-9 交付节点仍 L4 且证据可判 | `npx scs search "npm run check" --path skills/agent-modeling --json --limit 20` | `total= 2`；首条命中 `skills/agent-modeling/SKILL.md:60` 含「…`npm run check`（交付节点）末行 `check 全部通过` 后合并（出处：MAP3 §3 映射表；全量理由：改了门禁自身 `scripts/check-all.mjs`）」；第二条 `skills/agent-modeling/references/tpl-model-interpreter.md:51` 含「（交付节点）末行 `check 全部通过`，exit 0（出处：MAP3 §3 映射表；全量理由：改了门禁自身 `scripts/check-all.mjs`）」—— **过** |
| V-10 技能形态不破 | `npx scs check skills --root . --manifest skilldependencies/manifest.json --json` | 首行 `{"findings":[]}` —— **过** |
| V-11 L1 域门入账 | `npm run check:skills`；`Select-String -Path .session/log/check/runs.jsonl -Pattern '"tier":"L1"'` | 首行 `check-skill-single-source ok（47 个技能文件）`，exit 0；`"tier":"L1"` 6 行，批次内 end 行含 `2026-12-09T06:12:03.915Z L1 check:skills dur=48 exit=0` —— **过** |
| V-12 顶层墙钟不重复计子运行 | 升级前后各取一次 `node scripts/common/tools/check-runs-report.mjs --since all --json`；升级命令 `node scripts/common/tools/check-impact.mjs --files package.json` | 升级前 `{"topLevel":28,"subRuns":15,"wallMs":712604}` → 升级后 `{"topLevel":29,"subRuns":16,"wallMs":806791}`：顶层 +1、子运行 +1、wallMs 增量 94187 = 父行 `durMs` 94187（`2026-12-09T06:11:47.330Z L3 check:impact dur=94187`，其子行 `06:11:47.319Z L4 check dur=93083` 未计入）—— **过** |
| V-13 聚合耗时是中位数 | `node --test scripts/common/tools/check-runs-report.test.mjs`（同一用例也在 `npm run check` ② 段 1620 用例内） | 首行相关输出 `✔ medMs 是中位数而不是均值 (34.4845ms)`；该用例用 `[1000,1000,9000]` 断言 `medMs = 1000`（`scripts/common/tools/check-runs-report.test.mjs:36`，原文 `test('medMs 是中位数而不是均值', () => {`）—— **过** |
| V-14 省 token 可观察 | `node scripts/common/tools/check-runs-report.mjs --since all --json` 的 `byTier` | 样本 ≥5：L3 `n=23`、L4 `n=7`；`outBytes/n`：L3 17238/23 = 749 B ≤ L4 26368/7 = 3767 B —— **过**（不记「未定」） |
| V-15 快可观察 | 同上 `byTier` | L3 `medMs` 11137 ≤ L4 `medMs` 80193 —— **过**（不记「未定」） |
| V-16 子门覆盖够宽 | `node scripts/common/tools/check-runs-report.mjs --since all --top 5 --json`；门名来源 `scripts/check-all.mjs:800`（`runCheck('skill-dir', 'common/checks/check-skill-dir-single-source.mjs', /^skill-dir ok$/)`）、`:806`、`:825`、`:858` | `slowGates` 5 行（≥4）：`tests`（n=10, medMs 67005）、`baseline-note`、`check-single-source`、`skill-dir`、`expressiveness`；除 `tests` 外 4 个均为 `check-all.mjs` 的 `runCheck` 门 —— **过** |

**合计：V-1…V-16 共 16 项，过 16 / 红 0 / 未定 0。**

## 2 账本样本清单（B3 数据入口）

| 档位 / 种类 | 样本数（窗口 all） | 来源 |
|---|---|---|
| L4（全量 `npm run check`） | 7 | 本批 3 次（1 次全量 + 2 次升级子运行）+ 历史 4 次 |
| L3（`check:impact` 父运行） | 23 | 本批 6 次（含 npm 丢参回落到 git 改动面的那次与本文件的两道出口门）+ 历史 17 次 |
| L1（`check:skills`） | 3 | 本批 1 次 + 历史 2 次 |
| `sub` / 带 `parent` 的子运行 | 19（`runs.subRuns`） | `check-all --skip-tests` 与升级子运行 |
| `gate` 子门行 | 1050 | 全量 10 次 tests 段 + 各 `runCheck` 门 |

报告口径：`runs.total=52`、`topLevel=33`、`subRuns=19`、`interrupted=2`；`cost.wallMs=846830`、`outBytes=116331`、`medOutBytes=1646`；命中 48/52 次（92%），合计 48 条。数据截取于 2026-12-09T06:16:12.375Z；此后任何再跑门禁只会让样本数继续增长，V-14 / V-15 的「≥5」不会因此回退。

## 3 环境怪癖（预存在，不属本计划引入）

`npm run <script> -- --flag` 在本机（PowerShell 5 / npm）会吞掉紧邻的 flag，两种形态都跑过并各记首行：

| 形态 | 实际执行的命令行 | 首行输出 | 处置 |
|---|---|---|---|
| `npm run check:impact -- --files package.json` | `node scripts/common/tools/check-impact.mjs package.json`（`--files` 丢失，`package.json` 变位置参数被忽略，回落到 git 改动面） | `[impact] 改动 7 个文件（src/scripts 0 个）`（未升级，exit 0） | 改用直连形态取 V-1/V-12 的升级样本 |
| `node scripts/common/tools/check-impact.mjs --files package.json` | 同左（参数完整） | `[impact] 升级全量：改动命中全局输入：package.json`（末行 `check 全部通过`，exit 0） | 采用 |
| `npm run check:runs --since all` | `node scripts/common/tools/check-runs-report.mjs all`（`--since` 丢失，`all` 为默认值，结果一致） | `check-runs 报告｜窗口 2026-12-09T05:24:31.508Z .. 2026-12-09T06:16:12.375Z｜样本 52 次（顶层 33，子运行 19，中断 2）` | V-3 两形态同结论 |
| `node scripts/common/tools/check-runs-report.mjs --since all` | 同左（参数完整） | 与上一行同首行，exit 0 | 采用 |

## 4 未做与边界

| 项 | 说明 |
|---|---|
| `docs/prd/…/demo-code.md` | 未改动（按约束） |
| `docs/superpowers/**` 历史档 | 未回填 |
| 账本遗留 P2 / minor 项 | 未修（按约束留待后续） |
| B4「按数据决定下一刀」 | 本批不做，须另立 PRD；`gate-record` 只登记结论 |
| `check:runs` 的 `interrupted=2` | 为早前被信号中断的遗留 start 行，按 S-3 不计入档位样本，未清理 |
