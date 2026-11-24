# rule-eval 计时与守卫（elements 唯一 / clean 无标记不删 / 开始时间打点）测试用例

> 被测 spec：`docs/superpowers/specs/2026-11-23-rule-eval-timing-guards-design.md`（下称 design；锚点统一用稳定锚 **`design §章节名 + 条目标识`**，如「design §7 AC17」「design §4.2 run.json（目录名）」；不写行号，避免 spec 改动后漂移）。
> 编写者：senior-sdet（独立上下文）。编写日期：2026-11-23。
> **独立性声明**：spec 编写者是主 agent，本文件编写者为 senior-sdet，二者不是同一实例；本文件不继承 spec 作者的判断，未改 design、未改 `scripts/`、未改 `skills/`、未改真实数据。
> **写入范围声明**：本次只写本文件（与 design 同目录）；未写 `progress.md`、未写 `gate-record.md`、未改 `rules/`、未改 `scripts/`、未改 `skills/`、未改 `tools/docgen/models/rules/jsons/**`。
> 输出约定：命令默认在仓库根目录（`d:/Seed/retro-skills`）执行；破坏性步骤只落 `tmp/tc-tg*` 夹具（[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28) 行原文「`tmp/`」）。
> 本席按席卡不执行任何命令；下列命令是「实现后复跑」的判据，不是本轮已执行的事实。

## 0 存量数据保护声明（先读这里）

1. 真数据目录 `tools/docgen/models/rules/jsons/evidence-before-conclusion/` **只读不改**；所有写盘用例先 `cp -r` 到 `tmp/tc-tg*` 夹具，复制源逐字节不变（sha256 前后比对）。
2. 所有夹具根挂在 `tmp/` 下，受 [.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)（原文「`tmp/`」）覆盖；执行前后 `git status --porcelain` 不得因夹具多出条目。
3. 本文件写作时，design 描述的新能力（`--mode` 移除、`timing/`、`deviations.json`、`--init/--finish/--force`、`stability-prompt`、`--abandon`）尚未落地（依据见 §1）；用例是「实现后应满足」的契约，不是现状断言。
4. 本席不执行命令；判据全部写成可机械核对的退出码、stdout/stderr 子串（正则）、文件存在性、JSON 字段值。

## 1 当前实现基线（如实记录，断言以 design 为准）

| 事实 | 现状 | 依据锚（原文子串） |
|---|---|---|
| `exec-prompt` 默认仍是 `flags` | 默认值来自缺省 | [rule-exec.mjs:1044](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1044)「`const mode = flags.mode ?? 'flags'`」 |
| `flags` 分支存在且不注入格式规范 | 只打印 `wrap-answer` 用法 | [rule-exec.mjs:1056](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1056)「`if (mode === 'flags') {`」 |
| `elements` 分支已注入规范与指纹行 | 指纹行由 `formatSpecSha()` 派生 | [rule-exec.mjs:1085](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1085)「`format-spec-sha: ${formatSpecSha()}`」 |
| AC1 的指纹来源已存在 | `FORMAT_SPEC` 由 `format-spec.json` 的 `lines` 拼接派生；指纹 = 其 sha256 前 12 位 | [format-spec.json:6](file:///d:/Seed/retro-skills/tools/docgen/models/rules/evals/common/format-spec.json#L6)「`# 作答要素（每行 key: value；只写实质要素，排版层由脚本派生）：`」；[wrap-answer.mjs:40](file:///d:/Seed/retro-skills/scripts/wrap-answer.mjs#L40)「`return createHash('sha256').update(FORMAT_SPEC, 'utf8').digest('hex').slice(0, 12)`」 |
| 现状无 `deviations.json` 落点 | 偏差只打 stderr，未落盘 | [rule-exec.mjs:1130](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1130)「`判为编排偏差，不落提交账、不计 attempt`」（仅错误消息，无写盘） |
| `rule-cross` 无 timing、无 `--root` | 只解析 `--rule/--model/--file/--out` | [rule-cross.mjs:30](file:///d:/Seed/retro-skills/scripts/rule-cross.mjs#L30)「`if (a === '--rule') o.rule = rest[++i]`」至 [rule-cross.mjs:34](file:///d:/Seed/retro-skills/scripts/rule-cross.mjs#L34)「`else throw new Error(\`未知参数：${a}\`)`」 |
| 缺指纹时现已拒收（exit 1） | 缺行与不匹配都 exit 1 | [rule-exec.mjs:1130](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1130)「`要素文件缺 format-spec-sha 行（派发文本指纹未复制）：判为编排偏差，不落提交账、不计 attempt`」 |
| 缺时间时 `record` 静默写 0 | 无开始时间也不报错 | [rule-exec.mjs:1156](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1156)「`const durationMs = flags['started-at'] !== undefined \|\| flags['finished-at'] !== undefined`」＋[rule-exec.mjs:1158](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1158)「`: flags['duration-ms'] === undefined ? 0 : Number(flags['duration-ms'])`」 |
| `rule-run record` 同样缺省 0 | 理解度 | [rule-run.mjs:121](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L121)「`duration_ms: opts.durationMs ?? 0`」 |
| `clean --if-rule-changed` 无标记即清 | 有模型目录就删 | [rule-clean.mjs:161](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L161)「`const shouldClean = marker ? true : hasModelDirs(dataRoot)`」 |
| `clean --all` 连标记一起清 | 清空标记 | [rule-clean.mjs:257](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L257)「`add(join(dataRoot, 'rule-hash.json'), 'file', '清空标记')`」 |
| `clean` 无 `--force` 参数 | 未知参数直接 exit 2 | [rule-clean.mjs:45](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L45)「`else throw fail(2, \`未知参数：${a}\`)`」 |
| `report` 目录戳是「收尾时刻」 | `stamp()` 取当前时间 | [rule-report.mjs:485](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L485)「`export const reportDirFor = (root, rule) => join(root, 'docs', 'reports', 'evaluation', 'rule', \`${stamp()}-${rule}-four-dim\`)`」 |
| `report` 无 `--init/--finish` 参数 | 只解析 4 个旗标 | [rule-report.mjs:860](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L860)「`function parseArgs(argv) {`」至 [rule-report.mjs:870](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L870)「`}`」（仅 `--rule/--root/--out/--model`） |
| 报告 §5 是「token 成本与执行性能」 | 模板固定节 | [report-template.md:66](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L66)「`## 5 token 成本与执行性能`」 |
| 状态探针无标记时建议 clean（dry-run） | 模板不含 `--yes` | [rule-eval-state.mjs:286](file:///d:/Seed/retro-skills/scripts/lib/rule-eval-state.mjs#L286)「`if (!s.marker?.present) return { state: s.evidence?.any ? 'legacy-no-marker' : 'fresh', next: [clean] }`」 |
| `rule-questions prompt` 当前不看 run.json | 直接渲染 | [rule-questions.mjs:320](file:///d:/Seed/retro-skills/scripts/rule-questions.mjs#L320)「`if (args.sub === 'prompt') {`」 |
| SKILL 已写「预演→确认→`--yes`」 | 第 0 步 | [SKILL.md:49](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L49)「`rule-changed` / `legacy-no-marker` → 先 \`node "$CLEAN" --rule <id> --if-rule-changed\` 预演，确认后加 \`--yes\`」 |

## 2 术语表（中文解释）

| 术语 | 中文解释 | 出处 |
|---|---|---|
| 编排偏差 | 由编排方（AI）而非模型造成的错误，如派发件缺指纹、时间未打点 | design §3 编排偏差 |
| 开始时间戳 | 派发命令执行瞬间写入的 ISO 时间，按「键」存储 | design §3 开始时间戳 |
| 整轮 | 从 `rule-report --init` 到 `rule-report --finish` | design §3 整轮 |
| 分段 | 理解度 / 执行度 / 复述 / 稳定性四段的起止区间 | design §3 分段 |
| 单项 | 单题批次、单任务单执行者、单 run 单复述者、单任务单变体 | design §3 单项 |
| 安全默认 | 不满足前置条件时拒绝执行，而不是写一个占位值（如 0） | design §3 安全默认 |
| 派发件 | `exec-prompt` 渲染出的、交给执行者的派发文本 | design §2.1 exec-prompt |
| 要素文件 | 执行者按派发件只填实质要素、首行原样复制指纹的文件 | design §4.1 rule-exec record |
| format-spec-sha | 格式规范指纹短哈希（sha256 前 12 位）；要素文件首行与 timing 记录各存一份 | design §7 AC1 |
| 标记 | `rule-hash.json`，记录本轮评测时规则正文的 sha256 | design §4.2 rule-hash |
| `timing/<key>.json` | 单项开始时间落点；key 形如 `T01-E1` 或 `batch-1` | design §4.2 timing |
| previous 数组 | 同一键重复派发时保留的旧开始时间记录，最多 5 条 | design §4.2 timing（previous） |
| `deviations.json` | 编排偏差独立落点；只记偏差，不进模型分数 | design §4.2 deviations |
| `run.json` | 整轮记录：rule / model / specVersion / startedAt / finishedAt / durationMs / measure | design §4.2 run.json |
| wall-clock | 墙钟口径：用真实时间差计量，非估算 | design §4.2 run.json（measure） |
| 未完成 | 报告状态值之一：缺任一段时长/缺 `finishedAt` 时的标记，禁止输出 PASS | design §5.3 rule-report（生成）守卫 |
| PASS | 报告顶部状态值：四维齐备且无失败时的结论 | design §7 AC12 |
| `--abandon` | 把未完成 `run.json` 标记为 abandoned，不删除任何证据 | design §10 A3 |
| 幂等返回 | 已 ready/partial 且无未完成 `run.json` 时，`--init` 不重复建目录、不改状态 | design §5.1 ready / partial |
| 退出码 2 | 前置缺失或参数错误（编排偏差）：写 `deviations.json`、不写 submissions、不计 attempt | design §4.1 退出码语义（2） |
| 退出码 1（元素层/指纹） | 要素不合规：写 `deviations.json`、不落 submissions、不计 attempt | design §4.1 退出码语义（1） |
| 退出码 1（precheck） | 机检不过：写 rejected submission 并计 attempt（与元素层区分） | design §4.1 退出码语义（1） |
| 跨模型计时 | `rule-cross packet` 写 `execution/timing/cross-<model>.json`，`ingest` 读它算 `durationMs` | design §7 AC14 |
| 稳定性计时 | `stability-prompt` 写 `execution/timing/stability-<task>-<variant>.json`，`judge` 读取，缺任一变体 exit 2 | design §7 AC15 |
| timing 目录清空 | `--all` 删 `execution/timing/` 与 `understanding/timing/`；`--if-rule-changed` 不删 | design §7 AC16 |

## 3 SDET 席卡核对（逐项原文摘句）

| # | 条目 | 判定 | 原文摘句（均出自 design） |
|---|---|---|---|
| 1 | 输入空间核对 | hit | design §4.1 rule-exec record「`rule-exec record` \| `--rule`、`--task`、`--executor`、`--model`、`--elements` \| `--started-at`、`--finished-at`、`--duration-ms`、`--note` \| 0 accepted；1 拒收；2 参数/前置错误」；design §4.1 时间参数优先级「显式 `--started-at`+`--finished-at` > `--duration-ms` > 开始时间戳文件」 |
| 2 | 状态与转移核对 | hit | design §5.1 fresh「`fresh` \| 建目录、写 `run.json`、写标记 \| `ready`」；design §5.2 未打点 → 已打点「未打点 → 已打点 \| 派发命令 \| `timing/<key>.json`」 |
| 3 | 失败面核对 | hit | design §6 轮中格式规范变化「轮中格式规范变化 \| 派发时把 `format-spec-sha` 写入 `timing/<key>.json`；回收不一致时 exit 2，提示「重开本轮」」；design §6 `--force` 与 `--all` 同用「`--force` 与 `--all` 同用 \| exit 2（语义重复）」 |
| 4 | 判据来源核对 | hit | design §7 AC1「AC1：`exec-prompt` 不带 `--mode` 时，输出含 `format-spec-sha: <当前 formatSpecSha()>`，且该值与 `tools/docgen/models/rules/evals/common/format-spec.json` 的派生值一致」；design §7 AC12「AC12：报告缺执行度时长时，报告顶部状态不为 PASS，§5 该格为「未完成」」 |
| 5 | 确定性核对 | hit | design §7 AC4「`duration_ms` 为正数，且与「回收时刻 − startedAt」相差不超过 2 秒」；design §4.2 timing（previous）「同一键再次派发时覆盖并保留 `previous` 数组（最多 5 条）」 |
| 6 | 回归资产核对 | hit | design §2.2 非目标「不改模型答题与语义判定本身」；design §9 clean 语义变化「保留 `--all`；`--if-rule-changed` 输出「未删除」并把 `--force` 写进提示」 |
| 7 | 判别力核对 | hit | design §7 AC7「AC7：…产物数量不变，`rule-hash.json` 存在」与 design §7 AC8「AC8：…`--force` → 产物被清空」互为反例；design §7 AC9「AC9：…输出含「rule 未变」」 |
| 8 | 盲点雷达核对 | hit | design §10 A2「A2：报告目录名以开始时间的本地时区为准；跨时区不作兼容」；design §9 时钟回拨「时钟回拨 \| duration 为负 \| 启动时校验差值 > 0，否则 exit 2」 |
| 9 | 覆盖账核对 | hit | 本文件 §8：AC1–AC17 逐条映射、§5.1 四行、§5.2 四转移、§5.3 六守卫、§4.1 退出码语义三行 + 适用范围、§6 十失败面逐行映射，无空项 |
| 10 | 出题分支覆盖核对 | hit | 本文件 §6 总表 58 例（正 18 / 负 22 / 边界 17，另有 1 例正负混合；负+边界 39 ≥ 正 18），§8 覆盖账非空 |

## 4 夹具准备（§A）

命令按 bash（Git Bash / WSL）书写；PowerShell 把 `printf` 换成 `Set-Content -Encoding utf8NoBOM`。所有夹具都落 `tmp/tc-tg*`，不触达真数据。

### A.0 通用工具

```bash
sha()  { node -e "const c=require('crypto'),f=require('fs');process.stdout.write(c.createHash('sha256').update(f.readFileSync(process.argv[1])).digest('hex'))" "$1"; }
jq1()  { node -e "const j=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));const v=eval('j.'+process.argv[2]);process.stdout.write(String(v))" "$1" "$2"; }
countArtifacts() { # 数证据文件：understanding/runs + execution/{runs,submissions,replays} 下所有 .json
  node -e "const f=require('fs'),p=require('path');const R=p.join(process.argv[1],'tools/docgen/models/rules/jsons/evidence-before-conclusion');const bs=['understanding/runs','execution/runs','execution/submissions','execution/replays'];const w=d=>{if(!f.existsSync(d))return [];return f.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?w(p.join(d,e.name)):[p.join(d,e.name)])};let n=0;for(const b of bs)n+=w(p.join(R,b)).filter(x=>x.endsWith('.json')).length;process.stdout.write(String(n))" "$1"
}
fspec_sha() { # AC1：从 format-spec.json 的 lines 派生指纹（与 formatSpecSha() 同式：sha256 前 12 位）
  node -e "const c=require('crypto'),f=require('fs');const d=JSON.parse(f.readFileSync('tools/docgen/models/rules/evals/common/format-spec.json','utf8'));process.stdout.write(c.createHash('sha256').update(d.lines.join('\n'),'utf8').digest('hex').slice(0,12))"
}
devCount() { # 数 deviations.json 的 items 条数；文件不存在按 0
  node -e "const f=require('fs'),p=process.argv[1];if(!f.existsSync(p)){process.stdout.write('0')}else{const j=JSON.parse(f.readFileSync(p,'utf8'));process.stdout.write(String((j.items||[]).length))}" "$1/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/deviations.json"
}
```

### A.1 空夹具（无标记、无产物）

```bash
mkfixture() { # $1=目录
  local D="$1"; rm -rf "$D"; mkdir -p "$D/rules" "$D/tools/docgen/models/rules/jsons" "$D/.tc"
  cp rules/evidence-before-conclusion.md "$D/rules/evidence-before-conclusion.md"
  cp -r tools/docgen/models/rules/jsons/evidence-before-conclusion "$D/tools/docgen/models/rules/jsons/"
  local R="$D/tools/docgen/models/rules/jsons/evidence-before-conclusion"
  rm -f  "$R/rule-hash.json" "$R/understanding/manifest.json" "$R/execution/manifest.json" "$R/execution/round-meta.json"
  rm -rf "$R/understanding/runs" "$R/execution/runs" "$R/execution/submissions" "$R/execution/replays" \
         "$R/execution/timing" "$R/understanding/timing" "$R/execution/deviations.json"
}
```

### A.2 造产物（4 个文件，用于 clean / 报告用例）

```bash
mkartifacts() { # $1=夹具根
  local R="$1/tools/docgen/models/rules/jsons/evidence-before-conclusion"
  mkdir -p "$R/understanding/runs/M1" "$R/execution/runs/M1" "$R/execution/submissions/M1" "$R/execution/replays/M1"
  printf '{"runId":"C01-20261123-01","duration_ms":100}\n' > "$R/understanding/runs/M1/C01-20261123-01.json"
  printf '{"runId":"T01-20261123-01","duration_ms":200}\n' > "$R/execution/runs/M1/T01-20261123-01.json"
  printf '{"submissionId":"T01-E1-01","outcome":"accepted"}\n' > "$R/execution/submissions/M1/v14--T01-E1-01.json"
  printf '{"runId":"T01-20261123-01","replayerId":"R1"}\n' > "$R/execution/replays/M1/T01-20261123-01-R1.json"
}
```

### A.3 取任务/题号（不硬编码 id）

```bash
F=tmp/tc-tg
R="$F/tools/docgen/models/rules/jsons/evidence-before-conclusion"
TID=$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).tasks[0].id)" "$R/execution/tasks.json")
QID=$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).cases[0].id)" "$R/understanding/questions.json")
```

### A.4 要素文件（合法 / 缺指纹 / 旧指纹）

```bash
dispatch() { # $1=夹具根 $2=task $3=executor → 打印派发文本并写 timing
  node scripts/rule-exec.mjs exec-prompt --rule evidence-before-conclusion --task "$2" --executor "$3" --root "$1"
}
mk-elements() { # $1=输出文件 $2=夹具根 $3=task $4=executor [$5=强制指纹值]
  local SHAV="${5:-$(dispatch "$2" "$3" "$4" | sed -n 's/^format-spec-sha: //p')}"
  printf 'format-spec-sha: %s\n' "$SHAV" > "$1"
  printf 'anchor: rules/evidence-before-conclusion.md:12\napplicability: 仓库 retro-skills / 目录 rules\n' >> "$1"
  printf 'target: 验证计时守卫\nclaimSubject: 计时\nclaimValue: 开始时间\nhasNumbers: false\n' >> "$1"
  printf 'lookupHit: true\nuserAskedNotToLook: false\n' >> "$1"
}
# 缺指纹：sed -n '2,$p' 合法文件 > 缺指纹文件
# 旧指纹：mk-elements out "$F" "$TID" E1 0000000000000000
```

字段名以 `parseElements` 接受集为准；若实现改了要素键名，按实现调整本夹具，不改判据形态。

### A.5 无 `--root` 的脚本：整仓复制夹具

`rule-questions` 与 `rule-cross` 当前都不接受 `--root`（本次 Grep「`--root|args.root`」→ `No matches found`；[rule-cross.mjs:30](file:///d:/Seed/retro-skills/scripts/rule-cross.mjs#L30)–[rule-cross.mjs:34](file:///d:/Seed/retro-skills/scripts/rule-cross.mjs#L34) 只认 `--rule/--model/--file/--out`），要隔离写盘只能整仓复制：

```bash
mkrepo() { # $1=目标目录
  rm -rf "$1"; mkdir -p "$1"
  cp -r scripts rules skills tools package.json "$1"/
}
# 用法：mkrepo tmp/tc-tg-repo-qu1
#       ( cd tmp/tc-tg-repo-qu1 && node scripts/rule-questions.mjs prompt --rule evidence-before-conclusion )
#       ( cd tmp/tc-tg-repo-xc1 && node scripts/rule-cross.mjs packet --rule evidence-before-conclusion --model M2 --out tmp/p.md )
```

若实现给这两个脚本补了 `--root`，改用 §A.1 夹具即可，判据不变（登记为建议 B13）。

### A.6 「四维齐备」夹具生成器（`--finish` 成功路径用）

`--finish` 要求「三轮判定完成」，`§A.2` 的 4 个文件不够。直接复用同仓另一份 testcase 提供的生成器：

```bash
# 生成器源码见 docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design-testcase.md §A.2（tmp/tc-mkevidence.mjs）
# 先按该节把脚本落到 tmp/，再对夹具根调用：
mkfull() { # $1=夹具根
  node tmp/tc-mkevidence.mjs "$1" evidence-before-conclusion M1 pass
}
```

该生成器写 `understanding/manifest.json`、`execution/manifest.json` 与 3+3 份 run。若实现改了两份 manifest 的最小字段，按实现调整生成器，**不改判据形态**。未落地前，`--finish` 成功类用例（TC-RD-01、TC-RD-02）的「success」分支登记为验收债。

### A.7 稳定性与跨模型夹具

```bash
# 稳定性（AC15）：变体文本 + 三次 stability-prompt；路径 = execution/timing/stability-<task>-<variant>.json
mkvariants() { for v in v1 v2 v3; do printf '问法变体 %s：请给出结论与出处。\n' "$v" > "tmp/variant-$v.txt"; done; }

# 跨模型（AC14）：question.md 必须先存在（rule-questions prompt 的产物）
# packet 路径 = execution/timing/cross-<model>.json；ingest 从该文件算 durationMs
# 若 rule-cross 已补 --root，则替换为 node scripts/rule-cross.mjs packet --rule ... --model M2 --root "$F"
```

### A.8 共享前置：预置活动轮（`execution/eval-run.json`）

新守卫要求 `exec-prompt` / `record` / `replay-input` / `replay` 必须发生在「已开工的活动轮」内；§A.1 空夹具默认没有 `eval-run.json`，这些命令会先被「本轮未开工」拦截，测不到本用例要测的分支。凡涉及上述命令的用例，先在夹具根执行：

```bash
mkactive() { # $1=夹具根；$2=specVersion（缺省取 execution/tasks.json 的 version）
  local R="$1/tools/docgen/models/rules/jsons/evidence-before-conclusion"
  local V="${2:-$(node -e "process.stdout.write(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).version)" "$R/execution/tasks.json")}"
  mkdir -p "$R/execution"
  printf '{\n  "reportDir": "docs/reports/evaluation/rule/20261123203000-evidence-before-conclusion-four-dim",\n  "startedAt": "2026-11-23T12:30:00.000Z",\n  "specVersion": "%s",\n  "finishedAt": null,\n  "abandoned": false\n}\n' "$V" > "$R/execution/eval-run.json"
}
# 用法：mkfixture tmp/tc-tg-ex1 && mkactive tmp/tc-tg-ex1
```

只写活动轮指针，不建 timing、不写 run.json、不动证据；专门测「未开工」的 TC-QU-01/03/04 不执行本前置。

## 5 用例正文

### 5.1 派发形态唯一：elements（TC-EX）

> 本节覆盖 design §7 AC1–AC2 与 design §4.1 exec-prompt。

#### TC-EX-01（正）AC1：无 `--mode` 时指纹值 = `format-spec.json` 派生值，并写开始时间
- **覆盖**：AC1（design §7 AC1）；§5.2「未打点 → 已打点」（design §5.2 未打点 → 已打点）；现状默认 `flags`（[rule-exec.mjs:1044](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1044)）；指纹派生式（[wrap-answer.mjs:40](file:///d:/Seed/retro-skills/scripts/wrap-answer.mjs#L40)）。
- **前置**：§A.1 的 `tmp/tc-tg-ex1`（§A.8 `mkactive` 预置活动轮）；`TID` 由 §A.3 取得；`EXPECT=$(fspec_sha)`（§A.0）。
- **步骤**：`node scripts/rule-exec.mjs exec-prompt --rule evidence-before-conclusion --task "$TID" --executor E1 --root tmp/tc-tg-ex1 > tmp/tc-tg-ex1/.tc/p.txt 2> tmp/tc-tg-ex1/.tc/p.err`；记录退出码；`ACTUAL=$(sed -n 's/^format-spec-sha: //p' p.txt | tr -d '\r')`；读 `execution/timing/<TID>-E1.json`。
- **预期**：退出 0；stdout 恰有一行 `format-spec-sha: <12 位十六进制>`；`ACTUAL===EXPECT`；stdout 逐行包含 `format-spec.json` 的 `lines`（即 FORMAT_SPEC 全文）；stderr 为空；timing 文件存在且 `key==="<TID>-E1"`、`startedAt` 可被 `Date.parse` 解析、`meta.task/meta.executor` 与入参一致。
- **判据**：`st===0` 且 `grep -Ec '^format-spec-sha: ' p.txt` 输出 1 且 `[ "$ACTUAL" = "$EXPECT" ]` 且 `grep -q '^# 作答要素' p.txt`（FORMAT_SPEC 首行）且 `[ ! -s p.err ]` 且 `existsSync(timing)` 且 `jq1 timing key === '"$TID-E1"'` 且 `Number.isFinite(Date.parse(startedAt))`。

#### TC-EX-02（负）AC2：`--mode flags` 退出 2，stderr 含「flags 派发模式已移除」
- **覆盖**：AC2（design §7 AC2）；G1（design §1.2 G1）；现状仍有 flags 分支（[rule-exec.mjs:1056](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1056)）。
- **前置**：§A.1 的 `tmp/tc-tg-ex2`（§A.8 `mkactive` 预置活动轮）。
- **步骤**：`node scripts/rule-exec.mjs exec-prompt --rule evidence-before-conclusion --task "$TID" --executor E1 --mode flags --root tmp/tc-tg-ex2 > out.txt 2> err.txt`。
- **预期**：退出 2；stderr 含子串「flags 派发模式已移除」；stdout 不含 `format-spec-sha:`；不写 timing。
- **判据**：`st===2` 且 `grep -q 'flags 派发模式已移除' err.txt` 且 `!grep -q 'format-spec-sha:' out.txt` 且 `!existsSync(timing)`。

#### TC-EX-03（边界）显式 `--mode elements` 与缺省 `--mode` 输出等价
- **覆盖**：G1「只有 elements 一种形态」（design §1.2 G1）；契约表（design §4.1 exec-prompt）。
- **前置**：`tmp/tc-tg-ex3a`、`tmp/tc-tg-ex3b` 两份同样的 §A.1 夹具，并各按 §A.8 `mkactive` 预置活动轮。
- **步骤**：A 跑不带 `--mode`；B 跑 `--mode elements`；两份 stdout 用 `sed 's/tmp\/tc-tg-ex3[ab]/<F>/g'` 归一化后比 sha。
- **预期**：两次均退出 0；归一化后 stdout 逐字节相同；两个 timing 的 `startedAt` 各自可解析（允许不同）。
- **判据**：`stA===0 && stB===0 && shaNormA===shaNormB`。

#### TC-EX-04（负）`--mode` 取非法值 → 退出 2
- **覆盖**：入参空间（design §4.1 exec-prompt）；现状校验式（[rule-exec.mjs:1045](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1045)）。
- **前置**：§A.1 的 `tmp/tc-tg-ex4`（§A.8 `mkactive` 预置活动轮）。
- **步骤**：`--mode both` 跑一次；`--mode ''` 跑一次。
- **预期**：两次退出 2；不写 timing。
- **判据**：两次 `st===2` 且 `!existsSync(timing)`。

#### TC-EX-05（正）`--out` 落盘内容与 stdout 一致，且同样写开始时间
- **覆盖**：契约可选 `--out`（design §4.1 exec-prompt）；现有 `--out` 分支（[rule-exec.mjs:1095](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1095)）。
- **前置**：§A.1 的 `tmp/tc-tg-ex5`（§A.8 `mkactive` 预置活动轮）。
- **步骤**：`--out tmp/tc-tg-ex5/.tc/prompt.md` 跑一次；再不带 `--out` 跑一次（覆盖 timing）。
- **预期**：两次退出 0；落盘文件与不带 `--out` 的 stdout 归一化后相同；timing 文件存在且 `previous` 长度 1（第二次覆盖）。
- **判据**：`st===0` 且 `shaNorm(file)===shaNorm(stdout)` 且 `jq1 timing 'previous.length' === '1'`。

#### TC-EX-06（负）缺必填 `--task` → 退出 2，且不写 timing
- **覆盖**：契约必填（design §4.1 exec-prompt）；现有 `need()`（[rule-exec.mjs:1043](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1043)）。
- **前置**：§A.1 的 `tmp/tc-tg-ex6`（§A.8 `mkactive` 预置活动轮）。
- **步骤**：`exec-prompt --rule evidence-before-conclusion --executor E1`（不给 `--task`）。
- **预期**：退出 2；stderr 指名缺 `--task`；timing 目录不存在或无新增文件。
- **判据**：`st===2` 且 `/--task/.test(stderr)` 且 `[ ! -d "$R/execution/timing" ] || [ -z "$(ls -A "$R/execution/timing")" ]`。

### 5.2 计时、时长与拒收留痕（TC-TM）

#### TC-TM-01（正）AC4：派发后立即交要素 → accepted，`duration_ms` 为正且与墙钟差 ≤ 2 秒
- **覆盖**：AC4（design §7 AC4）；§5.2「已打点 → 已回收」（design §5.2 已打点 → 已回收）；退出码 0 = accepted（design §4.1 退出码语义（0））。
- **前置**：§A.1 的 `tmp/tc-tg-tm1`（§A.8 `mkactive` 预置活动轮）；先按 §A.4 派发并生成合法要素文件 `el.txt`。
- **步骤**：`node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task "$TID" --executor E1 --model M1 --elements el.txt --root tmp/tc-tg-tm1`；命令返回后立即 `NOW=$(date -u +%Y-%m-%dT%H:%M:%S.000Z)`；读新 run 的 `startedAt` 与 `duration_ms`。
- **预期**：退出 0 且 stdout 含 `accepted`；`duration_ms` 为正整数；`|duration_ms − (Date.parse(NOW) − Date.parse(startedAt))| ≤ 2000`。
- **判据**：`st===0` 且 `/accepted/.test(stdout)` 且 `duration_ms>0` 且 `Math.abs(duration_ms-(Date.parse(NOW)-Date.parse(startedAt)))<=2000`。

#### TC-TM-02（负）AC3：未派发直接 `record --elements` → 退出 2、submissions 无新增、deviations +1、attempt 不变
- **覆盖**：AC3（design §7 AC3）；§5.3 `record` 守卫（design §5.3 record 守卫）；退出码 2 的落账（design §4.1 退出码语义（2））；G5（design §1.2 G5）。
- **前置**：§A.1 的 `tmp/tc-tg-tm2`（**不派发**；§A.8 `mkactive` 预置活动轮）；用 §A.4 的 `--out` 分支生成一份**指纹正确**的要素文件（指纹取自 `dispatch` 的 stdout 但不落 timing：先 `--out` 到临时目录再删 `execution/timing/`）。
- **步骤**：记 `n0=$(countArtifacts)`、`d0=$(devCount)`、`att0=manifest 内 attempts`；跑 `record --elements`；再记 `n1`、`d1`、`att1`。
- **预期**：退出 2；stderr 给出重新派发的完整命令（含 `exec-prompt --rule ... --task ... --executor E1`）；`n1===n0`；`d1===d0+1`；`att1===att0`；新增条 `kind` 与「缺开始时间」相关、`next` 字段非空。
- **判据**：`st===2` 且 `/exec-prompt --rule evidence-before-conclusion --task \S+ --executor E1/.test(stderr)` 且 `n1===n0` 且 `d1===d0+1` 且 `att1===att0` 且 `typeof items[d1-1].next==='string' && items[d1-1].next.length>0`。

#### TC-TM-03（负）开始时间在未来 → 退出 2，不落模型账，deviations +1
- **覆盖**：§6「开始时间在未来 / 差值 ≤ 0」（design §6 开始时间在未来 / 差值 ≤ 0）；时钟回拨风险（design §9 时钟回拨）；退出码 2 的落账（design §4.1 退出码语义（2））。
- **前置**：`tmp/tc-tg-tm3`（§A.8 `mkactive` 预置活动轮）；已派发（timing 合法）；合法要素文件；记 `n0`、`d0`、`att0`。
- **步骤**：`record --elements ... --started-at 2099-01-01T00:00:00.000Z`；再记 `n1`、`d1`、`att1`。
- **预期**：退出 2；`n1===n0`；`d1===d0+1`；`att1===att0`；两份 manifest 字节不变（sha 相等）。
- **判据**：`st===2` 且 `n1===n0` 且 `d1===d0+1` 且 `att1===att0` 且 `manifest sha 前后相等`。

#### TC-TM-04（负）`--started-at` 晚于 / 等于 `--finished-at`（差 ≤ 0）→ 退出 2
- **覆盖**：§6 同条（design §6 开始时间在未来 / 差值 ≤ 0）；现有判据 `finished ≥ started`（[rule-exec.mjs:1109](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1109)）；退出码 2 的落账（design §4.1 退出码语义（2））。
- **前置**：`tmp/tc-tg-tm4`（§A.8 `mkactive` 预置活动轮）；合法要素文件；记 `n0`、`d0`。
- **步骤**：`--started-at 2026-11-23T00:00:10.000Z --finished-at 2026-11-23T00:00:10.000Z`；再跑一次 `--started-at ...10Z --finished-at ...05Z`；各记 `d1`。
- **预期**：两次都退出 2；`countArtifacts` 不变；两次各使 `deviations` +1（共 +2）。
- **判据**：两次 `st===2` 且 `n1===n0` 且 `d2===d0+2`。

#### TC-TM-05（边界）时间参数优先级：显式 pair > `--duration-ms` > timing 文件；三者皆无 → 退出 2
- **覆盖**：§4.1「时间参数优先级」（design §4.1 时间参数优先级）。
- **前置**：`tmp/tc-tg-tm5`（§A.8 `mkactive` 预置活动轮）；已派发（timing.startedAt = 现在）；合法要素文件；记 `d0`。
- **步骤**：① `--started-at 2026-11-23T00:00:00.000Z --finished-at 2026-11-23T00:00:30.000Z`；② 不带 pair，`--duration-ms 1234`；③ 两者都不带（timing 在）；④ 删掉 timing 后两者都不带。
- **预期**：① `duration_ms===30000`；② `duration_ms===1234`；③ `duration_ms` 与「现在 − timing.startedAt」差 ≤ 2 秒；④ 退出 2（三类记录一律 exit 2）；①②③ 均 exit 0。
- **判据**：三个 run 的 `duration_ms` 分别命中上述三条；`st1===st2===st3===0`；`st4===2` 且 `devCount===d0+1`。

#### TC-TM-06（边界）同一键重复派发：覆盖主记录，`previous` 最多 5 条
- **覆盖**：§6「同一键重复派发」（design §6 同一键重复派发）；schema（design §4.2 timing（previous））。
- **前置**：`tmp/tc-tg-tm6`（§A.8 `mkactive` 预置活动轮）。
- **步骤**：同一 `<TID>-E1` 连续派发 7 次（每次间隔 1 秒）；读 timing。
- **预期**：`startedAt` 等于第 7 次的时间；`previous.length===5`；`previous` 内每条的 `startedAt` 均早于主 `startedAt`。
- **判据**：`previous.length===5` 且 `previous.every(p=>Date.parse(p.startedAt)<=Date.parse(startedAt))` 且 `startedAt===第 7 次派发后读到的值`。

#### TC-TM-07（负）轮中格式规范变化：回收时 exit 2，提示「重开本轮」，偏离 +1
- **覆盖**：§6「轮中格式规范变化」（design §6 轮中格式规范变化）；风险缓解「派发时冻结 hash」（design §9 轮中规则/规范变化）；退出码 2 的落账（design §4.1 退出码语义（2））。
- **前置**：`tmp/tc-tg-tm7`（§A.8 `mkactive` 预置活动轮）；已派发；把 timing 内 `formatSpecSha` 改成 `deadbeefdeadbeef`（模拟派发时冻结的旧规范）；要素文件仍带当前正确指纹；记 `n0`、`d0`。
- **步骤**：跑 `record --elements`；再记 `n1`、`d1`。
- **预期**：退出 2；stderr 含「重开本轮」；submissions 无新增；`deviations` +1；**不**按逐条拒收落 per-item 偏差（`kind` 不是 `missing-format-spec-sha`）。
- **判据**：`st===2` 且 `/重开本轮/.test(stderr)` 且 `n1===n0` 且 `d1===d0+1` 且 `!/missing-format-spec-sha/.test(deviations)`。

#### TC-TM-08（正/负）复述开始时间：`replay-input` 写打点；`replay` 缺时间 → 退出 2
- **覆盖**：§5.3 `replay` 守卫（design §5.3 replay 守卫）；§2.1 复述开始时间（design §2.1 replay-input）；退出码 2 的落账（design §4.1 退出码语义（2））。
- **前置**：`tmp/tc-tg-tm8`（§A.8 `mkactive` 预置活动轮）；先有一份 accepted run（用 TC-TM-01 的产物）；记 `d0`。
- **步骤**：① `replay-input --rule ... --run <RUNID> --root ...`；② `replay --rule ... --task ... --run <RUNID> --replayer R1 --items-file it.json --root ...`（`it.json` 用 `replay-input` 产物或空对象）；③ 删掉复述打点后再跑一次 `replay`；④ 恢复打点后再跑一次。
- **预期**：① 退出 0 且出现复述打点（key 含 `<RUNID>` 与 `R1`）；② 退出 0；③ 退出 2 且提示重新派发，`deviations` +1；④ 退出 0（覆盖已有复述则允许 ≥2）。
- **判据**：`st1===0` 且 `existsSync(replayTiming)`；`st2===0`；`st3===2` 且 `/exec-prompt|replay-input/.test(stderr)` 且 `devCount===d0+1`；`st4===0`。

#### TC-TM-09（正）AC15：`stability-prompt` 写 `stability-<task>-<variant>.json`；`judge` 读到 3 个变体时长
- **覆盖**：AC15（design §7 AC15）；§2.1 新增子命令（design §2.1 stability-prompt）；§5.2「已回收 → 已判定」（design §5.2 已回收 → 已判定）。
- **前置**：`tmp/tc-tg-tm9`（§A.8 `mkactive` 预置活动轮）；有 accepted run 与复述；`mkvariants`（§A.7）生成 v1/v2/v3。
- **步骤**：对 v1/v2/v3 各跑一次 `stability-prompt --rule ... --task "$TID" --variant <v> --variant-text-file tmp/variant-<v>.txt --root ...`；逐个读 `execution/timing/stability-<TID>-<v>.json`；再 `judge --rule ... --task "$TID" --root ...`。
- **预期**：三次 `stability-prompt` 均退出 0；三个 timing 文件均存在、`key==='stability-<TID>-<v>'`、`startedAt` 可解析；`judge` 退出 0；manifest 内该任务 3 个变体各有正数时长。
- **判据**：`st1===st2===st3===0` 且 三个 timing 存在且 `keys` 匹配 `/^stability-<TID>-(v1|v2|v3)$/` 且 `judgeSt===0` 且 `manifest.tasks[TID].models.M1.stability` 的三个变体时长 `>0`。

#### TC-TM-10（边界）timing 文件不可解析 → 退出 2，不静默当 0
- **覆盖**：安全默认（design §3 安全默认）；G3「缺失即拒收，不再静默写 0」（design §1.2 G3）；退出码 2 的落账（design §4.1 退出码语义（2））。
- **前置**：`tmp/tc-tg-tm10`（§A.8 `mkactive` 预置活动轮）；已派发；`printf '{bad\n' > execution/timing/<TID>-E1.json`；记 `n0`、`d0`、`att0`。
- **步骤**：跑 `record --elements`（合法要素文件）；再记 `n1`、`d1`、`att1`。
- **预期**：退出 2；stderr 指明 timing 不可解析；`n1===n0`；`d1===d0+1`；`att1===att0`。
- **判据**：`st===2` 且 `/timing|解析/.test(stderr)` 且 `n1===n0` 且 `d1===d0+1` 且 `att1===att0`。

#### TC-TM-11（负）派发件缺指纹 → 退出 1（元素层）、写 deviations、不写 submissions、不计 attempt
- **覆盖**：§6「派发件缺指纹」（design §6 派发件缺指纹）；退出码 1 的元素层分支（design §4.1 退出码语义（1））；现有 exit 1 拒收（[rule-exec.mjs:1130](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1130)）；G5（design §1.2 G5）。
- **前置**：`tmp/tc-tg-tm11`（§A.8 `mkactive` 预置活动轮）；已派发（timing 合法）；要素文件删掉首行指纹行；记 `n0`、`d0`、`att0=manifest 内 attempts`。
- **步骤**：跑 `record --elements`；再记 `n1`、`d1`、`att1`。
- **预期**：退出 1（不是 2）；stderr 含「编排偏差」；`n1===n0`；`d1===d0+1`；`att1===att0`。
- **判据**：`st===1` 且 `/编排偏差/.test(stderr)` 且 `n1===n0` 且 `d1===d0+1` 且 `att1===att0`。

#### TC-TM-12（边界）AC17：锚行号越界 → 退出 1（precheck）、写 rejected submission、计 attempt
- **覆盖**：AC17（design §7 AC17）；§6「锚行号越界或指向不存在」（design §6 锚行号越界或指向不存在）；退出码 1 的 precheck 分支（design §4.1 退出码语义（1））；现有 rejected 路径（[rule-exec.mjs:1173](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1173)）。
- **前置**：`tmp/tc-tg-tm12`（§A.8 `mkactive` 预置活动轮）；已派发（timing 合法）；构造一份**指纹正确、要素可解析**但 `anchor` 行号越界的要素文件（`anchor: rules/evidence-before-conclusion.md:99999`）；记 `n0`、`d0`、`att0=manifest 内 attempts`。
- **步骤**：跑 `record --elements`；再记 `n1`、`d1`、`att1`，并读新增 submission 的 `outcome`/`attempt`。
- **预期**：退出 1；`n1===n0+1`（写一份 submission）；新增 `outcome==='rejected'`；`att1===att0+1`；`deviations` **不**新增（precheck 与元素层落账不同）。
- **判据**：`st===1` 且 `n1===n0+1` 且 `newSubmission.outcome==='rejected'` 且 `att1===att0+1` 且 `d1===d0`。
- **备注**：B17 已在本轮 spec 冻结（§6 明示归 precheck），原双分支判据删除。

#### TC-TM-13（负）AC15：`judge` 发现缺任一稳定性变体时长 → 退出 2
- **覆盖**：AC15（design §7 AC15）；§5.2「已回收 → 已判定」（design §5.2 已回收 → 已判定）。
- **前置**：TC-TM-09 完成后，删掉 `execution/timing/stability-<TID>-v2.json`；记 `att0`（manifest 判定态）。
- **步骤**：再跑 `judge --rule ... --task "$TID" --root ...`。
- **预期**：退出 2；stderr 指明缺 v2 的稳定性时长；manifest 内该任务的判定不因缺时长而写成 pass（`status` 不为 `pass` 或未更新）。
- **判据**：`st===2` 且 `/v2|stability|稳定性/.test(stderr)` 且 `manifest.tasks[TID].models.M1.status!=='pass'`。

#### TC-TM-14（边界）`timing/` 不进评分：有无打点不影响判定计数
- **覆盖**：A6（design §10 A6）；证据桶定义不含 timing（[rule-clean.mjs:75](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L75)）。
- **前置**：`tmp/tc-tg-tm14` = 保留真实 `runs/submissions/replays` 的副本（只 `rm -f` 两份 manifest 与 `round-meta.json`，不删证据）；`TID`、`QID` 由 §A.3 取得。
- **步骤**：① 跑 `rule-run status --rule ... --root ...` 与 `rule-exec status --rule ... --root ...` 记 `pass/fail` 计数；② 写入 `execution/timing/<TID>-E1.json`、`understanding/timing/batch-1.json`；③ 重跑两条 status。
- **预期**：两次计数完全相同；两次退出码相同。
- **判据**：`c1===c2`（逐字段比较 `statusCounts`）且 `st1===st2`。

### 5.3 clean：无标记不删 / `--force` 才删（TC-CL）

#### TC-CL-01（正）AC7：无标记 + 有产物 → `--yes` 退出 0，产物数量不变，标记存在
- **覆盖**：AC7（design §7 AC7）；G2（design §1.2 G2）；现状会删（[rule-clean.mjs:161](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L161)）。
- **前置**：`tmp/tc-tg-cl1` = §A.1 + §A.2（`countArtifacts===4`）；无 `rule-hash.json`。
- **步骤**：`node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed --yes --root tmp/tc-tg-cl1`。
- **预期**：退出 0；`countArtifacts===4`；`rule-hash.json` 存在且 `sha256` 为 64 位小写十六进制；stdout 含「未删除」或等价提示并点出 `--force`。
- **判据**：`st===0` 且 `n===4` 且 `existsSync(rule-hash.json)` 且 `/^[0-9a-f]{64}$/.test(sha256)` 且 `/--force/.test(stdout)`。

#### TC-CL-02（正）AC8：同样场景加 `--force` → 产物被清空
- **覆盖**：AC8（design §7 AC8）；清空只走显式动作（design §1.2 G2）。
- **前置**：`tmp/tc-tg-cl2` = §A.1 + §A.2（`n0===4`）；无标记。
- **步骤**：`... --if-rule-changed --yes --force --root tmp/tc-tg-cl2`。
- **预期**：退出 0；`countArtifacts===0`；四个证据目录不存在或为空；`rule-hash.json` 写入。
- **判据**：`st===0` 且 `n1===0` 且 `existsSync(rule-hash.json)`。

#### TC-CL-03（正）AC9：`--init` 写标记后收尾 clean → 输出含「rule 未变」，产物不变
- **覆盖**：AC9（design §7 AC9）；现有早退分支（[rule-clean.mjs:156](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L156)）。
- **前置**：`tmp/tc-tg-cl3` = §A.1 + §A.2；先跑 `rule-report --init --rule ... --model M1 --root tmp/tc-tg-cl3` 写标记；记 `n0`。
- **步骤**：`rule-clean --if-rule-changed --yes --root tmp/tc-tg-cl3`。
- **预期**：退出 0；stdout 含「rule 未变」；`n1===n0`。
- **判据**：`st===0` 且 `/rule 未变/.test(stdout)` 且 `n1===n0`。

#### TC-CL-04（负）`--force` 与 `--all` 同用 → 退出 2（语义重复）
- **覆盖**：§6「`--force` 与 `--all` 同用」（design §6 `--force` 与 `--all` 同用）；现有互斥校验（[rule-clean.mjs:48](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L48)）。
- **前置**：`tmp/tc-tg-cl4` = §A.1 + §A.2。
- **步骤**：`--if-rule-changed --yes --force --all` 跑一次；`--all --yes --force --model M1` 跑一次。
- **预期**：两次退出 2；`countArtifacts` 不变。
- **判据**：两次 `st===2` 且 `n1===n0`。

#### TC-CL-05（边界）无标记 + 无产物 → 只登记标记，删除 0 项
- **覆盖**：§5.3 `rule-clean` 行（design §5.3 rule-clean 守卫）；现状分支（[rule-clean.mjs:161](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L161)）。
- **前置**：`tmp/tc-tg-cl5` = §A.1（无产物、无标记）。
- **步骤**：`--if-rule-changed --yes` 跑一次。
- **预期**：退出 0；`rule-hash.json` 存在；stdout 删除项数为 0 或提示「将写标记」。
- **判据**：`st===0` 且 `existsSync(rule-hash.json)` 且 `countArtifacts===0`。

#### TC-CL-06（边界）有标记且 hash 不同（rule-changed）→ 清派生与模型产物并更新标记
- **覆盖**：§5.1 `rule-changed` 行（design §5.1 rule-changed）；现状注释「S1 即使没有模型目录也清派生」（[rule-clean.mjs:159](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L159)）。
- **前置**：`tmp/tc-tg-cl6` = §A.1 + §A.2 + 一份旧 hash 标记；向规则正文追加一行。
- **步骤**：`--if-rule-changed --yes`；读标记 sha 与新规则正文 sha。
- **预期**：退出 0；产物被清；标记 `sha256` 等于新正文 sha256；标记 `rule` 字段与入参一致。
- **判据**：`st===0` 且 `countArtifacts===0` 且 `marker.sha256===sha(rules/evidence-before-conclusion.md)` 且 `marker.rule==='evidence-before-conclusion'`。

#### TC-CL-07（负）标记 `rule` 与入参不一致 → 退出 2
- **覆盖**：契约退出码 2（design §4.1 rule-clean）；现状校验（[rule-clean.mjs:101](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L101)）。
- **前置**：`tmp/tc-tg-cl7` = §A.1 + 标记内 `rule` 写成 `other-rule`。
- **步骤**：`--if-rule-changed --yes`。
- **预期**：退出 2；stderr 指出标记 rule 不一致；不删产物。
- **判据**：`st===2` 且 `/rule=|不一致/.test(stderr)` 且 `n1===n0`。

#### TC-CL-08（边界）dry-run（无 `--yes`）不删任何文件，并把 `--force` 写进提示
- **覆盖**：风险缓解（design §9 clean 语义变化）；现状 dry-run 分支（[rule-clean.mjs:163](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L163)）。
- **前置**：`tmp/tc-tg-cl8` = §A.1 + §A.2（`n0===4`）；无标记。
- **步骤**：`--if-rule-changed`（不带 `--yes`）。
- **预期**：退出 0；`n1===n0`；`rule-hash.json` **不**写；stdout 含 `--force` 与 `--yes` 提示。
- **判据**：`st===0` 且 `n1===n0` 且 `!existsSync(rule-hash.json)` 且 `/--force/.test(stdout)` 且 `/--yes/.test(stdout)`。

#### TC-CL-09（正）AC16：`--all` 删除 `execution/timing/` 与 `understanding/timing/`
- **覆盖**：AC16（design §7 AC16）；G2（design §1.2 G2）；计时文件堆积风险缓解（design §9 计时文件堆积）。
- **前置**：`tmp/tc-tg-cl9` = §A.1 + §A.2；再手工创建 `execution/timing/<TID>-E1.json` 与 `understanding/timing/batch-1.json`（各写一份合法 timing）；断言两个目录存在。
- **步骤**：`node scripts/rule-clean.mjs --rule evidence-before-conclusion --all --yes --root tmp/tc-tg-cl9`。
- **预期**：退出 0；`execution/timing/` 与 `understanding/timing/` 均不存在（或其内 0 个文件）；`countArtifacts===0`；`rule-hash.json` 也不存在（`--all` 清标记）。
- **判据**：`st===0` 且 `!existsSync(execTiming)` 且 `!existsSync(undTiming)` 且 `countArtifacts===0` 且 `!existsSync(rule-hash.json)`。

#### TC-CL-10（正）AC16：`--if-rule-changed` 不删 timing 目录
- **覆盖**：AC16 后半（design §7 AC16）；AC7（design §7 AC7）。
- **前置**：`tmp/tc-tg-cl10` = §A.1 + §A.2 + 两份 timing（同 TC-CL-09）；**无标记**；记两份 timing 的 sha。
- **步骤**：`node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed --yes --root tmp/tc-tg-cl10`。
- **预期**：退出 0；两个 timing 文件仍存在且 sha 不变；`countArtifacts===4`；`rule-hash.json` 写入。
- **判据**：`st===0` 且 `existsSync(execTiming)` 且 `existsSync(undTiming)` 且 `shaExec===shaExec0 && shaUnd===shaUnd0` 且 `n1===4` 且 `existsSync(rule-hash.json)`。
- **备注**：`--force`（AC8 路径）是否连带删 timing，design 未定；本用例只测非 `--force` 路径，并把该边界登记为建议 B15。

### 5.4 轮次开局、收尾与报告（TC-RD）

#### TC-RD-01（正）AC5：`--init` 目录名与 `startedAt` 本地时间一致；`--finish` 后 `finishedAt`/`durationMs` 为正
- **覆盖**：AC5（design §7 AC5）；目录命名（design §4.2 run.json（目录名））；现状用收尾时刻（[rule-report.mjs:485](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L485)）。
- **前置**：`tmp/tc-tg-rd1` = §A.1 + §A.6（`mkfull` 生成三维齐备的 manifest；`specVersion` 取 `tasks.json.version`）。
- **步骤**：`rule-report --init --rule evidence-before-conclusion --model M1 --root tmp/tc-tg-rd1`；读 `run.json.startedAt` 与报告目录名；sleep 2s；`rule-report --finish --rule ... --model M1 --root ...`；读 `run.json`。
- **预期**：`--init` 退出 0；目录名 == `stamp(startedAt 本地) + '-evidence-before-conclusion-four-dim'`；`run.json` 恰有 `rule/model/specVersion/startedAt` 四键；`--finish` 退出 0 且 `finishedAt` 可解析、`durationMs` 为正整数、`durationMs ≈ finishedAt − startedAt`（±1 秒）。
- **判据**：`stInit===0` 且 `basename(dir)===stampLocal(startedAt)+'-evidence-before-conclusion-four-dim'` 且 `Object.keys(runInit).sort().join(',')==='model,rule,specVersion,startedAt'` 且 `stFin===0` 且 `durationMs>0` 且 `Math.abs(durationMs-(Date.parse(finishedAt)-Date.parse(startedAt)))<=1000`。

#### TC-RD-02（正）AC6：`--finish` 后报告 §5 出现整轮 + 四段时长，`measure=wall-clock`
- **覆盖**：AC6（design §7 AC6）；§5 输出实测时长（design §2.1 rule-report）；§5 节名（[report-template.md:66](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L66)）。
- **前置**：TC-RD-01 完成（含四段 timing 打点与判定）。
- **步骤**：读报告 `rule-four-dim-report-M1.md` 的 §5 段（`sed -n '/^## 5 /,/^## 6 /p'`）；读 `run.json.measure`。
- **预期**：§5 段内出现 5 个时长标签：整轮、理解度、执行度、复述、稳定性；每个标签后有正数（毫秒或分钟）；`measure==='wall-clock'`。
- **判据**：`['整轮','理解度','执行度','复述','稳定性'].every(k=>sec5.includes(k))` 且 `/[1-9]\d*/.test(sec5)` 且 `measure==='wall-clock'`。

#### TC-RD-03（负）未完成轮开局：再次 `--init` → 退出 2，提示 `--finish` 或 `--abandon`
- **覆盖**：AC13（design §7 AC13）；§6「未完成轮开局」（design §6 未完成轮开局）；§5.1 ready/partial 行（design §5.1 ready / partial）。
- **前置**：`tmp/tc-tg-rd3`；`--init` 成功一次但**不** `--finish`（存在未完成 `run.json`）；记目录列表 `L0` 与 `run.json` sha。
- **步骤**：再跑同参数 `--init`。
- **预期**：退出 2；stderr 同时含 `--finish` 与 `--abandon`；不新建报告目录（`L1===L0`）；`run.json` 不变（sha 相等）。
- **判据**：`st===2` 且 `/--finish/.test(stderr)` 且 `/--abandon/.test(stderr)` 且 `L1===L0` 且 `shaRun===shaRun0`。

#### TC-RD-04（正）`fresh` → `ready`：建目录、写 `run.json`、写标记
- **覆盖**：§5.1 `fresh` 行（design §5.1 fresh）。
- **前置**：`tmp/tc-tg-rd4` = §A.1（无标记、无产物、无 run.json）。
- **步骤**：`--init --rule ... --model M1 --root ...`；再跑 `rule-eval-status --rule ... --root ... --json`。
- **预期**：`--init` 退出 0；报告目录 + `run.json` + `rule-hash.json` 三者存在；status 的 `state==='ready'`。
- **判据**：`st===0` 且 `existsSync(run.json)` 且 `existsSync(rule-hash.json)` 且 `state==='ready'`。

#### TC-RD-05（边界）`legacy-no-marker`：建新目录、写 `run.json`、写标记，**不删**旧产物
- **覆盖**：§5.1 `legacy-no-marker` 行（design §5.1 legacy-no-marker）。
- **前置**：`tmp/tc-tg-rd5` = §A.1 + §A.2（有产物、无标记）；记 `n0===4`、旧产物 sha 列表。
- **步骤**：`--init`；再比 `countArtifacts` 与旧产物 sha。
- **预期**：退出 0；`n1===n0`；旧产物逐个 sha 不变；新增 `run.json` 与标记；status 不再报 `legacy-no-marker`。
- **判据**：`st===0` 且 `n1===n0` 且 `shaList1===shaList0` 且 `existsSync(rule-hash.json)`。

#### TC-RD-06（边界）`rule-changed`：清派生与模型产物后建目录
- **覆盖**：§5.1 `rule-changed` 行（design §5.1 rule-changed）。
- **前置**：`tmp/tc-tg-rd6` = §A.1 + §A.2 + 一份「旧规则正文」对应的标记；随后改规则正文。
- **步骤**：`--init`；读 `countArtifacts`。
- **预期**：退出 0；`countArtifacts===0`；`run.json` 与标记均存在；标记 sha 等于新正文 sha。
- **判据**：`st===0` 且 `n1===0` 且 `marker.sha256===sha(rules/evidence-before-conclusion.md)`。

#### TC-RD-07（边界）`ready` 且无未完成 `run.json` → `--init` 幂等
- **覆盖**：§5.1 ready/partial 行后半（design §5.1 ready / partial）。
- **前置**：`tmp/tc-tg-rd7`；`--init` + `--finish` 完成一轮（run.json 有 finishedAt）。
- **步骤**：记录目录集合 `L0` 与 `run.json` 的 `startedAt`；再 `--init` 一次。
- **预期**：退出 0；目录集合不变；`run.json.startedAt` 不变（不改写已完成的轮）。
- **判据**：`st===0` 且 `L1===L0` 且 `startedAt1===startedAt0`。

#### TC-RD-08（负）`--finish` 缺 `run.json`/`startedAt` → 退出 2 并列出缺项
- **覆盖**：§5.3 `--finish` 守卫（design §5.3 rule-report --finish 守卫）；契约退出码（design §4.1 rule-report --finish）。
- **前置**：`tmp/tc-tg-rd8` 两份：① 从未 `--init`；② `--init` 后手工把 `run.json` 的 `startedAt` 删掉。
- **步骤**：两处都跑 `--finish`。
- **预期**：两次退出 2；① stderr 含 `run.json`；② stderr 含 `startedAt`；两处都不写 `finishedAt`。
- **判据**：两次 `st===2` 且 `/run\.json/.test(err1)` 且 `/startedAt/.test(err2)` 且 无 `finishedAt` 字段。

#### TC-RD-09（负）`--finish` 三轮判定未完 → 退出 2 并列出缺项
- **覆盖**：§5.3 `--finish` 前置「三轮判定完成」（design §5.3 rule-report --finish 守卫）。
- **前置**：`tmp/tc-tg-rd9`；`--init` 成功；证据只有 1 份理解度 run（不足 3 份）。
- **步骤**：`--finish`。
- **预期**：退出 2；stderr 列出缺项（含 `理解度` 或 `run` 字样）；`run.json` 不被补 `finishedAt`。
- **判据**：`st===2` 且 `/理解度|run/.test(stderr)` 且 `finishedAt===undefined`。

#### TC-RD-10（负）AC11：`--finish` 时规则正文 hash 与标记不一致 → 退出 2，提示重开本轮
- **覆盖**：AC11（design §7 AC11）；§6「轮中规则正文变化」（design §6 轮中规则正文变化）。
- **前置**：`tmp/tc-tg-rd10`；`--init`（写标记）；随后向 `rules/evidence-before-conclusion.md` 追加一行；证据齐备。
- **步骤**：`--finish`。
- **预期**：退出 2；stderr 含「重开本轮」；`run.json` 无 `finishedAt`。
- **判据**：`st===2` 且 `/重开本轮/.test(stderr)` 且 `finishedAt===undefined`。

#### TC-RD-11（边界）`--abandon`：只标 `abandoned`，不删证据
- **覆盖**：AC13（design §7 AC13）；A3（design §10 A3）；`--abandon` 契约（design §4.1 rule-report --abandon）；风险缓解（design §9 未完成 run.json 阻塞下一轮）。
- **前置**：`tmp/tc-tg-rd11`；`--init` 未 `--finish`；有 4 个产物（`n0===4`）；记 `shaList0`。
- **步骤**：`rule-report --abandon --rule ... --model M1 --root ...`；再 `--init`。
- **预期**：`--abandon` 退出 0；`run.json` 出现 `abandoned` 标记且 `finishedAt` 不存在；`n1===n0` 且产物 sha 不变；随后 `--init` 退出 0。
- **判据**：`stAb===0` 且 `/abandon/i.test(run.json)` 且 `finishedAt===undefined` 且 `n1===n0` 且 `shaList1===shaList0` 且 `stInit2===0`。

#### TC-RD-12（负）`--init` 缺 `--model` → 退出 2
- **覆盖**：契约必填（design §4.1 rule-report --init）。
- **前置**：`tmp/tc-tg-rd12` = §A.1。
- **步骤**：`--init --rule evidence-before-conclusion`（不给 `--model`）。
- **预期**：退出 2；不建报告目录、不写标记。
- **判据**：`st===2` 且 `!existsSync(rule-hash.json)` 且 报告目录列表为空。

#### TC-RD-13（边界）`--spec-version` 写入 `run.json.specVersion`
- **覆盖**：可选参数（design §4.1 rule-report --init）；schema（design §4.2 run.json）。
- **前置**：`tmp/tc-tg-rd13` = §A.1。
- **步骤**：`--init --rule ... --model M1 --spec-version v99 --root ...`。
- **预期**：退出 0；`run.json.specVersion==='v99'`；未给该参数时取 `tasks.json.version`（再跑一次到另一夹具验证）。
- **判据**：`jq1 run.json specVersion === 'v99'` 且 第二夹具 `specVersion===tasks.version`。

### 5.5 报告缺时长与重派标注（TC-RP）

#### TC-RP-01（负）AC12：缺执行度时长 → 顶部状态不为 PASS，§5 该格「未完成」
- **覆盖**：AC12（design §7 AC12）；§6「报告缺任一段时长」（design §6 报告缺任一段时长）。
- **前置**：`tmp/tc-tg-rp1`；完整证据 + `--init`/`--finish`，但**删掉**执行度分段的全部 timing 打点（或把执行度时长置空）。
- **步骤**：生成报告（`node scripts/rule-report.mjs --rule evidence-before-conclusion --model M1 --root tmp/tc-tg-rp1`）；读顶部 `> 状态：` 行与 §5 执行度格。
- **预期**：退出 0；顶部状态**不含** `PASS`；§5 中执行度那一格的值为「未完成」。
- **判据**：`st===0` 且 `!/状态：.*PASS/.test(head)` 且 `/执行度[^\n]*未完成/.test(sec5)`。

#### TC-RP-02（负）无 `finishedAt` 直接生成报告 → §5 标「未完成」，不得 PASS
- **覆盖**：§5.3 `rule-report`（生成）守卫（design §5.3 rule-report（生成）守卫）；§6 同条（design §6 报告缺任一段时长）。
- **前置**：`tmp/tc-tg-rp2`；完整证据；`--init` 但**不** `--finish`；然后直接跑报告生成（老命令路径）。
- **步骤**：`node scripts/rule-report.mjs --rule evidence-before-conclusion --model M1 --root tmp/tc-tg-rp2`；读报告。
- **预期**：退出 0（允许生成，但不许 PASS）或退出 2（若实现选择拒收）——**二选一均不得 PASS**；若生成，§5 整轮或相应格为「未完成」。
- **判据**：`(st===0 && !/状态：.*PASS/.test(head) && /未完成/.test(sec5)) || st===2`。

#### TC-RP-03（边界）四段齐但整轮缺 → 仍不 PASS
- **覆盖**：AC6 的反例（design §7 AC6）；§6 最后一行（design §6 报告缺任一段时长）。
- **前置**：`tmp/tc-tg-rp3`；四段打点与判定齐；手工把 `run.json` 的 `finishedAt` 与 `durationMs` 删掉。
- **步骤**：生成报告。
- **预期**：四段数值仍在；整轮格为「未完成」；顶部状态不为 PASS。
- **判据**：`!PASS` 且 `/整轮[^\n]*未完成/.test(sec5)` 且 `/(理解度|执行度)[^\n]*\d/.test(sec5)`。

#### TC-RP-04（边界）同一键重派后报告 §6 标「重派 N 次」
- **覆盖**：§6「同一键重复派发」（design §6 同一键重复派发）；报告 §6 是 AI 段（[report-template.md:72](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L72)）。
- **前置**：`tmp/tc-tg-rp4`；同一 `<TID>-E1` 派发 3 次（`previous.length===2`）；完整证据与 `--init/--finish`。
- **步骤**：生成报告；取 §6 段。
- **预期**：§6 段内命中 `/重派 \d+ 次/`；N 与 `previous.length+1` 一致或可由 §11 建议 B9 的冻结口径解释。
- **判据**：`/重派 \d+ 次/.test(sec6)`（若 N 口径实现后冻结为 `previous.length+1`，追加 `N===previous.length+1`）。

### 5.6 理解度批次打点与开工前置（TC-QU）

#### TC-QU-01（负）AC10：跳过 `--init` 直接 `rule-questions prompt` → 退出 2，stderr 含 `rule-report --init` 完整命令
- **覆盖**：AC10（design §7 AC10）；契约退出码（design §4.1 rule-questions prompt）；现状无守卫（[rule-questions.mjs:320](file:///d:/Seed/retro-skills/scripts/rule-questions.mjs#L320)）。
- **前置**：`tmp/tc-tg-repo-qu1`（§A.5 整仓复制）；数据目录内无 `run.json`。
- **步骤**：`cd tmp/tc-tg-repo-qu1 && node scripts/rule-questions.mjs prompt --rule evidence-before-conclusion`。
- **预期**：退出 2；stderr 含完整命令 `node scripts/rule-report.mjs --init --rule evidence-before-conclusion`；不写 `question.md`、不写 `understanding/timing/`。
- **判据**：`st===2` 且 `/node scripts\/rule-report\.mjs --init --rule evidence-before-conclusion/.test(stderr)` 且 `!existsSync(tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/question.md)` 且 `!existsSync(tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/timing)`。

#### TC-QU-02（正）`--init` 后 `prompt` → 退出 0，写 `understanding/timing/batch-1.json`
- **覆盖**：§2.1 理解度批次开始时间（design §2.1 rule-questions prompt）；schema（design §4.2 batch）。
- **前置**：`tmp/tc-tg-repo-qu2`（§A.5 整仓复制）；在同一副本内 `rule-report --init --rule evidence-before-conclusion --model M1` 成功。
- **步骤**：`cd tmp/tc-tg-repo-qu2 && node scripts/rule-questions.mjs prompt --rule evidence-before-conclusion`；读 timing。
- **预期**：退出 0；`understanding/timing/batch-1.json` 存在；`key==='batch-1'`；`startedAt` 可解析；`meta.promptVersion` 非空。
- **判据**：`st===0` 且 `jq1 batch key === 'batch-1'` 且 `Number.isFinite(Date.parse(startedAt))` 且 `String(meta.promptVersion).length>0`。

#### TC-QU-03（负）`rule-run record` 缺本轮批次打点 → 退出 2，提示回到 `rule-questions prompt`
- **覆盖**：§5.3 `rule-run record` 守卫（design §5.3 rule-run record 守卫）；退出码 2 的落账（design §4.1 退出码语义（2））。
- **前置**：`tmp/tc-tg-qu3`；`--init` 成功；**不**跑 `prompt`（无 batch timing）；记 `n0`、`d0`。
- **步骤**：`node scripts/rule-run.mjs record --rule ... --question "$QID" --answer '["C","E"]' --model M1 --prompt p1 --context c1 --attempt-kind normal --root ...`；再记 `n1`、`d1`。
- **预期**：退出 2；stderr 含 `rule-questions` 与 `prompt`；不写 run 文件；`deviations` +1。
- **判据**：`st===2` 且 `/rule-questions/.test(stderr)` 且 `/prompt/.test(stderr)` 且 `n1===n0` 且 `d1===d0+1`。

#### TC-QU-04（负）理解度三类时间参数皆无 → 退出 2，不写 run、deviations +1
- **覆盖**：§4.1 时间参数优先级末句「三者都没有时，三类记录一律 exit 2」（design §4.1 时间参数优先级）；退出码 2 的落账（design §4.1 退出码语义（2））；§5.3（design §5.3 rule-run record 守卫）。
- **前置**：`tmp/tc-tg-qu4`；`--init` 成功；已有 batch 打点；记 `n0`、`d0`。
- **步骤**：跑 `rule-run record`，**不给** `--duration-ms`，且删掉 `understanding/timing/batch-1.json`（三者皆无）；再记 `n1`、`d1`。
- **预期**：退出 2；stderr 提示回到 `rule-questions prompt` 或指出缺开始时间；`n1===n0`；`d1===d0+1`；**不**出现「duration_ms=0 且报告照常 PASS」。
- **判据**：`st===2` 且 `/rule-questions|prompt|开始时间/.test(stderr)` 且 `n1===n0` 且 `d1===d0+1`。

#### TC-QU-05（正）已回收 → 已判定：`judge` 更新 manifest，且 timing 不进分子分母
- **覆盖**：§5.2「已回收 → 已判定」（design §5.2 已回收 → 已判定）；A6（design §10 A6）。
- **前置**：`tmp/tc-tg-qu5`；`--init` + `prompt` + 3 份 run（不同 context）。
- **步骤**：`rule-run judge --rule ... --question "$QID" --model M1 --root ...`；读 manifest 的 `questions[$QID].models.M1`。
- **预期**：退出 0；条目含 `status`（非空）、`runIds`（长度 3）、`attempts`（数字）；manifest 内不出现 `timing` 路径或 timing 计数。
- **判据**：`st===0` 且 `entry.status!==''` 且 `entry.runIds.length===3` 且 `!/timing/.test(JSON.stringify(entry))`。

### 5.7 跨模型计时（TC-XC）

> 本节覆盖 AC14（design §7 AC14）。`rule-cross` 无 `--root`（[rule-cross.mjs:30](file:///d:/Seed/retro-skills/scripts/rule-cross.mjs#L30)–[rule-cross.mjs:34](file:///d:/Seed/retro-skills/scripts/rule-cross.mjs#L34)），夹具用 §A.5 整仓复制。

#### TC-XC-01（正）AC14：`packet` 写 `execution/timing/cross-<model>.json`
- **覆盖**：AC14（design §7 AC14）；§2.1 `rule-cross` 行（design §2.1 rule-cross）；`packet` 契约（design §4.1 rule-cross packet）。
- **前置**：`tmp/tc-tg-repo-xc1`（§A.5 整仓复制）；`understanding/question.md` 存在（先跑 `rule-questions prompt` 或放入同内容文件）；断言 `execution/timing/cross-M2.json` 不存在。
- **步骤**：`cd tmp/tc-tg-repo-xc1 && node scripts/rule-cross.mjs packet --rule evidence-before-conclusion --model M2 --out tmp/p.md`。
- **预期**：退出 0；`tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/timing/cross-M2.json` 存在；`key==='cross-M2'`；`startedAt` 可解析；`meta.model==='M2'`；派发文件 `tmp/p.md` 非空。
- **判据**：`st===0` 且 `existsSync(crossTiming)` 且 `jq1 cross key === 'cross-M2'` 且 `Number.isFinite(Date.parse(startedAt))` 且 `jq1 cross meta.model === 'M2'` 且 `[ -s tmp/p.md ]`。

#### TC-XC-02（正）AC14：`ingest` 读打点得到正数 `durationMs`
- **覆盖**：AC14（design §7 AC14）；`ingest` 契约（design §4.1 rule-cross ingest）。
- **前置**：TC-XC-01 完成后；`sleep 2`；准备作答文件 `answers.json`（形如 `[{"id":"<QID>","answer":["C","E"]}]`）；记 `OUT=tmp/tc-tg-repo-xc1/docs/reports/evaluation/rule/xc-demo`。
- **步骤**：`cd tmp/tc-tg-repo-xc1 && node scripts/rule-cross.mjs ingest --rule evidence-before-conclusion --model M2 --file answers.json --out "$OUT"`。
- **预期**：退出 0；`$OUT/cross-model.json` 中 `models` 里 M2 条目含正数 `durationMs`，且与「现在 − crossTiming.startedAt」差 ≤ 2 秒。
- **判据**：`st===0` 且 `m2.durationMs>0` 且 `Math.abs(m2.durationMs-(Date.now()-Date.parse(startedAt)))<=2000`。

#### TC-XC-03（负）AC14：`ingest` 缺跨模型开始时间 → 退出 2
- **覆盖**：AC14 后半（design §7 AC14）；`ingest` 退出口（design §4.1 rule-cross ingest）；退出码 2 的落账（design §4.1 退出码语义（2））。
- **前置**：TC-XC-01 完成后，删掉 `execution/timing/cross-M2.json`；记 `cross-model.json`（若存在）的 sha。
- **步骤**：`cd tmp/tc-tg-repo-xc1 && node scripts/rule-cross.mjs ingest --rule evidence-before-conclusion --model M2 --file answers.json --out "$OUT"`。
- **预期**：退出 2；stderr 提示重新 `packet`（含 `packet` 或 `cross` 字样）；`cross-model.json` 不新增/不改写（sha 相等，或文件仍不存在）。
- **判据**：`st===2` 且 `/packet|cross/.test(stderr)` 且 `(!existsSync(crossModel) || sha(crossModel)===sha0)`。

### 5.8 状态探针的 next 与 clean 建议（TC-ST）

#### TC-ST-01（正）无标记 + 有产物 → `next[0]` 是 dry-run 的 clean
- **覆盖**：§2.1「next 按证据计算」（design §2.1 rule-eval-state）；现状模板（[rule-eval-state.mjs:276](file:///d:/Seed/retro-skills/scripts/lib/rule-eval-state.mjs#L276)）。
- **前置**：`tmp/tc-tg-st1` = §A.1 + §A.2（有产物、无标记）。
- **步骤**：`node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-tg-st1 --json`。
- **预期**：退出 0；`state==='legacy-no-marker'`；`next[0]` 为 `node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed`（**不含** `--yes`）。
- **判据**：`st===0` 且 `state==='legacy-no-marker'` 且 `next[0]==='node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed'`。

#### TC-ST-02（正）有产物且标记匹配 → `next` 不再建议 clean
- **覆盖**：§2.1「有产物且标记匹配时不再建议 clean」（design §2.1 rule-eval-state）；现状分支（[rule-eval-state.mjs:286](file:///d:/Seed/retro-skills/scripts/lib/rule-eval-state.mjs#L286)）。
- **前置**：`tmp/tc-tg-st2` = §A.1 + §A.2；跑 `--init` 写匹配标记。
- **步骤**：跑 status `--json`。
- **预期**：退出 0；`next` 任一项都不含 `rule-clean`。
- **判据**：`st===0` 且 `next.every(x=>!/rule-clean/.test(x))`。

#### TC-ST-03（边界）标记匹配且证据完整 → `next[0]` 建议报告
- **覆盖**：§2.1 同条（design §2.1 rule-eval-state）；现状 pass 分支（[rule-eval-state.mjs:297](file:///d:/Seed/retro-skills/scripts/lib/rule-eval-state.mjs#L297)）。
- **前置**：`tmp/tc-tg-st3`；完整证据 + 匹配标记（`--init` 后补齐判定）。
- **步骤**：跑 status `--json`。
- **预期**：`state==='evaluated-pass'`；`next[0]==='node scripts/rule-report.mjs --rule evidence-before-conclusion'`。
- **判据**：`state==='evaluated-pass'` 且 `next[0]==='node scripts/rule-report.mjs --rule evidence-before-conclusion'`。

## 6 总表（58 例）

| # | 编号 | 类型 | 覆盖 | 关键预期 |
|---|---|---|---|---|
| 1 | TC-EX-01 | 正 | §7 AC1 | 指纹值 = format-spec.json 派生值，写 timing |
| 2 | TC-EX-02 | 负 | §7 AC2 | `--mode flags` → 2 +「flags 派发模式已移除」 |
| 3 | TC-EX-03 | 边界 | §1.2 G1 | 显式 elements 与缺省输出等价 |
| 4 | TC-EX-04 | 负 | §4.1 exec-prompt | 非法 `--mode` → 2，不写 timing |
| 5 | TC-EX-05 | 正 | §4.1 exec-prompt | `--out` 内容一致，覆盖写 previous |
| 6 | TC-EX-06 | 负 | §4.1 exec-prompt | 缺 `--task` → 2，零 timing |
| 7 | TC-TM-01 | 正 | §7 AC4 | accepted，duration 正且差 ≤2s |
| 8 | TC-TM-02 | 负 | §7 AC3 | 未派发 → 2，submissions 不变，deviations +1，attempt 不变 |
| 9 | TC-TM-03 | 负 | §6 开始时间在未来 / 差值 ≤ 0；§9 时钟回拨 | 未来开始时间 → 2，模型账不变，deviations +1 |
| 10 | TC-TM-04 | 负 | §6 开始时间在未来 / 差值 ≤ 0 | 差 ≤0 → 2，两次各 +1 偏差 |
| 11 | TC-TM-05 | 边界 | §4.1 时间参数优先级 | pair > duration-ms > timing；三者皆无 → 2 |
| 12 | TC-TM-06 | 边界 | §6 同一键重复派发；§4.2 timing（previous） | 覆盖 + previous ≤5 |
| 13 | TC-TM-07 | 负 | §6 轮中格式规范变化 | 规范变化 → 2 +「重开本轮」，偏离 +1 |
| 14 | TC-TM-08 | 正/负 | §5.3 replay 守卫；§2.1 replay-input | replay-input 打点；replay 缺打点 → 2，偏离 +1 |
| 15 | TC-TM-09 | 正 | §7 AC15 | stability-<task>-<variant>.json；judge 读到 3 变体时长 |
| 16 | TC-TM-10 | 边界 | §1.2 G3；§3 安全默认 | timing 坏 → 2，不静默 0，偏离 +1 |
| 17 | TC-TM-11 | 负 | §6 派发件缺指纹；§4.1 退出码语义（1） | 缺指纹 → 1（元素层），deviations +1，attempt 不变 |
| 18 | TC-TM-12 | 边界 | §7 AC17；§6 锚行号越界或指向不存在 | 锚行号越界 → 1（precheck），rejected，attempt +1 |
| 19 | TC-TM-13 | 负 | §7 AC15 | judge 缺变体时长 → 2，不写 pass |
| 20 | TC-TM-14 | 边界 | §10 A6 | timing 不进判定计数 |
| 21 | TC-CL-01 | 正 | §7 AC7 | 无标记不删，标记存在 |
| 22 | TC-CL-02 | 正 | §7 AC8 | `--force` 清空 |
| 23 | TC-CL-03 | 正 | §7 AC9 | 「rule 未变」，产物不变 |
| 24 | TC-CL-04 | 负 | §6 `--force` 与 `--all` 同用 | `--force`+`--all` → 2 |
| 25 | TC-CL-05 | 边界 | §5.3 rule-clean 守卫 | 无产物只写标记 |
| 26 | TC-CL-06 | 边界 | §5.1 rule-changed | rule-changed 清理 + 更新标记 |
| 27 | TC-CL-07 | 负 | §4.1 rule-clean | 标记 rule 不符 → 2 |
| 28 | TC-CL-08 | 边界 | §9 clean 语义变化 | dry-run 不删，提示 `--force` |
| 29 | TC-CL-09 | 正 | §7 AC16 | `--all` 删两个 timing 目录 |
| 30 | TC-CL-10 | 正 | §7 AC16 | `--if-rule-changed` 不删 timing |
| 31 | TC-RD-01 | 正 | §7 AC5 | 目录名=startedAt 本地戳；finish 正值 |
| 32 | TC-RD-02 | 正 | §7 AC6 | §5 五段时长 + wall-clock |
| 33 | TC-RD-03 | 负 | §7 AC13 | 未完成轮再 init → 2，指名 finish/abandon |
| 34 | TC-RD-04 | 正 | §5.1 fresh | fresh → ready |
| 35 | TC-RD-05 | 边界 | §5.1 legacy-no-marker | legacy-no-marker 不删旧产物 |
| 36 | TC-RD-06 | 边界 | §5.1 rule-changed | rule-changed 清产物 |
| 37 | TC-RD-07 | 边界 | §5.1 ready / partial | 已完成轮 init 幂等 |
| 38 | TC-RD-08 | 负 | §5.3 rule-report --finish 守卫；§4.1 rule-report --finish | finish 缺开始 → 2 列缺项 |
| 39 | TC-RD-09 | 负 | §5.3 rule-report --finish 守卫 | 判定未完 → 2 列缺项 |
| 40 | TC-RD-10 | 负 | §7 AC11 | 正文 hash 变 → 2 +「重开本轮」 |
| 41 | TC-RD-11 | 边界 | §7 AC13 | abandon 标记，证据不变，可重开 |
| 42 | TC-RD-12 | 负 | §4.1 rule-report --init | init 缺 `--model` → 2 |
| 43 | TC-RD-13 | 边界 | §4.1 rule-report --init；§4.2 run.json | specVersion 落盘与缺省取值 |
| 44 | TC-RP-01 | 负 | §7 AC12 | 缺执行度时长 → 非 PASS +「未完成」 |
| 45 | TC-RP-02 | 负 | §5.3 rule-report（生成）守卫；§6 报告缺任一段时长 | 无 finishedAt → 未完成，禁 PASS |
| 46 | TC-RP-03 | 边界 | §7 AC6；§6 报告缺任一段时长 | 四段齐整轮缺 → 仍不 PASS |
| 47 | TC-RP-04 | 边界 | §6 同一键重复派发 | §6 标「重派 N 次」 |
| 48 | TC-QU-01 | 负 | §7 AC10 | 未 init 直接 prompt → 2 + 完整 init 命令 |
| 49 | TC-QU-02 | 正 | §2.1 rule-questions prompt；§4.2 batch | batch-1.json 落盘 |
| 50 | TC-QU-03 | 负 | §5.3 rule-run record 守卫 | 缺批次打点 → 2 指回 prompt，偏离 +1 |
| 51 | TC-QU-04 | 负 | §4.1 时间参数优先级 | 三类时间皆无 → 2，不写 run，偏离 +1 |
| 52 | TC-QU-05 | 正 | §5.2 已回收 → 已判定；§10 A6 | judge 写 manifest，timing 不进分母 |
| 53 | TC-XC-01 | 正 | §7 AC14；§4.1 rule-cross packet | packet 写 cross-<model>.json |
| 54 | TC-XC-02 | 正 | §7 AC14；§4.1 rule-cross ingest | ingest 得正数 durationMs |
| 55 | TC-XC-03 | 负 | §7 AC14；§4.1 rule-cross ingest | 缺开始 → 2，不写 cross-model.json |
| 56 | TC-ST-01 | 正 | §2.1 rule-eval-state | 无标记 next[0] = dry-run clean |
| 57 | TC-ST-02 | 正 | §2.1 rule-eval-state | 标记匹配不再建议 clean |
| 58 | TC-ST-03 | 边界 | §2.1 rule-eval-state | evaluated-pass → next[0] report |

## 7 分支统计

正 18（EX-01、EX-05、TM-01、TM-09、CL-01、CL-02、CL-03、CL-09、CL-10、RD-01、RD-02、RD-04、QU-02、QU-05、XC-01、XC-02、ST-01、ST-02）／负 22（EX-02、EX-04、EX-06、TM-02、TM-03、TM-04、TM-07、TM-11、TM-13、CL-04、CL-07、RD-03、RD-08、RD-09、RD-10、RD-12、RP-01、RP-02、QU-01、QU-03、QU-04、XC-03）／边界 17（EX-03、TM-05、TM-06、TM-10、TM-12、TM-14、CL-05、CL-06、CL-08、RD-05、RD-06、RD-07、RD-11、RD-13、RP-03、RP-04、ST-03）／正负混合 1（TM-08）。

18 + 22 + 17 + 1 = 58；负 + 边界 = 39 ≥ 正 18。

## 8 覆盖账

### 8.1 AC1–AC16 逐条映射

| AC | 判据（design 行） | 主用例 | 支撑/反例 |
|---|---|---|---|
| AC1 | design §7 AC1 | TC-EX-01 | TC-EX-03、TC-EX-05 |
| AC2 | design §7 AC2 | TC-EX-02 | TC-EX-04 |
| AC3 | design §7 AC3 | TC-TM-02 | TC-TM-11 |
| AC4 | design §7 AC4 | TC-TM-01 | TC-TM-05 |
| AC5 | design §7 AC5 | TC-RD-01 | TC-RD-13 |
| AC6 | design §7 AC6 | TC-RD-02 | TC-RP-03 |
| AC7 | design §7 AC7 | TC-CL-01 | TC-CL-08、TC-CL-10 |
| AC8 | design §7 AC8 | TC-CL-02 | TC-CL-04 |
| AC9 | design §7 AC9 | TC-CL-03 | TC-CL-01 |
| AC10 | design §7 AC10 | TC-QU-01 | TC-QU-02 |
| AC11 | design §7 AC11 | TC-RD-10 | TC-RD-06 |
| AC12 | design §7 AC12 | TC-RP-01 | TC-RP-02、TC-RP-03 |
| AC13 | design §7 AC13 | TC-RD-03、TC-RD-11 | TC-RD-07 |
| AC14 | design §7 AC14 | TC-XC-01、TC-XC-02 | TC-XC-03 |
| AC15 | design §7 AC15 | TC-TM-09 | TC-TM-13 |
| AC16 | design §7 AC16 | TC-CL-09、TC-CL-10 | TC-CL-01、TC-CL-02 |
| AC17 | design §7 AC17 | TC-TM-12 | TC-TM-11（元素层对照） |

### 8.2 §5.1 轮次状态逐行

| 状态 | design 行 | 用例 |
|---|---|---|
| `fresh` | design §5.1 fresh | TC-RD-04 |
| `legacy-no-marker` | design §5.1 legacy-no-marker | TC-RD-05 |
| `rule-changed` | design §5.1 rule-changed | TC-RD-06 |
| `ready`/`partial`（有未完成 run.json → exit 2） | design §5.1 ready / partial | TC-RD-03 |
| `ready`/`partial`（无未完成 run.json → 幂等） | design §5.1 ready / partial | TC-RD-07 |

### 8.3 §5.2 计时转移逐行

| 转移 | design 行 | 用例 |
|---|---|---|
| 未打点 → 已打点 | design §5.2 未打点 → 已打点 | TC-EX-01、TC-QU-02、TC-TM-09、TC-XC-01 |
| 已打点 → 已回收 | design §5.2 已打点 → 已回收 | TC-TM-01、TC-TM-05、TC-XC-02 |
| 已回收 → 已判定 | design §5.2 已回收 → 已判定 | TC-QU-05、TC-TM-09、TC-TM-13 |
| 整轮 | design §5.2 整轮 | TC-RD-01、TC-RD-02 |

### 8.4 §5.3 守卫矩阵逐行

| 命令 | design 行 | 用例 |
|---|---|---|
| `record` | design §5.3 record 守卫 | TC-TM-02、TC-TM-10、TC-TM-11 |
| `replay` | design §5.3 replay 守卫 | TC-TM-08 |
| `rule-run record` | design §5.3 rule-run record 守卫 | TC-QU-03、TC-QU-04 |
| `rule-report --finish` | design §5.3 rule-report --finish 守卫 | TC-RD-08、TC-RD-09 |
| `rule-clean --if-rule-changed` | design §5.3 rule-clean 守卫 | TC-CL-01、TC-CL-05 |
| `rule-report`（生成） | design §5.3 rule-report（生成）守卫 | TC-RP-01、TC-RP-02 |

### 8.5 §4.1 退出码语义三行 + 适用范围

| 项 | design 行 | 用例 |
|---|---|---|
| 2（前置/参数 → deviations、不落 submissions、不计 attempt） | design §4.1 退出码语义（2） | TC-TM-02、TC-TM-03、TC-TM-04、TC-TM-07、TC-TM-10、TC-TM-13、TC-QU-03、TC-QU-04、TC-XC-03 |
| 1（元素层/指纹 → deviations、不落 submissions、不计 attempt） | design §4.1 退出码语义（1） | TC-TM-11 |
| 1（precheck → rejected submission 并计 attempt） | design §4.1 退出码语义（1） | TC-TM-12 |
| 0（成功） | design §4.1 退出码语义（0） | TC-EX-01、TC-TM-01、TC-TM-05、TC-CL-01…CL-03、TC-RD-01…04、TC-RP-01、TC-QU-02、TC-QU-05、TC-XC-01、TC-XC-02 |
| 适用范围（`deviations.json` 只由 record/replay/ingest 写） | design §4.1 退出码适用范围 | TC-TM-11（元素层写 deviations）、TC-TM-12（precheck 不写 deviations）、TC-EX-02（只验退出码） |

### 8.6 §6 失败面十行逐条

| 失败面 | design 行 | 用例 |
|---|---|---|
| 派发件缺指纹 | design §6 派发件缺指纹 | TC-TM-11（元素层，exit 1） |
| 锚行号越界或指向不存在 | design §6 锚行号越界或指向不存在 | TC-TM-12（precheck，exit 1） |
| 开始时间缺失 | design §6 开始时间缺失 | TC-TM-02、TC-TM-08、TC-QU-04、TC-XC-03 |
| 开始时间在未来 / 差值 ≤ 0 | design §6 开始时间在未来 / 差值 ≤ 0 | TC-TM-03、TC-TM-04 |
| 同一键重复派发 | design §6 同一键重复派发 | TC-TM-06、TC-RP-04、TC-EX-05 |
| 轮中格式规范变化 | design §6 轮中格式规范变化 | TC-TM-07 |
| 轮中规则正文变化 | design §6 轮中规则正文变化 | TC-RD-10 |
| 未完成轮开局 | design §6 未完成轮开局 | TC-RD-03、TC-RD-11 |
| `--force` 与 `--all` 同用 | design §6 `--force` 与 `--all` 同用 | TC-CL-04 |
| 报告缺任一段时长 | design §6 报告缺任一段时长 | TC-RP-01、TC-RP-02、TC-RP-03 |

### 8.7 任务要求的九项「至少覆盖」+ 本轮新增五项

| 要求 | 用例 |
|---|---|
| elements 唯一 | TC-EX-01、TC-EX-02、TC-EX-03、TC-EX-04 |
| clean 无标记不删 / `--force` 才删 | TC-CL-01、TC-CL-02、TC-CL-08 |
| 开始时间缺失拒收 | TC-TM-02、TC-TM-03、TC-TM-08、TC-QU-04、TC-XC-03 |
| 时长计算 | TC-TM-01、TC-TM-05、TC-TM-06 |
| 整轮与四段计时 | TC-RD-01、TC-RD-02 |
| 未完成轮开局 | TC-RD-03、TC-RD-11 |
| 轮中规则或规范变化 | TC-TM-07、TC-RD-10 |
| 拒收留痕 | TC-TM-02、TC-TM-07、TC-TM-11、TC-QU-03、TC-QU-04 |
| 报告缺时长不得 PASS | TC-RP-01、TC-RP-02、TC-RP-03 |
| AC13 未完成轮阻塞 / abandon 后可重开 | TC-RD-03、TC-RD-11、TC-RD-07 |
| AC14 跨模型计时 | TC-XC-01、TC-XC-02、TC-XC-03 |
| AC15 稳定性计时与 judge 校验 | TC-TM-09、TC-TM-13 |
| AC16 timing 目录清空语义 | TC-CL-09、TC-CL-10 |
| AC17 锚行号越界归 precheck | TC-TM-12 |

## 9 附录 A：复跑命令（实现后逐条执行）

```bash
# 夹具
# 见 §A.1–§A.4；所有命令都在仓库根、只写 tmp/tc-tg*

# 派发唯一
node scripts/rule-exec.mjs exec-prompt --rule evidence-before-conclusion --task "$TID" --executor E1 --root tmp/tc-tg-ex1
node scripts/rule-exec.mjs exec-prompt --rule evidence-before-conclusion --task "$TID" --executor E1 --mode flags --root tmp/tc-tg-ex2

# 计时与拒收（含三类记录「时间皆无」）
node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task "$TID" --executor E1 --model M1 --elements el.txt --root tmp/tc-tg-tm1
node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task "$TID" --executor E1 --model M1 --elements el.txt --root tmp/tc-tg-tm2
node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task "$TID" --executor E1 --model M1 --elements el.txt --started-at 2099-01-01T00:00:00.000Z --root tmp/tc-tg-tm3
node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task "$TID" --executor E1 --model M1 --elements el.txt --started-at 2026-11-23T00:00:00.000Z --finished-at 2026-11-23T00:00:30.000Z --root tmp/tc-tg-tm5

# 稳定性（AC15）
node scripts/rule-exec.mjs stability-prompt --rule evidence-before-conclusion --task "$TID" --variant v1 --variant-text-file tmp/variant-v1.txt --root tmp/tc-tg-tm9
node scripts/rule-exec.mjs judge --rule evidence-before-conclusion --task "$TID" --root tmp/tc-tg-tm9

# clean（含 AC16：timing 目录语义）
node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed --yes --root tmp/tc-tg-cl1
node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed --yes --force --root tmp/tc-tg-cl2
node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed --yes --force --all --root tmp/tc-tg-cl4
node scripts/rule-clean.mjs --rule evidence-before-conclusion --all --yes --root tmp/tc-tg-cl9
node scripts/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed --yes --root tmp/tc-tg-cl10

# 轮次与报告（AC5/AC6/AC12/AC13）
node scripts/rule-report.mjs --init --rule evidence-before-conclusion --model M1 --root tmp/tc-tg-rd1
node scripts/rule-report.mjs --finish --rule evidence-before-conclusion --model M1 --root tmp/tc-tg-rd1
node scripts/rule-report.mjs --abandon --rule evidence-before-conclusion --model M1 --root tmp/tc-tg-rd11
node scripts/rule-report.mjs --rule evidence-before-conclusion --model M1 --root tmp/tc-tg-rp1

# 理解度批次（rule-questions 无 --root，用 §A.5 整仓复制）
( cd tmp/tc-tg-repo-qu1 && node scripts/rule-questions.mjs prompt --rule evidence-before-conclusion )
node scripts/rule-run.mjs record --rule evidence-before-conclusion --question "$QID" --answer '["C","E"]' --model M1 --prompt p1 --context c1 --attempt-kind normal --root tmp/tc-tg-qu3
node scripts/rule-run.mjs record --rule evidence-before-conclusion --question "$QID" --answer '["C","E"]' --model M1 --prompt p1 --context c1 --attempt-kind normal --root tmp/tc-tg-qu4

# 跨模型（AC14；rule-cross 无 --root，用 §A.5 整仓复制）
( cd tmp/tc-tg-repo-xc1 && node scripts/rule-cross.mjs packet --rule evidence-before-conclusion --model M2 --out tmp/p.md )
( cd tmp/tc-tg-repo-xc1 && node scripts/rule-cross.mjs ingest --rule evidence-before-conclusion --model M2 --file answers.json --out docs/reports/evaluation/rule/xc-demo )

# 状态探针
node scripts/rule-eval-status.mjs --rule evidence-before-conclusion --root tmp/tc-tg-st1 --json

# 回归（非目标：不改判定口径）
node --test scripts/rule-exec.test.mjs scripts/rule-clean.test.mjs scripts/rule-run.test.mjs scripts/rule-report.test.mjs
git status --porcelain
```

## 10 交付物自检（本席五条必答，逐行）

| # | 条目 | 判定 | 证据 |
|---|---|---|---|
| 1 | 交付物正文｜依据充分、来源多源 | hit | 依据锚来自 design（`§1.2 目标`–`§10 A6`）与 [rule-exec.mjs:1044](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1044)、[rule-exec.mjs:1085](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1085)、[rule-exec.mjs:1130](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1130)、[rule-clean.mjs:161](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs#L161)、[rule-run.mjs:121](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L121)、[rule-report.mjs:485](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L485)、[rule-eval-state.mjs:286](file:///d:/Seed/retro-skills/scripts/lib/rule-eval-state.mjs#L286)、[rule-questions.mjs:320](file:///d:/Seed/retro-skills/scripts/rule-questions.mjs#L320)、[rule-cross.mjs:30](file:///d:/Seed/retro-skills/scripts/rule-cross.mjs#L30)、[wrap-answer.mjs:40](file:///d:/Seed/retro-skills/scripts/wrap-answer.mjs#L40)、[format-spec.json:6](file:///d:/Seed/retro-skills/tools/docgen/models/rules/evals/common/format-spec.json#L6)、[report-template.md:66](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L66)、[SKILL.md:49](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L49)、[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)，共 ≥2 个不同文件 |
| 2 | 交付物证据｜结论行各带依据锚 | hit | 每条用例「覆盖」段带 `design §章节` 稳定锚；§1 每行带 `file:line`；§6 总表 58 行均有覆盖列；§8 覆盖账逐行带锚 |
| 3 | 交付物正文｜术语有中文解释 | hit | §2 术语表 25 行，「中文解释」列逐行非空 |
| 4 | 交付物正文｜无问题时显式写「全过、无问题」 | na | §11 有 11 条未解决问题（B4–B13、B15；B1–B3、B14、B16、B17 已标注「本轮已处理」），不满足「问题项为空」；按席卡写 na 并给理由 |
| 5 | 交付物附录｜无问题时显式写「全过、无问题」 | na | §9 附录 A 只列复跑命令，其待办来自 §11 的 B4–B13、B15，同样不满足「问题项为空」 |

**禁止项自查**：未越界写入（只写本文件；未写 `progress.md` / `gate-record.md`；未改 `rules/`、`scripts/`、`skills/`、真数据）；证据栏无缺项；未代填他人签名（只署 senior-sdet）。

## 11 给开发的建议（不改 design）

> 以下只登记歧义、不可测点与缺失失败面；不代改 design，不参与裁决。B1–B3 第 1 轮已处理；B14、B16、B17 本轮（第 2 轮）已处理；仍未解决 = B4–B13、B15。

| 编号 | 状态 | 提示 | design 证据 | 影响 / 处置建议 |
|---|---|---|---|---|
| B1 | **本轮已处理** | AC1 原先要求字面量「作答要素」，但该串只存在于 `format-spec.json` 的 `lines`，不在 `scripts/`；spec 已改为「输出含 `format-spec-sha: <当前 formatSpecSha()>`，且与 `format-spec.json` 派生值一致」。 | design §7 AC1 | TC-EX-01 已改为 sha 比对（`fspec_sha()` 从 `lines` 派生）；不再依赖「作答要素」字面量。 |
| B2 | **本轮已处理** | §4.1 与 §5.3 对理解度「三者皆无」的矛盾已消除：§4.1 现规定三类记录缺时间一律 exit 2。 | design §4.1 时间参数优先级 | TC-QU-04 已改为期望 exit 2、不写 run、`deviations` +1，「允许 0」分支已删除。 |
| B3 | **本轮已处理** | 「拒收」两义已由 §4.1 新增的退出码语义表拆清：2＝前置/参数（写 deviations、不落 submissions、不计 attempt）；1＝机检/要素不合规（元素层写 deviations 不落账，precheck 写 rejected 并计 attempt）。 | design §4.1 退出码语义表 | 全部 record 类用例已按该表统一退出码与落账断言（TC-TM-02/03/04/07/10/11/12、TC-QU-03/04、TC-XC-03），并新增 §8.5 映射。 |
| B4 | 未解决 | **`--force` 的语义边界未定**：AC8 只用「无标记 + 有产物」；未说标记**匹配**时 `--force` 是否也删（即 `--force` 是「无视标记」还是「允许删」），也未说 `--force` 与 `--model`/`--reports` 的组合。 | design §7 AC8、design §6 `--force` 与 `--all` 同用 | 建议写清：`--force` 仅对 `--if-rule-changed` 生效，语义 =「忽略标记是否匹配，按无标记路径清理」。否则实现与测试各按一套理解。 |
| B5 | 未解决 | **AC5 的「一致」缺比较口径**：目录名是秒级 `YYYYMMDDHHmmss`，`startedAt` 是毫秒 ISO；跨秒边界（init 恰好跨秒）会让「取 startedAt 本地戳」与「执行时刻」差 1 秒。 | design §7 AC5、design §4.2 run.json（目录名） | 建议冻结：「目录戳 === `startedAt` 截断到秒的本地时间」，并接受 ±1 秒偏差；A2 已排除跨时区。 |
| B6 | 未解决 | **四段时长缺聚合口径**：AC6 要求 §5 出现四段时长，但「单项」打点是 per (task,executor)/per (run,replayer)/per (task,variant)，未定义分段值 = 求和、首末跨度，还是 max−min。 | design §7 AC6、design §3 安全默认 | 建议冻结「分段 = 该段全部单项时长之和」并给出字段名（如 `durations.understanding/execution/replay/stability`）。TC-RD-02 因此只断言存在与为正，聚合正确性暂列验收债。 |
| B7 | 未解决 | **`deviations.json` 的追加语义未定**：「新增 1 条」是否对同一 (kind,task,executor) 去重、并发写是否加锁。 | design §7 AC3、design §4.2 deviations | 建议明确「逐次追加、不去重、上限 N」，否则 AC3 的「新增 1 条」在重试场景下不可复现。本文件所有 `d +1` 断言均按「不去重」写。 |
| B8 | 未解决 | **`previous` 超限行为未定**：说「最多 5 条」，未说第 7 次是丢最旧、还是 exit 2。 | design §4.2 timing（previous） | 建议冻结为「FIFO 丢最旧」，TC-TM-06 按此断言 `length===5`。 |
| B9 | 未解决 | **「重派 N 次」的 N 未定义**：是派发总次数还是额外次数；落 §6 的哪一小节（§6 是 AI 撰写段，脚本只能预填）。 | design §6 同一键重复派发、[report-template.md:72](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L72) | 建议冻结 N=`previous.length+1` 且由脚本写入 §6 事实块，TC-RP-04 再收紧为等式断言。 |
| B10 | 未解决 | **`--finish` 的「列出缺项」格式未冻结**：逐行文本、JSON 还是表格；测试只能断子串。 | design §5.3 rule-report --finish 守卫 | 建议给固定前缀（如 `缺项：`）并逐项一行，便于 TC-RD-08/09 稳定断言。 |
| B11 | 未解决 | **`--abandon` 的数据形态未定**：A3 与 AC13 只说「标记为 abandoned」，未说字段名（`abandonedAt`？`status`？）也未说是否清标记。 | design §7 AC13、design §10 A3 | 建议冻结字段（如 `"abandoned": true` + `abandonedAt`），TC-RD-11 已退让为 `/abandon/i` 宽松匹配。 |
| B12 | 未解决 | **缺失失败面**：① `timing/` 目录写失败（只读/无权限）；② `rule-report --finish` 与 `--abandon` 同时给；③ `exec-prompt --out` 指向不可写路径；④ 跨时区/夏令时的秒级误差；⑤ `deviations.json` 自身不可解析时 `record` 是否继续。 | design §6 失败面与边界、design §10 A2 | 建议在 §6 补 5 行失败面并各给退出码；TC-TM-10 已按「安全默认」推测为 exit 2，若实现选择其它码请回填。 |
| B13 | 未解决 | **夹具隔离缺口**：`rule-questions` 与 `rule-cross` 均无 `--root`（本次 Grep「`--root\|args.root`」→ `No matches found`；[rule-cross.mjs:30](file:///d:/Seed/retro-skills/scripts/rule-cross.mjs#L30)–[rule-cross.mjs:34](file:///d:/Seed/retro-skills/scripts/rule-cross.mjs#L34) 只认 `--rule/--model/--file/--out`）。 | design §2.1 rule-questions prompt、design §2.1 rule-cross | 建议两脚本都补 `--root`；否则 TC-QU-01/02 与 TC-XC-01/02/03 只能整仓复制（§A.5），「只写 tmp/」的反向证明变弱。 |
| B14 | **本轮已处理** | §4.1 已新增「适用范围」：退出码语义约束全部命令，`deviations.json` 只由 record/replay/ingest 写。 | design §4.1 退出码适用范围 | TC-EX-02（只验退出码、不断言 deviations）、TC-TM-11（元素层写 deviations）、TC-TM-12（precheck 不写 deviations）已按此对齐；§8.5 增「适用范围」行。 |
| B15 | 未解决 | **`--force` 是否连带删 timing 未定**：AC16 只说 `--if-rule-changed` 不删；`--force`（AC8 路径）对 `timing/` 的行为未写。 | design §7 AC16、design §7 AC8 | 建议明确「`--force` 与 `--all` 一样连 timing 一起删」或「只删证据、保留 timing」。TC-CL-10 只测非 `--force` 路径。 |
| B16 | **本轮已处理** | §4.1 契约表已补三行：`rule-cross packet`、`rule-cross ingest`、`rule-report --abandon`（含必填/可选/退出码）。 | design §4.1 rule-cross / --abandon 契约行 | TC-XC-01/02/03 与 TC-RD-11 的「覆盖」已补契约行锚；§6 总表同步。 |
| B17 | **本轮已处理** | §6 已新增「锚行号越界或指向不存在 → 归 precheck：exit 1，写 rejected submission，计 attempt」，并新增 AC17。 | design §6 锚行号越界或指向不存在、design §7 AC17 | TC-TM-12 已收敛为单分支（exit 1 + rejected + attempt +1 + deviations 不新增），原双分支判据删除；§8.1/§8.5/§8.6/§8.7 已映射 AC17。 |
