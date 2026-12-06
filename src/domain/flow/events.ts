import type { MarathiKey } from '../strings.mr';
import type { CategoryId, ResponseMode, SelectionMethod, SelectionOutcome } from '../types';

export type OptionKind = 'category' | 'item' | 'else' | 'back';

export type ClipRefs = {
  recording?: Blob;
  seedClipKey?: string;
};

export type PhotoRef = { kind: 'blob'; blob: Blob } | { kind: 'url'; url: string };

export type Option = {
  kind: OptionKind;
  id: string;
  labelMr: string;
  clip: ClipRefs;
  photo?: PhotoRef;
  icon?: string;
  categoryId?: CategoryId;
  itemId?: string;
  resultClipKey?: MarathiKey;
};

export type ConfirmSource = 'voice' | 'touch' | 'caregiver';

export type MicErrorReason = 'denied' | 'missing' | 'busy';

export type Event =
  | { type: 'START' }
  | { type: 'OPEN_CATEGORY'; categoryId: CategoryId }
  | { type: 'CLIP_ENDED' }
  | { type: 'LISTEN_TIMEOUT' }
  | { type: 'SOUND' }
  | { type: 'SUSTAINED_NOISE' }
  | { type: 'TOUCH_SELECT'; optionId: string }
  | { type: 'CAREGIVER_GUESS'; itemId: string }
  | { type: 'CONFIRM_YES'; source: ConfirmSource }
  | { type: 'CONFIRM_NO'; source: ConfirmSource }
  | { type: 'CONFIRM_TIMEOUT' }
  | { type: 'SOMETHING_ELSE' }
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
  pendingLog?: PendingLog;
  notice?: FlowNotice;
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
  | { kind: 'prompt'; audioFailed: boolean }
  | ScanState
  | (ItemPlace & { kind: 'possible' })
  | (ItemPlace & { kind: 'readback'; audioFailed: boolean })
  | (ItemPlace & { kind: 'confirm'; heardHa: boolean; ignoredConfirmSounds: number })
  | {
      kind: 'result';
      option: Option;
      source: SelectionMethod;
      categoryId: CategoryId;
      resultClipKey: MarathiKey;
      play: 'item' | 'category' | 'done';
      audioFailed: boolean;
      pendingLog?: PendingLog;
    }
  | { kind: 'somethingElse'; categoryId: CategoryId | null }
  | { kind: 'paused'; pendingLog?: PendingLog }
  | { kind: 'stopped' }
  | { kind: 'error'; reason: MicErrorReason };

export type Effect =
  | { type: 'play'; clip: ClipRefs; labelMr: string }
  | { type: 'timer'; ms: number; event: Event }
  | { type: 'armMic' }
  | { type: 'disarmMic' }
  | { type: 'log'; selection: PendingLog };

export type FlowCategory = {
  option: Option;
  pages: Option[][];
};

export type FlowContext = {
  responseMode: ResponseMode;
  cycles: number;
  itemsPerPage: number;
  listenMs: number;
  clipCapMs?: number;
  categories: FlowCategory[];
  promptClip: ClipRefs;
  promptLabel: string;
};
