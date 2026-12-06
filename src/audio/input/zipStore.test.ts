import { describe, expect, it } from 'vitest';
import { buildStoreZip, crc32 } from './zipStore';

describe('store zip', () => {
  it('uses the standard CRC and the local and central signatures', async () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const payload = new TextEncoder().encode('ha');
    const bytes = new Uint8Array(
      await buildStoreZip([{ name: 'a.txt', data: payload }], new Date(2026, 0, 2, 3, 4, 6)).arrayBuffer(),
    );
    expect(String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!)).toBe('PK\u0003\u0004');
    const end = bytes.length - 22;
    expect(String.fromCharCode(bytes[end]!, bytes[end + 1]!, bytes[end + 2]!, bytes[end + 3]!)).toBe('PK\u0005\u0006');
    expect(Array.from(bytes)).toEqual(expect.arrayContaining([...'ha'].map((letter) => letter.charCodeAt(0))));
    const view = new DataView(bytes.buffer);
    expect(view.getUint16(26, true)).toBe(5);
    expect(view.getUint32(18, true)).toBe(payload.length);
    expect(view.getUint32(14, true)).toBe(crc32(payload));
  });
});
