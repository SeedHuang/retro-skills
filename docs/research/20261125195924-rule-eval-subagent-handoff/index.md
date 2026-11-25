# rule-eval 交接层失效复盘：子代理任务书

> 日期：2026-11-25
> 适用范围：仓库 `d:/Seed/retro-skills`，分支 `feat/rule-agent-shared-infra`，目录 `skills/rule-eval/`、`scripts/`、`tools/docgen/models/rules/jsons/evidence-before-conclusion/`
> 回答目标：本轮重新评测为什么质量差、问题出在哪一层、应该改成什么样。
> 数据取数方式：所有计数命令均在仓库根运行，命令与输出见 §1.3。
> 取证缺口：两处「子代理跑偏」的中间文件已被修正版覆盖，仓内无锚，仅作过程记录，不作判分依据。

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

## 2 造成的原因

### 2.1 直接原因：交接话术由编排方即兴生成

SKILL 规定了「文本必须来自渲染件」，但没规定「编排方对子代理说的第一句话是什么」。于是我在渲染件外面又套了一层格式要求，把真正的任务压到了后面。子代理看到的是「怎么填表」，不是「要做什么」。

### 2.2 结构原因：渲染件是四种用途的拼盘

一份文件同时承担四件事：题目、字段说明、交卷自检、防伪指纹。四者都对，但没有优先级，也没有留答案的位置。读者打开先撞上几十行格式，自然把格式当目标。

### 2.3 契约原因：复述没有失败位

执行度有 `submissions/` 保存完整提交史，失败也能落账。复述只有终态文件，第二次写入直接报「复述已存在」。所以「失败不洗样本」在复述这一侧**物理上做不到**，不是提示词能解决的。

### 2.4 判据原因：比较字段写在临时脚本里

稳定性比较口径没有进 `scripts/lib/`，也没有在开跑前写进 `run.json`。结果是「看到结果再调口径」，这轮数据因此失去复核力。

### 2.5 为什么必然复发

- 提示词纪律不可执行：没有任何脚本能判「这次有没有洗样本」。
- 提示词纪律不可继承：换会话、换编排者就丢。
- 提示词纪律不可检查：写偏了不会报错，只会产出错证据。

## 3 分析结论

### 3.1 不是模型能力问题

同一轮里，模型按规则答完了 16 道理解题（16/16 pass），9 份执行首提全部 accepted。跑偏发生在「怎么交卷」这一层，不在「会不会做题」这一层。

### 3.2 是评测器的交接层缺契约

现有分工是：SKILL 定义「编排方 ↔ 脚本」的契约（命令、账本、退出码），渲染件定义「题目 ↔ 格式」。中间缺一段：**编排方 ↔ 子代理**。这段目前靠人即兴，所以质量随人波动。

### 3.3 可迁移的只有四条方法

1. 任务与元任务分离：先问问题，再谈交付。
2. 输出契约模板化：骨架由脚本生成，人只填值。
3. 失败留痕：没有 rejected 位置，就必然洗样本。
4. 判据预注册：口径开跑前写死，报告引用同一份。

除此之外的具体修补（比如「禁止自跑 precheck」）只适用于复述场景，不能当通则。

### 3.4 本轮数据怎么用

| 结论 | 能否引用 |
|---|---|
| 模型理解度 16/16、执行首提 9/9 | 可引用（判定来自脚本，判定链未被污染） |
| 稳定性、复述一致性 | 不可作正式基线（判据事后改过、items 返工过） |
| 整轮性能 / 积分 | 不可引用（会话粒度导致超时噪声） |

## 4 修改建议

### 4.1 P0（不做则下次复发）

| 编号 | 改什么 | 落点 | 验收 |
|---|---|---|---|
| P0-1 | 生成「任务书 + 空答题卡」两份文件：`task.md` 第一句是任务，`elements.txt` 印好字段留空 | 新增 `scripts/lib/handoff.mjs`；`exec-prompt` / `replay-input` / `stability-prompt` / `rule-questions prompt` 加 `--handoff <dir>` | 子代理只看这两份文件即可作答；任务段在文件前 5 行内 |
| P0-2 | 复述增加 attempt 位：`replays/<run>/<replayer>/attempt-N.json`，失败也留 rejected | `recordExecReplay` 与 `readRunReplays` | 同一 `(run, replayer)` 重派时旧记录仍在，报告可数 attempt |
| P0-3 | 稳定性比较器通用化并预注册：比较字段由 rule 模型 / `OBLIGATION_FIELDS` 决定，开跑前写进 `run.json` | 新增 `scripts/lib/stability.mjs`；`judge --stability` 读预注册口径 | 换一条 rule 不改代码；报告引用同一口径 |

#### 4.1.1 P0-1 细化：两份文件由谁生成

不是纯 AI 写。脚本包干「固定部分」与「可推测部分」，AI 只填「必须做题才知道的值」。

| 内容 | 谁生成 | 来源 |
|---|---|---|
| 题目原文、任务要求 | 脚本 | `tasks.json` |
| 读哪个文件、写哪个文件、只回一行 | 脚本 | 由任务类型推出（执行 / 复述 / 稳定性 / 理解度） |
| 字段名、顺序、允许值 | 脚本 | `FORMAT_SPEC`（[rule-exec.mjs:16](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L16)） |
| 复述的六个义务键 | 脚本 | `OBLIGATIONS`（[rule-exec.mjs:30](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L30)） |
| 指纹 | 脚本 | `formatSpecSha()` |
| 数字、锚、引文、适用范围、目标、结论主体与值、授权文本 | **AI 填** | 必须真去做题才有 |
| 复述的 status / where / why | **AI 填** | 必须真读答案才能判 |

结论：AI 连任务书都碰不到——它只拿到一份印好字段的空表，填冒号后面的值。纯 AI 写会把本轮的问题原样带回来：措辞每次不同、字段漏写、格式漂移。

#### 4.1.2 为什么是 `.txt` 而不是 `.md`

因为它是**表单**，不是文档。

- `.md` 会诱导模型加标题、加粗、代码围栏；本轮 12 份复述正是被包进了 `{"items":…}`。
- 解析器逐行读 `key: value`，Markdown 语法对它是噪声。
- 仓库的 Markdown 检查会扫表格与标题，把几十份答题卡做成 `.md` 只会给检查添乱。

更严格的备选是 `.json`：机器校验最强、没有歧义；代价是不能写注释、人不好填。现在选 `.txt`，是在「防格式漂移」与「保持可读」之间取中间档。

#### 4.1.3 预期产物与脚本 demo（草案，未实现）

**文本格式：`task.md`**

```markdown
# 任务
统计 rules/ 目录下 .md 文件数量，并按规则格式给出结论
- target 必须写成问句，不得写成结论陈述

## 你要写
- tmp/T01-E1/elements.txt（只填冒号后的值）

## 完成后
只回一行：done elements.txt
```

**文本格式：`elements.txt`**

```text
# 只填冒号后的值；键名与顺序不要改；不要加代码块
format-spec-sha: 180e7f01519e
hasNumbers: 
numbersCommand: 
lookupHit: 
missReport: 
anchor: 
commandOutputFirstLine: 
anchorQuote: 
applicability: 
target: 
claimSubject: 
claimValue: 
authorization: 
```

**JSON 格式：复述 `replay-items.json`（空骨架）**

```json
{ "o1": null, "o2": null, "o3": null, "o4": null, "o5": null, "o6": null }
```

填完后形如：

```json
{ "o1": { "status": "satisfied", "where": "anchor" }, "o2": { "status": "satisfied", "where": "applicability" } }
```

**JSON 格式：理解度 `answers.json`（空骨架）**

```json
{ "runs": [ { "question": "C01", "answer": [] }, { "question": "C02", "answer": [] } ] }
```

**脚本 demo（`scripts/lib/handoff.mjs` 草案）**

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
    '', '## 你要写', `- ${join(outDir, 'elements.txt')}（只填冒号后的值）`,
    '', '## 完成后', '只回一行：done elements.txt',
  ].join('\n')
  writeFileSync(join(outDir, 'task.md'), `${taskMd}\n`)
  const skeleton = [
    '# 只填冒号后的值；键名与顺序不要改；不要加代码块',
    `format-spec-sha: ${formatSpecSha()}`,
    ...ANSWER_FIELDS.map((f) => `${f}: `),
  ].join('\n')
  writeFileSync(join(outDir, 'elements.txt'), `${skeleton}\n`)
}

export function renderReplayHandoff({ outDir }) {
  mkdirSync(outDir, { recursive: true })
  const empty = Object.fromEntries(OBLIGATIONS.map((id) => [id, null]))
  writeFileSync(join(outDir, 'replay-items.json'), `${JSON.stringify(empty, null, 2)}\n`)
}
```

**CLI 接入（示意）**

```bash
node scripts/rule-exec.mjs exec-prompt --rule <id> --task T01 --executor E1 --handoff tmp/T01-E1
# → tmp/T01-E1/task.md + tmp/T01-E1/elements.txt
```

**验收**

- `task.md` 前 5 行内必须出现任务原文；
- `elements.txt` 的键集合等于 `ANSWER_FIELDS`，首行指纹非空；
- `replay-items.json` 的键集合等于 `OBLIGATIONS`，`null` 表示待填；
- `record` / `replay` 遇到未填的 `null` 或空值，报「照骨架填」并给出文件路径。

### 4.2 P1（降低出错概率）

| 编号 | 改什么 | 落点 | 验收 |
|---|---|---|---|
| P1-1 | 渲染件分段：任务置顶，格式与自检后置 | 渲染模板（`wrap-answer` 的 `FORMAT_SPEC` 渲染层） | 任务段固定在前 5 行 |
| P1-2 | 形状错误报「照模板填」而不是只报缺字段 | `record` / `replay` 的解析入口 | 包错层时错误信息带模板路径 |
| P1-3 | 会话粒度由调度账本约束（可选） | `slot-acquire` 的 job 粒度 | 一槽一作业可配，默认保留「一会话多题」 |

### 4.3 P2（文档与处置）

| 编号 | 改什么 |
|---|---|
| P2-1 | 在 `skills/rule-eval/references/` 增加交接话术单源；若 P0-1 落地，则该文档只写「由生成器产出，编排方原样转发」 |
| P2-2 | 本轮处置：`--abandon`，不出正式报告；修复后换**任意一条 rule** 做回归，验证「换 rule 不改代码」 |

### 4.4 通用性自查

修改建议必须满足：脚本里不得出现任何一条 rule 的具体字段名或取值。所有键从 `OBLIGATIONS`、`OBLIGATION_FIELDS`、`ANSWER_FIELDS`、`FORMAT_SPEC`、`tasks.json` 派生。

## 5 未决

1. 复述 attempt 用目录嵌套还是单独 rejected 日志：前者查询简单，后者兼容旧数据成本低。
2. 稳定性比较字段由 rule 模型声明，还是直接取 `OBLIGATION_FIELDS`：前者更灵活，后者不需要改 rule 模型。
3. 「一会话多题」是否保留：保留省成本，但会话时长会触发超时噪声；拆开则会话数从 24 涨到 90+。
4. 答题卡格式用 `.txt` 还是升级到 `.json`：`.txt` 可读、可写注释；`.json` 校验最强、歧义最少。若选 `.json`，`record` / `replay` 的解析入口要同步改。
