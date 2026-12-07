# 核心落地设计（草案）

> 状态：草案（未评审）。**skill 建模**本期不实现（skill 只作为第三类载体预留，不接渲染与检查器）；**skill 正文与 references 回写**不在本设计内，见 PRD `docs/prd/20261206205531-core-rollout/index.md` 的 §3.4 与 B5。
> 范围：agent 卡、rule 卡先行；skill 侧只定义接口，不实现建模。
> 依据：`docs/research/20261206122747-json-schema-modeling-and-operators/index.md` §1、§6。

## 0 目标与非目标

**目标**：同一套核心（语义清晰 / 意图可测 / 只存一份）落到多类载体；agent 与 rule 先达成，skill 可直接接入。

**非目标**：本期不动 skill 正文与 references；不做 LLM 自动改写；不改产物文案（除标注的改字节批）。

## 1 理论层（载体无关，一份）

- 核心三条：语义清晰、意图可测、只存一份。
- 两条测试：换席测试（换个席还成立吗）、删除测试（删了会不会丢判定）。
- 归属判据：内容进数据；逻辑（连接、断句、排列）与布局（前缀、缩进、显示）归算子。
- 复合算子展开：一条复合句必须能展开成「取值 / 逻辑 / 布局」链，链上出现字面内容即越界。
- 失败码：`SLOT_UNREGISTERED`、`CONTENT_IN_CODE`、`RENDER_DRIFT`、`VALUE_NOT_IN_VOCAB`、`CONTRACT_MISSING`、`SOURCE_NOT_WHITELISTED`。

## 2 闭环流程总图（三阶段四门）

```mermaid
flowchart TD
  subgraph T[阶段一 翻译：需求 → 模型]
    A1["需求原句"] --> S1["[脚本] 切句（可逆：拼接 = 原句）"]
    S1 --> A2["[AI] 归位八类部件"]
    A2 --> D1{"可落成 id / 枚举 / 数字 / 引用？"}
    D1 -- 否 --> S2["[脚本] 查词表给候选"]
    S2 --> A3["[AI] 裁决或提议新词（批准后入账）"]
    A3 --> D1
    D1 -- 是 --> A4["[AI] 拆原子 + 换席/删除测试<br/>每个原子带判定对象"]
    A4 --> G1{"G1 语义清晰<br/>[脚本] 四查：自由文本 / 未登记 / 必填 / 空值"}
  end

  subgraph D[阶段二 开发：模型 → 句子 → 产物]
    G1 -- 过 --> S3["[脚本] 槽名 / 算子参数白名单"]
    S3 --> A5["[AI] 契约语义"]
    A5 --> S4["[脚本] 正反例取自外部样例池：正例绿、反例必须红"]
    S4 --> G2{"G2 意图可测"}
    G2 -- 过 --> A6["[AI] 语义取舍：留 / 删 / 改形"]
    A6 --> S5["[脚本] 改形后重跑 G2 样例 + 形态回检 + 展开"]
    S5 --> G3{"G3 只存一份<br/>同源字节 / 内容在代码 / 跨席重复"}
    G3 -- 过 --> S6["[脚本] dry-render 过门，不落盘"]
  end

  subgraph V[阶段三 验证：产物 → 判据]
    S6 --> S7["[脚本] L1 三扫（带 scan_scope，跨席查覆盖两集合）"]
    S7 --> G4A{"G4a 扫描全绿"}
    G4A -- 是 --> A7["[AI] 冷读八问"]
    A7 --> G4B{"G4b 结构答对率 = 1.0<br/>出题与判卷分离"}
  end

  G1 -- 否 --> S2
  G1 -- 原子不可判 --> A4
  G2 -- 否 --> A5
  G3 -- 否 --> A6
  G4A -- 否 --> E["[脚本] 失败码 → 阶段映射"]
  G4B -- 否 --> E
  E --> S2
  E --> A5
  E --> A6
  E --> S7
  G4B -- 是 --> P["[脚本] L3 发布：全量 findings = ∅ 才发"]
  P -- 全量有 findings --> E
```

**AI 只出现四处**：归位、拆原子与修饰判断、契约语义与取舍、冷读；其余为脚本。

**触发级别**

| 门 | 何时跑 | 范围 | 输出 |
|---|---|---|---|
| G1 | 保存 / 提交前 | 单文件或变更文件 | 只报错 |
| G2 | 提交前 | 变更席 | 失败码 + 计数 + 复跑命令 + 样例池指纹 + 正反例条数 |
| G3 | 生成前（dry-render） | 变更席 | 失败码 + 计数 |
| G4a | 生成后 | 增量三扫 | 摘要 |
| G4b | 仅当 G4a 全绿 | 一席一题集 | 结构答对率 |
| L2 | 合并前 | 全量一次 | 一行摘要 |
| L3 | 发布 | 全量 + 门禁 | 完整报告 |

**防退化与活锁**

- 失败码必须覆盖全部检查项，回边按「码 → 阶段」走，不按阶段名称猜；
- 每个门回修上限 2 轮，超限升级人工裁决；
- 正反例取自外部样例池（历史卡 / 词表 / 已出过的失败案例），不由写契约的同一 AI 生成；
- 冷读排在 G4a 全绿之后，脚本没过不调用 AI。

**G1 四查（防自证）**

1. 自由文本 0；
2. 未登记值 0；
3. 必填声明齐；
4. 空值语义齐（空串 = 不设限，`null` = 不指定）。

本阶段若有新增词，G1 只能出 `pass_with_log` 并附新词清单，不得纯 pass；新词须第二来源确认后才入白名单。**否则「未登记值 = 0」会被自己登记的新词满足，门形同虚设。**

**AI 留痕（可审计）**

归位、拆原子与修饰、词裁决、契约语义与取舍、冷读五类 AI 步骤各留一条结构化记录，固定落点 `tmp/run/<task>/ai-log.jsonl`：

```
{ 输入原文, path:line, 输出（部件 / 槽 / 词条 id）, 依据, ai标记与版本, 时间, 题号, 卷次 }
```

冷读记录题号与卷次；可复跑、可比对；没有留痕的 AI 结论不算数。

**词表入账（防自改）**

AI 只提议 → 人工批准 → 入账。入账记录：提议者、批准者、时间、影响哪道门。**未入账的提议不得让 G1 变绿**；这条与 §4.1 的「AI 只提议，不直接改词表」一致。

**失败码与回边**

| 码 | 回到 |
|---|---|
| `FREE_TEXT` / `UNREGISTERED_VALUE` / `MISSING_REQUIRED` / `EMPTY_SEMANTICS` | 阶段一：查词表、补必填与空值 |
| `ATOM_NOT_JUDGEABLE` | 阶段一：拆原子（A4） |
| `SEGMENT_LOSS`（拼接 ≠ 原句） | 阶段一：切句 |
| `CONTRACT_MISSING` / `CONTRACT_EXAMPLE_FAIL` | 阶段二：补契约与正反例 |
| `FORM_MISSING` / `OP_CONTENT_LEAK` | 阶段二：语义取舍 |
| `SAME_TEXT_ACROSS_SEATS` / `CONTENT_IN_CODE` / `RENDER_DRIFT` | 阶段二：单源修正 |
| `COLDREAD_FAIL` | 阶段二：契约与语义 |
| `ARTIFACT_DRIFT` | 阶段三：重新生成 |

**冷读的定位**

阶段一不承诺冷读兜底。冷读只读模型（JSON + 词表 + 枚举释义），在 G4b 触发，不在阶段一触发。

**三方评审补丁（SDET / 审计条件，全部接受）**

| # | 条件 | 落点改动 |
|---|---|---|
| 1 | 反例必须判红；只跑通不算过 | S4 节点改为「正例绿、反例必须红」；新增码 `CONTRACT_EXAMPLE_FAIL` |
| 2 | 改形后必须重跑 G2 全部样例，新增失败 = 0 才算过 | S5 节点改为「重跑 G2 样例 + 形态回检 + 展开」 |
| 3 | 阶段二新增词只落候选文件，不直接进词表 | 与「词表入账」同口径，§4.1 的「当场落词表」改为「落候选」 |
| 4 | 契约语义、语义取舍、冷读也要留痕 | ai-log 扩为五类（归位 / 拆原子 / 词裁决 / 契约与取舍 / 冷读），冷读记题号与卷次 |
| 5 | G2 每个码要能复跑：命令 + 样例池指纹 + 正反例条数 | 进 G2 输出；§7 验收表加「正反例通过率」一行 |
| 6 | dry-render 要有日志落点与首行比对口径 | 固定落 `tmp/run/<task>/dry-render.log`，首行写产物哈希 |
| 7 | G3 另两查（两处字节、内容在代码）补判定逻辑与阈值 | 见 §4.1 补充小节 |
| 8 | L1 增量扫与跨席查冲突：只扫变更席时跨席恒 0 命中，是假绿 | L1 输出必带 `scan_scope` 与 `seats_scanned`；跨席查要求覆盖「变更席 + 其同类」两个集合，否则 G4a 不得判绿 |
| 9 | G4b 不可机判：答对率无阈值、出题与判卷同一人 | 阈值 = 1.0；probes 落文件带一正一反；出题实例 id ≠ 判卷实例 id，记 `probe_id / answer / rubric_hit` |
| 10 | L3 发布无门禁，全量失败无回边 | 发布前要求 `full_scan.findings = ∅`；新增回边「全量有 findings → E」 |
| 11 | 七项指标无定义、无取数命令、无基线 | 见下方指标口径表 |
| 12 | 回修计数只按轮次，未防跨门累加 | 计数键 =（失败码, 席），全链上限 = 门数 × 2，超限置 `escalated` 并阻断 |

**指标口径（七项）**

**台账与日志落点**

- 台账 `tmp/run/<task>/ledger.jsonl`：一行一（席, 尝试），字段 `task / seat / attempt / gate / code / token / wall_ms / ts / scope / seats_scanned`（`scope` = `l1` 或 `full`；`seats_scanned` = 本次扫到的席 id 数组）；
- dry-render 日志 `tmp/run/<task>/dry-render.log`：首行写产物哈希，供逐字节比对；
- 指标全部从上两处取数，不许口报。

| 指标 | 定义 | 取数命令 / 来源 | 首轮基线 |
|---|---|---|---|
| 席数 | 本次覆盖的席数量 | `jq -s 'map(.seats_scanned) | add | unique | length' tmp/run/<task>/ledger.jsonl` | 记录首次值 |
| token | AI 输入 + 输出 + 缓存 | `jq -s 'map(.token) | add' tmp/run/<task>/ai-log.jsonl` | 首轮值作基线 |
| 墙钟 | 阶段进/出时间戳之差 | `jq -s 'sort_by(.ts) | (.[-1].ts - .[0].ts)' tmp/run/<task>/ledger.jsonl` | 同上 |
| 一次通过率 | 首轮（attempt=1）过 G4b 的席 ÷ 总席 | `jq -s '[.[] | select(.attempt==1 and .gate=="G4b")] | map(.seat) | unique | length' tmp/run/<task>/ledger.jsonl` ÷ 席数 | 同上 |
| 回修轮次 | 每个（失败码, 席）被打回的次数 | `jq -s '[.[] | select(.code != null and .code != "")] | group_by([.code,.seat]) | map(length) | add' tmp/run/<task>/ledger.jsonl` | 同上 |
| 全量检查次数 | 本次 L2/L3 次数 | `grep -c '"scope":"full"' tmp/run/<task>/ledger.jsonl` | 目标 = 2 |
| 新增词数 | 本任务新入账词条数 | `jq -s 'length' tmp/run/<task>/vocab-approvals.jsonl` | 应逐批下降 |

**G3 另两查的判定（补 §4.1 之外）**

- **两处字节**：卡面 `description` 与职责「触发：」逐字节相等；不等出 `RENDER_DRIFT`，阈值 = 0 处差异。
- **内容在代码**：卡面文字按展开算法切段后，剩余「内容段」必须为 0；> 0 出 `CONTENT_IN_CODE`，并列出片段与所在算子。

**每次发布记一行**

`席数 | token | 墙钟 | 一次通过率 | 回修轮次 | 全量检查次数 | 新增词数`

## 3 载体适配层（同一接口，各载体只填表）

每个载体必须提供六件：
| # | 件 | 用途 |
|---|---|---|
| 1 | `slots` | 槽名表：名称、部件、类型、必填、空值语义 |
| 2 | `contracts` | 契约卡：语义 / 值域 / 必填空值 / 来源 / 失败码 / 正反例 |
| 3 | `vocab` | 词表：允许的取值（id + 中文标签） |
| 4 | `ops` | 算子参数表（由算子自声明，不从数据反抄） |
| 5 | `render` | 载体渲染入口（供单源字节比对） |
| 6 | `probes` | 冷读问题集（该载体的“意图”问法） |

适配矩阵：

| 项 | agent | rule | skill（预留，不实现） |
|---|---|---|---|
| 槽 | seat / triggers / duty / action | rule.trigger / obligations / gloss / landing / scope | frontmatter / 正文段落角色 / references / assets / scripts |
| 契约对象 | 字段 | 字段 | 段落角色、文件角色 |
| 词表 | actions / objectKinds / perspectives / manners | term / kind / accepts / rejects | 术语表、段落名 |
| 算子 | 算子链（复合算子展开） | 渲染算子 | 段落模板、引用指令 |
| 渲染入口 | description + 职责段 | 触发 / 义务 / 定义 / 落点 | description + 正文首屏 |
| 冷读问题 | 八问 | 五问（触发 / 义务 / 定义 / 落点 / 判定） | 四问（何时用 / 输入 / 出口 / 失败处理） |
| 检查器 | 三层（白名单 / 契约 / 单源） | 同左 + 复用 `ScopeInvalid` | 复用 `skill-inspector`、`scs check skills` |

约束：agent 与 rule 的实现只依赖这六件，不许写“agent 专用”的检查逻辑；否则 skill 接入时要重写。

## 4 检查器（一份骨架，按载体参数化）

```
check-slots        --carrier <c>   # 两层白名单：模型槽 + 算子参数
check-contracts    --carrier <c>   # 六栏齐全 + 正反例可跑
check-single-source --carrier <c>  # 三查：两处字节 / 内容在代码 / 跨席同义重复（见 4.1）
```

三条都先 `--report` 出存量，清零后转阻断。

### 4.1 G3 门：跨席同义重复检测

**判定原则**

| 情形 | 判定 |
|---|---|
| 两段字面相同，且都能解析成同一个词表 id | 合法——同一词条的引用 |
| 两段字面相同，但都是自由文本（无 id） | 违规——副本，抽词表或共享模板 |
| 两段字面不同但疑似同义（「修改业务代码」vs「改动代码」） | AI 候选——落候选文件，人工确认入账后，下次脚本命中 |
| 槽名标签（`触发：`）、形式词、`display` 标记文本 | 排除 |

**检测逻辑（六步）**

1. 取内容段：复用展开算法，每张卡的触发/动作/约束句切成「数据可解释段 / 内容段」，只留内容段。
2. 归一化：`trim` → 全角转半角 → 去标点 → 去连接词（`与/或/和/及/、`）→ 空白压缩；数字保留。
3. 过滤：能解析成词表 id 的跳过；标了 `display` 的跳过；归一化后长度 < 4 的跳过。
4. 分桶比对：按归一化文本分桶，桶内涉及 ≥2 个席即命中。

**实现细节（伪代码）**

```
// 输入
seats        = [{ id, lines: { '触发': str, '动作': str, '约束': str } }]
vocabIds     = Set<string>            // 词表 id（来自 shared / contracts）
displayPaths = Set<string>            // 标了 display 的字段路径，如 seat.checklist.items[].category
formWords    = Set<string>            // 形式词，由算子声明，不手写
cache        = Map<seatId+hash(line), seg[]>   // 展开结果缓存，避免重复解析

function expand(line) {
  // 复用 G3 已有的展开：返回 [{ type: 'data'|'form'|'content', text }]
  // 规则：能对上数据/词表 → data；只剩形式词与标点 → form；其余 → content
  // 实现见 run18-chain.mjs；formWords 从算子参数表取，不从脚本硬编码
}

function contentSegs(seat, lineName) {
  const k = seat.id + '#' + hash(seat.lines[lineName])
  if (cache.has(k)) return cache.get(k)
  const segs = expand(seat.lines[lineName]).filter(s => s.type === 'content').map(s => s.text)
  cache.set(k, segs)
  return segs
}

function normalize(s) {
  s = s.normalize('NFKC')                       // 全角 → 半角
  s = s.replace(/\s+/g, '')                     // 去空白
  s = s.replace(/[，。；、：（）「」【】“”‘’…—·,.!?！？;:()\[\]{}"']/g, '')
  s = s.replace(/(与|或|和|及)/g, '')            // 连接词
  return s
}

function resolvableToId(seg) {
  return vocabIds.has(seg)                      // 精确命中才算；模糊命中丢给候选
}

function isDisplay(seatId, lineName) {
  return displayPaths.has(seatId + '.' + lineName)
}

// 主流程
function g3(seats) {
  const buckets = new Map()                     // key → [{ seat, line, seg }]
  for (const seat of seats) {
    for (const lineName of ['触发', '动作', '约束']) {
      for (const seg of contentSegs(seat, lineName)) {
        if (resolvableToId(seg)) continue       // 共享引用，合法
        if (isDisplay(seat.id, lineName)) continue
        const key = normalize(seg)
        if (key.length < 4) continue            // 太短，噪声
        if (!buckets.has(key)) buckets.set(key, [])
        buckets.get(key).push({ seat: seat.id, line: lineName, seg })
      }
    }
  }

  const findings = []
  for (const [key, hits] of buckets) {
    const seatIds = [...new Set(hits.map(h => h.seat))]
    if (seatIds.length > 1) {
      findings.push({
        code: 'SAME_TEXT_ACROSS_SEATS',
        key, seats: seatIds, hits,
        suggestion: 'register-id-or-shared-template',
      })
    } else if (hits.length > 1) {
      findings.push({                         // 同席两处写同一内容，也算副本
        code: 'SAME_TEXT_WITHIN_SEAT',
        key, seats: seatIds, hits,
        suggestion: 'merge-or-reference',
      })
    }
  }

  // 近似候选：首尾 3 字相同 或 编辑距离 ≤ 2，每席上限 10 对
  const keys = [...buckets.keys()]
  const cands = []
  const byPrefix = new Map()                  // 首 3 字 → keys，避免 O(K²)
  for (const k of keys) {
    const p = k.slice(0, 3)
    if (!byPrefix.has(p)) byPrefix.set(p, [])
    byPrefix.get(p).push(k)
  }
  for (const group of byPrefix.values()) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        if (editDistance(group[i], group[j]) <= 2) cands.push([group[i], group[j]])
      }
    }
  }

  return { findings, candidates: topNPerSeat(cands, 10) }
}
```

**输出 schema**

```json
{
  "code": "SAME_TEXT_ACROSS_SEATS",
  "key": "修改业务代码",
  "seats": ["senior-sdet", "detective-observer"],
  "hits": [{ "seat": "senior-sdet", "line": "约束", "seg": "修改业务代码" }],
  "suggestion": "register-id-or-shared-template"
}
```

**复杂度与边界**

- 主流程 O(席数 × 行数 × 段数)，近似候选按首 3 字分桶，不做 O(K²) 全比；
- 展开结果按「席 + 行哈希」缓存，改一行只重算一行；
- 同一行里两段归一化后相同 → 归 `SAME_TEXT_WITHIN_SEAT`，不混进跨席报告；
- 无法展开的行不猜，记 `UNPARSED_LINE`，留给人工。

**AI 候选的调用契约**

- 输入只有两段文本 + 词表 id 列表，不给上下文，避免它编理由；
- 输出必须是 `{ same: boolean, id?: string }`；
- 判为 `same` 的写入词表候选文件，人工确认后才进词表——**AI 只提议，不直接改词表**。

5. 近似候选：同桶前后缀相近的按编辑距离取 top N（每席 ≤ 10 对），交 AI 判同义/不同义；判为同义的**落候选文件**，人工确认入账后，下次由脚本命中。
6. 输出：`SAME_TEXT_ACROSS_SEATS` + 内容段 + 涉及席与行 + 建议（登记 id，两处改引用）。

**成本控制**

- 只比内容段，不比整行；分桶比对，不做全量两两组合；
- 长度阈值 4；AI 只看 top N 候选；
- 跨载体（agent ↔ rule）比对默认关，按月跑一次。

**指标**

- 跨席重复对数：应随词表沉淀单调下降；
- 可解析率（命中段中能解析成 id 的比例）：越高说明「该抽词表却没抽」，是主要债务信号。

**例子**

| 例 | 结果 |
|---|---|
| `触发：` 出现在 18 张卡 | 不计——槽名标签，归标签检查 |
| `修改业务代码` 在两席都写且无 id | 命中，建议抽 `write-code` |
| 两席都写 `write-code` 的引用 | 合法——同一词条引用 |

## 5 复制验证（不是一次成功）

| 级 | 对象 | 判据 |
|---|---|---|
| A 试点 | `senior-sdet` | 三验通过，产出改造手册 |
| B 复跑 | `respondent-dev`（自带 `scope` 双写） | 只给清单与脚本、不给本次记录，仍能完成 |
| C 新建 | 新席一张 | 从零建也守得住 |
| D rule 复跑 | `no-git-write` | 同一清单与脚本可用 |
| E skill（后续） | 一张 skill | 六件接口不改即可接入 |

B 是关键判据：换人也能做，才叫可复制。

## 6 交付顺序

1. 阶段甲：契约 + 词表 + 三个检查器（不动产物）；
2. 阶段乙：零 diff 迁移——债 2+3（落点表）、债 1（manner）、债 5（notFor）；
3. 阶段丙：改字节批——债 4（取证触发整句），重签基线；
4. 阶段丁：rule 复跑同一套；
5. 阶段戊：skill 接入（本期只保留设计）。

## 7 验收指标（按载体）

| 指标 | agent | rule | skill |
|---|---|---|---|
| 契约覆盖率 | 100% | 100% | 100% |
| 正反例通过率 | 100%（正例绿、反例红） | 100% | 100% |
| 白名单违规 | 0 | 0 | 0 |
| 同源一致率 | 18/18 | 5/5 | 待定 |
| 内容债 | 0 | 0 | 待定 |
| 冷读 | 8/8 | 5/5 | 4/4 |

## 8 为 skill 预留的硬约束（本期不实现，但设计不得违背）

1. 检查器必须参数化到载体，不许硬编码 agent 字段名；
2. 契约格式与失败码跨载体统一，skill 复用同一套码；
3. skill 的六块文件（frontmatter、正文、references、assets、scripts、外部引用）在适配矩阵里各有槽位，不留“以后再补”的空位；
4. 与 `skill-inspector`、`scs check skills` 对齐，不另起第二套判据。

## 9 已知风险

- 白名单样本内拟合 → 用未参与调参的席做留出检验；
- 形式词表手写会误报（本轮 2 处）→ 改成由算子声明形式词；
- 改字节批会破基线 → 单独批次、重签、可 revert。
