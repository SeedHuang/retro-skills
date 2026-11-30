// 段序与「已迁 Block[]」的段清单：`agents/kind.ts` 据此向 infra 装配器声明 layout 与段形态。
// 装配实现（类型判定 → 段调用 → Block[] → 文本）的唯一来源是 `src/docgen/infra/render.ts`；
// 本文件不再自带 `renderModel` / `typeOf`（旧第二份驱动已删除，避免两条装配路径漂移）。

// 段的出现顺序；空段由 section 自己返回 [] 跳过
export const TYPE_SECTIONS = {
  ReviewerModel: ['frontmatter', 'duty', 'must', 'never', 'conflict', 'checklist', 'outputFormat', 'outputs', 'permissions', 'ban', 'escalation', 'boundary'],
  AuditorModel: ['frontmatter', 'duty', 'must', 'never', 'conflict', 'checklist', 'outputFormat', 'outputs', 'permissions', 'ban', 'escalation', 'boundary'],
  RespondentModel: ['frontmatter', 'duty', 'must', 'never', 'conflict', 'checklist', 'outputFormat', 'outputs', 'permissions', 'ban', 'escalation', 'boundary'],
}

// 已迁到 Block[] 的段；未迁的段整体走 raw 垫片（垫片在 `agents/kind.ts` 的段适配层）
export const BLOCK_SECTIONS = new Set(['frontmatter', 'duty', 'must', 'never'])
