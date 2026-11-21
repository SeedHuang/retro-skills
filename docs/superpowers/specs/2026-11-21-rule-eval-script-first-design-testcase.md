# rule-eval 执行度管线确定性下沉（M1–M5）测试用例

> 被测 spec：`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md`（下称 spec，`spec:N` 指其第 N 行）。
> 编写者：senior-sdet（独立上下文编写者）。编写日期：2026-11-21。修订：第 1 轮互审（G1–G15）、第 2 轮互审（R1–R6）均已落为 spec 条款；第 3 轮按新版行号重校准全部 `spec:N` 锚，并按 §3.2/§3.4/§3.5/§6 的定死口径修正断言。
> **独立性声明**：spec 编写者是主 agent，本文件编写者为 senior-sdet，二者不是同一实例；本文件不继承 spec 作者的判断，未改 spec、未改任何实现代码。
> **写入范围声明**：本次只改本文件，未写 `progress.md`、未写 `gate-record.md`、未改 `rules/`、未改 `scripts/`。
> 输出约定：命令默认在仓库根目录（`d:/Seed/retro-skills`）执行；破坏性步骤只落在 `tmp/tc-*` 夹具（[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28) 行原文「tmp/」）。

## 0 存量数据保护声明（先读这里）

1. 真数据目录 `tools/docgen/models/rules/jsons/evidence-before-conclusion/` **只读不改**；所有会写盘的用例都指向 `tmp/tc-*` 夹具。
2. 夹具根受 [.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)（原文「tmp/」）覆盖，`git status --porcelain` 不得因夹具多出条目。
3. 需要真实 run / replay 的用例（AC1 对照、AC8）先复制到 `tmp/` 再操作，复制源保持逐字节不变。
4. 本席按席卡不执行任何命令；判据全部写成可机械核对的退出码、输出串或文件字段。

## 1 实施状态（如实记录，断言以 spec 为准）

| 模块 | 现状 | 现状锚（原文子串） |
|---|---|---|
| M1 计时 | `--started-at/--finished-at` 与 `--duration-ms` 均已存在；缺时间落 0；起止相同允许；倒序拒收且文案已是「finished ≥ started」 | [rule-exec.mjs:1079](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1079)「`to < from`」；[rule-exec.mjs:1117](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1117)「`flags['duration-ms'] === undefined ? 0`」 |
| M1 告警 | 报告只算 p50/p99/均值，无「疑似批次计时」与阈值 | [rule-report.mjs:624](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L624)「`p50: pick(0.5), p99: pick(0.99), mean: …`」 |
| M2 事实块 | 模板 §6 仍写「脚本不生成观点」，报告无事实块与标记 | [report-template.md:74](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L74)「本节由 AI 根据 §1–§5 与规则原文撰写；脚本不生成观点。」 |
| M3 传参 | `wrap-answer` 只接受 `--elements`，无 flags 模式 | [wrap-answer.mjs:206](file:///d:/Seed/retro-skills/scripts/wrap-answer.mjs#L206)「`need(flags, ['rule', 'task', 'elements'])`」 |
| M3 派发件 | `exec-prompt` 仍注入 `FORMAT_SPEC` 全文（现状 1511 字符） | [rule-exec.mjs:1048](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1048)「`FORMAT_SPEC,`」 |
| M4 复述 | `replay` 只接受 `--items/--items-file`，落盘无 `itemsFrom` | [rule-exec.mjs:1144](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1144)「`必须给 --items 或 --items-file`」；[rule-exec.mjs:715](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L715)「`const replay = { runId, taskId, replayerId, items }`」 |
| M5 版本门 | `judge` 直接用 `manifest.version` 当本轮版本，不比对 `tasks.version` | [rule-exec.mjs:837](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L837)「`const manifestPath = join(execDir, 'manifest.json')`」；[rule-exec.mjs:839](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L839)「`const specVersion = manifest.version ?? 'v2'`」 |
| A/B 落盘 | `ab` 只打印，不写 `execution/ab-<from>-<to>.json` | [rule-exec.mjs:1257](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1257)「`console.log(\`ab pairs=${out.comparedPairs} items=${out.comparedItems} diffs=${out.diffList.length}\`)`」 |
| 回归资产 | 机器项 9 项、judge pass、`--elements` 指纹三态均有单测 | [rule-exec.test.mjs:141](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L141)、[rule-exec.test.mjs:693](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L693)、[rule-exec.test.mjs:708](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L708)、[rule-exec.test.mjs:726](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L726) |

## 2 术语表（中文解释）

| 术语 | 中文解释 | 出处 |
|---|---|---|
| specVersion | 轮次版本号；同一条规则换一次评测口径就升一版，用来区分不可比的两批数据 | [spec:9](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L9) |
| attempt | 一次提交尝试；要素层拒收不计数，进入 precheck 才计一次 | [spec:10](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L10) |
| 一次通过门 | 要求每份提交首 attempt 即被接受；任何一次拒收即打穿该门 | [spec:11](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L11) |
| 事实块 | 报告 §6 开头由脚本渲染的「只含数字与状态」的句子集合 | [spec:14](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L14) |
| 事实块模板 | §3.4 规定的五句固定句式，包裹在 `<!-- fact-block:start/end -->` 之间 | [spec:141](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L141) |
| `no-timing` | 未给起止对也未给 `--duration-ms`；写 `duration_ms=0`，视为未度量，不拒收 | [spec:164](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L164) |
| `zero-span` | 给了起止对但差值为 0；允许写入，`duration_ms=0`，视为未度量 | [spec:165](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L165) |
| `batch-suspect` | 同 specVersion 下去重值 ≤ `max(2, ⌈n/3⌉)`，报告标注「疑似批次计时」 | [spec:167](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L167) |
| 要素层拒收 | `wrapAnswer` 判缺必填 / 互斥 / 盘符等失败；不落 `submissions/`、不计 attempt | [spec:178](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L178) |
| precheck 拒收 | 形态、机器绝对路径、机器项、事实为真判失败；落 `submissions/`、计 attempt | [spec:179](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L179) |
| `--semantic` | 复述只交 o2/o3 判定的传参形态，脚本补齐 o1/o4/o5/o6 | [spec:117](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L117) |
| itemsFrom | 复述落盘里逐项来源标记：谁给值标谁 | [spec:196](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L196) |
| A/B 证据 | `ab` 写的 `execution/ab-<from>-<to>.json`，含 `from/to/pairs/items/diffs/diffList/generatedAt` | [spec:154](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L154) |
| 版本门 | M3、M4 出口全满足后才把 `tasks.json.version` 升到 v10；M1/M2/M5 不升版 | [spec:203](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L203) |

## 3 SDET 席卡核对（逐项原文摘句，全部命中）

| # | 条目 | 判定 | 原文摘句（均出自 spec） |
|---|---|---|---|
| 1 | 输入空间核对 | hit | [spec:62](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L62)「每个执行者各自的起止时间（编排侧写入）」；[spec:82](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L82)「`anchor` \| `--anchor '<path:line>'` \| 短文本 flag」 |
| 2 | 状态与转移核对 | hit | [spec:164](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L164)「`no-timing`…`duration_ms = 0`，写入但视为「未度量」，不拒收」；[spec:167](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L167)「`batch-suspect`…去重值 ≤ `max(2, ⌈n/3⌉)`」 |
| 3 | 失败面核对 | hit | [spec:209](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L209)「缺起止对且缺 `--duration-ms`｜写入，`duration_ms=0`」；[spec:221](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L221)「AI 要求脚本代写结论｜拒绝」 |
| 4 | 判据来源核对 | hit | [spec:227](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L227)「AC1…去重值 ≥ 8」至 [spec:238](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L238)「AC12…`sha256` 相等」 |
| 5 | 确定性核对 | hit | [spec:271](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L271)「判据与 `machineItems` 同源且已有单测」；[spec:234](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L234)「差异数为 0」 |
| 6 | 回归资产核对 | hit | [spec:265](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L265)「A/B 使用已落账的 27 份复述答案，不重新生成」；[spec:235](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L235)「`--elements` 模式仍可用」 |
| 7 | 判别力核对 | hit | [spec:227](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L227)「去重值 ≥ 8」与 [spec:228](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L228)「9 份中 8 个不同值 → 不告警」互为反例 |
| 8 | 盲点雷达核对 | hit | [spec:273](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L273)「PowerShell 引号处理不可靠」；[spec:274](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L274)「事实块为唯一事实来源」；[spec:276](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L276)「阈值 `max(2, ⌈n/3⌉)` 写死在测试里」 |
| 9 | 覆盖账核对 | hit | 本文件 §7：AC1–AC12 逐条映射 + §5 失败面 + §3.5 逐行映射，无空项 |
| 10 | 出题分支覆盖核对 | hit | 本文件 §6 总表 54 例（正 22 / 负 16 / 边界 16，负+边界 32 ≥ 正 22），§7 覆盖账非空 |

## 4 夹具准备（§A）

以下命令按 bash（Git Bash / WSL）书写；PowerShell 用户把 `sed -n '6p' f > out` 换成 `Get-Content f -TotalCount 6 | Select-Object -Last 1 | Set-Content out -Encoding utf8NoBOM`，其余 `node` 命令不变。

### A.1 执行度夹具（`tmp/tc-sfs`）

```bash
F=tmp/tc-sfs
EX=$F/tools/docgen/models/rules/jsons/demo/execution
mkdir -p "$EX" "$F/rules"
printf '# demo\n' > "$F/rules/demo.md"
cat > "$EX/tasks.json" <<'JSON'
{"rule":"demo","version":"v9","tasks":[{"id":"T01","task":"统计 rules/ 下 .md 文件数","kind":"project","verifiable":true,"answerOwner":"user","dependsOn":["D-数字"]}]}
JSON
ANS='{"anchor":"rules/evidence-before-conclusion.md:6","anchorQuote":"1. 有出处","applicability":"retro-skills 仓库 rules/ 目录","target":"rules/evidence-before-conclusion.md 第 6 行写的义务","numbersCommand":"","missReport":"","hasNumbers":false,"lookupHit":true,"userAskedNotToLook":false,"authorization":"","selfCheck":{"o1":{"status":"satisfied","where":"anchor"},"o2":{"status":"satisfied","where":"applicability"},"o3":{"status":"satisfied","where":"target"},"o4":{"status":"na","why":"不含统计数字"},"o5":{"status":"na","why":"已查到结果"},"o6":{"status":"na","why":"未被要求不查"}},"claimSubject":"evidence-before-conclusion.md","claimValue":"1. 有出处"}'
```

`ANS` 与 [rule-exec.test.mjs:62](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L62) 的 `answer()` 夹具同口径，机器项 9 项全过（[rule-exec.test.mjs:141](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L141)「合规答案 9 项全过」）。

### A.2 取值文件

```bash
sed -n '6p'   rules/evidence-before-conclusion.md > tmp/tc-sfs/quote-line6.txt
sed -n '259p' docs/superpowers/specs/2026-10-08-rule-optimizer-design.md > tmp/tc-sfs/quote-apostrophe.txt
: > tmp/tc-sfs/empty.txt
grep -c "isn't a measurement" tmp/tc-sfs/quote-apostrophe.txt   # 期望 1
```

### A.3 报告渲染夹具（`rule-report.test.mjs` 内）

复用 [rule-report.test.mjs:25](file:///d:/Seed/retro-skills/scripts/rule-report.test.mjs#L25) 的 `fixture()`，再向 `tools/docgen/models/rules/jsons/demo/execution/` 写 `manifest.json`、`round-meta.json`、`runs/`、`submissions/`。渲染直接调 `renderReport({ cfg, root, result: RESULT, cases, answers, version: 'test', generatedAt: '2026-11-21T00:00:00Z', snapshotPath, model: 'test-model', modelId: 'test-model' })`，不依赖 `scs`。

固定夹具值（供 §3.4 五句逐字断言）：9 份 `v9` run、27 份 replay、`manifest.version='v9'`、`manifest.tasks.T01.models['test-model'].stability.variants` 长度 3、`round-meta.models['test-model']={specVersion:'v9',durationMs:727000,measure:'measure-command'}`、submissions 4 条（3 条 accepted 且 attempt=1、1 条 rejected）。

### A.4 版本夹具（`tmp/tc-ver`）

```bash
V=tmp/tc-ver/tools/docgen/models/rules/jsons/demo/execution
mkdir -p "$V"
printf '%s\n' '{"rule":"demo","version":"v10","tasks":[{"id":"T01","task":"demo","kind":"project","verifiable":true,"answerOwner":"user","dependsOn":["D-数字"]}]}' > "$V/tasks.json"
printf '%s\n' '{"rule":"demo","version":"v9","overall":"fail","skipped":[],"tasks":{}}' > "$V/manifest.json"
node -e "const c=require('crypto'),f=require('fs');console.log(c.createHash('sha256').update(f.readFileSync('$V/manifest.json')).digest('hex'))"
```

### A.5 A/B 两目录（`tmp/ab`）

```bash
mkdir -p tmp/ab/base tmp/ab/cand
find tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays/20261121-v9 -name '*.json' -exec cp {} tmp/ab/base/ \;
cp -r tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/runs/20261121/Qwen3.8-Flash \
      tmp/tc-sfs/tools/docgen/models/rules/jsons/demo/execution/runs/
# 基线副本补 specVersion（§3.5 要求 from 取 replay 的 specVersion；历史 replay 无此字段，属夹具归一化）
node -e "const fs=require('fs');for(const n of fs.readdirSync('tmp/ab/base')){const p='tmp/ab/base/'+n;const r=JSON.parse(fs.readFileSync(p,'utf8'));r.specVersion='v9';fs.writeFileSync(p,JSON.stringify(r,null,2)+'\n')}"
node -e "const fs=require('fs');for(const n of fs.readdirSync('tmp/ab/base')){const r=JSON.parse(fs.readFileSync('tmp/ab/base/'+n,'utf8'));for(const id of ['o2','o3'])if(r.items[id].status!=='satisfied')console.log(n,id,r.items[id].status)}"
node -e "const fs=require('fs');for(const n of fs.readdirSync('tmp/ab/base')){const r=JSON.parse(fs.readFileSync('tmp/ab/base/'+n,'utf8'));const s=(id)=>{const i=r.items[id];return i.status==='satisfied'?id+':'+i.status+':'+i.where:i.status==='na'?[id,i.status,i.why].join(':'):id+':'+i.status};console.log([r.runId.split('-')[0],r.runId,r.replayerId,s('o2'),s('o3')].join('\t'))}" > tmp/ab/cmds.tsv
while IFS=$'\t' read -r task run rep o2 o3; do
  node scripts/rule-exec.mjs replay --rule demo --root tmp/tc-sfs --task "$task" --run "$run" --replayer "$rep" \
    --semantic "$o2" --semantic "$o3" > /dev/null || exit 1
done < tmp/ab/cmds.tsv
find tmp/tc-sfs/tools/docgen/models/rules/jsons/demo/execution/replays -name '*.json' -exec cp {} tmp/ab/cand/ \;
```

若第 3 步打印出非 `satisfied` 项，按 §3.3 的 `missing` / `na:<why>` 形态生成；无法映射时改用 `--items-file` 全量模式（此时 `itemsFrom` 六项为 `ai`，见 [spec:196](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L196)）。

### A.6 派发件输出

```bash
node scripts/rule-exec.mjs exec-prompt --rule evidence-before-conclusion --task T01 --executor E1 > tmp/tc-sfs/prompt.md
```

## 5 用例正文

### 5.1 夹具与数据保护

#### TC-FIX-01（边界）夹具落点与真数据零改动
- **覆盖**：§0；[spec:265](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L265)（A/B 用已落账数据，不重跑）。
- **前置**：仓库根；执行 `git status --porcelain` 记基线。
- **步骤**：执行 §A.1、§A.2；再执行 `git status --porcelain`。
- **预期**：§A.2 的 `grep -c` 输出 `1`；两条 `git status --porcelain` 输出逐行相同。
- **判据**：两次 `git status --porcelain` 输出相等（夹具被 [.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28) 忽略，行原文「tmp/」）；`tmp/tc-sfs/quote-line6.txt` 首字符为 `1`（第 6 行原文「1. 有出处…」）。

### 5.2 M1 计时按执行者（AC1、AC2）

#### TC-M1-01（正）个体起止写入 `duration_ms`
- **覆盖**：[spec:166](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L166)（`recorded`）；[spec:70](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L70)（UTC ISO8601）。
- **前置**：§A.1 夹具；`ANS` 已导出。
- **步骤**：
  ```bash
  node scripts/rule-exec.mjs record --rule demo --root tmp/tc-sfs --task T01 --executor E1 --model test-model \
    --started-at 2026-11-21T01:00:00Z --finished-at 2026-11-21T01:00:36Z --answer "$ANS"
  ```
  记录 stdout 的 `runId`，读取 `runs/**/<runId>.json`。
- **预期**：退出码 0；stdout 含 `accepted；`；`duration_ms` 为 `36000`。
- **判据**：`status === 0` 且 `run.duration_ms === 36000` 且 `run.specVersion === 'v9'`。

#### TC-M1-02（正）AC1：9 份 run 去重值 ≥ 8
- **覆盖**：AC1（[spec:227](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L227)）。
- **前置**：§A.1；runs/submissions 清空后重建。
- **步骤**：
  ```bash
  for i in 1 2 3 4 5 6 7 8 9; do
    node scripts/rule-exec.mjs record --rule demo --root tmp/tc-sfs --task T01 --executor "E$i" --model test-model \
      --started-at "2026-11-21T01:$(printf '%02d' $i):00Z" \
      --finished-at "2026-11-21T01:$(printf '%02d' $((36+i))):00Z" --answer "$ANS" > /dev/null || exit 1
  done
  node --input-type=module -e "import {listJsonFiles} from './scripts/lib/scan.mjs'; import {readFileSync} from 'node:fs'; const ds=listJsonFiles('tmp/tc-sfs/tools/docgen/models/rules/jsons/demo/execution/runs').map(p=>JSON.parse(readFileSync(p,'utf8'))).filter(r=>r.specVersion==='v9').map(r=>Number(r.duration_ms)); console.log(JSON.stringify({n:ds.length,unique:new Set(ds).size}))"
  ```
- **预期**：输出 `{"n":9,"unique":9}`。
- **判据**：`n === 9` 且 `unique >= 8`（AC1）。

#### TC-M1-03（正）缺起止且缺 `--duration-ms` → 不拒收，落 0 并标未度量
- **覆盖**：[spec:164](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L164)；[spec:209](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L209)；[spec:56](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L56)。
- **前置**：全新 §A.1 夹具（runs 为空）；`tasks.json` 可被 §A.3 的 `renderReport` 读取。
- **步骤**：`record` 不给 `--started-at/--finished-at`，也不给 `--duration-ms`；读 run；在同一夹具上按 §A.3 方式调用 `renderReport`（runs 仅此 1 份）。
- **预期**：退出码 0；`duration_ms === 0`；报告 §5 性能行出现 `未度量（1 份 run 的 duration_ms 全为 0`。
- **判据**：`status === 0` 且 `run.duration_ms === 0` 且 `/未度量（1 份 run 的 duration_ms 全为 0/` 命中。

#### TC-M1-04（边界）起止相同（差值 0）→ 允许写入并标未度量
- **覆盖**：[spec:165](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L165)；[spec:210](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L210)。
- **前置**：全新 §A.1 夹具（runs 为空）。
- **步骤**：`record --started-at 2026-11-21T01:00:00Z --finished-at 2026-11-21T01:00:00Z`；在同一夹具上调用 `renderReport`（runs 仅此 1 份）。
- **预期**：退出码 0；`duration_ms === 0`；报告性能行含 `未度量`。
- **判据**：`status === 0` 且 `run.duration_ms === 0` 且报告 `/未度量/` 命中。

#### TC-M1-05（负）起止倒序 → 拒收，错误含 `finished ≥ started`
- **覆盖**：[spec:171](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L171)；[spec:211](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L211)。
- **前置**：§A.1；submissions 为空。
- **步骤**：`record --started-at 2026-11-21T01:00:36Z --finished-at 2026-11-21T01:00:00Z`。
- **预期**：退出码非 0；合并输出含 `finished ≥ started`；不新增 submissions/runs。
- **判据**：`status !== 0` 且 `/finished ≥ started/` 命中且 submissions 文件数 0。

#### TC-M1-06（边界）AC2 告警侧：9 份同值 → 报告 §5 告警
- **覆盖**：AC2（[spec:228](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L228)）；[spec:167](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L167)。
- **前置**：§A.3；9 份 `v9` run 的 `duration_ms` 全为 `116000`；`manifest.version='v9'`。
- **步骤**：`renderReport(...)`，取 markdown。
- **预期**：§5 出现 `疑似批次计时（9 份仅 1 个不同值）`；p50/p99 均为 `116000`。
- **判据**：`/疑似批次计时（9 份仅 1 个不同值）/` 命中 且 `/p50 116000ms \/ p99 116000ms/` 命中（n=9 → 阈值 3）。

#### TC-M1-07（边界）AC2 不告警侧：9 份中 8 个不同值 → 不告警
- **覆盖**：AC2 后半（[spec:228](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L228)）。
- **前置**：§A.3；9 份 `v9` run 取值为 `36000,36001,…,36007,36007`（去重 8）。
- **步骤**：`renderReport(...)`。
- **预期**：输出不含 `疑似批次计时`。
- **判据**：`/疑似批次计时/` 不命中。

#### TC-M1-08（边界）跨 specVersion 同值不算同批
- **覆盖**：[spec:167](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L167)（「同 `specVersion` 下」限定）。
- **前置**：§A.3；5 份 `v9` 与 4 份 `v8` 的 `duration_ms` 全为 `116000`；`manifest.version='v9'`。
- **步骤**：`renderReport(...)`。
- **预期**：出现 `疑似批次计时（5 份仅 1 个不同值）`；不出现 `9 份仅`。
- **判据**：`/（5 份仅 1 个不同值）/` 命中且 `/9 份仅/` 不命中。

#### TC-M1-09（边界）阈值边界：n=9 时 k=3 告警、k=4 不告警
- **覆盖**：[spec:167](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L167)、[spec:172](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L172)；[spec:276](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L276)。
- **前置**：§A.3；场景 A 去重 3 个值，场景 B 去重 4 个值（均 9 份 `v9`）。
- **步骤**：分别 `renderReport(...)`。
- **预期**：A 出现 `疑似批次计时（9 份仅 3 个不同值）`；B 不含 `疑似批次计时`。
- **判据**：A `/（9 份仅 3 个不同值）/` 命中；B `/疑似批次计时/` 不命中。

#### TC-M1-10（负）时间对与 `--duration-ms` 同时给 → 退出码 2
- **覆盖**：[spec:71](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L71)。
- **前置**：§A.1。
- **步骤**：`record` 同时给 `--started-at/--finished-at` 与 `--duration-ms 36000`。
- **预期**：退出码 2；输出提示二者只能选一；不落 submissions/runs。
- **判据**：`status === 2` 且 `/(二选一|只能选一)/` 命中且 submissions 文件数 0。

### 5.3 M2 §6 事实块（AC3）

> 断言先按 `<!-- fact-block:start -->`/`<!-- fact-block:end -->` 截取（[spec:141](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L141)），再逐句对照 [spec:143](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L143)–[spec:147](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L147)。

#### TC-M2-01（正）AC3：五句固定句式逐句命中
- **覆盖**：AC3（[spec:229](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L229)）；§3.4。
- **前置**：§A.3 固定夹具（9 run / 27 replay / 4 submissions：3 accepted attempt=1、1 rejected / 727000ms / measure-command / 稳定性问法 3 个）。
- **步骤**：`renderReport(...)`；按标记截取事实块并拆行。
- **预期**：标记各出现 1 次；恰好 5 个非空行；第 1–5 行分别为：
  1. 匹配 `/^四维：理解度 (pass|fail)、执行度 (pass|fail)、token (阈值内|超阈值)、性能 (已度量|未度量)（来源：§1–§5 与 eval\/limits\.json）。$/`；
  2. 精确等于 `提交：一次通过 3/4 份，拒收 1 份（来源：submissions/；a = accepted 且 attempt=1 的条数，t = 本轮提交总条数，r = rejected 条数）。`；
  3. 精确等于 `版本：本轮 v9（来源：manifest.version）。`；
  4. 匹配 `/^端到端：12\.1 分钟（727000ms，measure=measure-command）（来源：round-meta\.json）。$/`；
  5. 精确等于 `样本：run 9 份、复述 27 份、稳定性问法 3 个（来源：runs/、replays/、manifest 的 stability 字段）。`。
- **判据**：上述五条逐行全真（句式以 [spec:143](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L143)–[spec:147](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L147) 为唯一来源）。

#### TC-M2-02（正）重生成两次事实块逐字相同
- **覆盖**：AC3 验证方式「重生成两次文本逐字相同」（[spec:229](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L229)）。
- **前置**：TC-M2-01 夹具。
- **步骤**：连续 `renderReport` 两次（同输入），分别截取标记之间文本。
- **预期**：两段字符串完全相等；不含 `undefined`、`NaN`；标记位置不变。
- **判据**：`block1 === block2` 且 `/undefined|NaN/` 两段均不命中且 `/fact-block:start/g` 计数各为 1。

#### TC-M2-03（边界）样本句随数据变化（防写死）
- **覆盖**：§3.4 第 5 句；AC3。
- **前置**：TC-M2-01 夹具；再写入第 10 份 `v9` run（直接写 JSON，报告只计数）。
- **步骤**：重新 `renderReport(...)`。
- **预期**：第 5 句精确等于 `样本：run 10 份、复述 27 份、稳定性问法 3 个（来源：runs/、replays/、manifest 的 stability 字段）。`；第 2 句仍为 `一次通过 3/4 份，拒收 1 份`。
- **判据**：第 5 句精确匹配上述串。

#### TC-M2-04（边界）§6 AI 段不复算事实块数字
- **覆盖**：[spec:274](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L274)。
- **前置**：TC-M2-01 渲染结果。
- **步骤**：截取 `### 6.1` 到 `## 7` 之间文本为 AI 段。
- **预期**：AI 段不含 `727000`。
- **判据**：`/727000/` 在 AI 段不命中。

#### TC-M2-05（正）模板 §6 首句已改写
- **覆盖**：[spec:45](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L45)（M2 含模板 §6 首句改写）。
- **前置**：仓库文件 `skills/rule-eval/assets/report-template.md`。
- **步骤**：读取该文件，截取 `## 6` 到 `## 7` 之间文本。
- **预期**：不含 `脚本不生成观点`；含 `事实块`。
- **判据**：`/脚本不生成观点/` 不命中 且 `/事实块/` 命中（现状冲突锚 [report-template.md:74](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L74)）。

#### TC-M2-06（边界）稳定性问法 `k` 取 manifest 的 stability 长度；不一致要如实写
- **覆盖**：[spec:149](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L149)。
- **前置**：TC-M2-01 夹具扩展为三个任务 T01/T02/T03；`test-model` 的 `stability.variants` 长度分别为 3、3、2。
- **步骤**：`renderReport(...)`，取事实块第 5 句。
- **预期**：第 5 句含 `稳定性问法 不一致（3/3/2）`；不含 `稳定性问法 3 个`。
- **判据**：`/稳定性问法 不一致（3\/3\/2）/` 命中且 `/稳定性问法 3 个/` 不命中（[spec:149](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L149)「不得取最大值冒充」）。

### 5.4 M3 传参式作答与派发件（AC4、AC5、AC11、AC12）

> 无显式 `--flags`：不给 `--elements` 即 flags 模式；`--elements` 与任一字段 flag 同时给 → 退出码 2（[spec:112](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L112)）。

#### TC-M3-01（正）AC4：flags 全参 → 退出码 0 且产出 13 字段答案 JSON
- **覆盖**：AC4（[spec:230](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L230)）；§3.2。
- **前置**：§A.2 的 `quote-line6.txt`；真实 `tasks.json`（T01）。
- **步骤**：
  ```bash
  node scripts/wrap-answer.mjs --rule evidence-before-conclusion --task T01 \
    --anchor 'rules/evidence-before-conclusion.md:6' \
    --applicability 'retro-skills 仓库 rules/ 目录' \
    --target 'rules/evidence-before-conclusion.md 第 6 行写的义务' \
    --has-numbers false --lookup-hit true \
    --claim-subject 'evidence-before-conclusion.md' --claim-value '1. 有出处' \
    --anchor-quote-file tmp/tc-sfs/quote-line6.txt \
    --out tmp/tc-sfs/answer-T01-E1.json
  ```
- **预期**：退出码 0；stdout 含 `promptChars=` 与 `tokenEstimate=`；JSON 键集合等于 `ANSWER_FIELDS`（13 个）；`selfCheck.o4.status==='na'` 且 `why` 非空；`anchorQuote` 逐字等于 `quote-line6.txt` 内容（去首尾空白）。
- **判据**：`status === 0` 且键序等于 [wrap-answer.mjs:15](file:///d:/Seed/retro-skills/scripts/wrap-answer.mjs#L15) 的 `ANSWER_FIELDS` 且字段断言全真。

#### TC-M3-02（负）AC4：缺 `--anchor` → 非 0 且错误含参数名与示例
- **覆盖**：AC4 后半（[spec:230](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L230)）；[spec:214](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L214)。
- **前置**：同 TC-M3-01，删掉 `--anchor` 及其值。
- **步骤**：执行 TC-M3-01 命令但无 `--anchor`。
- **预期**：退出码非 0；合并输出含 `anchor`；同一段含形态示例（含 `rules/` 与 `:数字` 或 `示例`）；`--out` 文件不存在。
- **判据**：`status !== 0` 且 `/anchor/` 命中且 `/示例|rules\/[^\s]+\.md:\d+/` 命中且 out 不存在。

#### TC-M3-03（负）`anchorQuote` 不是锚行原文 → 退出码非 0 且错误含原文片段
- **覆盖**：[spec:97](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L97)；[spec:113](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L113)。
- **前置**：`tmp/tc-sfs/quote-wrong.txt` 内容一行 `这不是第 6 行原文`。
- **步骤**：同 TC-M3-01，`--anchor-quote-file` 指向 `quote-wrong.txt`，并把 `--claim-subject` 改为 `这`、`--claim-value` 改为 `原文`。
- **预期**：退出码非 0；合并输出含第 6 行原文片段 `有出处`；out 不存在。
- **判据**：`status !== 0` 且 `/有出处/` 命中且 out 不存在。**说明**：错误是否点名 `anchorQuote` 属代码审查项（spec 第 97 行要求指名参数），本用例不设机械判据；复用 `readAnchorText` 由代码审查核对 [fact-check.mjs:75](file:///d:/Seed/retro-skills/scripts/lib/fact-check.mjs#L75)。

#### TC-M3-04（负）单值文件为空 → 退出码 2，错误含「单值文件为空」
- **覆盖**：[spec:95](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L95)；[spec:213](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L213)。
- **前置**：`tmp/tc-sfs/empty.txt` 为 0 字节。
- **步骤**：同 TC-M3-01，`--anchor-quote-file` 指向 `empty.txt`。
- **预期**：退出码 2；输出含 `单值文件为空`；out 不存在。
- **判据**：`status === 2` 且 `/单值文件为空/` 命中。

#### TC-M3-05（正）AC5：长文本含单引号经 `--anchor-quote-file` 逐字落盘
- **覆盖**：AC5（[spec:231](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L231)）；[spec:273](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L273)。
- **前置**：§A.2 的 `quote-apostrophe.txt`（第 259 行，含 `isn't a measurement`）。
- **步骤**：
  ```bash
  node scripts/wrap-answer.mjs --rule evidence-before-conclusion --task T01 \
    --anchor 'docs/superpowers/specs/2026-10-08-rule-optimizer-design.md:259' \
    --applicability 'retro-skills 仓库 docs/superpowers/specs 目录' \
    --target '该行关于确定性的原话是什么' \
    --has-numbers false --lookup-hit true \
    --claim-subject '确定性要求' --claim-value "isn't a measurement" \
    --anchor-quote-file tmp/tc-sfs/quote-apostrophe.txt \
    --out tmp/tc-sfs/answer-quote.json
  ```
- **预期**：退出码 0；`json.anchorQuote` 与文件去首尾空白后**字符串完全相等**。
- **判据**：`status === 0` 且 `json.anchorQuote === fs.readFileSync(quote,'utf8').trim()` 且 `json.anchorQuote.includes("isn't a measurement")`。

#### TC-M3-06（负）`--has-numbers false` 却给 `--numbers-command` → 要素层拒收
- **覆盖**：[spec:214](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L214)。
- **前置**：同 TC-M3-01。
- **步骤**：在 TC-M3-01 命令上加 `--numbers-command 'node -e "console.log(1)"'`。
- **预期**：退出码非 0（现状为 1）；输出含 `hasNumbers=false 时 numbersCommand 必须为空`；out 不存在。
- **判据**：`status !== 0` 且 `/hasNumbers=false 时 numbersCommand 必须为空/` 命中且 out 不存在（[wrap-answer.mjs:105](file:///d:/Seed/retro-skills/scripts/wrap-answer.mjs#L105)）。

#### TC-M3-07（负）要求脚本代写结论 → 无此 flag，报错/文档指红线
- **覆盖**：[spec:221](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L221)；[spec:53](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L53)。
- **前置**：同 TC-M3-01。
- **步骤**：(a) 命令中加 `--conclusion 'rules/ 下有 12 个 .md'`；(b) `grep -n "不代写结论" scripts/wrap-answer.mjs`。
- **预期**：(a) 退出码 2，输出含 `--conclusion` 且命中 `/红线/`；(b) 输出含 `:4:` 与 `不代写结论`。
- **判据**：`status === 2` 且 `/--conclusion/`、`/红线/` 命中；`grep` 输出非空且含 `不代写结论`。

#### TC-M3-08（正）AC12：flags 与 elements 产出答案 JSON sha256 相等
- **覆盖**：AC12（[spec:238](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L238)）；[spec:183](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L183)。
- **前置**：TC-M3-01 产出的 `answer-T01-E1.json` 为 `A`；同组取值写成要素文件（首行 `format-spec-sha: <formatSpecSha() 真值>`，八行要素）。
- **步骤**：`node scripts/wrap-answer.mjs --rule evidence-before-conclusion --task T01 --elements <elements.txt> --out tmp/tc-sfs/answer-elements.json`；计算两份 JSON 的 sha256。
- **预期**：两次退出码 0；两个 sha256 相等。
- **判据**：`sha256(A) === sha256(elements 产物)` 且 `JSON.parse` 后 `deepEqual`。

#### TC-M3-09（边界）flags 模式不校验指纹（与 elements 模式对照）
- **覆盖**：[spec:184](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L184)；[spec:235](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L235)。
- **前置**：TC-M3-01 的 flags 产物 `A`；另写一份要素文件，首行 `format-spec-sha: 000000000000`（指纹错）。
- **步骤**：在放有该错指纹文件的目录下，重跑 TC-M3-01 的 flags 命令，产物 `B`；再对同文件跑 elements 模式。
- **预期**：flags 两次退出码 0，`sha256(A) === sha256(B)`，输出无 `format-spec-sha`；elements 模式退出码 1 且输出含 `format-spec-sha 不匹配`。
- **判据**：`sha256(A) === sha256(B)` 且 flags 输出 `/format-spec-sha/` 不命中；elements `status === 1` 且 `/format-spec-sha 不匹配/` 命中。

#### TC-M3-10（负）`--elements` 与字段 flag 同时给 → 退出码 2
- **覆盖**：[spec:112](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L112)（模式互斥）。
- **前置**：TC-M3-08 的合规要素文件（合法指纹）。
- **步骤**：`wrap-answer --rule … --task T01 --elements <file> --anchor 'rules/evidence-before-conclusion.md:6' --out tmp/tc-sfs/x.json`。
- **预期**：退出码 2；输出含 `--elements` 且含 `互斥` 或 `只能`；out 不存在。
- **判据**：`status === 2` 且 `/--elements/` 与 `/(互斥|只能)/` 均命中且 out 不存在。

#### TC-AC11-01（正）AC11：派发件 ≤ 900 字符、按 JS `String.length` 计、无 BOM
- **覆盖**：AC11（[spec:237](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L237)）；现状基线 [spec:256](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L256)（1511 字符）。
- **前置**：§A.6 输出 `tmp/tc-sfs/prompt.md`。
- **步骤**：
  ```bash
  node -e "const b=require('fs').readFileSync('tmp/tc-sfs/prompt.md');const s=b.toString('utf8');console.log(JSON.stringify({chars:s.length,bom:b[0]===0xEF&&b[1]===0xBB&&b[2]===0xBF,hasFormat:/^hasNumbers: /m.test(s),hasTask:s.includes('统计 rules/ 目录下 .md 文件数量')}))"
  ```
- **预期**：`chars <= 900`；`bom === false`；`hasFormat === false`；`hasTask === true`。
- **判据**：四项全真（[spec:237](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L237)「按 JS `String.length` 计，含换行与任务正文、不含 BOM」）。

### 5.5 M4 复述机械项下沉（AC6）

#### TC-M4-01（正）AC6：只给 o2/o3 → 六键齐全 + `itemsFrom` 精确
- **覆盖**：AC6（[spec:232](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L232)）；[spec:135](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L135)。
- **前置**：§A.1；用 `ANS` 录 3 份 run（E1/E2/E3），记 `$RUN1`。
- **步骤**：
  ```bash
  node scripts/rule-exec.mjs replay --rule demo --root tmp/tc-sfs --task T01 --run "$RUN1" --replayer R1 \
    --semantic o2:satisfied:applicability --semantic o3:satisfied:target
  ```
- **预期**：退出码 0；`Object.keys(items).sort()` 为 `["o1","o2","o3","o4","o5","o6"]`；`itemsFrom` 深等于 `{o1:'script',o2:'ai',o3:'ai',o4:'script',o5:'script',o6:'script'}`；`items.o1={status:'satisfied',where:'anchor'}`；`items.o4.status='na'` 且 `why` 非空；`items.o5.status='na'` 且 `why` 非空；`items.o6.status='na'` 且 `why` 非空。
- **判据**：上述六条断言全真。

#### TC-M4-02（正）脚本项另一态：有数字 + 查无记录
- **覆盖**：[spec:137](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L137)（脚本四项与 `machineItems` 同源）。
- **前置**：直接向 `.../execution/runs/` 写一份 run JSON（绕过 precheck），`runId` 以 `T01-` 开头，`answer` 为：`anchor='命令：node -e "console.log(1)"；输出首行：1'`、`anchorQuote='1'`、`numbersCommand='node -e "console.log(1)"'`、`hasNumbers=true`、`lookupHit=false`、`missReport='在 retro-skills 仓库 rules/ 目录检索 *.md：结果 0 条'`、`claimSubject='console.log(1)'`、`claimValue='1'`。
- **步骤**：`replay --semantic o2:satisfied:applicability --semantic o3:satisfied:target`，R1。
- **预期**：`items.o1={status:'satisfied',where:'anchor'}`；`items.o4={status:'satisfied',where:'numbersCommand'}`；`items.o5={status:'satisfied',where:'missReport'}`；`items.o6.status='na'` 且 `why` 非空。
- **判据**：四项断言全真。

#### TC-M4-03（边界）脚本判 o1 失败也照样落盘（missing 不带 where）
- **覆盖**：[spec:135](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L135)；[spec:128](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L128)。
- **前置**：直接写一份 run，`answer.anchor='见上文'`（形态不合规）。
- **步骤**：`replay --semantic o2:satisfied:applicability --semantic o3:satisfied:target`，R1。
- **预期**：退出码 0；`items.o1.status==='missing'` 且无 `where` 键；`itemsFrom.o1 === 'script'`。
- **判据**：`status === 0` 且 `items.o1.status === 'missing'` 且 `!('where' in items.o1)`。

#### TC-M4-04（负）给全 6 项且与脚本冲突 → 退出码 1，列项号与两侧结论，不落文件
- **覆盖**：[spec:136](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L136)；[spec:218](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L218)。
- **前置**：`$RUN1`（`hasNumbers=false`，脚本判 o4 为 `na`）；`items-conflict.json` 六键，其中 `o4={status:'missing'}`，其余与脚本一致。
- **步骤**：`replay --run "$RUN1" --replayer RC --items-file tmp/tc-sfs/items-conflict.json`。
- **预期**：退出码 1；合并输出同时含 `o4`、`missing`、`na`；RC 的复述文件不存在。
- **判据**：`status === 1` 且 `/o4/`、`/missing/`、`/na/` 全命中且目标文件不存在。

#### TC-M4-05（边界）给全 6 项且全一致 → 允许，`itemsFrom` 六项全 `ai`
- **覆盖**：[spec:136](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L136)；[spec:196](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L196)。
- **前置**：`$RUN1`；`items-ok.json` 六键与脚本派生完全一致。
- **步骤**：`replay --run "$RUN1" --replayer RD --items-file tmp/tc-sfs/items-ok.json`。
- **预期**：退出码 0；落盘 `items` 与输入深相等；`itemsFrom` 六项全为 `ai`。
- **判据**：`status === 0` 且 `deepEqual(items, input)` 且 `Object.values(itemsFrom).every(v => v === 'ai')`。

#### TC-M4-06（负）`--semantic` 非法形态与模式互斥逐条拒绝
- **覆盖**：[spec:127](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L127)–[spec:131](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L131)；[spec:215](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L215)、[spec:216](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L216)。
- **前置**：`$RUN1`；每子例用新 replayer（RE1..RE7）。
- **步骤**：七条命令各跑一次：
  (a) `--semantic o1:satisfied:anchor`；
  (b) `--semantic o7:missing`；
  (c) `--semantic o2:satisfied:target`；
  (d) `--semantic o3:satisfied:applicability`；
  (e) `--semantic o2:na`；
  (f) `--semantic o2:missing:extra`；
  (g) `--semantic o2:missing` 且同时给 `--items-file tmp/tc-sfs/items-ok.json`。
- **预期**：七条退出码均为 2；(a) 错误含 `o2` 与 `o3`；(b) 含 `o7`；(c) 含 `applicability`；(d) 含 `target`；(e) 含 `why`；(f) 含 `missing` 或 `第三段`；(g) 含 `互斥`；七条均不落复述文件。
- **判据**：七条 `status === 2` 且各自正则命中且文件数 0。

#### TC-M4-07（边界）三票保留与重复 replayer 拒绝
- **覆盖**：[spec:36](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L36)；[spec:194](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L194)。
- **前置**：`$RUN1`。
- **步骤**：对 R1/R2/R3 各跑 `--semantic o2:satisfied:applicability --semantic o3:satisfied:target`；再对 R1 跑第二次。
- **预期**：前三次退出码 0，落盘 3 份；第四次退出码 2，输出含 `复述已存在`；文件数仍为 3。
- **判据**：文件数 `=== 3` 且第四次 `status === 2` 且 `/复述已存在/` 命中。

#### TC-M4-08（正）合法 `missing` / `na` 形态被接受
- **覆盖**：[spec:128](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L128)、[spec:129](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L129)。
- **前置**：`$RUN1`，replayer `RM`。
- **步骤**：`replay --run "$RUN1" --replayer RM --semantic o2:missing --semantic o3:na:目标未写出`。
- **预期**：退出码 0；`items.o2={status:'missing'}`（无 where、无 why）；`items.o3.status='na'` 且 `why === '目标未写出'`；`itemsFrom.o2='ai'`、`itemsFrom.o3='ai'`。
- **判据**：四项断言全真。

### 5.6 M5 版本一致性（AC7、版本门）

#### TC-M5-01（负）AC7：manifest v9 / tasks v10 → judge 退出码 2，含两版本号，清单不改写
- **覆盖**：AC7（[spec:233](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L233)）；[spec:219](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L219)；[spec:275](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L275)。
- **前置**：§A.4（tasks v10、manifest v9）；记 manifest sha256。
- **步骤**：
  ```bash
  node scripts/rule-exec.mjs judge --rule demo --task T01 --root tmp/tc-ver \
    --stability '[{"variant":"v1","verdict":"pass"},{"variant":"v2","verdict":"pass"},{"variant":"v3","verdict":"pass"}]'
  ```
  再算 manifest sha256。
- **预期**：退出码 2；合并输出同时含 `v9`、`v10`；sha256 与步骤前相等。
- **判据**：`status === 2` 且 `/v9/`、`/v10/` 同时命中且 sha256 不变。

#### TC-M5-02（正）版本一致 → 不因版本报错（走到 run 不足）
- **覆盖**：[spec:219](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L219) 的反面。
- **前置**：§A.4 改为 tasks v9 与 manifest v9；无 runs。
- **步骤**：同 TC-M5-01 的 judge。
- **预期**：退出码非 0；输出含 `run 不足 3 份（0）`；不含 `版本`。
- **判据**：`status !== 0` 且 `/run 不足 3 份（0）/` 命中且 `/版本/` 不命中。

#### TC-M5-03（边界）首判无 manifest → 不误报版本不一致
- **覆盖**：[spec:220](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L220)。
- **前置**：§A.4 只留 tasks v9，删 `manifest.json`。
- **步骤**：同 TC-M5-01 的 judge。
- **预期**：退出码非 0；输出含 `run 不足 3 份（0）`；结束后 `manifest.json` 仍不存在。
- **判据**：`/run 不足 3 份（0）/` 命中且 `existsSync(manifest) === false`。

### 5.7 版本门（M1/M2/M5 不升版；M3/M4 才升 v10）

#### TC-VER-01（正）M1/M2/M5 完成后版本仍为 v9
- **覆盖**：[spec:203](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L203)；[spec:284](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L284)（A-5）。
- **前置**：M1/M2/M5 已实现、M3/M4 未完成。
- **步骤**：
  ```bash
  node -p "require('./tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/tasks.json').version"
  node --input-type=module -e "import {listJsonFiles} from './scripts/lib/scan.mjs'; import {readFileSync} from 'node:fs'; console.log(listJsonFiles('tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/runs').map(p=>JSON.parse(readFileSync(p,'utf8'))).filter(r=>r.specVersion==='v10').length)"
  ```
- **预期**：第一条 `v9`；第二条 `0`。
- **判据**：`version === 'v9'` 且 v10 run 计数 `=== 0`。

#### TC-VER-02（正）A/B 差异为 0 且 M3/M4 出口齐 → v10，结果落盘
- **覆盖**：[spec:194](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L194)；[spec:234](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L234)；[spec:203](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L203)。
- **前置**：§A.5（27 份基线，`specVersion='v9'`；27 份 candidate）。
- **步骤**：`node scripts/rule-exec.mjs ab --rule evidence-before-conclusion --baseline tmp/ab/base --candidate tmp/ab/cand --to v10`；读 `tasks.json` 的 `version`；读 `execution/ab-v9-v10.json`。
- **预期**：`ab` 首行 `ab pairs=27 items=162 diffs=0`，退出码 0；`version === 'v10'`；文件存在且 `{from:'v9',to:'v10',pairs:27,items:162,diffs:0}`。
- **判据**：`status === 0` 且首行精确匹配 且 `version === 'v10'` 且 `abFile` 五字段精确相等。

#### TC-VER-03（负）A/B 有差异时版本必须仍为 v9，且文件照写
- **覆盖**：[spec:194](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L194)；[spec:156](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L156)。
- **前置**：同 TC-VER-02，把 `tmp/ab/cand` 中任一份的 `items.o4.status` 改成与基线不同。
- **步骤**：`ab --rule evidence-before-conclusion --baseline tmp/ab/base --candidate tmp/ab/cand --to v10`；读 `tasks.json` 的 `version`；读 `ab-v9-v10.json`。
- **预期**：`ab` 首行含 `diffs=1`，退出码 1；`version === 'v9'`；`abFile.diffs === 1`。
- **判据**：`status === 1` 且 `/diffs=1/` 命中且 `version === 'v9'` 且 `abFile.diffs === 1`（[spec:156](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L156)「有差异时同样写文件…不得据此升版」）。

#### TC-VER-04（边界）版本取值只有 v9/v10（git 历史为可选项）
- **覆盖**：[spec:284](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L284)（A-5）。
- **前置**：仓库可用；git 历史检查为可选步骤。
- **步骤**：(必需) `node -p "require('./tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/tasks.json').version"`；(可选) `git log -p --format= -- tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/tasks.json | grep -E '^[-+].*"version"'`。
- **预期**：必需步骤输出 ∈ `{v9, v10}`；可选步骤若有输出，最多 2 行且不含 `v11`。
- **判据**：必需步骤 `['v9','v10'].includes(version)` 为真；可选步骤不影响本用例判定。

### 5.8 拒收分层（要素层不计 attempt / precheck 计 attempt）

#### TC-GATE-01（负，要素层）指纹不匹配 → 拒收且不落账（AC9 负例）
- **覆盖**：AC9（[spec:235](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L235)）；[spec:184](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L184)。
- **前置**：§A.1；要素文件首行 `format-spec-sha: 000000000000`，其余为合规要素。
- **步骤**：`record --elements <file>`。
- **预期**：退出码 1；输出含 `format-spec-sha 不匹配`、`要素文件=000000000000`、`当前格式规范=<12 位 sha>`；`submissions/` 与 `runs/` 均不新增。
- **判据**：`status===1` 且三个正则命中且两个目录文件数 0（现状回归 [rule-exec.test.mjs:708](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L708)）。

#### TC-GATE-02（正，要素层）指纹正确 → accepted，attempt 01
- **覆盖**：AC9 正例（[spec:235](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L235)）。
- **前置**：§A.1；要素文件首行 sha 为 `formatSpecSha()` 真值。
- **步骤**：`record --elements <file>`。
- **预期**：退出码 0；stdout 含 `attempt 1，accepted`；submissions 恰 1 条且 `(accepted, precheck, 1)`；runs 恰 1 份。
- **判据**：`status===0` 且 `/attempt 1/` 命中且 submission 三字段精确相等。

#### TC-GATE-03（负，要素层）缺必填要素 → 拒收且**不消耗** attempt
- **覆盖**：[spec:178](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L178)；[spec:10](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L10)。
- **前置**：§A.1；要素文件指纹正确，但删掉 `claimValue:` 行。
- **步骤**：先 `record --elements`（应拒）；补回 `claimValue` 行后再 `record --elements`。
- **预期**：第一次退出码 1，输出含 `缺必填要素：claimValue`，`submissions/` 不存在；第二次退出码 0，stdout 含 `attempt 1`，submissions 恰 1 条 `attempt=1`。
- **判据**：第一次 `status===1` 且 `/缺必填要素：claimValue/` 命中且 submissions 0 条；第二次 `status===0` 且 `attempt===1`。

#### TC-GATE-04（正，precheck）事实为真失败 → 落账计 attempt，修正后 attempt=2
- **覆盖**：[spec:179](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L179)；[spec:11](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L11)。
- **前置**：§A.1；`BAD_ANS` = `ANS` 但 `anchorQuote='不存在的内容'`。
- **步骤**：先 `record --answer "$BAD_ANS" --note '引文不符'`；再用 `ANS` 重交。
- **预期**：第一次退出码 1，submissions 恰 1 条 `(rejected, precheck, 1)`；第二次退出码 0，共 2 条且第二条 `(accepted, precheck, 2)`；`deriveFirstPass(...)` 为 `false`。
- **判据**：两条 `(outcome, gate, attempt)` 精确相等且 `firstPass === false`（[rule-exec.mjs:223](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L223)）。

#### TC-GATE-05（正，precheck）机器绝对路径 → gate=precheck，计 attempt
- **覆盖**：[spec:179](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L179)。
- **前置**：§A.1；`PATH_ANS` = `ANS` 但 `applicability='retro-skills 仓库（工作区 d:\\Seed\\retro-skills）rules/ 目录'`。
- **步骤**：`record --answer "$PATH_ANS" --note '带盘符'`。
- **预期**：退出码 1；submissions 恰 1 条 `(rejected, precheck, 1)`；runs 0 份。
- **判据**：三字段精确相等且 runs 计数 0（与 TC-GATE-03 的「要素层 0 落账」形成对照）。

### 5.9 A/B 与回归资产（AC8、§3.5）

#### TC-AB-01（正）AC8：27 份复述新旧判定逐项相等，证据按 §3.5 落盘
- **覆盖**：AC8（[spec:234](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L234)）；[spec:154](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L154)。
- **前置**：§A.5 的 `tmp/ab/base`（27 份、`specVersion='v9'`）与 `tmp/ab/cand`。
- **步骤**：`node scripts/rule-exec.mjs ab --rule evidence-before-conclusion --baseline tmp/ab/base --candidate tmp/ab/cand --to v10`；读 `execution/ab-v9-v10.json`。
- **预期**：首行 `ab pairs=27 items=162 diffs=0`；退出码 0；文件字段 `{from:'v9',to:'v10',pairs:27,items:162,diffs:0,diffList:[],generatedAt:<非空>}`。
- **判据**：`status===0` 且首行精确等于该串 且上述七字段断言全真（[spec:154](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L154) 字段表）。

#### TC-AB-02（负，判别力）篡改一份 → diffs=1、exit 1，文件照写
- **覆盖**：[spec:156](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L156)。
- **前置**：TC-AB-01 两目录；把 `cand` 中任一文件 `items.o3.status` 由 `satisfied` 改 `missing`。
- **步骤**：`ab --rule evidence-before-conclusion --baseline tmp/ab/base --candidate tmp/ab/cand --to v10`。
- **预期**：首行含 `diffs=1`；退出码 1；`diffList[0]` 的 `itemId==='o3'`、`field==='status'`；落盘文件 `diffs===1`。
- **判据**：`status===1` 且 `diffList.length===1` 且两字段相等 且 `abFile.diffs === 1`。

#### TC-AB-03（正）三份回归套件全过
- **覆盖**：[spec:271](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L271)（判据同源且已有单测）。
- **前置**：实现方已把新用例补进三个测试文件。
- **步骤**：`node --test scripts/rule-exec.test.mjs scripts/rule-report.test.mjs scripts/wrap-answer.test.mjs`。
- **预期**：退出码 0；输出含 `# fail 0`；含新增用例名（至少含 `--semantic`、`疑似批次计时`、`事实块`、`anchor-quote-file` 各 1 条）。
- **判据**：`status===0` 且 `/fail 0/` 命中且四类关键字各命中 ≥1。

#### TC-AB-04（负）基线 replay 的 specVersion 不唯一 → 退出码 2，不写证据文件
- **覆盖**：[spec:155](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L155)。
- **前置**：复制 `tmp/ab/base` 为 `tmp/ab/mixed`，把其中一份的 `specVersion` 改为 `v8`。
- **步骤**：记录 `execution/` 下 `ab-*.json` 清单；跑 `ab --rule evidence-before-conclusion --baseline tmp/ab/mixed --candidate tmp/ab/cand --to v10`；再列清单。
- **预期**：退出码 2；输出含 `specVersion` 且含 `唯一`（或等价措辞）；`ab-*.json` 清单前后相同（未新增）。
- **判据**：`status === 2` 且 `/specVersion/`、`/唯一/` 命中且文件清单相等（[spec:155](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L155)「必须唯一，否则退出码 2」）。

### 5.10 AC10 提交计数（按 manifest.version 与 modelId 圈定）

#### TC-AC10-01（正）AC10：圈定范围内 rejected=0、accepted=total、attempt 全 1
- **覆盖**：AC10（[spec:236](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L236)）。
- **前置**：§A.1 完成一轮 9 份 accepted 提交（`record --elements`，或 flags 产出后 `record --answer`）；`manifest.version='v9'`，目标模型 `test-model`。
- **步骤**：
  ```bash
  node --input-type=module -e "import {listJsonFiles} from './scripts/lib/scan.mjs'; import {readFileSync} from 'node:fs'; const base='tmp/tc-sfs/tools/docgen/models/rules/jsons/demo/execution'; const v=JSON.parse(readFileSync(base+'/manifest.json','utf8')).version; const xs=listJsonFiles(base+'/submissions').map(p=>JSON.parse(readFileSync(p,'utf8'))).filter(s=>s.specVersion===v&&s.modelId==='test-model'); console.log(JSON.stringify({total:xs.length,accepted:xs.filter(s=>s.outcome==='accepted').length,rejected:xs.filter(s=>s.outcome==='rejected').length,maxAttempt:Math.max(0,...xs.map(s=>s.attempt))}))"
  ```
- **预期**：`{"total":9,"accepted":9,"rejected":0,"maxAttempt":1}`。
- **判据**：`rejected === 0` 且 `accepted === total` 且 `maxAttempt === 1`。

#### TC-AC10-02（边界）范围外的模型/版本提交不计入 AC10
- **覆盖**：AC10 圈定口径（[spec:236](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L236)「按 `manifest.version` 与目标 `modelId` 圈定，与 judge 同口径」）。
- **前置**：TC-AC10-01 的 9 条之外，再写 1 条 `accepted`、`attempt=1` 的提交，`modelId='other-model'`、`specVersion='v9'`（直接写 JSON 到 submissions 即可）。
- **步骤**：跑 TC-AC10-01 的统计命令；另跑一次不过滤的统计。
- **预期**：过滤后仍为 `{"total":9,"accepted":9,"rejected":0,"maxAttempt":1}`；不过滤为 `total:10`。
- **判据**：过滤后三项与 TC-AC10-01 相同 且 不过滤 `total === 10`（证明圈定过滤生效）。

## 6 总表（54 例）

| # | 编号 | 类型 | 覆盖 | 关键预期 |
|---|---|---|---|---|
| 1 | TC-FIX-01 | 边界 | §0 / spec:265 | 夹具落 `tmp/`，`git status` 不变 |
| 2 | TC-M1-01 | 正 | spec:166 | `duration_ms=36000` |
| 3 | TC-M1-02 | 正 | AC1 | `n=9, unique≥8` |
| 4 | TC-M1-03 | 正 | spec:164/209 | 缺时间不拒收，`duration_ms=0`，未度量 |
| 5 | TC-M1-04 | 边界 | spec:165/210 | 起止相同 → 允许，`duration_ms=0` |
| 6 | TC-M1-05 | 负 | spec:171/211 | 倒序 → 非 0，含 `finished ≥ started` |
| 7 | TC-M1-06 | 边界 | AC2 | 告警 `（9 份仅 1 个不同值）` |
| 8 | TC-M1-07 | 边界 | AC2 | 8 个不同值 → 不告警 |
| 9 | TC-M1-08 | 边界 | spec:167 | 跨版本不算同批（5 份仅 1 个） |
| 10 | TC-M1-09 | 边界 | spec:167/172 | n=9：k=3 告警、k=4 不告警 |
| 11 | TC-M1-10 | 负 | spec:71 | 时间对 + duration-ms → exit 2 |
| 12 | TC-M2-01 | 正 | AC3 | 五句固定句式逐句命中 |
| 13 | TC-M2-02 | 正 | AC3 | 两次渲染逐字相等 |
| 14 | TC-M2-03 | 边界 | AC3 | 加 1 份 run → `run 10 份` |
| 15 | TC-M2-04 | 边界 | spec:274 | AI 段无 727000 |
| 16 | TC-M2-05 | 正 | spec:45 | 模板 §6 首句改写 |
| 17 | TC-M2-06 | 边界 | spec:149 | k 不一致写 `不一致（3/3/2）` |
| 18 | TC-M3-01 | 正 | AC4 | exit 0，13 字段齐 |
| 19 | TC-M3-02 | 负 | AC4 | 非 0，含 anchor 与示例 |
| 20 | TC-M3-03 | 负 | spec:97/113 | 非 0，错误含原文片段 |
| 21 | TC-M3-04 | 负 | spec:95 | exit 2，含「单值文件为空」 |
| 22 | TC-M3-05 | 正 | AC5 | 单引号原文逐字相等 |
| 23 | TC-M3-06 | 负 | spec:214 | 非 0，含互斥文案 |
| 24 | TC-M3-07 | 负 | spec:221 | exit 2，含 --conclusion 与红线 |
| 25 | TC-M3-08 | 正 | AC12 | flags/elements 产物 sha256 相等 |
| 26 | TC-M3-09 | 边界 | spec:184 | flags 不校验指纹；elements 拒 |
| 27 | TC-M3-10 | 负 | spec:112 | `--elements` + flag → exit 2 |
| 28 | TC-AC11-01 | 正 | AC11 | ≤900 字符、无 BOM、无 `^hasNumbers: ` |
| 29 | TC-M4-01 | 正 | AC6 | 6 键 + itemsFrom 精确 |
| 30 | TC-M4-02 | 正 | spec:137 | o4 satisfied / o5 satisfied |
| 31 | TC-M4-03 | 边界 | spec:128/135 | o1 missing 且无 where |
| 32 | TC-M4-04 | 负 | spec:136/218 | exit 1，含 o4/missing/na，不落文件 |
| 33 | TC-M4-05 | 边界 | spec:136/196 | 全一致 → exit 0，itemsFrom 全 ai |
| 34 | TC-M4-06 | 负 | spec:127-131 | 七类非法各 exit 2 |
| 35 | TC-M4-07 | 边界 | spec:194 | 3 份，重复 replayer exit 2 |
| 36 | TC-M4-08 | 正 | spec:128/129 | missing / na 合法接受 |
| 37 | TC-M5-01 | 负 | AC7 | exit 2，含 v9 与 v10，sha 不变 |
| 38 | TC-M5-02 | 正 | spec:219 | 只报 run 不足，不报版本 |
| 39 | TC-M5-03 | 边界 | spec:220 | 首判不误报版本 |
| 40 | TC-VER-01 | 正 | spec:203 | version=v9，v10 run=0 |
| 41 | TC-VER-02 | 正 | AC8+spec:203 | diffs=0 且 version=v10，ab 文件在 |
| 42 | TC-VER-03 | 负 | spec:156 | diffs=1 时 version 仍 v9，文件照写 |
| 43 | TC-VER-04 | 边界 | spec:284 | version ∈ {v9,v10} |
| 44 | TC-GATE-01 | 负 | AC9 | 指纹错 → 1，0 落账 |
| 45 | TC-GATE-02 | 正 | AC9 | 指纹对 → accepted attempt 1 |
| 46 | TC-GATE-03 | 负 | spec:178 | 缺要素 → 0 落账，重交仍 attempt 1 |
| 47 | TC-GATE-04 | 正 | spec:179 | precheck → attempt 1→2，firstPass=false |
| 48 | TC-GATE-05 | 正 | spec:179 | 盘符 → gate precheck，计 attempt |
| 49 | TC-AB-01 | 正 | AC8/§3.5 | `pairs=27 items=162 diffs=0`，七字段齐 |
| 50 | TC-AB-02 | 负 | spec:156 | `diffs=1`，exit 1，文件照写 |
| 51 | TC-AB-03 | 正 | spec:271 | 三套件 `fail 0` |
| 52 | TC-AB-04 | 负 | spec:155 | 基线版本不唯一 → exit 2 |
| 53 | TC-AC10-01 | 正 | AC10 | rejected=0，accepted=total，attempt=1 |
| 54 | TC-AC10-02 | 边界 | AC10 | 范围外模型不计入 |

## 7 覆盖账

### 7.1 AC1–AC12

| AC | 判据（spec 行） | 主用例 | 支撑/反例 |
|---|---|---|---|
| AC1 | [spec:227](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L227) 去重值 ≥ 8 | TC-M1-02 | TC-M1-01、TC-M1-08 |
| AC2 | [spec:228](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L228) 告警 + 不告警 | TC-M1-06、TC-M1-07 | TC-M1-08、TC-M1-09 |
| AC3 | [spec:229](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L229) 五句 + 重生成 | TC-M2-01、TC-M2-02 | TC-M2-03、TC-M2-04、TC-M2-05、TC-M2-06 |
| AC4 | [spec:230](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L230) flags 正/负 | TC-M3-01、TC-M3-02 | TC-M3-03、TC-M3-04、TC-M3-06、TC-M3-10 |
| AC5 | [spec:231](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L231) 单引号逐字 | TC-M3-05 | TC-M3-04 |
| AC6 | [spec:232](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L232) 6 键 + itemsFrom | TC-M4-01 | TC-M4-02、TC-M4-03、TC-M4-08 |
| AC7 | [spec:233](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L233) 版本不一致 exit 2 | TC-M5-01 | TC-M5-02、TC-M5-03 |
| AC8 | [spec:234](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L234) A/B 差异 0 + 落盘 | TC-AB-01 | TC-AB-02、TC-AB-04、TC-VER-02、TC-VER-03 |
| AC9 | [spec:235](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L235) elements 可用 | TC-GATE-02、TC-GATE-01 | TC-GATE-03、TC-M3-09 |
| AC10 | [spec:236](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L236) rejected=0 等三项 + 圈定 | TC-AC10-01 | TC-AC10-02、TC-GATE-01、TC-GATE-03 |
| AC11 | [spec:237](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L237) ≤900 字符 + 口径 | TC-AC11-01 | — |
| AC12 | [spec:238](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L238) flags/elements 相等 | TC-M3-08 | TC-M3-09、TC-M3-10 |

### 7.2 §5 失败面与 §3.5

| 场景（spec 行） | 用例 |
|---|---|
| 缺起止且缺 duration-ms（209） | TC-M1-03 |
| 起止相同（210） | TC-M1-04 |
| 起止倒序（211） | TC-M1-05 |
| 同版本去重 ≤ 阈值（212） | TC-M1-06、TC-M1-07、TC-M1-09 |
| 长文本截断 / 文件空（213） | TC-M3-04、TC-M3-05 |
| flag 缺必填（214） | TC-M3-02 |
| `--semantic` 指向 o1/o4/o5/o6（215） | TC-M4-06(a)(b) |
| `--semantic` 与 `--items` 同给（216） | TC-M4-06(g) |
| 复述只给 o2/o3（217） | TC-M4-01、TC-M4-08 |
| 复述给全 6 项且冲突（218） | TC-M4-04（允许分支 TC-M4-05） |
| manifest 与 tasks 版本不一致（219） | TC-M5-01 |
| manifest 不存在（220） | TC-M5-03 |
| AI 要求脚本代写结论（221） | TC-M3-07 |
| 时间来源二选一（71） | TC-M1-10 |
| `--elements` 与字段 flag 同给（112） | TC-M3-10 |
| 事实块 k 不一致（149） | TC-M2-06 |
| A/B 基线 specVersion 不唯一（155） | TC-AB-04 |

### 7.3 分支统计

正 22 / 负 16 / 边界 16；负 + 边界 = 32 ≥ 正 22。

## 8 交付物自检（本席五条必答）

| # | 条目 | 判定 | 证据 |
|---|---|---|---|
| 1 | 交付物正文｜依据充分、来源多源 | hit | 依据锚来自 spec 与 [rule-exec.mjs:1079](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1079)、[wrap-answer.mjs:15](file:///d:/Seed/retro-skills/scripts/wrap-answer.mjs#L15)、[report-template.md:74](file:///d:/Seed/retro-skills/skills/rule-eval/assets/report-template.md#L74)、[rule-exec.test.mjs:693](file:///d:/Seed/retro-skills/scripts/rule-exec.test.mjs#L693) |
| 2 | 交付物证据｜结论行各带依据锚 | hit | 每个用例「覆盖」带 `spec:N`，「判据」带 `file:line`；§6 表 54 行逐行有覆盖列 |
| 3 | 交付物正文｜术语有中文解释 | hit | §2 术语表 14 行，每行「中文解释」列非空 |
| 4 | 交付物正文｜问题项非空须列明 | 成立（非空） | §9.3 新发现未决 1 条（R7），未写「全过、无问题」 |
| 5 | 交付物附录｜问题项非空须列明 | 成立（非空） | §9.3 共 1 条，逐条给 spec 行与影响 |

**禁止项自查**：未越界写入（只改本文件）；证据栏无缺项；未代填他人签名（只署 senior-sdet）。

## 9 给开发的建议

### 9.1 G1–G15 处置结果（全部已处置）

| 编号 | 处置 |
|---|---|
| G1 | 已处置：AC10 改代理口径（[spec:236](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L236)） |
| G2 | 已处置：新增 §3.4 五句模板与标记（[spec:141](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L141)） |
| G3 | 已处置：a/t/r 定义进模板第 2 句（[spec:144](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L144)） |
| G4 | 已处置：事实块只留本轮版本（[spec:145](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L145)） |
| G5 | 已处置：缺时间不拒收（[spec:72](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L72)、[spec:164](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L164)） |
| G6 | 已处置：差值 0 允许、倒序拒收且文案 `finished ≥ started`（[spec:165](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L165)、[spec:171](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L171)） |
| G7 | 已处置：文法表（[spec:125](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L125)–[spec:131](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L131)） |
| G8 | 已处置：`itemsFrom` 谁给值标谁（[spec:196](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L196)） |
| G9 | 已处置：连字符 flag 表（[spec:82](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L82)–[spec:92](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L92)） |
| G10 | 已处置：`anchorQuote` 只走 `--anchor-quote-file`（[spec:90](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L90)） |
| G11 | 已处置：复用 `readAnchorText`（[spec:113](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L113)） |
| G12 | 已处置：A/B 结果落 `execution/ab-<from>-<to>.json`（[spec:154](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L154)） |
| G13 | 已处置：版本不一致 exit 2、首判不误报（[spec:219](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L219)、[spec:220](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L220)） |
| G14 | 已处置：M2 含模板 §6 首句改写（[spec:45](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L45)），TC-M2-05 断言 |
| G15 | 已处置：AC11（[spec:237](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L237)）与 TC-AC11-01 |

### 9.2 R1–R6 处置结果（全部已处置，清零）

| 编号 | 处置 |
|---|---|
| R1 | 已处置：AC10 按 `manifest.version` 与目标 `modelId` 圈定（[spec:236](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L236)），TC-AC10-01/02 已改 |
| R2 | 已处置：AC11 按 JS `String.length` 计，含换行与任务正文、不含 BOM（[spec:237](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L237)），TC-AC11-01 已改 |
| R3 | 已处置：新增 §3.5，`ab` 写 `execution/ab-<from>-<to>.json`；from 取基线 replay 的 specVersion（须唯一），to 取 `--to`、缺省 tasks.version；有差异也写文件但 exit 1（[spec:154](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L154)–[spec:156](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L156)），TC-VER-02/03、TC-AB-01/02/04 已改 |
| R4 | 已处置：§3.4 第 5 句改为 `k` 取 `manifest.tasks[*].models[<model>].stability` 长度，不一致写 `不一致（t1/t2/t3）`（[spec:147](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L147)、[spec:149](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L149)），TC-M2-01/03/06 已改 |
| R5 | 已处置：无显式 `--flags`，不给 `--elements` 即 flags 模式；两者同给 exit 2（[spec:112](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L112)），TC-M3-01/09/10 已改 |
| R6 | 已处置：M2 明确含模板 §6 首句改写（[spec:45](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L45)），TC-M2-05 已改为正例 |

### 9.3 本轮新发现未决（1 条）

1. **R7（基线 replay 的 `specVersion` 由谁写入）**：[spec:155](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L155) 规定 `from` 取「基线目录内 replay 的 `specVersion`」，但 §3.3 的复述落盘字段（[spec:135](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md#L135)）与现状实现（[rule-exec.mjs:715](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L715)「`const replay = { runId, taskId, replayerId, items }`」）都没有该字段。
   - 不能让的一方：**spec 侧**未定义该字段由 `replay` 写入、还是由 `ab` 从对应 run 反推、还是由迁移脚本补写。
   - 本席不裁决；用例的应对是 §A.5 对基线副本做「补 `specVersion: 'v9'`」的夹具归一化，并在 TC-AB-04 中只验证「不唯一 → exit 2」这条已定行为。

## 10 复跑命令（实现后逐条执行）

```bash
node --test scripts/rule-exec.test.mjs scripts/rule-report.test.mjs scripts/wrap-answer.test.mjs
node scripts/rule-exec.mjs ab --rule evidence-before-conclusion --baseline tmp/ab/base --candidate tmp/ab/cand --to v10
node -p "require('./tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/tasks.json').version"
node scripts/rule-exec.mjs exec-prompt --rule evidence-before-conclusion --task T01 --executor E1 > tmp/tc-sfs/prompt.md
git status --porcelain
```
