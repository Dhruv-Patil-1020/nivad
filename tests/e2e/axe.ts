import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export async function expectNoSeriousAxe(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  );
  const detail = blocking
    .map((violation) => {
      const nodes = violation.nodes.map((node) => node.target.join(' ')).join(' | ');
      return `${violation.impact} ${violation.id}: ${violation.help} [${nodes}]`;
    })
    .join('\n');
  expect(blocking, detail).toEqual([]);
}

/** Fails on any violation of the named rules, whatever its impact. */
export async function expectNoAxeRules(page: Page, rules: string[]): Promise<void> {
  const results = await new AxeBuilder({ page }).withRules(rules).analyze();
  const detail = results.violations
    .map((violation) => `${violation.impact} ${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(' | ')}`)
    .join('\n');
  expect(results.violations, detail).toEqual([]);
}
