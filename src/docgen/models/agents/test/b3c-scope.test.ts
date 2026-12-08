// B3c 出口（V-19 / S-32）：该席 scope 归零、卡面无重复词。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../../../../../scripts/common/lib/repo-root.mjs'

const MODEL = join(REPO, 'data/docgen/models/agents/jsons/evidence-reader/index.json')
const CARD = join(REPO, 'output/agents/evidence-reader.md')

test('V-19-1 该席 scope 为 0', () => {
  assert.equal(readFileSync(MODEL, 'utf8').includes('"scope"'), false)
})

test('V-19-2 卡面无「取证取证」', () => {
  assert.equal(readFileSync(CARD, 'utf8').includes('取证取证'), false)
})
