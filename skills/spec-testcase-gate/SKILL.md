---
name: spec-testcase-gate
description: Use when 写或修改 docs/superpowers/specs/ 下的 spec、把 spec 送议会、或让 spec 进入 plan 之前，需要核对「spec 与 testcase 绑定」的五条判据。Do not use for 写 spec 内容本身（走 designing-testcase-first）、议会评审流程（走 parliament）、质量与交付审计（走 dev-workflow）。
---

# spec 与 testcase 绑定

## 依赖

无外部依赖：纯文档技能，拷走后按本文件执行即可，不调用任何脚本。

一句话：spec 定稿前必须有一份由独立编写者产出的 testcase，两者作为一件交付物送审。

## 五条判据（缺一不合格）

| # | 判据 | 怎么算合格 |
|---|---|---|
| 1 | 文件存在 | 与 spec 同目录；文件名 = spec 去掉 `.md` 后加 `-testcase.md`；目录形态用目录内 `testcase.md` |
| 2 | 编写者独立 | 由 `senior-sdet` 在全新上下文编写；编写者 ≠ spec 作者 ≠ 施工者；文件头写「编写者 / 独立性声明」 |
| 3 | 用例合格 | 每条用例五要素齐（覆盖 / 前置 / 步骤 / 预期 / 判据）；负例与边界条数 ≥ 正例；覆盖总表每行指回 spec 节号或 R 编号 |
| 4 | spec 外链 | spec 的测试节只写「测什么 / 为什么」，并写「测试用例文件：`<路径>`」；不内联用例 |
| 5 | 一起送审 | spec 与 testcase 作为一件交付物送议会；缺 testcase 不得送议会、不得进 plan |

正例 / 反例、无子代理环境的降级口径、适用范围、冲突裁决与例外：按 `references/gate.md` 执行。读完必须逐条核对并产出「五条判据已核清单」，缺一项不合格。

## 验证

送审前逐条核五条判据：文件存在 → 独立性声明在位 → 五要素与负例比例 → spec 外链在位 → 开卷清单含两份。当前没有常驻脚本执行，核对结果写进送审说明；脚本落地后改为命令判据。
