// check-scripts-layout.mjs —— 布局守卫（spec §6.2）：把 scripts/ 的归属与依赖方向变成可执行判据。
// 判据：L1 旧目录不得复活 / L2 一级目录只能是 common 或真实 skill 名 / L3 二级功能组白名单 /
//       L4 文件命名 / L5 依赖方向单向 / L6 仓库根定位单源。
// 输出契约：ok → `scripts-layout ok（N 个文件）`；fail → 首行 `scripts-layout fail（M 处）` +
//           stderr 每行 `[scripts-layout] <code> <path>: <message>`；用法错 → `scripts-layout usage: ...`（exit 2）。
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listSkillDirs } from './skill-dir.mjs'
import { REPO } from '../lib/repo-root.mjs'

// 旧目录名用常量拼，不写 `scripts/<旧目录>/` 字面量（避免自指与「旧路径零命中」类断言误判）
const LEGACY = ['checks', 'doc', 'eval', 'lib', 'tools']
const COMMON = 'common'
const COMMON_GROUPS = new Set(['lib', 'checks', 'doc', 'tools'])
const SKILL_GROUPS = new Set(['lib', 'checks', 'doc', 'eval'])
const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.test)?\.mjs$/
const ROOT_ENTRY = 'check-all.mjs'
const SELF = 'check-scripts-layout.mjs'
const ROOT_HELPER = 'repo-root.mjs'

// L6：只认「从 HERE / 本文件 URL 出发 + 至少两个 '..'」的根推导；数据目录回溯不算
const DERIVE_RES = [
  /\b(?:resolve|join)\(\s*HERE\s*,\s*(['"])\.\.\1\s*,\s*(['"])\.\.\2/,
  /\b(?:resolve|join)\(\s*dirname\(\s*fileURLToPath\(\s*import\.meta\.url\s*\)\s*\)\s*,\s*(['"])\.\.\1\s*,\s*(['"])\.\.\2/,
]

const toPosix = (p) => String(p).replace(/\\/g, '/')

function walk(dir, files, readErrors) {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch (e) {
    readErrors.push({ path: toPosix(relative(REPO, dir)), message: `无法读取目录（${e.code || e.message}）` })
    return
  }
  for (const ent of entries) {
    if (ent.name === 'node_modules' || ent.name === '.git') continue
    const p = join(dir, ent.name)
    if (ent.isDirectory()) {
      // 目录名以 .mjs 结尾 = 本来要当文件读，读不到 → E_READ（fail-closed）
      if (ent.name.endsWith('.mjs')) readErrors.push({ path: toPosix(relative(REPO, p)), message: '同名路径是目录，读不到 .mjs 文件' })
      else walk(p, files, readErrors)
    } else if (ent.name.endsWith('.mjs')) files.push(p)
  }
}

/** 相对 scripts/ 的 owner（一级目录名）；不在 scripts/ 下返回 null */
function ownerOf(scriptsDir, abs) {
  const rel = toPosix(relative(scriptsDir, abs))
  if (rel.startsWith('..')) return null
  return rel.split('/')[0]
}

// 静态 import/export 的 from 规格：`{ ... }` 子句允许跨行；单行形态用「到行尾且不含分号/引号」兜住。
// 不匹配 import.meta 与动态 import()——前者不是导入语句，后者不在本版判据内。
const IMPORT_FROM_RES = [
  /(?:^|\n)[ \t]*(?:import|export)(?!\.meta)[ \t]*(?:\{[^}]*\}|[^;'"\n]*?)[ \t]*from[ \t]+['"]([^'"]+)['"]/g,
  /(?:^|\n)[ \t]*import[ \t]+['"]([^'"]+)['"]/g,
]

function staticImports(text) {
  const specs = []
  for (const re of IMPORT_FROM_RES) {
    re.lastIndex = 0
    let m
    while ((m = re.exec(text))) specs.push(m[1])
  }
  return specs
}

export function scanLayout(root = REPO) {
  const scriptsDir = join(root, 'scripts')
  const skillsDir = join(root, 'skills')
  const violations = []
  const readErrors = []
  const push = (code, path, message) => violations.push({ code, path, message })

  const files = []
  walk(scriptsDir, files, readErrors)

  if (files.length === 0) {
    return { files: 0, violations: [{ code: 'E_EMPTY', path: 'scripts', message: '扫描到 0 个 .mjs，守卫失能' }] }
  }
  for (const r of readErrors) push('E_READ', r.path, r.message)

  // L1 旧目录不得复活
  for (const name of LEGACY) {
    if (existsSync(join(scriptsDir, name))) push('E_LEGACY', `scripts/${name}`, '旧目录名不得复活（按归属迁到 common/ 或 <skill>/）')
  }

  // 登记表：common + 真实 skill 名（单源 skill-dir.mjs；skills/ 缺失按空集，fail-closed）
  let skillNames = []
  if (existsSync(skillsDir)) {
    try { skillNames = listSkillDirs(skillsDir) } catch { skillNames = [] }
  }
  const owners = new Set([COMMON, ...skillNames])

  // L2 根层只允许 check-all.mjs；一级目录只允许 common / 真实 skill 名
  for (const ent of readdirSync(scriptsDir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === '.git') continue
    if (!ent.isDirectory()) {
      if (ent.name !== ROOT_ENTRY) push('E_ROOT_FILE', `scripts/${ent.name}`, `根层只允许 ${ROOT_ENTRY}`)
      continue
    }
    if (!owners.has(ent.name)) push('E_OWNER', `scripts/${ent.name}`, `一级目录只允许 common 或真实 skill 名（未登记：${ent.name}）`)
  }

  // L3 二级功能组白名单（owner 根层不得散落 .mjs——没有功能组就没有归属判据）
  for (const owner of owners) {
    const ownerDir = join(scriptsDir, owner)
    if (!existsSync(ownerDir)) continue
    const groups = owner === COMMON ? COMMON_GROUPS : SKILL_GROUPS
    for (const ent of readdirSync(ownerDir, { withFileTypes: true })) {
      if (!ent.isDirectory()) {
        if (ent.name.endsWith('.mjs')) {
          push('E_GROUP', `scripts/${owner}/${ent.name}`, `${owner} 根层不得放文件，须落入 ${[...groups].join(' / ')}`)
        }
        continue
      }
      if (!groups.has(ent.name)) {
        push('E_GROUP', `scripts/${owner}/${ent.name}`, `${owner} 下只允许 ${[...groups].join(' / ')}（越界：${ent.name}）`)
      }
    }
  }

  // L4 文件命名
  for (const abs of files) {
    if (!NAME_RE.test(basename(abs))) push('E_NAME', toPosix(relative(root, abs)), '文件名须小写 kebab-case，测试加 .test.mjs')
  }

  // L5 / L6 只看生产文件（*.test.mjs 不参与）
  for (const abs of files) {
    const rel = toPosix(relative(root, abs))
    if (abs.endsWith('.test.mjs')) continue
    let text
    try {
      text = readFileSync(abs, 'utf8')
    } catch (e) {
      push('E_READ', rel, `读不到文件（${e.code || e.message}）`)
      continue
    }

    const fromOwner = ownerOf(scriptsDir, abs)
    for (const spec of staticImports(text)) {
      if (!spec.startsWith('.')) continue
      const target = resolve(dirname(abs), spec)
      const toOwner = ownerOf(scriptsDir, target)
      // 目标不在 scripts/ 内（node_modules / tools / skills）→ 不判
      if (!toOwner || !owners.has(toOwner)) continue
      // 根层入口（check-all.mjs）与旧目录不在 owner 登记表内 → 不判方向
      if (!owners.has(fromOwner)) continue
      // 任何脚本都可以依赖 common
      if (toOwner === COMMON) continue
      if (fromOwner === COMMON) push('E_DEP_COMMON_TO_SKILL', rel, `common 不得 import skill 级脚本：${spec}`)
      else if (fromOwner !== toOwner) push('E_DEP_SKILL_TO_SKILL', rel, `skill 之间不得互相 import：${spec}`)
    }

    if (basename(abs) === ROOT_HELPER || basename(abs) === SELF) continue
    if (DERIVE_RES.some((re) => re.test(text))) push('E_ROOT_DERIVE', rel, '仓库根只许从 common/lib/repo-root.mjs 取，不得用目录层级推')
  }

  return { files: files.length, violations }
}

function main(argv) {
  let json = false
  let root = REPO
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--json') json = true
    else if (a === '--root') {
      const v = argv[++i]
      if (!v) {
        console.log('scripts-layout usage: --root 需要一个目录')
        return 2
      }
      root = resolve(v)
      if (!existsSync(root)) {
        console.log(`scripts-layout usage: --root 不是存在的目录：${root}`)
        return 2
      }
    } else {
      console.log(`scripts-layout usage: 未知参数 ${a}`)
      return 2
    }
  }

  const { files, violations } = scanLayout(root)
  const ok = files > 0 && violations.length === 0
  if (json) {
    console.log(JSON.stringify({ ok, files, violations }, null, 2))
    return ok ? 0 : 1
  }
  if (ok) {
    console.log(`scripts-layout ok（${files} 个文件）`)
    return 0
  }
  for (const v of violations) console.error(`[scripts-layout] ${v.code} ${v.path}: ${v.message}`)
  console.log(`scripts-layout fail（${violations.length} 处）`)
  return 1
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2))
}
