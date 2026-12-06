import { Mic, Play, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from 'react-aria-components';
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

type TodayDrawerProps = {
  open: boolean;
  onClose: () => void;
};

export function TodayDrawer({ open, onClose }: TodayDrawerProps) {
  const [bucket, setBucket] = useState<TodayBucket>('today');
  const [text, setText] = useState('');
  const [cards, setCards] = useState<TodayCard[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<FamilyRecorder | null>(null);
  if (!recorder.current) recorder.current = new FamilyRecorder();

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
    return () => {
      void recorder.current?.stop().catch(() => undefined);
    };
  }, []);

  if (!open) return null;

  async function persist(nextText: string) {
    setText(nextText);
    const saved = await replaceFromLines(bucket, nextText);
    setCards(saved);
  }

  async function record(card: TodayCard) {
    const live = recorder.current;
    if (!live) return;
    setError(null);
    setRecordingId(card.id);
    try {
      await live.start(2000);
      const result = await live.whenStopped();
      const saved = await saveTodayRecording(card.id, result.blob, result.mime);
      setCards((current) => current.map((row) => (row.id === saved.id ? saved : row)));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : mr['err.mic-busy']);
    } finally {
      setRecordingId(null);
    }
  }

  const lines = cardLines(text);

  return (
    <div className="today-drawer" role="dialog" aria-modal="true" aria-label={mr['today.drawer']}>
      <div className="today-drawer-panel">
        <div className="today-drawer-head">
          <h2>{mr['today.drawer']}</h2>
          <BigButton variant="ghost" size="caregiver-sm" icon={X} onPress={onClose}>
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
                        className="today-icon"
                        aria-label={`${mr['today.record']} ${line}`}
                        isDisabled={recordingId !== null}
                        onPress={() => {
                          void record(card);
                        }}
                      >
                        <Mic aria-hidden="true" size={22} />
                        <span>{recordingId === card.id ? '…' : mr['today.record']}</span>
                      </Button>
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
