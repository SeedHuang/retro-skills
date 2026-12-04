// 禁写路径（T1 结构化）：6 组，19 个项对象；每项 `{id, text}`，`id` 供按席排除引用、`text` 供卡面/纯度判定。
// `代码` / `测试` 拆成两项（`code.src` / `code.test`），使「测试」可单独排除而不放开「代码」。
// `spec / plan` 以 pattern 项表达、不进数组（否则 `spec/plan` 无空格写法会假红）。
// 检测盲区是**独立导出**、不进 `pathGroups`（故不进 ③ 段禁写清单）。
// T1：两个全局禁写项只留 `{ id, template, label, reasonKind }`——整句由 `writeForbid` 出，
// `reasonKind` 是枚举（transcript / single-source），句面模板住算子。
interface PathItem { id: string; text: string }

export const pathGroups = {
  code: [
    { id: 'code.src', text: '代码' },
    { id: 'code.test', text: '测试' },
  ],
  governance: [
    { id: 'rules', text: 'rules/' },
    { id: 'skills', text: 'skills/' },
    { id: 'agents', text: 'agents/' },
  ],
  'docs.input': [
    { id: 'docs.prd', text: 'docs/prd/' },
  ],
  build: [
    // 2026-11-28 分层改造（B2b-2）：模型数据从 tools/docgen/models 迁到 data/docgen/models，
    // 禁写面随之由 `tools/` 改为 `data/`（`tools/` 已不存在）。
    { id: 'data', text: 'data/' },
    { id: 'scripts', text: 'scripts/' },
    { id: 'config', text: '配置与依赖清单' },
  ],
  ledger: [
    { id: 'docs.after', text: 'docs/after/' },
    { id: 'docs.handoffs', text: 'docs/handoffs/' },
    { id: 'docs.reports', text: 'docs/reports/' },
    { id: 'docs.retro', text: 'docs/superpowers/retro/' },
  ],
  workspace: [
    { id: 'superpowers', text: '.superpowers/' },
    { id: 'local-md', text: '*.local.md' },
    { id: 'ledger-md', text: '**/ledger.md' },
    { id: 'trae', text: '.trae/' },
    { id: 'node-modules', text: 'node_modules/' },
    { id: 'other-reviews', text: '其他评审目录' },
  ],
} satisfies Record<string, PathItem[]>;

// 卡面形态 = `spec / plan`；两种写法（有无空格）都要命中。
export const FORBIDDEN_SPEC_PLAN = { pattern: /spec\s*\/\s*plan/ };

// 检测盲区（≠ 禁写清单）：由检测限度段单独注入。
export const DETECTION_BLIND_SPOTS = ['.session/', '.superpowers/', 'lessons/'];

// 签字账（全局禁写）：路径规则属策略定义层，不进模型 JSON；卡面由 renderBoundary 的 WRITE_FORBID 槽渲染。
// T1：`reason` → `reasonKind` 枚举；整句（含「签字原文由申报人转录」）由 `writeForbid({ mode: 'signoff-ledger' })` 出。
export const SIGNOFF_LEDGER = {
  id: 'signoffLedger',
  template: 'docs/devworkflows/**/gate-record.md',
  label: '签字账',
  reasonKind: 'transcript',
};

// 模型与词表数据源（全局禁写，2026-11-28 B2b-2）：`template` 直接取 `pathGroups` 的 `data` 项字面，
// 不另写第二份字面；卡面同样由 WRITE_FORBID 槽渲染，使「data/」在卡面可见。
// T1：`reason` → `reasonKind` 枚举；整句由 `writeForbid({ mode: 'data-root' })` 出。
export const DATA_ROOT = {
  id: 'dataRoot',
  // `data` 项由上面的 `pathGroups.build` 静态定义，必命中
  template: pathGroups.build.find((item) => item.id === 'data')!.text,
  label: '模型与词表数据源',
  reasonKind: 'single-source',
};

// 卡面「不得写」句的唯一来源（顺序 = 卡面行序）：模板不持有这些字面。
export const PROTECTED_WRITE_PATHS = [SIGNOFF_LEDGER, DATA_ROOT];
