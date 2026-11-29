// D10 行号再锚定：quote 是身份、line 是快照。三支红绿各一条 + 缺省/异常面。
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { relocateEvidence } from '../relocate.ts';
import { docBase, makeDir } from './fixtures.ts';

/** 再锚定结果：`doc` 是「用于判定的副本」（items[] / open[] 的 evidence.line 可能被重写），断言只读这两条路径 */
interface JudgedDoc {
  items: { evidence: { line: number } }[];
  open: { evidence: { line: number } }[];
  [key: string]: unknown;
}
interface Judged {
  doc: JudgedDoc;
  relocated: { at: string; path: string; from: number; to: number }[];
}

const tmpDirs: ReturnType<typeof makeDir>[] = [];
const makeTmp = () => {
  const d = makeDir('test-obs-check-relocate-');
  tmpDirs.push(d);
  return d.dir;
};
test.after(() => { for (const d of tmpDirs) d.dispose(); });

// 造一份三行的证据件，返回 { read, path }
const source = (dir: string, lines: string[], name = 'ev.md') => {
  const abs = join(dir, name);
  writeFileSync(abs, `${lines.join('\n')}\n`, 'utf8');
  return { path: abs, read: () => lines.join('\n') + '\n' };
};

const docWith = (evidence: unknown) => docBase({ evidence });

test('唯一命中 + 原行失效 → 用命中行（记 1 条 relocated）', () => {
  const { read, path } = source(makeTmp(), ['第一行', '第二条真实观察行', '第三行']);
  const { doc, relocated } = relocateEvidence(docWith({ path, line: 3, quote: '第二条真实观察行' }), { read }) as Judged;
  assert.equal(doc.items[0].evidence.line, 2);
  assert.deepEqual(relocated, [{ at: 'items[0]', path, from: 3, to: 2 }]);
});

test('唯一命中 + 原行本就正确 → 不改、不记', () => {
  const { read, path } = source(makeTmp(), ['第一行', '第二条真实观察行']);
  const { doc, relocated } = relocateEvidence(docWith({ path, line: 2, quote: '第二条真实观察行' }), { read }) as Judged;
  assert.equal(doc.items[0].evidence.line, 2);
  assert.deepEqual(relocated, []);
});

test('零命中 → 不改（交 S2 报 EvidenceQuoteMismatch）', () => {
  const { read, path } = source(makeTmp(), ['第一行', '第二行']);
  const { doc, relocated } = relocateEvidence(docWith({ path, line: 1, quote: '这句不在文件里' }), { read }) as Judged;
  assert.equal(doc.items[0].evidence.line, 1);
  assert.deepEqual(relocated, []);
});

test('多处命中 + 原行是其一 → 保留原行（不漂移、不猜）', () => {
  const { read, path } = source(makeTmp(), ['重复句', '中间', '重复句']);
  const { doc, relocated } = relocateEvidence(docWith({ path, line: 3, quote: '重复句' }), { read }) as Judged;
  assert.equal(doc.items[0].evidence.line, 3);
  assert.deepEqual(relocated, []);
});

test('多处命中 + 原行不在其中 → 不改（fail-closed，不挑一条）', () => {
  const { read, path } = source(makeTmp(), ['重复句', '中间', '重复句']);
  const { doc, relocated } = relocateEvidence(docWith({ path, line: 2, quote: '重复句' }), { read }) as Judged;
  assert.equal(doc.items[0].evidence.line, 2);
  assert.deepEqual(relocated, []);
});

test('行号越界 + quote 唯一 → 仍按命中行锚定（删代码变短不算红）', () => {
  const { read, path } = source(makeTmp(), ['唯一的一句']);
  const { doc, relocated } = relocateEvidence(docWith({ path, line: 9, quote: '唯一的一句' }), { read }) as Judged;
  assert.equal(doc.items[0].evidence.line, 1);
  assert.equal(relocated.length, 1);
});

test('open[] 里的 evidence 同样参与锚定', () => {
  const { read, path } = source(makeTmp(), ['甲', '乙']);
  const base = docBase({ evidence: { path, line: 1, quote: '甲' } });
  const doc0 = {
    ...base,
    open: [{ category: '类', object: '对象', impact: '影响', suggestion: '建议', evidence: { path, line: 1, quote: '乙' } }],
    closure: 'blocked',
  };
  const { doc, relocated } = relocateEvidence(doc0, { read }) as Judged;
  assert.equal(doc.open[0].evidence.line, 2);
  assert.deepEqual(relocated.map((r) => r.at), ['open[0]']);
});

test('读不到文件 / 结构不合法 → 原样返回，不抛', () => {
  const doc0 = docWith({ path: 'nowhere/x.md', line: 1, quote: 'x' });
  const r1 = relocateEvidence(doc0, { read: () => null }) as Judged;
  assert.deepEqual(r1.relocated, []);
  assert.equal(r1.doc.items[0].evidence.line, 1);

  assert.deepEqual(relocateEvidence(null).relocated, []);
  assert.deepEqual(relocateEvidence('x').relocated, []);
  const weird = { ...doc0, items: [{ id: 'k01', verdict: 'hit', evidence: null }] };
  assert.deepEqual(relocateEvidence(weird, { read: () => '' }).relocated, []);
});

test('不修改入参（原 doc 对象不被改写）', () => {
  const { read, path } = source(makeTmp(), ['甲', '乙']);
  const doc0 = docWith({ path, line: 2, quote: '甲' });
  const before = JSON.stringify(doc0);
  relocateEvidence(doc0, { read });
  assert.equal(JSON.stringify(doc0), before);
});
