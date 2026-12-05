# 文档生命周期与 spec 前置流程重构（PRD）

> **状态**：已定稿（2026-12-05，用户签字）
> **创建**：2026-12-05 11:36:23
> **来源**：本 session 用户原话与逐轮裁定（2026-12-05）。关键原话：「现在我要统一，都是用这一种方式，文件夹+index.md 的方式」「docs-placement 这个 skill 已经不需要了，把他本身的能力改造成一个 scs 命令」「按三档风险分档设计新技能」。
> **适用范围**：`d:\Seed\retro-skills` 的 `docs/`、`skills/`、`scripts/`、`data/docgen/models/skills/`；跨仓 `d:\Seed\skill-common-script`（scs CLI）。
> **回答目标**：本次如何统一 `docs/prd` 结构、如何把 docs-placement 降级为 `scs doc`、如何用 `designing-testcase-first` 取代 `prd-to-specs` 与 `write-spec-testcase-plan` command？
> **不适用**：不改写已归档的历史 docs 结论；不改议会评审流程；不改 agent 卡生成引擎；不在本 PRD 实现业务代码或执行迁移。

---

## 0 结论摘要（已裁 / 待裁）

| 编号 | 议题 | 裁定 | 前置 / 备注 |
|---|---|---|---|
| Q-1 | `docs/prd` 目录形态 | 统一为 `docs/prd/<YYYYMMDDHHmmss>-<主题>/index.md`；只限 prd | 用户选 A；specs/plans/handoffs 保持单文件 |
| Q-2 | `docs/after` 与 `docs/superpowers/retro` | 直接删除 | 用户选 C；今后待决并入 handoffs「开放问题」+ PRD §7 |
| Q-3 | docs-placement 技能 | 删除技能；能力改为 `scs doc` 命令组 | 跨仓 `skill-common-script` |
| Q-4 | `scs doc` 配置 | 配置驱动；缺 `<root>/doc-placement.json` 自动生成默认 | 守住 scs R11「默认值不得指向具体仓布局」 |
| Q-5 | specs / plans 归属 | 跟 superpowers；删除 `prd-to-specs` | 不建专用 spec/plan 写作技能 |
| Q-6 | 前置设计流程 | 新技能 `designing-testcase-first`，三档风险分档 | 取代 `prd-to-specs` 与 command |
| Q-7 | spec 纠偏 | P0 退回 brainstorming 重做；P1/P2 原地补丁 + 修订记录 | 同一 spec 文件，不建 `-v2` |
| Q-8 | 新增技能 | `writing-research`、`designing-testcase-first`；handoffs 直接用 superpowers `writing-session-handoff` | 不新建 `writing-handoffs`，避免与 superpowers 重复 |
| Q-9 | command 去留 | 删除 `write-spec-testcase-plan.md` | 内容迁入新技能 |
| Q-10 | `docs/prd/docgen-index.md` | 直接删除，不进 `docs/bak` | 删前把 D19 + P3/P4 状态迁进 pause PRD；其余只留 git 历史 |
| Q-11 | 已完成 handoff 的处置 | 不设完成态，历史留存；沿用 superpowers 口径 | 不改旧文件；状态由新 handoff 的「继任自」携带 |
| Q-12 | `writing-research` 模板 | 头部八栏（含数字取数命令 / 查无记录，可写「不适用」）+ 五节 + 附录；`SKILL.md` + `assets/research-template.md` + `references/section-guide.md` | 目录结构已定；B5 落盘 |
| Q-13 | scs 代码接受标准 | 架构接受；B0 四条门禁（typecheck / test / build / `scs doc --help`）全过才算完成 | 实现中按实现调整，不改架构 |
| Q-14 | 三档阈值校准 | 换成本仓可指认的触发（见 §3.3）；拿不准按上一档 | 定级写入 testcase / spec 头部；只升不降 |
| Q-15 | 预先设计 demo 代码的归档 | PRD 目录新增 `demo-code.md`，收录 scs `doc.ts` / `doc.test.ts` / `program.ts` / `registry.ts` 与 `doc-placement.json`；`index.md` 附录 A 引用 | 参考件，不在设计阶段落实现 |
| Q-16 | 设计期边界 | 讨论 / 设计阶段不得创建实现文件；demo 代码只进 PRD 参考件 | 越界即回滚（本次 `writing-research` 已回滚） |
| Q-17 | `designing-testcase-first` 接口与判据 | SKILL.md 接口、每档产物与放行判据、每份产物判据（见 §3.3） | B4 落盘 |
| Q-18 | 验证分级 | 纯文档 `doc:name`；技能 / 代码 `check:quick`；提交前全量 `check` | 写进 §4 执行约束 |

一句话结论：本次把「文档放置」收编为 `scs doc`，把 `docs/prd` 统一为目录+index，用三档 `designing-testcase-first` 取代旧的 spec 拆分与 command 流程。

## 1 事实基线

### 1.1 目录与命名

| 项 | 值 | 取数方式 |
|---|---|---|
| PRD 命名同时允许单文件与目录 | 两种形态并存 | `skills/docs-placement/SKILL.md:44` 原文 `单文件 `YYYYMMDDHHmmss-<主题>.md`；多文件 `YYYYMMDDHHmmss-<主题>/`，目录内用原名` |
| 命名判据同时放行两种 | `docs/prd` 在 STAMP_DIRS 内 | `scripts/docs-placement/doc/doc-name.mjs:45` 原文 `export const STAMP_DIRS = ['docs/prd', 'docs/after', RESEARCH_DIR, 'docs/devworkflows']` |
| 现存单文件 PRD 例 | `docs/prd/20261203221650-agent-card-prose-elimination/index.md` | 目录列举 |
| 现存目录+index 例 | `docs/prd/20261024073606-dev-workflow-mainline/index.md` | 目录列举 |
| `after` / `retro` 仍被引用 | `historyPrefixes` 含两者 | `.dev-workflow.json:10` 原文 `"historyPrefixes": ["docs/handoffs/", "docs/superpowers/plans/", "docs/superpowers/reviews/", "docs/superpowers/retro/", "docs/after/", "docs/research/"]` |

### 1.2 既有依赖与规范

| 项 | 值 | 取数方式 |
|---|---|---|
| check 已调用 scs | skills / observable 两项 | `scripts/check-all.mjs:403` 原文 `scs check skills --root . --manifest skilldependencies/manifest.json`；`:670` 原文 `scs check observable --check --json --terms ...` |
| scs 默认值不得指向具体仓布局 | R11 | `d:\Seed\skill-common-script\src\commands\check-skills.ts:7` 原文 `--manifest 不再有仓内默认值（R11：scs 默认值不得指向具体仓布局）。` |
| superpowers spec 落点 | `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md` | `brainstorming/SKILL.md:206` 原文 `Write the validated design (spec) to `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md`` |
| superpowers plan 落点 | `docs/superpowers/plans/YYYY-MM-DD-<feature-name>.md` | `writing-plans/SKILL.md:18` 原文 `**Save plans to:** `docs/superpowers/plans/YYYY-MM-DD-<feature-name>.md`` |
| prd-to-specs 自建 spec 命名 | `shared-*` / `m{N}-*` | `skills/prd-to-specs/references/conventions.md:12` 原文 `\| Spec \| `docs/superpowers/specs/` \| `shared-<主题>.md` 或 `m{N}[a-z]*-<slug>.md` \|` |
| 技能命名须动词开头 | verb-first / gerund | `writing-skills/SKILL.md:209-210`、`:274-275` |
| 旧 command 流程与轮数 | testcase → spec → plan，N 默认 3 | `write-spec-testcase-plan.md:6`、`:11`、`:55-56` |

## 2 目标与非目标

**目标**

1. `docs/prd` 下不再有散落的单文件 PRD；全部为带 14 位时间戳的目录 + `index.md`。
2. `skills/docs-placement/`、`scripts/docs-placement/`、`data/docgen/models/skills/docs-placement*.json` 删除；`scs doc` 提供 `init / name / new / tree / rename / migrate`。
3. `skills/prd-to-specs/` 删除；`designing-testcase-first` 可按三档运行。
4. `writing-research` 可用；handoffs 直接用 superpowers `writing-session-handoff`，不新建本仓技能。
5. `docs/after/` 与 `docs/superpowers/retro/` 删除；README、dev-workflow 配置、技能引用同步清理。
6. PRD 目录含 `demo-code.md`，作为预先设计代码的参考件。
7. `writing-prd` 技能增加「demo 代码归档 + 设计期不落实现」步骤。

**非目标**

- 不把 `docs/superpowers/specs`、`plans`、`handoffs` 改成目录 + index（假设：它们天然是单文件，迁移无收益）。
- 不改写已归档的 `docs/superpowers/specs`、`plans`、`handoffs` 里的历史结论（假设：历史由 git 承担）。
- 不新增 spec / plan 专用写作技能（假设：superpowers 已覆盖）。
- 不新建 `writing-handoffs`（假设：superpowers `writing-session-handoff` 已覆盖；已完成 handoff 不设完成态，历史留存）。
- 不在本 PRD 内写业务代码、不执行迁移、不跑评审。
- 不在设计阶段创建 `skills/writing-research`、修改 `skill-common-script` 等实现文件；demo 代码只进 PRD 参考件。

## 3 技术方案

### 3.1 `docs/prd` 统一与迁移

- 规则：`docs/prd/<YYYYMMDDHHmmss>-<主题>/index.md`；目录内其他文件用原名（如 `userconversation.md`）。
- 迁移：`scs doc migrate --dir docs/prd`（默认 dry-run）→ 确认 → `--apply`；单文件 `20261203221650-x.md` 转为 `20261203221650-x/index.md`。
- 硬门禁：`scs doc tree --dir docs/prd --require-index` 接进 `npm run check`。

### 3.2 docs-placement → `scs doc`

命令面：

| 命令 | 作用 |
|---|---|
| `scs doc init` | 生成默认 `doc-placement.json` |
| `scs doc name --check docs` | 校验命名与结构 |
| `scs doc name --suggest --dir <dir> --name <name>` | 给建议名（主题由 agent 起） |
| `scs doc new --dir <dir> --topic <kebab> [--template <file>]` | 按布局建文件/目录 |
| `scs doc tree --dir <dir> --require-index` | 结构硬校验 |
| `scs doc rename <旧> <新> [--apply]` | 改名并回写引用 |
| `scs doc migrate --dir <dir> [--apply]` | 批量补戳 / 单文件转目录 |

配置 `doc-placement.json`（本仓）：

```json
{
  "rules": [
    { "dir": "docs/prd", "stamp": "datetime14", "layout": "dir-index", "index": "index.md" },
    { "dir": "docs/research", "stamp": "datetime14", "layout": "dir-index", "index": "index.md" },
    { "dir": "docs/handoffs", "stamp": "date", "layout": "file" },
    { "dir": "docs/superpowers/specs", "stamp": "date", "layout": "file" },
    { "dir": "docs/superpowers/plans", "stamp": "date", "layout": "file" },
    { "dir": "docs/devworkflows", "stamp": "datetime14", "layout": "dir-fixed", "file": "gate-record.md" },
    { "dir": "docs/reports", "stamp": "free", "layout": "free" }
  ]
}
```

缺配置时：显式 `--config` 不存在 → exit 2；默认位置缺失 → 自动写默认配置再执行。

### 3.3 `designing-testcase-first`（三档）

| 档 | 本仓具体触发（命中任一即升级） | 默认 N |
|---|---|---|
| 全量 | ① 同时动到 `src/docgen`、`scripts`、`skills`、`data/docgen/models` 里的多个位置；② 改 `schema.ts`、`cli-inventory.json`、`skilldependencies/manifest.json`、`doc-placement.json` 这类公共契约；③ 改 `data/docgen/models/**` 或需要迁移 `docs/**` / `output/**`；④ 改 agent 权限 / 安全 / 并发；⑤ 用户显式要求 | 3 |
| 标准 | 单模块、有可测行为、不动公共契约与数据模型（默认档） | 2 |
| 轻量 | 单文件 / 单文档 / 单技能正文；无接口、无数据、无测试变更 | 1 |

定级规则：结果写在 testcase 和 spec 头部；中途发现隐藏复杂度只能升级、不能降级；拿不准时按上一档（标准 → 全量）。

流程：

- 全量：testcase（SDET）→ 审 → brainstorming 出 spec → 技能追加技术方案 + R→testcase 承接表 → 审 → writing-plans → 审计。
- 标准：testcase（SDET）→ 审 → 技能写最小 spec → 审 → writing-plans → 审计 1 轮。
- 轻量：testcase（SDET 核）→ 审 1 轮 → 技能补 spec → writing-plans（极小任务可内联）。

纠偏：P0（方向/范围错）退回 brainstorming 重做；P1/P2 原地补丁并写「修订记录」；始终同一 spec 文件。

**SKILL.md 接口**

- `name`：`designing-testcase-first`。
- `description`：`Use when 需要把一个已定稿 PRD 落成「testcase → spec → plan」的前置设计，或用户说「按测试左移做设计」「先写 testcase 再写 spec」「走三档设计流程」时。Do not use for 只写 PRD（走 writing-prd）、只写 spec / plan（走 superpowers 的 brainstorming / writing-plans）、议会评审（走 parliament）、代码实现。`
- 目录：`SKILL.md` + `references/tiers.md` + `references/spec-patch.md` + `assets/spec-template.md` + `assets/revision-log.md`。

**每档产物与放行判据**

| 档 | 产物 | 放行判据 |
|---|---|---|
| 全量 | testcase（SDET）+ spec（brainstorming + 本技能追加）+ plan（writing-plans）+ delivery-audit | testcase P0/P1=0；spec P0/P1=0；plan 审计 P0/P1=0 |
| 标准 | testcase + 最小 spec（本技能写）+ plan + 审计 1 轮 | 同上，N=2 |
| 轻量 | testcase + 最小 spec + plan（或内联） | 无 P0；P1 逐条记录 |

**每份产物的判据**

| 产物 | 必备 | 合格判据 |
|---|---|---|
| testcase | 五要素（覆盖 / 前置 / 步骤 / 预期 / 判据）、R 编号、覆盖总表、编写者 / 独立性声明 | 五要素齐全；负例 + 边界 ≥ 正例；覆盖总表每行指回 R |
| spec | R→testcase 承接表、技术方案节、验收判据、修订记录 | 每条 R 有落点；技术方案含接口 / 数据 / 失败面；验收可观察；修订有记录 |
| plan | superpowers 头部（Goal / Architecture / Tech Stack / Spec / Global Constraints）、`current.json` 条目、gate-record | 每 Task 可独立验收；`check:plans` 通过；gate-record 六列齐 |

### 3.4 `writing-research`（handoffs 不新建）

**目录结构**

```text
skills/writing-research/
  SKILL.md
  assets/research-template.md
  references/section-guide.md
```

**模板结构**（头部八栏 + 五节 + 附录）

1. 头部：状态 / 创建 / 来源 / 落点 / 适用范围 / 回答目标 / 数字取数命令 / 查无记录。
2. §1 结论（先给结论；推断标「推断」）。
3. §2 问题与背景。
4. §3 证据与对比（每条事实带 `path:line` 或命令 + 输出首行）。
5. §4 方案与取舍（2–3 个 + 推荐理由）。
6. §5 未决与假设。
7. 附录 A 证据账（E-1…）。

**SKILL.md 接口**

- `name`：`writing-research`。
- `description`：`Use when 要调研 / 对比 / 查证一个课题并产出研究结论，或用户说「调研」「研究一下」「对比方案」「查一下这个课题」「做个技术选型」时。Do not use for 写 PRD（走 writing-prd）、写 spec / plan（走 superpowers 的 brainstorming / writing-plans）、session 交接（走 superpowers 的 writing-session-handoff）。`
- `SKILL.md` 只留指针：模板 → `assets/research-template.md`；判据 → `references/section-guide.md`；不内联模板骨架。

**每节合格判据**

| 节 | 装什么 | 合格判据 | 常见漏项 |
|---|---|---|---|
| 头部八栏 | 状态 / 创建 / 来源 / 落点 / 适用范围 / 回答目标 / 数字取数命令 / 查无记录 | 八栏逐栏填满；创建与目录时间戳同一时刻；数字栏有命令或「不适用」；查无记录栏有范围 + 方式 + 结果或「不适用」 | 留空；状态写成「已生效规范」；用 UTC |
| §1 结论 | 结论 + 推断标记 | 先给结论；每条结论能追到 §3 / 附录 A | 先铺背景；把推断写成事实 |
| §2 问题与背景 | 为什么研究、触发原话、已有事实基线 | 读者能回答「为什么现在研究这个」 | 只写「领导要求」；背景与结论无关 |
| §3 证据与对比 | 表格（项 / 事实 / 出处） | 每条事实有 `path:line`（附原文子串）或命令 + 输出首行；事实与推断分开 | 写「存在大量问题」无计数；行号无原文 |
| §4 方案与取舍 | 2–3 个方案 + 推荐与理由 | 推荐说明为什么不是另外几个 | 只写一个方案还说唯一解 |
| §5 未决与假设 | 未决（问题 + 谁解 + 何时）+ 假设（推断 + 依据） | 未决不藏正文；假设可被证伪 | 写「后续再看」；把未决写成已定 |
| 附录 A 证据账 | 编号证据表（E-1…） | 每条证据有出处；正文引用都能在表里找到 | 账与正文对不上 |

**两栏的硬要求**

- 数字取数命令：有数字 → 命令 + 输出首行；无数字 → `不适用（本课题无统计数字）`。
- 查无记录：做过检索且 0 条 → 范围 + 方式 + 结果；没做检索 → `不适用（未做检索）`。

**硬规则**

- 结论先行；推断必须标「推断」。
- 研究稿不是规范：可执行结论必须已落到 rules / skills / specs，否则写「未落地」。
- 不写 PRD / spec / plan / handoff；不替代 superpowers。
- 不复制别的文档全文；只引用节号或路径。

**边界**

| 场景 | 归谁 |
|---|---|
| 调研 / 对比 / 查证 | `writing-research` |
| 写 PRD | `writing-prd` |
| 写 spec / plan | superpowers `brainstorming` / `writing-plans` |
| session 交接 | superpowers `writing-session-handoff` |
| 定落点 / 命名 | `scs doc` |

**依赖登记**：`skilldependencies/writing-research.json` + `manifest.json` 增加 `writing-research`；B5 出口 `scs check skills` 0 findings。

handoffs 直接用 superpowers `writing-session-handoff`：落点 `docs/handoffs/YYYY-MM-DD-<下一任务slug>.md`，验证基线本次实跑；已完成 handoff 不设完成态，按历史留存（不在旧文件上改写）。

本节只是设计记录；B5 开工前不创建 `skills/writing-research/`。

### 3.5 删除 `prd-to-specs` 与 command

- 删除 `skills/prd-to-specs/`；
- 同步：`README.md:37`、`writing-prd/SKILL.md:3,55`、`spec-testcase-gate/SKILL.md:3`、`dev-workflow/SKILL.md:3`、`skilldependencies/{manifest.json,dev-workflow.json,prd-to-specs.json}`、`validate.test.mjs`、`docs/guide/skills/README.md` 多处；
- 删除 `C:\Users\HuangChunhua\.trae-cn\commands\write-spec-testcase-plan.md`；
- 历史 docs 不改写。

### 3.6 删除 `docgen-index.md`

- 先把 **D19 + P3/P4 状态**迁进 `docs/prd/20261112134234-rule-skill-generation-pause/index.md`，让它成为单一源。
- 其余 D1–D18 / N1–N8 **不进 `docs/bak`**，只留 git 历史。
- 删除后 `docs/prd` 根层不再有散文件，`docs/prd` 目录+index 规则无例外。

### 3.7 预先设计 demo 代码的归档

- 归档位置：`docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/demo-code.md`（与 `index.md` 同级）。
- 内容：`scs` 侧 `doc.ts` / `doc.test.ts` / `program.ts` / `registry.ts`、本仓 `doc-placement.json`。
- 规则：参考件不是实现；B0 / B5 才落盘；本 PRD 附录 A 引用。
- `writing-prd` 修改：`SKILL.md` 增加一步「需求含预先设计代码 / 原型 → 落 `demo-code.md` 并在 index 附录引用」；`references/section-guide.md` 增加该节判据。
- 边界：讨论 / 设计阶段不得创建实现文件；越界即回滚（本次 `writing-research` 技能文件已按用户要求回滚）。

**推荐**：3.2 采用配置驱动（方案 A）；不采用「scs 内置本仓布局」（违反 R11），也不采用「保留技能只加校验」（不满足删技能目标）。

## 4 落地顺序

| 批次 | 内容 | 出口判据 | 回滚 |
|---|---|---|---|
| B0 | scs `doc` 命令实现 + 本仓 `doc-placement.json` + 测试 | `scs doc init` / `name` / `new` / `tree` 可跑；`npm run build` 通过 | 回退 scs 仓 commit |
| B1 | `docs/prd` 迁移（dry-run → apply） | `scs doc tree --dir docs/prd --require-index` exit 0 | `git checkout -- docs/prd` |
| B2 | 删除 docs-placement 技能/脚本/model；改 package.json、check-all、cli-specs、inventory | `npm run check` 通过 | 回退对应 commit |
| B3 | 删除 after/retro；改 `.dev-workflow.json`、README | `npm run check` 通过 | 回退对应 commit |
| B4 | 新建 `designing-testcase-first`；删 `prd-to-specs`；改依赖与指南 | `scs check skills` 0 findings | 回退对应 commit |
| B5 | 新建 `writing-research`（handoffs 不新建，直接用 superpowers） | `scs check skills` 0 findings | 回退对应 commit |
| B6 | 删除旧 command | 文件不存在；新技能可独立触发 | 从 git 恢复 |
| B7 | 迁移 D19/P3/P4 到 pause PRD；删除 `docs/prd/docgen-index.md` | `Test-Path docs/prd/docgen-index.md` → `False`；`npm run check` 通过 | 从 git 恢复 |
| B8 | 修改 `writing-prd`：支持 demo 代码归档 + 设计期不落实现 | `scs check skills` 0 findings；`writing-prd/SKILL.md` 含归档步骤 | 回退对应 commit |

**验证分级（执行约束）**

| 改动类型 | 必跑 | 不跑 |
|---|---|---|
| 纯文档（PRD / research / handoff 文本） | `npm run doc:name` | 全量 `npm run check` |
| 技能 / 脚本 / 代码 | `npm run check:quick`（或 `scs check skills`） | 全量 `npm run check` |
| 提交 / 交付前 | `npm run check` | — |

## 5 验收判据（可机判）

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | docs/prd 无散文件、目录必有 index.md | `scs doc tree --dir docs/prd --require-index` → exit 0 |
| V-2 | docs-placement 三处已删 | `Test-Path skills/docs-placement`、`scripts/docs-placement`、`data/docgen/models/skills/docs-placement.json` 均为 `False` |
| V-3 | scs doc 命令齐全 | `scs doc --help` 含 `init`、`name`、`new`、`tree`、`rename`、`migrate` |
| V-4 | 新技能存在且可体检 | `Test-Path skills/designing-testcase-first/SKILL.md` → `True`；`scs check skills --root . --manifest skilldependencies/manifest.json` 0 findings |
| V-5 | prd-to-specs 已删 | `Test-Path skills/prd-to-specs` → `False` |
| V-6 | after / retro 已删 | `Test-Path docs/after`、`Test-Path docs/superpowers/retro` 均为 `False` |
| V-7 | 仓库自检通过 | `npm run check` 末行 `check 全部通过` |
| V-8 | 命名检查通过 | `npm run doc:name` 输出含「命名检查通过」 |
| V-9 | docgen-index 已删 | `Test-Path docs/prd/docgen-index.md` → `False` |
| V-10 | writing-research 已建 | `Test-Path skills/writing-research/SKILL.md`、`assets/research-template.md`、`references/section-guide.md` 均为 `True` |
| V-11 | writing-prd 支持 demo 归档 | `writing-prd/SKILL.md` 含「demo-code.md」步骤；`docs/prd/20261205113623-.../demo-code.md` 存在 |

## 6 风险与对策

| 风险 | 触发场景 | 对策 |
|---|---|---|
| 迁移误改引用 | `scs doc migrate --apply` 命中历史记录 | 先 dry-run 看清单；`skipRefFiles` 保护 `*-transcript.md` / `userconversation.md` / `*.log`；改后 git diff 复核 |
| 硬门禁让存量变红 | 先启门禁、后迁移 | 顺序固定为 B1 迁移 → B2 门禁；门禁上线前 `doc tree` 必须 exit 0 |
| scs 未安装 / 版本旧 | `npm run check` 调 `scs` 失败 | 先 `npm run build` + `npm install -g .`；CI 固定 scs 版本 |
| brainstorming spec 不符预期 | 设计方向错 | P0 退回 brainstorming 重做；P1/P2 原地补丁 + 修订记录；不改他人签名 |
| 删 prd-to-specs 断依赖 | `skilldependencies` 与 `validate.test.mjs` 仍指向旧技能 | B4 同批改依赖、manifest、指南，并跑 `scs check skills` |
| 新技能触发不达预期 | description 写了流程摘要 | 按 writing-skills：description 只写触发条件，不总结流程；用 `scs check skills` 复核 |

## 7 已裁结论与遗留

**已裁（2026-12-05，用户）**

| 编号 | 结论 |
|---|---|
| Q-1 | `docs/prd` 统一为 `YYYYMMDDHHmmss-<主题>/index.md`，只限 prd |
| Q-2 | `docs/after` 与 `docs/superpowers/retro` 直接删除 |
| Q-3 | 删除 docs-placement 技能，能力改为 `scs doc` |
| Q-4 | 配置驱动；缺配置自动生成默认 |
| Q-5 | specs/plans 跟 superpowers；删除 `prd-to-specs` |
| Q-6 | 新技能 `designing-testcase-first`，三档风险分档 |
| Q-7 | P0 重做 / P1-P2 补丁；同一 spec 文件 |
| Q-8 | 新增 `writing-research`；handoffs 直接用 superpowers `writing-session-handoff`，不新建 `writing-handoffs` |
| Q-9 | 删除 `write-spec-testcase-plan.md` command |
| Q-10 | `docs/prd/docgen-index.md` 直接删除，不进 `docs/bak` |
| Q-11 | 已完成 handoff 不设完成态，历史留存；状态由新 handoff 的「继任自」携带 |
| Q-12 | `writing-research` 模板 = 头部八栏（两栏可写「不适用」）+ 五节 + 附录；目录 = `SKILL.md` + `assets/research-template.md` + `references/section-guide.md` |
| Q-13 | scs 代码架构接受；B0 四条门禁（typecheck / test / build / `scs doc --help`）全过才算完成 |
| Q-14 | 三档阈值换成本仓可指认的触发（见 §3.3）；拿不准按上一档；只升不降 |
| Q-15 | 预先设计 demo 代码归档到 PRD 目录 `demo-code.md`，附录 A 引用；只作参考 |
| Q-16 | 设计阶段不得创建实现文件；越界即回滚 |
| Q-17 | `designing-testcase-first` 接口 = SKILL.md + `references/tiers.md` + `references/spec-patch.md` + `assets/spec-template.md` + `assets/revision-log.md`；每档产物与放行判据见 §3.3 |
| Q-18 | 验证分级：纯文档 `doc:name`；技能 / 代码 `check:quick`；提交前全量 `check` |

**签字**

- 2026-12-05：用户签字定稿；Q-1…Q-18 维持原裁定。

**遗留待确认**

无。

## 附录 A 预先设计的 demo 代码与模板（参考）

参考件：[demo-code.md](demo-code.md)。

- `scs` 侧：`doc.ts` / `doc.test.ts` / `program.ts` / `registry.ts`
- 本仓：`doc-placement.json`
- 使用：B0 开工时复制到 `d:\Seed\skill-common-script`；未落盘，不是实现。
