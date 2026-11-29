// skill-manifest.mjs 单测：字段规则的正反例（规则来源 = aas spec §4.2）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { readSkillManifest } from './skill-manifest.mjs'

/** 写一份清单到临时目录并返回路径；`name` 决定文件名（用来验「skill 名 = 文件名」） */
function manifest(name, body) {
  const dir = mkdtempSync(join(tmpdir(), 'skill-manifest-'))
  const p = join(dir, `${name}.json`)
  writeFileSync(p, typeof body === 'string' ? body : JSON.stringify(body), 'utf8')
  return { p, done: () => rmSync(dir, { recursive: true, force: true }) }
}

const ok = (over = {}) => ({ schemaVersion: 1, skill: 'demo', ...over })

test('合法清单：返回 schemaVersion / skill / skills / cli', () => {
  const f = manifest('demo', ok({ dependencies: { skills: [{ name: 'other' }], cli: [{ name: 'scs', versionSource: 'npm' }] } }))
  try {
    assert.deepEqual(readSkillManifest(f.p), { schemaVersion: 1, skill: 'demo', skills: [{ name: 'other' }], cli: [{ name: 'scs', versionSource: 'npm' }] })
  } finally { f.done() }
})

test('缺 dependencies → 两个数组都为空', () => {
  const f = manifest('demo', ok())
  try {
    const m = readSkillManifest(f.p)
    assert.deepEqual(m.skills, [])
    assert.deepEqual(m.cli, [])
  } finally { f.done() }
})

test('BOM 前缀可解析', () => {
  const f = manifest('demo', `\uFEFF${JSON.stringify(ok())}`)
  try { assert.equal(readSkillManifest(f.p).skill, 'demo') } finally { f.done() }
})

test('schemaVersion 不是 1 → 抛错', () => {
  const f = manifest('demo', ok({ schemaVersion: 2 }))
  try { assert.throws(() => readSkillManifest(f.p), /schemaVersion=2 不受支持/) } finally { f.done() }
})

test('skill 名与文件名不一致 → 抛错', () => {
  const f = manifest('demo', ok({ skill: 'other' }))
  try { assert.throws(() => readSkillManifest(f.p), /与文件名 demo 不一致/) } finally { f.done() }
})

test('skills 条目缺 name / source 非字符串 → 抛错', () => {
  const a = manifest('demo', ok({ dependencies: { skills: [{}] } }))
  const b = manifest('demo', ok({ dependencies: { skills: [{ name: 'x', source: 1 }] } }))
  try {
    assert.throws(() => readSkillManifest(a.p), /skills 条目缺 name/)
    assert.throws(() => readSkillManifest(b.p), /source 应为字符串/)
  } finally { a.done(); b.done() }
})

test('cli 条目缺 name / versionSource 非 npm → 抛错', () => {
  const a = manifest('demo', ok({ dependencies: { cli: [{}] } }))
  const b = manifest('demo', ok({ dependencies: { cli: [{ name: 'scs', versionSource: 'git' }] } }))
  try {
    assert.throws(() => readSkillManifest(a.p), /cli 条目缺 name/)
    assert.throws(() => readSkillManifest(b.p), /versionSource 只支持 npm/)
  } finally { a.done(); b.done() }
})

test('文件不存在 / JSON 坏 → 抛「依赖清单解析失败」', () => {
  const f = manifest('demo', '{ 坏 json')
  try {
    assert.throws(() => readSkillManifest(f.p), /依赖清单解析失败/)
    assert.throws(() => readSkillManifest(join(import.meta.dirname, 'no-such-manifest.json')), /依赖清单解析失败/)
  } finally { f.done() }
})
