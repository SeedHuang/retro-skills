// 写落点派生（spec 2026-12-04-agent-card-prose-elimination §11.1）：`writesOf(model)` 单源。
// 四条件缺一不可（与 checks.ts:510-511 同式）：seat.artifacts 非空 / permissions.write.allow 非空 /
// defaultLanding 为真 / duty.action.landingMode === 'file'。
// 反例：senior-sdet 的 write.allow 为空，但 landingMode === 'file' → 仍是 policy 席。
// 不得以 seat.tier 派生：tier 只反映工具授予，与写落点无因果（PRD:443）。
export interface WritesView {
  seat?: { artifacts?: string[] | null }
  permissions?: { write?: { allow?: string[] | null } }
  defaultLanding?: string | null
  duty?: { action?: { landingMode?: string } }
}

export function writesOf(model: WritesView): boolean {
  const seatArts = model.seat?.artifacts || []
  const writeAllow = model.permissions?.write?.allow || []
  return seatArts.length > 0 || writeAllow.length > 0 || Boolean(model.defaultLanding) ||
    model.duty?.action?.landingMode === 'file'
}
