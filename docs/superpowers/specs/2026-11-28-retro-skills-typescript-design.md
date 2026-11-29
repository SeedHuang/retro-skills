# retro-skills TypeScript 化（设计 spec）

> **状态**：草案（待 SDET 互审）
> **创建**：2026-11-28
> **上游需求**：`docs/prd/20261128164043-retro-skills-typescript/index.md`（下称 PRD）
> **适用范围**：`d:\Seed\retro-skills` 的 `src/**`（现状 177 个 `.mjs` / 1 个 `.ts`）、`tsconfig.json`、`tsconfig.build.json`、`scripts/check-all.mjs` 的 ① 段、`scripts/**` 对 `src/` 的 20 个引用点
> **回答目标**：把「`src/` 分期全量转 TypeScript」落成可实施、可判红、可回滚的设计；回答「转什么、按什么顺序转、怎么算转完、坏了怎么退」
> **不适用**：`scripts/` 转 TS；`skills/` / `data/` / `output/` 内容变更；任何 CLI 参数、退出码、输出文案或产物字节的语义变更

---

## 0 术语

| 术语 | 中文解释 |
|---|---|
| type stripping（类型擦除） | Node 直接执行 `.ts` 时把类型标注剥掉再跑，不做类型检查、不转译 `enum` / `namespace` / 参数属性 |
| barrel（汇总导出文件） | 只做 `export … from …` 的入口文件，本仓为 `src/index.ts` |
| 门禁（gate） | `npm run check` 里的某一段检查，任一段红即整体红 |
| fail-closed（缺证据即判红） | 检查器扫不到任何目标时判失败，而不是当成「没问题」 |
| 批次（batch） | 一次转完并单独提交的一组文件，是回滚的最小单位 |
| 生成物 | `output/agents/*.md`、`output/rules/*.md`，由 docgen 生成、字节受 baseline 锁定 |

---

## 1 背景与目标

### 1.1 背景（每条带依据锚）

| 事实 | 依据锚 |
|---|---|
| 旧 PRD 要求「`src/` 只收 TS；`scripts/` 保持 mjs 并排除」 | `docs/prd/20261127192522-retro-skills-layering/index.md:383`（P4-1 行） |
| 旧 spec 要求「`src/` 编译到 `dist/`；`scripts/` 通过 `dist` 引用」 | `docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md:552`（AS-13 行） |
| 实际 `src/` 是 177 个 `.mjs` + 1 个 `.ts` | 命令锚：`(Get-ChildItem src -Recurse -Filter *.mjs -File).Count` → `177`；`-Filter *.ts` → `1` |
| `tsconfig` 只收 `.ts`，没有 `allowJs` / `checkJs` | `tsconfig.json:12` `"include": ["src/**/*.ts"]` |
| `typecheck` 只检查那 1 个文件（`src/index.ts` 仅一行 `export const VERSION = '0.0.0';`） | `package.json:7`；`src/index.ts:1` |
| 生成命令直跑源码，不走 `dist` | `package.json:24` `"agents:generate": "node src/docgen/builders/cli.mjs generate --kind agent"` |
| `check` 的 ① 段只对 `skills/` + `scripts/` 的 `.mjs` 跑 `node --check`，**`src/` 完全不在语法检查范围** | `scripts/check-all.mjs:78` `const scanDirs = [skillsDir, join(root, 'scripts')]`；`:82` 只收 `.mjs` |
| 引擎要求 `node >= 22` | `package.json:49` `"node": ">=22"` |
| ② 段测试发现面硬编码 `.test.mjs`（转 `.ts` 后会一条测试都跑不到） | `scripts/check-all.mjs:107` `['--test', '--test-reporter=tap', '**/*.test.mjs']` |
| ② 段只在「用例总数为 0」时判红（部分丢测试不报） | `scripts/check-all.mjs:147` `} else if (Number(testsLine[1]) === 0) {` |
| ④ 段 BOM 检查的扩展名集不含 `.ts` | `scripts/check-all.mjs:348` `const SRC_EXT = /\.(mjs|js|cjs|json|css|html|yml|yaml)$/` |
| `markdown-generation` 只遍历 `.mjs`，且只有「0 文件」才红（扫面缩水不报） | `scripts/common/checks/check-markdown-generation.mjs:88`、`:134` |
| `src/` 下有 80 个 `.test.mjs`（测试也在转的范围里） | 命令锚：`(Get-ChildItem src -Recurse -Filter *.test.mjs -File).Count` → `80` |
| `scripts/` 有 17 行裸路径字面量 `'src/…mjs'`（AC-9 的 import 正则抓不到） | 命令锚：`rg -n "'src/[^']*\.mjs'" scripts` → 17 行；样例 `scripts/check-all.mjs:184` |
| `skills/` 有 8 处、`data/` 有 11 处 `src/…mjs` 路径引用 | 命令锚：`rg -c "node src/\S*\.mjs" skills` → 8；`rg -c "src/[^\"']*\.mjs" data` → 11 |

**结论**：`src/` 目前既不受语法检查、也不受类型检查；旧 PRD 的 P4-1 只完成了目录搬迁。

### 1.2 目标（对应 PRD G-1…G-5）

| 编号 | 目标 | 判据 |
|---|---|---|
| G-1 | `src/**` 全量 `.ts` | `(Get-ChildItem src -Recurse -Filter *.mjs -File).Count` = 0 |
| G-2 | 类型检查真实覆盖 | `npm run typecheck` 覆盖 `src/` 全部文件，且 `tsconfig` 无 `allowJs` |
| G-3 | 类型检查进门禁 | `npm run check` 的 ① 段含 `tsc --noEmit`，红则整体红 |
| G-4 | 行为零漂移 | `# tests` ≥ 1584 且 `# fail 0`；`output/**` 生成物 sha256 与基线相同 |
| G-5 | 分批可回滚 | 每批一次提交，`git revert` 后 `check` 仍绿 |

---

## 2 范围与非目标

### 2.1 范围（in scope）

1. `src/**/*.mjs` → `src/**/*.ts`（177 个文件），按 §4 的状态顺序分批。
2. `src/index.ts` 从占位 barrel 扩成真正的公开导出面。
3. `tsconfig.json` / `tsconfig.build.json` 的 `include`、`verbatimModuleSyntax` 等编译选项。
4. `scripts/check-all.mjs` ① 段新增：`tsc --noEmit` fail-closed + `src/**/*.mjs` 计数守卫。
5. `scripts/**` 中对 `src/` 的引用面：39 条 `import`（分布在 20 个文件）+ **17 行裸路径字面量**（如 `spawnSync(…, ['src/docgen/builders/agents/cli.mjs', …])`）。
6. 测试文件：`src/**` 下 80 个 `.test.mjs` 随所在批次转 `.ts`，`scripts/check-all.mjs` ② 段的测试 glob 扩到双后缀。
7. 因路径本体变化而必须同步的引用：`skills/**/*.md` 里 8 处 `node src/…mjs` 命令、`data/**` 里 11 处 `src/…mjs` 路径键。
8. 门禁自身对 `.ts` 的覆盖：④ 段 BOM 的 `SRC_EXT` 加 `ts`；`markdown-generation` 的遍历扩展名加 `.ts`。
9. `package.json` 的 `engines.node` 与 `typecheck` 接线方式。
10. 新建两个 tracked 载体：`data/ts-baseline.json`（基线：`output` 19 份产物的 sha256、测试数、`scope-sweep` 命中数、`asAnyCount`）与 `data/ts-migration-budget.json`（批次 → 允许剩余 `.mjs` 上限）。基线必须 tracked，否则第三方无法复核。
11. `package.json` 的 scripts 里 **18 处** `node src/…mjs`（如 `agents:check`、`baseline:check`、`measure:ledger`）——不同批改则这些 npm 命令全部 ENOENT。
12. `src/docgen/render/` 下的 2 个 `.test.mjs`（`render.test.mjs`、`view.test.mjs`）不属 models / builders / infra 三层，需单列一个批次。

### 2.2 非目标（out of scope）

- 不转 `scripts/**`（115 个 `.mjs` 保持不变，`package.json` 里不得改动它们的扩展名）。
- 不改 `skills/`、`data/`、`output/` 的**语义与结构**；仅允许同步「因路径本体变化而失效的路径引用」（命令串、路径键、注册表字面量），且每处同步须在批次记录里列明。
- 不改任何 CLI 参数、退出码、stdout/stderr 文案；不改测试的断言语义（只改被断言对象的路径后缀）。
- 不引入 `tsup` / `esbuild` / `swc` / `tsx` 等新工具链。
- 不做「类型精修」：只要求 `strict` 下无错、无新增 `any` 兜底。

---

## 3 输入与输出

### 3.1 输入

| 输入 | 形态 | 依据锚 |
|---|---|---|
| 待转源码 | `src/**/*.mjs`，177 个 | 命令锚见 §1.1 |
| 现有编译配置 | `include: ["src/**/*.ts"]`，`strict`，`noEmit` | `tsconfig.json:2-12` |
| 现有门禁 | ① 段仅 `node --check` `skills/`+`scripts/` 的 `.mjs` | `scripts/check-all.mjs:66-100` |
| 行为基线 | 1584 条测试 + `output/**` 生成物 | `npm run check`；`Get-ChildItem output -Recurse -Filter *.md` |

### 3.2 输出

| 输出 | 形态 | 可判形式 |
|---|---|---|
| 源码 | `src/**/*.ts`（177 个），无 `.mjs` | 计数命令 = 0 |
| 编译配置 | `include` 覆盖全部 `src`；`verbatimModuleSyntax: true`；`allowImportingTsExtensions: true`（import 显式写 `.ts` 的前提） | `npm run typecheck` exit 0；`tsc --noEmit --listFiles` 中 `src/` 文件数 == 磁盘 `.ts` 数 |
| 产物配置 | `tsconfig.build.json` 若保留 emit，必须开 `rewriteRelativeImportExtensions`（否则 `.ts` 说明符编不出可运行 js）；否则降级为「只出 `.d.ts`」 | `npm run build` exit 0 且产物中 `from './x.js'` 说明符合法 |
| 门禁 ① | 新增 `tsc --noEmit --listFiles`，**调用形态定死**：`spawnSync(process.execPath, [join(REPO,'node_modules','typescript','bin','tsc'), '--noEmit', '--listFiles'])`；三种情形全判红 = spawn error / `status === null` / `--listFiles` 解析出的 `src/` 文件数为 0。另加 `src/**/*.mjs` 计数守卫，读 `data/ts-migration-budget.json` 判「本期 ≤ 上限」 | 注入一个类型错误 → `npm run check` 红；删掉 budget 文件 → 也红 |
| 门禁 ② | 测试 glob 扩为 `**/*.test.mjs` + `**/*.test.ts`；新增「测试文件数 ≥ 80」断言防缩水 | 故意删一个测试文件 → `npm run check` 红 |
| 门禁 ④ | BOM 的 `SRC_EXT` 加 `ts`；`markdown-generation` 遍历扩展名加 `.ts` | 写一个带 BOM 的 `.ts` → `npm run check` 红 |
| 引用面 | `scripts/**` 的 39 条 import + 17 行裸路径字面量 + `package.json` 的 18 处 `node src/…mjs` + `skills` 8 处 + `data` 11 处（其中 7 处真路径键），全部指向 `.ts` | 见 AC-9 / AC-13 |

### 3.3 两个 tracked 载体的 schema（定死，防两说）

`data/ts-baseline.json` 必含键：`sampledAt`、`tests`（1584）、`testFiles`（80）、`asAnyCount`、`sweepHits`、`outputSha256`（对象，19 条：18 卡 + 1 规则，键为 `agents/<seat>.md` / `rules/<id>.md`）、**`dataMjsAllowlist`**（数组，`data/**` 相对路径白名单，AC-13 用）。原始采样为 4 条（2 处负数用例输入 + 2 处答案键命令串）；**2026-11-28 偏离**：`answers.json` 的 2 处答案键命令串已改为 `source.ts`（`8f09ebe2`），白名单去重后为 **3 条**（`answers.json` 1 条 —— 其正文仍含 `scripts/check-all.mjs`，`scripts/` 不转；`respondent-architect` 2 处负数用例输入不变）。

`data/ts-migration-budget.json` 必含键：`current`（当前状态名，如 `S1`）与 `batches`（对象，键为状态名、值为该期允许的剩余 `src/**/*.mjs` 上限；终态 `S8` 为 0）。

门禁读取口径：取 `batches[current]` 与磁盘计数比较；`current` 缺失或值非整数 → 判红。

---

## 4 状态与转移

> 每个状态都是一次可提交、可回滚的批次。**允许的临时状态**：同一时刻 `.mjs` 与 `.ts` 并存；不允许的是「某批只转了文件却没跑 check」。
>
> **批次闭环规则（消除「改名即 ENOENT」）**：每批的改动面 = 「被转文件」+「**指向这些文件的说明符（importer 侧）**」。importer 自身不必转 `.ts`，但它的 `import`/裸路径字面量必须在同批改成 `.ts`；否则 `.mjs` 仍 import `x.mjs` 而文件已不存在，`check` 必红。据此，`scripts/**` 的引用面不是「S8 一次性改完」，而是**随批同步**；S8 只做「终态复查」。

| 状态 | 名称 | 入口条件 | 退出条件 | 允许的临时状态 | 回滚 |
|---|---|---|---|---|---|
| S0 | 现状 | — | T0 开工 | `src/` 混排 | — |
| S1 | 护栏就位 | S0 | `tsc --noEmit` 进 ① 段；`.mjs` 计数守卫上线；注入类型错误能红 | `src/` 混排，`.mjs` 计数 = 177 | 撤 ① 段新增两段 |
| S2 | docgen/models 转完 | S1 | 该子树 `.mjs` = 0；`check` 绿 | 其余域仍 `.mjs` | `git revert` 本批 |
| S3 | docgen/builders 转完 | S2 | 同上；`node src/docgen/builders/cli.ts generate --kind agent --check` exit 0 | 同上 | 同上 |
| S4 | docgen/infra + docgen/render 转完 | S3 | 两子树 `.mjs` = 0（`render/` 下 2 个 test 必须单列，否则 docgen 113 个漏 2 个） | `docgen` 全 `.ts`，其余域 `.mjs` | 同上 |
| S5 | exec-matrix + review-ledger 转完 | S4 | 两子树 `.mjs` = 0；对应测试绿 | 同上 | 同上 |
| S6 | observation-check 转完 | S5 | 该子树 `.mjs` = 0；`[observable]` 段输出与迁移前一致 | 同上 | 同上 |
| S7 | eval-repro 转完 | S6 | 该子树 `.mjs` = 0 | 只剩根级 | 同上 |
| S8 | 收口 | S7 | `src/**/*.mjs` = 0；`index.ts` 导出面补齐；**39 条 import（20 个文件）+ 17 行裸路径** 全改 `.ts`；终态断言常驻 | 无（终态） | 同上 |

**入口/退出的判定出处**：`.mjs` 计数用 `Get-ChildItem <子树> -Recurse -Filter *.mjs -File`；「check 绿」= `npm run check` 末行 `check 全部通过`（`scripts/check-all.mjs` 既有输出契约）。

---

## 5 失败面与边界

| 编号 | 失败面 | 触发条件 | 必须的行为 |
|---|---|---|---|
| F-1 | 需转译语法 | 用了 `enum` / `namespace` / 构造函数参数属性 | 改写为 `const` 对象 / 普通赋值；不得为绕过而改运行语义 |
| F-2 | 类型导入未显式 | 只 `import { Foo }` 而 `Foo` 仅作类型 | 改 `import type`；由 `verbatimModuleSyntax` 在编译期判红 |
| F-3 | scripts 引用漏改 | `.mjs` → `.ts` 后 `scripts/*.mjs` 仍 import `.mjs` 或仍用裸路径字面量 | 该批 `check` 会因 ENOENT 红；必须同批改完 **39 条 import（20 个文件）+ 17 行裸路径字面量** |
| F-4 | 类型错误被 `any` 掩盖 | `as any` / `@ts-nocheck` | 明令禁止；`rg -c '@ts-nocheck' src` 必须为 0 |
| F-5 | 顺手改逻辑导致产物漂移 | 转换时「顺手优化」 | `output/**` sha256 变化即回滚该批 |
| F-6 | 门禁失能 | `tsc` 缺失或 `include` 写空 | ① 段必须 fail-closed：`tsc` 退出码非 0 或扫描 0 文件即红 |
| F-7 | 循环依赖 | 域间互相 import 类型 | 类型放各域 `types.ts`；跨域共用类型只在 `src/index.ts` 汇总 |
| F-8 | Windows 换行/路径 | `.ts` 写入带 CRLF 或 BOM | 新文件一律 LF、无 BOM；由 ④ 段 `SRC_EXT` 扩 `ts` 后强制 |
| F-9 | 测试发现面失配 | 测试转 `.ts` 后 ② 段 glob 仍只认 `.test.mjs` | ② 段 glob 扩双后缀；并新增「测试文件数 ≥ 80」断言，防「跑到了但少了一半」 |
| F-10 | 扫面静默缩水 | `markdown-generation` 只遍历 `.mjs`、④ 段 `SRC_EXT` 不含 `ts` | 两处扩展名集合同批加 `ts`；并用「扫描文件数 ≥ 上期」断言防缩水 |
| F-11 | 引用面失配 | `skills/**/*.md` 的 8 处命令、`data/**` 的 7 处真路径键仍写 `.mjs` | 同批同步；`scope-sweep` 命中数不得下降（AC-13） |
| F-12 | 裸路径字面量漏改 | `scripts` 里 17 行 `'src/…mjs'` 字符串（import 正则抓不到） | AC-9 增加裸路径断言；漏改会让子进程 ENOENT，`check` 红 |

**边界**：只转 `src/` 下被 git 跟踪的文件；`src/**/fixtures/**` 里的 `.mjs` 夹具同样要转（它们被测试 import），但 `data/**` 下的数据文件不动。

---

## 6 可观察的验收判据

| 编号 | 判据 | 命令 | 期望 |
|---|---|---|---|
| AC-1 | `src` 下无 `.mjs` | `(Get-ChildItem src -Recurse -Filter *.mjs -File).Count` | `0` |
| AC-2 | 类型检查覆盖且无错 | `npm run typecheck`；`tsc --noEmit --listFiles` | exit `0`；`--listFiles` 中 `src/` 文件数 == 磁盘 `.ts` 数且 `> 0`；`tsconfig.json` 无 `allowJs`、有 `verbatimModuleSyntax: true` 与 `allowImportingTsExtensions: true` |
| AC-3 | 类型检查进门禁（负例） | 在任一 `src/*.ts` 注入 `const x: number = 'a'` 后 `npm run check` | exit `1`，输出含 `tsc` 报错 |
| AC-4 | 全仓绿且用例不降 | `npm run check` | `# tests` ≥ 1584、`# fail 0`、末行 `check 全部通过` |
| AC-5 | 生成物零漂移 | 迁移前后对 `output/**/*.md` 求 sha256 比对；基线写 `data/ts-baseline.json` 的 `outputSha256`（tracked，第三方可复核），`tmp/ts-baseline.sha256` 仅作本地缓存 | 全等；`outputSha256` 条目数 = 19（18 卡 + 1 规则） |
| AC-6 | 直跑 `.ts` 可用 | `node src/docgen/builders/cli.ts generate --kind agent --check` | exit `0`，输出含 `baseline 19/19` |
| AC-7 | 无作弊绿 | `rg -c '@ts-nocheck' src`；`rg -c 'as any' src` | 前者 0 命中；后者 ≤ `data/ts-baseline.json` 的 `asAnyCount`（S0 采样上限） |
| AC-8 | `scripts` 未转 | `(Get-ChildItem scripts -Recurse -Filter *.mjs -File).Count` | `115` |
| AC-9 | 引用面同步（import） | `rg -n "from '[^']*\.\./src/[^']*\.mjs'" scripts` 与 `rg -n "['\"]src/[^'\"]*\.mjs['\"]" scripts` | 两条均 0 命中（后者覆盖 17 行裸路径字面量） |
| AC-10 | 每批可回滚 | 每批单独提交后 `git revert <该批>` + `npm run check` + `output/**` sha256 复比 | 末行 `check 全部通过`；生成物 sha256 仍等于 `data/ts-baseline.json` 的 `outputSha256`（`output/`、`dist/` 被 gitignore，revert 管不到它们，必须单独复比） |
| AC-11 | 测试发现面不缩水 | `rg -c "test\.(mjs|ts)" scripts/check-all.mjs`；`(Get-ChildItem src -Recurse -Include *.test.mjs,*.test.ts -File).Count` | ② 段 glob 含双后缀；测试文件数 ≥ 80 |
| AC-12 | 批次预算可判 | 读 `data/ts-migration-budget.json`（批次 → 允许剩余 `.mjs` 上限）；① 段守卫按当前批次判「本期 ≤ 上期」 | 故意把某批上限调小 1 → `npm run check` 红 |
| AC-13 | skills / data 引用同步（**按清单判，不按总数判**） | `rg -n "node src/\S*\.mjs" skills`；`rg -n "src/[^\"']*\.mjs" data` | skills 的 8 处命令 = 0 命中；`data` 的 11 处命中里，**7 处真路径键必须改**（逐条登记在批次记录），另 4 处是用例数据（2 处负数用例输入值、2 处答案键命令串）**不得改**；`scope-sweep` 命中数 ≥ `data/ts-baseline.json` 的 `sweepHits`。**2026-11-28 偏离（用户裁定）**：那 2 处答案键命令串已改为 `source.ts`（`8f09ebe2`，实跑输出首行仍 18）；2 处负数用例输入未改。`dataMjsAllowlist` 由 4 条去重为 3 条（见 §3.3） |
| AC-14 | 未引入新工具链 | 读 `package.json` 的 `devDependencies` 键集 | 键集 ⊆ `{@types/node, typescript}` |
| AC-15 | 逐个文件都被查到 | 该批新增的每个 `.ts` 都出现在 `tsc --noEmit --listFiles` 输出里；测试侧机制 = ② 段打印的「测试文件数」（T0 新增）在本批的增量 == 本批新增 `*.test.ts` 数 | 漏一个即红（按批次清单核） |

---

## 7 依据锚汇总

| 结论 | 锚 |
|---|---|
| `src/` 只收 TS 是既有要求 | `docs/prd/20261127192522-retro-skills-layering/index.md:383` |
| `dist` 链路是既有要求 | `docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md:552` |
| 当前 `tsconfig` 只覆盖 `.ts` | `tsconfig.json:12` |
| `typecheck` 脚本存在但覆盖极小 | `package.json:7`；`src/index.ts:1` |
| 生成命令直跑 `.mjs` | `package.json:24` |
| ① 段不检查 `src/` | `scripts/check-all.mjs:78`、`:82` |
| 引擎下限 | `package.json:49` |
| 分期全量转是用户裁定 | PRD `20261128164043` §0.1 U-2 |

---

## 8 依赖与风险

| 编号 | 依赖 / 风险 | 影响 | 处置 |
|---|---|---|---|
| R-1 | 运行方式依赖 Node 的 type stripping | 抬 `engines` 会影响使用者 | 见 §9 假设 A-1；若用户改选 `dist` 方案，§3/§4/§6 需同步改 |
| R-2 | `tsc --noEmit` 进 ① 段会拖慢 `check` | 每次全量 check 变慢 | 先量一次基线耗时；若超过可接受阈值，改为「仅在本批改动文件上跑 tsc」 |
| R-3 | 177 个文件一次性推进不可审 | 审不动就无人守 | 按 §4 状态拆 **8 批**（与 S1–S8 一一对应；docgen 的 113 个在 S2–S4 内按子目录再切：models/agents、models/rules、builders/agents、builders 根、infra+render），单批 ≤60 个改动文件 |
| R-4 | `scripts/` 的引用面（39 条 import / 20 个文件 + 17 行裸路径）是跨层耦合 | 漏改即断 | **随批同步**（见 §4 批次闭环规则）；S8 只做终态复查 + AC-9 两条断言 |
| R-5 | 夹具 `.mjs` 被测试直接 import | 转后测试路径失效 | 同批改测试引用；由 `# fail 0` 兜底 |

---

## 9 显式假设

| 编号 | 假设 | 若不成立的影响 |
|---|---|---|
| A-1 | **运行方式取 PRD §8 R-1 的 A 方案**：Node 原生 type stripping 直跑 `.ts`，`engines.node` 抬到 `>=22.18`，不建 `dist` 运行链路 | 若用户选 B（编到 `dist` 再跑）：§3.2 输出多一层 `dist`，§4 的 S8 增加「scripts 20 处改指 `dist`」，AC-6 改判 `node dist/docgen/builders/cli.js` |
| A-2 | `engines.node` 抬高可接受（本机 Node 24.22 已满足） | 否则必须转 B |
| A-3 | 测试用例数 1584 是本次的**下限**，允许因拆文件而增加 | 若必须严格相等，需在 plan 里逐批记录增减理由 |
| A-4 | 生成物基线取「开工前一刻」的 `output/**` sha256 | 若开工前有人重新生成过，基线需重新采样并记录 |
| A-5 | `src/**/fixtures/**` 里的 `.mjs` 属于要转的范围 | 若判定不转，AC-1 需改成「排除 fixtures」 |
| A-6 | 不引入新工具链，只用仓库已有 `typescript` devDependency | 若需要 `tsx`，须另行批准 |
| A-7 | `src/**` 下 80 个 `.test.mjs` **随所在批次转 `.ts`**，② 段 glob 扩为双后缀（不保留 `.test.mjs`） | 若测试保留 `.mjs`：AC-1 需改为「排除 `**/*.test.mjs` 与 `**/test/**`」，PRD D-1 的「`.mjs` = 0」也要同步放宽 |
| A-8 | `skills/**/*.md` 的 8 处命令、`data/**` 的 7 处真路径键属于「路径本体变化的连带同步」，不算违反「不改 skills/data」；另 4 处（2 负数用例输入、2 答案键命令串）不得改 | 若不允许改：这些引用会静默失配（`skill-copy` 断言与 `scope-sweep` 命中口径都会退化），需改用「保留 `.mjs` 兼容入口」方案 |
| A-9 | `tsconfig.build.json` 保留 emit，并开 `rewriteRelativeImportExtensions: true`（本仓 `package.json` devDependencies 为 `typescript: ^7.0.2`，该选项在 TS 5.7+ 可用）；若不可用则降级为 `emitDeclarationOnly`。验证命令：`npm run build` 后检查产物里相对说明符为 `.js` | 若两者都不可用：`npm run build` 必须删除，`dist/` 相关验收一并作废 |

---

## 10 与其它文档的关系

| 文档 | 关系 |
|---|---|
| PRD `20261128164043-retro-skills-typescript/index.md` | 上游；本 spec 是其 G-1…G-5 的落地设计 |
| 旧 spec `2026-11-27-retro-skills-layering-design.md` | 其 AS-13 的 `dist` 口径按本 spec §9 A-1 暂不启用（仍留作回退方案） |
| 旧 plan `2026-11-27-retro-skills-layering.md` | Task 10 的「目录拆分」有效；「转 TS」由本 spec 的新 plan 承接 |
