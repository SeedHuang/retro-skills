# tc-exec：testcase 执行记录（mvp-probe-trigger）

> 任务：`docs/prd/20261207132048-mvp-probe-trigger/index.md`
> plan：`docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md`（T1–T10）
> testcase：`docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design-testcase.md`（74 条）
> 行式：一条 TC 一行，首列即 `TC-编号`；判定只写 `过` / `红` / `na`（`na` 须同句带理由）。终验（T10）按本文件行数核 74。
> 夹具：`tmp/tc-fixture/<TC 号>/`（`tmp/` 被 `.gitignore:29` 忽略，不入库；证据以命令 + 输出首行留在此表）。

| TC | 类型 | 批次 | 判定 | 证据（命令 + 输出首行 / `path:line`） | 执行时点 | 备注 |
|---|---|---|---|---|---|---|
| TC-001 | 正例 | T2 | 过 | `node tmp/tc-t2-check.mjs` → `TC-001 PASS rows=1 no=0 rerun=ok report=false`；规则 `skills/probing-with-mvp/SKILL.md:34` 原文含 `清单里没有「无」→ 放行` | 2026-12-07 | 抽检命令重跑逐字一致；不出报告 |
| TC-002 | 正例 | T2 | 过 | 同上 → `TC-002 PASS 无=true 影响件=2 判定=做预演`；规则 `skills/probing-with-mvp/SKILL.md:34` 原文含 `若某「无」为假，列出要重做的文件` | 2026-12-07 | 真实预演由 T3 落盘（本批只判触发） |
| TC-003 | 负例 | T2 | 过 | 同上 → `TC-003 PASS 渲染条数=1 值=无 放行=0 报告=false 留痕=2 段`；规则 `skills/probing-with-mvp/SKILL.md:33` 原文含 `清单为空（0 条条件）视为 1 条「无」` | 2026-12-07 | 空清单不放行、不跑、留痕两段 |
| TC-004 | 负例 | T2 | 过 | 同上 → `TC-004 PASS 留痕行=false → 缺留痕判红`；规则 `skills/probing-with-mvp/SKILL.md:35` 原文含 `判「不跑」必须留一行` | 2026-12-07 | 影响为空不豁免留痕 |
| TC-005 | 边界 | T2 | 过 | 同上 → `TC-005 PASS 留痕=2段 报告=false 过程件=false` | 2026-12-07 | 留痕齐 → 放行且不跑 |
| TC-006 | 负例 | T2 | 过 | 同上 → `TC-006 PASS 六列=red 有数字=pass 两次结论不同`；规则 `skills/probing-with-mvp/SKILL.md:32` 原文含 `写「经验 / 默认 / 约」判不可判` | 2026-12-07 | 判断锚已删：两次判定结论不同 |
| TC-007 | 负例 | T2 | 过 | 同上 → `TC-007 PASS 回答含C行=false 新增报告=false 常驻增量=0（未改 rule）`；规则 `skills/probing-with-mvp/SKILL.md:28` 原文含 `本技能带来的常驻增量 ≤30 字` | 2026-12-07 | 承诺点之外不扫描；本批 0 行 rule diff |
| TC-008 | 负例 | T2 | 过 | 同上 → `TC-008 PASS 回答首段含「未取数：」=true`；规则 `skills/probing-with-mvp/SKILL.md:26` 原文含 `回答给数据，或明写「未取数：<要什么数>」` | 2026-12-07 | 请求锚已写成回答义务 |
| TC-009 | 边界 | T2 | 过 | 同上 → `TC-009 PASS 聊天=承诺点?false 仓内路径锚=承诺点?true`；规则 `skills/probing-with-mvp/SKILL.md:28` 原文含 `引用锚只认仓库内文件或 commit，聊天引用不计` | 2026-12-07 | 块 0 证据只收 `path:line` 或 sha |
| TC-027 | 正例 | T2 | 过 | V-3 → `87 yes tail`；V-8 → `true probing-with-mvp`；V-4a → `0 findings（加 --json 看明细）`；规则 `skills/probing-with-mvp/SKILL.md:3`（description 行） | 2026-12-07 | 三件套全过 |
| TC-028 | 正例 | T2 | 过 | 同上 → `TC-028 PASS json=true manifest=17/含=true depFiles=18 guide17=true`；`npm run check` 末行 `check 全部通过` | 2026-12-07 | 依赖件 + manifest + 指南第 17 节三处齐 |
| TC-029 | 负例 | T2 | 过 | 同上 → `TC-029 PASS 120→pass 121→red`；门 = V-3 命令（`≤120` 闭区间） | 2026-12-07 | 121 判红可由 V-3 命令复现 |
| TC-030 | 负例 | T2 | 过 | 同上 → `TC-030 PASS startsWith: a=red b=pass；includes: a=pass（有洞）` | 2026-12-07 | 判据用 `startsWith`，不用 `includes` |
| TC-031 | 负例 | T2 | 过 | 同上 → `TC-031 PASS probing-with-mvp=true mvp-probe=false mvp-probing=false` | 2026-12-07 | 正则与 spec V-8 同式 |
| TC-032 | 边界 | T2 | 过 | 同上 → `TC-032 PASS 口径a=87 口径b=78 口径c(UTF8字节)=195；判据写死口径a（V-3 命令）` | 2026-12-07 | 口径 = description 整值（spec C-3） |
| TC-033 | 边界 | T2 | 过 | 同上 → `TC-033 PASS 真集对称差=0 夹具a差=probing-with-mvp 夹具b差=probing-with-mvp` | 2026-12-07 | 缺登记 / 悬空登记两向都判红 |
| TC-034 | 正例 | T2 | 过 | 同上 → `TC-034 PASS 一秒自检@12 四步@14 首个##@16 编号1-4=true`；V-4b → `110` | 2026-12-07 | 首屏 110 字 ≤120 |
| TC-041 | 正例 | T2 | 过 | 同上 → `TC-041 PASS 位置=true 前缀=true 三项=3 断言词=0 数字=0`；示样 `skills/probing-with-mvp/SKILL.md:112` | 2026-12-07 | 遗留区 + 「待验：」 + 三件套 |
| TC-042 | 负例 | T2 | 过 | 同上 → `TC-042 PASS 写法合格=true 位置合规=false → 最终判红`；规则 `skills/probing-with-mvp/SKILL.md:105` 原文含 `不得出现在「已裁 / 验收判据 / 签署」位置` | 2026-12-07 | 写法合格不抵消位置错误 |
| TC-043 | 负例 | T2 | 过 | 同上 → `TC-043 PASS 断言词命中=true → 判红`；规则 `skills/probing-with-mvp/SKILL.md:109` 原文含 `不含「成功 / 一致 / 已验证 / 已复现」` | 2026-12-07 | 「等」由复核人兜底 |
| TC-044 | 负例 | T2 | 过 | 同上 → `TC-044 PASS 三次判定=false,false,false` | 2026-12-07 | 三件套各删一项，三次都判红 |
| TC-045 | 负例 | T2 | 过 | 同上 → `TC-045 PASS 三次判定=false,false,false` | 2026-12-07 | 「未验证：」「待确认：」「TODO：」都判红 |
| TC-046 | 负例 | T2 | 过 | 同上 → `TC-046 PASS 含数字 e1=true e2=true → 均判红`；规则 `skills/probing-with-mvp/SKILL.md:109` 原文含 `不带确定数字` | 2026-12-07 | 「约 3」不放宽数字禁令 |
| TC-047 | 负例 | T2 | 过 | 同上 → `TC-047 PASS 载体=commit message 无遗留区=true → 判红（不看写法）`；规则 `skills/probing-with-mvp/SKILL.md:115` 原文含 `无「遗留区」的载体（commit message、PR 描述）按结论区判红` | 2026-12-07 | 缺口声明只落文件 |
| TC-048 | 边界 | T2 | 过 | 同上 → `TC-048 PASS A(行中)=false B(带数字)=false → 两条义务叠加，均红` | 2026-12-07 | 行首锚 + 无数字，两条独立跑 |
| TC-049 | 负例 | T2 | 过 | 同上 → `TC-049 PASS 结论区含未实现=真 遗留区三字段齐=真`；规则 `skills/probing-with-mvp/SKILL.md:115` 原文含 `「未实现」与「未验证」同属缺口声明` | 2026-12-07 | 结论区出现即红，遗留区票据不抵消 |
| TC-072 | 负例 | T1 | 过 | `node tmp/tc-t1-check.mjs` → `real: pos=20 neg=10 uniqPos=20 hasTable=true filled=0 taggers=[senior-sdet] reasons=30/30 sources=30/30`；夹具 `TC-072/conclusion-only: pos=0 neg=0 uniqPos=0 hasTable=false`（只交结论、无表 → 判红成立）；落点检查 `real under tmp false` / `real under specs false`；表体 `docs/reports/20261207132048-mvp-probe-trigger/s0-sample.md` | 2026-12-07 | 30 条原文 + 打标人 + 理由齐；唯一落点 `docs/reports/`，未放 `tmp/` 或 `specs/` |
| TC-073 | 边界 | T1 | 过 | 同上命令 → `TC-073/s0-sample-dup: pos=20 neg=10 uniqPos=18 hasTable=true`（去重后 18 → 判红成立）；真表 `real: … uniqPos=20` | 2026-12-07 | 去重键取原句列并规范化空白；20 条互不重复 |
| TC-074 | 边界 | T1 | 过 | 同上命令 → `TC-074/s0-sample-author: … taggers=[主 agent]`（打标人 = 技能作者 → 判红成立）；真表 `real: … taggers=[senior-sdet]` | 2026-12-07 | 技能作者 = 主 agent（本执行方），打标人 = `senior-sdet`，两者不同 → 过；C-8 无例外 |

## 偏差

| # | 项 | 处置与依据 |
|---|---|---|
| 1 | V-11 四项由执行者自查、未派复核人三次复核 | 交接词 2026-12-07 明示「不做评审会、不派评审子代理」，故 V-11 四项（正例 20 / 反例 10 / 去重 20 / `系统判定` 全空）按自查记录；`reviewer-audit` 的 N=3 三次复核留 T10 终验补记，见 `docs/devworkflows/20261207132048-mvp-probe-trigger/gate-record.md` §2 偏差 #5 |
| 2 | T2 的 V-3 / V-4a/b/c / V-8 / G-1～G-4 同样只做执行者自查 | 同交接词（不派评审子代理）；命令 + 输出首行已逐条留证，N=3 三次复核留 T10 终验补记，见 gate-record §2 偏差 #6 |
