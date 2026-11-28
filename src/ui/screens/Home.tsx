import { History, ListChecks, Package, Play, Settings } from 'lucide-react';
import { isVoiceMode, primeMic } from '../../audio/input/micStream';
import { unlockAudio } from '../../audio/output/player';
import { readRunOverride } from '../../domain/flow/testOverride';
import { mr } from '../../domain/strings.mr';
import type { ResponseMode } from '../../domain/types';
import { useSettings } from '../../hooks/useSettings';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';
import type { View } from '../navigation';

type HomeProps = {
  onNavigate: (view: View) => void;
};

const modeCopy: Record<ResponseMode, string> = {
  voice: mr['mode.voice'],
  'voice-caregiver-confirm': mr['mode.voice-care'],
  touch: mr['mode.touch'],
  caregiver: mr['mode.caregiver'],
};

export function Home({ onNavigate }: HomeProps) {
  const settings = useSettings();
  const modeLine = settings.calibration
    ? `${modeCopy[settings.responseMode]} · ${mr['mode.calibrated']}`
    : modeCopy[settings.responseMode];
  return (
    <AppShell personName={settings.personName}>
      <div className="flex flex-col gap-6 py-8" data-noise-suppression={settings.noiseSuppression ? 'on' : 'off'}>
        <BigButton
          variant="primary"
          size="caregiver"
          icon={Play}
          className="w-full"
          style={{ minHeight: '72px' }}
          onPress={() => {
            unlockAudio();
            const override = readRunOverride(window.location.search);
            const mode = override.mode ?? settings.responseMode;
            if (isVoiceMode(mode)) primeMic(settings.noiseSuppression);
            onNavigate('communicate');
          }}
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
        <p className="text-center text-caption text-ink-muted">{modeLine}</p>
      </div>
    </AppShell>
  );
}
