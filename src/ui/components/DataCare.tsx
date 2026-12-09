import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { traceStats, traceSummaryLine } from '../../domain/traceStats';
import { mr } from '../../domain/strings.mr';
import { exportBackupJson, importBackup } from '../../storage/backup';
import { clearTraces, exportTracesJson, listTraces } from '../../storage/traces';
import { BigButton } from './BigButton';
import { ErrorBanner } from './ErrorBanner';
import { downloadText } from '../downloadText';

export function DataCare() {
  const fileRef = useRef<HTMLInputElement>(null);
  const traces = useLiveQuery(() => listTraces(), []) ?? [];
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const summary = traces.length === 0 ? mr['settings.traces.empty'] : traceSummaryLine(traceStats(traces));

  async function exportBackup() {
    setError(null);
    try {
      downloadText('nivad-backup.json', await exportBackupJson());
      setNotice(mr['settings.backup.saved']);
    } catch {
      setNotice(null);
      setError(mr['settings.backup.failed']);
    }
  }

  async function importFile(file: File) {
    setError(null);
    setNotice(null);
    try {
      await importBackup(await file.text());
      setNotice(mr['settings.backup.restored']);
    } catch {
      setNotice(null);
      setError(mr['settings.backup.failed']);
    }
  }

  async function exportTraceFile() {
    setError(null);
    try {
      downloadText('nivad-traces.json', await exportTracesJson());
      setNotice(mr['settings.traces.saved']);
    } catch {
      setNotice(null);
      setError(mr['err.storage']);
    }
  }

  async function removeTraces() {
    setError(null);
    try {
      await clearTraces();
      setNotice(mr['settings.traces.cleared']);
    } catch {
      setNotice(null);
      setError(mr['err.storage']);
    }
  }

  return (
    <>
      <section className="support-card flex min-w-0 flex-col gap-3">
        <h3 className="text-body-lg font-[700]">{mr['settings.backup.heading']}</h3>
        <p className="text-caption text-ink-muted">{mr['settings.backup.hint']}</p>
        <p className="text-caption text-ink-muted">{mr['settings.backup.privacy']}</p>
        {error ? <ErrorBanner message={error} nextStep={mr['settings.backup.retry']} /> : null}
        {notice ? (
          <p role="status" className="text-body">
            {notice}
          </p>
        ) : null}
        <BigButton variant="secondary" onPress={() => void exportBackup()}>
          {mr['settings.backup.export']}
        </BigButton>
        <BigButton variant="secondary" onPress={() => fileRef.current?.click()}>
          {mr['settings.backup.import']}
        </BigButton>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void importFile(file);
          }}
        />
      </section>
      <section className="support-card flex min-w-0 flex-col gap-3" data-diagnostics="traces">
        <h3 className="text-body-lg font-[700]">{mr['settings.traces.heading']}</h3>
        <p className="text-caption text-ink-muted">{mr['settings.traces.hint']}</p>
        <p data-testid="trace-summary" className="text-body">
          {summary}
        </p>
        <BigButton variant="secondary" onPress={() => void exportTraceFile()}>
          {mr['settings.traces.export']}
        </BigButton>
        <BigButton variant="secondary" onPress={() => void removeTraces()}>
          {mr['settings.traces.clear']}
        </BigButton>
      </section>
    </>
  );
}
