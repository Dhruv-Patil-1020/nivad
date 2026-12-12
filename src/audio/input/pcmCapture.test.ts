import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasPendingMicTeardown, trackMicTeardown } from './micStream';
import { ContiguousRing, PcmCapture, RateConverter } from './pcmCapture';

describe('16 kHz capture helpers', () => {
  it('keeps the ring in time order after it wraps', () => {
    const ring = new ContiguousRing(4);
    ring.push(new Float32Array([1, 2, 3]));
    expect(Array.from(ring.contiguous())).toEqual([1, 2, 3]);
    ring.push(new Float32Array([4, 5]));
    expect(Array.from(ring.contiguous())).toEqual([2, 3, 4, 5]);
  });

  it('averages 48 kHz groups into 16 kHz and carries a partial group', () => {
    const converter = new RateConverter(48_000, 16_000);
    const first = converter.push(new Float32Array(128).fill(0.3));
    const second = converter.push(new Float32Array(128).fill(0.3));
    expect(first.length + second.length).toBe(85);
    expect(second[0]).toBeCloseTo(0.3, 5);
  });

  it('resamples a 44.1 kHz ramp to exactly 16,000 samples in one chunk or in 128-sample chunks', () => {
    const inputRate = 44_100;
    const ramp = new Float32Array(inputRate);
    for (let i = 0; i < ramp.length; i += 1) ramp[i] = i / (inputRate - 1);

    const oneShot = new RateConverter(inputRate, 16_000).push(ramp);
    const chunked = new RateConverter(inputRate, 16_000);
    const parts: Float32Array[] = [];
    for (let offset = 0; offset < ramp.length; offset += 128) {
      parts.push(chunked.push(ramp.subarray(offset, Math.min(offset + 128, ramp.length))));
    }
    const joined = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0));
    let write = 0;
    for (const part of parts) {
      joined.set(part, write);
      write += part.length;
    }

    expect(oneShot).toHaveLength(16_000);
    expect(joined).toHaveLength(16_000);
    for (let i = 0; i < joined.length; i += 1) {
      expect(Math.abs((oneShot[i] ?? 0) - (joined[i] ?? 0))).toBeLessThanOrEqual(1e-6);
    }
  });
});

describe('PcmCapture graph setup', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('closes the audio context when the media stream source cannot be created', async () => {
    const close = vi.fn(() => Promise.resolve());
    class FakeAudioContext {
      sampleRate = 48_000;
      resume = () => Promise.resolve();
      createMediaStreamSource(): MediaStreamAudioSourceNode {
        throw new Error('source failed');
      }
      close = close;
    }
    vi.stubGlobal('AudioContext', FakeAudioContext);

    await expect(PcmCapture.start({} as MediaStream)).rejects.toThrow('source failed');
    expect(close).toHaveBeenCalledOnce();
  });

  it('serializes PcmCapture.start behind pending teardown and makes stop() idempotent', async () => {
    let opened = 0;
    let finishPrevClose: () => void = () => undefined;
    const closeSpy = vi.fn(() => Promise.resolve());
    class FakeAudioContext {
      sampleRate = 16_000;
      destination = {};
      constructor() {
        opened += 1;
      }
      resume = () => Promise.resolve();
      createMediaStreamSource = () => ({ connect: vi.fn(), disconnect: vi.fn() }) as unknown as MediaStreamAudioSourceNode;
      createGain = () => ({ gain: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() }) as unknown as GainNode;
      createScriptProcessor = () =>
        ({ onaudioprocess: null, connect: vi.fn(), disconnect: vi.fn() }) as unknown as ScriptProcessorNode;
      close = closeSpy;
    }
    vi.stubGlobal('AudioContext', FakeAudioContext);

    trackMicTeardown(
      new Promise<void>((resolve) => {
        finishPrevClose = resolve;
      }),
    );

    const starting = PcmCapture.start({} as MediaStream);
    await Promise.resolve();
    expect(opened).toBe(0);

    finishPrevClose();
    const capture = await starting;
    expect(opened).toBe(1);

    await capture.stop();
    await capture.stop();
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(hasPendingMicTeardown()).toBe(false);
  });
});
