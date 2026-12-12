import { useMemo, useState } from 'react';
import { Input, Label, TextField } from 'react-aria-components';
import { isVoiceMode, primeMic } from '../../audio/input/micStream';
import { unlockAudio } from '../../audio/output/player';
import { displayCategory, displayOrder, domainOrder, isListedItem } from '../../domain/domains';
import { photosShown } from '../../domain/photos';
import { readRunOverride } from '../../domain/flow/testOverride';
import { displayItemLabel, t } from '../../domain/i18n';
import type { Item, UiLang } from '../../domain/types';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { useInventory } from '../../hooks/useInventory';
import { useSettings, useUiLang } from '../../hooks/useSettings';
import { resolveResponseMode } from '../../storage/sessionMode';
import { AppShell } from '../components/AppShell';
import { ScreenBackBar } from '../components/ScreenBackBar';
import { BigButton } from '../components/BigButton';
import { Illustration, itemArt } from '../components/CategoryArt';
import { FallbackImage } from '../components/FallbackImage';
import { iconFor } from '../icons';
import { resolvePublicPath } from '../publicUrl';

type DirectGuessProps = {
  onBack: () => void;
  onGuess: (itemId: string) => void;
};

export function DirectGuess({ onBack, onGuess }: DirectGuessProps) {
  const settings = useSettings();
  const uiLang: UiLang = useUiLang();
  const { items = [] } = useInventory();
  const [query, setQuery] = useState('');
  const needle = query.trim();
  const filtered = useMemo(() => {
    const domains = domainOrder(settings.priorityLayout);
    return items
      .filter((item) => {
        if (!isListedItem(item)) return false;
        if (!needle) return true;
        return item.labelMr.includes(needle) || (item.labelEn?.toLowerCase().includes(needle.toLowerCase()) ?? false);
      })
      .sort((a, b) => {
        const category = domains.indexOf(displayCategory(a)) - domains.indexOf(displayCategory(b));
        if (category !== 0) return category;
        const order = displayOrder(a) - displayOrder(b);
        if (order !== 0) return order;
        return a.labelMr.localeCompare(b.labelMr, 'mr');
      });
  }, [items, needle, settings.priorityLayout]);

  return (
    <AppShell personName={settings.personName} announcement={t('nav.guess', uiLang)} uiLang={uiLang}>
      <ScreenBackBar title={t('nav.guess', uiLang)} onBack={onBack} uiLang={uiLang} />
      <div className="flex flex-col gap-4 pb-6">
        <TextField value={query} onChange={setQuery} className="flex flex-col gap-2">
          <Label className="text-body font-[600]">{t('guess.filter', uiLang)}</Label>
          <Input className="field-input" />
        </TextField>
        <div className="flex flex-col gap-3 pb-8">
          {filtered.map((item) => (
            <GuessButton
              key={item.id}
              item={item}
              uiLang={uiLang}
              showPhoto={photosShown(settings)}
              onPress={() => {
                const override = readRunOverride(window.location.search);
                const mode = resolveResponseMode(override.mode, settings.responseMode);
                unlockAudio(mode);
                if (isVoiceMode(mode)) primeMic(settings.noiseSuppression, !override.testTiming);
                onGuess(item.id);
              }}
            />
          ))}
          {items.length > 0 && filtered.length === 0 ? <p className="text-body">{t('guess.miss', uiLang)}</p> : null}
        </div>
      </div>
    </AppShell>
  );
}

function GuessButton({ item, onPress, showPhoto, uiLang }: { item: Item; onPress: () => void; showPhoto: boolean; uiLang: UiLang }) {
  const blobUrl = useBlobUrl(item.photo);
  const src = blobUrl ?? (item.seedPhotoUrl ? resolvePublicPath(item.seedPhotoUrl) : undefined);
  const art = itemArt(item.labelMr);
  const Icon = iconFor(item.icon);
  const icon = <Icon aria-hidden="true" absoluteStrokeWidth size={28} strokeWidth={2} className="text-primary" />;
  return (
    <BigButton variant="secondary" className="guess-row w-full justify-start" style={{ minHeight: '72px' }} onPress={onPress}>
      {showPhoto && src ? (
        <FallbackImage src={src} alt="" className="guess-photo content-photo" fallback={icon} />
      ) : art ? <Illustration file={art} /> : (
        icon
      )}
      {displayItemLabel(item, uiLang)}
    </BigButton>
  );
}
