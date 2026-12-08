import { resolvePublicPath } from '../../ui/publicUrl';
import { rejectKind } from './cascadeGate';

export type YamnetClass = { label: string; score: number };

/** `disabled` is a Settings choice. `loading` is not a fault. `unavailable` is. */
export type YamnetGateStatus = 'ready' | 'unavailable' | 'loading' | 'disabled';

export type YamnetFault = 'none' | 'pcm' | 'empty' | 'model' | 'loading';

export type YamnetReading = {
  status: YamnetGateStatus;
  top: YamnetClass[];
  topClass: string | null;
  rejected: boolean;
  fault: YamnetFault;
};

/** 100 ms at 16 kHz. Shorter or silent buffers are not a YAMNet input. */
const MIN_PCM_SAMPLES = 1_600;

export function hasUsablePcm(samples: ArrayLike<number> | null | undefined): boolean {
  if (!samples || samples.length < MIN_PCM_SAMPLES) return false;
  let energy = 0;
  const step = Math.max(1, Math.floor(samples.length / 800));
  for (let i = 0; i < samples.length; i += step) {
    const value = samples[i] ?? 0;
    energy += value * value;
  }
  return energy > 1e-8;
}

type ClassifierLike = {
  classify: (audio: Float32Array, sampleRate?: number) => unknown;
  close?: () => void;
};

type ReadyHandle = { status: 'ready'; classifier: ClassifierLike };
type IdleHandle = { status: 'unavailable'; classifier: null };

let handle: ReadyHandle | IdleHandle | null = null;
let loading: Promise<'ready' | 'unavailable'> | null = null;
let consoleFiltered = false;

/** TFLite reports a successful CPU delegate as console.error. That line is not a failure. */
function ignoreTfliteInfo(): void {
  if (consoleFiltered || typeof console === 'undefined') return;
  consoleFiltered = true;
  const original = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const text = args.map((part) => (typeof part === 'string' ? part : '')).join(' ');
    if (text.includes('XNNPACK delegate')) return;
    original(...args);
  };
}

/** Local files copied by `npm run setup:yamnet`. No host name is baked into the runtime URL. */
export function yamnetWasmUrl(): string {
  return resolvePublicPath('models/yamnet/wasm');
}

export function yamnetModelUrl(): string {
  return resolvePublicPath('models/yamnet/yamnet.tflite');
}

type CategoryLike = { categoryName?: string; displayName?: string; score?: number };

export function topClassesFromResult(result: unknown, limit = 3): YamnetClass[] {
  const blocks = Array.isArray(result) ? result : result ? [result] : [];
  const rows: YamnetClass[] = [];
  for (const block of blocks) {
    const classifications = (block as { classifications?: { categories?: CategoryLike[] }[] } | null)?.classifications;
    for (const head of classifications ?? []) {
      for (const category of head.categories ?? []) {
        const label = category.categoryName || category.displayName || '';
        if (!label) continue;
        rows.push({ label, score: Number(category.score) || 0 });
      }
    }
  }
  rows.sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  const top: YamnetClass[] = [];
  for (const row of rows) {
    if (seen.has(row.label)) continue;
    seen.add(row.label);
    top.push(row);
    if (top.length >= limit) break;
  }
  return top;
}

export function readingFromTop(top: YamnetClass[], status: YamnetGateStatus): YamnetReading {
  const topClass = top[0]?.label ?? null;
  return {
    status,
    top,
    topClass,
    rejected: status === 'ready' && rejectKind(topClass) !== null,
    fault: 'none',
  };
}

export function unavailableReading(fault: 'pcm' | 'empty' | 'model' = 'model'): YamnetReading {
  return { status: 'unavailable', top: [], topClass: null, rejected: false, fault };
}

export function loadingReading(): YamnetReading {
  return { status: 'loading', top: [], topClass: null, rejected: false, fault: 'loading' };
}

export function disabledReading(): YamnetReading {
  return { status: 'disabled', top: [], topClass: null, rejected: false, fault: 'none' };
}

export async function ensureYamnet(): Promise<'ready' | 'unavailable'> {
  if (handle?.status === 'ready') return 'ready';
  if (handle?.status === 'unavailable') return 'unavailable';
  if (loading) return loading;
  loading = loadYamnet().finally(() => {
    loading = null;
  });
  return loading;
}

async function loadYamnet(): Promise<'ready' | 'unavailable'> {
  ignoreTfliteInfo();
  try {
    const tasks = await import('@mediapipe/tasks-audio');
    const wasm = yamnetWasmUrl();
    const model = yamnetModelUrl();
    if (/^https?:/i.test(wasm) || /^https?:/i.test(model)) {
      throw new Error('YAMNet paths must stay on this origin');
    }
    const fileset = await tasks.FilesetResolver.forAudioTasks(wasm);
    const classifier = await tasks.AudioClassifier.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: model, delegate: 'CPU' },
      maxResults: 10,
      scoreThreshold: 0.01,
    });
    handle = { status: 'ready', classifier };
    return 'ready';
  } catch {
    handle = { status: 'unavailable', classifier: null };
    return 'unavailable';
  }
}

/**
 * Synchronous classify once the files are loaded.
 * Empty PCM and an empty category list are unusable readings, not a हा.
 */
export function classifySlice(samples: Float32Array, sampleRate = 16_000): YamnetReading {
  if (!hasUsablePcm(samples)) return unavailableReading('pcm');
  if (!handle) return loadingReading();
  if (handle.status !== 'ready') return unavailableReading('model');
  try {
    const raw = handle.classifier.classify(samples, sampleRate);
    const top = topClassesFromResult(raw, 8);
    if (top.length === 0) return unavailableReading('empty');
    return readingFromTop(top, 'ready');
  } catch {
    return unavailableReading('model');
  }
}

export function resetYamnetForTests(): void {
  try {
    handle?.classifier?.close?.();
  } catch {
    // The classifier was already closed.
  }
  handle = null;
  loading = null;
}
