import { render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { claimExclusive, currentMicOwner, releaseClaim } from '../../audio/input/micOwner';
import { mr } from '../../domain/strings.mr';
import { db } from '../../storage/db';
import { addTodayCard, listTodayCards } from '../../storage/today';
import { TodayDrawer, type DrawerRecorder } from './TodayDrawer';

function deferredRecorder(): { recorder: DrawerRecorder; finish: () => void } {
  let resolveStop: (value: { blob: Blob; mime: string; durationMs: number }) => void = () => undefined;
  const pending = new Promise<{ blob: Blob; mime: string; durationMs: number }>((resolve) => {
    resolveStop = resolve;
  });
  const clip = { blob: new Blob(['voice']), mime: 'audio/webm', durationMs: 200 };
  const recorder: DrawerRecorder = {
    start: vi.fn(async () => {
      claimExclusive('recorder');
    }),
    stop: vi.fn(() =>
      pending.then((value) => {
        releaseClaim('recorder');
        return value;
      }),
    ),
    cancel: vi.fn(() =>
      pending.then(() => {
        releaseClaim('recorder');
      }),
    ),
    whenStopped: () => pending,
  };
  return {
    recorder,
    finish() {
      resolveStop(clip);
    },
  };
}

function Host({
  recorder,
  onClose,
  onReacquire,
}: {
  recorder: DrawerRecorder;
  onClose: () => void;
  onReacquire: (status: 'ok' | 'conflict') => void;
}) {
  return (
    <TodayDrawer
      open
      recorder={recorder}
      onClose={() => {
        onClose();
        onReacquire(currentMicOwner() === null ? 'ok' : 'conflict');
      }}
    />
  );
}

beforeEach(async () => {
  if (currentMicOwner() === 'recorder') releaseClaim('recorder');
  await db.delete();
  await db.open();
  await addTodayCard('today', 'पाणी');
});

async function startRecording(recorder: DrawerRecorder) {
  const user = userEvent.setup();
  render(
    <Host
      recorder={recorder}
      onClose={closeSpy}
      onReacquire={reacquireSpy}
    />,
  );
  await user.click(await screen.findByRole('button', { name: 'रेकॉर्ड करा पाणी' }));
  await waitFor(() => expect(recorder.start).toHaveBeenCalled());
  return user;
}

const closeSpy = vi.fn();
const reacquireSpy = vi.fn();

describe('TodayDrawer privacy', () => {
  it('says the voice stays on this phone and does not name Wispr', async () => {
    const { recorder } = deferredRecorder();
    render(<TodayDrawer open onClose={() => undefined} recorder={recorder} />);
    expect(await screen.findByText(mr['today.privacy'])).toBeVisible();
    expect(mr['today.privacy']).toBe('तुमचा आवाज फक्त या फोनवरच जतन होतो.');
    expect(mr['today.privacy']).not.toContain('Wispr');
    expect(screen.queryByText(/Wispr/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr['today.record'] })).toBeVisible();
    expect(screen.queryByRole('tab', { name: mr['heard.tab'] })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: mr['today.tab'] })).not.toBeInTheDocument();
  });
});

describe('TodayDrawer close waits for the recorder', () => {
  beforeEach(() => {
    closeSpy.mockClear();
    reacquireSpy.mockClear();
  });

  it('Cancel does not reacquire the scan mic until stop() releases it', async () => {
    const { recorder, finish } = deferredRecorder();
    const user = await startRecording(recorder);
    await user.click(screen.getByRole('button', { name: mr['editor.cancel'] }));
    await user.click(screen.getByRole('button', { name: mr['editor.cancel'] }));

    expect(closeSpy).not.toHaveBeenCalled();
    expect(reacquireSpy).not.toHaveBeenCalled();
    expect(currentMicOwner()).toBe('recorder');

    finish();
    await waitFor(() => expect(closeSpy).toHaveBeenCalledTimes(1));
    expect(reacquireSpy).toHaveBeenCalledTimes(1);
    expect(reacquireSpy).toHaveBeenCalledWith('ok');
    expect(currentMicOwner()).toBeNull();
    expect((await listTodayCards('today'))[0]?.recording).toBeUndefined();
  });

  it('Escape does not reacquire the scan mic until stop() releases it', async () => {
    const { recorder, finish } = deferredRecorder();
    await startRecording(recorder);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(closeSpy).not.toHaveBeenCalled();
    expect(reacquireSpy).not.toHaveBeenCalled();
    expect(currentMicOwner()).toBe('recorder');

    finish();
    await waitFor(() => expect(closeSpy).toHaveBeenCalledTimes(1));
    expect(reacquireSpy).toHaveBeenCalledWith('ok');
    expect(currentMicOwner()).toBeNull();
  });
});

describe('TodayDrawer waits for getUserMedia before close', () => {
  const originalDevices = navigator.mediaDevices;
  const originalRecorder = globalThis.MediaRecorder;

  beforeEach(() => {
    closeSpy.mockClear();
    reacquireSpy.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: originalDevices });
    globalThis.MediaRecorder = originalRecorder;
    if (currentMicOwner() === 'recorder') releaseClaim('recorder');
  });

  function pendingMicrophone() {
    let resolveGum: (stream: MediaStream) => void = () => undefined;
    const gum = new Promise<MediaStream>((resolve) => {
      resolveGum = resolve;
    });
    const trackStop = vi.fn();
    let constructed = 0;
    const started = vi.fn();
    class FakeRecorder {
      state: 'inactive' | 'recording' = 'inactive';
      mimeType = '';
      onstop: (() => void) | null = null;
      constructor() {
        constructed += 1;
      }
      start() {
        started();
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        this.onstop?.();
      }
    }
    vi.stubGlobal('MediaRecorder', Object.assign(FakeRecorder, { isTypeSupported: () => true }));
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: () => gum },
    });
    function Host() {
      const [open, setOpen] = useState(true);
      if (!open) return null;
      return (
        <TodayDrawer
          open
          onClose={() => {
            closeSpy();
            reacquireSpy(currentMicOwner() === null ? 'ok' : 'conflict');
            setOpen(false);
          }}
        />
      );
    }
    return { resolveGum, trackStop, constructed: () => constructed, started, Host };
  }

  it('Cancel waits until the pending getUserMedia is stopped', async () => {
    const mic = pendingMicrophone();
    const user = userEvent.setup();
    render(<mic.Host />);
    await user.click(await screen.findByRole('button', { name: 'रेकॉर्ड करा पाणी' }));
    await waitFor(() => expect(currentMicOwner()).toBe('recorder'));
    await user.click(screen.getByRole('button', { name: mr['editor.cancel'] }));
    await Promise.resolve();
    expect(closeSpy).not.toHaveBeenCalled();
    expect(reacquireSpy).not.toHaveBeenCalled();

    mic.resolveGum({ getTracks: () => [{ stop: mic.trackStop }] } as unknown as MediaStream);
    await waitFor(() => expect(closeSpy).toHaveBeenCalledTimes(1));
    expect(mic.trackStop).toHaveBeenCalled();
    expect(mic.constructed()).toBe(0);
    expect(mic.started).not.toHaveBeenCalled();
    expect(currentMicOwner()).toBeNull();
    expect(reacquireSpy).toHaveBeenCalledWith('ok');
    expect(screen.queryByRole('dialog', { name: mr['today.drawer'] })).not.toBeInTheDocument();
  });

  it('Escape waits until the pending getUserMedia is stopped', async () => {
    const mic = pendingMicrophone();
    const user = userEvent.setup();
    render(<mic.Host />);
    await user.click(await screen.findByRole('button', { name: 'रेकॉर्ड करा पाणी' }));
    await waitFor(() => expect(currentMicOwner()).toBe('recorder'));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await Promise.resolve();
    expect(closeSpy).not.toHaveBeenCalled();
    expect(reacquireSpy).not.toHaveBeenCalled();

    mic.resolveGum({ getTracks: () => [{ stop: mic.trackStop }] } as unknown as MediaStream);
    await waitFor(() => expect(closeSpy).toHaveBeenCalledTimes(1));
    expect(mic.trackStop).toHaveBeenCalled();
    expect(mic.constructed()).toBe(0);
    expect(mic.started).not.toHaveBeenCalled();
    expect(currentMicOwner()).toBeNull();
    expect(reacquireSpy).toHaveBeenCalledWith('ok');
  });
});

describe('TodayDrawer local-only recording and Marathi error mapping', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('never invokes SpeechRecognition or webkitSpeechRecognition when online', async () => {
    const speechCtor = vi.fn();
    vi.stubGlobal('SpeechRecognition', speechCtor);
    vi.stubGlobal('webkitSpeechRecognition', speechCtor);
    const { recorder, finish } = deferredRecorder();
    const user = userEvent.setup();
    render(<TodayDrawer open onClose={() => undefined} recorder={recorder} />);
    await user.click(await screen.findByRole('button', { name: mr['today.record'] }));
    await waitFor(() => expect(recorder.start).toHaveBeenCalledWith(30_000));
    finish();
    const saveButton = await screen.findByRole('button', { name: mr['record.save'] });
    expect(speechCtor).not.toHaveBeenCalled();
    await user.click(saveButton);
    expect(await screen.findByRole('button', { name: /ऐका आजची गोष्ट/ })).toBeVisible();
    expect(speechCtor).not.toHaveBeenCalled();
  });

  it('maps an unexpected Error("boom") to Marathi UI text without leaking English', async () => {
    const failingRecorder: DrawerRecorder = {
      start: vi.fn(async () => {
        throw new Error('boom');
      }),
      stop: vi.fn(async () => undefined),
      cancel: vi.fn(async () => undefined),
      whenStopped: vi.fn(async () => ({ blob: new Blob(), mime: '', durationMs: 0 })),
    };
    const user = userEvent.setup();
    render(<TodayDrawer open onClose={() => undefined} recorder={failingRecorder} />);

    await user.click(await screen.findByRole('button', { name: mr['today.record'] }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(mr['err.mic-busy']);
    expect(alert.textContent).not.toContain('boom');

    await user.click(screen.getByRole('button', { name: 'रेकॉर्ड करा पाणी' }));
    const cardAlert = await screen.findByRole('alert');
    expect(cardAlert).toHaveTextContent(mr['err.mic-busy']);
    expect(cardAlert.textContent).not.toContain('boom');
  });
});
