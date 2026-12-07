import { resolvePublicPath } from '../../ui/publicUrl';
import { rejectKind } from './cascadeGate';

export type YamnetClass = { label: string; score: number };

export type YamnetReading = {
  status: 'ready' | 'unavailable';
  top: YamnetClass[];
  topClass: string | null;
  rejected: boolean;
};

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

export function unavailableReading(): YamnetReading {
  return { status: 'unavailable', top: [], topClass: null, rejected: false };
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

export function readingFromTop(top: YamnetClass[], status: 'ready' | 'unavailable'): YamnetReading {
  const topClass = top[0]?.label ?? null;
  return {
    status,
    top,
    topClass,
    rejected: status === 'ready' && rejectKind(topClass) !== null,
  };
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
      maxResults: 5,
      scoreThreshold: 0.01,
    });
    handle = { status: 'ready', classifier };
    return 'ready';
  } catch {
    handle = { status: 'unavailable', classifier: null };
    return 'unavailable';
  }
}

/** Synchronous classify once the files are loaded. A miss is `unavailable`, not a throw. */
export function classifySlice(samples: Float32Array, sampleRate = 16_000): YamnetReading {
  if (!handle || handle.status !== 'ready') return unavailableReading();
  try {
    const raw = handle.classifier.classify(samples, sampleRate);
    return readingFromTop(topClassesFromResult(raw, 3), 'ready');
  } catch {
    return unavailableReading();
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
