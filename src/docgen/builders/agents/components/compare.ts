// compare.mjs —— docgen 纯组件：buffer 比较 / 环境检查 / 路径越界判定 / render 纯度探针。
// Ruling S12 例外：本文件允许 import node:fs（existsSync / realpathSync），
// assertInside 的 realpath 复判（P1 TC-065 junction 防御）必须保留。其余组件保持零 fs。
import { existsSync, realpathSync } from 'node:fs'; // Ruling S12 例外
import { resolve, relative, isAbsolute, sep, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareBuffers, diffSet } from '@seedhuang/retro-skills-utils/diff';
import type { ValueRecord } from '../../../models/shared/operators.ts';

export { compareBuffers, diffSet };

function fail(code: string, fields: ValueRecord = {}): never {
  const e = new Error(code) as Error & { code: string };
  e.code = code;
  Object.assign(e, fields);
  throw e;
}

// compareBuffers / diffSet 的实现已迁至 @seedhuang/retro-skills-utils/diff。

// ImpureRender 静态扫描：render 模块图固定，源码级禁止任何 fs 模块导入。
// 运行时探针无法 patch node:fs/promises 的 ESM 命名导出（实测 read-only、configurable=false），
// 因此用静态扫描兜底：命中 fs / fs/promises 的导入语句即判 ImpureRender。
const FS_IMPORT_RE = /(?:from\s*['"]|require\(\s*['"])(?:node:)?fs(?:\/promises)?['"]/;

function isOutside(base: string, target: string): boolean {
  const rel = relative(base, target);
  if (rel === '') return true;
  if (isAbsolute(rel)) return true;
  return rel === '..' || rel.startsWith(`..${sep}`);
}

function safeRealpath(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return resolve(path);
  }
}

/**
 * spec §7.1：path.relative 判定 + 最近已存在祖先的 realpath 复判。
 * kind = 'input' → InvalidInputPath；kind = 'output' → InvalidOutputPath。
 * 返回解析后的绝对路径；越界直接抛错（exitCode 2）。
 */
export function assertInside(root: string, input: string, kind: 'input' | 'output' = 'input'): string {
  const code = kind === 'output' ? 'InvalidOutputPath' : 'InvalidInputPath';
  const abs = resolve(input);
  const resolvedRoot = resolve(root);

  if (isOutside(resolvedRoot, abs)) {
    fail(code, { path: abs, exitCode: 2 });
  }

  // 输出文件往往尚不存在：从 abs 向上找最近的已存在祖先做 realpath 复判，防 junction / symlink / 大小写。
  let probe = abs;
  while (!existsSync(probe)) {
    const parent = dirname(probe);
    if (parent === probe) break;
    probe = parent;
  }
  const realRoot = safeRealpath(resolvedRoot);
  const realProbe = safeRealpath(probe);
  const reconstructed = resolve(realProbe, relative(probe, abs));
  if (isOutside(realRoot, reconstructed)) {
    fail(code, { path: abs, exitCode: 2 });
  }

  return abs;
}

/**
 * spec §6.2（按输入角色）：BOM → CR → 非法 UTF-8 → 末尾恰一个 \n。
 * generated 副本是比对对象，不预检。
 */
export function checkEnvironment(buffer: Buffer | string, role: string, path?: string): null {
  if (role === 'generated') return null;
  if (!['target', 'template', 'baseline'].includes(role)) {
    fail('InvalidArgs', {
      reason: 'invalid-role',
      message: `未知的环境角色：${role}`,
      exitCode: 2,
      role,
    });
  }

  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(String(buffer), 'utf8');
  const error = (violation: string) => {
    const fields: ValueRecord = { violation, role, exitCode: 2 };
    if (path !== undefined) fields.path = path;
    fields.message = `EnvironmentEOL（violation=${violation}，role=${role}）`;
    fail('EnvironmentEOL', fields);
  };

  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    error('BOM');
  }
  if (buf.includes(0x0d)) {
    error('CR');
  }
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    error('INVALID_UTF8');
  }
  if (buf.length === 0 || buf[buf.length - 1] !== 0x0a) {
    error('NO_TRAILING_NEWLINE');
  }
  if (buf.length > 1 && buf[buf.length - 2] === 0x0a) {
    error('TRAILING_NEWLINE');
  }

  return null;
}

// 运行时打补丁需要可变视图：node:fs 的 ESM 命名空间导出在类型上是只读的，补丁点只能按字典形态索引。
// 被替换的成员只用「转发实参 + 返回 void」两面表示（`void` 返回位对任何实现都兼容；实参只看首参，其余原样转发）。
type FsArg = string | URL | object | number | boolean | undefined
type FsProbeFn = (this: object, ...args: FsArg[]) => void
/** 探针只碰这五个同步/流式读 API 与 `promises` 的两个异步读 API，其余 fs 导出不参与 */
interface MutableFs {
  readFileSync?: FsProbeFn
  openSync?: FsProbeFn
  readFile?: FsProbeFn
  open?: FsProbeFn
  createReadStream?: FsProbeFn
  promises: { readFile?: FsProbeFn; open?: FsProbeFn }
}

/** 被补丁的成员名（写死，与 `MutableFs` 逐项对应；运行期按此顺序挂探针） */
const PATCHED_FS = ['readFileSync', 'openSync', 'readFile', 'open', 'createReadStream'] as const

/**
 * spec §5.5：在 fn 执行期间替换 fs 读取 API；命中 forbiddenPaths → ImpureRender。
 * finally 恢复原函数（探针只包住 render，不包模板读取与比较）。
 */
export async function withReadProbe<T>(fn: () => T | Promise<T>, forbiddenPaths: string[] = [], pureSources: string[] = []): Promise<T> {
  // 静态扫描先行：模块图的 fs 导入无法被运行时 patch 拦截（node:fs/promises 命名导出只读）。
  for (const source of pureSources) {
    if (FS_IMPORT_RE.test(source)) {
      fail('ImpureRender', {
        path: '(static)',
        exitCode: 1,
        message: 'ImpureRender：render 源码静态含 fs 模块导入，无法保证纯度（fs/promises 的命名导出不可 patch，必须走静态扫描）',
      });
    }
  }

  const fsDefault = (await import('node:fs')).default as MutableFs;
  const forbidden = new Set(forbiddenPaths.map((item) => resolve(item)));
  const originals: [(typeof PATCHED_FS)[number], FsProbeFn][] = [];

  const checkPath = (path: FsArg) => {
    if (typeof path !== 'string' && !(path instanceof URL)) return;
    const abs = path instanceof URL ? fileURLToPath(path) : resolve(path);
    if (forbidden.has(abs)) {
      fail('ImpureRender', {
        path: abs,
        exitCode: 1,
        message: `ImpureRender：render 读取了禁止路径 ${abs}`,
      });
    }
  };

  for (const name of PATCHED_FS) {
    const original = fsDefault[name];
    if (typeof original !== 'function') continue;
    fsDefault[name] = function probed(this: object, path: FsArg, ...rest: FsArg[]) {
      checkPath(path);
      return original.call(this, path, ...rest);
    };
    originals.push([name, original]);
  }

  const promises = fsDefault.promises;
  const originalPromisesRead = promises && promises.readFile;
  if (typeof originalPromisesRead === 'function') {
    promises.readFile = function probed(this: object, path: FsArg, ...rest: FsArg[]) {
      checkPath(path);
      return originalPromisesRead.call(this, path, ...rest);
    };
  }
  const originalPromisesOpen = promises && promises.open;
  if (typeof originalPromisesOpen === 'function') {
    promises.open = function probed(this: object, path: FsArg, ...rest: FsArg[]) {
      checkPath(path);
      return originalPromisesOpen.call(this, path, ...rest);
    };
  }

  try {
    return await fn();
  } finally {
    for (const [name, original] of originals) fsDefault[name] = original;
    if (typeof originalPromisesRead === 'function') promises.readFile = originalPromisesRead;
    if (typeof originalPromisesOpen === 'function') promises.open = originalPromisesOpen;
  }
}
