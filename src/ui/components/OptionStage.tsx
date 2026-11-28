import { Button } from 'react-aria-components';
import type { Option } from '../../domain/flow/events';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { iconFor } from '../icons';
import { resolvePublicPath } from '../publicUrl';

type OptionStageProps = {
  option: Option;
  frame: 'speaking' | 'listening' | 'possible' | 'readback';
  badge?: string;
  onSelect?: () => void;
};

export function OptionStage({ option, frame, badge, onSelect }: OptionStageProps) {
  const blob = option.photo?.kind === 'blob' ? option.photo.blob : undefined;
  const blobUrl = useBlobUrl(blob);
  const src =
    blobUrl ?? (option.photo?.kind === 'url' ? resolvePublicPath(option.photo.url) : undefined);
  const Icon = iconFor(option.icon);
  const frameClass = [
    'stage-frame',
    frame === 'listening' ? 'listen-ring' : '',
    frame === 'possible' || frame === 'readback' ? 'stage-possible' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const body = (
    <>
      <div className={frameClass} data-layer={frame === 'possible' ? 'selection' : undefined}>
        {src ? (
          <img src={src} alt={option.labelMr} className="stage-photo-img" />
        ) : (
          <Icon aria-hidden="true" size={96} strokeWidth={1.5} className="text-ink-muted" />
        )}
        {badge ? <span className="stage-badge">{badge}</span> : null}
      </div>
    </>
  );

  if (!onSelect) {
    return <div className="stage-card">{body}</div>;
  }

  return (
    <Button data-stage="true" aria-label={option.labelMr} className="stage-button stage-card" onPress={onSelect}>
      {body}
    </Button>
  );
}
