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

function historyTitle(label: string): string {
  return label.replace(/\.\s*$/u, '');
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
      <div className="history-stack">
        <section aria-label={t('history.confirmed', uiLang)} className="history-card">
          <div className="history-card-head">
            <h2 className="text-heading font-[700]">{t('history.confirmed', uiLang)}</h2>
            <span className="history-count">{today.length}</span>
          </div>
          {today.length === 0 ? (
            <div className="history-empty">
              <EmptySelectionsIcon />
              <p className="text-body font-[700]">{t('history.empty', uiLang)}</p>
              <p className="history-help">{t('history.empty.hint', uiLang)}</p>
            </div>
          ) : (
            today.map((row) => (
              <HistoryRow key={row.id} row={row} item={byId.get(row.itemId)} uiLang={uiLang} />
            ))
          )}
        </section>
        {top.length > 0 ? (
          <section aria-label={t('history.why', uiLang)} className="history-card">
            <div className="history-card-head">
              <h2 className="text-heading font-[700]">{t('history.why', uiLang)}</h2>
            </div>
            <p className="history-help">{t('history.why.hint', uiLang)}</p>
            {top.map((item, index) => {
              const title = historyTitle(displayItemLabel(item, uiLang));
              const why = whyFirst(item, rows, now, uiLang);
              return (
                <div key={item.id} className="why-row" data-why={item.id}>
                  <span className="rank-badge" aria-hidden="true">{index + 1}</span>
                  <div className="why-copy">
                    <p className="why-title">{title}</p>
                    <p className="sr-only">{title}: {why}</p>
                    <div className="why-pills" aria-hidden="true">
                      {why.split(' · ').map((part) => (
                        <span className="history-pill" key={part}>{part}</span>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        ) : null}
        <details className="history-card history-reject">
          <summary>
            <ChevronIcon />
            <span className="history-summary-title">{t('history.rejected', uiLang)}</span>
            <span className="history-count">{other.length}</span>
          </summary>
          <div className="history-reject-body">
            {other.length === 0 ? <p className="history-help">{t('history.empty', uiLang)}</p> : null}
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
    <article data-outcome={row.outcome} className="history-row">
      <div className="history-row-art">
        {src ? <FallbackImage src={src} alt="" className="content-photo" fallback={icon} /> : icon}
      </div>
      <h3 className="history-row-title">{label}</h3>
      <p className="history-meta">
        <span className="history-pill">{when(row.at, uiLang)}</span>
        <span className="history-pill">{methodLabel[row.method]}</span>
      </p>
    </article>
  );
}

function EmptySelectionsIcon() {
  return (
    <svg className="history-empty-icon" viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
      <circle cx="32" cy="32" r="22" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M22 33.5l6.2 6.2L42.5 25" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg className="history-chevron" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
