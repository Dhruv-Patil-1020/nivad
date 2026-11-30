import { useEffect, useRef, useState } from 'react';
import { acquireMic, releaseStream } from '../../audio/input/micStream';
import { startLevelMeter, type LevelFrame } from '../../audio/input/levelMeter';
import { mr } from '../../domain/strings.mr';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';

type LevelLog = { t: number; db: number };

export function MicDebug() {
  const stopMeter = useRef<(() => void) | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [db, setDb] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<string[]>([]);

  useEffect(() => {
    const target = window as Window & { __nivadLevels?: LevelLog[] };
    target.__nivadLevels = [];
    return () => {
      stopMeter.current?.();
      releaseStream(streamRef.current);
    };
  }, []);

  function note(line: string) {
    setEvents((current) => [line, ...current].slice(0, 12));
  }

  async function start() {
    setError(null);
    stopMeter.current?.();
    releaseStream(streamRef.current);
    try {
      const stream = await acquireMic({ noiseSuppression: true });
      streamRef.current = stream;
      note('stream open');
      const origin = performance.now();
      stopMeter.current = startLevelMeter(stream, (frame: LevelFrame) => {
        const target = window as Window & { __nivadLevels?: LevelLog[] };
        target.__nivadLevels = target.__nivadLevels ?? [];
        target.__nivadLevels.push({ t: frame.t - origin, db: frame.db });
        setDb(frame.db);
      });
    } catch (caught) {
      const message = caught instanceof Error ? `${caught.name}: ${caught.message}` : 'mic';
      setError(message);
      note(message);
    }
  }

  return (
    <AppShell personName={mr['person.default']} announcement={mr['debug.title']}>
      <div className="flex flex-col gap-4 py-6">
        <h1 className="text-heading font-[700]">{mr['debug.title']}</h1>
        <BigButton onPress={() => void start()}>{mr['debug.start']}</BigButton>
        <p data-mic-db={db ?? ''} className="text-title font-[700]">
          {db === null ? '—' : `${db.toFixed(1)} dBFS`}
        </p>
        {error ? (
          <p role="alert" className="text-body text-danger">
            {error}
          </p>
        ) : null}
        <ul className="text-caption text-ink-muted">
          {events.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </AppShell>
  );
}
