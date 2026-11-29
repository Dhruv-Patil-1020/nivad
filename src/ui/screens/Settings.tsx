import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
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
import { secondsLabel } from '../../domain/format';
import { mr } from '../../domain/strings.mr';
import type { ResponseMode } from '../../domain/types';
import { useSettings } from '../../hooks/useSettings';
import { resetDemoData } from '../../storage/items';
import { updateSettings } from '../../storage/settings';
import { VoiceRecorder } from '../components/VoiceRecorder';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ErrorBanner } from '../components/ErrorBanner';

type SettingsProps = {
  onBack: () => void;
  onCalibrate: () => void;
};

const modes: ResponseMode[] = ['voice', 'voice-caregiver-confirm', 'touch', 'caregiver'];

const modeTitle: Record<ResponseMode, string> = {
  voice: mr['mode.voice'],
  'voice-caregiver-confirm': mr['mode.voice-care'],
  touch: mr['mode.touch'],
  caregiver: mr['mode.caregiver'],
};

const modeExplain: Record<ResponseMode, string> = {
  voice: mr['mode.explain.voice'],
  'voice-caregiver-confirm': mr['mode.explain.voice-care'],
  touch: mr['mode.explain.touch'],
  caregiver: mr['mode.explain.caregiver'],
};

export function SettingsScreen({ onBack, onCalibrate }: SettingsProps) {
  const settings = useSettings();
  const [draft, setDraft] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = draft ?? settings.personName;

  async function saveName() {
    const personName = name.trim();
    if (!personName) {
      setError(mr['editor.name-required']);
      return;
    }
    setError(null);
    try {
      await updateSettings({ personName });
      setDraft(null);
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
      <div className="flex flex-col gap-6 py-6">
        <BigButton variant="ghost" size="caregiver-sm" icon={ArrowLeft} onPress={onBack}>
          {mr['nav.back']}
        </BigButton>
        <h2 className="text-heading font-[650]">{mr['nav.settings']}</h2>
        {error ? (
          <ErrorBanner message={error} nextStep={mr['editor.save']} english="Could not save the settings." />
        ) : null}
        <TextField value={name} onChange={setDraft} className="flex flex-col gap-2">
          <Label className="text-body font-[600]">{mr['settings.person']}</Label>
          <Input className="min-h-14 rounded-control border border-control-border bg-surface px-4 text-body-lg" />
        </TextField>
        <BigButton onPress={() => void saveName()}>{mr['editor.save']}</BigButton>
        <RadioGroup
          aria-label={mr['settings.mode']}
          value={settings.responseMode}
          onChange={(value) => void patch({ responseMode: value as ResponseMode })}
          className="flex flex-col gap-3"
        >
          {modes.map((mode) => (
            <Radio
              key={mode}
              value={mode}
              className="flex cursor-pointer flex-col gap-1 rounded-control border border-control-border bg-surface px-4 py-3 data-[selected]:bg-primary-soft"
            >
              <span className="text-body-lg font-[650]">{modeTitle[mode]}</span>
              <span className="text-caption text-ink-muted">{modeExplain[mode]}</span>
            </Radio>
          ))}
        </RadioGroup>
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
            <Label className="text-body font-[600]">{mr['settings.listen']}</Label>
            <SliderOutput className="text-body">
              {({ state }) => `${secondsLabel(state.values[0]!)} ${mr['settings.seconds']}`}
            </SliderOutput>
          </div>
          <SliderTrack className="relative h-3 rounded-pill bg-surface-sunk">
            <SliderThumb className="top-1/2 size-7 rounded-pill border-2 border-primary bg-surface" />
          </SliderTrack>
        </Slider>
        <Switch
          isSelected={settings.noiseSuppression}
          onChange={(selected) => void patch({ noiseSuppression: selected })}
          className="flex items-center justify-between gap-4 text-body"
        >
          {mr['settings.noise']}
        </Switch>
        <Switch
          isSelected={settings.audioDebug}
          onChange={(selected) => void patch({ audioDebug: selected })}
          className="flex items-center justify-between gap-4 text-body"
        >
          {mr['debug.title']}
        </Switch>
        <section className="flex flex-col gap-3">
          <h3 className="text-body-lg font-[650]">{mr['prompt.record']}</h3>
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
        </section>
        <BigButton variant="secondary" onPress={onCalibrate}>
          {mr['settings.recalibrate']}
        </BigButton>
        <BigButton variant="secondary" onPress={() => setConfirming(true)}>
          {mr['settings.reset-demo']}
        </BigButton>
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
