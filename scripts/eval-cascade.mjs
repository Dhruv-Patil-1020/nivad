/**
 * Matched 3-way acoustic ablation.
 *
 * Replays the production level detector, the production ring slice, and the
 * production cascade. Synthetic repo fixtures are never real-room evidence.
 * Layer 3 runs only when at least five distinct enrollment takes exist.
 *
 *   node scripts/eval-cascade.mjs
 *   node scripts/eval-cascade.mjs --out docs/eval/cascade-ablation.json
 *   node scripts/eval-cascade.mjs --fault=yamnet-503|yamnet-stall|timeout|bad-wav|missing|leak
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer as createVite } from 'vite';

const SYNTHETIC = 'SYNTHETIC FIXTURES — NOT REAL-ROOM HUMAN EVIDENCE';
const INACTIVE = 'inactive (insufficient enrollment takes)';
const MODES = ['level', 'yamnet', 'personal'];

const syntheticClips = [
  { file: 'speech-burst.wav', role: 'intended', regionsMs: [[1800, 2300]], enroll: true },
  { file: 'speech-other.wav', role: 'intended', regionsMs: [[700, 1800]] },
  { file: 'ha-burst.wav', role: 'intended', regionsMs: [[1800, 2150]] },
  { file: 'ha-ha.wav', role: 'intended', regionsMs: [[1800, 2150], [4300, 4650]] },
  { file: 'silence.wav', role: 'distractor', regionsMs: [] },
  { file: 'tv-babble.wav', role: 'distractor', regionsMs: [] },
];

function arg(name) {
  const index = process.argv.indexOf(name);
  if (index >= 0) return process.argv[index + 1];
  const prefixed = process.argv.find((item) => item.startsWith(`${name}=`));
  return prefixed ? prefixed.slice(name.length + 1) : undefined;
}

function hashSamples(samples) {
  const digest = createHash('sha256');
  const view = samples instanceof Float32Array ? samples : Float32Array.from(samples ?? []);
  digest.update(Buffer.from(view.buffer, view.byteOffset, view.byteLength));
  return digest.digest('hex');
}

function trimSilence(samples) {
  const gate = 1e-4;
  let start = 0;
  let end = samples.length;
  while (start < end && Math.abs(samples[start] ?? 0) <= gate) start += 1;
  while (end > start && Math.abs(samples[end - 1] ?? 0) <= gate) end -= 1;
  return samples.subarray(start, end);
}

function utteranceKey(samples) {
  const trimmed = trimSilence(samples);
  return hashSamples(trimmed.length ? trimmed : samples);
}

function tagAt(view, offset) {
  return String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
}

/** Strict WAV parse. Malformed and header-only files are errors, never completed clips. */
function parseWav(buffer, file) {
  if (!buffer || buffer.length < 12) return { ok: false, error: `${file}: truncated header` };
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  if (tagAt(view, 0) !== 'RIFF' || tagAt(view, 8) !== 'WAVE') return { ok: false, error: `${file}: not RIFF/WAVE` };
  const riffSize = view.getUint32(4, true);
  if (riffSize < 4 || riffSize + 8 > buffer.length + 8) return { ok: false, error: `${file}: RIFF size does not match the file` };
  let offset = 12;
  let fmt = null;
  let data = null;
  while (offset + 8 <= buffer.length) {
    const id = tagAt(view, offset);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (size < 0 || start + size > buffer.length) return { ok: false, error: `${file}: chunk ${id} overruns the file` };
    if (id === 'fmt ') {
      if (size < 16) return { ok: false, error: `${file}: fmt chunk is too small` };
      fmt = {
        format: view.getUint16(start, true),
        channels: view.getUint16(start + 2, true),
        rate: view.getUint32(start + 4, true),
        blockAlign: view.getUint16(start + 12, true),
        bits: view.getUint16(start + 14, true),
      };
    }
    if (id === 'data') data = { start, size };
    offset = start + size + (size % 2);
  }
  if (!fmt) return { ok: false, error: `${file}: missing fmt chunk` };
  if (!data) return { ok: false, error: `${file}: missing data chunk` };
  if (fmt.format !== 1) return { ok: false, error: `${file}: not PCM` };
  if (fmt.channels !== 1 && fmt.channels !== 2) return { ok: false, error: `${file}: unsupported channel count ${fmt.channels}` };
  if (fmt.bits !== 16) return { ok: false, error: `${file}: expected 16-bit PCM` };
  if (fmt.blockAlign !== fmt.channels * 2) return { ok: false, error: `${file}: block align does not match the channel count` };
  if (data.size < fmt.blockAlign || data.size % fmt.blockAlign !== 0) return { ok: false, error: `${file}: empty or mis-sized PCM` };
  if (data.start + data.size > buffer.length) return { ok: false, error: `${file}: data chunk overruns the file` };
  const frames = data.size / fmt.blockAlign;
  const pcm = new Float32Array(frames);
  for (let i = 0; i < frames; i += 1) {
    let sum = 0;
    for (let channel = 0; channel < fmt.channels; channel += 1) {
      sum += view.getInt16(data.start + (i * fmt.channels + channel) * 2, true) / 32768;
    }
    pcm[i] = sum / fmt.channels;
  }
  if (trimSilence(pcm).length === 0 && pcm.length === 0) return { ok: false, error: `${file}: empty PCM` };
  if (fmt.rate === 16_000) return { ok: true, samples: pcm };
  if (fmt.rate % 16_000 !== 0) return { ok: false, error: `${file} is ${fmt.rate} Hz` };
  const box = fmt.rate / 16_000;
  const out = new Float32Array(Math.floor(pcm.length / box));
  if (out.length === 0) return { ok: false, error: `${file}: empty PCM` };
  for (let i = 0; i < out.length; i += 1) {
    let sum = 0;
    for (let k = 0; k < box; k += 1) sum += pcm[i * box + k] ?? 0;
    out[i] = sum / box;
  }
  return { ok: true, samples: out };
}

function failedClip(clip, file, error, synthetic) {
  return {
    file: clip.file,
    path: file,
    takeId: clip.source || clip.takeId || file,
    role: clip.role === 'distractor' ? 'distractor' : 'intended',
    regionsMs: clip.regionsMs ?? [],
    enroll: clip.enroll === true,
    synthetic,
    samples: new Float32Array(),
    rawHash: '',
    utteranceHash: '',
    status: 'error',
    error,
  };
}

function loadClip(folder, clip, synthetic) {
  const file = resolve(folder, clip.file);
  if (!existsSync(file)) return failedClip(clip, file, `missing clip ${file}`, synthetic);
  let buffer;
  try {
    buffer = readFileSync(file);
  } catch (error) {
    return failedClip(clip, file, error instanceof Error ? error.message : String(error), synthetic);
  }
  const parsed = parseWav(buffer, file);
  if (!parsed.ok) return failedClip(clip, file, parsed.error, synthetic);
  const regions = clip.regionsMs ?? (clip.role === 'distractor' ? [] : [[0, (parsed.samples.length / 16_000) * 1000]]);
  return {
    file: clip.file,
    path: file,
    takeId: clip.source || clip.takeId || file,
    role: clip.role === 'distractor' ? 'distractor' : 'intended',
    regionsMs: regions,
    enroll: clip.enroll === true,
    synthetic,
    samples: parsed.samples,
    rawHash: hashSamples(parsed.samples),
    utteranceHash: utteranceKey(parsed.samples),
    status: 'ok',
    error: null,
  };
}

function loadFolder(folder, synthetic) {
  const labelsPath = join(folder, 'labels.json');
  if (!synthetic && !existsSync(labelsPath)) {
    const wavs = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.wav')) : [];
    if (wavs.length === 0) return { clips: [], error: `${folder} has no labels.json` };
    return { clips: [], error: `${folder} has wavs but no labels.json. Refusing to guess which clips are हा.` };
  }
  const spec = synthetic ? { clips: syntheticClips } : JSON.parse(readFileSync(labelsPath, 'utf8'));
  return { clips: (spec.clips ?? []).map((clip) => loadClip(folder, clip, synthetic)), error: null };
}

function splitSets(clips) {
  const enroll = [];
  const test = [];
  for (const clip of clips) {
    if (clip.enroll) enroll.push(clip);
    else test.push(clip);
  }
  return { enroll, test };
}

function findLeakage(enroll, test) {
  const paths = new Set(enroll.map((clip) => clip.path));
  const takes = new Set(enroll.map((clip) => clip.takeId));
  const raw = new Set(enroll.filter((clip) => clip.rawHash).map((clip) => clip.rawHash));
  const uttered = new Set(enroll.filter((clip) => clip.utteranceHash).map((clip) => clip.utteranceHash));
  const clips = [];
  const messages = [];
  for (const clip of test) {
    if (paths.has(clip.path) || takes.has(clip.takeId) || (clip.rawHash && raw.has(clip.rawHash)) || (clip.utteranceHash && uttered.has(clip.utteranceHash))) {
      clips.push(clip);
      messages.push(`Enrollment leakage: ${clip.file} matches an enrollment take after trimming silence.`);
    }
  }
  return { clips, messages };
}

function dropLeaked(clips, leakage) {
  const banned = new Set(leakage.clips);
  return clips.filter((clip) => !banned.has(clip));
}

function distinctEnrollment(enroll) {
  const seen = new Set();
  const vectors = [];
  for (const clip of enroll) {
    if (clip.status !== 'ok' || !clip.utteranceHash || seen.has(clip.utteranceHash)) continue;
    seen.add(clip.utteranceHash);
    vectors.push(clip);
  }
  return {
    sourceFileCount: enroll.filter((clip) => clip.status === 'ok').length,
    enrollmentVectorCount: vectors.length,
    vectors,
    layer3: vectors.length >= 5 ? 'active' : INACTIVE,
  };
}

function selfCheck() {
  const header = Buffer.alloc(36);
  header.write('RIFF', 0);
  header.writeUInt32LE(28, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(16_000, 24);
  if (parseWav(header, 'header-only').ok) throw new Error('self-check accepted a header-only wav');
  const tied = recommend(
    {
      level: { status: 'completed', intendedRecall: 1, distractorFalseAcceptRate: 0.1, missedVocalizations: 0 },
      yamnet: { status: 'completed', intendedRecall: 1, distractorFalseAcceptRate: 0.5, missedVocalizations: 0 },
      personal: { status: 'completed', intendedRecall: 1, distractorFalseAcceptRate: 0.3, missedVocalizations: 0 },
    },
    null,
  );
  if (tied.empirical === 'PASS' || /personal layer cut false accepts/i.test(tied.recommendation)) {
    throw new Error('self-check recommended Personal over Level-only when Level-only had the lower false-accept rate');
  }
  const tone = new Float32Array(1_600);
  for (let i = 0; i < tone.length; i += 1) tone[i] = Math.sin(i / 7) * 0.2;
  const padded = new Float32Array(tone.length + 160);
  padded.set(tone, 0);
  if (utteranceKey(tone) !== utteranceKey(padded)) throw new Error('self-check missed 10 ms of trailing silence');
  const missing = failedClip({ file: 'gone.wav' }, '/no/such.wav', 'missing clip /no/such.wav', true);
  if (missing.status !== 'error') throw new Error('self-check treated a missing file as completed');
}

function percentile(values, p) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[index] ?? null;
}

function overlaps(accept, regions) {
  return regions.some((region) => {
    const start = region[0] ?? 0;
    const end = region[1] ?? start;
    return accept.endMs >= start - 200 && accept.startMs <= end + 200;
  });
}

function matchOneToOne(accepts, regions) {
  const used = new Set();
  let tp = 0;
  for (const region of regions) {
    const index = accepts.findIndex((accept, position) => !used.has(position) && overlaps(accept, [region]));
    if (index >= 0) {
      used.add(index);
      tp += 1;
    }
  }
  return { tp, fn: regions.length - tp, unmatched: accepts.length - used.size };
}

function scoreMode(clips, mode) {
  if (mode === 'personal' && clips.every((clip) => clip.modeStatus?.personal === 'inactive')) {
    return {
      status: INACTIVE,
      tp: null,
      fn: null,
      fp: null,
      tn: null,
      intendedRegions: null,
      distractorClips: null,
      intendedRecall: null,
      distractorFalseAcceptRate: null,
      missedVocalizations: null,
      latency: { p50: null, p95: null, completed: 0, failed: 0 },
      failed: [],
    };
  }
  let tp = 0;
  let fn = 0;
  let fp = 0;
  let tn = 0;
  let intendedRegions = 0;
  let distractorClips = 0;
  const latencies = [];
  const failed = [];
  for (const clip of clips) {
    const status = clip.modeStatus?.[mode] ?? 'error';
    if (status === 'inactive') continue;
    if (status !== 'completed') {
      failed.push({ file: clip.file, status, error: clip.modeError?.[mode] ?? clip.error ?? status });
      continue;
    }
    const accepts = clip.modes?.[mode] ?? [];
    const ms = clip.latencyMs?.[mode];
    if (Number.isFinite(ms)) latencies.push(ms);
    if (clip.role === 'distractor') {
      distractorClips += 1;
      if (accepts.length === 0) tn += 1;
      fp += accepts.length;
      continue;
    }
    const matched = matchOneToOne(accepts, clip.regionsMs);
    intendedRegions += clip.regionsMs.length;
    tp += matched.tp;
    fn += matched.fn;
    fp += matched.unmatched;
  }
  const recall = tp + fn === 0 ? null : tp / (tp + fn);
  const falseAcceptRate = distractorClips === 0 ? null : (distractorClips - tn) / distractorClips;
  return {
    status: failed.length ? 'error' : 'completed',
    tp,
    fn,
    fp,
    tn,
    intendedRegions,
    distractorClips,
    intendedRecall: recall,
    distractorFalseAcceptRate: falseAcceptRate,
    missedVocalizations: fn,
    latency: {
      p50: percentile(latencies, 0.5),
      p95: percentile(latencies, 0.95),
      completed: latencies.length,
      failed: failed.length,
    },
    failed,
  };
}

function deltas(current, base) {
  return {
    recallDelta:
      current?.intendedRecall == null || base?.intendedRecall == null ? null : current.intendedRecall - base.intendedRecall,
    falseAcceptRateDelta:
      current?.distractorFalseAcceptRate == null || base?.distractorFalseAcceptRate == null
        ? null
        : current.distractorFalseAcceptRate - base.distractorFalseAcceptRate,
    missedDelta:
      current?.missedVocalizations == null || base?.missedVocalizations == null
        ? null
        : current.missedVocalizations - base.missedVocalizations,
  };
}

function worseCases(clips) {
  const rows = [];
  for (const clip of clips) {
    if (clip.modeStatus?.level !== 'completed') continue;
    const level = clip.modes?.level?.length ?? 0;
    for (const mode of ['yamnet', 'personal']) {
      if (clip.modeStatus?.[mode] !== 'completed') continue;
      const count = clip.modes?.[mode]?.length ?? 0;
      if (clip.role === 'intended' && count < level) rows.push({ file: clip.file, mode, note: 'missed a vocalization that level-only accepted' });
      if (clip.role === 'distractor' && count > level) rows.push({ file: clip.file, mode, note: 'accepted a distractor that level-only refused' });
    }
  }
  return rows;
}

function finiteRate(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Equal or better recall, including a missed-vocalization regression when both sides counted one. */
function keepsRecall(candidate, simpler) {
  if (!finiteRate(candidate?.intendedRecall) || !finiteRate(simpler?.intendedRecall)) return false;
  if (candidate.intendedRecall < simpler.intendedRecall) return false;
  if (
    finiteRate(candidate.missedVocalizations) &&
    finiteRate(simpler.missedVocalizations) &&
    candidate.missedVocalizations > simpler.missedVocalizations
  ) {
    return false;
  }
  return true;
}

/** A more complex stack must beat this simpler one on false accepts without losing recall. */
function beatsSimpler(candidate, simpler) {
  if (!keepsRecall(candidate, simpler)) return false;
  if (!finiteRate(candidate?.distractorFalseAcceptRate) || !finiteRate(simpler?.distractorFalseAcceptRate)) return false;
  return candidate.distractorFalseAcceptRate < simpler.distractorFalseAcceptRate;
}

export function recommend(realSummary, syntheticSummary) {
  if (!realSummary) {
    const lost = (syntheticSummary?.worseThanSimplerLayer ?? []).some((row) => row.note.startsWith('missed'));
    return {
      empirical: 'INSUFFICIENT REAL-ROOM DATA',
      recommendation: lost
        ? 'Do not approve the YAMNet or personal-layer stack from this run. There is no real-room set. On the synthetic fixtures a higher layer missed vocalizations that Level-only accepted. The harmonic हा stand-in is often classified as music, so Level-only recalls it and Level+YAMNet does not. Keep caregiver confirmation. That recall gap is not a reason to leave the microphone unguarded: a quiet-room level check previously counted 37–39 bursts in two minutes. When the noise model cannot load, voice selection stays off and touch stays available.'
        : 'Do not approve the YAMNet or personal-layer stack from this run. There is no real-room set, so a passing script is not acoustic evidence. Keep caregiver confirmation.',
    };
  }
  const level = realSummary.level;
  const yamnet = realSummary.yamnet;
  const personal = realSummary.personal;
  const measured = [level, yamnet, personal].filter((row) => row && row.status !== INACTIVE);
  const recalls = measured.map((row) => row.intendedRecall).filter(finiteRate);
  if (recalls.length > 0 && Math.max(...recalls) === 0) {
    return {
      empirical: 'INSUFFICIENT_SIGNAL',
      recommendation:
        'On the real-room clips, every measured mode had zero true positives. A higher layer that cuts false accepts without losing that recall has not shown it can hear the intended voice. Do not call this a PASS. Keep caregiver confirmation.',
    };
  }
  const personalActive = personal?.status !== INACTIVE;
  const personalHelps = personalActive && beatsSimpler(personal, level) && beatsSimpler(personal, yamnet);
  const yamnetHelps = beatsSimpler(yamnet, level);
  if (personalHelps) {
    return {
      empirical: 'PASS',
      recommendation:
        'On the real-room clips, adding the personal layer cut false accepts without losing recall against Level-only. That is the better of the three measured settings for this folder. It is not a licence to drop caregiver confirmation.',
    };
  }
  if (yamnetHelps) {
    return {
      empirical: 'PASS',
      recommendation:
        'On the real-room clips, Level+YAMNet is the better measured setting: fewer distractor accepts, and no recall loss against Level-only. Keep caregiver confirmation.',
    };
  }
  return {
    empirical: 'FAIL',
    recommendation:
      'On the real-room clips, the added layers did not beat Level-only on false accepts without losing recall. Prefer the simpler Level-only gate. Keep caregiver confirmation.',
  };
}

function summarise(clips) {
  const summary = {};
  for (const mode of MODES) summary[mode] = scoreMode(clips, mode);
  summary.yamnetVersusLevel = deltas(summary.yamnet, summary.level);
  summary.personalVersusLevel = deltas(summary.personal, summary.level);
  summary.worseThanSimplerLayer = worseCases(clips);
  return summary;
}

function classHistogram(classes) {
  const counts = new Map();
  for (const row of classes ?? []) {
    const label = row?.label ?? '';
    if (!label) continue;
    const item = counts.get(label) ?? { label, count: 0, maxScore: 0 };
    item.count += 1;
    if (Number.isFinite(row.score)) item.maxScore = Math.max(item.maxScore, row.score);
    counts.set(label, item);
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || b.maxScore - a.maxScore);
}

function roomClipReport(clip) {
  return {
    file: clip.file,
    role: clip.role,
    regionsMs: clip.regionsMs,
    classes: classHistogram(clip.classes),
    accepts: {
      level: clip.modes.level.length,
      yamnet: clip.modes.yamnet.length,
      personal: clip.modes.personal.length,
    },
    acceptSpans: {
      level: clip.modes.level,
      yamnet: clip.modes.yamnet,
      personal: clip.modes.personal,
    },
    latencyMs: clip.latencyMs,
    status: clip.modeStatus,
    modeError: clip.modeError,
    error: clip.error,
  };
}

function table(title, summary) {
  const lines = [`${title}`, 'mode | TP | FN | FP | TN | recall | distractor FA | missed | p50 ms | p95 ms | completed | failed'];
  for (const mode of MODES) {
    const row = summary[mode];
    if (row.status === INACTIVE) {
      lines.push(`${mode} | inactive (insufficient enrollment takes)`);
      continue;
    }
    const cell = (value, digits = 2) => (value == null ? '—' : typeof value === 'number' && !Number.isInteger(value) ? value.toFixed(digits) : value);
    lines.push(
      [
        mode,
        cell(row.tp, 0),
        cell(row.fn, 0),
        cell(row.fp, 0),
        cell(row.tn, 0),
        row.intendedRecall == null ? '—' : row.intendedRecall.toFixed(2),
        row.distractorFalseAcceptRate == null ? '—' : row.distractorFalseAcceptRate.toFixed(2),
        cell(row.missedVocalizations, 0),
        row.latency.p50 == null ? '—' : row.latency.p50.toFixed(1),
        row.latency.p95 == null ? '—' : row.latency.p95.toFixed(1),
        row.latency.completed,
        row.latency.failed,
      ].join(' | '),
    );
  }
  return lines.join('\n');
}

function blankModes() {
  return { level: [], yamnet: [], personal: [] };
}

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function runPass(page, payload) {
  return page.evaluate(async (job) => {
    if (job.hang) await new Promise(() => undefined);
    const detectorMod = await import('/src/audio/input/detector.ts');
    const framerMod = await import('/src/audio/input/levelFramer.ts');
    const yamnetMod = await import('/src/audio/input/yamnetClassifier.ts');
    const gateMod = await import('/src/audio/input/cascadeGate.ts');
    const embedMod = await import('/src/audio/input/acousticEmbed.ts');
    const pcmMod = await import('/src/audio/input/pcmCapture.ts');
    const samples = Float32Array.from(job.samples);
    const started = performance.now();
    const framer = new framerMod.LevelFramer();
    // TV-bed हा bursts come from VocalDetector's sustained onset, not a second gate.
    const detector = new detectorMod.VocalDetector({ noiseFloorDb: -60, marginDb: 15 });
    detector.arm();
    const ring = new pcmMod.ContiguousRing(pcmMod.RING_SAMPLES);
    const accepts = [];
    const classes = [];
    let cursor = 0;
    for (let offset = 0; offset < samples.length; offset += 320) {
      const chunk = samples.subarray(offset, Math.min(samples.length, offset + 320));
      ring.push(chunk);
      cursor += chunk.length;
      for (const frame of framer.push(chunk, 0)) {
        for (const event of detector.push(frame)) {
          if (event.type !== 'burst') continue;
          if (job.mode === 'level') {
            accepts.push({ startMs: event.start, endMs: event.end });
            continue;
          }
          const contiguous = ring.contiguous();
          const local = pcmMod.extractLocalPeakSlice(
            contiguous,
            cursor - contiguous.length,
            Math.floor((event.start / 1000) * 16000),
            Math.ceil(((event.end + 20) / 1000) * 16000),
            pcmMod.SLICE_SAMPLES,
          );
          const slice = local.samples;
          const usable = slice && yamnetMod.hasUsablePcm(slice) ? slice : null;
          const reading = !usable
            ? yamnetMod.unavailableReading('pcm')
            : job.yamnetReady
              ? yamnetMod.classifySlice(usable)
              : yamnetMod.unavailableReading();
          const steadyVowel = reading.topClass === 'Music' && usable ? gateMod.steadyVoicedTone(usable) : false;
          const rejected = reading.status === 'ready' && gateMod.burstRejection(reading.topClass, steadyVowel, reading.top) !== null;
          let score = null;
          if (job.mode === 'personal' && job.layer3 && !rejected && reading.status === 'ready' && usable) {
            score = embedMod.topKCosineScore(embedMod.acousticEmbedding(usable), job.enroll);
          }
          const decision = gateMod.decideCascade({
            yamnetStatus: reading.status,
            topClass: reading.topClass,
            personalEnabled: job.mode === 'personal' && job.layer3,
            enrolled: job.layer3 ? job.enroll.length : 0,
            score,
            threshold: job.threshold,
            steadyVowel,
            classes: reading.top,
          });
          if (reading.topClass) classes.push({ label: reading.topClass, score: reading.top?.[0]?.score ?? null });
          if (decision.accepted) accepts.push({ startMs: event.start, endMs: event.end });
        }
      }
    }
    return { accepts, classes, ms: performance.now() - started };
  }, payload);
}

function isTimeout(error) {
  return String(error?.message ?? error).includes('timeout');
}

async function openEvalPage(browser, port, fault) {
  const page = await browser.newPage();
  if (fault === 'yamnet-503') {
    await page.route('**/models/yamnet/**', (route) => route.fulfill({ status: 503, body: 'unavailable' }));
  }
  if (fault === 'yamnet-stall') {
    await page.route('**/models/yamnet/**', async (route) => {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 60_000);
        page.once('close', () => {
          clearTimeout(timer);
          resolve();
        });
      });
      await route.abort().catch(() => undefined);
    });
  }
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  return page;
}

async function readYamnetStatus(page) {
  const pending = page.evaluate(async () => {
    const yamnetMod = await import('/src/audio/input/yamnetClassifier.ts');
    return yamnetMod.ensureYamnet();
  });
  try {
    return await withTimeout(pending, 25_000);
  } catch (error) {
    pending.catch(() => undefined);
    return isTimeout(error) ? 'timeout' : 'unavailable';
  }
}

async function scoreInBrowser(clips, enrollment, fault) {
  const playable = clips.filter((clip) => clip.status === 'ok');
  const rows = new Map();
  for (const clip of clips) {
    rows.set(clip.file, {
      file: clip.file,
      modes: blankModes(),
      latencyMs: {},
      classes: [],
      modeStatus: {
        level: clip.status === 'ok' ? 'pending' : 'error',
        yamnet: clip.status === 'ok' ? 'pending' : 'error',
        personal: enrollment.layer3 === 'active' ? (clip.status === 'ok' ? 'pending' : 'error') : 'inactive',
      },
      modeError: clip.status === 'ok' ? {} : { level: clip.error, yamnet: clip.error, personal: clip.error },
    });
  }
  const pack = (yamnetStatus, threshold) => ({
    yamnetStatus,
    threshold,
    enrollTakes: enrollment.enrollmentVectorCount,
    results: [...rows.values()],
  });
  if (playable.length === 0) return pack('skipped', null);

  const vite = await createVite({
    server: { host: '127.0.0.1', port: 5199, strictPort: false },
    logLevel: 'error',
  });
  await vite.listen();
  const address = vite.httpServer?.address();
  const port = typeof address === 'object' && address ? address.port : 5199;
  const browser = await chromium.launch({ channel: 'chrome', headless: true }).catch(() => chromium.launch({ headless: true }));
  let yamnetStatus = 'unavailable';
  let threshold = null;
  let page = null;
  const markModelRows = (reason) => {
    for (const clip of playable) {
      const row = rows.get(clip.file);
      if (row.modeStatus.yamnet === 'pending') {
        row.modeStatus.yamnet = 'error';
        row.modeError.yamnet = reason;
      }
      if (row.modeStatus.personal === 'pending') {
        row.modeStatus.personal = 'error';
        row.modeError.personal = reason;
      }
    }
  };
  try {
    page = await openEvalPage(browser, port, fault);
    for (const clip of playable) {
      const row = rows.get(clip.file);
      const pending = runPass(page, {
        samples: Array.from(clip.samples),
        mode: 'level',
        yamnetReady: false,
        layer3: false,
        enroll: [],
        threshold: null,
        hang: false,
      });
      try {
        const level = await withTimeout(pending, 20_000);
        row.modes.level = level.accepts;
        row.latencyMs.level = level.ms;
        row.modeStatus.level = 'completed';
      } catch (error) {
        pending.catch(() => undefined);
        row.modeStatus.level = isTimeout(error) ? 'timeout' : 'error';
        row.modeError.level = String(error?.message ?? error);
        if (isTimeout(error)) {
          await page.close().catch(() => undefined);
          page = await openEvalPage(browser, port, fault);
        }
      }
    }

    yamnetStatus = await readYamnetStatus(page);
    if (yamnetStatus === 'timeout') {
      await page.close().catch(() => undefined);
      page = null;
      markModelRows('model_load_timeout');
      return pack(yamnetStatus, null);
    }
    if (yamnetStatus !== 'ready') {
      markModelRows(`YAMNet ${yamnetStatus}`);
      return pack(yamnetStatus, null);
    }

    let enrollVectors = [];
    if (enrollment.layer3 === 'active') {
      try {
        const built = await page.evaluate(async (packed) => {
          const embedMod = await import('/src/audio/input/acousticEmbed.ts');
          const pcmMod = await import('/src/audio/input/pcmCapture.ts');
          const vectors = packed.map((samples) => {
            const slice = pcmMod.extractPeakCenteredSlice(Float32Array.from(samples), pcmMod.SLICE_SAMPLES);
            return Array.from(embedMod.acousticEmbedding(slice));
          });
          return { vectors, threshold: embedMod.computeLeaveOneOutThreshold(vectors) };
        }, enrollment.vectors.map((clip) => Array.from(clip.samples)));
        enrollVectors = built.vectors;
        threshold = built.threshold;
      } catch (error) {
        markModelRows(`enrollment ${String(error?.message ?? error)}`);
        return pack('unavailable', null);
      }
    }

    let hangsLeft = fault === 'timeout' ? 1 : 0;
    for (const clip of playable) {
      const row = rows.get(clip.file);
      const hang = hangsLeft > 0;
      if (hang) hangsLeft -= 1;
      const pending = runPass(page, {
        samples: Array.from(clip.samples),
        mode: 'yamnet',
        yamnetReady: true,
        layer3: false,
        enroll: [],
        threshold: null,
        hang,
      });
      let yamnetOk = false;
      try {
        const yamnet = await withTimeout(pending, hang ? 1_500 : 20_000);
        row.modes.yamnet = yamnet.accepts;
        row.latencyMs.yamnet = yamnet.ms;
        row.classes = yamnet.classes;
        row.modeStatus.yamnet = 'completed';
        yamnetOk = true;
      } catch (error) {
        pending.catch(() => undefined);
        const timedOut = isTimeout(error);
        row.modeStatus.yamnet = timedOut ? 'timeout' : 'error';
        row.modeError.yamnet = String(error?.message ?? error);
        if (timedOut) {
          await page.close().catch(() => undefined);
          page = await openEvalPage(browser, port, fault);
          const restored = await readYamnetStatus(page);
          if (restored !== 'ready') {
            yamnetStatus = restored === 'timeout' ? 'timeout' : 'unavailable';
            markModelRows(restored === 'timeout' ? 'model_load_timeout' : `YAMNet ${restored}`);
            break;
          }
        }
      }
      if (enrollment.layer3 !== 'active') continue;
      if (!yamnetOk) {
        row.modeStatus.personal = 'error';
        row.modeError.personal = row.modeStatus.yamnet === 'timeout' ? 'not_attempted' : (row.modeError.yamnet ?? 'error');
        continue;
      }
      const personalPending = runPass(page, {
        samples: Array.from(clip.samples),
        mode: 'personal',
        yamnetReady: true,
        layer3: true,
        enroll: enrollVectors,
        threshold,
        hang: false,
      });
      try {
        const personal = await withTimeout(personalPending, 20_000);
        row.modes.personal = personal.accepts;
        row.latencyMs.personal = personal.ms;
        row.modeStatus.personal = 'completed';
      } catch (error) {
        personalPending.catch(() => undefined);
        const timedOut = isTimeout(error);
        row.modeStatus.personal = timedOut ? 'timeout' : 'error';
        row.modeError.personal = String(error?.message ?? error);
        if (timedOut) {
          await page.close().catch(() => undefined);
          page = await openEvalPage(browser, port, fault);
          const restored = await readYamnetStatus(page);
          if (restored !== 'ready') {
            yamnetStatus = restored === 'timeout' ? 'timeout' : 'unavailable';
            markModelRows(restored === 'timeout' ? 'model_load_timeout' : `YAMNet ${restored}`);
            break;
          }
        }
      }
    }
  } finally {
    await browser.close().catch(() => undefined);
    await vite.close();
  }
  return pack(yamnetStatus === 'ready' ? 'ready' : yamnetStatus, threshold);
}

function attach(clips, browser) {
  const byFile = new Map((browser?.results ?? []).map((row) => [row.file, row]));
  return clips.map((clip) => {
    const row = byFile.get(clip.file);
    return {
      ...clip,
      samples: undefined,
      modes: row?.modes ?? blankModes(),
      latencyMs: row?.latencyMs ?? {},
      classes: row?.classes ?? [],
      modeStatus: row?.modeStatus ?? { level: 'error', yamnet: 'error', personal: 'error' },
      modeError: row?.modeError ?? {},
      error: clip.error,
    };
  });
}

function modeProblems(clips) {
  const problems = [];
  for (const clip of clips) {
    for (const mode of MODES) {
      const status = clip.modeStatus?.[mode];
      if (status === 'inactive') continue;
      if (status === 'completed') continue;
      const reason = clip.modeError?.[mode];
      problems.push(`${clip.file} ${mode} ${status ?? 'missing'}${reason ? ` (${reason})` : ''}`);
    }
  }
  return problems;
}

function loadProblems(label, clips) {
  return clips.filter((clip) => clip.status !== 'ok').map((clip) => `${label} ${clip.file}: ${clip.error ?? 'error'}`);
}

function modelProblem(label, status) {
  if (!status || status === 'ready' || status === 'skipped') return [];
  return [`${label} ${status}`];
}

selfCheck();

function runningAsCli() {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return import.meta.url === pathToFileURL(realpathSync(entry)).href;
  } catch {
    return false;
  }
}

async function main() {
const fault = arg('--fault') ?? '';
const roomDir = arg('--room');
const outPath = arg('--out');
const fixtureDir = resolve('tests/fixtures/audio');
const syntheticLoad = loadFolder(fixtureDir, true);
let synthetic = syntheticLoad.clips;
if (fault === 'bad-wav') {
  synthetic = synthetic.concat(
    failedClip({ file: 'header-only.wav', role: 'intended', regionsMs: [[0, 100]] }, 'header-only.wav', 'header-only wav', true),
  );
}
if (fault === 'missing') {
  synthetic = synthetic.concat(loadClip(fixtureDir, { file: 'does-not-exist.wav', role: 'intended' }, true));
}
const split = splitSets(synthetic);
if (fault === 'leak') {
  const source = split.enroll.find((clip) => clip.status === 'ok');
  if (source) {
    const padded = new Float32Array(source.samples.length + 160);
    padded.set(source.samples, 0);
    split.test.push({
      ...source,
      file: 'leak-silence-pad.wav',
      path: `${source.path}#pad`,
      takeId: `${source.takeId}#pad`,
      enroll: false,
      samples: padded,
      rawHash: hashSamples(padded),
      utteranceHash: utteranceKey(padded),
    });
  }
}
const leakage = findLeakage(split.enroll, split.test);
const enrollment = distinctEnrollment(split.enroll);
const scoredTest = dropLeaked(split.test, leakage);

const roomLoad = roomDir ? loadFolder(resolve(roomDir), false) : { clips: [], error: null };
const roomSplit = splitSets(roomLoad.clips);
const roomLeakage = roomDir ? findLeakage(roomSplit.enroll, roomSplit.test) : { clips: [], messages: [] };
const roomEnrollment = distinctEnrollment(roomSplit.enroll);
const roomCandidates = dropLeaked(roomSplit.test, roomLeakage);

const browser = await scoreInBrowser(scoredTest, enrollment, fault);
const roomBrowser = roomCandidates.length > 0 ? await scoreInBrowser(roomCandidates, roomEnrollment, fault) : null;
const syntheticScored = attach(scoredTest, browser);
const roomScored = roomBrowser ? attach(roomCandidates, roomBrowser) : [];
const syntheticSummary = summarise(syntheticScored);
const realSummary = roomScored.length > 0 ? summarise(roomScored) : null;
const extra = [syntheticLoad.error, roomLoad.error].filter(Boolean);
const problems = [
  ...leakage.messages,
  ...roomLeakage.messages,
  ...extra,
  ...modelProblem('yamnet', browser.yamnetStatus),
  ...modelProblem('room yamnet', roomBrowser?.yamnetStatus),
  ...modeProblems(syntheticScored),
  ...modeProblems(roomScored),
  ...loadProblems('enrollment', split.enroll),
  ...loadProblems('room enrollment', roomSplit.enroll),
  ...loadProblems('synthetic', split.test),
  ...loadProblems('room', roomSplit.test),
];
const harness = problems.length === 0 ? 'PASS' : 'FAIL';
const leaked = leakage.messages.length > 0 || roomLeakage.messages.length > 0;
const verdict = harness !== 'PASS' || leaked
  ? { empirical: 'INVALID_RUN', recommendation: 'NONE' }
  : recommend(realSummary, syntheticSummary);

const report = {
  label: SYNTHETIC,
  harnessExecution: harness,
  empiricalAcousticPerformance: verdict.empirical,
  recommendation: verdict.recommendation,
  yamnetStatus: browser.yamnetStatus,
  problems,
  personalEnrollment: {
    sourceFileCount: enrollment.sourceFileCount,
    enrollmentVectorCount: enrollment.enrollmentVectorCount,
    layer3: enrollment.layer3,
    files: split.enroll.map((clip) => clip.file),
    threshold: browser.threshold,
    heldOut: split.test.map((clip) => clip.file),
  },
  synthetic: {
    label: SYNTHETIC,
    summary: syntheticSummary,
    clips: syntheticScored.map((clip) => ({
      file: clip.file,
      role: clip.role,
      regionsMs: clip.regionsMs,
      classes: clip.classes,
      accepts: { level: clip.modes.level.length, yamnet: clip.modes.yamnet.length, personal: clip.modes.personal.length },
      latencyMs: clip.latencyMs,
      status: clip.modeStatus,
      modeError: clip.modeError,
      error: clip.error,
    })),
  },
  realRoom: realSummary
    ? {
        folder: resolve(roomDir),
        yamnetStatus: roomBrowser?.yamnetStatus ?? null,
        enrollment: {
          sourceFileCount: roomEnrollment.sourceFileCount,
          enrollmentVectorCount: roomEnrollment.enrollmentVectorCount,
          layer3: roomEnrollment.layer3,
          files: roomSplit.enroll.map((clip) => clip.file),
          threshold: roomBrowser?.threshold ?? null,
          heldOut: roomSplit.test.map((clip) => clip.file),
        },
        leakage: roomLeakage.messages,
        summary: realSummary,
        clips: roomScored.map(roomClipReport),
      }
    : null,
};

console.log(SYNTHETIC);
console.log(table('Synthetic fixtures', syntheticSummary));
if (realSummary) console.log(`\n${table('Real-room clips', realSummary)}`);
console.log(`\nLayer 3: ${enrollment.layer3} (source files ${enrollment.sourceFileCount}, vectors ${enrollment.enrollmentVectorCount})`);
if (roomDir) {
  console.log(
    `Room layer 3: ${roomEnrollment.layer3} (source files ${roomEnrollment.sourceFileCount}, vectors ${roomEnrollment.enrollmentVectorCount}, threshold ${roomBrowser?.threshold ?? 'null'})`,
  );
  console.log(`Room enroll files: ${roomSplit.enroll.map((clip) => clip.file).join(', ') || '(none)'}`);
  console.log(`Room held-out files: ${roomSplit.test.map((clip) => clip.file).join(', ') || '(none)'}`);
}
console.log(`Harness execution: ${harness}`);
console.log(`Empirical acoustic performance: ${verdict.empirical}`);
console.log(verdict.recommendation);
if (syntheticSummary.worseThanSimplerLayer.length > 0) {
  console.log('\nCases where a higher layer did worse than a simpler one:');
  for (const row of syntheticSummary.worseThanSimplerLayer) console.log(`- ${row.file} ${row.mode}: ${row.note}`);
}
if (realSummary?.worseThanSimplerLayer.length > 0) {
  console.log('\nReal-room cases where a higher layer did worse than a simpler one:');
  for (const row of realSummary.worseThanSimplerLayer) console.log(`- ${row.file} ${row.mode}: ${row.note}`);
}
if (roomScored.length > 0) {
  console.log('\nReal-room clip accepts and top classes:');
  for (const clip of roomScored) {
    const top = classHistogram(clip.classes)
      .slice(0, 3)
      .map((row) => `${row.label} x${row.count}`)
      .join(', ');
    const counts = ['level', 'yamnet', 'personal'].map((mode) => `${mode}=${clip.modes[mode].length}`).join(' ');
    console.log(`- ${clip.file} [${clip.role}] ${counts}${top ? ` | ${top}` : ''}`);
  }
}
if (problems.length > 0) {
  console.log('\nHarness problems:');
  for (const problem of problems) console.log(`- ${problem}`);
}
if (outPath) {
  mkdirSync(dirname(resolve(outPath)), { recursive: true });
  writeFileSync(resolve(outPath), `${JSON.stringify(report, null, 2)}\n`);
  console.log(`\nWrote ${resolve(outPath)}`);
}
if (harness === 'FAIL') process.exitCode = 1;
}

if (runningAsCli()) await main();
