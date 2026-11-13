// 兼容入口：实现已迁 builders/cli.mjs（spec §6 / M2 收口）。保留一个版本的 re-export。
export * from '../cli.mjs'

import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { main } from '../cli.mjs'

// Ruling S13：入口守卫禁路径字符串比较——realpathSync 双归一（win32 大小写不敏感）
function isMain() {
  try {
    const a = realpathSync(process.argv[1])
    const b = realpathSync(fileURLToPath(import.meta.url))
    return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b
  } catch { return false }
}
if (isMain()) process.exitCode = main(process.argv.slice(2))
