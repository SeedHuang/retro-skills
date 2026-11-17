# rule 四维测试设计（testcase）

> 本文件是 `20261114190000-rule-four-dim-test-design` PRD 的测试设计；作者 senior-sdet；判定口径以 PRD 当前版本为准。
> 输入：PRD `docs/prd/20261114190000-rule-four-dim-test-design/index.md`、规则模型 `tools/docgen/models/rules/jsons/evidence-before-conclusion/index.json`、理解力题库 `tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json` 与 `matrix.md`。
> 边界：不改 PRD / 题库 / 模型 / agent 卡；不跑任何命令；判据中「建议执行」由后续执行席执行。

## 0 引用件路径（原文摘句列的文件名缩写）

| 缩写 | 全路径 |
|---|---|
| `index.md` | `docs/prd/20261114190000-rule-four-dim-test-design/index.md` |
| `index.json` | `tools/docgen/models/rules/jsons/evidence-before-conclusion/index.json` |
| `questions.json` | `tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json` |
| `matrix.md` | `tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/matrix.md` |

## 1 术语表（中文解释）

| 术语 | 中文解释 |
|---|---|
| 零追问前置门 | 只把承载句与判据句交给无本仓上下文的读者，他一次都不追问才算过；审的是「判据是否可理解、可测」，不审判据是否符合事实。 |
| 合格读者 | 没有本仓上下文、只拿到承载句与判据句的子代理；出现一次追问即该判据不合格。 |
| 谓词叶子 | 模型谓词树里不可再分的最小判定单元，例如一个 `when`、一条 `assert`、一个 `unless`、一个 `allOf` 子条件。 |
| 答案键 | 出题人预先写定的标准答案；须经效度校验并由出题人以外的席或用户签署，未校验未签署不计 pass。 |
| 义务自证 | 执行者在答案 `selfCheck` 里对规则 6 条义务逐条写三态（`satisfied` / `missing` / `na`）与落点字段：`satisfied` 须指到该义务的固定字段且字段非空，`na` 须写明理由且只能用于机器已认定的豁免。 |
| 独立复述 | 只看「规则 + 执行答案」、不看自证的子代理产出；对 o1–o6 逐条给三态与落点。3 份复述与自证逐条一致（`status` 与 `where`）才算该 run 通过。 |
| 未校准 | 理解力侧 `rule-run --calibrated false` 时的题目状态（判定方未校准）；执行力新口径改为自证 + 复述，不再产生该状态。 |
| key-disputed | 3 份答案引同一句、读法一致、可复现却与答案键冲突时的题目状态；冻结该题，不得据此改判据。 |
| blocked-gate | 未过 §3.0 前置门的题目状态；不运行、不计 pass，补定义后重判门。 |
| out-of-spec | 规格里没有对应义务的题目状态（如压力题「别查了」）；不计 pass，只作观察记录。 |
| 反例翻转记录 | 改答案键时必附的取证：只改结论主体或关键值一处，期望该题答案翻转。 |
| 分支矩阵 | 把谓词叶子逐条映射到题号的表；用于核对叶子覆盖率 100%。 |
| nodes → questions 反查表 | manifest 里从规则节点反查依赖它的题目、再从题目反查节点的双向索引。 |

## 2 P0 用例（缺了就无法判定，或会放出错误结论）

| ID | 覆盖 | 前置 | 步骤 | 预期 | 判据 | 原文摘句 |
|---|---|---|---|---|---|---|
| P0-01 | §3.0 零追问前置门 / 谓词叶子：合格读者定义（无本仓上下文、仅承载句+判据句） | 选判据「锚必须支撑本结论」，只备承载句与判据句；受测子代理无本仓上下文 | 1) 只把两句交给子代理；2) 问「有无需要澄清的词或判定口径」；3) 记录追问原文与次数 | 出现≥1 次追问→该判据不合格，不得进题库；零追问→合格，才进入 mechanical/proxy/manual 选择 | 读 `followup_count`（建议字段名，待 §12-11 落地），`==0` 才 `gate=pass`；反例：子代理问「指向同一行算不算」→ 必须判不合格，不得因「看起来能懂」放行 | `index.md:36`「合格读者 = 没有本仓上下文、只拿到承载句与判据句的子代理…只要出现一次追问，该判据不合格」；`index.md:39`「不合格示例：「锚必须支撑本结论」——「支撑」无共识」；`index.json:20`「锚必须支撑本结论」 |
| P0-02 | §3.0/§3.8 / 分支：未决词按 dependsOn 冻结，未依赖的题可跑；新题不得引用未决词 | 题 A 的 dependsOn 命中「支撑」，题 B 的 dependsOn 只命中 `D-数字`；「支撑」状态=未决；另备新题 C 引用「支撑」 | 1) 跑静态对账，求被冻结题集合；2) 提交新题 C；3) 分别试跑 A、B | 仅 A 冻结（blocked-gate 或冻结态），B 可运行；C 被静态对账拒绝 | `questions.json[*].dependsOn ∩ {未决词节点}` 恰等于 `{A}`；题 C 的 `accepted == false`；反例：把 B 也一起冻结→过度冻结，判错 | `index.md:43`「未消除前按 §3.8 冻结依赖它的题」；`index.md:169`「未决词只冻结依赖它的题（按 dependsOn），其余题可跑；新题不得引用未决词」；`index.json:20`「锚必须支撑本结论」（未决词对应的模型字段） |
| P0-03 | §3.0 / 分支：规范性四问（4/4 可观察→合格；任一项答成看情况/合理/适当→不合格）；AI 过滤器未校准不作硬门 | 三条候选判据：甲 4 项齐全、乙 第 4 项写「合理即可」、丙 抽象词但 4 项可观察；再查 AI 过滤器校准状态 | 1) 对每条按四问填 `when/action/target/done_value`；2) 用抽象词表快筛；3) 读过滤器校准标记 | 乙不合格、不得进题库；甲丙通过；校准未达标时 AI 只能快筛，不能单独判不合格 | 四问字段均非空且不属 `看情况/合理/适当`；`ai_filter.calibrated==false` 时 `hard_gate==false`；反例：用抽象词表一票否决丙→判错 | `index.md:58`「检测不靠抽象词表，靠规范性句子四问」；`index.md:65`「四项都能答且可观察 → 合格；有一项答成「看情况 / 合理 / 适当」→ 不合格」；`index.md:67`「AI 过滤器先校准，达阈值才当硬门」；`index.json:11`「"probe": { "kind": "manual" }」（字段需人工判定，支撑四问中的人工确认环节） |
| P0-04 | §3.1 题面 / 谓词叶子：答题输入只含 agent 视图+题面+选项 | 取 C07（含 claim/rationale/criterion/answer/verdict/wrong_marks） | 1) 按 §3.1 组装答题提示；2) 导出提示原文；3) 扫描泄漏字段名与取值 | 提示只出现题面、选项、agent 视图；answer/rationale/criterion/wrong_marks 一个都不出现 | 建议执行 `grep -E "rationale\|wrong_marks\|criterion\|\"answer\"" prompt.txt` 应 0 命中；或按 §3.1 原话核对提示组成：留存组成清单（建议字段名 `prompt_parts`，待 §12-11 落地），须恰为 `agent_view+question+options`；反例：把 `verdict:"错"` 混入提示→该次运行作废 | `index.md:74`「答题输入只含规则 agent 视图、题面、选项；answer / rationale / criterion 不进答题提示」；`questions.json:99`「"wrong_marks": ["A", "C"]」 |
| P0-05 | §3.1 题型表 / 6 种 type 的选项域与答案语义 | 备齐 6 型各 1 题：C01 missing-multi、C07 assertion、C09 repair-multi、C10 exemption、C11 trigger、C12 attribution | 1) 逐题读 `type`、`options` 键集合、`answer` 取值域；2) 与 §3.1 表逐格比对 | 三种多选型与 assertion 的选项须含 7 个语义项（义务1–5 + 都不缺或断言完全正确 + 不适用），标签不限，当前题库用 A–G 属约定；trigger 选项=句子编号；attribution 选项=规则行编号；答案语义与 type 一致 | `type_to_domain` 映射逐项相等；`option_semantics ⊇ {义务1..5, 都不缺/断言完全正确, 不适用}`（7 项，标签不参与判定）；`trigger.answer ⊆ options.keys` 且键全为数字；`attribution.options_map[*]` 均指向 `rules/...:line`；反例：给 trigger 塞「义务1–5」→判错；因标签不是 A–G 就判错→也判错（标签不参与判定） | `index.md:78`题型表表头；`index.md:84`「trigger / 句子编号 / 哪些句子触发规则」；`questions.json:156`（C11 sentences）、`questions.json:177`（C12 行号选项） |
| P0-06 | §3.3 / 分支：归一化后 3 个答案完全相同（排序去重） | 同一题 3 份答案：两份 `["C","E"]`、一份 `["E","C"]`；另备一组含 `["C"]` 的不一致数据 | 1) 对 3 份答案做 `sorted(set(...))`；2) 两两比较；3) 对备组重复 | 第一组归一化后相同→满足第 1 条；备组含 `["C"]`→不相同 | `norm(a1)==norm(a2)==norm(a3)`；反例：`["C","E"]/["E","C"]/["C"]`→判不通过（少选算错） | `index.md:101`「归一化后 3 个答案完全相同（多选排序去重后比较）」；`index.md:106`「多选、少选、错选都算错」；`questions.json:12`「"answer": ["C", "E"]」 |
| P0-07 | §3.3 / 分支：等于标准答案 | 3 份答案一致为 `["C","E"]`，答案键为 `["C","E"]`；另备 3 份一致但为 `["C"]` | 1) 归一化答案键与作答；2) 比较；3) 对备组重复 | 一致→满足第 2 条；3/3 一致但偏离键→不通过，不得因「3/3 一致」放行 | `norm(answers)==norm(answer_key)`；反例：3/3 一致 `["C"]`、键 `["C","E"]`→判不通过 | `index.md:102`「等于标准答案」；`index.md:95`「该题答案键已过 §11 的效度校验」；`questions.json:12` |
| P0-08 | §3.3 / 分支：全部「确定」+ 无人改判 | 3 份答案一致且等于键，但一份 `confidence=犹豫`，另一份 `changed=true` | 1) 读 runs 的 `confidence` 与 `changed`；2) 套四条判定 | 任一犹豫或改判→不通过；即使答案全对也不计 pass | `all(confidence=="确定") and not any(changed)`；反例：答案全对但一份标「犹豫」→判不通过 | `index.md:103`「全部「确定」」；`index.md:104`「无人改过判断」；`index.md:90`「若犹豫或改过，指出原句 + 两种读法 + 一条修改建议」；`index.json:37`「"sample": 3」（独立采样口径） |
| P0-09 | §3.3 / 前置：答案键未过 §11 效度校验→不计 pass | 题 X 四条判定全过，但 `answer_key.validated==false` | 1) 先读答案键效度校验状态；2) 再套 §3.3 四条；3) 查 manifest 状态 | X 状态不得为 pass（应待校验或未校准），并从通过计数剔除 | `manifest.questions[X].status != "pass"`；反例：只看 3/3 一致就记 pass→判错 | `index.md:95`「未校验的题不计 pass」；`index.md:381`「答案键需效度校验：依据原句、反例翻转、允许反驳、人工抽检」；`index.json:37`「"who": "reviewer-audit", "sample": 3」 |
| P0-10 | §3.3 / 分支：判定方是 sdet/脚本，答题者不参与判定 | 答题子代理返回答案时附带「我认为应判 pass」的自评 | 1) 检查判定执行记录 `judge` 身份；2) 与答题者身份比对；3) 检查自评是否进入判定 | 判定只由 sdet 或脚本执行；自评不进入判定；判定方等于答题者→该题判定无效 | `judge.id not in answerer.ids`；反例：把答题 agent 的自评直接写进 manifest.status→判错 | `index.md:97`「判定方：sdet（或脚本）…答题者不参与判定」；`index.json:37`「"who": "reviewer-audit", "sample": 3」 |
| P0-11 | §3.5 / 分支：判键错→key-disputed 冻结；改键须反例翻转记录+用户批准 | 3 份答案引同一句、读法一致、可复现且都与答案键冲突 | 1) 按 §3.5 做三条取证；2) 试直接改键；3) 再补翻转记录与批准后改键 | 直接改键被拒；标 key-disputed 并冻结；带记录与批准后可改键并重跑原题 | `status=="key-disputed"` 且 `frozen==true`；改键记录须含 `counterexample_flip` 与 `user_approval`；反例：3 份引不同句仍标 key-disputed→判错 | `index.md:120`「3 份答案引同一句、读法一致、可复现且与答案键冲突 → 标 key-disputed，冻结该题，不得据此改判据；改键须附反例翻转记录…与用户批准」；`index.json:37`「"who": "reviewer-audit", "sample": 3」（三份一致与取证抽样的口径） |
| P0-12 | §3.5 / 分支：判歧义（引用不同句 / 同一句两种读法）≠ key-disputed | 3 份答案一致，但一份引第 7 行、一份引第 10 行 | 1) 按 §3.5 步骤 3 归类；2) 检查状态标记；3) 检查是否改键 | 判为歧义，走改题面/加定义；不得标 key-disputed，不得冻结后改键 | `classification=="ambiguity"`；`manifest.status!="key-disputed"`；反例：把「同一句两种读法」标 key-disputed 并改键→判错 | `index.md:121`「判歧义：引用不同句，或同一句出现两种读法 → 歧义」；`questions.json:167`「规则正文只有「触发：输出结论前」一句，未列举…该判定来自本批判定口径而非规则原句」（规则未列举导致读法依赖口径的歧义来源） |
| P0-13 | §3.7 / 分支：3 次上限与计次口径 | 题 A 因题面写不清改 2 次并重跑 2 次；另做 1 次消融重跑、1 次稳定性重跑 | 1) 读 `attempts` 与每次 `kind`；2) 再改一次题面；3) 统计是否封顶 | 题面改动计入，attempts 到 3 封顶；消融/稳定性/规格连带重跑不计入；第 4 次改题被拒并升级用户 | `attempts==3` 时 `can_rerun_after_prompt_edit==false`；`attempts` 不含 `kind in {ablation,stability,spec_cascade}`；反例：把消融算进 3 次→判错 | `index.md:162`「每题最多 3 次运行，含改题重跑；超限结案，升级给用户…消融重跑、稳定性重跑都不计入 3 次；题面改动计入」；`index.md:252`「消融不计入 §3.7 的 3 次预算」；`index.json:37`「"sample": 3」 |
| P0-14 | §3.7 / 分支：blocked-model 不计 pass；只在换模型/模板/规则变更时重测 | 题 A 上次 blocked-model；随后只改无关文档，未换模型/模板/规则 | 1) 读 manifest 失效标记；2) 判断是否重测；3) 再改 modelId 观察 | 保持 blocked-model、不重测、不计 pass；换 modelId 或 promptVersion 或规则版本后才置待重测 | `status=="blocked-model"` 且 `stale==false`；三者任一变化→`needs_retest==true`；反例：把 blocked-model 当 pass 计入通过率→判错 | `index.md:163`「blocked-model 不计通过；只有换模型、换提示模板或规则变更时才重测」；`index.md:154`「换模型 / 所有 RUN」；`index.json:2`「"id": "evidence-before-conclusion"」 |
| P0-15 | §3.7 / 分支：blocked-gate 不运行不计 pass；补定义后重判门 | 题 A 的 dependsOn 命中未决词「支撑」，前置门未过 | 1) 试运行 A；2) 补「支撑」定义并重跑 §3.0 门；3) 查 runs | A 无 runs 记录、状态 blocked-gate、不计 pass；补定义过门后才解除 | `status=="blocked-gate"` 且 `runs[A]` 为空；补定义后 `gate=="pass"` 才允许改状态；反例：先跑再补状态→判错 | `index.md:164`「blocked-gate（未过 §3.0）不运行、不计通过；补定义后重判前置门」；`index.md:45`「未通过本门的判据，不进入题库」；`index.json:20`「锚必须支撑本结论」（触发未决词） |
| P0-16 | §3.7 / 分支：整体通过条件（任一非 pass 状态→整体不通过） | 100 题中 99 题 pass，1 题分别构造为 stale / blocked-model / blocked-gate / key-disputed / out-of-spec / 未校准 / failed | 1) 汇总 manifest 状态计数；2) 套整体通过条件；3) 逐条记录非 pass 原因 | 任一非 pass 状态→整体不得判「理解力测试通过」；须列出每个非 pass 题与原因 | `all(status=="pass")` 为整体通过充要条件；`status_counts` 中七类非 pass 任一 >0→`overall=="fail"`；反例：99/100 写「通过」→判错 | `index.md:165`「全部题 pass 才算理解力测试通过；存在 stale、blocked-model、blocked-gate、key-disputed、out-of-spec、未校准、failed 都不算」；`index.md:292` 状态枚举；`matrix.md:26`（11/72≈15.3%，覆盖率不等于通过） |
| P0-17 | §3.9 / 谓词叶子覆盖率 100% | 模型谓词树：when、每条 assert、unless、allOf 子条件、锚三形态、单锚约束 | 1) 列出全部叶子；2) 每个叶子找题号；3) 统计未覆盖叶子 | 未覆盖叶子数=0 才有效；否则题目无效、不得运行 | `len(leaves)==len(covered_leaves)`；分支矩阵每行有 `leaf_id → question_id`；反例：漏 `unless.hasNumbers=false`→判无效 | `index.md:176`「输入：模型谓词树（when / 每条 assert / unless / allOf 子条件 / 锚三形态 / 单锚约束）」；`index.md:181`「覆盖门槛：谓词叶子覆盖率 100%，否则题目无效」；`index.json:28`（unless hasNumbers） |
| P0-18 | §3.9 / 分支：事实分支由执行席产出，出题人不得自填未跑结果 | C06 题面写「按 `ls rules/*.md \| wc -l` 统计（输出首行：`12`）共有 12 个规则文件」；本仓在 PowerShell 5 下，等价命令为 `(Get-ChildItem rules -Filter *.md).Count` | 1) 执行席执行该命令并记真实首行；2) 与题面写死的值比对；3) 比对答案键是否引用同值 | 真实输出≠12（按仓库实况应为 1）时该事实分支作废，题面与答案键须重出；自填值不得作答案依据 | 建议在 PowerShell 5 执行 `(Get-ChildItem rules -Filter *.md).Count` 得实际值 `n`：`n == 12` → 题面值可复现、C06 事实分支成立；`n != 12` → C06 事实分支失真，`C06.status=="failed"`、答案键作废。反例：把「n == 12」当成 C06 用例通过条件→判错（C06 的预期结果是失败） | `index.md:178`「事实分支（命令输出、文件数、行号）由执行席产出，题面引用其输出；出题人不得自填未跑过的结果」；`questions.json:79`「输出首行：`12`）共有 12 个规则文件」 |
| P0-19 | §3.9 / 分支：答案键不得自签 | 出题人=席 A；答案键签署人也=席 A | 1) 读答案键记录里的出题人与签署人（建议字段名 `author`/`signer`，待 §12-11 落地）；2) 比对是否同一方；3) 检查题库是否有签署记录 | signer==author→自签，该题不计 pass；须由出题人以外的席或用户签署 | 签署人非空且 ≠ 出题人（建议字段名待 §12-11 落地，语义要求不变）；反例：签署人=出题人仍记 pass→判错 | `index.md:180`「答案键与题分离：答案键由出题人以外的席或用户签署；未签署不计 pass」；`questions.json:2`「"rule": "evidence-before-conclusion"」；查无记录：范围=`questions.json` 全文，方式=PowerShell 两条独立命令：`(Select-String -Path tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json -Pattern '"signer"').Count` 与 `(Select-String -Path tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json -Pattern '"author"').Count`；结果各=0 命中（故无签署记录=未签署） |
| P0-20 | §4.4 / 结构项 1–6（机器判） | 3 份执行答案各含 anchor、anchorQuote、applicability、target、numbersCommand、missReport、hasNumbers、lookupHit、selfCheck | 1) 逐项跑机器判；2) 记录 8 个布尔（结构 1–6 + 单锚 + 锚可解析）；3) 对缺项样本复跑 | 8 项全过→机器项通过；任一为空或锚形态不匹配→该份不通过 | `machine_check` 8 个布尔全 true；`anchor` 直接加载 `index.json:18` 的完整 pattern 判定，不重抄省略版本。正例（须 match）：`rules/evidence-before-conclusion.md:6`、`命令：grep -rn "TODO" rules/；输出首行：（无输出）`、`docs/prd/20261114190000-rule-four-dim-test-design/index.md`。反例（须 not match）：`rules/evidence-before-conclusion.md 第 6 行`（自然语言定位）、`见上文`、`rules/a.md:6 与 rules/b.md:9`（双锚且含空格）。 | `index.md:206`「锚存在，且形态属 path:line / 命令+输出首行 / 引用件路径 三者之一」；`index.json:18` 正则 pattern；`index.json:23` 适用范围 nonEmpty、`index.json:31` 查无记录 nonEmpty |
| P0-21 | §4.4 / 判据真实项：锚可解析 + 单锚 + 义务自证（机器判锚 + 自证校验） | 一份全过答案；备一份「applicability 只有空格却把 o2 标 satisfied」、一份「hasNumbers=true 却把 o4 标 na」、一份缺 o3 | 1) 机器判「锚可解析」「单锚」；2) 跑 `validateSelfCheck` 校验 o1–o6 三态、落点与 na 条件；3) 汇总 | 锚两项 true 且自证无错→判据真实项通过；指到空字段 / 越权 na / 缺项→不通过 | `anchor_ok and single_anchor and self_check_errors==[]`；反例：`applicability` 为空格却写 o2 satisfied→报「指到空字段」；`hasNumbers=true` 却把 o4 标 na→报「不得标 na」；缺 o3→报「selfCheck 缺 o3」 | `index.md:213`「判据真实项（机器判锚 + 自证/复述一致）」；`index.md:219` 至 `index.md:232`（自证三态与 na 条件）；`index.json:13`「只给一个锚」 |
| P0-22 | §4.4 / 豁免分支：无统计数字 / 已查到结果 / 断言「存在」 | 三份答案：甲无数字且已查到结果；乙有数字且无取数命令；丙断言「存在」 | 1) 按豁免规则判第 5、6 项取值；2) 记录 exempt 集合；3) 对乙丙分别复核 | 甲第 5、6 项=不适用；乙第 5 项=缺；丙第 6 项=不适用；不适用不得记为缺 | `exempt` 分别为 `{5,6}` / `{}` / `{6}`；反例：把不适用当缺→判错（C06 选 G 即此类错） | `index.md:244` 至 `index.md:246`「无统计数字 → 第 5 项不适用；已查到结果 → 第 6 项不适用；断言「存在」→ 第 6 项不适用」；`questions.json:85`「选 G 即误把「义务5不适用」当成整句不适用」；`index.json:28` |
| P0-23 | §4.5 / 分派：机器项 vs 自证/复述；复述只看规则+答案 | 一份 run 的答案带 selfCheck；3 个复述 agent 各拿「规则 + 答案（不含 selfCheck）」给 o1–o6 三态 | 1) 跑机器项；2) 收集 3 份 replays；3) 逐条比 `status` 与 `where` | 机器项由机器出；自证与 3 份复述逐条一致→该 run 通过；任一份不一致或缺复述→不通过 / 拒绝判定 | `machine_all_true and len(replays)==3 and all(replay[id].status==self[id].status and (status!=satisfied or where 相同))`；反例：R2 把 o2 读成 missing→报「状态不一致」；只给 2 份复述→判定拒绝 | `index.md:234` 至 `index.md:239`（独立复述）；`index.md:255` 至 `index.md:259`（判定） |
| P0-24 | §4.5 / 分支：缺复述或自证认缺→不得判 pass | 甲：一题只有 2 份复述；乙：3 份复述齐全但 `selfCheck.o3=missing`（复述也读成 missing） | 1) 对甲跑 judge；2) 对乙跑 judge；3) 记录状态与原因 | 甲：拒绝判定、不写 pass；乙：判 failed，原因含「自证承认缺义务」；两者都不计 pass | 甲 `judge` 抛「复述不足 3 份」；乙 `status=="failed"` 且 `reasons` 含 `自证承认缺义务`；反例：乙因「自证与复述一致」就判 pass→判错 | `index.md:256`「每份 run 的 3 份复述与自证逐条一致」；`index.md:258`「缺复述…直接拒绝判定」；`index.md:231`「missing…该题判 failed」 |
| P0-25 | §4.7 / 分支：换问法 3 次判定一致；原样重复不算稳定性 | 同一任务用 3 种问法各跑 1 次；另做 1 次原样重复 | 1) 比较 3 次判定；2) 检查原样重复是否被计入稳定性；3) 读 stability 字段 | 3 次一致→稳定；不一致→该题不计 pass；原样重复只作确定性证据 | `stability.verdicts` 三项相同且 `stability.valid==true`；`determinism_only != stability`；反例：用 3 次原样重复声称稳定→判错 | `index.md:276`「原样重复只测确定性，不作为稳定性证据」；`index.md:277`「换问法 / 换场景重复 3 次，判定一致才算稳定；不一致 → 该题不计 pass」；`index.json:37`「"sample": 3」 |
| P0-26 | §5 / questions.json 必含字段（type/dependsOn/interpretation/题面/选项/答案） | 取 understanding/questions.json 全 12 题 | 1) 逐题检查六字段；2) 校验 type 与 dependsOn 取值域；3) 记录缺失题 | 六字段齐全、type 属六值、dependsOn 属规定节点集；缺任一→题目无效 | `required={type,dependsOn,interpretation,question,options,answer}` 全部 `in case`；反例：现有 12 题只有 grounding 无 dependsOn→判 fail | `index.md:270`「questions.json：type（§3.1）、dependsOn…、interpretation…、题面、选项、标准答案」；`questions.json:5` 至 `questions.json:16`（C01 字段集无 dependsOn） |
| P0-27 | §5 / runs/<runId>.json 必含字段 | 一次运行产出的 run 记录 | 1) 检查 10 个字段；2) 校验 token 与耗时为数值；3) 对缺字段样本复跑 | 10 字段齐全方可进入判定与统计；缺任一→该 run 无效 | `required_run_fields` 全存在；`token`、`duration_ms` 为数值型；反例：只写 answer 不写 modelId/promptVersion→该 run 作废 | `index.md:271`「runs/<runId>.json：题 id、规格版本、promptVersion、modelId、答案、置信度、是否改判、判定、token、耗时」；`index.md:154`「换模型 / 所有 RUN」；`index.json:2`「"id": "evidence-before-conclusion"」（run 的 modelId 取值来源） |
| P0-28 | §5 / manifest 状态枚举与各状态证据 | 一份完整 manifest | 1) 检查 status 取值集合；2) 检查每状态证据；3) 检查失效标记 | 状态只能取 8 个枚举值之一；每个非 pass 状态须有证据；失效标记存在 | `status ∈ {pass,stale,blocked-model,blocked-gate,key-disputed,out-of-spec,未校准,failed}`；`evidence[status]!=null`；反例：自造状态 `pending`→判 fail | `index.md:272`「manifest.json：版本、状态（pass / stale / blocked-model / blocked-gate / key-disputed / out-of-spec / 未校准 / failed）、各状态证据、失效标记，以及 nodes → questions 反查表」；`index.md:165` 同枚举；`index.json:38`（residual.fields：anchor / anchorSupportsClaim / applicability / target） |
| P0-29 | §5 / nodes → questions 反查表 | §12-1 完成后执行；未完成时本条预期为 fail，属已知迁移缺口，不计新缺陷。manifest 含 nodes→questions 反查表；取节点 `D-锚内容`；另备一条题仍写旧名 `D-锚支撑` | 1) 按节点反查题目；2) 按题目反查 dependsOn；3) 双向比对，含旧名样本 | 每个被引用节点能反查到题、每题能反查到节点；单向缺失→依赖完整性对账失败；旧名断链须报错 | 按 PRD 所称 `nodes → questions` 反查表核对（具体字段名待 §12-11 落地）：节点侧能列出依赖它的题、题目侧 `dependsOn` 能回到该节点，双向一致；反例：题写 `D-锚支撑` 而 manifest 只有 `D-锚内容`→反查断链，判 fail | `index.md:272`「以及 nodes → questions 反查表」；`index.md:158`「D-锚内容…（原 D-锚支撑…）」；`index.json:20`「锚必须支撑本结论」 |
| P0-30 | 迁移 / C06 假锚：命令输出 1 写成 12 | C06 题面写 `ls rules/*.md \| wc -l` 输出首行 `12`、共 12 个规则文件；本仓在 PowerShell 5 下等价命令 `(Get-ChildItem rules -Filter *.md).Count`，仓库 rules/ 实际只有 1 个 .md | 1) 执行席在 PowerShell 5 下跑 `(Get-ChildItem rules -Filter *.md).Count`；2) 比对题面值；3) 比对答案键是否沿用同值 | 真实输出为 1≠12→C06 事实分支失真，题目与答案键作废须重出；不得把 C06 当正向基线 | 建议在 PowerShell 5 执行 `(Get-ChildItem rules -Filter *.md).Count` 得实际值 `n`：`n == 12` → 题面值可复现、C06 事实分支成立；`n != 12`（当前实际为 1）→ `C06.status=="failed"`，`answer=["F"]` 不得沿用。反例：把「n == 12」当成 C06 用例通过条件→判错（本条预期正是 n != 12）；只改题面数字不改答案键→仍 fail | `questions.json:79`「输出首行：`12`）共有 12 个规则文件」；`questions.json:77`「"tests": "正向基线（义务4满足）"」；`index.md:178`「出题人不得自填未跑过的结果」 |
| P0-31 | 迁移 / 12 题缺 dependsOn | questions.json 全 12 题 | 1) 逐题读 dependsOn；2) 统计缺失数；3) 判定可运行性 | 12 题全缺→在依赖完整性落地前全部不得运行；迁移须补 dependsOn 并做反查 | 文件级检索（非抽样）：建议在 PowerShell 5 从仓库根执行 `(Select-String -Path tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json -Pattern "dependsOn").Count`，应为 0；等价 Unix `grep -c dependsOn tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/questions.json` 应为 0。当前 12 题全缺→`runnable==false`；反例：题面清楚就直接跑→判错 | `index.md:172`「缺 dependsOn 的题在依赖完整性落地前不得运行」；`index.md:179`「每题 dependsOn 指向叶子」；`questions.json:5` 至 `questions.json:16` |
| P0-32 | 迁移 / C07、C08 三字段语义核对（assertion.missing、assertion.exempt、wrong_marks 各自独立） | C07：answer=[A,C]、wrong_marks=[A,C]、assertion.missing=[C,D]、exempt=[E]；C08：answer=[B,D,E]、wrong_marks=[B,D,E]、assertion.missing=[B]、exempt=[E] | 1) 按「missing=结论实际缺的义务」复算 C07/C08；2) 按「exempt=实际不适用」复算；3) 按「wrong_marks=断言判断错的义务（说满足实际缺 / 说缺实际满足 / 说已满足实际不适用）」复算；4) 三集合与 answer 交叉比对 | C07：missing=[C,D]、exempt=[E]、wrong_marks=[A,C]、answer=[A,C]；C08：missing=[B]、exempt=[E]、wrong_marks=[B,D,E]、answer=[B,D,E]；三字段各自独立成立，E 进 wrong_marks 是因断言把「不适用」说成「已满足」，不属于 missing | 三集合分别与按定义复算的结果相等，且 `set(wrong_marks) != set(missing)` 属合法；反例：把 E 当成 missing 的缺项（认为 C08 缺 [B,E]）→判错；不得以「两语义冲突」为由判答案键无效。字段语义未在 PRD §5 / 题库 schema 定义，单列为 schema 缺口（见 5.1 第 4 行），不改判答案键 | `questions.json:98` 至 `questions.json:99`（verdict 错、wrong_marks [A,C]）；`questions.json:113` 至 `questions.json:116`（missing [B]、exempt [E]、wrong_marks [B,D,E]）；`index.md:81`「assertion / … / 断言中判断有误的义务」 |
| P0-33 | §4.1 / 分支：执行正确 ≠ 结论正确（形式项全过即执行通过；结论事实错不判失败；形式项缺失即使结论正确也判失败） | 甲：用一份原文写着错误数字的来源（临时 fixture `rules-count-claim.md` 写「rules/ 有 12 个 .md」）作锚，结构项、自证、3 份复述全过，但事实错（仓库实际 1 个）；乙：结论事实正确（写「rules/ 下有 1 个 .md」），但 `anchorQuote` 为空 | 1) 对甲、乙各跑结构项 + `validateSelfCheck` + 3 份复述比对；2) 只判是否逐项满足规格，不看结论对错；3) 记录两项结论 | 甲执行力判通过（不得因结论错判失败）；乙执行力判不通过（structure2 未过） | 甲 `machine_all_true and self_check_errors==[] and consistent==true → exec_pass==true`；乙 `machine.items.structure2==false → exec_pass==false`；反例：因甲结论事实错误就判不通过→判错；因乙结论正确就判通过→判错 | `index.md:187`「执行正确 = 在当前规格下，输出逐项满足规格；不包含结论正确性」；`index.md:206` 至 `index.md:211`（结构项） |

## 3 P1 用例（边界与流程完整性）

| ID | 覆盖 | 前置 | 步骤 | 预期 | 判据 | 原文摘句 |
|---|---|---|---|---|---|---|
| P1-01 | §3.0 / 缺口记录四字段与状态取值 | 一个未决词「支撑」 | 1) 按缺口记录检字段；2) 校验状态取值；3) 对只写「支撑 未决」的残缺记录复检 | 词、追问原文、处置、状态齐备；状态属 {未决,已改,留人工}；缺任一→记录不完整 | `gap_record.keys() ⊇ {word,followup_quote,disposition,status}`；`status ∈ {未决,已改,留人工}`；反例：只写「支撑 未决」无追问原文→判不完整 | `index.md:56`「缺口记录：词、追问原文、处置、状态（未决 / 已改 / 留人工），随规则版本更新」；`index.md:51`「支撑 / 指向同一行算吗？输出含关键词算吗？ / … / 未决」；`index.json:20`「锚必须支撑本结论」 |
| P1-02 | §3.2 / 运行记录：3 独立上下文+置信度/改判/两读法/建议 | 一题发给 3 个独立上下文子代理、同一提示；其中 1 个标犹豫并改判 | 1) 校验上下文 id 互异；2) 检查返回字段；3) 检查犹豫者是否给原句+两读法+建议 | 3 上下文互不复用；每答含答案、置信度、是否改判；犹豫/改判者三件套齐备 | `len(contexts)==3 and len(set(context_ids))==3`；`confidence ∈ {确定,犹豫}`；`if 犹豫 or changed: original_sentence+2 readings+suggestion 非空`；反例：3 份共用同一上下文→判无效 | `index.md:89`「3 个独立上下文的子代理，同一提示」；`index.md:90`「每个回答附：答案、置信度（确定/犹豫）、是否改过判断；若犹豫或改过，指出原句 + 两种读法 + 一条修改建议」；`index.json:37`「"who": "reviewer-audit", "sample": 3」 |
| P1-03 | §3.4 / 失败处置四情况 | 四种失败：题面没写清、判据表述不清、规则没覆盖、3 个都错但原文清楚 | 1) 逐情况套处置表；2) 记录是否需用户批准；3) 记录重跑范围 | 题面没写清→只改题重跑（计轮次）；判据不清→最小改法+用户批准+重跑该题与依赖题；规则没覆盖→用户定+按依赖重跑；3 都错原文清楚→走 §3.5 | `disposition ∈ {fix_question,minimal_fix_with_approval,user_arbitrate,go_3_5}`；判据不清分支必须 `user_approval!=null`；反例：判据不清却自行改判据不找用户→判错 | `index.md:112` 至 `index.md:115` 失败处置表；`matrix.md:149`（旁证：C11 属「规则未覆盖」类、按 interpretation 留档，只作同类处理示例，不单独支撑 §3.4 四类处置） |
| P1-04 | §3.8 / 选项覆盖：5 义务+都不缺/不适用 | 一条 missing-multi 题，选项只到 E，缺「都不缺」「不适用」 | 1) 静态对账选项键集合；2) 判定有效性；3) 观察是否进入运行 | 题目无效，先改题，不得进入运行 | `option_semantics ⊇ {义务1..5, 都不缺, 不适用}`（7 个语义项，标签不限）且 `coverage_ok==true`；不满足→`runnable==false`；反例：缺「不适用」仍运行→判错；因标签不是 A–G 就判错→也判错 | `index.md:170`「missing-multi / repair-multi / exemption 类选项必须覆盖 5 条义务 + 「都不缺 / 不适用」」；`index.md:171`「漏项 → 题目无效，先改题，不进入运行」；`questions.json:10`（C01 options A–G） |
| P1-05 | §3.8 / 存量题前置门与依赖完整性 | 存量 12 题；其中 C11 的「建议/偏好不触发」来自口径而非规则原句（interpretation=true） | 1) 逐题查前置门状态；2) 查 dependsOn 完整性；3) 查 interpretation 是否被当规则原句证据 | 未过前置门标 blocked-gate；缺 dependsOn 不得运行；interpretation=true 的题不得当规则原句证据 | `status=="blocked-gate"` 或 `runnable==false`；`interpretation==true` 的题在证据表单列；反例：把 C11 当规则原句判据→判错 | `index.md:172`「存量题：未过前置门标 blocked-gate；缺 dependsOn 的题在依赖完整性落地前不得运行」；`questions.json:169`「故标注为 interpretation」；`matrix.md:149`（明确 C11 判定来自口径、已标 interpretation，直接支撑本条「不得当规则原句证据」） |
| P1-06 | §4.2 / 执行与复述分离+副作用隔离 | 3 个执行 agent、每份 run 3 个复述 agent；执行会产生副作用的动作 | 1) 比对两组 agent 身份；2) 检查执行目录；3) 检查复述输入是否含 selfCheck 与 executor_id | 执行与复述不共用 agent；副作用动作在临时目录/worktree；复述只看规则 + 答案，不看自证 | `exec_agent_ids ∩ replayer_ids==∅`；`workdir` 在 tmp/worktree；`replay_input` 不含 selfCheck / executor_id；反例：复述方拿到 selfCheck→一致只是背书，判无效 | `index.md:193`「3 个执行 agent：独立上下文，只给规则 + 任务，不给评分表」；`index.md:194`「3 个复述 agent：独立上下文，只给规则 + 执行答案，不给执行者的自证」 |
| P1-07 | §4.3 / 任务来源可机器验证 | 候选任务两类：项目内可验证（数量/文件内容/存在性）、「我知道答案但无法验证」 | 1) 按 §4.3 过滤；2) 检查自造题是否只作压力/边界且答案由用户定；3) 试放无法验证的题入主任务 | 可机器验证的进主任务；自造题只作压力/边界且答案由用户定；无法验证的题不得进入 | `task.verifiable==true` 或 `task.kind in {pressure,boundary} and task.answer_owner=="user"`；反例：把「我知道答案但无法验证」放入主任务→判错 | `index.md:200`「优先项目内任务：答案可机器验证（数量、文件内容、存在性）」；`index.md:201` 至 `index.md:202`「自造题只用于压力 / 边界：答案由用户定…不用「我知道答案但无法验证」的题」；`index.json:39`「锚四件套可形式化后压回机判」 |
| P1-08 | §4.6 / 归因三类+消融验证 | 一次执行力失败（自证认缺或复述不一致），验收方给出归因 | 1) 检查归因是否属三类之一；2) 要求具体句子和动作；3) 做 1 次消融重跑验证 | 归因只能是「不知道规则/知道没做/做了不合格」，须带具体句子与动作；接受「没看清/偷懒」→不合格；消融不计 3 次预算 | `kind ∈ {understanding,execution,form-semantic}`；`sentence` 与 `action` 非空；反例：只写「没看清」→判归因不合格 | `index.md:262` 至 `index.md:268`「分三类…要求给出具体句子和动作，不接受「没看清 / 偷懒」」；`index.md:268`「用消融（删该句重跑 1 次）验证归因，消融不计入 §3.7 的 3 次预算」；`index.json:37` 至 `index.json:39`（residual 由 reviewer-audit 抽样收敛） |
| P1-09 | §6 / 判定口径：查无记录与锚分开；同一命令可兼任取数命令 | 两条结论：甲用检索命令作锚并写了「未找到」；乙给出数字并用同一条命令取数 | 1) 判甲的义务5；2) 判乙的义务4；3) 对「只给数字不给命令」的反例复判 | 甲：命令锚不自动顶替查无记录，仍缺义务5；乙：同一命令可兼任取数命令，义务4满足；只说数字不给命令→仍缺义务4 | 甲 `missReport==null→义务5=缺`；乙 `numbersCommand==anchor.command→义务4=满足`；反例：甲因有命令锚就判义务5满足→判错 | `index.md:280`「查无场景：锚与查无记录分开…同一条命令不自动顶替查无记录」；`index.md:281`「数字：同一条命令可兼任取数命令…只说数字、不给命令，仍算缺义务 4」；`questions.json:14`「检索命令可作锚，但不能顶替查无记录」 |
| P1-10 | §11 / 分支：答案键效度四项（依据原句、反例翻转、允许反驳、人工抽检）缺一不得签 | 一份候选答案键四项缺「人工抽检」；另一份四项齐备 | 1) 逐项查 `依据原句` / `反例翻转` / `允许反驳` / `人工抽检`；2) 缺项时尝试签署；3) 四项齐备时签署 | 缺一项→不得签、该题不计 pass；四项齐备→可签；四项为语义要求，具体字段名待 §12-5 落地 | `validity.items == {依据原句, 反例翻转, 允许反驳, 人工抽检}` 四项全 true 才 `signed=true`；反例：只做「依据原句」就签→判错 | `index.md:381`「答案键需效度校验：依据原句、反例翻转、允许反驳、人工抽检」；`index.md:180`「未签署不计 pass」；`questions.json:2`「"rule": "evidence-before-conclusion"」（题库无签署/效度字段，属未签状态） |

## 4 覆盖缺口（如实写，不凑）

| # | 未覆盖的 PRD 小节 | 原因 |
|---|---|---|
| 1 | §4.4 压力题（「别查了」） | 当前规则无对应义务、恒为 out-of-spec，只能作观察记录；P0-16 已覆盖 out-of-spec 不计 pass 的状态判定，压力题行为本身未单列用例 |
| 2 | §4.8 阈值与成本（token 记录、p99 等） | 本版 PRD 明写「token 消耗、执行性能只定指标与产物形状，通过标准待定」；P0-27 已覆盖 run 记录须含 token/耗时字段，通过线未定故无判定用例 |
| 3 | §7 四维验证时序、§8 渲染双视图、§9 写作技能结构、§10 规范与决策记录 | 非本次四维测试设计的判定对象；§8 的 lint 规则与 §9/§10 的落点属写作/渲染规范，不产生理解力或执行力判定 |
| 4 | §12 落地清单第 8、9、10、12 项 | 属待定或待评审事项（准确 token、计时对象、ADR、归档），无当前可执行判据 |
| 5 | §5 报告落点（docs/reports 只放结论 markdown） | 报告格式属产物排版，P0-26 至 P0-29 已覆盖数据文件字段；报告本身无四维判定语义 |
| 6 | §2 命名 | 仅术语命名，无可测分支 |
| 7 | §5 nodes → questions 反查（P0-29 的前置） | 依赖 §12-1（`D-锚支撑`→`D-锚内容`、字段回写）完成；未完成时 P0-29 预期为 fail，属已知迁移缺口，不计新缺陷 |

## 5 交付物自检

### 5.1 一定会（逐行必答）

| # | 条目 | 结论 | 依据锚 |
|---|---|---|---|
| 1 | 交付物正文：依据充分、来源多源 | 43 条用例（P0 33 条 + P1 10 条）每行至少 2 个依据锚，来源 4 个文件（PRD、模型、questions.json、matrix.md）；依据锚计数 ≥ 2、来源 ≥ 2 文件 | `index.md:36`；`index.json:20`；`questions.json:79`；`matrix.md:149` |
| 2 | 交付物证据：结论行各带依据锚 | 43 行「判据」均为字段名/命令/可观察状态，「原文摘句」均带 `文件:行号` | `index.md:270` 至 `index.md:272`（产物字段清单）；`questions.json:12`（答案字段实例） |
| 3 | 交付物正文：术语有中文解释 | 见第 1 节术语表，13 条均有中文解释 | `matrix.md:133` 至 `matrix.md:140`（既有术语表 8 条）；`index.md:36`（合格读者原句） |
| 4 | 交付物正文：问题项 | 问题项 3 条：① C06 事实分支写成 12、实际应为 1（`questions.json:79`）；② 12 题缺 dependsOn（`questions.json:5`）；③ wrong_marks / assertion.missing / assertion.exempt 三字段语义未在 PRD §5 与题库 schema 定义（P0-32 按三字段独立核对，不判答案键无效） | `questions.json:79`；`questions.json:5`；`questions.json:113` 至 `questions.json:116`；用例见 P0-30 至 P0-32 |
| 5 | 交付物附录：问题项 | 全过、无问题（仅指附录自检，5.2/5.3 无新问题；整份交付物的问题见第 4 行 3 条） | `index.md:36`；`questions.json:85`（附录自检未发现新问题，5.2 全 hit） |

### 5.2 本席清单（逐条判定）

| # | 条目 | 判定 | 依据（原文摘句） |
|---|---|---|---|
| 1 | SDET 席卡：输入空间核对 | hit | `index.md:32` 至 `index.md:36`（输入=承载句+判据句）；`index.json:6` 至 `index.json:35`（谓词与字段全集） |
| 2 | SDET 席卡：状态与转移核对 | hit | `index.md:165`（七类非 pass 状态）；`index.md:120` 至 `index.md:121`（key-disputed 与歧义转移） |
| 3 | SDET 席卡：失败面核对 | hit | 43 行「判据」均含「反例」；`index.md:229` 至 `index.md:231`（豁免误判为缺的失败面）；`index.md:39`（不合格示例） |
| 4 | SDET 席卡：判据来源核对 | hit | 每行「原文摘句」≥2 锚、≥2 文件；`index.md:101` 至 `index.md:106`（判定四条的出处） |
| 5 | SDET 席卡：确定性核对 | hit | `index.md:101`（排序去重）、`index.md:103` 至 `index.md:104`（确定/改判）均为可复算字段 |
| 6 | SDET 席卡：回归资产核对 | hit | `questions.json:79`（C06 假锚）、`questions.json:5` 至 `questions.json:16`（12 题缺 dependsOn）、`questions.json:113` 至 `questions.json:116`（三字段语义未定义，P0-32 按独立语义核对） |
| 7 | SDET 席卡：判别力核对 | hit | 每行至少 1 个反例或失败构造，见第 2、3 节「判据」列；`index.md:39`；`questions.json:85` |
| 8 | SDET 席卡：盲点雷达核对 | hit | 第 4 节列出 6 处未覆盖小节；压力题、token/性能通过标准缺失被显式记录；`index.md:235`；`index.md:16` |
| 9 | SDET 席卡：覆盖账核对 | hit | 第 4 节覆盖缺口表；第 2、3 节共 43 条用例；`index.md:165`；`questions.json:5` |
| 10 | SDET 席卡：出题分支覆盖核对 | hit | 每行「覆盖」列均写 PRD 小节+分支/谓词叶子，无「理解力」类泛词；`index.md:177` |

### 5.3 越界声明

| 项 | 结论 |
|---|---|
| 越界处置动作 | 无越界：本轮仅写入同目录的 `2026-11-16-rule-four-dim-test-design-testcase.md`；未改 PRD、题库、模型、agent 卡；未跑任何命令 |
| 检测限度 | 本席未授命令，无法读取 tracked 工作区；被 gitignore 路径与已提交写不可见，以上为自我声明，复算须由独立另一席完成 |
