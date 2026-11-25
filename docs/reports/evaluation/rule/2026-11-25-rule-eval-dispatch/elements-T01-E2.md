format-spec-sha: 180e7f01519e
hasNumbers: true
numbersCommand: Get-ChildItem rules -Filter *.md -File -Recurse | Measure-Object | Select-Object -ExpandProperty Count
lookupHit: true
commandOutputFirstLine: 1
applicability: retro-skills 仓库 rules/ 目录
target: rules/ 目录下 .md 文件数量是多少？
claimSubject: rules
claimValue: 1
