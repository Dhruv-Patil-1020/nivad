import { useEffect, useRef, useState } from 'react';
import { acquireMic, releaseStream } from '../../audio/input/micStream';
import { startLevelMeter, type LevelFrame } from '../../audio/input/levelMeter';
import { mr } from '../../domain/strings.mr';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';
import { MicMeter } from '../components/MicMeter';
import { useSettings } from '../../hooks/useSettings';

type LevelLog = { t: number; db: number };

export function MicDebug() {
  const { calibration } = useSettings();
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
        <section className="debug-metrics">
          <div className="support-card">
            <p>{mr['debug.level']}</p>
            <p data-mic-db={db ?? ''} className="text-title font-[700]">{db === null ? '—' : `${db.toFixed(1)} dBFS`}</p>
            <MicMeter db={db ?? -80} threshold={calibration?.thresholdDb ?? null} />
          </div>
          <div className="support-card">
            <p>{mr['debug.floor']}</p>
            <p className="text-title font-[700]">{calibration ? `${calibration.noiseFloorDb.toFixed(1)} dBFS` : '—'}</p>
          </div>
        </section>
        {error ? (
          <p role="alert" className="text-body text-danger">
            {error}
          </p>
        ) : null}
        <ul className="debug-events text-caption text-ink-muted">
          {events.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </AppShell>
  );
}
