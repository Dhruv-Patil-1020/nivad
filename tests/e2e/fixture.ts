import { test as base, expect } from '@playwright/test';

/**
 * Every browser spec fails when the page logs a console error or throws.
 * Listeners attach before the test body, including `page.goto`.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => {
      errors.push(error.message);
    });
    await use(page);
    expect(errors, errors.join('\n')).toEqual([]);
  },
});

export { expect };
