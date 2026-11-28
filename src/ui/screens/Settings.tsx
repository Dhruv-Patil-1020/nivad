import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Input, Label, TextField } from 'react-aria-components';
import { mr } from '../../domain/strings.mr';
import { useSettings } from '../../hooks/useSettings';
import { resetDemoData } from '../../storage/items';
import { updateSettings } from '../../storage/settings';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ErrorBanner } from '../components/ErrorBanner';

type SettingsProps = {
  onBack: () => void;
};

export function SettingsScreen({ onBack }: SettingsProps) {
  const settings = useSettings();
  const [draft, setDraft] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = draft ?? settings.personName;

  async function saveName() {
    const personName = name.trim();
    if (!personName) {
      setError(mr['editor.name-required']);
      return;
    }
    setError(null);
    try {
      await updateSettings({ personName });
      setDraft(null);
    } catch {
      setError(mr['err.storage']);
    }
  }

  async function refill() {
    setConfirming(false);
    try {
      await resetDemoData();
    } catch {
      setError(mr['err.storage']);
    }
  }

  return (
    <AppShell personName={settings.personName} announcement={mr['nav.settings']}>
      <div className="flex flex-col gap-6 py-6">
        <BigButton variant="ghost" size="caregiver-sm" icon={ArrowLeft} onPress={onBack}>
          {mr['nav.back']}
        </BigButton>
        <h2 className="text-heading font-[650]">{mr['nav.settings']}</h2>
        {error ? (
          <ErrorBanner message={error} nextStep={mr['editor.save']} english="Could not save the settings." />
        ) : null}
        <TextField value={name} onChange={setDraft} className="flex flex-col gap-2">
          <Label className="text-body font-[600]">{mr['settings.person']}</Label>
          <Input className="min-h-14 rounded-control border border-control-border bg-surface px-4 text-body-lg" />
        </TextField>
        <BigButton onPress={() => void saveName()}>{mr['editor.save']}</BigButton>
        <BigButton variant="secondary" onPress={() => setConfirming(true)}>
          {mr['settings.reset-demo']}
        </BigButton>
      </div>
      <ConfirmDialog
        isOpen={confirming}
        title={mr['settings.reset-title']}
        body={mr['settings.reset-body']}
        confirmLabel={mr['settings.reset-demo']}
        cancelLabel={mr['editor.cancel']}
        onConfirm={() => {
          void refill();
        }}
        onCancel={() => setConfirming(false)}
      />
    </AppShell>
  );
}
