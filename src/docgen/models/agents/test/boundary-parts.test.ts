import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { boundaryParts, renderBoundary } from '../../../builders/agents/components/renderBoundary.ts'
import { modelWithShared, renderSeatText } from '../source.ts'
import { splitSections } from '../../../../../src/execution-matrix/check-agent.ts'

// 三段化（2026-11-13）：golden 逐字节 + 标记剥离 + 块级映射 + 负例
const GOLDEN = JSON.parse(readFileSync(new URL('./fixtures/boundary-baseline.json', import.meta.url), 'utf8'))
const policySeats = Object.keys(GOLDEN)

test('renderBoundary：逐席与冻结 golden 逐字节相同（6 席）', () => {
  assert.equal(policySeats.length, 6, 'golden 必须恰好覆盖 6 个 policy 席')
  for (const seat of policySeats) {
    assert.equal(renderBoundary(seat, modelWithShared(seat)), GOLDEN[seat], seat)
  }
})

test('renderBoundary 不含标记；boundaryParts 三段齐全且非空', () => {
  for (const seat of policySeats) {
    const M = modelWithShared(seat)
    const text = renderBoundary(seat, M)
    assert.ok(!text.includes('<!--part:'), `${seat}: renderBoundary 残留分段标记`)
    assert.ok(!text.includes('{{'), `${seat}: renderBoundary 残留未替换槽`)
    const parts = boundaryParts(seat, M)
    assert.deepEqual(Object.keys(parts), ['authority', 'ban', 'aftermath'], `${seat}: 段序必须固定`)
    for (const [name, body] of Object.entries(parts)) {
      assert.ok(body.trim() !== '', `${seat}: part:${name} 不得为空`)
    }
  }
})

test('块级映射：渲染后卡面按标题切节，权限/禁止事项与越界后处理各就各位', () => {
  const withSteps = policySeats.filter((seat) => (modelWithShared(seat).escalation?.steps?.length ?? 0) > 0)
  assert.equal(withSteps.length, 1, '当前模型应恰有 1 席带越界步骤')
  for (const seat of policySeats) {
    const M = modelWithShared(seat)
    const parts = boundaryParts(seat, M)
    const secs = splitSections(renderSeatText(seat))
    const at = (name: string) => secs.filter((s) => s.level === 2 && s.heading.trim() === name)
    const one = (name: string) => {
      assert.equal(at(name).length, 1, `${seat}: 「${name}」必须恰好 1 个`)
      return at(name)[0]
    }
    assert.equal(at('边界').length, 0, `${seat}: policy 卡不得保留「边界」节`)
    // T2：权限 / 禁止事项走节点树（不再等于 boundaryParts 的 authority / ban）
    assertPolicyCard(renderSeatText(seat), seat)
    const esc = one('越界处置')
    const steps = M.escalation?.steps?.length ?? 0
    for (let i = 0; i < steps; i += 1) assert.match(esc.lines[i], /^\d+\. /, `${seat}: 越界步骤 ${i + 1} 缺失`)
    assert.equal(esc.lines.slice(steps).join('\n').trim(), parts.aftermath, `${seat}: 越界处置后处理段不一致`)
  }
})

// 卡面结构断言（负例用同一判据直接判，不写盘）：T2 后判「树的四组 + 两条权限行」在位
function assertPolicyCard(text: string, seat: string) {
  const M = modelWithShared(seat)
  const parts = boundaryParts(seat, M)
  const secs = splitSections(text)
  const at = (name: string) => secs.filter((s) => s.level === 2 && s.heading.trim() === name)
  const one = (name: string) => {
    assert.equal(at(name).length, 1, `${seat}: 「${name}」必须恰好 1 个`)
    return at(name)[0]
  }
  assert.equal(at('边界').length, 0, `${seat}: policy 卡不得保留「边界」节`)
  const perm = one('权限')
  const permText = perm.lines.join('\n')
  // 权限：档位事实与平台限制各 1 处（加粗由 bold 布局给）+ 两条 bullet
  assert.equal((permText.match(/^\*\*档位事实\*\*/gm) ?? []).length, 1, `${seat}: 档位事实缺或多`)
  assert.equal((permText.match(/^\*\*平台无参数级授权，不假装白名单\*\*/gm) ?? []).length, 1, `${seat}: 平台限制句缺或多`)
  const permBullets = perm.lines.filter((l) => /^- /.test(l))
  assert.equal(permBullets.length, 2, `${seat}: 权限段必须恰 2 条 bullet`)
  assert.ok(permBullets[0].startsWith('- 写文件：'), `${seat}: 写文件行缺失`)
  assert.ok(permBullets[1].startsWith('- 跑命令：'), `${seat}: 跑命令行缺失`)

  // 禁止事项：四组标题各 1 处；写规则 5 条 / 禁止命令 2 条 / 默认拒绝 1 条
  const ban = one('禁止事项')
  const banText = ban.lines.join('\n')
  for (const head of ['**禁止写**', '**禁止命令**', '**命令默认拒绝**']) {
    assert.equal((banText.match(new RegExp(`^${head.replace(/[*]/g, '\\*')}$`, 'gm')) ?? []).length, 1, `${seat}: ${head} 缺或多`)
  }
  const group = (head: string) => {
    const start = ban.lines.indexOf(head)
    assert.ok(start >= 0, `${seat}: 缺 ${head}`)
    const out: string[] = []
    for (let i = start + 1; i < ban.lines.length; i += 1) {
      if (ban.lines[i].startsWith('**') || ban.lines[i].startsWith('## ')) break
      if (ban.lines[i].startsWith('- ')) out.push(ban.lines[i])
    }
    return out
  }
  assert.equal(group('**禁止写**').length, 5, `${seat}: 禁止写组必须 5 条`)
  assert.equal(group('**禁止命令**').length, 2, `${seat}: 禁止命令组必须 2 条`)
  assert.equal(group('**命令默认拒绝**').length, 1, `${seat}: 命令默认拒绝组必须 1 条`)

  const esc = one('越界处置')
  const steps = M.escalation?.steps?.length ?? 0
  for (let i = 0; i < steps; i += 1) assert.match(esc.lines[i], /^\d+\. /, `${seat}: 越界处置步骤缺失`)
  assert.equal(esc.lines.slice(steps).join('\n').trim(), parts.aftermath, `${seat}: 越界处置后处理段被改动`)
  const nonEmpty = perm.lines.map((l) => l.trim()).filter(Boolean)
  assert.equal(new Set(nonEmpty).size, nonEmpty.length, `${seat}: 权限段出现重复行`)
}

test('负例：policy 卡结构走样必须判红', () => {
  const seat = 'reviewer-audit'
  const base = renderSeatText(seat)
  assert.doesNotThrow(() => assertPolicyCard(base, seat), '基线卡必须判绿')

  const dropOneWriteRule = (text: string) => {
    const lines = text.split('\n')
    const i = lines.findIndex((l) => l.startsWith('- 不得写 `data/`'))
    assert.ok(i > 0)
    lines.splice(i, 1)
    return lines.join('\n')
  }
  const duplicateCommand = (text: string) => {
    const lines = text.split('\n')
    const i = lines.findIndex((l) => l.startsWith('- 跑命令：'))
    assert.ok(i > 0)
    lines.splice(i + 1, 0, '')
    lines.splice(i + 1, 0, lines[i])
    return lines.join('\n')
  }
  const moveBanLineToAuthority = (text: string) => {
    const lines = text.split('\n')
    const i = lines.findIndex((l) => l.startsWith('- 不得写 `progress.md`'))
    assert.ok(i > 0)
    const [moved] = lines.splice(i, 1)
    const perm = lines.indexOf('## 权限')
    const firstBullet = lines.findIndex((l: string, idx: number) => idx > perm && /^- /.test(l))
    assert.ok(perm >= 0 && firstBullet > perm)
    lines.splice(firstBullet, 0, moved)
    return lines.join('\n')
  }
  const keepBoundary = (text: string) => `${text}\n## 边界\n旧边界。\n`

  const cases = {
    '删一条禁止写': dropOneWriteRule,
    '重复一行命令': duplicateCommand,
    '禁止写首行挪到权限段': moveBanLineToAuthority,
    'policy 卡保留 ## 边界': keepBoundary,
  }
  for (const [name, mutate] of Object.entries(cases)) {
    assert.throws(() => assertPolicyCard(mutate(base), seat), `${name} 必须判红`)
  }
})
