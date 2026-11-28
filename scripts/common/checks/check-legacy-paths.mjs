// 门禁：--phase=live 判 tools/ 活引用；--phase=shim 判兼容层是否只做 re-export。
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { REPO } from '../lib/repo-root.mjs';

const args = process.argv.slice(2);
const has = (name) => args.includes(name);
const valueOf = (name, fallback) => {
  const eq = args.find((a) => a.startsWith(`${name}=`));
  if (eq) return eq.slice(name.length + 1);
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
// 活引用只认两种：导入旧 tools/、node 直接跑旧 tools/ 脚本。
// node 形式要求命令路径以 tools/ 开头，避免把 scripts/common/tools/ 这类同名目录当违规。
const LIVE_RE = /(?:from\s*['"][^'"]*tools\/|require\(\s*['"][^'"]*tools\/|node\s+["']?tools\/)/;
const SELF = ['scripts/common/checks/check-legacy-paths.mjs', 'scripts/common/checks/check-legacy-paths.test.mjs'];

const root = resolve(valueOf('--root', REPO));
const phase = valueOf('--phase', 'live');
const asJson = has('--json');
const allowEmpty = has('--allow-empty');
const EXCLUDED = ['docs/', 'data/', 'output/', 'dist/', 'tmp/', '.session/', 'node_modules/'];
const SHIMS = [
  'src/docgen/render/index.mjs',
  'src/execution-matrix/markdown-rows.mjs',
  'scripts/common/lib/json.mjs',
  'scripts/common/lib/cli.mjs',
  'src/docgen/builders/agents/atomicWrite.mjs',
];

function walk(dir, out) {
  if (!existsSync(dir)) return;
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    if (EXCLUDED.some((p) => `${ent.name}/` === p || ent.name === p.replace('/', ''))) continue;
    const p = join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.(mjs|ts)$/.test(ent.name)) out.push(p);
  }
}

const files = [];
for (const dir of ['scripts', 'tools', 'skills', 'src']) walk(join(root, dir), files);
const scanned = files.length;
const allowlist = phase === 'shim' ? SHIMS : [];
const violations = [];

if (scanned === 0 && !allowEmpty) {
  violations.push(`scanned=0：没有扫到 .mjs/.ts 文件（root=${root}）`);
}

if (phase === 'live') {
  for (const file of files) {
    const rel = relative(root, file).replace(/\\/g, '/');
    if (SELF.includes(rel)) continue;
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, i) => {
      if (LIVE_RE.test(line)) violations.push(`${rel}:${i + 1}: tools/ 引用`);
    });
  }
} else if (phase === 'shim') {
  for (const shim of SHIMS) {
    const p = resolve(root, shim);
    if (!existsSync(p)) {
      violations.push(`${shim}: 兼容层缺失`);
      continue;
    }
    if (!readFileSync(p, 'utf8').includes("from 'retro-skills-utils")) {
      violations.push(`${shim}: 不是 retro-skills-utils 的 re-export`);
    }
  }
  for (const file of files) {
    const rel = relative(root, file).replace(/\\/g, '/');
    if (SELF.includes(rel)) continue;
    if (!readFileSync(file, 'utf8').includes("export * from 'retro-skills-utils")) continue;
    if (!SHIMS.includes(rel)) violations.push(`${rel}: 未登记的兼容层（只允许 SHIMS 清单）`);
  }
} else {
  violations.push(`未知 phase：${phase}（只认 live / shim）`);
}

const ok = violations.length === 0 && (scanned > 0 || allowEmpty);
if (asJson) {
  console.log(JSON.stringify({ ok, phase, scanned, excluded: EXCLUDED, allowlist, violations }, null, 2));
} else {
  console.log(`check-legacy-paths ${ok ? 'ok' : 'fail'}（phase=${phase} scanned=${scanned} excluded=[${EXCLUDED.join(',')}] allowlist=[${allowlist.join(',')}] violations=${violations.length}）`);
  for (const violation of violations) console.error(`[check-legacy-paths] ${violation}`);
}
process.exitCode = ok ? 0 : 1;
