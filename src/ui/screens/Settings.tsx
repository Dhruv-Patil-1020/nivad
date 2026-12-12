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
import { displayItemLabel, t } from '../../domain/i18n';
import { defaultResultLine, resultLineForRename } from '../../domain/resultLine';
import type { PhotoSize, ResponseMode, UiLang } from '../../domain/types';
import { useSettings, useUiLang } from '../../hooks/useSettings';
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

function modeTitles(lang: UiLang): Record<ResponseMode, string> {
  return {
    voice: t('mode.voice', lang),
    'voice-caregiver-confirm': t('mode.voice-care', lang),
    touch: t('mode.touch', lang),
    caregiver: t('mode.caregiver', lang),
    partner: t('mode.partner', lang),
  };
}

function modeExplains(lang: UiLang): Record<ResponseMode, string> {
  return {
    voice: t('mode.explain.voice', lang),
    'voice-caregiver-confirm': `${t('mode.explain.voice-care', lang)} ${t('mode.experimental', lang)}`,
    touch: t('mode.explain.touch', lang),
    caregiver: t('mode.explain.caregiver', lang),
    partner: t('mode.explain.partner', lang),
  };
}

export function SettingsScreen({ onBack, onCalibrate, onEnroll }: SettingsProps) {
  const settings = useSettings();
  const uiLang: UiLang = useUiLang();
  const modeTitle = modeTitles(uiLang);
  const modeExplain = modeExplains(uiLang);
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
      setError(t('editor.name-required', uiLang));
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
      setError(t('err.storage', uiLang));
    }
  }

  async function refill() {
    setConfirming(false);
    try {
      await resetDemoData();
    } catch {
      setError(t('err.storage', uiLang));
    }
  }

  async function patch(next: Parameters<typeof updateSettings>[0]) {
    try {
      await updateSettings(next);
    } catch {
      setError(t('err.storage', uiLang));
    }
  }

  return (
    <AppShell personName={settings.personName} announcement={t('nav.settings', uiLang)} uiLang={uiLang}>
      <ScreenBackBar title={t('nav.settings', uiLang)} onBack={onBack} uiLang={uiLang} />
      <div className="flex flex-col gap-6 pb-6">
        {error ? (
          <ErrorBanner message={error} nextStep={t('editor.save', uiLang)} />
        ) : null}
        <section className="support-card settings-group">
          <TextField value={name} onChange={setDraft} className="flex flex-col gap-2">
            <Label className="text-body-lg font-[700]">{t('settings.person', uiLang)}</Label>
            <Input className="field-input" />
          </TextField>
          <TextField value={resultLine} onChange={setLineDraft} className="flex flex-col gap-2">
            <Label className="text-body-lg font-[700]">{t('settings.result-label', uiLang)}</Label>
            <span className="text-caption text-ink-muted">{t('settings.result-hint', uiLang)}</span>
            <Input className="field-input" />
          </TextField>
          <BigButton onPress={() => void saveName()}>{t('editor.save', uiLang)}</BigButton>
        </section>
        <section className="support-card settings-group">
          <h3 className="text-heading">{t('settings.mode', uiLang)}</h3>
          <RadioGroup
            aria-label={t('settings.mode', uiLang)}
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
          <h3 className="text-heading">{t('layout.heading', uiLang)}</h3>
          <RadioGroup
            aria-label={t('layout.heading', uiLang)}
            value={settings.priorityLayout}
            onChange={(value) => {
              void patch({ priorityLayout: value === 'needs' ? 'needs' : 'preferences' });
            }}
            className="flex flex-col gap-3"
          >
            <Radio value="preferences" className="option-radio option-radio-stack">
              <span className="text-body-lg font-[700]">{t('layout.preferences', uiLang)}</span>
            </Radio>
            <Radio value="needs" className="option-radio option-radio-stack">
              <span className="text-body-lg font-[700]">{t('layout.needs', uiLang)}</span>
            </Radio>
          </RadioGroup>
          <h3 className="text-heading">{t('favorites.heading', uiLang)}</h3>
          <p className="text-caption text-ink-muted">{t('favorites.hint', uiLang)}</p>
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
                  {displayItemLabel(item, uiLang)}
                </button>
              );
            })}
          </div>
          {settings.responseMode.startsWith('voice') && <>
          <h3 className="text-heading">{t('settings.micPreset', uiLang)}</h3>
          <RadioGroup
            aria-label={t('settings.micPreset', uiLang)}
            value={settings.micPreset}
            onChange={(value) => {
              void patch({ micPreset: value === 'close_mic' ? 'close_mic' : 'quiet_room' });
            }}
            className="flex flex-col gap-3"
          >
            <Radio value="quiet_room" className="option-radio option-radio-stack">
              <span className="text-body-lg font-[700]">{t('micPreset.quiet_room', uiLang)}</span>
              <span className="text-caption text-ink-muted">{t('micPreset.quiet_room.hint', uiLang)}</span>
            </Radio>
            <Radio value="close_mic" className="option-radio option-radio-stack">
              <span className="text-body-lg font-[700]">{t('micPreset.close_mic', uiLang)}</span>
              <span className="text-caption text-ink-muted">{t('micPreset.close_mic.hint', uiLang)}</span>
            </Radio>
          </RadioGroup>
          <Switch isSelected={settings.callBellVoiceHoldEnabled}
            onChange={(selected) => void patch({ callBellVoiceHoldEnabled: selected })} className="switch-row">
            <span className="switch-track" aria-hidden="true"><span className="switch-thumb" /></span>
            <span className="flex flex-col">
              <span>{t('settings.callbell.voiceHold', uiLang)}</span>
              <span className="text-caption text-ink-muted">{t('settings.callbell.voiceHoldHint', uiLang)}</span>
            </span>
          </Switch>
          <Slider
            aria-label={t('settings.listen', uiLang)}
            minValue={2000}
            maxValue={8000}
            step={500}
            value={settings.listenMs}
            onChange={(value) => void patch({ listenMs: typeof value === 'number' ? value : value[0] })}
            className="flex flex-col gap-2"
          >
            <div className="flex items-baseline justify-between gap-3">
              <Label className="text-body-lg font-[700]">{t('settings.listen', uiLang)}</Label>
              <SliderOutput className="text-body">
                {({ state }) => `${secondsLabel(state.values[0]!)} ${t('settings.seconds', uiLang)}`}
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
            <span>{t('settings.noise', uiLang)}</span>
          </Switch>
          <Switch
            isSelected={settings.audioDebug}
            onChange={(selected) => void patch({ audioDebug: selected })}
            className="switch-row"
          >
            <span className="switch-track" aria-hidden="true">
              <span className="switch-thumb" />
            </span>
            <span>{t('debug.title', uiLang)}</span>
          </Switch>
          <Switch
            isSelected={settings.yamnetEnabled}
            onChange={(selected) => void patch({ yamnetEnabled: selected })}
            className="switch-row"
          >
            <span className="switch-track" aria-hidden="true">
              <span className="switch-thumb" />
            </span>
            <span>{t('settings.yamnet', uiLang)}</span>
          </Switch>
          <Switch
            isSelected={settings.personalCheckEnabled}
            onChange={(selected) => void patch({ personalCheckEnabled: selected })}
            className="switch-row"
          >
            <span className="switch-track" aria-hidden="true">
              <span className="switch-thumb" />
            </span>
            <span>{t('settings.personal', uiLang)}</span>
          </Switch>
          </>}
        </section>
        <section className="support-card settings-group">
          <RadioGroup
            aria-label={t('settings.photos', uiLang)}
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
            <Label className="text-body-lg font-[700]">{t('settings.photos', uiLang)}</Label>
            <span className="text-caption text-ink-muted">{t('settings.photos.hint', uiLang)}</span>
            {(
              [
                ['off', t('settings.photos.off', uiLang)],
                ['medium', t('settings.photos.medium', uiLang)],
                ['large', t('settings.photos.large', uiLang)],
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
            <span>{t('badDay.toggle', uiLang)}</span>
          </Switch>
        </section>
        <section className="support-card flex flex-col gap-4">
          <h3 className="text-body-lg font-[700]">{t('settings.answerBack', uiLang)}</h3>
          {answerBacks.map((clip) => (
            <div key={clip.id} className="settings-recording flex flex-col gap-2">
              <p className="text-body font-[700]">{t(`answer.${clip.id}`, uiLang)}</p>
              <VoiceRecorder
                uiLang={uiLang}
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
          <h3 className="text-body-lg font-[700]">{t('prompt.record', uiLang)}</h3>
          <VoiceRecorder
            uiLang={uiLang}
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
            {t('settings.recalibrate', uiLang)}
          </BigButton>
          <BigButton variant="secondary" onPress={onEnroll}>
            {t('settings.enroll', uiLang)}
          </BigButton>
          </>}
        </section>
        <DataCare uiLang={uiLang} />
        <BigButton variant="secondary" onPress={() => setConfirming(true)}>
          {t('settings.reset-demo', uiLang)}
        </BigButton>
        <footer className="text-center text-caption text-ink-muted">
          <p>{t('settings.colophon', uiLang)}</p>
        </footer>
      </div>
      <ConfirmDialog
        isOpen={confirming}
        title={t('settings.reset-title', uiLang)}
        body={t('settings.reset-body', uiLang)}
        confirmLabel={t('settings.reset-demo', uiLang)}
        cancelLabel={t('editor.cancel', uiLang)}
        onConfirm={() => {
          void refill();
        }}
        onCancel={() => setConfirming(false)}
      />
    </AppShell>
  );
}
