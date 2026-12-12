import { useCallback, useEffect, useRef, useState } from 'react';
import { isVoiceMode } from '../audio/input/micStream';
import { cancelSpeech } from '../audio/output/browserTts';
import { loadClipManifest } from '../audio/clips';
import { clipManifest } from '../audio/output/clipManifest';
import { sharedPlayer, type AudioPlayer } from '../audio/output/player';
import { resolveVoice, type ClipManifest, type ResolvedVoice } from '../audio/output/voiceChain';
import { timeBucket } from '../domain/bucket';
import type { Effect, Event, FlowContext, FlowState } from '../domain/flow/events';
import { effectsFor, initialState, reduce, timerKey } from '../domain/flow/machine';
import { buildFlowContext } from '../domain/flow/options';
import { currentOption } from '../domain/flow/selectors';
import { admitVocal, listenWindowId, PLAYBACK_TAIL_MS, type VocalTag } from '../domain/flow/vocalGate';
import { readRunOverride } from '../domain/flow/testOverride';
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
  ensureRunning?(): void;
  claimOwner?(): number;
  stopIfOwner?(ownerId: number): void;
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
  speak: () => Promise.reject(new Error('os-tts-disabled')),
  cancel: cancelSpeech,
  marathiAvailable: async () => false,
};

export type MicPort = {
  arm(): void;
  disarm(): void;
  stopNow?(): void;
  awaitAttach?(): Promise<void>;
};

export const noopMic: MicPort = {
  arm() {},
  disarm() {},
};

export type Clock = {
  setTimeout(callback: () => void, ms: number): number;
  clearTimeout(id: number): void;
  /** Wall clock for stored rows. Not used for admission deadlines. */
  now(): number;
  /** Monotonic clock for pending deadlines, playback tail, and admission. */
  monotonicNow(): number;
};

export const browserClock: Clock = {
  setTimeout: (callback, ms) => window.setTimeout(callback, ms),
  clearTimeout: (id) => window.clearTimeout(id),
  now: () => Date.now(),
  monotonicNow: () => performance.now(),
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
  /** Ambient noise lockout active. Halts playback/timers until user acts. */
  pausedForLockout?: boolean;
  onOpenToday?: () => void;
  onStopped?: () => void;
  /** Latest bedside filter state. Read when a run closes. Not stored with audio. */
  diagnosticsRef?: { readonly current: RunDiagnostics };
  /** True while a burst onset is still open at the listen deadline. */
  candidateRef?: { current: boolean };
  micEpochRef?: { current: number };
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
  const modeOverride = useRef<'partner' | 'touch' | null>(null);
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
  const consumedVocal = useRef(new Set<string>());
  const boundaryMisses = useRef(0);
  const expiredPending = useRef(0);
  const expiredWindows = useRef(new Set<string>());
  const audioLive = useRef(false);
  const tailUntil = useRef(0);
  const openRun = useRef<OpenRun | null>(null);
  const onStoppedRef = useRef(options.onStopped);
  const guessRef = useRef(options.initialGuessId ?? null);
  const categoryRef = useRef(options.initialCategoryId ?? null);
  const snapshotRef = useRef(options.snapshot);
  const loadRef = useRef(options.load);
  const searchRef = useRef(options.search);
  onStoppedRef.current = options.onStopped;
  guessRef.current = options.initialGuessId ?? null;
  categoryRef.current = options.initialCategoryId ?? null;
  snapshotRef.current = options.snapshot;
  loadRef.current = options.load;
  searchRef.current = options.search;

  const clearTimers = useCallback(() => {
    for (const id of timers.current) clockRef.current.clearTimeout(id);
    timers.current = [];
    for (const wait of waits.current) wait.resolve(false);
    waits.current = [];
  }, []);

  const startWait = useCallback((ms: number) => {
    let box!: WaitBox;
    let settled = false;
    const promise = new Promise<boolean>((resolve) => {
      box = {
        id: 0,
        resolve: (ok: boolean) => {
          if (settled) return;
          settled = true;
          waits.current = waits.current.filter((item) => item !== box);
          timers.current = timers.current.filter((id) => id !== box.id);
          resolve(ok);
        },
      };
      box.id = clockRef.current.setTimeout(() => box.resolve(true), ms);
      waits.current.push(box);
      timers.current.push(box.id);
    });
    const cancelWait = () => {
      clockRef.current.clearTimeout(box.id);
      box.resolve(false);
    };
    return { promise, cancel: cancelWait };
  }, []);

  const wait = useCallback((ms: number) => startWait(ms).promise, [startWait]);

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
  const diagnosticsNow = (): RunDiagnostics => {
    const provided = diagnosticsRef.current?.current;
    return {
      ...(modeOverride.current ? { mode: modeOverride.current, filterStatus: 'disabled' as const } : provided ?? {
        mode: ctxRef.current?.responseMode ?? 'voice-caregiver-confirm',
        filterStatus: 'unavailable' as const,
      }),
      boundaryMisses: boundaryMisses.current,
      expiredPendingDecisions: expiredPending.current,
    };
  };
  const resetRunCounters = () => {
    boundaryMisses.current = 0;
    expiredPending.current = 0;
    expiredWindows.current.clear();
  };
  const startRun = () => {
    runId.current = createRunId();
    consumedVocal.current.clear();
    resetRunCounters();
  };
  const closeOpenRun = () => {
    if (!openRun.current) return;
    const closing = advanceRun(openRun.current, { kind: 'stopped' }, clockRef.current.now(), diagnosticsNow());
    openRun.current = null;
    if (closing.finished) void saveTrace(closing.finished).catch(() => undefined);
  };
  observeRef.current = (next: FlowState) => {
    const step = advanceRun(openRun.current, next, clockRef.current.now(), diagnosticsNow());
    openRun.current = step.open;
    if (step.finished) void saveTrace(step.finished).catch(() => undefined);
  };

  const dispatchRef = useRef<(event: Event) => void>(() => undefined);
  const applyRef = useRef<(next: FlowState) => void>(() => undefined);

  const playCapped = useCallback(
    async (voice: Extract<ResolvedVoice, { kind: 'blob' | 'url' }>) => {
      const source = voice.kind === 'blob' ? { blob: voice.blob } : { url: voice.url };
      const cap = ctxRef.current?.clipCapMs;
      // The test cap shortens a clip only after playback has started.
      // A fetch or decode that is still pending must reject, not become CLIP_ENDED.
      if (!cap || cap <= 0) {
        await audioRef.current.play(source);
        return;
      }
      let capId = 0;
      const off = audioRef.current.on('playing', () => {
        if (capId) return;
        capId = clockRef.current.setTimeout(() => {
          capId = 0;
          audioRef.current.stop();
        }, cap);
      });
      try {
        await audioRef.current.play(source);
      } finally {
        off();
        if (capId) clockRef.current.clearTimeout(capId);
      }
    },
    [],
  );

  const runPlay = useCallback(
    async (effect: Extract<Effect, { type: 'play' }>, gen: number) => {
      audioLive.current = true;
      tailUntil.current = Number.POSITIVE_INFINITY;
      setAudioState('playing');
      const fail = (reason: string) => {
        if (generation.current !== gen) return;
        audioLive.current = false;
        tailUntil.current = 0;
        setAudioState('idle');
        setCaption(mr['err.audio']);
        dispatchRef.current({ type: 'AUDIO_ERROR', reason });
      };
      try {
        const request = {
          recording: effect.clip.recording,
          seedClipKey: effect.clip.seedClipKey,
          labelMr: effect.labelMr,
        };
        await loadClipManifest();
        if (generation.current !== gen) return;
        const voice = resolveVoice(request, manifestRef.current, {
          voices: [],
          preference: preferenceRef.current,
        });
        if (voice.kind === 'unavailable') {
          fail('missing-clip');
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
          if (follow.kind === 'blob' || follow.kind === 'url') await playCapped(follow);
          else {
            fail('missing-clip');
            return;
          }
          if (generation.current !== gen) return;
        }
        audioLive.current = false;
        tailUntil.current = clockRef.current.monotonicNow() + PLAYBACK_TAIL_MS;
        setAudioState('idle');
        dispatchRef.current({ type: 'CLIP_ENDED' });
      } catch (error) {
        fail(error instanceof Error ? error.message : 'audio');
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
        const timerEvent = effect.event;
        void wait(effect.ms).then((ok) => {
          if (!ok || generation.current !== gen) return;
          if (timerEvent.type === 'LISTEN_TIMEOUT' && options.candidateRef?.current && !isAudioFailed(stateRef.current)) {
            dispatchRef.current({ type: 'HOLD_PENDING', at: clockRef.current.monotonicNow() });
            return;
          }
          if (timerEvent.type === 'PENDING_EXPIRED') {
            const now = clockRef.current.monotonicNow();
            const deadline = stateRef.current.kind === 'scan' ? stateRef.current.pendingDeadlineAt : undefined;
            if (deadline !== undefined && now <= deadline) {
              const remain = Math.max(1, deadline - now + 1);
              void wait(remain).then((again) => {
                if (!again || generation.current !== gen) return;
                dispatchRef.current({ type: 'PENDING_EXPIRED', at: clockRef.current.monotonicNow() });
              });
              return;
            }
            dispatchRef.current({ type: 'PENDING_EXPIRED', at: now });
            return;
          }
          dispatchRef.current(timerEvent);
        });
      }
      if (effect.type === 'openTodayDrawer') options.onOpenToday?.();
      if (effect.type === 'log') writeLog(effect);
      if (effect.type === 'play') void runPlay(effect, gen);
    }
    if (arm) micRef.current.arm();
    else micRef.current.disarm();
    if (isAudioFailed(next)) setCaption(mr['err.audio']);
    else if (!effects.some((effect) => effect.type === 'play')) setCaption(null);
    if (!effects.some((effect) => effect.type === 'play')) {
      audioLive.current = false;
      setAudioState('idle');
    }
    if (
      !isAudioFailed(next) &&
      !effects.some((effect) => effect.type === 'play') &&
      (next.kind === 'readback' ||
        (next.kind === 'result' && next.play !== 'done') ||
        (next.kind === 'scan' && next.phase === 'speaking'))
    ) {
      dispatchRef.current({ type: 'CLIP_ENDED' });
    }
  };

  dispatchRef.current = (event: Event) => {
    const current = ctxRef.current;
    if (!current) return;
    const prev = stateRef.current;
    const next = reduce(prev, event, current);
    if (next === prev) return;
    if (
      (prev.kind === 'categoryExhausted' && next.kind === 'scan') ||
      ((event.type === 'RESTART' || event.type === 'START') && next.kind === 'prompt')
    ) {
      closeOpenRun();
      startRun();
    }
    if (event.type === 'PENDING_EXPIRED' && next !== prev) {
      expiredPending.current += 1;
      if (prev.kind === 'scan') expiredWindows.current.add(listenWindowId(prev));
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
    audioLive.current = false;
    tailUntil.current = 0;
    audioRef.current.stop();
    speechRef.current.cancel();
    micRef.current.disarm();
    micRef.current.stopNow?.();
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
    if (!options.pausedForLockout) return;
    generation.current += 1;
    clearTimers();
    audioLive.current = false;
    tailUntil.current = 0;
    audioRef.current.stop();
    speechRef.current.cancel();
    micRef.current.disarm();
    micRef.current.stopNow?.();
    setAudioState('idle');
    setCaption(null);
    const current = stateRef.current;
    if (current.kind === 'scan' && current.phase === 'speaking') {
      const settled: FlowState = { ...current, phase: 'listening' };
      stateRef.current = settled;
      setState(settled);
      observeRef.current(settled);
    } else {
      observeRef.current(current);
    }
  }, [clearTimers, options.pausedForLockout]);

  useEffect(() => {
    let cancel = false;
    const ownerId = audioRef.current.claimOwner?.();
    const search = searchRef.current;
    const snapshot = snapshotRef.current;
    const load = loadRef.current;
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
        responseMode: modeOverride.current ?? resolveResponseMode(override.mode, data.settings.responseMode),
        cycles: data.settings.cycles,
        itemsPerPage: data.settings.itemsPerPage,
        listenMs: override.listenMs ?? data.settings.listenMs,
        clipCapMs: override.clipCapMs,
        promptRecording: data.settings.promptRecording,
        badDayMode: data.settings.badDayMode === true,
        priorityLayout: data.settings.priorityLayout,
        decision: data.settings.dailyDecision,
        retiredSeedIds: data.settings.retiredSeedIds,
      });
      if (cancel) return;
      if (openRun.current) closeOpenRun();
      startRun();
      ctxRef.current = built;
      setCtx(built);
      let next = reduce(initialState, { type: 'START' }, built);
      if (categoryRef.current) {
        built.directTouch = built.responseMode === 'touch' && categoryRef.current !== 'urgent' && !built.badDayMode;
        next = reduce(next, { type: 'OPEN_CATEGORY', categoryId: categoryRef.current }, built);
      } else if (guessRef.current) {
        next = reduce(next, { type: 'CAREGIVER_GUESS', itemId: guessRef.current }, built);
      }
      stateRef.current = next;
      setState(next);
      setReady(true);
      observeRef.current(next);
      if (
        isVoiceMode(built.responseMode) &&
        !override.testTiming &&
        micRef.current.awaitAttach
      ) {
        const gen = generation.current;
        const aborted = () => cancel || generation.current !== gen || stateRef.current.kind === 'stopped';
        const startedAt = clockRef.current.monotonicNow();
        const cap = startWait(500);
        await Promise.race([
          micRef.current.awaitAttach().catch(() => undefined),
          cap.promise,
        ]);
        cap.cancel();
        if (aborted()) return;
        const elapsed = Math.max(0, clockRef.current.monotonicNow() - startedAt);
        const settleMs = Math.min(350, Math.max(0, 500 - elapsed));
        if (settleMs > 0) {
          const settle = startWait(settleMs);
          const ok = await settle.promise;
          if (!ok || aborted()) return;
        }
      }
      applyRef.current(next);
    })();
    return () => {
      cancel = true;
      generation.current += 1;
      clearTimers();
      speechRef.current.cancel();
      micRef.current.disarm();
      const epoch = generation.current;
      // StrictMode runs this cleanup and then the effect again before the
      // first clip's play() microtask. Stopping immediately cancels item 0.
      queueMicrotask(() => {
        if (generation.current !== epoch) return;
        if (ownerId !== undefined && audioRef.current.stopIfOwner) {
          audioRef.current.stopIfOwner(ownerId);
        } else {
          audioRef.current.stop();
        }
      });
    };
  }, [clearTimers, options.reloadToken, startWait]);

  /** Touch for this tab only. The saved response mode is not changed. */
  const switchToTouch = useCallback(() => {
    modeOverride.current = 'touch';
    setSessionTouch(true);
    audioRef.current.unlock('touch');
    if (!ctxRef.current) return;
    const nextCtx = { ...ctxRef.current, responseMode: 'touch' as const };
    ctxRef.current = nextCtx;
    setCtx(nextCtx);
    if (isAudioFailed(stateRef.current)) dispatchRef.current({ type: 'ASSIST_TOUCH' });
    else dispatchRef.current({ type: 'RESTART' });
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
    confirmNo: (source: 'caregiver' | 'switch' = 'caregiver') => dispatch({ type: 'CONFIRM_NO', source }),
    retryClip: () => dispatch({ type: 'RETRY_CLIP' }),
    getSessionId: () => runId.current,
    admitVocal: (tag: VocalTag) => {
      const current = stateRef.current;
      const context = ctxRef.current;
      const option = context ? currentOption(current, context) : null;
      const now = clockRef.current.monotonicNow();
      const inTail = now < tailUntil.current;
      const phase =
        current.kind === 'stopped'
          ? 'stopped'
          : current.kind === 'confirm' || current.kind === 'readback'
            ? 'confirm'
            : audioLive.current || inTail
              ? 'playback'
              : current.kind === 'scan' && current.phase === 'speaking'
                ? 'speaking'
                : current.kind === 'scan' && current.pendingDecision
                  ? 'pending'
                  : current.kind === 'scan' && current.phase === 'listening'
                    ? 'listening'
                    : 'other';
      const decision = admitVocal(
        tag,
        {
          sessionId: runId.current,
          micEpoch: options.micEpochRef?.current ?? tag.micEpoch,
          phase,
          windowId: current.kind === 'scan' ? listenWindowId(current) : '',
          optionId: option?.id ?? '',
          consumed: consumedVocal.current,
          deadlineAt: current.kind === 'scan' ? current.pendingDeadlineAt : undefined,
        },
        now,
      );
      if (!decision.ok) {
        const moved =
          current.kind === 'scan' && tag.windowId.length > 0 && tag.windowId !== listenWindowId(current);
        const clipped =
          (decision.reason === 'stale-window' || (decision.reason === 'playback' && moved)) &&
          !expiredWindows.current.has(tag.windowId);
        if (clipped) boundaryMisses.current += 1;
        return decision.reason;
      }
      const before = stateRef.current;
      consumedVocal.current.add(tag.eventId);
      dispatch({ type: 'SOUND', windowId: tag.windowId, optionId: tag.optionId, eventId: tag.eventId, at: now });
      if (stateRef.current === before) {
        consumedVocal.current.delete(tag.eventId);
        return 'expired';
      }
      return 'accepted' as const;
    },
    restart: () => dispatch({ type: 'RESTART' }),
    somethingElse: () => dispatch({ type: 'SOMETHING_ELSE' }),
    back: () => dispatch({ type: 'BACK' }),
    switchToTouch,
    switchToPartner: () => {
      const current = stateRef.current;
      if ((current.kind !== 'scan' && current.kind !== 'prompt') || !ctxRef.current || !isVoiceMode(ctxRef.current.responseMode)) return;
      closeOpenRun();
      modeOverride.current = 'partner';
      audioRef.current.unlock('partner');
      const context = { ...ctxRef.current, responseMode: 'partner' as const };
      ctxRef.current = context;
      setCtx(context);
      startRun();
      const next: FlowState =
        current.kind === 'scan'
          ? {
              ...current,
              phase: 'listening',
              noiseNotice: false,
              sustainedCount: 0,
              suggestTouch: false,
              pendingDecision: false,
              pendingStartedAt: undefined,
              pendingDeadlineAt: undefined,
              pendingLog: undefined,
            }
          : {
              kind: 'scan',
              level: 'category',
              categoryIndex: 0,
              page: 0,
              index: 0,
              cycle: 1,
              phase: 'listening',
              sustainedCount: 0,
              suggestTouch: false,
              noiseNotice: false,
              audioFailed: false,
              consecutiveSilentCycles: 0,
              cycleSilent: true,
            };
      stateRef.current = next;
      setState(next);
      observeRef.current(next);
      applyRef.current(next);
    },
    resumeFromLockout: () => {
      const current = stateRef.current;
      if ((current.kind !== 'scan' && current.kind !== 'prompt') || !ctxRef.current) return;
      closeOpenRun();
      startRun();
      const next: FlowState =
        current.kind === 'scan'
          ? {
              ...current,
              phase: 'speaking',
              noiseNotice: false,
              sustainedCount: 0,
              suggestTouch: false,
              pendingDecision: false,
              pendingStartedAt: undefined,
              pendingDeadlineAt: undefined,
              pendingLog: undefined,
              replay: (current.replay ?? 0) + 1,
            }
          : {
              kind: 'prompt',
              audioFailed: false,
              startCategoryId: current.startCategoryId,
            };
      stateRef.current = next;
      setState(next);
      observeRef.current(next);
      applyRef.current(next);
    },
    confirmUnsure: () => dispatch({ type: 'CONFIRM_UNSURE', source: 'caregiver' }),
    callBell: () => dispatch({ type: 'CALL_BELL', method: 'touch' }),
    partnerNext: (optionId: string) => dispatch({ type: 'PARTNER_NEXT', optionId }),
    partnerPrev: (optionId: string) => dispatch({ type: 'PARTNER_PREV', optionId }),
    partnerReplay: (optionId: string) => dispatch({ type: 'PARTNER_REPLAY', optionId }),
    partnerRegister: (optionId: string) => dispatch({ type: 'PARTNER_REGISTER', optionId }),
    stopCallBell: () => dispatch({ type: 'CALL_BELL_STOP' }),
    playAside: (request: { recording?: Blob; seedClipKey?: string; labelMr: string }) => {
      const gen = ++generation.current;
      clearTimers();
      audioRef.current.stop();
      speechRef.current.cancel();
      micRef.current.disarm();
      setCaption(request.labelMr);
      audioLive.current = true;
      tailUntil.current = Number.POSITIVE_INFINITY;
      setAudioState('playing');
      void (async () => {
        try {
          await loadClipManifest();
          if (generation.current !== gen) return;
          const voice = resolveVoice(request, manifestRef.current, {
            voices: [],
            preference: preferenceRef.current,
          });
          if (generation.current !== gen) return;
          if (voice.kind === 'blob' || voice.kind === 'url') await playCapped(voice);
          else setCaption(voice.caption);
        } catch {
          if (generation.current !== gen) return;
          setCaption(mr['err.no-voice']);
        }
        if (generation.current !== gen) return;
        audioLive.current = false;
        tailUntil.current = clockRef.current.monotonicNow() + PLAYBACK_TAIL_MS;
        setAudioState('idle');
      })();
    },
  };
}
