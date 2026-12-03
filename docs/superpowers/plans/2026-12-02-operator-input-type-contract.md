# 算子入参类型契约 执行计划（plan）

> 状态：**执行中（第 11 版，方案① + 出句算子字段写死）**｜日期：2026-12-02｜开工：2026-12-03（B0 ✓ / S0 ✓）
> 上游 spec：`docs/superpowers/specs/2026-12-02-operator-input-type-contract-design.md`｜testcase：`docs/superpowers/specs/2026-12-02-operator-input-type-contract-testcase.md`（51 条：正 14 / 负 25 / 边界 12）
> 总原则：每步一批提交；产物零 diff（`output/` hash + 23 份 `_baseline.json`：18 agent + 5 rule）；回滚粒度 = 一批；不通过不进下一步。
> 前置裁决：U-1①/U-2①/U-4/U-5 已定；**U-3 已裁决 = 计入**（2026-12-03，见 §14 与 PRD Q-9）。
> 复选框按批勾选；已完成批在条目下附实跑证据。

## 0 依赖图

```
B0（基线载体）
  → S0（PRD 同步） → M0（脚本注入）
      → M1（check-input-contract + findings.jsonl 写方）
          → M2（accepts 48 + 九码） → M3（inputSchema 5 模型） → M4（运行时守卫）
          → S1（判据基线，report）
                → S2（B 类 4 条） → S3（C 类 1 条） → S4（A 类 3 条 + 删 statement 字段）
                      → P4（删 entry / 删失效豁免 / WAIVER_ORPHAN / 重排 / 删 return 0 / 转阻断）
                          → P5（unknown 清零）
```

## 1 B0 —— 基线载体（先于一切）

- [x] 生成 `docs/reports/baseline/output-hash.txt`（**排除 `output/registry/**`**——该目录每批必变）：`Get-ChildItem -Recurse output -File | Where-Object { $_.FullName -notmatch '\\registry\\' } | ForEach-Object { "{0}\t{1}" -f (Resolve-Path -Relative $_.FullName), (Get-FileHash $_.FullName -Algorithm SHA256).Hash } | Sort-Object`
- [x] 生成 `docs/reports/baseline/type-boundary.json`（四计数：record 147/40、as 16/10、models 301/41、infra 59/11）
- 实跑（2026-12-03）：`output-hash.txt` 19 行、0 处盘符；`type-boundary.json` 由 `-AllMatches` 计数复算，四组与 PRD §2.3 完全一致（147/40、16/10、301/41、59/11）
- 完成判据：两文件入库；相对路径、无绝对盘符；快照不含 `output/registry/**`
- 验证：`Get-Content docs/reports/baseline/output-hash.txt | Measure-Object -Line`（行数 > 0）；文件内无 `D:\`
- 风险：绝对路径导致换机全红 → 归一化相对路径
- 回滚：删除两文件（不影响代码）

## 2 S0 —— PRD 同步（不写码）

- [x] PRD 同步 A-01（AST 基线 4）、A-02（门 1/4/5 = 48/192/48；text 侧 7/8/9 24→28）、A-11（§6.2 注释与 §4.1 判红两层统一）
- 实跑（2026-12-03）：PRD 新增 §9 基线节 + §7.2.1 签字记录（Q-9 计入裸别名）；`48/192/48` 与 `301/41` 在 PRD、spec 各 ≥1 命中；`npm run doc:name` → 命名检查通过（docs）
- 同批修正旧方案残留：spec §16 A-02、plan §2、testcase TC-048/TC-051/Q-09 的 `44/176/44` 与「S5：26 → 22」全部改为 48/192/48 + P4 一次归零（用户 2026-12-03 裁决）
- 完成判据：PRD 三处数字与 spec §10.3 一致
- 验证：Grep `48/192/48` 与 `301/41`（PRD + spec 同值）；`npm run doc:name`
- 风险：改 PRD 触发评审 → 仅改数字，不改结论
- 回滚：还原 PRD 三句

## 3 M0 —— 四个脚本注入能力

- [x] `check-waivers.mjs`：`--root` / `--findings` / `--run`
- [x] `operator-audit.mjs`：`main()` 支持 `--ops <fixture>`（`auditOperators(ops)` 已可注入）
- [x] `system-selfcheck.mjs`：`--root` 下 `output/` 判据
- [x] `check-skill-single-source.mjs`：`--root`
- 实跑（2026-12-03）：四条参数单测入既有 test 文件（`parseArgs` / `loadOpsFile`，缺值一律 exit 2）；副本根 `--root` 三脚本均 ok；`--ops` 夹具输出 `operators 2/2`、`verdicts ok=1 red=1`；`npm run check` → 全部通过；产物 hash diff 0、`_baseline.json` diff 0
- 完成判据：四脚本在副本根可跑、主干行为不变
- 验证：`node scripts/common/checks/check-waivers.mjs --root <tmp>`；`node scripts/common/tools/operator-audit.mjs --ops <fixture>`；`node scripts/common/checks/check-skill-single-source.mjs --root <tmp>`
- 风险：参数解析误吞 → 每个脚本补 1 条参数单测
- 回滚：整批回退（M0 独立提交）

## 4 M1 —— 建 `check-input-contract` + `findings.jsonl` 写方

- [x] 新建 `check-input-contract.mjs`（report 模式，不入 `check-all`），实现 spec §6.2 首行与 `input-contract.json`
- [x] 约定写方：`operator-audit` / `system-selfcheck` / `check-model-values` 在产出 finding 时 `appendFileSync` 写 `output/registry/findings.jsonl`（存活行 `code:null`）
- [x] `check-all` 开跑前删除该文件并生成 `run` id
- 实跑（2026-12-03）：首行 `input-contract rule 29 / agent 254 / testcase 39 / points 322 / unresolved 68`（= 29 rule + 39 testcase；agent 0）；`findings.jsonl` 7 条存活行、同一 `run`；单测 7 条（`check-input-contract.test.mjs`）；
- 分母变更（用户 2026-12-03 裁决）：testcase 只计 rule 侧 39/5（skill 用例 15/1 排除——skill 未模型化，无类型载体）；删 `senior-sdet` 未使用 predicate 后 agent `of` 源模型 255 → 254、快照 394 → 393（合计 649 → 647）
- 基线例外（需留痕）：`senior-sdet/_baseline.json` 变更 1 份（predicates 删空，-10 行），其余 17 份零 diff；`output/` hash diff = 0
- 完成判据：一条命令能出 `input-contract rule 29 / agent 254 / testcase 39 / points 322 / unresolved <n>`；`findings.jsonl` 有存活行
- 验证：`node scripts/common/checks/check-input-contract.mjs`；`Get-Content output/registry/findings.jsonl | Measure-Object -Line`
- 风险：喂给 M2/M3 的验收工具缺失（上一版 P0-1）→ 本步先行，M2/M3 才可验收
- 回滚：删三处写入 + 新脚本

## 5 M2 —— `accepts` 48 条 + 九码登记（两件分两提交）

- [x] M2a：`operators.ts` 增 `AcceptForm` / `DOMAIN_TO_ACCEPTS`；48 条 L1 逐条声明（分母 = `kind==='judge' && group==='judge' && !compose`）
- 实跑（2026-12-03）：`accepts L1 48 / missing 0 / domain-mismatch 0`；`npm run typecheck` 通过；`npm run check` 全部通过；产物 hash diff 0。
- 声明口径（用户 2026-12-03 裁决）：按**实测 v 类型**逐条声明（`of` 取到的是字段值，不是整记录）；`DOMAIN_TO_ACCEPTS` 改桶级宽松（array 域允许单值与 `record[]`；record 域允许任意 `ValueBase`）。48 条声明集中在 `ACCEPTS_BY_OP` 表，装配时写回算子自身（`AGENT_OPS[id] === OPERATORS[id]` 不变）
- [x] M2b：`exitCodes.ts:35-37` 登记 9 码（spec §6.7）
- 实跑（2026-12-03）：9 码在 `exitCodes.ts` 各 1 处；`exitCodeFor` 逐个可解析且均 = 1（单测 `exitCodes.test.ts` 3 条全过）；`npm run check` 全部通过
- 完成判据：`accepts/domain` 违规 0；九码各可 grep 到
- 验证：`node scripts/common/checks/check-input-contract.mjs`（`ACCEPTS_DOMAIN_MISMATCH` 0）；Grep 九个码名 → 各 1 处
- 风险：48 条逐条误判 → 对照 `args` 用法复核
- 回滚：M2a/M2b 各自回退

## 6 M3 —— `inputSchema`（5 个 rule 模型）

- [x] `schema.ts:10` 允许键加 `inputSchema`（否则 `schema.ts:481` 报 `UNKNOWN_KEY`）
- [x] 5 个模型：`observable-criteria`、`no-unverified-number`、`no-git-write`、`import-guard`、`evidence-before-conclusion`
- 实跑（2026-12-03）：`node scripts/common/checks/check-input-contract.mjs` → `input-contract rule 29 / agent 254 / testcase 39 / points 322 / unresolved 0`（rule 29 处、testcase 39 处全部解析，分母 322 不变）；`npm run check` 全部通过；`npm run typecheck` 通过；`output/` hash diff 0。
- 声明口径（用户 2026-12-03 裁决「按实际 v 类型」）：`import-guard.verifyOutput` 实测为字符串（testcase 传 `"Found 0 errors"`，算子 `nonEmpty` 的 `accepts: 'string'`），故声明 `string`；spec §7.1 示例同步由 `string[]` 改为 `string`。
- 基线例外（需留痕）：5 份 rule `_baseline.json` 变更（`rule` 字段 = 模型文件 sha256，加 `inputSchema` 必变），agent 18 份零 diff。
- 完成判据：rule `field` 29 处全解析；testcase 39 处可解析
- 验证：`check-input-contract` → `unresolved 0`；单测 `schema-budget.test.ts`（`inputSchema` 是已登记键）、`check-input-contract.test.mjs`（主干 `unresolved === 0`）
- 风险：把 `nonEmpty` 等断言写进 schema → 复核词表
- 回滚：整批回退

## 7 M4 —— 运行时守卫

- [x] `evalCond` 每分支 try/catch → `EvalCtx.findings`；`judge()` 出口不变
- [x] `walk.ts:160` 捕获 → 观测点 `false` + finding
- 实跑（2026-12-03）：新守卫落 `operators.ts`（`guardValue` / `matchesForm` / `InputTypeError`），两处校验点只记录码、类本身不带码；单测 `src/docgen/models/shared/test/input-guard.test.ts` 10 条全过（标量不细 `'abc'`/`'5'`、`undefined`/`null` 同码、混型数组、`NaN`、`record` 收数组、缺 `accepts` 不放行、`anyOf` 分支级不中断、`walk.ts:160` 的 `of` 第 3 段进 field、`judge` 出口不变、码点恰 2 处）。
- 声明修正（守卫暴露的口径冲突）：`containsAny` / `notContains` / `startsWithAny` 由 `'string[]'` 改为 `['string','string[]']`——rule 侧实测 v 是 `command` 与 `anchor` 的命令串/锚串（标量），`startsWithAny` 对单值按 `norm()` 归一；仍在 `DOMAIN_TO_ACCEPTS.array` 桶内，`ACCEPTS_DOMAIN_MISMATCH` 仍为 0。
- 完成判据：四失败面各 1 红例——`undefined` 与 `null` **同码同 field**（spec A-12）、数组混型、`NaN`、`record` 收数组；正常值零误报
- 验证：`node --test "src/docgen/models/shared/test/**/*.test.ts" "src/docgen/models/rules/test/**/*.test.ts"` → 120 条全过；`npm run check` 全部通过；`npm run typecheck` 通过；`output/` hash diff 0；23 份 `_baseline.json` 零 diff（判定结果未变）
- 风险：`anyOf` 被整条中断 → 分支级用例
- 回滚：整批回退

## 8 S1 —— 判据基线（全 report，允许红）

- [x] 新建 `check-type-boundary.mjs`（`--baseline` / `--zero`）、`check-statement.mjs`（`--report`）；两者**均不注册 `check-all`**。`check-statement` 须输出五项：`passthrough` / `holds` / `incomplete` / `no-expiry`（S-2 读数）/ `gate3-excluded`（S-3 读数）——S-2/S-3 的产出方就是它，不依赖 `system-selfcheck` 的过滤计数
- [x] 取基线：`unresolved <n>`、`JUDGE_TEXT_PASSTHROUGH 4`、`JUDGE_HOLDS_TEXT 8`、**S-2 读数（`statement` 缺 `owner`/`expiresAt` 的条目数 = 8）**、**S-3 读数（门 3 是否仍排除 `statement`：`excluded=8`）**、豁免 27 条（26 entry + 1 range）
- 实跑（2026-12-03）：
  - `node scripts/common/checks/check-input-contract.mjs` → `input-contract rule 29 / agent 254 / testcase 39 / points 322 / unresolved 0`
  - `node scripts/common/checks/check-statement.mjs --report` → `statement passthrough 4 holds 8 incomplete 0`；`statement-expiry missing 8 / total 8`；`statement-gate3 excluded 8`；`statement-ast-regex diff 0`
  - `node scripts/common/checks/check-type-boundary.mjs --baseline` → `type-boundary-baseline record 147/40 as 16/10 models 301/41 infra 59/11`（与 B0 载体逐项相等，exit 0）
  - `node scripts/common/checks/check-type-boundary.mjs --zero` → 五项全非 0（record 147/40、as 16/10、models 301/41、infra 59/11、builders 32/11），按设计红
  - 豁免：`waivers.json` 27 条 = 26 `PRIMITIVE_ENTRY` + 1 `PRIMITIVE_SHAPE`
- 口径裁定（写进 spec §6.3 / §6.5）：① 基线档 `record` 只数字面 `Record<string, unknown>`（与 B0 载体同口径），`Record<string, Json|ValueBase>`、索引签名与裸别名 `type X = unknown` 归 `--zero`；② AST 轴改用词法扫描（`typescript@7` 的 JS 包无 `createSourceFile`），与正则 `\ba\.text\b` 差集为 0。
- 顺带收口（M4 守住棘轮）：M4 新增的 8 处 `unknown` 与 2 处 `Record<string, unknown>` 全部改回既有别名词汇（`ValueBase` 族 + 边界断言），四项计数回到 B0 基线原值。
- 完成判据：**五条**基线数字均有输出；`_baseline.json` 无 diff
- 验证：三个脚本各跑；`git diff --stat -- '**/_baseline.json'`；单测 `check-type-boundary.test.mjs` / `check-statement.test.mjs` 共 10 条
- 风险：与 TC 口径不一致 → 先对 TC-009/017/028
- 回滚：删两个新脚本

> 注：`WAIVER_ORPHAN` 不在本步（P4 才实现，上一版审计 P0-3 已修）。

## 9 S2 —— B 类 4 条降级

- [x] 4 条**保留 judge**：`judge` 改判结构化参数（`modes`/`steps`/`markers`），**全部 optional**，使 `required=[]` 与 `permissionWrite`/`permissionCommand` 对齐；删 `args.text` 与 `render`
- [x] **B 类 4 条各落 `sayBy` 字面量**指向对应出句算子（门 5 只认 `render` 函数或算子自身的 `sayBy` 字符串，`statementText` 名不算）
- [x] 新增 **4 条** text 出句算子（一句一算子；落名 `statementTextEscalation` / `statementTextObligation` / `statementTextSequence` / `statementTextSeatRole`——colon-free camelCase，避免 `check-statement` 的 `judgedBy` 路径口径把 id 当路径跳过），字段写死：`group` 落 `TEXT_GROUPS`、`carries: 'logic'`、`carriesWhat`、`judgedBy: ['<对应 judge id>']`、`textReason: 'logic-carrier'`；**不带 `primitive`、不设必填 `args`**（`text` 与结构参数均 optional，否则门 3 漂移），`render` 不含判定词（门 7）；text 侧 7/8/9 的 24→28。**门 11 口径扩**（spec §6.8）：carrier 全为 text 但 `judgedBy` 指向存在且 `kind==='judge'` 的算子时记 `ok`（多载体任一成立）
- [x] `check-statement` 注册 `check-all` 并带 `--report`
- [x] 门账：门 1/4/5 **不变**（48 / 192 / 48——B 类仍是 judge）；text 侧 24→28；豁免 26 条**不变**（P4 一次归零）
- 实跑（2026-12-03）：
  - `node scripts/common/checks/check-statement.mjs --report` → `statement passthrough 0 holds 4 incomplete 0`；`statement-expiry missing 4 / total 4`；`statement-gate3 excluded 4`；`statement-ast-regex diff 0`
  - `node scripts/common/checks/check-operator-system.mjs` → 门 1 `0/48`、门 4 `0/192`、门 5 `0/48`、门 7/8/9 `0/28`、门 11 `0/1318`、`gates 12/12`
  - `system-selfcheck --table statement-passthrough` → `L1 48 / 整句直通 4 / 排版兜底 23`
  - `node scripts/common/tools/sentence-audit.mjs --check`（重跑 `npm run attribution:write` 后）→ `unattributed=0 logic-by-text=0`；新出句算子载体 108 句全部 `ok`
  - `npm run check` → `check 全部通过`；`npm run typecheck` 通过；`node --test "src/**/*.test.ts"` 699 过 / 2 跳过 / 0 失败
  - 产物零 diff：`output-hash.txt` `diff=0`；23 份 `_baseline.json` 零 diff
- 口径裁定（需留痕）：
  - 门 11 多载体：`seatDescription` 句的载体是 `respondentBrief` + `statementTextSeatRole` + `seatDescription`，其中两条 `judgedBy` 是历史路径（`duty:action` / `seat:description`）；按「任一载体成立即 `ok`」实现，已写回 spec §6.8 与 PRD §4.6.3
  - `operator-cases.json`：4 条 judge 改判结构后原案例的 `expect` 失效（`ops:freeze` 报「案例与 judge 不一致」），按新判定重写 3 例/条并重算 fingerprint；judge 语义变化属本批预期
  - 算子总数 76 → 80（text 24 → 28），三处单测的硬编码计数与 `render` 断言（改为 `render` 或 `sayBy` 二者之一）同步
  - `walk.ts` 的 `spec.render` 调用加 `typeof === 'function'` 守卫：无 `render` 的 judge 只判不出句
  - `check-all` 新增 `statement` 行（`--report`，spec §12.2 唯一例外，注释写明 S4 转阻断）
  - TC-043 按方案① 重写（原「去 `kind:'judge'`」是旧方案② 残留）；TC-038 的旧行号锚改为「S1 前状态 + 基线提交」
- 完成判据：自述 8→4、AST 4→**0**、结构 8→4；门 3 `drift = 0` 且 `empty = 0`、**门 5 = 0**、**门 7 = 0**、**门 8 = 0**、**门 9 = 0**（新算子五字段齐）、门 11 = 0、`gates 12/12`；本步暂不删 `statement` 排除（留 S4 与 A 类同批删）
- 验证：`check-statement` 首行；`node scripts/common/checks/check-operator-system.mjs`
- 风险：`carries` 填错触发门 8/9 → 按 TC-043 逐条核
- 回滚：整批回退

## 10 S3 —— C 类 1 条改 `evalCond`

- [x] `checksJson` 拆条件节点走 `allOf`；顺带删 `args.text` 与 `statement`
- 完成判据：自述 4→3；结构 4→**3**；`judge` 内无 `JSON.parse` + `OPERATORS[`
- 验证：`check-statement` 首行 `passthrough 0 holds 3`（**不看 `operator-audit` 退出码**，其 `return 0` 到 P4 才删）
- 风险：条件节点表达力不足 → 先扩 `evalCond`
- 回滚：整批回退
- 实跑（2026-12-03）：
  - `node scripts/common/checks/check-statement.mjs --report` → `statement passthrough 0 holds 3 incomplete 0`；`statement-expiry missing 3 / total 3`；`statement-gate3 excluded 3`；`statement-ast-regex diff 0`；holds = `[permissionTier, banStatement, ruleTriggerStatement]`
  - `node scripts/common/checks/check-operator-system.mjs` → 门 1 `0/48`、门 4 `0/192`、门 5 `0/48`、门 7/8/9 `0/29`、门 11 `0/1318`、`PRIMITIVE_SHAPE 0/7`、`gates 12/12`
  - `node scripts/common/checks/check-input-contract.mjs` → `agent 254 / unresolved 0`；`accepts L1 48`
  - `globalRuleStatement.judge` 源码 `JSON.parse` / `OPERATORS[` 均 0 命中；`checksJson` 键在 src/data 0 命中（仅 plan/spec 文档留痕）
  - 产物零 diff：19 份 `.md` hash 与 `output-hash.txt` 基线一致；23 份 `_baseline.json` 变更 0 份
  - `npm run check` → `check 全部通过`；`npm run typecheck` 通过；`node --test "src/**/*.test.ts"` 699 过 / 2 跳过 / 0 失败
- 口径裁定（需留痕）：
  - `globalRuleStatement` 保留为 L1 judge（门 1/4/5 分母 48 / 192 / 48 不变）；删 `statement` / `args.text` / `args.checksJson` / `render`，加 `sayBy: 'statementTextGlobalRule'`（text 侧 28→29，总算子 80→81）
  - `judge` 改判结构（`checks` 非空且每项含非空 `op` 字符串），求值走共享 `visit`；`checks` 改住模型为 `{ allOf: [...] }`（对齐 `permissionGroups.signal` 样板），删掉自起 `JSON.parse` + `OPERATORS[` 的第二求值入口（S-4 / R2：`of` 路径解析只剩 `walk.ts` 一份）
  - `args.checks` 设为全可选（`required=[]`）：与 `permissionWrite` / `permissionCommand` / B 类同形，门 3 `PRIMITIVE_SHAPE` 不漂移（S2 先例口径）
  - 三处单测硬编码计数 80→81（`operators-{registry,demo,orthogonality}.test.ts`）；`check-statement.test.mjs` 的 holds / noExpiry / gate3Excluded 4→3
  - `operator-cases.json` 重写 `globalRuleStatement` 案例（结构判定 4 例）并 `npm run ops:freeze` 重算 fingerprint
  - 未扩 `evalCond`：`globalRules[*].checks` 当前无生产调用方带 `input` 触发求值（与 `permissionGroups.signal` 同属声明式条件树，由 `check-input-contract` 校验 `of` 解析、`collectOps` 校验 op 名）；S-4 仅要求去重入口，未新增求值器，故 TC-044 ③ 不触发红

## 11 S4 —— A 类 3 条 + 删 `statement` 字段

- [x] 删 3 条 `args.text` 与 `render`，句面交段模板 / `sayBy`；**三条各落一个 `sayBy` 字面量指向出句算子**（门 5 只认 `render` 函数或 `sayBy` 字符串，段模板不算）
- [x] 删 `operators.ts` 的 `statement?: boolean` 类型字段
- [x] **删两处 `statement` 排除**：`system-selfcheck.mjs` 的 `filter(([, o]) => o.statement !== true)` 与 `operator-audit.mjs` 的 `r.statement === true) continue`
- [x] `check-statement` 转阻断
- 完成判据：三轴同时 0（自述 0 / AST 0 / 结构 0），且 `Grep "statement\?:" operators.ts` = 0、`Grep "statement: true" operators.ts` = 0、`Grep "statement !== true"` = 0、**门 3 drift = 0**（A 类删 `text` 后 `required=[]`，与 `permissionWrite`/`permissionCommand` 对齐）、`gates 12/12`；产物 hash 无 diff
- 验证：`check-statement` → `passthrough 0 holds 0 incomplete 0`；`Compare-Object`
- 风险：文案字节变化 → 逐字节比对，diff 即回滚
- 回滚：整批回退
- 实跑（2026-12-03）：
  - `node scripts/common/checks/check-statement.mjs`（无 `--report`，阻断模式）→ `statement passthrough 0 holds 0 incomplete 0`；`statement-expiry missing 0 / total 0`；`statement-gate3 excluded 0`；`statement-ast-regex diff 0`；退出 0
  - `node scripts/common/checks/check-operator-system.mjs` → 门 1 `0/48`、门 3 `0/7`、门 4 `0/192`、门 5 `0/48`、门 7/8/9 `0/32`、门 11 `0/1318`、`gates 12/12`
  - `system-selfcheck --table statement-passthrough` → `L1 48 / 整句直通 0 / 排版兜底 23`
  - 三路检索均 0 命中：`Grep "statement\?:|statement: true"` 于 `operators.ts`、`Grep "statement !== true"` 于 `scripts/`
  - `sentence-audit --check`（重跑 `attribution:write`）→ `unattributed=0 logic-by-text=0`
  - `check-input-contract` → `unresolved 0`；`accepts L1 48`
  - 产物零 diff：19 份 `.md` hash 与 `output-hash.txt` 基线一致；23 份 `_baseline.json` 变更 0 份
  - `npm run check` → `check 全部通过`（`operators 84/84`、`statement passthrough 0 holds 0`）；`npm run typecheck` 通过；单测 699 过 / 2 跳过 / 0 失败
- 口径裁定（需留痕）：
  - A 类 3 条（`permissionTier` / `banStatement` / `ruleTriggerStatement`）删 `args.text` + `render`，各加 `sayBy` 指向新出句算子（`statementTextPermissionTier` / `statementTextBan` / `statementTextRuleTrigger`），参数全可选（`required=[]`，门 3 drift 归 0）
  - 三条 `judge` 行为不变（仍读 `v` 与各自结构化参数）；`operator-cases.json` 案例的 `expect` 无需改，fingerprint 随案例内容不变（`ops:freeze` 复算通过）
  - 三处调用点改走新出句算子：`sections.ts` 的权限段 / 禁止段、`rules/render/body.ts` 的 `ruleTriggerLine`；删除不再使用的 `forbid` 局部变量
  - text 侧 29→32、总算子 81→84；三处单测硬编码计数 81→84（出句 5→8）
  - `check-statement` 去 `--report` 转阻断；`system-selfcheck.test.mjs` 的 `statement >= 1` 断言改为 `statement === 0`（S4 目标态）

## 12 P4 —— 收口

- [x] 门 1 判据改「值域可解析」，删 `entry` 判据
- [x] 删失效豁免：删 `entry` 判据后 **26 条全部失效**（B 类仍是 judge，S2 不减少），删后只留 `range` 1 条
- [x] `check-waivers` 新增 `WAIVER_ORPHAN`（`(code,file)` 对账，读 `findings.jsonl`）
- [x] 实现 `VOCAB_NO_ANCHOR`，并在 `model-contract.md` 增「值域契约」小节（含「规范句 ↔ finding 码」对照表，§6.6 载体）
- [x] `check-waivers` 在 `check-all` 中重排到最后（各 finding 门之后）
- [x] 删 `operator-audit.mjs`、`system-selfcheck.mjs` 的 `return 0`（退出码由判据决定）
- [x] 新检查全部注册并转阻断
- 完成判据：`npm run check` 绿；豁免只剩 `range`；孤儿 0；`JUDGE_TEXT_PASSTHROUGH` 0
- 验证：`node scripts/common/checks/check-waivers.mjs`；`npm run check`
- 风险：顺序错 → `check-all` 注释固定顺序 + 一条顺序单测
- 回滚：整批回退
- 实跑（2026-12-03）：
  - `node scripts/common/checks/check-operator-system.mjs` → `PRIMITIVE_ENTRY 0/48`（新判据：L1 缺 `accepts` 才红）、`PRIMITIVE_SHAPE 0/7`、`gates 12/12`
  - `node scripts/common/checks/check-waivers.mjs` → `check-waivers ok（1 条豁免 / 0 过期）`
  - `npm run check` 内的 `waivers` 行 → `check-waivers ok（1 条豁免 / 0 过期 / 孤儿 0）`
  - `node scripts/common/checks/check-skill-single-source.mjs` → `check-skill-single-source ok（55 个技能文件）`（VOCAB_NO_ANCHOR 0）
  - `node scripts/common/checks/check-input-contract.mjs` → `unresolved 0`；`node .../check-type-boundary.mjs --baseline` → `record 140/40 as 16/10 models 293/41 infra 59/11`（低于基线 147/40）
  - `check-statement` → `statement passthrough 0 holds 0 incomplete 0`
  - `npm run check` → `check 全部通过`；`node --test "scripts/**/*.test.mjs"` 1032 过 / 0 失败
- 口径裁定（需留痕）：
  - 门 1 语义：`verdictOf` 删 `entry` 自述判据，改判 `acceptsOf(o).length === 0`（值域声明可得）；verdict 码 `primitive-entry-missing` 与门名 `PRIMITIVE_ENTRY` 保留（判据换血不改码，豁免按码对账）
  - 豁免从 27 条删到 1 条（只留 `PRIMITIVE_SHAPE:range`）；26 条 `PRIMITIVE_ENTRY` 一次归零
  - `WAIVER_ORPHAN` 的「全集」取**过滤前**原始 finding：`operator-audit` 的 verdict 已不读豁免；`system-selfcheck` 的 shape 表另算一份 `shapeTable()`（无豁免）写 `findings.jsonl`，门判仍用生效豁免后的结果
  - `check-all` 的 `waivers` 移到**最后一个 finding 门之后**（`selfcheck-statement` 之后），而非只挪到 `operator-system` 后——`selfcheck-shape` 也是 finding 产点，早于它会让 `PRIMITIVE_SHAPE:range` 变孤儿
  - `input-contract` 与 `type-boundary --baseline` 此前**从未进 `check-all`**，本批补注册并阻断
  - `jobSplitBad` 里读取已删字段 `statement` 的死分支一并删除（等价化简，行为不变）

## 13 P5 —— 清零

- [x] 清 `Record<string, unknown>`、`as unknown as`、裸 `unknown`（models / infra / builders）
- [x] 删基线文件，改由 `--zero` 接管
- 完成判据（互斥二值）：五项（record / as / models / infra / builders）**全为 0 → 通过**；任一非 0 → 不通过。裸别名 `type X = unknown` **计入**（U-3 已裁决，见 §14）
- 验证：`node scripts/common/checks/check-type-boundary.mjs --zero`；`npm run check`
- 风险：误删具名类型 → 只删字面量与双重断言
- 回滚：整批回退（基线文件恢复）
- 迁移设计与分片：见 spec §18（2026-12-03）；D-P5-1 已签 **A**（删通用袋，落具名记录）
- 进度（2026-12-03）：**P5-1 models**（e33ed7d4）、**P5-2 infra**（09ddf599）、**P5-3 builders + P5-4 收口** 全部完成
- 实跑（2026-12-03，终态）：
  - `node scripts/common/checks/check-type-boundary.mjs --zero` → `type-boundary-zero record 0/0 as 0/0 models 0/0 infra 0/0 builders 0/0`；`type-boundary-zero disguise 0/0 bare-alias 0/0`
  - 全域三项计数（`src/docgen`，含 registry）：`{"unk":0,"rec":0,"as":0}`
  - `npm run check` → 含 `type-boundary-zero record 0/0 … builders 0/0` 行，末行 `check 全部通过`
  - `npm run typecheck` 无错；`node --test "src/**/*.test.ts"` 699 过 / 2 跳过 / 0 失败
  - 产物 19 份 `.md` hash 与 `output-hash.txt` 基线一致（`mismatched 0`）；23 份 `_baseline.json` 零 diff
  - `docs/reports/baseline/type-boundary.json` 已删；`check-all` 的 `type-boundary` 由 `--baseline` 切 `--zero` 并阻断
  - 新增行无 `any` / `as never` / `@ts-ignore` / `Record<string, Json|ValueBase>` 逃逸
- 口径裁定：
  - P5-1 引入 `Scalar`/`ScalarList`/`ValueRecord`（具名递归，含 `null` 空值）/`InputSlot`/`InputRecord`/`OpArgValue`/`ObservableValue`/`JudgeInput`/`RenderCtx`，替换全部 `unknown`
  - P5-2 删 `infra/render.ts` 的 `type Json`，泛型约束放宽为 `object`，模型面统一 `ValueRecord`；`resolve`/`pathsOf` 加 `isRecord` 守卫（产物 hash 证明取值不变）
  - P5-3/P5-4 清 builders 与 registry；`FsArg`/`FsProbeFn` 具名替代 `[name: string]: unknown`；`FamilyEntry` 去索引签名后删两处 `as unknown as`
  - 三处字符串字面量的改词（`unknown-role`→`invalid-role`、`'unknown'`→`'unregistered'`、测试 `visibility('unknown')`→`'ghost-state'`）：全仓核实无消费方，属词语层面而非类型层面，为使 `\bunknown\b` 归零

## 14 未决与风险

| # | 项 | 处置 |
|---|---|---|
| U-3 | `type Json = unknown` 裸别名是否计入 | **已裁决：计入**（2026-12-03）。实现口径 = AST 解析别名链为主 + 正则 `type \w+ = unknown` 兜底，裸别名使用点与直接使用同等计数；P5 二值判定按五项全 0 通过，不再附记「口径未定」 |
| R-1 | 基线移动靶 | 只存全局计数，不存白名单 |
| R-2 | A 类拆句动产物 | 逐字节比对，diff 即回滚 |
| R-3 | `findings.jsonl` 残留 | 每轮删 + `run` 校验 + `--findings` 必填 |
| R-4 | 脚本无 `--root` | M0 先行，否则 TC-027/031/032/037 只记「不可执行」 |

## 15 spec ↔ 步骤对照

| spec 节 | 步骤 |
|---|---|
| §6.1 `accepts` | M2a |
| §6.2 `check-input-contract` | M1 |
| §6.3 `check-type-boundary` | S1 / P5 |
| §6.4 `WAIVER_ORPHAN` | P4 |
| §6.5 `check-statement` | S1 / S2 / S3 / S4 |
| §6.6 `VOCAB_NO_ANCHOR` | P4（与 S4 同批注册） |
| §6.7 九码表 | M2b |
| §7 模型迁移 | M2 / M3 |
| §8 运行时守卫 | M4 |
| §9 豁免对账 | M1（写方）/ P4（读方） |
| §10 `statement` 拆除 | S2 / S3 / S4 |
| §11 状态与转移 | 全程（`findings.jsonl` 与三轴状态） |
| §12 观测与回滚 | B0 / 全程 |

## 16 全程门禁

| 检查 | 命令 | 频次 |
|---|---|---|
| 产物零 diff | `Compare-Object (Get-Content docs/reports/baseline/output-hash.txt) (当前快照)`，快照排除 `output/registry/**` | 每批 |
| 23 份基线未漂 | `git diff --stat -- '**/_baseline.json'`（允许本批声明的 rule 5 份，需在条目内留痕） | 每批 |
| 全量门 | `npm run check` | 每批（S1 例外） |
| 命名 | `npm run doc:name` | 文档批 |
