import { useLiveQuery } from 'dexie-react-hooks';
import { Bell, ChevronRight, Hand, History, ListChecks, Mic, NotebookPen, Settings, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ensureYamnet } from '../../audio/input/yamnetClassifier';
import { isVoiceMode, primeMic } from '../../audio/input/micStream';
import { unlockAudio } from '../../audio/output/player';
import { orderedDomainCategories } from '../../domain/categories';
import { readRunOverride } from '../../domain/flow/testOverride';
import { mr } from '../../domain/strings.mr';
import type { CategoryId, ResponseMode } from '../../domain/types';
import { useSettingsState } from '../../hooks/useSettings';
import { isSessionTouch, resolveResponseMode, setSessionTouch } from '../../storage/sessionMode';
import { enrollmentCount, getEnrollment } from '../../storage/enrollment';
import { listItems } from '../../storage/items';
import { listTodayCards } from '../../storage/today';
import { updateSettings } from '../../storage/settings';
import { Logo } from '../components/Logo';
import { CategoryArt, Illustration, itemArt } from '../components/CategoryArt';
import { TodayDrawer } from '../components/TodayDrawer';
import type { View } from '../navigation';

type HomeProps = {
  onNavigate: (view: View) => void;
  onStartCategory?: (categoryId: CategoryId) => void;
  onOpenFavorite?: (itemId: string) => void;
};

const modeCopy: Record<ResponseMode, string> = {
  voice: mr['mode.voice'],
  'voice-caregiver-confirm': mr['mode.voice'],
  touch: mr['mode.touch'],
  caregiver: mr['mode.caregiver'],
  partner: mr['mode.partner'],
};

const modeChoices: ResponseMode[] = ['partner', 'touch', 'voice-caregiver-confirm'];

export function Home({ onNavigate, onStartCategory, onOpenFavorite }: HomeProps) {
  const { settings, loaded } = useSettingsState();
  const [touchThisSession, setTouchThisSession] = useState(isSessionTouch);
  const [todayOpen, setTodayOpen] = useState(false);

  const today = useLiveQuery(() => listTodayCards('today'), []) ?? [];
  const items = useLiveQuery(() => listItems(), []) ?? [];
  const layout = settings.priorityLayout ?? 'preferences';
  const domains = orderedDomainCategories(layout);
  const favorites = (settings.favoriteIds ?? [])
    .map((id) => items.find((item) => item.id === id && !item.archived))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .slice(0, 4);
  const decision = settings.dailyDecision;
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
  const voice = isVoiceMode(activeMode);
  const touch = activeMode === 'touch';
  const StartIcon = voice ? Mic : touch ? Hand : Users;
  const startLabel = voice ? 'आवाजाने' : touch ? 'स्पर्शाने' : 'मदतीने';
  const offerVoiceAgain = loaded && touchThisSession && !override.mode && isVoiceMode(settings.responseMode);

  function begin(categoryId?: CategoryId) {
    unlockAudio();
    if (isVoiceMode(activeMode)) primeMic(settings.noiseSuppression, !override.testTiming);
    if (categoryId && onStartCategory) onStartCategory(categoryId);
    else onNavigate('communicate');
  }

  return (
    <div className="welcome" data-noise-suppression={settings.noiseSuppression ? 'on' : 'off'}
      data-yamnet={!loaded || !voice ? undefined : settings.yamnetEnabled === false ? 'disabled' : yamnetWarmup}>
      <header className="welcome-head">
        <h1><Logo size={34} />{mr.wordmark}</h1>
        <button onClick={() => onNavigate('settings')}>
          <Settings size={19} aria-hidden />{settings.personName} · {mr['nav.settings']}
        </button>
      </header>
      <main>
        <div>
          <h2>{mr['home.hello']}</h2>
          <p>{mr['home.ask']}</p>
        </div>
        <div className="mode-picker" role="group" aria-label={mr['home.mode.change']}>
          {modeChoices.map((mode, i) => {
            const selected = mode === activeMode || (mode === 'voice-caregiver-confirm' && voice);
            const Icon = [Users, Hand, Mic][i]!;
            return (
              <button key={mode} aria-pressed={selected} aria-label={modeCopy[mode]}
                onClick={() => {
                  setSessionTouch(false);
                  setTouchThisSession(false);
                  void updateSettings({ responseMode: mode });
                }}>
                {selected && <Icon size={19} aria-hidden />}{['मदतीने', 'स्पर्श', 'आवाज'][i]}
              </button>
            );
          })}
        </div>
        <span className="home-mode sr-only" data-mode-line={loaded ? 'loaded' : 'loading'} data-access={activeMode}>
          {modeCopy[activeMode]}
        </span>
        {voice && <p className="mode-info">प्रायोगिक · संवाद सुरू केल्यावर मायक्रोफोन वापरला जाईल.</p>}
        {settings.badDayMode && <p role="status">{mr['ui.badDayActive']}</p>}
        <button className="start-session" onClick={() => begin()} disabled={!loaded}>
          <StartIcon size={24} aria-hidden />{startLabel} {mr['prompt.start']}
        </button>
        {offerVoiceAgain && <button onClick={() => { setSessionTouch(false); setTouchThisSession(false); }}>
          {mr['voice.again']}
        </button>}
        {favorites.length >= 2 && (
          <section className="quick-picks" aria-label={mr['home.favorites']}>
            {favorites.map((item) => (
              <button key={item.id} onClick={() => { unlockAudio(); onOpenFavorite?.(item.id); }}>{item.labelMr}</button>
            ))}
          </section>
        )}
        <div className="domain-grid" data-layout={layout}>
          {domains.map((category) => (
            <button key={category.id} disabled={!loaded} onClick={() => begin(category.id)}>
              <CategoryArt id={category.id} />
              <span>{category.labelMr}<small aria-hidden="true">{category.supportMr}</small></span>
            </button>
          ))}
        </div>
        {decision && decision.choices.length >= 2 && !settings.badDayMode && (
          <button className="daily-question" disabled={!loaded} onClick={() => begin('decision')}>
            <span><small>{mr['decision.section']}</small>{decision.prompt}</span>
            <ChevronRight aria-hidden size={23} />
            <span className="daily-options">
              {decision.choices.map((choice) => {
                const art = itemArt(choice.text);
                return <span key={choice.id}>{art && <Illustration file={art} />}{choice.text}</span>;
              })}
              <span>{mr['decision.none']}</span>
            </span>
          </button>
        )}
        <section className="house-tools">
          <p id="bell-note">{mr['home.bell.note']}</p>
          <div className="quick-picks">
            <button aria-pressed={settings.badDayMode} onClick={() => void updateSettings({ badDayMode: !settings.badDayMode })}>
              {mr['badDay.toggle']}
            </button>
            <button onClick={() => onNavigate('inventory')}>{mr['nav.inventory']}</button>
            {today.length > 0 && !settings.badDayMode && <button onClick={() => begin('today')}>{mr['ui.startToday']}</button>}
            {voice && <button data-enrollment-count={enrolled} onClick={() => onNavigate('enrollment')}>
              {enrolled >= 5 ? `${mr['enroll.home']} · ${enrolled}` : mr['enroll.need']}
            </button>}
          </div>
        </section>
        <footer>{mr.footer}</footer>
      </main>
      <nav className="utility" aria-label="घरची साधनं">
        <button onClick={() => setTodayOpen(true)}><NotebookPen aria-hidden />{mr['today.drawer']}</button>
        <button onClick={() => onNavigate('directGuess')}><ListChecks aria-hidden />{mr['nav.guess']}</button>
        <button onClick={() => onNavigate('history')}><History aria-hidden />{mr['nav.history']}</button>
        <button aria-describedby="bell-note" onClick={() => begin('urgent')}><Bell aria-hidden />{mr['home.bell']}</button>
      </nav>
      {todayOpen && <TodayDrawer open onClose={() => setTodayOpen(false)} />}
    </div>
  );
}
