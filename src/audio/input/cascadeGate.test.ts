import { describe, expect, it } from 'vitest';
import { acceptLongSound, CASCADE_VERDICTS, CascadeLatency, decideCascade, type CascadeInput } from './cascadeGate';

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
  });

  it('rejects another हा only after five takes, and accepts a close one', () => {
    const rejected = decideCascade({ ...ready, yamnetStatus: 'unavailable', score: 0.2, threshold: 0.8 });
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
    const guarded = decideCascade({ ...ready, yamnetStatus: 'unavailable', score: 0.9, threshold: 0.5 });
    expect(guarded).toMatchObject({ accepted: true, verdict: CASCADE_VERDICTS.accept, ranLayer3: true });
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
