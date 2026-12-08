/**
 * Prepare the gitignored real-room set for scripts/eval-cascade.mjs.
 *
 * Reads local-eval-audio/<session>/labels.json. Prints anonymized ids only.
 * Converts with ffmpeg argv (no shell). Splits enrollment takes out of a
 * single source file. Does not score the cascade and does not copy takes
 * into a held-out file.
 *
 *   node scripts/prep-real-room.mjs
 *   node scripts/prep-real-room.mjs --root local-eval-audio/real-room-20261208
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const FRAME = 320;
const RATE = 16_000;
const FRAME_MS = 20;
/**
 * TV-off close-mic peaks sit near -11 to -22 dBFS and the room is near -64.
 * -35 keeps those vocalizations, including the softer ones, and rejects bumps
 * at -40 dB and below. A dip under 100 ms does not split one vocalization.
 */
const QUIET_ROOM_GATE_DB = -35;
/** TV-on household bed is near -30 dBFS, so -35 cannot separate a vocalization from the TV. */
const TV_EXCURSION_DB = -20;
const TV_BED_OVER_P20_DB = 8;
const QUIET_FRAME_MAX_DB = -55;
const MIN_REGION_MS = 80;
const HANG_MS = 100;
const TAKE_PAD_SEC = 0.08;
const LONG_GAP_MS = 60;
const LONG_SOUND_MS = 2000;
const BURST_CEILING_MS = 1500;
const UNCALIBRATED_WARMUP_MS = 300;

const SPEAKERS = new Set(['beneficiary-01', 'household-01', 'room']);
const KINDS = new Set(['intended_ha', 'sustained_call_bell', 'other_speaker_ha', 'cough_throat', 'tv_fan']);
const ROLES = new Set([
  'beneficiary_enroll_primary',
  'beneficiary_test',
  'call_bell_eval',
  'cross_speaker_neg',
  'distractor_neg',
]);
const SPEECH_KINDS = new Set(['intended_ha', 'sustained_call_bell', 'other_speaker_ha']);

function arg(name) {
  const index = process.argv.indexOf(name);
  if (index >= 0) return process.argv[index + 1];
  const prefixed = process.argv.find((item) => item.startsWith(`${name}=`));
  return prefixed ? prefixed.slice(name.length + 1) : undefined;
}

function nfc(value) {
  return value.normalize('NFC');
}

function run(command, args) {
  try {
    return execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    const stderr = error?.stderr?.toString?.() ?? '';
    throw new Error(`${command} failed (${error?.status ?? 'error'}): ${stderr.slice(0, 400)}`);
  }
}

function sha256(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

function percentile(values, p) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[index] ?? null;
}

function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? null;
  return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

function probe(file) {
  const raw = run('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration,format_name:stream=codec_name,codec_type,sample_rate,channels',
    '-of',
    'json',
    file,
  ]);
  const json = JSON.parse(raw);
  const stream = (json.streams ?? []).find((item) => item.codec_type === 'audio');
  if (!stream) throw new Error('ffprobe found no audio stream');
  return {
    formatName: json.format?.format_name ?? '',
    codec: stream.codec_name ?? '',
    sampleRate: Number(stream.sample_rate),
    channels: Number(stream.channels),
    durationSec: Number(json.format?.duration),
  };
}

function convert(source, dest) {
  run('ffmpeg', [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-i',
    source,
    '-map_metadata',
    '-1',
    '-fflags',
    '+bitexact',
    '-ac',
    '1',
    '-ar',
    String(RATE),
    '-sample_fmt',
    's16',
    '-c:a',
    'pcm_s16le',
    '-flags:a',
    '+bitexact',
    dest,
  ]);
}

function readWav(file) {
  const buffer = readFileSync(file);
  if (buffer.length < 12) throw new Error(`truncated wav for ${basename(file)}`);
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const tag = (offset) =>
    String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error(`not RIFF/WAVE for ${basename(file)}`);
  let offset = 12;
  let fmt = null;
  let data = null;
  while (offset + 8 <= buffer.length) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + size > buffer.length) throw new Error(`wav chunk overruns ${basename(file)}`);
    if (id === 'fmt ') {
      fmt = {
        format: view.getUint16(start, true),
        channels: view.getUint16(start + 2, true),
        rate: view.getUint32(start + 4, true),
        bits: view.getUint16(start + 14, true),
      };
    }
    if (id === 'data') data = { start, size };
    offset = start + size + (size % 2);
  }
  if (!fmt || !data) throw new Error(`wav missing fmt/data for ${basename(file)}`);
  if (fmt.format !== 1 || fmt.channels !== 1 || fmt.bits !== 16 || fmt.rate !== RATE) {
    throw new Error(`${basename(file)} is ${fmt.rate} Hz ${fmt.channels}ch ${fmt.bits}-bit format ${fmt.format}`);
  }
  const frames = data.size / 2;
  const samples = new Int16Array(frames);
  for (let i = 0; i < frames; i += 1) samples[i] = view.getInt16(data.start + i * 2, true);
  return samples;
}

function writeWav(file, samples) {
  const dataSize = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(RATE, 24);
  buffer.writeUInt32LE(RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples.length; i += 1) buffer.writeInt16LE(samples[i], 44 + i * 2);
  writeFileSync(file, buffer);
}

function toFloat(samples) {
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) out[i] = (samples[i] ?? 0) / 32768;
  return out;
}

function frameEnergy(samples) {
  const frames = [];
  for (let i = 0; i + FRAME <= samples.length; i += FRAME) {
    let sum = 0;
    for (let k = 0; k < FRAME; k += 1) {
      const value = samples[i + k] ?? 0;
      sum += value * value;
    }
    const rms = Math.sqrt(sum / FRAME);
    frames.push({
      sample: i,
      t: (i / RATE) * 1000,
      db: 20 * Math.log10(rms + 1e-9),
    });
  }
  return frames;
}

function gateFor(entry, p20) {
  if (entry.kind === 'tv_fan') return p20 + TV_BED_OVER_P20_DB;
  if (entry.tv === 'on' && entry.kind === 'other_speaker_ha') return TV_EXCURSION_DB;
  return QUIET_ROOM_GATE_DB;
}

/**
 * Regions where the frame level stays at or above `gateDb`.
 * A drop shorter than 100 ms stays inside the same region. Regions shorter
 * than 80 ms are returned separately and are not labeled as vocalizations.
 */
function segment(samples, gateDb) {
  const frames = frameEnergy(toFloat(samples));
  if (frames.length === 0) throw new Error('no audio frames');
  const dbs = frames.map((frame) => frame.db);
  const found = [];
  let open = null;
  let belowMs = 0;
  for (const frame of frames) {
    if (frame.db >= gateDb) {
      if (!open) {
        open = {
          startSample: frame.sample,
          endSample: frame.sample + FRAME,
          startMs: frame.t,
          endMs: frame.t + FRAME_MS,
          peakDb: frame.db,
        };
      } else {
        open.endSample = frame.sample + FRAME;
        open.endMs = frame.t + FRAME_MS;
        if (frame.db > open.peakDb) open.peakDb = frame.db;
      }
      belowMs = 0;
    } else if (open) {
      belowMs += FRAME_MS;
      if (belowMs >= HANG_MS) {
        found.push(open);
        open = null;
        belowMs = 0;
      }
    }
  }
  if (open) found.push(open);
  const droppedShort = [];
  const regions = [];
  for (const region of found) {
    const durationMs = region.endMs - region.startMs;
    const row = presentRegion({ ...region, durationMs, mergedParts: 1 });
    if (durationMs < MIN_REGION_MS) droppedShort.push(row);
    else regions.push(row);
  }
  return {
    gateDb: round1(gateDb),
    floorDb: round1(percentile(dbs, 0.2)),
    p50Db: round1(percentile(dbs, 0.5)),
    p90Db: round1(percentile(dbs, 0.9)),
    maxDb: round1(Math.max(...dbs)),
    regions,
    droppedShort,
    frames,
  };
}

function presentRegion(region) {
  return {
    startMs: Math.round(region.startMs),
    endMs: Math.round(region.endMs),
    durationMs: Math.round(region.durationMs),
    peakDb: round1(region.peakDb),
    startSample: region.startSample,
    endSample: region.endSample,
    mergedParts: region.mergedParts ?? 1,
  };
}

function loadManifest(file) {
  const spec = JSON.parse(readFileSync(file, 'utf8'));
  const files = spec.files;
  if (!Array.isArray(files) || files.length !== 13) throw new Error('manifest must list exactly 13 files');
  const wavs = new Set();
  const sources = new Set();
  for (const entry of files) {
    for (const key of ['source', 'speaker', 'kind', 'tv', 'role', 'wav']) {
      if (typeof entry[key] !== 'string' || entry[key].length === 0) throw new Error(`manifest entry missing ${key}`);
    }
    if (!SPEAKERS.has(entry.speaker)) throw new Error(`bad speaker on ${entry.wav}`);
    if (!KINDS.has(entry.kind)) throw new Error(`bad kind on ${entry.wav}`);
    if (entry.tv !== 'on' && entry.tv !== 'off') throw new Error(`bad tv flag on ${entry.wav}`);
    if (!ROLES.has(entry.role)) throw new Error(`bad role on ${entry.wav}`);
    if (!/^[a-z0-9_]+\.wav$/.test(entry.wav)) throw new Error(`wav name is not anonymized ascii: ${entry.wav}`);
    if (basename(entry.source) !== entry.source || entry.source.includes('..')) throw new Error(`bad source name for ${entry.wav}`);
    if (wavs.has(entry.wav) || sources.has(nfc(entry.source))) throw new Error(`duplicate manifest id ${entry.wav}`);
    wavs.add(entry.wav);
    sources.add(nfc(entry.source));
  }
  return files;
}

function finishRun(run) {
  const clockMs = round1(run.endMs - run.startMs);
  const spanMs = round1(clockMs + FRAME_MS);
  return {
    startMs: round1(run.startMs),
    endMs: round1(run.endMs),
    clockMs,
    spanMs,
    peakDb: round1(run.peakDb),
    aboveBurstCeiling: spanMs > BURST_CEILING_MS,
    clockReachesLongSound: clockMs >= LONG_SOUND_MS,
  };
}

/** Continuous above-threshold time on the detector's own per-frame threshold. */
function runsFrom(frames, ignoreBeforeMs) {
  const runs = [];
  let run = null;
  let lastAbove = null;
  for (const frame of frames) {
    if (frame.t < ignoreBeforeMs) continue;
    if (frame.above) {
      if (!run || (lastAbove !== null && frame.t - lastAbove > LONG_GAP_MS)) {
        if (run) runs.push(finishRun(run));
        run = { startMs: frame.t, endMs: frame.t, peakDb: frame.db };
      } else {
        run.endMs = frame.t;
        run.peakDb = Math.max(run.peakDb, frame.db);
      }
      lastAbove = frame.t;
    } else if (run && lastAbove !== null && frame.t - lastAbove > LONG_GAP_MS) {
      runs.push(finishRun(run));
      run = null;
      lastAbove = null;
    }
  }
  if (run) runs.push(finishRun(run));
  return runs;
}

function measureHold(VocalDetector, LevelFramer, samples, options, warmupMs) {
  const framer = new LevelFramer();
  const detector = new VocalDetector(options);
  detector.arm();
  const frames = [];
  const events = [];
  for (const frame of framer.push(samples, 0)) {
    for (const event of detector.push(frame)) {
      if (event.type === 'level') {
        frames.push({
          t: frame.t,
          db: event.db,
          thresholdDb: event.thresholdDb,
          above: event.db >= event.thresholdDb,
        });
      } else {
        events.push(event);
      }
    }
  }
  return {
    warmupMs,
    floorDb: round1(detector.floorDb()),
    thresholdDb: round1(detector.thresholdDb()),
    acousticRuns: runsFrom(frames, 0),
    longSoundClockRuns: runsFrom(frames, warmupMs),
    events: events.map((event) => ({ ...event })),
  };
}

function cutBounds(samples, regions, index) {
  const region = regions[index];
  const prev = regions[index - 1];
  const next = regions[index + 1];
  const pad = Math.round(TAKE_PAD_SEC * RATE);
  let start = Math.max(0, region.startSample - pad);
  let end = Math.min(samples.length, region.endSample + pad);
  if (prev) start = Math.max(start, Math.floor((prev.endSample + region.startSample) / 2));
  if (next) end = Math.min(end, Math.ceil((region.endSample + next.startSample) / 2));
  if (end <= start) {
    start = region.startSample;
    end = Math.max(region.endSample, start + 1);
  }
  return { start, end };
}

function takeWavName(wav, index) {
  const stem = wav.replace(/\.wav$/, '');
  return `${stem}_t${String(index + 1).padStart(2, '0')}.wav`;
}

function writeTakes(wavDir, entry) {
  const takes = [];
  for (let index = 0; index < entry.regions.length; index += 1) {
    const name = takeWavName(entry.wav, index);
    const bounds = cutBounds(entry.samples, entry.regions, index);
    const slice = entry.samples.subarray(bounds.start, bounds.end);
    const dest = resolve(wavDir, 'takes', name);
    writeWav(dest, slice);
    const region = entry.regions[index];
    const startMs = Math.max(0, Math.round(((region.startSample - bounds.start) / RATE) * 1000));
    const endMs = Math.max(startMs + 1, Math.round(((region.endSample - bounds.start) / RATE) * 1000));
    takes.push({
      wav: name,
      sourceWav: entry.wav,
      takeId: name.replace(/\.wav$/, ''),
      sha256: sha256(dest),
      startMs: region.startMs,
      endMs: region.endMs,
      durationMs: region.durationMs,
      peakDb: region.peakDb,
      regionsMs: [[startMs, endMs]],
    });
  }
  return takes;
}

function clip(file, role, regionsMs, enroll) {
  const base = file.split('/').pop() ?? file;
  return {
    file,
    role,
    regionsMs,
    enroll,
    takeId: base.replace(/\.wav$/, ''),
  };
}

function regionsOf(entry) {
  return entry.regions.map((region) => [region.startMs, region.endMs]);
}

function assertDisjoint(label, enrollSources, testWavs) {
  const overlap = testWavs.filter((wav) => enrollSources.includes(wav));
  if (overlap.length > 0) throw new Error(`${label} uses ${overlap.join(', ')} on both sides of the split`);
}

function chooseCodecSources(files) {
  const ranked = files
    .filter((entry) => entry.speaker === 'beneficiary-01' && entry.kind === 'intended_ha' && entry.extension === 'm4a')
    .sort((a, b) => b.regions.length - a.regions.length || a.wav.localeCompare(b.wav));
  if (ranked.length === 0) return [];
  if (ranked[0].regions.length >= 5) return [ranked[0]];
  const chosen = [];
  let total = 0;
  for (const entry of ranked) {
    if (total >= 5) break;
    chosen.push(entry);
    total += entry.regions.length;
  }
  return chosen;
}

function manifestFor(benchDir, clips) {
  mkdirSync(benchDir, { recursive: true });
  const body = { clips };
  writeFileSync(resolve(benchDir, 'labels.json'), `${JSON.stringify(body, null, 2)}\n`);
}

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
  const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const root = resolve(repoRoot, arg('--root') ?? 'local-eval-audio/real-room-20261208');
  const rel = relative(repoRoot, root);
  if (rel.split(sep)[0] !== 'local-eval-audio' || rel.split(sep).includes('..')) {
    throw new Error('root must stay under local-eval-audio');
  }
  const manifestPath = resolve(root, 'labels.json');
  const rawDir = resolve(root, 'raw');
  const wavDir = resolve(root, 'wav');
  if (!existsSync(manifestPath)) throw new Error('missing labels.json in the session root');
  const manifest = loadManifest(manifestPath);
  const rawFiles = new Map();
  for (const name of readdirSync(rawDir)) {
    if (name.startsWith('.')) continue;
    rawFiles.set(nfc(name), name);
  }
  if (rawFiles.size !== 13) throw new Error(`raw folder has ${rawFiles.size} files, expected 13`);

  const entries = manifest.map((entry) => {
    const actual = rawFiles.get(nfc(entry.source));
    if (!actual) throw new Error(`missing raw audio for ${entry.wav}`);
    const extension = actual.split('.').pop()?.toLowerCase() ?? '';
    if (extension !== 'mp3' && extension !== 'm4a') throw new Error(`${entry.wav} is not mp3 or m4a`);
    return { ...entry, rawName: actual, extension, rawPath: resolve(rawDir, actual) };
  });
  const seenRaw = new Set(entries.map((entry) => entry.rawName));
  for (const name of rawFiles.values()) {
    if (!seenRaw.has(name)) throw new Error('raw folder has an unlabeled audio file');
  }

  console.log('sha256 source-bytes container codec rate channels durationSec wav');
  const hashes = new Map();
  for (const entry of entries) {
    entry.sha256 = sha256(entry.rawPath);
    entry.probe = probe(entry.rawPath);
    if (hashes.has(entry.sha256)) {
      throw new Error(`byte-identical sources ${entry.wav} and ${hashes.get(entry.sha256)}`);
    }
    hashes.set(entry.sha256, entry.wav);
    const meta = entry.probe;
    console.log(
      [
        entry.sha256,
        meta.formatName,
        meta.codec,
        `${meta.sampleRate}Hz`,
        `${meta.channels}ch`,
        meta.durationSec.toFixed(3),
        entry.wav,
      ].join(' '),
    );
  }
  console.log(`source files ${entries.length}; unique sha256 ${hashes.size}; byte-duplicate pairs 0`);

  mkdirSync(wavDir, { recursive: true });
  mkdirSync(resolve(wavDir, 'takes'), { recursive: true });
  for (const entry of entries) {
    const dest = resolve(wavDir, entry.wav);
    convert(entry.rawPath, dest);
    entry.samples = readWav(dest);
    entry.wavSha256 = sha256(dest);
    const preview = frameEnergy(toFloat(entry.samples));
    const p20 = percentile(preview.map((frame) => frame.db), 0.2);
    const segmented = segment(entry.samples, gateFor(entry, p20));
    entry.envelope = {
      gateDb: segmented.gateDb,
      floorDb: segmented.floorDb,
      p50Db: segmented.p50Db,
      p90Db: segmented.p90Db,
      maxDb: segmented.maxDb,
    };
    entry.regions = segmented.regions;
    entry.droppedShort = segmented.droppedShort;
    entry.frames = segmented.frames;
    if (SPEECH_KINDS.has(entry.kind) && entry.regions.length === 0) {
      throw new Error(`${entry.wav} has no voiced region (floor ${segmented.floorDb} dB, max ${segmented.maxDb} dB); refusing to invent one`);
    }
  }

  const quiet = [];
  const quietSources = [];
  for (const entry of entries) {
    if (entry.tv !== 'off') continue;
    const dbs = entry.frames.filter((frame) => frame.db <= QUIET_FRAME_MAX_DB).map((frame) => frame.db);
    if (dbs.length === 0) continue;
    quiet.push(...dbs);
    quietSources.push(entry.wav);
  }
  const floorDb = median(quiet);
  if (floorDb === null) throw new Error('no TV-off quiet frames for the bedroom floor');

  const vite = await createServer({
    root: repoRoot,
    configFile: resolve(repoRoot, 'vite.config.ts'),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'error',
  });
  let callBell = null;
  try {
    const detectorMod = await vite.ssrLoadModule('/src/audio/input/detector.ts');
    const framerMod = await vite.ssrLoadModule('/src/audio/input/levelFramer.ts');
    const longEntry = entries.find((entry) => entry.kind === 'sustained_call_bell');
    if (!longEntry) throw new Error('manifest has no sustained_call_bell file');
    const samples = toFloat(longEntry.samples);
    callBell = {
      wav: longEntry.wav,
      speaker: longEntry.speaker,
      tv: longEntry.tv,
      bedroomTvOffFloorDb: round1(floorDb),
      quietFrameCount: quiet.length,
      quietSec: round1((quiet.length * FRAME_MS) / 1000),
      quietFrom: quietSources,
      marginDb: 15,
      longSoundThresholdMs: LONG_SOUND_MS,
      burstCeilingMs: BURST_CEILING_MS,
      gapResetMs: LONG_GAP_MS,
      note: 'Floor is the median of TV-off frames at or below -55 dBFS, so vocalization tails are not the room. clockMs is the detector timestamp delta compared with 2000. spanMs adds the final 20 ms frame. longSoundClockRuns skip the 300 ms uncalibrated warm-up; calibrated warm-up is 0.',
      uncalibrated: measureHold(detectorMod.VocalDetector, framerMod.LevelFramer, samples, {}, UNCALIBRATED_WARMUP_MS),
      calibrated: measureHold(
        detectorMod.VocalDetector,
        framerMod.LevelFramer,
        samples,
        { noiseFloorDb: floorDb },
        0,
      ),
    };
  } finally {
    await vite.close();
  }

  const primary = entries.filter((entry) => entry.role === 'beneficiary_enroll_primary');
  if (primary.length !== 1) throw new Error('expected one beneficiary_enroll_primary file');
  const codecSources = chooseCodecSources(entries);
  const householdOff = entries.filter(
    (entry) => entry.speaker === 'household-01' && entry.kind === 'other_speaker_ha' && entry.tv === 'off',
  );
  if (householdOff.length !== 1) throw new Error('expected one household-01 TV-off file');
  const splitSources = [...new Set([primary[0], ...codecSources, householdOff[0]])];
  const takesByWav = new Map();
  for (const entry of splitSources) {
    takesByWav.set(entry.wav, writeTakes(wavDir, entry));
  }

  const negatives = entries.filter((entry) => entry.role === 'cross_speaker_neg' || entry.role === 'distractor_neg');
  const beneficiaryTests = entries.filter((entry) => entry.role === 'beneficiary_test');
  const householdOn = entries.filter(
    (entry) => entry.speaker === 'household-01' && entry.kind === 'other_speaker_ha' && entry.tv === 'on',
  );

  const enrollClips = (sources) =>
    sources.flatMap((entry) =>
      (takesByWav.get(entry.wav) ?? []).map((take) =>
        clip(`../wav/takes/${take.wav}`, 'intended', take.regionsMs, true),
      ),
    );
  const intendedClips = (sources) =>
    sources.map((entry) => clip(`../wav/${entry.wav}`, 'intended', regionsOf(entry), false));
  const negativeClips = (sources) => sources.map((entry) => clip(`../wav/${entry.wav}`, 'distractor', [], false));

  const benchA = {
    id: 'A',
    question: 'beneficiary-01 file-disjoint 3-way ablation',
    enroll: enrollClips(primary),
    test: [...intendedClips(beneficiaryTests), ...negativeClips(negatives)],
    enrollSources: primary.map((entry) => entry.wav),
    testSources: [...beneficiaryTests, ...negatives].map((entry) => entry.wav),
  };
  const codecHeldOut = entries.filter(
    (entry) =>
      entry.speaker === 'beneficiary-01' &&
      entry.kind === 'intended_ha' &&
      !codecSources.some((source) => source.wav === entry.wav),
  );
  const benchB = {
    id: 'B',
    question: 'codec-matched sensitivity, file-disjoint',
    enroll: enrollClips(codecSources),
    test: [...intendedClips(codecHeldOut), ...negativeClips(negatives)],
    enrollSources: codecSources.map((entry) => entry.wav),
    testSources: [...codecHeldOut, ...negatives].map((entry) => entry.wav),
  };
  const benchC = {
    id: 'C',
    question: 'household-01 TV-off enrollment vs TV-on held-out',
    enroll: enrollClips(householdOff),
    test: [...intendedClips(householdOn), ...negativeClips(entries.filter((entry) => entry.role === 'distractor_neg'))],
    enrollSources: householdOff.map((entry) => entry.wav),
    testSources: [...householdOn, ...entries.filter((entry) => entry.role === 'distractor_neg')].map((entry) => entry.wav),
  };

  for (const bench of [benchA, benchB, benchC]) {
    assertDisjoint(bench.id, bench.enrollSources, bench.testSources);
    const takeIds = new Set();
    for (const item of [...bench.enroll, ...bench.test]) {
      if (takeIds.has(item.takeId)) throw new Error(`${bench.id} duplicate takeId ${item.takeId}`);
      takeIds.add(item.takeId);
    }
    manifestFor(resolve(root, `bench-${bench.id.toLowerCase()}`), [...bench.enroll, ...bench.test]);
  }

  const takeHashes = new Map();
  for (const takes of takesByWav.values()) {
    for (const take of takes) {
      if (takeHashes.has(take.sha256)) {
        throw new Error(`byte-identical enrollment takes ${take.wav} and ${takeHashes.get(take.sha256)}`);
      }
      takeHashes.set(take.sha256, take.wav);
    }
  }

  const files = entries.map((entry) => ({
    wav: entry.wav,
    speaker: entry.speaker,
    kind: entry.kind,
    tv: entry.tv,
    role: entry.role,
    extension: entry.extension,
    sha256: entry.sha256,
    wavSha256: entry.wavSha256,
    container: entry.probe.formatName,
    codec: entry.probe.codec,
    sampleRate: entry.probe.sampleRate,
    channels: entry.probe.channels,
    durationSec: round1(entry.probe.durationSec),
    envelope: entry.envelope,
    utterances: entry.regions.length,
    regions: entry.regions.map(({ startMs, endMs, durationMs, peakDb, mergedParts }) => ({
      startMs,
      endMs,
      durationMs,
      peakDb,
      mergedParts,
    })),
    droppedShort: entry.droppedShort.map(({ startMs, endMs, durationMs, peakDb }) => ({
      startMs,
      endMs,
      durationMs,
      peakDb,
    })),
    takes: (takesByWav.get(entry.wav) ?? []).map(({ wav, takeId, sha256: digest, durationMs, peakDb, startMs, endMs }) => ({
      wav,
      takeId,
      sha256: digest,
      startMs,
      endMs,
      durationMs,
      peakDb,
    })),
  }));

  const report = {
    session: 'real-room-20261208',
    disclaimer:
      'n = 1 intended beneficiary (beneficiary-01), n = 1 household speaker (household-01), 1 bedroom. Offline WAV engineering benchmark. Not clinical validation.',
    dedup: {
      sourceFiles: 13,
      uniqueSha256: hashes.size,
      byteDuplicatePairs: 0,
    },
    segmentation: {
      frameMs: FRAME_MS,
      quietRoomGateDb: QUIET_ROOM_GATE_DB,
      tvOnExcursionDb: TV_EXCURSION_DB,
      tvBedOverP20Db: TV_BED_OVER_P20_DB,
      quietFrameMaxDb: QUIET_FRAME_MAX_DB,
      minRegionMs: MIN_REGION_MS,
      hangMs: HANG_MS,
      note: 'TV-off speech and coughs use -35 dBFS. TV-on household vocalizations use -20 dBFS because the TV bed is near -30 dBFS. TV+fan events are 8 dB over that file p20 and are not labeled as vocalizations. Events under 80 ms are listed and not labeled.',
    },
    files,
    benchmarks: [benchA, benchB, benchC].map((bench) => ({
      id: bench.id,
      question: bench.question,
      enrollSources: bench.enrollSources,
      enrollTakes: bench.enroll.length,
      testSources: bench.testSources,
      intendedRegions: bench.test
        .filter((item) => item.role === 'intended')
        .reduce((sum, item) => sum + item.regionsMs.length, 0),
      distractorFiles: bench.test.filter((item) => item.role === 'distractor').length,
      sourceOverlap: 0,
    })),
    callBell,
  };
  writeFileSync(resolve(root, 'prep-report.json'), `${JSON.stringify(report, null, 2)}\n`);

  console.log('\nutterances wav speaker kind tv role');
  for (const entry of entries) {
    console.log(
      `${String(entry.regions.length).padStart(2)}  ${entry.wav}  ${entry.speaker}  ${entry.kind}  tv=${entry.tv}  ${entry.role}  floor=${entry.envelope.floorDb} max=${entry.envelope.maxDb}`,
    );
    for (const region of entry.regions) {
      console.log(`    ${region.startMs}-${region.endMs} ms  ${region.durationMs} ms  peak ${region.peakDb} dB`);
    }
    if (entry.droppedShort.length > 0) {
      console.log(`    dropped short: ${entry.droppedShort.length}`);
    }
  }
  console.log(`\nTV-off quiet floor ${round1(floorDb)} dB from ${quiet.length} frames (${report.callBell.quietSec} s)`);
  console.log(`Benchmark A enroll takes ${benchA.enroll.length} from ${benchA.enrollSources.join(', ')}`);
  console.log(`Benchmark B enroll takes ${benchB.enroll.length} from ${benchB.enrollSources.join(', ') || '(none)'}`);
  console.log(`Benchmark C enroll takes ${benchC.enroll.length} from ${benchC.enrollSources.join(', ')}`);
  const clock = callBell.calibrated.longSoundClockRuns.map((run) => run.clockMs).join(', ');
  const emitted = callBell.calibrated.events.filter((event) => event.type === 'longSound').length;
  console.log(`Benchmark D calibrated longSound events ${emitted}; clock ms [${clock}]`);
  console.log('wrote prep-report.json and bench-a/bench-b/bench-c labels');
}

if (runningAsCli()) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
