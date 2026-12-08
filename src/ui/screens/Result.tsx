import { CircleCheck } from 'lucide-react';
import type { Option } from '../../domain/flow/events';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { FallbackImage } from '../components/FallbackImage';
import { iconFor } from '../icons';
import { resolvePublicPath } from '../publicUrl';

type ResultProps = {
  option: Option;
  showPhoto?: boolean;
};

export function Result({ option, showPhoto = false }: ResultProps) {
  const blob = option.photo?.kind === 'blob' ? option.photo.blob : undefined;
  const blobUrl = useBlobUrl(blob);
  const src = blobUrl ?? (option.photo?.kind === 'url' ? resolvePublicPath(option.photo.url) : undefined);
  const Icon = iconFor(option.icon);
  const icon = <Icon aria-hidden="true" absoluteStrokeWidth size={112} strokeWidth={1.75} className="text-confirm" />;
  const time = new Date().toLocaleTimeString('mr-IN', { hour: '2-digit', minute: '2-digit' });
  return (
    <div className="result-card">
      <div className="stage-frame result-frame">
        {showPhoto && src ? (
          <FallbackImage src={src} alt={option.labelMr} className="stage-photo-img content-photo" fallback={icon} />
        ) : (
          icon
        )}
      </div>
      <p className="result-time">
        <CircleCheck aria-hidden="true" size={28} className="text-confirm" />
        <span>{time}</span>
      </p>
    </div>
  );
}
