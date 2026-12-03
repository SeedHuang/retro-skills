// 技能单一来源：复制判据 / 悬空指针 / 术语未登记
import test from 'node:test'
import assert from 'node:assert/strict'
import { scanSkills, parseArgs, checkAnchorTable, VOCAB_ANCHOR_CODES } from './check-skill-single-source.mjs'

test('悬空指针即红', () => {
  const r = scanSkills({ 'a/SKILL.md': '按 missing-skill 执行', 'b/SKILL.md': '同一段判据' })
  assert.ok(r.some((x) => x.startsWith('SKILL_POINTER:missing-skill')), `实得：${r.join('; ')}`)
})

test('指针指向已知技能不红', () => {
  const r = scanSkills({ 'a/SKILL.md': '按 b 执行：先读轴' })
  assert.ok(!r.some((x) => x.startsWith('SKILL_POINTER:')), `实得：${r.join('; ')}`)
})

test('跨文件复制同一段判据 → SKILL_COPY', () => {
  const block = [
    '判定时必须逐条核对证据锚点，缺锚点一律不算通过。',
    '数字取数命令必须给出可复跑的完整命令，不得只写结论。',
    '结论所断言的对象必须是名词短语，引用须同时含主体与关键值。',
  ].join('\n')
  const r = scanSkills({ 'a/SKILL.md': `# A\n${block}`, 'b/SKILL.md': `# B\n${block}` })
  assert.ok(r.some((x) => x.startsWith('SKILL_COPY:')), `实得：${r.join('; ')}`)
})

test('术语未登记（给了登记表才检查）', () => {
  const r = scanSkills({ 'a/SKILL.md': '这里用了「幽灵术语」' }, { terms: ['已登记'] })
  assert.ok(r.some((x) => x.startsWith('TERM_UNREGISTERED:幽灵术语')), `实得：${r.join('; ')}`)
  assert.deepEqual(scanSkills({ 'a/SKILL.md': '这里用了「已登记」' }, { terms: ['已登记'] }), [])
})

// P4 R4（spec §6.6 / TC-029）：值域术语无锚 → VOCAB_NO_ANCHOR；载体缺表 → missing-anchor-table
test('VOCAB_NO_ANCHOR：值域术语同行无 operators.ts 指针 → 红', () => {
  const r = scanSkills({ 'a/SKILL.md': '值域基类 ValueBase 未给锚点' })
  assert.ok(r.some((x) => x.startsWith('VOCAB_NO_ANCHOR:a/SKILL.md:1')), `实得：${r.join('; ')}`)
  assert.deepEqual(scanSkills({ 'a/SKILL.md': 'ValueBase 见 shared/operators.ts' }), [])
})

test('VOCAB_NO_ANCHOR：载体缺「值域契约」小节或 9 个码不齐 → missing-anchor-table', () => {
  assert.equal(checkAnchorTable({}).length, 1)
  assert.equal(checkAnchorTable({ 'x/references/model-contract.md': '## 值域契约\n' }).length, 1)
  const full = `## 值域契约\n${VOCAB_ANCHOR_CODES.join('\n')}`
  assert.deepEqual(checkAnchorTable({ 'x/references/model-contract.md': full }), [])
})

// M0：--root 注入；缺值即退出码 2
test('M0 参数：--root 解析与缺值拒绝', () => {
  assert.equal(parseArgs(['--root', 'tmp/copy']).root, 'tmp/copy')
  assert.equal(parseArgs([]).root.length > 0, true)
  assert.throws(() => parseArgs(['--root']), (e) => e.exitCode === 2)
})
