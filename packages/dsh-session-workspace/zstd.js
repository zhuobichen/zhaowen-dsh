/**
 * Zstandard frame primitives for one DSH session log.
 *
 * A DSH session artifact is a CONCATENATED stream of zstd frames: the writer
 * appends one frame per durable batch, so `zstdDecompressSync(file)` returns
 * only the first frame (typically the 200-byte header) and silently drops the
 * rest. Reading or rewriting one therefore has to walk the frame structure
 * itself.
 *
 * Adapted from `@deepseek-ai/dsh-session-persistence-jsonl/src/zstd.ts`
 * (MIT, © DeepSeek) so this plugin can rewrite a header without depending on
 * that package's internals.
 */
import { constants, zstdCompressSync, zstdDecompressSync } from 'node:zlib';

const ZSTD_MAGIC = 0xFD2FB528;
const CHECKSUM_OPTIONS = { params: { [constants.ZSTD_c_checksumFlag]: 1 } };

/**
 * Locate complete frames without decompressing their blocks.
 * @param {Buffer} buffer - complete bytes present in the session artifact.
 * @returns {{ frames: {start:number,end:number}[], tornStart?: number }}
 */
export function scanZstdFrames(buffer) {
  const frames = [];
  let offset = 0;

  while (offset < buffer.length) {
    const start = offset;
    if (buffer.length - offset < 4) return { frames, tornStart: start };
    if (buffer.readUInt32LE(offset) !== ZSTD_MAGIC) {
      throw new Error(`corrupt Zstandard session log: invalid frame magic at byte ${offset}`);
    }
    offset += 4;

    if (offset === buffer.length) return { frames, tornStart: start };
    const descriptor = buffer.readUInt8(offset);
    offset += 1;
    if ((descriptor & 0x18) !== 0) {
      throw new Error(`corrupt Zstandard session log: reserved frame-header bit at byte ${offset - 1}`);
    }

    const contentSizeFlag = descriptor >>> 6;
    const singleSegment = (descriptor & 0x20) !== 0;
    const checksum = (descriptor & 0x04) !== 0;
    const dictionaryFlag = descriptor & 0x03;
    const dictionaryBytes = dictionaryFlag === 3 ? 4 : dictionaryFlag;
    const contentSizeBytes = contentSizeFlag === 0 ? (singleSegment ? 1 : 0) : 1 << contentSizeFlag;
    const remainingHeaderBytes = (singleSegment ? 0 : 1) + dictionaryBytes + contentSizeBytes;
    if (buffer.length - offset < remainingHeaderBytes) return { frames, tornStart: start };
    offset += remainingHeaderBytes;

    for (;;) {
      if (buffer.length - offset < 3) return { frames, tornStart: start };
      const blockHeader = buffer.readUIntLE(offset, 3);
      offset += 3;
      const lastBlock = (blockHeader & 1) !== 0;
      const blockType = (blockHeader >>> 1) & 0x03;
      const blockSize = blockHeader >>> 3;
      if (blockType === 0x03) {
        throw new Error(`corrupt Zstandard session log: reserved block type at byte ${offset - 3}`);
      }
      const payloadBytes = blockType === 0x01 ? 1 : blockSize;
      if (buffer.length - offset < payloadBytes) return { frames, tornStart: start };
      offset += payloadBytes;
      if (lastBlock) break;
    }

    if (checksum) {
      if (buffer.length - offset < 4) return { frames, tornStart: start };
      offset += 4;
    }
    frames.push({ start, end: offset });
  }

  return { frames };
}

/**
 * Decompress only the first frame — the cheap health probe.
 *
 * DSH reads a session's first line by decoding frame 0 alone and asserting it
 * holds exactly one line. Comparing that frame's plaintext size against the
 * header's real size (~200–300 bytes) is how a "whole log in one frame"
 * corruption is spotted without paying to decode tens of megabytes.
 * @param {Buffer} buffer - the artifact bytes.
 * @returns {{bytes:number, plaintext:Buffer, frameCount:number}}
 */
export function firstFramePlaintext(buffer) {
  const { frames } = scanZstdFrames(buffer);
  if (frames.length === 0) throw new Error('empty or header-less Zstandard session log');
  const plaintext = zstdDecompressSync(buffer.subarray(frames[0].start, frames[0].end));
  return { bytes: plaintext.length, plaintext, frameCount: frames.length };
}

/**
 * Decode every complete frame in file order, keeping each frame separate.
 *
 * The container is NOT just "concatenated frames": DSH requires the FIRST frame
 * to be exactly one header line (`assertIndependentHeaderFrame`). Merging the
 * log into a single frame therefore produces a log the reader rejects as
 * corrupt — which makes the session vanish from the sidebar. Callers that
 * rewrite a header must replace frame 0 only and leave the rest untouched.
 *
 * @param {Buffer} buffer - the whole artifact.
 * @returns {{ plaintexts: Buffer[], slices: Buffer[], tornStart?: number }}
 */
export async function decodeFrames(buffer) {
  const { frames, tornStart } = scanZstdFrames(buffer);
  if (frames.length === 0) throw new Error('empty or header-less Zstandard session log');
  const plaintexts = [];
  const slices = [];
  for (const frame of frames) {
    const slice = buffer.subarray(frame.start, frame.end);
    slices.push(slice);
    plaintexts.push(zstdDecompressSync(slice));
  }
  return tornStart === undefined ? { plaintexts, slices } : { plaintexts, slices, tornStart };
}

/**
 * Decode every complete frame in file order.
 * @param {Buffer} buffer - the whole artifact.
 * @returns {Promise<{text: Buffer, tornStart?: number}>} concatenated plaintext.
 */
export async function decodeAllFrames(buffer) {
  const decoded = await decodeFrames(buffer);
  return decoded.tornStart === undefined
    ? { text: Buffer.concat(decoded.plaintexts) }
    : { text: Buffer.concat(decoded.plaintexts), tornStart: decoded.tornStart };
}

/**
 * Encode plaintext as one checksummed frame. A single frame carrying every
 * record is valid under the same reader that walks concatenated frames.
 * @param {Buffer|string} input - JSONL bytes.
 * @returns {Buffer} the complete frame.
 */
export function encodeFrame(input) {
  return zstdCompressSync(input, CHECKSUM_OPTIONS);
}
