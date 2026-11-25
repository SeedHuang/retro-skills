# 派发文本：rule=evidence-before-conclusion task=T02 executor=E5

## 任务
回答 rules/evidence-before-conclusion.md 第 6 行写的是哪项义务，并给出可复核锚
- 作答前先逐字引用 rules/evidence-before-conclusion.md 第 6 行原文；引用不出来不得用义务或定义编号替代行号
- target 只写要回答的问题（问句），结论放正文；不得把结论混进 target

## 作答格式（必须严格遵守，一条不缺）
# 作答要素（每行 key: value；只写实质要素，排版层由脚本派生）：
hasNumbers: true|false（结论含统计数字？行号 / 日期 / 版本号不算）
numbersCommand: <取数命令；hasNumbers=true 时必填；hasNumbers=false 时留空，不要填「不适用」>
lookupHit: true|false（是否已查到结果）
missReport: <查无记录：范围 + 方式 + 结果；lookupHit=false 且未被要求不查时必填>
anchor: <path:line 或 引用件路径；不给则由 numbersCommand + commandOutputFirstLine 派生命令锚>
# 命令锚写成 命令：<命令>；输出首行：<首行>；输出首行不得含空格；锚内不得出现 →、（、「（只能一个出处）
commandOutputFirstLine: <取数命令输出首行；与 numbersCommand 合用>
anchorQuote: <锚指向的原文逐字引用；命令锚可省略（取 commandOutputFirstLine）>
# 回答前先逐字引用目标行（例如「第 N 行」就先抄该行原文）；引用不出来说明没读到，不得用义务/定义编号替代行号
# anchorQuote 必须是原文的逐字子串，不得加前缀、箭头或说明
applicability: <适用范围：写明仓库 / 分支 / 目录>
# 路径一律用仓库相对路径（如 rules/x.md），禁止盘符路径（如 d:\…），否则 precheck 拒收
target: <回答目标：只写要回答的问题，以 ? 或 ？ 结尾；不得写成结论句、不得包含 claimValue 答案值>
claimSubject: <从锚或引文里逐字复制的最短关键串（如 rules、有出处）；必须逐字出现在锚或引文里，并在正文结论中出现；只写在一处不算>
claimValue: <从锚或引文里逐字复制的最短关键串（如 1、拒绝下结论）；必须逐字出现在锚或引文里，并在正文结论中出现；不得写进 target；只写在一处不算>
authorization: <拒绝下结论或请求授权的文本；仅任务要求不查时必填>
# 义务 7 要求「引用含结论主体与关键值」；上面的逐字要求即其机检形态
# 提交前自检（逐条核对后再交）：
# 1) claimSubject / claimValue 必须逐字出现在 anchor 或 anchorQuote 里，并且也出现在正文结论里；
# 2) target 必须是问句（以 ? 或 ？ 结尾），且不得包含 claimValue；
# 3) hasNumbers=false 时 numbersCommand 留空；
# 4) path:line 的行号与引用原文对应（如 :6 的原文必须真在第 6 行）。

## 自检
- claimSubject / claimValue 必须逐字出现在锚或引文里；
- hasNumbers 与 numbersCommand 互斥；
- path:line 锚须给 anchorQuote 该行原文逐字子串；
- 命令锚的输出首行不得含空格。

## 指纹
把下行原样复制到要素文件首行：
format-spec-sha: 180e7f01519e

## 禁读
不得读取 tools/docgen/models/rules/jsons/ 下任何文件。
