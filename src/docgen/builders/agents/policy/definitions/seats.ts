// 席数据（T1 结构化）：slug → { display, roleKind?, clause?, writeScope?, hostNoun?, escalationWriter? }。
// 显示名只许出现在本文件；`__default__` 是保留键、不可授予，不进 SEAT_NAMES。
// `roleKind` = 卡面首句的角色名词（覆盖写作用域的同名默认值）：答辩方 / 取证席不是评审席，逐席声明。
// `clause` = 卡级职责子句的**枚举**（不再是整句）：transcript-check / observe / no-verdict-edit / none；
// 句面由出句算子按枚举给，席数据只留可判值。
// 可选槽缺省（`roleKind` / `clause` / `escalationWriter` 未声明）≠ 显式传 `undefined`（后者判 TemplateImpure）。
export type SeatClause = 'transcript-check' | 'observe' | 'no-verdict-edit' | 'none'

interface SeatEntry {
  display: string
  roleKind?: string
  clause?: SeatClause
  writeScope?: string
  hostNoun?: string
  escalationWriter?: { slug: string; artifact: string }
}

export const SEATS: Record<string, SeatEntry> = {
  'reviewer-audit': {
    display: '审计',
    // ⑨ 职责：产物含交付审计表文件 + 核转录逐字一致（卡级子句，J01 判 `scope:'card'`）
    clause: 'transcript-check',
    escalationWriter: { slug: 'reviewer-audit', artifact: 'round-check.md' },
  },
  'detective-observer': {
    display: '侦探',
    // ⑩ 职责：产物形态 + 本席不核签（卡级子句，J02 判 `scope:'card'`）
    clause: 'observe',
    escalationWriter: { slug: 'reviewer-audit', artifact: 'round-check.md' },
  },
  'senior-sdet': {
    display: '测试开发',
    // S6-B（2026-11-05）：写作用域 + 旧专用句第三段（不改别人的判定）落 clause；边界句由渲染器产出
    writeScope: 'spec.testcase',
    clause: 'no-verdict-edit',
  },
  'speaker': {
    display: '议长',
    writeScope: 'review.host',
  },
  'respondent-architect': {
    display: '架构答辩',
    roleKind: '答辩方',
  },
  'respondent-dev': {
    display: '研发答辩',
    roleKind: '答辩方',
  },
  // 下列三席此前走 `__default__`；卡面已声明产物（取证 / 问题卡），故按「只登记与默认不同的席」补登记。
  'evidence-reader': {
    display: '取证',
    roleKind: '阅读取证员',
    // 非议会席（S4-TC-C03）：卡面不得出现「议长 / 主持人」——只换主持席称谓，不复制整句 hostRule
    hostNoun: '议会程序账本席',
  },
  'reviewer-actuary': {
    display: '精算',
  },
  'reviewer-ai': {
    display: 'AI',
  },
  __default__: { display: '默认席', clause: 'none' },
};

export const SEAT_NAMES = Object.keys(SEATS).filter((k) => k !== '__default__')
