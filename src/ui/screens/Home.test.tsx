import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { unlockAudio } from '../../audio/output/player';
import { db } from '../../storage/db';
import { getSettings } from '../../storage/settings';
import { Home } from './Home';

vi.mock('../../audio/output/player', () => ({
  unlockAudio: vi.fn(),
}));

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('Home', () => {
  it('loads in Marathi by default with the मराठी | English pill and blocks auto-translate', async () => {
    render(<Home onNavigate={() => undefined} />);

    expect(await screen.findByRole('heading', { name: 'निवड' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'मदतीने सगळं विचारा — सुरू करा' })).toBeInTheDocument();
    expect(screen.getByText('संवादासाठी मदत · उपचार नाही')).toBeInTheDocument();
    expect(screen.queryByTestId('voice-lang-cue')).not.toBeInTheDocument();

    const toggle = screen.getByRole('radiogroup', { name: 'भाषा' });
    expect(within(toggle).getByRole('radio', { name: 'मराठी' })).toHaveAttribute('aria-checked', 'true');
    expect(within(toggle).getByRole('radio', { name: 'English' })).toHaveAttribute('aria-checked', 'false');

    const html = readFileSync(path.resolve('index.html'), 'utf8');
    expect(html).toContain('<html lang="mr" translate="no">');
    expect(html).toContain('<meta name="google" content="notranslate" />');
  });

  it('switches to English from the pill, shows Voice: मराठी, and keeps it after remount', async () => {
    const user = userEvent.setup();
    const first = render(<Home onNavigate={() => undefined} />);

    await screen.findByRole('button', { name: 'मदतीने सगळं विचारा — सुरू करा' });
    await user.click(screen.getByRole('radio', { name: 'English' }));

    expect(await screen.findByRole('heading', { name: 'Nivad' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start with Partner' })).toBeInTheDocument();
    expect(screen.getByTestId('voice-lang-cue')).toHaveTextContent('Voice: मराठी');
    await waitFor(async () => expect((await getSettings()).uiLang).toBe('en'));

    first.unmount();
    render(<Home onNavigate={() => undefined} />);
    expect(await screen.findByRole('heading', { name: 'Nivad' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'English' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('voice-lang-cue')).toHaveTextContent('Voice: मराठी');
  });

  it('puts आजच्या गोष्टी in the sixth slot and opens the recorder from the dock', async () => {
    const user = userEvent.setup();
    render(<Home onNavigate={() => undefined} />);

    expect(screen.queryByRole('button', { name: /मला काही सांगायचंय/ })).not.toBeInTheDocument();
    const card = await screen.findByRole('button', { name: /आजच्या गोष्टी/ });
    await waitFor(() => expect(card).toBeEnabled());
    expect(card).toHaveTextContent('आवाजात आजची गोष्ट जोडा');

    await user.click(screen.getByRole('button', { name: '+ आजची गोष्ट' }));
    expect(await screen.findByRole('dialog', { name: 'आजच्या गोष्टी' })).toBeInTheDocument();
  });

  it('unlocks audio in the tap before a category or the start button changes screen', async () => {
    const order: string[] = [];
    vi.mocked(unlockAudio).mockImplementation(() => {
      order.push('unlock');
    });
    const onStartCategory = vi.fn((id: string) => {
      order.push(`open:${id}`);
    });
    const onNavigate = vi.fn((view: string) => {
      order.push(view);
    });
    render(<Home onNavigate={onNavigate} onStartCategory={onStartCategory} />);

    const needs = await screen.findByRole('button', { name: /माझ्या गरजा/ });
    await waitFor(() => expect(needs).toBeEnabled());
    fireEvent.pointerDown(needs);
    expect(order).toEqual(['unlock']);
    expect(onStartCategory).not.toHaveBeenCalled();
    fireEvent.click(needs);
    expect(order).toEqual(['unlock', 'unlock', 'open:needs']);

    order.length = 0;
    const start = screen.getByRole('button', { name: 'मदतीने सगळं विचारा — सुरू करा' });
    await waitFor(() => expect(start).toBeEnabled());
    fireEvent.pointerDown(start);
    expect(order).toEqual(['unlock']);
    expect(onNavigate).not.toHaveBeenCalled();
    fireEvent.click(start);
    expect(order).toEqual(['unlock', 'unlock', 'communicate']);
  });
});
