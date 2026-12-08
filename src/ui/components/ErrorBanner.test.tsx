import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ErrorBanner } from './ErrorBanner';

describe('ErrorBanner', () => {
  it('exposes a Marathi alert with what happened and the next step', () => {
    render(
      <ErrorBanner message="मायक्रोफोन वापरायची परवानगी नाही. स्पर्शाने निवडा." nextStep="स्पर्श वापरा" />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('मायक्रोफोन वापरायची परवानगी नाही. स्पर्शाने निवडा.');
    expect(alert).toHaveTextContent('स्पर्श वापरा');
    expect(alert.querySelector('[lang="en"]')).toBeNull();
  });
});
