/**
 * Round-trip tests for the session-workspace mover, on a synthetic DSH_HOME.
 * Run: node --test test/move.test.mjs
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const here = pathToFileURL(join(process.cwd(), 'plugins', 'dsh-session-workspace')).href;
let zstd;
let move;
let home;
let sessionId;

before(async () => {
  home = mkdtempSync(join(tmpdir(), 'dsh-ws-'));
  process.env.DSH_HOME = home;
  zstd = await import(`${here}/zstd.js`);
  move = await import(`${here}/move.js?t=${Date.now()}`);

  sessionId = 'sess-test-0001';
  mkdirSync(join(home, 'work-old'), { recursive: true });
  mkdirSync(join(home, 'work-new'), { recursive: true });
  // Mirror the real layout: the artifact lives under the project directory that
  // its header cwd maps to, because the persistence reader cross-checks them.
  const dir = join(home, 'sessions', move.projectKey(join(home, 'work-old')), sessionId);
  mkdirSync(dir, { recursive: true });
  const header = {
    type: 'session', version: 4, id: sessionId, createdAt: 1700000000000,
    cwd: join(home, 'work-old'), isSeeded: false,
  };
  const records = [
    JSON.stringify(header),
    JSON.stringify({ type: 'turn/start', seq: 1 }),
    JSON.stringify({ type: 'user/message', seq: 2 }),
    '',
  ].join('\n');
  // Two frames, like the real append log; frame 0 is exactly one header line.
  const frameA = zstd.encodeFrame(JSON.stringify(header) + '\n');
  const frameB = zstd.encodeFrame(records.slice(records.indexOf('\n') + 1));
  writeFileSync(join(dir, 'session.v4.jsonl.zstd'), Buffer.concat([frameA, frameB]));

  // A projection cache entry that must be invalidated by the move.
  const cacheDir = join(home, 'storages', 'session_projcache', 'sessions');
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(join(cacheDir, `${sessionId}.json`), JSON.stringify({ cwd: 'old' }));
});

after(() => {
  try { rmSync(home, { recursive: true, force: true }); } catch { /* best effort */ }
  delete process.env.DSH_HOME;
});

test('decodes a concatenated multi-frame artifact completely', async () => {
  const artifact = move.findSessionArtifact(sessionId);
  const { text } = await move.readArtifactText(artifact);
  const lines = text.split('\n');
  assert.equal(lines.length, 4);
  assert.equal(JSON.parse(lines[0]).id, sessionId);
});

test('plan refuses a missing session and a non-directory target', async () => {
  const missing = await move.planMove({ sessionId: 'nope', targetDir: join(home, 'work-new') });
  assert.equal(missing.ok, false);
  assert.match(missing.problems[0], /no session artifact/);

  const badTarget = await move.planMove({ sessionId, targetDir: join(home, 'work-old', 'session.v4.jsonl.zstd') });
  assert.equal(badTarget.ok, false);
  assert.match(badTarget.problems[0], /not an existing directory/);
});

test('plan reports the current and target workspace without writing', async () => {
  const before = readFileSync(join(home, 'sessions', move.projectKey(join(home, 'work-old')), sessionId, 'session.v4.jsonl.zstd'));
  const plan = await move.planMove({ sessionId, targetDir: join(home, 'work-new') });
  assert.equal(plan.ok, true);
  assert.equal(plan.noop, false);
  assert.equal(plan.to, join(home, 'work-new'));
  const after = readFileSync(join(home, 'sessions', move.projectKey(join(home, 'work-old')), sessionId, 'session.v4.jsonl.zstd'));
  assert.deepEqual(after, before, 'a dry run must not touch the artifact');
});

test('apply rewrites only the header cwd, backs up, and drops the cache', async () => {
  const before = await move.readArtifactText(move.findSessionArtifact(sessionId));

  const plan = await move.planMove({ sessionId, targetDir: join(home, 'work-new') });
  const result = await move.applyMove(plan);
  assert.equal(result.ok, true);
  assert.equal(result.verifiedCwd, join(home, 'work-new'));
  assert.ok(existsSync(result.backup), 'backup must exist');
  assert.equal(result.cacheDropped, true);
  assert.equal(result.frameShapeOk, true);
  assert.equal(result.dirMatches, true);
  assert.ok(result.relocatedTo !== undefined, 'the session directory must be relocated');
  assert.ok(!existsSync(join(home, 'storages', 'session_projcache', 'sessions', `${sessionId}.json`)));

  const afterRead = await move.readArtifactText(move.findSessionArtifact(sessionId));
  const beforeLines = before.text.split('\n');
  const afterLines = afterRead.text.split('\n');
  assert.equal(afterLines.length, beforeLines.length, 'record count is unchanged');
  assert.equal(JSON.parse(afterLines[0]).cwd, join(home, 'work-new'));
  // Every non-header record survives byte for byte.
  assert.deepEqual(afterLines.slice(1), beforeLines.slice(1));

  // The backup still carries the original header.
  const backupText = await move.readArtifactText({ file: result.backup, compressed: true });
  assert.equal(JSON.parse(backupText.text.split('\n')[0]).cwd, join(home, 'work-old'));
});

test('a second plan for the same target is a no-op', async () => {
  const plan = await move.planMove({ sessionId, targetDir: join(home, 'work-new') });
  assert.equal(plan.ok, true);
  assert.equal(plan.noop, true);
  const result = await move.applyMove(plan);
  assert.equal(result.noop, true);
});

test('listSessionsAt finds the session under its new workspace', async () => {
  const rows = await move.listSessionsAt(join(home, 'work-new'));
  assert.deepEqual(rows.map(row => row.id), [sessionId]);
  const old = await move.listSessionsAt(join(home, 'work-old'));
  assert.deepEqual(old, []);
});
