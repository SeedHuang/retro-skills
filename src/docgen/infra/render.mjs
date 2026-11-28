// infra/render.mjs —— 段装配 → Block[] → 文本（spec §4.3）
// 不补尾换行（D5）；段返回非数组直接 InvalidArgs，未知类型直接失败（不兜底）。
import { loadModel, loadShared } from './load.mjs'
import { detect } from './types.mjs'
import { renderBlocks } from '@seedhuang/retro-skills-utils/markdown'

function fail(code, message, exitCode) {
  const e = new Error(message ?? code)
  e.code = code
  e.exitCode = exitCode
  return e
}

export function renderModel(kind, id) {
  const M = loadModel(kind, id)
  const { type, findings } = detect(kind, M)
  if (type === null) throw fail(findings[0].code, findings[0].message, 1)

  const names = kind.layout(type)
  const shared = loadShared(kind)
  const h = kind.makeHelpers ? kind.makeHelpers(M, shared) : {}
  const blocks = []
  for (const name of names) {
    const section = kind.sections?.[name]
    if (!section) throw fail('MissingComponentData', `${kind.name}: layout 指向未注册段 ${name}`, 2)
    const out = section(M, shared, h)
    if (!Array.isArray(out)) throw fail('InvalidArgs', `${kind.name}: 段 ${name} 必须返回 Block[]`, 2)
    blocks.push(...out)
  }
  const text = renderBlocks(blocks)
  return { type, text, lines: text.split('\n').length }
}

export function renderText(kind, id) {
  return renderModel(kind, id).text
}
