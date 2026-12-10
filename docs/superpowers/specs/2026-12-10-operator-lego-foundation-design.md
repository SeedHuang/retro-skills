# 算子乐高地基（operator-lego-foundation） — 技术设计

> **设计档**：全量｜**N**：3（全量 3 / 标准 2 / 轻量 1，设计档与 N 必须对应）
> **来源 PRD**：`docs/prd/20261209094559-operator-lego-foundation/index.md`（已定稿 2026-12-10）
> **来源研究稿**：`docs/research/20261206122747-json-schema-modeling-and-operators/index.md`（结论定稿 2026-12-10）
> **Testcase**：`docs/superpowers/specs/2026-12-10-operator-lego-foundation-design-testcase.md`（与 spec 同目录；命名按 `skills/designing-testcase-first/references/binding-check.md:9`「文件名 = spec 去掉 `.md` 后加 `-testcase.md`」，即 `…-design.md` → `…-design-testcase.md`）
> **状态**：草案（待评审）｜**创建**：2026-12-10
> **退回重做记录**：无
> **交付签名**：spec｜<申报人>｜正文基线 <commit 短 sha>｜证据 <命令> 末行 `<末行原文>`（交付时回填；口径见本技能 SKILL.md 的验证节）

## 1 结论与范围（结论先行）

分八批（B0–B8）把「语义类型—列表节点—section 算子—骨架—门 15—去散文—建模侧」串成一条可判链：B0 给算子加 `argsIn` / `out` 并新增 `check-semantic-types` 两扫描面；B1 把列表语义从参数搬进节点身份（`objectList` / `choiceList`）并按钉死名单迁移 11 席 + 1 席；B3–B6 把 11 段统一成 `Block[]`、注册 `SECTION_OPS`、把段序搬进 `skeletons/agent/base.json`、给骨架补门 15 十条与键白名单；B7 把注册表 `reason` 指针化；B8 让 `modeling-conventions` 承接解构 + 拼装。

**不做**：不重写 `COMPOSE_TABLE` 四算子、不删 `triggerPhrases`、不做 rule / skill 骨架、不做可视化编排、不改 14 席文案（D 批已批准的变化除外）、不用 NLP 判散文、不做运行期降级、不让模型表达组合。背景与事实基线留在 PRD §1、§3，本文不重复抄写。

三条贯穿全批的硬约束：① 每批出口必带 14 席哈希快照比对，差异不为 0 即红；② 全部负例在 `tmp/tc-lego/<case>/` 的副本上注入，真件不动；③ 校验失败一律构建期非 0 退出，没有「告警后回退」。

## 2 R → testcase 承接表

| R 编号 | 需求一句话 | 承接的 testcase 用例 | 技术落点 |
|---|---|---|---|
| R-01 | 白名单集合内算子全带 `in` / `out`，干净树 `TYPE_MISSING : 0` | TC-001 | `data/docgen/registry/sem-scope.json`（待建）、`src/docgen/models/shared/sem.ts`（待建）、`scripts/common/checks/check-semantic-types.mjs`（待建） |
| R-02 | 删集合内一处 `out` → `TYPE_MISSING : 1`、exit 1 | TC-002 | `scripts/common/checks/check-semantic-types.mjs`（待建）、`src/docgen/models/shared/sem.ts`（待建） |
| R-03 | 文本位塞判定值算子 → `TYPE_MISMATCH : 1`、首行给路径 | TC-003 | `scripts/common/checks/check-semantic-types.mjs`（待建）、`src/docgen/models/shared/sem.ts`（待建） |
| R-04 | 集合外算子只记 `TYPE_PENDING`，不阻断 | TC-004 | `data/docgen/registry/sem-scope.json`（待建）、`scripts/common/checks/check-semantic-types.mjs`（待建） |
| R-05 | 三句式算子拆句框 / 列举，整句仍由句框唯一承载 | TC-014 | `src/docgen/models/shared/operators.ts`（已存在，待改） |
| R-06 | 拆完 14 席产物逐席哈希相等（0 席变化） | TC-018 | `src/docgen/models/shared/operators.ts`（已存在，待改）、`docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md`（待建：批前 / 批后哈希快照比对记录） |
| R-07 | 「前段顿号 + 末位或」切片逻辑 2 处降为 1 处 | TC-015、TC-016 | `src/docgen/models/shared/operators.ts`（已存在，待改） |
| R-08 | 算子 args 不出现 6 个连接符禁词 | TC-017 | `src/docgen/models/shared/operators.ts`（已存在，待改）、`src/docgen/models/agents/test/d-join-structure.test.ts`（已存在） |
| R-09 | 类型与四码挂 `OPERATORS`，三载体共用一套校验 | TC-006 | `src/docgen/models/shared/operators.ts`（已存在，待改）、`scripts/common/checks/check-semantic-types.mjs`（待建） |
| R-10 | 语义正确性三级各有独立判据，不互相替代 | TC-020 | `scripts/common/checks/check-semantic-types.mjs`（待建）、`docs/reports/2026-12-10-operator-lego-foundation/cold-read.md`（待建） |
| R-11 | 11 节顺序 / 必填 / 出句算子写进 base 骨架，代码不再持段序 | TC-036 | `data/docgen/models/skeletons/agent/base.json`（待建）、`src/docgen/models/agents/kind.ts`（已存在，待改） |
| R-12 | 11 段统一 `Block[]` 并注册 `SECTION_OPS` 11 项，非目标：并入 `OPERATORS` | TC-032、TC-033 | `src/docgen/models/agents/render/section-ops.ts`（待建）、`src/docgen/models/agents/render/index.ts`（已存在，待改） |
| R-13 | 通用判据只留一份，两建模技能只写载体差异 | TC-069 | `skills/modeling-conventions/SKILL.md`（已存在，待改）、`skills/agent-modeling/SKILL.md`（已存在，待改）、`skills/rule-modeling/SKILL.md`（已存在，待改） |
| R-14 | 骨架键白名单：额外键 → `SKELETON_UNKNOWN_FIELD` exit 2 | TC-053 | `src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| R-15 | `reason` 12 处改 `spec` 指针，值只允许 `docs/...:§x` | TC-054、TC-055 | `src/docgen/models/shared/operators.ts`（已存在，待改） |
| R-16 | 调用点不得内联散文实参 | TC-057 | `src/docgen/models/shared/operators.ts`（已存在，待改）、`skills/modeling-conventions/references/conclusions.md`（已存在，待改） |
| R-17 | 精确匹配通过、`text` 收列表、反向不成立 | TC-005 | `src/docgen/models/shared/sem.ts`（待建） |
| R-18 | 契约卡语义类型一行与代码同源 | TC-007 | `data/docgen/models/contracts/agent/duty.md`（已存在，待改） |
| R-19 | 同节点两种合法读法且父参数未声明 → `AMBIGUOUS : 1` | TC-009 | `scripts/common/checks/check-semantic-types.mjs`（待建） |
| R-20 | B1 迁移面迁完后 `AMBIGUOUS : 0` | TC-010 | `data/docgen/models/agents/jsons/reviewer-audit/index.json`（已存在，待改）、`scripts/common/checks/check-semantic-types.mjs`（待建） |
| R-21 | `NO_OPERATOR` 由人工记入该批清单，缺失不算交付 | TC-021 | `docs/reports/2026-12-10-operator-lego-foundation/no-operator.md`（待建） |
| R-22 | `objectList.out='andList'`、`choiceList.out='orList'` | TC-011 | `src/docgen/models/shared/operators.ts`（已存在，待改）、`src/docgen/models/shared/sem.ts`（待建） |
| R-23 | 11 席 `objects` 迁 `objectList`、1 席 `triggers` 迁 `choiceList` | TC-012、TC-013 | `data/docgen/models/agents/jsons/<11 席>/index.json`（已存在，待改）、`data/docgen/models/agents/jsons/reviewer-audit/index.json`（已存在，待改） |
| R-24 | 歧义句被类型证明且字形不变 | TC-019 | `src/docgen/models/shared/operators.ts`（已存在，待改）、`data/docgen/models/agents/jsons/reviewer-audit/index.json`（已存在，待改） |
| R-25 | 冷读 ≥7/8 作观测项，不作阻断门 | TC-020 | `docs/reports/2026-12-10-operator-lego-foundation/cold-read.md`（待建） |
| R-26 | 11 段统一 `Block[]`、`ban` 补 `h`、删 `BLOCK_SECTIONS` 与三元 | TC-022 | `src/docgen/models/agents/render/sections.ts`（已存在，待改）、`src/docgen/models/agents/render/index.ts`（已存在，待改）、`src/docgen/models/agents/kind.ts`（已存在，待改） |
| R-27 | `SECTION_OPS` 每项只含 `id` / `blocks` | TC-028、TC-029 | `src/docgen/models/agents/render/section-ops.ts`（待建） |
| R-28 | 骨架 11 节 / 9 节带 `when` / 11 条条件 / 唯一必填 | TC-034、TC-035 | `data/docgen/models/skeletons/agent/base.json`（待建） |
| R-29 | 节序唯一来源是骨架数组，`layout()` 读合并后 id | TC-024 | `src/docgen/models/agents/kind.ts`（已存在，待改）、`src/docgen/models/agents/render/index.ts`（已存在，待改）、`src/docgen/infra/render.ts`（已存在，待改） |
| R-30 | 骨架不表达节内顺序 | TC-025 | `data/docgen/models/skeletons/agent/base.json`（待建） |
| R-31 | 节内字形归算子，节间空行与文末换行归装配器 | TC-026 | `src/docgen/infra/render.ts`（已存在，待改）、`src/docgen/models/agents/render/section-ops.ts`（待建） |
| R-32 | 可选节 `when` 不满足静默跳过；必填节带 `when` 判红 | TC-037、TC-041 | `data/docgen/models/skeletons/agent/base.json`（待建）、`scripts/common/checks/check-operator-system.mjs`（已存在，待改） |
| R-33 | 本期零派生，三类型全指 `base` | TC-038 | `data/docgen/models/skeletons/agent/base.json`（待建）、`src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| R-34 | `resolveSkeleton` 读 base 并按 `type` 合并派生 | TC-039 | `src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| R-35 | 11 段尾随空行删除，改由装配器切节 | TC-023 | `src/docgen/models/agents/render/section-ops.ts`（待建）、`src/docgen/models/agents/render/sections.ts`（已存在，待改） |
| R-36 | section 算子不并入 `OPERATORS`，无 `kind: 'section'` | TC-027 | `src/docgen/models/agents/render/section-ops.ts`（待建）、`src/docgen/models/shared/operators.ts`（已存在，待改） |
| R-37 | `prose-scan` 切源、`PROSE_SECTIONS` 5→11、两集合不合并 | TC-030、TC-031 | `scripts/common/checks/prose-scan.mjs`（已存在，待改）、`scripts/common/checks/check-expressiveness.mjs`（已存在，待改） |
| R-38 | `SKELETON_VERSION`：`version` 不在支持列表即报 | TC-043 | `src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| R-39 | `SKELETON_OP_UNKNOWN`：节 `id` 不在 `SECTION_OPS` 即报 | TC-044 | `src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| R-40 | `SKELETON_WHEN_ON_REQUIRED`：必填节带 `when` 即报 | TC-045 | `src/docgen/models/agents/render/parse-skeleton.ts`（待建）、`scripts/common/checks/check-operator-system.mjs`（已存在，待改） |
| R-41 | `SKELETON_PATH_UNKNOWN`：`path` 首段或 `key` 闭集越界即报 | TC-046 | `src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| R-42 | `SKELETON_DUP_ID`：同骨架 `id` 重复即报 | TC-047 | `src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| R-43 | `SKELETON_EXTENDS_UNKNOWN`：基类不存在即报 | TC-048 | `src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| R-44 | `SKELETON_REQUIRED_REMOVED`：删节与放宽都算丢失 | TC-049 | `src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| R-45 | `SKELETON_REMOVE_UNKNOWN`：删不存在的 `id` 即报 | TC-050 | `src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| R-46 | `SKELETON_AFTER_UNKNOWN`：`after` 指向不存在的 `id` 即报 | TC-051 | `src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| R-47 | `SKELETON_CYCLE`：`extends` 成环即报，不得挂死 | TC-052 | `src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| R-48 | 干净骨架门 15 全 0 且 `npm run check:impact` exit 0 | TC-042 | `scripts/common/checks/check-operator-system.mjs`（已存在，待改） |
| R-49 | 删 `SKILL.md` 的「具体拆解流程归各建模技能」 | TC-058 | `skills/modeling-conventions/SKILL.md`（已存在，待改） |
| R-50 | 删 `model-contract.md` 的 agent 段清单 6 个 | TC-059 | `skills/modeling-conventions/references/model-contract.md`（已存在，待改） |
| R-51 | 删 `prose-scan.mjs` 的 `SECTION_PROSE` 旧口径 | TC-060 | `scripts/common/checks/prose-scan.mjs`（已存在，待改） |
| R-52 | 删「新四码」叫法 | TC-061 | `skills/modeling-conventions/references/conclusions.md`（已存在，待改） |
| R-53 | 「60 条」改实测数，补 `SECTION_OPS` 与骨架一节 | TC-062 | `skills/modeling-conventions/references/model-contract.md`（已存在，待改） |
| R-54 | `SKILL.md` 出口改 `NO_OPERATOR` / `NO_CARRIER` | TC-063 | `skills/modeling-conventions/SKILL.md`（已存在，待改） |
| R-55 | `check-model-prose` 禁键补 `reason` | TC-056 | `scripts/common/checks/check-model-prose.mjs`（已存在，待改） |
| R-56 | `conclusions.md` 补四码 + 十码 + 码→器→命令索引 | TC-064 | `skills/modeling-conventions/references/conclusions.md`（已存在，待改） |
| R-57 | `examples.md` 三类各补一正一反 | TC-065 | `skills/modeling-conventions/references/examples.md`（已存在，待改） |
| R-58 | 新增 `decomposition.md` | TC-066 | `skills/modeling-conventions/references/decomposition.md`（待建） |
| R-59 | 新增 `assembly.md` | TC-067 | `skills/modeling-conventions/references/assembly.md`（待建） |
| R-60 | 新增 `carriers.md` | TC-068 | `skills/modeling-conventions/references/carriers.md`（待建） |
| R-61 | 不做运行期降级，失败一律构建期红 | TC-070 | `src/docgen/models/shared/sem.ts`（待建）、`src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| R-62 | 模型仍只给 `ref` / `path`，组合写在算子侧 | TC-071 | `data/docgen/models/agents/jsons/<14 席>/index.json`（保持现状）、`src/docgen/models/shared/operators.ts`（已存在，待改） |
| R-63 | 不重写 `COMPOSE_TABLE` 四算子，只补类型 | TC-072 | `src/docgen/models/shared/operators.ts`（已存在，待改） |
| R-64 | 不删零使用算子 `triggerPhrases` | TC-073 | `src/docgen/models/shared/operators.ts`（已存在，待改） |
| R-65 | 不改 14 席文案（D 批 2 席除外的零 diff） | TC-040 | `data/docgen/models/agents/jsons/<14 席>/index.json`（保持现状）、`docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md`（待建：零 diff 取证） |
| R-66 | 不做可视化编排 / 自定义 DSL | TC-074 | `src/`、`data/docgen/`（不新增 DSL / 编排文件） |
| R-67 | 只动 `skills/modeling-conventions/**`；rule / skill 骨架本期不做 | TC-075 | `data/docgen/models/skeletons/agent/base.json`（待建）、`skills/modeling-conventions/**`（已存在，待改） |
| R-68 | 不管语用层 | TC-076 | `src/docgen/models/agents/types/`、`data/docgen/models/agents/jsons/` |
| R-69 | AI 不直接改产物，产物只由生成器写 | TC-077 | `src/docgen/builders/cli.ts`（已存在）、`scripts/common/checks/check-single-source.mjs`（已存在） |
| R-70 | AI 不参与校验与出句 | TC-078 | `src/docgen/`、`scripts/common/checks/check-operator-system.mjs`（已存在，待改） |
| R-71 | 不用 NLP，只机判三种结构形态 | TC-079 | `scripts/common/checks/prose-scan.mjs`（已存在，待改）、`scripts/common/checks/check-model-prose.mjs`（已存在，待改） |
| R-72 | B0 出口三件：`TYPE_MISSING : 0`、`npm run check:impact` exit 0、哈希全等 | TC-008、TC-082 | `scripts/common/checks/check-semantic-types.mjs`（待建）、`scripts/check-all.mjs`（已存在） |
| R-73 | B7 出口四件：`reason` 0 / `spec` 12 / 哈希全等 / `npm run check:impact` exit 0 | TC-081、TC-082 | `src/docgen/models/shared/operators.ts`（已存在，待改）、`docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md`（待建：四件留痕） |
| R-74 | 三方职责：`docgen` 不判定、检查器不产出文案 | TC-080 | `src/docgen/builders/cli.ts`（已存在）、`scripts/common/checks/check-operator-system.mjs`（已存在，待改） |

### 2.1 S 条款表（TC → 条款 → 落点）

| S 编号 | 条款（施工要求，一条一句） | TC | 落点 |
|---|---|---|---|
| S-1 | 建 `{ version, ops }` 白名单与 `SemType` / `SemSpec` 类型面：集合内算子缺 `out` 时报 `TYPE_MISSING`，集合外算子只记 `TYPE_PENDING` 且不阻断（exit 0） | TC-001, TC-002, TC-004 | 落点: `data/docgen/registry/sem-scope.json`（待建）、`src/docgen/models/shared/sem.ts`（待建）、`scripts/common/checks/check-semantic-types.mjs`（待建） |
| S-2 | 匹配函数实现「精确通过 / `text` 收列表 / 反向不成立」三档，检查器 ② 面据此报 `TYPE_MISMATCH`，首行同一行附首条错配路径 | TC-003, TC-005 | 落点: `src/docgen/models/shared/sem.ts`（待建）、`scripts/common/checks/check-semantic-types.mjs`（待建） |
| S-3 | 类型字段挂在 `OPERATORS` 条目上、agent 与 rule 共用同一器；契约卡 `duty` 只加「语义类型」一行指向 `sem.ts` / `operators.ts`（不加第 7 栏）；B0 出口三件同批验 | TC-006, TC-007, TC-008 | 落点: `src/docgen/models/shared/operators.ts`（已存在，待改）、`data/docgen/models/contracts/agent/duty.md`（已存在，待改）、`docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md`（待建） |
| S-4 | 两个列表节点把类型写进身份（`objectList` → `andList`、`choiceList` → `orList`），并把 `reviewer-audit` 的 `seat.triggers` 迁成 `choiceList`，使 `AMBIGUOUS` 检出上线 | TC-009, TC-010 | 落点: `src/docgen/models/shared/operators.ts`（已存在，待改）、`data/docgen/models/agents/jsons/reviewer-audit/index.json`（已存在，待改） |
| S-5 | 按钉死名单迁移：11 席多元素 `duty.action.objects` 写成 `objectList`、3 席单元素保持数组形态，逐席点名可数（名单见 §3.2） | TC-011, TC-012, TC-013 | 落点: `data/docgen/models/agents/jsons/<11 席>/index.json`（已存在，待改） |
| S-6 | 三句式算子拆成句框与列举两类零件，整句仍由句框算子唯一承载，且「前段顿号 + 末位或」切片逻辑收成 1 处 | TC-014, TC-015, TC-016 | 落点: `src/docgen/models/shared/operators.ts`（已存在，待改） |
| S-7 | 算子 args 不出现 6 个连接符禁词；B1 后 14 席哈希快照差异 0；`reviewer-audit` 歧义句字形逐字不变 | TC-017, TC-018, TC-019 | 落点: `src/docgen/models/shared/operators.ts`（已存在，待改）、`data/docgen/models/agents/jsons/reviewer-audit/index.json`（已存在，待改）、`docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md`（待建） |
| S-8 | 冷读记录落 `docs/reports/` 且 ≥7/8 只作观测项不进断门；`NO_OPERATOR` 清单一行一条（句子原文 / 无算子无字段 / 处置） | TC-020, TC-021 | 落点: `docs/reports/2026-12-10-operator-lego-foundation/cold-read.md`（待建）、`docs/reports/2026-12-10-operator-lego-foundation/no-operator.md`（待建） |
| S-9 | 11 段统一返回 `Block[]`、`ban` 补 `h`、删 `BLOCK_SECTIONS` 与 `kind.ts` 三元、删 11 段尾随空行，节间空行与文末换行交给装配器 | TC-022, TC-023, TC-026 | 落点: `src/docgen/models/agents/render/sections.ts`（已存在，待改）、`src/docgen/models/agents/render/index.ts`（已存在，待改）、`src/docgen/models/agents/kind.ts`（已存在，待改）、`src/docgen/infra/render.ts`（已存在，待改） |
| S-10 | 节序唯一来源是骨架 `sections` 数组顺序（`layout(type)` 返回合并后 id，`TYPE_SECTIONS` / `TYPE_TABLE` 删除）、骨架不表达节内顺序、section 算子不并入 `OPERATORS` | TC-024, TC-025, TC-027 | 落点: `src/docgen/models/agents/kind.ts`（已存在，待改）、`data/docgen/models/skeletons/agent/base.json`（待建）、`src/docgen/models/agents/render/section-ops.ts`（待建） |
| S-11 | `SECTION_OPS` 11 项、键 = 节 `id`、每项只含 `id` / `blocks`（`required` / `when` / `slots` / `repeat` 一律不在算子侧），其键集与 `OPERATORS` 交集为空 | TC-028, TC-029, TC-033 | 落点: `src/docgen/models/agents/render/section-ops.ts`（待建） |
| S-12 | `prose-scan` 的 `SECTION_SRC` 切到 `section-ops.ts`、`PROSE_SECTIONS` 5 → 11 且口径改用 `isSentenceLiteral`、`TREE_SCOPE_SECTIONS` 以 6 个字面量维持现值且不再由 `PROSE_SECTIONS` 派生，切源后分母不得为 0 | TC-030, TC-031 | 落点: `scripts/common/checks/prose-scan.mjs`（已存在，待改）、`scripts/common/checks/check-expressiveness.mjs`（已存在，待改）、`src/docgen/models/shared/sem.ts`（待建） |
| S-13 | B4 后 14 席哈希快照差异 0（改实现不改产物） | TC-032 | 落点: `src/docgen/models/agents/render/section-ops.ts`（待建）、`docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md`（待建） |
| S-14 | `base.json` 写成 11 节、9 节带 `when`、`when` 条件共 11 条、`frontmatter` 为唯一 `required: true` | TC-034, TC-035 | 落点: `data/docgen/models/skeletons/agent/base.json`（待建） |
| S-15 | `kind.ts` 只从 `resolveSkeleton` 取节序并删 `TYPE_SECTIONS`；必填节不得带 `when`；可选节 `when` 不满足时静默跳过（不报错） | TC-036, TC-037, TC-041 | 落点: `src/docgen/models/agents/kind.ts`（已存在，待改）、`data/docgen/models/skeletons/agent/base.json`（待建） |
| S-16 | 本期零派生（骨架目录无 `extends`、三类型全指 base）；新增派生时 `resolveSkeleton` 无需改解析代码即自动合并；B5 后 14 席哈希差异 0 | TC-038, TC-039, TC-040 | 落点: `src/docgen/models/agents/render/parse-skeleton.ts`（待建）、`docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md`（待建） |
| S-17 | 门 15 在 `check-operator-system.mjs` 里输出 `SKELETON_*` 计数行；末行分母改为 `${gates.length}`（不再写死 `/12`），加入门 15 后末行为 `gates 13/13`；干净树全 0，未知节 `id` 报 `SKELETON_OP_UNKNOWN`、必填节带 `when` 报 `SKELETON_WHEN_ON_REQUIRED`，均 exit 1 | TC-042, TC-044, TC-045 | 落点: `scripts/common/checks/check-operator-system.mjs`（已存在，待改） |
| S-18 | 合并前六条的另三条：`version` 越界报 `SKELETON_VERSION`；`when.path` 首段与 `when.key` 闭集各为一条分支同报 `SKELETON_PATH_UNKNOWN`；同骨架 `id` 重复报 `SKELETON_DUP_ID` | TC-043, TC-046, TC-047 | 落点: `src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| S-19 | 三码按 PRD 判定实现：`SKELETON_EXTENDS_UNKNOWN`、`SKELETON_REQUIRED_REMOVED`（删节与放宽都算丢失）、`SKELETON_REMOVE_UNKNOWN` | TC-048, TC-049, TC-050 | 落点: `src/docgen/models/agents/render/parse-skeleton.ts`（待建） |
| S-20 | `SKELETON_AFTER_UNKNOWN` 与 `SKELETON_CYCLE`（环检测不得栈溢出或挂死）；键白名单外的键在解析期硬失败 `SKELETON_UNKNOWN_FIELD` exit 2，且 `parseSkeleton` 全仓只有一份实现 | TC-051, TC-052, TC-053 | 落点: `src/docgen/models/agents/render/parse-skeleton.ts`（待建）、`scripts/common/checks/check-operator-system.mjs`（已存在，待改） |
| S-21 | 12 处 `reason` 改成 `spec`，值只允许 `docs/...:§x` 形态，裸散文写法判红 | TC-054, TC-055 | 落点: `src/docgen/models/shared/operators.ts`（已存在，待改） |
| S-22 | `check-model-prose` 禁键补 `reason`；调用点不得内联散文实参，判据为 `reason:` / `note:` 计数 0 + 门 8/9 与表达能力门不破（不新增专用码） | TC-056, TC-057 | 落点: `scripts/common/checks/check-model-prose.mjs`（已存在，待改）、`src/docgen/models/shared/operators.ts`（已存在，待改） |
| S-23 | 删三处旧口径：「具体拆解流程归各建模技能」、`model-contract.md` 的 agent 段清单 6 个、`prose-scan.mjs` 的「CJK 字面量」口径与旧扫描目标 | TC-058, TC-059, TC-060 | 落点: `skills/modeling-conventions/SKILL.md`（已存在，待改）、`skills/modeling-conventions/references/model-contract.md`（已存在，待改）、`scripts/common/checks/prose-scan.mjs`（已存在，待改） |
| S-24 | 删「新四码」叫法、把「`OPERATORS` 60 条」改为实测数并补 `SECTION_OPS` 与骨架两节、`SKILL.md` 出口改 `NO_OPERATOR` / `NO_CARRIER` | TC-061, TC-062, TC-063 | 落点: `skills/modeling-conventions/references/conclusions.md`（已存在，待改）、`skills/modeling-conventions/references/model-contract.md`（已存在，待改）、`skills/modeling-conventions/SKILL.md`（已存在，待改） |
| S-25 | `conclusions.md` 补语义四码 + 骨架十码 + 「码 → 器 → 命令」索引；`examples.md` 为骨架 / 解构 / 拼装三类各补一正一反 | TC-064, TC-065 | 落点: `skills/modeling-conventions/references/conclusions.md`（已存在，待改）、`skills/modeling-conventions/references/examples.md`（已存在，待改） |
| S-26 | 三份新 references 齐：`decomposition.md`（解构四步 + 三测试 + 散文三问 + 句子→槽对照）、`assembly.md`（拼装四条 + 骨架选择只引用不决定 + `when` 两种原子 + 数组即全部满足 + 骨架禁描述键）、`carriers.md`（agent / rule / skill 三张槽表与各自 `base` 引用） | TC-066, TC-067, TC-068 | 落点: `skills/modeling-conventions/references/decomposition.md`（待建）、`skills/modeling-conventions/references/assembly.md`（待建）、`skills/modeling-conventions/references/carriers.md`（待建） |
| S-27 | `agent-modeling` / `rule-modeling` 只写各载体槽表与硬约束，通用判据改为引用 `modeling-conventions`，不再各写一份 | TC-069 | 落点: `skills/agent-modeling/SKILL.md`（已存在，待改）、`skills/rule-modeling/SKILL.md`（已存在，待改） |
| S-28 | 失败一律构建期红（无「告警后回退」分支）、模型仍只给 `ref` / `path` 不表达组合、语义四码（`TYPE_MISSING` / `TYPE_MISMATCH` / `AMBIGUOUS` / `NO_OPERATOR`）只出现在 `scripts/` 而 `src/docgen` 不含；`SKELETON_*` 允许出现在 `src/docgen/models/agents/render/`（解析器自身抛码） | TC-070, TC-071, TC-078 | 落点: `src/docgen/models/shared/sem.ts`（待建）、`src/docgen/models/agents/render/parse-skeleton.ts`（待建）、`data/docgen/models/agents/jsons/<14 席>/index.json`（保持现状） |
| S-29 | 不重写 `COMPOSE_TABLE` 四算子的判定逻辑与写死连接符（只增 `out` / `argsIn`）、不删 `triggerPhrases`、不新增 DSL 或编排文件 | TC-072, TC-073, TC-074 | 落点: `src/docgen/models/shared/operators.ts`（已存在，待改）、`src/`、`data/docgen/`（不新增 DSL / 编排文件） |
| S-30 | 骨架目录只有 `agent/base.json`（rule / skill 骨架本期不做）、不新增语用字段、手改产物必须被一致性门抓到 | TC-075, TC-076, TC-077 | 落点: `data/docgen/models/skeletons/agent/base.json`（待建）、`src/docgen/models/agents/types/`（保持现状）、`scripts/common/checks/check-single-source.mjs`（已存在） |
| S-31 | 散文只机判三种结构形态（骨架键白名单 / `reason` 指针化 / 调用点字面量）且不引入 NLP 依赖；`docgen` 不做判定、检查器不写 `output/` | TC-079, TC-080 | 落点: `scripts/common/checks/check-model-prose.mjs`（已存在，待改）、`src/docgen/builders/cli.ts`（已存在，不改判据）、`scripts/common/checks/check-operator-system.mjs`（已存在，待改） |
| S-32 | 每批收口同批验「B7 四件 + 总门禁」并把轮次记入 `iteration-log.md`（连续 2 次红即停 / 歧义计数下降 / 总轮次 ≤5） | TC-081, TC-082 | 落点: `docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md`（待建）、`scripts/common/checks/check-operator-system.mjs`（已存在，待改） |

### 2.2 testcase §8 待澄清项的裁决（C1–C11）

| # | 待澄清 | 裁决 | 本文落点 |
|---|---|---|---|
| C1 | 检查器 CLI 约定、`sem-scope.json` schema、门 15 编号与末行分母 | CLI 按 `--root <dir> --carrier <agent\|rule> [--report]`，退出码 0/1/2（§3.1）；`sem-scope.json` 为 `{ version, ops: string[] }`（§3.2）；门 15 编号沿用 PRD 的 15，`check-operator-system.mjs` 末行分母改 `${gates.length}`——加入门 15 后末行为 `gates 13/13` | §3.1、§3.2、§3.3 |
| C2 | 14 席 sha 的基线存放与取数 | 全部改用文件哈希快照：`(Get-ChildItem output/agents -Filter *.md \| Get-FileHash).Hash` 落 `tmp/tc-lego/pre-<batch>.sha`，批后重算比对差异必须 0；不用 `git diff output/`（恒空） | §3.3、§4 |
| C3 | 迁移名单只给计数 | 钉死：11 席多元素 `objects` → `objectList`——`reviewer-ai`(4)、`reviewer-audit`(2)、`reviewer-backend`(3)、`reviewer-frontend`(3)、`reviewer-interaction`(3)、`reviewer-ops`(3)、`reviewer-product`(3)、`reviewer-qa`(3)、`reviewer-reader`(3)、`reviewer-ui`(3)、`senior-sdet`(3)；3 席单元素保持数组——`evidence-reader`(1)、`reviewer-actuary`(1)、`reviewer-security`(1)；`seat.triggers` 迁 `choiceList` 的只有 `reviewer-audit` | §3.2 |
| C4 | `NO_OPERATOR` 清单无落点 | 落 `docs/reports/2026-12-10-operator-lego-foundation/no-operator.md`，一行一条：句子原文 / 无算子无字段 / 处置 | §3.2、S-8 |
| C5 | D 批 2 席未点名、无基线 sha | spec 不点名；以 `docs/reports/evidence/2026-12-08-core-rollout/d-signoff.md` 的 sha 证据为准——差异若仅在该证据标记的 2 席内则逐席说明，其余差异一律判红 | §3.3、§4 |
| C6 | 契约卡是否加第 7 栏 | **不加**。`scripts/common/checks/check-contracts.mjs:7` 的 `COLUMNS` 固定 6 栏；改为卡内「语义类型」一行指向 `sem.ts` / `operators.ts`，与代码同源 | §3.2 |
| C7 | 调用点内联散文无可执行码 | 不新增码（与 PRD 非目标「不用 NLP」一致）；判据 = 评审约束 + 门 8/9 不破 + `reason:` / `note:` 计数 0 | §3.3 |
| C8 | `when` 到底几种原子 | 以 PRD §3.3 的两种原子为准（`{path, exists}` / `{key: 'writes'}`），数组即全部满足；`assembly.md` 只按这两种原子写，不写第三种形态 | §3.2、S-26 |
| C9 | 「`parseSkeleton` 只有一份」无判据 | 判据钉死为 `(rg -l "export function parseSkeleton\|export const parseSkeleton" src/).Count` → `1` 个文件；写进 §4 的 B6 批次出口项 | §4（B6 行） |
| C10 | 「成句」无定义 | 实现 `isSentenceLiteral(s)`：含句读 `，。；：` 之一，或 CJK 字数 > 12；对现有 5 段做回归应 0 命中（`## 本席清单` 这类字形不含句读且 CJK 字数 ≤ 12）；判据 `(rg -l "export function isSentenceLiteral\|export const isSentenceLiteral" src/).Count` → `1`，写进 §4 的 B4 批次出口项 | §4（B4 行） |
| C11 | 收敛三条无载体 | 落 `docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md`（连续 2 次红即停 / 歧义计数必须下降 / 总轮次 ≤5）；spec 只写口径，不新增脚本 | §3.2、S-32 |

## 3 技术方案

### 3.1 接口

**① 语义类型面** — 新增 `src/docgen/models/shared/sem.ts`（待建），不并入 `operators.ts`（避免算子表继续膨胀），只从 `OPERATORS` 读字段：

```ts
export type SemType = 'text' | 'andList' | 'orList' | 'judge' | 'refList'
export interface SemSpec { argsIn?: Record<string, SemType>; out: SemType }

export function semOf(id: string): SemSpec | undefined      // 读 OPERATORS[id] 的 argsIn / out
export function accepts(want: SemType | undefined, got: SemType): boolean
export function isSentenceLiteral(s: string): boolean        // C10：成句定义
```

- `accepts`：`want === got` → true；`want === 'text'` 且 `got` 为三列表之一 → true（列表可退化为文本）；`want === undefined` → true（未声明不判）；其余 false（**反向不成立**：列表位不收 `text`）。
- `isSentenceLiteral`：`/[，。；：]/.test(s)` 或 `[...s].filter((c) => /[\u3400-\u9fff]/.test(c)).length > 12`。
- `semOf` 只读 `OPERATORS`，不新增第二份类型表——这是 S-3「同一套校验」的实现面。

**② 检查器 CLI** — 新增 `scripts/common/checks/check-semantic-types.mjs`（待建），两个扫描面：

```
node scripts/common/checks/check-semantic-types.mjs [--root <dir>] [--carrier agent|rule] [--report]
```

- `--root` 默认 `REPO`；不是目录或含 `..` 段 → exit 2（与 `prose-scan.mjs` 的 `--root` 校验同口径）。`--root` **同时切换代码面与数据面**：`semOf` 从 `<root>/src/docgen/models/shared/operators.ts` 动态 `import`（文件缺失 / 加载失败 → exit 2，不得静默回退读仓内真件），数据面读 `<root>/data/docgen/registry/sem-scope.json`；两面必须由同一次 `--root` 决定，禁止「代码面读副本、数据面读真件」的混合态。
- `--carrier` 默认 `agent`；非 `agent` / `rule` → exit 2。
- **本节之外的三个入口不支持 `--root`**：`node src/docgen/builders/cli.ts generate`（段序 / 模型路径由 `kind.ts:70` 的 `repoRoot` 写死）与 `scripts/common/checks/check-model-prose.mjs`（主入口只扫默认 `REPO`）都不认 `--root`。它们的负例只走两条路：① 调导出函数并显式传根——`scanModelProse({ repoRoot })`、`parseSkeleton(<副本骨架文件路径>)`；② 按需复制子树后把**副本目录当 cwd** 跑。判据里不得出现 `generate … --root` 或 `check-model-prose … --root`（这两条都会被静默当成未知参数，跑真件出假绿）。
- 扫描面 ① **算子表**：读 `--root` 下 `data/docgen/registry/sem-scope.json` 的 `ops`；集合内缺 `out` → `TYPE_MISSING`；`ops` 里出现 `OPERATORS` 没有的 id → exit 2（白名单打错不算红，算判据失能）。
- 扫描面 ② **模型组合点**：`--carrier agent` 走 `data/docgen/models/agents/jsons/*/index.json` 的 `sections.*` 节点树父子边，按父算子 `argsIn` 与子节点 `out` 比对；`--carrier rule` 走 rules 侧的模型目录，因 `cnJoin` 未类型化（PRD 遗留 7），rule 侧子节点一律记 `TYPE_PENDING`，不判 `TYPE_MISMATCH` / `AMBIGUOUS`。
- 输出契约（与 testcase 的首行判据对齐）：首行 `<CODE> : <n>`，`CODE` 取**首个非零的断门码**，顺序固定 `TYPE_MISSING` → `TYPE_MISMATCH` → `AMBIGUOUS`；全零时首行写 `TYPE_MISSING : 0`；`n > 0` 时同一行末追加 `  @ <path>`（首条 finding 的错配路径，满足「首行含路径」）。随后固定四行计数块 `TYPE_MISSING` / `TYPE_MISMATCH` / `AMBIGUOUS` / `TYPE_PENDING`；其余 finding 逐行到 stderr，格式 `CODE\t<carrier>\t<seat>\t<path>\t<parentSem>←<childSem>`。
- 退出码：`0` 绿（`--report` 下红只记账）；`1` 有断门红（`TYPE_MISSING` / `TYPE_MISMATCH` / `AMBIGUOUS` 任一非零，或扫描分母为 0 的判据失能）；`2` 用法错 / `--root` 非法 / `sem-scope.json` 缺失或非法 JSON / 白名单含未知算子 id。`TYPE_PENDING` 永不参与退出码。

**③ 骨架解析** — 新增 `src/docgen/models/agents/render/parse-skeleton.ts`（待建），`parseSkeleton` 全仓唯一（C9）：

```ts
export interface WhenClause { path?: string; key?: 'writes'; exists?: true }
export interface SectionNode { id: string; required?: boolean; when?: WhenClause[]; after?: string; remove?: true }
export interface Skeleton { version: number; carrier: 'agent'; type?: string; extends?: string; sections: SectionNode[] }

export function parseSkeleton(path: string): Skeleton                 // 键白名单 + 合并前六条
export function resolveSkeleton(carrier: string, type: string): Skeleton // 读 base + 合并派生 + 合并后四条
```

- 错误形态沿用仓内既有带码错误（`src/docgen/models/agents/kind.ts:35` 的 `KindError` 同形）：`code` 为 `SKELETON_*`，解析期错误 `exitCode: 2`，门 15 判出的错 `exitCode: 1`。
- `resolveSkeleton(carrier, type)`：读 `data/docgen/models/skeletons/<carrier>/base.json`，再扫同目录其余 `*.json`，按 `type` 字段命中后 `extends` 递归合并；本期目录只有 base，等价于直读 base——第一个派生落地时不改解析代码（TC-039）。
- `when` 只有两种原子（C8）：`{ path, exists: true }`（数组 / 字符串按非空判，其余按非 null 判）与 `{ key: 'writes' }`（闭集，实现即 `writesOf`，见 `src/docgen/models/agents/verify/writes.ts:30`）。**数组即全部满足**，不做表达式求值。

**④ section 算子表** — 新增 `src/docgen/models/agents/render/section-ops.ts`（待建）：

```ts
export interface SectionOpSpec { id: string; blocks: (M: ModelView, shared: SharedView, h: Helpers) => Block[] }
export const SECTION_OPS: Record<string, SectionOpSpec>   // 11 项，键 = 节 id
```

- `blocks` 而不是 `render`：一个返回 `Block[]`、一个返回 `string`，刻意与句子算子区分。
- 每项只含 `id` / `blocks`；`required` / `when` / `after` 属骨架，`slots` / `repeat` 已删不留。
- 辅助函数（如 `escalationStepsOf`）留 `src/docgen/models/agents/render/sections.ts`，`sections.ts` 改为转发到 `SECTION_OPS`，`render/index.ts` 删 `TYPE_SECTIONS` 与 `BLOCK_SECTIONS`。
- 装配器契约（`src/docgen/infra/render.ts` 的 `assemble()`，PRD §3.3 四条）：节序读骨架；节内顺序不读骨架；**节间恰好一个空行、文末恰好一个换行归装配器**；`required` 节不得带 `when`。段方法必须保留 `\n  <id>(` 两空格缩进的对象方法形态——`prose-scan.mjs` 的 `methodRange` 靠它定位方法体，形态一变会静默 0 命中。

**⑤ prose-scan 两常量解耦** — 改 `scripts/common/checks/prose-scan.mjs`（已存在）：

- `SECTION_SRC` 由 `src/docgen/models/agents/render/sections.ts` 切到 `src/docgen/models/agents/render/section-ops.ts`。
- `PROSE_SECTIONS` 由 5 项变 11 项（与 `SECTION_OPS` 键同集），判定口径从「CJK 字面量」改为 `isSentenceLiteral`（C10）。
- `TREE_SCOPE_SECTIONS` **维持现值**：改为 6 个字面量 `['duty', 'must', 'conflict', 'permissions', 'ban', 'escalation']` 写死，不再由 `[...PROSE_SECTIONS, 'escalation']` 派生——两集合自此不共享数组（PRD B4 的「不与 `PROSE_SECTIONS` 合并」）。

### 3.2 数据

**① `data/docgen/registry/sem-scope.json`（待建）**

```jsonc
{ "version": 1, "ops": ["allOf", "anyOf", "oneOf", "not", "capabilityAction", "sdetBrief", "readingBrief", "occasionBrief"] }
```

- schema 只有两个键：`version`（引擎支持列表当前仅 `1`，越界 exit 2）与 `ops`（`string[]`，B0 声明集合）。
- B0 初值 8 个（4 组合 + 3 句式 + `capabilityAction`）；B1 落 `objectList` / `choiceList` 后追加为 10 个。**不得提前登记**：`ops` 条目必须在 `OPERATORS` 里存在，否则 exit 2，因此 B1 前写不进去。
- 集合外其余算子记 `TYPE_PENDING`（观察码），由 PRD §7 遗留 6 分批补。

**② `data/docgen/models/skeletons/agent/base.json`（待建）**

- 键白名单 10 个：`version` / `carrier` / `type` / `extends` / `sections` / `id` / `required` / `when` / `after` / `remove`；`when` 元素键只 `path` / `key` / `exists`。白名单之外的键（如 `description` / `note`）在 `parseSkeleton` 阶段硬失败 `SKELETON_UNKNOWN_FIELD` exit 2——散文在结构上写不进去。
- 内容：11 节、9 节带 `when`、`when` 条件共 11 条、`frontmatter` 唯一 `required: true`（PRD §3.3 的节表与早退对照表逐行照抄）。
- 零派生：目录下只有 `base.json`，不写 `extends`；三个类型 `ReviewerModel` / `AuditorModel` / `RespondentModel` 全指 base。

**③ 14 席迁移面（C3 钉死名单）**

取数命令与输出首行：

```
node -e "const fs=require('fs');const d='data/docgen/models/agents/jsons';const rows=[];for(const s of fs.readdirSync(d)){const p=d+'/'+s+'/index.json';if(!fs.existsSync(p))continue;const m=JSON.parse(fs.readFileSync(p,'utf8'));const o=m?.duty?.action?.objects;rows.push([s,Array.isArray(o)?o.length:'-'])};rows.sort();console.log(rows.map(r=>r.join(':')).join(' '))"
→ evidence-reader:1 reviewer-actuary:1 reviewer-ai:4 reviewer-audit:2 reviewer-backend:3 reviewer-frontend:3 reviewer-interaction:3 reviewer-ops:3 reviewer-product:3 reviewer-qa:3 reviewer-reader:3 reviewer-security:1 reviewer-ui:3 senior-sdet:3
```

| 处置 | 席位（元素数） |
|---|---|
| `duty.action.objects` 迁 `objectList`（11 席） | `reviewer-ai`(4)、`reviewer-audit`(2)、`reviewer-backend`(3)、`reviewer-frontend`(3)、`reviewer-interaction`(3)、`reviewer-ops`(3)、`reviewer-product`(3)、`reviewer-qa`(3)、`reviewer-reader`(3)、`reviewer-ui`(3)、`senior-sdet`(3) |
| 保持数组形态（3 席） | `evidence-reader`(1)、`reviewer-actuary`(1)、`reviewer-security`(1) |
| `seat.triggers` 迁 `choiceList`（1 席） | `reviewer-audit` |

迁移后不得出现「漏迁一席 + 多迁一席」互相抵消：计数判据（11 / 1）之外必须逐席点名（TC-013）。

**④ 报告与账本落点（`docs/reports` 为 `free` 布局，见 `doc-placement.json:11`）**

| 文件 | 内容 | 来源裁决 |
|---|---|---|
| `docs/reports/2026-12-10-operator-lego-foundation/no-operator.md` | 一行一条：句子原文 / 无算子无字段 / 处置 | C4 |
| `docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md` | 每轮一行：批次 / 轮次 / 红项 / 歧义计数 / 是否触发停手（连续 2 次红即停、总轮次 ≤5） | C11 |
| `docs/reports/2026-12-10-operator-lego-foundation/cold-read.md` | 独立 agent 只读卡面答 8 问的得分（V-7，观测项不进断门） | R-25 |

`tmp/tc-lego/` 只是**判据取证目录**（`tmp/` 被 `.gitignore:29` 覆盖、不入库、不作交付物）：`pre-<batch>.sha` 存每批批前 14 席 `Get-FileHash` 快照、`<case>/` 存负例副本。它只出现在判据 / 取证说明里，不进本表的交付落点。

**⑤ 契约卡（C6：不加第 7 栏）**

`data/docgen/models/contracts/agent/duty.md` 已有一行「渲染算子语义类型」（`:14`）。改为保留该行位置、内容换成指向 `src/docgen/models/shared/sem.ts` 与 `src/docgen/models/shared/operators.ts` 的单一来源指针，不新增第 7 栏——`scripts/common/checks/check-contracts.mjs:7` 的 `COLUMNS` 固定 6 栏，加栏会直接打红契约门。

### 3.3 失败面

| 失败面 | 怎么失败 | 处置 |
|---|---|---|
| 副本注入 | 负例按**需子树复制**：只复制判据实际读取的目录（`data/docgen/registry/`、`data/docgen/models/agents/jsons/<该 case 的席位>/`、`data/docgen/models/skeletons/`、`src/docgen/models/shared/`、`src/docgen/models/agents/render/`），约 80 个文件 / 份；**每批先做 1 份基线副本**，每个 case 只覆盖副本里的 1–2 个文件再注入 | 真件不动、无需复原；副本体积可控（不再整棵 `src/` + `data/`）；`--root` 含 `..` 或非目录 → exit 2，避免误跑真件 |
| 回滚 | 每批单 commit；B1 回滚保 B0、B4 / B5 / B6 各自回滚保前批；数据迁移用 `git checkout -- data/docgen/models/agents/jsons/` | 回滚后必须重跑哈希快照比对，差异 0 才算回滚干净（`output/` 不入库，回滚后要重新生成） |
| 缺文件 | `sem-scope.json` 缺失 / 非法 JSON → exit 2；`skeletons/agent/base.json` 缺失 → `MissingComponentData` exit 2（与 `src/docgen/models/agents/kind.ts:52` 现有口径一致）；`section-ops.ts` 的某个段方法缺失 → `methodRange` 匹配不到，按判据失能红（exit 1），不得报绿 | 缺文件一律非 0，不降级、不空跑 |
| 判据失能 | 扫描分母为 0（`ops` 空、段方法 0 个、`PROSE_SECTIONS` 被置空、产物 0 份）视为判据失能红 | 与 `prose-scan.mjs:386` 的 `PROSE_SCAN_EMPTY` 同口径；TC-031 专测这一支。**豁免**：合并后四码（`SKELETON_REQUIRED_REMOVED` / `REMOVE_UNKNOWN` / `AFTER_UNKNOWN` / `CYCLE`）的分母 = 派生骨架数，本期零派生故分母为 0 → 记 `n/a`、**不判失能红**，只在 `iteration-log.md` 记一行 `skeleton-derived 0`（TC-042 同批核这行） |
| 门 15 与门号（C1） | 门 15 输出 `SKELETON_*` 计数行；末行分母改 `${gates.length}`（现写死 `/12`），加入门 15 后末行为 `gates 13/13` | 改 `check-operator-system.mjs:171` 的 `text: \`gates ${green}/12\`` 为 `gates ${green}/${gates.length}`，`main()` 的 `green === 12` 同改 `gates.length`，`catch` 改 `return e.exitCode ?? 1`（否则解析期 `SKELETON_UNKNOWN_FIELD` 的 exit 2 会被吞成 1，TC-053 依赖）；`SKELETON_UNKNOWN_FIELD` 不进门前（解析期 exit 2） |
| 环与超时 | `SKELETON_CYCLE` 必须靠显式访问集判环，不能靠递归深度兜底 | 否则成环时栈溢出或挂死，TC-052 会以「进程不退出」失败 |
| sha 口径（C2） | `output/` 被 `.gitignore:33` 覆盖，`git diff output/` 恒空 → 按原文字面跑的判据恒真 | 改用 `(Get-ChildItem output/agents -Filter *.md \| Get-FileHash).Hash` 快照落 `tmp/tc-lego/pre-<batch>.sha`，批后重算比对差异 0；`tmp/` 亦被 `.gitignore:29` 覆盖，快照天然不入库 |
| D 批 2 席（C5） | 14 席差异不为 0 时无法区分「合法」与「越界」 | 以 `docs/reports/evidence/2026-12-08-core-rollout/d-signoff.md` 的 sha 证据为准：差异若仅在该证据标记的 2 席内则逐席说明，其余差异判红；spec 不点名席位 |
| 调用点散文（C7） | 「调用点不得内联散文实参」没有专用码，无法机判 | 不新增码（不做文本风格检测）；以三条代理判据验收：`reason:` / `note:` 计数 0、门 8/9 不破、表达能力门 exit 0 |
| 类型退化成文档 | 只写声明不接校验 | V-2 / V-3 必须有注入负例并变红；`accepts` 的反向不成立也要各测一向（TC-005 两向都测才算过） |

## 4 验收判据

**测试用例文件**：`docs/superpowers/specs/2026-12-10-operator-lego-foundation-design-testcase.md`（82 条 TC，本文不内联用例表；本节只写「测什么 / 为什么」）。
**sha 口径**：全部用 `Get-FileHash` 快照落 `tmp/tc-lego/pre-<batch>.sha`，不用 `git diff output/`（C2）。

| 批次 | 测什么 / 为什么 | 判据（命令 + 退出码 + 关键首行） |
|---|---|---|
| B0 | 类型声明真的被判据读、错配真的会红 | `node scripts/common/checks/check-semantic-types.mjs` → 首行 `TYPE_MISSING : 0`，exit `0`；副本删 1 处 `out` → 首行 `TYPE_MISSING : 1`，exit `1`；副本往 `text` 位塞 `judge` 算子 → 首行 `TYPE_MISMATCH : 1  @ <path>`，exit `1`；`node scripts/common/checks/check-contracts.mjs --carrier agent` → exit `0`；哈希比对差异 `0` |
| B1 | 列表语义从参数搬进节点身份，产物不受影响 | `(rg -l '"op": "objectList"' data/docgen/models/agents/jsons --glob index.json).Count` → `11`；`(rg -l '"op": "choiceList"' data/docgen/models/agents/jsons --glob index.json).Count` → `1`（`reviewer-audit`）；`AMBIGUOUS : 0`，exit `0`；`(rg -c "slice\(0, -1\)\.join\('、'\)" src/docgen/models/shared/operators.ts)` → `1`；`node --test src/docgen/models/agents/test/d-join-structure.test.ts` → exit `0`；哈希差异 `0` |
| B2 | 歧义句从「碰巧对」变成「被证明对」，且不靠改字形 | `reviewer-audit` 的 `seat.triggers` 被判为 `orList`；`(rg -n "过程标准核对、轮际对账或交付审计" output/agents/reviewer-audit.md).Count` → `2`（字形不变）；冷读记录 ≥ `7/8`（人工判：独立 agent 只读卡面答 8 问，结果落 `docs/reports/2026-12-10-operator-lego-foundation/cold-read.md`，不进断门） |
| B3 | 形态统一是等价变换 | `(rg -n "BLOCK_SECTIONS" src).Count` → `0`；`(rg -n "ban\(M: ModelView, shared: SharedView\)" src).Count` → `0`；`(rg -n ", ''\]" src/docgen/models/agents/render/sections.ts).Count` → `0`；14 份产物「节间恰好 1 个空行 / 文末恰好 1 个换行」（`\n\n## ` = 该席出节数−1、`\n\n\n` = 0、末尾 `\n` = 1）；哈希差异 `0` |
| B4 | section 有身份且旧扫描口径不假绿 | `node -e "import('./src/docgen/models/agents/render/section-ops.ts').then(m=>{const k=Object.keys(m.SECTION_OPS);const bad=k.filter(x=>Object.keys(m.SECTION_OPS[x]).some(y=>!['id','blocks'].includes(y)));console.log(k.length,bad.length)})"` → 首行 `11 0`；`(rg -n "const SECTION_SRC" scripts/common/checks/prose-scan.mjs)` → 首行含 `section-ops.ts`；`node -e "import('./scripts/common/checks/prose-scan.mjs').then(m=>console.log(m.PROSE_SECTIONS.length))"` → 首行 `11`；`node scripts/common/checks/prose-scan.mjs --check` → exit `0` 且分母 ≥ `1`；`(rg -l "export function isSentenceLiteral\|export const isSentenceLiteral" src/).Count` → `1`（C10：「成句」定义只一份实现）；哈希差异 `0` |
| B5 | 段序从代码搬到数据，条件全部前置 | `node -e "const s=require('./data/docgen/models/skeletons/agent/base.json');const w=s.sections.filter(x=>x.when).length;const c=s.sections.reduce((n,x)=>n+(x.when?.length??0),0);const r=s.sections.filter(x=>x.required).length;console.log(s.sections.length,w,c,r)"` → 首行 `11 9 11 1`（节数 / 带 `when` 节数 / 条件数 / `required` 数）；`(rg -n "TYPE_SECTIONS" src).Count` → `0`；`(rg -l "extends" data/docgen/models/skeletons/).Count` → `0`；哈希差异 `0` |
| B6 | 骨架十码可判且注入必红 | `node scripts/common/checks/check-operator-system.mjs` → 每个 `SKELETON_*` 均 `: 0`，末行 `gates 13/13`，exit `0`；注入未知节 `id` → `SKELETON_OP_UNKNOWN : 1`，exit `1`；`frontmatter` 加 `when` → `SKELETON_WHEN_ON_REQUIRED : 1`，exit `1`；`frontmatter` 加 `"description"` → `SKELETON_UNKNOWN_FIELD`，exit `2`；`(rg -l "export function parseSkeleton\|export const parseSkeleton" src/).Count` → `1`（C9） |
| B7 | 注册表无无主散文 | `(rg -n "reason: '" src/docgen/models/shared/operators.ts).Count` → `0`；`(rg -c "spec: '" src/docgen/models/shared/operators.ts)` → `12`；哈希差异 `0`；`npm run check:impact` → exit `0`（节点：批出口） |
| B8 | 技能职责与判据对齐 | `Test-Path skills/modeling-conventions/references/{decomposition,assembly,carriers}.md` → `True`；`(rg -n "具体拆解流程归各建模技能" skills/modeling-conventions).Count` → `0`；`(rg -n "新四码" skills/modeling-conventions).Count` → `0`；`(rg -n "60 条" skills/modeling-conventions/references/model-contract.md).Count` → `0`；`(rg -n "换席测试" skills/agent-modeling skills/rule-modeling).Count` → `0`；`npm run check:impact` → exit `0`（节点：批出口） |
| 收口 | 全局不破 | 由 plan 收口统一跑 L4（本条不重复命令） |

**人工判两项**（不进断门，但缺记录算交付不完整）：① 冷读 8 问 ≥7/8（谁看：独立 agent；看什么：只读卡面、不带仓库上下文）；② `NO_OPERATOR` 清单每条必须「清单条目 + 结论一句话」两半齐（谁看：本批建模评审人）。

## 4.1 check 使用点表（命令 / 节点 / 出处）

| 命令 | 节点 | 出处 |
|---|---|---|
| `node scripts/common/checks/check-semantic-types.mjs`，exit 0，首行 `TYPE_MISSING : 0` | B0 / B1 批出口 | PRD:463 |
| `node scripts/common/checks/check-operator-system.mjs`，exit 0，`SKELETON_*` 全 `: 0` | B6 批出口 / 提交 | PRD:411 |
| `node scripts/common/checks/prose-scan.mjs --check`，exit 0 | B4 批出口 | PRD:409 |
| `node scripts/common/checks/check-expressiveness.mjs --check`，exit 0 | B4 / B7 批出口 | PRD:409 |
| `node scripts/common/checks/check-contracts.mjs --carrier agent`，exit 0 | B0 批出口（契约卡一行） | PRD:153 |
| `node scripts/common/checks/check-model-prose.mjs`，exit 0 | B8 批出口 | PRD:371 |
| `node scripts/common/checks/check-single-source.mjs --carrier agent`，exit 0 | B1 批出口（产物未手改） | PRD:489 |
| `node --test src/docgen/models/agents/test/d-join-structure.test.ts`，exit 0 | B1 批出口（连接符不回潮） | PRD:484 |
| `node src/docgen/builders/cli.ts generate --kind agent` 后 `Get-FileHash` 快照比对，差异 0 | 每批出口 | PRD:468 |
| `npm run check`，exit 0（末行 `gates 13/13`） | 送审 / 交付 | MAP3 §3 |

> **全量理由**：本批改了门禁自身 `scripts/check-all.mjs` 与 `src/docgen` 多域，故送审 / 交付用 L4。

> **应有档**（只读，机推）：公式见唯一源（设计稿 §2），勿填写。

## 5 修订记录

| 编号 | 日期 | 级别 | 位置 | 原文问题 | 改法 | 复核判据 |
|---|---|---|---|---|---|---|
| 1 | 2026-12-10 | P1 | §2.2 C6、§3.2 ⑤ | PRD 写「契约卡加『语义类型』栏」，与 `scripts/common/checks/check-contracts.mjs:7` 的 `COLUMNS` 固定 6 栏（`['语义', '值域', '必填空值', '来源', '失败码', '正反例']`）冲突 | 「加栏」改「改行」：保留 `data/docgen/models/contracts/agent/duty.md:14` 那行位置，内容换成指向 `sem.ts` / `operators.ts` 的单一来源指针，不新增第 7 栏 | `node scripts/common/checks/check-contracts.mjs --carrier agent` → exit `0`；`(rg -n "渲染算子语义类型" data/docgen/models/contracts/agent/duty.md).Count` → `1`（行数不增） |
