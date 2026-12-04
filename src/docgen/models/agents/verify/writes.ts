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

export interface WritesDetail { policy: boolean; footprint: string }

/** 四条件派生 + footprint 四路明细（`WRITE_TIER_MISMATCH` 文案零变更） */
export function writesDetail(model: WritesView): WritesDetail {
  const seatArts = model.seat?.artifacts || []
  const writeAllow = model.permissions?.write?.allow || []
  const policy = seatArts.length > 0 || writeAllow.length > 0 || Boolean(model.defaultLanding) ||
    model.duty?.action?.landingMode === 'file'
  const footprint = [
    seatArts.length ? `art=${seatArts.length}` : '',
    writeAllow.length ? `write=${writeAllow.length}` : '',
    model.defaultLanding ? 'landing' : '',
    model.duty?.action?.landingMode === 'file' ? 'file' : '',
  ].filter(Boolean).join('+')
  return { policy, footprint }
}

export function writesOf(model: WritesView): boolean {
  return writesDetail(model).policy
}
