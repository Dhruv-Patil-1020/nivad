/** Domain records. Blob is the stored type only; this module does not touch browser APIs. */

export type CategoryId = 'use' | 'food' | 'person' | 'body';

export type ResponseMode = 'voice' | 'voice-caregiver-confirm' | 'touch' | 'caregiver';

export type TimeBucket = 'morning' | 'midday' | 'evening' | 'night';

export type SelectionOutcome = 'confirmed' | 'rejected' | 'unconfirmed-timeout';

export type SelectionMethod = 'voice' | 'touch' | 'caregiver';

export type VoicePreference = 'family-first' | 'piper-first';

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
  seedClipKey?: string;
  defaultOrder: number;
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
  responseMode: ResponseMode;
  listenMs: number;
  cycles: number;
  itemsPerPage: number;
  calibration?: Calibration;
  /** Stage 4 A/B. Default on. Stored so a device can compare the two. */
  noiseSuppression: boolean;
  /** Caregiver overlay. Off unless someone turns on आवाज तपासणी. */
  audioDebug: boolean;
  promptRecording?: Blob;
  promptRecordingMime?: string;
  voicePreference: VoicePreference;
  /** Set by ensureSeed. A later load must not insert the seed again. */
  seededAt?: number;
}
