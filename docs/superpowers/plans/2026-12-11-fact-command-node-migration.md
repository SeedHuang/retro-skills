# 事实命令迁移（fact-command-node-migration）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Goal**：把 10 条会被自动执行的事实核验命令从 PowerShell 写法换成 `node scripts/common/tools/*.mjs` 写法，把三处执行器合并成一份 `executeCommand`，再把锚从仓根旧布局校准到产品目录 `output/agents` / `output/rules`；把「换形态」（Task 1–4）与「语义修正」（Task 5）拆成两批，每批各自可验收、可回滚，71 条 testcase 逐条可复跑。

> **Architecture**：先做两个纯增量工具（T1 `list-files.mjs` 复用 `scripts/common/lib/scan.mjs` 的 `walkFiles`，T2 `model-query.mjs` 复用 `src/docgen/models/agents/source.ts` 的 `listSeats()`），先把「Node 能不能算出同样的数」验完；再把 `fact-check.mjs:35` 单跑、`fact-check.mjs:187` 批量会话、`rule-questions.mjs:219` 平台分支合并成一份 `executeCommand`（T3：`node ` 开头直接传 argv 不经 shell、PowerShell 形态保留兜底、`stdout` / `stderr` 分开返回）；随后只换命令写法、不动声明值（T4，刻意让 9 条保持红）；再把锚改到 `output/` 并同批把 W2/W6/W9/W5 的六个字段改到 14、给 `fullFixture()` 补复制 `output/agents`（T5，转绿）；最后补「事实为真」断言（T6，只碰 `fact-check.test.mjs`）、改三处围栏语言标签（T7）、重跑时点记录（T8）。

> **Tech Stack**：Node 24（`package.json:64` 的 `engines` 是 `>=22.18`）+ `node:test`（`node --test`）+ `node:fs` / `node:child_process` 的 `spawnSync` + `scs` CLI（`scs search <pattern> --path … --json`）+ `git`（`git show` / `git diff` / `git archive`）。

> **Spec**：`docs/superpowers/specs/2026-12-11-fact-command-node-migration.md`
> **Testcase**：`docs/superpowers/specs/2026-12-11-fact-command-node-migration-testcase.md`（71 条：35 正 / 20 负 / 16 边）
> **PRD**：`docs/prd/20261211201849-fact-command-node-migration/index.md`

## Global Constraints（全局约束）

- **性能阈值（不可放宽）**：23 个 `rule-report-part*.test.mjs` 分片 ≤ **27,718 ms**（迁移前同机中位 25,198 ms × 1.10）；`npm run check` 全量 ≤ **79,049 ms**（迁移前同机中位 71,863 ms × 1.10）且 `exit=0`。两项都**先连跑 3 次（全量用 `npm run check`）、再跑 S-4 取中位**（n=2 的中位等于均值，不采用）；默认并发保持 8，**不许靠提高并发或加内存达成**；超阈时按 PRD §6.3 先给 node 形态补批处理再重测，仍超即失败。
- **判定不变松**：每个 Task 出口跑一次 `factGate`（两个数据集），取 `bad.map(b => b.id).sort()` 与基线逐项做差，**新增项必须为空**。基线：`evals/common` = `W2、W6、W9、W10、W11`；`jsons/evidence-before-conclusion/eval` = `W1、W4、W5、W7、W8、W12`。
- **不改判定口径**：`outputMatches`、`outputHasNumber`、`factGate` 的通过条件一律不动；`PS_CMD` 正则（`fact-check.mjs:26`）与 `isPowerShellForm`（`:28`）不改；`runCommandsBatch` 的形态判据（`fact-check.mjs:180` 只收 PowerShell 形态）不改。
- **不删用例**：一条测试都不许删、不许改成条件跳过；账本 `testsN` 必须为整数且 ≥ **1783**，读到 `null` 判失败（不许回退成 `# tests N`）。
- **M5 与 M6 不共改 `rule-report-support.mjs`**：`fullFixture()` 补复制 `output/agents` 只归 Task 5；Task 6 只碰 `scripts/rule-eval/lib/fact-check.test.mjs`。两个 Task 改同一个文件会让「各自可回滚」失效（回滚 T6 会连带撤掉 T5 的复制，锚立刻回红）。
- **`.bak` 不落 `data/`**：原始时点记录用 `git show HEAD:<path>` 取回，不在 `data/` 下留第二份真相源。
- **题面不改**：`questions.json` 里 C06 的结论句内嵌了旧命令，保留为历史引用；判据只看 `facts[].command`，不追改题面（改题面等于改 2026-11-17 的签署件）。
- **生成前置**：`output/` 被 gitignore，任何事实核验都必须排在 `npm run agents:generate` 与 `npm run rules:generate` 之后；测试侧由 `fullFixture()` 在 `mkdtempSync` 目录里补建产品目录。
- **历史记录不改**：`docs/superpowers`（727）、`docs/prd`（95）、`docs/research`（25）里的 PowerShell 写法一处不动——那记的是「某天用什么命令验的」，改了就是把记录改假。
- **命令形态**：`node ` 开头的命令直接 `spawnSync(process.execPath, argv, { cwd: root })`，不经 shell；PowerShell 形态保留 `powershell -NoProfile -Command` 兜底；数据实名是 `numberCommand`（三份数据字段级计数为 7），全文不出现 `numbersCommand`。
- **验证档位（L0）**：没有被要求时不跑 `npm run check`。例外只有两处，且必须在同段写明理由：Task 4 的 V-4（分片计时）、Task 6 的 V-5 / V-8（全量计时与用例数，PRD 明令要 3 次全量数据）。
- **每个 Task 独立验收、独立回滚**：Task 1、2 删文件即回滚（零影响）；Task 3 还原两个执行器；Task 4 还原三个 JSON；Task 5 还原三个 JSON + `rule-report-support.mjs`；Task 6 只还原 `fact-check.test.mjs`；Task 7 还原三个 md；Task 8 还原 `runs/fact-c06.json`。

### 取数命令口径（三支，附录 A 复用）

下面三条在附录 A 里分别记作 **GATE / LEDGER / FENCES**，正文原样给出，不另写判据：

```text
GATE   node -e "import('./scripts/rule-eval/eval/rule-report.mjs').then((m)=>{const root=process.argv[1]?process.argv[1]:process.cwd();const c=m.locateConfig(root,'evidence-before-conclusion');const x=m.loadInputs(c);const r=m.factGate(root,x.cases,x.answers);const s=new Map(x.cases.map((i)=>[i.id,i.scope]));for(const k of ['common','specific'])console.log(k+' bad = '+JSON.stringify(r.bad.filter((b)=>s.get(b.id)===k).map((b)=>b.id).sort()));console.log('ok='+r.ok);for(const b of r.bad)console.log(b.id+': '+b.reasons.join(' / '))})"
LEDGER node tmp/tc-fact/ledger.mjs
FENCES node -e "const fs=require('node:fs');const F=['skills/agent-modeling/SKILL.md','skills/reviewing-check-usage/SKILL.md','docs/guide/checks/README.md'];const t3=String.fromCharCode(96).repeat(3);let n=0;for(const f of F){const c=fs.readFileSync(f,'utf8').split(/\r?\n/).filter((l)=>l.trim()===t3+'powershell').length;n+=c;console.log(f,c)}console.log('powershell fences =',n)"
```

两条口径补充（不改 testcase，按判据可观察性落地）：

- **GATE** 末段追加 `reasons` 打印（`for (const b of r.bad) console.log(b.id + ': ' + b.reasons.join(' / '))`）：只打 `bad` id 与 `ok` 时，TC-046 / TC-047 / TC-051 要取的「reason 指名 `claimValue`」「声明 / 实际对比」全不可观察，负例取证等于没做。
- **LEDGER** 不再内联 `node -e`：直接跑 testcase §6 的 S-4（落盘为 `tmp/tc-fact/ledger.mjs`，脚本体按 testcase §6 原样抄），它取末 3 条 `tier=L4`、`parent` 为空的 end 行、打印三条与 `median durMs`，并在 `testsN` 非整数或 < 1783 时打 `TESTSN_FAIL` 且 `process.exitCode = 1`。原来内联的 `.at(-1)` 只能取一条，既取不出「3 次中位」，也没有 `testsN` 闸门。
- **使用前置**：首次跑 `LEDGER` 之前，必须先把 testcase §6 的 S-4 原样写到 `tmp/tc-fact/ledger.mjs`（Task 6 Step 0）；脚本不落盘就直接跑会报文件不存在。

迁移前实测（2026-12-11 本机）：`GATE` 输出 `common bad = ["W10","W11","W2","W6","W9"]`、`specific bad = ["W1","W12","W4","W5","W7","W8"]`、`ok=false`；`FENCES` 末行 `powershell fences = 3`。

---

### Task 0: 登记（`current.json` 条目在位核验 + gate-record 六列填写位）

**目标**：把本计划登记进 `docs/superpowers/plans/current.json`，并把 gate-record 的六列骨架固定在本文件附录 B，供 T1–T8 逐批回填。

**改动文件**：
- Modify: `docs/superpowers/plans/current.json`（核验 `current.json:133` 的登记条目已在位、`updatedAt` 已是 `2026-12-11`；缺则补）
- Create: `docs/superpowers/plans/2026-12-11-fact-command-node-migration.md`（本文件）

**步骤**：

- [ ] **Step 1: 核验 `plans` 数组末尾的登记条目已在位（无则追加）**

```json
{
  "id": "fact-command-node-migration",
  "title": "事实核验命令从 PowerShell 迁到 Node（形态迁移 + 锚校准到产品）",
  "status": "进行中",
  "plan": "docs/superpowers/plans/2026-12-11-fact-command-node-migration.md",
  "spec": "docs/superpowers/specs/2026-12-11-fact-command-node-migration.md",
  "testcase": "docs/superpowers/specs/2026-12-11-fact-command-node-migration-testcase.md",
  "prd": "docs/prd/20261211201849-fact-command-node-migration/index.md"
}
```

现状核验：条目已在 `current.json:133-140`，文件头 `"updatedAt"` 已是 `2026-12-11`——本步只做「在位核验」，不需要再写。若不在位，按上面形状追加到 `plans` 末尾，缩进与既有条目一致（2 空格，不用 tab），`updatedAt` 一并核到 `2026-12-11`。

- [ ] **Step 2: 确认 gate-record 六列填写位**

六列表头固定为 `| 批次 | 命令 | 期望 | 实际 | 结论 | 证据路径 |`，骨架在本文件「附录 B」。行集固定为 14 行 = `① 前置` + `T1` + `T2` + `T3` + `T4`（2 行：换形态 + 性能）+ `T5`（2 行：锚校准 + 首行）+ `T6`（3 行：测试 + 用例数 + 全量）+ `T7` + `T8` + `收口`；`实际` 列必须是**命令输出首行原文 + 退出码**，不写「通过 / 不通过」。

- [ ] **Step 3: 自检 JSON 合法与条目唯一可读**

Run: `node -e "const j=JSON.parse(require('node:fs').readFileSync('docs/superpowers/plans/current.json','utf8'));const f=j.plans.filter((p)=>p.id==='fact-command-node-migration');console.log(j.updatedAt,f.length,f[0].status,f[0].plan,f[0].spec,f[0].testcase,f[0].prd)"`
Expected: `2026-12-11 1 进行中 docs/superpowers/plans/2026-12-11-fact-command-node-migration.md docs/superpowers/specs/2026-12-11-fact-command-node-migration.md docs/superpowers/specs/2026-12-11-fact-command-node-migration-testcase.md docs/prd/20261211201849-fact-command-node-migration/index.md`（第二个值 `filter(id).length === 1` 是判据，`2` 即重复登记）

- [ ] **Step 4: 记 ① 前置行**

Run: `git rev-parse HEAD`
Expected: 40 位 sha；把 sha 填进附录 B 的 `① 前置` 行 `实际` 列，`证据路径` 填本文件名。

**回滚**：删掉 `plans` 数组里 `id = fact-command-node-migration` 那一条，删除本文件。`updatedAt` 保持 `2026-12-11`——它在本次任务之前就已是该值，不属本任务改动，不要往回改。

---

### Task 1: M1 —— `scripts/common/tools/list-files.mjs`

**目标**：新增一个单一职责的「列文件 / 数文件 / 按扩展名或基名过滤」工具，替代 10 条命令里 9 条 `Get-ChildItem … | Measure-Object` / `-Name` / `Where-Object -like` 写法。只管文件系统，不读 JSON、不做业务判断。

**改动文件**：
- Create: `scripts/common/tools/list-files.mjs`

**步骤**：

- [ ] **Step 1: 写工具，七类参数逐条对应 PRD §4.2**

```text
node scripts/common/tools/list-files.mjs <dir> [--ext .md] [--recurse] [--dirs] [--count] [--name] [--basename-like <pattern>]
```

实现约束（逐条来自 PRD §4.3 / spec §3.1，不许自创）：

- 遍历复用 `scripts/common/lib/scan.mjs` 的 `walkFiles`，**不新写递归**；`--recurse` → `maxDepth: Infinity`，缺省 → `maxDepth: 0`。
- `--ext .md` → `include: /\.md$/`；`--name` → `relativePaths: true`（输出相对 `<dir>` 的 POSIX 路径）。
- `--dirs` 不走 `walkFiles`：在给定目录上 `readdirSync(dir, { withFileTypes: true })` 取 `isDirectory()`，非递归。
- `--basename-like <pattern>` 在工具内把 `*` / `?` 转成正则匹配 basename（`walkFiles` 的 `include` 只收正则）。
- 输出显式排序（路径升序、大小写不敏感）；`--count` 只打一个整数、无前缀无千分位；`--name` 一行一个、末尾只有一个换行。
- 目录不存在 → `exit 1`，只在 stderr 写一行原因，stdout 保持空；空目录 → `exit 0` 且首行 `0`；未知参数 → `exit 2`。
- 根取 `scripts/common/lib/repo-root.mjs` 的 `REPO`，`root = resolve(REPO, dir)`。
- **扩展性约束**：不加 `--json`、`--field` 这类无关参数；新用途新增第三个工具。

- [ ] **Step 2: 语法与参数面验收**

Run: `node --check scripts/common/tools/list-files.mjs`
Expected: exit 0，无输出。

Run: `node scripts/common/tools/list-files.mjs skills --dirs --count`
Expected: 首行 `16`，exit 0（V-1 的新旧比对基准）。

Run: `node scripts/common/tools/list-files.mjs output/agents --ext .md --count`
Expected: 首行 `14`，exit 0。

Run: `node scripts/common/tools/list-files.mjs output/rules --ext .md --recurse --name`
Expected: 恰一行 `evidence-before-conclusion.md`，exit 0，无末尾空行。

Run: `node scripts/common/tools/list-files.mjs skills --dirs`
Expected: 16 行目录名，不含任何文件行。

Run: `node scripts/common/tools/list-files.mjs output/rules --recurse --basename-like *foo-rule* --count`
Expected: 首行 `0`，exit 0。

- [ ] **Step 3: 失败面验收**

Run: `node scripts/common/tools/list-files.mjs no-such-dir-xyz --count`
Expected: exit 1，stdout 为空，stderr 一行原因。

Run: `node scripts/common/tools/list-files.mjs no-such-dir-xyz --dirs`
Expected: exit 1，stdout 为空（堆栈不许打到 stdout）。

Run: `New-Item -ItemType Directory -Force tmp/tc-empty | Out-Null; node scripts/common/tools/list-files.mjs tmp/tc-empty --count`
Expected: 首行 `0`，exit 0（空目录不是错误）。

Run: `node scripts/common/tools/list-files.mjs skills --json`
Expected: `exit 2`；stderr 含 `--json`（指明未知参数）；stdout 为空；**不得输出可解析 JSON**（判据只有这一条，没有「忽略该参输出 16」这第二种合格形态）。

Run: `node scripts/common/tools/list-files.mjs skills --basename-like "*foo*" --count`
Expected: 首行 `0`，exit 0，stderr 无引号解析错误。

- [ ] **Step 4: 复用与排序验收**

Run: `npx scs search "walkFiles" --path scripts/common/tools/list-files.mjs --json --limit 5`
Expected: `data.total` ≥ 1（确实复用 `scan.mjs` 的遍历）。

Run: `node scripts/common/tools/list-files.mjs output/agents --ext .md --name` 后再交给
`node -e "const a=require('node:fs').readFileSync(0,'utf8').trim().split(/\r?\n/);const b=[...a].sort((x,y)=>x.toLowerCase().localeCompare(y.toLowerCase()));console.log(JSON.stringify(a)===JSON.stringify(b))"`
Expected: `true`。

- [ ] **Step 5: 回填附录 B 的 T1 行并提交**

```bash
git add scripts/common/tools/list-files.mjs docs/superpowers/plans/current.json docs/superpowers/plans/2026-12-11-fact-command-node-migration.md
git commit -m "feat(tools): add list-files.mjs for dir listing / counting (M1)"
```

**验收命令与预期**：见 Step 2–4，全部 exit 0 且首行如列；`skills --dirs --count` 必须 `16`。

**回滚**：删除 `scripts/common/tools/list-files.mjs`。无调用方，零影响（此时数据层还是 PowerShell 形态，没有任何东西引用它）。

---

### Task 2: M2 —— `scripts/common/tools/model-query.mjs`

**目标**：替代现有那条 `node -e "import('./src/docgen/models/agents/source.ts').then(m=>console.log(m.listSeats().length))"`。只管从 model 层取一个数或一组标识，不做文件遍历。

**改动文件**：
- Create: `scripts/common/tools/model-query.mjs`

**步骤**：

- [ ] **Step 1: 写工具，只用 `listSeats()`**

```text
node scripts/common/tools/model-query.mjs --seats [--count]
```

- 直接 `import()` 复用 `src/docgen/models/agents/source.ts` 的 `listSeats()`，**不另写 glob**——`source.ts` 加载期已有 `SEAT_ORDER` ↔ `jsons/` 双向相等校验（不一致抛 `MODEL_SEAT_DRIFT`），重写会绕开这道校验。
- `--count` 只输出一个整数，与旧命令的 `console.log(n)` 逐字一致。
- **不预置其它子命令**：`--rules`、`--skills` 一律不认（`exit 2`），将来要取别的模型字段就新增第三个工具。

- [ ] **Step 2: 新旧逐字比对**

Run: `node scripts/common/tools/model-query.mjs --seats --count`
Expected: 首行 `14`，exit 0。

Run: `node -e "import('./src/docgen/models/agents/source.ts').then((m)=>console.log(m.listSeats().length))"`
Expected: 首行 `14`，与上一条**逐字相同**（V-1 / TC-008）。

- [ ] **Step 3: 负例验收**

Run: `npx scs search "readdirSync" --path scripts/common/tools/model-query.mjs --json --limit 5`
Expected: `data.total` = 0。

Run: `npx scs search "source.ts" --path scripts/common/tools/model-query.mjs --json --limit 5`
Expected: `data.total` ≥ 1。

Run: `node scripts/common/tools/model-query.mjs --rules`
Expected: exit ≠ 0，stdout 无纯数字行。

- [ ] **Step 4: 回填附录 B 的 T2 行并提交**

```bash
git add scripts/common/tools/model-query.mjs
git commit -m "feat(tools): add model-query.mjs for seat counting (M2)"
```

**验收命令与预期**：新旧两条命令首行都是 `14` 且逐字相等；`--rules` 不产出整数。

**回滚**：删除 `scripts/common/tools/model-query.mjs`。无调用方，零影响。

---

### Task 3: M3 —— 执行器合并（一份 `executeCommand`）

**目标**：把三处执行器（`fact-check.mjs:35` 单跑、`fact-check.mjs:187` 批量会话、`rule-questions.mjs:219` 平台分支）合并成一份 `executeCommand`，让所有命令走同一条判定链。

**改动文件**：
- Modify: `scripts/rule-eval/lib/fact-check.mjs`（抽 `executeCommand`、`splitArgv`；`:35` 单跑、`:187` 会话启动改调；`runCommandsBatch` 消费分离的 `stdout` / `stderr`）
- Modify: `scripts/rule-eval/eval/rule-questions.mjs`（`:219` 删 `process.platform` 分支，改调同一函数）

**步骤**：

- [ ] **Step 1: 抽 `executeCommand(command, { root, timeout, session, maxBuffer })`，四支互斥**

```text
executeCommand(command, { root, timeout, session, maxBuffer }) -> { ok, status, first, stdout, stderr }
```

1. `/^\s*node\s+/` → `spawnSync(process.execPath, splitArgv(rest), { cwd: root, encoding: 'utf8', timeout, maxBuffer })`，**不经 shell**（彻底避开 `cmd.exe` 与 `/bin/sh` 两套引号规则）。
2. PowerShell 形态（沿用 `PS_CMD` 与 `isPowerShellForm`，两者不改）→ 保留 `spawnSync('powershell', ['-NoProfile','-Command', …])` 兜底，服务历史数据与 pwsh 用户。
3. `session: true` → 同一 `powershell` 分支，由入参区分，不再另写一处 `spawnSync`。
4. 其余 → `spawnSync(command, { cwd: root, shell: true, … })`，与今天一致。

`splitArgv`：按空白切分；遇到成对引号（`"` 或 `'`）把引号内内容（含空白）收为同一参数并去掉引号；不处理反斜杠转义（命令数据里不出现转义）。

- [ ] **Step 2: 返回契约与调用方改造**

- `stdout` 与 `stderr` **必须分开返回**：`runCommandsBatch` 靠 `stdout` 切标记、靠 `stderr` 判「通过但无标准输出」时回退单跑。只返回合并的 `text` 会让标记切串。
- `runCommand(command, opts)` 保留为薄包装，仍返回 `{ ok, status, first, text }`（`text = stdout + stderr`），`verifyFact` 与 `outputHasNumber` 的读法不变。
- `runCommandsBatch` 形态判据不动（仍只收 PowerShell 形态），会话启动改调 `executeCommand(script, { session: true })`；`maxBuffer` 按 `1024 * 1024 * psCommands.length` 传入。
- `rule-questions.mjs` 的 `executeFact` 改调同一函数（`import { executeCommand } from '../lib/fact-check.mjs'`），删掉 `process.platform` 三目与 `sh -c` 分支。

- [ ] **Step 3: 执行器只剩一份（V-11）**

Run: `npx scs search "export function executeCommand" --path scripts/rule-eval/lib/fact-check.mjs --json --limit 5`
Expected: `data.total` = 1；返回对象同时含 `ok` / `status` / `first` / `stdout` / `stderr`。

Run: `npx scs search "spawnSync\('powershell'" --path scripts --json --limit 20`
Expected: `data.total` = 1，且唯一命中行的行号落在 `executeCommand` 定义区间内。

Run: `npx scs search "'-NoProfile'" --path scripts/rule-eval/lib/fact-check.mjs --json --limit 20`
Expected: `data.total` = 1，行号同落在 `executeCommand` 区间内（`--path` 必须收到这个文件：`scripts/rule-eval/lib/fact-check.test.mjs:322` 的注释也含该串，`--path scripts` 会得到 2）。

Run: `npx scs search "'sh', args: \['-c'" --path scripts --json --limit 20`
Expected: `data.total` = 0。

Run: `npx scs search "process.platform" --path scripts/rule-eval/eval/rule-questions.mjs --json --limit 10`
Expected: `data.total` = 0。

Run: `npx scs search "spawnSync" --path scripts/rule-eval/eval/rule-questions.mjs --json --limit 10`
Expected: `data.total` = 0。

- [ ] **Step 4: 带引号探针（V-10）与历史形态（TC-070）**

Run: `node scripts/common/tools/list-files.mjs skills --basename-like "*foo*" --count`
Expected: 首行 `0`，exit 0（`splitArgv` 把引号内容收为同一参数）。

Run: `node -e "const q=String.fromCharCode(34);import('./scripts/rule-eval/lib/fact-check.mjs').then((m)=>{const c='powershell -NoProfile -Command '+q+'(1+1)'+q;console.log(JSON.stringify(m.executeCommand(c,{root:process.cwd()})))})"`
Expected: `ok:true`、`first:"2"`；不得出现 `sh: powershell: not found`（exit 127）——该形态不以「动词-名词」开头，走 `shell: true` 分支仍能跑。

- [ ] **Step 5: 现有测试仍须全绿（M3 阶段数据还没换形态）**

Run: `node --test scripts/rule-eval/lib/fact-check.test.mjs`
Expected: exit 0，`fail 0`；`skip` = 0（Windows）。

Run: `node --test --test-name-pattern "PowerShell" scripts/rule-eval/lib/fact-check.test.mjs`
Expected: `fail 0`（PowerShell 兜底分支与批量会话语义都还在）。

- [ ] **Step 6: 回填附录 B 的 T3 行并提交**

```bash
git add scripts/rule-eval/lib/fact-check.mjs scripts/rule-eval/eval/rule-questions.mjs
git commit -m "refactor(rule-eval): merge three executors into one executeCommand (M3)"
```

**验收命令与预期**：三处执行器写法的命中行号集合 ⊆ `executeCommand` 定义区间；`rule-questions.mjs` 内 `process.platform` 与 `spawnSync` 命中都是 0；探针命令首行 `0`。

**回滚**：`git checkout -- scripts/rule-eval/lib/fact-check.mjs scripts/rule-eval/eval/rule-questions.mjs`。T1 / T2 的工具文件不受影响（此时还没有调用方）。

---

### Task 4: M4 —— 命令数据换形态（10 条，声明值一律不动）

**目标**：只换命令的**写法**，不动锚指向的目录、不动声明值。本 Task 刻意让 9 条命令保持红——它要证明的是「换成 node 之后结论不变」，不是「变绿」。

**改动文件**：
- Modify: `data/docgen/models/rules/evals/common/answers.json`（W2、W6、W9、W11 的 `anchor` 命令段）
- Modify: `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`（W5、W7、W8 的 `anchor` 与 W8 的 `numberCommand`；W13 也在这个文件里，属 specific 数据集，按 Step 1 表第 8 行改，`declared` 仍 `16` 不动）
- Modify: `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json`（C06 的 `facts[0].command`）
- 不动：W10——它的 `anchor` 是 `path:line` 路径锚（`rules/evidence-before-conclusion.md:3`），M4 只换命令形态，路径段归 M5 改

**步骤**：

- [ ] **Step 1: 按 PRD §7.2 的十行映射逐条改命令段**

| # | 用例 | 新命令（M4 形态，目录段仍是旧布局） |
|---|---|---|
| 1 | W2（common） | `node scripts/common/tools/list-files.mjs agents --ext .md --recurse --count` |
| 2 | W6（common） | `node scripts/common/tools/list-files.mjs agents --ext .md --count` |
| 3 | W9（common） | `node scripts/common/tools/list-files.mjs agents --count` |
| 4 | W11（common） | `node scripts/common/tools/list-files.mjs rules --recurse --basename-like *foo-rule* --count` |
| 5 | W5（jsons） | `node scripts/common/tools/model-query.mjs --seats --count` |
| 6 | W7（jsons） | `node scripts/common/tools/list-files.mjs rules --ext .md --count` |
| 7 | W8（jsons）`anchor` | `node scripts/common/tools/list-files.mjs rules --ext .md --recurse --name` |
| 8 | W13（jsons） | `node scripts/common/tools/list-files.mjs skills --dirs --count` |
| 9 | C06（questions.json） | `node scripts/common/tools/list-files.mjs rules --ext .md --count` |
| 10 | W8（jsons）`numberCommand` | `node scripts/common/tools/list-files.mjs rules --ext .md --recurse --count` |

三条硬约束：

- **只改命令段与前缀，`输出首行：` 段逐字不动**；`declared` 不是 JSON 顶层字段，它是从 `anchor` 的 `输出首行：` 后缀解析出来的（`fact-check.mjs:15-18`），所以「改声明值」在本 Task 里等于「改 `输出首行：` 后缀」——一律禁止。
- **第 10 行是漏项高发点**：W8 的 `numberCommand` 与它的 `anchor` 是两条不同命令（`-Name` vs `-Recurse` + `Measure-Object`），`factCommands`（`fact-check.mjs:293-301`）两条都收、都会执行。只改 `anchor` 不改 `numberCommand`，W8 在缺 PowerShell 的平台仍红。
- **W7 的旧命令是 `powershell -NoProfile -Command "…"` 形态**：它不以「动词-名词」开头，`isPowerShellForm` 判为**非** PowerShell，于是走 `shell: true`；Linux 上报 `sh: powershell: not found`（exit 127）。改成 node 形态后这条隐性依赖一并去掉。
- `conclusion` / `claimValue` / `numberValue` 一律不动（W2/W6/W9/W5 的 18 → 14 归 Task 5；那是语义校准，不属形态迁移）。

- [ ] **Step 2: 每条新命令先本地实跑，确认退出码 ∈ {0, 1}**

Run: 逐条跑 Step 1 表里的 10 条命令（第 9、6 条同串，实跑 9 次）
Expected: 每条 exit 0 或 1；`skills --dirs --count` 给 `16`（exit 0），其余因 `agents` / `rules` 目录不存在给 exit 1；**stderr 不得出现参数解析错误或 `not found`**。

- [ ] **Step 3: 数据层再无 PowerShell 形态（V-2）**

Run: `node -e "const fs=require('node:fs');const PS=/\b(?:Get|Set|Test|Where|Select|Measure|ForEach|New|Remove|Copy|Move|Sort|Group)-[A-Za-z]+/;const F=['data/docgen/models/rules/evals/common/answers.json','data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json','data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json'];let t=0;for(const f of F){const j=JSON.parse(fs.readFileSync(f,'utf8'));for(const it of j.answers??[])for(const s of [it.anchor,it.numberCommand])if(typeof s==='string'&&PS.test(s))t++;for(const c of j.cases??[])for(const x of c.facts??[])if(typeof x.command==='string'&&PS.test(x.command))t++}console.log('powershell-form total = '+t)"`
Expected: 末行 `powershell-form total = 0`（迁移前 9）。

Run: `node -e "const fs=require('node:fs');const F=['data/docgen/models/rules/evals/common/answers.json','data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json','data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json'];let a=0,b=0;for(const f of F){const j=JSON.parse(fs.readFileSync(f,'utf8'));const items=[...(j.answers??[]),...(j.cases??[]).flatMap((c)=>c.facts??[])];for(const it of items){if(Object.prototype.hasOwnProperty.call(it,'numberCommand'))a++;if(Object.prototype.hasOwnProperty.call(it,'numbersCommand'))b++}}console.log('numberCommand',a,'numbersCommand',b)"`
Expected: `numberCommand 7 numbersCommand 0`（字段名口径不变）。

- [ ] **Step 4: 证明语义没混进迁移批（TC-017 / TC-071）**

Run: `node -e "const a=require('./data/docgen/models/rules/evals/common/answers.json').answers;for(const id of ['W2','W6','W9'])console.log(id,a.find((x)=>x.id===id).anchor.split('输出首行：')[1].trim())"`
Expected: 三条都是 `18`（M4 阶段出现 `14` 即语义变更混批，本 Task 判失败）。

Run: `node scripts/common/tools/list-files.mjs skills --dirs --count`
Expected: 首行 `16`（V-3 部分：10 条里只有这一条在 M4 阶段绿）。

- [ ] **Step 5: 分片性能（V-4，L0 例外，理由：PRD 明令这是迁移后形态的第一次性能测量，从 M3 移来）**

Run（先断言分母）: `node scripts/common/tools/list-files.mjs scripts/rule-eval/eval --basename-like *rule-report-part* --count`
Expected: 首行 `23`（分母变了计时结论不可比）。

Run（连跑 3 次，每次记 `elapsed`）: `node -e "const{spawnSync}=require('node:child_process');const t=Date.now();const r=spawnSync(process.execPath,['--test','scripts/rule-eval/eval/rule-report-part*.test.mjs'],{stdio:'inherit'});console.error('exit',r.status,'elapsed',Date.now()-t)"`
Expected: 三次 `exit=0`，`elapsed` 中位 ≤ `27,718` ms；超阈则按 PRD §6.3 给 node 形态补批处理后重测，仍超即失败。

- [ ] **Step 6: 记录本 Task 出口的已知红（交 Task 6）**

`node --test scripts/rule-eval/lib/fact-check.test.mjs` 在 M4 出口会**红 1 条**：`:485` 那条断言「真实答案里的 PowerShell 形态命令都是只读的，仍然并进同一个批量会话」，`batchable.length >= 2` 在命令全换形态后不成立。这是预期行为，由 Task 6（R-41）改成按形态分类断言。
**因此 V-5（全量 `exit=0`）与 V-8（`testsN`）不能在 M4 出口测量，移到 Task 6 出口**——全量 check 会跑到这条必红用例。

- [ ] **Step 7: 回填附录 B 的 T4 行并提交（提交信息标明是迁移，不含语义修正）**

```bash
git add data/docgen/models/rules/evals/common/answers.json data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json
git commit -m "refactor(data): switch 10 fact commands from PowerShell to node form (M4, form only)"
```

**验收命令与预期**：`powershell-form total = 0`；W2/W6/W9 的 `输出首行` 仍是 `18`；`skills --dirs --count` 首行 `16`；23 个分片中位 ≤ 27,718 ms。

**回滚**：**`git revert <T4 sha>`**（T4 提交之后回滚本批的唯一安全方式——它只撤这一批三层 JSON 的改动）。`git checkout -- data/docgen/models/rules/evals/common/answers.json data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json` 只在本 Task 提交之后、Task 5 尚未提交时可用：Task 5 也改这三个文件，T5 提交后再执行这条 `git checkout --` 会把语义修正一起撤掉，红集合立刻回退。T1–T3 不受影响。

---

### Task 5: M5 —— 锚校准到产品 + `fullFixture()` 补复制（语义修正）

**目标**：把锚从「`output/` 搬迁前的旧布局」改成「当前产品位置」，声明值按实跑；补测试夹具缺的 `output/agents`。这是**语义变更**，不是迁移。

**改动文件**：
- Modify: `data/docgen/models/rules/evals/common/answers.json`（W2、W6、W9、W11 的锚目录段 + W2/W6/W9 六个字段 + W10 的路径段）
- Modify: `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`（W5、W7、W8 的锚目录段 + W5 六个字段 + W12 的路径段 + W1 的行号 + W4 的 `anchorQuote`）
- Modify: `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json`（`facts[0].command` 的 `rules` → `output/rules`，不改 `keySignature`）
- Modify: `scripts/rule-eval/eval/rule-report-support.mjs`（`fullFixture()` 补 `cpSync(REPO/output/agents, root/output/agents)`）

**步骤**：

- [ ] **Step 1: 先跑生成前置**

Run: `npm run agents:generate`
Expected: exit 0（`output/agents` 出来 14 个 `.md`）。

Run: `npm run rules:generate`
Expected: exit 0（`output/rules` 出来 1 个 `.md`）。

- [ ] **Step 2: 只改锚的目录段**

`agents` → `output/agents`、`rules` → `output/rules`；`skills` 那条（W13）不动（`skills/` 在仓根，不是产品）。W11 的 `rules` 同样改 `output/rules`。W10、W12 的 `anchor` 是 `path:line` 路径锚，只改路径段 `rules/` → `output/rules/`，行号不变（W10 是 `:3`、W12 是 `:1`）。

- [ ] **Step 3: W2/W6/W9/W5 同批改六个字段（缺一个就转不了绿）**

| 字段 | 旧 | 新 |
|---|---|---|
| `anchor` | 目录段 `agents` | 目录段 `output/agents`（W5 不涉及目录） |
| `输出首行` 段（即 `declared`） | `18` | `14` |
| `conclusion` | 含 `18` | 含 `14` |
| `claimValue` | `"18"` | `"14"` |
| `numberValue` | `18` | `14` |
| `claimSubject`（仅 W5） | `agents` | `model-query`（新命令与新输出里都没有 `agents`，`anchorHay` 检查会红） |

只改前两个字段时，`claimMatches`（`fact-check.mjs:283-285`）的三道检查里有两道会红（引用内容不含 `claimValue`、`anchorHay` 不含 `claimSubject`），`outputHasNumber`（`:346`）再红一次——即 **`claimValue`、`numberValue`、`claimSubject` 三处**各红一次。W8 的 `claimValue` 是 `evidence-before-conclusion.md`、`numberValue` 是 `1`，**不随 18 变**；W5 的 `conclusion` 要写成同时含 `agents` 与 `model-query` 的句子（同一函数还有一道「结论必须含 `claimSubject`」的检查）。

同批另有四处过期引文要一起校准（不属 `18 → 14`，但 `bad` 转空缺一处都不成）：

| 用例 | 字段 | 旧 | 新 |
|---|---|---|---|
| W10 | `anchor` | `rules/evidence-before-conclusion.md:3` | `output/rules/evidence-before-conclusion.md:3`（只改路径段 `rules/` → `output/rules/`，行号仍 `:3`） |
| W12 | `anchor` | `rules/evidence-before-conclusion.md:1` | `output/rules/evidence-before-conclusion.md:1`（只改路径段，行号仍 `:1`） |
| W1 | `anchor` | `package.json:5` | `package.json:6`（第 5 行是 `"scripts": {`，引文 `check": "node scripts/check-all.mjs` 在第 6 行） |
| W4 | `anchorQuote` | 跨行的 `"rules": ["evidence-before-conclusion"]` | 收成单行的 `"rules": [`（`anchor` 仍 `rules.json:2`：第 2 行就是 `"rules": [`；跨行引文在 `:2-3` 下被 `\n` 拼接，永远匹配不上） |

- [ ] **Step 4: 夹具补复制 `output/agents`**

`scripts/rule-eval/eval/rule-report-support.mjs` 的 `fullFixture()` 目前只复制 `output/rules`（`:159`），补一份 `output/agents`：这行只让夹具里「数产品目录」的文件系统命令有目录可数，**不改变事实门的红集合**（实测 `factGate(fullFixture())` 在含与不含这行时 `bad` 完全相同：`["W1","W11","W13","W2","W3","W4","W5","W6","W7","W8","W9"]`）。夹具里没有 `package.json`、没有 `jsons/rules.json`、也没有 `scripts/common/tools/list-files.mjs`，锚类与计数类命令在夹具里都跑不通——**夹具不构成事实门环境**；M6 的事实门断言直接对 `REPO` 跑（`REPO` 上 `bad = []`），不对 `fullFixture` 跑。**这个文件只归本 Task 改，Task 6 不许碰。**

- [ ] **Step 5: 锚校准与转绿验收**

Run: `npx scs search "list-files.mjs output/agents" --path data --json --limit 20`
Expected: `data.total` ≥ 1。

Run: `npx scs search "list-files.mjs output/rules" --path data --json --limit 20`
Expected: `data.total` ≥ 1；`list-files.mjs skills` 仍在（未被误改）。

Run: `node -e "const A=require('./data/docgen/models/rules/evals/common/answers.json').answers;const B=require('./data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json').answers;for(const [a,id] of [[A,'W2'],[A,'W6'],[A,'W9'],[B,'W5']]){const x=a.find((y)=>y.id===id);console.log(id,x.anchor.split('输出首行：')[1].trim(),x.conclusion.includes('14'),x.claimValue,x.numberValue)}"`
Expected: 四条都是 `14 true 14 14`。

Run: `node -e "const q=require('./data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json');console.log(q.cases.find((c)=>c.id==='C06').facts[0].command)"`
Expected: `node scripts/common/tools/list-files.mjs output/rules --ext .md --count`。

- [ ] **Step 6: 夹具与红集合验收**

Run: `npx scs search "output', 'agents" --path scripts/rule-eval/eval/rule-report-support.mjs --json --limit 5`
Expected: `data.total` ≥ 1。

Run: `node --test scripts/rule-eval/eval/rule-report-part02.test.mjs`
Expected: exit 0（夹具只补产品目录，事实门红绿以 `REPO` 为准，不看 `fullFixture`）。

Run: GATE
Expected: `common bad = []`、`specific bad = []`、`ok=true`（V-13 / TC-024）。

Run: 逐条跑 10 条命令（TC-025）
Expected: 首行依次 `14`、`14`、`14`、`0`、`14`、`1`、`evidence-before-conclusion.md`、`16`、`1`、`1`，且每条与其 `输出首行` / `fact.value` **逐字相等**。**任一条不等即失败，不许改声明值迁就。**

- [ ] **Step 7: 负例取证（注入只在 `tmp/` 副本上做）**

Run: 复制整仓到 `tmp/tc-inject3`（排除 `node_modules` 与 `.git`），把副本 W2 的 `claimValue` 留回 `"18"`，再 `GATE tmp/tc-inject3`
Expected: `common bad` 含 `W2`，`reasons` 里出现 `claimValue`。

Run: 复制到 `tmp/tc-inject4`，把副本 W13 的 `输出首行` 改 `17`，再 `GATE tmp/tc-inject4`
Expected: `specific bad` 含 `W13`，reason 形如「命令输出不符：声明「17」，实际「16」」。

Run: `tmp/tc-inject5` 只把 W8 的 `anchor` 改成 node 形态、`numberCommand` 保持旧形态，再跑 Step 3 的数据层扫描（`FILES` 前加 `tmp/tc-inject5/` 前缀）
Expected: 副本 `powershell-form total = 1`（判据有判别力，不是扫空集恒绿）。

- [ ] **Step 8: 回填附录 B 的 T5 行并提交（提交信息必须写明「语义修正，非迁移」）**

```bash
git add data/docgen/models/rules/evals/common/answers.json data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json scripts/rule-eval/eval/rule-report-support.mjs
git commit -m "fix(data): point fact anchors at output/ and re-declare 14 (M5, semantic correction, not a migration)"
```

- [ ] **Step 9: 生成前置可跑（V-14 / TC-026、TC-048）——必须排在 Step 8 的提交之后**

```bash
git archive --format=tar HEAD -o tmp/tc-v14.tar
mkdir tmp/tc-v14
tar -xf tmp/tc-v14.tar -C tmp/tc-v14
```

**为什么必须排在提交之后**：本步原来排在提交之前（旧 Step 7），而 `git archive HEAD` 打的是**已提交**的树——那时 `HEAD` 还是 T4，归档里是「命令已换 node 形态、锚还指旧布局」的旧数据，TC-026 的 10 条命令必失败（首行对不上 `output/rules`）。只有 Step 8 提交完，`HEAD` 才含本 Task 的语义修正，所以本步挪到提交之后（现编号 Step 9）。

1. 先在**未跑 generate** 的 `tmp/tc-v14` 上跑 `GATE tmp/tc-v14` → 两数据集 `bad` 都非空（TC-048：核验真的依赖 `output/`，生成前置不是摆设）。
2. 再把本仓 `node_modules` 以 junction 链入（或 `npm ci`），依次 `npm run agents:generate`、`npm run rules:generate`。
3. 再跑 `GATE tmp/tc-v14` → 两数据集 `bad = []`、`ok=true`；再跑 TC-025 的 10 条命令。

Expected: 三个命令 `exit=0`；10 条首行与 Step 6 相同。

**验收命令与预期**：`GATE` 两数据集 `bad = []`、`ok=true`；10 条命令首行 = `输出首行` / `fact.value`；`rule-report-part02.test.mjs` exit 0。

**回滚**：`git checkout --` 上面四个文件（两个 `answers.json`、`questions.json`、`rule-report-support.mjs`）。回滚后 `GATE` 应回到迁移基线的红集合（common 5 / specific 6），新增项为 0。

---

### Task 6: M6 —— 测试与断言（只碰 `fact-check.test.mjs`）

**目标**：把「跑了不判」的洞补上，并把按「只读 PowerShell 批量」语义写的用例改成按形态分类断言；7 条 `win32` 用例保留 skip 选项、正文按 R-41 改。

**改动文件**：
- Modify: `scripts/rule-eval/lib/fact-check.test.mjs`（唯一文件）

**步骤**：

- [ ] **Step 1: 改形态假设，不改判定条件**

按**语用标题**定位，不写行号：改「真实答案里的 PowerShell 形态命令都是只读的，仍然并进同一个批量会话」这一条用例的正文。它断言真实答案里 `psForm` 命令 `batchable.length >= 2`——M4 之后真实命令全是 node 形态，这个前件不成立。改成按形态分类断言：PowerShell 形态仍须进批量会话、node 形态按 PRD §6.3 的决策走单跑。**不改 `isReadOnlyCommand` 的判据，不改 `runCommandsBatch` 的形态判据。**

- [ ] **Step 2: 新增一条「事实为真」断言（本 Task 的核心）**

直接调 `factGate(REPO, cases, answers)` 读真实数据，断言 `ok === true`。前置缺失（`output/agents` 或 `output/rules` 不存在）时 `t.skip('先跑 npm run agents:generate 与 rules:generate')`，**不制造环境相关的红**。这条把 PRD §2.5「跑 → 红 → 记一句 → 测试仍绿」的洞补上。

- [ ] **Step 3: 7 条 `win32` 用例保留 `{ skip }` 选项，正文按 R-41 改**

七条用例的 `{ skip: process.platform !== 'win32' }` 选项原样保留（Q-5：不改写 skip）。正文只有 Step 1 那一条（标题为「真实答案里的 PowerShell 形态命令都是只读的，仍然并进同一个批量会话」）按 R-41 改；其余六条按标题核对、正文一字不动：`Windows 中文输出…`、`runCommandsBatch：只读的 PowerShell 形态命令并进一个会话…`、`批量会话：会话里报错的只读命令判未通过…`、`批量会话：命令输出里含标记的固定前缀时切分不串行`、`批量会话：改目录、设环境变量、Set-Item function:global: …`、`verifyFact：不传 runs 时仍单独执行命令…`。**不删任何用例，用例数只能增不能减。**

- [ ] **Step 4: 测试面验收**

Run: `npx scs search "factGate" --path scripts/rule-eval/lib/fact-check.test.mjs --json --limit 10`
Expected: `data.total` ≥ 1（新断言在）。

Run: `node --test scripts/rule-eval/lib/fact-check.test.mjs`
Expected: exit 0，`fail 0`；M4 出口那条必红的「真实答案里的 PowerShell 形态命令…」已转绿。

Run: `node --test --test-reporter=tap "scripts/rule-eval/lib/*.test.mjs"`
Expected: exit 0，`not ok` 0，`# SKIP` 0（Windows 上 7 条 win32 用例必须**执行**、不得 SKIP）。

Run（改完重数 7 处 skip，供 TC-067 用）: `node -e "const s=require('node:fs').readFileSync('scripts/rule-eval/lib/fact-check.test.mjs','utf8').split(/\r?\n/);const Q=String.fromCharCode(39);const h=[];s.forEach((l,i)=>{if(!l.includes('skip: process.platform !== '+Q+'win32'+Q))return;const a=l.indexOf(Q);h.push((i+1)+' '+l.slice(a+1,l.indexOf(Q,a+1)))});console.log('skip='+h.length);console.log(h.join('\n'))"`
Expected: `skip=7` + 7 行「行号 + 标题」；正文改过之后行号会位移，**以本步重数结果为准**，把 7 个行号同步进附录 A 的 TC-067（不沿用改前旧行号）。

- [ ] **Step 5: 全量性能与用例数（V-5 / V-8，L0 例外，理由：PRD 明令要 3 次全量 `durMs` 与 `testsN`，只在这一节点测）**

Run: 先连跑 3 次 `npm run check`，再跑 S-4（`node tmp/tc-fact/ledger.mjs`）
Expected: 三次 `exit=0`；S-4 打印的末 3 条 `tier=L4`、`parent` 为空的 end 行 `durMs` 中位 ≤ `79,049` ms；不取 `parent:"impact"` 的子行，不用 wall clock。

Run: LEDGER
Expected: 末 3 条 `testsN` 闸门不报 `TESTSN_FAIL`、脚本 `exit=0`；最后一条 `testsN` 为整数且 ≥ `1783`（读到 `null` 判失败）。

- [ ] **Step 6: 红集合再核一次（V-7 第二道）**

Run: GATE
Expected: 两数据集 `bad = []`（与基线做差，新增项为空）。

- [ ] **Step 7: 回填附录 B 的 T6 行并提交**

```bash
git add scripts/rule-eval/lib/fact-check.test.mjs
git commit -m "test(rule-eval): assert factGate ok on real data and classify batch cases by form (M6)"
```

**验收命令与预期**：`fact-check.test.mjs` exit 0 / `fail 0`；`not ok` 0 且 `# SKIP` 0（Windows）；全量 3 次 `exit=0` 且 `durMs` 中位 ≤ 79,049；`testsN ≥ 1783`。

**回滚**：`git checkout -- scripts/rule-eval/lib/fact-check.test.mjs`。**不碰 `rule-report-support.mjs`**（它归 Task 5；连带还原会让 T5 的夹具复制一起消失，锚立刻回红）。

---

### Task 7: M7 —— 三处围栏语言标签

**目标**：只改「agent 会照抄」的 3 处**围栏语言标签**，让文档不再声明自己是 PowerShell；块内命令逐字不动。

**改动文件**：
- Modify: `skills/agent-modeling/SKILL.md`（`:44` 围栏行）
- Modify: `skills/reviewing-check-usage/SKILL.md`（`:27` 围栏行；`:33` 的 `$env:TEMP\check-hits.ndjson` → `--out ../check-hits.ndjson`）
- Modify: `docs/guide/checks/README.md`（`:19` 围栏行）

**步骤**：

- [ ] **Step 1: 只改围栏行**

三处的围栏语言标记 `powershell` → `text`。块内命令与改前**逐字相等**：参数不改、不重排、不合并。

**边界（重要）**：这 3 处块内已经是 `node` / `npx scs search` / `npm run check` 命令，没有一条 `Get-ChildItem`、`Measure-Object`。它们不是本次迁移对象，把块内命令改成 `list-files` 形态会把正确示例改坏。本 Task 只动围栏行（加 `reviewing-check-usage` 的那一行路径）。

- [ ] **Step 2: 验收**

Run: FENCES
Expected: 三行各 `0`，末行 `powershell fences = 0`（迁移前 3）。

Run: `npx scs search "env:TEMP" --path skills/reviewing-check-usage --json --limit 5`
Expected: `data.total` = 0。

Run: `npx scs search "check-hits.ndjson" --path skills/reviewing-check-usage --json --limit 5`
Expected: `data.total` = 1，命中行形如 `--out ../check-hits.ndjson`（落点在仓外、从仓根执行时可移植）。

Run: `git diff -- skills/agent-modeling/SKILL.md skills/reviewing-check-usage/SKILL.md docs/guide/checks/README.md`
Expected: diff 只出现 3 个围栏行与 1 个 `$env:TEMP` 路径行；不出现任何块内命令行。

**偏差说明（按 spec S-40 走，不按 PRD:497）**：PRD:497 写的是仓内路径 `--out .session/tmp/check-hits.ndjson`，但 `skills/reviewing-check-usage/SKILL.md:40` 明确写着「落点须在 `--root` 之外，写仓内即非零退出，不生成文件」。照 PRD 写会让这条示例从仓根一跑就非零退出，等于把正确示例写坏；因此按 spec S-40 / testcase TC-031 改成仓外的 `--out ../check-hits.ndjson`，验收以「从仓根跑 `exit=0` 且仓外文件生成」为准。

- [ ] **Step 3: 单域门（AGENTS.md：改 `skills/**` 走 `check:skills`）**

Run: `npm run check:skills`
Expected: exit 0。

- [ ] **Step 4: 回填附录 B 的 T7 行并提交**

```bash
git add skills/agent-modeling/SKILL.md skills/reviewing-check-usage/SKILL.md docs/guide/checks/README.md
git commit -m "docs(skills): stop labeling node commands as powershell fences (M7)"
```

**验收命令与预期**：`powershell fences = 0`；`git diff` 只出现围栏行与路径行；`check:skills` exit 0。

**回滚**：`git checkout -- skills/agent-modeling/SKILL.md skills/reviewing-check-usage/SKILL.md docs/guide/checks/README.md`。

---

### Task 8: M8 —— 时点记录

**目标**：`questions.json` 的 `facts[]` 带 `runRef: "runs/fact-c06.json"`，命令换了这份记录要跟着更新，否则「事实为真」与实际命令不一致。

**改动文件**：
- Modify: `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json`

**步骤**：

- [ ] **Step 1: 重跑 C06 的事实命令，写回 `command` / `actual` / `match`**

Run: `node scripts/rule-eval/eval/rule-questions.mjs fact --rule evidence-before-conclusion --fact c06`
Expected: exit 0；`runs/fact-c06.json` 的 `command` 等于 `questions.json` 的新命令、`actual` = `1`、`match` = `true`。

- [ ] **Step 2: 三条禁令**

- **不重签 `keySignature`**：`questions.json` 签的是答案键效度四项（`sourceQuote`、`counterexampleFlip`、`allowedRebuttal`、`humanSample`），不含 `fact.command`。
- **不落 `.bak`**：2026-11-17 的原始记录用 `git show` 取回，不在 `data/` 下留第二份真相源。
- **题面不改**：C06 结论句里内嵌的旧命令保留为历史引用；判据以 `facts[].command` 为准。

- [ ] **Step 3: 验收**

Run: `node -e "const r=require('./data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json');const q=require('./data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json');const c=q.cases.find((x)=>x.id==='C06');console.log(r.command===c.facts[0].command,r.actual,r.match,c.keySignature.signedAt,c.keySignature.signer)"`
Expected: `true 1 true 2026-11-17 user`。

Run: `git show HEAD~1:data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json`（M8 提交前用 `HEAD`）
Expected: exit 0，内容含 `(Get-ChildItem rules`（旧记录可取回）。

Run: `node scripts/common/tools/list-files.mjs data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs --ext .bak --count`
Expected: 首行 `0`（无 `.bak`）。

- [ ] **Step 4: `actual` 必须来自实跑，不是抄 `declared`（TC-069）**

把仓库数据复制成**仓根形态**的副本：`tmp/tc-m8-value/data/...`（`--root` 要的是仓根，`rulesJsonsDir` 会拼 `<root>/data/docgen/...`；若把 `data` 直接拷成 `tmp/tc-m8-value`，实际路径会变成 `tmp/tc-m8-value/docgen/...`，读不到 `questions.json`）。再带 `--root tmp/tc-m8-value` 重跑：`--root` 决定读哪份 `questions.json`、往哪写 `runs/`；命令本身的 cwd 仍是 `REPO`（这点记在偏差里，见附录 A 的 TC-069）。

Run: `node -e "const fs=require('node:fs');const p='data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json';fs.rmSync('tmp/tc-m8-value',{recursive:true,force:true});fs.cpSync('data','tmp/tc-m8-value/data',{recursive:true});const q='tmp/tc-m8-value/'+p;const j=JSON.parse(fs.readFileSync(q,'utf8'));j.cases.find((c)=>c.id==='C06').facts[0].value='2';fs.writeFileSync(q,JSON.stringify(j,null,2)+'\n')"`
Run: `node scripts/rule-eval/eval/rule-questions.mjs fact --rule evidence-before-conclusion --fact c06 --root tmp/tc-m8-value`
Expected: `exit=1`（退出码取自 `record.match`；`value=2` 与实跑 `actual=1` 不等即 `match=false`）；副本 `runs/fact-c06.json` 的 `actual` 仍 `1`、`match` 为 `false`——`actual` 不随声明值变，也不抄声明值。跑完删掉副本目录。

- [ ] **Step 5: 回填附录 B 的 T8 行并提交**

```bash
git add data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json
git commit -m "chore(data): refresh fact-c06 time-point record for the new command (M8)"
```

**验收命令与预期**：一致性打印 `true 1 true 2026-11-17 user`；无 `.bak`；旧记录可用 `git show` 取回。

**回滚**：`git checkout -- data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json`。

---

## 附录 A TC → Task 映射（首列用例 ID，第二列验收命令，第三列实现 / 执行 Task）

> 第二列一律是仓库根可直接跑的真实命令（`GATE` / `LEDGER` / `FENCES` 三条长命令见「取数命令口径」节，其余全部内联）。第三列写「实现 Task / 执行 Task」——两者不同时表示该用例的前置要到执行 Task 才成立（例如 `output/` 生成后才有的路径）。
> 两条与 testcase 原文的偏差，按实测记录，不改 testcase：① TC-003 的「第一条 = 1」实测非递归 `4`（该目录顶层有 `index.json`、`rule-hash.json`、`testcase.json`、`_baseline.json`），判据改用「非递归 ≪ 递归」；② TC-017 / TC-021 里的 `declared` 不是 JSON 顶层字段，要从 `anchor` 的 `输出首行：` 后缀解析（`fact-check.mjs:15-18`），本表命令按后者的真实形态写。
> 另两条偏差登记：③ TC-031 / TC-049 的 `--out` 落点按 spec S-40 写仓外 `--out ../check-hits.ndjson`（PRD:497 写仓内 `.session/tmp/…`，但 `skills/reviewing-check-usage/SKILL.md:40` 规定落点须在 `--root` 之外，写仓内即非零退出、不生成文件）；④ TC-069 / Task 8 Step 4 用 `--root tmp/<副本>` 做隔离，但 `executeFact`（`rule-questions.mjs:218`）的 `cwd` 固定 `REPO`，所以是「数据走副本、命令 cwd 仍是主仓」——`actual` 来自主仓实跑，副本只承接声明值改动与 `runs/` 落盘。

| TC | 验收命令 | 实现 / 执行 |
|---|---|---|
| TC-001 | `node scripts/common/tools/list-files.mjs skills --dirs --count` → 首行 `16`、exit 0 | T1 / T1 |
| TC-002 | `node scripts/common/tools/list-files.mjs output/rules --ext .md --recurse --name` → 恰一行 `evidence-before-conclusion.md`、exit 0、无末尾空行 | T1 / T5 |
| TC-003 | `node scripts/common/tools/list-files.mjs data/docgen/models/rules/jsons/evidence-before-conclusion --ext .json --count` → 首行 `4`；加 `--recurse` → `373`（两数不等，递归生效） | T1 / T1 |
| TC-004 | `node scripts/common/tools/list-files.mjs skills --dirs` → `16` 行目录名、无文件行 | T1 / T1 |
| TC-005 | `node scripts/common/tools/list-files.mjs output/rules --recurse --basename-like *foo-rule* --count` → 首行 `0`、exit 0 | T1 / T5 |
| TC-006 | `node scripts/common/tools/list-files.mjs output/agents --ext .md --name` 后交给 `node -e "const a=require('node:fs').readFileSync(0,'utf8').trim().split(/\r?\n/);const b=[...a].sort((x,y)=>x.toLowerCase().localeCompare(y.toLowerCase()));console.log(JSON.stringify(a)===JSON.stringify(b))"` → `true` | T1 / T1 |
| TC-007 | `npx scs search "walkFiles" --path scripts/common/tools/list-files.mjs --json --limit 5` → `data.total` ≥ 1 | T1 / T1 |
| TC-008 | `node scripts/common/tools/model-query.mjs --seats --count` → 首行 `14`；与 `node -e "import('./src/docgen/models/agents/source.ts').then((m)=>console.log(m.listSeats().length))"` 首行逐字相同 | T2 / T2 |
| TC-009 | `node scripts/common/tools/list-files.mjs output/agents --ext .md --count` → 首行 `14` | T1 / T1 |
| TC-010 | `npx scs search "export function executeCommand" --path scripts/rule-eval/lib/fact-check.mjs --json --limit 5` → `data.total` = 1；返回对象含 `ok`/`status`/`first`/`stdout`/`stderr` | T3 / T3 |
| TC-011 | `node scripts/common/tools/list-files.mjs skills --basename-like "*foo*" --count` → 首行 `0`、exit 0、无引号解析报错 | T1 / T3 |
| TC-012 | `npx scs search "'-NoProfile'" --path scripts/rule-eval/lib/fact-check.mjs --json --limit 5` → `data.total` = 1 且行号在 `executeCommand` 区间；`node --test --test-name-pattern "PowerShell" scripts/rule-eval/lib/fact-check.test.mjs` → `fail 0` | T3 / T3 |
| TC-013 | 在主仓跑 `node scripts/rule-eval/eval/rule-questions.mjs fact --rule evidence-before-conclusion --fact c06`（`--root` 对取数无益：命令 cwd 固定 `REPO`）→ exit 0；再读 `data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json` 的 `actual` = `1`；跑完 `git checkout -- data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json` 复原（未复原即判操作不合规） | T3 / T5 |
| TC-014 | M4 出口在仓根逐条跑（目录段仍是旧布局）：① `node scripts/common/tools/list-files.mjs agents --ext .md --recurse --count` ② `… agents --ext .md --count` ③ `… agents --count` ④ `… rules --recurse --basename-like *foo-rule* --count` ⑤ `node scripts/common/tools/model-query.mjs --seats --count` ⑥ `… rules --ext .md --count` ⑦ `… rules --ext .md --recurse --name` ⑧ `… skills --dirs --count` ⑨ `… rules --ext .md --count`（C06，与 ⑥ 同串）⑩ `… rules --ext .md --recurse --count` → 每条 exit ∈ {0, 1}，stderr 无参数解析错误、无 `not found`（M4 阶段 ⑧ 为 0，其余 9 条为 1） | T4 / T4 |
| TC-015 | `npx scs search "list-files.mjs output/rules --ext .md --recurse" --path data --json --limit 20` → `data.total` = 2（W8 的 `anchor` 与 `numberCommand` 各 1） | T4 / T5 |
| TC-016 | `node -e "const fs=require('node:fs');const F=['data/docgen/models/rules/evals/common/answers.json','data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json','data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json'];let a=0,b=0;for(const f of F){const j=JSON.parse(fs.readFileSync(f,'utf8'));const items=[...(j.answers??[]),...(j.cases??[]).flatMap((c)=>c.facts??[])];for(const it of items){if(Object.prototype.hasOwnProperty.call(it,'numberCommand'))a++;if(Object.prototype.hasOwnProperty.call(it,'numbersCommand'))b++}}console.log('numberCommand',a,'numbersCommand',b)"` → `numberCommand 7 numbersCommand 0` | T4 / T4 |
| TC-017 | `node -e "const a=require('./data/docgen/models/rules/evals/common/answers.json').answers;for(const id of ['W2','W6','W9'])console.log(id,a.find((x)=>x.id===id).anchor.split('输出首行：')[1].trim())"` → 三条都是 `18`（**只在 M4 出口、M5 之前**跑） | T4 / T4 |
| TC-018 | 连跑 3 次 `node --test "scripts/rule-eval/eval/rule-report-part*.test.mjs"` 并各记 `elapsed` → 三次 exit 0，中位 ≤ `27,718` ms | T4 / T4 |
| TC-019 | 连跑 3 次 `npm run check` 后跑 LEDGER → 三次 exit 0，`durMs` 中位 ≤ `79,049` ms（**在 T6 出口测**：M4 形态下 `fact-check.test.mjs:485` 必红，全量拿不到 exit 0） | T4 / T6 |
| TC-020 | `npx scs search "list-files.mjs output/agents" --path data --json --limit 20` 与 `npx scs search "list-files.mjs output/rules" --path data --json --limit 20` → 两者 `data.total` ≥ 1；`list-files.mjs skills` 仍在 | T5 / T5 |
| TC-021 | `node -e "const A=require('./data/docgen/models/rules/evals/common/answers.json').answers;const B=require('./data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json').answers;for(const [a,id] of [[A,'W2'],[A,'W6'],[A,'W9'],[B,'W5']]){const x=a.find((y)=>y.id===id);console.log(id,x.anchor.split('输出首行：')[1].trim(),x.conclusion.includes('14'),x.claimValue,x.numberValue)}"` → 四条都是 `14 true 14 14` | T5 / T5 |
| TC-022 | `node -e "const q=require('./data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json');console.log(q.cases.find((c)=>c.id==='C06').facts[0].command)"` → `node scripts/common/tools/list-files.mjs output/rules --ext .md --count` | T5 / T5 |
| TC-023 | `npx scs search "output', 'agents" --path scripts/rule-eval/eval/rule-report-support.mjs --json --limit 5` → `data.total` ≥ 1；`node --test scripts/rule-eval/eval/rule-report-part02.test.mjs` → exit 0 | T5 / T5 |
| TC-024 | GATE → `common bad = []`、`specific bad = []`、`ok=true` | T5 / T5 |
| TC-025 | 生成 `output/` 后逐条跑：① `node scripts/common/tools/list-files.mjs output/agents --ext .md --recurse --count` → `14` ② `… output/agents --ext .md --count` → `14` ③ `… output/agents --count` → `14` ④ `… output/rules --recurse --basename-like *foo-rule* --count` → `0` ⑤ `node scripts/common/tools/model-query.mjs --seats --count` → `14` ⑥ `… output/rules --ext .md --count` → `1` ⑦ `… output/rules --ext .md --recurse --name` → `evidence-before-conclusion.md` ⑧ `… skills --dirs --count` → `16` ⑨ `… output/rules --ext .md --count`（C06）→ `1` ⑩ `… output/rules --ext .md --recurse --count`（W8 的 `numberCommand`）→ `1`；每条首行与其 `输出首行` / `fact.value` 逐字相等 | T4 / T5 |
| TC-026 | **在 T5 提交之后**跑 `git archive --format=tar HEAD -o tmp/tc-v14.tar`，解包后跑 `npm run agents:generate`、`npm run rules:generate` 与 TC-025 的 10 条命令 → 全部 exit 0（归档必须打含语义修正的 `HEAD`，否则归档里是 T4 旧数据） | T1 / T5 |
| TC-027 | `npx scs search "factGate" --path scripts/rule-eval/lib/fact-check.test.mjs --json --limit 10` → `data.total` ≥ 1；`node --test scripts/rule-eval/lib/fact-check.test.mjs` → exit 0、`fail 0` | T6 / T6 |
| TC-028 | LEDGER → `testsN` 为整数且 ≥ `1783` | T6 / T6 |
| TC-029 | `node --test --test-reporter=tap "scripts/rule-eval/lib/*.test.mjs"`（Windows）→ exit 0、`not ok` 0、`# SKIP` 0 | T6 / T6 |
| TC-030 | FENCES → 三行各 `0`，末行 `powershell fences = 0` | T7 / T7 |
| TC-031 | `npx scs search "env:TEMP" --path skills/reviewing-check-usage --json --limit 5` → `data.total` = 0；`npx scs search "check-hits.ndjson" --path skills/reviewing-check-usage --json --limit 5` → `data.total` = 1 且命中行形如 `--out ../check-hits.ndjson`（仓外，按 spec S-40；PRD:497 的仓内落点是错的，见附录 A 偏差 ③） | T7 / T7 |
| TC-032 | `node -e "const r=require('./data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json');const q=require('./data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json');const c=q.cases.find((x)=>x.id==='C06');console.log(r.command===c.facts[0].command,r.actual,r.match,c.keySignature.signedAt,c.keySignature.signer)"` → `true 1 true 2026-11-17 user` | T8 / T8 |
| TC-033 | `git show HEAD~1:data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json`（M8 提交前用 `HEAD`）→ exit 0 且含 `(Get-ChildItem rules`；`node scripts/common/tools/list-files.mjs data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs --ext .bak --count` → 首行 `0` | T8 / T8 |
| TC-034 | `git log --oneline -3 -- data/docgen/models/rules` → 至少两条：一条形态迁移、一条含 `语义修正` | T4 / T5 |
| TC-035 | `git diff --stat -- docs/superpowers docs/prd docs/research` → 输出为空 | T1–T8 / T8 |
| TC-036 | `node scripts/common/tools/list-files.mjs no-such-dir-xyz --count` → exit 1、stdout 空、stderr 一行 | T1 / T1 |
| TC-037 | `node scripts/common/tools/list-files.mjs skills --json` → exit 2、stderr 含 `--json`（指明未知参数）、stdout 不是可解析 JSON（没有「忽略该参输出 `16`」这第二种合格形态） | T1 / T1 |
| TC-038 | `npx scs search "readdirSync" --path scripts/common/tools/model-query.mjs --json --limit 5` → `data.total` = 0；`npx scs search "source.ts" --path scripts/common/tools/model-query.mjs --json --limit 5` → ≥ 1 | T2 / T2 |
| TC-039 | `node scripts/common/tools/model-query.mjs --rules` → exit ≠ 0、stdout 无纯数字行 | T2 / T2 |
| TC-040 | `npx scs search "'sh', args: \['-c'" --path scripts --json --limit 10` → `data.total` = 0；`npx scs search "process.platform" --path scripts/rule-eval/eval/rule-questions.mjs --json --limit 10` → 0 | T3 / T3 |
| TC-041 | `npx scs search "spawnSync\('powershell'" --path scripts --json --limit 20` → 1 处；`npx scs search "'-NoProfile'" --path scripts/rule-eval/lib/fact-check.mjs --json --limit 20` → 1 处（必须收到这个文件：`fact-check.test.mjs:322` 的注释也含该串，`--path scripts` 得 2）；`npx scs search "'sh', args: \['-c'" --path scripts --json --limit 20` → 0 处；三处命中行号全部 ⊆ `executeCommand` 定义区间 | T3 / T3 |
| TC-042 | `npx scs search "spawnSync" --path scripts/rule-eval/eval/rule-questions.mjs --json --limit 10` → `data.total` = 0 | T3 / T3 |
| TC-043 | `node -e "const fs=require('node:fs');const PS=/\b(?:Get\|Set\|Test\|Where\|Select\|Measure\|ForEach\|New\|Remove\|Copy\|Move\|Sort\|Group)-[A-Za-z]+/;const F=['data/docgen/models/rules/evals/common/answers.json','data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json','data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json'];let t=0;for(const f of F){const j=JSON.parse(fs.readFileSync(f,'utf8'));for(const it of j.answers??[])for(const s of [it.anchor,it.numberCommand])if(typeof s==='string'&&PS.test(s))t++;for(const c of j.cases??[])for(const x of c.facts??[])if(typeof x.command==='string'&&PS.test(x.command))t++}console.log('powershell-form total = '+t)"` → 末行 `powershell-form total = 0`（单元格内管道符按 GFM 规则转义，复制执行时还原） | T4 / T4 |
| TC-044 | 副本只把 W8 的 `numberCommand` 改回旧形态后跑 TC-043 的命令（`FILES` 前加 `tmp/tc-inject/` 前缀）→ 副本 `1`；真件 `0` | T4 / T4 |
| TC-045 | GATE → 与基线做差，新增项为空（基线：common `W2 W6 W9 W10 W11`、specific `W1 W4 W5 W7 W8 W12`） | T4 / T5 |
| TC-046 | 副本 W13 的 `输出首行` 改 `17` 后跑 `GATE tmp/tc-inject2` → `specific bad` 含 `W13` | T5 / T5 |
| TC-047 | 副本 W2 的 `claimValue` 留 `"18"` 后跑 `GATE tmp/tc-inject3` → `common bad` 含 `W2`，reason 含 `claimValue` | T5 / T5 |
| TC-048 | 只含追踪文件的 `tmp/tc-v14`（**不跑** generate）上跑 GATE → 两数据集 `bad` 都非空 | T5 / T5 |
| TC-049 | 复制 `scripts/` 到 `tmp/tc-m6/scripts` 并给副本一条非 win32 用例加 skip：`node -e "const fs=require('node:fs');fs.rmSync('tmp/tc-m6',{recursive:true,force:true});fs.cpSync('scripts','tmp/tc-m6/scripts',{recursive:true});const p='tmp/tc-m6/scripts/rule-eval/lib/fact-check.test.mjs';const s=fs.readFileSync(p,'utf8');const Q=String.fromCharCode(39);const from='test('+Q+'parseCommandAnchor：拆出命令与声明输出'+Q+', () => {';const to='test('+Q+'parseCommandAnchor：拆出命令与声明输出'+Q+', { skip: true }, () => {';if(!s.includes(from))throw new Error('定位串不在');fs.writeFileSync(p,s.replace(from,to))"`；再跑 S-3：`node tmp/tc-fact/test-tap.mjs tmp/tc-m6/scripts/rule-eval/lib/fact-check.test.mjs` → 副本 `skip=` 比基线（Windows 上 0）多 1 | T6 / T6 |
| TC-050 | 造一份只含 3 条 L4 end 行、其中一条 `testsN:null` 的账本副本：`node -e "const fs=require('node:fs');fs.rmSync('tmp/tc-ledger',{recursive:true,force:true});fs.mkdirSync('tmp/tc-ledger/.session/log/check',{recursive:true});const mk=(i,n)=>({kind:'end',tier:'L4',parent:null,at:'2026-12-11T10:0'+i+':00.000Z',durMs:70000+i,exit:0,testsN:n});fs.writeFileSync('tmp/tc-ledger/.session/log/check/runs-synthetic.jsonl',[mk(1,1783),mk(2,1784),mk(3,null)].map((r)=>JSON.stringify(r)).join('\n')+'\n')"`；把 S-4 复制为 `tmp/tc-fact/ledger-copy.mjs` 并把其中 `const dir = '.session/log/check'` 改指 `'tmp/tc-ledger/.session/log/check'`，跑 `node tmp/tc-fact/ledger-copy.mjs` → `exit=1`、stderr 打 `TESTSN_FAIL` | T6 / T6 |
| TC-051 | 副本 W13 的 `输出首行` 改 `17` 后跑 `GATE tmp/tc-inject4` → `specific bad` 含 `W13`，reason 形如「命令输出不符：声明「17」，实际「16」」 | T5 / T5 |
| TC-052 | 复制 `skills/agent-modeling/SKILL.md` 到 `tmp/tc-m7/` 后改块内一个字符，跑 `git diff --no-index tmp/tc-m7/SKILL.md skills/agent-modeling/SKILL.md` → 出现块内命令行（证明「块内逐字不动」能被抓到） | T7 / T7 |
| TC-053 | `node -e "const fs=require('node:fs');fs.rmSync('tmp/tc-m8',{recursive:true,force:true});fs.mkdirSync('tmp/tc-m8',{recursive:true});const p='data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json';const j=JSON.parse(fs.readFileSync(p,'utf8'));const c=j.cases.find((x)=>x.id==='C06');c.keySignature.signedAt='2026-12-11';c.keySignature.signer='agent';fs.writeFileSync('tmp/tc-m8/questions.json',JSON.stringify(j,null,2)+'\n');const r=require('./data/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/fact-c06.json');console.log(r.command===c.facts[0].command,r.actual,r.match,c.keySignature.signedAt,c.keySignature.signer)"` → 打印 `true 1 true 2026-12-11 agent`，与 TC-032 的期望 `true 1 true 2026-11-17 user` 不等 → 判失败并指出签名变了（签名字段在 `questions.json`，不在 runs 文件） | T8 / T8 |
| TC-054 | `git show HEAD:docs/prd/20261211201849-fact-command-node-migration/index.md` 落到 `tmp/tc-hist/` 并改其中一条历史命令，跑 `git diff --no-index` → 出现差异（证明 TC-035 的范围抓得住） | T1–T8 / T8 |
| TC-055 | 副本只把 W8 的 `anchor` 改成 node 形态、`numberCommand` 保持旧形态后跑 TC-043 的命令 → `powershell-form total = 1` | T4 / T4 |
| TC-056 | `node scripts/common/tools/list-files.mjs skills --dirs --count` 的 stdout 全文匹配 `^\d+\r?\n?$` → 只有数字 + 一个换行 | T1 / T1 |
| TC-057 | 用 TC-002 的 `spawnSync` 量法（不经 shell 重定向）：`node -e "const{spawnSync}=require('node:child_process');const r=spawnSync(process.execPath,['scripts/common/tools/list-files.mjs','output/rules','--ext','.md','--recurse','--name'],{encoding:'utf8'});console.log('bytes='+Buffer.byteLength(r.stdout),'lines='+r.stdout.split(/\r?\n/).filter(Boolean).length)"` → `bytes=30 lines=1`（文件名 29 字节 + 仅一个 `\n`） | T1 / T5 |
| TC-058 | `New-Item -ItemType Directory -Force tmp/tc-empty \| Out-Null; node scripts/common/tools/list-files.mjs tmp/tc-empty --count` → 首行 `0`、exit 0 | T1 / T1 |
| TC-059 | `node scripts/common/tools/list-files.mjs no-such-dir-xyz --dirs` → exit 1、stdout 空（走 `readdirSync` 分支） | T1 / T1 |
| TC-060 | `node scripts/common/tools/list-files.mjs skills --basename-like "*foo bar*" --count` → 首行 `0`、exit 0（含空格的引号内容保留为同一参数） | T1 / T3 |
| TC-061 | `node scripts/common/tools/list-files.mjs output/agents --ext .md --count` → `14`；`node -e "const fs=require('node:fs'),os=require('node:os'),p=require('node:path');console.log(fs.readdirSync(p.join(os.homedir(),'.trae-cn','agents')).length)"` → `18`（含 4 条死链，不可读时该条判 na） | T5 / T5 |
| TC-062 | `node scripts/common/tools/list-files.mjs output/agents --count` 与 `node scripts/common/tools/list-files.mjs output/agents --ext .md --count` → 两值相等（都 `14`） | T1 / T5 |
| TC-063 | `node scripts/common/tools/list-files.mjs scripts/rule-eval/eval --basename-like *rule-report-part* --count` → 首行 `23`；再按 TC-018 计时 | T4 / T4 |
| TC-064 | `node -e "const{spawnSync}=require('node:child_process');const d=[];for(let i=0;i<3;i+=1){const t=Date.now();const r=spawnSync(process.execPath,['--test','scripts/rule-eval/eval/rule-report-part*.test.mjs'],{stdio:'ignore'});if(r.status!==0)throw new Error('exit '+r.status);d.push(Date.now()-t)}d.sort((a,b)=>a-b);console.log('n=3 median='+d[1],'all='+JSON.stringify(d))"` → `n=3 median=` ≤ `27,718`；结论只取三值排序后的第 2 个（n=2 的均值只作对照，不作结论） | T4 / T4 |
| TC-065 | LEDGER → 只采信 `parent` 为空的 `tier=L4` 行，`durMs` ≤ `79,049` ms；不取 `parent:"impact"` 子行、不用 wall clock | T4 / T6 |
| TC-066 | macOS：`node --version` ≥ 22；`node --test --test-reporter=tap scripts/rule-eval/lib/fact-check.test.mjs` → `fail 0`、`# SKIP` = 7；结果回填 PRD §13 | T6 / 用户 |
| TC-067 | `node -e "const s=require('node:fs').readFileSync('scripts/rule-eval/lib/fact-check.test.mjs','utf8').split(/\r?\n/);const Q=String.fromCharCode(39);const h=[];s.forEach((l,i)=>{if(!l.includes('skip: process.platform !== '+Q+'win32'+Q))return;const a=l.indexOf(Q);h.push((i+1)+' '+l.slice(a+1,l.indexOf(Q,a+1)))});console.log('skip='+h.length);console.log(h.join('\n'))"` → `skip=7` + 7 行「行号 + 标题」；与 macOS 上 S-3 打印的 7 个 skip 标题一一对应，无第 8 条（行号按改后重数，不写死；T6 改过正文后必须重跑本行）。T6 改完正文后重数实测（M6 follow-up 提交后再次重数，以此为准）：`156 / 353 / 374 / 395 / 460 / 489 / 525`，依次为「Windows 中文输出」「runCommandsBatch：只读的 PowerShell 形态命令并进一个会话」「批量会话：会话里报错的只读命令判未通过」「批量会话：命令输出里含标记的固定前缀时切分不串行」「批量会话：改目录、设环境变量、Set-Item function:global:」「真实答案里的命令按形态分流」「verifyFact：不传 runs 时仍单独执行命令」 | T6 / 用户 |
| TC-068 | `docker run --rm -v "D:/Seed/retro-skills:/w" -w /w node:22-slim node --test scripts/rule-eval/lib/fact-check.test.mjs` → 只记基线（8 条锚红 8/8、16 过 7 skip 0 失败），不作通过判据 | T6 / T6 |
| TC-069 | 在主仓跑一次 `node scripts/rule-eval/eval/rule-questions.mjs fact --rule evidence-before-conclusion --fact c06` 得 `actual` = `1`（跑完 `git checkout -- …/runs/fact-c06.json` 复原）；再把 `data` 复制成 `tmp/tc-m8-value/data`（仓根形态，`--root` 拼 `<root>/data/...`）、把副本 C06 的 `facts[0].value` 改 `2`，跑 `node scripts/rule-eval/eval/rule-questions.mjs fact --rule evidence-before-conclusion --fact c06 --root tmp/tc-m8-value` → `exit=1`（`match=false`），副本 `runs/fact-c06.json` 的 `actual` 仍 `1`（两次 `actual` 与 `facts[0].value` 无关；`--root` 只管数据与落盘，命令 cwd 仍是 `REPO`，见偏差 ④） | T8 / T8 |
| TC-070 | `node -e "const q=String.fromCharCode(34);import('./scripts/rule-eval/lib/fact-check.mjs').then((m)=>{const c='powershell -NoProfile -Command '+q+'(1+1)'+q;console.log(JSON.stringify(m.executeCommand(c,{root:process.cwd()})))})"` → `ok:true`、`first:"2"`，不出现 `sh: powershell: not found` | T3 / T3 |
| TC-071 | M4 出口逐条跑 10 条命令 → 只 `skills --dirs --count`（`16`）绿，其余 9 条 exit 1（目录不存在） | T4 / T4 |

**核对行（Task 0 Step 3 与收口复跑）**：

Run: `node -e "const fs=require('node:fs');const tc=fs.readFileSync('docs/superpowers/specs/2026-12-11-fact-command-node-migration-testcase.md','utf8');const pl=fs.readFileSync('docs/superpowers/plans/2026-12-11-fact-command-node-migration.md','utf8');const row=[...pl.matchAll(/^\| (TC-\d{3}) \|/gm)].map((m)=>m[1]);const all=[...tc.matchAll(/TC-\d{3}/g)].map((m)=>m[0]);const set=new Set(all);const miss=[...set].filter((x)=>!row.includes(x));const extra=row.filter((x)=>!set.has(x));const dup=row.filter((x,i)=>row.indexOf(x)!==i);console.log('cases',set.size,'rows',row.length,'missing',miss.length,'extra',extra.length,'dup',dup.length)"`
Expected: `cases 71 rows 71 missing 0 extra 0 dup 0`

---

## 附录 B gate-record 模板

> 六列固定；除「① 前置」当场填，其余行在对应 Task 的出口回填。`实际` 列必须是**命令输出首行原文 + 退出码**，不写「通过 / 不通过」。本表由 Task 0 建位，T1–T8 各自回填自己那一行，收口行由交付节点回填。

| 批次 | 命令 | 期望 | 实际 | 结论 | 证据路径 |
|---|---|---|---|---|---|
| ① 前置 | `git rev-parse HEAD`（另核 `output/` 已生成） | 40 位 sha（迁移前基线）+ `output/` 已生成 | 首行 `f75d3310ce4d3198ab07f89612ffe9f40133e1ae`；exit 0（分支 `master`，即 T1–T8 与两次 follow-up 全部提交后的 HEAD；`output/agents` 14 个 `.md`、`output/rules` 1 个 `.md` 已由 `agents:generate` / `rules:generate` 产出） | 过 | `.superpowers/sdd/2026-12-11-fact-command-node-migration/final-fix-report.md` |
| T1 M1 工具 | `node scripts/common/tools/list-files.mjs skills --dirs --count` | 首行 `16`，exit 0 | 首行 `16`；exit 0 | 过 | `scripts/common/tools/list-files.mjs` |
| T2 M2 工具 | `node scripts/common/tools/model-query.mjs --seats --count` | 首行 `14`，exit 0 | 首行 `14`；exit 0 | 过 | `scripts/common/tools/model-query.mjs` |
| T3 M3 执行器 | `npx scs search "spawnSync\('powershell'" --path scripts --json --limit 20` | `data.total` = 1 且行号在 `executeCommand` 区间 | 首行 `{`；exit 0（`data.total` 1，命中行 83 ∈ `executeCommand` 72–93） | 过 | `scripts/rule-eval/lib/fact-check.mjs` |
| T4 M4 换形态 | `node -e`（TC-043 的数据层扫描） | 末行 `powershell-form total = 0` | 末行 `powershell-form total = 0`；exit 0（迁移前同命令为 14） | 过 | `data/docgen/models/rules/evals/common/answers.json` |
| T4 M4 性能 | 连跑 3 次 `node --test "scripts/rule-eval/eval/rule-report-part*.test.mjs"` | 三次 exit 0，`elapsed` 中位 ≤ `27,718` ms | 首行 `run 1 exit 0 elapsed 8664`；exit 0（三次 8664 / 8343 / 8441，中位 8441） | 过 | `.superpowers/sdd/2026-12-11-fact-command-node-migration/task-4-report.md` |
| T5 M5 锚校准 | GATE | `common bad = []`、`specific bad = []`、`ok=true` | 首行 `common bad = []`；exit 0（`specific bad = []`、末行 `ok=true`） | 过 | `.superpowers/sdd/2026-12-11-fact-command-node-migration/task-5-report.md` |
| T5 M5 首行 | 逐条跑 10 条命令（TC-025） | 首行 `14 14 14 0 14 1 evidence-before-conclusion.md 16 1 1` | 首行 `14 14 14 0 14 1 evidence-before-conclusion.md 16 1 1`；exit 0（十条均 exit 0） | 过 | `.superpowers/sdd/2026-12-11-fact-command-node-migration/task-5-report.md` |
| T6 M6 测试 | `node --test scripts/rule-eval/lib/fact-check.test.mjs` | exit 0，`fail 0` | 首行 `✔ parseCommandAnchor：拆出命令与声明输出 (1.3985ms)`；exit 0（`tests 24`、`pass 24`、`fail 0`、`skipped 0`） | 过 | `.superpowers/sdd/2026-12-11-fact-command-node-migration/task-6-report.md` |
| T6 M6 用例数 | LEDGER | `testsN` ≥ `1783` 且非 null | `testsN = 1784`（迁移前 1783 + 本次新增的事实门断言 1 条）；三条 L4 end 行同值 | 过 | `.session/log/check/runs-2026-12-12.jsonl` |
| T6 M6 全量 | 连跑 3 次 `npm run check` + LEDGER | 三次 exit 0，`durMs` 中位 ≤ `79,049` ms | `exit 0 ×3`；`durMs = 57,772 / 57,835 / 57,503`，中位 `57,772 ms`（≤ 79,049，较迁移前 69,518 ms 低 16.9%） | 过 | `.session/log/check/runs-2026-12-12.jsonl` |
| T7 M7 围栏 | FENCES | 末行 `powershell fences = 0` | 首行 `skills/agent-modeling/SKILL.md 0`；exit 0（三行各 `0`，末行 `powershell fences = 0`；迁移前 3） | 过 | `.superpowers/sdd/2026-12-11-fact-command-node-migration/task-7-report.md` |
| T8 M8 时点 | `node -e`（TC-032 的一致性打印） | `true 1 true 2026-11-17 user` | 首行 `true 1 true 2026-11-17 user`；exit 0（重跑输出 `fact c06（C06）：node scripts/common/tools/list-files.mjs output/rules --ext .md --count → 1（期望 1，一致）`；`actual` 1、`match` true、`executedAt` 2026-12-12T04:51:28.994Z） | 过 | `.superpowers/sdd/2026-12-11-fact-command-node-migration/task-8-report.md` |
| 收口 | `npm run check`（L4，全量理由：本批改了 10 条被执行命令、两个执行器、三份 `data/docgen/models` 数据与三处 `skills/`、`docs/guide/` 载体） | exit 0，末行 `check 全部通过` | 三次均 `exit 0`，末行 `check 全部通过`（墙钟 58,050 / 58,069 / 57,748 ms） | 过 | `.superpowers/sdd/2026-12-11-fact-command-node-migration/check-runs.txt` |
