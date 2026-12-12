import { Mic, Play, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from 'react-aria-components';
import { currentMicOwner } from '../../audio/input/micOwner';
import { FamilyRecorder, recorderErrorMessage } from '../../audio/recorder';
import { recordingIsCurrent } from '../../domain/recordingBind';
import { displayMappedText, t } from '../../domain/i18n';
import type { TodayCard, UiLang } from '../../domain/types';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import { useUiLang } from '../../hooks/useSettings';
import {
  addTodayCard,
  clearTodayRecording,
  deleteTodayCard,
  listTodayCards,
  replaceFromLines,
  saveTodayRecording,
} from '../../storage/today';
import { BigButton } from './BigButton';

export type DrawerRecorder = {
  start(maxMs?: number): Promise<void>;
  stop(): Promise<unknown>;
  cancel(): Promise<void>;
  whenStopped(): Promise<{ blob: Blob; mime: string; durationMs: number }>;
};

type TodayDrawerProps = {
  open: boolean;
  onClose: () => void;
  /** Test seam. The bedside drawer uses FamilyRecorder. */
  recorder?: DrawerRecorder;
  uiLang?: UiLang;
};

type DraftTake = {
  label: string;
  blob: Blob;
  mime: string;
  durationMs: number;
};

const NEW_TAKE = 'new';

function storyLabel(count: number, lang: UiLang): string {
  if (lang === 'en') return `Today's story ${count + 1}`;
  return `आजची गोष्ट ${(count + 1).toLocaleString('mr-IN-u-nu-deva')}`;
}

export function TodayDrawer({ open, onClose, recorder, uiLang }: TodayDrawerProps) {
  const activeLang = useUiLang();
  const lang = uiLang ?? activeLang;
  const [cards, setCards] = useState<TodayCard[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [recordingAt, setRecordingAt] = useState<number | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState(30);
  const [preview, setPreview] = useState<{ id: string; text: string; blob: Blob; mime: string; durationMs: number } | null>(null);
  const [draft, setDraft] = useState<DraftTake | null>(null);
  const [error, setError] = useState<string | null>(null);
  const owned = useRef<FamilyRecorder | null>(null);
  if (!recorder && !owned.current) owned.current = new FamilyRecorder();
  const recorderRef = useRef<DrawerRecorder | null>(null);
  recorderRef.current = recorder ?? owned.current;
  const recordingRef = useRef(false);
  const discardRef = useRef(false);
  const closingRef = useRef(false);
  const stopFlight = useRef<Promise<void> | null>(null);
  const mounted = useRef(true);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const loadGen = useRef(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const cardsRef = useRef(cards);
  cardsRef.current = cards;

  useLayoutEffect(() => {
    const node = dialog.current;
    if (!open || !node) return;
    const previous = document.activeElement;
    if (node.showModal) node.showModal();
    else node.setAttribute('open', '');
    const viewport = window.visualViewport;
    const fit = () => {
      node.style.height = `${viewport?.height ?? window.innerHeight}px`;
      node.style.top = `${viewport?.offsetTop ?? 0}px`;
      const active = document.activeElement;
      if (active instanceof HTMLElement && node.contains(active)) active.scrollIntoView?.({ block: 'nearest' });
    };
    fit();
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
    return () => {
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', fit);
      node.close?.();
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    };
  }, [open]);

  const shutdownRecorder = useCallback(async () => {
    const live = recorderRef.current;
    if (!live) return;
    if (stopFlight.current) {
      await stopFlight.current;
      return;
    }
    discardRef.current = true;
    let pending: Promise<void>;
    try {
      pending = Promise.resolve(live.cancel()).then(() => undefined);
    } catch {
      pending = Promise.resolve();
    }
    pending = pending.catch(() => undefined);
    stopFlight.current = pending;
    try {
      await pending;
    } finally {
      stopFlight.current = null;
      recordingRef.current = false;
    }
  }, []);

  const requestClose = useCallback(async () => {
    if (closingRef.current) return;
    closingRef.current = true;
    try {
      discardRef.current = true;
      await shutdownRecorder();
      if (currentMicOwner() === 'recorder') return;
      onCloseRef.current();
    } finally {
      closingRef.current = false;
    }
  }, [shutdownRecorder]);

  const reload = useCallback(async (gen: number) => {
    const [today, heard] = await Promise.all([listTodayCards('today'), listTodayCards('heard')]);
    if (gen !== loadGen.current) return;
    setCards([...today, ...heard]);
    setEditingId(null);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const gen = ++loadGen.current;
    setPreview(null);
    setDraft(null);
    void reload(gen);
    return undefined;
  }, [open, reload]);

  useEffect(() => {
    if (open) return undefined;
    void shutdownRecorder();
    return undefined;
  }, [open, shutdownRecorder]);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      void requestClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, requestClose]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      discardRef.current = true;
      void shutdownRecorder();
    };
  }, [shutdownRecorder]);

  useEffect(() => {
    if (recordingAt === null) return;
    const timer = window.setInterval(() => {
      setSecondsRemaining(Math.max(0, Math.ceil((30_000 - (performance.now() - recordingAt)) / 1000)));
    }, 100);
    return () => window.clearInterval(timer);
  }, [recordingAt]);

  if (!open) return null;

  async function commitRename(card: TodayCard, raw: string) {
    const gen = ++loadGen.current;
    const trimmed = raw.trim();
    const siblings = cardsRef.current.filter((row) => row.bucket === card.bucket);
    const lines = siblings.flatMap((row) => {
      if (row.id !== card.id) return [row.text];
      return trimmed ? [trimmed] : [];
    });
    await replaceFromLines(card.bucket, lines.join('\n'));
    await reload(gen);
  }

  async function record(card: TodayCard) {
    if (closingRef.current) return;
    const live = recorderRef.current;
    if (!live || recordingRef.current) return;
    recordingRef.current = true;
    discardRef.current = false;
    setError(null);
    setRecordingId(card.id);
    try {
      if (closingRef.current) return;
      await live.start(30_000);
      if (mounted.current && !discardRef.current) {
        setSecondsRemaining(30);
        setRecordingAt(performance.now());
      }
      const result = await live.whenStopped();
      if (discardRef.current || closingRef.current) return;
      if (!result.blob || result.blob.size <= 0) {
        if (mounted.current) setError(t('record.empty', lang));
        return;
      }
      if (!mounted.current) return;
      setPreview({ id: card.id, text: card.text, durationMs: result.durationMs, blob: result.blob, mime: result.mime || result.blob.type });
    } catch (caught) {
      if (!discardRef.current && mounted.current) {
        setError(displayMappedText(recorderErrorMessage(caught), lang));
      }
    } finally {
      recordingRef.current = false;
      if (mounted.current) {
        setRecordingId(null);
        setRecordingAt(null);
      }
    }
  }

  async function recordNew() {
    if (closingRef.current) return;
    const live = recorderRef.current;
    if (!live || recordingRef.current) return;
    recordingRef.current = true;
    discardRef.current = false;
    setError(null);
    setDraft(null);
    setPreview(null);
    setRecordingId(NEW_TAKE);
    try {
      if (closingRef.current) return;
      await live.start(30_000);
      if (mounted.current && !discardRef.current) {
        setSecondsRemaining(30);
        setRecordingAt(performance.now());
      }
      const result = await live.whenStopped();
      if (discardRef.current || closingRef.current) return;
      if (!result.blob || result.blob.size <= 0) {
        if (mounted.current) setError(t('record.empty', lang));
        return;
      }
      if (!mounted.current) return;
      const todayCount = cardsRef.current.filter((card) => card.bucket === 'today').length;
      setDraft({
        label: storyLabel(todayCount, lang),
        blob: result.blob,
        mime: result.mime || result.blob.type,
        durationMs: result.durationMs,
      });
    } catch (caught) {
      if (!discardRef.current && mounted.current) {
        setError(displayMappedText(recorderErrorMessage(caught), lang));
      }
    } finally {
      recordingRef.current = false;
      if (mounted.current) {
        setRecordingId(null);
        setRecordingAt(null);
      }
    }
  }

  async function saveDraft() {
    if (!draft) return;
    const todayCount = cards.filter((card) => card.bucket === 'today').length;
    const label = draft.label.trim() || storyLabel(todayCount, lang);
    try {
      const card = await addTodayCard('today', label);
      try {
        const saved = await saveTodayRecording(card.id, draft.blob, draft.mime, label);
        setCards((current) => {
          const heard = current.filter((row) => row.bucket === 'heard');
          const today = current.filter((row) => row.bucket === 'today');
          return [...today, saved, ...heard];
        });
        setDraft(null);
        setError(null);
      } catch {
        await deleteTodayCard(card.id);
        if (mounted.current) setError(t('record.failed', lang));
      }
    } catch {
      if (mounted.current) setError(t('record.failed', lang));
    }
  }

  return createPortal(
    <dialog
      ref={dialog}
      onCancel={(event) => { event.preventDefault(); void requestClose(); }}
      className="today-drawer"
      role="dialog"
      aria-modal="true"
      aria-label={t('today.drawer', lang)}
      onClick={() => {
        void requestClose();
      }}
    >
      <div
        className="today-drawer-panel"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <div className="today-drawer-head">
          <h2>{t('today.drawer', lang)}</h2>
          <BigButton variant="ghost" size="caregiver-sm" icon={X} onPress={() => void requestClose()}>
            {t('editor.cancel', lang)}
          </BigButton>
        </div>
        {draft ? (
          <div className="today-draft" data-preview="recording">
            <Playback blob={draft.blob} seconds={draft.durationMs / 1000} label={t('record.preview', lang)} uiLang={lang} />
            <input
              className="field-input today-draft-label"
              aria-label={t('editor.name', lang)}
              value={draft.label}
              onChange={(event) => setDraft({ ...draft, label: event.target.value })}
            />
            <div className="today-card-actions">
              <button type="button" className="today-icon save-take" onClick={() => void saveDraft()}>{t('record.save', lang)}</button>
              <button type="button" className="today-icon" onClick={() => void recordNew()}>{t('editor.rerecord', lang)}</button>
            </div>
          </div>
        ) : recordingId === NEW_TAKE ? (
          <button type="button" className="today-hero" data-recording="live" disabled={recordingAt === null} onClick={() => void recorderRef.current?.stop()}>
            {lang === 'en' ? 'Stop' : 'थांबवा'}
          </button>
        ) : (
          <button type="button" className="today-hero" disabled={recordingId !== null} onClick={() => void recordNew()}>
            <Mic aria-hidden size={26} />
            {t('today.record', lang)}
          </button>
        )}
        {recordingId === NEW_TAKE && <span role="status">{recordingAt === null ? t('mic.starting', lang) : (lang === 'en' ? 'Recording…' : 'रेकॉर्डिंग सुरू आहे')}</span>}
        <p className="today-privacy">{t('today.privacy', lang)}</p>
        {error ? <p className="today-error" role="alert">{error}</p> : null}
        <ul className="today-cards">
          {cards.map((card) => (
            <li key={card.id}>
              {editingId === card.id ? (
                <input
                  className="field-input"
                  value={editText}
                  autoFocus
                  aria-label={t('editor.name', lang)}
                  onChange={(event) => setEditText(event.target.value)}
                  onBlur={() => {
                    setEditingId(null);
                    void commitRename(card, editText);
                  }}
                />
              ) : (
                <button
                  type="button"
                  disabled={Boolean(recordingId)}
                  className="today-card-text"
                  onClick={() => {
                    setEditingId(card.id);
                    setEditText(card.text);
                  }}
                >
                  {card.text}
                </button>
              )}
              <div className="today-card-actions">
                <Button
                  className="today-icon"
                  isDisabled={Boolean(recordingId)}
                  aria-label={`${t('editor.delete', lang)} ${card.text}`}
                  onPress={() => {
                    void commitRename(card, '');
                  }}
                >
                  <Trash2 aria-hidden="true" size={22} />
                </Button>
                {recordingId === card.id ? (
                  <Button
                    className="today-icon today-record"
                    data-recording="live"
                    isDisabled={recordingAt === null}
                    aria-label={`${lang === 'en' ? 'Stop' : 'थांबवा'} ${card.text}`}
                    onPress={() => {
                      void recorderRef.current?.stop();
                    }}
                  >
                    <span>{lang === 'en' ? 'Stop' : 'थांबवा'}</span>
                  </Button>
                ) : preview?.id === card.id ? null : (
                  <Button
                    className="today-icon today-record"
                    aria-label={`${t('today.record', lang)} ${card.text}`}
                    isDisabled={recordingId !== null}
                    onPress={() => {
                      setPreview(null);
                      void record(card);
                    }}
                  >
                    <Mic aria-hidden="true" size={22} />
                    <span>{t('today.record', lang)}</span>
                  </Button>
                )}
                {recordingId === card.id && <span role="status">
                  {recordingAt === null ? t('mic.starting', lang) : (lang === 'en' ? 'Recording…' : 'रेकॉर्डिंग सुरू आहे')}
                </span>}
                {recordingId === card.id && recordingAt !== null ? (
                  <span className="today-record-timer" role="timer">
                    {lang === 'en'
                      ? `${30 - secondsRemaining} / 30 s`
                      : `${(30 - secondsRemaining).toLocaleString('mr-IN-u-nu-deva')} / ३० सेकंद`}
                  </span>
                ) : null}
                {preview?.id === card.id && preview.text === card.text ? (
                  <PreviewTake
                    uiLang={lang}
                    blob={preview.blob}
                    durationMs={preview.durationMs}
                    onSave={() => {
                      void saveTodayRecording(card.id, preview.blob, preview.mime, preview.text)
                        .then((saved) => {
                          setCards((current) => current.map((row) => (row.id === saved.id ? saved : row)));
                          setPreview(null);
                          setError(null);
                        })
                        .catch(() => setError(t('record.failed', lang)));
                    }}
                    onAgain={() => {
                      setPreview(null);
                      void record(card);
                    }}
                  />
                ) : null}
                {card.recordingReview === 'needs-review' ? (
                  <p className="today-error" data-review="needs-review">{t('record.review', lang)}</p>
                ) : null}
                {!recordingId && !preview && card.recording && recordingIsCurrent(card) ? <CardPreview uiLang={lang} card={card} onClear={() => void clearTodayRecording(card.id).then(() => setCards((current) => current.map((row) => (row.id === card.id ? { ...row, recording: undefined, recordingMime: undefined, recordingId: undefined, recordedText: undefined, recordingReview: undefined } : row))))} /> : null}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </dialog>, document.body,
  );
}

function Playback({ blob, label, seconds, uiLang }: { blob: Blob; label: string; seconds?: number; uiLang: UiLang }) {
  const url = useBlobUrl(blob);
  const audio = useRef<HTMLAudioElement>(null);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [fraction, setFraction] = useState(0);
  function fail() {
    setFailed(true);
    setPlaying(false);
  }
  const stopListen = uiLang === 'en' ? 'Stop playing' : 'ऐकणं थांबवा';
  return <>
    <Button className="today-icon" aria-label={playing ? stopListen : label} isDisabled={!url || failed}
      onPress={() => {
        const player = audio.current;
        if (!player || !url) return fail();
        if (!player.paused) player.pause();
        else void player.play().catch(fail);
      }}>
      <Play aria-hidden size={20} />{playing ? stopListen : t('record.preview', uiLang)}
    </Button>
    {url && <audio ref={audio} src={url} preload="metadata" onError={fail}
      onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onWaiting={() => setPlaying(false)} onEnded={() => setPlaying(false)}
      onTimeUpdate={({ currentTarget }) => {
        const duration = Number.isFinite(currentTarget.duration) ? currentTarget.duration : seconds;
        if (duration && duration > 0) setFraction(currentTarget.currentTime / duration);
      }} />}
    {playing && fraction > 0 && <progress aria-label={uiLang === 'en' ? 'Playback progress' : 'आवाज ऐकला'} max={1} value={fraction} />}
    {failed && <p role="alert" className="today-error">{t('record.corrupt', uiLang)}</p>}
  </>;
}

function CardPreview({ card, onClear, uiLang }: { card: TodayCard; onClear: () => void; uiLang: UiLang }) {
  return <>
    {card.recording && <Playback uiLang={uiLang} blob={card.recording} label={`${t('today.play', uiLang)} ${card.text}`} />}
    <Button className="today-icon" aria-label={`${t('today.clear-voice', uiLang)} ${card.text}`} onPress={onClear}>
      <X aria-hidden size={22} />
    </Button>
  </>;
}

function PreviewTake({ blob, durationMs, onSave, onAgain, uiLang }: {
  blob: Blob; durationMs: number; onSave: () => void; onAgain: () => void; uiLang: UiLang;
}) {
  return (
    <div className="today-card-actions" data-preview="recording">
      <p role="status">
        {uiLang === 'en'
          ? `Recording ready · ${(durationMs / 1000).toFixed(1)} s`
          : `रेकॉर्डिंग तयार · ${(durationMs / 1000).toLocaleString('mr-IN-u-nu-deva', { maximumFractionDigits: 1 })} सेकंद`}
      </p>
      <Playback uiLang={uiLang} blob={blob} seconds={durationMs / 1000} label={t('record.preview', uiLang)} />
      <Button className="today-icon save-take" onPress={onSave}>{t('record.save', uiLang)}</Button>
      <Button className="today-icon" onPress={onAgain}>{t('editor.rerecord', uiLang)}</Button>
    </div>
  );
}
