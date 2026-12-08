import { describe, expect, it } from 'vitest';
import { unexpectedBrowserFaults } from '../../tests/e2e/fixture';

const ORIGIN = 'http://localhost:4173';
const MODEL = `${ORIGIN}/models/yamnet/yamnet.tflite`;
const RESOURCE_500 = 'Failed to load resource: the server responded with a status of 500 ()';

describe('browser error allowlist', () => {
  it('allows only an injected same-origin /models/yamnet/ resource-load failure', () => {
    const allowed = unexpectedBrowserFaults(
      [{ kind: 'console', text: RESOURCE_500, url: MODEL }],
      ['models/yamnet'],
      ORIGIN,
    );
    expect(allowed).toEqual([]);
  });

  it('does not match a needle across concatenated message and location text', () => {
    const text = 'Failed to load resource: 500 http://localhost:4173/models/yamnet/yamnet.tflite';
    const faults = unexpectedBrowserFaults([{ kind: 'console', text }], ['models/yamnet'], ORIGIN);
    expect(faults).toEqual([text]);
  });

  it('never allowlists an uncaught pageerror, even when it names the model', () => {
    const faults = unexpectedBrowserFaults(
      [{ kind: 'pageerror', text: 'boom while fetching /models/yamnet/yamnet.tflite', url: MODEL }],
      ['models/yamnet'],
      ORIGIN,
    );
    expect(faults).toEqual(['boom while fetching /models/yamnet/yamnet.tflite']);
  });

  it('does not allow an unrelated console error that merely shares the needle text', () => {
    const faults = unexpectedBrowserFaults(
      [{ kind: 'console', text: 'models/yamnet mentioned in an application exception' }],
      ['models/yamnet'],
      ORIGIN,
    );
    expect(faults).toEqual(['models/yamnet mentioned in an application exception']);
  });

  it('does not suppress an application console error that mentions the model on a same-origin location', () => {
    const text = 'Storage write failed while updating /models/yamnet/yamnet.tflite';
    const url = `${ORIGIN}/`;
    const faults = unexpectedBrowserFaults([{ kind: 'console', text, url }], ['models/yamnet'], ORIGIN);
    expect(faults).not.toEqual([]);
    expect(faults.join('\n')).toContain(text);
    expect(faults.join('\n')).toContain(url);
  });

  it('does not suppress an unrelated external 404 whose location mentions the model path', () => {
    const text = 'Failed to load resource: the server responded with a status of 404 ()';
    const url = 'https://example.test/models/yamnet/unrelated.js';
    const faults = unexpectedBrowserFaults([{ kind: 'console', text, url }], ['models/yamnet'], ORIGIN);
    expect(faults).not.toEqual([]);
    expect(faults.join('\n')).toContain(text);
    expect(faults.join('\n')).toContain(url);
  });
});