# 审计清单：agent 卡 0 散文收口（T0–T6）

- 台账：`docs/devworkflows/20261204064716-agent-card-prose-elimination/gate-record.md`（下称「台账」）
- 待签 7 行：`gate-record.md:37`（③@T0）、`:38`（③@T1）、`:39`（③@T2）、`:41`（③@T3b）、`:42`（③@T4）、`:43`（③@T5）、`:44`（③@T6）
- `:40`（③@T3）结论为「停工（未签）」：当时 §11 三条上游签字缺失导致停工，已由 ③@T3b 复工覆盖，不在待签范围
- 快照时点：2026-12-04，HEAD `3af722d0`，工作树干净
- 本清单只服务签字，不改台账结论；发现不符 → 拒签并写明哪条不符

## 0 两类证据（先看这条，否则会误判）

| 类 | 含义 | 核法 |
|---|---|---|
| A 可重跑 | 现在跑命令仍得到同样输出 | 逐字比对；不符即拒签 |
| B 历史留痕 | 当时读数；状态已前移，重跑只会得终值 | 核「记录自洽 + 后续批覆盖」，不核当时数字 |

T0–T5 的中间读数属 B：终值是七码全 0，单批读数（如 `POLICY_PROSE=27`、`TEXT_PASSTHROUGH=279`）只有在把该批代码 revert 掉之后才会重现。台账 §11.4 是逐批终值表，B 类一律以它为准。

## 1 签前机器门（7 条全 PASS 才可签字）

一条命令跑完本节 + §2 的 A 类项：

```powershell
node docs/reports/evidence/2026-12-04-agent-card-prose-elimination/audit-check.mjs --full
```

逐项打 `[PASS]` / `[FAIL]` / `[SKIP]`，末行 `audit ok（n 项全过；SKIP m）`；任一 `FAIL` 退出 1，用法错 / `--root` 指错退出 2。`SKIP` 只出现在 `tmp/` 证据缺失时（对应 §3），不算通过。

| # | 命令 | 期望输出（实测） |
|---|---|---|
| 1 | `node scripts/dev-workflow/checks/check-gate-record.mjs` | `tasks 15 rows 97 bad 0` 与 `gate-record ok（tasks 15；R1/R2/R3/R6/R9 + 上限全过）` |
| 2 | `node scripts/check-all.mjs` | 末行 `check 全部通过` |
| 3 | `node scripts/common/checks/prose-scan.mjs --report` | 首行七码全 `=0`，且同段 `products=19 models=18 policyFiles=8 attribution=1329 textOps=8 treeNodes=576` |
| 4 | `node --test scripts/common/checks/prose-scan.test.mjs` | `ℹ pass 14` / `ℹ fail 0` |
| 5 | `node scripts/common/tools/coverage-matrix.mjs` | `legacy 段 0 格`、`unconsumed 0`；`permissions 0 18`、`ban 0 9`、`escalation 0 9`、`duty / must / conflict 0 18` |
| 6 | `npm run check:plans` | `[agent-card-prose-elimination] deps: cycle 0 dangling 0（nodes 7 / edges 0） => ok` |
| 7 | `git status --short` 与 `git log --oneline -1` | 空输出；`3af722d0 docs(ledger): T6 final verification and rollback drills` |

## 2 逐行核账

### 2.1 ③@T0（`:37`）扫描器与基线

| 项 | 命令 / 锚 | 期望 |
|---|---|---|
| A：七码可出数且退出 0 | `node scripts/common/checks/prose-scan.mjs --report; $LASTEXITCODE` | 首行七码全 0；退出码 `0` |
| A：单测 14 条 | `node --test scripts/common/checks/prose-scan.test.mjs` | `pass 14` / `fail 0` |
| A：产物零 diff | `git show --stat --format=%h ab215448` | 5 文件（`prose-scan.mjs`、`prose-scan.test.mjs`、`check-expressiveness.mjs`、`verify/writes.ts`、plan），无 `data/`、`output/` |
| B：基线读数 | 台账 §1 首行 | `POLICY_PROSE=27 TEXT_PASSTHROUGH=279 NO_CARRIER=23 DERIVABLE_FIELD=0 SECTION_PROSE=20 LEGACY_SECTION=81 DEAD_SECTION_TREE=9`，与 §11.4 T0 列一致 |

### 2.2 ③@T1（`:38`）政策层结构化

| 项 | 命令 / 锚 | 期望 |
|---|---|---|
| A：两句硬编码句归零 | `rg -n "本席未授任何命令\|兜底：凡" src/docgen/builders/agents/components/renderBoundary.ts` | 无输出（exit 1） |
| A：分母仍在 | `node scripts/common/checks/prose-scan.mjs --report` | 同段含 `facts=policy/definitions`、`policyFiles=8` |
| B：本批读数 | 台账 §6 | `POLICY_PROSE=4 TEXT_PASSTHROUGH=252`，与 §11.4 T1 列一致 |

### 2.3 ③@T2（`:39`）permissions / ban 迁移

| 项 | 命令 / 锚 | 期望 |
|---|---|---|
| A：两段全走树 | `node scripts/common/tools/coverage-matrix.mjs` | `permissions 0 18`、`ban 0 9`（legacy 0 / tree 18、9） |
| A：旧段函数退场 | `rg -n "renderAuthority\|renderBan" src` | 仅 1 处注释 `src/docgen/models/agents/test/boundary-source.test.ts:50`，无实现调用 |
| B：本批读数 | 台账 §7 | `TEXT_PASSTHROUGH=144 LEGACY_SECTION=54`，与 §11.4 T2 列一致 |

### 2.4 ③@T3b（`:41`）duty / conflict 迁移

| 项 | 命令 / 锚 | 期望 |
|---|---|---|
| A：两段全走树 | `node scripts/common/tools/coverage-matrix.mjs` | `duty 0 18`、`conflict 0 18` |
| A：本批零 diff | `node tmp/compare-hashes.mjs tmp/hashes/t3-before.json tmp/hashes/t3-after.json` | `same=19 changed=0 total=19` |
| B：本批读数 | 台账 §8 | `TEXT_PASSTHROUGH=36 LEGACY_SECTION=18 NO_CARRIER=23`，与 §11.4 T3 列一致 |

### 2.5 ③@T4（`:42`）must 迁移

| 项 | 命令 / 锚 | 期望 |
|---|---|---|
| A：本段全走树 | `node scripts/common/tools/coverage-matrix.mjs` | `must 0 18` |
| A：每条 globalRule 带 criterion | `node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');const g=s.globalRules;console.log(g.length+'/'+g.length, g.filter(x=>x.criterion).length+'/2')"` | `2/2 2/2` |
| B：本批读数 | 台账 §9 | `TEXT_PASSTHROUGH=0 LEGACY_SECTION=0 SECTION_PROSE=0 NO_CARRIER=0`，与 §11.4 T4 列一致 |
| B：唯一文本变化 | 台账 §9.4 | 「一定会」段少 1 个空行（`section gap:'none'`），其余逐字不变 |

### 2.6 ③@T5（`:43`）收口（切红 + 清理）

| 项 | 命令 / 锚 | 期望 |
|---|---|---|
| A：绿 | `node scripts/common/checks/prose-scan.mjs --check; $LASTEXITCODE` | 七码全 0；退出码 `0` |
| A：红（注入长句） | `node scripts/common/checks/prose-scan.mjs --check --facts tmp/facts-bad.json; $LASTEXITCODE` | `POLICY_PROSE=1`；退出码 `1` |
| A：合并入口阻断 | `node scripts/common/checks/check-expressiveness.mjs --check` | `ok（check）` 且七码全 0；退出码 `0` |
| A：`boundary.kind` 数据残留 | `rg -c '"kind": "(policy\|default)"' data/docgen/models/agents/jsons/*/index.json` | 0 条命中 |
| A：死树清零 | `node scripts/common/checks/prose-scan.mjs --report` | `DEAD_SECTION_TREE=0` |

### 2.7 ③@T6（`:44`）终验与回滚演练

| 项 | 命令 / 锚 | 期望 |
|---|---|---|
| A：无未声明 diff | `node tmp/compare-hashes.mjs tmp/hashes/t6-now.json tmp/hashes/t5-before.json` | `same=19 changed=0 total=19` |
| A：幂等 | 两次 `node scripts/common/checks/prose-scan.mjs --report` 各落一文件后比 `Get-FileHash` | 两文件哈希相等（`True`） |
| A：路径穿越 | `node scripts/common/checks/prose-scan.mjs --root ..\..; $LASTEXITCODE` | 首行 `prose-scan: --root 不得含路径穿越段（..\..）`；退出码 `2` |
| B：三批 revert | `tmp/t6-t0-out.txt`、`tmp/t6-t5c-out.txt`、`tmp/t6-t1b-out.txt` | 三份末行均 `check 全部通过`；均含 `baseline 19/19`；见台账 §11.2 |
| B：性能增量 | 台账 §11.3 | `scan_secs=0.19` / `check_secs=217.4` → 0.09% ≤ 10% |

## 3 不可复算项一览（拒签前先认这一栏）

| 项 | 为什么不能重跑 | 替代判据 |
|---|---|---|
| T0–T4 各批中间七码读数 | 终值已全 0，重跑只得终值 | 台账 §11.4 逐批表 + 各批小节读数自洽 |
| 三批 revert 演练 | 演练 clone（`D:\Seed\t6-t5`）已删除 | 三份日志末行 `check 全部通过` + `baseline 19/19`（台账 §11.2） |
| 产品哈希「T5 之后」 | `t5-after.json` 未落盘 | `t6-now.json` 即 T5 之后状态，与 `t5-before.json` 比得 `same=19` |
| `npm run check` 耗时 | 与机器负载相关 | 只看「≤10% 比例」与末行是否 `check 全部通过` |

## 4 签字动作（审计执行）

1. 台账 `:37`–`:44` 七行的「签字人」改为 `审计（2026-12-04）`（或审计席名），「结论」列由 `待签` 改 `通过`。
   - 申报人列现为「主 agent」；签字人写「主 agent」会触发 R2 自签判红，必须写审计。
2. 体积上限：台账当前 40,504 字节，硬限 40,960（余量 456 字节，`(Get-Item <台账>).Length` 可复算）。七行改字只动「签字人 / 结论」两列，量级远小于余量；若还要补长内容，先把证据外迁本目录。
3. 改完跑 `node scripts/dev-workflow/checks/check-gate-record.mjs`（须 `bad 0`）。
4. 再跑 `node scripts/check-all.mjs`（末行须 `check 全部通过`）。
5. 全过后，把 `docs/superpowers/plans/current.json` 中本计划的 `status` 改 `已完成`、删 `next`，再跑 `npm run check:plans`。
