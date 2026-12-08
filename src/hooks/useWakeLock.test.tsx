import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWakeLock } from './useWakeLock';

let visibility: DocumentVisibilityState = 'visible';

function setVisibility(next: DocumentVisibilityState) {
  visibility = next;
}

function installWakeLock(request: ReturnType<typeof vi.fn>) {
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    value: { request },
  });
}

afterEach(() => {
  visibility = 'visible';
  Reflect.deleteProperty(navigator, 'wakeLock');
  Reflect.deleteProperty(document, 'visibilityState');
  vi.restoreAllMocks();
});

describe('useWakeLock', () => {
  it('requests a screen lock while active and releases it when the run stops', async () => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
    const release = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn().mockResolvedValue({ release });
    installWakeLock(request);

    const hook = renderHook((active: boolean) => useWakeLock(active), { initialProps: true });
    await waitFor(() => expect(request).toHaveBeenCalledWith('screen'));

    hook.rerender(false);
    await waitFor(() => expect(release).toHaveBeenCalledOnce());
  });

  it('releases the lock when the screen unmounts', async () => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
    const release = vi.fn().mockResolvedValue(undefined);
    installWakeLock(vi.fn().mockResolvedValue({ release }));

    const hook = renderHook(() => useWakeLock(true));
    await waitFor(() => expect(release).not.toHaveBeenCalled());
    hook.unmount();
    await waitFor(() => expect(release).toHaveBeenCalledOnce());
  });

  it('asks again when the page becomes visible during an active run', async () => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
    const request = vi.fn().mockResolvedValue({ release: vi.fn().mockResolvedValue(undefined) });
    installWakeLock(request);

    renderHook(() => useWakeLock(true));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));

    setVisibility('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(request).toHaveBeenCalledTimes(1);

    setVisibility('visible');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    expect(request).toHaveBeenLastCalledWith('screen');
  });

  it('does nothing when the browser has no wake lock', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useWakeLock(true))).not.toThrow();
    expect(error).not.toHaveBeenCalled();
  });

  it('stays quiet when the browser refuses the lock', async () => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const refused = new DOMException('denied', 'NotAllowedError');
    installWakeLock(vi.fn().mockRejectedValue(refused));

    expect(() => renderHook(() => useWakeLock(true))).not.toThrow();
    await act(async () => {
      await Promise.resolve();
    });
    expect(error).not.toHaveBeenCalled();
  });
});
