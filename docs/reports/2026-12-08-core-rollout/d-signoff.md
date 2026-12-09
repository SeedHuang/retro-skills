# D 批受控 diff 签署（连接符移出数据）

| 项 | 值 |
|---|---|
| 批次 | D（`join` / `joiner` / `lastJoiner` 移出模型，连接符固化石形进算子） |
| commit sha | `a5a9daa9` |
| 变更席 | 2 / 14（`senior-sdet`、`reviewer-audit`） |
| 零 diff 席 | 12 / 14（`d-sha256.before.txt` 与 `.after.txt` 逐行相等） |
| 词级差异 | 每席 1 处：`[-与-]{+、+}`（`d-worddiff.txt`） |
| 批准 | 用户 2026-12-09（落点 `docs/superpowers/plans/2026-12-09-d-join-structure.md` 批准节） |
| 执行 | 主 agent |
| 证据 | `d-sha256.before.txt`、`d-sha256.after.txt`、`d-worddiff.txt`、`negative.md` D 批段、`gate-record.md` 追认表 D（D 批）行 |
