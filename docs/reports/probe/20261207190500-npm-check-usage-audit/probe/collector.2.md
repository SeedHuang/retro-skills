# 采集件（第二份）：collector.2

| 项 | 值 |
|---|---|
| 角色 | 采集方（只取数，不判结论） |
| task-id | `20261207190500-npm-check-usage-audit` |
| 采集时点 | `2026-12-07 19:54:02`（`Get-Date -Format 'yyyy-MM-dd HH:mm:ss'`） |
| `git rev-parse HEAD` | `ac868db06d3c5a48bc395dfe39512958c33c0341` |
| 采集起点工作树 | `git status --porcelain -uall` → 0 行（干净） |
| 可写范围 | 仅本文件；临时探针 `scripts/common/checks/fp-probe.check.mjs`（测完已删） |

## 1 环境

```
PS> Get-Date -Format 'yyyy-MM-dd HH:mm:ss'; git rev-parse HEAD
2026-12-07 19:54:02
ac868db06d3c5a48bc395dfe39512958c33c0341
```

采集起点前置检查：

```
PS> (git status --porcelain -uall | Measure-Object -Line).Lines
0
```

## 2 P3 实测：新增 checker 是否会改变 `check-impact --plan` 的输出

### 2.1 步骤

1. 新建空文件 `scripts/common/checks/fp-probe.check.mjs`
2. 执行 `node scripts/common/tools/check-impact.mjs --plan`
3. 删除该文件
4. 再执行 `node scripts/common/tools/check-impact.mjs --plan`

### 2.2 新建探针后：文件存在性 + git 状态

```
PS> Test-Path scripts/common/checks/fp-probe.check.mjs
True

PS> git status --porcelain -uall
?? scripts/common/checks/fp-probe.check.mjs
```

### 2.3 新建探针后：`--plan` 原样输出

```
PS> node scripts/common/tools/check-impact.mjs --plan; "===EXIT=$LASTEXITCODE==="
[impact] --plan：本会升级全量（改动了 1 个 src/scripts 文件，但没有任何测试依赖它们（疑似发现面缺口）），预览模式不执行
===EXIT=0===
```

首行原文（逐字）：

```
[impact] --plan：本会升级全量（改动了 1 个 src/scripts 文件，但没有任何测试依赖它们（疑似发现面缺口）），预览模式不执行
```

### 2.4 删除探针

已删除 `scripts/common/checks/fp-probe.check.mjs`。删除后：

```
PS> Test-Path scripts/common/checks/fp-probe.check.mjs
False
```

### 2.5 删除后复跑 `--plan` + git 状态

```
PS> node scripts/common/tools/check-impact.mjs --plan; "===EXIT=$LASTEXITCODE==="
impact 未执行（没有检测到改动文件；要验证请跑 npm run check）
===EXIT=0===

PS> git status --porcelain -uall
（无输出）

PS> (git status --porcelain -uall | Measure-Object -Line).Lines
0
```

> 记录：探针文件已按约定删除，工作树回到 0 行改动。本节之后仅写本文件 `collector.2.md`。

## 3 P1 依据：`docs/research/20261207190500-npm-check-usage-audit/index.md` §4.5.1「参数（四个）」表

文件：`docs/research/20261207190500-npm-check-usage-audit/index.md`
表头位置：第 161–162 行；四行数据位于第 163–166 行。原文逐字：

```
161	| 参数 | 取值来源 | 新场景怎么变 |
162	|---|---|---|
163	| 证据点 | 提交 / 批出口 / 交付 | 新增一类（送审、发布）→ 加一行 |
164	| 窗边界 | 由证据点推出 | 不变 |
165	| 路径 → 档 | §4.2 映射表 | 新路径 → 查不到即单窗 L4 |
166	| N 类型 | 状态覆盖 / flake | 判类型后选分散或连跑 |
```

引用的四行（含「证据点」行）：

- `docs/research/20261207190500-npm-check-usage-audit/index.md:163` → `| 证据点 | 提交 / 批出口 / 交付 | 新增一类（送审、发布）→ 加一行 |`
- `docs/research/20261207190500-npm-check-usage-audit/index.md:164` → `| 窗边界 | 由证据点推出 | 不变 |`
- `docs/research/20261207190500-npm-check-usage-audit/index.md:165` → `| 路径 → 档 | §4.2 映射表 | 新路径 → 查不到即单窗 L4 |`
- `docs/research/20261207190500-npm-check-usage-audit/index.md:166` → `| N 类型 | 状态覆盖 / flake | 判类型后选分散或连跑 |`

## 4 P2 依据：`docs/reports/probe/20261207190500-npm-check-usage-audit/index.md` 块 3 的 C2、C5

文件：`docs/reports/probe/20261207190500-npm-check-usage-audit/index.md`（`## 3 条件清单` 表，表头在第 30 行）。

原文逐字（含相邻行以定位）：

```
32	| C1 指纹可采 | 78ms / 81ms（差值 3ms） | 达标（≤1000ms 且差值 ≤200ms） |
33	| C2 未跟踪检出 | 两次均 True | 达标 |
34	| C3 索引检出 | True | 达标 |
35	| C4 ignored 不可见（反向对照） | 两次均 True | 达标（证实 ignored 逃逸，P0-17 成立） |
36	| C5 中途写入检出 | True | 达标 |
37	| C6 合并省时 ≥10% | 无 | 未取数 |
```

引用的两行：

- `docs/reports/probe/20261207190500-npm-check-usage-audit/index.md:33` → `| C2 未跟踪检出 | 两次均 True | 达标 |`
  - 实测值：`两次均 True`；判定：`达标`
- `docs/reports/probe/20261207190500-npm-check-usage-audit/index.md:36` → `| C5 中途写入检出 | True | 达标 |`
  - 实测值：`True`；判定：`达标`

## 采集方声明

独立采集：本文件由采集方单独执行，未参与条件撰写，未落四态（未做出达标/未定/满足等状态判定），仅原样记录命令与输出。除本文件与已删除的临时探针 `scripts/common/checks/fp-probe.check.mjs` 外，未修改、新建或删除任何文件。
