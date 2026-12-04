// 边界规则解释器（spec `2026-11-13-boundary-logic-interpreter-design.md` §4）。
// 纯函数：只依赖定义层 + 席位模型入参，不读盘、不 import 渲染层（保持 build 依赖方向）。
// 四类逻辑各一个入口：写判定 / 命令判定 / 检测可见性 / 越权处置义务；`boundaryFacts` 供渲染层取槽值。
import { boundaryRules } from './definitions/boundaryRules.ts';
import { SEAT_POLICY } from './seat-policy.ts';
import { writeScopes } from './definitions/writeScopes.ts';
import * as PTH from './definitions/paths.ts';
import * as CMD from './definitions/commands.ts';
import * as SEATS from './definitions/seats.ts';
import { TIERS } from './definitions/tiers.ts';
import { isIgnored, matchesPattern, ignoredArtifacts } from '../components/ignoredPaths.ts';
import { opText } from '../../../models/shared/op-text.ts';
import { writesOf } from '../../../models/agents/verify/writes.ts';
import type { BanView, PermissionView, ValueBase } from '../../../models/shared/operators.ts';

// ── 类型面：只描述入参与数据形状；判定顺序、文案、码值一字不动 ──────────────────
interface SeatPolicyEntry { capabilities: string[]; allowGroups: string[]; artifacts: string[] }
interface EscalationWriter { slug: string; artifact: string }
// 席数据：`display` 必填，其余是可选槽（缺省 ≠ 显式传 undefined，后者判 TemplateImpure）
interface SeatEntry {
  display: string
  roleKind?: string
  clause?: string
  writeScope?: string
  hostNoun?: string
  escalationWriter?: EscalationWriter | null
}
interface WriteScopeEntry {
  roleKind: string
  label: string
  location: string
  hostRule: { artifact: string; mode: string }
  hostNoun?: string
  excludePathItems: string[]
}
// 席位模型的最小面：权限两段 + forms 落点 + 权限组标签（其余段与本模块无关）
interface ModelForm { path?: string; prefix?: string }
interface PermissionSlot { allow?: string[] }
interface BoundaryModel {
  seat?: { id?: string; tier?: string; artifacts?: string[] }
  permissions?: { write?: PermissionSlot; command?: PermissionSlot }
  forms?: Record<string, ModelForm>
  permissionGroups?: Record<string, { label?: string }>
  defaultLanding?: string | null
  duty?: { action?: { landingMode?: string } }
}
interface StateEntry { id: string; label: string; visible: boolean }
interface Obligation { id: string; actor: string; when: string; agentForbiddenVerbs?: string[] }
interface CommandGroupDef { layer: string; purpose: string; verbs: string[] }
interface ForbiddenGroupDef { purpose: string; verbs: string[] }
interface WriteOptions { model?: BoundaryModel | null; ignored?: ((rel: string) => boolean) | null; groupId?: string }
interface EscalationArgs { recoverable?: boolean; seat?: string | null }

// 索引视图：数据表的键在数据侧是字面量，运行期按字符串（席 slug / 组名 / 状态 id）取用
const SEAT_POLICY_TABLE: Record<string, SeatPolicyEntry> = SEAT_POLICY;
const SEATS_TABLE: Record<string, SeatEntry> = SEATS.SEATS;
const WRITE_SCOPES: Record<string, WriteScopeEntry> = writeScopes;
const COMMAND_GROUPS: Record<string, CommandGroupDef> = CMD.commandGroups;
const ESCALATION_FORMS: Record<string, string> = boundaryRules.escalation.forms;
const PERMISSION_LABEL_FALLBACK: Record<string, string> = boundaryRules.permissionLabelFallback;

const hasOwn = (o: object, k: PropertyKey): boolean => Object.hasOwn(o, k);
// 配置侧一律 `Object.hasOwn`：`__proto__` / `constructor` 回落 `__default__`（与渲染层同口径）
const policyOf = (seat: string): SeatPolicyEntry => (hasOwn(SEAT_POLICY_TABLE, seat) ? SEAT_POLICY_TABLE[seat] : SEAT_POLICY_TABLE.__default__);
const seatOf = (seat: string): SeatEntry => (hasOwn(SEATS_TABLE, seat) ? SEATS_TABLE[seat] : SEATS_TABLE.__default__);
const displayOf = (slug: string): string => (hasOwn(SEATS_TABLE, slug) ? SEATS_TABLE[slug].display : SEATS_TABLE.__default__.display);
const code = (v: string): string => `\`${v}\``;
const escapeRe = (s: string): string => s.replace(/[.+^${}()|[\]\\]/g, '\\$&');
const fill = (form: string, vars: Record<string, string>): string => form.replace(/\{([a-zA-Z][\w-]*)\}/g, (m: string, k: string) => (hasOwn(vars, k) ? String(vars[k]) : m));
const normPath = (p?: ValueBase | null): string => String(p ?? '').replace(/\\/g, '/').replace(/^\.\//, '');
// 中段 `**` 跨多级目录：`ignoredPaths.matchesPattern` 只认前导 `**/`，签字账模板
// `docs/devworkflows/**/gate-record.md` 需要跨级匹配（否则深层路径会落到默认拒绝、归因丢失）
const globSegmentRe = (seg: string): string => (seg === '**' ? '.*' : escapeRe(seg).replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]'));
const matchesDeep = (rel: string, pattern: string): boolean => new RegExp(`^${String(pattern).split('/').map(globSegmentRe).join('/')}$`).test(rel);
const verbsOf = (groups: Record<string, ForbiddenGroupDef>): string[] => Object.values(groups).flatMap((g) => g.verbs);
const PATH_ITEM_TEXT = new Map<string, string>(Object.values(PTH.pathGroups).flat().map((item) => [item.id, item.text] as const));
const STATE = new Map<string, StateEntry>(boundaryRules.detection.states.map((s) => [s.id, s] as const));

function scopeOfSeat(seat: string): WriteScopeEntry | null {
  const s = seatOf(seat);
  const id = hasOwn(s, 'writeScope') ? s.writeScope : 'review.ledger';
  if (typeof id !== 'string' || id === '' || !hasOwn(WRITE_SCOPES, id)) return null;
  return WRITE_SCOPES[id];
}

// 产物路径（`forms[].path`）→ 正则：`{session}` 等占位符视作单段任意名
const artifactRe = (p: string): RegExp => new RegExp(`^${String(p).split(/\{[^}]+\}/).map(escapeRe).join('[^/]+')}$`);
// 路径组成员只有「含 `/` 或 `*`」的 text 可直接匹配路径；其余是卡面标签（如「代码」），只能按组 id 判
const isPathLike = (text: string): boolean => /[/\\*]/.test(text);
const excludedItems = (seat: string): Set<string> => new Set(scopeOfSeat(seat)?.excludePathItems ?? []);

function artifactPaths(model: BoundaryModel | null): { id: string; path: string }[] {
  const ids = model?.permissions?.write?.allow ?? [];
  const forms = model?.forms ?? {};
  return ids.map((id) => ({ id, path: forms[id]?.path }))
    .filter((x): x is { id: string; path: string } => typeof x.path === 'string' && x.path !== '');
}

/**
 * 写判定：席 + 路径（或组 id）→ 允许 / 拒绝。
 * 顺序：允许产物（显式放行，含 gitignore 例外）→ 禁写源 → .gitignore → 默认拒绝。
 */
export function decideWrite(seat: string, path: string, opts: WriteOptions = {}) {
  const model = opts.model ?? null;
  const ignored = opts.ignored ?? isIgnored;
  const allowIds = model?.permissions?.write?.allow ?? [];
  const excluded = excludedItems(seat);

  if (opts.groupId) {
    const gid = opts.groupId;
    if (allowIds.includes(gid)) return { decision: 'allow', ruleId: `write.allow:${gid}`, reason: '席位模型允许的产物' };
    if (gid === 'signoff-ledger') return { decision: 'deny', ruleId: 'SIGNOFF_LEDGER', reason: '签字账全局禁写' };
    if (PATH_ITEM_TEXT.has(gid) && !excluded.has(gid)) return { decision: 'deny', ruleId: `pathGroups:${gid}`, reason: '命中禁写路径项' };
    return { decision: 'deny', ruleId: 'write.denyByDefault', reason: '不在允许落点内（默认拒绝）' };
  }

  const p = normPath(path);
  for (const a of artifactPaths(model)) {
    if (artifactRe(a.path).test(p)) return { decision: 'allow', ruleId: `write.allow:${a.id}`, reason: '席位模型允许的产物' };
  }
  for (const [group, items] of Object.entries(PTH.pathGroups)) {
    for (const item of items) {
      if (excluded.has(item.id) || !isPathLike(item.text)) continue;
      if (matchesPattern(p, item.text)) return { decision: 'deny', ruleId: `pathGroups:${group}:${item.id}`, reason: '命中禁写路径项' };
    }
  }
  if (matchesDeep(p, PTH.SIGNOFF_LEDGER.template)) {
    return { decision: 'deny', ruleId: 'SIGNOFF_LEDGER', reason: '签字账全局禁写' };
  }
  if (ignored(p)) return { decision: 'deny', ruleId: 'gitignore', reason: '.gitignore 兜底禁写' };
  return { decision: 'deny', ruleId: 'write.denyByDefault', reason: '不在允许落点内（默认拒绝）' };
}

// 命令组内 verb 的前缀口径：`scs ledger gate <目录>` 先截参数段
const verbPrefix = (v: string): string => String(v).split(/\s+</)[0].trim();

/** 席位模型 `permissions.command.allow` → 允许组 ID（唯一实现；渲染层与测试都从这里取） */
export function commandGroupsOfModel(model: BoundaryModel | null): string[] | null {
  const ids = model?.permissions?.command?.allow;
  if (!Array.isArray(ids)) return null;
  const forms = model?.forms ?? {};
  const hit = new Set<string>();
  for (const id of ids) {
    const prefix = forms[id]?.prefix;
    if (typeof prefix !== 'string' || prefix === '') continue;
    for (const [g, def] of Object.entries(CMD.commandGroups)) {
      if ((def.verbs || []).some((v) => v === prefix || verbPrefix(v) === prefix)) hit.add(g);
    }
  }
  return Object.keys(CMD.commandGroups).filter((g) => hit.has(g));
}

function allowedVerbs(model: BoundaryModel | null): string[] {
  return (commandGroupsOfModel(model) ?? []).flatMap((g) => COMMAND_GROUPS[g].verbs);
}

// git 子命令形态（`git [options] <verb>`）与单 token verb 对齐；多词 verb 仍按原文前缀
function matchesVerb(cmd: string, verb: string): boolean {
  const c = String(cmd).trim();
  const v = String(verb).trim();
  if (c.startsWith(v)) return true;
  const m = c.match(/^git\s+(?:-[^\s]+\s+)*(.+)$/);
  if (!m) return false;
  const rest = m[1];
  return rest.startsWith(v) || (!v.includes(' ') && rest.split(/\s+/)[0] === v);
}

const longest = (hits: string[]): number => hits.reduce((max, h) => Math.max(max, h.length), 0);

// 环境变量赋值五形态（与 forbiddenGroups['env.assign'] 的 purpose 对齐）
export function isEnvAssign(cmd: string): boolean {
  const s = String(cmd).trim();
  return /^[A-Za-z_][A-Za-z0-9_]*=/.test(s)
    || /^export\s+[A-Za-z_][A-Za-z0-9_]*=/.test(s)
    || /^\$env:[A-Za-z_][A-Za-z0-9_]*=/i.test(s)
    || /^set\s+[A-Za-z_][A-Za-z0-9_]*=/i.test(s)
    || /^setx\s+/i.test(s);
}

/**
 * 命令判定：席 + 命令 → 允许 / 拒绝。
 * 顺序：env 赋值 → 禁止组 → 允许组；允许与禁止同时命中按最长前缀（同 `schema.mjs:44-55`）。
 */
export function decideCommand(seat: string, cmd: string, opts: { model?: BoundaryModel | null } = {}) {
  const model = opts.model ?? null;
  if (isEnvAssign(cmd)) return { decision: 'deny', ruleId: 'forbiddenGroups:env.assign', matched: [] };

  // 禁止 verb 按组排除 env.assign（不按字面「含 =」过滤：`setx VAR …` 不含 =，也必须留在 env 分支）
  const denyVerbs = Object.entries(CMD.forbiddenGroups)
    .filter(([g]) => g !== boundaryRules.command.envGroup)
    .flatMap(([, def]) => def.verbs);
  const allowVerbs = model ? allowedVerbs(model) : [];
  const denyHits = denyVerbs.filter((v) => matchesVerb(cmd, v));
  const allowHits = allowVerbs.filter((v) => matchesVerb(cmd, v));

  if (denyHits.length === 0 && allowHits.length === 0) {
    return { decision: 'deny', ruleId: 'command.denyByDefault', matched: [] };
  }
  if (denyHits.length === 0) return { decision: 'allow', ruleId: 'command.allow', matched: allowHits };
  if (allowHits.length === 0) return { decision: 'deny', ruleId: 'forbiddenGroups', matched: denyHits };
  const allowed = longest(allowHits) > longest(denyHits);
  return { decision: allowed ? 'allow' : 'deny', ruleId: allowed ? 'command.allow:longestPrefix' : 'forbiddenGroups:longestPrefix', matched: allowed ? allowHits : denyHits };
}

/** 检测可见性：写场景状态 → `git status --porcelain` 是否可见（未知状态抛错，不静默放行） */
export function visibility(stateId: string) {
  const s = STATE.get(stateId);
  if (!s) {
    const e = new Error(`UnknownState: ${stateId}`) as Error & { code: string };
    e.code = 'UnknownState';
    throw e;
  }
  return { visible: s.visible, reason: s.label };
}

function agentForbiddenVerbsOf(o: Obligation): string[] {
  const wanted = o.agentForbiddenVerbs ?? [];
  return verbsOf({ git: CMD.forbiddenGroups['git.write'] }).filter((v) => wanted.includes(v));
}

function obligationText(o: Obligation, seat: string | null): string {
  const forms = boundaryRules.escalation.forms;
  if (o.id === 'record') {
    return fill(forms.record, { fields: boundaryRules.escalation.recordFields.join(' + '), writer: seat ? escalationWriterOf(seat) : '' });
  }
  if (o.id === 'restore') return fill(forms.restore, { verbs: agentForbiddenVerbsOf(o).map(code).join(' / ') });
  return ESCALATION_FORMS[o.id];
}

/** 越权处置义务：可复原 / 不可复原场景 → 适用义务清单（文本同卡面口径） */
export function escalationObligations({ recoverable, seat = null }: EscalationArgs = {}) {
  const applicable = boundaryRules.escalation.obligations.filter((o) => o.when === 'always'
    || (o.when === 'recoverable' && recoverable === true)
    || (o.when === 'unrecoverable' && recoverable === false));
  return { obligations: applicable.map((o) => ({ id: o.id, actor: o.actor, when: o.when, text: obligationText(o, seat) })) };
}

// 槽 10 同款：禁写集合指针句（排除项按本席写作用域追加）
function forbiddenPathsOf(seat: string): string {
  const base = `${code('pathGroups')} 与 spec / plan 的写法项`;
  const exclusions = scopeOfSeat(seat)?.excludePathItems ?? [];
  if (exclusions.length === 0) return base;
  const texts = exclusions
    .map((id) => PATH_ITEM_TEXT.get(id))
    .filter((t): t is string => typeof t === 'string' && t !== '')
    .map((t) => `「${t}」`)
    .join('、');
  return texts === '' ? base : `${base}（本席按写作用域排除${texts}）`;
}

// 槽 6 同款：越权者写谁的产物；未登记 = 空串，显式 null/undefined = 配置错（TemplateImpure）
function escalationWriterOf(seat: string): string {
  const s = seatOf(seat);
  if (!hasOwn(s, 'escalationWriter')) return '';
  const ew = s.escalationWriter;
  if (ew === undefined || ew === null) {
    const e = new Error('TemplateImpure: ESCALATION_WRITER') as Error & { code: string };
    e.code = 'TemplateImpure';
    throw e;
  }
  const d = displayOf(ew.slug);
  const a = code(ew.artifact);
  return ew.slug === seat ? `越权者即本席，写 ${a}。` : `交${d}在 ${a} 独立复算。`;
}

// 检测状态取值守卫：缺项 = 配置错，发 TemplateImpure 码（不在导入期抛无码 TypeError）
function stateLabel(id: string): string {
  const s = STATE.get(id);
  if (!s) {
    const e = new Error(`TemplateImpure: DETECTION_LIMIT:${id}`) as Error & { code: string };
    e.code = 'TemplateImpure';
    throw e;
  }
  return s.label;
}

/** 固定禁令标签的唯一取法：模型 `permissionGroups` 优先，其次定义层 fallback */
const permissionLabelOf = (model: BoundaryModel | null) => (id: string): string =>
  model?.permissionGroups?.[id]?.label ?? PERMISSION_LABEL_FALLBACK[id] ?? id;

/** 渲染层取用的四个槽值（模型可省略：patternRegistry 导入期无模型，标签走 fallback） */
export function boundaryFacts(seat: string, model: BoundaryModel | null = null) {
  const labelOf = permissionLabelOf(model);
  const ACTION_FORBID = `${boundaryRules.fixedProhibitions
    .map((p) => opText('fixedProhibition', { id: p.id, label: labelOf(p.id) })).join('；')}。`;
  const WRITE_DEFAULT = opText('writeForbid', { mode: 'deny-by-default', sources: forbiddenPathsOf(seat) });
  const ESCALATION_OBLIGATIONS = boundaryRules.escalation.obligations.map((o) => obligationText(o, seat)).join('\n');
  const DETECTION_LIMIT = opText('detectionBlindText', {
    ignored: stateLabel('ignored'),
    committed: stateLabel('committed'),
    restored: stateLabel('restored'),
  });
  return { ACTION_FORBID, WRITE_DEFAULT, ESCALATION_OBLIGATIONS, DETECTION_LIMIT };
}

// ── T2：段树的结构化视图（零参算子的取数面；这里只产 id / 路径 / 短标签，不产整句） ──

/** 表单标签（`h.F` 的最小面）：产物 / 命令 id → 卡面短名 */
type FormLabels = Record<string, { text?: string }>

/** 命令白名单组（唯一实现）：席序优先，未列出的组按定义层顺序补后；只收 run 组与席级组 */
export function allowGroupIds(seat: string, model: BoundaryModel | null): string[] {
  const derived = commandGroupsOfModel(model)
  const policyOrder = Array.isArray(policyOf(seat).allowGroups) ? policyOf(seat).allowGroups : []
  if (derived === null) {
    return policyOrder.filter((g) => COMMAND_GROUPS[g]?.layer === 'run' || hasOwn(CMD.seatGroups ?? {}, g))
  }
  return [
    ...policyOrder.filter((g) => derived.includes(g)),
    ...Object.keys(COMMAND_GROUPS).filter((g) => derived.includes(g) && !policyOrder.includes(g)),
  ]
}

/** 「权限」段视图：档位事实 + 写文件行 + 跑命令行所需的全部可判值 */
export function permissionViewOf(model: BoundaryModel | null, F: FormLabels): PermissionView {
  const seat = String(model?.seat?.id ?? '')
  const s = seatOf(seat)
  const scope = scopeOfSeat(seat)
  const tier = String(model?.seat?.tier ?? '')
  const tools = (TIERS as Record<string, string[]>)[tier] ?? []
  const writeAllow = (model?.permissions?.write?.allow ?? []).map((id) => F[id]?.text ?? id)
  const commandLabels = (model?.permissions?.command?.allow ?? []).map((id) => F[id]?.text ?? id)
  const roleKind = hasOwn(s, 'roleKind') && typeof s.roleKind === 'string' ? s.roleKind : (scope?.roleKind ?? '')
  return {
    policy: writesOf(model ?? {}),
    roleKind,
    display: s.display,
    tier,
    tools,
    writeAllow,
    canWrite: tools.includes('Write'),
    scopeLabel: scope?.location ?? '本轮账本目录',
    commandLabels,
  }
}

/** 「禁止事项」段视图：四组所需的结构化值（固定禁令 / 禁止写 / 禁止命令 / 命令默认拒绝） */
export function banViewOf(model: BoundaryModel | null): BanView {
  const seat = String(model?.seat?.id ?? '')
  const s = seatOf(seat)
  const scope = scopeOfSeat(seat)
  const hostNoun = hasOwn(s, 'hostNoun') && typeof s.hostNoun === 'string' && s.hostNoun !== ''
    ? s.hostNoun
    : (scope?.hostNoun ?? '')
  const exclusions = (scope?.excludePathItems ?? [])
    .map((id) => PATH_ITEM_TEXT.get(id))
    .filter((t): t is string => typeof t === 'string' && t !== '')
  const groups = allowGroupIds(seat, model)
  return {
    fixed: boundaryRules.fixedProhibitions.map((p) => ({ id: p.id, label: permissionLabelOf(model)(p.id) })),
    hostRule: { artifact: scope?.hostRule.artifact ?? '', mode: scope?.hostRule.mode ?? '', hostNoun },
    protectedPaths: PTH.PROTECTED_WRITE_PATHS.map((t) => ({
      mode: t.reasonKind === 'transcript' ? 'signoff-ledger' as const : 'data-root' as const,
      template: t.template,
    })),
    deny: { exclusions },
    fallbackExceptions: ignoredArtifacts(model ?? {}).length > 0,
    allowGroups: groups,
    hasAllowGroups: groups.length > 0,
  }
}
