import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { unlockAudio } from '../../audio/output/player';
import { Home } from './Home';

vi.mock('../../audio/output/player', () => ({
  unlockAudio: vi.fn(),
}));

describe('Home', () => {
  it('shows the wordmark, the start button, and the disclaimer', () => {
    render(<Home onNavigate={() => undefined} />);

    expect(screen.getByRole('heading', { name: 'निवड' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'मदतीने सगळं विचारा — सुरू करा' })).toBeInTheDocument();
    expect(screen.getByText('संवादासाठी मदत · उपचार नाही')).toBeInTheDocument();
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
