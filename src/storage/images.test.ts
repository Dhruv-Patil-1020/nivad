import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitWithin, resizeToJpeg } from './images';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('fitWithin', () => {
  it('caps the long edge and leaves a smaller photo alone', () => {
    expect(fitWithin(2000, 1200, 1024)).toEqual({ width: 1024, height: 614 });
    expect(fitWithin(640, 480, 1024)).toEqual({ width: 640, height: 480 });
    expect(fitWithin(100, 2000, 1024)).toEqual({ width: 51, height: 1024 });
  });
});

describe('resizeToJpeg', () => {
  it('re-encodes through canvas as a jpeg at quality 0.85', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({
        width: 2000,
        height: 1200,
        close: () => undefined,
      })),
    );

    let seen: { width: number; height: number; type?: string; quality?: number } | undefined;
    const original = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const element = original(tagName);
      if (tagName === 'canvas') {
        const canvas = element as HTMLCanvasElement;
        canvas.getContext = (() => ({
          drawImage: () => undefined,
        })) as unknown as HTMLCanvasElement['getContext'];
        canvas.toBlob = ((callback, type, quality) => {
          seen = { width: canvas.width, height: canvas.height, type, quality };
          callback(new Blob([Uint8Array.from([0xff, 0xd8, 0xff])], { type: 'image/jpeg' }));
        }) as HTMLCanvasElement['toBlob'];
      }
      return element;
    });

    const blob = await resizeToJpeg(new Blob(['raw-with-exif'], { type: 'image/jpeg' }));
    expect(blob.type).toBe('image/jpeg');
    expect(seen).toEqual({ width: 1024, height: 614, type: 'image/jpeg', quality: 0.85 });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(Array.from(bytes)).toEqual([0xff, 0xd8, 0xff]);
  });
});
