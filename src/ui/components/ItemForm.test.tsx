import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ItemForm } from './ItemForm';

describe('ItemForm', () => {
  it('shows a Marathi error when the label is empty', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ItemForm uiLang="mr" onSubmit={onSubmit} onCancel={() => undefined} />);

    await user.click(screen.getByRole('button', { name: 'जतन करा' }));

    expect(await screen.findByText('नाव लिहा.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('selects a category', async () => {
    const user = userEvent.setup();
    render(<ItemForm uiLang="mr" onSubmit={vi.fn()} onCancel={() => undefined} />);

    const needs = screen.getByRole('radio', { name: 'माझ्या गरजा' });
    const body = screen.getByRole('radio', { name: 'मला कसं वाटतंय' });
    expect(needs).toBeChecked();

    await user.click(body);

    expect(body).toBeChecked();
    expect(needs).not.toBeChecked();
  });
});
