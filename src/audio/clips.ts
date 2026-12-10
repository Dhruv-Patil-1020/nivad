export type ClipRecord = { file: string; text: string; ms: number };

export type ClipManifestFile = Record<string, ClipRecord>;

/** Domain clip keys (seedClipKey) → ASCII keys in manifest.json. */
export const asciiClipKey: Record<string, string> = {
  'prompt.what': 'prompt_what',
  'cat.use': 'cat_use',
  'cat.food': 'cat_food',
  'cat.urgent': 'cat_urgent',
  'cat.today': 'cat_today',
  'cat.heard': 'cat_heard',
  'cat.body': 'cat_body',
  'cat.needs': 'cat_needs',
  'cat.person': 'cat_person',
  'cat.else': 'cat_else',
  'nav.back': 'nav_back',
  'confirm.right': 'rb_correct',
  'ok.clip': 'ok_clip',
  'ok.next': 'ok_next',
  'clip.want': 'clip_want',
  'clip.call': 'clip_call',
  'clip.say': 'clip_say',
  'seed.use.stick': 'item_stick',
  'seed.use.specs': 'item_specs',
  'seed.use.remote': 'item_remote',
  'seed.use.phone': 'item_phone',
  'seed.use.radio': 'item_radio',
  'seed.food.water': 'item_water',
  'seed.food.tea': 'item_tea',
  'seed.food.meal': 'item_meal',
  'seed.food.fruit': 'item_fruit',
  'seed.body.hurts': 'item_hurts',
  'seed.body.turn': 'item_turn',
  'seed.body.bathroom': 'item_bathroom',
  'seed.body.cold': 'item_cold',
  'seed.body.hot': 'item_hot',
  'seed.body.sleep': 'item_sleep',
  'seed.person.son': 'item_son',
  'seed.person.daughter-in-law': 'item_daughter_in_law',
  'seed.person.grandson': 'item_grandson',
  'seed.person.doctor': 'item_doctor',
  'answer.ordered': 'ans_ordered',
  'answer.coming': 'ans_coming',
  'answer.later': 'ans_later',
  'answer.check': 'ans_check',
  'domain.people': 'domain_people',
  'domain.activities': 'domain_activities',
  'domain.feelings': 'domain_feelings',
  'domain.household': 'domain_household',
  'domain.needs': 'domain_needs',
  'domain.say': 'domain_say',
  'seed.person.talk-grandson': 'item_talk_grandson',
  'decision.prompt': 'decision_prompt',
  'decision.none': 'decision_none',
  'partner.register': 'partner_register',
  'partner.replay': 'partner_replay',
  'partner.next': 'partner_next',
  'home.hello': 'home_hello',
  'seed.home.talk-son': 'item_talk_son',
  'seed.home.talk-daughter': 'item_talk_daughter',
  'seed.home.sit-with-me': 'item_sit_with_me',
  'seed.home.handkerchief': 'item_handkerchief',
  'seed.home.shawl': 'item_shawl',
  'seed.home.fan': 'item_fan',
  'seed.home.light': 'item_light',
  'seed.home.heater': 'item_heater',
  'seed.home.tv-quiet': 'item_tv_quiet',
  'seed.home.veranda': 'item_veranda',
  'seed.home.newspaper': 'item_newspaper',
  'seed.home.evening-snack': 'item_evening_snack',
  'seed.home.medicine': 'item_medicine',
  'seed.home.uneasy': 'item_uneasy',
  'seed.home.headache': 'item_headache',
  'result.line': 'result_saved',
  'home.ask': 'home_ask',
};

function publicPath(relative: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}${relative.replace(/^\/+/, '')}`;
}

let manifest: ClipManifestFile = {};

/** Retired categories and strings that are shown but never played. */
const UNSPOKEN_ASCII = new Set(['cat_use', 'cat_food', 'domain_say', 'ok_clip', 'ok_next']);

function requiredSpokenAscii(): string[] {
  return Object.values(asciiClipKey).filter((key) => !UNSPOKEN_ASCII.has(key));
}

const BARE_MP3 = /^[A-Za-z0-9_-]+\.mp3$/;
const MANIFEST_PATH = /\/audio\/mr\/manifest\.json$/;

/**
 * A usable manifest has every spoken clip the app maps, as a bare mp3 name.
 * When the precache already holds audio files, each of those names must be one
 * of them. A path, a missing key, or an uncached rename is not accepted.
 */
export function manifestCompatible(body: unknown, precachedMp3s: ReadonlySet<string> | null): body is ClipManifestFile {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const record = body as ClipManifestFile;
  return requiredSpokenAscii().every((key) => {
    const row = record[key];
    if (!row || typeof row.file !== 'string' || !BARE_MP3.test(row.file)) return false;
    if (typeof row.text !== 'string' || row.text.length === 0) return false;
    if (typeof row.ms !== 'number' || !Number.isFinite(row.ms) || row.ms <= 0) return false;
    return !precachedMp3s || precachedMp3s.has(row.file);
  });
}

export function setClipManifest(next: ClipManifestFile): void {
  manifest = next;
}

export function clipRecord(key: string): ClipRecord | undefined {
  const ascii = asciiClipKey[key] ?? key;
  return manifest[ascii];
}

/** Undefined when the key was not generated. Callers must not fetch a missing clip. */
export function clipUrlFor(key: string): string | undefined {
  const row = clipRecord(key);
  if (!row?.file) return undefined;
  return publicPath(`audio/mr/${row.file}`);
}

let loading: Promise<void> | null = null;
/**
 * Set only after a failed load. The next call is the explicit retry (or the
 * next play attempt). It does not schedule another attempt by itself.
 */
let bypassHttpCache = false;

type CachedManifest = {
  cache: Cache;
  request: Request;
  raw: string;
  body: unknown;
};

function storedJson(text: string): Response {
  return new Response(text, { status: 200, headers: { 'content-type': 'application/json' } });
}

function pathnameOf(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return '';
  }
}

async function precacheCaches(): Promise<Array<{ name: string; cache: Cache }>> {
  if (typeof caches === 'undefined' || !caches?.keys) return [];
  try {
    const open: Array<{ name: string; cache: Cache }> = [];
    for (const name of await caches.keys()) {
      if (!name.includes('workbox-precache')) continue;
      open.push({ name, cache: await caches.open(name) });
    }
    return open;
  } catch {
    return [];
  }
}

async function locatePrecachedManifest(): Promise<CachedManifest | null> {
  for (const { cache } of await precacheCaches()) {
    for (const request of await cache.keys()) {
      if (!MANIFEST_PATH.test(pathnameOf(request.url))) continue;
      const matched = await cache.match(request);
      if (!matched) continue;
      const raw = await matched.text();
      let body: unknown = null;
      try {
        body = JSON.parse(raw) as unknown;
      } catch {
        body = null;
      }
      return { cache, request, raw, body };
    }
  }
  return null;
}

async function precachedMp3Names(): Promise<Set<string>> {
  const names = new Set<string>();
  for (const { cache } of await precacheCaches()) {
    for (const request of await cache.keys()) {
      const file = pathnameOf(request.url).match(/\/audio\/mr\/([A-Za-z0-9_-]+\.mp3)$/)?.[1];
      if (file) names.add(file);
    }
  }
  return names;
}

/**
 * Workbox 7.4 serves a precache hit and ignores cache: 'reload' and every
 * query string. A retry deletes only the
 * manifest's revisioned cache key so that one fetch misses and reaches origin,
 * then writes that same key back. A valid entry is never replaced by an
 * incompatible body, and no other cache entry is touched.
 */
async function recoverPrecachedManifest(): Promise<ClipManifestFile> {
  const url = publicPath('audio/mr/manifest.json');
  const located = await locatePrecachedManifest();
  const inventory = await precachedMp3Names();
  const known = inventory.size > 0 ? inventory : null;
  if (located && manifestCompatible(located.body, known)) return located.body;
  if (located) await located.cache.delete(located.request);
  let response: Response;
  try {
    response = await fetch(url, { cache: 'reload' });
  } catch (error) {
    if (located) await located.cache.put(located.request, storedJson(located.raw));
    throw error;
  }
  const text = await response.text();
  let body: unknown = null;
  try {
    body = JSON.parse(text) as unknown;
  } catch {
    body = null;
  }
  if (!response.ok || !manifestCompatible(body, null)) {
    if (located) await located.cache.put(located.request, storedJson(located.raw));
    throw new Error(response.ok ? 'manifest invalid' : `manifest ${response.status}`);
  }
  const assetsMatch = !known || manifestCompatible(body, known);
  if (assetsMatch) {
    if (located) await located.cache.put(located.request, storedJson(text));
    return body;
  }
  if (located) await located.cache.put(located.request, storedJson(located.raw));
  if (located && manifestCompatible(located.body, known)) return located.body;
  // A failed install can leave a partial precache. That list must not reject
  // a manifest whose keys and bare mp3 names match the app. Do not write it
  // over the cache unless every referenced file is already cached.
  return body;
}

async function fetchManifest(): Promise<ClipManifestFile> {
  const response = await fetch(publicPath('audio/mr/manifest.json'));
  if (!response.ok) throw new Error(`manifest ${response.status}`);
  const body: unknown = await response.json();
  if (!manifestCompatible(body, null)) throw new Error('manifest invalid');
  return body;
}

export function loadClipManifest(): Promise<void> {
  if (loading) return loading;
  const bypass = bypassHttpCache;
  bypassHttpCache = false;
  let attempt: Promise<void> = Promise.resolve();
  attempt = (async () => {
    try {
      manifest = bypass ? await recoverPrecachedManifest() : await fetchManifest();
    } catch {
      manifest = {};
      bypassHttpCache = true;
      if (loading === attempt) loading = null;
    }
  })();
  loading = attempt;
  return attempt;
}
