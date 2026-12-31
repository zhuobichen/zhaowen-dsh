/**
 * dsh-md-editor · edit history store
 *
 * Every successful save through the editor appends one revision: the exact
 * before/after text (LF-normalized), a unified diff, and cheap summary stats.
 * Storage lives under $DSH_HOME/plugins/dsh-md-editor/history/<fileKey>/ —
 * outside the user's workspace, so no git repository is needed and nothing
 * pollutes the project. One directory per edited file:
 *
 *   index.jsonl   one JSON line per revision (metadata + diff, no full text)
 *   <id>.before   full text before that save   (only when changed)
 *   <id>.after    full text after that save
 *
 * The AI-facing tool and the browser history panel read the same store.
 * Writes are append-only; a failed history write never fails the user's save.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, appendFileSync, writeFileSync, readdirSync, renameSync, statSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** Revisions kept per file; older ones are pruned (index + snapshots). */
const MAX_REVISIONS = 200;
/** Files whose history is tracked at all (mirrors the editor's suffix gate). */
const TRACKED_SUFFIXES = ['.md', '.markdown', '.mdx', '.txt'];

function historyRoot() {
  const home = process.env.DSH_HOME ?? join(homedir(), '.dsh');
  return join(home, 'plugins', 'dsh-md-editor', 'history');
}

/** Stable directory key for one absolute file path. */
export function fileKeyOf(absolutePath) {
  const normalized = String(absolutePath).replaceAll('\\', '/').toLowerCase();
  return createHash('sha1').update(normalized).digest('hex').slice(0, 16);
}

export function isTrackedPath(path) {
  const name = String(path).replaceAll('\\', '/').split('/').pop() ?? '';
  const dot = name.lastIndexOf('.');
  const suffix = dot <= 0 ? '' : name.slice(dot).toLowerCase();
  return TRACKED_SUFFIXES.includes(suffix);
}

/**
 * Minimal line diff (Myers via LCS on lines) producing a unified-diff string.
 * Documents here are prose-sized (≤8 MiB, usually far less); an O(n·m) LCS on
 * lines is fine at that scale and keeps the plugin dependency-free. Very long
 * inputs fall back to a whole-file replacement hunk instead of stalling.
 */
export function unifiedDiff(before, after, context = 3) {
  if (before === after) return '';
  const a = before === '' ? [] : before.split('\n');
  const b = after === '' ? [] : after.split('\n');
  // Guard the quadratic table: above ~4M cells, emit one replace-all hunk.
  if (a.length * b.length > 4_000_000) {
    const lines = [
      `@@ -1,${a.length} +1,${b.length} @@`,
      ...a.map(l => '-' + l),
      ...b.map(l => '+' + l),
    ];
    return lines.join('\n') + '\n';
  }
  // LCS table (Uint32 rows keep memory bounded).
  const n = a.length, m = b.length;
  const width = m + 1;
  const table = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i * width + j] = a[i] === b[j]
        ? table[(i + 1) * width + j + 1] + 1
        : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  // Walk the table into an edit script: = / - / + ops in order.
  const ops = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { ops.push({ kind: '=', text: a[i], oldLine: i + 1, newLine: j + 1 }); i++; j++; }
    else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) { ops.push({ kind: '-', text: a[i], oldLine: i + 1 }); i++; }
    else { ops.push({ kind: '+', text: b[j], newLine: j + 1 }); j++; }
  }
  while (i < n) { ops.push({ kind: '-', text: a[i], oldLine: i + 1 }); i++; }
  while (j < m) { ops.push({ kind: '+', text: b[j], newLine: j + 1 }); j++; }

  // Group changed runs with `context` unchanged lines on each side into hunks.
  const changed = ops.map((op, idx) => op.kind !== '=' ? idx : -1).filter(idx => idx >= 0);
  if (changed.length === 0) return '';
  const hunks = [];
  let start = Math.max(0, changed[0] - context);
  let end = Math.min(ops.length - 1, changed[0] + context);
  for (let k = 1; k < changed.length; k++) {
    const nextStart = Math.max(0, changed[k] - context);
    const nextEnd = Math.min(ops.length - 1, changed[k] + context);
    if (nextStart <= end + 1) { end = nextEnd; }
    else { hunks.push([start, end]); start = nextStart; end = nextEnd; }
  }
  hunks.push([start, end]);

  const out = [];
  for (const [s, e] of hunks) {
    const slice = ops.slice(s, e + 1);
    const oldCount = slice.filter(op => op.kind !== '+').length;
    const newCount = slice.filter(op => op.kind !== '-').length;
    const oldStart = slice.find(op => op.oldLine !== undefined)?.oldLine ?? (a.length === 0 ? 0 : a.length);
    const newStart = slice.find(op => op.newLine !== undefined)?.newLine ?? (b.length === 0 ? 0 : b.length);
    out.push(`@@ -${oldStart},${oldCount} +${newStart},${newCount} @@`);
    for (const op of slice) out.push((op.kind === '=' ? ' ' : op.kind) + op.text);
  }
  return out.join('\n') + '\n';
}

/** Cheap +added/-removed line counts for the history list. */
export function diffStats(before, after) {
  if (before === after) return { added: 0, removed: 0 };
  const a = before === '' ? [] : before.split('\n');
  const b = after === '' ? [] : after.split('\n');
  if (a.length * b.length > 4_000_000) return { added: b.length, removed: a.length };
  const n = a.length, m = b.length;
  const width = m + 1;
  const table = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i * width + j] = a[i] === b[j]
        ? table[(i + 1) * width + j + 1] + 1
        : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  const lcs = table[0];
  return { added: m - lcs, removed: n - lcs };
}

function dirOf(absolutePath) {
  return join(historyRoot(), fileKeyOf(absolutePath));
}

// Preserve legacy lowercase directory keys, but separate POSIX files inside them.
function pathIdentity(path) {
  const normalized = String(path).replaceAll('\\', '/');
  return process.platform === 'win32' || /^[a-z]:\//i.test(normalized)
    ? normalized.toLowerCase() : normalized;
}

function rowsFor(path, rows = readIndex(dirOf(path))) {
  const key = pathIdentity(path);
  return rows.filter(row => pathIdentity(row.path) === key);
}

function readIndex(dir, state) {
  const file = join(dir, 'index.jsonl');
  if (!existsSync(file)) return [];
  const raw = readFileSync(file, 'utf8');
  if (state) state.separate = raw.length > 0 && !raw.endsWith('\n');
  const lines = raw.split('\n').filter(line => line.trim() !== '');
  const rows = [];
  for (const line of lines) {
    try {
      const row = JSON.parse(line);
      if (typeof row?.id === 'string' && /^[a-z0-9]+-\d+$/.test(row.id)
          && typeof row.path === 'string' && typeof row.at === 'string'
          && typeof row.diff === 'string' && Number.isSafeInteger(row.seq)
          && row.seq > 0) rows.push(row);
    } catch { /* skip torn line */ }
  }
  return rows;
}

/**
 * Append one revision after a successful save. Never throws: history is
 * best-effort bookkeeping and must not fail the user's write.
 * @returns the revision id, or undefined when nothing was recorded.
 */
export function recordRevision({ absolutePath, sessionId, before, after, source }) {
  try {
    if (!isTrackedPath(absolutePath)) return undefined;
    const normBefore = String(before ?? '').replaceAll('\r\n', '\n');
    const normAfter = String(after ?? '').replaceAll('\r\n', '\n');
    if (normBefore === normAfter) return undefined;
    const dir = dirOf(absolutePath);
    mkdirSync(dir, { recursive: true });
    const state = {};
    const rows = readIndex(dir, state);
    const seq = rows.length > 0 ? (rows[rows.length - 1].seq ?? rows.length) + 1 : 1;
    const id = `${Date.now().toString(36)}-${seq}`;
    const stats = diffStats(normBefore, normAfter);
    const diff = unifiedDiff(normBefore, normAfter);
    writeFileSync(join(dir, `${id}.before`), normBefore, 'utf8');
    writeFileSync(join(dir, `${id}.after`), normAfter, 'utf8');
    const row = {
      id, seq,
      at: new Date().toISOString(),
      path: String(absolutePath).replaceAll('\\', '/'),
      sessionId: sessionId ?? null,
      source: source ?? 'editor',
      added: stats.added,
      removed: stats.removed,
      beforeBytes: Buffer.byteLength(normBefore, 'utf8'),
      afterBytes: Buffer.byteLength(normAfter, 'utf8'),
      diff,
    };
    appendFileSync(join(dir, 'index.jsonl'), (state.separate ? '\n' : '') + JSON.stringify(row) + '\n', 'utf8');
    prune(dir, absolutePath);
    return id;
  } catch {
    return undefined;
  }
}

/** Keep only the newest MAX_REVISIONS revisions of one file. */
function prune(dir, path) {
  try {
    const rows = readIndex(dir);
    const own = rowsFor(path, rows);
    if (own.length <= MAX_REVISIONS) return;
    const drop = own.slice(0, -MAX_REVISIONS);
    const discarded = new Set(drop);
    const keep = rows.filter(row => !discarded.has(row));
    const retainedIds = new Set(keep.map(row => row.id));
    const temp = join(dir, 'index.' + process.pid + '.tmp');
    writeFileSync(temp, keep.map(row => JSON.stringify(row)).join('\n') + '\n', 'utf8');
    renameSync(temp, join(dir, 'index.jsonl'));
    for (const row of drop) {
      if (retainedIds.has(row.id)) continue;
      for (const suffix of ['.before', '.after']) {
        const file = join(dir, `${row.id}${suffix}`);
        try { if (existsSync(file)) unlinkSync(file); } catch { /* ignore */ }
      }
    }
  } catch { /* pruning is best-effort */ }
}

/** List revisions of one file, newest first (metadata + diff, no full text). */
export function listRevisions(absolutePath, limit = 50) {
  const rows = rowsFor(absolutePath);
  return rows.slice(-Math.max(1, limit)).reverse();
}

/** One revision's full record including before/after text. */
export function getRevision(absolutePath, id) {
  if (typeof id !== 'string' || !/^[a-z0-9-]+$/.test(id)) return undefined;
  const dir = dirOf(absolutePath);
  const row = rowsFor(absolutePath).find(entry => entry.id === id);
  if (row === undefined) return undefined;
  const beforeFile = join(dir, `${id}.before`);
  const afterFile = join(dir, `${id}.after`);
  try {
    const before = readFileSync(beforeFile, 'utf8');
    const after = readFileSync(afterFile, 'utf8');
    if ((row.beforeBytes != null && Buffer.byteLength(before) !== row.beforeBytes)
        || (row.afterBytes != null && Buffer.byteLength(after) !== row.afterBytes)) return undefined;
    return { ...row, before, after };
  } catch { return undefined; }
}

/** Every tracked file with its latest revision, newest activity first. */
export function listTrackedFiles(limit = 50) {
  const root = historyRoot();
  if (!existsSync(root)) return [];
  const out = [];
  for (const key of readdirSync(root)) {
    const dir = join(root, key);
    try {
      if (!statSync(dir).isDirectory()) continue;
      const files = new Map();
      for (const row of readIndex(dir)) {
        const key = pathIdentity(row.path);
        files.set(key, {
          path: row.path, sessionId: row.sessionId ?? null,
          revisions: (files.get(key)?.revisions ?? 0) + 1,
          lastAt: row.at, lastId: row.id,
        });
      }
      out.push(...files.values());
    } catch { /* skip unreadable dir */ }
  }
  out.sort((left, right) => String(right.lastAt).localeCompare(String(left.lastAt)));
  return out.slice(0, Math.max(1, limit));
}

/**
 * Revisions of one file newer than a cursor id, oldest first — the "what did
 * the user change since I last looked" query. An unknown or absent cursor
 * returns the newest `limit` revisions (still oldest first), so a first call
 * without a cursor degrades to "recent activity" instead of an error.
 * @returns { rows, knownCursor } — knownCursor=false when a non-empty cursor
 * was not found (pruned or foreign); rows then cover recent activity.
 */
export function revisionsSince(absolutePath, sinceId, limit = 50) {
  const rows = rowsFor(absolutePath);
  if (typeof sinceId === 'string' && sinceId.length > 0) {
    const index = rows.findIndex(row => row.id === sinceId);
    if (index >= 0) {
      return { rows: rows.slice(index + 1, index + 1 + Math.max(1, limit)), knownCursor: true };
    }
    return { rows: rows.slice(-Math.max(1, limit)), knownCursor: false };
  }
  return { rows: rows.slice(-Math.max(1, limit)), knownCursor: true };
}

/**
 * One combined unified diff from the before-side of the first revision in a
 * range to the after-side of the last — "everything the user changed across
 * these saves" as a single reviewable patch.
 */
export function combinedDiff(absolutePath, ids) {
  if (!Array.isArray(ids) || ids.length === 0) return '';
  const first = getRevision(absolutePath, ids[0]);
  const last = getRevision(absolutePath, ids[ids.length - 1]);
  if (first === undefined || last === undefined) return '';
  return unifiedDiff(first.before, last.after);
}