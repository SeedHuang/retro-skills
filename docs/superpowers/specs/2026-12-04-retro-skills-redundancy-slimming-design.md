# retro-skills 冗余与目录瘦身 —— 设计（spec）

> **状态**：定稿候选（第 1 版，待评审）
> **创建**：2026-12-04
> **作者**：主 agent（非实现方、非测试用例作者）
> **需求源**：`docs/prd/20261204153013-retro-skills-redundancy-slimming.md`（下文简称 PRD，行号均指该文件）
> **测试用例文件**：`docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-testcase.md`（下文简称 TC，行号均指该文件）
> **评审账**：`.session/reviews/2026-12-04-redundancy-slimming/round-check.md`（TC 三轮已通过）
> **适用范围**：`d:\Seed\retro-skills` 仓库的 `scripts/`、`src/`、`data/`、`docs/`、`skills/` 与仓库根；对象是「CLI 参数解析重复」「未使用导出」「目录去留」三件事。
> **回答目标**：回答「要改成什么样（契约与数据模型）」「失败面在哪」「怎么验收」「怎么回滚」。
> **不适用**：`output/` 生成物内容；`scripts/` 全量转 TS；`skills/` 正文重写；`scs` 外部 CLI 的行为与版本升级；任何退出码或报错文案的语义变更。

---

## 0 一页摘要

本设计把 PRD 的 Q-1…Q-5 落成两件可执行的东西：**一个严格旗标解析器**（只服务同形的 3 份 CLI）与**一个只读的未使用导出扫描器**（先出清单，人工复核后再删）。目录侧只删仓库根 `rules/`，并把评分链的库路径指到 `output/rules`。

结论性边界三条：

1. 迁移是「搬移」，不是「改写」：报错文案与退出码逐字不变（PRD:135）。
2. 扫描器默认**不判红**：观察期只打印，转正后才拦「新增」（PRD:172-179）。
3. 不删任何归档目录；`docs/handoffs/` 等按用户裁定原样保留（PRD:19）。

---

## 1 术语（首次出现给中文解释）

| 术语 | 中文解释 |
|---|---|
| 旗标 | 命令行上以 `--` 开头的参数名，如 `--json` |
| 值旗标 / 开关旗标 | 值旗标后面要跟一个值（`--out x`）；开关旗标只表示开（`--strict`） |
| helper | 本次要抽出的公共函数 `parseFlags`，只做「命令行 token → 键值对象」这一层 |
| 未使用导出 | 在 `src/` 里 `export` 了、但在全仓任何非自身文件里零引用的符号 |
| 候选 | 扫描器给出「可能可删」的符号；候选不等于可删 |
| baseline | 人工确认后的登记表，记录每个符号「删 / 留 / 需确认」与理由 |
| 降噪 | 已登记的符号不再重复出现在「候选」里 |
| 活符号 | 看着像死代码、实际有读者的符号（如只有两行 re-export 的兼容垫片） |
| 动态说明符 | `import(someVar)` 这类参数不是字符串字面量的写法，静态分析拿不到目标 |
| barrel | `index.ts` 里 `export * from './x'` 这类汇总再导出，引用索引要穿透它 |
| 观察期 | 门禁接线第一阶段：只打印候选数量，不判红 |
| 转正 | 第二阶段：`候选数 > baseline 数` 才判红，且只拦新增 |
| 脏树 | `git status --porcelain --untracked-files=no` 有输出（有未提交的被跟踪改动） |
| 冷克隆 | 刚 clone、还没跑过生成命令，`output/` 不存在的仓库 |
| 幂等 | 同一输入重复执行，结果不变（本设计里指扫描输出稳定、删除批次可重复核验） |
| 判据失能 | 判据扫到 0 个对象仍报「通过」；此时「0 条问题」证明的是没扫到东西 |

---

## 2 背景与目标

背景：PRD 的盘点结论是「不存在大量死代码，缺的是检测能力」（PRD:22）。当前 `tsconfig.json:6` 只开 `strict`、未开 `noUnusedLocals`；`package.json:57-59` 的 `devDependencies` 只有 `@types/node` 与 `typescript`，没有任何死代码工具，所以「未使用导出」没有任何数据来源（PRD:79-87）。

目标四条：

1. 建一份可复跑的未使用导出清单，替代人工逐文件猜（PRD:95）。
2. 同形重复收敛到一处，且文案、退出码、参数形态零变化（PRD:96）。
3. 每个删除批次可独立验收、可单独回滚（PRD:97）。
4. 目录去留留下书面判据（PRD:98）。

---

## 3 范围与非目标

**范围内**

| 对象 | 动作 | 依据 |
|---|---|---|
| `scripts/common/doc/md-table.mjs`、`scripts/rule-eval/eval/rule-eval-session.mjs`、`scripts/rule-eval/eval/rule-eval-status.mjs` | 改用 `parseFlags` | PRD:131（A-1 批次） |
| 其余 11 份 `parseArgs` | 不迁，写理由入附录 A | PRD:231 |
| 新增 `scripts/common/lib/cli-args.mjs` | 新文件 | PRD:114 |
| 新增 `scripts/common/checks/check-unused-exports.mjs` | 新文件，只读 | PRD:139 |
| 新增 `data/quality/unused-exports-baseline.json` | 人工复核产物 | PRD:147 |
| 仓库根 `rules/` | 删除 | PRD:70 |
| `scripts/rule-eval/eval/rule-baseline.mjs` 的 `scs` 调用 | 补 `--rules-dir` | PRD:162 |
| `skills/rule-modeling/SKILL.md`、`docs/architecture.md:24` | 路径字符串对齐 | PRD:167-170 |
| `scripts/check-all.mjs` | 新增一段（观察期） | PRD:174 |
| `scripts/common/doc/md-table.test.mjs`、`scripts/rule-eval/eval/rule-eval-session.test.mjs`、`scripts/rule-eval/eval/rule-eval-status.test.mjs` | 各补至少 1 条 helper 语义断言；不新增测试文件 | TC-R1-11 |
| `package.json` 依赖清单 | 不新增任何依赖（Q-2：不引 knip） | PRD:17、TC-R3-11 |

**非目标**：不改 `output/` 生成物与生成链语义；不做 `scripts/` 转 TS；不重写 `skills/` 正文；不动 `scs` 默认行为；不改任何既有报错文案或退出码（PRD:100-106）。

---

## 4 输入与输出

### 4.1 旗标解析 helper

- 输入：`argv`（字符串数组，已去掉 node 与脚本路径）、旗标白名单 `spec`、错误出口 `onError`、可选 `{ bool, equals }`。
- 输出：`Record<string, string | boolean>`，键名由 `spec` 指定（解决 `--lock-id → lockId` 这类改名）。
- 不产出退出码：退出由调用方注入的 `onError` 决定（PRD:125）。

### 4.2 未使用导出扫描器

- 输入：`--root`（扫描根）、`--baseline`（登记表）、`--out`（机器输出）、`--strict`（严格模式）。
- 输出：`tmp/unused-exports.json`（机器）+ stdout 人读清单（按目录分组）（PRD:146）。
- 只读：除 `--out` 指定文件外不写任何东西；默认 `--out` 落 `tmp/`，该目录已在 `.gitignore:29` 忽略。

---

## 5 接口契约

### 5.1 `parseFlags(argv, spec, onError, { bool = [], equals = [] })`

| 项 | 约定 |
|---|---|
| `spec` | `{ '--flag': 'key' }`；键名即输出属性名 |
| `bool` | 开关旗标数组；命中时置 `true`，**不消费**下一个 token |
| `equals` | 允许 `--flag=value` 形态的旗标数组；命中时取 `=` 右侧全部字符 |
| 未知旗标 | `throw onError(\`未知参数：${a}\`)`：错误对象由调用方 `onError` 产出，helper 原样抛出，不包装、不改写 `code` / `exitCode` |
| 值旗标缺值 | 下一个 token 为 `undefined`、空串或以 `--` 开头时，`throw onError(\`${flag} 缺值\`)` |
| 位置参数 | 与未知旗标同路径（本仓现役 CLI 均不接受位置参数） |
| 旗标段边界 | helper 只处理「旗标段」；子命令与位置参数由调用方先剥离（如 session 先切掉首 token 再把剩余数组交给 helper），helper 不认识子命令 |
| 重复 / 互斥 / 必填 | **不在 helper 内判**，留在调用方（各命令码值不同） |

文案依据：`scripts/common/doc/md-table.mjs:25` 原文 `else throw fail(2, \`未知参数：${a}\`)`；`scripts/rule-eval/eval/rule-eval-status.mjs:37` 原文 `else throw fail(2, \`未知参数：${a}\`, 'bad_arg')`；缺值句见 `scripts/common/doc/md-table.mjs:18` 原文 `if (v === undefined || v === '' || v.startsWith('--')) throw fail(2, \`${flag} 缺值\`)`。

### 5.2 `check-unused-exports.mjs` 命令行

| 参数 | 类型 | 缺省 | 语义 |
|---|---|---|---|
| `--root <dir>` | 目录 | 仓库根 | 扫描根；`file` 字段以此为基准 |
| `--baseline <file>` | 文件 | `data/quality/unused-exports-baseline.json` | 登记表；缺失按空表处理并 stderr 警告 |
| `--out <file>` | 文件 | `tmp/unused-exports.json` | 机器输出路径 |
| `--strict` | 开关 | 关 | 严格模式：`candidates.length > baseline 条数` 时 exit 1 |

退出码：

| 码 | 条件 | 说明 |
|---|---|---|
| 0 | 正常（含观察期超限） | 观察期不判红（PRD:176） |
| 1 | `--strict` 且候选数超过 baseline 条数 | 只拦新增（PRD:177） |
| 2 | 用法错 / `--root` 不存在 / baseline 解析失败 / `--out` 不可写 | 与仓内既有 CLI 的用法错口径一致 |
| 2（`Timeout:` 前缀） | 单次扫描超过 60s | 与用法错同码，靠 stderr 前缀区分 |

失败输出：`--strict` 判红时，stderr 每行点名一个新增项，格式 `file:symbol 新增`（支撑 TC-R8-02 的「同一行同时含符号与`新增`」）。

超时：单次扫描超过 60s 以 exit 2 退出，stderr 以 `Timeout:` 开头，便于与「用法错」区分（两者同码不同前缀）。

格式口径：TC §2.1 的 `--strict` 行只列参数语义；判红行的具体格式以本节 `file:symbol 新增` 为准。

### 5.3 输出 JSON

```json
{
  "scannedFiles": 0,
  "candidates": [{ "file": "src/...", "symbol": "...", "dynamicNote": "" }],
  "kept": [{ "file": "src/...", "symbol": "...", "reason": "...", "decision": "keep" }],
  "registered": [{ "file": "src/...", "symbol": "...", "reason": "...", "decision": "delete" }],
  "stale": []
}
```

| 字段 | 约定 |
|---|---|
| `file` | **相对 `--root`** 的路径，`/` 分隔（假设 A-3） |
| `scannedFiles` | 本轮扫过的 `src/**/*.ts` 文件数；为 0 时 stdout 必须明示「判据失能」，不得当作合格 |
| `candidates` | 扫描命中且 baseline 中无同 `(file,symbol)` 的符号 |
| `kept` | `decision=keep` 且本轮仍命中的条目（降噪结果） |
| `registered` | `decision` 为 `delete` / `confirm` 且本轮仍命中的条目 |
| 互斥关系 | 同一 `(file,symbol)` 只出现在 `candidates`、`kept`、`registered` 三者之一；`kept` 与 `registered` 不重叠 |
| `stale` | **必填**（可为空数组）：baseline 中本轮未命中的条目；不纳入验收（假设 A-5） |

排序：`candidates` 与 `kept` 均按 `(file, symbol)` 字典序，保证重复运行结果逐字节稳定（PRD:206）。

### 5.4 baseline 数据模型

顶层为数组（与 TC 夹具一致）：

```json
[{ "file": "src/...", "symbol": "...", "reason": "为什么删/留/需确认", "decision": "delete" }]
```

| 字段 | 取值域 | 约束 |
|---|---|---|
| `file` | 字符串 | 与输出同口径（相对 `--root`） |
| `symbol` | 字符串 | 非空 |
| `reason` | 字符串 | 去空白后非空 |
| `decision` | `delete` / `keep` / `confirm` | 三态必居其一 |

### 5.5 错误码汇总

| 来源 | 码 | 语义 |
|---|---|---|
| helper | 无自有码 | 通过 `onError` 交由调用方决定（现状：`fail(2, msg)` 或 `fail(2, msg, 'bad_arg')`） |
| 扫描器 | 1 / 2 | 见 §5.2 |
| `rule-baseline.mjs` | 2 | `DirtyWorkTree:`（`scripts/rule-eval/eval/rule-baseline.mjs:56`）、`InvalidInputPath:`（`:58`）、`scs check rules 退出码 N`（`:61`） |

---

## 6 状态与转移

| 状态 | 进入条件 | 允许动作 | 转出条件 |
|---|---|---|---|
| S0 基线冻结 | 本轮开工 | 产出留档物 `docs/reports/baseline/2026-12-04-redundancy-slimming-baseline.json`，schema `{ "headSha": "<sha>", "counts": { "handoffs": <n>, "after": <n>, "plans": <n> } }`；计数口径 = 各目录下 `*.md` 文件数（`docs/superpowers/plans/current.json` 等非 md 不计）；另记 `npm run check` 全文、`scripts-layout` 文件数、`git status` | 留档齐 → S1 |
| S1 清单期 | 扫描器落地 | 跑扫描器、人工复核、填 baseline | 每条候选都有判定 → S2 |
| S2 删除期 | baseline 齐 | 分批删除（每批 ≤10 文件），每批过 `npm run check` | 清单清空 → S3 |
| S3 观察期 | 扫描器接入 `check-all`（不带 `--strict`） | 每轮 `npm run check` 打印候选数，不判红 | 达成转正条件 → S4 |
| S4 转正 | 3 次「带新增导出」的真实改动零误报 + 累计 10 次 check 通过 + 2 周兜底 | 接线加 `--strict` | — |

转正条件依据 PRD:179。`--strict` 一旦接入，历史登记项不拦（`kept` 不计入 `candidates`），只拦新增。

`rules/` 删除的顺序不可倒置：先改 `scripts/rule-eval/eval/rule-baseline.mjs:60` 的 `scs` 调用（补 `--rules-dir` 指向 `output/rules`），再删目录，最后跑 `npm run rules:score` 验证记录非空（PRD:162、PRD:209）。

---

## 7 失败面与边界

| 编号 | 失败面 | 预期行为 | 依据 |
|---|---|---|---|
| F-1 | 未知旗标 | `onError` → 各 CLI 原码原文案退出 2 | `md-table.mjs:25`、`rule-eval-status.mjs:37` |
| F-2 | 值旗标缺值（末尾 / 后跟旗标） | 同上，文案 `${flag} 缺值` | `md-table.mjs:18` |
| F-3 | `--root` 不存在 | 扫描器 exit 2，不落输出文件 | 与 `rule-baseline.mjs:58` 同口径 |
| F-4 | baseline 缺失 | 视为空表 + stderr 警告，exit 0（观察期语义） | PRD:139 |
| F-5 | baseline 解析失败 | exit 2，不落输出 | 同上 |
| F-6 | `scannedFiles = 0` | exit 0 但 stdout 明示「判据失能」，不得当合格 | TC §0「判据失能」定义 |
| F-7 | `--strict` 且候选超限 | exit 1，stderr 逐行 `file:symbol 新增` | PRD:177 |
| F-8 | 动态说明符 / 非字面量 import | 可进候选，但 `dynamicNote` 必须非空 | PRD:151-156 |
| F-9 | 脏树跑 `rules:score` | exit 2 `DirtyWorkTree:` | `rule-baseline.mjs:56` |
| F-10 | 冷克隆无 `output/rules` | `rules:score` 非 0 退出，不落 `baseline.json` | `rule-baseline.mjs:58`、`:70-72` |

---

## 8 数据模型与迁移

| 对象 | 迁移前 | 迁移后 | 迁移方式 |
|---|---|---|---|
| 旗标解析 | 3 份各写 `valueOf` | 1 份 `parseFlags` | 逐文件替换，文案不动 |
| 未使用导出数据 | 无 | `data/quality/unused-exports-baseline.json`（顶层数组） | 首次为空数组，B2 人工填写 |
| 扫描输出 | 无 | `tmp/unused-exports.json` | 每次运行覆盖；`tmp/` 已忽略 |
| 基线留档 | 无 | `docs/reports/baseline/2026-12-04-redundancy-slimming-baseline.json` | B0 写入 `{headSha, counts:{handoffs,after,plans}}`，供 V-6 与 TC-R9-01 比对 |
| 规则库 | 仓库根 `rules/` | `output/rules/`（`src/layout.ts:21`） | 删根目录 + 外部 CLI 补 `--rules-dir` |
| 路径串 | `rules/<id>.md`（2 处） | `output/rules/<id>.md` | 只改字符串，不改句子（`skills/rule-modeling/SKILL.md:3`、`:27`） |

数据不可用时的降级：baseline 缺失按空表（F-4）；扫描器输出目录不可写按 exit 2（F-3 同口径），不静默丢结果。

---

## 9 并发、幂等与性能预算

| 项 | 约定 |
|---|---|
| 并发 | 扫描器单进程、无共享写；同一时刻只允许一个实例写同一个 `--out`（后写覆盖，不追加） |
| 幂等 | 同一棵树连跑两次，`tmp/unused-exports.json` 逐字节一致（排序固定，时间戳不入输出） |
| 只读性 | 除 `--out` 外不写盘；不执行被扫代码（只做 AST 分析） |
| 性能预算 | `src/**/*.ts`（当前约 200 个文件）单次 < 5s；门禁新增段 < 5s；超 60s 视为失败并给退出码 2 |
| 门禁影响 | 观察期只多打印一行，不改变 `npm run check` 退出码（PRD:176） |

不扫 `scripts/**/*.mjs` 的导出：脚本层用文本索引，避免为 `.mjs` 再建一套 AST（PRD:144）。

---

## 10 安全与权限

- 扫描器**不 require / 不 import** 被扫文件，只解析源码文本 → 不会触发副作用代码。
- 默认 `--root` 为仓库根；`--root` 可指向仓外临时夹具（TC 夹具需要），但输出只写 `--out`。
- 不读取环境变量里的密钥；不打印源码内容，只打印 `file` / `symbol` / `reason`。
- 删除动作只允许在 git 工作树内、按批次提交进行；不提供自动删除脚本（避免「一键清仓」）。
- `output/` 与 `tmp/` 已在 `.gitignore:29`、`.gitignore:33` 忽略，扫描产物不会误进仓库。

---

## 11 观测与回滚

| 观测点 | 形式 | 判据 |
|---|---|---|
| 扫描器单跑 | stdout 首行 + `tmp/unused-exports.json` | 首行可被 `check-all` 打印（TC-R8-01） |
| 门禁 | `npm run check` 末行 | `check 全部通过`（`scripts/check-all.mjs:810`） |
| 评分链 | `npm run rules:score` | `baseline N 条；rules M 份`，N ≥ 1（`rule-baseline.mjs:73`） |
| 目录 | `git status --porcelain` | 目录级删除先有判定（PRD:207） |

回滚：

| 批次 | 回滚方式 |
|---|---|
| helper 迁移 | 单文件 `git revert`；helper 文件可直接删 |
| 扫描器 | 删文件 + 摘掉 `check-all` 接线段（不影响其他门禁） |
| 删除批次 | 每批一个提交，`git revert <sha>` 即恢复 |
| `rules/` 删除 | `git revert` 恢复 `.gitkeep`；评分链改回不带 `--rules-dir` 即恢复旧行为（旧行为本身扫空库，不建议） |

---

## 12 可观察验收判据

| 编号 | 判据 | 机判方式 | 对应需求 |
|---|---|---|---|
| V-1 | 总门禁通过 | `npm run check` 末行 `check 全部通过`，exit 0 | PRD:203 |
| V-2 | 脚本布局不退化 | `node scripts/common/checks/check-scripts-layout.mjs` 首行 `scripts-layout ok（N 个文件）`；且 `E_LEGACY` 零命中 | PRD:204（口径见假设 A-4） |
| V-3 | 三份 CLI 行为不变 | `node --test --test-reporter=tap` 跑三份现有测试，`# fail 0` | PRD:205 |
| V-4 | 扫描器可复跑 | 连跑两次，`tmp/unused-exports.json` 的 sha256 相同 | PRD:206 |
| V-5 | 批次可追溯 | 每个删除批次一个提交，信息形如 `B<n>: 删除 <k> 个文件 …` | PRD:207 |
| V-6 | 目录删除有判定且不越界 | `git status --porcelain` 中每条目录级删除都能在 PRD §1.4 找到判定为「删除」的行；`docs/handoffs/`、`docs/after/`、`docs/superpowers/plans/`、`data/docgen/definitions/` 下出现删除即判红 | PRD:208 |
| V-7 | 评分链不断 | `npm run rules:score` exit 0 且 `baseline N 条` 的 N ≥ 1 | PRD:209 |

---

## 13 需求承接表

| R | 需求 | 承接用例 | 状态 |
|---|---|---|---|
| R1 | helper 新增 + A-1 三份迁移，文案与退出码零变化 | TC-R1-01…TC-R1-12（12 条） | 全接 |
| R2 | 其余 11 份「不迁」并留理由 | TC-R2-01…TC-R2-04（4 条） | 全接；留档见附录 A |
| R3 | 只读未使用导出扫描器 + 不新增依赖（Q-2） | TC-R3-01…TC-R3-11（11 条，TC-R3-11 核依赖清单） | 全接 |
| R4 | 人工复核 + baseline 三态登记 | TC-R4-01…TC-R4-04（4 条） | 全接；stale 检测延后（假设 A-5） |
| R5 | 分批删除（≤10 文件/批） | TC-R5-01…TC-R5-05（5 条） | 全接 |
| R6 | 删根 `rules/` + 评分链指到 `output/rules` | TC-R6-01…TC-R6-06（6 条） | 全接 |
| R7 | 引用对齐（两处路径串） | TC-R7-01…TC-R7-04（4 条） | 全接 |
| R8 | 门禁两段式 + 转正条件 | TC-R8-01…TC-R8-05（5 条） | 全接 |
| R9 | 归档 / 占位 / 本地产物目录不动 | TC-R9-01…TC-R9-04（4 条） | 全接 |
| R10 | 批次可追溯 + 目录删除先有判定 | TC-R10-01…TC-R10-04（4 条） | 全接 |

不做或延后的两条，均在 TC 中留了出口：stale 检测（T-2）与观察期留档 schema（T-3）不进验收，只在建议节保留。

---

## 14 测试（只写测什么 / 为什么）

测试用例文件：`docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-testcase.md`

- 测**行为等价**：为什么——迁移的风险全在「文案与退出码被顺手统一」，必须用既有断言锁住。
- 测**判据能不能判**：为什么——扫描器最大的风险不是漏扫，而是「扫到 0 个仍报通过」和「非零即当失败」两类假信号。
- 测**状态机边界**：为什么——观察期与转正、脏树与干净树、冷克隆与已生成，三组状态错一个就会把合格实现判红。
- 测**目录不被动**：为什么——本任务唯一被允许删的是根 `rules/`，归档目录一旦被顺手清理无法用门禁发现。

---

## 15 依赖与风险

| 依赖 | 用途 | 失效影响 |
|---|---|---|
| `typescript`（`package.json:59`） | 建 `Program` 做 AST 分析 | 扫描器无法运行；不引入替代工具（PRD:17 明确不引 knip） |
| `scs` 0.2.2 | 规则库评分 | `rules:score` 不可用；不影响总门禁 |
| `git` | 批次可追溯、脏树判定 | F-9 前置失效 |

| 风险 | 触发场景 | 对策 |
|---|---|---|
| 文案被改 | 迁移时顺手统一措辞 | 只搬移；以三份现有测试的断言行作守卫（V-3） |
| 误删活垫片 | 只按文件名检索导入 | 检索式覆盖 `'./x.ts'`、`'../x.ts'`、`'components/x'` 三种写法（PRD:218） |
| 动态 import 误报 | 生成链用字符串路径加载 | `dynamicNote` 必填；人工复核后才删（F-8） |
| 扫描器拖慢门禁 | 全仓建 Program | 只扫 `src/**/*.ts`；超时 60s 判失败（§9） |
| 冷克隆失败形态变化 | 无 `output/rules` 时跑 `rules:score` | 设计上接受非 0 退出（F-10），并在输出里给 `InvalidInputPath` 指路 |

---

## 16 显式假设

| 编号 | 假设 | 来源 |
|---|---|---|
| A-1 | `rule-eval-status.mjs` 属于 A-1 三份之一；PRD:54 的「不同形」只是差异举例，不构成排除依据 | PRD:131、TC 假设 A-1 |
| A-2 | 「候选数」取 `candidates.length`（不含 `kept`）；「baseline 数」取数组长度 | TC 假设 A-2 |
| A-3 | `file` 统一为「相对 `--root` 的路径」，基线表与输出同口径，不得一边仓根一边夹具根 | TC 假设 A-3 |
| A-4 | V-2 的「N 不增」按「N 增量 = 本批新增 `.mjs` 数」执行（本批 +2 → 168）；若用户裁定维持字面口径，则 R1/R3 需改期 | PRD:204、TC §5.2 T-1（待裁定） |
| A-5 | baseline 失效（stale）检测不进验收，只作建议 | TC §5.2 T-2（待裁定） |
| A-6 | 观察期转正证据允许三来源之一，不硬性要求 JSON schema | TC §5.2 T-3（待裁定） |
| A-7 | 当前工作树已存在未提交的 B3 部分改动（根 `rules/` 已删、`rule-baseline.mjs` 已补 `--rules-dir`、两处路径已改）；实施时按 B3 批次提交收口，不重复改 | 本 session 事实 |
| A-8 | 扫描器 v1 只扫 `src/**/*.ts`，`scripts/**/*.mjs` 用文本索引，不建第二套 AST | PRD:144 |

---

## 17 绑定判据自核（五条）

| # | 判据 | 自核结果 |
|---|---|---|
| 1 | 文件存在且命名匹配 | `2026-12-04-retro-skills-redundancy-slimming-testcase.md` 与 spec 同目录；命名规则 = spec 文件名去掉 `-design.md` 后加 `-testcase.md` |
| 2 | 编写者独立 | TC 头写「编写者：senior-sdet」+ 独立性声明；spec 作者为主 agent，实现将由另一轮执行，三者不同 |
| 3 | 用例合格 | 59 条，五要素齐；P19 / N24 / B16，负例+边界 40 ≥ 19；覆盖总表 R1–R10 逐条对齐 |
| 4 | spec 外链 | 本节只写「测什么 / 为什么」，用例全部外链到 TC，不内联 |
| 5 | 一起送审 | spec、TC、本文件评审账（`round-check.md`）作为一件交付物送审；缺 TC 不送审 |

---

## 附录 A 11 份「不迁」清单

| # | 文件 | 差异类型 | 不迁理由 |
|---|---|---|---|
| 1 | `scripts/rule-eval/eval/rule-clean.mjs:31` | 可重复旗标 | `--model` 要按逗号切分并累积成数组，helper 需新增 `repeatable` 语义，收益低于风险 |
| 2 | `scripts/dev-workflow/checks/check-plan.mjs:37` | 子命令白名单 | 每个子命令只认一组旗标，且拒绝重复参数；helper 需引入 `allowedBySub` 与重复检测 |
| 3 | `scripts/rule-eval/eval/rule-baseline.mjs:35` | 退出通道不同 | 用 `console.error` + `process.exit(2)` 且文案为 `InvalidArgs: …`，与 `fail(2,…)` 不同通道 |
| 4 | `scripts/common/checks/check-type-boundary.mjs:109` | 存在性判定 | 只判 `--baseline` / `--zero` 出现了哪个，不取值；`--root` 另有专属文案 `--root 缺目录` |
| 5 | `scripts/common/tools/registry-index.mjs:53` | 逐旗标文案 | `--out 需要路径`、`--used 需要文件路径` 各自不同，且 `--write` / `--check` 互斥 |
| 6 | `scripts/common/checks/check-baseline-note.mjs:99` | 单旗标 + 异常通道 | 只有 `--base`，用 `throw new Error`，无值校验口径 |
| 7 | `scripts/rule-eval/eval/rule-report.mjs:1654` | 宽松解析 | 静默忽略未知旗标、不校验缺值；改成严格会改变现有调用行为 |
| 8 | `scripts/rule-eval/eval/rule-questions.mjs:248` | 子命令门控 | 按 `args.sub` 逐旗标门控，错误用 `console.error` + `process.exit(2)` |
| 9 | `scripts/rule-eval/eval/rule-report-index.mjs:11` | 转换 + 必填 | `--dir` 要 `resolve`，缺省报 `必须给 --dir <评测文件夹>` |
| 10 | `scripts/rule-eval/eval/rule-cross.mjs:26` | `sub + rest` 结构 | 首 token 是子命令，后续才是旗标；子命令白名单带专属说明文案 |
| 11 | `scripts/dev-workflow/checks/check-current-plans.mjs:42` | 逐旗标文案 | 只认 `--root` / `--manifest` / `--config`，未知参数文案为 `不认识的参数：…`（与 `未知参数：…` 不同） |

---

## 附录 B 与 PRD 的差异（三处待用户裁定）

| 编号 | 差异 | 本 spec 的处理 |
|---|---|---|
| T-1 | PRD:204 写「N 不增」，但 R1/R3 必然新增 `.mjs` | 按「增量口径」实现（假设 A-4），裁定前不把 N 写进判据 |
| T-2 | PRD 未要求 baseline 失效检测 | 不纳入验收，仅作建议（假设 A-5） |
| T-3 | PRD 未定观察期留档格式 | 只要求「能出示三类证据」（假设 A-6） |
