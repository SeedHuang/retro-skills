# 门 3 对表记录：只看 tc-exec

> 绑定：`docs/reports/evidence/20261207132048-mvp-probe-trigger/tc-exec.md` @ HEAD `6acc7b05aae30427423d87b0e6cfb40ae7825bca`；本文件只抄 tc-exec 的判定与证据首锚，不新写结论。

| TC | 判定 | 证据首锚 |
|---|---|---|
| TC-001 | 过 | `node tmp/tc-t2-check.mjs` → `TC-001 PASS rows=1 no=0 rerun=ok report=false` |
| TC-002 | 过 | 同上 → `TC-002 PASS 无=true 影响件=2 判定=做预演` |
| TC-003 | 过 | 同上 → `TC-003 PASS 渲染条数=1 值=无 放行=0 报告=false 留痕=2 段` |
| TC-004 | 过 | 同上 → `TC-004 PASS 留痕行=false → 缺留痕判红` |
| TC-005 | 过 | 同上 → `TC-005 PASS 留痕=2段 报告=false 过程件=false` |
| TC-006 | 过 | 同上 → `TC-006 PASS 六列=red 有数字=pass 两次结论不同` |
| TC-007 | 过 | 同上 → `TC-007 PASS 回答含C行=false 新增报告=false 常驻增量=0（未改 rule）` |
| TC-008 | 过 | 同上 → `TC-008 PASS 回答首段含「未取数：」=true` |
| TC-009 | 过 | 同上 → `TC-009 PASS 聊天=承诺点?false 仓内路径锚=承诺点?true` |
| TC-010 | 过 | `node tmp/tc-t3-check.mjs` → `TC-010 PASS 七项=true 来源path:line=true 冻结早于取数=true` |
| TC-011 | 过 | 同上 → `TC-011 PASS 三路=true 四项=true 量词写法=true 资源维度=true` |
| TC-012 | 过 | 同上 → `TC-012 PASS 五查行=5 分母=块2=true 核算人=true C引=true` |
| TC-013 | 过 | 同上 → `TC-013 PASS 态=未实现 版本号两处可定位=true 判定人≠执行者=true` |
| TC-014 | 过 | 同上 → `TC-014 PASS 夹具无三选一证据=true 技能含「阻塞项」=true → 判红成立` |
| TC-015 | 过 | 同上 → `TC-015 PASS 「不可实现」出现 2 次且均为禁令句=true |
| TC-016 | 过 | 同上 → `TC-016 PASS 执行者=主 采集方=senior-sdet` |
| TC-017 | 过 | 同上 → `TC-017 PASS 五查核算人全为 reviewer-actuary 且不含主 agent=true` |
| TC-018 | 过 | 同上 → `TC-018 PASS 判定人=reviewer-reader ≠ 执行者(主)=true ≠ 采集方(senior-sdet)=true` |
| TC-019 | 过 | 同上 → `TC-019 PASS 夹具来源含「约」=true 技能写「判不可判」=true` |
| TC-020 | 过 | 同上 → `TC-020 PASS 夹具只有文字=true |
| TC-021 | 过 | 同上 → `TC-021 PASS 独立后条数=2 合并说明=true` |
| TC-022 | 过 | 同上 → `TC-022 PASS 夹具出口含「再议」=true 真件不共用「三件套」=true` |
| TC-023 | 过 | 同上 → `TC-023 PASS 技能含 N 门=true |
| TC-024 | 过 | 同上 → `TC-024 PASS 技能含撤销口径=true` |
| TC-025 | 过 | 同上 → `TC-025 PASS 四字段齐=true（退出码为整数 1）` |
| TC-026 | 过 | 同上 → `TC-026 PASS 夹具含未定仍写可达 → 判红成立` |
| TC-027 | 过 | V-3 → `87 yes tail` |
| TC-028 | 过 | 同上 → `TC-028 PASS json=true manifest=17/含=true depFiles=18 guide17=true` |
| TC-029 | 过 | 同上 → `TC-029 PASS 120→pass 121→red` |
| TC-030 | 过 | 同上 → `TC-030 PASS startsWith: a=red b=pass |
| TC-031 | 过 | 同上 → `TC-031 PASS probing-with-mvp=true mvp-probe=false mvp-probing=false` |
| TC-032 | 过 | 同上 → `TC-032 PASS 口径a=87 口径b=78 口径c(UTF8字节)=195 |
| TC-033 | 过 | 同上 → `TC-033 PASS 真集对称差=0 夹具a差=probing-with-mvp 夹具b差=probing-with-mvp` |
| TC-034 | 过 | 同上 → `TC-034 PASS 一秒自检@12 四步@14 首个##@16 编号1-4=true` |
| TC-035 | 过 | `rg -o --count-matches 'probing-with-mvp' <四份 SKILL.md>` → 各 `1` |
| TC-036 | 过 | 夹具 `tmp/tc-fixture/TC-036/only3.txt` → `节点数=3 <4 → 判红` |
| TC-037 | 过 | 同上 `node -e` → `复制方法=0`（指针行不含「条件清单 / 五查 / 四态 / 两闸」） |
| TC-038 | 过 | 夹具 `tmp/tc-fixture/TC-038/desc.md` → 指针在 `description` 内，行号不大于 frontmatter 结束行 → 判红 |
| TC-039 | 过 | 夹具 `tmp/tc-fixture/TC-039/twice.md` → 同行出现 `2` 次 → 判红（`rg -o --count-matches` 为 2） |
| TC-040 | 过 | 夹具 `tmp/tc-fixture/TC-040/wrong.md` → 指针写成 `mvp-probe` → 指错名判红 |
| TC-041 | 过 | 同上 → `TC-041 PASS 位置=true 前缀=true 三项=3 断言词=0 数字=0` |
| TC-042 | 过 | 同上 → `TC-042 PASS 写法合格=true 位置合规=false → 最终判红` |
| TC-043 | 过 | 同上 → `TC-043 PASS 断言词命中=true → 判红` |
| TC-044 | 过 | 同上 → `TC-044 PASS 三次判定=false,false,false` |
| TC-045 | 过 | 同上 → `TC-045 PASS 三次判定=false,false,false` |
| TC-046 | 过 | 同上 → `TC-046 PASS 含数字 e1=true e2=true → 均判红` |
| TC-047 | 过 | 同上 → `TC-047 PASS 载体=commit message 无遗留区=true → 判红（不看写法）` |
| TC-048 | 过 | 同上 → `TC-048 PASS A(行中)=false B(带数字)=false → 两条义务叠加，均红` |
| TC-049 | 过 | 同上 → `TC-049 PASS 结论区含未实现=真 遗留区三字段齐=真` |
| TC-050 | 过 | `node tmp/tc-t3-check.mjs` → `TC-050 PASS 固定项含具体值=true 重跑两次=true` |
| TC-051 | 过 | 同上 → `TC-051 PASS 夹具固定项只写「默认环境」→ 判红成立` |
| TC-052 | 过 | 同上 → `TC-052 PASS 夹具 1 推 18 → 判红成立 |
| TC-053 | 过 | 同上 → `TC-053 PASS 夹记为「已考虑反向」不算 → 判红成立 |
| TC-054 | 过 | 同上 → `TC-054 PASS 夹具用自然语言替代检索式=true → 判红成立` |
| TC-055 | 过 | 同上 → `TC-055 PASS 块7三段=true 块1外推上限=true` |
| TC-056 | 过 | 同上 → `TC-056 PASS 技能含三信号=true |
| TC-057 | 过 | 同上 → `TC-057 PASS 夹具两次不同仍写可达 → 判红成立 |
| TC-058 | 过 | 同上 → `TC-058 PASS 块序=0,1,2,3,4,5,6,7 四具名行=true 两层落点=true` |
| TC-059 | 过 | 同上 → `TC-059 PASS 结论件含完整可粘贴命令与其输出首行=true` |
| TC-060 | 过 | 同上 → `TC-060 PASS 块0含承诺点类型=true 含 path:line 证据=true` |
| TC-061 | 过 | 同上 → `TC-061 PASS 块序号=0,1,2,3,4,5,6,7` |
| TC-062 | 过 | 同上 → `TC-062 PASS 块4 无命令原文/输出首行=true` |
| TC-063 | 过 | 同上 → `TC-063 PASS 结论件中 runs.log 出现 0 次` |
| TC-064 | 过 | 同上 → `TC-064 PASS 夹具空清单未写首行且判可达 → 判红成立` |
| TC-065 | 过 | 同上 → `TC-065 PASS 11 件集合一致=true 无 runs.log/index.md/拷贝` |
| TC-066 | 过 | 同上 → `TC-066 PASS 实际最小件外件数=1（probe 2 - 最小件 2 + variant 1），块3 记 1` |
| TC-067 | 过 | 同上 → `TC-067 PASS 带退出码判过=true 只写「0 条」判红=true` |
| TC-068 | 过 | 同上 → `TC-068 PASS task-id=20261207132048-mvp-probe-trigger 无「或」=true |
| TC-069 | 过 | `rg -c '^\／ [0-9]+ \／.*\／ 正例 \／ 命中 \／' docs/reports/20261207132048-mvp-probe-trigger/s0-sample.md` → `20` |
| TC-070 | 过 | 夹具 `tmp/tc-fixture/TC-070/table.md` → 同式计 `正例 命中` = `15` → 判红成立（<16） |
| TC-071 | 过 | 夹具 `tmp/tc-fixture/TC-071/table.md` → `反例 命中` = `2` → 判红成立（>1） |
| TC-072 | 过 | `node tmp/tc-t1-check.mjs` → `real: pos=20 neg=10 uniqPos=20 hasTable=true filled=0 taggers=[senior-sdet] reasons=30/30  |
| TC-073 | 过 | 同上命令 → `TC-073/s0-sample-dup: pos=20 neg=10 uniqPos=18 hasTable=true`（去重后 18 → 判红成立） |
| TC-074 | 过 | 同上命令 → `TC-074/s0-sample-author: … taggers=[主 agent]`（打标人 = 技能作者 → 判红成立） |

差集 0（tc-exec 未覆盖 0 条）；判定分布 过 74 / 红 0 / na 0。
na 行同句带「理由：」的检查：全部合规（0 行缺理由）
