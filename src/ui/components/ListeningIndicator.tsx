import { AudioLines, AudioWaveform, CircleCheck, CircleQuestionMark, Mic, Volume2 } from 'lucide-react';
import type { IndicatorName } from '../../domain/flow/selectors';
import { mr } from '../../domain/strings.mr';

type ListeningIndicatorProps = {
  name: IndicatorName;
  text?: string;
};

const iconForState = {
  speaking: Volume2,
  listening: Mic,
  noisy: AudioWaveform,
  possible: CircleQuestionMark,
  readback: CircleQuestionMark,
  confirm: CircleQuestionMark,
  heard: AudioLines,
  confirmed: CircleCheck,
} as const;

export function ListeningIndicator({ name, text }: ListeningIndicatorProps) {
  const Icon = iconForState[name];
  const label =
    text ??
    (name === 'listening'
      ? mr.listen
      : name === 'noisy'
        ? mr.noisy
        : name === 'possible'
          ? mr.this
          : name === 'readback'
            ? mr['confirm.right']
            : name === 'heard'
              ? mr.heard
              : '');
  return (
    <div data-state={name} className={`listen-pill listen-pill-${name}`}>
      <Icon aria-hidden="true" absoluteStrokeWidth size={28} strokeWidth={2.25} />
      {label ? <span>{label}</span> : null}
    </div>
  );
}
