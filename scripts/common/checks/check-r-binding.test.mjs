// 门 2（check-r-binding）：PRD 需求点 → testcase V 覆盖表 → spec R 承接表的四向差集。
// 判据单源：skills/designing-testcase-first/references/prd-point-binding.md
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { checkRBinding } from './check-r-binding.mjs'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-r-binding.mjs')
const PRD_REL = 'docs/prd/20260101000000-fixture/index.md'
const TC_REL = 'docs/superpowers/specs/fixture-design-testcase.md'
const SPEC_REL = 'docs/superpowers/specs/fixture-design.md'

const PRD = `# 测试 PRD

> **状态**：已定稿

## 5 功能与验收（可机判）

### 5.2 验收判据

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | 功能一 | exit 0 |
| V-2 | 功能二 | exit 0 |
`

const TC = `# 测试 testcase

## 3 需求条目（R）

| R | 需求（可判约束） | PRD 依据锚 | 挂的 V |
|---|---|---|---|
| R-01 | 需求一 | PRD:1 | V-1 |
| R-02 | 需求二 | PRD:2 | V-2 |

## 6 V 覆盖核对

| V | 判据摘要 | 折成的 R | 正例 | 负例 / 边界 |
|---|---|---|---|---|
| V-1 | 判据一 | R-01 | TC-001 | TC-002 |
| V-2 | 判据二 | R-02 | TC-003 | TC-004 |
`

const SPEC = `# 测试 — 技术设计

> **来源 PRD**：\`${PRD_REL}\`
> **Testcase**：\`${TC_REL}\`

## 2 R → testcase 承接表

| R 编号 | 需求一句话 | 承接的 testcase 用例 | 技术落点 |
|---|---|---|---|
| R-01 | 需求一 | TC-001, TC-002 | 落点: src/a.ts（待建） |
| R-02 | 需求二 | TC-003 | 落点: src/b.ts（待建） |
`

function fixture({ prd = PRD, testcase = TC, spec = SPEC } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'r-binding-'))
  for (const [rel, text] of [[PRD_REL, prd], [TC_REL, testcase], [SPEC_REL, spec]]) {
    const abs = join(root, rel)
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, text, 'utf8')
  }
  return root
}

const run = (root, extra = []) => spawnSync(
  process.execPath,
  [SCRIPT, '--root', root, '--spec', SPEC_REL, ...extra],
  { cwd: REPO, encoding: 'utf8' },
)

test('门 2 通过：V 全集与 R 全集双向闭合', () => {
  const root = fixture()
  try {
    const r = run(root)
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.match(r.stdout.trim(), /^r-binding ok（points 2 \/ R 2 \/ TC 4 \/ missing 0 \/ dangling 0）$/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('PRD 需求点漏接：V-2 不在覆盖表 → V_MISSING，exit 1', () => {
  const root = fixture({ testcase: TC.replace('| V-2 | 判据二 | R-02 | TC-003 | TC-004 |\n', '') })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] V_MISSING V-2/)
    assert.match(r.stdout, /missing 1 \/ dangling 1/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('幽灵需求点：覆盖表多出 V-9 → V_DANGLING，exit 1', () => {
  const root = fixture({
    testcase: TC.replace('| V-2 | 判据二 | R-02 | TC-003 | TC-004 |', '| V-2 | 判据二 | R-02 | TC-003 | TC-004 |\n| V-9 | 多余 | R-02 | TC-003 | TC-004 |'),
  })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] V_DANGLING V-9/)
    assert.match(r.stdout, /missing 0 \/ dangling 1/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('spec 少一条 R → R_MISSING_IN_SPEC', () => {
  const root = fixture({ spec: SPEC.replace('| R-02 | 需求二 | TC-003 | 落点: src/b.ts（待建） |\n', '') })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] R_MISSING_IN_SPEC R-2/)
    assert.match(r.stdout, /missing 1/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('spec 多一条 R → R_DANGLING_IN_SPEC', () => {
  const root = fixture({
    spec: SPEC.replace('| R-02 | 需求二 | TC-003 | 落点: src/b.ts（待建） |', '| R-02 | 需求二 | TC-003 | 落点: src/b.ts（待建） |\n| R-03 | 多出 | TC-003 | 落点: src/c.ts（待建） |'),
  })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] R_DANGLING_IN_SPEC R-3/)
    assert.match(r.stdout, /dangling 1/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('覆盖表引用不存在的 R → V_REF_R_UNKNOWN', () => {
  const root = fixture({ testcase: TC.replace('| V-2 | 判据二 | R-02 |', '| V-2 | 判据二 | R-99 |') })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] V_REF_R_UNKNOWN V-2/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('spec 引用 testcase 不存在的 TC → TC_UNKNOWN', () => {
  const root = fixture({ spec: SPEC.replace('TC-003 | 落点', 'TC-999 | 落点') })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] TC_UNKNOWN TC-999/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('技术落点为空 → R_NO_LANDING', () => {
  const root = fixture({ spec: SPEC.replace('| R-02 | 需求二 | TC-003 | 落点: src/b.ts（待建） |', '| R-02 | 需求二 | TC-003 |  |') })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] R_NO_LANDING R-2/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('缺 V 覆盖表 → NO_V_TABLE，且 V 全部记缺失', () => {
  const root = fixture({ testcase: TC.split('## 6 V 覆盖核对')[0] })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] NO_V_TABLE/)
    assert.match(r.stdout, /missing 2 \/ dangling 3/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('函数入口可直接调用（根目录 + 相对路径）', () => {
  const root = fixture()
  try {
    const result = checkRBinding({ root, specPath: SPEC_REL })
    assert.equal(result.ok, true)
    assert.equal(result.points, 2)
    assert.equal(result.r, 2)
    assert.equal(result.tc, 4)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('npm run 位置参数形态：直接给 spec 路径也能跑', () => {
  const root = fixture()
  try {
    const r = spawnSync(process.execPath, [SCRIPT, '--root', root, SPEC_REL], { cwd: REPO, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.match(r.stdout.trim(), /^r-binding ok（points 2/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('spec 缺 R 承接表 → NO_SPEC_R_TABLE（判红，不是用法错）', () => {
  const root = fixture({ spec: SPEC.split('## 2 R → testcase 承接表')[0] })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] NO_SPEC_R_TABLE/)
    assert.match(r.stdout, /missing 2/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('重复 R 行不静默覆盖：R_DUP 且重复行仍按行核对', () => {
  const root = fixture({
    spec: SPEC.replace(
      '| R-02 | 需求二 | TC-003 | 落点: src/b.ts（待建） |',
      '| R-01 | 重复行 | TC-999 | 落点: src/c.ts（待建） |\n| R-02 | 需求二 | TC-003 | 落点: src/b.ts（待建） |',
    ),
  })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] R_DUP R-1/)
    assert.match(r.stderr, /\[r-binding\] TC_UNKNOWN TC-999/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('V 覆盖表重复行 → V_DUP', () => {
  const root = fixture({
    testcase: TC.replace(
      '| V-2 | 判据二 | R-02 | TC-003 | TC-004 |',
      '| V-2 | 判据二 | R-02 | TC-003 | TC-004 |\n| V-1 | 重复 | R-01 | TC-001 | TC-002 |',
    ),
  })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] V_DUP V-1/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('spec 行 TC 为空 → R_NO_TC', () => {
  const root = fixture({ spec: SPEC.replace('| R-02 | 需求二 | TC-003 | 落点: src/b.ts（待建） |', '| R-02 | 需求二 |  | 落点: src/b.ts（待建） |') })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] R_NO_TC R-2/)
    assert.match(r.stdout, /missing 1/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('V 覆盖表折成的 R 为空 → V_UNMAPPED', () => {
  const root = fixture({ testcase: TC.replace('| V-2 | 判据二 | R-02 | TC-003 | TC-004 |', '| V-2 | 判据二 | — | TC-003 | TC-004 |') })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] V_UNMAPPED V-2/)
    assert.match(r.stdout, /missing 1/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('PRD 无 §5.2 判据表 → NO_PRD_POINTS', () => {
  const root = fixture({ prd: PRD.split('### 5.2 验收判据')[0] })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] NO_PRD_POINTS/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('testcase 缺 R 表 → NO_R_TABLE', () => {
  const root = fixture({ testcase: TC.split('## 3 需求条目（R）')[0] })
  try {
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /\[r-binding\] NO_R_TABLE/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('需求点只取 §5.2 判据表：其它表的 v1 不计入', () => {
  const prd = `${PRD}\n## 6 风险与对策\n\n| 轮 | 输入改动 | 结果 | 暴露的缺陷 |\n|---|---|---|---|\n| v1 | 席模型 | ok | 无 |\n`
  const root = fixture({ prd })
  try {
    const r = run(root)
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.match(r.stdout, /points 2/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('用法错：缺 --spec → exit 2', () => {
  const r = spawnSync(process.execPath, [SCRIPT], { cwd: REPO, encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stdout, /^r-binding usage: /)
})
