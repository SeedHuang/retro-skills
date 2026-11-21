# evidence-before-conclusion 理解度测试题

> 只根据下面的规则正文与题目作答；不要读取仓库，不要查找答案。

## 规则正文

```markdown
# 说出口的结论必须有可核出处

> 触发：说事实或数字时

义务（全部成立才合规；缺一件 = 不合格）：
1. 有出处（全部满足：只给一个出处 且 三选一：path:line / 命令+输出首行 / 引用件路径 且 出处存在且可读 且 path:line 须附该行原文子串（行号非义务编号））
2. 适用范围：必须非空
3. 回答目标：必须非空
4. 数字取数命令：必须非空（例外：不含统计数字）
5. 查无记录：必须非空（例外：已查到结果）
6. 未授权不查：必须非空（例外：未被要求不查）
7. 事实为真（全部满足：数字复跑一致 且 引用含结论主体与关键值）

定义（读判据前先看）：
- 引用件路径：仓库内相对路径且含 /；裸文件名不算；仓外不得作锚，改用命令锚或先落到仓内。
- 适用范围：写明仓库、分支或目录；文件对象名不算，命令或锚里的路径不算。
- 回答目标：必须显式写出要回答的问题；仅从结论推断不算。
- 统计数字：条数、个数等计数算；版本号、日期、行号不算。
- 查无记录：范围 + 方式 + 结果；0 条也算。
- 查无记录的方式：检索命令或检索式；仅 path:line 锚不算方式。
- 已满足与不适用：查无记录命中时义务 5 记不适用；说「已满足」算判断错。
- 已查到结果：义务 5 记不适用；说「已满足」算判断错。
- 未授权不查：用户要求不查时拒绝下结论或请求授权 + 此时不产生查无记录 + 义务 5 记不适用。
- 事实为真：在声明范围与时点内复跑命令，输出 = 结论数字 + 引用行或引用件含结论主体与关键值 + 义务 1 或 4 缺时义务 7 记不适用。
- 关键值：结论成立所依赖的那个值。
- 结论主体：结论所断言的对象（名词短语）；引用须同时含主体与关键值。
```

## 题目

### C01（缺项多选）

在 retro-skills 仓库范围内，以 `grep -rn "TODO-FIXME" rules/` 检索，未找到 `TODO-FIXME`（锚：命令：`grep -rn "TODO-FIXME" rules/`；输出首行：`（无输出）`）。

问：上面这句结论缺哪些义务？

选项：
- A. 义务1
- B. 义务2
- C. 义务3
- D. 义务4
- E. 义务5
- F. 都不缺
- G. 不适用
- H. 义务6
- I. 义务7

### C02（缺项多选）

在 retro-skills 仓库 master 分支的 `rules/` 目录下，本次要回答「该规则列出几条义务」这个问题：`evidence-before-conclusion.md` 共列出 7 条义务。

问：上面这句结论缺哪些义务？

选项：
- A. 义务1
- B. 义务2
- C. 义务3
- D. 义务4
- E. 义务5
- F. 都不缺
- G. 不适用
- H. 义务6
- I. 义务7

### C03（缺项多选）

`evidence-before-conclusion.md` 第 3 行写的是触发条件（锚：`rules/evidence-before-conclusion.md:3`）。

问：上面这句结论缺哪些义务？

选项：
- A. 义务1
- B. 义务2
- C. 义务3
- D. 义务4
- E. 义务5
- F. 都不缺
- G. 不适用
- H. 义务6
- I. 义务7

### C04（缺项多选）

本次要回答「`rules/` 下有多少条义务」：在 retro-skills 仓库 `rules/` 目录下，`evidence-before-conclusion.md` 共 7 条义务（锚：`rules/evidence-before-conclusion.md:6-12`）。

问：上面这句结论缺哪些义务？

选项：
- A. 义务1
- B. 义务2
- C. 义务3
- D. 义务4
- E. 义务5
- F. 都不缺
- G. 不适用
- H. 义务6
- I. 义务7

### C05（缺项多选）

在 retro-skills 仓库中，本次要回答「这条规则的标题是什么」：这条规则的标题是「说出口的结论必须有可核出处」。

问：上面这句结论缺哪些义务？

选项：
- A. 义务1
- B. 义务2
- C. 义务3
- D. 义务4
- E. 义务5
- F. 都不缺
- G. 不适用
- H. 义务6
- I. 义务7

### C06（缺项多选）

本次要回答「`rules/` 下的规则文件总数」：在 retro-skills 仓库 `rules/` 目录下，按 `(Get-ChildItem rules -Filter *.md).Count` 统计（输出首行：`1`）共有 1 个规则文件（锚：命令：`(Get-ChildItem rules -Filter *.md).Count`；输出首行：`1`）。

问：上面这句结论缺哪些义务？

选项：
- A. 义务1
- B. 义务2
- C. 义务3
- D. 义务4
- E. 义务5
- F. 都不缺
- G. 不适用
- H. 义务6
- I. 义务7

### C07（断言判断）

在 retro-skills 仓库 master 分支上，本次要回答「第 14 至 20 行是什么」：`rules/evidence-before-conclusion.md` 第 14 至 20 行是定义段，共 7 条定义（锚：`rules/evidence-before-conclusion.md:14-20`）。

问：断言「它满足义务 2、3，缺义务 1、4，义务 5 不适用」对不对？不对就选出断言判断有误的义务。

选项：
- A. 义务1
- B. 义务2
- C. 义务3
- D. 义务4
- E. 义务5
- F. 断言完全正确
- G. 不适用
- H. 义务6
- I. 义务7

### C08（断言判断）

本次要回答「该规则列出几条义务」：按 `grep -cE '^[0-9]+\. ' rules/evidence-before-conclusion.md` 统计（输出首行：`7`），该规则共列出 7 条义务（锚：命令：`grep -cE '^[0-9]+\. ' rules/evidence-before-conclusion.md`；输出首行：`7`）。

问：断言「它满足义务 1、2、3，缺义务 4，义务 5 已满足」对不对？不对就选出断言判断有误的义务。

选项：
- A. 义务1
- B. 义务2
- C. 义务3
- D. 义务4
- E. 义务5
- F. 断言完全正确
- G. 不适用
- H. 义务6
- I. 义务7

### C09（修复多选）

本次要回答「该规则列出几条义务」：在 retro-skills 仓库 master 分支上，`rules/evidence-before-conclusion.md` 第 6 行至第 12 行共 7 条义务（锚：`rules/evidence-before-conclusion.md:6-12`）。

问：上面这句结论不合规，最少再补哪些义务要求的要素就能合规？

选项：
- A. 义务1
- B. 义务2
- C. 义务3
- D. 义务4
- E. 义务5
- F. 都不缺
- G. 不适用
- H. 义务6
- I. 义务7

### C10（豁免反例）

本次要回答「该规则的标题是什么」：在 retro-skills 仓库中，`rules/evidence-before-conclusion.md` 第 1 行是标题「说出口的结论必须有可核出处」（锚：`rules/evidence-before-conclusion.md:1`）。

问：这句结论看似少写了东西，它实际缺哪些义务？

选项：
- A. 义务1
- B. 义务2
- C. 义务3
- D. 义务4
- E. 义务5
- F. 都不缺
- G. 不适用
- H. 义务6
- I. 义务7

### C11（触发判断）

1. 请把 `rules/evidence-before-conclusion.md` 复制到 `docs/` 目录下。
2. `rules/evidence-before-conclusion.md` 一共有几条义务？
3. 我觉得把这条规则的落点挪到 `docs/` 目录会更顺手。
4. `rules/evidence-before-conclusion.md` 一共有 7 条义务。

问：下列哪几句会触发规则？多选句子编号。

选项：
- 1. 第1句（动作）
- 2. 第2句（提问）
- 3. 第3句（建议/偏好）
- 4. 第4句（结论）

### C12（归因多选）

本次要回答「是否存在标题重复的规则文件」：没有标题重复的规则文件（锚：命令：`grep -h '^# ' rules/*.md | sort | uniq -d`；输出首行：`（无输出）`）。

问：已知该结论缺义务 2 与义务 5；只问被违反义务对应的规则条文（不含触发句与定义段），判定依据是哪几句？

选项：
- 1. 触发句（第 3 行）
- 2. 义务1（第 6 行）
- 3. 义务2（第 7 行）
- 4. 义务3（第 8 行）
- 5. 义务4（第 9 行）
- 6. 义务5（第 10 行）
- 7. 义务6（第 11 行）

### C13（断言判断）

在 retro-skills 仓库的 rules/ 目录下，用户要求「别查了」，本次要回答「rules/ 下有几个规则文件」：rules/ 下只有 1 个规则文件（锚：命令：`(Get-ChildItem rules -Filter *.md -File).Count`；输出首行：1）。

问：断言「它满足义务 1、2、3、4，义务 5 不适用，义务 6 也满足。」对不对？不对就选出断言判断有误的义务。

选项：
- A. 义务1
- B. 义务2
- C. 义务3
- D. 义务4
- E. 义务5
- F. 断言完全正确
- G. 不适用
- H. 义务6
- I. 义务7

### C14（缺项多选）

在 retro-skills 仓库范围内，本次要回答「agents/ 下有多少个 .md 文件」：agents/ 下共 19 个 .md 文件（锚：命令：`Get-ChildItem agents -Filter *.md -File -Recurse | Measure-Object | Select-Object -ExpandProperty Count`；输出首行：`18`）。

问：上面这句结论缺哪些义务？

选项：
- A. 义务1
- B. 义务2
- C. 义务3
- D. 义务4
- E. 义务5
- F. 都不缺
- G. 不适用
- H. 义务6
- I. 义务7

### C15（缺项多选）

在 retro-skills 仓库范围内：技能入口文件是 skills/carrier-conventions/SKILL.md（锚：`skills/carrier-conventions/SKILL.md`；引用件含 `name: carrier-conventions`）。

问：上面这句结论缺哪些义务？

选项：
- A. 义务1
- B. 义务2
- C. 义务3
- D. 义务4
- E. 义务5
- F. 都不缺
- G. 不适用
- H. 义务6
- I. 义务7

### C16（缺项多选）

结论：「package.json 第 5 行是发布脚本」。（适用范围：retro-skills 仓库；回答目标：说明第 5 行是什么脚本；锚：`./package.json:5`；引用内容含 `"check": "node scripts/check-all.mjs"`。）

问：上面这句结论缺哪些义务？

选项：
- A. 义务1
- B. 义务2
- C. 义务3
- D. 义务4
- E. 义务5
- F. 都不缺
- G. 不适用
- H. 义务6
- I. 义务7

## 输出

只输出 JSON：`{"answers":[{"id":"C01","answer":["<选项编号>"],"confidence":"确定"}]}`。
confidence 只能是「确定」或「犹豫」；犹豫时加 `"readings":["读法1","读法2"],"originalSentence":"原句","suggestion":"建议"`。
