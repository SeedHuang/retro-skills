import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';

const CHECK = join(import.meta.dirname, 'check-legacy-paths.mjs');

function fixture(source) {
  const root = mkdtempSync(join(tmpdir(), 'legacy-paths-'));
  mkdirSync(join(root, 'scripts'), { recursive: true });
  writeFileSync(join(root, 'scripts', 'a.mjs'), source);
  return root;
}

test('check-legacy-paths --phase=live：命中 tools/ 引用 exit 1', () => {
  const root = fixture("import { x } from '../../../tools/docgen/x.mjs';\n");
  try {
    const r = spawnSync(process.execPath, [CHECK, '--phase=live', '--root', root], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /tools\/ 引用/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('check-legacy-paths --phase=live：无 tools/ 引用 exit 0', () => {
  const root = fixture("export const x = 1;\n");
  try {
    const r = spawnSync(process.execPath, [CHECK, '--phase=live', '--root', root], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /check-legacy-paths ok/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('check-legacy-paths --phase=live：只认命令路径以 tools/ 开头的 node 形式', () => {
  const hit = fixture("// Run: node tools/docgen/cli.mjs generate\n");
  const miss = fixture("// Run: node scripts/common/tools/search.mjs TODO\n");
  try {
    assert.equal(spawnSync(process.execPath, [CHECK, '--phase=live', '--root', hit], { encoding: 'utf8' }).status, 1);
    const r = spawnSync(process.execPath, [CHECK, '--phase=live', '--root', miss], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  } finally {
    rmSync(hit, { recursive: true, force: true });
    rmSync(miss, { recursive: true, force: true });
  }
});

test('check-legacy-paths：scanned=0 时 fail-closed', () => {
  const root = mkdtempSync(join(tmpdir(), 'legacy-paths-empty-'));
  try {
    const r = spawnSync(process.execPath, [CHECK, '--phase=live', '--root', root], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /scanned=0/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
