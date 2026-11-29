import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildData, render, renderBlocks, validateData, assertTemplateClean, TEMPLATE_PATH } from '../components/specTestCaseGate.ts';
import { compareBuffers, checkEnvironment, assertInside } from '../components/compare.ts';
import { readBakRule } from './support/dev-workflow-checks.ts';

const TEMPLATE = () => readFileSync(TEMPLATE_PATH, 'utf8');

// 被断言错误的形状：`code` 归码 + `violation` 具体形态（`compare.checkEnvironment` / `assertTemplateClean` 的字段）
interface GateError { code?: string; violation?: string }

test('V1 等价：buildData + 模板渲染 === target 逐字节（rule 侧）', () => {
  // 阶段 1（2026-11-05）：生成规则已退役，target 取 `data/archive/rules/` 的原文段（逐字 = 旧文件）
  const target = readBakRule('spec-testcase-gate.md');
  const data = buildData();
  assertTemplateClean(TEMPLATE());
  const rendered = render(data, TEMPLATE());
  assert.equal(rendered, target);
  assert.equal(compareBuffers(Buffer.from(rendered), Buffer.from(target)), null);
});

test('V2b 等价：CRLF 不归一 → Mismatch（非 EnvironmentEOL）', () => {
  const t = TEMPLATE().replace(/\n/g, '\r\n');
  try { checkEnvironment(Buffer.from(t), 'template'); assert.fail('应报 CR'); }
  catch (e) { const err = e as GateError; assert.equal(err.code, 'EnvironmentEOL'); assert.equal(err.violation, 'CR'); }
});

test('V6 等价：assertTemplateClean 拦 target 签名 + 探针', () => {
  const bad = TEMPLATE() + '\n一条 spec 要算「可交付」，下面五条必须同时成立，缺一不合格：';
  try { assertTemplateClean(bad); assert.fail('应拦 TemplateHardcoded'); }
  catch (e) { assert.equal((e as GateError).code, 'TemplateHardcoded'); }
});

test('V8 等价：BOM → CR → INVALID_UTF8 顺序', () => {
  for (const [buf, v] of [[Buffer.from([0xef, 0xbb, 0xbf, 0x0a]), 'BOM'], [Buffer.from('a\r\nb\n'), 'CR'], [Buffer.from([0xff, 0x0a]), 'INVALID_UTF8']] as const) {
    try { checkEnvironment(buf, 'target'); assert.fail(`应报 ${v}`); }
    catch (e) { assert.equal((e as GateError).violation, v); }
  }
});

test('V11 等价：assertInside 越界 → InvalidOutputPath', () => {
  try { assertInside('C:/repo/.tmp-test', 'C:/repo/rules/x.md', 'output'); assert.fail('应越界'); }
  catch (e) { assert.equal((e as GateError).code, 'InvalidOutputPath'); }
});
