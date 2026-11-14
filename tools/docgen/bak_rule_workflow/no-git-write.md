# Git 写操作必须用户当面点名

> 触发：命令执行

义务（全部成立才合规；缺一件 = 不合格）：
1. Git 写操作：必须在允许清单内且不在禁止清单内（例外：用户点名）
   - 允许：git status / git log / git diff / git show / git branch / git remote -v
   - 禁止：git commit / git push / git pull / git merge / git rebase / git reset / git revert / git cherry-pick / git checkout / git restore / git clean / git stash / git tag / git add / git config / git remote
   - 未列出的命令默认：允许。
   - 冲突时：前缀更长者为准。

落点：command-record
