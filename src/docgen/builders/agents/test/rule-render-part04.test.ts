// rule-render-part04.test.ts —— 从 rule-render.test.ts 拆分出的第 4/5 片（用例体逐字未改）。
// 拆分理由：同一文件内的用例串行执行，单文件 200s 卡住整个测试段；分片后由测试运行器并行调度。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync, rmSync, appendFileSync, existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { coldRepo, runCli } from './support/card-fixtures.ts'
import { RENDERED_RULES, renderedRuleAssets } from '../components/renderedAssets.ts'
import { kind as ruleKind } from '../../../models/rules/kind.ts'
import { renderText } from '../../../infra/render.ts'
import { REPO, NAME, REL, initCleanGit } from './rule-render-support.ts'

test('删 rendered rule → gate DanglingBaselineEntry exit 2', () => {
  coldRepo({
    mutate: (copy) => rmSync(join(copy, REL), { force: true }),
    verify: (copy, r) => {
      assert.equal(r.code, 2)
      assert.match(r.out, new RegExp(`DanglingBaselineEntry: .*${REL}`))
    },
  })
})

test('批量 --kind rule 缺省正式写盘（与 agent 同语义）', () => {
  coldRepo({
    mutate: (copy) => {
      const dataPath = join(copy, 'data', 'docgen', 'models', 'rules', 'jsons', NAME, 'index.json')
      const d = JSON.parse(readFileSync(dataPath, 'utf8'))
      d.title = '缺省写盘标题'
      writeFileSync(dataPath, JSON.stringify(d, null, 2) + '\n', 'utf8')
    },
    args: ['generate', '--kind', 'rule'],
    verify: (copy, r) => {
      assert.equal(r.code, 0, r.out)
      assert.match(r.out, /rendered rule 已写入：output\/rules\/evidence-before-conclusion\.md/)
      assert.match(readFileSync(join(copy, REL), 'utf8'), /缺省写盘标题/)
    },
  })
})

test('dormant rule --check：两处基准都缺 → DanglingBaselineEntry + exit 2', () => {
  // B4 后 rules.json 已发布全部 5 个 model id，仓里不再有现成的 dormant 件；
  // 故在副本内现造一个「有模型、未进 rules.json、无 golden」的 dormant 件（仍走 dormant 分支，覆盖面不缩）。
  const r = coldRepo({
    mutate: (c) => {
      const jsons = join(c, 'data', 'docgen', 'models', 'rules', 'jsons')
      mkdirSync(join(jsons, 'tmp-dormant'), { recursive: true })
      const d = JSON.parse(readFileSync(join(jsons, NAME, 'index.json'), 'utf8'))
      writeFileSync(join(jsons, 'tmp-dormant', 'index.json'), JSON.stringify({ ...d, id: 'tmp-dormant' }, null, 2) + '\n', 'utf8')
    },
    args: ['generate', '--kind', 'rule', '--name', 'tmp-dormant', '--check'],
  })
  assert.equal(r.code, 2)
  assert.match(r.out, /DanglingBaselineEntry: .*models\/rules\/golden\/tmp-dormant\.md/)
})

test('批量 --kind rule --check 只比对：数据改了但未重生成 → exit 1 且磁盘不变', () => {
  coldRepo({
    mutate: (copy) => {
      const dataPath = join(copy, 'data', 'docgen', 'models', 'rules', 'jsons', NAME, 'index.json')
      const d = JSON.parse(readFileSync(dataPath, 'utf8'))
      d.title = '只比对不写标题'
      writeFileSync(dataPath, JSON.stringify(d, null, 2) + '\n', 'utf8')
    },
    args: ['generate', '--kind', 'rule', '--check'],
    verify: (copy, r) => {
      assert.equal(r.code, 1, r.out)
      assert.match(r.out, /Mismatch: output\/rules\/evidence-before-conclusion\.md/)
      assert.doesNotMatch(readFileSync(join(copy, REL), 'utf8'), /只比对不写标题/)
    },
  })
})
