import { describe, expect, it } from 'vitest';
import { categories, somethingElseOption } from './categories';
import { buildSeedItems, seedPhotoUrlFor, seedSpecs } from './seed';

describe('seed inventory', () => {
  it('keeps something-else out of the stored categories', () => {
    expect(categories.map((category) => category.id)).toEqual([
      'urgent',
      'today',
      'heard',
      'body',
      'needs',
      'person',
    ]);
    expect(somethingElseOption.id).toBe('else');
    expect(categories.map((category) => category.resultClipKey)).toEqual([
      'clip.say',
      'clip.want',
      'clip.say',
      'clip.say',
      'clip.want',
      'clip.call',
    ]);
  });

  it('sets a demo photo url only when that file exists', () => {
    expect(seedPhotoUrlFor('stick.jpg', new Set(['stick.jpg']))).toBe('demo/stick.jpg');
    expect(seedPhotoUrlFor('stick.jpg', new Set())).toBeUndefined();
    expect(seedPhotoUrlFor(undefined, new Set(['stick.jpg']))).toBeUndefined();

    const withStick = buildSeedItems(1, new Set(['stick.jpg']));
    expect(withStick).toHaveLength(seedSpecs.length);
    expect(withStick.find((item) => item.id === 'seed.use.stick')?.seedPhotoUrl).toBe('demo/stick.jpg');
    expect(withStick.find((item) => item.id === 'seed.person.son')?.seedPhotoUrl).toBeUndefined();
    expect(withStick.find((item) => item.id === 'seed.use.specs')?.seedPhotoUrl).toBeUndefined();
    expect(withStick.every((item) => item.seedClipKey === item.id)).toBe(true);
  });

  it('omits local family portrait urls unless the build opts in', () => {
    const photos = new Set(['son.jpg', 'daughter-in-law.jpg', 'grandson.jpg', 'doctor.jpg']);
    const blocked = buildSeedItems(1, photos, false);
    expect(blocked.find((item) => item.id === 'seed.person.son')?.seedPhotoUrl).toBeUndefined();
    expect(blocked.find((item) => item.id === 'seed.person.daughter-in-law')?.seedPhotoUrl).toBeUndefined();
    expect(blocked.find((item) => item.id === 'seed.person.grandson')?.seedPhotoUrl).toBeUndefined();
    expect(blocked.find((item) => item.id === 'seed.person.doctor')?.seedPhotoUrl).toBe('demo/doctor.jpg');
    expect(seedPhotoUrlFor('son.jpg', photos, false)).toBeUndefined();

    const allowed = buildSeedItems(1, photos, true);
    expect(allowed.find((item) => item.id === 'seed.person.son')?.seedPhotoUrl).toBe('demo/son.jpg');
    expect(allowed.find((item) => item.id === 'seed.person.daughter-in-law')?.seedPhotoUrl).toBe('demo/daughter-in-law.jpg');
    expect(allowed.find((item) => item.id === 'seed.person.grandson')?.seedPhotoUrl).toBe('demo/grandson.jpg');
  });

  it('builds every seed item without reading a clip file', () => {
    const items = buildSeedItems(5);
    expect(items).toHaveLength(19);
    expect(items.find((item) => item.labelMr === 'काठी')?.icon).toBe('Package');
    expect(items.find((item) => item.labelMr === 'मुलगा')?.labelEn).toBe('son');
    expect(items.filter((item) => item.categoryId === 'body')).toHaveLength(6);
    expect(items.filter((item) => item.categoryId === 'needs')).toHaveLength(9);
  });
});
