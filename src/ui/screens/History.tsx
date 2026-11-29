import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft } from 'lucide-react';
import { rankItems, whyFirst } from '../../domain/ranking';
import { mr } from '../../domain/strings.mr';
import type { Item, Selection, SelectionMethod } from '../../domain/types';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { useSettings } from '../../hooks/useSettings';
import { listSelections } from '../../storage/history';
import { listItems } from '../../storage/items';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';
import { iconFor } from '../icons';
import { resolvePublicPath } from '../publicUrl';

type HistoryProps = {
  onBack: () => void;
};

const methodLabel: Record<SelectionMethod, string> = {
  touch: mr['history.touch'],
  voice: mr['history.voice'],
  caregiver: mr['history.caregiver'],
};

function when(epochMs: number): string {
  return new Date(epochMs).toLocaleTimeString('mr-IN', { hour: '2-digit', minute: '2-digit' });
}

function startOfToday(now: Date): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

export function HistoryScreen({ onBack }: HistoryProps) {
  const settings = useSettings();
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
    <AppShell personName={settings.personName} announcement={mr['nav.history']}>
      <div className="flex flex-col gap-8 py-6">
        <BigButton variant="ghost" size="caregiver-sm" icon={ArrowLeft} onPress={onBack}>
          {mr['nav.back']}
        </BigButton>
        <section aria-label={mr['history.confirmed']} className="flex flex-col gap-3">
          <h2 className="text-heading font-[650]">{mr['history.confirmed']}</h2>
          {today.length === 0 ? <p className="text-body text-ink-muted">{mr['history.empty']}</p> : null}
          {today.map((row) => (
            <HistoryRow key={row.id} row={row} item={byId.get(row.itemId)} />
          ))}
        </section>
        {top.length > 0 ? (
          <section aria-label={mr['history.why']} className="flex flex-col gap-2">
            <h2 className="text-heading font-[650]">{mr['history.why']}</h2>
            {top.map((item) => (
              <p key={item.id} data-why={item.id} className="text-body">
                {item.labelMr}: {whyFirst(item, rows, now)}
              </p>
            ))}
          </section>
        ) : null}
        <details className="flex flex-col gap-3">
          <summary className="cursor-pointer text-heading font-[650]">{mr['history.rejected']}</summary>
          <div className="mt-3 flex flex-col gap-3">
            {other.length === 0 ? <p className="text-body text-ink-muted">{mr['history.empty']}</p> : null}
            {other.map((row) => (
              <HistoryRow key={row.id} row={row} item={byId.get(row.itemId)} />
            ))}
          </div>
        </details>
      </div>
    </AppShell>
  );
}

function HistoryRow({ row, item }: { row: Selection; item: Item | undefined }) {
  const blobUrl = useBlobUrl(item?.photo);
  const src = blobUrl ?? (item?.seedPhotoUrl ? resolvePublicPath(item.seedPhotoUrl) : undefined);
  const Icon = iconFor(item?.icon);
  const label = item?.labelMr ?? row.itemId;
  return (
    <article data-outcome={row.outcome} className="flex items-center gap-3 rounded-control border border-line bg-surface px-4 py-3">
      <div className="flex size-[72px] shrink-0 items-center justify-center overflow-hidden rounded-control bg-surface-sunk">
        {src ? (
          <img src={src} alt={label} className="h-full w-full object-contain" />
        ) : (
          <Icon aria-hidden="true" size={32} className="text-ink-muted" />
        )}
      </div>
      <h3 className="min-w-0 flex-1 text-body-lg font-[650]">{label}</h3>
      <p className="text-body text-ink-muted">
        {when(row.at)} · {methodLabel[row.method]}
      </p>
    </article>
  );
}
