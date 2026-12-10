import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const full = JSON.parse(readFileSync('public/audio/mr/manifest.json', 'utf8')) as Record<string, unknown>;

async function loadModule() {
  vi.resetModules();
  return import('./clips');
}

function requestInit(call: unknown): RequestInit | undefined {
  const pair = call as [unknown, RequestInit?] | undefined;
  return pair?.[1];
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('manifest load recovery', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('refetches after HTTP 404 instead of reusing the failed load', async () => {
    let calls = 0;
    const fetchMock = vi.fn(async () => {
      calls += 1;
      if (calls === 1) return new Response('', { status: 404 });
      return jsonResponse(full);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { loadClipManifest, clipUrlFor } = await loadModule();
    await loadClipManifest();
    expect(clipUrlFor('prompt.what')).toBeUndefined();
    await loadClipManifest();
    expect(calls).toBe(2);
    expect(requestInit(fetchMock.mock.calls[1])?.cache).toBe('reload');
    expect(clipUrlFor('prompt.what')).toContain('prompt_what.mp3');
    expect(requestInit(fetchMock.mock.calls[0])?.cache).toBeUndefined();
  });

  it('refetches when a required manifest key was missing', async () => {
    let calls = 0;
    const broken = { ...full };
    delete broken.prompt_what;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        calls += 1;
        return jsonResponse(calls === 1 ? broken : full);
      }),
    );
    const { loadClipManifest, clipUrlFor } = await loadModule();
    await loadClipManifest();
    expect(clipUrlFor('prompt.what')).toBeUndefined();
    await loadClipManifest();
    expect(calls).toBe(2);
    expect(clipUrlFor('prompt.what')).toContain('prompt_what.mp3');
    expect(clipUrlFor('seed.use.stick')).toContain('item_stick.mp3');
  });

  it('keeps retrying a failed manifest and reuses a successful one without bypassing cache', async () => {
    let calls = 0;
    const fetchMock = vi.fn(async () => {
      calls += 1;
      if (calls < 3) return new Response('', { status: 404 });
      return jsonResponse(full);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { loadClipManifest, clipUrlFor } = await loadModule();
    await loadClipManifest();
    await loadClipManifest();
    expect(clipUrlFor('prompt.what')).toBeUndefined();
    expect(calls).toBe(2);
    await loadClipManifest();
    expect(calls).toBe(3);
    expect(clipUrlFor('confirm.right')).toContain('rb_correct.mp3');
    await loadClipManifest();
    expect(calls).toBe(3);
    expect(requestInit(fetchMock.mock.calls[2])?.cache).toBe('reload');
  });
});

describe('precached manifest repair', () => {
  const manifestKey = 'http://127.0.0.1/audio/mr/manifest.json?__WB_REVISION__=abc';
  const sibling = 'http://127.0.0.1/audio/mr/item_stick.mp3?__WB_REVISION__=1';

  function installCaches(entries: Map<string, string>, decoy?: Map<string, string>) {
    const cacheFor = (store: Map<string, string>) => ({
      async keys() {
        return [...store.keys()].map((url) => new Request(url));
      },
      async match(request: RequestInfo | URL) {
        const url = request instanceof Request ? request.url : String(request);
        const body = store.get(url);
        return body === undefined ? undefined : new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });
      },
      async delete(request: RequestInfo | URL) {
        const url = request instanceof Request ? request.url : String(request);
        return store.delete(url);
      },
      async put(request: RequestInfo | URL, response: Response) {
        const url = request instanceof Request ? request.url : String(request);
        store.set(url, await response.text());
      },
    });
    vi.stubGlobal('caches', {
      async keys() {
        return decoy ? ['workbox-precache-v2-http://127.0.0.1/', 'images'] : ['workbox-precache-v2-http://127.0.0.1/'];
      },
      async open(name: string) {
        if (name.includes('workbox-precache')) return cacheFor(entries);
        if (decoy) return cacheFor(decoy);
        throw new Error(`unexpected cache ${name}`);
      },
    });
  }

  function seedAssets(entries: Map<string, string>) {
    for (const row of Object.values(full) as Array<{ file?: string }>) {
      if (!row.file) continue;
      entries.set(`http://127.0.0.1/audio/mr/${row.file}?__WB_REVISION__=1`, 'audio');
    }
    entries.set(sibling, 'audio');
  }

  it('replaces only an incomplete precached manifest after an explicit retry reaches a compatible origin', async () => {
    const broken = { ...full };
    delete broken.prompt_what;
    const entries = new Map<string, string>([[manifestKey, JSON.stringify(broken)]]);
    const decoy = new Map<string, string>([[manifestKey, JSON.stringify(broken)]]);
    seedAssets(entries);
    installCaches(entries, decoy);
    let network: unknown = broken;
    const fetchMock = vi.fn(async () => jsonResponse(network));
    vi.stubGlobal('fetch', fetchMock);
    const { loadClipManifest, clipUrlFor } = await loadModule();
    await loadClipManifest();
    expect(clipUrlFor('prompt.what')).toBeUndefined();
    expect(JSON.parse(entries.get(manifestKey) ?? '{}').prompt_what).toBeUndefined();
    network = full;
    await loadClipManifest();
    expect(clipUrlFor('prompt.what')).toContain('prompt_what.mp3');
    expect(JSON.parse(entries.get(manifestKey) ?? '{}').prompt_what.file).toBe('prompt_what.mp3');
    expect(entries.get(sibling)).toBe('audio');
    expect(decoy.get(manifestKey)).toBe(JSON.stringify(broken));
    expect(fetchMock.mock.calls.length).toBe(2);
  });

  it('plays a mapped manifest when a failed install left only part of the precache', async () => {
    const broken = { ...full };
    delete broken.prompt_what;
    const entries = new Map<string, string>([
      [manifestKey, JSON.stringify(broken)],
      ['http://127.0.0.1/audio/mr/item_stick.mp3?__WB_REVISION__=1', 'audio'],
    ]);
    installCaches(entries);
    let network: unknown = broken;
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(network)));
    const { loadClipManifest, clipUrlFor } = await loadModule();
    await loadClipManifest();
    expect(clipUrlFor('prompt.what')).toBeUndefined();
    network = full;
    await loadClipManifest();
    expect(clipUrlFor('prompt.what')).toContain('prompt_what.mp3');
    expect(clipUrlFor('seed.use.stick')).toContain('item_stick.mp3');
    expect(entries.get(sibling)).toBe('audio');
  });

  it('keeps a valid precached manifest when the explicit retry origin is incompatible', async () => {
    const broken = { ...full };
    delete broken.prompt_what;
    const entries = new Map<string, string>([[manifestKey, JSON.stringify(broken)]]);
    seedAssets(entries);
    installCaches(entries);
    let network: unknown = broken;
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(network)));
    const { loadClipManifest, clipUrlFor } = await loadModule();
    await loadClipManifest();
    expect(clipUrlFor('prompt.what')).toBeUndefined();
    entries.set(manifestKey, JSON.stringify(full));
    const evil = { ...full, prompt_what: { file: '../secret.mp3', text: 'x', ms: 10 } };
    network = evil;
    await loadClipManifest();
    expect(clipUrlFor('prompt.what')).toContain('prompt_what.mp3');
    expect(entries.get(manifestKey)).toBe(JSON.stringify(full));
    expect(entries.get(sibling)).toBe('audio');
  });
});
