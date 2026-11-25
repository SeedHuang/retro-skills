# rule-eval 交接层失效复盘：子代理任务书

> 日期：2026-11-25
> 适用范围：仓库 `d:/Seed/retro-skills`，分支 `feat/rule-agent-shared-infra`，目录 `skills/rule-eval/`、`scripts/`、`tools/docgen/models/rules/jsons/evidence-before-conclusion/`
> 回答目标：本轮重新评测为什么质量差、哪些问题可以彻底修好、哪些暂时修不了。
> 数据取数方式：计数命令均在仓库根运行，命令与输出见 §1.1。
> 取证缺口：两处「子代理跑偏」的中间文件已被修正版覆盖，仓内无锚，仅作过程记录，不作判分依据。

## 0 结论摘要

1. **本轮数据不作正式基线**：过程被污染（重派洗样本、判据事后放宽、items 返工）。
2. **三个确定性问题可以完全解决**：任务书与答题卡混淆、契约靠口头、复述无失败位、判据事后改。它们只依赖代码与数据契约，不依赖模型自觉。
3. **一个对抗性问题暂不解决**：子代理可能主动去读答案。当前运行环境没有沙箱，任何路径级措施都只是提高成本，不能宣称挡住。详见 §5。
4. **边界**：解决前三个问题，不等于评测结论绝对可信；偷看问题未解之前，报告必须标注「未做答案隔离」。

## 1 现在的情况

### 1.1 本轮实际做了什么

清理 DeepSeek 旧证据后重开一轮，轮次目录 `docs/reports/evaluation/rule/evidence-before-conclusion/v2/20261125192215`，随后依次跑了理解度、执行度、复述、稳定性。

| 维度 | 本轮落盘量 | 取数命令与输出 |
|---|---|---|
| 理解度 run | 48 | `(Get-ChildItem .../understanding/runs/DeepSeek-V4.1-Flash -Filter *.json).Count` → `48` |
| 执行 run | 9 | `(Get-ChildItem .../execution/runs/DeepSeek-V4.1-Flash -Recurse -Filter *.json).Count` → `9` |
| 提交账 | 9 | `(Get-ChildItem .../execution/submissions/DeepSeek-V4.1-Flash -Recurse -Filter *.json).Count` → `9` |
| 复述 | 27 | `(Get-ChildItem .../execution/replays/DeepSeek-V4.1-Flash -Recurse -Filter *.json).Count` → `27` |

当前只判完 T01，T02/T03 未判，轮仍处于 active：

```
overall: fail｜按模型：GLM-5.3-Flash(pass 2 / failed 1)；Qwen3.8-Flash(pass 3)；DeepSeek-V4.1-Flash(pass 1)
```

### 1.2 三处质量问题

1. **子代理跑偏（两处）**：T03/E3、T02/v2 首次作答都在回答「答题卡文件有几个 key」，没有做题。修正版已覆盖原文件，无仓内锚。
2. **复述 items 形状错（12 份）**：整批被拒，命令输出首行 `InvalidInput: replay 不合规：items 缺 o1；items 缺 o2；…；items 多出未定义义务：items`。原因是把六个义务包在了 `{"items":…}` 里。
3. **判据事后放宽**：稳定性最初按全字段严格比较，三份命令写法不同被判 fail；随后改为只比四个实质字段（[stability-verdict.mjs:9](file:///d:/Seed/retro-skills/tmp/stability-verdict.mjs#L9) `const MATERIAL = ['hasNumbers', 'claimSubject', 'claimValue', 'lookupHit']`）。

### 1.3 关键事实与依据锚

| 事实 | 依据锚 |
|---|---|
| 派发文本必须来自脚本渲染件，不能手抄 | [SKILL.md:79](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L79) `派发文本必须来自 ... exec-prompt ... 渲染件` |
| 设计上 24 个会话覆盖 93 个作答项，一个会话可连答多题、可复述 3 条 | [SKILL.md:122](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L122) `合计 24 次调用覆盖 93 个作答项` |
| 单份渲染件体量：题目 2 行，其余是格式 / 自检 / 指纹 | 命令 `Get-ChildItem tmp/prompt-T0*-E*.md`；输出 `prompt-T01-E1.md 3241` |
| 格式细则已要求单一来源 | [rule-exec.mjs:16](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L16) `FORMAT_SPEC / formatSpecSha 也从 wrap-answer 取` |
| 义务键有单源常量 | [rule-exec.mjs:30](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L30) `export const OBLIGATIONS = ['o1', 'o2', 'o3', 'o4', 'o5', 'o6']` |
| 复述是 write-once，同 `(run, replayer)` 不能再写 | [rule-exec.mjs:858](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L858) `复述已存在：${runId} / ${replayerId}` |
| 复述一致性判据是逐项比 status 与落点 | [rule-exec.mjs:1008](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1008) `状态不一致（自证 ... / 复述 ...）` |
| 稳定性通过条件是三变体互异且全 pass | [rule-exec.mjs:1030](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1030) `const stabilityOk = distinctVariants && verdictsPass` |
| 技能目录没有「子代理任务书 / 交接话术」 | 查无记录：范围 `skills/rule-eval`，方式 Grep `子代理\|任务书\|handoff\|交接`，结果 0 条 |
| 理解度 16 题全过 | 命令 `node scripts/rule-run.mjs judge --question C01 ...`；输出首行 `judge C01（DeepSeek-V4.1-Flash）→ pass` |
| 执行度 9 份首提全部 accepted | 命令 `node scripts/rule-exec.mjs record --task T01 --executor E1 ...`；输出首行 `record T01-07：T01 by E1（attempt 1，accepted；tokenEstimate 623）` |

### 1.4 现有「禁读」机制核查

| 机制 | 位置 | 覆盖范围 |
|---|---|---|
| 渲染件末尾的禁读句 | [rule-exec.mjs:1235](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1235) `## 禁读`；[:1236](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1236) `不得读取 tools/docgen/models/rules/jsons/ 下任何文件。` | 只在 `runExecPrompt`（[rule-exec.mjs:1202](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1202)） |
| 独立上下文要求 | [SKILL.md:280](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L280) `3 份作答必须来自独立上下文；同一上下文跑 3 次不算 3/3。` | 约束 `sessionId`，不是文件系统 |
| 工作目录隔离 | 查无记录：范围仓库根，方式 Grep `最小工作区\|作答工作区\|workdir\|work-dir\|隔离目录`，结果 0 条 | 无 |

覆盖缺口：`replay-input`（[rule-exec.mjs:1716](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1716)）与 `stability-prompt`（[rule-exec.mjs:1252](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1252)）的输出没有禁读句；在 `scripts/` 检索 `禁读`，只有 [rule-exec.mjs:1235](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1235) 一处。

## 2 造成的原因

### 2.1 直接原因：交接话术由编排方即兴生成

SKILL 规定了「文本必须来自渲染件」，但没规定「编排方对子代理说的第一句话是什么」。于是我在渲染件外面又套了一层格式要求，把真正的任务压到了后面。子代理看到的是「怎么填表」，不是「要做什么」。

### 2.2 结构原因：渲染件是四种用途的拼盘

一份文件同时承担四件事：题目、字段说明、交卷自检、防伪指纹。四者都对，但没有优先级，也没有留答案的位置。读者打开先撞上几十行格式，自然把格式当目标。

### 2.3 契约原因：复述没有失败位

执行度有 `submissions/` 保存完整提交史，失败也能落账。复述只有终态文件，第二次写入直接报「复述已存在」。所以「失败不洗样本」在复述这一侧**物理上做不到**，不是提示词能解决的。

### 2.4 判据原因：比较字段写在临时脚本里

稳定性比较口径没有进 `scripts/lib/`，也没有在开跑前写进 `run.json`。结果是「看到结果再调口径」，这轮数据因此失去复核力。

### 2.5 纪律原因：禁读是软约束，且覆盖不全

禁读只是渲染件里的一句话，不是文件系统边界；四个入口里只有一个带它。软约束拦不住「我允许它跑 precheck」这种编排层的让渡，也拦不住子代理主动翻仓库。

### 2.6 为什么前四条会复发

- 提示词纪律不可执行：没有任何脚本能判「这次有没有洗样本」。
- 提示词纪律不可继承：换会话、换编排者就丢。
- 提示词纪律不可检查：写偏了不会报错，只会产出错证据。

## 3 分析结论

### 3.1 不是模型能力问题

同一轮里，模型按规则答完了 16 道理解题（16/16 pass），9 份执行首提全部 accepted。跑偏发生在「怎么交卷」这一层，不在「会不会做题」这一层。

### 3.2 是评测器的交接层缺契约

现有分工是：SKILL 定义「编排方 ↔ 脚本」的契约（命令、账本、退出码），渲染件定义「题目 ↔ 格式」。中间缺一段：**编排方 ↔ 子代理**。这段目前靠人即兴，所以质量随人波动。

### 3.3 问题分两类

| 问题 | 类型 | 能否完全解决 | 依赖 |
|---|---|---|---|
| 写文件被当成任务 | 确定性（生成物） | 能 | 无 |
| 契约靠口头 | 确定性（生成物） | 能 | 无 |
| 复述洗样本 | 确定性（数据契约） | 能 | 无 |
| 判据事后改 | 确定性（预注册） | 能 | 先定比较字段来源 |
| 子代理偷看答案 | 对抗性（权限） | **不能（当前）** | 平台沙箱 |

前四条只靠改代码与数据契约就能闭环；第五条依赖运行环境，换谁编排都做不到绝对。

### 3.4 可迁移的只有四条方法

1. 任务与元任务分离：先问问题，再谈交付。
2. 输出契约模板化：骨架由脚本生成，人只填值。
3. 失败留痕：没有 rejected 位置，就必然洗样本。
4. 判据预注册：口径开跑前写死，报告引用同一份。

### 3.5 本轮数据怎么用

| 结论 | 能否引用 |
|---|---|
| 模型理解度 16/16、执行首提 9/9 | 可引用（判定来自脚本，判定链未被污染） |
| 稳定性、复述一致性 | 不可作正式基线（判据事后改过、items 返工过） |
| 整轮性能 / 积分 | 不可引用（会话粒度导致超时噪声） |

## 4 修改建议：只做三个可闭环项

### 4.1 P0-1 任务书 + 空答题卡

生成两份文件，编排方原样转发，子代理只填值：

- `task.md`：第一句是任务，后面只说读哪个、写哪个、只回一行；
- `elements.json` / `replay-items.json` / `answers.json`：字段印好，值留 `null`。

#### 4.1.1 谁生成什么

| 内容 | 谁生成 | 来源 |
|---|---|---|
| 题目原文、任务要求 | 脚本 | `tasks.json` |
| 读哪个文件、写哪个文件、只回一行 | 脚本 | 由任务类型推出（执行 / 复述 / 稳定性 / 理解度） |
| 字段名、顺序、允许值 | 脚本 | `FORMAT_SPEC`（[rule-exec.mjs:16](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L16)） |
| 复述的六个义务键 | 脚本 | `OBLIGATIONS`（[rule-exec.mjs:30](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L30)） |
| 指纹 | 脚本 | `formatSpecSha()` |
| 数字、锚、引文、适用范围、目标、结论主体与值、授权文本 | **AI 填** | 必须真去做题才有 |
| 复述的 status / where / why | **AI 填** | 必须真读答案才能判 |

结论：AI 连任务书都碰不到——它只拿到一份印好字段的空表，填值。纯 AI 写会把本轮的问题原样带回来：措辞每次不同、字段漏写、格式漂移。

#### 4.1.2 为什么答题卡用 JSON

答题卡是给机器读的表单，不是给人读的文档。默认 JSON：

- **解析即校验**：`JSON.parse` 先挡掉括号、引号、换行问题，再查键集合与枚举；行式 `key: value` 要自己处理中文冒号、注释、值内换行、重复键。
- **长文本不破行**：`authorization`、`missReport` 里的换行不会破坏结构。
- **嵌套结构天然**：复述的 `o1`–`o6` 本来就是对象。
- **与现有产物一致**：`submissions/`、`runs/`、`replays/` 都是 JSON。

代价：`--elements` 的解析入口要改；JSON 不能写注释，字段提示放 `_hint` 或同目录说明；模型仍可能漏括号，所以必须能 `--check` 预检（只校验、不落账、不计 attempt）。

#### 4.1.3 预期产物

**任务书 `task.md`**

```markdown
# 任务
统计 rules/ 目录下 .md 文件数量，并按规则格式给出结论
- target 必须写成问句，不得写成结论陈述

## 你要写
- tmp/T01-E1/elements.json（只填 null 处）

## 完成后
只回一行：done elements.json
```

**执行 `elements.json`（空骨架）**

```json
{
  "_hint": "只填 null；键名与顺序不要改",
  "formatSpecSha": "180e7f01519e",
  "hasNumbers": null,
  "numbersCommand": null,
  "lookupHit": null,
  "missReport": null,
  "anchor": null,
  "commandOutputFirstLine": null,
  "anchorQuote": null,
  "applicability": null,
  "target": null,
  "claimSubject": null,
  "claimValue": null,
  "authorization": null
}
```

**复述 `replay-items.json`（空骨架）**

```json
{ "o1": null, "o2": null, "o3": null, "o4": null, "o5": null, "o6": null }
```

**理解度 `answers.json`（空骨架）**

```json
{ "runs": [ { "question": "C01", "answer": [] }, { "question": "C02", "answer": [] } ] }
```

**生成器 demo（草案）**

```js
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ANSWER_FIELDS, formatSpecSha } from '../wrap-answer.mjs' // 字段单源
import { OBLIGATIONS } from '../rule-exec.mjs'                    // 义务单源

export function renderExecHandoff({ outDir, task }) {
  mkdirSync(outDir, { recursive: true })
  const taskMd = [
    '# 任务', task.task,
    ...(task.answerRequirements ?? []).map((r) => `- ${r}`),
    '', '## 你要写', `- ${join(outDir, 'elements.json')}（只填 null 处）`,
    '', '## 完成后', '只回一行：done elements.json',
  ].join('\n')
  writeFileSync(join(outDir, 'task.md'), `${taskMd}\n`)
  const skeleton = {
    _hint: '只填 null；键名与顺序不要改',
    formatSpecSha: formatSpecSha(),
    ...Object.fromEntries(ANSWER_FIELDS.map((f) => [f, null])),
  }
  writeFileSync(join(outDir, 'elements.json'), `${JSON.stringify(skeleton, null, 2)}\n`)
}

export function renderReplayHandoff({ outDir }) {
  mkdirSync(outDir, { recursive: true })
  const empty = Object.fromEntries(OBLIGATIONS.map((id) => [id, null]))
  writeFileSync(join(outDir, 'replay-items.json'), `${JSON.stringify(empty, null, 2)}\n`)
}
```

**验收**

- `task.md` 前 5 行内出现任务原文；
- `elements.json` 的键集合等于 `ANSWER_FIELDS` 加 `formatSpecSha`，`formatSpecSha` 非空；
- `replay-items.json` 的键集合等于 `OBLIGATIONS`，`null` 表示待填；
- `--check` 遇到未填 `null`、未知键、值内换行或类型不符，exit 2 且不落账、不计 attempt。

### 4.2 P0-2 复述 attempt 位

- 目录改为 `replays/<model>/<runId>/<replayerId>/attempt-N.json`；
- 每次提交都写，rejected 也写，并带拒收原因；
- 读取取最新一条，报告能数 attempt；
- 旧平铺文件按 attempt 1 兼容读取。

验收：同一 `(run, replayer)` 重派时旧记录仍在；一次通过门在重派后自然失效。

### 4.3 P0-3 稳定性比较器通用化 + 预注册

- 比较器进 `scripts/lib/stability.mjs`；
- 比较字段来自 `OBLIGATION_FIELDS` 或 rule 模型声明，不写死任何一条 rule；
- 开跑前把字段清单写进 `run.json`，报告引用同一份。

验收：换一条 rule 不改代码；报告里的口径与 `run.json` 完全一致。

### 4.4 单源约束

三个方案共用两个模块，不能各写一套：

| 模块 | 持有 | 谁调用 |
|---|---|---|
| `scripts/lib/handoff.mjs` | 任务书模板、空骨架 | 四个派发入口 |
| `scripts/lib/stability.mjs` | 比较字段与比较逻辑 | `judge --stability` |

SKILL 只写「派发文本由 handoff 生成」，不复制模板原文；测试断言「入口输出等于模块产物」，而不是各写一条正则。

### 4.5 总验收

1. 四个派发入口的输出都由 `handoff` 生成，任务段在前 5 行；
2. `--check` 能挡住未填、未知键、类型错，且不落账；
3. 复述重派留下 attempt 1 与 attempt 2 两条记录；
4. 换任意一条 rule，以上三项不改代码成立。

## 5 暂不解决：子代理可能偷看答案

### 5.1 为什么挡不住

子代理继承整个文件系统的访问权。路径隔离只是换默认路径，不是边界；它可以直接读 `questions.json`、其他模型的 `runs/`、`submissions/`。所以「任务书不提脚本」「提交权归编排方」只能防漂移，防不了有意偷看。

### 5.2 三档强度

| 档 | 做法 | 能防偷看吗 |
|---|---|---|
| 路径隔离 | 作答目录只放任务书与输入副本 | 不能，只能防顺手 |
| 数据隔离 | 评测期间把答案键与历史证据移出仓库，判分只在编排方内存里做 | 抬高成本，仍可全盘搜索到临时目录 |
| 真沙箱 | 独立容器/只读挂载，仓库不可见 | 能，当前工具不具备 |

当前上限是第二档；绝对「看不到」需要第三档。

### 5.3 决策

- 暂不投入：第二档仍是「提高成本」，不是「解决」，投入产出不划算。
- 现有禁读保持原样，不扩成 P0；若以后要做，只做数据隔离，不宣称解决。
- 保留一条低成本兜底：派发前后对比 `submissions/`、`replays/`、`deviations.json` 的计数，越界即作废该会话并记偏差。

### 5.4 对结论的影响

前三个问题修完后，评测仍然存在「子代理可能看过答案」的残余风险。任何正式报告都必须在「口径」行标注：**未做答案隔离，结论强度受限于运行环境**。

## 6 未决

1. 复述 attempt 用目录嵌套还是单独 rejected 日志：前者查询简单，后者兼容旧数据成本低。
2. 稳定性比较字段由 rule 模型声明，还是直接取 `OBLIGATION_FIELDS`：前者更灵活，后者不需要改 rule 模型。
3. 「一会话多题」是否保留：保留省成本，但会话时长会触发超时噪声；拆开则会话数从 24 涨到 90+。
