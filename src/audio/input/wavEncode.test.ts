import { describe, expect, it } from 'vitest';
import { extractLocalPeakSlice, extractPeakCenteredSlice } from './pcmCapture';
import { encodeWavPcm16 } from './wavEncode';

function text(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.subarray(start, end));
}

describe('wav encoder and the peak-centred slice', () => {
  it('writes a 16 kHz mono 16-bit RIFF wave', async () => {
    const samples = new Float32Array([0, 0.5, -1]);
    const bytes = new Uint8Array(await encodeWavPcm16(samples, 16000).arrayBuffer());
    const view = new DataView(bytes.buffer);
    expect(text(bytes, 0, 4)).toBe('RIFF');
    expect(text(bytes, 8, 12)).toBe('WAVE');
    expect(text(bytes, 12, 16)).toBe('fmt ');
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint32(28, true)).toBe(32000);
    expect(view.getUint16(32, true)).toBe(2);
    expect(view.getUint16(34, true)).toBe(16);
    expect(text(bytes, 36, 40)).toBe('data');
    expect(view.getUint32(40, true)).toBe(6);
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBe(Math.round(0.5 * 32767));
    expect(view.getInt16(48, true)).toBe(-32767);
  });

  it('centres the loudest sample and pads a short buffer with zeros', () => {
    const samples = new Float32Array(1000);
    samples[100] = 0.8;
    const slice = extractPeakCenteredSlice(samples, 11);
    expect(slice).toHaveLength(11);
    expect(slice[5]).toBeCloseTo(0.8);
    expect(slice[0]).toBe(0);
    expect(slice[10]).toBe(0);

    const padded = extractPeakCenteredSlice(new Float32Array([0, 0.25, 0]), 5);
    expect(Array.from(padded)).toEqual([0, 0, 0.25, 0, 0]);

    const empty = extractPeakCenteredSlice(new Float32Array(), 15600);
    expect(empty.every((sample) => sample === 0)).toBe(true);

    const buffer = new Float32Array(100);
    buffer[10] = 0.4;
    buffer[80] = 0.9;
    const local = extractLocalPeakSlice(buffer, 1000, 1000, 1040, 11);
    expect(local.peak).toBe(1010);
    expect(local.samples[5]).toBeCloseTo(0.4);
    expect(local.start).toBe(1010 - 5);
    expect(local.end).toBe(local.start + 11);
    expect(empty).toHaveLength(15600);
    expect(empty.every((sample) => sample === 0)).toBe(true);
  });
});
