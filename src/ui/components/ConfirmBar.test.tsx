import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mr } from '../../domain/strings.mr';
import { ConfirmBar } from './ConfirmBar';

describe('ConfirmBar', () => {
  it('names Yes — Correct in EN mode and हो / नाही in मराठी mode', () => {
    const enView = render(
      <ConfirmBar
        uiLang="en"
        onYes={() => undefined}
        onNo={() => undefined}
        onUnsure={() => undefined}
        onBack={() => undefined}
      />,
    );
    expect(screen.getByRole('button', { name: 'Yes — Correct' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'No — Ask again' })).toBeInTheDocument();
    enView.unmount();

    render(
      <ConfirmBar
        uiLang="mr"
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
