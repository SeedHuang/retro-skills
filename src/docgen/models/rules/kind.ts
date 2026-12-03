// rule kind 契约声明（spec §3.1 / 附录 A）：M1 读 flat（dataDir='.'），M3 迁 nested。
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { RuleModel } from './types/index.ts'
import { judge, type Rule } from './types/schema.ts'
import { renderBody } from './render/body.ts'
import { checks, kindChecks } from './verify/checks.ts'
import type { InputRecord } from '../shared/operators.ts'

const dir = dirname(fileURLToPath(import.meta.url))

// ── 类型面：只描述基线快照钩子的入参（由 infra/baseline 组好传下来）──
/** testcase 用例视图：判定只读 `input` */
interface CaseView { input?: InputRecord }
/** 快照入参：与 `infra/baseline.ts` 的 `SnapshotContext` 同形 */
interface SnapshotContext {
  model: object
  modelPath: string
  testcase: { cases?: CaseView[] } | null
  testcasePath: string | null
  render: () => { type: string | null; text: string; lines: number }
}

const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex').toUpperCase()

export const kind = {
  name: 'rule',
  dir,
  repoRoot: resolve(dir, '../../../..'),
  // 代码在 src/、模型数据在 data/docgen/（B2b-2）
  dataDir: '../../../../data/docgen/models/rules/jsons',
  shared: null,
  types: [RuleModel],
  checks: [checks],
  kindChecks: [kindChecks],
  sections: { body: renderBody },
  layout: () => ['body'],
  baseline: {
    fields: ['rule', 'testcase', 'projection'],
    snapshot: ({ model, modelPath, testcase, testcasePath, render }: SnapshotContext) => {
      const cases: CaseView[] = testcase?.cases ?? []
      const got = cases.map((c) => judge(model as Rule, c.input!))
      return {
        rule: { sha256: sha(readFileSync(modelPath)) },
        testcase: {
          cases: cases.length,
          pass: got.filter((g) => g === 'pass').length,
          fail: got.filter((g) => g === 'fail').length,
          sha256: testcasePath ? sha(readFileSync(testcasePath)) : null,
        },
        projection: { sha256: sha(Buffer.from(render().text, 'utf8')) },
      }
    },
  },
  artifacts: { dir: 'output/rules', ext: '.md', register: { file: 'rules.json', key: 'rules', mode: 'read' } },
  entry: { prefer: 'nested', fallback: 'flat' },
}
