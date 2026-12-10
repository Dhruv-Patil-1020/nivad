import type { RecordingReview } from './types';

export type RecordedPhrase = {
  text: string;
  recording?: Blob;
  recordingMime?: string;
  recordingId?: string;
  recordedText?: string;
  recordingReview?: RecordingReview;
};

/** The blob may be spoken for this phrase. A review hold or a text mismatch may not. */
export function recordingIsCurrent(row: RecordedPhrase): boolean {
  if (!row.recording || row.recording.size <= 0) return false;
  if (row.recordingReview === 'needs-review') return false;
  if (row.recordedText && row.recordedText !== row.text) return false;
  return true;
}

/**
 * Keep the previous audio when the words change.
 * The old blob stays until a replacement save succeeds.
 * The original spoken text is kept across further edits.
 */
export function withSemanticText<T extends RecordedPhrase>(row: T, text: string): T & RecordedPhrase {
  const nextText = text.trim();
  if (!nextText || nextText === row.text) return { ...row, text: row.text };
  const hasAudio = Boolean(row.recording && row.recording.size > 0);
  if (!hasAudio) {
    const cleared: T = { ...row, text: nextText };
    delete cleared.recordedText;
    delete cleared.recordingReview;
    return cleared;
  }
  const spoken = row.recordingReview === 'needs-review' && row.recordedText ? row.recordedText : row.text;
  return {
    ...row,
    text: nextText,
    recordedText: spoken,
    recordingReview: 'needs-review',
  };
}

/** Commit a new take only after the bytes exist. The previous blob is replaced here, not before. */
export function withReplacement<T extends RecordedPhrase>(
  row: T,
  recording: Blob,
  mime: string,
  recordingId: string,
): T & RecordedPhrase {
  return {
    ...row,
    recording,
    recordingMime: mime || recording.type,
    recordingId,
    recordedText: row.text,
    recordingReview: 'current',
  };
}

/** IndexedDB can return a Blob whose type was dropped. Playback needs the saved MIME. */
export function blobWithMime(blob: Blob, mime?: string): Blob {
  const type = (mime || '').trim();
  if (!type || blob.type === type) return blob;
  if (blob.type) return blob;
  return new Blob([blob], { type });
}
