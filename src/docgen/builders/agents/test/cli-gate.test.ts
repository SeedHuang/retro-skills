import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, cpSync, appendFileSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { BASELINE_RULES, agentPaths } from '../components/baseline.ts';
import { pickReportedFinding } from '../../cli.ts';

const CLI = 'src/docgen/builders/agents/cli.ts';
// gate 打印的 baseline N/N 从两清单派生：正则由常量拼，只改字面量的写法下次加席必红
const N = BASELINE_RULES.length + agentPaths().length;
const run = (args: string[], env: Record<string, string> = {}) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });

// gate 只打一条 finding：根因码（未知算子 / 未登记键 / 整句）优先，泛化 ModelVerify 让位
test('gate 报码：根因码优先于泛化 ModelVerify', () => {
  const findings = [
    { code: 'ModelVerify', message: 'senior-sdet: actionBad=sdet.input-space:verify' },
    { code: 'UNKNOWN_OPERATOR', message: 'senior-sdet: unknownOp=checkCriteria.x.observable[0]:notAnOp' },
  ];
  assert.equal(pickReportedFinding(findings)?.code, 'UNKNOWN_OPERATOR');
  assert.equal(pickReportedFinding([{ code: 'ModelVerify', message: 'x' }])?.code, 'ModelVerify');
  assert.equal(pickReportedFinding([]), undefined);
});

// 共享库是 file: 依赖，副本仓也要能解析 render 兼容层。
// 另带 `src/layout.ts`（产物目录单源，根由自身位置推导）：它在 cli.mjs 的 import 闭包里。
const copyLib = (dst: string) => {
  const src = 'node_modules/@seedhuang/retro-skills-utils';
  const to = join(dst, 'node_modules', '@seedhuang/retro-skills-utils');
  mkdirSync(to, { recursive: true });
  cpSync(join(src, 'package.json'), join(to, 'package.json'));
  cpSync(join(src, 'dist'), join(to, 'dist'), { recursive: true });
  cpSync('src/layout.ts', join(dst, 'src', 'layout.ts'));
};

test('generate --check 缺省 = rule + agent 两清单全遍历（NF-2）：全部席已拆槽且渲染 == 现卡 → exit 0 + baseline N/N', () => {
  const r = run(['generate', '--check']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, new RegExp(`baseline ${N}\\/${N}`));
});

test('generate --kind agent --name reviewer-product --check：渲染 == 现卡 → exit 0', () => {
  const r = run(['generate', '--kind', 'agent', '--name', 'reviewer-product', '--check']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('generate --name ghost --check → MissingComponentData（exit 2）', () => {
  const r = run(['generate', '--kind', 'agent', '--name', 'ghost', '--check']);
  assert.equal(r.status, 2);
  assert.match(r.stdout + r.stderr, /MissingComponentData/);
});

test('generate --kind agent --apply → InvalidArgs（--apply 只授权 rule）', () => {
  const r = run(['generate', '--kind', 'agent', '--apply']);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /^InvalidArgs: /m);
});

test('dump：输出 = 合并后全量模型（含共享层 verdicts / vocab / globalRules）', () => {
  const r = run(['dump', '--name', 'reviewer-audit']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const j = JSON.parse(r.stdout);
  for (const k of ['verdicts', 'vocab', 'globalRules', 'permissions', 'must', 'never', 'seat']) {
    assert.ok(k in j, `dump 缺共享层键 ${k}`);
  }
  assert.equal(j.verdicts.enum.length, 3);
});

test('gate：两清单基线 + 全量重建比对 + W4 派生断言 + baseline N/N', () => {
  const r = run(['gate']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, new RegExp(`baseline ${N}\\/${N}`));
  assert.ok(!/FAIL/.test(r.stdout));
});

test('generate --name reviewer-audit --check：渲染与黄金快照一致 → exit 0', () => {
  const r = run(['generate', '--kind', 'agent', '--name', 'reviewer-audit', '--check']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('generate --name reviewer-qa --check：拆槽后渲染 == 现卡 → exit 0', () => {
  const r = run(['generate', '--kind', 'agent', '--name', 'reviewer-qa', '--check']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('字节反例：副本仓注入一字节 → generate 判漂移 exit 1（不依赖工作区）', () => {
  const dst = mkdtempSync(join(tmpdir(), 'dg-copy-'));
  try {
    cpSync('src/docgen', join(dst, 'src/docgen'), { recursive: true });
    cpSync('data/docgen', join(dst, 'data/docgen'), { recursive: true });
    // P5：模型数据源在 data/docgen/models/agents（gate / 渲染 / 席列表都从这里读），随该目录一并带过去；
    // 代码在 src/docgen/builders，cli.mjs 的 import 闭包还含 src/execution-matrix/markdown-rows.mjs（render 层的表格转义/切分单源），故一并拷。
    cpSync('src/execution-matrix', join(dst, 'src/execution-matrix'), { recursive: true });
    cpSync('output/agents', join(dst, 'output', 'agents'), { recursive: true });
    copyLib(dst);
    const target = join(dst, 'output', 'agents', 'reviewer-qa.md');
    appendFileSync(target, ' ');
    const r = spawnSync(process.execPath, ['src/docgen/builders/agents/cli.ts', 'generate', '--kind', 'agent', '--name', 'reviewer-qa', '--check'], {
      cwd: dst, encoding: 'utf8', env: { ...process.env },
    });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, new RegExp(`baseline ${N}\\/${N}`));
  } finally {
    rmSync(dst, { recursive: true, force: true });
  }
});

test('generate --preview 写 tmp/preview/agents；正式写后清预览（副本仓）', () => {
  const dst = mkdtempSync(join(tmpdir(), 'dg-preview-'));
  const env = { ...process.env };
  const runIn = (args: string[]) => spawnSync(process.execPath, [CLI, ...args], { cwd: dst, encoding: 'utf8', env });
  try {
    cpSync('src/docgen', join(dst, 'src/docgen'), { recursive: true });
    cpSync('data/docgen', join(dst, 'data/docgen'), { recursive: true });
    cpSync('src/execution-matrix', join(dst, 'src/execution-matrix'), { recursive: true });
    cpSync('output/agents', join(dst, 'output', 'agents'), { recursive: true });
    copyLib(dst);

    const p = runIn(['generate', '--kind', 'agent', '--name', 'reviewer-audit', '--preview']);
    assert.equal(p.status, 0, p.stdout + p.stderr);
    assert.ok(existsSync(join(dst, 'tmp', 'preview', 'agents', 'reviewer-audit.md')));

    const w = runIn(['generate', '--kind', 'agent', '--name', 'reviewer-audit', '--force']);
    assert.equal(w.status, 0, w.stdout + w.stderr);
    assert.ok(!existsSync(join(dst, 'tmp', 'preview', 'agents', 'reviewer-audit.md')));
    assert.ok(!existsSync(join(dst, 'tmp', 'preview', 'agents')));
  } finally {
    rmSync(dst, { recursive: true, force: true });
  }
});
