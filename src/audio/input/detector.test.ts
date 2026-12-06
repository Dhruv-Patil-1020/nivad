import { describe, expect, it } from 'vitest';
import { VocalDetector, type DetectorEvent, type LevelFrame } from './detector';

function push(detector: VocalDetector, from: number, to: number, db: number, step = 20): DetectorEvent[] {
  const events: DetectorEvent[] = [];
  for (let t = from; t <= to; t += step) events.push(...detector.push({ t, db }));
  return events;
}

function bursts(events: DetectorEvent[]): Extract<DetectorEvent, { type: 'burst' }>[] {
  return events.filter((event): event is Extract<DetectorEvent, { type: 'burst' }> => event.type === 'burst');
}

function sustained(events: DetectorEvent[]): DetectorEvent[] {
  return events.filter((event) => event.type === 'sustained');
}

function feed(detector: VocalDetector, frames: LevelFrame[]): DetectorEvent[] {
  return frames.flatMap((frame) => detector.push(frame));
}

describe('VocalDetector', () => {
  it('emits one burst for 300 ms at −20 dB over a −60 dB floor', () => {
    const detector = new VocalDetector({ noiseFloorDb: -60 });
    detector.arm();
    const events = [...push(detector, 0, 300, -20), ...push(detector, 320, 520, -80)];
    const found = bursts(events);
    expect(found).toHaveLength(1);
    expect(found[0]?.peakDb).toBe(-20);
    expect((found[0]?.end ?? 0) - (found[0]?.start ?? 0)).toBeGreaterThanOrEqual(150);
    expect((found[0]?.end ?? 0) - (found[0]?.start ?? 0)).toBeLessThanOrEqual(1500);
    expect(events.some((event) => event.type === 'level' && event.thresholdDb === -45)).toBe(true);
  });

  it('does not emit longSound across a 380 ms quiet gap, and does emit one for a continuous 2 s hold', () => {
    const gapped = new VocalDetector({ noiseFloorDb: -60, longHaThresholdMs: 2000 });
    gapped.arm();
    const first = push(gapped, 0, 1500, -20);
    const quiet = push(gapped, 1520, 1900, -80);
    const second = push(gapped, 1920, 2100, -20);
    expect([...first, ...quiet, ...second].filter((event) => event.type === 'longSound')).toEqual([]);

    const held = new VocalDetector({ noiseFloorDb: -60, longHaThresholdMs: 2000 });
    held.arm();
    const continuous = push(held, 0, 2200, -20);
    expect(continuous.filter((event) => event.type === 'longSound')).toHaveLength(1);
  });

  it('emits one longSound when a continuous sound reaches 2000 ms', () => {
    const detector = new VocalDetector({ noiseFloorDb: -60, longHaThresholdMs: 2000 });
    detector.arm();
    const early = push(detector, 0, 1980, -20);
    expect(early.some((event) => event.type === 'longSound')).toBe(false);
    expect(sustained(early)).toHaveLength(1);
    const reached = push(detector, 2000, 2200, -20);
    expect(reached.filter((event) => event.type === 'longSound')).toHaveLength(1);
    expect(bursts(early.concat(reached))).toEqual([]);
  });

  it('ignores a 100 ms click', () => {
    const detector = new VocalDetector({ noiseFloorDb: -60 });
    detector.arm();
    const events = [...push(detector, 0, 100, -20), ...push(detector, 120, 400, -80)];
    expect(bursts(events)).toEqual([]);
    expect(sustained(events)).toEqual([]);
  });

  it('treats 2 s as sustained and re-arms only after 500 ms quiet', () => {
    const detector = new VocalDetector({ noiseFloorDb: -60 });
    detector.arm();
    const loud = push(detector, 0, 2000, -20);
    expect(sustained(loud)).toHaveLength(1);
    expect(bursts(loud)).toEqual([]);

    const tooSoon = [...push(detector, 2020, 2400, -80), ...push(detector, 2420, 2800, -20), ...push(detector, 2820, 3100, -80)];
    expect(bursts(tooSoon)).toEqual([]);

    const quiet = push(detector, 3120, 3720, -80);
    expect(bursts(quiet)).toEqual([]);
    const again = [...push(detector, 3740, 4100, -20), ...push(detector, 4120, 4400, -80)];
    expect(bursts(again)).toHaveLength(1);
  });

  it('keeps a 40 ms dip inside one burst', () => {
    const detector = new VocalDetector({ noiseFloorDb: -60 });
    detector.arm();
    const frames: LevelFrame[] = [];
    for (let t = 0; t <= 500; t += 20) {
      const dipped = t > 160 && t <= 200;
      frames.push({ t, db: dipped ? -80 : -20 });
    }
    for (let t = 520; t <= 800; t += 20) frames.push({ t, db: -80 });
    expect(bursts(feed(detector, frames))).toHaveLength(1);
  });

  it('blocks a second burst inside the 800 ms cooldown', () => {
    const detector = new VocalDetector({ noiseFloorDb: -60 });
    detector.arm();
    const first = [...push(detector, 0, 300, -20), ...push(detector, 320, 600, -80)];
    expect(bursts(first)).toHaveLength(1);
    const blocked = [...push(detector, 700, 1000, -20), ...push(detector, 1020, 1200, -80)];
    expect(bursts(blocked)).toEqual([]);
    const later = [...push(detector, 1600, 1900, -20), ...push(detector, 1920, 2200, -80)];
    expect(bursts(later)).toHaveLength(1);
  });

  it('ignores sound while playback is on and for 400 ms after it ends', () => {
    const detector = new VocalDetector({ noiseFloorDb: -60 });
    detector.arm();
    detector.notifyPlaybackStart(0);
    const during = push(detector, 0, 500, -20);
    detector.notifyPlaybackEnd(500);
    const tail = push(detector, 520, 900, -20);
    expect(bursts([...during, ...tail])).toEqual([]);
    expect(sustained([...during, ...tail])).toEqual([]);
    const after = [...push(detector, 1000, 1400, -20), ...push(detector, 1420, 1700, -80)];
    expect(bursts(after)).toHaveLength(1);
  });

  it('raises the floor when steady −35 dB noise continues, and the threshold follows', () => {
    const detector = new VocalDetector();
    detector.arm();
    const events = [...push(detector, 0, 500, -70), ...push(detector, 520, 3200, -35)];
    expect(sustained(events).length).toBeGreaterThan(0);
    expect(detector.floorDb()).toBeGreaterThan(-40);
    expect(detector.thresholdDb()).toBeCloseTo(Math.max(detector.floorDb() + 15, -55), 5);
  });

  it('does not trigger during the 300 ms warm-up when there is no calibration', () => {
    const detector = new VocalDetector();
    detector.arm();
    const events = [...push(detector, 0, 280, -20), ...push(detector, 300, 500, -80)];
    expect(bursts(events)).toEqual([]);
    expect(sustained(events)).toEqual([]);
  });

  it('stays quiet while disarmed', () => {
    const detector = new VocalDetector({ noiseFloorDb: -60 });
    const events = [...push(detector, 0, 400, -20), ...push(detector, 420, 700, -80)];
    expect(bursts(events)).toEqual([]);
  });
});
