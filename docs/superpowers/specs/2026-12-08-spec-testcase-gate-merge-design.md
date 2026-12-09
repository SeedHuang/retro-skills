# spec-testcase-gate 并入 designing-testcase-first —— 技术设计

> **设计档**：全量｜**N**：3（本任务改 `skilldependencies/manifest.json`，命中定级表全量②）
> **来源 PRD**：`docs/prd/20261208144024-spec-testcase-gate-merge/index.md`
> **Testcase**：`docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design-testcase.md`（与 spec 同目录）
> **状态**：草案｜**创建**：2026-12-08
> **退回重做记录**：无

## 1 结论与范围

本 spec 只做一件事：把 `spec-testcase-gate` 按研究稿 §3.5 筛出的 11 条细则并入 `designing-testcase-first`，按 `≤3` 与 C 方案收口，删除旧技能并同批更新登记面。不做：改历史 `docs/` 与冻结件、覆盖仓外安装副本、写实现代码、新增第四条流程。

本轮用到的「门 1」「S 条款表」「落点」「活目录」「冻结件」「探索稿」按 testcase §0 的解释。

测试只做两件事：验证 13 条验收判据（V-1 至 V-13）能机械复跑；验证负例与边界会被判红。**测试用例文件**：`docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design-testcase.md`（本 spec 不内联用例）。

验收成本：41 条用例（15 正 / 18 负 / 8 边界），其中 26 条走 `tmp/` 夹具；V-1、V-3、V-5、V-11 是高代价项，各配 ≥2 条负例或边界，其余按 1 条正例 + 1 条负例抽样。不采用「每 V 只跑 1 条正例」的更便宜做法：V-4 的 frontmatter 漏写、V-11 的编号跳号只有负例能暴露。

## 2 R → testcase 承接表

> 本表 R 编号即 PRD §2 目标编号：R1 = 目标 1，依此类推至 R6。

| R 编号 | 需求一句话 | 承接的 testcase 用例 | 技术落点 |
|---|---|---|---|
| R1 | 11 条细则有唯一载体，不重抄既有条款 | TC-001, TC-002, TC-003, TC-004, TC-005, TC-006, TC-007, TC-008, TC-010, TC-018, TC-019 | `skills/designing-testcase-first/references/binding-check.md`（待建）、`SKILL.md` |
| R2 | 门 1 与阈值不再分叉 | TC-009, TC-011, TC-012, TC-013, TC-014, TC-020, TC-021 | `SKILL.md`、`references/tiers.md`、`assets/spec-template.md` |
| R3 | 触发面按 C 方案写入 description 与正文 | TC-015, TC-016, TC-017 | `SKILL.md` |
| R4 | 旧技能退场且登记面同步 | TC-022, TC-023, TC-025, TC-028, TC-029, TC-030, TC-031, TC-032, TC-033, TC-034 | `skills/spec-testcase-gate/`（删除）、`skilldependencies/manifest.json`、`skilldependencies/spec-testcase-gate.json`（删除）、`docs/guide/skills/README.md`、`docs/guide/rules/README.md` |
| R5 | 活引用清零，历史与冻结件不动 | TC-024, TC-026, TC-027, TC-038, TC-039, TC-040, TC-041 | `skills/`、`skilldependencies/`、`docs/guide/` |
| R6 | 仓库门保持绿并留痕 | TC-035, TC-036, TC-037 | `skills/` 交付态、`skilldependencies/manifest.json`（不改代码） |

## 2.1 S 条款表（TC → 条款 → 落点）

<!--
门 1 判据：每条 TC 被 ≥1 行 S 引用；每行 S 有条款、有 TC、有落点；不引用不存在的 TC；单行 ≤3 条。
-->

| S 编号 | 条款（施工要求，一条一句） | TC | 落点 |
|---|---|---|---|
| S-1 | 新建 `references/binding-check.md`，11 条各占一个 `##` 二级标题且恰 11 个，每节含对应关键词 | TC-001, TC-002, TC-005 | 落点: `skills/designing-testcase-first/references/binding-check.md`（待建） |
| S-2 | 载体不得多节或少节，不得重抄「编写者 / 独立性声明」，不得搬 spike / 目录形态、2026-10-18 例外、六条判据与已核清单 | TC-006, TC-008, TC-010 | 落点: `skills/designing-testcase-first/references/binding-check.md`（待建） |
| S-3 | 载体不含「议会」，送审对象写 `light-review-panel`，并含「不得进 plan」 | TC-003, TC-004, TC-007 | 落点: `skills/designing-testcase-first/references/binding-check.md`（待建） |
| S-4 | 载体不得出现 `10 条` 或 `≤10` 阈值 | TC-009 | 落点: `skills/designing-testcase-first/references/binding-check.md`（待建） |
| S-5 | 门 1 判据措辞只保留 `tiers.md` 一处，`SKILL.md` 与模板改为指针 | TC-011, TC-012 | 落点: `skills/designing-testcase-first/SKILL.md`、`references/tiers.md`、`assets/spec-template.md` |
| S-6 | 单行上限统一 `≤3`，模板 `:30` 的 `10` 改为 `3` | TC-013, TC-014 | 落点: `skills/designing-testcase-first/assets/spec-template.md`、`SKILL.md` |
| S-7 | description 与正文各写「进 plan」「探索稿」两句 | TC-015, TC-016, TC-017 | 落点: `skills/designing-testcase-first/SKILL.md` |
| S-8 | `SKILL.md` 指针补 `binding-check` 与 `S 条款表` | TC-018, TC-019 | 落点: `skills/designing-testcase-first/SKILL.md` |
| S-9 | 清除 `check-plan` 三处（`SKILL.md:62`、`tiers.md:31`、`tiers.md:41`），改为人工对表表述 | TC-020, TC-021 | 落点: `skills/designing-testcase-first/SKILL.md`、`references/tiers.md` |
| S-10 | 删 gate 目录与依赖件、manifest 移除、指南第 11 节删除并重编号 | TC-022, TC-023, TC-025 | 落点: `skills/spec-testcase-gate/`（删除）、`skilldependencies/spec-testcase-gate.json`（删除）、`skilldependencies/manifest.json`、`docs/guide/skills/README.md` |
| S-11 | 三活目录零引用，含协作面与模板命名两处 | TC-024, TC-026, TC-027 | 落点: `skills/designing-testcase-first/SKILL.md`、`assets/spec-template.md` |
| S-12 | manifest 与 `skills/` 目录集合相等，测试锁绿 | TC-028, TC-029 | 落点: `skilldependencies/manifest.json`、`skills/` |
| S-13 | 指南共 15 节、无第 16 节、编号连续 | TC-030, TC-031, TC-032 | 落点: `docs/guide/skills/README.md` |
| S-14 | 规则台账改指 designing，不再出现 `skills/spec-testcase-gate/` | TC-033, TC-034 | 落点: `docs/guide/rules/README.md` |
| S-15 | `npm run check` 绿；留痕写 TC / S / 差集三组数字，不写「已核」 | TC-035, TC-036, TC-037 | 落点: `docs/reports/acceptance/20261208155822-spec-testcase-gate-merge/acceptance.md`（待建）、`skilldependencies/manifest.json`、`skills/`（交付态） |
| S-16 | 历史 `docs/` 与冻结件保持原样，不纳入 0 引用统计 | TC-038, TC-039 | 落点: `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json`（不改） |
| S-17 | 载体不出现仓外路径，V-6 扫描面固定为 `skills`、`skilldependencies`、`docs/guide` 三目录 | TC-040, TC-041 | 落点: `skills/designing-testcase-first/references/binding-check.md`（待建）、`docs/guide/` |

**门 1 对表结果**：TC 41 条全有 S 行，S 17 行全有条款 / TC / 落点，单行最多 3 条 TC，差集 0（核对人：主 agent，2026-12-08）。

## 3 技术方案

### 3.1 接口

无代码接口。`binding-check.md` 的文本接口固定为 11 个 `##` 二级标题，关键词如下（与 testcase §3.1 词表一致）：

| # | 细则 | 关键词 |
|---|---|---|
| 1 | 命名 | `testcase\.md` |
| 2 | 三方不等（只搬增量） | `≠ spec 作者` |
| 3 | spec 外链、不内联 | `不内联` |
| 4 | 缺用例不得送审 / 进 plan | `不得进 plan` |
| 5 | 落点白名单 | `白名单` |
| 6 | 无子代理降级 | `不得定稿` |
| 7 | 来源不豁免 | `来源不豁免` |
| 8 | 留痕写数字 | `不写「已核」` |
| 9 | 触发插点与 C 方案 | `打回` |
| 10 | 正例 / 反例 | `正例` |
| 11 | 冲突裁决 | `冲突裁决` |

### 3.2 数据

- `skilldependencies/manifest.json` 的 `skills` 数组从 16 项变 15 项，移除 `spec-testcase-gate`。
- `skilldependencies/spec-testcase-gate.json` 删除。
- `docs/guide/skills/README.md` 的 `### N.` 节从 16 节变 15 节，第 11 节删除，原 12–16 前移。
- 不改任何数据模型与 `data/docgen/models/**`。

### 3.3 失败面

| 失败面 | 处理 |
|---|---|
| B0–B1 期间新旧两份文本并存，可能触发 SKILL_COPY 门 | 允许暂红：V-7 只在 B3 判；B2 删除旧目录后消。送审说明里写明该窗口 |
| 删目录与清单不同步 | B2 内按「删目录 → 删依赖件 → 改 manifest → 改指南」一次提交，V-5 / V-8 同批验 |
| 阈值只改正文漏模板 | B1 出口即跑 V-3；模板 `:30` 必改 |
| 指南删第 11 节但 12–16 未前移 | B2 用 TC-032 的连续性断言，不只数节数 |
| 指南重编号后旧节号引用留在别处 | B2 用 `rg -n "第 1[1-6] 节" docs` 查一遍，命中逐条判断是否活文档；仅历史件可接受 |
| description 写了、正文漏了 | V-4 与 frontmatter 断言并用（TC-015 / TC-016） |
| `check-plan` 只清 `SKILL.md` 一处 | V-10 扫全目录，三处全清 |
| 为凑 0 引用去改历史件或冻结件 | TC-038 / TC-039 拦；扫描面固定三活目录 |
| 回滚 | B1 用 `git checkout -- skills/designing-testcase-first`；B2 整批 `git revert` |

## 4 验收判据

测试用例文件：`docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design-testcase.md`。下列判据的命令与 PRD §5.2 逐字一致，判据列为摘要；V-4、V-8、V-11 各加一条收紧断言（来自 testcase TC-015 / TC-028 / TC-032），不改 PRD 判据：

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | `binding-check.md` 存在且 11 条齐 | `Test-Path skills/designing-testcase-first/references/binding-check.md` → `True`；`(rg -n "^## " skills/designing-testcase-first/references/binding-check.md).Count` → `11` |
| V-2 | 门 1 判据措辞收敛到一处 | `(rg -n "差集非空即" skills/designing-testcase-first).Count` → `1` |
| V-3 | 无 `10 条`，`≤3` 已落位 | `(rg -n "10 条" skills/designing-testcase-first).Count` → `0`；`(rg -n "单行 ≤3 条" skills/designing-testcase-first).Count` → `≥1` |
| V-4 | 触发面含「进 plan / 探索稿」，且 frontmatter 与正文各两句 | `(rg -n "进 plan" skills/designing-testcase-first/SKILL.md).Count` → `≥1`；`(rg -n "探索稿" skills/designing-testcase-first/SKILL.md).Count` → `≥1`；收紧断言：`node -e "const t=require('fs').readFileSync('skills/designing-testcase-first/SKILL.md','utf8');const p=t.split(/^---\s*$/m);const fm=p[1]||'';const body=p.slice(2).join('---');process.exit(/要进 plan/.test(fm)&&/探索稿/.test(fm)&&/要进 plan/.test(body)&&/探索稿/.test(body)?0:1)"` → exit 0 |
| V-5 | gate 退场且登记面同步 | `Test-Path skills/spec-testcase-gate` → `False`；`Test-Path skilldependencies/spec-testcase-gate.json` → `False`；`node -e "const m=require('./skilldependencies/manifest.json');console.log(m.skills.length, m.skills.includes('spec-testcase-gate'))"` → `15 false`；`(rg -n "spec-testcase-gate" docs/guide/skills/README.md).Count` → `0` |
| V-6 | 三活目录零引用 | `(rg -n "spec-testcase-gate" skills skilldependencies docs/guide).Count` → `0` |
| V-7 | 仓库门通过 | `npm run check` → 末行 `check 全部通过`，exit 0 |
| V-8 | 测试锁通过（两处） | `node --test skilldependencies/test/validate.test.mjs` → `# fail 0`，exit 0；`node --test src/docgen/builders/agents/test/dev-workflow-registry.test.ts` → `# fail 0`，exit 0 |
| V-9 | 正文含 binding-check 与 S 条款表指针 | `(rg -n "binding-check" skills/designing-testcase-first/SKILL.md).Count` → `≥1`；`(rg -n "S 条款表" skills/designing-testcase-first/SKILL.md).Count` → `≥1` |
| V-10 | 无 `check-plan` | `(rg -n "check-plan" skills/designing-testcase-first).Count` → `0` |
| V-11 | 指南 15 节、无第 16 节、编号连续 | `((Get-Content docs/guide/skills/README.md) -match "^### \d+\.").Count` → `15`；`(rg -n "^### 16\." docs/guide/skills/README.md).Count` → `0`；收紧断言：`node -e "const t=require('fs').readFileSync('docs/guide/skills/README.md','utf8');const n=[...t.matchAll(/^### (\d+)\./gm)].map(x=>+x[1]);const bad=n.some((v,i)=>v!==i+1);if(bad||n.length!==15){process.exit(1)}"` → exit 0 |
| V-12 | 台账改指 designing | `(rg -n "designing-testcase-first" docs/guide/rules/README.md).Count` → `≥1` |
| V-13 | 无「议会」且用 `light-review-panel` | `(rg -n "议会" skills/designing-testcase-first).Count` → `0`；`(rg -n "light-review-panel" skills/designing-testcase-first/references/binding-check.md).Count` → `≥1` |

### 4.1 check 使用点表

| 命令 | 节点 | 出处 |
|---|---|---|
| `Test-Path skills/designing-testcase-first/references/binding-check.md` | B0 出口 | PRD V-1 |
| `(rg -n "^## " skills/designing-testcase-first/references/binding-check.md).Count` | B0 出口 | PRD V-1 |
| `(rg -n "议会" skills/designing-testcase-first).Count` | B0 出口 | PRD V-13 |
| `(rg -n "light-review-panel" skills/designing-testcase-first/references/binding-check.md).Count` | B0 出口 | PRD V-13 |
| `(rg -n "差集非空即" skills/designing-testcase-first).Count` | B1 出口 | PRD V-2 |
| `(rg -n "10 条" skills/designing-testcase-first).Count` | B1 出口 | PRD V-3 |
| `(rg -n "单行 ≤3 条" skills/designing-testcase-first).Count` | B1 出口 | PRD V-3 |
| `(rg -n "进 plan" skills/designing-testcase-first/SKILL.md).Count` | B1 出口 | PRD V-4 |
| `node -e`（frontmatter 与正文各含「要进 plan」「探索稿」，见 §4 V-4） | B1 出口 | PRD V-4 + TC-015 |
| `(rg -n "binding-check" skills/designing-testcase-first/SKILL.md).Count` | B1 出口 | PRD V-9 |
| `(rg -n "S 条款表" skills/designing-testcase-first/SKILL.md).Count` | B1 出口 | PRD V-9 |
| `(rg -n "check-plan" skills/designing-testcase-first).Count` | B1 出口 | PRD V-10 |
| `Test-Path skills/spec-testcase-gate`（期望 `False`） | B2 出口 | PRD V-5 |
| `Test-Path skilldependencies/spec-testcase-gate.json`（期望 `False`） | B2 出口 | PRD V-5 |
| `node -e`（manifest 输出 `15 false`，见 §4 V-5） | B2 出口 | PRD V-5 |
| `(rg -n "spec-testcase-gate" docs/guide/skills/README.md).Count` | B2 出口 | PRD V-5 |
| `(rg -n "spec-testcase-gate" skills skilldependencies docs/guide).Count` | B2 出口 | PRD V-6 |
| `node --test skilldependencies/test/validate.test.mjs` | B2 出口 | PRD V-8 |
| `node --test src/docgen/builders/agents/test/dev-workflow-registry.test.ts` | B2 出口 | PRD V-8 |
| `((Get-Content docs/guide/skills/README.md) -match "^### \d+\.").Count` | B2 出口 | PRD V-11 |
| `(rg -n "^### 16\." docs/guide/skills/README.md).Count` | B2 出口 | PRD V-11 |
| `node -e`（节号 1..15 连续，见 §4 V-11） | B2 出口 | PRD V-11 + TC-032 |
| `(rg -n "designing-testcase-first" docs/guide/rules/README.md).Count` | B2 出口 | PRD V-12 |
| `rg -n "第 1[1-6] 节" docs`（人工判断：命中仅历史件） | B2 出口 | §3.3 失败面 |
| `(rg -n "已核" docs/reports/acceptance/20261208155822-spec-testcase-gate-merge/acceptance.md).Count` | B3 | PRD V-7 + TC-037 |
| `(rg -n "TC 41 条" docs/reports/acceptance/20261208155822-spec-testcase-gate-merge/acceptance.md).Count` | B3 | TC-037 |
| `(rg -n "S 17 行" docs/reports/acceptance/20261208155822-spec-testcase-gate-merge/acceptance.md).Count` | B3 | TC-037 |
| `(rg -n "差集 0" docs/reports/acceptance/20261208155822-spec-testcase-gate-merge/acceptance.md).Count` | B3 | TC-037 |
| `npm run check` | B3 | PRD V-7 |

> **应有档**（只读，机推）：公式见唯一源（设计稿 §2），勿填写。

## 5 修订记录

| 编号 | 日期 | 级别 | 位置 | 原文问题 | 改法 | 复核判据 |
|---|---|---|---|---|---|---|
| — | — | — | — | 暂无 | — | — |
