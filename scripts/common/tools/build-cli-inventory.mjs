// 生成 data/cli-inventory.json：scs 跨仓命令 + retro-skills 项目命令。
// 项目命令清单是策展表（Task 8 会补 *.spec.mjs）；scs 命令从 `scs list --json` 读取。
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { REPO } from '../lib/repo-root.mjs';

const SCS_BIN = process.env.SCS_BIN || join(REPO, '..', 'skill-common-script', 'dist', 'index.js');

const PROJECT_COMMANDS = [
  ['scripts/rule-eval/eval/rule-exec.mjs', 'rule-eval', { help: false, json: false, returnsType: 'text', sideEffects: 'write' }],
  ['scripts/rule-eval/eval/rule-questions.mjs', 'rule-eval', { help: false, json: false, returnsType: 'text', sideEffects: 'read' }],
  ['scripts/rule-eval/eval/rule-run.mjs', 'rule-eval', { help: false, json: false, returnsType: 'text', sideEffects: 'write' }],
  ['scripts/rule-eval/eval/rule-report.mjs', 'rule-eval', { help: false, json: false, returnsType: 'text', sideEffects: 'write' }],
  ['scripts/rule-eval/eval/rule-report-index.mjs', 'rule-eval', { help: false, json: false, returnsType: 'text', sideEffects: 'write' }],
  ['scripts/rule-eval/eval/rule-baseline.mjs', 'rule-eval', { help: false, json: false, returnsType: 'text', sideEffects: 'write' }],
  ['scripts/dev-workflow/checks/check-gate-record.mjs', 'dev-workflow', { help: false, json: false, returnsType: 'text', sideEffects: 'read' }],
  ['scripts/dev-workflow/checks/scope-sweep.mjs', 'dev-workflow', { help: false, json: true, returnsType: 'json', sideEffects: 'read' }],
  ['scripts/dev-workflow/checks/check-plan.mjs', 'dev-workflow', { help: false, json: false, returnsType: 'text', sideEffects: 'read' }],
  ['scripts/dev-workflow/checks/check-current-plans.mjs', 'dev-workflow', { help: false, json: false, returnsType: 'text', sideEffects: 'read' }],
  ['scripts/docs-placement/doc/doc-name.mjs', 'docs-placement', { help: true, json: true, returnsType: 'json', sideEffects: 'read' }],
  ['scripts/docs-placement/doc/doc-rename.mjs', 'docs-placement', { help: true, json: false, returnsType: 'text', sideEffects: 'write' }],
  ['scripts/docs-placement/doc/doc-migrate-stamps.mjs', 'docs-placement', { help: true, json: false, returnsType: 'text', sideEffects: 'write' }],
  ['scripts/common/doc/md-table.mjs', 'common', { help: false, json: false, returnsType: 'text', sideEffects: 'read' }],
  ['scripts/common/checks/check-model-prose.mjs', 'modeling-conventions', { help: false, json: false, returnsType: 'text', sideEffects: 'read' }],
  ['scripts/agent-modeling/lib/verify.mjs', 'agent-modeling', { help: false, json: false, returnsType: 'text', sideEffects: 'read' }],
  ['scripts/agent-modeling/lib/render.mjs', 'agent-modeling', { help: false, json: false, returnsType: 'text', sideEffects: 'write' }],
];

function scsEntries() {
  // 缺 scs 不能静默降级：否则写出的 inventory 只含项目命令，而 check-cli-help 的 scanned=0
  // 守卫只看总数（>0 即放行），28 → 17 的退化不会被任何门禁发现。
  if (!existsSync(SCS_BIN)) {
    throw new Error(`scs dist 不存在：${SCS_BIN}（先构建 ../skill-common-script，或用 SCS_BIN 指定）；拒绝写出缺 scs 条目的 inventory`);
  }
  const groupsResult = spawnSync(process.execPath, [SCS_BIN, 'list', '--json'], { encoding: 'utf8' });
  if (groupsResult.status !== 0) {
    throw new Error(`scs list 失败，拒绝写出退化 inventory：${groupsResult.stderr || groupsResult.stdout}`);
  }
  const groups = JSON.parse(groupsResult.stdout || '[]');
  const rows = [];
  for (const group of groups) {
    const r = spawnSync(process.execPath, [SCS_BIN, 'list', group.name, '--json'], { encoding: 'utf8' });
    if (r.status !== 0) {
      throw new Error(`scs list ${group.name} 失败，拒绝写出退化 inventory：${r.stderr || r.stdout}`);
    }
    rows.push(...JSON.parse(r.stdout || '[]'));
  }
  if (rows.length === 0) throw new Error('scs list 返回 0 条命令，拒绝写出退化 inventory');
  return rows.map((row) => ({
    command: `scs ${(row.path ?? []).join(' ')}`.trim(),
    type: 'skill-facing',
    group: row.group,
    help: true,
    json: row.returns?.type === 'json',
    returnsType: row.returns?.type ?? 'text',
    sideEffects: row.sideEffects ?? 'read',
    specSource: { file: '../skill-common-script/src/registry.ts', exportName: 'META' },
  }));
}

function projectEntries() {
  return PROJECT_COMMANDS.map(([command, group, meta]) => ({
    command,
    type: 'skill-facing',
    group,
    help: true,
    json: meta.json,
    returnsType: meta.returnsType,
    sideEffects: meta.sideEffects,
    specSource: { file: 'scripts/common/lib/cli-specs.mjs', exportName: command.split('/').pop().replace(/\.mjs$/, '') },
  }));
}

let entries = [];
try {
  entries = [...scsEntries(), ...projectEntries()].sort((a, b) => a.command.localeCompare(b.command));
} catch (e) {
  console.error(`[cli-inventory] ${e.message}`);
  process.exitCode = 1;
}
if (process.exitCode !== 1) {
  if (entries.length === 0) {
    console.error('[cli-inventory] 0 条命令，拒绝写入（防失能）');
    process.exitCode = 1;
  } else {
    const out = join(REPO, 'data', 'cli-inventory.json');
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(entries, null, 2)}\n`);
    console.log(`cli-inventory ok（${entries.length} 条）→ ${out}`);
  }
}
