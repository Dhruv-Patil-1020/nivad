import { SLICE_SAMPLES } from './pcmCapture';

/**
 * 16 kHz, 975 ms log-mel + MFCC embedding.
 * The widths match scripts/eval-f0.mjs so a take scored here matches the offline check.
 */
export const EMBED_RATE = 16_000;
export const EMBED_SAMPLES = SLICE_SAMPLES;
export const N_FFT = 512;
export const FRAME = 400;
export const HOP = 160;
export const N_MELS = 26;
export const N_MFCC = 13;
export const EMBED_DIM = N_MELS * 2 + N_MFCC * 2;
export const TOP_K = 3;
export const LOO_MARGIN = 0.05;
export const MIN_ENROLLMENT_TAKES = 5;

function fft(real: Float64Array, imag: Float64Array): void {
  const n = real.length;
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const swapReal = real[i] ?? 0;
      const swapImag = imag[i] ?? 0;
      real[i] = real[j] ?? 0;
      imag[i] = imag[j] ?? 0;
      real[j] = swapReal;
      imag[j] = swapImag;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const angle = (-2 * Math.PI) / len;
    const wlenRe = Math.cos(angle);
    const wlenIm = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let k = 0; k < len / 2; k += 1) {
        const evenRe = real[i + k] ?? 0;
        const evenIm = imag[i + k] ?? 0;
        const oddRe = (real[i + k + len / 2] ?? 0) * wRe - (imag[i + k + len / 2] ?? 0) * wIm;
        const oddIm = (real[i + k + len / 2] ?? 0) * wIm + (imag[i + k + len / 2] ?? 0) * wRe;
        real[i + k] = evenRe + oddRe;
        imag[i + k] = evenIm + oddIm;
        real[i + k + len / 2] = evenRe - oddRe;
        imag[i + k + len / 2] = evenIm - oddIm;
        const nextRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextRe;
      }
    }
  }
}

function hzToMel(hz: number): number {
  return 2595 * Math.log10(1 + hz / 700);
}

function melToHz(mel: number): number {
  return 700 * (10 ** (mel / 2595) - 1);
}

function melBank(): Float64Array[] {
  const bins = N_FFT / 2 + 1;
  const filters = Array.from({ length: N_MELS }, () => new Float64Array(bins));
  const points: number[] = [];
  for (let i = 0; i < N_MELS + 2; i += 1) {
    const mel = (hzToMel(EMBED_RATE / 2) * i) / (N_MELS + 1);
    points.push(Math.floor(((N_FFT + 1) * melToHz(mel)) / EMBED_RATE));
  }
  for (let m = 0; m < N_MELS; m += 1) {
    const left = points[m] ?? 0;
    const center = points[m + 1] ?? left;
    const right = points[m + 2] ?? center;
    const filter = filters[m];
    if (!filter) continue;
    for (let k = left; k < center; k += 1) {
      if (k >= 0 && k < bins && center !== left) filter[k] = (k - left) / (center - left);
    }
    for (let k = center; k < right; k += 1) {
      if (k >= 0 && k < bins && right !== center) filter[k] = (right - k) / (right - center);
    }
  }
  return filters;
}

const FILTERS = melBank();
const WINDOW = Float64Array.from({ length: FRAME }, (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (FRAME - 1)));

function l2(vector: Float64Array): Float32Array {
  let sum = 0;
  for (const value of vector) sum += value * value;
  const norm = Math.sqrt(sum) || 1;
  const out = new Float32Array(vector.length);
  for (let i = 0; i < vector.length; i += 1) out[i] = (vector[i] ?? 0) / norm;
  return out;
}

/** Mean and standard deviation of log-mel and MFCC frames, then L2-normalised. */
export function acousticEmbedding(samples: ArrayLike<number>): Float32Array {
  const frames: { logMel: Float64Array; mfcc: Float64Array }[] = [];
  for (let start = 0; start + FRAME <= samples.length; start += HOP) {
    const real = new Float64Array(N_FFT);
    const imag = new Float64Array(N_FFT);
    let prev = start === 0 ? (samples[0] ?? 0) : (samples[start - 1] ?? 0);
    for (let i = 0; i < FRAME; i += 1) {
      const sample = samples[start + i] ?? 0;
      real[i] = (sample - 0.97 * prev) * (WINDOW[i] ?? 0);
      prev = sample;
    }
    fft(real, imag);
    const power = new Float64Array(N_FFT / 2 + 1);
    for (let k = 0; k < power.length; k += 1) {
      const re = real[k] ?? 0;
      const im = imag[k] ?? 0;
      power[k] = re * re + im * im;
    }
    const logMel = new Float64Array(N_MELS);
    for (let m = 0; m < N_MELS; m += 1) {
      let energy = 0;
      const filter = FILTERS[m];
      if (!filter) continue;
      for (let k = 0; k < power.length; k += 1) energy += (power[k] ?? 0) * (filter[k] ?? 0);
      logMel[m] = Math.log(Math.max(energy, 1e-10));
    }
    const mfcc = new Float64Array(N_MFCC);
    for (let coeff = 0; coeff < N_MFCC; coeff += 1) {
      let sum = 0;
      for (let m = 0; m < N_MELS; m += 1) {
        sum += (logMel[m] ?? 0) * Math.cos((Math.PI * coeff * (m + 0.5)) / N_MELS);
      }
      mfcc[coeff] = sum;
    }
    frames.push({ logMel, mfcc });
  }
  const meanMel = new Float64Array(N_MELS);
  const meanMfcc = new Float64Array(N_MFCC);
  for (const frame of frames) {
    for (let i = 0; i < N_MELS; i += 1) meanMel[i] = (meanMel[i] ?? 0) + (frame.logMel[i] ?? 0);
    for (let i = 0; i < N_MFCC; i += 1) meanMfcc[i] = (meanMfcc[i] ?? 0) + (frame.mfcc[i] ?? 0);
  }
  const count = Math.max(1, frames.length);
  for (let i = 0; i < N_MELS; i += 1) meanMel[i] = (meanMel[i] ?? 0) / count;
  for (let i = 0; i < N_MFCC; i += 1) meanMfcc[i] = (meanMfcc[i] ?? 0) / count;
  const stdMel = new Float64Array(N_MELS);
  const stdMfcc = new Float64Array(N_MFCC);
  for (const frame of frames) {
    for (let i = 0; i < N_MELS; i += 1) {
      const delta = (frame.logMel[i] ?? 0) - (meanMel[i] ?? 0);
      stdMel[i] = (stdMel[i] ?? 0) + delta * delta;
    }
    for (let i = 0; i < N_MFCC; i += 1) {
      const delta = (frame.mfcc[i] ?? 0) - (meanMfcc[i] ?? 0);
      stdMfcc[i] = (stdMfcc[i] ?? 0) + delta * delta;
    }
  }
  for (let i = 0; i < N_MELS; i += 1) stdMel[i] = Math.sqrt((stdMel[i] ?? 0) / count);
  for (let i = 0; i < N_MFCC; i += 1) stdMfcc[i] = Math.sqrt((stdMfcc[i] ?? 0) / count);
  const joined = new Float64Array(EMBED_DIM);
  joined.set(meanMel, 0);
  joined.set(stdMel, N_MELS);
  joined.set(meanMfcc, N_MELS * 2);
  joined.set(stdMfcc, N_MELS * 2 + N_MFCC);
  return l2(joined);
}

export function cosineSimilarity(left: ArrayLike<number>, right: ArrayLike<number>): number {
  const length = Math.min(left.length, right.length);
  let dot = 0;
  for (let i = 0; i < length; i += 1) dot += (left[i] ?? 0) * (right[i] ?? 0);
  return dot;
}

function topKMean(values: number[], k: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => b - a).slice(0, Math.min(k, values.length));
  return sorted.reduce((sum, value) => sum + value, 0) / sorted.length;
}

/**
 * Mean of the top-k cosines.
 * `excludeIndex` drops that reference so a take is never scored against itself.
 */
export function topKCosineScore(
  query: ArrayLike<number>,
  references: readonly ArrayLike<number>[],
  k = TOP_K,
  excludeIndex?: number,
): number {
  const scores: number[] = [];
  for (let index = 0; index < references.length; index += 1) {
    if (index === excludeIndex) continue;
    const reference = references[index];
    if (!reference) continue;
    scores.push(cosineSimilarity(query, reference));
  }
  return topKMean(scores, k);
}

function percentile10(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.max(0, Math.ceil(0.1 * sorted.length) - 1);
  return sorted[Math.min(index, sorted.length - 1)] ?? 0;
}

/** Each take is scored only against the other takes. The query index is never a reference. */
export function leaveOneOutScores(embeddings: readonly ArrayLike<number>[]): number[] {
  return embeddings.map((vector, index) => topKCosineScore(vector, embeddings, TOP_K, index));
}

export function computeLeaveOneOutThreshold(embeddings: readonly ArrayLike<number>[]): number {
  if (embeddings.length < MIN_ENROLLMENT_TAKES) {
    throw new Error(
      `Leave-one-out needs at least ${MIN_ENROLLMENT_TAKES} takes. Found ${embeddings.length}.`,
    );
  }
  return percentile10(leaveOneOutScores(embeddings)) - LOO_MARGIN;
}
