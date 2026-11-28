// CLI 契约冻结：读 data/golden/cli-contract/*.json，逐场景跑命令并比对。
// 契约只锁稳定面：exit code、stdout/stderr 关键串、JSON 键；不锁易变的计数行。
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'

const DIR = join(REPO, 'data', 'golden', 'cli-contract')
const files = existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith('.json')).sort() : []
if (files.length === 0) {
  console.error(`[cli-contract] 没有契约文件：${DIR}`)
  process.exitCode = 1
} else {
  let total = 0
  let failed = 0
  for (const file of files) {
    const contract = JSON.parse(readFileSync(join(DIR, file), 'utf8'))
    const command = resolve(REPO, contract.command)
    for (const sc of contract.scenarios ?? []) {
      total += 1
      const tmp = mkdtempSync(join(tmpdir(), 'cli-contract-'))
      try {
        for (const [rel, content] of Object.entries(sc.files ?? {})) {
          const p = join(tmp, rel)
          mkdirSync(dirname(p), { recursive: true })
          writeFileSync(p, String(content), 'utf8')
        }
        const args = (sc.args ?? []).map((a) => String(a).replaceAll('{tmp}', tmp))
        const cwd = sc.cwd === 'temp' ? tmp : REPO
        const r = spawnSync(process.execPath, [command, ...args], { cwd, encoding: 'utf8', env: { ...process.env, ...(sc.env ?? {}) } })
        const out = r.stdout ?? ''
        const err = r.stderr ?? ''
        const problems = []
        if (r.status !== sc.exitCode) problems.push(`exit ${r.status} != ${sc.exitCode}`)
        for (const s of sc.stdoutIncludes ?? []) if (!out.includes(s)) problems.push(`stdout 缺 ${JSON.stringify(s)}`)
        for (const re of sc.stdoutMatches ?? []) if (!new RegExp(re, 'm').test(out)) problems.push(`stdout 不匹配 /${re}/`)
        for (const s of sc.stdoutNotIncludes ?? []) if (out.includes(s)) problems.push(`stdout 不应含 ${JSON.stringify(s)}`)
        for (const s of sc.stderrIncludes ?? []) if (!err.includes(s)) problems.push(`stderr 缺 ${JSON.stringify(s)}`)
        for (const re of sc.stderrMatches ?? []) if (!new RegExp(re, 'm').test(err)) problems.push(`stderr 不匹配 /${re}/`)
        for (const s of sc.stderrNotIncludes ?? []) if (err.includes(s)) problems.push(`stderr 不应含 ${JSON.stringify(s)}`)
        if (sc.jsonKeys) {
          try {
            const j = JSON.parse(out)
            for (const k of sc.jsonKeys) if (!(k in j)) problems.push(`JSON 缺键 ${k}`)
          } catch (e) {
            problems.push(`stdout 不是合法 JSON：${e.message}`)
          }
        }
        if (problems.length) {
          failed += 1
          console.error(`FAIL ${file} ${sc.id}: ${problems.join(' | ')}`)
          console.error(`  exit=${r.status}\n  stdout=${out.slice(0, 400)}\n  stderr=${err.slice(0, 400)}`)
        } else {
          console.log(`ok ${file} ${sc.id}`)
        }
      } finally {
        rmSync(tmp, { recursive: true, force: true })
      }
    }
  }
  console.log(`cli-contract ${total - failed}/${total} ok`)
  if (failed > 0) process.exitCode = 1
}
