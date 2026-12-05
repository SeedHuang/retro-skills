// stamp-dir-name.mjs —— 14 位时间戳目录名的单源（skills 级 > common 级：被 scs doc 与本仓 dev-workflow 共用）
// 消费方：scs 的 `doc` 命令组（命名判定）与 scripts/dev-workflow/checks/check-gate-record.mjs（任务目录名判定）。
// 为什么放 common：两个 skill 都依赖同一条命名规则，落在任一 skill 下都会形成「skill A import skill B」。
export const STAMP_DIR_NAME_RE = /^\d{14}-[a-z0-9][a-z0-9-]*$/
