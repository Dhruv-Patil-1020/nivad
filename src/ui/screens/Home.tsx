import { useLiveQuery } from 'dexie-react-hooks';
import { AudioLines, History, ListChecks, Mic, Package, Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ensureYamnet } from '../../audio/input/yamnetClassifier';
import { photosShown } from '../../domain/photos';
import { isVoiceMode, primeMic } from '../../audio/input/micStream';
import { unlockAudio } from '../../audio/output/player';
import { categories } from '../../domain/categories';
import { readRunOverride } from '../../domain/flow/testOverride';
import { mr } from '../../domain/strings.mr';
import type { CategoryId, ResponseMode } from '../../domain/types';
import { useSettingsState } from '../../hooks/useSettings';
import { isSessionTouch, resolveResponseMode, setSessionTouch } from '../../storage/sessionMode';
import { enrollmentCount, getEnrollment } from '../../storage/enrollment';
import { listTodayCards } from '../../storage/today';
import { updateSettings } from '../../storage/settings';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';
import { CategoryArt } from '../components/CategoryArt';
import { TodayDrawer } from '../components/TodayDrawer';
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
  urgent: 'home-card-urgent',
  today: 'home-card-today',
  heard: 'home-card-heard',
  body: 'home-card-body',
  needs: 'home-card-needs',
  person: 'home-card-person',
};

export function Home({ onNavigate, onStartCategory }: HomeProps) {
  const { settings, loaded } = useSettingsState();
  const [touchThisSession, setTouchThisSession] = useState(isSessionTouch);
  const [todayOpen, setTodayOpen] = useState(false);
  const pictures = photosShown(settings);
  const today = useLiveQuery(() => listTodayCards('today'), []) ?? [];
  const enrollment = useLiveQuery(() => getEnrollment(), []);
  const enrolled = enrollmentCount(enrollment ?? null);
  const override = readRunOverride(window.location.search);
  const activeMode = resolveResponseMode(override.mode, settings.responseMode);
  const [yamnetWarmup, setYamnetWarmup] = useState<'idle' | 'ready' | 'unavailable'>('idle');
  const warmYamnet = loaded && isVoiceMode(activeMode) && settings.yamnetEnabled !== false;
  useEffect(() => {
    if (!warmYamnet) return undefined;
    let cancel = false;
    void ensureYamnet().then((status) => {
      if (!cancel) setYamnetWarmup(status);
    });
    return () => {
      cancel = true;
    };
  }, [warmYamnet]);
  const modeLine = !loaded
    ? ''
    : settings.calibration
      ? `${modeCopy[activeMode]} · ${mr['mode.calibrated']}`
      : modeCopy[activeMode];
  const offerVoiceAgain = loaded && touchThisSession && !override.mode && isVoiceMode(settings.responseMode);

  function begin(categoryId?: CategoryId) {
    unlockAudio();
    if (isVoiceMode(activeMode)) primeMic(settings.noiseSuppression, !override.testTiming);
    if (categoryId && onStartCategory) onStartCategory(categoryId);
    else onNavigate('communicate');
  }

  return (
    <AppShell personName={settings.personName} wide>
      <div
        className="home-screen"
        data-noise-suppression={settings.noiseSuppression ? 'on' : 'off'}
        data-yamnet={
          !loaded || !isVoiceMode(activeMode)
            ? undefined
            : settings.yamnetEnabled === false
              ? 'disabled'
              : yamnetWarmup
        }
      >
        <div className="home-lead">
          <div className="home-greet">
            <p className="home-hello">नमस्कार {settings.personName}</p>
            <p className="home-ask">{mr['ui.start']}</p>
            <p className="home-mode" data-mode-line={loaded ? 'loaded' : 'loading'}>
              {modeLine}
            </p>
            <button
              type="button"
              className="home-enroll"
              data-enrollment-count={enrolled}
              onClick={() => onNavigate('enrollment')}
            >
              {enrolled >= 5 ? `${mr['enroll.home']} · ${enrolled}` : mr['enroll.need']}
            </button>
          </div>
          <BigButton variant="primary" size="person" icon={AudioLines} className="home-start w-full" onPress={() => begin()}>
            {mr['prompt.start']}
          </BigButton>
          <section className="home-today">
            <div className="home-today-copy">
              <h2>{mr['ui.addToday']}</h2>
              <span className="home-count">{today.length.toLocaleString('mr-IN-u-nu-deva')} {mr['ui.cards']}</span>
            </div>
            {today[0] ? <p dir="auto">{today[0].text}</p> : null}
            <div className="home-tools">
              {today.length > 0 && !settings.badDayMode ? (
                <BigButton variant="secondary" size="caregiver-sm" onPress={() => begin('today')}>
                  {mr['ui.startToday']}
                </BigButton>
              ) : null}
              <BigButton variant="ghost" size="caregiver-sm" onPress={() => setTodayOpen(true)}>
                {mr['today.drawer']}
              </BigButton>
            </div>
          </section>
          <div className="home-tools">
            <BigButton
              variant={settings.badDayMode ? 'primary' : 'secondary'}
              size="caregiver"
              className="home-bad-day w-full"
              ariaPressed={settings.badDayMode}
              onPress={() => {
                void updateSettings({ badDayMode: !settings.badDayMode });
              }}
            >
              {mr['badDay.toggle']}
            </BigButton>
            <p className="home-bad-day-note">
              {settings.badDayMode ? `${mr['ui.badDayActive']} · ` : ''}{mr['ui.badDayTiming']}
            </p>
          </div>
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
              onClick={() => begin(category.id)}
            >
              <span className="home-card-art">
                <CategoryArt id={category.id} showPhoto={pictures} />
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
      {todayOpen ? <TodayDrawer open onClose={() => setTodayOpen(false)} /> : null}
    </AppShell>
  );
}
