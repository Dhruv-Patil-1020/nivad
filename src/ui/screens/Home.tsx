import { History, ListChecks, Package, Play, Settings } from 'lucide-react';
import { mr } from '../../domain/strings.mr';
import { useSettings } from '../../hooks/useSettings';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';
import type { View } from '../navigation';

type HomeProps = {
  onNavigate: (view: View) => void;
};

export function Home({ onNavigate }: HomeProps) {
  const settings = useSettings();
  return (
    <AppShell personName={settings.personName}>
      <div className="flex flex-col gap-6 py-8">
        <BigButton
          variant="primary"
          size="caregiver"
          icon={Play}
          className="w-full"
          style={{ minHeight: '72px' }}
          onPress={() => onNavigate('communicate')}
        >
          {mr['prompt.start']}
        </BigButton>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <BigButton
            variant="secondary"
            size="caregiver-sm"
            icon={Package}
            className="w-full"
            onPress={() => onNavigate('inventory')}
          >
            {mr['nav.inventory']}
          </BigButton>
          <BigButton
            variant="secondary"
            size="caregiver-sm"
            icon={History}
            className="w-full"
            onPress={() => onNavigate('history')}
          >
            {mr['nav.history']}
          </BigButton>
          <BigButton
            variant="secondary"
            size="caregiver-sm"
            icon={Settings}
            className="w-full"
            onPress={() => onNavigate('settings')}
          >
            {mr['nav.settings']}
          </BigButton>
          <BigButton
            variant="secondary"
            size="caregiver-sm"
            icon={ListChecks}
            className="w-full"
            onPress={() => onNavigate('directGuess')}
          >
            {mr['nav.guess']}
          </BigButton>
        </div>
        <p className="text-center text-caption text-ink-muted">{mr['mode.voice-care']}</p>
      </div>
    </AppShell>
  );
}
