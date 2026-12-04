// 配置 / 模板校验（spec §3.5 九条不变量）：**五个 CLI 码的唯一发射点**（spec:161）。
// 由 `cli.mjs` 在 `gate` 与 `policy --dump` 两处调用；本模块只判、不写盘、不改任何数据。
// 归码优先级写死（spec:99）：**形态 → 存在性 → 禁止**——三条不重复报。
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as CAP from '../policy/definitions/capabilities.ts';
import { tierOfCapabilities } from '../policy/definitions/tiers.ts';
import * as CMD from '../policy/definitions/commands.ts';
import * as ART from '../policy/definitions/artifacts.ts';
import * as SEATS from '../policy/definitions/seats.ts';
import * as PTH from '../policy/definitions/paths.ts';
import { writeScopes } from '../policy/definitions/writeScopes.ts';
import { SEAT_POLICY } from '../policy/seat-policy.ts';
import { SLOTS, assertTemplatePure, slotValues } from './renderBoundary.ts';
import { toolsForSeat } from './patternRegistry.ts';
import type { ValueBase } from '../../../models/shared/operators.ts';

const HERE = dirname(fileURLToPath(import.meta.url));

// ── 类型面：只描述配置层 / 定义层的形状（两侧都是字面量对象），五条判据与文案一字不动 ──
/** 带码错误：`code` 是 CLI 五码之一，`detail` 已拼进 message */
interface CodedError extends Error { code: string }

/** 越界上报人（`esc` 槽 6）：席 slug + 落点产物名 */
interface EscalationWriter { slug: string; artifact: string }

/** 席条目（`seats`）：显示名 + 席级文本槽 + 越界上报人 */
interface SeatEntry {
  display: string
  writeScope?: string
  roleKind?: string
  hostNoun?: string
  escalationWriter?: EscalationWriter | null
}

/** 策略条目（`seat-policy`）：三键配置（`LiteralInConfig` 按三键名取值比对） */
interface PolicyEntry {
  capabilities: string[]
  allowGroups: string[]
  artifacts: string[]
}

/** 产物归属（`artifacts`）：`host: true` 只配议长归属 */
interface ArtifactEntry { owner: string; host?: boolean; note?: string }

/** 命令组（`commandGroups`）：`layer` 决定是否落卡 */
interface CommandGroupEntry { layer: string; purpose: string; verbs: string[] }

/** 席级组（`seatGroups`）：本轮为空集，形态仍按 verbs 声明 */
interface SeatGroupEntry { verbs: string[] }

/** 写作用域（`writeScopes`）：短标签 + 结构化的禁止写参数 + 按 scope 的排除项 */
interface WriteScopeEntry {
  roleKind: string
  label: string
  location: string
  hostRule: { artifact: string; mode: string }
  excludePathItems: string[]
}

/** 路径项（`pathGroups`）：`id` 供排除引用，`text` 供卡面 */
interface PathItem { id: string; text: string }

/** 引号字面量命中：值 + 行号 */
interface LiteralHit { value: string; line: number }

// 索引视图：这几张表的键在数据侧是字面量，运行期按席 slug / 组名 / 能力名（字符串）取用
const SEAT_TABLE: Record<string, SeatEntry> = SEATS.SEATS
const POLICY_TABLE: Record<string, PolicyEntry> = SEAT_POLICY
const ARTIFACT_TABLE: Record<string, ArtifactEntry> = ART.artifacts
const COMMAND_TABLE: Record<string, CommandGroupEntry> = CMD.commandGroups
const CAPABILITY_TOOLS: Record<string, string[]> = CAP.capabilities
const SCOPE_TABLE: Record<string, WriteScopeEntry> = writeScopes

// 报文路径一律仓内 POSIX 相对路径（spec:197）：首行会被贴进日志与账本，禁绝对路径 / 盘符 / file://
const CFG_REL = 'src/docgen/builders/agents/policy/seat-policy.ts';
const CFG_PATH = join(HERE, '..', 'policy', 'seat-policy.ts');
const TPL_REL = 'src/docgen/builders/agents/templates/boundary.md.tpl';
const TPL_PATH = join(HERE, '..', 'templates', 'boundary.md.tpl');
const DEF_REL = 'src/docgen/builders/agents/policy/definitions';
const DEF_DIR = join(HERE, '..', 'policy', 'definitions');
// 席 slug / 显示名允许出现的位置（spec §3.5 不变量 3）：`seats.mjs` 是显示名的唯一住处，故不扫；
// 其余五个定义文件的例外只有两处 —— `artifacts.owner`（归属）与席级组键名 `seat:<slug>.extra`
const DEF_FILES = ['capabilities.mjs', 'tiers.mjs', 'commands.mjs', 'paths.mjs', 'artifacts.mjs'];
// 定义层已全部转 .ts（capabilities / tiers / commands / paths / artifacts）。
// DEF_FILES 保留原相对路径只因它同时用于判据报文与例外比较，读盘时按这张表换后缀 —— 报文口径不变。
const DEF_TS = new Set(['capabilities.mjs', 'tiers.mjs', 'commands.mjs', 'paths.mjs', 'artifacts.mjs']);
const defFilePath = (f: string) => join(DEF_DIR, DEF_TS.has(f) ? f.replace(/\.mjs$/, '.ts') : f);
const CONFIG_KEYS = ['capabilities', 'allowGroups', 'artifacts'] as const;
const ID = /^[a-z][a-z0-9.:-]*$/;                    // = spec §3.4 归码谓词（与测试同一口径，不另造）
const SEAT_GROUP = /^seat:([a-z][a-z0-9-]*)\.extra$/;

const hasOwn = (o: object, k: PropertyKey) => Object.hasOwn(o, k);
function fail(code: string, detail: string): never {
  const e = new Error(`${code}: ${detail}`) as CodedError;
  e.code = code;
  throw e;
}
// 只剥注释：配置层若用注释藏路径 / 命令，仍需判红（与 testcase §0.3 的 `stripComments` 同口径）
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
const lineOf = (src: string, needle: string) => {
  const i = src.indexOf(needle);
  return i < 0 ? 1 : src.slice(0, i).split('\n').length;
};
// 违规值所在行：先定位**席块**起点，再在块内找该值（同一字面量可能在多席重复出现，
// 全局 `indexOf` 会把它报成第一处，红点就指错了席）
const lineOfValue = (src: string, seat: string, value: ValueBase | null | undefined) => {
  const lines = src.split('\n');
  const start = lines.findIndex((l) => l.includes(`'${seat}'`));
  if (start < 0) return lineOf(src, String(value));
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    // 块尾 = 下一条席键（缩进无关：席键的值是数组、不是对象，故 `'x': {` 只会命中药席键）
    if (/^\s*'[^']+'\s*:\s*\{/.test(lines[i]) || /^\s*__default__\s*:/.test(lines[i])) { end = i; break; }
  }
  const esc = String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const quoted = new RegExp("['\"`]" + esc + "['\"`]");
  for (let i = start; i < end; i += 1) if (quoted.test(lines[i])) return i + 1;
  return start + 1;
};

// closed-world 允许集（spec §3.7 / 不变量 2）：对象键（席 slug）与三键名不计入字面量，
// 但原始扫串会把键一起抓出来，故仍列入允许集；`__default__` 是保留键。
function allowedLiterals(): Set<string> {
  return new Set([
    ...Object.keys(CAP.capabilities),
    ...Object.keys(CMD.commandGroups),
    ...Object.keys(CMD.forbiddenGroups),
    ...Object.keys(CMD.seatGroups ?? {}),
    ...Object.keys(ART.artifacts),
    ...SEATS.SEAT_NAMES,
    // 三键名本身不计入字面量（spec §3.7 `spec:128`）：带引号的键是合法写法，不得判红
    ...CONFIG_KEYS,
    '__default__',
  ]);
}
// 全部引号字面量（单 / 双 / 反引号）及其行号：值里出现路径 / 命令时仍要能定位到行
function literalHits(src: string): LiteralHit[] {
  const out: LiteralHit[] = [];
  stripComments(src).split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`\n]*)`/g)) {
      out.push({ value: m[1] ?? m[2] ?? m[3], line: i + 1 });
    }
  });
  return out;
}

export function validatePolicy() {
  // 组级 layer 先于一切席级判据（spec §3.1）：组数据坏了，后面的组引用校验都无意义
  CMD.validateCommandLayers(CMD.commandGroups);
  const cfgSrc = readFileSync(CFG_PATH, 'utf8');
  const seats = Object.keys(SEAT_POLICY);
  const seatNames = SEATS.SEAT_NAMES;

  // ---- 不变量 1（席键面）：SEATS 必须含 SEAT_POLICY 的全部席键 + 保留键 `__default__`，且 display 非空 ----
  if (!hasOwn(SEAT_POLICY, '__default__') || !hasOwn(SEATS.SEATS, '__default__')) {
    fail('UnknownPolicyRef', '__default__:seat=__default__');
  }
  for (const seat of seats) {
    if (!hasOwn(SEATS.SEATS, seat)) fail('UnknownPolicyRef', `${seat}:seat=${seat}`);
    if (String(SEAT_TABLE[seat].display ?? '').trim() === '') fail('UnknownPolicyRef', `${seat}:seat=${seat}`);
  }

  // ---- 不变量 2（形态）/ 1（存在性）/ 4·5（禁止）：逐席逐键，归码优先级 = 形态 → 存在性 → 禁止 ----
  for (const seat of seats) {
    const p = POLICY_TABLE[seat];
    const keys = Object.keys(p);
    if (keys.length !== CONFIG_KEYS.length || CONFIG_KEYS.some((k) => !hasOwn(p, k))) {
      fail('LiteralInConfig', `${CFG_REL}:${lineOf(cfgSrc, `'${seat}'`)}`);
    }
    for (const key of CONFIG_KEYS) {
      const values = p[key];
      if (!Array.isArray(values)) fail('LiteralInConfig', `${CFG_REL}:${lineOf(cfgSrc, `'${seat}'`)}`);
      for (const v of values) {
        // 形态：必须是合法 ID（不是 → LiteralInConfig；形态对但未登记 → 下一条 UnknownPolicyRef）
        if (typeof v !== 'string' || !ID.test(v)) fail('LiteralInConfig', `${CFG_REL}:${lineOfValue(cfgSrc, seat, v)}`);
        if (key === 'capabilities') {
          if (!hasOwn(CAP.capabilities, v)) fail('UnknownPolicyRef', `${seat}:capability=${v}`);
        } else if (key === 'allowGroups') {
          // 存在性 = 定义层**登记过**即可（允许 ∪ 禁止 ∪ 席级）；「属禁止 / 越席」是下一关的归码，
          // 故已登记的禁止组必须先过存在性再报 `:forbidden`（B09：「不得先报 UnknownPolicyRef」）
          if (!hasOwn(CMD.commandGroups, v) && !hasOwn(CMD.forbiddenGroups, v) && !hasOwn(CMD.seatGroups ?? {}, v)) {
            fail('UnknownPolicyRef', `${seat}:group=${v}`);
          }
          if (hasOwn(CMD.forbiddenGroups, v)) fail('ForbiddenGroupGranted', `${seat}:${v}:forbidden`);
          const m = SEAT_GROUP.exec(v);
          if (m && m[1] !== seat) fail('ForbiddenGroupGranted', `${seat}:${v}:other-seat`);
        } else if (!hasOwn(ART.artifacts, v)) {
          fail('UnknownPolicyRef', `${seat}:artifact=${v}`);
        }
      }
    }
  }

  // ---- 不变量 2（closed-world 兜底）：三键之外的字符串字面量一律判红（含拼错 / 多出的键）----
  const allowed = allowedLiterals();
  for (const hit of literalHits(cfgSrc)) {
    if (!allowed.has(hit.value)) fail('LiteralInConfig', `${CFG_REL}:${hit.line}`);
  }

  // ---- 不变量 3：席 slug 不得作为**权限授予键**出现在定义层；显示名只许出现在 `seats.mjs` ----
  // 例外①（spec §3.5 #3）：`artifacts.owner` 是**归属**，值 ∈ `SEAT_NAMES ∪ {'host'}` 且 `'host'` 只配 `host: true`
  for (const def of Object.values(ARTIFACT_TABLE)) {
    const owner = def?.owner;
    if (!seatNames.includes(owner) && owner !== 'host') fail('SeatNameInDefinition', `${DEF_REL}/artifacts.mjs`);
    if (owner === 'host' && def.host !== true) fail('SeatNameInDefinition', `${DEF_REL}/artifacts.mjs`);
  }
  for (const f of DEF_FILES) {
    const src = stripComments(readFileSync(defFilePath(f), 'utf8'));
    for (const slug of seatNames) {
      let i = src.indexOf(slug);
      while (i >= 0) {
        const ownerOk = f === 'artifacts.mjs' && /owner:\s*'$/.test(src.slice(0, i));
        const seatGroupOk = f === 'commands.mjs' && /seat:$/.test(src.slice(0, i))
          && src.startsWith('.extra', i + slug.length);
        if (!ownerOk && !seatGroupOk) fail('SeatNameInDefinition', `${DEF_REL}/${f}`);
        i = src.indexOf(slug, i + slug.length);
      }
    }
    for (const seat of Object.keys(SEAT_TABLE)) {
      if (src.includes(SEAT_TABLE[seat].display)) fail('SeatNameInDefinition', `${DEF_REL}/${f}`);
    }
  }

  // ---- 不变量 1（槽 6 引用面）：`escalationWriter` 的 `slug` / `artifact` 必须指到已登记项 ----
  // 缺这层时 `renderBoundary` 的 `displayOf` 会静默回落 `__default__.display`，卡面变成「默认席写 …」而无一码。
  for (const [slug, seat] of Object.entries(SEAT_TABLE)) {
    if (slug === '__default__' || !hasOwn(seat, 'escalationWriter')) continue;
    const ew = seat.escalationWriter;
    if (!ew || typeof ew !== 'object') fail('UnknownPolicyRef', `${slug}:escalationWriter=invalid`);
    if (!hasOwn(SEATS.SEATS, ew.slug) || !seatNames.includes(ew.slug)) {
      fail('UnknownPolicyRef', `${slug}:escalationWriter=${ew.slug ?? '(missing)'}`);
    }
    if (!hasOwn(ART.artifacts, ew.artifact)) {
      fail('UnknownPolicyRef', `${slug}:escalationWriter-artifact=${ew.artifact ?? '(missing)'}`);
    }
  }

  // ---- 不变量 8：席级组内容合法（方向② 撞禁止 → `:verb`；方向① 越出允许集 → `:not-allowed`）----
  // 撞禁止的判定：**已登记的允许 verb 直接放行**（否则单 token 禁令会误伤允许组里含该 token 的整条命令）；
  // 其余按「禁止 verb 的 token 序列」做**连续子序列**匹配——`git commit` 撞 `commit`、`x node -e y` 撞 `node -e`
  // 口径偏离（已知，待回流 spec §3.5 #8「token 交集为空」）：允许清单优先于 token 交集，否则误伤不可解；
  // 代价是「允许组若误收危险命令」时席级组不再兜，靠允许组本身受审（本条不设第二道网）。
  const allowVerbs = new Set(Object.values(CMD.commandGroups).flatMap((g) => g.verbs));
  const denySeqs = Object.values(CMD.forbiddenGroups).flatMap((g) => g.verbs)
    .map((v) => String(v).split(/\s+/).filter(Boolean));
  const containsSeq = (tokens: string[], seq: string[]) => seq.length > 0
    && tokens.some((_, i) => seq.every((t, k) => tokens[i + k] === t));
  for (const [g, def] of Object.entries<SeatGroupEntry>(CMD.seatGroups ?? {})) {
    const m = SEAT_GROUP.exec(g);
    if (!m || !seatNames.includes(m[1])) fail('SeatNameInDefinition', `${DEF_REL}/commands.mjs`);
    const verbs = Array.isArray(def?.verbs) ? def.verbs : [];
    for (const v of verbs) {
      if (allowVerbs.has(v)) continue;
      const tokens = String(v).split(/\s+/).filter(Boolean);
      if (denySeqs.some((seq) => containsSeq(tokens, seq))) {
        fail('ForbiddenGroupGranted', `${m[1]}:${g}:verb`);
      }
    }
    for (const v of verbs) if (!allowVerbs.has(v)) fail('ForbiddenGroupGranted', `${m[1]}:${g}:not-allowed`);
  }

  // ---- S6-B 不变量 10 / 13 / 14：路径项 ID、写作用域引用、按 scope 排除白名单、scope 绑定 ----
  // 必须在末尾的 `slotValues` 全量循环**之前**：否则未知 scope 在渲染期取空串前先撞别的判据，
  // `UnknownPolicyRef: <席>:writeScope=…` 永远发不出来（S6-B §3.3 / §5）。
  const RESERVED_IDS = new Set(['constructor', '__proto__', 'prototype', 'toString', 'valueOf', 'hasOwnProperty']);
  const ITEM_ID_RE = /^[a-z][a-z0-9.-]*$/;
  const itemIds = new Set();
  for (const item of Object.values(PTH.pathGroups).flat()) {
    const id = item?.id;
    const text = item?.text;
    if (typeof id !== 'string' || !ITEM_ID_RE.test(id) || RESERVED_IDS.has(id)) {
      fail('UnknownPolicyRef', `paths:item=${typeof id === 'string' ? id : '(missing)'}`);
    }
    if (typeof text !== 'string' || text.trim() === '') fail('UnknownPolicyRef', `paths:item=${id}`);
    if (itemIds.has(id)) fail('UnknownPolicyRef', `paths:item=${id}:duplicate`);
    itemIds.add(id);
  }
  const scopeKeys = Object.keys(writeScopes);
  if (scopeKeys.length !== 3 || !scopeKeys.includes('review.ledger') || !scopeKeys.includes('spec.testcase')
    || !scopeKeys.includes('review.host')) {
    const extra = scopeKeys.find((k) => !['review.ledger', 'spec.testcase', 'review.host'].includes(k)) ?? '(missing)';
    fail('ForbiddenGroupGranted', `writeScope=${extra}:not-allowed`);
  }
  const ALLOWED_EXCLUSIONS: Record<string, string[]> = { 'review.ledger': [], 'spec.testcase': ['code.test'], 'review.host': [] };
  const HOST_RULE_MODES = ['host-transcript', 'main-agent', 'no-fill-others'];
  for (const [scope, def] of Object.entries(SCOPE_TABLE)) {
    const hr = def?.hostRule;
    if (typeof def?.roleKind !== 'string' || def.roleKind.trim() === ''
      || typeof def?.label !== 'string' || def.label.trim() === ''
      || typeof def?.location !== 'string' || def.location.trim() === ''
      || !hr || typeof hr !== 'object'
      || typeof hr.artifact !== 'string' || hr.artifact.trim() === ''
      || typeof hr.mode !== 'string' || !HOST_RULE_MODES.includes(hr.mode)) {
      fail('UnknownPolicyRef', `writeScope=${scope}:empty`);
    }
    if (!Array.isArray(def?.excludePathItems)) fail('UnknownPolicyRef', `writeScope=${scope}:excludePathItem=(invalid)`);
    const seenExclusions = new Set();
    for (const e of def.excludePathItems) {
      if (typeof e !== 'string' || !itemIds.has(e)) fail('UnknownPolicyRef', `writeScope=${scope}:excludePathItem=${e}`);
      if (seenExclusions.has(e)) fail('UnknownPolicyRef', `writeScope=${scope}:excludePathItem=${e}:duplicate`);
      seenExclusions.add(e);
      if (!ALLOWED_EXCLUSIONS[scope].includes(e)) {
        fail('ForbiddenGroupGranted', `writeScope=${scope}:excludePathItem=${e}:not-allowed`);
      }
    }
  }
  for (const seat of Object.keys(SEAT_TABLE)) {
    if (seat === '__default__') continue;
    const s = SEAT_TABLE[seat];
    if (!hasOwn(s, 'writeScope')) continue;
    const v = s.writeScope;
    const shown = typeof v === 'string' && v.trim() !== '' ? v : '(missing)';
    if (typeof v !== 'string' || v.trim() === '' || !scopeKeys.includes(v)) {
      fail('UnknownPolicyRef', `${seat}:writeScope=${shown}`);
    }
    if (v === 'spec.testcase' && seat !== 'senior-sdet') {
      fail('ForbiddenGroupGranted', `${seat}:writeScope=spec.testcase:not-allowed`);
    }
  }
  // 席级文本槽（`ROLE_KIND` / 主持席称谓的席级覆盖）：空串 / 非字符串会渲出空句，必须判红（形态 → 存在性 → 禁止）
  for (const [seat, s] of Object.entries(SEAT_TABLE)) {
    for (const k of ['roleKind', 'hostNoun'] as const) {
      if (!hasOwn(s, k)) continue;
      if (typeof s[k] !== 'string' || s[k].trim() === '') {
        fail('UnknownPolicyRef', `${seat}:${k}=(invalid)`);
      }
    }
  }
  // 席级 `roleKind` 会渲成卡面首句「你是<roleKind>（<display>）」：若写成**其他席**的显示名，
  // 会出现「你是审计（精算）」这种撞名；本席自己的 display 允许（如「阅读取证员」含「取证」）。
  const seatDisplays = Object.entries(SEAT_TABLE)
    .filter(([k, v]) => k !== '__default__' && typeof v?.display === 'string' && v.display.trim() !== '')
    .map(([k, v]) => [k, v.display]);
  for (const [seat, s] of Object.entries(SEAT_TABLE)) {
    if (!hasOwn(s, 'roleKind')) continue;
    for (const [other, display] of seatDisplays) {
      if (other !== seat && s.roleKind!.includes(display)) {
        fail('SeatNameInDefinition', `${seat}:roleKind=${s.roleKind}`);
      }
    }
  }
  // 显示名扫描面（S6-B §3.3 / S3-A §5）：只判 `roleKind` / `label` 两个结构化字段，不把 `hostRule` 或全文并入——
  // §9 的 `display: '议长'` 与 `hostRule` 里的「议长」同词，按全文 includes 判会让登记新席必红。
  for (const seat of Object.keys(SEAT_TABLE)) {
    const display = SEAT_TABLE[seat]?.display;
    if (typeof display !== 'string' || display.trim() === '') continue;
    for (const def of Object.values(SCOPE_TABLE)) {
      for (const field of ['roleKind', 'label'] as const) {
        if (String(def?.[field] ?? '').includes(display)) fail('SeatNameInDefinition', `${DEF_REL}/writeScopes.mjs`);
      }
    }
  }

  // ---- 不变量 6：模板违反 §3.4 纯度三条 / 白名单登记清单类成员 → TemplateImpure ----
  assertTemplatePure();

  // ---- 不变量 7：槽集恰合（模板槽集 = 渲染器消费的槽集 = §3.4 表；每槽至少被引用一次）----
  const impure = (fragment: string): never => {
    const e = new Error(`TemplateImpure: ${TPL_REL}:${fragment}`) as CodedError;
    e.code = 'TemplateImpure';
    throw e;
  };
  const tplSlots = new Set([...readFileSync(TPL_PATH, 'utf8').matchAll(/\{\{([A-Z_]+)\}\}/g)].map((m) => m[1]));
  for (const s of SLOTS) if (!tplSlots.has(s)) impure(s);
  for (const s of tplSlots) if (!SLOTS.includes(s)) impure(s);

  // ---- 不变量 9：`capabilities` 展开 ≡ `patternRegistry.toolsForSeat(席)`（同一事实的两处表达必须相等）----
  for (const seat of seats) {
    const caps = POLICY_TABLE[seat].capabilities;
    const derived = tierOfCapabilities(caps);
    const expanded = caps.flatMap((c) => CAPABILITY_TOOLS[c]);
    if (!derived || expanded.join(',') !== toolsForSeat(seat).join(',')) {
      fail('UnknownPolicyRef', `${seat}:tier=${derived ?? 'unregistered'}`);
    }
  }

  // ---- S3（spec §3.2 / §3.3）：卡面只渲染 run 组，席位若配了非 run 组 = 构建期红（不静默过滤）----
  validateSeatLayers();

  // 槽值守卫（spec:57 / spec:93）：逐席取值——显式 `undefined` / `null` → TemplateImpure（片段 = 槽名）；
  // 「缺省未声明」的可选槽走缺省分支，不在此报错。渲染器与 dump 共用同一套取值，故此处一遍即够。
  for (const seat of Object.keys(SEAT_TABLE)) slotValues(seat);
}

// 席位授权面只许 `layer=run` 的组（spec §3.3）：渲染层只过滤会让错误配置「看起来生效」，
// 故在生成卡之前抛 `NonRunGroupGranted`。`policy` 可注入，供副本 / 单测使用。
export function validateSeatLayers(policy: Record<string, PolicyEntry> = SEAT_POLICY) {
  for (const [seat, p] of Object.entries(policy)) {
    for (const g of p?.allowGroups ?? []) {
      // 席级组（`seat:<slug>.extra`）与未登记组不属「命令组 layer」域：前者归不变量 8，后者归 UnknownPolicyRef
      if (!hasOwn(CMD.commandGroups, g)) continue;
      if (COMMAND_TABLE[g].layer !== 'run') fail('NonRunGroupGranted', `${seat}:${g}`)
    }
  }
}
