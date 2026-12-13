/**
 * dsh-md-editor · Host half
 *
 * The right-sidebar document preview is read-only by design: the
 * `workspaceFiles` Remote exposes no mutation operation. This entry adds the
 * missing write path as two small authenticated HTTP routes on the existing
 * web server, and nothing else:
 *
 *   GET  /dsh-md-editor/api/load?sessionId=…&path=…
 *        → { ok, text, version, bytes, lineEndings, bom }
 *   POST /dsh-md-editor/api/save   { sessionId, path, content, baseVersion, force? }
 *        → { ok, version } | { ok:false, code:'conflict', version } | { ok:false, code, error }
 *
 * Both routes ask `connection.requestRejection` first (the same Host/Origin
 * fence + browser authentication every other authenticated Host route uses),
 * resolve the Session workspace exactly like the workspace-files service does,
 * and write through the composed `fs` with the Session's own sandbox policy —
 * a read-only session is refused, never widened.
 *
 * Saves are guarded by the file version observed at load time (optimistic
 * concurrency): an external change surfaces as a conflict the user resolves,
 * instead of a silent overwrite. Line endings (LF/CRLF) and a leading UTF-8
 * BOM are preserved byte-for-byte; the write itself is the fs seam's atomic
 * temp-file + rename publication.
 *
 * Every successful save also appends one revision to the plugin's own edit
 * history (see history.js): before/after snapshots plus a unified diff, stored
 * under $DSH_HOME — no git repository needed. The `md_edit_history` agent tool
 * and two more authenticated routes expose that history:
 *
 *   GET  /dsh-md-editor/api/history?sessionId=…&path=…[&id=…]
 *        → { ok, revisions } | { ok, revision }   (metadata + diff; full text with id)
 *   POST /dsh-md-editor/api/restore { sessionId, path, id }
 *        → writes the revision's after-text back through the same guarded path
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { basename, dirname } from 'node:path';
import { recordRevision, listRevisions, getRevision, listTrackedFiles, isTrackedPath, revisionsSince, combinedDiff } from './history.js';

const execFileAsync = promisify(execFile);

export const name = 'md-editor';
// Test seam: the git reader is pure enough to exercise without a Host.
export { readLastCommit, GitVersionError };
// Object-form inject: tools is required for the agent-facing history tool;
// the HTTP routes need webServer/connection/fs. systemPrompt is optional —
// the hint section registers only where the service exists.
export const inject = {
  webServer: { required: true },
  connection: { required: true },
  fs: { required: true },
  tools: { required: true },
  systemPrompt: { required: false },
};

const ROUTE_LOAD = '/dsh-md-editor/api/load';
const ROUTE_SAVE = '/dsh-md-editor/api/save';
const ROUTE_HISTORY = '/dsh-md-editor/api/history';
const ROUTE_RESTORE = '/dsh-md-editor/api/restore';
const ROUTE_FILES = '/dsh-md-editor/api/files';
const ROUTE_LIST = '/dsh-md-editor/api/list';
const ROUTE_GIT = '/dsh-md-editor/api/git-last';
/** Request body cap for one save; generous for prose, bounded for memory. */
const MAX_BODY_BYTES = 16 * 1024 * 1024;
/** Files larger than this are refused for editing (the preview still reads them). */
const MAX_EDIT_BYTES = 8 * 1024 * 1024;
/** Suffixes this editor accepts; the client button mirrors the same list. */
const EDITABLE_SUFFIXES = ['.md', '.markdown', '.mdx', '.txt'];

function sendJson(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error('request body too large');
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}

function errorMessage(error) {
  return String(error?.message || error);
}

function errorCode(error) {
  const code = error?.code ?? error?.failure?.code;
  return typeof code === 'string' ? code : 'io-failed';
}

/** Lowercased suffix of the final path segment, including the dot; '' when none. */
function suffixOf(path) {
  const name = String(path).replaceAll('\\', '/').split('/').pop() ?? '';
  const dot = name.lastIndexOf('.');
  return dot <= 0 ? '' : name.slice(dot).toLowerCase();
}

/** Detect the dominant line-ending style of raw text (first 4 KiB sample). */
function detectLineEndings(raw) {
  const sample = raw.slice(0, 4096);
  const crlf = sample.split('\r\n').length - 1;
  const lf = sample.split('\n').length - 1 - crlf;
  return crlf > lf ? 'CRLF' : 'LF';
}

/** Convert LF-normalized editor text back to the file's own style. */
function restoreLineEndings(content, style) {
  const normalized = content.replaceAll('\r\n', '\n');
  return style === 'CRLF' ? normalized.split('\n').join('\r\n') : normalized;
}

/** Failure carrying the code the route reports verbatim. */
class GitVersionError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'GitVersionError';
    this.code = code;
  }
}

/**
 * Read the file's content as of the last commit (HEAD).
 *
 * `git show HEAD:<path>` is the authoritative answer — it needs no working-tree
 * state and returns nothing for an untracked file, which is exactly the honest
 * "no committed version yet" case.
 *
 * @param {string} absolutePath - absolute path of the working-tree file.
 * @returns {Promise<{text:string, commit:string, date:string, repoRoot:string, relativePath:string}>}
 */
async function readLastCommit(absolutePath) {
  const dir = dirname(absolutePath);
  let repoRoot;
  try {
    const { stdout } = await execFileAsync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { windowsHide: true });
    repoRoot = stdout.trim();
  } catch (error) {
    if (error?.code === 'ENOENT') throw new GitVersionError('git-missing', 'git is not installed or not on PATH');
    throw new GitVersionError('no-git-version', 'this file is not inside a git repository');
  }
  if (repoRoot.length === 0) throw new GitVersionError('no-git-version', 'this file is not inside a git repository');

  // Ask git for the path instead of computing it: Windows hands back 8.3
  // spellings (CHENLI~1) that `path.relative` cannot reconcile with the long
  // path git reports, and the mismatch reads as "outside repository".
  let prefix = '';
  try {
    const { stdout } = await execFileAsync('git', ['-C', dir, 'rev-parse', '--show-prefix'], { windowsHide: true });
    prefix = stdout.trim();
  } catch {
    prefix = '';
  }
  const root = repoRoot;
  const relativePath = `${prefix}${basename(absolutePath)}`.replaceAll('\\', '/');
  let text;
  try {
    const { stdout } = await execFileAsync('git', ['-C', root, 'show', `HEAD:${relativePath}`], {
      windowsHide: true,
      maxBuffer: MAX_EDIT_BYTES,
    });
    text = stdout;
  } catch (error) {
    const stderr = String(error?.stderr ?? error?.message ?? '');
    // An empty repository fails before the path is ever looked at, so it has to
    // be classified first — otherwise it reads as a generic git failure.
    if (/invalid object name 'HEAD'|unknown revision|bad revision|does not have any commits|ambiguous argument 'HEAD'|Needed a single revision/i.test(stderr)) {
      throw new GitVersionError('empty-repository', 'this repository has no commits yet');
    }
    if (/does not exist in 'HEAD'|exists on disk, but not in 'HEAD'|path .* does not exist|but not in 'HEAD'/i.test(stderr)) {
      throw new GitVersionError('not-committed', 'this file has no committed version yet (untracked or renamed)');
    }
    throw new GitVersionError('git-failed', `git show failed: ${stderr.trim().split('\n')[0] || 'unknown error'}`);
  }

  let commit = '';
  let date = '';
  try {
    const { stdout } = await execFileAsync(
      'git',
      ['-C', root, 'log', '-1', '--format=%h%x09%ad', '--date=short', '--', relativePath],
      { windowsHide: true },
    );
    const [hash, day] = stdout.trim().split('\t');
    commit = hash ?? '';
    date = day ?? '';
  } catch {
    // Commit metadata is decoration; the content is the deliverable.
  }
  return { text, commit, date, repoRoot: root, relativePath };
}

export function apply(ctx) {
  /**
   * Resolve the workspace root AND the sandbox policy this Session's writes
   * must obey — the same lookup the model-facing file tools perform: live
   * agent session first, persisted header for a cold session, deployment
   * fallback last. `resolve({ session })` carries the session's logged mode
   * and uses its cwd as the workspace-write boundary.
   */
  async function workspaceContextOf(sessionId) {
    const agents = ctx.get('agents');
    const session = agents?.get?.(sessionId)?.session
      ?? ctx.get('sessions')?.get?.(sessionId);
    let cwd = session?.header?.cwd;
    if (cwd === undefined) {
      const persistence = ctx.get('sessionPersistence');
      const stored = await persistence?.stat?.(sessionId);
      cwd = stored?.header?.cwd;
    }
    const sandbox = ctx.get('sandboxPolicy');
    if (cwd === undefined) cwd = sandbox?.workspaceRoot;
    const policy = sandbox?.resolve(session === undefined ? {} : { session });
    return { cwd, policy };
  }

  /** Path identity for containment checks: separators and case are noise. */
  function normalizeForCompare(path) {
    return String(path).replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase();
  }

  /** Is `target` inside `root` (or equal to it)? */
  function isInside(target, root) {
    const t = normalizeForCompare(target);
    const r = normalizeForCompare(root);
    return t === r || t.startsWith(r + '/');
  }

  /**
   * Would this policy actually let the write through? Mirrors the three modes
   * rather than probing the filesystem, so a doomed save can be diagnosed
   * before the body is sent.
   */
  function policyAllowsWrite(policy, targetPath) {
    const mode = policy?.mode;
    if (mode === 'danger-full-access') return true;
    if (mode !== 'workspace-write') return false;
    const roots = [policy.workspaceRoot, ...(policy.additionalWritableRoots ?? [])]
      .filter(root => typeof root === 'string');
    return roots.some(root => isInside(targetPath, root));
  }

  /** Live sessions that could supply a policy, as { id, cwd }. */
  function liveSessions() {
    let rows = [];
    try { rows = ctx.get('sessions')?.list?.() ?? []; } catch { return []; }
    return rows
      .map(row => ({ id: row?.id, cwd: row?.header?.cwd }))
      .filter(row => typeof row.id === 'string');
  }

  /**
   * Pick the policy that will actually be allowed to write this file.
   *
   * The dock edits files from ANY session, so the calling session's own sandbox
   * is often the wrong boundary: a `workspace-write` session cannot save into
   * another project. Prefer, in order: the named session (when it may write
   * there), a session whose workspace CONTAINS the file, then any other live
   * session that may. `escalated` says a different session's policy was used,
   * which the route reports back instead of failing with a raw sandbox error.
   *
   * @param {string} sessionId - the session the client asked to write as.
   * @param {string} targetPath - resolved absolute target.
   * @returns {Promise<{policy:object, cwd:string, via:string, escalated:boolean, denied:boolean}>}
   */
  async function writeContextFor(sessionId, targetPath) {
    const primary = await workspaceContextOf(sessionId);
    if (policyAllowsWrite(primary.policy, targetPath)) {
      return { ...primary, via: sessionId, escalated: false, denied: false };
    }
    const others = liveSessions().filter(row => row.id !== sessionId);
    // A session rooted at or above the file is the natural owner of the policy.
    const covering = others
      .filter(row => typeof row.cwd === 'string' && isInside(targetPath, row.cwd))
      .sort((left, right) => right.cwd.length - left.cwd.length);
    for (const row of [...covering, ...others]) {
      const candidate = await workspaceContextOf(row.id);
      if (policyAllowsWrite(candidate.policy, targetPath)) {
        return { ...candidate, via: row.id, escalated: true, denied: false };
      }
    }
    return { ...primary, via: sessionId, escalated: false, denied: true };
  }

  /** Human-readable reason a write was refused, naming the boundary. */
  function sandboxDeniedMessage(policy, targetPath) {
    const mode = policy?.mode ?? 'unknown';
    const root = policy?.workspaceRoot ?? '(unknown)';
    return `目标文件不在任何可写范围内：${targetPath}。当前沙箱模式 ${mode}，可写工作区 ${root}。`
      + '把该文件的会话切到「完全访问」，或在工作区里打开一个会话后再保存。';
  }

  /**
   * The admission gate every authenticated Host route asks `connection` for.
   * Fails closed on a Host without the fence rather than serving an
   * unauthenticated file route. Returns true when the request was rejected
   * (the response is already finished).
   */
  function rejectUnauthorized(req, res) {
    const requestRejection = ctx.connection?.requestRejection;
    if (typeof requestRejection !== 'function') {
      res.writeHead(401, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Unauthorized');
      return true;
    }
    const rejection = requestRejection.call(ctx.connection, req);
    if (rejection !== undefined) {
      res.writeHead(rejection, { 'content-type': 'text/plain; charset=utf-8' });
      res.end(rejection === 401 ? 'Unauthorized' : 'Forbidden');
      return true;
    }
    return false;
  }

  /** Shared guards for both routes: editable suffix, regular file, size cap. */
  async function locateEditable(sessionId, path) {
    if (typeof sessionId !== 'string' || sessionId.length === 0
      || typeof path !== 'string' || path.length === 0 || path.includes('\0')) {
      return { failure: { status: 400, code: 'bad-request', error: 'sessionId and path are required strings' } };
    }
    if (!EDITABLE_SUFFIXES.includes(suffixOf(path))) {
      return { failure: { status: 200, code: 'not-editable', error: `this file type is not editable (${EDITABLE_SUFFIXES.join(', ')})` } };
    }
    const { cwd, policy } = await workspaceContextOf(sessionId);
    const target = await ctx.fs.resolve(path, { cwd });
    const info = await ctx.fs.stat(target);
    if (info === undefined) {
      return { failure: { status: 200, code: 'not-found', error: 'file does not exist' } };
    }
    if (info.type !== 'file') {
      return { failure: { status: 200, code: 'not-regular-file', error: 'not a regular file' } };
    }
    if (info.size !== undefined && info.size > MAX_EDIT_BYTES) {
      return { failure: { status: 200, code: 'too-large', error: `file exceeds the ${MAX_EDIT_BYTES}-byte editing limit` } };
    }
    return { target, info, policy };
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_LOAD,
    handler: async (req, res) => {
      if (rejectUnauthorized(req, res)) return;
      if (req.method !== 'GET') { sendJson(res, 405, { ok: false, error: 'GET required' }); return; }
      const url = new URL(String(req.url ?? '/'), 'http://localhost');
      const sessionId = url.searchParams.get('sessionId') ?? '';
      const path = url.searchParams.get('path') ?? '';
      try {
        const located = await locateEditable(sessionId, path);
        if (located.failure) { sendJson(res, located.failure.status, { ok: false, ...located.failure }); return; }
        const { target, info } = located;
        const bytes = await ctx.fs.readBytes(target, undefined, MAX_EDIT_BYTES);
        if (bytes.subarray(0, 8192).includes(0)) {
          sendJson(res, 200, { ok: false, code: 'binary', error: 'file looks binary' });
          return;
        }
        // TextDecoder strips a leading UTF-8 BOM by default; detect it on the
        // raw bytes so the load answer reports it and save can restore it.
        const bom = bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF;
        let raw;
        try {
          raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        } catch {
          sendJson(res, 200, { ok: false, code: 'not-utf8', error: 'file is not valid UTF-8 text' });
          return;
        }
        const lineEndings = detectLineEndings(raw);
        sendJson(res, 200, {
          ok: true,
          text: raw.replaceAll('\r\n', '\n'),
          version: info.version,
          bytes: info.size,
          lineEndings,
          bom,
          path: ctx.fs.processPath(target),
        });
      } catch (error) {
        sendJson(res, 200, { ok: false, code: errorCode(error), error: errorMessage(error) });
      }
    },
  }), 'md-editor: load route');

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_SAVE,
    handler: async (req, res) => {
      if (rejectUnauthorized(req, res)) return;
      if (req.method !== 'POST') { sendJson(res, 405, { ok: false, error: 'POST required' }); return; }
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) {
        sendJson(res, 415, { ok: false, error: 'application/json required' });
        return;
      }
      let request;
      try { request = await readBody(req); }
      catch (error) { sendJson(res, 400, { ok: false, code: 'bad-request', error: errorMessage(error) }); return; }

      const { sessionId, path, content, baseVersion, force } = request ?? {};
      if (typeof content !== 'string') {
        sendJson(res, 400, { ok: false, code: 'bad-request', error: 'content string is required' });
        return;
      }
      // The optimistic lock is mandatory: a save without the version it was
      // based on could silently clobber an external change. Only an explicit
      // user-confirmed overwrite (force) may omit it.
      if (force !== true && (typeof baseVersion !== 'string' || baseVersion.length === 0)) {
        sendJson(res, 400, { ok: false, code: 'bad-request', error: 'baseVersion is required unless force is true' });
        return;
      }
      if (Buffer.byteLength(content, 'utf8') > MAX_BODY_BYTES) {
        sendJson(res, 200, { ok: false, code: 'too-large', error: 'content exceeds the size limit' });
        return;
      }
      try {
        const located = await locateEditable(sessionId, path);
        if (located.failure) { sendJson(res, located.failure.status, { ok: false, ...located.failure }); return; }
        const { target, info } = located;
        // `fs.resolve` hands back the backend's target handle, not necessarily a
        // string; policy containment needs the plain absolute path.
        const targetPath = ctx.fs.processPath(target);
        // The dock writes files from any session, so pick the policy that can
        // actually reach this path instead of failing with a raw sandbox error.
        const writeCtx = await writeContextFor(sessionId, targetPath);
        if (writeCtx.denied) {
          sendJson(res, 200, {
            ok: false,
            code: 'sandbox-denied',
            error: sandboxDeniedMessage(writeCtx.policy, targetPath),
          });
          return;
        }
        const policy = writeCtx.policy;
        // Optimistic concurrency: the version observed at load must still hold,
        // unless the user explicitly chose to overwrite after a conflict.
        if (force !== true && baseVersion !== info.version) {
          sendJson(res, 200, { ok: false, code: 'conflict', version: info.version, error: 'file changed on disk since it was loaded' });
          return;
        }
        // Preserve the file's own BOM and line-ending style. readBytes is raw;
        // TextDecoder strips a leading BOM by default, so detect it on bytes.
        const bytes = await ctx.fs.readBytes(target, undefined, MAX_EDIT_BYTES);
        const bom = bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF;
        let raw;
        try { raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
        catch { raw = ''; }
        const style = detectLineEndings(raw);
        const outgoing = (bom ? '\uFEFF' : '') + restoreLineEndings(content, style);
        const intent = force === true ? undefined : { kind: 'replaceIfVersion', version: info.version };
        const outcome = await ctx.fs.writeText(target, outgoing, intent, undefined, policy);
        // Record the observation so the change feed invalidates open previews
        // immediately, the same event the model-facing write tool emits.
        ctx.emit('fs/observed', target, { kind: 'present', version: outcome.version }, undefined);
        // Best-effort edit history: before/after snapshots + unified diff under
        // $DSH_HOME. A history failure never fails the user's save.
        const revisionId = recordRevision({
          absolutePath: ctx.fs.processPath(target),
          sessionId,
          before: raw.replaceAll('\r\n', '\n'),
          after: content,
          source: 'editor',
        });
        sendJson(res, 200, {
          ok: true,
          operation: outcome.operation,
          version: outcome.version,
          revisionId,
          ...writeCtx.escalated ? { wroteVia: writeCtx.via } : {},
        });
      } catch (error) {
        const code = errorCode(error);
        if (code === 'FS_STALE_VERSION') {
          sendJson(res, 200, { ok: false, code: 'conflict', error: 'file changed on disk since it was loaded' });
          return;
        }
        sendJson(res, 200, { ok: false, code, error: errorMessage(error) });
      }
    },
  }), 'md-editor: save route');

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_FILES,
    handler: async (req, res) => {
      if (rejectUnauthorized(req, res)) return;
      if (req.method !== 'GET') { sendJson(res, 405, { ok: false, error: 'GET required' }); return; }
      try {
        const url = new URL(String(req.url ?? '/'), 'http://localhost');
        const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit')) || 50));
        // Every file the editor has ever saved, across every session: the
        // cross-session entry point for the floating dock.
        sendJson(res, 200, { ok: true, files: listTrackedFiles(limit) });
      } catch (error) {
        sendJson(res, 200, { ok: false, code: errorCode(error), error: errorMessage(error) });
      }
    },
  }), 'md-editor: files route');

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_LIST,
    handler: async (req, res) => {
      if (rejectUnauthorized(req, res)) return;
      if (req.method !== 'GET') { sendJson(res, 405, { ok: false, error: 'GET required' }); return; }
      const url = new URL(String(req.url ?? '/'), 'http://localhost');
      const sessionId = url.searchParams.get('sessionId') ?? '';
      const path = url.searchParams.get('path') || '.';
      try {
        if (typeof sessionId !== 'string' || sessionId.length === 0) {
          sendJson(res, 400, { ok: false, code: 'bad-request', error: 'sessionId is required' });
          return;
        }
        const { cwd } = await workspaceContextOf(sessionId);
        const target = await ctx.fs.resolve(path, { cwd });
        const info = await ctx.fs.stat(target);
        if (info === undefined) { sendJson(res, 200, { ok: false, code: 'not-found', error: 'no such directory' }); return; }
        if (info.type !== 'directory') { sendJson(res, 200, { ok: false, code: 'not-directory', error: 'not a directory' }); return; }
        const children = await ctx.fs.listDir(target);
        // Only what the dock can act on: subdirectories and editable text files.
        const entries = children
          .filter(entry => entry.type === 'directory' || (entry.type === 'file' && isTrackedPath(entry.name)))
          .map(entry => ({ name: entry.name, type: entry.type, ...(entry.size === undefined ? {} : { size: entry.size }) }))
          .sort((left, right) => (left.type === right.type
            ? left.name.localeCompare(right.name)
            : left.type === 'directory' ? -1 : 1));
        sendJson(res, 200, { ok: true, path: ctx.fs.processPath(target), entries });
      } catch (error) {
        sendJson(res, 200, { ok: false, code: errorCode(error), error: errorMessage(error) });
      }
    },
  }), 'md-editor: list route');

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_GIT,
    handler: async (req, res) => {
      if (rejectUnauthorized(req, res)) return;
      if (req.method !== 'GET') { sendJson(res, 405, { ok: false, error: 'GET required' }); return; }
      try {
        const url = new URL(String(req.url ?? '/'), 'http://localhost');
        const sessionId = url.searchParams.get('sessionId') ?? '';
        const path = url.searchParams.get('path') ?? '';
        const located = await locateEditable(sessionId, path);
        if (located.failure) { sendJson(res, located.failure.status, { ok: false, ...located.failure }); return; }
        const absolutePath = ctx.fs.processPath(located.target);
        const version = await readLastCommit(absolutePath);
        sendJson(res, 200, {
          ok: true,
          text: version.text,
          commit: version.commit,
          date: version.date,
          relativePath: version.relativePath,
          bytes: Buffer.byteLength(version.text, 'utf8'),
        });
      } catch (error) {
        if (error instanceof GitVersionError) {
          sendJson(res, 200, { ok: false, code: error.code, error: errorMessage(error) });
          return;
        }
        sendJson(res, 200, { ok: false, code: errorCode(error), error: errorMessage(error) });
      }
    },
  }), 'md-editor: git last route');

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_HISTORY,
    handler: async (req, res) => {
      if (rejectUnauthorized(req, res)) return;
      if (req.method !== 'GET') { sendJson(res, 405, { ok: false, error: 'GET required' }); return; }
      const url = new URL(String(req.url ?? '/'), 'http://localhost');
      const sessionId = url.searchParams.get('sessionId') ?? '';
      const path = url.searchParams.get('path') ?? '';
      const id = url.searchParams.get('id');
      try {
        // Resolve through the session workspace so relative paths work, but do
        // not require the file to still exist — history outlives deletion.
        if (typeof sessionId !== 'string' || sessionId.length === 0
          || typeof path !== 'string' || path.length === 0 || path.includes('\0')) {
          sendJson(res, 400, { ok: false, code: 'bad-request', error: 'sessionId and path are required strings' });
          return;
        }
        const { cwd } = await workspaceContextOf(sessionId);
        const target = await ctx.fs.resolve(path, { cwd });
        const absolutePath = ctx.fs.processPath(target);
        if (id !== null && id !== '') {
          const revision = getRevision(absolutePath, id);
          if (revision === undefined) { sendJson(res, 200, { ok: false, code: 'not-found', error: 'no such revision' }); return; }
          sendJson(res, 200, { ok: true, revision });
          return;
        }
        const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit')) || 50));
        sendJson(res, 200, { ok: true, path: absolutePath, revisions: listRevisions(absolutePath, limit) });
      } catch (error) {
        sendJson(res, 200, { ok: false, code: errorCode(error), error: errorMessage(error) });
      }
    },
  }), 'md-editor: history route');

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_RESTORE,
    handler: async (req, res) => {
      if (rejectUnauthorized(req, res)) return;
      if (req.method !== 'POST') { sendJson(res, 405, { ok: false, error: 'POST required' }); return; }
      if (!String(req.headers['content-type'] || '').startsWith('application/json')) {
        sendJson(res, 415, { ok: false, error: 'application/json required' });
        return;
      }
      let request;
      try { request = await readBody(req); }
      catch (error) { sendJson(res, 400, { ok: false, code: 'bad-request', error: errorMessage(error) }); return; }
      const { sessionId, path, id } = request ?? {};
      try {
        const located = await locateEditable(sessionId, path);
        if (located.failure) { sendJson(res, located.failure.status, { ok: false, ...located.failure }); return; }
        const { target } = located;
        const targetPath = ctx.fs.processPath(target);
        const writeCtx = await writeContextFor(sessionId, targetPath);
        if (writeCtx.denied) {
          sendJson(res, 200, {
            ok: false,
            code: 'sandbox-denied',
            error: sandboxDeniedMessage(writeCtx.policy, targetPath),
          });
          return;
        }
        const policy = writeCtx.policy;
        const absolutePath = ctx.fs.processPath(target);
        const revision = getRevision(absolutePath, id);
        if (revision === undefined) { sendJson(res, 200, { ok: false, code: 'not-found', error: 'no such revision' }); return; }
        // Restore is a user-confirmed overwrite of the current disk state; the
        // current content is recorded as the before-side so nothing is lost.
        const bytes = await ctx.fs.readBytes(target, undefined, MAX_EDIT_BYTES);
        const bom = bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF;
        let raw;
        try { raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
        catch { raw = ''; }
        const style = detectLineEndings(raw);
        const outgoing = (bom ? '\uFEFF' : '') + restoreLineEndings(revision.after, style);
        const outcome = await ctx.fs.writeText(target, outgoing, undefined, undefined, policy);
        ctx.emit('fs/observed', target, { kind: 'present', version: outcome.version }, undefined);
        const revisionId = recordRevision({
          absolutePath,
          sessionId,
          before: raw.replaceAll('\r\n', '\n'),
          after: revision.after,
          source: `restore:${id}`,
        });
        sendJson(res, 200, { ok: true, version: outcome.version, revisionId, restoredFrom: id });
      } catch (error) {
        sendJson(res, 200, { ok: false, code: errorCode(error), error: errorMessage(error) });
      }
    },
  }), 'md-editor: restore route');

  // ---- Agent tool: md_edit_history -------------------------------------
  // One operation, two callers: the browser panel uses the HTTP routes above,
  // the agent uses this tool over the same store. `tools` is a declared
  // injection, so ctx.tools is live here.
  {
    const toolCtx = ctx;
    const cwdOfExec = (exec) => String(exec?.agent?.session?.header?.cwd ?? process.cwd());

    toolCtx.tools.register({
      name: 'md_edit_history',
      description:
        '查看用户通过右侧 Markdown 编辑器手动保存的编辑历史（每次保存的精确 diff 与前后快照）。' +
        '用户说「看我刚才改了什么」「分析我的修改」时：不知道哪个文件就先 action=files；' +
        '知道文件就 action=changes（不带 since 取最近活动；带 since=上次看过的修订 id 只取其后新改动，' +
        '返回合并 diff 与 nextSince 游标，下次带上它即可增量跟踪）。' +
        '单条修订用 action=diff（缺省最近一次）；完整前后文用 action=show；逐条列表用 action=list。' +
        '只覆盖经编辑器保存的修改；AI 自己用 write/edit 做的修改不在此列。',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['action'],
        properties: {
          action: {
            type: 'string',
            enum: ['files', 'list', 'changes', 'diff', 'show'],
            description:
              'files=列出有编辑历史的文件（不知道路径时先用它）；changes=某文件自 since 之后的新改动（合并成一个 diff，推荐的分析入口）；' +
              'list=修订列表（含每次 +/- 行数）；diff=单条修订的统一 diff；show=单条修订的完整前后文本。',
          },
          file_path: {
            type: 'string',
            description: 'list/changes/diff/show 必填：目标文件路径，按会话工作目录解析。',
          },
          revision_id: {
            type: 'string',
            description: 'diff/show 的修订 id，来自 list/changes 结果；diff 省略时取最近一次。',
          },
          since: {
            type: 'string',
            description: 'changes 的游标：上次返回的 nextSince（或任一修订 id），只取其后新改动；省略取最近活动。',
          },
          limit: {
            type: 'number',
            description: 'files/list/changes 最多返回条数，默认 20，上限 200。',
          },
        },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          required: ['action', 'ok'],
          properties: {
            action: { type: 'string' },
            ok: { type: 'boolean' },
            error: { type: 'string' },
            files: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['path', 'revisions', 'lastAt'],
                properties: {
                  path: { type: 'string' },
                  revisions: { type: 'integer' },
                  lastAt: { type: 'string' },
                  lastId: { type: 'string' },
                },
              },
            },
            path: { type: 'string' },
            revisions: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['id', 'at', 'added', 'removed', 'source'],
                properties: {
                  id: { type: 'string' },
                  at: { type: 'string' },
                  added: { type: 'integer' },
                  removed: { type: 'integer' },
                  source: { type: 'string' },
                },
              },
            },
            revision: {
              type: 'object',
              additionalProperties: false,
              required: ['id', 'at', 'diff'],
              properties: {
                id: { type: 'string' },
                at: { type: 'string' },
                added: { type: 'integer' },
                removed: { type: 'integer' },
                source: { type: 'string' },
                diff: { type: 'string' },
                before: { type: 'string' },
                after: { type: 'string' },
              },
            },
            changes: {
              type: 'object',
              additionalProperties: false,
              required: ['count', 'diff', 'nextSince', 'knownCursor'],
              properties: {
                count: { type: 'integer' },
                added: { type: 'integer' },
                removed: { type: 'integer' },
                diff: { type: 'string' },
                nextSince: { type: 'string' },
                knownCursor: { type: 'boolean' },
                revisions: {
                  type: 'array',
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    required: ['id', 'at', 'added', 'removed', 'source'],
                    properties: {
                      id: { type: 'string' },
                      at: { type: 'string' },
                      added: { type: 'integer' },
                      removed: { type: 'integer' },
                      source: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
        render: (_args, value) => {
          if (value.ok !== true) return [{ type: 'text', text: `md_edit_history: ${value.error ?? 'failed'}` }];
          if (value.action === 'files') {
            const rows = (value.files ?? []).map(f => `${f.path}  (${f.revisions} revisions, last ${f.lastAt}, lastId ${f.lastId})`);
            return [{ type: 'text', text: rows.length > 0 ? rows.join('\n') : 'no tracked edit history yet' }];
          }
          if (value.action === 'list') {
            const rows = (value.revisions ?? []).map(r => `${r.id}  ${r.at}  +${r.added}/-${r.removed}  ${r.source}`);
            return [{ type: 'text', text: rows.length > 0 ? `${value.path}\n${rows.join('\n')}` : `${value.path}: no revisions` }];
          }
          if (value.action === 'changes') {
            const c = value.changes;
            if (c === undefined) return [{ type: 'text', text: 'no changes payload' }];
            if (c.count === 0) {
              return [{ type: 'text', text: `${value.path}: no new edits since ${_args?.since ?? '(start)'}; nextSince=${c.nextSince}` }];
            }
            const note = c.knownCursor === false ? ' (cursor unknown/pruned — showing recent activity)' : '';
            const rows = (c.revisions ?? []).map(r => `${r.id}  ${r.at}  +${r.added}/-${r.removed}  ${r.source}`);
            return [{ type: 'text', text:
              `${value.path}: ${c.count} new save(s), +${c.added}/-${c.removed}${note}\n${rows.join('\n')}\n` +
              `--- combined diff ---\n${c.diff || '(no textual change)'}\nnextSince=${c.nextSince}` }];
          }
          const rev = value.revision;
          if (rev === undefined) return [{ type: 'text', text: 'no revision' }];
          const header = `${value.path}  ${rev.id}  ${rev.at}  +${rev.added}/-${rev.removed}  ${rev.source}`;
          if (value.action === 'diff') return [{ type: 'text', text: `${header}\n${rev.diff || '(no textual change)'}` }];
          return [{ type: 'text', text: `${header}\n--- BEFORE ---\n${rev.before}\n--- AFTER ---\n${rev.after}` }];
        },
      },
      isConcurrencySafe: () => true,
      async execute(args, exec) {
        const action = args?.action;
        const limit = Math.min(200, Math.max(1, Number(args?.limit) || 20));
        if (action === 'files') {
          return { action, ok: true, files: listTrackedFiles(limit) };
        }
        const filePath = args?.file_path;
        if (typeof filePath !== 'string' || filePath.length === 0) {
          return { action, ok: false, error: 'file_path is required for list/diff/show' };
        }
        const target = await toolCtx.fs.resolve(filePath, { cwd: cwdOfExec(exec), signal: exec.signal });
        const absolutePath = toolCtx.fs.processPath(target);
        if (action === 'list') {
          const revisions = listRevisions(absolutePath, limit).map(r => ({
            id: r.id, at: r.at, added: r.added, removed: r.removed, source: r.source,
          }));
          return { action, ok: true, path: absolutePath, revisions };
        }
        if (action === 'changes') {
          const { rows, knownCursor } = revisionsSince(absolutePath, args?.since, limit);
          const latest = listRevisions(absolutePath, 1)[0];
          const nextSince = rows.length > 0 ? rows[rows.length - 1].id : (latest?.id ?? '');
          if (rows.length === 0) {
            return { action, ok: true, path: absolutePath, changes: {
              count: 0, added: 0, removed: 0, diff: '', nextSince, knownCursor, revisions: [],
            } };
          }
          const ids = rows.map(r => r.id);
          const diff = combinedDiff(absolutePath, ids);
          const added = rows.reduce((sum, r) => sum + (r.added ?? 0), 0);
          const removed = rows.reduce((sum, r) => sum + (r.removed ?? 0), 0);
          return { action, ok: true, path: absolutePath, changes: {
            count: rows.length, added, removed, diff, nextSince, knownCursor,
            revisions: rows.map(r => ({ id: r.id, at: r.at, added: r.added, removed: r.removed, source: r.source })),
          } };
        }
        let id = args?.revision_id;
        if ((id === undefined || id === '') && action === 'diff') {
          const latest = listRevisions(absolutePath, 1)[0];
          id = latest?.id;
        }
        if (typeof id !== 'string' || id.length === 0) {
          return { action, ok: false, error: 'revision_id is required (use action=list first)' };
        }
        const revision = getRevision(absolutePath, id);
        if (revision === undefined) {
          return { action, ok: false, error: `no revision "${id}" for ${absolutePath}` };
        }
        const base = {
          id: revision.id, at: revision.at, added: revision.added, removed: revision.removed,
          source: revision.source, diff: revision.diff,
        };
        if (action === 'diff') return { action, ok: true, path: absolutePath, revision: base };
        if (action === 'show') return { action, ok: true, path: absolutePath, revision: { ...base, before: revision.before, after: revision.after } };
        return { action, ok: false, error: `unknown action "${action}"` };
      },
    });

    if (toolCtx.get('systemPrompt') !== undefined) {
      toolCtx.systemPrompt.section({
        name: 'tool:md-edit-history',
        order: toolCtx.systemPrompt.getSectionOrder('TOOL_EDIT') + 10,
        text: ({ scope }) => toolCtx.tools.get('md_edit_history', scope) === undefined
          ? ''
          : 'The user edits Markdown files by hand in the right-sidebar editor; every manual save is recorded with an exact diff. '
            + 'When the user refers to their own edits ("我刚才改了…", "分析我的修改"), call md_edit_history instead of asking them to describe the changes or guessing from the current file. '
            + 'Preferred route: action=files when the file is unknown, then action=changes on that file — it returns one combined diff plus a nextSince cursor; '
            + 'remember nextSince and pass it as since on later calls to see only new edits. '
            + 'After analyzing the user\'s changes, do not overwrite their edits blindly: read the current file before any write/edit of your own.',
      });
    }
  }
}