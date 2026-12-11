/**
 * workspace.json membership tests, on a copy of a realistic registry file.
 * Run: node --test test/membership.test.mjs
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const here = pathToFileURL(join(process.cwd(), 'plugins', 'dsh-session-workspace')).href;
let m;
let dir;
let file;
let original;

const SESSION = 'session-557a1a5b-3b10-4887-8f12-7a8f79b27c35';
const TARGET = 'D:\\总管';
const OLD = 'E:\\CodeProject\\其余工程';

before(async () => {
  m = await import(`${here}/membership.js?t=${Date.now()}`);
  dir = mkdtempSync(join(tmpdir(), 'ws-member-'));
  file = join(dir, 'workspace.json');
  const state = {
    unit: { name: 'workspaces', version: 1 },
    global: {
      initialized: true,
      workspaceIds: ['w-personal', 'w-paper'],
      archivedSessionIds: [],
      pinnedSessionIds: [],
    },
    tables: {
      workspaces: {
        'w-personal': {
          path: TARGET,
          title: '个人管理',
          sessionIds: ['session-other-1'],
          createdAt: '2026-10-01T00:00:00.000Z',
          updatedAt: '2026-10-01T00:00:00.000Z',
        },
        'w-paper': {
          path: OLD,
          title: '论文工程',
          sessionIds: [SESSION, 'session-other-2'],
          createdAt: '2026-10-02T00:00:00.000Z',
          updatedAt: '2026-10-02T00:00:00.000Z',
        },
      },
    },
  };
  original = JSON.stringify(state, null, '\t');
  writeFileSync(file, original, 'utf8');
});

after(() => {
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
});

test('homesOf reports the record that lists the session', () => {
  const { state } = m.readWorkspaceState(file);
  assert.deepEqual(m.homesOf(state, SESSION), [OLD]);
});

test('plan refuses a path with no workspace record', () => {
  const { state } = m.readWorkspaceState(file);
  const plan = m.planMembership(state, SESSION, 'E:\\nope');
  assert.equal(plan.ok, false);
  assert.match(plan.problems[0], /no workspace record owns/);
});

test('plan lists the homes a move would clear', () => {
  const { state } = m.readWorkspaceState(file);
  const plan = m.planMembership(state, SESSION, TARGET);
  assert.equal(plan.ok, true);
  assert.equal(plan.targetId, 'w-personal');
  assert.deepEqual(plan.removedFrom, [OLD]);
  assert.equal(plan.already, false);
});

test('apply moves the id to the head of the target and clears the old record', () => {
  const { state } = m.readWorkspaceState(file);
  const result = m.applyMembership(state, file, SESSION, TARGET);
  assert.equal(result.ok, true);
  assert.equal(result.targetId, 'w-personal');
  assert.ok(result.backup !== undefined);

  const afterState = JSON.parse(readFileSync(file, 'utf8'));
  assert.deepEqual(afterState.tables.workspaces['w-personal'].sessionIds, [SESSION, 'session-other-1']);
  assert.deepEqual(afterState.tables.workspaces['w-paper'].sessionIds, ['session-other-2']);
  // Untouched parts survive.
  assert.deepEqual(afterState.global, JSON.parse(original).global);
  assert.equal(afterState.tables.workspaces['w-personal'].title, '个人管理');
});

test('verify reports exactly one home after the move', () => {
  assert.deepEqual(m.verifyMembership(file, SESSION, TARGET), { ok: true, homes: [TARGET] });
});

test('a second apply is idempotent (no duplicate ids)', () => {
  const { state } = m.readWorkspaceState(file);
  const result = m.applyMembership(state, file, SESSION, TARGET);
  assert.equal(result.ok, true);
  const afterState = JSON.parse(readFileSync(file, 'utf8'));
  const ids = afterState.tables.workspaces['w-personal'].sessionIds;
  assert.equal(ids.filter(id => id === SESSION).length, 1);
  assert.equal(ids[0], SESSION);
});

test('path comparison accepts forward slashes', () => {
  const { state } = m.readWorkspaceState(file);
  assert.equal(m.planMembership(state, SESSION, 'D:/总管').ok, true);
});

test('resolveWorkspace accepts a name, a prefix, an id and a path', () => {
  const { state } = m.readWorkspaceState(file);
  assert.equal(m.resolveWorkspace(state, '个人管理').workspace.path, TARGET);
  assert.equal(m.resolveWorkspace(state, '个人').workspace.path, TARGET);
  assert.equal(m.resolveWorkspace(state, 'w-personal').workspace.path, TARGET);
  assert.equal(m.resolveWorkspace(state, 'D:/总管').workspace.path, TARGET);
  // Case and stray whitespace must not matter.
  assert.equal(m.resolveWorkspace(state, ' 论文工程 ').workspace.path, OLD);
});

test('resolveWorkspace refuses to guess when a name is ambiguous', () => {
  const { state } = m.readWorkspaceState(file);
  // Both titles start with 工 after the fixture is extended below.
  state.tables.workspaces['w-other'] = {
    path: 'E:\\工件B', title: '工程乙', sessionIds: [], createdAt: '2026-10-03T00:00:00.000Z', updatedAt: '2026-10-03T00:00:00.000Z',
  };
  state.tables.workspaces['w-third'] = {
    path: 'E:\\工件C', title: '工程丙', sessionIds: [], createdAt: '2026-10-04T00:00:00.000Z', updatedAt: '2026-10-04T00:00:00.000Z',
  };
  const result = m.resolveWorkspace(state, '工程');
  assert.equal(result.ok, false);
  assert.equal(result.ambiguous, true);
  assert.equal(result.candidates.length, 2);
});

test('resolveWorkspace lists every workspace as a candidate when nothing matches', () => {
  const { state } = m.readWorkspaceState(file);
  const result = m.resolveWorkspace(state, '不存在的名字');
  assert.equal(result.ok, false);
  assert.ok(result.candidates.length >= 2);
});

test('listWorkspaces reports title, path and membership count', () => {
  const { state } = m.readWorkspaceState(file);
  const rows = m.listWorkspaces(state);
  const personal = rows.find(row => row.path === TARGET);
  assert.equal(personal.title, '个人管理');
  assert.equal(typeof personal.count, 'number');
});

test('the original file is backed up verbatim', () => {
  const { state } = m.readWorkspaceState(file);
  const before = readFileSync(file, 'utf8');
  const result = m.applyMembership(state, file, 'session-other-2', TARGET);
  assert.ok(result.backup !== undefined);
  assert.equal(readFileSync(result.backup, 'utf8'), before);
});
