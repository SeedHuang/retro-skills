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

- 正例：`duty.action` 只放 `verb` / `objects` / `emit` / `manner` / `join` → 四码全 `0`。
- 反例：`duty.action` 加 `template` → `STRUCT_FIELD_IN_DATA : 1`；值写 `spec、或 plan` → `FORM_IMPL_IN_DATA : 1`；写 `scope: '成本与收益视角'` → `CONTENT_NOT_ID : 1`；`display` 去掉 `landingLabel` → `DISPLAY_UNMARKED : 1`。

## 5 引用

- 正例：`SKILL.md` 里 `[结论](references/conclusions.md)` 目标存在 → `SKILL_REF_BROKEN : 0`。
- 反例：指向 `references/<不存在的文件>.md` → `SKILL_REF_BROKEN : 1`。
