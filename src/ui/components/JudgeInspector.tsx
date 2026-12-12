import { mr } from '../../domain/strings.mr';
import type { LockoutReason, MicPreset } from '../../domain/types';
import { CASCADE_VERDICTS } from '../../audio/input/cascadeGate';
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
}: JudgeInspectorProps) {
  const accept = verdict === CASCADE_VERDICTS.accept;
  const gap = db !== null && floor !== null ? db - floor : null;
  const yamnetLine =
    yamnetStatus === 'unavailable'
      ? mr['debug.unavailable']
      : yamnetTop.length === 0
        ? '—'
        : yamnetTop.map((row) => `${row.label} ${row.score.toFixed(2)}`).join(' · ');
  const personalLine =
    personalScore === null || personalThreshold === null
      ? '—'
      : `${personalScore.toFixed(3)} / ${personalThreshold.toFixed(3)}`;

  return (
    <div
      className={compact ? 'judge-inspector judge-inspector-compact' : 'judge-inspector'}
      data-judge="true"
      data-yamnet-status={yamnetStatus}
    >
      <p
        className="judge-pill"
        data-testid="judge-verdict"
        data-judge-accept={verdict ? (accept ? 'true' : 'false') : 'idle'}
      >
        {verdict ?? '—'}
      </p>
      <p data-judge-level="true">
        {mr['debug.level']} {db === null ? '—' : signed(db)} · {mr['debug.floor']} {floor === null ? '—' : signed(floor)}
        {gap === null ? '' : ` · ${signed(gap)}`}
      </p>
      <p>
        {mr['debug.threshold']} {threshold === null ? '—' : signed(threshold)}
      </p>
      <p data-judge-yamnet="true">
        {mr['debug.yamnet']} {yamnetLine}
      </p>
      <p data-judge-personal="true">
        {mr['debug.personal']} {personalLine}
      </p>
      <p data-judge-latency="true">
        {mr['debug.latency']} p50 {p50 === null ? '—' : Math.round(p50)} ms · p95 {p95 === null ? '—' : Math.round(p95)} ms
      </p>
      <p data-judge-fsm={fsm || 'idle'}>
        {mr['debug.fsm']} {fsm || '—'}
      </p>
      {micPreset ? (
        <p data-judge-preset={micPreset}>
          {mr['debug.preset']} {micPreset === 'close_mic' ? mr['micPreset.close_mic'] : mr['micPreset.quiet_room']} ({micPreset})
        </p>
      ) : null}
      {lockoutReason ? (
        <p data-judge-lockout={lockoutReason} data-testid="judge-lockout">
          {mr['debug.lockout']} {lockoutReason}
        </p>
      ) : null}
      {events.length > 0 ? (
        <p>
          {mr['debug.events']} {events.join(', ')}
        </p>
      ) : null}
      {traceLine ? <p data-testid="trace-summary">{traceLine}</p> : null}
      {onToggleMicPreset ? (
        <button type="button" className="judge-calibrate" onClick={onToggleMicPreset}>
          {micPreset === 'close_mic' ? mr['micPreset.quiet_room'] : mr['micPreset.close_mic']}
        </button>
      ) : null}
      {onCalibrate ? (
        <button type="button" className="judge-calibrate" onClick={onCalibrate} disabled={calibrating}>
          {mr['debug.calibrate']}
        </button>
      ) : null}
      {exportError ? <ErrorBanner message={exportError} nextStep={mr['editor.save']} /> : null}
      {onExportTraces ? (
        <button type="button" className="judge-calibrate" onClick={onExportTraces}>
          {mr['settings.traces.export']}
        </button>
      ) : null}
    </div>
  );
}
