# check 运行日志分析：性能、频率、触发时机与三档有效性

> **状态**：第 3 版（三方评审 3 轮）
> **创建**：2026-12-11 15:20:47
> **快照时点**：2026-12-11T07:31:14Z，end 254 条；账本此后仍在增长，复算请按该时点或按「各分片行数」对齐
> **适用范围**：仓库 `d:\Seed\retro-skills`、分支 `master`，运行账本 `.session/log/check/runs-*.jsonl`（2026-12-09 至 2026-12-11）
> **回答目标**：`npm run check` 现在的性能、频率、触发时机如何，`check` / `check:impact` / `check:quick` 三档是否真的在起作用
> **数字取数命令**：主口径统一用仓内报告工具 `node scripts/common/tools/check-runs-report.mjs --since all --json`（它已分开 `topLevel` 与 `subRuns`）；逐项命令见附录 A
> **查无记录**：`check:quick` 的「未升级」样本 0 条（3 次全升级）；12-11 全量退化的根因未定位
> **未授权不查**：不适用（未被要求不查）

## 0 结论

1. **性能在退化**：全量测试墙钟 66.9 → **124.4 秒**（+86%，两次点测）；账本 `tests` 门中位 67,522 → **127,689 ms**（+89%，100 次 vs 3 次）。退化集中在 `scripts/rule-eval`：48.3 → 104.5 秒，其中 23 个 `rule-report-partNN` 分片 34.5 → 91.5 秒。
2. **退化原因未定位**。已排除三项（夹具数据、测试文件数、tmp 残留），`scs --version` 单次中位 59 ms、按约 138 次调用估算约 8 秒，不足以解释 +57 秒。不能断言「与阶段 A 无关」，也不能断言「有关」。
3. **频率**：254 条 end 记录，其中顶层 207 次、子运行 47 次。L4 97 次、L3 54 次、L2 3 次、L1 12 次。
4. **触发时机失控**：`check:quick` 3 次**全部**升级成全量（中位 134,231 ms）；`check:impact` 54 次里 12 次升级（22%）。
5. **四档里两档在工作**：L1 中位 48 ms、有效；L3 中位 11,135 ms、78% 不升级，部分有效；**L2 完全失效**（3/3 升级）；L4 是成本主体（97 次合计 7,734 秒 = 128.9 分钟，中位 77,146 ms、均值约 79.7 秒）。
6. **阶段 A 没有让 check 变快**：`skip` 行 0 条，`findRun` 生产路径 0 调用点。它只提供测量能力。
7. **并发 16 实测有效但不采用**：同一工作树 A/B，全量 134,098 → 92,232 ms（-31%）。用户 2026-12-11 明确否定「加并发、加内存」的方向：本仓是工程工具，不靠加资源解决。
8. **主成本已定位并实测**：23 个 `rule-report-part*` 分片的 91.8 秒里，80.9 秒是 fact-check 反复起 PowerShell 进程（旁路实测，A-14）。这是要去掉的成本，方向是减少进程启动次数，不是加机器。
9. **已去掉并实测**：fact-check 的只读命令合并进一个 PowerShell 会话后，全量从 134,098 ms 降到 71,863 ms（-46%）；用例数从 1769 增到 1783，并发保持默认 8，没有加任何资源（A-15）。`package.json` 只改 `scripts` 时不再升级全量。

## 1 性能

### 1.1 全量在变慢

| 指标 | 12-09/10 | 12-11 | 变化 |
|---|---|---|---|
| 全量测试墙钟（`--test-concurrency=8`，两次点测） | 66.9 秒 | 124.4 秒 | +86% |
| 账本 `tests` 门中位 | 67,522 ms（100 次） | 127,689 ms（3 次） | +89% |
| 账本 L4 单次 | 中位 77,146 ms（97 次） | 133,803 / 136,996 / 140,164 ms | 中位 137.0 秒，+78% |
| **16 并发实测（本报告新增）** | 默认 8 并发 134,098 ms | **16 并发 92,232 ms** | **-31%** |

取数：`node --test --test-concurrency=8 --test-reporter=dot "**/*.test.mjs" "**/*.test.ts"`；账本 `gate=tests` 的 `durMs`；L4 的 `durMs` 中位来自报告工具的 `byTier`。

注：全量墙钟只有两次点测（12-09 的 66.9 秒、12-11 的 124.4 秒）；退化判定线取 **>10%**，本次 +86% 远超阈值。账本侧 100 次 vs 3 次的对比是独立证据，两者同向。

### 1.2 退化集中在 rule-eval 的 23 个分片

| 组 | 12-09 基线 | 12-11 实测 | 变化 |
|---|---|---|---|
| `scripts/rule-eval` | 48.3 s | **104.5 s** | +56 s |
| 其中 `rule-report-part*`（23 个） | 34.5 s | **91.5 s** | +57 s |
| `scripts/common` | 3.4 s | 6.5 s | +3 s |
| `src/docgen` | 9.1 s | 9.7 s | +0.6 s |
| `src/observation-check` | 13.5 s | 13.3 s | 持平 |

取数：逐组 `node --test --test-concurrency=8 --test-reporter=dot <组内文件>`（文件清单见附录 A-2）。

注：分组耗时是分进程跑的，不能与并发 8 的全量墙钟直接相减；+57 秒与组总退化 +56 秒之间的 1 秒差属测量噪音。

### 1.3 根因未定位，已排除三项

| 候选 | 检查结果 | 取数 |
|---|---|---|
| 夹具数据变大 | 否：仍 377 文件 / 0.39 MB，`answers` 仍 11 条 | A-7 |
| 测试文件变多 | 否：rule-eval 仍 53 个（A-11）；新增 8 个测试里最大的 `check-r-binding.test.mjs` 单独跑 874 ms（1 次点测） | A-11、A-8 |
| 临时目录残留 | 否：`%TEMP%` 下 `rule-(report|slim)-*` 目录 0 个 | A-9 |
| `scs --version` 调用 | 部分：中位 59 ms（5 次）；23 片 × 约 3 次生成 × 2 次调用 ≈ 138 次 × 59 ms ≈ **8 秒**，不足以解释 +57 秒 | A-10 |

未排除的方向：`fullFixture()` 的 `cpSync`（377 文件）在 Windows 上的实际耗时、`fact-check` 的 11 条 PowerShell 命令、本机磁盘与 Defender 状态。

**下一步的判定线**：按单文件串行逐条计时 23 个分片，得到串行总和 S；与 12-11 并发 8 的 91.5 秒对照。若 S ≈ 91.5 × 8（即并发已饱和、退化来自测试本身），说明瓶颈在测试代码；若 S 显著小于该值，说明退化在调度或环境。无论哪种，都需要先拿到 S 才能定位。

## 2 频率

| 日期 | end 条数 | `check`(L4) | `check`(sub) | `check:impact` | `check:quick` | L1 类 |
|---|---|---|---|---|---|---|
| 12-09 | 143 | 31 | 63 | 39 | 1 | 9 |
| 12-10 | 101 | 63 | 23 | 15 | 0 | 0 |
| 12-11 | 10 | 3 | 2 | 0 | 2 | 3 |

注：三行合计 254，与快照一致。`tier=sub` 是 `check --skip-tests` 的子跑（`argv` 含 `--skip-tests`），不是 L4。

取数：先定义 `$e`，再按 `at` 日期 + `tier` 分组（完整命令见 A-4）。

**汇总（报告工具口径）**：`total=254`、`topLevel=207`、`subRuns=47`、`interrupted=4`、`orphanEnds=0`。`top` 的定义是「合并 start 后 `!r.parent`」（[check-runs-report.mjs:170](file:///d:/Seed/retro-skills/scripts/common/tools/check-runs-report.mjs#L170)），所以 `parent` 可能来自 start 行：end 行自己带 `parent` 的只有 17 条，合并后带 `parent` 的 47 条才是 `subRuns`（47 = 17 + 8 条 12-09 L4 + 22 条 12-09 sub，这 30 条的 `parent` 在 start 行上）。

## 3 触发时机

| 触发器 | 次数 | 占该档总数 | 代价 |
|---|---|---|---|
| `check:quick` 升级全量（`durMs > 60000`） | 3 / 3 | 100% | 中位 134,231 ms |
| `check:impact` 升级全量（`durMs > 60000`） | 12 / 54 | 22% | 65–94 秒 |
| `check:impact` 正常路径 | 42 / 54 | 78% | 中位 11,135 ms |

取数：账本 `cmd` + `tier=L3` + `durMs` 阈值（A-5）。用 `durMs > 60000` 作升级代理，是因为账本没有「是否升级」字段；这是推断口径，不是直接观测。

`check:quick` 三次全部升级的原因：改动含 `package.json`，命中 `GLOBAL_FILES`（[check-impact.mjs:72-73](file:///d:/Seed/retro-skills/scripts/common/tools/check-impact.mjs#L72-L73)），而 `classify()` 只看文件名不看 diff 内容（[check-impact.mjs:83-88](file:///d:/Seed/retro-skills/scripts/common/tools/check-impact.mjs#L83-L88)）。

**升级后账本仍记原档**：三次 `check:quick` 的 end 行都是 `tier: "L2"`，实际执行的是 L4。看账本会把 134 秒误读成 L2 的成本。

## 4 四档是否起作用

| 档 | 样本 | 中位耗时 | 占四档 end | 判定 | 处置 |
|---|---|---|---|---|---|
| L1（`check:<域>`） | 12 | 48 ms | 7% | **有效** | 留 |
| L2（`check:quick`） | 3 | 134,231 ms | 2% | **失效**：3/3 升级，n=3 且全因 `package.json`，不可外推 | 修 `package.json` 分流 |
| L3（`check:impact`） | 54 | 11,135 ms | 33% | **部分有效**：78% 走正常路径，22% 升级 | 留，降升级率 |
| L4（`check`） | 97 | 77,146 ms | 58% | **无档可退**：成本主体，合计 7,734 秒 | 降频 + 提速 |

取数：报告工具 `byTier`（A-3）。分母 166 = 四档 end 之和（97+54+12+3）；不含 `tier=sub` 的 88 条（254 − 166）。

**成本结构**：L4 的 97 次合计 7,734 秒；`tests` 门共 100 条，其中 70 条带 `tier=L4`、28 条是 12-09 未带 tier 的老 gate 行、另 2 条是 12-10 带 tier 但非 L4 的 tests 门；合计 6,765 秒，与 L4 总耗时同量级。所以「让 check 变快」实质就是「让测试段变快」。

## 5 阶段 A 的作用

| 项 | 有没有改变运行 | 说明 |
|---|---|---|
| 指纹写入 | 否 | 每次多约 0.2 秒（含 `scs --version` 中位 59 ms，A-10）；快照内 `fps` 已进 end 行 124 条 |
| 账本分片 | 否 | 只改写入位置与读取窗口 |
| `latest.json` | 否 | 生产路径无 `findRun` 调用 |
| `archive()` | 否 | 只扫目录，未触发归档 |
| 外部输入登记门 | 否（观察期） | 每次打印未登记项 |

阶段 A 的产出是「以后能判断」，不是「现在更快」。这一点在交付说明里必须写清楚。

## 6 建议（按可回收时间排序）

| # | 动作 | 改造成本 | 单次收益 | 3 天总收益（估算） | 依据 |
|---|---|---|---|---|---|
| 1 | **已实测**：`CHECK_TEST_CONCURRENCY=16`（零代码） | 0 | 全量 134,098 → **92,232 ms**（同一工作树 A/B，-31%） | 97 × 41.9 秒 ≈ **67 分钟** | A-13 |
| 2 | 定位并修 `rule-report-part*` 退化 | ≤ 2 人日（未定位前的上限估计） | 若根因在代码：约 40–57 秒 | 97 × 40 秒 ≈ 65 分钟 | §1.2、§1.3 |
| 3 | `package.json` 按 diff 分流 | 中（改 `classify()`） | 未测（无 L2 正常路径样本） | 仅影响 3 次，上限约 7 分钟 | §3 |
| 4 | 升级时账本记真实档 | 低 | 不影响耗时，修数据失真 | 0 | §3 |
| 5 | 把 L4 触发条件写进 skill | 低 | —（收益按 3 天窗口计） | 按 L4 次数降 20% 估，约 25 分钟 | §2、§4 |

注：第 1、2 项收益不可相加（都作用在同一段测试时间上）；第 3 项的 134 秒里已包含第 1、2 项会压缩的时间，按修后基线重算，3 次合计约 3 × 100 秒 ≈ 5 分钟。

## 附录 A 证据账

| 编号 | 结论 | 取数命令 / 出处 |
|---|---|---|
| A-1 | 全量测试 124,446 ms（12-11）、66.9 秒（12-09） | `$sw=[Diagnostics.Stopwatch]::StartNew(); node --test --test-concurrency=8 --test-reporter=dot "**/*.test.mjs" "**/*.test.ts"; $sw.Stop(); $sw.ElapsedMilliseconds` |
| A-2 | 分组：rule-eval 104.5 s、common 6.5 s、docgen 9.7 s、observation 13.3 s | `$g=Get-ChildItem -Recurse -File scripts/rule-eval -Include *.test.mjs,*.test.ts \| %{$_.FullName}; $sw=[Diagnostics.Stopwatch]::StartNew(); node --test --test-concurrency=8 --test-reporter=dot @g; $sw.Stop(); $sw.Elapsed.TotalSeconds` |
| A-3 | L4 97 条中位 77,146 ms、L3 54 条中位 11,135 ms、L1 12 条中位 48 ms、L2 3 条中位 134,231 ms | `node scripts/common/tools/check-runs-report.mjs --since all --json` 的 `byTier` |
| A-12 | 23 个 `rule-report-part*` 分片 91.5 秒 | `$p=Get-ChildItem -Recurse -File scripts/rule-eval -Filter 'rule-report-part*.test.mjs' \| %{$_.FullName}; $sw=[Diagnostics.Stopwatch]::StartNew(); node --test --test-concurrency=8 --test-reporter=dot @p; $sw.Stop(); $sw.Elapsed.TotalSeconds` → 91.5 |
| A-13 | 同树 A/B：16 并发 L4 92,232 ms、tests 门 82,908 ms；8 并发 L4 134,098 ms、tests 门 124,754 ms | 先 `$env:CHECK_TEST_CONCURRENCY='16'; npm run check`，再 `Remove-Item Env:CHECK_TEST_CONCURRENCY; npm run check`，各读账本最新 `kind=end`（`tier=L4`）与 `kind=gate`（`gate=tests`）的 `durMs`；两次间隔约 2 分钟，同一工作树 |
| A-14 | fact-check 是 23 个分片的主成本：旁路后 91,804 → 10,924 ms（-88%），两次都 exit 0；PowerShell 进程空启动 499 / 441 / 440 ms | 临时在 `scripts/rule-eval/lib/fact-check.mjs` 的 `runCommand` 首行加 `if (process.env.PROBE_SKIP_FACT === '1') return { ok: true, status: 0, first: '', text: '' }`；先不设该变量跑 23 个分片并计时，再设 `PROBE_SKIP_FACT=1` 跑一次；跑完按原字节写回文件，`git diff --quiet` 退出 0。输出首行 `ps_startup_ms=499,441,440`、`baseline_ms=91804 exit=0 files=23`、`nofact_ms=10924 exit=0` |
| A-15 | 合并会话后的全量：L4 71,863 ms、`tests` 门 62,335 ms、用例 1783；改前同一工作树 L4 134,098 ms、`tests` 门 124,754 ms、用例 1769 | 提交 `7dc16bc5`、`9e585574`、`2d890c9e`、`4a9fe5e7`、`ef597ff1` 之后，默认并发下跑 `npm run check`，读账本最新一条 `kind=end`（`tier=L4`）与 `kind=gate`（`gate=tests`）的 `durMs`。输出 `L4 durMs=71863 testsN=1783`、`tests_gate durMs=62335`，末行 `check 全部通过` |
| A-16 | 23 个分片改后 25,198 ms（我复测）、24,643 ms（实现者复测），改前 91,804 ms | 同 A-14 的分片计时命令，输出 `shards_ms=25198 exit=0` |
| A-11 | rule-eval 测试文件 53 个；`answers` 11 条 | `(Get-ChildItem -Recurse -File scripts/rule-eval -Include *.test.mjs,*.test.ts).Count` → 53；`(Get-Content data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json -Raw \| ConvertFrom-Json).answers.Count` → 11 |
| A-4 | 254 条 end、207 顶层、47 子运行、4 中断；分日分档计数 | 定义输入：`$e = Get-ChildItem .session/log/check/runs-*.jsonl \| %{ Get-Content $_.FullName } \| %{ $_ \| ConvertFrom-Json } \| ?{ $_.kind -eq 'end' }`。汇总：`node scripts/common/tools/check-runs-report.mjs --since all --json` 的 `runs.total/topLevel/subRuns/interrupted`。分日分档：`$e \| Group-Object { $_.at.Substring(0,10) } \| %{ $g=$_.Group; "$($_.Name) total=$($g.Count) L4=$(($g\|?{$_.tier -eq 'L4'}).Count) sub=$(($g\|?{$_.tier -eq 'sub'}).Count) L3=$(($g\|?{$_.tier -eq 'L3'}).Count) L2=$(($g\|?{$_.tier -eq 'L2'}).Count) L1=$(($g\|?{$_.tier -eq 'L1'}).Count)" }` |
| A-5 | impact 12/54 升级；quick 3/3 升级 | 账本筛 `cmd=check:impact` 且 `tier=L3`、`durMs>60000`；`cmd=check:quick` |
| A-6 | `package.json` 在 `GLOBAL_FILES`，`classify()` 只看文件名 | `scripts/common/tools/check-impact.mjs:72-73`、`:83-88` |
| A-7 | 夹具 377 文件 / 0.39 MB | `Get-ChildItem -Recurse -File data/docgen/models/rules/jsons/evidence-before-conclusion \| Measure-Object Length -Sum` |
| A-8 | `check-r-binding.test.mjs` 874 ms | `$sw=[Diagnostics.Stopwatch]::StartNew(); node --test --test-reporter=dot scripts/common/checks/check-r-binding.test.mjs; $sw.Stop(); $sw.ElapsedMilliseconds` |
| A-9 | `%TEMP%` 下 rule 夹具目录 0 个 | `Get-ChildItem $env:TEMP -Directory \| ?{ $_.Name -match '^rule-(report\|slim)-' } \| Measure-Object` |
| A-10 | `scs --version` 中位 59 ms | `1..5 \| %{ $sw=[Diagnostics.Stopwatch]::StartNew(); scs --version \| Out-Null; $sw.Stop(); $sw.ElapsedMilliseconds }` → 218/60/57/59/57 |
