// Workbox stores index.html with a revision query. A registration alone can
// still be installing (or fail installation after register() resolves).
export async function offlineReady(base: URL, worker: ServiceWorker | null, storage: CacheStorage) {
  if (worker?.scriptURL !== new URL('sw.js', base).href || worker.state !== 'activated') return false;
  const shell = await storage.match(new URL('index.html', base).href, { ignoreSearch: true });
  return shell?.ok === true;
}
