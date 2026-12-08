// B1（TC-020…TC-023 / TC-057 / V-13a、V-13b）：归属四码各有独立负例，展示字段三处各一份。
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-attribution.mjs')
const FIX = join(REPO, 'scripts/common/checks/fixtures/attribution')
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })
const num = (out, code) => Number(new RegExp(`^${code} : (\\d+)$`, 'm').exec(out)[1])

function withFixture(name) {
  const dir = mkdtempSync(join(tmpdir(), `b1-attr-${name}-`))
  cpSync(join(REPO, 'data/docgen/models/agents/jsons/_shared.json'), join(dir, 'data/docgen/models/agents/jsons/_shared.json'))
  cpSync(join(FIX, name, 'model.json'), join(dir, 'data/docgen/models/agents/jsons/fixture-reviewer/index.json'))
  return dir
}

const cases = [
  ['struct', 'STRUCT_FIELD_IN_DATA'],
  ['form', 'FORM_IMPL_IN_DATA'],
  ['content', 'CONTENT_NOT_ID'],
  ['display-prefix', 'DISPLAY_UNMARKED'],
  ['display-category', 'DISPLAY_UNMARKED'],
  ['display-label', 'DISPLAY_UNMARKED'],
]

for (const [dirName, code] of cases) {
  test(`TC-020…TC-023 ${dirName} → ${code} 增 1`, () => {
    // 副本根只含 1 席（_shared.json + 夹具），计数是绝对值不是「真件基数 + 1」
    const dir = withFixture(dirName)
    try {
      const r = run(['--carrier', 'agent', '--root', dir])
      assert.equal(r.status, 1, r.stdout + r.stderr)
      assert.equal(num(r.stdout, code), 1)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
}

test('TC-020b good fixture 四码全 0（判别力对照）', () => {
  const dir = withFixture('good')
  try {
    const r = run(['--carrier', 'agent', '--report', '--root', dir])
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.match(r.stdout, /^STRUCT_FIELD_IN_DATA : 0$/m)
    // 目录名咬死成真实路径（agent → agents）：写成 \S+ 时假锚无法被任何断言抓住
    assert.match(r.stdout, /^scan_scope=data\/docgen\/models\/agents\/jsons\/\*\* seats_scanned=1$/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('V-13b `；` 的正则源豁免只对 `pattern` 生效', () => {
  // 判别力：不给豁免时第一条断言得 1（字符类里的 `；` 被当成形态实现）；
  // 若豁免放宽到所有键，第二条断言会得 0。两条一起钉住「只对正则源生效」。
  const dir = withFixture('good')
  const modelPath = join(dir, 'data/docgen/models/agents/jsons/fixture-reviewer/index.json')
  const write = (m) => writeFileSync(modelPath, JSON.stringify(m, null, 2) + '\n', 'utf8')
  try {
    const m = JSON.parse(readFileSync(modelPath, 'utf8'))
    // 正则在字符类里含 `；`（真件 evidence-before-conclusion 的同形写法）
    m.records.roundCheck.shape.push({ pattern: '^(命令[:：][^；]+；输出首行[:：]\\S+|[^\\s;；→（）]+:\\d+)$' })
    write(m)
    const a = run(['--carrier', 'agent', '--report', '--root', dir])
    assert.equal(num(a.stdout, 'FORM_IMPL_IN_DATA'), 0, a.stdout + a.stderr)

    // 同一字面落进形态槽（`joiner`）仍须计 1
    m.duty.action.joiner = '甲；乙'
    write(m)
    const b = run(['--carrier', 'agent', '--report', '--root', dir])
    assert.equal(num(b.stdout, 'FORM_IMPL_IN_DATA'), 1, b.stdout + b.stderr)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
