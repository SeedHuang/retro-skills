// agent kind 接入回归：18 席渲染逐字节、infra verify 零 findings、富报告键集合不变（Task 6 / TC-58–60）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { kind } from '../kind.mjs'
import { listSeats } from '../source.mjs'
import { renderText } from '../../../infra/render.mjs'
import { verifyModel } from '../../../infra/verify.mjs'
import { verify } from '../verify-models.mjs'

const REPO = join(import.meta.dirname, '..', '..', '..', '..', '..')

test('kind 渲染：18 席逐字节等于盘上卡', () => {
  for (const seat of listSeats()) {
    assert.equal(renderText(kind, seat), readFileSync(join(REPO, 'output', 'agents', `${seat}.md`), 'utf8'), `DIFF ${seat}`)
  }
})

test('infra verifyModel：18 席 0 findings（类型 + 基线 + checks 全接）', () => {
  for (const seat of listSeats()) {
    assert.deepEqual(verifyModel(kind, seat).findings, [], seat)
  }
})

test('富报告键集合不变（CLI / 测试取数面）', () => {
  const keys = Object.keys(verify('reviewer-audit')).sort()
  assert.deepEqual(keys, [
    'actionBad', 'actionConflict', 'boundaryBad', 'cardRuleLeak', 'errs', 'escalationTitleBad',
    'landingBad', 'modelFiles', 'modelType', 'must', 'name', 'never', 'outputTextHandwritten',
    'outputUnwritable', 'ownFail', 'pathBad', 'pathUndefined', 'permOrphan', 'permUnobservable',
    'policyDiff', 'policyFiles', 'pred', 'rec', 'skillBad', 'tier', 'tierBad', 'titleDrifts',
    'triggerBad', 'typeErr', 'unknownAction', 'writeScopeBad', 'writeTierBad',
  ].sort())
})
