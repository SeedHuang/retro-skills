# gate-record：算子乐高地基（operator-lego-foundation）

> plan = `docs/superpowers/plans/2026-12-10-operator-lego-foundation.md`
> spec = `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md`
> testcase = `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design-testcase.md`

| 批次 | 命令 | 期望 | 实际 | 结论 | 证据路径 |
|---|---|---|---|---|---|
| ① 前置 | `Test-Path docs/prd/20261209094559-operator-lego-foundation/index.md` | `True` | `True` | 过 | `docs/prd/20261209094559-operator-lego-foundation/index.md`（已定稿；批前基线 `a59c19c3`） |
| B0 语义类型面 | `node scripts/common/checks/check-semantic-types.mjs` | 首行 `TYPE_MISSING : 0`，exit 0 | 首行 `TYPE_MISSING : 0`；四码全 `: 0`；exit 0 | 过 | `scripts/common/checks/check-semantic-types.test.mjs`（8 条全 ok）+ `scripts/common/checks/check-semantic-types-gate.test.mjs`（2 条全 ok）；`npm run check:impact` 末行 `check 全部通过` |
| B1 列表节点身份 | `(rg -l '"op": "objectList"' data/docgen/models/agents/jsons --glob index.json).Count` | `11` | `11`（PowerShell 5 会把内层双引号剥掉致该写法恒 0，按 `rg -l objectList data/docgen/models/agents/jsons` 实测 11 个文件）；`choiceList` 同法 → `1`（`reviewer-audit`） | 过 | `src/docgen/models/agents/test/b1-list-migration.test.ts`（4 条全 ok）；`node scripts/common/checks/check-semantic-types.mjs` → `TYPE_MISSING : 0` / `AMBIGUOUS : 0`，exit 0；14 席哈希差异 0 |
| B2 歧义被证明 | `(rg -n "过程标准核对、轮际对账或交付审计" output/agents/reviewer-audit.md).Count` | `2` | `2` | 过 | `src/docgen/models/agents/test/b2-ambiguity-proof.test.ts`（3 条全 ok）；`docs/reports/2026-12-10-operator-lego-foundation/cold-read.md`（8 问） |
| B3 段形态统一 | `(rg -n "BLOCK_SECTIONS" src).Count` | `0` | `0`（无输出） | 过 | `src/docgen/models/agents/test/section-blocks.test.ts`（3 条全 ok）；14 席哈希差异 0 |
| B4 section 算子 | `node -e` 读 `SECTION_OPS` | 首行 `11 0` | `11 0` | 过 | `src/docgen/models/agents/render/test/section-ops.test.ts`（4 条全 ok）；`prose-scan --check` exit 0（`SECTION_PROSE=0`） |
| B5 骨架驱动段序 | `node -e` 读 `base.json` | 首行 `11 9 11 1` | `11 9 11 1` | 过 | `src/docgen/models/agents/test/base-skeleton.test.ts`（5 条全 ok）；`layout-from-skeleton.test.ts`（3 条全 ok）；14 席哈希差异 0 |
| B6 门 15 | `node scripts/common/checks/check-operator-system.mjs` | 十码全 `: 0`，末行 `gates 13/13`，exit 0 | 十码全 `: 0`；`skeleton-derived 0`；末行 `gates 13/13`；exit 0 | 过 | `scripts/common/checks/check-operator-system.test.mjs`（17 条全 ok）；七份负例副本各命中本码（`tmp/tc-lego/tc043…tc053`） |
| B7 注册表去散文 | `(rg -c "spec: '" src/docgen/models/shared/operators.ts)` | `12` | `12`（`reason: '` 计数 `0`） | 过 | `docs/reports/2026-12-10-operator-lego-foundation/spec-map.md`（12 条指针）；`src/docgen/models/shared/test/sem.test.ts`（TC-054/055） |
| B8 建模侧 | `Test-Path skills/modeling-conventions/references/assembly.md` | `True` | `True`（另有 `decomposition.md` / `carriers.md` 各 `True`） | 过 | 三份 references 落盘；`check-skill-refs` → `SKILL_REF_BROKEN : 0`；`npm run check:impact` 末行 `impact 通过（L3…）` |
| 收口 | `npm run check`（L4，全量理由见收口节） | exit 0 | 末行 `check 全部通过`；`# tests 1742` / `# fail 0`；exit 0（复核时点 `360ec30f`；收口时点 `ae6fee1e` 为 `# tests 1739`，审查修复 `0d2df958` 后复跑同绿） | 过 | 本文件 B0–B8 行；附录 A 认领 `cases 82 rows 82 missing 0 dup 0`；`npm run check:impact` 末行 `impact 通过（L3…）` |

> 全量理由：本批改了门禁自身 scripts/check-all.mjs 与 src/docgen 多域。

## 附录 A 补充复跑（复核时点）

> 起因：收口时只核了附录 A 的「TC → Task 映射闭合」，未逐条执行命令。复核时补跑派生骨架五条与结构类抽检，结果如下。
> 复跑 HEAD：`0d2df958` + 本表所列修复（`resolveSkeleton` 支持 `root`，见下）；命令均在仓库根执行。

| TC | 命令要点 | 实测 | 结论 |
|---|---|---|---|
| TC-048 | `check-operator-system --root tmp/tc-lego/tc048`（派生 `extends: 'NoSuch'`） | `SKELETON_EXTENDS_UNKNOWN : 1`，exit 1 | 过 |
| TC-049 | 同上 tc049（必填节 `required: false`） | `SKELETON_REQUIRED_REMOVED : 1`，exit 1 | 过 |
| TC-050 | 同上 tc050（两级派生各删同一节） | `SKELETON_REMOVE_UNKNOWN : 1`，exit 1 | 过 |
| TC-051 | 同上 tc051（`after: 'ghost'`） | `SKELETON_AFTER_UNKNOWN : 1`，exit 1 | 过 |
| TC-052 | 同上 tc052（`extends: 'X'` 自环） | `SKELETON_CYCLE : 1`，exit 1（未挂死） | 过 |
| TC-070 | `rg "fallback\\|回退\\|降级" sem.ts parse-skeleton.ts` | `0` 命中 | 过 |
| TC-071 | `rg -l '"op": "allOf"\\|"op": "anyOf"\\|"op": "oneOf"' …/jsons` | `0` 个文件 | 过 |
| TC-073 | `rg -c "^  triggerPhrases:" operators.ts` | `1` | 过 |
| TC-074 | `rg "dsl\\|orchestrat" src/docgen data/docgen` | `0` 命中 | 过 |
| TC-075 | `(Get-ChildItem data/docgen/models/skeletons -Recurse -Filter *.json).Count` | `1`（`agent/base.json`） | 过 |
| TC-076 | `rg "tone\\|emphasis\\|rhetoric\\|ellipsis" …` | `0` 命中 | 过 |
| TC-079 | `rg "jieba\\|nlp\\|sentiment\\|style-check" scripts src package.json` | `0` 命中 | 过 |
| TC-080 | `rg -c "writeFileSync" check-operator-system.mjs` | `0` | 过 |
| TC-072 | `git diff -U0 a59c19c3 -- operators.ts` 的 `-` 行数；`joinKids(ctx, '且'/'或')` 计数 | `-` 行 `42`（期望 `0`）；joinKids `2`（期望 `2`） | 计划缺陷（见下） |

**TC-072 说明**：该条的期望「`-` 行数 0」写于 plan 起草时，但后续 B0（新增 `argsIn`/`out`）、B1（`occasionBrief` 改句框、`composeOp` 增字段）、B7（12 处 `reason` → `spec` 逐行替换）都必然修改 `operators.ts` 的行，复跑 `-` 行为 `42`。这是**计划期望与后续任务自相矛盾**，不是代码缺陷；本批不据此判红，已在审查取证文件第 6 节留档。

**本次补充修复**：`resolveSkeleton(carrier, type, { root })` 之前不认 `--root`，门 15 在副本上 `resolveSkeleton` 永远读真件骨架目录，导致 TC-048–052 在副本上五码恒 `0`（实测 `skeleton-derived 1` 但 SKELETON 码全 0）。已加可选 `root` 并让门 15 传入；副本复跑五码各 `: 1`。
