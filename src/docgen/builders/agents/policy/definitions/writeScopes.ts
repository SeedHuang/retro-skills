// 写作用域（T1 结构化）：每 scope 只给「短标签 + 固定句式参数」，不再存整句。
// `label` / `location` 是 ≤12 字名词标签（卡面措辞由算子与布局给）；
// `hostRule` 是结构化参数 `{ artifact, mode }`，整句由 `writeOwnerRule` 出（主持席称谓取 `hostNoun`）。
// 本文件的 `roleKind` / `label` 是描述性文本（不是权限授予）；不得含任一席 `display`（不变量 3 的显示名扫描面）。
// `hostNoun` = 出句时替换进固定句式的主持席称谓：席级可用同名键覆盖（非议会席不得点名「议长」——S4-TC-C03）。
export const writeScopes = {
  'review.ledger': {
    roleKind: '评审席',
    label: '评审账本产物',
    location: '评审账本目录',
    hostRule: { artifact: 'progress.md', mode: 'host-transcript' },
    hostNoun: '议长',
    excludePathItems: [],
  },
  'spec.testcase': {
    roleKind: '测试设计',
    label: '测试设计文档',
    location: '本次 spec 同目录',
    hostRule: { artifact: 'progress.md', mode: 'main-agent' },
    excludePathItems: ['code.test'],
  },
  // 议长的写作用域（与 `artifacts: progress.md` 对齐；不复用 `review.ledger`）
  // 禁止式固定句：替席填写审计表属「代人判定」，由 `writeOwnerRule` 的 no-fill-others 句式出句。
  'review.host': {
    roleKind: '程序主持',
    label: '程序账本产物',
    location: '本次议会程序账本目录',
    hostRule: { artifact: '两张审计表', mode: 'no-fill-others' },
    hostNoun: '责任席',
    excludePathItems: [],
  },
};
