import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ErrorBanner } from './ErrorBanner';

describe('ErrorBanner', () => {
  it('exposes an alert with what happened, the next step, and an English helper', () => {
    render(
      <ErrorBanner
        message="मायक्रोफोन वापरायची परवानगी नाही. स्पर्शाने निवडा."
        nextStep="स्पर्श वापरा"
        english="Microphone blocked. Use touch, or allow the mic in browser settings."
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('मायक्रोफोन वापरायची परवानगी नाही. स्पर्शाने निवडा.');
    expect(alert).toHaveTextContent('स्पर्श वापरा');
    expect(alert.querySelector('[lang="en"]')).toHaveTextContent(
      'Microphone blocked. Use touch, or allow the mic in browser settings.',
    );
  });
});
