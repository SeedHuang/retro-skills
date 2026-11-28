// renderedAssets —— 「渲染物」注册表：agent 卡与 rule 正文共用同一套「数据 → 渲染 → 逐字节比对」
// M3 起 rule 侧统一走 infra + rule kind（nested 数据），本文件只保留调用面。
import { kind as ruleKind } from '../../../models/rules/kind.ts'
import { publishedIds, inventory, writeArtifact } from '../../../infra/artifacts.ts'
import { renderText } from '../../../infra/render.ts'

/** 登记了正文投影的 rule 名单（新增 = 在 rules.json 加 id，代码零改动） */
export const RENDERED_RULES = publishedIds(ruleKind)

/** rule 侧渲染物清单：[{ kind:'rule', name, path, bytes }] */
export function renderedRuleAssets() {
  return inventory(ruleKind).map((x) => ({ kind: 'rule', name: x.id, path: x.path, bytes: x.bytes }))
}

/** 显式落盘（只有 `generate --kind rule --name <名> --apply` 会调；gate 只比对不写） */
export function writeRenderedRule(name: string) {
  return writeArtifact(ruleKind, name, renderText(ruleKind, name))
}

export function renderRenderedRule(name: string) {
  return renderText(ruleKind, name)
}
