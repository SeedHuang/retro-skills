// F-24 存量 15 张角色卡豁免窗口登记件（纯函数，无 IO）。
// 到期 = S4 首次重生成落地时把 EXPIRY_LANDED 置 true（spec §11.8）；本文件不校验角色卡内容（R7）。
// 2026-11-28（Task 12）：卡面生成物落 `output/agents/`，路径形态取 `src/layout.ts` 单源。
import { agentCardPath } from '../layout.ts';

export const EXEMPT_CARDS = [
  'detective-observer',
  'evidence-reader',
  'reviewer-actuary',
  'reviewer-ai',
  'reviewer-audit',
  'reviewer-backend',
  'reviewer-frontend',
  'reviewer-interaction',
  'reviewer-ops',
  'reviewer-product',
  'reviewer-qa',
  'reviewer-reader',
  'reviewer-security',
  'reviewer-ui',
  'senior-sdet',
].map(agentCardPath);

export const EXPIRY_EVENT = 's4-first-regeneration';

// S4 首次重生成已在 2026-10-31 落地（15 席全迁新卡 + 旧模板退场）→ 唯一开关置 true
export const EXPIRY_LANDED = true;

/** 卡面 finding 的最小面：本模块只读 `file`，其余字段随入参原样透传到两侧数组 */
interface CardFinding { file: string }

// 名单内且窗口未到期 → 只告警；名单外、或窗口已到期 → 阻断。
// landed 只供测试注入（生产不传，Q9 spec:208）。
export function disposeCardFindings<T extends CardFinding>(findings: T[] | undefined, { landed = EXPIRY_LANDED }: { landed?: boolean } = {}) {
  const warnings: T[] = [];
  const blockers: T[] = [];
  for (const f of findings ?? []) {
    if (EXEMPT_CARDS.includes(f.file) && !landed) warnings.push(f);
    else blockers.push(f);
  }
  return { warnings, blockers };
}
