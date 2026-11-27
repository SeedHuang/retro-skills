import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { findRepoRoot } from './repo-root.mjs'

const mk = () => mkdtempSync(join(tmpdir(), 'repo-root-'))
const urlOf = (p) => pathToFileURL(p).href

test('findRepoRoot：任意深度都返回含 package.json 的目录', () => {
  const root = mk()
  try {
    writeFileSync(join(root, 'package.json'), '{}')
    const deep = join(root, 'scripts', 'common', 'lib')
    mkdirSync(deep, { recursive: true })
    const file = join(deep, 'x.mjs')
    writeFileSync(file, '')
    assert.equal(findRepoRoot(urlOf(file)), root)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('findRepoRoot：向上找不到 package.json → 抛错', () => {
  const root = mk()
  try {
    const file = join(root, 'a', 'b.mjs')
    mkdirSync(join(root, 'a'), { recursive: true })
    writeFileSync(file, '')
    assert.throws(() => findRepoRoot(urlOf(file)), /找不到仓库根/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('findRepoRoot：最近祖先优先，不跳到外层仓根', () => {
  const outer = mk()
  try {
    writeFileSync(join(outer, 'package.json'), '{}')
    const inner = join(outer, 'inner')
    mkdirSync(inner, { recursive: true })
    writeFileSync(join(inner, 'package.json'), '{}')
    const file = join(inner, 'x.mjs')
    writeFileSync(file, '')
    assert.equal(findRepoRoot(urlOf(file)), inner)
  } finally { rmSync(outer, { recursive: true, force: true }) }
})
