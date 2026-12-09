import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'

const all = readFileSync(join(REPO, 'scripts', 'check-all.mjs'), 'utf8')
const impact = readFileSync(join(REPO, 'scripts', 'common', 'tools', 'check-impact.mjs'), 'utf8')

test('check-all 在入口调用写方并记测试段与子门', () => {
  assert.match(all, /startCheckRun\(\{ tier: skipTests \? 'sub' : 'L4'/)
  assert.match(all, /logGateRun\('tests'/)
  assert.match(all, /logGateRun\(label/)
})

test('SESSION_ALLOWED 放行 log', () => {
  assert.match(all, /new Set\(\[[^\]]*'log'[^\]]*\]\)/)
  // 'log' 只放行目录形态：散文件分支若也查加了 log 的集合，`.session/log` 是文件时账本 mkdir 会 ENOTDIR
  // 静默失效、⑤ 段却不报。这里钉住「目录用加 log 的清单，散文件仍用原清单」的形态。
  assert.match(all, /const SESSION_ALLOWED_DIRS = new Set\(\[\.\.\.SESSION_ALLOWED, 'log'\]\)[\s\S]*\} else if \(!SESSION_ALLOWED\.has\(name\)\) \{/)
})

test('check-impact 记入口、影响面与父标记', () => {
  assert.match(impact, /startCheckRun\(\{ tier: quick \? 'L2' : 'L3'/)
  assert.match(impact, /setRunMeta\(\{ changed/)
  assert.match(impact, /CHECK_LOG_PARENT: 'impact'/)
})

test('check-impact 不用文件数占 testsN，另开 affectedFilesN', () => {
  // testsN 的语义是用例数（下游拿它跟用例基线比）；受影响测试是文件数，混用会让比对恒红或恒绿
  assert.match(impact, /testsN: null/)
  assert.match(impact, /affectedFilesN: affected\.length/)
  assert.doesNotMatch(impact, /testsN: affected\.length/)
})

test('两个入口都在 startCheckRun 之后调 archive，且失败只告警', () => {
  // archive 已实现但没人调 = 分片永远不打包，90 天保留期只是一句话；接线还必须晚于 start（先记账再整理）
  for (const [label, src] of [['check-all', all], ['check-impact', impact]]) {
    assert.match(src, /import \{[^}]*\barchive\b[^}]*\} from ['"][^'"]*check-run-log\.mjs['"]/, label)
    assert.match(src, /try \{\n\s+archive\(\{ root/, `${label}：archive 要在 try 里`)
    assert.match(src, /catch \(e\) \{\n\s+console\.warn\(`\[账本\] 归档超期分片失败/, `${label}：失败只打一行警告`)
    assert.ok(src.indexOf('startCheckRun(') < src.indexOf('archive({'), `${label}：archive 要在 startCheckRun 之后`)
  }
})
