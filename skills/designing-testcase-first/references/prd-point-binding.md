# 门 2：PRD 需求点 ↔ V 覆盖表 ↔ R 承接表（自动核对）

> 判据来源：本技能 2026-12-11 补的机制。本文是判据唯一源；脚本 `scripts/common/checks/check-r-binding.mjs` 只实现本文，不另立判据。
> 适用范围：`docs/superpowers/specs/` 下按 `assets/spec-template.md` 写的新 spec，与同目录 `-testcase.md` 及其来源 PRD。
> 回答目标：PRD §5.2 的每个需求点是否都被「R 承接表 → 用例」接住，且两侧没有幽灵条目。

## 1 需求点口径

PRD §5.2「验收判据」表的一行 `V-x` = 一个需求点。§5.1 功能映射只作人读，不参与集合运算：`writing-prd` 自检已要求 §5.1 每个功能挂的 V 在 §5.2 有对应行，重复取一次会造出两个口径。

## 2 四张表与固定表头（表头即契约，改表头 = 改判据）

| 表 | 位置 | 固定表头 | 作用 |
|---|---|---|---|
| PRD 验收判据表 | PRD §5.2 | 首列 `编号`，且有 `判据` 列；数据行首格 `V-x` | 需求点全集（其它编号表不参与） |
| V 覆盖表 | testcase 的「V 覆盖核对」节 | 首列表头 `V`，且有一列表头 `折成的 R` | 需求点 → R |
| R 表 | testcase 的「需求条目」节 | 首列表头 `R` | R 全集 |
| R 承接表 | spec §2 | `R 编号` / `需求一句话` / `承接的 testcase 用例` / `技术落点` | R → 用例与落点 |

V→R 只登记在 V 覆盖表一处；spec 的 R 承接表不重复写 V，避免同一映射两处维护、两处漂移。

## 3 判据（差集全空才过）

1. PRD 的 V 全集 − V 覆盖表的 V 集 = ∅，否则 `V_MISSING`；
2. V 覆盖表的 V 集 − PRD 的 V 全集 = ∅，否则 `V_DANGLING`；
3. V 覆盖表每行「折成的 R」非空（`V_UNMAPPED`），且引用的 R 在 testcase R 表里（`V_REF_R_UNKNOWN`）；
4. testcase R 集 − spec R 承接表 R 集 = ∅（`R_MISSING_IN_SPEC`）；反向 = ∅（`R_DANGLING_IN_SPEC`）；
5. spec 每行：有 TC（`R_NO_TC`）、每条 TC 在 testcase 全文可查（`TC_UNKNOWN`）、技术落点非空（`R_NO_LANDING`）；
6. 重复编号：PRD §5.2、V 覆盖表、testcase R 表、spec R 承接表出现同一编号的重复行 → `V_DUP` / `R_DUP`，判红；重复行仍逐行核对，不因去重跳过。

结构缺件（`NO_PRD_POINTS` / `NO_V_TABLE` / `NO_R_TABLE`）与重复行、上述差集一样判红。

## 4 命令与留痕

- 命令：`npm run check:r-binding -- <spec 相对路径>`
  - 用位置参数传 spec：npm 会把 `--xxx` 形式的透传参数当自己的配置吞掉；直跑 `node scripts/common/checks/check-r-binding.mjs --spec <路径>` 时两种写法都认。
  - PRD 与 testcase 路径默认读 spec 头部 `> **来源 PRD**：` / `> **Testcase**：` 行的反引号路径；可用 `--prd` / `--testcase` 覆盖。
  - 输出：过 → 首行 `r-binding ok（points n / R m / TC k / missing 0 / dangling 0）`；红 → 首行 `r-binding fail（...）` + stderr 逐条 `[r-binding] <code> <target>：<message>`。
  - 退出码：0 过 / 1 红 / 2 用法错。
- 节点：门 2（送审前；三档共用）。
- 留痕：把 `r-binding ok（points n / R m / TC k / missing 0 / dangling 0）` 整行抄进送审说明，不写「已核」。

## 5 边界与豁免

- **历史 spec 豁免**：2026-12-11 前写的 spec（R 表以 Q 编号为键、testcase 无 V 覆盖表）不跑本门，也不回填；若该 spec 要再进 plan（存量修订），先补 V 覆盖表与 R 表再跑。
- 本门不判用例本身是否正确（senior-sdet 职责）、不判 TC 是否被 S 表接住（门 1）、不判 plan 是否认领 TC（plan 认领闭合）。
- 本门不接 `npm run check`：它按单个 spec 运行，历史设计件不可能满足；全量门不因个别设计件缺表而红。
- 脚本与本文冲突时以本文为准，修脚本后同步复跑 `node --test scripts/common/checks/check-r-binding.test.mjs`。
