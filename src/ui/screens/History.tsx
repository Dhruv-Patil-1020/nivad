import { useLiveQuery } from 'dexie-react-hooks';
import { displayItemLabel, t } from '../../domain/i18n';
import { rankItems, whyFirst } from '../../domain/ranking';
import type { Item, Selection, SelectionMethod, UiLang } from '../../domain/types';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { useSettings, useUiLang } from '../../hooks/useSettings';
import { listSelections } from '../../storage/history';
import { listItems } from '../../storage/items';
import { AppShell } from '../components/AppShell';
import { ScreenBackBar } from '../components/ScreenBackBar';
import { FallbackImage } from '../components/FallbackImage';
import { iconFor } from '../icons';
import { resolvePublicPath } from '../publicUrl';

type HistoryProps = {
  onBack: () => void;
};

function methodLabels(lang: UiLang): Record<SelectionMethod, string> {
  return {
    touch: t('history.touch', lang),
    voice: t('history.voice', lang),
    caregiver: t('history.caregiver', lang),
    switch: t('history.switch', lang),
    partner: t('history.partner', lang),
  };
}

function when(epochMs: number, lang: UiLang): string {
  return new Date(epochMs).toLocaleTimeString(lang === 'en' ? 'en-US' : 'mr-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function startOfToday(now: Date): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

export function HistoryScreen({ onBack }: HistoryProps) {
  const settings = useSettings();
  const uiLang: UiLang = useUiLang();
  const selections = useLiveQuery(() => listSelections(), []);
  const items = useLiveQuery(() => listItems(), []);
  const now = new Date();
  const rows = selections ?? [];
  const catalog = items ?? [];
  const byId = new Map(catalog.map((item) => [item.id, item]));
  const today = rows.filter((row) => row.outcome === 'confirmed' && row.at >= startOfToday(now));
  const other = rows.filter((row) => row.outcome !== 'confirmed');
  const top = rankItems(catalog, rows, now).slice(0, 3);

  return (
    <AppShell personName={settings.personName} announcement={t('nav.history', uiLang)} uiLang={uiLang}>
      <ScreenBackBar title={t('nav.history', uiLang)} onBack={onBack} uiLang={uiLang} />
      <div className="flex flex-col gap-8 pb-6">
        <section aria-label={t('history.confirmed', uiLang)} className="flex flex-col gap-3">
          <h2 className="text-heading font-[700]">{t('history.confirmed', uiLang)}</h2>
          {today.length === 0 ? <p className="text-body text-ink-muted">{t('history.empty', uiLang)}</p> : null}
          {today.map((row) => (
            <HistoryRow key={row.id} row={row} item={byId.get(row.itemId)} uiLang={uiLang} />
          ))}
        </section>
        {top.length > 0 ? (
          <section aria-label={t('history.why', uiLang)} className="flex flex-col gap-2">
            <h2 className="text-heading font-[700]">{t('history.why', uiLang)}</h2>
            {top.map((item) => (
              <p key={item.id} data-why={item.id} className="text-body">
                {displayItemLabel(item, uiLang)}: {whyFirst(item, rows, now, uiLang)}
              </p>
            ))}
          </section>
        ) : null}
        <details className="flex flex-col gap-3">
          <summary className="cursor-pointer text-heading font-[700]">{t('history.rejected', uiLang)}</summary>
          <div className="mt-3 flex flex-col gap-3">
            {other.length === 0 ? <p className="text-body text-ink-muted">{t('history.empty', uiLang)}</p> : null}
            {other.map((row) => (
              <HistoryRow key={row.id} row={row} item={byId.get(row.itemId)} uiLang={uiLang} />
            ))}
          </div>
        </details>
      </div>
    </AppShell>
  );
}

function HistoryRow({ row, item, uiLang }: { row: Selection; item: Item | undefined; uiLang: UiLang }) {
  const blobUrl = useBlobUrl(item?.photo);
  const src = blobUrl ?? (item?.seedPhotoUrl ? resolvePublicPath(item.seedPhotoUrl) : undefined);
  const Icon = iconFor(item?.icon);
  const icon = <Icon aria-hidden="true" absoluteStrokeWidth size={32} strokeWidth={1.75} className="text-primary" />;
  const label = row.outcome === 'call-bell' ? t('cat.urgent', uiLang) : (item ? displayItemLabel(item, uiLang) : row.itemId);
  const methodLabel = methodLabels(uiLang);
  return (
    <article data-outcome={row.outcome} className="item-card">
      <div className="item-photo">
        {src ? <FallbackImage src={src} alt="" className="content-photo" fallback={icon} /> : icon}
      </div>
      <h3 className="min-w-0 flex-1 text-body-lg font-[700]">{label}</h3>
      <p className="text-body text-ink-muted">
        {when(row.at, uiLang)} · {methodLabel[row.method]}
      </p>
    </article>
  );
}
