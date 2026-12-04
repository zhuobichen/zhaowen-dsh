/**
 * History-store tests: diff correctness, revision round-trip, pruning,
 * tracked-file listing. Uses a temporary DSH_HOME so nothing touches real data.
 * Run: node --test test/history.test.mjs
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

let store;
let home;

before(async () => {
  home = mkdtempSync(join(tmpdir(), 'mdedit-hist-'));
  process.env.DSH_HOME = home;
  store = await import(pathToFileURL('D:/总管/plugins/dsh-md-editor/history.js').href + `?t=${Date.now()}`);
});

after(() => {
  try { rmSync(home, { recursive: true, force: true }); } catch { /* best effort */ }
  delete process.env.DSH_HOME;
});

test('unifiedDiff: identical text yields empty diff', () => {
  assert.equal(store.unifiedDiff('a\nb', 'a\nb'), '');
});

test('unifiedDiff: single-line change carries hunk header and markers', () => {
  const diff = store.unifiedDiff('one\ntwo\nthree', 'one\nTWO\nthree');
  assert.match(diff, /^@@ -1,3 \+1,3 @@/m);
  assert.match(diff, /^-two$/m);
  assert.match(diff, /^\+TWO$/m);
  assert.match(diff, /^ one$/m);
});

test('unifiedDiff: pure insertion and deletion', () => {
  const ins = store.unifiedDiff('a\nc', 'a\nb\nc');
  assert.match(ins, /^\+b$/m);
  assert.doesNotMatch(ins, /^-/m);
  const del = store.unifiedDiff('a\nb\nc', 'a\nc');
  assert.match(del, /^-b$/m);
  assert.doesNotMatch(del, /^\+/m);
});

test('unifiedDiff: scattered changes become separate hunks with context', () => {
  const before = Array.from({ length: 30 }, (_, i) => `line${i}`).join('\n');
  const after = before.replace('line2', 'LINE2').replace('line25', 'LINE25');
  const diff = store.unifiedDiff(before, after);
  const hunks = diff.split('\n').filter(l => l.startsWith('@@'));
  assert.equal(hunks.length, 2);
});

test('diffStats counts added and removed lines', () => {
  assert.deepEqual(store.diffStats('a\nb\nc', 'a\nB\nc'), { added: 1, removed: 1 });
  assert.deepEqual(store.diffStats('a', 'a\nb'), { added: 1, removed: 0 });
  assert.deepEqual(store.diffStats('a\nb', 'a'), { added: 0, removed: 1 });
  assert.deepEqual(store.diffStats('x', 'x'), { added: 0, removed: 0 });
});

test('recordRevision → listRevisions → getRevision round-trip', () => {
  const path = 'D:/work/notes/a.md';
  const id1 = store.recordRevision({ absolutePath: path, sessionId: 's1', before: 'hello', after: 'hello world', source: 'editor' });
  assert.ok(id1);
  const id2 = store.recordRevision({ absolutePath: path, sessionId: 's1', before: 'hello world', after: 'hello WORLD', source: 'editor' });
  assert.ok(id2);
  const list = store.listRevisions(path);
  assert.equal(list.length, 2);
  assert.equal(list[0].id, id2); // newest first
  assert.equal(list[0].added, 1);
  assert.equal(list[0].removed, 1);
  const full = store.getRevision(path, id1);
  assert.equal(full.before, 'hello');
  assert.equal(full.after, 'hello world');
  assert.match(full.diff, /^\+hello world$/m);
});

test('recordRevision skips no-op saves and untracked suffixes', () => {
  assert.equal(store.recordRevision({ absolutePath: 'D:/work/x.md', before: 'same', after: 'same' }), undefined);
  assert.equal(store.recordRevision({ absolutePath: 'D:/work/x.png', before: 'a', after: 'b' }), undefined);
});

test('CRLF inputs are normalized before diffing', () => {
  const path = 'D:/work/crlf.md';
  const id = store.recordRevision({ absolutePath: path, before: 'a\r\nb\r\n', after: 'a\r\nB\r\n' });
  const full = store.getRevision(path, id);
  assert.equal(full.before, 'a\nb\n');
  assert.equal(full.after, 'a\nB\n');
  assert.match(full.diff, /^-b$/m);
});

test('getRevision rejects malformed ids (path traversal guard)', () => {
  assert.equal(store.getRevision('D:/work/notes/a.md', '../../etc/passwd'), undefined);
  assert.equal(store.getRevision('D:/work/notes/a.md', 'a/b'), undefined);
});

test('listTrackedFiles reports files newest-first', () => {
  const files = store.listTrackedFiles();
  assert.ok(files.length >= 2);
  assert.ok(files.every(f => typeof f.path === 'string' && f.revisions >= 1));
  for (let i = 1; i < files.length; i++) {
    assert.ok(files[i - 1].lastAt >= files[i].lastAt);
  }
});

test('restore-style revision records keep source annotation', () => {
  const path = 'D:/work/notes/a.md';
  const id = store.recordRevision({ absolutePath: path, before: 'hello WORLD', after: 'hello', source: 'restore:xyz' });
  const full = store.getRevision(path, id);
  assert.equal(full.source, 'restore:xyz');
});

test('revisionsSince: cursor returns only newer rows, oldest first', () => {
  const path = 'D:/work/since.md';
  const id1 = store.recordRevision({ absolutePath: path, before: 'a', after: 'a\nb' });
  const id2 = store.recordRevision({ absolutePath: path, before: 'a\nb', after: 'a\nb\nc' });
  const id3 = store.recordRevision({ absolutePath: path, before: 'a\nb\nc', after: 'a\nB\nc' });
  const after1 = store.revisionsSince(path, id1);
  assert.equal(after1.knownCursor, true);
  assert.deepEqual(after1.rows.map(r => r.id), [id2, id3]);
  const after3 = store.revisionsSince(path, id3);
  assert.equal(after3.rows.length, 0);
  assert.equal(after3.knownCursor, true);
});

test('revisionsSince: unknown cursor degrades to recent activity with flag', () => {
  const path = 'D:/work/since.md';
  const result = store.revisionsSince(path, 'nonexistent-id');
  assert.equal(result.knownCursor, false);
  assert.ok(result.rows.length > 0);
});

test('revisionsSince: no cursor returns recent rows oldest-first', () => {
  const path = 'D:/work/since.md';
  const result = store.revisionsSince(path, undefined, 2);
  assert.equal(result.knownCursor, true);
  assert.equal(result.rows.length, 2);
  assert.ok(result.rows[0].at <= result.rows[1].at);
});

test('combinedDiff spans first-before to last-after across saves', () => {
  const path = 'D:/work/combined.md';
  const id1 = store.recordRevision({ absolutePath: path, before: 'line1\nline2', after: 'line1\nLINE2' });
  const id2 = store.recordRevision({ absolutePath: path, before: 'line1\nLINE2', after: 'LINE1\nLINE2' });
  const diff = store.combinedDiff(path, [id1, id2]);
  // Net effect: both lines changed once, not the intermediate churn.
  assert.match(diff, /^-line1$/m);
  assert.match(diff, /^\+LINE1$/m);
  assert.match(diff, /^-line2$/m);
  assert.match(diff, /^\+LINE2$/m);
  assert.equal(store.combinedDiff(path, []), '');
});