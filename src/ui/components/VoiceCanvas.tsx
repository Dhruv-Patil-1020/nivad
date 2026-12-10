import { useEffect, useRef } from 'react';

export type VoicePhase = 'speaking' | 'listening' | 'possible' | 'readback' | 'confirm' | 'result';

export type VoiceLevelSource = {
  readLevel: () => number;
};

type VoiceCanvasProps = {
  phase: VoicePhase;
  word: string;
  /** True for the short beat right after the detector heard a sound. Shown as the word ऐकलं by the caller. */
  heard?: boolean;
  level: VoiceLevelSource;
};

const BARS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;

/**
 * A row of audio bars for every spoken step. Bar height follows the live meter only.
 * Under prefers-reduced-motion the bars show the current level and do not oscillate.
 * The component never changes size between phases, so the card beside it does not move.
 */
export function VoiceCanvas({ phase, word, heard = false, level }: VoiceCanvasProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const levelRef = useRef(level);
  const phaseRef = useRef(phase);
  levelRef.current = level;
  phaseRef.current = phase;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const media = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const request = window.requestAnimationFrame?.bind(window);
    let raf = 0;
    let stopped = false;

    const paintLive = (live: number, still: boolean) => {
      BARS.forEach((bar) => {
        const height = live <= 0 ? 0 : Math.min(1, (still ? 0.45 : 0.34 + (bar % 3) * 0.08) * live);
        root.style.setProperty(`--bar-${bar}`, height.toFixed(3));
      });
    };

    const tick = () => {
      if (stopped) return;
      const meter = levelRef.current.readLevel();
      paintLive(meter, Boolean(media?.matches));
      raf = request ? request(tick) : 0;
    };

    paintLive(0, Boolean(media?.matches));
    if (request) raf = request(tick);

    return () => {
      stopped = true;
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={rootRef} className="bed-voice" data-voice-stage={phase}>
      <span className="bed-wave" aria-hidden="true">
        {BARS.map((bar) => (
          <i key={bar} style={{ ['--h' as string]: `var(--bar-${bar}, 0)` }} />
        ))}
      </span>
      <span className="bed-voice-word" data-layer={heard ? 'heard' : undefined} key={word}>
        {word}
      </span>
    </div>
  );
}
