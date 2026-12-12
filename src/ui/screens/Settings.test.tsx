import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { en } from '../../domain/strings.en';
import { mr } from '../../domain/strings.mr';
import type { Settings } from '../../domain/types';
import { db } from '../../storage/db';
import { defaultSettings, getSettings, updateSettings } from '../../storage/settings';
import { SettingsScreen } from './Settings';

function legacySettings(over: Partial<Settings> = {}): Settings {
  const row: Partial<Settings> = { ...defaultSettings, ...over };
  delete row.callBellVoiceHoldEnabled;
  delete row.resultLineCustomized;
  return row as Settings;
}

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('Settings result sentence', () => {
  it('shows micPreset after Voice mode is chosen, in Marathi and in English', async () => {
    const user = userEvent.setup({ delay: null });
    render(<SettingsScreen onBack={() => undefined} onCalibrate={() => undefined} onEnroll={() => undefined} />);
    expect(screen.queryByRole('radiogroup', { name: mr['settings.micPreset'] })).not.toBeInTheDocument();
    const voiceLabel = (await screen.findByText(mr['mode.voice-care'])).closest('label');
    expect(voiceLabel).toHaveClass('option-radio');
    await user.click(voiceLabel!);
    const micMr = await screen.findByRole('radiogroup', { name: mr['settings.micPreset'] });
    expect(within(micMr).getByText(mr['micPreset.quiet_room'])).toBeInTheDocument();
    expect(within(micMr).getByText(mr['micPreset.close_mic'])).toBeInTheDocument();

    await updateSettings({ uiLang: 'en' });
    const micEn = await screen.findByRole('radiogroup', { name: en['settings.micPreset'] });
    expect(within(micEn).getByText(en['micPreset.quiet_room'])).toBeInTheDocument();
    expect(within(micEn).getByText(en['micPreset.close_mic'])).toBeInTheDocument();
  });

  it('follows a new name, keeps a custom sentence, and reloads both', async () => {
    const user = userEvent.setup({ delay: null });
    const first = render(
      <SettingsScreen onBack={() => undefined} onCalibrate={() => undefined} onEnroll={() => undefined} />,
    );
    const name = await screen.findByRole('textbox', { name: mr['settings.person'] });
    const line = screen.getByRole('textbox', { name: mr['settings.result-label'] });
    expect(line).toHaveValue(mr['result.line']);
    await user.clear(name);
    await user.type(name, 'आई');
    expect(line).toHaveValue('आई · निवड नोंदवली');
    await user.clear(line);
    await user.type(line, 'माझ्या आईला हे हवंय');
    await user.clear(name);
    await user.type(name, 'मुलगा');
    expect(line).toHaveValue('माझ्या आईला हे हवंय');
    await user.click(screen.getByRole('button', { name: mr['editor.save'] }));
    await waitFor(async () => {
      const saved = await getSettings();
      expect(saved.personName).toBe('मुलगा');
      expect(saved.resultLine).toBe('माझ्या आईला हे हवंय');
    });
    first.unmount();

    render(<SettingsScreen onBack={() => undefined} onCalibrate={() => undefined} onEnroll={() => undefined} />);
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: mr['settings.person'] })).toHaveValue('मुलगा');
      expect(screen.getByRole('textbox', { name: mr['settings.result-label'] })).toHaveValue('माझ्या आईला हे हवंय');
    });
  }, 15_000);

  it('migrates a stale निवड नोंदवली line and follows a rename to मुलगा', async () => {
    await db.settings.put(legacySettings({ personName: 'आई', resultLine: mr['result.line'] }));
    const user = userEvent.setup({ delay: null });
    render(<SettingsScreen onBack={() => undefined} onCalibrate={() => undefined} onEnroll={() => undefined} />);
    const name = await screen.findByRole('textbox', { name: mr['settings.person'] });
    const line = screen.getByRole('textbox', { name: mr['settings.result-label'] });
    await waitFor(() => expect(name).toHaveValue('आई'));
    expect(line).toHaveValue('आई · निवड नोंदवली');
    await user.clear(name);
    await user.type(name, 'मुलगा');
    expect(line).toHaveValue('मुलगा · निवड नोंदवली');
    await user.click(screen.getByRole('button', { name: mr['editor.save'] }));
    await waitFor(async () => {
      const saved = await getSettings();
      expect(saved.personName).toBe('मुलगा');
      expect(saved.resultLine).toBe('मुलगा · निवड नोंदवली');
      expect(saved.resultLineCustomized).toBe(false);
    });
  });

  it('keeps निवड नोंदवली when the caregiver saved it as the custom sentence', async () => {
    await db.settings.put({
      ...defaultSettings,
      personName: 'आबा',
      resultLine: mr['result.line'],
      resultLineCustomized: true,
    });
    const user = userEvent.setup({ delay: null });
    const first = render(
      <SettingsScreen onBack={() => undefined} onCalibrate={() => undefined} onEnroll={() => undefined} />,
    );
    const name = await screen.findByRole('textbox', { name: mr['settings.person'] });
    const line = screen.getByRole('textbox', { name: mr['settings.result-label'] });
    expect(line).toHaveValue(mr['result.line']);
    await user.clear(name);
    await user.type(name, 'मुलगा');
    expect(line).toHaveValue(mr['result.line']);
    await user.click(screen.getByRole('button', { name: mr['editor.save'] }));
    await waitFor(async () => {
      const saved = await getSettings();
      expect(saved.personName).toBe('मुलगा');
      expect(saved.resultLine).toBe(mr['result.line']);
      expect(saved.resultLineCustomized).toBe(true);
    });
    first.unmount();

    render(<SettingsScreen onBack={() => undefined} onCalibrate={() => undefined} onEnroll={() => undefined} />);
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: mr['settings.person'] })).toHaveValue('मुलगा');
      expect(screen.getByRole('textbox', { name: mr['settings.result-label'] })).toHaveValue(mr['result.line']);
    });
  });

  it('leaves voice holds off on a legacy row until the caregiver turns the new switch on', async () => {
    await db.settings.put(legacySettings({ callBellLongPressOnly: false, responseMode: 'voice-caregiver-confirm' }));
    const user = userEvent.setup({ delay: null });
    render(<SettingsScreen onBack={() => undefined} onCalibrate={() => undefined} onEnroll={() => undefined} />);
    const voiceHold = await screen.findByRole('switch', { name: /लांब हावर तातडीचं/ });
    await waitFor(() => expect(voiceHold).not.toBeChecked());
    await user.click(voiceHold);
    await waitFor(async () => {
      expect((await getSettings()).callBellVoiceHoldEnabled).toBe(true);
    });
  });

  it('toggles and persists the close-mic hall preset in Voice Mode settings', async () => {
    await db.settings.put({ ...defaultSettings, responseMode: 'voice-caregiver-confirm' });
    const user = userEvent.setup({ delay: null });
    render(<SettingsScreen onBack={() => undefined} onCalibrate={() => undefined} onEnroll={() => undefined} />);
    const group = await screen.findByRole('radiogroup', { name: mr['settings.micPreset'] });
    const closeMic = within(group).getByRole('radio', { name: /जवळचा माईक/ });
    const quietRoom = within(group).getByRole('radio', { name: /शांत खोली/ });
    expect(quietRoom).toBeChecked();
    expect(closeMic).not.toBeChecked();
    await user.click(closeMic);
    await waitFor(async () => {
      expect((await getSettings()).micPreset).toBe('close_mic');
    });
  });
});
