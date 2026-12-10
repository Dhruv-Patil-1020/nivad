import { Check, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { PressEvent } from 'react-aria-components';
import { mr } from '../../domain/strings.mr';
import { BigButton } from './BigButton';

type ConfirmBarProps = {
  onYes?: (event: PressEvent) => void;
  onNo: (event: PressEvent) => void;
  onUnsure: (event: PressEvent) => void;
  onBack: (event: PressEvent) => void;
  onElse?: (event: PressEvent) => void;
  stop?: ReactNode;
};

export function ConfirmBar({ onYes, onNo, onUnsure, onBack, onElse, stop }: ConfirmBarProps) {
  return (
    <div className="confirm-stack">
      {onYes ? (
        <BigButton variant="confirm" size="person" icon={Check} className="run-action run-yes" onPress={onYes}>
          {mr['confirm.yes']}
        </BigButton>
      ) : null}
      <div className="confirm-row confirm-row-secondary">
        <BigButton variant="secondary" size="person" icon={X} className="run-action run-no" onPress={onNo}>
          {mr['confirm.no']}
        </BigButton>
        <BigButton variant="sand" size="caregiver" className="run-action run-unsure" onPress={onUnsure}>
          {mr['confirm.unsure']}
        </BigButton>
        <BigButton variant="sand" size="caregiver" className="run-action run-back" onPress={onBack}>
          {mr['confirm.back']}
        </BigButton>
        {onElse ? (
          <BigButton variant="sand" size="caregiver" className="run-action run-else" onPress={onElse}>
            {mr['cat.else']}
          </BigButton>
        ) : null}
        {stop}
      </div>
    </div>
  );
}
