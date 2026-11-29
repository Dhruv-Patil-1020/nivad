import { Check, X } from 'lucide-react';
import type { PressEvent } from 'react-aria-components';
import { mr } from '../../domain/strings.mr';
import { BigButton } from './BigButton';

type ConfirmBarProps = {
  onYes: (event: PressEvent) => void;
  onNo: (event: PressEvent) => void;
};

export function ConfirmBar({ onYes, onNo }: ConfirmBarProps) {
  return (
    <>
      <BigButton variant="secondary" size="person" icon={X} className="run-action run-no" onPress={onNo}>
        {mr['confirm.no']}
      </BigButton>
      <BigButton variant="confirm" size="person" icon={Check} className="run-action run-yes" onPress={onYes}>
        {mr['confirm.yes']}
      </BigButton>
    </>
  );
}
