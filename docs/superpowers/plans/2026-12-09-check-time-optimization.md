# 测试调度策略（第 2 版，按三方评审卡修订）

> 状态：待第 2 轮复评｜创建：2026-12-09｜作者：主 agent｜评审：light-review-panel 三方
> 范围：只改「什么时候跑、跑哪些、以什么顺序跑」，不改任何测试的断言与判据
> 目标清单（评审对象）：本文件
> **适用范围**：本仓 `d:\Seed\retro-skills`，分支 `master`，入口 `npm run check` / `check:impact` / `check:quick`
> **回答目标**：能否把「同一输入反复算」变成「同输入只算一次」，并把日常入口的成本压到「只跑必要的」
> **数字取数命令**：见附录 A
> **查无记录**：账本无输入指纹字段（A-4 检索 0 行），故「全绿重复跑」无法从账本区分「同输入」与「不同输入但输出相同」，见 1.2
> **未授权不查**：不适用（未被要求不查）

## 0 本版相对第 1 版的删改（回应评审卡）

| 评审卡 | 处置 |
|---|---|
| fps 含 `output/`，而 `output/registry/findings.jsonl` 每轮随 `RUN_ID` 重写 | 指纹排除该文件，只对确定性生成物取 hash（3.1） |
| 短路整个 `check-all`，但 ⑤⑥⑦ 段依赖 `.session` 结构、git 状态、全局 `scs` 版本 | 短路**只覆盖 ② 测试段**，其余段照跑；`.session` 结构与 `scs --version` 并入指纹（3.1） |
| 第 0 层与「L4 = 全量」互斥，skip 时 `# tests` 守卫会判红 | 复用不是「少测」；skip 分支把上次的 `# tests N` 写入本次账本，守卫改读该值（3.2） |
| 「首败即停」与并发互斥（node:test 无 bail） | **删除**该机制（账本无 per-file 数据，node:test 也无 bail；并发下已启动的文件必然跑完） |
| 「失败优先排序」无数据源（账本只有 `gate='tests'` 一条汇总行，无 per-file） | **删除**第 2 层 |
| 第 0 层只对 `exit=0` 生效，对已证实的失败重跑零收益 | 红/绿都复用：同指纹全绿→跳过测试段；同指纹失败→直接复现失败（3.2） |
| 指纹漏未跟踪文件、`scs` 版本、`node_modules`、`tmp` 年龄 | `git status --porcelain -uall` 只取路径集，对其中每个路径再取 `size + sha256`；`@seedhuang/retro-skills-utils` 的 `package.json` hash 并入；OS tmp 不入指纹，在 §6 如实声明（3.1） |
| 守卫组常驻并入 `affected`，改 docs 时白付 5.8 秒，且与「≤5 文件」判据矛盾 | 守卫组改为**兜底**：仅当 `affected` 为空时跑（3.3） |
| 同步/异步两套判据违反单一来源 | 不新增 `*Async`；改为「一次 shell 会话批量跑 11 条命令」，`verifyFact` 判据一行不动（3.4） |
| 并发默认值 8 有实测内存理由（31 并发 5.4 GB / 16 并发 3.2 GB / 8 并发 1.9 GB） | **不改默认值**；只在文档写明本机可选 `CHECK_TEST_CONCURRENCY=16`（3.4） |
| `gate-run.test.ts` 单文件 14.3 s > 整组 13.5 s，口径矛盾 | 先复测再决定，本版不承诺该项收益（3.4） |

## 1 三个问题的量化与证据边界

### 1.1 频繁触发

| 事实 | 值 | 证据 |
|---|---|---|
| 窗口内运行次数 | 106 次 start（L4 23 / L3 34 / L1 9 / L2 1 / sub 39） | A-1 |
| 相邻运行间隔中位 | 18 秒 | A-2 |
| L4 合计 | 23 次，29.9 分钟 | A-2 |

### 1.2 同一批测试反复跑

| 事实 | 值 | 证据 |
|---|---|---|
| 非零退出中「输出 + 错误字节完全相同」的重跑 | **10 次 / 16 次失败**（6 个不同失败指纹） | A-3 |
| 账本能否区分「同输入重跑」 | **不能**：无指纹字段；`changed` 只在 `check:impact` 的 end 行 | A-4 |
| 全绿运行输出字节相同的行 | 16 条 | A-5 |

A-5 只能说明「输出相同」，不能证明「输入相同」——L4 全绿输出本身是固定的 52 个门行。这正是要加 `fps` 字段的原因，不拿它当「重复跑」的证据。

### 1.3 没有调度

现状只有档位（人选）+ 影响面近似（A-6 的 import 闭包 ∪ 文本命中），缺三件事：同输入短路、失败后不重跑、测试内的重复执行。

## 2 目标（可判）

| # | 目标 | 判据 | 取数方式 |
|---|---|---|---|
| G-1 | 同一输入不重复计算 | 同一工作树连跑两次 `check:impact`：第二次账本 `kind=skip`、`durMs ≤ 20000`（同形样本 P95，见 A-13），且输出无测试子进程 | 账本 end/skip 行 |
| G-2 | 日常只跑必要集合 | 改 1 个 `docs/guide/skills/README.md` 跑 `check:impact`：段 2 只跑 6 个守卫文件，段 2 墙钟 ≤ 3,000 ms（A-10 实测 1,639 ms） | 账本 `gate=test-seg` 行 |
| G-3 | 失败不重跑、不重复报 | 同指纹第二次 `check:impact`：直接输出上次失败门名与指纹，不 spawn 测试进程 | 账本 `kind=skip` + 输出首行 |
| G-4 | 同一工作只做一次 | 单次报告生成的 11 条事实命令：子进程数 11 → 1，生成墙钟 ≤ 1.2 秒 | 探针脚本输出（A-7） |
| G-5 | 交付节点仍全量 | `npm run check`：测试集合 = 全部测试文件；命中复用时要打印被复用的 `# tests N`，N ≥ 1541（`data/test-discovery.json` 的 `cases` 基线）且与上次全绿行的 N 相等 | 输出行 + 账本 `reusedTests` |

## 3 调度算法

### 3.1 输入指纹（唯一新增的机制）

```
fps = sha256(
    git rev-parse HEAD
  + Σ [path|size|sha256]  对 git status --porcelain -uall 列出的每个路径
                          # porcelain 只给状态码与路径：同一路径改两次，文本完全相同，
                          # 所以必须再对每个路径取内容摘要，否则改代码后 fps 不变
  + node --version
  + scs --version                         # ⑤⑥⑦ 段依赖的全局 CLI
  + sha256(node_modules/@seedhuang/retro-skills-utils/package.json)   # 唯一运行时依赖的版本
  + .session 一级目录名排序                # ⑤ 段的结构守卫输入
  + output/ 下除 registry/findings.jsonl 外的 [path|size|sha256]   # 该文件每轮随 RUN_ID 重写
  + 当日日期 YYYY-MM-DD                    # 跨日失效，防依赖真实时钟的测试假绿
)
```

成本：`git status` 一次 + 对「有变动的路径」算 sha256（O(改动数)，不是 O(仓)）+ 读 `output/` 目录，百毫秒级。

**为什么排除 `findings.jsonl`**：`check-all` 开跑即 `rmSync` 再逐门重写，每行带时间戳 `RUN_ID`（[findings-log.mjs](file:///d:/Seed/retro-skills/scripts/common/lib/findings-log.mjs#L19-L20)）。不排除则第二次 fps 必变，机制永不命中。

**为什么指纹里要放 `scs --version`**：`npm run check` 的 ③ 段与多个门调全局 `scs`，它不在 git 里，只放文件指纹会漏。

### 3.2 复用规则（红绿都复用）

```
读账本最近一条 (fps == 本次 fps 且 mode == 本次 mode) 的 end 行：
  exit == 0  → 只跳过 ② 测试段：
                打印 "[测试] 复用 <at> 的全绿结果（# tests N）"
                写账本 kind=skip、reusedFrom=<at>、reusedTests=N
                ② 段守卫改读 reusedTests（N ≥ 基线才放行）
                ① ①b ①c ①d / doc-tree / ③ ④ ⑤ ⑥ ⑦ 各门照常执行
  exit != 0  → 直接复现失败：
                打印上次失败的门名与输出指纹，exit 取上次的码
                写账本 kind=skip、reusedFrom=<at>
                `--force` 跳过本层
  无记录     → 正常执行，end 行写入 fps / fpsDate / testsN
```

**为什么 L4 也能用**：L4 的测试集合仍是「全部测试文件」，只是「同一输入第二次不再重复执行同一集合」。若用户要求「无论如何重跑一遍」，用 `npm run check --force`。

**为什么失败也要复用**：账本里 10 次重跑是「未修改就再跑」，结果必然相同；重跑只消耗 67 秒。

### 3.3 测试选择（只用于 L2/L3）

```
affected = { t | deps(t) ∩ changed ≠ ∅ ∨ 源码含 changed 的 basename }
if affected 为空: affected = guard        # 兜底，只在「改动与任何测试都无关」时跑
L4: affected = 全部（本层不缩小集合）
```

**守卫组**（`data/test-groups.json`，6 个，并发 8 实测 1,639 ms；逐文件串行合计约 5.8 秒）：`skilldependencies/test/validate.test.mjs`、`scripts/common/checks/skill-copy.test.mjs`、`scripts/common/checks/check-skill-dir-single-source.test.mjs`、`scripts/common/checks/check-observable.test.mjs`、`scripts/common/lib/scan.test.mjs`、`src/docgen/models/agents/test/skill-root.test.ts`。

判据：断言对象是**全仓状态**（遍历 `skills/`、`data/`、`docs/`）。改 `docs/**` 时 `affected` 为空，跑这 6 个；改 `skills/**` 时 `affected` 已有命中，不再叠加，省掉约 1.6 秒（并发 8）固定成本。

### 3.4 同一工作只做一次

| 重复点 | 现状 | 改法 | 实测依据 |
|---|---|---|---|
| `fact-check` 11 条命令 | 每次生成串行 spawn 11 次，占生成时间 87% | 只把「已判为 PowerShell 形态」的条并入**一个** `powershell -NoProfile -Command` 会话：每条写 `& { <原命令>; "MARK:$LASTEXITCODE" }`，按标记切分并逐条还原 `{ok,status,first,text}`；非 PowerShell 形态（`node`/`git`/`scs` 开头的）仍各自单 spawn，命令形态分流沿用 `fact-check.mjs:28` 的判据 | A-7 |
| 失败后重跑 | 10 次未修改就重跑 | 3.2 的失败复用 | A-3 |
| `gate-run.test.ts` 用例并发 | 单文件 14.3 s（另一次测整组 13.5 s，口径矛盾） | **先复测**再决定；本版不承诺收益 | A-6 |
| 测试并发度 | 默认 8（有实测：31 并发 5.4 GB / 16 并发 3.2 GB / 8 并发 1.9 GB） | 默认值不动；文档写明本机可选 `CHECK_TEST_CONCURRENCY=16`（实测 66.9 → 49.0 秒） | A-8 |

**批量会话的三条语义保持**（事实门不得假绿）：

1. **逐条成败**：会话首行设 `$ErrorActionPreference='Stop'`，每条写 `& { try { <原命令>; "MARK:0" } catch { "MARK:1" } }`，切分后逐条还原成败；任一条 `MARK:1` 即判该条失败。**不能用 `$LASTEXITCODE`**——PowerShell cmdlet 失败不更新它（首条为空、其后是上一条原生程序的陈旧值），会假绿；现实现 `fact-check.mjs:35`「非零退出码也判失败」的语义必须等价保留。
2. **超时**：整会话上限 60 秒；超时后已返回的条按实际结果，未返回的条判「未跑通」。这是**假红**，可接受（重跑即可），不产生假绿。
3. **形态分流**：只批 PowerShell 形态；`node` / `git` / `scs` 开头的命令仍单 spawn，避免管道与路径语义在会话内改变。

会话头必须同时设 `[Console]::OutputEncoding=[System.Text.Encoding]::UTF8;`（沿用 `fact-check.mjs:32` 的既有修复，否则中文「输出首行」比对会复现 2026-11-17 的假红）；切分标记用会话随机 sentinel，避免与命令自身输出里的字面 `MARK:` 撞串。

负例（验收必做）：把第 3 条换成 cmdlet 形态的必失败命令（如 `Get-Content 不存在的文件`）→ 事实门必须判红，且 `reasons` 指向该条。

## 4 落地改动（含代价）

| # | 文件 | 改动 | 改动量 | 对应目标 | 风险 |
|---|---|---|---|---|---|
| 1 | `scripts/common/lib/fingerprint.mjs`（新建） | 按 3.1 算 fps | 约 60 行 | G-1 | 指纹漏项 = 假绿；本版已列全部输入 |
| 2 | `scripts/common/lib/check-run-log.mjs` | `findRun(fps, mode)` 读 `latest.json`；`kind=skip` 写入 | 约 25 行 | G-1、G-3 | 账本新增记录类型，旧行兼容 |
| 3 | `scripts/check-all.mjs` | ② 段前接 3.2；skip 分支把 `reusedTests` 交给 :264 的用例数守卫；新增 `--force` | 约 50 行 | G-1、G-5 | 守卫改读路径，须加负例 |
| 4 | `scripts/common/tools/check-impact.mjs` | 入口接 3.2；`affected` 为空时并入 guard；段 2 写 `gate=test-seg` 账本行 | 约 40 行 | G-2、G-3 | 守卫兜底会多约 1.6 秒（并发 8） |
| 5 | `data/test-groups.json`（新建） | guard 名单 + 存在性/覆盖性校验 | 约 15 行 | G-2 | 漏登记 = 测试静默不跑 |
| 6 | `scripts/rule-eval/lib/fact-check.mjs` | 新增 `runCommandsBatch(commands, {root,timeout})`；`verifyFact` 的判定与返回值不变；`FACT_STATS=1` 时打印每条命令的形态与「批量/单跑」计数 | 约 90 行 | G-4 | 会话串扰与超时语义变化，已用 3.4 的三条规格封闭 |
| 7 | `scripts/common/lib/check-run-log.mjs` | 按 `at` 分日写 `runs-YYYY-MM-DD.jsonl`；单日超 20 MB 分卷；覆盖写 `latest.json`（只写真跑完的 end）；A/B 类字段全集（`fps/fpsDate/mode/durMs/testsN/reusedFrom/reusedTests/failedGate`，gate 行 `tier`，end 行 `parent`）；`archive({keepDays})` 按 90 天打包 | 约 80 行 | G-1、G-3、G-6 | 迁移期同时读 `runs.jsonl`；`.bak` 不进 glob；`CHECK_RUN_LOG_MAX_BYTES` / `CHECK_RUN_LOG_KEEP_DAYS` 可覆盖以便造负例 |
| 8 | `scripts/common/tools/check-runs-report.mjs` | 读目录用精确正则、默认最近 3 天、截断时打印未计入分片数；增加「跳过率」与「复用命中」两栏；A 类字段缺失时非 0 并打印缺字段名 | 约 45 行 | G-1、G-6、G-7 | 迁移期兼容单文件 |

**阶段划分**：`#1`、`#2` 与 `#7` 的字段写入属**阶段 A（只埋点，不改行为）**；`#3`、`#4` 的复用分支与 `#7` 的 `latest.json` 读取属**阶段 B（按 §7.1 的 10% 门槛决定是否启用）**。

**其余项的归属**（避免被读成欠交付）：

| 项 | 归属 |
|---|---|
| `#5` `data/test-groups.json`、守卫兜底 | 阶段 B（与 `#4` 同批） |
| `#6` fact-check 批量会话（G-4） | **独立收益项**，属 §3.4，不受 10% 门槛约束，也不计入阶段 A 欠交付 |
| `#8` 的 A 类字段校验、复用命中栏 | 随阶段 A 交付（只读账本，不改行为） |
| §6.4 的 7 条变异测试 | 条目 #1/#2/#3 已由 `fingerprint.test.mjs` 覆盖、#7 由 `check-fingerprint-inputs.test.mjs` 覆盖；#4/#5 依赖阶段 B，#6 依赖 `test-groups`，三项随阶段 B |

**不做**：新建 `*Async` 系列（避免同步/异步双份判据）；改并发默认值；按失败率排序；指纹短路整个 `check-all`。

## 5 验收（每行可执行、含负例）

| 节点 | 命令 | 通过判据 |
|---|---|---|
| 指纹写入 | 跑一次 `npm run check` 后 `Get-ChildItem .session/log/check/runs-*.jsonl \| Select-String -Pattern '"fps"'` | 命中 ≥1 行，且该行有 `fpsDate`、`testsN` |
| G-1 正例 | 连续两次 `check:impact`（同一工作树） | 第二次账本 `kind=skip`、`durMs ≤ 20000`（同形样本 P95，见 A-13）、输出含「复用」 |
| G-1 负例 1 | 新建一个未跟踪文件（不 add）后跑 | 必须不跳过（指纹含 `git status -uall`） |
| G-1 负例 2 | `CHECK_RUN_LOG_FILE=tmp/a.jsonl` 跑一次，把该行 `fpsDate` 改为前一日再跑 | 必须不跳过 |
| G-1 负例 3 | `npm run check --force` | 必须执行，不得复用 |
| G-3 正例 | 制造一个必红测试 → 跑两次 `check:impact` | 第二次不 spawn 测试进程，输出上次失败门名 |
| G-2 | 改 1 个 `docs/guide/skills/README.md` 跑 `check:impact` | 段 2 只跑 6 个守卫；`gate=test-seg` 行 `durMs ≤ 3000`（实测 1,639 ms，A-10） |
| G-6 | 连续两天运行 | 生成两个 `runs-YYYY-MM-DD.jsonl`；单个文件 < 20 MB | 
| G-7 | 观察账本行 | 绿复用 skip 行含 `fps`/`reusedFrom`/`reusedTests` 且无 `failedGate`；红复用 skip 行含 `fps`/`reusedFrom`/`failedGate`。**L3 的测试段是流式透传、数不出用例数，`reusedTests` 允许为 null；G-5 的用例数校验只适用于 `npm run check`** |
| G-6 负例 | 设 `CHECK_RUN_LOG_MAX_BYTES=1024` 跑两次 | 生成 `runs-YYYY-MM-DD-01.jsonl`，且 `findRun` 仍取 `at` 最新一行 |
| G-7 负例 | 手工向当日分片注入一条缺 `fps` 的 skip 行 | `check:runs` 报告非 0，指出缺字段 |
| G-4 | `node -e "import('./scripts/rule-eval/eval/rule-report-support.mjs').then(m=>{const r=m.fullFixture();const t=Date.now();const x=m.runReport(r,'--model',m.REAL_MODEL);console.log('dur='+(Date.now()-t)+'ms status='+x.status)})"`（改前 3300–3400 ms 为基线） | 生成墙钟 ≤ 1200 ms；`FACT_STATS=1` 输出显示批量条数 = PowerShell 形态条数、其余为单跑；报告除 `generatedAt` 外与改前一致 |
| G-5 | `npm run check`（命中复用） | 输出含 `# tests N`，N ≥ 1541（`data/test-discovery.json` 的 `cases` 基线）且等于上次全绿行的 N |
| 守卫校验负例 | 把 `data/test-groups.json` 中的 `scripts/common/lib/scan.test.mjs` 改为不存在的路径 | `npm run check` 非 0，首行含 `[test-groups]` |

## 6 防劣化（以后新增 check 项 / 新增测试 / 新增外部命令时，机制不会腐化）

### 6.1 哪些变化天然不会导致假绿

| 变化 | 为什么不会 | 谁兜住 |
|---|---|---|
| 新增测试文件 | 未跟踪文件出现在 `git status -uall` 的 `??` 行 → fps 变 → 不复用 | 指纹 + `data/test-discovery.json` 的 183 文件基线 |
| 新增 check 门 | 要改 `scripts/check-all.mjs` → tracked 文件内容变 → fps 变 → 不复用 | 指纹 |
| 修改已有测试 | 文件内容变 → fps 变 | 指纹 |
| 提交（commit） | `git rev-parse HEAD` 变 | 指纹 |
| 删除测试 | porcelain 出现 ` D` 行 → fps 变；且文件数基线判红 | 指纹 + 基线 |

这一档**不需要人维护**，靠「指纹覆盖 HEAD + 工作树全部差异」这个构造保证。

### 6.2 哪些变化会漏，用什么门兜住

| 漏项 | 兜底机制 |
|---|---|
| 新增外部命令依赖（新 CLI、新解释器） | `data/fingerprint-inputs.json` 登记 + 静态扫描门（6.3） |
| 新增环境变量输入 | 同上 |
| 新测试依赖的路径是拼接出来的，`affected` 选不中 | 本仓既有兜底：`codeChanged > 0 且 affected == 0 → 升级全量`（[check-impact.mjs](file:///d:/Seed/retro-skills/scripts/common/tools/check-impact.mjs#L178-L180)）；另加 6.4 的变异用例 |
| 调度器自身写错（skip 判反、指纹少项） | 6.4 的变异测试，每次跑 `tests` 门都执行 |

### 6.3 仓外输入登记门（新增一个 check）

- 新建 `data/fingerprint-inputs.json`：`{ "commands": ["scs","git","node","powershell"], "envs": ["DOCGEN_CHECK_ACTIVE","CHECK_TEST_CONCURRENCY","CHECK_RUN_LOG_MAX_BYTES","CHECK_RUN_LOG_KEEP_DAYS"] }`
- 新建 `scripts/common/checks/check-fingerprint-inputs.mjs`：静态扫 `scripts/**/*.mjs` 与 `src/**/*.ts`，提取 `spawnSync('<name>'` 的命令名与 `process.env.<NAME>`，与登记表比对。
- **第一版只打印、不判红**（观察期）：存量已有至少 15 个未登记的环境变量与 `rg`、`tar` 两个命令（成本席取证：`spawnSync('rg'` 在 `seat-retire.test.ts:32`、`spawnSync('tar'` 在 `card-fixtures.ts:70`、`CHECK_BYPASS` 在 `check-all.mjs:68`、`CHECK_RUN_LOG_FILE` 在 `check-run-log.mjs:23`）。一上来判红会让 `npm run check` 首次即红，交付不可用。
- 转正条件：存量清单清零后加 `--strict`，另开任务；转正前该门只输出 `[fingerprint-inputs] 未登记 N 项（观察期，不判红）`，**观察期内不设任何红判据**（含 6.4 的变异用例 #7 与 PRD 的外部输入负例，都按「输出含未登记项」判，不按退出码判）。
- **例外**：登记表文件缺失、JSON 不可解析、`commands`/`envs` 不是数组时，门仍判红（exit 2）。这不是「未登记项」判红，而是守卫自身失能，必须 fail-closed。
- 接入 `check-all` 的 `runCheck` 列表，与其余门同构。

**效果**：以后新增一个 check 项，若它调了新的 CLI（例如 `curl`、`gh`），这个门会把它打出来；转正后不登记就过不去。

### 6.4 调度器自身的变异测试

新建 `scripts/common/checks/scheduler-behavior.test.mjs`（测试文件，进 `tests` 门，每次跑）：

| # | 构造 | 期望 |
|---|---|---|
| 1 | 改一个 tracked 文件但不 `git add` | 不复用 |
| 2 | 只改 mtime、内容不变 | 复用（证明指纹不靠 mtime） |
| 3 | 新建未跟踪文件 | 不复用 |
| 4 | 账本写入一条同 fps 的绿行 | 跳过，且打印被复用的 `# tests N` |
| 5 | 账本写入一条同 fps 的红行 | 直接复现失败，不 spawn 测试进程 |
| 6 | `data/test-groups.json` 含不存在的路径 | 门红，首行含 `[test-groups]` |
| 7 | 引入一个未登记的 `spawnSync('rg', ...)` | 观察期输出含 `[fingerprint-inputs] 未登记`（不判红）；转正后非 0 |

这 7 条是「调度器的测试」：它们红了，说明调度器本身退化了，而不是被测代码坏了。

### 6.5 账本可审计

- skip 行写 `fps`、`reusedFrom`、`reusedTests`、`reason`
- `check-runs-report` 增加「跳过率」与「跳过原因分布」
- 每月抽 10 条 skip 行，用 `git log` 与文件时间核对「当时输入是否真的没变」

## 7 证明设计有用（先测量，后改行为）

### 7.1 先埋点，后决策

阶段 A（只观测，不改任何行为）：只给账本加 `fps` / `kind` 字段，不加复用逻辑。跑一段时间后统计两个比例：

- 相邻两次运行 `fps` 相同的比例；
- 其中「上次是绿」的比例。

**决策门槛先写死，避免事后找证据**：

| 同 fps 比例 | 结论 |
|---|---|
| < 10% | **不做复用**——说明每次跑之前都改了文件，机制省不到时间；预算转投段 1 拆分与 `affected` 精度 |
| 10%–30% | 只做「失败复用」（对准已证实的 10 次重跑） |
| ≥ 30% | 做全绿复用 + 失败复用 |

### 7.2 对照实验

| 项 | 组 A | 组 B | 通过判据 |
|---|---|---|---|
| 复用机制 | `npm run check --force`（强制全量） | `npm run check`（允许复用） | 同一批改动各跑 10 次，B 组总墙钟 ≤ A 组 50% |
| 事实命令批量 | 改前逐条 `runCommand` | 改后批量会话 | 同一夹具单次生成 ≤ 1,200 ms（改前 3,300–3,400 ms，A-7） |
| 守卫兜底 | 改 `docs/**` 时跑全部 `affected` | 只跑 6 个守卫 | 段 2 墙钟 ≤ 3,000 ms（A-10 实测 1,639 ms） |

### 7.3 现在能证明什么、不能证明什么

| 项 | 现在有没有硬证据 | 说明 |
|---|---|---|
| 事实命令占生成时间 87% | **有** | A-7 的 CPU profile（1,921 / 2,204 采样在 `spawnSync`） |
| 同指纹重跑确实发生 | **有（仅失败侧）** | A-3：10 次重跑、6 个失败面 |
| 全绿复用能省多少 | **没有** | 账本无 fps 字段（A-4 查无记录）；必须靠 7.1 的埋点测量 |
| 守卫兜底能省多少 | 有 | 6 个守卫并发 8 实测 1,639 ms（A-10）；但「改 docs 时 affected 为空」只在构造上成立，需 7.1 实测比例 |

**这就是证明方式**：先承认哪几条没有证据，用埋点把比例量出来，按预先写死的门槛决定做不做。不拿「理论上能省」当收益。

## 8 算法提升（未评审，待补三方评审）

本节是 2026-12-09 讨论中新增的内容。§8.1 **没有**经过 light-review-panel，也**没有**实测数据；§8.2 已实测否决。两者都不得与第 1 至 7 节（三方已签字）混为一谈。需求侧对应 PRD `docs/prd/20261209215751-check-scheduling/index.md` 的 Q-5、Q-6。

### 8.1 选得准：用「闭包内字面量路径」替代「文件名文本命中」

**两个实测事实**（2026-12-09，本机）：

1. 改 `skills/rule-eval/assets/report-template.md`，`check-impact --plan` 选中 25 / 201 个测试，但 23 个 `rule-report-partNN` 里只选中 4 个（part07 / part11 / part16 / part22）。其余 19 个同样 import 了 `rule-report-support.mjs`，而该文件第 26 行用字面量读这个模板（`readFileSync(fileURLToPath(new URL('../../../skills/rule-eval/assets/report-template.md', import.meta.url)))`）。**漏判 19 个**。
2. `check:impact` 36 条 end 行里，30 条带 `affected` 字段，其中 13 条为 0（43%）。其中一部分是「改了代码但没有测试依赖」触发的全量升级，另一部分是「没改代码」的正常跳过；账本没有 `codeChanged` 字段，**两者现在区分不了**（A-12）。

上一版写「28/34 条 `tests >= 200` 即升级全量」是错的：`tests` 是 `walk(REPO)` 得到的全部测试文件数（[check-impact.mjs:144](file:///d:/Seed/retro-skills/scripts/common/tools/check-impact.mjs#L144)），恒为 201，与是否升级无关；审计席复算 `affected == tests` 的记录为 0 条。

**技术前提修正**：原写「用 Node coverage 采集运行时读取」，实测不成立。`NODE_V8_COVERAGE` 只记录 JS 模块执行，不记录 `fs.readFileSync` / `readdirSync`：

```powershell
$env:NODE_V8_COVERAGE="$PWD\tmp\cov-probe"
node -e "const fs=require('fs');fs.readFileSync('package.json','utf8');fs.readdirSync('scripts')"
# 解析 tmp/cov-probe/*.json 的 result[].url：package.json 命中 0 次
```

ESM 下也无法 monkey-patch `node:fs` 的命名导出。运行时采集在 Node 环境没有干净实现路径，**放弃**。

**可行机制**（纯静态，但比现在准）：

1. 对每个测试文件求 import 闭包（现有 `closureOf` 已有）。
2. 在闭包内**每个文件的源码**里提取字面量路径：`'.../x.md'`、`'skills/...'`、`join(REPO, '...')`、`new URL('...', import.meta.url)`。
3. 解析成仓内路径，与改动文件比对；目录按前缀匹配（目录级粒度）。
4. 人工声明补充：测试文件头部 `// @depends: <glob>`，给静态抓不到的动态读取。
5. 兜底保留：`codeChanged && affected == 0 → 升级全量`。

第 2 步能把 `rule-report-support.mjs:26` 的模板路径抓到，23 个 part 全部入选。

**验证步骤**：

| # | 动作 | 判据 |
|---|---|---|
| 1 | 改 `skills/rule-eval/assets/report-template.md`，跑 `node scripts/common/tools/check-impact.mjs --files skills/rule-eval/assets/report-template.md --plan` | 23 个 `rule-report-partNN` 全部入选（现在 4 个） |
| 2 | 同一样本统计入选总数 | ≤ 46 个（现在 25，补回 19 个后为 44，留 2 个余量）；判据 1 与判据 2 必须同时成立 |
| 3 | 三个写死样本各跑一次 `--plan`：`scripts/common/tools/check-impact.mjs`（代码）、`skills/rule-eval/assets/report-template.md`（技能资产）、`data/docgen/models/rules/jsons/evidence-before-conclusion/eval/cases.json`（规则数据） | 每个样本的入选集合 ⊇ 手写期望清单：代码样本至少含 `rule-report-part*`、`rule-questions`；技能资产样本含 23 个 part；规则数据样本应升级全量（`data/` 是全局输入） |
| 4 | 临时夹具：新建 `tmp/probe-read.ts`，读目标文件后 `assert.fail()`；跑 `node --test tmp/probe-read.ts` 应红 | 红说明该文件确实被读；跑完 `git checkout -- .` 恢复并重算 fps |

**成本**：约 80 行，加一个路径提取函数与目录前缀匹配。无运行时开销。

**收益折算（估算）**：13 条 `affected=0` 的记录里，属于「改了代码但无测试依赖」的部分会从全量（中位 76 秒）降到 affected 集合。按 10 条、每条省 50 秒估，6.85 小时窗口内约省 8 分钟。这是估算；分母（哪几条属于发现面缺口）要等 `codeChanged` 字段补齐后才算得准。

**风险**：正则提取会误报（字符串里的路径不是真读），只增不减，宁可多跑；误报率用 7.1 的埋点观察。

### 8.2 排得好：已实测否决

原假设是「长文件排在末尾会产生尾部空转，按耗时降序能收回」。实测（2026-12-09，`scripts/rule-eval` 53 个文件，并发 8，各跑两轮）：

| 组 | 顺序 | 第 1 次 | 第 2 次 |
|---|---|---|---|
| A | 原始 | 49.0 s | 49.1 s |
| B | 23 个 `rule-report-part` 优先 | 48.9 s | 49.2 s |

拆分计时：只跑 23 个 part 34.5 秒，只跑其余 30 个 16.1 秒，两者相加 50.6 秒 ≈ 全部 53 个一起跑的 49.0 秒。8 个并发槽位已饱和，没有可填塞的空转。

原假设错在把「逐文件串行墙钟 284.5 秒 ÷ 8 = 35.6 秒」当下界：串行墙钟含每次进程启动开销，不是 CPU 时间。

**结论：不做。** 数据见 A-11。

### 8.3 与已签部分的关系

§8.1 不修改第 1 至 7 节的判据：指纹复用、守卫兜底、批量会话、防劣化门、证明方式保持不变。§8.1 上线前须单独过一轮三方评审。

**两处收益会互相抵消，须先声明**：§8.1 的目标就是让 `affected` 不再为空；一旦它生效，§3.3 的「改 `docs/**` 时 affected 为空 → 跑守卫」与 G-2 的「段 2 ≤ 3 秒」就不再成立。先做 §8.1，则 G-2 作废；先做守卫兜底，则 §8.1 上线时 G-2 需重新定阈值。二者不能同时承诺。

## 9 边界

| 不做 | 理由 |
|---|---|
| L4 按 `affected` 缩小集合 | 会改变「L4 = 全量」的定义 |
| 跨日复用 | 依赖真实时钟的测试会假绿 |
| 给 `factGate` 加跨进程结果缓存 | 缓存键算错 = 事实门假绿 |
| 按失败率排序、首败即停 | 账本无 per-file 数据；node:test 无 bail，并发下不成立 |
| 把 OS tmp 的清理判据并入指纹 | `rule-report-support.mjs:17-22` 的 `TMP_STALE_MS` 在仓外、按年龄清理且不影响测试结论；纳入会让 fps 随时钟漂移 |
| 删除或永久 skip 任何测试 | 不在本方案范围 |

## 10 账本分片与字段

### 10.1 为什么分片

实测（2026-12-09 22:03，`runs.jsonl` 0.403 MB / 3,159 行；同日继续增长到 3,201 行 / 121 次运行）：

| 解析方式 | 0.403 MB | 斜率 | 外推 50 MB |
|---|---|---|---|
| Node `JSON.parse` 逐行 | 37 ms | 约 92 ms/MB | 4.6 秒 |
| PowerShell `ConvertFrom-Json` | 379 ms | 约 940 ms/MB | 47 秒 |

分片粒度由「一次查询要扫多少」决定，不由「单文件多大」决定：

| 粒度 | 单文件 | Node 读（按 92 ms/MB） | 一年文件数 | 结论 |
|---|---|---|---|---|
| 12 小时 | 0.5 MB | 46 ms | 730 | 太碎，文件数翻倍但读速收益不明显 |
| **按天** | **1 MB** | **92 ms** | **365** | **采用** |
| 按周 | 7 MB | 644 ms | 52 | 偏慢，查一次要扫 7 天 |
| 按月 | 30 MB | 2.8 秒 | 12 | 不可用 |

体量口径：3,201 行 ÷ 121 次 ≈ 26 行/次、约 3.5 KB/次。活跃 8 小时约 124 次/日 → 约 0.4 MB/日；全天不停约 371 次/日 → 约 1.3 MB/日。一年 150–475 MB。

**热点读不扫分片**：复用判断只看「最近一次运行」，所以另写一个 `latest.json`，每次运行覆盖写最后一条记录。读它是 O(1)，不读任何分片文件。分片只服务报告统计。

### 10.2 分片规则

| 项 | 规则 |
|---|---|
| 文件名 | `runs-YYYY-MM-DD.jsonl`，写方按记录里的 `at` 取日期 |
| 单日上限 | 超过 20 MB 再分 `runs-YYYY-MM-DD-01.jsonl`；触发值可用 `CHECK_RUN_LOG_MAX_BYTES` 覆盖，便于造负例 |
| 热点读 | `latest.json`，只写**真跑完的 end 记录**（skip 不写，保证它不成为复用源）；`findRun(fps, mode)` 只读它 |
| 报告读 | glob `^runs-\d{4}-\d{2}-\d{2}(-\d{2})?\.jsonl$`；默认最近 3 天；`--since all` 读全部；窗口被截断时打印「窗口起点 X，早于此的 N 个分片未计入」 |
| 保留 | 90 天；更老的按月打包成 `archive/runs-YYYY-MM.jsonl.gz`，由 `archive({keepDays})` 在 check 入口启动时执行 |
| 迁移 | 现有 `runs.jsonl` 按行内 `at` 拆进日文件，原文件改名 `runs-legacy.jsonl.bak`（`.bak` 不在 glob 内，避免被读两次）；验收：迁移前总行数 = 迁移后各日文件行数之和 |

### 10.3 字段分三类

| 类 | 字段 | 谁写 | 是否本次做 |
|---|---|---|---|
| A 调度必需 | `fps`、`fpsDate`、`mode`、`kind`、`durMs`（skip 行也写）、`testsN`、`reusedFrom`、`reusedTests`、`failedGate` | check 入口 | 是 |
| B 已有字段上抬 | gate 行补 `tier`；end 行补 `parent`（start 行已有） | check 入口 | 是，属搬运已有值，不算新观测 |
| C 采集不到 | `tokensIn/Out`、人工时间、返工率、`triggerSource`、`attempt` | 不是 check 能写的 | **否** |

C 类为什么不做：`check-all` 不知道模型花了多少 token，也不知道是谁触发的、是第几次尝试；硬塞进去要么恒为 null，要么让 check 脚本依赖外部注入。人工时间没有登记点，用运行间隔推断是猜测不是记录。C 类要单独定义采集点，不在本方案范围。

`attempt` 与 `triggerSource` 原列在 B 类，评审指出根进程无从得知「第几次尝试」与「谁触发」，已移到 C 类。

## 附录 A 证据账

| 编号 | 结论 | 取数命令 / 出处 |
|---|---|---|
| A-1 | 窗口 `2026-12-09T05:24:31Z` 至 `2026-12-09T12:15:27.173Z` 内 start 106 条（L4 23 / L3 34 / L1 9 / L2 1 / sub 39） | `Get-Content .session/log/check/runs.jsonl \| %{ $_ \| ConvertFrom-Json } \| ?{ $_.kind -eq 'start' -and $_.at -le '2026-12-09T12:15:27.173Z' } \| Group-Object tier \| Select-Object Name,Count` |
| A-2 | 同窗口内相邻 start 间隔中位 18 秒；L4 23 条 `durMs` 合计 1,795,615 ms | 同 A-1 的窗口过滤后按 `atMs` 排序求相邻差值中位；L4 `end` 行 `durMs` 求和 |
| A-3 | 16 次失败、6 个指纹组、组内重复 10 次 | `end` 行筛 `exit != 0`，按 `outBytes+errBytes+exit` 分组；组明细：451/495/539、1723/1727、1994/2038/2081、1995、2125/2169/2213/2256/2299/2342、2561 |
| A-4 | 账本无输入指纹字段（查无记录） | `Select-String -Path .session/log/check/runs.jsonl -Pattern fingerprint,hash` → 0 行；正例自证 `-Pattern '"changed"'` 命中 28 行 |
| A-5 | 全绿且 `outBytes/errBytes` 相同的 end 行 16 条 | `end` 行筛 `exit=0` 后按 `outBytes+errBytes` 分组，取 `outBytes=3767` 组 |
| A-6 | 分组计时：`rule-eval` 53 文件 48.3 s、`src/observation-check` 14 文件 13.5 s、`src/docgen` 82 文件 9.1 s、`scripts/common` 49 文件 3.4 s、其余 3 文件 1.2 s | 按目录枚举测试文件，逐组 `Measure-Command { node --test --test-concurrency=8 <组内文件> }`；分组数据只用于定位，不相加（组间并发会让和大于全量 66.9 秒） |
| A-7 | 单次报告生成 3.3–3.4 秒，其中 87% 在 `fact-check` 的 `spawnSync` | `node --cpu-prof` 跑 `rule-report.mjs`，按 `hitCount` 聚合：`spawnSync ← runCommand@scripts/rule-eval/lib/fact-check.mjs:27 ← verifyFact@scripts/rule-eval/lib/fact-check.mjs:112` 占 1921/2204 采样 |
| A-8 | 并发 8/16/24 墙钟 66.9 / 49.0 / 43.0 秒；本机 32 逻辑核 63.8 GB | `foreach ($n in 8,16,24) { Measure-Command { node --test "--test-concurrency=$n" --test-reporter=dot "**/*.test.mjs" "**/*.test.ts" } }`；硬件 `Get-CimInstance Win32_ComputerSystem` |
| A-9 | 段 1（`check-all --skip-tests`）墙钟 9,156 ms | `$t = Measure-Command { node scripts/check-all.mjs --skip-tests 2>&1 \| Out-Null }; [int]$t.TotalMilliseconds` → `9156` |
| A-10 | 守卫组 6 个文件，并发 8 墙钟 1,639 ms；逐文件串行合计约 5.8 秒 | `Measure-Command { node --test --test-concurrency=8 --test-reporter=dot <6 个守卫> }` → `guard_group_ms=1639 exit=0` |
| A-11 | 长文件优先无收益：A 组 49.0 / 49.1 秒，B 组 48.9 / 49.2 秒；23 个 part 34.5 秒、其余 30 个 16.1 秒、全部 53 个 49.0 秒 | `node --test --test-concurrency=8 <按原序或 part 优先的文件列表>` 计时两次；拆分计时同法 |
| A-12 | `cmd=check:impact` 的 30 条 end 行带 `affected`：13 条为 0（43%）、0 条等于 `tests`、17 条介于两者之间。全档 end 行带 `affected` 的共 31 条（impact 30 + quick 1） | `Get-Content .session/log/check/runs.jsonl \| %{ $_ \| ConvertFrom-Json } \| ?{ $_.kind -eq 'end' -and $_.cmd -eq 'check:impact' -and $null -ne $_.affected }` 后分组；时点 2026-12-09T23:00Z |
| A-13 | G-1 阈值取 20,000 ms：同形样本（L3 / `check:impact` / `affected=0` / `exit=0`）13 条中 5 条超过 12,000，最大 18,046 | 同 A-12 过滤后取 `durMs` 的 P95；样本：13,131 / 18,046 / 17,577 / 17,305 / 17,737 |
| A-14 | 0.403 MB / 3,159 行解析耗时：Node 逐行 `JSON.parse` 37 ms；PowerShell 逐行 `ForEach-Object { $_ \| ConvertFrom-Json }` 379 ms | Node：`Measure-Command { node -e "const fs=require('fs');const t=fs.readFileSync('.session/log/check/runs.jsonl','utf8').split(String.fromCharCode(10));for(const l of t)if(l.trim())JSON.parse(l)" }`；PowerShell：`Measure-Command { Get-Content .session/log/check/runs.jsonl \| ForEach-Object { $_ \| ConvertFrom-Json } }`；外推按 92 / 940 ms/MB 线性，未做 50 MB 实测 |
