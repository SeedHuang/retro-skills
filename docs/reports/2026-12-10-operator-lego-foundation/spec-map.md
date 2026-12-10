# spec-map：注册表散文指针（B7）

> 12 处 `reason:` 改为 `spec:`，值只允许 `docs/...:§x` 形态（判据：`sem.test.ts` 的 TC-054 / TC-055）。
> 本表与改码同批提交；改动落在 `src/docgen/models/shared/operators.ts`。

| 算子 | 归属 | 原散文（`reason`） | 指针（`spec`） |
|---|---|---|---|
| `containsAny` | `equivalentTo` | agent/rule 组合层尚未覆盖旧渲染文案 | `docs/prd/20261209094559-operator-lego-foundation/index.md:§5.2` |
| `containsAny` | `jobSplit` | 解析允许/禁止清单、判冲突、给默认值三段（六参数，PRD P-5 E2） | `docs/prd/20261209094559-operator-lego-foundation/index.md:§3.2` |
| `fieldEmpty` | `equivalentTo` | 否定语义靠 not 组合层，agent 暂无 | `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§3.1` |
| `coversAll` | `jobSplit` | 取值集合 + 允许集合 + 参照记录，四参数拆为取集与判子集两步 | `docs/prd/20261209094559-operator-lego-foundation/index.md:§3.2` |
| `setSubset` | `equivalentTo` | 方向可互换，保留一份 | `docs/prd/20261209094559-operator-lego-foundation/index.md:§5.2` |
| `lineAbsent` | `equivalentTo` | 否定语义靠 not 组合层，agent 暂无 | `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§3.1` |
| `lineExists` | `jobSplit` | 摘句存在性 + 路径行号 + 摘句文本，四参数拆为存在性判定与取值 | `docs/prd/20261209094559-operator-lego-foundation/index.md:§3.2` |
| `fieldNeq` | `equivalentTo` | 否定语义靠 not 组合层，agent 暂无 | `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§3.1` |
| `fieldNotIn` | `equivalentTo` | 否定语义靠 not 组合层，agent 暂无 | `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§3.1` |
| `refExists` | `equivalentTo` | 判定实现与 lineExists 相同，仅渲染文案不同 | `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§2` |
| `dispatchReview` | `jobSplit` | 调度方 + 对象 + 视角，三参数拆为调度与取值两步 | `docs/prd/20261209094559-operator-lego-foundation/index.md:§3.2` |
| `workKind` | `equivalentTo` | 判定实现与 eq 相同，仅渲染文案不同 | `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§2` |
