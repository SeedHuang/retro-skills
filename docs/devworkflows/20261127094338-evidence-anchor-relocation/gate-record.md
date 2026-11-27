# 出口签字账：⑥ 段证据行号再锚定（D10）+ scripts 层共用 lib 抽取

> 实例路径：`docs/devworkflows/20261127094338-evidence-anchor-relocation/gate-record.md`；格式源 `skills/dev-workflow/references/gate-record-template.md`。
> 承载改动：①（D10）`docs/superpowers/specs/2026-10-27-s3-gate-wiring-design.md` §11.2 / §11.6（2026-11-27 增补）+ `tools/observation-check/relocate.mjs`；②（脚本层）`scripts/lib/cli.mjs` / `json.mjs` / `paths.mjs` 新增 + 23 个脚本改用（等价收敛，无新行为、无新判据）。
> 已签件变更：S3 spec 头注写明「正文已变 → 待 `②@S3` 重签」；本表即该次重签的签字面。

## 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | 范围：① ⑥ 段接线期再锚定（relocate.mjs 新增、artifact.mjs 增可选入参、gate-run.mjs 接线与 relocated 行、spec/testcase）；② scripts/ 共用 lib 抽取与物理分组（详见 ③@脚本分组；新增 lib/cli、json、paths；fail 5→1、toPosix 4→1、删死码 elements-from-json）。观察侧三件零改动。目标：① 重构增删行不再假红（限 quote 唯一命中）；② 重复实现收单源、行为不变。约束：归档只读、不新增错误码、PRD §4.3「该行含 quote」保留 | `git status --porcelain docs/superpowers/reviews .session/reviews` 0 行；`git diff -U0 tools/observation-check` 无新增 code:；`git status --porcelain scripts` 31 行；`npm run check` 末行 `check 全部通过`；`docs/prd/20261026205821-agent-card-contract.md:329` | 主 agent | 用户 | 待签 —— 范围/目标/约束已核，待用户确认后改「过」 |
| ② | spec+testcase 一件交付有；外链可达有；M 组 H56–H60 五要素齐且负 2 ≥ 正 1；缺省分支不被改红有；无新增错误码；三支红绿各有用例 | `node --test --test-reporter=tap "tools/observation-check/*.test.mjs"` 汇总行 `# tests 223`；M 组 `docs/superpowers/specs/2026-10-27-s3-gate-wiring-design-testcase.md:1007-1075` | 主 agent、senior-sdet | 审计（reviewer-audit） | 待签 —— 待审计核 spec:100-111 与 testcase:1007-1075 的逐条对位 |
| ②@脚本层 | 脚本层无新 spec/testcase（纯等价重构：无新判据、无新出口）；替代出口判据 = 仓门禁全绿 + 归档零改动 + 观察侧三件零改动；本条不改变 ② 对 D10 的 spec/testcase 要求 | 在 `docs/superpowers/specs` 分别以 Grep `lib/cli.mjs`、`lib/json.mjs`、`lib/paths.mjs` 检索 → 各 0 行；`npm run check` 末行 `check 全部通过`；`git diff --stat HEAD scripts` 末行 `76 files changed, 365 insertions(+), 694 deletions(-)` | 主 agent | 审计（reviewer-audit） | 不适用 —— 无 spec 可依（纯等价重构），等价性以门禁全绿判定；待审计确认 |
| ③@脚本分组 | scripts/ 根只留 check-all.mjs 入口；33 个生产脚本 + 31 个测试按用途移入 checks/eval/doc/tools；活引用同步（package.json、check-all 接线、组内 import、tools、skills、plans/current.json）；归档旧路径走退役前缀；门禁全绿 | `Get-ChildItem scripts -Directory` → checks 28 / doc 8 / eval 26 / lib 34 / tools 2，根层 1 个 .mjs；`npm run check` 末行 `check 全部通过`；`git status --porcelain scripts` 64 条改名 | 主 agent | 审计（reviewer-audit） | 待签 —— 待审计核目录形态与活引用同步 |
