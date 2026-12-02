// PRD §5.2 归档目录三态判定（纯函数）。运行时门禁接线（check-all.mjs 增段 / 扫描根 / git 断言）归 S3。
// 存量白名单：无 observation 产物的归档目录。
// 2026-10-25-1723-s6-eval：S6 评测一次性归档；
// 2026-11-24-rule-eval-prd-gaps / 2026-11-24-rule-eval-session-orchestration：交接型交付审计（spec/testcase/plan），
// 不经议会轮、本就无 observation 产物，按存量处理而不是伪造产物。
// 2026-12-02-0936-primitive-operator-system：交接型交付（基础算子体系 Task 0～7 + X4 七批），
// 同属不经议会轮的一类，目录内只有 R8 回扫用的 impact-sheet.md 与台账指针，同样按存量处理。
export const STOCK_DIR_WHITELIST = new Set([
  '2026-10-25-1723-s6-eval',
  '2026-11-24-rule-eval-prd-gaps',
  '2026-11-24-rule-eval-session-orchestration',
  '2026-12-02-0936-primitive-operator-system',
]);

// 允许文件名类（限 <次>/ 根层与 <次>/cards/ 子层）
export const ALLOWED_FILE_RE = /^(progress\.md|cards\.md|problems\.md|submission\.md|impact-sheet\.md|detective\.md|round-check\.md|delivery-audit\.md)$/;

// 仓外证据快照层（PRD §5.2 C-15）：attachments/<file> 仅一层、文件名不限 8 类
export const ATTACHMENT_RE = /^attachments\/[^/]+$/;

// 非产物文件白名单（精确相对路径，一次性；9 个）
const STOCK_PREFIX = '2026-10-25-1723-s6-eval/';
export const STOCK_FILE_WHITELIST = new Set([
  'ab-score.md', 'capability-diff.md', 'checklist.md', 'impact-sheet.md', 'rubric.md',
  'cards/card-01.md', 'cards/card-02.md', 'cards/card-03.md', 'cards/card-04.md',
].map((f) => `${STOCK_PREFIX}${f}`));

export const ARTIFACT_RE = /^observation-r\d+(-[ab])?\.(json|md)$/;

// 判定结论：码 + 文案（文案由本模块拼，口径与接线前一致）
interface ScanFinding { code: string; message: string }

// files = <次>/ 下的相对路径数组（如 ['progress.md', 'cards/card-01.md']）
export function scanReviewDir(dirName: string, files: string[]): ScanFinding[] {
  const codes: ScanFinding[] = [];
  const hasArtifact = files.some((f) => !f.includes('/') && ARTIFACT_RE.test(f));
  if (!hasArtifact && !STOCK_DIR_WHITELIST.has(dirName)) {
    codes.push({ code: 'ArtifactMissing', message: `${dirName} 无 observation 产物且不在存量白名单` });
  }
  const stray = files.filter((f) => {
    if (!f.includes('/') && ARTIFACT_RE.test(f)) return false;
    if (STOCK_FILE_WHITELIST.has(`${dirName}/${f}`)) return false;
    if (f.startsWith('cards/')) return !ALLOWED_FILE_RE.test(f.slice('cards/'.length));
    if (f.startsWith('attachments/')) return !ATTACHMENT_RE.test(f);
    return !ALLOWED_FILE_RE.test(f);
  });
  if (stray.length) {
    codes.push({ code: 'UnclassifiedArtifact', message: `${dirName} 含未分类文件：${stray.join('、')}` });
  }
  return codes;
}
