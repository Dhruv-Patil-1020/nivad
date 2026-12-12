import { displayVerdict, t } from '../../domain/i18n';
import type { LockoutReason, MicPreset, UiLang } from '../../domain/types';
import { CASCADE_VERDICTS } from '../../audio/input/cascadeGate';
import { useUiLang } from '../../hooks/useSettings';
import { ErrorBanner } from './ErrorBanner';

export type AudioDebugInfo = {
  floor: number | null;
  events: string[];
  fsm?: string;
  yamnetStatus?: 'idle' | 'loading' | 'ready' | 'unavailable' | 'disabled';
  yamnetTop?: { label: string; score: number }[];
  personalScore?: number | null;
  personalThreshold?: number | null;
  p50?: number | null;
  p95?: number | null;
  verdict?: string | null;
  micPreset?: MicPreset;
  onToggleMicPreset?: () => void;
  lockoutReason?: LockoutReason | null;
  onCalibrate?: () => void;
  calibrating?: boolean;
  traceLine?: string | null;
  onExportTraces?: () => void;
  exportError?: string | null;
};

type JudgeInspectorProps = {
  db: number | null;
  floor: number | null;
  threshold: number | null;
  yamnetStatus?: 'idle' | 'loading' | 'ready' | 'unavailable' | 'disabled';
  yamnetTop?: readonly { label: string; score: number }[];
  personalScore?: number | null;
  personalThreshold?: number | null;
  p50?: number | null;
  p95?: number | null;
  fsm?: string;
  verdict?: string | null;
  micPreset?: MicPreset;
  onToggleMicPreset?: () => void;
  lockoutReason?: LockoutReason | null;
  events?: readonly string[];
  onCalibrate?: () => void;
  calibrating?: boolean;
  traceLine?: string | null;
  onExportTraces?: () => void;
  exportError?: string | null;
  compact?: boolean;
  uiLang?: UiLang;
};

function signed(value: number): string {
  return value.toFixed(1);
}

export function JudgeInspector({
  db,
  floor,
  threshold,
  yamnetStatus = 'idle',
  yamnetTop = [],
  personalScore = null,
  personalThreshold = null,
  p50 = null,
  p95 = null,
  fsm = '',
  verdict = null,
  micPreset,
  onToggleMicPreset,
  lockoutReason = null,
  events = [],
  onCalibrate,
  calibrating = false,
  traceLine = null,
  onExportTraces,
  exportError = null,
  compact = false,
  uiLang,
}: JudgeInspectorProps) {
  const activeLang = useUiLang();
  const lang = uiLang ?? activeLang;
  const accept = verdict === CASCADE_VERDICTS.accept;
  const gap = db !== null && floor !== null ? db - floor : null;
  const yamnetLine =
    yamnetStatus === 'unavailable'
      ? t('debug.unavailable', lang)
      : yamnetTop.length === 0
        ? '—'
        : yamnetTop.map((row) => `${row.label} ${row.score.toFixed(2)}`).join(' · ');
  const personalLine =
    personalScore === null || personalThreshold === null
      ? '—'
      : `${personalScore.toFixed(3)} / ${personalThreshold.toFixed(3)}`;

  const traceParts = traceLine ? traceLine.split(' · ') : [];
  const presetName = micPreset === 'close_mic' ? t('micPreset.close_mic', lang) : t('micPreset.quiet_room', lang);

  return (
    <div
      className={compact ? 'judge-inspector judge-inspector-compact' : 'judge-inspector'}
      data-judge="true"
      data-yamnet-status={yamnetStatus}
    >
      <div className="judge-head">
        <p
          className="judge-pill"
          data-testid="judge-verdict"
          data-judge-accept={verdict ? (accept ? 'true' : 'false') : 'idle'}
        >
          {displayVerdict(verdict, lang)}
        </p>
        <p className="judge-fsm" data-judge-fsm={fsm || 'idle'}>
          <span className="judge-fsm-kicker">{t('debug.fsm', lang)}</span>
          <span className="judge-fsm-value">{fsm || '—'}</span>
        </p>
      </div>
      <div className="judge-grid">
        <p className="judge-card" data-judge-level="true">
          {t('debug.level', lang)} {db === null ? '—' : signed(db)} · {t('debug.floor', lang)} {floor === null ? '—' : signed(floor)}
          {gap === null ? '' : ` · ${signed(gap)}`}
        </p>
        <p className="judge-card">
          {t('debug.threshold', lang)} {threshold === null ? '—' : signed(threshold)}
        </p>
        <p className="judge-card" data-judge-latency="true">
          {t('debug.latency', lang)} p50 {p50 === null ? '—' : Math.round(p50)} ms · p95 {p95 === null ? '—' : Math.round(p95)} ms
        </p>
        <p className="judge-card" data-judge-personal="true">
          {t('debug.personal', lang)} {personalLine}
        </p>
        <p className="judge-card" data-judge-yamnet="true">
          {t('debug.yamnet', lang)} {yamnetLine}
        </p>
        {micPreset ? (
          <p className="judge-card" data-judge-preset={micPreset}>
            {t('debug.preset', lang)} {presetName} ({micPreset})
          </p>
        ) : null}
        {lockoutReason ? (
          <p className="judge-card" data-judge-lockout={lockoutReason} data-testid="judge-lockout">
            {t('debug.lockout', lang)} {lockoutReason}
          </p>
        ) : null}
        {events.length > 0 ? (
          <p className="judge-card judge-card-wide">
            {t('debug.events', lang)} {events.join(', ')}
          </p>
        ) : null}
      </div>
      {traceLine ? (
        <section className="judge-session" aria-label={t('debug.sessions', lang)}>
          <p className="judge-session-title">{t('debug.sessions', lang)}</p>
          <div className="judge-grid" data-testid="trace-summary">
            {traceParts.map((part, index) => (
              <p className="judge-card" key={`${index}:${part}`}>{index > 0 ? <span className="sr-only"> · </span> : null}{part}</p>
            ))}
          </div>
        </section>
      ) : null}
      {exportError ? <ErrorBanner message={exportError} nextStep={t('editor.save', lang)} /> : null}
      {onToggleMicPreset || onCalibrate || onExportTraces ? (
        <div className="judge-actions">
          {onToggleMicPreset ? (
            <button type="button" className="judge-calibrate" onClick={onToggleMicPreset}>
              {micPreset === 'close_mic' ? t('micPreset.quiet_room', lang) : t('micPreset.close_mic', lang)}
            </button>
          ) : null}
          {onCalibrate ? (
            <button type="button" className="judge-calibrate" onClick={onCalibrate} disabled={calibrating}>
              {t('debug.calibrate', lang)}
            </button>
          ) : null}
          {onExportTraces ? (
            <button type="button" className="judge-calibrate" onClick={onExportTraces}>
              {t('settings.traces.export', lang)}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
