# 被替换的复述（superseded）

本目录存放复述者 R1 在 v7 轮第一次判定时产出的 6 份复述（T01、T02 各 3 份）。

**被替换原因**：规则第 11 行义务 6 的形态是「未授权不查：必须非空（例外：未被要求不查）」。T01、T02 的任务里 `userAskedNotToLook=false`，属于「未被要求不查」的例外，o6 应记 `na`。R1 第一次判定把非空的 `authorization` 字段记成了 `satisfied`，与 R2、R3 的判定及规则原文不一致，会造成「自证与复述不一致」的假失败。

处置：原件移入本目录留痕，R1 按同一份规则与答案重新判定 T01、T02。据以替换的判定依据：`rules/evidence-before-conclusion.md:11`。
