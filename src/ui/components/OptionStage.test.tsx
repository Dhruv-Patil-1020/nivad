import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Option } from '../../domain/flow/events';
import { OptionStage } from './OptionStage';

const stick: Option = {
  kind: 'item',
  id: 'stick',
  labelMr: 'काठी',
  clip: { seedClipKey: 'seed.use.stick' },
  photo: { kind: 'url', url: 'demo/stick.jpg' },
  icon: 'Package',
};

describe('OptionStage', () => {
  it('renders the photo with the Marathi label as its alt', () => {
    render(<OptionStage option={stick} frame="speaking" showPhoto />);
    const photo = screen.getByRole('img', { name: 'काठी' });
    expect(photo).toHaveAttribute('src', expect.stringContaining('demo/stick.jpg'));
    expect(photo).toHaveClass('stage-photo-img');
  });
});
