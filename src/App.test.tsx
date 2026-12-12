import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './storage/db';
import { App } from './App';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('App navigation', () => {
  it('opens history', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'इतिहास' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'आजच्या निवडी' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'मागे' })).toBeInTheDocument();
  });

  it('opens a searchable direct guess list', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'थेट विचारा' }));

    expect(await screen.findByRole('button', { name: 'काठी' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'शोधा' })).toBeInTheDocument();
  });

  it('opens the inventory', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'पर्याय' }));

    expect(await screen.findByRole('button', { name: '+ नवीन वस्तू' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 2, name: 'माझ्या गरजा' })).toBeInTheDocument();
  });

  it('opens settings with the demo reset', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'सेटिंग्ज' }));

    expect(screen.getByRole('heading', { level: 2, name: 'सेटिंग्ज' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'डेमो डेटा पुन्हा भरा' })).toBeInTheDocument();
  });

  it('opens the lab collector from #/lab', async () => {
    window.location.hash = '#/lab';
    try {
      render(<App />);
      expect(await screen.findByText(/Live detection runs on the phone/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /मुख्य आवाज हा/ })).toBeInTheDocument();
    } finally {
      window.location.hash = '';
    }
  });

  it('returns home when the lab hash is cleared', async () => {
    window.location.hash = '#/lab';
    try {
      render(<App />);
      expect(await screen.findByText(/Live detection runs on the phone/)).toBeInTheDocument();
      window.location.hash = '';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      expect(await screen.findByRole('button', { name: 'मदतीने सगळं विचारा — सुरू करा' })).toBeInTheDocument();
      expect(screen.queryByText(/Live detection runs on the phone/)).not.toBeInTheDocument();
    } finally {
      window.location.hash = '';
    }
  });

  it('opens communicate from the start button and थांबा returns home', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }),
      },
    });
    const user = userEvent.setup();
    render(<App />);

    const start = await screen.findByRole('button', { name: 'मदतीने सगळं विचारा — सुरू करा' });
    await waitFor(() => expect(start).toBeEnabled());
    await user.click(start);
    expect(await screen.findByRole('heading', { level: 1, name: 'काय हवंय?' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'थांबा' }));
    expect(await screen.findByRole('button', { name: 'मदतीने सगळं विचारा — सुरू करा' })).toBeInTheDocument();
  });
});
