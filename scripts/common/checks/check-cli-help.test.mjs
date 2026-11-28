import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';

const CHECK = join(import.meta.dirname, 'check-cli-help.mjs');

function fixture(entry) {
  const root = mkdtempSync(join(tmpdir(), 'cli-help-'));
  const inv = join(root, 'inventory.json');
  mkdirSync(join(root, 'cmd'), { recursive: true });
  writeFileSync(join(root, 'cmd', 'demo.mjs'), '');
  writeFileSync(join(root, 'cmd', 'demo.spec.mjs'), 'export const spec = {};\n');
  writeFileSync(inv, JSON.stringify([entry], null, 2));
  return { root, inv };
}

const valid = {
  command: 'cmd/demo.mjs',
  type: 'skill-facing',
  help: true,
  json: false,
  returnsType: 'text',
  sideEffects: 'read',
  specSource: { file: 'cmd/demo.spec.mjs', exportName: 'spec' },
};

test('check-cli-help：齐全时 exit 0', () => {
  const { root, inv } = fixture(valid);
  try {
    const r = spawnSync(process.execPath, [CHECK, '--root', root, '--inventory', inv], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /check-cli-help ok/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('check-cli-help：缺 --help 时 exit 1；--warn-only 时 exit 0', () => {
  const { root, inv } = fixture({ ...valid, help: false });
  try {
    const fail = spawnSync(process.execPath, [CHECK, '--root', root, '--inventory', inv], { encoding: 'utf8' });
    assert.equal(fail.status, 1);
    assert.match(fail.stderr, /缺 --help/);
    const warn = spawnSync(process.execPath, [CHECK, '--root', root, '--inventory', inv, '--warn-only'], { encoding: 'utf8' });
    assert.equal(warn.status, 0, warn.stderr);
    assert.match(warn.stdout, /warn-only/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('check-cli-help：scanned=0 时 fail-closed', () => {
  const root = mkdtempSync(join(tmpdir(), 'cli-help-empty-'));
  try {
    const inv = join(root, 'empty.json');
    writeFileSync(inv, '[]');
    const r = spawnSync(process.execPath, [CHECK, '--root', root, '--inventory', inv], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /scanned=0/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('check-cli-help：仓内 specSource 缺失仍判红', () => {
  const { root, inv } = fixture({ ...valid, specSource: { file: 'cmd/nope.spec.mjs', exportName: 'x' } });
  try {
    const r = spawnSync(process.execPath, [CHECK, '--root', root, '--inventory', inv], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /specSource 文件不存在/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('check-cli-help：仓外 specSource 不可见只告警，不判本项目不合格', () => {
  const { root, inv } = fixture({ ...valid, specSource: { file: '../sibling-repo/src/registry.ts', exportName: 'META' } });
  try {
    const r = spawnSync(process.execPath, [CHECK, '--root', root, '--inventory', inv], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /warn=1/);
    assert.match(r.stderr, /仓外 specSource 不可见/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
