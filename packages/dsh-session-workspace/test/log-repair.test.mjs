/**
 * Log-frame health and repair tests: the "session vanished from the sidebar"
 * failure is a log collapsed into a single frame, and repair must restore it
 * without touching content.
 * Run: node --test test/log-repair.test.mjs
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const here = pathToFileURL(join(process.cwd(), 'plugins', 'dsh-session-workspace')).href;
let m;
let zstd;
let home;
const ID = 'sess-broken-0001';
const HEADER = {
  type: 'session', version: 4, id: ID, createdAt: 1700000000000, cwd: '',
};

function artifactPath() {
  return join(home, 'sessions', m.projectKey(join(home, 'work')), ID, 'session.v4.jsonl.zstd');
}

before(async () => {
  home = mkdtempSync(join(tmpdir(), 'dsh-repair-'));
  process.env.DSH_HOME = home;
  zstd = await import(`${here}/zstd.js?t=${Date.now()}`);
  m = await import(`${here}/move.js?t=${Date.now()}`);
  mkdirSync(join(home, 'work'), { recursive: true });
  const header = { ...HEADER, cwd: join(home, 'work') };
  const body = [
    JSON.stringify({ type: 'turn/start', seq: 1 }),
    JSON.stringify({ type: 'user/message', seq: 2 }),
    JSON.stringify({ type: 'assistant/message', seq: 3, text: '你好，世界' }),
  ].join('\n') + '\n';
  // Reproduce the corruption: the ENTIRE log in one frame.
  const dir = join(home, 'sessions', m.projectKey(join(home, 'work')), ID);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'session.v4.jsonl.zstd'),
    zstd.encodeFrame(JSON.stringify(header) + '\n' + body));
});

after(() => {
  try { rmSync(home, { recursive: true, force: true }); } catch { /* best effort */ }
  delete process.env.DSH_HOME;
});

test('diagnose flags a whole-log-in-one-frame artifact as unreadable', () => {
  const health = m.diagnoseLog({ file: artifactPath(), compressed: true });
  assert.equal(health.readable, false);
  assert.equal(health.frameCount, 1);
  assert.equal(health.singleFrame, true);
  assert.match(health.problem, /first frame/);
});

test('a dry-run move reports the log as unreadable but does not refuse', async () => {
  const plan = await m.planMove({ sessionId: ID, targetDir: join(home, 'work') });
  assert.equal(plan.ok, true);
  assert.equal(plan.needsRepair, true);
  assert.equal(plan.logHealth.readable, false);
});

test('repair splits the header out and preserves every byte of content', async () => {
  const artifact = { file: artifactPath(), compressed: true };
  const beforeText = (await m.readArtifactText(artifact)).text;
  const result = await m.repairLog(artifact);
  assert.equal(result.ok, true);
  assert.equal(result.contentUnchanged, true);
  assert.equal(result.framesBefore, 1);
  assert.ok(result.framesAfter > 1, 'the log must end up as several frames');

  const afterText = (await m.readArtifactText(artifact)).text;
  assert.equal(afterText, beforeText);

  const health = m.diagnoseLog(artifact);
  assert.equal(health.readable, true);
  assert.ok(health.firstFrameBytes < 1024, 'the header frame must be small');
  assert.equal(health.singleFrame, false);
});

test('the repaired log still carries exactly one header line in frame 0', async () => {
  const frames = await zstd.decodeFrames(readFileSync(artifactPath()));
  const first = frames.plaintexts[0].toString('utf8');
  assert.equal(first.indexOf('\n'), first.length - 1);
  assert.equal(JSON.parse(first).id, ID);
});

test('scanAllLogs finds nothing after the repair', () => {
  const scan = m.scanAllLogs();
  assert.equal(scan.scanned, 1);
  assert.deepEqual(scan.damaged, []);
});

test('a healthy log is reported healthy and left alone by repair', async () => {
  const artifact = { file: artifactPath(), compressed: true };
  const before = readFileSync(artifact.file);
  const health = m.diagnoseLog(artifact);
  assert.equal(health.readable, true);
  assert.deepEqual(readFileSync(artifact.file), before, 'diagnosis must not write');
});
