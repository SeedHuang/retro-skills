// 模式登记册（P2-8）：每个槽位一条模式定义。P2 内只登记不强制翻译闭环。
// 边界句 / 档位表不再在本文件存第二份（spec §3.6）：边界句由 `renderBoundary` 渲染、档位表 re-export `TIERS`。
// 依赖方向：本文件 → 定义层 / 配置层 / 渲染层；`renderBoundary` 不反向 import 本文件（无初始化环）。
import { TIERS, tierOfCapabilities } from '../policy/definitions/tiers.ts';
import { SEAT_NAMES } from '../policy/definitions/seats.ts';
import { SEAT_POLICY } from '../policy/seat-policy.ts';
import { renderBoundary } from './renderBoundary.ts';

// ── 类型面：只描述登记册的形状；渲染顺序、文案一字不动 ──
type SeatPolicyEntry = { capabilities: string[]; allowGroups: string[]; artifacts: string[] };
/** 登记册的形状：`tools` 是档位表的同一引用（re-export），故按档名取用需索引视图 */
interface PatternRegistry {
  tools: Record<string, string[]>;
  tierBySeat: Record<string, string | undefined>;
  defaultTier: string;
  boundaryBySeat: Record<string, string>;
}

// 索引视图（与 `renderBoundary` 同口径）：席 slug 在数据侧是字面量，运行期按字符串取用
const POLICY_TABLE: Record<string, SeatPolicyEntry> = SEAT_POLICY;

// 默认边界句只在这里存一份（spec §7.1 C3）：渲染器一律引用，禁止复制文本。
// 默认值 = 改造前模板现句，故 14 席不带新字段时渲染逐字节不变（spec §7.6，由 gate 兜）。
export const DEFAULT_BOUNDARY = '你是只读评审角色：不得创建、修改、删除任何文件；不裁决他人分歧；无中断评审的权力。';

// 席名 → 边界句（只登记**有写落点**的席；零写席不登记 → `renderCard` 回落 DEFAULT_BOUNDARY）。
// 判据 = `capabilities` 含 `write`：不变量 9 保证「caps 展开后的工具集 ≡ 档位」，故与「档位含 Write」等价，
// 而 capabilities 是配置层的唯一事实（档位是它算出来的，不是另一份输入）。
// 非数组一律按「无写」处理——值域错由 validatePolicy 判红，这里不静默兜底成 writer。
// 席文件不得再自带 `boundary`（S6-G03）：手抄句既不可测，也会盖掉这里的派生值。
export const boundaryBySeat = Object.fromEntries(
  SEAT_NAMES
    .filter((s) => {
      const caps = POLICY_TABLE[s]?.capabilities;
      return Array.isArray(caps) && caps.includes('write');
    })
    .map((s) => [s, renderBoundary(s)]),
);

// 席名 → 档位名（唯一来源 = `SEAT_POLICY` 的 capabilities，spec §3.6）：由 `SEAT_NAMES` 逐席派生，
// **不含 `__default__`**（未登记的席仍走 defaultTier）。不再手写第二份映射。
export const tierBySeat: Record<string, string | undefined> = Object.fromEntries(
  SEAT_NAMES.map((s) => [s, tierOfCapabilities(POLICY_TABLE[s].capabilities)]),
);

export const patternRegistry: PatternRegistry = {
  // 档位表 = `tiers.mjs` 的**同一对象引用**（spec §3.2：re-export，不深拷贝、不改名）
  tools: TIERS,
  // 席名 → 档位名（派生，spec §3.6）
  tierBySeat,
  defaultTier: 'readOnly',
  boundaryBySeat,
};

// 按席取档位名：必须用 Object.hasOwn 判自有键——`constructor` 能过 NAME_RE，
// 直接取值会命中原型链，令 toolsForSeat 返回 undefined（spec §3.2）
export function tierOf(name: string): string | undefined {
  return Object.hasOwn(patternRegistry.tierBySeat, name)
    ? patternRegistry.tierBySeat[name]
    : patternRegistry.defaultTier;
}

// 按席取工具数组：返回档位数组本身（共享引用，调用方不得就地 push / sort）。
// 档位值写错时不给运行时静默兜底——由测试「tierBySeat 每个值 ∈ tools 键」在 CI 拦（spec §3.2）
export function toolsForSeat(name: string): string[] {
  // 档位名必 ∈ tools 键（由测试「tierBySeat 每个值 ∈ tools 键」在 CI 拦），`as string` 只消可选性
  return patternRegistry.tools[tierOf(name) as string];
}
