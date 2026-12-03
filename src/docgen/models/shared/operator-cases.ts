// 冻结输入集读取与指纹校验（spec §8.3 判据 2）：供正交门判「等价声明有可复算证据」
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import type { InputRecord, OpArg, ValueBase } from './operators.ts'

/** 单例：被测值 + 算子参数 + 整份输入夹具（`fieldsEq` / `allExist` / `whenEq.then` 需要） */
export interface OpCase { value: ValueBase; args: OpArg; input?: InputRecord; expect: boolean }
export type CaseTable = Record<string, { fingerprint: string; cases: OpCase[] }>

export const fingerprintOf = (cases: OpCase[]) =>
  'sha256:' + createHash('sha256').update(JSON.stringify(cases)).digest('hex').slice(0, 16)

export function loadCases(root: string): CaseTable {
  return JSON.parse(readFileSync(join(root, 'data', 'docgen', 'registry', 'operator-cases.json'), 'utf8'))
}

/** 校验：cases 存在、指纹一致；返回 `BAD_ARG:<op>.cases` */
export function verifyCases(table: CaseTable, id: string): string[] {
  const e = table[id]
  if (!e) return [`BAD_ARG:${id}.cases`]
  return e.fingerprint === fingerprintOf(e.cases) ? [] : [`BAD_ARG:${id}.cases`]
}
