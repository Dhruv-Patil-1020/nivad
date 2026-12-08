import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mr } from '../../domain/strings.mr';
import { db } from '../../storage/db';
import { Communicate } from './Communicate';

vi.mock('../../storage/traces', async () => {
  const actual = await vi.importActual<typeof import('../../storage/traces')>('../../storage/traces');
  return {
    ...actual,
    exportTracesJson: vi.fn(async () => {
      throw new Error('disk');
    }),
  };
});

beforeEach(async () => {
  window.history.replaceState({}, '', '/?testTiming=1&mode=touch&audioDebug=1');
  await db.delete();
  await db.open();
});

describe('Communicate trace export', () => {
  it('shows the Marathi storage error when bedside trace export fails', async () => {
    const user = userEvent.setup();
    render(<Communicate onHome={() => undefined} onAddItem={() => undefined} />);
    const exportButton = await screen.findByRole('button', { name: mr['settings.traces.export'] }, { timeout: 8_000 });
    await user.click(exportButton);
    expect(await screen.findByRole('alert')).toHaveTextContent(mr['err.storage']);
  }, 15_000);
});
