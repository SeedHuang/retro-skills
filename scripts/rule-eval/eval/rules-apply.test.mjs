// rules:apply 测试：四步顺序与「失败即停」，用注入的 run 避免触碰真实文件
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runChain } from './rules-apply.mjs'

test('runChain 按序执行四步', () => {
  const calls = []
  runChain((args) => calls.push(args.join(' ')), 'demo')
  assert.deepEqual(calls, [
    'tools/docgen/builders/cli.mjs generate --kind rule --name demo --apply',
    'scripts/rule-eval/eval/rule-questions.mjs matrix --rule demo',
    'scripts/rule-eval/eval/rule-questions.mjs prompt --rule demo',
    'tools/docgen/builders/cli.mjs baseline --kind rule --all --write',
  ])
})

test('runChain 第二步失败即停', () => {
  const calls = []
  const run = (args) => {
    calls.push(args[1])
    if (args[1] === 'matrix') throw new Error('boom')
  }
  assert.throws(() => runChain(run, 'demo'), /boom/)
  assert.deepEqual(calls, ['generate', 'matrix'])
})
