import { useState } from 'react';
import {
  Input,
  Label,
  Radio,
  RadioGroup,
  Slider,
  SliderOutput,
  SliderThumb,
  SliderTrack,
  Switch,
  TextField,
} from 'react-aria-components';
import { isListedItem } from '../../domain/domains';
import { secondsLabel } from '../../domain/format';
import { defaultResultLine, resultLineForRename } from '../../domain/resultLine';
import { mr } from '../../domain/strings.mr';
import type { PhotoSize, ResponseMode } from '../../domain/types';
import { useSettings } from '../../hooks/useSettings';
import { useLiveQuery } from 'dexie-react-hooks';
import { clearAnswerRecording, listAnswerBacks, saveAnswerRecording } from '../../storage/answerBacks';
import { listItems, resetDemoData } from '../../storage/items';
import { updateSettings } from '../../storage/settings';
import { VoiceRecorder } from '../components/VoiceRecorder';
import { setSessionTouch } from '../../storage/sessionMode';
import { AppShell } from '../components/AppShell';
import { ScreenBackBar } from '../components/ScreenBackBar';
import { BigButton } from '../components/BigButton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataCare } from '../components/DataCare';
import { ErrorBanner } from '../components/ErrorBanner';

type SettingsProps = {
  onBack: () => void;
  onCalibrate: () => void;
  onEnroll: () => void;
};

const modes: ResponseMode[] = ['partner', 'touch', 'voice-caregiver-confirm'];

const modeTitle: Record<ResponseMode, string> = {
  voice: mr['mode.voice'],
  'voice-caregiver-confirm': mr['mode.voice-care'],
  touch: mr['mode.touch'],
  caregiver: mr['mode.caregiver'],
  partner: mr['mode.partner'],
};

const modeExplain: Record<ResponseMode, string> = {
  voice: mr['mode.explain.voice'],
  'voice-caregiver-confirm': `${mr['mode.explain.voice-care']} ${mr['mode.experimental']}`,
  touch: mr['mode.explain.touch'],
  caregiver: mr['mode.explain.caregiver'],
  partner: mr['mode.explain.partner'],
};

export function SettingsScreen({ onBack, onCalibrate, onEnroll }: SettingsProps) {
  const settings = useSettings();
  const answerBacks = useLiveQuery(() => listAnswerBacks(), []) ?? [];
  const library = useLiveQuery(() => listItems(), []) ?? [];
  const [draft, setDraft] = useState<string | null>(null);
  const [lineDraft, setLineDraft] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = draft ?? settings.personName;
  const suggestedLine = settings.resultLineCustomized
    ? settings.resultLine
    : resultLineForRename(settings.resultLine, settings.personName, name);
  const resultLine = lineDraft ?? suggestedLine;

  async function saveName() {
    const personName = name.trim();
    if (!personName) {
      setError(mr['editor.name-required']);
      return;
    }
    const line = resultLine.trim() || defaultResultLine(personName);
    const resultLineCustomized = line !== defaultResultLine(personName);
    setError(null);
    try {
      await updateSettings({ personName, resultLine: line, resultLineCustomized });
      setDraft(null);
      setLineDraft(null);
    } catch {
      setError(mr['err.storage']);
    }
  }

  async function refill() {
    setConfirming(false);
    try {
      await resetDemoData();
    } catch {
      setError(mr['err.storage']);
    }
  }

  async function patch(next: Parameters<typeof updateSettings>[0]) {
    try {
      await updateSettings(next);
    } catch {
      setError(mr['err.storage']);
    }
  }

  return (
    <AppShell personName={settings.personName} announcement={mr['nav.settings']}>
      <ScreenBackBar title={mr['nav.settings']} onBack={onBack} />
      <div className="flex flex-col gap-6 pb-6">
        {error ? (
          <ErrorBanner message={error} nextStep={mr['editor.save']} />
        ) : null}
        <section className="support-card settings-group">
          <TextField value={name} onChange={setDraft} className="flex flex-col gap-2">
            <Label className="text-body-lg font-[700]">{mr['settings.person']}</Label>
            <Input className="field-input" />
          </TextField>
          <TextField value={resultLine} onChange={setLineDraft} className="flex flex-col gap-2">
            <Label className="text-body-lg font-[700]">{mr['settings.result-label']}</Label>
            <span className="text-caption text-ink-muted">{mr['settings.result-hint']}</span>
            <Input className="field-input" />
          </TextField>
          <BigButton onPress={() => void saveName()}>{mr['editor.save']}</BigButton>
        </section>
        <section className="support-card settings-group">
          <h3 className="text-heading">{mr['settings.mode']}</h3>
          <RadioGroup
            aria-label={mr['settings.mode']}
            value={settings.responseMode}
            onChange={(value) => {
              setSessionTouch(false);
              void patch({ responseMode: value as ResponseMode });
            }}
            className="flex flex-col gap-3"
          >
            {modes.map((mode) => (
              <Radio
                key={mode}
                value={mode}
                className="option-radio option-radio-stack"
              >
                <span className="text-body-lg font-[700]">{modeTitle[mode]}</span>
                <span className="text-caption text-ink-muted">{modeExplain[mode]}</span>
              </Radio>
            ))}
          </RadioGroup>
          <h3 className="text-heading">{mr['layout.heading']}</h3>
          <RadioGroup
            aria-label={mr['layout.heading']}
            value={settings.priorityLayout}
            onChange={(value) => {
              void patch({ priorityLayout: value === 'needs' ? 'needs' : 'preferences' });
            }}
            className="flex flex-col gap-3"
          >
            <Radio value="preferences" className="option-radio option-radio-stack">
              <span className="text-body-lg font-[700]">{mr['layout.preferences']}</span>
            </Radio>
            <Radio value="needs" className="option-radio option-radio-stack">
              <span className="text-body-lg font-[700]">{mr['layout.needs']}</span>
            </Radio>
          </RadioGroup>
          <h3 className="text-heading">{mr['favorites.heading']}</h3>
          <p className="text-caption text-ink-muted">{mr['favorites.hint']}</p>
          <div className="flex flex-col gap-2">
            {library.filter((item) => !item.archived && isListedItem(item)).map((item) => {
              const pinned = settings.favoriteIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  className="home-mode-choice"
                  aria-pressed={pinned}
                  onClick={() => {
                    const next = pinned
                      ? settings.favoriteIds.filter((id) => id !== item.id)
                      : [...settings.favoriteIds, item.id].slice(0, 4);
                    void patch({ favoriteIds: next });
                  }}
                >
                  {item.labelMr}
                </button>
              );
            })}
          </div>
          {settings.responseMode.startsWith('voice') && <>
          <h3 className="text-heading">{mr['settings.micPreset']}</h3>
          <RadioGroup
            aria-label={mr['settings.micPreset']}
            value={settings.micPreset}
            onChange={(value) => {
              void patch({ micPreset: value === 'close_mic' ? 'close_mic' : 'quiet_room' });
            }}
            className="flex flex-col gap-3"
          >
            <Radio value="quiet_room" className="option-radio option-radio-stack">
              <span className="text-body-lg font-[700]">{mr['micPreset.quiet_room']}</span>
              <span className="text-caption text-ink-muted">{mr['micPreset.quiet_room.hint']}</span>
            </Radio>
            <Radio value="close_mic" className="option-radio option-radio-stack">
              <span className="text-body-lg font-[700]">{mr['micPreset.close_mic']}</span>
              <span className="text-caption text-ink-muted">{mr['micPreset.close_mic.hint']}</span>
            </Radio>
          </RadioGroup>
          <Switch isSelected={settings.callBellVoiceHoldEnabled}
            onChange={(selected) => void patch({ callBellVoiceHoldEnabled: selected })} className="switch-row">
            <span className="switch-track" aria-hidden="true"><span className="switch-thumb" /></span>
            <span className="flex flex-col">
              <span>{mr['settings.callbell.voiceHold']}</span>
              <span className="text-caption text-ink-muted">{mr['settings.callbell.voiceHoldHint']}</span>
            </span>
          </Switch>
          <Slider
            aria-label={mr['settings.listen']}
            minValue={2000}
            maxValue={8000}
            step={500}
            value={settings.listenMs}
            onChange={(value) => void patch({ listenMs: typeof value === 'number' ? value : value[0] })}
            className="flex flex-col gap-2"
          >
            <div className="flex items-baseline justify-between gap-3">
              <Label className="text-body-lg font-[700]">{mr['settings.listen']}</Label>
              <SliderOutput className="text-body">
                {({ state }) => `${secondsLabel(state.values[0]!)} ${mr['settings.seconds']}`}
              </SliderOutput>
            </div>
            <SliderTrack className="slider-track">
              <SliderThumb className="slider-thumb top-1/2" />
            </SliderTrack>
          </Slider>
          <Switch
            isSelected={settings.noiseSuppression}
            onChange={(selected) => void patch({ noiseSuppression: selected })}
            className="switch-row"
          >
            <span className="switch-track" aria-hidden="true">
              <span className="switch-thumb" />
            </span>
            <span>{mr['settings.noise']}</span>
          </Switch>
          <Switch
            isSelected={settings.audioDebug}
            onChange={(selected) => void patch({ audioDebug: selected })}
            className="switch-row"
          >
            <span className="switch-track" aria-hidden="true">
              <span className="switch-thumb" />
            </span>
            <span>{mr['debug.title']}</span>
          </Switch>
          <Switch
            isSelected={settings.yamnetEnabled}
            onChange={(selected) => void patch({ yamnetEnabled: selected })}
            className="switch-row"
          >
            <span className="switch-track" aria-hidden="true">
              <span className="switch-thumb" />
            </span>
            <span>{mr['settings.yamnet']}</span>
          </Switch>
          <Switch
            isSelected={settings.personalCheckEnabled}
            onChange={(selected) => void patch({ personalCheckEnabled: selected })}
            className="switch-row"
          >
            <span className="switch-track" aria-hidden="true">
              <span className="switch-thumb" />
            </span>
            <span>{mr['settings.personal']}</span>
          </Switch>
          </>}
        </section>
        <section className="support-card settings-group">
          <RadioGroup
            aria-label={mr['settings.photos']}
            value={settings.photosEnabled ? settings.photoSize : 'off'}
            onChange={(value) => {
              const photoSize = value as PhotoSize;
              void patch(
                photoSize === 'off'
                  ? { photoSize: 'off', photosEnabled: false }
                  : { photoSize, photosEnabled: true },
              );
            }}
            className="flex flex-col gap-3"
          >
            <Label className="text-body-lg font-[700]">{mr['settings.photos']}</Label>
            <span className="text-caption text-ink-muted">{mr['settings.photos.hint']}</span>
            {(
              [
                ['off', mr['settings.photos.off']],
                ['medium', mr['settings.photos.medium']],
                ['large', mr['settings.photos.large']],
              ] as const
            ).map(([value, label]) => (
              <Radio key={value} value={value} className="option-radio">
                <span className="text-body-lg font-[700]">{label}</span>
              </Radio>
            ))}
          </RadioGroup>
        </section>
        <section className="support-card settings-group">
          <Switch
            isSelected={settings.badDayMode}
            onChange={(selected) => void patch({ badDayMode: selected })}
            className="switch-row"
          >
            <span className="switch-track" aria-hidden="true">
              <span className="switch-thumb" />
            </span>
            <span>{mr['badDay.toggle']}</span>
          </Switch>
        </section>
        <section className="support-card flex flex-col gap-4">
          <h3 className="text-body-lg font-[700]">{mr['settings.answerBack']}</h3>
          {answerBacks.map((clip) => (
            <div key={clip.id} className="settings-recording flex flex-col gap-2">
              <p className="text-body font-[700]">{clip.label}</p>
              <VoiceRecorder
                recording={clip.recording}
                recordingMime={clip.recordingMime}
                onChange={(result) => {
                  void (result
                    ? saveAnswerRecording(clip.id, result.blob, result.mime)
                    : clearAnswerRecording(clip.id));
                }}
              />
            </div>
          ))}
        </section>
        <section className="support-card flex flex-col gap-3">
          <h3 className="text-body-lg font-[700]">{mr['prompt.record']}</h3>
          <VoiceRecorder
            recording={settings.promptRecording}
            recordingMime={settings.promptRecordingMime}
            onChange={(result) =>
              void patch(
                result
                  ? { promptRecording: result.blob, promptRecordingMime: result.mime }
                  : { promptRecording: undefined, promptRecordingMime: undefined },
              )
            }
          />
          {settings.responseMode.startsWith('voice') && <>
          <BigButton variant="secondary" onPress={onCalibrate}>
            {mr['settings.recalibrate']}
          </BigButton>
          <BigButton variant="secondary" onPress={onEnroll}>
            {mr['settings.enroll']}
          </BigButton>
          </>}
        </section>
        <DataCare />
        <BigButton variant="secondary" onPress={() => setConfirming(true)}>
          {mr['settings.reset-demo']}
        </BigButton>
        <footer className="text-center text-caption text-ink-muted">
          <p>{mr['settings.colophon']}</p>
        </footer>
      </div>
      <ConfirmDialog
        isOpen={confirming}
        title={mr['settings.reset-title']}
        body={mr['settings.reset-body']}
        confirmLabel={mr['settings.reset-demo']}
        cancelLabel={mr['editor.cancel']}
        onConfirm={() => {
          void refill();
        }}
        onCancel={() => setConfirming(false)}
      />
    </AppShell>
  );
}
