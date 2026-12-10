import { describe, expect, it } from 'vitest';
import {
  acceptLongSound,
  burstRejection,
  CASCADE_VERDICTS,
  CascadeLatency,
  decideCascade,
  steadyVoicedTone,
  type CascadeInput,
} from './cascadeGate';

const ready: CascadeInput = {
  yamnetStatus: 'ready',
  topClass: 'Speech',
  personalEnabled: true,
  enrolled: 8,
  score: 0.95,
  threshold: 0.4,
};

describe('acceptLongSound', () => {
  it('rejects a non-speech class, a faulted filter, and a noise bed, and keeps speech', () => {
    expect(
      acceptLongSound({ yamnetEnabled: true, yamnetStatus: 'ready', topClass: 'Speech', noisyRoom: false }),
    ).toBe(true);
    expect(
      acceptLongSound({ yamnetEnabled: true, yamnetStatus: 'ready', topClass: 'Television', noisyRoom: false }),
    ).toBe(false);
    expect(
      acceptLongSound({ yamnetEnabled: true, yamnetStatus: 'ready', topClass: 'Cough', noisyRoom: false }),
    ).toBe(false);
    expect(
      acceptLongSound({ yamnetEnabled: true, yamnetStatus: 'unavailable', topClass: null, noisyRoom: false }),
    ).toBe(false);
    expect(
      acceptLongSound({ yamnetEnabled: true, yamnetStatus: 'ready', topClass: 'Speech', noisyRoom: true }),
    ).toBe(false);
    expect(
      acceptLongSound({ yamnetEnabled: false, yamnetStatus: 'disabled', topClass: null, noisyRoom: false }),
    ).toBe(true);
  });
});

describe('decideCascade', () => {
  it('short-circuits layer 3 when layer 2 rejects', () => {
    const cough = decideCascade({ ...ready, topClass: 'Cough', score: 0.99, threshold: 0.1 });
    expect(cough).toMatchObject({
      accepted: false,
      verdict: CASCADE_VERDICTS.cough,
      ranLayer3: false,
      shortCircuited: true,
    });
    expect(decideCascade({ ...ready, topClass: 'Throat clearing' }).verdict).toBe('खोकला: नाकारलं');
    expect(decideCascade({ ...ready, topClass: 'Sneeze' }).verdict).toBe('खोकला: नाकारलं');
    expect(decideCascade({ ...ready, topClass: 'Television' }).verdict).toBe('टीव्ही/संगीत: नाकारलं');
    expect(decideCascade({ ...ready, topClass: 'Music' }).verdict).toBe('टीव्ही/संगीत: नाकारलं');
    expect(decideCascade({ ...ready, topClass: 'Clapping' }).verdict).toBe('दुसरा आवाज: नाकारलं');
    expect(decideCascade({ ...ready, topClass: 'Snort' }).verdict).toBe('खोकला: नाकारलं');
    expect(decideCascade({ ...ready, topClass: 'Knock' }).verdict).toBe('दुसरा आवाज: नाकारलं');
    expect(decideCascade({ ...ready, topClass: 'Crowd' }).verdict).toBe('दुसरा आवाज: नाकारलं');
  });

  it('keeps a steady vowel that YAMNet called Music, and a moving tune stays rejected', () => {
    const tone = new Float32Array(15_600);
    for (let i = 0; i < tone.length; i += 1) {
      const t = i / 16_000;
      tone[i] = 0.4 * Math.sin(2 * Math.PI * 140 * t) + 0.2 * Math.sin(2 * Math.PI * 280 * t);
    }
    expect(steadyVoicedTone(tone)).toBe(true);
    const melody = new Float32Array(15_600);
    const notes = [262, 330, 392, 523];
    for (let i = 0; i < melody.length; i += 1) {
      const freq = notes[Math.floor((i / melody.length) * notes.length)] ?? 262;
      melody[i] = 0.4 * Math.sin((2 * Math.PI * freq * i) / 16_000);
    }
    expect(steadyVoicedTone(melody)).toBe(false);
    expect(steadyVoicedTone(new Float32Array(15_600))).toBe(false);
    expect(burstRejection('Music', true)).toBeNull();
    expect(burstRejection('Music', false)).toBe('tv');
    expect(
      decideCascade({
        ...ready,
        topClass: 'Music',
        steadyVowel: true,
        classes: [{ label: 'Music', score: 0.74 }],
      }).accepted,
    ).toBe(true);
    expect(decideCascade({ ...ready, topClass: 'Music', steadyVowel: false }).accepted).toBe(false);
    expect(
      decideCascade({
        ...ready,
        topClass: 'Music',
        classes: [
          { label: 'Music', score: 0.5 },
          { label: 'Singing', score: 0.3 },
        ],
      }).accepted,
    ).toBe(true);
  });

  it('keeps a borderline enrolled हा and still rejects a clearly different score', () => {
    const borderline = decideCascade({ ...ready, score: 0.93, threshold: 0.95 });
    expect(borderline).toMatchObject({ accepted: true, ranLayer3: true, verdict: 'हा: खूण केली' });
    const different = decideCascade({ ...ready, score: 0.9, threshold: 0.95 });
    expect(different).toMatchObject({ accepted: false, verdict: 'दुसरा हा: नाकारलं', ranLayer3: true });
  });

  it('rejects another हा only after five takes, and accepts a close one', () => {
    const rejected = decideCascade({ ...ready, yamnetStatus: 'ready', score: 0.2, threshold: 0.8 });
    expect(rejected).toMatchObject({
      accepted: false,
      verdict: 'दुसरा हा: नाकारलं',
      ranLayer3: true,
      shortCircuited: false,
    });
    const accepted = decideCascade({ ...ready, score: 0.9, threshold: 0.5 });
    expect(accepted).toMatchObject({ accepted: true, verdict: 'हा: खूण केली', ranLayer3: true });
  });

  it('skips layer 3 until five takes are enrolled', () => {
    const early = decideCascade({ ...ready, enrolled: 4, score: 0.01, threshold: 0.9 });
    expect(early).toMatchObject({ accepted: true, verdict: 'हा: खूण केली', ranLayer3: false });
  });

  it('keeps the ordinary two-stage path while personal is off, even with a low score', () => {
    const off = decideCascade({ ...ready, personalEnabled: false, score: 0.01, threshold: 0.95 });
    expect(off).toMatchObject({ accepted: true, verdict: 'हा: खूण केली', ranLayer3: false });
    const few = decideCascade({ ...ready, personalEnabled: true, enrolled: 2, score: null, threshold: null });
    expect(few).toMatchObject({ accepted: true, ranLayer3: false });
  });

  it('does not accept a level burst when the noise model cannot run and no personal हा is enrolled', () => {
    const blocked = decideCascade({
      ...ready,
      yamnetStatus: 'unavailable',
      enrolled: 0,
      score: null,
      threshold: null,
    });
    expect(blocked).toMatchObject({
      accepted: false,
      verdict: CASCADE_VERDICTS.unavailable,
      ranLayer3: false,
    });
    const guarded = decideCascade({ ...ready, yamnetStatus: 'unavailable', score: 1, threshold: 0.95 });
    expect(guarded).toMatchObject({
      accepted: false,
      verdict: CASCADE_VERDICTS.unavailable,
      ranLayer3: false,
    });
  });

  it('still accepts Level-1 when YAMNet is switched off, including with no personal takes', () => {
    const off = decideCascade({
      ...ready,
      yamnetStatus: 'disabled',
      personalEnabled: true,
      enrolled: 0,
      score: 1,
      threshold: 0.95,
    });
    expect(off).toMatchObject({ accepted: true, verdict: CASCADE_VERDICTS.accept, ranLayer3: false });
  });

  it('keeps Level-1 open when YAMNet is switched off and closed while it is still loading', () => {
    const off = decideCascade({
      ...ready,
      yamnetStatus: 'disabled',
      enrolled: 0,
      score: null,
      threshold: null,
    });
    expect(off).toMatchObject({ accepted: true, verdict: CASCADE_VERDICTS.accept, ranLayer3: false });
    const loading = decideCascade({
      ...ready,
      yamnetStatus: 'loading',
      enrolled: 0,
      score: null,
      threshold: null,
    });
    expect(loading).toMatchObject({ accepted: false, verdict: CASCADE_VERDICTS.unavailable, ranLayer3: false });
  });
});

describe('CascadeLatency', () => {
  it('reports p50 and p95 over the rolling window', () => {
    const latency = new CascadeLatency();
    expect(latency.p50()).toBe(0);
    expect(latency.p95()).toBe(0);
    latency.note(Number.NaN);
    latency.note(-1);
    for (let ms = 1; ms <= 20; ms += 1) latency.note(ms);
    expect(latency.p50()).toBe(10);
    expect(latency.p95()).toBe(19);
  });
});
