# 卡面守卫：`check-tristate-header` / `check-trigger-kind`

> 两份守卫都在 `src/docgen/builders/agents/`，由总门禁 [check-all.mjs](../../../scripts/check-all.mjs) 的 ②.7 段以**子进程**方式调用；判定只看退出码，不看输出文案。
> 同一段里的其它守卫见各文件头注释；本文只记这两条的判据、跑法与排查。

## 1. 它们各判什么

| 守卫 | 判定对象 | 判据（一句话） | 出处在哪写死 |
|---|---|---|---|
| `check-tristate-header.ts` | 每席角色卡的「本席清单」段**表头行** | 表头必须**逐字**含 `判定取值：<id>（<label>）、<id>（<label>）…`，取值来自该席模型的 `verdicts.enum` | 模型数据 `data/docgen/models/agents/jsons/<席>/index.json` 的 `verdicts.enum` |
| `check-trigger-kind.ts` | 每席模型的 `seat.triggers[].kind` | 同席触发 kind 必须**唯一**且 ∈ `dispatch / occasion / moment / need`；非议会席只许 `need` | 四值中文判据只在 `check-trigger-kind.ts` 文件头写一份，spec 表只引用不复制 |

两条都**不扫整卡**：`check-tristate-header` 只取「本席清单」段内的第一行表格行，避免被「输出格式 / 权限」段的同值文案假通过。

## 2. 怎么跑

```powershell
# 提交节点：只跑影响面，数十秒；末行 `impact 通过` 采信（出处：MAP3 §3 映射表）
npm run check:impact -- --files src/docgen/builders/agents/check-tristate-header.ts
npm run check:impact -- --files src/docgen/builders/agents/check-trigger-kind.ts
npm run check:impact -- --files src/docgen/builders/agents/check-tristate-header.ts --plan
# 全量门禁（两条守卫都会跑）
npm run check

# 只跑某一条（直接执行，输出与门禁里一致）
node src/docgen/builders/agents/check-tristate-header.ts
node src/docgen/builders/agents/check-trigger-kind.ts

# 只跑判据单测（纯函数，不依赖真实 18 席）
node --test src/docgen/builders/agents/test/check-tristate-header.test.ts
node --test src/docgen/builders/agents/test/check-trigger-kind.test.ts
```

## 3. 输出与退出码

首行格式固定，便于机器取用：

```text
check-tristate-header: seats 18 / ok 18 / bad 0 => ok
check-trigger-kind: seats 18 / kinds {dispatch:12,occasion:1,moment:1,need:4} / bad 0 => ok
```

- `bad > 0` → 首行末尾是 `fail`，**进程退出码 1**；每条判红项逐行写 stderr。
- `check-trigger-kind` 首行之后还有 18 行 `  <席> <kind> | <description 前 12 字>`，供人工抽核描述与 kind 是否贴切（不影响判定）。

## 4. 判红时怎么查

| 报文 | 常见原因 | 处理 |
|---|---|---|
| `本席清单段无表头行` | 卡面被手改，段名或表格被删 | 别手改 `output/agents/*.md`；改模型后跑 `npm run agents:generate` 重生成 |
| `表头未逐字含模型声明的判定取值` | 模型 `verdicts.enum` 改了，但卡面没重生成；或表头里改成了别的写法（少括号、换顿号） | 重生成；若模型改的是取值本身，同步检查该席的使用方 |
| `同席触发 kind 不唯一` | 同席多条 `triggers` 写了不同 kind | 收敛成一种；无触发会被记成 `(missing)`，同属此条 |
| `不在四值内` | 写了 `dispatch` 之外的拼写（如 `trigger`、`occasion `） | 按文件头四值定义改模型 |
| `非议会席只许 need` | 非议会席（名单唯一源 `NON_PARL_SEATS`）写了 `dispatch/occasion/moment` | 改成 `need` 或确认该席是否应进议会名单 |
| `模型读取失败 <code>` | 模型 JSON 不合法或缺文件 | 按 code 修模型数据 |

## 5. 改判据 / 新增同类守卫

- 改判据：只改对应文件里的导出函数（`checkTristateHeader()` / `checkTriggerKind()` 与其纯函数），**首行格式与退出码保持不变**，因为门禁只解析首行、只看退出码。
- 新增一条同类守卫，按这套骨架写（两个现有文件即模板）：

  1. 判据收进 `export function checkXxx()`，返回结构化结果，函数内不打印、不改 `process.exitCode`；
  2. 打印与 `process.exitCode = 1` 放进 `if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]))`；
  3. 首行固定成 `check-xxx: <关键计数> => ok|fail`；
  4. 单测放 `src/docgen/builders/agents/test/`，只测纯函数（真实 18 席由门禁的 spawn 覆盖）；
  5. 把文件路径加进 `scripts/check-all.mjs` ②.7 段的 `rel` 数组。

  第 2 步的意义：`import` 守卫不再触发全量渲染、不污染调用方的 `exitCode`，同时仍能被门禁按路径执行。
