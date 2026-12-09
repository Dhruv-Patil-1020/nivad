export type LevelFrame = { t: number; db: number };

/** 0–1 paint level from the noise floor. The detector threshold is not involved. */
export function visualLevel(db: number, floor: number): number {
  if (!Number.isFinite(db) || !Number.isFinite(floor)) return 0;
  return Math.min(1, Math.max(0, (db - floor) / 28));
}

/** RMS in dBFS, and peak/RMS. The 1e-9 floor keeps silence finite. */
export function frameLevel(samples: ArrayLike<number>): { db: number; crest: number } {
  if (samples.length === 0) return { db: 20 * Math.log10(1e-9), crest: 0 };
  let sum = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i] ?? 0;
    sum += sample * sample;
    const mag = Math.abs(sample);
    if (mag > peak) peak = mag;
  }
  const rms = Math.sqrt(sum / samples.length);
  return { db: 20 * Math.log10(rms + 1e-9), crest: rms > 1e-6 ? peak / rms : 0 };
}

/** RMS of a time-domain block, in dBFS. The 1e-9 floor keeps silence finite. */
export function rmsToDb(samples: ArrayLike<number>): number {
  return frameLevel(samples).db;
}

/**
 * Poll an AnalyserNode every 20 ms. requestAnimationFrame is not used:
 * it throttles in a background tab and would stall the switch.
 */
export function startLevelMeter(stream: MediaStream, onFrame: (frame: LevelFrame) => void): () => void {
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return () => undefined;
  let context: AudioContext;
  try {
    context = new Ctx();
  } catch {
    return () => undefined;
  }
  let source: MediaStreamAudioSourceNode;
  try {
    source = context.createMediaStreamSource(stream);
  } catch {
    void context.close();
    return () => undefined;
  }
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  const bins = new Float32Array(analyser.fftSize);
  const timer = window.setInterval(() => {
    analyser.getFloatTimeDomainData(bins);
    onFrame({ t: performance.now(), db: rmsToDb(bins) });
  }, 20);
  return () => {
    window.clearInterval(timer);
    source.disconnect();
    void context.close();
  };
}
