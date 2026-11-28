import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App navigation', () => {
  it.each(['वस्तू', 'इतिहास', 'सेटिंग्ज', 'थेट विचारा'])(
    'opens %s on an empty screen',
    async (name) => {
      const user = userEvent.setup();
      render(<App />);

      await user.click(screen.getByRole('button', { name }));

      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'मागे' })).toBeInTheDocument();
      expect(screen.getByText('संवादासाठी मदत · उपचार नाही')).toBeInTheDocument();
    },
  );

  it('opens communicate from the start button and can return home', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'काय हवंय? — सुरू करा' }));
    expect(screen.getByRole('heading', { level: 2, name: 'काय हवंय?' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'मागे' }));
    expect(screen.getByRole('button', { name: 'काय हवंय? — सुरू करा' })).toBeInTheDocument();
  });
});
