/**
 * Move a DSH session into another workspace.
 *
 * DSH ties a session to a workspace through the `cwd` recorded in its STORED
 * HEADER, not through a movable registry entry: the workspace registry indexes
 * `sessionPaths` from those headers at startup, and `Workspace.sessionIds`
 * filters out any id whose header cwd no longer matches the workspace path.
 * `insertSessionBefore` only reorders inside one workspace; there is no
 * first-class move.
 *
 * So the operation is: rewrite the header's `cwd`, re-encode the artifact, drop
 * the session's projection cache, and let DSH re-index on next start. The
 * original file is backed up first, and every step is verified.
 */
import {
  existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, statSync, writeFileSync, copyFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { decodeAllFrames, encodeFrame } from './zstd.js';

const HEADER_TYPE = 'session';

function dshHome() {
  return process.env.DSH_HOME ?? join(homedir(), '.dsh');
}

function sessionsRoot() {
  return join(dshHome(), 'sessions');
}

function projectionsDir() {
  return join(dshHome(), 'storages', 'session_projcache', 'sessions');
}

/** Snapshot format tag used in the artifact name. */
function artifactName(compression) {
  return compression ? 'session.v4.jsonl.zstd' : 'session.v4.jsonl';
}

/**
 * Find one session's artifact on disk.
 * @param {string} sessionId - exact session id.
 * @returns {{ dir: string, file: string, compressed: boolean } | undefined}
 */
export function findSessionArtifact(sessionId) {
  const root = sessionsRoot();
  if (!existsSync(root)) return undefined;
  for (const bucket of readdirSync(root)) {
    const dir = join(root, bucket, sessionId);
    if (!existsSync(dir)) continue;
    for (const compressed of [true, false]) {
      const file = join(dir, artifactName(compressed));
      if (existsSync(file)) return { dir, file, compressed };
    }
  }
  return undefined;
}

/**
 * Read the artifact's plaintext. A compressed artifact is a concatenated frame
 * stream, so the whole file has to be decoded frame by frame.
 * @param {{ file: string, compressed: boolean }} artifact
 * @returns {Promise<{ text: string, tornStart?: number }>}
 */
export async function readArtifactText(artifact) {
  const bytes = readFileSync(artifact.file);
  if (!artifact.compressed) return { text: bytes.toString('utf8') };
  const decoded = await decodeAllFrames(bytes);
  return { text: decoded.text.toString('utf8'), tornStart: decoded.tornStart };
}

/** Parse the first JSONL record (the session header). */
export function parseHeader(text) {
  const newline = text.indexOf('\n');
  const first = newline === -1 ? text : text.slice(0, newline);
  const header = JSON.parse(first);
  if (header?.type !== HEADER_TYPE) {
    throw new Error(`first record is "${String(header?.type)}", not a session header`);
  }
  return { header, newline };
}

/** Canonical form of an existing directory, or undefined when it is not one. */
export function canonicalDir(path) {
  try {
    const real = realpathSync(path);
    return statSync(real).isDirectory() ? real : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Inspect a planned move without writing anything.
 * @param {object} request - { sessionId, targetDir }.
 * @returns {Promise<object>} the plan, including every reason it cannot run.
 */
export async function planMove({ sessionId, targetDir }) {
  const problems = [];
  if (typeof sessionId !== 'string' || sessionId.length === 0) problems.push('sessionId is required');
  if (typeof targetDir !== 'string' || targetDir.length === 0) problems.push('targetDir is required');
  if (problems.length > 0) return { ok: false, problems };

  const artifact = findSessionArtifact(sessionId);
  if (artifact === undefined) return { ok: false, problems: [`no session artifact for "${sessionId}" under ${sessionsRoot()}`] };

  const target = canonicalDir(targetDir);
  if (target === undefined) return { ok: false, problems: [`targetDir "${targetDir}" is not an existing directory`] };

  const { text, tornStart } = await readArtifactText(artifact);
  const { header } = parseHeader(text);
  const current = header.cwd === undefined ? undefined : canonicalDir(header.cwd);

  if (current === target) {
    return { ok: true, noop: true, artifact, header, from: header.cwd, to: target, text, tornStart };
  }
  return {
    ok: true,
    noop: false,
    artifact,
    header,
    from: header.cwd,
    to: target,
    text,
    tornStart,
    // The rename target A → B is only safe when nothing else claims B.
    targetOccupied: existsSync(join(sessionsRoot(), pathBucketOf(target), sessionId)),
  };
}

/** Bucket directory a workspace path maps to under `sessions/`. */
function pathBucketOf(path) {
  // Mirrors DSH's readable bucket naming closely enough for a collision probe;
  // the authoritative check is the header rewrite followed by a restart.
  return `--${String(path).replace(/[^A-Za-z0-9]/g, '-').slice(0, 32)}--`;
}

/**
 * Execute one move: back up, rewrite the header, drop the projection cache,
 * then verify by reading the rewritten artifact back.
 * @param {object} plan - a successful `planMove` result.
 * @returns {Promise<object>} what was done and the verification outcome.
 */
export async function applyMove(plan) {
  if (plan.ok !== true) throw new Error(`refusing an invalid plan: ${(plan.problems ?? []).join('; ')}`);
  if (plan.noop === true) return { ok: true, noop: true, message: 'session already lives in that workspace' };

  const { artifact, header, to, text } = plan;
  const newline = text.indexOf('\n');
  const body = newline === -1 ? '' : text.slice(newline + 1);
  const nextHeader = { ...header, cwd: to };
  const nextText = JSON.stringify(nextHeader) + (body === '' ? '\n' : '\n' + body);

  // 1. Back up the original artifact verbatim.
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = `${artifact.file}.bak-${stamp}`;
  copyFileSync(artifact.file, backup);

  // 2. Replace the artifact atomically (temp file + rename in the same dir).
  const staging = join(dirname(artifact.file), `.move-${process.pid}-${Date.now()}.tmp`);
  const encoded = artifact.compressed ? encodeFrame(nextText) : Buffer.from(nextText, 'utf8');
  writeFileSync(staging, encoded);
  renameSync(staging, artifact.file);

  // 3. Drop the projection cache: it may still hold the old cwd projection, and
  //    DSH rebuilds it from the header on next open.
  const cache = join(projectionsDir(), `${header.id}.json`);
  let cacheDropped = false;
  if (existsSync(cache)) {
    renameSync(cache, `${cache}.bak-${stamp}`);
    cacheDropped = true;
  }

  // 4. Verify: read the artifact back and confirm the header carries the new cwd.
  const reread = await readArtifactText(artifact);
  const verified = parseHeader(reread.text).header;
  const ok = verified.cwd === to;
  return {
    ok,
    noop: false,
    sessionId: header.id,
    from: header.cwd,
    to,
    backup,
    cacheDropped,
    verifiedCwd: verified.cwd,
    artifactBytes: encoded.length,
    tornTailDiscarded: plan.tornStart !== undefined,
  };
}

/** Every session that currently resolves to one workspace path. */
export async function listSessionsAt(targetDir) {
  const target = canonicalDir(targetDir);
  if (target === undefined) return [];
  const root = sessionsRoot();
  if (!existsSync(root)) return [];
  const found = [];
  for (const bucket of readdirSync(root)) {
    const bucketDir = join(root, bucket);
    let ids;
    try { ids = readdirSync(bucketDir); } catch { continue; }
    for (const id of ids) {
      const artifact = findSessionArtifact(id);
      if (artifact === undefined) continue;
      try {
        const { text } = await readArtifactText(artifact);
        const { header } = parseHeader(text);
        if (header.cwd === undefined) continue;
        if (canonicalDir(header.cwd) === target) {
          found.push({ id: header.id, cwd: header.cwd, createdAt: header.createdAt });
        }
      } catch { /* skip unreadable artifacts */ }
    }
  }
  return found;
}
