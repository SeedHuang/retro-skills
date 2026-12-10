// rule-render.test.ts —— 从 rule-render.test.ts 拆分出的第 1/5 片（用例体逐字未改）。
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

test('改数据不重生成 → 红；generate --apply 重生成后绿', () => {
  coldRepo({
    mutate: (copy) => {
      const dataPath = join(copy, 'data', 'docgen', 'models', 'rules', 'jsons', NAME, 'index.json')
      const d = JSON.parse(readFileSync(dataPath, 'utf8'))
      d.title = '改过的标题'
      writeFileSync(dataPath, JSON.stringify(d, null, 2) + '\n', 'utf8')
    },
    verify: (copy, r) => {
      assert.equal(r.code, 1, '改数据不重生成必须红')
      assert.match(r.out, /Mismatch/)
      const w = runCli(['generate', '--kind', 'rule', '--name', NAME, '--apply'], copy)
      assert.equal(w.code, 0, w.out)
      // 数据变了 → 投影与模型基线都需重建（M1 起基线含原文哈希与投影哈希）
      const b = runCli(['baseline', '--kind', 'rule', '--name', NAME, '--write'], copy)
      assert.equal(b.code, 0, b.out)
      const g = runCli(['gate'], copy)
      assert.equal(g.code, 0, g.out)
    },
  })
})

test('批量 --kind rule --check：真正逐份比对（截名回归）', () => {
  coldRepo({
    mutate: (c) => appendFileSync(join(c, REL), '手改一行\n'),
    args: ['generate', '--kind', 'rule', '--check'],
    verify: (c, r) => {
      assert.equal(r.code, 1, r.out)
      assert.match(r.out, /Mismatch: output\/rules\/evidence-before-conclusion\.md/)
    },
  })
})

test('dormant rule --check：手改 golden 投影 → stderr Mismatch + exit 1', () => {
  // 同 part04：B4 后无现成 dormant 件，在副本内现造「模型 + 与渲染逐字节相等的 golden」，再手改 golden。
  const r = coldRepo({
    mutate: (c) => {
      const rules = join(c, 'data', 'docgen', 'models', 'rules')
      mkdirSync(join(rules, 'jsons', 'tmp-dormant'), { recursive: true })
      const d = JSON.parse(readFileSync(join(rules, 'jsons', NAME, 'index.json'), 'utf8'))
      writeFileSync(join(rules, 'jsons', 'tmp-dormant', 'index.json'), JSON.stringify({ ...d, id: 'tmp-dormant' }, null, 2) + '\n', 'utf8')
      // 渲染文本与 `id` 无关：同模型体换 id 后仍与 NAME 的产物逐字节相等，直接拿来当 golden 基准
      // golden/ 可能为空目录（规则删减后不存在于 cold 仓），先建目录再写
      mkdirSync(join(rules, 'golden'), { recursive: true })
      writeFileSync(join(rules, 'golden', 'tmp-dormant.md'), readFileSync(join(c, REL), 'utf8'), 'utf8')
      appendFileSync(join(rules, 'golden', 'tmp-dormant.md'), '手改一行\n')
    },
    args: ['generate', '--kind', 'rule', '--name', 'tmp-dormant', '--check'],
  })
  assert.equal(r.code, 1)
  assert.match(r.out, /Mismatch: data\/docgen\/models\/rules\/golden\/tmp-dormant\.md/)
})

test('渲染 rule 与磁盘逐字节相等，且非空白字符在 100–700 预算区', () => {
  const rendered = renderText(ruleKind, NAME)
  assert.equal(rendered, readFileSync(join(REPO, REL), 'utf8'), '渲染结果必须与磁盘逐字节相等')
  const n = rendered.replace(/\s/g, '').length
  assert.ok(n >= 100 && n <= 700, `非空白字符须在 100–700，实得 ${n}`)
})

test('注册表与渲染物清单一致（新增 rule 只加名字 + data）', () => {
  assert.deepEqual(renderedRuleAssets().map((a) => a.name), RENDERED_RULES)
  assert.equal(RENDERED_RULES.includes(NAME), true)
})
