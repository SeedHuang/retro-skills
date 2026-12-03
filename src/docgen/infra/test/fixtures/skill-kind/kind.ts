// 空插件夹具（A8）：只声明一个类型与一个段，验证 infra 扩展点无需改动。
import { h1, para } from '@seedhuang/retro-skills-utils/markdown'
import type { ValueRecord } from '../../../../models/shared/operators.ts'

export const kind = {
  name: 'demo',
  dir: import.meta.dirname,
  repoRoot: import.meta.dirname,
  dataDir: 'jsons',
  shared: null,
  types: [{ typeName: 'DemoModel', matches: (m?: object) => typeof (m as ValueRecord | undefined)?.id === 'string' }],
  sections: { body: (M: ValueRecord) => [h1(String(M.id ?? '')), para('demo')] },
  layout: () => ['body'],
  baseline: { fields: ['id'] },
  artifacts: { dir: 'out', ext: '.md', register: null },
  entry: { prefer: 'nested', fallback: 'flat' },
}
