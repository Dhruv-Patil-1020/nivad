import { useEffect, useRef, useState } from 'react';
import { PcmCapture, peakDbFs } from '../../audio/input/pcmCapture';
import { mapMicError, releaseStream } from '../../audio/input/micStream';
import { claimExclusive, releaseClaim } from '../../audio/input/micOwner';
import { encodeWavPcm16 } from '../../audio/input/wavEncode';
import { buildStoreZip } from '../../audio/input/zipStore';
import { displayMappedText, t } from '../../domain/i18n';
import { useSettings, useUiLang } from '../../hooks/useSettings';
import { MicMeter } from '../components/MicMeter';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';
import './lab.css';

type LabProps = {
  onBack: () => void;
};

type Bucket = {
  id: string;
  mr: string;
  en: string;
  target: number;
  durationMs: number;
};

const BUCKETS: Bucket[] = [
  { id: 'primary_ha', mr: 'मुख्य आवाज हा', en: 'Primary speaker saying हा', target: 20, durationMs: 2500 },
  { id: 'cough', mr: 'खोकला', en: 'Cough', target: 10, durationMs: 2500 },
  { id: 'throat_clear', mr: 'घसा साफ', en: 'Throat clear', target: 10, durationMs: 2500 },
  { id: 'tv_dialogue', mr: 'टीव्ही संवाद', en: 'TV dialogue · 4 × 30 s', target: 4, durationMs: 30_000 },
  { id: 'other_ha_1', mr: 'दुसरा हा १', en: 'Second speaker saying हा', target: 20, durationMs: 2500 },
  { id: 'other_ha_2', mr: 'दुसरा हा २', en: 'Third speaker saying हा', target: 20, durationMs: 2500 },
  { id: 'other_ha_tv', mr: 'दुसरा हा, टीव्ही सुरू', en: 'Other speaker saying हा with TV on', target: 10, durationMs: 2500 },
  { id: 'fan_quiet', mr: 'पंखेचा आवाज', en: 'Fan, quiet room · 2 × 30 s', target: 2, durationMs: 30_000 },
];

const ROOMS = [
  { id: 'room_1', mr: 'खोली १', en: 'room_1' },
  { id: 'living_room', mr: 'बैठक खोली', en: 'living_room' },
  { id: 'room_2', mr: 'खोली २', en: 'room_2' },
] as const;

const SPEAKERS = ['speaker_1', 'speaker_2', 'other_1'] as const;

type LabClip = {
  filename: string;
  label: string;
  room: string;
  speaker: string;
  durationMs: number;
  peakDb: number;
  recordedAt: string;
  userAgent: string;
  wav: Blob;
};

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function secondsLabel(ms: number): string {
  const seconds = ms / 1000;
  return Number.isInteger(seconds) ? `${seconds}s` : `${seconds.toFixed(1)}s`;
}

export function Lab({ onBack }: LabProps) {
  const settings = useSettings();
  const uiLang = useUiLang();
  const [bucketId, setBucketId] = useState(BUCKETS[0]?.id ?? 'primary_ha');
  const [roomPreset, setRoomPreset] = useState<(typeof ROOMS)[number]['id']>('room_1');
  const [customRoom, setCustomRoom] = useState('');
  const [speaker, setSpeaker] = useState<string>('speaker_1');
  const [clips, setClips] = useState<LabClip[]>([]);
  const [recording, setRecording] = useState(false);
  const [db, setDb] = useState(-80);
  const [leftMs, setLeftMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const captureRef = useRef<PcmCapture | null>(null);
  const timerRef = useRef<number | null>(null);
  const tickRef = useRef<number | null>(null);
  const session = useRef(0);
  const alive = useRef(true);
  const takeRef = useRef<{ label: string; room: string; speaker: string; durationMs: number } | null>(null);
  const bucket = BUCKETS.find((item) => item.id === bucketId) ?? BUCKETS[0]!;
  const room = customRoom.trim() || roomPreset;

  function clearTimers(): void {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    if (tickRef.current !== null) window.clearInterval(tickRef.current);
    timerRef.current = null;
    tickRef.current = null;
  }

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      session.current += 1;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (tickRef.current !== null) window.clearInterval(tickRef.current);
      const capture = captureRef.current;
      captureRef.current = null;
      void capture?.stop().catch(() => undefined);
      releaseStream(streamRef.current);
      streamRef.current = null;
      releaseClaim('recorder');
    };
  }, []);

  async function finish(id: number): Promise<void> {
    if (id !== session.current) return;
    const take = takeRef.current;
    session.current += 1;
    clearTimers();
    const capture = captureRef.current;
    captureRef.current = null;
    const samples = capture ? await capture.stop() : new Float32Array();
    releaseStream(streamRef.current);
    streamRef.current = null;
    releaseClaim('recorder');
    if (!alive.current) return;
    setRecording(false);
    setBusy(false);
    setLeftMs(0);
    if (!take || samples.length === 0) return;
    const wav = encodeWavPcm16(samples, 16000);
    const recordedAt = new Date().toISOString();
    setClips((current) => {
      const same = current.filter((clip) => clip.label === take.label).length + 1;
      const filename = `${take.label}_${String(same).padStart(2, '0')}_${Date.now()}.wav`;
      return [
        ...current,
        {
          filename,
          label: take.label,
          room: take.room,
          speaker: take.speaker,
          durationMs: Math.round((samples.length / 16000) * 1000),
          peakDb: Math.round(peakDbFs(samples) * 10) / 10,
          recordedAt,
          userAgent: navigator.userAgent,
          wav,
        },
      ];
    });
  }

  async function start(): Promise<void> {
    if (recording || busy) return;
    const id = session.current;
    const take = {
      label: bucket.id,
      room,
      speaker: speaker.trim() || 'unknown',
      durationMs: bucket.durationMs,
    };
    takeRef.current = take;
    setError(null);
    setBusy(true);
    claimExclusive('recorder');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('missing', 'NotFoundError');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      if (id !== session.current) {
        releaseStream(stream);
        releaseClaim('recorder');
        return;
      }
      streamRef.current = stream;
      const capture = await PcmCapture.start(stream, (level) => {
        if (alive.current) setDb(level);
      });
      if (id !== session.current) {
        await capture.stop();
        releaseStream(stream);
        if (streamRef.current === stream) streamRef.current = null;
        releaseClaim('recorder');
        return;
      }
      captureRef.current = capture;
      setRecording(true);
      setBusy(false);
      setLeftMs(take.durationMs);
      const startedAt = performance.now();
      tickRef.current = window.setInterval(() => {
        if (!alive.current || id !== session.current) return;
        setLeftMs(Math.max(0, take.durationMs - (performance.now() - startedAt)));
      }, 200);
      timerRef.current = window.setTimeout(() => {
        void finish(id);
      }, take.durationMs);
    } catch (caught) {
      if (id === session.current) {
        releaseStream(streamRef.current);
        streamRef.current = null;
        releaseClaim('recorder');
        setError(displayMappedText(mapMicError(caught).marathi, uiLang));
        setRecording(false);
      }
      if (alive.current) setBusy(false);
    }
  }

  function stop(): void {
    void finish(session.current);
  }

  function leave(): void {
    const path = window.location.hash.replace(/\/+$/, '');
    if (path === '#/lab') {
      const next = `${window.location.pathname}${window.location.search}`;
      window.history.pushState(null, '', next);
    }
    onBack();
  }

  function playLast(): void {
    const last = clips.at(-1);
    if (!last) return;
    const url = URL.createObjectURL(last.wav);
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    void audio.play().catch(() => URL.revokeObjectURL(url));
  }

  function deleteLast(): void {
    setClips((current) => current.slice(0, -1));
  }

  function downloadLast(): void {
    const last = clips.at(-1);
    if (!last) return;
    downloadBlob(last.wav, last.filename);
  }

  async function downloadAll(): Promise<void> {
    if (clips.length === 0) return;
    const files = await Promise.all(
      clips.map(async (clip) => ({
        name: clip.filename,
        data: new Uint8Array(await clip.wav.arrayBuffer()),
      })),
    );
    const manifest = clips.map(({ wav: _wav, ...row }) => row);
    files.push({
      name: 'manifest.json',
      data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
    });
    downloadBlob(buildStoreZip(files), `nivad-lab-${Date.now()}.zip`);
  }

  const counts = new Map<string, number>();
  for (const clip of clips) counts.set(clip.label, (counts.get(clip.label) ?? 0) + 1);

  return (
    <AppShell personName={settings.personName} announcement={uiLang === 'en' ? 'Recordings' : 'रेकॉर्डिंग'} uiLang={uiLang}>
      <div className="flex flex-col gap-5 py-6">
        <BigButton variant="ghost" size="caregiver" onPress={leave}>
          {t('nav.back', uiLang)}
        </BigButton>
        <h2 className="text-heading font-[700]">रेकॉर्डिंग · Recordings</h2>
        <p className="lab-privacy" role="note">
          <strong>थेट ओळख या फोनवर चालते.</strong>
          Live detection runs on the phone. These test recordings stay on this phone until you export the ZIP for testing.
        </p>

        <div className="lab-section flex flex-col gap-2">
          <p className="lab-label">खोली · Room</p>
          <div className="lab-chips">
            {ROOMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="lab-choice"
                aria-pressed={!customRoom.trim() && roomPreset === item.id}
                onClick={() => {
                  setCustomRoom('');
                  setRoomPreset(item.id);
                }}
              >
                <span className="text-body-lg font-[700]">{item.mr}</span>
                <span className="lab-help">{item.en}</span>
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-2">
            <span className="lab-help">इतर खोली · Custom room</span>
            <input
              className="field-input"
              value={customRoom}
              onChange={(event) => setCustomRoom(event.target.value)}
              placeholder="room_1"
            />
          </label>
          <p className="lab-help">वापर: {room}</p>
        </div>

        <div className="lab-section flex flex-col gap-2">
          <p className="lab-label">कोण · Speaker</p>
          <div className="lab-chips">
            {SPEAKERS.map((name) => (
              <button
                key={name}
                type="button"
                className="lab-choice"
                aria-pressed={speaker === name}
                onClick={() => setSpeaker(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-2">
            <span className="lab-help">नाव · Name</span>
            <input className="field-input" value={speaker} onChange={(event) => setSpeaker(event.target.value)} />
          </label>
        </div>

        <div className="lab-section flex flex-col gap-2">
          <p className="lab-label">काय रेकॉर्ड करायचं · What to record</p>
          <div className="lab-buckets">
            {BUCKETS.map((item) => {
              const count = counts.get(item.id) ?? 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="lab-choice"
                  aria-pressed={bucketId === item.id}
                  onClick={() => setBucketId(item.id)}
                  disabled={recording}
                >
                  <span className="lab-choice-top">
                    <span className="text-body-lg font-[700]">{item.mr}</span>
                    <span className="lab-count">
                      {count}/{item.target}
                    </span>
                  </span>
                  <span className="lab-help">
                    {item.en} · {secondsLabel(item.durationMs)}
                  </span>
                  <span className="lab-progress" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, count / item.target * 100)}%` }} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lab-sticky">
          <MicMeter db={db} threshold={null} uiLang={uiLang} />
          {recording ? (
            <BigButton variant="danger" size="person" onPress={stop}>
              {t('stop', uiLang)} · Stop · {secondsLabel(leftMs)}
            </BigButton>
          ) : (
            <BigButton size="person" onPress={() => void start()} isDisabled={busy}>
              रेकॉर्ड · Record · {secondsLabel(bucket.durationMs)}
            </BigButton>
          )}
          <div className="lab-actions">
            <BigButton variant="secondary" size="caregiver" onPress={playLast} isDisabled={clips.length === 0 || recording}>
              शेवटचं ऐका · Play last
            </BigButton>
            <BigButton variant="secondary" size="caregiver" onPress={deleteLast} isDisabled={clips.length === 0 || recording}>
              शेवटचं काढा · Delete last
            </BigButton>
          </div>
          <BigButton variant="secondary" size="caregiver" onPress={downloadLast} isDisabled={clips.length === 0}>
            शेवटचा WAV · Download last WAV
          </BigButton>
          <BigButton className="lab-download" variant="primary" size="caregiver" onPress={() => void downloadAll()} isDisabled={clips.length === 0}>
            सगळं डाउनलोड (.zip) · Download all
          </BigButton>
        </div>

        {error ? (
          <p role="alert" className="text-body text-danger">
            {error}
          </p>
        ) : null}

        {clips.length > 0 ? (
          <ul className="lab-list">
            {clips.map((clip) => (
              <li key={clip.filename} className="lab-row">
                <span>
                  {clip.filename}
                  <span className="lab-help">
                    {' '}
                    · {clip.room} · {clip.speaker}
                  </span>
                </span>
                <BigButton variant="ghost" size="caregiver-sm" onPress={() => downloadBlob(clip.wav, clip.filename)}>
                  WAV
                </BigButton>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </AppShell>
  );
}
