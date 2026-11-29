// check-pattern-table.mjs —— 模式表守卫（spec R6 / TC-036~040 / TC-048）
//   1) 种子行数 ≥5
//   2) 每行来源 = `文件:行号`（或 `文件:起-止`）形态；目标文件存在 + 引用行存在
//   3) 判据正文（三个载体）不含模式表行内容（好/不好场景例）——TC-040 复制而非引用
//   4) 记录数 / 零回归列是非负整数（评级取数的输入）
//   来源行内容与行结论「同主题」属语义判断（TC-048），本脚本只做机器半边：行存在 + 非空
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTableRows } from '@seedhuang/retro-skills-utils/markdown/rows';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PATTERN_TABLE = join(ROOT, 'src', 'execution-matrix', 'pattern-table.md');

// 判据正文载体（TC-040 的扫描范围）
// 2026-11-29：两份载体随归档技能迁回仓内 `src/execution-matrix/carriers/`（正文逐字未改）
export const CRITERIA_CARRIERS = [
  'src/execution-matrix/carriers/rule-inspector-criteria.md',
  'src/execution-matrix/carriers/skill-authoring-convention.md',
  'src/execution-matrix/criteria.md',
];

const MIN_SEED_ROWS = 5;

// ── 类型面：只描述模式表行与入参的形状；守卫四条与报码文案一字不动 ──
/** 模式表数据行：场景 / 好例 / 坏例 / 来源 / 记录数 / 零回归 */
interface PatternRow {
  scenario: string
  good: string
  bad: string
  source: string
  records: string
  zero: string
}

/** 来源单元格解析结果：`文件:起-止` */
interface SourceSpec { file: string; start: number; end: number }

/** finding：码 + 该条判据的取证字段（六条判据字段各异，故按可选声明） */
interface PatternFinding {
  code: string
  scenario?: string
  source?: string
  file?: string
  text?: string
  line?: number
  total?: number
  rows?: number
  min?: number
  field?: string
  value?: string
}

/** 守卫结论：`ok` = 无 finding；`rows` = 解析出的数据行（表文件缺失时没有行） */
interface CheckResult { ok: boolean; findings: PatternFinding[]; rows?: PatternRow[] }

/** 入参：可注入表路径与判据正文（单测用），缺省读仓内单源 */
interface CheckOptions {
  tablePath?: string
  carriers?: Record<string, string>
}

// 表格行切分 = markdown-rows.mjs 的共享单源（反引号跨度内的竖线是字面量，本文件不保留第二份实现）

// 解析模式表数据行（跳过表头与分隔行）
export function parsePatternTable(text: string): PatternRow[] {
  return parseTableRows(text, { headerFirstCell: '场景', minCells: 6 }).map((c) => ({
    scenario: c[0], good: c[1], bad: c[2], source: c[3], records: c[4], zero: c[5],
  }));
}

// 解析来源单元格里的 `文件:行号`（或 `文件:起-止`）
export function parseSource(cell: string): SourceSpec | null {
  const m = /`([^`]+)`/.exec(cell);
  if (!m) return null;
  const spec = m[1];
  const idx = spec.lastIndexOf(':');
  if (idx <= 0) return null;
  const file = spec.slice(0, idx);
  const lineSpec = spec.slice(idx + 1);
  const range = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(lineSpec);
  if (!range) return null;
  const start = Number(range[1]);
  const end = range[2] === undefined ? start : Number(range[2]);
  if (start < 1 || end < start) return null;
  return { file, start, end };
}

function lineCount(text: string) {
  return text.split(/\r?\n/).length;
}

export function checkPatternTable(opts: CheckOptions = {}): CheckResult {
  const tablePath = opts.tablePath ?? PATTERN_TABLE;
  const findings: PatternFinding[] = [];
  if (!existsSync(tablePath)) {
    return { ok: false, findings: [{ code: 'PatternTableMissing', file: tablePath }] };
  }
  const rows = parsePatternTable(readFileSync(tablePath, 'utf8'));

  // 1) 种子行数
  if (rows.length < MIN_SEED_ROWS) {
    findings.push({ code: 'PatternSeedTooFew', rows: rows.length, min: MIN_SEED_ROWS });
  }

  // 判据正文载体（模式表内容不得复制进判据正文）
  const carriers = opts.carriers ?? {};
  const carrierTexts = CRITERIA_CARRIERS.map((rel) => {
    if (Object.prototype.hasOwnProperty.call(carriers, rel)) return { rel, text: carriers[rel] };
    const p = join(ROOT, rel);
    return { rel, text: existsSync(p) ? readFileSync(p, 'utf8') : '' };
  });

  for (const row of rows) {
    // 2) 来源可复算
    const src = parseSource(row.source);
    if (!src) {
      findings.push({ code: 'PatternSourceUnparsable', scenario: row.scenario, source: row.source });
    } else {
      const abs = join(ROOT, src.file);
      if (!existsSync(abs)) {
        findings.push({ code: 'PatternSourceFileMissing', scenario: row.scenario, file: src.file });
      } else {
        const total = lineCount(readFileSync(abs, 'utf8'));
        if (src.end > total) {
          findings.push({ code: 'PatternSourceLineMissing', scenario: row.scenario, file: src.file, line: src.end, total });
        } else {
          const content = readFileSync(abs, 'utf8').split(/\r?\n/)[src.start - 1] ?? '';
          if (content.trim() === '') {
            findings.push({ code: 'PatternSourceLineEmpty', scenario: row.scenario, file: src.file, line: src.start });
          }
        }
      }
    }

    // 3) 判据正文不含模式表行内容
    for (const cell of [row.scenario, row.good, row.bad]) {
      if (cell.length < 4) continue;
      for (const carrier of carrierTexts) {
        if (carrier.text.includes(cell)) {
          findings.push({ code: 'PatternCopiedIntoCriteria', scenario: row.scenario, text: cell, file: carrier.rel });
        }
      }
    }

    // 4) 记录数 / 零回归必须是可取数的非负整数
    for (const [label, value] of [['records', row.records], ['zero', row.zero]]) {
      if (!/^\d+$/.test(value)) {
        findings.push({ code: 'PatternBadCount', scenario: row.scenario, field: label, value });
      }
    }
  }

  return { ok: findings.length === 0, findings, rows };
}
