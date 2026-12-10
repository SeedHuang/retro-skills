# 载体差异（agent / rule / skill）

| 载体 | 骨架 | 槽表要点 |
|---|---|---|
| agent | `data/docgen/models/skeletons/agent/base.json` | `seat` / `duty` / `must` / `never` / `conflict` / `checklist` / `outputFormat` / `outputs` / `permissions` / `ban` / `escalation` 十一节 |
| rule | 本期不做 | `title` / `trigger` / `obligations` / `gloss` / `meta` 五段，`cnJoin` 未类型化记 `TYPE_PENDING` |
| skill | 本期不做 | 无语义类型面，只走 `NO_CARRIER` |

各自只引用自己的 `base`；`resolveSkeleton(carrier, type)` 的 `carrier` 取上表第一列。
