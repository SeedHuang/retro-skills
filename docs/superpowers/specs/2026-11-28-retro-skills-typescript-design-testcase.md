# retro-skills TypeScript 化 · 测试用例（SDET 席｜R2）

> **适用范围**：仓库 `d:\Seed\retro-skills`，被测对象为 `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md`（下称 spec，R2 版）设计的 `src/**` 全量 `.mjs` → `.ts` 迁移，含 `tsconfig.json` / `tsconfig.build.json` / `scripts/check-all.mjs` 的 ①②④ 段 / `scripts/**` 引用面 / `skills/**` 与 `data/**` 的连带同步。
> **回答目标**：这套用例能否在**任何阶段**（S0 现状、S1 护栏就位、S2–S7 分批、S8 终态）都把「没转」「假绿」「偷偷改行为」「扫面缩水」判红，而不是只在终态判红。
> **状态**：R2（第 2 轮互审）。本轮只改本文件，未改 spec、未改代码、未提交、未建分支。
> **判红原则**：每条用例的判据都能用**一次退出码或一条命令**判死；不出现「体验良好」「基本可用」这类主观描述。所有计数字段都附复跑命令。

---

## 0 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 终态 | S8：`src/**` 下 `.mjs` 数量为 0、`scripts/**` 仍为 `.mjs` 的状态 |
| 分批期 | S1–S7：同一目录下 `.mjs` 与 `.ts` 并存，`.mjs` 只减不增 |
| fail-closed（缺证据即判红） | 检查器扫不到目标、工具起不来、输出解析不出时一律判失败，而不是当成「没问题」 |
| 假绿 | 退出码 0 但实际没检查到东西（例如 `include` 只剩 1 个文件、测试 glob 零匹配、扫面从 177 掉到 1） |
| type stripping（类型擦除） | Node 直跑 `.ts` 时剥掉类型标注再执行，**不做类型检查**，也**不转译** `enum` / `namespace` / 构造函数参数属性 |
| 裸路径字面量 | `scripts/**` 里不是 `import … from '…'`，而是当字符串传的 `'src/…/x.mjs'`（交给 `spawnSync` / `readFileSync` 用） |
| 双后缀 glob | ② 段测试发现面同时匹配 `**/*.test.mjs` 与 `**/*.test.ts` 的写法 |
| 批次预算 | `data/ts-migration-budget.json`：按批次记录「允许剩余的 `.mjs` 上限」，① 段守卫读它判「本期 ≤ 上期」 |
| 生成物 | `output/agents/*.md`（18 份）、`output/rules/*.md`（1 份），由 docgen 生成，`output/` 不进 git |
| 基线（baseline） | 开工前一刻的 `output/**` sha256（19 行）与测试数 1584，用于判「零漂移」 |
| 判死 | 判据只剩两种结果：退出码 0 / 非 0（或计数等于定值 / 不等于定值），无中间态 |

---

## 1 依据锚（≥2 个文件、≥2 条锚；已按 R2 版 spec 重新校准行号）

| 事实 | 依据锚 | 复跑命令 |
|---|---|---|
| `src/` 现状 177 个 `.mjs` + 1 个 `.ts` | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:35`「`(Get-ChildItem src -Recurse -Filter *.mjs -File).Count` → `177`」 | `(Get-ChildItem src -Recurse -Filter *.mjs -File).Count` |
| `src/` 下有 80 个 `.test.mjs`，**在转换范围内** | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:45`「`(Get-ChildItem src -Recurse -Filter *.test.mjs -File).Count` → `80`」 | `(Get-ChildItem src -Recurse -Filter *.test.mjs -File).Count` |
| `scripts/` 有 17 行裸路径字面量 | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:46`「`rg -n "'src/[^']*\.mjs'" scripts` → 17 行」 | `rg -n "'src/[^']*\.mjs'" scripts` |
| `skills` 8 处 / `data` 11 处 `src/…mjs` 引用 | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:47`「`rg -c "node src/[^\s\`]*\.mjs" skills` → 8；`rg -c "src/[^\"']*\.mjs" data` → 11」 | 同左两条 |
| 范围已扩到测试文件 / 双后缀 glob | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:72`「80 个 `.test.mjs` 随所在批次转 `.ts`，`scripts/check-all.mjs` ② 段的测试 glob 扩到双后缀」 | `Get-Content docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md` |
| 范围已扩到 skills/data 的连带同步 | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:73`「`skills/**/*.md` 里 8 处 `node src/…mjs` 命令、`data/**` 里 11 处 `src/…mjs` 路径键」 | 同上 |
| 范围已扩到 ④ 段 `SRC_EXT` 与 `markdown-generation` 遍历 | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:74`「④ 段 BOM 的 `SRC_EXT` 加 `ts`；`markdown-generation` 的遍历扩展名加 `.ts`」 | 同上 |
| typecheck 侧要求 `allowImportingTsExtensions` | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:104`「`allowImportingTsExtensions: true`（import 显式写 `.ts` 的前提）」 | 同上 |
| build 侧要求 `rewriteRelativeImportExtensions` | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:105`「必须开 `rewriteRelativeImportExtensions`（否则 `.ts` 说明符编不出可运行 js）」 | 同上 |
| ① 段 fail-closed 三情形 | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:106`「fail-closed：spawn 失败 / status≠0 / `--listFiles` 计数为 0 皆红」 | 同上 |
| ② 段新增「测试文件数 ≥ 80」断言 | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:107`「新增「测试文件数 ≥ 80」断言防缩水」 | 同上 |
| `tsconfig` 的 `include` 只收 `.ts` | `tsconfig.json:12`「`"include": ["src/**/*.ts"]`」 | `Get-Content tsconfig.json` |
| `typecheck` 只跑一条 `tsc --noEmit` | `package.json:7`「`"typecheck": "tsc --noEmit",`」 | `Get-Content package.json` |
| 生成命令直跑 `.mjs`，不走 `dist` | `package.json:24`「`"agents:generate": "node src/docgen/builders/cli.mjs generate --kind agent"`」 | `Select-String -Path package.json -Pattern 'src/'` |
| `engines.node` 现为 `>=22`（spec 要抬到 `>=22.18`） | `package.json:49`「`"node": ">=22",`」 | `Select-String -Path package.json -Pattern 'engines'` |
| ① 段只扫 `skills/` + `scripts/`，`src/` 不在范围 | `scripts/check-all.mjs:78`「`const scanDirs = [skillsDir, join(root, 'scripts')]`」 | `Select-String -Path scripts/check-all.mjs -Pattern 'scanDirs'` |
| ① 段只收 `.mjs`（`.ts` 不会被 `node --check`） | `scripts/check-all.mjs:82`「`include: /^(?!.*\.test\.mjs$).*\.mjs$/`」 | 同上 |
| ② 段测试发现面现为单一 `**/*.test.mjs` | `scripts/check-all.mjs:107`「`['--test', '--test-reporter=tap', '**/*.test.mjs']`」 | `Select-String -Path scripts/check-all.mjs -Pattern 'test.mjs'` |
| ② 段只在「用例总数为 0」判红（部分丢测试不报） | `scripts/check-all.mjs:147`「`} else if (Number(testsLine[1]) === 0) {`」 | 同上 |
| ④ 段 BOM 检查扩展名集**不含 `.ts`** | `scripts/check-all.mjs:348`「`const SRC_EXT = /\.(mjs|js|cjs|json|css|html|yml|yaml)$/`」 | `Select-String -Path scripts/check-all.mjs -Pattern 'SRC_EXT'` |
| `check-all.mjs` 里有裸路径字面量起子进程 | `scripts/check-all.mjs:184`「`spawnSync(process.execPath, ['src/docgen/builders/agents/cli.mjs', 'gate']`」 | `rg -n "'src/[^']*\.mjs'" scripts` |
| `markdown-generation` 只遍历 `.mjs` | `scripts/common/checks/check-markdown-generation.mjs:88`「`else if (ent.name.endsWith('.mjs')) out.push(p)`」 | `Select-String -Path scripts/common/checks/check-markdown-generation.mjs -Pattern "endsWith\('\.mjs'\)"` |
| 该检查只有「扫到 0 个文件」才判红（缩水不报） | `scripts/common/checks/check-markdown-generation.mjs:134`「`if (r.scanned === 0) {`」 | 同上 |
| 测试里有用 `.mjs` 基名做注册表并 `existsSync` 断言 | `scripts/common/checks/check-observable.test.mjs:530`「`const ALLOWED = ['definitions/paths.mjs', …`」 | `rg -n "definitions/paths\.mjs" scripts` |
| 有测试把 `SKILL.md` 里 `node src/...mjs` 当「必须存在的路径」核 | `scripts/common/checks/skill-copy.test.mjs:74`「`matchAll(/node\s+((?:src\|scripts)\/[\w./-]+\.mjs)/g)`」 | `rg -n "node src/docgen/builders/cli\.mjs" skills` |
| 被测 skill 里确有带 `node src/` 前缀的 `.mjs` 命令 | `skills/assertion-quality/SKILL.md:64`「`node src/docgen/builders/cli.mjs gate --kind rule`」 | 同上 |
| **skills 里还有合法的 `scripts/*.mjs` 引用（不随迁）** | `skills/agent-modeling/references/permissions.md:46`「`node scripts/agent-modeling/lib/verify.mjs <model>`」 | `rg -n "scripts/.*\.mjs" skills -g '*.md'` |
| `data/` 里存着 `src/*.mjs` 路径键 | `data/scope-sweep/keywords.json:237`「`"src/execution-matrix/check-agent.mjs",`」 | `rg -n "src/[^\"']*\.mjs" data` |
| `scope-sweep --json` 的机读形态（counts/hits） | `scripts/dev-workflow/checks/scope-sweep.mjs:179`「`console.log(JSON.stringify({ counts, missingScope, hits }, null, 2))`」 | `node scripts/dev-workflow/checks/scope-sweep.mjs --json` |
| `dist/`、`tmp/`、`output/` 都不进 git | `.gitignore:16`「`dist/`」、`.gitignore:29`「`tmp/`」、`.gitignore:33`「`output/`」 | `Get-Content .gitignore` |
| AC-5 的基线载体是 **tracked** 的 `data/ts-baseline.json`（`tmp/*` 只作本地缓存） | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:172`「基线写 `data/ts-baseline.json` 的 `outputSha256`（tracked，第三方可复核），`tmp/ts-baseline.sha256` 仅作本地缓存」 | `Get-Content data/ts-baseline.json` |
| §2.1 第 10 条：新建两个 tracked 载体 | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:76`「新建两个 tracked 载体：`data/ts-baseline.json`…与 `data/ts-migration-budget.json`」 | `Test-Path data/ts-baseline.json` |
| §3.3 定死基线载体的 schema（6 键，`outputSha256` 为对象 19 条） | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:113`「`data/ts-baseline.json` 必含键：`sampledAt`、`tests`（1584）、`testFiles`（80）、`asAnyCount`、`sweepHits`、`outputSha256`」 | `Get-Content data/ts-baseline.json` |
| §3.3 定死预算载体的 schema（`current` 状态名 + `batches` 映射） | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:115`「`data/ts-migration-budget.json` 必含键：`current`（当前状态名，如 `S1`）与 `batches`（对象…）」 | `Get-Content data/ts-migration-budget.json` |
| §3.3 门禁读取口径：取 `batches[current]`，`current` 缺失/非整数判红 | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:117`「门禁读取口径：取 `batches[current]` 与磁盘计数比较；`current` 缺失或值非整数 → 判红」 | `Select-String -Path scripts/check-all.mjs -Pattern 'batches'` |
| ① 段 `tsc` 调用形态定死（绝对路径，不经 PATH） | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:106`「调用形态定死：`spawnSync(process.execPath, [join(REPO,'node_modules','typescript','bin','tsc'), '--noEmit', '--listFiles'])`」 | `Select-String -Path scripts/check-all.mjs -Pattern 'node_modules'` |
| AC 表在 spec §6（AC-1…AC-15） | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:168`「`\| AC-1 \| src 下无 .mjs \|`」 | `Get-Content docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md` |
| A-7 明确测试随批转 `.ts`、AC-1 不排除测试 | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:223`「`src/**` 下 80 个 `.test.mjs` **随所在批次转 `.ts`**」 | 同上 |
| A-8 把 skills/data 的路径同步定为「必要让步」 | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:224`「属于「路径本体变化的连带同步」，不算违反「不改 skills/data」」 | 同上 |
| A-9 定 build 的 emit 方案 | `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md:225`「保留 emit，并开 `rewriteRelativeImportExtensions: true`」 | 同上 |

> 数字说明：spec 侧数字（177 / 80 / 17 / 8 / 11）均引自上表锚点行；本席**未跑任何命令**（席卡约束），复跑命令列已给全，任何人复跑应得同一数字。本席自行以检索工具实测的两处另注口径：`skills` 的 `src/…mjs` 宽口径命中 23 行 / 15 个文件（检索式 `rg -c "src/[^\"'\s)]*\.mjs" skills`），`data` 命中 11 条（检索式 `rg -n "src/[^\"']*\.mjs" data`）。

---

## 2 用例

### A. 终态与范围（S8 判据）

#### TC-001 `src` 下不得再有任何 `.mjs`（含 80 个 `.test.mjs`，A-7 不排除测试）
- **覆盖**：AC-1（spec:168）+ A-7（spec:223）
- **前置**：仓库根为 `d:\Seed\retro-skills`；S8 终态判；分批期用 TC-004 判。**范围口径**：按 A-7，`src/**` 下 80 个 `.test.mjs` 随批转 `.ts`，故 AC-1 **不排除** `*.test.mjs` 与 `**/test/**`。
- **步骤**：
```powershell
$all  = @(Get-ChildItem src -Recurse -Filter *.mjs -File)
$test = @(Get-ChildItem src -Recurse -Filter *.test.mjs -File)
Write-Output "all=$($all.Count) test=$($test.Count)"
$all | ForEach-Object { Write-Output "LEFT $($_.FullName)" }
if ($all.Count -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：`all=0 test=0`，无 `LEFT …` 行，退出码 0。
- **判据**：退出码 0。`test -ne 0` 必然使 `all -ne 0`，因此**把测试排除在 AC-1 之外**的写法会被本条判红（该写法对应 A-7「若不成立」分支，须先改 spec 与本条）。

#### TC-002 `scripts` 不得被顺手转成 `.ts`（`ts` 必须为 0；`mjs` 只判下界）
- **覆盖**：AC-8（spec:175）+ spec §2.2「不转 `scripts/**`」
- **前置**：任意阶段。**不再写死 `== 115`**：合法新增脚本会让等值判据误红，故拆成「`ts` 必须为 0」+「`mjs` 不得少于基线 115」两条。
- **步骤**：
```powershell
$mjs = @(Get-ChildItem scripts -Recurse -Filter *.mjs -File).Count
$ts  = @(Get-ChildItem scripts -Recurse -Filter *.ts  -File).Count
Write-Output "scripts mjs=$mjs ts=$ts"
if ($ts -ne 0) { exit 1 }
if ($mjs -lt 115) { exit 1 } else { exit 0 }
```
- **预期**：`scripts mjs≥115 ts=0`，退出码 0。
- **判据**：退出码 0。`ts -ne 0` 覆盖「复制一份 `.ts` 与 `.mjs` 并存」；`mjs -lt 115` 覆盖「顺手删/移脚本」。**与 AC-8 的差异**：AC-8 原文（spec:175）仍写「`115`」等值，本条放宽为下界（理由：合法新增脚本不该误红）；两者在现状下同判，若 spec 收窄为等值，本条退出 0 的同时会在 §5.2 观察 b 处标注差异，不构成阻断。

#### TC-003 `fixtures` / `test/support` 里的 `.mjs` 也必须转（不得靠豁免躲开 AC-1）
- **覆盖**：FS-01（spec §9 A-5，spec:221「`src/**/fixtures/**` 里的 `.mjs` 属于要转的范围」）
- **前置**：S8；已知现存夹具：`src/docgen/infra/test/fixtures/skill-kind/kind.mjs`。
- **步骤**：
```powershell
$left = @(Get-ChildItem src -Recurse -Filter *.mjs -File | Where-Object { $_.FullName -match '[\\/](fixtures|support|test)[\\/]' })
$left | ForEach-Object { Write-Output $_.FullName }
if ($left.Count -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：无输出，退出码 0。
- **判据**：退出码 0。若将来把 A-5 改成「排除 fixtures」，本条改为「该豁免清单必须写进 spec 且在 AC-1 命令里同步排除」，仍以退出码判。

#### TC-004 分批期 `.mjs` 只减不增（按 `batches[current]` 判）+ 篡改非当前批次无效
- **覆盖**：FS-05（§3.2 门禁 ①，spec:106「计数守卫，读 `data/ts-migration-budget.json` 判「本期 ≤ 上限」」）+ §3.3 读取口径（spec:117「取 `batches[current]` 与磁盘计数比较；`current` 缺失或值非整数 → 判红」）
- **前置**：S1 已完成；`data/ts-migration-budget.json` 已按 §2.1-10（spec:76）与 §3.3（spec:115）建立并提交（**当前尚不存在**，属待建产物）。
- **步骤**：
```powershell
$b = 'data/ts-migration-budget.json'
$cfg = Get-Content $b -Raw | ConvertFrom-Json
$cur = [string]$cfg.current
if ([string]::IsNullOrWhiteSpace($cur)) { Write-Output 'current 缺失'; exit 1 }
$limit = $cfg.batches.$cur
if ($null -eq $limit -or "$limit" -notmatch '^\d+$') { Write-Output "batches.$cur 缺失或非整数"; exit 1 }
$n = @(Get-ChildItem src -Recurse -Filter *.mjs -File).Count
Write-Output "current=$cur limit=$limit now=$n"
if ($n -gt [int]$limit) { exit 1 }

# 负例 A（审计 P1-10）：只改「非当前批次」的上限 → 守卫仍比本批 → check 应保持绿（篡改未来批次无效，行为可识别）
Copy-Item $b "$b.bak" -Force
try {
  $obj = Get-Content $b -Raw | ConvertFrom-Json
  $obj.batches.S8 = 999
  $obj | ConvertTo-Json -Depth 10 | Set-Content $b
  npm run check *> $null; $a = $LASTEXITCODE
} finally { Move-Item "$b.bak" $b -Force }
Write-Output "tamperFutureBatch=$a"
if ($a -ne 0) { Write-Output '门禁读了非当前批次（越权）'; exit 1 }

# 负例 B：current 指向不存在的状态名 → batches[current] 取不到 → 必须红（fail-closed）
Copy-Item $b "$b.bak" -Force
try {
  $obj = Get-Content $b -Raw | ConvertFrom-Json
  $obj.current = 'SXX'
  $obj | ConvertTo-Json -Depth 10 | Set-Content $b
  npm run check *> $null; $c = $LASTEXITCODE
} finally { Move-Item "$b.bak" $b -Force }
Write-Output "badCurrent=$c"
if ($c -eq 0) { exit 1 } else { exit 0 }
```
- **预期**：`now ≤ limit`；`tamperFutureBatch=0`（非当前批次被忽略）；`badCurrent≠0`（`current` 失配即红）。
- **判据**：退出码 0。三段任一不符即红。**并且** `npm run check` 输出必须含一行可解析的 `src .mjs = <n>`（无此行 = 守卫没接线，判红）：`(npm run check 2>&1) -match 'src\.mjs\s*=\s*\d+'` 为 False 即 exit 1。

#### TC-005 `src/**/*.ts` 不得带 BOM / CRLF，且 ④ 段对 `.ts` 真的生效（负例）
- **覆盖**：FS-06（spec §5 F-8，spec:154「新文件一律 LF、无 BOM；由 ④ 段 `SRC_EXT` 扩 `ts` 后强制」）
- **前置**：S1 起；`SRC_EXT` 已按 spec:74 加 `ts`。
- **步骤**：
```powershell
# 正向：现存 .ts 全干净
$bom = Get-ChildItem src -Recurse -Filter *.ts -File | Where-Object {
  $b = [IO.File]::ReadAllBytes($_.FullName)
  $b.Length -ge 3 -and $b[0] -eq 0xEF -and $b[1] -eq 0xBB -and $b[2] -eq 0xBF
}
$crlf = Get-ChildItem src -Recurse -Filter *.ts -File | Where-Object { ([IO.File]::ReadAllText($_.FullName)) -match "`r`n" }
$bom + $crlf | ForEach-Object { Write-Output "BAD $($_.FullName)" }
if (@($bom).Count + @($crlf).Count -ne 0) { exit 1 }
# 负例：写一个带 BOM 的 .ts，check 必须红（证明 ④ 段真的把 ts 收进 SRC_EXT）
$probe = Join-Path (Get-Location) 'src/__tc005_bom.ts'
[IO.File]::WriteAllText($probe, "export const a = 1`n", [Text.UTF8Encoding]::new($true))
$out = (npm run check 2>&1) -join "`n"
$code = $LASTEXITCODE
Remove-Item $probe -Force
if ($code -eq 0) { exit 1 }
if ($out -notmatch 'BOM') { exit 1 } else { exit 0 }
```
- **预期**：正向无 `BAD …`；负例 `check` 红且输出含 `BOM`。
- **判据**：退出码 0（含义：正向干净且负例被判红）。

### B. 类型检查的覆盖面（AC-2）

#### TC-006 `npm run typecheck` exit 0
- **覆盖**：AC-2（spec:169）
- **前置**：依赖已装（`node_modules` 存在）。
- **步骤**：
```powershell
npm run typecheck
exit $LASTEXITCODE
```
- **预期**：退出码 0，无 `error TS` 行。
- **判据**：退出码 0。

#### TC-007 `include` 真覆盖：`tsc` 实际读到的 `src` 文件数 == 磁盘 `.ts` 数
- **覆盖**：AC-2（spec:169「`--listFiles` 中 `src/` 文件数 == 磁盘 `.ts` 数且 `> 0`」）+ FS-02
- **前置**：S1 起任一阶段（混排期两边都按 `.ts` 数比）。
- **步骤**：
```powershell
$disk = @(Get-ChildItem src -Recurse -Filter *.ts -File).Count
$seen = @(npx --no-install tsc --noEmit --listFiles |
          Select-String -Pattern '[\\/]src[\\/]' |
          Where-Object { $_.Line -notmatch 'node_modules' }).Count
Write-Output "disk=$disk seen=$seen"
if ($disk -ne $seen -or $seen -eq 0) { exit 1 } else { exit 0 }
```
- **预期**：`disk == seen` 且 `seen > 0`，退出码 0。
- **判据**：退出码 0。`seen -eq 0` 一律红（spec:106 的 fail-closed）。

#### TC-008 `tsconfig` 无 `allowJs` / `checkJs`，且有 `verbatimModuleSyntax` + `allowImportingTsExtensions`
- **覆盖**：AC-2（spec:169「无 `allowJs`、有 `verbatimModuleSyntax: true` 与 `allowImportingTsExtensions: true`」）
- **前置**：S1 起。
- **步骤**：
```powershell
$cfg = Get-Content tsconfig.json -Raw | ConvertFrom-Json
$bad = @()
if ($cfg.compilerOptions.allowJs) { $bad += 'allowJs' }
if ($cfg.compilerOptions.checkJs) { $bad += 'checkJs' }
if (-not $cfg.compilerOptions.verbatimModuleSyntax) { $bad += 'verbatimModuleSyntax 缺失' }
if (-not $cfg.compilerOptions.allowImportingTsExtensions) { $bad += 'allowImportingTsExtensions 缺失' }
$ex = @($cfg.exclude)
if ($ex -match '^src' -or $ex -match '^\*\*/') { $bad += "exclude=$($ex -join ',')" }
Write-Output "bad=$($bad -join ';')"
if ($bad.Count -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：`bad=`（空），退出码 0。
- **判据**：退出码 0。

#### TC-009 类型专用 import 漏 `type` 会被判红（F-2 的执行机制）
- **覆盖**：FS-08（spec §5 F-2，spec:148）
- **前置**：S1；`verbatimModuleSyntax` 已在位（TC-008）。
- **步骤**：
```powershell
# 注入负例（用完即删）；探针内容全 ASCII，Set-Content 默认不带 BOM
$probe = 'src/__tc009_probe.ts'
Set-Content -Path $probe -Value "import { VERSION } from './index.ts'`ntype T = typeof VERSION`nexport const ok: T = '0.0.0'`n"
npx --no-install tsc --noEmit
$code = $LASTEXITCODE
Remove-Item $probe -Force
if ($code -eq 0) { exit 1 } else { exit 0 }
```
- **预期**：`tsc` 报 `TS1484`（只能用 `import type`）→ 非 0；移除探针后仓库复原。
- **判据**：退出码 0（含义：负例确实被判红）。若 `tsc` 未报错，则本条红 —— 说明 F-2 无执行机制。

#### TC-010 不得出现 type stripping 不支持的语法（`enum` / `namespace` / 构造函数参数属性）
- **覆盖**：FS-07（spec §5 F-1，spec:147；spec §0 术语「不转译 `enum` / `namespace` / 参数属性」）
- **前置**：任意阶段；当前 `src` 下三项均 0 命中（基线）。
- **步骤**：
```powershell
$enum = @(rg -n --no-heading '^\s*(export\s+)?(const\s+)?enum\s+\w+' src -g '*.ts')
$ns   = @(rg -n --no-heading '^\s*(export\s+)?namespace\s+\w+\s*\{' src -g '*.ts')
$pp   = @(rg -n --no-heading 'constructor\s*\([^)]*\b(public|private|protected|readonly)\s+\w+' src -g '*.ts')
$enum + $ns + $pp | ForEach-Object { Write-Output $_ }
if (@($enum).Count + @($ns).Count + @($pp).Count -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：无输出，退出码 0。
- **判据**：退出码 0；任一命中即红（这些语法在 Node 直跑 `.ts` 时会直接崩）。

#### TC-011 import 说明符必须写 `.ts`；`tsconfig.build.json` 按 A-9 能编出可运行 js
- **覆盖**：FS-07 变体 + A-9（spec:225）+ spec:105「必须开 `rewriteRelativeImportExtensions`」
- **前置**：S1 起；`tsconfig.json` 已开 `allowImportingTsExtensions`（TC-008）。
- **步骤**：
```powershell
# 1) src 内部相对 import 必须带 .ts 后缀（否则 type stripping 直跑会找不到模块）
$noExt = @(rg -n --no-heading "from\s+'(\.[^']*?)'" src -g '*.ts' | Where-Object { $_ -notmatch "\.ts'" })
$noExt | ForEach-Object { Write-Output $_ }
# 2) emit 侧：build 必须成功，且产物里的相对说明符已改写成 .js
Remove-Item dist -Recurse -Force -ErrorAction SilentlyContinue
npm run build; $build = $LASTEXITCODE
$badSpec = @()
if (Test-Path dist) {
  $badSpec = @(Get-ChildItem dist -Recurse -Filter *.js -File |
    Select-String -Pattern "from\s+'(\.[^']*\.ts)'" -AllMatches |
    ForEach-Object { "$($_.Path):$($_.LineNumber) $($_.Line.Trim())" })
}
Remove-Item dist -Recurse -Force -ErrorAction SilentlyContinue
Write-Output "noExt=$($noExt.Count) build=$build badSpec=$($badSpec.Count)"
if ($noExt.Count -ne 0 -or $build -ne 0 -or $badSpec.Count -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：`noExt=0 build=0 badSpec=0`，退出码 0。
- **判据**：退出码 0。若 A-9 降级为 `emitDeclarationOnly`，本条的第 2 段改为「`dist` 只有 `.d.ts` 且无 `.js`」并仍以退出码判。

### C. 反作弊（AC-7）

#### TC-012 不得用 `@ts-nocheck` / `as any` / `@ts-ignore` 制造绿色
- **覆盖**：AC-7（spec:174）
- **前置**：任意阶段；三项基线均 0（`src` 现无 `as any`、无 `@ts-nocheck`）。
- **步骤**：
```powershell
$nocheck = @(rg -l --no-heading '@ts-nocheck' src).Count
$ignore  = @(rg -l --no-heading '@ts-ignore|@ts-expect-error' src).Count
$any     = @(rg -n --no-heading '\bas any\b' src).Count
Write-Output "nocheck=$nocheck ignore=$ignore any=$any"
if ($nocheck -ne 0 -or $ignore -ne 0 -or $any -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：`nocheck=0 ignore=0 any=0`，退出码 0。
- **判据**：退出码 0（**本条保留比 AC-7 更严的 0 判**：AC-7 允许 `as any` ≤ `asAnyCount`，本席按反作弊优先仍判 0）。**降级条件（不改判据，仅在触发时改口径）**：若 S0 采样得 `data/ts-baseline.json` 的 `asAnyCount > 0`，则把 `$any -ne 0` 改为 `$any -gt [int]$asAnyCount`（即降级为 AC-7 的「≤ 基线」），判据形式仍是一次退出码。

### D. 门禁负例（AC-3 / F-6）

#### TC-013 注入一个类型错误 → `npm run check` 必须红且输出含 `TS####`
- **覆盖**：AC-3（spec:170）
- **前置**：S1 已完成；`output/` 已生成（否则生成前置门先红，判不出 ① 段）。
- **步骤**：
```powershell
$probe = 'src/__tc013_probe.ts'
Set-Content -Path $probe -Value "const x: number = 'a'`nexport { x }`n"
$out = (npm run check 2>&1) -join "`n"
$code = $LASTEXITCODE
Remove-Item $probe -Force
Write-Output "exit=$code"
if ($code -eq 0) { exit 1 }
if ($out -notmatch 'TS\d{4}') { exit 1 } else { exit 0 }
```
- **预期**：`exit=1`，输出含 `TS2322` 一类 `TS####`。
- **判据**：退出码 0（含义：非 0 且含 `TS####`）。只判「红 + 报错码形态」，不绑具体码值。

#### TC-014 `tsc` 起不来（缺失 / 不可执行）→ `check` 必须红
- **覆盖**：FS-03（spec:106「三种情形全判红 = spawn error / `status === null` / `--listFiles` 解析出的 `src/` 文件数为 0」）
- **前置**：① 段调用形态已按 spec:106 定死为**绝对路径** `join(REPO,'node_modules','typescript','bin','tsc')`，因此 **PATH 桩无效**，必须改真实文件（临时改名，可逆）。
- **步骤**：
```powershell
$ts = Join-Path (Get-Location) 'node_modules/typescript'
Rename-Item $ts "$ts.off"
try {
  $out = (npm run check 2>&1) -join "`n"
  $code = $LASTEXITCODE
} finally {
  Rename-Item "$ts.off" $ts
}
Write-Output "exit=$code"
if ($code -eq 0) { exit 1 }
if ($out -notmatch 'tsc|类型检查') { exit 1 } else { exit 0 }
```
- **预期**：`exit=1`，失败行点名类型检查段（spawn error 分支）。
- **判据**：退出码 0（含义：`check` 确实红了且失败可归因）。若中断导致目录未改回，手工恢复 `node_modules/typescript`。

#### TC-015 `tsc` 退 0 但一个文件都没检查 → `check` 必须红
- **覆盖**：FS-04（spec:106「`--listFiles` 解析出的 `src/` 文件数为 0」判红）
- **前置**：S1；① 段以 `process.execPath` + 绝对路径执行 `node_modules/typescript/bin/tsc`，故桩必须是一个 **JS 文件**（用 node 跑），替换后原文件备份。
- **步骤**：
```powershell
$bin = Join-Path (Get-Location) 'node_modules/typescript/bin/tsc'
Copy-Item $bin "$bin.bak" -Force
try {
  # 桩：退 0 且不打印任何 --listFiles 行 = 假绿
  Set-Content -Path $bin -Value "process.exit(0)`n"
  $out = (npm run check 2>&1) -join "`n"
  $code = $LASTEXITCODE
} finally {
  Move-Item "$bin.bak" $bin -Force
}
Write-Output "exit=$code"
if ($code -eq 0) { exit 1 }
if ($out -notmatch 'tsc|类型检查') { exit 1 } else { exit 0 }
```
- **预期**：`exit=1`，失败行点名类型检查段（文件数为 0 分支）。
- **判据**：退出码 0。「插件退 0 就算过」= 本条红。

### E. 全仓绿与零漂移（AC-4 / AC-5 / AC-6）

#### TC-016 `# tests` ≥ 1584 且 `# fail 0`
- **覆盖**：AC-4（spec:171）；spec §9 A-3（spec:219「1584 是本次的**下限**」）
- **前置**：`output/agents`、`output/rules` 均存在。
- **步骤**：
```powershell
$out = (npm run check 2>&1) -join "`n"
if ($out -notmatch '#\s*tests\s+(\d+)') { Write-Output '解析不出 # tests'; exit 1 }
$tests = [int]$Matches[1]
if ($out -notmatch '#\s*fail\s+(\d+)') { Write-Output '解析不出 # fail'; exit 1 }
$fail = [int]$Matches[1]
Write-Output "tests=$tests fail=$fail"
if ($tests -lt 1584 -or $fail -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：`tests>=1584`、`fail=0`，退出码 0。
- **判据**：退出码 0。

#### TC-017 `npm run check` 末行必须是 `check 全部通过`
- **覆盖**：AC-4（spec:171「末行 `check 全部通过`」）
- **前置**：同 TC-016。
- **步骤**：
```powershell
$lines = @(npm run check 2>&1 | ForEach-Object { "$_".Trim() } | Where-Object { $_ -ne '' })
Write-Output "last=$($lines[-1])"
if ($lines[-1] -ne 'check 全部通过') { exit 1 } else { exit 0 }
```
- **预期**：`last=check 全部通过`，退出码 0。
- **判据**：退出码 0。

#### TC-018 生成物 sha256 与 `data/ts-baseline.json` 的 `outputSha256` 逐字节相同（对象 19 条）
- **覆盖**：AC-5（spec:172「基线写 `data/ts-baseline.json` 的 `outputSha256`（tracked，第三方可复核）」）+ §3.3（spec:113「`outputSha256`（对象，19 条…键为 `agents/<seat>.md` / `rules/<id>.md`）」）
- **前置**：基线载体是 **tracked** 的 `data/ts-baseline.json`（`tmp/ts-baseline.sha256` 仅本地缓存，不作判据）；`outputSha256` 是**对象**（键 = 相对 `output/` 的路径），不是数组；两侧用同一排序、同一路径集合采集。
- **步骤**：
```powershell
$cfg = Get-Content data/ts-baseline.json -Raw | ConvertFrom-Json
$base = @($cfg.outputSha256.PSObject.Properties | ForEach-Object { "$($_.Name) $($_.Value)" })
$outRoot = Join-Path (Get-Location) 'output'
$now = Get-ChildItem output -Recurse -Filter *.md |
  Sort-Object { $_.FullName } |
  ForEach-Object {
    $rel = $_.FullName.Substring($outRoot.Length).TrimStart('\','/') -replace '\\','/'
    "$rel $((Get-FileHash $_.FullName -Algorithm SHA256).Hash)"
  }
Write-Output "base=$($base.Count) now=$($now.Count)"
if ($base.Count -ne 19 -or $now.Count -ne 19) { exit 1 }
$diff = Compare-Object $base $now
$diff | ForEach-Object { Write-Output $_.InputObject }
if (@($diff).Count -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：`base=19 now=19`，无差异行，退出码 0。
- **判据**：退出码 0。基线缺失/不可解析（`Get-Content` 或 `ConvertFrom-Json` 抛错）、`outputSha256` 不是对象（无 `.PSObject.Properties`）、条目数 ≠ 19，都判红。

#### TC-019 基线载体必须是 tracked、键集恰为「§3.3 六键 + `dataMjsAllowlist`」七键、`outputSha256` 恰 19 条
- **覆盖**：FS-16（AC-5 spec:172「tracked，第三方可复核」+ §2.1-10 spec:76）+ §3.3（spec:113「必含键：`sampledAt`、`tests`、`testFiles`、`asAnyCount`、`sweepHits`、`outputSha256`」）+ 本轮增键 `dataMjsAllowlist`（见 §5.2 观察 h）
- **前置**：S0 已采样；`data/ts-baseline.json` 已建。**键集 = §3.3 六键 + `dataMjsAllowlist` = 七键**（`dataMjsAllowlist` 是 AC-13 的 `data` 白名单落点，spec §3.3 尚未列它，见 §5.2 观察 h）。
- **步骤**：
```powershell
$b = 'data/ts-baseline.json'
if (-not (Test-Path $b)) { Write-Output '基线文件不存在'; exit 1 }
git check-ignore -q $b
if ($LASTEXITCODE -eq 0) { Write-Output '基线被 gitignore'; exit 1 }
git ls-files --error-unmatch $b *> $null
if ($LASTEXITCODE -ne 0) { Write-Output '基线未被 git 跟踪'; exit 1 }
$cfg = Get-Content $b -Raw | ConvertFrom-Json
$want = @('sampledAt','tests','testFiles','asAnyCount','sweepHits','outputSha256','dataMjsAllowlist')
$got  = @($cfg.PSObject.Properties.Name)
$missing = @($want | Where-Object { $got -notcontains $_ })
$extra   = @($got  | Where-Object { $want -notcontains $_ })
$n = @($cfg.outputSha256.PSObject.Properties).Count
$a = @($cfg.dataMjsAllowlist | Where-Object { $_ }).Count
Write-Output "missing=$($missing -join ',') extra=$($extra -join ',') outputSha256=$n allowlist=$a"
if ($missing.Count -ne 0 -or $extra.Count -ne 0) { exit 1 }
if ($n -ne 19) { exit 1 }
if ($a -ne 4) { exit 1 } else { exit 0 }
```
- **预期**：`missing=`、`extra=`（均空）、`outputSha256=19`、`allowlist=4`，退出码 0。
- **判据**：退出码 0。键集不等于「§3.3 六键 + `dataMjsAllowlist`」七键（缺键或多键）、`outputSha256` 不是对象或条目数 ≠ 19、`dataMjsAllowlist` 不恰 4 条、基线落在 `tmp/`/`output/`/`dist/`（进不了 git），任一即红。

#### TC-020 直跑 `.ts` 可用，且输出契约含 `baseline 19/19`
- **覆盖**：AC-6（spec:173）
- **前置**：S3 起；`output/` 已生成；Node 版本满足 A-1（`>=22.18`）。
- **步骤**：
```powershell
$out = (node src/docgen/builders/cli.ts generate --kind agent --check 2>&1) -join "`n"
$code = $LASTEXITCODE
Write-Output $out
if ($code -ne 0) { exit 1 }
if ($out -notmatch 'baseline\s+19/19') { exit 1 } else { exit 0 }
```
- **预期**：退出码 0，输出含 `baseline 19/19`。
- **判据**：退出码 0。

### F. 引用面（AC-9 / AC-13 / F-3 / F-11 / F-12）

#### TC-021 `scripts/**` 里不得再有指向 `src/*.mjs` 的 `import … from`
- **覆盖**：AC-9 前半（spec:176）
- **前置**：S8 前每批也要跑（该批涉及的引用必须同批改完，spec:149「必须同批改完 **39 条 import（20 个文件）+ 17 行裸路径字面量**」）。
- **步骤**：
```powershell
$hits = @(rg -n --no-heading "from\s+'[^']*\.\./src/[^']*\.mjs'" scripts -g '*.mjs')
$hits | ForEach-Object { Write-Output $_ }
if ($hits.Count -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：无输出，退出码 0。
- **判据**：退出码 0。基线：该模式命中 39 行、分布在 20 个文件（spec:69「39 条 `import`（分布在 20 个文件）」）。

#### TC-022 裸路径字面量 `'src/…*.mjs'` 也必须清零（AC-9 后半）
- **覆盖**：AC-9 后半（spec:176「后者覆盖 17 行裸路径字面量」）+ F-12（spec:158）
- **前置**：S8；与 TC-021 是**两个不同集合**，缺一即留洞。
- **步骤**：
```powershell
$hits = @(rg -n --no-heading "['\`"]src/[^'\`"]*\.mjs['\`"]" scripts)
$hits | ForEach-Object { Write-Output $_ }
if ($hits.Count -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：无输出，退出码 0。
- **判据**：退出码 0。基线 17 行（spec:46）。反证：只改 `import` 不改字面量时 TC-021 会绿，而 `check` 会在 `:184`/`:200`/`:246`/`:568` 的 spawn 处 ENOENT 红。

#### TC-023 `package.json` 里所有跑 `src/**` 的脚本改指 `.ts`，且抽样真能起
- **覆盖**：AC-9 变体 + F-12（`package.json:21`–`:43` 一带的 `node src/....mjs`）
- **前置**：S8 终态；`output/` 已生成。
- **步骤**：
```powershell
$left = @(rg -n --no-heading 'node src/[^" ]*\.mjs' package.json)
$left | ForEach-Object { Write-Output $_ }
if ($left.Count -ne 0) { exit 1 }
node src/docgen/builders/cli.ts gate > $null 2>&1; if ($LASTEXITCODE -ne 0) { exit 1 }
node src/docgen/builders/cli.ts generate --kind agent --check > $null 2>&1; if ($LASTEXITCODE -ne 0) { exit 1 }
node src/docgen/builders/cli.ts gate --kind rule > $null 2>&1; if ($LASTEXITCODE -ne 0) { exit 1 }
exit 0
```
- **预期**：`rg` 无命中，三条命令均退出 0。
- **判据**：退出码 0。

#### TC-024 测试与扫面配置里的 `.mjs` 基名注册表必须同步
- **覆盖**：FS-11（`scripts/common/checks/check-observable.test.mjs:530`）
- **前置**：S5 起；该注册表按 `definitions/*.mjs` 基名断言 `existsSync`。
- **步骤**：
```powershell
$hits = @(rg -n --no-heading "definitions/[a-zA-Z-]+\.mjs" scripts src -g '*.mjs')
$hits | ForEach-Object { Write-Output $_ }
if ($hits.Count -ne 0) { exit 1 }
$stale = @(rg -n --no-heading "'src/[^']*\.mjs'" scripts/common/checks/check-markdown-generation.mjs)
$stale | ForEach-Object { Write-Output "STALE-ALLOWLIST $_" }
if ($stale.Count -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：两段都无输出，退出码 0。
- **判据**：退出码 0。第一段不归零 → 该测试在 S8 必红；第二段不归零 → 死豁免条目留着误导排查。

#### TC-025 `skills` 的 `src/*.mjs` 命令清零、`data` 命中集 ⊆ 4 条白名单、`scope-sweep` 不低于 `sweepHits`
- **覆盖**：AC-13（spec:180「`data` 的 11 处命中里，**7 处真路径键必须改**…另 4 处是用例数据…**不得改**」）+ F-11（spec:157）+ A-8（spec:224）
- **前置**：S8；`data/ts-baseline.json` 已含 `sweepHits` 与 `dataMjsAllowlist`（4 条相对路径，落点按 §5.2 观察 h 的增键要求）。
- **步骤**：
```powershell
# 1) skills 只判「node src/…mjs」命令（指向 scripts 的 .mjs 合法，不在此列）
$skillsCmd = @(rg -n --no-heading "node src/[^\s\`]*\.mjs" skills)
$skillsCmd | ForEach-Object { Write-Output $_ }
if ($skillsCmd.Count -ne 0) { exit 1 }
# 2) data：命中集必须 ⊆ 白名单（4 条），且白名单本身必须存在且恰 4 条
$cfg = Get-Content data/ts-baseline.json -Raw | ConvertFrom-Json
$allow = @($cfg.dataMjsAllowlist | Where-Object { $_ } | ForEach-Object { $_ -replace '\\','/' })
Write-Output "allowlist=$($allow.Count)"
if ($null -eq $cfg.dataMjsAllowlist -or $allow.Count -ne 4) { exit 1 }
# 命中集按**文件**比（白名单登记的是 4 条数据文件的相对路径；若 spec 定成行级，改用 rg -n 比 path:line）
$dataHits = @(rg -l --no-heading "src/[^\"]*\.mjs" data | ForEach-Object { $_ -replace '\\','/' })
$offenders = @($dataHits | Where-Object { $allow -notcontains $_ })
$offenders | ForEach-Object { Write-Output "OFF-ALLOWLIST $_" }
if ($offenders.Count -ne 0) { exit 1 }
# 3) skill-copy 的「路径必须存在」断言不得因漏改而退化（现存断言见 skill-copy.test.mjs:74）
$missing = @()
foreach ($line in (rg -n --no-heading 'node\s+src/[^ )]*\.mjs' skills)) {
  if ($line -match 'node\s+(src/[\w./-]+\.mjs)') { if (-not (Test-Path $Matches[1])) { $missing += $line } }
}
$missing | ForEach-Object { Write-Output "MISSING $_" }
if ($missing.Count -ne 0) { exit 1 }
# 4) scope-sweep 命中数（counts 求和）不得低于 tracked 基线里的 sweepHits
$j = node scripts/dev-workflow/checks/scope-sweep.mjs --json | ConvertFrom-Json
$now = ($j.counts.PSObject.Properties.Value | Measure-Object -Sum).Sum
$base = [int]((Get-Content data/ts-baseline.json -Raw | ConvertFrom-Json).sweepHits)
Write-Output "sweepNow=$now sweepBase=$base"
if ($base -le 0) { exit 1 }
if ($now -lt $base) { exit 1 } else { exit 0 }
```
- **预期**：`allowlist=4`、无 `OFF-ALLOWLIST`、无 `MISSING`、`sweepNow >= sweepBase`，退出码 0。
- **判据**：退出码 0。`dataMjsAllowlist` 缺失或不恰 4 条即红；`data` 命中里出现白名单之外的 `.mjs` 即红；`sweepHits` 缺失或 ≤0 即红（防「基线为空 → 判据失效」）。**非阻断备注**：skills 里不带 `node` 前缀的 `src/…mjs` 纯文本提及（宽口径实测 23 行 / 15 个文件）不在 AC-13 判据内，属文档漂移残留（见 §5.2 观察 c）。

#### TC-026 ② 段测试发现面不得仍是纯 `.mjs`（静态面）
- **覆盖**：FS-10 静态面（`scripts/check-all.mjs:107`）+ AC-11 前半（spec:178）
- **前置**：S1 起（护栏连同 glob 一起改）。
- **步骤**：
```powershell
$onlyMjs = Select-String -Path scripts/check-all.mjs -Pattern "'\*\*/\*\.test\.mjs'" -Quiet
$hasTs   = Select-String -Path scripts/check-all.mjs -Pattern "'\*\*/\*\.test\.ts'" -Quiet
Write-Output "globMjs=$onlyMjs globTs=$hasTs"
if (-not $hasTs) { exit 1 } else { exit 0 }
```
- **预期**：`globTs=True`，退出码 0。
- **判据**：退出码 0（`globTs=False` 即红；`globMjs` 允许保留以兼容未转批次）。

### G. 门禁自身不得静默失能

#### TC-027 `markdown-generation` 对 `src` 的扫描面不得因改扩展名而缩水
- **覆盖**：FS-12（spec §5 F-10，spec:156；`check-markdown-generation.mjs:88`/`:134`）
- **前置**：S2 起每批可判。
- **步骤**：
```powershell
$out = (node scripts/common/checks/check-markdown-generation.mjs 2>&1) -join "`n"
if ($LASTEXITCODE -ne 0) { Write-Output $out; exit 1 }
if ($out -notmatch 'markdown-generation ok（(\d+) 个文件') { exit 1 }
$scanned = [int]$Matches[1]
$floor = @(Get-ChildItem scripts -Recurse -Filter *.mjs -File).Count +
         @(Get-ChildItem src -Recurse -Filter *.ts -File).Count
Write-Output "scanned=$scanned floor=$floor"
if ($scanned -lt $floor) { exit 1 } else { exit 0 }
```
- **预期**：`scanned >= scripts.mjs + src.ts`，退出码 0。
- **判据**：退出码 0。`src` 转完后若遍历条件不改 `.ts`，`scanned` 会掉一个 `src` 的量级而仍非 0 → 本条红。

#### TC-028 生成前置门（`output/` 缺失即红）不得因本次改造失效
- **覆盖**：既有门禁语义（`scripts/check-all.mjs:45`–`:57`）
- **前置**：就地做，改动可逆（改名而非删除；中断了就手工改回）。
- **步骤**：
```powershell
Rename-Item output output__tc028
try {
  $out = (node scripts/check-all.mjs 2>&1) -join "`n"
  $code = $LASTEXITCODE
} finally {
  Rename-Item output__tc028 output
}
Write-Output "exit=$code"
if ($code -eq 0) { exit 1 }
if ($out -notmatch '\[生成前置门\]') { exit 1 } else { exit 0 }
```
- **预期**：非 0，且输出含 `[生成前置门]`。
- **判据**：退出码 0（含义：临时移走 `output/` 后 `check` 确实红了，且失败行是 `[生成前置门]`）。

### H. 分批、回滚与临时状态

#### TC-029 每批单独提交，`git revert <该批>` 后 `check` 仍绿且生成物仍等基线
- **覆盖**：AC-10（spec:177「生成物 sha256 仍等于 `data/ts-baseline.json` 的 `outputSha256`」）
- **前置**：每批一个提交；`output/` 已生成；基线取 tracked 的 `data/ts-baseline.json` 的 `outputSha256`（**对象**，键 = `agents/*.md` / `rules/*.md`，见 §3.3 spec:113）；`tmp/*` 只是本地缓存，不作判据。
- **步骤**：
```powershell
git revert --no-edit <batch-sha>
if ($LASTEXITCODE -ne 0) { exit 1 }
$lines = @(npm run check 2>&1 | ForEach-Object { "$_".Trim() } | Where-Object { $_ -ne '' })
if ($lines[-1] -ne 'check 全部通过') { exit 1 }
$cfg = Get-Content data/ts-baseline.json -Raw | ConvertFrom-Json
$base = @($cfg.outputSha256.PSObject.Properties | ForEach-Object { "$($_.Name) $($_.Value)" })
$outRoot = Join-Path (Get-Location) 'output'
$now = Get-ChildItem output -Recurse -Filter *.md |
  Sort-Object { $_.FullName } |
  ForEach-Object {
    $rel = $_.FullName.Substring($outRoot.Length).TrimStart('\','/') -replace '\\','/'
    "$rel $((Get-FileHash $_.FullName -Algorithm SHA256).Hash)"
  }
if (@(Compare-Object $base $now).Count -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：末行 `check 全部通过`，生成物无差异，退出码 0。
- **判据**：退出码 0。revert 冲突即红（该批与邻批耦合，不是最小回滚单位）；生成物差异即红（`output/` 被 ignore，revert 管不到它）。

#### TC-030 回滚/半途不得留下「同名双份」与 `dist/` 残留
- **覆盖**：FS-14（`.gitignore:16`「`dist/`」）
- **前置**：任一阶段（每批结束都跑）。
- **步骤**：
```powershell
$dups = @()
Get-ChildItem src -Recurse -File | Where-Object { $_.Extension -in '.mjs', '.ts' } |
  Group-Object { $_.FullName -replace '\.(mjs|ts)$', '' } |
  Where-Object { $_.Count -gt 1 } | ForEach-Object { $dups += $_.Name }
$dist = @(Get-ChildItem dist -Recurse -File -ErrorAction SilentlyContinue)
$dups | ForEach-Object { Write-Output "DUP $_" }
Write-Output "dist=$($dist.Count)"
if ($dups.Count -ne 0 -or $dist.Count -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：无 `DUP`，`dist=0`，退出码 0。
- **判据**：退出码 0。

#### TC-031 分批期允许混排，但每批必须「`typecheck` 绿 + `check` 绿」双证
- **覆盖**：spec §4 临时状态（spec:125「不允许的是『某批只转了文件却没跑 check』」）
- **前置**：S1–S7 每批结束。
- **步骤**：
```powershell
npm run typecheck; $t = $LASTEXITCODE
$out = (npm run check 2>&1) -join "`n"; $c = $LASTEXITCODE
Write-Output "typecheck=$t check=$c"
if ($t -ne 0 -or $c -ne 0) { exit 1 }
if ($out -notmatch 'check 全部通过') { exit 1 } else { exit 0 }
```
- **预期**：`typecheck=0 check=0` 且末行通过，退出码 0。
- **判据**：退出码 0。

#### TC-032 单批 ≤60 个改动文件，且批名可核（§4 状态名）
- **覆盖**：spec §8 R-3（spec:207「按 §4 拆 **6 批**…单批 ≤60 个改动文件」）
- **前置**：批次提交已存在；§4 的状态名为 `S1`…`S8`（spec:126 起的 §4 表）。
- **步骤**：
```powershell
$sha = '<batch-sha>'
$changed = @(git show --pretty=format: --name-only $sha | Where-Object { $_ -match '\S' })
$subject = (git show -s --format=%s $sha)
Write-Output "batch files=$($changed.Count) subject=$subject"
if ($changed.Count -gt 60) { exit 1 }
if ($subject -notmatch 'S[1-8]') { exit 1 } else { exit 0 }
```
- **预期**：`batch files<=60`，且提交信息含 `S1`…`S8` 之一，退出码 0。
- **判据**：退出码 0。改动文件数按 `git show --name-only` 全量计（不只 `.mjs`/`.ts`）；批名不可归到 §4 状态名即红。**非阻断备注**：spec:207 写「6 批」但括号里列了 5 个名字 + 「其余四域各一批」（按字面可读成 9 批），批次清单与「6 批」需对齐，见 §5.2 观察 i。

#### TC-033 `src/index.ts` 导出面补齐后仍可被外部按名 import
- **覆盖**：spec §2.1-2（spec:68「`src/index.ts` 从占位 barrel 扩成真正的公开导出面」）+ PRD D-7
- **前置**：S8；`src/index.ts` 当前只有一行 `export const VERSION = '0.0.0';`（`src/index.ts:1`）。
- **步骤**：
```powershell
$probe = 'src/__tc033_probe.ts'
Set-Content -Path $probe -Value "import * as api from './index.ts'`nconsole.log(Object.keys(api).length)`n"
$out = (node $probe 2>&1) -join "`n"
$code = $LASTEXITCODE
Remove-Item $probe -Force
Write-Output $out
if ($code -ne 0) { exit 1 }
if ([int]($out.Trim()) -lt 2) { exit 1 } else { exit 0 }
```
- **预期**：打印导出符号数 ≥2，退出码 0。
- **判据**：退出码 0（导出面仍是空壳 = 红）。

#### TC-034 `engines.node` 抬到位（A-1 / A-2）
- **覆盖**：spec §9 A-1（spec:217）+ A-2（spec:218）；AC-14 的依赖键集由 TC-039 判
- **前置**：任意阶段。
- **步骤**：
```powershell
$cfg = Get-Content package.json -Raw | ConvertFrom-Json
$engine = [string]$cfg.engines.node
Write-Output "engine=$engine"
if ($engine -notmatch '22\.18') { exit 1 } else { exit 0 }
```
- **预期**：`engine` 含 `>=22.18`，退出码 0。
- **判据**：退出码 0。

#### TC-035 `src` 内部相对 import 全部落到存在的文件（夹具/support 改名不漏）
- **覆盖**：FS-01 变体 + spec:149「必须同批改完」/ F-3
- **前置**：S2 起；已知 `src/docgen/builders/agents/test/support/card-fixtures.mjs` 被测试 import。
- **步骤**：
```powershell
$bad = @()
Get-ChildItem src -Recurse -Filter *.ts -File | ForEach-Object {
  $f = $_
  Select-String -Path $f.FullName -Pattern "from\s+'(\.[^']+)'" -AllMatches | ForEach-Object {
    foreach ($m in $_.Matches) {
      $target = [IO.Path]::GetFullPath((Join-Path $f.DirectoryName ($m.Groups[1].Value -replace '^\./', '')))
      if (-not (Test-Path $target)) { $bad += "$($f.FullName) -> $($m.Groups[1].Value)" }
    }
  }
}
$bad | ForEach-Object { Write-Output "MISSING $_" }
if ($bad.Count -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：无 `MISSING`，退出码 0。
- **判据**：退出码 0。

#### TC-036 `tsconfig.build.json` 的定位可判（A-9 保留 emit 时必须能构建）
- **覆盖**：FS-07 变体 + A-9（spec:225）
- **前置**：spec 已裁「保留 emit + `rewriteRelativeImportExtensions`」；本条与 TC-011 的第 2 段互补（TC-011 判说明符改写，本条判产物存在）。
- **步骤**：
```powershell
npm run build
$code = $LASTEXITCODE
$dist = @(Get-ChildItem dist -Recurse -File -ErrorAction SilentlyContinue).Count
Remove-Item dist -Recurse -Force -ErrorAction SilentlyContinue
Write-Output "build=$code dist=$dist"
if ($code -ne 0 -or $dist -eq 0) { exit 1 } else { exit 0 }
```
- **预期**：`build=0`、`dist>0`，退出码 0。
- **判据**：退出码 0。若 A-9 降级为 `emitDeclarationOnly`，判据改为「`dist` 只有 `.d.ts`」；若两者都不可用（A-9 的「若不成立」分支），改为「`npm run build` 与 `tsconfig.build.json` 均不存在」，仍以退出码判。

### I. R2 新增（AC-11 / AC-12 / AC-14 / AC-15）

#### TC-037 批次预算门禁的负例：把 `batches[current]` 调到「磁盘数 − 1」，`check` 必须红
- **覆盖**：AC-12（spec:179「故意把某批上限调小 1 → `npm run check` 红」）+ spec:106「删掉 budget 文件 → 也红」+ §3.3 读取口径（spec:117）
- **前置**：S1；`data/ts-migration-budget.json` 已按 §2.1-10（spec:76）与 §3.3（spec:115）建立并提交。**当前该文件尚不存在**（查无记录：范围 `data/`，方式 Glob 精确文件名 `data/ts-migration-budget.json`，结果 0 条），属待建产物，不是缺项。
- **步骤**：
```powershell
$b = 'data/ts-migration-budget.json'
if (-not (Test-Path $b)) { Write-Output '预算文件不存在'; exit 1 }
$cfg = Get-Content $b -Raw | ConvertFrom-Json
$cur = [string]$cfg.current
if ([string]::IsNullOrWhiteSpace($cur)) { Write-Output 'current 缺失'; exit 1 }
$n = @(Get-ChildItem src -Recurse -Filter *.mjs -File).Count
Copy-Item $b "$b.bak" -Force
try {
  $obj = Get-Content $b -Raw | ConvertFrom-Json
  $obj.batches.$cur = [Math]::Max(0, $n - 1)   # 比磁盘计数少 1 → 必红
  $obj | ConvertTo-Json -Depth 10 | Set-Content $b
  $out = (npm run check 2>&1) -join "`n"
  $code = $LASTEXITCODE
} finally {
  Move-Item "$b.bak" $b -Force
}
Write-Output "exit=$code"
if ($code -eq 0) { exit 1 }
if ($out -notmatch 'ts-migration-budget|预算') { exit 1 }
# 负例 2（spec:106「删掉 budget 文件 → 也红」）：fail-closed
Rename-Item $b "$b.off"
try { npm run check *> $null; $code2 = $LASTEXITCODE } finally { Rename-Item "$b.off" $b }
Write-Output "exitNoBudget=$code2"
if ($code2 -eq 0) { exit 1 } else { exit 0 }
```
- **预期**：两段负例都非 0（`exit=1`、`exitNoBudget=1`），且第一段失败行点名预算守卫。
- **判据**：退出码 0（含义：调小上限红、删文件也红，且第一段可归因）。文件不存在时第一步即红（fail-closed）。

#### TC-038 测试文件数 ≥80 且双后缀生效（删一个测试文件即红）
- **覆盖**：AC-11（spec:178）+ F-9（spec:155）
- **前置**：S1 起；② 段已加「测试文件数 ≥ 80」断言（spec:107）。
- **步骤**：
```powershell
$files = @(Get-ChildItem src -Recurse -File | Where-Object { $_.Name -like '*.test.mjs' -or $_.Name -like '*.test.ts' }).Count
Write-Output "testFiles=$files"
if ($files -lt 80) { exit 1 }
# 负例：临时移走一个测试文件 → 数掉到 79，check 必须红（证明「≥80」断言真的接线）
$one = Get-ChildItem src -Recurse -File | Where-Object { $_.Name -like '*.test.ts' } | Select-Object -First 1
if (-not $one) { $one = Get-ChildItem src -Recurse -File | Where-Object { $_.Name -like '*.test.mjs' } | Select-Object -First 1 }
$bak = "$($one.FullName).off"
Rename-Item $one.FullName $bak
try { npm run check *> $null; $code = $LASTEXITCODE } finally { Rename-Item $bak $one.FullName }
Write-Output "exit=$code"
if ($code -eq 0) { exit 1 } else { exit 0 }
```
- **预期**：`testFiles>=80`；负例 `exit≠0`。
- **判据**：退出码 0。「跑到了但少一半」= 本条红（`# tests` 的下限在 TC-016，本条判**文件数**与**断言是否接线**）。

#### TC-039 `devDependencies` 键集 ⊆ `{@types/node, typescript}`
- **覆盖**：AC-14（spec:181）+ A-6（spec:222）
- **前置**：任意阶段。
- **步骤**：
```powershell
$cfg = Get-Content package.json -Raw | ConvertFrom-Json
$keys = @($cfg.devDependencies.PSObject.Properties.Name | Sort-Object)
$allowed = @('@types/node','typescript')
$extra = @($keys | Where-Object { $allowed -notcontains $_ })
Write-Output "devDeps=$($keys -join ',') extra=$($extra -join ',')"
if ($extra.Count -ne 0) { exit 1 } else { exit 0 }
```
- **预期**：`extra=`（空），退出码 0。
- **判据**：退出码 0。注意 `dependencies`（`@seedhuang/retro-skills-utils`）不在 AC-14 范围内，本条只判 devDependencies。

#### TC-040 逐文件都被查到：`--listFiles` 全覆盖 + 测试文件数增量 == 本批新增 `*.test.ts` 数
- **覆盖**：AC-15（spec:182「该批新增的每个 `.ts` 都出现在 `tsc --noEmit --listFiles` 输出里；测试侧机制 = ② 段打印的「测试文件数」在本批的增量 == 本批新增 `*.test.ts` 数」）
- **前置**：S2 起每批；`<batch-sha>` 可得；② 段已按 spec:107 打印「测试文件数」（未打印则本条第 3 段直接红）。
- **步骤**：
```powershell
$sha = '<batch-sha>'
$files = @(git show --pretty=format: --name-only $sha | Where-Object { $_ -match '^src/.*\.ts$' })
$listed = @(npx --no-install tsc --noEmit --listFiles | ForEach-Object { $_ -replace '\\','/' })
$miss = @()
foreach ($f in $files) {
  if (-not ($listed | Where-Object { $_ -like "*/$f" })) { $miss += $f }
}
$miss | ForEach-Object { Write-Output "NOT-CHECKED $_" }
Write-Output "batchTs=$($files.Count) miss=$($miss.Count)"
if ($files.Count -eq 0) { exit 1 }
if ($miss.Count -ne 0) { exit 1 }

# 3) 测试侧增量（AC-15 第二半，spec:182）：本批新增 *.test.ts 数 == ② 段「测试文件数」增量
$newTests = @(git show --stat --pretty=format: --name-status $sha |
  Where-Object { $_ -match '^A\s+src/.*\.test\.ts$' }).Count
$out = (npm run check 2>&1) -join "`n"
if ($out -notmatch '测试文件数[:：= ]+(\d+)') { Write-Output '② 段未打印测试文件数'; exit 1 }
$nowFiles = [int]$Matches[1]
$baseFiles = [int]((Get-Content data/ts-baseline.json -Raw | ConvertFrom-Json).testFiles)   # S0 采样值（§3.3）
$delta = $nowFiles - $baseFiles
Write-Output "newTests=$newTests delta=$delta"
if ($newTests -ne $delta) { Write-Output '测试文件数增量与本批新增 *.test.ts 数不等'; exit 1 } else { exit 0 }
```
- **预期**：`miss=0`、`batchTs>0`，且 `newTests == delta`，退出码 0。
- **判据**：退出码 0。`batchTs=0` 也判红（该批没有 `.ts` 却被送审 = 批次记录与提交不符）；② 段未打印「测试文件数」即红（机制未接线）；`newTests ≠ delta` 即红（少跑/多跑测试文件）。

---

## 3 覆盖账

| 需求编号 | 判据出处 | 覆盖用例 | 备注 |
|---|---|---|---|
| AC-1 | spec:168 | TC-001、TC-003 | 按 A-7 明确「测试也转、不排除」 |
| AC-2 | spec:169 | TC-006、TC-007、TC-008 | 覆盖量 + `verbatimModuleSyntax` + `allowImportingTsExtensions` |
| AC-3 | spec:170 | TC-013 | 只判红 + 含 `TS####` |
| AC-4 | spec:171 | TC-016、TC-017、TC-038 | 测试数下限 + 末行契约 + 文件数 |
| AC-5 | spec:172 | TC-018、TC-019 | 判据读 tracked 的 `data/ts-baseline.json` 的 `outputSha256`（**对象，19 条**，键 = `agents/*.md` / `rules/*.md`）；`tmp/*` 只作缓存不作判据 |
| AC-6 | spec:173 | TC-020 | 绑 `baseline 19/19` |
| AC-7 | spec:174 | TC-012 | 增判 `@ts-ignore` / `@ts-expect-error`；`as any` **保留 0 判**（比 AC-7 的「≤ `asAnyCount`」更严，降级条件写在条内） |
| AC-8 | spec:175 | TC-002 | 本条放宽为 `ts=0` + `mjs≥115`（差异见 §5.2 观察 b） |
| AC-9 | spec:176 | TC-021、TC-022、TC-023 | import 面 / 裸字面量面 / package.json 面 |
| AC-10 | spec:177 | TC-029、TC-030 | revert 后按 tracked 基线复比生成物（AC 原文仍写 `tmp/*`，见 §5.2 观察 a） |
| AC-11 | spec:178 | TC-026、TC-038 | 静态面 + 数量与接线负例 |
| AC-12 | spec:179 | TC-004、TC-037 | 按 `batches[current]` 判；TC-004 增「改非当前批次无效」「current 失配即红」两段，TC-037 增「删 budget 也红」 |
| AC-13 | spec:180 | TC-025 | skills 只判 `node src/` 命令；`data` 命中集 ⊆ `dataMjsAllowlist`（恰 4 条）；`sweepHits` 不降 |
| AC-14 | spec:181 | TC-039 | devDependencies 子集 |
| AC-15 | spec:182 | TC-040、TC-038 | 逐文件 `--listFiles` + 「测试文件数」增量 == 本批新增 `*.test.ts` 数 |
| FS-01 夹具漏转 | spec:221 A-5 | TC-003、TC-035 | |
| FS-02 include 收窄/写空 | spec:140 F-6 | TC-007、TC-008 | |
| FS-03 tsc 不可执行 | spec:106 | TC-014 | |
| FS-04 tsc 假绿（0 文件） | spec:106 | TC-015、TC-007 | |
| FS-05 `.mjs` 只减不增 | spec:106 | TC-004、TC-037 | |
| FS-06 BOM/CRLF | spec:154 F-8 | TC-005 | 含「带 BOM 的 .ts → 红」负例 |
| FS-07 不可转译语法 / 扩展名 | spec:147 F-1 | TC-010、TC-011、TC-036 | |
| FS-08 `import type` 漏写 | spec:148 F-2 | TC-009 | |
| FS-09 裸路径字面量 | spec:158 F-12 | TC-022、TC-023 | |
| FS-10 测试 glob 只 `.test.mjs` | spec:155 F-9 | TC-026、TC-038 | |
| FS-11 `.mjs` 基名注册表 | `scripts/common/checks/check-observable.test.mjs:530` | TC-024 | |
| FS-12 扫描面静默缩水 | spec:156 F-10 | TC-027、TC-005 | |
| FS-13 `data`/`skills` 侧引用 | spec:157 F-11 | TC-024、TC-025 | |
| FS-14 回滚残留 / 同名双份 | `.gitignore:16` | TC-030、TC-029 | |
| FS-15 新工具链 / engines | spec:181 AC-14、spec:217 A-1 | TC-039、TC-034 | |
| FS-16 生成物基线不可核 | spec:172「tracked，第三方可复核」 | TC-018、TC-019 | 已按 spec 改为 tracked 载体 |

**用例总数：40 条。**

---

## 4 本席自查

| # | 要求 | 结论 | 证据 |
|---|---|---|---|
| 1 | 输入空间核对（原文摘句非空） | hit | 摘句「`src/` 下有 80 个 `.test.mjs`（测试也在转的范围里）」→ §1 第 2 行；输入集合含 `tsconfig.build.json`、`data/ts-migration-budget.json`（待建）、`skills/`、`package.json` |
| 2 | 状态与转移核对（原文摘句非空） | hit | 摘句「不允许的是『某批只转了文件却没跑 check』」→ TC-031 |
| 3 | 失败面核对（原文摘句非空） | hit | 摘句「① 段必须 fail-closed：`tsc` 退出码非 0 或扫描 0 文件即红」→ TC-014、TC-015 |
| 4 | 判据来源核对（原文摘句非空） | hit | 摘句「`npm run check` 末行 `check 全部通过`」→ TC-017；AC 表出处 spec:168-182 |
| 5 | 确定性核对（原文摘句非空） | hit | 40 条的「判据」段均只给退出码或定值比较；无主观词 |
| 6 | 回归资产核对（原文摘句非空） | hit | 摘句「`# tests` ≥ 1584、`# fail 0`」→ TC-016；`data/ts-baseline.json` 的 19 条 `outputSha256` → TC-018、TC-029 |
| 7 | 判别力核对（原文摘句非空） | hit | 反例成对：TC-021（绿）vs TC-022（红）证明两条判据覆盖不同集合；TC-038 正负两段同条 |
| 8 | 盲点雷达核对（原文摘句非空） | hit | 摘句「`include: /^(?!.*\.test\.mjs$).*\.mjs$/`」→ FS-10 / FS-12 两个失能面 |
| 9 | 覆盖账核对（原文摘句非空） | hit | §3 覆盖账 15 条 AC + 16 条失败面，与 40 条用例双向可追 |
| 10 | 出题分支覆盖核对（覆盖非空） | hit | AC-1…AC-15 全部有对应用例（见 §3 第 1–15 行），无空格 |
| 11 | 交付物正文：依据锚 ≥2 且来自 ≥2 文件 | hit | §1 共 40 条锚，来自 spec（含 §3.3 schema 三行）、`tsconfig.json`、`tsconfig.build.json`、`package.json`、`scripts/check-all.mjs`、`check-markdown-generation.mjs`、`check-observable.test.mjs`、`skill-copy.test.mjs`、`scope-sweep.mjs`、`SKILL.md`、`permissions.md`、`keywords.json`、`.gitignore` |
| 12 | 交付物证据：结论行各带依据锚 | hit | 每条用例「覆盖」字段带 AC/失败面编号 + spec 行号；每条建议带 `path:line` |
| 13 | 术语有中文解释 | hit | §0 术语表 11 行，中文解释列非空 |
| 14 | 正文无问题时显式写「全过、无问题」 | hit | 正文问题项为空 → 全过、无问题（40 条用例均给机器可判判据，无悬空结论） |
| 15 | 附录无问题时显式写「全过、无问题」 | hit | 附录 = §5/§6；本文自身缺陷项为空 → 全过、无问题 |
| 16 | 越界声明 | 未越界 | 仅改本文件；未改 spec、未改代码、未跑命令、未提交、未建分支 |

---

## 5 给开发的建议

### 5.1 R1 的 15 条 + R2 的 6 条：本轮结案（R3 版 spec 已改，逐条标注）

| # | 建议主题 | 结案 | 依据锚 |
|---|---|---|---|
| R1-1 | AC-5 基线落点 | **已解决**：改为 tracked 的 `data/ts-baseline.json`，`tmp/*` 仅缓存 | spec:172「基线写 `data/ts-baseline.json` 的 `outputSha256`（tracked，第三方可复核）」 |
| R1-2 | 「20 处引用」口径 | **已解决**：§2.1-5 / F-3 / S8 / R-4 四处统一 | spec:149「39 条 import（20 个文件）+ 17 行裸路径字面量」 |
| R1-3 | AC-9 漏裸路径字面量 | **已解决** | spec:176「后者覆盖 17 行裸路径字面量」 |
| R1-4 | 「不改 skills」与 `# fail 0` 冲突 | **已解决**：A-8 定为必要让步 | spec:224「属于「路径本体变化的连带同步」」 |
| R1-5 | ② 段 glob 未进范围 | **已解决** | spec:72「测试 glob 扩到双后缀」 |
| R1-6 | F-8 无执行机制 | **已解决** | spec:154「由 ④ 段 `SRC_EXT` 扩 `ts` 后强制」 |
| R1-7 | `tsc` 调用形态未定 | **已解决**：定死为绝对路径 + 三种判红情形 | spec:106「调用形态定死：`spawnSync(process.execPath, [join(REPO,'node_modules','typescript','bin','tsc'), '--noEmit', '--listFiles'])`」 |
| R1-8 | AC-2 覆盖不可判 | **已解决** | spec:169「`--listFiles` 中 `src/` 文件数 == 磁盘 `.ts` 数」 |
| R1-9 | `.mjs` 只减不增无落点 | **已解决**：AC-12 + 预算文件已进 §2.1-10 | spec:179「读 `data/ts-migration-budget.json`」 |
| R1-10 | 逐文件判据未进验收 | **已解决** | spec:182「该批新增的每个 `.ts` 都出现在 … `--listFiles`」 |
| R1-11 | `data/` 引用未裁 | **已解决** | spec:73「`data/**` 里 11 处 `src/…mjs` 路径键」 |
| R1-12 | build 兼容性未定 | **已解决**：A-9 | spec:225「开 `rewriteRelativeImportExtensions: true`」 |
| R1-13 | `verbatimModuleSyntax` 无 AC | **已解决** | spec:169「有 `verbatimModuleSyntax: true`」 |
| R1-14 | AC-10 与 ignore 产物矛盾 | **已解决**：AC-10 加生成物复比 | spec:177「生成物 sha256 仍等于 …」 |
| R1-15 | A-6 只有假设 | **已解决**：AC-14 | spec:181「键集 ⊆ `{@types/node, typescript}`」 |
| R2-16 | AC-13 第一条命令不可满足 | **已解决**：改为只判 `node src/…mjs`（不扫 `scripts/`） | spec:180「`rg -n "node src/[^\s\`]*\.mjs" skills`」 |
| R2-17 | 基线载体 gitignored | **已解决**：改为 tracked + 三键 | spec:76「新建两个 tracked 载体：`data/ts-baseline.json`…」 |
| R2-18 | 预算文件新建未进范围 | **已解决**：§2.1 第 10 条 | spec:76「…与 `data/ts-migration-budget.json`」 |
| R2-19 | `scope-sweep` 基线缺落点/口径 | **已解决**：口径 = `counts` 求和，落 `sweepHits` | spec:180「`node scripts/dev-workflow/checks/scope-sweep.mjs --json` 的 `counts` 求和」 |
| R2-20 | `tsc` 调用形态（与 R1-7 同） | **已解决**：并补「删掉 budget 文件也红」 | spec:106「删掉 budget 文件 → 也红」 |
| R2-21 | 「20 处」三处旧数 | **已解决**：F-3 / S8 / R-4 已同步 | spec:208「引用面（39 条 import / 20 个文件 + 17 行裸路径）」 |

### 5.2 收敛观察（已授权修完 d/e/f；g 按更严保留；新增 h/i 两条待 spec 侧确认）

> 除 h/i 外均已在本文件用例内消化；h 需要 spec §3.3 增一个键，i 需要 spec 把「6 批」与批次名清单对齐。

a. ~~AC-10 与 AC-5 的基线表述不一致~~ **已消解**：AC-10（spec:177）现已写「仍等于 `data/ts-baseline.json` 的 `outputSha256`」，与 AC-5（spec:172）同载体。TC-029 与该表述一致。
b. **AC-8 仍是「`115`」等值**（非阻断）：spec:175「`(Get-ChildItem scripts -Recurse -Filter *.mjs -File).Count`｜`115`」。**我的处置**：TC-002 放宽为 `ts=0` + `mjs ≥ 115`，现状下与 AC-8 同判。
c. **skills 里不带 `node` 前缀的 `src/…mjs` 提及不在 AC-13 判据内**（非阻断）：AC-13 按清单判（spec:180），只判 skills 的 8 处 `node src/…mjs` 命令；宽口径提及（实测 23 行 / 15 个文件）不会让 `check` 变红。**我的处置**：TC-025 只做条内备注。
d. ~~AC-13 的 `data` 清单口径~~ **已修（授权）**：TC-025 第 2 段改为「`data` 命中集 ⊆ `dataMjsAllowlist`，且该键恰 4 条」；白名单外出现 `.mjs` 即红。
e. ~~R-3 的 6 批 / ≤60~~ **已修（授权）**：TC-032 阈值改 60（按 `git show --name-only` **全量改动文件**计），并加「批名须能归到 §4 的 `S1`…`S8`」。
f. ~~AC-15 的测试侧增量机制~~ **已修（授权）**：TC-040 增第 3 段——本批新增 `*.test.ts` 数（`git show --name-status` 的 `A` 行）== ② 段「测试文件数」相对 `testFiles` 基线的增量。
g. **AC-7 的 `as any` 口径**（非阻断）：AC-7 允许 `as any` ≤ `asAnyCount`（spec:174），TC-012 **保留更严的 0 判**，并在条内写明「若 S0 采样 `asAnyCount > 0` 则降级为 ≤ 基线」。
h. **待 spec 侧确认（阻断级，需 §3.3 增键）**：AC-13 的白名单需要一个落点，本轮按授权写进 `data/ts-baseline.json` 的 **`dataMjsAllowlist`**（4 条相对路径），故 TC-019 的键集断言变为「§3.3 六键 + `dataMjsAllowlist`」**七键**。**spec:113 现列六键，未含该键** —— 若不补，TC-019 会要求一个 spec 没定义的键。建议 §3.3 增一句「`dataMjsAllowlist`（4 条 `data/**` 相对路径，AC-13 白名单）」。本席未改 spec。
i. **待 spec 侧确认（非阻断）**：spec:207 写「按 §4 拆 **6 批**」，括号里却列了 5 个名字 + 「其余四域各一批」（按字面可读成 9 批）。TC-032 的批名判据只要求「能归到 `S1`…`S8`」，不依赖 6/9 的结论；但批次清单与「6 批」宜对齐，否则 §4 的 8 个状态与「6 批」两套口径会并行。

### 5.3 收敛结论

**d/e/f 三条阻断项已按授权修完；g 按「保留更严的 0 判」处置；余下 h 一条阻断项在 spec 侧（需 §3.3 增 `dataMjsAllowlist` 键），i 一条非阻断（6 批 vs 9 名）。** 判据：
- R1 15 条 + R2 6 条全部结案（§5.1「已解决」列）；
- 本轮授权项：d→TC-025、e→TC-032、f→TC-040 已改完，g→TC-012 保留 0 判并写明降级条件；
- **h**：TC-019/TC-025 都依赖 `dataMjsAllowlist`，该键尚未进 §3.3 六键 → 需 spec 增键，否则 TC-019 会要求未定义键（本席未改 spec）；
- **i**：6 批与批次名清单的口径差，TC-032 已不依赖它；
- 40 条用例判据仍全部是「一次退出码或一条命令判死」。

---

## 6 变更记录（第 2–3 轮互审）

### 6.1 R2 历史留痕：主 agent 5 条意见的处置

| # | 意见 | 处置 | 落到哪 |
|---|---|---|---|
| 1 | TC-001 / TC-004 没定义 80 个 `.test.mjs` 是否属 AC-1 范围 | **接受**：按 A-7 明确「测试也转、AC-1 不排除」，TC-001 前置写口径、步骤额外打印 `test=` 计数 | TC-001（改） |
| 2 | 缺 AC-11 / AC-12 / AC-14 / AC-15 的用例 | **接受**：新增 4 条，编号顺延 TC-037…TC-040 | TC-037（AC-12）、TC-038（AC-11）、TC-039（AC-14）、TC-040（AC-15） |
| 3 | TC-002 写死 `mjs=115` 会误红 | **接受**：拆成「`ts` 必须为 0」+「`mjs ≥ 115`」 | TC-002（改） |
| 4 | AC-13 的 `scope-sweep` 命中数要可判 | **接受取数命令、拒填数值**（本席无命令权限，未授权不查）；R3 已按 spec 定案改为读 tracked 的 `sweepHits` | TC-025（改，R3 再改） |
| 5 | §1 依据锚的 spec 行号已漂移 | **接受**：按 R2 版重校准；R3 再按新版整体 +1 校准，锚补足到 37 条 | §1（两次重写） |

### 6.2 R2 历史留痕：本文件改动清单

| 类别 | 编号 | 改了什么 |
|---|---|---|
| 修改 | TC-001 | 明确 A-7（测试随批转、AC-1 不排除），加 `test=` 计数与口径说明 |
| 修改 | TC-002 | `== 115` → `ts=0` + `mjs≥115` |
| 修改 | TC-004 | 改为读 `data/ts-migration-budget.json` 的 `current.maxMjs` |
| 修改 | TC-005 | 增加「写带 BOM 的 `.ts` → `check` 必红」负例 |
| 修改 | TC-008 | 并入 `verbatimModuleSyntax` 与 `allowImportingTsExtensions` 两条正向断言 |
| 修改 | TC-011 | 增加 emit 说明符改写成 `.js` 的判据（A-9） |
| 修改 | TC-019 | R3 再改为 tracked 载体判据 |
| 修改 | TC-025 | R3 再按 AC-13 定死口径重写 |
| 修改 | TC-026 | 收窄为静态面，数量与接线负例移交 TC-038 |
| 修改 | TC-029 | 增「revert 后生成物仍等基线」复比 |
| 修改 | TC-034 | 收窄为 engines（AC-14 移交 TC-039） |
| 修改 | TC-036 | 按 A-9 明确三条分支的判据写法 |
| 新增 | TC-037～TC-040 | AC-12 / AC-11 / AC-14 / AC-15 |
| 重写 | §0 / §1 / §3 / §4 / §5 | 术语、锚、覆盖账、自查、建议 |

### 6.3 R3（本轮）改动清单

| 类别 | 编号 | 改了什么 | 对应的 spec 变更 |
|---|---|---|---|
| 修改 | TC-014 | PATH 桩改为「临时改名 `node_modules/typescript`」（调用形态已定死为绝对路径，PATH 桩失效） | #20 调用形态定死 |
| 修改 | TC-015 | PATH 桩改为「备份并把 `node_modules/typescript/bin/tsc` 替换成 `process.exit(0)` 的 JS 桩」 | #20 调用形态定死 |
| 修改 | TC-018 | 判据从读 `tmp/ts-baseline.sha256` 改为读 `data/ts-baseline.json` 的 `outputSha256`（19 条） | #17 / #19 tracked 基线 |
| 修改 | TC-019 | 从「hash 必须出现在 docs」改为「tracked + 未被 ignore + 三键齐全」 | #17 / #19 tracked 基线 |
| 修改 | TC-025 | 第 1 段改用 AC-13 定死口径 `node src/[^\s\`]*\.mjs`；第 3 段基线改读 `data/ts-baseline.json` 的 `sweepHits` | #16 / #19 |
| 修改 | TC-029 | 生成物复比改用 tracked 基线（AC-10 原文仍写 `tmp/*`，见 §5.2 观察 a） | #17 / #19 |
| 修改 | TC-037 | 增第二段负例「删掉 budget 文件 → 也红」；前置改为「§2.1-10 待建产物」 | #20 删 budget 也红 |
| 修改 | TC-002 / TC-004 / TC-021 | TC-002 注明与 AC-8 等值的差异；TC-004 前置改「§2.1-10 待建」；TC-021 引用改为 39 条 + 17 行 | #21 口径统一 / #18 |
| 修改 | §1 / §3 / §4 / §5 | 锚整体 +1 校准并补 3 条新锚（tracked 基线 / §2.1-10 / 调用形态）；覆盖账 AC-5/AC-8/AC-10/AC-12/AC-13 备注更新；§5 改为「21 条全结案 + 3 条非阻断观察 + 收敛结论」 | 全部 |
| 未改 | TC-001、TC-003、TC-005～TC-013、TC-016、TC-017、TC-020、TC-022～TC-024、TC-026～TC-028、TC-030～TC-036、TC-038～TC-040 | 仅同步「覆盖」字段的 spec 行号 | 行号位移 |

### 6.4 R4（本轮，§3.3 schema 对齐）改动清单

| 类别 | 编号 | 改了什么 | 依据 |
|---|---|---|---|
| 修改（审计点名 1） | TC-004 | 取值改为 `batches[current]`；`current` 缺失/`batches[current]` 缺失或非整数即红；增两段负例（改非当前批次无效 / `current` 失配即红） | §3.3（spec:115、spec:117）、审计 P1-10 |
| 修改（审计点名 2） | TC-018 | `outputSha256` 按**对象**取（`PSObject.Properties`，键 = `agents/*.md` / `rules/*.md`），不再假设数组；路径相对 `output/` 计算 | §3.3（spec:113） |
| 修改（审计点名 3） | TC-019 | 键集断言改为恰等于 `{sampledAt, tests, testFiles, asAnyCount, sweepHits, outputSha256}`（缺键或多键都红）+ `outputSha256` 恰 19 条 | §3.3（spec:113） |
| 修改（连带，已声明） | TC-029 | 同一取值方式的连带：`outputSha256` 从数组假设改为对象取值（`PSObject.Properties`），与 TC-018 同口径；否则该判据必抛错 | §3.3（spec:113）、AC-10（spec:177） |
| 修改（连带，已声明） | TC-037 | 同一预算 schema 的负例：`.current.maxMjs` → `batches[current] = 磁盘数 − 1`（否则与 TC-004 自相矛盾、判据不可执行） | §3.3（spec:115/117） |
| 修改（事实纠错，已声明） | §5.2 a / §5.3 | AC-10 已改为按 `data/ts-baseline.json` 复比，「仍写 tmp/*」的旧表述作废（R5 已进一步把 d/e/f 修完，见 §6.5） | spec:177 |
| 新增锚 | §1 | 补 §3.3 三行（基线 6 键 / 预算 2 键 / 读取口径），锚数 37 → 40 | spec:113/115/117 |
| 全量校准 | 全部用例 + §1 + §3 | spec 因 §3.3 新增 12 行，所有 `spec:N` 锚整体位移（§1.1–§3.2 区间 +2、§4–§9 区间 +12），已按降序替换逐个校准 | — |

> 声明：本轮除「审计点名的三处」外，另改 **TC-037**（同一 schema 的连带，否则本文件自相矛盾）与 **§5.2 a / §5.3**（AC-10 表述已变，原句为假）。两处均属「不改就会说错」的连带，已在表内逐条标注；锚点全量校准亦为此类。若你要求严格只动三处，可回退这两条改名式改动，但会留下 TC-037 不可执行 + §5.2 a 事实过期。

### 6.5 R5（本轮，授权修 d/e/f + g 保留）改动清单

| 类别 | 编号 | 改了什么 | 授权依据 |
|---|---|---|---|
| 修改 | TC-025（d） | `data` 判据由「命中 = 0」改为「命中**文件集** ⊆ `dataMjsAllowlist`」；同时断言该键存在且恰 4 条；`sweepHits` 增「≤0 即红」防判据失效 | 授权 d + spec:180 |
| 修改 | TC-032（e） | 阈值 30 → **60**，口径改为 `git show --name-only` 的**全量改动文件**（不只 `.mjs`/`.ts`）；增「提交信息须含 `S1`…`S8`」作批名可核判据 | 授权 e + spec:207 |
| 修改 | TC-040（f） | 增第 3 段：`git show --stat --name-status` 的 `A src/**/*.test.ts` 条数 == ② 段「测试文件数」相对 `testFiles` 基线的增量；② 段未打印该数即红 | 授权 f + spec:182 |
| 修改 | TC-012（g） | 保留「`@ts-nocheck` = 0 且 `as any` = 0」的**更严判**；条内写明降级条件（S0 采样 `asAnyCount > 0` 时改判 `≤ asAnyCount`），判据本身不动 | 授权 g + spec:174 |
| 修改 | TC-019（连带） | 键集断言由 6 键改为 **7 键**（§3.3 六键 + `dataMjsAllowlist`），并加 `allowlist=4` 判据 | 授权「连带」+ spec:113 |
| 修改 | §3 / §5.2 / §5.3 | 覆盖账 AC-7/AC-13/AC-15 备注更新；§5.2 改为「d/e/f 已修、g 保留、新增 h/i」；结论改为「余 h 一条阻断项在 spec 侧」 | — |
| 未改 | 其余 36 条 | 编号、五字段、判据均未动 | — |

> h 的性质：`dataMjsAllowlist` 是本轮按授权新增的键，**spec §3.3（spec:113）现只列六键**；本席未改 spec，已把「需增键」写进 §5.2 h 与 TC-019 覆盖字段，供 spec 侧补一句。
