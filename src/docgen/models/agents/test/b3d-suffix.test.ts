// B3d 出口（V-21 / S-33 / S-34）：值去后缀，11 个仍互不相同。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../../../../../scripts/common/lib/repo-root.mjs'

const SHARED = join(REPO, 'data/docgen/models/agents/jsons/_shared.json')
const dims = () => Object.values(JSON.parse(readFileSync(SHARED, 'utf8')).dimensions)

test('V-21-1 11 个值全不带「视角」', () => {
  assert.equal(dims().length, 11)
  assert.equal(dims().filter((v) => String(v).includes('视角')).length, 0)
})

test('V-21-2 去后缀后 11 个值互不相同', () => {
  assert.equal(new Set(dims()).size, 11)
})
