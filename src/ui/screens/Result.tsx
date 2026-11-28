import { CircleCheck } from 'lucide-react';
import type { Option } from '../../domain/flow/events';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { iconFor } from '../icons';
import { resolvePublicPath } from '../publicUrl';

type ResultProps = {
  option: Option;
};

export function Result({ option }: ResultProps) {
  const blob = option.photo?.kind === 'blob' ? option.photo.blob : undefined;
  const blobUrl = useBlobUrl(blob);
  const src = blobUrl ?? (option.photo?.kind === 'url' ? resolvePublicPath(option.photo.url) : undefined);
  const Icon = iconFor(option.icon);
  const time = new Date().toLocaleTimeString('mr-IN', { hour: '2-digit', minute: '2-digit' });
  return (
    <div className="result-card">
      <div className="stage-frame result-frame">
        {src ? (
          <img src={src} alt={option.labelMr} className="stage-photo-img" />
        ) : (
          <Icon aria-hidden="true" size={96} className="text-ink-muted" />
        )}
      </div>
      <p className="result-time">
        <CircleCheck aria-hidden="true" size={28} className="text-confirm" />
        <span>{time}</span>
      </p>
    </div>
  );
}
