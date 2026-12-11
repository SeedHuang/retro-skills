---
name: reviewing-check-usage
description: Use when 要审 check 使用点（命令存在、档位合理、节点与出处齐、凭证可复算）。Do not use for 写 check 命令或替用户跑检查。
---

# reviewing-check-usage

审 check 使用点：命令是否存在、档位是否落在映射区间、节点与出处是否齐、凭证能否复算。

## 依赖

需要 scs >= 0.3.0：判据与取数命令都写在本技能正文里，取数用 `npx scs search`；不调其他技能、不自带脚本。

## 范围

存量行不回填；只审本次 diff 碰到的使用点。基线不写死：取「取数（scs search）」节第 1 条命令打印的 `total`，每次审核现取，不抄旧数。
使用点 = 执行性指令行即入集：一行只要对执行者构成「跑哪条 check」的指令就计入，不再要求该行自带节点词与证据形态（缺节点词按 C3 判、缺证据形态按 C5 判，与入集无关）。
活载体 = `skills/**`、`docs/prd/**`、`docs/guide/**`、`README.md`、`skilldependencies/**`、`src/docgen/models/**`；准活载体 = `docs/superpowers/**`（只审本次 diff 碰到的行，不回填）；`docs/devworkflows/**`、`docs/research/**`、`docs/handoffs/**`、`docs/reports/**`、`.session/**` 不取点（`docs/reports/check-keys.jsonl` 按单文件豁免只读校验）。取点正则 `npm run check|npm run check:quick|npm run check:impact|check-all\.mjs`。
封闭豁免清单（命中取点正则但不算使用点，只有这五类）：描述句（讲某档 / 某门是什么）、等价说明（同段对同一命令的重复引用）、定义行（档位 / 节点 / 键 / 判据的定义）、记录行（凭证、账本、报告里的记录）、本技能自指（本文件的判据举例与命令示例）。
全仓使用点不得成批改写（既有行语义未变却被改写 → 判 P1，C2b）；行数除本次新增外不得减少，比基线少 ≥1 行且无替代命令 / 删因 → 判 P1（C2b）。
`docs/reports/check-keys.jsonl` 单文件豁免：只读校验（作 C9 复算的读取面），不取使用点。

## 取数（scs search）

五条命令覆盖五种取数：清单 / 只数 / 落盘 / 单载体 / 分页。`$EX` 指被排除的目录（本批次 PRD 目录自身等），不排除就会把它的命令行算进基线。

```powershell
# 1 清单（基线来源）：逐行列命中并给 total / files，基线取这里的 total
npx scs search "npm run check|npm run check:quick|npm run check:impact|check-all\.mjs" --path skills docs/prd docs/guide README.md skilldependencies src/docgen/models --json --limit 1
# 2 只数：只要文件清单与 total，不拉正文（--files-only 须与 --json 同用）
npx scs search "npm run check" --root . --json --files-only --limit 1
# 3 落盘：明细写仓外 NDJSON，终端只留摘要
npx scs search "npm run check|check-all\.mjs" --root . --exclude $EX --out $env:TEMP\check-hits.ndjson
# 4 单载体：把根收到一个文件或一个目录
npx scs search "npm run check" --path skills/reviewing-check-usage/SKILL.md --json --limit 20
# 5 分页：total 大于 shown 时按 next_offset 用 --offset 续页
npx scs search "npm run check|check-all\.mjs" --path skills docs/guide README.md --json --limit 50 --offset 50
```

`--out` 三条约束（缺一条取数结果不可信）：落点须在 `--root` 之外（写仓内即非零退出，不生成文件）；不覆盖已有文件（目标存在即非零退出，原文件字节不变）；本仓约定：`--files-only` 只配 `--json` 用，不搭 `--out`（现装 scs 0.3.0 不拒绝这种组合，落盘结果以 `--out` 为准）。
`--include` 的陷阱：它只做过滤、不缩根，且无 `/` 的模式按 basename 匹配（`--include "SKILL.md"` 会命中所有目录下的同名文件）。要把根收到某个目录用 `--path`，别指望 `--include`。

## 输入开关（默认关）

| 开关 | 范围 |
|---|---|
| `--commit <sha>` | 单个提交 |
| `--range <from>..<to>` | 提交区间 |
| `--path <p>` | 指定载体路径 |
| `--all` | 全仓活载体 |

`--worktree` 与上面任一并用时，额外纳入未提交改动；单独给出时等同 `--all` 再纳入未提交改动。

## 档位

命令档按 `package.json` 的 `scripts` 反查，五档：
L0 定向验证（不跑 check、不写账本：`npx scs search` 查引用面、跑受影响的测试文件、单个域门、或直接跑目标 script）；L1 域门 `npm run check:<域>`（只跑该域 checker，秒级）；L2 `npm run check:quick`（跳非测试段；仅在改动不命中全局输入时是十几秒，命中会升级全量）；L3 `npm run check:impact`（影响面，数十秒）；L4 `npm run check`（全量，约 70 秒）。

路径映射档取 `node scripts/common/tools/check-impact.mjs --files <paths> --plan` 的可观察输出：出现「本会升级全量」→ L4；输出含「未执行（没有检测到改动文件」→ 不跑；其余（列出改动文件与「受影响测试 M / T」）→ L3。源是该脚本的 `classify()`，本技能不列路径分类表，避免第二份真相。
改动面只含 `docs/**` 的正文 / 表格 / 锚点、单个 `skills/**` 文档，或 `package.json` 的单条 script 注册时，路径映射档为 **L0（定向验证）**：不跑 check，改用 `npx scs search` 查引用面（删 `index.md` 或改目录时加 `scs doc tree --dir docs/prd --require-index --json`）、`npm run check:skills`、或直接跑该 script。这类改动在提交 / 批出口节点用 L0 即合规，不判低配。

## 判据 C1–C9

### C1 必要性

出处类别 ∈ {MAP3, RULE, SELF, PRD}（四值闭集）；新增行缺出处行或类别枚举外（如 `SPEC`）判 P1。
出处写法示例：`出处：MAP3（§3 映射表）`、`出处：RULE（<规则名>）`、`出处：PRD（<验收栏路径>）`。
出处须同时带具体值（MAP3 写节号 / RULE 写规则名 / PRD 写验收栏路径 / SELF 写「本技能自带判据」）；缺具体值判 P1。
SELF 须紧随至少 1 行判据原文（含命令 + 退出码或阈值），否则判 P1。
PRD 载体不得出现执行性指令行（取数方式列 / 批次出口与验收判据内机判命令 / 引用他文原文三类不计；改写原文或祈使句不适用豁免）。

### C2a 档位合理

命令档 ≥ 应有档 = max(路径映射档, 节点下限)；高于应有档（高配）须同段写理由，否则 P1；低于应有档（含低于路径映射档）判 P1；低于节点下限归 C3。
路径映射档为「不跑」时按纯节点下限定档。
L4 另受 C2c 约束：L4 不适用本条「高配须写理由」的口子，只在送审 / 交付且带全量理由时成立。
例外：diff 命中全局输入（判定源 = `scripts/common/tools/check-impact.mjs` 的 `GLOBAL_FILES` / `GLOBAL_PREFIXES`；如 `scripts/check-all.mjs`、`scripts/common/lib/**`、`data/**`；`package.json` 仅在其 `scripts` 之外的键有改动时才算全局输入）且节点为提交 / 批出口时，路径映射档的 L4 按 L3 记（commit message 写「路径映射升级全量、按 L3 记账」），不判低配；送审 / 交付仍为 L4 并写全量理由。

### C2c 全量闸

L4（`npm run check`）只在送审 / 交付节点允许；提交 / 批出口出现 L4 判 P1。
改动面只含 `docs/**` 的正文 / 表格 / 锚点、单个 `skills/**` 文档，或 `package.json` 的单条 script 注册时，提交 / 批出口节点同样**不得跑 L4**，出现即判 P1；替代验证：`npx scs search` 查引用面，加对应单门（如 `npm run check:skills`，或直接跑新注册的 script）。
送审 / 交付的 L4 行须同段写 `全量理由：<可核事实>`（跨三域改动 / 改了门禁或检查工具自身 / 发布前），缺判 P1。
同一 diff 内 L4 使用点（只计新增或改档的）≤1 条；超出判 P1，合并到节点最强的一条。
C2c 优先出卡，C7 不再对同一行重复出 P2。

### C3 节点

节点 ∈ {提交, 批出口, 送审, 交付}；提交 L0–L3 / 批出口 L0–L3 / 送审与交付 = L4；无节点或命令档越出该区间判 P1。L4 另受 C2c 约束（提交 / 批出口不得用 L4）。
L0 是否成立看一条：改动面能列出对应的定向命令，且该命令覆盖了改动面。列不出（跨模块改动、改了公共契约、改了门禁自身）时按路径映射档判。
本条只判**已存在**的使用点档位是否越界，不要求每个节点都必须有使用点；用户没要求时可以不跑，不判低配。

### C2b 删降档

diff 的 `-` 行删/降档，须同一 diff 有替代命令，或 commit message / 同段写删因，否则 P1。

### C5 可判

命令原文 + 退出码或末行；L1/L2 可只给命令；「确保通过」判 P2；判 P2 时修改意见仍须给可替换的完整行。

### C6 取证

七字段：命令 / 实际执行档 / 改动路径集 / 申报人 / 时点 / 依据 / `run`；缺字段 P2；实际执行档＜应有档、路径集不覆盖 diff、超出部分不在 plan 白名单，均判 P1。

`run` = 该次审核所依据的 `check-run-log` 运行 id（`.session/log/check/runs-*.jsonl` 里同 id 的 `start`/`end` 对；键不含 `run`，它只作追溯）。三条口径：① 凭证写入时同次运行已落盘 → 抄该 id；② 无运行（只跑 `--plan` 分类、人工判、或日志功能上线前）→ 写 `null`，并在「依据」写明原因；③ 回填历史行时按「commit 时间之前最近一次同档运行」绑定，并在「依据」注明这是按规则回绑、不是直接证据。

### C7 去重

同文件同节点 ≤1 条；跨载体同键走凭证载体数组；正文不写跨文件指针；重复或写跨文件指针判 P2。
在 --commit / --range 模式退化为只判同 diff 内重复，输出写「同文件未判」。
同窗多动作合并为一条；重复项的修改意见写「保留节点最强的一条，另一条删并注明已在 <节点> 跑过」。

### C9 凭证可复算

五元组重算 sha1 = key、载体原文含命令、commit 是 HEAD 祖先；任一不满足 P1。

### C4 / C8

C4：命令名不在 `package.json` scripts → P0。
C8：`scripts/**` 内 spawn `npm run check` / `check-all.mjs` → P0。

## 键与凭证

key = sha1(UTF-8(normalize(命令 + 节点 + 出处类别 + 应有档 + 证据形态)))
五元组按固定顺序 `命令|节点|出处类别|应有档|证据形态` 以半角 `|` 连接，normalize 后整体入 sha1；spec 未定分隔符，此处为本技能唯一口径。
节点归一：提交前 / 交付前 / 送审前 / 合并前 → 提交 / 交付 / 送审 / 交付；未归一即键不可复算。
normalize：trim → 压空白 → 去反引号 → 英文小写 → 全角转半角 → 参数排序。
证据形态二值：`exit` 或 `末行`；命令原文 / 退出码 / 末行内容只写凭证非键字段，抄漏即键变（C5 重跑）。
凭证：`docs/reports/check-keys.jsonl`，一行一次审核；字段 key / 载体[{path,line,命令原文}] / 五元组 / 出处具体值 / 实际执行档 / 改动路径集[] / 申报人 / 依据 / run（`check-run-log` 运行 id；无运行写 null + 原因） / status(pass|fail) / stale(是|否，仅展示，不参与放行) / verdict / at / commit。
沿用：同键末行 status=pass → 记「沿用」并写进输出；fail 不沿用。
未命中或键变 → 回落完整审核（证据形态变只重跑 C5），不判 P1，审核后追加 1 行；复算不等、载体原文不含命令、commit 不可达仍按 C9 判 P1。
同键二次命中不新增行，只把载体数组扩到 2 项；同键多行取文件末行（同 at 取靠后行）。
键含应有档（= max(路径映射档, 节点下限)）：同命令同节点但应有档不同 → 键不同，不得沿用。
needs_manual（新增 checker 是否自带测试）不查凭证，强制完整审核一次；该情形应有档固定 L4（带测试也不降 L3），输出标注「需人工确认新增 checker 是否自带测试」。

## 失败面

- 输入非法：未知 sha / 区间端点 / 路径 → 退出码 ≠ 0，stderr 指明是哪一项非法（未知 sha / 端点 / 路径），不猜，不出汇总行。
- --worktree 默认关：不加开关只审已提交改造，两次运行都不改工作树。
- 用户否决：记 `跳过（用户否决）`，不写凭证行，汇总行审核计数记 0、放行 记 否（跳过不构成放行依据），不并入空态。

## 输出

k = 键重算或凭证反查不一致的条数（只记复算不一致，不记合理性判断）；k > 0 阻断放行。

### 汇总行

`check-usage 审查：范围 <X>；使用点 N；审核 (P0 )?a / (P1 )?b / (P2 )?c；核对不一致 k；放行 <是|否>`

### 空态

文件数 0 或使用点 0 → 跳过 C1–C7，仍跑 C4/C8/C9。
全 ok 写 `审核 0 / 0 / 0`、`核对不一致 0`、`放行 是`；出现 P0 时写 `审核 P0 <n> / 0 / 0` 且 `放行 否`，不得用带标签形态。
`C4/C8/C9: ok|red` 另起一行写在汇总行之后，不得并入汇总行（汇总行以 `放行 <是|否>` 收尾）。

### 放行判定

`a = b = k = 0` → 是；否则否（P2 只记数、不阻断放行）。

### 问题卡

问题卡 6 列：严重度 / 位置 / 原文 / 判据 / 问题 / 修改意见。
「修改意见」列须给可替换的完整行（含命令 + 节点词 + 证据形态），散文式建议判红。

表头固定如下，列名逐字、顺序不变，行按 P0→P2 排序：

| 严重度 | 位置 | 原文 | 判据 | 问题 | 修改意见 |
|---|---|---|---|---|---|
