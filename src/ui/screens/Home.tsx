import { AudioLines, History, ListChecks, Mic, Package, Settings } from 'lucide-react';
import { useState } from 'react';
import { isVoiceMode, primeMic } from '../../audio/input/micStream';
import { unlockAudio } from '../../audio/output/player';
import { categories } from '../../domain/categories';
import { readRunOverride } from '../../domain/flow/testOverride';
import { mr } from '../../domain/strings.mr';
import type { CategoryId, ResponseMode } from '../../domain/types';
import { useSettingsState } from '../../hooks/useSettings';
import { isSessionTouch, resolveResponseMode, setSessionTouch } from '../../storage/sessionMode';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';
import { CategoryArt } from '../components/CategoryArt';
import { VoiceStage } from '../components/VoiceStage';
import type { View } from '../navigation';

type HomeProps = {
  onNavigate: (view: View) => void;
  onStartCategory?: (categoryId: CategoryId) => void;
};

const modeCopy: Record<ResponseMode, string> = {
  voice: mr['mode.voice'],
  'voice-caregiver-confirm': mr['mode.voice-care'],
  touch: mr['mode.touch'],
  caregiver: mr['mode.caregiver'],
};

const band: Record<CategoryId, string> = {
  use: 'home-card-use',
  food: 'home-card-food',
  body: 'home-card-body',
  person: 'home-card-person',
};

export function Home({ onNavigate, onStartCategory }: HomeProps) {
  const { settings, loaded } = useSettingsState();
  const [touchThisSession, setTouchThisSession] = useState(isSessionTouch);
  const override = readRunOverride(window.location.search);
  const activeMode = resolveResponseMode(override.mode, settings.responseMode);
  const modeLine = !loaded
    ? ''
    : settings.calibration
      ? `${modeCopy[activeMode]} · ${mr['mode.calibrated']}`
      : modeCopy[activeMode];
  const offerVoiceAgain = loaded && touchThisSession && !override.mode && isVoiceMode(settings.responseMode);

  function start() {
    unlockAudio();
    if (isVoiceMode(activeMode)) primeMic(settings.noiseSuppression);
    onNavigate('communicate');
  }

  return (
    <AppShell personName={settings.personName} wide>
      <div className="home-screen" data-noise-suppression={settings.noiseSuppression ? 'on' : 'off'}>
        <div className="home-lead">
          <VoiceStage state="idle" />
          <div className="home-greet">
            <p className="home-hello">नमस्कार {settings.personName}</p>
            <p className="home-ask">आज काय हवंय?</p>
            <p className="home-mode" data-mode-line={loaded ? 'loaded' : 'loading'}>
              {modeLine}
            </p>
          </div>
          <BigButton variant="primary" size="person" icon={AudioLines} className="home-start w-full" onPress={start}>
            {mr['prompt.start']}
          </BigButton>
          {offerVoiceAgain ? (
            <BigButton
              variant="secondary"
              size="caregiver"
              icon={Mic}
              className="w-full"
              onPress={() => {
                setSessionTouch(false);
                setTouchThisSession(false);
              }}
            >
              {mr['voice.again']}
            </BigButton>
          ) : null}
        </div>
        <div className="home-grid">
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              className={`home-card ${band[category.id]}`}
              onClick={() => (onStartCategory ? onStartCategory(category.id) : start())}
            >
              <span className="home-card-art">
                <CategoryArt id={category.id} />
              </span>
              <span className="home-card-label">{category.labelMr}</span>
            </button>
          ))}
        </div>
        <div className="home-quiet">
          <BigButton variant="secondary" size="caregiver-sm" icon={Package} onPress={() => onNavigate('inventory')}>
            {mr['nav.inventory']}
          </BigButton>
          <BigButton variant="secondary" size="caregiver-sm" icon={ListChecks} onPress={() => onNavigate('directGuess')}>
            {mr['nav.guess']}
          </BigButton>
          <BigButton variant="secondary" size="caregiver-sm" icon={Settings} onPress={() => onNavigate('settings')}>
            {mr['nav.settings']}
          </BigButton>
          <BigButton variant="secondary" size="caregiver-sm" icon={History} onPress={() => onNavigate('history')}>
            {mr['nav.history']}
          </BigButton>
        </div>
      </div>
    </AppShell>
  );
}
