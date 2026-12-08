// B1（TC-020…TC-023 / TC-057 / V-13a、V-13b）：归属四码各有独立负例，展示字段三处各一份。
// T11 / 裁定 D：`FORM_IMPL_IN_DATA` 改为「登记残余基线 + delta 判」——真件 14 不红、新增一处必红。
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'
import { FORM_IMPL_BASELINE, formImplHits } from './check-attribution.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-attribution.mjs')
const FIX = join(REPO, 'scripts/common/checks/fixtures/attribution')
const AGENT_JSONS = join(REPO, 'data/docgen/models/agents/jsons')
const RULE_JSONS = join(REPO, 'data/docgen/models/rules/jsons')
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })
const num = (out, code) => Number(new RegExp(`^${code} : (\\d+)$`, 'm').exec(out)[1])

function withFixture(name) {
  const dir = mkdtempSync(join(tmpdir(), `b1-attr-${name}-`))
  cpSync(join(REPO, 'data/docgen/models/agents/jsons/_shared.json'), join(dir, 'data/docgen/models/agents/jsons/_shared.json'))
  cpSync(join(FIX, name, 'model.json'), join(dir, 'data/docgen/models/agents/jsons/fixture-reviewer/index.json'))
  return dir
}

const fixturePath = (dir) => join(dir, 'data/docgen/models/agents/jsons/fixture-reviewer/index.json')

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
    // 副本根只含 1 席（_shared.json + 夹具），计数是绝对值不是「真件基数 + 1」；
    // 副本根不享残余基线（基线只对 agent 真件生效），故注入 1 处必 exit 1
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

test('V-13a 真件：三码 0 + FORM_IMPL_IN_DATA 14 + FORM_IMPL_RESIDUAL : 14 → exit 0', () => {
  const r = run(['--carrier', 'agent'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  for (const code of ['STRUCT_FIELD_IN_DATA', 'CONTENT_NOT_ID', 'DISPLAY_UNMARKED']) {
    assert.equal(num(r.stdout, code), 0, r.stdout)
  }
  // 残余值不许隐身：实际 14 与基线 14 都摆在输出里
  assert.equal(num(r.stdout, 'FORM_IMPL_IN_DATA'), 14, r.stdout)
  assert.equal(num(r.stdout, 'FORM_IMPL_RESIDUAL'), 14, r.stdout)
  // 位置契约：残余行在四码行之后、scan_scope 之前
  const at = (s) => r.stdout.indexOf(s)
  assert.ok(at('DISPLAY_UNMARKED :') < at('FORM_IMPL_RESIDUAL :'), r.stdout)
  assert.ok(at('FORM_IMPL_RESIDUAL :') < at('scan_scope='), r.stdout)
})

test('V-13a 残余构成：objects 10 + joiner/lastJoiner 4 = 14，且无 props 子树命中', () => {
  // 只认总数会允许「修好 1 处再新增 1 处」（总数仍 14）的残余漂移，故按 key 分组钉住构成（评审 I3）
  const hits = formImplHits(REPO, 'agent')
  const byKey = {}
  for (const h of hits) byKey[h.key] = (byKey[h.key] ?? 0) + 1
  assert.equal(byKey.objects, 10, JSON.stringify(byKey))
  assert.equal((byKey.joiner ?? 0) + (byKey.lastJoiner ?? 0), 4, JSON.stringify(byKey))
  assert.equal(hits.length, 14, JSON.stringify(byKey))
  // 登记构成与基线常量同源：改基线而不同步改构成，这条会红
  assert.equal(hits.length, FORM_IMPL_BASELINE)
  // 布局节点 props 子树内的布局枚举不属残余（裁定 D）
  assert.deepEqual(hits.filter((h) => h.inLayoutProps), [])
})

test('TC-057b rule 载体不享残余基线：注入 1 处 → exit 1', () => {
  // rule 侧真件为 0，基线只在 agent 真件生效；否则 rule 凭空得到 14 的容忍度（评审 C1）
  const dir = mkdtempSync(join(tmpdir(), 'b1-attr-rule-'))
  const jsons = join(dir, 'data/docgen/models/rules/jsons')
  try {
    cpSync(RULE_JSONS, jsons, { recursive: true })
    const p = join(jsons, 'evidence-before-conclusion/index.json')
    const m = JSON.parse(readFileSync(p, 'utf8'))
    m.impl = `${m.impl}；x`
    writeFileSync(p, JSON.stringify(m, null, 2) + '\n', 'utf8')
    const r = run(['--carrier', 'rule', '--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.equal(num(r.stdout, 'FORM_IMPL_IN_DATA'), 1, r.stdout)
    assert.equal(num(r.stdout, 'FORM_IMPL_RESIDUAL'), 1, r.stdout)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-021d agent 子集根不享残余基线：注入 1 处 → exit 1', () => {
  // 单席子集根（_shared + 1 席真件）同样基线为 0；TC-020…TC-023 全走这种根（评审 I2）
  const dir = mkdtempSync(join(tmpdir(), 'b1-attr-subset-'))
  const jsons = join(dir, 'data/docgen/models/agents/jsons')
  try {
    cpSync(join(AGENT_JSONS, '_shared.json'), join(jsons, '_shared.json'))
    cpSync(join(AGENT_JSONS, 'reviewer-security'), join(jsons, 'reviewer-security'), { recursive: true })
    const p = join(jsons, 'reviewer-security/index.json')
    const m = JSON.parse(readFileSync(p, 'utf8'))
    m.duty.action.emit = ['判定；结论']
    writeFileSync(p, JSON.stringify(m, null, 2) + '\n', 'utf8')
    const r = run(['--carrier', 'agent', '--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.equal(num(r.stdout, 'FORM_IMPL_IN_DATA'), 1, r.stdout)
    assert.equal(num(r.stdout, 'FORM_IMPL_RESIDUAL'), 1, r.stdout)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-021c 整目录副本注入 1 处形态实现 → 15/15 → exit 1（基线只判增量）', () => {
  const dir = mkdtempSync(join(tmpdir(), 'b1-attr-residual-'))
  const jsons = join(dir, 'data/docgen/models/agents/jsons')
  try {
    cpSync(AGENT_JSONS, jsons, { recursive: true })
    const p = join(jsons, 'reviewer-qa/index.json')
    const m = JSON.parse(readFileSync(p, 'utf8'))
    // 新加 1 处 `；`（`emit` 是形态槽且该值原先不含分号，故净增 1）
    m.duty.action.emit = ['判定；结论']
    writeFileSync(p, JSON.stringify(m, null, 2) + '\n', 'utf8')
    const r = run(['--carrier', 'agent', '--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.equal(num(r.stdout, 'FORM_IMPL_IN_DATA'), 15, r.stdout)
    assert.equal(num(r.stdout, 'FORM_IMPL_RESIDUAL'), 15, r.stdout)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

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

test('T11 布局节点 props 子树内的布局枚举不计（section.props.gap）', () => {
  // 裁定 D：`gap` 是 `src/docgen/models/shared/layouts.ts:30` 里 section 布局已登记的枚举
  // （`blank`/`none`，缺省 blank → 删掉会改产物），属「布局怎么摆」的节点属性，不是内容数据里的
  // 形态实现。三段一起钉住「豁免只到 props 子树」：
  // a) `gap` 取 `none` / `space`（同为布局枚举整值）都不计，故为 0；
  // b) 同一字面落在非 props 的形态槽（`objects`）里仍计 1 —— 放宽只限位置，不限字面；
  // c) props 子树内标点（`；`）仍计 1 —— 只豁免布局枚举一档，其余三档照旧判。
  const dir = withFixture('good')
  const modelPath = fixturePath(dir)
  const write = (m) => writeFileSync(modelPath, JSON.stringify(m, null, 2) + '\n', 'utf8')
  try {
    const m = JSON.parse(readFileSync(modelPath, 'utf8'))
    m.sections = {
      checklist: { layout: 'section', props: { title: '核对项', gap: 'none' }, children: [] },
      never: { layout: 'section', props: { title: '不做什么', gap: 'space' }, children: [] },
    }
    write(m)
    const a = run(['--carrier', 'agent', '--report', '--root', dir])
    assert.equal(num(a.stdout, 'FORM_IMPL_IN_DATA'), 0, a.stdout + a.stderr)

    // 对照：字面搬出 props 子树即恢复计数（`、`/`或`/`{…}` 三档在 props 内也照旧——见下一条）
    m.duty.action.objects = ['none']
    write(m)
    const b = run(['--carrier', 'agent', '--report', '--root', dir])
    assert.equal(num(b.stdout, 'FORM_IMPL_IN_DATA'), 1, b.stdout + b.stderr)

    // props 子树内 `；` 仍算（标点一档未被豁免，避免把散文也放过）
    m.duty.action.objects = ['spec']
    m.sections.checklist.props.title = 'spec；plan'
    write(m)
    const c = run(['--carrier', 'agent', '--report', '--root', dir])
    assert.equal(num(c.stdout, 'FORM_IMPL_IN_DATA'), 1, c.stdout + c.stderr)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('V-13b `；` 的正则源豁免只对 `pattern` 生效', () => {
  // 判别力：不给豁免时第一条断言得 1（字符类里的 `；` 被当成形态实现）；
  // 若豁免放宽到所有键，第二条断言会得 0（`joiner` 里的 `；` 被一并放过）。两条一起钉住「只对正则源生效」。
  const dir = withFixture('good')
  const modelPath = fixturePath(dir)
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
