// dev-workflow 项目配置（spec `2026-11-27-retro-skills-layering-design.md` §4.5）。
// 作用：把「records 目录 / 角色名 / 阈值 / scope 配置 / 评审目录 / 历史前缀」从脚本里抽到 `.dev-workflow.json`，
// 使检查脚本在空项目里也能跑；本仓的配置就是仓库根同名文件。
//
// 纪律：只读文件、不读环境变量、不写盘；缺配置 = 用 DEFAULTS（与抽参前的写死值逐项相同）。
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { REPO } from '../../common/lib/repo-root.mjs'

export const CONFIG_NAME = '.dev-workflow.json'

// 与各脚本抽参前的常量逐项相同（改这里 = 改默认值，测试会拿它对照）
export const DEFAULTS = Object.freeze({
  recordsDir: 'docs/devworkflows',
  template: 'skills/dev-workflow/references/gate-record-template.md',
  roles: Object.freeze({
    '①': ['用户'], '②': ['审计'], '②→③': ['审计'], '③': ['审计'], '④': ['sdet'], '⑤': ['用户'],
  }),
  limits: Object.freeze({ fileBytes: 40 * 1024, row: 800, criteria: 300, evidence: 250, verdict: 120 }),
  planLimits: Object.freeze({ spec: 350, testcase: 80, rounds: 3 }),
  scope: Object.freeze({
    config: 'data/scope-sweep/keywords.json',
    baseline: 'data/scope-sweep/baseline.json',
  }),
  reviewDirs: Object.freeze(['.session/reviews', 'docs/superpowers/reviews']),
  historyPrefixes: Object.freeze([
    'docs/handoffs/', 'docs/superpowers/plans/', 'docs/superpowers/reviews/',
    'docs/superpowers/retro/', 'docs/after/', 'docs/research/',
  ]),
  checkCommand: 'npm run check',
  observableCommand: 'npx scs check observable --check',
})

export class ConfigError extends Error {}

// 数值型字段：用户手改 JSON 时最容易写成字符串或负数，而消费方都拿它们做 `length > limit` 比较——
// 类型不对不会抛错，只会让判据静默失效。这里在读取边界处一次性拦住。
const NUMERIC_KEYS = {
  limits: ['fileBytes', 'row', 'criteria', 'evidence', 'verdict'],
  planLimits: ['spec', 'testcase', 'rounds'],
}

function assertPositiveNumbers(section, merged) {
  for (const key of NUMERIC_KEYS[section]) {
    const v = merged[key]
    if (!Number.isFinite(v) || v <= 0) {
      throw new ConfigError(`配置非法：${section}.${key} 必须是正数，实得 ${JSON.stringify(v)}`)
    }
  }
}

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const merge = (base, over) => (isPlainObject(over) ? { ...base, ...over } : base)

/**
 * 读项目配置：显式 `--config` 优先，其次 `<root>/.dev-workflow.json`；都没有 → DEFAULTS。
 * @returns {{found: boolean, configPath: string, recordsDir: string, template: string, roles: object,
 *   limits: object, planLimits: object, scope: object, reviewDirs: string[], historyPrefixes: string[],
 *   checkCommand: string, observableCommand: string}}
 */
export function loadDevWorkflow({ root = REPO, configPath = null } = {}) {
  // 相对路径按项目根解析（与 `--root` 语义一致）；绝对路径原样用。
  const abs = configPath ? resolve(resolve(root), configPath) : join(resolve(root), CONFIG_NAME)
  const base = {
    found: false,
    configPath: abs,
    recordsDir: DEFAULTS.recordsDir,
    template: DEFAULTS.template,
    roles: { ...DEFAULTS.roles },
    limits: { ...DEFAULTS.limits },
    planLimits: { ...DEFAULTS.planLimits },
    scope: { ...DEFAULTS.scope },
    reviewDirs: [...DEFAULTS.reviewDirs],
    historyPrefixes: [...DEFAULTS.historyPrefixes],
    checkCommand: DEFAULTS.checkCommand,
    observableCommand: DEFAULTS.observableCommand,
  }
  if (!existsSync(abs)) return base
  let raw
  try {
    raw = JSON.parse(readFileSync(abs, 'utf8'))
  } catch (e) {
    throw new ConfigError(`配置不可解析：${abs}（${e.message}）`)
  }
  if (!isPlainObject(raw)) throw new ConfigError(`配置顶层必须是对象：${abs}`)
  const str = (k) => (typeof raw[k] === 'string' && raw[k] !== '' ? raw[k] : base[k])
  const out = {
    ...base,
    found: true,
    recordsDir: str('recordsDir'),
    template: str('template'),
    checkCommand: str('checkCommand'),
    observableCommand: str('observableCommand'),
    roles: merge(base.roles, raw.roles),
    limits: merge(base.limits, raw.limits),
    planLimits: merge(base.planLimits, raw.planLimits),
    scope: merge(base.scope, raw.scope),
    reviewDirs: Array.isArray(raw.reviewDirs) ? raw.reviewDirs : base.reviewDirs,
    historyPrefixes: Array.isArray(raw.historyPrefixes) ? raw.historyPrefixes : base.historyPrefixes,
  }
  assertPositiveNumbers('limits', out.limits)
  assertPositiveNumbers('planLimits', out.planLimits)
  return out
}
