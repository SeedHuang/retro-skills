// infra/verify.mjs —— 类型 + baseline + checks 聚合（spec §4.4）
// type=null 短路；finding 只补缺省 file；不跑 kindChecks（由 gate 调）。
import { dataRoot, loadModel, loadShared, resolveEntry } from './load.mjs'
import { detect, normalizeFindings } from './types.mjs'
import { baselineCheck } from './baseline.mjs'
import { publishedIds } from './artifacts.mjs'

const withFile = (f, file) => (f.file ? f : { ...f, file })

export function verifyModel(kind, id) {
  const file = `${kind.artifacts.dir}/${id}${kind.artifacts.ext}`
  let M
  try {
    M = loadModel(kind, id)
  } catch (e) {
    return { type: null, findings: [{ code: 'ModelVerify', message: `${id}: ${e.code || e.message}`, file }] }
  }

  const { type, findings } = detect(kind, M)
  if (type === null) return { type: null, findings: findings.map((f) => withFile(f, file)) }

  const entry = resolveEntry(kind, id)
  const ctx = {
    kind,
    id,
    dataDir: dataRoot(kind),
    modelPath: entry.modelPath,
    model: M,
    shared: loadShared(kind),
    isPublished: publishedIds(kind).includes(id),
  }
  const out = findings.map((f) => withFile(f, file))

  const t = kind.types?.find((x) => x.typeName === type)
  if (t?.validate) out.push(...normalizeFindings(t.validate(M, ctx)).map((f) => withFile(f, file)))
  out.push(...baselineCheck(kind, id).map((f) => withFile(f, file)))
  for (const check of kind.checks ?? []) out.push(...normalizeFindings(check(ctx)).map((f) => withFile(f, file)))
  return { type, findings: out }
}

export function validateModel(kind, id) {
  return verifyModel(kind, id).findings
}
