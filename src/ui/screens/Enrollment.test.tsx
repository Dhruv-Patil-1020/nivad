import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { currentMicOwner } from '../../audio/input/micOwner';
import { db } from '../../storage/db';
import { appendEnrollmentTake } from '../../storage/enrollment';
import { getSettings, updateSettings } from '../../storage/settings';

vi.mock('../../audio/input/micStream', async () => {
  const actual = await vi.importActual<typeof import('../../audio/input/micStream')>('../../audio/input/micStream');
  return {
    ...actual,
    acquireMic: vi.fn(),
    releaseStream: vi.fn(),
  };
});

vi.mock('../../audio/input/pcmCapture', () => ({
  PcmCapture: {
    start: vi.fn(async () => ({
      stop: async () => new Float32Array(),
      ring: () => new Float32Array(15600),
    })),
  },
  extractPeakCenteredSlice: (samples: Float32Array) => samples,
  SLICE_SAMPLES: 15600,
}));

import { acquireMic, releaseStream } from '../../audio/input/micStream';
import { Enrollment } from './Enrollment';

beforeEach(async () => {
  await db.delete();
  await db.open();
  vi.mocked(acquireMic).mockReset();
  vi.mocked(releaseStream).mockClear();
});

describe('Enrollment', () => {
  it('releases the mic owner when unmounted while getUserMedia is pending', async () => {
    let resolveMic: (stream: MediaStream) => void = () => undefined;
    vi.mocked(acquireMic).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveMic = resolve;
        }),
    );
    const user = userEvent.setup();
    const view = render(<Enrollment onDone={() => undefined} onTapMode={() => undefined} />);
    await user.click(await screen.findByRole('button', { name: 'नोंद सुरू करा' }));
    expect(currentMicOwner()).toBe('switch');
    view.unmount();
    expect(currentMicOwner()).toBeNull();
    const stream = { getTracks: () => [{ stop() {} }] } as unknown as MediaStream;
    resolveMic(stream);
    await waitFor(() => expect(releaseStream).toHaveBeenCalledWith(stream));
  });

  it('leaves the response mode alone when escaping to tap mode', async () => {
    await updateSettings({ responseMode: 'touch' });
    const onTapMode = vi.fn();
    const user = userEvent.setup();
    render(<Enrollment onDone={() => undefined} onTapMode={onTapMode} />);
    await user.click(await screen.findByRole('button', { name: 'स्पर्शाने निवड' }));
    expect(onTapMode).toHaveBeenCalledOnce();
    expect((await getSettings()).responseMode).toBe('touch');
  });

  it('offers another five takes and can drop the last one', async () => {
    for (let i = 0; i < 5; i += 1) {
      await appendEnrollmentTake({ embedding: [1, 0], peakDb: -12, at: i });
    }
    const user = userEvent.setup();
    render(<Enrollment onDone={() => undefined} onTapMode={() => undefined} />);
    expect(await screen.findByText('5/20')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'अजून ५ जोडा' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'शेवटचा हा काढा' }));
    expect(await screen.findByText('4/20')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'अजून ५ जोडा' })).not.toBeInTheDocument();
  });
});
