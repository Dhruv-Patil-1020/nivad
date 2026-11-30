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

function syntheticLevel(phase: VoicePhase, now: number): number {
  if (phase === 'speaking' || phase === 'readback') return 0.22 + 0.12 * Math.sin(now / 380);
  if (phase === 'listening' || phase === 'confirm') return 0.14 + 0.08 * Math.sin(now / 520);
  return 0.12 + 0.05 * Math.sin(now / 460);
}

/**
 * A row of audio bars for every spoken step. Bar height follows the meter the detector already reads
 * (`readLevel`); there is no second analyser. Under prefers-reduced-motion the bars are painted once and stay still.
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

    const paintStatic = () => {
      BARS.forEach((bar) => {
        root.style.setProperty(`--bar-${bar}`, (0.38 + (bar % 3) * 0.14).toFixed(3));
      });
    };

    const paint = (now: number, live: number) => {
      BARS.forEach((bar) => {
        const wave = 0.3 + 0.2 * Math.sin(now / 280 + bar * 0.85);
        root.style.setProperty(`--bar-${bar}`, Math.min(1, wave + live * 0.7).toFixed(3));
      });
    };

    const tick = (now: number) => {
      if (stopped) return;
      if (media?.matches) {
        paintStatic();
      } else {
        const meter = levelRef.current.readLevel();
        paint(now, meter > 0.02 ? meter : syntheticLevel(phaseRef.current, now));
      }
      raf = request ? request(tick) : 0;
    };

    paintStatic();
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
          <i key={bar} style={{ ['--h' as string]: `var(--bar-${bar}, 0.4)` }} />
        ))}
      </span>
      <span className="bed-voice-word" data-layer={heard ? 'heard' : undefined} key={word}>
        {word}
      </span>
    </div>
  );
}
