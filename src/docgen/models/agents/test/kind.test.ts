// agent kind 接入回归：18 席渲染逐字节、infra verify 零 findings、富报告键集合不变（Task 6 / TC-58–60）
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { kind } from '../kind.ts'
import { listSeats } from '../source.ts'
import { renderText } from '../../../infra/render.ts'
import { verifyModel } from '../../../infra/verify.ts'
import { verify } from '../verify-models.ts'

const REPO = join(import.meta.dirname, '..', '..', '..', '..', '..')

// infra `KindDecl` 的 `expand` 入参面比模型侧更宽（模型侧要 `SeatModel` / `SharedModel`），
// 故调用面按「收 kind 声明、交回同一结果」收 —— 运行期仍是同一个 `verifyModel`，断言与文案一字不动。
const verifyKind = verifyModel as (k: Parameters<typeof verifyModel>[0], id: string) => ReturnType<typeof verifyModel>

test('kind 渲染：18 席逐字节等于盘上卡', () => {
  for (const seat of listSeats()) {
    assert.equal(renderText(kind, seat), readFileSync(join(REPO, 'output', 'agents', `${seat}.md`), 'utf8'), `DIFF ${seat}`)
  }
})

test('infra verifyModel：18 席 0 findings（类型 + 基线 + checks 全接）', () => {
  for (const seat of listSeats()) {
    assert.deepEqual(verifyKind(kind, seat).findings, [], seat)
  }
})

test('富报告键集合不变（CLI / 测试取数面）', () => {
  const keys = Object.keys(verify('reviewer-audit')).sort()
  assert.deepEqual(keys, [
    'actionBad', 'actionConflict', 'boundaryBad', 'cardRuleLeak', 'dimensionBad', 'errs', 'escalationTitleBad',
    'landingBad', 'modelFiles', 'modelType', 'must', 'name', 'never', 'outputTextHandwritten',
    'outputUnwritable', 'ownFail', 'pathBad', 'pathUndefined', 'permOrphan', 'permUnobservable',
    'policyDiff', 'policyFiles', 'pred', 'rec', 'skillBad', 'tier', 'tierBad', 'titleDrifts',
    'triggerBad', 'typeErr', 'unknownAction', 'writeScopeBad', 'writeTierBad',
    // M6：未注册算子 / 未登记键（spec §5 码表，独立失败面）
    'unknownOp', 'unknownKey',
    // P1a：J1 正例缺口（spec §8.2 `BAD_ARG:<criterion>.<op>:no-case`）
    'noCase',
  ].sort())
})
