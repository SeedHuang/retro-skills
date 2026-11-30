// 值形态单源：判断一个字符串值是不是「整句」。
// clause 校验与后续 check-model-values 都从这里取，避免两套散文检测器。

const SENTENCE_RE = /[。！？；]/
const MODAL_RE = /必须|不得|应当|可以|如果|除非|并且|或者|因为|所以/

/** 含句末标点，或含逻辑/情态词且是长句或带逗号 → 判为整句 */
export function isProseValue(value: string): boolean {
  const s = value.trim()
  if (s === '') return false
  if (SENTENCE_RE.test(s)) return true
  return MODAL_RE.test(s) && (s.includes('，') || s.length > 20)
}
