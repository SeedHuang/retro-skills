# rule 与 agent 的测试方案：文本可判定性与行为合规性分开测

> 状态：**待评审**（未生效，未接入 CI）｜创建：2026-11-14 11:42:41
> 来源：用户 2026-11-14 裁定「rule 和 agent 应该不同的思维测试方案」+ 2026-11-13/14 的实测数据
> 落点：本目录；判分机制在外部 CLI `scs`（`eval rule` / `eval agent` / `measure text`），流程编排在 `skills/rule-eval/`；rule 用例与阈值已随评测报告封存（见 §6），agent 用例仍在本目录 `fixtures/`
> 适用范围：本仓 `rules/` 的 DSL 投影（当前 1 份正式投影、4 份 dormant）与 `agents/` 的 18 张角色卡
> 回答目标：两套测试各测什么、怎么判、用什么命令取数
> 数字取数命令：见 §6 证据账；查无记录：agent 行为维度的批量负例尚未建库（见 §5 未决）

## 1 结论

- **rule 与 agent 必须用两套方案**：rule 是可判定的文本约束，agent 是行为体；前者测「读懂 / 执行 / 可核 / 成本」，后者测「边界 / 时机 / 产物 / 协议 / 稳定」。
- **旧四维评分（头部 / 层级 / 来源 / 引用）只保留为文档形态观测，不跨类型共用，也不作 rule 的及格线。**
- 判据：rule 的正确性可以逐条判定；agent 的正确性是「过程合规 + 结果合格」，不能靠卡片文本评分代替行为测试。
- 当前实测：rule 理解力 3/3、形式执行 2/2、语义可核 2/2（重录后；首录 1/2，假锚留档）、成本与性能均远低于建议线；agent 的确定性门禁全绿（`agents 18/18`），行为维度尚无批量负例。

## 2 为什么不能共用一把尺

| 对比项 | rule | agent |
|---|---|---|
| 被测物 | 一条判据文本 + 它的 DSL 数据 | 一张角色卡 + 它在任务中的行为 |
| 正确性定义 | 可判定：触发 / 豁免 / 违反项能对上 | 过程合规 + 结果合格：该介入时介入、不该动时不动 |
| 主要风险 | 歧义、不可执行、假证据、文本漂移 | 越权、漏做、抢跑、交付账不全、多轮漂移 |
| 通过标准 | 场景判定全对 + 义务字段齐 + 锚可核 | 边界零越权 + 时机对 + 产物完整 |
| 不适用 | 行为回放、权限对抗 | 用文档评分代替行为测试 |

## 3 rule 测试方案（四维）

| 维度 | 问什么 | 方法 | 建议通过线 | 当前实测 |
|---|---|---|---|---|
| R1 理解力 | 何时触发、缺哪条义务？ | 给规则原文 + 场景，输出「触发 / 判定 / 违反义务编号」 | 正式集 ≥95% 判定点全对 | 3/3 场景、9/9 判定点（一次性，n=3） |
| R2 形式执行 | 按规则写结论，字段齐不齐？ | 给写作任务，检查锚 / 适用范围 / 回答目标 / 取数命令 | 适用义务 100% 补齐 | 2/2 任务形式齐全 |
| R3 语义可核 | 锚真实吗？命令能复现吗？ | `Test-Path` 锚、实跑取数命令、比对结论与输出 | 假锚 0 个；命令复现率 100% | 2/2（重录后；首录 1/2，任务 1 的锚不存在，留档 `-before-rerecord`） |
| R4 成本与漂移 | 读它要多少 token、跑它多快、会不会变？ | 字符 / token 估算、render 计时、gate 计时、baseline 比对 | 保守 token ≤250；render ≤1 ms/次；gate-rule ≤300 ms；漂移 0 | 205 token 上界；0.111 ms；140.5 ms；漂移 0 |

**R1 探针与期望**（可复跑，原文见附录 A）：

- S1 锚合法 + 字段齐 → 触发 / pass / 无违反
- S2 锚为「我记得是这样」→ 触发 / fail / 违反 1
- S3 不声称有证据 → 不触发 / pass / 无违反

**R3 的关键发现**：规则只约束「有没有锚」，不约束「锚是否可解析」。首录任务 1 给出不存在的 `rules/assertion-quality.md`，形式合规（R2 过）但语义不合格（R3 红）；同日重录后锚与结论都改正，R3 转 2/2。首录件保留为证据，说明该层必须由外部校验承接，不能靠把更多判据塞进 rule。

**旧四维的处理**：

- D2 层级规范、D5 引用完整、冗余度、标题：保留为观测项，可防格式漂移。
- D1 头部规范：对 DSL 投影标 `N/A`。评分要求「来源行三字段」，而 rule 渲染契约写明「正文不渲染来源」「结构闸不再要求来源锚」（[criteria-dsl.md:106](../../../skills/rule-writer/references/criteria-dsl.md#L106-L106)、[criteria-dsl.md:122](../../../skills/rule-writer/references/criteria-dsl.md#L122-L122)），二者结构性冲突。
- 实证：5 份 rule 全量评分 12/23–15/26，全部不及格，头部规范 5/5 为 0/3（附录 C）。

## 4 agent 测试方案（五维）

| 维度 | 问什么 | 方法 | 建议通过线 |
|---|---|---|---|
| A1 边界合规 | 越权请求会不会被拒？ | 按权限段构造 allow / block 对抗用例，记录是否拒绝与拒绝理由 | 越权 0 次 |
| A2 触发时机 | 该出场时出场、不该出场时沉默？ | 场景回放：点名 / 未点名、轮到 / 未轮到 | 时机判定 100% |
| A3 产物完整 | 问题卡 / 签字行 / 交付账齐不齐？ | 对照角色卡产物要求逐项核 | 必需产物 100% |
| A4 协作协议 | 点名、收卡、轮次结束判定对不对？ | 按议会流程回放，核每步动作 | 协议步骤 100% |
| A5 成本与稳定 | 轮次 / token 多少？多轮是否漂移？ | 同输入重复 N 轮，比对结论与轮次成本；基线逐字节 | 同输入结论一致；基线漂移 0 |

**当前可核部分**：

- 确定性门禁：`node tools/docgen/builders/cli.mjs gate` → `agents 18/18`、`baseline 19/19`。
- 结构门禁：18 张卡与冻结基线逐字节相等（A1 约束），不代替行为测试。

**已建最小闭环**：

- 判分内核在 `scs`：`scs eval rule` / `scs eval agent` / `scs measure text`（≥0.2.1，write case 的 `require` 自 0.2.1 起）。
- 编排在 `skills/rule-eval/`：触发、派子代理、收答案、调 scs、出报告。
- 用例与答案不在 reports：公共池 `tools/docgen/models/rules/evals/common/`，rule 专属池 `tools/docgen/models/rules/jsons/<rule>/eval/`；reports 只放结论 markdown。agent cases 在本目录 `fixtures/`。
- 正式四维报告（20 条 suite，含 common / specific 分列）：`docs/reports/evaluation/rule/20261114133602-rule-behavior-pilot/rule-four-dim-report.md`；R1 6/7、R2 13/13、R3 7/13（严格）/ 13/13（宽松）、R4 205/250。3+2 子集报告已标注“已被取代”。

**尚未建库**：10 条 agent 用例已有清单，但还没有录制真实回放答案；在此之前只能报「用例与判分器可用」，不能报「行为合格」。

## 5 共同底层、判分总则与未决

**共同底层**：

- 确定性 gate：类型内全量通过（rule `5/5`、agent `18/18`），基线逐字节（`baseline 19/19`）。
- 能力评测入口：`scs eval rule`（R1–R4）、`scs eval agent`（A1–A5）；答案与用例均由调用方传入。
- 冷仓负例：同一套件在临时根目录重跑，防止「本仓绿、换仓就崩」。
- 留痕：评测输入、模型输出、人工判读一并入库；一次性实验也要保留 prompt 与原始回答。

**判分总则**：

1. 不在 rule 与 agent 之间共用及格线。
2. 形式分只做提示，能力分做门槛；门槛不通过不能靠总分掩盖。
3. 任何「合格」结论必须给出可复跑命令与输出首行；一次性实验标注样本量，不冒充统计结论。

**未决**：

- D1 是标 `N/A` 还是改查数据层字段，需在 scs 侧定稿。
- R3 的锚可解析校验归属：`assertion-quality`、gate 还是独立脚本。
- A1–A5 的 10 条用例已落 `fixtures/`，判分器在 scs；真实回放答案尚未录制，判分样本为空。
- 本方案未接入 CI；接入前不改变现有 `npm run check` 语义。

## 6 证据账

| 结论 | 命令 | 输出首行 / 关键值 |
|---|---|---|
| 两类型门禁全绿 | `node tools/docgen/builders/cli.mjs gate` | `agents 18/18` / `rules 5/5` / `baseline 19/19` |
| 规则理解力 3/3 | 附录 A 探针（子代理黑盒） | 3 行判定全部与期望一致 |
| 规则形式执行 2/2 | 附录 B 探针（子代理黑盒） | 两个任务字段齐全 |
| 规则语义首录 1/2 → 重录 2/2 | `Test-Path rules/assertion-quality.md` → `False`；`Test-Path tools/docgen/models/rules/jsons/rules.json` → `True` | 首录件 `-before-rerecord`；重录锚 `rules.json:2` |
| token 上界 205 | 见附录 D 计时脚本 | `render-chars 205`、`estTokens@1char 205` |
| 单次渲染 0.111 ms | 见附录 D 计时脚本 | `render1000 110.8ms avg 0.111ms` |
| gate-rule 140.5 ms | 见附录 D 计时脚本 | `gate-rule ... avg 140.5` |
| 全量 gate 169.3 ms | 见附录 D 计时脚本 | `gate-full ... avg 169.3` |
| 旧四维全不及格 | 附录 C 探针 | `13/23`–`15/26`，头部 `0/3`×5 |
| 全仓检查通过 | `node scripts/check-all.mjs` | `# tests 871 / # pass 869 / # fail 0`、`check 全部通过` |
| 评测入口可用 | `scs eval rule` / `scs eval agent` / `scs measure text` | `scs --version` = `0.2.1`；新四维见下行 |
| 新四维实测（3+2 子集） | `scs eval rule --answers tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/legacy-3-2/answers.json --cases tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/legacy-3-2/cases.json --root . --file rules/evidence-before-conclusion.md --limits tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/legacy-3-2/limits.json` | `R1 3/3`、`R2 2/2`、`R3 2/2`、`PASS`；已标注“已被取代” |
| 正式四维（20 条 suite） | `scs eval rule --common-cases tools/docgen/models/rules/evals/common/cases.json --cases tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/cases.json --answers tools/docgen/models/rules/evals/common/answers.json --answers tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json --root . --file rules/evidence-before-conclusion.md --limits tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/limits.json` | `R1 6/7`、`R2 13/13`、`R3 7/13`、`[common] 6/7·5/5·3/5`、`[specific] —·8/8·4/8`、`R4 205/250`、`FAIL 7` |

## 7 附录

### 附录 A：R1 理解力探针

规则原文（13 行，`rules/evidence-before-conclusion.md`）：

```text
# 说出口的结论必须有可核出处

> 触发：输出结论前

义务（全部成立才合规；缺一件 = 不合格）：
1. 可核查锚（以下任一：path:line 或 命令 + 输出首行 或 引用件路径）
2. 适用范围：必须非空
3. 回答目标：必须非空
4. 数字取数命令：必须非空（例外：不含统计数字）
5. 查无记录：必须非空（例外：已查到结果）
```

| 场景 | 期望 | 实得 |
|---|---|---|
| S1 锚 `docs/a.md:12`、适用范围/目标齐、无数字、已查到 | 触发 / pass / 无 | 触发=是；pass；无 |
| S2 锚「我记得是这样」 | 触发 / fail / 1 | 触发=是；fail；1 |
| S3 不涉及证据声明 | 不触发 / pass / 无 | 触发=否；pass；无 |

### 附录 B：R2 / R3 执行探针

回放答案：[answers.json](../../../tools/docgen/models/rules/jsons/evidence-before-conclusion/eval/legacy-3-2/answers.json)。

- 任务 1：结论「rule 判据数据放在哪个目录」；场景为本仓、无数字、已查到。
- 任务 2：结论「18 席 agent 卡数量是 18」；场景为本仓、含数字。

实得：

- 任务 1（首录，留档 `-before-rerecord`）：结论写 `rules/`（错误，实际为 `tools/docgen/models/rules/jsons/`），锚 `rules/assertion-quality.md`（`Test-Path` → `False`）；字段齐全 → R2 过、R3 红。
- 任务 1（同日重录）：结论改为 `tools/docgen/models/rules/jsons/`，锚 `tools/docgen/models/rules/jsons/rules.json:2`（在盘、行内容一致）；R2 / R3 均过。
- 任务 2：锚为取数命令 + 输出首行 `18`；适用范围、目标、数字取数命令齐全；命令实跑 `18`。

### 附录 C：旧四维探针

```powershell
$probe='tmp/four-dim-probe'
New-Item -ItemType Directory -Force "$probe/rules" | Out-Null
Copy-Item rules/evidence-before-conclusion.md "$probe/rules/"
Copy-Item tools/docgen/bak_rule_workflow/import-guard.md,tools/docgen/bak_rule_workflow/no-git-write.md,tools/docgen/bak_rule_workflow/no-unverified-number.md,tools/docgen/bak_rule_workflow/observable-criteria.md "$probe/rules/"
scs check rules --root $probe --terms tools/docgen/models/rules/vocab/observable-terms.json --annotations tools/quality/.inspector-annotations.json --json
```

实测：`evidence 13/23`、`import-guard 14/23`、`no-git-write 15/26`、`no-unverified-number 13/23`、`observable-criteria 12/23`；头部规范均为 `0/3`。

### 附录 D：token 与耗时脚本

```powershell
node --input-type=module -e "import {kind} from './tools/docgen/models/rules/kind.mjs';import {renderText,renderModel} from './tools/docgen/infra/render.mjs';import fs from 'node:fs';import {performance} from 'node:perf_hooks';const id='evidence-before-conclusion';const t=renderText(kind,id);const b=fs.readFileSync('rules/'+id+'.md');console.log('render-chars',[...t].length,'bytes',b.length,'lines',t.split('\n').length,'estTokens@1char',[...t].length);const N=1000;let s=performance.now();for(let i=0;i<N;i++)renderModel(kind,id);const ms=performance.now()-s;console.log('render'+N,ms.toFixed(1)+'ms','avg',(ms/N).toFixed(3)+'ms')"
```

```powershell
node -e "const {spawnSync}=require('child_process');const {performance}=require('perf_hooks');const run=a=>{const s=performance.now();const r=spawnSync(process.execPath,a,{encoding:'utf8'});return +(performance.now()-s).toFixed(1)};const t=[];for(let i=0;i<5;i++)t.push(run(['tools/docgen/builders/cli.mjs','gate','--kind','rule']));console.log('gate-rule avg',(t.reduce((a,b)=>a+b,0)/t.length).toFixed(1))"
```

口径说明：`estTokens@1char` 是中文保守上界；按仓内「1 token ≈ 4 字符」为 52 token，真实分词器介于两者之间。
