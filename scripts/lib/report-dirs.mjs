// 报告轮目录统一发现：新三层 `<rule>/<version>/<roundId>/` 与 legacy 平铺 `<stamp>-<rule>-four-dim/`。
// 单源供 rule-eval-state / rule-clean / rule-report 共用，禁止各处再写 `endsWith('-'+rule+'-four-dim')`。
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const isDir = (p) => existsSync(p) && statSync(p).isDirectory()
const listDirs = (p) => (isDir(p) ? readdirSync(p).filter((n) => isDir(join(p, n))) : [])
const hasReport = (p) => isDir(p) && readdirSync(p).some((f) => /^rule-four-dim-report-.*\.md$/.test(f))
const isRoundDir = (p) => hasReport(p) || isDir(p) && readdirSync(p).includes('run.json')

/** @returns {{ path: string, roundId: string, version: string|null, layout: 'new'|'legacy' }[]} 按 roundId 升序 */
export function reportRoundDirs(root, rule) {
  const base = join(root, 'docs', 'reports', 'evaluation', 'rule')
  const out = []
  for (const name of listDirs(base)) {
    const p = join(base, name)
    if (name === rule) {
      for (const version of listDirs(p)) {
        for (const roundId of listDirs(join(p, version))) {
          const rp = join(p, version, roundId)
          if (isRoundDir(rp)) out.push({ path: rp, roundId, version, layout: 'new' })
        }
      }
    } else if (name.endsWith(`-${rule}-four-dim`)) {
      out.push({ path: p, roundId: name, version: null, layout: 'legacy' })
    }
  }
  return out.sort((a, b) => a.roundId.localeCompare(b.roundId))
}
