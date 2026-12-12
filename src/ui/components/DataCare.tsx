import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { t } from '../../domain/i18n';
import { traceStats, traceSummaryLine } from '../../domain/traceStats';
import type { UiLang } from '../../domain/types';
import { useUiLang } from '../../hooks/useSettings';
import { exportBackupJson, importBackup } from '../../storage/backup';
import { clearTraces, exportTracesJson, listTraces } from '../../storage/traces';
import { BigButton } from './BigButton';
import { ErrorBanner } from './ErrorBanner';
import { downloadText } from '../downloadText';

export function DataCare({ uiLang }: { uiLang?: UiLang } = {}) {
  const activeLang = useUiLang();
  const lang = uiLang ?? activeLang;
  const fileRef = useRef<HTMLInputElement>(null);
  const traces = useLiveQuery(() => listTraces(), []) ?? [];
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const summary = traces.length === 0 ? t('settings.traces.empty', lang) : traceSummaryLine(traceStats(traces), lang);

  async function exportBackup() {
    setError(null);
    try {
      downloadText('nivad-backup.json', await exportBackupJson());
      setNotice(t('settings.backup.saved', lang));
    } catch {
      setNotice(null);
      setError(t('settings.backup.failed', lang));
    }
  }

  async function importFile(file: File) {
    setError(null);
    setNotice(null);
    try {
      await importBackup(await file.text());
      setNotice(t('settings.backup.restored', lang));
    } catch {
      setNotice(null);
      setError(t('settings.backup.failed', lang));
    }
  }

  async function exportTraceFile() {
    setError(null);
    try {
      downloadText('nivad-traces.json', await exportTracesJson());
      setNotice(t('settings.traces.saved', lang));
    } catch {
      setNotice(null);
      setError(t('err.storage', lang));
    }
  }

  async function removeTraces() {
    setError(null);
    try {
      await clearTraces();
      setNotice(t('settings.traces.cleared', lang));
    } catch {
      setNotice(null);
      setError(t('err.storage', lang));
    }
  }

  return (
    <>
      <section className="support-card flex min-w-0 flex-col gap-3">
        <h3 className="text-body-lg font-[700]">{t('settings.backup.heading', lang)}</h3>
        <p className="text-caption text-ink-muted">{t('settings.backup.hint', lang)}</p>
        <p className="text-caption text-ink-muted">{t('settings.backup.privacy', lang)}</p>
        {error ? <ErrorBanner message={error} nextStep={t('settings.backup.retry', lang)} /> : null}
        {notice ? (
          <p role="status" className="text-body">
            {notice}
          </p>
        ) : null}
        <BigButton variant="secondary" onPress={() => void exportBackup()}>
          {t('settings.backup.export', lang)}
        </BigButton>
        <BigButton variant="secondary" onPress={() => fileRef.current?.click()}>
          {t('settings.backup.import', lang)}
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
        <h3 className="text-body-lg font-[700]">{t('settings.traces.heading', lang)}</h3>
        <p className="text-caption text-ink-muted">{t('settings.traces.hint', lang)}</p>
        <p data-testid="trace-summary" className="text-body">
          {summary}
        </p>
        <BigButton variant="secondary" onPress={() => void exportTraceFile()}>
          {t('settings.traces.export', lang)}
        </BigButton>
        <BigButton variant="secondary" onPress={() => void removeTraces()}>
          {t('settings.traces.clear', lang)}
        </BigButton>
      </section>
    </>
  );
}
