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
};

function publicPath(relative: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}${relative.replace(/^\/+/, '')}`;
}

let manifest: ClipManifestFile = {};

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

export function loadClipManifest(): Promise<void> {
  if (!loading) {
    loading = (async () => {
      try {
        const response = await fetch(publicPath('audio/mr/manifest.json'));
        if (!response.ok) {
          manifest = {};
          return;
        }
        const body = (await response.json()) as ClipManifestFile;
        manifest = body && typeof body === 'object' ? body : {};
      } catch {
        manifest = {};
      }
    })();
  }
  return loading;
}
