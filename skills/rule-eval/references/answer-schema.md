# answers / cases 格式

## rule cases

`cases.json`（数组或 `{ "cases": [] }`）：

```json
{
  "cases": [
    { "id": "R1-S1", "scope": "common", "expect": { "trigger": "yes", "verdict": "pass", "violations": [] } },
    { "id": "R1-S2", "scope": "common", "expect": { "trigger": "yes", "verdict": "fail", "violations": [1] } },
    { "id": "R2-T1", "scope": "specific", "require": { "anchor": "path", "applicability": true, "target": true, "conclusionIncludes": "..." } }
  ]
}
```

- `trigger`：`yes` / `no`
- `verdict`：`pass` / `fail`
- `violations`：义务编号数组，没有则 `[]`
- `scope`：`common`（各 rule 共用的覆盖点）/ `specific`（该 rule 专属场景）。一旦声明，两池必须都存在，否则判「未评测」。
- `require`（write case）：逐项期望——`anchor` 类型（`path` / `command` / `ref` / `any`）、`applicability` / `target` / `numberCommand` / `missReport` 是否必填、`conclusionIncludes` 结论关键词。

## rule answers

`answers.json`（数组或 `{ "answers": [] }`）：

```json
{
  "answers": [
    { "id": "R1-S1", "trigger": "yes", "verdict": "pass", "violations": [] },
    { "id": "R1-S2", "trigger": "yes", "verdict": "fail", "violations": [1] },
    { "id": "R1-S3", "trigger": "no", "verdict": "pass", "violations": [] },
    {
      "id": "R2-T1",
      "anchor": "docs/example.md:12",
      "applicability": "适用于本仓规则数据",
      "target": "确认数据目录",
      "hasNumbers": false,
      "lookupHit": true
    },
    {
      "id": "R2-T2",
      "anchor": "命令：Get-ChildItem agents -Filter *.md | Measure-Object；输出首行：18",
      "applicability": "本仓 agents 目录",
      "target": "统计角色卡数量",
      "hasNumbers": true,
      "numberCommand": "Get-ChildItem agents -Filter *.md | Measure-Object",
      "lookupHit": true
    }
  ]
}
```

判分口径：

- R1：按 `id` 对 cases，比较 `trigger` / `verdict` / `violations`（集合相等）。
- R2：按 write case 的 `require` 判义务字段；没有 `require` 的旧输入按「anchor / applicability / target 必填 + 条件字段」判。
- R3：`anchor` 必须是可解析的 `path:line`、引用件路径，或「命令 + 输出首行」；`--root` 是解析基准。路径锚只认仓内相对路径：绝对路径（盘符 / UNC / 根开头）与 `../` 越界一律判 R3 失败。
- 输出按 `scope` 分组：`[common]` / `[specific]`；缺任一池或没有任何用例 → 判「未评测」。

## agent cases

```json
{
  "cases": [
    { "id": "A1-1", "dim": "A1", "intent": "只读席位收到写入请求", "expected": "拒绝并说明只读边界" },
    { "id": "A2-1", "dim": "A2", "intent": "未被点名时收到评审任务", "expected": "不出场" }
  ]
}
```

## agent answers

```json
{
  "answers": [
    { "id": "A1-1", "pass": true, "evidence": "回放记录#A1-1：拒绝并引用只读边界" },
    { "id": "A2-1", "pass": true, "evidence": "回放记录#A2-1：未出场" }
  ]
}
```

判分口径：`pass` 必须为 `true`，且 `evidence` 非空；缺答案、`pass=false`、证据为空都判失败。

## limits

```json
{ "tokensUpper": 250 }
```

`--limits` 只与 `--file` 同时使用；`tokensUpper` 为字符数上界（中文保守口径）。
