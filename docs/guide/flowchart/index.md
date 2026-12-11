# 生产线流程图：rule / agent 从需求到产物

> 这是 README「模型生产线」的图解附件，给第一次读代码的人看整条链：谁做、按什么顺序、失败回哪、每步入参出参。
> **下文路径相对仓库根 `d:\Seed\retro-skills`。**
> 图只作说明，不是判据来源；判据以 `docs/prd/20261210165928-operator-lego-foundation-v2/index.md` §3.18 与各检查器实现为准。
> 返回：[README](../../../README.md)（入口与场景速查）。

## 两种画法，各看一半

| 版本 | 布局 | 适合看什么 |
|---|---|---|
| SVG（`pipeline.svg`） | 六条横向泳道：人 / x-modeling / 乐高地基（内含半 A、半 B）/ 外围判据 / data / docgen | 归属一眼可见、主链顺序、回流线走外部走廊 |
| mermaid（下文） | 同样六泳道，乐高地基用嵌套 subgraph | 可编辑、可直接在 PRD 与 issue 里渲染 |

两版泳道与节点集合一致，差异只在排布：SVG 为了可读把「拆不动 → 读道三问」压成第 4 步旁的同排节点、把外围判据三器合成一个框；mermaid 保留独立节点。

## SVG 版（六泳道视图）

![rule / agent 生产线](./pipeline.svg)

## 派生链（离线，不在主链上）

主图是「每次生产走一遍」的链；下面这条是**准备链**，只在骨架、道术或选骨架判据变更时跑。

```mermaid
flowchart TB
  subgraph SRC["唯一源"]
    SK[("skeletons/carrier/*.json<br/>base + 派生")]
    DS[("modeling-conventions/references/dao-shu.md<br/>道三问 / 术六步 / 硬判据")]
    SS[("modeling-conventions/references/skeleton-selection.md<br/>type 匹配 → base → 派生")]
  end

  subgraph HBS["skills/writing-*/*.hbs（手写固定段）"]
    H1["frontmatter<br/>name / description"]
    H2["触发与边界"]
    H3["通用写作规则<br/>frontmatter 合法 · 引用可解析"]
    H4["道术：只放指针<br/>dao-shu.md"]
    H5["选骨架：一句判据 + 指针<br/>skeleton-selection.md"]
    H6["template 索引<br/>生成时扫描 assets"]
  end

  subgraph GEN["纯 script（AI 不参与）"]
    G1["skeleton-template<br/>resolveSkeleton 逐份展开"]
    G2["skill-builder<br/>渲染 hbs + 注入摘要 + 扫描索引"]
  end

  subgraph OUT["生成物（勿手改）"]
    T[("skills/writing-*/assets/templates/carrier/*.md<br/>完整展开 + 首部差异行")]
    S[("skills/writing-*/SKILL.md")]
  end

  subgraph USE["使用（AI 参与）"]
    D["读 SKILL.md → 按索引打开 template<br/>写草稿：句子表，一行一事"]
    C["conventions：术六步 + 道验 + 回填"]
    M[("模型 JSON → output/agents · rules")]
  end

  SK --> G1
  G1 --> T
  T --> H6
  DS -->|只放指针，不复制| H4
  SS -->|一句判据 + 指针| H5
  H1 --> G2
  H2 --> G2
  H3 --> G2
  H4 --> G2
  H5 --> G2
  H6 --> G2
  G2 --> S
  S -.->|链接，不内嵌| T
  S --> D
  D --> C
  C --> M
  SK -.->|骨架变更| G1
  DS -.->|道术变更| G2
  SS -.->|选骨架判据变更| G2
```

产物都是生成物（勿手改）；骨架变 → 重跑 G1 → 重跑 G2。详见 [PRD v2 §3.10](../../prd/20261210165928-operator-lego-foundation-v2/index.md)。

## Mermaid 版（泳道完整视图）

```mermaid
flowchart TB
  subgraph HUMAN["人"]
    H1["需求 PRD / 一句话"]
    H2["裁定（原文 text + top3）"]
  end

  subgraph XM["x-modeling · agent-modeling / rule-modeling"]
    X1["1 定 carrier<br/>agent / rule / skill（暂无）"]
    X2["2 起草稿"]
    X3["3 选骨架"]
  end

  subgraph LEGO["乐高地基 · 两半，缺一不可"]
    subgraph HA["半 A · 方法 · modeling-conventions（skills/）"]
      M1["4 按术拆解 + 道验"]
      M2{"合道？"}
      M3["拆不动 → 读道三问"]
      M4["5 选算子 + 组合 + 回填 → 模型 JSON"]
    end
    subgraph HB["半 B · 判据 · check-operator-system（scripts，不属该 skill）"]
      J2{"13 门<br/>注册表 6 · 归属 2 · 文本 3 · 台账 1 · 骨架 10"}
    end
  end

  subgraph OTHER["外围判据 · 不属两半"]
    O1["四码 · check-semantic-types"]
    O2["散文禁键 · check-model-prose"]
    O3["契约 · 槽 · 单源 · 归属 · 词表"]
  end

  subgraph DATA["data"]
    D1[("骨架 JSON")]
    D2[("模型 JSON")]
    D4[("testcase.json<br/>rule 输入件")]
    D3[("基线 _baseline.json<br/>登记 rules.json")]
  end

  subgraph DG["docgen"]
    G0["6a generate 写盘"]
    G1["6b gate 只读比对<br/>渲染 vs 盘上 + BaselineDrift"]
    G3["7 产物 output/agents · output/rules"]
  end

  H1 --> X1 --> X2 --> X3
  D1 --> X3
  X3 -->|草稿 + 骨架| M1
  M1 --> M2
  M2 -->|合道| M4
  M2 -.->|不合道，回拆| M1
  M1 -.->|不知道怎么拆| M3
  M3 -.->|懂了| M1
  M2 -.->|满 3 次| H2
  M3 -.->|满 3 次| H2
  H2 --> H1
  M4 -->|调用，不改其归属| J2
  M4 --> O1
  M4 --> O2
  M4 --> O3
  J2 -.->|红：骨架码| X3
  J2 -.->|红：算子码| M4
  J2 -->|绿| D2
  O1 -->|绿| D2
  O2 -->|绿| D2
  O3 -->|绿| D2
  D2 --> G0
  G0 --> G3
  G3 --> G1
  G3 -->|登记 rules.json| D3
  G1 -->|无漂移| D3
  D3 -->|基线回读| G1
  D4 -.->|testcase 输入| D3
  G1 -.->|漂移| M4
```

## 图注：不进主链的差异与治理项

| 项 | 一句话 | 锚 |
|---|---|---|
| rule 无 shared 层 | `6a load` 对 rule 的展开是空操作，不是跳过 | `src/docgen/infra/load.ts:100-114`、`src/docgen/models/agents/kind.ts:71-73` |
| 目录两态 | `entry.prefer=nested / fallback=flat`；当前数据 only nested | `src/docgen/models/rules/kind.ts:58`、`src/docgen/infra/load.ts:87-97` |
| 语义映射表 | 判据侧的第三份数据，门 10 判 | `scripts/common/checks/check-operator-system.mjs:18` |
| 改算子表 | 门 1–9、12 判 `OPERATORS`；新增句式走评审 | 同文件 `:30`、`:42`、`:49`、`:59`、`:74`、`:81`、`:89`、`:99`、`:110`、`:143` |
| 豁免 | 判据红后的第二出路：登记豁免 | `scripts/check-all.mjs:867` |
| 冷读 | 抽检 8 问，不阻断交付 | `docs/prd/20261210165928-operator-lego-foundation-v2/index.md:829` |
| 提交前总闸 | `npm run check:impact` | `skills/modeling-conventions/SKILL.md:26` |

## 为什么是两半

- **半 A（方法）**：`modeling-conventions` 负责「人话 → 可判槽」（解构）与「槽 → 产物」（拼装），活人在 `skills/`。
- **半 B（判据）**：`check-operator-system` 负责 13 门，活人在 `scripts/common/checks/`，**不属于该 skill**；skill 里只有复跑命令的引用。
- 两者合称「乐高地基」：改方法不动脚本，改判据不动技能。四码、散文禁键、契约等属外围判据，不算这两半。

## 维护约定

- mermaid 的单一源是 `docs/prd/20261210165928-operator-lego-foundation-v2/index.md` §3.18；本文件与它必须同改。
- 改完自检：`rg -c "^flowchart TB" docs/prd/20261210165928-operator-lego-foundation-v2/index.md docs/guide/flowchart/index.md` → 各 1（行首锚，避开锚文本自身）。
- SVG 为手绘坐标，改节点后须重算坐标并检查连线不穿框；检查项：节点不重叠、连线不穿文字、回流线走外侧。
