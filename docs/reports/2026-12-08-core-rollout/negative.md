# negative：负例对照（V-7 / TC-024）

> 批次：B1（Task 3 出口）
> 建法：`git worktree add --detach tmp/tc-core-rollout/<case> HEAD` + `node_modules` 目录联结 + `output/` 复制；注入只改副本内文件，跑完 `git worktree remove --force`。
> 口径：每行一场「副本内改一处 → 目标码从 0 变 1 → 不带 `--report` 的默认模式 exit 1」。

| 器 | 副本 | 注入点 | 命令 | 输出首行 | 退出码 |
|---|---|---|---|---|---|
| check-slots | `tmp/tc-core-rollout/tc024-1` | `reviewer-qa` 的 `seat.triggers[0].id` 改成 `随便写一句` | `node scripts/common/checks/check-slots.mjs --carrier agent --root tmp/tc-core-rollout/tc024-1` | `SLOT_UNREGISTERED : 1` | 1 |
| check-contracts | `tmp/tc-core-rollout/tc024-2` | `fixtures/contracts/agent/triggers/good.json` 的 `value[0].id` 改成 `随便写一句`（正例变不合格） | `node scripts/common/checks/check-contracts.mjs --carrier agent --run --root tmp/tc-core-rollout/tc024-2` | `CONTRACT_MISSING : 0`（次行 `CONTRACT_EXAMPLE_FAIL : 1`） | 1 |
| check-single-source | `tmp/tc-core-rollout/tc024-3` | `output/agents/reviewer-qa.md` 追加一行（渲染与盘上产物不再逐字节一致） | `node scripts/common/checks/check-single-source.mjs --carrier agent --tier T1 --root tmp/tc-core-rollout/tc024-3` | `RENDER_DRIFT : 1` | 1 |
| check-attribution | `tmp/tc-core-rollout/tc024-4` | `reviewer-qa` 的 `duty.action` 加 `"template": "动作：对{items}做评审"` | `node scripts/common/checks/check-attribution.mjs --carrier agent --root tmp/tc-core-rollout/tc024-4` | `STRUCT_FIELD_IN_DATA : 1` | 1 |

> 对照：同四份副本在**未注入前**先跑一遍——`tc024-3` 给 `RENDER_DRIFT : 0`、`tc024-1` 给 `SLOT_UNREGISTERED : 0`、`tc024-2` 给 `CONTRACT_EXAMPLE_FAIL : 0`、`tc024-4` 给 `STRUCT_FIELD_IN_DATA : 0`；四红均由注入引起，不是副本环境造成的。
> `RENDER_DRIFT` 的取数口径：`generate --check` 的 `baseline n/m` 是定值回显（`src/docgen/builders/cli.ts:240` 恒打 N/N），席级差异只体现在退出码，故该码按退出码折算（0 → `0`；非 0 → `1`）。

## 基数（B2 前 / B2 后）

> 下面这些码在 B2 前基数不为 0，故 `node --test` 里凡断言「改一处 → `CODE : 1`」的用例一律写成「副本计数 − 真件计数 = 1」；B2 后基数归零，该断言与 testcase 写的 `CODE : 1` 等价。

| 码 | B2 前基数 | B2 后基数 | 取数命令 |
|---|---|---|---|
| `CONTENT_NOT_ID` | 13 | 待 B2 回填 | `node scripts/common/checks/check-attribution.mjs --carrier agent --report` |
| `DISPLAY_UNMARKED` | 200 | 待 B2 回填 | `node scripts/common/checks/check-attribution.mjs --carrier agent --report` |
| `FORM_IMPL_IN_DATA` | 87 | 待 B2 回填 | `node scripts/common/checks/check-attribution.mjs --carrier agent --report` |
| `SKILL_REF_BROKEN` | 2 | 待 B5 回填 | `node scripts/common/checks/check-skill-refs.mjs --report` |
| `SKILL_REF_WARN` | 2 | 待 B5 回填 | `node scripts/common/checks/check-skill-refs.mjs --report` |

> `FORM_IMPL_IN_DATA` 的计数口径：**逐次计数**（每个命中的字符串值算 1，与席数无关，一个席可命中多次），判据按 PRD `docs/prd/20261208171501-core-rollout/index.md:163` 的单字级标点/模板字面（`；` `、` `或` `{`）+ 布局枚举（`space` / `none`）。当前 87 的构成：布局枚举 64（`sections.*.props.gap` 的 `none` 61 + `joiner` 的 `space` 3）+ `、` 13 + `{` 9 + `或` 1。
> 口径变更留痕：本表在 Fix round 1 之前记过 `FORM_IMPL_IN_DATA : 65`（旧判据只认 `、或` / `；` / `不用于：` / `{items}`，实测基数 64，夹具副本 +1 = 65）；旧判据窄于 PRD，已按 PRD:163 对齐，旧值作废。
> 未单开豁免的「拿不准」一笔：`reviewer-audit` 的 `records.transcript.shape[1].pattern` = `^\d{2}:\d{2}:\d{2}$`，其 `{` 是正则量词而非模板字面，按 PRD 逐字口径仍计入（不另造白名单；若认定为误伤需先改 PRD 口径）。


> 误报：0（四场负例各自只抬目标码，未连带抬其它码；`tc024-3` 另带 `CONTENT_IN_CODE : 5`、`tc024-4` 另带 `FORM_IMPL_IN_DATA` 的 B1 存量，均属存量债而非误报——存量读数见上表基数）。
