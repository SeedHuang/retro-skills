# retro-skills 冗余与目录瘦身（PRD）

> **状态**：草案（待评审；Q-1…Q-5 已由用户于 2026-12-04 裁定，见 §0 与 §7）
> **创建**：2026-12-04 15:30:13
> **来源**：本轮对话（2026-12-04，用户与主 agent）。起因是用户提问「是否存在大量可提取的冗余、重复、无用代码和文件夹」。agent 先做了一轮只读盘点，随后试做了 3 个文件的改动，经用户裁定**全部撤回**（工作树现为 `git status --porcelain` 空输出）。本文档是该盘点的正式结论与技术方案，替代此前的口头预览。
> **适用范围**：`d:\Seed\retro-skills` 仓库的 `src/`、`scripts/`、`data/`、`docs/`、`skills/` 与仓库根目录；对象是「代码重复」「未使用的导出与文件」「目录去留」三类。
> **回答目标**：回答四个问题——现状是什么（哪些冗余确实存在、哪些是误判）、用什么技术方案处理、怎么落地、按什么顺序做。
> **不适用**：`output/` 生成物内容；`scripts/` 全量转 TS；`skills/` 正文措辞重写；`scs` 外部 CLI 的行为与版本升级；任何退出码或报错文案的语义变更。

---

## 0 结论摘要（已裁）

| 编号 | 议题 | 裁定（2026-12-04） | 前置 / 备注 |
|---|---|---|---|
| Q-1 | CLI 参数解析是否收敛到公共 helper | 收敛，**只收同形的 3 份**；其余 11 份明确「不迁」并写明理由 | 迁移不得改报错文案与退出码 |
| Q-2 | 死代码检测用什么 | 用已装的 `typescript` 编译器 API 自写只读扫描器，不引入 knip | 超过 200 行仍收不住误报时再评估 knip |
| Q-3 | 仓库根 `rules/` 是否删除 | **删除**：产出物已全部落 `output/rules` | 删前必须给 `scripts/rule-eval/eval/rule-baseline.mjs:59` 补 `--rules-dir` |
| Q-4 | `docs/` 归档是否瘦身 | **不处理**：`docs/handoffs/` 等归档原样保留 | 不删、不加索引、不分桶 |
| Q-5 | 未使用导出是否进门禁 | 先出清单（不拦），再只拦「新增超标」 | 转正条件按事件判定，见 §3.4 |

一句话结论：**不存在「大量」死代码**；存在的是「一处成规模的手写重复（14 份 CLI 解析，其中 3 份同形）+ 一批设计上必须保留的归档与占位目录」。真正缺失的是**检测能力**，不是删除量。

---

## 1 事实基线

### 1.1 规模与门禁现状

| 项 | 值 | 取数方式 |
|---|---|---|
| `scripts/` 生产与测试文件数 | 166 | `node scripts/common/checks/check-scripts-layout.mjs` → `scripts-layout ok（166 个文件）` |
| `src/` 测试文件基线 | 66 | `data/ts-baseline.json` 的 `testFiles` 字段 |
| 当前总门禁 | 通过 | `npm run check` → 末行 `check 全部通过`，exit 0 |
| 当前工作树 | 干净 | `git status --porcelain` → 空输出 |

### 1.2 CLI 参数解析：14 份手写，只有 3 份同形

检索式：在 `scripts/` 内检索 `^function parseArgs`，汇总为 `Found 14 total occurrences across 14 files`。

**同形的 3 份**（`valueOf` 缺值判断逐字相同，退出通道都是 `fail(2, msg)`）：

- `scripts/common/doc/md-table.mjs:18`
- `scripts/rule-eval/eval/rule-eval-session.mjs:17`
- `scripts/rule-eval/eval/rule-eval-status.mjs:21`

**不同形的 11 份**，差异可归为四类（这是不能一把梭的原因）：

| 差异类型 | 代表文件 | 具体差异 |
|---|---|---|
| 可重复旗标 | `scripts/rule-eval/eval/rule-clean.mjs:36` | `--model` 要按逗号切分并累积 |
| 子命令白名单 | `scripts/dev-workflow/checks/check-plan.mjs:37` | 每个子命令只认一组旗标，且拒绝重复参数 |
| 退出通道不同 | `scripts/rule-eval/eval/rule-baseline.mjs:41` | 用 `console.error` + `process.exit(2)`，不走 `fail` |
| 文案与码不同 | `scripts/rule-eval/eval/rule-eval-status.mjs:21` | 同一处失败要带 `'bad_arg'` 码；另有 `--flag=value` 形态 |

共享库里已有通用解析器：`node_modules/@seedhuang/retro-skills-utils/dist/cli/args.d.ts:16` 导出 `parseFlags`，但其语义是「宽松解析」（不拒未知旗标、不校验缺值），与本仓 14 份的严格语义不同，不能直接替换。

### 1.3 兼容垫片与「看着像死代码其实活着」

| 对象 | 真实状态 | 依据 |
|---|---|---|
| `src/docgen/builders/agents/components/exitCodes.ts` | 只有两行 re-export，**有 2 个活读者** | `src/docgen/builders/agents/components/renderByName.ts:4`、`src/docgen/builders/agents/test/policy-layer.test.ts:6` |
| `src/docgen/builders/agents/cli.ts` | 注释自称「兼容入口」，但仍是**活入口** | `scripts/check-all.mjs:277` 以子进程调用它 |
| `rules/verify/checks.ts` 与 `agents/verify/checks.ts` | 同名但**不同域**，共用算子表已单源 | `src/docgen/models/shared/operators.ts` 文件头注释 |

### 1.4 目录审计：候选全部有保留理由

| 目录 | 现状 | 判定 | 依据 |
|---|---|---|---|
| `rules/`（仓库根） | 仅 `rules/.gitkeep` | **删除** | 产出物已迁 `output/rules`（`src/layout.ts:21`、`src/docgen/models/rules/kind.ts:57`、`src/docgen/builders/agents/components/baseline.ts:3-4`）；`scs` 默认库仍是 `<root>/rules`，删前要给 `scripts/rule-eval/eval/rule-baseline.mjs:59` 补 `--rules-dir` |
| `data/docgen/definitions/{agent,common,rule}/` | 仅 `.gitkeep` | 不删（规划占位） | `docs/superpowers/specs/2026-11-30-model-render-unification-design.md:68` |
| `docs/handoffs/` | 114 篇（检索 `^#` 汇总 `across 114 files`） | 不处理（用户裁定） | `skills/docs-placement/SKILL.md:21` 写「一次性 / 不改写」 |
| `docs/superpowers/plans/` | 82 篇（`across 82 files`） | 不删 | `skills/docs-placement/SKILL.md:20` 写「执行完勾选，不搬」 |
| `docs/after/` | 22 篇（`across 22 files`） | 不删 | 未决事项池，条目搬走才消失 |
| `dist/` `output/` `tmp/` `.screenshots/` `.superpowers/` `.session/` `.trae/` | 本地产物 | 不删 | `.gitignore:8,12,16,21,28,29,33` |

**结论**：本轮**可删目录数 = 1**（仓库根 `rules/`）。判据不是「目录是否空」，而是「产出物是否已迁走」：规则产物统一落 `output/rules`，根 `rules/` 只剩占位，删除的前提是把外部 CLI 的库路径一起指过去。

### 1.5 检测能力缺口（真正的病根）

| 缺口 | 证据 |
|---|---|
| TS 未开未使用检查 | `tsconfig.json:6` 只有 `"strict": true`，无 `noUnusedLocals` / `noUnusedParameters` |
| 无死代码工具 | `package.json:57-59` 的 `devDependencies` 只有 `@types/node` 与 `typescript` |
| 无「未使用导出」门禁 | `npm run check` 的输出里没有对应段落（`check-waivers` / `scripts-layout` / `check-legacy-paths` 都不管导出引用） |

因此「还有多少死导出」目前**没有数据**，任何数字都只能是猜测。这决定了落地顺序：**先造尺子，再动手**。

---

## 2 目标与非目标

**目标**

1. 建立一份可复跑的「未使用导出 / 未引用文件」清单，取代人工逐文件猜。
2. 把确实同形的重复收敛到一处，且**报错文案、退出码、参数形态零变化**。
3. 每个删除批次都能用 `npm run check` 独立验收，且可单独回滚。
4. 给目录去留留下书面判据，避免下一轮再问一遍。

**非目标**

- 不改 `output/` 生成物内容与生成链语义。
- 不做 `scripts/` 转 TS（已有独立 PRD）。
- 不重写 `skills/` 正文。
- 不为「减少行数」牺牲报错可读性。
- 不动 `scs` 外部 CLI 的默认行为。

---

## 3 技术方案

### 3.1 方案 A：CLI 参数解析收敛

**新增文件**：`scripts/common/lib/cli-args.mjs`（`common/lib` 是布局守卫允许的功能组，文件名符合小写 kebab）。

**API**：

```
parseFlags(argv, spec, onError, { bool = [], equals = [] }) → Record<string, string|boolean>
```

- `spec`：`{ '--flag': 'key' }`，键名即输出属性名（解决 `--lock-id → lockId`、`--report-staleness → staleness` 这类改名）。
- `bool`：开关旗标，不取值。
- `equals`：允许 `--flag=value` 形态的旗标。
- `onError(msg)`：由调用方注入，helper 负责 `throw onError(msg)`。这样 `fail(2, msg)`、`fail(2, msg, 'bad_arg')`、`console.error + process.exit` 三种通道都能原样保留。

**分批策略**（按形状，不按目录）：

| 批次 | 范围 | 判断依据 |
|---|---|---|
| A-1 | `md-table` / `rule-eval-session` / `rule-eval-status` | `valueOf` 三处逐字相同 |
| A-2 | 需要「可重复旗标」或「子命令白名单」的 5 份 | 需要给 helper 加 `repeatable` / `allowedBySub`，或保持原样 |
| A-3 | 退出通道为 `console.error + process.exit` 的 4 份 | 需要单独注入通道，收益低于风险时可**不迁** |

**约束（硬）**：报错字符串逐字保留。现有测试直接断言这些字面量，例如 `scripts/rule-eval/eval/rule-eval-session.test.mjs:121` 断言 `参数缺值 → exit 2`，`scripts/rule-eval/eval/rule-eval-status.test.mjs:222` 断言 `未知参数 → exit 2`。

### 3.2 方案 B：未使用导出扫描器（先出清单，不删）

**新增文件**：`scripts/common/checks/check-unused-exports.mjs`（只读，默认 exit 0）。

**实现路线**：

1. 用 `typescript` 的编译器 API 建 `Program`，对 `src/**/*.ts` 收集导出符号（`getExportsOfModule`）。
2. 对全仓（`src/` + `scripts/` + `skills/`）建引用索引：`import` / `require` / 动态 `import()` 的说明符，以及 `index.ts` 的 barrel 再导出。
3. 判据：符号在所有非自身文件中零引用 → 进候选清单。
4. 输出两份：`tmp/unused-exports.json`（机器）+ stdout 人读清单（按目录分组）。
5. `baseline` 放 `data/quality/unused-exports-baseline.json`，登记「确认保留」的符号与理由，避免每轮重判。

**为什么不用 knip**：本仓门禁的原则是「零额外运行时依赖、可进 `npm run check`」；`typescript` 已在 `devDependencies`，自写脚本不需要新装包，也不会与 Node 22 的 type-stripping 冲突。

**已知误报面**（必须写进脚本注释）：

- 动态 `import()` 与非字面量说明符；
- 仅被 `output/` 生成链经字符串路径使用的符号；
- 只在 `package.json` 命令里被 `node xxx.ts` 直接执行的入口文件；
- 测试或 `data/` 里以字符串出现的路径引用。

### 3.3 方案 C：目录处置

| 目录 | 动作 | 做法 |
|---|---|---|
| `rules/`（仓库根） | 删除 | 删 `rules/.gitkeep`；同步给 `scripts/rule-eval/eval/rule-baseline.mjs:59` 的 `scs check rules` 补 `--rules-dir <output/rules>`，否则 `npm run rules:score` 会扫到空库 |
| `docs/handoffs/` 等归档 | 不处理 | 用户裁定：不删、不加索引、不分桶 |
| `data/docgen/definitions/*/` | 保留 | 规划占位，来源指针留待后续 |
| `dist/` `output/` `tmp/` `.session/` 等 | 保留 | 本地产物，删了会重建 |

删除 `rules/` 属于「搬走」，按 `skills/docs-placement/SKILL.md` 的硬约束要回扫引用。已确认需要对齐的两处，都只改路径字符串（删掉过期写法），不改语义：

1. `skills/rule-modeling/SKILL.md:3` 与第 27 步仍写 `rules/<id>.md`，与现役 `output/rules` 不一致。
2. `docs/architecture.md:24` 的数据流图仍把 `rules/` 画成全局规则的同步源；`aas list` 实测的源是 `output/rules`（该行已改为 `output/rules/`）。

### 3.4 方案 D：防复发

在 `scripts/check-all.mjs` 增加一段（编号沿用现有 ② 段续），调用 `check-unused-exports.mjs`：

- 第一阶段：只打印数量，不判红（观察期）。
- 第二阶段：`当前候选数 > baseline 数` 才判红，且只拦**新增**。

**转正条件（按事件，不按轮数）**：观察期内至少出现 3 次「带新增导出」的真实改动，扫描器全部判对（零误报、零漏报），且累计 10 次 `npm run check` 通过；时间上以 2 周兜底，先到者算。期间出现一次误报即重置计数。

---

## 4 落地顺序

| 批次 | 内容 | 出口判据 | 回滚 |
|---|---|---|---|
| B0 | 冻结基线：记录 `npm run check` 全文、`scripts-layout` 文件数、`git status` | 三项都有原文留档 | 无需回滚 |
| B1 | 写 `check-unused-exports.mjs`（只读、不接线） | 脚本对当前树能跑通并输出清单 | 删文件即可 |
| B2 | 人工复核清单：逐条标「删 / 留 / 需确认」，落到 `data/quality/unused-exports-baseline.json` | 每条都有判定与依据 | 改 baseline 即可 |
| B3 | 删除批次：按清单删未使用导出与文件（每批 ≤10 个）+ 删根 `rules/`、把 `scs check rules` 指到 `output/rules`、对齐 `rule-modeling` 与 `architecture.md` 的路径字符串 | 每批 `npm run check` 通过；`npm run rules:score` 退出码 0 且记录非空 | `git revert` 单批提交 |
| B4 | 方案 A-1：迁 3 份同形 CLI 解析 + 定向测试 | 3 个测试文件全绿、`check` 全绿 | 单批 revert |
| B5 | 方案 A-2 / A-3：按形状评估，能省则迁，不能省则写「不迁理由」 | 同上 | 同上 |
| B6 | 接线门禁（方案 D 观察期）+ 文档索引（方案 C） | `check` 全绿且新增段落有输出 | 摘掉接线段 |

顺序理由：B1–B3 处理「未知量」（可能真的多），B4–B5 处理「已知量」（确定只有 3 份同形），B6 收口防复发。**先造尺子再动手**，避免凭感觉删。

---

## 5 验收判据（可机判）

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | 总门禁通过 | `npm run check` 末行 `check 全部通过`，exit 0 |
| V-2 | 脚本布局不退化 | `node scripts/common/checks/check-scripts-layout.mjs` 首行 `scripts-layout ok（N 个文件）`，N 不增 |
| V-3 | CLI 解析迁移不改行为 | `node --test scripts/rule-eval/eval/rule-eval-session.test.mjs scripts/rule-eval/eval/rule-eval-status.test.mjs scripts/common/doc/md-table.test.mjs` 全通过 |
| V-4 | 扫描器可复跑且结果稳定 | 同一棵树连跑两次，`tmp/unused-exports.json` 内容一致 |
| V-5 | 删除批次可追溯 | 每个批次一个提交，提交信息含批次号与文件数 |
| V-6 | 目录无未说明删除 | `git status --porcelain` 中目录级删除必须先在 §1.4 表格里有判定 |
| V-7 | 删 `rules/` 后评分链不断 | `npm run rules:score` 退出码 0，且输出 `baseline N 条` 的 N ≥ 1 |

---

## 6 风险与对策

| 风险 | 触发场景 | 对策 |
|---|---|---|
| 报错文案被改 | 迁移时顺手统一措辞 | 迁移只允许「搬移」，文案字符串原样复制；以测试断言行作为守卫 |
| 误删活垫片 | 只按文件名检索导入 | 检索式同时覆盖 `'./x.ts'`、`'../x.ts'`、`'components/x'` 三种写法 |
| 外部 CLI 依赖被删 | 删根 `rules/` | 已裁删除；删前给 `rule-baseline.mjs:59` 补 `--rules-dir <output/rules>`，删后跑 `npm run rules:score` 验证记录非空 |
| 动态 import 误报 | 生成链用字符串路径加载 | 扫描器输出需人工复核，不自动删 |
| 扫描器拖慢门禁 | 全仓建 Program | 只扫 `src/**/*.ts`，`scripts/` 用文本索引；超时给上限 |

---

## 7 已裁结论与遗留

**已裁（2026-12-04，用户）**

| 编号 | 结论 |
|---|---|
| Q-1 | 只迁 A-1 的 3 份；其余 11 份明确「不迁」并写明理由 |
| Q-2 | 自写扫描器，不引 knip |
| Q-3 | 删除根 `rules/`；前置 = 给 `scs check rules` 补 `--rules-dir` |
| Q-4 | `docs/handoffs/` 不处理（不删、不加索引、不分桶） |
| Q-5 | 门禁分两段：清单期不拦，转正后只拦新增 |

**遗留待确认**

1. 观察期兜底：按事件转正（连续 3 次带新增导出的改动零误报 + 累计 10 次 `npm run check`），时间 2 周兜底，是否可接受？
2. 自写扫描器的止损线：超过 200 行仍收不住误报时，是否允许改评估 knip？
3. 冷克隆且未生成 `output/rules` 时，`npm run rules:score` 会从「0 条」变成非零退出（`--rules-dir` 指向不存在的目录），是否接受这个新失败形态？
