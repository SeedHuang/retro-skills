# 受控 diff 签署（B3 / B3b+B3c / B3d）

| 批次 | commit sha | 评审轮次 | 签署人 |
|---|---|---|---|
| B3 | 11cf2684 | 1 | 主 agent |
| B3b+B3c | 110cd4ef / d377529d | 1 | 主 agent（B3b fix 1：b22f3ade） |
| B3d | fbed0a3f | 1 | 主 agent |

## 基线重签

| 批次 | commit sha | `update-baseline.ts --check --all` |
|---|---|---|
| sha B3 | 11cf2684 | `update-baseline: 14 席一致`，exit 0 |
| sha B3b | 110cd4ef | `update-baseline: 14 席一致`，exit 0 |
| sha B3c | d377529d | `update-baseline: 14 席一致`，exit 0 |
| sha B3d | fbed0a3f | `update-baseline: 14 席一致`，exit 0 |

> 四行读数的出处：B3 = `task-5-report.md:125`（次行 `EXIT=0`）；B3b = `task-6-report.md:45`；B3c = `task-7-report.md:81`（`== exit=0`）；B3d = `task-8-report.md:38`。Task 14 在 HEAD `f84a43dc` 复跑同一条命令，输出 `update-baseline: 14 席一致`、exit 0。

## B5 复制源

`tmp/mvp/check-skill-refs.mjs` 源 sha256：`DDFE3C2BC3E0D90299E967CB3416FDB98FF384838565073C2616A49895F98863`；入库件 `scripts/common/checks/check-skill-refs.mjs` 按统一 CLI / 输出层改造（另加「本文件所属技能根」二级解析，见裁定 A），diff 摘要见 `b5-refs-report.txt`。
