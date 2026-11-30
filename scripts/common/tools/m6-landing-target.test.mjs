import test from 'node:test'
import assert from 'node:assert/strict'
import { toLanding } from './m6-landing-target.mjs'

test('landing 机械归类', () => {
  assert.deepEqual(toLanding('edit-record'), { kind: 'ledger', target: 'edit-record' })
  assert.deepEqual(toLanding('check-observable 输出'), { kind: 'command', target: 'check-observable 输出' })
  assert.deepEqual(toLanding('docs-placement / docs 命名'), { kind: 'section', target: 'docs-placement / docs 命名' })
  assert.deepEqual(toLanding('答案'), { kind: 'artifact', target: '答案' })
})
