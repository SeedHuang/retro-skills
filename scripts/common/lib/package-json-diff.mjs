// package.json 的「只改 scripts」判定：供 check-impact 判全局输入时用。
// 背景：package.json 在全局输入名单里，但只增删改一条 npm script 时不该因此升级成全量；
// scripts 之外的键（依赖、版本、引擎…）只要动了，仍按全局输入处理。
import { isDeepStrictEqual } from 'node:util'

/**
 * 两份 package.json 文本是否「只差 scripts 键」。
 * 两边都能解析成对象、且去掉 scripts 键后完全相等才返回 true；
 * 其余情况（任一解析失败、不是对象、其它键有差异、任何异常）一律 false。
 * @param {{ head?: string | null, work?: string | null }} texts head 是 HEAD 版文本，work 是工作区文本
 * @returns {boolean}
 */
export function isScriptsOnlyChange(texts) {
  try {
    return isScriptsOnlyChangeOf(texts)
  } catch {
    // 传入 null 等非法入参时解构会抛错：判定不了就返回 false，调用方按全局输入处理
    return false
  }
}

function isScriptsOnlyChangeOf({ head, work } = {}) {
  const strip = (text) => {
    if (typeof text !== 'string') return null
    let obj
    try {
      obj = JSON.parse(text)
    } catch {
      return null
    }
    if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) return null
    delete obj.scripts
    return obj
  }
  const a = strip(head)
  const b = strip(work)
  return a !== null && b !== null && isDeepStrictEqual(a, b)
}
