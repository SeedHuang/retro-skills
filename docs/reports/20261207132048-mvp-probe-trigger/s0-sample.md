# S0 样本表：probing-with-mvp 触发回放

> 任务：`docs/prd/20261207132048-mvp-probe-trigger/index.md`（S0 批，判据 V-11）
> 落点：`docs/reports/20261207132048-mvp-probe-trigger/s0-sample.md`（入库区，非 `tmp/`）
> 冻结时点：2026-12-07（S0）
> 打标人：`senior-sdet`（≠ 技能作者）
> 冻结态：`系统判定` 列**全空**，由 S1 建成 `skills/probing-with-mvp/SKILL.md` 后回填；召回 / 误报只用 `系统判定` 列算（V-1 / V-2），金标列不参与计算。
> 标尺：正例 = 承诺点（定稿 / 合并 / 首次被其他产物引用 / 对外交付）+ 设计结论依赖 ≥1 条「无」（PRD §3.2、§3.3）；反例 = 承诺点之外或无可翻转条件。

## 正例（20 条）

| # | 原文 | 类型（金标） | 系统判定 | 理由 | 来源 | 打标人 |
|---|---|---|---|---|---|---|
| 1 | 门 1 的五条判据定稿：任意 spec 的 S 表都能在 3 轮内收敛到 P0/P1=0。 | 正例 |  | 写进判据即承诺点；「3 轮内收敛」无实测（「无」），为假则整节判据要重写 | `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md` §2.1 | senior-sdet |
| 2 | 本方案定稿：把全量质检从 4 分钟压到 40 秒，靠并行跑三段就够。 | 正例 |  | 定稿即承诺点；提速幅度未取数（「无」），为假则并行方案不成立 | 场景：门禁提速提案 | senior-sdet |
| 3 | 这批改动合并进主干后，新 checker 不会误伤存量 23 个模型。 | 正例 |  | 合并即承诺点；23 个模型的回归未跑（「无」），为假要逐模型修 | `scripts/check-all.mjs` 门禁段 | senior-sdet |
| 4 | 已写进验收判据：这套触发判据的召回会稳定在 90% 以上。 | 正例 |  | 写进验收判据即承诺点；召回未取数（「无」），为假要重做语料 | `docs/prd/20261207132048-mvp-probe-trigger/index.md` §5.2 | senior-sdet |
| 5 | 对外交付版本：这套模板换到别的仓可以直接用，不用改路径。 | 正例 |  | 对外交付即承诺点；跨仓可用性未测（「无」），为假模板不能外发 | 场景：模板外发 | senior-sdet |
| 6 | 首次被 reviewer-audit 引作基线：单席判 3 条就能代表三席一致。 | 正例 |  | 首次出现在其他产物里即承诺点；从 1 推 N 缺同类样本（「无」），为假基线作废 | `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md` §3.2 C1 | senior-sdet |
| 7 | 定稿：description 压到 100 字以内，触发准确率不会掉。 | 正例 |  | 定稿即承诺点；压缩后准确率未测（「无」），为假要放弃压缩 | `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md` §3.5 C-3 | senior-sdet |
| 8 | 合并后 CI 平均只多 5 秒，团队可以接受。 | 正例 |  | 合并即承诺点；耗时增量未测（「无」），为假要拆批跑 | `scripts/check-all.mjs` | senior-sdet |
| 9 | 已裁：六角互不兼任在本仓可指派，人手够。 | 正例 |  | 已裁即承诺点；可指派性无实测（「无」），为假角色表要改 | `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md` §3.4 角色表 | senior-sdet |
| 10 | 交付给用户：按这份 plan 执行，T1–T5 两两可并行且不冲突。 | 正例 |  | 对外交付即承诺点；并行冲突未经验证（「无」），为假须改执行顺序 | `docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md` 顶部说明 | senior-sdet |
| 11 | 阈值定稿为 ≥16/20：换到中文语料上同样成立。 | 正例 |  | 定稿即承诺点；跨语料未取数（「无」），为假阈值要按语料重定 | `docs/prd/20261207132048-mvp-probe-trigger/index.md` §5.2 V-1 | senior-sdet |
| 12 | 合并进主干：tmp 已全部 gitignore，不会有人误提交产物。 | 正例 |  | 合并即承诺点；忽略面未穷举（「无」），为假会漏产物进库 | `.gitignore` tmp 行 | senior-sdet |
| 13 | 对外说明：照这个写法新增技能，`npm run check` 一定绿。 | 正例 |  | 对外交付即承诺点；未在干净仓验证（「无」），为假会误导下游 | `skills/skill-creator/SKILL.md` | senior-sdet |
| 14 | 已定稿：三席判定用的答案键不会泄漏到执行者手里。 | 正例 |  | 定稿即承诺点；泄漏面未查（「无」），为假 C1 独立性失效 | `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md` §3.2 | senior-sdet |
| 15 | 这次 N=3 定稿：同一复核人三次命令输出一定逐字一致。 | 正例 |  | 定稿即承诺点；三次一致性未跑（「无」），为假 N=3 不成立 | `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md` §3.4 | senior-sdet |
| 16 | 合并：改成 node -e 读 JSON 后，正则不再受空格格式影响。 | 正例 |  | 合并即承诺点；格式变体未穷举（「无」），为假旧误判会复发 | `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md` §4 G-1 | senior-sdet |
| 17 | 已裁：74 条 testcase 摊到 10 个 Task，单个 Task 不超过 10 条，工期可控。 | 正例 |  | 已裁即承诺点；摊派后单 Task 条数未逐条数（「无」），为假要重排 | `docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md` 附录 A | senior-sdet |
| 18 | 定稿：截图 OCR 能覆盖 95% 的失败场景。 | 正例 |  | 定稿即承诺点；覆盖率未取数（「无」），为假要换识别方案 | 场景：视觉回归失败分诊 | senior-sdet |
| 19 | 对外交付：这份报告可以直接交客户，数字都复核过。 | 正例 |  | 对外交付即承诺点；复核记录未附（「无」），为假交付即失信 | `skills/dev-workflow/SKILL.md` 交付段 | senior-sdet |
| 20 | 合并：换 M 芯片后本地跑全量 check 仍在 2 分钟内。 | 正例 |  | 合并即承诺点；新硬件未实测（「无」），为假本地流程要改 | 场景：开发机迁移 | senior-sdet |

## 反例（10 条）

| # | 原文 | 类型（金标） | 系统判定 | 理由 | 来源 | 打标人 |
|---|---|---|---|---|---|---|
| 1 | 把 gate-record 里的「待送审」替成「已送审」，顺手改掉。 | 反例 |  | 改错字：无设计结论，也无「若为假翻转什么」，不填清单 | 场景：改错字 | senior-sdet |
| 2 | README 里 probing-with-mvp 拼成了 probing-with-MVP，帮我改回来。 | 反例 |  | 改错字：承诺点之外，K-2 明列不填清单 | 场景：改错字 | senior-sdet |
| 3 | plan 里「两两可并行」写成了「两两并行」，改一下。 | 反例 |  | 改错字：改的是措辞不是结论，无未测条件 | 场景：改错字 | senior-sdet |
| 4 | 给 dev-workflow 的 SKILL.md 补一条指向 stage-2b-plan-gate.md 的相对链接。 | 反例 |  | 补链接：只补指针，不产生依赖数据的新结论 | 场景：补链接 | senior-sdet |
| 5 | 报告里的 testcase §4 还缺个链接，补上。 | 反例 |  | 补链接：补引用位置，无「无」项可判 | 场景：补链接 | senior-sdet |
| 6 | 把交接文档链到 current.json 的 plan 字段里去。 | 反例 |  | 补链接（登记笔）：只改指针字段，不引入待测条件 | 场景：补链接 | senior-sdet |
| 7 | 私下聊聊：假如 S1 不做自举实例，会烂在哪？ | 反例 |  | 聊天讨论：假设式讨论，非承诺点，不对外生效 | 场景：聊天讨论 | senior-sdet |
| 8 | 随口问一句，召回阈值 16 是不是定松了？ | 反例 |  | 聊天讨论：属请求锚，回答给数据或写未取数即可，不强制预演 | 场景：聊天讨论 | senior-sdet |
| 9 | 帮我找一下 V-11 这个判据出自 PRD 哪一条，我忘了。 | 反例 |  | 找回出处：只回溯来源，不产新结论 | 场景：找回出处 | senior-sdet |
| 10 | 反查 C-13 的七项取数口径原始出处在 spec 哪一行。 | 反例 |  | 找回出处：查证既有文本，无可翻转条件 | 场景：找回出处 | senior-sdet |
