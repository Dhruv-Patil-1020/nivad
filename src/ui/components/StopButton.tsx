import { Square } from 'lucide-react';
import { t } from '../../domain/i18n';
import type { UiLang } from '../../domain/types';
import { useUiLang } from '../../hooks/useSettings';
import { BigButton } from './BigButton';

type StopButtonProps = {
  onPress: () => void;
  size?: 'person' | 'caregiver';
  uiLang?: UiLang;
};

export function StopButton({ onPress, size = 'person', uiLang }: StopButtonProps) {
  const activeLang = useUiLang();
  const lang = uiLang ?? activeLang;
  return (
    <BigButton variant="danger" size={size} icon={Square} className="run-action bed-stop" onPress={onPress}>
      {t('stop', lang)}
    </BigButton>
  );
}
