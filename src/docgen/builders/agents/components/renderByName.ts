// renderByName —— 单席渲染入口（P5：数据源 = `data/docgen/models/agents/jsons/<seat>/index.json`）。
// 旧 `agentData` / `cardPipeline` / `triggerTable` 分支已随 P5 退场；本文件只做名字断言 + 委派模型渲染。
import { renderSeatText, isSeat, validateSeatModel } from '../../../models/agents/source.ts'
import { exitCodeFor } from './exitCodes.ts'

// ── 类型面：错误体只描述本文件写入的键；抛出与退出码口径一字不动 ──
/** 带码错误：`code` / `exitCode` 由本文件给定，`fields` 其余键原样带上 */
interface CodedError extends Error { code?: string; exitCode?: number }
/** 错误附加字段（`message` 覆盖 Error 文案，其余键原样挂到错误上） */
interface FailFields { message?: string; name?: string; reason?: string }

function fail(code: string, fields: FailFields = {}): never {
  const e = new Error(fields.message ?? code) as CodedError
  e.code = code
  Object.assign(e, fields)
  e.exitCode = exitCodeFor(code)
  throw e
}

export function renderByName(name: string) {
  if (!isSeat(name)) fail('MissingComponentData', { name, reason: '模型目录无此席（jsons/<seat>/index.json）' })
  const v = validateSeatModel(name)
  if (!v.ok) fail('UnverifiableOutput', { name, message: `${name}: 模型校验失败 ${v.issues[0]}` })
  return renderSeatText(name)
}
