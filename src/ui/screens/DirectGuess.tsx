import { useMemo, useState } from 'react';
import { Input, Label, TextField } from 'react-aria-components';
import { ArrowLeft } from 'lucide-react';
import { isVoiceMode, primeMic } from '../../audio/input/micStream';
import { unlockAudio } from '../../audio/output/player';
import { readRunOverride } from '../../domain/flow/testOverride';
import { mr } from '../../domain/strings.mr';
import { useInventory } from '../../hooks/useInventory';
import { useSettings } from '../../hooks/useSettings';
import { AppShell } from '../components/AppShell';
import { BigButton } from '../components/BigButton';

type DirectGuessProps = {
  onBack: () => void;
  onGuess: (itemId: string) => void;
};

export function DirectGuess({ onBack, onGuess }: DirectGuessProps) {
  const settings = useSettings();
  const { items = [] } = useInventory();
  const [query, setQuery] = useState('');
  const needle = query.trim();
  const filtered = useMemo(
    () =>
      items.filter((item) => {
        if (!needle) return true;
        return item.labelMr.includes(needle) || (item.labelEn?.toLowerCase().includes(needle.toLowerCase()) ?? false);
      }),
    [items, needle],
  );

  return (
    <AppShell personName={settings.personName} announcement={mr['nav.guess']}>
      <div className="flex flex-col gap-4 py-6">
        <BigButton variant="ghost" size="caregiver-sm" icon={ArrowLeft} onPress={onBack}>
          {mr['nav.back']}
        </BigButton>
        <h2 className="text-heading font-[650]">{mr['nav.guess']}</h2>
        <TextField value={query} onChange={setQuery} className="flex flex-col gap-2">
          <Label className="text-body font-[600]">{mr['guess.filter']}</Label>
          <Input className="min-h-14 rounded-control border border-control-border bg-surface px-4 text-body-lg" />
        </TextField>
        <div className="flex flex-col gap-3 pb-8">
          {filtered.map((item) => (
            <BigButton
              key={item.id}
              variant="secondary"
              className="w-full justify-start"
              style={{ minHeight: '72px' }}
              onPress={() => {
                unlockAudio();
                const override = readRunOverride(window.location.search);
                const mode = override.mode ?? settings.responseMode;
                if (isVoiceMode(mode)) primeMic(settings.noiseSuppression);
                onGuess(item.id);
              }}
            >
              {item.labelMr}
            </BigButton>
          ))}
          {items.length > 0 && filtered.length === 0 ? <p className="text-body">{mr['guess.miss']}</p> : null}
        </div>
      </div>
    </AppShell>
  );
}
