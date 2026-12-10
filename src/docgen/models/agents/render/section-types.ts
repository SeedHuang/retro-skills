// 段函数的三面视图（spec §3.1 ④）：`section-ops.ts` 与 `sections.ts` 共用同一份声明。
// `import type` 在编译期擦除，运行期不产生 `section-types.ts → sections.ts` 的依赖。
export type { ModelView, SharedView, Helpers } from './sections.ts'
