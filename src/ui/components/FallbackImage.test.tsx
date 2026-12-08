import { fireEvent, render } from '@testing-library/react';
import { User } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { FallbackImage } from './FallbackImage';

const userIcon = (
  <User aria-hidden="true" absoluteStrokeWidth size={32} strokeWidth={1.75} className="text-primary" />
);

describe('FallbackImage', () => {
  it('drops a broken stored demo/son.jpg, shows the User icon, and retries when src changes', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const view = render(
      <FallbackImage src="/demo/son.jpg" alt="" className="content-photo" fallback={userIcon} />,
    );

    const img = view.container.querySelector('img');
    expect(img).toHaveAttribute('src', '/demo/son.jpg');
    expect(view.container.querySelector('.lucide-user')).toBeNull();

    fireEvent.error(img!);

    expect(view.container.querySelector('img')).toBeNull();
    expect(view.container.querySelector('.lucide-user')).not.toBeNull();
    expect(errors).not.toHaveBeenCalled();

    view.rerender(
      <FallbackImage src="/demo/stick.jpg" alt="" className="content-photo" fallback={userIcon} />,
    );

    expect(view.container.querySelector('img')).toHaveAttribute('src', '/demo/stick.jpg');
    expect(view.container.querySelector('.lucide-user')).toBeNull();
    expect(errors).not.toHaveBeenCalled();
  });
});
