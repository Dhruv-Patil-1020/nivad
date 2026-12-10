import { describe, expect, it } from 'vitest';
import { blobWithMime, recordingIsCurrent, withReplacement, withSemanticText } from './recordingBind';

describe('recording semantic bind', () => {
  it('keeps the old audio when the words change and will not speak it for the new phrase', () => {
    const recording = new Blob(['fan'], { type: 'audio/webm' });
    const saved = withReplacement(
      { text: 'पंखा लावा', recordingId: 'old' },
      recording,
      'audio/webm',
      'rec-1',
    );
    expect(recordingIsCurrent(saved)).toBe(true);
    const edited = withSemanticText(saved, 'दिवा लावा');
    expect(edited.recording).toBe(recording);
    expect(edited.recordingId).toBe('rec-1');
    expect(edited.recordedText).toBe('पंखा लावा');
    expect(edited.recordingReview).toBe('needs-review');
    expect(recordingIsCurrent(edited)).toBe(false);
    const again = withSemanticText(edited, 'दिवा बंद करा');
    expect(again.recordedText).toBe('पंखा लावा');
    expect(again.recording).toBe(recording);
  });

  it('replaces the audio only when the new blob is saved', () => {
    const previous = new Blob(['old'], { type: 'audio/webm' });
    const next = new Blob(['new'], { type: 'audio/mp4' });
    const held = withSemanticText(
      { text: 'पंखा लावा', recording: previous, recordingId: 'rec-1', recordedText: 'पंखा लावा', recordingReview: 'current' as const },
      'दिवा लावा',
    );
    expect(held.recording).toBe(previous);
    const saved = withReplacement(held, next, 'audio/mp4', 'rec-2');
    expect(saved.recording).toBe(next);
    expect(saved.recordedText).toBe('दिवा लावा');
    expect(recordingIsCurrent(saved)).toBe(true);
  });

  it('restores a missing blob type from the saved mime', () => {
    const bare = new Blob(['voice']);
    const typed = blobWithMime(bare, 'audio/webm');
    expect(typed.type).toBe('audio/webm');
    expect(blobWithMime(typed, 'audio/webm')).toBe(typed);
  });
});
