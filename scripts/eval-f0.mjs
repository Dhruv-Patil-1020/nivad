/**
 * Offline F0 check for a #/lab export.
 *
 *   node scripts/eval-f0.mjs --self-test
 *   node scripts/eval-f0.mjs /path/to/clips
 *   node scripts/eval-f0.mjs /path/to/clips --yamnet
 *
 * Layer 3 path A is a pure log-mel + MFCC embedding and 1-class top-3 cosine.
 * --yamnet adds the browser YAMNet classifier when Playwright, the tasks-audio
 * package, and yamnet.tflite are installed. Writes docs/eval/yamnet-offline.csv.
 *
 * The 15,600-sample slice matches extractPeakCenteredSlice in src/audio/input/pcmCapture.ts.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SAMPLE_RATE = 16_000;
const SLICE = 15_600;
const TOP_K = 3;
const LOO_MARGIN = 0.05;
const N_FFT = 512;
const FRAME = 400;
const HOP = 160;
const N_MELS = 26;
const N_MFCC = 13;
// Official YAMNet names. Speech and "Narration, monologue" stay off this list:
// a top class here is a reject, and a हा clip is kept when its top class is not.
const REJECT_CLASSES = new Set(['Cough', 'Throat clearing', 'Sneeze', 'Clapping', 'Television', 'Music']);
const CSV_HEADER = [
  'filename',
  'label',
  'room',
  'speaker',
  'peak_db',
  'top_yamnet_class',
  'top_yamnet_score',
  'yamnet_reject_hit',
  'acoustic_cos_sim',
  'yamnet_vec_cos_sim',
  'pass_gate',
];

export function extractPeakCenteredSlice(samples, windowSamples = SLICE) {
  const width = Math.max(0, windowSamples);
  const out = new Float32Array(width);
  if (width === 0 || samples.length === 0) return out;
  let peak = 0;
  let best = -1;
  for (let i = 0; i < samples.length; i += 1) {
    const energy = (samples[i] ?? 0) ** 2;
    if (energy > best) {
      best = energy;
      peak = i;
    }
  }
  const center = Math.floor(width / 2);
  const start = peak - center;
  for (let i = 0; i < width; i += 1) {
    const src = start + i;
    if (src >= 0 && src < samples.length) out[i] = samples[src] ?? 0;
  }
  return out;
}

function readWav(buffer) {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const tag = (offset) => String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('not a RIFF wave');
  let offset = 12;
  let format = null;
  let data = null;
  while (offset + 8 <= buffer.length) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (id === 'fmt ' && size >= 16) {
      format = {
        audioFormat: view.getUint16(start, true),
        channels: view.getUint16(start + 2, true),
        sampleRate: view.getUint32(start + 4, true),
        bits: view.getUint16(start + 14, true),
      };
    } else if (id === 'data') {
      data = buffer.subarray(start, start + size);
    }
    offset = start + size + (size % 2);
  }
  if (!format || !data) throw new Error('wave is missing fmt or data');
  if (format.audioFormat !== 1 || format.bits !== 16) throw new Error('wave is not PCM16');
  const channels = format.channels || 1;
  const frames = Math.floor(data.length / (2 * channels));
  const samples = new Float32Array(frames);
  const pcm = new DataView(data.buffer, data.byteOffset, data.byteLength);
  for (let i = 0; i < frames; i += 1) {
    let sum = 0;
    for (let channel = 0; channel < channels; channel += 1) {
      sum += pcm.getInt16((i * channels + channel) * 2, true) / 32768;
    }
    samples[i] = sum / channels;
  }
  return { samples: resample(samples, format.sampleRate, SAMPLE_RATE), sampleRate: format.sampleRate };
}

function resample(samples, fromRate, toRate) {
  if (!fromRate || fromRate === toRate) return samples;
  if (fromRate % toRate === 0) {
    const box = fromRate / toRate;
    const out = new Float32Array(Math.floor(samples.length / box));
    for (let i = 0; i < out.length; i += 1) {
      let sum = 0;
      for (let j = 0; j < box; j += 1) sum += samples[i * box + j] ?? 0;
      out[i] = sum / box;
    }
    return out;
  }
  const step = fromRate / toRate;
  const out = new Float32Array(Math.max(0, Math.floor((samples.length - 1) / step)));
  for (let i = 0; i < out.length; i += 1) {
    const pos = i * step;
    const index = Math.floor(pos);
    const mix = pos - index;
    out[i] = (samples[index] ?? 0) * (1 - mix) + (samples[index + 1] ?? 0) * mix;
  }
  return out;
}

function peakDb(samples) {
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) peak = Math.max(peak, Math.abs(samples[i] ?? 0));
  return 20 * Math.log10(peak + 1e-9);
}

function fft(real, imag) {
  const n = real.length;
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [real[i], real[j]] = [real[j], real[i]];
      [imag[i], imag[j]] = [imag[j], imag[i]];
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
        const evenRe = real[i + k];
        const evenIm = imag[i + k];
        const oddRe = real[i + k + len / 2] * wRe - imag[i + k + len / 2] * wIm;
        const oddIm = real[i + k + len / 2] * wIm + imag[i + k + len / 2] * wRe;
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

function hzToMel(hz) {
  return 2595 * Math.log10(1 + hz / 700);
}

function melToHz(mel) {
  return 700 * (10 ** (mel / 2595) - 1);
}

function melBank() {
  const bins = N_FFT / 2 + 1;
  const filters = Array.from({ length: N_MELS }, () => new Float64Array(bins));
  const points = [];
  for (let i = 0; i < N_MELS + 2; i += 1) {
    const mel = (hzToMel(SAMPLE_RATE / 2) * i) / (N_MELS + 1);
    points.push(Math.floor(((N_FFT + 1) * melToHz(mel)) / SAMPLE_RATE));
  }
  for (let m = 0; m < N_MELS; m += 1) {
    const left = points[m] ?? 0;
    const center = points[m + 1] ?? left;
    const right = points[m + 2] ?? center;
    for (let k = left; k < center; k += 1) {
      if (k >= 0 && k < bins && center !== left) filters[m][k] = (k - left) / (center - left);
    }
    for (let k = center; k < right; k += 1) {
      if (k >= 0 && k < bins && right !== center) filters[m][k] = (right - k) / (right - center);
    }
  }
  return filters;
}

const FILTERS = melBank();
const WINDOW = Float64Array.from({ length: FRAME }, (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (FRAME - 1)));

function embed(samples) {
  const frames = [];
  for (let start = 0; start + FRAME <= samples.length; start += HOP) {
    const real = new Float64Array(N_FFT);
    const imag = new Float64Array(N_FFT);
    let prev = start === 0 ? samples[0] ?? 0 : samples[start - 1] ?? 0;
    for (let i = 0; i < FRAME; i += 1) {
      const sample = samples[start + i] ?? 0;
      real[i] = (sample - 0.97 * prev) * WINDOW[i];
      prev = sample;
    }
    fft(real, imag);
    const power = new Float64Array(N_FFT / 2 + 1);
    for (let k = 0; k < power.length; k += 1) power[k] = real[k] * real[k] + imag[k] * imag[k];
    const logMel = new Float64Array(N_MELS);
    for (let m = 0; m < N_MELS; m += 1) {
      let energy = 0;
      const filter = FILTERS[m];
      for (let k = 0; k < power.length; k += 1) energy += power[k] * filter[k];
      logMel[m] = Math.log(Math.max(energy, 1e-10));
    }
    const mfcc = new Float64Array(N_MFCC);
    for (let coeff = 0; coeff < N_MFCC; coeff += 1) {
      let sum = 0;
      for (let m = 0; m < N_MELS; m += 1) sum += logMel[m] * Math.cos((Math.PI * coeff * (m + 0.5)) / N_MELS);
      mfcc[coeff] = sum;
    }
    frames.push({ logMel, mfcc });
  }
  const meanMel = new Float64Array(N_MELS);
  const meanMfcc = new Float64Array(N_MFCC);
  for (const frame of frames) {
    for (let i = 0; i < N_MELS; i += 1) meanMel[i] += frame.logMel[i];
    for (let i = 0; i < N_MFCC; i += 1) meanMfcc[i] += frame.mfcc[i];
  }
  const count = Math.max(1, frames.length);
  for (let i = 0; i < N_MELS; i += 1) meanMel[i] /= count;
  for (let i = 0; i < N_MFCC; i += 1) meanMfcc[i] /= count;
  const stdMel = new Float64Array(N_MELS);
  const stdMfcc = new Float64Array(N_MFCC);
  for (const frame of frames) {
    for (let i = 0; i < N_MELS; i += 1) {
      const delta = frame.logMel[i] - meanMel[i];
      stdMel[i] += delta * delta;
    }
    for (let i = 0; i < N_MFCC; i += 1) {
      const delta = frame.mfcc[i] - meanMfcc[i];
      stdMfcc[i] += delta * delta;
    }
  }
  for (let i = 0; i < N_MELS; i += 1) stdMel[i] = Math.sqrt(stdMel[i] / count);
  for (let i = 0; i < N_MFCC; i += 1) stdMfcc[i] = Math.sqrt(stdMfcc[i] / count);
  return l2(Float64Array.from([...meanMel, ...stdMel, ...meanMfcc, ...stdMfcc]));
}

function l2(vector) {
  let sum = 0;
  for (const value of vector) sum += value * value;
  const norm = Math.sqrt(sum) || 1;
  const out = new Float64Array(vector.length);
  for (let i = 0; i < vector.length; i += 1) out[i] = vector[i] / norm;
  return out;
}

function cosine(left, right) {
  const length = Math.min(left.length, right.length);
  let dot = 0;
  for (let i = 0; i < length; i += 1) dot += (left[i] ?? 0) * (right[i] ?? 0);
  return dot;
}

function topKMean(values, k = TOP_K) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => b - a).slice(0, Math.min(k, values.length));
  return sorted.reduce((sum, value) => sum + value, 0) / sorted.length;
}

function percentile10(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.max(0, Math.ceil(0.1 * sorted.length) - 1);
  return sorted[Math.min(index, sorted.length - 1)] ?? 0;
}

function looScores(vectors) {
  return vectors.map((vector, index) =>
    topKMean(vectors.filter((_, other) => other !== index).map((other) => cosine(vector, other))),
  );
}

function csvCell(value) {
  const text = value === undefined || value === null || value === '' ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Scale a ratio onto `total` without floating-point ceil bumps on exact multiples. */
function scaledNeed(total, needHit, needTotal) {
  if (total <= 0 || needTotal <= 0) return 0;
  return Math.ceil((total * needHit) / needTotal - 1e-9);
}

function gateMet(hit, total, needHit, needTotal) {
  if (total <= 0) return false;
  return hit >= scaledNeed(total, needHit, needTotal);
}

function countWhere(rows, labelTest, predicate) {
  const matched = rows.filter((row) => labelTest(row.label));
  return { hit: matched.filter(predicate).length, total: matched.length };
}

function loadManifest(dir) {
  const file = join(dir, 'manifest.json');
  if (!existsSync(file)) return new Map();
  const parsed = JSON.parse(readFileSync(file, 'utf8'));
  const rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed.clips) ? parsed.clips : [];
  return new Map(rows.filter((row) => row && row.filename).map((row) => [row.filename, row]));
}

const LAB_LABEL_ALIASES = new Map([
  ['aaba_ha', 'primary_ha'],
  ['mom_ha_tv', 'other_ha_tv'],
]);

function loadClips(dir) {
  const manifest = loadManifest(dir);
  const names = readdirSync(dir).filter((name) => name.toLowerCase().endsWith('.wav'));
  return names.map((filename) => {
    const meta = manifest.get(filename) ?? {};
    const bytes = readFileSync(join(dir, filename));
    const wav = readWav(bytes);
    const samples = wav.samples;
    const filenameLabel = filename.match(/^(.+?)_\d+(?:_\d{13})?\.wav$/i)?.[1];
    const label = String(meta.label ?? filenameLabel ?? filename.split('_')[0]).trim();
    return {
      filename,
      label: LAB_LABEL_ALIASES.get(label) ?? label,
      room: String(meta.room ?? ''),
      speaker: String(meta.speaker ?? ''),
      peakDb: Number.isFinite(Number(meta.peakDb)) ? Number(meta.peakDb) : peakDb(samples),
      slice: extractPeakCenteredSlice(samples, SLICE),
      sourceRate: wav.sampleRate,
      contentHash: createHash('sha256').update(bytes).digest('hex'),
    };
  });
}

/** Leave-one-out accepts 5 to 20 different primary_ha recordings. Fewer, more, or copies, is not a threshold. */
function assertPrimaryEnrollment(clips) {
  const enrollment = clips.filter((clip) => clip.label === 'primary_ha');
  const n = enrollment.length;
  if (n < 5 || n > 20) {
    throw new Error(`F0 needs 5 to 20 distinct primary_ha takes before a leave-one-out threshold. Found ${n}.`);
  }
  const names = new Set(enrollment.map((clip) => clip.filename));
  const hashes = new Set(enrollment.map((clip) => clip.contentHash));
  if (names.size !== n || hashes.size !== n || [...hashes].some((hash) => !hash)) {
    throw new Error('F0 needs 5 to 20 distinct primary_ha takes. Filenames or audio hashes are repeated.');
  }
}

function acousticTable(clips) {
  assertPrimaryEnrollment(clips);
  const vectors = clips.map((clip) => embed(clip.slice));
  const enrollment = clips
    .map((clip, index) => ({ index, vector: vectors[index] }))
    .filter((item) => clips[item.index].label === 'primary_ha');
  const enrolled = enrollment.map((item) => item.vector);
  const genuine = looScores(enrolled);
  const threshold = percentile10(genuine) - LOO_MARGIN;
  const scoreAt = clips.map((clip, index) => {
    if (clip.label === 'primary_ha') {
      const place = enrollment.findIndex((item) => item.index === index);
      return genuine[place] ?? 0;
    }
    return topKMean(enrolled.map((vector) => cosine(vectors[index], vector)));
  });
  return { vectors, threshold, scoreAt };
}

function yamnetTable(clips, rows) {
  assertPrimaryEnrollment(clips);
  const vectors = rows.map((row) => l2(Float64Array.from(row.scores ?? [])));
  const enrollment = clips
    .map((clip, index) => ({ index, vector: vectors[index] }))
    .filter((item) => clips[item.index].label === 'primary_ha' && item.vector);
  const enrolled = enrollment.map((item) => item.vector);
  const genuine = looScores(enrolled);
  const threshold = percentile10(genuine) - LOO_MARGIN;
  const scoreAt = clips.map((clip, index) => {
    if (!vectors[index]) return '';
    if (clip.label === 'primary_ha') {
      const place = enrollment.findIndex((item) => item.index === index);
      return genuine[place] ?? 0;
    }
    return topKMean(enrolled.map((vector) => cosine(vectors[index], vector)));
  });
  return { threshold, scoreAt };
}

function printGate(name, ok, detail) {
  console.log(`${ok ? 'GO' : 'NO-GO'}  ${name}: ${detail}`);
}

function summarize(rows, yamnetRan) {
  const primary = countWhere(rows, (label) => label === 'primary_ha', (row) => row.yamnet_reject_hit === '0');
  const cough = countWhere(rows, (label) => label === 'cough', (row) => row.yamnet_reject_hit === '1');
  const other = countWhere(
    rows,
    (label) => label === 'other_ha_1' || label === 'other_ha_2' || label === 'other_ha',
    (row) => Number(row.acoustic_cos_sim) < Number(row.acousticThreshold),
  );
  const otherTv = countWhere(rows, (label) => label === 'other_ha_tv', (row) => Number(row.acoustic_cos_sim) < Number(row.acousticThreshold));
  const n = primary.total;
  console.log('');
  console.log(`F0 summary (n=${n})`);
  if (!yamnetRan) {
    console.log('SKIPPED  YAMNet classes: pass --yamnet with tasks-audio and yamnet.tflite installed');
  } else {
    const keepNeed = scaledNeed(primary.total, 16, 20);
    const coughNeed = scaledNeed(cough.total, 9, 10);
    const yamnetGo = gateMet(primary.hit, primary.total, 16, 20) && gateMet(cough.hit, cough.total, 9, 10);
    printGate(
      'YAMNet classes',
      yamnetGo,
      `primary_ha kept ${primary.hit}/${primary.total} (need >= ${keepNeed}/${primary.total}), cough rejected ${cough.hit}/${cough.total} (need >= ${coughNeed}/${cough.total})`,
    );
  }
  const otherNeed = scaledNeed(other.total, 16, 20);
  const otherTvNeed = scaledNeed(otherTv.total, 8, 10);
  const personalGo = gateMet(other.hit, other.total, 16, 20) && gateMet(otherTv.hit, otherTv.total, 8, 10);
  printGate(
    'Personal Check (acoustic)',
    personalGo,
    `other_ha rejected ${other.hit}/${other.total} (need >= ${otherNeed}/${other.total}), other_ha_tv rejected ${otherTv.hit}/${otherTv.total} (need >= ${otherTvNeed}/${otherTv.total})`,
  );
  if (yamnetRan) {
    const otherVec = countWhere(
      rows,
      (label) => label === 'other_ha_1' || label === 'other_ha_2' || label === 'other_ha',
      (row) => row.yamnet_vec_cos_sim !== '' && Number(row.yamnet_vec_cos_sim) < Number(row.yamnetThreshold),
    );
    const otherTvVec = countWhere(
      rows,
      (label) => label === 'other_ha_tv',
      (row) => row.yamnet_vec_cos_sim !== '' && Number(row.yamnet_vec_cos_sim) < Number(row.yamnetThreshold),
    );
    const otherVecNeed = scaledNeed(otherVec.total, 16, 20);
    const otherTvVecNeed = scaledNeed(otherTvVec.total, 8, 10);
    const vectorGo = gateMet(otherVec.hit, otherVec.total, 16, 20) && gateMet(otherTvVec.hit, otherTvVec.total, 8, 10);
    printGate(
      'Personal Check (YAMNet vectors)',
      vectorGo,
      `other_ha rejected ${otherVec.hit}/${otherVec.total} (need >= ${otherVecNeed}/${otherVec.total}), other_ha_tv rejected ${otherTvVec.hit}/${otherTvVec.total} (need >= ${otherTvVecNeed}/${otherTvVec.total})`,
    );
  }
}

function writeCsv(rows) {
  mkdirSync(join('docs', 'eval'), { recursive: true });
  const lines = [CSV_HEADER.join(',')];
  for (const row of rows) {
    lines.push(CSV_HEADER.map((key) => csvCell(row[key])).join(','));
  }
  const file = join('docs', 'eval', 'yamnet-offline.csv');
  writeFileSync(file, `${lines.join('\n')}\n`);
  console.log(`Wrote ${file}`);
}

async function evaluate(dir, wantYamnet) {
  const clips = loadClips(dir);
  if (clips.length === 0) throw new Error(`No wav files in ${dir}`);
  const oddRate = clips.filter((clip) => clip.sourceRate !== SAMPLE_RATE);
  if (oddRate.length > 0) console.log(`Resampled ${oddRate.length} clip(s) to ${SAMPLE_RATE} Hz before slicing.`);
  const acoustic = acousticTable(clips);
  console.log(`Acoustic leave-one-out threshold ${acoustic.threshold.toFixed(4)} (10th percentile minus ${LOO_MARGIN}), enrollment ${clips.filter((clip) => clip.label === 'primary_ha').length}`);
  let yamnet = null;
  let yamnetNote = '';
  if (wantYamnet) {
    const { scoreYamnetSlices } = await import('./eval-yamnet-browser.mjs');
    const scored = await scoreYamnetSlices(clips.map((clip) => clip.slice));
    if (!scored.ok) {
      console.log(`YAMNet did not run: ${scored.reason}`);
    } else {
      yamnet = yamnetTable(clips, scored.rows);
      yamnet.rows = scored.rows;
      yamnetNote = scored.note;
      console.log(`YAMNet vector threshold ${yamnet.threshold.toFixed(4)}`);
      if (yamnetNote) console.log(yamnetNote);
    }
  }
  const rows = clips.map((clip, index) => {
    const yamRow = yamnet?.rows?.[index];
    const reject = yamRow ? (REJECT_CLASSES.has(yamRow.topClass) ? '1' : '0') : '';
    const acousticScore = acoustic.scoreAt[index] ?? 0;
    const vectorScore = yamnet ? yamnet.scoreAt[index] : '';
    const accepted = acousticScore >= acoustic.threshold && reject !== '1';
    return {
      filename: clip.filename,
      label: clip.label,
      room: clip.room,
      speaker: clip.speaker,
      peak_db: clip.peakDb.toFixed(2),
      top_yamnet_class: yamRow?.topClass ?? '',
      top_yamnet_score: yamRow ? Number(yamRow.topScore).toFixed(6) : '',
      yamnet_reject_hit: reject,
      acoustic_cos_sim: acousticScore.toFixed(6),
      yamnet_vec_cos_sim: vectorScore === '' ? '' : Number(vectorScore).toFixed(6),
      pass_gate: accepted ? '1' : '0',
      acousticThreshold: acoustic.threshold,
      yamnetThreshold: yamnet?.threshold ?? '',
    };
  });
  writeCsv(rows);
  summarize(rows, Boolean(yamnet));
}

function assertCheck(condition, message) {
  if (!condition) throw new Error(message);
}

function selfTest() {
  const samples = new Float32Array(1000);
  samples[100] = 0.8;
  const slice = extractPeakCenteredSlice(samples, 11);
  assertCheck(slice.length === 11 && Math.abs(slice[5] - 0.8) < 1e-6, 'peak is not centred');
  const padded = extractPeakCenteredSlice(new Float32Array([0, 0.25, 0]), 5);
  assertCheck(padded.length === 5 && padded[0] === 0 && padded[1] === 0 && padded[2] === 0.25 && padded[4] === 0, 'short slice was not padded around the peak');
  const tone = new Float32Array(SLICE);
  for (let i = 0; i < tone.length; i += 1) tone[i] = 0.2 * Math.sin((2 * Math.PI * 220 * i) / SAMPLE_RATE);
  const vector = embed(extractPeakCenteredSlice(tone));
  assertCheck(vector.length === N_MELS * 2 + N_MFCC * 2, 'embedding width changed');
  assertCheck(vector.every((value) => Number.isFinite(value)), 'embedding is not finite');
  assertCheck(Math.abs(cosine(vector, vector) - 1) < 1e-6, 'cosine of a vector with itself is not 1');
  assertCheck(Math.abs(topKMean([0.1, 0.9, 0.4, 0.2]) - (0.9 + 0.4 + 0.2) / 3) < 1e-9, 'top-3 mean is wrong');
  const bytes = Buffer.alloc(44 + 4);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(36 + 4, 4);
  bytes.write('WAVE', 8);
  bytes.write('fmt ', 12);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(SAMPLE_RATE, 24);
  bytes.writeUInt32LE(SAMPLE_RATE * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(4, 40);
  bytes.writeInt16LE(0, 44);
  bytes.writeInt16LE(16384, 46);
  const decoded = readWav(bytes);
  assertCheck(decoded.sampleRate === SAMPLE_RATE, 'wav sample rate was not read');
  assertCheck(decoded.samples.length === 2 && Math.abs(decoded.samples[1] - 0.5) < 0.01, 'wav samples were not read');
  for (const count of [5, 20]) {
    const enrolled = synthEnrollment(count);
    try {
      const table = acousticTable(loadClips(enrolled.dir));
      assertCheck(Number.isFinite(table.threshold), `${count}-clip threshold was not a number`);
      console.log(`${count}-clip enrollment accepted, threshold ${table.threshold.toFixed(4)}`);
    } finally {
      rmSync(enrolled.dir, { recursive: true, force: true });
    }
  }
  const short = synthEnrollment(4);
  try {
    let rejected = false;
    let exitCode = 0;
    try {
      acousticTable(loadClips(short.dir));
    } catch (error) {
      exitCode = 1;
      rejected = error instanceof Error && error.message.includes('5 to 20') && error.message.includes('Found 4');
      if (!rejected) throw error;
    }
    assertCheck(rejected && exitCode !== 0, 'fewer than 5 takes was accepted');
    console.log('4-clip enrollment rejected');
  } finally {
    rmSync(short.dir, { recursive: true, force: true });
  }
  console.log('eval-f0 self-test passed');
}

function encodePcm16(samples) {
  const dataBytes = samples.length * 2;
  const bytes = Buffer.alloc(44 + dataBytes);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(36 + dataBytes, 4);
  bytes.write('WAVE', 8);
  bytes.write('fmt ', 12);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(SAMPLE_RATE, 24);
  bytes.writeUInt32LE(SAMPLE_RATE * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i] ?? 0));
    bytes.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  return bytes;
}

function synthEnrollment(aabaCount) {
  const dir = mkdtempSync(join(tmpdir(), 'nivad-f0-'));
  const manifest = [];
  for (let i = 0; i < aabaCount; i += 1) {
    const samples = new Float32Array(800);
    const freq = 140 + i * 23;
    for (let n = 0; n < samples.length; n += 1) {
      samples[n] = 0.2 * Math.sin((2 * Math.PI * freq * n) / SAMPLE_RATE);
    }
    samples[20 + i] = 0.85;
    const filename = `aaba_ha_${String(i + 1).padStart(2, '0')}.wav`;
    writeFileSync(join(dir, filename), encodePcm16(samples));
    manifest.push({
      filename,
      label: 'aaba_ha',
      room: 'aaba_room',
      speaker: 'aaba',
      durationMs: 50,
      peakDb: -12,
      recordedAt: '2026-12-07T00:00:00.000Z',
      userAgent: 'self-test',
    });
  }
  if (aabaCount === 20) {
    const negatives = [
      ['other_ha_1', 90],
      ['other_ha_2', 110],
      ['cough', 420],
      ['mom_ha_tv', 160],
    ];
    for (const [label, freq] of negatives) {
      const samples = new Float32Array(800);
      for (let n = 0; n < samples.length; n += 1) {
        samples[n] = 0.15 * Math.sin((2 * Math.PI * freq * n) / SAMPLE_RATE);
      }
      const filename = `${label}_01.wav`;
      writeFileSync(join(dir, filename), encodePcm16(samples));
      manifest.push({
        filename,
        label,
        room: 'living_room',
        speaker: 'other',
        durationMs: 50,
        peakDb: -18,
        recordedAt: '2026-12-07T00:00:00.000Z',
        userAgent: 'self-test',
      });
    }
  }
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest));
  return { dir };
}

const args = process.argv.slice(2);
if (args.includes('--self-test')) {
  try {
    selfTest();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
} else {
  const wantYamnet = args.includes('--yamnet');
  const dir = args.find((arg) => !arg.startsWith('--'));
  if (!dir) {
    console.error('Usage: node scripts/eval-f0.mjs /path/to/clips [--yamnet]');
    process.exit(1);
  }
  const folder = resolve(dir);
  if (!existsSync(folder) || !statSync(folder).isDirectory()) {
    console.error(`Not a directory: ${folder}`);
    process.exit(1);
  }
  evaluate(folder, wantYamnet).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
