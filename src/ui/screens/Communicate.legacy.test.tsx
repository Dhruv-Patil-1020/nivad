import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mr } from '../../domain/strings.mr';
import type { Settings } from '../../domain/types';
import { db } from '../../storage/db';
import { defaultSettings, updateSettings } from '../../storage/settings';
import { Communicate } from './Communicate';

const vocal = vi.hoisted(() => ({
  onSustained: null as null | (() => void),
  enabled: false,
  disarm: vi.fn(),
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
  useVocalSwitch: (options: { enabled: boolean; onSustained: () => void; onSound: () => void; onLongSound?: () => void }) => {
    vocal.enabled = options.enabled;
    vocal.onSustained = options.onSustained;
    vocal.onSound = options.onSound;
    vocal.onLongSound = options.onLongSound ?? null;
    return {
      mic: { arm() {}, disarm: vocal.disarm },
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

describe('upgraded call bell', () => {
  it('does not ring a voice hold when तातडीचं is not in the scan', async () => {
    render(<Communicate onHome={() => undefined} onAddItem={() => undefined} />);
    expect(await screen.findByRole('button', { name: mr['domain.people'] }, { timeout: 8_000 })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: mr['cat.urgent'] })).not.toBeInTheDocument();
    await act(async () => {
      vocal.onLongSound?.();
    });
    expect(document.querySelector('[data-call-bell="active"]')).toBeNull();
    await updateSettings({ callBellVoiceHoldEnabled: true });
    await act(async () => {
      vocal.onLongSound?.();
    });
    expect(document.querySelector('[data-call-bell="active"]')).toBeNull();
    expect(screen.queryByRole('heading', { name: mr['ui.callBell'] })).not.toBeInTheDocument();
  }, 15_000);
});

it('one noisy-room tap disables capture, disarms the mic and keeps the offered option in Partner mode', async () => {
  render(<Communicate initialCategoryId="person" onHome={() => undefined} onAddItem={() => undefined} />);
  await screen.findByRole('button', { name: mr['seed.home.talk-son'] });
  await act(async () => { vocal.onSustained?.(); });
  expect(vocal.enabled).toBe(true);
  vocal.disarm.mockClear();
  const button = await screen.findByRole('button', { name: mr['mode.partner'] });
  await act(async () => button.click());
  expect(vocal.disarm).toHaveBeenCalled();
  expect(vocal.enabled).toBe(false);
  expect(screen.getByRole('heading', { name: mr['seed.home.talk-son'] })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'ही निवड आहे' })).toBeInTheDocument();
});
