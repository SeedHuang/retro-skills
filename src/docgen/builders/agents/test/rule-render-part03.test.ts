// rule-render-part03.test.ts —— 从 rule-render.test.ts 拆分出的第 3/5 片（用例体逐字未改）。
// 拆分理由：同一文件内的用例串行执行，单文件 200s 卡住整个测试段；分片后由测试运行器并行调度。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, rmSync, appendFileSync, existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { coldRepo, runCli } from './support/card-fixtures.ts'
import { RENDERED_RULES, renderedRuleAssets } from '../components/renderedAssets.ts'
import { kind as ruleKind } from '../../../models/rules/kind.ts'
import { renderText } from '../../../infra/render.ts'
import { REPO, NAME, REL, initCleanGit } from './rule-render-support.ts'

test('批量 --kind rule 缺省写盘：有无关改动 → DirtyWorkTree exit 2 且不写盘', () => {
  coldRepo({
    mutate: (copy) => {
      initCleanGit(copy)
      const dataPath = join(copy, 'data', 'docgen', 'models', 'rules', 'jsons', NAME, 'index.json')
      const d = JSON.parse(readFileSync(dataPath, 'utf8'))
      d.title = '门禁拦截标题'
      writeFileSync(dataPath, JSON.stringify(d, null, 2) + '\n', 'utf8')
      appendFileSync(join(copy, 'README.md'), '\n无关改动\n')
    },
    args: ['generate', '--kind', 'rule'],
    verify: (copy, r) => {
      assert.equal(r.code, 2, r.out)
      assert.match(r.out, /DirtyWorkTree/)
      assert.doesNotMatch(readFileSync(join(copy, REL), 'utf8'), /门禁拦截标题/)
    },
  })
})
