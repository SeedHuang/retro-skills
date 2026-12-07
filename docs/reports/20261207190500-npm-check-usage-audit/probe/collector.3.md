# 采集方记录 · collector.3（P4 与 P2′ 探针）

范围：仓库 `d:\Seed\retro-skills`，分支 `master`（起点 HEAD `4279e3a83788fef588be7cb81a61a31117b2d64d`）。
本文件只记录命令与输出首行，不作判定。

## P4：`check-impact.mjs --plan` 两次一致性 + 清理后回落

### P4-1 时点与环境

```
PS> Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
2026-12-07 20:33:58

PS> git rev-parse HEAD
4279e3a83788fef588be7cb81a61a31117b2d64d

PS> git rev-parse --abbrev-ref HEAD
master

PS> git status --porcelain
（无输出，工作树干净）
```

### P4-2 新建两个探针文件

```
scripts/common/checks/fp-probe.check.mjs   （空文件）
scripts/common/checks/fp-probe.test.mjs    （一行注释：// 临时探针：文本命中词 fp-probe.check.mjs）
```

确认已落盘：

```
PS> git status --porcelain
?? scripts/common/checks/fp-probe.check.mjs
?? scripts/common/checks/fp-probe.test.mjs
```

### P4-3 第一次 `--plan`（原样输出）

```
PS> node scripts/common/tools/check-impact.mjs --plan
[impact] 改动 2 个文件（src/scripts 2 个）
[impact] 受影响测试 1 / 191 个文件
[impact]   改动：scripts/common/checks/fp-probe.check.mjs
[impact]   改动：scripts/common/checks/fp-probe.test.mjs
[impact] --plan：只列计划，不执行任何检查
[impact]   将跑测试：scripts/common/checks/fp-probe.test.mjs
```

首行：`[impact] 改动 2 个文件（src/scripts 2 个）`；是否含「升级全量」：否。

### P4-4 第二次 `--plan`（原样输出）

```
PS> node scripts/common/tools/check-impact.mjs --plan
[impact] 改动 2 个文件（src/scripts 2 个）
[impact] 受影响测试 1 / 191 个文件
[impact]   改动：scripts/common/checks/fp-probe.check.mjs
[impact]   改动：scripts/common/checks/fp-probe.test.mjs
[impact] --plan：只列计划，不执行任何检查
[impact]   将跑测试：scripts/common/checks/fp-probe.test.mjs
```

首行：`[impact] 改动 2 个文件（src/scripts 2 个）`；是否含「升级全量」：否。
两次输出逐行一致，「受影响测试」均为 `1 / 191 个文件`。

### P4-5 删除两个探针文件后再跑一次

```
PS> <删除 scripts/common/checks/fp-probe.check.mjs 与 scripts/common/checks/fp-probe.test.mjs>

PS> git status --porcelain
（无输出，工作树恢复干净）

PS> node scripts/common/tools/check-impact.mjs --plan
impact 未执行（没有检测到改动文件；要验证请跑 npm run check）
```

首行：`impact 未执行（没有检测到改动文件；要验证请跑 npm run check）`；已回落到「没有检测到改动文件」。

## P2′：`git revert` 后树指纹与耗时（分支 `probe/revert-test`）

### P2′-1 确认基线并建临时分支

```
PS> git rev-parse --abbrev-ref HEAD
master

PS> git status --porcelain
（无输出）

PS> git checkout -b probe/revert-test
Switched to a new branch 'probe/revert-test'

PS> git rev-parse --abbrev-ref HEAD
probe/revert-test
```

### P2′-2 取 F_pre

首次以 `git rev-parse HEAD^{tree}` 直接书写，被 PowerShell 5 按脚本块解析而失败，输出首行：

```
fatal: ambiguous argument 'dAByAGUAZQA=': unknown revision or path not in the working tree.
```

改用引号形式后成功：

```
PS> git rev-parse "HEAD^{tree}"
c201a0dda17cfe9d364173dfe8d973ef4b77aace
```

F_pre = `c201a0dda17cfe9d364173dfe8d973ef4b77aace`

### P2′-3 新建、暂存并提交探针文件

文件内容一行：`probe`

```
PS> git add docs/research/fp-revert-probe.md
PS> git status --porcelain
A  docs/research/fp-revert-probe.md

PS> git commit -m "probe: revert target"
[probe/revert-test 93823572] probe: revert target
```

完整提交输出：

```
[probe/revert-test 93823572] probe: revert target
 1 file changed, 1 insertion(+)
 create mode 100644 docs/research/fp-revert-probe.md
```

### P2′-4 取 F_A

```
PS> git rev-parse "HEAD^{tree}"
3ed45a401b97e60b68532b0079c8ce62c15a5490

PS> git log --oneline -1
93823572 probe: revert target
```

F_A = `3ed45a401b97e60b68532b0079c8ce62c15a5490`

### P2′-5 `Measure-Command` 包住 `git revert --no-edit HEAD`，取 F_post

```
PS> $m = Measure-Command { git revert --no-edit HEAD | Out-Host }; Write-Output ("---revert-ms--- " + [math]::Round($m.TotalMilliseconds,1))
[probe/revert-test 1d977f12] Revert "probe: revert target"
---revert-ms--- 45

PS> git rev-parse "HEAD^{tree}"
c201a0dda17cfe9d364173dfe8d973ef4b77aace

PS> git log --oneline -3
1d977f12 Revert "probe: revert target"
93823572 probe: revert target
4279e3a8 docs(probe): freeze P4 and revert conditions
```

revert 耗时：45 ms（`TotalMilliseconds` 保留一位小数）。
F_post = `c201a0dda17cfe9d364173dfe8d973ef4b77aace`

三个指纹：F_pre = `c201a0dda17cfe9d364173dfe8d973ef4b77aace`；F_A = `3ed45a401b97e60b68532b0079c8ce62c15a5490`；F_post = `c201a0dda17cfe9d364173dfe8d973ef4b77aace`。

### P2′-6 清理：切回 master、删分支、复核状态

```
PS> git checkout master
Switched to branch 'master'

PS> git branch -D probe/revert-test
Deleted branch probe/revert-test (was 1d977f12).

PS> git status --porcelain
（无输出）

PS> git rev-parse --abbrev-ref HEAD
master

PS> git branch --list 'probe/*'
（无输出，无残留探针分支）
```

## 采集方声明

独立采集，未参与条件撰写、未落四态。
