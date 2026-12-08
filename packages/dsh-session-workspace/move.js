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
  copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, statSync, writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { decodeAllFrames, decodeFrames, encodeFrame, firstFramePlaintext } from './zstd.js';

/** A healthy header frame decompresses to one short line; this bounds "short". */
export const FIRST_FRAME_MAX_BYTES = 1024;
/** Plaintext per re-encoded frame when splitting a single-frame log. */
const REPAIR_CHUNK_BYTES = 128 * 1024;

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
 * Compare two filesystem paths, tolerating Windows case, separator spelling and
 * 8.3-vs-long forms (a temp root can be spelled either way). Real paths win when
 * both exist; otherwise fall back to a normalised string comparison.
 */
export function sameFsPath(left, right) {
  const norm = (value) => String(value).replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase();
  if (norm(left) === norm(right)) return true;
  try {
    return norm(realpathSync(left)) === norm(realpathSync(right));
  } catch {
    return false;
  }
}

/**
 * The project directory name DSH uses for a cwd — ported verbatim from
 * `dsh-session-persistence-jsonl/src/format.ts#projectKey` (MIT, © DeepSeek).
 *
 * This matters: the persistence reader derives the expected artifact path from
 * `header.cwd` and rejects the log as corrupt when the file is filed under a
 * different project directory. A move therefore has to relocate the session
 * directory as well as rewrite the header.
 * @param {string} cwd - the session's project directory.
 * @returns {string} the `--<slug>--` directory name.
 */
export function projectKey(cwd) {
  if (cwd.length === 0) throw new Error('cannot encode an empty project path');
  let readable = '';
  let separatorRun = false;
  for (let i = 0; i < cwd.length; i++) {
    const code = cwd.charCodeAt(i);
    const ch = String.fromCharCode(code);
    if (ch === '/' || ch === '\\' || ch === ':') {
      if (!separatorRun) readable += '-';
      separatorRun = true;
    } else if (ch !== '~' && /^[A-Za-z0-9._-]$/.test(ch)) {
      readable += ch;
      separatorRun = false;
    } else {
      readable += '~' + code.toString(16).toUpperCase().padStart(4, '0');
      separatorRun = false;
    }
  }
  const slug = readable.replace(/^-+/, '') || 'root';
  return `--${slug.slice(0, 251)}--`;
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
  // Pre-flight: a log collapsed into one frame is invisible to DSH, so moving
  // it would only relocate something unreadable. Repair happens before the
  // rewrite when the caller applies.
  const logHealth = diagnoseLog(artifact);
  const current = header.cwd === undefined ? undefined : canonicalDir(header.cwd);
  // A move has two halves that DSH cross-checks: the header cwd, and the
  // session directory being filed under that cwd's project directory. A half
  // move is invisible at best and "corrupt log" at worst, so both must hold
  // before this counts as done.
  const targetBucket = join(sessionsRoot(), projectKey(target));
  // `artifact.dir` is the session's own directory; its PARENT is the project
  // directory that must match the header cwd.
  const dirInPlace = sameFsPath(dirname(artifact.dir), targetBucket);

  if (current === target && dirInPlace && logHealth.readable) {
    return { ok: true, noop: true, artifact, header, from: header.cwd, to: target, text, tornStart, logHealth };
  }
  return {
    ok: true,
    noop: false,
    relocateOnly: current === target && !dirInPlace,
    needsRepair: logHealth.readable !== true,
    logHealth,
    artifact,
    header,
    from: header.cwd,
    to: target,
    text,
    tornStart,
    targetBucket,
    // The rename is only safe when nothing else claims the destination.
    targetOccupied: existsSync(join(targetBucket, sessionId)),
  };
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

  // 0. Repair a collapsed log first: the move below assumes a healthy header
  //    frame, and repairing is content-preserving.
  let repair;
  if (plan.needsRepair === true) {
    repair = await repairLog(plan.artifact);
    if (repair.ok !== true) {
      throw new Error(`refusing to move an unreadable log: repair failed (${repair.problem ?? 'unknown'})`);
    }
  }

  const { artifact, header, to } = plan;
  const nextHeader = { ...header, cwd: to };
  const bytes = readFileSync(artifact.file);

  // 1. Back up the original artifact verbatim.
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  let backup = `${artifact.file}.bak-${stamp}`;
  copyFileSync(artifact.file, backup);

  // 2. Re-encode ONLY the header frame; every later frame is copied through
  //    untouched. The container's first frame must be exactly one header line —
  //    merging the log into one frame makes DSH reject it as corrupt, which
  //    silently removes the session from the sidebar.
  let encoded;
  if (artifact.compressed) {
    const { plaintexts, slices } = await decodeFrames(bytes);
    const firstFrame = plaintexts[0].toString('utf8');
    const firstFrameIsHeaderLine = firstFrame.indexOf('\n') === firstFrame.length - 1 && firstFrame.length > 1;
    if (!firstFrameIsHeaderLine) {
      throw new Error(
        'refusing to rewrite: the first frame is not exactly one header line, '
        + 'so this artifact is already unreadable to DSH (restore a backup first)',
      );
    }
    const headerFrame = encodeFrame(JSON.stringify(nextHeader) + '\n');
    encoded = Buffer.concat([headerFrame, ...slices.slice(1)]);
  } else {
    const text = bytes.toString('utf8');
    const newline = text.indexOf('\n');
    const body = newline === -1 ? '' : text.slice(newline + 1);
    encoded = Buffer.from(JSON.stringify(nextHeader) + '\n' + body, 'utf8');
  }

  // 3. Replace the artifact atomically (temp file + rename in the same dir).
  const staging = join(dirname(artifact.file), `.move-${process.pid}-${Date.now()}.tmp`);
  writeFileSync(staging, encoded);
  renameSync(staging, artifact.file);

  // 4. Relocate the session directory into the project directory the new cwd
  //    maps to. The reader derives the expected path from header.cwd and calls
  //    a mismatch corruption, so this half is not optional.
  const sessionDir = artifact.dir;
  const targetBucket = join(sessionsRoot(), projectKey(to));
  const targetDir = join(targetBucket, header.id);
  let relocatedTo;
  if (!sameFsPath(dirname(sessionDir), targetBucket)) {
    if (existsSync(targetDir)) {
      throw new Error(`refusing to relocate: ${targetDir} already exists (another session with this id?)`);
    }
    mkdirSync(targetBucket, { recursive: true });
    renameSync(sessionDir, targetDir);
    relocatedTo = targetDir;
    // The backup travelled with the directory; report where it actually is.
    backup = join(targetDir, basename(backup));
  }

  // 5. Drop the projection cache: it may still hold the old cwd projection, and
  //    DSH rebuilds it from the header on next open.
  const cache = join(projectionsDir(), `${header.id}.json`);
  let cacheDropped = false;
  if (existsSync(cache)) {
    renameSync(cache, `${cache}.bak-${stamp}`);
    cacheDropped = true;
  }

  // 6. Verify from wherever the artifact now lives, against the same invariants
  //    DSH enforces: readable frames, a single-line first frame, new cwd, and a
  //    project directory that matches that cwd.
  const moved = findSessionArtifact(header.id);
  if (moved === undefined) throw new Error('relocation lost the artifact; restore the backup');
  const reread = await readArtifactText(moved);
  const verified = parseHeader(reread.text).header;
  const structure = moved.compressed ? await assertFrameShape(moved.file) : { ok: true, frames: 0 };
  const dirMatches = sameFsPath(dirname(moved.dir), join(sessionsRoot(), projectKey(verified.cwd ?? to)));
  const ok = verified.cwd === to && structure.ok && dirMatches;
  return {
    ok,
    noop: false,
    sessionId: header.id,
    from: header.cwd,
    to,
    backup,
    cacheDropped,
    verifiedCwd: verified.cwd,
    relocatedTo,
    repaired: repair === undefined ? undefined : {
      framesBefore: repair.framesBefore,
      framesAfter: repair.framesAfter,
      backup: repair.backup,
    },
    frames: structure.frames,
    frameShapeOk: structure.ok,
    dirMatches,
    artifactBytes: encoded.length,
    tornTailDiscarded: plan.tornStart !== undefined,
  };
}

/**
 * Health-check one session log against DSH's reader invariants, cheaply.
 *
 * The failure this catches is the "session vanished from the sidebar" case: the
 * whole log got compressed into a single frame, so the first frame is not one
 * header line. DSH then throws inside `readFirstZstdLine`, `listArtifacts`
 * skips the session without a word, and the workspace filter hides it.
 *
 * @param {{file:string, compressed:boolean}} artifact
 * @returns {{readable:boolean, frameCount:number, firstFrameBytes:number, singleFrame:boolean, problem?:string}}
 */
export function diagnoseLog(artifact) {
  if (artifact.compressed !== true) {
    return { readable: true, frameCount: 1, firstFrameBytes: 0, singleFrame: false };
  }
  let probe;
  try {
    probe = firstFramePlaintext(readFileSync(artifact.file));
  } catch (error) {
    return {
      readable: false,
      frameCount: 0,
      firstFrameBytes: 0,
      singleFrame: false,
      problem: `cannot read the log at all: ${String(error?.message ?? error)}`,
    };
  }
  const firstLineOnly = probe.plaintext.length > 1
    && probe.plaintext.indexOf(0x0A) === probe.plaintext.length - 1;
  if (firstLineOnly) {
    return {
      readable: true,
      frameCount: probe.frameCount,
      firstFrameBytes: probe.bytes,
      singleFrame: probe.frameCount === 1 && probe.bytes > FIRST_FRAME_MAX_BYTES,
    };
  }
  return {
    readable: false,
    frameCount: probe.frameCount,
    firstFrameBytes: probe.bytes,
    singleFrame: probe.frameCount === 1,
    problem: probe.frameCount === 1
      ? `the whole log is one ${Math.round(probe.bytes / 1024)} KB frame; DSH requires the first frame to be exactly one header line`
      : `the first frame holds ${probe.bytes} bytes instead of exactly one header line`,
  };
}

/**
 * Repair a log whose frames were collapsed: split it back into one header frame
 * plus record-aligned frames. Content is preserved byte for byte — only the
 * framing changes — and the original is backed up first.
 * @param {{file:string, compressed:boolean}} artifact
 * @returns {Promise<object>} what changed and the post-write verification.
 */
export async function repairLog(artifact) {
  if (artifact.compressed !== true) {
    throw new Error('repair only applies to compressed session logs');
  }
  const bytes = readFileSync(artifact.file);
  const { plaintexts } = await decodeFrames(bytes);
  const whole = Buffer.concat(plaintexts);
  const newline = whole.indexOf(0x0A);
  if (newline < 1) throw new Error('refusing to repair: the log has no header line');
  const headerLine = whole.subarray(0, newline + 1);
  parseHeader(headerLine.toString('utf8'));

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = `${artifact.file}.bak-${stamp}`;
  copyFileSync(artifact.file, backup);

  const frames = [encodeFrame(headerLine)];
  const body = whole.subarray(newline + 1);
  let offset = 0;
  while (offset < body.length) {
    let end = Math.min(body.length, offset + REPAIR_CHUNK_BYTES);
    // Never split inside a JSONL record: extend to the next newline.
    while (end < body.length && body[end - 1] !== 0x0A) end += 1;
    frames.push(encodeFrame(body.subarray(offset, end)));
    offset = end;
  }
  const encoded = Buffer.concat(frames);
  const staging = join(dirname(artifact.file), `.repair-${process.pid}-${Date.now()}.tmp`);
  writeFileSync(staging, encoded);
  renameSync(staging, artifact.file);

  // Verify: same plaintext, healthy framing.
  const after = await decodeFrames(readFileSync(artifact.file));
  const afterText = Buffer.concat(after.plaintexts);
  const sameContent = afterText.equals(whole);
  const shape = await assertFrameShape(artifact.file);
  return {
    ok: sameContent && shape.ok,
    backup,
    framesBefore: plaintexts.length,
    framesAfter: after.plaintexts.length,
    bytesBefore: bytes.length,
    bytesAfter: encoded.length,
    contentUnchanged: sameContent,
    frameShapeOk: shape.ok,
    problem: shape.problem,
  };
}

/**
 * Check the container against DSH's reader invariants.
 * @param {string} file - artifact path.
 * @returns {Promise<{ok:boolean, frames:number, problem?:string}>}
 */
export async function assertFrameShape(file) {
  try {
    const { plaintexts } = await decodeFrames(readFileSync(file));
    const first = plaintexts[0].toString('utf8');
    if (first.indexOf('\n') !== first.length - 1 || first.length <= 1) {
      return { ok: false, frames: plaintexts.length, problem: 'first frame is not exactly one header line' };
    }
    for (const [index, chunk] of plaintexts.entries()) {
      const text = chunk.toString('utf8');
      if (text.length > 0 && !text.endsWith('\n')) {
        return { ok: false, frames: plaintexts.length, problem: `frame ${index} does not end on a record boundary` };
      }
    }
    return { ok: true, frames: plaintexts.length };
  } catch (error) {
    return { ok: false, frames: 0, problem: String(error?.message ?? error) };
  }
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

/**
 * Diagnose every session log on disk. Read-only and cheap: each file only has
 * its frame structure walked, and frame 0 decompressed for the header probe.
 * @returns {{scanned:number, damaged:{id:string, dir:string, problem:string, bytes:number}[]}}
 */
export function scanAllLogs() {
  const root = sessionsRoot();
  const damaged = [];
  let scanned = 0;
  if (!existsSync(root)) return { scanned, damaged };
  for (const bucket of readdirSync(root)) {
    const bucketDir = join(root, bucket);
    let ids;
    try { ids = readdirSync(bucketDir); } catch { continue; }
    for (const id of ids) {
      const artifact = findSessionArtifact(id);
      if (artifact === undefined) continue;
      scanned += 1;
      const health = diagnoseLog(artifact);
      if (health.readable !== true) {
        damaged.push({
          id,
          dir: artifact.dir,
          problem: health.problem ?? 'unreadable',
          bytes: health.firstFrameBytes,
        });
      }
    }
  }
  return { scanned, damaged };
}
