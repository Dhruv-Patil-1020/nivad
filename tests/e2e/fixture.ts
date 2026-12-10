import { test as base, expect, type Page } from '@playwright/test';

export type BrowserFault = {
  kind: 'console' | 'pageerror';
  /** Console message text, or the pageerror message. Never includes location.url. */
  text: string;
  /** Console source URL from location.url. Omitted for pageerror. */
  url?: string;
};

/** Chromium's network-panel line for an injected asset failure. Nothing else matches. */
const INJECTED_RESOURCE_FAILURE =
  /^Failed to load resource: the server responded with a status of (500|404|503)(?: \([^)\n]*\))?$/;

function reported(fault: BrowserFault): string {
  if (fault.kind === 'pageerror' || !fault.url) return fault.text;
  return `${fault.text}\n${fault.url}`;
}

function originOf(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/** Path prefix only. The needle is never applied to the message text. */
function injectedModelPath(url: string, allow: readonly string[], pageOrigin: string): boolean {
  const parsed = originOf(url);
  if (!parsed || parsed !== pageOrigin) return false;
  let path = '';
  try {
    path = new URL(url).pathname;
  } catch {
    return false;
  }
  return allow.some((needle) => {
    if (needle.length === 0) return false;
    const prefix = needle.startsWith('/') ? needle : `/${needle}`;
    const folder = prefix.endsWith('/') ? prefix : `${prefix}/`;
    return path === prefix || path.startsWith(folder);
  });
}

/**
 * Allow only the browser's own resource-load line when location.url is a
 * same-origin `/models/yamnet/` URL. Message text and location.url are checked
 * apart. An uncaught pageerror is never ignored.
 */
export function unexpectedBrowserFaults(
  faults: readonly BrowserFault[],
  allow: readonly string[],
  pageOrigin: string,
): string[] {
  const unexpected: string[] = [];
  for (const fault of faults) {
    if (fault.kind === 'pageerror') {
      unexpected.push(reported(fault));
      continue;
    }
    const message = fault.text;
    const url = fault.url ?? '';
    const status = INJECTED_RESOURCE_FAILURE.exec(message)?.[1];
    if (status && injectedModelPath(url, allow, pageOrigin)) {
      const path = (() => {
        try {
          return new URL(url).pathname;
        } catch {
          return '';
        }
      })();
      const injectedAudio = (status === '404' || status === '503') && path.includes('/audio/mr/') && allow.includes('audio/mr');
      if (status === '500' || injectedAudio) continue;
    }
    unexpected.push(reported(fault));
  }
  return unexpected;
}

function pageOrigin(page: Page): string {
  return originOf(page.url()) ?? '';
}

/**
 * Every browser spec fails when the page logs a console error or throws.
 * Listeners attach before the test body, including `page.goto`.
 */
export const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    const allow = (testInfo.project.metadata?.consoleErrorAllow as string[] | undefined) ?? [];
    const faults: BrowserFault[] = [];
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      faults.push({ kind: 'console', text: message.text(), url: message.location().url ?? '' });
    });
    page.on('pageerror', (error) => {
      faults.push({ kind: 'pageerror', text: error.message });
    });
    await use(page);
    const unexpected = unexpectedBrowserFaults(faults, allow, pageOrigin(page));
    expect(unexpected, unexpected.join('\n')).toEqual([]);
  },
});

export { expect };
