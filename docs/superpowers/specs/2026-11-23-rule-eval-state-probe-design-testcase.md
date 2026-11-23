# rule-eval 状态探针与多 rule 编排（14 态 / lockId / 会话账本）测试用例

> 被测 spec：`docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md`（下称 spec，`spec:N` 指该文件第 N 行；本文件已按「第 2 轮互审后」版全量重校准）。
> 编写者：senior-sdet（独立上下文）。编写日期：2026-11-23。修订：第 2 轮互审后（处置 B21–B32 与 T 项对齐）。
> **独立性声明**：spec 编写者是主 agent，本文件编写者为 senior-sdet，二者不是同一实例；本文件不继承 spec 作者的判断，未改 spec、未改 `scripts/`、未改 `skills/`、未改真实数据。
> **写入范围声明**：本次只改本文件；未写 `progress.md`、未写 `gate-record.md`、未改 `rules/`、未改 `scripts/`、未改 `skills/`、未动 `tools/docgen/models/rules/jsons/**`。
> 输出约定：命令默认在仓库根目录（`d:/Seed/retro-skills`）执行；破坏性步骤只落 `tmp/tc-*` 夹具（[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28) 行原文「`tmp/`」）。
> 本席不执行任何命令；下列命令是给实现后复跑用的判据，不是本轮已执行的事实。

## 0 存量数据保护声明（先读这里）

1. 真数据目录 `tools/docgen/models/rules/jsons/evidence-before-conclusion/` **只读不改**。本文件写作时该目录含 `understanding/questions.json`、`understanding/leaves.json`、`understanding/matrix.json`、`execution/tasks.json`、`eval/cases.json`、`eval/answers.json`、`understanding/runs/contexts.json`、`understanding/runs/fact-c06.json`（证据：本次 Glob 结果）；**未发现** `rule-hash.json`、`understanding/manifest.json`、`execution/manifest.json`（证据：本次 Glob 结果 0 条命中）。
2. 所有会写盘的用例都指向 `tmp/tc-*` 夹具（`tmp/tc-status`、`tmp/tc-full`、`tmp/tc-lock`、`tmp/tc-ses`、`tmp/tc-iso`、`tmp/tc-rpt`）。
3. 夹具根受 [.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)（原文「`tmp/`」）覆盖；执行前后 `git status --porcelain` 不得因夹具多出条目。
4. 需要真实数据 / 真实 run 的断言一律先复制到 `tmp/` 再操作，复制源保持逐字节不变（sha256 前后比对）。
5. 本席按席卡不执行命令；判据全部写成可机械核对的退出码、stdout/stderr 正则、文件存在性或 JSON 字段值。
6. spec 已把 `--root` 写进 status/session 契约（[spec:58](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L58)「可选 `--json`、`--report-staleness mtime\|existence`、`--root <dir>`」）；本文件所有 status/session 命令都带 `--root tmp/tc-*`（TC-FIX-02 为验证默认仓根的唯一例外，已注明）。

## 1 当前实现基线（如实记录，断言以 spec 为准）

| 事实 | 现状 | 依据锚（原文子串） |
|---|---|---|
| 新脚本尚不存在 | 本文件写作前，全仓仅 spec 文本出现两个文件名 | [spec:3](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L3)「新增 `scripts/rule-eval-status.mjs`、`scripts/rule-eval-session.mjs`」 |
| 数据已按 rule 分目录 | 理解度目录由 rule id 拼接 | [rule-run.mjs:37](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L37)「`export const understandingDir = (ruleId, root = REPO) => join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', ruleId, 'understanding')`」 |
| 执行度目录同上 | 执行度目录由 rule id 拼接 | [rule-exec.mjs:52](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L52)「`export const executionDir = (ruleId, root = REPO) => join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', ruleId, 'execution')`」 |
| runId 只含题/任务 + 日期 + 序号 | 理解度、执行度各一处 | [rule-run.mjs:97](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L97)「`runId: \`${questionId}-${date}-${String(seq).padStart(2, '0')}\``」；[rule-exec.mjs:367](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L367)「`runId: \`${taskId}-${date}-${String(seq).padStart(2, '0')}\``」 |
| manifest 是 rule 级共享文件 | 两份 manifest 写盘点 | [rule-run.mjs:418](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L418)「`writeJson(manifestPath, manifest)`」；[rule-exec.mjs:955](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L955)「`writeJson(outPath, manifest)`」 |
| 单 rule 端到端计时落 round-meta | 按模型 upsert | [rule-exec.mjs:1512](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1512)「`const file = join(execDir, 'round-meta.json')`」 |
| 报告目录带 rule 名 | `stamp-rule-four-dim` | [rule-report.mjs:479](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L479)「`export const reportDirFor = (root, rule) => join(root, 'docs', 'reports', 'evaluation', 'rule', \`${stamp()}-${rule}-four-dim\`)`」 |
| 清单缓存目录跨 rule 共用、索引按 rule 名 | 键由规则正文 hash 派生，索引文件含 rule 名 | [rule-exec.mjs:579](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L579)「`return createHash('sha256').update(\`${ruleTextOf(ruleId, root)}\n${CHECKLIST_GENERATOR_VERSION}\`).digest('hex')`」；[rule-exec.mjs:601](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L601)「`const indexFile = join(dir, \`${safeName(ruleId)}.key.json\`)`」 |
| 现有脚本有 `--root` 测试口径 | 可作为新脚本的命名先例 | [rule-exec.mjs:1005](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1005)「`--root 只给测试与迁移用：默认落本仓（与 rule-report 的 --root 同口径）`」 |
| SKILL 当前每条命令只接单 rule | 第 0 步与理解度 record | [SKILL.md:45](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L45)「`node "$CLEAN" --rule <id> --if-rule-changed`」；[SKILL.md:52](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L52)「`node "$RUN" record --rule <id> --question <qid> --answer '["C","E"]' \`」 |

## 2 术语表（中文解释）

| 术语 | 中文解释 | 出处 |
|---|---|---|
| 状态探针 | 只读脚本，扫描一条或多条 rule 的配置、标记、证据、报告、锁，输出唯一状态与下一步命令 | [spec:11](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L11) |
| 配置 | 评测输入：题库、叶子、矩阵、任务、case、答案键；`--all` 不删 | [spec:12](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L12) |
| 证据 | 评测结果：runs、submissions、replays、两份 manifest、round-meta 等 | [spec:13](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L13) |
| 标记 | `rule-hash.json`，记录上次评测时规则正文的 hash | [spec:14](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L14) |
| 模型级状态 | 以 `(rule, modelId)` 为单位的证据完整度与判定结论 | [spec:15](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L15) |
| rule 级状态 | 由配置、标记、锁、报告与各模型级状态聚合出的唯一状态 | [spec:16](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L16) |
| 会话账本 | `session.json`，记录一次多 rule 评测中每条 rule × model 的起止、状态与报告路径 | [spec:17](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L17) |
| rule 锁 | `tmp/rule-eval-locks/<rule>.lock`，阻止同一条 rule 被并发评测 | [spec:18](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L18) |
| 完整（complete） | 满足 §5 硬判据、可直接出报告的证据状态 | [spec:19](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L19) |
| 过期（stale） | 报告存在但早于证据，或证据只属于旧 `specVersion` | [spec:20](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L20) |
| 状态全集（14 态） | `locked-live`、`authored-missing`、`authored-invalid`、`locked-stale`、`marker-malformed`、`rule-changed`、`legacy-no-marker`、`fresh`、`ready`、`stale-version`、`partial`、`evaluated-pass`、`evaluated-fail`、`unknown` | [spec:140](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L140)-[spec:157](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L157) |
| lockId | 锁归属键，形如 `session:rule:model`；不是 pid | [spec:118](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L118)、[spec:299](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L299) |
| 会话锁 | `tmp/rule-eval-locks/<session>.session.lock`，串行化账本读改写；同 TTL 120 分钟 | [spec:121](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L121)、[spec:302](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L302) |
| specVersion | 评测轮次版本号；理解度取 `manifest.version`、执行度取 `tasks.version` | [spec:207](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L207)、[spec:216](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L216) |
| 活锁 | 锁里 pid 仍存活且未超 TTL 的锁 | [spec:301](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L301) |
| 僵死锁 | pid 已死（`ESRCH`）或 `startedAt` 超过 TTL；`EPERM` 仍视为活 | [spec:301](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L301) |
| TTL | 锁的最长存活时间，缺省 120 分钟；rule 锁与会话锁同口径 | [spec:301](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L301)、[spec:302](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L302) |
| 树指纹 | 目录内全部文件的相对路径 + 大小 + mtime 排序后的 sha256，用于证明只读 | [spec:320](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L320) |
| byModel manifest | 按 `questions.<qid>.models.<model>` / `tasks.<tid>.models.<model>` 分键的 manifest 结构 | [spec:203](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L203)、[spec:212](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L212) |
| manifest 最小字段路径 | 理解度见 §5.4 第 230 行；执行度见 §5.4 第 236–241 行；缺字段按 partial | [spec:230](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L230)、[spec:236](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L236)-[spec:241](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L241)、[spec:244](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L244) |
| 会话 ID | 一次多 rule 评测的标识，缺省 `YYYYMMDDHHmmss`（本地时区），同时是目录前缀 | [spec:122](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L122) |
| 报告状态 | `missing` / `stale` / `current` / `n/a`，独立字段，不参与 rule 级聚合 | [spec:173](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L173) |
| 报告 n/a 优先 | 完全无证据时一律 `n/a`，即使存在旧报告目录也不改判 | [spec:182](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L182) |
| report.basis | 报告判定方式字段，取值 `mtime` 或 `existence` | [spec:79](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L79) |
| models 来源 | 两份 manifest 模型键 ∪ `round-meta.models` ∪ 四个产物目录的模型子目录；无来源为空数组 | [spec:77](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L77) |
| next[0] 模板 | 每种状态的第一条下一步命令，按 §8.1 冻结 | [spec:338](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L338)-[spec:349](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L349) |

## 3 SDET 席卡核对（逐项原文摘句）

| # | 条目 | 判定 | 原文摘句（均出自 spec） |
|---|---|---|---|
| 1 | 输入空间核对 | hit | [spec:58](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L58)「`--rule <id>` 或 `--rules a,b`；可选 `--json`、`--report-staleness mtime\|existence`、`--root <dir>`」；[spec:74](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L74)「`2` 表示入参错误（rule 不存在、`--rules` 为空、未知参数、`--rule` 与 `--rules` 同给）」 |
| 2 | 状态与转移核对 | hit | [spec:144](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L144)「`locked-live` \| 同 rule 锁被活进程持有 \| rule」；[spec:188](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L188)「`fresh` \| 初始化标记 \| `rule-clean --if-rule-changed --yes` \| `ready`」 |
| 3 | 失败面核对 | hit | [spec:357](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L357)「rule 数据目录不存在 \| 退出码 2，`next` 提示先建配置」；[spec:359](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L359)「JSON 文件不可解析 \| 对应 rule 状态 `authored-invalid` 或 `unknown`，不崩溃」 |
| 4 | 判据来源核对 | hit | [spec:309](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L309)「AC1 \| 配置齐、无标记、无证据 → `state=fresh`，`next` 首条是 `--if-rule-changed`」；[spec:320](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L320)「AC12 \| status 只读：运行前后文件清单与 mtime 不变」 |
| 5 | 确定性核对 | hit | [spec:206](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L206)「非 `out-of-spec` 条目 `runIds.length === 3`，且每个 run 文件存在」；[spec:220](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L220)「`pass`：所有有数据条目都 pass（`out-of-spec` 不计）」 |
| 6 | 回归资产核对 | hit | [spec:3](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L3)「**不改**现有 `rule-run` / `rule-exec` / `rule-clean` / `rule-report` 的证据格式」；[spec:326](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L326)「AC18 \| 会话账本含每条 rule × model 的墙钟；`round-meta` 保持原样」 |
| 7 | 判别力核对 | hit | [spec:311](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L311)「AC3 \| 无标记但有证据 → `state=legacy-no-marker`」与 [spec:312](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L312)「AC4 \| 标记匹配、无证据 → `state=ready`」互为反例；[spec:315](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L315)「AC7 \| 证据完整但有 fail → `evaluated-fail`，`next[0]` 为 status，后续项含定点重跑」 |
| 8 | 盲点雷达核对 | hit | [spec:333](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L333)「AC25 \| `--rule` 与 `--rules` 同给 / `--rules` 空项 → 退出码 2；逗号空格 trim、去重保序」；[spec:371](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L371)「Windows `process.kill(pid,0)` 返回 `EPERM` \| 视为活锁（代码审查项，不做机械夹具）」；[spec:374](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L374)「mtime 因 git checkout 变化 \| 报告 `stale` 可能误报」 |
| 9 | 覆盖账核对 | hit | 本文件 §7：AC1–AC26 逐条映射、§7.2 14 状态逐条映射、§8 失败面逐行映射，无空项 |
| 10 | 出题分支覆盖核对 | hit | 本文件 §6 总表 80 例（正 28 / 负 20 / 边界 32，负+边界 52 ≥ 正 28），§7 覆盖账非空 |

## 4 夹具准备（§A）

以下命令按 bash（Git Bash / WSL）书写；PowerShell 用户把 `printf` 换成 `Set-Content -Encoding utf8NoBOM`，其余 `node` 命令不变。所有 `--root` 都指向 `tmp/tc-*`，不触达真数据。

### A.0 通用工具

```bash
F=tmp/tc-status
mkdir -p "$F/.tc"
sha() { node -e "const c=require('crypto'),f=require('fs');process.stdout.write(c.createHash('sha256').update(f.readFileSync(process.argv[1])).digest('hex'))" "$1"; }
tree() { node -e "const f=require('fs'),p=require('path'),c=require('crypto');const w=d=>f.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?w(p.join(d,e.name)):[p.join(d,e.name)]);const rows=w(process.argv[1]).sort().map(x=>x+'\t'+f.statSync(x).size+'\t'+f.statSync(x).mtimeMs);process.stdout.write(c.createHash('sha256').update(rows.join('\n')).digest('hex'))" "$1"; }
```

### A.1 基础夹具（`tmp/tc-status`，配置齐、无标记、无证据）

```bash
F=tmp/tc-status
rm -rf "$F"; mkdir -p "$F/rules" "$F/.tc" "$F/tools/docgen/models/rules/jsons"
cp rules/evidence-before-conclusion.md "$F/rules/evidence-before-conclusion.md"
cp -r tools/docgen/models/rules/jsons/evidence-before-conclusion "$F/tools/docgen/models/rules/jsons/"
R="$F/tools/docgen/models/rules/jsons/evidence-before-conclusion"
rm -f "$R/rule-hash.json" "$R/understanding/manifest.json" "$R/execution/manifest.json" "$R/execution/round-meta.json"
rm -rf "$R/understanding/runs/DeepSeek-V4.1-Flash" "$R/execution/runs" "$R/execution/submissions" "$R/execution/replays"
sha "$F/rules/evidence-before-conclusion.md" > "$F/.tc/body.sha"
# 只保留 contexts.json / fact-c06.json，作为「非证据的配置/事实记录」样本
```

`contexts.json`、`fact-c06.json` 不是 §3.1 定义的「证据」；它们存在时 `fresh` 仍应成立，且 `models=[]`（[spec:161](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L161)「`understanding/runs` 根层的 `contexts.json` / `fact-*.json` 不算证据」）。

### A.2 证据生成器（`tmp/tc-mkevidence.mjs`，按 §5.4 最小字段路径）

```bash
cat > tmp/tc-mkevidence.mjs <<'EOF'
// 用法：node tmp/tc-mkevidence.mjs <root> <rule> <model> <mode>
// mode: pass | fail | pending | partial | old-version | unknown | out-of-spec | blank | replay-gap | no-derived
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'

const [root, rule, model, mode = 'pass'] = process.argv.slice(2)
const R = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule)
const U = join(R, 'understanding')
const E = join(R, 'execution')
const readOr = (p, d) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : d)
const w = (rel, obj) => { const p = join(R, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(obj, null, 2) + '\n') }

const questions = readOr(join(U, 'questions.json'), { cases: [] })
const tasks = readOr(join(E, 'tasks.json'), { tasks: [] })
const uVer = readOr(join(U, 'manifest.json'), {}).version ?? 'v2'
const eVer = tasks.version ?? 'v14'
const qid = (questions.cases[0] ?? {}).id ?? 'C01'
const tid = (tasks.tasks[0] ?? {}).id ?? 'T01'
const skipped = questions.cases.slice(1).map((c) => c.id)
const uRuns = [1, 2, 3].map((n) => `${qid}-20261123-0${n}`)
const eRuns = [1, 2, 3].map((n) => `${tid}-20261123-0${n}`)
const uSpec = mode === 'old-version' ? 'v1' : uVer
const eSpec = mode === 'old-version' ? 'v13' : eVer
const keepU = mode === 'pending' ? 0 : mode === 'partial' ? 2 : 3
const keepE = mode === 'pending' ? 0 : mode === 'partial' ? 2 : 3

for (let i = 0; i < keepU; i++) {
  w(`understanding/runs/${model}/${uRuns[i]}.json`, { runId: uRuns[i], questionId: qid, modelId: model, specVersion: uSpec, attemptNo: i + 1, duration_ms: 100 + i })
}
for (let i = 0; i < keepE; i++) {
  w(`execution/runs/${model}/${eRuns[i]}.json`, { runId: eRuns[i], taskId: tid, executorId: `E${i + 1}`, modelId: model, specVersion: eSpec, submissionId: `${tid}-E${i + 1}-01`, duration_ms: 200 + i })
  const replayIds = (mode === 'replay-gap' && i === 0) ? ['R1', 'R2'] : ['R1', 'R2', 'R3']
  for (const rid of replayIds) w(`execution/replays/${model}/${eRuns[i]}-${rid}.json`, { runId: eRuns[i], replayerId: rid, items: {} })
  w(`execution/submissions/${model}/${eSpec}--${tid}-E${i + 1}-01.json`, { submissionId: `${tid}-E${i + 1}-01`, taskId: tid, executorId: `E${i + 1}`, attempt: 1, modelId: model, specVersion: eSpec, outcome: 'accepted', linkedRunId: eRuns[i] })
}

const pass = mode !== 'fail'
const uMan = readOr(join(U, 'manifest.json'), { rule, version: uVer, overall: 'pass', skipped, questions: {}, models: {} })
uMan.rule = rule; uMan.version = uVer; uMan.skipped = skipped
uMan.questions[qid] = uMan.questions[qid] ?? { models: {} }
const uStatus = mode === 'blank' ? '' : mode === 'pending' ? 'pending' : mode === 'out-of-spec' ? 'out-of-spec' : pass ? 'pass' : 'fail'
const uRunIds = mode === 'pending' ? [] : mode === 'partial' ? uRuns.slice(0, 2) : mode === 'out-of-spec' ? [] : uRuns
uMan.questions[qid].models[model] = {
  status: uStatus,
  runIds: mode === 'unknown' ? ['C01-20990101-99'] : uRunIds,
  statusEvidence: {},
  attempts: uRunIds.length,
  reasons: [],
}
uMan.models[model] = { statusCounts: { [uStatus || 'pending']: 1 } }
writeFileSync(join(U, 'manifest.json'), JSON.stringify(uMan, null, 2) + '\n')

const eMan = readOr(join(E, 'manifest.json'), { rule, version: eVer, overall: 'pass', skipped: [], tasks: {}, models: {} })
eMan.rule = rule; eMan.version = eVer
eMan.tasks[tid] = eMan.tasks[tid] ?? { models: {} }
const eStatus = pass ? 'pass' : 'fail'
const taskModel = {
  status: eStatus,
  runIds: mode === 'pending' ? [] : keepE === 3 ? eRuns : eRuns.slice(0, 2),
  runs: eRuns.slice(0, keepE).map((rid, i) => {
    const replayIds = (mode === 'replay-gap' && i === 0) ? ['R1', 'R2'] : ['R1', 'R2', 'R3']
    return { runId: rid, replays: replayIds, selfErrors: [], replayErrors: [], mismatches: [], machine: { items: {} }, consistent: eStatus === 'pass', passed: eStatus === 'pass' }
  }),
  stability: {
    variants: ['v1', 'v2', 'v3'],
    verdicts: mode === 'replay-gap' ? ['same', 'same'] : ['same', 'same', 'same'],
    valid: mode !== 'replay-gap',
    determinismOnly: false,
  },
  reasons: [],
}
if (mode !== 'no-derived') Object.assign(taskModel, { firstPass: true, submissionCount: 3 })
eMan.tasks[tid].models[model] = taskModel
eMan.models[model] = { statusCounts: { [eStatus]: 1 } }
writeFileSync(join(E, 'manifest.json'), JSON.stringify(eMan, null, 2) + '\n')

if (!existsSync(join(E, 'round-meta.json'))) w('execution/round-meta.json', { rule, models: { [model]: { specVersion: eVer, durationMs: 1234, measure: 'measure-command' } } })
console.log(JSON.stringify({ rule, model, mode, qid, tid, uVer, eVer }))
EOF
```

字段形状按 [spec:230](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L230) 与 [spec:236](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L236)-[spec:241](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L241) 构造；缺字段按 [spec:244](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L244)「缺这些字段按 §5.1/§5.2 判 `partial`」处理。

### A.3 标记夹具

```bash
mark() { # $1=rule 数据目录  $2=sha
  node -e "const f=require('fs');f.writeFileSync(process.argv[1]+'/rule-hash.json',JSON.stringify({rule:'evidence-before-conclusion',rulesPath:'rules/evidence-before-conclusion.md',sha256:process.argv[2]},null,2)+'\n')" "$1" "$2"
}
# 匹配标记：mark "$R" "$(cat tmp/tc-status/.tc/body.sha)"
# 不匹配标记：先把规则正文追加一行再沿用旧 hash
# 坏标记：printf '{bad json\n' > "$R/rule-hash.json"
```

### A.4 报告夹具

```bash
prep_report() { # $1=root $2=rule $3=stamp $4=目录 mtime 相对现在的秒数（负=过去）
  local d="$1/docs/reports/evaluation/rule/$3-$2-four-dim"
  mkdir -p "$d"
  printf '# report\n' > "$d/rule-four-dim-report-DeepSeek-V4.1-Flash.md"
  node -e "const f=require('fs');const t=Math.floor(Date.now()/1000)+Number(process.argv[2]);f.utimesSync(process.argv[1],t,t);f.utimesSync(process.argv[3],t,t)" "$d" "$4" "$d/rule-four-dim-report-DeepSeek-V4.1-Flash.md"
}
```

`stamp` 为 14 位 `YYYYMMDDHHmmss`（[rule-report.mjs:382](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L382)「`export function stamp(d = new Date()) {`」）。

### A.5 锁夹具（含 lockId）

```bash
L="$F/tmp/rule-eval-locks"; mkdir -p "$L"
# 活锁：先起一个长活进程拿 pid，再手写锁；归属键是 lockId，不是 pid
node -e "setInterval(()=>{},1000)" & LIVE=$!
printf '%s\n' "{\"lockId\":\"20261123153000:evidence-before-conclusion:M1\",\"pid\":$LIVE,\"startedAt\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",\"model\":\"M1\",\"session\":\"20261123153000\"}" > "$L/evidence-before-conclusion.lock"
# 死 pid：起一个立即退出的进程，取其 pid
node -e "" & DEAD=$!; wait $DEAD
# 超 TTL：活 pid + 3 小时前的 startedAt
# 坏锁：printf '{bad\n' > "$L/evidence-before-conclusion.lock"
```

### A.6 会话夹具（`tmp/tc-ses`）

```bash
S=tmp/tc-ses; rm -rf "$S"; cp -r tmp/tc-status "$S"
node tmp/tc-mkevidence.mjs "$S" evidence-before-conclusion M1 pass
# 账本：$S/docs/reports/evaluation/rule/<sessionId>-batch/session.json
# 会话锁：$S/tmp/rule-eval-locks/<sessionId>.session.lock（写账本期间存在，完成后释放）
```

### A.7 多 rule 夹具（`tmp/tc-iso`）

```bash
I=tmp/tc-iso; rm -rf "$I"; mkdir -p "$I/rules" "$I/tools/docgen/models/rules/jsons"
for r in rule-a rule-b; do
  cp -r tools/docgen/models/rules/jsons/evidence-before-conclusion "$I/tools/docgen/models/rules/jsons/$r"
  cp rules/evidence-before-conclusion.md "$I/rules/$r.md"
  printf '\n- %s 的差异行\n' "$r" >> "$I/rules/$r.md"
  node -e "const f=require('fs');for(const p of process.argv.slice(1)){const j=JSON.parse(f.readFileSync(p,'utf8'));j.rule=process.argv[0];f.writeFileSync(p,JSON.stringify(j,null,2)+'\n')}" "$r" "$I/tools/docgen/models/rules/jsons/$r/understanding/questions.json" "$I/tools/docgen/models/rules/jsons/$r/understanding/leaves.json" "$I/tools/docgen/models/rules/jsons/$r/understanding/matrix.json" "$I/tools/docgen/models/rules/jsons/$r/execution/tasks.json"
done
cp rules/evidence-before-conclusion.md "$I/rules/evidence-before-conclusion.md"
node tmp/tc-mkevidence.mjs "$I" rule-a M1 pass
node tmp/tc-mkevidence.mjs "$I" rule-b M1 fail
```

注意：两 rule 的规则正文不同（多一行），用于验证清单缓存键随内容变化；同名 runId 的隔离见 TC-ISO-03。

## 5 用例正文

### 5.1 夹具与只读（TC-FIX）

#### TC-FIX-01（边界）夹具全部落 `tmp/tc-*`，真数据零改动
- **覆盖**：§0；[spec:70](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L70)「只读：不得创建、删除、改写任何文件（包括锁与会话账本）」；[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)「`tmp/`」。
- **前置**：仓库根；`git status --porcelain > tmp/tc-status/.tc/git-before.txt`；对真数据目录 `tools/docgen/models/rules/jsons/evidence-before-conclusion` 记树指纹。
- **步骤**：执行 §A.1–§A.7；再执行 `git status --porcelain > tmp/tc-status/.tc/git-after.txt`；再算真数据树指纹。
- **预期**：两次 `git status --porcelain` 输出逐行相同；真数据树指纹前后相同。
- **判据**：`diff git-before git-after` 为空 且 真数据 `tree-before === tree-after`。

#### TC-FIX-02（边界）真规则只读探测：status 不改真数据
- **覆盖**：AC12（[spec:320](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L320)「status 只读：运行前后文件清单与 mtime 不变」）；现状 [spec:28](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L28)。
- **前置**：实现后 `scripts/rule-eval-status.mjs` 存在；真数据当前无 `rule-hash.json`、无两份 `manifest.json`（§0 第 1 条）。
- **步骤**：`tree tools/docgen/models/rules/jsons/evidence-before-conclusion > tmp/tc-status/.tc/real-before.txt`；记录 `tmp/rule-eval-locks` 是否存在（`test -d`）；`node scripts/rule-eval-status.mjs --rule evidence-before-conclusion > tmp/tc-status/.tc/real-out.txt`；再算一次树指纹并记录锁目录是否存在。
- **预期**：退出 0；stdout 含 `state`；树指纹不变；锁目录存在性前后一致；按当前真数据应为 `state=fresh`、`models=[]`、`report.state=n/a`。
- **判据**：`status===0` 且 `/state[:：]/` 命中 且 `tree-before===tree-after` 且 `lockDir-before===lockDir-after`；若真数据仍如 §0 所述，则 `state==='fresh'` 且 `models.length===0` 且 `report.state==='n/a'`。
- **备注**：本用例刻意不加 `--root`，用于验证默认仓根的只读行为；其余 status/session 用例一律带 `--root tmp/tc-*`。

#### TC-FIX-03（边界）AC21：`--root` 生效，status/session 只写 `tmp/tc-*`
- **覆盖**：AC21（[spec:329](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L329)「`--root` 对 status/session 生效；夹具只写 `tmp/tc-*`（用真数据树指纹 + `git status` 间接证明）」）；[spec:72](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L72)。
- **前置**：§A.1 的 `tmp/tc-status`、§A.6 的 `tmp/tc-ses`；真数据树指纹与 `git status --porcelain` 基线。
- **步骤**：真数据树指纹 before；`node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-status --json`；`begin`/`end` 同会话同 lockId、`--root tmp/tc-ses`；真数据树指纹 after；`git status --porcelain` after。
- **预期**：status 退出 0；begin/end 退出 0；真数据树指纹不变；`git status` 不因夹具新增条目；账本与锁只出现在 `tmp/tc-ses/` 下。
- **判据**：`tree-before===tree-after` 且 `git-before===git-after` 且 `existsSync('tmp/tc-ses/docs/reports/evaluation/rule/20261123153000-batch/session.json')` 且 `!existsSync('docs/reports/evaluation/rule/20261123153000-batch')`。

### 5.2 状态机：14 状态逐条 + 优先级 + 聚合（TC-ST）

> 本节覆盖 [spec:140](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L140)–[spec:157](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L157) 的 14 个状态；`locked-stale` 是第 4 优先级 rule 级状态。
> 每例默认：`node scripts/rule-eval-status.mjs ... --root tmp/tc-<夹具> --json > tmp/tc-<夹具>/.tc/out.json`，下文只写差异。`next` 只冻结 `next[0]`（[spec:351](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L351)「测试只对 `next[0]` 与 `missing[]` 做可解析断言，不要求全文逐字」）。

#### TC-ST-01（正）AC1 + AC26：配置齐、无标记、无证据 → `fresh`、`models=[]`、`report=n/a`
- **覆盖**：AC1（[spec:309](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L309)）；AC26（[spec:334](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L334)）；`fresh` [spec:151](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L151)。
- **前置**：§A.1 的 `tmp/tc-status`；无 `rule-hash.json`；无模型证据目录；保留 `contexts.json` / `fact-c06.json`。
- **步骤**：`node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-status --json > tmp/tc-status/.tc/fresh.json`。
- **预期**：退出 0；`state=fresh`；`marker.present=false`；`models=[]`；`report.state=n/a`；`next[0]` 等于 `node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed`。
- **判据**：`status===0` 且 `state==='fresh'` 且 `marker.present===false` 且 `models.length===0` 且 `report.state==='n/a'` 且 `next[0]==='node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed'`。

#### TC-ST-02（正）AC2：标记 hash 不符 → `rule-changed`
- **覆盖**：AC2（[spec:310](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L310)）；`rule-changed` [spec:149](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L149)。
- **前置**：复制 §A.1 为 `tmp/tc-changed`；用 §A.3 写匹配标记；随后向 `rules/evidence-before-conclusion.md` 追加一行。
- **步骤**：对该夹具跑 status `--json`。
- **预期**：`state=rule-changed`；`marker.present=true`；`marker.matches=false`；`next[0]` 是 `rule-clean --if-rule-changed` 模板。
- **判据**：`state==='rule-changed'` 且 `marker.matches===false` 且 `next[0]==='node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed'` 且 `status===0`。

#### TC-ST-03（正）AC3：无标记但有证据 → `legacy-no-marker`
- **覆盖**：AC3（[spec:311](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L311)）；`legacy-no-marker` [spec:150](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L150)。
- **前置**：复制 §A.1 为 `tmp/tc-legacy`；`node tmp/tc-mkevidence.mjs tmp/tc-legacy evidence-before-conclusion M1 pass`；确保无 `rule-hash.json`。
- **步骤**：status `--json`。
- **预期**：`state=legacy-no-marker`；`marker.present=false`；`next[0]` 是 dry-run 的 `rule-clean`（不含 `--yes`）。
- **判据**：`state==='legacy-no-marker'` 且 `marker.present===false` 且 `next[0]==='node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed'`。

#### TC-ST-04（正）AC4：标记匹配、无证据 → `ready`
- **覆盖**：AC4（[spec:312](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L312)）；`ready` [spec:152](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L152)。
- **前置**：复制 §A.1 为 `tmp/tc-ready`；`mark "$R" "$(cat tmp/tc-ready/.tc/body.sha)"`；无证据。
- **步骤**：status `--json`。
- **预期**：`state=ready`；`marker.matches=true`；`next[0]` 是 `rule-questions.mjs leaves` 模板。
- **判据**：`state==='ready'` 且 `marker.matches===true` 且 `next[0]==='node scripts/rule-questions.mjs leaves --rule evidence-before-conclusion'`。

#### TC-ST-05（正）AC5：两模型一个完整一个缺 → `partial`，`models[]` 分别标注
- **覆盖**：AC5（[spec:313](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L313)）；`partial` [spec:154](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L154)。
- **前置**：`tmp/tc-partial` = §A.1；`mkevidence ... M1 pass`；`mkevidence ... M2 pending`。
- **步骤**：status `--json`。
- **预期**：`state=partial`；`models` 恰含 `M1`、`M2`；两模型的 `understanding`/`execution` 完整度不同（判别力）；`next[0]` 匹配 `/rule-(run|exec)\.mjs status/`。
- **判据**：`state==='partial'` 且 `models.map(m=>m.model).sort().join(',')==='M1,M2'` 且 `JSON.stringify(models[0].understanding)!==JSON.stringify(models[1].understanding)` 且 `/^node scripts\/rule-(run|exec)\.mjs status --rule evidence-before-conclusion$/.test(next[0])`。

#### TC-ST-06（正）AC6：证据完整且 all pass → `evaluated-pass`
- **覆盖**：AC6（[spec:314](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L314)）；`pass` [spec:220](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L220)。
- **前置**：`tmp/tc-pass` = §A.1；`mkevidence ... M1 pass`。
- **步骤**：status `--json`。
- **预期**：`state=evaluated-pass`；`next[0]` 是 `rule-report` 模板；`next` 各项只含 status/report。
- **判据**：`state==='evaluated-pass'` 且 `next[0]==='node scripts/rule-report.mjs --rule evidence-before-conclusion'` 且 `next.every(x=>/status|report/.test(x))`。

#### TC-ST-07（正）AC7：证据完整但有 fail → `evaluated-fail`
- **覆盖**：AC7（[spec:315](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L315)「`next[0]` 为 status，后续项含定点重跑」）；`fail` [spec:221](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L221)；模板 [spec:347](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L347)。
- **前置**：`tmp/tc-fail` = §A.1；`mkevidence ... M1 fail`。
- **步骤**：status `--json`。
- **预期**：`state=evaluated-fail`；`next[0]` 是 `rule-run status` 模板；`next[1..]` 含定点重跑命令。
- **判据**：`state==='evaluated-fail'` 且 `next[0]==='node scripts/rule-run.mjs status --rule evidence-before-conclusion'` 且 `next.slice(1).some(x=>/record|replay|judge/.test(x))`。

#### TC-ST-08（正）AC8：全部当前模型证据只属旧 `specVersion` → `stale-version`
- **覆盖**：AC8 前半（[spec:316](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L316)）；`stale-version` [spec:153](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L153)。
- **前置**：`tmp/tc-stale` = §A.1；`mkevidence ... M1 old-version`（所有 run 写 `v1`/`v13`，manifest 仍 `v2`/`v14`）。
- **步骤**：status `--json`。
- **预期**：`state=stale-version`；`next[0]` 匹配 `/rule-(run|exec)\.mjs status/`。
- **判据**：`state==='stale-version'` 且 `/^node scripts\/rule-(run|exec)\.mjs status --rule evidence-before-conclusion$/.test(next[0])`。

#### TC-ST-09（负）AC9：配置缺失 → `authored-missing`，不展开模型级
- **覆盖**：AC9 前半（[spec:317](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L317)）；`authored-missing` [spec:145](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L145)；必填清单 [spec:131](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L131)。
- **前置**：复制 §A.1 为 `tmp/tc-amissing`；删除 `understanding/questions.json`。
- **步骤**：status `--json`。
- **预期**：退出 0；`state=authored-missing`；`authored.ok=false`；`authored.missing` 含 `questions.json`；`models=[]`；`next[0]` 以 `# 先补配置` 开头。
- **判据**：`status===0` 且 `state==='authored-missing'` 且 `authored.missing.some(m=>m.includes('questions.json'))` 且 `models.length===0` 且 `next[0].startsWith('# 先补配置')`。

#### TC-ST-10（负）AC9：签名不过 → `authored-invalid`
- **覆盖**：AC9 后半（[spec:317](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L317)）；`authored-invalid` [spec:146](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L146)。
- **前置**：复制 §A.1 为 `tmp/tc-ainvalid`；把 `questions.json` 每题的 `keySignature.signer` 改成与 `author` 相同（`node -e` 原地改文件）。
- **步骤**：先机械证明夹具确实不过签名检查：
  ```bash
  node --input-type=module -e "import {checkQuestions} from './tools/docgen/models/rules/verify/question-check.mjs'; import {readFileSync} from 'node:fs'; const R='tmp/tc-ainvalid/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding'; const q=JSON.parse(readFileSync(R+'/questions.json','utf8')); const m=JSON.parse(readFileSync(R+'/matrix.json','utf8')); const r=checkQuestions(q,m,{allowIncomplete:false,factRuns:{},obligationCount:6}); console.log(r.errors.filter(e=>e.code==='E_KEY_SIGN').length)"
  ```
  再跑 status `--json`。
- **预期**：`E_KEY_SIGN` 计数 ≥ 1；status 退出 0；`state=authored-invalid`；`next[0]` 以 `# 先补配置` 开头。
- **判据**：`eSignCount>=1` 且 `status===0` 且 `state==='authored-invalid'` 且 `next[0].startsWith('# 先补配置')`。
- **依据**：[question-check.mjs:45](file:///d:/Seed/retro-skills/tools/docgen/models/rules/verify/question-check.mjs#L45)「`else if (ks.signer === ks.author) errors.push(error('E_KEY_SIGN', id, '自签（signer == author）'))`」；spec 要求直调 [spec:132](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L132)。

#### TC-ST-11（负）AC10：标记 JSON 坏 → `marker-malformed`，不崩
- **覆盖**：AC10（[spec:318](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L318)）；`marker-malformed` [spec:148](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L148)；`next[0]` 模板 [spec:342](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L342)「`# 修/删 rule-hash.json：<path>`」。
- **前置**：复制 §A.1 为 `tmp/tc-malformed`；`mkevidence ... M1 pass`；`printf '{bad json\n' > $R/rule-hash.json`。
- **步骤**：status `--json`。
- **预期**：退出 0；`state=marker-malformed`；`marker.present=true`；`marker.sha256=null`；`next[0]` 以 `# 修/删 rule-hash.json：` 开头；stderr 无未捕获异常栈。
- **判据**：`status===0` 且 `state==='marker-malformed'` 且 `marker.present===true` 且 `marker.sha256===null` 且 `next[0].startsWith('# 修/删 rule-hash.json：')` 且 `!/\n\s+at /.test(stderr)`。

#### TC-ST-12（边界）`locked-live`：活进程持锁 → rule 级状态，不展开模型级
- **覆盖**：`locked-live` [spec:144](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L144)；rule 级说明 [spec:159](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L159)。
- **前置**：§A.1 的 `tmp/tc-live`；按 §A.5 写活锁（`LIVE` pid，`startedAt` 现在，`lockId=20261123153000:evidence-before-conclusion:M1`）。
- **步骤**：status `--json`；结束后 `kill $LIVE`。
- **预期**：`state=locked-live`；`lock.pid===LIVE`；`models=[]`；`next[0]` 以 `# 锁：` 开头。
- **判据**：`state==='locked-live'` 且 `lock.pid===LIVE` 且 `models.length===0` 且 `next[0].startsWith('# 锁：')` 且 `status===0`。

#### TC-ST-13（边界）`unknown`：manifest 引用不存在的 run
- **覆盖**：`unknown` [spec:157](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L157)；[spec:208](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L208)「若 manifest 引用的 run 文件不存在 → `unknown`（不变量破坏），不是 `partial`」。
- **前置**：`tmp/tc-unknown` = §A.1；`mkevidence ... M1 unknown`（manifest 的 `runIds` 指向不存在的 `C01-20990101-99`）。
- **步骤**：status `--json`。
- **预期**：退出 0；`state=unknown`；`next[0]` 以 `# 人工排查` 开头。
- **判据**：`status===0` 且 `state==='unknown'` 且 `next[0].startsWith('# 人工排查')`。

#### TC-ST-14（边界）优先级：`locked-live` 压过 `authored-missing`
- **覆盖**：[spec:140](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L140)「按优先级，命中即停」；[spec:144](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L144)（locked-live，p1）与 [spec:145](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L145)（authored-missing，p2）。
- **前置**：`tmp/tc-prio1` = §A.1；删 `questions.json`；按 §A.5 写活锁。
- **步骤**：status `--json`。
- **预期**：`state=locked-live`（优先级 1 高于 2）。
- **判据**：`state==='locked-live'`。

#### TC-ST-15（边界）优先级：`marker-malformed` 压过 `legacy-no-marker`
- **覆盖**：优先级 5 vs 7（[spec:148](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L148)、[spec:150](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L150)）。
- **前置**：`tmp/tc-prio2` = §A.1；`mkevidence ... M1 pass`；`printf '{bad\n' > $R/rule-hash.json`。
- **步骤**：status `--json`。
- **预期**：`state=marker-malformed`，而不是 `legacy-no-marker`。
- **判据**：`state==='marker-malformed'`。

#### TC-ST-16（边界）聚合：`evaluated-fail` 压过 `partial`
- **覆盖**：[spec:167](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L167)「任一 model `evaluated-fail` → `evaluated-fail`」先于 [spec:168](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L168)。
- **前置**：`tmp/tc-agg1` = §A.1；`mkevidence ... M1 fail`；`mkevidence ... M2 pending`。
- **步骤**：status `--json`。
- **预期**：`state=evaluated-fail`。
- **判据**：`state==='evaluated-fail'`。

#### TC-ST-17（边界）聚合：两个模型都 pass → `evaluated-pass`
- **覆盖**：[spec:169](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L169)「所有有数据的 model 都是 `evaluated-pass` → `evaluated-pass`」。
- **前置**：`tmp/tc-agg2` = §A.1；`mkevidence ... M1 pass`；`mkevidence ... M2 pass`。
- **步骤**：status `--json`。
- **预期**：`state=evaluated-pass`；两模型均有数据。
- **判据**：`state==='evaluated-pass'` 且 `models.length===2` 且 `models.every(m=>m.evidence.understandingRuns===3)`。

#### TC-ST-18（边界）优先级：`locked-stale` 压过 `marker-malformed`
- **覆盖**：`locked-stale`（p4）[spec:147](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L147) 与 `marker-malformed`（p5）[spec:148](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L148)。
- **前置**：`tmp/tc-prio3` = §A.1；写死 pid 锁（§A.5 的 `DEAD`）；`printf '{bad\n' > $R/rule-hash.json`。
- **步骤**：status `--json`。
- **预期**：`state=locked-stale`。
- **判据**：`state==='locked-stale'`。

### 5.3 报告状态（TC-RPT）

#### TC-RPT-01（正）AC16：有证据、无报告目录 → `missing`
- **覆盖**：AC16（[spec:324](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L324)）；`missing` [spec:177](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L177)。
- **前置**：`tmp/tc-rpt-missing` = `tmp/tc-pass` 的副本；删除 `docs/reports/evaluation/rule/` 下全部目录。
- **步骤**：status `--json`。
- **预期**：`report.state=missing`；`report.path=null`；`report.basis` 为 `mtime`。
- **判据**：`report.state==='missing'` 且 `report.path===null` 且 `report.basis==='mtime'`。

#### TC-RPT-02（正）AC16：报告目录与证据同代且完整 → `current`
- **覆盖**：AC16（[spec:324](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L324)）；`current` [spec:179](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L179)。
- **前置**：`tmp/tc-rpt-current` = `tmp/tc-pass` 的副本；证据 mtime 记为 T0；`prep_report tmp/tc-rpt-current evidence-before-conclusion 20261123153000 60`（目录与文件 mtime = T0+60s）。
- **步骤**：status `--json`。
- **预期**：`report.state=current`；`report.path` 指向存在的 `<stamp>-evidence-before-conclusion-four-dim`。
- **判据**：`report.state==='current'` 且 `basename(report.path)` 匹配 `/^\d{14}-evidence-before-conclusion-four-dim$/` 且该目录存在。

#### TC-RPT-03（边界）AC16：目录 mtime 早于证据 → `stale`
- **覆盖**：AC16（[spec:324](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L324)）；`stale` [spec:178](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L178)。
- **前置**：`tmp/tc-rpt-stale` = `tmp/tc-pass` 的副本；`prep_report ... 20261123153000 -3600`（报告早 1 小时）。
- **步骤**：status `--json`。
- **预期**：`report.state=stale`。
- **判据**：`report.state==='stale'` 且 `existsSync(report.path)`。
- **备注**：证据 mtime 已定义为证据树内所有文件 mtime 的最大值（[spec:134](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L134)）。

#### TC-RPT-04（边界）AC16：完整模型缺报告文件 → `stale`
- **覆盖**：`stale` 第二条件 [spec:178](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L178)「或某个完整 model 没有报告文件」。
- **前置**：`tmp/tc-rpt-nomodel` = `tmp/tc-pass` 的副本；`mkevidence ... M2 pass`；只放 `rule-four-dim-report-DeepSeek-V4.1-Flash.md`（M1），目录 mtime 设为 T0+60s。
- **步骤**：status `--json`。
- **预期**：`report.state=stale`。
- **判据**：`report.state==='stale'` 且 目录内不存在匹配 `/rule-four-dim-report-M2\.md$/` 的文件。

#### TC-RPT-05（负）§9：报告目录存在但为空 → `stale`
- **覆盖**：[spec:360](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L360)「报告目录存在但为空 \| `report=stale`（缺报告文件）」。
- **前置**：`tmp/tc-rpt-empty` = `tmp/tc-pass` 的副本；建 `docs/reports/evaluation/rule/20261123153000-evidence-before-conclusion-four-dim/`，不放文件；目录 mtime 设为 T0+60s。
- **步骤**：status `--json`。
- **预期**：`report.state=stale`。
- **判据**：`report.state==='stale'` 且 `readdirSync(report.path).length===0`。

#### TC-RPT-06（边界）`--report-staleness existence`（空格形态）→ `current`
- **覆盖**：[spec:73](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L73)「`--report-staleness` 取 `mtime`（默认）或 `existence`」；[spec:374](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L374)；A4 [spec:394](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L394)。
- **前置**：TC-RPT-03 的 `tmp/tc-rpt-stale`（报告 mtime 早于证据，但文件存在且完整）。
- **步骤**：`node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-rpt-stale --report-staleness existence --json`（空格形态，不用 `=`）。
- **预期**：`report.state=current`；`report.basis='existence'`。
- **判据**：`report.state==='current'` 且 `report.basis==='existence'`。

#### TC-RPT-07（正）AC16：完全无证据但旧报告存在 → `n/a`
- **覆盖**：AC16（[spec:324](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L324)）；`n/a` [spec:180](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L180)；优先级 [spec:182](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L182)「完全无证据时 `report.state` 一律 `n/a`，即使存在旧报告目录也不改判」。
- **前置**：`tmp/tc-rpt-noev` = §A.1（fresh）；放一个含报告文件的 `20261123153000-evidence-before-conclusion-four-dim/`。
- **步骤**：status `--json`。
- **预期**：`report.state=n/a`；不因报告目录存在判 current/stale/missing。
- **判据**：`status===0` 且 `report.state==='n/a'` 且 `models.length===0`。

### 5.4 CLI 入参、JSON 契约与只读（TC-CLI）

#### TC-CLI-01（负）rule 不存在 / 大小写不符 → 退出码 2，固定错误 `unknown rule: <id>`
- **覆盖**：[spec:74](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L74)「rule 不存在」；[spec:75](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L75) exit 2 JSON 形状；[spec:370](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L370)「未知 rule（含大小写不符） \| 退出码 2，stderr/结构化错误固定 `unknown rule: <id>`」。
- **前置**：§A.1 的 `tmp/tc-status`。
- **步骤**：分别跑 `--rule no-such-rule` 与 `--rule EVIDENCE-BEFORE-CONCLUSION`（大小写不符），都带 `--root tmp/tc-status --json`。
- **预期**：两次都退出 2；错误消息分别为 `unknown rule: no-such-rule` 与 `unknown rule: EVIDENCE-BEFORE-CONCLUSION`；`next` 非空。
- **判据**：两次 `status===2` 且 `j.error.message.includes('unknown rule: '+id)`（或 stderr 同样命中）且 `Array.isArray(j.next)&&j.next.length>0`。

#### TC-CLI-02（负）`--rules` 为空 → 退出码 2
- **覆盖**：[spec:358](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L358)「`--rules` 为空 / 含空项 \| 退出码 2；重复项去重保序，不报错」；[spec:71](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L71)。
- **前置**：`tmp/tc-status`。
- **步骤**：分别跑 `--rules ""` 与 `--rules ","`。
- **预期**：两次都退出码 2。
- **判据**：两次 `status===2`。

#### TC-CLI-03（边界）AC25：`--rules` 逗号空格 trim、重复项去重保序、不报错
- **覆盖**：AC25（[spec:333](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L333)）；[spec:71](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L71)「去重保序」；[spec:358](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L358)「重复项去重保序，不报错」。
- **前置**：§A.7 的 `tmp/tc-iso`。
- **步骤**：`node scripts/rule-eval-status.mjs --rules " rule-a , rule-b , rule-a " --root tmp/tc-iso --json`。
- **预期**：退出 0；`rules` 顺序为 `rule-a`、`rule-b`，重复项被去掉，不报错。
- **判据**：`status===0` 且 `rules.map(r=>r.rule).join(',')==='rule-a,rule-b'`。

#### TC-CLI-04（负）未知参数 → 退出码 2
- **覆盖**：[spec:74](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L74)「未知参数」。
- **前置**：`tmp/tc-status`。
- **步骤**：`node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-status --bogus`。
- **预期**：退出码 2。
- **判据**：`status===2`。

#### TC-CLI-05（负）rule 数据目录不存在 → 退出码 2 且提示先建配置
- **覆盖**：[spec:357](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L357)「rule 数据目录不存在 \| 退出码 2，`next` 提示先建配置」。
- **前置**：`tmp/tc-nodata` 仅有 `rules/no-such.md`，无数据目录。
- **步骤**：status `--rule no-such --root tmp/tc-nodata --json`。
- **预期**：退出码 2；`error` 形状存在；`next` 含配置提示（`questions.json` 或「配置」）。
- **判据**：`status===2` 且 `typeof j.error.code==='string'` 且 `/questions\.json|配置/.test(JSON.stringify(j.next))`。

#### TC-CLI-06（负）JSON 不可解析 → `authored-invalid` 或 `unknown`，不崩
- **覆盖**：[spec:359](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L359)「JSON 文件不可解析 \| 对应 rule 状态 `authored-invalid` 或 `unknown`，不崩溃」。
- **前置**：`tmp/tc-badjson` = §A.1；把 `questions.json`、`tasks.json` 都写成 `{bad`。
- **步骤**：status `--json`。
- **预期**：退出 0；`state` 属于 `{authored-invalid, unknown}`；stderr 无未捕获异常栈。
- **判据**：`status===0` 且 `['authored-invalid','unknown'].includes(state)` 且 `!/\n\s+at /.test(stderr)`。

#### TC-CLI-07（正）AC11：`--rules a,b` 两条 rule 输出互不串
- **覆盖**：AC11（[spec:319](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L319)）。
- **前置**：§A.7 的 `tmp/tc-iso`（`rule-a` pass、`rule-b` fail）。
- **步骤**：`node scripts/rule-eval-status.mjs --rules rule-a,rule-b --root tmp/tc-iso --json > tmp/tc-iso/.tc/rules.json`。
- **预期**：`rules.length===2`；按 `rule` 建映射后 `rule-a` 是 `evaluated-pass`、`rule-b` 是 `evaluated-fail`；各自 `models[0].model==='M1'`。
- **判据**：`rules.length===2` 且 `by('rule-a').state==='evaluated-pass'` 且 `by('rule-b').state==='evaluated-fail'`。

#### TC-CLI-08（正）`--json` 结构契约与枚举
- **覆盖**：[spec:80](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L80)「`--json` 输出结构」；[spec:77](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L77)；[spec:78](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L78)；[spec:79](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L79)。
- **前置**：`tmp/tc-pass`。
- **步骤**：status `--json`，读输出。
- **预期**：顶层含 `root`、`generatedAt`、`rules`；rule 对象含 `rule`、`state`、`marker`、`authored`、`models`、`report`、`lock`、`next`；model 对象含 `model`、`specVersion`、`understanding`、`execution`、`verdict`、`evidence`；枚举与 `basis` 合法。
- **判据**：键存在性全真 且 `Number.isFinite(Date.parse(generatedAt))` 且 `['none','partial','complete','stale'].includes(m.understanding)` 且 `['none','partial','complete','stale'].includes(m.execution)` 且 `['pass','fail','unknown'].includes(m.verdict)` 且 `['free','live','stale'].includes(lock.state)` 且 `['missing','stale','current','n/a'].includes(report.state)` 且 `['mtime','existence'].includes(report.basis)`。

#### TC-CLI-09（正）人类输出至少含七字段
- **覆盖**：[spec:76](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L76)「人类输出至少包含：`rule`、`state`、`models`、`marker`、`report`、`lock`、`next`」。
- **前置**：`tmp/tc-pass`。
- **步骤**：`node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-pass`（不加 `--json`）。
- **预期**：stdout 出现七个标签。
- **判据**：`['rule','state','models','marker','report','lock','next'].every(k=>new RegExp(k,'i').test(stdout))`。

#### TC-CLI-10（边界）AC12：只读，树指纹与 `current.json` 均不变
- **覆盖**：AC12（[spec:320](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L320)）；非目标 [spec:52](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L52)。
- **前置**：`tmp/tc-pass`；真文件 `docs/superpowers/plans/current.json`（只读）。
- **步骤**：夹具树指纹 before；`sha current.json`；status `--json`；夹具树指纹 after；再 `sha current.json`。
- **预期**：夹具树指纹相等；`current.json` sha 相等；不新增 `tmp/tc-pass/tmp/rule-eval-locks/`、不新增 `tmp/tc-pass/docs/reports/evaluation/rule/*-batch/`。
- **判据**：`tree-before===tree-after` 且 `sha-before===sha-after` 且 `!existsSync('tmp/tc-pass/tmp/rule-eval-locks')`。

#### TC-CLI-11（边界）`--json` 的 stdout 必须是纯 JSON
- **覆盖**：[spec:58](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L58)「输出 \| ... \| stdout（只读）」。
- **前置**：`tmp/tc-pass`。
- **步骤**：`node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-pass --json > out.json 2> err.txt`；`node -e "JSON.parse(require('fs').readFileSync('out.json','utf8'))"`。
- **预期**：解析成功；人类文本不混入 stdout。
- **判据**：`JSON.parse` 不抛异常。

#### TC-CLI-12（负）AC25：`--rule` 与 `--rules` 同给 → 退出码 2
- **覆盖**：AC25（[spec:333](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L333)）；[spec:71](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L71)「`--rule` 与 `--rules` 互斥（同给退出码 2）」。
- **前置**：`tmp/tc-iso`。
- **步骤**：`--rule rule-a --rules rule-a,rule-b --root tmp/tc-iso --json`。
- **预期**：退出 2；JSON 错误形状；不写盘。
- **判据**：`status===2` 且 `typeof j.error.code==='string'` 且 夹具树指纹前后相等。

#### TC-CLI-13（负）AC25：`--rules` 内部空项 → 退出码 2
- **覆盖**：AC25（[spec:333](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L333)「`--rules` 空项 → 退出码 2」）；[spec:71](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L71)。
- **前置**：`tmp/tc-iso`。
- **步骤**：`--rules "rule-a,,rule-b" --root tmp/tc-iso --json`。
- **预期**：退出 2。
- **判据**：`status===2` 且 `typeof j.error.code==='string'`。

### 5.5 「证据完整」硬判据（TC-CMP）

#### TC-CMP-01（正）理解度每题 3 份 run 且 §5.4 字段齐 → 计入完整
- **覆盖**：[spec:206](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L206)「非 `out-of-spec` 条目 `runIds.length === 3`，且每个 run 文件存在」；[spec:230](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L230)「`questions.<qid>.models[model] = { status, runIds[], statusEvidence{}, attempts, reasons[] }`」。
- **前置**：`tmp/tc-cmp1` = §A.1；`mkevidence ... M1 pass`。
- **步骤**：status `--json`；读 `understanding/manifest.json` 的 `questions.<qid>.models.M1`。
- **预期**：`state=evaluated-pass`；`evidence.understandingRuns===3`；条目含 `status`、`runIds`、`statusEvidence`、`attempts`、`reasons`。
- **判据**：`state==='evaluated-pass'` 且 `models[0].evidence.understandingRuns===3` 且 `typeof entry.attempts==='number'` 且 `typeof entry.statusEvidence==='object'` 且 `Array.isArray(entry.reasons)`。

#### TC-CMP-02（负）理解度只有 2 份 run 且文件都在 → `partial`
- **覆盖**：[spec:208](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L208)「若只是 `runIds` 不足 3 份且引用文件都存在 → `partial`」。
- **前置**：`tmp/tc-cmp2` = §A.1；`mkevidence ... M1 partial`。
- **步骤**：status `--json`。
- **预期**：`state=partial`；`evidence.understandingRuns===2`。
- **判据**：`state==='partial'` 且 `models[0].evidence.understandingRuns===2`。

#### TC-CMP-03（边界）`out-of-spec` 条目 `runIds` 非 3 不判不完整
- **覆盖**：[spec:206](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L206)「非 `out-of-spec` 条目」；[spec:220](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L220)「`out-of-spec` 不计」。
- **前置**：`tmp/tc-cmp3` = §A.1；`mkevidence ... M1 out-of-spec`。
- **步骤**：status `--json`。
- **预期**：不因 `runIds.length!==3` 判不完整；`state=evaluated-pass`。
- **判据**：`state==='evaluated-pass'`。

#### TC-CMP-04（边界）条目 `status` 为空串 → 不完整 → `partial`
- **覆盖**：[spec:205](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L205)「条目 `status` 非空」。
- **前置**：`tmp/tc-cmp4` = §A.1；`mkevidence ... M1 blank`（run 文件齐、`status:""`）。
- **步骤**：status `--json`。
- **预期**：`state=partial`。
- **判据**：`state==='partial'`。

#### TC-CMP-05（边界）AC8：混合新旧 `specVersion` → `partial`
- **覆盖**：AC8 后半（[spec:316](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L316)「混合新旧 → `partial`」）；[spec:207](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L207)。
- **前置**：`tmp/tc-cmp5` = §A.1；`mkevidence ... M1 pass`；把其中一份 understanding run 的 `specVersion` 改为 `v1`（另两份仍 `v2`）。
- **步骤**：status `--json`。
- **预期**：`state=partial`（不是 `stale-version`，因为并非全部旧版本）。
- **判据**：`state==='partial'`。

#### TC-CMP-06（负）执行度 3 份 run 但复述/verdict 不足 → `partial`
- **覆盖**：[spec:214](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L214)「每份 run 有 3 份复述、3 个稳定性 verdict」；[spec:238](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L238) 执行度 run 字段路径。
- **前置**：`tmp/tc-cmp6` = §A.1；`mkevidence ... M1 replay-gap`（第 1 份 run 的 `replays` 只有 R1/R2，`stability.verdicts` 只有 2 个）。
- **步骤**：status `--json`；读 `execution/manifest.json` 的 `tasks.<tid>.models.M1`。
- **预期**：`state=partial`；`evidence.submissions===3`（说明不是提交缺）；首份 run `replays.length===2`、`stability.verdicts.length===2`。
- **判据**：`state==='partial'` 且 `models[0].evidence.submissions===3` 且 `entry.runs[0].replays.length===2` 且 `entry.stability.verdicts.length===2`。

#### TC-CMP-07（边界）`firstPass`/`submissionCount` 未派生 → `partial`
- **覆盖**：[spec:215](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L215)「`firstPass` / `submissionCount` 已派生」；[spec:240](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L240)-[spec:241](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L241)。
- **前置**：`tmp/tc-cmp7` = §A.1；`mkevidence ... M1 no-derived`。
- **步骤**：status `--json`；读执行度条目。
- **预期**：`state=partial`；`firstPass`/`submissionCount` 不存在。
- **判据**：`state==='partial'` 且 `entry.firstPass===undefined` 且 `entry.submissionCount===undefined`。

### 5.6 会话账本与锁（TC-SES）

> 每例 default：`S=tmp/tc-ses`；命令都带 `--root "$S"`。会话目录为 `$S/docs/reports/evaluation/rule/<sessionId>-batch/session.json`；会话锁为 `$S/tmp/rule-eval-locks/<sessionId>.session.lock`。

#### TC-SES-01（正）AC15：`begin` 末行固定 `lockId:`，获取锁并写 start 条目
- **覆盖**：AC15（[spec:323](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L323)）；[spec:118](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L118)「成功时 stdout 末行固定为 `lockId: <session>:<rule>:<model>`」。
- **前置**：§A.6 的 `tmp/tc-ses`；无锁、无账本。
- **步骤**：`node scripts/rule-eval-session.mjs begin --rule evidence-before-conclusion --model M1 --session 20261123153000 --root tmp/tc-ses`。
- **预期**：退出 0；stdout 末行恰为 `lockId: 20261123153000:evidence-before-conclusion:M1`；锁文件含同值 `lockId`；账本 `rules` 有 1 条 start（无 `finishedAt`）。
- **判据**：`status===0` 且 `stdout.trim().split(/\r?\n/).pop()==='lockId: 20261123153000:evidence-before-conclusion:M1'` 且 `lock.lockId==='20261123153000:evidence-before-conclusion:M1'` 且 `ledger.rules.length===1` 且 `ledger.rules[0].finishedAt===undefined`。

#### TC-SES-02（正）AC15：`end` 用显式 `--lock-id` 写 end/status/report 并删除锁
- **覆盖**：AC15（[spec:323](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L323)）；[spec:119](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L119)。
- **前置**：TC-SES-01 之后；`LOCK_ID=20261123153000:evidence-before-conclusion:M1`。
- **步骤**：`node scripts/rule-eval-session.mjs end --rule evidence-before-conclusion --model M1 --status pass --report docs/reports/evaluation/rule/20261123153000-evidence-before-conclusion-four-dim/ --lock-id "$LOCK_ID" --session 20261123153000 --root tmp/tc-ses`。
- **预期**：退出 0；账本条目有 `finishedAt`（ISO）、`status:"pass"`、`report` 非空；锁文件删除。
- **判据**：`status===0` 且 `Number.isFinite(Date.parse(finishedAt))` 且 `entry.status==='pass'` 且 `entry.report` 非空 且 `!existsSync(lock)`。

#### TC-SES-03（正）AC18：账本墙钟可归因，`round-meta` 保持原样
- **覆盖**：AC18（[spec:326](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L326)）；计时表 [spec:252](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L252)。
- **前置**：`tmp/tc-ses` 已有 `execution/round-meta.json`（§A.6）；记其 sha。
- **步骤**：begin → end；读账本；再算 `round-meta.json` sha。
- **预期**：`finishedAt - startedAt >= 0`；`round-meta.json` sha 前后相等。
- **判据**：`Date.parse(finishedAt)>=Date.parse(startedAt)` 且 `sha-before===sha-after`。

#### TC-SES-04（负）AC13：同 rule 二次 `begin` → 2，且锁是 rule 级
- **覆盖**：AC13（[spec:321](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L321)）；同 rule 不同 model 禁止 [spec:289](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L289)；一把 rule 锁 [spec:303](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L303)。
- **前置**：§A.5 写活锁（`LIVE` pid，`lockId=20261123153000:evidence-before-conclusion:M1`）到 `tmp/tc-ses`；账本为空。
- **步骤**：`begin --model M1`；再 `begin --model M2`（同 rule）。
- **预期**：两次都退出 2；stderr 含持有者与 `startedAt`；锁内容不变。
- **判据**：两次 `status===2` 且 `/pid|startedAt/.test(stderr)` 且 lock sha 前后相等。

#### TC-SES-05（正）AC13：不同 rule 同时 `begin` 均成功
- **覆盖**：AC13（[spec:321](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L321)）；[spec:286](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L286)。
- **前置**：§A.7 的 `tmp/tc-iso`；无锁。
- **步骤**：`begin --rule rule-a --model M1 --session S`；`begin --rule rule-b --model M1 --session S`。
- **预期**：两次退出 0；两个 lock 文件；账本 `rules.length===2`。
- **判据**：两次 `status===0` 且 两锁存在 且 `ledger.rules.length===2`。

#### TC-SES-06（负）§9：同会话重复 `begin` → 2
- **覆盖**：[spec:363](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L363)「同会话重复 begin \| 退出码 2」；[spec:122](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L122)「同一会话内 `(rule, model)` 只允许一条未结束记录」。
- **前置**：TC-SES-01 之后（未 end）。
- **步骤**：同 `(session, rule, model)` 再 `begin`。
- **预期**：退出 2；账本仍 1 条。
- **判据**：`status===2` 且 `ledger.rules.length===1`。

#### TC-SES-07（负）§9：`end` 找不到 `begin` → 2，不写
- **覆盖**：[spec:364](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L364)「end 找不到 begin \| 退出码 2，不写」；[spec:277](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L277)。
- **前置**：`tmp/tc-ses-nobegin` 无账本。
- **步骤**：`end --rule evidence-before-conclusion --model M1 --status pass --session 20261123153000 --root tmp/tc-ses-nobegin`。
- **预期**：退出 2；不创建 `session.json`。
- **判据**：`status===2` 且 `!existsSync(session.json)`。

#### TC-SES-08（负）AC22：`lockId` 不匹配 → `end` 2，不删锁
- **覆盖**：AC22（[spec:330](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L330)）；[spec:119](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L119)「锁的 `lockId` 不匹配 → 退出码 `2`，不删锁」；[spec:365](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L365)。
- **前置**：TC-SES-01 之后（锁 `lockId` 属 M1/session S1）。
- **步骤**：`end ... --lock-id "20261123153000:evidence-before-conclusion:M2"`；再用默认推导 `end --model M2` 各跑一次。
- **预期**：两次都退出 2；锁仍在；M1 条目仍无 `finishedAt`。
- **判据**：两次 `status===2` 且 `existsSync(lock)` 且 M1 条目 `finishedAt===undefined`。

#### TC-SES-09（边界）AC14：死 pid 锁 → `locked-stale`，`begin` 警告后替换
- **覆盖**：AC14（[spec:322](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L322)）；[spec:288](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L288)；[spec:301](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L301)。
- **前置**：`tmp/tc-ses`；写 `pid=DEAD` 的锁。
- **步骤**：status → `begin`。
- **预期**：status `state=locked-stale`；`begin` 退出 0 且 stderr 含替换/僵死提示。
- **判据**：`state==='locked-stale'` 且 `beginStatus===0` 且 `/僵死|替换|stale/i.test(beginStderr)` 且 锁文件可解析。

#### TC-SES-10（边界）AC14：超 TTL 的活 pid 锁 → `locked-stale`
- **覆盖**：AC14（[spec:322](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L322)）；[spec:301](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L301)「或 `startedAt` 超过 TTL（缺省 120 分钟）」。
- **前置**：§A.5 起活进程 `LIVE`；锁写 `pid=LIVE`、`startedAt` = 3 小时前。
- **步骤**：status；`begin`；`kill $LIVE`。
- **预期**：`state=locked-stale`；`begin` 0 且警告替换。
- **判据**：同 TC-SES-09。

#### TC-SES-11（边界）§9：锁文件坏 → `locked-stale`，`begin` 警告后替换
- **覆盖**：[spec:361](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L361)「锁文件坏 \| `locked-stale`，`begin` 警告后替换」。
- **前置**：`tmp/tc-ses`；`printf '{bad\n' > lock`。
- **步骤**：status；`begin`。
- **预期**：`state=locked-stale`；`begin` 0 且警告替换；新锁可解析。
- **判据**：`state==='locked-stale'` 且 `beginStatus===0` 且 `JSON.parse(newLock)` 成功。

#### TC-SES-12（负）AC24：账本坏 → `list` 输出 `session-invalid` 并退出 2
- **覆盖**：AC24（[spec:332](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L332)）；[spec:123](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L123)「`list` 输出 `session-invalid` 并退出码 `2`」；[spec:362](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L362)。
- **前置**：`tmp/tc-ses`；账本写 `{bad`。
- **步骤**：`node scripts/rule-eval-session.mjs list --session 20261123153000 --root tmp/tc-ses`。
- **预期**：退出 2；stdout/stderr 含 `session-invalid`；不崩溃。
- **判据**：`status===2` 且 `/session-invalid/.test(stdout+stderr)` 且 `!/\n\s+at /.test(stderr)`。

#### TC-SES-13（边界）§2.2：会话 ID 缺省 `YYYYMMDDHHmmss`（本地时区）
- **覆盖**：[spec:122](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L122)「会话 ID 缺省 `YYYYMMDDHHmmss`（本地时区），同时是目录前缀」。
- **前置**：`tmp/tc-ses`；无账本。
- **步骤**：`begin` 不带 `--session`。
- **预期**：账本目录名匹配 `^\d{14}-batch$`；条目 `sessionId` 与目录前缀相同；前缀与本地时间同一天。
- **判据**：目录名正则命中 且 `entry.sessionId===prefix` 且 `prefix.slice(0,8)===localYmd`（`localYmd` 由 `date +%Y%m%d` 取得）。

#### TC-SES-14（边界）§2.2：账本原子写，无 `.tmp` 残留
- **覆盖**：[spec:121](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L121)「会话账本原子写：先写 `.tmp` 再 rename」。
- **前置**：`tmp/tc-ses`；begin → end。
- **步骤**：列会话目录；`JSON.parse(session.json)`。
- **预期**：无 `*.tmp` 残留；`session.json` 可解析。
- **判据**：`readdirSync(dir).every(n=>!n.endsWith('.tmp'))` 且 parse 成功。

#### TC-SES-15（负）§6：同一 `(rule, model)` end 两次 → 第二次 2
- **覆盖**：[spec:277](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L277)「`begin` 必须能匹配到未结束的 `begin` 由 `end` 关闭」。
- **前置**：TC-SES-02 已完成。
- **步骤**：同参数再 `end`。
- **预期**：退出 2；账本不变。
- **判据**：`status===2` 且 账本 sha 前后相等。

#### TC-SES-16（边界）AC23：并发 `end` 走会话锁，两条记录都保留
- **覆盖**：AC23（[spec:331](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L331)）；会话锁 [spec:121](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L121)、[spec:280](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L280)「并发 `end` 不得丢记录」；[spec:367](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L367)。
- **前置**：`tmp/tc-iso`；rule-a、rule-b 都已 begin（同一会话）。
- **步骤**：两条 `end` 用 `&` 并发执行并 `wait`；结束后列 `tmp/tc-iso/tmp/rule-eval-locks/`。
- **预期**：两次 0；账本 `rules.length===2`，两条都有 `finishedAt`；无 `<session>.session.lock` 残留；`session.json` 可解析。
- **判据**：两次 0 且 2 条记录均有 `finishedAt` 且 `!existsSync('<session>.session.lock')` 且 parse 成功。

#### TC-SES-17（边界）AC18/§7：锁文件五字段 schema
- **覆盖**：[spec:296](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L296)「`{ "lockId": "...", "pid": 1234, "startedAt": "<ISO>", "model": "...", "session": "20261123153000" }`」。
- **前置**：TC-SES-01。
- **步骤**：读锁 JSON。
- **预期**：键集合恰为 `lockId`、`pid`、`startedAt`、`model`、`session`；`lockId` 符合 `session:rule:model`；`pid` 正整数；`startedAt` 可解析。
- **判据**：`Object.keys(lock).sort().join(',')==='lockId,model,pid,session,startedAt'` 且 `lock.lockId==='20261123153000:evidence-before-conclusion:M1'` 且 `Number.isInteger(lock.pid)&&lock.pid>0` 且 `Number.isFinite(Date.parse(lock.startedAt))`。

#### TC-SES-18（边界，验收债）`EPERM` 视为活锁
- **覆盖**：[spec:371](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L371)「Windows `process.kill(pid,0)` 返回 `EPERM` \| 视为活锁（代码审查项，不做机械夹具）」；[spec:301](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L301)。
- **前置**：无（不构造跨用户/跨权限进程）。
- **步骤**：无。
- **预期**：实现把 `EPERM` 与「进程存活」同处理；由代码审查确认 `try/catch` 分支。
- **判据**：本席不设机械判据；登记为验收债，转代码审查项；不得为通过本用例新增故障注入后门。

#### TC-SES-19（正）AC22 + AC15：`end` 缺省按 `(session, rule, model)` 推导 `lockId`
- **覆盖**：AC22（[spec:330](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L330)）；[spec:119](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L119)「`--lock-id` 缺省按 `(session, rule, model)` 推导」。
- **前置**：`tmp/tc-ses`；begin 已输出 `LOCK_ID`。
- **步骤**：`end --rule evidence-before-conclusion --model M1 --status pass --session 20261123153000 --root tmp/tc-ses`（**不给** `--lock-id`）。
- **预期**：退出 0；账本条目 `finishedAt` 写入；锁删除。
- **判据**：`status===0` 且 `entry.finishedAt` 可解析 且 `!existsSync(lock)`。

#### TC-SES-20（负）AC22：`--status` 非法 → 退出 2，账本与锁不变
- **覆盖**：AC22（[spec:330](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L330)）；[spec:119](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L119)「`--status` 只认 `pass|fail|partial|aborted`；非法值退出码 `2`」；[spec:366](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L366)。
- **前置**：TC-SES-01 之后；记录账本 sha 与锁 sha。
- **步骤**：`end --rule evidence-before-conclusion --model M1 --status bogus --session 20261123153000 --root tmp/tc-ses`。
- **预期**：退出 2；账本 sha 不变；锁仍在且 sha 不变。
- **判据**：`status===2` 且 `ledger-sha-before===ledger-sha-after` 且 `lock-sha-before===lock-sha-after`。

#### TC-SES-21（正）AC22：`--status partial` 是合法值
- **覆盖**：AC22（[spec:330](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L330)）；[spec:119](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L119)「`--status` 只认 `pass|fail|partial|aborted`」。
- **前置**：`tmp/tc-ses-partial` = `tmp/tc-ses` 的副本；无锁、无账本。
- **步骤**：`begin --rule evidence-before-conclusion --model M1 --session 20261123160000 --root tmp/tc-ses-partial`；`end --rule evidence-before-conclusion --model M1 --status partial --session 20261123160000 --root tmp/tc-ses-partial`。
- **预期**：begin/end 均退出 0；账本条目 `status==='partial'`；锁删除。
- **判据**：`beginStatus===0 && endStatus===0` 且 `entry.status==='partial'` 且 `!existsSync(lock)`。

#### TC-SES-22（正）AC22：`--status aborted` 是合法值
- **覆盖**：AC22（[spec:330](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L330)）；[spec:119](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L119)「`--status` 只认 `pass|fail|partial|aborted`」。
- **前置**：`tmp/tc-ses-aborted` = `tmp/tc-ses` 的副本；无锁、无账本。
- **步骤**：`begin --rule evidence-before-conclusion --model M1 --session 20261123170000 --root tmp/tc-ses-aborted`；`end --rule evidence-before-conclusion --model M1 --status aborted --session 20261123170000 --root tmp/tc-ses-aborted`。
- **预期**：begin/end 均退出 0；账本条目 `status==='aborted'`；锁删除。
- **判据**：`beginStatus===0 && endStatus===0` 且 `entry.status==='aborted'` 且 `!existsSync(lock)`。

#### TC-SES-23（边界）§7：僵死的会话锁同 TTL，警告后替换
- **覆盖**：[spec:302](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L302)「会话账本锁 `tmp/rule-eval-locks/<session>.session.lock` 同 TTL 120 分钟；pid 死或超时视为僵死，警告后替换」；[spec:121](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L121)。
- **前置**：`tmp/tc-ses`；预写 `tmp/rule-eval-locks/20261123153000.session.lock`，内容含死 pid 与 3 小时前的 `startedAt`。
- **步骤**：`begin --rule evidence-before-conclusion --model M1 --session 20261123153000 --root tmp/tc-ses`；随后 `end` 同会话同 lockId。
- **预期**：begin 退出 0 且 stderr 含僵死/替换警告；end 退出 0；账本 1 条且有 `finishedAt`；结束后无会话锁残留。
- **判据**：`beginStatus===0` 且 `/僵死|替换|stale/i.test(beginStderr)` 且 `endStatus===0` 且 `ledger.rules.length===1` 且 `!existsSync(sessionLock)`。

### 5.7 多 rule 数据隔离（TC-ISO）

#### TC-ISO-01（正）AC19：两 rule 的报告目录、锁、证据目录互不覆盖
- **覆盖**：AC19（[spec:327](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L327)）；[spec:286](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L286)。
- **前置**：§A.7 的 `tmp/tc-iso`；两 rule 分别 begin/end；各建一个报告目录（名字带各自 rule）。
- **步骤**：列 `docs/reports/evaluation/rule/`、`tmp/rule-eval-locks/`、两 rule 的 `execution/runs/M1/`。
- **预期**：报告目录名分别含 `rule-a`、`rule-b`；两锁文件分别命名；证据目录各自有 M1 run；无交叉写入。
- **判据**：报告目录集合含两 rule 名 且 两锁存在 且 两 rule 的 M1 run 文件都存在。

#### TC-ISO-02（正）AC20：共享缓存按规则内容/rule 标识隔离
- **覆盖**：AC20（[spec:328](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L328)「`checklist-cache` 键由规则正文 hash 派生、索引按 rule 名；同名 runId 不串账」）；[spec:291](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L291)；实现 [rule-exec.mjs:579](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L579)、[rule-exec.mjs:601](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L601)。
- **前置**：§A.7；两 rule 规则正文不同。
- **步骤**：
  ```bash
  node --input-type=module -e "import {generateChecklist,checklistCacheKey} from './scripts/rule-exec.mjs'; console.log(JSON.stringify({a:checklistCacheKey('rule-a',{root:'tmp/tc-iso'}),b:checklistCacheKey('rule-b',{root:'tmp/tc-iso'}),ga:generateChecklist('rule-a',{root:'tmp/tc-iso'}).key,gb:generateChecklist('rule-b',{root:'tmp/tc-iso'}).key}))"
  ```
  再列 `tmp/tc-iso/tmp/checklist-cache/`。
- **预期**：`a!==b` 且 `ga!==gb`；两个 `<key>.txt` 并存；`rule-a.key.json`、`rule-b.key.json` 并存；同名 runId 分属各自 rule 目录（见 TC-ISO-03）。
- **判据**：`a!==b` 且 `ga!==gb` 且 两 txt 存在 且 两索引文件存在。

#### TC-ISO-03（边界）AC19：同 `runId` 跨 rule 同名不覆盖
- **覆盖**：AC19（[spec:327](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L327)）；runId 形态 [spec:33](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L33)。
- **前置**：`tmp/tc-iso`；两 rule 的 `execution/runs/M1/T01-20261123-01.json` 内容不同（手工写入 `note` 字段区分）。
- **步骤**：读两文件并算 sha。
- **预期**：两份都存在且 sha 不同；各自内容属于各自 rule。
- **判据**：两路径存在 且 `shaA!==shaB` 且 各自 `note` 值正确。

#### TC-ISO-04（边界）AC11：`--rules` 的证据计数不串账
- **覆盖**：AC11（[spec:319](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L319)）；AC19（[spec:327](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L327)）。
- **前置**：`tmp/tc-iso`；rule-a 理解度 3 份 run；rule-b 只有 2 份（把 rule-b 的第 3 份 run 与 manifest `runIds` 同步删）。
- **步骤**：`--rules rule-a,rule-b --json`。
- **预期**：rule-a `evidence.understandingRuns===3` 且 `state=evaluated-pass`；rule-b `evidence.understandingRuns===2` 且 `state=partial`。
- **判据**：按 rule 建映射后四条断言全真。

### 5.8 SKILL 绑定（TC-SKL）

#### TC-SKL-01（正）AC17：第 0 步先跑 `$STATUS`
- **覆盖**：AC17 前半（[spec:325](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L325)）；G2 [spec:41](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L41)。
- **前置**：`skills/rule-eval/SKILL.md` 已改（真实文件只读）。
- **步骤**：
  ```bash
  node -e 'const s=require("fs").readFileSync("skills/rule-eval/SKILL.md","utf8");const i=s.indexOf("## 评测顺序");const j=s.indexOf("## 快速验证与全量验证");const seq=s.slice(i,j);console.log(JSON.stringify({uses:/\$STATUS|rule-eval-status/.test(seq),beforeClean:seq.indexOf("$STATUS")>=0&&seq.indexOf("$STATUS")<seq.indexOf("--if-rule-changed"),step0:/(^|\n)0\./.test(seq)}))'
  ```
- **预期**：三项均为 `true`。
- **判据**：输出 `{"uses":true,"beforeClean":true,"step0":true}`。

#### TC-SKL-02（正）AC17：多 rule 段绑定 `$SESSION`
- **覆盖**：AC17 后半（[spec:325](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L325)）；G3 [spec:42](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L42)。
- **前置**：同上。
- **步骤**：
  ```bash
  node -e 'const s=require("fs").readFileSync("skills/rule-eval/SKILL.md","utf8");console.log(JSON.stringify({uses:/\$SESSION|rule-eval-session/.test(s),begin:/rule-eval-session[^\n]*begin|session\.mjs begin/.test(s),end:/rule-eval-session[^\n]*end|session\.mjs end/.test(s),list:/rule-eval-session[^\n]*list|session\.mjs list/.test(s)}))'
  ```
- **预期**：四项均为 `true`。
- **判据**：输出四键均 `true`。

#### TC-SKL-03（边界）R6：SKILL 不手抄状态表，只调用 `$STATUS`/`$SESSION`
- **覆盖**：R6（[spec:385](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L385)「SKILL 只调用 `$STATUS` / `$SESSION`，不手抄状态表」）。
- **前置**：同上。
- **步骤**：
  ```bash
  node -e 'const s=require("fs").readFileSync("skills/rule-eval/SKILL.md","utf8");console.log(JSON.stringify({uses:/\$STATUS/.test(s)&&/\$SESSION/.test(s),noTable:!/(authored-missing[\s\S]{0,200}marker-malformed[\s\S]{0,200}rule-changed)/.test(s)}))'
  ```
- **预期**：`uses===true` 且 `noTable===true`。
- **判据**：输出 `{"uses":true,"noTable":true}`。

### 5.9 回归与计时（TC-REG / TC-TIME）

#### TC-REG-01（正）既有测试套件与 `npm run check` 仍绿
- **覆盖**：非目标 [spec:49](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L49)「不改现有证据文件格式与判定口径」；风险 R1 [spec:380](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L380)。
- **前置**：实现后；既有套件可执行。
- **步骤**：`node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-clean.test.mjs scripts/rule-report.test.mjs`；`npm run check`。
- **预期**：两次退出 0；TAP 汇总 `# fail 0`。
- **判据**：`status===0` 且 `/^\s*#\s*fail\s+0\s*$/m` 命中。

#### TC-TIME-01（正）AC18：三层计时各落其位、互不覆盖
- **覆盖**：AC18（[spec:326](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L326)）；计时表 [spec:250](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L250)–[spec:252](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L252)。
- **前置**：`tmp/tc-ses`（有 §A.2 生成的 run `duration_ms` 与 `round-meta.models.M1.durationMs=1234`）；begin/end 已完成。
- **步骤**：读一份 run 的 `duration_ms`、`round-meta`、账本条目；再算 `round-meta` sha。
- **预期**：run `duration_ms` 为 number；`round-meta.models.M1.durationMs===1234`；账本有 `startedAt`/`finishedAt`；`round-meta` sha 不变。
- **判据**：三处字段断言全真 且 `sha-before===sha-after`。

## 6 总表（80 例）

| # | 编号 | 类型 | 覆盖 | 关键预期 |
|---|---|---|---|---|
| 1 | TC-FIX-01 | 边界 | §0 / spec:70 | 夹具落 `tmp/`，真数据指纹不变 |
| 2 | TC-FIX-02 | 边界 | AC12 / spec:320 | 真规则 status 只读，fresh + models=[] + n/a |
| 3 | TC-FIX-03 | 边界 | AC21 / spec:329 | `--root` 生效，只写 `tmp/tc-*` |
| 4 | TC-ST-01 | 正 | AC1/AC26 / spec:309/334 | `fresh`、`models=[]`、`report=n/a` |
| 5 | TC-ST-02 | 正 | AC2 / spec:149 | `rule-changed`，next[0] rule-clean |
| 6 | TC-ST-03 | 正 | AC3 / spec:150 | `legacy-no-marker`，dry-run |
| 7 | TC-ST-04 | 正 | AC4 / spec:152 | `ready`，next[0] leaves |
| 8 | TC-ST-05 | 正 | AC5 / spec:154 | `partial`，两 model 分别标注 |
| 9 | TC-ST-06 | 正 | AC6 / spec:220 | `evaluated-pass`，next[0] report |
| 10 | TC-ST-07 | 正 | AC7 / spec:315 | `evaluated-fail`，next[0] status + 定点重跑 |
| 11 | TC-ST-08 | 正 | AC8 / spec:153 | 全部旧版本 → `stale-version` |
| 12 | TC-ST-09 | 负 | AC9 / spec:145 | `authored-missing`，next[0] 先补配置 |
| 13 | TC-ST-10 | 负 | AC9 / spec:146 | `authored-invalid`（改 signer） |
| 14 | TC-ST-11 | 负 | AC10 / spec:148/342 | `marker-malformed`，next[0] 修/删标记 |
| 15 | TC-ST-12 | 边界 | spec:144 | `locked-live`，models=[] |
| 16 | TC-ST-13 | 边界 | spec:157/208 | `unknown`（引用不存在 run） |
| 17 | TC-ST-14 | 边界 | spec:144/145 | `locked-live` 压过 authored-missing |
| 18 | TC-ST-15 | 边界 | spec:148/150 | marker-malformed 压过 legacy |
| 19 | TC-ST-16 | 边界 | spec:167 | fail 压过 partial |
| 20 | TC-ST-17 | 边界 | spec:169 | 两模型 pass → pass |
| 21 | TC-ST-18 | 边界 | spec:147/148 | locked-stale 压过 marker-malformed |
| 22 | TC-RPT-01 | 正 | AC16 / spec:177 | 有证据无目录 → `missing` |
| 23 | TC-RPT-02 | 正 | AC16 / spec:179 | 报告 `current` |
| 24 | TC-RPT-03 | 边界 | AC16 / spec:178 | mtime 早 → `stale` |
| 25 | TC-RPT-04 | 边界 | spec:178 | 完整模型缺文件 → `stale` |
| 26 | TC-RPT-05 | 负 | §9 / spec:360 | 空目录 → `stale` |
| 27 | TC-RPT-06 | 边界 | spec:73/374/394 | `--report-staleness existence` → current |
| 28 | TC-RPT-07 | 正 | AC16 / spec:180/182 | 无证据 → `n/a`（优先） |
| 29 | TC-CLI-01 | 负 | spec:74/75/370 | 未知 rule/大小写 → 2 + `unknown rule:` |
| 30 | TC-CLI-02 | 负 | spec:358 | `--rules` 空 → 2 |
| 31 | TC-CLI-03 | 边界 | AC25 / spec:333 | trim + 去重保序、不报错 |
| 32 | TC-CLI-04 | 负 | spec:74 | 未知参数 → 2 |
| 33 | TC-CLI-05 | 负 | spec:357 | 数据目录不存在 → 2 + next |
| 34 | TC-CLI-06 | 负 | spec:359 | 坏 JSON → authored-invalid/unknown |
| 35 | TC-CLI-07 | 正 | AC11 / spec:319 | 两 rule 互不串 |
| 36 | TC-CLI-08 | 正 | spec:77-80 | 结构 + 枚举 + basis |
| 37 | TC-CLI-09 | 正 | spec:76 | 人类输出七字段 |
| 38 | TC-CLI-10 | 边界 | AC12 / spec:320 | 树指纹与 current.json 不变 |
| 39 | TC-CLI-11 | 边界 | spec:58 | stdout 纯 JSON |
| 40 | TC-CLI-12 | 负 | AC25 / spec:333 | `--rule`+`--rules` → 2 |
| 41 | TC-CLI-13 | 负 | AC25 / spec:333 | `--rules` 内部空项 → 2 |
| 42 | TC-CMP-01 | 正 | spec:206/230 | 3 run + §5.4 字段齐 → pass |
| 43 | TC-CMP-02 | 负 | spec:208 | 2 run 且文件在 → partial |
| 44 | TC-CMP-03 | 边界 | spec:206/220 | out-of-spec 不判不完整 |
| 45 | TC-CMP-04 | 边界 | spec:205 | status 空 → partial |
| 46 | TC-CMP-05 | 边界 | AC8 / spec:316 | 混合新旧 → partial |
| 47 | TC-CMP-06 | 负 | spec:214/238 | 复述/verdict 不足 → partial |
| 48 | TC-CMP-07 | 边界 | spec:215/240 | 派生缺失 → partial |
| 49 | TC-SES-01 | 正 | AC15 / spec:118 | begin 末行 `lockId:` + start |
| 50 | TC-SES-02 | 正 | AC15 / spec:119 | 显式 lockId end，删锁 |
| 51 | TC-SES-03 | 正 | AC18 / spec:252 | 账本墙钟；round-meta 不变 |
| 52 | TC-SES-04 | 负 | AC13 / spec:289/303 | 同 rule 二次 begin → 2 |
| 53 | TC-SES-05 | 正 | AC13 / spec:286 | 不同 rule begin 都成功 |
| 54 | TC-SES-06 | 负 | spec:363/122 | 同会话重复 begin → 2 |
| 55 | TC-SES-07 | 负 | spec:364/277 | end 无 begin → 2 不写 |
| 56 | TC-SES-08 | 负 | AC22 / spec:119/365 | lockId 不匹配 → 2 不删 |
| 57 | TC-SES-09 | 边界 | AC14 / spec:288/301 | 死 pid → locked-stale，begin 替换 |
| 58 | TC-SES-10 | 边界 | AC14 / spec:301 | 超 TTL → locked-stale |
| 59 | TC-SES-11 | 边界 | spec:361 | 坏锁 → locked-stale，替换 |
| 60 | TC-SES-12 | 负 | AC24 / spec:123/362 | 坏账本 → session-invalid + 2 |
| 61 | TC-SES-13 | 边界 | spec:122 | 会话 ID 14 位本地时区 |
| 62 | TC-SES-14 | 边界 | spec:121 | 原子写无 .tmp |
| 63 | TC-SES-15 | 负 | spec:277 | end 两次 → 第二次 2 |
| 64 | TC-SES-16 | 边界 | AC23 / spec:331/280 | 并发 end 走会话锁，两条都留 |
| 65 | TC-SES-17 | 边界 | spec:296 | 锁五字段含 lockId |
| 66 | TC-SES-18 | 边界 | spec:371/301 | EPERM：代码审查项 |
| 67 | TC-SES-19 | 正 | AC22 / spec:119 | end 缺省推导 lockId |
| 68 | TC-SES-20 | 负 | AC22 / spec:119/366 | 非法 status → 2，账本锁不变 |
| 69 | TC-SES-21 | 正 | AC22 / spec:119 | `--status partial` 合法 |
| 70 | TC-SES-22 | 正 | AC22 / spec:119 | `--status aborted` 合法 |
| 71 | TC-SES-23 | 边界 | spec:302/121 | 僵死会话锁警告后替换 |
| 72 | TC-ISO-01 | 正 | AC19 / spec:327 | 报告/锁/证据互不覆盖 |
| 73 | TC-ISO-02 | 正 | AC20 / spec:328 | 键随内容、索引按 rule、不串账 |
| 74 | TC-ISO-03 | 边界 | AC19 / spec:327 | 同 runId 跨 rule 不覆盖 |
| 75 | TC-ISO-04 | 边界 | AC11 / spec:319 | `--rules` 计数不串账 |
| 76 | TC-SKL-01 | 正 | AC17 / spec:325 | 第 0 步绑定 `$STATUS` |
| 77 | TC-SKL-02 | 正 | AC17 / spec:325 | 多 rule 段绑定 `$SESSION` |
| 78 | TC-SKL-03 | 边界 | R6 / spec:385 | 不手抄状态表 |
| 79 | TC-REG-01 | 正 | spec:49/380 | 既有套件与 check 仍绿 |
| 80 | TC-TIME-01 | 正 | AC18 / spec:326 | 三层计时各落其位 |

## 7 覆盖账

### 7.1 AC1–AC26 逐条映射

| AC | 判据（spec 行） | 主用例 | 支撑/反例 |
|---|---|---|---|
| AC1 | [spec:309](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L309) | TC-ST-01 | TC-FIX-02、TC-RPT-07 |
| AC2 | [spec:310](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L310) | TC-ST-02 | TC-ST-15 |
| AC3 | [spec:311](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L311) | TC-ST-03 | TC-ST-15 |
| AC4 | [spec:312](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L312) | TC-ST-04 | TC-ST-01 |
| AC5 | [spec:313](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L313) | TC-ST-05 | TC-ST-16、TC-ST-17 |
| AC6 | [spec:314](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L314) | TC-ST-06 | TC-CMP-01、TC-ST-17 |
| AC7 | [spec:315](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L315) | TC-ST-07 | TC-ST-16 |
| AC8 | [spec:316](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L316) | TC-ST-08、TC-CMP-05 | — |
| AC9 | [spec:317](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L317) | TC-ST-09、TC-ST-10 | TC-CLI-06、TC-ST-14 |
| AC10 | [spec:318](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L318) | TC-ST-11 | TC-ST-15 |
| AC11 | [spec:319](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L319) | TC-CLI-07 | TC-ISO-04 |
| AC12 | [spec:320](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L320) | TC-CLI-10、TC-FIX-02 | TC-FIX-01 |
| AC13 | [spec:321](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L321) | TC-SES-04、TC-SES-05 | TC-SES-06 |
| AC14 | [spec:322](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L322) | TC-SES-09、TC-SES-10 | TC-SES-11、TC-ST-18 |
| AC15 | [spec:323](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L323) | TC-SES-01、TC-SES-02、TC-SES-19 | TC-SES-15 |
| AC16 | [spec:324](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L324) | TC-RPT-01–TC-RPT-07 | TC-ST-01 |
| AC17 | [spec:325](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L325) | TC-SKL-01、TC-SKL-02 | TC-SKL-03 |
| AC18 | [spec:326](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L326) | TC-SES-03、TC-TIME-01 | TC-SES-17 |
| AC19 | [spec:327](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L327) | TC-ISO-01、TC-ISO-03 | TC-ISO-04 |
| AC20 | [spec:328](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L328) | TC-ISO-02 | TC-ISO-03 |
| AC21 | [spec:329](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L329) | TC-FIX-03 | TC-FIX-02、TC-CLI-10 |
| AC22 | [spec:330](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L330) | TC-SES-08、TC-SES-20 | TC-SES-19、TC-SES-21、TC-SES-22 |
| AC23 | [spec:331](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L331) | TC-SES-16 | TC-SES-14 |
| AC24 | [spec:332](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L332) | TC-SES-12 | — |
| AC25 | [spec:333](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L333) | TC-CLI-12、TC-CLI-13 | TC-CLI-03、TC-CLI-02 |
| AC26 | [spec:334](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L334) | TC-ST-01 | TC-FIX-02、TC-RPT-07 |

### 7.2 14 状态逐条映射

| 优先级 | 状态 | spec 行 | 用例 |
|---|---|---|---|
| 1 | `locked-live` | [spec:144](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L144) | TC-ST-12、TC-ST-14 |
| 2 | `authored-missing` | [spec:145](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L145) | TC-ST-09、TC-ST-14 |
| 3 | `authored-invalid` | [spec:146](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L146) | TC-ST-10、TC-CLI-06 |
| 4 | `locked-stale` | [spec:147](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L147) | TC-SES-09/10/11、TC-ST-18 |
| 5 | `marker-malformed` | [spec:148](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L148) | TC-ST-11、TC-ST-15 |
| 6 | `rule-changed` | [spec:149](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L149) | TC-ST-02 |
| 7 | `legacy-no-marker` | [spec:150](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L150) | TC-ST-03 |
| 8 | `fresh` | [spec:151](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L151) | TC-ST-01、TC-FIX-02 |
| 9 | `ready` | [spec:152](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L152) | TC-ST-04 |
| 10 | `stale-version` | [spec:153](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L153) | TC-ST-08 |
| 11 | `partial` | [spec:154](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L154) | TC-ST-05、TC-CMP-02/04/05/06/07、TC-ISO-04 |
| 12 | `evaluated-pass` | [spec:155](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L155) | TC-ST-06、TC-ST-17、TC-CMP-01/03 |
| 13 | `evaluated-fail` | [spec:156](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L156) | TC-ST-07、TC-ST-16 |
| 14 | `unknown` | [spec:157](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L157) | TC-ST-13、TC-CLI-06 |

### 7.3 分支统计

正 28 / 负 20 / 边界 32；负 + 边界 = 52 ≥ 正 28。

## 8 失败面覆盖（§9 与 §7 逐行）

### 8.1 §9 失败面

| 情况（spec 行） | 用例 |
|---|---|
| rule 数据目录不存在（[spec:357](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L357)） | TC-CLI-05 |
| `--rules` 为空 / 含空项（[spec:358](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L358)） | TC-CLI-02、TC-CLI-13 |
| `--rules` 重复项去重保序、不报错（[spec:358](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L358)） | TC-CLI-03 |
| JSON 文件不可解析（[spec:359](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L359)） | TC-CLI-06、TC-ST-10 |
| 报告目录存在但为空（[spec:360](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L360)） | TC-RPT-05 |
| 锁文件坏（[spec:361](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L361)） | TC-SES-11 |
| 会话账本坏（[spec:362](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L362)） | TC-SES-12 |
| 同会话重复 begin（[spec:363](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L363)） | TC-SES-06 |
| end 找不到 begin（[spec:364](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L364)） | TC-SES-07 |
| 锁不属于当前 `lockId`（[spec:365](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L365)） | TC-SES-08 |
| `end` 的 `--status` 非法（[spec:366](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L366)） | TC-SES-20 |
| 同会话两条 rule 并发 `end`（[spec:367](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L367)） | TC-SES-16 |
| `--rule` 与 `--rules` 同给 / 内部空项（[spec:368](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L368)） | TC-CLI-12、TC-CLI-13 |
| 完全无证据且无模型来源（[spec:369](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L369)） | TC-ST-01、TC-RPT-07 |
| 未知 rule（含大小写不符）（[spec:370](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L370)） | TC-CLI-01 |
| Windows `process.kill(pid,0)` 返回 EPERM（[spec:371](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L371)） | TC-SES-18（代码审查项） |
| 同 rule 同时出报告（[spec:372](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L372)） | 无机械判据；转代码审查（§9-B28） |
| 多 rule 并发写 `current.json`（[spec:373](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L373)） | TC-CLI-10、TC-ISO-01（status 不写） |
| mtime 因 git checkout 变化（[spec:374](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L374)） | TC-RPT-06 |

### 8.2 §7 并发与锁

| 场景（spec 行） | 用例 |
|---|---|
| 不同 rule 同时 begin（[spec:286](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L286)） | TC-SES-05 |
| 同 rule 同时 begin（[spec:287](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L287)） | TC-SES-04 |
| 锁 pid 已死或超 TTL（[spec:288](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L288)） | TC-SES-09、TC-SES-10 |
| 同 rule 不同 model 并行禁止（[spec:289](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L289)） | TC-SES-04（M2 子断言） |
| 同 rule 同时出报告禁止（[spec:290](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L290)） | 无机械判据；转代码审查 |
| 不同 rule 共用 `tmp/checklist-cache`（[spec:291](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L291)） | TC-ISO-02 |
| 会话锁同 TTL、僵死替换（[spec:302](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L302)） | TC-SES-23 |

### 8.3 不可机械验证项（验收债）

| 项 | 原因 | 处置 |
|---|---|---|
| EPERM 视为活锁（[spec:371](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L371)） | 无法在不提权的前提下稳定制造跨用户进程 | TC-SES-18 只登记；代码审查确认 |
| 同 rule 同时出报告（[spec:372](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L372)） | spec 明示为代码审查项 | 转代码审查；不得加后门 |

## 9 给开发的建议（剩余提示，不改 spec）

> 第 1 轮 B0–B20、第 2 轮 B21–B32 已收口：14 态、聚合、lockId、`--root`、exit 2 输出、mtime 最大值、`--report-staleness`、`session-invalid`、会话目录前缀、unknown vs partial、必填清单、hash 口径、报告 n/a、入参文法、models 来源、枚举、lock.state、AC20 措辞、manifest 最小字段、next 模板、checkQuestions 直调、重复去重、marker-malformed 模板、evaluated-fail 模板、n/a 优先、会话锁 TTL、begin 末行、空格形态、AC21 间接证明、unknown rule 文案。本轮无阻塞性未决分歧。

| 编号 | 提示 | spec 证据 | 处置 |
|---|---|---|---|
| B28 | EPERM、同 rule 同时出报告仍是代码审查项 | [spec:371](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L371)、[spec:372](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L372) | 保留验收债；测试不设机械判据 |
| B33 | 会话锁僵死替换的警告文案未冻结 | [spec:302](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L302) | 测试用宽松正则 `/僵死\|替换\|stale/i` |
| B34 | `partial` / `aborted` 的业务语义未定义，仅枚举合法 | [spec:119](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L119) | 只验账本写入，不验业务后果 |
| B35 | spec 头注仍写“第 1 轮互审后修订”，但内容已吸收第 2 轮 B21–B32 | [spec:3](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L3)、[spec:5](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L5) | 编辑性；不影响测试，建议下轮更新头注 |

## 10 交付物自检（本席五条必答，逐行）

| # | 条目 | 判定 | 证据 |
|---|---|---|---|
| 1 | 交付物正文｜依据充分、来源多源 | hit | 依据锚来自 spec（`spec:3` 至 `spec:394`）与 [rule-run.mjs:37](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L37)、[rule-exec.mjs:579](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L579)、[rule-exec.mjs:601](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L601)、[rule-report.mjs:479](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L479)、[question-check.mjs:45](file:///d:/Seed/retro-skills/tools/docgen/models/rules/verify/question-check.mjs#L45)、[SKILL.md:45](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L45)、[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)，共 ≥2 个不同文件 |
| 2 | 交付物证据｜结论行各带依据锚 | hit | 每条用例「覆盖」带 `spec:N`；§1 每行带 `file:line`；§6 总表 80 行均有覆盖列 |
| 3 | 交付物正文｜术语有中文解释 | hit | §2 术语表 25 行，每行「中文解释」列非空 |
| 4 | 交付物正文｜无问题时显式写「全过、无问题」 | na | 仍保留 B28/B33/B34/B35 四条非阻塞提示（§9），不触发「无问题时」条件；按席卡写 na 并给理由 |
| 5 | 交付物附录｜无问题时显式写「全过、无问题」 | na | 同上：§9 有 4 条非阻塞提示，故不写「全过、无问题」 |

**禁止项自查**：未越界写入（只改本文件，未写 `progress.md` / `gate-record.md`，未改 `rules/`、`scripts/`、`skills/`、真数据）；证据栏无缺项；未代填他人签名（只署 senior-sdet）。

## 11 复跑命令（实现后逐条执行）

```bash
# 夹具
# 见 §A.1–§A.7；所有命令都在仓库根、只写 tmp/tc-*

# 14 状态
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-status --json
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-changed --json
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-legacy --json
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-ready --json
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-partial --json
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-pass --json
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-fail --json
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-stale --json
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-amissing --json
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-ainvalid --json
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-malformed --json
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-live --json
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-unknown --json

# 多 rule / 只读 / 报告模式 / 未知 rule
node scripts/rule-eval-status.mjs --rules " rule-a , rule-b , rule-a " --root tmp/tc-iso --json
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-rpt-stale --report-staleness existence --json
node scripts/rule-eval-status.mjs --rule no-such-rule --root tmp/tc-status --json
git status --porcelain

# 会话账本（lockId / 合法 status）
node scripts/rule-eval-session.mjs begin --rule rule-a --model M1 --session 20261123153000 --root tmp/tc-iso
node scripts/rule-eval-session.mjs end   --rule rule-a --model M1 --status pass --session 20261123153000 --root tmp/tc-iso
node scripts/rule-eval-session.mjs end   --rule rule-a --model M1 --status bogus --session 20261123153000 --root tmp/tc-iso
node scripts/rule-eval-session.mjs end   --rule rule-a --model M1 --status partial --session 20261123153000 --root tmp/tc-iso
node scripts/rule-eval-session.mjs end   --rule rule-a --model M1 --status aborted --session 20261123153000 --root tmp/tc-iso
node scripts/rule-eval-session.mjs list  --session 20261123153000 --root tmp/tc-iso

# SKILL 绑定
node -e 'const s=require("fs").readFileSync("skills/rule-eval/SKILL.md","utf8");console.log(/\$STATUS/.test(s)&&/\$SESSION/.test(s))'

# 回归
node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-clean.test.mjs scripts/rule-report.test.mjs
npm run check
```
