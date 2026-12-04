// 测试并发度的唯一解析处：check-all（全量）与 check-impact（L1/L2）共用，避免两处各解析一份。
// 取值语义：
//   未设置 / 空串 → 默认 8（实测 8 并发噪音与内存明显低于上限并发，见 check-all 的实测注释）
//   '0'          → 不传 `--test-concurrency`，交回 Node 默认（= 可用并行度 - 1）
//   正整数       → 原样使用，但超过可用并行度时收敛为可用并行度
//   其它         → 返回 error，由调用方报错退出（不要把非法值透传给 Node，报错会指向 node 而非配置项）
import { availableParallelism } from 'node:os'

export const DEFAULT_TEST_CONCURRENCY = 8

export function testConcurrencyArgs(env = process.env) {
  const raw = env.CHECK_TEST_CONCURRENCY
  if (raw === undefined || raw === '') return { args: [`--test-concurrency=${DEFAULT_TEST_CONCURRENCY}`], note: null }
  if (raw === '0') return { args: [], note: 'CHECK_TEST_CONCURRENCY=0：交回 Node 默认并发' }
  if (!/^\d+$/.test(raw) || Number(raw) < 1) {
    return { error: `CHECK_TEST_CONCURRENCY 非法（${JSON.stringify(raw)}）：必须是 0 或正整数（0 = 交回 Node 默认）` }
  }
  const max = availableParallelism()
  const n = Number(raw)
  if (n > max) {
    return { args: [`--test-concurrency=${max}`], note: `CHECK_TEST_CONCURRENCY=${n} 超过可用并行度 ${max}，已收敛为 ${max}` }
  }
  return { args: [`--test-concurrency=${n}`], note: null }
}
