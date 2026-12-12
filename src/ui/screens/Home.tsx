import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, Hand, History, ListChecks, Mic, NotebookPen, Settings, Users, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ensureYamnet } from '../../audio/input/yamnetClassifier';
import { isVoiceMode, primeMic } from '../../audio/input/micStream';
import { unlockAudio } from '../../audio/output/player';
import { orderedDomainCategories } from '../../domain/categories';
import { isListedItem } from '../../domain/domains';
import { readRunOverride } from '../../domain/flow/testOverride';
import { displayDecisionChoice, displayDecisionPrompt, displayItemLabel, t } from '../../domain/i18n';
import type { CategoryId, ResponseMode, UiLang } from '../../domain/types';
import { useSettingsState, useUiLang } from '../../hooks/useSettings';
import { isSessionTouch, resolveResponseMode, setSessionTouch } from '../../storage/sessionMode';
import { enrollmentCount, getEnrollment } from '../../storage/enrollment';
import { listItems } from '../../storage/items';
import { listTodayCards } from '../../storage/today';
import { updateSettings } from '../../storage/settings';
import { offlineReady } from '../../offline';
import { Logo } from '../components/Logo';
import { CategoryArt, Illustration, itemArt } from '../components/CategoryArt';
import { TodayDrawer } from '../components/TodayDrawer';
import type { View } from '../navigation';

type HomeProps = {
  onNavigate: (view: View) => void;
  onStartCategory?: (categoryId: CategoryId) => void;
  onOpenFavorite?: (itemId: string) => void;
};

function modeLabelMap(lang: UiLang): Record<ResponseMode, string> {
  return {
    voice: t('mode.voice', lang),
    'voice-caregiver-confirm': t('mode.voice', lang),
    touch: t('mode.touch', lang),
    caregiver: t('mode.caregiver', lang),
    partner: t('mode.partner', lang),
  };
}

function homeModeChoices(lang: UiLang): { mode: ResponseMode; label: string; hint: string }[] {
  if (lang === 'en') {
    return [
      {
        mode: 'partner',
        label: 'Partner assisted',
        hint: 'Phone reads options aloud; you tap when they signal.',
      },
      {
        mode: 'voice-caregiver-confirm',
        label: "Voice ('Ha')",
        hint: "In a quiet room, the phone detects 'Ha' on its own; you confirm at the end.",
      },
    ];
  }
  return [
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
}

export function Home({ onNavigate, onStartCategory, onOpenFavorite }: HomeProps) {
  const { settings, loaded } = useSettingsState();
  const uiLang: UiLang = useUiLang();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const sw = navigator.serviceWorker;
    const base = new URL(import.meta.env.BASE_URL, location.origin);
    let active = true;
    async function check() {
      if (!active) return;
      const controller = sw.controller;
      if (controller?.state === 'activating') {
        controller.addEventListener('statechange', check, { once: true });
      }
      const ready = await offlineReady(base, controller, caches).catch(() => false);
      if (active && controller === sw.controller) setOffline(ready);
    }
    sw.addEventListener('controllerchange', check);
    void sw.ready.then(check);
    return () => {
      active = false;
      sw.removeEventListener('controllerchange', check);
    };
  }, []);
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
  const modeCopy = modeLabelMap(uiLang);
  const homeModes = homeModeChoices(uiLang);
  const startButtonText =
    uiLang === 'en'
      ? voice
        ? 'Start with Voice'
        : touch
          ? 'Start with Touch'
          : 'Start with Partner'
      : `${voice ? 'आवाजाने' : touch ? 'स्पर्शाने' : 'मदतीने'} ${t('prompt.start', 'mr')}`;
  const offerVoiceAgain = loaded && touchThisSession && !override.mode && isVoiceMode(settings.responseMode);

  function begin(categoryId?: CategoryId) {
    unlockAudio(activeMode);
    if (isVoiceMode(activeMode)) primeMic(settings.noiseSuppression, !override.testTiming);
    if (categoryId && onStartCategory) onStartCategory(categoryId);
    else onNavigate('communicate');
  }

  return (
    <div className="welcome" data-noise-suppression={settings.noiseSuppression ? 'on' : 'off'}
      data-ui-lang={uiLang}
      data-yamnet={!loaded || !voice ? undefined : settings.yamnetEnabled === false ? 'disabled' : yamnetWarmup}>
      <header className="welcome-head">
        <h1><Logo size={34} />{t('wordmark', uiLang)}</h1>
        <div className="welcome-head-actions">
          <div
            className="lang-toggle"
            role="radiogroup"
            aria-label={uiLang === 'en' ? 'Display language' : 'भाषा'}
          >
            <button
              type="button"
              role="radio"
              aria-checked={uiLang === 'mr'}
              onClick={() => void updateSettings({ uiLang: 'mr' })}
            >
              मराठी
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={uiLang === 'en'}
              onClick={() => void updateSettings({ uiLang: 'en' })}
            >
              English
            </button>
          </div>
          <button className="settings-gear" aria-label={t('nav.settings', uiLang)} onClick={() => onNavigate('settings')}>
            <Settings size={22} aria-hidden />
          </button>
        </div>
      </header>
      <main>
        <div>
          <div className="home-greet-row">
            <h2>{t('home.hello', uiLang)}</h2>
            {uiLang === 'en' && (
              <span className="voice-cue" data-testid="voice-lang-cue">
                <Volume2 size={14} aria-hidden />
                Voice: मराठी
              </span>
            )}
          </div>
          <p>{t('home.ask', uiLang)}</p>
        </div>
        <div className="mode-picker" role="group" aria-label={t('home.mode.change', uiLang)}>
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
        <p className="mode-hint">{voice ? homeModes[1]!.hint : touch ? t('mode.explain.touch', uiLang) : homeModes[0]!.hint}</p>
        <span className="home-mode sr-only" data-mode-line={loaded ? 'loaded' : 'loading'} data-access={activeMode}>
          {modeCopy[activeMode]}
        </span>
        {settings.badDayMode && <p role="status">{t('ui.badDayActive', uiLang)}</p>}
        <button className="start-session" onPointerDown={() => unlockAudio(activeMode)} onClick={() => begin()} disabled={!loaded}>
          <StartIcon size={24} aria-hidden />{startButtonText}
        </button>
        {offerVoiceAgain && <button onClick={() => { setSessionTouch(false); setTouchThisSession(false); }}>
          {t('voice.again', uiLang)}
        </button>}
        {favorites.length >= 2 && (
          <section className="quick-picks" aria-label={t('home.favorites', uiLang)}>
            {favorites.map((item) => (
              <button key={item.id} onClick={() => { unlockAudio(activeMode); onOpenFavorite?.(item.id); }}>
                {displayItemLabel(item, uiLang)}
              </button>
            ))}
          </section>
        )}
        <div className="domain-grid" data-layout={layout}>
          {domains.map((category) => {
            const stories = category.id === 'say';
            const support = stories
              ? today.length > 0
                ? uiLang === 'en'
                  ? `${today.length} today ${today.length === 1 ? 'story' : 'stories'}`
                  : `आजच्या ${today.length.toLocaleString('mr-IN-u-nu-deva')} गोष्टी`
                : t('today.emptyVoice', uiLang)
              : uiLang === 'en'
                ? (category.supportEn ?? '')
                : (category.supportMr ?? '');
            return (
              <button
                key={category.id}
                disabled={!loaded || (stories && todayQuery === undefined)}
                onPointerDown={() => unlockAudio(activeMode)}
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
                  {uiLang === 'en' ? category.labelEn : category.labelMr}
                  <small className={stories ? 'story-count' : undefined} aria-hidden={stories ? undefined : true}>{support}</small>
                </span>
              </button>
            );
          })}
        </div>
        {decision && decision.choices.length >= 2 && !settings.badDayMode && (
          <button className="daily-question" disabled={!loaded} onPointerDown={() => unlockAudio(activeMode)} onClick={() => begin('decision')}>
            <span>
              <small>{t('decision.section', uiLang)}</small>
              {displayDecisionPrompt(decision.prompt, uiLang)}
            </span>
            <ChevronRight aria-hidden size={23} />
            <span className="daily-options">
              {decision.choices.map((choice) => {
                const art = itemArt(choice.text);
                return (
                  <span key={choice.id}>
                    {art && <Illustration file={art} />}
                    {displayDecisionChoice(choice, uiLang)}
                  </span>
                );
              })}
              <span>{t('decision.none', uiLang)}</span>
            </span>
          </button>
        )}
        <section className="house-tools">
          <div className="quick-picks">
            <button aria-pressed={settings.badDayMode} onClick={() => void updateSettings({ badDayMode: !settings.badDayMode })}>
              {t('badDay.toggle', uiLang)}
            </button>
            <button onClick={() => onNavigate('inventory')}>{t('nav.inventory', uiLang)}</button>
            {today.length > 0 && !settings.badDayMode && <button onPointerDown={() => unlockAudio(activeMode)} onClick={() => begin('today')}>{t('ui.startToday', uiLang)}</button>}
            {voice && <button data-enrollment-count={enrolled} onClick={() => onNavigate('enrollment')}>
              {enrolled >= 5 ? `${t('enroll.home', uiLang)} · ${enrolled}` : t('enroll.need', uiLang)}
            </button>}
          </div>
        </section>
        <footer>
          {t('footer', uiLang)}
          {offline && <span data-offline-ready="true"> · {uiLang === 'en' ? 'Ready offline' : 'ऑफलाइन वापरासाठी तयार'}</span>}
        </footer>
      </main>
      <nav className="utility" aria-label={uiLang === 'en' ? 'Quick tools' : 'घरची साधनं'}>
        <button onClick={() => setTodayOpen(true)}><NotebookPen aria-hidden />{t('today.dock', uiLang)}</button>
        <button onClick={() => onNavigate('directGuess')}><ListChecks aria-hidden />{t('nav.guess', uiLang)}</button>
        <button onClick={() => onNavigate('history')}><History aria-hidden />{t('nav.history', uiLang)}</button>
      </nav>
      {todayOpen && <TodayDrawer open onClose={() => setTodayOpen(false)} />}
    </div>
  );
}
