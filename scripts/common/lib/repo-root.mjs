// repo-root.mjs —— 仓库根定位单源（spec §6.1）
// 规则：从 startUrl 所在目录向上找第一个含 package.json 的目录；找不到抛错。
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export function findRepoRoot(startUrl = import.meta.url) {
  let dir = dirname(fileURLToPath(startUrl))
  for (;;) {
    if (existsSync(join(dir, 'package.json'))) return dir
    const parent = resolve(dir, '..')
    if (parent === dir) throw new Error(`找不到仓库根：从 ${dirname(fileURLToPath(startUrl))} 向上未发现 package.json`)
    dir = parent
  }
}

export const REPO = findRepoRoot()
