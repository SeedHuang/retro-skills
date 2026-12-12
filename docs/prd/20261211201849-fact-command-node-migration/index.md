# 事实核验命令从 PowerShell 迁移到 Node（PRD）

> **状态**：已定稿
> **定稿**：2026-12-11（用户确认，designing-testcase-first 代签）
> **创建**：2026-12-11 20:18:49
> **来源**：用户原话「这些系统上都没有安装 powershell，都是他们机器自己的 terminal」「这次主要是将 psl 方案替换成 nodejs 的通用方案，并保证性能不降，功能不错」
> **适用范围**：仓库 `d:\Seed\retro-skills`、分支 `master`，对象是 9 条事实核验命令、三处执行器、`output/` 下的计数口径与三个测试夹具
> **回答目标**：把 9 条 PowerShell 命令换成 Node 后，怎么保证三平台可跑、性能不降、判定不变松，且不把语义变更混进迁移
> **不适用**：check 的整体性能优化（已于 2026-12-11 完成）；`output/` 生成器（model + 算子 + docgen）本身的改造；全局 symlink 的死链清理
> **数字取数命令**：账本 `Get-Content .session/log/check/runs-*.jsonl | %{ $_ | ConvertFrom-Json }`；启动开销 `Measure-Command` 各循环 10 次；锚与断言计数 `Select-String`；平台验证 `docker run --rm -v "D:/Seed/retro-skills:/w" -w /w node:22-slim ...`
> **查无记录**：仓根 `agents` / `rules` 目录各 0 条；23 个分片测试对「事实为真」的断言 0 条（见 §2.5）
> **未授权不查**：不适用（未被要求不查）

**前置状态（不属于本 PRD 范围，只作为约束基线）**：check 的性能优化已于 2026-12-11 完成，全量从 134,098 ms 降到 69,518 / 71,863 ms，23 个 `rule-report` 分片从 91,804 ms 降到 25,198 ms。本 PRD 不重开性能问题，只要求迁移后不退回。

---

## 0 结论摘要（已裁 / 待裁）

| 编号 | 议题 | 裁定 | 前置 / 备注 |
|---|---|---|---|
| Q-1 | 迁移目标形态 | **已裁**：命令统一 `node scripts/common/tools/<用途>.mjs ...`；两个单一职责工具，不许合并成子命令式万能工具 | 10 条被执行命令里 9 条是 PowerShell（§2.2） |
| Q-2 | 迁移后性能 | 已裁：不得退回。23 个分片与全量均 ≤ 迁移前同机中位 × 1.10（27,718 / 79,049 ms） | 用户要求「性能不降」；绝对阈值 75,000 的余量只有 4.4%，小于同机抖动 |
| Q-3 | 迁移后功能 | 已裁：判定不变松、用例不减、不新增红 | 用户要求「功能不错」；「转绿」单列为 Q-8 |
| Q-4 | 改命令后时点记录怎么更新 | **已裁**：只重跑 `runs/fact-c06.json`，不重签 `keySignature` | `answers.json` 无签名字段；`keySignature` 不含 `fact.command` |
| Q-5 | 7 条 `win32` 专用用例怎么处理 | **已裁**：不改写，保留为已知 skip | 用户裁「其他系统先不验证，后面自己到 macOS 测」 |
| Q-6 | 批量会话还留不留 | **改判为待测**：不预设「必须给 node 加批处理」，先测单跑耗时，超阈值再补 | node 31.5 ms vs PowerShell 488 ms，差 15.5x（§2.7） |
| Q-7 | 改动范围 | 已裁：只改「会被执行」的命令，「记录历史」的命令不改 | 见 §2.8 |
| Q-8 | 锚指向哪里、声明值写几 | **已裁方向**：锚指向产品 `output/agents`、`output/rules`；声明值按实跑（当前 14 / 1，不再是 18） | 用户确认 `output/` 是产品；18 是含 4 条死链的链接数 |
| Q-9 | 迁移与语义变更能否混批 | **已裁：不能**。形态迁移（M1–M4）与锚校准（M5）分开，各自可回滚 | 混批后出问题分不清归因 |

一句话结论：这次做两件事——**换命令形态**（M1–M4）和**把锚校准到产品**（M5）。前者是迁移，后者是语义修正，必须分开验。

**验证范围（2026-12-11 裁）**：本机只对 Windows 做机判；Linux / macOS 不做本机验证，改由用户在 macOS 上按 §13 自测并回填。

## 1 目标与约束

**目标一：换命令形态（迁移）**

同一套命令在三个系统上跑出同样的结论，且不依赖安装 PowerShell。

**目标二：把锚校准到产品（语义修正）**

锚从 `agents/`、`rules/` 改到 `output/agents`、`output/rules`，声明值从 18 改到实跑值，`fullFixture()` 补复制 `output/agents`。

**约束一：性能不降**

- 23 个 `rule-report` 分片 ≤ 迁移前同机中位 × 1.10（基线 25,198 ms → 27,718 ms）。
- 全量 ≤ 迁移前同机中位 × 1.10（基线 71,863 ms → 79,049 ms）。
- 两项都连跑 3 次取中位；n=2 的中位等于均值，不采用。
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
- 不批量修改 `questions.json` 里 65 处 `rules/evidence-before-conclusion.md:行号` 形式的引用锚（属引用口径修正，另议，见 §15 遗留 4）。

## 2 事实基线

### 2.1 项目链路：`output/` 是产品，不是中间产物

`data/docgen/models/**`（model）+ `src/docgen/**`（算子）+ docgen 渲染 → `output/agents`、`output/rules`（以后加 `output/skills`）。链路确定性，每次生成结果一致，因此 `aas` 用 symlink 把 `output/` 下的内容挂到 `~/.trae-cn/` 供全局使用与本地调试。

两条前提由此而来：

- `output/` 被 `.gitignore` 忽略不是缺陷：新克隆机器上跑 `npm run agents:generate` / `npm run rules:generate` 即可复现，事实核验必须排在生成之后。
- 锚指向 `output/` 是正确对象，因为它就是被 symlink 出去、真正被使用的那份。

### 2.2 命令与执行器现状

| 项 | 值 | 取数方式 |
|---|---|---|
| `answers.json` 的命令锚 | 8 条，其中 7 条 PowerShell、1 条 `node -e` | 两个文件的 `anchor` |
| `questions.json` 的 `fact.command` | 1 条，PowerShell 形态 | `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json` |
| 被执行命令总数 | **10 条，其中 9 条 PowerShell、1 条 node** | 8 个 anchor + W8 的 `numberCommand` + `questions.json` 的 `fact.command`；W5 的 `numberCommand` 与它的 anchor 同串，去重后不另计 |
| 字段名陷阱 | 数据里的实名是 `numberCommand`，全文没有 `numbersCommand` | 两个 `answers.json` 检索 `numbersCommand` 命中 0、`numberCommand` 命中 7；`fact-check.mjs:295` 两者都收，但数据只用了前者 |
| 硬编码 `spawnSync('powershell')` | 2 处（`fact-check.mjs:35`、`:187`） | `Select-String -Path scripts/rule-eval/lib/fact-check.mjs -Pattern "spawnSync\('powershell'"` |
| 第三处执行器（静态扫描抓不到） | `rule-questions.mjs:219`，按 `process.platform` 选 `file` | 不含字面量 `spawnSync('powershell'` |

| # | 位置 | Windows | 非 Windows |
|---|---|---|---|
| 1 | `fact-check.mjs:35` 单跑 | `spawnSync('powershell', ['-NoProfile','-Command',cmd])` | 同样，ENOENT |
| 2 | `fact-check.mjs:187` 批量 | 同上 | 同上，回退到 1 仍 ENOENT |
| 3 | `rule-questions.mjs:219` | `powershell -NoProfile -Command` | **`sh -c`**，用 `sh` 跑 PowerShell 语法，必然失败 |

命令形态高度单一，全部是「列文件 / 数文件 / 按文件名过滤」：

```powershell
Get-ChildItem -Path rules -Filter *.md -File -Recurse -Name
Get-ChildItem -Directory skills | Measure-Object | Select-Object -ExpandProperty Count
Get-ChildItem -Path agents -File | Measure-Object | Select-Object -ExpandProperty Count
```

### 2.3 三平台现状

- `fact-check.mjs:35` 与 `:187`：`spawnSync('powershell')` 在 Linux/macOS 返回 ENOENT，事实门全红。
- `rule-questions.mjs:219`：非 Windows 走 `sh -c`，报语法错误而非 ENOENT，更难定位。

**一次性实测（2026-12-11，`node:22-slim` 容器挂载全仓）**：`process.platform=linux`、容器内无 `powershell` / `pwsh`；8 条命令锚红 8 / 8；`fact-check.test.mjs` 23 条中 16 过、7 条 `win32` skip、0 失败。该结果只作基线记录，后续平台验证交用户自测。

| 事实 | 值 |
|---|---|
| 数 `skills` 目录（Windows PowerShell / Windows node / Linux node） | 16 / 16 / 16 |
| `listSeats()`（Windows / Linux） | 14 / 14 |

### 2.4 基线是红的：锚还停在 `output/` 搬迁前的位置

Windows 上同样 8 条锚：**绿 1 / 红 7**。直接调 `factGate`：

| 数据集 | 必需用例 | 结果 | 红的用例 id |
|---|---|---|---|
| `evals/common` | 5 | 全红（5 / 5） | W2、W6、W9、W10、W11 |
| `jsons/evidence-before-conclusion/eval` | 8 | 红 6 / 8 | W1、W4、W5、W7、W8、W12 |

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

### 2.5 为什么红了 13 天没人发现

`npm run check` 里的 `node --test **/*.test.mjs` 会跑到 23 个 `rule-report-part*.test.mjs`，其中 53 处使用 `fullFixture()`——把**真实的** `evidence-before-conclusion` 数据整份复制到 `mkdtempSync` 临时目录再跑（`rule-report-support.mjs:156`，只复制 `output/rules`，不复制 `output/agents`）。

也就是说事实门确实跑到了真实锚，也红了；但 23 个分片里对「事实为真」的断言是 **0 条**，报告正文写了"事实为真未过"也无人读。链路是：跑 → 红 → 记一句 → 测试仍绿。

口径修正：早前写的「9 条命令每次 check 都跑」两处都不准确——不是 9 条（是 10 条），也不是每次 `check`（只在**生成规则报告**时执行，即 `npm run rules:report`，以及在测试里经 `fullFixture` 执行）。

### 2.6 性能基线

| 项 | 值 | 取数方式 |
|---|---|---|
| 全量（迁移前基线） | 69,518 / 71,863 ms | 账本 `tier=L4`、`parent` 为空的 end 行 |
| 23 个分片（迁移前基线） | 25,198 / 24,643 ms | 只传 `rule-report-part*.test.mjs` 计时 |
| 批量会话贡献 | 分片从 91,804 → 25,198 ms | 对比 2026-12-11 改造前后 |

### 2.7 启动开销实测：Node 便宜 15.5 倍

| 项 | 单次耗时 | 取数方式 |
|---|---|---|
| `powershell -NoProfile -Command 1` | 488 ms | `Measure-Command` 循环 10 次取均值 |
| `node -e 1` | 31.5 ms | 同上 |
| node 读一次目录 | 30.8 ms | 同上 |

推论：10 条命令全单跑约 315 ms；同样命令走 PowerShell 约 4.9 s。「必须给 node 加批处理」这个前提不成立——批处理当年是为了摊掉 PowerShell 的 488 ms 空启动。

### 2.8 改动范围：只改「会被执行」的命令

全仓 PowerShell 写法绝大多数是历史记录；逐目录能复算的只有 `docs/superpowers` 727、`docs/prd` 95、`docs/research` 25 三项。全仓总量的口径混杂（命令、代码块语言标签、示例文本混在一起），本 PRD 不用总量做判据。判据是「这条命令会不会被执行」：

| 层 | 位置 | 处数 | 会不会被执行 | 处置 |
|---|---|---|---|---|
| 自动执行（数据） | 8 个 anchor + W8 的 `numberCommand` + `questions.json` 的 `fact.command` | **10 条命令** | 会，生成规则报告与规则评测时跑 | **必须改** |
| 自动执行（执行器） | `fact-check.mjs:35`、`:187`、`rule-questions.mjs:219` | **3 处代码** | 会，所有命令都经它们 | **必须合并成一份** |
| agent 会照抄 | `skills/agent-modeling/SKILL.md:44`、`skills/reviewing-check-usage/SKILL.md:27`、`docs/guide/checks/README.md:19` | **3 处围栏** | 会，agent 读文档后照抄 | **应该改**：只改围栏语言标签，块内已是 node/npx 命令（§10） |
| 历史记录 | `docs/superpowers/` 727、`docs/prd/` 95、`docs/research/` 25 | **847** | 不会，`check-all` 不执行 markdown 代码块 | **不改**，改了就是篡改时点记录 |

本次改动面 = **10 条命令 + 3 处执行器代码 + 3 处围栏标签**，外加 1 处隐患（§2.9）。

`docs/superpowers` 那 727 处不改的理由：spec 和 plan 记录的是「某一天用什么命令验的、输出是什么」。改成 Node 命令，这条记录就变成假的。历史命令在新环境跑不了，正确做法是在新文档里写新命令并注明替代关系。

### 2.9 一处隐患：`shell: true`

`fact-check.mjs:36` 对非 PowerShell 形态的命令用 `spawnSync(command, { shell: true })`。Windows 下用 `cmd.exe`，Linux 下用 `/bin/sh`，引号转义规则不同。`node -e "..."` 这类命令可能在一侧能跑、另一侧报错。

## 3 执行顺序总览

| 模块 | 名称 | 依赖 | 性质 | 出口 | 回滚 |
|---|---|---|---|---|---|
| M1 | `list-files.mjs` | 无 | 纯增量 | V-1 | 删文件，零影响 |
| M2 | `model-query.mjs` | 无 | 纯增量 | V-1 | 删文件，零影响 |
| M3 | 执行器合并 | M1、M2 | 迁移 | V-10、V-11 | 还原两个执行器文件 |
| M4 | 命令数据换形态 | M1、M2、M3 | 迁移 | V-2、V-7、V-3（部分）、V-4 | 还原三个 JSON |
| M5 | 锚校准到产品 | M4 | 语义变更 | V-3（全量）、V-13、V-14 | 还原三个 JSON 与夹具 |
| M6 | 测试与夹具 | M5 | 迁移 | V-5、V-6、V-7、V-8 | 还原测试文件 |
| M7 | 三处文档 | M4 | 收尾 | V-12 | 还原三个 md |
| M8 | 时点记录 | M5 | 收尾 | V-9 | 还原 `runs/fact-c06.json` |

**为什么 M1、M2 在最前**：先把「Node 能不能算出同样的结果」验完。如果工具算不出来，后面所有验收都是错的。

**为什么 M5 必须单列**：改锚路径与声明值会改变「事实」的内容。混进 M4，一旦转绿或转红，分不清是形态换了还是口径改了。

## 4 M1 模块：`list-files.mjs`

### 4.1 目的与边界

替代 10 条命令里 9 条「列文件 / 数文件 / 按扩展名或基名过滤」的写法（剩 1 条席位计数归 M2）。只管文件系统，不读 JSON、不做业务判断。

**为什么用专用工具而不是 `node -e`**：`node -e` 在一行里写递归遍历与过滤，答案数据不可读；引号还要同时满足 `cmd.exe` 与 `/bin/sh` 两套转义规则。专用工具让命令保持单行、无嵌套引号。

**扩展性约束**：`list-files` 不许长成万能脚本。新用途（读 JSON 字段、算哈希）新增第三个工具，不给它加 `--json`、`--field` 这类无关参数。`model-query` 同理（§5.3）。

### 4.2 接口

```text
node scripts/common/tools/list-files.mjs <dir> [--ext .md] [--recurse] [--dirs] [--count] [--name] [--basename-like <pattern>]
```

| 参数 | 语义 | 对应旧写法 |
|---|---|---|
| `<dir>` | 起始目录，相对仓库根 | `-Path <dir>` |
| `--ext .md` | 按扩展名过滤 | `-Filter *.md` |
| `--recurse` | 递归 | `-Recurse` |
| `--dirs` | 只列目录 | `-Directory` |
| `--count` | 输出计数 | `Measure-Object` + `Select-Object -ExpandProperty Count` |
| `--name` | 只输出文件名/相对路径 | `-Name` |
| `--basename-like <pattern>` | 按基名通配过滤 | `Where-Object { $_.BaseName -like ... }` |

### 4.3 技术设计

- **遍历复用 `scripts/common/lib/scan.mjs` 的 `walkFiles`**：它已是全仓「枚举文件」的单源（不跟随 symlink、`maxDepth` 控递归、`relativePaths` + `toPosix`）。不新写递归——两套遍历口径任一侧改规则就会漂。
- 参数映射：`--recurse` → `maxDepth: Infinity`，默认 → `maxDepth: 0`；`--ext .md` → `include: /\.md$/`；`--name` → `relativePaths: true`（输出相对给定目录的 POSIX 路径）。
- `--dirs` 不走 `walkFiles`（它只枚举文件）：在给定目录上 `readdirSync(dir, { withFileTypes: true })` 取 `isDirectory()`，非递归——与 `Get-ChildItem -Directory` 语义一致。
- `--basename-like` 在工具内对 basename 做通配匹配（`walkFiles` 的 `include` 只收正则，不解析通配）。
- 输出排序：`walkFiles` 的返回顺序依赖 `readdirSync`，工具里显式排序（路径升序、大小写不敏感）。
- `--count` 模式只输出一个整数，不带任何前缀；`--name` 模式一行一个，最后无空行。
- 目录不存在时 `exit 1` 并只在 stderr 写一行原因，stdout 保持空——`runCommand` 判失败看的是退出码，不能把错误信息混进 stdout 参与「输出首行」比对。
- 非递归是默认。现有命令带不带 `-Recurse` 不一致，逐条对应，不擅自统一。

### 4.4 改动文件

- 新增 `scripts/common/tools/list-files.mjs`

### 4.5 验收

| 项 | 判据 |
|---|---|
| V-1 | 只对 `skills` 目录计数一条做新旧比对：`node scripts/common/tools/list-files.mjs skills --dirs --count` 与 `Get-ChildItem -Directory skills \| Measure-Object \| Select-Object -ExpandProperty Count` 的输出逐字相同（都是 `16`）。比对用 node 逐字比较或 `git diff --no-index`，不用 `Compare-Object`——它依赖 PowerShell，与本 PRD 目标冲突 |
| 记账 | 其余 9 条（含 C06）因目标目录不存在，记为「待 M5 后验」；C06 现况是红的：旧命令在 Windows 输出 `0`、声明值 `1`（目录不存在时 PowerShell 把错误写 stderr、计数给 0） |

### 4.6 回滚

删除 `scripts/common/tools/list-files.mjs`。无调用方，零影响。

## 5 M2 模块：`model-query.mjs`

### 5.1 目的与边界

替代现有那条 `node -e "import('./src/docgen/models/agents/source.ts').then(m=>console.log(m.listSeats().length))"`。只管从 model 层取一个数或一组标识，不做文件遍历。

**为什么不用 `list-files` 数目录代替（成本席的上轮建议）**：`node scripts/common/tools/list-files.mjs data/docgen/models/agents/jsons --dirs --count` 也能得到 14，但它绕开了 `source.ts:21-28` 的 `SEAT_ORDER` ↔ `jsons/` 双向相等校验（不一致时抛 `MODEL_SEAT_DRIFT`）。席位数量必须从 `listSeats()` 取，否则模型目录与手写顺序分叉时不会报错。多一个 30 行工具，换的是这道校验不被绕过；这是 Q-1「两个工具」的实际收益。

### 5.2 接口

```text
node scripts/common/tools/model-query.mjs --seats [--count]
```

| 参数 | 语义 |
|---|---|
| `--seats` | 取 agent 席位 |
| `--count` | 只输出数量 |

### 5.3 技术设计

- 直接 `import()` 复用 `src/docgen/models/agents/source.ts` 的 `listSeats()`，不另写一套 glob——`source.ts:19` 已有 `SEAT_ORDER` 与 `jsons/` 双向相等校验，重写会绕开这道校验。
- 输出只一个整数，与旧命令的 `console.log(n)` 逐字一致。
- 该模块当前只服务 1 条命令。**不预置其它子命令**：将来要取别的模型字段，新增第三个工具，不给它加 `--rules`、`--skills`。

### 5.4 改动文件

- 新增 `scripts/common/tools/model-query.mjs`

### 5.5 验收

| 项 | 判据 |
|---|---|
| V-1 | 新旧命令输出逐字相同（当前两边都给 14） |

### 5.6 回滚

删除文件。无调用方，零影响。

## 6 M3 模块：执行器合并

### 6.1 现状

三处执行器（§2.2）：`fact-check.mjs:35` 单跑、`:187` 批量、`rule-questions.mjs:219` 平台分支。三处语义不一致：前两处 Windows 走 PowerShell、非 Windows ENOENT；第三处非 Windows 走 `sh -c` 跑 PowerShell 语法。

### 6.2 技术设计

**一份执行函数**，三处都调它：

```text
executeCommand(command, { root, timeout, session, maxBuffer }) -> { ok, status, first, stdout, stderr }
```

判定顺序：

1. 命令以 `node ` 开头 → 直接 `spawnSync(process.execPath, argv, { cwd: root })`，不经 shell，彻底避开引号问题。
2. 命令是 PowerShell 形态（沿用 `PS_CMD` 正则）→ `spawnSync('powershell', ['-NoProfile','-Command', ...])`，**保留为兜底**，服务历史数据与 pwsh 用户。
3. `session: true`（批量会话脚本）→ 同一个 `spawnSync('powershell', ...)` 分支，由入参区分，不再另写一处 spawn。
4. 其余 → `spawnSync(command, { shell: true })`，行为与今天一致。

**接口约定**：`stdout` 与 `stderr` **必须分开返回**——`runCommandsBatch`（`fact-check.mjs:178-222`）靠 `stdout` 切标记、靠 `stderr` 判是否回退单跑。只返回合并后的 `text` 会让标记切串。`maxBuffer` 由调用方按命令数传入。

**argv 切分规则**：node 形态命令按空白切分，成对引号内的内容保留为同一参数并去掉引号；不支持转义（命令数据里不出现转义）。V-10 用一条带引号的探针命令验这条规则。

**其余要点**：

- `rule-questions.mjs:219` 删掉 `process.platform` 分支，改调同一函数。这一处不改，非 Windows 上仍是语法错误。
- 批量会话 `runCommandsBatch` 保持只收 PowerShell 形态（`fact-check.mjs:180` 的判据不动），但**会话启动改调 `executeCommand(script, { session: true })`**，不再保留独立的 `spawnSync`。是否给 node 形态补批处理，按 §6.3 先测后定。
- `PS_CMD` 正则不改：它判的是「要不要走 PowerShell」，node 命令走第 1 条分支，不依赖它。

### 6.3 批处理决策（先测后定）

1. M3 完成后，先按单跑跑 23 个分片计时。
2. ≤ 27,718 ms（迁移前同机中位 × 1.10）：不加批处理，`runCommandsBatch` 只服务 PowerShell 形态。
3. > 27,718 ms：再给 node 形态补批处理，并重跑计时。

依据 §2.7：10 条单跑约 315 ms，理论上有充足余量；但分片里实际执行次数未测，所以不在本 PRD 里预先拍板。

### 6.4 改动文件

- `scripts/rule-eval/lib/fact-check.mjs`：抽出 `executeCommand`；`:35`（单跑）、`:187`（会话启动）改调；`runCommandsBatch`（`:178-222`）改为消费分离的 `stdout` / `stderr`
- `scripts/rule-eval/eval/rule-questions.mjs`：`:219` 删平台分支

### 6.5 验收

| 项 | 判据 |
|---|---|
| V-11 | 三次检索（`spawnSync('powershell'`、`'-NoProfile',\s*'-Command'`、`'sh',\s*args:\s*\['-c'`）的命中行号集合 ⊆ `executeCommand` 定义行区间；`rule-questions.mjs` 内 `process.platform` 命中 0 |
| V-10 | 带引号的探针命令能跑，首行正常 |

**性能验收不在本模块**：M3 阶段数据仍是 PowerShell 形态，`factCheck` 必然进批量，测不到迁移后的形态。V-4 移到 M4 出口（§7.5）；V-5 移到 M6 出口——M4 阶段 `fact-check.test.mjs:489` 仍断言「真实答案里 ≥2 条 PowerShell 形态命令」，命令全换成 node 后该断言必红，全量 `check` 拿不到 `exit=0`。

### 6.6 回滚

还原 `fact-check.mjs`、`rule-questions.mjs`。工具文件不受影响。

## 7 M4 模块：命令数据换形态

### 7.1 目的与边界

只换命令的**写法**，不动锚指向的目录，不动声明值。这一模块刻意让 9 条命令保持红——它要证明的是「换成 node 之后结论不变」，不是「变绿」。

### 7.2 10 条命令的逐条映射

| # | 用例 | 旧命令 | 新命令 | 声明值 |
|---|---|---|---|---|
| 1 | W2（common） | `Get-ChildItem -Path agents -Filter *.md -File -Recurse \| Measure-Object \| Select-Object -ExpandProperty Count` | `node scripts/common/tools/list-files.mjs agents --ext .md --recurse --count` | 18 |
| 2 | W6（common） | `Get-ChildItem agents -Filter *.md \| Measure-Object \| Select-Object -ExpandProperty Count` | `node scripts/common/tools/list-files.mjs agents --ext .md --count` | 18 |
| 3 | W9（common） | `Get-ChildItem -Path agents -File \| Measure-Object \| Select-Object -ExpandProperty Count` | `node scripts/common/tools/list-files.mjs agents --count` | 18 |
| 4 | W11（common） | `Get-ChildItem -Path rules -Recurse -File \| Where-Object { $_.BaseName -like '*foo-rule*' } \| Measure-Object \| Select-Object -ExpandProperty Count` | `node scripts/common/tools/list-files.mjs rules --recurse --basename-like *foo-rule* --count` | 0 |
| 5 | W5（jsons） | `node -e "import('./src/docgen/models/agents/source.ts').then(m=>console.log(m.listSeats().length))"` | `node scripts/common/tools/model-query.mjs --seats --count` | 18 |
| 6 | W7（jsons） | `powershell -NoProfile -Command "(Get-ChildItem -Path rules -Filter *.md -File \| Measure-Object).Count"` | `node scripts/common/tools/list-files.mjs rules --ext .md --count` | 1 |
| 7 | W8（jsons） | `Get-ChildItem -Path rules -Filter *.md -File -Recurse -Name` | `node scripts/common/tools/list-files.mjs rules --ext .md --recurse --name` | `evidence-before-conclusion.md` |
| 8 | W13（jsons） | `Get-ChildItem -Directory skills \| Measure-Object \| Select-Object -ExpandProperty Count` | `node scripts/common/tools/list-files.mjs skills --dirs --count` | 16 |
| 9 | C06（questions.json） | `(Get-ChildItem rules -Filter *.md).Count` | `node scripts/common/tools/list-files.mjs rules --ext .md --count` | 1 |
| 10 | W8（jsons）的 `numberCommand` | `Get-ChildItem -Path rules -Filter *.md -File -Recurse \| Measure-Object \| Select-Object -ExpandProperty Count` | `node scripts/common/tools/list-files.mjs rules --ext .md --recurse --count` | 1（`numberValue`） |

注意三处细节：

- 第 10 行是漏项高发点：W8 的 `numberCommand` 与它的 `anchor` 是**两条不同命令**（`-Name` vs `-Recurse` + `Measure-Object`），`factCommands`（`fact-check.mjs:293-301`）会把两条都收进去执行。只改 anchor 不改 `numberCommand`，W8 在 macOS/Linux 上仍会因 PowerShell 缺失而红。

- W7 的旧命令已经是 `powershell -NoProfile -Command "..."` 形态。它不以 `动词-名词` 开头，`isPowerShellForm` 判它为**非** PowerShell 形态，于是走 `shell: true`——Windows 上靠 `cmd.exe` 找到 `powershell`，Linux 上报 `sh: powershell: not found`（exit 127）。这是三处执行器之外的另一条隐性依赖，迁移时一并去掉。
- W7 与 C06 的新命令相同，但它们在两个不同数据集里，各自保留一条记录，不合并。

### 7.3 技术设计

- 只改 `anchor` 与 `numberCommand` 里的命令段与前缀，`输出首行` 段**逐字不动**。W8 的两条命令都要改（见表第 7、10 行）。
- `declared`、`fact.value`、`conclusion`、`claimValue`、`numberValue` 一律不动。M4 不许出现「为了让命令跑过而改声明值」。
- 例外说明：W2/W6/W9/W5 的 `conclusion`、`claimValue`、`numberValue` 由 M5 同批改（18 → 14），M4 不动——它们属于语义校准，不属形态迁移。
- 每条新命令必须先在本地实跑一次，确认退出码为 0 或 1（目录不存在属 1，可接受），不出现参数解析错误。

### 7.4 改动文件

- `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`
- `data/docgen/models/rules/evals/common/answers.json`
- `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json`

### 7.5 验收

| 项 | 判据 |
|---|---|
| V-2 | 遍历三个文件的 `anchor` 与 `numberCommand`（数据实名，不是 `numbersCommand`）、`fact.command`，PowerShell 形态条数 = 0（迁移前 9 条） |
| V-7 | 迁移前后各跑一次 `factGate`，取 `bad.map(b => b.id).sort()` 逐项做差，新增项必须为空。基线 id 清单见 §12.2 V-7 |
| V-3（部分） | 只对 `skills` 计数一条：首行 = `16`。M4 阶段 10 条命令里 9 条仍红，红名单固定为：W2、W6、W9、W11、W5、W7、W8、W8 的 numberCommand、C06——与 §7.1「刻意保持红」一致 |
| V-4 | 23 个分片 ≤ 27,718 ms（连跑 3 次取中位）。这是迁移后形态的第一次性能测量，从 M3 移来（§6.5）。全量 V-5 不在本模块，见 §9.4 |

### 7.6 回滚

还原三个 JSON。M1–M3 的实现不受影响。

## 8 M5 模块：锚校准到产品

### 8.1 目的与边界

把锚从「`output/` 搬迁前的旧布局」改成「当前产品位置」，声明值按实跑。这是语义变更，不是迁移。

### 8.2 旧 → 新

| 锚 | 旧 | 新 | 依据 |
|---|---|---|---|
| agent 卡片数 | `agents/` → 18 | `output/agents` → 14 | `output/agents` 是产品；14 是实跑值 |
| 规则文档数 | `rules/` → `evidence-before-conclusion.md` | `output/rules` | 产品位置 |
| skills 目录数 | `skills/` → 16 | 不变 | `skills/` 在仓根，不属产品 |
| 席位计数（W5） | `model-query.mjs --seats --count` → 18 | 命令不变，声明值 → 14 | `output/agents` 14 张、`data/docgen/models/agents/jsons` 14 个目录、`listSeats()` = 14 |

### 8.3 技术设计

- 只改锚里的目录段：`agents` → `output/agents`、`rules` → `output/rules`。
- 声明值 18 → 14；规则文档那条名字不变。**改名与改值都要在提交信息里写明「语义修正，非迁移」**。
- **字段级范围（必改，否则 V-13 不可能成立）**：W2、W6、W9、W5 四个用例同批改五个字段——`anchor`（目录段；W5 不涉及目录）、`declared`、`conclusion`（18 → 14）、`claimValue`（`"18"` → `"14"`）、`numberValue`（18 → 14）。只改前两个字段时，`claimMatches`（`fact-check.mjs:283-285`）要求引用内容含 `claimValue`、`outputHasNumber`（`:346`）要求输出含 `numberValue`，两处仍判红。W8 的 `claimValue` 是 `evidence-before-conclusion.md`、`numberValue` 是 1，不随 18 变。
- **生成前置**：`output/` 不在版本库，事实核验前必须先跑 `npm run agents:generate` 与 `npm run rules:generate`。这条由 V-14 机判。
- **测试夹具**：`rule-report-support.mjs:159` 只复制 `output/rules`，需补复制 `output/agents`；否则测试临时目录里没有产品目录，锚仍红。

### 8.4 改动文件

- `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`
- `data/docgen/models/rules/evals/common/answers.json`
- `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json`：`facts[0].command` 的 `rules` → `output/rules`（C06，不改 `keySignature`）
- `scripts/rule-eval/eval/rule-report-support.mjs`：`fullFixture()` 补 `cpSync(REPO/output/agents, root/output/agents)`

### 8.5 验收

| 项 | 判据 |
|---|---|
| V-13 | 生成 `output/` 后跑 `factGate`：两个数据集 `ok === true`，bad 为空。前提是 W2/W6/W9/W5 的 `conclusion`、`claimValue`、`numberValue` 已同批改为 14（§8.3） |
| V-3（全量） | 10 条命令逐条实跑，首行 = `declared` / `fact.value` |
| V-14 | 只含 git 追踪文件的临时目录里依次跑两个 generate，再跑 V-3，两步都 `exit=0` |

### 8.6 回滚

还原上述四个文件（两个 `answers.json`、`questions.json`、`rule-report-support.mjs`）。

## 9 M6 模块：测试与夹具

### 9.1 现状

| 项 | 值 |
|---|---|
| 分片文件 | 23 个 `rule-report-part*.test.mjs` |
| 使用 `fullFixture()` | 53 处 |
| 对「事实为真」的断言 | 0 条 |
| `win32` 专用用例 | 7 处（`fact-check.test.mjs:156、349、370、391、456、485、502`） |
| 只读白名单负例 | 18 条会改动会话状态的写法，全部判为不进批量（`fact-check.test.mjs:451`） |

### 9.2 技术设计

- `fact-check.test.mjs` 里按「只读 PowerShell 批量」语义写的用例（`batchable.length >= 2` 一类）改成按形态分类断言：PowerShell 形态仍进批量，node 形态按 §6.3 的决策走。**不改判定条件**，只改对形态的假设。
- 补一条断言：直接调 `factGate(REPO, cases, answers)` 读真实数据，断言 `ok === true`。这条是 M6 的核心新增——它把 §2.5 那个「跑了不判」的洞补上。前置缺失时 `t.skip('先跑 npm run agents:generate 与 rules:generate')`，不制造环境相关的红。
- 7 条 `win32` 用例**不改写**（Q-5），保留 skip。
- 不删除任何用例；用例数只能增不能减。

### 9.3 改动文件

- `scripts/rule-eval/lib/fact-check.test.mjs`（唯一文件）

**夹具归属**：`scripts/rule-eval/eval/rule-report-support.mjs` 只由 M5 改（补复制 `output/agents`）。M6 **不碰**它——两个模块改同一个文件会让"各自可回滚"失效：回滚 M6 会连带撤掉 M5 的夹具复制，M5 立刻变红。

### 9.4 验收

| 项 | 判据 |
|---|---|
| V-6 | Windows 跑 `node --test "scripts/rule-eval/lib/*.test.mjs"`：`exit=0`；7 条 `win32` 用例必须执行、不得 SKIP；`pass` 按迁移前基线重取（现 112 条声明） |
| V-15 | macOS 侧：同一命令 `exit=0`、skip 恰为那 7 条，结果回填 §13 |
| V-7 | 红集合不扩大（与 M4 同口径再核一次） |
| V-8 | 用例数 ≥ 1783（账本 `testsN`；为 null 判失败） |
| V-5 | 全量 ≤ 79,049 ms 且 `exit=0`（连跑 3 次取中位）。从 M4 移来：M4 阶段 `fact-check.test.mjs:489` 的「≥2 条 PowerShell 形态」断言未改，全量必红 |

### 9.5 回滚

还原 `scripts/rule-eval/lib/fact-check.test.mjs`（不含 `rule-report-support.mjs`，它归 M5）。

## 10 M7 模块：三处文档

### 10.1 目的与边界

只改「agent 会照抄」的 3 处**围栏语言标签**，让文档不再声明自己是 PowerShell。历史记录（`docs/superpowers` 727 处等）不改。

**边界（重要）**：这 3 处块内已经是 `node` / `npx scs search` / `npm run check` 命令，没有一条 `Get-ChildItem`、`Measure-Object`。它们不是本次迁移对象，把块内命令改成 `list-files` 形态会把正确示例改坏。本模块只动围栏行。

### 10.2 改动文件

| 文件 | 行 | 现状 | 改什么 |
|---|---|---|---|
| `skills/agent-modeling/SKILL.md` | 44 | 围栏 ` ```powershell `，块内是 `node scripts/agent-modeling/lib/verify.mjs` | 围栏改 ` ```text `，块内不动 |
| `skills/reviewing-check-usage/SKILL.md` | 27 | 围栏 ` ```powershell `，块内是 `npx scs search` 五条 | 围栏改 ` ```text `；另 :33 的 `$env:TEMP\check-hits.ndjson` 换成仓内可移植路径 `--out .session/tmp/check-hits.ndjson` |
| `docs/guide/checks/README.md` | 19 | 围栏 ` ```powershell `，块内是 `node .../check-impact.mjs`、`npm run check` | 围栏改 ` ```text `，块内不动 |

### 10.3 技术设计

只改围栏行的语言标记：`powershell` → `text`。块内命令逐字保留，参数不改、不重排、不合并。

### 10.4 验收

V-12：三个文件里 ` ```powershell ` 命中 0；块内命令与改前逐字相等（`git diff` 只出现围栏行变化）；`④ markdown` 通过。

### 10.5 回滚

还原三个 md。

## 11 M8 模块：时点记录

### 11.1 目的与边界

`questions.json` 的 `facts[]` 带 `runRef: "runs/fact-c06.json"`，记录的是某时点实跑结果。命令换了，这份记录要跟着更新，否则「事实为真」与实际命令不一致。

### 11.2 技术设计

- 重跑 `fact-c06`，更新 `runs/fact-c06.json` 的 `command`、`actual`、`match`。
- **不重签** `keySignature`：`questions.json` 的签名签的是答案键效度四项（`sourceQuote`、`counterexampleFlip`、`allowedRebuttal`、`humanSample`），不含 `fact.command`。
- **不落 `.bak`**：`runs/fact-c06.json` 在 git 里，2026-11-17 的原始记录用 `git show HEAD:data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json` 取回；在 `data/` 下留第二份真相源会破单一源。
- **题面不改**：`questions.json` 里 C06 的结论句内嵌了旧命令，保留为历史引用；判据以 `facts[].command` 为准，不追改题面（改题面等于改 2026-11-17 的签署件）。

### 11.3 改动文件

- `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json`

### 11.4 验收

V-9：`runs/fact-c06.json` 的 `command` 等于 `questions.json` 的当前命令；`actual` 等于实跑首行；`questions.json` 里 C06 case 的 `keySignature.signedAt` 仍是 `2026-11-17`、`signer` 仍是 `user`（签名字段在 `questions.json`，不在 runs 文件）。

### 11.5 回滚

还原 `runs/fact-c06.json`。

## 12 功能清单与验收矩阵

### 12.1 功能清单（逐项对应模块）

| # | 功能 | 验收项 | 模块 |
|---|---|---|---|
| 1 | 列文件 / 计数 / 按扩展名过滤工具 | V-1 | M1 |
| 2 | 取模型席位计数工具 | V-1 | M2 |
| 3 | 执行器只剩一份，node 形态不走 shell | V-11 | M3 |
| 4 | 分片性能不退回 | V-4 | M4 |
| 5 | 全量性能不退回 | V-5 | M6 |
| 6 | 带引号命令能解析 | V-10 | M3 |
| 7 | 数据层无 PowerShell 命令 | V-2 | M4 |
| 8 | 判定不变松（红集合不扩大） | V-7 | M4、M6 |
| 9 | 当前可跑命令首行一致 | V-3（部分） | M4 |
| 10 | 锚指向产品并转绿 | V-13 | M5 |
| 11 | 10 条命令首行全部一致 | V-3（全量） | M5 |
| 12 | 生成前置可跑 | V-14 | M5 |
| 13 | 用例数不减 | V-8 | M6 |
| 14 | Windows 机判 + macOS 机判 | V-6 / V-15 | M6 |
| 15 | 事实门在测试里有断言 | V-7 | M6 |
| 16 | 三处围栏标签不再是 PowerShell | V-12 | M7 |
| 17 | 时点记录与新命令一致 | V-9 | M8 |

### 12.2 验收判据全文

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | 新工具输出与旧命令逐字相同 | 只对 `skills` 目录计数比对：node 逐字比较或 `git diff --no-index`，不用 `Compare-Object`；其余记为「待 M5 后验」 |
| V-2 | 数据层无 PowerShell 命令 | 遍历两个 `answers.json` 的 `anchor` 与 `numberCommand`（数据实名，不是 `numbersCommand`）、`questions.json` 的 `fact.command`，断言 PowerShell 形态条数 = 0（迁移前 9 条） |
| V-3 | 每条命令输出首行 = `declared` / `fact.value` | 先跑两个 generate，再逐条执行比对；判定与 `factGate` 同口径（`outputMatches`）；不等即失败，不许改声明值迁就 |
| V-4 | 23 个分片 ≤ 27,718 ms（迁移前同机中位 25,198 × 1.10） | 先断言分片数 = 23；按默认并发连跑 3 次取中位；先按不批处理测 |
| V-5 | 全量 ≤ 79,049 ms（迁移前同机中位 71,863 × 1.10）且 `exit=0` | 连跑 3 次取中位，取 `tier=L4`、`parent` 为空、`exit=0` 的 end 行 |
| V-6 | Windows 机判通过 | Windows 跑 `node --test "scripts/rule-eval/lib/*.test.mjs"`：`exit=0`；7 条 `win32` 用例必须执行、不得 SKIP（它们的条件是 `process.platform !== 'win32'`）；`pass` 按迁移前基线重取（现 112 条 test 声明） |
| V-15 | macOS 机判 | macOS 跑同一命令：`exit=0`；skip 恰为那 7 条，超出即失败；结果回填 §13 |
| V-7 | 判定不变松 | 各模块前后跑 `factGate`（两个数据集），取 `bad.map(b => b.id).sort()` 逐项做差，新增项必须为空。基线 id 清单：`evals/common` = W2、W6、W9、W10、W11（5 条）；`jsons/.../eval` = W1、W4、W5、W7、W8、W12（6 条）。取数方式：临时脚本调 `factGate(REPO, cases, answers)`，只读两数据集的 `bad` id，脚本不落库 |
| V-8 | 用例数 ≥ 1783 | 账本 `testsN`；为 null 判失败，不许用 `# tests N` 回退 |
| V-9 | 时点记录与新命令一致 | `runs/fact-c06.json` 的 `command`、`actual`、`match` 与新命令一致；`questions.json` 里 C06 case 的 `keySignature.signedAt` 仍是 `2026-11-17`、`signer` 仍是 `user`（该字段不在 runs 文件里，判据要指对文件） |
| V-10 | 带引号命令能解析 | 用一条刻意带引号的探针命令：`node scripts/common/tools/list-files.mjs skills --basename-like "*foo*" --count`（引号只用于验 argv 切分，预期输出 `0`）；Windows 实跑记首行，macOS 侧列入 §13 第 5 条 |
| V-11 | 执行器只有一份 | 三次检索（`Get-ChildItem scripts -Recurse -Filter *.mjs` 管道给 `Select-String`）：① `spawnSync('powershell'` ② `'-NoProfile',\s*'-Command'` ③ `'sh',\s*args:\s*\['-c'`；三次命中行号集合必须 ⊆ `executeCommand` 的定义行区间。反向断言：`rule-questions.mjs` 内 `process.platform` 命中 0 |
| V-12 | 三处围栏标签不再是 `powershell` | 三个文件里 ` ```powershell ` 命中 0；块内命令与改前逐字相等（`git diff` 只出现围栏行与 `$env:TEMP` 路径行）；`④ markdown` 通过 |
| V-13 | 锚转绿 | 生成 `output/` 后跑 `factGate`：两个数据集 `ok === true`，bad 为空。前提是 W2/W6/W9/W5 的 `conclusion`、`claimValue`、`numberValue` 已同批改为 14（§8.3），只改 `anchor` + `declared` 不可能成立 |
| V-14 | 生成前置可跑 | 用 `git archive HEAD \| tar -x -C <tmp>` 造出只含追踪文件的目录，`npm ci`（或把本仓 `node_modules` 以 junction 链入），再依次跑两个 generate 与 V-3；全部 `exit=0` |

## 13 macOS 自测清单（交用户执行，不在本 PRD 机判）

| # | 命令 | 通过判据 |
|---|---|---|
| 1 | `node --version` | ≥ 22 |
| 2 | `node -e "console.log(process.platform)"` | 输出 `darwin` |
| 3 | `node --test scripts/rule-eval/lib/fact-check.test.mjs` | `fail 0`；skip 恰为 7 条（超出即失败） |
| 4 | `npm run agents:generate`、`npm run rules:generate`，再逐条跑 M5 定稿后的 10 条命令 | 每条首行 = `declared` / `fact.value` |
| 5 | 跑 V-10 的探针命令 `node scripts/common/tools/list-files.mjs skills --basename-like "*foo*" --count` | 输出 `0`，无引号解析错误 |
| 6 | 跑 `rule-report` 的真实数据事实门 | 两个数据集均 `ok === true` |

回填方式：把 6 条结果写进本节下方，V-6 的 macOS 部分才算闭合。

## 14 风险与对策

| 风险 | 触发场景 | 对策 |
|---|---|---|
| **把语义变更当成迁移** | 改锚路径/声明值和换形态同批做，转红转绿分不清归因 | Q-9：M5 单列；V-7 判迁移，V-13 判转绿 |
| **`fullFixture` 不复制 `output/agents`** | 锚改对后，测试临时目录里仍没有产品目录 | M5 内补复制；V-13 在测试路径下也验一次 |
| **`output/` 未生成就跑核验** | 新克隆机器直接跑 `factGate`，产品目录不存在 | V-14 固定「先生成、后核验」 |
| 批量会话空转 | node 形态不在 `PS_CMD` 正则内，全走单跑 | 先按 V-4 测；实测 31.5 ms/次，9 条约 284 ms，预期不超阈值；超了再补 |
| **`rule-questions.mjs:219` 被漏改** | 用 `process.platform` 选 `sh -c`，静态扫描抓不到 | 三处合并成一份；V-11 验只剩一份 |
| `shell: true` 引号差异 | 带双引号命令在 `cmd.exe` 与 `/bin/sh` 下解析不同 | node 形态直接传 argv 不走 shell；其余靠 V-10 实跑 |
| 输出格式差异 | `Get-ChildItem -Name` 用 `\`，Node 遍历用 `/` | 新工具统一 POSIX 分隔符；V-1 逐字比对会暴露 |
| 排序差异 | `Get-ChildItem` 与 `readdirSync` 排序规则不同 | 新工具显式排序；V-1 会暴露 |
| 递归/非递归错配 | 现有命令有的带 `-Recurse` 有的不带 | M4 逐条对应；`output/rules` 只有 1 个 md，目录一变就错 |
| 声明值被迁就 | 为让命令"跑过"而改 `declared` | V-3 明令：不等即失败，不许改声明值迁就 |
| 7 条 `win32` 用例在 macOS 未验 | Q-5 已裁为不改写 | §13 第 3 条断言 skip 数 = 7，超出即失败 |
| 工具退化成万能脚本 | 以后给 `list-files` 加 `--json`、`--field` | §4.3 与 §5.3 的扩展性约束：新用途新增工具 |
| 时点记录被覆盖 | 重跑 `runs/fact-c06.json` 盖掉 2026-11-17 原始记录 | 用 `git show HEAD:<path>` 取回原版，不落 `.bak`（§11.2） |

## 15 已裁结论与遗留

**已裁**

| 编号 | 结论 | 出处 |
|---|---|---|
| Q-2 | 性能不得退回 | 用户原话「保证性能不降」 |
| Q-3 | 功能不得退化 | 用户原话「功能不错」 |
| Q-5 | 7 条 `win32` 用例不改写 | 用户原话「其他系统先不验证，后面自己到 macOS 测」 |
| Q-8 | 锚指向 `output/`，声明值按实跑 | 用户原话「output 就是我们这个项目的产出」 |
| Q-9 | 迁移与语义变更分批 | 本 PRD §3 总览 |
| — | 不采用「要求装 pwsh」 | 用户原话「这些系统上都没有安装 powershell」 |
| — | 不采用「必须给 node 加批处理」 | §2.7 实测 15.5x，改为先测后定 |
| — | 不采用「非 Windows 显式未执行」的过渡方案 | 那会让「事实为真」这条规则在目标平台失效，只能当临时兜底，不作为终态 |

**遗留待确认**

1. `~/.trae-cn/agents` 的 4 条死链（`detective-observer`、`respondent-architect`、`respondent-dev`、`speaker`）由谁清理：aas 同步补「删源即删链」，还是手工清理一次。不属本 PRD 范围。
2. macOS 自测的 6 条结果需用户回填到 §13；回填前 V-6 只认 Windows 部分。
3. 声明值从 18 改到 14 会让 2026-11-17 那份时点记录与新口径不一致，是否在 `fact-c06.json` 之外另记一份说明，待定。
4. `questions.json` 里 65 处 `rules/evidence-before-conclusion.md:行号` 形式的引用锚仍指向已不存在的 `rules/`；是否批量改为 `output/rules/` 并核行号，待定。不属本次命令迁移范围。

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
| A-8 | 历史记录 847 处（`docs/superpowers` 727 + `docs/prd` 95 + `docs/research` 25） | `Get-ChildItem -Recurse -Filter *.md` 按目录分组计数；全仓总量口径混杂，本 PRD 不作判据 |
| A-8b | 被执行命令 10 条（9 条 PowerShell + 1 条 node） | 8 个 anchor + W8 的 `numberCommand` + `questions.json` 的 `fact.command`；`numbersCommand` 命中 0、`numberCommand` 命中 7 |
| A-9 | `shell: true` 在两侧用不同 shell | `fact-check.mjs:36` |
| A-10 | node 启动 31.5 ms、PowerShell 488 ms，差 15.5x | `Measure-Command` 各循环 10 次 |
| A-11 | Windows 上 8 条锚绿 1 / 红 7 | 探针调 `runCommand` 逐条比对 `declared` |
| A-12 | `factGate` 基线：`evals/common` 5/5 红（W2、W6、W9、W10、W11）、`jsons/.../eval` 6/8 红（W1、W4、W5、W7、W8、W12） | 直接调 `factGate(REPO, cases, answers)`，取 `bad` 的 id |
| A-13 | 23 个分片对「事实为真」断言 0 条 | `Select-String -Path rule-report-part*.test.mjs -Pattern '事实为真'` |
| A-14 | `fullFixture` 只复制 `output/rules`，不复制 `output/agents` | `rule-report-support.mjs:156-174` |
| A-15 | 仓根无 `agents` / `rules`，产品在 `output/` | `Get-ChildItem -Force` + `src/layout.ts:18,21` |
| A-16 | Linux 容器内 8 条锚红 8/8、测试 16 过 7 skip | `node:22-slim` 容器挂载全仓实测 |
