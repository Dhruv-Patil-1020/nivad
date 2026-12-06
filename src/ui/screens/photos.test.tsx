import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { initialState, reduce } from '../../domain/flow/machine';
import { buildFlowContext } from '../../domain/flow/options';
import type { Item } from '../../domain/types';
import { BedsideFlow } from './BedsideFlow';

const stick: Item = {
  id: 'stick',
  categoryId: 'needs',
  labelMr: 'काठी',
  defaultOrder: 0,
  archived: false,
  createdAt: 0,
  updatedAt: 0,
  seedPhotoUrl: 'demo/stick.jpg',
  icon: 'Package',
};

function show(showPhotos: boolean) {
  const ctx = buildFlowContext({
    items: [stick],
    responseMode: 'touch',
    cycles: 1,
    itemsPerPage: 4,
    listenMs: 2500,
  });
  let state = reduce(reduce(initialState, { type: 'START' }, ctx), { type: 'CLIP_ENDED' }, ctx);
  state = reduce(state, { type: 'TOUCH_SELECT', optionId: 'needs' }, ctx);
  return render(
    <BedsideFlow
      state={state}
      ctx={ctx}
      resultLine="आबांनी हे निवडलं"
      audioState="idle"
      caption={null}
      level={{ readLevel: () => 0 }}
      onSelect={() => undefined}
      onSomethingElse={() => undefined}
      onYes={() => undefined}
      onNo={() => undefined}
      onUnsure={() => undefined}
      onBack={() => undefined}
      onStop={() => undefined}
      onRestart={() => undefined}
      onUseTouch={() => undefined}
      showPhotos={showPhotos}
      photoSize={showPhotos ? 'large' : 'off'}
    />,
  );
}

describe('bedside photos', () => {
  it('hides item photos unless photos are enabled', () => {
    const hidden = show(false);
    expect(hidden.container.querySelector('img')).toBeNull();
    hidden.unmount();
    const shown = show(true);
    expect(shown.container.querySelector('img')?.getAttribute('src')).toContain('demo/stick.jpg');
  });
});
