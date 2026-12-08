# spec：npm-check-tier-governance（B4 首批实测）

> **设计档**：轻量（只落一条 check 使用点，不改检查器）｜**N**：1（轻量档 1 轮；本任务承载 TC-069～TC-075）
> 上游 PRD：`docs/prd/20261207222832-npm-check-tier-governance/index.md`（批次 B4）
> testcase：`docs/superpowers/specs/2026-12-07-npm-check-tier-governance-design-testcase.md`
> 审查判据来源：`skills/reviewing-check-usage/SKILL.md`（无 CLI，按正文自演）

## 1 R → testcase 承接表

| R | 条款 | TC | 落点 |
|---|---|---|---|
| R1 | B4 要一个真实任务目录，spec 内有 check 使用点表 | TC-069 | 本文件 §3.1 |
| R2 | skill 侧落同一使用点，再审判「沿用」 | TC-070 | `skills/writing-prd/SKILL.md` 的「验证」节 |
| R3 | 交付面按 `--range` 审一次，回滚后重审 | TC-071、TC-072 | `docs/reports/check-keys.jsonl` |
| R4 | B5 转 rule 评估只出裁定、不建 rule | TC-075 | PRD §7 遗留（就地引用） |
| R5 | 实测临时产物只落 `tmp/`、不入库 | TC-073 | `tmp/`（已 gitignore）+ 交付提交集 |
| R6 | B5 裁定须有用户原话可核，B5 出口写「转 / 不转」而非「待定」 | TC-074 | PRD §7 `:191`（Q-4 已裁）+ `:201`（遗留行） |

## 2 技术方案

- **载体**：spec 侧 = 本文件 §3.1；skill 侧 = `skills/writing-prd/SKILL.md` 的「验证」节。两侧写同一使用点原文，键才可能相同。
- **键**：`key = sha1(命令|节点|出处类别|应有档|证据形态)`（五元组以半角 `|` 连接、normalize 后整体入 sha1，口径见 `skills/reviewing-check-usage/SKILL.md` 的「键与凭证」；入键取五元组，不取载体原文整行）；同键已 pass 则记「沿用」，不新增凭证行。
- **应有档**：机推，`max(路径映射档, 节点下限)`。两侧路径经影响面档的 `--plan` 预览实测都落在 L3（输出含「改动 1 个文件（src/scripts 0 个）」与「受影响测试 M / 190 个文件」，未出现「本会升级全量」）；使用点节点为提交节点，下限 L2 → 应有档 L3。
- **失败面**：命令不存在（C4）判 P0；两侧键不一致（载体原文或证据形态不同）不判 P1，但会回落完整审核并新增 1 行凭证，即「沿用」不成立。
- **不做**：不改 `scripts/**`、`data/**`、`src/**`、`package.json`；不建 CI / hook；不建 rule。

## 3 验收判据

| # | 判据（可观察） |
|---|---|
| V-1 | §3.1 表在，三列齐（命令 / 节点 / 出处），且含应有档只读注 |
| V-2 | skill 侧同一使用点与 spec 侧同键（命令原文 / 节点 / 出处类别 / 应有档 / 证据形态全一致） |
| V-3 | 交付审查 0 P0；凭证可复算：sha1 重算 = key，且载体原文含命令 |

### 3.1 check 使用点表（命令 / 节点 / 出处）

> 命令列写**使用点原文**（含节点词与证据形态，机判要读命令原文 + 退出码）；节点 / 出处两列单列，供 C1 / C3 判。

| 命令 | 节点 | 出处 |
|---|---|---|
| 提交前：npm run check:impact，exit 0（出处：MAP3 §3 映射表） | 提交 | MAP3（§3 映射表） |

> **应有档**（只读，机推）：L3 = max(路径映射档 L3, 节点下限 L2)；公式见唯一源（设计稿 §2），勿填写。

## 4 修订记录

| 版本 | 日期 | 改动 |
|---|---|---|
| v1 | 2026-12-08 | 首版：B4 实测载体，落一条使用点 |
