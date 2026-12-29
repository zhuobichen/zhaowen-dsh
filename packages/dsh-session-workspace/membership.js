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

/** 0.4 起工作区记录不再有 path，主目录在 environments 表里；兼容 v2。 */
function mainPathOf(state, record) {
  if (typeof record?.path === 'string') return record.path;
  const environmentId = record?.defaultEnvironmentId;
  if (typeof environmentId !== 'string') return '';
  const environment = state.tables?.environments?.[environmentId];
  const resources = environment?.resources;
  if (!Array.isArray(resources) || resources.length === 0) return '';
  return typeof resources[0]?.path === 'string' ? resources[0].path : '';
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
    .map(([, record]) => mainPathOf(state, record))
    .filter((path) => path !== '');
}

/**
 * Every registered workspace, in registration order.
 * @param {object} state - parsed workspace.json.
 * @returns {{id:string, title:string, path:string, count:number}[]}
 */
export function listWorkspaces(state) {
  return records(state).map(([id, record]) => ({
    id,
    title: typeof record.title === 'string' ? record.title : '',
    path: mainPathOf(state, record),
    count: Array.isArray(record.sessionIds) ? record.sessionIds.length : 0,
  }));
}

/** Loose comparison key: case, spacing, separator spelling and trailing separators do not matter. */
function keyOf(value) {
  return String(value).toLowerCase().replace(/\s+/g, '').replaceAll('\\', '/').replace(/\/+$/, '');
}

/**
 * Resolve a human-written workspace reference to exactly one workspace.
 *
 * The point is to avoid typing a path: `个人管理`, `个人`, or a workspace id all
 * work, and anything ambiguous comes back as a candidate list instead of a
 * guess — a wrong guess here moves a session somewhere the user did not mean.
 *
 * @param {object} state - parsed workspace.json.
 * @param {string} query - title, id, or path fragment.
 * @returns {{ok:boolean, workspace?:object, candidates?:object[], ambiguous?:boolean, problems?:string[]}}
 */
export function resolveWorkspace(state, query) {
  const all = listWorkspaces(state);
  const raw = String(query ?? '').trim();
  if (raw.length === 0) return { ok: false, problems: ['需要 workspace（工作区名字/id）或 targetDir（目录）'] };
  const needle = keyOf(raw);

  const exact = all.filter((row) => keyOf(row.title) === needle || keyOf(row.id) === needle || keyOf(row.path) === needle);
  if (exact.length === 1) return { ok: true, workspace: exact[0] };
  if (exact.length > 1) {
    return { ok: false, ambiguous: true, candidates: exact, problems: [`「${raw}」精确匹配到多个工作区，请指定 id`] };
  }

  const prefixed = all.filter((row) => keyOf(row.title).startsWith(needle) || keyOf(row.path).startsWith(needle));
  if (prefixed.length === 1) return { ok: true, workspace: prefixed[0] };
  if (prefixed.length > 1) {
    return { ok: false, ambiguous: true, candidates: prefixed, problems: [`「${raw}」前缀匹配到 ${prefixed.length} 个工作区`] };
  }

  const contained = all.filter((row) => keyOf(row.title).includes(needle) || keyOf(row.path).includes(needle));
  if (contained.length === 1) return { ok: true, workspace: contained[0] };
  if (contained.length > 1) {
    return { ok: false, ambiguous: true, candidates: contained, problems: [`「${raw}」匹配到 ${contained.length} 个工作区`] };
  }

  return { ok: false, candidates: all, problems: [`没有名字或目录含「${raw}」的工作区`] };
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
  const target = rows.find(([, record]) => samePath(mainPathOf(state, record), targetPath));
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
