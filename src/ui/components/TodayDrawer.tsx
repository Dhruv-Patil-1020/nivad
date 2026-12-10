import { Mic, Play, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from 'react-aria-components';
import { currentMicOwner } from '../../audio/input/micOwner';
import { FamilyRecorder } from '../../audio/recorder';
import { recordingIsCurrent } from '../../domain/recordingBind';
import { mr } from '../../domain/strings.mr';
import type { TodayBucket, TodayCard } from '../../domain/types';
import { useBlobUrl } from '../../hooks/useBlobUrl';
import {
  cardLines,
  clearTodayRecording,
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
};

export function TodayDrawer({ open, onClose, recorder }: TodayDrawerProps) {
  const [bucket, setBucket] = useState<TodayBucket>('today');
  const [text, setText] = useState('');
  const [cards, setCards] = useState<TodayCard[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [recordingAt, setRecordingAt] = useState<number | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState(30);
  const [preview, setPreview] = useState<{ id: string; text: string; blob: Blob; mime: string; durationMs: number } | null>(null);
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
  const input = useRef<HTMLTextAreaElement>(null);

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
    input.current?.focus({ preventScroll: true });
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

  useEffect(() => {
    if (!open) return undefined;
    const gen = ++loadGen.current;
    setPreview(null);
    setCards([]);
    setText('');
    void listTodayCards(bucket).then((rows) => {
      if (gen !== loadGen.current) return;
      setCards(rows);
      setText(rows.map((row) => row.text).join('\n'));
      setEditing(null);
    });
    return undefined;
  }, [open, bucket]);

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

  async function persist(nextText: string) {
    const gen = ++loadGen.current;
    setPreview(null);
    setText(nextText);
    const saved = await replaceFromLines(bucket, nextText);
    if (gen !== loadGen.current) return;
    setCards(saved);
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
        if (mounted.current) setError(mr['record.empty']);
        return;
      }
      if (!mounted.current) return;
      setPreview({ id: card.id, text: card.text, durationMs: result.durationMs, blob: result.blob, mime: result.mime || result.blob.type });
    } catch (caught) {
      if (!discardRef.current && mounted.current) {
        setError(caught instanceof Error ? caught.message : mr['err.mic-busy']);
      }
    } finally {
      recordingRef.current = false;
      if (mounted.current) {
        setRecordingId(null);
        setRecordingAt(null);
      }
    }
  }

  const lines = cardLines(text);

  return createPortal(
    <dialog
      ref={dialog}
      onCancel={(event) => { event.preventDefault(); void requestClose(); }}
      className="today-drawer"

      role="dialog"
      aria-modal="true"
      aria-label={mr['today.drawer']}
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
          <h2>{mr['today.drawer']}</h2>
          <BigButton variant="ghost" size="caregiver-sm" icon={X} onPress={() => void requestClose()}>
            {mr['editor.cancel']}
          </BigButton>
        </div>
        <div className="today-tabs" role="tablist">
          <button type="button" disabled={Boolean(recordingId)} role="tab" aria-selected={bucket === 'today'} onClick={() => setBucket('today')}>
            {mr['today.tab']}
          </button>
          <button type="button" disabled={Boolean(recordingId)} role="tab" aria-selected={bucket === 'heard'} onClick={() => setBucket('heard')}>
            {mr['heard.tab']}
          </button>
        </div>
        <label className="today-label" htmlFor="today-lines">
          {bucket === 'today' ? mr['today.tab'] : mr['heard.tab']}
        </label>
        <p className="today-wispr">{mr['ui.wispr']}</p>
        <textarea
          id="today-lines"
          className="today-lines"
          ref={input}
          readOnly={Boolean(recordingId)}
          rows={2}
          value={text}
          placeholder={mr['today.placeholder']}
          data-dictation="wispr"
          onChange={(event) => {
            void persist(event.target.value);
          }}
        />
        <p className="today-privacy">{mr['today.privacy']}</p>
        {error ? <p className="today-error" role="alert">{error}</p> : null}
        <ul className="today-cards">
          {lines.map((line, index) => {
            const card = cards[index]?.text === line ? cards[index] : undefined;
            return (
              <li key={`${line}-${index}`}>
                {editing === index ? (
                  <input
                    className="field-input"
                    value={editText}
                    autoFocus
                    aria-label={mr['editor.name']}
                    onChange={(event) => setEditText(event.target.value)}
                    onBlur={() => {
                      const next = lines.slice();
                      const trimmed = editText.trim();
                      if (trimmed) next[index] = trimmed;
                      else next.splice(index, 1);
                      setEditing(null);
                      void persist(next.join('\n'));
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    disabled={Boolean(recordingId)}
                    className="today-card-text"
                    onClick={() => {
                      setEditing(index);
                      setEditText(line);
                    }}
                  >
                    {line}
                  </button>
                )}
                <div className="today-card-actions">
                  <Button
                    className="today-icon"
                    isDisabled={Boolean(recordingId)}
                    aria-label={`${mr['editor.delete']} ${line}`}
                    onPress={() => {
                      const next = lines.filter((_, lineIndex) => lineIndex !== index);
                      void persist(next.join('\n'));
                    }}
                  >
                    <Trash2 aria-hidden="true" size={22} />
                  </Button>
                  {card ? (
                    <>
                      {recordingId === card.id ? (
                        <Button
                          className="today-icon today-record"
                          data-recording="live"
                          isDisabled={recordingAt === null}
                          aria-label={`थांबवा ${line}`}
                          onPress={() => {
                            void recorderRef.current?.stop();
                          }}
                        >
                          <span>थांबवा</span>
                        </Button>
                      ) : preview?.id === card.id ? null : (
                        <Button
                          className="today-icon today-record"
                          aria-label={`${mr['today.record']} ${line}`}
                          isDisabled={recordingId !== null}
                          onPress={() => {
                            setPreview(null);
                            void record(card);
                          }}
                        >
                          <Mic aria-hidden="true" size={22} />
                          <span>{mr['today.record']}</span>
                        </Button>
                      )}
                      {recordingId === card.id && <span role="status">
                        {recordingAt === null ? 'मायक्रोफोन सुरू होत आहे…' : 'रेकॉर्डिंग सुरू आहे'}
                      </span>}
                      {recordingId === card.id && recordingAt !== null ? (
                        <span className="today-record-timer" role="timer">
                          {(30 - secondsRemaining).toLocaleString('mr-IN-u-nu-deva')} / ३० सेकंद
                        </span>
                      ) : null}
                      {preview?.id === card.id && preview.text === line ? (
                        <PreviewTake
                          blob={preview.blob}
                          durationMs={preview.durationMs}
                          onSave={() => {
                            void saveTodayRecording(card.id, preview.blob, preview.mime, preview.text)
                              .then((saved) => {
                                setCards((current) => current.map((row) => (row.id === saved.id ? saved : row)));
                                setPreview(null);
                                setError(null);
                              })
                              .catch(() => setError(mr['record.failed']));
                          }}
                          onAgain={() => {
                            setPreview(null);
                            void record(card);
                          }}
                        />
                      ) : null}
                      {card.recordingReview === 'needs-review' ? (
                        <p className="today-error" data-review="needs-review">{mr['record.review']}</p>
                      ) : null}
                      {!recordingId && !preview && card.recording && recordingIsCurrent(card) ? <CardPreview card={card} onClear={() => void clearTodayRecording(card.id).then(() => setCards((current) => current.map((row) => (row.id === card.id ? { ...row, recording: undefined, recordingMime: undefined, recordingId: undefined, recordedText: undefined, recordingReview: undefined } : row))))} /> : null}
                    </>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </dialog>, document.body,
  );
}

function Playback({ blob, label, seconds }: { blob: Blob; label: string; seconds?: number }) {
  const url = useBlobUrl(blob);
  const audio = useRef<HTMLAudioElement>(null);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [fraction, setFraction] = useState(0);
  function fail() {
    setFailed(true);
    setPlaying(false);
  }
  return <>
    <Button className="today-icon" aria-label={playing ? 'ऐकणं थांबवा' : label} isDisabled={!url || failed}
      onPress={() => {
        const player = audio.current;
        if (!player || !url) return fail();
        if (!player.paused) player.pause();
        else void player.play().catch(fail);
      }}>
      <Play aria-hidden size={20} />{playing ? 'ऐकणं थांबवा' : mr['record.preview']}
    </Button>
    {url && <audio ref={audio} src={url} preload="metadata" onError={fail}
      onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onWaiting={() => setPlaying(false)} onEnded={() => setPlaying(false)}
      onTimeUpdate={({ currentTarget }) => {
        const duration = Number.isFinite(currentTarget.duration) ? currentTarget.duration : seconds;
        if (duration && duration > 0) setFraction(currentTarget.currentTime / duration);
      }} />}
    {playing && fraction > 0 && <progress aria-label="आवाज ऐकला" max={1} value={fraction} />}
    {failed && <p role="alert" className="today-error">{mr['record.corrupt']}</p>}
  </>;
}

function CardPreview({ card, onClear }: { card: TodayCard; onClear: () => void }) {
  return <>
    {card.recording && <Playback blob={card.recording} label={`${mr['today.play']} ${card.text}`} />}
    <Button className="today-icon" aria-label={`${mr['today.clear-voice']} ${card.text}`} onPress={onClear}>
      <X aria-hidden size={22} />
    </Button>
  </>;
}

function PreviewTake({ blob, durationMs, onSave, onAgain }: {
  blob: Blob; durationMs: number; onSave: () => void; onAgain: () => void;
}) {
  return (
    <div className="today-card-actions" data-preview="recording">
      <p role="status">रेकॉर्डिंग तयार · {(durationMs / 1000).toLocaleString('mr-IN-u-nu-deva', { maximumFractionDigits: 1 })} सेकंद</p>
      <Playback blob={blob} seconds={durationMs / 1000} label={mr['record.preview']} />
      <Button className="today-icon save-take" onPress={onSave}>{mr['record.save']}</Button>
      <Button className="today-icon" onPress={onAgain}>{mr['editor.rerecord']}</Button>
    </div>
  );
}
