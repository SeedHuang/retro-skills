// rule kind 契约声明（spec §3.1 / 附录 A）：M1 读 flat（dataDir='.'），M3 迁 nested。
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { RuleModel } from './types/index.mjs'
import { judge } from './types/schema.mjs'
import { renderBody } from './render/body.mjs'
import { checks, kindChecks } from './verify/checks.mjs'

const dir = dirname(fileURLToPath(import.meta.url))
const sha = (b) => createHash('sha256').update(b).digest('hex').toUpperCase()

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
    snapshot: ({ model, modelPath, testcase, testcasePath, render }) => {
      const cases = testcase?.cases ?? []
      const got = cases.map((c) => judge(model, c.input))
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
