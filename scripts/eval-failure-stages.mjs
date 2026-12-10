/**
 * A1 failure-stage replay. Same frames as scripts/eval-cascade.mjs:
 * 20 ms LevelFramer, VocalDetector fixed floor −60 dBFS / 15 dB margin,
 * production ring slice, production cascade. Does not change thresholds.
 *
 * Candidate-presentation budget, declared before A2/A3 tuning:
 * 600 ms on the audio clock from the labeled region end to the burst event.
 *
 *   node scripts/eval-failure-stages.mjs
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer as createVite } from 'vite';

const RATE = 16_000;
const BUDGET_MS = 600;
const ROOT = resolve('local-eval-audio/real-room-20261208');
const BENCHES = ['bench-a', 'bench-b', 'bench-c'];

function parseWav(buffer, file) {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const tag = (offset) =>
    String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return { ok: false, error: `${file}: not RIFF/WAVE` };
  let offset = 12;
  let fmt = null;
  let data = null;
  while (offset + 8 <= buffer.length) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + size > buffer.length) return { ok: false, error: `${file}: overrun` };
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
  if (!fmt || !data || fmt.format !== 1 || fmt.bits !== 16) return { ok: false, error: `${file}: unsupported wav` };
  const frames = data.size / (fmt.channels * 2);
  const pcm = new Float32Array(frames);
  for (let i = 0; i < frames; i += 1) {
    let sum = 0;
    for (let channel = 0; channel < fmt.channels; channel += 1) {
      sum += view.getInt16(data.start + (i * fmt.channels + channel) * 2, true) / 32768;
    }
    pcm[i] = sum / fmt.channels;
  }
  if (fmt.rate === RATE) return { ok: true, samples: pcm };
  if (fmt.rate % RATE !== 0) return { ok: false, error: `${file}: ${fmt.rate} Hz` };
  const box = fmt.rate / RATE;
  const out = new Float32Array(Math.floor(pcm.length / box));
  for (let i = 0; i < out.length; i += 1) {
    let sum = 0;
    for (let k = 0; k < box; k += 1) sum += pcm[i * box + k] ?? 0;
    out[i] = sum / box;
  }
  return { ok: true, samples: out };
}

function loadBench(name) {
  const spec = JSON.parse(readFileSync(resolve(ROOT, name, 'labels.json'), 'utf8'));
  return spec.clips.map((clip) => {
    const file = resolve(ROOT, name, clip.file);
    if (!existsSync(file)) return { ...clip, status: 'missing', samples: [] };
    const parsed = parseWav(readFileSync(file), file);
    if (!parsed.ok) return { ...clip, status: 'error', error: parsed.error, samples: [] };
    return { ...clip, status: 'ok', samples: Array.from(parsed.samples), durationMs: (parsed.samples.length / RATE) * 1000 };
  });
}

function overlaps(accept, region) {
  const start = region[0] ?? 0;
  const end = region[1] ?? start;
  return accept.endMs >= start - 200 && accept.startMs <= end + 200;
}

function matchOneToOne(accepts, regions) {
  const used = new Set();
  const assigned = regions.map(() => null);
  regions.forEach((region, regionIndex) => {
    const index = accepts.findIndex((accept, position) => !used.has(position) && overlaps(accept, region));
    if (index >= 0) {
      used.add(index);
      assigned[regionIndex] = index;
    }
  });
  return { assigned, unmatched: accepts.filter((_, index) => !used.has(index)) };
}

function percentile(values, p) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[index] ?? null;
}

function stageOf(row) {
  if (row.assigned) {
    if (row.personalRing) return { stage: 0, detail: 'accepted through personal on the production ring slice', measured: true };
    const localWouldKeep = row.personalBurstLocal === true;
    if (!row.ringFramedOnBurst) {
      return {
        stage: 8,
        detail: localWouldKeep
          ? 'production slice peak is outside the burst; a burst-local slice would be kept'
          : `production slice peak is outside the burst; burst-local slice is also rejected (${row.burst?.topLocal ?? 'no class'})`,
        measured: true,
      };
    }
    if (!row.yamnetRing) return { stage: 9, detail: row.yamnetDetail ?? 'YAMNet rejected the burst-centered slice', measured: true };
    return { stage: 10, detail: row.personalDetail ?? 'personal layer rejected', measured: true };
  }
  if (row.collisionBurst) {
    return {
      stage: 5,
      detail: `same burst ${row.collisionBurst.startMs}-${row.collisionBurst.endMs} already matched to an earlier region; gap did not emit a second candidate`,
      measured: true,
    };
  }
  if (row.peakDb < row.thresholdDb) {
    return {
      stage: 4,
      detail: `peak ${row.peakDb.toFixed(1)} dBFS below fixed gate ${row.thresholdDb.toFixed(1)} dBFS`,
      measured: true,
    };
  }
  if (row.shortClose && row.shortClose.duration < 120) {
    return { stage: 5, detail: `above-threshold run ${row.shortClose.duration} ms is under the 120 ms minimum`, measured: true };
  }
  if (row.phaseAtPeak === 'cooldown') {
    return { stage: 7, detail: `peak frame is in cooldown until ${row.cooldownUntil} ms`, measured: true };
  }
  if (row.phaseAtPeak === 'sustained' || row.rejectedOnset) {
    return { stage: 6, detail: row.rejectedOnset?.reason ?? 'inside sustained bed and no burst was emitted', measured: true };
  }
  if (row.runAboveMs < 120) {
    return { stage: 5, detail: `contiguous run intersecting the region is ${row.runAboveMs} ms`, measured: true };
  }
  if (row.runAboveMs >= 1500) {
    return { stage: 6, detail: `run ${row.runAboveMs} ms reached sustained instead of a burst`, measured: true };
  }
  return { stage: 6, detail: 'level miss without a burst; phase did not match a quieter rule', measured: true };
}

async function replayBench(page, clips) {
  const enroll = clips.filter((clip) => clip.enroll && clip.status === 'ok');
  const test = clips.filter((clip) => !clip.enroll && clip.status === 'ok');
  const built = await page.evaluate(async (packed) => {
    const embedMod = await import('/src/audio/input/acousticEmbed.ts');
    const pcmMod = await import('/src/audio/input/pcmCapture.ts');
    const vectors = packed.map((samples) => {
      const slice = pcmMod.extractPeakCenteredSlice(Float32Array.from(samples), pcmMod.SLICE_SAMPLES);
      return Array.from(embedMod.acousticEmbedding(slice));
    });
    return { vectors, threshold: vectors.length >= 5 ? embedMod.computeLeaveOneOutThreshold(vectors) : null };
  }, enroll.map((clip) => clip.samples));

  const clipsOut = [];
  for (const clip of test) {
    const result = await page.evaluate(
      async ({ samples, enrollVectors, threshold }) => {
        const detectorMod = await import('/src/audio/input/detector.ts');
        const framerMod = await import('/src/audio/input/levelFramer.ts');
        const yamnetMod = await import('/src/audio/input/yamnetClassifier.ts');
        const gateMod = await import('/src/audio/input/cascadeGate.ts');
        const embedMod = await import('/src/audio/input/acousticEmbed.ts');
        const pcmMod = await import('/src/audio/input/pcmCapture.ts');
        const defs = detectorMod.detectorDefaults;
        const audio = Float32Array.from(samples);
        const fixed = new detectorMod.VocalDetector({ noiseFloorDb: -60, marginDb: 15 });
        const adaptive = new detectorMod.VocalDetector({});
        fixed.arm();
        adaptive.arm();
        const framer = new framerMod.LevelFramer();
        const ring = new pcmMod.ContiguousRing(pcmMod.RING_SAMPLES);
        const bursts = [];
        const sustained = [];
        const shortCloses = [];
        const rejectedOnsets = [];
        const regionFrames = [];
        let cursor = 0;

        const meanAbsStep = (frames) => {
          if (frames.length < 2) return Number.POSITIVE_INFINITY;
          let sum = 0;
          for (let i = 1; i < frames.length; i += 1) sum += Math.abs(frames[i].db - frames[i - 1].db);
          return sum / (frames.length - 1);
        };
        const medianCrest = (frames) => {
          if (frames.length < defs.tvOnsetMinCrestFrames) return null;
          const crests = [];
          for (const frame of frames) {
            if (frame.crest == null || !Number.isFinite(frame.crest)) return null;
            crests.push(frame.crest);
          }
          crests.sort((a, b) => a - b);
          return crests[Math.floor(crests.length / 2)] ?? null;
        };
        const onsetReason = (onset) => {
          const duration = onset.lastHigh - onset.start;
          const rise = onset.peak - onset.bed;
          const voiced = onset.frames.filter((sample) => sample.t <= onset.lastHigh);
          const rough = meanAbsStep(voiced);
          const crest = medianCrest(voiced);
          if (duration < defs.tvOnsetMinMs || duration > defs.tvOnsetMaxMs) return { reason: `duration ${Math.round(duration)} ms`, duration, rise, rough, crest };
          if (rise < defs.tvOnsetRiseDb) return { reason: `rise ${rise.toFixed(2)} dB`, duration, rise, rough, crest };
          if (onset.peak < defs.tvOnsetPeakMinDb) return { reason: `peak ${onset.peak.toFixed(1)} dBFS`, duration, rise, rough, crest };
          if (rough > defs.tvOnsetRoughMax) return { reason: `roughness ${rough.toFixed(2)} dB`, duration, rise, rough, crest };
          if (crest == null) return { reason: 'crest unavailable', duration, rise, rough, crest };
          if (crest < defs.tvOnsetCrestMin || crest > defs.tvOnsetCrestMax) return { reason: `crest ${crest.toFixed(2)}`, duration, rise, rough, crest };
          return { reason: 'criteria met but no burst was emitted', duration, rise, rough, crest };
        };
        const copyOnset = (onset) =>
          onset
            ? {
                start: onset.start,
                lastHigh: onset.lastHigh,
                peak: onset.peak,
                bed: onset.bed,
                frames: onset.frames.map((frame) => ({ t: frame.t, db: frame.db, crest: frame.crest })),
              }
            : null;
        const classify = (slice) => {
          const started = performance.now();
          const usable = slice && yamnetMod.hasUsablePcm(slice) ? slice : null;
          const reading = usable ? yamnetMod.classifySlice(usable) : yamnetMod.unavailableReading('pcm');
          const steady = reading.topClass === 'Music' && usable ? gateMod.steadyVoicedTone(usable) : false;
          const blocked = reading.status === 'ready' && gateMod.burstRejection(reading.topClass, steady, reading.top) !== null;
          let score = null;
          if (!blocked && reading.status === 'ready' && usable && enrollVectors.length >= 5) {
            score = embedMod.topKCosineScore(embedMod.acousticEmbedding(usable), enrollVectors);
          }
          const decision = gateMod.decideCascade({
            yamnetStatus: reading.status,
            topClass: reading.topClass,
            personalEnabled: enrollVectors.length >= 5,
            enrolled: enrollVectors.length,
            score,
            threshold,
            steadyVowel: steady,
            classes: reading.top,
          });
          const yamnetKept = reading.status === 'ready' && gateMod.burstRejection(reading.topClass, steady, reading.top) === null;
          return {
            ms: performance.now() - started,
            topClass: reading.topClass,
            score: reading.top?.[0]?.score ?? null,
            status: reading.status,
            yamnetKept,
            personalScore: score,
            personalKept: decision.accepted,
            verdict: decision.verdict,
          };
        };

        for (let offset = 0; offset < audio.length; offset += 320) {
          const chunk = audio.subarray(offset, Math.min(audio.length, offset + 320));
          ring.push(chunk);
          cursor += chunk.length;
          for (const frame of framer.push(chunk, 0)) {
            const before = {
              phase: fixed.phase,
              origin: fixed.origin,
              lastAbove: fixed.lastAbove,
              onset: copyOnset(fixed.onset),
            };
            const events = fixed.push(frame);
            adaptive.push(frame);
            const burst = events.find((event) => event.type === 'burst');
            const becameSustained = events.find((event) => event.type === 'sustained');
            if (becameSustained) sustained.push({ startMs: becameSustained.start });
            if (before.onset && !fixed.onset && !burst) rejectedOnsets.push({ ...before.onset, ...onsetReason(before.onset) });
            if (before.phase === 'open' && fixed.phase === 'idle' && !burst) {
              shortCloses.push({ origin: before.origin, lastAbove: before.lastAbove, duration: before.lastAbove - before.origin });
            }
            if (burst) {
              const contiguous = ring.contiguous();
              const ringStart = cursor - contiguous.length;
              const burstStartSample = Math.floor((burst.start / 1000) * 16000);
              const burstEndSample = Math.ceil(((burst.end + 20) / 1000) * 16000);
              const localStart = Math.max(0, burstStartSample - ringStart);
              const localEnd = Math.min(contiguous.length, Math.max(localStart, burstEndSample - ringStart));
              let localPeak = localStart;
              let localBest = -1;
              for (let i = localStart; i < localEnd; i += 1) {
                const energy = (contiguous[i] ?? 0) ** 2;
                if (energy > localBest) {
                  localBest = energy;
                  localPeak = i;
                }
              }
              let globalPeak = 0;
              let globalBest = -1;
              for (let i = 0; i < contiguous.length; i += 1) {
                const energy = (contiguous[i] ?? 0) ** 2;
                if (energy > globalBest) {
                  globalBest = energy;
                  globalPeak = i;
                }
              }
              const center = Math.floor(pcmMod.SLICE_SAMPLES / 2);
              const ringSliceStart = globalPeak - center;
              const burstSliceStart = localPeak - center;
              const take = (peak) => {
                const out = new Float32Array(pcmMod.SLICE_SAMPLES);
                const start = peak - center;
                for (let i = 0; i < out.length; i += 1) {
                  const src = start + i;
                  if (src >= 0 && src < contiguous.length) out[i] = contiguous[src] ?? 0;
                }
                return out;
              };
              const toMs = (index) => ((ringStart + index) / 16000) * 1000;
              const ringClass = classify(take(globalPeak));
              const burstClass = classify(localEnd > localStart ? take(localPeak) : take(globalPeak));
              bursts.push({
                startMs: burst.start,
                endMs: burst.end,
                peakDb: burst.peakDb,
                emitMs: frame.t,
                ringPeakMs: Math.round(toMs(globalPeak)),
                burstPeakMs: Math.round(toMs(localPeak)),
                ringFramedOnBurst: globalPeak >= localStart && globalPeak < localEnd,
                localSpan: [ringStart + localStart, ringStart + localEnd],
                ringSliceSpan: [ringStart + ringSliceStart, ringStart + ringSliceStart + pcmMod.SLICE_SAMPLES],
                burstSliceSpan: [ringStart + burstSliceStart, ringStart + burstSliceStart + pcmMod.SLICE_SAMPLES],
                ring: ringClass,
                burstLocal: burstClass,
              });
            }
            regionFrames.push({
              t: frame.t,
              db: frame.db,
              threshold: fixed.thresholdDb(),
              phase: fixed.phase,
              cooldownUntil: fixed.cooldownUntil,
              adaptiveThreshold: adaptive.thresholdDb(),
              adaptivePhase: adaptive.phase,
              adaptiveWarmup: adaptive.warmupOrigin !== null && frame.t - adaptive.warmupOrigin < 300 && adaptive.fixedFloor === undefined,
            });
          }
        }
        return { bursts, sustained, shortCloses, rejectedOnsets, regionFrames, phaseSeen: regionFrames[0]?.phase !== undefined };
      },
      { samples: clip.samples, enrollVectors: built.vectors, threshold: built.threshold },
    );
    clipsOut.push({ clip, result, threshold: built.threshold, enroll: enroll.length });
  }
  return clipsOut;
}

function summariseClip(clip, result) {
  const accepts = result.bursts.map((burst) => ({ startMs: burst.startMs, endMs: burst.endMs }));
  const regions = clip.role === 'intended' ? clip.regionsMs : [];
  const matched = matchOneToOne(accepts, regions);
  const rows = regions.map((region, index) => {
    const frames = result.regionFrames.filter((frame) => frame.t >= region[0] && frame.t <= region[1]);
    const peakFrame = frames.reduce((best, frame) => (best == null || frame.db > best.db ? frame : best), null);
    let run = 0;
    if (peakFrame) {
      const ordered = result.regionFrames;
      const at = ordered.findIndex((frame) => frame.t === peakFrame.t);
      let left = at;
      let right = at;
      while (left > 0 && ordered[left - 1].db >= ordered[left - 1].threshold) left -= 1;
      while (right + 1 < ordered.length && ordered[right + 1].db >= ordered[right + 1].threshold) right += 1;
      run = ordered[right].t - ordered[left].t + 20;
    }
    const assignedIndex = matched.assigned[index];
    const assigned = assignedIndex == null ? null : result.bursts[assignedIndex];
    const collision = assigned
      ? null
      : result.bursts.find((burst) => overlaps(burst, region)) ?? null;
    const shortClose = result.shortCloses.find((item) => item.origin <= region[1] + 200 && item.lastAbove >= region[0] - 200) ?? null;
    const rejectedOnset =
      result.rejectedOnsets.find((item) => item.lastHigh >= region[0] - 200 && item.start <= region[1] + 200) ?? null;
    const adaptiveBlocked =
      peakFrame == null
        ? 'no-frame'
        : peakFrame.adaptiveWarmup
          ? 'warmup'
          : peakFrame.db < peakFrame.adaptiveThreshold
            ? 'threshold'
            : 'above-adaptive-gate';
    const row = {
      file: clip.file,
      region,
      peakDb: peakFrame?.db ?? -Infinity,
      thresholdDb: peakFrame?.threshold ?? -45,
      aboveMs: frames.filter((frame) => frame.db >= frame.threshold).length * 20,
      runAboveMs: run,
      phaseAtPeak: peakFrame?.phase ?? 'none',
      cooldownUntil: peakFrame?.cooldownUntil ?? null,
      assigned: Boolean(assigned),
      ringFramedOnBurst: assigned ? assigned.ringFramedOnBurst : null,
      yamnetRing: assigned ? assigned.ring.yamnetKept : null,
      personalRing: assigned ? assigned.ring.personalKept : null,
      yamnetBurstLocal: assigned ? assigned.burstLocal.yamnetKept : null,
      personalBurstLocal: assigned ? assigned.burstLocal.personalKept : null,
      yamnetDetail: assigned ? `${assigned.ring.topClass} ${assigned.ring.score}` : null,
      personalDetail: assigned && assigned.ring.personalScore != null ? `score ${assigned.ring.personalScore.toFixed(3)}` : null,
      collisionBurst: collision ? { startMs: collision.startMs, endMs: collision.endMs } : null,
      shortClose,
      rejectedOnset: rejectedOnset ? { reason: rejectedOnset.reason, start: rejectedOnset.start, lastHigh: rejectedOnset.lastHigh } : null,
      adaptiveBlocked,
      classifyMs: assigned?.ring.ms ?? null,
      audioLatencyMs: assigned ? assigned.emitMs - region[1] : null,
      burst: assigned
        ? {
            startMs: assigned.startMs,
            endMs: assigned.endMs,
            ringPeakMs: assigned.ringPeakMs,
            burstPeakMs: assigned.burstPeakMs,
            ring: assigned.ring.verdict,
            burstLocal: assigned.burstLocal.verdict,
            topRing: assigned.ring.topClass,
            topLocal: assigned.burstLocal.topClass,
          }
        : null,
    };
    const stage = stageOf(row);
    return { ...row, stage: stage.stage, stageDetail: stage.detail };
  });
  return {
    file: clip.file,
    role: clip.role,
    durationMs: clip.durationMs,
    level: result.bursts.length,
    yamnet: result.bursts.filter((burst) => burst.ring.yamnetKept).length,
    personal: result.bursts.filter((burst) => burst.ring.personalKept).length,
    yamnetBurstLocal: result.bursts.filter((burst) => burst.burstLocal.yamnetKept).length,
    personalBurstLocal: result.bursts.filter((burst) => burst.burstLocal.personalKept).length,
    misframed: result.bursts.filter((burst) => !burst.ringFramedOnBurst).length,
    regions: rows,
    bursts: result.bursts.map((burst) => ({
      startMs: burst.startMs,
      endMs: burst.endMs,
      ringFramedOnBurst: burst.ringFramedOnBurst,
      ringPeakMs: burst.ringPeakMs,
      burstPeakMs: burst.burstPeakMs,
      topRing: burst.ring.topClass,
      topLocal: burst.burstLocal.topClass,
      yamnetRing: burst.ring.yamnetKept,
      yamnetLocal: burst.burstLocal.yamnetKept,
      personalRing: burst.ring.personalKept,
      personalLocal: burst.burstLocal.personalKept,
      localSpan: burst.localSpan,
      classifyMs: burst.ring.ms,
    })),
  };
}

function tally(rows) {
  const counts = {};
  for (let stage = 0; stage <= 11; stage += 1) counts[stage] = 0;
  for (const row of rows) counts[row.stage] = (counts[row.stage] ?? 0) + 1;
  return counts;
}

async function main() {
  const vite = await createVite({ server: { host: '127.0.0.1', port: 5211, strictPort: false }, logLevel: 'error' });
  await vite.listen();
  const address = vite.httpServer?.address();
  const port = typeof address === 'object' && address ? address.port : 5211;
  const browser = await chromium.launch({ channel: 'chrome', headless: true }).catch(() => chromium.launch({ headless: true }));
  const page = await browser.newPage();
  const report = { budgetMs: BUDGET_MS, benches: {} };
  try {
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    const ready = await page.evaluate(async () => {
      const yamnet = await import('/src/audio/input/yamnetClassifier.ts');
      return yamnet.ensureYamnet();
    });
    console.log(`yamnet ${ready}`);
    if (ready !== 'ready') throw new Error(`yamnet ${ready}`);
    for (const name of BENCHES) {
      console.log(`\n${name}`);
      const replayed = await replayBench(page, loadBench(name));
      const clips = replayed.map(({ clip, result }) => summariseClip(clip, result));
      const intended = clips.filter((clip) => clip.role === 'intended').flatMap((clip) => clip.regions);
      const latencies = intended.map((row) => row.audioLatencyMs).filter((value) => Number.isFinite(value));
      const classify = clips.flatMap((clip) => clip.bursts.map((burst) => burst.classifyMs)).filter((value) => Number.isFinite(value));
      const summary = {
        regions: intended.length,
        acceptedPersonal: intended.filter((row) => row.stage === 0).length,
        stages: tally(intended),
        audioLatency: { p50: percentile(latencies, 0.5), p95: percentile(latencies, 0.95), n: latencies.length, budgetMs: BUDGET_MS, overBudget: latencies.filter((value) => value > BUDGET_MS).length },
        classifyMs: { p50: percentile(classify, 0.5), p95: percentile(classify, 0.95), n: classify.length, timeouts: 0 },
        clips: clips.map((clip) => ({
          file: clip.file,
          role: clip.role,
          durationMs: Math.round(clip.durationMs),
          level: clip.level,
          yamnet: clip.yamnet,
          personal: clip.personal,
          yamnetBurstLocal: clip.yamnetBurstLocal,
          personalBurstLocal: clip.personalBurstLocal,
          misframed: clip.misframed,
        })),
        misses: intended.filter((row) => row.stage !== 0).map((row) => ({
          file: row.file,
          region: row.region,
          stage: row.stage,
          detail: row.stageDetail,
          peakDb: Math.round(row.peakDb * 10) / 10,
          phase: row.phaseAtPeak,
          aboveMs: row.aboveMs,
          runAboveMs: row.runAboveMs,
          adaptiveBlocked: row.adaptiveBlocked,
          a2: row.burst,
        })),
      };
      report.benches[name] = summary;
      console.log(JSON.stringify({ stages: summary.stages, accepted: summary.acceptedPersonal, regions: summary.regions, clips: summary.clips, latency: summary.audioLatency }, null, 2));
    }
  } finally {
    await browser.close().catch(() => undefined);
    await vite.close();
  }
  const out = resolve('local-notes/sprint-a/a1-failure-stages.json');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`\nWrote ${out}`);
}

await main();
