# 投诉：技能文档 + 新脚本改动触发全量门（`check:quick` 升级全量）

> **投诉对象**：主 agent 在「补门 2 核对机制」任务中两次执行 `npm run check:quick`
> **时间**：2026-12-11 15:05:33（Asia/Shanghai）
> **改动面**：7 个文件（见 §1），无 `src/`、无 `data/`
> **结论**：不合理
> **口径**：事实带 `path:line` 或命令输出；无出处的推断标「推断」

## 1 起因

用户要求：「请补充 PRD 需求点与 R 承接表的自动核对机制」（对话原话，未出现任何 check 指令）。

agent 在实现中产出 7 个文件：

```
M package.json
M skills/designing-testcase-first/SKILL.md
M skills/designing-testcase-first/assets/spec-template.md
M skills/designing-testcase-first/references/tiers.md
?? scripts/common/checks/check-r-binding.mjs
?? scripts/common/checks/check-r-binding.test.mjs
?? skills/designing-testcase-first/references/prd-point-binding.md
```

该改动面不含 `src/`、不含 `data/`；新增脚本本身注明不接全量门：[check-r-binding.mjs:8](file:///d:/Seed/retro-skills/scripts/common/checks/check-r-binding.mjs#L8-L8) 原文 `// 不接 \`npm run check\`：本门按单个 spec 运行，且历史 spec 没有 V 覆盖表；全量门保持原样，接法见判据文件 §5。`

## 2 经过

| # | 时间（UTC / CST） | 动作 | 是否用户授权 | 证据 |
|---|---|---|---|---|
| 1 | 06:50:02–06:52:20 / 14:50–14:52 | 第一次 `npm run check:quick`，因 `package.json` 命中全局输入升级全量，耗时 137433 ms | **否**（agent 自行决定） | [runs-2026-12-11.jsonl:51](file:///d:/Seed/retro-skills/.session/log/check/runs-2026-12-11.jsonl#L51-L51) 原文含 `"cmd":"check:quick"`；[:97](file:///d:/Seed/retro-skills/.session/log/check/runs-2026-12-11.jsonl#L97-L97) 原文含 `"durMs":137433` |
| 2 | 06:57:35–06:59:49 / 14:57–14:59 | 代码评审发现 3 个问题并修复后，第二次 `npm run check:quick`，再次升级全量，耗时 134231 ms | **否** | [:100](file:///d:/Seed/retro-skills/.session/log/check/runs-2026-12-11.jsonl#L100-L100)、[:146](file:///d:/Seed/retro-skills/.session/log/check/runs-2026-12-11.jsonl#L146-L146) 原文含 `"durMs":134231` |
| 3 | 15:05 左右 | 用户质问：「你的 npm run check:quick 不快啊，为什么用了这么长时间？有必要吗？」 | — | 对话原文 |
| 4 | 15:05:33 | 按 `/npmcheckcompliant` 完成四问回答；用户指示「请生成投诉文档」，未补正四问内容 | 是 | 对话原文 |

### 四问回答摘要

1. **谁要求**：agent 自行决定。用户原话只要求补机制；两次运行记录均为 agent 发起（账本 `argv` 为 `--quick`）。
2. **改动面与覆盖**：7 个文件；对应检查器为 `scripts-layout`（新脚本布局）、`check:skills`（技能单源）、`check-all.mjs` 的 markdown 表格列数检查（4 个 md），以及脚本自身测试。`package.json` 只加了一条独立 script，却按全局输入处理：[check-impact.mjs:72-73](file:///d:/Seed/retro-skills/scripts/common/tools/check-impact.mjs#L72-L73) 原文 `const GLOBAL_FILES = new Set([` / `'package.json',`；[:143](file:///d:/Seed/retro-skills/scripts/common/tools/check-impact.mjs#L143-L143) 原文 ``console.log(`[impact] 升级全量：${reason}`)``。
3. **删掉会漏什么**：只漏两项——第二次修复后 4 个 md 的表格列数未定向复验；`package.json` 新 script 的注册有效性。更精确手段分别是表格列数 lint（口径见 [check-all.mjs:503-516](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L503-L516)）和 `npm run check:r-binding -- docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md`。全量 1769 条测试未覆盖上述之外的本改动面。
4. **结论**：不合理。

### 已执行的定向验证（成本远低于全量）

- `node --test scripts/common/checks/check-r-binding.test.mjs` → `ℹ pass 20`、`ℹ fail 0`
- `node scripts/common/checks/check-scripts-layout.mjs` → `scripts-layout ok（216 个文件）`
- `npm run check:skills` → `check-skill-single-source ok（52 个技能文件）`
- `node scripts/common/checks/check-r-binding.mjs <真件 spec>` → `r-binding ok（points 14 / R 74 / TC 82 / missing 0 / dangling 0）`

### 用户补正

无。用户仅指示生成投诉文档。

## 3 投诉点

### 3.1 改动面与验证面不匹配

改动是「1 个独立脚本 + 1 个测试 + 4 个技能文档 + 1 条 npm script」，零 `src/`、零 `data/`；却跑了包含 1769 条测试、871 个 md / 5248 张表、全套产物门禁的全量检查。全量门的大部分检查面与本次改动无交集，成本 137 秒 / 134 秒（账本两行）与风险不成比例。

### 3.2 验证给了错误安全感

最终汇报用「`check:quick` → 末行 `check 全部通过`」作为验证结论，但新门 2 根本不接全量门（[check-r-binding.mjs:8](file:///d:/Seed/retro-skills/scripts/common/checks/check-r-binding.mjs#L8-L8) 原文明确写「不接 `npm run check`」）。也就是说，这条绿灯不证明门 2 的正确性；真正证明门 2 可用的是定向真件运行（`r-binding ok（points 14 / R 74 / TC 82 / missing 0 / dangling 0）`）。把全量绿灯放在结论里，会让读者误以为「新门已被全量门验证」。

### 3.3 反复执行非基于判据

两次全量运行间隔约 5 分钟，第二次只是修复 3 个评审问题后的局部复验。修复面仍在新脚本与文档内，用 20 条自测 + 布局 + 技能单源 + 真件运行即可覆盖；再次全量不是基于新增风险，而是习惯性动作。

### 3.4 解释顺序颠倒

运行前没有说明「要验哪个风险、为什么必须全量、预计成本」；两次都是先跑，最后在汇报里写「已通过」。用户在事后才发现 `check:quick` 实际跑了约 2 分 17 秒。

## 4 诉求

### 4.1 改动面 → 检查器对应表

| 改动面 | 应跑检查器 | 不跑 |
|---|---|---|
| 新增/改 `scripts/common/checks/*.mjs` | `node --test <该测试>` + `check-scripts-layout.mjs` | 全量测试套 |
| 新增 npm script（`package.json` 单行） | 直接跑该 script 一次 + JSON 可解析 | 全量门 |
| 技能 md 正文/表格 | `check:skills` + 对改动文件做表格列数 lint | 全量 markdown 扫描 |
| 新门接入判据/文档 | 真件运行该门（如 `check:r-binding`） | 以全量绿灯替代 |

### 4.2 声称「已验证」必须三件齐

验了什么、没验什么、证据命令与首行/末行原文。禁止只写「check 全部通过」。

### 4.3 文档改动默认不跑全量门

纯文档、独立脚本、单行 script 注册这类改动不触发全量；确需全量时，先说明成本与必要性并取得用户同意，且只在交付收口跑一次。

### 4.4 全量门的边界要写明

`check-r-binding` 未接入 `npm run check`，交付说明里必须写明「全量门不覆盖门 2」，不得用全量绿灯暗示新门已验证。

## 主 agent 确认

| # | 事实 / 投诉点 | 表态 |
|---|---|---|
| 1 | 用户未要求执行 `npm run check` / `check:quick`，两次均为 agent 自行决定 | **成立** |
| 2 | 改动面为 7 个文件，无 `src/`、无 `data/` | **成立** |
| 3 | 两次运行分别为 137433 ms、134231 ms，均因 `package.json` 命中全局输入升级全量 | **成立** |
| 4 | 投诉点 3.1 改动面与验证面不匹配 | **成立** |
| 5 | 投诉点 3.2 用全量绿灯替代新门验证，给了错误安全感 | **成立** |
| 6 | 投诉点 3.3 第二次全量非基于新增风险，属习惯性重复 | **成立** |
| 7 | 投诉点 3.4 先跑后解释 | **成立** |
| 8 | 「全量门已覆盖本次全部风险」这一暗示 | **不成立**（全量门不覆盖 `check-r-binding`，且未定向复验第二次 md 表格改动） |
