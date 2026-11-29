import { expect, test } from '@playwright/test';

const seedClips = [
  'item_stick.mp3',
  'item_specs.mp3',
  'item_remote.mp3',
  'item_phone.mp3',
  'item_radio.mp3',
  'item_water.mp3',
  'item_tea.mp3',
  'item_meal.mp3',
  'item_fruit.mp3',
  'item_hurts.mp3',
  'item_turn.mp3',
  'item_bathroom.mp3',
  'item_cold.mp3',
  'item_hot.mp3',
  'item_sleep.mp3',
  'item_son.mp3',
  'item_daughter_in_law.mp3',
  'item_grandson.mp3',
  'item_doctor.mp3',
];

test('seed item clips are served from /audio/mr', async ({ page }) => {
  for (const file of seedClips) {
    const response = await page.request.get(`/audio/mr/${file}`);
    expect(response.status(), file).toBe(200);
    expect(response.headers()['content-type'] ?? '', file).toMatch(/audio\/mpeg|audio\/mp3/);
    const body = await response.body();
    expect(body.length, file).toBeGreaterThan(500);
  }
});
