/** Domain records. Blob is the stored type only; this module does not touch browser APIs. */

export type CategoryId =
  | 'urgent'
  | 'today'
  | 'heard'
  | 'body'
  | 'needs'
  | 'person'
  | 'activities'
  | 'say'
  | 'decision';

/** Dexie v1 values. Reads and the v2 upgrade map both to `needs`. */
export type LegacyCategoryId = 'use' | 'food';

export type ResponseMode = 'voice' | 'voice-caregiver-confirm' | 'touch' | 'caregiver' | 'partner';

export type TimeBucket = 'morning' | 'midday' | 'evening' | 'night';

export type SelectionOutcome = 'confirmed' | 'rejected' | 'unconfirmed-timeout' | 'unsure' | 'call-bell';

export type TodayBucket = 'today' | 'heard';

export type PhotoSize = 'off' | 'medium' | 'large';

export type AnswerBackId = 'ordered' | 'coming' | 'later' | 'check';

const categoryIds: readonly CategoryId[] = [
  'urgent',
  'today',
  'heard',
  'body',
  'needs',
  'person',
  'activities',
  'say',
  'decision',
];

export function canonicalCategoryId(value: string): CategoryId {
  if (value === 'use' || value === 'food') return 'needs';
  if ((categoryIds as readonly string[]).includes(value)) return value as CategoryId;
  return 'needs';
}

export type SelectionMethod = 'voice' | 'touch' | 'caregiver' | 'switch' | 'partner';

/** How a bedside run ended. Only `confirmed` is a completed task. */
export type TraceOutcome =
  | 'confirmed'
  | 'rejected'
  | 'unsure'
  | 'unconfirmed-timeout'
  | 'paused'
  | 'stopped'
  | 'call-bell'
  | 'error';

/** What the on-device filter was doing. No audio and no names. */
export type FilterStatus = 'ready' | 'disabled' | 'unavailable';

export type MicPreset = 'quiet_room' | 'close_mic';

export type UiLang = 'en' | 'mr';

export type LockoutReason = 'ambient_noise_lockout';

/** Redacted diagnostic row. Dexie keeps the latest 30. */
export type RunTrace = {
  id: string;
  runId: string;
  startedAt: number;
  endedAt: number;
  elapsedMs: number;
  outcome: TraceOutcome;
  mode: ResponseMode;
  filterStatus: FilterStatus;
  retries: number;
  ignoredConfirmSounds: number;
  cascadeP50Ms?: number;
  boundaryMisses?: number;
  /** Pending classifications that exceeded the 500 ms cap. Separate from boundary misses. */
  expiredPendingDecisions?: number;
  /** Whether the personal check was switched on for this run. No enrollment audio. */
  personalEnabled?: boolean;
  /** How many हा takes were stored. Not a score and not a recording. */
  personalEnrolled?: number;
  /** Active microphone preset during the run. */
  micPreset?: MicPreset;
  /** Fail-closed lockout reason if voice admission disarmed automatically. */
  lockoutReason?: LockoutReason;
  /** Granted microphone facts. No audio, names, or enrollment. */
  mic?: {
    backend?: 'worklet' | 'script' | 'meter' | 'none';
    noiseSuppression?: boolean;
    echoCancellation?: boolean;
    autoGainControl?: boolean;
    sampleRate?: number;
    channelCount?: number;
    requestedNoiseSuppression?: boolean;
    requestedEchoCancellation?: boolean;
    requestedAutoGainControl?: boolean;
    requestedChannelCount?: number;
  };
};

export type VoicePreference = 'family-first' | 'piper-first';

export type PriorityLayout = 'preferences' | 'needs';

export type RecordingReview = 'current' | 'needs-review';

export type DailyChoice = {
  id: string;
  text: string;
  seedClipKey?: string;
};

/** Caregiver-configured alternatives. Not an inferred preference. */
export type DailyDecision = {
  prompt: string;
  choices: DailyChoice[];
};

export interface Item {
  id: string;
  categoryId: CategoryId;
  labelMr: string;
  labelEn?: string;
  photo?: Blob;
  seedPhotoUrl?: string;
  icon?: string;
  recording?: Blob;
  recordingMime?: string;
  /** Stable id of the saved audio. A text edit does not allocate a new one. */
  recordingId?: string;
  /** The phrase the saved audio actually says. */
  recordedText?: string;
  recordingReview?: RecordingReview;
  seedClipKey?: string;
  defaultOrder: number;
  /** Caregiver order inside one category. Missing on older rows; Dexie v3 indexes stay the same. */
  sortOrder?: number;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Selection {
  id: string;
  itemId: string;
  categoryId: CategoryId;
  at: number;
  bucket: TimeBucket;
  outcome: SelectionOutcome;
  method: SelectionMethod;
}

export interface Calibration {
  noiseFloorDb: number;
  haPeakDb: number;
  haMedianMs: number;
  marginDb: number;
  thresholdDb: number;
  at: number;
  device: string;
}

export interface Settings {
  id: 'settings';
  personName: string;
  resultLine: string;
  /** False when the sentence still follows personName. True after the caregiver edits it. */
  resultLineCustomized?: boolean;
  responseMode: ResponseMode;
  listenMs: number;
  cycles: number;
  itemsPerPage: number;
  calibration?: Calibration;
  /** Default on. Stored so a device can compare noise suppression on and off. */
  noiseSuppression: boolean;
  /** Default `'quiet_room'`. Opt-in `'close_mic'` requires near-field peak and SNR jump. */
  micPreset: MicPreset;
  /** UI display language (`'en'` default; spoken audio and clips remain Marathi). */
  uiLang: UiLang;
  /** Caregiver overlay. Off unless someone turns on आवाज तपासणी. */
  audioDebug: boolean;
  promptRecording?: Blob;
  promptRecordingMime?: string;
  voicePreference: VoicePreference;
  /** Set by ensureSeed. A later load must not insert the seed again. */
  seededAt?: number;
  /** Slower 4.5 s scan and four flat essentials. */
  badDayMode: boolean;
  /** Bedside pictures stay hidden until a caregiver turns them on. */
  photosEnabled: boolean;
  photoSize: PhotoSize;
  /** Earlier builds stored this. Voice holds do not read it. */
  callBellLongPressOnly: boolean;
  /** Off unless a caregiver opts in. A long हा can ring तातडीचं only when this is true. */
  callBellVoiceHoldEnabled: boolean;
  /** Layer 2. On unless a caregiver turns it off. */
  yamnetEnabled: boolean;
  /** Layer 3. Runs only after at least five हा takes are saved. */
  personalCheckEnabled: boolean;
  /** Added to the leave-one-out threshold. Positive is stricter. */
  personalThresholdOffset: number;
  /** Order of the six domains. Stable for a run once the flow context is built. */
  priorityLayout: PriorityLayout;
  /** Two to four pinned vocabulary ids. Empty until a caregiver pins them. */
  favoriteIds: string[];
  /** Today's family decision. Absent when the caregiver clears it. */
  dailyDecision?: DailyDecision;
  /** Built-in phrases the caregiver removed. ensureSeed will not put them back. */
  retiredSeedIds?: string[];
}

export type TodayCard = {
  id: string;
  text: string;
  bucket: TodayBucket;
  order: number;
  recording?: Blob;
  recordingMime?: string;
  recordingId?: string;
  recordedText?: string;
  recordingReview?: RecordingReview;
  createdAt: number;
};

export type AnswerBackClip = {
  id: AnswerBackId;
  label: string;
  recording?: Blob;
  recordingMime?: string;
  updatedAt: number;
};

export type EnrollmentTake = {
  embedding: number[];
  peakDb: number;
  at: number;
};

/** One row, id `primary`, holds the हा takes for the personal check. */
export type EnrollmentRecord = {
  id: string;
  embedding?: number[];
  takes?: EnrollmentTake[];
  threshold?: number;
  modelId?: string;
  sampleCount?: number;
  updatedAt?: number;
};
