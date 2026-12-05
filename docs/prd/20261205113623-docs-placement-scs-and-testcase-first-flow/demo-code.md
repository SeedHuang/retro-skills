# 预先设计的 demo 代码与模板（参考件）

> 状态：参考件，不是实现。B0 / B5 开工前不落盘到 `skill-common-script` 或 `skills/`。
> 用途：把讨论阶段已给出的 demo 方案代码收进 PRD，供评审与后续实现参考；避免代码只留在对话里。
> 对应 PRD：`docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md`。

## 1 `scs` 侧：`src/commands/doc.ts`

```ts
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import type { Command } from 'commander';
import { jsonEnvelope } from './json-envelope.js';

export type StampKind = 'datetime14' | 'date' | 'free';
export type LayoutKind = 'dir-index' | 'dir-fixed' | 'file' | 'free';

export interface DocRule {
  dir: string;
  stamp: StampKind;
  layout: LayoutKind;
  index?: string;
  file?: string;
}

export interface DocConfig {
  rules: DocRule[];
  skipDirs?: string[];
  skipRefFiles?: string[];
}

export interface DocResult {
  code: 0 | 1 | 2;
  out: string[];
  err: string[];
  result?: unknown;
}

interface Finding {
  rel: string;
  kind: string;
  expect: string;
  suggest?: string;
}

// 默认配置：标准 docs 布局。scs 不写死任何具体仓，仓里可用 doc-placement.json 覆盖。
export const DEFAULT_CONFIG: DocConfig = {
  rules: [
    { dir: 'docs/prd', stamp: 'datetime14', layout: 'dir-index', index: 'index.md' },
    { dir: 'docs/research', stamp: 'datetime14', layout: 'dir-index', index: 'index.md' },
    { dir: 'docs/handoffs', stamp: 'date', layout: 'file' },
    { dir: 'docs/superpowers/specs', stamp: 'date', layout: 'file' },
    { dir: 'docs/superpowers/plans', stamp: 'date', layout: 'file' },
    { dir: 'docs/devworkflows', stamp: 'datetime14', layout: 'dir-fixed', file: 'gate-record.md' },
    { dir: 'docs/reports', stamp: 'free', layout: 'free' },
  ],
  skipDirs: ['node_modules', '.git', '.session', 'tmp', 'dist', 'output'],
  skipRefFiles: ['*-transcript.md', 'userconversation.md', '*.log'],
};

const CONFIG_NAME = 'doc-placement.json';
const STAMP_FILE_RE = /^\d{14}-[a-z0-9][a-z0-9-]*\.md$/;
const DATE_FILE_RE = /^\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]*\.md$/;
const STAMP_DIR_RE = /^(\d{14}|\d{4}-\d{2}-\d{2})-/;
const BAD_NAME_RE = /[\u3400-\u9fff\s_]/;
const KEBAB_RE = /^[a-z0-9][a-z0-9-]*$/;
const SINGLETON_RE = /^(README|index|overview)\.md$|^[a-z0-9-]+-index\.md$/;

const toPosix = (p: string): string => p.replace(/\\/g, '/');
const pad = (n: number): string => String(n).padStart(2, '0');

export function fmt14(d: Date): string {
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

export function fmtDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function stampOf(abs: string): Date {
  const st = statSync(abs);
  return st.birthtimeMs > 0 ? new Date(st.birthtimeMs) : new Date(st.ctimeMs);
}

function walkFiles(dir: string, opts: { include?: RegExp; skipDirs?: string[] } = {}): string[] {
  const out: string[] = [];
  const skip = new Set(opts.skipDirs ?? DEFAULT_CONFIG.skipDirs ?? []);
  const walk = (d: string): void => {
    let entries: import('node:fs').Dirent[];
    try {
      entries = readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) {
        if (skip.has(e.name)) continue;
        walk(join(d, e.name));
      } else if (!opts.include || opts.include.test(e.name)) {
        out.push(join(d, e.name));
      }
    }
  };
  walk(dir);
  return out;
}

function globToRe(glob: string): RegExp {
  const escaped = glob.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped.replace(/\*/g, '.*')}$`);
}

function parseConfig(abs: string): DocConfig {
  const parsed = JSON.parse(readFileSync(abs, 'utf8')) as Partial<DocConfig>;
  if (!parsed || !Array.isArray(parsed.rules)) throw new Error(`配置缺 rules 数组：${abs}`);
  return {
    rules: parsed.rules,
    ...(parsed.skipDirs ? { skipDirs: parsed.skipDirs } : {}),
    ...(parsed.skipRefFiles ? { skipRefFiles: parsed.skipRefFiles } : {}),
  };
}

// 缺配置时：显式 --config 不存在 → 报错；默认位置不存在 → 自动生成默认配置再继续。
function ensureConfig(root: string, configPath?: string): { config: DocConfig; note?: string } {
  if (configPath) {
    const abs = resolve(configPath);
    if (!existsSync(abs)) throw new Error(`配置不存在：${abs}`);
    return { config: parseConfig(abs) };
  }
  const abs = join(root, CONFIG_NAME);
  if (existsSync(abs)) return { config: parseConfig(abs) };
  try {
    writeFileSync(abs, `${JSON.stringify(DEFAULT_CONFIG, null, 2)}\n`, 'utf8');
    return { config: DEFAULT_CONFIG, note: `未找到配置，已生成默认：${toPosix(relative(root, abs))}` };
  } catch {
    return { config: DEFAULT_CONFIG, note: `未找到配置且无法写入，使用内置默认：${toPosix(relative(root, abs))}` };
  }
}

export function findRule(config: DocConfig, rel: string): DocRule | undefined {
  const norm = toPosix(rel).replace(/\/+$/, '');
  let best: DocRule | undefined;
  for (const rule of config.rules) {
    const d = toPosix(rule.dir).replace(/\/+$/, '');
    if (norm === d || norm.startsWith(`${d}/`)) {
      if (!best || d.length > toPosix(best.dir).length) best = rule;
    }
  }
  return best;
}

function hasStampedAncestor(rel: string): boolean {
  return toPosix(rel).split('/').slice(0, -1).some((s) => STAMP_DIR_RE.test(s));
}

export function suggestName(rule: DocRule, name: string, at: Date): string {
  const clean = name.endsWith('.md') ? name : `${name}.md`;
  if (rule.stamp === 'datetime14') return `${fmt14(at)}-${clean}`;
  if (rule.stamp === 'date') return `${fmtDate(at)}-${clean}`;
  return clean;
}

export function judgeFile(abs: string, root: string, config: DocConfig): Finding | null {
  const rel = toPosix(relative(root, abs));
  const name = basename(abs);
  if (!name.endsWith('.md')) return null;
  if (BAD_NAME_RE.test(name)) return { rel, kind: 'generic', expect: '禁中文 / 空格 / 下划线' };
  if (SINGLETON_RE.test(name)) return null;
  const rule = findRule(config, dirname(rel));
  if (!rule || rule.layout === 'free' || rule.stamp === 'free') return null;
  if (hasStampedAncestor(rel)) return null;
  if (rule.layout === 'dir-index' || rule.layout === 'dir-fixed') {
    return { rel, kind: 'loose', expect: `${rule.dir}/<时间戳-主题>/${rule.index ?? rule.file ?? 'index.md'}` };
  }
  const re = rule.stamp === 'datetime14' ? STAMP_FILE_RE : DATE_FILE_RE;
  if (re.test(name)) return null;
  return {
    rel,
    kind: 'stamp',
    expect: rule.stamp === 'datetime14' ? 'YYYYMMDDHHmmss-<主题>.md' : 'YYYY-MM-DD-<主题>.md',
    suggest: suggestName(rule, name, stampOf(abs)),
  };
}

export function checkTree(targetRel: string, root: string, config: DocConfig): Finding[] {
  const findings: Finding[] = [];
  const target = resolve(root, targetRel);
  if (!existsSync(target) || !statSync(target).isDirectory()) {
    return [{ rel: toPosix(targetRel), kind: 'missing', expect: '目录存在' }];
  }
  const tRel = toPosix(relative(root, target));
  for (const rule of config.rules) {
    const ruleRel = toPosix(rule.dir);
    if (!(tRel === '' || ruleRel === tRel || ruleRel.startsWith(`${tRel}/`))) continue;
    const ruleAbs = resolve(root, rule.dir);
    if (!existsSync(ruleAbs) || !statSync(ruleAbs).isDirectory()) continue;
    if (rule.layout !== 'dir-index' && rule.layout !== 'dir-fixed') continue;
    for (const e of readdirSync(ruleAbs, { withFileTypes: true })) {
      if (!e.isDirectory() || e.isSymbolicLink()) continue;
      const childRel = `${ruleRel}/${e.name}`;
      if (!STAMP_DIR_RE.test(e.name)) {
        const at = stampOf(join(ruleAbs, e.name));
        findings.push({
          rel: `${childRel}/`,
          kind: 'dir-stamp',
          expect: rule.stamp === 'date' ? 'YYYY-MM-DD-<主题>/' : 'YYYYMMDDHHmmss-<主题>/',
          suggest: `${rule.stamp === 'date' ? fmtDate(at) : fmt14(at)}-${e.name}/`,
        });
        continue;
      }
      const need = rule.layout === 'dir-index' ? (rule.index ?? 'index.md') : rule.file;
      if (need && !existsSync(join(ruleAbs, e.name, need))) {
        findings.push({ rel: `${childRel}/${need}`, kind: 'dir-missing-file', expect: `目录内必须有 ${need}` });
      }
    }
  }
  for (const f of walkFiles(target, { include: /\.md$/, skipDirs: config.skipDirs ?? DEFAULT_CONFIG.skipDirs })) {
    const v = judgeFile(f, root, config);
    if (v) findings.push(v);
  }
  return findings;
}

export function newDoc(opts: { root: string; config: DocConfig; dir: string; topic: string; template?: string }): DocResult {
  const { root, config, dir, topic, template } = opts;
  if (!KEBAB_RE.test(topic) || BAD_NAME_RE.test(topic)) {
    return { code: 2, out: [], err: [`主题名必须是 kebab-case 英文短名：${topic}`] };
  }
  const rule = findRule(config, dir);
  if (!rule) return { code: 2, out: [], err: [`目录不在配置里：${dir}`] };
  const now = new Date();
  const prefix = rule.stamp === 'datetime14' ? `${fmt14(now)}-` : rule.stamp === 'date' ? `${fmtDate(now)}-` : '';
  const body = template && existsSync(resolve(template)) ? readFileSync(resolve(template), 'utf8') : '';
  let target: string;
  if (rule.layout === 'dir-index' || rule.layout === 'dir-fixed') {
    const folder = join(root, rule.dir, `${prefix}${topic}`);
    if (existsSync(folder)) return { code: 1, out: [], err: [`目标已存在：${toPosix(relative(root, folder))}`] };
    mkdirSync(folder, { recursive: true });
    const fileName = rule.layout === 'dir-index' ? (rule.index ?? 'index.md') : (rule.file ?? 'index.md');
    target = join(folder, fileName);
    writeFileSync(target, body, 'utf8');
  } else {
    target = join(root, rule.dir, `${prefix}${topic}.md`);
    if (existsSync(target)) return { code: 1, out: [], err: [`目标已存在：${toPosix(relative(root, target))}`] };
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, body, 'utf8');
  }
  const rel = toPosix(relative(root, target));
  return { code: 0, out: [rel], err: [], result: { path: rel } };
}

function rewriteRefs(root: string, config: DocConfig, from: string, to: string): number {
  const skip = (config.skipRefFiles ?? DEFAULT_CONFIG.skipRefFiles ?? []).map(globToRe);
  let changed = 0;
  for (const f of walkFiles(root, { include: /\.md$/, skipDirs: config.skipDirs ?? DEFAULT_CONFIG.skipDirs })) {
    if (skip.some((re) => re.test(basename(f)))) continue;
    const text = readFileSync(f, 'utf8');
    if (!text.includes(from)) continue;
    writeFileSync(f, text.split(from).join(to), 'utf8');
    changed += 1;
  }
  return changed;
}

export function renameDoc(opts: { root: string; config: DocConfig; oldPath: string; newPath: string; apply: boolean }): DocResult {
  const { root, config, oldPath, newPath, apply } = opts;
  const oldAbs = resolve(root, oldPath);
  const newAbs = resolve(root, newPath);
  if (!existsSync(oldAbs)) return { code: 2, out: [], err: [`旧路径不存在：${oldPath}`] };
  if (existsSync(newAbs)) return { code: 2, out: [], err: [`新路径已存在：${newPath}`] };
  const oldName = basename(oldAbs);
  const newName = basename(newAbs);
  const skip = (config.skipRefFiles ?? DEFAULT_CONFIG.skipRefFiles ?? []).map(globToRe);
  const hits: { file: string; line: number; skipped: boolean }[] = [];
  for (const f of walkFiles(root, { include: /\.md$/, skipDirs: config.skipDirs ?? DEFAULT_CONFIG.skipDirs })) {
    const rel = toPosix(relative(root, f));
    const skipped = skip.some((re) => re.test(basename(f)));
    readFileSync(f, 'utf8').split(/\r?\n/).forEach((line, i) => {
      if (line.includes(oldName)) hits.push({ file: rel, line: i + 1, skipped });
    });
  }
  const changes = hits.filter((h) => !h.skipped);
  const same = walkFiles(root, { skipDirs: config.skipDirs ?? DEFAULT_CONFIG.skipDirs })
    .map((f) => toPosix(relative(root, f)))
    .filter((rel) => rel !== toPosix(relative(root, oldAbs)) && basename(rel) === oldName);
  if (same.length > 0) {
    return { code: 1, out: [], err: [`仓库内有 ${same.length} 个同名文件，按文件名匹配会改错引用：${same.join(', ')}`] };
  }
  if (!apply) {
    return {
      code: 0,
      out: [`[DRY-RUN] ${oldName} → ${newName}：命中 ${changes.length} 处 / 跳过 ${hits.length - changes.length} 处`, ...changes.map((h) => `  ${h.file}:${h.line}`)],
      err: [],
      result: { hits },
    };
  }
  for (const rel of [...new Set(changes.map((h) => h.file))]) {
    const abs = resolve(root, rel);
    writeFileSync(abs, readFileSync(abs, 'utf8').split(oldName).join(newName), 'utf8');
  }
  mkdirSync(dirname(newAbs), { recursive: true });
  renameSync(oldAbs, newAbs);
  return { code: 0, out: [`已改名 ${oldName} → ${newName}（改写 ${changes.length} 处）`], err: [], result: { hits } };
}

interface MigrateTask {
  from: string;
  to: string;
  kind: 'dir' | 'file' | 'file-to-dir';
}

export function migrateDocs(opts: { root: string; config: DocConfig; dirs: string[]; apply: boolean }): DocResult {
  const { root, config, dirs, apply } = opts;
  const tasks: MigrateTask[] = [];
  const skipped: { rel: string; why: string }[] = [];
  for (const dir of dirs) {
    const rule = findRule(config, dir);
    if (!rule) {
      skipped.push({ rel: dir, why: '不在配置里' });
      continue;
    }
    const abs = resolve(root, rule.dir);
    if (!existsSync(abs) || !statSync(abs).isDirectory()) {
      skipped.push({ rel: rule.dir, why: '目录不存在' });
      continue;
    }
    for (const e of readdirSync(abs, { withFileTypes: true })) {
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) {
        if (rule.layout !== 'dir-index' && rule.layout !== 'dir-fixed') continue;
        if (STAMP_DIR_RE.test(e.name)) continue;
        if (BAD_NAME_RE.test(e.name)) {
          skipped.push({ rel: `${rule.dir}/${e.name}/`, why: '需人工起名：含中文 / 空格 / 下划线' });
          continue;
        }
        const at = stampOf(join(abs, e.name));
        const prefix = rule.stamp === 'date' ? fmtDate(at) : fmt14(at);
        tasks.push({ from: `${rule.dir}/${e.name}/`, to: `${rule.dir}/${prefix}-${e.name}/`, kind: 'dir' });
        continue;
      }
      if (!e.isFile() || !e.name.endsWith('.md')) continue;
      if (SINGLETON_RE.test(e.name)) {
        skipped.push({ rel: `${rule.dir}/${e.name}`, why: '单份确定版 / 索引，不进迁移' });
        continue;
      }
      if (rule.layout === 'dir-index') {
        const base = e.name.replace(/\.md$/, '');
        const dirName = STAMP_DIR_RE.test(base) ? base : `${fmt14(stampOf(join(abs, e.name)))}-${base}`;
        tasks.push({ from: `${rule.dir}/${e.name}`, to: `${rule.dir}/${dirName}/${rule.index ?? 'index.md'}`, kind: 'file-to-dir' });
      } else if (rule.layout === 'file') {
        if (judgeFile(join(abs, e.name), root, config) === null) continue;
        if (BAD_NAME_RE.test(e.name)) {
          skipped.push({ rel: `${rule.dir}/${e.name}`, why: '需人工起名：含中文 / 空格 / 下划线' });
          continue;
        }
        const at = stampOf(join(abs, e.name));
        const prefix = rule.stamp === 'date' ? fmtDate(at) : fmt14(at);
        tasks.push({ from: `${rule.dir}/${e.name}`, to: `${rule.dir}/${prefix}-${e.name}`, kind: 'file' });
      }
    }
  }
  if (!apply) {
    return {
      code: 0,
      out: [`[DRY-RUN] 迁移 ${tasks.length} 项 / 跳过 ${skipped.length} 项`, ...tasks.map((t) => `  ${t.from} → ${t.to}`)],
      err: [],
      result: { tasks, skipped },
    };
  }
  for (const t of tasks) {
    if (t.kind === 'dir') {
      rewriteRefs(root, config, t.from, t.to);
      renameSync(resolve(root, t.from), resolve(root, t.to));
    } else if (t.kind === 'file') {
      rewriteRefs(root, config, basename(t.from), basename(t.to));
      renameSync(resolve(root, t.from), resolve(root, t.to));
    } else {
      rewriteRefs(root, config, t.from, t.to);
      mkdirSync(dirname(resolve(root, t.to)), { recursive: true });
      renameSync(resolve(root, t.from), resolve(root, t.to));
    }
  }
  return { code: 0, out: [`已迁移 ${tasks.length} 项 / 跳过 ${skipped.length} 项`], err: [], result: { tasks, skipped } };
}

export function initConfig(root: string, force: boolean): DocResult {
  const abs = join(root, CONFIG_NAME);
  if (existsSync(abs) && !force) return { code: 1, out: [], err: [`配置已存在：${abs}（--force 覆盖）`] };
  writeFileSync(abs, `${JSON.stringify(DEFAULT_CONFIG, null, 2)}\n`, 'utf8');
  const rel = toPosix(relative(root, abs));
  return { code: 0, out: [`已生成 ${rel}`], err: [], result: { path: rel } };
}

function emit(result: DocResult, json: boolean): void {
  if (json) {
    console.log(jsonEnvelope(result.code, result.result ?? { out: result.out, err: result.err }, result.err));
  } else {
    for (const line of result.out) console.log(line);
    for (const line of result.err) console.error(line);
  }
  process.exitCode = result.code;
}

function collect(value: string, previous: string[]): string[] {
  return [...previous, value];
}

interface CommonOpt {
  root?: string;
  config?: string;
  json?: boolean;
}

interface NameOpt extends CommonOpt {
  check?: boolean;
  suggest?: boolean;
  dir?: string;
  name?: string;
  birthtime?: string;
}

export function registerDocCommands(program: Command): void {
  const doc = program.command('doc').description('文档路径与命名：建目录 / 校验 / 改名 / 迁移（缺配置时自动生成 doc-placement.json）');

  doc
    .command('init')
    .description('生成默认 doc-placement.json')
    .option('--root <dir>', '项目根（默认当前目录）')
    .option('--force', '覆盖已存在配置', false)
    .option('--json', 'JSON 输出', false)
    .action((o: CommonOpt & { force?: boolean }) => {
      emit(initConfig(resolve(o.root ?? process.cwd()), o.force ?? false), o.json ?? false);
    });

  doc
    .command('name')
    .description('校验命名 / 按目录规则给建议名')
    .argument('[dirs...]', '要检查的目录（默认 docs）')
    .option('--check', '检查模式（默认即检查）', false)
    .option('--suggest', '建议模式', false)
    .option('--dir <dir>', '--suggest 用：目标目录')
    .option('--name <name>', '--suggest 用：待建议的名字')
    .option('--birthtime <file>', '--suggest 用：取该文件创建时刻')
    .option('--root <dir>', '项目根（默认当前目录）')
    .option('--config <file>', '配置文件（默认 <root>/doc-placement.json）')
    .option('--json', 'JSON 输出', false)
    .action((dirs: string[], o: NameOpt) => {
      const root = resolve(o.root ?? process.cwd());
      try {
        const { config, note } = ensureConfig(root, o.config);
        if (note) console.error(`[doc] ${note}`);
        if (o.suggest) {
          if (!o.dir || !o.name) {
            emit({ code: 2, out: [], err: ['用法：scs doc name --suggest --dir <dir> --name <name>'] }, o.json ?? false);
            return;
          }
          const rule = findRule(config, o.dir);
          if (!rule) {
            emit({ code: 2, out: [], err: [`目录不在配置里：${o.dir}`] }, o.json ?? false);
            return;
          }
          const at = o.birthtime ? stampOf(resolve(o.birthtime)) : new Date();
          const suggested = suggestName(rule, o.name, at);
          emit({ code: 0, out: [suggested], err: [], result: { name: suggested } }, o.json ?? false);
          return;
        }
        const targets = dirs.length > 0 ? dirs : ['docs'];
        const findings = targets.flatMap((d) => checkTree(d, root, config));
        if (findings.length === 0) {
          emit({ code: 0, out: [`命名检查通过（${targets.join(', ')}）`], err: [], result: { violations: 0, findings: [] } }, o.json ?? false);
        } else {
          emit(
            {
              code: 1,
              out: [],
              err: findings.map((f) => `[命名] ${f.rel}  期望：${f.expect}${f.suggest ? `  建议：${f.suggest}` : ''}`),
              result: { violations: findings.length, findings },
            },
            o.json ?? false,
          );
        }
      } catch (e) {
        emit({ code: 2, out: [], err: [e instanceof Error ? e.message : String(e)] }, o.json ?? false);
      }
    });

  doc
    .command('new')
    .description('按目录布局新建文档')
    .requiredOption('--dir <dir>', '目标目录')
    .requiredOption('--topic <kebab>', '英文短名（kebab-case）')
    .option('--template <file>', '模板文件')
    .option('--root <dir>', '项目根（默认当前目录）')
    .option('--config <file>', '配置文件（默认 <root>/doc-placement.json）')
    .option('--json', 'JSON 输出', false)
    .action((o: CommonOpt & { dir: string; topic: string; template?: string }) => {
      const root = resolve(o.root ?? process.cwd());
      try {
        const { config, note } = ensureConfig(root, o.config);
        if (note) console.error(`[doc] ${note}`);
        emit(newDoc({ root, config, dir: o.dir, topic: o.topic, ...(o.template ? { template: o.template } : {}) }), o.json ?? false);
      } catch (e) {
        emit({ code: 2, out: [], err: [e instanceof Error ? e.message : String(e)] }, o.json ?? false);
      }
    });

  doc
    .command('tree')
    .description('校验目录结构（目录带戳 + 必需文件）')
    .requiredOption('--dir <dir>', '目标目录')
    .option('--require-index', '要求目录布局为 dir-index', false)
    .option('--root <dir>', '项目根（默认当前目录）')
    .option('--config <file>', '配置文件（默认 <root>/doc-placement.json）')
    .option('--json', 'JSON 输出', false)
    .action((o: CommonOpt & { dir: string; requireIndex?: boolean }) => {
      const root = resolve(o.root ?? process.cwd());
      try {
        const { config, note } = ensureConfig(root, o.config);
        if (note) console.error(`[doc] ${note}`);
        const findings = checkTree(o.dir, root, config);
        if (o.requireIndex) {
          const rule = findRule(config, o.dir);
          if (!rule || rule.layout !== 'dir-index') {
            findings.push({ rel: o.dir, kind: 'require-index', expect: '该目录的 layout 必须是 dir-index' });
          }
        }
        emit(
          findings.length === 0
            ? { code: 0, out: [`结构检查通过（${o.dir}）`], err: [], result: { violations: 0, findings: [] } }
            : { code: 1, out: [], err: findings.map((f) => `[结构] ${f.rel}  期望：${f.expect}`), result: { violations: findings.length, findings } },
          o.json ?? false,
        );
      } catch (e) {
        emit({ code: 2, out: [], err: [e instanceof Error ? e.message : String(e)] }, o.json ?? false);
      }
    });

  doc
    .command('rename')
    .description('改名并回写引用（默认 dry-run）')
    .argument('<old>', '旧路径')
    .argument('<new>', '新路径')
    .option('--apply', '实际执行', false)
    .option('--root <dir>', '项目根（默认当前目录）')
    .option('--config <file>', '配置文件（默认 <root>/doc-placement.json）')
    .option('--json', 'JSON 输出', false)
    .action((oldPath: string, newPath: string, o: CommonOpt & { apply?: boolean }) => {
      const root = resolve(o.root ?? process.cwd());
      try {
        const { config, note } = ensureConfig(root, o.config);
        if (note) console.error(`[doc] ${note}`);
        emit(renameDoc({ root, config, oldPath, newPath, apply: o.apply ?? false }), o.json ?? false);
      } catch (e) {
        emit({ code: 2, out: [], err: [e instanceof Error ? e.message : String(e)] }, o.json ?? false);
      }
    });

  doc
    .command('migrate')
    .description('批量补时间戳 / 单文件转目录（默认 dry-run）')
    .option('--dir <dir>', '目录（可重复）', collect, [] as string[])
    .option('--apply', '实际执行', false)
    .option('--root <dir>', '项目根（默认当前目录）')
    .option('--config <file>', '配置文件（默认 <root>/doc-placement.json）')
    .option('--json', 'JSON 输出', false)
    .action((o: CommonOpt & { dir: string[]; apply?: boolean }) => {
      const root = resolve(o.root ?? process.cwd());
      try {
        if (o.dir.length === 0) {
          emit({ code: 2, out: [], err: ['用法：scs doc migrate --dir <目录> [--dir <目录>...] [--apply]'] }, o.json ?? false);
          return;
        }
        const { config, note } = ensureConfig(root, o.config);
        if (note) console.error(`[doc] ${note}`);
        emit(migrateDocs({ root, config, dirs: o.dir, apply: o.apply ?? false }), o.json ?? false);
      } catch (e) {
        emit({ code: 2, out: [], err: [e instanceof Error ? e.message : String(e)] }, o.json ?? false);
      }
    });
}
```

## 2 `scs` 侧：`src/commands/doc.test.ts`

```ts
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, checkTree, initConfig, migrateDocs, newDoc } from './doc.js';

function repo(): string {
  const root = mkdtempSync(join(tmpdir(), 'scs-doc-'));
  for (const d of ['docs/prd', 'docs/handoffs', 'docs/research']) mkdirSync(join(root, d), { recursive: true });
  return root;
}

describe('scs doc', () => {
  it('init 生成默认配置', () => {
    const root = repo();
    const r = initConfig(root, false);
    expect(r.code).toBe(0);
    const file = join(root, 'doc-placement.json');
    expect(existsSync(file)).toBe(true);
    expect(JSON.parse(readFileSync(file, 'utf8')).rules.length).toBe(DEFAULT_CONFIG.rules.length);
  });

  it('new 按 dir-index 建目录 + index.md', () => {
    const root = repo();
    const r = newDoc({ root, config: DEFAULT_CONFIG, dir: 'docs/prd', topic: 'my-topic' });
    expect(r.code).toBe(0);
    const rel = (r.result as { path: string }).path;
    expect(rel).toMatch(/^docs\/prd\/\d{14}-my-topic\/index\.md$/);
    expect(existsSync(join(root, rel))).toBe(true);
  });

  it('tree 抓出缺 index 的目录', () => {
    const root = repo();
    mkdirSync(join(root, 'docs/prd/20260101000000-no-index'), { recursive: true });
    const findings = checkTree('docs/prd', root, DEFAULT_CONFIG);
    expect(findings.some((f) => f.kind === 'dir-missing-file')).toBe(true);
  });

  it('migrate 把单文件 PRD 转成目录 + index.md', () => {
    const root = repo();
    writeFileSync(join(root, 'docs/prd/20260101000000-old.md'), '# old\n', 'utf8');
    const r = migrateDocs({ root, config: DEFAULT_CONFIG, dirs: ['docs/prd'], apply: true });
    expect(r.code).toBe(0);
    expect(existsSync(join(root, 'docs/prd/20260101000000-old/index.md'))).toBe(true);
  });

  it('new 拒绝中文主题名', () => {
    const root = repo();
    const r = newDoc({ root, config: DEFAULT_CONFIG, dir: 'docs/prd', topic: '中文' });
    expect(r.code).toBe(2);
  });
});
```

## 3 `scs` 侧：`src/commands/program.ts`（改动）

```ts
import { registerDocCommands } from './commands/doc.js';
import { registerEvalCommands } from './commands/eval.js';
import { registerHelpCommand } from './commands/help.js';
```

```ts
  registerTimeCommand(program);
  registerLedgerCommands(program);
  registerCheckCommands(program);
  registerDocCommands(program);
  registerEvalCommands(program);
```

## 4 `scs` 侧：`src/registry.ts`（新增 META）

```ts
  'doc init': {
    returns: { type: 'json' },
    exitCodes: { 0: '成功', 1: '配置已存在', 2: '用法或写入错' },
    examples: ['scs doc init --root <项目根>', 'scs doc init --root <项目根> --force'],
    sideEffects: 'write',
  },
  'doc name': {
    returns: { type: 'json' },
    exitCodes: { 0: '通过', 1: '有不合格项', 2: '用法或输入错' },
    examples: ['scs doc name --check docs', 'scs doc name --suggest --dir docs/prd --name my-topic'],
    sideEffects: 'read',
  },
  'doc new': {
    returns: { type: 'json' },
    exitCodes: { 0: '成功', 1: '目标已存在', 2: '用法或输入错' },
    examples: ['scs doc new --dir docs/prd --topic my-topic --template <模板>'],
    sideEffects: 'write',
  },
  'doc tree': {
    returns: { type: 'json' },
    exitCodes: { 0: '通过', 1: '有不合格项', 2: '用法或输入错' },
    examples: ['scs doc tree --dir docs/prd --require-index'],
    sideEffects: 'read',
  },
  'doc rename': {
    returns: { type: 'json' },
    exitCodes: { 0: '成功（dry-run 也算）', 1: '有同名冲突', 2: '用法或输入错' },
    examples: ['scs doc rename docs/prd/a.md docs/prd/b.md', 'scs doc rename docs/prd/a.md docs/prd/b.md --apply'],
    sideEffects: 'write',
  },
  'doc migrate': {
    returns: { type: 'json' },
    exitCodes: { 0: '成功（dry-run 也算）', 1: '有冲突', 2: '用法或输入错' },
    examples: ['scs doc migrate --dir docs/prd', 'scs doc migrate --dir docs/prd --apply'],
    sideEffects: 'write',
  },
```

## 5 本仓：`doc-placement.json`

```json
{
  "rules": [
    { "dir": "docs/prd", "stamp": "datetime14", "layout": "dir-index", "index": "index.md" },
    { "dir": "docs/research", "stamp": "datetime14", "layout": "dir-index", "index": "index.md" },
    { "dir": "docs/handoffs", "stamp": "date", "layout": "file" },
    { "dir": "docs/superpowers/specs", "stamp": "date", "layout": "file" },
    { "dir": "docs/superpowers/plans", "stamp": "date", "layout": "file" },
    { "dir": "docs/devworkflows", "stamp": "datetime14", "layout": "dir-fixed", "file": "gate-record.md" },
    { "dir": "docs/reports", "stamp": "free", "layout": "free" }
  ]
}
```

## 6 使用说明

- 这些代码是 **B0 的输入**，不是已落盘实现；B0 开工时从本文件复制到 `d:\Seed\skill-common-script`。
- `doc-placement.json` 是 **B0 的本仓产物**；B0 验收后才生效。
- 若实现中发现 TS strict / commander 类型问题，按实现调整，不改接口与默认配置语义。
