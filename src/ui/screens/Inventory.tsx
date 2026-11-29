import { ArrowLeft, Pencil, Plus, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from 'react-aria-components';
import { clipUrlFor } from '../../audio/clips';
import { categories } from '../../domain/categories';
import { mr } from '../../domain/strings.mr';
import type { Item } from '../../domain/types';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { useInventory } from '../../hooks/useInventory';
import { useSettings } from '../../hooks/useSettings';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { iconFor } from '../icons';
import { resolvePublicPath } from '../publicUrl';

type InventoryProps = {
  onBack: () => void;
  onAdd: () => void;
  onEdit: (itemId: string) => void;
};

export function Inventory({ onBack, onAdd, onEdit }: InventoryProps) {
  const settings = useSettings();
  const { items, error } = useInventory();
  const audioRef = useRef<HTMLAudioElement>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  function play(blob: Blob) {
    const audio = audioRef.current;
    if (!audio) return;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const url = URL.createObjectURL(blob);
    urlRef.current = url;
    audio.src = url;
    void audio.play();
  }

  const grouped = categories
    .map((category) => ({
      category,
      rows: (items ?? []).filter((item) => item.categoryId === category.id),
    }))
    .filter((group) => group.rows.length > 0);

  return (
    <AppShell personName={settings.personName} announcement={mr['nav.inventory']}>
      <div className="flex flex-col gap-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <BigButton variant="ghost" size="caregiver-sm" icon={ArrowLeft} onPress={onBack}>
            {mr['nav.back']}
          </BigButton>
          {items && items.length > 0 ? (
            <BigButton className="min-h-14" onPress={onAdd}>
              {mr['else.add-float']}
            </BigButton>
          ) : null}
        </div>
        {error ? (
          <ErrorBanner message={error} nextStep={mr['inventory.empty']} english="Could not open saved items." />
        ) : null}
        {items && items.length === 0 ? (
          <EmptyState
            title={mr['nav.inventory']}
            action={
              <BigButton icon={Plus} onPress={onAdd}>
                {mr['inventory.empty']}
              </BigButton>
            }
          />
        ) : null}
        {grouped.map((group) => (
          <section key={group.category.id} className="flex flex-col gap-1">
            <h2 className="text-heading font-[650]">{group.category.labelMr}</h2>
            <ul>
              {group.rows.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  fallbackIcon={group.category.icon}
                  onEdit={() => onEdit(item.id)}
                  onPlay={() => {
                    if (item.recording) play(item.recording);
                  }}
                />
              ))}
            </ul>
          </section>
        ))}
        <audio ref={audioRef} className="sr-only" />
      </div>
    </AppShell>
  );
}

function voiceBadge(item: Item): string {
  if (item.recording && item.recording.size > 0) return mr['voice.family'];
  if (item.seedClipKey && clipUrlFor(item.seedClipKey)) return mr['voice.computer'];
  return mr['badge.no-voice'];
}

function ItemRow({
  item,
  fallbackIcon,
  onEdit,
  onPlay,
}: {
  item: Item;
  fallbackIcon: string;
  onEdit: () => void;
  onPlay: () => void;
}) {
  const blobUrl = useBlobUrl(item.photo);
  const src = blobUrl ?? (item.seedPhotoUrl ? resolvePublicPath(item.seedPhotoUrl) : undefined);
  const Icon = iconFor(item.icon ?? fallbackIcon);

  return (
    <li className="flex items-center gap-3 border-b border-line py-3">
      <div className="flex size-[72px] shrink-0 items-center justify-center overflow-hidden rounded-control bg-surface-sunk">
        {src ? (
          <img src={src} alt={item.labelMr} className="h-full w-full object-contain" />
        ) : (
          <Icon aria-hidden="true" size={32} className="text-ink-muted" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-body-lg font-[600] break-words">{item.labelMr}</p>
        <p className="text-caption text-ink-muted">{voiceBadge(item)}</p>
      </div>
      {item.recording ? (
        <Button
          aria-label={`${mr['inventory.play']} ${item.labelMr}`}
          className="inline-flex size-12 shrink-0 items-center justify-center rounded-control border-2 border-primary text-primary"
          onPress={onPlay}
        >
          <Volume2 aria-hidden="true" size={20} />
        </Button>
      ) : (
        <span className="inline-flex size-12 shrink-0 items-center justify-center text-ink-muted" aria-hidden="true">
          <VolumeX size={20} />
        </span>
      )}
      <Button
        aria-label={`${mr['inventory.edit']} ${item.labelMr}`}
        className="inline-flex size-12 shrink-0 items-center justify-center rounded-control border-2 border-control-border text-ink"
        onPress={onEdit}
      >
        <Pencil aria-hidden="true" size={20} />
      </Button>
    </li>
  );
}
