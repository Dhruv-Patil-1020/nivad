import { categories } from './categories';
import { isLocalPortrait } from './localPortraits';
import type { MarathiKey } from './strings.mr';
import { mr } from './strings.mr';
import type { CategoryId, Item } from './types';

export type SeedSpec = {
  key: MarathiKey;
  categoryId: CategoryId;
  labelEn: string;
  icon: string;
  photoFile?: string;
  defaultOrder: number;
};

export const seedSpecs: readonly SeedSpec[] = [
  { key: 'seed.use.stick', categoryId: 'needs', labelEn: 'walking stick', icon: 'Package', photoFile: 'stick.jpg', defaultOrder: 0 },
  { key: 'seed.use.specs', categoryId: 'needs', labelEn: 'spectacles', icon: 'Glasses', photoFile: 'specs.jpg', defaultOrder: 1 },
  { key: 'seed.use.remote', categoryId: 'needs', labelEn: 'TV remote', icon: 'Tv', photoFile: 'remote.jpg', defaultOrder: 2 },
  { key: 'seed.use.phone', categoryId: 'needs', labelEn: 'phone', icon: 'Smartphone', photoFile: 'phone.jpg', defaultOrder: 3 },
  { key: 'seed.use.radio', categoryId: 'needs', labelEn: 'radio', icon: 'Radio', photoFile: 'radio.jpg', defaultOrder: 4 },
  { key: 'seed.food.water', categoryId: 'needs', labelEn: 'water', icon: 'GlassWater', photoFile: 'water.jpg', defaultOrder: 5 },
  { key: 'seed.food.tea', categoryId: 'needs', labelEn: 'tea', icon: 'Coffee', photoFile: 'tea.jpg', defaultOrder: 6 },
  { key: 'seed.food.meal', categoryId: 'needs', labelEn: 'meal', icon: 'Utensils', photoFile: 'meal.jpg', defaultOrder: 7 },
  { key: 'seed.food.fruit', categoryId: 'needs', labelEn: 'fruit', icon: 'Apple', photoFile: 'fruit.jpg', defaultOrder: 8 },
  { key: 'seed.body.hurts', categoryId: 'body', labelEn: 'it hurts', icon: 'Bandage', photoFile: 'hurts.jpg', defaultOrder: 0 },
  { key: 'seed.body.turn', categoryId: 'body', labelEn: 'turn over', icon: 'RotateCcw', photoFile: 'turn.jpg', defaultOrder: 1 },
  { key: 'seed.body.bathroom', categoryId: 'body', labelEn: 'bathroom', icon: 'Bath', photoFile: 'bathroom.jpg', defaultOrder: 2 },
  { key: 'seed.body.cold', categoryId: 'body', labelEn: 'feeling cold', icon: 'Snowflake', photoFile: 'cold.jpg', defaultOrder: 3 },
  { key: 'seed.body.hot', categoryId: 'body', labelEn: 'feeling hot', icon: 'Sun', photoFile: 'hot.jpg', defaultOrder: 4 },
  { key: 'seed.body.sleep', categoryId: 'body', labelEn: 'want to sleep', icon: 'Moon', photoFile: 'sleep.jpg', defaultOrder: 5 },
  { key: 'seed.person.son', categoryId: 'person', labelEn: 'son', icon: 'User', photoFile: 'son.jpg', defaultOrder: 0 },
  { key: 'seed.person.daughter-in-law', categoryId: 'person', labelEn: 'daughter-in-law', icon: 'User', photoFile: 'daughter-in-law.jpg', defaultOrder: 1 },
  { key: 'seed.person.grandson', categoryId: 'person', labelEn: 'grandson', icon: 'User', photoFile: 'grandson.jpg', defaultOrder: 2 },
  { key: 'seed.person.doctor', categoryId: 'person', labelEn: 'doctor', icon: 'User', photoFile: 'doctor.jpg', defaultOrder: 3 },
];

const demoPhotoModules = import.meta.glob(
  [
    '../../public/demo/*.jpg',
    '!../../public/demo/son.jpg',
    '!../../public/demo/daughter-in-law.jpg',
    '!../../public/demo/grandson.jpg',
  ],
  {
    eager: true,
    query: '?url',
    import: 'default',
  },
) as Record<string, string>;

export function existingDemoPhotoNames(): Set<string> {
  const names = new Set(
    Object.keys(demoPhotoModules).map((filePath) => filePath.slice(filePath.lastIndexOf('/') + 1)),
  );
  for (const name of __NIVAD_LOCAL_PORTRAITS__) names.add(name);
  return names;
}

/** Relative path stored on the item. Callers resolve it with the app base URL. */
export function seedPhotoUrlFor(
  file: string | undefined,
  existing: ReadonlySet<string>,
  includeLocalPortraits = true,
): string | undefined {
  if (!file || !existing.has(file)) return undefined;
  if (isLocalPortrait(file) && !includeLocalPortraits) return undefined;
  return `demo/${file}`;
}

/**
 * Demo items. `seedClipKey` is only a name; missing mp3 files are not fetched.
 * A photo is stored only when that file exists.
 * son.jpg, daughter-in-law.jpg and grandson.jpg are gitignored local files.
 * A plain production build leaves them out unless NIVAD_INCLUDE_LOCAL_PORTRAITS=1.
 */
export function buildSeedItems(
  now: number,
  demoPhotos: ReadonlySet<string> = existingDemoPhotoNames(),
  includeLocalPortraits: boolean = __NIVAD_LOCAL_PORTRAITS__.length > 0,
): Item[] {
  return seedSpecs.map((spec) => {
    const item: Item = {
      id: spec.key,
      categoryId: spec.categoryId,
      labelMr: mr[spec.key],
      labelEn: spec.labelEn,
      icon: spec.icon,
      seedClipKey: spec.key,
      defaultOrder: spec.defaultOrder,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    const seedPhotoUrl = seedPhotoUrlFor(spec.photoFile, demoPhotos, includeLocalPortraits);
    if (seedPhotoUrl) item.seedPhotoUrl = seedPhotoUrl;
    return item;
  });
}

export const seedCategoryOrder = categories.map((category) => category.id);
