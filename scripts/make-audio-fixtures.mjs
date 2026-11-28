/**
 * Deterministic 48 kHz mono 16-bit PCM fixtures for the vocal switch.
 * Burst times follow ?testTiming=1: clips capped at 300 ms, listen window 2.5 s.
 * The file clock starts when getUserMedia starts (the Start press).
 * The mic-ha / mic-haha tests tap the first category as soon as it is visible,
 * which is one clip after Start. The burst sits inside that item's listen window,
 * after the 300 ms uncalibrated warm-up, with room for a short IndexedDB delay.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SAMPLE_RATE = 48_000;
const CLIP_MS = 300;
const LISTEN_MS = 2500;
const WARMUP_MS = 300;
const BURST_MS = 350;
const ITEM_LISTEN_START_MS = CLIP_MS * 2;
const BURST_START_MS = ITEM_LISTEN_START_MS + WARMUP_MS + 900;
const SECOND_BURST_START_MS = BURST_START_MS + 2500;

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'tests', 'fixtures', 'audio');

const timing = {
  sampleRate: SAMPLE_RATE,
  clipMs: CLIP_MS,
  listenMs: LISTEN_MS,
  warmupMs: WARMUP_MS,
  burstMs: BURST_MS,
  itemListenStartMs: ITEM_LISTEN_START_MS,
  burstStartMs: BURST_START_MS,
  burstEndMs: BURST_START_MS + BURST_MS,
  secondBurstStartMs: SECOND_BURST_START_MS,
  secondBurstEndMs: SECOND_BURST_START_MS + BURST_MS,
  silenceMs: 20_000,
  tvMs: 20_000,
};

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dbToRms(db) {
  return 10 ** (db / 20);
}

function writeWav(file, samples) {
  const dataBytes = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataBytes);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  writeFileSync(file, buffer);
}

function fillNoise(samples, db, seed) {
  const random = mulberry32(seed);
  const scale = dbToRms(db) * Math.sqrt(3);
  for (let i = 0; i < samples.length; i += 1) samples[i] = (random() * 2 - 1) * scale;
}

function addBurst(samples, startMs, db) {
  const start = Math.round((startMs / 1000) * SAMPLE_RATE);
  const count = Math.round((BURST_MS / 1000) * SAMPLE_RATE);
  const weights = [1, 0.55, 0.3, 0.18, 0.1];
  const sumSq = weights.reduce((sum, weight) => sum + weight * weight, 0);
  const scale = dbToRms(db) / Math.sqrt(sumSq / 2);
  const attack = Math.round(0.025 * SAMPLE_RATE);
  const release = Math.round(0.04 * SAMPLE_RATE);
  for (let i = 0; i < count; i += 1) {
    const index = start + i;
    if (index < 0 || index >= samples.length) continue;
    const t = i / SAMPLE_RATE;
    let shaped = 0;
    for (let h = 0; h < weights.length; h += 1) {
      shaped += weights[h] * Math.sin(2 * Math.PI * 140 * (h + 1) * t);
    }
    let envelope = 1;
    if (i < attack) envelope = i / attack;
    else if (i > count - release) envelope = Math.max(0, (count - i) / release);
    samples[index] = shaped * scale * envelope;
  }
}

function speechBand(ms, db) {
  const count = Math.round((ms / 1000) * SAMPLE_RATE);
  const samples = new Float64Array(count);
  const random = mulberry32(0x7b1);
  const target = dbToRms(db);
  const lowpass = 1 - Math.exp((-2 * Math.PI * 3400) / SAMPLE_RATE);
  const highpass = 1 - Math.exp((-2 * Math.PI * 300) / SAMPLE_RATE);
  const weights = [1, 0.5, 0.25, 0.12];
  const sumSq = weights.reduce((sum, weight) => sum + weight * weight, 0);
  let low = 0;
  let slow = 0;
  const raw = new Float64Array(count);
  let energy = 0;
  for (let i = 0; i < count; i += 1) {
    const t = i / SAMPLE_RATE;
    const white = random() * 2 - 1;
    low += lowpass * (white - low);
    slow += highpass * (low - slow);
    let voice = 0;
    for (let h = 0; h < weights.length; h += 1) {
      voice += weights[h] * Math.sin(2 * Math.PI * 140 * (h + 1) * t);
    }
    voice /= Math.sqrt(sumSq / 2);
    // A voiced carrier keeps the energy up under noise suppression.
    // Syllable-rate AM stays shallow so the run does not fall through the gate.
    const syllable = 0.82 + 0.18 * Math.sin(2 * Math.PI * 4 * t);
    raw[i] = (0.75 * voice + 0.25 * (low - slow) * 3) * syllable;
    energy += raw[i] * raw[i];
  }
  const rms = Math.sqrt(energy / count) || 1;
  const gain = target / rms;
  for (let i = 0; i < count; i += 1) samples[i] = raw[i] * gain;
  return samples;
}

function silence(ms) {
  const samples = new Float64Array(Math.round((ms / 1000) * SAMPLE_RATE));
  fillNoise(samples, -70, 0x51);
  return samples;
}

mkdirSync(outDir, { recursive: true });

const quiet = silence(20_000);
writeWav(join(outDir, 'silence.wav'), quiet);

const ha = silence(8_000);
addBurst(ha, BURST_START_MS, -18);
writeWav(join(outDir, 'ha-burst.wav'), ha);

const haha = silence(8_000);
addBurst(haha, BURST_START_MS, -18);
addBurst(haha, SECOND_BURST_START_MS, -18);
writeWav(join(outDir, 'ha-ha.wav'), haha);

writeWav(join(outDir, 'tv-babble.wav'), speechBand(20_000, -30));
writeFileSync(join(outDir, 'timing.json'), `${JSON.stringify(timing, null, 2)}\n`);

console.log('Wrote tests/fixtures/audio/*.wav');
console.log(`ha-burst ${timing.burstStartMs}–${timing.burstEndMs} ms`);
console.log(`ha-ha ${timing.burstStartMs}–${timing.burstEndMs} ms and ${timing.secondBurstStartMs}–${timing.secondBurstEndMs} ms`);
console.log(`item listen starts about ${timing.itemListenStartMs} ms after the mic if the category is tapped as soon as it appears`);
console.log(`second burst is ${timing.secondBurstStartMs - timing.burstStartMs} ms after the first`);
