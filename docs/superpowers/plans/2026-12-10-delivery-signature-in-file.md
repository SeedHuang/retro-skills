# 交付签名写进 spec / testcase / plan 文件自身（方案）

> 状态：已实施（落地点第 2 项未实施，原因与替代见第 3 节）｜创建：2026-12-10｜作者：主 agent
> 范围：只改「交付签名的落点与形态」，不改三档流程的产物内容要求
> 目标清单（评审对象）：本文件

## 1 问题

当前交付签名的落点是 `docs/reports/<批次>/delivery-audit.md`（外加 `.session/reviews/<日期>-panel-<slug>/delivery-audit.md`），与被签对象（spec / testcase / plan）分离。后果：

- 签名与被签内容不在同一文件，签后改内容无法从签名侧发现；
- 一份批次要同时维护 reports 下的审计件与 `.session` 下的评审件，两处口径；
- `docs/reports/<批次>/` 目录名不含件种，从目录结构看不出是什么报告。

## 2 方案

签名写在**被签文件自身**的头部栏位，三份文件各签自己，统一格式一行：

```
> **交付签名**：<spec|testcase|plan>｜<申报人>｜正文基线 <commit 短 sha>｜证据 <命令> 末行 `<末行原文>`
```

**为什么去掉日期与状态**：日期由 commit 时间承载；「状态」与 spec 头部既有栏位同名（`spec-template.md:7` 原文 `**状态**：<草案 / 定稿>`），并列会漂移。签不成时不写这一行，改在文内写 `> **未签原因**：<一句话>`。

**「正文基线」口径**：最后一次改正文的提交短 sha。机判只核三件：字段齐、该 sha 是 HEAD 祖先、该 sha 下存在本文件。

**防伪强度（如实声明）**：能证明「签时点存在过该 commit 的这个文件版本」；**不能**证明「签后正文没再改」。要查签后改动，用 `git log --oneline <sha>..HEAD -- <file>`。自算 hash 需要 LF 归一 + 剔除签名行 + 每次编辑后重算，成本高于收益，本方案不做。

**不做**：不新建 `docs/reports/requirementDeliveries/`；不把 spec/plan 正文迁出 `docs/superpowers/`；不改三档流程本身。

## 3 落地点（8 个文件）

| # | 文件 | 改动 |
|---|---|---|
| 1 | `skills/designing-testcase-first/assets/spec-template.md` | 头部栏位加「交付签名」行 |
| 2 | `data/docgen/models/agents/jsons/senior-sdet/index.json` —— **未实施** | 实施时核实：模型层可判算子只有 `src/docgen/models/agents/verify/checks.ts:326` 白名单里的 14 个，全部作用于 `record.*` 字段，没有「文件是否含某行」这类文件层算子；不新增算子就无法表达「testcase 含签名行」。替代：该规定落在第 3 项（`designing-testcase-first` 交付步骤），机判由第 5 项兜住。要进卡面须另立项新增文件层算子 |
| 3 | `skills/designing-testcase-first/SKILL.md` | 交付步骤加：三份签名齐且基线可核，才放行 |
| 4 | `skills/designing-testcase-first/references/tiers.md`（两处：:25 全量、:26 标准） | 两处放行判据都改为 `三份签名齐且基线可核才放行；delivery-audit 降为过程记录`；只改 :25 会留下标准档第二道门 |
| 5 | `scripts/common/checks/check-signature.mjs`（新建） | 入参 `--files <逗号分隔>`；逐文件核第 4 节三条 |
| 6 | `scripts/check-all.mjs`（顶层职责清单 :2-7 + 新增段） | 调 `check-signature`；段号变动同步第 7 项 |
| 7 | `package.json` / `docs/guide/checks/README.md:3` | 加 `check:signature` 入口（经 `check-l1.mjs`）；README 的段号随第 6 项同步 |
| 8 | `skills/light-review-panel/references/artifacts.md:13` | delivery-audit 段加一句：本文件是过程记录，签名职责在 spec / testcase / plan 正文的签名行 |

## 4 机判

**清单来源（不扫目录）**：

1. 取该批 `docs/reports/<批次>/delivery-audit.md` 的 `> spec = ` / `> plan = ` 两行（登记格式见 `docs/reports/20261209115452-check-run-ledger-and-tier-tightening/delivery-audit.md:4-5`）；
2. testcase 按 spec 文件名推导：spec 为 `<批次>-design.md` → testcase 为 `<批次>-design-testcase.md`（登记行本来就没有 testcase 项，不另造登记格式）；
3. 三件缺任一 → **判红**，不静默跳过；该批确无 spec / plan（如纯调研批次）须在 delivery-audit 写 `> 签名：不适用（<理由>）` 才放行。

不扫 `docs/superpowers/**` 全目录，否则存量件无签名必红，与「存量不回填」冲突。

**逐文件三条**：

1. 含且仅含 1 行 `^> \*\*交付签名\*\*`；
2. 该行含 `正文基线 <短 sha>`，且该 sha 是 HEAD 祖先、该 sha 下存在本文件；自测 `tmp/` 副本时加 `--allow-untracked` 跳过「该 sha 下存在本文件」这一条；
3. 未签时同文件含 `> **未签原因**：` → 显式失败，判红（不静默跳过）。

变异用例在 `tmp/` 副本上做，不碰工作区。

## 5 风险与代价

- **签名即改动**：签名行写入会改动被签文件，因此签名必须在最后一次内容改动之后单独一次提交完成。
- **历史文件**：存量 spec / testcase / plan 不回溯补签，只在本次及以后批次生效。
- **delivery-audit 不删**：降为过程记录，仍可放逐条证据；签名行只放结论与基线。
- **agent 模型改动**：第 2 项要过 `agents:gate` 与 baseline，成本高于纯文档改动，故本批只加一条产出规定，不动卡面结构。

## 6 验收

| 判据 | 命令 | 期望 |
|---|---|---|
| 模板已加栏 | `npx scs search "交付签名" --path skills/designing-testcase-first/assets/spec-template.md --json --limit 5` | total ≥1 |
| agent 模型已加规定 | `npx scs search "交付签名" --path data/docgen/models/agents/jsons/senior-sdet/index.json --json --limit 5` | total ≥1 |
| 技能正文已加规定 | `npx scs search "交付签名" --path skills/designing-testcase-first --json --limit 20` | total ≥2 |
| 机判可跑（自造三件，可直接执行） | 在 `tmp/sig-fix/` 写 `spec.md` / `testcase.md` / `plan.md`，各写一行签名行（件种分别为 spec / testcase / plan，正文基线用 HEAD 短 sha，证据写成 `npm run check` 的末行文案），然后 `node scripts/common/checks/check-signature.mjs --files tmp/sig-fix/spec.md,tmp/sig-fix/testcase.md,tmp/sig-fix/plan.md --allow-untracked` | exit 0 |
| 负例 1：删签名行 | 同上三件中删掉 `spec.md` 的签名行，再跑同命令 | exit 1 |
| 负例 2：基线不可达 | 把 `plan.md` 的基线改成 `0000000`，再跑同命令 | exit 1 |
| 实施批次实例化 | 实施后把 `--files` 换成该批真实三路径（spec / testcase / plan） | exit 0 |

## 7 修订 A：签名退出总门（待评审，本轮评审范围仅本节）

> **触发**：签名挂在 `check-all` ⑬ 段。两个后果：一是签后改一个错字会让 `npm run check` 变红，要重跑一次全量；二是「缺件判红」在总门语境下是假话，缺件时总门仍是绿的。
> **成本口径（两个数不可相加）**：固定收益 = 每轮省下 ⑬ 段的调度开销，上界约 39ms。该段在 `check-all` 内没有独立计时记录，39ms 取自 `"cmd":"check:signature"` 行（样本 1，含 `check-l1` 一次包装开销），只能作上界。取数：`Get-Content .session/log/check/runs.jsonl | Select-String '"cmd":"check:signature"' | ForEach-Object { $_.Line | ConvertFrom-Json } | Where-Object { $_.kind -eq 'end' } | Select-Object -ExpandProperty durMs`。
> 浮动收益 = 消除「签名误红导致整轮重跑」这一 76.1 秒级风险。取数：`Get-Content .session/log/check/runs.jsonl | ForEach-Object { $_ | ConvertFrom-Json } | Where-Object { $_.kind -eq 'end' -and $_.tier -eq 'L4' } | Select-Object -ExpandProperty durMs | Sort-Object`，取中位数（样本 20）。

### 7.1 改法（4 项）

| # | 位置 | 改动 |
|---|---|---|
| 1 | `scripts/check-all.mjs:876-881` | 删 ⑬ 段（段首分隔线 + 注释块 + `runCheck('signature', …)`） |
| 2 | `scripts/check-all.mjs:7` | 删职责清单的 ⑬ 行（该行文案仍写「只核声明 `> 签名：启用` 的批次」，与 B 方案实现已不符，删掉一并清掉过期注释） |
| 3 | `scripts/common/checks/check-signature.mjs` 文件头 | 补一句，字面不加反引号：`独立入口：不接入 check-all，交付时手动跑` |
| 4 | `skills/designing-testcase-first/SKILL.md:62` | 改为：交付放行以 `npm run check`（L4，末行 `check 全部通过`，出处 `MAP3（§3 映射表）`，全量理由：本批改了门禁自身 `scripts/check-all.mjs`）为准；签名核验另跑 `npm run check:signature`（自查动作，不替代 L4、不作放行判据）；删掉「缺件判红」这种会让人以为总门会红的措辞。**约束**：正文不得写 `node scripts/…` 形式，否则 `skill-copy.test.mjs:21` 的 `EXTERNAL_CMD_RE` 会判「声明无外部依赖但首屏有外部命令」；该技能只声明无外部依赖，`npm run` 不在正则内 |

**凭证处理**：第 4 项只产生 1 个使用点（`npm run check`，交付节点，L4）。沿用现有键 `cd04bf8ed3ceff349d114328b573393c591fc42e`，在其载体数组追加 `skills/designing-testcase-first/SKILL.md:62`，**不新建行**（依据：`check-keys.jsonl` 现有 5 行，该键已存在）。签名核验命令按 C3 不得写成交付使用点（L1 < 交付下限 L4），故不建新键。

### 7.2 不改

- `spec-template.md`、`tiers.md`、`artifacts.md` 的规范文字（格式与放行判据不变，只换执行入口）
- `review/` 下的过程件与存量 spec/plan（取数：`Get-ChildItem docs/reports -Recurse -Filter delivery-audit.md` 共 23 个；`Get-ChildItem docs/superpowers/specs,docs/superpowers/plans -File` 共 256 个）
- 段号：⑬ 是末段，摘除不碰 ②.7 与 ⑫

### 7.3 验证

| # | 判据 | 命令 | 期望 |
|---|---|---|---|
| 1 | 总门不再有签名段 | `npm run check` | exit 0，输出无 `check-signature` |
| 1、2 | 段与职责行删净 | `rg -c "⑬" scripts/check-all.mjs` | 0 |
| 3 | 脚本注释已补 | `rg -n "不接入 check-all" scripts/common/checks/check-signature.mjs` | 命中 1，且在文件头 |
| 3 | 独立入口可用 | `node scripts/common/checks/check-signature.mjs` | exit 0，首行 `check-signature ok` |
| 3 | 默认清单口径 | `node scripts/common/checks/check-signature.mjs`（不带参数） | exit 0，首行 `check-signature ok（无待核交付批次）`（当前唯一交付批次已豁免） |
| 3 | 判据仍活着 | 在 `tmp/sig-neg/` 写一个无签名文件，跑 `node scripts/common/checks/check-signature.mjs --files tmp/sig-neg/nosig.md --allow-untracked` | exit 1，报「缺交付签名行」；跑完删 `tmp/sig-neg/` |
| 4 | 技能表述可检索 | `rg -n "check:signature" skills/designing-testcase-first/SKILL.md` | 命中 62 行（1 行）；同段另含「不替代」 |
| 4 | 凭证载体已扩 | 读 `docs/reports/check-keys.jsonl` 中含该键的**末行**（`cd04bf8e` 占两行，按同键取末行规则扩到后一行） | 该行载体数组含 `SKILL.md:62`，文件行数仍为 5 |

**参数陷阱**：`npm run check:signature` 走 `check-l1.mjs` 的 `--targets` 分支，该分支只 exec 目标脚本、**不透传额外参数**，`--files` 会被丢弃。所有带参数的自测一律用 `node` 直跑。

### 7.4 代价

**剩余价值**两点：签名格式有单源规范、可读；主动跑时秒级发现缺件（39ms）。

**代价**：签名从「每次 check 都核」变为「交付时主动跑」。没人跑就等于没核，没有门禁强制。

**更廉等效方案**（若不采纳本节第 3、4 项）：只删 ⑬，在 `tiers.md:25-26` 的放行判据后加一句「人工核签名行，命令 `node scripts/common/checks/check-signature.mjs`」，其余不动。本方案不采用，因为第 4 项要修的是一句会变假话的表述，属于必须修的范围。
