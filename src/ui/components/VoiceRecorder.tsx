import { Mic, Play, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, Meter } from 'react-aria-components';
import { FamilyRecorder, recorderErrorMessage, type RecordingResult } from '../../audio/recorder';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { displayMappedText, t } from '../../domain/i18n';
import type { UiLang } from '../../domain/types';
import { useUiLang } from '../../hooks/useSettings';
import { BigButton } from './BigButton';

type VoiceRecorderProps = {
  recording?: Blob;
  recordingMime?: string;
  onChange: (next: RecordingResult | undefined) => void;
  uiLang?: UiLang;
};

export function VoiceRecorder({ recording, recordingMime, onChange, uiLang }: VoiceRecorderProps) {
  const activeLang = useUiLang();
  const lang = uiLang ?? activeLang;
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
      setError(displayMappedText(recorderErrorMessage(caught), lang));
    }
  }

  const mime = recordingMime || recording?.type;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-caption text-ink-muted">{t('editor.record-limit', lang)}</p>
      {phase === 'recording' ? (
        <>
          <Meter
            aria-label={t('meter.label', lang)}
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
            {t('stop', lang)}
          </BigButton>
        </>
      ) : (
        <div className="flex flex-wrap gap-3">
          <BigButton variant="secondary" size="caregiver-sm" icon={Mic} onPress={() => void begin()}>
            {recording ? t('editor.rerecord', lang) : t('editor.record', lang)}
          </BigButton>
          {recording ? (
            <Button
              aria-label={t('editor.play', lang)}
              className="icon-button icon-button-primary"
              onPress={() => void audioRef.current?.play()}
            >
              <Play aria-hidden="true" absoluteStrokeWidth className="play-glyph" size={22} strokeWidth={2} />
              <span>{t('editor.play', lang)}</span>
            </Button>
          ) : null}
        </div>
      )}
      {mime ? (
        <details open className="text-caption text-ink-muted">
          <summary>{t('editor.mime', lang)}</summary>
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
