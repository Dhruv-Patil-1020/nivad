import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ItemForm } from './ItemForm';

describe('ItemForm', () => {
  it('shows a Marathi error when the label is empty', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ItemForm onSubmit={onSubmit} onCancel={() => undefined} />);

    await user.click(screen.getByRole('button', { name: 'जतन करा' }));

    expect(await screen.findByText('नाव लिहा.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('selects a category', async () => {
    const user = userEvent.setup();
    render(<ItemForm onSubmit={vi.fn()} onCancel={() => undefined} />);

    const use = screen.getByRole('radio', { name: 'वापरायची वस्तू' });
    const food = screen.getByRole('radio', { name: 'खाणं-पिणं' });
    expect(use).toBeChecked();

    await user.click(food);

    expect(food).toBeChecked();
    expect(use).not.toBeChecked();
  });
});
