import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioPlayer } from './player';

class FakeParam {
  value = 0;
  cancelScheduledValues = vi.fn();
  setValueAtTime = vi.fn();
  exponentialRampToValueAtTime = vi.fn();
}

class FakeNode {
  frequency = { value: 0 };
  type = 'sine';
  gain = new FakeParam();
  connect = vi.fn();
  disconnect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}

describe('call-bell chime', () => {
  const previous = window.AudioContext;

  afterEach(() => {
    window.AudioContext = previous;
  });

  it('stops and disconnects oscillators that were already scheduled', () => {
    const oscillators: FakeNode[] = [];
    class FakeContext {
      currentTime = 1;
      state = 'running';
      destination = {};
      resume = vi.fn(async () => undefined);
      createOscillator() {
        const node = new FakeNode();
        oscillators.push(node);
        return node;
      }
      createGain() {
        return new FakeNode();
      }
    }
    window.AudioContext = FakeContext as unknown as typeof AudioContext;
    const player = new AudioPlayer();
    player.startChime();
    expect(oscillators.length).toBeGreaterThan(0);
    player.stop();
    for (const osc of oscillators) {
      expect(osc.stop).toHaveBeenCalled();
      expect(osc.disconnect).toHaveBeenCalled();
    }
  });
});
