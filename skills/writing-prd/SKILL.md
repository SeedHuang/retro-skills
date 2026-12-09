---
name: writing-prd
description: Use when 需要新建一份 PRD（需求文档），或用户说「写 PRD」「起草 PRD」「生成固定格式 PRD」「把这个需求落成 PRD」时；也用于把口头需求与预先设计的 demo 代码一起整理成 docs/prd 下的「时间戳-英文短名」目录、index.md 与 demo-code.md。Do not use for 把 PRD 拆成 spec（走 designing-testcase-first）、判断文档该放哪个目录（走仓内文档放置约定，见 `doc-placement.json`）、评审（走 light-review-panel）、技术设计与代码实现。
---

# writing-prd：按固定格式起草 PRD

## 依赖

需要 scs >= 0.2.2：命名与结构判据由跨仓 CLI（`scs doc name` / `scs doc tree`）提供，仅在本仓库内可用；拷走单用时按模板手判。

## 固定格式的唯一源

模板在 `assets/prd-template.md`，每节装什么在 `references/section-guide.md`。动笔前先读这两份，不凭记忆另起骨架。节结构固定为：头部六栏（状态 / 创建 / 来源 / 适用范围 / 回答目标 / 不适用）+ §0 结论摘要 至 §7 已裁结论与遗留 + 附录 A 预先设计的 demo 代码与模板（可选）。

预演（成立条件无数据）走 probing-with-mvp，不在此复制方法。

## 流程（五步，逐节确认）

### 第 1 步 · 定名建目录

1. 用一句话复述需求，请用户确认主题。
2. 起英文 kebab 短名（如 `operator-composition-arg-contract`）；中文转写会造出看不懂的名字，必须让用户确认。
3. 取本地创建时刻：`Get-Date -Format 'yyyyMMddHHmmss'`。
4. 建 `docs/prd/<时间戳>-<短名>/`，把 `assets/prd-template.md` 复制为其中的 `index.md`。

### 第 2 步 · 填头部六栏与 §0

- 六栏逐栏填满，缺一栏不合格：`状态` 先写「草案（待评审）」；`来源` 写触发原话或上游文档；`适用范围` 写仓库 / 分支 / 目录 / 对象；`回答目标` 写要回答的问题；`不适用` 写明确不覆盖的范围。
- §0 每条待裁项写「议题 / 候选裁定 / 前置」。没拿到用户原话前，不得写成已裁。

### 第 3 步 · 逐节填正文

顺序：§1 事实基线 → §2 目标与非目标 → §3 技术方案 → §4 落地顺序 → §5 功能与验收（5.1 功能映射 / 5.2 验收判据）→ §6 风险与对策 → §7 已裁结论与遗留。

每写完一节，停下来问用户一次「这节这样写对吗？」；用户确认后再写下一节。禁止一口气填完再给用户看。

写某节前读 `references/section-guide.md` 的对应小节；写完按该节的「合格判据 / 常见漏项」逐条核，缺一条不合格。

若需求含**预先设计的 demo 代码 / 原型**：在 PRD 目录写 `demo-code.md`，并在 `index.md` 的「附录 A 预先设计的 demo 代码与模板（参考）」引用。demo 代码只作参考，**不在设计阶段落实现**；没有 demo 代码时，附录 A 写「不适用」。

### 第 4 步 · 自检

1. `npm run doc:name` → 输出含「命名检查通过」；
2. 节标题与模板一一对应，不缺节、不多节；
3. 全文检索 `<待填`：有残留就不算完成，要么补齐，要么逐条搬进 §7「遗留待确认」；
4. §1 每条事实都有出处：`path:line`（附该行原文子串）或命令 + 输出首行；
5. 有 demo 代码时：`demo-code.md` 存在，且 `index.md` 附录 A 的链接指向它；没有时附录 A 写「不适用」。
6. §5.1 每个功能都挂了一条 V，且该 V 在 5.2 里有对应行；查不到 V 的功能视为未验收。
7. §3 出现「不在本 PRD 复制」时，有「外部设计文档指针」表，且指到小节而不是整份文件。
8. §1 有「上游一致性核对」结论；有冲突时已落 §7 或写清以哪一处为准。

### 第 5 步 · 停在草案

状态保持「草案（待评审）」。转「已定稿」只发生在用户逐条裁定 §0 / §7 并签字之后；本技能不代签、不自动转状态。

## 边界

| 场景 | 归谁 |
|---|---|
| 新建 / 起草 PRD | 本技能 |
| 文档放哪个目录、存量改名 | 仓内文档放置约定（`doc-placement.json` + `.session` 封闭清单） |
| 定稿 PRD 拆成 spec + testcase | designing-testcase-first |
| 评审 | light-review-panel |
| 段①签字账 gate-record.md | 原 dev-workflow 技能（2026-12-08 已归档到 `D:\Seed\bak_markdown\skills\dev-workflow`，当前无消费者） |
| 预先设计代码 / 原型归档 | 本技能（写 `demo-code.md`）；实现落盘不在本技能 |
| 技术设计、写代码 | 不在本技能范围 |

## 验证

**每次改动（草案阶段）**

- `npm run doc:name` → 输出含「命名检查通过」；
- `scs doc tree --dir docs/prd --require-index` → 输出含「结构检查通过」；
- 全文检索 `<待填` → 0 命中；
- 有 demo 代码时：`Test-Path docs/prd/<本 PRD>/demo-code.md` → `True`，且附录 A 链接指向它；没有时附录 A 写「不适用」；
- §1 每条事实可复跑：命令 + 输出首行，或 `path:line` + 该行原文。

**定稿前一次（交给 spec / plan 之前；交付节点）**

- `npm run check` → 末行 `check 全部通过`（出处：MAP3 §3 映射表；全量理由：全量门含 `docs/prd` 的 doc-tree 段与仓库级引用检查，定稿 PRD 会被下游引用，必须与其余门共存）。草案迭代期不跑。

**本次新增或改动 check 使用点时**

- 若本次新增或改动 check 使用点：先跑 `reviewing-check-usage`，0 条才交付（提交 / 送审 / 交付节点）。

**草案提交前（本技能自身的 check 使用点）**

- 提交前：npm run check:impact，exit 0（出处：MAP3 §3 映射表）

**不在本技能范围**

- 改动 `skills/`、`scripts/`、`src/`、`data/` 时，按被改对象的门跑（如 `npm run check:skills`），不计入本技能验收。
