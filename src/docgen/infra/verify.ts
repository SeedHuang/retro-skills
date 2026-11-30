// infra/verify.mjs —— 类型 + baseline + checks 聚合（spec §4.4）
// type=null 短路；finding 只补缺省 file；不跑 kindChecks（由 gate 调）。
import { dataRoot, loadModel, loadShared, resolveEntry } from './load.ts'
import { detect, normalizeFindings } from './types.ts'
import { baselineCheck } from './baseline.ts'
import { publishedIds } from './artifacts.ts'

// ── 类型面：只描述 kind 声明与校验产物的形状（本模块不判领域语义），聚合顺序一字不动 ──
/** 校验产物：码 + 文案 + 落点（`file` 缺省由本模块按 `artifacts` 声明补） */
interface Finding { code: string; message: string; file?: string }

/** 模型视图：类型探测只读 `modelType`，其余键交给各类型自己的 `matches` */
interface ModelView {
  [key: string]: unknown
  modelType?: string | null
}

/** 校验上下文：领域校验体（`checks(ctx)` / `validate(M, ctx)`）只读这些键 */
interface VerifyContext {
  kind: KindDecl
  id: string
  dataDir: string
  modelPath: string
  model: Record<string, unknown>
  shared: Record<string, unknown>
  isPublished: boolean
}

/** 注册类型：名字 + 匹配；`validate` 给出领域内 finding（字符串或 {code,message}） */
interface RegisteredType {
  typeName: string
  matches: (model?: ModelView) => boolean
  validate?: (model: ModelView, ctx: VerifyContext) => (string | Finding)[] | null | undefined
}

/** kind 声明的最小面：infra 五个模块共用同一份形状 */
interface KindDecl {
  name: string
  dir: string
  repoRoot: string
  dataDir: string
  shared?: string | null
  layout: (type: string) => string[]
  artifacts: { dir: string; ext: string; register?: { file: string; key?: string } | null }
  entry?: { prefer?: string; fallback?: string }
  expand?: (own: Record<string, unknown>, shared: Record<string, unknown>) => Record<string, unknown>
  types?: RegisteredType[]
  checks?: ((ctx: VerifyContext) => (string | Finding)[] | null | undefined)[]
}

/** verify 结论：探测到的类型（null = 短路）+ 全部 finding */
interface VerifyResult { type: string | null; findings: Finding[] }

const withFile = (f: Finding, file: string): Finding => (f.file ? f : { ...f, file })

export function verifyModel(kind: KindDecl, id: string, opts: { skipBaseline?: boolean } = {}): VerifyResult {
  const file = `${kind.artifacts.dir}/${id}${kind.artifacts.ext}`
  let M: Record<string, unknown>
  try {
    M = loadModel(kind, id)
  } catch (e) {
    const err = e as Error & { code?: string }
    return { type: null, findings: [{ code: 'ModelVerify', message: `${id}: ${err.code || err.message}`, file }] }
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
  // skipBaseline：调用方要「只判模型语义」时跳过产物比对（`generate --check` 前置门用，产物比对由它自己做）
  if (!opts.skipBaseline) out.push(...baselineCheck(kind, id).map((f) => withFile(f, file)))
  for (const check of kind.checks ?? []) out.push(...normalizeFindings(check(ctx)).map((f) => withFile(f, file)))
  return { type, findings: out }
}

export function validateModel(kind: KindDecl, id: string): Finding[] {
  return verifyModel(kind, id).findings
}
