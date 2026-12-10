// rule-render-part02.test.ts —— 从 rule-render.test.ts 拆分出的第 2/5 片（用例体逐字未改）。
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

test('手改 rule 正文 1 字节 → gate Mismatch exit 1 并点名路径', () => {
  coldRepo({
    mutate: (copy) => {
      const p = join(copy, REL)
      writeFileSync(p, `${readFileSync(p, 'utf8')}手改一行\n`, 'utf8')
    },
    verify: (copy, r) => {
      assert.equal(r.code, 1)
      assert.match(r.out, new RegExp(`Mismatch: .*${NAME}\\.md`))
    },
  })
})

test('删投影后 generate --kind rule 能重建（写 = 创建/覆盖，目标可缺）', () => {
  coldRepo({
    mutate: (copy) => rmSync(join(copy, REL), { force: true }),
    args: ['generate', '--kind', 'rule'],
    verify: (copy, r) => {
      assert.equal(r.code, 0, r.out)
      assert.equal(existsSync(join(copy, REL)), true)
      assert.match(r.out, /rendered rule 已写入/)
    },
  })
})

test('批量 --kind rule --preview：写出正式投影的预览件', () => {
  coldRepo({
    args: ['generate', '--kind', 'rule', '--preview'],
    verify: (c, r) => {
      assert.equal(r.code, 0, r.out)
      assert.match(r.out, /preview: output\/rules\/evidence-before-conclusion\.md -> /)
      assert.equal(existsSync(join(c, 'tmp', 'preview', 'rules', 'evidence-before-conclusion.md')), true)
    },
  })
})

test('dormant rule --check：与 golden 投影逐字节一致 → exit 0', () => {
  const r = runCli(['generate', '--kind', 'rule', '--name', 'evidence-before-conclusion', '--check'])
  assert.equal(r.code, 0, r.out)
  assert.doesNotMatch(r.out, /Mismatch/)
})
