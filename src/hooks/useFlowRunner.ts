import { useCallback, useEffect, useRef, useState } from 'react';
import { cancelSpeech, getMarathiVoice, speak } from '../audio/output/browserTts';
import { loadClipManifest } from '../audio/clips';
import { clipManifest } from '../audio/output/clipManifest';
import { sharedPlayer, type AudioPlayer } from '../audio/output/player';
import { resolveVoice, type ClipManifest, type ResolvedVoice } from '../audio/output/voiceChain';
import { timeBucket } from '../domain/bucket';
import type { Effect, Event, FlowContext, FlowState } from '../domain/flow/events';
import { effectsFor, initialState, reduce, timerKey } from '../domain/flow/machine';
import { buildFlowContext } from '../domain/flow/options';
import { currentOption } from '../domain/flow/selectors';
import { readRunOverride } from '../domain/flow/testOverride';
import { cappedMs } from '../domain/flow/timing';
import { mr } from '../domain/strings.mr';
import type { CategoryId, Item, Selection, Settings, VoicePreference } from '../domain/types';
import { advanceRun, type OpenRun, type RunDiagnostics } from '../domain/runTrace';
import { addSelection, confirmedSelectionId, createRunId, listSelections } from '../storage/history';
import { ensureSeed, listItems } from '../storage/items';
import { saveTrace } from '../storage/traces';
import { listTodayCards } from '../storage/today';
import { resolveResponseMode, setSessionTouch } from '../storage/sessionMode';
import { getSettings } from '../storage/settings';

export type AudioPort = Pick<AudioPlayer, 'unlock' | 'play' | 'stop' | 'on'> & {
  playTone?(ms: number): Promise<void>;
  startChime?(): void;
  stopChime?(): void;
};

/** A long हा rings तातडीचं only when the caregiver opted in and that option is offered. */
export function shouldForwardLongHa(
  state: FlowState,
  ctx: FlowContext | null,
  voiceHoldEnabled: boolean,
): boolean {
  if (!voiceHoldEnabled || !ctx || state.kind !== 'scan') return false;
  return currentOption(state, ctx)?.kind === 'call-bell';
}

export type SpeechPort = {
  speak(text: string): Promise<void>;
  cancel(): void;
  marathiAvailable(): Promise<boolean>;
};

const browserSpeech: SpeechPort = {
  speak,
  cancel: cancelSpeech,
  marathiAvailable: async () => Boolean(await getMarathiVoice()),
};

export type MicPort = {
  arm(): void;
  disarm(): void;
};

export const noopMic: MicPort = {
  arm() {},
  disarm() {},
};

export type Clock = {
  setTimeout(callback: () => void, ms: number): number;
  clearTimeout(id: number): void;
  now(): number;
};

export const browserClock: Clock = {
  setTimeout: (callback, ms) => window.setTimeout(callback, ms),
  clearTimeout: (id) => window.clearTimeout(id),
  now: () => Date.now(),
};

export type RunnerSnapshot = {
  items: Item[];
  settings: Settings;
  selections?: Selection[];
  todayCards?: Awaited<ReturnType<typeof listTodayCards>>;
};

type WaitBox = { id: number; resolve: (ok: boolean) => void };

export type FlowRunnerOptions = {
  search?: string;
  snapshot?: RunnerSnapshot;
  load?: () => Promise<RunnerSnapshot>;
  audio?: AudioPort;
  speech?: SpeechPort;
  mic?: MicPort;
  clock?: Clock;
  manifest?: ClipManifest;
  initialGuessId?: string | null;
  initialCategoryId?: CategoryId | null;
  reloadToken?: number;
  /** Today drawer is open. The scan mic is released until it closes. */
  pausedForDrawer?: boolean;
  onStopped?: () => void;
  /** Latest bedside filter state. Read when a run closes. Not stored with audio. */
  diagnosticsRef?: { readonly current: RunDiagnostics };
};

async function defaultLoad(): Promise<RunnerSnapshot> {
  await ensureSeed();
  const [items, settings, selections, todayCards] = await Promise.all([
    listItems(),
    getSettings(),
    listSelections(),
    listTodayCards(),
  ]);
  return { items, settings, selections, todayCards };
}

function isAudioFailed(state: FlowState): boolean {
  return 'audioFailed' in state && state.audioFailed;
}

export function useFlowRunner(options: FlowRunnerOptions = {}) {
  const audioRef = useRef<AudioPort>(options.audio ?? sharedPlayer());
  const speechRef = useRef<SpeechPort>(options.speech ?? browserSpeech);
  const micRef = useRef<MicPort>(options.mic ?? noopMic);
  const clockRef = useRef<Clock>(options.clock ?? browserClock);
  const manifestRef = useRef<ClipManifest>(options.manifest ?? clipManifest);
  const preferenceRef = useRef<VoicePreference>('family-first');
  audioRef.current = options.audio ?? audioRef.current;
  speechRef.current = options.speech ?? speechRef.current;
  micRef.current = options.mic ?? micRef.current;
  clockRef.current = options.clock ?? clockRef.current;
  manifestRef.current = options.manifest ?? manifestRef.current;

  const [state, setState] = useState<FlowState>(initialState);
  const [ctx, setCtx] = useState<FlowContext | null>(null);
  const [ready, setReady] = useState(false);
  const [audioState, setAudioState] = useState<'playing' | 'idle'>('idle');
  const [caption, setCaption] = useState<string | null>(null);

  const stateRef = useRef<FlowState>(initialState);
  const ctxRef = useRef<FlowContext | null>(null);
  const generation = useRef(0);
  const timers = useRef<number[]>([]);
  const waits = useRef<WaitBox[]>([]);
  const logged = useRef(new Set<string>());
  const runId = useRef(createRunId());
  const openRun = useRef<OpenRun | null>(null);
  const onStoppedRef = useRef(options.onStopped);
  const guessRef = useRef(options.initialGuessId ?? null);
  const categoryRef = useRef(options.initialCategoryId ?? null);
  onStoppedRef.current = options.onStopped;
  guessRef.current = options.initialGuessId ?? null;
  categoryRef.current = options.initialCategoryId ?? null;

  const clearTimers = useCallback(() => {
    for (const id of timers.current) clockRef.current.clearTimeout(id);
    timers.current = [];
    for (const wait of waits.current) wait.resolve(false);
    waits.current = [];
  }, []);

  const wait = useCallback((ms: number) => {
    return new Promise<boolean>((resolve) => {
      const box: WaitBox = { id: 0, resolve };
      box.id = clockRef.current.setTimeout(() => {
        waits.current = waits.current.filter((item) => item !== box);
        resolve(true);
      }, ms);
      waits.current.push(box);
      timers.current.push(box.id);
    });
  }, []);

  const writeLog = useCallback((selection: Effect & { type: 'log' }) => {
    const row = selection.selection;
    const confirmId =
      row.outcome === 'confirmed' ? confirmedSelectionId(runId.current, row.itemId, row.categoryId) : null;
    const key = confirmId ?? `${row.outcome}:${row.itemId}:${row.method}:${timerKey(stateRef.current)}`;
    if (logged.current.has(key)) return;
    logged.current.add(key);
    const at = clockRef.current.now();
    void addSelection({
      ...(confirmId ? { id: confirmId } : {}),
      itemId: row.itemId,
      categoryId: row.categoryId,
      at,
      bucket: timeBucket(at),
      outcome: row.outcome,
      method: row.method,
    }).catch(() => undefined);
  }, []);

  const diagnosticsRef = useRef(options.diagnosticsRef);
  diagnosticsRef.current = options.diagnosticsRef;
  const observeRef = useRef<(next: FlowState) => void>(() => undefined);
  observeRef.current = (next: FlowState) => {
    const provided = diagnosticsRef.current?.current;
    const diagnostics: RunDiagnostics = provided ?? {
      mode: ctxRef.current?.responseMode ?? 'voice-caregiver-confirm',
      filterStatus: 'unavailable',
    };
    const step = advanceRun(openRun.current, next, clockRef.current.now(), diagnostics);
    openRun.current = step.open;
    if (step.finished) void saveTrace(step.finished).catch(() => undefined);
  };

  const dispatchRef = useRef<(event: Event) => void>(() => undefined);
  const applyRef = useRef<(next: FlowState) => void>(() => undefined);

  const playCapped = useCallback(
    async (voice: Extract<ResolvedVoice, { kind: 'blob' | 'url' }>) => {
      const source = voice.kind === 'blob' ? { blob: voice.blob } : { url: voice.url };
      const cap = ctxRef.current?.clipCapMs;
      if (!cap) {
        await audioRef.current.play(source);
        return;
      }
      let settled = false;
      await new Promise<void>((resolve, reject) => {
        const capId = clockRef.current.setTimeout(() => {
          if (settled) return;
          audioRef.current.stop();
          resolve();
        }, cap);
        timers.current.push(capId);
        audioRef.current.play(source).then(
          () => {
            settled = true;
            clockRef.current.clearTimeout(capId);
            resolve();
          },
          (error: unknown) => {
            settled = true;
            clockRef.current.clearTimeout(capId);
            reject(error instanceof Error ? error : new Error('audio'));
          },
        );
      });
    },
    [],
  );

  const runPlay = useCallback(
    async (effect: Extract<Effect, { type: 'play' }>, gen: number) => {
      setAudioState('playing');
      try {
        const request = {
          recording: effect.clip.recording,
          seedClipKey: effect.clip.seedClipKey,
          labelMr: effect.labelMr,
        };
        await loadClipManifest();
        if (generation.current !== gen) return;
        // A saved clip does not need a speech-synthesis voice list. That lookup
        // waits up to 1.5 s and would push the listen window past the test burst.
        let voice = resolveVoice(request, manifestRef.current, {
          voices: [],
          preference: preferenceRef.current,
        });
        if (voice.kind === 'tone') {
          const marathi = await speechRef.current.marathiAvailable();
          if (generation.current !== gen) return;
          voice = resolveVoice(request, manifestRef.current, {
            voices: marathi ? [{ lang: 'mr-IN', localService: true }] : [],
            preference: preferenceRef.current,
          });
        }
        if (voice.kind === 'tone') {
          setCaption(voice.caption);
          const tone = audioRef.current.playTone?.(150) ?? Promise.resolve();
          const ok = await wait(cappedMs(voice.estimateMs, ctxRef.current?.clipCapMs));
          void tone;
          if (!ok || generation.current !== gen) return;
          setAudioState('idle');
          dispatchRef.current({ type: 'CLIP_ENDED' });
          return;
        }
        if (voice.kind === 'speech') {
          setCaption(null);
          await speechRef.current.speak(voice.text);
          if (generation.current !== gen) return;
          setAudioState('idle');
          dispatchRef.current({ type: 'CLIP_ENDED' });
          return;
        }
        setCaption(null);
        await playCapped(voice);
        if (generation.current !== gen) return;
        if (effect.follow && (voice.kind === 'blob' || voice.kind === 'url')) {
          const follow = resolveVoice(
            { recording: effect.follow.recording, seedClipKey: effect.follow.seedClipKey, labelMr: effect.followLabel ?? '' },
            manifestRef.current,
            { voices: [], preference: preferenceRef.current },
          );
          if (follow.kind === 'blob' || follow.kind === 'url') {
            await playCapped(follow);
          } else if (follow.kind === 'speech') {
            await speechRef.current.speak(follow.text);
          }
          if (generation.current !== gen) return;
        }
        setAudioState('idle');
        dispatchRef.current({ type: 'CLIP_ENDED' });
      } catch (error) {
        if (generation.current !== gen) return;
        setAudioState('idle');
        dispatchRef.current({
          type: 'AUDIO_ERROR',
          reason: error instanceof Error ? error.message : 'audio',
        });
      }
    },
    [playCapped, wait],
  );

  applyRef.current = (next: FlowState) => {
    const current = ctxRef.current;
    if (!current) return;
    const gen = ++generation.current;
    clearTimers();
    audioRef.current.stop();
    if (next.kind === 'callBell') {
      try {
        audioRef.current.startChime?.();
      } catch {
        /* The shared context is unlocked on Start. A missing context stays silent. */
      }
    }
    const effects = effectsFor(next, current);
    let arm = false;
    for (const effect of effects) {
      if (effect.type === 'armMic') arm = true;
      if (effect.type === 'disarmMic') arm = false;
      if (effect.type === 'timer') {
        void wait(effect.ms).then((ok) => {
          if (!ok || generation.current !== gen) return;
          dispatchRef.current(effect.event);
        });
      }
      if (effect.type === 'log') writeLog(effect);
      if (effect.type === 'play') void runPlay(effect, gen);
    }
    if (arm) micRef.current.arm();
    else micRef.current.disarm();
    if (isAudioFailed(next)) setCaption(mr['err.clip']);
    else if (!effects.some((effect) => effect.type === 'play')) setCaption(null);
    if (!effects.some((effect) => effect.type === 'play')) setAudioState('idle');
  };

  dispatchRef.current = (event: Event) => {
    const current = ctxRef.current;
    if (!current) return;
    const prev = stateRef.current;
    const next = reduce(prev, event, current);
    if (next === prev) return;
    if ((event.type === 'RESTART' || event.type === 'START') && next.kind === 'prompt') {
      runId.current = createRunId();
    }
    stateRef.current = next;
    setState(next);
    observeRef.current(next);
    if (timerKey(prev) === timerKey(next)) return;
    applyRef.current(next);
  };

  const stop = useCallback(() => {
    generation.current += 1;
    clearTimers();
    audioRef.current.stop();
    speechRef.current.cancel();
    micRef.current.disarm();
    setAudioState('idle');
    setCaption(null);
    const current = ctxRef.current;
    const next = current ? reduce(stateRef.current, { type: 'STOP' }, current) : ({ kind: 'stopped' } as const);
    stateRef.current = next;
    setState(next);
    observeRef.current(next);
    onStoppedRef.current?.();
  }, [clearTimers]);

  const dispatch = useCallback((event: Event) => {
    dispatchRef.current(event);
  }, []);

  useEffect(() => {
    if (options.pausedForDrawer) micRef.current.disarm();
  }, [options.pausedForDrawer]);

  useEffect(() => {
    let cancel = false;
    const search = options.search;
    const snapshot = options.snapshot;
    const load = options.load;
    void (async () => {
      const data = snapshot ?? (await (load ?? defaultLoad)());
      if (cancel) return;
      const override = readRunOverride(
        search ?? (typeof window === 'undefined' ? '' : window.location.search),
      );
      preferenceRef.current = data.settings.voicePreference;
      const built = buildFlowContext({
        items: data.items,
        selections: data.selections ?? [],
        todayCards: data.todayCards ?? [],
        now: new Date(clockRef.current.now()),
        responseMode: resolveResponseMode(override.mode, data.settings.responseMode),
        cycles: data.settings.cycles,
        itemsPerPage: data.settings.itemsPerPage,
        listenMs: override.listenMs ?? data.settings.listenMs,
        clipCapMs: override.clipCapMs,
        promptRecording: data.settings.promptRecording,
        badDayMode: data.settings.badDayMode === true,
      });
      if (cancel) return;
      if (openRun.current) {
        const abandoned = advanceRun(openRun.current, { kind: 'stopped' }, clockRef.current.now(), {
          mode: built.responseMode,
          filterStatus: 'unavailable',
        });
        openRun.current = null;
        if (abandoned.finished) void saveTrace(abandoned.finished).catch(() => undefined);
      }
      runId.current = createRunId();
      ctxRef.current = built;
      setCtx(built);
      let next = reduce(initialState, { type: 'START' }, built);
      if (categoryRef.current) {
        next = reduce(next, { type: 'OPEN_CATEGORY', categoryId: categoryRef.current }, built);
      } else if (guessRef.current) {
        next = reduce(next, { type: 'CAREGIVER_GUESS', itemId: guessRef.current }, built);
      }
      stateRef.current = next;
      setState(next);
      setReady(true);
      observeRef.current(next);
      applyRef.current(next);
    })();
    return () => {
      cancel = true;
      generation.current += 1;
      clearTimers();
      audioRef.current.stop();
      speechRef.current.cancel();
      micRef.current.disarm();
    };
  }, [clearTimers, options.load, options.reloadToken, options.search, options.snapshot]);

  /** Touch for this tab only. The saved response mode is not changed. */
  const switchToTouch = useCallback(() => {
    setSessionTouch(true);
    if (!ctxRef.current) return;
    const nextCtx = { ...ctxRef.current, responseMode: 'touch' as const };
    ctxRef.current = nextCtx;
    setCtx(nextCtx);
    dispatchRef.current({ type: 'RESTART' });
  }, []);

  return {
    state,
    ctx,
    ready,
    audioState,
    caption,
    stop,
    dispatch,
    select: (optionId: string) => dispatch({ type: 'TOUCH_SELECT', optionId }),
    confirmYes: () => dispatch({ type: 'CONFIRM_YES', source: 'caregiver' }),
    confirmNo: () => dispatch({ type: 'CONFIRM_NO', source: 'caregiver' }),
    restart: () => dispatch({ type: 'RESTART' }),
    somethingElse: () => dispatch({ type: 'SOMETHING_ELSE' }),
    back: () => dispatch({ type: 'BACK' }),
    switchToTouch,
    confirmUnsure: () => dispatch({ type: 'CONFIRM_UNSURE', source: 'caregiver' }),
    callBell: () => dispatch({ type: 'CALL_BELL', method: 'touch' }),
    stopCallBell: () => dispatch({ type: 'CALL_BELL_STOP' }),
    playAside: (request: { recording?: Blob; seedClipKey?: string; labelMr: string }) => {
      const gen = ++generation.current;
      clearTimers();
      audioRef.current.stop();
      speechRef.current.cancel();
      micRef.current.disarm();
      setCaption(request.labelMr);
      setAudioState('playing');
      void (async () => {
        try {
          await loadClipManifest();
          if (generation.current !== gen) return;
          let voice = resolveVoice(request, manifestRef.current, {
            voices: [],
            preference: preferenceRef.current,
          });
          if (voice.kind === 'tone') {
            const marathi = await speechRef.current.marathiAvailable();
            if (generation.current !== gen) return;
            voice = resolveVoice(request, manifestRef.current, {
              voices: marathi ? [{ lang: 'mr-IN', localService: true }] : [],
              preference: preferenceRef.current,
            });
          }
          if (generation.current !== gen) return;
          if (voice.kind === 'blob' || voice.kind === 'url') await playCapped(voice);
          else if (voice.kind === 'speech') await speechRef.current.speak(voice.text);
          else {
            setCaption(voice.caption);
            const tone = audioRef.current.playTone?.(220) ?? Promise.resolve();
            await wait(voice.estimateMs);
            void tone;
          }
        } catch {
          if (generation.current !== gen) return;
          setCaption(mr['err.no-voice']);
        }
        if (generation.current !== gen) return;
        setAudioState('idle');
      })();
    },
  };
}
