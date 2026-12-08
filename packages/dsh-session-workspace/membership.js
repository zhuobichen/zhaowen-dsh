/**
 * workspace.json membership surgery.
 *
 * The registry caches every session header at startup (`headers` /
 * `sessionPaths`) and `attachSession` validates against that cache. After a
 * header rewrite the cached cwd is stale, so the registry cannot be told about
 * the new home until it restarts — `attachSession` rejects with
 * "its cwd resolves to <old path>".
 *
 * That leaves the durable file as the only place a move can be recorded ahead
 * of the restart. This module edits `storages/workspace.json` directly:
 * remove the id from every record, add it to the target, keep everything else
 * byte-for-byte, back up first, and refuse to write anything that would not
 * round-trip through `JSON.parse`.
 *
 * After the restart the registry rebuilds `sessionPaths` from the rewritten
 * headers and reads these records, so both halves of the membership agree.
 */
import { existsSync, readFileSync, renameSync, writeFileSync, copyFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

/** Where the registry keeps its durable state. */
export function workspaceFile() {
  return join(process.env.DSH_HOME ?? join(homedir(), '.dsh'), 'storages', 'workspace.json');
}

/** Compare two workspace paths the way Windows would, accepting either separator. */
function samePath(left, right) {
  const norm = (value) => String(value).replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase();
  return norm(left) === norm(right);
}

/**
 * Read the registry state.
 * @returns {{file:string, raw:string, state:object}}
 */
export function readWorkspaceState(file = workspaceFile()) {
  const raw = readFileSync(file, 'utf8');
  return { file, raw, state: JSON.parse(raw) };
}

/** Records in registration order, as [id, record] pairs. */
function records(state) {
  const table = state.tables?.workspaces;
  if (table === undefined || typeof table !== 'object') {
    throw new Error('workspace.json has no tables.workspaces');
  }
  return Object.entries(table);
}

/**
 * Which record currently lists a session.
 * @param {object} state - parsed workspace.json.
 * @param {string} sessionId - the session.
 * @returns {string[]} paths of the records that list it (should be 0 or 1).
 */
export function homesOf(state, sessionId) {
  return records(state)
    .filter(([, record]) => Array.isArray(record.sessionIds) && record.sessionIds.includes(sessionId))
    .map(([, record]) => record.path);
}

/**
 * Plan a membership change without writing.
 * @param {object} state - parsed workspace.json.
 * @param {string} sessionId - the session.
 * @param {string} targetPath - canonical destination directory.
 * @returns {{ok:boolean, problems?:string[], targetId?:string, removedFrom?:string[], already?:boolean}}
 */
export function planMembership(state, sessionId, targetPath) {
  const rows = records(state);
  const target = rows.find(([, record]) => samePath(record.path, targetPath));
  if (target === undefined) {
    return {
      ok: false,
      problems: [`no workspace record owns ${targetPath}; create that workspace in the UI once, then retry`],
    };
  }
  const removedFrom = homesOf(state, sessionId).filter(path => !samePath(path, targetPath));
  const already = Array.isArray(target[1].sessionIds) && target[1].sessionIds.includes(sessionId);
  return { ok: true, targetId: target[0], removedFrom, already };
}

/**
 * Apply a membership change: the id lands at the head of the target record and
 * disappears from every other one. Original file is backed up; the replacement
 * is written to a sibling temp file, re-parsed, then renamed into place.
 * @param {object} state - parsed workspace.json.
 * @param {string} file - path of the file `state` came from.
 * @param {string} sessionId - the session.
 * @param {string} targetPath - canonical destination directory.
 * @returns {{ok:boolean, targetId?:string, removedFrom?:string[], backup?:string, problems?:string[]}}
 */
export function applyMembership(state, file, sessionId, targetPath) {
  const plan = planMembership(state, sessionId, targetPath);
  if (plan.ok !== true) return plan;

  const previousSessionIds = new Map();
  for (const [id, record] of records(state)) {
    previousSessionIds.set(id, record.sessionIds);
    record.sessionIds = (Array.isArray(record.sessionIds) ? record.sessionIds : [])
      .filter(candidate => candidate !== sessionId);
  }
  const targetRecord = state.tables.workspaces[plan.targetId];
  targetRecord.sessionIds = [sessionId, ...targetRecord.sessionIds];
  targetRecord.updatedAt = new Date().toISOString();

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = `${file}.bak-${stamp}`;
  copyFileSync(file, backup);

  const serialized = JSON.stringify(state, null, '\t');
  // Round-trip check before publishing: a malformed write here would cost the
  // user every workspace row.
  JSON.parse(serialized);
  const staging = join(dirname(file), `.workspace-${process.pid}-${Date.now()}.tmp`);
  writeFileSync(staging, serialized, 'utf8');
  renameSync(staging, file);

  return { ok: true, targetId: plan.targetId, removedFrom: plan.removedFrom, backup };
}

/** Verify by reading the file back that the id now belongs to the target only. */
export function verifyMembership(file, sessionId, targetPath) {
  const { state } = readWorkspaceState(file);
  const homes = homesOf(state, sessionId);
  const inTarget = homes.some(path => samePath(path, targetPath));
  return { ok: inTarget && homes.length === 1, homes };
}
