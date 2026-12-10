import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Home } from './Home';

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
});
