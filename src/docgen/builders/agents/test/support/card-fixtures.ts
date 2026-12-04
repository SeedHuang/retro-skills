// 卡面相关测试的**共享夹具**（plan Task 6 / 计划门 P2-2：一处实现、多文件 import，不得复制第二份）。
// P5 后消费方：`rule-render.test.mjs`（coldRepo / runCli）。
// helper 口径：`runNode` / `runCli` / `coldRepo`（mkdtemp 副本）。
import { existsSync, mkdirSync, cpSync, mkdtempSync, rmSync, writeFileSync, unlinkSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync, spawnSync } from 'node:child_process'

const HERE = dirname(fileURLToPath(import.meta.url))
export const REPO = join(HERE, '..', '..', '..', '..', '..', '..')

// 夹具临时根放在仓库所在盘、但**必须在仓库树之外**。
// 为什么不在仓库内（如 tmp/）：副本没有 .git，git 会向上找到真仓库，`git status` 于是看到真仓未提交改动，
// 「工作区干净才写盘」的用例会被误判成 DirtyWorkTree（本仓实测踩过：3 个写盘用例直接红）。
// 为什么不用系统 %TEMP%：一次 coldRepo 写 1747 个文件（21.5 MB），全量里写十几次；
// 实测解包 系统盘 463 ms / 仓库盘 199 ms，且会把 C 盘活动时间打满。
// 需要换位置用 COLD_REPO_TMP 覆盖（CI 可指到临时盘，同样要求「不在任何 git 仓库树内」）。
const TMP_ROOT = process.env.COLD_REPO_TMP || join(REPO, '..', '.cold-repo-tmp')
mkdirSync(TMP_ROOT, { recursive: true })

// 中断兜底清扫（用户口径：每次开跑先查残留，有就清）：进程被 Ctrl+C / 超时杀掉时 finally 不会执行，
// 实测历史残留曾累积到 108 个目录 / 1.75 GB。
// 为什么不能「无条件全删」：全量时会并行跑 8 个测试进程，各自都 import 本模块；A 启动就把目录删空，
// 会把 B 正在使用的副本删掉，造成偶发失败。所以判据是「确定不属于活着的进程」：
//   ① 目录名带属主 pid（s2-tc-<pid>-xxxx）：pid 已不存在 → 立刻删（不用等）；
//   ② 兜底保留「两小时前」的年龄判据（pid 被复用时会命中这条，不会漏）。
const STALE_MS = 2 * 60 * 60 * 1000
const pidAlive = (pid: number) => {
  try { process.kill(pid, 0); return true } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM' }
}
for (const ent of readdirSync(TMP_ROOT, { withFileTypes: true })) {
  const p = join(TMP_ROOT, ent.name)
  try {
    const owner = /^s2-tc-(\d+)-/.exec(ent.name)
    const orphan = owner ? !pidAlive(Number(owner[1])) : false
    const tooOld = Date.now() - statSync(p).mtimeMs > STALE_MS
    if (orphan || tooOld) rmSync(p, { recursive: true, force: true })
  } catch { /* 并发用例可能刚删掉，忽略 */ }
}

// 子进程跑 node（副本内重渲染一律走这里：模板加载即固化，同进程改副本后重渲恒绿）
export const runNode = (args: string[], cwd: string = REPO, env: Record<string, string> | null = null) => {
  const r = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', env: env ? { ...process.env, ...env } : process.env })
  return { code: r.status ?? -1, out: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}
export const runCli = (args: string[], cwd: string = REPO, env: Record<string, string> | null = null) => runNode(['src/docgen/builders/agents/cli.ts', ...args], cwd, env)

interface RunResult { code: number; out: string }

interface ColdRepoOptions {
  mutate?: ((copy: string) => void) | null
  args?: string[]
  verify?: ((copy: string, r: RunResult) => void) | null
  env?: Record<string, string> | null
  keepGit?: boolean
}

// 批量复制：把文件清单交给 tar 一次打包再解开，替代「逐文件 cpSync」。
// 为什么：逐文件复制 1747 个文件实测约 3.0 秒（每个新文件都要一次创建 + 杀软扫描），
// 同样的清单走 `tar -cf` + `tar -xf` 实测约 0.74 秒（打包 0.30 + 解包 0.44），是本夹具的主要耗时点。
// 失败（tar 不存在 / 清单里有并发删除的文件 / 权限问题）一律返回 false，交由调用方回退逐文件复制。
const bulkCopy = (files: string[], dest: string): boolean => {
  const stamp = `${process.pid}-${Date.now()}`
  const listFile = join(TMP_ROOT, `coldrepo-files-${stamp}.txt`)
  const tarFile = join(TMP_ROOT, `coldrepo-${stamp}.tar`)
  try {
    writeFileSync(listFile, files.join('\n'), 'utf8')
    // 不用 `--ignore-failed-read`：Windows 自带的 bsdtar 不支持该选项（会直接失败并退回逐文件复制）。
    // 清单快照与打包之间若真有文件被并发删掉，pack 会非 0 退出 → 返回 false → 调用方回退逐文件复制（该路径容忍 ENOENT）。
    const pack = spawnSync('tar', ['-C', REPO, '-cf', tarFile, '-T', listFile], { encoding: 'utf8' })
    if (pack.status !== 0) return false
    const unpack = spawnSync('tar', ['-xf', tarFile, '-C', dest], { encoding: 'utf8' })
    return unpack.status === 0
  } catch {
    return false
  } finally {
    try { unlinkSync(tarFile) } catch { /* 没生成就算了 */ }
    try { unlinkSync(listFile) } catch { /* 同上 */ }
  }
}

// 临时副本（同 `src/docgen/builders/agents/acceptance/cold-run.mjs` 的做法）：已跟踪 + 未跟踪未忽略文件一起复制。
export const coldRepo = ({ mutate = null, args = ['gate'], verify = null, env = null, keepGit = false }: ColdRepoOptions = {}): RunResult => {
  // 目录名带属主 pid：中断后下次开跑时，别的进程能据此判断「属主已死」并立刻清掉
  const copy = mkdtempSync(join(TMP_ROOT, `s2-tc-${process.pid}-`))
  const list = (argv: string[]) => execFileSync('git', ['-c', 'core.quotePath=false', ...argv], { cwd: REPO, encoding: 'utf8' })
    .trim().split(/\r?\n/).filter((f) => f && !f.startsWith('.git/'))
  // docs/ 不进副本：它占 21.5 MB 里的 17.3 MB、1747 个文件里的 768 个，而被测命令（gate / generate）
  // 只读 data/、output/、skills/、src/。排除后每次复制约 4.2 MB / 979 个文件，全量累计写盘约 300 MB → 60 MB。
  const files = [...new Set([...list(['ls-files']), ...list(['ls-files', '--others', '--exclude-standard'])])]
    .filter((f) => !f.startsWith('docs/'))
  if (!bulkCopy(files, copy)) {
    // 回退路径：逐文件复制（目录只 mkdir 一次；文件不存在时 cpSync 抛 ENOENT，与快照语义一致）
    const madeDirs = new Set<string>()
    for (const f of files) {
      const dst = join(copy, f)
      const dir = dirname(dst)
      if (!madeDirs.has(dir)) { mkdirSync(dir, { recursive: true }); madeDirs.add(dir) }
      try { cpSync(join(REPO, f), dst) } catch (e) { if (e && (e as NodeJS.ErrnoException).code === 'ENOENT') continue; throw e }
    }
  }
  if (keepGit) cpSync(join(REPO, '.git'), join(copy, '.git'), { recursive: true })
  // 生成物 output/ 已被 .gitignore 覆盖（Q-1），上面的清单里没有它 → 按目录单独带过去，
  // 否则副本仓缺 output/{agents,rules}，gate 会把每份产物都判成 DanglingBaselineEntry。
  for (const sub of ['agents', 'rules']) {
    const srcDir = join(REPO, 'output', sub)
    if (existsSync(srcDir)) cpSync(srcDir, join(copy, 'output', sub), { recursive: true })
  }
  // 共享库是 file: 依赖，默认在 node_modules（.gitignore 内）；副本仓也要能解析 render 兼容层。
  const libSrc = join(REPO, 'node_modules', '@seedhuang/retro-skills-utils')
  if (existsSync(libSrc)) {
    const libDst = join(copy, 'node_modules', '@seedhuang/retro-skills-utils')
    mkdirSync(libDst, { recursive: true })
    cpSync(join(libSrc, 'package.json'), join(libDst, 'package.json'))
    cpSync(join(libSrc, 'dist'), join(libDst, 'dist'), { recursive: true })
  }
  if (mutate) mutate(copy)
  const r = runCli(args, copy, env ?? null)
  try { if (verify) verify(copy, r) } finally { rmSync(copy, { recursive: true, force: true }) }
  return r
}
