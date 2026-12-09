// 外部输入登记门（观察期）：扫描面 / 比对口径 / 排除测试文件 / --strict 六种情形。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { diffInputs, formatLocations, scanSources } from './check-fingerprint-inputs.mjs'

const SCRIPT = join(import.meta.dirname, 'check-fingerprint-inputs.mjs')
// 测试自用的登记表：与仓内 data/fingerprint-inputs.json 解耦，仓内表增删不影响本文件的断言
const REGISTRY = { commands: ['git', 'node', 'scs'], envs: ['DOCGEN_CHECK_ACTIVE'] }

const mk = (files) => {
  const root = mkdtempSync(join(tmpdir(), 'fp-inputs-'))
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true })
    writeFileSync(join(root, rel), text)
  }
  return root
}

const withRoot = (files, fn) => {
  const root = mk(files)
  try {
    return fn(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

const unregistered = (root) => diffInputs({ scanned: scanSources({ root }).entries, registry: REGISTRY })

test('① 已登记的 spawnSync 命令不计入未登记', () => {
  withRoot({ 'scripts/a.mjs': "spawnSync('git', ['status'])\n" }, (root) => {
    const { unregisteredCount, groups } = unregistered(root)
    assert.equal(unregisteredCount, 0)
    assert.deepEqual(groups, [])
  })
})

test('② 未登记的 spawnSync 命令计入，类型 command，命令名取第一个空格前', () => {
  withRoot({ 'scripts/b.mjs': "spawnSync('rg', ['--hidden'])\nexecSync('rg --version')\n" }, (root) => {
    const { unregisteredCount, groups } = unregistered(root)
    assert.equal(unregisteredCount, 1)
    assert.equal(groups.length, 1)
    assert.equal(groups[0].type, 'command')
    assert.equal(groups[0].items[0].name, 'rg')
    assert.deepEqual(groups[0].items[0].locations, [
      { file: 'scripts/b.mjs', line: 1 },
      { file: 'scripts/b.mjs', line: 2 },
    ])
  })
})

test('③ 未登记的环境变量计入，类型 env（点号式与下标式都认）', () => {
  withRoot({ 'src/c.ts': "const a = process.env.FOO\nconst b = process.env['BAR']\n" }, (root) => {
    const { unregisteredCount, groups } = unregistered(root)
    assert.equal(unregisteredCount, 2)
    assert.equal(groups[0].type, 'env')
    assert.deepEqual(groups[0].items.map((i) => i.name), ['BAR', 'FOO'])
    assert.deepEqual(groups[0].items[1].locations, [{ file: 'src/c.ts', line: 1 }])
  })
})

test('④ 测试文件里的未登记命令不计入（*.test.mjs / *.test.ts 不算 check 的输入）', () => {
  withRoot({
    'scripts/d.test.mjs': "spawnSync('ripx', [])\n",
    'src/e.test.ts': 'const x = process.env.TEST_ONLY\n',
  }, (root) => {
    assert.deepEqual(scanSources({ root }).files, [])
    assert.equal(unregistered(root).unregisteredCount, 0)
  })
})

test('④b 路径任一段是 test 目录的文件不计入；名字只是含 test 的普通目录照计', () => {
  withRoot({
    'scripts/x/test/support/f.mjs': "spawnSync('ripx', [])\n",
    'src/x/test/support/f.ts': 'const x = process.env.TEST_ONLY\n',
    'src/contest/g.ts': "spawnSync('ripx', [])\n",
  }, (root) => {
    assert.deepEqual(scanSources({ root }).files, ['src/contest/g.ts'])
    const { unregisteredCount, groups } = unregistered(root)
    assert.equal(unregisteredCount, 1)
    assert.deepEqual(groups[0].items[0].locations, [{ file: 'src/contest/g.ts', line: 1 }])
  })
})

test('⑤ 全部已登记时输出含 ok，exit 0', () => {
  withRoot({
    'data/fingerprint-inputs.json': JSON.stringify(REGISTRY),
    'scripts/f.mjs': "spawnSync('git', ['status'])\nconst s = process.env.DOCGEN_CHECK_ACTIVE\n",
  }, (root) => {
    const r = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /\[fingerprint-inputs\] ok（外部输入均已登记）/)
  })
})

test('⑥ --strict + 未登记 → exit 1；不带 --strict 时同一样本 exit 0', () => {
  withRoot({
    'data/fingerprint-inputs.json': JSON.stringify(REGISTRY),
    'scripts/g.mjs': "spawnSync('ripx', [])\n",
  }, (root) => {
    const lenient = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' })
    assert.equal(lenient.status, 0, lenient.stderr)
    assert.match(lenient.stdout, /未登记的外部输入 1 项（观察期，不判红）/)
    assert.match(lenient.stdout, /command: ripx（scripts\/g\.mjs:1）/)

    const strict = spawnSync(process.execPath, [SCRIPT, '--root', root, '--strict'], { encoding: 'utf8' })
    assert.equal(strict.status, 1)
  })
})

test('⑦ 扫描文件为 0（扫描面失配）：观察期 exit 0，--strict 时 exit 1', () => {
  withRoot({ 'data/fingerprint-inputs.json': JSON.stringify(REGISTRY) }, (root) => {
    const lenient = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' })
    assert.equal(lenient.status, 0, lenient.stderr)
    assert.match(lenient.stdout, /跳过判定：扫描文件为 0/)
    assert.doesNotMatch(lenient.stdout, /ok（外部输入均已登记）/) // 「没扫到」不得被打成「已登记」

    const strict = spawnSync(process.execPath, [SCRIPT, '--root', root, '--strict'], { encoding: 'utf8' })
    assert.equal(strict.status, 1)
  })
})

test('每项最多列 5 处，超出写「等 M 处」', () => {
  const locations = Array.from({ length: 8 }, (_, i) => ({ file: 'scripts/x.mjs', line: i + 1 }))
  assert.equal(formatLocations(locations), 'scripts/x.mjs:1、scripts/x.mjs:2、scripts/x.mjs:3、scripts/x.mjs:4、scripts/x.mjs:5 等 8 处')
  assert.equal(formatLocations(locations.slice(0, 2)), 'scripts/x.mjs:1、scripts/x.mjs:2')
})
