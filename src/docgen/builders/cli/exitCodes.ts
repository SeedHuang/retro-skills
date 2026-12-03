// 错误码 → 进程退出码的唯一映射（迁自 builders/agents/components/exitCodes.mjs）。
// 新码必须先登记本表，否则 `exitCodeFor` 抛「未知错误码」——与旧行为一致。
const EXIT: Record<number, readonly string[]> = {
  0: [],
  1: ['MissingSlot', 'MissingPlaceholder', 'InvalidRuleType', 'TemplateSyntaxError',
    'TemplateHardcoded', 'ImpureRender', 'Mismatch', 'DuplicateAgentName', 'InvalidName',
    'FrontmatterFieldMissing', 'ToolsViolation', 'WhenFormatViolation',
    'DescriptionDerivation', 'TriggerMissingRoute', 'TriggerConflict', 'DuplicateWhen',
    'MissingWhen',
    'TriggerFieldMisplaced',
    'DanglingSharedRef', 'EmptySharedValue', 'NestedSharedRef', 'CardKeySetMismatch',
    'DutyCategoryMisplaced',
    'CONSTRAINT_NOT_IDS', 'CONSTRAINT_LIST_EMPTY', 'CONSTRAINT_ID_UNKNOWN', 'CONSTRAINT_TEXT_PERMISSION',
    'UnknownPolicyRef', 'LiteralInConfig', 'SeatNameInDefinition', 'ForbiddenGroupGranted',
    'TemplateImpure',
    'GroupLayerMissing', 'GroupLayerInvalid', 'GroupMixedLayer', 'GroupEmpty', 'VerbDuplicated',
    'NonRunGroupGranted',
    // S1 词表/输出校验码（渲染内核仍可能抛出）
    'SubjectiveLabel', 'UnverifiableOutput',
    // spec §5 / §6.2：未注册算子与未注册键都是业务失败，固定 exit 1（不得落成 exit 2）
    'UNKNOWN_OPERATOR', 'UNKNOWN_KEY', 'PROSE_VALUE',
    // spec §5 模型契约的其余失败面：未知类型/节点/布局、定义四条门、索引、产物差集、技能与术语、基线说明
    'UNKNOWN_TYPE', 'UNKNOWN_NODE', 'UNKNOWN_SECTION',
    'DEF_DANGLING', 'DEF_ORPHAN', 'DEF_DUPLICATE', 'DEF_INDEX_STALE',
    'INDEX_MISSING', 'INDEX_STALE', 'INDEX_EMPTY_FAMILY',
    'OUTPUT_MISMATCH',
    'SKILL_COPY', 'SKILL_POINTER', 'TERM_UNREGISTERED',
    'BASELINE_NO_NOTE',
    // agent 侧模型校验的通用码（checks(ctx) 逐条产出）：门禁失败 = 业务失败
    'ModelVerify',
    // 节点引擎的 5 个新码（spec §6.2）：布局/参数/双源/版本/算子重复都是业务失败
    'UNKNOWN_LAYOUT', 'BAD_ARG', 'DUAL_SOURCE', 'UNKNOWN_VERSION', 'OP_DUPLICATE',
    // 算子组合与参数契约的 10 个失败面（spec §6.1）：参数类型/节点形状/否定/真值/深度/
    // 结构与算子覆盖/归属表缺失与失配，全部是业务失败，固定 exit 1
    'DEPRECATED_ARG_TYPE', 'BAD_OP_NODE', 'NEG_UNSUPPORTED', 'JUDGE_MISSING',
    'DEPTH_EXCEEDED', 'UNMAPPED_STRUCTURE', 'OPERATOR_UNJUDGED',
    'ATTRIBUTION_MISSING', 'STALE_ATTRIBUTION', 'UNATTRIBUTED_SENTENCE',
    // 算子入参类型契约的 9 个失败面（spec §6.7）：声明/解析/桶映射/基线/孤儿/陈述三码/词表锚，均为业务失败
    'INPUT_TYPE_MISMATCH', 'INPUT_CONTRACT_UNRESOLVED', 'ACCEPTS_DOMAIN_MISMATCH',
    'TYPE_BOUNDARY_OVER_BASELINE', 'WAIVER_ORPHAN', 'JUDGE_TEXT_PASSTHROUGH',
    'JUDGE_HOLDS_TEXT', 'STATEMENT_INCOMPLETE', 'VOCAB_NO_ANCHOR'],
  2: ['UnregisteredHandwritten', 'InvalidBaseline', 'InvalidBaselinePath', 'DanglingBaselineEntry',
    'BaselineDrift', 'EnvironmentEOL', 'InvalidInputPath', 'InvalidOutputPath',
    'MissingComponentData', 'UnsupportedKind', 'InvalidKind', 'ScsUnavailable', 'InvalidArgs', 'DirtyWorkTree'],
  3: ['GeneratedMissing', 'TemplateReadFailed', 'TargetReadFailed', 'WriteFailed'],
  4: ['NotAuthorized', 'UnapprovedChange'],
}

export function exitCodeFor(code: string) {
  for (const [exit, codes] of Object.entries(EXIT)) if (codes.includes(code)) return Number(exit)
  throw new Error(`未知错误码：${code}（须先落 §7 映射表）`)
}
