import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft } from 'lucide-react';
import { mr } from '../../domain/strings.mr';
import type { Selection, SelectionMethod } from '../../domain/types';
import { useSettings } from '../../hooks/useSettings';
import { listSelections } from '../../storage/history';
import { listItems } from '../../storage/items';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';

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

export function HistoryScreen({ onBack }: HistoryProps) {
  const settings = useSettings();
  const selections = useLiveQuery(() => listSelections(), []);
  const items = useLiveQuery(() => listItems(), []);
  const labels = new Map((items ?? []).map((item) => [item.id, item.labelMr]));
  const rows = selections ?? [];
  const confirmed = rows.filter((row) => row.outcome === 'confirmed');
  const other = rows.filter((row) => row.outcome !== 'confirmed');

  return (
    <AppShell personName={settings.personName} announcement={mr['nav.history']}>
      <div className="flex flex-col gap-8 py-6">
        <BigButton variant="ghost" size="caregiver-sm" icon={ArrowLeft} onPress={onBack}>
          {mr['nav.back']}
        </BigButton>
        <section aria-label={mr['history.confirmed']} className="flex flex-col gap-3">
          <h2 className="text-heading font-[650]">{mr['history.confirmed']}</h2>
          {confirmed.length === 0 ? <p className="text-body text-ink-muted">{mr['history.empty']}</p> : null}
          {confirmed.map((row) => (
            <HistoryRow key={row.id} row={row} label={labels.get(row.itemId) ?? row.itemId} />
          ))}
        </section>
        <section aria-label={mr['history.other']} className="flex flex-col gap-3">
          <h2 className="text-heading font-[650]">{mr['history.other']}</h2>
          {other.length === 0 ? <p className="text-body text-ink-muted">{mr['history.empty']}</p> : null}
          {other.map((row) => (
            <HistoryRow key={row.id} row={row} label={labels.get(row.itemId) ?? row.itemId} />
          ))}
        </section>
      </div>
    </AppShell>
  );
}

function HistoryRow({ row, label }: { row: Selection; label: string }) {
  return (
    <article data-outcome={row.outcome} className="flex items-center justify-between gap-3 rounded-control border border-line bg-surface px-4 py-3">
      <h3 className="text-body-lg font-[650]">{label}</h3>
      <p className="text-body text-ink-muted">
        {when(row.at)} · {methodLabel[row.method]}
      </p>
    </article>
  );
}
