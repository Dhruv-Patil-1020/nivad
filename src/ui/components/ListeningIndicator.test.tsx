import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ListeningIndicator } from './ListeningIndicator';

describe('ListeningIndicator', () => {
  it('changes the visible text with the state', () => {
    const view = render(<ListeningIndicator name="listening" />);
    expect(screen.getByText('ऐकतोय…')).toBeInTheDocument();
    expect(view.container.querySelector('[data-state="listening"]')).toBeTruthy();

    view.rerender(<ListeningIndicator name="heard" />);
    expect(screen.getByText('ऐकलं')).toBeInTheDocument();

    view.rerender(<ListeningIndicator name="noisy" />);
    expect(screen.getByText('आजूबाजूला आवाज आहे')).toBeInTheDocument();

    view.rerender(<ListeningIndicator name="possible" />);
    expect(screen.getByText('हे?')).toBeInTheDocument();

    view.rerender(<ListeningIndicator name="readback" />);
    expect(screen.getByText('बरोबर?')).toBeInTheDocument();
    expect(screen.queryByText('ऐकतोय…')).not.toBeInTheDocument();
  });
});
