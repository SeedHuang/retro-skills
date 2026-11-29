// 输出格式合同（spec §6 :157-173）：账本模板的结构化数据源，由 `ledger.ts` 投影成 `skills/parliament-ledger/assets/*.md`。
//
// S4 Task 7 收口：旧模板与 `legacyOutputFormats` 已删除（原散文块留 git 历史），本文件只留结构化合同。
// 本文件只有 `docs` 面被消费（ledger.ts 投影成账本模板）；列的唯一真相在下方 `kinds` 的 `columns`。

export const outputFormats = {
  audit: {
    docs: [
      {
        file: 'round-check.md',
        kind: 'round-check',
        blocks: [
          { h1: '轮间核对单' },
          {
            notes: [
              '声明：本核对单必由审计专员本人实例完成；主持人代填即违规；证据栏空 = 不通过，不是待补。',
              '机械计数项（第 3、5 项）证据栏必须写「取数命令 + 输出」，缺命令或输出 = 证据栏空 = 不通过（防主持人靠心算数数——心算必错，实测数错 3 次被拦）。',
              '转录行口径：主持人转录的每个时刻 / 计数，必须写「**谁取数 + 具体时刻**」（例：「审计 12:48:46 自跑 `time.mjs`」「主持人 12:54:13 取数」），**禁止只写轮次数或裸时刻**（「三轮」「12:54:13」均不合格）；审计核转录时逐条比对本行，缺「谁」或缺时刻 = 该行转录不通过。',
            ],
          },
          { h2: '取数命令' },
          { bullets: [
            '数字（第 3、5 项）：`scs ledger numbers <评审目录>`',
            '落点：`scs check landings --ledger <评审目录> --root <项目根>`',
            '轮次账：`scs ledger gate <评审目录>/progress.md`',
            '时刻：`scs time`',
          ] },
          { h2: '核对项' },
          { table: {} },
          { h2: '结论' },
          { para: '过 / 不过+打回清单' },
          { notes: ['机械计数由审计员自跑命令（已授 `producer` 档），主持人代跑或代填一律判无效；审计员核对并抽查 1-2 项语义。'] },
        ],
      },
      {
        file: 'delivery-audit.md',
        kind: 'delivery-audit',
        blocks: [
          { h1: '交付审计表' },
          { notes: ['声明：本审计表必由审计专员本人实例完成；主持人代填即违规；证据栏空 = 不通过，不是待补。'] },
          { h2: 'A 节 过程闭环' },
          { table: {} },
          { h2: 'B 节 按完成判据逐交付物核对' },
          { para: '走 `parliament` 技能的文档分类完成判据，逐交付物一行 + 证据栏：' },
          { table: {} },
          { h2: '结论' },
          { bullets: ['通过', '有条件通过（候选项 + 触发信号列明）：', '不通过（打回清单）：'] },
        ],
      },
    ],
  },
  'issue-card': {
    docs: [
      {
        file: 'issue-card.md',
        kind: 'issue-card',
        blocks: [
          { h1: '问题卡' },
          { h2: '八字段表' },
          { table: {} },
          { h2: '严重级别判据' },
          { bullets: ['P0：两处规定冲突 / 不可逆损坏 / 自相矛盾', 'P1：场景真实会发生但未定义行为', 'P2：逻辑成立但可更好'] },
          { h1: '观察记录（侦探用）' },
          { h2: '五字段表' },
          { table: { kind: 'detective' } },
        ],
      },
    ],
  },
}

// ─────────────────────────────────────────────────────────────────────────────
// kind 注册表（spec §3「配置归属」）
// 列的唯一真相在 kind 级：产物表头渲 `label`，脚本校验按 `id` 对齐。
// `blocks` 为表正文块（标题 / 说明 / 取数命令节），由 `ledger.mjs` 生成 assets。
// ─────────────────────────────────────────────────────────────────────────────

// 账本型 kind 的 8 列（spec §3 对照表定版）；其它 kind 各用自己的列。
const LEDGER_COLUMNS = [
  { id: 'no', label: '项' },
  { id: 'item', label: '核对内容' },
  { id: 'criterion', label: '判据' },
  { id: 'kind', label: '类型' },
  { id: 'verdict', label: '结果' },
  { id: 'reason', label: '理由' },
  { id: 'applicability', label: '适用性' },
  { id: 'evidence', label: '证据' },
]

export const kinds = {
  'round-check': {
    columns: LEDGER_COLUMNS,
    blocks: outputFormats.audit.docs[0].blocks,
  },
  'delivery-audit': {
    columns: LEDGER_COLUMNS,
    blocks: outputFormats.audit.docs[1].blocks,
  },
  'issue-card': {
    columns: [
      { id: 'cardNo', label: '编号（Q-轮-序）' },
      { id: 'proposer', label: '提出角色' },
      { id: 'dimension', label: '归属维度' },
      { id: 'description', label: '问题描述' },
      { id: 'quote', label: '原文摘句' },
      { id: 'location', label: '文件 + 行号' },
      { id: 'purpose', label: '用途' },
      { id: 'severity', label: '严重级别' },
      { id: 'suggestion', label: '建议解法' },
    ],
    blocks: outputFormats['issue-card'].docs[0].blocks,
  },
  'defense-record': {
    columns: [
      { id: 'cardNo', label: '卡号' },
      { id: 'verdict', label: '核实结论' },
      { id: 'evidence', label: '证据' },
      { id: 'stance', label: '立场' },
      { id: 'fixLanding', label: '修法落点' },
      { id: 'signer', label: '署名席' },
    ],
    blocks: [],
  },
  detective: {
    columns: [
      { id: 'cardNo', label: '卡号' },
      { id: 'object', label: '对象' },
      { id: 'behavior', label: '行为类型' },
      { id: 'basis', label: '判定依据' },
      { id: 'suggestion', label: '处置建议' },
    ],
    blocks: [],
  },
  'fact-summary': {
    columns: [
      { id: 'quote', label: '原文摘句' },
      { id: 'location', label: '文件 + 行号' },
      { id: 'purpose', label: '用途' },
    ],
    blocks: [],
  },
  progress: {
    columns: [
      { id: 'round', label: '轮次号' },
      { id: 'span', label: '起止（HH:MM:SS）' },
      { id: 'seats', label: '席位' },
      { id: 'count', label: '收卡数' },
      { id: 'dropReason', label: '丢卡与压卡及理由' },
      { id: 'lineup', label: '点名' },
      { id: 'endBasis', label: '判结束依据' },
      { id: 'path', label: '落盘路径' },
    ],
    blocks: [],
  },
}
