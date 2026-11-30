// 值形态单源：判断一个字符串值是不是「整句」。两个调用面判据不同，但都只在本文件实现：
// - `isProseValue`：label / clause 主语这类短名词位，出现句末标点或长情态句即算整句；
// - `isProseSentence`：模型任意字符串值的整句扫描（check-model-values），要求句末标点 + 谓语/情态词，
//   避免把 gloss 正文里的「；」分句误判成整句。
const SENTENCE_RE = /[。！？；]/
const MODAL_RE = /必须|不得|应当|可以|如果|除非|并且|或者|因为|所以/

/** 含句末标点，或含逻辑/情态词且是长句或带逗号 → 判为整句 */
export function isProseValue(value: string): boolean {
  const s = value.trim()
  if (s === '') return false
  if (SENTENCE_RE.test(s)) return true
  return MODAL_RE.test(s) && (s.includes('，') || s.length > 20)
}

const VALUE_SENTENCE_RE = /[。！？]/
const VALUE_PREDICATE_RE = /不算|只许|除非|已满足|已查到|任一|全部满足|必须|不得|应当|可以|如果|需要|要求|禁止|不合格|符合/

/** 值扫描用：句末标点 + 谓语/情态词才算整句（只有一个句末标点的短语不算） */
export function isProseSentence(value: string): boolean {
  return VALUE_SENTENCE_RE.test(value) && VALUE_PREDICATE_RE.test(value)
}
