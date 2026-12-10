import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mr } from '../../domain/strings.mr';
import { ConfirmBar } from './ConfirmBar';

describe('ConfirmBar', () => {
  it('names हो and नाही', () => {
    render(
      <ConfirmBar
        onYes={() => undefined}
        onNo={() => undefined}
        onUnsure={() => undefined}
        onBack={() => undefined}
      />,
    );
    expect(screen.getByRole('button', { name: mr['confirm.unsure'] })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'मागे जा' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr['confirm.no'] })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: mr['confirm.yes'] })).toBeInTheDocument();
  });
});
