# rule-eval 一致性与命名治理：测试设计（testcase）

> 编写者：senior-sdet（独立上下文）
> 独立性声明：编写者 ≠ spec 作者；用例依据 spec 的 AC 与失败面独立设计。
> 对应 spec：`docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design.md`（第 2 版，2026-11-25 修订：新增 AC-12，补齐 FR-01/02/03/04/09/10 的状态、失败面与边界）
> 适用范围：`d:/Seed/retro-skills`，spec 第 2 版定稿当日（2026-11-25）；本文件只做测试设计，不含实现、不改业务代码、不跑命令、不 commit。
> 回答目标：spec 的 FR-01～FR-10 与 AC-01～AC-12（含各 FR 的失败面与边界）是否都有可执行、可机检（退出码 / 文件名正则 / JSON 字段 / grep）的用例，且负例与边界不少于正例？

## 0 本轮边界声明

- 越界处置动作：0。未修改 spec、未改业务代码与测试源码、未跑任何命令、未 commit / push / 建分支；写入仅限本文件。
- 本席不裁决 spec 内部矛盾；发现的歧义、不可测点、缺状态与失败面全部进入 §8「给开发的建议」，不代改 spec。
- 未引入其它评审席，未复述 spec 原文充当用例。

## 1 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| runId | 一次作答（理解度题或执行度任务）的落盘编号；本次改造后形如 `<题或任务 id>-<两位以上序号>`。 |
| submissionId | 一次提交的编号，形如 `<taskId>-<executorId>-<两位 attempt>`；提交账与 run 双向链接。 |
| roundId | 一次评测轮的标识，取自活动轮指针 `eval-run.json` 的 `reportDir` 目录名。 |
| 迁移（migration） | 把 legacy 文件名/字段改成新格式的批量改造；要求幂等、先全量校验后提交、失败整体回滚。 |
| 幂等（idempotent） | 同一输入重复执行不产生额外副作用；此处指第二次迁移输出 `no-op` 且文件不变。 |
| replay（复述） | 另一个会话只看输入、把执行答案逐项读回并比对的动作；每 run 三份独立 `sessionId`。 |
| replay-slim | 复述输入从「整条规则」换成「义务清单」的瘦身记录；本次按 `roundId` 分键。 |
| legacy（旧结构） | 日期目录、扁平 `replay-slim.json`、带版本前缀的 submissions、平铺报告目录等改造前形态。 |
| stale（报告过期） | 状态探针判定「证据比报告新，或本轮模型报告缺失」时的报告状态。 |
| BOM | 字节序标记 U+FEFF，UTF-8 编码为前三字节 `EF BB BF`；出现在源文件首部即判红。 |
| 夹具（fixture） | 测试前构造的临时仓库根与数据文件，供 CLI 在 `--root` 下运行。 |
| 正例 / 负例 / 边界 | 正例验证主路径；负例验证拒绝与退出码；边界验证阈值两侧、空值、超限与并存形态。 |

## 2 夹具与命令基线

### 2.1 复用的现有 helper（不重写）

| 名称 | 来源 | 用途 |
|---|---|---|
| `tempUnderstanding(cases)` | `scripts/rule-run.test.mjs:31` | 造 `demo` 理解度目录、questions、manifest。 |
| `recordRun(...)` | `scripts/rule-run.mjs:68` | 直接调库写理解度 run，免 CLI 参数噪声。 |
| `tempExec()` | `scripts/rule-exec.test.mjs:104` | 造 `demo` 执行度目录、tasks、模型目录。 |
| `recordExecRun(...)` | `scripts/rule-exec.mjs:360` | 直接调库写执行度提交/run。 |
| `tempExecVersioned({manifest,tasks})` | `scripts/rule-exec.test.mjs:1784` | 造 manifest 与 tasks 版本不一致的夹具。 |
| `tempMigrate()` | `scripts/rule-run.test.mjs:582` | 轮次层迁移夹具（含 `statusEvidence`、两份 manifest、`round.json`、`superseded`），本次扩展为 runId 迁移夹具。 |
| `makeRoot({rule})` | `scripts/rule-eval-status.test.mjs:17` | 造状态探针临时根（复制真实配置、合成模型证据）。 |
| `runCli([...])` | `scripts/rule-eval-status.test.mjs` 内 spawn 封装 | 跑 `rule-eval-status.mjs` 取退出码与 stdout。 |

### 2.2 需新增/扩展的夹具 helper（分布到现有测试文件）

| helper | 构造方式 |
|---|---|
| `advanceDay()` | 用固定时钟或 `--started-at` 让第二次 `record` 落在「另一天」，验证不再是「当日计数」。不使用真实等待。 |
| `seedLegacyRuns(ids)` | 在 `runs/<模型>/` 写 `<id>-20261120-01.json` 等内容含同日 runId 的 legacy 文件。 |
| `seedNewAndLegacy(id)` | 同题同时放 `C01-01.json`（新）与 `C01-20261120-01.json`（legacy），验证混排行号计算。 |
| `seedReplayFor(runId)` | 写 `replays/<模型>/<runId>-R1.json`，文件内 `runId` 与文件名一致。 |
| `migrateRunIds(root, ...args)` | spawn `node scripts/rule-run.mjs migrate-run-ids --rule demo --root <root> ...`（spec:108 定名），支持 `--dry-run` / `--yes`。 |
| `migrateSubmissions(root, ...args)` | spawn `node scripts/rule-exec.mjs migrate-submissions --rule demo --root <root> ...`（spec:129 定名），支持 `--dry-run` / `--yes`。 |
| `seedInvalidIdRun(model)` | 在 `runs/<模型>/` 写一个 id 含非法字符的 run 文件（如 `C0#1-01.json`，内容 runId 同），模拟不可解析形态。 |
| `readDeviations(kind)` | 读 `understanding/deviations.json` 或 `execution/deviations.json` 的 `items` 数组。 |
| `seedVersionConflict()` | 在同一模型目录写 `v14--T01-E1-01.json` 与 `v15--T01-E1-01.json`，供跨版本冲突用例。 |
| `bomCase(rel, bytes)` | 在真实仓库写带 BOM 的临时源文件，返回 `finally` 清理函数；BOM 用例串行执行、不与他人并行。 |
| `statusRoot({model, latestDir, reports, layout})` | `makeRoot` 后写 `docs/reports/evaluation/rule/...` 目录与报告文件，`layout` 取 `new` / `legacy` / `mixed`。 |
| `slimRound(root, roundId, value)` | 写/读 `execution/replay-slim.json`，支持 `rounds` 分键与 legacy 扁平两种形状。 |
| `finishRoundAt(root, at)` | 用固定 `now` 调 `rule-report --init` / `--finish`，得到稳定 `roundId`（`stamp(at)`）与报告路径。 |
| `indexOf(root, version)` | 读 `docs/reports/evaluation/rule/demo/<version>/index.md`。 |
| `lockIndex(root, version)` | 占用 `index.md`（Windows 打开句柄 / 只读属性），制造原子写失败。 |
| `reopenRound(root)` | 对已收尾轮调 `--reopen`，断言产生新 `reportDir` 与新 `roundId`，旧目录/旧键零写入。 |

### 2.3 执行方式与用例分布

用例分布：`scripts/rule-run.test.mjs`（TC-RUN-*、TC-SUB-03/04 迁移部分）、`scripts/rule-exec.test.mjs`（TC-SUB-01/02/05/06/07、TC-SLIM-*、TC-NOTE-*）、`scripts/rule-report.test.mjs`（TC-STALE-*、TC-REP-*、TC-DIR-*）、`scripts/check-all.test.mjs` 或独立 BOM 测试（TC-BOM-*）、文档一致性用例用 Grep 断言（TC-TXT-*、TC-NOTE-01/02、TC-DISP-*）。

- 单条：`node --test scripts/<文件>.test.mjs --test-name-pattern "TC-RUN-01"`。
- 整批：`node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-report.test.mjs scripts/rule-eval-status.test.mjs`。
- BOM 用例（TC-BOM-*）必须串行、`try/finally` 清理临时文件，且不提交。
- 不设计任何真实模型调用；全部结论由夹具合成。

### 2.4 数字取数命令（本席未执行 shell；以 Grep 工具按等价式复核）

```
rg -c '^\| TC-[A-Z]+-[0-9]{2} \| [^|]+ \| (正例|负例|边界) \|' docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design-testcase.md  # 覆盖总表 65
rg -c '^\| TC-[A-Z]+-[0-9]{2} \| (正例|负例|边界) \|' docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design-testcase.md  # 逐条用例 65
rg -c '^\| TC-[A-Z]+-[0-9]{2} \| 正例 \|' docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design-testcase.md  # 19
rg -c '^\| TC-[A-Z]+-[0-9]{2} \| 负例 \|' docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design-testcase.md  # 18
rg -c '^\| TC-[A-Z]+-[0-9]{2} \| 边界 \|' docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design-testcase.md  # 28
```

## 3 用例覆盖总表

| 用例 ID | 覆盖对象 | 类型 | 一句话说明 |
|---|---|---|---|
| TC-RUN-01 | 验收 AC-01 / FR-01 | 正例 | 同题连续两次 record，文件名 `C01-01`、`C01-02`，无 8 位日期。 |
| TC-RUN-02 | 验收 AC-02 / FR-01 | 边界 | 删掉 `C01-01`（`C01-02` 仍在）后重跑，按现存最大 +1 得 `C01-03`，不覆盖。 |
| TC-RUN-03 | 验收 AC-02 / FR-01 | 边界 | 同题全部 run 删光后重跑，`max=0` → 落 `C01-01`，不覆盖任何现存文件。 |
| TC-RUN-04 | FR-01 | 负例 | 目标空位被非 run 占位文件占用：占位文件不参与 max 但占位，新 run 跳下一个空位 `C01-04`，不覆盖。 |
| TC-RUN-05 | FR-01 | 边界 | 序号 99 之后自然升为 3 位 `C01-100`，不截断。 |
| TC-RUN-06 | FR-01 | 正例 | 执行度 record 同一口径：`T01-01.json`，无日期。 |
| TC-RUN-07 | 验收 AC-03 / FR-01 | 正例 | runId 迁移连跑两次：第二次 `no-op`；映射一一对应（同一 id 跨日旧序号按全局序重排，不合并）、statusEvidence 目标存在、判定值不变。 |
| TC-RUN-08 | 验收 AC-03 / FR-01 | 负例 | legacy 同日同号冲突：迁移报错列文件、零改名。 |
| TC-RUN-09 | 验收 AC-03 / FR-01 | 负例 | statusEvidence 指向不存在的 run：整体回滚，不部分改名。 |
| TC-RUN-10 | FR-01 | 正例 | 复述文件名与文件内 runId 随迁移同步，`<runId>-` 前缀查找仍命中。 |
| TC-RUN-11 | 验收 AC-03 / FR-01 | 边界 | 全是新格式时再迁移两次仍 `no-op`，文件哈希不变。 |
| TC-RUN-12 | FR-01 | 边界 | legacy 日期目录不删不改名，读取逻辑保留，日期目录断言未被误删。 |
| TC-RUN-13 | FR-01 | 负例 | 新格式与 legacy 混排时按「先 legacy 后新格式」解析，下一次为 `C01-02`，不静默覆盖。 |
| TC-RUN-14 | 验收 AC-03 / FR-01 | 边界 | 非法 id 的 run 文件不参与 max，record 后对应 `deviations.json 的 items` 末行含 `run-id-unparseable` 与该文件名。 |
| TC-RUN-15 | FR-01 | 正例 | `migrate-run-ids --dry-run` 只打印 `rename <from> -> <to>` 与计数，零改名、exit 0。 |
| TC-SUB-01 | 验收 AC-04 / FR-02 | 正例 | accepted 提交落 `<submissionId>.json`（无 `--`），JSON 内 `specVersion` 与 `linkedRunId` 保留。 |
| TC-SUB-02 | FR-02 / FR-07 | 正例 | 落账类拒收同样去前缀落盘，`outcome=rejected` 且标「缺 --note」。 |
| TC-SUB-03 | 验收 AC-04 / FR-02 | 负例 | 以 `migrate-submissions` 迁移同 submissionId 跨 specVersion 共存：中止并列冲突、零改名。 |
| TC-SUB-04 | FR-02 | 边界 | 版本不一致时 `--init` 先清旧版本产物，保证单活跃版本不变式。 |
| TC-SUB-05 | FR-02 | 负例 | git 工作区不干净：exit 2，stderr 精确匹配固定串「清理前置失败：git 工作区不干净，请先提交或 stash」。 |
| TC-SUB-06 | FR-02 | 边界 | 换 specVersion 后 attempt 重置为 01，去前缀仍无碰撞。 |
| TC-SUB-07 | FR-02 | 边界 | `--reopen` 与 `--init` 同规则：版本不一致时同样先清旧版本产物。 |
| TC-BOM-01 | 验收 AC-05 / FR-03 | 正例 | 放入带 BOM 的 `scripts/_tmp_bom.mjs`，`npm run check` 失败并点名。 |
| TC-BOM-02 | 验收 AC-05 / FR-03 | 负例 | 删除该文件后 BOM 门不再点名它。 |
| TC-BOM-03 | 验收 AC-05 / FR-03 | 正例 | 既有 `scripts/rule-exec.test.mjs` 首 3 字节不再是 `EF BB BF`。 |
| TC-BOM-04 | FR-03 | 边界 | 非 `.md` 扩展（`.json`）带 BOM 也被扫红。 |
| TC-BOM-05 | FR-03 | 边界 | `docs/superpowers/specs/`、`.session/`、`tmp/` 下的 BOM 不纳入。 |
| TC-BOM-06 | FR-03 | 边界 | `tools/` 下 `.html` 等生成物带 BOM 同样判红、不豁免。 |
| TC-SLIM-01 | 验收 AC-06 / FR-04 | 正例 | 轮 A 写 `used=true` 后，轮 B 报告不沿用 A，写「本轮未登记」。 |
| TC-SLIM-02 | 验收 AC-06 / FR-04 | 负例 | 读 legacy 扁平结构：标 `replay-slim:legacy`，不计入本轮。 |
| TC-SLIM-03 | FR-04 | 边界 | 同 roundId 多次写入以最后一次为准，不产生重复键。 |
| TC-SLIM-04 | FR-04 | 边界 | 清单失败回退写 `used=false` + fallback（含 version/at），不写 dump。 |
| TC-SLIM-05 | FR-04 | 边界 | `--finish` 后本轮键固化，其它 roundId 不覆盖（`--reopen` 同键重写属同一轮）。 |
| TC-SLIM-06 | FR-04 | 负例 | 报告轮缺自身键时按「本轮未登记」，不回读他轮值。 |
| TC-SLIM-07 | FR-04 | 边界 | `--reopen` 新建 `reportDir` 与 `roundId`：旧 A 键保留、新增 B 键、A 键内容不变。 |
| TC-SLIM-08 | FR-04 | 边界 | dump 写失败时状态已写不回滚，报告观察项记 `slim-state-before-dump`。 |
| TC-STALE-01 | 验收 AC-07 / FR-05 | 正例 | 只出本轮模型报告后，`--current-model` 输出 `report: current`。 |
| TC-STALE-02 | FR-05 | 负例 | 本轮模型报告缺失、他模型报告存在 → stale。 |
| TC-STALE-03 | FR-05 | 边界 | 最新轮目录为空 → stale。 |
| TC-STALE-04 | FR-05 | 正例 | 未给 `--current-model` 时从最新轮 `run.json.modelId` 推断 → current。 |
| TC-STALE-05 | FR-05 | 边界 | 推断不到模型时退回旧判据，新增字段 `infer: "legacy"`；`basis` 仍只表 mtime/existence。 |
| TC-STALE-06 | FR-05 | 边界 | `mtime` 与 `existence` 两模式在「报告早于证据」时结论不同。 |
| TC-STALE-07 | FR-05 | 负例 | 报告只在他轮目录存在 → stale，不跨目录凑数。 |
| TC-STALE-08 | FR-05 / FR-10 | 边界 | 新旧布局混排时按 roundId/时间选最新轮，不按目录字典序。 |
| TC-TXT-01 | 验收 AC-08 / FR-06 | 正例 | `rule-exec.mjs` 默认值仍为 `'full'`。 |
| TC-TXT-02 | 验收 AC-08 / FR-06 | 正例 | SKILL.md 复述段改写为「默认 full / `--mode slim` 才用清单」。 |
| TC-TXT-03 | 验收 AC-08 / FR-06 | 负例 | 旧串「复述方只看清单」「只看清单 + 答案」全仓 0 命中。 |
| TC-TXT-04 | FR-06 | 边界 | `--mode foo` exit 2，错误串与正文一致。 |
| TC-TXT-05 | FR-06 | 边界 | 复述输入仍不含 `selfCheck`，正文保留「不看自证」。 |
| TC-NOTE-01 | 验收 AC-09 / FR-07 | 正例 | SKILL 与 lessons 统一为「落账类 / 不落账类」二分。 |
| TC-NOTE-02 | 验收 AC-09 / FR-07 | 负例 | 旧并列句不再同段共存。 |
| TC-NOTE-03 | FR-07 | 边界 | 落账类拒收 note 超 200 字符截断，仍落账。 |
| TC-NOTE-04 | FR-07 / FR-08 | 负例 | 包壳/要素层指纹缺失当场拒：不写 submissions、不计 attempt。 |
| TC-DISP-01 | 验收 AC-12 / FR-08 | 正例 | 派发与预检三条纪律写入 SKILL，失败补步表含「复述与脚本判定不一致」行。 |
| TC-DISP-02 | 验收 AC-12 / FR-08 | 负例 | 不再存在「编排方转录要素」「自动对齐脚本判定」的许可表述。 |
| TC-REP-01 | 验收 AC-10 / FR-09 | 正例 | `--finish` 报告精确命中三条 `证据软点：…` 标签与「已登记，不等于已审计」。 |
| TC-REP-02 | 验收 AC-10 / FR-09 | 负例 | 模板缺标签 → `npm run check` 红；运行时缺标签 → 报告 `INCOMPLETE` 并点名。 |
| TC-REP-03 | FR-09 | 边界 | 报告写出本轮 fallback 条数与版本，与 replay-slim 本轮键一致。 |
| TC-DIR-01 | 验收 AC-11 / FR-10 | 正例 | 新报告落 `<rule>/<version>/<roundId>/`，版本目录有 `index.md` 且含本轮链接。 |
| TC-DIR-02 | FR-10 | 正例 | 同版本多轮：`index.md` 追加不覆盖。 |
| TC-DIR-03 | FR-10 | 负例 | legacy 平铺目录不迁移不改名，status 与 clean 均能识别。 |
| TC-DIR-04 | FR-10 | 边界 | `rule-clean --reports` 同时匹配新布局与 legacy 布局。 |
| TC-DIR-05 | FR-10 | 边界 | 多轮 index 按 roundId/时间排序，不按字典序错乱。 |
| TC-DIR-06 | FR-10 | 负例 | `index.md` 原子写失败 → `--finish` exit 1，旧 `index.md` 内容与 sha256 不变。 |
| TC-DIR-07 | FR-10 | 边界 | `--init` 与 `--reopen` 各用 `stamp(startedAt)` 产唯一 `<roundId>`；`reportDir` basename 等于各自 roundId。 |

### 3.1 AC 覆盖账

| AC | 覆盖用例 | 是否有缺口 | 说明 |
|---|---|---|---|
| 验收 AC-01 | TC-RUN-01 | 无 | 文件名形如 `C01-01.json`、不含 8 位日期。 |
| 验收 AC-02 | TC-RUN-02（部分删除）、TC-RUN-03（全删光） | 无 | 两种场景分别断言：部分删除不回填 → `03`；全删光 → `01`，均不覆盖现存文件。 |
| 验收 AC-03 | TC-RUN-07、TC-RUN-08、TC-RUN-09、TC-RUN-11、TC-RUN-14、TC-RUN-15 | 无 | 幂等、集合一致、statusEvidence 存在、冲突即停、dry-run 零落盘、不可解析 run 写 `deviations.json 的 items`。 |
| 验收 AC-04 | TC-SUB-01、TC-SUB-03 | 无 | 文件名无 `--`，JSON 内 `specVersion` 保留，跨版本冲突中止。 |
| 验收 AC-05 | TC-BOM-01、TC-BOM-02、TC-BOM-03 | 无 | 正负例与既有 BOM 修复三项齐。 |
| 验收 AC-06 | TC-SLIM-01、TC-SLIM-02、TC-SLIM-06、TC-SLIM-07 | 无 | 跨轮不串味、legacy 扁平结构、`--reopen` 新 roundId 写新键且旧键不动。 |
| 验收 AC-07 | TC-STALE-01 | 无 | 只出本轮模型报告后 `report: current`。 |
| 验收 AC-08 | TC-TXT-01、TC-TXT-02、TC-TXT-03 | 无 | 代码默认值与正文固定串一致，独占旧串 0 命中。 |
| 验收 AC-09 | TC-NOTE-01、TC-NOTE-02 | 无 | 固定串「落账类拒收」「不落账类拒收」出现，旧并列句不同段。 |
| 验收 AC-10 | TC-REP-01、TC-REP-02、TC-REP-03 | 无 | 三条精确标签可 grep；模板缺行与运行时缺行两条路径均可检出。 |
| 验收 AC-11 | TC-DIR-01、TC-DIR-02 | 无 | 路径正则、index 去重含本轮链接。 |
| 验收 AC-12 | TC-DISP-01、TC-DISP-02 | 无 | 三条纪律文本 + 失败补步表新行；流程约束靠文档 grep + 评审。 |

## 4 输入空间核对

| 对象 | 输入维度 | 合法域 / 缺省 | 非法或边界 | 对应用例 |
|---|---|---|---|---|
| runId 序号 | 现存 run 集合 | 新格式与 legacy 混合 | 空集、99→100、目标空位被占、legacy 同号、id 非法字符 | TC-RUN-02/03/04/05/13/14 |
| record 时间 | 触发日 | 同日、跨日等价 | 跨日不应重置计数 | TC-RUN-01 |
| 迁移 | 文件形态与模式 | 全 legacy / 全新 / 混合；`--dry-run` / `--yes` | 同号冲突、指针缺失、已是新格式 | TC-RUN-07/08/09/11/12/14 |
| submission 文件名 | `specVersion` | 单活跃版本 | 跨版本同名、attempt 重置、`--init` / `--reopen` 两条入口 | TC-SUB-01/03/04/06/07 |
| 提交类型 | accepted / rejected / 包壳拒收 | 前两者落账 | 缺 note、note 超长、指纹缺失 | TC-SUB-02、TC-NOTE-03/04 |
| BOM 扫描 | 扩展名 | `.mjs .js .cjs .json .css .html .yml .yaml .md` | 非 `.md`、生成物、排除目录 | TC-BOM-04/05/06 |
| BOM 判定 | 文件长度 | 首 3 字节 | 2 字节截断、BOM 不在首位 | TC-BOM-01/03 |
| replay-slim | 文件结构与写入顺序 | `{rounds:{...}}` | 缺本轮键、legacy 扁平、重复写、回退、`--reopen` 新 roundId、dump 失败 | TC-SLIM-01/02/03/04/05/06/07/08 |
| stale 判定 | 模型与目录 | `--current-model` 给出 / 可推断 | 缺失、空目录、他模型、他轮目录、双模式、`infer` 取值 | TC-STALE-01～08 |
| 复述输入 | `--mode` | `full`（缺省）/ `slim` | 非法值 | TC-TXT-04 |
| 报告目录 | 布局与 index 写 | 新三层 / legacy 平铺；原子写成功 | 混排选最新、多轮去重、index 写失败、init/reopen 各产唯一 roundId | TC-DIR-01～07、TC-STALE-08 |

## 5 状态与转移核对

| 当前态 | 事件 | 期望次态 / 输出 | 用例 |
|---|---|---|---|
| 无 run | record | 落 `<id>-01.json` | TC-RUN-01/03 |
| 已有 01、02 | record | 落 `<id>-03.json` | TC-RUN-02 |
| 已有 01、02，删 01 | record | 部分删除不回填，落 03 | TC-RUN-02 |
| 全部删光（max=0） | record | 落 01，不覆盖现存文件 | TC-RUN-03 |
| 目标槽已有非 run 文件 | record | 跳过占用位，落 04 | TC-RUN-04 |
| 99 已存在 | record | 落 100（3 位） | TC-RUN-05 |
| legacy 全量 | `migrate-run-ids --yes` | 改名 + 校验通过，exit 0 | TC-RUN-07/10 |
| legacy 全量 | `migrate-run-ids --dry-run` | 打印 rename 与计数，零改名 | TC-RUN-14 |
| 迁移已完成 | `migrate-run-ids` | `no-op`，文件不变 | TC-RUN-07/11 |
| legacy 同号重复 | `migrate-run-ids` | 报冲突、零改名 | TC-RUN-08 |
| 指针目标缺失 | `migrate-run-ids` | 回滚、零改名 | TC-RUN-09 |
| 同目录存在非法 id run 文件 | record | 该文件不参与 max；写一条 `run-id-unparseable` 偏差 | TC-RUN-14 |
| 单活跃版本 / 已被清理 | record | 无同名共存，attempt 从 01 起 | TC-SUB-04/06 |
| v14 与 v15 同名共存 | `migrate-submissions` | 中止并列冲突 | TC-SUB-03 |
| git 脏 + 版本不一致 | `--init` / `--reopen` | exit 2 固定串，不强清 | TC-SUB-05/07 |
| 本轮未记录 slim | 报告 | 「本轮未登记」 | TC-SLIM-01/06 |
| 本轮已记录 slim | 后续轮报告 | 不沿用他人值 | TC-SLIM-01 |
| `--finish` 后 | 其它 roundId 写入 | 本轮键固化不被覆盖 | TC-SLIM-05 |
| `--reopen`（新 roundId） | slim 写入 | 新建 roundId 与键；旧键保留、零改写 | TC-SLIM-07 |
| 文本已生成、dump 不可写 | slim 写入 | 状态已写不回滚，观察项 `slim-state-before-dump` | TC-SLIM-08 |
| 只出本轮模型报告 | status | `current` | TC-STALE-01/04 |
| 本轮模型报告缺失 | status | `stale` | TC-STALE-02/07 |
| 最新目录为空 | status | `stale` | TC-STALE-03 |
| 无法推断模型 | status | 旧判据 + `infer: "legacy"` | TC-STALE-05 |
| 报告早于证据 | status mtime / existence | stale / current | TC-STALE-06 |
| 已收尾轮 | `--reopen` | 新建 `reportDir` 与 `roundId`，旧目录零写入 | TC-SLIM-07、TC-DIR-07 |
| 新轮收尾 | `--finish` | 新路径 + index 去重追加 | TC-DIR-01/02/05 |
| index 原子写失败 | `--finish` | exit 1，旧 index 不破坏 | TC-DIR-06 |
| legacy 平铺目录 | status / clean | 识别但不迁移 | TC-DIR-03/04、TC-STALE-08 |

## 6 失败面核对（spec §4 各 FR 失败面 → 用例）

| spec 失败面 | 用例 |
|---|---|
| runId 文件名碰撞 → 选下一个空位，不静默覆盖 | TC-RUN-04 |
| 迁移中同 id 两个 legacy 同日序号 → 报错列冲突，不自动重排 | TC-RUN-08 |
| `rule-clean --model` 删 01–03 后重跑不从 1 重号 | TC-RUN-02 |
| 不可解析或非法 id 的 run 文件 → 不参与 max，写 `deviations.json 的 items` 的 `run-id-unparseable` | TC-RUN-14 |
| 迁移幂等、等价校验失败整体回滚、dry-run 零落盘 | TC-RUN-07/09/11/15 |
| submissions 跨 specVersion 同名 → 迁移中止并列冲突 | TC-SUB-03 |
| git 工作区不干净时 `--init`/`--reopen` 需清理 → exit 2 固定串，不强清 | TC-SUB-05/07 |
| rejected 仍落盘（落账类拒收留痕） | TC-SUB-02、TC-NOTE-03 |
| 生成物带 BOM 同样判红，不豁免 | TC-BOM-06 |
| 只读首 3 字节，排除 `.session/`、`tmp/`、历史 sdd 产物 | TC-BOM-05 |
| 同 roundId 多次写入以最后一次为准 | TC-SLIM-03 |
| 清单失败回退仍写 `used=false` 并追加 fallback，不写 dump | TC-SLIM-04 |
| `--reopen` 新 roundId → 新 slim 键，旧键保留；不存在同键重写 | TC-SLIM-07 |
| dump 失败不回滚已写状态，观察项记 `slim-state-before-dump` | TC-SLIM-08 |
| 本轮模型报告缺失但他人报告存在 → stale | TC-STALE-02 |
| 最新目录为空 → stale | TC-STALE-03 |
| 迁移/新布局并存时 legacy 按 legacy 口径识别；无法推断模型标 `infer: "legacy"` | TC-STALE-05/08、TC-DIR-03 |
| 正文与 `--mode` 非法值描述一致 | TC-TXT-04 |
| `--note` 长度上限 200、缺 note 仍落账并标「缺 --note」 | TC-NOTE-03、TC-SUB-02 |
| 包壳/要素层拒收不落账、不计 attempt | TC-NOTE-04 |
| 模板缺任一固定标签 → `npm run check` 红；运行时缺标签 → 报告 `INCOMPLETE` 并点名 | TC-REP-02 |
| 同版本多轮 index 按 roundId 去重追加、不覆盖 | TC-DIR-02 |
| index 原子写失败 → `--finish` exit 1，旧 index 不破坏 | TC-DIR-06 |
| 新旧目录混排选最新轮不靠字典序；统一目录发现函数 | TC-STALE-08、TC-DIR-03/04/05 |
| `<roundId>` = `stamp(startedAt)`，reportDir basename 等于 roundId | TC-DIR-07 |
| `rule-clean --reports` 同时支持新布局与 legacy | TC-DIR-04 |

## 7 逐条用例

> 通用约定：`<root>` 为临时根；`<模型>` 取夹具里的 `M1` 或 `DeepSeek-V4.1-Flash`；命令退出码以 `spawnSync().status` 取；文件哈希用 `sha256(content)` 前后比对。每条用例的「判据」列即通过条件。

### 7.1 FR-01 / AC-01、AC-02、AC-03：runId 去日期与迁移

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-RUN-01 | 正例 | 验收 AC-01 / FR-01 | `tempUnderstanding()`，manifest.version=`v14`，题库含 C01，`runs/M1/` 为空 | `recordRun('demo','C01',{answer:['C'],attemptKind:'normal',sessionId:'S1',modelId:'M1'})`；再用 `S2` 跑第二次 | 目录出现 `C01-01.json`、`C01-02.json`，内容 `runId` 与文件名一致 | `readdirSync(runs/M1).sort()` 深等于 `['C01-01.json','C01-02.json']`；两名均匹配 `^C01-\d{2,}\.json$` 且不匹配 `\d{8}`；无异常抛出 |
| TC-RUN-02 | 边界 | 验收 AC-02 / FR-01 | 已存在 `C01-01.json`、`C01-02.json`；记录 `C01-02` 内容 sha256；删除 `C01-01.json` | 再 record 一次 | 新增 `C01-03.json`，`C01-02.json` 不被覆盖 | 文件名集合深等于 `['C01-02.json','C01-03.json']`；`C01-02.json` 的 sha256 与删除前一致；不出现 `C01-01.json` |
| TC-RUN-03 | 边界 | 验收 AC-02 / FR-01 | 同题所有 run 均删除，`runs/M1/` 为空（`max=0`） | 再 record 一次 | 落 `C01-01.json`；不覆盖任何现存文件 | 目录仅 `C01-01.json` 一个新文件；文件名匹配 `^C01-\d{2,}\.json$`；写入前后无同名文件被覆盖（无其他现存文件可覆盖，断言目录文件数 == 1） |
| TC-RUN-04 | 负例 | FR-01 | 现存 run `C01-01`、`C01-02`；同目录再放非 run 占位文件 `C01-03.json` 内容 `{"sentinel":"keep"}`（不参与 max 但占位） | record 一次 | 跳过被占用的 03，落 `C01-04.json`；占位文件不动 | 新文件名等于 `C01-04.json`；`C01-03.json` 的 sha256 不变；目录 run 文件集合为 `{C01-01,C01-02,C01-04}` |
| TC-RUN-05 | 边界 | FR-01 | 现存 `C01-99.json`（合法 run，runId `C01-99`） | record 一次 | 落 `C01-100.json`，序号自然升 3 位 | 新文件名等于 `C01-100.json`；匹配 `^C01-\d{3,}\.json$`；`C01-99.json` sha256 不变 |
| TC-RUN-06 | 正例 | FR-01 | `tempExec()`，tasks 含 T01，活动轮指针可用 | `recordExecRun('demo','T01',{executorId:'E1',model:'M1',sessionId:'S1',answer:<合法答案>})` | 落 `execution/runs/M1/T01-01.json` | 路径匹配 `execution/runs/M1/T01-\d{2,}\.json$`；路径不含 8 位数字串；`run.runId === 'T01-01'` |
| TC-RUN-07 | 正例 | 验收 AC-03 / FR-01 | 迁移夹具：理解度 legacy `C01-20261120-01.json`、`C02-20261120-01.json`；执行度 `T01-20261120-01.json`；复述 `T01-20261120-01-R1.json`；两份 manifest 的 `runIds`/`statusEvidence`；一份 submission 的 `linkedRunId`；记录全树 sha256 与 runId 集合 | `node scripts/rule-run.mjs migrate-run-ids --rule demo --root <root> --yes`；再跑第二次 | 第一次 exit 0，文件改为 `C01-01.json` 等；第二次 `no-op` | 第一次 exit 0；第二次 exit 0 且 stdout 匹配 `no-op`；迁移前后 runId 集合按「去日期映射」一一对应；每个 `statusEvidence` 目标文件存在；每份 JSON 除 `runId`/`linkedRunId` 外深等于迁移前；`readDeviations` 两本账均无新增 `run-id-unparseable`（合法夹具） |
| TC-RUN-08 | 负例 | 验收 AC-03 / FR-01 | 两个 legacy 文件内容 runId 都是 `C01-20261120-01`（分别位于两个模型目录），模拟历史重复 | `migrate-run-ids --yes` | exit 非 0，stderr 列出两个冲突文件，零改名 | exit 非 0；stderr 同时含两个文件路径；迁移前后全树路径集合与 sha256 完全一致 |
| TC-RUN-09 | 负例 | 验收 AC-03 / FR-01 | legacy runs 正常，但某 manifest 的 `statusEvidence` 指向不存在的 runId `C09-20261120-01` | `migrate-run-ids --yes` | 整体回滚，不部分改名 | exit 非 0；全树路径与 sha256 与迁移前一致；stderr 含 `C09-20261120-01` |
| TC-RUN-10 | 正例 | FR-01 | legacy `T01-20261120-01` 与复述 `T01-20261120-01-R1.json`（文件内 `runId` 同） | `migrate-run-ids --yes` 成功后调 `readRunReplays(execDir,'T01-01')` | 复述文件改名 `T01-01-R1.json`，文件内 `runId` 同步；按新前缀能查到 1 份 | 文件存在；JSON `runId === 'T01-01'`；`readRunReplays` 返回长度 1 且 `replayerId === 'R1'` |
| TC-RUN-11 | 边界 | 验收 AC-03 / FR-01 | 全树已是新格式，无 legacy | `migrate-run-ids --yes` 连跑两次 | 两次均 no-op，文件不变 | 两次 stdout 均匹配 `no-op`；两次执行前后全树 sha256 集合一致 |
| TC-RUN-12 | 边界 | FR-01 | 保留 legacy 日期目录 `runs/20261121-v2/`（含 `round.json` 与一份 run） | `migrate-run-ids --yes` | 不删除、不改名日期目录；读取逻辑仍可读；日期目录断言仍在测试里 | 目录存在且文件数不变；`scripts/rule-run.test.mjs` 仍含 `assert.equal(/\/runs\/\d{8}/.test(rel), false`；Grep 命中该断言 |
| TC-RUN-13 | 负例 | FR-01 | 同题同时存在新格式 `C01-01.json` 与 legacy `C01-20261120-01.json`，两者 sha256 记录 | record 一次（不先迁移） | 先按 legacy 解析 legacy 序号 01、再按新格式解析新序号 01，`max=1` → 下一次 `C01-02`；不静默覆盖任一文件 | 新文件为 `C01-02.json`；两原文件 sha256 不变；若解析成 `C01-01` 覆盖或判错即 fail |
| TC-RUN-14 | 边界 | 验收 AC-03 / FR-01 | `tempUnderstanding()`（含 C01）与 `tempExec()`（含 T01）；各放非法 id run 文件 `C0#1-01.json`、`T0#1-01.json`；记录两本 `deviations.json 的 items` 行数 | `recordRun('demo','C01',...)` 一次；`recordExecRun('demo','T01',...)` 一次合法答案 | 新 run 按现存合法 run 的 max+1；两本偏差账各追加 1 条 `run-id-unparseable` | 新文件为 `C01-01.json`、`T01-01.json`（非法文件不参与 max）；`readDeviations('understanding')` 长度 +1，末行 `kind==='run-id-unparseable'`、`file` 含 `C0#1-01.json`、`at` 非空；`readDeviations('execution')` 同理含 `T0#1-01.json` |
| TC-RUN-15 | 正例 | FR-01 | 迁移夹具同 TC-RUN-07（含 1 个理解度、1 个执行度、1 份复述、1 份 manifest 指针） | `node scripts/rule-run.mjs migrate-run-ids --rule demo --root <root> --dry-run` | exit 0；只打印 `rename <from> -> <to>` 与计数；零落盘 | exit 0；stdout 每行匹配 `^rename .+ -> .+$`；输出计数等于待改名文件数；全树路径与 sha256 与执行前一致 |

### 7.2 FR-02 / AC-04：submissions 去版本前缀

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-SUB-01 | 正例 | 验收 AC-04 / FR-02 | `tempExecVersioned({manifest:'v14',tasks:'v14'})`；活动轮指针存在 | `recordExecRun` 提交一份 precheck 通过的答案 | 落 `submissions/M1/T01-E1-01.json`，无 `--`；JSON 保留 `specVersion` 与 `linkedRunId` | 文件名匹配 `^T01-E1-\d{2}\.json$` 且不含 `--`；JSON `specVersion==='v14'`；`linkedRunId` 指向的 run 文件存在 |
| TC-SUB-02 | 正例 | FR-02 / FR-07 | 同上 | 提交一份 precheck 不通过的答案，且不给 `--note` | 仍落盘同名 submission，`outcome=rejected`，reasons 标「缺 --note」 | 文件存在；JSON `outcome==='rejected'`；`reasons` 任一元素匹配 `/缺 --note/`；`execution/runs/M1/` 无新增 run |
| TC-SUB-03 | 负例 | 验收 AC-04 / FR-02 | 同一 `submissionId` `T01-E1-01` 在 v14 与 v15 分别有 `v14--T01-E1-01.json`、`v15--T01-E1-01.json`（同 rule × 同模型 × 全部 specVersion 范围）；记录两者 sha256 | `node scripts/rule-exec.mjs migrate-submissions --rule demo --root <root> --yes` | 迁移中止并列冲突，零改名 | exit 非 0；stderr 同时含两个文件名；两文件仍存在且 sha256 不变 |
| TC-SUB-04 | 边界 | FR-02 | 已有 v14 的 runs/submissions/replays；`tasks.json.version='v15'`、`manifest.version='v14'`；git 工作区干净 | `rule-report --init --rule demo --model M1 --spec-version v15 --root <root>` | 先清 v14 产物，再开新轮，只保留 v15 | 旧 v14 submissions 文件数为 0；`eval-run.json.specVersion==='v15'`；`submissions/M1/` 无跨版本同名文件 |
| TC-SUB-05 | 负例 | FR-02 | 同 TC-SUB-04，但 git 工作区有未提交改动 | 同 TC-SUB-04 的 `--init` | exit 2，stderr 为固定串，不自动强清 | exit 2；stderr 精确匹配 `清理前置失败：git 工作区不干净，请先提交或 stash`；旧版本产物文件数与 sha256 全不变 |
| TC-SUB-06 | 边界 | FR-02 | v14 下 `T01/E1` 已有 attempt 01、02；已按 TC-SUB-04 清理并切到 v15 | v15 首次 record 一份通过答案 | attempt 重置为 01，文件名 `T01-E1-01.json`，无同名共存 | JSON `attempt===1`；同名文件恰 1 个；`run.attemptNo===1` |
| TC-SUB-07 | 边界 | FR-02 | 已有 v14 产物；`tasks.json.version='v15'`、`manifest.version='v14'`；已收尾轮可 reopen；git 工作区干净 | `rule-report --reopen --rule demo --model M1 --root <root>` | 与 `--init` 同规则：先清 v14 产物再重开 | 旧 v14 submissions 文件数为 0；重开后 `run.json.specVersion==='v15'`；无跨版本同名 submission |

### 7.3 FR-03 / AC-05：源文件零 BOM 门

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-BOM-01 | 正例 | 验收 AC-05 / FR-03 | 真实仓库根；写 `scripts/_tmp_bom.mjs`，首字节 `EF BB BF` + `console.log(1)` | `npm run check` | exit 非 0，点名该文件与「文件带 UTF-8 BOM」 | `status!==0`；输出含 `_tmp_bom.mjs` 且匹配 `/文件带 UTF-8 BOM/`；`finally` 删除临时文件 |
| TC-BOM-02 | 负例 | 验收 AC-05 / FR-03 | 删除 TC-BOM-01 的临时文件 | 再跑 `npm run check` | 输出不再点名该文件 | 输出不含 `_tmp_bom.mjs`；BOM 段无该文件的新增 finding（其余检查项状态不影响本断言） |
| TC-BOM-03 | 正例 | 验收 AC-05 / FR-03 | 仓库现状 | 读 `scripts/rule-exec.test.mjs` 前 3 字节 | 不是 `EF BB BF` | `Buffer.slice(0,3).equals(Buffer.from([0xEF,0xBB,0xBF])) === false` |
| TC-BOM-04 | 边界 | FR-03 | 写 `skills/rule-eval/assets/_tmp_bom.json` 带 BOM | `npm run check` | 被点名（非 `.md` 也在扫描扩展名内） | 输出含 `_tmp_bom.json`；`status!==0`；`finally` 删除 |
| TC-BOM-05 | 边界 | FR-03 | 在 `docs/superpowers/specs/_tmp_bom.md`、`.session/_tmp_bom.md`、`tmp/_tmp_bom.json` 各写 BOM | `npm run check` | 三者均不点名 | 输出不含这三个文件名；BOM 段 finding 不含排除路径 |
| TC-BOM-06 | 边界 | FR-03 | 写 `tools/docgen/_tmp_bom.html` 带 BOM（模拟生成物） | `npm run check` | 被点名，不豁免 | 输出含 `_tmp_bom.html`；`status!==0`；`finally` 删除 |

### 7.4 FR-04 / AC-06：replay-slim 按轮隔离

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-SLIM-01 | 正例 | 验收 AC-06 / FR-04 | 活动轮 A（roundId=A）；清单可生成 | `replay-input --mode slim` 成功一次；`--finish` 收尾 A；开轮 B；B 不跑 slim，生成 B 报告 | `replay-slim.json` 含 `rounds.A.used=true`；B 报告写「本轮未登记」，不沿用 A | JSON `rounds.A.used===true`；B 报告出现「本轮未登记」或「本轮未启用」其一（按实现取文案）；A 键深等于写后快照 |
| TC-SLIM-02 | 负例 | 验收 AC-06 / FR-04 | 写 legacy 扁平 `replay-slim.json` 为 `{used:true,checklistSha:"abc",fallback:[]}`（无 `rounds`） | 生成本轮报告 | 观察项标 `replay-slim:legacy`，不计入本轮 | 报告匹配 `/replay-slim:\s*legacy/`；本轮统计不采信 `used=true` |
| TC-SLIM-03 | 边界 | FR-04 | 活动轮 A | 连续两次 `replay-input --mode slim`，两次 `checklistSha` 不同 | 同轮以最后一次为准，无重复键 | JSON 内 `A` 键恰 1 个；`rounds.A.checklistSha` 等于第二次的 key |
| TC-SLIM-04 | 边界 | FR-04 | 活动轮；使清单生成失败（临时移走缓存并让题库缺必填字段） | `replay-input --mode slim` | 回退整条规则；`used=false` 且 fallback 追加一条含 version/at/reason；不写 dump | `rounds[A].used===false`；`fallback` 长度增加 1 且含 `version`、`at`、`reason`；`--dump-input` 指定的路径不存在 |
| TC-SLIM-05 | 边界 | FR-04 | 轮 A 写入 slim 后已 `--finish` 固化；记录 A 键快照 | 开轮 B（新 roundId）并写入 B 键后读 A | A 键不被其它 roundId 覆盖 | `rounds.A` 深等于快照；B 键独立存在 |
| TC-SLIM-06 | 负例 | FR-04 | `replay-slim.json.rounds` 只有 A 键；当前轮为 B | 生成 B 报告 | 缺 B 键按「本轮未登记」处理，不读 A | 报告出现「本轮未登记」；报告不含 A 的 `checklistSha` 前 12 位 |
| TC-SLIM-07 | 边界 | FR-04 | 活动轮 A 已写 slim（记录 A 键快照与 `roundId`）；已 `--finish` 收尾 A | `--reopen` 得新 `reportDir` 与 `roundId=B`；在 B 跑一次 `replay-input --mode slim` | 旧 A 键保留、内容不变；新增 B 键；不存在同键重写 | `Object.keys(rounds)` 同时含 A、B（长度 +1）；`rounds.A` 深等于快照；`rounds.B.used===true`；`basename(eval-run.reportDir)===B` 且 B≠A；旧报告目录文件 sha256 不变 |
| TC-SLIM-08 | 边界 | FR-04 | 活动轮 A；文本可生成；`--dump-input` 指向不可写路径（只读目录或非法句柄） | `replay-input --mode slim --dump-input <不可写>` | 先写文本、再写 `replay-slim.json`、最后写 dump；dump 失败不回滚状态 | `replay-slim.json` 含 `rounds.A`（已写）；dump 目标不存在；报告观察项匹配 `/slim-state-before-dump/` |

### 7.5 FR-05 / AC-07：stale 判据

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-STALE-01 | 正例 | 验收 AC-07 / FR-05 | `statusRoot`：最新轮为新布局 `<rule>/<version>/<roundId>/`，内含本轮模型 `M` 的报告；证据文件 mtime 早于报告 | `node scripts/rule-eval-status.mjs --rule demo --current-model M --root <root>` | exit 0；`report: current` | stdout 匹配 `/report:\s*current/`；`--json` 下 `report.state==='current'` |
| TC-STALE-02 | 负例 | FR-05 | 最新轮目录只有模型 `N` 的报告，无 `M` | `--current-model M` | stale | stdout 匹配 `/report:\s*stale/`；不出现 `current` |
| TC-STALE-03 | 边界 | FR-05 | 最新轮目录存在但为空 | `--current-model M` | stale | stdout 匹配 `/report:\s*stale/` |
| TC-STALE-04 | 正例 | FR-05 | 最新轮 `run.json.modelId='M'`，目录有 `M` 报告 | 不带 `--current-model` 跑 status | 从 run.json 推断 M，结论 current | stdout 匹配 `/report:\s*current/`；输出 `infer` 为 `model`（匹配 `/infer[:=]\s*"?model"?/`） |
| TC-STALE-05 | 边界 | FR-05 | 最新轮缺 `run.json`（或 `run.json` 无 `modelId`），无法推断 | 不带 `--current-model` 跑 status | 退回「全部完整模型齐」旧判据，并输出 `infer: "legacy"`；`basis` 仍只表 mtime/existence | 输出匹配 `/infer[:=]\s*"?legacy"?/`；缺任一完整模型报告时状态为 stale，齐时 current；`basis` 取值为 `mtime` 或 `existence`，不出现 `basis:legacy` |
| TC-STALE-06 | 边界 | FR-05 | `M` 报告存在，但 touch 证据文件使其 mtime 晚于报告 | 分别跑 `--report-staleness mtime` 与 `existence` | mtime → stale；existence → current | 两次 `report.state` 依次为 `stale`、`current` |
| TC-STALE-07 | 负例 | FR-05 | `M` 报告只存在于旧的平铺目录，最新轮目录没有 | `--current-model M` | stale，不跨目录凑数 | stdout 匹配 `/report:\s*stale/`；输出 `path` 指向最新轮目录而非旧目录 |
| TC-STALE-08 | 边界 | FR-05 / FR-10 | 同 rule 同时有 legacy `<stamp>-demo-four-dim/`（字典序更大）与新 `demo/v15/<roundId>/`（时间更晚） | 不带 `--current-model` 跑 status | 按 roundId/时间选真实最新轮，不按字典序 | 输出 `path` 等于真实最新轮目录；若选到 legacy 目录即 fail；并按 legacy 口径标注 |

### 7.6 FR-06 / AC-08：复述默认输入口径

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-TXT-01 | 正例 | 验收 AC-08 / FR-06 | 仓库 HEAD | 读 `scripts/rule-exec.mjs` 的 `runReplayInput` | 默认值仍为 `'full'` | Grep 命中 `flags.mode ?? 'full'`；不存在 `flags.mode ?? 'slim'` |
| TC-TXT-02 | 正例 | 验收 AC-08 / FR-06 | 仓库 HEAD | Grep `skills/rule-eval/SKILL.md` 复述段（原 :79、:277 附近） | 写明「默认 full」「`--mode slim` 才用义务清单」「失败自动回退整条规则」 | 三条关键词均命中；不再出现旧独占句 |
| TC-TXT-03 | 负例 | 验收 AC-08 / FR-06 | 仓库 HEAD | 全仓检索旧串 | 0 命中 | `复述方只看清单` 在 `skills/` 下 0 条；`只看清单 + 答案` 0 条 |
| TC-TXT-04 | 边界 | FR-06 | 活动轮 | `replay-input --mode foo` | exit 2，提示只能 full/slim，与正文一致 | exit 2；stderr 匹配 `/--mode 只能是 full \/ slim/`；正文含同一取值说明 |
| TC-TXT-05 | 边界 | FR-06 | 活动轮 | 产出一次 full 复述输入 | 输入不含 `selfCheck`；正文仍写「复述方不看自证」 | stdout 不含 `selfCheck`；SKILL.md Grep 命中 `/不看自证/` 或 `/selfCheck/` |

### 7.7 FR-07 / AC-09：拒收落账措辞

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-NOTE-01 | 正例 | 验收 AC-09 / FR-07 | 仓库 HEAD | 读 `skills/rule-eval/SKILL.md`（:79、:252）与 `references/lessons.md`（:66、:68） | 统一成「落账类 / 不落账类」二分：落账类需 `--note`，包壳与要素层无需 | Grep 命中 `/落账类/` 与 `/不落账/`；两文件口径一致 |
| TC-NOTE-02 | 负例 | 验收 AC-09 / FR-07 | 同 TC-NOTE-01 | 全仓检索旧并列串「要素层…不写 submissions」与「缺 note…仍落账」 | 不再并列 | 旧并列串 0 命中即 pass；若仍命中，则须按空行切段后两者不同段，同段即 fail |
| TC-NOTE-03 | 边界 | FR-07 | `tempExec()`；准备 precheck 不通过的答案，`--note` 给 250 字符 | record | 落账；note 截断至 200；不补「缺 --note」 | JSON `note.length===200`；`outcome==='rejected'`；`reasons` 不含 `/缺 --note/`；文件存在 |
| TC-NOTE-04 | 负例 | FR-07 / FR-08 | `tempExec()`；准备 `--elements` 文件但缺 `format-spec-sha` 行 | `record --elements <文件>` | 当场拒，不写 submissions、不计 attempt | `submissions/M1/` 文件数为 0；随后同一 (task,executor,version,model) 的合法提交 `attempt===1` |

### 7.8 FR-08 / AC-12：派发与预检纪律

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-DISP-01 | 正例 | 验收 AC-12 / FR-08 | 仓库 HEAD | Grep `skills/rule-eval/SKILL.md` 执行度段（:79）与失败补步表（:82 起） | 三条纪律在文：agent 直接写要素文件、预检只拒收退回、复述与脚本不一致换新 sessionId 重派 | 三条关键词分别命中；失败补步表含「`复述与脚本判定不一致` → 换新 `sessionId` 重派」行 |
| TC-DISP-02 | 负例 | 验收 AC-12 / FR-08 | 同 TC-DISP-01 | 检索是否仍允许「编排方转录/手抄要素」或「自动对齐脚本判定」 | 0 条 | 指定 Grep 0 命中；人工核对同段无例外表述 |

### 7.9 FR-09 / AC-10：报告固定软点

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-REP-01 | 正例 | 验收 AC-10 / FR-09 | 完整活动轮，理解度与执行度数据齐；跑 `--finish` 成功 | Grep 生成的报告 | 检出三条精确固定标签与「已登记，不等于已审计」 | 四个模式各命中 1 次：`证据软点：稳定性判定来源`、`证据软点：单模型三上下文`、`证据软点：复述派发口径`、`已登记，不等于已审计`；且各自正文含对应说明（编排方登记 / 同一模型三上下文 / 默认 full 与 `--mode slim`） |
| TC-REP-02 | 负例 | 验收 AC-10 / FR-09 | 两条独立路径：① 模板删去一条固定标签行；② 运行时渲染结果缺一条标签 | ① `npm run check`；② `--finish` 或单独重生成报告 | ① 检查红并点名模板；② 报告 `INCOMPLETE` 并在 §6.3 点名缺哪条，不得 PASS | ① exit 非 0，输出含模板路径与缺失标签名；② 报告顶部状态含 `INCOMPLETE`，§6.3 含缺失标签名，且不写 `PASS` |
| TC-REP-03 | 边界 | FR-09 | 本轮 replay-slim fallback 有 2 条（两个不同 version） | `--finish` 后读报告 | 报告写出 fallback 条数与版本 | 报告匹配 `/fallback/` 且出现两个 version 字符串；数字与 `replay-slim.json` 本轮键的 `fallback.length` 一致 |

### 7.10 FR-10 / AC-11：报告目录三层化与 index

| ID | 类型 | 覆盖 | 前置 | 步骤 | 预期 | 判据 |
|---|---|---|---|---|---|---|
| TC-DIR-01 | 正例 | 验收 AC-11 / FR-10 | 新轮 `--init --spec-version v15`，固定 `now` 得 roundId=`R1`；证据齐 | `--finish` | 报告落 `docs/reports/evaluation/rule/demo/v15/R1/rule-four-dim-report-M.md`；`v15/index.md` 存在且含本轮链接 | 报告路径匹配 `rule/demo/v15/R1/rule-four-dim-report-M\.md$`；`index.md` 含 `R1` |
| TC-DIR-02 | 正例 | FR-10 | v15 下 R1 已收尾；记录 `index.md` 中 R1 行文本 | 开 R2 并 `--finish` | `index.md` 追加 R2 链接与状态，不覆盖 R1 | `index.md` 同时含 R1、R2；R1 行文本与第一次一致 |
| TC-DIR-03 | 负例 | FR-10 | 存在 legacy `<stamp>-demo-four-dim/`（记录名字与内容 sha256） | 跑 `rule-eval-status` 与 `rule-clean --reports`（dry-run） | 两命令都识别 legacy，但不迁移不改名 | legacy 目录名与 sha256 不变；status 输出含该目录；clean dry-run 列出该目录 |
| TC-DIR-04 | 边界 | FR-10 | 同时有新布局 `demo/v15/R1/` 与 legacy `<stamp>-demo-four-dim/` | `rule-clean --rule demo --reports`（dry-run） | 两种布局都进入匹配集合 | stdout 同时含 `demo/v15/R1` 与 `-four-dim` 路径 |
| TC-DIR-05 | 边界 | FR-10 | 同一版本下两轮 R1、R2，`startedAt` 明确 | 两次 `--finish` 后读 `index.md` | index 行序按 roundId/时间，不按字典序 | index 中 R1、R2 的行序与实际 `startedAt` 升序一致；乱序即 fail |
| TC-DIR-06 | 负例 | FR-10 | v15 下已有 R1 收尾与 `index.md`（记录内容与 sha256）；`lockIndex` 占用 `index.md` 使原子写失败 | 开 R2 并 `--finish` | 报告本体生成，但 index 写失败 → exit 1；旧 index 不破坏 | exit 1；旧 `index.md` 内容与 sha256 不变；`index.md.tmp` 不残留；本轮目录内报告存在；本轮标「报告已生成、索引缺失」 |
| TC-DIR-07 | 边界 | FR-10 | 固定 `now1=2026-11-25T10:20:30` 与 `now2=2026-11-25T11:30:45`；`--init` 后 `--finish`，再 `--reopen` | 分别读两次 `eval-run.json.reportDir` 与 `roundId` | `--init` 与 `--reopen` 各用 `stamp(startedAt)` 产唯一 roundId；`reportDir` basename 等于各自 roundId | `R1==='20261125102030'`、`R2==='20261125113045'`，均匹配 `^\d{14}$` 且 `R1!==R2`；`basename(reportDir1)===R1`、`basename(reportDir2)===R2`；两路径均含 `demo/<version>/<roundId>/`；旧目录文件 sha256 不变 |

## 8 给开发的建议

> 本节是双向互审入口：只列问题与建议，不改 spec、不代裁决。

| # | spec 位置 | 问题 | 建议 | 状态 |
|---|---|---|---|---|
| 建议 G-01 | 验收 AC-02（spec:283）对 FR-01 规则 1（spec:89）与状态转移（spec:98） | 原「删 01 后 02」与「全删回 01」互斥 | spec 已拆成两种场景：部分删除不回填 → `03`；全删光 → `01`；用例已改确定判据 | 已解决 |
| 建议 G-02 | §4.1 迁移（spec:106-114） | 原入口未定名、映射与 dry-run 未写 | spec 已定 `migrate-run-ids`、映射函数与 `--dry-run` 输出格式；用例 TC-RUN-07～14 按此判定 | 已解决 |
| 建议 G-03 | FR-04（spec:169-176） | 原 `--reopen` 的 roundId 语义、写入顺序未定 | spec 已定 `--reopen` 新建 `reportDir` 与 `roundId`、旧键保留，写入顺序与 `slim-state-before-dump` 已知偏差；用例 TC-SLIM-07/08 覆盖 | 已解决 |
| 建议 G-04 | FR-03（spec:144-154） | 原扫描根与排除项无交集、生成物判红不可观察 | spec 已给「根 × 扩展名 × 跳过」矩阵，并明确 `docs/reports/` 不纳入、生成物仅按扫描根判红；用例 TC-BOM-04/05/06 对齐 | 已解决 |
| 建议 G-05 | FR-05 规则 2（spec:191） | 原 `basis:legacy` 与 `basis=mtime/existence` 同字段承载两种语义 | spec 已拆出 `infer: "legacy"` / `"model"`，`basis` 只表模式；用例 TC-STALE-05 改为匹配 `infer` | 已解决 |
| 建议 G-06 | FR-09（spec:232-238）对 AC-10（spec:291） | 原允许 AI 段写软点，`--finish` 无法保证 | spec 已定为脚本必出、AI §6 只作补充；用例 TC-REP-01 用精确标签 | 已解决 |
| 建议 G-07 | FR-10（spec:250-257） | 原新布局无 `-four-dim` 后缀、匹配与 index 算法未定 | spec 已给 `reportRoundDirs` 统一发现函数、index 去重追加与原子写、写失败退 1；用例 TC-DIR-03～07 覆盖 | 已解决 |
| 建议 G-08 | FR-08（spec:222-230） | 原整节无 AC，不可验收 | spec 已补 AC-12（spec:293），并注明流程约束靠评审；TC-DISP-01/02 改挂 AC-12 | 已解决 |
| 建议 G-09 | FR-02（spec:121-135） | 原冲突键、git 门提示串、`--reopen` 是否清理未定 | spec 已定冲突键为 `submissionId`、固定串 `清理前置失败：git 工作区不干净，请先提交或 stash`、`--init` 与 `--reopen` 同规则；TC-SUB-03/05/07 覆盖 | 已解决 |
| 建议 G-10 | FR-01 规则 2/3（spec:90-94） | 原正则可能把 legacy 误读为 01、id 字符集未定 | spec 已给「先 legacy 后新格式」两步解析与 `[A-Za-z0-9_]+`；TC-RUN-13 改为确定判据 `C01-02` | 已解决 |
| 建议 G-11 | FR-09 失败面（spec:240-243） | 原「报告不完整」无可观察后果 | spec 已定：模板缺标签 → `npm run check` 红；运行时缺 → 报告 `INCOMPLETE` 并点名；TC-REP-02 双路径断言 | 已解决 |
| 建议 G-12 | FR-04 规则 5（spec:173）对 FR-10 规则 1（spec:252） | 原 `--reopen` 是否复用 roundId 与 basename=roundId 不能同时成立 | spec 已定 `--reopen` 新建 `reportDir` 与 `roundId`（spec:173 引 `rule-report.mjs:1059`「新目录 + 指针重置，旧目录零写入」与 `:1089`），旧键保留；TC-SLIM-07 改为「旧 A 键保留、新增 B 键」，TC-DIR-07 校验两次 stamp 与 basename 一致 | 已解决 |
| 建议 G-13 | FR-01 规则 2/3（spec:93-94） | 原 `run-id-unparseable` 偏差落点与形状未定，不可机检 | spec 已定 `{ kind: "run-id-unparseable", file, at }`，理解度写 `understanding/deviations.json 的 items`、执行度写 `execution/deviations.json 的 items`（复用 `lib/deviations.mjs` 的 `appendDeviation`）；AC-03（spec:284）已加读 deviations；TC-RUN-14 覆盖 | 已解决 |

## 9 本席清单自查

> 每行给出「核对原文摘句」与判定；判定取值 hit / miss / na。

| # | 条目 | 核对原文摘句（文件:行 + 原文） | 判定 |
|---|---|---|---|
| 1 | 输入空间核对 | `scripts/rule-run.mjs:88` `const seq = runs.filter((r) => r.run.runId.startsWith(`${questionId}-${date}-`)).length + 1`；`scripts/rule-exec.mjs:411` 同口径 | hit |
| 2 | 状态与转移核对 | `scripts/rule-report.mjs:539` `export const reportDirFor = (root, rule, startedAt = new Date()) => join(root, 'docs', 'reports', 'evaluation', 'rule', `${stamp(new Date(startedAt))}-${rule}-four-dim`)` | hit |
| 3 | 失败面核对 | `scripts/rule-exec.mjs:405` `const file = join(subDir, `${specVersion}--${submissionId}.json`)`；`scripts/rule-exec.mjs:457` 同 | hit |
| 4 | 判据来源核对 | `scripts/check-all.mjs:315` `if (n === 3 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) {` | hit |
| 5 | 确定性核对 | `scripts/lib/rule-eval-state.mjs:245` `const latest = dirs.sort().at(-1)`（字典序选轮，故设 TC-STALE-08） | hit |
| 6 | 回归资产核对 | `scripts/rule-run.test.mjs:572` `assert.match(rel, /\/understanding\/runs\/DeepSeek-V4\.1-Flash\/C01-\d{8}-\d{2}\.json$/)` 需同步；`:573` 日期目录断言须保留 | hit |
| 7 | 判别力核对 | `scripts/rule-exec.mjs:1651` `if (!['full', 'slim'].includes(mode)) throw fail(2, '--mode 只能是 full / slim')` | hit |
| 8 | 盲点雷达核对 | `scripts/rule-exec.mjs:676` `export const replaySlimPath = (execDir) => join(execDir, 'replay-slim.json')`（单文件无 roundId） | hit |
| 9 | 覆盖账核对 | spec:326 `本 spec 的验收判据（AC-01～AC-12）与失败面由独立编写的 testcase 覆盖` | hit |
| 10 | 出题分支覆盖核对 | 本文件 §3 覆盖总表 65 行非空，AC-01～AC-12 全有对应用例；FR-08 已挂 AC-12，无缺口遗留 | hit |

### 9.1 判据来源与依据锚计数

- 依据锚计数：≥ 2；来源文件：本文件正文引用了 spec（`docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design.md`）与 6 个仓库脚本/文档（`scripts/rule-run.mjs`、`scripts/rule-exec.mjs`、`scripts/rule-report.mjs`、`scripts/lib/rule-eval-state.mjs`、`scripts/check-all.mjs`、`skills/rule-eval/SKILL.md`），跨 ≥ 2 个不同文件。
- 全过、无问题：G-01～G-13 均已随 spec 修订解决，无未决项；故本行显式写出「全过、无问题」。
