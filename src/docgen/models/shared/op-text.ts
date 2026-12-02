// 段内出句的唯一入口（X4）：legacy 段把句子交给算子渲染，attribution 才能记录 carrier。
// 与 `walk` 同一条渲染路径，不自建第二套；`renderCtx` 留空（语句算子只读 args）。
import { OPERATORS } from './operators.ts'
import { visit } from './walk.ts'

export function opText(op: string, args: Record<string, unknown>): string {
  return visit({ op, args } as never, {
    knownOp: (id) => !!OPERATORS[id],
    opSchema: (id) => OPERATORS[id]?.args,
    vocab: (_t, k) => k,
    renderCtx: {},
  }).text
}
