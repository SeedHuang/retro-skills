# 结论与失败码：含义与修法（唯一源）

> 本文件是**检查器失败码**含义与修法的唯一定义处；检查器内只引用码名，不复制含义。**值域门 9 条 finding 码**（`INPUT_TYPE_MISMATCH` 等）的规范句口径按 `model-contract.md` 的「值域契约」对照表，其含义不在本文件重复。码 → 器 → 命令见文末。

| 码 | 含义 | 修法 |
|---|---|---|
| `SLOT_UNREGISTERED` | 模型里出现的槽名 / 算子参数不在白名单 | 改用已登记槽名或算子参数；新槽先补契约卡与词表 |
| `VALUE_NOT_IN_VOCAB` | 枚举型取值不在对应词表（如 `seat.dimension` 不在 `shared.dimensions`） | 改用词表键，不写自由文本 |
| `TRIGGER_UNKNOWN` | 触发动作用的 id 不在词表 | 在 `_shared.json` 的 `triggerPhrases` 登记，或改用已登记 id |
| `SOURCE_NOT_WHITELISTED` | 引用路径不在白名单前缀 | 改用 `shared.` / `seat.` / `trigger.` / `duty.` / `action.` / `landing.` / `refs.` 前缀 |
| `CONTRACT_MISSING` | 契约卡缺卡或缺栏（六栏：语义 / 值域 / 必填空值 / 来源 / 失败码 / 正反例） | 补齐缺的栏或卡；卡内只声明 `owner` 与 `required` |
| `CONTRACT_EXAMPLE_FAIL` | 契约卡的正反例跑不出「好绿坏红」 | 改正反例 fixture，让反例真的违规 |
| `RENDER_DRIFT` | 模型重渲染后与盘上产物不一致 | 重跑 `agents:generate` / `rules:generate`，或改回模型 |
| `CONTENT_IN_CODE` | 内容句仍写死在代码里 | 迁进数据（模型字段）+ 登记词表 id |
| `SAME_TEXT_ACROSS_SEATS` | 同一句内容在两席以上重复 | 抽到 `_shared` 或改为引用 |
| `STRUCT_FIELD_IN_DATA` | 结构字段名（`template` / `separators` / `layout` 等）进了数据 | 结构留给算子，数据只放 id / 枚举 / 数字 / 引用 |
| `FORM_IMPL_IN_DATA` | 标点 / 模板字面 / 布局枚举进了数据 | 同上；连接符归算子（数据里不得出现 `join` / `joiner` / `lastJoiner`） |
| `CONTENT_NOT_ID` | 内容字段写了自由文本 | 换成 id / 枚举 / 数字 / 引用 |
| `DISPLAY_UNMARKED` | 展示文本未在 `display` 里声明 | 在席模型的 `display` 数组里登记该字段 |
| `VOCAB_NOT_APPROVED` | 词表入账行缺要素，或 `label` 等于 `id` | 补齐六要素 + `carrier`，标签写中文 |
| `TRIGGER_ID_UNREGISTERED` | 引用的词表 id 未入账 | 一并补进 `vocab-approvals.jsonl`；未入账时 G1 只能出 `pass_with_log` |
| `SKILL_REF_BROKEN` | required 级引用解析不到（`conclusions.md` / `examples.md` 等） | 建文件或改路径 |
| `SKILL_REF_WARN` | warning 级引用解析不到（`agent-modeling` / `rule-modeling` 的 `examples.md`） | 建文件或改路径，不阻断 |

## 码 → 器 → 命令

| 码 | 器 | 命令 |
|---|---|---|
| `TYPE_MISSING` / `TYPE_MISMATCH` / `AMBIGUOUS` | `scripts/common/checks/check-semantic-types.mjs` | `node scripts/common/checks/check-semantic-types.mjs` |
| `TYPE_PENDING`（观察码） | 同上 | 同上（不参与退出码） |
| `SKELETON_VERSION` … `SKELETON_CYCLE`（十码） | `src/docgen/models/agents/render/parse-skeleton.ts` + 门 15 | `node scripts/common/checks/check-operator-system.mjs` |
| `SKELETON_UNKNOWN_FIELD` | `parseSkeleton`（解析期 exit 2） | 同上（exit 2） |
| `NO_OPERATOR` | 人工评审清单 | 本批报告目录的 `no-operator.md`（人工评审，无自动器） |
