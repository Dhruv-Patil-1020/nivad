import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ConfirmBar } from './ConfirmBar';

describe('ConfirmBar', () => {
  it('names हो and नाही', () => {
    render(<ConfirmBar onYes={() => undefined} onNo={() => undefined} />);
    expect(screen.getByRole('button', { name: 'नाही' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'हो' })).toBeInTheDocument();
  });
});
