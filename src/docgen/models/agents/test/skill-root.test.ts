import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..', '..', '..', '..', '..')
// 共享库是 file: 依赖，副本仓也要能解析（render/policy 链会用到）
const copyLib = (dst: string): void => {
  const src = join(REPO, 'node_modules', '@seedhuang/retro-skills-utils')
  const to = join(dst, 'node_modules', '@seedhuang/retro-skills-utils')
  mkdirSync(to, { recursive: true })
  cpSync(join(src, 'package.json'), join(to, 'package.json'))
  cpSync(join(src, 'dist'), join(to, 'dist'), { recursive: true })
}

test('TC-030 仓外副本 → SKILLS_ROOT_UNRESOLVED（不伪装成 SKILL_MISSING）', () => {
  const dir = mkdtempSync(join(tmpdir(), 'am-outside-'))
  try {
    // 代码在 src/、模型数据在 data/docgen/（B2b-2），两处都拷，保证副本里的相对 import 与数据读取都能解析
    cpSync(join(REPO, 'src', 'docgen'), join(dir, 'src', 'docgen'), { recursive: true })
    cpSync(join(REPO, 'data', 'docgen', 'models', 'agents', 'jsons'), join(dir, 'data', 'docgen', 'models', 'agents', 'jsons'), { recursive: true })
    copyLib(dir)
    const env = { ...process.env }
    delete env.MODEL_SKILLS_ROOT
    const r = spawnSync(process.execPath, [join(dir, 'src', 'docgen', 'models', 'agents', 'verify-models.mjs'), 'reviewer-actuary'], { encoding: 'utf8', env })
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stderr, /SKILLS_ROOT_UNRESOLVED/)
    assert.doesNotMatch(r.stdout, /SKILL_MISSING/, '仓根缺失不得伪装成技能名配错')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
