// 扫描单源：枚举 / 读取 / 匹配
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { grepFiles, listJsonFiles, readTextFile, toPosix, walkFiles } from './scan.mjs'

test('walkFiles：只收 include 命中的文件，且不进入 skipDirs', () => {
  const root = mkdtempSync(join(tmpdir(), 'scan-walk-'))
  try {
    writeFileSync(join(root, 'a.md'), 'a')
    writeFileSync(join(root, 'b.js'), 'b')
    mkdirSync(join(root, 'tmp'))
    writeFileSync(join(root, 'tmp', 'inside.md'), 'x')
    mkdirSync(join(root, 'sub'))
    writeFileSync(join(root, 'sub', 'c.md'), 'c')

    const got = walkFiles(root, { include: /\.md$/ }).map((p) => toPosix(p.slice(root.length + 1))).sort()
    assert.deepEqual(got, ['a.md', 'sub/c.md'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('walkFiles：includePath 时按仓库相对路径匹配', () => {
  const root = mkdtempSync(join(tmpdir(), 'scan-path-'))
  try {
    mkdirSync(join(root, 'sub'))
    writeFileSync(join(root, 'top.md'), 't')
    writeFileSync(join(root, 'sub', 'a.md'), 'a')
    const got = walkFiles(root, { include: /^sub\/.*\.md$/, includePath: true }).map((p) => toPosix(p.slice(root.length + 1)))
    assert.deepEqual(got, ['sub/a.md'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('walkFiles：默认不跟随 symlink', () => {
  const root = mkdtempSync(join(tmpdir(), 'scan-symlink-'))
  try {
    writeFileSync(join(root, 'real.md'), 'real')
    try {
      symlinkSync(join(root, 'real.md'), join(root, 'link.md'))
    } catch {
      return // Windows 无权限时跳过该断言
    }
    const got = walkFiles(root, { include: /\.md$/ }).map((p) => toPosix(p.slice(root.length + 1))).sort()
    assert.deepEqual(got, ['real.md'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('walkFiles：maxDepth=0 只收根层文件', () => {
  const root = mkdtempSync(join(tmpdir(), 'scan-depth-'))
  try {
    writeFileSync(join(root, 'top.md'), 't')
    mkdirSync(join(root, 'sub'))
    writeFileSync(join(root, 'sub', 'deep.md'), 'd')
    const got = walkFiles(root, { include: /\.md$/, maxDepth: 0 }).map((p) => toPosix(p.slice(root.length + 1)))
    assert.deepEqual(got, ['top.md'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('walkFiles：skipDirPrefixes 跳过指定前缀目录', () => {
  const root = mkdtempSync(join(tmpdir(), 'scan-prefix-'))
  try {
    mkdirSync(join(root, 'legacy-old'))
    writeFileSync(join(root, 'legacy-old', 'x.json'), '{}')
    writeFileSync(join(root, 'keep.json'), '{}')
    const got = walkFiles(root, { include: /\.json$/, skipDirPrefixes: ['legacy-'] }).map((p) => toPosix(p.slice(root.length + 1)))
    assert.deepEqual(got, ['keep.json'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('listJsonFiles：递归取 JSON 且跳过 round.json', () => {
  const root = mkdtempSync(join(tmpdir(), 'scan-json-'))
  try {
    writeFileSync(join(root, 'x.json'), '{}')
    writeFileSync(join(root, 'round.json'), '{}')
    mkdirSync(join(root, 'sub'))
    writeFileSync(join(root, 'sub', 'y.json'), '{}')
    writeFileSync(join(root, 'sub', 'z.md'), 'z')

    const got = listJsonFiles(root).map((p) => toPosix(p.slice(root.length + 1))).sort()
    assert.deepEqual(got, ['sub/y.json', 'x.json'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('readTextFile：剥掉 UTF-8 BOM', () => {
  const root = mkdtempSync(join(tmpdir(), 'scan-bom-'))
  try {
    const p = join(root, 'bom.txt')
    writeFileSync(p, Buffer.from([0xef, 0xbb, 0xbf, 0x68, 0x69]))
    assert.equal(readTextFile(p), 'hi')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('grepFiles：返回行号与原文；regex / ignoreCase 生效', () => {
  const root = mkdtempSync(join(tmpdir(), 'scan-grep-'))
  try {
    const p = join(root, 'f.txt')
    writeFileSync(p, ['first', 'needle here', 'a123', 'Needle Up'].join('\n'))

    const plain = grepFiles([p], ['needle'])
    assert.equal(plain.length, 1)
    assert.equal(plain[0].line, 2)
    assert.equal(plain[0].text, 'needle here')

    const re = grepFiles([p], ['a\\d+'], { regex: true })
    assert.equal(re.length, 1)
    assert.equal(re[0].line, 3)

    const ci = grepFiles([p], ['needle'], { ignoreCase: true })
    assert.equal(ci.length, 2)
    assert.deepEqual(ci.map((h) => h.line), [2, 4])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
