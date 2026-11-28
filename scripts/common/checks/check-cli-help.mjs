// 门禁：skill-facing 命令必须有 --help 与 specSource；scanned=0 失能判红。
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { REPO } from '../lib/repo-root.mjs';

const args = process.argv.slice(2);
const has = (name) => args.includes(name);
const valueOf = (name, fallback) => {
  const eq = args.find((a) => a.startsWith(`${name}=`));
  if (eq) return eq.slice(name.length + 1);
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const root = resolve(valueOf('--root', REPO));
const inventoryPath = resolve(valueOf('--inventory', join(root, 'data', 'cli-inventory.json')));
const asJson = has('--json');
const warnOnly = has('--warn-only');
const allowEmpty = has('--allow-empty');

let entries = [];
try {
  const parsed = JSON.parse(readFileSync(inventoryPath, 'utf8'));
  entries = Array.isArray(parsed) ? parsed : [];
} catch (e) {
  entries = [];
  console.error(`[check-cli-help] 读不到 inventory：${inventoryPath}（${e.message}）`);
}

const scanned = entries.length;
const excluded = entries.filter((e) => e.type !== 'skill-facing').map((e) => e.command);
const allowlist = [];
const violations = [];
// 仓外锚（`../<兄弟仓>/…`）属工作区前提，不是本项目不合格：缺失只告警，不判红。
const outsideMissing = [];

if (scanned === 0 && !allowEmpty) {
  violations.push(`scanned=0：inventory 为空或不可读（${inventoryPath}）`);
}

for (const entry of entries) {
  if (entry.type !== 'skill-facing') continue;
  const command = String(entry.command ?? '');
  if (entry.help !== true) violations.push(`${command}: 缺 --help`);
  if (!entry.specSource || !entry.specSource.file || !entry.specSource.exportName) {
    violations.push(`${command}: 缺 specSource（file + exportName）`);
  } else {
    const specFile = entry.specSource.file
    const specPath = resolve(root, specFile)
    if (!existsSync(specPath)) {
      if (specFile.startsWith('..')) outsideMissing.push(`${command}: 仓外 specSource 不可见（${specFile}）`)
      else violations.push(`${command}: specSource 文件不存在（${specFile}）`)
    }
  }
  if (command && !command.startsWith('scs ') && !existsSync(resolve(root, command))) {
    violations.push(`${command}: 命令文件不存在`);
  }
}

const ok = violations.length === 0 || (warnOnly && scanned > 0);
if (asJson) {
  console.log(JSON.stringify({ ok, scanned, excluded, allowlist, warn: outsideMissing, violations }, null, 2));
} else {
  console.log(`check-cli-help ${ok ? 'ok' : 'fail'}（scanned=${scanned} excluded=[${excluded.join(',')}] allowlist=[${allowlist.join(',')}] violations=${violations.length} warn=${outsideMissing.length}${warnOnly ? ' warn-only' : ''}）`);
  for (const w of outsideMissing) console.error(`[check-cli-help] warn: ${w}`);
  for (const violation of violations) console.error(`[check-cli-help] ${violation}`);
}
process.exitCode = ok ? 0 : 1;
