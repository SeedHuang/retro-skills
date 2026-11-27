// 规则义务键、义务落点字段与自证三态的单源（原在 rule-exec.mjs 顶部）。
// 单独成文件是为了让 scripts/rule-eval/lib/handoff.mjs 能引用同一份常量而不产生循环依赖。
export const OBLIGATIONS = ['o1', 'o2', 'o3', 'o4', 'o5', 'o6']
export const OBLIGATION_FIELDS = { o1: 'anchor', o2: 'applicability', o3: 'target', o4: 'numbersCommand', o5: 'missReport', o6: 'authorization' }
export const SELF_STATUS = ['satisfied', 'missing', 'na']
