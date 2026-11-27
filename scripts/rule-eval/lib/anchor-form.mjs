// 锚形态的唯一判定来源：wrap-answer（提交前反馈）与 rule-exec（机器项）共用，避免两套口径
export const ANCHOR_RE = /^(命令[:：][^；]+；输出首行[:：]\S+|[^\s;；→（）()]+:\d+(-\d+)?|[^\s;；→（）()]+\/[^\s;；→（）()]+)$/
export const SINGLE_BAN = ['→', '（', '「']
export const ANCHOR_FORM_HINT = "命令：<命令>；输出首行：<不含空格的首行> / path/to/file.md:12 / dir/file.md"

/** 锚形态是否合规（不解析、不复跑；存在性与事实为真由 verifyFact 负责） */
export const anchorFormOk = (anchor) =>
  typeof anchor === 'string' && ANCHOR_RE.test(anchor) && !SINGLE_BAN.some((w) => anchor.includes(w))
