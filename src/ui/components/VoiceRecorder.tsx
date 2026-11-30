import { Mic, Play, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, Meter } from 'react-aria-components';
import { FamilyRecorder, type RecordingResult } from '../../audio/recorder';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { mr } from '../../domain/strings.mr';
import { BigButton } from './BigButton';

type VoiceRecorderProps = {
  recording?: Blob;
  recordingMime?: string;
  onChange: (next: RecordingResult | undefined) => void;
};

export function VoiceRecorder({ recording, recordingMime, onChange }: VoiceRecorderProps) {
  const recorderRef = useRef<FamilyRecorder | null>(null);
  if (!recorderRef.current) recorderRef.current = new FamilyRecorder();
  const audioRef = useRef<HTMLAudioElement>(null);
  const meterStop = useRef<(() => void) | null>(null);
  const mounted = useRef(true);
  const url = useBlobUrl(recording);
  const [phase, setPhase] = useState<'idle' | 'recording'>('idle');
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      meterStop.current?.();
      void recorderRef.current?.stop().catch(() => undefined);
    };
  }, []);

  function stopMeter() {
    meterStop.current?.();
    meterStop.current = null;
    setLevel(0);
  }

  function startMeter(stream: MediaStream) {
    stopMeter();
    const context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const timer = window.setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const sample of samples) sum += sample * sample;
      const rms = Math.sqrt(sum / samples.length);
      if (mounted.current) setLevel(Math.min(1, rms * 4));
    }, 50);
    meterStop.current = () => {
      window.clearInterval(timer);
      source.disconnect();
      void context.close();
    };
  }

  async function begin() {
    const recorder = recorderRef.current;
    if (!recorder) return;
    setError(null);
    setPhase('recording');
    try {
      await recorder.start();
      const stream = recorder.getStream();
      if (stream) startMeter(stream);
      const result = await recorder.whenStopped();
      stopMeter();
      if (!mounted.current) return;
      setPhase('idle');
      onChange(result);
    } catch (caught) {
      stopMeter();
      if (!mounted.current) return;
      setPhase('idle');
      setError(caught instanceof Error ? caught.message : mr['err.mic-busy']);
    }
  }

  const mime = recordingMime || recording?.type;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-caption text-ink-muted">{mr['editor.record-limit']}</p>
      {phase === 'recording' ? (
        <>
          <Meter
            aria-label={mr['meter.label']}
            value={level}
            minValue={0}
            maxValue={1}
            className="h-3 w-full overflow-hidden rounded-pill bg-surface-sunk"
          >
            {({ percentage }) => (
              <div className="h-full bg-listen" style={{ width: `${percentage}%` }} />
            )}
          </Meter>
          <BigButton variant="danger" size="caregiver-sm" icon={Square} onPress={() => void recorderRef.current?.stop()}>
            {mr.stop}
          </BigButton>
        </>
      ) : (
        <div className="flex flex-wrap gap-3">
          <BigButton variant="secondary" size="caregiver-sm" icon={Mic} onPress={() => void begin()}>
            {recording ? mr['editor.rerecord'] : mr['editor.record']}
          </BigButton>
          {recording ? (
            <Button
              aria-label={mr['editor.play']}
              className="icon-button icon-button-primary"
              onPress={() => void audioRef.current?.play()}
            >
              <Play aria-hidden="true" absoluteStrokeWidth className="play-glyph" size={22} strokeWidth={2} />
              <span>{mr['editor.play']}</span>
            </Button>
          ) : null}
        </div>
      )}
      {mime ? (
        <details open className="text-caption text-ink-muted">
          <summary>{mr['editor.mime']}</summary>
          <p lang="en">{mime}</p>
        </details>
      ) : null}
      {error ? (
        <p role="alert" className="text-body text-danger">
          {error}
        </p>
      ) : null}
      <audio ref={audioRef} src={url} preload="auto" className="sr-only" />
    </div>
  );
}
