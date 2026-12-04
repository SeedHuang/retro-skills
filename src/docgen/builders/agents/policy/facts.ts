// 政策事实归一（spec 2026-12-04-agent-card-prose-elimination §11.1）：只读、不渲染。
// 六组顶层键与 `prose-scan.mjs` 的 `--facts` 形状一致（缺任一键按用法错误退出 2）。
// 扫描器与出句算子共用这一份视图：新增政策字段只改定义层 + 这里，不再另建第二套取数。
import { writeScopes } from './definitions/writeScopes.ts'
import { SEATS } from './definitions/seats.ts'
import { boundaryRules } from './definitions/boundaryRules.ts'
import { commandGroups, forbiddenGroups, seatGroups } from './definitions/commands.ts'
import { pathGroups, SIGNOFF_LEDGER, DATA_ROOT, DETECTION_BLIND_SPOTS } from './definitions/paths.ts'
import { artifacts } from './definitions/artifacts.ts'

export const POLICY_FACTS = {
  writeScopes,
  seats: SEATS,
  boundaryRules,
  commands: { groups: commandGroups, forbidden: forbiddenGroups, seatGroups },
  paths: { groups: pathGroups, signoffLedger: SIGNOFF_LEDGER, dataRoot: DATA_ROOT, detectionBlindSpots: DETECTION_BLIND_SPOTS },
  artifacts,
}

export const POLICY_FACT_KEYS = ['writeScopes', 'seats', 'boundaryRules', 'commands', 'paths', 'artifacts']
