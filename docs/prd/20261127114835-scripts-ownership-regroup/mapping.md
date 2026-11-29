# scripts/ 归属重组：全量迁移映射

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `check-quotes.ts`、`scripts/common/tools/search.mjs` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> 父文档：`docs/prd/20261127114835-scripts-ownership-regroup/index.md`
> 覆盖判据：本表逐文件列出 `scripts/**/*.mjs` 的旧路径与新路径；新路径为唯一落点。
> 取数（cwd = 仓根）：`Get-ChildItem scripts -Recurse -File -Filter *.mjs | Group-Object { $_.DirectoryName.Replace((Get-Location).Path + '\','') } | ForEach-Object { "{0}`t{1}" -f $_.Count, $_.Name }`
> 输出：

```text
1	scripts
28	scripts\checks
8	scripts\doc
26	scripts\eval
34	scripts\lib
2	scripts\tools
```

合计 99 个 `.mjs`。其中 `scripts/check-all.mjs` 保持根位，其余 98 个搬迁；另新增 5 个文件（`repo-root.mjs` + 测试、`check-scripts-layout.mjs` + 测试、`stamp-dir-name.mjs`）。

## 1 全量映射

### 1.1 根层（不变）

| 旧路径 | 新路径 | 说明 |
|---|---|---|
| `scripts/check-all.mjs` | `scripts/check-all.mjs` | 仓库总入口；`package.json:5` 不变 |

### 1.2 common/lib

| 旧路径 | 新路径 | 说明 |
|---|---|---|
| `scripts/lib/cli.mjs` | `scripts/common/lib/cli.mjs` | 多处 import |
| `scripts/lib/intake.mjs` | `scripts/common/lib/intake.mjs` | doc 与 eval 共用 |
| `scripts/lib/intake.test.mjs` | `scripts/common/lib/intake.test.mjs` | 随实现 |
| `scripts/lib/json.mjs` | `scripts/common/lib/json.mjs` | 多处 import |
| `scripts/lib/md-table.mjs` | `scripts/common/lib/md-table.mjs` | 通用表格渲染库 |
| `scripts/lib/scan.mjs` | `scripts/common/lib/scan.mjs` | 多处 import |
| `scripts/lib/scan.test.mjs` | `scripts/common/lib/scan.test.mjs` | 随实现 |
| （新增） | `scripts/common/lib/repo-root.mjs` | 仓库根定位单源 |
| （新增） | `scripts/common/lib/repo-root.test.mjs` | 根定位判别力测试 |
| （新增） | `scripts/common/lib/stamp-dir-name.mjs` | 14 位时间戳目录名正则单源（原 `doc-name.mjs` 内联）；因布局守卫禁「skill A import skill B」，dev-workflow 与 docs-placement 都从 common 取 |

### 1.3 common/checks

| 旧路径 | 新路径 | 说明 |
|---|---|---|
| `scripts/checks/skill-dir.mjs` | `scripts/common/checks/skill-dir.mjs` | 技能目录判据单源 |
| `scripts/checks/check-skill-dir-single-source.mjs` | `scripts/common/checks/check-skill-dir-single-source.mjs` | 单源守卫 |
| `scripts/checks/check-skill-dir-single-source.test.mjs` | `scripts/common/checks/check-skill-dir-single-source.test.mjs` | 随实现 |
| `scripts/checks/check-model-prose.mjs` | `scripts/common/checks/check-model-prose.mjs` | 判据对象跨 rule / agent / skill 模型 |
| `scripts/checks/check-model-prose.test.mjs` | `scripts/common/checks/check-model-prose.test.mjs` | 随实现 |
| `scripts/checks/check-skill-criteria.mjs` | `scripts/common/checks/check-skill-criteria.mjs` | 判据对象跨 skill |
| `scripts/checks/check-skill-criteria.test.mjs` | `scripts/common/checks/check-skill-criteria.test.mjs` | 随实现 |
| `scripts/checks/check-markdown-generation.mjs` | `scripts/common/checks/check-markdown-generation.mjs` | docgen 生成侧 |
| `scripts/checks/check-markdown-generation.test.mjs` | `scripts/common/checks/check-markdown-generation.test.mjs` | 随实现 |
| `scripts/checks/test-skip-allowlist.mjs` | `scripts/common/checks/test-skip-allowlist.mjs` | 仓库测试守卫 |
| `scripts/checks/check-observable.test.mjs` | `scripts/common/checks/check-observable.test.mjs` | `scs check observable` 的常驻测试 |
| `scripts/checks/check-migration-contract.test.mjs` | `scripts/common/checks/check-migration-contract.test.mjs` | 旧迁移契约测试；spec 阶段决定保留 / 改写 / 退役 |
| （新增） | `scripts/common/checks/check-scripts-layout.mjs` | 防回潮布局守卫 |
| （新增） | `scripts/common/checks/check-scripts-layout.test.mjs` | 守卫判别力测试 |

### 1.4 common/doc

| 旧路径 | 新路径 | 说明 |
|---|---|---|
| `scripts/doc/md-table.mjs` | `scripts/common/doc/md-table.mjs` | 通用表格 CLI；当前被 parliament-ledger 调用 |
| `scripts/doc/md-table.test.mjs` | `scripts/common/doc/md-table.test.mjs` | 随实现 |

### 1.5 common/tools

| 旧路径 | 新路径 | 说明 |
|---|---|---|
| `scripts/tools/search.mjs` | `scripts/common/tools/search.mjs` | 全仓关键词扫描 |
| `scripts/tools/search.test.mjs` | `scripts/common/tools/search.test.mjs` | 随实现 |

### 1.6 dev-workflow/checks

| 旧路径 | 新路径 | 说明 |
|---|---|---|
| `scripts/checks/check-plan.mjs` | `scripts/dev-workflow/checks/check-plan.mjs` | 计划门四条判据 |
| `scripts/checks/check-plan.test.mjs` | `scripts/dev-workflow/checks/check-plan.test.mjs` | 随实现 |
| `scripts/checks/check-gate-record.mjs` | `scripts/dev-workflow/checks/check-gate-record.mjs` | 出口签字账 |
| `scripts/checks/check-gate-record.test.mjs` | `scripts/dev-workflow/checks/check-gate-record.test.mjs` | 随实现 |
| `scripts/checks/check-current-plans.mjs` | `scripts/dev-workflow/checks/check-current-plans.mjs` | 当前计划清单运行器 |
| `scripts/checks/check-current-plans.test.mjs` | `scripts/dev-workflow/checks/check-current-plans.test.mjs` | 随实现 |
| `scripts/checks/scope-sweep.mjs` | `scripts/dev-workflow/checks/scope-sweep.mjs` | R8 改判回扫 |
| `scripts/checks/scope-sweep.test.mjs` | `scripts/dev-workflow/checks/scope-sweep.test.mjs` | 随实现 |

### 1.7 agent-modeling/checks

| 旧路径 | 新路径 | 说明 |
|---|---|---|
| `scripts/checks/check-command-layer.mjs` | `scripts/agent-modeling/checks/check-command-layer.mjs` | agent 卡面组名 |
| `scripts/checks/check-before-after.mjs` | `scripts/agent-modeling/checks/check-before-after.mjs` | agent 卡面「不得先改后记」 |

### 1.8 rule-eval/checks

| 旧路径 | 新路径 | 说明 |
|---|---|---|
| `scripts/checks/check-exec-submissions.mjs` | `scripts/rule-eval/checks/check-exec-submissions.mjs` | run ↔ 提交账 |
| `scripts/checks/check-exec-submissions.test.mjs` | `scripts/rule-eval/checks/check-exec-submissions.test.mjs` | 随实现 |
| `scripts/checks/check-machine-paths.mjs` | `scripts/rule-eval/checks/check-machine-paths.mjs` | 评测资产机器路径 |
| `scripts/checks/check-machine-paths.test.mjs` | `scripts/rule-eval/checks/check-machine-paths.test.mjs` | 随实现 |
| `scripts/checks/rule-questions-gate.mjs` | `scripts/rule-eval/checks/rule-questions-gate.mjs` | 题库门禁 |
| `scripts/checks/rule-questions-gate.test.mjs` | `scripts/rule-eval/checks/rule-questions-gate.test.mjs` | 随实现 |

### 1.9 rule-eval/eval

| 旧路径 | 新路径 | 说明 |
|---|---|---|
| `scripts/eval/rule-audit-lite.mjs` | `scripts/rule-eval/eval/rule-audit-lite.mjs` | 判据审计 |
| `scripts/eval/rule-baseline.mjs` | `scripts/rule-eval/eval/rule-baseline.mjs` | 基线；生成器指纹输入 |
| `scripts/eval/rule-baseline.test.mjs` | `scripts/rule-eval/eval/rule-baseline.test.mjs` | 随实现 |
| `scripts/eval/rule-clean.mjs` | `scripts/rule-eval/eval/rule-clean.mjs` | 产物清理 |
| `scripts/eval/rule-clean.test.mjs` | `scripts/rule-eval/eval/rule-clean.test.mjs` | 随实现 |
| `scripts/eval/rule-cross.mjs` | `scripts/rule-eval/eval/rule-cross.mjs` | 跨模型对照 |
| `scripts/eval/rule-cross-ingest.test.mjs` | `scripts/rule-eval/eval/rule-cross-ingest.test.mjs` | 随实现 |
| `scripts/eval/rule-eval-session.mjs` | `scripts/rule-eval/eval/rule-eval-session.mjs` | 会话账本 |
| `scripts/eval/rule-eval-session.test.mjs` | `scripts/rule-eval/eval/rule-eval-session.test.mjs` | 随实现 |
| `scripts/eval/rule-eval-status.mjs` | `scripts/rule-eval/eval/rule-eval-status.mjs` | 状态探针 |
| `scripts/eval/rule-eval-status.test.mjs` | `scripts/rule-eval/eval/rule-eval-status.test.mjs` | 随实现 |
| `scripts/eval/rule-exec.mjs` | `scripts/rule-eval/eval/rule-exec.mjs` | 执行度入口 |
| `scripts/eval/rule-exec.test.mjs` | `scripts/rule-eval/eval/rule-exec.test.mjs` | 随实现 |
| `scripts/eval/rule-exec-intake.test.mjs` | `scripts/rule-eval/eval/rule-exec-intake.test.mjs` | 随实现 |
| `scripts/eval/rule-questions.mjs` | `scripts/rule-eval/eval/rule-questions.mjs` | 题库；生成器指纹输入 |
| `scripts/eval/rule-questions.test.mjs` | `scripts/rule-eval/eval/rule-questions.test.mjs` | 随实现 |
| `scripts/eval/rule-report.mjs` | `scripts/rule-eval/eval/rule-report.mjs` | 报告生成 |
| `scripts/eval/rule-report.test.mjs` | `scripts/rule-eval/eval/rule-report.test.mjs` | 随实现 |
| `scripts/eval/rule-report-index.mjs` | `scripts/rule-eval/eval/rule-report-index.mjs` | 多模型索引 |
| `scripts/eval/rule-report-index.test.mjs` | `scripts/rule-eval/eval/rule-report-index.test.mjs` | 随实现 |
| `scripts/eval/rule-run.mjs` | `scripts/rule-eval/eval/rule-run.mjs` | 理解度入口 |
| `scripts/eval/rule-run.test.mjs` | `scripts/rule-eval/eval/rule-run.test.mjs` | 随实现 |
| `scripts/eval/rules-apply.mjs` | `scripts/rule-eval/eval/rules-apply.mjs` | 规则改动一条链 |
| `scripts/eval/rules-apply.test.mjs` | `scripts/rule-eval/eval/rules-apply.test.mjs` | 随实现 |
| `scripts/eval/wrap-answer.mjs` | `scripts/rule-eval/eval/wrap-answer.mjs` | 答案要素化包壳 |
| `scripts/eval/wrap-answer.test.mjs` | `scripts/rule-eval/eval/wrap-answer.test.mjs` | 随实现 |

### 1.10 rule-eval/lib

| 旧路径 | 新路径 | 说明 |
|---|---|---|
| `scripts/lib/anchor-form.mjs` | `scripts/rule-eval/lib/anchor-form.mjs` | 锚形态 |
| `scripts/lib/deviations.mjs` | `scripts/rule-eval/lib/deviations.mjs` | 偏差账 |
| `scripts/lib/deviations.test.mjs` | `scripts/rule-eval/lib/deviations.test.mjs` | 随实现 |
| `scripts/lib/fact-check.mjs` | `scripts/rule-eval/lib/fact-check.mjs` | 事实核验 |
| `scripts/lib/fact-check.test.mjs` | `scripts/rule-eval/lib/fact-check.test.mjs` | 随实现 |
| `scripts/lib/format-spec.mjs` | `scripts/rule-eval/lib/format-spec.mjs` | 作答格式单源 |
| `scripts/lib/generator-fingerprint.mjs` | `scripts/rule-eval/lib/generator-fingerprint.mjs` | 生成器指纹；输入列表需改 |
| `scripts/lib/generator-fingerprint.test.mjs` | `scripts/rule-eval/lib/generator-fingerprint.test.mjs` | 随实现 |
| `scripts/lib/handoff.mjs` | `scripts/rule-eval/lib/handoff.mjs` | 交接件 |
| `scripts/lib/handoff.test.mjs` | `scripts/rule-eval/lib/handoff.test.mjs` | 随实现 |
| `scripts/lib/obligations.mjs` | `scripts/rule-eval/lib/obligations.mjs` | 义务常量 |
| `scripts/lib/paths.mjs` | `scripts/rule-eval/lib/paths.mjs` | rule 数据目录单源 |
| `scripts/lib/proc-lock.mjs` | `scripts/rule-eval/lib/proc-lock.mjs` | 进程锁 |
| `scripts/lib/proc-lock.test.mjs` | `scripts/rule-eval/lib/proc-lock.test.mjs` | 随实现 |
| `scripts/lib/report-dirs.mjs` | `scripts/rule-eval/lib/report-dirs.mjs` | 报告目录 |
| `scripts/lib/rule-eval-session.mjs` | `scripts/rule-eval/lib/rule-eval-session.mjs` | 会话账本库 |
| `scripts/lib/rule-eval-session.test.mjs` | `scripts/rule-eval/lib/rule-eval-session.test.mjs` | 随实现 |
| `scripts/lib/rule-eval-state.mjs` | `scripts/rule-eval/lib/rule-eval-state.mjs` | 状态判定 |
| `scripts/lib/rule-eval-state.test.mjs` | `scripts/rule-eval/lib/rule-eval-state.test.mjs` | 随实现 |
| `scripts/lib/run-id.mjs` | `scripts/rule-eval/lib/run-id.mjs` | run id |
| `scripts/lib/session.mjs` | `scripts/rule-eval/lib/session.mjs` | session id |
| `scripts/lib/slots.mjs` | `scripts/rule-eval/lib/slots.mjs` | 槽位账本 |
| `scripts/lib/slots.test.mjs` | `scripts/rule-eval/lib/slots.test.mjs` | 随实现 |
| `scripts/lib/stability.mjs` | `scripts/rule-eval/lib/stability.mjs` | 稳定性比较 |
| `scripts/lib/stability.test.mjs` | `scripts/rule-eval/lib/stability.test.mjs` | 随实现 |
| `scripts/lib/timing.mjs` | `scripts/rule-eval/lib/timing.mjs` | 计时单源 |
| `scripts/lib/timing.test.mjs` | `scripts/rule-eval/lib/timing.test.mjs` | 随实现 |

### 1.11 docs-placement/doc

| 旧路径 | 新路径 | 说明 |
|---|---|---|
| `scripts/doc/doc-name.mjs` | `scripts/docs-placement/doc/doc-name.mjs` | 文档命名 |
| `scripts/doc/doc-name.test.mjs` | `scripts/docs-placement/doc/doc-name.test.mjs` | 随实现 |
| `scripts/doc/doc-rename.mjs` | `scripts/docs-placement/doc/doc-rename.mjs` | 文档改名 / 搬动 |
| `scripts/doc/doc-rename.test.mjs` | `scripts/docs-placement/doc/doc-rename.test.mjs` | 随实现 |
| `scripts/doc/doc-migrate-stamps.mjs` | `scripts/docs-placement/doc/doc-migrate-stamps.mjs` | 存量补时间戳 |
| `scripts/doc/doc-migrate-stamps.test.mjs` | `scripts/docs-placement/doc/doc-migrate-stamps.test.mjs` | 随实现 |

## 2 引用点改造清单

> 只列活引用。`docs/**` 历史记录（specs / plans / reports / handoffs / after / research / devworkflows 的历史行）按 docs-placement「历史记录不改」保留原样；`.session/` 不纳入本次（用户裁定）。

### 2.1 `package.json`

| 行 | 现状 | 改为 |
|---|---|---|
| 6 | `node scripts/doc/doc-name.mjs --check docs` | `node scripts/docs-placement/doc/doc-name.mjs --check docs` |
| 7 | `node scripts/doc/doc-rename.mjs` | `node scripts/docs-placement/doc/doc-rename.mjs` |
| 8 | `node scripts/doc/doc-migrate-stamps.mjs` | `node scripts/docs-placement/doc/doc-migrate-stamps.mjs` |
| 9 | `node scripts/checks/scope-sweep.mjs` | `node scripts/dev-workflow/checks/scope-sweep.mjs` |
| 10 | `node scripts/checks/check-gate-record.mjs` | `node scripts/dev-workflow/checks/check-gate-record.mjs` |
| 11 | `node scripts/checks/check-current-plans.mjs` | `node scripts/dev-workflow/checks/check-current-plans.mjs` |
| 13 | `node scripts/checks/check-skill-criteria.mjs` | `node scripts/common/checks/check-skill-criteria.mjs` |
| 25 | `node scripts/eval/rules-apply.mjs` | `node scripts/rule-eval/eval/rules-apply.mjs` |
| 28 | `node scripts/eval/rule-baseline.mjs --check-only --out tmp/score-after` | `node scripts/rule-eval/eval/rule-baseline.mjs --check-only --out tmp/score-after` |
| 29 | `node scripts/eval/rule-report.mjs` | `node scripts/rule-eval/eval/rule-report.mjs` |
| 30 | `node scripts/eval/rule-clean.mjs ...` | `node scripts/rule-eval/eval/rule-clean.mjs ...` |
| 31 | `node scripts/eval/rule-clean.mjs ... --yes` | `node scripts/rule-eval/eval/rule-clean.mjs ... --yes` |

### 2.2 `scripts/check-all.mjs`

| 行 | 现状 | 改为 |
|---|---|---|
| 13 | `import { listSkillDirs } from './checks/skill-dir.mjs'` | `from './common/checks/skill-dir.mjs'` |
| 14 | `import { judgeRuleQuestionsGate } from './checks/rule-questions-gate.mjs'` | `from './rule-eval/checks/rule-questions-gate.mjs'` |
| 34 | `import { SKIP_ALLOWLIST } from './checks/test-skip-allowlist.mjs'` | `from './common/checks/test-skip-allowlist.mjs'` |
| 35 | `import { DEFAULT_SKIP_DIRS, walkFiles } from './lib/scan.mjs'` | `from './common/lib/scan.mjs'` |
| 57 | ① 语法检查只遍历 `skills/` | 扩为 `skills/` + `scripts/`（排除 `*.test.mjs`） |
| 522,527 | `scripts/checks/check-gate-record.mjs` | `scripts/dev-workflow/checks/check-gate-record.mjs` |
| 558 | `scripts/checks/check-skill-criteria.mjs` | `scripts/common/checks/check-skill-criteria.mjs` |
| 571 | `scripts/eval/rule-audit-lite.mjs` | `scripts/rule-eval/eval/rule-audit-lite.mjs` |
| 583,588 | `scripts/checks/check-machine-paths.mjs` | `scripts/rule-eval/checks/check-machine-paths.mjs` |
| 603,610 | `scripts/eval/rule-questions.mjs` | `scripts/rule-eval/eval/rule-questions.mjs` |
| 650 | `checks/check-model-prose.mjs` | `common/checks/check-model-prose.mjs` |
| 651 | `checks/check-command-layer.mjs` | `agent-modeling/checks/check-command-layer.mjs` |
| 652 | `checks/check-before-after.mjs` | `agent-modeling/checks/check-before-after.mjs` |
| 653 | `checks/check-skill-dir-single-source.mjs` | `common/checks/check-skill-dir-single-source.mjs` |
| 654 | `checks/check-markdown-generation.mjs` | `common/checks/check-markdown-generation.mjs` |
| 656 | `checks/check-exec-submissions.mjs` | `rule-eval/checks/check-exec-submissions.mjs` |
| 新增 | — | `runCheck('scripts-layout', 'common/checks/check-scripts-layout.mjs', /^scripts-layout ok/)` |

### 2.3 scripts 内部硬编码

| 位置 | 现状 | 改动 |
|---|---|---|
| `scripts/checks/check-current-plans.mjs:25` | `resolve(REPO, 'scripts/checks/check-plan.mjs')` | `scripts/dev-workflow/checks/check-plan.mjs` |
| `scripts/checks/check-skill-dir-single-source.mjs:17-18` | 唯一合法路径 `scripts/checks/skill-dir.mjs` | `scripts/common/checks/skill-dir.mjs` |
| `scripts/checks/check-markdown-generation.mjs:26,36-39,45,48-49` | 豁免表旧路径 | 全部换成新路径 |
| `scripts/lib/generator-fingerprint.mjs:8-9` | `scripts/eval/rule-questions.mjs` / `rule-baseline.mjs` | 文件迁到 `scripts/rule-eval/lib/`；输入列表改成 `scripts/rule-eval/eval/...` |
| `scripts/lib/rule-eval-state.mjs:286-307` | 输出命令串含 `scripts/eval/...` | 换成 `scripts/rule-eval/eval/...` |
| `scripts/eval/rule-cross.mjs:108-109` | 命令串 `scripts/eval/rule-cross.mjs` | 换成新路径 |
| `scripts/eval/rule-exec.mjs:1599,1774,1785,1910,1921,2109,2237` | 命令串 `scripts/eval/rule-exec.mjs` / `rule-report.mjs` | 换成新路径 |
| `scripts/eval/rule-eval-status.mjs:87,92` | 命令串 `scripts/eval/rule-report.mjs` | 换成新路径 |
| `scripts/eval/rule-questions.mjs:119,374` | 命令串 `scripts/eval/...` | 换成新路径 |
| `scripts/eval/rules-apply.mjs:8` | `run(['scripts/eval/rule-questions.mjs', ...])` | 换成新路径 |
| `scripts/eval/wrap-answer.mjs:195` | 红线提示含 `scripts/eval/wrap-answer.mjs:4-5` | 换成新路径 |
| `scripts/lib/paths.mjs:7-8` | 靠 `scripts/lib/` 上两级推仓库根 | 改 import `scripts/common/lib/repo-root.mjs` |
| `scripts/lib/format-spec.mjs:9` | 靠 `scripts/lib/` 上两级推根 | 同上 |
| `scripts/tools/search.mjs:16` | 靠 `scripts/tools/` 上两级推根 | 同上 |
| `scripts/checks/check-migration-contract.test.mjs:13-14` | `ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')` | 改用 `repo-root`；测试保留 |
| 各测试的 `HERE/../..` | 测试随实现移动后层级加一 | 改用 `repo-root.mjs` 或同步加一层 |

### 2.4 tools

| 位置 | 现状 | 改动 |
|---|---|---|
| `tools/observation-check/gate-run.mjs:11` | `import ... '../../scripts/lib/scan.mjs'` | `../../scripts/common/lib/scan.mjs` |
| `tools/docgen/builders/agents/check-quotes.mjs:10` | `import ... '../../../../scripts/lib/scan.mjs'` | `../../../../scripts/common/lib/scan.mjs` |
| `tools/docgen/builders/agents/test/dev-workflow-registry.test.mjs:10` | `import ... 'scripts/checks/skill-dir.mjs'` | `scripts/common/checks/skill-dir.mjs` |
| `tools/docgen/builders/agents/test/policy-layer-render.test.mjs:6` | `import ... 'scripts/checks/check-command-layer.mjs'` | `scripts/agent-modeling/checks/check-command-layer.mjs` |
| `tools/docgen/builders/agents/policy/definitions/commands.mjs:10` | verbs 含 `scripts/doc/doc-name.mjs` / `scripts/checks/skill-dir.mjs` | 换成 `scripts/docs-placement/doc/doc-name.mjs` / `scripts/common/checks/skill-dir.mjs` |
| `tools/docgen/builders/agents/test/support/dev-workflow-checks.mjs:126-128` | `node scripts/checks/check-plan.mjs ...` | `node scripts/dev-workflow/checks/check-plan.mjs ...` |
| `tools/docgen/builders/agents/test/dev-workflow-files.test.mjs:136,321,336-338` | `node scripts/checks/check-gate-record.mjs` / `scope-sweep.mjs` / `check-plan.mjs` | 换成新路径 |

### 2.5 skills（活文档）

| 位置 | 现状 | 改动 |
|---|---|---|
| `skills/dev-workflow/SKILL.md:60,62` | `node scripts/checks/check-gate-record.mjs` / `scope-sweep.mjs` | `scripts/dev-workflow/checks/...` |
| `skills/dev-workflow/references/gate-record-template.md:17,30,46` | 同旧路径 | 换成新路径 |
| `skills/dev-workflow/references/stage-2b-plan-gate.md:8,19,25,31,34` | `scripts/checks/check-plan.mjs` | `scripts/dev-workflow/checks/check-plan.mjs` |
| `skills/dev-workflow/references/stage-2-tech-design.md:38` | 同上 | 同上 |
| `skills/dev-workflow/references/stage-4-quality.md:57` | `scripts/checks/scope-sweep.mjs` | `scripts/dev-workflow/checks/scope-sweep.mjs` |
| `skills/modeling-conventions/SKILL.md:27` | `scripts/checks/check-model-prose.mjs` | `scripts/common/checks/check-model-prose.mjs` |
| `skills/modeling-conventions/references/modeling.md:15` | 同上 | 同上 |
| `skills/parliament-ledger/SKILL.md:21` | `scripts/doc/md-table.mjs` | `scripts/common/doc/md-table.mjs` |
| `skills/rule-eval/SKILL.md`（检索式 `rg -n "scripts/(lib|eval)/" skills/rule-eval`；含 `:65`、`:79`、`:87`、`:99`、`:128`、`:168`、`:211-236`、`:241`、`:247-248`） | `scripts/eval/...` / `scripts/lib/...` | `scripts/rule-eval/eval/...` / `scripts/rule-eval/lib/...` |
| `skills/rule-eval/references/lessons.md:62,78-83,89,125` | `scripts/lib/...` / `scripts/eval/...` | `scripts/rule-eval/lib/...` / `scripts/rule-eval/eval/...` |
| `skills/rule-eval/assets/report-template.md:3` | `scripts/eval/rule-report.mjs` | `scripts/rule-eval/eval/rule-report.mjs` |

### 2.6 skilldependencies

| 位置 | 现状 | 改动 |
|---|---|---|
| `skilldependencies/validate.test.mjs:8` | `import ... '../scripts/checks/skill-dir.mjs'` | `../scripts/common/checks/skill-dir.mjs` |
| `skilldependencies/validate.test.mjs:39` | 注释 `scripts/skill-dir.mjs` | 更新注释路径 |

### 2.7 生成物与基线

| 位置 | 现状 | 处置 |
|---|---|---|
| `tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/matrix-leaves.md:3` | 生成命令含 `scripts/eval/rule-questions.mjs` | 重新生成，或同步改字符串 |
| `scripts/lib/generator-fingerprint.mjs:8-9` | 指纹输入为 `scripts/eval/...` | 改新路径；指纹必然变化，按 index.md F-14 的 G0.5 流程处理 |
| `agents/*.md` | 当前无 `scripts/` 字符串 | 改 `commands.mjs` 后跑 `npm run agents:check`，无差异即不动 |
| `rules/*.md` | 当前无 `scripts/` 字符串 | 跑 `npm run rules:check`，无差异即不动 |
| `tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/deviations.json:7` | 历史 `reason` 文本含旧路径 | **不改**（历史记录） |
