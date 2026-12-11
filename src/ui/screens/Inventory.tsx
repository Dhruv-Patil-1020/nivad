import { Pencil, Plus, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from 'react-aria-components';
import { clipUrlFor } from '../../audio/clips';
import { orderedDomainCategories } from '../../domain/categories';
import { displayCategory, displayOrder, isListedItem } from '../../domain/domains';
import { mr } from '../../domain/strings.mr';
import type { Item } from '../../domain/types';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { useInventory } from '../../hooks/useInventory';
import { moveItem } from '../../storage/items';
import { useSettings } from '../../hooks/useSettings';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { itemArt } from '../components/CategoryArt';
import { FallbackImage } from '../components/FallbackImage';
import { ScreenBackBar } from '../components/ScreenBackBar';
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

  const grouped = orderedDomainCategories(settings.priorityLayout)
    .map((category) => ({
      category,
      rows: (items ?? [])
        .filter((item) => isListedItem(item) && displayCategory(item) === category.id)
        .sort((a, b) => displayOrder(a) - displayOrder(b) || a.labelMr.localeCompare(b.labelMr, 'mr')),
    }))
    .filter((group) => group.rows.length > 0);

  return (
    <AppShell personName={settings.personName} announcement={mr['inventory.title']}>
      <ScreenBackBar
        title={mr['inventory.title']}
        onBack={onBack}
        extra={
          items && items.length > 0 ? (
            <BigButton className="min-h-14" onPress={onAdd}>
              {mr['else.add-float']}
            </BigButton>
          ) : null
        }
      />
      <div className="flex flex-col gap-4 pb-6">
        {error ? (
          <ErrorBanner message={error} nextStep={mr['inventory.empty']} />
        ) : null}
        {items && items.length === 0 ? (
          <EmptyState
            title={mr['inventory.title']}
            action={
              <BigButton icon={Plus} onPress={onAdd}>
                {mr['inventory.empty']}
              </BigButton>
            }
          />
        ) : null}
        {grouped.map((group) => (
          <section key={group.category.id} className="flex flex-col gap-1">
            <h2 className="text-heading font-[700]">{group.category.labelMr}</h2>
            <ul>
              {group.rows.map((item, index) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  fallbackIcon={group.category.icon}
                  canMoveUp={index > 0}
                  canMoveDown={index < group.rows.length - 1}
                  onMoveUp={() => void moveItem(item.id, 'up')}
                  onMoveDown={() => void moveItem(item.id, 'down')}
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
  if (item.recordingReview === 'needs-review') return mr['record.review'];
  if (item.recording && item.recording.size > 0) return mr['voice.family'];
  if (item.seedClipKey && mr[item.seedClipKey as keyof typeof mr] === item.labelMr && clipUrlFor(item.seedClipKey)) return mr['voice.computer'];
  return mr['badge.no-voice'];
}

function ItemThumb({ item, fallbackIcon }: { item: Item; fallbackIcon: string }) {
  const blobUrl = useBlobUrl(item.photo);
  const photoSrc = blobUrl ?? (item.seedPhotoUrl ? resolvePublicPath(item.seedPhotoUrl) : undefined);
  const artName = itemArt(item.labelMr);
  const Icon = iconFor(item.icon ?? fallbackIcon);
  const icon = <Icon aria-hidden="true" absoluteStrokeWidth size={28} strokeWidth={1.75} className="text-primary" />;
  const art = artName ? <img alt="" src={resolvePublicPath(`illustrations/${artName}.webp`)} /> : icon;
  return (
    <div className="item-thumb">
      {photoSrc ? <FallbackImage src={photoSrc} alt="" fallback={art} /> : art}
    </div>
  );
}

function ItemRow({
  item,
  fallbackIcon,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  onEdit,
  onPlay,
}: {
  item: Item;
  fallbackIcon: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onEdit: () => void;
  onPlay: () => void;
}) {
  return (
    <li className="item-card inventory-row">
      <ItemThumb item={item} fallbackIcon={fallbackIcon} />
      <div className="min-w-0">
        <p className="text-body-lg font-[700] break-words">{item.labelMr}</p>
        <p className="text-caption text-ink-muted">{voiceBadge(item)}</p>
      </div>
      <div className="inventory-moves">
        <Button
          aria-label={mr['inventory.move-up']}
          className="icon-button reorder-button"
          isDisabled={!canMoveUp}
          onPress={onMoveUp}
        >
          <span aria-hidden="true">↑</span>
        </Button>
        <Button
          aria-label={mr['inventory.move-down']}
          className="icon-button reorder-button"
          isDisabled={!canMoveDown}
          onPress={onMoveDown}
        >
          <span aria-hidden="true">↓</span>
        </Button>
      </div>
      <div className="inventory-actions">
        {item.recording && item.recordingReview !== 'needs-review' ? (
          <Button
            aria-label={`${mr['inventory.play']} ${item.labelMr}`}
            className="icon-button icon-button-primary"
            onPress={onPlay}
          >
            <Volume2 aria-hidden="true" absoluteStrokeWidth size={22} strokeWidth={2} />
            <span>{mr['editor.play']}</span>
          </Button>
        ) : (
          <span className="inline-flex size-14 shrink-0 items-center justify-center text-ink-muted" aria-hidden="true">
            <VolumeX absoluteStrokeWidth size={22} strokeWidth={2} />
          </span>
        )}
        <Button
          aria-label={`${mr['inventory.edit']} ${item.labelMr}`}
          className="icon-button"
          onPress={onEdit}
        >
          <Pencil aria-hidden="true" absoluteStrokeWidth size={22} strokeWidth={2} />
          <span>{mr['inventory.edit']}</span>
        </Button>
      </div>
    </li>
  );
}
