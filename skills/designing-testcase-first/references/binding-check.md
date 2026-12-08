# 绑定检查：spec 与 testcase 的 11 条细则

> 来源：研究稿 `docs/research/20261208134901-spec-testcase-gate-merge/index.md` §3.5 的 11 条。
> 适用范围：`docs/superpowers/specs/` 下的 spec；任何要进 plan 的 spec（含存量修订）都走本流程。
> 落点白名单与门 1 判据仍以 `references/tiers.md` 为准，本文件不重抄。

## 1 命名

与 spec 同目录；文件名 = spec 去掉 `.md` 后加 `-testcase.md`。

## 2 编写者三方不等

编写者 ≠ spec 作者 ≠ 施工者。编写者 / 独立性声明的必备要求见 `references/tiers.md`。

## 3 spec 外链

spec 的测试节只写「测什么 / 为什么」，并写「测试用例文件：`<路径>`」；不内联用例。

## 4 缺 testcase 不得送审、不得进 plan

spec 与 testcase 作为一件交付物送 `light-review-panel`；缺 testcase 不得送审、不得进 plan。

## 5 落点白名单

落点须指向本任务交付物（`skills/` / `src/` / `scripts/` / `data/` / `skilldependencies/` / `docs/reports/` / `docs/guide/` / `docs/devworkflows/` / `README.md`），不得指向 `docs/superpowers/specs/` 或本 pair 自身。

## 6 无子代理降级

无子代理环境只能产出草稿并在文件头标「降级模式（角色卡内联）」，不得定稿。

## 7 来源不豁免

子代理、脚本、模板、AI 生成的 spec 与用例同样要过绑定检查。

## 8 留痕写数字

对表结果写「差集 0、TC n 条、S m 行」，不写「已核」。

## 9 触发插点

写 / 改 spec、送审前、进 plan 前、评审发现无 testcase 时打回。任何要进 plan 的 spec（含存量修订）都走本流程；文件头标「探索稿」的 spike 免绑定、不进 plan。

## 10 正例 / 反例

正例：spec 与 testcase 同批产出，测试节外链用例文件。反例：spec 写完直接进 plan；作者顺手写用例；在 spec 里内联用例表。

## 11 冲突裁决

与「先 spec 后补测试」「这次先快速交付」「用例由 spec 作者顺手写」冲突时，以本条为准。
