import { Blob as NodeBlob } from 'node:buffer';
import { beforeEach, describe, expect, it } from 'vitest';
import { mr } from '../domain/strings.mr';
import { setClipManifest } from '../audio/clips';
import { manifestFrom } from '../audio/output/clipManifest';
import { resolveVoice } from '../audio/output/voiceChain';
import { answerBackRequest, clearAnswerRecording, listAnswerBacks, saveAnswerRecording } from './answerBacks';
import { db } from './db';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('answer-back clips', () => {
  it('keeps four fixed lines and prefers a family recording over speech', async () => {
    const empty = await listAnswerBacks();
    expect(empty.map((clip) => clip.id)).toEqual(['ordered', 'coming', 'later', 'check']);
    expect(empty[0]?.label).toBe(mr['answer.ordered']);

    const recording = new NodeBlob([Uint8Array.from([9, 9, 9, 9])], { type: 'audio/webm' }) as unknown as Blob;
    await saveAnswerRecording('coming', recording, 'audio/webm');
    const saved = (await listAnswerBacks()).find((clip) => clip.id === 'coming');
    expect(saved?.recording?.size).toBe(recording.size);
    expect(
      resolveVoice(answerBackRequest(saved!), manifestFrom([]), { voices: [{ lang: 'mr-IN', localService: true }] }),
    ).toEqual({ kind: 'blob', blob: recording });

    await clearAnswerRecording('coming');
    const cleared = (await listAnswerBacks()).find((clip) => clip.id === 'coming');
    expect(cleared?.recording).toBeUndefined();
    expect(resolveVoice(answerBackRequest(cleared!), manifestFrom([]), { voices: [{ lang: 'mr-IN', localService: true }] })).toMatchObject({
      kind: 'unavailable',
      caption: mr['err.no-voice'],
    });
    expect(resolveVoice(answerBackRequest(cleared!), manifestFrom([]), { voices: [{ lang: 'en-US' }] }).kind).toBe(
      'unavailable',
    );
  });

  it('plays the bundled Marathi clip before browser speech when no family recording is saved', () => {
    setClipManifest({
      ans_coming: { file: 'ans_coming.mp3', text: mr['answer.coming'], ms: 1483 },
    });
    const voice = resolveVoice(
      answerBackRequest({ id: 'coming', label: mr['answer.coming'] }),
      manifestFrom([]),
      { voices: [{ lang: 'mr-IN', localService: true }] },
    );
    expect(voice.kind).toBe('url');
    if (voice.kind === 'url') expect(voice.url).toContain('audio/mr/ans_coming.mp3');
    setClipManifest({});
  });
});
