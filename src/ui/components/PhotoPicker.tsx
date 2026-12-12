import { Camera, Image as ImageIcon } from 'lucide-react';
import { useState } from 'react';
import { FileTrigger } from 'react-aria-components';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { t } from '../../domain/i18n';
import type { UiLang } from '../../domain/types';
import { useUiLang } from '../../hooks/useSettings';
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
  uiLang?: UiLang;
};

export function PhotoPicker({ photo, seedPhotoUrl, onPhoto, onError, onPending, uiLang }: PhotoPickerProps) {
  const activeLang = useUiLang();
  const lang = uiLang ?? activeLang;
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
      onError(t('err.photo', lang));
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
            alt={t('editor.preview', lang)}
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
            {t('editor.camera', lang)}
          </BigButton>
        </FileTrigger>
        <FileTrigger
          acceptedFileTypes={['image/*']}
          onSelect={(files) => {
            void accept(files);
          }}
        >
          <BigButton variant="secondary" icon={ImageIcon} isDisabled={pending}>
            {t('editor.gallery', lang)}
          </BigButton>
        </FileTrigger>
      </div>
      <p className="text-caption text-ink-muted">{t('editor.photo-hint', lang)}</p>
      <p className="text-caption text-ink-muted">{t('editor.no-faces', lang)}</p>
    </div>
  );
}
