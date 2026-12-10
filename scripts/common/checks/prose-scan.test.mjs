// prose-scan 七码扫描器单测（plan T0 Step 6）：负例优先，钉住「门恒绿 / 门恒红 / 漏检 / 误伤」四类失效。
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  FROZEN_TEXT_OPS, deriveTextOps, textOpsOrThrow, isProseValue,
  scanPolicyProse, scanNoCarrier, scanTreePassthrough, stripComments, scanSectionProse,
} from './prose-scan.mjs'
import { REPO } from '../lib/repo-root.mjs'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'

const runCli = (args) => {
  const r = spawnSync(process.execPath, ['scripts/common/checks/prose-scan.mjs', ...args], { cwd: REPO, encoding: 'utf8' })
  return { code: r.status, out: `${r.stdout}${r.stderr}` }
}

test('空目录 → 退出 1（判据失能，不得静默绿灯）', () => {
  const root = mkdtempSync(join(tmpdir(), 'prose-empty-'))
  try {
    const r = runCli(['--report', '--root', root])
    assert.equal(r.code, 1, r.out)
    assert.match(r.out, /判据失能|扫描 0/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--facts 缺顶层键 → 退出 2（整份替换，须给全 6 键）', () => {
  const root = mkdtempSync(join(tmpdir(), 'prose-facts-'))
  try {
    writeFileSync(join(root, 'facts.json'), JSON.stringify({ writeScopes: {}, seats: {} }))
    const r = runCli(['--report', '--root', root, '--facts', 'facts.json'])
    assert.equal(r.code, 2, r.out)
    assert.match(r.out, /缺顶层键/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--root 路径穿越 → 退出 2', () => {
  const r = runCli(['--report', '--root', join('..', '..')])
  assert.equal(r.code, 2, r.out)
  assert.match(r.out, /路径穿越/)
})

test('NO_CARRIER 只认 fallback === true（无 fallback 的排版句不判红）', () => {
  const table = {
    'output/agents/a.md': [
      { sentence: '兜底句', carriers: [{ op: 'layout:text', fallback: true }] },
      { sentence: '标题', carriers: [{ op: 'layout:text' }] },
      { sentence: '缺字段', carriers: [{ op: 'layout:text', fallback: undefined }] },
      { sentence: '混合', carriers: [{ op: 'layout:text', fallback: true }, { op: 'permissionWrite' }] },
    ],
  }
  const findings = scanNoCarrier(table)
  assert.equal(findings.length, 1)
  assert.equal(findings[0].sentence, '兜底句')
})

test('POLICY_PROSE 命中嵌套 forms（不只末键），并用完整路径报位置', () => {
  const facts = {
    boundaryRules: {
      write: { form: '除「权限」段所列落点外，任何写文件或重定向一律禁止。' },
      escalation: { forms: ['可复原（tracked）→ 复原命令由你给出、用户执行。'] },
    },
  }
  const findings = scanPolicyProse(facts)
  assert.equal(findings.length, 2)
  const details = findings.map((f) => f.detail).sort()
  assert.deepEqual(details, ['boundaryRules.escalation.forms.0', 'boundaryRules.write.form'])
})

test('commands.verbs 豁免、同组 purpose 仍扫（豁免按完整路径，不用子串）', () => {
  const facts = {
    commands: {
      groups: { 'repo.check': { purpose: '本仓提交前自检：跑 check 与只读脚本，不改盘', verbs: ['scs ledger numbers <评审目录>'] } },
      forbidden: {},
    },
  }
  const findings = scanPolicyProse(facts)
  assert.equal(findings.length, 1)
  assert.match(findings[0].detail, /purpose$/)
})

test('TEXT_OPS：派生 8 个 = 冻结清单；粗写法 10 个，差集 = {mustTiming, landingNote}', () => {
  const formal = deriveTextOps()
  assert.equal(formal.size, 8)
  assert.deepEqual([...formal].sort(), [...FROZEN_TEXT_OPS].sort())
  const coarse = Object.entries(OPERATORS)
    .filter(([, o]) => o?.args && 'text' in o.args).map(([id]) => id)
  const diff = coarse.filter((id) => !formal.has(id)).sort()
  assert.deepEqual(diff, ['landingNote', 'mustTiming'])
})

test('TEXT_OPS 空集 → 判据失能（抛错，不返回空集）', () => {
  assert.equal(deriveTextOps({}).size, 0)
  assert.throws(() => textOpsOrThrow({}), /PROSE_SCAN_EMPTY/)
})

test('树侧：TEXT_OPS 算子带 args.text 才命中，路径可定位', () => {
  const models = [{
    seat: 'x',
    model: { sections: { ban: { layout: 'para', children: [{ op: 'statementTextBan', args: { text: '禁写。' } }] } } },
  }]
  const r = scanTreePassthrough(models, deriveTextOps())
  assert.equal(r.findings.length, 1)
  assert.equal(r.findings[0].seat, 'x')
  assert.match(r.findings[0].detail, /sections\.ban\.children\[0\]\.args\.text:statementTextBan$/)
  assert.equal(r.nodes, 1)
})

test('stripComments：注释剥掉、字符串与模板串保留（行号不变）', () => {
  const src = "// 注释里的中文\nconst a = '保留中文'\n/* 块注释\n中文 */\nconst b = `模板中文`\n"
  const out = stripComments(src)
  assert.ok(!out.includes('注释里的中文'))
  assert.ok(!out.includes('中文 */'))
  assert.ok(out.includes("'保留中文'"))
  assert.ok(out.includes('`模板中文`'))
  assert.equal(out.split('\n').length, src.split('\n').length)
})

test('SECTION_PROSE：注释豁免、11 段内句面命中、段外不算', () => {
  const src = [
    'export const SECTION_OPS = {',
    '  duty: {',
    "    id: 'duty',",
    '    blocks: (M, shared, h) => {',
    '      // 注释里的中文不算',
    "      return [h2('职责：本席核对。'), raw(body)]",
    '    },',
    '  },',
    '  helper: {',
    '    blocks: () => {',
    "      return ['段外中文']",
    '    },',
    '  },',
    '}',
  ].join('\n')
  const findings = scanSectionProse(src)
  assert.equal(findings.length, 1)
  assert.equal(findings[0].sentence, '职责：本席核对。')
  assert.equal(findings[0].detail, 'section:duty:6')
  assert.equal(findings[0].level, 'red')
})

test('整句阈值：24 字绿 / 25 字红 / 含句号红 / 含反引号红', () => {
  assert.equal(isProseValue('一'.repeat(24)), false)
  assert.equal(isProseValue('一'.repeat(25)), true)
  assert.equal(isProseValue('短句。'), true)
  assert.equal(isProseValue('短标签'), false)
  assert.equal(isProseValue('看 `docs/x.md`'), true)
})

test('幂等：两次 --report 输出逐字节相同', () => {
  const a = runCli(['--report'])
  const b = runCli(['--report'])
  assert.equal(a.code, 0, a.out)
  assert.equal(a.out, b.out)
})

test('两入口四计数逐一相等（TC-015：独立 CLI vs check-expressiveness 合并入口）', () => {
  const standalone = runCli(['--report'])
  const merged = spawnSync(process.execPath, ['scripts/common/checks/check-expressiveness.mjs', '--report'], { cwd: REPO, encoding: 'utf8' })
  assert.equal(standalone.code, 0, standalone.out)
  assert.equal(merged.status, 0, `${merged.stdout}${merged.stderr}`)
  const four = ['POLICY_PROSE', 'TEXT_PASSTHROUGH', 'NO_CARRIER', 'DERIVABLE_FIELD']
  for (const key of four) {
    const re = new RegExp(`${key}=(\\d+)`)
    assert.equal(re.exec(standalone.out)?.[1], re.exec(merged.stdout)?.[1], key)
  }
})
