// 公开导出面（PRD D-7 / spec §2.1-2）：各域对外符号在此汇总，供 scripts/ 与外部按名 import。
// 纪律：本文件只做 re-export，不写实现、不读盘；跨域共用类型也在此汇总（不建全局 types 目录）。
export const VERSION = '0.0.0';

// 布局单源（生成物路径；改动只改 layout.ts）
export { REPO, ARTIFACTS_DIR_NAME, artifactsRoot, agentsDir, rulesDir, agentCardPath, ruleDocPath } from './layout.ts';

// docgen：模型源 / baseline / 生成入口 / 渲染
export { listSeats, modelSeats, modelPathOf, modelWithShared, renderSeatText, collectModelFindings, validateSeatModel } from './docgen/models/agents/source.ts';
export { BASELINE_RULES, agentPaths, renderBaseline } from './docgen/builders/agents/components/baseline.ts';
export { cmdGenerate, collectGate, cmdGate, cmdCheckAgents } from './docgen/builders/cli.ts';
export { renderModel, renderText } from './docgen/infra/render.ts';
export { collectDocs, kindOf, columnsOf, renderTemplate } from './docgen/builders/agents/ledger.ts';

// 执行力度矩阵
export { checkBuckets } from './execution-matrix/check-buckets.ts';
export { checkAgentFile, checkAgentFromText } from './execution-matrix/check-agent.ts';
export { checkPatternTable } from './execution-matrix/check-pattern-table.ts';
export { checkSharedChanges } from './execution-matrix/shared-changes/check-shared-changes.ts';

// 观察产物门禁
export { runObservationGate, formatGateLine } from './observation-check/gate-run.ts';
export { validateObservation, renderObservation, checkPrerequisites, checkRendered } from './observation-check/checks.ts';
export { EXEMPT_CARDS, EXPIRY_EVENT, EXPIRY_LANDED, disposeCardFindings } from './observation-check/card-exempt.ts';

// 评审账本
export { buildIndex, queryShow } from './review-ledger/query.ts';
