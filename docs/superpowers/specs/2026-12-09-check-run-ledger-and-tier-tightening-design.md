# `npm run check` 运行账本与档位收紧 — 技术设计

> **设计档**：全量｜**N**：3（全量 3 / 标准 2 / 轻量 1，设计档与 N 必须对应）
> **来源 PRD**：`docs/prd/20261209115452-check-run-ledger-and-tier-tightening/index.md`（已定稿）
> **来源研究稿**：无
> **Testcase**：`docs/superpowers/specs/2026-12-09-check-run-ledger-and-tier-tightening-design-testcase.md`（与 spec 同目录；命名按 `references/binding-check.md` 第 1 条）
> **状态**：草案｜**创建**：2026-12-09
> **退回重做记录**：无

## 1 结论与范围（结论先行）

给 check 加一份默认开启的运行账本，落在 `.session/log/check/runs.jsonl`，记录每次运行的档位、开始与结束时间、耗时、退出码、输出字节与 finding 数，并按子门记耗时；再给一份汇总报告回答「跑了几次、多久、多贵、有没有命中」。同一批把 `reviewing-check-usage` 的档位收紧：新增 C2c 全量闸，取消使用点入集门槛，按已定稿 PRD 对齐活载体范围，并接入 `scs search` 取数；5 处提交节点使用点降为 L3。

**不做**：不改任何 checker 的判据与覆盖面；不动 `src/docgen` 与 `data/docgen/models`；不做 CI 与 git hook；不删任何门；不回填 `docs/superpowers/**` 历史档。背景与事实基线留在 PRD §1，本文不重复。

两条技术决定沿用参考件 D-1、D-2（`docs/prd/20261209115452-check-run-ledger-and-tier-tightening/demo-code.md` §0）：顶层墙钟只算父运行；聚合耗时字段固定 `medMs` / `totalMs`。

## 2 R → testcase 承接表

| R 编号 | 需求一句话 | 承接的 testcase 用例 | 技术落点 |
|---|---|---|---|
| R1 | 四档（含 L1）跑完 check 默认写 start / gate / end，不靠参数 | TC-001, TC-002, TC-003, TC-004, TC-005, TC-006, TC-007, TC-008 | `scripts/common/lib/check-run-log.mjs`（待建）、`scripts/check-all.mjs`、`scripts/common/tools/check-impact.mjs` |
| R2 | 汇总报告给按档位次数 / 中位 / p90 / 输出字节 / 命中率 / 最慢子门 | TC-009, TC-010, TC-011, TC-012, TC-013, TC-014, TC-015, TC-016, TC-017, TC-018 | `scripts/common/tools/check-runs-report.mjs`（待建）；附加件：`package.json` 的 `check:runs` 入口 |
| R3 | impact 把改动数 / 受影响测试数写进 end 行；升级全量时父子运行不重复计入顶层墙钟 | TC-019, TC-020, TC-021, TC-022 | `scripts/common/tools/check-impact.mjs`、`scripts/common/tools/check-runs-report.mjs`（待建） |
| R4 | `.session/` 封闭清单放行 `log`，账本落盘后 ⑤ 段不判红 | TC-023, TC-024, TC-025 | `scripts/check-all.mjs` 的 `SESSION_ALLOWED` |
| R5 | 技能正文新增 C2c 全量闸，且只覆盖 L4 | TC-026, TC-027, TC-028, TC-029, TC-030, TC-031, TC-032 | `skills/reviewing-check-usage/SKILL.md` |
| R6 | 技能正文新增取数节，基线不写死数字 | TC-033, TC-034, TC-035, TC-036, TC-037, TC-038 | `skills/reviewing-check-usage/SKILL.md` |
| R7 | 5 处提交节点降 L3 并补节点与出处；交付节点仍 L4 且证据可判 | TC-039, TC-040, TC-041, TC-042, TC-043 | 5 个提交载体文件 + 2 个交付载体文件 + `docs/guide/checks/README.md` |
| R8 | 改完技能正文后技能形态不破 | TC-044, TC-045 | `skills/reviewing-check-usage/SKILL.md`、`scripts/check-all.mjs` ④ 段 |
| R9 | L1 域名门统一走 wrapper 入账，且不改域门退出码与首行 | TC-046, TC-047, TC-048 | `scripts/common/tools/check-l1.mjs`（待建）；附加件：`package.json`、`scripts/common/checks/check-observable.test.mjs`、`scripts/common/checks/check-skill-criteria.test.mjs` |

**附加件说明**：`package.json` 与两处被钉死入口值的测试文件不在 `references/binding-check.md` 第 5 条的落点白名单内；按 PRD §4 B1 把它们登记为附加改动，不计入门 1 的落点方向，回滚时与主件同批还原。

## 2.1 S 条款表（TC → 条款 → 落点）

| S 编号 | 条款（施工要求，一条一句） | TC | 落点 |
|---|---|---|---|
| S-1 | `check-all.mjs` 在解析出 `--skip-tests` 之后立即调用 `startCheckRun`，档位取 `skipTests ? 'sub' : 'L4'`；`sub` 是运行种类标记，不是第五档，`byTier` 只统计 L1–L4，`sub` 单列进 `runs.subRuns` | TC-001, TC-002, TC-003 | 落点: `scripts/check-all.mjs`（已存在，待改） |
| S-2 | `CHECK_RUN_LOG=0` 只关闭写入，`CHECK_RUN_LOG_FILE` 只改落点，两者都不改变被检查命令的结论与退出码 | TC-004, TC-005 | 落点: `scripts/common/lib/check-run-log.mjs`（待建） |
| S-3 | 每次运行写一对同 `id` 的 start 与 end；start 无 end 时报告计为 `interrupted`，且不计入档位样本 | TC-006, TC-007 | 落点: `scripts/common/lib/check-run-log.mjs`（待建）、`scripts/common/tools/check-runs-report.mjs`（待建） |
| S-4 | 账本落点不可写时全部写入走 try/catch 静默降级，不得抛出、不得改 `process.exitCode` | TC-008 | 落点: `scripts/common/lib/check-run-log.mjs`（待建） |
| S-5 | 有样本时报告首行为 `check-runs 报告｜...`，`--json` 输出含 `byTier`、`cost`、`findings`、`slowGates` 四段；`cost` 必有 `wallMs`、`outBytes`、`medOutBytes` | TC-009, TC-010 | 落点: `scripts/common/tools/check-runs-report.mjs`（待建） |
| S-6 | `slowGates[]` 每项固定 `gate`、`n`、`medMs`、`totalMs`、`bad` 五个字段，不出现 `durMs`；`medMs` 是该门 `durMs` 的中位数，不是均值；`tests` 门与 `check-all.mjs` 里每个 `runCheck` 子门各有一行，`medMs` 与 `totalMs` 均大于 0 | TC-011 | 落点: `scripts/common/tools/check-runs-report.mjs`（待建） |
| S-7 | 账本文件不存在与账本目录不存在走同一分支：首行 `check-runs：无记录`，exit 0，不打印异常栈 | TC-012, TC-013 | 落点: `scripts/common/tools/check-runs-report.mjs`（待建） |
| S-8 | `--since` 只接受 `<n>d`、`<n>h`、`<n>m` 与 `all`，非法值 exit 2 并打印枚举；`--top` 限制最慢门条数 | TC-014, TC-015, TC-016 | 落点: `scripts/common/tools/check-runs-report.mjs`（待建） |
| S-9 | 账本行解析失败时跳过该行继续统计，exit 0；单行序列化后不超过 1024 字节 | TC-017, TC-018 | 落点: `scripts/common/tools/check-runs-report.mjs`（待建）、`scripts/common/lib/check-run-log.mjs`（待建） |
| S-10 | impact 算出影响面后调用 `setRunMeta` 写入 `changed`、`affected`、`tests` 三个整数，并入同一次 end 行 | TC-019 | 落点: `scripts/common/tools/check-impact.mjs`（已存在，待改） |
| S-11 | 升级全量时父进程 end 行的 `tier` 保持 `L3`；`parent` 只写在 start 行，父行为空、子行为 `impact`，子进程写 `tier:"L4"`；报告按 `id` 合并 start 与 end 后，顶层只取 `parent` 为空的行，`byTier` 仍统计全部端行，另给 `subRuns` 计数 | TC-020, TC-022 | 落点: `scripts/common/tools/check-impact.mjs`（已存在，待改）、`scripts/common/tools/check-runs-report.mjs`（待建） |
| S-12 | 没有改动文件时 impact 只写一对 start 与 end，输出以 `impact 未执行` 开头，exit 0 | TC-021 | 落点: `scripts/common/tools/check-impact.mjs`（已存在，待改） |
| S-13 | `SESSION_ALLOWED` 增加 `log`；`.session/log/` 存在时 ⑤ 段通过且不打印 `[session]` 行；`.session/log` 作为散文件形态仍判红；目录删除时走跳过分支 | TC-023, TC-024, TC-025 | 落点: `scripts/check-all.mjs` 的 `SESSION_ALLOWED`（已存在，待改） |
| S-14 | `reviewing-check-usage` 正文出现 `### C2c 全量闸` 段，三条判红规则写全；C2c 只判 L4，提交节点写 L3 仍走 C2a | TC-026, TC-031, TC-032 | 落点: `skills/reviewing-check-usage/SKILL.md`（已存在，待改） |
| S-15 | C2c 三类判红各有独立判据：提交或批出口出现 L4、送审或交付缺 `全量理由：`、同一 diff 内 L4 超过 1 条；同一 diff 内 L4 重复命中时 C2c 优先出卡，C7 不再重复出 P2 | TC-027, TC-028, TC-029 | 落点: `skills/reviewing-check-usage/SKILL.md`（已存在，待改） |
| S-16 | 送审或交付的 L4 行带 `全量理由：` 且理由属三种可核事实之一时，审查输出 P1 为 0、放行为是 | TC-030 | 落点: `skills/reviewing-check-usage/SKILL.md`（已存在，待改） |
| S-17 | 正文新增「取数（scs search）」节，给出清单、数行、落盘、分页四类命令；基线取命令输出的 `total`，不再出现写死的存量行数 | TC-033, TC-038 | 落点: `skills/reviewing-check-usage/SKILL.md`（已存在，待改） |
| S-18 | 取数节写明 `--out` 的三条约束：落在被搜目录之外、不覆盖已有文件、与 `--files-only` 互斥 | TC-034, TC-035, TC-036 | 落点: `skills/reviewing-check-usage/SKILL.md`（已存在，待改） |
| S-19 | 取数节写明 `--include` 按 basename 全仓命中，限定根目录改用 `--path` | TC-037 | 落点: `skills/reviewing-check-usage/SKILL.md`（已存在，待改） |
| S-20 | 5 处提交节点行改为 `npm run check:impact`，同段带节点词与出处具体值 `MAP3 §3 映射表`；缺任一项按 C1 判 P1 | TC-039, TC-040, TC-041 | 落点: `skills/modeling-conventions/SKILL.md`、`skills/modeling-conventions/references/modeling.md`、`skills/rule-modeling/SKILL.md`、`skills/carrier-conventions/references/skill-structure.md`（均已存在，待改） |
| S-21 | 2 处交付节点保留 `npm run check`，同段带「交付节点」与 `末行 check 全部通过` 或 `exit 0`；只写「确保通过」按 C5 判 P2 | TC-042, TC-043 | 落点: `skills/agent-modeling/SKILL.md`、`skills/agent-modeling/references/tpl-model-interpreter.md`（均已存在，待改） |
| S-22 | 改完技能正文后 `scs check skills` 的 `findings` 为空数组；表格列数不齐时 ④ 段判红并打印文件与行号 | TC-044, TC-045 | 落点: `skills/reviewing-check-usage/SKILL.md`、`scripts/check-all.mjs` ④ 段（已存在） |
| S-23 | 13 个 `check:<域>` 入口改走 `check-l1.mjs`：`check:model` 用 `--targets` 传两个脚本并按顺序短路，`check:observable` 用 `-- <bin> [args]` 透传 scs，其余单目标；wrapper 写 `tier:"L1"`，账本出现该值 | TC-046 | 落点: `scripts/common/tools/check-l1.mjs`（待建）；附加件：`package.json`（已存在，待改） |
| S-24 | wrapper 用 `spawnSync` 的 `pipe` 捕获并逐块透传 stdout / stderr（保首行与时序），在透传处累加字节；以目标进程的退出码收尾，不吞非零；`--targets` 多个脚本按顺序执行，遇到非零即停 | TC-047, TC-048 | 落点: `scripts/common/tools/check-l1.mjs`（待建） |

## 3 技术方案

### 3.1 接口

**账本写方** `scripts/common/lib/check-run-log.mjs`：

| 导出 | 签名 | 行为 |
|---|---|---|
| `startCheckRun` | `({ tier, cmd, argv }) => void` | 绑一次 exit 钩子；写 start 行；包裹 stdout / stderr 计字节；同一进程重复调用为空操作 |
| `setRunMeta` | `(patch: object) => void` | 合并进 end 行的附加字段（impact 用 `changed` / `affected` / `tests`） |
| `logGateRun` | `(gate, durMs, exit, outBytes) => void` | 子门耗时行，异步写 |

**报告** `scripts/common/tools/check-runs-report.mjs`：`node scripts/common/tools/check-runs-report.mjs [--since <n>d|<n>h|<n>m|all] [--top N] [--json]`。`--json` 的顶层字段固定为 `file`、`window`、`runs`、`byTier`、`cost`、`findings`、`slowGates`；`runs` 含 `total`、`topLevel`、`subRuns`、`interrupted`；`byTier[]` 每项含 `tier`、`n`、`medMs`、`p90Ms`、`maxMs`、`totalMs`、`outBytes`。

**L1 壳** `scripts/common/tools/check-l1.mjs`，两种调用形态：

- 单目标或多目标脚本：`node scripts/common/tools/check-l1.mjs --cmd <check:域> --targets <脚本1,脚本2>`，按顺序执行，遇到非零即停。
- 外部 CLI：`node scripts/common/tools/check-l1.mjs --cmd <check:域> -- <bin> [参数]`。

缺 `--cmd`、缺 `--targets` 与 `--` 两者、目标不存在，均 exit 2 并在 stderr 指明是哪一项。

**入口** `package.json`：新增 `check:runs`；13 个 `check:<域>` 的值改为先经 `check-l1.mjs`，名单为 `check:legacy-paths:shim`、`check:cli-help`、`check:slots`、`check:contracts`、`check:single-source`、`check:attribution`、`check:vocab`、`check:skill-refs`、`check:legacy-paths`、`check:model`、`check:skills`、`check:observable`、`check:skill-criteria`。`check:observable`（`scs` 外部 CLI）与 `check:skill-criteria`（入口值被测试钉死）走附加件处理，改动时同步改测试，不改测试断言之外的语义。

### 3.2 数据

账本落点 `.session/log/check/runs.jsonl`，追加写，一行一个事件，`.session/` 已在 `.gitignore`。

**字段口径**：Q-2 的「十二个字段」是字段组口径，PRD §3.1 表里实际列出 17 个名字；本表为唯一施工口径，逐名列出 20 个（17 + 报告配对所需的 `v`、`id`、`argv`）。与 Q-2 的字面数字冲突时以本表为准，理由见 §5 修订记录 R-1。

| 字段 | 出现行 | 类型 | 说明 |
|---|---|---|---|
| `v` | 全部 | number | schema 版本，固定 1 |
| `id` | 全部 | string | `c-<base36 毫秒>-<pid>`，同一次运行三行同值 |
| `kind` | 全部 | string | `start` / `gate` / `end` |
| `tier` | start / end | string | `L1` / `L2` / `L3` / `L4` / `sub` |
| `cmd` | start / end | string | `check` / `check:impact` / `check:quick` / `check:<域>` |
| `argv` | start / end | string[] | 原始参数 |
| `at` / `atMs` | start / end / gate | string / number | 事件时刻 |
| `durMs` | end / gate | number | 单次实测耗时；聚合对象不使用此字段 |
| `exit` | end / gate | number | 退出码 |
| `outBytes` / `errBytes` | end | number | 输出字节数 |
| `findings` | end | number 或 null | 本轮 finding 条数；`null` 表示无法判定（上一轮残留或未生成） |
| `branch` / `pid` / `parent` | start | string / number / string 或 null | 分支、进程号、父运行标记 |
| `changed` / `affected` / `tests` | end（仅 impact） | number | 影响面 |
| `gate` | gate | string | 子门名；测试段的固定值为 `tests` |

写入策略：start 与 gate 用 `fs.write` 异步写；end 在 `process.on('exit')` 里 `writeSync` 一行，写完关闭 fd。单行序列化后不超过 1024 字节。

findings 来源：`output/registry/findings.jsonl`，仅当该文件 mtime 不早于本次开跑时刻才计数，避免把上一轮残留当成这一轮。

### 3.3 失败面

| 情形 | 行为 |
|---|---|
| 账本目录或文件不可写 | 全部写入 try/catch 吞掉，不改被检查命令的退出码 |
| 账本文件不存在 / 目录不存在 | 报告走「无记录」分支，首行 `check-runs：无记录`，exit 0 |
| 账本混入坏行 | 跳过该行，其余照算，exit 0 |
| `--since` 非法 | exit 2，stderr 给合法枚举 |
| 进程被信号中断 | 只有 start 行；报告计入 `interrupted`，不计入档位样本 |
| impact 升级全量 | 父 L3 与子 L4 各一对行；顶层墙钟只加父行；子运行计数进 `subRuns` |
| impact 子运行失败 | 父进程以子进程退出码收尾，父子 `exit` 一致 |
| L1 wrapper 参数缺失 | exit 2，stderr 指明缺 `--cmd`、缺 `--` 或目标不存在 |
| `.session/log` 未进封闭清单 | ⑤ 段判红并打印 `[session] .session/log/ 不在封闭清单里` |
| 回滚 | 按序三步：① 先删 `.session/log/check` 与变空的 `.session/log`；② 再还原 `scripts/check-all.mjs`（`SESSION_ALLOWED` 不含 `log` 时，残留目录会让 ⑤ 段判红）；③ 复跑 `npm run check -- --skip-tests`，⑤ 段须输出「结构检查通过」 |

## 4 验收判据

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | 四档默认记账，零参数（同 PRD V-1） | 前置三次运行：`npm run check`（产 L4 与 gate）、造一处 `src/` 改动后 `npm run check:impact`（产 L3 与子运行）、`npm run check:skills`（产 L1）；每次后 `Select-String -Path .session/log/check/runs.jsonl -Pattern '"tier":"L4"','"tier":"L3"','"tier":"L1"','"kind":"gate"'` 各 ≥1 行 |
| V-2 | L4、L3、gate 各有记录且 ⑤ 段不红（同 PRD V-2） | 同 V-1 的三次运行后，终端输出不含 `[session]`；四类行各 ≥1 |
| V-3 | 报告可读（同 PRD V-3） | `npm run check:runs` 首行含 `check-runs`（有样本为「报告」，无样本为「无记录」），exit 0 |
| V-4 | 子门耗时可见（同 PRD V-4） | `npm run check:runs -- --json` 的 `slowGates` 含 `gate` 为 `tests` 且 `medMs` > 0 的行 |
| V-5 | impact 影响面入账（同 PRD V-5） | 跑一次带 `src/` 或 `scripts/` 改动的 `check:impact` 后，同一 `id` 的 end 行含 `changed` 与 `affected` |
| V-6 | C2c 在位（同 PRD V-6） | `npx scs search "C2c 全量闸" --path skills/reviewing-check-usage/SKILL.md --json --limit 5` → `total=1` |
| V-7 | 取数命令在位（同 PRD V-7） | `npx scs search "scs search" --path skills/reviewing-check-usage/SKILL.md --json --limit 20` → `total` ≥2 |
| V-8 | 5 处降为 L3（同 PRD V-8） | `npx scs search "npm run check:impact" --path skills/modeling-conventions skills/rule-modeling skills/carrier-conventions --json --limit 50` → `total` ≥5 |
| V-9 | 交付节点仍 L4 且证据可判（同 PRD V-9） | `npx scs search "npm run check" --path skills/agent-modeling --json --limit 20` → 命中行含「交付节点」与 `exit 0` 或「末行」 |
| V-10 | 技能形态不破（同 PRD V-10） | `npx scs check skills --root . --manifest skilldependencies/manifest.json --json` → `"findings": []` |
| V-11 | L1 域门入账（同 PRD V-11） | `npm run check:skills` 后 `Select-String -Path .session/log/check/runs.jsonl -Pattern '"tier":"L1"'` ≥1 行 |
| V-12 | 顶层墙钟不重复计子运行（D-1） | 升级一次后，`runs.topLevel` 增 1，`cost.wallMs` 增量等于父行 `durMs`，`runs.subRuns` 增 1 |
| V-13 | 聚合耗时是中位数（D-2） | 造 3 条同 gate、`durMs` 为 1000 / 1000 / 9000 的账本行，`check-runs -- --json` 的该门 `medMs` = 1000，不是 3667 |
| V-14 | 省 token 可观察 | 同窗口 ≥5 次运行下，`byTier` 中 L3 的 `outBytes / n` ≤ L4 的 `outBytes / n`；样本不足 5 记「未定」，不判红 |
| V-15 | 快可观察 | 同窗口 ≥5 次运行下，`byTier` 中 L3 的 `medMs` ≤ L4 的 `medMs`；样本不足 5 记「未定」，不判红 |
| V-16 | 子门覆盖够宽 | `npm run check` 后 `check-runs -- --json` 的 `slowGates` 行数 ≥4，且含 `tests` 与至少 3 个 `runCheck` 门名（如 `model-prose`、`registry-index`、`doc-nodes`） |

> V-14 / V-15 由 B3 的样本判，设计期无法构造，故无 TC；其余 V 均由 testcase 覆盖。

### 4.1 check 使用点表（命令 / 节点 / 出处）

| 命令 | 节点 | 出处 |
|---|---|---|
| `npm run check:impact`，exit 0 | 提交 | MAP3（§3 映射表） |
| `npm run check`，末行 `check 全部通过`（全量理由：改了门禁自身 `scripts/check-all.mjs`） | 送审 / 交付 | MAP3（§3 映射表） |

> **应有档**（只读，机推）：公式见唯一源（设计稿 §2），勿填写。

## 5 修订记录

| 编号 | 日期 | 级别 | 位置 | 原文问题 | 改法 | 复核判据 |
|---|---|---|---|---|---|---|
| R-1 | 2026-12-09 | P1 | §3.2 字段表 | Q-2 说「十二个字段」，PRD 表实际 17 个名字，spec 又补了 `v` / `id` / `argv`，三处口径不一 | 加「字段口径」声明：本表为唯一施工口径，20 个名字 = 17 + 3，Q-2 的「十二」按字段组理解 | 表内字段名与 `check-run-log.mjs` 实际写入键逐一相等 |
| R-2 | 2026-12-09 | P1 | §2 R2 / R9 / §2.1 S-23 | `package.json` 不在绑定检查落点白名单，却被写成落点 | 改为「附加件」并加说明；R7 补 `docs/guide/checks/README.md` | R 表落点列不再以 `package.json` 作主落点 |
| R-3 | 2026-12-09 | P1 | §2.1 S-6 / S-23 / S-24 / §3.1 | L1 入口实为 13 条；`check:model` 是两条脚本的 `&&`，`check:observable` 是外部 CLI；`medMs` 实现是均值 | 写清 13 条名单与两种 wrapper 形态；`medMs` 定义为中位数；wrapper 用 pipe 透传并计字节 | 打开 `package.json` 数 `check:` 键 13 条；按 S-23 名单逐条对上 |
| R-4 | 2026-12-09 | P1 | §2.1 S-1 / S-11 | `sub` 被当成第五档；`parent` 只写在 start 却被 S-11 要求出现在 end | 声明 `sub` 是运行种类标记，`byTier` 只统计 L1–L4；`parent` 只在 start，报告按 `id` 合并后判顶层 | `byTier` 无 `sub` 行；报告 `runs.subRuns` 有值 |
| R-5 | 2026-12-09 | P1 | §2.1 S-8 / §3.1 报告 | `--since` 合法集两处不同（`<n>d` 与 `7d / 24h / 30m`） | 统一为 `<n>d|<n>h|<n>m|all`，非法值文案同步 | 两处字面一致；`--since 3d` 可用 |
| R-6 | 2026-12-09 | P1 | §4 验收判据 | 重编了 PRD 的 V-1…V-11 语义；且没有一条判「快」与「省」 | V-1…V-11 回归 PRD 语义并标注「同 PRD V-n」；新增 V-12…V-15（顶层墙钟、中位数、省 token、快） | testcase 里引用的 V 号与本节语义一致 |
