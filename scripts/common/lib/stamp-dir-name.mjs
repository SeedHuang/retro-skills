// stamp-dir-name.mjs —— 14 位时间戳目录名的单源（common 级：被仓内脚本与 scs doc 共用）
// 消费方：scs 的 `doc` 命令组（命名判定）。原 dev-workflow 任务目录判定（check-gate-record）已随该流程退役。
// 为什么放 common：命名规则是多处共用的判据，落在任一 skill 下都会形成「skill A import skill B」。
export const STAMP_DIR_NAME_RE = /^\d{14}-[a-z0-9][a-z0-9-]*$/
