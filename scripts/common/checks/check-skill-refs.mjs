// 引用门（spec S-39 / S-40 / S-41 / V-16）：三份 skill 内的相对链接与反引号路径必须可解析。
// required 级缺文件 exit 1（SKILL_REF_BROKEN）；warning 级缺文件 exit 0（SKILL_REF_WARN）。
// 扫描规则沿用源件 `tmp/mvp/check-skill-refs.mjs`（链接 + 前缀白名单内的仓内路径）；复制自源件，改 CLI / 输出层 + 二级解析收窄为本文件所属技能根（裁定 A）。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, normalize, relative } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { parseArgs, finish, fail } from './check-cli.mjs'

const SKILLS = ['skills/modeling-conventions', 'skills/agent-modeling', 'skills/rule-modeling']
const REQUIRED = ['skills/modeling-conventions/references/conclusions.md', 'skills/modeling-conventions/references/examples.md']
const WARNING = ['skills/agent-modeling/references/examples.md', 'skills/rule-modeling/references/examples.md']
const LINK_RE = /\]\(([^)]+)\)/g
const BARE_RE = /(?:^|[\s`(])((?:references|assets|scripts|src|docs)\/[A-Za-z0-9._/-]+)/g

const mdFiles = (root) => {
  const out = []
  const walk = (d) => {
    if (!existsSync(d)) return
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.name.endsWith('.md')) out.push(p)
    }
  }
  for (const s of SKILLS) walk(join(root, s))
  return out.sort()
}

// 标题含「反例」的段落整段跳过（spec §3.1 约定 6）
const proseByLine = (text) => {
  const skip = []
  let skipping = false
  text.split(/\r?\n/).forEach((line, i) => {
    if (/^#{1,6}\s/.test(line)) skipping = line.includes('反例')
    skip[i] = skipping
  })
  return skip
}

/** 一行里要核的引用：markdown 链接 + 反引号里的仓内路径（去重，保序） */
const refsOfLine = (line) => {
  const links = [...line.matchAll(LINK_RE)].map((m) => m[1]).filter((r) => !r.startsWith('http'))
  const bare = [...line.matchAll(BARE_RE)].map((m) => m[1])
  // markdown 链接允许带 `#片段`（行锚 / 小节锚）：片段不参与文件解析，纯锚点（`#x`）不是文件引用。
  // 先去片段再去重：链接与反引号写法可能指向同一文件，带片段的那份不该再算一条
  return [...new Set([...links, ...bare].map((r) => r.split('#')[0]))]
    .filter((r) => r !== '' && !r.includes('<') && !r.includes('{'))
}

// 三级解析的基准：文件所在目录 → 本文件所属技能根（非任意技能根）→ 仓根
const skillRootOf = (root, file) => {
  const rel = relative(root, file).replace(/\\/g, '/')
  const own = SKILLS.find((s) => rel === s || rel.startsWith(`${s}/`))
  return own ? join(root, own) : null
}

export function scan(root) {
  const broken = []
  for (const file of mdFiles(root)) {
    const text = readFileSync(file, 'utf8')
    const skip = proseByLine(text)
    const ownSkill = skillRootOf(root, file)
    text.split(/\r?\n/).forEach((line, i) => {
      if (skip[i]) return
      for (const ref of refsOfLine(line)) {
        const fromFile = existsSync(normalize(join(dirname(file), ref)))
        const fromRoot = existsSync(join(root, ref))
        const fromSkill = ownSkill !== null && existsSync(join(ownSkill, ref))
        if (!fromFile && !fromRoot && !fromSkill) broken.push(`${file}:${i + 1} -> ${ref}`)
      }
    })
  }
  const rel = (p) => p.replace(/\\/g, '/')
  const req = REQUIRED.filter((p) => !existsSync(join(root, p)))
  const warn = WARNING.filter((p) => !existsSync(join(root, p)))
  return { broken: broken.map(rel), requiredMissing: req, warningMissing: warn }
}

if (isMainModule(import.meta.url)) {
  try {
    const a = parseArgs(process.argv.slice(2))
    const r = scan(a.root)
    const extra = a.report ? r.broken.map((b) => `BROKEN_REF : ${b}`) : []
    finish({
      codes: { SKILL_REF_BROKEN: r.broken.length + r.requiredMissing.length, SKILL_REF_WARN: r.warningMissing.length },
      required: ['SKILL_REF_BROKEN'],
      report: a.report,
      seatCount: mdFiles(a.root).length,
      countLabel: 'files_scanned',
      scope: 'skills/{modeling-conventions,agent-modeling,rule-modeling}/**/*.md',
      extra,
    })
  } catch (e) {
    fail(e)
  }
}
