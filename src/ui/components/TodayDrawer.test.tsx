import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
  await user.click(await screen.findByRole('button', { name: '२ सेकंद पाणी' }));
  await waitFor(() => expect(recorder.start).toHaveBeenCalled());
  return user;
}

const closeSpy = vi.fn();
const reacquireSpy = vi.fn();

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
