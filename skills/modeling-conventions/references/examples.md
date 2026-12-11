# 判例：一正一反

> 每条判例只证明一件事；正例必须绿、反例必须红。

## 1 槽与词表

- 正例：`seat.triggers[0].id = 'backend-review'`，已在 `vocab-approvals.jsonl` 入账 → `SLOT_UNREGISTERED : 0`。
- 反例：`seat.triggers[0].id = '随便写一句'` → `SLOT_UNREGISTERED : 1`。

## 2 契约

- 正例：卡内六栏齐、`owner` / `required` 齐 → `CONTRACT_MISSING : 0`。
- 反例：删掉「必填空值」整行 → `CONTRACT_MISSING : 1`。

## 3 单源

- 正例：模型重渲染与盘上产物逐字节相等 → `RENDER_DRIFT : 0`。
- 反例：把算子里的渲染字面改一处不重生成 → `RENDER_DRIFT : 1`。

## 4 归属

- 正例：`duty.action` 只放 `verb` / `objects` / `emit` / `manner` → 四码全 `0`。
- 反例：`duty.action` 加 `template` → `STRUCT_FIELD_IN_DATA : 1`；值写 `spec、或 plan` → `FORM_IMPL_IN_DATA : 1`；写 `scope: '成本与收益视角'` → `CONTENT_NOT_ID : 1`；`display` 去掉 `landingLabel` → `DISPLAY_UNMARKED : 1`。

## 5 引用

- 正例：`SKILL.md` 里 `[结论](references/conclusions.md)` 目标存在 → `SKILL_REF_BROKEN : 0`。
- 反例：指向 `references/<不存在的文件>.md` → `SKILL_REF_BROKEN : 1`。

## 6 骨架

- 正例：`data/docgen/models/skeletons/agent/base.json` 只出现白名单内键（未使用 `extends` / `after` / `remove`）→ `parseSkeleton` 通过（`expect: pass`）。
- 反例：同一文件给 `frontmatter` 加 `description` → `SKELETON_UNKNOWN_FIELD`（exit 2，`expect: fail`）。

## 7 解构

- 正例：句子「对 spec、plan 做评审」的列举落到 `duty.action.objects` 的 `objectList` 子节点（`expect: pass`）。
- 反例：同一句解释写进注册表 `reason` → `rg -n "reason: '" src/docgen/models/shared/operators.ts | rg -v textReason` 应为 0；出现即红（`expect: fail`）。

## 8 拼装

- 正例：`when` 只用 `{ path, exists: true }` 与 `{ key: "writes" }` 两种原子（`expect: pass`）。
- 反例：`when` 写成第三种形态（如 `{ op: "eq" }`）→ `SKELETON_UNKNOWN_FIELD`（exit 2，`expect: fail`）。

## 9 字段拆解（六类场景）

> 每类按「场景 / good case / bad case」三段写，不用表格。判据统一是：每个判定点都能指到 `field` / `op` / `probe`。§1–§8 逐条用 `npm run check` 或对应器复跑；六类为散文判据，不计入 V-24。

### 9.1 显示名与判据

**场景**：一条全局规则既要有判定条件，又要在产物里显示一句人话。条件和显示名混在同一个字段里，就会出现文字比结构多。

**good case**：模型只留 `id` / `criterion` / `checks`。`checks.allOf` 里每个条件都是一个 `op` 节点，显示名放 `criterionLabels`，句子由 `globalRuleLine` 从两者拼出。`text` 不再出现在模型里。

**bad case**：`globalRules[].text` 写成整句「每行必答，缺答 = 不合格；答过也要写明结论。」，`checks` 只接住第一句。「答过也要写明结论」指不到任何 `field` / `op` / `probe`，文字多于结构。

### 9.2 列举与择一

**场景**：一句话里有多个对象，需要说清它们是并列还是择一。说不清，读法就有两种。

**good case**：并列用 `objectList`，择一用 `choiceList`。类型由节点身份给，不由参数给；产物按 `out` 类型选连接字形。

**bad case**：`objects` 直接放数组 `["PRD", "spec"]`，或写成字符串 `"PRD、spec"`。类型靠读，`AMBIGUOUS` 或 `TYPE_PENDING` 兜不住。

### 9.3 条件组合

**场景**：一句话里有两个以上条件，需要说清是全部满足还是任一满足。

**good case**：`allOf` 收两个判据子节点，每个子节点带 `op`，父参数在 `argsIn` 里声明类型。

**bad case**：两个条件写成一句 `"rule": "每行必答且写明结论"`。第二个条件指不到 `op`，组合关系只在文字里。

### 9.4 单值字段

**场景**：一句话只判一个值，例如适用范围非空。

**good case**：`"field": "applicability", "op": "nonEmpty"`。字段存在，值域由字段表给。

**bad case**：`"rule": "适用范围必须非空"`。自由字符串，`CONTENT_NOT_ID`。

### 9.5 骨架节序

**场景**：一个载体有多段，段序应该由骨架决定，还是由代码或模型决定。

**good case**：`skeletons/agent/base.json` 写 11 节，`kind.ts` 读骨架，`npm run agents:check` exit 0，产物逐字节不变。rule 三节版（`title` / `obligations` / `definitions`）是 B10 的前向引用，落地前不执行。

**bad case**：`layout: () => ['body']` 写死在代码，或只建 1 节骨架当壳。顺序不在骨架，违反「顺序写在骨架里」。

### 9.6 调用点实参

**场景**：句框算子需要一段文字才能出句，这段文字应该来自模型字段，还是直接写在调用点。

**good case**：`occasionBrief` 的 `path` 指向 `seat.triggers`，实参是路径，文字由模型与算子生成。

**bad case**：`path` 直接写「当议会评审需要过程标准核对、轮际对账或交付审计」。实参不是路径，内联散文，B13 后由 `INLINE_PROSE` 机判。
