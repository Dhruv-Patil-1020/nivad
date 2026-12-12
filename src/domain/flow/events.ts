import type { MarathiKey } from '../strings.mr';
import type { CategoryId, ResponseMode, SelectionMethod, SelectionOutcome } from '../types';

export type OptionKind = 'category' | 'item' | 'else' | 'back' | 'call-bell' | 'notice';

export type ClipRefs = {
  recording?: Blob;
  seedClipKey?: string;
};

export type PhotoRef = { kind: 'blob'; blob: Blob } | { kind: 'url'; url: string };

export type Option = {
  kind: OptionKind;
  id: string;
  labelMr: string;
  labelEn?: string;
  clip: ClipRefs;
  photo?: PhotoRef;
  icon?: string;
  categoryId?: CategoryId;
  itemId?: string;
  resultClipKey?: MarathiKey;
};

export type ConfirmSource = 'voice' | 'touch' | 'caregiver' | 'switch';

export type MicErrorReason = 'denied' | 'missing' | 'busy';

export type Event =
  | { type: 'START'; startCategoryId?: CategoryId }
  | { type: 'OPEN_CATEGORY'; categoryId: CategoryId }
  | { type: 'CLIP_ENDED' }
  | { type: 'LISTEN_TIMEOUT' }
  | { type: 'SOUND'; windowId?: string; optionId?: string; eventId?: string; at?: number }
  | { type: 'HOLD_PENDING'; at?: number }
  | { type: 'PENDING_EXPIRED'; at?: number }
  | { type: 'RETRY_CLIP' }
  | { type: 'ASSIST_TOUCH' }
  | { type: 'SUSTAINED_NOISE' }
  | { type: 'TOUCH_SELECT'; optionId: string }
  | { type: 'PARTNER_NEXT'; optionId: string }
  | { type: 'PARTNER_PREV'; optionId: string }
  | { type: 'PARTNER_REPLAY'; optionId: string }
  | { type: 'PARTNER_REGISTER'; optionId: string }
  | { type: 'CAREGIVER_GUESS'; itemId: string }
  | { type: 'CONFIRM_YES'; source: ConfirmSource }
  | { type: 'CONFIRM_NO'; source: ConfirmSource }
  | { type: 'CONFIRM_UNSURE'; source: ConfirmSource }
  | { type: 'CONFIRM_TIMEOUT' }
  | { type: 'CALL_BELL'; method: 'voice' | 'touch' }
  | { type: 'CALL_BELL_STOP' }
  | { type: 'SOMETHING_ELSE' }
  | { type: 'REPLAY_CATEGORY' }
  | { type: 'OPEN_TODAY_DRAWER' }
  | { type: 'BACK' }
  | { type: 'STOP' }
  | { type: 'RESTART' }
  | { type: 'MIC_ERROR'; reason: MicErrorReason }
  | { type: 'AUDIO_ERROR'; reason: string };

export type PendingLog = {
  itemId: string;
  categoryId: CategoryId;
  outcome: SelectionOutcome;
  method: SelectionMethod;
};

export type FlowNotice = 'rejected' | 'timeout';

type RunFlags = {
  sustainedCount: number;
  suggestTouch: boolean;
};

export type ScanState = RunFlags & {
  kind: 'scan';
  level: 'category' | 'item';
  categoryIndex: number;
  page: number;
  index: number;
  cycle: number;
  phase: 'speaking' | 'listening';
  noiseNotice: boolean;
  audioFailed: boolean;
  /** Full passes that ended only on listen timeouts. The final item page completes a category pass. */
  consecutiveSilentCycles: number;
  /** False after a mark, rejection, touch, or navigation in the current pass. */
  cycleSilent: boolean;
  pendingLog?: PendingLog;
  notice?: FlowNotice;
  /** A candidate began before the listen deadline and the window is waiting for it. */
  pendingDecision?: boolean;
  /** Monotonic clock when the pending hold opened. */
  pendingStartedAt?: number;
  /** `pendingStartedAt + 500`. Admission uses this, not the queued timer. */
  pendingDeadlineAt?: number;
  boundaryMisses?: number;
  /** Pending holds that passed the 500 ms cap. Not a boundary miss. */
  expiredPendingDecisions?: number;
  /** Bumps when the caregiver replays the same option, so the clip starts again. */
  replay?: number;
};

type ItemPlace = RunFlags & {
  option: Option;
  source: SelectionMethod;
  categoryIndex: number;
  page: number;
  index: number;
  cycle: number;
};

export type FlowState =
  | { kind: 'idle' }
  | { kind: 'prompt'; audioFailed: boolean; startCategoryId?: CategoryId }
  | ScanState
  | (ItemPlace & { kind: 'possible' })
  | (ItemPlace & { kind: 'readback'; audioFailed: boolean })
  | (ItemPlace & { kind: 'confirm'; heardHa: boolean; ignoredConfirmSounds: number })
  | {
      kind: 'result';
      candidateSource?: SelectionMethod;
      option: Option;
      source: SelectionMethod;
      categoryId: CategoryId;
      resultClipKey: MarathiKey;
      play: 'item' | 'category' | 'done';
      audioFailed: boolean;
      pendingLog?: PendingLog;
    }
  | { kind: 'somethingElse'; categoryId: CategoryId | null }
  | { kind: 'categoryExhausted'; categoryIndex: number }
  | { kind: 'todayDrawer' }
  | { kind: 'paused'; pendingLog?: PendingLog; reason?: 'silent' }
  | {
      kind: 'callBell';
      method: SelectionMethod;
      level: 'category' | 'item';
      categoryIndex: number;
      page: number;
      index: number;
      cycle: number;
      /** Kept when the same sound was already sustained noise, so the warning stays readable. */
      noiseNotice: boolean;
      pendingLog?: PendingLog;
    }
  | { kind: 'stopped' }
  | { kind: 'error'; reason: MicErrorReason };

export type Effect =
  | { type: 'play'; clip: ClipRefs; labelMr: string; follow?: ClipRefs; followLabel?: string }
  | { type: 'timer'; ms: number; event: Event }
  | { type: 'openTodayDrawer' }
  | { type: 'armMic' }
  | { type: 'disarmMic' }
  | { type: 'log'; selection: PendingLog };

export type FlowCategory = {
  option: Option;
  pages: Option[][];
};

export type FlowContext = {
  directTouch?: boolean;
  responseMode: ResponseMode;
  cycles: number;
  /** Silent passes over all item pages before the caregiver checkpoint (default 2). */
  maxSilentPasses?: number;
  itemsPerPage: number;
  listenMs: number;
  clipCapMs?: number;
  badDayMode: boolean;
  /** Category scan, or the voiced bad-day essentials. Unvoiced choices are not in this list. */
  rootOptions: Option[];
  /** Touch targets that must not be spoken. Bad Day family lives here until a matching clip exists. */
  unvoiced?: readonly Option[];
  categories: FlowCategory[];
  promptClip: ClipRefs;
  promptLabel: string;
  promptLabelEn?: string;
};
