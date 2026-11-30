// 注册机清单（spec §3 家族表）：每个家族给一个 `entries()`，索引引擎只按此表聚合。
// 新增家族 = 在 FAMILIES 加一项；引擎与门禁零改动。
import { operatorEntries, type OperatorEntry } from './families/operator.ts'
import { modelEntries } from './families/model.ts'

/** 家族条目：跨家族共用 `{ id, family }` 两键，其余键各家族自定 */
export interface FamilyEntry {
  id: string
  family: string
  [key: string]: unknown
}

export interface Family {
  /** 家族名（与 `FAMILIES` 的键一致） */
  name: string
  /** 条目枚举：每次调用都从源表重算，不缓存 */
  entries: () => FamilyEntry[]
}

export const FAMILIES: Record<string, Family> = {
  operator: {
    name: 'operator',
    entries: () => operatorEntries() as unknown as FamilyEntry[],
  },
  model: {
    name: 'model',
    entries: () => modelEntries() as unknown as FamilyEntry[],
  },
}

/** 索引文档（`output/registry/index.json`）：只含家族与条目，无时间戳 / 无版本号（两次生成必须同字节） */
export interface RegistryIndex {
  families: Record<string, { entries: FamilyEntry[] }>
}

/** 从家族表生成索引文档（按家族名排序，条目顺序由各家族自行保证稳定） */
export function buildIndex(): RegistryIndex {
  const families: RegistryIndex['families'] = {}
  for (const name of Object.keys(FAMILIES).sort()) {
    families[name] = { entries: FAMILIES[name].entries() }
  }
  return { families }
}

export type { OperatorEntry }
