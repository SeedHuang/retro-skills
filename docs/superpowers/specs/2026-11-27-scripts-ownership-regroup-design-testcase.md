# scripts/ 按归属重组（skill 级 > common 级）测试用例

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `check-quotes.ts`、`scripts/common/tools/search.mjs` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> 被测 spec：`docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md`（下称 spec，`spec:N` 指该文件第 N 行；**引用的是第 1 轮互审回写后的版本**）。
> 上游 PRD：`docs/prd/20261127114835-scripts-ownership-regroup/index.md`（下称 PRD）；全量映射：`docs/prd/20261127114835-scripts-ownership-regroup/mapping.md`（下称 mapping）。
> **编写者**：`senior-sdet`（实例标识 `senior-sdet/2026-11-27/scripts-ownership-regroup`）。
> **独立性声明**：**未参与 spec 编写、未参与实现、在独立上下文编写**。本文件不继承 spec 作者的判断，未改 spec、未改 `scripts/`、未改 `tools/`、未改 `skills/`、未改 `package.json`、未动真实数据、未写 `progress.md`、未写 `gate-record.md`。
> **写入范围声明**：本次只改本文件；无其它写盘。
> **修订记录**：
> · `2026-11-27` **第 2 轮互审（只处理 S-1）**：spec §6.2 已把「`--json` × 用法错」裁定为「用法错优先文本 usage」（spec:236）。据此改写 **TC-015**（新增第 ② 步 `--json --bogus`：usage 首行 + exit 2 + `stderr===''` + `JSON.parse` 必抛），TC-004「不覆盖」改指 TC-015，§6.1/§7/§10/§14 同步，§12.2 改为「S-1 关闭记录 + 剩余未决 0」，§13 第 4/5 行由 `na` 改 `hit` 并显式写「全过、无问题」。用例总数不变（85），未新增用例。
> · `2026-11-27` **第 1 轮互审**：对齐 spec 回写（G1–G15），处理 F-1～F-12：① TC-021 边界→正例（真实 skill 名允许）；② TC-028 负例→元证据（不计入最终验收）；③ TC-004/010/013/016/018/029/040/070/078/080 按新契约重写断言；④ 全文 `spec:N` 重挂到回写后行号；⑤ §6/§7 统计与 §12 处置状态重算。
> 状态：草稿（**定稿 = 每条用例五要素齐全，且 §6 覆盖总表与 AC-01..AC-20 / E-1..E-14 一一对应**）｜最后更新：`2026-11-27`

**适用范围**：仓库 `retro-skills`（工作区 `d:\Seed\retro-skills`），当前工作区状态；本文件的事实结论只在该范围与 `2026-11-27` 这一时点成立。
**回答目标**：为 spec `2026-11-27-scripts-ownership-regroup-design.md`（回写后版本）编写可执行、可观测的验收用例（含负例与边界），并给出「每条 AC / 每个失败面是否都有用例」的覆盖结论。
**取数隔离**：本席**不执行任何命令**；下列命令是实现后**给复跑者**的判据，不是本轮已执行的事实。本席只用了 Read / Glob / Grep 三个只读工具。
**输出约定**：命令默认在仓库根执行；破坏性步骤只落 `tmp/tc-*` 夹具（`tmp/` 受 [.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)「`tmp/`」覆盖）。唯一例外是 §5.4 的两条 `scripts/` 语法探针（`TC-032` / `TC-033`），它们**必须**落真树才能证明 ① 段覆盖面，已写明前置与清理步骤。

---

## 0 存量数据保护声明（先读这里）

1. 夹具只落 `tmp/tc-lay`、`tmp/tc-root`、`tmp/tc-fp`、`tmp/tc-lay-json`、`tmp/tc-srcdir`；`tmp/` 被 [.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28) 覆盖。
2. 真数据目录**只读不改**：`tools/docgen/models/rules/jsons/evidence-before-conclusion/**`、`agents/**`、`rules/**`、`docs/**` 历史记录（spec:62「不改 `docs/**` 历史记录」）。
3. 需要改真数据的用例（`TC-032` / `TC-033` / `TC-042`）一律按「探针 + 立即删除 + `git status --porcelain` 复原断言」写，探针文件名必须是**未 track** 的新文件。
4. 本席无命令权限，无法读取 git 历史；凡涉及「迁移前基线」的判据，都写成「先记录到 `tmp/` 再对比」的两段式，不假设本席已知旧值。

---

## 1 当前实现基线（如实记录，断言以 spec 为准；证据栏为该行原文子串）

| # | 事实 | 依据锚（path:line + 原文子串） |
|---|---|---|
| 1 | `scripts/` 现状按技术形态分 5 组，根层只有 `check-all.mjs` | [check-all.mjs:1](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L1)「`// check-all.mjs —— 仓库级检查入口（npm run check 的执行体）`」；[package.json:5](file:///d:/Seed/retro-skills/package.json#L5)「`"check": "node scripts/check-all.mjs"`」 |
| 2 | `package.json` 里 `doc:*` / `gate:record` / `check:plans` / `check:skill-criteria` / `rules:*` 仍指向旧目录 | [package.json:9](file:///d:/Seed/retro-skills/package.json#L9)「`"doc:sweep": "node scripts/checks/scope-sweep.mjs"`」；[package.json:25](file:///d:/Seed/retro-skills/package.json#L25)「`"rules:apply": "node scripts/eval/rules-apply.mjs"`」；[package.json:31](file:///d:/Seed/retro-skills/package.json#L31)「`"rules:clean:apply": "node scripts/eval/rule-clean.mjs --rule evidence-before-conclusion --all --cache --yes"`」 |
| 3 | `check-all` 的 4 处 import 指旧目录 | [check-all.mjs:13](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L13)「`import { listSkillDirs } from './checks/skill-dir.mjs'`」；[check-all.mjs:35](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L35)「`import { DEFAULT_SKIP_DIRS, walkFiles } from './lib/scan.mjs'`」 |
| 4 | ① 段只遍历 `skills/`，成功只打一行、无计数（spec 已明确维持「无计数」并用语法探针验收，spec:282 / AC spec:398） | [check-all.mjs:49](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L49)「`const skillsDir = join(root, 'skills')`」；[check-all.mjs:76](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L76)「`if (!failed) console.log('① 语法检查通过')`」 |
| 5 | ⑧ 段用 `join(root,'scripts','checks',…)` 硬编码（不是 runCheck） | [check-all.mjs:527](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L527)「`const gateRun = spawnSync(process.execPath, [join(root, 'scripts', 'checks', 'check-gate-record.mjs')], { cwd: root, encoding: 'utf8' })`」 |
| 6 | 另有两处硬编码旧路径；**spec §6.3 ⑨ 与 mapping §2.2 已补入（第 1 轮互审 G5）** | [check-all.mjs:558](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L558)「`[join(root, 'scripts', 'checks', 'check-skill-criteria.mjs')]`」；[check-all.mjs:571](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L571)「`[join(root, 'scripts', 'eval', 'rule-audit-lite.mjs')]`」；spec:276「⑨ \| `scripts/checks/check-skill-criteria.mjs` → `scripts/common/checks/check-skill-criteria.mjs`」 |
| 7 | ⑫ 段 `runCheck` 6 条路径全为旧相对路径 | [check-all.mjs:650](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L650)「`runCheck('model-prose', 'checks/check-model-prose.mjs', /^check-model-prose ok：\d+ 个模型$/)`」；[check-all.mjs:656](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L656)「`runCheck('exec-submissions', 'checks/check-exec-submissions.mjs', …)`」 |
| 8 | 生成器指纹输入仍是 `scripts/eval/*` | [generator-fingerprint.mjs:8](file:///d:/Seed/retro-skills/scripts/lib/generator-fingerprint.mjs#L8)「`'scripts/eval/rule-questions.mjs',`」 |
| 9 | 层级推根现状：`paths.mjs` 用「上两级」（正是 spec:247 L6 要抓的精确形态） | [paths.mjs:8](file:///d:/Seed/retro-skills/scripts/lib/paths.mjs#L8)「`export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')`」 |
| 10 | 同类层级推根共 **40 行 / 31 文件**（检索式 `'\.\.', '\.\.'`，范围 `scripts/`，Grep 工具结果） | 同 #9；另 [check-current-plans.mjs:24](file:///d:/Seed/retro-skills/scripts/checks/check-current-plans.mjs#L24)「`const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')`」；[check-before-after.mjs:9](file:///d:/Seed/retro-skills/scripts/checks/check-before-after.mjs#L9)「`const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');`」 |
| 11 | 单源守卫自指仍是旧路径（两处） | [check-skill-dir-single-source.mjs:17](file:///d:/Seed/retro-skills/scripts/checks/check-skill-dir-single-source.mjs#L17)「`if (rel.endsWith('skill-dir.mjs') && rel !== 'scripts/checks/skill-dir.mjs') bad.push(...)`」；[:18](file:///d:/Seed/retro-skills/scripts/checks/check-skill-dir-single-source.mjs#L18)「`else if (rel !== 'scripts/checks/skill-dir.mjs' && /function\s+listSkillDirs\b/.test(text))`」 |
| 12 | 计划运行器硬编码 `check-plan` 旧路径 | [check-current-plans.mjs:25](file:///d:/Seed/retro-skills/scripts/checks/check-current-plans.mjs#L25)「`const CHECK_PLAN = resolve(REPO, 'scripts/checks/check-plan.mjs')`」 |
| 13 | markdown 扫描器**自指豁免**写旧路径，且有行级豁免 | [check-markdown-generation.mjs:26](file:///d:/Seed/retro-skills/scripts/checks/check-markdown-generation.mjs#L26)「`{ file: 'scripts/checks/check-markdown-generation.mjs', reason: '扫描器自身；黑名单模式以字符串形式存在（自指）' }`」；[:48](file:///d:/Seed/retro-skills/scripts/checks/check-markdown-generation.mjs#L48)「`{ file: 'scripts/eval/rule-report.mjs', line: 172, rule: 'table-row-splice', … }`」 |
| 14 | 生成物 `matrix-leaves.md` 的生成命令含旧路径 | [matrix-leaves.md:3](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/matrix-leaves.md#L3)「`- 生成：\`node scripts/eval/rule-questions.mjs matrix --rule evidence-before-conclusion\`（勿手改）`」 |
| 15 | 历史账 `deviations.json:7` 的 reason 含旧路径，**不得改** | [deviations.json:7](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/deviations.json#L7)「`…而 scripts/eval/rule-report.mjs initRun 对已收尾轮幂等返回不开新轮…`」 |
| 16 | `check-migration-contract.test.mjs` 断言的是 2026-11-09 的历史迁移，且靠层级推根；**spec 已裁定「保留并改用 `repo-root`」（E-13 spec:367 / D-3 spec:510）** | [check-migration-contract.test.mjs:13](file:///d:/Seed/retro-skills/scripts/checks/check-migration-contract.test.mjs#L13)「`const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')`」；[:14](file:///d:/Seed/retro-skills/scripts/checks/check-migration-contract.test.mjs#L14)「`const BASE = join(ROOT, 'docs/devworkflows/20261109211349-script-layer-refactor/migration-baseline.json')`」 |
| 17 | `skills/` 侧仍有 `scripts/lib/` 活引用；**mapping §2.5 已改检索式并补 `:65`、`:79`（G15）** | [SKILL.md:65](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L65)「`由 \`scripts/lib/handoff.mjs\` 生成，编排方不手写模板`」；[:79](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L79)「`两者都由 \`scripts/lib/handoff.mjs\` 生成`」；mapping:267（检索式行） |
| 18 | `skill-dir.mjs` 已是「什么算技能目录」的单源；**spec 已把 `OWNERS` 改为取它的动态集合（G10 / spec:258 / D-6 spec:513）** | [skill-dir.mjs:44](file:///d:/Seed/retro-skills/scripts/checks/skill-dir.mjs#L44)「`export function listSkillDirs(parent) {`」 |
| 19 | 全仓 15 个技能目录（Glob `skills/*/SKILL.md` 命中 15 个），故「真实 skill 名」是有限动态集合 | 例：[SKILL.md](file:///d:/Seed/retro-skills/skills/parliament/SKILL.md)；[SKILL.md](file:///d:/Seed/retro-skills/skills/carrier-conventions/SKILL.md) |
| 20 | ② 段用 `**/*.test.mjs` 全仓 glob，新增测试自动纳入 | [check-all.mjs:83](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L83)「`spawnSync(process.execPath, ['--test', '--test-reporter=tap', '**/*.test.mjs'], …)`」 |
| 21 | 测试文件内部也有旧路径**断言/夹具**（不算活引用，但会被 ② 段抓） | [check-skill-dir-single-source.test.mjs:29](file:///d:/Seed/retro-skills/scripts/checks/check-skill-dir-single-source.test.mjs#L29)「`'skills/other/scripts/checks/skill-dir.mjs': 'export function listSkillDirs() {}',`」；[check-skill-criteria.test.mjs:353](file:///d:/Seed/retro-skills/scripts/checks/check-skill-criteria.test.mjs#L353)「`assert.equal(pkg.scripts['check:skill-criteria'], 'node scripts/checks/check-skill-criteria.mjs')`」 |
| 22 | 新文件尚不存在 | 本文件写作前 Glob `scripts/common/**` 无命中；spec:198「**位置**：`scripts/common/lib/repo-root.mjs`」、spec:218「**位置**：`scripts/common/checks/check-scripts-layout.mjs`」 |

---

## 2 术语表（中文解释非空；出处为 spec / PRD 行）

| 术语 | 中文解释 | 出处 |
|---|---|---|
| 归属（owner） | 这个脚本的判据对象或产物属于谁：一个技能名，或 `common` | spec:76 |
| 功能组（group） | 同一归属下的用途分组：`lib` / `checks` / `doc` / `tools` / `eval` | spec:77 |
| skill 级 | 只服务一个技能产物或流程的脚本目录，如 `scripts/rule-eval/` | spec:78 |
| common 级 | 跨技能或仓库基础设施的脚本目录，如 `scripts/common/` | spec:79 |
| 活引用 | 会被执行、被 import、被复制进命令、或参与生成/校验的路径字符串；`docs/**` 历史记录不算 | spec:80 |
| 旧目录（legacy） | 本次要清掉的 `scripts/{checks,doc,eval,lib,tools}` | spec:81 |
| 布局守卫 | 新增的 `check-scripts-layout.mjs`，把命名与依赖方向变成可执行判据 | spec:82 |
| 仓库根（REPO） | 含 `package.json` 的目录；由 `repo-root.mjs` 单源提供，不靠相对层级推 | spec:83 |
| fail-closed | 读不到/判不了时按「失败」处理，而不是默认放行 | spec:262 |
| 失能守卫 | 守卫因扫描面为空而恒真（没违规可报），此时必须主动判红；本 spec 用 `E_EMPTY` 表达 | spec:254「空扫描面（`files===0`）→ `E_EMPTY`、exit 1」 |
| 自指（self-reference） | 守卫/扫描器自身源码里含被检查的模式或路径，必须给自己豁免 | spec:253「L6 排除 `repo-root.mjs` 与 `check-scripts-layout.mjs` 自身（自豁免）」 |
| 根推导（root derive） | 从模块自身位置（`HERE` / `dirname(fileURLToPath(import.meta.url))`）起用至少两个 `'..'` 回溯到仓库根 | spec:247 |
| 数据目录回溯 | 从**数据目录变量**（不是模块位置）向上回溯；spec 明确不算根推导、不判违规 | spec:375 |
| 收口命令 | 每批搬迁结束时必须全绿的那组命令，作为该批的出口条件 | spec:328-331 |
| 指纹（generatorSha256） | 对生成链路固定输入做内容哈希，发现「正文没变但生成逻辑变了」 | spec:307；[generator-fingerprint.mjs:1](file:///d:/Seed/retro-skills/scripts/lib/generator-fingerprint.mjs#L1) |
| G0.5 | rule-eval 的「同意重跑」分流：正文哈希或指纹变了就先清、再渲染、重签答案键、再重开轮 | spec:307；[SKILL.md:60](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L60) |
| 基线（baseline） | 生成物的逐字节锁定副本，生成物漂移即红 | spec:309 |
| 夹具（fixture） | 为验证构造的临时目录/文件，本文件一律落 `tmp/tc-*` | spec:267 |
| L1–L6 | 守卫的 6 条检查项（旧目录、一级白名单、二级白名单、文件名、依赖方向、根定位单源） | spec:242-247 |
| `E_*` 违规码 | stderr 每行里的分类码：`E_LEGACY` / `E_OWNER` / `E_GROUP` / `E_ROOT_FILE` / `E_NAME` / `E_DEP_COMMON_TO_SKILL` / `E_DEP_SKILL_TO_SKILL` / `E_ROOT_DERIVE` / `E_READ` / `E_EMPTY` | spec:242-247、spec:263 |
| 探针（probe） | 为证明某检查「确实覆盖面」而临时落盘的文件，跑完即删 | 本文件 §5.4 用法；spec:398 |
| 元证据 | 只用于说明「为什么改判据」的观察记录，不计入最终验收统计（本文件 TC-028） | 本文件 §6.4 |
| 可复原（tracked） | 改动落在 git 跟踪文件上，可用 `git checkout` 复原（本席不代跑） | 本席席卡「越界处置」 |

---

## 3 SDET 席卡核对（逐项原文摘句，10 行全答）

| # | 条目 | 判定 | 原文摘句（均出自回写后 spec，`spec:N`） |
|---|---|---|---|
| 1 | 输入空间核对 | hit | spec:205「`findRepoRoot(startUrl = import.meta.url): string`」；spec:224「`node scripts/common/checks/check-scripts-layout.mjs [--root <dir>] [--json]`」；spec:245「`.mjs` 文件名匹配 `^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.test)?\.mjs$`；不匹配 → `E_NAME`」 |
| 2 | 状态与转移核对 | hit | spec:328「S0 基线 \| 旧 `checks/doc/eval/lib/tools` \| 旧路径全绿 \| 未接入」；spec:331「S3 批 3 后 \| … \| 接入并通过 \| `npm run check` + 各专项绿」；spec:338「S0 → S1 \| 批 1 的 `git mv` 完成…`npm run check` 末行 `check 全部通过`」 |
| 3 | 失败面核对 | hit | spec:355「E-1 \| 旧目录未清…\| 守卫 exit 1，`E_LEGACY`」；spec:361「E-7 \| `repo-root` 找不到 `package.json` \| 抛错，调用方 exit 非 0」；spec:368「E-14 \| 守卫空扫描面（0 个 `.mjs`） \| 守卫 exit 1，`E_EMPTY`」 |
| 4 | 判据来源核对 | hit | spec:387「AC-01 \| 全量映射覆盖 `scripts/**/*.mjs` \| 人工对账 `mapping.md` + `Get-ChildItem scripts -Recurse -File -Filter *.mjs`」；spec:397「AC-11 \| 入口与调度同步 \| `npm run check` \| 末行 `check 全部通过`」 |
| 5 | 确定性核对 | hit | spec:231「全过 \| `scripts-layout ok（N 个文件）` \| 空 \| 0」；spec:401「AC-15 \| 守卫正例 \| `node scripts/common/checks/check-scripts-layout.mjs` \| 首行 `scripts-layout ok（N 个文件）`；exit 0」 |
| 6 | 回归资产核对 | hit | spec:275「⑧ \| `scripts/checks/check-gate-record.mjs` → `scripts/dev-workflow/checks/check-gate-record.mjs`」；spec:280「⑫ \| 新增 `runCheck('scripts-layout', …)`…正则必须允许 `ok（N 个文件）`」；spec:309「`agents/*.md` / `rules/*.md` \| 当前无 `scripts/` 字符串…以基线为准」 |
| 7 | 判别力核对 | hit | spec:252「L5–L6 只扫非 `*.test.mjs` 的生产文件」与 spec:251「L1–L4 扫 `scripts/**/*.mjs`（含测试，用于路径与命名）」构成扫描面正反两支；spec:355（旧目录必须红）与 spec:231（全过必须绿）构成结果正反两支 |
| 8 | 盲点雷达核对 | hit | spec:264「静态 import 解析不到目标 → 不判违规（可能指向 node_modules / tools），但若目标落在 `scripts/` 内则按 L5 判」；spec:375「L6 只认「从 `HERE` / `dirname(fileURLToPath(import.meta.url))` 起、至少两个 `'..'` 的求根」；数据目录回溯…不算」（落成 TC-017/TC-018/TC-029） |
| 9 | 覆盖账核对 | hit | 本文件 §6：AC-01..AC-20 共 20 条 + E-1..E-14 共 14 条逐条映射，无空格（§6.2、§6.3） |
| 10 | 出题分支覆盖核对 | hit | 本文件 §6.4：总 85 例（正 36 / 负 25 / 边界 21 / 人工核 2 / 元证据 1），计入最终验收 84 例；负 + 边界 46 ≥ 正 36 |

---

## 4 夹具准备（§A）

命令按 bash（Git Bash / WSL）书写；PowerShell 用户把 `printf`/`cat <<` 换成 `Set-Content -Encoding utf8NoBOM`。所有落点只在 `tmp/tc-*`。

### A.0 通用工具

```bash
sha()  { node -e "const c=require('crypto'),f=require('fs');process.stdout.write(c.createHash('sha256').update(f.readFileSync(process.argv[1])).digest('hex'))" "$1"; }
tree() { node -e "const f=require('fs'),p=require('path'),c=require('crypto');const w=d=>f.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?w(p.join(d,e.name)):[p.join(d,e.name)]);const rows=w(process.argv[1]).sort().map(x=>x.replace(/\\\\/g,'/'));process.stdout.write(c.createHash('sha256').update(rows.join('\n')).digest('hex'))" "$1"; }
```

### A.1 布局守卫临时根（`tmp/tc-lay/<case>`）

每个 case 是一个**最小仓根**：`package.json` + `scripts/` + `skills/`（`skills/` 必须真实存在，因为 `OWNERS = common + listSkillDirs(root)`，spec:258）。

```bash
mk() { # mk <case>  → 建最小合法树
  F="tmp/tc-lay/$1"; rm -rf "$F"
  mkdir -p "$F/scripts/common/lib" "$F/scripts/common/checks" "$F/scripts/rule-eval/lib" "$F/scripts/dev-workflow/checks"
  mkdir -p "$F/skills/parliament" "$F/skills/rule-eval"
  echo '{"name":"tc"}' > "$F/package.json"
  printf '# p\n' > "$F/skills/parliament/SKILL.md"
  printf '# r\n' > "$F/skills/rule-eval/SKILL.md"
  echo 'export const REPO = 1' > "$F/scripts/common/lib/repo-root.mjs"
  echo 'export const x = 1'    > "$F/scripts/common/lib/scan.mjs"
  echo 'export const y = 1'    > "$F/scripts/rule-eval/lib/paths.mjs"
  echo 'export const z = 1'    > "$F/scripts/dev-workflow/checks/check-plan.mjs"
  echo 'export const w = 1'    > "$F/scripts/check-all.mjs"
}
```

违规变体（每个只在基线上加一处）：

| case | 追加动作 | 期望违规码（spec:242-247 / spec:263） |
|---|---|---|
| `legacy` | `mkdir -p $F/scripts/eval`（空目录即可） | `E_LEGACY` |
| `owner` | `mkdir -p $F/scripts/notaskill/checks` + 一个 `.mjs`（`skills/notaskill` **不存在**） | `E_OWNER` |
| `group1` | `mkdir -p $F/scripts/common/eval` + 一个 `.mjs` | `E_GROUP` |
| `group2` | `mkdir -p $F/scripts/rule-eval/tools` + 一个 `.mjs` | `E_GROUP` |
| `rootfile` | `echo '' > $F/scripts/extra.mjs` | `E_ROOT_FILE` |
| `name` | `echo '' > $F/scripts/common/lib/Bad_Name.mjs` | `E_NAME` |
| `depCommon` | 写 `$F/scripts/common/lib/uses-skill.mjs` = `export * from '../../rule-eval/lib/paths.mjs'` | `E_DEP_COMMON_TO_SKILL` |
| `depSkill` | 写 `$F/scripts/dev-workflow/checks/uses-other.mjs` = `import '../../rule-eval/lib/paths.mjs'` | `E_DEP_SKILL_TO_SKILL` |
| `rootderive` | 写 `$F/scripts/dev-workflow/checks/deep.mjs` = `import { dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url'; const HERE = dirname(fileURLToPath(import.meta.url)); const REPO = resolve(HERE, '..', '..')` | `E_ROOT_DERIVE` |
| `rootderive2` | 同上，但**不用 `HERE`**：`const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')` | `E_ROOT_DERIVE` |
| `databack` | 写 `$F/scripts/common/lib/databack.mjs` = `const rootOf = (d) => resolve(d, '..', '..', '..')`（起点是**数据变量** `d`） | 不报（spec:375） |
| `readfail` | `mkdir -p $F/scripts/common/lib/broken.mjs`（同名**目录**冒充文件） | `E_READ` |
| `empty` | 删掉 `$F/scripts` 整个目录 | `E_EMPTY`（且不叠加 L2/L4，spec:255） |
| `realskill` | `mkdir -p $F/scripts/parliament/doc` + 一个 `.mjs`（`skills/parliament/SKILL.md` 已在基线里） | 不报（spec:243） |
| `dyn` | 写 `$F/scripts/common/lib/dyn.mjs` = `const m = await import('../../rule-eval/lib/paths.mjs')` | 不报（spec:246 / A-10 spec:493） |
| `depWin` | 写 `$F/scripts/dev-workflow/checks/w.mjs`，import 路径用反斜杠 `'..\\..\\rule-eval\\lib\\paths.mjs'` | `E_DEP_SKILL_TO_SKILL`（spec:377） |

### A.2 根定位夹具（`tmp/tc-root`）

```bash
R=tmp/tc-root; rm -rf "$R"; mkdir -p "$R/a/b/c/d" "$R/with space/x/y" "$R/nested/pkg/a/b"
echo '{"name":"root"}'   > "$R/package.json"
echo '{"name":"nested"}' > "$R/nested/pkg/package.json"
echo 'export const m = 1' > "$R/a/repo-root.mjs"
cp "$R/a/repo-root.mjs" "$R/a/b/c/repo-root.mjs"
cp "$R/a/repo-root.mjs" "$R/a/b/c/d/repo-root.mjs"
cp "$R/a/repo-root.mjs" "$R/with space/x/y/repo-root.mjs"
cp "$R/a/repo-root.mjs" "$R/nested/pkg/a/b/repo-root.mjs"
mkdir -p "$R/orphan/x/y"; cp "$R/a/repo-root.mjs" "$R/orphan/x/y/repo-root.mjs"   # 向上无 package.json
```

> 5 份副本分别覆盖「同层 / 深 2 层 / 深 3 层 / 含空格目录 / 嵌套子包 / 无根」。

### A.3 指纹缺文件夹具（`tmp/tc-fp`）

```bash
P=tmp/tc-fp; rm -rf "$P"; mkdir -p "$P/tools/docgen/builders" "$P/scripts/rule-eval/eval"
echo '// cli'       > "$P/tools/docgen/builders/cli.mjs"
echo '// questions' > "$P/scripts/rule-eval/eval/rule-questions.mjs"
# 故意缺 rule-baseline.mjs
```

### A.4 `scripts/` 语法探针（破坏性，必须清理）

```bash
# 前置：git status --porcelain 干净；探针名未被 track
printf 'const = ;\n' > scripts/common/lib/zz-syntax-probe.mjs           # TC-032
printf 'test(() => { const = ; })\n' > scripts/common/lib/zz-syntax-probe.test.mjs   # TC-033
# 清理：rm -f 两个探针，再断言 git status --porcelain 复原
```

---

## 5 用例正文

> 每条 8 段：覆盖 / 前置 / 步骤 / 预期 / 判据 / 红绿证据 / 对应测试 / 不覆盖。判据均为「命令 + exit code + 首末行/文件存在性/JSON 字段」，不写主观描述。

### 5.1 夹具与只读（TC-001–TC-002）

#### TC-001（边界）全部夹具落 `tmp/tc-*`，真树零改动
- **覆盖**：spec:267「`--test` 全绿」语境下的夹具约定；[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)「`tmp/`」；spec:80 活引用定义（夹具不算活引用）
- **前置**：仓库根；`git status --porcelain > tmp/git-before.txt`；对 `tools/docgen/models/rules/jsons`、`agents`、`rules` 各算 `tree()`
- **步骤**：① 执行 §A.1/§A.2/§A.3 全部夹具；② 除 `TC-032`/`TC-033`/`TC-042` 外跑完所有用例；③ 重算三目录树指纹与 `git status`
- **预期**：两次 `git status` 逐行相同；三目录树指纹相同；`tmp/` 下新增文件不出现在 `git status`
- **判据**：`diff tmp/git-before.txt tmp/git-after.txt` 为空 且 三个 `tree-before === tree-after` 且 `git status --porcelain | grep '^?? tmp/'` 为空
- **红绿证据**：红 = 夹具误落 `docs/` 或 `scripts/` → `git status` 出现非预期行；绿 = 两次 status 相同
- **对应测试**：无（流程性用例，由复跑者按 §14 顺序执行）
- **不覆盖**：不覆盖 `TC-032`/`TC-033`/`TC-042` 的探针写盘（那三条自带清理断言）

#### TC-002（边界）历史件与生成物只读：`deviations.json` / `docs` 历史 / 基线
- **覆盖**：spec:310「`deviations.json:7` \| 历史 `reason` 文本含旧路径，**不改**」；spec:62「不改 `docs/**` 历史记录」；spec:314「只改活引用」
- **前置**：`tmp/tc-before/` 记三处 sha256：`deviations.json`、`docs/devworkflows/20261127094338-evidence-anchor-relocation/gate-record.md`、`…/understanding/matrix-leaves.md`
- **步骤**：① 跑完所有用例；② 重算三份 sha256
- **预期**：前两份 sha 不变；`matrix-leaves.md` 允许变（生成物）
- **判据**：前两份 `sha-before === sha-after`；`matrix-leaves.md` 变化必须伴随 TC-054 绿
- **红绿证据**：红 = 「顺手清零」历史 reason → sha 变；绿 = 两份历史件 sha 不变
- **对应测试**：无（人工比对 + `sha()`）
- **不覆盖**：不判 `matrix-leaves.md` 内容正确性（TC-054）

### 5.2 布局守卫的正例、负例与边界（TC-003–TC-021）

#### TC-003（正）干净仓 → 首行 `scripts-layout ok（N 个文件）`、exit 0
- **覆盖**：AC-15 spec:401；spec:231「全过 \| `scripts-layout ok（N 个文件）` \| 空 \| 0」；spec:267「正例 `scripts-layout ok（N 个文件）` exit 0」
- **前置**：批 3 完成、旧目录全清、`--root` 缺省指向真实仓根
- **步骤**：① `node scripts/common/checks/check-scripts-layout.mjs > tmp/lay.out 2> tmp/lay.err`
- **预期**：exit 0；stdout 首行匹配 `^scripts-layout ok（\d+ 个文件）$`；stderr 为空
- **判据**：`status===0 && /^scripts-layout ok（\d+ 个文件）$/.test(firstLine) && err===''`
- **红绿证据**：红 = 迁移前无该文件（`ENOENT`，exit 1）；绿 = 判据全真
- **对应测试**：`scripts/common/checks/check-scripts-layout.test.mjs::干净仓通过`（待 plan Task N）
- **不覆盖**：不判 `N` 的具体数值（计数口径见 TC-021 的 `files` 字段）

#### TC-004（边界）`--json` 契约：`{ ok, files, violations }` 且 exit 与文本一致
- **覆盖**：spec:224「`[--root <dir>] [--json]`」；spec:236「`--json` 输出 `{ ok, files, violations: [{ code, path, message }] }`；exit 码与文本模式一致（0/1/2）。`files` 是扫描到的 `.mjs` 数；`ok=false` 当且仅当 `violations` 非空或 `files===0`」
- **前置**：同 TC-003；另备 `tmp/tc-lay/depSkill`（应 exit 1）与 `tmp/tc-lay/empty`（应 exit 1）
- **步骤**：① 真仓 `--json`；② `--json --root tmp/tc-lay/depSkill`；③ `--json --root tmp/tc-lay/empty`；④ 对三份 stdout 做 `JSON.parse`
- **预期**：①`ok===true`、`files>0`、`violations===[]`、exit 0；②`ok===false`、`violations.length>0`、每条含 `code`/`path`/`message` 三键、exit 1；③`ok===false`、`files===0`、`violations` 恰 1 条且 `code==='E_EMPTY'`、exit 1
- **判据**：三次 `JSON.parse` 不抛 且 ①`j.ok===true && Number.isInteger(j.files) && j.files>0 && Array.isArray(j.violations) && j.violations.length===0` 且 ②`j.ok===false && j.violations.every(v=>v.code&&v.path&&v.message)` 且 ③`j.files===0 && j.violations.length===1 && j.violations[0].code==='E_EMPTY'` 且 三次 `status` 为 `0/1/1`
- **红绿证据**：红 = `--json` 只打文本或字段缺 `files`；`files===0` 时 `ok` 仍为 true（恒真）；绿 = 三次全真
- **对应测试**：`…test.mjs::--json 契约`（待 plan Task N）
- **不覆盖**：不覆盖 `--json` × 用法错（该分支归「用法错优先文本 usage」，spec:236，见 TC-015 第 ② 步）

#### TC-005（负）旧目录复活 → `E_LEGACY`、exit 1
- **覆盖**：E-1 spec:355；spec:242「L1 旧目录不存在 … 任一存在 → `E_LEGACY`」；AC-16 spec:402
- **前置**：§A.1 `mk legacy`（`scripts/eval/` 存在）
- **步骤**：① `node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/legacy`
- **预期**：exit 1；stdout 首行 `scripts-layout fail（M 处）`；stderr 每行形如 `[scripts-layout] E_LEGACY <path>: <message>`（spec:232）
- **判据**：`status===1 && /^scripts-layout fail（\d+ 处）$/.test(firstLine) && /\[scripts-layout\] E_LEGACY .*scripts\/eval/.test(stderr)`
- **红绿证据**：红 = 守卫缺 L1 → exit 0（假绿）；绿 = exit 1 且含 `E_LEGACY`
- **对应测试**：`…test.mjs::L1 旧目录 → E_LEGACY`（待 plan Task N）
- **不覆盖**：不判目录内文件数（L1 只看存在性，TC-006 强化）

#### TC-006（负）旧目录只剩空壳（0 个文件）也必须红
- **覆盖**：spec:242「任一存在 → `E_LEGACY`」；E-1 spec:355
- **前置**：§A.1 `mk legacy2`，`scripts/eval/` 内**不放任何文件**
- **步骤**：① 同上跑守卫
- **预期**：exit 1 且 stderr 含 `E_LEGACY`
- **判据**：`status===1 && /E_LEGACY .*scripts\/eval/.test(stderr)`
- **红绿证据**：红 = 实现按「目录下有 `.mjs` 才判」→ 空壳放行（exit 0）；绿 = exit 1
- **对应测试**：`…test.mjs::L1 空壳目录仍红`（待 plan Task N）
- **不覆盖**：不覆盖其余四个旧目录名（同一实现路径；全名数组断言在 TC-075）

#### TC-007（负）非真实 skill 名的一级目录 → `E_OWNER`、exit 1
- **覆盖**：E-2 spec:356；spec:243「一级目录只允许 `common` 与 `listSkillDirs(root)` 返回的真实 skill 名…非真实 skill 名 → `E_OWNER`」
- **前置**：§A.1 `mk owner`（`scripts/notaskill/`，且 `skills/notaskill/` 不存在）
- **步骤**：① `--root tmp/tc-lay/owner`
- **预期**：exit 1；stderr 含 `E_OWNER` 与 `scripts/notaskill`
- **判据**：`status===1 && /E_OWNER .*scripts\/notaskill/.test(stderr)`
- **红绿证据**：红 = 白名单写成「任意目录放行」→ exit 0；绿 = exit 1
- **对应测试**：`…test.mjs::L2 非真实 skill 名 → E_OWNER`（待 plan Task N）
- **不覆盖**：不覆盖「真实 skill 名允许」的正向（TC-021）

#### TC-008（负）`common` 用了技能级功能组（`common/eval`）→ `E_GROUP`
- **覆盖**：E-3 spec:357；spec:244「`common` 只允许 `lib/checks/doc/tools`」
- **前置**：§A.1 `mk group1`
- **步骤**：① `--root tmp/tc-lay/group1`
- **预期**：exit 1；stderr 含 `E_GROUP` 与 `scripts/common/eval`
- **判据**：`status===1 && /E_GROUP .*scripts\/common\/eval/.test(stderr)`
- **红绿证据**：红 = 两类 owner 共用一张组表 → `eval` 被放行；绿 = exit 1
- **对应测试**：`…test.mjs::L3 common 组白名单`（待 plan Task N）
- **不覆盖**：不覆盖 `tools` 组（common 合法，由 TC-003 真实树覆盖）

#### TC-009（负）技能级用了 `tools` 组 → `E_GROUP`
- **覆盖**：spec:244「skill 级只允许 `lib/checks/doc/eval`」；E-3 spec:357
- **前置**：§A.1 `mk group2`（`scripts/rule-eval/tools/`）
- **步骤**：① `--root tmp/tc-lay/group2`
- **预期**：exit 1；stderr 含 `E_GROUP` 与 `scripts/rule-eval/tools`
- **判据**：`status===1 && /E_GROUP .*scripts\/rule-eval\/tools/.test(stderr)`
- **红绿证据**：红 = 只实现 common 一侧白名单；绿 = exit 1
- **对应测试**：`…test.mjs::L3 skill 组白名单`（待 plan Task N）
- **不覆盖**：不覆盖 `rule-eval/eval` 合法（TC-003 真实树覆盖）

#### TC-010（负）根层多文件 → `E_ROOT_FILE`；文件名不合规 → `E_NAME`
- **覆盖**：spec:243「根层只允许 `check-all.mjs`…根层多文件 → `E_ROOT_FILE`」；spec:245「不匹配 → `E_NAME`」；spec:263（失败面补齐）
- **前置**：§A.1 `mk rootfile` 与 `mk name`
- **步骤**：① `--root tmp/tc-lay/rootfile`；② `--root tmp/tc-lay/name`
- **预期**：①exit 1、stderr 含 `E_ROOT_FILE` 与 `scripts/extra.mjs`；②exit 1、stderr 含 `E_NAME` 与 `Bad_Name.mjs`
- **判据**：`s1===1 && /E_ROOT_FILE .*scripts\/extra\.mjs/.test(e1) && s2===1 && /E_NAME .*Bad_Name\.mjs/.test(e2)`
- **红绿证据**：红 = 两个 code 未实现（spec 回写前即此状态）→ 两次 exit 0；绿 = 两次 exit 1 且点名
- **对应测试**：`…test.mjs::L2 根层白名单 / L4 命名`（待 plan Task N）
- **不覆盖**：不覆盖「`check-all.mjs` 自身合法」（TC-003）

#### TC-011（负）`common` 反向 import 技能私有 → `E_DEP_COMMON_TO_SKILL`
- **覆盖**：E-4 spec:358；spec:159「`common` 不得 import `scripts/<skill>`」；spec:246
- **前置**：§A.1 `mk depCommon`
- **步骤**：① `--root tmp/tc-lay/depCommon`
- **预期**：exit 1；stderr 含 `E_DEP_COMMON_TO_SKILL` 与 `uses-skill.mjs`
- **判据**：`status===1 && /E_DEP_COMMON_TO_SKILL/.test(stderr) && /uses-skill\.mjs/.test(stderr)`
- **红绿证据**：红 = L5 只查「是否在 scripts 内」不查方向 → exit 0；绿 = exit 1
- **对应测试**：`…test.mjs::L5 common→skill`（待 plan Task N）
- **不覆盖**：不覆盖动态 `import()`（TC-017）

#### TC-012（负）技能 A import 技能 B → `E_DEP_SKILL_TO_SKILL`
- **覆盖**：E-5 spec:359；spec:159「两个 skill 级目录不得互相 import」
- **前置**：§A.1 `mk depSkill`
- **步骤**：① `--root tmp/tc-lay/depSkill`
- **预期**：exit 1；stderr 含 `E_DEP_SKILL_TO_SKILL`
- **判据**：`status===1 && /E_DEP_SKILL_TO_SKILL/.test(stderr)`
- **红绿证据**：红 = 只做 common 方向检查 → exit 0；绿 = exit 1
- **对应测试**：`…test.mjs::L5 skill→skill`（待 plan Task N）
- **不覆盖**：不覆盖同 owner 内跨组 import（合法，`rule-eval/eval → rule-eval/lib`，TC-003 覆盖）

#### TC-013（负）`HERE` / `import.meta.url` 起两个 `'..'` 推根 → `E_ROOT_DERIVE`
- **覆盖**：E-6 spec:360；spec:247「除 `repo-root.mjs` 外，不得从 `HERE` 或 `dirname(fileURLToPath(import.meta.url))` 起用 `resolve/join` + 至少两个 `'..'` 推仓库根 → `E_ROOT_DERIVE`」；AC-17 spec:403
- **前置**：§A.1 `mk rootderive`（`HERE` 形态）与 `mk rootderive2`（`dirname(fileURLToPath(...))` 形态）——**两个夹具分别代表 spec:247 的两种起点**
- **步骤**：① `--root tmp/tc-lay/rootderive`；② `--root tmp/tc-lay/rootderive2`
- **预期**：两次 exit 1，stderr 各含 `E_ROOT_DERIVE` 与对应文件名（`deep.mjs` / `deep2.mjs`）
- **判据**：`s1===1 && /E_ROOT_DERIVE .*deep\.mjs/.test(e1) && s2===1 && /E_ROOT_DERIVE .*deep2\.mjs/.test(e2)`
- **红绿证据**：红 = 只匹配 `HERE` 形态 → 第二种漏检（exit 0）；绿 = 两次 exit 1
- **对应测试**：`…test.mjs::L6 两种起点都判`（待 plan Task N）
- **不覆盖**：不覆盖数据目录回溯（spec:375 明确不算，见 TC-029）；不覆盖 `repo-root.mjs` 自身（TC-018）

#### TC-014（负）文件读不到 → `E_READ`（fail-closed）
- **覆盖**：spec:262「读不到文件 → `E_READ`，fail-closed」
- **前置**：§A.1 `mk readfail`（`scripts/common/lib/broken.mjs` 是**目录**；Windows 上 `readFileSync` 对目录抛 `EISDIR`/`EPERM`）
- **步骤**：① `--root tmp/tc-lay/readfail`
- **预期**：exit 1；stderr 含 `E_READ` 与该路径；无「跳过该文件」的静默通过
- **判据**：`status===1 && /E_READ .*broken\.mjs/.test(stderr)`
- **红绿证据**：红 = `catch{continue}` 静默跳过 → exit 0（假干净）；绿 = exit 1
- **对应测试**：`…test.mjs::E_READ fail-closed`（待 plan Task N）
- **不覆盖**：不覆盖真实 `EACCES`（§11 缺口）

#### TC-015（负）用法错 → usage 优先：纯模式与 `--json` 都打 usage、exit 2、stdout 不是 JSON
- **覆盖**：spec:233「用法错 \| `scripts-layout usage: ...` \| 空 \| 2」；spec:236 末句「**用法错优先文本 usage**：`--json --bogus` 仍打 `scripts-layout usage: ...`、exit 2、stderr 为空；`--json` 只影响成功 / 违规两种运行态」；spec:224（CLI 声明了 `[--json]`）
- **前置**：真实仓根（`--bogus` 与 `--json --bogus` 都不触碰夹具）
- **步骤**：① `node scripts/common/checks/check-scripts-layout.mjs --bogus > tmp/u.out 2> tmp/u.err; echo EXIT:$?`；② `node scripts/common/checks/check-scripts-layout.mjs --json --bogus > tmp/uj.out 2> tmp/uj.err; echo EXIT:$?`；③ 对 `tmp/uj.out` 做 `JSON.parse`
- **预期**：①②均 exit 2；两者 stdout 首行都以 `scripts-layout usage:` 开头；两者 stderr 均为空；③`JSON.parse` **抛异常**（stdout 是 usage 文本，不是 JSON 体）
- **判据**：`s1===2 && /^scripts-layout usage:/.test(first1) && err1==='' && s2===2 && /^scripts-layout usage:/.test(first2) && err2===''` 且 `(()=>{try{JSON.parse(out2);return false}catch{return true}})()===true`
- **红绿证据**：红 = `--json` 无条件优先 → ② 输出 `{ok:false,…}`（`JSON.parse` 成功）或 stderr 非空；或未知参数被忽略 → 两次 exit 0/1；绿 = 两次 usage 首行 + exit 2 + stdout 非 JSON
- **对应测试**：`…test.mjs::未知参数 → exit 2（纯 / --json 双探针）`（待 plan Task N）
- **不覆盖**：不覆盖 `--root` 缺值（同属用法错）；不覆盖「`--json` 成功/违规两态」的 JSON 体（TC-004）

#### TC-016（边界）空扫描面 → 只报 `E_EMPTY`、exit 1，且不叠加 L2/L4
- **覆盖**：E-14 spec:368；spec:234「空扫描面 \| `scripts-layout fail（1 处）` \| `[scripts-layout] E_EMPTY ...` \| 1」；spec:254；spec:255「空扫描面优先：`files===0` 时只报 `E_EMPTY`，不再叠加 L2/L4 等违规」
- **前置**：§A.1 `mk empty`（删掉 `scripts/` 整个目录）
- **步骤**：① `--root tmp/tc-lay/empty`；② 同 `--json`
- **预期**：①exit 1、首行 `scripts-layout fail（1 处）`、stderr 恰 1 行且含 `E_EMPTY`；②`files===0`、`violations.length===1`、`code==='E_EMPTY'`、`ok===false`
- **判据**：`s1===1 && first1==='scripts-layout fail（1 处）' && stderrLines.length===1 && /E_EMPTY/.test(stderr) && !/E_ROOT_FILE|E_NAME|E_OWNER/.test(stderr) && s2===1 && j.files===0 && j.violations.length===1`
- **红绿证据**：红 = 报 `ok（0 个文件）`+exit 0（恒真守卫）；或虽 exit 1 但叠加多条 L2/L4 噪声（与 spec:255 冲突）；绿 = 只 1 条 `E_EMPTY`
- **对应测试**：`…test.mjs::空扫描面 → E_EMPTY 且不叠加`（待 plan Task N）
- **不覆盖**：不覆盖「`scripts/` 存在但全是非 `.mjs`」（同一分支）

#### TC-017（边界）动态 `import()` 不在本版判据内（A-10）
- **覆盖**：spec:246「只解析静态 `import ... from` / `export ... from`，动态 `import()` 不在本版」；spec:374；A-10 spec:493
- **前置**：§A.1 `mk dyn`
- **步骤**：① `--root tmp/tc-lay/dyn`
- **预期**：exit 0（不判违规）；这是**已知漏检面**，由 §11 登记
- **判据**：`status===0`
- **红绿证据**：红 = 实现扩展成 AST 又误判合法静态 import；绿 = 静态判、动态放行
- **对应测试**：`…test.mjs::动态 import 不判`（待 plan Task N）
- **不覆盖**：不证明「动态 import 永远安全」——见 §11

#### TC-018（边界）守卫自指：spec 已给自豁免，守卫不得判自己
- **覆盖**：spec:253「L6 排除 `repo-root.mjs` 与 `check-scripts-layout.mjs` 自身（自豁免）」；spec:256「守卫源码用常量拼旧目录名 / 根推导模式，不写 `scripts/<legacy>/` 字面量」；spec:401（自指不得导致恒红）
- **前置**：真实仓根（守卫源码里必然出现旧目录名与根推导模式）
- **步骤**：① `node scripts/common/checks/check-scripts-layout.mjs --json`；② 检索 `violations` 中是否含守卫自身路径
- **预期**：exit 0；`violations` 不含 `check-scripts-layout.mjs`
- **判据**：`status===0 && !jsonText.includes('check-scripts-layout.mjs')`
- **红绿证据**：红 = L6 纯文本扫全 `scripts/**` 且无自豁免 → 自身命中 → 恒 exit 1（AC-15 永不可达）；绿 = exit 0
- **对应测试**：`…test.mjs::守卫自指不判自身`（待 plan Task N）
- **不覆盖**：不覆盖守卫的测试文件本身（L5/L6 只扫生产文件，spec:252）

#### TC-019（边界）Windows 反斜杠 import 路径仍按依赖方向判
- **覆盖**：spec:377「Windows / POSIX 路径统一转 posix 再比较」；E-4/E-5
- **前置**：§A.1 `mk depWin`（import 写作 `'..\\..\\rule-eval\\lib\\paths.mjs'`）
- **步骤**：① `--root tmp/tc-lay/depWin`
- **预期**：exit 1 且 `E_DEP_SKILL_TO_SKILL`
- **判据**：`status===1 && /E_DEP_SKILL_TO_SKILL/.test(stderr)`
- **红绿证据**：红 = 只按 `/` 切分 → 反斜杠解析失败被当「解析不到」放行；绿 = exit 1
- **对应测试**：`…test.mjs::反斜杠路径归一`（待 plan Task N）
- **不覆盖**：不覆盖 POSIX 平台差异（同一断言，由 CI 平台跑同文件）

#### TC-020（边界）守卫的坏样本只在 `--root` 临时根，不污染真树
- **覆盖**：spec:252（L5–L6 只扫生产文件）；spec:267（测试全绿）；[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)「`tmp/`」
- **前置**：`git status --porcelain` 干净
- **步骤**：① `node --test scripts/common/checks/check-scripts-layout.test.mjs`；② 立刻再跑 `node scripts/common/checks/check-scripts-layout.mjs`；③ `git status --porcelain`
- **预期**：①exit 0（`# fail 0`）；②仍 exit 0（测试未在真树留坏样本）；③无新增非 `tmp/` 文件
- **判据**：`testStatus===0 && guardStatus===0 && gitStatus` 只含 `tmp/`
- **红绿证据**：红 = 测试把坏 import 写进 `scripts/` 再删（失败时残留）→ ② 红；绿 = ② 绿
- **对应测试**：`scripts/common/checks/check-scripts-layout.test.mjs` 全部（待 plan Task N）
- **不覆盖**：不判测试内部断言密度（代码审查）

#### TC-021（正）真实 skill 名的一级目录允许（`OWNERS` 取动态集合）
- **覆盖**：spec:243「一级目录只允许 `common` 与 `listSkillDirs(root)` 返回的真实 skill 名」；spec:258「`OWNERS` 不另写名单，取 `common` + `listSkillDirs(root)` 的真实 skill 名（单源在 `skill-dir.mjs`）」；A-13 spec:496；D-6 spec:513
- **前置**：§A.1 `mk realskill`（`scripts/parliament/doc/x.mjs`，且 `skills/parliament/SKILL.md` 已在基线中）
- **步骤**：① `--root tmp/tc-lay/realskill`；② 同一根下再建 `scripts/notaskill/doc/y.mjs`（`skills/notaskill` 不存在）后重跑
- **预期**：①exit 0（真实 skill 名放行）；②exit 1 且 `E_OWNER` 只点名 `notaskill`
- **判据**：`s1===0 && s2===1 && /E_OWNER .*scripts\/notaskill/.test(e2) && !/parliament/.test(e2)`
- **红绿证据**：红 = `OWNERS` 写成静态 4 名单 → ①exit 1（真实 skill 被误杀）；或取全量 `skills/` 但不区分 `scripts/` 是否存在 → ②也 exit 0（判别力归零）；绿 = ①0 ②1
- **对应测试**：`…test.mjs::OWNERS 动态集合`（待 plan Task N）
- **不覆盖**：不覆盖「新增功能组需同批改守卫」（spec:258 后半句，属代码审查）

### 5.3 `repo-root.mjs` 的搬运免疫与根定位（TC-022–TC-029）

#### TC-022（正）任意深度 `findRepoRoot` 都返回含 `package.json` 的目录
- **覆盖**：spec:205「从 `startUrl` 所在目录向上找第一个含 `package.json` 的目录」；spec:198「仓库根定位单源」；spec:210「只允许 `repo-root.mjs` 用目录层级推根」
- **前置**：§A.2 的 5 份副本
- **步骤**：① 对每份副本 `node --input-type=module -e "import('file:///<abs>/repo-root.mjs').then(m=>console.log(m.REPO))"`；② 与期望根比对
- **预期**：前四份都返回 `tmp/tc-root`；第五份返回 `tmp/tc-root/nested/pkg`
- **判据**：5 次输出在 `path.resolve` 归一后逐一等于期望绝对路径
- **红绿证据**：红 = 用固定层级推根 → 深 2/3 层返回错误目录；绿 = 5 次全等
- **对应测试**：`scripts/common/lib/repo-root.test.mjs::不同深度返回同一根`（待 plan Task N）
- **不覆盖**：不覆盖多 `package.json` 竞争（TC-025）

#### TC-023（正）仓内实际取值 `REPO` 等于仓库根
- **覆盖**：spec:206「`REPO` \| 模块加载时用 `findRepoRoot()` 算出的仓库根」；spec:210
- **前置**：迁移后（文件在 `scripts/common/lib/repo-root.mjs`）
- **步骤**：① `node --input-type=module -e "import('./scripts/common/lib/repo-root.mjs').then(m=>console.log(m.REPO))"`；② `git rev-parse --show-toplevel`
- **预期**：两次输出在 `path.resolve` 归一后相等
- **判据**：`path.resolve(out1).toLowerCase() === path.resolve(out2).toLowerCase()`（Windows 大小写不敏感）
- **红绿证据**：红 = 迁移后仍按上两级 → 返回 `scripts/`（少一层）；绿 = 相等
- **对应测试**：`repo-root.test.mjs::REPO 等于仓根`（待 plan Task N）
- **不覆盖**：不覆盖 junction/symlink 仓根（本仓不用）

#### TC-024（负）向上找不到 `package.json` → 抛错且消息可识别
- **覆盖**：E-7 spec:361；spec:205「找不到抛 `Error('找不到仓库根：从 <dir> 向上未发现 package.json')`」
- **前置**：§A.2 的 `orphan/x/y/repo-root.mjs`
- **步骤**：① `node --input-type=module -e "import('file:///<abs>/orphan/x/y/repo-root.mjs').catch(e=>{console.log('ERR:'+e.message);process.exit(3)})"`
- **预期**：加载即抛；消息含 `找不到仓库根`；进程 exit 3（证明不是静默回退 `cwd()`）
- **判据**：`status===3 && /找不到仓库根/.test(stdout)`
- **红绿证据**：红 = 找不到时回退 `process.cwd()` → 无异常、exit 0；绿 = 抛错
- **对应测试**：`repo-root.test.mjs::找不到 package.json 抛错`（待 plan Task N）
- **不覆盖**：不判错误消息里 `<dir>` 的措辞（只锁子串）

#### TC-025（边界）最近祖先优先：嵌套 `package.json` 不跳到外层仓根
- **覆盖**：spec:205「第一个含 `package.json` 的目录」；spec:209「向上找，不用固定层级」
- **前置**：§A.2 的 `nested/pkg/a/b/repo-root.mjs`
- **步骤**：① 取该副本 `REPO`
- **预期**：返回 `tmp/tc-root/nested/pkg`（**不是** `tmp/tc-root`）
- **判据**：`path.resolve(repo) === path.resolve('tmp/tc-root/nested/pkg')`
- **红绿证据**：红 = 「一路找到盘符根再取最外层」→ 返回 `tmp/tc-root`；绿 = 最近层
- **对应测试**：`repo-root.test.mjs::最近 package.json 优先`（待 plan Task N）
- **不覆盖**：不覆盖 monorepo 多包批量解析（本仓无）

#### TC-026（边界）跨平台路径：空格目录、盘符、无 `%20`
- **覆盖**：spec:212「跨平台：`fileURLToPath` + `path.resolve`，不手拼盘符」；spec:377
- **前置**：§A.2 的 `with space/x/y/repo-root.mjs`
- **步骤**：① 取 `REPO`；② 断言 `path.isAbsolute(REPO)`；③ 断言不含 `%20`；④ 断言不含 `file://`
- **预期**：四项成立；Windows 下不出现 `file:///D:/`
- **判据**：`path.isAbsolute(REPO) && !/%20/.test(REPO) && !REPO.includes('file://')`
- **红绿证据**：红 = 用 `new URL(...).pathname` → 出现 `%20` 且带前导 `/D:`；绿 = 四项成立
- **对应测试**：`repo-root.test.mjs::空格与盘符`（待 plan Task N）
- **不覆盖**：不覆盖 UNC 网络路径（本仓无）

#### TC-027（正）AC-17 宽式检索：`HERE` / `import.meta.url` 起推根 0 命中
- **覆盖**：AC-17 spec:403；spec:247；spec:375
- **前置**：迁移后
- **步骤**：① `rg -n "resolve\((HERE|dirname\(fileURLToPath\(import\.meta\.url\)\)), '\.\.'" scripts --glob '!**/*.test.mjs' --glob '!scripts/common/lib/repo-root.mjs'`
- **预期**：0 命中
- **判据**：`rg` exit 1（无命中）且 stdout 为空
- **红绿证据**：红 = 仍有 `paths.mjs:8` 形态残留 → 命中；绿 = 0 命中
- **对应测试**：`repo-root.test.mjs` + plan 收口命令里的该 `rg`（待 plan Task N）
- **不覆盖**：不覆盖数据目录回溯（TC-029）；不覆盖测试文件（spec:403 的 `--glob '!**/*.test.mjs'` 已排除，测试侧由 ② 段兜）

#### TC-028（元证据，不计入最终验收）旧 AC-17 窄式检索为何不够
- **覆盖**：AC-17 spec:403 的改判依据；G3 处置（spec:515 D-8）
- **前置**：迁移**前**工作区（本席只读观察，不构造夹具）
- **步骤**：① 跑旧式 `rg -n "resolve\(HERE, '\.\.', '\.\.'\)|join\(HERE, '\.\.', '\.\.'" scripts`；② 跑宽式（同 TC-027）
- **预期**：①的命中数明显少于 ②（② 现状 40 行 / 31 文件，见 §1 #10），说明只用旧式会漏检 `dirname(fileURLToPath(...))` 形态
- **判据**：`count(①) < count(②)` 且 ② 含 `paths.mjs:8` 与 `check-current-plans.mjs:24`
- **红绿证据**：红 = 只用旧式验收 → 迁移后可能留 20+ 处层级推根却判绿；绿 = 宽式为 0
- **对应测试**：无（本条是「判据有效性」的元证据，只用于解释 spec:403 为何改成宽式）
- **不覆盖**：**不参与最终验收判定**（spec 已采纳宽式，最终以 TC-027 为准）

#### TC-029（边界）数据目录回溯不算根推导：两边都不报
- **覆盖**：spec:375「L6 只认「从 `HERE` / `dirname(fileURLToPath(import.meta.url))` 起、至少两个 `'..'` 的求根」；数据目录回溯（`resolve(understanding, '..', ...)`）不算」；spec:247 末句
- **前置**：§A.1 `mk databack`（起点是数据变量 `d`）；另取现状样例 [rule-run.mjs:32](file:///d:/Seed/retro-skills/scripts/eval/rule-run.mjs#L32)「`const rootOfUnderstanding = (understanding) => resolve(understanding, '..', '..', '..', '..', '..', '..', '..')`」与 [rule-exec.mjs:56](file:///d:/Seed/retro-skills/scripts/eval/rule-exec.mjs#L56)
- **步骤**：① `--root tmp/tc-lay/databack`；② 迁移后对 `rule-run.mjs` / `rule-exec.mjs` 跑守卫
- **预期**：①exit 0（不报 `E_ROOT_DERIVE`）；②这两个文件也不出现在 `E_ROOT_DERIVE` 里；宽式 `rg`（TC-027）同样不命中它们（因起点不是 `HERE`/`import.meta.url`）
- **判据**：`s1===0 && !/E_ROOT_DERIVE/.test(e1)` 且 ②守卫 exit 0 且 `violations` 中无 `rule-run.mjs` / `rule-exec.mjs`
- **红绿证据**：红 = L6 用「出现 `'..','..'` 即违规」的粗文本规则 → ①exit 1（误报）；绿 = ①0 且 ②不点名
- **对应测试**：`…test.mjs::数据目录回溯不判`（待 plan Task N）
- **不覆盖**：不覆盖「是否应把这两处改成 `join(REPO, …)`」（spec 已定不判，属另案优化）

### 5.4 `check-all` 的调度与 ① 段覆盖面（TC-030–TC-037）

#### TC-030（正）`npm run check` exit 0 且末行 `check 全部通过`
- **覆盖**：AC-11 spec:397；spec:282「`check-all` 的段序、输出契约、失败语义不变」；[check-all.mjs:662](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L662)「`console.log('check 全部通过')`」的既有契约
- **前置**：三批完成
- **步骤**：① `npm run check > tmp/check.out 2> tmp/check.err; echo "EXIT:$?"`
- **预期**：`EXIT:0`；`tmp/check.out` 末行 `check 全部通过`；不含 `check 未通过`
- **判据**：`status===0 && lastLine==='check 全部通过' && !out.includes('check 未通过')`
- **红绿证据**：红 = 任一 runCheck / spawn 路径未改 → `进程启动失败` 或 ENOENT → exit 1；绿 = 末行通过
- **对应测试**：无（整仓集成）
- **不覆盖**：不覆盖段序语义（只要求「不变」）

#### TC-031（正）① 段仍输出 `① 语法检查通过`
- **覆盖**：AC-12 spec:398；spec:274「从只遍历 `skills/` 扩为 `skills/` + `scripts/`，仍排除 `*.test.mjs`」；spec:282「① 段成功仍只打 `① 语法检查通过`（不加计数）」
- **前置**：TC-030 已跑
- **步骤**：① `grep -n '① 语法检查通过' tmp/check.out`
- **预期**：命中 1 行
- **判据**：`grep` exit 0 且命中行数 `=== 1`
- **红绿证据**：红 = 把 `skills/` 的 existsSync 分支写坏 → 打印 `[语法] 未找到 skills/ 目录`；绿 = 命中 1 行
- **对应测试**：无（集成）
- **不覆盖**：不覆盖「扫描数」——spec 已明确不加计数（spec:282），覆盖面由 TC-032 证明

#### TC-032（负/破坏性）`scripts/` 下语法错必须让 `npm run check` 红（AC-12 的正式判据）
- **覆盖**：AC-12 spec:398「在 `scripts/common/lib/zz-syntax-probe.mjs` 写入语法错 → `npm run check`；删除探针后复跑 \| 前者 exit 1 且 stderr 含 `[语法] ... zz-syntax-probe.mjs`；后者末行 `check 全部通过`」；spec:274；R-6 spec:475
- **前置**：`git status --porcelain` 干净；§A.4 探针
- **步骤**：① 落探针；② `npm run check > tmp/check-probe.out 2>&1; echo EXIT:$?`；③ `rm -f scripts/common/lib/zz-syntax-probe.mjs`；④ 复跑 `npm run check`；⑤ `git status --porcelain`
- **预期**：②`EXIT:1` 且输出含 `[语法]` 与 `zz-syntax-probe.mjs`；④`EXIT:0` 且末行 `check 全部通过`；⑤无残留
- **判据**：`s2===1 && /\[语法\].*zz-syntax-probe\.mjs/.test(out2) && s4===0 && lastLine4==='check 全部通过' && gitStatus===''`
- **红绿证据**：红 = ① 段仍只扫 `skills/` → 探针不被发现、`npm run check` exit 0（**核心判别力**）；绿 = ①红 ②绿
- **对应测试**：无（破坏性探针，按 §14 顺序执行）
- **不覆盖**：不覆盖 `skills/` 侧损坏（spec:274 保留原失败语义）

#### TC-033（负/破坏性）`*.test.mjs` 的语法错由 ② 段报、不由 ① 段报
- **覆盖**：spec:274「仍排除 `*.test.mjs`」；[check-all.mjs:59](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L59)「`include: /^(?!.*\.test\.mjs$).*\.mjs$/`」
- **前置**：同 TC-032；探针落 `scripts/common/lib/zz-syntax-probe.test.mjs`
- **步骤**：① 落探针；② `npm run check`；③ 删除；④ `git status`
- **预期**：②exit 1，失败来源是 ② 段（`not ok` / `# fail > 0`），**不是** `[语法]` 点名该测试文件
- **判据**：`status===1 && !/\[语法\].*zz-syntax-probe\.test\.mjs/.test(out) && /not ok|# fail [1-9]/.test(out)`
- **红绿证据**：红 = ① 段误纳 `*.test.mjs` → 出现 `[语法]` 点名（与 spec:274 矛盾）；绿 = 由 ② 段报
- **对应测试**：无（破坏性探针）
- **不覆盖**：不覆盖 `node --test` 的具体 TAP 形态

#### TC-034（正）⑧ 段首末行契约 `tasks N rows R bad 0` / `gate-record ok（…）`
- **覆盖**：AC-06 spec:392；spec:275「⑧ 路径更新」
- **前置**：三批完成
- **步骤**：① `node scripts/dev-workflow/checks/check-gate-record.mjs > tmp/g.out; echo EXIT:$?`
- **预期**：exit 0；首行匹配 `^tasks \d+ rows \d+ bad 0$`；末行以 `gate-record ok（` 开头
- **判据**：`status===0 && /^tasks \d+ rows \d+ bad 0$/.test(first) && /^gate-record ok（/.test(last)`
- **红绿证据**：红 = ⑧ 仍指 `scripts/checks/…`（[check-all.mjs:527](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L527)）→ ENOENT；绿 = 新路径 exit 0
- **对应测试**：`scripts/dev-workflow/checks/check-gate-record.test.mjs`（迁移后，待 plan Task N）
- **不覆盖**：不覆盖签字语义

#### TC-035（正）⑩/⑪ 段首末行契约不变
- **覆盖**：AC-08 spec:394；spec:278/279；[check-all.mjs:610](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L610)（⑪ 走 `judgeRuleQuestionsGate`）
- **前置**：三批完成
- **步骤**：① `node scripts/rule-eval/checks/check-machine-paths.mjs`；② `node scripts/rule-eval/eval/rule-questions.mjs check --rule evidence-before-conclusion`
- **预期**：①exit 0、首行 `machine-paths ok（N 个文件）`；②exit 0、末行 `check ok：N 题`
- **判据**：①`status===0 && /^machine-paths ok（\d+ 个文件）$/.test(first)`；②`status===0 && /^check ok：\d+ 题$/.test(last)`
- **红绿证据**：红 = ⑩/⑪ 路径未改 → `[machine-paths] 进程启动失败`；绿 = 两契约成立
- **对应测试**：`scripts/rule-eval/checks/check-machine-paths.test.mjs`、`scripts/rule-eval/eval/rule-questions.test.mjs`（待 plan Task N）
- **不覆盖**：不覆盖 `RULE_QUESTIONS_HARD_GATE=1` 硬门（本席禁设环境变量）

#### TC-036（正）⑫ 新段被接入且正则允许 `ok（N 个文件）`
- **覆盖**：spec:280「新增 `runCheck('scripts-layout', 'common/checks/check-scripts-layout.mjs', /^scripts-layout ok/)`…正则必须允许 `ok（N 个文件）`」；AC-11 spec:397
- **前置**：TC-030 已跑
- **步骤**：① `grep -n 'scripts-layout ok（' tmp/check.out`；② `grep -n '\[scripts-layout\]' tmp/check.err`
- **预期**：①命中 1 行；②无命中
- **判据**：`count(①)===1 && count(②)===0`
- **红绿证据**：红 = 正则带 `$`（`/^scripts-layout ok$/`）→ 首行带 `（N 个文件）` 不匹配 → 打印 `[scripts-layout] 退出 0 但首行不符`；绿 = 无该行
- **对应测试**：无（集成）
- **不覆盖**：不覆盖其余 6 条 runCheck 正则（同构，由 TC-030 整体绿兜）

#### TC-037（负）`check-all` 内不得残留旧相对路径
- **覆盖**：AC-19 spec:405（`scripts/` 在检索面内）；spec:273（import 4 处）；spec:276/277（两处硬编码）
- **前置**：迁移后
- **步骤**：① `rg -n "'\./(checks|lib|doc|eval|tools)/|'scripts', '(checks|lib|doc|eval|tools)'" scripts/check-all.mjs`
- **预期**：0 命中
- **判据**：`rg` exit 1（无命中）
- **红绿证据**：红 = 只改 import 忘 `spawnSync` 里的三处 `join(root,'scripts','checks'|'eval',…)`（§1 #5/#6）；绿 = 0 命中
- **对应测试**：无（静态检索，建议并入 plan 收口命令）
- **不覆盖**：不覆盖指向 `tools/` 的相对 import（不变且合法）

### 5.5 `package.json` 12 条 script 路径（TC-038–TC-042）

#### TC-038（正）12 条 `node <path>` 全部指向存在的文件
- **覆盖**：spec:286-300（§6.4 表 12 行）；AC-11 spec:397
- **前置**：迁移后
- **步骤**：① `node -e "const p=require('./package.json');const{existsSync}=require('fs');const bad=[];for(const[k,v]of Object.entries(p.scripts)){const m=/^node\s+(\S+)/.exec(v);if(m&&!existsSync(m[1]))bad.push(k+' -> '+m[1])}console.log(bad.length?'BAD:'+bad.join(';'):'OK')"`
- **预期**：stdout 恰为 `OK`
- **判据**：`out==='OK'`
- **红绿证据**：红 = 任一 `rules:*` / `doc:*` 忘改 → `BAD:rules:apply -> scripts/eval/rules-apply.mjs`；绿 = `OK`
- **对应测试**：无（一行静态检查，建议并入 plan 收口命令）
- **不覆盖**：不覆盖可执行性（TC-039 抽查）

#### TC-039（正）5 条代表 script 实跑 exit 0 + 首行契约
- **覆盖**：AC-10 spec:396；AC-06 spec:392；spec:288/291/292/293/294
- **前置**：迁移后
- **步骤**：① `npm run doc:name`；② `npm run gate:record`；③ `npm run check:plans`；④ `npm run check:skill-criteria`；⑤ `npm run doc:sweep`
- **预期**：①首行 `命名检查通过（docs）`；②首行 `tasks N rows R bad 0`；③首行含 `fail 0 => ok`；④首行 `skill-criteria N 条 / 绿 M / 红 K`；⑤exit 0
- **判据**：5 条 `status===0` 且前 4 条首行匹配上述正则（⑤不锁首行）
- **红绿证据**：红 = `doc:*` 仍指 `scripts/doc/` → `MODULE_NOT_FOUND`；绿 = 5 条全绿
- **对应测试**：各同名 `.test.mjs`（待 plan Task N）
- **不覆盖**：不覆盖 `check:observable`（`scs` 外部 CLI，spec:464）

#### TC-040（负）`package.json` 内不得残留旧前缀；测试内旧路径断言由 ② 段兜
- **覆盖**：AC-19 spec:405；spec:286-300；§1 #21（测试侧断言样例）
- **前置**：迁移后
- **步骤**：① `rg -n "scripts/(checks|doc|eval|lib|tools)/" package.json`；② `node --test scripts/common/checks/check-skill-criteria.test.mjs`
- **预期**：①0 命中；②`# fail 0`（该测试里 `pkg.scripts['check:skill-criteria']` 的期望值必须已改成新路径）
- **判据**：`rgExit===1 && testStatus===0`
- **红绿证据**：红 = ①漏 1 条（如 `check:skill-criteria`）→ 命中；或 ②仍断言 `node scripts/checks/check-skill-criteria.mjs` → 测试红（这正是 AC-19 因排除 `*.test.mjs` 抓不到、必须靠 ② 段兜的那一类）；绿 = ①0 ②绿
- **对应测试**：`scripts/common/checks/check-skill-criteria.test.mjs`（迁移后，待 plan Task N）
- **不覆盖**：不覆盖 `tools/…` 前缀（合法）；不覆盖 `docs/**`（历史）

#### TC-041（边界）`rules:clean` 两变体同文件、参数逐字不变
- **覆盖**：spec:298-299；spec:32「行为不变」
- **前置**：迁移后
- **步骤**：① 读两个 script 值；② 断言目标文件相同、仅尾部 `--yes` 差异；③ 断言 `--rule evidence-before-conclusion --all --cache` 原样保留
- **预期**：两值分别为 `node scripts/rule-eval/eval/rule-clean.mjs --rule evidence-before-conclusion --all --cache` 与 `… --cache --yes`
- **判据**：`a.endsWith('--cache') && b===\`${a} --yes\`` 且两者都以 `node scripts/rule-eval/eval/rule-clean.mjs` 开头
- **红绿证据**：红 = 改路径时动了参数顺序/丢了 `--yes`；绿 = 成立
- **对应测试**：`scripts/rule-eval/eval/rule-clean.test.mjs`（迁移后，待 plan Task N）
- **不覆盖**：不覆盖 `--cache` 语义

#### TC-042（边界/破坏性）非 `node` 前缀的 script 与 `engines` 不被误改
- **覆盖**：spec:32「行为不变」；[package.json:12](file:///d:/Seed/retro-skills/package.json#L12)「`"check:observable": "scs check observable …"`」；[package.json:39](file:///d:/Seed/retro-skills/package.json#L39)「`"node": ">=22"`」
- **前置**：迁移前把 `package.json` 复制到 `tmp/pkg-before.json`
- **步骤**：① 逐键比对 before/after；② 断言 `check:observable` 与 `engines` 逐字相同；③ 断言差异键只落在 12 条改路径的键上
- **预期**：差异键集合恰为 12 个（`doc:name`…`rules:clean:apply`）
- **判据**：`JSON.stringify(before['check:observable'])===JSON.stringify(after['check:observable']) && JSON.stringify(before.engines)===JSON.stringify(after.engines) && diffKeys.length===12`
- **红绿证据**：红 = 顺手改了 `scs` 命令或 `engines`；绿 = 12 个键
- **对应测试**：无（人工 + 脚本比对）
- **不覆盖**：不覆盖键的新增（spec:68 非目标）

### 5.6 三批迁移的收口与回滚（TC-043–TC-048）

#### TC-043（正）批 1 收口命令全绿
- **覆盖**：spec:329「S1 批 1 后 … 出口：批 1 收口命令全绿」；spec:338「S0 → S1」
- **前置**：批 1 提交完成
- **步骤**：① `npm run check`；② `node --test "scripts/common/**/*.test.mjs"`；③ `node --test "scripts/dev-workflow/**/*.test.mjs"`；④ `node --test "scripts/agent-modeling/**/*.test.mjs"`（无测试目录则跑该批门禁）
- **预期**：①末行 `check 全部通过`；②③④ 各 `# fail 0`
- **判据**：4 条 `status===0` 且 TAP `# fail 0`
- **红绿证据**：红 = 批 1 漏改 `tools/**` 的 scan import → ②/③ 红；绿 = 全绿
- **对应测试**：各批内测试（待 plan Task N 按批登记）
- **不覆盖**：不覆盖批 2/3 文件

#### TC-044（正）批 2 收口：`npm run check` + rules 系列 + 指纹
- **覆盖**：spec:330「S2 批 2 后 … 指纹已处理」；spec:339；AC-13 spec:399；AC-14 spec:400
- **前置**：批 2 提交完成
- **步骤**：① `npm run check`；② `npm run rules:check`；③ `npm run rules:baseline:check`；④ `node --test "scripts/rule-eval/**/*.test.mjs"`；⑤ `node scripts/rule-eval/eval/rule-eval-status.mjs --rule evidence-before-conclusion`
- **预期**：①末行 `check 全部通过`；②③④ exit 0 / `# fail 0`；⑤不含 `生成器指纹缺文件`
- **判据**：①-④ `status===0`；⑤`status===0 && !out.includes('生成器指纹缺文件')`
- **红绿证据**：红 = 指纹输入未改 → ⑤ 报 `生成器指纹缺文件：scripts/eval/rule-questions.mjs`；绿 = 不含
- **对应测试**：`scripts/rule-eval/lib/generator-fingerprint.test.mjs`（迁移后，待 plan Task N）
- **不覆盖**：不覆盖 G0.5 重签语义（TC-051）与回滚中间态（TC-046）

#### TC-045（正）批 3 收口：docs-placement + 守卫接入
- **覆盖**：spec:331「S3 批 3 后 … 守卫接入并通过」；spec:340；AC-15 spec:401
- **前置**：批 3 提交完成
- **步骤**：① `npm run check`；② `npm run doc:name`；③ `npm run agents:check`；④ `npm run agents:baseline:check`；⑤ `node scripts/common/checks/check-scripts-layout.mjs`
- **预期**：①末行 `check 全部通过`；②首行 `命名检查通过（docs）`；③④exit 0；⑤首行 `scripts-layout ok（N 个文件）`
- **判据**：5 条 `status===0` 且 ②⑤ 首行匹配
- **红绿证据**：红 = 守卫在批 1/2 就接入（旧目录未清）→ ①恒红；绿 = 批 3 后全绿
- **对应测试**：`check-scripts-layout.test.mjs`（待 plan Task N）
- **不覆盖**：不覆盖批 1/2 中间态（TC-043/044）

#### TC-046（负）回滚批 2 后 `npm run check` 仍绿，且指纹中间态有处置记录
- **覆盖**：AC-18 spec:404；spec:345「回滚用 `git revert <batch-commit>`，不用 `git reset --hard`」；spec:347「指纹批次回滚后，`rule-eval-status` 可能报 `rule-changed`…必须显式记录处置结论」
- **前置**：批 2 已提交且收口绿；`git log --oneline -1` 记为 `<b2>`
- **步骤**：① `git revert --no-edit <b2>`（**用户执行**）；② `npm run check`；③ `node scripts/rule-eval/eval/rule-eval-status.mjs --rule evidence-before-conclusion`；④ 读 gate-record 是否有处置结论；⑤ `git revert --no-edit HEAD` 撤销回滚
- **预期**：②末行 `check 全部通过`；③若报 `rule-changed` 则 ④ 必须有「重开 / 保留」的显式结论；⑤回到批 2 状态
- **判据**：`s2===0 && lastLine2==='check 全部通过'` 且（③无 `rule-changed` 或 ④`rg -n "rule-changed|重开|保留" docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md` 命中 ≥1）
- **红绿证据**：红 = 指纹回退后报 `rule-changed` 但无人记录处置（静默跳过）；绿 = ②绿 且 ④有记录
- **对应测试**：无（git + 人工）
- **不覆盖**：不覆盖 `git reset --hard`（spec:345 明令禁止）

#### TC-047（边界）三批 commit 边界：每条只含本批文件
- **覆盖**：spec:345「每批一个独立 commit」；spec:338-340（三批内容）
- **前置**：三批均已提交
- **步骤**：① `git log --oneline -3`；② 对 3 个 commit 各 `git show --name-only <c>`；③ 与 mapping §1 批次归属比对
- **预期**：批 1 全在 `common/**`、`dev-workflow/**`、`agent-modeling/**` + 引用点；批 2 全在 `rule-eval/**` + 指纹/`rules:*`；批 3 全在 `docs-placement/**` + 守卫 + ① 段；差集只含 `package.json`、`scripts/check-all.mjs`
- **判据**：三个文件集合与 mapping 归属的差集 `⊆ {package.json, scripts/check-all.mjs}`
- **红绿证据**：红 = 一个 commit 混两批 → 回滚粒度失效；绿 = 差集受限
- **对应测试**：无（git 检查）
- **不覆盖**：不覆盖 commit message 规范

#### TC-048（边界）S1 中间态守卫必红（证明 A-12 顺序必要）
- **覆盖**：A-12 spec:495；spec:328-329 状态表
- **前置**：批 1 后的提交（`scripts/eval` 等旧目录仍在）
- **步骤**：① `git checkout <batch1>`（**用户执行**）；② `node scripts/common/checks/check-scripts-layout.mjs`；③ 恢复 HEAD
- **预期**：②exit 1 且 stderr 含 `E_LEGACY`
- **判据**：`status===1 && /E_LEGACY/.test(stderr)`
- **红绿证据**：红 = 批 1 就接守卫 → 批 1 收口 `npm run check` 必红（S1 无法出口）；绿 = 批 1 时守卫确实红且未接入
- **对应测试**：无（git 操作）
- **不覆盖**：不覆盖批 2 中间态（同一判据）

### 5.7 指纹、G0.5 与生成侧（TC-049–TC-056）

#### TC-049（正）指纹输入已指向新路径
- **覆盖**：spec:306「输入改成 `scripts/rule-eval/eval/rule-questions.mjs` / `rule-baseline.mjs`；文件本身迁到 `scripts/rule-eval/lib/`」
- **前置**：批 2 完成
- **步骤**：① `node --input-type=module -e "import('./scripts/rule-eval/lib/generator-fingerprint.mjs').then(m=>console.log(m.GENERATOR_INPUTS.join('\n')))"`
- **预期**：3 行，含 `tools/docgen/builders/cli.mjs`、`scripts/rule-eval/eval/rule-questions.mjs`、`scripts/rule-eval/eval/rule-baseline.mjs`；不含 `scripts/eval/`
- **判据**：`out.includes('scripts/rule-eval/eval/rule-questions.mjs') && out.includes('scripts/rule-eval/eval/rule-baseline.mjs') && !out.includes('scripts/eval/')`
- **红绿证据**：红 = 文件搬了但输入列表没改 → 含 `scripts/eval/`；绿 = 三条新路径
- **对应测试**：`scripts/rule-eval/lib/generator-fingerprint.test.mjs`（待 plan Task N）
- **不覆盖**：不覆盖哈希算法

#### TC-050（正）`rule-eval-status` 不报缺失指纹
- **覆盖**：AC-14 spec:400；E-9 spec:363
- **前置**：批 2 完成
- **步骤**：① `node scripts/rule-eval/eval/rule-eval-status.mjs --rule evidence-before-conclusion > tmp/rs.out; echo EXIT:$?`
- **预期**：exit 0；不含 `生成器指纹缺文件`；若出现 `rule-changed` 必须伴随 TC-046/TC-051 的留痕
- **判据**：`status===0 && !out.includes('生成器指纹缺文件')`
- **红绿证据**：红 = 输入路径写错 → 报缺文件、exit 2；绿 = 不含
- **对应测试**：`scripts/rule-eval/eval/rule-eval-status.test.mjs`（待 plan Task N）
- **不覆盖**：不覆盖 `rule-changed` 的业务含义

#### TC-051（正）指纹变化的 G0.5 留痕可检索
- **覆盖**：spec:307「**不掩盖**，按 … G0.5 流程 … 并在 gate-record 记录」；[SKILL.md:60](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L60)
- **前置**：批 2 的 gate-record 已写
- **步骤**：① `rg -n "generatorSha256|生成器指纹|G0\.5" docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md`；② 读命中行
- **预期**：≥1 命中，且至少一行同时出现「指纹/`generatorSha256`」与「处置动作（rule-clean / rules:apply / 重签 / reopen）」
- **判据**：`rg` exit 0 且 命中行同时匹配 `/generatorSha256|生成器指纹/` 与 `/rule-clean|rules:apply|重签|reopen/i`
- **红绿证据**：红 = 指纹变了但静默覆盖 → 0 命中；绿 = 有记录
- **对应测试**：无（人工 + 检索）
- **不覆盖**：不判「重签是否必要」的语义（§11 缺口）

#### TC-052（负）缺指纹输入文件 → 抛 `生成器指纹缺文件`
- **覆盖**：E-9 spec:363；[generator-fingerprint.mjs:22](file:///d:/Seed/retro-skills/scripts/lib/generator-fingerprint.mjs#L22)「`throw new Error(\`生成器指纹缺文件：${rel}（--root=${root}）\`)`」
- **前置**：§A.3 `tmp/tc-fp`（缺 `rule-baseline.mjs`）
- **步骤**：① `node --input-type=module -e "import('./scripts/rule-eval/lib/generator-fingerprint.mjs').then(m=>{try{m.generatorFingerprint('tmp/tc-fp')}catch(e){console.log(e.message);process.exit(7)}})"`
- **预期**：exit 7；消息含 `生成器指纹缺文件` 与 `rule-baseline.mjs`
- **判据**：`status===7 && /生成器指纹缺文件/.test(out) && /rule-baseline\.mjs/.test(out)`
- **红绿证据**：红 = 缺文件时返回空哈希/跳过 → 无异常；绿 = 抛错并点名
- **对应测试**：`generator-fingerprint.test.mjs::缺文件抛错`（待 plan Task N）
- **不覆盖**：不覆盖 `--init` 侧 exit 2（行为不变）

#### TC-053（边界）搬动后指纹必须变化（不得被伪造成常量）
- **覆盖**：spec:307「搬动与 import 变化必然改指纹；**不掩盖**」；R-1 spec:470
- **前置**：迁移**前**在 `tmp/fp-before.txt` 记录 `generatorSha256`；迁移后同法取值
- **步骤**：① 比对前后 `generatorSha256`；② 断言不同
- **预期**：两者不同，且差异能由 `GENERATOR_INPUTS` 路径变化解释
- **判据**：`before !== after`
- **红绿证据**：红 = 把哈希改成常量/白名单跳过输入 → 前后相等（**正是要防的掩盖**）；绿 = 不等
- **对应测试**：`generator-fingerprint.test.mjs::路径变化改变指纹`（待 plan Task N）
- **不覆盖**：不覆盖「值应等于多少」（无 golden，只判变化性）

#### TC-054（正）`matrix-leaves.md` 生成命令指向新路径
- **覆盖**：spec:308「`matrix-leaves.md:3` \| 重新生成 …，以生成为准」；AC-19 spec:405
- **前置**：批 2 完成
- **步骤**：① `rg -n "scripts/eval/" tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/matrix-leaves.md`；② `head -3 …/matrix-leaves.md`
- **预期**：①0 命中；②第 3 行含 `node scripts/rule-eval/eval/rule-questions.mjs matrix --rule evidence-before-conclusion`
- **判据**：`rgExit===1` 且 `line3.includes('scripts/rule-eval/eval/rule-questions.mjs') && !line3.includes('scripts/eval/')`
- **红绿证据**：红 = 手改漏了 → ①命中；绿 = 0 命中且新路径
- **对应测试**：`scripts/rule-eval/eval/rule-questions.test.mjs`（生成物锁定部分，待 plan Task N）
- **不覆盖**：不覆盖「必须走生成器」的过程要求（§9）

#### TC-055（负）历史 `deviations.json` 的旧路径**必须仍在**
- **覆盖**：E-11 spec:365；spec:310「`deviations.json:7` … **不改**」
- **前置**：批 2 完成
- **步骤**：① `rg -c "scripts/eval/rule-report.mjs" …/execution/deviations.json`；② `sha()` 与 `tmp/tc-before/` 比对
- **预期**：①命中 1；②sha 不变
- **判据**：`count===1 && sha-before===sha-after`
- **红绿证据**：红 = 「旧路径清零」误清历史账 → 命中 0、sha 变；绿 = 命中 1 且 sha 不变
- **对应测试**：无（人工 + sha）
- **不覆盖**：不覆盖其它历史 `reason` 文本（抽样此条）

#### TC-056（边界）`agents/*.md` / `rules/*.md` 不因本次搬迁产生路径字符串
- **覆盖**：spec:309「`agents/*.md` / `rules/*.md` \| 当前无 `scripts/` 字符串…以基线为准」；PRD §0.3-14
- **前置**：迁移后
- **步骤**：① `rg -n "scripts/" agents rules`
- **预期**：0 命中
- **判据**：`rg` exit 1（无命中）
- **红绿证据**：红 = 为「修」生成物而手写命令进卡面 → 命中；绿 = 0 命中
- **对应测试**：`npm run agents:check` / `rules:check`（TC-057/058）
- **不覆盖**：不覆盖卡面语义

### 5.8 生成物与基线（TC-057–TC-060）

#### TC-057（正）`agents:check` + `agents:baseline:check` exit 0
- **覆盖**：AC-13 spec:399；spec:309
- **前置**：批 3 完成
- **步骤**：① `npm run agents:check`；② `npm run agents:baseline:check`
- **预期**：两次 exit 0，无 `DIFF` / `drift` 类失败行
- **判据**：`status===0 && status2===0`
- **红绿证据**：红 = `commands.mjs` 的 verbs 未改 → 生成物与基线不一致；绿 = 双绿
- **对应测试**：`tools/docgen/builders/agents/test/**`（既有）
- **不覆盖**：不覆盖生成器内部判据

#### TC-058（正）`rules:check` + `rules:baseline:check` exit 0
- **覆盖**：AC-13 spec:399
- **前置**：批 2/3 完成
- **步骤**：① `npm run rules:check`；② `npm run rules:baseline:check`
- **预期**：两次 exit 0
- **判据**：`status===0 && status2===0`
- **红绿证据**：红 = rule 投影与基线漂移；绿 = 双绿
- **对应测试**：既有 docgen 测试
- **不覆盖**：不覆盖 rule 正文语义（spec:67）

#### TC-059（负）生成物 diff 只允许路径字符串变化（E-10）
- **覆盖**：E-10 spec:364；PRD F-14 验收 2「差异只有路径字符串；无判据 / 数据差异」
- **前置**：迁移前把 `agents/`、`rules/`、`tools/docgen/models/rules/jsons/**` 复制到 `tmp/gen-before/`
- **步骤**：① 按 plan 的生成步骤重跑生成器；② `git diff -U0 -- agents rules tools/docgen/models/rules/jsons`；③ 逐行看 `^[-+]` 行
- **预期**：差异行只含路径子串变化；不含判据措辞、数字、表格结构变化
- **判据**：`git diff` 的 `^[-+]` 行经 `sed` 抹掉 `scripts/[a-z-]+/[a-z-]+/` 后剩余差异行数 `=== 0`
- **红绿证据**：红 = 重跑时顺手改了模板措辞 → 剩余差异 > 0；绿 = 0
- **对应测试**：无（diff 审阅）
- **不覆盖**：不覆盖「路径字符串是否该出现在生成物里」（spec:309 已定：不该）

#### TC-060（正）`matrix-leaves.md` 与 `deviations.json` 的「改 / 不改」同时成立
- **覆盖**：spec:308（改）+ spec:310（不改）+ E-11 spec:365（同目录两种处置并存）
- **前置**：批 2 完成
- **步骤**：① `rg -c "scripts/eval/" …/understanding/matrix-leaves.md`（期望 0）；② 同式查 `…/execution/deviations.json`（期望 1）
- **预期**：同目录两条相反结论同时成立
- **判据**：`count1===0 && count2===1`
- **红绿证据**：红 = 用一条全局 `rg` 清零（误伤历史）或一条全局豁免（漏改生成物）→ 有一个数不符；绿 = 0 与 1
- **对应测试**：无（人工/脚本）
- **不覆盖**：不覆盖 `deviations.json` 其它条目

### 5.9 门禁回归、单源自指与 E-13（TC-061–TC-074）

#### TC-061（正）AC-06：dev-workflow 两个门禁的首末行契约
- **覆盖**：AC-06 spec:392；spec:275；PRD F-07 验收 1/2
- **前置**：迁移后
- **步骤**：① `node scripts/dev-workflow/checks/check-gate-record.mjs`；② `node scripts/dev-workflow/checks/check-current-plans.mjs`；③ `npm run doc:sweep`
- **预期**：①首行 `tasks N rows R bad 0`、末行 `gate-record ok（…）`；②首行含 `fail 0 => ok`；③exit 0
- **判据**：三条 `status===0` 且首行正则匹配
- **红绿证据**：红 = 移到 `scripts/dev-workflow/checks/` 后 `REPO` 多一层 → 找不到 `docs` → 报错；绿 = 契约成立
- **对应测试**：`check-gate-record.test.mjs`、`check-current-plans.test.mjs`（迁移后，待 plan Task N）
- **不覆盖**：不覆盖 `check-plan` 的四条判据内容

#### TC-062（正）AC-07：agent-modeling 两个门禁首行不变
- **覆盖**：AC-07 spec:393
- **前置**：迁移后
- **步骤**：① `node scripts/agent-modeling/checks/check-command-layer.mjs`；② `node scripts/agent-modeling/checks/check-before-after.mjs`；③ `node --test tools/docgen/builders/agents/test/policy-layer-render.test.mjs`
- **预期**：①首行 `command-layer ok`；②首行 `before-after ok（0 处「先改后记」字样）`；③`# fail 0`
- **判据**：①②`status===0` 且首行匹配；③`testStatus===0`
- **红绿证据**：红 = `policy-layer-render.test.mjs:6` 的 import 未改 → ③ ENOENT；绿 = 三项成立
- **对应测试**：上述三个文件（迁移后路径，待 plan Task N）
- **不覆盖**：不覆盖卡面语义

#### TC-063（正）AC-08：rule-eval 两个门禁首行不变
- **覆盖**：AC-08 spec:394
- **前置**：迁移后
- **步骤**：① `node scripts/rule-eval/checks/check-machine-paths.mjs`；② `node scripts/rule-eval/checks/check-exec-submissions.mjs`
- **预期**：①exit 0、首行 `machine-paths ok（N 个文件）`；②exit 0、首行匹配 `^exec-submissions ok（\d+ run / \d+ accepted；legacy \d+）$`
- **判据**：两条 `status===0` 且首行正则匹配（不锁 N 值）
- **红绿证据**：红 = 扫描根多一层 → 扫 0 文件仍报 ok（需 TC-016 的失能思路对照）；绿 = 契约成立
- **对应测试**：`scripts/rule-eval/checks/*.test.mjs`（迁移后，待 plan Task N）
- **不覆盖**：不覆盖提交账语义

#### TC-064（正）AC-09：rule-eval 入口与私有库测试绿
- **覆盖**：AC-09 spec:395
- **前置**：批 2 完成
- **步骤**：① `node --test "scripts/rule-eval/eval/*.test.mjs"`；② `node --test "scripts/rule-eval/lib/*.test.mjs"`
- **预期**：两次 `# fail 0`；`# tests N` 不为 0
- **判据**：`status1===0 && status2===0 && /# tests [1-9]/`
- **红绿证据**：红 = 测试内 `HERE/../..` 未加一层 → 读不到 `rules/` → 大量红；绿 = 双绿
- **对应测试**：上述两组测试本身（待 plan Task N）
- **不覆盖**：不覆盖用例数是否与迁移前相同（新增 `repo-root` 测试会加数）

#### TC-065（正）AC-10：docs-placement 测试绿 + `doc:name` 通过
- **覆盖**：AC-10 spec:396
- **前置**：批 3 完成
- **步骤**：① `npm run doc:name`；② `node --test "scripts/docs-placement/doc/*.test.mjs"`
- **预期**：①首行 `命名检查通过（docs）`；②`# fail 0`
- **判据**：`status1===0 && first1==='命名检查通过（docs）' && status2===0`
- **红绿证据**：红 = `doc-name.mjs` 的 `ROOT` 多一层 → 扫不到 `docs/`；绿 = 契约成立
- **对应测试**：`scripts/docs-placement/doc/*.test.mjs`（待 plan Task N）
- **不覆盖**：不覆盖改名/补时间戳行为

#### TC-066（正）AC-04：公共库测试绿
- **覆盖**：AC-04 spec:390
- **前置**：批 1 完成
- **步骤**：① `node --test "scripts/common/lib/*.test.mjs"`
- **预期**：`# fail 0`；含 `intake.test.mjs`、`scan.test.mjs`、`repo-root.test.mjs`
- **判据**：`status===0 && /# fail 0/` 且 stdout 出现三个文件名
- **红绿证据**：红 = `scan.test.mjs` 相对路径未改 → ENOENT；绿 = 三文件全绿
- **对应测试**：上述三个文件（待 plan Task N）
- **不覆盖**：不覆盖 `md-table` 库测试（在 `common/doc`）

#### TC-067（正）AC-05：公共门禁测试绿
- **覆盖**：AC-05 spec:391
- **前置**：批 3 完成
- **步骤**：① `node --test "scripts/common/checks/*.test.mjs"`
- **预期**：`# fail 0`；含 `check-scripts-layout.test.mjs`、`check-skill-dir-single-source.test.mjs`、`check-markdown-generation.test.mjs`
- **判据**：`status===0 && /# fail 0/` 且三个文件名出现
- **红绿证据**：红 = 守卫测试与守卫本体路径不一致 → ENOENT；绿 = 全绿
- **对应测试**：上述文件（待 plan Task N）
- **不覆盖**：不覆盖 `check-observable.test.mjs` 的 `scs` 外部依赖（spec:464）

#### TC-068（正）单源守卫自身通过（自指已改）
- **覆盖**：E-8 spec:362；spec:316「单源守卫自指要改两处」；AC-19 spec:405
- **前置**：批 3 完成
- **步骤**：① `node scripts/common/checks/check-skill-dir-single-source.mjs > tmp/sd.out; echo EXIT:$?`；② `rg -n "scripts/checks/skill-dir\.mjs" scripts/common/checks/check-skill-dir-single-source.mjs`
- **预期**：①exit 0、末行 `skill-dir ok`；②0 命中
- **判据**：`status===0 && /skill-dir ok/.test(out) && rgExit===1`
- **红绿证据**：红 = 允许路径仍是 `scripts/checks/skill-dir.mjs` → 新位置文件被判「第二份实现」，exit 1；绿 = `skill-dir ok`
- **对应测试**：`scripts/common/checks/check-skill-dir-single-source.test.mjs`（待 plan Task N）
- **不覆盖**：不覆盖 `listSkillDirs` 第二实现的其他形态（由该测试自身覆盖）

#### TC-069（负）单源守卫允许路径未改 → 必红（自指判别力）
- **覆盖**：E-8 spec:362；[check-skill-dir-single-source.mjs:17](file:///d:/Seed/retro-skills/scripts/checks/check-skill-dir-single-source.mjs#L17)
- **前置**：`tmp/tc-srcdir/scripts/common/checks/skill-dir.mjs` 落一份（临时根）
- **步骤**：① 调 `scanSkillDirSources({repoRoot:'tmp/tc-srcdir'})`
- **预期**：返回非空数组，含 `scripts/common/checks/skill-dir.mjs: 第二份 skill-dir.mjs`
- **判据**：`Array.isArray(r) && r.length===1 && /第二份 skill-dir\.mjs/.test(r[0])`
- **红绿证据**：红 = 守卫恒返回 `[]`（失能）→ 抓不到违规；绿 = 命中 1 条
- **对应测试**：`check-skill-dir-single-source.test.mjs::旧路径不许通过`（待 plan Task N）
- **不覆盖**：不覆盖 `realpath` 平台差异分支

#### TC-070（边界）`check-migration-contract.test.mjs` 保留并改用 `repo-root`
- **覆盖**：E-13 spec:367「**保留并改用 `repo-root`**；不允许「留着不跑」」；D-3 spec:510；A-16 spec:499；R-7 spec:476
- **前置**：迁移后（文件在 `scripts/common/checks/`）
- **步骤**：① 确认文件存在；② `rg -n "repo-root" scripts/common/checks/check-migration-contract.test.mjs`；③ `rg -n "'\.\.',\s*'\.\.'" scripts/common/checks/check-migration-contract.test.mjs`；④ `node --test scripts/common/checks/check-migration-contract.test.mjs`
- **预期**：①存在；②命中 ≥1（已改 import `../lib/repo-root.mjs`）；③0 命中（不再层级推根）；④`# fail 0`
- **判据**：`exists && rgExit2===0 && rgExit3===1 && testStatus===0`
- **红绿证据**：红 = 文件搬了、`ROOT` 仍 `'..','..'` → ④ 读不到 `docs/devworkflows/20261109211349-*` → 红；或直接删文件（与 spec:367「保留」冲突）；绿 = ②③④ 全真
- **对应测试**：该文件自身（待 plan Task N 改 `ROOT`）
- **不覆盖**：不覆盖它断言的历史迁移内容（`docs/devworkflows/20261109211349-script-layer-refactor/*`）

#### TC-071（负）`check-current-plans` 硬编码未改 → `check:plans` 红
- **覆盖**：spec:316 同类（脚本内部硬编码）；[check-current-plans.mjs:25](file:///d:/Seed/retro-skills/scripts/checks/check-current-plans.mjs#L25)；AC-19 spec:405
- **前置**：迁移后
- **步骤**：① `rg -n "scripts/checks/check-plan\.mjs" scripts/dev-workflow/checks/check-current-plans.mjs`；② `npm run check:plans; echo EXIT:$?`
- **预期**：①0 命中；②exit 0 且首行含 `fail 0 => ok`
- **判据**：`rgExit===1 && status===0`
- **红绿证据**：红 = `:25` 仍指旧路径 → 子进程 ENOENT → `fail > 0` 或 exit 2；绿 = 两项成立
- **对应测试**：`scripts/dev-workflow/checks/check-current-plans.test.mjs`（待 plan Task N）
- **不覆盖**：不覆盖清单文件 `docs/superpowers/plans/current.json` 内容

#### TC-072（正）markdown 扫描器通过且豁免表已是新路径
- **覆盖**：spec:315（脚本内命令串）；spec:316（自指两处）；AC-19 spec:405
- **前置**：批 3 完成
- **步骤**：① `node scripts/common/checks/check-markdown-generation.mjs > tmp/mdg.out; echo EXIT:$?`；② `rg -n "scripts/(checks|lib|eval|doc|tools)/" scripts/common/checks/check-markdown-generation.mjs`
- **预期**：①exit 0、首行 `markdown-generation ok（N 个文件 / M 条豁免）`；②0 命中
- **判据**：`status===0 && /^markdown-generation ok（\d+ 个文件 \/ \d+ 条豁免）$/.test(first) && rgExit===1`
- **红绿证据**：红 = 豁免表仍写旧路径 → 「文件+规则」豁免不再匹配 → 新命中、exit 1；绿 = 契约成立
- **对应测试**：`scripts/common/checks/check-markdown-generation.test.mjs`（待 plan Task N）
- **不覆盖**：不覆盖黑名单规则本身（spec:32）

#### TC-073（负）自指豁免未更新 → 扫描器命中自己（E-8 具体化）
- **覆盖**：spec:316；[check-markdown-generation.mjs:26](file:///d:/Seed/retro-skills/scripts/checks/check-markdown-generation.mjs#L26)
- **前置**：把豁免表复制到 `tmp/tc-mdg/`（自指项仍写旧路径），或以 `--root tmp/tc-mdg` 跑
- **步骤**：① 断言实现里自指项文件路径为 `scripts/common/checks/check-markdown-generation.mjs`；② 用缺该豁免的临时根跑扫描
- **预期**：①字面量已是新路径；②临时根里该文件自指命中、exit 1
- **判据**：①`/scripts\/common\/checks\/check-markdown-generation\.mjs/.test(readFileSync(...))`；②`status===1 && /check-markdown-generation\.mjs/.test(stderr)`
- **红绿证据**：红 = 豁免表照抄未改 → 真仓扫描时自身命中 → markdown 段红；绿 = ①成立
- **对应测试**：`check-markdown-generation.test.mjs::自指豁免`（待 plan Task N）
- **不覆盖**：不覆盖其余 8 条文件级豁免的语义

#### TC-074（边界）行级豁免在搬动后仍对齐（行号不漂）
- **覆盖**：spec:316；[check-markdown-generation.mjs:48](file:///d:/Seed/retro-skills/scripts/checks/check-markdown-generation.mjs#L48)「`line: 172`」与 [:49](file:///d:/Seed/retro-skills/scripts/checks/check-markdown-generation.mjs#L49)「`line: 185`」
- **前置**：批 2 完成（`rule-report.mjs` 已迁到 `scripts/rule-eval/eval/`）
- **步骤**：① `node scripts/common/checks/check-markdown-generation.mjs --json > tmp/mdg.json`；② 看 `hits` 是否含 `rule-report.mjs` 的 172/185 行
- **预期**：不含；若搬家时同批改了内容导致行号漂移，豁免须同步到新行号
- **判据**：`json.hits.every(h => !(h.file.includes('rule-report.mjs') && [172,185].includes(h.line)))`
- **红绿证据**：红 = 只改路径不改 line → 豁免挂错行 → 出现命中；绿 = 无命中
- **对应测试**：`check-markdown-generation.test.mjs::行级豁免对齐`（待 plan Task N）
- **不覆盖**：不覆盖「改路径不该动行号」的实现承诺

### 5.10 旧路径清零、历史边界与总账（TC-075–TC-085）

#### TC-075（正）AC-02：五个旧目录全部不存在
- **覆盖**：AC-02 spec:388
- **前置**：批 3 完成
- **步骤**：① `node -e "const{existsSync}=require('fs');for(const x of ['checks','doc','eval','lib','tools'])console.log('scripts/'+x,existsSync('scripts/'+x))"`
- **预期**：5 行全部 `false`
- **判据**：`out` 中 `true` 计数 `=== 0`
- **红绿证据**：红 = 留了空壳目录 → 出现 `true`（且 TC-006 证明守卫会抓）；绿 = 全 false
- **对应测试**：无（静态存在性）
- **不覆盖**：不覆盖目录内残留文件（`git status` 显示，TC-001 兜）

#### TC-076（正）AC-03：目标目录齐全（关键文件抽查）
- **覆盖**：AC-03 spec:389
- **前置**：批 3 完成
- **步骤**：① 逐条 `existsSync`：`scripts/check-all.mjs`；`scripts/common/lib/{scan,json,cli,intake,md-table,repo-root}.mjs`；`scripts/common/checks/{skill-dir,check-scripts-layout,check-model-prose,check-skill-criteria,check-markdown-generation,test-skip-allowlist,check-skill-dir-single-source}.mjs`；`scripts/common/doc/md-table.mjs`；`scripts/common/tools/search.mjs`；`scripts/dev-workflow/checks/{check-plan,check-gate-record,check-current-plans,scope-sweep}.mjs`；`scripts/agent-modeling/checks/{check-command-layer,check-before-after}.mjs`；`scripts/rule-eval/checks/{check-exec-submissions,check-machine-paths,rule-questions-gate}.mjs`；`scripts/rule-eval/eval/rule-questions.mjs`；`scripts/rule-eval/lib/{paths,generator-fingerprint}.mjs`；`scripts/docs-placement/doc/{doc-name,doc-rename,doc-migrate-stamps}.mjs`
- **预期**：全部 `true`
- **判据**：缺失项数组长度 `=== 0`
- **红绿证据**：红 = `check-all.mjs` 被误搬进 `common/`（spec:142「根层文件 \| 只允许 `check-all.mjs`」）→ 缺项；绿 = 0 缺失
- **对应测试**：无（静态存在性）
- **不覆盖**：不覆盖 98 个文件逐一对账（AC-01，TC-077）

#### TC-077（人工核）AC-01：`mapping.md` 与磁盘逐文件对账
- **覆盖**：AC-01 spec:387「每个文件恰有一个新路径；无未归属」
- **前置**：迁移后
- **步骤**：① `Get-ChildItem scripts -Recurse -File -Filter *.mjs | % { $_.FullName.Replace((Get-Location).Path + '\','').Replace('\','/') } | Sort-Object > tmp/disk.txt`；② 从 `mapping.md` §1 抽「新路径」列 `> tmp/map.txt`；③ 双向 diff
- **预期**：两集合相等（4 个新增须已在 mapping 登记）
- **判据**：双向差集只含 4 个新增且它们在 `tmp/map.txt` 中
- **红绿证据**：红 = 有文件没进 mapping（「未归属」）；绿 = 差集为空
- **对应测试**：无（人工对账）；由 spec 作者签认
- **不覆盖**：不覆盖「归属是否正确」的语义判断（TC-021、§11）

#### TC-078（正）AC-19：活目录旧前缀 0 命中（排除历史与测试夹具）
- **覆盖**：AC-19 spec:405「在 `skills/`、`tools/`、`package.json`、`scripts/` 检索 `scripts/(checks|doc|eval|lib|tools)/`，排除 `docs/**`、`**/deviations.json`、`**/*.test.mjs` \| 0 命中（负例测试夹具可含旧路径）」；spec:318
- **前置**：三批完成
- **步骤**：① `rg -n "scripts/(checks|doc|eval|lib|tools)/" skills tools package.json scripts --glob '!**/*.test.mjs' --glob '!**/deviations.json'`；② 同一命令追加 `--glob '!docs/**'` 后复跑；③ 断言 `skills/rule-eval/**` 与 `tools/**` 不再命中
- **预期**：①②均 0 命中；③为 1 的真子集（`skills/rule-eval/**`、`tools/**` 各自 0）
- **判据**：两次 `rg` 均 exit 1（无命中）；另跑 `rg -c "scripts/(lib|eval)/" skills/rule-eval` exit 1
- **红绿证据**：红 = 漏改（例如 [SKILL.md:65](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L65) 的 `scripts/lib/handoff.mjs`、`skills/rule-eval/SKILL.md:99` 的 `生成器指纹缺文件` 命令清单）→ 命中；或**不加 `--glob '!**/*.test.mjs'`** → 命中测试夹具（[check-skill-dir-single-source.test.mjs:29](file:///d:/Seed/retro-skills/scripts/checks/check-skill-dir-single-source.test.mjs#L29) 的 `skills/other/scripts/checks/skill-dir.mjs`）→ 假红；绿 = 加排除后 0 命中
- **对应测试**：无（静态检索，建议并入 plan 收口命令）
- **不覆盖**：不覆盖 `docs/**`（TC-079）、`deviations.json`（TC-055）、`*.test.mjs`（由 ② 段兜，见 TC-040）

#### TC-079（负）`docs/**` 仍应命中旧路径（检索式有效性反证）
- **覆盖**：E-11 spec:365；spec:62；R-3 spec:472
- **前置**：三批完成
- **步骤**：① `rg -c "scripts/(checks|eval|lib|doc|tools)/" docs | wc -l`
- **预期**：命中文件数 `> 0`（历史记录按 docs-placement 保留）
- **判据**：`count > 0`
- **红绿证据**：红 = 有人把 `docs/**` 也清零（违反 spec:62），或检索式写坏导致全仓 0 命中（TC-078 的绿就成了假绿）；绿 = `> 0` 且 TC-078 为 0
- **对应测试**：无（静态检索）
- **不覆盖**：不覆盖具体哪些历史文件必须保留（docs-placement 规则）

#### TC-080（负）`docs/**` 历史文件内容零改动（除本任务新增件）
- **覆盖**：spec:62；spec:314；R-3 spec:472
- **前置**：迁移前 `git status --porcelain` 干净
- **步骤**：① `git diff --name-only -- docs | rg -v "scripts-ownership-regroup"`；② 逐文件 `git diff` 看是否有旧→新路径替换
- **预期**：①输出为空（三个任务目录都以 `…scripts-ownership-regroup` 结尾，被同一排除式覆盖：`docs/prd/20261127114835-scripts-ownership-regroup/`、`docs/devworkflows/20261127114835-scripts-ownership-regroup/`、`docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design*.md`）；②无「旧路径被替换」型改动
- **判据**：①`rg` exit 1（无其它 docs 变更）；②`git diff -- docs` 的 `^[-+]` 行不含 `scripts/(checks|doc|eval|lib|tools)/`
- **红绿证据**：红 = 用 `sed -i` 全仓替换 → 历史 plans/reports 被改；或排除式写成完整时间戳前缀 `2026-11-27-scripts-ownership-regroup`（漏掉 `20261127114835-…` 两个目录）→ ① 出现这两个目录、误判成违规；绿 = ①空 ②无旧路径行
- **对应测试**：无（git 检查）；由评审复核
- **不覆盖**：不覆盖本任务新增文档的内容正确性

#### TC-081（边界）`.session/` 零改动（或明写不可复原）
- **覆盖**：spec:61「不迁 `.session/`」；A-7 spec:490；[.gitignore:12](file:///d:/Seed/retro-skills/.gitignore#L12)「`.session/`」
- **前置**：轮初记录 `.session/` 树指纹到 `tmp/session-before.txt`（该目录 gitignored，**无 git 基线可复原**）
- **步骤**：① 跑完全部用例；② 重算树指纹
- **预期**：指纹相同；若被改，明写「不可复原 + 缺失基线」并按席卡「越界处置」登记
- **判据**：`tree-before===tree-after`；或输出 `不可复原 + 缺失基线`（二者之一，不得静默）
- **红绿证据**：红 = 迁移脚本 `git mv` 扫到 `.session/` 同名脚本 → 指纹变；绿 = 不变
- **对应测试**：无（人工快照）
- **不覆盖**：不覆盖 `.session/` 内部结构语义（spec:422「不测 `.session/`」）

#### TC-082（正）`tools/**` import 可解析且既有测试绿
- **覆盖**：spec:52（工具侧）；mapping §2.4；spec:314
- **前置**：批 1 完成
- **步骤**：① `node -e "import('./tools/observation-check/gate-run.mjs').then(()=>console.log('OK')).catch(e=>{console.log('ERR:'+e.code);process.exit(1)})"`；② `node -e "import('./tools/docgen/builders/agents/check-quotes.mjs').then(()=>console.log('OK'))"`；③ `node --test tools/docgen/builders/agents/test/dev-workflow-files.test.mjs`
- **预期**：①② stdout `OK`；③`# fail 0`
- **判据**：`out1==='OK' && out2==='OK' && status3===0`
- **红绿证据**：红 = `gate-run.mjs:11` 仍 import `../../scripts/lib/scan.mjs` → `ERR:ERR_MODULE_NOT_FOUND`；绿 = 三项成立
- **对应测试**：`tools/observation-check/*.test.mjs`、`dev-workflow-files.test.mjs`（既有）
- **不覆盖**：不覆盖 `tools/docgen` 内部判据

#### TC-083（正）`skilldependencies/validate.test.mjs` 绿
- **覆盖**：spec:53（依赖清单）；mapping §2.6
- **前置**：批 1 完成
- **步骤**：① `node --test skilldependencies/validate.test.mjs`
- **预期**：`# fail 0`
- **判据**：`status===0 && /# fail 0/`
- **红绿证据**：红 = [validate.test.mjs:8](file:///d:/Seed/retro-skills/skilldependencies/validate.test.mjs#L8)「`import … '../scripts/checks/skill-dir.mjs'`」未改 → ENOENT；绿 = 全绿
- **对应测试**：该文件自身
- **不覆盖**：不覆盖 `:39` 注释路径（无断言，代码审查）

#### TC-084（边界）`tools/**/test/**` 的跨层 import 不触发守卫（A-3）
- **覆盖**：spec:159「`tools/**/test/**` 的测试 import 不算归属依据」；spec:265「测试夹具：`tools/**/test/**` 的 import 不参与 L5（只扫 `scripts/**` 的生产文件）」；A-3 spec:486
- **前置**：迁移后（`policy-layer-render.test.mjs` 仍 import `scripts/agent-modeling/checks/check-command-layer.mjs`）
- **步骤**：① `node scripts/common/checks/check-scripts-layout.mjs`；② `node --test tools/docgen/builders/agents/test/policy-layer-render.test.mjs`
- **预期**：①exit 0（守卫不扫 `tools/`）；②`# fail 0`
- **判据**：`status1===0 && status2===0`
- **红绿证据**：红 = 守卫把 `tools/**` 纳入扫描 → 该测试 import 被判跨层 → exit 1；绿 = 双绿
- **对应测试**：`policy-layer-render.test.mjs`（既有）
- **不覆盖**：不覆盖 `scripts/**/*.test.mjs` 是否被 L5/L6 扫（spec:252 已定只扫生产文件，TC-020 验托管）

#### TC-085（人工核）AC-20：spec / testcase 绑定五条判据
- **覆盖**：AC-20 spec:406
- **前置**：本文件与 spec 均在 `docs/superpowers/specs/`
- **步骤**：① 核对本文件存在；② 核对头部「独立性声明」；③ 逐条抽查五要素与负例比例（§6.4）；④ 核对 spec 内有指向本文件的外链（spec:424）；⑤ 核对 plan 的开卷清单含 spec 与 testcase 两份
- **预期**：五项全真
- **判据**：人工：spec 作者 + 交付审计逐项打勾；机器辅助：`rg -n "testcase" <spec>` 命中 1 行
- **红绿证据**：红 = testcase 缺失或五要素缺项 → spec 不得进 writing-plans；绿 = 五项全真
- **对应测试**：无（文档核验）
- **不覆盖**：不覆盖本文件判据质量本身（议会互审）

---

## 6 覆盖总表

### 6.1 用例总表（85 行，与 §5 正文一一对应）

| 用例 ID | 覆盖的 spec 条目 | 层级 | 正/负 | 判据类型 | 执行方式 | 优先级 |
|---|---|---|---|---|---|---|
| TC-001 | spec:267 / `.gitignore:28` | 集成 | 边界 | 机器 | `git status` + 树指纹 | P0 |
| TC-002 | spec:310 / spec:62 / spec:314 | 集成 | 边界 | 机器 | `sha()` 比对 | P0 |
| TC-003 | AC-15 spec:401 / spec:231 | 单元 | 正 | 机器 | `check-scripts-layout.mjs` | P0 |
| TC-004 | spec:224 / spec:236 | 单元 | 边界 | 机器 | 同上 `--json` | P0 |
| TC-005 | E-1 spec:355 / L1 spec:242 | 单元 | 负 | 机器 | `--root`（legacy） | P0 |
| TC-006 | E-1 spec:355 / spec:242 | 单元 | 负 | 机器 | `--root`（空壳） | P0 |
| TC-007 | E-2 spec:356 / L2 spec:243 | 单元 | 负 | 机器 | `--root`（owner） | P0 |
| TC-008 | E-3 spec:357 / L3 spec:244 | 单元 | 负 | 机器 | `--root`（common/eval） | P0 |
| TC-009 | E-3 spec:357 / spec:244 | 单元 | 负 | 机器 | `--root`（skill/tools） | P0 |
| TC-010 | L2 spec:243 / L4 spec:245 | 单元 | 负 | 机器 | `--root`（rootfile、name） | P0 |
| TC-011 | E-4 spec:358 / spec:159 | 单元 | 负 | 机器 | `--root`（common→skill） | P0 |
| TC-012 | E-5 spec:359 / spec:159 | 单元 | 负 | 机器 | `--root`（skill→skill） | P0 |
| TC-013 | E-6 spec:360 / L6 spec:247 / AC-17 | 单元 | 负 | 机器 | `--root`（两种起点） | P0 |
| TC-014 | spec:262（`E_READ`） | 单元 | 负 | 机器 | `--root`（同名目录） | P0 |
| TC-015 | spec:233 / spec:236（usage 优先） | 单元 | 负 | 机器 | `--bogus` 与 `--json --bogus` 双探针 | P0 |
| TC-016 | E-14 spec:368 / spec:234 / spec:255 | 单元 | 边界 | 机器 | `--root`（empty） | P0 |
| TC-017 | spec:246 / spec:374 / A-10 spec:493 | 单元 | 边界 | 机器 | `--root`（dyn） | P1 |
| TC-018 | spec:253 / spec:256 / spec:401 | 单元 | 边界 | 机器 | 真仓 `--json` | P0 |
| TC-019 | spec:377 / E-4·E-5 | 单元 | 边界 | 机器 | `--root`（depWin） | P1 |
| TC-020 | spec:252 / spec:267 | 集成 | 边界 | 机器 | `node --test` + 再跑守卫 | P0 |
| TC-021 | L2 spec:243 / spec:258 / A-13 spec:496 / D-6 spec:513 | 单元 | 正 | 机器 | `--root`（realskill） | P1 |
| TC-022 | spec:205 / spec:198 / spec:210 | 单元 | 正 | 机器 | 5 份副本取 `REPO` | P0 |
| TC-023 | spec:206 / spec:210 | 单元 | 正 | 机器 | `REPO` vs `git rev-parse` | P0 |
| TC-024 | E-7 spec:361 / spec:205 | 单元 | 负 | 机器 | `orphan` 副本 | P0 |
| TC-025 | spec:205 / spec:209 | 单元 | 边界 | 机器 | `nested/pkg` 副本 | P1 |
| TC-026 | spec:212 / spec:377 | 单元 | 边界 | 机器 | `with space` 副本 | P1 |
| TC-027 | AC-17 spec:403 / spec:247 / spec:375 | 集成 | 正 | 机器 | 宽式 `rg`（排除 test） | P0 |
| TC-028 | AC-17 spec:403 改判依据 / D-8 spec:515 | 集成 | **元证据** | 机器 | 旧式 vs 宽式 `rg` | — |
| TC-029 | spec:375 / spec:247 | 集成 | 边界 | 机器 | `--root`（databack）+ 真仓 | P1 |
| TC-030 | AC-11 spec:397 / spec:282 | e2e | 正 | 机器 | `npm run check` | P0 |
| TC-031 | AC-12 spec:398 / spec:274 / spec:282 | e2e | 正 | 机器 | `grep '① 语法检查通过'` | P0 |
| TC-032 | AC-12 spec:398 / spec:274 / R-6 spec:475 | e2e | 负 | 机器 | 语法探针 + `npm run check` | P0 |
| TC-033 | spec:274 / `check-all.mjs:59` | e2e | 负 | 机器 | test 探针 + `npm run check` | P1 |
| TC-034 | AC-06 spec:392 / spec:275 | 集成 | 正 | 机器 | `check-gate-record.mjs` | P0 |
| TC-035 | AC-08 spec:394 / spec:278-279 | 集成 | 正 | 机器 | 两个 rule-eval 门禁 | P0 |
| TC-036 | spec:280 / AC-11 spec:397 | e2e | 正 | 机器 | `grep 'scripts-layout ok（'` | P0 |
| TC-037 | AC-19 spec:405 / spec:273 / spec:276-277 | 集成 | 负 | 机器 | `rg` 于 `check-all.mjs` | P0 |
| TC-038 | spec:286-300（12 条） / AC-11 | 集成 | 正 | 机器 | 一行 `existsSync` 脚本 | P0 |
| TC-039 | AC-10 spec:396 / AC-06 / spec:288-294 | 集成 | 正 | 机器 | 5 条 `npm run` | P0 |
| TC-040 | AC-19 spec:405 / §1 #21 | 集成 | 负 | 机器 | `rg` + `check-skill-criteria.test.mjs` | P0 |
| TC-041 | spec:298-299 / spec:32 | 单元 | 边界 | 机器 | 读两个 script 值 | P1 |
| TC-042 | spec:32 / `package.json:12,39` | 集成 | 边界 | 机器 | before/after JSON 比对 | P1 |
| TC-043 | spec:329 / spec:338 | e2e | 正 | 机器 | 批 1 收口 4 条 | P0 |
| TC-044 | spec:330 / spec:339 / AC-13·AC-14 | e2e | 正 | 机器 | 批 2 收口 5 条 | P0 |
| TC-045 | spec:331 / spec:340 / AC-15 | e2e | 正 | 机器 | 批 3 收口 5 条 | P0 |
| TC-046 | AC-18 spec:404 / spec:345 / spec:347 | e2e | 负 | 机器 | `git revert` + status | P0 |
| TC-047 | spec:345 / spec:338-340 | 集成 | 边界 | 机器 | `git show --name-only` ×3 | P1 |
| TC-048 | A-12 spec:495 / spec:328 | 集成 | 边界 | 机器 | `git checkout <batch1>` + 守卫 | P1 |
| TC-049 | spec:306 | 单元 | 正 | 机器 | 读 `GENERATOR_INPUTS` | P0 |
| TC-050 | AC-14 spec:400 / E-9 spec:363 | 集成 | 正 | 机器 | `rule-eval-status` | P0 |
| TC-051 | spec:307 / G0.5 / `SKILL.md:60` | 集成 | 正 | 机器 | `rg` 于 gate-record | P0 |
| TC-052 | E-9 spec:363 / spec:306 | 单元 | 负 | 机器 | `generatorFingerprint('tmp/tc-fp')` | P0 |
| TC-053 | spec:307 / R-1 spec:470 | 集成 | 边界 | 机器 | 迁移前后指纹比对 | P1 |
| TC-054 | spec:308 / AC-19 | 集成 | 正 | 机器 | `rg` + `head -3` | P0 |
| TC-055 | E-11 spec:365 / spec:310 | 集成 | 负 | 机器 | `rg -c` + `sha()` | P0 |
| TC-056 | spec:309 / PRD §0.3-14 | 集成 | 边界 | 机器 | `rg` 于 `agents rules` | P1 |
| TC-057 | AC-13 spec:399 / spec:309 | 集成 | 正 | 机器 | `agents:check` ×2 | P0 |
| TC-058 | AC-13 spec:399 | 集成 | 正 | 机器 | `rules:check` ×2 | P0 |
| TC-059 | E-10 spec:364 | 集成 | 负 | 机器 | `git diff -U0` 逐行 | P0 |
| TC-060 | spec:308 + spec:310 + E-11 | 集成 | 正 | 机器 | 同目录两条相反断言 | P0 |
| TC-061 | AC-06 spec:392 / spec:275 | 集成 | 正 | 机器 | 3 条 dev-workflow 命令 | P0 |
| TC-062 | AC-07 spec:393 | 集成 | 正 | 机器 | 2 门禁 + 1 测试 | P0 |
| TC-063 | AC-08 spec:394 | 集成 | 正 | 机器 | 2 门禁 | P0 |
| TC-064 | AC-09 spec:395 | 集成 | 正 | 机器 | 2 组 `node --test` | P0 |
| TC-065 | AC-10 spec:396 | 集成 | 正 | 机器 | `doc:name` + 测试 | P0 |
| TC-066 | AC-04 spec:390 | 集成 | 正 | 机器 | `node --test`（common/lib） | P0 |
| TC-067 | AC-05 spec:391 | 集成 | 正 | 机器 | `node --test`（common/checks） | P0 |
| TC-068 | E-8 spec:362 / spec:316 | 集成 | 正 | 机器 | 单源守卫 + `rg` | P0 |
| TC-069 | E-8 spec:362 / `:17` | 单元 | 负 | 机器 | `scanSkillDirSources` 临时根 | P0 |
| TC-070 | E-13 spec:367 / D-3 spec:510 / A-16 spec:499 | 集成 | 边界 | 机器 | 4 项断言（存在/repo-root/无推根/绿） | P0 |
| TC-071 | spec:316 / `check-current-plans.mjs:25` | 集成 | 负 | 机器 | `rg` + `npm run check:plans` | P0 |
| TC-072 | spec:315 / spec:316 / AC-19 | 集成 | 正 | 机器 | 扫描器 + `rg` | P0 |
| TC-073 | E-8 spec:362 / `:26` 自指 | 集成 | 负 | 机器 | 临时根缺自豁免 | P0 |
| TC-074 | spec:316 / `:48-49` 行级豁免 | 集成 | 边界 | 机器 | `--json` hits 过滤 | P1 |
| TC-075 | AC-02 spec:388 | 集成 | 正 | 机器 | `existsSync` ×5 | P0 |
| TC-076 | AC-03 spec:389 | 集成 | 正 | 机器 | `existsSync` 抽查 | P0 |
| TC-077 | AC-01 spec:387 | 人工 | 人工核 | 人工 | 磁盘 ↔ mapping 双向 diff | P0 |
| TC-078 | AC-19 spec:405 / spec:318 | 集成 | 正 | 机器 | 宽范围 `rg`（3 类排除） | P0 |
| TC-079 | E-11 spec:365 / spec:62 / R-3 spec:472 | 集成 | 负 | 机器 | `rg -c docs` | P0 |
| TC-080 | spec:62 / spec:314 / R-3 spec:472 | 集成 | 负 | 机器 | `git diff --name-only -- docs` + `rg -v` | P0 |
| TC-081 | spec:61 / A-7 spec:490 / `.gitignore:12` | 集成 | 边界 | 机器 | 树指纹 | P1 |
| TC-082 | spec:52 / mapping §2.4 / spec:314 | 集成 | 正 | 机器 | 2 次 import + 1 测试 | P0 |
| TC-083 | spec:53 / mapping §2.6 | 集成 | 正 | 机器 | `node --test validate.test.mjs` | P0 |
| TC-084 | spec:159 / spec:265 / A-3 spec:486 | 集成 | 边界 | 机器 | 守卫 + 该测试 | P1 |
| TC-085 | AC-20 spec:406 | 人工 | 人工核 | 人工 | 五项打勾 | P0 |

**覆盖核对**：spec 验收项共 **34** 条（AC-01..AC-20 = 20；E-1..E-14 = 14）；本表覆盖 **34** 条；**未覆盖 0 条**。

### 6.2 AC-01..AC-20 逐条映射

| AC | spec 行 | 主用例 | 支撑 / 反例 |
|---|---|---|---|
| AC-01 全量映射覆盖 | spec:387 | TC-077 | TC-075、TC-076 |
| AC-02 旧目录清空 | spec:388 | TC-075 | TC-005、TC-006 |
| AC-03 目标目录齐 | spec:389 | TC-076 | TC-003 |
| AC-04 公共库测试绿 | spec:390 | TC-066 | TC-022 |
| AC-05 公共门禁测试绿 | spec:391 | TC-067 | TC-003、TC-020 |
| AC-06 dev-workflow 门禁 | spec:392 | TC-034、TC-061 | TC-039 |
| AC-07 agent-modeling 门禁 | spec:393 | TC-062 | TC-084 |
| AC-08 rule-eval 门禁 | spec:394 | TC-035、TC-063 | TC-064 |
| AC-09 rule-eval 测试 | spec:395 | TC-064 | TC-044 |
| AC-10 docs-placement | spec:396 | TC-039、TC-065 | TC-045 |
| AC-11 入口与调度同步 | spec:397 | TC-030、TC-038 | TC-036、TC-039 |
| AC-12 ① 段覆盖 scripts | spec:398 | TC-032 | TC-031、TC-033 |
| AC-13 生成侧与基线 | spec:399 | TC-057、TC-058 | TC-059、TC-060 |
| AC-14 指纹处理 | spec:400 | TC-050、TC-052 | TC-049、TC-051、TC-053 |
| AC-15 守卫正例 | spec:401 | TC-003 | TC-018、TC-021 |
| AC-16 守卫负例 | spec:402 | TC-005–TC-015 | TC-016、TC-019 |
| AC-17 根定位单源 | spec:403 | TC-027 | TC-013、TC-022、TC-029（TC-028 为元证据，不参与判定） |
| AC-18 批次回滚 | spec:404 | TC-046 | TC-043、TC-044、TC-045、TC-047、TC-048 |
| AC-19 旧路径活引用清零 | spec:405 | TC-078 | TC-037、TC-040、TC-054、TC-055、TC-060、TC-072、TC-079 |
| AC-20 spec/testcase 绑定 | spec:406 | TC-085 | 本文件全篇 |

### 6.3 E-1..E-14 逐条映射

| E | spec 行 | 主用例 | 支撑 / 反例 |
|---|---|---|---|
| E-1 旧目录未清 | spec:355 | TC-005、TC-006 | TC-048 |
| E-2 一级目录白名单 | spec:356 | TC-007 | TC-010、TC-021 |
| E-3 功能组白名单 | spec:357 | TC-008、TC-009 | TC-010 |
| E-4 common→skill | spec:358 | TC-011 | TC-019 |
| E-5 skill→skill | spec:359 | TC-012 | TC-019、TC-084 |
| E-6 层级推根 | spec:360 | TC-013 | TC-027、TC-029 |
| E-7 找不到 package.json | spec:361 | TC-024 | TC-025 |
| E-8 单源守卫自指未改 | spec:362 | TC-068、TC-069、TC-073 | TC-072 |
| E-9 指纹缺文件 | spec:363 | TC-052 | TC-049、TC-050 |
| E-10 生成物漂移 | spec:364 | TC-059 | TC-057、TC-058、TC-060 |
| E-11 历史 docs 旧路径 | spec:365 | TC-055、TC-079 | TC-080、TC-060 |
| E-12 测试相对路径未更新 | spec:366 | TC-032、TC-033、TC-071 | TC-040、TC-043、TC-064、TC-070、TC-082、TC-083 |
| E-13 migration-contract 过时 | spec:367 | TC-070 | TC-047 |
| E-14 守卫空扫描面 | spec:368 | TC-016 | TC-004（`files===0` 时 `ok=false`） |

### 6.4 分支统计与会话内可核

- 用例总数 **85**；**正 36** / **负 25** / **边界 21** / **人工核 2** / **元证据 1**（TC-028）。
- 计入最终验收 **84** 例（85 − TC-028）；负 + 边界 = **46** ≥ 正 **36**。
- 分类变更记录（第 1 轮互审）：TC-021 由「边界」改为「正」（F-1，spec:243 真实 skill 名允许）；TC-028 由「负」改为「元证据 / 不计入最终验收」（F-4）。
- 第 2 轮（S-1 关闭）：只强化 **TC-015** 的判据（新增 `--json --bogus` 探针），**总数与正/负/边界分类均不变**（仍为 85 / 36 / 25 / 21）。
- 取数方式：本表 §6.1 逐行按「正/负」列计数（行数 = 85；其中 1 行标 `元证据`）。

### 6.5 节号覆盖（spec 正文节 ≥ 1 例）

| spec 节 | 用例 |
|---|---|
| §2.2 非目标 | TC-056、TC-080、TC-081、TC-084 |
| §4.2 命名规则 | TC-008、TC-009、TC-010、TC-021 |
| §5.1 依赖方向 | TC-011、TC-012 |
| §5.3 边界案例 | TC-084 |
| §6.1 repo-root | TC-022–TC-029 |
| §6.2 布局守卫 | TC-003–TC-021 |
| §6.3 check-all | TC-030–TC-037（含 ⑨ 两处：TC-037） |
| §6.4 package.json | TC-038–TC-042 |
| §6.5 生成侧与指纹 | TC-049–TC-060 |
| §6.6 引用同步规则 | TC-037、TC-068、TC-069、TC-072、TC-073、TC-078 |
| §7 状态与转移 | TC-043–TC-048 |
| §8 边界 | TC-014、TC-017、TC-019、TC-029、TC-016 |

---

## 7 负例与边界汇总（46 条，≥ 正例 36；TC-028 为元证据，不列）

| 用例 ID | 边界/负例是什么 | 为什么容易漏 | 期望行为 |
|---|---|---|---|
| TC-001 | 夹具误落真树 | `tmp/` 易写成 `scripts/tmp` | `git status` 复原 |
| TC-002 | 历史件被「顺手修」 | 搬路径时全局替换 | sha 不变 |
| TC-004 | `--json` 契约漂移 | 只实现文本模式 | `{ok,files,violations}` + 码一致 + `files===0 ⇒ ok=false` |
| TC-005 | 旧目录复活 | 只删文件不改目录 | `E_LEGACY` exit 1 |
| TC-006 | 空壳旧目录 | 判据写成「目录内有文件才算」 | `E_LEGACY` exit 1 |
| TC-007 | 非真实 skill 名 | 白名单缺省放行 | `E_OWNER` exit 1 |
| TC-008 | `common/eval` | 两类 owner 共用一张组表 | `E_GROUP` exit 1 |
| TC-009 | `rule-eval/tools` | 只实现 common 一侧 | `E_GROUP` exit 1 |
| TC-010 | 根层多文件 / 坏文件名 | 两个 code 容易只写一个 | `E_ROOT_FILE` / `E_NAME` |
| TC-011 | common→skill | L5 只查「是否在 scripts 内」 | `E_DEP_COMMON_TO_SKILL` |
| TC-012 | skill→skill | 同上 | `E_DEP_SKILL_TO_SKILL` |
| TC-013 | 两种起点推根 | 只匹配 `HERE` 漏 `import.meta.url` | 两种都 `E_ROOT_DERIVE` |
| TC-014 | 文件读不到 | `catch{continue}` 静默跳过 | `E_READ` fail-closed |
| TC-015 | 用法错 / `--json` 误抢用法错 | 未知参数被忽略；或 `--json` 无条件优先打 JSON | usage 首行 + exit 2 + stderr 空 + stdout 非 JSON（双探针） |
| TC-016 | 空扫描面 | 0 文件时恒真 | 只 1 条 `E_EMPTY`，不叠加 L2/L4 |
| TC-017 | 动态 `import()` | 以为是静态 | 不判（A-10，记漏检面） |
| TC-018 | 守卫自指 | 源码含被检模式 | 不判自身 |
| TC-019 | 反斜杠 import | 只按 `/` 切分 | 仍判 `E_DEP_SKILL_TO_SKILL` |
| TC-020 | 测试污染真树 | 坏样本写进 `scripts/` | 二次跑守卫仍绿 |
| TC-024 | 向上无 `package.json` | 回退到 `cwd()` | 抛 `找不到仓库根` |
| TC-025 | 嵌套子包 | 找到最外层 | 返回最近层 |
| TC-026 | 空格 / 盘符 | 用 `URL.pathname` | 无 `%20`、绝对路径 |
| TC-029 | 数据目录回溯 | 粗文本规则会误报 | 不报（spec:375） |
| TC-032 | ① 段没覆盖 `scripts/` | 成功只打一行、无计数 | 探针使 `npm run check` 红 |
| TC-033 | `*.test.mjs` 被 ① 误纳 | 排除条件写错 | 由 ② 段报 |
| TC-037 | `check-all` 残留旧路径 | 只改 import 忘 3 处 `spawnSync` | `rg` 0 命中 |
| TC-040 | `package.json` 漏 1 条 / 测试内旧断言 | 12 条易漏；测试侧 rg 抓不到 | `rg` 0 命中 + 该测试绿 |
| TC-041 | 顺手改参数 | 改路径时动了 `--yes` | 两变体仅尾差 |
| TC-042 | 误改非 node script / engines | 全局替换 | 12 键外零差异 |
| TC-046 | 批间隐藏依赖 / 指纹中间态 | 回滚后才暴露 | `npm run check` 仍绿 + 处置留痕 |
| TC-047 | 批次粒度失控 | 一个 commit 混两批 | 差集受限 |
| TC-048 | 守卫过早接入 | 前两批旧目录未清 | 批 1 时必红（A-12） |
| TC-052 | 指纹缺文件 | 缺文件时返回空哈希 | 抛 `生成器指纹缺文件` |
| TC-053 | 指纹被伪造成常量 | 为「让 check 绿」而掩盖 | 迁移前后必须不等 |
| TC-055 | 历史账被清零 | 全局替换 | 命中 1、sha 不变 |
| TC-056 | 命令串写进卡面 | 手改生成物 | `rg` 0 命中 |
| TC-059 | 生成物语义漂移 | 重跑生成器带模板改动 | 抹掉路径后 0 差异 |
| TC-069 | 单源守卫失能 | 恒返回 `[]` | 命中「第二份实现」 |
| TC-070 | 搬目录后 `ROOT` 多一层 | 只搬不改推根方式 | 保留 + 改 `repo-root` 且绿 |
| TC-071 | 硬编码漏改 | `:25` 不在 import 列表里 | `check:plans` 绿 |
| TC-073 | 自指豁免未改 | 照抄旧路径 | 临时根必红、真仓必绿 |
| TC-074 | 行级豁免错行 | 只改路径不改 line | 无命中 |
| TC-079 | 检索式写坏 → 假绿 | 排除面写错 | `docs` 必须 `> 0` |
| TC-080 | 历史 docs 被改 / 排除式写窄 | 用完整时间戳前缀排除会漏两个 PRD 目录 | docs 无其它变更 |
| TC-081 | `.session/` 被扫 | `git mv` 递归 | 树指纹不变或明写不可复原 |
| TC-084 | 测试夹具被判违规 | 守卫扫 `tools/` | 守卫绿、测试绿 |

---

## 8 回归清单（改了就必须重跑）

| 如果改了 | 必须重跑 | 为什么 |
|---|---|---|
| `scripts/common/checks/check-scripts-layout.mjs` | TC-003–TC-021 | 守卫判据唯一来源 |
| `scripts/common/lib/repo-root.mjs` | TC-022–TC-029 | 全部脚本的根依赖它 |
| `scripts/check-all.mjs` | TC-030–TC-037 | 调度层，且 ① 段覆盖面 |
| `package.json` | TC-038–TC-042、TC-030 | 12 条入口 |
| `scripts/common/checks/check-markdown-generation.mjs` 豁免表 | TC-072、TC-073、TC-074 | 自指 + 行级豁免 |
| `scripts/common/checks/check-skill-dir-single-source.mjs` | TC-068、TC-069、TC-070 | 自指两处 |
| `scripts/common/checks/check-migration-contract.test.mjs` | TC-070、TC-043 | 保留策略 + `repo-root` 改造 |
| `scripts/rule-eval/lib/generator-fingerprint.mjs` | TC-049、TC-050、TC-052、TC-053 | 指纹输入 |
| `skills/**` 任一命令串 | TC-078 | AC-19 清零 |
| `tools/**` import | TC-082、TC-084、TC-030 | 跨层 import |
| `skilldependencies/validate.test.mjs` | TC-083 | 依赖清单 |
| `tools/docgen/**`（生成器） | TC-057、TC-058、TC-059、TC-056 | 生成物 + 基线 |
| `docs/**`（除本任务文档） | TC-080、TC-079 | 历史不改 |

---

## 9 只手动验证

| 项 | 为什么机器验不了 | 谁验、看什么 |
|---|---|---|
| AC-01 mapping ↔ 磁盘对账（TC-077） | 需人读 mapping 的「说明」列确认归属语义 | spec 作者：每行新旧路径存在性 + 「说明」是否与 §5.2 决策一致 |
| AC-20 绑定五条（TC-085） | 判据是文档形态，非运行结果 | 交付审计：五项逐条打勾 |
| G0.5 重签账「理由是否成立」（TC-051） | 机器只能判「有记录」 | 交付审计：gate-record 是否写明变化原因与处置 |
| 回滚后指纹处置「选得对」（TC-046） | 机器只能判「有记录」 | 交付审计：选「重开」还是「保留」及其依据 |
| 生成物 diff「只有路径字符串」（TC-059） | 语义等价需人判断 | 评审：逐行看 `git diff` |
| `matrix-leaves.md`「以生成为准」（TC-054） | 机器判不出「是否走的生成器」 | 评审：看生成命令是否可复现同字节 |
| `OWNERS` 动态集合的副作用（TC-021） | 「真实 skill 名即可建 scripts 目录」是设计选择（A-13） | spec 作者评审：是否接受该判别力水位 |

---

## 10 不测（带理由）

| 不测什么 | 为什么 |
|---|---|
| 脚本行为 / CLI / 输出格式 / 退出码 / 数据口径的**变化** | spec:63 非目标：本次只搬迁；行为变化另起 spec |
| `bak_skill/` | spec:66：归档技能不参与日常路径 |
| `.session/` 内部结构语义 | spec:422：不测 `.session/`；只做「零改动」快照（TC-081） |
| `scs` 公共 CLI 的行为 | spec:464：`check-all` ⑨ / observable 段使用，本次不动 |
| `node_modules` / 第三方 | spec:65：零外部依赖 |
| Windows 之外平台的路径行为 | 判据写成 `path` 归一，同文件跨平台跑 |
| `RULE_QUESTIONS_HARD_GATE=1` 硬门 | 本席禁设环境变量；人工专项 |
| `--root` 缺值（用法错的另一形态） | 与 TC-015 同一分支（usage 优先），实现共用；不单列以免重复计分 |

---

## 11 缺口与判别力水位

| 缺口 | 漏检哪类反例 | 至少 1 个样例 | 语义由谁兜 |
|---|---|---|---|
| 动态 `import()` / 计算路径的跨层依赖 | 用 `await import(变量)` 绕过 L5 | `scripts/common/lib/dyn.mjs`（TC-017 fixture） | spec:246 + 假设 A-10；评审抽查 |
| `E_READ` 的真实成因 | 本席用「目录冒充文件」触发，与真实 `EACCES` 不同路径 | `scripts/common/lib/broken.mjs`（目录） | 代码审查 + CI 权限场景 |
| 守卫违规 message 是否切题 | 机器只判 `code` 与路径 | `E_OWNER scripts/notaskill` 行 | 代码审查 |
| `OWNERS` 动态集合的判别力水位 | 「真实技能名即可」意味着 `scripts/parliament/` 这类空 owner 也合法（设计选择 A-13） | TC-021 的 `realskill` 样例 | spec 作者评审（§9 末行） |
| AC-17/L6 与数据目录回溯的边界 | 文本规则判不出「起点是模块还是数据」，靠 spec:375 的三条起点白名单兜 | `rule-run.mjs:32` 的 7 层回溯 | spec:375 已裁定；评审抽查 |
| 测试文件内的旧路径（非活引用） | AC-19 排除 `**/*.test.mjs` 后，`check-skill-criteria.test.mjs:353` 这类**断言旧值**的文件不会被 rg 抓 | §1 #21 | ② 段全量测试（TC-040 第 ② 步） |
| 生成物 diff「语义等价」 | 抹路径的脚本可能过度抹除 | TC-059 的 `sed` 步骤 | 评审逐行 |
| 批次 commit 的「意图纯度」 | `--name-only` 只能看文件集合 | TC-047 | 评审 |
| 回滚后的指纹中间态 | 机器判不出「该重开轮还是保留账」 | TC-046 之后的 `rule-eval-status` | 交付审计 |

---

## 12 给开发的建议（G1–G15 处置状态 + 剩余未决）

> 第 1 轮互审：spec 已回写。下表逐条标「已采纳 / 部分采纳 / 未采纳 + 原因」，**不代改 spec**；未采纳与新增未决单列在 §12.2。

### 12.1 G1–G15 处置状态

| # | 原建议（摘要） | 处置 | spec / mapping 落点 |
|---|---|---|---|
| G1 | 守卫自指要自豁免 | **已采纳** | spec:253「L6 排除 `repo-root.mjs` 与 `check-scripts-layout.mjs` 自身（自豁免）」；spec:256（源码用常量拼旧目录名） |
| G2 | L5/L6 只扫生产文件（不扫 `*.test.mjs`） | **已采纳** | spec:252「L5–L6 只扫非 `*.test.mjs` 的生产文件」；对照 spec:251（L1–L4 含测试） |
| G3 | AC-17 改宽式检索 | **已采纳** | spec:403（`HERE` / `import.meta.url` 两种起点 + `--glob '!**/*.test.mjs'`）；D-8 spec:515 |
| G4 | L6 只认两种起点；数据目录回溯不算 | **已采纳** | spec:247；spec:375 |
| G5 | §6.3 补 `check-all.mjs:558` / `:571` | **已采纳** | spec:276-277；spec:439（依据锚）；mapping:210-211 |
| G6 | ⑫ 正则去掉 `$` | **已采纳** | spec:280「正则必须允许 `ok（N 个文件）`」；mapping:220 |
| G7 | 补 `E_LEGACY` / `E_ROOT_FILE` / `E_NAME` | **已采纳**（并多给 `E_EMPTY`） | spec:242-245；spec:263 |
| G8 | `--json` 输出契约 | **已采纳** | spec:236「`{ ok, files, violations: [{ code, path, message }] }`…`ok=false` 当且仅当 `violations` 非空或 `files===0`」 |
| G9 | 空扫描面判红 | **已采纳** | spec:234；spec:254；spec:255（不叠加）；E-14 spec:368 |
| G10 | `OWNERS` 与 `skill-dir.mjs` 单源 | **已采纳** | spec:258；A-13 spec:496；D-6 spec:513 |
| G11 | E-13 三选一定稿 | **已采纳**（选「保留并改 `repo-root`」） | spec:367；D-3 spec:510；A-16 spec:499；R-7 spec:476 |
| G12 | AC-12 可观察化 | **部分采纳**：未按建议给 ① 段加计数（spec:282 明确不加），改用语法探针做 AC-12 | spec:398；spec:282；A-17 spec:500 |
| G13 | AC-19 排除历史与测试 | **已采纳** | spec:405（排除 `docs/**`、`**/deviations.json`、`**/*.test.mjs`） |
| G14 | 回滚后指纹中间态判据 | **已采纳** | spec:347 |
| G15 | mapping §2.5 改检索式并补 `:65`/`:79` | **已采纳** | mapping:267（检索式行，含 `:65`、`:79`）；spec:443（依据锚） |

### 12.2 S-1 关闭记录与剩余未决

| # | 原未决 | spec 裁定（回写后） | 关闭证据 | 状态 |
|---|---|---|---|---|
| S-1 | `--json` 与「用法错」同时出现时的输出形态未定义 | spec:236 末句「**用法错优先文本 usage**：`--json --bogus` 仍打 `scripts-layout usage: ...`、exit 2、stderr 为空；`--json` 只影响成功 / 违规两种运行态」（选项 ②） | 用例 **TC-015**（§5.2，第 ② 步 `--json --bogus`；判据含 `stderr===''`、`JSON.parse` 必抛）；TC-004「不覆盖」已改指 TC-015 | **已关闭** |

**剩余未决：0 条。**（G1–G15 全部已处置；S-1 已关闭；§11 的 9 行为「机器查不了的已知限定」，属登记而非待决。）

> 已并入 §11 第 6 行的观察项：`check-skill-criteria.test.mjs:353` 这类**测试内断言旧路径**落在 AC-19 排除面之外，靠 ② 段兜（TC-040 第 ② 步），不是 spec 缺陷。

---

## 13 交付物自检（本席五条必答，逐行）

| # | 条目 | 判定 | 证据 |
|---|---|---|---|
| 1 | 交付物正文｜依据充分、来源多源 | hit | 依据锚来自 spec（`spec:32`–`spec:515`）、mapping（`§2.2` 第 210-211 行、`§2.5` 第 267 行）、PRD（`§0.3-14`），以及 [check-all.mjs:527](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L527)、[:558](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L558)、[:571](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L571)、[generator-fingerprint.mjs:8](file:///d:/Seed/retro-skills/scripts/lib/generator-fingerprint.mjs#L8)、[paths.mjs:8](file:///d:/Seed/retro-skills/scripts/lib/paths.mjs#L8)、[check-skill-dir-single-source.mjs:17](file:///d:/Seed/retro-skills/scripts/checks/check-skill-dir-single-source.mjs#L17)、[check-skill-dir-single-source.test.mjs:29](file:///d:/Seed/retro-skills/scripts/checks/check-skill-dir-single-source.test.mjs#L29)、[check-skill-criteria.test.mjs:353](file:///d:/Seed/retro-skills/scripts/checks/check-skill-criteria.test.mjs#L353)、[check-markdown-generation.mjs:26](file:///d:/Seed/retro-skills/scripts/checks/check-markdown-generation.mjs#L26)、[check-migration-contract.test.mjs:13](file:///d:/Seed/retro-skills/scripts/checks/check-migration-contract.test.mjs#L13)、[deviations.json:7](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/deviations.json#L7)、[matrix-leaves.md:3](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/matrix-leaves.md#L3)、[SKILL.md:65](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L65)、[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28)、[package.json:9](file:///d:/Seed/retro-skills/package.json#L9)：依据锚 ≥ 2 个，且来自 ≥ 2 个不同文件 |
| 2 | 交付物证据｜结论行各带依据锚 | hit | §1 每行 `path:line` + 原文子串；§5 每条「覆盖」带 `spec:N` 或 AC/E 编号 + `path:line`；§6.1 85 行均有「覆盖」列；§12 每条带处置落点 |
| 3 | 交付物正文｜术语有中文解释 | hit | §2 术语表 21 行，「中文解释」列全部非空 |
| 4 | 交付物正文｜无问题时显式写「全过、无问题」 | hit | **全过、无问题**。§12 问题项为空：G1–G15 全部已处置（G12 部分采纳并已由 spec:398 的等价方案替代，不留待决）、S-1 已于 spec:236 裁定并由 TC-015 覆盖（§12.2 关闭记录）。按席卡显式写出本行 |
| 5 | 交付物附录｜无问题时显式写「全过、无问题」 | hit | **全过、无问题**。§11 的 9 行是「机器查不了的已知限定」登记，均有「语义由谁兜」列（代码审查 / 交付审计 / 评审），不是待决问题；§12.2 剩余未决 0 条。按席卡显式写出本行 |

**禁止项自查**：未越界写入（只改本文件；未写 `progress.md`、未写 `gate-record.md`、未改 spec、未改 mapping、未改 `scripts/` / `tools/` / `skills/` / `package.json` / 真实数据）；证据栏无缺项；未代填他人签名（全文只署 `senior-sdet`；`spec 作者`、`交付审计` 只作「谁验」的角色名）；未跑任何命令。

---

## 14 复跑命令（实现后逐条执行；写盘只到 `tmp/`）

```bash
# ── 1 布局守卫（TC-003..TC-021）
node scripts/common/checks/check-scripts-layout.mjs                       # TC-003
node scripts/common/checks/check-scripts-layout.mjs --json                # TC-004 / TC-018
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/legacy      # TC-005/006
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/owner       # TC-007
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/group1      # TC-008
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/group2      # TC-009
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/rootfile    # TC-010
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/name        # TC-010
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/depCommon   # TC-011
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/depSkill    # TC-012
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/depWin      # TC-019
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/rootderive  # TC-013
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/rootderive2 # TC-013
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/databack    # TC-029
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/dyn         # TC-017
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/readfail    # TC-014
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/empty       # TC-016
node scripts/common/checks/check-scripts-layout.mjs --root tmp/tc-lay/realskill   # TC-021
node scripts/common/checks/check-scripts-layout.mjs --bogus                       # TC-015 ①
node scripts/common/checks/check-scripts-layout.mjs --json --bogus > tmp/uj.out 2> tmp/uj.err   # TC-015 ②（usage 优先）
node --test scripts/common/checks/check-scripts-layout.test.mjs                   # TC-020 / TC-067

# ── 2 根定位（TC-022..TC-029）
node --test scripts/common/lib/repo-root.test.mjs                          # TC-022/024/025/026
node --input-type=module -e "import('./scripts/common/lib/repo-root.mjs').then(m=>console.log(m.REPO))"  # TC-023
rg -n "resolve\((HERE|dirname\(fileURLToPath\(import\.meta\.url\)\)), '\.\.'" scripts \
   --glob '!**/*.test.mjs' --glob '!scripts/common/lib/repo-root.mjs'      # TC-027（0 命中）

# ── 3 调度与入口（TC-030..TC-042）
npm run check                                                              # TC-030/031/036
# AC-12 探针：写入 → 复跑 → 删除 → 再跑（TC-032 / TC-033）
node scripts/dev-workflow/checks/check-gate-record.mjs                     # TC-034/061
node scripts/rule-eval/checks/check-machine-paths.mjs                      # TC-035/063
node scripts/rule-eval/checks/check-exec-submissions.mjs                   # TC-035/063
node scripts/rule-eval/eval/rule-questions.mjs check --rule evidence-before-conclusion   # TC-035
node -e "const p=require('./package.json');const{existsSync}=require('fs');const bad=[];for(const[k,v]of Object.entries(p.scripts)){const m=/^node\s+(\S+)/.exec(v);if(m&&!existsSync(m[1]))bad.push(k)}console.log(bad.length?'BAD:'+bad:'OK')"   # TC-038
npm run doc:name && npm run gate:record && npm run check:plans && npm run check:skill-criteria && npm run doc:sweep   # TC-039
rg -n "scripts/(checks|doc|eval|lib|tools)/" package.json                 # TC-040（0 命中）
node --test scripts/common/checks/check-skill-criteria.test.mjs           # TC-040（测试内旧断言已改）
rg -n "'\./(checks|lib|doc|eval|tools)/|'scripts', '(checks|lib|doc|eval|tools)'" scripts/check-all.mjs   # TC-037

# ── 4 批次与回滚（TC-043..TC-048）
node --test "scripts/common/**/*.test.mjs"                                 # TC-043
node --test "scripts/dev-workflow/**/*.test.mjs"                           # TC-043/061
node --test "scripts/agent-modeling/**/*.test.mjs"                         # TC-043/062
node --test "scripts/rule-eval/**/*.test.mjs"                             # TC-044/064
npm run rules:check && npm run rules:baseline:check                        # TC-044/058
node scripts/rule-eval/eval/rule-eval-status.mjs --rule evidence-before-conclusion   # TC-044/050
git revert --no-edit <batch2-commit> && npm run check                      # TC-046（用户执行）
git log --oneline -3 && git show --stat --name-only HEAD~1                 # TC-047
git checkout <batch1-commit> && node scripts/common/checks/check-scripts-layout.mjs   # TC-048（用户执行）

# ── 5 指纹与生成侧（TC-049..TC-060）
node --input-type=module -e "import('./scripts/rule-eval/lib/generator-fingerprint.mjs').then(m=>console.log(m.GENERATOR_INPUTS.join('\n')))"   # TC-049
rg -n "generatorSha256|生成器指纹|G0\.5" docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md   # TC-051
rg -n "scripts/eval/" tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/matrix-leaves.md     # TC-054
rg -c "scripts/eval/rule-report.mjs" tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/deviations.json   # TC-055
rg -n "scripts/" agents rules                                              # TC-056
npm run agents:check && npm run agents:baseline:check                      # TC-057
git diff -U0 -- agents rules tools/docgen/models/rules/jsons               # TC-059

# ── 6 门禁回归与单源（TC-061..TC-074）
node scripts/agent-modeling/checks/check-command-layer.mjs                 # TC-062
node scripts/agent-modeling/checks/check-before-after.mjs                  # TC-062
node --test tools/docgen/builders/agents/test/policy-layer-render.test.mjs # TC-062/084
node --test "scripts/common/lib/*.test.mjs"                                # TC-066
node --test "scripts/docs-placement/doc/*.test.mjs"                        # TC-065
node scripts/common/checks/check-skill-dir-single-source.mjs               # TC-068/069
node scripts/common/checks/check-markdown-generation.mjs --json            # TC-072/073/074
rg -n "scripts/checks/skill-dir\.mjs" scripts/common/checks/check-skill-dir-single-source.mjs   # TC-068（0 命中）
rg -n "scripts/checks/check-plan\.mjs" scripts/dev-workflow/checks/check-current-plans.mjs      # TC-071（0 命中）
rg -n "repo-root" scripts/common/checks/check-migration-contract.test.mjs  # TC-070（≥1）
rg -n "'\.\.',\s*'\.\.'" scripts/common/checks/check-migration-contract.test.mjs                # TC-070（0）
node --test scripts/common/checks/check-migration-contract.test.mjs        # TC-070

# ── 7 陈旧目录、引用清零与历史边界（TC-075..TC-085）
node -e "const{existsSync}=require('fs');for(const x of ['checks','doc','eval','lib','tools'])console.log('scripts/'+x,existsSync('scripts/'+x))"   # TC-075
rg -n "scripts/(checks|doc|eval|lib|tools)/" skills tools package.json scripts \
   --glob '!**/*.test.mjs' --glob '!**/deviations.json' --glob '!docs/**'   # TC-078（0 命中）
rg -c "scripts/(checks|eval|lib|doc|tools)/" docs | wc -l                  # TC-079（> 0）
git diff --name-only -- docs | rg -v "scripts-ownership-regroup"           # TC-080（空）
node --test skilldependencies/validate.test.mjs                            # TC-083
```

---

## 15 判据取值口径（防「看起来对」）

1. **首行/末行**：一律取 `stdout` 的第一个非空行 / 最后一个非空行；`stderr` 为空时写 `err===''`（空白不算空）。
2. **exit code**：`node` 进程的 `status`；`null`（被信号杀）按失败处理。
3. **文件存在性**：`existsSync` 为 `true`/`false`，不写「应该有」。
4. **计数**：只判「0 / 非 0 / 相等」，不硬编码迁移前的具体数字（PRD 附录 A.3 已声明 `391`、`158` 会随新增文件变化）。
5. **正则**：`ok` 类首行一律用「锚定前半 + 允许括号内数字变化」的形态（如 `/^machine-paths ok（\d+ 个文件）$/`），避免「数字一变就假红」。
6. **检索式**：AC-19 / AC-17 的 `rg` 必须带 spec 指定的排除面（`--glob '!**/*.test.mjs'`、`--glob '!**/deviations.json'`、`--glob '!docs/**'`），否则会被测试夹具与历史记录假红（TC-078 红绿证据已列）。
7. **人工项**：写清「谁看 + 看什么」，不写「评审确认」这类无法执行的措辞。
8. **元证据**：TC-028 只用于解释判据改判，**不参与**最终验收判定（§6.4 已单列）。
