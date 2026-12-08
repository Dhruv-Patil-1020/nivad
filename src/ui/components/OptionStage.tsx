import { Button } from 'react-aria-components';
import type { Option } from '../../domain/flow/events';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { iconFor } from '../icons';
import { resolvePublicPath } from '../publicUrl';
import { FallbackImage } from './FallbackImage';

type OptionStageProps = {
  option: Option;
  frame: 'speaking' | 'listening' | 'possible' | 'readback';
  badge?: string;
  onSelect?: () => void;
  showPhoto?: boolean;
};

export function OptionStage({ option, frame, badge, onSelect, showPhoto = false }: OptionStageProps) {
  const blob = option.photo?.kind === 'blob' ? option.photo.blob : undefined;
  const blobUrl = useBlobUrl(blob);
  const src =
    blobUrl ?? (option.photo?.kind === 'url' ? resolvePublicPath(option.photo.url) : undefined);
  const Icon = iconFor(option.icon);
  const icon = <Icon aria-hidden="true" absoluteStrokeWidth size={112} strokeWidth={1.75} className="text-primary" />;
  const frameClass = [
    'stage-frame',
    frame === 'speaking' ? 'stage-speaking' : '',
    frame === 'listening' ? 'listen-ring' : '',
    frame === 'possible' ? 'stage-possible' : '',
    frame === 'readback' ? 'stage-readback' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const body = (
    <>
      <div className={frameClass} data-layer={frame === 'possible' ? 'selection' : undefined}>
        {showPhoto && src ? (
          <FallbackImage src={src} alt={option.labelMr} className="stage-photo-img content-photo" fallback={icon} />
        ) : (
          icon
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
