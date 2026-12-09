// 输入指纹：把「一次 check 读到的全部输入」压成一个 sha256（fps），供运行账本判断「这次输入是否与上次逐字节相同」。
// 为什么每个分量都要进：指纹漏一项 = 输入变了却复用上次结论 = 假绿；所以下面八项都是 check 真实依赖的输入。
// 为什么每个 diff 路径还要再取 size+sha256：`git status --porcelain` 只给「有变化」的路径集，同一路径两次改动
// 的文本完全相同，只靠 porcelain 无法区分「改了」和「改回去了」。
import { createHash } from 'node:crypto'
import { execFileSync, execSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, sep } from 'node:path'

// 每轮 check 开跑即重写、每行都带 RUN_ID 的文件：纳入会让指纹永不命中（plan §3.1）
const EXCLUDED_PATH = 'output/registry/findings.jsonl'
// 唯一运行时依赖：它的版本决定 scs 的行为，而它被 .gitignore 排除、不在 rev-parse HEAD 里
const UTILS_PKG = 'node_modules/@seedhuang/retro-skills-utils/package.json'
// 拼接顺序固定：parts 的键序就是指纹的输入序，改序会让所有历史 fps 作废
const PART_KEYS = ['head', 'status', 'node', 'scs', 'utils', 'session', 'output', 'date']

const sha256 = (data) => createHash('sha256').update(data).digest('hex')

// 指纹里的路径一律用 '/'：Windows 与 POSIX 下同一棵树必须算出同一个 fps
const toPosix = (p) => p.split(sep).join('/')

// 用本地日期：check 的输入里有「当天」的语义（跨日失效），UTC 会让东八区的前 8 小时算成前一天
function ymd(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function git(root, args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    maxBuffer: 64 * 1024 * 1024, // 大仓的 -uall 输出可达数 MB，默认 1 MB 会被截断
  })
}

// 用 -z 而不是逐行解析：路径含空格/中文时逐行输出会被引号与转义包住，且受 core.quotepath 影响
function statusEntries(root) {
  const fields = git(root, ['status', '--porcelain', '-uall', '-z']).split('\0')
  const rows = []
  for (let i = 0; i < fields.length; i += 1) {
    const field = fields[i]
    if (field.length < 4) continue
    const code = field.slice(0, 2)
    const path = field.slice(3)
    if (toPosix(path) !== EXCLUDED_PATH) rows.push({ path, deleted: code.includes('D') })
    // -z 把重命名/复制的原路径放在下一个字段：原路径已从磁盘消失，按 deleted 计入后跳过该字段
    if (code[0] === 'R' || code[0] === 'C') {
      const origin = fields[i + 1]
      if (origin && toPosix(origin) !== EXCLUDED_PATH) rows.push({ path: origin, deleted: true })
      i += 1
    }
  }
  return rows
}

// 单个路径的 [path|size|sha256]；已删除的路径磁盘上不存在，读文件会抛错，只按 deleted 计
function entryLine(root, rel, deleted) {
  if (deleted) return `${rel}|deleted`
  try {
    const st = statSync(join(root, rel))
    if (!st.isFile()) return `${rel}|${st.isDirectory() ? 'dir' : 'other'}`
    return `${rel}|${st.size}|${sha256(readFileSync(join(root, rel)))}`
  } catch {
    // porcelain 之后文件又被删掉（并发写盘）：记 missing 而不是抛错，否则整个指纹不可用
    return `${rel}|missing`
  }
}

// output/ 递归列出所有文件（相对路径、排序）：读目录顺序不保证稳定，不排序会让同一棵树算出两个 fps
function walkFiles(root, relDir) {
  const out = []
  const walk = (rel) => {
    let items
    try {
      items = readdirSync(join(root, rel), { withFileTypes: true })
    } catch {
      return // output/ 不存在：该分量记空，不是 error
    }
    for (const item of items) {
      const child = `${rel}/${item.name}`
      if (item.isDirectory()) walk(child)
      else if (item.isFile()) out.push(child)
    }
  }
  walk(relDir)
  return out.sort()
}

function topDirNames(root, relDir) {
  try {
    return readdirSync(join(root, relDir), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort()
      .join(',')
  } catch {
    return '' // `.session` 不存在按空计（首次运行时还没建）
  }
}

function scsVersion() {
  const opts = { encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }
  try {
    return execFileSync('scs', ['--version'], opts).trim() || 'unknown'
  } catch {
    // Windows 上 `scs` 只有 .cmd/.ps1 垫片，CreateProcess 解析不到；退回 shell 形态（命令字面固定，无注入面）
    try {
      return execSync('scs --version', opts).trim() || 'unknown'
    } catch {
      return 'unknown' // 未安装 scs 不算 error：其余段照常可跑，指纹只需稳定区分「有版本」与「无」
    }
  }
}

/**
 * 算一次输入指纹。
 * @param {{root?: string, now?: () => Date}} [opts]
 * @returns {{fps: string | null, fpsDate: string, parts: Record<string, string>, error: string | null}}
 *   fps 为 64 位小写十六进制 sha256；error 非空时 fps 为 null（调用方不得复用上次结果）
 */
export function computeFps({ root, now = () => new Date() } = {}) {
  const base = root ?? process.cwd()
  const fpsDate = ymd(now())

  let head
  try {
    head = git(base, ['rev-parse', 'HEAD']).trim()
  } catch {
    return { fps: null, fpsDate, parts: {}, error: `git 不可用或 ${base} 不是 git 仓：git rev-parse HEAD 失败` }
  }

  const statusLines = statusEntries(base)
    .map((row) => entryLine(base, toPosix(row.path), row.deleted))
    .sort()

  let utils
  try {
    utils = sha256(readFileSync(join(base, UTILS_PKG)))
  } catch {
    utils = 'no-utils' // 依赖未安装：记固定标记，避免「没装」与「装了别的版本」互相误判
  }

  const outputLines = walkFiles(base, 'output')
    .filter((rel) => rel !== EXCLUDED_PATH)
    .map((rel) => entryLine(base, rel, false))

  const parts = {
    head,
    status: sha256(statusLines.join('\n')),
    // 与 `node --version` 同值，但取的是「正在跑 check 的这个解释器」，不会因 PATH 上的另一个 node 而漂移
    node: process.version,
    scs: scsVersion(),
    utils,
    session: topDirNames(base, '.session'),
    output: sha256(outputLines.join('\n')),
    date: fpsDate,
  }

  return { fps: sha256(PART_KEYS.map((k) => `${k}=${parts[k]}`).join('\n')), fpsDate, parts, error: null }
}
