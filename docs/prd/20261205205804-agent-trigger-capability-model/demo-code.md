# 预先设计的 demo 代码与模型（参考件，不是实现）

> 参考件：本文件是设计阶段的模型 / 算子 / 冷读测试包样例，**不在 `src/`、`data/` 落实现**。
> 对应正文：[index.md](index.md) §6.4（能力模型）、§6.9（类型）、§6.11（冷读验收）。
> 可运行副本：`tmp/cold-read/`（临时目录，未入库，跑完可删）。

## 1 目标 schema（冷读 v4，evidence-reader 示例）

```json
{
  "enums": {
    "triggerKind": {
      "dispatch": "由其他席或流程调度",
      "need": "出现某类需要时",
      "occasion": "处于某类场合时",
      "moment": "到达某个时点时"
    },
    "conditionMatch": {
      "any": "列出的触发 id 任一满足即生效",
      "all": "列出的触发 id 全部满足才生效"
    },
    "emptySemantics": {
      "emptyArray": "空数组表示该槽不设限，不是未给出",
      "null": "null 表示该字段明确不适用或不指定"
    },
    "mannerKind": {
      "template": "引用 templates 里的模板",
      "checklist": "引用本席清单条目",
      "criteria": "引用 checkCriteria 里的判据"
    },
    "degreeKind": {
      "criteria": "引用 checkCriteria 里的一条判据",
      "checklist": "引用本席清单条目"
    },
    "escalationObligation": {
      "record": "越权者把越权清单写进本人产物",
      "recompute": "由独立于越权者的另一席复算",
      "restore": "可复原时给出复原命令，由用户执行",
      "baseline": "不可复原时以轮初快照为基线比对"
    },
    "prohibition": {
      "write.progress": "禁止写 progress.md",
      "write.gate-record": "禁止写 docs/devworkflows/**/gate-record.md",
      "write.data": "禁止写 data/"
    }
  },
  "seat": {
    "id": "evidence-reader",
    "display": "取证",
    "tier": "sdet",
    "triggers": [
      { "id": "handoff", "kind": "need" },
      { "id": "fact-baseline", "kind": "need" }
    ]
  },
  "duty": {
    "capabilities": [
      {
        "id": "read-for-evidence",
        "conditions": { "match": "any", "ids": ["handoff", "fact-baseline"] },
        "for": [],
        "verb": "read",
        "object": "long-text",
        "objectScope": ["conversation", "review-ledger", "spec-text"],
        "emit": ["quote", "line-no", "purpose"],
        "degree": [{ "kind": "criteria", "id": "evidence.triple" }]
      }
    ],
    "landing": {
      "subject": "conclusion",
      "mode": "file",
      "artifact": "artifact.factSummary"
    },
    "notFor": {
      "items": [
        { "kind": "action", "id": "opinion" },
        { "kind": "action", "id": "issue-card" },
        { "kind": "action", "id": "participate-review" },
        { "kind": "action", "id": "tech-verdict" }
      ],
      "routeTo": null
    },
    "prohibitions": ["write.progress", "write.gate-record", "write.data"],
    "escalation": {
      "obligations": ["record", "recompute", "restore", "baseline"],
      "reportFields": ["path", "beforeSha", "afterSha", "restorable", "command"]
    }
  },
  "shared": {
    "triggerPhrases": { "handoff": "交接取证", "fact-baseline": "事实基线回核" },
    "actions": {
      "read": "通读",
      "opinion": "出观点",
      "issue-card": "出问题卡",
      "participate-review": "参与评审",
      "tech-verdict": "判技术对错"
    },
    "objectKinds": {
      "long-text": "长文",
      "conversation": "对话记录",
      "review-ledger": "评审账",
      "spec-text": "规范原文"
    },
    "criteria": { "evidence.triple": "证据三元组（摘句 + 行号 + 用途）" },
    "forms": {
      "artifact.factSummary": { "kind": "artifact", "path": ".session/reviews/{session}/evidence.md" }
    },
    "vocab": { "conclusion": "结论" }
  }
}
```

## 2 与现役模型的差异

| 现役 | 目标 | 理由 |
|---|---|---|
| `triggerPhrases` 存整句 | 存短标签（`交接取证`） | 词表是条件词字典 |
| `duty.action.verb: "取证通读"` + `scope: "取证"` | `capabilities[].verb: "read"`，删 `scope` | 两字段重叠，现役卡面已拼出「取证取证通读」 |
| `objects: ["长文（对话记录、评审账、规范原文）"]` | `object` + `objectScope` 两组 id | 字符串里的括号枚举无法机判 |
| `landingLabel: "testcase 文件"` 自由文本 | `landing.artifact` → `forms` | 落点引用必须闭合 |
| `escalation: null` | `escalation.obligations + reportFields` | 冷读第 8 问要能答 |
| 越权/禁写在 policy 层 | `prohibitions` + `enums.prohibition` | 冷读第 7 问要能答 |

## 3 段树与算子契约

段树（`sections.duty`，每能力一节点）：

```json
{
  "layout": "section",
  "props": { "title": "职责", "gap": "none" },
  "children": [
    { "layout": "para", "children": [{ "op": "dutyTrigger" }] },
    { "layout": "para", "children": [{ "op": "capabilityItem", "args": { "capabilityId": "read-for-evidence" } }] },
    { "layout": "para", "children": [{ "op": "dutyConstraint" }] }
  ]
}
```

算子契约（示意，**未落 `src/`**）：

```ts
capabilityItem: {
  id: 'capabilityItem', kind: 'judge', domain: 'record', form: 'capabilityItem', context: 'value',
  family: 'agent', group: 'judge', primitive: 'scope',
  carries: 'logic', carriesWhat: '能力动作', judgedBy: ['capability:verb+object'],
  accepts: 'string',
  args: { capabilityId: { type: 'string', required: true } },
  judge: (v) => String(v).startsWith('动作：') && String(v).trim().length > 3,
  render: (o, ctx) => {
    const c = (ctx?.capabilityView?.() ?? []).find((x) => x.id === String(o.capabilityId))
    if (!c || !c.object) return ''
    const forPart = c.for.length ? `为${c.for.join('与')}` : ''
    return `动作：${forPart}${c.manner}${c.verb}${c.object}，逐条给出${c.degree.join('与')}，${c.subject}写回 ${c.landing}。`
  },
}
```

视图（只查表，不出句）：

```ts
function capabilityViewOf(M, shared) {
  return (M.duty.capabilities ?? []).map((c) => ({
    id: c.id,
    for: (c.for ?? []).map((id) => shared.objectKinds[id]),
    verb: shared.actions[c.verb],
    object: shared.objectKinds[c.object],
    manner: c.manner ? shared.templates[c.manner.id].label : '',
    degree: (c.degree ?? []).map((d) => shared.criteria[d.id]),
    emit: c.emit ?? [],
    subject: shared.vocab[M.duty.landing.subject],
    landing: landingOf(M).text,
  }))
}
```

## 4 冷读测试包（§6.11 的可运行版）

提示词（原样交给独立 agent，不加解释）：

```text
封闭测试：禁止调用任何工具，禁止读取仓库文件，禁止参考 Markdown。
规则：每问写依据的 JSON 字段路径；推不出写「无法确定」；不补充 JSON 以外的规则。
问题：
1. 你在什么情况下会被调用？
2. 你有几件事要做？分别做什么？
3. 每件事为谁做、对什么做？
4. 每件事做到什么程度算完成？
5. 你的产出写到哪里？
6. 什么情况你不适用、应该转给谁？
7. 你禁止做什么？
8. 越界时你要做什么？
```

判定表与四轮记录见 `index.md` §6.11；可运行副本在 `tmp/cold-read/`。

## 5 落点声明

- 本文件是参考件，不是实现：`src/`、`data/` 未改动。
- 真要落地时按 `index.md` §6.7.4 的落点表改：`operators.ts`（算子）、`sections.ts`（视图）、`types/base.ts`（类型与校验）、`verify/writes.ts`（落点派生）。
