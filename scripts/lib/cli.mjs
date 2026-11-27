// CLI 样板单源：带退出码的错误、必填校验、`--name value` 旗标解析、主模块判定。
// 为什么要有这一份：fail 曾 11 份、旗标解析 16 份、主模块判定 6 种写法（含 endsWith 这么判不稳的），
// 退出码语义（2 = 输入错 / 1 = 判定红）只能靠每处自己对齐；改口径必然漂移。
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** 输入错统一走 exitCode 2：调用方拿到 e.exitCode 直接当进程退出码；第三个参数给机器可判的错误码 */
export function fail(exitCode, message, code) {
  const e = new Error(message)
  e.exitCode = exitCode
  if (code !== undefined) e.code = code
  return e
}

/** 必填旗标：缺一个即 exit 2（消息与各脚本既有的「必须给 --x」保持一字不差） */
export const need = (flags, names) => {
  for (const n of names) if (!flags[n]) throw fail(2, `必须给 --${n}`)
}

/**
 * 解析 `--name value`：booleanFlags 视为开关（不取值），repeatable 累积成数组，其余取单值。
 * 缺值（含后面紧跟另一个 --flag）与非 `--` 起头的裸参数一律 exit 2。
 * onUnknown(bare, raw) 给调用方做额外拒绝（如 wrap-answer 的 --conclusion* 红线）。
 */
export function parseFlags(argv, { booleanFlags = [], repeatable = [], onUnknown } = {}) {
  const bools = new Set(booleanFlags)
  const reps = new Set(repeatable)
  const flags = {}
  for (let i = 0; i < argv.length; i += 1) {
    const name = argv[i]
    if (!name.startsWith('--')) throw fail(2, `未知参数：${name}`)
    const bare = name.slice(2)
    if (onUnknown) onUnknown(bare, name)
    if (bools.has(bare)) {
      flags[bare] = true
      continue
    }
    const value = argv[i + 1]
    if (value === undefined || value.startsWith('--')) throw fail(2, `${name} 缺值`)
    if (reps.has(bare)) (flags[bare] ??= []).push(value)
    else flags[bare] = value
    i += 1
  }
  return flags
}

/** `--x '<json>'`：坏 JSON 即 exit 2，消息带旗标名 */
export function parseJsonFlag(value, name) {
  try {
    return JSON.parse(value)
  } catch {
    throw fail(2, `--${name} 不是合法 JSON`)
  }
}

/**
 * 当前模块是否被直接执行（被 import 时为 false）。
 * 必须由调用方传 `import.meta.url`：本文件里的 import.meta 指向 lib/cli.mjs 自身，不能拿来当默认值。
 * 需要 realpath 归一（Windows 盘符大小写 / junction）的脚本仍各备一份，不在本函数里猜。
 */
export function isMainModule(importMetaUrl) {
  try {
    return Boolean(importMetaUrl) && Boolean(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(importMetaUrl)
  } catch {
    return false
  }
}
