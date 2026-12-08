import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'

const CLI = join(import.meta.dirname, 'check-scripts-layout.mjs')
const mk = () => mkdtempSync(join(tmpdir(), 'layout-'))
const run = (root, ...args) => spawnSync(process.execPath, [CLI, '--root', root, ...args], { encoding: 'utf8' })
const write = (root, rel, text = '') => {
  const p = join(root, rel)
  mkdirSync(join(p, '..'), { recursive: true })
  writeFileSync(p, text)
}
const mkSkill = (root, name) => write(root, `skills/${name}/SKILL.md`)

test('干净仓 → ok', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    mkSkill(root, 'rule-eval')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/common/lib/scan.mjs')
    write(root, 'scripts/rule-eval/lib/x.mjs')
    const r = run(root)
    assert.equal(r.status, 0)
    assert.match(r.stdout.trim().split(/\r?\n/)[0], /^scripts-layout ok（\d+ 个文件）$/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('旧目录 → E_LEGACY', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/eval/x.mjs')
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_LEGACY/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('common → skill import → E_DEP_COMMON_TO_SKILL', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    mkSkill(root, 'rule-eval')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/common/checks/a.mjs', "import '../../rule-eval/lib/x.mjs'\n")
    write(root, 'scripts/rule-eval/lib/x.mjs')
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_DEP_COMMON_TO_SKILL/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('空扫描面 → E_EMPTY', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_EMPTY/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('未知一级目录 → E_OWNER', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/notaskill/x.mjs')
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_OWNER/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('common 越界功能组 → E_GROUP', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/common/eval/x.mjs')
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_GROUP/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('skill 越界功能组 → E_GROUP', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    mkSkill(root, 'rule-eval')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/rule-eval/tools/x.mjs')
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_GROUP/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('根层多文件 → E_ROOT_FILE', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/x.mjs')
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_ROOT_FILE/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('文件名不合规 → E_NAME', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/common/lib/Bad_Name.mjs')
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_NAME/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('skill A → skill B import → E_DEP_SKILL_TO_SKILL', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    mkSkill(root, 'skill-inspector')
    mkSkill(root, 'rule-eval')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/skill-inspector/checks/a.mjs', "import '../../rule-eval/lib/x.mjs'\n")
    write(root, 'scripts/rule-eval/lib/x.mjs')
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_DEP_SKILL_TO_SKILL/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('HERE 推仓根 → E_ROOT_DERIVE', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/common/lib/deep.mjs', "const R = resolve(HERE, '..', '..')\n")
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_ROOT_DERIVE/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('import.meta.url 推仓根 → E_ROOT_DERIVE', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/common/lib/deep.mjs', "const R = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')\n")
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_ROOT_DERIVE/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('同名目录充当 .mjs → E_READ', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    write(root, 'scripts/check-all.mjs')
    mkdirSync(join(root, 'scripts/common/lib/broken.mjs'), { recursive: true })
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_READ/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('用法错 → usage 首行 + exit 2 + stderr 空', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    for (const args of [['--bogus'], ['--json', '--bogus']]) {
      const r = run(root, ...args)
      assert.equal(r.status, 2)
      assert.match(r.stdout.trim().split(/\r?\n/)[0], /^scripts-layout usage: /)
      assert.equal(r.stderr, '')
      assert.throws(() => JSON.parse(r.stdout))
    }
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--json 干净仓 → { ok:true, files:N, violations:[] }', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    mkSkill(root, 'rule-eval')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/common/lib/scan.mjs')
    write(root, 'scripts/rule-eval/lib/x.mjs')
    const r = run(root, '--json')
    assert.equal(r.status, 0)
    const j = JSON.parse(r.stdout)
    assert.equal(j.ok, true)
    assert.equal(j.files, 3)
    assert.deepEqual(j.violations, [])
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('正例：数据目录回溯不算根推导', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/common/lib/deep.mjs', "const p = resolve(understanding, '..', '..')\n")
    const r = run(root)
    assert.equal(r.status, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('正例：动态 import() 不参与依赖方向判定', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    mkSkill(root, 'rule-eval')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/common/checks/a.mjs', "const m = await import('../../rule-eval/lib/x.mjs')\n")
    write(root, 'scripts/rule-eval/lib/x.mjs')
    const r = run(root)
    assert.equal(r.status, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('正例：测试文件的跨层 import 不参与依赖方向判定', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    mkSkill(root, 'rule-eval')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/common/checks/a.test.mjs', "import '../../rule-eval/lib/x.mjs'\n")
    write(root, 'scripts/rule-eval/lib/x.mjs')
    const r = run(root)
    assert.equal(r.status, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('多行 import 的跨 owner 依赖同样命中 → E_DEP_SKILL_TO_SKILL', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    mkSkill(root, 'skill-inspector')
    mkSkill(root, 'rule-eval')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/skill-inspector/checks/a.mjs', "import {\n  x,\n  y,\n} from '../../rule-eval/lib/x.mjs'\n")
    write(root, 'scripts/rule-eval/lib/x.mjs')
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_DEP_SKILL_TO_SKILL/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('owner 根层散文件 → E_GROUP', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/common/loose.mjs')
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_GROUP/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
