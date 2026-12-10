import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mr } from '../../domain/strings.mr';
import type { Settings } from '../../domain/types';
import { db } from '../../storage/db';
import { defaultSettings, updateSettings } from '../../storage/settings';
import { Communicate } from './Communicate';

const vocal = vi.hoisted(() => ({
  onSound: null as null | (() => void),
  onLongSound: null as null | (() => void),
}));

vi.mock('../../audio/output/clipManifest', async () => {
  const actual = await vi.importActual<typeof import('../../audio/output/clipManifest')>(
    '../../audio/output/clipManifest',
  );
  return {
    ...actual,
    clipManifest: { urlFor: () => '/audio/mr/clip.mp3' },
  };
});

vi.mock('../../audio/output/player', async () => {
  const actual = await vi.importActual<typeof import('../../audio/output/player')>('../../audio/output/player');
  const player = {
    unlock() {},
    play: () => Promise.resolve(),
    stop() {},
    on: () => () => undefined,
    startChime() {},
    stopChime() {},
    playTone: () => Promise.resolve(),
  };
  return { ...actual, sharedPlayer: () => player };
});

vi.mock('../../hooks/useVocalSwitch', () => ({
  useVocalSwitch: (options: { onSound: () => void; onLongSound?: () => void }) => {
    vocal.onSound = options.onSound;
    vocal.onLongSound = options.onLongSound ?? null;
    return {
      mic: { arm() {}, disarm() {} },
      meter: null,
      heard: false,
      events: [],
      judge: {
        yamnetStatus: 'ready',
        yamnetTop: [],
        personalScore: null,
        personalThreshold: null,
        enrolled: 0,
        p50: 0,
        p95: 0,
        verdict: null,
      },
      calibrateRoom: async () => undefined,
      readLevel: () => 0,
    };
  },
}));

function legacyRow(): Settings {
  const row: Partial<Settings> = { ...defaultSettings, callBellLongPressOnly: false, seededAt: 1 };
  delete row.callBellVoiceHoldEnabled;
  return row as Settings;
}

beforeEach(async () => {
  vocal.onSound = null;
  vocal.onLongSound = null;
  window.history.replaceState({}, '', '/?testTiming=1&mode=voice');
  await db.delete();
  await db.open();
  await db.settings.put(legacyRow());
});

async function offerCallBell(): Promise<HTMLElement> {
  render(<Communicate onHome={() => undefined} onAddItem={() => undefined} />);
  return screen.findByRole('button', { name: mr['cat.urgent'] }, { timeout: 8_000 });
}

describe('upgraded call bell', () => {
  it('does not ring a voice hold from a legacy long-press-off row, and a short हा still reaches confirm', async () => {
    const user = userEvent.setup();
    await offerCallBell();
    await act(async () => {
      vocal.onLongSound?.();
    });
    expect(screen.queryByRole('heading', { name: mr['ui.callBell'] })).not.toBeInTheDocument();
    expect(document.querySelector('[data-call-bell="active"]')).toBeNull();

    vocal.onSound?.();
    expect(await screen.findByRole('button', { name: mr['confirm.yes'] }, { timeout: 8_000 })).toBeInTheDocument();
    expect(document.querySelector('[data-call-bell="active"]')).toBeNull();
    await user.click(screen.getByRole('button', { name: mr['confirm.yes'] }));
    expect(await screen.findByRole('heading', { name: mr['ui.callBell'] })).toBeInTheDocument();
  }, 15_000);

  it('forwards a voice hold only after the caregiver opts in', async () => {
    await db.settings.put({ ...defaultSettings, callBellLongPressOnly: true, seededAt: 1 });
    await offerCallBell();
    await act(async () => {
      vocal.onLongSound?.();
    });
    expect(document.querySelector('[data-call-bell="active"]')).toBeNull();
    await updateSettings({ callBellVoiceHoldEnabled: true });
    await waitFor(() => {
      vocal.onLongSound?.();
      expect(document.querySelector('[data-call-bell="active"]')).not.toBeNull();
    });
  });
});
