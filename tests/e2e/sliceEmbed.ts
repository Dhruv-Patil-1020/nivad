import { readFileSync } from 'node:fs';
import { acousticEmbedding, computeLeaveOneOutThreshold } from '../../src/audio/input/acousticEmbed';
import { extractPeakCenteredSlice, SLICE_SAMPLES } from '../../src/audio/input/pcmCapture';

/** 48 kHz mono 16-bit WAV to 16 kHz by averaging each group of three samples. */
export function readWav16k(file: string): Float32Array {
  const buffer = readFileSync(file);
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const tag = (offset: number) =>
    String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error(`not a wav: ${file}`);
  let offset = 12;
  let rate = 48_000;
  let dataStart = 0;
  let dataBytes = 0;
  while (offset + 8 <= buffer.length) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (id === 'fmt ') rate = view.getUint32(start + 4, true);
    if (id === 'data') {
      dataStart = start;
      dataBytes = size;
      break;
    }
    offset = start + size + (size % 2);
  }
  const count = Math.floor(dataBytes / 2);
  const pcm = new Float32Array(count);
  for (let i = 0; i < count; i += 1) pcm[i] = view.getInt16(dataStart + i * 2, true) / 32768;
  if (rate === 16_000) return pcm;
  if (rate !== 48_000) throw new Error(`unexpected rate ${rate}`);
  const out = new Float32Array(Math.floor(count / 3));
  for (let i = 0; i < out.length; i += 1) {
    out[i] = ((pcm[i * 3] ?? 0) + (pcm[i * 3 + 1] ?? 0) + (pcm[i * 3 + 2] ?? 0)) / 3;
  }
  return out;
}

export function embeddingOf(samples16k: Float32Array): number[] {
  return Array.from(acousticEmbedding(extractPeakCenteredSlice(samples16k, SLICE_SAMPLES)));
}

export function noiseEmbedding(seed = 0x51): number[] {
  const samples = new Float32Array(SLICE_SAMPLES);
  let state = seed >>> 0;
  for (let i = 0; i < samples.length; i += 1) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    samples[i] = ((state / 4294967296) * 2 - 1) * 0.2;
  }
  return Array.from(acousticEmbedding(samples));
}

/** Five different recordings. Copies of one embedding are not enrollment. */
export function enrollmentRow(embeddings: number[][]): Record<string, unknown> {
  if (embeddings.length < 5) throw new Error(`Need 5 enrollment takes. Found ${embeddings.length}.`);
  const keys = embeddings.map((embedding) => embedding.join(','));
  if (new Set(keys).size !== embeddings.length) throw new Error('Enrollment takes must be distinct.');
  const takes = embeddings.map((embedding, index) => ({ embedding, peakDb: -18, at: index + 1 }));
  return {
    id: 'primary',
    takes,
    threshold: computeLeaveOneOutThreshold(embeddings),
    modelId: 'acoustic-logmel-mfcc-v1',
    sampleCount: embeddings.length,
    updatedAt: 1,
  };
}
