// B2（TC-009 / TC-010 / TC-019）：歧义从「碰巧对」变成「被证明对」，且字形不动。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { semOf } from '../../shared/sem.ts'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..')

test('TC-010 该节点被证明为 orList（choiceList.out = orList）', () => {
  const m = JSON.parse(readFileSync(join(REPO, 'data/docgen/models/agents/jsons/reviewer-audit/index.json'), 'utf8'))
  const listNode = m.seat.description.children[0].args.of
  assert.equal(listNode.op, 'choiceList')
  assert.equal(semOf(listNode.op)?.out, 'orList')
})

test('TC-019 产物原句字形未变：2 处', () => {
  const t = readFileSync(join(REPO, 'output/agents/reviewer-audit.md'), 'utf8')
  assert.equal(t.match(/过程标准核对、轮际对账或交付审计/g)?.length ?? 0, 2)
})

test('TC-009 负例可判：把 triggers 退回裸 path 形态后 AMBIGUOUS 面能抓到（判据在器内，本处只钉形态）', () => {
  const m = JSON.parse(readFileSync(join(REPO, 'data/docgen/models/agents/jsons/reviewer-audit/index.json'), 'utf8'))
  // 退回形态 = 把 of 换回 path（子节点身份消失）；此处只断言「当前不是裸 path」，负例由副本注入
  assert.equal(m.seat.description.children[0].args.path, undefined)
})
