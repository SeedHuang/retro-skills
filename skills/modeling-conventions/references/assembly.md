# 拼装（骨架 → 卡面）

## 1 四条

1. 节序：唯一来源是骨架 `sections` 数组顺序，`layout(type)` 返回合并后 id。
2. 节内顺序：骨架**不**表达节内顺序；节内字形归该节算子。
3. 标题与空行：节间恰好一个空行、文末恰好一个换行归装配器。
4. 条件：可选节 `when` 不满足静默跳过；`required` 节不得带 `when`。

## 2 骨架选择

骨架选择只引用、不决定：`resolveSkeleton(carrier, type)` 读 `base` 再按 `type` 合并派生；本期三个类型全指 `base`。

## 3 `when` 两种原子

- `{ path, exists: true }`：数据位（数组 / 字符串按非空判，其余按非 null 判）。
- `{ key: "writes" }`：派生位闭集（等价 `writesOf(model)` 非空）。

数组即全部满足，不做表达式求值。

## 4 骨架禁描述键

`description` / `note` 等描述键在 `parseSkeleton` 阶段硬失败 `SKELETON_UNKNOWN_FIELD`（exit 2）——散文在结构上写不进去。
