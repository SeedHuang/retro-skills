# gate-record：算子乐高地基（operator-lego-foundation）

> plan = `docs/superpowers/plans/2026-12-10-operator-lego-foundation.md`
> spec = `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md`
> testcase = `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design-testcase.md`

| 批次 | 命令 | 期望 | 实际 | 结论 | 证据路径 |
|---|---|---|---|---|---|
| ① 前置 | `Test-Path docs/prd/20261209094559-operator-lego-foundation/index.md` | `True` | 待回填 | 待回填 | 待回填 |
| B0 语义类型面 | `node scripts/common/checks/check-semantic-types.mjs` | 首行 `TYPE_MISSING : 0`，exit 0 | 首行 `TYPE_MISSING : 0`；四码全 `: 0`；exit 0 | 过 | `scripts/common/checks/check-semantic-types.test.mjs`（8 条全 ok）+ `scripts/common/checks/check-semantic-types-gate.test.mjs`（2 条全 ok）；`npm run check:impact` 末行 `check 全部通过` |
| B1 列表节点身份 | `(rg -l '"op": "objectList"' data/docgen/models/agents/jsons --glob index.json).Count` | `11` | `11`（PowerShell 5 会把内层双引号剥掉致该写法恒 0，按 `rg -l objectList data/docgen/models/agents/jsons` 实测 11 个文件）；`choiceList` 同法 → `1`（`reviewer-audit`） | 过 | `src/docgen/models/agents/test/b1-list-migration.test.ts`（4 条全 ok）；`node scripts/common/checks/check-semantic-types.mjs` → `TYPE_MISSING : 0` / `AMBIGUOUS : 0`，exit 0；14 席哈希差异 0 |
| B2 歧义被证明 | `(rg -n "过程标准核对、轮际对账或交付审计" output/agents/reviewer-audit.md).Count` | `2` | 待回填 | 待回填 | 待回填 |
| B3 段形态统一 | `(rg -n "BLOCK_SECTIONS" src).Count` | `0` | `0`（无输出） | 过 | `src/docgen/models/agents/test/section-blocks.test.ts`（3 条全 ok）；14 席哈希差异 0 |
| B4 section 算子 | `node -e` 读 `SECTION_OPS` | 首行 `11 0` | `11 0` | 过 | `src/docgen/models/agents/render/test/section-ops.test.ts`（4 条全 ok）；`prose-scan --check` exit 0（`SECTION_PROSE=0`） |
| B5 骨架驱动段序 | `node -e` 读 `base.json` | 首行 `11 9 11 1` | `11 9 11 1` | 过 | `src/docgen/models/agents/test/base-skeleton.test.ts`（5 条全 ok）；`layout-from-skeleton.test.ts`（3 条全 ok）；14 席哈希差异 0 |
| B6 门 15 | `node scripts/common/checks/check-operator-system.mjs` | 十码全 `: 0`，末行 `gates 13/13`，exit 0 | 十码全 `: 0`；`skeleton-derived 0`；末行 `gates 13/13`；exit 0 | 过 | `scripts/common/checks/check-operator-system.test.mjs`（17 条全 ok）；七份负例副本各命中本码（`tmp/tc-lego/tc043…tc053`） |
| B7 注册表去散文 | `(rg -c "spec: '" src/docgen/models/shared/operators.ts)` | `12` | 待回填 | 待回填 | 待回填 |
| B8 建模侧 | `Test-Path skills/modeling-conventions/references/assembly.md` | `True` | 待回填 | 待回填 | 待回填 |
| 收口 | `npm run check`（L4，全量理由见收口节） | exit 0 | 待回填 | 待回填 | 待回填 |

> 全量理由：本批改了门禁自身 scripts/check-all.mjs 与 src/docgen 多域。
