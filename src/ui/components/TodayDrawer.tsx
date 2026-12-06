import { Mic, Play, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from 'react-aria-components';
import { currentMicOwner } from '../../audio/input/micOwner';
import { FamilyRecorder } from '../../audio/recorder';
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
  const [secondsRemaining, setSecondsRemaining] = useState(2);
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
    let cancel = false;
    void listTodayCards(bucket).then((rows) => {
      if (cancel) return;
      setCards(rows);
      setText(rows.map((row) => row.text).join('\n'));
      setEditing(null);
    });
    return () => {
      cancel = true;
    };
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
      setSecondsRemaining(Math.max(0, Math.ceil((2000 - (performance.now() - recordingAt)) / 1000)));
    }, 100);
    return () => window.clearInterval(timer);
  }, [recordingAt]);

  if (!open) return null;

  async function persist(nextText: string) {
    setText(nextText);
    const saved = await replaceFromLines(bucket, nextText);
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
      await live.start(2000);
      if (mounted.current && !discardRef.current) {
        setSecondsRemaining(2);
        setRecordingAt(performance.now());
      }
      const result = await live.whenStopped();
      if (discardRef.current || closingRef.current) return;
      const saved = await saveTodayRecording(card.id, result.blob, result.mime);
      if (!mounted.current || discardRef.current) return;
      setCards((current) => current.map((row) => (row.id === saved.id ? saved : row)));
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

  return (
    <div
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
          <button type="button" role="tab" aria-selected={bucket === 'today'} onClick={() => setBucket('today')}>
            {mr['today.tab']}
          </button>
          <button type="button" role="tab" aria-selected={bucket === 'heard'} onClick={() => setBucket('heard')}>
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
          autoFocus
          value={text}
          placeholder={mr['today.placeholder']}
          data-dictation="wispr"
          onChange={(event) => {
            void persist(event.target.value);
          }}
        />
        <p className="today-privacy">{mr['today.privacy']}</p>
        {error ? <p className="today-error">{error}</p> : null}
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
                      <Button
                        className="today-icon today-record"
                        data-recording={recordingId === card.id || undefined}
                        aria-label={`${mr['today.record']} ${line}`}
                        isDisabled={recordingId !== null}
                        onPress={() => {
                          void record(card);
                        }}
                      >
                        <Mic aria-hidden="true" size={22} />
                        <span>{mr['today.record']}</span>
                      </Button>
                      {recordingId === card.id && recordingAt !== null ? (
                        <span className="today-record-timer" aria-hidden="true">
                          {secondsRemaining.toLocaleString('mr-IN-u-nu-deva')}
                        </span>
                      ) : null}
                      {card.recording ? <CardPreview card={card} onClear={() => void clearTodayRecording(card.id).then(() => setCards((current) => current.map((row) => (row.id === card.id ? { ...row, recording: undefined, recordingMime: undefined } : row))))} /> : null}
                    </>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function CardPreview({ card, onClear }: { card: TodayCard; onClear: () => void }) {
  const url = useBlobUrl(card.recording);
  const audio = useRef<HTMLAudioElement>(null);
  return (
    <>
      <Button
        className="today-icon"
        aria-label={`${mr['today.play']} ${card.text}`}
        onPress={() => {
          void audio.current?.play();
        }}
      >
        <Play aria-hidden="true" size={22} />
      </Button>
      <Button className="today-icon" aria-label={`${mr['today.clear-voice']} ${card.text}`} onPress={onClear}>
        <X aria-hidden="true" size={22} />
      </Button>
      {url ? <audio ref={audio} src={url} className="sr-only" /> : null}
    </>
  );
}
