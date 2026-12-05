# gate-record：docs-placement → scs `doc` + testcase-first 流程（T0：scs 命令组 + 本仓放置配置）

> 实例路径：`docs/devworkflows/20261205113623-docs-placement-scs-and-testcase-first-flow/gate-record.md`
> plan = `docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md`（T0～T8）
> spec = `docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md`
> 状态：T0 已完成（scs `doc` 命令组六子命令 + 本仓 `doc-placement.json` + B0 五条门禁）；T1 起待开工。

## 0 体系必填项（spec §6.2；只对新增任务目录生效）

| 项 | 值 |
|---|---|
| 批次号 | T0-scs-doc |
| 子批 | 3c095767..f202c75f |
| 映射行数 | 0 |
| 申报人 | 主 agent |
| 语义签字人 | 审计 |
| 拒签记录 | 无 |

> 映射行数为 0：T0 只新增 scs 侧命令与本仓配置，不改 `output/` 产物文本，`semantic-map.json` 该批次下无行，与实算一致。

## 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | 开工基线：登记笔先行、工作树无他人改动、命名检查通过、六子命令齐全 | `git status --short` 空输出；`npm run doc:name` 末行 `命名检查通过（docs）`；`scs doc --help` 含六个子命令 | 主 agent | 用户（2026-12-05 交接词授权） | 过 |
| ② | B0 门禁（scs 仓，先 build 后 install）：五条命令全 0、`doc.test.ts` 5 passed、`--help` 六名齐全 | `npm run typecheck` 无输出；`npx vitest run src/commands/doc.test.ts` 末行 `Tests 5 passed (5)`；`scs doc --help` 退出 0 | 主 agent | 审计（用户 2026-12-05 交接词授权代签） | 过 |
| ③@T0 | T0 出口：本仓配置 7 条 rules + 7 条 skipRefPaths；夹具冒烟 init / name / new / tree / migrate 全 0 | `git ls-files doc-placement.json` 命中；`scs doc tree --dir docs/prd --require-index --root $f` 首行 `结构检查通过（docs/prd）` | 主 agent | 审计（用户 2026-12-05 交接词授权代签） | 过 |

## 1 基线（T0 开工）

| 项 | 值 |
|---|---|
| 登记笔 | `3c09576764877e82e755ced8904fe338d21bd60b`（`chore(plan): register docs-placement-scs-flow`） |
| `$base` | `3c095767`（= 登记笔本身；后续实现改动与 V-12 / TC-E-13 均以此为基） |
| 本仓 T0 实现笔 | `f202c75f`（`feat(doc): add doc-placement.json for repo layout`） |
| scs 仓 T0 实现笔 | `603f08b`（`feat(cli): add scs doc command group`） |
| 开工时 `npm run doc:name` | `命名检查通过（docs）`（exit 0） |

> 登记笔与审计产物格式修正（`docs/reports/review/2026-12-05-docs-placement-scs-flow/delivery-audit.md` 的表格列数）同笔提交，二者都先于 `$base`，不参与任何 diff 判据。

## 2 B0 门禁读数（T0 Step 5，cwd = `d:\Seed\skill-common-script`，先 build 后 install）

| # | 命令 | 退出码 | 读数 |
|---|---|---|---|
| 1 | `npm run typecheck` | 0 | 无输出（0 错误） |
| 2 | `npx vitest run src/commands/doc.test.ts` | 0 | `Tests 5 passed (5)` |
| 3 | `npm run build` | 0 | `tsc -p tsconfig.build.json` 无输出 |
| 4 | `npm i -g .` | 0 | `up to date` |
| 5 | `scs doc --help` | 0 | `init` / `name` / `new` / `tree` / `rename` / `migrate` 六名齐全 |

## 3 夹具冒烟（T0 Step 6，TC-J-04；`--root` 指仓外临时目录）

| 命令 | 退出码 | 输出首行 |
|---|---|---|
| `scs doc init --root $f` | 0 | `已生成 doc-placement.json` |
| `scs doc name --check docs --root $f` | 0 | `命名检查通过（docs）` |
| `scs doc new --dir docs/prd --topic smoke --root $f` | 0 | `docs/prd/20261205143153-smoke/index.md` |
| `scs doc tree --dir docs/prd --require-index --root $f` | 0 | `结构检查通过（docs/prd）` |
| `scs doc migrate --dir docs/prd --json --root $f` | 0 | `{ "ok": true, "code": "OK", "data": { "tasks": [], "skipped": [] }` |

## 4 偏差与口径（不得静默改）

| # | 项 | 处置与依据 |
|---|---|---|
| 1 | gate-record 建档时点后移到 T0 收尾 | 新增任务目录（戳 ≥ `20261202093627`）的 §0「子批 base..tip」只能在实现笔落地后回填；先建空账会让 `[gate-record]` 段必红。本次按 `20261204064716` 台账先例「代码笔 + 台账笔分两次提交」处置 |
| 2 | T0 在本仓为两笔提交（配置笔 + 台账笔） | 同第 1 条：`tip` 需配置笔的 SHA，无法在同一笔内自指；全局约束「每批一个 commit」的解释按此例执行 |
| 3 | `doc.ts` 相对 DEMO §1 的差异 | 按 plan Step 2：`skipRefPaths`（仅改写生效、同名检测仍扫全仓）、`--json` 提示走 `data.note`、配置 fail-closed 校验（rules / `dir` 不含 `..` / stamp 与 layout 枚举 / `--config`·`--dir`·`--template` 必须落在 `--root` 内）、`migrate --apply` 目标已存在转 `skipped`（`why: 目标已存在`）且 exit 1 |
| 4 | 写盘失败口径 | `init` / `new` 写失败给 `无法写入：<rel>`，退出码 2；`ensureConfig` 无法写默认配置时退回内置默认并给 `data.note`（文本模式走 stderr） |
| 5 | `DEFAULT_CONFIG` 不含 `skipRefPaths` | 守 spec §9 A2：scs 默认值不得指向具体仓布局；该键只写在本仓 `doc-placement.json` |
| 6 | 本仓 `doc-placement.json` 的 7 条 `skipRefPaths` | `docs/after/**`、`docs/handoffs/**`、`docs/research/**`、`docs/reports/**`、`docs/devworkflows/**`、`docs/superpowers/**`、`src/observation-check/test/fixtures/**`（spec §11.2.3） |
