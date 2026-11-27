#!/usr/bin/env node
// 规则改动一条链：渲染投影 → 重算叶子/矩阵 → 重渲染题面 → 更新基线。
import { execFileSync } from 'node:child_process'

export function runChain(run, rule) {
  run(['tools/docgen/builders/cli.mjs', 'generate', '--kind', 'rule', '--name', rule, '--apply'])
  run(['scripts/rule-questions.mjs', 'matrix', '--rule', rule])
  run(['scripts/rule-questions.mjs', 'prompt', '--rule', rule])
  run(['tools/docgen/builders/cli.mjs', 'baseline', '--kind', 'rule', '--all', '--write'])
}

export function main(argv = process.argv.slice(2)) {
  const rule = argv[0]
  if (!rule) {
    console.error('用法：npm run rules:apply -- <rule-id>')
    return 2
  }
  runChain((args) => execFileSync(process.execPath, args, { stdio: 'inherit' }), rule)
  console.log(`rules:apply ok：${rule}`)
  return 0
}

const isMain = (() => {
  try {
    return Boolean(process.argv[1]) && process.argv[1].endsWith('rules-apply.mjs')
  } catch {
    return false
  }
})()
if (isMain) process.exit(main())
