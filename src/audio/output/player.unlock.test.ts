import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioPlayer } from './player';

class FakeSource {
  buffer: AudioBuffer | null = null;
  onended: (() => void) | null = null;
  connect = vi.fn();
  disconnect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}

describe('tap unlock', () => {
  const previous = window.AudioContext;
  const htmlPlay = vi.fn(() => Promise.resolve());

  afterEach(() => {
    window.AudioContext = previous;
    vi.unstubAllGlobals();
    htmlPlay.mockClear();
  });

  function installContext(state: AudioContextState, resume = vi.fn(async () => undefined)) {
    class FakeContext {
      state = state;
      sampleRate = 22050;
      destination = {};
      resume = resume;
      currentTime = 0;
      createBuffer = vi.fn(() => ({ duration: 0 }));
      createBufferSource = vi.fn(() => new FakeSource());
      createOscillator = vi.fn();
      createGain = vi.fn();
      decodeAudioData = vi.fn(async () => ({ duration: 1, length: 8, sampleRate: 22050, numberOfChannels: 1 }));
    }
    window.AudioContext = FakeContext as unknown as typeof AudioContext;
    vi.stubGlobal(
      'Audio',
      class {
        src = '';
        preload = '';
        setAttribute() {}
        play = htmlPlay;
      },
    );
    return { resume };
  }

  it('calls resume and the silent element play synchronously, even when state is not suspended yet', () => {
    const { resume } = installContext('running');
    const player = new AudioPlayer();
    const order: string[] = [];
    resume.mockImplementation(() => {
      order.push('resume');
      return Promise.resolve(undefined);
    });
    htmlPlay.mockImplementation(() => {
      order.push('html');
      return Promise.resolve();
    });
    player.unlock();
    expect(order).toEqual(['resume', 'html']);
    expect(resume).toHaveBeenCalledTimes(1);
    expect(htmlPlay).toHaveBeenCalledTimes(1);
  });

  it('does not treat a cancelled fetch as a finished mr_lim_M clip', async () => {
    installContext('running');
    let release: (response: Response) => void = () => undefined;
    vi.stubGlobal(
      'fetch',
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    const player = new AudioPlayer();
    const pending = player.play({ url: '/audio/mr/item_stick.mp3' });
    const settled = pending.then(
      () => 'resolved',
      (error: unknown) => error,
    );
    await Promise.resolve();
    player.stop();
    release(new Response(new Uint8Array([1, 2, 3, 4])));
    await expect(settled).resolves.toMatchObject({ name: 'AudioPlaybackError', message: 'cancelled' });
  });

  it('rejects a refused resume instead of ending the clip', async () => {
    installContext(
      'suspended',
      vi.fn(async () => {
        throw new DOMException('blocked', 'NotAllowedError');
      }),
    );
    const player = new AudioPlayer();
    await expect(player.play({ url: '/audio/mr/item_stick.mp3' })).rejects.toMatchObject({
      name: 'AudioPlaybackError',
      message: 'NotAllowedError',
    });
  });
});
