# 采集记录（probe/collector.md）

## 环境与时点

| 项 | 值 |
| --- | --- |
| 采集开始时间 | 2026-12-07 19:48:16 |
| 分支 | master |
| HEAD | 3b4f3dd3362cae9980811ec9f7add0108d5e2215 |
| 探针脚本 | tmp/fp-probe.ps1 |
| 运行方式 | powershell -NoProfile -ExecutionPolicy Bypass -File tmp/fp-probe.ps1 |
| 运行次数 | 2（连续） |
| 两次运行后 git status --porcelain -uall | 无输出（工作区干净） |
| 采集结束时间 | 2026-12-07 19:48:28 |

## 第 1 次运行（完整输出原样）

```
A_baseline=|5f282702bb03ef11d7184d19c80927b47f919764
A_cost_ms=78
B_untracked_detected=True
warning: in the working copy of 'docs/research/fp-probe-untracked.tmp', CRLF will be replaced by LF the next time Git touches it
C_index_tree_detected=True
D_ignored_invisible=True
E_concurrent_detected=True
F_cleanup_restored=True
```

退出码：0

## 第 2 次运行（完整输出原样）

```
A_baseline=|5f282702bb03ef11d7184d19c80927b47f919764
A_cost_ms=81
B_untracked_detected=True
warning: in the working copy of 'docs/research/fp-probe-untracked.tmp', CRLF will be replaced by LF the next time Git touches it
C_index_tree_detected=True
D_ignored_invisible=True
E_concurrent_detected=True
F_cleanup_restored=True
```

退出码：0

## 关键行对照（仅取数，不作判定）

| 键 | 第 1 次 | 第 2 次 | 两次是否相同 |
| --- | --- | --- | --- |
| A_cost_ms | 78 | 81 | 否（78 / 81） |
| B_untracked_detected | True | True | 是 |
| C_index_tree_detected | True | True | 是 |
| D_ignored_invisible | True | True | 是 |
| E_concurrent_detected | True | True | 是 |
| F_cleanup_restored | True | True | 是 |

补充：两次运行的 `A_baseline` 均为 `|5f282702bb03ef11d7184d19c80927b47f919764`（前半段 stash create 为空，后半段为 status 哈希），两次相同。

## C6 / C7 取数

C6: 无（缺：真实批次对照）
C7: 无（缺：三步人工耗时实测）

说明：这两项需要真实开发批次与三步人工操作耗时实测，采集方可用手段内无法取得，不做估计、不伪造。

## 采集方声明

我是独立采集方，未参与条件撰写，未落四态。
