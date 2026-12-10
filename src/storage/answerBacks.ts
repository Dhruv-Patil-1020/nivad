import type { VoiceRequest } from '../audio/output/voiceChain';
import { mr } from '../domain/strings.mr';
import type { AnswerBackClip, AnswerBackId } from '../domain/types';
import { db, omitUndefined, rememberWrite } from './db';

export const answerBackIds = ['ordered', 'coming', 'later', 'check'] as const;

const labelKey = {
  ordered: 'answer.ordered',
  coming: 'answer.coming',
  later: 'answer.later',
  check: 'answer.check',
} as const;

export function answerBackRequest(clip: Pick<AnswerBackClip, 'id' | 'label' | 'recording'>): VoiceRequest {
  const request: VoiceRequest = {
    seedClipKey: `answer.${clip.id}`,
    labelMr: clip.label,
  };
  if (clip.recording && clip.recording.size > 0) request.recording = clip.recording;
  return request;
}

export async function listAnswerBacks(): Promise<AnswerBackClip[]> {
  const rows = await db.answerBacks.toArray();
  const byId = new Map(rows.map((row) => [row.id, row]));
  return answerBackIds.map((id) => {
    const saved = byId.get(id);
    const clip: AnswerBackClip = {
      id,
      label: mr[labelKey[id]],
      updatedAt: saved?.updatedAt ?? 0,
    };
    // Keep legacy recordings in Dexie and exports, but never play them against a revised reply.
    if (saved?.recording && saved.label === clip.label) clip.recording = saved.recording;
    if (saved?.recordingMime) clip.recordingMime = saved.recordingMime;
    return clip;
  });
}

export async function saveAnswerRecording(
  id: AnswerBackId,
  recording: Blob,
  recordingMime?: string,
  now = Date.now(),
): Promise<AnswerBackClip> {
  const current = (await listAnswerBacks()).find((clip) => clip.id === id);
  const next: AnswerBackClip = {
    id,
    label: current?.label ?? mr[labelKey[id]],
    recording,
    updatedAt: now,
  };
  if (recordingMime) next.recordingMime = recordingMime;
  await db.answerBacks.put(omitUndefined(next));
  rememberWrite();
  return next;
}

export async function clearAnswerRecording(id: AnswerBackId, now = Date.now()): Promise<void> {
  const current = (await listAnswerBacks()).find((clip) => clip.id === id);
  const next: AnswerBackClip = {
    id,
    label: current?.label ?? mr[labelKey[id]],
    updatedAt: now,
  };
  await db.answerBacks.put(next);
  rememberWrite();
}
