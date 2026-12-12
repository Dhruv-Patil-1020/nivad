import { expect, it, vi } from 'vitest';
import { offlineReady } from './offline';

const base = new URL('https://example.org/nivad/');
const worker = { scriptURL: base + 'sw.js', state: 'activated' } as ServiceWorker;

it.each(['/nivad/', '/nivad/index.html', '/nivad/?mode=voice#/home'])('checks the same revisioned shell at %s', async path => {
  const match = vi.fn().mockResolvedValue({ ok: true });
  const scope = new URL('/nivad/', new URL(path, base));
  expect(await offlineReady(scope, worker, { match } as unknown as CacheStorage)).toBe(true);
  expect(match).toHaveBeenCalledWith(base + 'index.html', { ignoreSearch: true });
});

it('never reports readiness without control, activation and a cached shell', async () => {
  const storage = { match: vi.fn() } as unknown as CacheStorage;
  expect(await offlineReady(base, null, storage)).toBe(false);
  expect(await offlineReady(base, { ...worker, state: 'installing' } as ServiceWorker, storage)).toBe(false);
  expect(storage.match).not.toHaveBeenCalled();
  expect(await offlineReady(base, worker, storage)).toBe(false);
});
