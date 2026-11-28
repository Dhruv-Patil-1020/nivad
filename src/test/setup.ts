import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

// Vitest globals are off, so Testing Library does not register its afterEach.
afterEach(() => {
  cleanup();
});
