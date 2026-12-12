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

  it('re-arms a distinct हा during the cooldown and ignores gap chatter', () => {
    const detector = new VocalDetector({ noiseFloorDb: -60 });
    detector.arm();
    const first = [...push(detector, 0, 300, -20), ...push(detector, 320, 500, -80)];
    expect(bursts(first)).toHaveLength(1);
    const chatter = [...push(detector, 520, 900, -42), ...push(detector, 920, 1100, -80)];
    expect(bursts(chatter)).toEqual([]);
    const again = [...push(detector, 1120, 1420, -20), ...push(detector, 1440, 1700, -80)];
    expect(bursts(again)).toHaveLength(1);
  });

  it('keeps two bedside हा bursts whose gap only falls to the bottom of the gate', () => {
    const detector = new VocalDetector({ noiseFloorDb: -60 });
    detector.arm();
    const events = [
      ...push(detector, 0, 240, -12),
      ...push(detector, 260, 360, -42),
      ...push(detector, 380, 620, -12),
      ...push(detector, 640, 900, -80),
    ];
    expect(bursts(events)).toHaveLength(2);
    expect(sustained(events)).toEqual([]);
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

  it('rejects bursts while another output is still active and until 400 ms after that output ends', () => {
    const overlap = new VocalDetector({ noiseFloorDb: -60 });
    overlap.arm();
    overlap.notifyPlaybackStart(0, 'a');
    overlap.notifyPlaybackStart(200, 'b');
    overlap.notifyPlaybackEnd(400, 'a');
    const whileB = [...push(overlap, 1000, 1400, -20), ...push(overlap, 1420, 1700, -80)];
    expect(bursts(whileB)).toEqual([]);

    const end = 2_000;
    const tail = new VocalDetector({ noiseFloorDb: -60 });
    tail.arm();
    tail.notifyPlaybackStart(0, 'a');
    tail.notifyPlaybackStart(200, 'b');
    tail.notifyPlaybackEnd(400, 'a');
    tail.notifyPlaybackEnd(end, 'b');
    const inside: DetectorEvent[] = [];
    for (let t = end; t <= end + 400; t += 1) inside.push(...tail.push({ t, db: -20 }));
    for (let t = end + 420; t <= end + 700; t += 20) inside.push(...tail.push({ t, db: -80 }));
    expect(bursts(inside)).toEqual([]);

    const after = new VocalDetector({ noiseFloorDb: -60 });
    after.arm();
    after.notifyPlaybackStart(0, 'a');
    after.notifyPlaybackStart(200, 'b');
    after.notifyPlaybackEnd(400, 'a');
    after.notifyPlaybackEnd(end, 'b');
    const events: DetectorEvent[] = [];
    for (let t = end + 399; t <= end + 560; t += 1) events.push(...after.push({ t, db: -20 }));
    for (let t = end + 580; t <= end + 760; t += 20) events.push(...after.push({ t, db: -80 }));
    const found = bursts(events);
    expect(found).toHaveLength(1);
    expect(found[0]?.start).toBe(end + 400);
  });

  it('adapts the floor from quiet frames that stay under the threshold', () => {
    const detector = new VocalDetector();
    detector.arm();
    push(detector, 0, 800, -80);
    const low = detector.floorDb();
    expect(low).toBeLessThan(-70);
    push(detector, 820, 3200, -62);
    expect(detector.floorDb()).toBeGreaterThan(low);
    expect(detector.floorDb()).toBeLessThan(-55);
  });

  it('emits longSound for a 2.5 s hold without raising the floor before that decision', () => {
    const detector = new VocalDetector({ longHaThresholdMs: 2000 });
    detector.arm();
    push(detector, 0, 800, -70);
    const floor = detector.floorDb();
    expect(floor).toBeLessThan(-60);
    const before = push(detector, 820, 820 + 1980, -20);
    expect(before.some((event) => event.type === 'longSound')).toBe(false);
    expect(detector.floorDb()).toBeLessThan(-50);
    const held = push(detector, 820 + 2000, 820 + 2600, -20);
    expect(held.filter((event) => event.type === 'longSound')).toHaveLength(1);
    expect(detector.environmentalHold()).toBe(false);
  });

  it('rebaselines a persistent -35 dB step after a -70 dB warm-up and then emits the 300 ms -12 dB burst', () => {
    const detector = new VocalDetector({ longHaThresholdMs: 2000 });
    detector.arm();
    push(detector, 0, 800, -70);
    expect(detector.floorDb()).toBeLessThan(-60);
    const stepped = push(detector, 820, 5820, -35);
    const burst = push(detector, 5840, 6140, -12);
    const back = push(detector, 6160, 6600, -35);
    const found = bursts([...stepped, ...burst, ...back]);
    expect(found).toHaveLength(1);
    expect(found[0]?.peakDb).toBe(-12);
    expect((found[0]?.end ?? 0) - (found[0]?.start ?? 0)).toBeGreaterThanOrEqual(150);
    expect((found[0]?.end ?? 0) - (found[0]?.start ?? 0)).toBeLessThanOrEqual(400);
    expect(detector.floorDb()).toBeGreaterThan(-40);
    expect(detector.floorDb()).toBeLessThanOrEqual(-35);
  });

  it('marks a new long clock that starts inside a sustained bed as room noise', () => {
    const detector = new VocalDetector({ noiseFloorDb: -60, longHaThresholdMs: 2000 });
    detector.arm();
    const first = push(detector, 0, 2200, -20);
    expect(first.filter((event) => event.type === 'longSound')).toHaveLength(1);
    expect(detector.environmentalHold()).toBe(false);
    push(detector, 2280, 2400, -80);
    push(detector, 2420, 2500, -20);
    expect(detector.environmentalHold()).toBe(true);
  });

  it('does not trigger during the 300 ms warm-up when there is no calibration', () => {
    const detector = new VocalDetector();
    detector.arm();
    const events = [...push(detector, 0, 280, -20), ...push(detector, 300, 500, -80)];
    expect(bursts(events)).toEqual([]);
    expect(sustained(events)).toEqual([]);
  });

  it('emits one हा that rises smoothly out of a sustained TV bed, and ignores a flat hold, a low crest, and a rough wiggle', () => {
    const bed = (detector: VocalDetector) => {
      const frames: LevelFrame[] = [];
      for (let t = 0; t <= 1600; t += 20) frames.push({ t, db: -26, crest: 2 });
      return feed(detector, frames);
    };
    const heard = new VocalDetector({ noiseFloorDb: -60, longHaThresholdMs: 2000 });
    heard.arm();
    const before = bed(heard);
    expect(sustained(before)).toHaveLength(1);
    const rise: LevelFrame[] = [];
    for (let step = 1; step <= 14; step += 1) rise.push({ t: 1620 + step * 20, db: -26 + step, crest: 2.8 });
    for (let t = 1920; t <= 2200; t += 20) rise.push({ t, db: -12, crest: 2.8 });
    for (let step = 1; step <= 14; step += 1) rise.push({ t: 2220 + step * 20, db: -12 - step, crest: 2.8 });
    for (let t = 2520; t <= 2800; t += 20) rise.push({ t, db: -26, crest: 2 });
    const found = bursts(feed(heard, rise));
    expect(found).toHaveLength(1);
    expect(found[0]?.peakDb).toBe(-12);
    expect((found[0]?.end ?? 0) - (found[0]?.start ?? 0)).toBeGreaterThanOrEqual(200);
    expect((found[0]?.end ?? 0) - (found[0]?.start ?? 0)).toBeLessThanOrEqual(900);

    const flat = new VocalDetector({ noiseFloorDb: -60, longHaThresholdMs: 2000 });
    flat.arm();
    const held: LevelFrame[] = [];
    for (let t = 0; t <= 2200; t += 20) held.push({ t, db: -20, crest: 3 });
    const flatEvents = feed(flat, held);
    expect(flatEvents.filter((event) => event.type === 'longSound')).toHaveLength(1);
    expect(bursts(flatEvents)).toEqual([]);

    const dull = new VocalDetector({ noiseFloorDb: -60 });
    dull.arm();
    bed(dull);
    const dullRise = rise.map((frame) => ({ ...frame, crest: frame.db < -20 ? 2 : 2.1 }));
    expect(bursts(feed(dull, dullRise))).toEqual([]);

    const rough = new VocalDetector({ noiseFloorDb: -60 });
    rough.arm();
    bed(rough);
    const wiggle: LevelFrame[] = [];
    for (let t = 1620; t <= 2100; t += 20) wiggle.push({ t, db: ((t / 20) % 2 === 0 ? -12 : -24), crest: 3 });
    for (let t = 2120; t <= 2400; t += 20) wiggle.push({ t, db: -26, crest: 2 });
    expect(bursts(feed(rough, wiggle))).toEqual([]);
  });

  it('stays quiet while disarmed', () => {
    const detector = new VocalDetector({ noiseFloorDb: -60 });
    const events = [...push(detector, 0, 400, -20), ...push(detector, 420, 700, -80)];
    expect(bursts(events)).toEqual([]);
  });
});

describe('hall-noise armor', () => {
  it('fails closed with ambient_noise_lockout on sustained loud ambient noise and ignores subsequent bursts', () => {
    const detector = new VocalDetector({ noiseFloorDb: -60, ambientLockout: true });
    detector.arm();
    const loudEvents: DetectorEvent[] = [];
    for (let t = 0; t <= 3200; t += 20) {
      // Simulate loud hall ambient floor (-28 dBFS) with speech-like spikes (-18 dBFS)
      const db = t % 500 < 200 ? -18 : -28;
      loudEvents.push(...detector.push({ t, db }));
    }
    expect(bursts(loudEvents)).toEqual([]);
    const lockouts = loudEvents.filter((event) => event.type === 'lockout');
    expect(lockouts).toHaveLength(1);
    expect(lockouts[0]).toMatchObject({ type: 'lockout', reason: 'ambient_noise_lockout', detail: 'ambient_ceiling' });
    expect(detector.isLockedOut()).toBe(true);

    // Even if room goes quiet and arm() is called again, fail-closed lockout stays latched until cleared.
    detector.arm();
    const after = [...push(detector, 3400, 4500, -70), ...push(detector, 4520, 4820, -14), ...push(detector, 4840, 5200, -70)];
    expect(bursts(after)).toEqual([]);
  });

  it('locks out when speech-energy bursts keep firing during non-listen/playback windows', () => {
    const detector = new VocalDetector({ noiseFloorDb: -60, ambientLockout: true });
    detector.notifyPlaybackStart(0, 'clip');
    const events: DetectorEvent[] = [];
    for (const start of [0, 500, 1000]) {
      events.push(...push(detector, start, start + 240, -20));
      events.push(...push(detector, start + 260, start + 480, -70));
    }
    const lockouts = events.filter((event) => event.type === 'lockout');
    expect(lockouts).toHaveLength(1);
    expect(lockouts[0]).toMatchObject({ type: 'lockout', reason: 'ambient_noise_lockout', detail: 'playback_chatter' });
    expect(detector.isLockedOut()).toBe(true);

    detector.notifyPlaybackEnd(1500, 'clip');
    detector.arm();
    const listen = [...push(detector, 2000, 2300, -14), ...push(detector, 2320, 2600, -70)];
    expect(bursts(listen)).toEqual([]);
  });

  it('close_mic rejects distant room chatter (-26 dBFS near -35 dBFS floor) and admits strong near-field हा (>= -14 dBFS, +15 dB over floor)', () => {
    const fixed = new VocalDetector({ preset: 'close_mic', noiseFloorDb: -35 });
    fixed.arm();
    const chatter = [...push(fixed, 0, 320, -26), ...push(fixed, 340, 600, -35), ...push(fixed, 620, 920, -20), ...push(fixed, 940, 1200, -35)];
    expect(bursts(chatter)).toEqual([]);
    const nearHa = [...push(fixed, 1220, 1520, -14), ...push(fixed, 1540, 1800, -35)];
    expect(bursts(nearHa)).toHaveLength(1);
    expect(bursts(nearHa)[0]?.peakDb).toBe(-14);

    // Live adaptive floor at -29 dBFS: -14 dBFS (+15 dB SNR, >= -16 dBFS) is admitted; -26 dBFS chatter is rejected.
    const live = new VocalDetector({ preset: 'close_mic' });
    live.arm();
    const warmup = push(live, 0, 800, -29);
    const liveChatter = [...push(live, 820, 1140, -26), ...push(live, 1160, 1500, -29)];
    const liveHa = [...push(live, 1520, 1820, -14), ...push(live, 1840, 2200, -29)];
    expect(bursts([...warmup, ...liveChatter])).toEqual([]);
    expect(bursts(liveHa)).toHaveLength(1);

    // Very loud floor (-25 dBFS) rejects -15 dBFS (+10 dB < +12 dB SNR) even though peak >= -16 dBFS.
    const loudFloor = new VocalDetector({ preset: 'close_mic', noiseFloorDb: -25 });
    loudFloor.arm();
    const lowSnr = [...push(loudFloor, 0, 320, -15), ...push(loudFloor, 340, 600, -25)];
    expect(bursts(lowSnr)).toEqual([]);
  });
});
