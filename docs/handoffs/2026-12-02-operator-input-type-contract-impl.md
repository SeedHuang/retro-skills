# Session 交接：retro-skills → 执行算子入参类型契约 plan（2026-12-02）

## 元信息

| 键 | 值 |
|---|---|
| 交接时间 | 2026-12-02 21:31（Asia/Shanghai） |
| 项目根 | `d:\Seed\retro-skills` |
| HEAD | `7247f6a7`（docs: 更新算子入参类型契约 PRD 细节与验收标准）；工作树：`M docs/prd/20261202185404-operator-input-type-contract.md` + 3 个未跟踪文件（`docs/superpowers/specs/2026-12-02-operator-input-type-contract-{testcase,design}.md`、`docs/superpowers/plans/2026-12-02-operator-input-type-contract.md`） |
| 验证基线 | `check-operator-system` → `gates 12/12`；`check-waivers` → `check-waivers ok（27 条豁免 / 0 过期）`；testcase 用例数 51；`npm run doc:name` → `命名检查通过（docs）`（21:31 实跑） |
| 继任自 | 无（首份 handoff） |
| 状态 | 有 2 个开放问题（见「开放问题」节）；U-3 未决，不阻断开工 |

## 项目定位

`d:\Seed\retro-skills` —— 用模型 JSON（rule / agent / skill）经确定性渲染生成 `output/` 文档，并自带 12 道算子门、豁免登记与语义审计的仓库。

## 现状

- 已完成 1：PRD 已提交（`7247f6a7`），含§7 九条 P0 修复、§4.7 豁免对账、§6 验收两档。
- 已完成 2：议会第 1 轮评审收口，9 张 P0 全关、终局审计 PASS（证据：`.session/reviews/2026-12-02-194049-operator-input-type-contract/cards.md` 九卡 + 同目录 `progress.md` 尾部）。
- 已完成 3：`write-spec-testcase-plan` 三份产物落盘；testcase 三方一致（3 轮）、spec 三方一致（3 轮 + 2 次补丁复核）、plan 交付审计通过（第 13 轮）。
- 已完成 4：B 类处置方案①（保留 judge + 4 条出句算子 + `sayBy` + 门 11 口径扩 §6.8）已写入 spec 与 plan。
- 提交状态：PRD 改动与三份新文档**均未提交**，commit 由用户决定；`git status` 见元信息表。
- 工作树异常：无（`.session/` 被 gitignore，属预期）。

## 过程记录

- `.session/reviews/2026-12-02-194049-operator-input-type-contract/`（`progress.md` 先读尾部；`cards.md` 九张 P0；`problems.md` 族台账）
- `.session/reviews/2026-12-02-202249-operator-input-type-contract-spec/`（`round-check.md` 先读 §8 之后；`delivery-audit.md` 先读 §19——交付审计通过）
- 历史交接词：无

## 本次任务

按 plan 执行算子入参类型契约改造；流程：B0 基线 → S0 PRD 同步 → M0 脚本注入 → M1 `check-input-contract` + `findings.jsonl` 写方 → M2 `accepts`/九码 → M3 `inputSchema` → M4 运行时守卫 → S1 判据基线 → S2 B 类 → S3 C 类 → S4 A 类 → P4 收口 → P5 清零；起点：B0。

## 范围依据

- 要读：`docs/superpowers/plans/2026-12-02-operator-input-type-contract.md` §1（B0）、§3（M0）、§4（M1）、§9（S2）
- 要读：`docs/superpowers/specs/2026-12-02-operator-input-type-contract-design.md` §6.1–§6.8（接口与码表）、§10（三轴与门账）、§12（观测与回滚）
- 要读：`docs/prd/20261202185404-operator-input-type-contract.md` §4.7（对账三条）、§5（P0–P5）、§6（两档验收）
- 要读：`docs/superpowers/specs/2026-12-02-operator-input-type-contract-testcase.md` TC-001/009/017/020/028/035/038/040/043/045
- 勿重做：PRD 的九条 P0 修复、testcase/spec/plan 的三轮审查、U-1/U-2/U-4/U-5 的裁决落字（均已闭环，见 `delivery-audit.md` §19）

## 开放问题

1. **U-3：`type Json = unknown` 这类裸别名是否计入 `--zero`？** 推断：采用「AST 解析别名链为主 + 正则 `type \w+ = unknown` 兜底」（依据：`spec` §17 第 9 条、`delivery-audit.md` §19 的 P2 清单）；请用户：确认或纠正。
2. **是否现在就动生产代码？** 推断：先签 PRD §7.2 八条决议再开工（依据：PRD 头部「未签字前不得据此改生产代码」）；请用户：确认签署，或明确「直接开工」以覆盖该限制。

## 既定约束（不要重新讨论、不要重新选型）

- 零 `unknown` 且不留白名单/预算 —— PRD:125 与 §4.5 误伤清单第 4 条
- 解码器单引擎 + `Json` 具体联合类型，非 `unknown` 别名 —— spec §4.2、§6.3
- `accepts` 不进豁免表，缺失归 `INPUT_CONTRACT_UNRESOLVED` —— spec §6.4（U-5-6 裁决）
- B 类处置 = 方案①（保留 judge + 出句算子 + `sayBy` + 门 11 口径扩） —— spec §10.1、§6.8（用户 2026-12-02 裁决）
- 每批产物零 diff（`output/` hash 排除 `output/registry/**`）+ 18 份 `_baseline.json` 无 diff —— plan §1、§16
- 脚本必须支持 `--root`/注入，否则相关用例只记「不可执行」 —— plan §3（M0）
- 不改渲染产物字节、不引入外部 schema 库 —— PRD §3.2

## 遗留裁决与留观项

- P2 17 条（措辞/命名/文档收口，不阻断） —— 来源：`delivery-audit.md` §19 P2 清单；收敛时机：M0 批或开工首日
- `statement-passthrough` 的「排版兜底 23」未定性 —— 来源：PRD §7.3 待核；收敛时机：S1 取基线时
- 门 1 分母 48 与豁免 26 条的对应关系 —— 来源：PRD §7.3；收敛时机：P4 删 `entry` 时复核

## 开工前先做

1. `git status --porcelain` 确认工作树仍是「1 改 + 3 未跟踪」；若不是，先问用户这些改动归属
2. 读 `docs/superpowers/plans/2026-12-02-operator-input-type-contract.md` §1 B0，先生成 `docs/reports/baseline/output-hash.txt` 与 `type-boundary.json`
3. 实跑基线：`node scripts/common/checks/check-operator-system.mjs`（末行应为 `gates 12/12`）、`node scripts/common/checks/check-waivers.mjs`（`27 条豁免 / 0 过期`）
4. 读 `.session/reviews/2026-12-02-202249-operator-input-type-contract-spec/delivery-audit.md` §19，确认无新增 P0/P1
5. 向用户拿开放问题 1、2 的答复（U-3 口径、是否签署 PRD 后开工）

## 开场话术

读 `docs/handoffs/2026-12-02-operator-input-type-contract-impl.md`，按交接词继续：执行算子入参类型契约 plan（从 B0 起）。注意：U-3 未决、PRD 待签字，先处理这两项。
