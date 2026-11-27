import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import path, { join } from 'node:path'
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

// TC-023（正）：仓内实际取值 REPO 等于仓库根
test('REPO：仓内取到的值就是仓库根（含 package.json）', async () => {
  const { REPO } = await import('./repo-root.mjs')
  assert.equal(REPO, findRepoRoot(urlOf(import.meta.filename)))
  assert.ok(existsSync(join(REPO, 'package.json')))
  assert.equal(findRepoRoot(urlOf(join(REPO, 'scripts', 'common', 'lib', 'repo-root.mjs'))), REPO)
})

// TC-026（边界）：跨平台路径——空格目录、盘符、无 %20
test('REPO：绝对路径（含盘符）且不含 URL 编码 %20', async () => {
  const { REPO } = await import('./repo-root.mjs')
  assert.ok(path.isAbsolute(REPO))
  assert.doesNotMatch(REPO, /%20/)
  assert.equal(REPO.includes('file://'), false)
  // 盘符只在 Windows 成立（POSIX 下 REPO 以 '/' 开头）；TC-026 判据不含此项，故不写死
  if (process.platform === 'win32') assert.ok(/^[A-Za-z]:[\\/]/.test(REPO), 'Windows 盘符路径')
  const base = mk()
  try {
    const root = join(base, 'with space', 'repo')
    mkdirSync(join(root, 'scripts'), { recursive: true })
    writeFileSync(join(root, 'package.json'), '{}')
    const file = join(root, 'scripts', 'x.mjs')
    writeFileSync(file, '')
    assert.equal(findRepoRoot(urlOf(file)), root)
    assert.equal(findRepoRoot(urlOf(file)).includes('%20'), false)
  } finally { rmSync(base, { recursive: true, force: true }) }
})
