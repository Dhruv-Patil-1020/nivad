import { Camera, Image as ImageIcon } from 'lucide-react';
import { useState } from 'react';
import { FileTrigger } from 'react-aria-components';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { mr } from '../../domain/strings.mr';
import { resizeToJpeg } from '../../storage/images';
import { resolvePublicPath } from '../publicUrl';
import { BigButton } from './BigButton';
import { FallbackImage } from './FallbackImage';

type PhotoPickerProps = {
  photo?: Blob;
  seedPhotoUrl?: string;
  onPhoto: (photo: Blob) => void;
  onError: (message: string) => void;
  onPending: (pending: boolean) => void;
};

export function PhotoPicker({ photo, seedPhotoUrl, onPhoto, onError, onPending }: PhotoPickerProps) {
  const blobUrl = useBlobUrl(photo);
  const preview = blobUrl ?? (seedPhotoUrl ? resolvePublicPath(seedPhotoUrl) : undefined);
  const [pending, setPending] = useState(false);
  const placeholder = (
    <ImageIcon aria-hidden="true" absoluteStrokeWidth size={64} strokeWidth={1.75} className="text-primary" />
  );

  async function accept(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setPending(true);
    onPending(true);
    try {
      onPhoto(await resizeToJpeg(file));
    } catch {
      onError(mr['err.photo']);
    } finally {
      setPending(false);
      onPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex aspect-square max-h-72 w-full items-center justify-center overflow-hidden rounded-[18px] bg-surface-sunk">
        {preview ? (
          <FallbackImage
            src={preview}
            alt={mr['editor.preview']}
            className="content-photo h-full w-full object-contain"
            fallback={placeholder}
          />
        ) : (
          placeholder
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <FileTrigger
          acceptedFileTypes={['image/*']}
          defaultCamera="environment"
          onSelect={(files) => {
            void accept(files);
          }}
        >
          <BigButton variant="secondary" icon={Camera} isDisabled={pending}>
            {mr['editor.camera']}
          </BigButton>
        </FileTrigger>
        <FileTrigger
          acceptedFileTypes={['image/*']}
          onSelect={(files) => {
            void accept(files);
          }}
        >
          <BigButton variant="secondary" icon={ImageIcon} isDisabled={pending}>
            {mr['editor.gallery']}
          </BigButton>
        </FileTrigger>
      </div>
      <p className="text-caption text-ink-muted">{mr['editor.photo-hint']}</p>
      <p className="text-caption text-ink-muted">{mr['editor.no-faces']}</p>
    </div>
  );
}
