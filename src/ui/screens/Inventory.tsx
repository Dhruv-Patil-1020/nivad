import { Pencil, Plus, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from 'react-aria-components';
import { clipUrlFor } from '../../audio/clips';
import { orderedDomainCategories } from '../../domain/categories';
import { displayCategory, displayOrder, isListedItem } from '../../domain/domains';
import { displayItemLabel, t } from '../../domain/i18n';
import { mr } from '../../domain/strings.mr';
import type { Item, UiLang } from '../../domain/types';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { useInventory } from '../../hooks/useInventory';
import { moveItem } from '../../storage/items';
import { useSettings, useUiLang } from '../../hooks/useSettings';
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
  const uiLang: UiLang = useUiLang();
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
    <AppShell personName={settings.personName} announcement={t('inventory.title', uiLang)} uiLang={uiLang}>
      <ScreenBackBar
        title={t('inventory.title', uiLang)}
        onBack={onBack}
        uiLang={uiLang}
        extra={
          items && items.length > 0 ? (
            <BigButton className="min-h-14" onPress={onAdd}>
              {t('else.add-float', uiLang)}
            </BigButton>
          ) : null
        }
      />
      <div className="flex flex-col gap-4 pb-6">
        {error ? (
          <ErrorBanner message={error} nextStep={t('inventory.empty', uiLang)} />
        ) : null}
        {items && items.length === 0 ? (
          <EmptyState
            title={t('inventory.title', uiLang)}
            action={
              <BigButton icon={Plus} onPress={onAdd}>
                {t('inventory.empty', uiLang)}
              </BigButton>
            }
          />
        ) : null}
        {grouped.map((group) => (
          <section key={group.category.id} className="flex flex-col gap-1">
            <h2 className="text-heading font-[700]">{uiLang === 'en' ? group.category.labelEn : group.category.labelMr}</h2>
            <ul>
              {group.rows.map((item, index) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  uiLang={uiLang}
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

function voiceBadge(item: Item, lang: UiLang): string {
  if (item.recordingReview === 'needs-review') return t('record.review', lang);
  if (item.recording && item.recording.size > 0) return t('voice.family', lang);
  if (item.seedClipKey && mr[item.seedClipKey as keyof typeof mr] === item.labelMr && clipUrlFor(item.seedClipKey)) return t('voice.computer', lang);
  return t('badge.no-voice', lang);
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
  uiLang,
  fallbackIcon,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  onEdit,
  onPlay,
}: {
  item: Item;
  uiLang: UiLang;
  fallbackIcon: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onEdit: () => void;
  onPlay: () => void;
}) {
  const shownLabel = displayItemLabel(item, uiLang);
  return (
    <li className="item-card inventory-row">
      <ItemThumb item={item} fallbackIcon={fallbackIcon} />
      <div className="min-w-0">
        <p className="text-body-lg font-[700] break-words">{shownLabel}</p>
        <p className="text-caption text-ink-muted">{voiceBadge(item, uiLang)}</p>
      </div>
      <div className="inventory-moves">
        <Button
          aria-label={t('inventory.move-up', uiLang)}
          className="icon-button reorder-button"
          isDisabled={!canMoveUp}
          onPress={onMoveUp}
        >
          <span aria-hidden="true">↑</span>
        </Button>
        <Button
          aria-label={t('inventory.move-down', uiLang)}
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
            aria-label={`${t('inventory.play', uiLang)} ${shownLabel}`}
            className="icon-button icon-button-primary"
            onPress={onPlay}
          >
            <Volume2 aria-hidden="true" absoluteStrokeWidth size={22} strokeWidth={2} />
            <span>{t('editor.play', uiLang)}</span>
          </Button>
        ) : (
          <span className="inline-flex size-14 shrink-0 items-center justify-center text-ink-muted" aria-hidden="true">
            <VolumeX absoluteStrokeWidth size={22} strokeWidth={2} />
          </span>
        )}
        <Button
          aria-label={`${t('inventory.edit', uiLang)} ${shownLabel}`}
          className="icon-button"
          onPress={onEdit}
        >
          <Pencil aria-hidden="true" absoluteStrokeWidth size={22} strokeWidth={2} />
          <span>{t('inventory.edit', uiLang)}</span>
        </Button>
      </div>
    </li>
  );
}
