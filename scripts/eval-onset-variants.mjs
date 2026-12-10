/**
 * A3 matched level-only experiment. Thresholds other than the named onset
 * overrides stay at the frozen defaults. Not a held-out clinical result.
 *
 *   node scripts/eval-onset-variants.mjs
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer as createVite } from 'vite';

const RATE = 16_000;
const ROOT = resolve('local-eval-audio/real-room-20261208');
const BENCHES = ['bench-a', 'bench-b', 'bench-c'];
const VARIANTS = [
  { name: 'baseline' },
  { name: 'min-120', tvOnsetMinMs: 120 },
  { name: 'rough-2.0', tvOnsetRoughMax: 2 },
  { name: 'min-120-rough-2', tvOnsetMinMs: 120, tvOnsetRoughMax: 2 },
  { name: 'min-120-rise-5-rough-2', tvOnsetMinMs: 120, tvOnsetRiseDb: 5, tvOnsetRoughMax: 2 },
  { name: 'min-120-skip-shape', tvOnsetMinMs: 120, tvOnsetSkipShape: true },
];

function parseWav(buffer) {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const tag = (offset) =>
    String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
  let offset = 12;
  let rate = 16_000;
  let channels = 1;
  let data = null;
  while (offset + 8 <= buffer.length) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (id === 'fmt ') {
      channels = view.getUint16(start + 2, true);
      rate = view.getUint32(start + 4, true);
    }
    if (id === 'data') data = { start, size };
    offset = start + size + (size % 2);
  }
  if (!data) throw new Error('no data');
  const frames = data.size / (channels * 2);
  const pcm = new Float32Array(frames);
  for (let i = 0; i < frames; i += 1) {
    let sum = 0;
    for (let channel = 0; channel < channels; channel += 1) {
      sum += view.getInt16(data.start + (i * channels + channel) * 2, true) / 32768;
    }
    pcm[i] = sum / channels;
  }
  if (rate === RATE) return pcm;
  const box = rate / RATE;
  const out = new Float32Array(Math.floor(pcm.length / box));
  for (let i = 0; i < out.length; i += 1) {
    let sum = 0;
    for (let k = 0; k < box; k += 1) sum += pcm[i * box + k] ?? 0;
    out[i] = sum / box;
  }
  return out;
}

function loadBench(name) {
  const spec = JSON.parse(readFileSync(resolve(ROOT, name, 'labels.json'), 'utf8'));
  return spec.clips
    .filter((clip) => !clip.enroll)
    .map((clip) => {
      const file = resolve(ROOT, name, clip.file);
      if (!existsSync(file)) return null;
      const samples = parseWav(readFileSync(file));
      return {
        file: clip.file,
        role: clip.role,
        regionsMs: clip.regionsMs ?? [],
        durationMs: (samples.length / RATE) * 1000,
        samples: Array.from(samples),
      };
    })
    .filter(Boolean);
}

function overlaps(accept, region) {
  return accept.endMs >= region[0] - 200 && accept.startMs <= region[1] + 200;
}

function matchCount(accepts, regions) {
  const used = new Set();
  let tp = 0;
  for (const region of regions) {
    const index = accepts.findIndex((accept, position) => !used.has(position) && overlaps(accept, region));
    if (index >= 0) {
      used.add(index);
      tp += 1;
    }
  }
  return { tp, fn: regions.length - tp, raw: accepts.length };
}

async function main() {
  const vite = await createVite({ server: { host: '127.0.0.1', port: 5222, strictPort: false }, logLevel: 'error' });
  await vite.listen();
  const address = vite.httpServer?.address();
  const port = typeof address === 'object' && address ? address.port : 5222;
  const browser = await chromium.launch({ channel: 'chrome', headless: true }).catch(() => chromium.launch({ headless: true }));
  const page = await browser.newPage();
  const report = [];
  try {
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
    for (const name of BENCHES) {
      const clips = loadBench(name);
      for (const variant of VARIANTS) {
        let tp = 0;
        let fn = 0;
        let raw = 0;
        let tvBursts = 0;
        let tvMs = 0;
        let cough = 0;
        for (const clip of clips) {
          const bursts = await page.evaluate(async ({ samples, options }) => {
            const detectorMod = await import('/src/audio/input/detector.ts');
            const framerMod = await import('/src/audio/input/levelFramer.ts');
            const audio = Float32Array.from(samples);
            const detector = new detectorMod.VocalDetector({ noiseFloorDb: -60, marginDb: 15, ...options });
            detector.arm();
            const framer = new framerMod.LevelFramer();
            const found = [];
            for (let offset = 0; offset < audio.length; offset += 320) {
              const chunk = audio.subarray(offset, Math.min(audio.length, offset + 320));
              for (const frame of framer.push(chunk, 0)) {
                for (const event of detector.push(frame)) {
                  if (event.type === 'burst') found.push({ startMs: event.start, endMs: event.end });
                }
              }
            }
            return found;
          }, { samples: clip.samples, options: variant });
          if (clip.role === 'intended') {
            const matched = matchCount(bursts, clip.regionsMs);
            tp += matched.tp;
            fn += matched.fn;
            raw += matched.raw;
          } else raw += bursts.length;
          if (clip.file.includes('dist_tv_')) {
            tvBursts += bursts.length;
            tvMs += clip.durationMs;
          }
          if (clip.file.includes('dist_cough_02')) cough += bursts.length;
        }
        const row = {
          bench: name,
          variant: variant.name,
          tp,
          fn,
          rawBursts: raw,
          tvBursts,
          tvFalsePerMinute: tvMs > 0 ? tvBursts / (tvMs / 60000) : 0,
          coughLevelBursts: cough,
        };
        report.push(row);
        console.log(`${name} ${variant.name} tp=${tp} fn=${fn} raw=${raw} tv=${tvBursts} tv/min=${row.tvFalsePerMinute.toFixed(2)} cough=${cough}`);
      }
    }
  } finally {
    await browser.close().catch(() => undefined);
    await vite.close();
  }
  const out = resolve('local-notes/sprint-a/a3-onset-variants.json');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Wrote ${out}`);
}

await main();
