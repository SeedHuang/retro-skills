// check-machine-paths 测试：命中盘符路径 / 不误报 URL / v1 留档与 legacy 目录不查
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { findMachinePaths, collectScanFiles } from './check-machine-paths.mjs'

function fixture(files) {
  const root = mkdtempSync(join(tmpdir(), 'machine-paths-'))
  for (const [rel, text] of Object.entries(files)) {
    const abs = join(root, rel)
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, text, 'utf8')
  }
  return root
}

test('命中盘符路径（含 JSON 双反斜杠与 file:/// 形式）', () => {
  const root = fixture({
    'data/docgen/models/rules/evals/common/answers.json': '{ "applicability": "仓库 d:\\\\Seed\\\\retro-skills 的 agents/" }\n',
    'output/rules/demo.md': '看 [文件](file:///D:/Seed/retro-skills/rules/demo.md)\n',
  })
  try {
    const findings = findMachinePaths(root)
    assert.equal(findings.length, 2)
    assert.deepEqual(findings.map((f) => f.file).sort(), ['data/docgen/models/rules/evals/common/answers.json', 'output/rules/demo.md'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('不误报 URL；v1 留档与 legacy 目录不扫', () => {
  const root = fixture({
    'data/docgen/models/rules/evals/common/answers.json': '{ "url": "https://example.com/a" }\n',
    'data/docgen/models/rules/evals/common/answers-v1.json': '{ "anchor": "d:\\\\Seed\\\\retro-skills\\\\rules" }\n',
    'data/docgen/models/rules/jsons/demo/eval/legacy-3-2/answers.json': '{ "anchor": "d:\\\\Seed\\\\retro-skills" }\n',
  })
  try {
    assert.deepEqual(findMachinePaths(root), [])
    assert.equal(collectScanFiles(root).length, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
