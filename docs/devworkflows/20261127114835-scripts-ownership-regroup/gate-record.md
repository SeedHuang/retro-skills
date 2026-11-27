# 出口签字账：scripts/ 按归属重组（skill 级 > common 级）

> 实例路径：`docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md`；格式源 `skills/dev-workflow/references/gate-record-template.md`。
> 承载改动：`scripts/**` 目录形态与活引用；PRD = `docs/prd/20261127114835-scripts-ownership-regroup/index.md`，全量映射 = `docs/prd/20261127114835-scripts-ownership-regroup/mapping.md`。
> 状态：① 待签（用户）；②③ 待签（审计）。本表按模板保留 `[[...]]` 占位行；每段收口后替换为真实行，不预填结论。

## 六列口径

| 列 | 写什么 | 上限 |
|---|---|---|
| `段` | 六种之一：`①` `②` `②→③` `③` `④` `⑤`；同任务多次交付加 `@批次` | 无 |
| `出口判据（逐条）` | 本段出口判据的逐条结论（有 / 无 / 相等 / 不相等） | ≤300 字符 |
| `核了什么（命令输出首行 或 path:line）` | 一个可复算锚点 + 证据正文位置 | ≤250 字符 |
| `申报人` | 产物作者，按段定 | 无 |
| `签字人` | 该段的定性人；与申报人交集为空 | 无 |
| `结论` | `过` / `不过` / `不适用` + 一句理由 | ≤120 字符 |

> 上限数值的唯一实现是 `scripts/dev-workflow/checks/check-gate-record.mjs` 的 `LIMITS`（整份 ≤40KB）；本表是它的可读副本，冲突以脚本为准。

## 判据映射（R1–R9）

| 判据 | 账本里怎么体现 |
|---|---|
| R1 | 每行六列齐；`核了什么` 含反引号包裹的**命令或路径**、或 `#L7` / `path:line`；空 / 只写「已核」/ 只有反引号包的空话（`` `已核对` ``）→ 红 |
| R2 | `签字人` 与 `申报人` 按 `、+＋，,／/（）()空白` 拆词后交集为空（通用限定语「主 / agent / 代拟」不参与交集）；签字人须属段表「谁签」列（①/⑤ 用户、②/②→③/③ 审计、④ sdet）；`结论`列写「旁路」的 ①② 行签字人 = 审计 |
| R3 | 有数据行就必须有 `①` 行；出现 `②→③` 及之后的行时，`①`、`②` 两行必须在位且 `结论` 非空；计划门行签字人须含「审计」 |
| R4 | plan 出现 `## 新增设计决策` 节 → 违规（判在 plan 文件，不在账本） |
| R5 | 功能点 ID 集合 diff 非空且 PRD §0 无重签 → 违规 |
| R6 | 本任务目录内「拆 spec 中」的数据行 ≤ 1（只数 `出口判据` 与 `结论` 两列） |
| R7 | 引用长文结论必须带 `path:line` 且能追到 `evidence` 产出 |
| R8 | 改判后 `node scripts/dev-workflow/checks/scope-sweep.mjs --check` 必须 exit 0 |
| R9 | `skills/**/references/*.md` 不得出现真实六列签字行；本模板与 `[[...]]` 行豁免 |

## 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | 范围：`scripts/` 一级分类由技术形态改为归属（skill 级优先、跨 skill 或仓库级才进 common）；同步全部活引用；新增 `repo-root` 根定位单源与布局守卫；不改脚本判据 / CLI / 输出 / 退出码 / 数据口径。目标：目录名回答「这是谁的」；新增脚本只有一处合法落点；旧目录 / 跨层 import / 层级推根可被抓红。约束：不迁 `.session`、不改 `docs/**` 历史、不动 `bak_skill/` | `npm run check` 末行 `check 全部通过`；`docs/prd/20261127114835-scripts-ownership-regroup/index.md`；`docs/prd/20261127114835-scripts-ownership-regroup/mapping.md` | 主 agent | 用户 | 待签 —— 范围与约束已核，待用户确认 |
| ② | spec 与 testcase 同目录且在位；plan 覆盖 F-01–F-16 且每 Task 带 Run/Expected；testcase 85 例含负例与边界；无 spec 外新判据 | `docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md`；`docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md`；`docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md` | 主 agent、senior-sdet | 审计（reviewer-audit） | 待签 —— 待审计核五条绑定与覆盖对位 |
| ③ | 三批 `git mv` 完成（98 对）；旧目录 `checks/doc/eval/lib/tools` 全清；`package.json` / `check-all` / `skills` / `tools` / `skilldependencies` 活引用同步；布局守卫接入 ⑫；`npm run check` 与各专项全绿；三批各自回滚后仍绿 | `npm run check` 末行 `check 全部通过`（`# tests 1563` / `# fail 0`）；`node scripts/common/checks/check-scripts-layout.mjs` 首行 `scripts-layout ok（104 个文件）`；`git status --short` 无代码改动（仅本任务 docs 记录） | 主 agent | 审计（reviewer-audit） | 待签 —— 待审计核目录形态、活引用与回滚证据 |
| ④ | 全量测试与门禁绿（`# fail 0`）；布局守卫 L1–L6 负例齐（旧目录 / owner / group / 根层文件 / 命名 / 跨层 import / 层级推根 / E_READ / E_EMPTY / 用法错）；`repo-root` 判别力 5 例；三批回滚腿均绿 | `tmp/final9.out` 末行 `check 全部通过`；`tmp/status.txt`；`docs/reports/review/2026-11-27-scripts-ownership-regroup/delivery-audit.md` 第 8 轮结论（P0 = 0 / P1 = 0） | 主 agent | sdet | 待签 —— 质量面证据齐，待 sdet 复核 |
| ⑤ | 验收：PRD 目标达成（归属可见 / common 只装公共 / 活引用同步 / 防回潮 / 行为不变）；无遗留活引用旧路径；`.session` 零改动；历史 `docs/**` 未改 | `rg -n "scripts/(checks\|doc\|eval\|lib\|tools)/" skills tools package.json skilldependencies scripts --glob '!docs/**'` 0 命中；`git status --porcelain .session` 空；`tmp/final9.out` 末行 `check 全部通过` | 主 agent | 用户 | 待签 —— 待用户验收 |

## 生成器指纹处置留痕（批 2）

| 项 | 值 / 结论 |
|---|---|
| 迁移前 sha256 | `4379a4c6c2ce97cd2f7c1f7dbd2153acf43f4eb3c61d63b7594bbc32070deadf`（`tmp/fp-before.txt`） |
| 迁移后 sha256 | `7afe92bda33fcc7928d0e504ffbb3fb09b79d1c048130c2968f5979efabcda5e`（`tmp/fp-after.txt`） |
| 变化原因 | `GENERATOR_INPUTS` 指向的新路径 + `rule-questions.mjs` 注释中的命令串变更（内容哈希随动），属预期；不涉及判据 / 输出语义 |
| 与 marker 比对 | `rule-hash.json` 的 `generatorSha256` = `fbddbc2831db6af81c1ecda948da81f5a978083f885ebb05c3775a79ae5a584c`，与迁移后 `7afe92bd…` **不相等** → 下一次 `--init` / `--finish` 会按生成器变更拦截 |
| `rule-eval-status` 输出 | `tmp/status.txt`：`state: evaluated-fail`；`marker: present=true sha256=c6a89826… matches=true`。**注意**：该 `matches` 只比**规则正文** sha256（`rule-eval-state.mjs:47` 的 `m.marker.sha256 === ruleSha`），**不代表**生成器指纹一致 |
| 是否出现 `生成器指纹缺文件` | 否（三份输入文件均在新路径存在） |
| 是否出现 `rule-changed` | 否（status 只比正文 sha，不判生成器指纹；生成器差异要到 `--init`/`--finish` 才暴露） |
| G0.5 裁定 | 本次**不执行** G0.5：本轮未新增 / 收尾任何评测轮次，不动既有证据账与答案键；按 `skills/rule-eval/SKILL.md:60,95`，生成器变更在**下次开轮或收尾**时拦截，届时必须走 G0.5（`rule-clean --if-rule-changed` → `rules:apply` → 重签答案键 → `rule-questions check` → `rule-report --reopen`）并回写本表 |

## 填法

| 步骤 | 动作 |
|---|---|
| 1 | 进 ① 时建任务目录 `docs/devworkflows/<YYYYMMDDHHmmss>-<任务名>/`，把本文件复制为 `gate-record.md` |
| 2 | 每段收口后把 `[[...]]` 行替换为真实行；同任务增量追加新行，不改原行 `结论` |
| 3 | 单份超 40 KB 时把长证据外迁到 `docs/reports/evidence/<批次>-evidence/`，格内只留短锚 |
| 4 | 落行后跑 `node scripts/dev-workflow/checks/check-gate-record.mjs`，末行 `gate-record ok` 且 exit 0 |
