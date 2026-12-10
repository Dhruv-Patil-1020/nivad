import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Home } from './Home';

describe('Home', () => {
  it('shows the wordmark, the start button, and the disclaimer', () => {
    render(<Home onNavigate={() => undefined} />);

    expect(screen.getByRole('heading', { name: 'निवड' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'मदतीने सगळं विचारा — सुरू करा' })).toBeInTheDocument();
    expect(screen.getByText('संवादासाठी मदत · उपचार नाही')).toBeInTheDocument();
  });
});
