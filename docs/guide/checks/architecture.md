# check 技术设计

> 适用范围：`d:\Seed\retro-skills`，分支 `master`
> 回答目标：三个 check 入口怎么选路、一次全量按什么顺序执行、测试与账本怎么组织、哪些机制防止误判
> 不在本文：某个具体门的判据（看各门文件头）、某个技能的审核规则（看对应 SKILL.md）

## 1 入口与五档

| 档 | 入口 | 跑什么 | 典型耗时 |
|---|---|---|---|
| L0 | 不跑 check | `npx scs search` 查引用面、跑受影响的测试文件、单个域门、或直接跑目标 script；不写账本 | 秒级 |
| L1 | `npm run check:<域>` | 单个域门，经 `scripts/common/tools/check-l1.mjs` 记账后执行 | 毫秒级 |
| L2 | `npm run check:quick` | `tsc` + 受影响测试 | 改动干净时数秒；命中全局输入会升级全量 |
| L3 | `npm run check:impact` | 非测试段全跑 + 受影响测试 | 中位 11 秒 |
| L4 | `npm run check` | `scripts/check-all.mjs` 全量 | 中位 77 秒（批量会话改造后 72 秒） |

L0 不是 check 入口，是「这次不跑 check」的档：改动面能列出覆盖它的定向命令时用它（文档正文、单个技能文档、一条 npm script、或跑受影响的测试文件）。L0 不产生账本行，`byTier` 里看不到它。

L2 与 L3 是同一个脚本的两个分支：`scripts/common/tools/check-impact.mjs`，由 `--quick` 区分。

## 2 一次全量的时序

```mermaid
sequenceDiagram
    autonumber
    participant U as 调用方
    participant C as check-all.mjs
    participant F as fingerprint.mjs
    participant L as check-run-log.mjs
    participant D as 42 个 runCheck 门
    participant T as node --test
    participant S as .session/log/check

    U->>C: npm run check
    C->>F: computeFps({ root })
    F-->>C: { fps, fpsDate, parts, error }
    Note over C: error 非空时 fps 传 null<br/>打印「本次不复用」后照常跑
    C->>L: startCheckRun({ tier: L4, mode: check, fps })
    L->>S: 写 start 行 + latest.json（仅真跑完的 end 才写）
    C->>L: archive({ root })
    Note over L,S: 超过 90 天的日分片按月打包为 gz<br/>失败只警告，不影响 check
    C->>C: 生成前置门（output/ 四个目录缺失即退出）
    C->>C: [doc-tree] docs/prd 结构门
    C->>C: ① 语法 node --check、①b tsc、①c 预算、①d 终态
    C->>T: ② 全仓测试（默认并发 8）
    T-->>C: TAP 汇总（# tests / # fail）
    C->>L: logGateRun('tests', durMs, exit)
    C->>D: 42 个门依次执行
    D-->>C: 首行 + 退出码
    C->>C: ③ 技能守卫、④ markdown、⑤ .session、⑥ 观察产物、⑦ 可观察判据
    C->>L: end 行（durMs / exit / testsN / fps）
    C-->>U: check 全部通过 / check 未通过
```

要点：

- 指纹**先于**账本入口计算（`check-all.mjs:49`）。账本 start 之后的写入不该算进「本轮的输入」。
- `start` / `end` 成对：前置门退出也会留下这一对，账本里缺段才看得出「没跑到」。
- 任意一段失败即 `failed = true`，末行打 `check 未通过`，退出码非 0。

## 3 `check:impact` 怎么选路

```mermaid
flowchart TD
    A["改动文件集<br/>git diff HEAD + 未跟踪"] --> B{"命中全局输入？<br/>package.json 看 diff<br/>data/、scripts/common/lib/ 等"}
    B -- 是 --> Z["升级全量 check-all"]
    B -- 否 --> C{"有无法归类的路径？"}
    C -- 是 --> Z
    C -- 否 --> D["求受影响测试<br/>import 闭包 ∪ 源码文本命中"]
    D --> E{"affected 为空<br/>且改了 src/ 或 scripts/？"}
    E -- 是 --> Z
    E -- 否 --> F{"--quick？"}
    F -- 是 --> G1["tsc --noEmit + 受影响测试"]
    F -- 否 --> G2["check-all --skip-tests + 受影响测试"]
    G1 --> H["写 gate=test-seg 与 end 行"]
    G2 --> H
    Z --> H
```

关键判据：

| 判据 | 实现位置 | 说明 |
|---|---|---|
| 全局输入 | `check-impact.mjs:87` `classify()` | `package.json` 走单独判定（下一节） |
| `package.json` 只改 scripts | `check-impact.mjs:95` `isGlobalInput()` + `package-json-diff.mjs` | 去掉 `scripts` 后深度相等才不升级；任何异常都按全局输入 |
| 受影响测试 | `check-impact.mjs:179-210` | import 闭包 ∪ 文本命中；`affected=0` 且改了代码时升级，防发现面缺口 |
| L1/L2 记账 | `check-l1.mjs` | 只写账本，不改判定 |

### 3.1 输出怎么读

| 输出 | 含义 | 处置 |
|---|---|---|
| `[impact] 受影响测试 N / T 个文件` + `impact 通过（L3：…）` | 只跑了受影响测试 | 可提交；不等于交付放行，末行自述「交付请以 npm run check 全量为准」 |
| `[impact] 升级全量：改动命中全局输入：<文件>` | 它自己转去跑全量，退出码就是全量的结果 | 不用再补一次全量 |
| `impact 未执行（没有检测到改动文件）` | 什么都没跑 | 不能当成通过 |

成本：

| 情形 | 耗时 |
|---|---|
| 正常选路（中位，54 次样本） | 11,135 ms |
| 只改 `package.json` 的 `scripts` | 18,003 ms（段 1 + 9 个测试） |
| 升级全量时 | 约 72 秒（批量会话改造后） |

`check:quick` 只比 impact 少跑段 1，但命中全局输入时同样升级全量。日常自检用 impact，不用 quick。

## 4 `package.json` 的全局判定

```mermaid
flowchart TD
    A["改动列表含 package.json"] --> B{"git show HEAD:package.json<br/>成功？"}
    B -- 否 --> Z["按全局输入处理"]
    B -- 是 --> C{"工作区 package.json<br/>可读？"}
    C -- 否 --> Z
    C -- 是 --> D{"两份都能解析成对象？"}
    D -- 否 --> Z
    D -- 是 --> E{"去掉 scripts 后<br/>深度相等？"}
    E -- 是 --> N["不升级<br/>按文本命中跑相关测试"]
    E -- 否 --> Z
```

配套：`check-impact.mjs:186` 在 `package.json` 变化时把 `'package.json'` 加进文本命中词。因为 `package.json` 不在 `src/` 或 `scripts/` 下，不加这个词，只有 script 改动时一个测试都不会被选中。

## 5 测试段

| 项 | 设计 |
|---|---|
| 发现面 | glob `**/*.test.mjs` `**/*.test.ts`，`node_modules` 由 Node 自身排除 |
| 并发 | 默认 8，`CHECK_TEST_CONCURRENCY` 可覆盖（`0` = 交回 Node 默认） |
| 汇总 | TAP `# tests N`；解析不出或 0 判红 |
| 防缩水 | `data/test-discovery.json` 记录文件数与用例数基线，低于基线判红 |
| 静默跳过 | 只按用例名白名单核 `# SKIP` / `# TODO` |

## 6 账本

| 项 | 设计 |
|---|---|
| 落点 | `.session/log/check/runs-YYYY-MM-DD.jsonl`（按日分片） |
| 记录类型 | `start` / `gate` / `end` / `skip` |
| 热点读 | `latest.json`，只写真跑完的 `end`（skip 不写，避免它成为复用源） |
| 保留 | 90 天，超期按月打包进 `archive/` |
| 单日上限 | 20 MB，超出分卷 `-01`；`CHECK_RUN_LOG_MAX_BYTES` 可覆盖 |
| 关闭 | `CHECK_RUN_LOG=0` |

字段分三类：

| 类 | 字段 | 用途 |
|---|---|---|
| 调度必需 | `fps`、`fpsDate`、`mode`、`kind`、`durMs`、`testsN`、`reusedFrom`、`reusedTests`、`failedGate` | 判断同输入、复用链、失败归因 |
| 已有字段上抬 | gate 行 `tier`、end 行 `parent` | 按档看成本、区分父子运行 |
| 不采集 | `tokensIn/Out`、人工时间、`triggerSource`、`attempt` | check 进程拿不到，需另设采集点 |

## 7 输入指纹

```mermaid
flowchart LR
    A["git rev-parse HEAD"] --> F["sha256"]
    B["git status -uall 的每个路径<br/>size + sha256"] --> F
    C["node 版本、scs 版本"] --> F
    D["utils 依赖 package.json 的 sha256"] --> F
    E[".session 一级目录名<br/>output/ 除 findings.jsonl 外的文件哈希<br/>当日日期"] --> F
    F --> G["fps"]
```

设计约束：

- 同一路径改两次，porcelain 文本相同，所以必须再取内容哈希。
- 排除 `output/registry/findings.jsonl`：它每轮随 `RUN_ID` 重写，纳入会让指纹永不命中。
- 取不到（git 不可用、目录不是仓）返回 `error`，调用方传 `fps: null`，本轮不参与复用判定。

## 8 事实核验的批量会话

`factGate` 每轮要把答案里的命令复跑一遍。逐条起进程时，单次 PowerShell 空启动 440–500 ms，比命令本身贵得多。

```mermaid
flowchart TD
    A["收集本轮全部命令<br/>去重"] --> B{"PowerShell 形态？"}
    B -- 否 --> S["单跑 runCommand"]
    B -- 是 --> C{"只读白名单？<br/>Get-ChildItem / Measure-Object<br/>Select-Object / Where-Object"}
    C -- 否 --> S
    C -- 是 --> D["并入一个 powershell 会话<br/>每条 & { } 子作用域 + 随机标记"]
    D --> E{"标记齐全且序号连续？"}
    E -- 否 --> S
    E -- 是 --> F{"输出含非标量对象？"}
    F -- 是 --> S
    F -- 否 --> G["采信批量结果"]
    S --> H["命令 → 结果表"]
    G --> H
    H --> I["逐条 verifyFact 查表判定"]
```

为什么默认单跑：同一会话里的命令共用工作目录、环境变量、函数、别名。一条命令改了它们，后面的命令结果就变，可能由失败变通过。所以只有**整条命令确认只读**时才并进会话。

只读判定是正向的：剥掉字符串与注释后，剩下的必须恰好是「只读 cmdlet 用管道连起来、参数只能是字面量」。认不出来的一律单跑。

判定不变：一条命令算通过，必须正常结束且原生程序退出码为空或 0。回退不算通过。

## 9 扩展点

| 要加什么 | 改哪里 | 注意 |
|---|---|---|
| 新增一个检查门 | `scripts/check-all.mjs` 的 `runCheck` 列表 | 首行格式要与 `okRe` 对得上，否则判红 |
| 新增一个 L1 域门 | `package.json` 加 `check:<域>`，经 `check-l1.mjs` | 自动记 L1 账本行 |
| 新增一个测试文件 | 放进 `**/*.test.mjs` 或 `*.test.ts` | 文件数与用例数不得低于 `data/test-discovery.json` 基线 |
| 新增一条答案命令 | 答案数据的 `anchor` / `numberCommand` | 不在只读白名单的会单跑，慢但不松 |
| 新增一种外部命令依赖 | `data/fingerprint-inputs.json` 登记 | 观察期只打印，转正后不登记判红 |

## 10 与旧设计对比

### 10.1 一次全量的时序：改前

```mermaid
sequenceDiagram
    autonumber
    participant C as check-all
    participant L as 账本
    participant T as 测试段
    participant F as fact-check

    C->>L: start（无指纹）
    C->>T: node --test（并发 8）
    T->>F: 每条命令各起一次 powershell
    Note over F: 11 条命令 = 11 次进程启动<br/>每次空启动 440–500 ms
    F-->>T: 逐条结果
    C->>L: end（无指纹、无用例数）
```

### 10.2 一次全量的时序：改后

```mermaid
sequenceDiagram
    autonumber
    participant C as check-all
    participant P as fingerprint
    participant L as 账本
    participant T as 测试段
    participant B as 批量会话

    C->>P: computeFps
    P-->>C: fps / fpsDate
    C->>L: start（带 fps / mode）
    C->>L: archive 归档超期分片
    C->>T: node --test（并发 8，未变）
    T->>B: 只读命令合并进一个会话
    B-->>T: 按随机标记切回逐条
    Note over B: 非只读命令仍各自单跑<br/>会话失败或找不到标记也回退单跑
    C->>L: end（fps / testsN / durMs）
```

### 10.3 `check:impact` 的选路：改前

```mermaid
flowchart TD
    A["改动文件"] --> B["classify() 只看文件名"]
    B --> C{"package.json？"}
    C -- 是 --> Z["升级全量<br/>约 134 秒"]
    C -- 否 --> D["按 import 闭包 ∪ 文本命中选测试"]
```

### 10.4 `check:impact` 的选路：改后

```mermaid
flowchart TD
    A["改动文件"] --> B{"package.json？"}
    B -- 是 --> C["比对 HEAD 与工作区<br/>去掉 scripts 后深度相等？"]
    C -- 是 --> D["不升级<br/>跑 9 个读它的测试<br/>整轮约 18 秒"]
    C -- 否 --> Z["升级全量"]
    B -- 否 --> E["按 import 闭包 ∪ 文本命中选测试"]
```

### 10.5 收益

| 维度 | 改前 | 改后 | 变化 |
|---|---|---|---|
| 全量一次 | 134,098 ms | 71,863 ms | -46% |
| 测试段 | 124,754 ms | 62,335 ms | -50% |
| 23 个 rule-report 分片 | 91,804 ms | 25,198 ms | -73% |
| `check:impact`：只改 `package.json` 的 scripts | 升级全量 134,098 ms | **18,003 ms**（段 1 + 9 个测试，其中测试段 8,028 ms） | **-87%** |
| `check:impact` 整体中位 | 11,135 ms（54 次，其中 12 次升级） | 无样本（改动刚上线） | — |
| 每次报告生成的进程启动 | 11 次 | 1 次 + 非只读条数 | 约 -90% |
| 用例数 | 1769 | 1783 | +14（检查更严） |
| 测试并发 | 8 | 8 | **不变** |
| 内存 | 1.9 GB | 1.9 GB | **不变** |

`check:impact` 的两行要分开看：

- 第一行是「只改一条 npm script」这个具体场景，改前会升级成全量，改后走正常选路。这是两次投诉的直接成本，实测 18,003 ms，exit 0，输出 `[impact] 受影响测试 9 / 218 个文件`。
- 第二行是 impact 的整体中位。改前 54 次里 22% 升级，中位 11,135 ms；改后还没有足够的真实改动样本，不给数。它的收益只发生在「命中 `package.json` 且只差 scripts」这一类改动上，其余改动照旧。

### 10.6 好在哪

1. **去掉的是等待，不是检查。** 省下的 80.9 秒是 PowerShell 进程启动，不是断言。用例数反而多了 14 条，判定规则一个字没改。
2. **收益不靠加资源。** 并发仍是默认 8，内存没动。16 并发实测也能到 92 秒，但那是换机器换来的，没有采用。
3. **触发时机收窄。** 只改 `package.json` 的 `scripts` 不再升级全量（134,098 → 18,003 ms）；改文档、改单个技能文档有技能层禁令，不用全量兜底。

### 10.7 付出的代价

| 代价 | 说明 |
|---|---|
| 非白名单命令回退单跑 | 以后答案里出现新的只读命令，会多起一次进程；慢，但不会变松 |
| 批量只验证过 PowerShell 5.1 | pwsh 7 未测 |
| 多了一个指纹模块 | 每次运行多约 0.2 秒（含一次 `scs --version`） |

## 11 已知边界

| 边界 | 说明 |
|---|---|
| 全量只在交付节点跑 | 技能规则 `skills/reviewing-check-usage` 的 C2c；代码层不硬拦，只有开跑提示 |
| 复用未启用 | 阶段 B，等「同指纹比例 ≥ 10%」的埋点数据 |
| 批量会话只在 Windows PowerShell 5.1 验证 | pwsh 7 未测 |
| 只读白名单只有 4 个 cmdlet | 新增只读命令会自动回退单跑 |
| `check-impact` 的 `testsN` 为 null | 测试段流式透传，数不出用例数，另记 `affectedFilesN` |
