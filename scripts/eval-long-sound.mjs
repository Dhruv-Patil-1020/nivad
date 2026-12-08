/**
 * Benchmark D replay for the call-bell hold.
 * Reads gitignored wavs. Prints anonymized file names and class labels only.
 *
 *   node scripts/eval-long-sound.mjs
 */
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer as createVite } from 'vite';

const RATE = 16_000;
const FILES = ['ben01_long_01.wav', 'dist_tv_01.wav', 'dist_tv_02.wav'];
const FLOORS = [
  { name: 'adaptive', noiseFloorDb: null },
  { name: 'bedroom-66.5', noiseFloorDb: -66.5 },
  { name: 'fixed-60', noiseFloorDb: -60 },
];

function readWav(file) {
  const buffer = readFileSync(file);
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const tag = (offset) =>
    String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error(`not wav: ${basename(file)}`);
  let offset = 12;
  let data = null;
  while (offset + 8 <= buffer.length) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (id === 'data') data = { start, size };
    offset = start + size + (size % 2);
  }
  if (!data) throw new Error(`no data: ${basename(file)}`);
  const frames = data.size / 2;
  const samples = new Float32Array(frames);
  for (let i = 0; i < frames; i += 1) samples[i] = view.getInt16(data.start + i * 2, true) / 32768;
  return samples;
}

async function main() {
  const root = resolve('local-eval-audio/real-room-20261208/wav');
  const clips = FILES.map((file) => ({ file, samples: Array.from(readWav(resolve(root, file))) }));
  const vite = await createVite({
    server: { host: '127.0.0.1', port: 5198, strictPort: false },
    logLevel: 'error',
  });
  await vite.listen();
  const address = vite.httpServer?.address();
  const port = typeof address === 'object' && address ? address.port : 5198;
  const browser = await chromium.launch({ channel: 'chrome', headless: true }).catch(() => chromium.launch({ headless: true }));
  const page = await browser.newPage();
  try {
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    const ready = await page.evaluate(async () => {
      const yamnet = await import('/src/audio/input/yamnetClassifier.ts');
      return yamnet.ensureYamnet();
    });
    console.log(`yamnet ${ready}`);
    if (ready !== 'ready') throw new Error(`yamnet ${ready}`);
    const rows = [];
    for (const clip of clips) {
      for (const floor of FLOORS) {
        const result = await page.evaluate(
          async ({ samples, noiseFloorDb }) => {
            const detectorMod = await import('/src/audio/input/detector.ts');
            const framerMod = await import('/src/audio/input/levelFramer.ts');
            const yamnetMod = await import('/src/audio/input/yamnetClassifier.ts');
            const gateMod = await import('/src/audio/input/cascadeGate.ts');
            const pcmMod = await import('/src/audio/input/pcmCapture.ts');
            const audio = Float32Array.from(samples);
            const detector = new detectorMod.VocalDetector(
              noiseFloorDb === null ? {} : { noiseFloorDb, marginDb: 15 },
            );
            detector.arm();
            const framer = new framerMod.LevelFramer();
            const ring = new pcmMod.ContiguousRing(pcmMod.RING_SAMPLES);
            let longRaw = 0;
            let longVoice = 0;
            let sustained = 0;
            const classes = [];
            for (let offset = 0; offset < audio.length; offset += 320) {
              const chunk = audio.subarray(offset, Math.min(audio.length, offset + 320));
              ring.push(chunk);
              for (const frame of framer.push(chunk, 0)) {
                for (const event of detector.push(frame)) {
                  if (event.type === 'sustained') sustained += 1;
                  if (event.type !== 'longSound') continue;
                  longRaw += 1;
                  const slice = pcmMod.extractPeakCenteredSlice(ring.contiguous(), pcmMod.SLICE_SAMPLES);
                  const usable = slice && yamnetMod.hasUsablePcm(slice) ? slice : null;
                  const reading = usable ? yamnetMod.classifySlice(usable) : yamnetMod.unavailableReading('pcm');
                  const noisyRoom = detector.environmentalHold();
                  const allowed = gateMod.acceptLongSound({
                    yamnetEnabled: true,
                    yamnetStatus: reading.status,
                    topClass: reading.topClass,
                    noisyRoom,
                  });
                  if (allowed) longVoice += 1;
                  classes.push({
                    label: reading.topClass,
                    score: reading.top?.[0]?.score ?? null,
                    noisyRoom,
                    allowed,
                  });
                }
              }
            }
            return {
              floorDb: Math.round(detector.floorDb() * 10) / 10,
              thresholdDb: Math.round(detector.thresholdDb() * 10) / 10,
              longRaw,
              longVoice,
              sustained,
              classes,
            };
          },
          { samples: clip.samples, noiseFloorDb: floor.noiseFloorDb },
        );
        rows.push({ file: clip.file, floor: floor.name, ...result });
        const tops = result.classes
          .slice(0, 6)
          .map((row) => `${row.label ?? 'none'}${row.noisyRoom ? '/room' : ''}${row.allowed ? '+' : '-'}`)
          .join(', ');
        console.log(
          `${clip.file} ${floor.name} floor ${result.floorDb} thr ${result.thresholdDb} raw ${result.longRaw} voice ${result.longVoice} sustained ${result.sustained} ${tops}`,
        );
      }
    }
    console.log(JSON.stringify(rows));
  } finally {
    await page.close().catch(() => undefined);
    await browser.close();
    await vite.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
