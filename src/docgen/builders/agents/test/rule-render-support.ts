// 由 rule-render.test.ts 拆分出的共享声明（拆分目的：让顶层 test 块分到多个测试进程并行执行）。
// 语义与原文件逐字一致——本文件只把非 test 的顶层声明集中到这里，供各分片 import。
// rule 渲染物：与 agent 卡同一套「数据 → 渲染 → 逐字节」机制（阶段 2 收口）
// 判据：数据是唯一真源；手改正文 1 字节 → gate Mismatch exit 1；删文件 → DanglingBaselineEntry；
//      改数据不重生成 → 红；`generate --kind rule --name <名> --apply` 重生成后绿。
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

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', '..')
export const NAME = 'evidence-before-conclusion'
export const REL = `output/rules/${NAME}.md`

// 把副本当前内容固化为干净 git 基线：让清洁门只看见 mutate 注入的改动，
// 不受开发者本地未提交改动（如本改动自身）污染。
export const initCleanGit = (copy: string) => {
  const g = (...a: string[]) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...a], { cwd: copy, stdio: 'ignore' })
  g('init')
  g('add', '-A')
  g('commit', '-m', 'baseline', '--no-verify')
}
















