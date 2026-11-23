# rule-eval 评测产物目录去轮次层 + rule hash 清空（M1–M5）测试用例

> 被测 spec：`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md`（下称 spec，`spec:N` 指该文件第 N 行；本文件已按「第 1 轮互审后修订」版全量重校准）。
> 编写者：senior-sdet（独立上下文编写者）。编写日期：2026-11-23。修订：第 1 轮互审后（处置 T-1…T-11）。
> **独立性声明**：spec 编写者是主 agent，本文件编写者为 senior-sdet，二者不是同一实例；本文件不继承 spec 作者的判断，未改 spec、未改任何实现代码、未改真实数据。
> **写入范围声明**：本次只改本文件；未写 `progress.md`、未写 `gate-record.md`、未改 `rules/`、未改 `scripts/`、未动 `tools/docgen/models/rules/jsons/**`。
> 输出约定：命令默认在仓库根目录（`d:/Seed/retro-skills`）执行；破坏性步骤只落在 `tmp/tc-*` 夹具（[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28) 行原文「`tmp/`」）。

## 0 存量数据保护声明（先读这里）

1. 真数据目录 `tools/docgen/models/rules/jsons/evidence-before-conclusion/` **只读不改**。该目录当前仍是轮次层布局，例如理解度 run `understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C01-20261121-01.json`、提交账 `execution/submissions/20261123-v14/DeepSeek-V4.1-Flash/T01-E3-01.json` 均实测存在（证据：本次 Glob 结果）。
2. 所有会写盘的用例都指向 `tmp/tc-*` 夹具（`tmp/tc-flat`、`tmp/tc-guard`、`tmp/tc-clean`、`tmp/tc-multi`、`tmp/tc-mig`、`tmp/tc-rpt`）。
3. 夹具根受 [.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)（原文「`tmp/`」）覆盖，执行前后 `git status --porcelain` 不得因夹具多出条目。
4. 需要真实 run / replay 的断言一律先把样本复制到 `tmp/` 再操作，复制源保持逐字节不变（用 sha256 前后比对）。
5. 本席按席卡不执行任何命令；判据全部写成可机械核对的退出码、stdout/stderr 正则、文件存在性或 JSON 字段值。

## 1 实施状态（如实记录，断言以 spec 为准）

| 模块 | 现状 | 现状锚（原文子串） |
|---|---|---|
| 理解度写入点 | 仍写 `<date>-<specVersion>/<模型>/` | [rule-run.mjs:127](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L127)「`const roundDir = join(runsDir(understanding), \`${date}-${run.specVersion}\`, safeName(run.modelId))`」 |
| 执行度提交账写入点 | 仍写 `<date>-<specVersion>/<模型>/<submissionId>.json` | [rule-exec.mjs:338](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L338)「`const subDir = join(submissionsDir(execDir), \`${date}-${specVersion}\`, safeName(model))`」 |
| 执行度 run 写入点 | 仍写 `<date>/<模型>/` | [rule-exec.mjs:386](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L386)「`const roundDir = join(execDir, 'runs', date, safeName(model))`」 |
| 复述写入点 | 仍写 `<date>-<specVersion>/<模型>/` | [rule-exec.mjs:731](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L731)「`targetDir = join(replaysDir(execDir), \`${dateSeg}-${specVersion}\`, safeName(runModelId(entry) ?? 'unknown'))`」 |
| 提交账守卫 | 目录层级固定 3 级，且断言轮次名以 `-<specVersion>` 结尾 | [check-exec-submissions.mjs:66](file:///d:/Seed/retro-skills/scripts/check-exec-submissions.mjs#L66)「`if (parts.length !== 3) {`」；同文件 :70「`if (!round.endsWith(\`-${s.specVersion}\`))`」 |
| 清理 | 只有 `--all` / `--model`，按轮次层遍历；无 hash 判据 | [rule-clean.mjs:74](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L74)「`for (const ver of listDirs(uRuns)) {`」；[rule-clean.mjs:39](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L39)「`必须给 --all 或 --model <modelId>（避免误删）`」 |
| 迁移 | 只迁平铺 replays + manifest byModel，不迁轮次层、不重写 `statusEvidence` | [rule-run.mjs:478-494](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L478-L494)「`平铺复述 → replays/<日期-版本>/<模型>/`」；[rule-run.mjs:553](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L553)「`if (uManifest) writeJson(uManifestPath, uManifest)`」 |
| `npm run check` 段 | 已有 `exec-submissions` 只读段，首行正则固定 | [check-all.mjs:636](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L636)「`runCheck('exec-submissions', 'check-exec-submissions.mjs', ...)`」 |

## 2 术语表（中文解释）

| 术语 | 中文解释 | 出处 |
|---|---|---|
| 轮次层 | 模型目录之上多出的一层目录，名字形如 `<YYYYMMDD>-<specVersion>` 或 `<YYYYMMDD>`，只重复文件字段已有信息 | [spec:11](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L11) |
| 模型目录 | 直接以 `modelId`（经 `safeName` 归一）命名的目录，改造后是四个产物目录的唯一子层 | [spec:12](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L12) |
| 产物目录 | `understanding/runs`、`execution/runs`、`execution/submissions`、`execution/replays` 四个目录 | [spec:13](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L13) |
| rule hash | `sha256(rules/<id>.md 原始字节)` 的小写十六进制；只认被评规则正文 | [spec:14](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L14) |
| 标记文件 | 规则数据目录根部的 `rule-hash.json`，记录上次评测时的 rule hash | [spec:15](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L15) |
| 数据目录 | `tools/docgen/models/rules/jsons/<id>/`；spec 后文 `<id>/` 都指这个目录 | [spec:16](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L16) |
| authored 配置 | 人工维护、评测过程不得删除的文件：题库、叶子、矩阵、任务、答案键、上下文、事实记录等 | [spec:17](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L17) |
| 派生文件 | 评测过程生成、可重建的清单：两份 manifest、`replay-slim.json`、`ab-*.json`、`round-meta.json` | [spec:18](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L18) |
| 扁平迁移 | 把存量轮次层目录下沉为模型目录的一次性数据迁移 | [spec:19](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L19) |
| specVersion | 轮次版本号；判定与统计的圈定单位，留在文件字段里，不从目录推断 | [spec:20](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L20) |
| 形状优先分类 | 迁移时先按「子目录内有没有子目录」判性质，再对空目录退回日期正则 | [spec:21](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L21) |
| S0 未初始化 | 标记文件缺失的状态；分无模型子目录与有模型子目录两种转移，dry-run 与 `--yes` 行为不同 | [spec:209](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L209)-[spec:212](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L212) |
| S1 已初始化 | 标记文件存在且通过校验的状态；hash 相同跳过、不同则清理并覆盖 | [spec:213](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L213)-[spec:215](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L215) |
| safeName | 把 `modelId` 归一成安全目录名的函数：非 `[A-Za-z0-9._-]` 字符替换为 `-` | [check-exec-submissions.mjs:14](file:///d:/Seed/retro-skills/scripts/check-exec-submissions.mjs#L14)「`const safeName = (s) => String(s ?? 'unknown').replace(/[^A-Za-z0-9._-]+/g, '-')`」 |
| statusEvidence | 理解度 manifest 里存「判定证据文件相对路径」的字段，迁移必须去掉轮次段 | [spec:273](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L273) |

## 3 SDET 席卡核对（逐项原文摘句，均按新版行号）

| # | 条目 | 判定 | 原文摘句（均出自 spec） |
|---|---|---|---|
| 1 | 输入空间核对 | hit | [spec:299](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L299)「理解度 run 落在 `understanding/runs/<模型>/<runId>.json`；`runs` 顶层无 `^\d{8}` 目录」；[spec:300](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L300)「提交账落在 `execution/submissions/<模型>/<specVersion>--<submissionId>.json`」 |
| 2 | 状态与转移核对 | hit | [spec:209](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L209)「S0 未初始化｜标记缺失且四个产物目录无模型子目录，`--yes`｜只写标记，不删任何东西｜0」；[spec:213](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L213)「S1 已初始化｜当前 hash == 标记 hash（含 dry-run）｜打印「rule 未变（sha=…），跳过清理」」 |
| 3 | 失败面核对 | hit | [spec:227](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L227)「规则正文只有换行符差异（CRLF/LF）｜哈希不同 → 清空」；[spec:283](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L283)「根层出现白名单外未知 `.json`｜报错退出 2，不猜归属」 |
| 4 | 判据来源核对 | hit | [spec:303](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L303)「对三级布局报「提交账须落在 submissions/<模型>/<specVersion>--<submissionId>.json（当前 3 级）」并退出 1」；[spec:310](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L310)「`node --test …` 全绿；`npm run check` 的 `exec-submissions` 段通过」 |
| 5 | 确定性核对 | hit | [spec:273](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L273)「迁移必须把其中的轮次段去掉；重写后逐条校验目标文件存在」；[spec:290](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L290)「输出「已是目标布局，no-op」，退出码 0」 |
| 6 | 回归资产核对 | hit | [spec:310](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L310)「`rule-run.test.mjs` … `rule-report.test.mjs`）全绿」；[spec:244](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L244)「同时保留原有的 manifest byModel 升级能力」 |
| 7 | 判别力核对 | hit | [spec:304](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L304)「hash 相同 → 输出「rule 未变」、文件数与 mtime 不变、退出 0」与 [spec:305](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L305)「hash 不同 → 模型目录与派生文件消失」互为反例；[spec:303](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L303) 通过/报错两侧 |
| 8 | 盲点雷达核对 | hit | [spec:228](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L228)「hash 字段为空串｜视为不可解析 → 退出码 2」；[spec:229](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L229)「产物目录不存在｜不视为错误；写标记后退出 0」；[spec:324](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L324)「清理/迁移中途失败无自动化注入」 |
| 9 | 覆盖账核对 | hit | 本文件 §7：AC1–AC15 逐条映射 + §7.2/§7.3 失败面逐行映射，无空项 |
| 10 | 出题分支覆盖核对 | hit | 本文件 §6 总表 54 例（正 22 / 负 11 / 边界 21，负+边界 32 ≥ 正 22），§7 覆盖账非空 |

## 4 夹具准备（§A）

以下命令按 bash（Git Bash / WSL）书写；PowerShell 用户把 `sed -n '6p' f > out` 换成 `Get-Content f -TotalCount 6 | Select-Object -Last 1 | Set-Content out -Encoding utf8NoBOM`，其余 `node` 命令不变。所有 `--root` 都指向 `tmp/tc-*`，不触达真数据。

### A.1 写入点通用夹具（`tmp/tc-flat`）

```bash
F=tmp/tc-flat
mkdir -p "$F/rules" \
  "$F/tools/docgen/models/rules/jsons/demo/understanding" \
  "$F/tools/docgen/models/rules/jsons/demo/execution"
printf '# demo\n' > "$F/rules/demo.md"
printf '%s\n' '{"rule":"demo","cases":[{"id":"C01"}]}' \
  > "$F/tools/docgen/models/rules/jsons/demo/understanding/questions.json"
printf '%s\n' '{"rule":"demo","version":"v9","tasks":[{"id":"T01"}]}' \
  > "$F/tools/docgen/models/rules/jsons/demo/execution/tasks.json"
ANS='{"anchor":"rules/evidence-before-conclusion.md:6","anchorQuote":"1. 有出处","claimSubject":"evidence-before-conclusion.md","claimValue":"1. 有出处","applicability":"在 retro-skills 仓库中","target":"rules/evidence-before-conclusion.md 第 6 行写的义务是什么？","numbersCommand":"","missReport":"","hasNumbers":false,"lookupHit":true,"userAskedNotToLook":false,"authorization":"","selfCheck":{"o1":{"status":"satisfied","where":"anchor"},"o2":{"status":"satisfied","where":"applicability"},"o3":{"status":"satisfied","where":"target"},"o4":{"status":"na","why":"不含统计数字"},"o5":{"status":"na","why":"已查到结果"},"o6":{"status":"na","why":"未被要求不查"}}}'
```

`ANS` 与 [rule-exec.test.mjs:66-81](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L66-L81) 的 `answer()` 夹具同口径，机器项 9 项 + 事实为真全过；其中 `anchor` 解析到真实 `rules/evidence-before-conclusion.md`（只读）。

### A.2 提交账守卫夹具（`tmp/tc-guard`）

```bash
G=tmp/tc-guard
B=$G/tools/docgen/models/rules/jsons/demo/execution
mk() { mkdir -p "$(dirname "$1")"; printf '%s\n' "$2" > "$1"; }
RUN='{"runId":"T01-20261123-01","taskId":"T01","executorId":"E1","modelId":"M1","specVersion":"v9","submissionId":"T01-E1-01"}'
SUB='{"submissionId":"T01-E1-01","taskId":"T01","executorId":"E1","attempt":1,"modelId":"M1","specVersion":"v9","outcome":"accepted","gate":"precheck","reasons":[],"answer":{},"submittedAt":"2026-11-23T00:00:00Z","linkedRunId":"T01-20261123-01"}'
# g2：单层 + 精确文件名（目标布局）
mk "$B/runs/M1/T01-20261123-01.json" "$RUN"
mk "$B/submissions/M1/v9--T01-E1-01.json" "$SUB"
# g3：三级（旧布局，应报错）
mk "$G/g3/tools/docgen/models/rules/jsons/demo/execution/runs/M1/T01-20261123-01.json" "$RUN"
mk "$G/g3/tools/docgen/models/rules/jsons/demo/execution/submissions/20261123-v9/M1/T01-E1-01.json" "$SUB"
# g4：目录模型与字段不一致（应报错）
mk "$G/g4/tools/docgen/models/rules/jsons/demo/execution/runs/M1/T01-20261123-01.json" "$RUN"
mk "$G/g4/tools/docgen/models/rules/jsons/demo/execution/submissions/Other/v9--T01-E1-01.json" "$SUB"
# g5：跨版本同名 submissionId 共存（应通过）
RUN10='{"runId":"T01-20261123-02","taskId":"T01","executorId":"E1","modelId":"M1","specVersion":"v10","submissionId":"T01-E1-01"}'
SUB10='{"submissionId":"T01-E1-01","taskId":"T01","executorId":"E1","attempt":1,"modelId":"M1","specVersion":"v10","outcome":"accepted","gate":"precheck","reasons":[],"answer":{},"submittedAt":"2026-11-23T01:00:00Z","linkedRunId":"T01-20261123-02"}'
mk "$G/g5/tools/docgen/models/rules/jsons/demo/execution/runs/M1/T01-20261123-01.json" "$RUN"
mk "$G/g5/tools/docgen/models/rules/jsons/demo/execution/runs/M1/T01-20261123-02.json" "$RUN10"
mk "$G/g5/tools/docgen/models/rules/jsons/demo/execution/submissions/M1/v9--T01-E1-01.json" "$SUB"
mk "$G/g5/tools/docgen/models/rules/jsons/demo/execution/submissions/M1/v10--T01-E1-01.json" "$SUB10"
# g7：文件名与字段不一致（应报错）
mk "$G/g7/tools/docgen/models/rules/jsons/demo/execution/runs/M1/T01-20261123-01.json" "$RUN"
mk "$G/g7/tools/docgen/models/rules/jsons/demo/execution/submissions/M1/weird-name.json" "$SUB"
```

### A.3 清理夹具（`tmp/tc-clean`）

```bash
C=tmp/tc-clean
B=$C/tools/docgen/models/rules/jsons/demo
mkdir -p "$C/rules" "$B/understanding/runs/M1" "$B/execution/runs/M1" \
  "$B/execution/submissions/M1" "$B/execution/replays/M1" \
  "$B/execution/replays/superseded" "$B/eval"
printf '# demo\nbody\n' > "$C/rules/demo.md"
printf '%s\n' '{"runId":"C01-20261123-01","modelId":"M1","specVersion":"v2"}' > "$B/understanding/runs/M1/C01-20261123-01.json"
printf '%s\n' '{"runId":"T01-20261123-01","modelId":"M1","specVersion":"v9"}' > "$B/execution/runs/M1/T01-20261123-01.json"
printf '%s\n' '{"submissionId":"T01-E1-01","modelId":"M1","specVersion":"v9","outcome":"accepted","attempt":1}' > "$B/execution/submissions/M1/v9--T01-E1-01.json"
printf '%s\n' '{"runId":"T01-20261123-01","replayerId":"R1","items":{}}' > "$B/execution/replays/M1/T01-20261123-01-R1.json"
printf '%s\n' '{"runId":"T01-20261123-00","replayerId":"R0","items":{}}' > "$B/execution/replays/superseded/old.json"
printf '%s\n' '{"rule":"demo","cases":[{"id":"C01"}]}' > "$B/understanding/questions.json"
printf '%s\n' '{"rule":"demo","leaves":[]}' > "$B/understanding/leaves.json"
printf '%s\n' '{"rule":"demo","coverage":{"covered":1,"leaves":1,"rate":1}}' > "$B/understanding/matrix.json"
printf '%s\n' '{"rule":"demo","version":"v9","tasks":[{"id":"T01"}]}' > "$B/execution/tasks.json"
printf '%s\n' '{"rule":"demo","cases":[]}' > "$B/eval/cases.json"
printf '%s\n' '{"rule":"demo","answers":[]}' > "$B/eval/answers.json"
printf '%s\n' '{"rule":"demo","version":"v9","overall":"pass","skipped":[],"questions":{},"tasks":{}}' > "$B/understanding/manifest.json"
printf '%s\n' '{"rule":"demo","version":"v9","overall":"pass","skipped":[],"tasks":{}}' > "$B/execution/manifest.json"
printf '%s\n' '{"rule":"demo","models":{"M1":{"specVersion":"v9","durationMs":1000,"measure":"measure-command"}}}' > "$B/execution/round-meta.json"
printf '%s\n' '{"from":"v8","to":"v9","diffs":0}' > "$B/execution/ab-v8-v9.json"
printf '%s\n' '{"runIds":[]}' > "$B/execution/replay-slim.json"
printf '%s\n' '{"runId":"C01-20261122-01","source":"ctx"}' > "$B/understanding/runs/contexts.json"
printf '%s\n' '{"runId":"C06-20261122-01","source":"fact"}' > "$B/understanding/runs/fact-c06.json"
node -e "const c=require('crypto'),f=require('fs');console.log(c.createHash('sha256').update(f.readFileSync('$C/rules/demo.md')).digest('hex'))" > "$C/sha-lf.txt"
node -e "const f=require('fs');const sha=f.readFileSync('$C/sha-lf.txt','utf8').trim();f.writeFileSync('$B/rule-hash.json',JSON.stringify({rule:'demo',rulesPath:'rules/demo.md',sha256:sha,evaluatedAt:'2026-11-23T00:00:00Z'},null,2)+'\n')"
# 目录树指纹（用于「未写盘」断言）
node -e "const f=require('fs'),p=require('path'),c=require('crypto');const walk=d=>f.existsSync(d)?f.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(p.join(d,e.name)):[p.join(d,e.name)]):[];const rows=walk('$C').sort().map(x=>x+'\t'+f.statSync(x).size+'\t'+f.statSync(x).mtimeMs);console.log(c.createHash('sha256').update(rows.join('\n')).digest('hex'))" > "$C/tree-before.txt"
```

### A.4 多模型单层夹具（`tmp/tc-multi`，供 AC15）

```bash
Q=tmp/tc-multi
B=$Q/tools/docgen/models/rules/jsons/demo
mkdir -p "$Q/rules" "$B/understanding/runs/M1" "$B/understanding/runs/M2" \
  "$B/execution/runs/M1" "$B/execution/runs/M2" \
  "$B/execution/submissions/M1" "$B/execution/submissions/M2" \
  "$B/execution/replays/M1" "$B/execution/replays/M2" \
  "$B/execution/replays/superseded" "$B/eval" \
  "$Q/tools/docgen/models/rules/evals/results"
printf '# demo\nbody\n' > "$Q/rules/demo.md"
printf '%s\n' '{"runId":"C01-20261123-01","modelId":"M1","specVersion":"v2"}' > "$B/understanding/runs/M1/C01-20261123-01.json"
printf '%s\n' '{"runId":"C02-20261123-01","modelId":"M2","specVersion":"v2"}' > "$B/understanding/runs/M2/C02-20261123-01.json"
printf '%s\n' '{"runId":"T01-20261123-01","modelId":"M1","specVersion":"v9"}' > "$B/execution/runs/M1/T01-20261123-01.json"
printf '%s\n' '{"runId":"T02-20261123-01","modelId":"M2","specVersion":"v9"}' > "$B/execution/runs/M2/T02-20261123-01.json"
printf '%s\n' '{"submissionId":"T01-E1-01","modelId":"M1","specVersion":"v9","outcome":"accepted","attempt":1}' > "$B/execution/submissions/M1/v9--T01-E1-01.json"
printf '%s\n' '{"submissionId":"T02-E2-01","modelId":"M2","specVersion":"v9","outcome":"accepted","attempt":1}' > "$B/execution/submissions/M2/v9--T02-E2-01.json"
printf '%s\n' '{"runId":"T01-20261123-01","replayerId":"R1","items":{}}' > "$B/execution/replays/M1/T01-20261123-01-R1.json"
printf '%s\n' '{"runId":"T02-20261123-01","replayerId":"R1","items":{}}' > "$B/execution/replays/M2/T02-20261123-01-R1.json"
printf '%s\n' '{"runId":"T01-20261122-00","replayerId":"R0","items":{}}' > "$B/execution/replays/superseded/old.json"
printf '%s\n' '{"rule":"demo","cases":[{"id":"C01"}]}' > "$B/understanding/questions.json"
printf '%s\n' '{"rule":"demo","leaves":[]}' > "$B/understanding/leaves.json"
printf '%s\n' '{"rule":"demo","coverage":{"covered":1,"leaves":1,"rate":1}}' > "$B/understanding/matrix.json"
printf '%s\n' '{"rule":"demo","version":"v9","tasks":[{"id":"T01"}]}' > "$B/execution/tasks.json"
printf '%s\n' '{"rule":"demo","cases":[]}' > "$B/eval/cases.json"
printf '%s\n' '{"rule":"demo","answers":[]}' > "$B/eval/answers.json"
printf '%s\n' '{"rule":"demo","version":"v2","overall":"pass","skipped":[],"questions":{"C01":{"models":{"M1":{"status":"pass","runIds":["C01-20261123-01"],"attempts":1,"reasons":[]},"M2":{"status":"pass","runIds":["C02-20261123-01"],"attempts":1,"reasons":[]}}}},"models":{"M1":{"statusCounts":{"pass":1}},"M2":{"statusCounts":{"pass":1}}}}' > "$B/understanding/manifest.json"
printf '%s\n' '{"rule":"demo","version":"v9","overall":"pass","skipped":[],"tasks":{"T01":{"models":{"M1":{"status":"pass","runIds":["T01-20261123-01"],"runs":[],"firstPass":true},"M2":{"status":"pass","runIds":["T02-20261123-01"],"runs":[],"firstPass":true}}}},"models":{"M1":{"statusCounts":{"pass":1}},"M2":{"statusCounts":{"pass":1}}}}' > "$B/execution/manifest.json"
printf '%s\n' '{"rule":"demo","models":{"M1":{"specVersion":"v9","durationMs":1000,"measure":"measure-command"},"M2":{"specVersion":"v9","durationMs":2000,"measure":"measure-command"}}}' > "$B/execution/round-meta.json"
printf '%s\n' '{"from":"v8","to":"v9","diffs":0}' > "$B/execution/ab-v8-v9.json"
printf '%s\n' '{"runIds":[]}' > "$B/execution/replay-slim.json"
printf '%s\n' '{"runId":"C01-20261122-01","source":"ctx"}' > "$B/understanding/runs/contexts.json"
printf '%s\n' '{"runId":"C06-20261122-01","source":"fact"}' > "$B/understanding/runs/fact-c06.json"
printf '%s\n' '{"rule":"demo","overall":"pass"}' > "$Q/tools/docgen/models/rules/evals/results/demo.json"
node -e "const c=require('crypto'),f=require('fs');console.log(c.createHash('sha256').update(f.readFileSync('$Q/rules/demo.md')).digest('hex'))" > "$Q/sha.txt"
node -e "const f=require('fs');const sha=f.readFileSync('$Q/sha.txt','utf8').trim();f.writeFileSync('$B/rule-hash.json',JSON.stringify({rule:'demo',rulesPath:'rules/demo.md',sha256:sha},null,2)+'\n')"
```

### A.5 迁移夹具（`tmp/tc-mig`）

```bash
M=tmp/tc-mig
B=$M/tools/docgen/models/rules/jsons/demo
mkdir -p "$M/rules" "$B/understanding/runs/20261121-v2/M1" \
  "$B/execution/runs/20261121/M1" \
  "$B/execution/submissions/20261121-v9/M1" "$B/execution/submissions/20261121-v10/M1" \
  "$B/execution/replays/20261121-v9/M1" "$B/execution/replays/superseded"
printf '# demo\nbody\n' > "$M/rules/demo.md"
printf '%s\n' '{"runId":"C01-20261121-01","questionId":"C01","specVersion":"v2","modelId":"M1","contextId":"ctx1","answer":["A"],"attemptKind":"normal"}' \
  > "$B/understanding/runs/20261121-v2/M1/C01-20261121-01.json"
printf '%s\n' '{"runId":"T01-20261121-01","taskId":"T01","executorId":"E1","modelId":"M1","specVersion":"v9","submissionId":"T01-E1-01"}' \
  > "$B/execution/runs/20261121/M1/T01-20261121-01.json"
printf '%s\n' '{"submissionId":"T01-E1-01","taskId":"T01","executorId":"E1","attempt":1,"modelId":"M1","specVersion":"v9","outcome":"accepted","gate":"precheck","reasons":[],"answer":{},"linkedRunId":"T01-20261121-01"}' \
  > "$B/execution/submissions/20261121-v9/M1/T01-E1-01.json"
printf '%s\n' '{"submissionId":"T01-E1-01","taskId":"T01","executorId":"E1","attempt":1,"modelId":"M1","specVersion":"v10","outcome":"accepted","gate":"precheck","reasons":[],"answer":{},"linkedRunId":"T01-20261121-01"}' \
  > "$B/execution/submissions/20261121-v10/M1/T01-E1-01.json"
printf '%s\n' '{"runId":"T01-20261121-01","replayerId":"R1","items":{}}' \
  > "$B/execution/replays/20261121-v9/M1/T01-20261121-01-R1.json"
printf '%s\n' '{"runId":"T01-20261121-00","replayerId":"R0","items":{}}' \
  > "$B/execution/replays/superseded/old.json"
printf '%s\n' '{"runId":"C01-20261120-01","source":"ctx"}' > "$B/understanding/runs/contexts.json"
printf '%s\n' '{"runId":"C06-20261120-01","source":"fact"}' > "$B/understanding/runs/fact-c06.json"
printf '%s\n' '{"rule":"demo","cases":[{"id":"C01"}]}' > "$B/understanding/questions.json"
printf '%s\n' '{"rule":"demo","leaves":[{"id":"L1","questionIds":["C01"]}]}' > "$B/understanding/leaves.json"
printf '%s\n' '{"rule":"demo","coverage":{"covered":1,"leaves":1,"rate":1}}' > "$B/understanding/matrix.json"
printf '%s\n' '{"rule":"demo","version":"v9","tasks":[{"id":"T01"}]}' > "$B/execution/tasks.json"
printf '%s\n' '{"rule":"demo","version":"v2","overall":"pass","skipped":[],"questions":{"C01":{"models":{"M1":{"status":"pass","runIds":["C01-20261121-01"],"statusEvidence":{"pass":"runs/20261121-v2/M1/C01-20261121-01.json"},"attempts":1,"reasons":[]}}}},"models":{"M1":{"statusCounts":{"pass":1},"understandingScore":{"passed":1,"applicable":1,"rate":1,"leaves":{"L1":{"state":"pass","questionIds":["C01"],"failingIds":[],"pendingIds":[]}}}}}}' \
  > "$B/understanding/manifest.json"
printf '%s\n' '{"rule":"demo","version":"v9","overall":"pass","skipped":[],"tasks":{"T01":{"models":{"M1":{"status":"pass","runIds":["T01-20261121-01"],"runs":[],"firstPass":true,"submissionCount":2,"reasons":[]}}}},"models":{"M1":{"statusCounts":{"pass":1},"executionScore":{"passed":5,"applicable":5,"rate":1}}}}' \
  > "$B/execution/manifest.json"
# 迁移前 runId 集合
node -e "const f=require('fs'),p=require('path');const walk=d=>f.existsSync(d)?f.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(p.join(d,e.name)):[p.join(d,e.name)]):[];const ids=walk('$B').filter(x=>/\\.json$/.test(x)&&!x.endsWith('manifest.json')).map(x=>{try{return JSON.parse(f.readFileSync(x,'utf8')).runId}catch{return null}}).filter(Boolean).sort();console.log(JSON.stringify(ids))" > "$M/runids-before.json"
```

### A.6 报告一致性夹具

复制 §A.5 为独立的 `tmp/tc-rpt`（避免被迁移用例先改掉），迁移前把数据段存快照：

```bash
cp -r tmp/tc-mig tmp/tc-rpt
node --input-type=module -e "import {buildUnderstandingSection,buildExecutionSection} from './scripts/rule-report.mjs'; import {writeFileSync} from 'node:fs'; writeFileSync('tmp/tc-rpt/sec-before.json', JSON.stringify({u:buildUnderstandingSection('tmp/tc-rpt','demo',{modelId:'M1'}),e:buildExecutionSection('tmp/tc-rpt','demo',{modelId:'M1'})}))"
```

### A.7 `evaluatedAt` 可选夹具

```bash
cp -r tmp/tc-clean tmp/tc-noeval
node -e "const f=require('fs'),p='tmp/tc-noeval/tools/docgen/models/rules/jsons/demo/rule-hash.json';const j=JSON.parse(f.readFileSync(p,'utf8'));delete j.evaluatedAt;f.writeFileSync(p,JSON.stringify(j,null,2)+'\n')"
```

## 5 用例正文

### 5.1 夹具与数据保护

#### TC-FIX-01（边界）夹具落点与真数据零改动
- **覆盖**：§0；[spec:295](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L295)「破坏性验证只落 `tmp/tc-*` 夹具」。
- **前置**：仓库根；执行 `git status --porcelain` 记基线。
- **步骤**：执行 §A.1–§A.5；再执行 `git status --porcelain`。
- **预期**：两次 `git status --porcelain` 输出逐行相同；真数据样本 sha256 前后相同。
- **判据**：两次输出相等；`sha256(tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/runs/20261121-v2/DeepSeek-V4.1-Flash/C01-20261121-01.json)` 前后相等。

### 5.2 四个写入点新路径（AC1、AC2、AC3、AC4）

#### TC-W1-01（正）AC1：理解度 run 落 `<模型>/<runId>.json`，runs 顶层无日期目录
- **覆盖**：AC1（[spec:299](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L299)）；写入契约 [spec:102](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L102)。
- **前置**：§A.1；`tmp/tc-flat` 下 understanding 无 runs。
- **步骤**：
  ```bash
  node scripts/rule-run.mjs record --rule demo --root tmp/tc-flat --question C01 --answer '["A"]' \
    --model M1 --prompt p1 --context ctx1 --attempt-kind normal
  ```
- **预期**：退出码 0；`understanding/runs/M1/C01-<当日>-01.json` 存在；`runs/` 顶层直接子目录名集合等于 `{M1}`。
- **判据**：`status===0` 且 `existsSync(runs/M1/C01-*-01.json)` 且 `readdirSync(runs).every(n => !/^\d{8}/.test(n))`。

#### TC-W1-02（边界）同日同模型二次 record：同目录、runId 序号递增、不新增轮次层
- **覆盖**：AC1；[spec:102](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L102)「`date` 仍用于 `runId` 计算，不用于目录」。
- **前置**：TC-W1-01 已完成。
- **步骤**：同参数再 `record` 一次（`--context ctx2`）。
- **预期**：退出码 0；`runs/M1/` 下 2 个文件；runId 分别以 `-01`、`-02` 结尾；`runs/` 顶层仍只有 `M1`。
- **判据**：`readdirSync(runs/M1).filter(f=>/\.json$/.test(f)).length===2` 且 `readdirSync(runs).join(',')==='M1'`。

#### TC-W1-03（正）AC2：执行度 run 与提交账落单层，提交账文件名为 `<specVersion>--<submissionId>.json`
- **覆盖**：AC2（[spec:300](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L300)）；写入契约 [spec:103](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L103)-[spec:104](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L104)。
- **前置**：§A.1；`ANS` 已导出；execution 无 runs/submissions。
- **步骤**：
  ```bash
  node scripts/rule-exec.mjs record --rule demo --root tmp/tc-flat --task T01 --executor E1 --model M1 --answer "$ANS"
  ```
- **预期**：退出码 0；stdout 含 `accepted`；`execution/runs/M1/T01-<当日>-01.json` 存在；`execution/submissions/M1/v9--T01-E1-01.json` 存在；两目录顶层无 `^\d{8}` 前缀目录。
- **判据**：`status===0` 且两文件 `existsSync` 为真 且 `readdirSync(execution/runs).every(n=>!/^\d{8}/.test(n))` 且 `readdirSync(execution/submissions).every(n=>!/^\d{8}/.test(n))`。

#### TC-W1-04（正）AC3：复述落 `<模型>/<runId>-<replayerId>.json`，replays 根层无该文件
- **覆盖**：AC3（[spec:301](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L301)）；写入契约 [spec:105](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L105)。
- **前置**：TC-W1-03 已产 `$RUN1`（取 `execution/runs/M1/` 下的 runId）。
- **步骤**：
  ```bash
  node scripts/rule-exec.mjs replay --rule demo --root tmp/tc-flat --task T01 --run "$RUN1" --replayer R1 \
    --semantic o2:satisfied:applicability --semantic o3:satisfied:target
  ```
- **预期**：退出码 0；`execution/replays/M1/$RUN1-R1.json` 存在；`execution/replays/` 根层不存在 `$RUN1-R1.json`。
- **判据**：`status===0` 且 `existsSync(replays/M1/$RUN1-R1.json)` 且 `!existsSync(replays/$RUN1-R1.json)`。

#### TC-W1-05（正）AC4：跨 specVersion 同名 submissionId 两份共存、互不覆盖
- **覆盖**：AC4（[spec:302](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L302)）；命名契约 [spec:110](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L110)。
- **前置**：§A.1；`tasks.json` 的 `version` 先 `v9`，录一份；改成 `v10`（`node -e` 改文件）后再录同 task/executor/model 一份。
- **步骤**：两次 `record --model M1 --answer "$ANS"`；列 `execution/submissions/M1/`。
- **预期**：退出码均 0；目录内同时存在 `v9--T01-E1-01.json` 与 `v10--T01-E1-01.json`；两文件的 `specVersion` 字段分别为 `v9`、`v10`；`submissionId` 字段均为 `T01-E1-01`。
- **判据**：两路径 `existsSync` 为真 且 两文件 `JSON.parse(...).specVersion` 与 `submissionId` 断言全真。

#### TC-W1-06（边界）四个产物目录的直接子目录只允许模型目录
- **覆盖**：[spec:95](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L95)「产物目录的直接子目录只能是模型目录」；AC1/AC2/AC3。
- **前置**：TC-W1-01–05 完成后。
- **步骤**：
  ```bash
  node -e "const f=require('fs'),p=require('path');const b='tmp/tc-flat/tools/docgen/models/rules/jsons/demo';for(const d of ['understanding/runs','execution/runs','execution/submissions','execution/replays']){const x=p.join(b,d);const s=f.readdirSync(x,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name);console.log(d,JSON.stringify(s),s.every(n=>!/^\d{8}/.test(n)))}"
  ```
- **预期**：四行末尾均为 `true`；每行目录名集合 ⊆ `{M1}`（允许 `superseded` 出现在 replays）。
- **判据**：输出四行末尾均为 `true`。

### 5.3 读取与守卫（AC5、§4.4、§4.5）

#### TC-GRD-01（正）AC5：单层布局且文件名精确 → 守卫通过
- **覆盖**：AC5 前半（[spec:303](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L303)）；[spec:125](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L125)「路径段数必须为 2」。
- **前置**：§A.2 的 g2（`submissions/M1/v9--T01-E1-01.json`）。该脚本无 `--root`，用模块入口显式传根。
- **步骤**：`node --input-type=module -e "import {checkExecSubmissions} from './scripts/check-exec-submissions.mjs'; console.log(JSON.stringify(checkExecSubmissions('tmp/tc-guard')))"`。
- **预期**：`findings` 为空；`ok===true`；`runCount===1`、`acceptedCount===1`、`rejectedCount===0`。
- **判据**：`res.findings.length===0` 且 `res.ok===true` 且三计数相等。

#### TC-GRD-02（负）AC5：三级布局按逐字文案报「当前 3 级」并退出 1
- **覆盖**：AC5 后半（[spec:303](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L303)）；逐字文案 [spec:126](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L126)；删除轮次断言 [spec:130](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L130)。
- **前置**：§A.2 的 g3（三级）。
- **步骤**：`node --input-type=module -e "import {checkExecSubmissions} from './scripts/check-exec-submissions.mjs'; const r=checkExecSubmissions('tmp/tc-guard/g3'); console.log(JSON.stringify(r)); process.exit(r.ok?0:1)"`。
- **预期**：退出码 1；`findings` 含逐字串 `提交账须落在 submissions/<模型>/<specVersion>--<submissionId>.json（当前 3 级）`；不再出现轮次名以 `-<specVersion>` 结尾的告警。
- **判据**：`status===1` 且 `findings.some(f=>f.includes('提交账须落在 submissions/<模型>/<specVersion>--<submissionId>.json（当前 3 级）'))` 且 `findings.every(f=>!f.includes('目录轮次'))`。

#### TC-GRD-03（负）目录模型必须等于 `safeName(modelId)`，按逐字文案报错
- **覆盖**：[spec:127](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L127)「`目录模型 ${modelDir} 与 modelId ${modelId} 不一致`」。
- **前置**：§A.2 的 g4（目录 `Other`、字段 `M1`）。
- **步骤**：`checkExecSubmissions('tmp/tc-guard/g4')`。
- **预期**：`findings` 含逐字串 `目录模型 Other 与 modelId M1 不一致`；`ok===false`。
- **判据**：`findings.some(f=>f.includes('目录模型 Other 与 modelId M1 不一致'))` 且 `ok===false`。

#### TC-GRD-04（边界）跨版本同名 submissionId 允许；同轮重复仍报错
- **覆盖**：[spec:111](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L111)「索引键吸收版本」；[spec:131](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L131)「同轮重复仍报错，跨轮允许」。
- **前置**：§A.2 的 g5（v9、v10 各一份同名 submissionId）；另造 g6 = g5 的副本，在 `submissions/M1/` 再放一份字段与 `v9--T01-E1-01.json` 相同、文件名为 `v9--T01-E1-01-copy.json` 的提交。
- **步骤**：分别 `checkExecSubmissions('tmp/tc-guard/g5')` 与 `('tmp/tc-guard/g6')`。
- **预期**：g5 `ok===true`、`findings.length===0`；g6 `ok===false` 且含 `/同轮 submissionId 重复（v9 \/ T01-E1-01）/`；g6 **可能同时**出现文件名不符 finding（`v9--T01-E1-01-copy.json` ≠ `v9--T01-E1-01.json`），主判据只查重复项。
- **判据**：g5 两条断言为真；g6 `findings.some(f=>/同轮 submissionId 重复（v9 \/ T01-E1-01）/.test(f))` 为真（不要求 findings 仅此一条）。

#### TC-GRD-05（负）文件名与字段不一致 → 按逐字文案报错
- **覆盖**：[spec:128](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L128)-[spec:129](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L129)「文件名 ${name} 与 ${specVersion}--${submissionId}.json 不一致」；[spec:129](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L129)「该检查只用字段**生成期望值再比对**，不从文件名取任何值」。
- **前置**：§A.2 的 g7（`submissions/M1/weird-name.json`，字段为 `v9`/`T01-E1-01`）。
- **步骤**：`checkExecSubmissions('tmp/tc-guard/g7')`。
- **预期**：`findings` 含逐字串 `文件名 weird-name.json 与 v9--T01-E1-01.json 不一致`；`ok===false`。
- **判据**：`findings.some(f=>f.includes('文件名 weird-name.json 与 v9--T01-E1-01.json 不一致'))` 且 `ok===false`。

#### TC-GRD-06（边界）replays 读侧「新目录优先、旧平铺兜底」保留
- **覆盖**：[spec:119](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L119)；现状 [rule-exec.mjs:426-448](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L426-L448)。
- **前置**：`tmp/tc-flat` 已有 `replays/M1/$RUN1-R1.json`（TC-W1-04）；再在 `replays/` 根层写一份同名但 `replayerId` 为 `R9` 的旧平铺。
- **步骤**：
  ```bash
  node --input-type=module -e "import {readRunReplays} from './scripts/rule-exec.mjs'; console.log(JSON.stringify(readRunReplays('tmp/tc-flat/tools/docgen/models/rules/jsons/demo/execution','$RUN1').map(p=>p.split(/[\\\\/]/).pop())))"
  ```
- **预期**：只返回新目录中的 `$RUN1-R1.json`，不含根层 `$RUN1-R9.json`。
- **判据**：输出数组 `deepEqual(['$RUN1-R1.json'])`。

#### TC-GRD-07（正）报告从 `dirname(file)` 反推模型在下沉后仍正确
- **覆盖**：[spec:118](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L118)；[rule-report.mjs:410](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L410)。
- **前置**：`tmp/tc-rmodel/tools/docgen/models/rules/jsons/demo/` 下放一份 **无 `modelId` 字段** 的 legacy run：`understanding/runs/M1/C01-20261123-01.json`；并放 `understanding/manifest.json`，内容含 `{"questions":{"C01":{"models":{"M1":{"status":"pass","runIds":["C01-20261123-01"],"attempts":1,"reasons":[]}}}}}`（使 `manifestModels` 有枚举源）。
- **步骤**：
  ```bash
  node --input-type=module -e "import {manifestModels} from './scripts/rule-report.mjs'; import {readFileSync} from 'node:fs'; const m=JSON.parse(readFileSync('tmp/tc-rmodel/tools/docgen/models/rules/jsons/demo/understanding/manifest.json','utf8')); console.log(JSON.stringify([...manifestModels(m,'tmp/tc-rmodel/tools/docgen/models/rules/jsons/demo/understanding/runs')]))"
  ```
- **预期**：输出含 `M1`；且 run 文件所在目录 `basename(dirname(file))==='M1'`（不是 `runs`）。
- **判据**：输出数组 `deepEqual(['M1'])` 且 `basename(dirname(runFile))==='M1'`。**说明**：`runModelOf` 未导出，本用例只用导出的 `manifestModels` 与目录事实断言。

#### TC-GRD-08（正）AC12：`npm run check` 的 `exec-submissions` 段通过
- **覆盖**：AC12 后半（[spec:310](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L310)）；[check-all.mjs:636](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L636)。
- **前置**：真数据在迁移完成后（或在干净克隆上）；`npm run check` 可执行。
- **步骤**：`npm run check 2>&1 | grep -n "exec-submissions"`。
- **预期**：命中一行 `exec-submissions ok（<n> run / <n> accepted；legacy <n>）`；整体退出码 0。
- **判据**：正则 `/^exec-submissions ok（\d+ run \/ \d+ accepted；legacy \d+）$/m` 命中 且 `status===0`。

#### TC-GRD-09（正）精确文件名通过，不产生文件名 finding
- **覆盖**：[spec:128](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L128)-[spec:129](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L129) 的正向分支；[spec:129](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L129)「只用字段生成期望值再比对，不从文件名取任何值」。
- **前置**：§A.2 的 g2（文件名 `M1/v9--T01-E1-01.json`）。
- **步骤**：`checkExecSubmissions('tmp/tc-guard')`。
- **预期**：`ok===true`；`findings` 不含任何以 `文件名 ` 开头的串。
- **判据**：`res.ok===true` 且 `res.findings.every(f=>!f.startsWith('文件名 '))`。

### 5.4 `--if-rule-changed` 状态机与失败面（AC6、AC7、AC8、AC9、AC15）

#### TC-CLN-01（正）AC6：S1 且 hash 相同 → 「rule 未变」，文件数与 mtime 不变，退出 0
- **覆盖**：AC6（[spec:304](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L304)）；[spec:213](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L213)。
- **前置**：新复制 §A.3 为 `tmp/tc-same`；`tree-before.txt` 已生成。
- **步骤**：`node scripts/rule-clean.mjs --rule demo --if-rule-changed --yes --root tmp/tc-same`；再算一次树指纹。
- **预期**：退出码 0；stdout 含 `rule 未变`；树指纹前后相等。
- **判据**：`status===0` 且 `/rule 未变/` 命中 且 `sha256(tree-after)===sha256(tree-before)`。

#### TC-CLN-02（正）AC7：S1 且 hash 不同 → 模型目录与派生文件消失，authored 与 runs 根层保留，标记更新
- **覆盖**：AC7（[spec:305](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L305)）；清理范围 [spec:188](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L188)-[spec:201](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L201)；写入必带 `evaluatedAt` [spec:167](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L167)。
- **前置**：新复制 §A.3 为 `tmp/tc-clean2`；把 `tmp/tc-clean2/rules/demo.md` 追加一行（字节变化）。
- **步骤**：`--if-rule-changed --yes --root tmp/tc-clean2`；读标记。
- **预期**：退出码 0；四个 `M1/` 目录均不存在；`understanding/manifest.json`、`execution/manifest.json`、`replay-slim.json`、`ab-v8-v9.json`、`round-meta.json` 均不存在；`questions.json`、`leaves.json`、`matrix.json`、`tasks.json`、`eval/cases.json`、`eval/answers.json`、`runs/contexts.json`、`runs/fact-c06.json`、`replays/superseded/old.json` 均存在；标记 `sha256` 等于新规则文件 sha256。
- **判据**：上述存在性 13 条全真 且 `marker.sha256 === sha256(rules/demo.md)` 且 `typeof marker.evaluatedAt==='string' && marker.evaluatedAt.length>0`（[spec:167](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L167) 写入四项必写）。

#### TC-CLN-03（正）S0 无标记且无模型子目录 + `--yes` → 只写标记，不删任何东西
- **覆盖**：S0 第一条（[spec:209](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L209)）；写入四项必写 [spec:167](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L167)。
- **前置**：复制 §A.3 为 `tmp/tc-s0`，删掉四个 `M1/` 目录与 `rule-hash.json`。
- **步骤**：`--if-rule-changed --yes --root tmp/tc-s0`。
- **预期**：退出码 0；`rule-hash.json` 新建且 `sha256` 等于规则文件 hash；authored 配置与两个 runs 根层文件仍在。
- **判据**：`status===0` 且 marker 存在且 hash 相等 且 `typeof marker.evaluatedAt==='string' && marker.evaluatedAt.length>0` 且 8 个受保护文件 `existsSync` 为真。

#### TC-CLN-04（边界）S0 无标记但有模型子目录 + `--yes` → 视为规则已变：清理 + 写标记
- **覆盖**：S0 第四条（[spec:212](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L212)）。
- **前置**：新复制 §A.3 为 `tmp/tc-s0b`（保留四个 `M1/`），仅删除 `rule-hash.json`。
- **步骤**：`--if-rule-changed --yes --root tmp/tc-s0b`。
- **预期**：退出码 0；四个 `M1/` 目录消失；标记新建；authored 保留。
- **判据**：`status===0` 且 `!existsSync(understanding/runs/M1)` 且 `existsSync(rule-hash.json)`。

#### TC-CLN-05（正）AC8：hash 不同时默认 dry-run 打印清理计划，不删文件、不写标记
- **覆盖**：AC8（[spec:306](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L306)）；[spec:182](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L182)「默认 dry-run」与 S0/S1 逐字串；[spec:214](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L214)「hash != 标记 hash，dry-run」。
- **前置**：新复制 §A.3 为 `tmp/tc-dry`；把 `tmp/tc-dry/rules/demo.md` 追加一行制造 hash 不同；记树指纹与标记内容。
- **步骤**：`--if-rule-changed --root tmp/tc-dry`（不加 `--yes`）；再算树指纹、读标记。
- **预期**：退出码 0；stdout 含 `预演` 或 `dry-run`，且含将清理项与新 hash 的提示；四个 `M1/` 仍存在；标记内容前后完全一致。
- **判据**：`status===0` 且 `/将清理 \d+ 项；将写标记 [0-9a-f]{64}/` 命中（宽松兜底：`/(预演|dry-run)/`）且 `existsSync(understanding/runs/M1)` 且 `tree-after===tree-before` 且 `marker-before===marker-after`。

#### TC-CLN-06（负）AC9：标记 JSON 不可解析 → 退出 2，产物与标记均不变
- **覆盖**：AC9（[spec:307](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L307)）；[spec:216](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L216)。
- **前置**：§A.3 复制为 `tmp/tc-bad`，把 `rule-hash.json` 写成 `{bad json`。
- **步骤**：`--if-rule-changed --yes --root tmp/tc-bad`。
- **预期**：退出码 2；四个 `M1/` 仍存在；标记内容未变。
- **判据**：`status===2` 且 `existsSync(understanding/runs/M1)` 且 `readFileSync(marker)==='{bad json'`。

#### TC-CLN-07（负）标记字段校验：`sha256` 非 64 位十六进制 / `rule` 不符 / `rulesPath` 不符 → 退出 2
- **覆盖**：AC9（[spec:307](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L307)）；逐字校验规则 [spec:161](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L161)-[spec:162](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L162)。
- **前置**：三套复制夹具：`tmp/tc-badsha`（`sha256` 改为 `xyz`）、`tmp/tc-badrule`（`rule` 改为 `other`）、`tmp/tc-badpath`（`rulesPath` 改为 `rules/other.md`）。
- **步骤**：三套分别 `--if-rule-changed --yes --root <夹具>`。
- **预期**：三次退出码均 2；三套的模型目录与标记均不变。
- **判据**：三套 `status===2` 且 各自 `existsSync(understanding/runs/M1)` 且 标记文本前后相等。

#### TC-CLN-08（负）AC9：`rules/<id>.md` 缺失 → 退出 2，不写标记
- **覆盖**：AC9（[spec:307](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L307)）；[spec:217](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L217)。
- **前置**：§A.3 复制为 `tmp/tc-norule`，删除 `rules/demo.md`，删除 `rule-hash.json`。
- **步骤**：`--if-rule-changed --yes --root tmp/tc-norule`。
- **预期**：退出码 2；`rule-hash.json` 仍不存在；四个 `M1/` 仍存在。
- **判据**：`status===2` 且 `!existsSync(marker)` 且 `existsSync(understanding/runs/M1)`。

#### TC-CLN-09（负）`--if-rule-changed` 与 `--all` 同给 → 退出 2
- **覆盖**：[spec:180](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L180)；互斥失败面 [spec:218](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L218)。
- **前置**：§A.3 的 `tmp/tc-clean`（不动）。
- **步骤**：`--rule demo --if-rule-changed --all --root tmp/tc-clean`。
- **预期**：退出码 2；模型目录与标记均不变。
- **判据**：`status===2` 且 树指纹前后相等。

#### TC-CLN-10（负）`--if-rule-changed` 与 `--model` 同给 → 退出 2
- **覆盖**：[spec:180](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L180)。
- **前置**：同 TC-CLN-09。
- **步骤**：`--rule demo --if-rule-changed --model M1 --root tmp/tc-clean`。
- **预期**：退出码 2；不变。
- **判据**：`status===2` 且 树指纹前后相等。

#### TC-CLN-11（边界）规则仅 CRLF/LF 差异 → 哈希不同 → 清空
- **覆盖**：[spec:227](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L227)；[spec:137](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L137)（字节级、不归一化）。
- **前置**：§A.3 复制为 `tmp/tc-crlf`；标记沿用 LF hash；用 `printf '# demo\r\nbody\r\n'` 覆写规则（内容等价、换行不同）。
- **步骤**：`--if-rule-changed --yes --root tmp/tc-crlf`；读标记。
- **预期**：退出码 0；四个 `M1/` 消失；标记 hash 等于 CRLF 文件字节的 sha256（不等于 LF hash）。
- **判据**：`status===0` 且 `!existsSync(understanding/runs/M1)` 且 `marker.sha256 !== sha256-lf` 且 `marker.sha256 === sha256(crlf文件)`。

#### TC-CLN-12（边界）产物目录不存在且标记 hash 相同 → 不视为错误，退出 0
- **覆盖**：[spec:229](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L229)；S1 相同分支 [spec:213](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L213)。
- **前置**：§A.3 复制为 `tmp/tc-empty`；删四个 `M1/` 与全部派生文件；保留 authored、两个 runs 根层文件、标记（hash 与当前规则一致）。
- **步骤**：`--if-rule-changed --yes --root tmp/tc-empty`。
- **预期**：退出码 0；stdout 含 `rule 未变`；无报错；标记内容不变。
- **判据**：`status===0` 且 `/rule 未变/` 命中 且 标记文本前后相等。

#### TC-CLN-13（边界，验收债）`--yes` 清理中途失败 → 退出 1，删除旧标记
- **覆盖**：[spec:219](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L219)、[spec:230](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L230)；不提供钩子 [spec:63](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L63)、[spec:344](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L344)。
- **前置**：无（本席不依赖任何故障注入钩子）。
- **步骤**：无（不要求实现后门）。
- **预期**：修订后 spec 明确「不提供故障注入环境变量或测试后门」；该分支由代码审查覆盖；若发生中途失败，行为为「退出码 1、输出已删项与失败项、删除旧标记（若存在）」（[spec:219](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L219)）。
- **判据**：**本席不设机械判据**——转代码审查项（§8-R6），只登记为验收债；不得为通过本用例而新增钩子。

#### TC-CLN-14（边界）先 `--if-rule-changed` 再 `--all` → 允许，标记随 `--all` 删除，回到 S0
- **覆盖**：[spec:231](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L231)；[spec:169](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L169)。
- **前置**：TC-CLN-03 的 `tmp/tc-s0`（标记已写入、authored 齐全）。
- **步骤**：`node scripts/rule-clean.mjs --rule demo --all --yes --root tmp/tc-s0`；检查标记。
- **预期**：退出码 0；`rule-hash.json` 不存在（回到 S0）；authored 配置仍在。
- **判据**：`status===0` 且 `!existsSync(marker)` 且 `existsSync(questions.json)`。

#### TC-CLN-15（边界）`evaluatedAt` 缺失仍视为有效标记 → 退出 0
- **覆盖**：[spec:162](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L162)「`evaluatedAt` 可选、仅信息用途；存在时不校验格式」。
- **前置**：§A.7 的 `tmp/tc-noeval`（标记无 `evaluatedAt`，`sha256` 与规则一致）。
- **步骤**：`--if-rule-changed --yes --root tmp/tc-noeval`。
- **预期**：退出码 0；stdout 含 `rule 未变`；标记文件内容不变（不补写 `evaluatedAt` 也可，只要不报错）。
- **判据**：`status===0` 且 `/rule 未变/` 命中 且 `existsSync(rule-hash.json)`。

#### TC-CLN-16（正）AC15：单层布局下 `--model M1` 只删 M1 目录并只裁 M1 键
- **覆盖**：AC15 前半（[spec:313](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L313)）；清理范围 [spec:188](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L188)-[spec:196](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L196)；`replay-slim.json` 只含清单回退记录、不含 runId [spec:193](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L193)。
- **前置**：§A.4 的 `tmp/tc-multi`。
- **步骤**：`node scripts/rule-clean.mjs --rule demo --model M1 --yes --root tmp/tc-multi`；读两份 manifest、`round-meta.json` 与几个派生文件。
- **预期**：退出码 0；`understanding/runs/M1`、`execution/runs/M1`、`execution/submissions/M1`、`execution/replays/M1` 均不存在，四个 `M2/` 目录均存在；`understanding/manifest.json` 的 `questions.C01.models.M1` 为 undefined 且 `M2` 存在；`execution/manifest.json` 的 `tasks.T01.models.M1` 为 undefined 且 `M2` 存在；`round-meta.json` 的 `models.M1` 为 undefined 且 `M2` 存在；`replay-slim.json`、`ab-v8-v9.json`、`rule-hash.json` 仍存在。
- **判据**：上述 4+4+2+2+1+3 条存在性/字段断言全真。

#### TC-CLN-17（正）AC15：`--all` 删全部模型目录、派生文件与标记，保留 authored 与 runs 根层
- **覆盖**：AC15 后半（[spec:313](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L313)）；清理范围 [spec:188](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L188)-[spec:201](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L201)。
- **前置**：复制 §A.4 为 `tmp/tc-multi-all`。
- **步骤**：`node scripts/rule-clean.mjs --rule demo --all --yes --root tmp/tc-multi-all`。
- **预期**：退出码 0；四个产物目录下的 `M1/`、`M2/` 均不存在；`understanding/manifest.json`、`execution/manifest.json`、`replay-slim.json`、`ab-v8-v9.json`、`round-meta.json`、`rule-hash.json`、`tools/docgen/models/rules/evals/results/demo.json` 均不存在；`questions.json`、`leaves.json`、`matrix.json`、`tasks.json`、`eval/cases.json`、`eval/answers.json`、`runs/contexts.json`、`runs/fact-c06.json`、`replays/superseded/old.json` 均存在。
- **判据**：上述 8 条「不存在」+ 9 条「存在」全真。

#### TC-CLN-18（边界）S0 无标记无目录 + dry-run → 打印「将写标记」，退出 0，不写盘
- **覆盖**：[spec:210](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L210)；AC8（[spec:306](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L306)）；逐字串 [spec:182](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L182)。
- **前置**：复制 §A.3 为 `tmp/tc-s0dry`，删四个 `M1/` 与 `rule-hash.json`；记树指纹。
- **步骤**：`--if-rule-changed --root tmp/tc-s0dry`（不加 `--yes`）。
- **预期**：退出码 0；stdout 含 `将写标记`；`rule-hash.json` 仍不存在；树指纹前后相等。
- **判据**：`status===0` 且 `/将写标记 [0-9a-f]{64}/` 命中（宽松兜底：`/将写标记/`）且 `!existsSync(marker)` 且 `tree-after===tree-before`。

#### TC-CLN-19（边界）S0 有模型子目录 + dry-run → 打印将清理项与新标记，不删
- **覆盖**：[spec:211](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L211)；逐字串 [spec:182](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L182)。
- **前置**：复制 §A.3 为 `tmp/tc-s0dirs`，仅删除 `rule-hash.json`（保留四个 `M1/`）；记树指纹。
- **步骤**：`--if-rule-changed --root tmp/tc-s0dirs`（不加 `--yes`）。
- **预期**：退出码 0；stdout 同时含将清理项（至少一个 `M1` 路径或数量）与 `将写标记`；四个 `M1/` 仍存在；标记仍不存在；树指纹前后相等。
- **判据**：`status===0` 且 `/将清理 \d+ 项；将写标记 [0-9a-f]{64}/` 命中（宽松兜底：`/将写标记/`）且 `existsSync(understanding/runs/M1)` 且 `!existsSync(marker)` 且 `tree-after===tree-before`。

### 5.5 扁平迁移（AC10、AC11、§6.2–§6.5）

#### TC-MIG-01（正）AC10：两级夹具迁成单层，runId 集合迁移前后一致
- **覆盖**：AC10（[spec:308](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L308)）；提交阶段 [spec:271](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L271)。
- **前置**：新复制 §A.5 为 `tmp/tc-mig1`；`runids-before.json` 已生成。
- **步骤**：先 `node scripts/rule-run.mjs migrate --rule demo --root tmp/tc-mig1`（预演），再 `--yes`；重算 runId 集合。
- **预期**：退出码 0；四个轮次层目录消失；目标路径为 `understanding/runs/M1/C01-20261121-01.json`、`execution/runs/M1/T01-20261121-01.json`、`execution/submissions/M1/v9--T01-E1-01.json`、`execution/submissions/M1/v10--T01-E1-01.json`、`execution/replays/M1/T01-20261121-01-R1.json`；runId 集合排序后 JSON 与 `runids-before.json` 相等。
- **判据**：五目标 `existsSync` 全真 且 `JSON.stringify(after)===JSON.stringify(before)`。

#### TC-MIG-02（正）AC10：`statusEvidence` 去掉轮次段，重写后目标文件存在
- **覆盖**：AC10（[spec:308](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L308)）；[spec:273](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L273)。
- **前置**：TC-MIG-01 已完成。
- **步骤**：读 `understanding/manifest.json` 的 `questions.C01.models.M1.statusEvidence.pass`。
- **预期**：值为 `runs/M1/C01-20261121-01.json`；`resolve(understanding, 该值)` 存在。
- **判据**：字符串精确相等 且 `existsSync(understanding/runs/M1/C01-20261121-01.json)`；且值不匹配 `/runs\/\d{8}(-v\d+)?\//`。

#### TC-MIG-03（边界）重复 `--yes` 为 no-op，退出 0
- **覆盖**：AC10「再跑一次为 no-op」；[spec:290](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L290)。
- **前置**：TC-MIG-01、TC-MIG-02 已完成；记树指纹。
- **步骤**：再 `migrate --rule demo --yes --root tmp/tc-mig1`；再算树指纹。
- **预期**：退出码 0；stdout 含 `已是目标布局，no-op`；树指纹前后相等。
- **判据**：`status===0` 且 `/已是目标布局，no-op/` 命中 且 `tree-after===tree-before`。

#### TC-MIG-04（负）AC11：同名目标已存在且内容不同 → 退出 2，源目录逐字节不变
- **覆盖**：AC11（[spec:309](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L309)）；[spec:280](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L280)。
- **前置**：§A.5 复制为 `tmp/tc-conflict`；预置 `execution/submissions/M1/v9--T01-E1-01.json` 内容与源不同（多一个 `note` 字段）。
- **步骤**：记源树 sha256 清单；`migrate --rule demo --yes --root tmp/tc-conflict`；再记。
- **预期**：退出码 2；stdout 列出冲突；源轮次目录与所有文件 sha256 前后相同；预置目标未被覆盖。
- **判据**：`status===2` 且 源文件 sha256 清单相等 且 预置目标内容仍含 `note`。

#### TC-MIG-05（边界）同名目标已存在且内容相同 → 视为已迁移，删源，计数为「跳过」
- **覆盖**：[spec:281](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L281)。
- **前置**：§A.5 复制为 `tmp/tc-same`；预置 `execution/submissions/M1/v9--T01-E1-01.json`，内容与源逐字节相同。
- **步骤**：`migrate --rule demo --yes --root tmp/tc-same`。
- **预期**：退出码 0；源 `submissions/20261121-v9/M1/T01-E1-01.json` 删除；目标保留；stdout 含 `跳过`。
- **判据**：`status===0` 且 `!existsSync(源)` 且 `existsSync(目标)` 且 `/跳过/` 命中。

#### TC-MIG-06（边界）形状优先：只含文件的目录判为模型目录，原位保留
- **覆盖**：[spec:251](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L251)「子目录内只有文件、没有子目录 → 模型目录，原位保留」；风险 R5 [spec:323](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L323)。
- **前置**：§A.5 复制为 `tmp/tc-shape`；把 `execution/runs/20261121/M1/*.json` 上移到 `execution/runs/20261121X/*.json` 并删除空目录（此时 `20261121X` 只含文件）。
- **步骤**：`migrate --rule demo --yes --root tmp/tc-shape`。
- **预期**：退出码 0；`execution/runs/20261121X/T01-20261121-01.json` 原位存在；不新建 `execution/runs/20261121X/M1/`。
- **判据**：`existsSync(20261121X/T01-20261121-01.json)` 且 `!existsSync(20261121X/M1)`。

#### TC-MIG-07（边界）至少含一个子目录的子目录判为轮次目录并下沉
- **覆盖**：[spec:250](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L250)。
- **前置**：§A.5 复制为 `tmp/tc-mig2`。
- **步骤**：`migrate --rule demo --yes --root tmp/tc-mig2`。
- **预期**：退出码 0；`understanding/runs/20261121-v2`、`execution/runs/20261121`、`submissions/20261121-v9`、`submissions/20261121-v10`、`replays/20261121-v9` 均不再存在；对应 `runs/M1/` 等下钻目标存在。
- **判据**：五个轮次目录 `!existsSync` 且五个目标 `existsSync`。

#### TC-MIG-08（负）空目录且名字不匹配日期正则 → 「无法分类的空目录」，退出 2
- **覆盖**：[spec:252](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L252)。
- **前置**：§A.5 复制为 `tmp/tc-emptydir`；新增空目录 `execution/runs/nonsense/`。
- **步骤**：`migrate --rule demo --yes --root tmp/tc-emptydir`。
- **预期**：退出码 2；stdout/stderr 含 `无法分类的空目录`；无任何文件被移动。
- **判据**：`status===2` 且 `/无法分类的空目录/` 命中 且 源树 sha256 清单不变。

#### TC-MIG-09（边界）空轮次目录（匹配 `^\d{8}(-v\d+)?$`）→ 提交阶段删空壳，不产生文件移动
- **覆盖**：[spec:252](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L252)；[spec:282](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L282)。
- **前置**：§A.5 复制为 `tmp/tc-shell`；新增空目录 `understanding/runs/20260101-v1/`。
- **步骤**：`migrate --rule demo --yes --root tmp/tc-shell`。
- **预期**：退出码 0；`understanding/runs/20260101-v1` 不存在；runId 集合与迁移前一致。
- **判据**：`status===0` 且 `!existsSync(空壳)` 且 runId 集合相等。

#### TC-MIG-10（负）产物根层出现白名单外未知 `.json` → 退出 2，不猜归属
- **覆盖**：[spec:263](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L263)；[spec:283](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L283)。
- **前置**：§A.5 复制为 `tmp/tc-unknown`；写 `execution/runs/unknown.json`（无 `runId`、无 `modelId`）。
- **步骤**：`migrate --rule demo --yes --root tmp/tc-unknown`。
- **预期**：退出码 2；输出含 `反查不到` 或 `未知` 或 `不猜`；`unknown.json` 原位未动。
- **判据**：`status===2` 且 `/反查不到|未知|不猜/` 命中 且 `existsSync(runs/unknown.json)`。

#### TC-MIG-11（边界）根层白名单文件与 `superseded/` 跳过
- **覆盖**：[spec:257](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L257)；[spec:96](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L96)；风险 R4 [spec:322](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L322)。
- **前置**：§A.5 复制为 `tmp/tc-prot`。
- **步骤**：`migrate --rule demo --yes --root tmp/tc-prot`。
- **预期**：退出码 0；`execution/replays/superseded/old.json`、`understanding/runs/contexts.json`、`understanding/runs/fact-c06.json` 均原位存在且内容不变。
- **判据**：三文件 `existsSync` 且 sha256 与迁移前相等。

#### TC-MIG-12（边界）轮次内子目录名与文件 `modelId` 不一致 → 按字段迁入并告警
- **覆盖**：[spec:255](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L255)；[spec:285](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L285)。
- **前置**：§A.5 复制为 `tmp/tc-mm`；把 `execution/runs/20261121/M1/T01...json` 的 `modelId` 改为 `M2`。
- **步骤**：`migrate --rule demo --yes --root tmp/tc-mm`。
- **预期**：退出码 0；stdout 含逐字告警 `目录名 M1 与字段 modelId M2 不一致，已按字段迁入`；迁移后该 run 的所在目录名为 `M2`。
- **判据**：`status===0` 且 `/目录名 M1 与字段 modelId M2 不一致，已按字段迁入/` 命中 且 `basename(dirname(最终文件))==='M2'`。

#### TC-MIG-13（正）submissions 目标名加 `specVersion--` 前缀，跨版本同名不冲突
- **覆盖**：[spec:279](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L279)；[spec:112](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L112)「字段优先」。
- **前置**：§A.5 复制为 `tmp/tc-submig`。
- **步骤**：`migrate --rule demo --yes --root tmp/tc-submig`；列 `execution/submissions/M1/`。
- **预期**：退出码 0；目录内恰有 `v9--T01-E1-01.json` 与 `v10--T01-E1-01.json`；两文件 `specVersion` 字段分别为 `v9`、`v10`。
- **判据**：两路径存在 且 两字段断言全真 且 目录中无文件名以 `2026` 开头。

#### TC-MIG-14（正）默认预演列出源→目标，不写盘
- **覆盖**：[spec:239](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L239)；[spec:269](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L269)「计划不写盘」。
- **前置**：§A.5 复制为 `tmp/tc-drymig`；记树指纹。
- **步骤**：`migrate --rule demo --root tmp/tc-drymig`（不加 `--yes`）；再记树指纹。
- **预期**：退出码 0；stdout 至少一行匹配 `/→/` 且含源轮次段；树指纹前后相等。
- **判据**：`status===0` 且 `/→/` 命中 且 `tree-after===tree-before`。

#### TC-MIG-15（边界，验收债）迁移中断 → 删除已创建副本，源与 manifest 保持迁移前布局
- **覆盖**：[spec:286](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L286)；不提供钩子 [spec:63](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L63)、[spec:344](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L344)。
- **前置**：无（本席不依赖任何故障注入钩子）。
- **步骤**：无（不要求实现后门）。
- **预期**：修订后 spec 明确「不提供故障注入环境变量或测试后门」；迁移中断分支由代码审查覆盖。
- **判据**：**本席不设机械判据**——转代码审查项（§8-R6），只登记为验收债；不得为通过本用例而新增钩子。

### 5.6 报告一致性（AC13）

#### TC-RPT-01（正）AC13：迁移前后 §3/§4 计数一致
- **覆盖**：AC13（[spec:311](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L311)）「§3 指 `buildUnderstandingSection` 的题目表，其最后一列「证据」忽略」。
- **前置**：§A.5 + §A.6（`tmp/tc-rpt/sec-before.json` 已生成）。
- **步骤**：`node scripts/rule-run.mjs migrate --rule demo --yes --root tmp/tc-rpt`；再生成 `sec-after.json`；比较。
- **预期**：§4（execution）文本逐字相等；§3（understanding）去掉最后一列（「证据」列）后文本逐字相等。
- **判据**：`after.e===before.e` 为真；`stripLastColumn(after.u)===stripLastColumn(before.u)` 为真。`stripLastColumn` 定义：逐行若以 `| ` 开头且非分隔行，丢弃**最后一列**（spec:311 已写死为「证据」列）。
- **说明**：§3 证据列链接会从 `runs/20261121-v2/M1/...` 变为 `runs/M1/...`，属预期变化；spec 已把 AC13 收窄为「§3 忽略最后一列『证据』」。

#### TC-RPT-02（正）迁移后报告数据段不再引用旧轮次路径
- **覆盖**：AC13 的落地副作用；[spec:273](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L273)。
- **前置**：TC-RPT-01 之后。
- **步骤**：`node --input-type=module -e "import {buildUnderstandingSection,buildExecutionSection} from './scripts/rule-report.mjs'; const u=buildUnderstandingSection('tmp/tc-rpt','demo',{modelId:'M1'}); const e=buildExecutionSection('tmp/tc-rpt','demo',{modelId:'M1'}); console.log(JSON.stringify({old:/(runs|submissions|replays)\/\d{8}(-v\d+)?\//.test(u+e), ok:u.length>0&&e.length>0}))"`。
- **预期**：`old===false` 且 `ok===true`。
- **判据**：输出 `{"old":false,"ok":true}`。

### 5.7 回归套件与技能资产（AC12、AC14）

#### TC-REG-01（正）AC12：五个测试文件全绿
- **覆盖**：AC12 前半（[spec:310](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L310)）。
- **前置**：实现方已把新用例补进对应测试文件；夹具在测试内自建 `mkdtempSync`。
- **步骤**：`node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-clean.test.mjs scripts/check-exec-submissions.test.mjs scripts/rule-report.test.mjs`。
- **预期**：退出码 0；TAP 汇总 `# fail 0`；新增用例名至少含 `单层` / `if-rule-changed` / `specVersion--` / `statusEvidence` / `rule-hash` 各 1 条。
- **判据**：`status===0` 且 `/^\s*#\s*fail\s+0\s*$/m` 命中 且 五类关键字各命中 ≥1。

#### TC-SKL-01（正）AC14：SKILL.md 含新清空步骤与资产形态
- **覆盖**：AC14（[spec:312](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L312)）；M5 [spec:55](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L55)。
- **前置**：文件 `skills/rule-eval/SKILL.md`（真实仓库文件，只读）；节标题为 `## 评测顺序`、`## 资产与报告落点（项目提供）`。
- **步骤**：
  ```bash
  node -e "const s=require('fs').readFileSync('skills/rule-eval/SKILL.md','utf8');const cut=(a,b)=>{const i=s.indexOf(a);if(i<0)return'';const j=b?s.indexOf(b,i+1):s.length;return s.slice(i,j<0?s.length:j)};const seq=cut('## 评测顺序','## 资产与报告落点（项目提供）');const ast=cut('## 资产与报告落点（项目提供）');console.log(JSON.stringify({seqFlag:seq.includes('--if-rule-changed'),seqMarker:seq.includes('rule-hash.json'),astModelDir:ast.includes('<模型>/'),astSubName:ast.includes('<specVersion>--<submissionId>')}))"
  ```
- **预期**：四项均为 `true`（按两节标题切片后分别断言，不再全文 `includes`）。
- **判据**：输出 `{"seqFlag":true,"seqMarker":true,"astModelDir":true,"astSubName":true}`。

## 6 总表（54 例）

| # | 编号 | 类型 | 覆盖 | 关键预期 |
|---|---|---|---|---|
| 1 | TC-FIX-01 | 边界 | §0 / spec:295 | 夹具落 `tmp/`，`git status` 不变 |
| 2 | TC-W1-01 | 正 | AC1 / spec:102 / spec:299 | run 落 `runs/M1/`，无日期层 |
| 3 | TC-W1-02 | 边界 | AC1 / spec:102 | 二次 record 同目录、序号 +1 |
| 4 | TC-W1-03 | 正 | AC2 / spec:103-104 / spec:300 | run 与 `v9--T01-E1-01.json` 均单层 |
| 5 | TC-W1-04 | 正 | AC3 / spec:105 / spec:301 | replay 落 `replays/M1/`，根层无 |
| 6 | TC-W1-05 | 正 | AC4 / spec:110 / spec:302 | `v9--` 与 `v10--` 共存 |
| 7 | TC-W1-06 | 边界 | spec:95 | 四目录直接子目录只含模型 |
| 8 | TC-GRD-01 | 正 | AC5 / spec:303 | 单层 + 精确文件名 → `findings=[]` |
| 9 | TC-GRD-02 | 负 | AC5 / spec:126/130 / spec:303 | 3 级逐字文案「当前 3 级」 |
| 10 | TC-GRD-03 | 负 | spec:127 | 目录模型逐字文案 |
| 11 | TC-GRD-04 | 边界 | spec:111/131 | 跨版本允许、同轮重复报 |
| 12 | TC-GRD-05 | 负 | spec:128-129 | 文件名逐字文案（只比对不取值） |
| 13 | TC-GRD-06 | 边界 | spec:119 | 新目录优先 |
| 14 | TC-GRD-07 | 正 | spec:118 | dirname 反推模型正确（有 manifest） |
| 15 | TC-GRD-08 | 正 | AC12 / spec:310 | `exec-submissions ok` 行 |
| 16 | TC-GRD-09 | 正 | spec:128-129 | 精确文件名无 finding |
| 17 | TC-CLN-01 | 正 | AC6 / spec:304 / spec:213 | 「rule 未变」+ 树不变 |
| 18 | TC-CLN-02 | 正 | AC7 / spec:305 / spec:188-201 | 模型目录消失、authored 留、标记含 evaluatedAt |
| 19 | TC-CLN-03 | 正 | spec:209 / spec:167 | S0 + `--yes` 只写标记（含 evaluatedAt） |
| 20 | TC-CLN-04 | 边界 | spec:212 | S0 有目录 → 清理+标记 |
| 21 | TC-CLN-05 | 正 | AC8 / spec:306 / spec:182/214 | hash 不同 dry-run 逐字「将清理 n 项；将写标记」 |
| 22 | TC-CLN-06 | 负 | AC9 / spec:307 / spec:216 | 坏 JSON → exit 2 |
| 23 | TC-CLN-07 | 负 | spec:161-162 / spec:307 | 坏 sha/rule/rulesPath → exit 2 |
| 24 | TC-CLN-08 | 负 | AC9 / spec:307 / spec:217 | 规则缺失 → exit 2，无标记 |
| 25 | TC-CLN-09 | 负 | spec:180/218 | `+--all` → exit 2 |
| 26 | TC-CLN-10 | 负 | spec:180 | `+--model` → exit 2 |
| 27 | TC-CLN-11 | 边界 | spec:227 | CRLF 差异 → 清空 |
| 28 | TC-CLN-12 | 边界 | spec:229 / spec:213 | 目录缺失不报错，exit 0 |
| 29 | TC-CLN-13 | 边界 | spec:219/230 / spec:63/344 | 代码审查项：失败退出 1 且删除旧标记 |
| 30 | TC-CLN-14 | 边界 | spec:231/169 | 再 `--all` 回 S0 |
| 31 | TC-CLN-15 | 边界 | spec:162 | `evaluatedAt` 读取缺失 → exit 0 |
| 32 | TC-CLN-16 | 正 | AC15 / spec:313 / spec:188-196 | `--model M1` 只删 M1；replay-slim 无 runId |
| 33 | TC-CLN-17 | 正 | AC15 / spec:313 / spec:188-201 | `--all` 删全部 + 标记 |
| 34 | TC-CLN-18 | 边界 | spec:210 | S0 无目录 dry-run 逐字「将写标记 <sha256>」 |
| 35 | TC-CLN-19 | 边界 | spec:211 | S0 有目录 dry-run 逐字「将清理 n 项；将写标记 <sha256>」 |
| 36 | TC-MIG-01 | 正 | AC10 / spec:308 / spec:271 | 单层 + runId 集合一致 |
| 37 | TC-MIG-02 | 正 | AC10 / spec:308 / spec:273 | statusEvidence 去轮次段 |
| 38 | TC-MIG-03 | 边界 | spec:290 | 复跑 no-op |
| 39 | TC-MIG-04 | 负 | AC11 / spec:309 / spec:280 | 冲突 exit 2，源不变 |
| 40 | TC-MIG-05 | 边界 | spec:281 | 同内容 → 跳过 |
| 41 | TC-MIG-06 | 边界 | spec:251 | 只含文件 → 模型目录 |
| 42 | TC-MIG-07 | 边界 | spec:250 | 含子目录 → 轮次目录下沉 |
| 43 | TC-MIG-08 | 负 | spec:252 | 空目录不可分类 → exit 2 |
| 44 | TC-MIG-09 | 边界 | spec:252/282 | 空壳删除，不移文件 |
| 45 | TC-MIG-10 | 负 | spec:263/283 | 未知根 JSON → exit 2 |
| 46 | TC-MIG-11 | 边界 | spec:257/96 | 白名单与 superseded 不动 |
| 47 | TC-MIG-12 | 边界 | spec:255/285 | 名字不符 → 字段为准 + 告警 |
| 48 | TC-MIG-13 | 正 | spec:279/112 | 双前缀文件共存 |
| 49 | TC-MIG-14 | 正 | spec:239/269 | 预演列 `→` 且不写盘 |
| 50 | TC-MIG-15 | 边界 | spec:286 / spec:63/344 | 代码审查项（验收债，无机械判据） |
| 51 | TC-RPT-01 | 正 | AC13 / spec:311 | §3/§4 计数一致（§3 忽略最后一列「证据」） |
| 52 | TC-RPT-02 | 正 | spec:273 | 报告段无旧轮次路径 |
| 53 | TC-REG-01 | 正 | AC12 / spec:310 | 五套件 fail 0 |
| 54 | TC-SKL-01 | 正 | AC14 / spec:312 | SKILL.md 按两节切片后四项串命中 |

## 7 覆盖账

### 7.1 AC1–AC15 逐条映射

| AC | 判据（spec 行） | 主用例 | 支撑/反例 |
|---|---|---|---|
| AC1 | [spec:299](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L299) | TC-W1-01 | TC-W1-02、TC-W1-06、TC-FIX-01 |
| AC2 | [spec:300](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L300) | TC-W1-03 | TC-W1-06、TC-MIG-13 |
| AC3 | [spec:301](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L301) | TC-W1-04 | TC-GRD-06 |
| AC4 | [spec:302](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L302) | TC-W1-05 | TC-GRD-04、TC-MIG-13 |
| AC5 | [spec:303](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L303) | TC-GRD-01、TC-GRD-02 | TC-GRD-03、TC-GRD-05、TC-GRD-09 |
| AC6 | [spec:304](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L304) | TC-CLN-01 | TC-CLN-12 |
| AC7 | [spec:305](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L305) | TC-CLN-02 | TC-CLN-04、TC-CLN-11 |
| AC8 | [spec:306](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L306) | TC-CLN-05 | TC-CLN-18、TC-CLN-19、TC-MIG-14 |
| AC9 | [spec:307](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L307) | TC-CLN-06、TC-CLN-07、TC-CLN-08 | TC-CLN-15 |
| AC10 | [spec:308](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L308) | TC-MIG-01、TC-MIG-02 | TC-MIG-03、TC-MIG-14 |
| AC11 | [spec:309](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L309) | TC-MIG-04 | TC-MIG-05 |
| AC12 | [spec:310](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L310) | TC-REG-01、TC-GRD-08 | — |
| AC13 | [spec:311](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L311) | TC-RPT-01 | TC-RPT-02 |
| AC14 | [spec:312](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L312) | TC-SKL-01 | — |
| AC15 | [spec:313](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L313) | TC-CLN-16、TC-CLN-17 | — |

### 7.2 §5.5 状态机与 §5.6 失败面逐行映射

| 场景（spec 行） | 用例 |
|---|---|
| S0 无标记无目录 + `--yes`（209） | TC-CLN-03 |
| S0 无标记无目录 + dry-run（210） | TC-CLN-18 |
| S0 无标记有目录 + dry-run（211） | TC-CLN-19 |
| S0 无标记有目录 + `--yes`（212） | TC-CLN-04 |
| S1 hash 相同（213） | TC-CLN-01、TC-CLN-12 |
| S1 hash 不同 + dry-run（214） | TC-CLN-05 |
| S1 hash 不同 + `--yes`（215） | TC-CLN-02、TC-CLN-11 |
| 标记不可解析 / 字段不符（216） | TC-CLN-06、TC-CLN-07 |
| 规则文件缺失（217） | TC-CLN-08 |
| 同给 `--all`/`--model`（218） | TC-CLN-09、TC-CLN-10 |
| 清理中途失败，删除旧标记（219/230） | TC-CLN-13（代码审查项 / 验收债） |
| 先 `--if-rule-changed` 再 `--all`（231） | TC-CLN-14 |
| `evaluatedAt` 读取可选、写入必写（162/167） | TC-CLN-15、TC-CLN-02、TC-CLN-03 |
| 迁移不改 hash 状态（221） | TC-MIG-01、TC-MIG-03 |

### 7.3 §4.5 / §6.2–§6.5 边界逐行映射

| 场景（spec 行） | 用例 |
|---|---|
| 3 级报「当前 3 级」（125-126） | TC-GRD-02 |
| 目录模型不符（127） | TC-GRD-03 |
| 文件名不符，只比对不取值（128-129） | TC-GRD-05、TC-GRD-09 |
| 跨版本重复允许（111/131） | TC-GRD-04 |
| 只含文件 → 模型目录（251） | TC-MIG-06 |
| 含子目录 → 轮次目录（250） | TC-MIG-07 |
| 空目录不可分类（252） | TC-MIG-08 |
| 空轮次目录删空壳（252/282） | TC-MIG-09 |
| 轮次内名字不符 → 字段为准（255/285） | TC-MIG-12 |
| 白名单与 superseded 跳过（257/96） | TC-MIG-11 |
| 根层散 JSON 按字段/runId 反查，禁止回填（259-263） | TC-MIG-10、TC-MIG-01 |
| 计划不写盘（269） | TC-MIG-14 |
| 校验 / statusEvidence（270-273） | TC-MIG-02、TC-MIG-04 |
| 提交：复制→比对→删源→删空壳（271） | TC-MIG-01、TC-MIG-05、TC-MIG-09 |
| 冲突不同内容（280） | TC-MIG-04 |
| 冲突相同内容（281） | TC-MIG-05 |
| 未知根 JSON（283） | TC-MIG-10 |
| 迁移中断（286） | TC-MIG-15（代码审查项 / 验收债） |
| 幂等 no-op（290-291） | TC-MIG-03 |

### 7.4 分支统计

正 22 / 负 11 / 边界 21；负 + 边界 = 32 ≥ 正 22。

## 8 交付物自检（本席五条必答，逐行）

| # | 条目 | 判定 | 证据 |
|---|---|---|---|
| 1 | 交付物正文｜依据充分、来源多源 | hit | 依据锚来自 spec（`spec:N`）与 [rule-run.mjs:127](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L127)、[rule-exec.mjs:338](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L338)、[check-exec-submissions.mjs:66](file:///d:/Seed/retro-skills/scripts/check-exec-submissions.mjs#L66)、[rule-clean.mjs:74](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L74)、[rule-report.mjs:410](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L410)、[check-all.mjs:636](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L636)、[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)，共 ≥2 个不同文件 |
| 2 | 交付物证据｜结论行各带依据锚 | hit | 每条用例「覆盖」带 `spec:N`；§1 现状表每行带 `file:line`；§6 总表 54 行均有覆盖列 |
| 3 | 交付物正文｜术语有中文解释 | hit | §2 术语表 15 行，每行「中文解释」列非空 |
| 4 | 交付物正文｜无问题时显式写「全过、无问题」 | 全过、无问题 | §9.3 已确认 R-1…R-8 全部处置、无新增未决，显式写「全过、无问题」 |
| 5 | 交付物附录｜无问题时显式写「全过、无问题」 | 全过、无问题 | §9.3 逐条给 spec 行与对齐结果，末行「本轮新增未决：全过、无问题」 |

**禁止项自查**：未越界写入（只改本文件，未写 `progress.md` / `gate-record.md`，未改 `rules/`、`scripts/`、真数据）；证据栏无缺项；未代填他人签名（只署 senior-sdet）。

## 9 给开发的建议

### 9.1 M1–M5 与用例的对应（便于实现排期）

| 范围 | 用例 |
|---|---|
| M1 四个写入点 | TC-W1-01…TC-W1-06 |
| M2 读取/守卫/文件名 | TC-GRD-01…TC-GRD-09 |
| M3 rule hash 清空 | TC-CLN-01…TC-CLN-19 |
| M4 扁平迁移 | TC-MIG-01…TC-MIG-15 |
| M5 测试与 SKILL.md | TC-REG-01、TC-SKL-01 |

### 9.2 判定「本次不可机械验证」的用例

| 用例 | 原因 | 处置 |
|---|---|---|
| TC-CLN-13 | 修订后 spec §2 非目标 5 与 §9-A7 明确不提供故障注入钩子 | 转代码审查项（§8-R6），只登记验收债；不要求实现后门 |
| TC-MIG-15 | 同上（§6.4「迁移中断」明确不提供钩子） | 转代码审查项（§8-R6），只登记验收债 |

### 9.3 R-1…R-8 处置结果（全部已处置，无新增未决）

| 编号 | spec 处置（新版行号） | 本文件对齐 |
|---|---|---|
| R-1 失败标记语义 | [spec:219](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L219)、[spec:230](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L230)「退出 1 且删除旧标记」 | TC-CLN-13 预期同步为「退出 1、删除旧标记」 |
| R-2 `replay-slim` 保留语义 | [spec:193](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L193)「只含清单回退记录，不含 runId，不产生悬空引用」 | TC-CLN-16 覆盖说明已引用，断言不变 |
| R-3 只比对不取值 | [spec:129](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L129)「只用字段**生成期望值再比对**，不从文件名取任何值」 | TC-GRD-05 / TC-GRD-09 覆盖说明已引用 |
| R-4 禁止从文件名回填 | [spec:261](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L261)「缺任一字段报错退出 2，**不允许从文件名回填字段**」 | 本文件无「根层 submissions 缺字段」独立负例，按要求保持；由 TC-MIG-10 的「不猜归属」间接覆盖 |
| R-5 §3 忽略最后一列 | [spec:311](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L311)「题目表，其最后一列「证据」忽略」 | TC-RPT-01 判据与说明已引用该句 |
| R-6 按节切片 | [spec:312](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L312)「按两个节标题切片后做字符串断言」 | TC-SKL-01 已改为按 `## 评测顺序` / `## 资产与报告落点（项目提供）` 切片 |
| R-7 S0 dry-run 逐字串 | [spec:182](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L182)「`将写标记 <sha256>`」「`将清理 <n> 项；将写标记 <sha256>`」 | TC-CLN-18/19 判据已改为匹配逐字串（保留宽松兜底） |
| R-8 写入必带 `evaluatedAt` | [spec:167](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md#L167)「写入时四项必写」 | TC-CLN-02 / TC-CLN-03 判据已补 `evaluatedAt` 非空字符串断言，未新增用例 |

本轮新增未决：全过、无问题。

## 10 复跑命令（实现后逐条执行）

```bash
node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-clean.test.mjs scripts/check-exec-submissions.test.mjs scripts/rule-report.test.mjs
node scripts/check-exec-submissions.mjs
node scripts/rule-clean.mjs --rule demo --if-rule-changed --root tmp/tc-dry
node scripts/rule-clean.mjs --rule demo --if-rule-changed --yes --root tmp/tc-clean2
node scripts/rule-clean.mjs --rule demo --model M1 --yes --root tmp/tc-multi
node scripts/rule-clean.mjs --rule demo --all --yes --root tmp/tc-multi-all
node scripts/rule-run.mjs migrate --rule demo --root tmp/tc-mig1
node scripts/rule-run.mjs migrate --rule demo --yes --root tmp/tc-mig1
node scripts/rule-run.mjs migrate --rule demo --yes --root tmp/tc-mig1
npm run check
git status --porcelain
```
