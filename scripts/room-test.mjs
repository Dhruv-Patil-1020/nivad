// Real-microphone room test for the vocal switch, run on the machine it is started on.
// The built-in microphone and speakers are used. Sounds come from the speakers (say / ffmpeg files in /tmp/room),
// so "ha", TV and talking are synthetic voices, not people. Results are only valid for that setup.
//
//   npm run build && npx vite preview --port 4173 --strictPort &
//   node scripts/room-test.mjs detector   # part 1: record the mic, replay through VocalDetector
//   node scripts/room-test.mjs app        # part 2: the real app with TV audio playing
//
// Writes JSON to docs/room-test/.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { VocalDetector } from '../src/audio/input/detector.ts';

const BASE = process.env.NIVAD_URL ?? 'http://localhost:4173/';
const SOUNDS = process.env.ROOM_SOUNDS ?? '/tmp/room';
const OUT = fileURLToPath(new URL('../docs/room-test/', import.meta.url));
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const log = (...args) => console.log(new Date().toISOString().slice(11, 19), ...args);

function play(file) {
  return spawn('afplay', [`${SOUNDS}/${file}`], { stdio: 'ignore' });
}

/** Plays a file again and again until stop() is called. */
function loop(file) {
  const child = spawn('bash', ['-c', `while true; do afplay "${SOUNDS}/${file}"; done`], { stdio: 'ignore', detached: true });
  return () => {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      /* already gone */
    }
    spawn('pkill', ['-x', 'afplay']);
  };
}

async function launch() {
  return chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--use-fake-ui-for-media-stream', '--window-size=520,420', '--window-position=0,0'],
  });
}

// ---------------------------------------------------------------- part 1

/** Same meter as src/audio/input/levelMeter.ts: AnalyserNode fftSize 1024, RMS to dBFS every 20 ms. */
async function recordFrames(seconds, { noiseSuppression, schedule = [], backing = null }) {
  const browser = await launch();
  const page = await browser.newPage();
  await page.goto(BASE);
  await page.evaluate(
    async ({ noiseSuppression: ns }) => {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: ns, autoGainControl: false, channelCount: 1 },
      });
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const bins = new Float32Array(analyser.fftSize);
      window.__frames = [];
      window.__timer = setInterval(() => {
        analyser.getFloatTimeDomainData(bins);
        let sum = 0;
        for (let i = 0; i < bins.length; i += 1) sum += bins[i] * bins[i];
        window.__frames.push({ t: performance.timeOrigin + performance.now(), db: 20 * Math.log10(Math.sqrt(sum / bins.length) + 1e-9) });
      }, 20);
    },
    { noiseSuppression },
  );
  await sleep(1500);
  const start = Date.now();
  let stopBacking = null;
  if (backing) stopBacking = loop(backing);
  const plays = [];
  for (const item of schedule) {
    const wait = start + item.atMs - Date.now();
    if (wait > 0) await sleep(wait);
    plays.push({ file: item.file, at: Date.now() });
    play(item.file);
  }
  const remaining = start + seconds * 1000 - Date.now();
  if (remaining > 0) await sleep(remaining);
  stopBacking?.();
  const frames = await page.evaluate(() => {
    clearInterval(window.__timer);
    return window.__frames;
  });
  await browser.close();
  return { frames, plays };
}

// Mirrors src/audio/input/calibration.ts (computeFloor / evaluate). That file imports './detector' without an extension,
// which plain Node cannot resolve, so the two small formulas are repeated here.
const median = (values) => {
  if (values.length === 0) return -70;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
function evaluateCalibration(bursts, floor) {
  const haPeakDb = median(bursts.map((burst) => burst.peakDb));
  const separationDb = haPeakDb - floor;
  const marginDb = clamp(separationDb / 2, 8, 18);
  return { floor, haPeakDb, separationDb, marginDb, thresholdDb: Math.max(floor + marginDb, -55), mode: separationDb < 6 ? 'touch' : separationDb < 10 ? 'voice-caregiver-confirm' : 'voice' };
}

/** What the Calibration screen does: 3 s quiet for the floor, then up to 3 "ha" detected as bursts. */
async function calibrate(noiseSuppression) {
  const schedule = [0, 1, 2].map((index) => ({ atMs: 4500 + index * 4500, file: 'ha_180.wav' }));
  const { frames } = await recordFrames(20, { noiseSuppression, schedule });
  const start = frames[0].t;
  const quiet = frames.filter((frame) => frame.t - start >= 200 && frame.t - start < 3200).map((frame) => frame.db);
  const floor = median(quiet);
  const detector = new VocalDetector({ noiseFloorDb: floor });
  detector.arm();
  const bursts = [];
  for (const frame of frames.filter((item) => item.t - start >= 3300)) {
    for (const event of detector.push(frame)) if (event.type === 'burst') bursts.push(event);
  }
  const used = bursts.slice(0, 3);
  return used.length < 3 ? { failed: true, burstsFound: bursts.length, floor } : { failed: false, ...evaluateCalibration(used, floor) };
}

function replay(frames, options = {}) {
  const detector = new VocalDetector(options);
  detector.arm();
  const events = [];
  for (const frame of frames) {
    for (const event of detector.push(frame)) if (event.type !== 'level') events.push(event);
  }
  return events;
}

function levelStats(frames) {
  const db = frames.map((frame) => frame.db).sort((a, b) => a - b);
  const at = (p) => db[Math.min(db.length - 1, Math.floor(p * db.length))];
  return { frames: frames.length, medianDb: +at(0.5).toFixed(1), p95Db: +at(0.95).toFixed(1), maxDb: +db[db.length - 1].toFixed(1) };
}

async function detectorPart() {
  const results = [];
  mkdirSync('/tmp/room/frames', { recursive: true });
  log('calibrating, suppression on');
  const calibrationOn = await calibrate(true);
  log('  ->', JSON.stringify(calibrationOn));
  log('calibrating, suppression off');
  const calibrationOff = await calibrate(false);
  log('  ->', JSON.stringify(calibrationOff));
  const calibrations = { true: calibrationOn, false: calibrationOff };
  const conditions = [
    { name: 'quiet room, nothing played', seconds: 120, ns: true },
    { name: 'synthetic "ha" x20, noise suppression on', seconds: 100, ns: true, ha: true },
    { name: 'synthetic "ha" x20, noise suppression off', seconds: 100, ns: false, ha: true },
    { name: 'TV-like speech through speakers, suppression on', seconds: 120, ns: true, backing: 'tv.wav' },
    { name: 'TV-like speech through speakers, suppression off', seconds: 120, ns: false, backing: 'tv.wav' },
    { name: 'caregiver-like speech with pauses', seconds: 120, ns: true, backing: 'talk130.wav' },
    { name: 'fan-like broadband noise', seconds: 120, ns: true, backing: 'noise.wav' },
  ];
  for (const condition of conditions) {
    log('recording:', condition.name);
    const rates = ['ha_140.wav', 'ha_180.wav', 'ha_220.wav'];
    const schedule = condition.ha
      ? Array.from({ length: 20 }, (_, index) => ({ atMs: 4000 + index * 4500, file: rates[index % 3] }))
      : [];
    const { frames, plays } = await recordFrames(condition.seconds, { noiseSuppression: condition.ns, schedule, backing: condition.backing });
    writeFileSync(`/tmp/room/frames/${condition.name.replace(/[^a-z0-9]+/gi, '_')}.json`, JSON.stringify({ frames, plays }));
    const row = { condition: condition.name, noiseSuppression: condition.ns, seconds: condition.seconds, level: levelStats(frames) };
    const cal = calibrations[condition.ns];
    const variants = [['uncalibrated', {}]];
    if (!cal.failed) variants.push(['calibrated', { noiseFloorDb: cal.floor, marginDb: cal.marginDb }]);
    for (const [label, options] of variants) {
      const events = replay(frames, options);
      const bursts = events.filter((event) => event.type === 'burst');
      const result = { bursts: bursts.length, sustained: events.filter((event) => event.type === 'sustained').length };
      if (condition.ha) {
        const inWindow = (burst, playItem) => burst.start >= playItem.at - 150 && burst.start <= playItem.at + 1500;
        result.trials = plays.length;
        result.detected = plays.filter((playItem) => bursts.some((burst) => inWindow(burst, playItem))).length;
        result.burstsOutsideTrials = bursts.filter((burst) => !plays.some((playItem) => inWindow(burst, playItem))).length;
      }
      row[label] = result;
    }
    log('  ->', JSON.stringify(row));
    results.push(row);
    writeFileSync(`${OUT}detector.json`, JSON.stringify({ at: new Date().toISOString(), note: 'detector armed for the whole recording (worst case). uncalibrated = adaptive floor with defaults; calibrated = fixed floor and margin from a 3 s quiet + 3 synthetic "ha" calibration made at the start, per noise-suppression setting', calibrations, results }, null, 2));
    await sleep(2000);
  }
}

// ---------------------------------------------------------------- part 2

const TERMINAL = new Set(['paused', 'result', 'stopped', 'error', 'somethingElse']);

async function patchSettings(page, patch) {
  await page.waitForFunction(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open('nivad');
        open.onerror = () => resolve(false);
        open.onsuccess = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains('settings')) return resolve(false);
          const get = db.transaction('settings', 'readonly').objectStore('settings').get('settings');
          get.onsuccess = () => resolve(Boolean(get.result?.seededAt));
          get.onerror = () => resolve(false);
        };
      }),
    undefined,
    { timeout: 15000 },
  );
  await page.evaluate(
    (changes) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('nivad');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('settings', 'readwrite');
          const store = tx.objectStore('settings');
          const get = store.get('settings');
          get.onsuccess = () => {
            store.put({ ...get.result, ...changes, id: 'settings' });
          };
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        };
      }),
    patch,
  );
}

async function appRun(context, index) {
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__states = [];
    const record = () => {
      const element = document.querySelector('[data-flow-state]');
      const state = element ? element.getAttribute('data-flow-state') : null;
      const last = window.__states[window.__states.length - 1];
      if (state && (!last || last.s !== state)) window.__states.push({ t: Date.now(), s: state });
    };
    document.addEventListener('DOMContentLoaded', () => {
      new MutationObserver(record).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-flow-state'] });
    });
  });
  await page.goto(BASE);
  await page.getByRole('button', { name: 'काय हवंय? — सुरू करा' }).click();
  const started = Date.now();
  let states = [];
  while (Date.now() - started < 170000) {
    await sleep(500);
    states = await page.evaluate(() => window.__states);
    const last = states[states.length - 1]?.s ?? '';
    if (TERMINAL.has(last)) break;
  }
  await sleep(500);
  states = await page.evaluate(() => window.__states);
  const names = states.map((entry) => entry.s);
  const run = {
    run: index,
    seconds: Math.round((Date.now() - started) / 1000),
    spokenPrompts: names.filter((name) => name === 'prompt' || name === 'scan.speaking' || name === 'readback').length,
    possibleSelections: names.filter((name) => name === 'possible').length,
    confirmScreens: names.filter((name) => name === 'confirm').length,
    confirmedResults: names.filter((name) => name === 'result').length,
    ended: names[names.length - 1] ?? 'none',
  };
  await page.close();
  return run;
}

async function appBatch(label, { runs, mode, backing }) {
  const browser = await launch();
  const context = await browser.newContext();
  const setup = await context.newPage();
  await setup.goto(BASE);
  await patchSettings(setup, { responseMode: mode, noiseSuppression: true });
  await setup.close();
  const stop = backing ? loop(backing) : () => {};
  const rows = [];
  for (let index = 1; index <= runs; index += 1) {
    log(label, 'run', index);
    const row = await appRun(context, index);
    log('  ->', JSON.stringify(row));
    rows.push(row);
    await sleep(2000);
  }
  stop();
  await browser.close();
  const total = (key) => rows.reduce((sum, row) => sum + row[key], 0);
  return {
    label,
    mode,
    runs,
    spokenPrompts: total('spokenPrompts'),
    possibleSelections: total('possibleSelections'),
    confirmScreens: total('confirmScreens'),
    confirmedResults: total('confirmedResults'),
    rows,
  };
}

async function appPart() {
  const results = [];
  const save = () =>
    writeFileSync(`${OUT}app.json`, JSON.stringify({ at: new Date().toISOString(), note: 'real app, real microphone and speakers; no person answers; any selection is a false trigger', results }, null, 2));
  results.push(await appBatch('app speaking, no TV (self-trigger)', { runs: 3, mode: 'voice-caregiver-confirm' }));
  save();
  results.push(await appBatch('TV-like speech on, default mode', { runs: 10, mode: 'voice-caregiver-confirm', backing: 'tv.wav' }));
  save();
  results.push(await appBatch('TV-like speech on, voice-only mode', { runs: 10, mode: 'voice', backing: 'tv.wav' }));
  save();
}

const part = process.argv[2];
if (part === 'detector' || part === 'all') await detectorPart();
if (part === 'app' || part === 'all') await appPart();
if (!['detector', 'app', 'all'].includes(part)) console.log('usage: node scripts/room-test.mjs detector|app|all');
log('done');
process.exit(0);
