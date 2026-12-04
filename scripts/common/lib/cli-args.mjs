// 严格旗标解析：只做「token → 键值」一层；错误对象由调用方 onError 产出，helper 原样抛出。
// 不判重复/互斥/必填：各命令的码值与文案是单源，留在调用方。
export function parseFlags(argv, spec, onError, { bool = [], equals = [] } = {}) {
  const out = {}
  const valueOf = (i, flag) => {
    const v = argv[i + 1]
    if (v === undefined || v === '' || v.startsWith('--')) throw onError(`${flag} 缺值`)
    return v
  }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    const eqFlag = equals.find((f) => a.startsWith(`${f}=`))
    if (eqFlag) {
      const key = spec[eqFlag]
      if (!key) throw onError(`未知参数：${a}`)
      out[key] = a.slice(eqFlag.length + 1)
      continue
    }
    const key = spec[a]
    if (!key) throw onError(`未知参数：${a}`)
    if (bool.includes(a)) {
      out[key] = true
      continue
    }
    out[key] = valueOf(i++, a)
  }
  return out
}
