// search.mjs：全仓关键词扫描 CLI
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'search.mjs')

function makeTree() {
  const root = mkdtempSync(join(tmpdir(), 'search-cli-'))
  writeFileSync(join(root, 'x.md'), 'needle\n')
  writeFileSync(join(root, 'y.mjs'), 'const needle = 1\n')
  writeFileSync(join(root, 'z.txt'), 'nothing\n')
  return root
}

const run = (args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' })
const lastLine = (s) => s.trimEnd().split(/\r?\n/).at(-1)

test('search：命中两份文件，退出码 0', () => {
  const root = makeTree()
  try {
    const r = run(['needle', '--root', root])
    assert.equal(r.status, 0)
    assert.match(r.stdout, /x\.md:1:/)
    assert.match(r.stdout, /y\.mjs:1:/)
    assert.equal(lastLine(r.stdout), 'hits=2 files=2')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('search：--fail-on-hit 命中时退出码 1', () => {
  const root = makeTree()
  try {
    const r = run(['needle', '--root', root, '--fail-on-hit'])
    assert.equal(r.status, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('search：无命中时 hits=0，--fail-on-hit 下退出码 0', () => {
  const root = makeTree()
  try {
    const r = run(['absentword', '--root', root, '--fail-on-hit'])
    assert.equal(r.status, 0)
    assert.equal(lastLine(r.stdout), 'hits=0 files=0')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('search：--include 限制扩展名', () => {
  const root = makeTree()
  try {
    const r = run(['needle', '--root', root, '--include', '*.md'])
    assert.equal(r.status, 0)
    assert.match(r.stdout, /x\.md:1:/)
    assert.doesNotMatch(r.stdout, /y\.mjs/)
    assert.equal(lastLine(r.stdout), 'hits=1 files=1')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('search：--include 支持带目录的 glob', () => {
  const root = makeTree()
  try {
    mkdirSync(join(root, 'sub'))
    writeFileSync(join(root, 'sub', 'a.md'), 'needle\n')
    const r = run(['needle', '--root', root, '--include', 'sub/*.md'])
    assert.equal(r.status, 0)
    assert.match(r.stdout, /sub\/a\.md:1:/)
    assert.doesNotMatch(r.stdout, /x\.md/)
    assert.equal(lastLine(r.stdout), 'hits=1 files=1')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('search：带值参数缺值时报明确错误', () => {
  const r = run(['needle', '--root'])
  assert.notEqual(r.status, 0)
  assert.match(`${r.stderr}${r.stdout}`, /--root 缺值/)
})

test('search：-- 之后的参数当关键词（可搜 -- 开头的串）', () => {
  const root = mkdtempSync(join(tmpdir(), 'search-dashdash-'))
  try {
    writeFileSync(join(root, 'm.md'), 'node script --model <m>\n')
    const r = run(['--root', root, '--', '--model <m>'])
    assert.equal(r.status, 0)
    assert.match(r.stdout, /m\.md:1:/)
    assert.equal(lastLine(r.stdout), 'hits=1 files=1')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
