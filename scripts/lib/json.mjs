// JSON 读写单源：BOM 剥离 / 末尾换行 / 缺文件与坏文件三态。
// 为什么要有这一份：同一行 `JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''))` 曾在 11 个生产文件各写一份，
// 读侧口径（缺文件算 null 还是抛、坏 JSON 吞不吞）只能靠人记；改口径必然漂移。
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

/** 读 JSON 并剥 BOM；缺文件 / 坏 JSON 一律抛给调用方（要「读不到算 null」用 readJsonIf，要「坏了也算 null」用 readJsonSafe） */
export const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))

/** 文件不存在给 null；坏 JSON 仍抛（前置数据错误不得静默） */
export const readJsonIf = (p) => (existsSync(p) ? readJson(p) : null)

/** 不存在 / 坏 JSON / 不是文件都给 null：报告生成等「读侧坏了也要出结果」的场景用 */
export function readJsonSafe(p) {
  try {
    return readJsonIf(p)
  } catch {
    return null
  }
}

/** 写 JSON：2 空格缩进 + 末尾换行（仓内所有落盘 JSON 的统一形态） */
export const writeJson = (p, v) => writeFileSync(p, `${JSON.stringify(v, null, 2)}\n`)
