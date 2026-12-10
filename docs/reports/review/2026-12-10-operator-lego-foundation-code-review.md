# 代码审查取证：3ca862ce..ae6fee1e（算子乐高地基 + check 账本）

> 审查范围：`3ca862ce408f2eb247be38ed068d14b6b895f809..ae6fee1e0620c369410df6601b94d5ee28d4192a`（40 commits / 124 文件）
> 修复提交：`0d2df958`（本文件记录的全部结论以该提交的 HEAD 为准）
> 审查方式：主评审逐文件读 diff + 两名独立校验员并行复核（2/2 一致才收录）
> 结论：4 项问题全部成立并已修复；修复后 `npm run check` 全绿

## 1 审查意图（推断）

两条并行的地基改造，共用同一原则：**可判据处必须可证明，不允许静默降级或巧合通过**。

1. check 运行账本与输入指纹：按日分片、`start/gate/skip/end` 四类行、`latest.json` 只收真跑完且带指纹的 end、超期分片按月归档、旧单文件迁移。
2. agent 卡片装配：段序从代码搬到 `skeletons/agent/base.json`，11 段统一为 `SECTION_OPS` 的 `Block[]`，新增语义类型检查器与门 15（十码）。

## 2 变更结构

```mermaid
flowchart LR
    A[check / check:impact] --> B[computeFps]
    B --> C[startCheckRun]
    C --> D[archive 超期分片]
    D --> E{门 + 测试段}
    E --> F[gate 行]
    E --> G[skip 行]
    E --> H[end 行]
    H --> I{真跑完且非 sub}
    I -->|是| J[latest.json]
    J --> K[findRun 同 fps+mode+同日复用]
    style B fill:#bbdefb,color:#0d47a1
    style J fill:#c8e6c9,color:#1a5e20
    style K fill:#fff3e0,color:#e65100
```

```mermaid
flowchart LR
    S[base.json 11 节 / 9 when] --> R[resolveSkeleton 合并 + 判环]
    R --> L[kind.layout]
    R --> W[whenOk 门控]
    O[SECTION_OPS 11 项] --> K[kind.sections]
    W --> K
    K --> ASM[assemble 空行/尾换行]
    ASM --> OUT[output/agents/*.md]
    style S fill:#f3e5f5,color:#7b1fa2
    style O fill:#f3e5f5,color:#7b1fa2
    style ASM fill:#c8e6c9,color:#1a5e20
```

## 3 问题与证据

| No. | 严重度 | 修复前位置与原文 | 问题 | 修复后位置 |
|---|---|---|---|---|
| 1 | major | `src/docgen/models/agents/render/parse-skeleton.ts:125` 原文 `out.splice(j + 1, 0, moved)` | `after` 重排先按删除前下标算出 `j`，删除被移动节后目标节下标左移一位；`j > i` 时插到 `j+1` 会越过目标节（`[A,B,C,D]` 把 A 移到 `after:'C'` 得 `[B,C,D,A]`，应为 `[B,C,A,D]`） | `parse-skeleton.ts:121-128`（`const target = j > i ? j - 1 : j`） |
| 2 | major | `scripts/common/checks/check-operator-system.mjs:171` 原文 `    const s = parseSkeleton(f)` | 门 15 第一轮把十码内错误计入 `codes`，第二轮在 try 之外重解析同一派生骨架 → 再次抛出 exit 2，`runGates` 抛穿到 `main` 的 catch，十码计数行不打印，与「十码逐条计数、红则 exit 1」契约冲突 | `check-operator-system.mjs:159-175`（结果存 `parsed` Map，第二轮不再重解析） |
| 3 | minor | `scripts/common/checks/check-semantic-types.mjs:159` 原文 `  const seats = opt.carrier === 'agent' ? readdirSync(join(opt.root, 'data/docgen/models/agents/jsons')).length : 1` | 分母把 `_shared.json` 也算一份模型；席位目录删光只留 `_shared.json` 时分母=1≠0，扫不到任何 `index.json` 仍 exit 0（判据失能假绿） | `check-semantic-types.mjs:158-165`（只数带 `index.json` 的目录） |
| 4 | minor | `scripts/common/tools/migrate-run-log.mjs:16` 原文 `const root = rootIdx >= 0 && argv[rootIdx + 1] ? resolve(argv[rootIdx + 1]) : REPO` | `--root` 缺值时静默回落仓根，随后对真实账本执行 `appendFileSync` 与 `renameSync` 改名，漏写参数即误操作真账本；同仓 `check-semantic-types` 对 `--root` 缺值是 exit 2，口径不一致 | `migrate-run-log.mjs:14-20`（缺值 exit 2） |

### 3.1 双人校验

| 问题 | 校验员 A | 校验员 B | 结论 |
|---|---|---|---|
| 1 after 下标错位 | 存在 / major | 存在 / major | 收录（2/2） |
| 2 门 15 二次解析抛穿 | 存在 / major | 存在 / major | 收录（2/2） |
| 3 分母计入 `_shared.json` | 存在 / minor | 存在 / minor | 收录（2/2） |
| 4 `--root` 缺值回落 | 存在 / minor | 存在 / minor | 收录（2/2） |

## 4 修复与验证

修复提交：`0d2df958`（7 文件，+55 / −9）。

新增用例三条（与修复同批提交）：

| 用例 | 文件 | 断言 |
|---|---|---|
| 派生骨架含十码内错误 | `scripts/common/checks/check-operator-system.test.mjs` | `SKELETON_VERSION : 1` 计数行 + exit 1 |
| 分母失能（只剩 `_shared.json`） | `scripts/common/checks/check-semantic-types.test.mjs` | exit 1 |
| `--root` 缺值 | `scripts/common/tools/migrate-run-log.test.mjs` | exit 2 且不动任何账本 |

取数命令与结果（取证时点 HEAD `0d2df958`）：

```powershell
node --test scripts/common/tools/migrate-run-log.test.mjs scripts/common/checks/check-semantic-types.test.mjs scripts/common/checks/check-operator-system.test.mjs src/docgen/models/agents/render/test/parse-skeleton.test.ts
# ℹ tests 43
# ℹ pass 43
# ℹ fail 0
```

```powershell
npm run check:impact
# impact 通过（L3：非测试段全跑 + 受影响测试 36 个测试文件；交付请以 npm run check 全量为准）
```

```powershell
npm run check
# check 全部通过
```

## 5 已核实并排除

| 候选问题 | 排除理由 |
|---|---|
| `fingerprint.mjs` 重命名只判 `code[0]`，可能漏 ` R` | 本机实测 `git status --porcelain -z` 对未暂存重命名输出 ` D` + `??`，不产生 ` R`；暂存重命名为 `R `（`code[0]` 已覆盖） |
| `check-runs-report` 的 `skip.rate` 与 `reuseHits.rate` 公式相同 | 表达冗余，非缺陷；两个字段名分别服务「跳过」与「复用命中」两种读法 |

## 6 复核补记（计划完成度复核时新增）

主评审第一轮只覆盖了 `parseSkeleton` 的解析面，漏了**合并面在副本上不可达**：

- 现象：附录 A 的 TC-048–052 用 `--root tmp/tc-lego/derived-*` 期望四码各 `: 1`；实测五个副本全部 `SKELETON_* : 0`（`skeleton-derived 1`，exit 1 由其他门造成）。
- 根因：`resolveSkeleton(carrier, type)` 的骨架目录由模块位置硬算（`SKELETON_DIR`），不读 `--root`；门 15 对副本里的派生文件调用时仍去读**真件** `data/docgen/models/skeletons/agent`，副本派生文件永远不会被合并。
- 修复：`resolveSkeleton` 增可选 `{ root }`（缺省仓根，`kind.ts` 调用面不变），`mergeOf` 按 `root` 定位；门 15 传 `{ root }`。
- 回归：新增 6 条用例（TC-048–052 五码 + `after` 排序 `j>i` 回归），`node --test src/docgen/models/agents/render/test/parse-skeleton.test.ts scripts/common/checks/check-operator-system.test.mjs` → `ℹ pass 34` / `ℹ fail 0`；副本复跑五码各 `: 1`、exit 1、成环不挂死（详见 `docs/reports/2026-12-10-operator-lego-foundation/gate-record.md` 的「附录 A 补充复跑」）。
- 另记：附录 TC-072 的「`-` 行数 0」与 B0/B1/B7 对 `operators.ts` 的改动自相矛盾（复跑为 `42`），录为计划缺陷，不据此判代码红。
