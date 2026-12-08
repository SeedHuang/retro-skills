# `npm run check` 档位与管制 — 技术设计

> **设计档**：全量｜**N**：3（全量 3 / 标准 2 / 轻量 1，设计档与 N 必须对应）
> **来源 PRD**：`docs/prd/20261207222832-npm-check-tier-governance/index.md`
> **Testcase**：`docs/superpowers/specs/2026-12-07-npm-check-tier-governance-design-testcase.md`（与 spec 同目录；命名按 `spec-testcase-gate` 判据 1）
> **状态**：草案｜**创建**：2026-12-07
> **退回重做记录**：无

## 1 结论与范围（结论先行）

把 PRD 的四档管制落成 5 个批次：spec 模板加「check 使用点表」、四个技能各加一条触发挂点、新建审查技能 `reviewing-check-usage`、用真实任务跑一次全链。**不做**：不改检查器（`check-all.mjs` / `check-impact.mjs`）、不建全局登记表、不批量回填存量 31 行、不改 `TRAE-code-review`、不做 CI / git hook。背景与事实基线留在 PRD §1，本文不重复。

## 2 R → testcase 承接表

| R 编号 | 需求一句话 | 承接的 testcase 用例 | 技术落点 |
|---|---|---|---|
| R1 | Q-1：PRD 只禁执行性指令行，三类豁免不判红 | TC-001, TC-002, TC-003, TC-004, TC-005, TC-006, TC-007 | `skills/writing-prd/SKILL.md`（验证节）、`skills/reviewing-check-usage/SKILL.md`（C1） |
| R2 | spec 模板加 check 使用点表，tiers 必备项同步 | TC-008, TC-009, TC-010, TC-011, TC-012, TC-013, TC-014 | `skills/designing-testcase-first/assets/spec-template.md`、`references/tiers.md`、`SKILL.md` |
| R3 | 四个触发挂点落文；设计类挂点以「表存在」为条件 | TC-015, TC-016, TC-017, TC-018, TC-019, TC-020, TC-021, TC-022, TC-023 | 四个技能文件（见 S-08～S-13） |
| R4 | 审查技能形态与三处登记 | TC-024, TC-025, TC-026, TC-027, TC-028, TC-029, TC-030, TC-031 | `skills/reviewing-check-usage/`、`skilldependencies/manifest.json`、`skilldependencies/reviewing-check-usage.json`、`docs/guide/skills/README.md` |
| R5 | 审查输出：汇总行与 6 列问题卡 | TC-032, TC-033, TC-034, TC-035, TC-036, TC-037, TC-038 | `skills/reviewing-check-usage/SKILL.md`（§输出） |
| R6 | V-8 / V-7 / V-9：出处、节点、档位、C4/C8 反证 | TC-039, TC-040, TC-041, TC-042, TC-043, TC-044, TC-045, TC-046, TC-047, TC-048, TC-049 | `skills/reviewing-check-usage/SKILL.md`（C1/C2a/C3/C4/C8） |
| R7 | C2a / C2b / C5 / C6 / C7 / C9 判据可跑 | TC-050, TC-051, TC-052, TC-053, TC-054, TC-055, TC-056, TC-057 | `skills/reviewing-check-usage/SKILL.md`（C2–C9） |
| R8 | 键与凭证：沿用、fail 不沿用、键变重审 | TC-058, TC-059, TC-060, TC-061, TC-062, TC-063 | `skills/reviewing-check-usage/SKILL.md`（§键与凭证）、`docs/reports/check-keys.jsonl` |
| R9 | 存量 31 行不回填、不成批改写 | TC-064, TC-065, TC-066, TC-067, TC-068 | 全仓活载体（只读核）；`docs/reports/check-keys.jsonl` 豁免 |
| R10 | B4 全链实测与 B5 转 rule 评估 | TC-069, TC-070, TC-071, TC-072, TC-073, TC-074, TC-075 | 真实任务目录、`docs/devworkflows/<任务>/gate-record.md`、PRD §7 遗留 |
| R11 | 失败面与输入形态：非法输入 / `--worktree` / 并发折叠 / 用户否决 | TC-076, TC-077, TC-078, TC-079 | `skills/reviewing-check-usage/SKILL.md`（§输入、§凭证、§输出） |

## 2.1 S 条款表（TC → 条款 → 落点）

| S 编号 | 条款（施工要求，一条一句） | TC | 落点 |
|---|---|---|---|
| S-01 | B0 出口：PRD 状态为「已定稿」，Q-1…Q-5 有签字与裁定记录 | TC-001 | 落点: `docs/prd/20261207222832-npm-check-tier-governance/index.md`（已存在） |
| S-02 | PRD 中「执行性指令行」出现 check 命令即判红（C1 的 PRD 分支） | TC-002 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-03 | 三类不计：取数方式列、批次出口 / 验收判据内的机判命令、引用他文原文 | TC-003, TC-004, TC-005 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-04 | 豁免边界：改写原文、把命令写成祈使句时不适用豁免 | TC-006, TC-007 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-05 | spec 模板含「check 使用点表」三列（命令 / 节点 / 出处）+ 应有档只读列；缺列判红 | TC-008, TC-009, TC-010 | 落点: `skills/designing-testcase-first/assets/spec-template.md`（已存在） |
| S-06 | 设计档位改名「设计档」避撞词；tiers §4 必备项加「spec 必备含 check 使用点表」 | TC-011, TC-012, TC-013 | 落点: `skills/designing-testcase-first/assets/spec-template.md`、`references/tiers.md`（已存在）+ 本任务 spec / testcase 头部（本次已改） |
| S-07 | `designing-testcase-first` 的验证节要求「表存在」，不要求该技能执行审查 | TC-014 | 落点: `skills/designing-testcase-first/SKILL.md`（已存在） |
| S-08 | 挂点①：`writing-prd` 验证节写触发指令，命中行带节点词 | TC-015 | 落点: `skills/writing-prd/SKILL.md`（已存在） |
| S-09 | 挂点②：`designing-testcase-first` 验证节只断言表存在；tiers §4 同步 | TC-016, TC-017 | 落点: `skills/designing-testcase-first/SKILL.md`、`references/tiers.md`（已存在） |
| S-10 | 挂点③：`carrier-conventions` 验证节写触发指令 | TC-018 | 落点: `skills/carrier-conventions/SKILL.md`（已存在） |
| S-11 | 挂点④：`stage-3-implementation.md:11` 旁写交付段触发指令 | TC-019 | 落点: `skills/dev-workflow/references/stage-3-implementation.md`（已存在） |
| S-12 | 挂错节判红：指令必须落在指定节，且命中行含节点词 | TC-020, TC-021, TC-022 | 落点: `skills/writing-prd/SKILL.md`、`skills/designing-testcase-first/SKILL.md`、`skills/carrier-conventions/SKILL.md`、`skills/dev-workflow/references/stage-3-implementation.md`（已存在） |
| S-13 | 同一文件多处命中时，只认目标节区间内那处 | TC-023 | 落点: `skills/writing-prd/SKILL.md`、`skills/designing-testcase-first/SKILL.md`、`skills/carrier-conventions/SKILL.md`、`skills/dev-workflow/references/stage-3-implementation.md`（已存在） |
| S-14 | 技能目录名与 `SKILL.md` 名均为 `reviewing-check-usage`；`scs check skills` 0 findings；C1–C9 恰 9 项 | TC-024, TC-025, TC-026 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-15 | 漏判据或改名（`validating-check-x`）判红 | TC-027, TC-028 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-16 | 三处登记齐：manifest 列表、同名清单、指南一节；少一处判红 | TC-029, TC-030, TC-031 | 落点: `skilldependencies/manifest.json`、`skilldependencies/reviewing-check-usage.json`（待建）、`docs/guide/skills/README.md`（已存在） |
| S-17 | 汇总行四段可解析；有责与零条两种形态都合规 | TC-032, TC-033, TC-034 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-18 | 汇总行缺「核对不一致」段判红；问题卡表头必须 6 列 | TC-035, TC-036 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-19 | 问题卡按 P0→P2 排序；修改意见必须是可替换整行 | TC-037, TC-038 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-20 | 新增行必须带节点词 + 出处类别（枚举内）+ 出处具体值 | TC-039, TC-040, TC-041 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-21 | SELF 类别须紧随判据原文；有出处但缺节点词判红 | TC-042, TC-043 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-22 | 档位判定：交付 + L3 判红；提交 + L3 判绿；送审 + L2 判红 | TC-044, TC-045, TC-046 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-23 | C4 / C8 反证各一条判红，且夹具跑完干净还原 | TC-047, TC-048, TC-049 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-24 | C2a：`skills/**` 写 L4 且无理由判 P1；有理由不判 | TC-050, TC-051 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-25 | C2b：`-` 行删/降档无替代、无删因判 P1；C5「确保通过」判 P2 | TC-052, TC-053 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-26 | C6：台账缺「改动路径集」判 P2；路径集不覆盖 diff 判 P1 | TC-054, TC-055 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-27 | C7：同一文件同一节点两条判 P2 | TC-056 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-28 | C9：五元组复算 sha1 ≠ key 判 P1 | TC-057 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-29 | 同键命中 `status=pass` 记「沿用」；`fail` 不得沿用；凭证至少 1 行 | TC-058, TC-059, TC-060 | 落点: `skills/reviewing-check-usage/SKILL.md`、`docs/reports/check-keys.jsonl`（待建） |
| S-30 | 证据形态变化键变必重审；键碰撞不得误沿用；`needs_manual` 不查凭证 | TC-061, TC-062, TC-063 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-31 | 存量行数 ≥31；被本次碰到的才审；不成批改写 | TC-064, TC-065, TC-066 | 落点: `skills/**`、`docs/guide/**`、`README.md`（只读核） |
| S-32 | 行数下降 1 行判红并要求说明；`check-keys.jsonl` 单文件豁免 | TC-067, TC-068 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-33 | B4 全链 0 P0、凭证 ≥1 行、`n_dup` 与 `k` 有观测；凭证 0 行不闭合 | TC-069, TC-070 | 落点: 真实任务目录、`docs/reports/check-keys.jsonl`（待建） |
| S-34 | B4 回滚：`git revert` 后行数回落；回滚后重审仍放行；临时产物不入库 | TC-071, TC-072, TC-073 | 落点: 真实任务目录、`docs/devworkflows/<任务>/gate-record.md` |
| S-35 | B5：转 / 不转以用户裁定为准；无裁定不得建 rule | TC-074, TC-075 | 落点: `docs/prd/20261207222832-npm-check-tier-governance/index.md` §7 与 `:194` 裁定记录行 |
| S-36 | 输入非法（未知 sha / 区间端点 / 路径）→ 退出码非 0 且 stderr 含原因，不猜 | TC-076 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-37 | `--worktree` 默认关；不加开关只审已提交改造 | TC-077 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-38 | 同键多行取文件末行（同 `at` 取靠后行） | TC-078 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |
| S-39 | 用户否决 → 跳过并记 `跳过（用户否决）`，不写凭证行 | TC-079 | 落点: `skills/reviewing-check-usage/SKILL.md`（待建） |

## 3 技术方案

### 3.1 接口

不适用（本任务是纯文档技能：`reviewing-check-usage` 由 agent 按 SKILL.md 执行，无代码导出）。命令形态接口固定为：`--commit <sha>` / `--range <from>..<to>` / `--path <p>` / `--all` / `--worktree`（默认关）；输出为汇总行 + 6 列问题卡。

### 3.2 数据

凭证文件 `docs/reports/check-keys.jsonl`，一行一次审核；字段：`key` / `载体[{path,line,命令原文}]` / `五元组（命令/节点/出处类别/应有档/证据形态）` / `出处具体值` / `实际执行档` / `改动路径集[]` / `申报人` / `依据` / `status(pass|fail)` / `stale(是|否，仅展示，不参与放行)` / `verdict` / `at` / `commit`。C6 的「台账」即本文件同一行：命令取五元组的命令，依据取出处具体值，时点取 `at`。

键算法：`key = sha1(UTF-8(normalize(命令 + 节点 + 出处类别 + 应有档 + 证据形态)))`；normalize 六步（trim → 压空白 → 去反引号 → 英文小写 → 全角转半角 → 参数排序），sha1 小写十六进制；出处类别闭集 `MAP3` / `RULE` / `SELF` / `PRD`；复算由非作者执行，作者只取点。无迁移；存量不回填，首次被碰时写一行。

### 3.3 失败面

- **输入非法**：未知 sha、未知区间端点、路径不存在 → 报错退出，不猜。
- **凭证未命中**：键无记录 → 回落完整审核，退出码 0，审核后追加 1 行；不判 P1（对齐 TC-072）。
- **凭证复算不等**：五元组重算 sha1 ≠ key、载体原文不含命令、commit 不可达 → C9 判 P1，不沿用；commit 不可达时标 `stale` 仅作展示。
- **并发追加**：只追加不重写；同键多行读时取文件末行（同 `at` 取靠后行）。
- **回滚**：`git revert` 撤销本次追加，属撤销而非重写；回滚后在 `gate-record.md` 记被撤销的 key，该键回落完整审核。
- **用户否决**：跳过审查并记 `跳过（用户否决）`。
- **空态**：文件数 0 或使用点 0 → 跳过 C1–C7，仍跑 C4/C8/C9，汇总行尾段写 `C4/C8/C9: ok|red`。
- **夹具未还原**：V-9 要求跑完 `git status --porcelain` 为空；不空即验收失败。

### 3.4 放行判定

`放行 是` ⇔ `P0 = 0` ∧ `P1 = 0` ∧ `核对不一致 k = 0`；P2 只记数不阻断。`放行 否` 时，问题卡必须给可替换的完整行。

## 4 验收判据

**测试用例文件**：`docs/superpowers/specs/2026-12-07-npm-check-tier-governance-design-testcase.md`（本节只写测什么 / 为什么，用例不内联）

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | spec 模板含 check 使用点表 | `rg -n 'check 使用点表' skills/designing-testcase-first/assets/spec-template.md` → ≥1 行；`rg -n '命令 / 节点 / 出处'` → ≥1 行；`rg -n '应有档' skills/designing-testcase-first/assets/spec-template.md` → 命中行含「只读」 |
| V-2 | 四个挂点落文；设计类挂点以「表存在」为条件 | 对 `writing-prd` / `carrier-conventions` / `stage-3-implementation.md` 三文件各跑 `rg -n 'reviewing-check-usage'`，命中行须在目标节区间（≥69 / ≥54 / ≥11）且含节点词（提交 / 送审 / 交付）；`designing-testcase-first` 只核 `check 使用点表` 在验证节（≥42）被要求存在，不要求出现 `reviewing-check-usage` |
| V-3 | 审查技能形态与判据齐 | `scs check skills --root . --manifest skilldependencies/manifest.json --json` → `"findings": []`；`rg -o 'C[1-9]' skills/reviewing-check-usage/SKILL.md \| Sort-Object -Unique` → 恰 9 项且含 C4、C8 |
| V-4 | 汇总行与问题卡格式 | 人工判（审计）：汇总行匹配 `^check-usage 审查：范围 .+；使用点 \d+；审核 (P0 )?\d+ / (P1 )?\d+ / (P2 )?\d+；核对不一致 \d+；放行 (是\|否)$`；空态尾段含 `C4/C8/C9: ok\|red`；问题卡 6 列 |
| V-5 | 同键沿用凭证 | 人工判（审计）：spec 行与 skill 行同键 → 输出「沿用」，`docs/reports/check-keys.jsonl` ≥1 行 `status=pass`；`fail` 不得沿用 / 键变重审 / `needs_manual` 免凭证 |
| V-6 | 存量不被批量改写 | `rg -n 'npm run check' skills docs/guide README.md` → 行数 ≥31；`git diff --stat <b_baseline>..HEAD` 对既有 29 处无成批改写（`b_baseline` 由 B0 写入 `gate-record.md`） |
| V-7 | 档位判定样例 | 人工判（审计）：交付 + `check:impact` 判红；提交 + `check:impact` 判绿；送审 + `check:quick` 判 P1 |
| V-8 | 新增行带节点与出处 | `git diff -U0 <range> -- skills docs/guide \| rg -n '^\+.*出处：'` 与 `git diff -U0 <range> -- skills docs/guide \| rg -n '^\+.*(MAP3\|RULE\|SELF\|PRD)'` 各 ≥1 行；审计逐行看三要素 |
| V-9 | C4 / C8 反证 | C4：`npm run check:nonexist` 判 P0；C8：测试文件内 spawn 判 P0；跑完 `git status --porcelain` 为空 |

**放行**：门 1 覆盖闭合差集为空（TC 79 条全有 S 行，S 39 行全有条款 / TC / 落点，无幽灵 TC）；testcase P0/P1 = 0；spec P0/P1 = 0；N=3 三轮评审记录在位；plan 审计 P0/P1 = 0；`delivery-audit.md` 在位且其 P0/P1 = 0。

## 5 修订记录

| 编号 | 日期 | 级别 | 位置 | 原文问题 | 改法 | 复核判据 |
|---|---|---|---|---|---|---|
| R-1 | 2026-12-08 | P0/P1 | §2 / §2.1 / §3.2–§3.4 / §4 | 首轮议会评审：4 个 P0 族（V-2 与挂点②冲突、凭证缺失判反、C8 夹具不在取点面、commit 不可达两口径）+ 结构 P1 | 见 `problems.md` 第 1 轮；spec 改 V-2/V-6/V-8、§3.2 字段、§3.3 失败面、§3.4、放行 | 第 2 轮复评 P0=0 |
| R-2 | 2026-12-08 | P1 | §2 / §2.1 / §4 | 第 2 轮：失败面无 TC（输入非法 / worktree / 并发 / 否决） | 加 R11 + S-36…S-39 + TC-076…TC-079；放行改 79 / 39 | 第 3 轮复评 P0/P1 = 0 |
