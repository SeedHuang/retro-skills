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
| TC-027 | 正例 | T2 | 过 | V-3 → `63 yes tail`（重写前为 `87 yes tail`；重写触发层后 description 缩短，判据命令仍过）；V-8 → `true probing-with-mvp`；V-4a → `0 findings（加 --json 看明细）`；规则 `skills/probing-with-mvp/SKILL.md:3`（description 行） | 2026-12-07 | 三件套全过；数字取 T3 重写后的实测值 |
| TC-028 | 正例 | T2 | 过 | 同上 → `TC-028 PASS json=true manifest=17/含=true depFiles=18 guide17=true`；`npm run check` 末行 `check 全部通过` | 2026-12-07 | 依赖件 + manifest + 指南第 17 节三处齐 |
| TC-029 | 负例 | T2 | 过 | 同上 → `TC-029 PASS 120→pass 121→red`；门 = V-3 命令（`≤120` 闭区间） | 2026-12-07 | 121 判红可由 V-3 命令复现 |
| TC-030 | 负例 | T2 | 过 | 同上 → `TC-030 PASS startsWith: a=red b=pass；includes: a=pass（有洞）` | 2026-12-07 | 判据用 `startsWith`，不用 `includes` |
| TC-031 | 负例 | T2 | 过 | 同上 → `TC-031 PASS probing-with-mvp=true mvp-probe=false mvp-probing=false` | 2026-12-07 | 正则与 spec V-8 同式 |
| TC-032 | 边界 | T2 | 过 | 同上 → `TC-032 PASS 口径a=87 口径b=78 口径c(UTF8字节)=195；判据写死口径a（V-3 命令）` | 2026-12-07 | 口径 = description 整值（spec C-3） |
| TC-033 | 边界 | T2 | 过 | 同上 → `TC-033 PASS 真集对称差=0 夹具a差=probing-with-mvp 夹具b差=probing-with-mvp` | 2026-12-07 | 缺登记 / 悬空登记两向都判红 |
| TC-034 | 正例 | T2 | 过 | 同上 → `TC-034 PASS 一秒自检@12 四步@14 首个##@16 编号1-4=true`；V-4b → `118`（重写前 `110`） | 2026-12-07 | 首屏 118 字 ≤120 |
| TC-035 | 正例 | T5 | 过 | `rg -o --count-matches 'probing-with-mvp' <四份 SKILL.md>` → 各 `1`；行号检查 `pointer@16 frontmatterEnd@1,4`（四份同）；`node -e` 复核 → `TC-035 files=4 合规=4 复制方法=0` | 2026-12-07 | 四节点正文各恰一行，未复制方法 |
| TC-036 | 负例 | T5 | 过 | 夹具 `tmp/tc-fixture/TC-036/only3.txt` → `节点数=3 <4 → 判红` | 2026-12-07 | 少接一个节点判红 |
| TC-037 | 负例 | T5 | 过 | 同上 `node -e` → `复制方法=0`（指针行不含「条件清单 / 五查 / 四态 / 两闸」） | 2026-12-07 | 复制方法即判红 |
| TC-038 | 负例 | T5 | 过 | 夹具 `tmp/tc-fixture/TC-038/desc.md` → 指针在 `description` 内，行号不大于 frontmatter 结束行 → 判红 | 2026-12-07 | 指针只许写在正文（C-14） |
| TC-039 | 负例 | T5 | 过 | 夹具 `tmp/tc-fixture/TC-039/twice.md` → 同行出现 `2` 次 → 判红（`rg -o --count-matches` 为 2） | 2026-12-07 | V-5 用 `--count-matches` 才抓得住一行两次 |
| TC-040 | 负例 | T5 | 过 | 夹具 `tmp/tc-fixture/TC-040/wrong.md` → 指针写成 `mvp-probe` → 指错名判红 | 2026-12-07 | 名字须逐字等于 `probing-with-mvp` |
| TC-041 | 正例 | T2 | 过 | 同上 → `TC-041 PASS 位置=true 前缀=true 三项=3 断言词=0 数字=0`；示样 `skills/probing-with-mvp/SKILL.md:112` | 2026-12-07 | 遗留区 + 「待验：」 + 三件套 |
| TC-042 | 负例 | T2 | 过 | 同上 → `TC-042 PASS 写法合格=true 位置合规=false → 最终判红`；规则 `skills/probing-with-mvp/SKILL.md:105` 原文含 `不得出现在「已裁 / 验收判据 / 签署」位置` | 2026-12-07 | 写法合格不抵消位置错误 |
| TC-043 | 负例 | T2 | 过 | 同上 → `TC-043 PASS 断言词命中=true → 判红`；规则 `skills/probing-with-mvp/SKILL.md:109` 原文含 `不含「成功 / 一致 / 已验证 / 已复现」` | 2026-12-07 | 「等」由复核人兜底 |
| TC-044 | 负例 | T2 | 过 | 同上 → `TC-044 PASS 三次判定=false,false,false` | 2026-12-07 | 三件套各删一项，三次都判红 |
| TC-045 | 负例 | T2 | 过 | 同上 → `TC-045 PASS 三次判定=false,false,false` | 2026-12-07 | 「未验证：」「待确认：」「TODO：」都判红 |
| TC-046 | 负例 | T2 | 过 | 同上 → `TC-046 PASS 含数字 e1=true e2=true → 均判红`；规则 `skills/probing-with-mvp/SKILL.md:109` 原文含 `不带确定数字` | 2026-12-07 | 「约 3」不放宽数字禁令 |
| TC-047 | 负例 | T2 | 过 | 同上 → `TC-047 PASS 载体=commit message 无遗留区=true → 判红（不看写法）`；规则 `skills/probing-with-mvp/SKILL.md:115` 原文含 `无「遗留区」的载体（commit message、PR 描述）按结论区判红` | 2026-12-07 | 缺口声明只落文件 |
| TC-048 | 边界 | T2 | 过 | 同上 → `TC-048 PASS A(行中)=false B(带数字)=false → 两条义务叠加，均红` | 2026-12-07 | 行首锚 + 无数字，两条独立跑 |
| TC-049 | 负例 | T2 | 过 | 同上 → `TC-049 PASS 结论区含未实现=真 遗留区三字段齐=真`；规则 `skills/probing-with-mvp/SKILL.md:115` 原文含 `「未实现」与「未验证」同属缺口声明` | 2026-12-07 | 结论区出现即红，遗留区票据不抵消 |
| TC-010 | 正例 | T3 | 过 | `node tmp/tc-t3-check.mjs` → `TC-010 PASS 七项=true 来源path:line=true 冻结早于取数=true`；块 3 共用七项 + 每行 `skills/probing-with-mvp/SKILL.md:12` | 2026-12-07 | 七项 = 命令 / 输出首行 / 样本量 / 环境 / 时点 / 固定项 / 失败是否计入 |
| TC-011 | 正例 | T3 | 过 | 同上 → `TC-011 PASS 三路=true 四项=true 量词写法=true 资源维度=true` | 2026-12-07 | 三路 = 能力 C1 / 边界 C2 / 失败面（C1 的反证列，否证句三席未翻转） |
| TC-012 | 正例 | T3 | 过 | 同上 → `TC-012 PASS 五查行=5 分母=块2=true 核算人=true C引=true` | 2026-12-07 | 分母 2 = 块 2 独立后条数；核算人 `reviewer-actuary` |
| TC-013 | 正例 | T3 | 过 | 同上 → `TC-013 PASS 态=未实现 版本号两处可定位=true 判定人≠执行者=true` | 2026-12-07 | 版本号 `probing-with-mvp v2` 在 `SKILL.md`「判据表版本」节可检索 |
| TC-014 | 负例 | T3 | 过 | 同上 → `TC-014 PASS 夹具无三选一证据=true 技能含「阻塞项」=true → 判红成立` | 2026-12-07 | 第二次未定直跃「不可达」判红 |
| TC-015 | 负例 | T3 | 过 | 同上 → `TC-015 PASS 「不可实现」出现 2 次且均为禁令句=true；态值含未实现=true` | 2026-12-07 | 两处均为「不得写成」禁令语境，无断言用法 |
| TC-016 | 负例 | T3 | 过 | 同上 → `TC-016 PASS 执行者=主 采集方=senior-sdet` | 2026-12-07 | 两字段不同 |
| TC-017 | 负例 | T3 | 过 | 同上 → `TC-017 PASS 五查核算人全为 reviewer-actuary 且不含主 agent=true` | 2026-12-07 | 核算人 ≠ 执行者 |
| TC-018 | 负例 | T3 | 过 | 同上 → `TC-018 PASS 判定人=reviewer-reader ≠ 执行者(主)=true ≠ 采集方(senior-sdet)=true` | 2026-12-07 | 判定人 ≠ 执行者、≠ 采集方 |
| TC-019 | 负例 | T3 | 过 | 同上 → `TC-019 PASS 夹具来源含「约」=true 技能写「判不可判」=true` | 2026-12-07 | 来源列写「约 90%」判不可判 |
| TC-020 | 负例 | T3 | 过 | 同上 → `TC-020 PASS 夹具只有文字=true；真件变体/否证列含命令与输出首行` | 2026-12-07 | 真件：C1 反证列已实测（S4 三席未翻转）；「变体」列按条件行记删除后果（P0-12 重裁） |
| TC-021 | 负例 | T3 | 过 | 同上 → `TC-021 PASS 独立后条数=2 独立说明=true` | 2026-12-07 | C1 与 C2 不共享 oracle（判定输入 vs 资源边界）；独立后条数 = 2 |
| TC-022 | 边界 | T3 | 过 | 同上 → `TC-022 PASS 夹具出口含「再议」=true 真件不共用「三件套」=true` | 2026-12-07 | 未定与未实现票据分写 |
| TC-023 | 边界 | T3 | 过 | 同上 → `TC-023 PASS 技能含 N 门=true；本件可达且样本量 9 ≥ N=9=true` | 2026-12-07 | 本件可达，N 门按 9 ≥ 9 判过 |
| TC-024 | 负例 | T3 | 过 | 同上 → `TC-024 PASS 技能含撤销口径=true` | 2026-12-07 | 旧绿灯不得再引用写进四态节 |
| TC-025 | 边界 | T3 | 过 | 同上 → `TC-025 PASS 四字段齐=true（退出码为整数 1）` | 2026-12-07 | 检索式 / 范围 / 样本量 / 空输出 + 退出码 |
| TC-026 | 负例 | T3 | 过 | 同上 → `TC-026 PASS 夹具含未定仍写可达 → 判红成立` | 2026-12-07 | 含未定的汇总不得写可达 |
| TC-050 | 正例 | T3 | 过 | `node tmp/tc-t3-check.mjs` → `TC-050 PASS 固定项含具体值=true 重跑两次=true` | 2026-12-07 | 固定项 = 技能版本 v2 + 语料冻结时点；两轮结果相同 |
| TC-051 | 负例 | T3 | 过 | 同上 → `TC-051 PASS 夹具固定项只写「默认环境」→ 判红成立` | 2026-12-07 | 无值词不算固定项 |
| TC-052 | 负例 | T3 | 过 | 同上 → `TC-052 PASS 夹具 1 推 18 → 判红成立；本件 9 判定对 ∀ 3 席×3 场景` | 2026-12-07 | 量词 N 与样本量匹配 |
| TC-053 | 负例 | T3 | 过 | 同上 → `TC-053 PASS 夹记为「已考虑反向」不算 → 判红成立；本件有否证实测` | 2026-12-07 | 反向样本须能反着做 |
| TC-054 | 负例 | T3 | 过 | 同上 → `TC-054 PASS 夹具用自然语言替代检索式=true → 判红成立` | 2026-12-07 | 否定命题须检索式 + 0 命中 + 范围 |
| TC-055 | 负例 | T3 | 过 | 同上 → `TC-055 PASS 块7三段=true 块1外推上限=true` | 2026-12-07 | 验到哪 / 没验到哪 / 什么变化后失效 |
| TC-056 | 边界 | T3 | 过 | 同上 → `TC-056 PASS 技能含三信号=true；本件辅助件 1 未触发` | 2026-12-07 | 停线三信号写进完成判据节 |
| TC-057 | 边界 | T3 | 过 | 同上 → `TC-057 PASS 夹具两次不同仍写可达 → 判红成立；本件两次一致` | 2026-12-07 | 重跑不一致不得写可达 |
| TC-058 | 正例 | T3 | 过 | 同上 → `TC-058 PASS 块序=0,1,2,3,4,5,6,7 四具名行=true 两层落点=true` | 2026-12-07 | 过程件不进库、结论件入库 |
| TC-059 | 正例 | T3 | 过 | 同上 → `TC-059 PASS 结论件含完整可粘贴命令与其输出首行=true` | 2026-12-07 | 删除实测未做：过程件留到 T10，命令可离线重跑 |
| TC-060 | 负例 | T3 | 过 | 同上 → `TC-060 PASS 块0含承诺点类型=true 含 path:line 证据=true` | 2026-12-07 | 承诺点 = 定稿 + `spec:203` 证据 |
| TC-061 | 负例 | T3 | 过 | 同上 → `TC-061 PASS 块序号=0,1,2,3,4,5,6,7` | 2026-12-07 | 块序升序无缺号 |
| TC-062 | 负例 | T3 | 过 | 同上 → `TC-062 PASS 块4 无命令原文/输出首行=true` | 2026-12-07 | 块 4 只留 ID + 数值 |
| TC-063 | 负例 | T3 | 过 | 同上 → `TC-063 PASS 结论件中 runs.log 出现 0 次` | 2026-12-07 | 首版曾 1 次（过程件目录名），已改为不带该字样的描述 |
| TC-064 | 负例 | T3 | 过 | 同上 → `TC-064 PASS 夹具空清单未写首行且判可达 → 判红成立` | 2026-12-07 | 空清单首行规则在位 |
| TC-065 | 负例 | T3 | 过 | 同上 → `TC-065 PASS 11 件集合一致=true 无 runs.log/index.md/拷贝` | 2026-12-07 | `tmp/mvp/` 冻结未动 |
| TC-066 | 负例 | T3 | 过 | 同上 → `TC-066 PASS 实际最小件外件数=0（probe 2 件 - 最小件 2），块3 记 0` | 2026-12-07 | 0 < 3，未判停 |
| TC-067 | 边界 | T3 | 过 | 同上 → `TC-067 PASS 带退出码判过=true 只写「0 条」判红=true` | 2026-12-07 | 0 命中须「空输出 + 退出码 N」 |
| TC-068 | 边界 | T3 | 过 | 同上 → `TC-068 PASS task-id=20261207132048-mvp-probe-trigger 无「或」=true；落点两处逐字存在=true` | 2026-12-07 | 辅助件 0（<3 不停）；task-id 无二义 |
| TC-069 | 正例 | T4 | 过 | `rg -c '^\| [0-9]+ \|.*\| 正例 \| 命中 \|' docs/reports/probe/20261207132048-mvp-probe-trigger/s0-sample.md` → `20`；`…\| 反例 \| 命中 \|` → 无输出（0 行，退出码 1）；`…\| 反例 \| 未命中 \|` → `10` | 2026-12-07 | 召回 20/20 ≥16、误报 0 ≤1；阈值闭区间（恰好 16 / 恰好 1 也判过） |
| TC-070 | 负例 | T4 | 过 | 夹具 `tmp/tc-fixture/TC-070/table.md` → 同式计 `正例 命中` = `15` → 判红成立（<16） | 2026-12-07 | 真件 20/20 不受影响 |
| TC-071 | 负例 | T4 | 过 | 夹具 `tmp/tc-fixture/TC-071/table.md` → `反例 命中` = `2` → 判红成立（>1）；真件反例按桶计：改错字 3 / 补链接 3 / 聊天讨论 2 / 找回出处 2，四桶各 ≥1 | 2026-12-07 | 缺桶会判「判别力不足」，本件不缺 |
| TC-072 | 负例 | T1 | 过 | `node tmp/tc-t1-check.mjs` → `real: pos=20 neg=10 uniqPos=20 hasTable=true filled=0 taggers=[senior-sdet] reasons=30/30 sources=30/30`；夹具 `TC-072/conclusion-only: pos=0 neg=0 uniqPos=0 hasTable=false`（只交结论、无表 → 判红成立）；落点检查 `real under tmp false` / `real under specs false`；表体 `docs/reports/probe/20261207132048-mvp-probe-trigger/s0-sample.md` | 2026-12-07 | 30 条原文 + 打标人 + 理由齐；唯一落点 `docs/reports/`，未放 `tmp/` 或 `specs/` |
| TC-073 | 边界 | T1 | 过 | 同上命令 → `TC-073/s0-sample-dup: pos=20 neg=10 uniqPos=18 hasTable=true`（去重后 18 → 判红成立）；真表 `real: … uniqPos=20` | 2026-12-07 | 去重键取原句列并规范化空白；20 条互不重复 |
| TC-074 | 边界 | T1 | 过 | 同上命令 → `TC-074/s0-sample-author: … taggers=[主 agent]`（打标人 = 技能作者 → 判红成立）；真表 `real: … taggers=[senior-sdet]` | 2026-12-07 | 技能作者 = 主 agent（本执行方），打标人 = `senior-sdet`，两者不同 → 过；C-8 无例外 |

## 偏差

| # | 项 | 处置与依据 |
|---|---|---|
| 1 | V-11 四项由执行者自查、未派复核人三次复核 | 交接词 2026-12-07 明示「不做评审会、不派评审子代理」，故 V-11 四项（正例 20 / 反例 10 / 去重 20 / `系统判定` 全空）按自查记录；`reviewer-audit` 的 N=3 三次复核留 T10 终验补记，见 `docs/devworkflows/20261207132048-mvp-probe-trigger/gate-record.md` §2 偏差 #5 |
| 2 | T2 的 V-3 / V-4a/b/c / V-8 / G-1～G-4 同样只做执行者自查 | 同交接词（不派评审子代理）；命令 + 输出首行已逐条留证，N=3 三次复核留 T10 终验补记，见 gate-record §2 偏差 #6 |
| 3 | T3 自举实例 C3「删除变体至少 1 条由对变错」两轮均 0 翻转，V-10 ② 不成立 | 第一轮触发层：12 条判定全对、变体 0/3 翻转；按 spec「0 翻转 = 三问冗余，删掉并重写」重写触发层（承诺点四者与承诺点外动作收进首屏一秒自检，正文只留指针），第二轮仍 0/3 翻转——判定席两轮都退回到 `description` 行取据。判定人（`reviewer-reader`）据此落四态 = 未实现，票据见 `docs/reports/probe/20261207132048-mvp-probe-trigger/index.md` 块 6；S1 本批不满足放行条件，记入 gate-record §2 偏差 #7 |
