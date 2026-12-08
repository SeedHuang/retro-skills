# 验收记录：spec-testcase-gate 并入 designing-testcase-first（B3）

- 执行日期：2026-12-08
- 执行人：主 agent
- 分支：`spec-testcase-gate-merge`（交付态含 Task 1–3 三个 commit）
- 判据源：`docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design.md` §4（V-1 至 V-13）
- 适用范围：`d:\Seed\retro-skills` 工作树，扫描面为 `skills/`、`skilldependencies/`、`docs/guide/` 三活目录
- 回答目标：V-1 至 V-13 十三条验收判据在本次交付态是否逐条命中期望值
- 取数环境：PowerShell 5 + `rg`；表内「结果」列逐字抄本次实跑输出

## 1 逐条实跑（判据表自 spec §4 整段复制，末列为本机实测）

| 编号 | 判据 | 机判方式 | 结果 |
|---|---|---|---|
| V-1 | `binding-check.md` 存在且 11 条齐 | `Test-Path skills/designing-testcase-first/references/binding-check.md` → `True`；`(rg -n "^## " skills/designing-testcase-first/references/binding-check.md).Count` → `11` | `True`；`11` |
| V-2 | 门 1 判据措辞收敛到一处 | `(rg -n "差集非空即" skills/designing-testcase-first).Count` → `1` | `1` |
| V-3 | 无 `10 条`，`≤3` 已落位 | `(rg -n "10 条" skills/designing-testcase-first).Count` → `0`；`(rg -n "单行 ≤3 条" skills/designing-testcase-first).Count` → `≥1` | `0`；`1` |
| V-4 | 触发面含「进 plan / 探索稿」，且 frontmatter 与正文各两句 | `(rg -n "进 plan" skills/designing-testcase-first/SKILL.md).Count` → `≥1`；`(rg -n "探索稿" skills/designing-testcase-first/SKILL.md).Count` → `≥1`；收紧断言：`node -e "const t=require('fs').readFileSync('skills/designing-testcase-first/SKILL.md','utf8');const p=t.split(/^---\s*$/m);const fm=p[1]||'';const body=p.slice(2).join('---');process.exit(/要进 plan/.test(fm)&&/探索稿/.test(fm)&&/要进 plan/.test(body)&&/探索稿/.test(body)?0:1)"` → exit 0 | `2`；`2`；exit 0 |
| V-5 | gate 退场且登记面同步 | `Test-Path skills/spec-testcase-gate` → `False`；`Test-Path skilldependencies/spec-testcase-gate.json` → `False`；`node -e "const m=require('./skilldependencies/manifest.json');console.log(m.skills.length, m.skills.includes('spec-testcase-gate'))"` → `15 false`；`(rg -n "spec-testcase-gate" docs/guide/skills/README.md).Count` → `0` | `False`；`False`；`15 false`；`0` |
| V-6 | 三活目录零引用 | `(rg -n "spec-testcase-gate" skills skilldependencies docs/guide).Count` → `0` | `0`（`rg` 无命中，exit 1） |
| V-7 | 仓库门通过 | `npm run check` → 末行 `check 全部通过`，exit 0 | exit 0；末行 `check 全部通过` |
| V-8 | 测试锁通过（两处） | `node --test skilldependencies/test/validate.test.mjs` → `# fail 0`，exit 0；`node --test src/docgen/builders/agents/test/dev-workflow-registry.test.ts` → `# fail 0`，exit 0 | `# fail 0`（tests 4 / pass 4），exit 0；`# fail 0`（tests 5 / pass 5），exit 0 |
| V-9 | 正文含 binding-check 与 S 条款表指针 | `(rg -n "binding-check" skills/designing-testcase-first/SKILL.md).Count` → `≥1`；`(rg -n "S 条款表" skills/designing-testcase-first/SKILL.md).Count` → `≥1` | `1`；`1` |
| V-10 | 无 `check-plan` | `(rg -n "check-plan" skills/designing-testcase-first).Count` → `0` | `0` |
| V-11 | 指南 15 节、无第 16 节、编号连续 | `((Get-Content docs/guide/skills/README.md) -match "^### \d+\.").Count` → `15`；`(rg -n "^### 16\." docs/guide/skills/README.md).Count` → `0`；收紧断言：`node -e "const t=require('fs').readFileSync('docs/guide/skills/README.md','utf8');const n=[...t.matchAll(/^### (\d+)\./gm)].map(x=>+x[1]);const bad=n.some((v,i)=>v!==i+1);if(bad||n.length!==15){process.exit(1)}"` → exit 0 | `15`；`0`；exit 0 |
| V-12 | 台账改指 designing | `(rg -n "designing-testcase-first" docs/guide/rules/README.md).Count` → `≥1` | `1` |
| V-13 | 无「议会」且用 `light-review-panel` | `(rg -n "议会" skills/designing-testcase-first).Count` → `0`；`(rg -n "light-review-panel" skills/designing-testcase-first/references/binding-check.md).Count` → `≥1` | `0`；`1` |

## 2 补充实测（Step 5 认领闭合与对表取数）

plan Task 4 Step 5 逐字命令：

```powershell
node -e "const fs=require('fs');const tc=fs.readFileSync('docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design-testcase.md','utf8');const pl=fs.readFileSync('docs/superpowers/plans/2026-12-08-spec-testcase-gate-merge.md','utf8');const a=new Set([...tc.matchAll(/TC-\d{3}/g)].map(m=>m[0]));const b=new Set([...pl.matchAll(/TC-\d{3}/g)].map(m=>m[0]));const miss=[...a].filter(x=>!b.has(x));console.log('cases',a.size,'mapped',b.size,'missing',miss.length,miss.join(','))"
```

实测首行：`cases 41 mapped 41 missing 0`

对表取数命令：

```powershell
node -e "const fs=require('fs');const sp=fs.readFileSync('docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design.md','utf8');const rows=[...sp.matchAll(/^\| S-(\d+) \|(.*)$/gm)];const stc=new Set(rows.flatMap(r=>[...r[2].matchAll(/TC-\d{3}/g)].map(m=>m[0])));const tc=fs.readFileSync('docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design-testcase.md','utf8');const a=new Set([...tc.matchAll(/TC-\d{3}/g)].map(m=>m[0]));const miss=[...a].filter(x=>!stc.has(x));const extra=[...stc].filter(x=>!a.has(x));console.log('rows',rows.length,'stc',stc.size,'tc',a.size,'miss',miss.length,'extra',extra.length)"
```

实测首行：`rows 17 stc 41 tc 41 miss 0 extra 0`

历史件与冻结件 0 diff：

```powershell
git status --porcelain -- docs/testRefFiles data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json
```

实测：空输出（exit 0）。

对表结果：TC 41 条、S 17 行、差集 0
