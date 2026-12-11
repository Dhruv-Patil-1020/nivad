import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, Hand, History, ListChecks, Mic, NotebookPen, Settings, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ensureYamnet } from '../../audio/input/yamnetClassifier';
import { isVoiceMode, primeMic } from '../../audio/input/micStream';
import { unlockAudio } from '../../audio/output/player';
import { orderedDomainCategories } from '../../domain/categories';
import { isListedItem } from '../../domain/domains';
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

const homeModes: { mode: ResponseMode; label: string; hint: string }[] = [
  {
    mode: 'partner',
    label: 'मदतीने',
    hint: 'फोन पर्याय वाचतो; खूण केल्यावर तुम्ही टॅप करा.',
  },
  {
    mode: 'voice-caregiver-confirm',
    label: "आवाजाने ('हा')",
    hint: "शांत खोलीत फोन स्वतः 'हा' ओळखतो; शेवटी तुम्ही खात्री करा.",
  },
];

export function Home({ onNavigate, onStartCategory, onOpenFavorite }: HomeProps) {
  const { settings, loaded } = useSettingsState();
  const [touchThisSession, setTouchThisSession] = useState(isSessionTouch);
  const [todayOpen, setTodayOpen] = useState(false);

  const todayQuery = useLiveQuery(() => listTodayCards('today'), []);
  const today = todayQuery ?? [];
  const items = useLiveQuery(() => listItems(), []) ?? [];
  const layout = settings.priorityLayout ?? 'preferences';
  const domains = orderedDomainCategories(layout);
  const favorites = (settings.favoriteIds ?? [])
    .map((id) => items.find((item) => item.id === id && !item.archived && isListedItem(item)))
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
        <button className="settings-gear" aria-label={mr['nav.settings']} onClick={() => onNavigate('settings')}>
          <Settings size={22} aria-hidden />
        </button>
      </header>
      <main>
        <div>
          <h2>{mr['home.hello']}</h2>
          <p>{mr['home.ask']}</p>
        </div>
        <div className="mode-picker" role="group" aria-label={mr['home.mode.change']}>
          {homeModes.map((choice) => {
            const selected = choice.mode === activeMode || (choice.mode === 'voice-caregiver-confirm' && voice);
            const Icon = choice.mode === 'partner' ? Users : Mic;
            return (
              <button key={choice.mode} aria-pressed={selected} aria-label={modeCopy[choice.mode]}
                onClick={() => {
                  setSessionTouch(false);
                  setTouchThisSession(false);
                  void updateSettings({ responseMode: choice.mode });
                }}>
                {selected && <Icon size={19} aria-hidden />}{choice.label}
              </button>
            );
          })}
        </div>
        <p className="mode-hint">{voice ? homeModes[1]!.hint : touch ? mr['mode.explain.touch'] : homeModes[0]!.hint}</p>
        <span className="home-mode sr-only" data-mode-line={loaded ? 'loaded' : 'loading'} data-access={activeMode}>
          {modeCopy[activeMode]}
        </span>
        {settings.badDayMode && <p role="status">{mr['ui.badDayActive']}</p>}
        <button className="start-session" onPointerDown={() => unlockAudio()} onClick={() => begin()} disabled={!loaded}>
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
          {domains.map((category) => {
            const stories = category.id === 'say';
            const support = stories
              ? today.length > 0
                ? `आजच्या ${today.length.toLocaleString('mr-IN-u-nu-deva')} गोष्टी`
                : mr['today.emptyVoice']
              : category.supportMr;
            return (
              <button
                key={category.id}
                disabled={!loaded || (stories && todayQuery === undefined)}
                onPointerDown={() => unlockAudio()}
                onClick={() => {
                  if (!stories) {
                    begin(category.id);
                    return;
                  }
                  if (today.length > 0) begin('say');
                  else setTodayOpen(true);
                }}
              >
                <CategoryArt id={category.id} />
                <span>
                  {category.labelMr}
                  <small className={stories ? 'story-count' : undefined} aria-hidden={stories ? undefined : true}>{support}</small>
                </span>
              </button>
            );
          })}
        </div>
        {decision && decision.choices.length >= 2 && !settings.badDayMode && (
          <button className="daily-question" disabled={!loaded} onPointerDown={() => unlockAudio()} onClick={() => begin('decision')}>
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
          <div className="quick-picks">
            <button aria-pressed={settings.badDayMode} onClick={() => void updateSettings({ badDayMode: !settings.badDayMode })}>
              {mr['badDay.toggle']}
            </button>
            <button onClick={() => onNavigate('inventory')}>{mr['nav.inventory']}</button>
            {today.length > 0 && !settings.badDayMode && <button onPointerDown={() => unlockAudio()} onClick={() => begin('today')}>{mr['ui.startToday']}</button>}
            {voice && <button data-enrollment-count={enrolled} onClick={() => onNavigate('enrollment')}>
              {enrolled >= 5 ? `${mr['enroll.home']} · ${enrolled}` : mr['enroll.need']}
            </button>}
          </div>
        </section>
        <footer>{mr.footer}</footer>
      </main>
      <nav className="utility" aria-label="घरची साधनं">
        <button onClick={() => setTodayOpen(true)}><NotebookPen aria-hidden />{mr['today.dock']}</button>
        <button onClick={() => onNavigate('directGuess')}><ListChecks aria-hidden />{mr['nav.guess']}</button>
        <button onClick={() => onNavigate('history')}><History aria-hidden />{mr['nav.history']}</button>
      </nav>
      {todayOpen && <TodayDrawer open onClose={() => setTodayOpen(false)} />}
    </div>
  );
}
