import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FamilyRecorder } from '../../audio/recorder';
import { mr } from '../../domain/strings.mr';
import { VoiceRecorder } from './VoiceRecorder';

describe('VoiceRecorder', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('maps an unexpected Error("boom") to Marathi UI text without leaking English', async () => {
    vi.spyOn(FamilyRecorder.prototype, 'start').mockRejectedValueOnce(new Error('boom'));
    const user = userEvent.setup();
    render(<VoiceRecorder uiLang="mr" onChange={() => undefined} />);
    await user.click(screen.getByRole('button', { name: mr['editor.record'] }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(mr['err.mic-busy']);
    expect(alert.textContent).not.toContain('boom');
  });
});
