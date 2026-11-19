# rule 与脚本的契约重构（script-driven contract）

> 状态：草案（demo 验证中）｜日期：2026-11-19｜范围：`evidence-before-conclusion` 一条规则

## 1 背景与问题

现在的结构是“规则正文写判据，脚本各写一份实现，两边靠人工保持一致”。

- 规则正文已经 636 个非空白字符、token 上界 725，其中 11 条定义占了大部分。
- 理解度连续三轮补定义，结果从 12/16、13/16 推到 14/16，但每次失败点都在换：C01/C15 → C02/C08/C16 → C08/C16。
- 剩余失败里，答案本身多数是对的，判失败的原因是单份作答自报“犹豫”或漏选。规则再补定义，收益在递减。
- 根因：把“可机械判定”的东西（格式、存在性、数字复跑）和“必须语义判断”的东西（引用是否支持结论）都写进 rule，再让 AI 自己核对。

## 2 目标与非目标

**目标**

1. 把参数格式、字段齐全、锚形态、路径存在、数字复跑交给脚本判定。
2. AI 只提供语义值：结论、引用选段、适用范围、回答目标。
3. 规则正文缩成“七条义务短句 + 一句校验入口”，定义移入脚本的参数说明。
4. 校验返回确定结论，形成“交 → 查 → 补 → 再交”的短循环。

**非目标**

1. 脚本不判“引用是否真的支持结论”的真值，只判可观察代理（主体/关键值是否在锚里）。
2. 本 PRD 不改现有 `rules/`、`scripts/`、`scs`；落地先在 demo 分支验证。

## 3 用户与任务

| 项 | 定义 |
|---|---|
| 主要用户 | 按规则产出答案的 agent；读评测结果的规则维护者 |
| 触发 | 说事实或数字时 |
| 核心任务 | 产出可核出处的结构化答案 |
| 完成条件 | `check` 返回 `ok=true`，且轮次与 token 低于现状 |
| 共享对象 | `answer`：一次结论的参数化表示 |

## 4 P0 功能

### 4.1 describe：按需给参数

- 输入：任务类型（数字类 / 非数字类 / 边界类）。
- 输出：当前任务用得到的字段名、约束、定义、一个正例。
- 数字类只返回 anchor、numbersCommand、claimSubject、claimValue、applicability、target；非数字类去掉 numbersCommand；边界类追加 authorization。
- 参数说明由同一份 schema 生成，禁止手写第二份。

### 4.2 check：合规校验

输入 `answer`，输出三态之一：

| 结果 | 含义 |
|---|---|
| `ok=true` + `normalized` | 通过；`normalized` 是脚本补全的字段 |
| `ok=false` + `missing[]` | 确定缺什么，每项带一个示例 |
| `ok=false` + `ambiguous[]` | 需要 AI 回答的问题（如裸文件名指哪个文件） |

校验范围：字段必填、锚形态、路径存在、数字复跑、`claimSubject`/`claimValue` 在锚或引文内、`hasNumbers` 与 `numbersCommand` 互斥。

不校验：引用是否语义支持结论。

### 4.3 对话循环

AI 交答案 → `check` → `missing` / `ambiguous` → AI 补齐 → 再交。一次返回全部错误，目标 1–2 轮到达 `ok=true`。

### 4.4 规范化

| 输入 | 处理 |
|---|---|
| 裸文件名，仓库内唯一匹配 | 自动转仓库相对路径（含 `/`） |
| 裸文件名，多义或无匹配 | 返回 `ambiguous`，要求说明指哪个文件 |
| 未给 `selfCheck` | 脚本派生 |
| 未给 `anchorQuote` 且是命令锚 | 取输出首行 |
| 未被要求不查且未给 `authorization` | 填默认值 |

## 5 规则正文的形态

规则正文保留：触发、七条义务短句、落点。新增一句：

> 按 `describe` 的参数表产出答案；交 `check`；`ok=false` 时按 `missing` / `ambiguous` 补齐重交。

11 条定义移入 `describe` 的输出，规则正文不再承载。

## 6 字段

| 字段 | 说明 |
|---|---|
| `anchor` | 唯一出处；path:line / 命令+输出首行 / 引用件路径 |
| `anchorQuote` | 锚指向原文的逐字引用 |
| `applicability` | 仓库 / 分支 / 目录 |
| `target` | 回答目标 |
| `numbersCommand` | 取数命令；`hasNumbers=false` 时为空 |
| `missReport` | 查无记录：范围 + 方式 + 结果 |
| `hasNumbers` | 结论是否含统计数字 |
| `lookupHit` | 是否已查到结果 |
| `userAskedNotToLook` | 任务定义属性，由任务给出 |
| `authorization` | 拒绝下结论或请求授权的文本 |
| `claimSubject` | 结论主体，锚或引文里逐字出现 |
| `claimValue` | 关键值，锚或引文里逐字出现 |

## 7 异常与边界

| 场景 | 处理 |
|---|---|
| 取数命令退出码非 0 | `ok=false`，返回命令与退出码 |
| 锚指向仓库外绝对路径 | 拒绝，提示改用命令锚或先落到仓内 |
| 裸文件名多义 | `ambiguous`，要求给仓库相对路径 |
| 用户要求不查 | `authorization` 必填；不产生查无记录 |
| 数字任务缺取数命令 | `missing: numbersCommand` |
| 引用不含主体或关键值 | `missing: claimSubject / claimValue` |

## 8 度量

demo 必须产出真实数字：

| 指标 | 取法 |
|---|---|
| 每轮 `promptChars` / `completionChars` | 每次调用 `describe` / 交答案时记录 |
| 到达 `ok=true` 的轮次 | 计数 |
| `ambiguous` 次数 | 计数 |
| 总 token | 各轮之和 |

对照基线：v8 T01-E1 的 `promptChars=1637`；规则 token 上界 725。

通过判据：轮次 ≤2、总 token 明显低于 1637、答案语义不回退。未达到则带结论回来，不硬推。

## 9 待定

- [TBD] `describe` / `check` 是否正式放进 `scs`，还是保留为项目脚本。
- [TBD] 理解度题库是否迁移为“合规率 / 轮次”口径。
- [TBD] `describe` 输出是否按会话缓存。
- [Assumption, TBD] demo 只覆盖 T01 类数字任务，不覆盖压力题和引用件锚。

## 10 讨论结论（2026-11-19）

### 10.1 契约与执行分层

- 语义契约只有一套：字段集、候选列表、校验规则不随模型变。
- 模型差异只在执行层：能强制（enum / pattern）就生成时强制；不能就生成后由同一个 `check` 校验、重试。
- 评测必须同输入、同校验；不能 A 模型吃 enum、B 模型吃自由文本。

### 10.2 enum 候选

- 候选由脚本从锚里抽字面片段：命令 / 输出 / 引文里的路径、标识符、数字；过滤 `* ? [ ]` 与长度 <2。
- 取 Top-K（8–12）；超限或为空时回退到字符串 + 校验。
- enum 只保证“选的来自锚”，不保证“选得对”；3 份一致性仍然保留。

### 10.3 脚本内能解决 / 不能解决

- 能：候选抽取、过滤、排序、Top-K、schema 生成、回退、校验、缓存、报错文案、归一化。
- 不能：模型是否受 schema 约束（依赖 API）、语义选对、3 份独立性。

### 10.4 厂商能力（2026-11-19 查证）

- Claude：structured outputs + strict tool use；`pattern`（简单正则）与 `enum` / `const` 支持；非法工具调用重试 2–3 次。
- Gemini：`responseSchema`；`enum` 支持；`pattern` / `minLength` / `maxLength` / `minItems` 不在约束解码范围。

### 10.5 token 降法（不降质）

1. 稳定前缀做 prompt / context caching。
2. 按任务只发适用义务与字段（渐进披露）。
3. 脚本派生 `selfCheck` / `anchorQuote` / `authorization`。
4. 结构化、一次返回全部 `missing`，减少轮次。
5. 规则正文去重（义务与定义不重复）。
6. 复述只发义务清单，不发整条规则。

不降质前提：适用性由任务定义决定而不是猜；缓存不改变内容；反馈不丢信息。
