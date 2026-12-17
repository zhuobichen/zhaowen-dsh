/**
 * dsh-session-merge · moving events out of two session logs into one
 *
 * A DSH session artifact is `header` + `events` and nothing else. The reader
 * enforces:
 *   - frame 0 decompresses to EXACTLY one header line
 *   - every later frame ends on a record boundary (newline)
 *   - event seqs start at 0 and increase by 1
 *
 * Merging therefore is: read both, concatenate event lists, renumber seq from 0,
 * shift the per-session turn/step counters so B's turns continue after A's,
 * write a fresh artifact with a fresh id. Source artifacts are never modified.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { decodeFrames, encodeFrame } from './zstd.js';

/** Largest per-session counter present in a list. */
function maxCounters(events) {
  let turns = 0;
  let steps = 0;
  for (const event of events) {
    const data = event?.data;
    if (data === null || typeof data !== 'object') continue;
    if (typeof data.turn === 'number' && data.turn > turns) turns = data.turn;
    if (typeof data.step === 'number' && data.step > steps) steps = data.step;
  }
  return { turns, steps };
}

/**
 * Decode one artifact into its header and event list.
 * @param {{file:string, compressed:boolean}} artifact
 * @returns {Promise<{header:object, events:object[]}>}
 */
export async function readSessionArtifact(artifact) {
  const bytes = readFileSync(artifact.file);
  if (!artifact.compressed) {
    const lines = bytes.toString('utf8').split('\n').filter((line) => line.length > 0);
    if (lines.length === 0) throw new Error('empty session log');
    const header = JSON.parse(lines[0]);
    if (header?.type !== 'session') throw new Error('first record is not a session header');
    return { header, events: lines.slice(1).map((line) => JSON.parse(line)) };
  }
  const { plaintexts } = await decodeFrames(bytes);
  if (plaintexts.length === 0) throw new Error('empty session log');
  const first = plaintexts[0].toString('utf8');
  if (first.length < 2 || first.indexOf('\n') !== first.length - 1) {
    throw new Error('corrupt session log: first frame is not exactly one header line');
  }
  const header = JSON.parse(first.slice(0, -1));
  if (header?.type !== 'session') throw new Error('first record is not a session header');
  const events = [];
  for (const chunk of plaintexts.slice(1)) {
    for (const line of chunk.toString('utf8').split('\n')) {
      if (line.length > 0) events.push(JSON.parse(line));
    }
  }
  return { header, events };
}

/**
 * Build the merged event list.
 *
 * Rules, in the order they matter:
 *   1. every event gets `seq = position in the output` (0, 1, 2, …)
 *   2. `data.turn` / `data.step` are shifted for the second stream so its
 *      numbering continues after the first stream's last turn
 *   3. `session/end-seed` markers are dropped — they mean "this is where a
 *      seed was cut", which is meaningless inside a concatenated transcript
 *   4. `sourceEventSeqs` (offsets into the OLD log) are dropped for the same
 *      reason; keeping them would point at the wrong events after renumbering
 *   5. one `session/title` is appended so the merged session has a name
 *
 * @param {{header:object, events:object[]}} left
 * @param {{header:object, events:object[]}} right
 * @param {{title:string, time:number}} options
 * @returns {object[]}
 */
export function buildMergedEvents(left, right, { title, time }) {
  const out = [];
  const take = (events, shift) => {
    for (const event of events) {
      if (event.type === 'session/end-seed') continue;
      const next = { ...event, seq: out.length };
      const data = next.data;
      if (data !== null && typeof data === 'object') {
        next.data = { ...data };
        if (typeof data.turn === 'number') next.data.turn = data.turn + shift.turns;
        if (typeof data.step === 'number') next.data.step = data.step + shift.steps;
      }
      if (Object.prototype.hasOwnProperty.call(next, 'sourceEventSeqs')) delete next.sourceEventSeqs;
      if (Object.prototype.hasOwnProperty.call(next, 'seq')) next.seq = out.length;
      out.push(next);
    }
  };

  take(left.events, { turns: 0, steps: 0 });
  const leftCounts = maxCounters(left.events);
  take(right.events, { turns: leftCounts.turns, steps: 0 });

  out.push({
    type: 'session/title',
    seq: out.length,
    time,
    data: { title, messageSeqs: [], source: { kind: 'user' } },
  });
  return out;
}

/**
 * Write a merged artifact. Frame 0 is the header line; later frames are batches
 * of 500 events, which keeps the reader's per-frame checks satisfied.
 *
 * @param {object} options
 * @returns {{id:string, dir:string, file:string, bytes:number}}
 */
export function writeMergedSession({ id, header, events, artifactDir }) {
  const dir = join(artifactDir, id);
  if (existsSync(dir)) throw new Error(`refusing to overwrite ${dir}`);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'session.v4.jsonl.zstd');

  const frames = [encodeFrame(JSON.stringify(header) + '\n')];
  for (let i = 0; i < events.length; i += 500) {
    const batch = events.slice(i, i + 500).map((event) => JSON.stringify(event) + '\n').join('');
    frames.push(encodeFrame(batch));
  }
  const buffer = Buffer.concat(frames);
  writeFileSync(file, buffer);
  return { id, dir, file, bytes: buffer.length };
}

export { randomUUID };
