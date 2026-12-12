import { Check, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { PressEvent } from 'react-aria-components';
import { t } from '../../domain/i18n';
import type { UiLang } from '../../domain/types';
import { useUiLang } from '../../hooks/useSettings';
import { BigButton } from './BigButton';

type ConfirmBarProps = {
  onYes?: (event: PressEvent) => void;
  onNo: (event: PressEvent) => void;
  onUnsure: (event: PressEvent) => void;
  onBack: (event: PressEvent) => void;
  onElse?: (event: PressEvent) => void;
  stop?: ReactNode;
  uiLang?: UiLang;
};

export function ConfirmBar({ onYes, onNo, onUnsure, onBack, onElse, stop, uiLang }: ConfirmBarProps) {
  const activeLang = useUiLang();
  const lang = uiLang ?? activeLang;
  return (
    <div className="confirm-stack">
      {onYes ? (
        <BigButton variant="confirm" size="person" icon={Check} className="run-action run-yes" onPress={onYes}>
          {t('confirm.yes', lang)}
        </BigButton>
      ) : null}
      <div className="confirm-row confirm-row-secondary">
        <BigButton variant="secondary" size="person" icon={X} className="run-action run-no" onPress={onNo}>
          {t('confirm.no', lang)}
        </BigButton>
        <BigButton variant="sand" size="caregiver" className="run-action run-unsure" onPress={onUnsure}>
          {t('confirm.unsure', lang)}
        </BigButton>
        <BigButton variant="sand" size="caregiver" className="run-action run-back" onPress={onBack}>
          {t('confirm.back', lang)}
        </BigButton>
        {onElse ? (
          <BigButton variant="sand" size="caregiver" className="run-action run-else" onPress={onElse}>
            {t('cat.else', lang)}
          </BigButton>
        ) : null}
        {stop}
      </div>
    </div>
  );
}
