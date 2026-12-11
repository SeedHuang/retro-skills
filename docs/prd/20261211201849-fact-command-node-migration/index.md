# 事实核验命令从 PowerShell 迁移到 Node（PRD）

> **状态**：草案（待评审）
> **创建**：2026-12-11 20:18:49
> **来源**：用户原话「这些系统上都没有安装 powershell，都是他们机器自己的 terminal」「这次主要是将 psl 方案替换成 nodejs 的通用方案，并保证性能不降，功能不错」
> **适用范围**：仓库 `d:\Seed\retro-skills`、分支 `master`，对象是 9 条事实核验命令、三处执行器与 `output/` 下的计数口径
> **回答目标**：把 8 条 PowerShell 命令换成 Node 后，怎么保证三平台可跑、性能不降、判定不变松，且不把语义变更混进迁移
> **不适用**：check 的整体性能优化（已于 2026-12-11 完成）；`output/` 生成器本身（model + 算子 + docgen）的改造；全局 symlink 的死链清理
> **数字取数命令**：账本 `Get-Content .session/log/check/runs-*.jsonl | %{ $_ | ConvertFrom-Json }`；启动开销 `Measure-Command` 各循环 10 次；锚与断言计数 `Select-String`；平台验证 `docker run --rm -v "D:/Seed/retro-skills:/w" -w /w node:22-slim ...`
> **查无记录**：仓根 `agents` / `rules` 目录各 0 条；23 个分片测试对「事实为真」的断言 0 条（见 §1.6）
> **未授权不查**：不适用（未被要求不查）

**前置状态（不属于本 PRD 范围，只作为约束基线）**：check 的性能优化已于 2026-12-11 完成，全量从 134,098 ms 降到 69,518 / 71,863 ms，23 个 `rule-report` 分片从 91,804 ms 降到 25,198 ms。本 PRD 不重开性能问题，只要求迁移后不退回。

---

## 0 结论摘要（已裁 / 待裁）

| 编号 | 议题 | 裁定 | 前置 / 备注 |
|---|---|---|---|
| Q-1 | 迁移目标形态 | **已裁**：命令统一 `node scripts/common/tools/<用途>.mjs ...`；两个单一职责工具（`list-files` 管文件系统、`model-query` 管模块取数），不许合并成子命令式万能工具 | 8 条命令里 7 条是 PowerShell |
| Q-2 | 迁移后性能 | 已裁：不得退回。23 个分片 ≤ 30,000 ms、全量 ≤ 75,000 ms | 用户要求「性能不降」 |
| Q-3 | 迁移后功能 | 已裁：判定不变松、用例不减、不新增红 | 用户要求「功能不错」；「转绿」单列为 Q-8 |
| Q-4 | 改命令后时点记录怎么更新 | **已裁**：只重跑 `runs/fact-c06.json`，不重签 `keySignature` | `answers.json` 无签名字段；`keySignature` 不含 `fact.command` |
| Q-5 | 7 条 `win32` 专用用例怎么处理 | **已裁**：不改写，保留为已知 skip | 用户裁「其他系统先不验证，后面自己到 macOS 测」 |
| Q-6 | 批量会话还留不留 | **改判为待测**：不预设「必须给 node 加批处理」。先测单跑耗时，超阈值再补批处理 | node 启动 31.5 ms vs PowerShell 488 ms，差 15.5x（§1.8）；9 条单跑约 284 ms |
| Q-7 | 改动范围 | 已裁：只改「会被执行」的命令，「记录历史」的命令不改 | 见 §1.9 三层划分 |
| Q-8 | 锚指向哪里、声明值写几 | **已裁方向**：锚指向产品 `output/agents`、`output/rules`；声明值按实跑（当前 14 / 1，不再是 18） | 用户确认 `output/` 是项目产品，确定性生成后可 symlink 到全局；18 是含 4 条死链的链接数 |
| Q-9 | 迁移与语义变更能否混批 | **已裁：不能**。命令形态迁移（S1–S2）与锚路径/声明值变更（S3）分开，各自可回滚 | 混批后出问题分不清归因 |

一句话结论：这次做两件事——**换命令形态**（S1–S2）和**把锚校准到产品**（S3）。前者是迁移，后者是语义修正，必须分开验。

**验证范围（2026-12-11 裁）**：本机只对 Windows 做机判；Linux / macOS 不做本机验证，改由用户在 macOS 上按 §5.3 自测并回填。

## 1 事实基线

### 1.1 项目链路：`output/` 是产品，不是中间产物

`data/docgen/models/**`（model）+ `src/docgen/**`（算子）+ docgen 渲染 → `output/agents`、`output/rules`（以后加 `output/skills`）。链路确定性，每次生成结果一致，因此 `aas` 用 symlink 把 `output/` 下的内容挂到 `~/.trae-cn/` 供全局使用与本地调试。

这一点决定了本 PRD 的两条前提：

- `output/` 被 `.gitignore` 忽略不是缺陷：新克隆机器上跑 `npm run agents:generate` / `npm run rules:generate` 即可复现同样结果，事实核验必须排在生成之后。
- 锚指向 `output/` 是正确对象，因为它就是被 symlink 出去、真正被使用的那份。

### 1.2 现状：命令是 PowerShell 方言

| 项 | 值 | 取数方式 |
|---|---|---|
| `answers.json` 的命令锚 | 8 条，其中 7 条 PowerShell、1 条 `node -e` | 两个文件的 `anchor` |
| `questions.json` 的 `fact.command` | 1 条，PowerShell 形态 | `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json` |
| 命令总数 | **9 条，其中 8 条 PowerShell** | 上两行相加 |
| 执行器 | **3 处** | 见 §1.3 |
| 硬编码 `spawnSync('powershell')` | 2 处 | `Select-String -Path scripts/rule-eval/lib/fact-check.mjs -Pattern "spawnSync\('powershell'"` → `:35`、`:187` |
| 第三处执行器（静态扫描抓不到） | 1 处 | `rule-questions.mjs:219` 先按 `process.platform` 选 `file`，不出现字面量 `spawnSync('powershell'` |

命令形态高度单一，全部是「列文件 / 数文件 / 按文件名过滤」：

```powershell
Get-ChildItem -Path rules -Filter *.md -File -Recurse -Name
Get-ChildItem -Directory skills | Measure-Object | Select-Object -ExpandProperty Count
Get-ChildItem -Path agents -File | Measure-Object | Select-Object -ExpandProperty Count
```

### 1.3 三处执行器

| # | 位置 | Windows | 非 Windows |
|---|---|---|---|
| 1 | `fact-check.mjs:35` 单跑 | `spawnSync('powershell', ['-NoProfile','-Command',cmd])` | 同样，ENOENT |
| 2 | `fact-check.mjs:187` 批量 | 同上 | 同上，然后回退到 1，仍 ENOENT |
| 3 | `rule-questions.mjs:219` | `powershell -NoProfile -Command` | **`sh -c`**，用 `sh` 跑 PowerShell 语法，必然失败 |

第 3 处最隐蔽：代码里有 `process.platform` 判断，容易被误认为已处理跨平台。

### 1.4 非 Windows 上全失败（含一次性实测）

- `fact-check.mjs:35` 与 `:187`：`spawnSync('powershell')` 在 Linux/macOS 返回 ENOENT，事实门全红。
- `rule-questions.mjs:219`：非 Windows 走 `sh -c`，命令是 PowerShell 语法，报语法错误而非 ENOENT，更难定位。

**一次性实测（2026-12-11，`node:22-slim` 容器挂载全仓）**：`process.platform=linux`、容器内无 `powershell` / `pwsh`；8 条命令锚红 8 / 8；`fact-check.test.mjs` 23 条中 16 过、7 条 `win32` skip、0 失败。该结果只作基线记录，后续平台验证交用户自测。

### 1.5 基线是红的：锚还停在 `output/` 搬迁前的位置

同一探针在 Windows 上跑同样 8 条锚：**绿 1 / 红 7**。直接调 `factGate` 的结果：

| 数据集 | 必需用例 | 结果 |
|---|---|---|
| `evals/common` | 5 | 全红（5 / 5） |
| `jsons/evidence-before-conclusion/eval` | 8 | 红 6 / 8 |

原因不是平台：

| 事实 | 值 | 取数方式 |
|---|---|---|
| 仓根是否还有 `agents` / `rules` | 各 **0** 条 | `Get-ChildItem -Force` |
| 历史上是否跟踪过 | `agents` 42 个提交、`rules` 63 个提交 | `git rev-list --all --count -- <dir>` |
| 现在产品在哪 | `output/agents` 14 个 `.md`、`output/rules` 1 个 `.md` | `Get-ChildItem ... -Filter *.md -File -Recurse` |
| 全局链接数 | `~/.trae-cn/agents` 18 条，其中 **4 条死链** | `Get-ChildItem -Force` + 目标存在性判定 |
| 声明值 | 18 | `answers.json` 的 `declared` |

时间线：2026-11-17 签数据时锚是对的（`agents/` 在仓根、18 张卡）；11-23 `faa5790b`、11-28 `d049a74f` 删冗余角色卡；11-28 `3c7b252a` 把 layout 挪到 `output/`；12-04 `59ad2abf` 只对齐了 rules 引用，没回改命令锚。

18 这个数今天仍然"对得上"全局目录，但它数的是链接数——含 4 条指向已删除卡片的死链，真实卡片是 14。

### 1.6 为什么红了 13 天没人发现

`npm run check` 里的 `node --test **/*.test.mjs` 会跑到 23 个 `rule-report-part*.test.mjs`，其中 53 处使用 `fullFixture()`——把**真实的** `evidence-before-conclusion` 数据整份复制到 `mkdtempSync` 临时目录再跑（`rule-report-support.mjs:156`，仅复制 `output/rules`，不复制 `output/agents`）。

也就是说事实门确实跑到了真实锚，也红了；但 23 个分片里对「事实为真」的断言是 **0 条**，报告正文写了"事实为真未过"也无人读。链路是：跑 → 红 → 记一句 → 测试仍绿。

口径修正：PRD 早前写的「9 条命令每次 check 都跑」不准确。它们只在**生成规则报告**时执行（`npm run rules:report`），以及在测试里经 `fullFixture` 执行；`npm run check` 的两千多个用例只是把这些测试也带上。

### 1.7 性能基线

| 项 | 值 | 取数方式 |
|---|---|---|
| 全量（迁移前基线） | 69,518 / 71,863 ms | 账本 `tier=L4`、`parent` 为空的 end 行 |
| 23 个分片（迁移前基线） | 25,198 / 24,643 ms | 只传 `rule-report-part*.test.mjs` 计时 |
| 批量会话贡献 | 分片从 91,804 → 25,198 ms | 对比 2026-12-11 改造前后 |

### 1.8 启动开销实测：Node 便宜 15.5 倍

| 项 | 单次耗时 | 取数方式 |
|---|---|---|
| `powershell -NoProfile -Command 1` | 488 ms | `Measure-Command` 循环 10 次取均值 |
| `node -e 1` | 31.5 ms | 同上 |
| node 读一次目录 | 30.8 ms | 同上 |

推论：9 条命令全单跑约 284 ms；同样命令走 PowerShell 约 4.4 s。**「必须给 node 加批处理」这个前提不成立**——批处理当年是为了摊掉 PowerShell 的 488 ms 空启动，node 没有这个负担。

### 1.9 改动范围：只改「会被执行」的命令

全仓 PowerShell 命令共 **851 处**，绝大多数是历史记录。判据是「这条命令会不会被执行」：

| 层 | 位置 | 处数 | 会不会被执行 | 处置 |
|---|---|---|---|---|
| 自动执行 | `answers.json` 8 条 + `questions.json` 1 条 + 三处执行器 | **11** | 会，生成规则报告与规则评测时跑 | **必须改** |
| agent 会照抄 | `skills/agent-modeling/SKILL.md:44`、`skills/reviewing-check-usage/SKILL.md:27`、`docs/guide/checks/README.md:19` | **3** | 会，agent 读文档后复制执行 | **应该改** |
| 历史记录 | `docs/superpowers/` 727、`docs/prd/` 95、`docs/research/` 25 | **847** | 不会，`check-all` 不执行 markdown 代码块 | **不改**，改了就是篡改时点记录 |

本次改动面 = 11 + 3 = **14 处命令**，外加 1 处隐患（见 §1.10）。

`docs/superpowers` 那 727 处不改的理由：spec 和 plan 记录的是「某一天用什么命令验的、输出是什么」。改成 Node 命令，这条记录就变成假的。历史命令在新环境跑不了，正确做法是在新文档里写新命令并注明替代关系。

### 1.10 一处隐患：`shell: true`

`fact-check.mjs:36` 对非 PowerShell 形态的命令用 `spawnSync(command, { shell: true })`。Windows 下用 `cmd.exe`，Linux 下用 `/bin/sh`，引号转义规则不同。`node -e "..."` 这类命令可能在一侧能跑、另一侧报错。

## 2 目标与约束

**目标一：换命令形态（迁移）**

同一套命令在三个系统上跑出同样的结论，且不依赖安装 PowerShell。

**目标二：把锚校准到产品（语义修正）**

锚从 `agents/`、`rules/` 改到 `output/agents`、`output/rules`，声明值从 18 改到实跑值，`fullFixture()` 补复制 `output/agents`。

**约束一：性能不降**

- 23 个 `rule-report` 分片 ≤ 30,000 ms（迁移前 25,198 ms）。
- 全量 ≤ 75,000 ms（迁移前 71,863 ms）。
- 不靠提高并发或加内存达成；默认并发保持 8。

**约束二：功能不错**

- 判定不变松：迁移前后 `factGate` 的红集合不得扩大。
- 用例数不减：≥ 1783。
- 每条命令的输出首行等于 `declared` / `fact.value`。

**非目标**

- 不改 check 的整体性能策略（已完成）。
- 不删除测试用例。
- 不改 `outputMatches` / `outputHasNumber` / `factGate` 的通过条件。
- 不支持「用户自行安装 pwsh」。
- 不清理 `~/.trae-cn/agents` 里那 4 条死链（属 aas 同步策略，另议）。

## 3 技术方案

### 3.1 两个单一职责工具

- `scripts/common/tools/list-files.mjs`：列文件 / 计数 / 按扩展名或基名过滤 / 递归开关。
- `scripts/common/tools/model-query.mjs`：取模型数据，替代现有那条 `node -e "import(...)"`。

9 条命令统一改成 `node scripts/common/tools/<用途>.mjs ...`。

**扩展性约束**：两个工具都不许长成万能脚本。新用途就新增第三个工具，不给 `list-files` 加 `--json`、`--field` 这类参数。

**为什么不用 `node -e`**：一行里写递归遍历与过滤，答案数据不可读；引号转义在三种 shell 下不一致。

### 3.2 批处理：先测后定，不预设

不采用「必须给 node 实现等价批处理」这个前提，改为：

1. S2 完成后，先按单跑跑 23 个分片计时。
2. ≤ 30,000 ms：不加批处理，`runCommandsBatch` 保持只服务 PowerShell 形态。
3. > 30,000 ms：再给 node 形态补批处理，并重跑计时。

依据 §1.8：9 条单跑约 284 ms，理论上有充足余量；但分片里实际执行次数未测，所以不下结论。

### 3.3 锚的新口径

| 锚 | 旧 | 新 | 依据 |
|---|---|---|---|
| agent 卡片数 | `Get-ChildItem -Path agents -Filter *.md -File -Recurse \| Measure-Object ...` → 18 | `node scripts/common/tools/list-files.mjs output/agents --ext .md --recurse --count` → 14 | `output/agents` 是产品，14 是实跑值 |
| 规则文档数 | `Get-ChildItem -Path rules -Filter *.md -File -Recurse -Name` → `evidence-before-conclusion.md` | `node scripts/common/tools/list-files.mjs output/rules --ext .md --recurse --name` | `output/rules` 是产品 |
| skills 目录数 | `Get-ChildItem -Directory skills \| Measure-Object ...` → 16 | `node scripts/common/tools/list-files.mjs skills --dirs --count` | `skills/` 在仓根，不变 |

**生成前置**：`output/` 不在版本库，事实核验前必须先跑 `npm run agents:generate` 与 `npm run rules:generate`。这条写进验收 V-14。

**测试夹具**：`fullFixture()` 需补复制 `output/agents`；否则测试临时目录里没有产品目录，锚仍红。

### 3.4 不采用：要求安装 PowerShell 7

`POWERSHELL_BIN` 按平台选 `powershell` / `pwsh`，约 6 行。不采用：目标环境没有 PowerShell，等于把依赖转嫁给使用者。

## 4 落地顺序（三步，各自可回滚）

| 步 | 内容 | 出口判据 | 回滚 | 性质 |
|---|---|---|---|---|
| S1 | 只新增两个工具，**不改数据、不改执行器** | 用新工具复现 9 条命令在 Windows 上的输出，与旧 PowerShell 命令逐字比对；能对上的条数记账 | 删两个文件，零影响 | 纯增量 |
| S2 | 执行器支持 node 形态：三处合并成一份；**保留** PowerShell 分支 | 9 条命令能跑；23 个分片计时 ≤ 30,000 ms；硬编码 `powershell` 只剩执行器内 1 处 | 还原 `fact-check.mjs`、`rule-questions.mjs` | 迁移 |
| S3 | 改数据与夹具：锚路径、声明值、`fullFixture` 补复制 `output/agents` | `factGate` 两个数据集 `ok === true`；`node --test scripts/rule-eval/lib/*.test.mjs` 全绿 | 还原三个 JSON 与 `rule-report-support.mjs` | 语义变更 |
| S4 | 改三处文档代码块 | 文档命令与实际命令一致，`④ markdown` 通过 | 还原三个 md | 收尾 |
| S5 | 重跑 `fact-c06`，更新 `runs/fact-c06.json` | `command` / `actual` / `match` 与新命令一致；`keySignature` 未被改写 | 还原 `runs/fact-c06.json` | 收尾 |

**为什么 S1 必须在最前**：它先把「Node 能不能算出同样的结果」验完。如果 S1 的输出对不上，后面所有验收都是错的。

**为什么 S3 必须单列**：改锚路径与声明值会改变「事实」的内容。混进 S2，一旦转绿或转红，分不清是形态换了还是口径改了。

**S1 的一个已知边界**：当前 7 条锚的目标目录不存在，S1 只能对得上 `skills` 那 1 条与 `fact-c06` 那 1 条。其余 7 条要等 S3 把路径改到 `output/` 之后才能验。S1 的出口因此写成「能对上的条数记账」，不写成「9 条全对」。

## 5 功能与验收（可机判）

### 5.1 功能映射

| # | 功能 | 验收项 | 步骤 |
|---|---|---|---|
| 1 | 新工具与旧命令结论一致 | V-1 | S1 |
| 2 | 执行器一份，node 形态可跑 | V-11 | S2 |
| 3 | 分片性能不退回 | V-4 | S2 |
| 4 | 全量性能不退回 | V-5 | S2 |
| 5 | 带引号命令能解析 | V-10 | S2 |
| 6 | 数据层无 PowerShell | V-2 | S3 |
| 7 | 每条命令输出首行 = 声明值 | V-3 | S3 |
| 8 | 判定不变松（红集合不扩大） | V-7 | S3 |
| 9 | 锚转绿 | V-13 | S3 |
| 10 | 用例数不减 | V-8 | S3 |
| 11 | 生成前置可跑 | V-14 | S3 |
| 12 | Windows 机判 + macOS 自测清单 | V-6 | S4 |
| 13 | 文档命令与实际一致 | V-12 | S4 |
| 14 | 时点记录与新命令一致 | V-9 | S5 |

### 5.2 验收判据

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | 新工具输出与旧命令逐字相同 | 对当前能跑通的命令（`skills` 计数、`fact-c06`）分别用旧命令与新命令执行，`Compare-Object` 差异为空；其余条数记为「待 S3 后验」 |
| V-2 | 数据层无 PowerShell 命令 | 遍历两个 `answers.json` 的 `anchor`、`numbersCommand` 与 `questions.json` 的 `fact.command`，断言 PowerShell 形态条数 = 0（迁移前 8 条） |
| V-3 | 每条命令输出首行 = `declared` / `fact.value` | 先跑 `npm run agents:generate` 与 `npm run rules:generate`，再逐条执行比对；不等即失败，不许改声明值来迁就 |
| V-4 | 23 个分片 ≤ 30,000 ms | 先断言分片数 = 23；按默认并发跑，两次取中位；**先按不批处理测**，超阈值才进 §3.2 第 3 步 |
| V-5 | 全量 ≤ 75,000 ms 且 `exit=0` | 连跑两次，取 `tier=L4`、`parent` 为空、`exit=0` 的 end 行中位 |
| V-6 | Windows 机判通过并产出 macOS 清单 | Windows 跑 `node --test "scripts/rule-eval/lib/*.test.mjs"`：`exit=0`、`pass ≥ 105`、skip 只能是已知 7 条；同时产出 §5.3 清单 |
| V-7 | 判定不变松 | 迁移前后各跑一次 `factGate`（两个数据集），bad 集合做差，新增项必须为空。基线红集合：`evals/common` 5 条、`jsons/.../eval` 6 条 |
| V-8 | 用例数 ≥ 1783 | 账本 `testsN`；为 null 判失败，不许用 `# tests N` 回退 |
| V-9 | 时点记录与新命令一致 | `runs/fact-c06.json` 的 `command` 等于 `questions.json` 当前命令；`actual` 等于实跑首行；`keySignature.signedAt` 仍是 `2026-11-17`、`signer` 仍是 `user` |
| V-10 | 带引号命令能解析 | Windows 实跑一条含双引号的命令并记首行；macOS 侧列入 §5.3 第 5 条 |
| V-11 | 执行器只有一份 | `Select-String -Path scripts -Recurse -Pattern "spawnSync\('powershell'\|\['-NoProfile',\s*'-Command'\|'sh',\s*\['-c'"` 命中只出现在一个函数内；两处调用方都调它 |
| V-12 | 文档命令与实际一致 | 三处文档代码块里的命令逐条实跑，输出首行与文档说明一致；`④ markdown 检查通过` |
| V-13 | 锚转绿 | 生成 `output/` 后跑 `factGate`：`evals/common` 与 `jsons/.../eval` 两个数据集 `ok === true`，bad 为空 |
| V-14 | 生成前置可跑 | 在只含 git 追踪文件的临时目录里依次跑 `npm run agents:generate`、`npm run rules:generate`，再跑 V-3；两步都 `exit=0` |

### 5.3 macOS 自测清单（交用户执行，不在本 PRD 机判）

| # | 命令 | 通过判据 |
|---|---|---|
| 1 | `node --version` | ≥ 22 |
| 2 | `node -e "console.log(process.platform)"` | 输出 `darwin` |
| 3 | `node --test scripts/rule-eval/lib/fact-check.test.mjs` | `fail 0`；skip 恰为 7 条（超出即失败） |
| 4 | `npm run agents:generate`、`npm run rules:generate`，再逐条跑 S3 改后的 9 条命令 | 每条输出首行 = `declared` / `fact.value` |
| 5 | 取一条含双引号的命令（如 `node -e "..."`）原样执行 | 正常输出，无引号解析错误 |
| 6 | 跑 `rule-report` 的真实数据事实门 | `evals/common` 与 `jsons/.../eval` 均为 `ok === true` |

回填方式：把 6 条结果写进本节下方，V-6 的 macOS 部分才算闭合。

## 6 风险与对策

| 风险 | 触发场景 | 对策 |
|---|---|---|
| **把语义变更当成迁移** | 改锚路径/声明值和换命令形态同批做，转红或转绿分不清归因 | Q-9：S3 单列；V-7 用「红集合不扩大」判迁移，V-13 单独判转绿 |
| **`fullFixture` 不复制 `output/agents`** | 锚改对后，测试临时目录里仍没有产品目录 | S3 内补复制，V-13 在测试路径下也验一次 |
| **`output/` 未生成就跑核验** | 新克隆机器上直接跑 `factGate`，产品目录不存在 | V-14 固定「先生成、后核验」的顺序 |
| 批量会话空转 | node 形态不在 `PS_CMD` 正则内，全走单跑 | 先按 V-4 测；实测 31.5 ms/次，9 条约 284 ms，预期不超阈值；超了再补批处理 |
| **`rule-questions.mjs:219` 被漏改** | 它用 `process.platform` 选 `sh -c`，静态扫描抓不到 `spawnSync('powershell'` | 三处执行器合并成一份；V-11 验证只剩一份 |
| `shell: true` 引号规则差异 | 带双引号命令在 `cmd.exe` 与 `/bin/sh` 下解析不同 | V-10 实跑一条；不一致就改成直接传 argv，去掉 `shell: true` |
| 输出格式差异 | `Get-ChildItem -Name` 与 Node 遍历的路径分隔符不同 | 新工具统一输出 POSIX 分隔符；V-1 逐字比对会暴露 |
| 排序差异 | `Get-ChildItem` 与 `readdirSync` 排序规则不同 | 新工具显式排序；V-1 逐字比对会暴露 |
| 递归/非递归错配 | 现有命令有的带 `-Recurse` 有的不带 | S3 逐条对应；V-1 逐字比对；`output/rules` 只有 1 个 md，目录一变就错 |
| 声明值被迁就 | 为让命令"跑过"而改 `declared` | V-3 明令：不等即失败，不许改声明值迁就 |
| 7 条 `win32` 用例在 macOS 未验 | Q-5 已裁为不改写 | §5.3 第 3 条断言 skip 数 = 7，超出即失败 |
| 工具退化成万能脚本 | 以后给 `list-files` 加 `--json`、`--field` | §3.1 扩展性约束：新用途新增工具 |
| 时点记录被覆盖 | 重跑 `runs/fact-c06.json` 会盖掉 2026-11-17 的原始记录 | 重跑前复制一份 `fact-c06.json.bak` |

## 7 已裁结论与遗留

**已裁**

| 编号 | 结论 | 出处 |
|---|---|---|
| Q-2 | 性能不得退回 | 用户原话「保证性能不降」 |
| Q-3 | 功能不得退化 | 用户原话「功能不错」 |
| Q-5 | 7 条 `win32` 用例不改写 | 用户原话「其他系统先不验证，后面自己到 macOS 测」 |
| Q-8 | 锚指向 `output/`，声明值按实跑 | 用户原话「output 就是我们这个项目的产出」 |
| Q-9 | 迁移与语义变更分批 | 本 PRD §4 |
| — | 不采用「要求装 pwsh」 | 用户原话「这些系统上都没有安装 powershell」 |
| — | 不采用「必须给 node 加批处理」 | §1.8 实测 15.5x，改为先测后定 |

**遗留待确认**

1. `runs/fact-c06.json` 重跑会覆盖 2026-11-17 的原始记录，是否需要另存一份留档。
2. `~/.trae-cn/agents` 的 4 条死链（`detective-observer`、`respondent-architect`、`respondent-dev`、`speaker`）由谁清理：aas 同步补「删源即删链」，还是手工清理一次。不属本 PRD 范围。
3. macOS 自测的 6 条结果需用户回填到 §5.3；回填前 V-6 只认 Windows 部分。
4. 声明值从 18 改到 14 会让 2026-11-17 那份时点记录与新口径不一致。是否在 `runs/fact-c06.json` 之外另记一份说明，待定。

## 附录 A 预先设计的 demo 代码与模板（参考）

不适用（本 PRD 不含预先设计的 demo 代码）。

## 附录 B 证据索引

| 编号 | 结论 | 出处 |
|---|---|---|
| A-1 | `answers.json` 8 条命令里 7 条 PowerShell | 两个文件的 `anchor` |
| A-2 | 2 处硬编码 `spawnSync('powershell')` | `fact-check.mjs:35`、`:187` |
| A-3 | `isPowerShellForm` 排除 `node` 开头命令 | `fact-check.mjs:28` |
| A-4 | 迁移前分片 25,198 / 24,643 ms | 只传 `rule-report-part*.test.mjs` 计时 |
| A-5 | 7 条 `win32` 专用用例 | `fact-check.test.mjs:156、349、370、391、456、485、502` |
| A-6 | 第三处执行器用 `sh -c` 跑 PowerShell 语法 | `rule-questions.mjs:219` |
| A-7 | `questions.json` 有 1 条 PowerShell 命令 | `.../understanding/questions.json` 的 `fact.command` |
| A-8 | 全仓 851 处 PowerShell，其中执行 11、文档 3、历史 847 | `Get-ChildItem -Recurse -Filter *.md` + `Select-String` 按目录分组 |
| A-9 | `shell: true` 在两侧用不同 shell | `fact-check.mjs:36` |
| A-10 | node 启动 31.5 ms、PowerShell 488 ms，差 15.5x | `Measure-Command` 各循环 10 次 |
| A-11 | Windows 上 8 条锚绿 1 / 红 7 | 探针调 `runCommand` 逐条比对 `declared` |
| A-12 | `factGate` 基线：5/5 红、6/8 红 | 直接调 `factGate(REPO, cases, answers)` |
| A-13 | 23 个分片对「事实为真」断言 0 条 | `Select-String -Path rule-report-part*.test.mjs -Pattern '事实为真'` |
| A-14 | `fullFixture` 只复制 `output/rules`，不复制 `output/agents` | `rule-report-support.mjs:156-174` |
| A-15 | 仓根无 `agents` / `rules`，产品在 `output/` | `Get-ChildItem -Force` + `src/layout.ts:18,21` |
| A-16 | Linux 容器内 8 条锚红 8/8、测试 16 过 7 skip | `node:22-slim` 容器挂载全仓实测 |
