// skill-manifest.mjs —— `skilldependencies/*.json` 依赖清单的解析与 schema 校验（本仓唯一实现）。
// 为什么不放 `@seedhuang/retro-skills-utils`：清单格式是本仓的领域数据（schemaVersion / skill / dependencies.skills|cli），
// 与 markdown、FS、diff 这类跨项目通用能力不同域；放公用库会让公用库依赖某个仓库的私有 schema。
// 与仓外 `agent-assets-sync/src/deps.mjs` 的同名函数是同一套字段规则的两份实现：那边是安装器，这边链不上（跨仓绝对路径不可移植），
// 改字段规则时须两侧同改（规则来源：aas spec §4.2）。
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

const SCHEMA_VERSION = 1

/**
 * 读并校验单个依赖清单。
 * 失败一律抛错（带清单路径），不做静默兜底：清单不合法应让调用方红。
 */
export function readSkillManifest(manifestPath) {
  let raw
  try {
    raw = JSON.parse(readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''))
  } catch (e) {
    throw new Error(`依赖清单解析失败：${manifestPath}（${e.message}）`)
  }
  if (raw.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`依赖清单 schemaVersion=${raw.schemaVersion} 不受支持（支持 ${SCHEMA_VERSION}）：${manifestPath}`)
  }
  if (typeof raw.skill !== 'string' || raw.skill === '') throw new Error(`依赖清单缺 skill 名：${manifestPath}`)
  const fileName = basename(manifestPath).replace(/\.json$/, '')
  if (raw.skill !== fileName) {
    throw new Error(`依赖清单 skill 名 ${raw.skill} 与文件名 ${fileName} 不一致：${manifestPath}`)
  }
  const deps = raw.dependencies ?? {}
  const skills = Array.isArray(deps.skills) ? deps.skills : []
  const cli = Array.isArray(deps.cli) ? deps.cli : []
  for (const d of skills) {
    if (!d || typeof d.name !== 'string' || d.name === '') throw new Error(`依赖清单 skills 条目缺 name：${manifestPath}`)
    if (d.source !== undefined && typeof d.source !== 'string') throw new Error(`依赖清单 skills[${d.name}].source 应为字符串：${manifestPath}`)
  }
  for (const c of cli) {
    if (!c || typeof c.name !== 'string' || c.name === '') throw new Error(`依赖清单 cli 条目缺 name：${manifestPath}`)
    if (c.versionSource !== 'npm') throw new Error(`依赖清单 cli[${c.name}].versionSource 只支持 npm：${manifestPath}`)
  }
  return { schemaVersion: SCHEMA_VERSION, skill: raw.skill, skills, cli }
}
