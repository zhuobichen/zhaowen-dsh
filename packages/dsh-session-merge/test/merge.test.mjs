/**
 * Merge two synthetic v4 session logs on a temp DSH_HOME and verify the result
 * satisfies the invariants the persistence reader enforces.
 * Run: node --test test/merge.test.mjs
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const here = pathToFileURL(join(process.cwd(), 'plugins', 'dsh-session-merge')).href;
let merge;
let zstd;
let home;

const CWD = 'D:\\work';

before(async () => {
  home = mkdtempSync(join(tmpdir(), 'dsh-merge-'));
  process.env.DSH_HOME = home;
  zstd = await import(`${here}/zstd.js?t=${Date.now()}`);
  merge = await import(`${here}/merge.js?t=${Date.now()}`);
});

after(() => {
  try { rmSync(home, { recursive: true, force: true }); } catch { /* best effort */ }
  delete process.env.DSH_HOME;
});

/** Make one synthetic session artifact { id, cwd, turns } where each turn has a start/end pair. */
function seedSession(id, { cwd = CWD, turns = 2, seed = false } = {}) {
  const dir = join(home, 'sessions', `--bucket-${id}--`, id);
  mkdirSync(dir, { recursive: true });
  const header = { type: 'session', version: 4, id, createdAt: 1700000000000, cwd, ...(seed ? { isSeeded: true } : {}) };
  const events = [];
  for (let t = 1; t <= turns; t += 1) {
    events.push({ type: 'turn/start', seq: events.length, time: 1700000000000 + t, data: { turn: t } });
    events.push({ type: 'user/message', seq: events.length, time: 1700000000001 + t, data: { role: 'user', id: `u-${id}-${t}`, content: [{ type: 'text', text: `hello ${t}` }], source: { kind: 'user' } } });
    events.push({ type: 'step/start', seq: events.length, time: 1700000000002 + t, data: { turn: t, step: 1 } });
    events.push({ type: 'step/end', seq: events.length, time: 1700000000003 + t, data: { turn: t, step: 1 } });
    events.push({ type: 'turn/end', seq: events.length, time: 1700000000004 + t, data: { turn: t, reason: { kind: 'completed' } } });
  }
  if (seed) {
    events.push({ type: 'session/end-seed', seq: events.length, time: 1700000000005, data: { inherited: true } });
  }
  const frames = [zstd.encodeFrame(JSON.stringify(header) + '\n')];
  for (let i = 0; i < events.length; i += 500) {
    frames.push(zstd.encodeFrame(events.slice(i, i + 500).map(e => JSON.stringify(e) + '\n').join('')));
  }
  writeFileSync(join(dir, 'session.v4.jsonl.zstd'), Buffer.concat(frames));
  return { dir, file: join(dir, 'session.v4.jsonl.zstd') };
}

test('merge re-sequences from 0 and continues turns after A', async () => {
  const left = seedSession('sess-a', { turns: 2 });
  const right = seedSession('sess-b', { turns: 3, seed: true });
  const a = await merge.readSessionArtifact({ file: left.file, compressed: true, dir: left.dir });
  const b = await merge.readSessionArtifact({ file: right.file, compressed: true, dir: right.dir });
  assert.equal(a.events.length, 10);
  // 3 turns × 5 events + 1 end-seed marker
  assert.equal(b.events.length, 16);

  const events = merge.buildMergedEvents(a, b, { title: 'merged', time: 1750000000000 });
  // 10 A events + 16 B events, minus the 1 end-seed marker, plus 1 title
  assert.equal(events.length, 26);
  // strictly increasing, starting at 0
  events.forEach((event, index) => assert.equal(event.seq, index));
  // A keeps turn numbers 1..2; B continues 3..5
  const turns = events.filter(e => e.type === 'turn/start').map(e => e.data.turn);
  assert.deepEqual(turns, [1, 2, 3, 4, 5]);
  // end-seed from B is dropped
  assert.equal(events.some(e => e.type === 'session/end-seed'), false);
  assert.equal(events.at(-1).type, 'session/title');
  assert.equal(events.at(-1).data.title, 'merged');
});

test('a merged artifact satisfies the frame contract and round-trips', async () => {
  const left = seedSession('sess-a2', { turns: 1 });
  const right = seedSession('sess-b2', { turns: 1 });
  const a = await merge.readSessionArtifact({ file: left.file, compressed: true, dir: left.dir });
  const b = await merge.readSessionArtifact({ file: right.file, compressed: true, dir: right.dir });
  const events = merge.buildMergedEvents(a, b, { title: 't', time: 1 });
  const header = { type: 'session', version: 4, id: 'session-merged-x', createdAt: 1, cwd: CWD, isSeeded: false };

  const bucket = join(home, 'sessions', `--bucket-merged--`);
  mkdirSync(bucket, { recursive: true });
  const written = merge.writeMergedSession({ id: 'session-merged-x', header, events, artifactDir: bucket });

  // First frame must decompress to exactly one header line.
  const bytes = readFileSync(written.file);
  const decoded = await zstd.decodeFrames(bytes);
  const first = decoded.plaintexts[0].toString('utf8');
  assert.equal(first[first.length - 1], '\n');
  assert.equal(first.indexOf('\n'), first.length - 1);
  assert.equal(first.length > 1, true);

  // Round-trip through the reader.
  const reread = await merge.readSessionArtifact({ dir: written.dir, file: written.file, compressed: true });
  assert.equal(reread.header.id, 'session-merged-x');
  assert.equal(reread.events.length, events.length);
  assert.equal(reread.events[0].seq, 0);
});

test('the merged artifact has parseable JSON in every event', async () => {
  const left = seedSession('sess-a3', { turns: 2 });
  const a = await merge.readSessionArtifact({ file: left.file, compressed: true, dir: left.dir });
  const events = merge.buildMergedEvents(a, a, { title: 't2', time: 1 });
  assert.ok(events.length > 0);
  const text = events.map(e => JSON.stringify(e)).join('\n');
  for (const line of text.split('\n')) assert.equal(typeof JSON.parse(line), 'object');
});
